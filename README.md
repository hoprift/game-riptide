# Riptide · Cala Sol, Frostwerk und Momiji

Klicke in der Lobby unten auf die Karte neben **Spielen**. Im Dialog wählst du **Shooting Range** oder **1 gegen 1**. Die markierte Karte zeigt deine aktuelle Auswahl. Das Solo-Training benötigt einen Desktop-Browser mit WebGL 2, Maus und Tastatur. Vom Start aus geht es über den Platz mit dem Brunnen durch die Torbögen der Markthalle. 20 Trainingshologramme verteilen sich zwischen Ständen und Säulen. Sie kehren nach 2,4 Sekunden zurück und schießen nicht zurück. In der rechten Galerie bewegen sich sechs Zielscheiben, die 1,3 Sekunden nach einem Treffer wieder erscheinen. Das HUD zählt Scheibentreffer separat.

## Start

Die separate [Bayonet-Vorschau](http://127.0.0.1:5218/preview-bayonet/) läuft ebenfalls mit dem Entwicklungsserver. Mit `node preview-bayonet/render.mjs` lässt sie sich unter Windows mit Edge als eigenständige HTML-Datei exportieren.

Einmal `npm ci` ausführen. Die gewünschten Dienste in eigenen Terminals starten. Für den Party-Server wird Rust mit Cargo und Unterstützung für Edition 2024 benötigt.

- `npm run dev` öffnet den Spielserver unter http://127.0.0.1:5218/
- `npm run live` stellt das Studio unter http://127.0.0.1:4180/ bereit. Es liest alle zwei Sekunden den aktuellen Stand aus dem lokalen Server. Statusmeldungen liegen in `progress/*.txt`, Bilder und Clips in `public/live/`. Die Hörprobe ist separat vom stummen Browsermitschnitt verfügbar.

- `npm run party` startet Rust unter 127.0.0.1 auf Port 8790. Unter `/health` antwortet der Dienst mit `ok`. Der Solo-Modus funktioniert auch ohne Rust.

## Frostwerk und Momiji im 1 gegen 1

Über **Party** oben rechts oder **1 gegen 1** und **Spielen** den Namen eingeben und eine Party erstellen. Teile den Link oder den sechsstelligen Code. Die zweite Person öffnet den Link und bestätigt den Beitritt. Der Host wählt im Partyraum Frostwerk, Momiji oder Zufall und zwei, drei oder fünf Siege. Bei Zufall lost der Server für jedes Duell einschließlich Revanchen eine gemeinsame Karte aus. Unter `/momiji/index.html` zeigt der Entwicklungsserver aktuelle Baufortschritte und Aufnahmen. Eine Änderung setzt beide Zusagen zurück. Wenn beide bereit sind, startet der Host das Duell.

Über **Waffenlayout** wählt der Host **Festes Set** für beide Spieler oder **Freier Kauf**. Bei freiem Kauf startet jeder mit der eigenen Auswahl und kann sie während des Duells ändern. Ein festes Set gilt für das gesamte Duell und die Revanche. Es überschreibt die persönliche Auswahl im Browser nicht. Änderungen der Partyregeln setzen die Bereitschaft beider Spieler zurück.

Nach jedem Punkt wechseln die Startseiten. Beide Spieler beginnen mit voller Lebensanzeige und aufgefüllter Ausrüstung. Esc öffnet während des Duells ein lokales Menü. Die Partie läuft weiter. Am Ende können beide **Revanche** wählen. Bis zur zweiten Zusage lässt sich die eigene Entscheidung zurückziehen. Sobald beide zustimmen, beginnt im selben Raum ein neuer Countdown bei 0:0 mit dem bisherigen Rundenziel. **Zur Party** bringt beide zurück in den Partyraum. Verlässt jemand das Duell, endet es und der verbleibende Spieler übernimmt die Party.

Für zwei Rechner im selben vertrauenswürdigen Netzwerk auf dem Host `npm run party` und `npm run lan` starten. Beide Spieler verwenden die von Vite angezeigte Netzwerkadresse. So enthält der kopierte Link die richtige Adresse. Die lokale Adresse 127.0.0.1 ist nur am selben Rechner verwendbar. Für öffentliches Hosting müssen Webclient und Rust-Dienst bereitgestellt werden. Der Webclient unterstützt `VITE_PARTY_URL` beim Build oder einen WebSocket-Proxy für `/party-ws`.

Rust verwaltet Party, Countdown, Lebenspunkte, Punkte und Runden im Arbeitsspeicher. Ein Serverneustart beendet Partys. Bewegungen und geometrische Kontakte berechnet der Browser. Der Server prüft Phase, Runde und zeitliche Plausibilität. Das Spiel ist für private Partys ausgelegt.

Ein roter Bogen zeigt beim Treffer kurz die Richtung des Gegners an. Bei höchstens 30 Lebenspunkten erscheint eine leichte Randwarnung. Weiß kennzeichnet einen Treffer, Gold einen Kopftreffer. Bei schnellen Eliminierungen im Training zählt die Medaille die Serie.

Gegnerische Schritte werden nach Abstand und Blickrichtung in Stereo gemischt. Schnee, Metall und Stein klingen unterschiedlich. In den Laboren und der Markthalle hörst du stärkeren Hall. Geduckte Schritte sind leiser. Halte **G**, um aufrecht und ohne Schritte zu gehen. Falls ein älteres Profil G schon verwendet, bleibt die alte Aktion erhalten. Die Ersatzbelegung findest du unter Steuerung bei „Lautlos gehen“.

Die [Kartenansicht im lokalen Studio](http://127.0.0.1:4180/?map) zeigt den Baufortschritt. `cargo test --manifest-path backend/Cargo.toml` prüft die Serverlogik. `node check-party.mjs` prüft den Ablauf mit zwei Chromium-Profilen bei laufendem Entwicklungs- und Partyserver. Für reproduzierbare Kontakte positioniert der Test eine Figur kurz vor der anderen.

## Steuerung

| Taste | Aktion |
|---|---|
| WASD und Maus | Laufen und umsehen |
| Umschalt + W | Sprinten |
| C halten | Mit leiseren Schritten ducken oder aus dem Sprint rutschen |
| G halten | Aufrecht und langsamer gehen, ohne Schritte zu erzeugen. Sprung und Landung bleiben hörbar. |
| Leertaste | Aus der Hocke aufstehen, im Stehen springen. Beim Vorwärtslaufen an einer niedrigen Kante halten, um dich hochzuziehen. |
| Linke / rechte Maustaste | Schießen / zielen |
| 1 / 2 / 3 oder Mausrad | Zwischen Primärslot, Sekundärslot und festem Bayonet wechseln |
| Tab halten | Spielerliste mit Ping, Kills und Toden. In der Shooting Range entfällt der Ping. |
| T | Emote starten und stoppen, auch in der Lobby |
| I | Modell in der Ego-Perspektive ansehen. Die sechssekündige Bayonet-Inspektion läuft in einer Schleife bis zum erneuten Tastendruck oder zur nächsten Aktion. |
| B | Kaufmenü in der laufenden Runde öffnen |
| R | Manuell nachladen. Währenddessen ist das Fadenkreuz grau. |
| V | In der Shooting Range zwischen Ego- und Verfolgerkamera wechseln |
| M | Ton umschalten |
| Esc | Offenen Dialog schließen oder die Pause ein- und ausschalten |

## Waffenmenü

Drücke in der laufenden Runde **B**. Wähle im ersten Slot AK-47, SCAR oder Sniper, im zweiten Deagle oder Pump. Jede Auswahl wird sofort übernommen und lokal gespeichert. B, Esc oder das X schließen das Menü. Die Auswahl ist im Training kostenlos. Beim Wechsel innerhalb einer Runde behält jedes Modell seinen eigenen Munitionsstand. Die mintfarbene Silhouette unten rechts markiert die aktive Auswahl.

## Spielbalance

In `balance.json` hat jedes Modell einen Eintrag. Die Reihenfolge entspricht den Modell-IDs. Behalte sie für bestehende Speicherstände bei. Der Browser importiert die Datei, Rust bindet sie beim Kompilieren ein. Nach Änderungen den Party-Server mit `npm run party` neu starten und für die Produktionsversion den Client neu bauen.

- `max` legt die Kapazität fest. `interval`, `draw` und `reload` sind Sekunden für Aktionsabstand, Ziehen und Nachladen.
- `body` und `head` sind Spielpunkte pro Treffer. Bei der Pump gibt `pulses` die Anzahl der einzelnen Trefferprüfungen je Aktion an.
- Bis `falloffStart` gilt der volle Wert. Bis `falloffEnd` sinkt er linear auf den Anteil `minFactor`. Entfernungen sind Spielmeter zwischen den Figuren. Bei einem Mindestanteil von null endet die Reichweite dort.
- `melee` markiert das permanente Bayonet auf Platz 3. Es hat keine Munition. Die zwei wählbaren Plätze bleiben getrennt im Browser gespeichert.

## Einstellungen

Unter **Grafik → Kamerabewegung** regelst du die Neigung in Kurven, das Abfedern bei Landungen und den zusätzlichen Bildwinkel im Sprint. Bei 0 % bleiben diese Effekte aus. Ist im Betriebssystem reduzierte Bewegung aktiviert, starten neue Profile bei 0 %. Die Einstellung **Audio → Treffer & Menüs** umfasst auch die Rundensignale.

Im Partyraum wählt der Host unter **Waffenlayout** die gemeinsame Perspektive. **First Person** ist voreingestellt. Wie **Third Person** gilt die Auswahl für alle Runden und jede Revanche. Ein Wechsel vor dem Start setzt die Bereitschaft beider Spieler zurück. Im Duell bleibt die Perspektive auch bei Emotes gesperrt.

In der Lobby oben rechts und nach Esc findest du die Einstellungen. Änderungen, der persönliche Kameramodus für die Shooting Range und Ton werden im localStorage dieses Browsers für diese lokale Adresse gespeichert. Die Schlüssel heißen `riptide.settings.v1` und `riptide.pair.v1`. Zurücksetzen betrifft den geöffneten Bereich. Eine neue Runde beginnt mit voller Munition und null Punkten.

- Grafik bietet Auflösung, dynamische Schatten, separate FPS- und Ping-Anzeigen und HUD-Größe (65–150 %). Das Fadenkreuz hat eigene Größenregler.
- Unter Steuerung lassen sich alle Spielaktionen umbelegen. Bei Doppelbelegung tauschen die Aktionen ihre Tasten. Esc bleibt für Menüs und die Mausfreigabe reserviert. Verlangt der Browser nach der Pause eine erneute Mausaktivierung, genügt ein Klick ins Spiel.
- Im Fadenkreuz-Editor passen Farbe, Stärke, Abstand, Länge, Punkt und Kontur die Vorschau und das HUD gemeinsam an. Ein rotes Sperrsymbol warnt in der Schulteransicht, wenn die Figur keine freie Sicht auf den Mittelpunkt des Fadenkreuzes hat. Die Markierung öffnet sich zusätzlich mit der Streuung. Zielen reduziert sie, beim Springen nimmt sie zu.
- Audio regelt eigene Bewegungen, gegnerische Schritte, Schüsse, Lobby-Musik, Umgebung und Treffer- und Kaufgeräusche getrennt.
- Unter Looks stehen für jedes Modell das Original und eine weitere Variante bereit. Solar, Neon, Glacier, Eclipse und Jungle sind voreingestellt.

## Entwicklung

Das [Studio für den Feinschliff](http://127.0.0.1:4180/?polish) zeigt dieselbe Eingabefolge vor und nach den Bewegungsänderungen. Für die Hörprobe muss auch der Entwicklungsserver laufen. `node check-polish.mjs` rendert beide Clips mit dem Vergleichsstand `19b5580` aus der Git-Historie und der aktuellen Arbeitskopie. Der Test nutzt einen festen Zeitschritt, beide Kameraperspektiven und keine Schatten. `node check-audio.mjs` rendert die Hörprobe aus dem Audiocode.

Nach dem Build prüft `node check-game.mjs` die lokale Produktionsversion in Playwright Chromium einschließlich Speichern, Tastentausch, HUD-Silhouetten und Bewegen. Dabei werden nur Dateien aus dem Build geladen. Die Screenshots entstehen mit reduzierter Auflösung, um die Grafikoption zu testen.

`npm test` prüft die Bewegungsphysik. `npm run build` erzeugt das Spiel in `dist/`. Für die Browseraufnahme bei laufendem Spielserver Playwright Chromium und FFmpeg installieren und `node capture.mjs` ausführen. Optional kann CHROME_PATH auf eine vorhandene Chromium-Installation zeigen. Das Skript legt Aufnahmen in `progress/` ab. Ausgewählte Aufnahmen zur Veröffentlichung im lokalen Studio nach `public/live/` kopieren.

Die [Modellliste für Frostwerk](FROSTWERK.md) enthält die Forma-IDs der Duellkarte. Die Geometrie in `map.js` entsteht in Three.js mit Seed 1463. Der Boden des Platzes liegt bei Y = 0. Die umgebende Küste ist Kulisse. Die sieben wiederverwendeten GLBs stammen aus dem Forma-Rennspiel-Export in `../agent-threejs-os/demo/racing/pack`. IDs, Revisionen und Detailstufen stehen in `props/sources.json`.

### Forma

Alle statischen Umgebungen entstehen in Forma Studio (`../agent-threejs-os`). Das Spiel lädt nur deren Exporte. Regeln: [AGENTS.md](AGENTS.md), Ablauf und Befehle: [docs/FORMA-WORKFLOW.md](docs/FORMA-WORKFLOW.md), Stand der Maps: [docs/FORMA-MIGRATION.md](docs/FORMA-MIGRATION.md). Momiji lädt die Welt `sh-momiji@4` aus `public/worlds/momiji/` ([MOMIJI.md](MOMIJI.md)), Frostwerk die Welt `sh-frostwerk@5` aus `public/worlds/frostwerk/` ([FROSTWERK.md](FROSTWERK.md)). Hafen ist noch Three.js-Code und steht mit seinen Einzelbefunden in `forma.baseline.json`. Änderungen kommen über Formas Game Bridge (`game_diff`, `game_sync`) ins Spiel; mit `npm run dev` und `?forma-live` erscheinen neue Revisionen live, ohne den Pin zu ändern.

`npm run forma:status` zeigt den Stand. `npm run forma:check` meldet neue statische Weltinhalte im Code, `npm run forma:validate` prüft die Pakete. Beide laufen vor jedem `npm run build`. `npm test` enthält dieselbe Prüfung.

