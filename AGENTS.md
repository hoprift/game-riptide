# Riptide · Regeln für 3D-Weltinhalte

Forma (`../agent-threejs-os`, `FORMA_HOME`) ist die einzige Quelle für alle statischen 3D-Umgebungen dieses Spiels. Ablauf, Befehle und Token-Workflow: [docs/FORMA-WORKFLOW.md](docs/FORMA-WORKFLOW.md).

## MUST

1. Vor jeder Arbeit an Maps, Props, Collidern oder Platzierungen `npm run forma:status` ausführen und Forma prüfen.
2. Vorhandene Assets zuerst in der Forma-Bibliothek suchen (`assets_similar`, `assets_outline`).
3. Neue Props nur in Forma erstellen, neue Maps nur als `forma.world`, bestehende Maps nur über Forma bearbeiten.
4. Collider, Lichter, Umgebung und statische Platzierungen in der Forma-Welt pflegen.
5. Bestehende IDs und unveränderliche Revisionen respektieren; Änderungen über Forma-Ops mit `expectedRevision` speichern.
6. Exporte über die Game Bridge übernehmen (`game_diff`, `game_sync`, `game_rollback`; reproduzierbar, Pin in `forma.config.json` wird gesetzt) oder direkt mit `world_export` (`out`, `reproducible`, `runtime`, `target`) und Pin von Hand. Live Sync (`?forma-live`) nur in der Entwicklung; er ändert keine Pins.
7. Asset- und Weltrevisionen dokumentieren (Map-Notiz, z. B. `MOMIJI.md`, `FROSTWERK.md`) und Formas Qualitätsstandard (`../agent-threejs-os/AGENTS.md`) einhalten.
8. Vor der Übergabe `npm run forma:check`, `npm run forma:validate` und `npm test` ausführen.

## MUST NOT

- Statische Map-Geometrie, Gebäude aus Three.js-Primitiven, Layout-Schleifen oder Prop-Positionen im Spielcode anlegen.
- Parallele Collider-Listen pflegen, exportierte Dateien unter `public/worlds/` von Hand ändern oder eine eigene Asset-Pipeline bauen.
- Fehlende Forma-Funktionen im Spiel dauerhaft umgehen: zuerst in Forma ergänzen.
- `forma.baseline.json` erweitern. Die Baseline schrumpft nur (`npm run forma:check -- --prune` nach einer Migration).

## Im Spiel erlaubt

Spiellogik und Regeln, Multiplayer und Netzwerk, Eingabe, UI, Audio, Animationen, Physik, dynamische Laufzeiteffekte, das Laden und Darstellen von Forma-Exporten (`loadWorld`) und temporäre Debug-Visualisierung. Laufzeitcode in Map-Modulen steht unter einer deklarierten Ausnahme: `// forma-exception: <id>` mit Eintrag in `forma.config.json → runtimeExceptions`.
