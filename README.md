# Emojis

A top-down 2D game in the browser. The world is made of emoji and characters. What a symbol looks like is what it does: fire burns, water douses, a key opens a lock, a held weapon is the glyph in the unit's hand.

The pace is arcade and dynamic, closer to a twin-stick shooter than to a slow tactics game. The player leads a small squad. WASD moves the hero, the mouse aims, shoots, and issues orders. Units fight, pick up weapons, and grow skills and stats as the run goes on. The mix is real-time squad combat, light RPG growth, and spatial quests. Some world reactions can later borrow from simulation-heavy glyph games: fire, water, doors, rooms, and buildings made of several symbols.

## World and look

The view is flat and top-down. Positions are continuous. Glyphs can sit between cells, scale, and rotate. There is no monospace grid.

Color emoji are the actors, weapons, effects, and buildings. A building can be a cluster of emoji, for example brick tiles. Terrain is quiet colored ASCII so the field stays readable. The default field is light, with a sepia or pastel ground.

Weapons are emoji or characters. Some are common, some are rare. Basic animation is enough: movement, slight size changes, contour highlighting. Optional later effects include grayscale and blur.

Some drawings need to look vector-like and still be built from characters. A laser beam, for example, is a straight line of glyphs chosen for the shot's angle and placed according to anti-aliasing.

A longer list of mechanic ideas lives in [mechanic-ideas.md](mechanic-ideas.md).

## Platform

Windows and Google Chrome.

## Tech stack

- **Runtime:** Node.js serves the game page.
- **Client:** the game runs in Chrome.
- **Renderer:** PixiJS draws the field with WebGL or WebGPU. Game rules stay in our own modules.
- **Fonts:** self-hosted Noto Sans for letters, digits, UI, and colored ASCII terrain; Noto Sans Symbols 2 for extra marks; Noto Color Emoji in COLRv1 for emoji.
- **Drawing rule:** rasterize the curated glyph set once into an atlas, then draw sprites. Color emoji are not redrawn as live text every frame.
- **Shared rules:** logic the page and tools both need lives in `src/shared`, without Node imports.

PixiJS is approved for later install. It is used as a renderer only. Compressed KTX2/Basis textures stay unused, so the client does not fetch decoder files from a third-party CDN.

## How to run

```
npm install
npm start
```

Open the printed URL in Chrome. WASD moves, the mouse aims and fires, and a click selects an ally or issues an order.

The server listens on port 4173. Set `PORT` or pass `--port` to use another port.

To inspect beam glyph directions, open `/beam-test.html` on the same server. The page draws `layoutBeam` at 16 angles around a full turn.
