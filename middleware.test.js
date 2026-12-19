import test from 'node:test'
import assert from 'node:assert/strict'
import middleware from './middleware.js'

test('require a live game session, including for static assets', async t => {
    process.env.RIPTIDE_KEY = 'x'.repeat(32)
    const origin = 'https://shooter.ahsmus.com'
    const ticket = 'a'.repeat(32)
    const session = 'b'.repeat(32)
    const request = (path, init) => middleware(new Request(origin + path, init))
    const init = { headers: { cookie: '__Host-hoprift-game=' + session } }
    let valid = true
    let used = false
    const backend = t.mock.method(globalThis, 'fetch', async (url, options) => {
        assert.equal(options.headers.Authorization, 'Bearer ' + process.env.RIPTIDE_KEY)
        if (url.endsWith('/riptide/redeem')) {
            assert.deepEqual(JSON.parse(options.body), { ticket })
            if (used) return new Response(null, { status: 401 })
            used = true
            return Response.json({ session })
        }
        assert.ok(url.endsWith('/riptide/progress'))
        assert.equal(options.headers['X-Game-Session'], session)
        return valid ? Response.json({}) : new Response(null, { status: 401 })
    })
    for (const path of ['/', '/index.html', '/assets/main.js', '/hoprift/session'])
        assert.equal((await request(path)).status, 401)
    const start = source => request('/hoprift/start', {
        method: 'POST', headers: { origin: source }, body: new URLSearchParams({ ticket }),
    })
    assert.equal((await start('https://example.org')).status, 403)
    assert.equal(backend.mock.callCount(), 0)
    const login = await start('https://hoprift.ahsmus.com')
    assert.equal(login.status, 303)
    assert.equal(login.headers.get('location'), origin + '/')
    assert.match(login.headers.get('set-cookie'), /Path=\/; Secure; HttpOnly; SameSite=Lax/)
    assert.equal((await start('https://hoprift.ahsmus.com')).status, 401)
    assert.equal((await request('/', init)).headers.get('x-middleware-next'), '1')
    assert.equal((await request('/hoprift/session', init)).status, 204)
    valid = false
    assert.equal((await request('/', init)).status, 401)
    assert.equal((await request('/assets/main.js', init)).status, 401)
    backend.mock.mockImplementation(async () => { throw Error('offline') })
    assert.equal((await request('/', init)).status, 503)
})

test('authenticated session traces and opt-in frame forwarding', async t => {
    const origin = 'https://shooter.ahsmus.com'
    const session = 'c'.repeat(32)
    const traceparent = '00-'+'1'.repeat(32)+'-'+'2'.repeat(16)+'-01'
    const headers = {origin, cookie:'__Host-hoprift-game='+session, traceparent,
        'X-Hoprift-SDK':'1', 'Content-Type':'application/json'}
    const request = (path, init = {}) => middleware(new Request(origin+'/hoprift/'+path, {headers,...init}))
    const post = (body, extra = {}) => request('metrics',{method:'POST',headers:{...headers,...extra},body})
    const endpoint = 'https://ops.example/api/ops/ingest'
    process.env.RIPTIDE_KEY = 'a'.repeat(32)
    process.env.OPS_INGEST_URL = endpoint
    process.env.OPS_INGEST_TOKEN = 'z'.repeat(32)
    delete process.env.OPS_SERVER_ID
    let valid = true
    const sent = []
    const backend = t.mock.method(globalThis,'fetch',async (url,options) => {
        if (url === endpoint) {
            sent.push(options)
            return new Response(null,{status:202})
        }
        assert.ok(url.endsWith('/riptide/progress'))
        assert.equal(options.headers['X-Game-Session'],session)
        return valid ? Response.json({}) : new Response(null,{status:403})
    })
    assert.equal((await request('session')).status,204)
    assert.equal(backend.mock.calls.at(-1).arguments[1].headers.traceparent,traceparent)
    await request('session',{headers:{...headers,traceparent:'invalid'}})
    assert.equal(backend.mock.calls.at(-1).arguments[1].headers.traceparent,undefined)
    assert.equal((await request('progress')).headers.get('X-Hoprift-Frames'),null)
    assert.equal((await post('{"fps":60}')).status,404)
    process.env.OPS_SERVER_ID = 'riptide-eu'
    assert.equal((await request('progress')).headers.get('X-Hoprift-Frames'),'1')
    assert.equal((await post('{"fps":60}',{origin:'https://example.org'})).status,403)
    assert.equal((await post('{"fps":60}',{'X-Hoprift-SDK':'0'})).status,403)
    assert.equal((await post('{"fps":60}',{cookie:''})).status,401)
    assert.equal((await post(' '.repeat(130))).status,413)
    for (const body of ['null','{}','{"fps":1001}','{"fps":60,"serverId":"other"}'])
        assert.equal((await post(body)).status,400)
    valid = false
    assert.equal((await post('{"fps":60}')).status,401)
    assert.equal(sent.length,0)
    valid = true
    assert.equal((await post('{"fps":59.5}')).status,204)
    assert.equal((await post('{"fps":55}')).status,429)
    assert.equal(sent.length,1)
    assert.equal(sent[0].redirect,'error')
    assert.deepEqual(sent[0].headers,{Authorization:'Bearer '+'z'.repeat(32),'Content-Type':'application/json'})
    const {frames:[{at}]} = JSON.parse(sent[0].body)
    assert.ok(Number.isSafeInteger(at))
    assert.deepEqual(JSON.parse(sent[0].body),{frames:[{serverId:'riptide-eu',fps:59.5,at}]})
})
