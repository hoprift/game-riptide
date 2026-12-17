# Riptide · Kern im Duell

Der Browser lädt das im Shooter-Repo mitgelieferte SDK 0.12.0. Der eigenständige Rust-Server übersetzt dieselben Bewegungs- und Waffenmodule nativ. Versionierte Quellen unter backend/vendor und die abgeleiteten Kartendaten machen den Build unabhängig von benachbarten Projekten.

## Protokoll ab Phase 55

- Der Client sendet pro Runde fortlaufend nummerierte Eingabeblöcke mit höchstens 24 Einträgen. Der Server begrenzt die verstrichene Simulationszeit, berechnet die Position und quittiert den Zustand mit 34 Zahlen. Der Browser spielt noch offene Eingaben ohne doppelte Geräusche erneut ab.
- Die alte Trefferbehauptung `hit` vom Client hat keine Wirkung. Der Server wertet je Projektil eine Richtung, den Waffenindex und eine Sequenz aus. Er prüft Blickrichtung, Ausrüstung, Frequenz, Magazin, die exportierten Bewegungsboxen und Körper- bzw. Kopftreffer. Die Positionshistorie lässt höchstens 200 ms Rückblick zu. Das Modell nutzt vereinfachte Trefferboxen. Visuelle Dreiecke und serverseitige Treffer können an Kanten voneinander abweichen. Die Streuung entsteht im Client. Der Server leitet ein volles Magazin aus einer ausreichend langen Feuerpause ab.
- Bei Verbindungsverlust reserviert der Server den Platz 20 Sekunden. Derselbe Tab versucht die Rückkehr bis zu 18 Sekunden mit einem wechselnden Sitzungstoken. Ausdrückliches Verlassen gibt den Platz sofort frei. Ein Serverneustart beendet die Sitzungen.

Client und Server gemeinsam aktualisieren. Vorherige Clients unterstützen dieses Protokoll nicht.

## Prüfen

Im Shooter-Ordner `npm ci`, `node tools/sync-kern.mjs`, `node tools/export-colliders.mjs --check`, `npm test`, `npm run build` und `cargo test --locked --manifest-path backend/Cargo.toml` ausführen. Für die Browserprüfung `npm run dev` und `npm run party` starten. `node check-game.mjs` testet den Build, `node check-range.mjs` den Schießstand und `node check-party.mjs` zwei Browserprofile. CHROME_PATH kann auf Edge zeigen.

Nach geänderter Kartenrevision `node tools/export-colliders.mjs` ausführen. Der Export lädt die gepinnten Forma-Welten mit dem Spielcode. Änderungen an Balance oder Rust-Quellen mit `node tools/sync-kern.mjs --sync` nach SDK-Build und Installation synchronisieren. Das benötigt den benachbarten Kern-Checkout. Die Prüfläufe benötigen ihn nicht.
