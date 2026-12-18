// A running game must also stop when the Hoprift session is revoked.
if (location.origin === 'https://shooter.ahsmus.com') {
    let checking = false
    async function checkSession() {
        if (checking) return
        checking = true
        try {
            const response = await fetch('/hoprift/session', {
                cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000),
            })
            if (response.status !== 204) location.replace('https://hoprift.ahsmus.com/')
        } catch {
            location.replace('https://hoprift.ahsmus.com/')
        } finally {
            checking = false
        }
    }
    setInterval(checkSession, 30000)
    addEventListener('pageshow', event => { if (event.persisted) checkSession() })
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkSession() })
}

