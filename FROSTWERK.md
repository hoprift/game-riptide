# Frostwerk

Die editierbaren Modelle liegen in der Forma-Bibliothek von `agent-threejs-os`. Das Tag ist `sh-frostwerk`, der Alias lautet jeweils `sh-frost-<Dateiname ohne Endung>`. Alle Quellen sind neue Forma-Script-Modelle. Die GLBs in `public/frostwerk` sind unveränderte LOD0-Exporte. Im Spiel werden sie an den jeweiligen Standort verschoben, skaliert und gedreht. Die 16 Modelle wurden mit Forma `assets_check` einschließlich GLB-Rückimport geprüft. Alle 16 bestanden ohne Warnungen.

| Modell | Forma-ID und Revision | Dreiecke LOD0 / LOD1 / LOD2 |
|---|---|---|
| cargo | eb8294e1-c0c8-4c2d-8622-49c09b1933f4@1 | 792 / 426 / 174 |
| yellow | 3c1ccab1-8c82-4b11-8faf-38f8bb954c37@1 | 792 / 426 / 174 |
| red | 51b24112-90eb-40a0-9989-075e65c7004a@1 | 792 / 426 / 174 |
| station | 573aa7f2-1806-40a3-82a3-38f022b0b709@1 | 832 / 448 / 182 |
| lab | ad59ca09-2e82-47a4-981e-2ca098499820@1 | 872 / 470 / 190 |
| tower | d5336181-ce19-47d4-a891-71931947edd6@1 | 260 / 140 / 64 |
| mast | bad32b6f-0b8a-4c09-8a8d-2d47f6abd580@1 | 248 / 132 / 54 |
| dish | a712b12a-f9e9-4e82-b60b-f5824e96f6ab@1 | 592 / 318 / 95 |
| wall | dff84d32-0a69-4fed-b52e-c394eb9d5b9b@1 | 96 / 60 / 20 |
| hall | fe2d47ff-667e-47cd-adff-57e71a73ed46@1 | 1604 / 866 / 352 |
| cable | 39035d3c-742a-4849-ac98-4b2f40f78cf4@1 | 436 / 234 / 94 |
| case | fbbbef06-157b-4f43-99b5-2c2fbb37dd77@1 | 180 / 116 / 44 |
| cylinders | 8e6d6e06-0cfb-4bb9-843c-d2b278f83fd1@1 | 852 / 460 / 186 |
| generator | 2e6afc15-8004-4c69-b6c7-3e471eb0b2d9@1 | 472 / 254 / 102 |
| lift | 5101849b-9775-4986-9c9a-6ea8c8208795@1 | 388 / 208 / 84 |
| marker | 1d71c17c-4335-41de-94c9-68b1787c2e08@1 | 280 / 150 / 61 |

Die Variante `hall` enthält drei Öffnungen und ein sichtdurchlässiges Seitenfenster. `lab` bleibt als geschlossene Vorlage an den Startseiten erhalten. Mit `node progress/frost-paths.mjs` werden der GLB-Import, die Bewegung durch die Labore, die freie Sicht durchs Fenster und die verdeckten Startpunkte geprüft.

Die Karte ist als Layout in `duel-map.js` und `frost-details.js` angelegt. Landschaft, Bodenzeichnung, Licht und Himmel gehören zur Szene. Die Modelle werden über `GLTFLoader` geladen. Ein vollständiges World-Paket ist nicht Bestandteil des Layouts.
