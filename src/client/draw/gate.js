import { Container } from 'pixi.js';
import { gateShown } from '../../shared/gate.js';
import { addLight, glyphSprite } from './stage.js';

const HEIGHT = 3.8;
const NARROW = 0.68;
const SPIN = 1.6;
const LIGHT = Object.freeze({ radius: 9, tint: 0x9fc4ff });
const PALE = 0xf4f8ff;
const MIDDLE = 1.8;
const DRAWN_IN = Object.freeze({ perSecond: 14, from: 3.2 });
const TRAIL = Object.freeze({ perSecond: 7, spread: 5, from: 5, pace: 2.6 });

// The gate draws loose letters in, also from around a hero too far away to see it, and so shows the way.
export function createGate(stage, world, player, effects) {
  const view = new Container();
  const heart = glyphSprite('disc', HEIGHT * 0.92, { anchorY: 0.5, tint: PALE, alpha: 0.9 });
  const swirls = [0.8, 0.45].map((alpha) => glyphSprite('gate', HEIGHT, { anchorY: 0.5, alpha }));
  view.addChild(heart, ...swirls);
  swirls[1].scale.x *= -1;
  swirls[1].scale.set(swirls[1].scale.x * 0.7, swirls[1].scale.y * 0.7);
  const light = addLight(stage, 0, 0, LIGHT.radius, LIGHT.tint);
  stage.objects.addChild(view);
  let ring = 0;
  let trail = 0;
  return (time, dt) => {
    const gate = gateShown(world);
    for (const part of [view, light]) part.renderable = gate !== null;
    if (!gate) return;
    const { x, y, size } = gate;
    const middle = y - MIDDLE * size;
    view.position.set(x, middle);
    view.zIndex = y - 0.5;
    view.scale.set(size * NARROW, size);
    swirls[0].rotation = -time * SPIN;
    swirls[1].rotation = time * SPIN * 1.4;
    light.position.set(x, middle);
    light.alpha = size * (0.9 + Math.sin(time * 7) * 0.1);
    for (ring += dt * DRAWN_IN.perSecond; ring >= 1; ring -= 1) {
      const angle = Math.random() * Math.PI * 2;
      const from = DRAWN_IN.from * size;
      effects.driftOff(x + Math.cos(angle) * from, middle + Math.sin(angle) * from, angle + Math.PI);
    }
    const { hero } = player;
    if (Math.hypot(hero.x - x, hero.y - y) < TRAIL.from) return;
    for (trail += dt * TRAIL.perSecond; trail >= 1; trail -= 1) {
      const from = { x: hero.x + (Math.random() - 0.5) * TRAIL.spread, y: hero.y + (Math.random() - 0.5) * TRAIL.spread };
      effects.driftOff(from.x, from.y, Math.atan2(y - from.y, x - from.x), TRAIL.pace);
    }
  };
}
