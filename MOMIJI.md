# Momiji

Die symmetrische Duellkarte wird in Forma gepflegt: Welt **`sh-momiji`**, im Spiel gepinnt auf **Revision 4** (`forma.config.json`). Das Spiel lädt den reproduzierbaren Export aus `public/worlds/momiji/` mit der mitgelieferten Runtime (`public/worlds/momiji/forma-world.js`). `momiji.js` verbindet den Export nur noch mit dem Spiel: Collider für Bewegung und Sicht, der Himmels-Shader und die fallenden Blätter. Zwei begehbare Seitenpavillons bieten erhöhte Wege, die zentrale Pagode verdeckt die Startpunkte. Die 19 Modelle sind in der Forma-Bibliothek unter dem Tag `sh-momiji` editierbar; die Welt referenziert sie mit gepinnten Revisionen (Tabelle unten).

## Bearbeiten

Nur in Forma, siehe [docs/FORMA-WORKFLOW.md](docs/FORMA-WORKFLOW.md): `world_edit {id:'sh-momiji', expectedRevision:4, …}`, dann `world_export {id:'sh-momiji', revision:<neu>, out:'../shooter/public/worlds/momiji', reproducible:true, runtime:true, target:{project:'riptide-shooter', map:'momiji'}}`, Revision in `forma.config.json` anheben, `npm run forma:validate` und `npm test`.

| Revision | Inhalt |
|---|---|
| 1 | Import der Three.js-Szene von Git-Tag `forma-pre-momiji-migration` (19b5580): 974 Props auf 19 verifizierte Bibliotheks-Assets, 135 Box-Collider, Sonne und Himmelslicht, Hintergrund und Exp2-Nebel, 0 Abweichungen |
| 2 | Spawn-Marker `spawn-a` (z = 17) und `spawn-b` (z = −17), Emitter-Marker `leaves` (Laufzeiteffekt) |
| 3 | Teständerung für die Abnahme: Ahorn `maple-avynp4` um 3 m verschoben, exportiert und im Spiel geprüft |
| 4 | Teständerung zurückgenommen, Inhalt identisch mit Revision 2. Im Spiel gepinnt |

**Laufzeit-Ausnahmen** (`forma.config.json → runtimeExceptions`, im Code mit `// forma-exception:` markiert):

- `momiji-sky-shader`: Der Verlaufshimmel mit Sonne und Wolkenbändern ersetzt zur Laufzeit das Material des Props `sky-d5jun2`. Geometrie, Lage und Maßstab kommen aus Forma.
- `momiji-falling-leaves`: 88 animierte Blätter. Anzahl, Bereich (Markergröße 28 × 8 × 40 m), Zyklus, Geschwindigkeiten, Schwingung, Drehung, Zufallsgenerator (LCG 16807) und Startwert `1035914890` stehen im Marker `leaves`; Geometrie und Material kommen vom Asset `sh-momiji-petal` (a8516778-…@1) aus `props.glb`. Der Startwert ist der Zustand des ursprünglichen Generators (Seed 2178) nach den 2083 Zufallszahlen der statischen Szene; die Blätter fallen dadurch exakt wie vor der Migration.

Die GLBs in `public/momiji/` lädt das Spiel nicht mehr. Sie bleiben als Quellreferenz für die Asset-Erkennung des Importers (`forma.config.json → assetSources`, Hash-Vergleich) und für die Galerie `public/momiji/index.html`.

## Migration und Abnahme

`node progress/momiji-acceptance.mjs capture before legacy` rendert den Stand des Git-Tags, `capture after` den Export, `compare before after` vergleicht. Bilder und Berichte: `progress/momiji-acceptance/`.

| Prüfung | Vorher (Three.js-Code) | Nachher (Forma-Export r4) |
|---|---|---|
| 8 Ansichten (Draufsicht, 4 Diagonalen, 2 auf Spielerhöhe, Pavillon innen) | Referenz | 0,002–0,15 % der Pixel > 8/255, nur Kanten und Kreismuster (Lage auf mm gerundet, Rotation ≤ 0,006°) |
| Draw Calls / Dreiecke je Ansicht (mit Schattenpass) | 37 / 286 652 | 37 / 286 652 |
| Collider | 135 | 135, alle exakt (±2 mm) |
| Bodenhöhen (5 229 Punkte, 0,5-m-Raster) | Referenz | maximale Abweichung 0 m |
| Ladezeit im Browser (Dev) | 40 ms, 19 GLB-Anfragen | 31 ms, 6 Anfragen (`props.glb` 714 kB) |
| Szene nach `batchScenery` | 24 Objekte, 20 Meshes, 1 062 Instanzen | 34 Objekte, 20 Meshes, 1 062 Instanzen |

Funktional: `node progress/momiji-paths.mjs` (vier Treppen aus beiden Richtungen bei 30, 60 und 144 fps, Startplätze über beide Flanken verbunden), `momiji.test.js` (Laden über `createMomiji(scene, solid)`, Spawn-Marker, Shader, Blätter, `dispose()` und erneutes Laden), `node check-party.mjs` (Party-Duell auf Momiji mit zwei Browsern), `node progress/momiji-acceptance.mjs dist` (Produktions-Bundle: Momiji → Frostwerk → Momiji ohne Fehler). Ohne laufendes Forma: Build und Tests nutzen nur die eingecheckten Dateien.

Die Quelldaten der Modelle stehen in `progress/momiji-assets.ts`. Die Prüfberichte der Modelle liegen in `progress/momiji-audit.json` und `progress/momiji-checks.json`.

## Modelle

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
