![Riptide — Hoprift arena shooter](docs/images/riptide.svg)

# Riptide

Practice against holograms in Cala Sol or invite friends to a private match through Hoprift. Riptide renders its arenas with Three.js, uses Kern for movement, sight and weapons, and runs multiplayer matches on a Rust server.

[![First-person view of the shooting range in Cala Sol](docs/images/cala-sol.jpg)](docs/images/cala-sol.jpg)

## Choose a mode

| Mode | Players | Maps |
| --- | --- | --- |
| Shooting Range | 1 | [Cala Sol](HAFEN.md) |
| Duel | 2 | [Frostwerk](FROSTWERK.md), [Momiji](MOMIJI.md), [Pelagos](PELAGOS.md) |
| Free-for-all | 2–4 | Frostwerk, Momiji, Pelagos |
| 2v2 | 4 | [Sirocco](SIROCCO.md), [Nordkai](NORDKAI.md), [Zephyr](ZEPHYR.md) |

Click the map card next to **Play** in the lobby. Choose **Shooting Range** to explore Cala Sol’s market hall, where 20 training holograms respawn as you play. Head to the gallery on the right for six moving targets. The HUD tracks those hits separately.

Create a party in Hoprift Social, invite your friends, select Riptide and choose **Play together**. The host chooses the format in the match lobby. **1v1** is the default. **2v2** requires four players. Each player can pick team A or B, or leave **Random** selected. The server randomly fills the remaining seats at match start, including rematches. Teams stay together between rounds. A mint diamond marks your teammate. Friendly fire is off. Both teammates score when their team survives. In **FFA**, two to four players compete individually. The last survivor earns the round. Eliminated players return next round.

In 1v1 and FFA the host picks a map or lets the server draw one at random for each match. The first player or team to win two, three or five rounds takes the match. Spawn positions rotate after every round.

## Movement and replay controls

- Sprint with **Shift + W**. Equip the knife (**3**) for a 15% sprint bonus. Press **C** while sprinting to slide, then **Space** early in the slide to carry speed into the jump. Steer with **A/D** in midair.
- Sprint and jump at low cover to vault. Taller eligible surfaces still use the slower climb.
- Hold **Q** or **E** while stationary to step left or right. Release to return. Manual movement, a jump, a large turn or a blocker can interrupt the return.
- Breaking an enemy shield triggers cyan fragments and a distinct sound. Impacts respond to wood, metal, concrete and snow. Landing feedback depends on impact strength and surface. The camera motion setting also controls landing animation.
- Killcam reconstructs up to three seconds from local and network poses. **Space** skips playback or cycles through living FFA players. In 2v2 you follow your teammate until the round ends, then see the replay.
- The recap counts actual damage including shields. Remaining enemy HP and shields appear after the round ends. Update both the Rust server and the client for matching movement and reconnect statistics.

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
- **Looks** offers three finishes per firearm and two for the bayonet. Your choice is saved locally and appears in multiplayer with the updated party server.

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
| T | Hold to open the emote wheel, move the mouse and release to perform. Return to the centre to cancel. Tap to dance or stop. |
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

## Öffentliche Spielsuche

Über die Modusauswahl „Spiel suchen“ öffnen, dann 1v1, 2v2 oder FFA einstellen und die Suche starten. In einer bestehenden Party übernimmt das der Host. Bis zur Zuteilung kann jedes Mitglied abbrechen. Die älteste passende Lobby bestimmt die Einstellungen. 1v1 startet mit zwei Spielern, FFA mit zwei bis vier, 2v2 mit vier. Zweiergruppen bleiben beim 2v2 im selben Team. Volle Gruppen können privat starten.
