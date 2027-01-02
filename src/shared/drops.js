import { EVENT } from './commands.js';
import { wearFound } from './gear.js';
import { canEat, isConsumable, isFood, isGear, put } from './items.js';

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

export function collect(world, player, item, count, x, y) {
  put(player.bag, item, count);
  offerQuickSlot(player, item);
  if (isGear(item)) wearFound(player, item);
  world.events.push({ type: EVENT.PICKED, item, x, y });
}

function offerQuickSlot({ quick, offered, party }, item) {
  if (!isConsumable(item) || offered.has(item)) return;
  if (isFood(item) && !party.some((member) => canEat(member, item))) return;
  offered.add(item);
  const free = quick.indexOf(null);
  if (free !== -1 && !quick.includes(item)) quick[free] = item;
}

export function gatherDrops(world, standing, dt) {
  world.drops = world.drops.filter((drop) => {
    drop.age += dt;
    if (drop.age < REST_SECONDS) return true;
    for (const member of standing) {
      const distance = Math.hypot(member.x - drop.x, member.y - drop.y);
      if (distance < PICK_REACH) {
        collect(world, member.player, drop.item, drop.count, drop.x, drop.y);
        return false;
      }
      if (member !== member.player.hero || distance > PULL_REACH) continue;
      drop.x += ((member.x - drop.x) / distance) * PULL_SPEED * dt;
      drop.y += ((member.y - drop.y) / distance) * PULL_SPEED * dt;
    }
    return true;
  });
}
