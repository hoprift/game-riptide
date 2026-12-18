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

