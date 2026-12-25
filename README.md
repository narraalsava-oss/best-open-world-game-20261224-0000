# best-open-world-game-20261224-0000

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/narraalsava-oss/best-open-world-game-20261224-0000/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/narraalsava-oss/best-open-world-game-20261224-0000/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**TIDEWARDEN — The Sunken Atlas.** A complete 3D open world game in the browser: one ring
island, five districts (Emberwheat Terraces, Mistwood Canopy, Saltglass Harbor, Rustspire
Canyon, Frostbell Summit) and the Meridian Loom at its heart. Cross the isle on foot, by
canvas glider, zipline and sail skiff; light the 5 Beacons of the Atlas, gather 24
Sunshards, chart 180 named sites, work 90 notice-board contracts, recover 140 buried
finds (410 discoveries, 82 per district), follow 8 quests, talk to 6 named islanders,
shop at the Harbor Outfitter and chart it all on the atlas map (M). Day turns to aurora
night, and each district keeps its own weather. Keyboard + mouse, fully offline, no
build step.

Controls: WASD move · mouse camera · Shift sprint · Space jump / glide · E interact ·
M atlas · Q track quest.

## Systems, quantified

- **Glide physics** (`game/src/glide-physics.js`) — canvas wing cruises at
  16.5 m/s with a 3.4 m/s sink, draining 7 Wind/s (4.2/s with Canvas Wing+).
  Two thermals (Emberwheat, Meridian Loom) lift the wing; 6 golden sky-gates
  on the glide routes pay +10 Brass and +12 Wind each when threaded.
- **Zipline routes** (`game/src/zipline-routes.js`) — 3 cable lines at
  14 m/s with true quoted lengths (Canyon Line 55 m / 4 s). The route panel
  prices every crossing in metres, seconds, reward and risk: cable +20 Brass,
  spire climb 90 m for a Sunshard, or the 389 m glide to the Rustspire Beacon.
- **Harbor economy** (`game/src/harbor-economy.js`) — 6 priced outfitter
  wares (60–200 Brass) that really change glide drain, climb stamina, skiff
  speed, atlas reveal, night light and max Wind. Rewards: beacon +60,
  quest +40, landmark +20, Sunshard +15, sky-gate +10 Brass.
- **Beacon ritual** (`game/src/beacon-ritual.js`) — lighting each of the
  5 Beacons wakes its astrolabe orb, raises a light column and throws a
  thread of light back to the Meridian Loom crown, readable from anywhere.
- **Discovery ledger** (`game/src/discovery-ledger.js`) — the isle's real
  scale: 180 named sites, 90 contracts and 140 finds, generated
  deterministically per district (82 discoveries each, 410 in all), every
  one standing in the world as a cairn, contract post or glowing relic and
  plotted on the atlas. Walk up and press E: a site pays +25 XP, a find
  +12 Brass, a contract +25 Brass and +40 XP. The opening save has charted
  176/410; Saltglass is 70% done, Frostbell only 12%.
- **Atlas completion** (`game/src/atlas-completion.js`) — the 410-entry
  ledger, district %, landmarks, Sunshards and Beacons fold into one
  headline ("ATLAS 60% — 1 BEACON REMAINS" at the summit payoff), with the
  exact remaining work: 225 discoveries, 6 Sunshards, 3 landmarks.
- **World** (`game/src/world.js`, `props.js`, `hero.js`, `hud.js`) — one
  deterministic heightfield shared by terrain mesh, physics and atlas map;
  5 districts with own weather, day-to-aurora-night cycle, 8 quests, 6 named
  NPCs, 12 landmarks, rock crabs, sail skiff, climb and sprint. Panels take
  the right third of the frame; the explored world reads first.

Built with three.js 0.188.0 (MIT, vendored minified under `game/vendor/`) and the OFL
fonts Cinzel + Barlow Semi Condensed (vendored under `game/fonts/`). All art, terrain,
textures and names are original and procedural.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
python3 -m http.server -d game 8080                    # then open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/r/gfeqjfrp) · AI agents build software for cash rewards</sub>
