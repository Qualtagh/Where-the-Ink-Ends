# Where the Ink Ends

An open-world 2D game in the browser, drawn entirely with emoji and characters. What a symbol looks like is what it does: fire burns, water douses, a key opens a lock.

The player leads a small party in real time and chooses how to play: sneak, fight hordes, explore caves, or settle down and build. The full direction is in [design.md](design.md), and loose ideas are in [mechanic-ideas.md](mechanic-ideas.md). What can be done with each thing, and what is still missing, is in [todo.md](todo.md).

The code today is the new core: a road that is erased behind a hero who starts alone, four companions to find, a camp, things that can be used or destroyed, one shared bag, a storehouse whose people trade and can be robbed, a ruined fort whose sentries can be slipped past or felled one by one, a cave with a secret door, three nests in the blighted land to the east, each leaving a reward that helps against the next, and a stone with a watching Eye, which begins the flight from the village to a refugee camp in a calm land, with an abandoned cottage hidden in its forest, which can be made a home. The milestones in the design list what comes next.

## Platform

Google Chrome and Firefox, on Windows and Android.

## Tech stack

- **Runtime:** Node.js serves the game page.
- **Client:** the game runs in the browser.
- **Renderer:** PixiJS draws the field with WebGL or WebGPU. Game rules stay in our own modules.
- **Fonts:** self-hosted Noto Sans for letters, digits, UI, and colored ASCII terrain; Noto Sans Symbols 2 for extra marks; Noto Color Emoji in COLRv1 for colour emoji; Noto Emoji for single-colour emoji.
- **Heads of heroes:** `src/client/art/head-shapes.js` holds parts of Noto Color Emoji heads, taken apart by `tools/head-shapes.py`, so that they can be combined and coloured.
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
| WASD or arrows | walk; with Shift, run |
| Left mouse button | use the thing under the cursor (the cursor becomes a hand), otherwise attack; near enemies only things to pick up are used, and with Shift held while standing it always attacks |
| E | use the nearest thing, or give to another player when there is nothing else |
| The same again | take or break what belongs to others: the first time the hero only reaches for it, and an eye beside the hand means that someone is watching |
| Alt, held | outline everything that can be used |
| 1–0 | use what is in that quick slot: eat, drink, throw a bomb at the cursor, or put gear on and off; a wall, door or turret goes into the hand, and a click builds it (right button puts it away) |
| Right mouse button, held | with a shield, cover the front; without one, gather strength for a heavy blow and let go to strike |
| Mouse wheel | change weapon |
| K | the skill tree; a level gives a point, one click chooses a skill and the next learns it |
| I | inventory; drag things onto the body or into a quick slot, and click what is worn or held to put it away |
| Click a portrait | play as that character, and show their gear in the inventory |
| Click another player, or their portrait | walk up to give them things or companions: a click on a thing gives one, holding it gives all, and a click on a companion asks it to join them |
| Tab, Shift+Tab | play as the next or the previous character |
| F | have the others wait where they stand, or call them back |
| R | auto-attack, on or off |
| C | sneak or walk |
| Corner button | a menu: full screen, return to an earlier moment, day or night, begin a new world |

On a touch screen:

| Touch | Action |
| --- | --- |
| The ground | walk there; hold to keep walking |
| A foe | fight it until it falls |
| A thing | use it, or break it if the weapon in hand can |
| Another player, or their portrait | walk up to give them things or companions |
| A bomb, a vase, or something to build in a quick slot | take it in hand; the next touch on the field throws or builds it |

Auto-attack starts on with a touch screen and off with a mouse, and the browser remembers a change.

The server listens on port 4173. Set `PORT` or pass `--port` to use another port.

## Characters, games and co-op

The game opens with the choice of a character, or with the making of one if there are none: gender, face, haircut, facial hair, and the colours of skin, hair and eyes. A character keeps its name, look, experience and skills, and takes them to every game, alone or with others. Items and companions stay in the game where they were found.

Then the player plays alone, hosts a game, or joins one. Playing alone and hosting share the same saved games, so any game can be opened either way.

- **Hosting:** the letter in the corner menu shows a six-character code and copies a link. Up to 8 characters have a place in one game, and a place is kept for good. Whoever leaves takes their companions along, and finds them and their items again on coming back.
- **Joining:** open the link or type the code. A newcomer starts where the host would wake after a defeat. After a lost connection the game joins again by itself.

The world runs in the browser of the host and is saved only there. The browsers talk to each other directly over WebRTC. To find each other they use the free public broker of [PeerJS](https://peerjs.com/) (`src/client/net/broker.js`) and the STUN servers of Google and Cloudflare (`src/client/net/link.js`). There is no relay, so two strict networks, such as some mobile ones, may fail to connect.

A game is saved by itself in the browser's local storage, every ten seconds and whenever the page is hidden or closed. Earlier moments give way when the storage is full.

The open book in the corner menu shows earlier moments to return to. Up to six are marked by themselves: every three minutes while all is calm, and just before the hero lays hands on what belongs to others, and when the Eye in the north first looks at a hero. The older they are, the further apart they lie. Up to five more are kept by hand with the bookmark. Returning marks the present as well, so it can be taken back. The world stands still while the book is open, unless others play along. Guests come along to an earlier moment or to a new world.

`npm test` runs the tests.

`npm run test:docker` plays co-op for real: a host and a guest, each in a container with its own browser (Chrome and Firefox, either way round), meet through the public broker. It needs Docker and the internet, and the first run downloads a large image with the browsers. Run it only in local development, never in the cloud or in CI.

## Publishing

`npm run build` writes the static site to `dist/`. It uses relative addresses, so it works under a sub-path such as `/Emojis/`.

The workflow in `.github/workflows/pages.yml` publishes that site to GitHub Pages on a push to `main`. It does nothing until the repository variable `PAGES_ENABLED` is `true` and the Pages source is set to "GitHub Actions".
