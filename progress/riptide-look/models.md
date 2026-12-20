# Riptide · Umgebungen und Modelle

Ausgangsstand 7e0d5c0, Forma 1.3, KERN 0.38 für Grafik und 0.37.0-riptide.1 für die bestehende Spiellogik. [Interaktiver Vergleich](index.html)

Alle Welten wurden mit save, world_performance (measure), game_diff und game_sync mit expectedPinned übernommen. Die Nummern in der Tabelle sind Weltrevisionen. Das Serverpaket enthält dieselben Starts und Kollisionsboxen. Momiji 10 korrigiert nach dem ersten Sync auf 9 die Petal-Revision im Effektmarker.

| Welt | Revision | Profil | Props | Draw Calls im Export | Dreiecke im Export |
|---|---|---|---:|---:|---:|
| sh-hafen | 4 → 5 | tropical | 24 | 26 | 235920 |
| sh-sirocco | 9 → 10 | golden | 45 | 6 | 77900 |
| sh-nordkai | 11 → 12 | neutral | 25 | 7 | 72868 |
| sh-momiji | 8 → 10 | golden | 974 | 19 | 308640 |
| sh-frostwerk | 7 → 8 | neutral | 101 | 19 | 193824 |
| sh-pelagos | 4 → 5 | tropical | 2 | 23 | 57600 |
| sh-zephyr | 7 → 8 | golden | 4 | 23 | 58767 |

## Messung im Spielrenderer

| Karte | Median ms | P95 ms | Draw Calls | Dreiecke |
|---|---:|---:|---:|---:|
| Cala Sol | 2,65 → 2,45 | 8,30 → 3,30 | 34 → 35 | 410.710 → 435.446 |
| Sirocco | 2,35 → 2,75 | 6,30 → 10,90 | 13 → 13 | 176.026 → 155.802 |
| Nordkai | 1,10 → 1,70 | 5,20 → 8,60 | 13 → 15 | 145.994 → 145.738 |
| Momiji | 2,90 → 3,20 | 4,40 → 4,90 | 38 → 38 | 580.150 → 612.950 |
| Frostwerk | 2,55 → 2,70 | 4,80 → 6,40 | 39 → 39 | 358.098 → 385.442 |
| Pelagos | 2,40 → 2,90 | 7,70 → 8,50 | 24 → 24 | 88.800 → 88.800 |
| Zephyr | 2,75 → 2,80 | 6,50 → 7,20 | 28 → 28 | 92.873 → 96.873 |

Je 72 Bilder pro Karte und Fassung mit Schatten und synchronem readPixels, High, 960 × 540, RTX 4060 Ti, Chromium. Drei Paare im selben Browser in der Reihenfolge alt, neu, neu, alt, alt, neu. Jeweils acht Aufwärmbilder und 24 Messbilder. Die letzte Bildstatistik enthält auch Schatten und Postprocessing und ist daher größer als die Exportstatistik. Das Ergebnis misst den Renderer ohne Matchlogik. Einzelne lange Frames und parallel laufende Programme können vor allem das 95. Perzentil beeinflussen. Siehe [Rohdaten](paired.json).

## Umfang und Grenzen

Die Beleuchtung, Farbstimmung und Fernmodelle wurden auf die Karten abgestimmt. Bei schon detaillierten Modellen wie dem Leuchtturm blieb die Grundform erhalten. Neue Geometrie umfasst unter anderem Griffe, Verschlüsse, profilierte Kanten, Brunnenringe und Torwappen. Die Sirocco-Palme nutzt die vorhandene Revision 4. Die beiden Shader-Kuppeln von Momiji und Frostwerk bleiben bei Revision 1.

Die Grundflächen sind gebaute Kartenflächen. KERN shadeLandscape bearbeitet ihre Materialien. Die beiden Meerflächen verwenden die vorhandenen Forma-Blöcke mit eigenem Material und einem Wellen-Shader. Pelagos behält die Unterwasserprojektion. Keine neue Höhenkarte und keine Änderung der Laufwege. Die 2.354 importierten Hafen-Meshes bleiben Entwürfe, darunter 1.350 Blüten- und Blattinstanzen mit Wind, 1.001 weitere Polyeder und drei Restmeshes. Sie sind keine freigegebenen Bibliotheksmodelle. Dynamische Zielgruppen behalten ihre Bindungen. Das Zusammenlegen der ähnlichen Materialslots würde unter anderem die Vegetation mit der Architektur mischen. Die Sirocco-Kisten und Momiji-Ahorne sind die größten wiederholten Posten. Die Weltpakete instanzieren die Nahmodelle. Die drei geprüften Bibliotheksstufen bedeuten keinen automatischen LOD-Wechsel im Match. Bei einigen Fernmodellen bleibt die Dreieckszahl gleich, beim Gepäckwagen steigt sie durch die Vereinfachung um acht.

## Bibliothek

Die Spalte Quelle bezeichnet die zur Bearbeitung verwendete Forma-Revision. Alle 153 Stufen wurden gebaut, auditiert und als GLB zurückgelesen. Die Maßänderungen bleiben bei maximal vier Zentimetern pro Achse.

| Modell | Asset-ID | Pin alt | Quelle | Pin neu | Nah / Mittel / Fern |
|---|---|---:|---:|---:|---:|
| Sole Produce Cart | c1208e3f-0af3-4c58-b45d-0e40d1cb4d75 | 3 | 3 | 5 | 4836 / 934 / 934 |
| Sole Fruit Crate | e58ecac5-cb22-4069-814b-86dc48c54d00 | 4 | 4 | 6 | 3232 / 812 / 812 |
| Sole Scooter | 97b4ac0a-39e8-4a58-916e-cd2c1b3eb2ed | 4 | 4 | 5 | 4434 / 798 / 792 |
| Sole Tricolore Pennants | 129d4549-50a1-4c28-96b5-3df0dc951025 | 3 | 3 | 4 | 1196 / 176 / 174 |
| Sole Piazza Lamp | 86a048e8-2173-46e8-b1f9-38fbe833a7dd | 4 | 4 | 5 | 3894 / 414 / 167 |
| Sole Cafe Set | 0568cdf7-f0f1-4929-a2a5-de3e522f46ad | 4 | 5 | 6 | 3408 / 878 / 878 |
| Sole Piazza Bench | a6912822-3d3f-4ed6-8aee-8588af4b205c | 4 | 5 | 6 | 4760 / 308 / 308 |
| Sirocco fountain | 7652b1d7-0f84-41ec-bab6-f02b836a88ac | 3 | 3 | 4 | 4948 / 2175 / 1100 |
| Sirocco palm | 5176ce17-53b0-4535-9218-50d0f332b102 | 3 | 4 | 4 | 1408 / 137 / 53 |
| Sirocco stall | 703b72da-c41c-401e-bd0a-427d736beaea | 3 | 3 | 4 | 4024 / 2080 / 592 |
| Sirocco crate | 32e9482a-69c6-40e2-b749-86e7d2dd3b8c | 3 | 3 | 4 | 1080 / 488 / 488 |
| Headland Lighthouse | 1993eff5-0960-4835-afee-8b609595d5b8 | 3 | 3 | 4 | 2000 / 888 / 888 |
| Medieval Barrel | 79e53ce8-9ea8-45f0-916f-f065311e1847 | 5 | 5 | 7 | 2320 / 1512 / 1512 |
| Coast Day Sailer | 0224144f-5440-43b8-b9fc-22f18eab8109 | 4 | 5 | 6 | 2316 / 693 / 646 |
| Clara Regatta Buoy | 6b6f735b-9e5f-4db3-bc15-34c516075007 | 3 | 3 | 5 | 1032 / 636 / 632 |
| Momiji peak | 0c027d9d-bbbc-4076-877d-46923b630c8c | 3 | 3 | 4 | 528 / 178 / 178 |
| Momiji maple | 1f4da6f2-19ae-4c76-8418-3aeba7257be6 | 4 | 4 | 5 | 2580 / 980 / 950 |
| Momiji tile | 3c135898-5f85-48fc-94d9-1941f5d4ab79 | 3 | 3 | 4 | 44 / 12 / 12 |
| Momiji paver | 178c9f24-8add-4970-9116-a28c5a71f6b5 | 3 | 3 | 4 | 104 / 16 / 16 |
| Momiji runner | 6a7a2707-49cb-4c42-a15c-869d0f447f1b | 3 | 3 | 4 | 128 / 32 / 28 |
| Momiji wall | bca6ed14-4b6f-4bfb-80a2-2ea0b21ed587 | 4 | 4 | 5 | 640 / 96 / 96 |
| Momiji gate | 695bc216-5544-4c3b-a8dc-855231c31380 | 4 | 4 | 5 | 2888 / 208 / 204 |
| Momiji light | cea161cb-d37d-4776-a0ce-817fa141ac75 | 4 | 4 | 5 | 868 / 276 / 276 |
| Momiji stone | e3d4ba90-8db5-4ec4-828a-603518e541fe | 3 | 3 | 4 | 396 / 60 / 60 |
| Momiji barrel | 29c3c593-cf5a-42d4-9c0d-3138e4c4211c | 3 | 3 | 4 | 948 / 252 / 252 |
| Momiji garden | c6c7c22d-bbb6-4bb8-8e26-5e5c52452fab | 3 | 3 | 4 | 1640 / 202 / 202 |
| Momiji lantern | 9793b554-2dcc-4997-81c5-a8ad6cc5c391 | 3 | 3 | 4 | 1168 / 370 / 274 |
| Momiji hall | 1964f243-02a7-4e96-8429-62bd1cd14278 | 4 | 4 | 5 | 3708 / 380 / 380 |
| Momiji roof | 3c0dd03d-5914-4c4a-90aa-9ba1fb85ce49 | 3 | 3 | 4 | 2312 / 184 / 184 |
| Momiji spire | 252c0bc5-95b2-43a9-b0e5-9d6bf434b839 | 3 | 3 | 4 | 980 / 316 / 316 |
| Momiji step | aefc7a3b-d6a0-415f-8e47-b0825e6beaab | 3 | 3 | 4 | 148 / 24 / 24 |
| Momiji shrine | 943533c6-ae23-4a7e-b32f-8d87e58faf8c | 4 | 4 | 5 | 2396 / 364 / 364 |
| Momiji petal | a8516778-c199-4109-a86f-f0193dfbff90 | 3 | 3 | 4 | 40 / 24 / 24 |
| Frostwerk Radome | d5336181-ce19-47d4-a891-71931947edd6 | 3 | 3 | 4 | 2840 / 260 / 260 |
| Frostwerk Beacon | bad32b6f-0b8a-4c09-8a8d-2d47f6abd580 | 3 | 3 | 4 | 2108 / 140 / 140 |
| Frostwerk Barrier | dff84d32-0a69-4fed-b52e-c394eb9d5b9b | 3 | 3 | 4 | 912 / 96 / 96 |
| Frostwerk Transit Lab | fe2d47ff-667e-47cd-adff-57e71a73ed46 | 3 | 3 | 4 | 4836 / 866 / 802 |
| Frostwerk Research Lab | ad59ca09-2e82-47a4-981e-2ca098499820 | 3 | 3 | 4 | 4488 / 470 / 324 |
| Frostwerk Polar Cargo | eb8294e1-c0c8-4c2d-8622-49c09b1933f4 | 3 | 3 | 4 | 3200 / 704 / 704 |
| Frostwerk Polar Cargo red | 51b24112-90eb-40a0-9989-075e65c7004a | 3 | 3 | 4 | 3312 / 704 / 704 |
| Frostwerk Polar Cargo yellow | 3c1ccab1-8c82-4b11-8faf-38f8bb954c37 | 3 | 3 | 4 | 3424 / 704 / 704 |
| Frostwerk Relay | 573aa7f2-1806-40a3-82a3-38f022b0b709 | 3 | 3 | 4 | 3432 / 650 / 650 |
| Frostwerk Dish | a712b12a-f9e9-4e82-b60b-f5824e96f6ab | 3 | 3 | 4 | 1864 / 386 / 386 |
| Frostwerk generator | 2e6afc15-8004-4c69-b6c7-3e471eb0b2d9 | 3 | 3 | 4 | 2496 / 270 / 270 |
| Frostwerk cylinders | 8e6d6e06-0cfb-4bb9-843c-d2b278f83fd1 | 3 | 3 | 4 | 1980 / 460 / 230 |
| Frostwerk case | fbbbef06-157b-4f43-99b5-2c2fbb37dd77 | 3 | 3 | 4 | 2032 / 180 / 180 |
| Frostwerk marker | 1d71c17c-4335-41de-94c9-68b1787c2e08 | 3 | 3 | 4 | 888 / 280 / 280 |
| Frostwerk cable | 39035d3c-742a-4849-ac98-4b2f40f78cf4 | 3 | 3 | 4 | 2356 / 234 / 136 |
| Frostwerk lift | 5101849b-9775-4986-9c9a-6ea8c8208795 | 3 | 3 | 4 | 2820 / 268 / 264 |
| Ivory Tip Coral | 0af22dd7-90d8-4901-b404-d482ec8a0715 | 4 | 4 | 5 | 3840 / 1878 / 1322 |
| Lobby Luggage Trolley | b59e4d12-9f18-4051-a159-4d94564d3aa7 | 1 | 1 | 2 | 1144 / 468 / 476 |
