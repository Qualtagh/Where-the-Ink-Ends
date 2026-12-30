import { isStanding, throwItem } from './combat.js';
import { isConsumable, isFood, ITEMS, take } from './items.js';
import { mend } from './wounds.js';

const POINTED_REACH = 1;
const BODY_LIFT = 0.5;

export function assign(world, index, item) {
  if (item !== null && world.quick.includes(item)) world.quick[world.quick.indexOf(item)] = null;
  world.quick[index] = item;
}

export function apply(world, { item, slot }) {
  if (!world.bag[item] || !isConsumable(item) || ITEMS[item].built) return;
  if (isFood(item)) feed(world, item, slot === undefined ? patientFor(world, item) : world.party[slot]);
  else if (isStanding(world.hero)) {
    take(world.bag, item);
    throwItem(world, world.hero, item, { x: world.steering.aimX, y: world.steering.aimY });
  }
}

function feed(world, item, patient) {
  if (ITEMS[item].shared) {
    const hungry = world.party.filter((member) => needs(member, item));
    if (hungry.length > 0 && take(world.bag, item)) for (const member of hungry) mend(world, member, ITEMS[item].heals);
    return;
  }
  if (!patient || !needs(patient, item) || !take(world.bag, item)) return;
  mend(world, patient, ITEMS[item].heals);
}

function needs(member, item) {
  return member.health < member.maxHealth && (isStanding(member) || ITEMS[item].revives === true);
}

function patientFor(world, item) {
  const { party, hero, steering } = world;
  const patients = party.filter((member) => needs(member, item));
  const pointed = patients.find((member) => Math.hypot(member.x - steering.aimX, member.y - BODY_LIFT - steering.aimY) < POINTED_REACH);
  const fallen = patients.find((member) => !isStanding(member));
  if (pointed || fallen) return pointed ?? fallen;
  if (patients.includes(hero)) return hero;
  return patients.sort((a, b) => a.health / a.maxHealth - b.health / b.maxHealth)[0] ?? null;
}
