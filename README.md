# Starlight Voyage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sastra-wev/starlight-voyage/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sastra-wev/starlight-voyage/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Starlight Voyage** is a 2D space exploration game for the make.fun bounty
"Make the best space exploration game". You are the survey pilot of the
Velora Reach: chart every world, mine 60 minerals, and bring the survey home
to Harborlight Station.

## How to play

- **W** thrust · **A / D** steer · **S** brake
- **E** scan a nearby body (hold until the beam locks on)
- **F** dock at a body to mine it, salvage it, or — at Harborlight — sell ore and refuel
- **Click** anywhere to set a course the ship flies itself
- **P** pause

Fuel burns with every thrust, so every route is a decision: the far worlds
(Glaciem, Zephyros) pay the most ore, but the trip home costs fuel, and
crossing the asteroid belt fast scrapes the hull. Scan a body first to learn
what it holds; the derelict SS Meridian hides salvage credits. Run out of
fuel far from home and a rescue tow costs 10 credits — or ends the run.

## Running it

No build step, no network, no libraries. Serve `game/` with any static
server and open `game/index.html` in desktop Chrome, for example:

```sh
cd game && python3 -m http.server 8080
```

## Layout

- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  `config.js` (tuning), `random.js` (seeded RNG), `planets.js` (the bodies
  of the Reach), `ship.js` (flight physics), `world.js` (rules and state),
  `scan.js` (the scan beam), `render.js` (all canvas drawing), `input.js`
  (keyboard and mouse), `audio.js` (synthesised WebAudio sound),
  `shots.js` (staged screenshot scenes), `main.js` (boot and loop).
- `screenshots/` — 4 real renders of the game, staged by `shots.js`.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with `vendor/makefun-game.ts`.

Run it with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed.
