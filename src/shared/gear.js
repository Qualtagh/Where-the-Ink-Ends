import { isGear, isWeapon, ITEMS, PLACE, put, take, WEAPONS } from './items.js';

export function arm(member, weapon) {
  const { reach, pause, damage } = WEAPONS[weapon];
  Object.assign(member, { weapon, reach, pause, damage });
}

export function wearGear(member, gear) {
  Object.assign(member, { gear, ...qualitiesOf(member, gear) });
}

export function canWear(member, item) {
  return member.places.includes(ITEMS[item].place);
}

export function outfitWith({ weapon, gear }, item) {
  const { place } = ITEMS[item];
  return place === PLACE.HAND ? { weapon: item, gear } : { weapon, gear: { ...gear, [place]: item } };
}

export function statsOf(member, { weapon, gear } = member) {
  const { armour, might, haste, quick } = qualitiesOf(member, gear);
  const { damage, pause } = WEAPONS[weapon];
  const harmPerSecond = damage / pause;
  const { might: ownMight = 0 } = member.training ?? {};
  return {
    attack: { own: harmPerSecond * (1 + ownMight) * (1 + quick), total: harmPerSecond * (1 + might) * (1 + quick) },
    defence: { own: 0, total: armour },
    speed: { own: member.speed, total: member.speed * (1 + haste) },
  };
}

export function equip(world, member, item) {
  if (!isGear(item) || !canWear(member, item) || !take(world.bag, item)) return;
  const { place } = ITEMS[item];
  const replaced = place === PLACE.HAND ? member.weapon : member.gear[place];
  if (ITEMS[replaced]) put(world.bag, replaced);
  const { weapon, gear } = outfitWith(member, item);
  arm(member, weapon);
  wearGear(member, gear);
}

export function unequip(world, member, place) {
  const { [place]: removed, ...rest } = member.gear;
  if (!removed) return;
  put(world.bag, removed);
  wearGear(member, rest);
}

function qualitiesOf({ training = {} }, gear) {
  const total = (quality) => Object.values(gear).reduce((sum, item) => sum + (ITEMS[item][quality] ?? 0), training[quality] ?? 0);
  return { armour: total('armour'), might: total('might'), haste: total('haste'), mends: total('mends'), hush: total('hush'), quick: total('quick') };
}

export function handToUnarmed(world, item) {
  const unarmed = world.party.find((member) => canWear(member, item) && !isWeapon(member.weapon));
  if (unarmed) equip(world, unarmed, item);
}
