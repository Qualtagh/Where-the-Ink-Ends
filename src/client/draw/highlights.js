import { Sprite } from 'pixi.js';
import { isPerson, isUsable } from '../../shared/uses.js';
import { isCover, usableNearHero, usablesNear } from '../../shared/pointing.js';
import { heightOf } from '../../shared/props.js';
import { rimTexture } from '../art/library.js';
import { partsOf } from './figures.js';

const REVEAL_REACH = 22;
const STRENGTH = Object.freeze({ pointed: 1, near: 0.65, revealed: 0.85 });
const FADE_RATE = 14;

export function createHighlights(stage, world, player, scenery, figureOf) {
  const rims = new Map();

  const strengthsNow = (pointed, revealing) => {
    const { hero } = player;
    const strengths = new Map();
    if (revealing) for (const thing of usablesNear(world, hero.x, hero.y, REVEAL_REACH, player)) if (!isCover(thing)) strengths.set(thing, STRENGTH.revealed);
    const near = usableNearHero(world, hero);
    if (near && !strengths.has(near)) strengths.set(near, STRENGTH.near);
    if (pointed && isUsable(pointed)) strengths.set(pointed, STRENGTH.pointed);
    return strengths;
  };

  return (dt, time, pointed, revealing) => {
    const strengths = strengthsNow(pointed, revealing);
    for (const thing of strengths.keys()) if (!rims.has(thing)) rims.set(thing, createRim(stage, thing));
    for (const [thing, rim] of rims) {
      const goal = (strengths.get(thing) ?? 0) * (0.85 + Math.sin(time * 5) * 0.15);
      rim.alpha += (goal - rim.alpha) * Math.min(1, dt * FADE_RATE);
      const isGone = !isPerson(thing) && !world.props.has(thing.id);
      if (isGone || (!strengths.has(thing) && rim.alpha < 0.03)) {
        rim.destroy();
        rims.delete(thing);
        continue;
      }
      const { x, y, stretch } = isPerson(thing) ? poseOfPerson(thing, figureOf(thing)) : scenery.poseOf(thing);
      rim.position.set(x, y);
      rim.scale.x = rim.scale.y * stretch;
    }
  };
}

function poseOfPerson({ x, y }, figure) {
  return { x, y, stretch: figure ? -figure.side() : 1 };
}

function createRim(stage, thing) {
  const parts = isPerson(thing) ? partsOf(thing) : [{ name: thing.kind, x: 0, y: 0, height: heightOf(thing) }];
  const { texture, unit, anchorY } = rimTexture(parts);
  const rim = new Sprite({ texture, alpha: 0 });
  rim.anchor.set(0.5, anchorY);
  rim.scale.set(1 / unit);
  stage.effects.addChildAt(rim, 0);
  return rim;
}
