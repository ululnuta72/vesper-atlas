# Vesper Atlas

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/ululnuta72/vesper-atlas/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/ululnuta72/vesper-atlas/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Vesper Atlas is a static browser space exploration game. Pilot the survey vessel Vesper across three sectors, spend fuel and sols on routes, scan worlds before landing, then drive a rover to sites that can refuel the ship, repair the hull, reveal safer lanes, open the far gate, or yield relics. Chart 10 worlds, recover 3 relics, and bring the atlas home.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080.

- WASD or arrow keys: thrust in space, drive on the surface
- Shift: brake
- Space: scan the nearest world
- E: collect a surface site
- Click: select a world or station

## Layout

- `game/` — the playable static game
- `main.ts` — hand-in program that copies `game/` and `screenshots/` and writes `dossier.json`
- `screenshots/` — browser renders from the game's `?shot=` scenes in `shots.json`

Licensed under the MIT License.

## Screenshots

![Vesper Atlas — Chart](screenshots/1-chart.jpg)

![Vesper Atlas — Surface](screenshots/2-surface.jpg)

![Vesper Atlas — Discovery](screenshots/3-discovery.jpg)

![Vesper Atlas — Return](screenshots/4-return.jpg)
