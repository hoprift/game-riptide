# Momiji

Die symmetrische Duellkarte liegt in `momiji.js`. Die Arena lädt 19 eigene Forma-Exporte aus `public/momiji/`. Zwei begehbare Seitenpavillons bieten erhöhte Wege, die zentrale Pagode verdeckt die Startpunkte. Alle 19 Modelle haben die Forma-Prüfung mit GLB-Rückimport ohne Warnungen bestanden. Das Layout ist eine Three.js-Szene. Die Props sind einzeln in der Forma-Bibliothek unter dem Tag `sh-momiji` editierbar.

Die Quelldaten für die Exporte stehen in `progress/momiji-assets.ts`. Die jüngsten Prüfberichte liegen in `progress/momiji-audit.json` und `progress/momiji-checks.json`. Der Test `node progress/momiji-paths.mjs` prüft alle vier Treppen aus beiden Richtungen sowie die Verbindung der Startplätze über beide Flanken.

| Modell | Forma-ID und Revision | Dreiecke LOD0 / LOD1 / LOD2 |
|---|---|---|
| sh-momiji-barrel | 29c3c593-cf5a-42d4-9c0d-3138e4c4211c@1 | 252 / 200 / 66 |
| sh-momiji-garden | c6c7c22d-bbb6-4bb8-8e26-5e5c52452fab@1 | 320 / 172 / 70 |
| sh-momiji-gate | 695bc216-5544-4c3b-a8dc-855231c31380@2 | 360 / 194 / 78 |
| sh-momiji-hall | 1964f243-02a7-4e96-8429-62bd1cd14278@2 | 444 / 238 / 96 |
| sh-momiji-lantern | 9793b554-2dcc-4997-81c5-a8ad6cc5c391@1 | 688 / 370 / 150 |
| sh-momiji-light | cea161cb-d37d-4776-a0ce-817fa141ac75@2 | 340 / 183 / 74 |
| sh-momiji-maple | 1f4da6f2-19ae-4c76-8418-3aeba7257be6@1 | 1816 / 980 / 398 |
| sh-momiji-paver | 178c9f24-8add-4970-9116-a28c5a71f6b5@1 | 24 / 12 / 8 |
| sh-momiji-peak | 0c027d9d-bbbc-4076-877d-46923b630c8c@1 | 288 / 154 / 62 |
| sh-momiji-petal | a8516778-c199-4109-a86f-f0193dfbff90@1 | 24 / 24 / 8 |
| sh-momiji-roof | 3c0dd03d-5914-4c4a-90aa-9ba1fb85ce49@1 | 216 / 116 / 46 |
| sh-momiji-runner | 6a7a2707-49cb-4c42-a15c-869d0f447f1b@1 | 60 / 32 / 12 |
| sh-momiji-shrine | 943533c6-ae23-4a7e-b32f-8d87e58faf8c@2 | 540 / 290 / 118 |
| sh-momiji-sky | db304836-31aa-4d16-9037-c389a90bd83e@1 | 20 / 20 / 20 |
| sh-momiji-spire | 252c0bc5-95b2-43a9-b0e5-9d6bf434b839@1 | 380 / 205 / 82 |
| sh-momiji-step | aefc7a3b-d6a0-415f-8e47-b0825e6beaab@1 | 24 / 16 / 4 |
| sh-momiji-stone | e3d4ba90-8db5-4ec4-828a-603518e541fe@1 | 60 / 52 / 28 |
| sh-momiji-tile | 3c135898-5f85-48fc-94d9-1941f5d4ab79@1 | 12 / 12 / 4 |
| sh-momiji-wall | bca6ed14-4b6f-4bfb-80a2-2ea0b21ed587@2 | 96 / 50 / 20 |
