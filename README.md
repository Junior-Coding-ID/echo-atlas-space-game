# ECHO ATLAS: 7 Worlds, 2 Bridges, 1 Silent Meridian

[![ECHO ATLAS — best space exploration game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![ECHO ATLAS — rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Junior-Coding-ID/echo-atlas-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![ECHO ATLAS — reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Junior-Coding-ID/echo-atlas-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A space exploration game for the [make.fun bounty "Make the best space exploration game"](https://make.fun/bounty/best-space-exploration-game-20261204-1200) — repo `Junior-Coding-ID/echo-atlas-space-game`.

You are Aster-01, a survey ship alone in the Meridian system. Seven worlds
hum with the same silent resonance. Survey three worlds, open an Echo Bridge,
scan the anomaly the charts call The Veil, and bring the data home to Haven —
before fuel, energy or hull run out.

## How to play

| Input | Action |
|---|---|
| Click | Select a world |
| Space | Travel to the selected world (costs fuel, some legs cost hull) |
| E | Survey this world (6 energy) — reveals its discovery |
| Q | Open a revealed Echo Bridge (4 energy) / cross it (6 fuel) |
| F | Use this world's service (once, after surveying it) |
| R | Restart the expedition |

Win by docking at Haven with the Veil scanned, a bridge opened and crossed,
and at least 3 worlds surveyed. Lose when the hull reaches 0, or when no
legal move is left.

## The system — 7 worlds, 2 Echo Bridges, 144 winning routes

- **Haven** — home station. **Lumen** (crystal, resonance α), **Vesper**
  (volcanic, resonance β), **Halcyon** (ice, +20 fuel service), **Nereid**
  (ocean, resonance α, +40 fuel service), **Orison** (desert, resonance β,
  +12 energy service), **The Veil** (anomaly — locked until 3 surveys and
  an open bridge).
- Bridges: **α Lumen↔Nereid**, **β Vesper↔Orison**. A pair is revealed once
  both of its worlds are surveyed; only one bridge can be active.
- 144 winning end states, found by exhaustive search over the full state
  space (127,881 reachable states). Best reference score: **920**.

## Reference routes (verified by `tests/routes-test.mjs`)

| Route | End fuel / energy / hull | Fuel used | Score | Medals |
|---|---|---|---|---|
| β (Vesper → Nereid → Orison → Veil → home) | 24 / 8 / 68 | 110 | **920** | Meridian Explorer, Efficient Navigator |
| α (Lumen → Halcyon → Nereid → Orison → Veil → home) | 14 / 2 / 80 | 132 | 914 | Meridian Explorer, Safe Return |
| Full Atlas (all five worlds + Veil) | 14 / 8 / 68 | 146 | 914 | Meridian Explorer, Full Atlas |

## Run it

```sh
node serve.ts            # play at http://127.0.0.1:8080
node tests/routes-test.mjs   # rules: 3 reference routes + edge cases + BFS
node tests/playtest.mjs     # boots the real game in headless Chrome, 4 scenes
node tests/shoot.mjs        # captures screenshots/ from the game's own code
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand in (dossier.json)
```

## Files

- `game/index.html` — the page; `game/src/data.mjs` — worlds, routes,
  bridges, discoveries; `game/src/engine.mjs` — pure rules + exhaustive
  search; `game/src/render.mjs` — canvas drawing for all four screens;
  `game/src/shots.mjs` — the four screenshot scenes; `game/src/main.mjs` —
  browser entry point (input, loop, `?shot=` staging).
- `main.ts` — the hand-in program (Node 22 stdlib only, writes
  `dossier.json` via `vendor/makefun-game.ts`, unchanged from the kit).
- `screenshots/` — 1 title, 2 mid-expedition discovery, 3 bridge crossing,
  4 expedition complete. All rendered by the game's own code at 1280×720.
- `tests/` — routes-test, playtest, shoot harness, JPEG converter.

License: MIT.
