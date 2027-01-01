import { Application } from 'pixi.js';
import { loadFonts } from './art/bake.js';
import { INK } from './art/colour.js';
import { dressPage } from './frame.js';
import { createGameStore } from './game-store.js';
import { playJoinedGame } from './joined-game.js';
import { knock } from './net/door.js';
import { codeInvited } from './net/game-code.js';
import { createJoining } from './net/joining.js';
import { adoptOldWorld } from './old-world.js';
import { playOwnGame } from './own-game.js';
import { createProfileKeeper } from './profile-keeper.js';
import { createProfileStore } from './profile-store.js';
import { MODE } from './title/pages.js';
import { chooseGame } from './title/title.js';
import { createTooltip } from './tooltip.js';

const SHARPEST = 2;

await loadFonts();
dressPage();
const app = new Application();
await app.init({
  canvas: document.querySelector('#view'),
  resizeTo: window,
  background: INK,
  preference: 'webgl',
  resolution: Math.min(SHARPEST, window.devicePixelRatio),
  autoDensity: true,
});

const tooltip = createTooltip();
const profiles = createProfileStore(localStorage);
const games = createGameStore(localStorage);
adoptOldWorld(localStorage, profiles, games);

let invited = codeInvited(location);
// The invitation is used once, so that reloading the page does not join again.
if (invited) history.replaceState(null, '', location.pathname + location.search);
let profile = null;
let notice;
for (;;) {
  const explain = () => tooltip.update(false);
  app.ticker.add(explain);
  const chosen = await chooseGame({ tooltip, profiles, games, profile, notice, invited, connect });
  app.ticker.remove(explain);
  invited = '';
  notice = chosen.mode === MODE.JOIN
    ? await playJoinedGame({ app, tooltip, ...chosen })
    : await playOwnGame({ app, tooltip, profiles, games, ...chosen, isOpenToGuests: chosen.mode === MODE.HOST });
  profile = profiles.list().find(({ id }) => id === chosen.profile.id) ?? null;
}

async function connect(code, as, isWanted) {
  const keeper = createProfileKeeper(profiles, as);
  const joining = createJoining({ dial: () => knock(code), readProfile: keeper.current });
  await joining.enter();
  if (!isWanted()) joining.leave();
  return { joining, keeper };
}
