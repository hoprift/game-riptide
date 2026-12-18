pub struct Gate {
    origin: Option<String>,
}
impl Gate {
    pub fn new(host: &str, origin: Option<String>) -> Result<Self, &'static str> {
        let local = matches!(host, "127.0.0.1" | "localhost" | "::1");
        if !local && origin.is_none() {
            return Err("RIPTIDE_ORIGIN erforderlich");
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
        Ok(Self { origin })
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
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn external_duels_require_an_exact_origin() {
        assert!(Gate::new("0.0.0.0", None).is_err());
        for bad in [
            "http://example.org",
            "https://example.org/path",
            "https://a@b",
        ] {
            assert!(Gate::new("0.0.0.0", Some(bad.into())).is_err());
        }
        let g = Gate::new("0.0.0.0", Some("https://play.invalid".into())).unwrap();
        assert!(!g.allows(None));
        assert!(!g.allows(Some("https://play.invalid.example")));
        assert!(g.allows(Some("https://play.invalid")));
        let local = Gate::new("127.0.0.1", None).unwrap();
        assert!(local.allows(Some("http://127.0.0.1:5218")));
        assert!(!local.allows(Some("https://play.invalid")));
    }
}
