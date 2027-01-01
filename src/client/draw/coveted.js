import { markSpot, MARK_SIZE, witnessOf } from '../../shared/theft.js';
import { buildPictureBubble } from './effects.js';

const UNSEEN = Object.freeze(['takingHand']);
const WATCHED = Object.freeze(['takingHand', 'eye']);

export function createCovetedMark(stage) {
  let bubble = null;
  let shown = null;
  return (world, player, time) => {
    const thing = player.coveted?.thing;
    const words = thing && (witnessOf(world, thing) ? WATCHED : UNSEEN);
    if (words !== shown) {
      bubble?.destroy({ children: true });
      bubble = words ? buildPictureBubble(words) : null;
      if (bubble) stage.effects.addChild(bubble);
      shown = words;
    }
    if (!bubble) return;
    const { x, y } = markSpot(thing);
    bubble.position.set(x, y - Math.abs(Math.sin(time * 3)) * MARK_SIZE.lift);
  };
}
