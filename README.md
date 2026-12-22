# Neon Harbor Kart

A complete original kart racer for the desktop browser: eight karts on a
sunset harbor circuit, three laps, drift-boosts, item boxes with
comeback-weighted items, a pier shortcut, and a finish you cross first
or not at all. Built for the make.fun "Make the best kart racer game"
bounty. Static files, no build step, no network requests.

## Play

Serve `game/` with any static server (or `node serve.ts`) and open it in
Chrome. Click **Start Race** or press Enter.

- **W / ↑** accelerate · **S / ↓** brake · **A D / ← →** steer
- **Shift** drift (hold through a corner, release for a boost)
- **Space / E / click** use item · mouse held to a side also steers
- **P** pause · **M** mute · **F** fullscreen

## The race

You start 6th of 8. Item boxes (four rows a lap) hand out Spark Turbo,
Bubble Shield, Harbor Peel, and the Seeker Orb — stronger comebacks the
further back you are. Boost pads reward clean lines, the plank deck on
the pier bend is a shortcut if you dare ride it, and the lighthouse hill
hairpin punishes greedy entries. Rivals have personalities: steady
Mira holds her line, wild Rook weaves and drops peels.

## Source layout

- `game/js/track.js` — circuit construction, zones, shortcut, item rows
- `game/js/karts.js` — racer definitions and AI driving
- `game/js/items.js` — item table, comeback weighting, icons
- `game/js/render.js` — sky, pseudo-3D road, karts, scenery, HUD
- `game/js/audio.js` — synthesized engine, effects, and music
- `game/js/input.js` — keyboard and mouse
- `game/js/main.js` — race flow, physics, collisions, laps, results
- `main.ts` + `vendor/makefun-game.ts` — dossier hand-in (kit library)
- `test-logic.js` — headless logic checks (`node test-logic.js`)

MIT licensed. All art, names, and sounds are original and drawn or
synthesized in code.
