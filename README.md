# Where the Ink Ends

An open-world 2D game in the browser, drawn entirely with emoji and characters. What a symbol looks like is what it does: fire burns, water douses, a key opens a lock.

The player leads a small party in real time and chooses how to play: sneak, fight hordes, explore caves, or settle down and build. The full direction is in [design.md](design.md), and loose ideas are in [mechanic-ideas.md](mechanic-ideas.md). What can be done with each thing, and what is still missing, is in [todo.md](todo.md).

The code today is the new core: a camp, a party with a will of its own that takes orders, things that can be used or destroyed, one shared bag, a ruined fort whose sentries can be slipped past or felled one by one, a cave with a secret door, and three nests in the blighted land to the east, each leaving a reward that helps against the next. The milestones in the design list what comes next.

## Platform

Google Chrome and Firefox, on Windows and Android.

## Tech stack

- **Runtime:** Node.js serves the game page.
- **Client:** the game runs in the browser.
- **Renderer:** PixiJS draws the field with WebGL or WebGPU. Game rules stay in our own modules.
- **Fonts:** self-hosted Noto Sans for letters, digits, UI, and colored ASCII terrain; Noto Sans Symbols 2 for extra marks; Noto Color Emoji in COLRv1 for colour emoji; Noto Emoji for single-colour emoji.
- **Drawing rule:** each glyph is baked into textures once, for night and for day, and then drawn as sprites. Nothing is drawn as live text every frame.
- **Shared rules:** logic the page and tools both need lives in `src/shared`, without Node imports.

PixiJS is used as a renderer only. Compressed KTX2/Basis textures stay unused, so the client does not fetch decoder files from a third-party CDN.

## How to run

```
npm install
npm start
```

Open the printed URL in Chrome or Firefox.

| Input | Action |
| --- | --- |
| Left mouse button | walk to the place, use the thing or fight the foe under the cursor; hold on the ground to keep walking |
| Shift, held | stand still and attack where the button is pressed |
| WASD or arrows | walk |
| E | use the nearest thing |
| Alt, held | outline everything that can be used |
| 1–0 | use what is in that quick slot: eat, drink, throw a bomb at the cursor, or put on gear; clicking a bomb takes it in hand for the next click |
| Mouse wheel | change weapon |
| I | inventory; drag things onto the body or into a quick slot |
| Click a portrait | play as that character, and show their gear in the inventory |
| Tab, Shift+Tab | play as the next or the previous character |
| Right mouse button, click | send everyone else to a place, at an enemy, or to use or destroy a thing; on oneself, call them back |
| Right mouse button, hold | send one companion there: release over its portrait |
| F | call everyone back |
| C | sneak or walk |
| Space | slow motion on or off |
| Sun or moon in the corner | day or night |

With a finger, a touch does what the left button does. A phone or tablet also shows these:

| Touch | Action |
| --- | --- |
| Crossed swords, held | stand still and attack where the other finger touches, like Shift |
| Flag, held | touches give orders like the right mouse button: a tap sends everyone else, a hold picks one companion |
| Bomb in a quick slot | takes it in hand; the next touch on the field throws it |
| Frame in the corner | full screen |

The server listens on port 4173. Set `PORT` or pass `--port` to use another port.

The world is saved by itself in the browser's local storage, every ten seconds and whenever the page is hidden or closed, and the game opens where it was left.

`npm test` runs the tests.

## Publishing

`npm run build` writes the static site to `dist/`. It uses relative addresses, so it works under a sub-path such as `/Emojis/`.

The workflow in `.github/workflows/pages.yml` publishes that site to GitHub Pages on a push to `main`. It does nothing until the repository variable `PAGES_ENABLED` is `true` and the Pages source is set to "GitHub Actions".
