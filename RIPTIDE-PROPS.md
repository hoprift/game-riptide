# Riptide · Umgebungsobjekte, zweite Runde

Die 50 Modellrevisionen der ersten Runde bleiben gepinnt. Die 27 zusätzlichen Bibliotheksmodelle sind neue Bauteile für zusammengesetzte Kartenobjekte. Ihre 610 Platzierungen schließen 98 direkte Ersetzungen mit erhaltener Objekt-ID ein. Die 2.351 individuell platzierten Hafen-Meshes bleiben Weltobjekte. Das Spiel lädt sie aus dem Forma-Export.

| Karte | Revisionen | Bearbeitung |
|---|---|---|
| Cala Sol | sh-hafen 5 → 6 → 7 → 8 → 9 | 200 Bauteile für Markt, Kisten, Laternen, Pfosten und Pflanzgefäße. Neue Formen für 1.285 Blüten, 345 Blätter, 228 Baumteile, 197 Früchte, 97 Felsen, 55 Hügel und 144 Wolken. r7 reduziert die Dreieckszahl. r8 erneuert Tor, Windrose, vier Segler und Himmel. r9 korrigiert die Sockelleiste. |
| Nordkai | sh-nordkai 12 → 13 | 110 Bauteile für Container, Kran, Winden, Netze, Kabinen und Poller. |
| Sirocco | sh-sirocco 10 → 11 | 136 Bauteile für Türen, Fenstergitter, Läden, Brunnen, Pflanzgefäße und Truhen. |
| Zephyr | sh-zephyr 8 → 9 → 10 | 100 Bauteile für Gepäck, Schalter, Tram und Stationsdekoration. Schattierung der 74 Meshes. r10 trennt Zierleisten, Lüftung und Embleme. |
| Pelagos | sh-pelagos 5 → 6 | 64 Bauteile für Tanks, Maschinen und Schaltanlagen. Schattierung von zwölf Schwärmen und drei Mantarochen. |
| Frostwerk | sh-frostwerk 8 → 9 | Schattierung des Bergpanoramas. Flache Schneemarkierungen bleiben erhalten. |
| Momiji | sh-momiji 10 | Vorhandene Bibliotheksmodelle bleiben unverändert. |

Ab sh-hafen r9 sind alle drei Importgruppen als Weltgeometrie überarbeitet. Es bleiben keine Entwurfsmeshes. Die Materialgruppen imp_2, imp_5 und imp_7 bleiben getrennt, da der Renderer und die Sichtprüfung die Gruppen unterscheiden.

Die Rezepte und Prüfprotokolle liegen in Forma unter progress/riptide-props. Die Quelldaten der Karten stehen in worlds/sh-*.json. Die Bibliothek wurde mit save und erwarteter Basis 0 ergänzt. Die Weltrevisionen wurden per save, world_performance mit Messung, game_diff und game_sync mit expectedPinned übernommen. Die Kartendaten in backend/maps.json unterscheiden sich ausschließlich in den Revisionen. Die [17 Vergleiche der zweiten Runde](progress/riptide-props/index.html) und [fünf weiteren Hafenvergleiche](progress/riptide-props/harbor/README.md) enthalten die zugehörigen Messdaten.

## Zusätzliche Forma-Modelle

| Modell | Asset-ID | Revision | Dreiecke nah / mittel / fern |
|---|---|---|---|
| Sirocco · Turquoise door | 176c9f34-9861-463f-a578-9179151caa1a | 1 | 468 / 144 / 86 |
| Sirocco · Cedar door | 5f8bdf3c-bfe2-4302-9753-f99f6ebb4ec6 | 1 | 468 / 144 / 86 |
| Sirocco · pierced screen | f550b710-0bbd-4e5c-8578-3eb27d767aef | 1 | 204 / 204 / 204 |
| Sirocco · fountain frieze | 62b088ba-a808-46ac-be4f-058567438957 | 1 | 328 / 142 / 96 |
| Sirocco · cedar shutters | 5e389e2f-d7f4-4756-ab80-a61c6e97eda3 | 1 | 344 / 150 / 120 |
| Sirocco · date chest | 196fffa8-b01e-48b9-9ebb-d6f6d87db7a5 | 1 | 560 / 236 / 236 |
| Nordkai · cargo latch | 3eec840c-2436-4e0d-903e-f25bd3bf39e3 | 1 | 392 / 102 / 102 |
| Nordkai · cargo manifest | 5a29d8ff-0b4d-4aff-a7ed-a290a454760a | 1 | 196 / 70 / 60 |
| Nordkai · cable drum | c1537b69-1a8a-43fb-8c74-bed3a7627465 | 1 | 600 / 332 / 332 |
| Nordkai · rope lattice | 97a4e892-cb01-429a-91f9-4e0c473d71ee | 1 | 280 / 116 / 96 |
| Nordkai · quay reflector | a67eed23-2827-4b5a-b176-956916711efd | 1 | 132 / 36 / 36 |
| Nordkai · crane cab | 2be35e65-808b-4483-b892-fe521de58182 | 1 | 180 / 52 / 52 |
| Pelagos · intake | 64520f6b-9c1c-4ec1-a7de-70561d776ad1 | 1 | 228 / 100 / 100 |
| Pelagos · breaker bank | f1356e5b-25d4-45aa-a6d2-c8f6b2a2689c | 1 | 256 / 96 / 96 |
| Pelagos · shutoff | 71e2a0ef-a12e-40e8-937d-4bb607904b98 | 1 | 264 / 264 / 264 |
| Pelagos · manometer | 201f9d8e-f320-49f1-8e79-893e2bfa124e | 1 | 256 / 180 / 180 |
| Pelagos · service rail | 81e57c09-bdaa-4fa2-9677-f35493326267 | 1 | 156 / 60 / 60 |
| Zephyr · steamer clasp | d303db38-aca0-431b-be6a-78717149f639 | 1 | 308 / 104 / 104 |
| Zephyr · luggage grip | 3891e874-aa5d-4846-b522-862e8c7e1101 | 1 | 256 / 72 / 64 |
| Zephyr · skylight | 13d261df-6f25-44d2-abf7-06d652e2639c | 1 | 208 / 128 / 128 |
| Zephyr · tram hitch | c9a3a068-b624-4b83-9cd4-1e158850d609 | 1 | 288 / 140 / 140 |
| Zephyr · ticket slot | 7a52ffce-91f4-4fb3-919c-c4095a52f6fb | 1 | 268 / 74 / 64 |
| Zephyr · winged crest | 1248d048-5af8-4862-a290-a27cc19ac2bd | 1 | 224 / 128 / 128 |
| Cala Sol · orange grower | b74048bd-233a-4e31-aee7-5752f67cc89b | 1 | 220 / 92 / 92 |
| Cala Sol · crate shoe | af73bbf9-b392-47fc-b319-0fdcdb795261 | 1 | 136 / 104 / 104 |
| Cala Sol · planter rosette | d675b58f-a844-4e7e-adf9-3e32cd55bccc | 1 | 92 / 92 / 92 |
| Cala Sol · gallery lamp | 44f86cb6-706d-4e9b-9bc4-c9d1ee362896 | 1 | 180 / 84 / 84 |
