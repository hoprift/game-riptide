# Forma-Workflow für Riptide

Forma Studio (`../agent-threejs-os`, überschreibbar mit `FORMA_HOME`) verwaltet alle statischen 3D-Umgebungen: Props, Maps, Collider, Lichter, Umgebung und Platzierungen. Das Spiel lädt nur versionierte Exporte (`public/worlds/<map>/`, Format `forma.world.pack`) und ordnet Markern Spiellogik zu. Die Regeln stehen kurz in [AGENTS.md](../AGENTS.md); dieses Dokument erklärt Ablauf, Prüfungen und Werkzeuge.

## Architektur

```text
Forma Studio / MCP (Ultra)                         Riptide
──────────────────────────                         ─────────────────────────────────────────────
library/<uuid>.<rev>.json  ─┐                      forma.config.json   Projekt, Maps, world@revision,
worlds/<id>.<rev>.json     ─┼─ world_export ─────▶ public/worlds/<map>/  Budgets, Ausnahmen, Compliance
  (props, blocks, meshes,   │  out, reproducible,     manifest.json   Quelle, Hashes, Abhängigkeiten
   groups, lights, markers, │  runtime, target        world.glb, props.glb, colliders.json,
   colliders, environment)  │                         markers.json, lights.json, nav.json,
worlds/imports/  (Berichte) ┘                         world.json, forma-world.js, forma-terrain.js
                                                   <map>.js  →  loadWorld(scene, '/worlds/<map>/')
                                                              Collider → Bewegung, Marker → Spiellogik,
                                                              deklarierte Laufzeiteffekte
```

- **Builds ohne Forma:** Alle Exporte liegen im Repo. `npm run build` prüft Code und Pakete offline.
- **Integrationsprüfung mit Forma:** `npm run forma:validate` erkennt Forma (`FORMA_HOME` oder `forma.path`), prüft die Mindestversion, ob gepinnte Welt- und Asset-Revisionen existieren, und exportiert die gepinnte Revision erneut in einen Temp-Ordner: Jede Datei muss byte-identisch sein.

## Befehle

| Befehl | Zweck |
| --- | --- |
| `npm run forma:status` | Forma gefunden, Version, Maps (`legacy`/`migrated`, `world@revision`), Zustand der Pakete, Legacy-Befunde je Map, Laufzeit-Ausnahmen |
| `npm run forma:check` | AST-Prüfung aller Map- und unklassifizierten Module gegen die Baseline. Neue Befunde → Exit 1 mit `Datei:Zeile:Spalte  Regel  Meldung` und Forma-Workflow. `-- --json`, `-- --prune` |
| `npm run forma:validate` | Pakete: Manifest, Paketversion, SHA-256 jeder Datei, keine fremden Dateien, Collider, Marker, Ziele der Laufzeit-Ausnahmen, gepinnte Revisionen; mit Forma zusätzlich Re-Export. `-- --offline`, `-- --json` |
| `npm run build` | `prebuild`: `forma:check` und `forma:validate --offline`, dann `vite build` |
| `npm test` | enthält `tools/forma/forma.test.mjs` (Regeln, Baseline, Pakete und das Projekt selbst) |

## Compliance-Prüfung

Die Prüfung parst jede Datei mit dem oxc-Parser aus Vite (`rolldown/parseAst`) und wertet den Syntaxbaum aus, keine Textsuche.

| Regel | Findet |
| --- | --- |
| `static-geometry` | `new BoxGeometry(…)` und alle anderen Geometrie-Konstruktoren |
| `mesh-construction` | `new Mesh`, `InstancedMesh`, `BatchedMesh`, `Points`, `Line…` |
| `geometry-merge` | `mergeGeometries`, `BufferGeometryUtils.*` |
| `placement-list` | Tabellen aus Koordinaten oder `{x, y, z}`-Objekten |
| `procedural-layout` | Schleifen und `forEach`/`map`, die Objekte erzeugen, hinzufügen, platzieren oder Collider anlegen |
| `collider-list` | `solid(…)`/`box(…)` mit festen Zahlen, `new Box3(…)` |
| `static-placement` | `.position/.scale/.rotation.set(…)` mit festen Zahlen, Platzierungsaufrufe wie `put('name', x, y, z)` |
| `static-environment` | Lichter, `Fog`, Hintergrund und Umgebung der Szene |
| `direct-asset` | GLB/GLTF außerhalb von `/worlds/` laden |
| `unknown-exception` | `// forma-exception:` ohne passende Laufzeit-Ausnahme |

**Klassen** (`forma.config.json → compliance`): Map-Module (`maps[].modules`, `classes.map`) und **unklassifizierte** Dateien werden geprüft. Neue Dateien sind automatisch unklassifiziert, also geprüft. Laufzeitcode (Waffen, Avatare, Effekte, UI, Netzwerk, Debug) steht mit Begründung unter `classes.runtime` und wird nicht auf Weltgeometrie geprüft. Tests, Checks und Build-Dateien stehen unter `exclude`.

**Laufzeit-Ausnahmen:** Dynamischer Code in einem Map-Modul (z. B. fallende Blätter, ein Himmels-Shader) braucht einen Eintrag in `runtimeExceptions` (`id`, `map`, `category`, `target` im Export, `reason`) und direkt davor `// forma-exception: <id>`. Die Ausnahme gilt nur für die folgende Anweisung oder Funktion. `forma:validate` prüft, dass das Ziel (`marker:<id>`, `prop:<id>`) im Export existiert, damit Ausgangsdaten und Assets aus Forma kommen.

**Baseline** (`forma.baseline.json`): Einzelne Legacy-Befunde mit Fingerabdruck aus Datei, Regel und normalisiertem Code (ohne Zeilennummer, mit Vorkommen-Zähler). Verschobener Code bleibt erkannt, jeder neue oder geänderte Befund auch in alten Dateien ist neu. Ganze Dateien oder Ordner lassen sich nicht freigeben. Die Baseline wächst nie: `--init` nur ohne Baseline, `--prune` entfernt nur behobene Einträge, und `forma:check` lehnt Einträge ab, die nicht in der committeten Baseline stehen. Nach der Migration einer Map werden ihre Einträge mit `--prune` entfernt.

## Arbeiten an Props und Maps

1. `npm run forma:status`. Fehlende Funktion in Forma? Zuerst dort ergänzen.
2. In Forma arbeiten (Studio oder MCP, siehe Token-Workflow). Props nach Formas `AGENTS.md` gestalten und prüfen; Welt mit `world_edit`/`world_region` und `expectedRevision` ändern.
3. Über die Game Bridge übernehmen (Forma 1.2, in Forma ausgeführt; Projekt `riptide-shooter` ist in Formas `projects.json` registriert):

```jsonl
{"op":"game_status","a":{}}
{"op":"game_diff","a":{"map":"momiji"}}
{"op":"game_sync","a":{"map":"momiji","expectedPinned":4}}
{"op":"game_validate","a":{"map":"momiji","reexport":true}}
```

`game_diff` nennt geänderte Elemente und Paketdateien. `game_sync` baut die neueste Revision reproduzierbar, schreibt nur geänderte Dateien, prüft das Paket in einem temporären Ordner, tauscht es atomar, sichert den alten Stand und setzt den Pin in `forma.config.json`. Ein von Hand geändertes Paket oder ein abweichender Pin bricht mit `CONFLICT` ab; der letzte funktionierende Stand bleibt. `assets: true` übernimmt veraltete Asset-Pins (freigegebene Revision) bewusst in eine neue Weltrevision. Zurück: `game_rollback` (`list: true` zeigt Sicherungen und Log). Im Studio: World → Games. Der direkte Weg (`world_export` mit `out`, `reproducible`, `runtime`, `target`, danach Pin von Hand) bleibt möglich.

4. Map-Notiz aktualisieren (Weltrevision, Assets, Abweichungen).
5. `npm run forma:check && npm run forma:validate && npm test`, im Spiel prüfen.

## Live Sync (nur Entwicklung)

Änderungen in Forma erscheinen im laufenden Spiel, ohne Seiten-Reload und ohne den Pin zu ändern:

1. In Forma: `{"op":"game_watch","a":{"map":"momiji","on":true}}` und `npm run live` (Port 5199, nur 127.0.0.1) – oder der Studio-Dev-Server, der `/api/forma-live/` ebenfalls bedient.
2. Spiel mit `npm run dev` öffnen und `?forma-live` anhängen (`?forma-live=http://127.0.0.1:5180` für den Studio-Server; Standard ist `dev.live` aus `forma.config.json`).
3. Jede neue Welt- oder Asset-Revision wird als Live-Paket nach `output/live/` exportiert (nur geänderte Dateien) und per Server-Sent Events gemeldet. `forma-map.js` lädt die neue Welt, tauscht Collider im selben Array und baut die alte ab; Kamera, Spieler und Spielstand bleiben. Ein fehlerhaftes Live-Paket lässt die alte Welt stehen.
4. Übernehmen erst mit `game_sync`. Produktions-Builds enthalten `forma-live.js` nicht (`import.meta.env.DEV`).

Prüfung: `node progress/forma-live-check.mjs --forma ../agent-threejs-os` (Ahorn verschieben, Collider hinzufügen, zurücknehmen; mit einer Scratch-Kopie in `FORMA_WORLDS`).

## Eine Legacy-Map migrieren

1. Stand sichern (Git-Tag), Referenzbilder aufnehmen.
2. Aufnahme in Forma: `npm run --silent capture -- --project ../shooter --map <map> [--ref <tag>]`. Der Recorder führt nur die in `maps[].capture.steps` gelisteten Module in einem isolierten Prozess aus; der Forma-Server führt keinen Spielcode aus.
3. `world_import_preview`, offene Assets mit `world_import_mapping` entscheiden (keine Duplikate), `world_import`. Im Studio: World → Import.
4. In Forma nacharbeiten: Spawns und Marker, Emitter für Laufzeiteffekte, Rohgeometrie als Entwurf überarbeiten. `world_compare` gegen die Aufnahme.
5. Exportieren (oben), Map-Modul auf `loadWorld` umstellen: Collider aus `world.colliders`, Marker aus `world.markers`, dynamische Effekte unter deklarierter Ausnahme. Öffentliche Schnittstelle des Moduls beibehalten.
6. Abnahme (Ansichten, Bewegung, Collider, Leistung, Map-Wechsel; Vorlagen `progress/momiji-acceptance.mjs` und `progress/frost-acceptance.mjs`), dann `status: "migrated"` mit `world {id, revision}` setzen, die Legacy-Module entfernen und die Baseline-Einträge der Map mit `npm run forma:check -- --prune` entfernen.

## Token-Workflow für Agenten

Forma-MCP im Ultra-Modus: ein Tool `forma {op, a}` für alle Ops. Lokal im Forma-Repo `FORMA_MCP_TOOLS=ultra npm run --silent mcp`. Ausführlich mit Beispielen: Formas [docs/SHOOTER-AGENTS.md](../../agent-threejs-os/docs/SHOOTER-AGENTS.md).

- Signaturen gesammelt abfragen: `{"op":"help","a":{"ops":["world_edit","world_region","world_import_report"]}}`.
- Props: `assets_similar` (Funktion, Maße in m) → `assets_outline` → `model` mit Session und Deltas. Serien mit `assets_family`, Sichtprüfung als Kontaktbogen (`assets_batch_preview`, `world_preview`).
- Welten: `world_outline` und `world_region` statt `world_get`; Gelände über `terrain_outline`, `terrain_region` und `terrain_sample`, Änderungen gebündelt mit `terrain_batch`/`world_edit`.
- Importe: `world_import_report` in Abschnitten, `world_dependencies`, `world_compare` mit `limit`.
- Antworten mit `max` begrenzen, Rest mit `more` nachladen. Nie vollständige Meshes, Heightmaps, Vertexdaten, Base64-Bilder oder ganze Dokumente in den Kontext laden.

## Manifest je Map

Das Paket-Manifest (`public/worlds/<map>/manifest.json`) ist das Manifest der Map:

| Feld | Inhalt |
| --- | --- |
| `target` | `{project, map}`: Map-ID im Spiel |
| `world`, `source` | World-ID, Name, Weltrevision, Hash des exportierten Dokuments |
| `version`, `export` | Paketversion (2), reproduzierbar |
| `files`, `hashes` | Pfade und SHA-256 jeder Datei |
| `dependencies` | Asset-IDs mit gepinnter Revision, Name, Instanzen, LOD0/1/2-Dreiecke; Runtime-Dateien |
| `colliders`, `lods`, `stats` | Collider (Anzahl, manuell/automatisch), LOD-Hinweis, Dreiecke, Draw Calls |

`forma.config.json → maps[]` pinnt dazu `world {id, revision}`; `forma:validate` prüft, dass beide übereinstimmen.
