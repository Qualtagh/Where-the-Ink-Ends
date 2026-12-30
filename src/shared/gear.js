import { isGear, ITEMS, PLACE, put, take, WEAPONS } from './items.js';

export function arm(member, weapon) {
  const { reach, pause, damage } = WEAPONS[weapon];
  Object.assign(member, { weapon, reach, pause, damage });
}

export function wearGear(member, gear) {
  member.gear = gear;
  const total = (quality) => Object.values(gear).reduce((sum, item) => sum + (ITEMS[item][quality] ?? 0), 0);
  Object.assign(member, { armour: total('armour'), might: total('might'), haste: total('haste'), mends: total('mends') });
}

export function equip(world, member, item) {
  const { place } = ITEMS[item];
  if (!isGear(item) || !member.places.includes(place) || !take(world.bag, item)) return;
  if (place === PLACE.HAND) {
    put(world.bag, member.weapon);
    arm(member, item);
    return;
  }
  if (member.gear[place]) put(world.bag, member.gear[place]);
  wearGear(member, { ...member.gear, [place]: item });
}

export function unequip(world, member, place) {
  const { [place]: removed, ...rest } = member.gear;
  if (!removed) return;
  put(world.bag, removed);
  wearGear(member, rest);
}
