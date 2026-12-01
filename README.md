# Last Light of Harrow Fen

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/emeraldmoonx/last-light-of-harrow-fen/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/emeraldmoonx/last-light-of-harrow-fen/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A survival game about a wicksmith keeping a lantern shrine alive on a drowning fen. By day you
gather reed fibre, bogwood, flint, glowcap and emberbloom; at dusk you craft a spear or a
poultice, raise a wardfire whose ring the fen will not cross, and at night the drowners come up
out of the water. Hunger falls, health follows it, and the wardfire burns the emberbloom you
should have been saving. Everything in it — art, names, sounds-free silence — is drawn by code.

It is static files under `game/`, no build step, no network request: the canvas, the world, the
creatures and the HUD are all drawn from the modules in `game/src/`.

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Or open `game/index.html` from any static server. `?shot=cover|night|craft|dawn&seed=7` stages
one of the four screenshot moments; `?seed=N` fixes the fen for a run.

## Controls

| Key | Does |
| --- | --- |
| WASD / arrows, Shift | walk, run |
| E | gather the nearest reed, bogwood, flint, glowcap or emberbloom |
| Space | strike with the staff (a spear doubles the damage) |
| C | open the craft panel (click a card) |
| B | choose a wardfire or shelter, click the ground to place it |
| F | light or snuff the torch, eat a glowcap |
| G | use a poultice, or feed the wardfire in front of you |
| R | rest inside a shelter |
| P / Esc | pause |

## In the repository

- `game/` — the game itself: `src/terrain.js` grows the fen, `src/step.js` runs the clock and the
  simulation, `src/creatures.js` the drowners and adders, `src/player.js` the wicksmith,
  `src/crafting.js` the recipes and placements, `src/render/` the painter, the figures and the HUD,
  `src/shots.js` the four staged scenes.
- `main.ts` — the entrypoint the grader runs: it copies `game/` and `screenshots/` to `/output` and
  writes `dossier.json` with the kit's `vendor/makefun-game.ts`.
- `screenshots/` — the four frames of the game the judge reads.
