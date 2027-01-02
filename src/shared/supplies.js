import { isStanding, throwItem } from './combat.js';
import { canEat, isConsumable, isFood, ITEMS, take } from './items.js';
import { mend } from './wounds.js';

const POINTED_REACH = 1;
const BODY_LIFT = 0.5;

export function assign({ quick }, index, item) {
  if (item !== null && quick.includes(item)) quick[quick.indexOf(item)] = null;
  quick[index] = item;
}

export function apply(world, player, { item, slot }) {
  const { bag, hero, party, steering } = player;
  if (!bag[item] || !isConsumable(item) || ITEMS[item].built) return;
  if (isFood(item)) feed(world, player, item, slot !== undefined && canEat(party[slot], item) ? party[slot] : patientFor(player, item));
  else if (isStanding(hero)) {
    take(bag, item);
    throwItem(world, hero, item, { x: steering.aimX, y: steering.aimY });
  }
}

function feed(world, { bag, party }, item, patient) {
  if (ITEMS[item].shared) {
    const hungry = party.filter((member) => needs(member, item));
    if (hungry.length > 0 && take(bag, item)) for (const member of hungry) mend(world, member, ITEMS[item].heals);
    return;
  }
  if (!patient || !needs(patient, item) || !take(bag, item)) return;
  mend(world, patient, ITEMS[item].heals);
}

function needs(member, item) {
  return canEat(member, item) && member.health < member.maxHealth && (isStanding(member) || ITEMS[item].revives === true);
}

function patientFor({ party, hero, steering }, item) {
  const patients = party.filter((member) => needs(member, item));
  const pointed = patients.find((member) => Math.hypot(member.x - steering.aimX, member.y - BODY_LIFT - steering.aimY) < POINTED_REACH);
  const fallen = patients.find((member) => !isStanding(member));
  if (pointed || fallen) return pointed ?? fallen;
  if (patients.includes(hero)) return hero;
  return patients.sort((a, b) => a.health / a.maxHealth - b.health / b.maxHealth)[0] ?? null;
}
