import { BARE_HANDS, isGear, isWeapon, ITEMS, PLACE, put, take, WEAPONS } from './items.js';

export function arm(member, weapon) {
  const { reach, pause, damage } = WEAPONS[weapon];
  Object.assign(member, { weapon, reach, pause, damage });
}

export function wearGear(member, gear) {
  Object.assign(member, { gear, ...qualitiesOf(member, gear) });
}

export function hasShield({ gear }) {
  return ITEMS[gear.offhand]?.guards === true;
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
  member.keptBare = placesKeptBare(member).filter((bare) => bare !== place);
  wearGear(member, gear);
}

export function outfitWithout({ weapon, gear }, item) {
  return {
    weapon: weapon === item ? BARE_HANDS : weapon,
    gear: Object.fromEntries(Object.entries(gear).filter(([, worn]) => worn !== item)),
  };
}

export function unequip(world, member, place) {
  if (place === PLACE.HAND) {
    putWeaponAway(world, member);
    return;
  }
  const { [place]: removed, ...rest } = member.gear;
  if (!removed) return;
  put(world.bag, removed);
  wearGear(member, rest);
  keepBare(member, place);
}

// What was worn is given away, and something from the bag takes its place.
export function undress(world, member, item) {
  const { weapon, gear } = outfitWithout(member, item);
  arm(member, weapon);
  wearGear(member, gear);
  const spare = Object.keys(world.bag).find((other) => ITEMS[other].place === ITEMS[item].place && canWear(member, other) && hasUseFor(member, other));
  if (spare) equip(world, member, spare);
}

function putWeaponAway(world, member) {
  if (!ITEMS[member.weapon]) return;
  put(world.bag, member.weapon);
  arm(member, BARE_HANDS);
  keepBare(member, PLACE.HAND);
}

function placesKeptBare({ keptBare = [] }) {
  return keptBare;
}

function keepBare(member, place) {
  member.keptBare = [...placesKeptBare(member), place];
}

function qualitiesOf({ training = {} }, gear) {
  const total = (quality) => Object.values(gear).reduce((sum, item) => sum + (ITEMS[item][quality] ?? 0), training[quality] ?? 0);
  return { armour: total('armour'), might: total('might'), haste: total('haste'), mends: total('mends'), hush: total('hush'), quick: total('quick') };
}

export function wearFound(world, item) {
  const { hero, party } = world;
  const wearer = [hero, ...party.filter((member) => member !== hero)].find((member) => canWear(member, item) && hasUseFor(member, item));
  if (wearer) equip(world, wearer, item);
}

function hasUseFor(member, item) {
  const { place } = ITEMS[item];
  if (placesKeptBare(member).includes(place)) return false;
  if (place === PLACE.HAND) return !isWeapon(member.weapon);
  const worn = member.gear[place];
  return !worn || isPlainlyBetter(item, worn);
}

function isPlainlyBetter(item, worn) {
  const [found, old] = [item, worn].map(gearQualities);
  const exceeds = (one, other) => Object.keys(one).some((quality) => one[quality] > (other[quality] ?? 0));
  return exceeds(found, old) && !exceeds(old, found);
}

// Light is no protection, so a lantern gives way to a shield and never takes its place.
function gearQualities(item) {
  const { label, place, light, ...qualities } = ITEMS[item];
  return qualities;
}
