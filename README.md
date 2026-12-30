# Emojis

An open-world 2D game in the browser, drawn entirely with emoji and characters. What a symbol looks like is what it does: fire burns, water douses, a key opens a lock.

The player leads a small party in real time and chooses how to play: sneak, fight hordes, explore caves, or settle down and build. The full direction is in [design.md](design.md), and loose ideas are in [mechanic-ideas.md](mechanic-ideas.md).

The code today is an early prototype that does not follow the design yet.

## Platform

Windows and Google Chrome.

## Tech stack

- **Runtime:** Node.js serves the game page.
- **Client:** the game runs in Chrome.
- **Renderer:** PixiJS draws the field with WebGL or WebGPU. Game rules stay in our own modules.
- **Fonts:** self-hosted Noto Sans for letters, digits, UI, and colored ASCII terrain; Noto Sans Symbols 2 for extra marks; Noto Color Emoji in COLRv1 for colour emoji; Noto Emoji for single-colour emoji.
- **Drawing rule:** rasterize the curated glyph set once into an atlas, then draw sprites. Color emoji are not redrawn as live text every frame.
- **Shared rules:** logic the page and tools both need lives in `src/shared`, without Node imports.

PixiJS is used as a renderer only. Compressed KTX2/Basis textures stay unused, so the client does not fetch decoder files from a third-party CDN.

## How to run

```
npm install
npm start
```

Open the printed URL in Chrome. WASD moves, the mouse aims and fires, and a click selects an ally or issues an order.

The server listens on port 4173. Set `PORT` or pass `--port` to use another port.

To see the new visual style, open `/look.html` on the same server: a small playable scene with a day and night switch in the corner.

To inspect beam glyph directions, open `/beam-test.html` on the same server. The page draws `layoutBeam` at 16 angles around a full turn.
