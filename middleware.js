import { next } from '@vercel/functions'
import { progress, traceHeaders, frameTarget, forwardFrames } from './vendor/hoprift-sdk/server.js'

const lobby = 'https://hoprift.ahsmus.com'
const game = 'riptide'
const api = 'https://hoprift-api.onrender.com/internal/games/' + game + '/'
const cookie = '__Host-hoprift-game'
const headers = {
    'Cache-Control': 'private, no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
}

function reply(status, message, extra = {}) {
    return new Response(message, { status, headers: { ...headers, ...extra } })
}

function denied() {
    return reply(401, '<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Anmeldung erforderlich</title><body style="background:#100f1d;color:white;font:18px system-ui;text-align:center;padding:15vh 1rem"><h1>Anmeldung erforderlich</h1><a style="color:#b9adff" href="' + lobby + '/?play=' + game + '">Bei Hoprift anmelden und spielen</a></body></html>', {
        'Content-Type': 'text/html; charset=utf-8',
    })
}

async function call(path, key, session, ticket, request) {
    return fetch(api + path, {
        method: ticket ? 'POST' : 'GET',
        headers: {
            ...(request && traceHeaders(request)),
            Authorization: 'Bearer ' + key,
            ...(session ? { 'X-Game-Session': session } : {}),
            ...(ticket ? { 'Content-Type': 'application/json' } : {}),
        },
        body: ticket ? JSON.stringify({ ticket }) : undefined,
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
    })
}

// Only coalesce concurrent asset requests. Never retain a completed authorization.
const pending = new Map()
async function validate(key, session, request) {
    const response = await call('progress', key, session, null, request)
    await response.body?.cancel()
    if (response.status === 401 || response.status === 403) return false
    if (response.status !== 200 || !response.headers.get('content-type')?.includes('application/json'))
        throw Error('Session service unavailable')
    return true
}

export default async function middleware(request) {
    const url = new URL(request.url)
    const key = process.env.RIPTIDE_KEY
    if (url.origin !== 'https://shooter.ahsmus.com') return denied()
    const unavailable = () => reply(503, 'Hoprift ist gerade nicht erreichbar. Bitte versuche es erneut.')
    if (!key || key.length < 32) return unavailable()
    try {
        if (url.pathname === '/hoprift/start') {
            if (request.method !== 'POST' || request.headers.get('origin') !== lobby)
                return reply(403, 'Bitte über Hoprift starten.')
            if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded') ||
                Number(request.headers.get('content-length')) > 256) return reply(400, 'Ungültige Anfrage.')
            const ticket = new URLSearchParams(await request.text()).get('ticket')
            if (!ticket || !/^[a-f0-9]{32}$/.test(ticket)) return denied()
            const response = await call('redeem', key, null, ticket)
            if (response.status === 401 || response.status === 403) return denied()
            if (!response.ok) return unavailable()
            const { session } = await response.json()
            if (typeof session !== 'string' || !/^[a-f0-9]{32}$/.test(session)) return unavailable()
            return reply(303, null, {
                Location: url.origin + '/',
                'Set-Cookie': cookie + '=' + session + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=7200',
            })
        }
        const session = request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-hoprift-game=([a-f0-9]{32})(?:;|$)/)?.[1]
        if (!session) return denied()
        if (url.pathname === '/hoprift/session')
            return await validate(key, session, request) ? reply(204, null) : denied()
        if (url.pathname === '/hoprift/progress' || url.pathname === '/hoprift/metrics') {
            const frames = frameTarget(process.env.OPS_INGEST_URL, process.env.OPS_INGEST_TOKEN, process.env.OPS_SERVER_ID)
            if (url.pathname === '/hoprift/progress') return await progress(request, api, key, session, frames)
            return await forwardFrames(request, frames, session, () => validate(key, session, request))
        }
        if (!pending.has(session)) {
            pending.set(session, validate(key, session).finally(() => pending.delete(session)))
        }
        if (!await pending.get(session)) return denied()
        return next({ headers })
    } catch {
        return unavailable()
    }
}

