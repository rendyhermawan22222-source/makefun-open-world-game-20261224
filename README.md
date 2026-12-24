# makefun-open-world-game-20261224

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/rendyhermawan22222-source/makefun-open-world-game-20261224/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/rendyhermawan22222-source/makefun-open-world-game-20261224/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# LANTERN TIDES

**Sail, ride and walk the nine-island archipelago to relight 9 beacons — 12 chart
tasks, 3 vehicles, 18 tide relics, 20 feats, 3 difficulties + free-roam.**

You are the last Lantern Keeper of Kepulauan Sembilan Lentera. A great storm put out
all nine island beacons; relight them one island at a time. The world is fully open:
cross it on foot (and swim), by bicycle, on horseback, or under sail, following the
gold route to your current chart task — or ignore the route and explore.

## The world

- **9 islands**, each with its own biome and beacon: harbour village, mangrove
  boardwalk, smoking volcano, market beach, mirror temple, windmill hills, quiet
  reef, rainforest waterfall, and the moon-gate island of Pulau Purnama.
- **18 named landmarks** (harbours, market, temple, observatory, lighthouse,
  waterfall, moon gate, tide stones, shell cove…) labelled on the parchment map.
- **12 named islanders** with roles and stories — talk to them for hints.
- **12-task chart chain** (talk, sail, ride, light), then endless free-roam
  lantern-parcel deliveries.
- **3 vehicles**: sailboat (buoyed sea routes + wind), bicycle and horse (dirt
  roads), plus swimming. Parked boats/bikes/horses wait at harbours and stables.
- **18 tide relics** hidden at beautiful places, **20 feats**, **6 upgrades**
  bought with shells at Putri's stall.
- **Day/night cycle and weather** (clear, windy, rain, thunderstorm): wind speeds
  your sail, storms test you, fireflies and lantern glow come out at night, and
  every lit beacon sweeps rotating light beams over the sea.
- **3 difficulties** (Santai / Penjelajah / Badai) and a **free-roam** mode.
- Score: `mercu×1000 + tugas×350 + relik×150 + feat×100 + kerang×10 − menit×5`,
  multiplied by difficulty. All art is drawn in code; all sound is synthesised
  live with WebAudio (waves, chimes, beacon chords). No network, no assets.

## Controls

| Input | Action |
|---|---|
| WASD / arrow keys | Move in any direction |
| Shift | Sprint / pedal / gallop (stamina) |
| E | Mount/dismount, talk, hold beside a beacon to light it |
| M | Parchment world map (click to mark a route) |
| U | Upgrade stall (keys 1–6 to buy with shells) |
| Mouse click | Mark your own route (world or minimap); right-click clears |
| Mouse wheel / + − | Zoom |
| H / P / N | Help / pause / sound on-off |

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. To hand the entry in
the way the grader does (copies `game/` + `screenshots/` and writes the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game staged with `?shot=1` … `?shot=4`
(see `shots.json`), taken in headless Chromium at 1280×480.

## Source layout

- `game/src/archipelago-data.js` — all counted content: islands, beacons,
  landmarks, roads, sea routes, NPCs, tasks, relics, feats, upgrades, vehicles.
- `game/src/world-gen.js` — seeded coastlines, terrain, forests and villages.
- `game/src/render-world.js` — sea, islands, wonders, beacons, keeper, vehicles,
  weather and night lantern light.
- `game/src/render-hud.js` — HUD, minimap, parchment map, title, dialogue.
- `game/src/game-main.js` — movement, vehicles, tasks, feats, weather, input.
- `game/src/audio-synth.js` — WebAudio waves and sound effects.
- `main.ts` + `vendor/makefun-game.ts` — the make.fun hand-in program and kit.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
