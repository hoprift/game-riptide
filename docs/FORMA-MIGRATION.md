# Migration der Maps nach Forma

Stand 2026-12-16 · Forma 1.2.0 · Regeln: [AGENTS.md](../AGENTS.md) · Ablauf: [FORMA-WORKFLOW.md](FORMA-WORKFLOW.md)

| Map | Status | Forma-Welt | Paket | Legacy-Befunde |
| --- | --- | --- | --- | --- |
| Momiji | migriert | `sh-momiji@4` | `public/worlds/momiji/` | 0 (64 entfernt) |
| Frostwerk | migriert | `sh-frostwerk@5` | `public/worlds/frostwerk/` | 0 (53 entfernt) |
| Hafen (Solo-Karte) | Legacy, Forma-Erweiterungen nötig | – | – | 99 (`map.js`, `range.js`, `props.js`) |
| sonstige | – | – | – | 0 (`batchScenery` entfernt) |

Gesicherte Stände: Git-Tags `forma-pre-momiji-migration` und `forma-pre-frostwerk-migration` (beide 19b5580).

## Momiji

**Ablauf.** Aufnahme des Git-Tags im isolierten Recorder (`npm run capture -- --project ../shooter --map momiji --ref forma-pre-momiji-migration`), `world_import` als `sh-momiji` r1: 974 Props auf 19 Original-Assets abgebildet (alle 19 per GLB-Hash verifiziert, keine Duplikate), 135 Collider, 2 Lichter, Hintergrund und Exp2-Nebel, 0 Abweichungen. r2 ergänzt Spawn-Marker und den Emitter `leaves`. Export mit `reproducible`, `runtime` und `target`, `world_verify_export` ohne Fehler. `momiji.js` lädt das Paket über `loadWorld`. Die Schnittstelle `createMomiji(scene, solid)` bleibt erhalten und liefert weiterhin die Funktion pro Frame. Neu sind `animate.world` und `animate.dispose()`.

**Revisionen.** r1 Import · r2 Marker · r3 Teständerung (Ahorn `maple-avynp4` +3 m, exportiert, im Spiel sichtbar: bis zu 2,5 % geänderte Pixel in den betroffenen Ansichten) · r4 Rücknahme, inhaltsgleich mit r2, im Spiel gepinnt.

**Visuell** (`progress/momiji-acceptance/`, gleiche Kameras, Renderer und Schatten wie im Spiel):

| Ansicht | Pixel > 8/255 | mittlere Abweichung |
| --- | --- | --- |
| Draufsicht | 0,148 % | 0,028 |
| Diagonale NO / NW / SO / SW | 0,028 / 0,021 / 0,028 / 0,030 % | ≤ 0,006 |
| Spielerhöhe Spawn A | 0,003 % | 0,001 |
| Spielerhöhe Flanke | 0,002 % | 0 |
| Pavillon innen | 0,004 % | 0,001 |

Zwei Läufe desselben Stands sind pixelgleich (0 %). Die Abweichungen liegen nur an Kanten und Kreismustern der Baumkronen: Der Import speichert Lagen auf Millimeter und Winkel auf 0,006° genau. Die fallenden Blätter liegen pixelgleich, weil der Startwert des Emitters den Zufallsgenerator exakt fortsetzt.

**Funktional.**

- Collider: 135 → 135, alle exakt (±2 mm).
- Bodenhöhen: 5 229 Punkte, maximale Abweichung 0 m.
- `progress/momiji-paths.mjs`: alle vier Treppen aus beiden Richtungen bei 30, 60 und 144 fps, beide Pavillons, Startplätze über beide Flanken verbunden.
- `momiji.test.js`: Laden, Spawns, Shader, Blätter, `dispose()` und erneutes Laden.
- `check-party.mjs`: Duell auf Momiji mit zwei Browsern, Auswahl, Kontakt und Treffer.
- `progress/momiji-acceptance.mjs dist`: Produktions-Bundle, Wechsel Momiji → Frostwerk → Momiji ohne Fehler.
- Die laufenden Änderungen anderer an `movement.js` und `movement.test.js` waren beim Test aktiv. Die Bewegungstests liefen damit grün.

**Leistung.**

| | vorher | nachher |
| --- | --- | --- |
| Draw Calls je Bild (inkl. Schatten) | 37 | 37 |
| Dreiecke je Bild (inkl. Schatten) | 286 652 | 286 652 |
| Meshes / Instanzen | 20 / 1 062 | 20 / 1 062 |
| Ladezeit Dev-Server | 40 ms | 31 ms |
| Netzwerk | 19 GLB-Anfragen, 667 kB | 6 Anfragen, `props.glb` 714 kB (Instanzen im GLB, keine Klone), `world.json` wird nicht geladen |
| Produktions-Bundle, Laden über `createArena` | – | 21 ms (erneut 12 ms) |

**Ohne Forma.** Build, Tests und Spiel nutzen nur die eingecheckten Dateien. `npm run forma:validate` prüft mit vorhandenem Forma zusätzlich, dass ein frischer Export von `sh-momiji@4` byte-identisch ist.

## Frostwerk

Migriert mit Forma 1.2 über die Game Bridge. Revisionen, Laufzeit-Ausnahmen, Abnahme und Bridge-Nachweis: [FROSTWERK.md](../FROSTWERK.md). Kurz: 9 Ansichten mit 0,003–0,22 % geänderter Pixel, 104/104 Collider exakt, Bodenhöhen gleich, Draw Calls 36 → 38, Ladezeit 81 → 51 ms, Pfadtests grün, 5 Wechsel Frostwerk ↔ Momiji im Produktions-Bundle ohne Fehler und ohne Speicheranstieg.

Die vier offenen Punkte des Dry Runs sind gelöst: Lift als Prop mit Wegpunkt-Marker und Ausnahme `frostwerk-lift`; Shader von `object:4` als Ausnahme `frostwerk-aurora-sky` auf dem neuen Kuppel-Asset; die Abweichung waren die Sterne (`Points`), jetzt Ausnahme `frostwerk-stars` mit Daten im Marker; die Rohblöcke sind Blöcke, die verformten Berge ein geprüftes und freigegebenes Mesh. Dabei fielen drei Forma-Lücken auf und wurden in Forma behoben (verformte Primitive, Vertexfarben-Bündelung, `props.glb` ohne Revision).

## Hafen (Dry Run)

Aktuelle Analyse mit Migrationsplan: Formas [TASKS.md, Hafen-Analyse](../../agent-threejs-os/TASKS.md). Wichtigster Befund: Die 2 353 Entwurfs-Meshes sind 1 350 Laub-Ikosaeder und 1 001 Dodekaeder-Felsen, also zwei Grundformen; mit Polyeder-Blockformen in Forma werden daraus gebündelte Blöcke.

### Benchmark mit Forma 1.3 (2026-12-16, keine Migration)

Ein Dry-Run-Import des Hafens, exportiert mit und ohne automatisches Batching und gerendert mit `progress/hafen-benchmark.mjs` (9 Ansichten, Ergebnisse unter `progress/hafen-benchmark/`):

| | Spielcode | Forma `batching: off` | Forma `auto` |
| --- | --- | --- | --- |
| Draw Calls Welt mit Zielscheiben | 26 | 2 373 | 25 |
| Dreiecke | 173 520 | 169 376 | 169 376 |
| `world.glb` | – | 16,4 MB | 10,7 MB |
| Laden | 380 ms | 286 ms | 148 ms |
| Collider | 156 | 156 exakt | 156 exakt |

Punkte 1 bis 3 der Liste unten sind in Forma umgesetzt:
- Felsen und Laub werden zu zwei instanzierten Batches.
- Die Canvas-Pflastertextur wird ein Textur-Asset, das im Paket eingebettet ist.
- Die 6 Zielscheiben aus `createRange` werden Marker `kind: "object"` (mit `radius`, `baseX`, `travel`) und dynamische Gruppen; das Spiel bewegt sie nach der Migration mit `world.group(marker.data.group)`. `createProps` ist in `forma.config.json` als `returns: "reference"` deklariert (nur für Sichtprüfungen, bleibt statisch).

Drei Import-Fehler aus dem ersten Lauf sind ebenfalls behoben: der Himmelsverlauf, die Rinnen an den Hauswänden und der Schatten auf dem Wasser.

Gegenüber dem Spielcode weichen noch 0–3,6 % der Pixel ab, vorher waren es 3–28 %; der Vergleich zeigt jetzt auch die Zielscheiben (Ansicht `8-range` 0,9 %). Details: Forma [docs/PERFORMANCE.md](../../agent-threejs-os/docs/PERFORMANCE.md#hafen-benchmark-130).

```
node progress/hafen-benchmark.mjs capture legacy legacy
node progress/hafen-benchmark.mjs capture forma-auto <forma-export-ordner> auto
node progress/hafen-benchmark.mjs compare legacy forma-auto
```

<a id="hafen-analyse"></a>Frühere Zahlen:

7/7 Assets verifiziert, 24 Props, 6 027 Blöcke, 2 353 Entwurfs-Meshes (Felsen), 156 Collider. Der Import wäre geometrisch vollständig, aber nicht abnahmefähig. Folgende Erweiterungen kommen zuerst in Forma:

1. **Bündelung im Export:** geschätzt 2 365 Draw Calls gegen heute 15 Meshes und 11 instanzierte Meshes. Entwurfs-Meshes und Blöcke müssen je Material zusammengefasst werden.
2. **Prozedurale Texturen:** Canvas-Texturen werden gemeldet, aber nicht übernommen. Sie brauchen ein Asset-Texturformat.
3. **Dynamische Rückgaben:** `createRange` und `createProps` geben Laufzeitobjekte wie Zielscheiben zurück. Diese gehören als Marker in die Welt.
4. **Unvollständige Merges:** Zwei zusammengeführte Geometrien sind nur teilweise in Primitive zerlegbar (bis zu 26 % rohe Vertices). Sie bleiben als Entwurfs-Meshes erhalten.

## Grenzen

- Die Aufnahme führt nur die in `forma.config.json → maps[].capture` gelisteten Module aus. Code, der nur im Browser läuft (DOM, Canvas), wird gemeldet, nicht nachgebildet.
- Rotierte, geneigte und konvexe Collider lehnt `momiji.js` bewusst ab, solange die Bewegung nur achsparallele Boxen kennt.
- Laufzeit-Ausnahmen ohne Befund (der Himmels-Shader ersetzt nur ein Material) zeigt `forma:status` mit 0 Codestellen. Das Ziel im Export prüft `forma:validate` trotzdem.
- Die Prüfung verwendet einen AST, kennt aber keinen Datenfluss: Ein Wrapper um `scene.add` in einer Laufzeitdatei unter `classes.runtime` würde nicht erkannt. Deshalb steht jede Laufzeitdatei mit Begründung in der Konfiguration, und neue Dateien sind standardmäßig geprüft.
