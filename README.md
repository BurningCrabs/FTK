# Погасший маяк — hex level prototype

A single-level prototype in the spirit of For The King: a party of three crosses a
hex map with fog of war, resolves encounters through slot rolls, and fights a boss
whose abilities are switched off by the seals collected along the way.

Everything is one self-contained page: `dist/index.html`. three.js r160 is loaded
from jsDelivr; all models are built in code from primitives, there are no external
assets.

## Run

Open `dist/index.html` in a browser (needs network access for three.js and fonts).

## Build

```sh
sh build.sh        # concatenates src/*.js into src/template.html -> dist/index.html
```

The build needs only Node (for a syntax check and the template substitution).

## Deploy

`vercel.json` describes a static deployment: Vercel runs `sh build.sh` and serves
`dist/`. With the repository linked to a Vercel project, pushes to `main` go to
production and every other branch or pull request gets a preview URL.

## Source layout

| File | Contents |
| --- | --- |
| `src/00_util.js` | RNG, value noise, hex math, tweens |
| `src/10_data.js` | Biomes, heroes, abilities, enemies, dialogues, endings |
| `src/20_models.js` | Low-poly scenery, characters and points of interest |
| `src/30_world.js` | Map generation, world scene, fog of war, pathfinding, camera |
| `src/40_ui.js` | HUD, dialogue engine, skill checks |
| `src/50_combat.js` | Turn-based battle, statuses, boss phases, battle camera |
| `src/60_game.js` | Turn loop, movement, encounters, input, boot |
| `src/template.html` | Markup and CSS; the scripts are injected at `/*__GAME__*/` |

The files share one scope (they are concatenated inside a single IIFE), so order matters.

## Tests

```sh
npm install        # local three.js for the tests
npm run test:maps  # generates 400 maps: quest sites exist, are reachable, the Ash Waste is sealed behind the gate
```

The browser scripts in `test/` (`shot.js`, `bot.js`, `cam.js`, `overview.js`,
`extra.js`) drive headless Chrome through Playwright. They were written for one
specific sandbox: the Playwright module path and the Chrome executable path are
hard-coded at the top of each script and must be changed to run elsewhere.
`bot.js` plays the whole level through the real UI and reports the outcome.

## Debug hook

The page exposes `window.__ftk` (game state, map, battle state, `speed(n)` to
fast-forward animations, `newGame(seed)`, `startBattle(opts)`), used by the tests.

## Known limits

- Balance is soft: the bot wins in 3–4 in-game days with naive tactics.
- No sound, no saves.
- Battle layout on phone-sized portrait screens is cramped.
