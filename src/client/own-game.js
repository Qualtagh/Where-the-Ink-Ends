import { enter } from '../shared/players.js';
import { readSave, writeSave } from '../shared/save.js';
import { createWorld, step } from '../shared/simulation.js';
import { TEXT } from '../shared/texts.js';
import { createGallery } from './gallery.js';
import { element, iconButton, MARK } from './icons.js';
import { createInvitation } from './invitation.js';
import { createMenu } from './menu.js';
import { createMomentKeeper } from './moment-keeper.js';
import { openDoor } from './net/door.js';
import { createCode } from './net/game-code.js';
import { createHosting } from './net/hosting.js';
import { createProfileKeeper } from './profile-keeper.js';
import { openScene } from './scene.js';
import { openScreen } from './screen.js';

const SAVE_EVERY = 10;

// Runs a game that is kept in this browser, alone or with guests, until the player leaves it.
export function playOwnGame({ app, tooltip, profiles, games, profile, id, isOpenToGuests }) {
  return new Promise((resolve) => {
    const staying = new AbortController();
    const moments = games.momentsOf(id);
    const keeper = createProfileKeeper(profiles, profile);
    let scene = null;
    let world = null;
    let screen = null;
    let invitation = null;
    let picture;
    let isPlayedElsewhere = false;

    const save = () => {
      if (!world || isPlayedElsewhere) return;
      try {
        games.storeWorld(id, world, picture ? { picture } : {});
      } catch (error) {
        console.error('There is no room to save the game.', error);
      }
    };
    const hosting = isOpenToGuests ? createHosting({ hostProfileId: profile.id, left: save }) : null;
    const leave = () => {
      save();
      staying.abort();
      hosting?.sendAway();
      door?.shut();
      scene.close();
      resolve();
    };

    // Without a text a new world begins. Everyone who is here comes along.
    const begin = (text) => {
      scene?.close();
      scene = openScene();
      world = null;
      // Made before the world, so that a world that cannot be opened or played can still be left behind.
      const gallery = createGallery(scene, tooltip, moments, begin);
      const menu = createMenu(scene, tooltip, { leave, gallery, beginAnew: () => begin(null) });
      if (hosting) addInvitation(menu);
      let player;
      try {
        const opened = text === null ? createWorld(undefined, keeper.current()) : readSave(text);
        player = text === null ? opened.host : enter(opened, keeper.current());
        world = opened;
      } catch (error) {
        console.error('The saved game cannot be read.', error);
        scene.root.append(element('p', 'banner', TEXT.title.unreadable));
        hosting?.sendAway();
        return;
      }
      hosting?.moveTo(world);
      const isShared = () => hosting?.hasGuests() ?? false;
      const momentKeeper = createMomentKeeper(world, moments, () => screen.takePicture());
      let sinceSaved = 0;
      screen = openScreen({
        app, scene, tooltip, menu, canTurnSky: true,
        isPaused: () => gallery.isOpen() && !isShared(),
        game: {
          world, player, isShared,
          advance(seconds, commands) {
            step(world, seconds, commands, hosting?.takeCommands());
            hosting?.tell(seconds, world.events);
          },
          afterBeat(seconds) {
            keeper.update(player);
            momentKeeper.update(seconds);
            sinceSaved += seconds;
            if (sinceSaved < SAVE_EVERY) return;
            sinceSaved = 0;
            if (!document.hidden) picture = screen.takePicture();
            save();
          },
        },
      });
      gallery.keepWith(momentKeeper);
      // Saved at once, so that the game is there from the first moment.
      save();
    };

    let door = null;
    let doorState = { code: games.find(id)?.code ?? createCode(), isOpen: false };
    const addInvitation = (menu) => {
      invitation = createInvitation(scene, tooltip);
      invitation.show(doorState);
      if (world || doorState.isOpen) invitation.close();
      const button = iconButton('glyph', TEXT.menu.invite, () => {
        menu.close();
        invitation.open();
      }, MARK.INVITE);
      tooltip.explain(button, () => ({ text: TEXT.menu.invite }));
      menu.add(button);
    };

    // Closing the page hides it first, so this also saves on the way out.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) save();
      else if (isPlayedElsewhere) leave();
    }, { signal: staying.signal });
    // Another tab saved the game, so the copy in this one is out of date.
    window.addEventListener('storage', ({ key }) => {
      if (key === games.keyOf(id)) isPlayedElsewhere = true;
    }, { signal: staying.signal });

    begin(games.textOf(id));
    if (!hosting) return;
    const token = games.find(id).token ?? crypto.randomUUID();
    door = openDoor({
      code: doorState.code, token, admit: hosting.admit,
      tell(state) {
        doorState = state;
        games.note(id, { code: state.code, token });
        invitation.show(state);
      },
    });
  });
}
