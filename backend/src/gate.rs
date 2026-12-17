use super::*;
use subtle::ConstantTimeEq;

pub struct Gate {
    secret: Option<String>,
    origin: Option<String>,
    // Global budget also works behind a proxy without trusting forwarded IPs.
    failures: Mutex<(Instant, f64)>,
    pending: Arc<tokio::sync::Semaphore>,
}
impl Gate {
    pub fn new(
        host: &str,
        secret: Option<String>,
        origin: Option<String>,
    ) -> Result<Self, &'static str> {
        let local = matches!(host, "127.0.0.1" | "localhost" | "::1");
        if !local && (secret.is_none() || origin.is_none()) {
            return Err("RIPTIDE_ACCESS und RIPTIDE_ORIGIN erforderlich");
        }
        if secret
            .as_ref()
            .is_some_and(|s| s.trim().len() < 16 || s.len() > 128 || s.trim() != s)
        {
            return Err("Testpasswort muss 16 bis 128 Bytes lang sein");
        }
        if let Some(value) = origin.as_deref() {
            let uri = value
                .parse::<axum::http::Uri>()
                .map_err(|_| "Ungültige Origin")?;
            let scheme = uri.scheme_str().ok_or("Schema fehlt")?;
            let authority = uri.authority().ok_or("Host fehlt")?;
            let loopback = matches!(uri.host(), Some("localhost" | "127.0.0.1" | "[::1]"));
            if authority.as_str().contains('@')
                || value != format!("{scheme}://{authority}")
                || !(scheme == "https" || scheme == "http" && loopback)
            {
                return Err("Exakte HTTPS-Origin ohne Pfad erforderlich");
            }
        }
        Ok(Self {
            secret,
            origin,
            failures: Mutex::new((Instant::now(), 20.)),
            pending: Arc::new(tokio::sync::Semaphore::new(32)),
        })
    }
    pub fn allows(&self, origin: Option<&str>) -> bool {
        if let Some(expected) = &self.origin {
            return origin == Some(expected);
        }
        origin.is_none_or(|o| {
            o.parse::<axum::http::Uri>()
                .is_ok_and(|u| matches!(u.host(), Some("localhost" | "127.0.0.1" | "[::1]")))
        })
    }
    fn check(&self, text: &str, secret: &str) -> bool {
        let mut budget = self.failures.lock().unwrap();
        budget.1 = (budget.1 + budget.0.elapsed().as_secs_f64()).min(20.);
        budget.0 = Instant::now();
        if budget.1 < 1. {
            return false;
        }
        let valid = serde_json::from_str::<Value>(text).is_ok_and(|v| {
            v["type"] == "access"
                && v["key"]
                    .as_str()
                    .is_some_and(|key| bool::from(key.as_bytes().ct_eq(secret.as_bytes())))
        });
        if !valid {
            budget.1 -= 1.
        }
        valid
    }
    pub async fn admit(&self, ws: &mut WebSocket) -> bool {
        let Some(secret) = &self.secret else {
            return true;
        };
        let Ok(_permit) = self.pending.try_acquire() else {
            return false;
        };
        let ok = matches!(tokio::time::timeout(Duration::from_secs(5),ws.recv()).await,Ok(Some(Ok(Message::Text(text)))) if self.check(&text,secret));
        if !ok {
            let _ = ws.send(Message::Text(r#"{"type":"denied"}"#.into())).await;
        }
        ok
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn fail_closed_and_limit_attempts() {
        assert!(Gate::new("0.0.0.0", None, None).is_err());
        let key = "private-test-only";
        for bad in [
            "http://example.org",
            "https://example.org/path",
            "https://a@b",
        ] {
            assert!(Gate::new("0.0.0.0", Some(key.into()), Some(bad.into())).is_err());
        }
        let g = Gate::new(
            "0.0.0.0",
            Some(key.into()),
            Some("https://play.invalid".into()),
        )
        .unwrap();
        assert!(!g.allows(None));
        assert!(!g.allows(Some("https://play.invalid.example")));
        assert!(g.allows(Some("https://play.invalid")));
        let packet = json!({"type":"access","key":key}).to_string();
        assert!(g.check(&packet, key));
        for _ in 0..21 {
            assert!(!g.check("{}", key))
        }
        assert!(!g.check(&packet, key));
    }
}
