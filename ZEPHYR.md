# Zephyr

Zephyr ist eine 2v2-Arena über einem alpinen Wolkenmeer. Beide Teams starten hinter zwei versetzten Abflugschaltern. Die Holzgalerien an den Außenseiten sind drei Meter hoch. Vier Treppen führen hinauf, der Weg unter den Galerien bleibt offen. Auf dem unteren Deck bieten zwei Straßenbahnwagen Deckung. Die Kreuzung unter der geflügelten Bahnhofsuhr verbindet beide Seiten.

## Quelle und Reproduktion

- Forma Studio 1.3.0, Welt sh-zephyr@7, Spiel-ID zephyr. Die erste Arbeitsrevision enthielt doppelte Kennungen an den Gepäckwagen und einen blockierten Windmarker. Revision 2 korrigiert beides. Revision 3 ergänzt Stationseinrichtung, Licht, Bepflanzung und Beschilderung. Revision 4 fügt die Abflugtafeln hinzu und korrigiert die Oberleitung. Revision 5 enthält den Entwurf der Schalterdetails und Animationen. Revision 6 trennt statische Markisen und Plakate von den beweglichen Teilen, korrigiert die Fahnengeometrie und verschiebt die Flugbahnen. Revision 7 schließt die Dachkanten und setzt die Instanzschwelle für den Export auf zwei.
- Eigene Forma-Weltblöcke und Weltmeshes. Vier Lobby Luggage Trolley aus der Forma-Bibliothek mit ID b59e4d12-9f18-4051-a159-4d94564d3aa7@1. Pro Modell 644, 346 und 140 Dreiecke für LOD 0, 1 und 2. Der Export verwendet LOD 0.
- Der Emitter wind steuert die deklarierte Ausnahme zephyr-wind. Ein Luftschiff, drei Ballons, vier Luftschrauben, vier Windfahnen, zwei Sekundenzeiger und drei Schwärme mit je sieben Mauerseglern bewegen sich als dynamische Meshes. Der Farbverlauf des Himmels wird im Spiel berechnet.
- 32 × 84 m mit vier Starts bei X ±3 m und Z 16 bzw. −58 m. Der nördliche Abschluss gate-b bestimmt die Spielfeldgrenze bei −63 m. Die 103 Box-Collider stammen aus der Welt.
- world_performance mit measure ergibt 56.767 Dreiecke, 23 Draw Calls und geschätzt 5,2 MB GPU-Speicher. Vollständiges Paket mit 7.444.101 Bytes.
- Reproduzierbarer Export nach public/worlds/zephyr über game_diff und game_sync mit expectedPinned 4. Weitere Änderungen gemäß [Forma-Workflow](docs/FORMA-WORKFLOW.md) in Forma speichern, mit dem aktuellen Pin synchronisieren und den Server-Snapshot über tools/export-colliders.mjs aktualisieren.
