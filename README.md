![Riptide — Hoprift arena shooter](docs/images/riptide.svg)

# Riptide

Practice against holograms in Cala Sol or invite friends to a private match through Hoprift. Riptide renders its arenas with Three.js, uses Kern for movement, sight and weapons, and runs multiplayer matches on a Rust server.

[![First-person view of the shooting range in Cala Sol](docs/images/cala-sol.jpg)](docs/images/cala-sol.jpg)

## Choose a mode

| Mode | Players | Maps |
| --- | --- | --- |
| Shooting Range | 1 | [Cala Sol](HAFEN.md) |
| Duel | 2 | [Frostwerk](FROSTWERK.md), [Momiji](MOMIJI.md) |
| Free-for-all | 2–4 | Frostwerk, Momiji |
| 2v2 | 4 | [Sirocco](SIROCCO.md), [Nordkai](NORDKAI.md) |

Click the map card next to **Play** in the lobby. Choose **Shooting Range** to explore Cala Sol’s market hall, where 20 training holograms respawn as you play. Head to the gallery on the right for six moving targets. The HUD tracks those hits separately.

Create a party in Hoprift Social, invite your friends, select Riptide and choose **Play together**. The host chooses the format in the match lobby. **1v1** is the default. **2v2** requires four players. Each player can pick team A or B, or leave **Random** selected. The server randomly fills the remaining seats at match start, including rematches. Teams stay together between rounds. A mint diamond marks your teammate. Friendly fire is off. Both teammates score when their team survives. In **FFA**, two to four players compete individually. The last survivor earns the round. Eliminated players return next round.

In 1v1 and FFA the host picks a map or lets the server draw one at random for each match. The first player or team to win two, three or five rounds takes the match. Spawn positions rotate after every round.

## Creating maps and props in Forma

Build all new maps and props in **Forma**. Keep static placements, colliders, lighting and environment settings in the Forma world. Use the Game Bridge to sync exports and pin revisions. All five maps now load from exported packages under [public/worlds](public/worlds). Cala Sol uses the package ID `hafen`.

Read the [project rules](AGENTS.md) and [Forma workflow](docs/FORMA-WORKFLOW.md) before editing a world. The [migration notes](docs/FORMA-MIGRATION.md) describe the transition to Forma.

## Run locally

Use Node.js 24 LTS, npm and a desktop browser with WebGL 2, a mouse and a keyboard. From the project root, run

```sh
npm ci
npm run dev
```

Open [Riptide](http://127.0.0.1:5218/) to play solo. For a private match, install a stable Rust toolchain with Cargo and Rust 2024 support. Start the party server in a second terminal.

```sh
npm run party
```

Hoprift supplies the player names and connects everyone automatically. Once all players select **Ready**, the host can select **Start**.

For local multiplayer, run the Hoprift stack and launch the game through Hoprift on its configured game origin.

## Settings

Open settings in the top-right corner of the lobby or press **Esc** during a match. Your preferences, solo camera view and personal loadout are saved in the current browser profile.

- **Graphics** lets you adjust resolution, shadows, HUD size and camera motion. Turn on the FPS and ping displays independently. Set camera motion to 0% to disable camera tilt, landing bounce and the wider sprint view.
- **Controls** lets you rebind actions. Click a binding and press a new key. If the key is already assigned, the two actions swap keys. Press **Esc** to cancel.
- **Crosshair** shows a live preview as you change the color, thickness, gap, length, center dot and outline.
- **Audio** has separate levels for your movement, opponent footsteps, shots, lobby music, ambience and feedback sounds.
- **Looks** lets you switch between the original finish and an alternate style for each model.

In the party room, the host opens **Loadout** to choose a shared first-person or third-person view and either a fixed set or free selection. A fixed set carries over to rematches without changing either player’s saved loadout. Changing the rules resets player readiness.

## Controls

| Input | Action |
| --- | --- |
| W / A / S / D | Move |
| Mouse | Look around |
| Shift + W | Sprint |
| Hold C | Crouch or slide while sprinting |
| Hold G | Walk silently |
| Space | Stand up, jump or climb a low ledge |
| Left / right mouse button | Fire / aim |
| 1 / 2 / 3 or mouse wheel | Switch between primary, secondary and bayonet |
| R | Reload |
| B | Open or close the buy menu |
| Hold Tab | Show the scoreboard |
| T | Start or stop an emote, including in the lobby |
| I | Inspect the current model in first person |
| V | Switch camera views in the Shooting Range |
| M | Toggle sound |
| Esc | Close a dialog, pause solo play or open the match menu |

### Playing a match

- **Movement** – Hold Space while moving forward against a low ledge to pull yourself up. Crouching softens your footsteps. Holding G silences them, though jumps and landings remain audible.
- **Weapon slots** – The Vector, MK14 and FAMAS use the primary slot. The FAMAS fires up to three rounds per click. Dual Pistols, Glock 19, Magnum and Double Barrel use the secondary slot. The Dual Pistols alternate hands, and each click of the Double Barrel fires one barrel. [Preview the models and sounds](docs/waffenstudie/serie2-offline.html).
- **Loadouts** – Press B in training or a free-selection match to change your first two slots. Each model keeps its own ammunition count for the round. The third slot always holds the bayonet.
- **Hit feedback** – White marks a hit and gold marks a headshot. A red arc shows where incoming damage came from. A faint warning appears around the screen at 30 health or less.
- **Rematches** – Opening the menu leaves a multiplayer match running. After the match, choose **Rematch** to play again with the same rules.

## Hosting

Deploy the client and party server from the same repository.

1. **Party server** – Run a single instance using the [Dockerfile](backend/Dockerfile) in `backend/`. The server reads `PORT` and defaults to `8790`. Use `/health` for health checks. Set `BIND_HOST=0.0.0.0` for external traffic and `RIPTIDE_ORIGIN` to the exact HTTPS origin of the game without a trailing slash. When using the Hoprift bridge, set `HOPRIFT_BRIDGE` on the party server and the trusted proxy. The server then requires the bridge credential and a player ID on each upgrade.
2. **Web client** – Run `npm ci` and `npm run build` from the project root. The static client is built into `dist/`. For authenticated Hoprift launches, deploy [middleware.js](middleware.js) alongside the client and set `RIPTIDE_KEY` in the server environment. Static hosting alone omits the session check.
3. **WebSocket connection** – Proxy `/party-ws` on the client’s origin to the Rust server, or set `VITE_PARTY_URL` to the public WebSocket URL, such as `wss://party.example.com/party-ws`, before building the client. Rebuild after changing the variable.

Riptide is designed for private matches. The browser predicts movement and the server validates movement and hits. The server tracks rounds, health and scores in memory. Restarting it ends all active parties.

## Optional Hoprift Ops readings

Rebuild the Rust party server and launch it through Kern with ingestion enabled. The bridge sets `HOPRIFT_OPS=1` and reads `HOPRIFT_OPS ` followed by JSON on stdout every ten seconds. The sample counts rooms in countdown, live play or breaks, counts connected players and includes mean ping when available. It omits room codes and player identities. Only the bridge needs ingestion credentials.

Completed duels include `duration_ms` in each player’s `HOPRIFT_RESULT` event when the first round start is known. This measures the whole match, including breaks. Use Kern’s result migration 0010 to retain the duration. Result reporting works independently of the readings switch.

Production middleware forwards valid W3C trace context on session checks and progress requests. To enable visible browser frame samples, configure the server-side Vercel variables `OPS_INGEST_URL` (full HTTPS endpoint ending in `/api/ops/ingest`), `OPS_INGEST_TOKEN` (at least 32 characters) and `OPS_SERVER_ID` (the exact Ops heartbeat ID for this game instance). Leave the ID unset if the deployment cannot identify a single corresponding game server. Rebuild the client with the exported SDK and deploy the middleware together.

An authenticated progress GET advertises sampling with `X-Hoprift-Frames: 1`. The client samples for two visible seconds every 30 seconds. The same-origin `/hoprift/metrics` handler checks the live game session and forwards only the server ID, FPS and timestamp. Confirm that the matching server in Ops receives frame readings. Clear `OPS_SERVER_ID` to disable forwarding.

## Development

| Command | Purpose |
| --- | --- |
| `npm run kern:check` | Check the pinned Kern runtime and exported arena colliders |
| `npm run kern:bench` | Benchmark the Kern integration |
| `npm run forma:status` | Show map revisions and migration status |
| `npm run forma:check` | Check for new static world content in game code |
| `npm run forma:validate` | Validate exported world packages |
| `npm test` | Run the Node.js test suite |
| `cargo test --manifest-path backend/Cargo.toml` | Test the Rust party server |
| `npm run build` | Check Kern, colliders and offline Forma exports, then build the client in `dist/` |
| `node check-game.mjs` | Test the production build in Playwright Chromium |
| `node check-party.mjs` | Test a duel with two browser profiles while the dev and party servers are running |
| `npm run live` | Open the [local studio](http://127.0.0.1:4180/) for screenshots, clips and audio comparisons |

The client and server share [balance.json](balance.json). Keep entries in model ID order so saved selections stay valid. After changes, restart the Rust server and rebuild the production client.

For visual reviews, use the [map view](http://127.0.0.1:4180/?map) or [movement comparison](http://127.0.0.1:4180/?polish) in the studio. Run `node capture.mjs` with the dev server, Playwright Chromium and FFmpeg available to record clips in `progress/`. Copy selected recordings to `public/live/` to show them in the studio.
