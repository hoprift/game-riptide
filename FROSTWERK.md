# Frostwerk

Die arktische Duellkarte wird in Forma gepflegt: Welt **`sh-frostwerk`**, im Spiel gepinnt auf **Revision 5** (`forma.config.json`). Das Spiel lädt den reproduzierbaren Export aus `public/worlds/frostwerk/` mit der mitgelieferten Runtime (`public/worlds/frostwerk/forma-world.js`). `frostwerk.js` verbindet den Export nur noch mit dem Spiel: Collider für Bewegung und Sicht sowie drei Laufzeit-Ausnahmen (Aurora-Shader, Sterne, Lift). Die statische Konstruktion in `duel-map.js` und `frost-details.js` ist nach der Abnahme entfallen; der Stand davor liegt im Git-Tag `forma-pre-frostwerk-migration` (19b5580).

## Bearbeiten

Nur in Forma, siehe [docs/FORMA-WORKFLOW.md](docs/FORMA-WORKFLOW.md). Über die Game Bridge:

```
{"op":"world_edit","a":{"id":"sh-frostwerk","expectedRevision":5,"edits":[…]}}
{"op":"game_diff","a":{"map":"frostwerk"}}
{"op":"game_sync","a":{"map":"frostwerk","expectedPinned":5}}
```

`game_sync` schreibt nur geänderte Dateien, prüft das Paket vor der Übernahme, sichert den alten Stand und setzt den Pin in `forma.config.json`. Danach `npm run forma:validate` und `npm test`. Zurück: `{"op":"game_rollback","a":{"map":"frostwerk"}}`.

| Revision | Inhalt |
|---|---|
| 1 | Import des Git-Tags `forma-pre-frostwerk-migration`: 99 Props auf 15 verifizierte Bibliotheks-Assets, 446 Blöcke aus der zusammengeführten Deck-Geometrie (382 Boxen, 64 Stufen) plus Himmelskugel, 48 verformte Bergkegel als ein Roh-Mesh mit Vertexfarben (Entwurf), 104 Box-Collider, 5 Lichter (Sonne, Fill, Hemisphere, 2 Hallenlichter), Hintergrund und Exp2-Nebel |
| 2 | Überarbeitung: Rohkugel durch Bibliotheks-Asset `sh-frost-sky` ersetzt (Prop `sky`, Maßstab 195), Lift als Prop `lift` (vorher dynamisch, nicht importiert), Spawn-Marker `spawn-a`/`spawn-b` (z = ±17), Emitter `stars`, Wegpunkt `lift-track`, Namen für Berge und Deck |
| 3 | Bergring nach Sichtprüfung freigegeben (`draft: false`) |
| 4 | Teständerung der Bridge-Abnahme: Mast `mast-1x2ukt` um 0,6 rad gedreht |
| 5 | Teständerung zurückgenommen, Inhalt identisch mit Revision 3. Im Spiel gepinnt |

**Laufzeit-Ausnahmen** (`forma.config.json → runtimeExceptions`, im Code mit `// forma-exception:` markiert):

- `frostwerk-aurora-sky`: Verlauf und Aurora-Vorhänge als ShaderMaterial auf dem Prop `sky`, `renderOrder` −5. Geometrie, Lage und Maßstab kommen aus Forma.
- `frostwerk-stars`: 1250 Punkte. Anzahl, Radius 155 m, Punktgröße, Farbe, Nebel aus und Startwert 381 (LCG 16807) stehen im Marker `stars`. Die Sterne liegen exakt wie vorher, weil sie die ersten Zufallszahlen des ursprünglichen Generators nutzen.
- `frostwerk-lift`: Der Prop `lift` fährt entlang `lift-track`: x = 19 · sin(0,135 t − 0,32) auf 7,78 m Höhe (Achse, Amplitude, Geschwindigkeit und Phase im Marker).

Die GLBs in `public/frostwerk/` lädt das Spiel nicht mehr. Sie bleiben als Quellreferenz für die Asset-Erkennung (`assetSources`, Hash-Vergleich).

## Modelle

Die editierbaren Modelle liegen in der Forma-Bibliothek unter dem Tag `sh-frostwerk`, Alias `sh-frost-<Name>`. Die Welt referenziert sie mit gepinnten Revisionen.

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
| aurora dome (neu, Himmel) | 315322ad-b268-4206-b4e9-fc161b3a837c@1 | 2208 (Kugel 48 × 24) |

Die Variante `hall` enthält drei Öffnungen und ein sichtdurchlässiges Seitenfenster. `lab` bleibt als geschlossene Vorlage an den Startseiten erhalten.

## Migration und Abnahme

`node progress/frost-acceptance.mjs capture before legacy` rendert den Stand des Git-Tags, `capture after` den Export, `compare before after` vergleicht, `dist` prüft das Produktions-Bundle. Bilder und Berichte: `progress/frost-acceptance/`.

| Prüfung | Vorher (Three.js-Code) | Nachher (Forma-Export) |
|---|---|---|
| 9 Ansichten (Draufsicht, 4 Diagonalen, 2 auf Spielerhöhe, Halle innen, Aurora) | Referenz | 0,003–0,22 % der Pixel > 8/255, nur Kanten der dünnen Spurstreifen und der Kuppel (48 × 24 statt 48 × 32 Segmente) |
| Draw Calls je Ansicht (mit Schattenpass) | 31–36 | 34–38 (Berge eigenes Mesh: +1 je Pass) |
| Dreiecke je Ansicht | 82 796–89 360 | 82 416–88 592 |
| Collider | 104 | 104, alle exakt (±2 mm) |
| Bodenhöhen (5 785 Punkte) | | maximale Abweichung 0 m |
| Ladezeit Dev-Server | 81 ms | 51 ms |
| Konsolenfehler | 1 (`/favicon.ico` 404 der Prüfseite) | 1, derselbe; keine Fehler der Welt oder der Assets |
| Netzwerk | 16 GLB-Anfragen, 1 052 kB, Deck und Berge im Code erzeugt | 6 Anfragen, 2 092 kB (`world.glb` 781 kB mit Deck und Bergen, `props.glb` 1 267 kB) |
| Produktions-Bundle, 5 × Frostwerk ↔ Momiji (`createArena`, `dispose`) | | 0 Fehler, 23–42 ms je Laden, JS-Heap 32–36 MB ohne Anstieg, nach `dispose` nur die Avatar-Meshes der Arena übrig |

Funktional: `progress/frost-paths.mjs` (Laborrouten, Seiteneingänge, Fensterblick, getrennte Startpunkte) besteht auf dem Export, `frostwerk.test.js` prüft Laden, Spawns, Shader, Sterne, Liftbahn, `dispose` und erneutes Laden. `forma-live.js` ist im Produktions-Bundle nicht enthalten.

**Bridge-Nachweis.** r4 (Mast gedreht): `game_diff` meldete `props: mast-1x2ukt`, Dateien `world.json`, `props.glb`, `manifest.json`; `game_sync` schrieb genau diese drei, 7 übersprungen. Der Dev-Server lieferte r4, die Ansicht NW zeigte den gedrehten Mast (7 684 geänderte Pixel). `game_rollback` stellte den r3-Stand hash-gleich wieder her (Re-Export byte-identisch, Rendering bis auf 8 Pixel gleich). r5 (= r3) ist gepinnt; gegenüber r3 unterscheiden sich nur `world.json` und `manifest.json` (Revisionsnummer). Momiji blieb dabei unverändert (`sh-momiji@4`, byte-identisch).

**Forma-Erweiterungen für diese Migration:** Der Recorder erkennt nachträglich verformte Primitive (`PRIMITIVE_EDITED`, vorher wurden die Berge stillschweigend zu glatten Kegeln), der Export bündelt verschiedenfarbige Blöcke eines Materials mit Vertexfarben (vorher 6 Meshes für das Deck), und `props.glb` trägt keine Weltrevision mehr, damit unveränderte Props bei einem Sync übersprungen werden.
