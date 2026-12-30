import { EVENT } from './commands.js';
import { handToUnarmed } from './gear.js';
import { isConsumable, isWeapon, put } from './items.js';

const PICK_REACH = 1.2;
const PULL_REACH = 3.2;
const PULL_SPEED = 7;
const REST_SECONDS = 0.45;

export function scatter(world, x, y, items = {}) {
  const pieces = Object.entries(items);
  pieces.forEach(([item, count], i) => {
    const angle = world.nextId * 2.4 + i;
    const distance = pieces.length > 1 ? 0.7 : 0.25;
    world.drops.push({ id: world.nextId, item, count, x: x + Math.cos(angle) * distance, y: y + Math.sin(angle) * distance * 0.7, age: 0 });
    world.nextId += 1;
  });
}

export function collect(world, item, count, x, y) {
  put(world.bag, item, count);
  offerQuickSlot(world, item);
  if (isWeapon(item)) handToUnarmed(world, item);
  world.events.push({ type: EVENT.PICKED, item, x, y });
}

function offerQuickSlot(world, item) {
  if (!isConsumable(item) || world.offered.has(item)) return;
  world.offered.add(item);
  const free = world.quick.indexOf(null);
  if (free !== -1 && !world.quick.includes(item)) world.quick[free] = item;
}

export function gatherDrops(world, standing, dt) {
  world.drops = world.drops.filter((drop) => {
    drop.age += dt;
    if (drop.age < REST_SECONDS) return true;
    for (const member of standing) {
      const distance = Math.hypot(member.x - drop.x, member.y - drop.y);
      if (distance < PICK_REACH) {
        collect(world, drop.item, drop.count, drop.x, drop.y);
        return false;
      }
      if (member !== world.hero || distance > PULL_REACH) continue;
      drop.x += ((member.x - drop.x) / distance) * PULL_SPEED * dt;
      drop.y += ((member.y - drop.y) / distance) * PULL_SPEED * dt;
    }
    return true;
  });
}
