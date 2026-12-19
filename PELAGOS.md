# Pelagos

In der Party unter 1v1 auswählbar. Wie Momiji und Frostwerk gehört Pelagos auch zum kleinen FFA-Kartenpool und zur Zufallsauswahl. Das Observatorium ist 32 × 42 m groß. Beide Seiten nutzen die gleichen Wege um 180° gedreht. Die Startwände unterbrechen die direkte Schusslinie. Vom farbig markierten Aufgang führen zwölf Stufen auf den drei Meter hohen Steg. Der Weg darunter bietet 2,60 m lichte Höhe. Die Außengänge führen um die Drucktanks herum.

## Quelle und Reproduktion

- Forma Studio 1.3.0, Welt sh-pelagos@4, Spiel-ID pelagos. Revision 1 enthält den ersten Entwurf. Revision 2 versetzt die Startwände, ergänzt Schriftzüge und Tanks und reduziert Riff- und Tiergeometrie. Revision 3 ergänzt Druckschleusen, Turbinen, Anzeigen, die Lichtleisten und bewegliche Tiere. Revision 4 ergänzt Wartungsboot, Bodenluke, Rohre und Wegweiser. Alle 56 Kollisionskörper bleiben seit Revision 2 unverändert.
- Eigene Weltblöcke und drei Mantarochen sowie zwölf Schwärme mit je zehn Fischen als bewegliche Weltmeshes. Die Panoramaöffnungen haben Begrenzungscollider. Die deklarierte Ausnahme pelagos-tide am Emitter tide steuert Flossenschläge, Schwarmbewegungen, Lichtbrechung und den Wasserfarbverlauf. Die Geometrie kommt aus Forma. Das gelbe Wartungsboot liegt fest vor dem Westfenster.
- Zwei Instanzen von Ivory Tip Coral, Bibliotheks-ID 0af22dd7-90d8-4901-b404-d482ec8a0715@4. LOD 0/1/2 mit 3840/1878/764 Dreiecken pro Modell. Der Export verwendet LOD 0.
- Reproduzierbares Forma-Paket unter public/worlds/pelagos, über game_diff und game_sync von Revision 2 mit expectedPinned 2 übernommen. Änderungen nur in Forma gemäß [Workflow](docs/FORMA-WORKFLOW.md). Nach dem Sync auch den Server-Snapshot über den Kartenexport des Spiels aktualisieren.
- world_performance mit measure ergab 23 Draw Calls, 57.600 Dreiecke und geschätzt 5,3 MB GPU-Speicher. Das vollständige Paket belegt 7.231.710 Bytes. 56 manuelle Box-Collider, zwei Spawn-Marker bei Z ±17 m.
- pelagos.test.js prüft die Startpositionen, die Sichtlinie, beide Aufgänge und den unteren Durchgang mit der Spielphysik.
