import { heroOf } from '../shared/players.js';
import { portraitOf } from './draw/figures.js';
import { element, MARK, picture, setHidden, setShare } from './icons.js';

const NEAR_EDGE = 0.5;

// How the other players fare, and which way those out of sight are.
export function createFriends({ root }, tooltip, stage, world, player) {
  const cards = new Map();
  const view = element('div', 'friends');
  root.append(view);
  const createCard = (friend) => {
    const face = element('div', 'face');
    const life = element('div', 'life');
    const way = element('span', 'way glyph', MARK.ONWARD);
    const card = element('div', 'card friend', life, face, way);
    let shown = null;
    tooltip.explain(card, () => ({ text: heroOf(friend).name }));
    return {
      view: card,
      update() {
        const { hero } = friend;
        const portrait = portraitOf(hero);
        if (portrait !== shown) face.replaceChildren(picture(portrait));
        shown = portrait;
        setShare(life, Math.max(0, hero.health) / hero.maxHealth);
        card.classList.toggle('fallen', hero.health <= 0);
        setHidden(way, stage.shows(hero, NEAR_EDGE));
        way.style.rotate = `${Math.atan2(hero.y - player.hero.y, hero.x - player.hero.x).toFixed(1)}rad`;
      },
    };
  };
  return {
    update() {
      const others = world.players.filter((other) => other !== player);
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
