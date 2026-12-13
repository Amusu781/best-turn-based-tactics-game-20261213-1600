# Sunward Orchard — Prune the Hedges, Fight in the Sunlight
[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Amusu781/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Amusu781/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A bright turn-based tactics game on sunlit orchard terraces. Six gardeners face the blight across **4 campaign terraces** — and the real weapon is a **band of sunlight** that sweeps one step across the map every round. Gardeners who end the round in the sun heal and gain charge for their tools; blight caught in the sun scorches. Hedges block movement, line of sight **and** sunlight (they throw a shadow) — until somebody prunes them and a lane of light pours through. Positioning around the moving sun is the game.

## What's in it

- **4 campaign terraces** with objectives that end: clear the blight on Terraces 1–3, defeat **THE BLIGHT QUEEN** on Terrace 4 — plus an endless **skirmish mode** of growing waves.
- **6 gardener classes** — Pruner, Sunchanter, Rainkeeper, Beekeeper, Trellis Knight, Compostier — each with its own silhouette, movement, range, HP and tools.
- **9 tools**: Prune, Thorn Toss, Sunflare, Dawn Chorus, Raincall, Graft Shield, Pollen Burst, Root Snare, Compost Bomb — paid for with sunlight charge.
- **5 blight kinds + the Queen**: mites hunt, thorn spitters shoot, husk brutes soak, rot menders heal their wounded, skitters flee when hurt. Every blight wears its intent (HUNT / SHOOT / HEAL / FLEE) over its head, and the AI seeks shade.
- **Terrain that changes the plan**: hedges, irrigation channels, mud, stone walls — and the sun band itself, with a dashed preview of where it sweeps next.
- **Graft upgrades** between terraces: pick 1 of 3, party-wide, stacking (barkskin, swiftroot, thornwood, solar leaf, long shears, ember sap).
- **Honest damage forecasts** before you commit: damage, hit %, kill marker, counterattack, and exactly why a shot might miss (hedge cover, splashing channel, mud, long shot). Misses repeat the reason in-scene.
- Turn-order strip with HP, objective banner, round counter, exact HP numbers, damage callouts, synthesised WebAudio sounds (no files), no network, no external assets.

## How to play

- **Mouse**: click a gardener, click a blue tile to move, click a blight in red range to open the forecast, then confirm. Tools are the buttons under the unit card; click a gold tile to target them.
- **Keyboard**: WASD/arrows move the cursor, Enter/Space confirms, Tab cycles gardeners, 1–2 pick tools (1–3 pick grafts), E ends the turn, Esc cancels, M mutes.
- Each gardener moves once and acts once per round. End the turn and the sun settles accounts (heal + charge for gardeners in it, scorch for blight in it), the band sweeps one step, then the blight takes its phase.
- Prune hedges to open sun lanes onto blight hiding in shade; keep your wounded in the light; never let the Queen's menders undo your work.

## Run it

The game is plain static files — open `game/index.html` in a browser, or serve it:

```
node serve.ts        # then open http://localhost:8080
```

Hand-in (copies `game/` and `screenshots/` to the output directory and writes `dossier.json`):

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshot states are staged through the real renderer at `?shot=1` … `?shot=4` (see `shots.json`).

## Structure

- `game/index.html` — the page and canvas.
- `game/src/classes-and-blight.js` — 6 gardener classes, 9 tools, 5 blight kinds + Queen, 4 terraces, terrain, grafts (pure data).
- `game/src/sun-band.js` — the sweeping sunlight band, shadows, next-position preview.
- `game/src/battle-state.js` — battle state, movement ranges, damage/healing, tools, sun resolution, victory/defeat.
- `game/src/damage-forecast.js` — forecast maths: damage, hit chance, miss reasons, counterattacks.
- `game/src/enemy-intent-ai.js` — blight intent labels and behaviour (hunt, shoot, heal, flee, shade-seeking).
- `game/src/render-terraces.js` — board, terrain, sun band, ranges, unit silhouettes, HP bars, callouts.
- `game/src/render-hud.js` — objective banner, turn-order strip, unit cards, forecast panel, buttons, overlays.
- `game/src/input.js` — mouse and keyboard.
- `game/src/audio.js` — synthesised WebAudio sound effects.
- `game/src/main.js` — game flow, blight phase, grafts between terraces, screenshot staging.
- `main.ts` — deterministic hand-in program; `vendor/makefun-game.ts` — the vendored make.fun library; `serve.ts` — local static server.

<sub>Entered on [make.fun](https://make.fun/?ref=8a2dzbnc&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
