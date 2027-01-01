import { COMMAND } from '../shared/commands.js';
import { createMap } from '../shared/map.js';
import { openMirror } from '../shared/mirror.js';
import { TEXT } from '../shared/texts.js';
import { element, setHidden } from './icons.js';
import { createMenu } from './menu.js';
import { createCommandPost } from './net/command-post.js';
import { openScene } from './scene.js';
import { openScreen } from './screen.js';

// Plays in the game of another browser. Gives why it ended, or nothing when the player left by choice.
export function playJoinedGame({ app, tooltip, keeper, joining }) {
  return new Promise((resolve) => {
    let scene = null;
    let mirror = null;
    let waiting = null;
    const end = (reason) => {
      scene?.close();
      resolve(reason);
    };
    const leave = () => {
      joining.leave();
      end();
    };
    joining.listen({
      world({ slot, text, news }) {
        scene?.close();
        scene = openScene();
        const menu = createMenu(scene, tooltip, { leave });
        waiting = element('p', 'banner', TEXT.company.waiting);
        setHidden(waiting, true);
        scene.root.append(waiting);
        mirror = openMirror(text, slot, createMap());
        mirror.receive(news);
        const { world, player, advance } = mirror;
        const post = createCommandPost(joining.send);
        openScreen({
          app, scene, tooltip, menu, canTurnSky: false,
          game: {
            world, player, isShared: () => true,
            advance(seconds, commands) {
              Object.assign(player.steering, commands.find(({ type }) => type === COMMAND.STEER).steering);
              post(commands, seconds);
              advance(seconds);
              joining.update(seconds);
            },
            afterBeat: () => keeper.update(player),
          },
        });
      },
      news: (news) => mirror.receive(news),
      lost: () => setHidden(waiting, false),
      over: end,
    });
  });
}
