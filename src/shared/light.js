import { isStanding } from './combat.js';
import { forEachNear } from './crowd.js';
import { firesOf } from './gate.js';
import { ITEMS } from './items.js';
import { PROP_KINDS } from './props.js';

const BURNING_LIGHT = 4;
const BRIGHTEST = Math.max(BURNING_LIGHT, ...Object.values(PROP_KINDS).map(({ light = 0 }) => light));

export function carriedLight({ gear = {} }) {
  return ITEMS[gear.offhand]?.light ?? 0;
}

export function lightsAround(world, { x, y }, within = 0) {
  const lights = [...firesOf(world)];
  for (const member of world.party) {
    const light = isStanding(member) ? carriedLight(member) : 0;
    if (light > 0) lights.push({ x: member.x, y: member.y, light });
  }
  forEachNear(world.propCrowd, x, y, within + BRIGHTEST, (prop) => {
    const light = prop.burning ? BURNING_LIGHT : prop.lit && !prop.unseen && !prop.blanked ? PROP_KINDS[prop.kind].light : undefined;
    if (light) lights.push({ x: prop.x, y: prop.y, light });
  });
  return lights;
}

// No foe bears the light of the campfire or of the gate.
export function isInFirelight(world, spot) {
  return isLitBy(firesOf(world), spot);
}

export function isLitBy(lights, { x, y }) {
  return lights.some((source) => Math.hypot(source.x - x, source.y - y) < source.light);
}
