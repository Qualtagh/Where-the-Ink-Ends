import { COMMAND } from '../shared/commands.js';
import { friendsOf, heroOf } from '../shared/players.js';
import { isUsable } from '../shared/uses.js';
import { element, MARK, setHidden } from './icons.js';
import { createPortrait } from './portrait.js';

const NEAR_EDGE = 0.5;

// How the other players fare, and which way those out of sight are.
export function createFriends({ root }, tooltip, stage, world, player, controls) {
  const cards = new Map();
  const view = element('div', 'friends');
  // Under the panel, whose pages may need the whole of a small screen.
  root.prepend(view);
  view.addEventListener('mousedown', (event) => event.preventDefault());
  const createCard = (friend) => {
    const way = element('span', 'way glyph', MARK.ONWARD);
    const { name } = heroOf(friend);
    const portrait = createPortrait('friend', { label: name, press: () => controls.send({ type: COMMAND.USE, targetId: friend.hero.id }) }, way);
    tooltip.explain(portrait.view, () => ({ text: name }));
    return {
      view: portrait.view,
      update() {
        const { hero } = friend;
        portrait.show(hero, !isUsable(hero));
        setHidden(way, stage.shows(hero, NEAR_EDGE));
        way.style.rotate = `${Math.atan2(hero.y - player.hero.y, hero.x - player.hero.x).toFixed(1)}rad`;
      },
    };
  };
  return {
    update() {
      const others = friendsOf(world, player);
      for (const [friend, card] of cards) {
        if (others.includes(friend)) continue;
        card.view.remove();
        cards.delete(friend);
      }
      for (const friend of others) {
        if (!cards.has(friend)) {
          cards.set(friend, createCard(friend));
          view.append(cards.get(friend).view);
        }
        cards.get(friend).update();
      }
    },
  };
}
