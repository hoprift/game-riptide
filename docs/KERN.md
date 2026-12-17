# Riptide · Kern im Duell

Der Browser lädt das im Shooter-Repo mitgelieferte SDK 0.12.0. Der eigenständige Rust-Server übersetzt dieselben Bewegungs- und Waffenmodule nativ. Versionierte Quellen unter backend/vendor und die abgeleiteten Kartendaten machen den Build unabhängig von benachbarten Projekten.

## Protokoll ab Phase 57

- Der Client sendet pro Runde fortlaufend nummerierte Eingabeblöcke mit höchstens 24 Einträgen. Der Server begrenzt die verstrichene Simulationszeit, berechnet die Position und quittiert den Zustand mit 34 Zahlen. Der Browser spielt noch offene Eingaben ohne doppelte Geräusche erneut ab.
- Pro Abzug sendet der Client eine Richtung, Waffenindex und Sequenz. Der Server prüft Blickrichtung, Ausrüstung, Frequenz und Magazin, berechnet die Streuung mit Kern und prüft jedes Projektil gegen Deckung und sechs drehbare Trefferboxen. Nur Kopftreffer mit Schusswaffen erhalten den Kopfwert. Arme und Beine nutzen den Körperwert. Haltung und Drehung beeinflussen die Boxen. Animierte Gliedmaßen und sichtbare Kanten können abweichen. Die lokale Schussdarstellung ist eine Vorschau.
- Nachladen startet über `refill` im Eingabeblock. Ein Waffenwechsel bricht es ab. Die Bestätigung enthält `stock` mit Waffenindex, Munition, Restzeit und Schusssequenz. Der Browser berücksichtigt ausstehende Aktionen bei der Korrektur.
- Der Server misst die Laufzeit per WebSocket-Ping und verwendet die halbe geglättete Laufzeit plus 55 ms, höchstens 200 ms. Die Zielposition wird zwischen zwei Zeitpunkten interpoliert. Die Kamera gleicht Abweichungen bis 18 cm allmählich aus. Die Simulation übernimmt den korrigierten Zustand sofort.
- Bei Verbindungsverlust reserviert der Server den Platz 20 Sekunden. Derselbe Tab versucht die Rückkehr bis zu 18 Sekunden mit einem wechselnden Sitzungstoken. Ausdrückliches Verlassen gibt den Platz sofort frei. Ein Serverneustart beendet die Sitzungen.

Client und Server gemeinsam aktualisieren. Vorherige Clients unterstützen dieses Protokoll nicht.

## Prüfen

Im Shooter-Ordner `npm ci`, `node tools/sync-kern.mjs`, `node tools/export-colliders.mjs --check`, `npm test`, `npm run build` und `cargo test --locked --manifest-path backend/Cargo.toml` ausführen. Für die Browserprüfung `npm run dev` und `npm run party` starten. `node check-game.mjs` testet den Build, `node check-range.mjs` den Schießstand und `node check-party.mjs` zwei Browserprofile. CHROME_PATH kann auf Edge zeigen.

Nach geänderter Kartenrevision `node tools/export-colliders.mjs` ausführen. Der Export lädt die gepinnten Forma-Welten mit dem Spielcode. Änderungen an Balance oder Rust-Quellen mit `node tools/sync-kern.mjs --sync` nach SDK-Build und Installation synchronisieren. Das benötigt den benachbarten Kern-Checkout. Die Prüfläufe benötigen ihn nicht.

## Docker und Render

Das Backend stellt nur `/health` und `/party-ws` bereit. Das Webspiel bleibt ein eigener Vite-Build. Bei getrennter Domain für das Frontend den vollständigen `VITE_PARTY_URL` mit Schema `wss://` und Pfad `/party-ws` vor dem Frontend-Build setzen. Ohne diesen Wert nutzt der Browser dieselbe Domain, in der lokalen Entwicklung Port 8790.

- Render-Docker-Service mit Root Directory `backend`, Dockerfile `Dockerfile`, Kontext `.` und leerem Docker Command. Der Prozess übernimmt PORT und bindet im Container an 0.0.0.0. Health Check Path ist `/health`.
- Eine Instanz betreiben. Der Dienst speichert laufende Räume und Wiederverbindungen im Arbeitsspeicher.
- Außerhalb von Loopback sind `RIPTIDE_ACCESS` (zufälliges gemeinsames Testpasswort mit 16–128 Bytes ohne äußere Leerzeichen) und `RIPTIDE_ORIGIN` (exakte HTTPS-Adresse des Frontends inklusive abweichendem Port, ohne Pfad oder abschließenden Schrägstrich) zwingend. Für lokale Tests ist HTTP auf Loopback zulässig. Keine Geheimnisse in Vite-Variablen, Links oder Logs schreiben. Extern WSS über einen TLS-Endpunkt verwenden.
- Das Passwort im Duellfenster eingeben. Die erste Nachricht muss innerhalb von fünf Sekunden den Typ `access` und das Feld `key` enthalten. Der Browser hält das Passwort für die Wiederverbindung im Arbeitsspeicher. Bei Weitergabe Passwort wechseln und Server neu starten. Dabei enden alle Räume. Lokal ohne gesetzte Variablen bleibt der Loopback-Server offen.
- Bis zu 32 gleichzeitige Anmeldeversuche und ein gemeinsames Budget von 20 Fehlversuchen mit einer Erholung um einen Versuch pro Sekunde. Bei Erschöpfung werden auch berechtigte Anmeldungen kurz abgewiesen. Der Zugang eignet sich für einen geschlossenen Test mit vertrauten Teilnehmern.
- Lokal mit `docker build -t riptide-kern:phase57 backend` und `node tools/check-kern-docker.mjs` prüfen. Der Test startet einen kurzlebigen Container mit zufälligem Loopback-Port, verbindet zwei Clients und prüft Zugang, Bewegung, unregelmäßige Eingaben, Nachladen und Wiederverbindung. Mit `--browser` zusätzlich zwei Browserprofile gegen den Container testen. Port 5219 muss frei sein.
- `node --expose-gc tools/benchmark-kern.mjs` vergleicht dieselben Eingaben mit frischen und vorab gepackten Kollisionsdaten. Der Produktionsbuild verwendet statische Karten. Während der Entwicklung werden Änderungen an Forma-Boxen bei jedem Schritt übernommen.
