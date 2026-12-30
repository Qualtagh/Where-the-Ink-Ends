# Emojis

An open-world 2D game in the browser, drawn entirely with emoji and characters. What a symbol looks like is what it does: fire burns, water douses, a key opens a lock.

The player leads a small party in real time and chooses how to play: sneak, fight hordes, explore caves, or settle down and build. The full direction is in [design.md](design.md), and loose ideas are in [mechanic-ideas.md](mechanic-ideas.md).

The code today is the new core: a camp, a party that takes orders, slow motion, and three nests in the blighted land to the east. The milestones in the design list what comes next.

## Platform

Windows and Google Chrome.

## Tech stack

- **Runtime:** Node.js serves the game page.
- **Client:** the game runs in Chrome.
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

Open the printed URL in Chrome.

| Input | Action |
| --- | --- |
| WASD or arrows | walk |
| Left mouse button | shoot where the mouse points |
| 1–4 | choose one companion |
| Q | choose all companions |
| Right mouse button | send the chosen ones to a place, or at an enemy |
| F | call the chosen ones back |
| Space | slow motion on or off |
| Sun or moon in the corner | day or night |

The server listens on port 4173. Set `PORT` or pass `--port` to use another port.

`npm test` runs the tests.

## Publishing

`npm run build` writes the static site to `dist/`. It uses relative addresses, so it works under a sub-path such as `/Emojis/`.

The workflow in `.github/workflows/pages.yml` publishes that site to GitHub Pages on a push to `main`. It does nothing until the repository variable `PAGES_ENABLED` is `true` and the Pages source is set to "GitHub Actions".
