# Aufgaben · Forma-Migration

**Wiederaufnahmepunkt:** Den ersten offenen Punkt bearbeiten. Vorher `npm run forma:status`. Stand und Messwerte stehen in [docs/FORMA-MIGRATION.md](docs/FORMA-MIGRATION.md), der Ablauf in [docs/FORMA-WORKFLOW.md](docs/FORMA-WORKFLOW.md). Gesicherte Stände: Git-Tags `forma-pre-momiji-migration` und `forma-pre-frostwerk-migration` (beide 19b5580).

## Erledigt (2026-12-16)

- [x] Regeln: `AGENTS.md`, `CLAUDE.md`, `docs/FORMA-WORKFLOW.md`
- [x] `forma.config.json` mit Projekt, Forma-Pfad (`FORMA_HOME`), Ordnern, Runtime, Maps, Qualitätsprofilen, Budgets und Laufzeit-Ausnahmen
- [x] `npm run forma:check` / `forma:validate` / `forma:status` (`tools/forma/`), `prebuild`, Tests in `tools/forma/forma.test.mjs`
- [x] Baseline `forma.baseline.json` mit Einzelbefunden; Momiji-Einträge nach der Migration entfernt (218 → 154)
- [x] Momiji aus Forma: `sh-momiji@4`, `public/worlds/momiji/`, `momiji.js` lädt den Export, Abnahme bestanden (`MOMIJI.md`)
- [x] Game Bridge (Forma 1.2): `forma-map.js` (gemeinsamer Lader mit Live Sync), `forma-live.js` (nur Dev), `dev` in `forma.config.json`, `progress/forma-live-check.mjs`
- [x] Frostwerk aus Forma: `sh-frostwerk@5`, `public/worlds/frostwerk/`, `frostwerk.js`, Aurora/Sterne/Lift als Laufzeit-Ausnahmen, `duel-map.js` und `frost-details.js` entfernt, Abnahme bestanden (`FROSTWERK.md`), Bridge-Nachweis mit `game_diff`/`game_sync`/`game_rollback`
- [x] `batchScenery` aus `duel.js` entfernt (nur noch `progress/legacy-batch.js` für Legacy-Renderings); Baseline 154 → 99 (nur Hafen)

## Offen

- [ ] Hafen: Bündelung, Instancing der Felsen und Canvas-Texturen gibt es seit Forma 1.3 (Benchmark 2 368 → 20 Draw Calls, [docs/FORMA-MIGRATION.md](docs/FORMA-MIGRATION.md#benchmark-mit-forma-13-2026-12-16-keine-migration)). Himmelskuppel, Ebenen und Wasserschatten sind im Import behoben, die Zielscheiben sind Objekt-Marker mit beweglichen Gruppen (`world.group`). Nächster Schritt: migrieren wie Frostwerk. Analyse und Plan: [docs/FORMA-MIGRATION.md](docs/FORMA-MIGRATION.md#hafen-analyse).
- [ ] `check-party.mjs` mit Map-Wechsel im Zweispieler-Duell erneut laufen lassen, sobald Dev- (5218) und Party-Server (8790) laufen; die Frostwerk-Abnahme deckt den Wechsel über `createArena` im Produktions-Bundle ab.
