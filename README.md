# Riptide

Riptide is a browser-based arena shooter built with Three.js. Practice solo in Cala Sol or challenge friends to a private 2v2 on Sirocco or Nordkai, or a 1v1 or free-for-all on Frostwerk or Momiji. A Rust server runs the party and keeps score.

![Riptide – Frostwerk’s cable car under the northern lights and Momiji’s lanterns at dusk](public/og-riptide.jpg)

Click the map card next to **Play** (*Spielen*) in the lobby. Choose **Shooting Range** to explore Cala Sol’s market hall, where 20 training holograms respawn as you play. Head to the gallery on the right for six moving targets. The HUD tracks those hits separately.

Choose **1v1 · 2v2 · FFA** and create a party. The host chooses the format before inviting everyone. **1v1** is the default. **2v2** requires four players. Each player can pick team A or B, or leave **Zufällig** selected. The server randomly fills the remaining seats at match start, including rematches. Teams stay together between rounds. A mint diamond marks your teammate. Friendly fire is off. Both teammates score when their team survives. In **FFA**, two to four players compete individually. The last survivor earns the round. Eliminated players return next round.

For 2v2 the host chooses [Sirocco](SIROCCO.md) or [Nordkai](NORDKAI.md). On Nordkai, each of the four workshops has three entrances and four open windows. In 1v1 and FFA the host picks a map or lets the server draw one at random for each match. The first player or team to win two, three or five rounds takes the match. Spawn positions rotate after every round.

## Creating maps and props in Forma

Build all new maps and props in **Forma**. Keep static placements, colliders, lighting and environment settings in the Forma world. Use the Game Bridge to sync exports and pin revisions. The game loads the exported worlds for [Frostwerk](FROSTWERK.md), [Momiji](MOMIJI.md) and [Cala Sol](HAFEN.md).

Read the [project rules](AGENTS.md) and [Forma workflow](docs/FORMA-WORKFLOW.md) before editing a world. The [migration notes](docs/FORMA-MIGRATION.md) track the remaining work.

## Run locally

Use Node.js 22.12 or later, npm and a desktop browser with WebGL 2, a mouse and a keyboard. From the project root, run

```sh
npm ci
npm run dev
```

Open [Riptide](http://127.0.0.1:5218/) to play solo. For a private match, install a stable Rust toolchain with Cargo and Rust 2024 support. Start the party server in a second terminal.

```sh
npm run party
```

Open **Party**, enter your name and select **Create** (*Erstellen*). Share the link or six-character code with your friends. Once all players select **Ready** (*Bereit melden*), the host can select **Start** (*Starten*).

To play on two devices on the same trusted network, keep the party server running and use `npm run lan` in place of `npm run dev`. Open the network URL printed by Vite before copying the invite link. A link using `127.0.0.1` only works on the host computer.

## Settings

Open settings in the top-right corner of the lobby or press **Esc** during a match. Your preferences, solo camera view and personal loadout are saved in the current browser profile.

- **Graphics** lets you adjust resolution, shadows, HUD size and camera motion. Turn on the FPS and ping displays independently. Set camera motion to 0% to disable camera tilt, landing bounce and the wider sprint view.
- **Controls** lets you rebind actions. Click a binding and press a new key. If the key is already assigned, the two actions swap keys. Press **Esc** to cancel.
- **Crosshair** shows a live preview as you change the color, thickness, gap, length, center dot and outline.
- **Audio** has separate levels for your movement, opponent footsteps, shots, lobby music, ambience and feedback sounds.
- **Looks** lets you switch between the original finish and an alternate style for each model.

In the party room, the host opens **Loadout** (*Waffenlayout*) to choose a shared first-person or third-person view and either a fixed set or free selection. A fixed set carries over to rematches without changing either player’s saved loadout. Changing the rules clears both ready checks.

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
- **New weapons** – The Vector, MK14 and FAMAS use the primary slot. The FAMAS fires up to three rounds per click. Dual Pistols, Glock 19, Magnum and Double Barrel use the secondary slot. The Dual Pistols alternate hands, and each click of the Double Barrel fires one barrel. [Preview the models and sounds](docs/waffenstudie/serie2-offline.html).
- **Loadouts** – Press B in training or a free-selection duel to change your first two slots. Each model keeps its own ammunition count for the round. The third slot always holds the bayonet.
- **Hit feedback** – White marks a hit and gold marks a headshot. A red arc shows where incoming damage came from. A faint warning appears around the screen at 30 health or less.
- **Rematches** – Opening the menu leaves a duel running. After the match, both players can choose **Rematch** (*Revanche*) to restart at 0–0 with the same rules. Either player can withdraw before the other accepts.

## Hosting

Deploy the client and party server from the same repository.

1. **Party server** – Run a single instance using the [Dockerfile](backend/Dockerfile) in `backend/`. The server reads `PORT` and defaults to `8790`. Use `/health` for health checks. Set `BIND_HOST=0.0.0.0` for external traffic and `RIPTIDE_ORIGIN` to the exact HTTPS origin of the game without a trailing slash. Players join by code or link without a test password.
2. **Web client** – Run `npm ci` and `npm run build` from the project root. Serve the contents of `dist/`.
3. **WebSocket connection** – Proxy `/party-ws` on the client’s origin to the Rust server, or set `VITE_PARTY_URL` to the public WebSocket URL, such as `wss://party.example.com/party-ws`, before building the client. Rebuild after changing the variable.

Riptide is designed for private matches. The browser predicts movement and the server validates movement and hits. The server tracks rounds, health and scores in memory. Restarting it ends all active parties.

## Development

| Command | Purpose |
| --- | --- |
| `npm run forma:status` | Show map revisions and migration status |
| `npm run forma:check` | Check for new static world content in game code |
| `npm run forma:validate` | Validate exported world packages |
| `npm test` | Run the Node.js test suite |
| `cargo test --manifest-path backend/Cargo.toml` | Test the Rust party server |
| `npm run build` | Check Forma exports and build the client in `dist/` |
| `node check-game.mjs` | Test the production build in Playwright Chromium |
| `node check-party.mjs` | Test a duel with two browser profiles while the dev and party servers are running |
| `npm run live` | Open the [local studio](http://127.0.0.1:4180/) for screenshots, clips and audio comparisons |

The client and server share [balance.json](balance.json). Keep entries in model ID order so saved selections stay valid. After changes, restart the Rust server and rebuild the production client.

For visual reviews, use the [map view](http://127.0.0.1:4180/?map) or [movement comparison](http://127.0.0.1:4180/?polish) in the studio. Run `node capture.mjs` with the dev server, Playwright Chromium and FFmpeg available to record clips in `progress/`. Copy selected recordings to `public/live/` to show them in the studio.
