import { isStanding, sees } from './combat.js';
import { nearestOf } from './crowd.js';
import { FLIGHT, GATE, isGateOpen } from './gate.js';
import { pushOutOfSolids } from './grid.js';
import { BODY_RADIUS } from './kinds.js';
import { WEAPONS } from './items.js';
import { faceAhead, stand, travel, walkAroundCorners } from './motion.js';
import { QUEST } from './quests.js';
import { say } from './speech.js';
import { TEXT } from './texts.js';
import { fightBeast, isBeast, strikeInPassing } from './wardens.js';

const FOLK_SPEED = 3.8;
const COW_SPEED = 2.9;
const HEARD_WITHIN = 9;
const ARRIVED = 0.5;
// As large as the gate is drawn, so that walking into any part of it counts.
const THROUGH = Object.freeze({ halfWidth: 1.2, above: 3, below: 0.8 });
const LEASH = Object.freeze({ takenWithin: 1.7, slack: 1.4, longest: 3 });
const PACKING = Object.freeze({ spots: [{ x: 21, y: 49.4 }, { x: 24.2, y: 47.8 }], seconds: 2.5 });
const LOOKOUT = Object.freeze({ x: 27.6, y: 37.8 });
// The guards bar the road between the two turrets before the camp.
const STAND = Object.freeze({ spots: [{ x: 32, y: 28.8 }, { x: 32.6, y: 30.6 }, { x: 32, y: 32.4 }], fightsWithin: 7 });
const ROYALS = Object.freeze({
  mage: { x: GATE.x - 1.9, y: GATE.y + 0.6 },
  knight: { x: GATE.x + 2, y: GATE.y + 1, weapon: 'sword' },
  gatekeeper: { x: GATE.x + 1.8, y: GATE.y - 1.2, weapon: 'trident' },
});
const SALLY = Object.freeze({ speed: 4.8, sight: 24, aroundGate: 12, evacueeWithin: 22, aroundEvacuee: 4, backBeforeClosing: 5 });

export function beginEvacuation(world) {
  for (const person of [...world.folk, ...wardensOf(world)]) person.flees = true;
}

export function bringRoyals(world) {
  for (const person of world.folk) {
    const post = ROYALS[person.kind];
    if (!post) continue;
    const { x, y, weapon } = post;
    Object.assign(person, { x, y, away: false, vx: 0, vy: 0, aim: 0, cried: !weapon });
  }
}

export function evacuate(world, dt) {
  const { time } = world.flight;
  if (time < FLIGHT.surge) return;
  const present = [...world.folk.filter(({ away }) => !away), ...wardensOf(world).filter((warden) => warden.flees && !warden.blanked && isStanding(warden))];
  for (const person of present) cry(world, person);
  const royals = present.filter(({ kind }) => ROYALS[kind]);
  const villagers = present.filter(({ kind, post }) => !ROYALS[kind] && !post);
  const wardens = present.filter(({ post }) => post);
  const evacuees = [...world.party.filter(isStanding), ...villagers, ...wardens];
  for (const person of villagers) person.away = advance(world, person, dt);
  wardens.forEach((warden, i) => { warden.blanked = holdOrLeave(world, warden, i, villagers.some(({ away }) => !away), dt); });
  const taken = new Set();
  for (const royal of royals) defend(world, royal, evacuees, taken, dt);
  for (const person of present) pushOutOfSolids(world.map.grid, person, BODY_RADIUS);
}

export function endEvacuation(world) {
  for (const person of [...world.folk, ...wardensOf(world)]) {
    delete person.flees;
    delete person.led;
    delete person.cried;
  }
}

export function isInGate({ x, y }) {
  return Math.abs(x - GATE.x) < THROUGH.halfWidth && y > GATE.y - THROUGH.above && y < GATE.y + THROUGH.below;
}

function wardensOf({ foes }) {
  return foes.filter(({ people }) => people);
}

// Everyone cries out once, when the hero is near enough to hear it: the villagers while nobody knows where to go,
// the soldiers once they are there. One guard speaks for all the guards.
function cry(world, person) {
  const line = cryOf(world, person);
  if (!line || person.cried || isGateOpen(world) !== Boolean(ROYALS[person.kind]) || world.players.every(({ hero }) => distanceBetween(hero, person) > HEARD_WITHIN)) return;
  for (const other of person.post ? wardensOf(world) : [person]) other.cried = true;
  say(world, person, line);
}

export function cryOf(world, { kind }) {
  return kind === 'sister' && world.quests.brother === QUEST.FAILED ? TEXT.flight.bereft : TEXT.flight.cries[kind];
}

function advance(world, person, dt) {
  person.speed = person.kind === 'cow' || isLeading(world, person) ? COW_SPEED : FOLK_SPEED;
  person.gait = 1;
  return (errands[person.kind] ?? leave)(world, person, dt);
}

const errands = {
  elder: tendCow,
  cow: followElder,
  trader(world, trader, dt) {
    if (isGateOpen(world)) return leave(world, trader, dt);
    return goAndStand(world, trader, PACKING.spots[Math.floor(world.flight.time / PACKING.seconds) % PACKING.spots.length], dt);
  },
  sister(world, sister, dt) {
    if (isGateOpen(world)) return leave(world, sister, dt);
    goAndStand(world, sister, LOOKOUT, dt);
    if (distanceBetween(sister, LOOKOUT) < ARRIVED) sister.aim = 0;
    return false;
  },
};

function cowOf(world) {
  return world.folk.find(({ kind }) => kind === 'cow');
}

function isLeading(world, { kind }) {
  return kind === 'elder' && cowOf(world)?.led === true;
}

// She goes for her cow first, whether or not the gate is open, and brings her home while there is nowhere else to go.
function tendCow(world, elder, dt) {
  const cow = cowOf(world);
  if (!cow.led) {
    if (distanceBetween(elder, cow) > LEASH.takenWithin || !sees(world, elder, cow)) return goTo(world, elder, cow, dt);
    cow.led = true;
    elder.cried = true;
    say(world, elder, TEXT.flight.led);
  }
  if (!cow.away && distanceBetween(elder, cow) > LEASH.longest) {
    stand(world, elder, dt);
    return false;
  }
  if (isGateOpen(world)) return leave(world, elder, dt);
  return goAndStand(world, elder, homeOf(world, elder), dt);
}

function followElder(world, cow, dt) {
  const elder = world.folk.find(({ kind }) => kind === 'elder');
  if (cow.led && elder.away) return leave(world, cow, dt);
  if (!cow.led || distanceBetween(cow, elder) < LEASH.slack) stand(world, cow, dt);
  else goTo(world, cow, elder, dt);
  return cow.led === true && isGateOpen(world) && isInGate(cow);
}

function homeOf({ map }, { kind }) {
  return map.folk.find((person) => person.kind === kind);
}

function leave(world, person, dt) {
  if (isInGate(person)) return isGateOpen(world);
  return goTo(world, person, GATE, dt);
}

// The guards hold the road until the last villager is out, and strike at whatever is near on their way to the gate.
function holdOrLeave(world, warden, index, areOthersLeft, dt) {
  warden.gait = 1;
  if (isGateOpen(world) && (!areOthersLeft || world.flight.time >= FLIGHT.warns)) {
    const isThrough = leave(world, warden, dt);
    strikeInPassing(world, warden);
    return isThrough;
  }
  const spot = STAND.spots[index % STAND.spots.length];
  const beast = nearestOf(world.foeCrowd, warden.x, warden.y, STAND.fightsWithin, (other) => isBeast(other) && distanceBetween(other, spot) < STAND.fightsWithin && sees(world, warden, other));
  if (beast) fightBeast(world, warden, beast, dt);
  else {
    goAndStand(world, warden, spot, dt);
    if (distanceBetween(warden, spot) < ARRIVED) warden.aim = 0;
  }
  return false;
}

// The king's soldiers go out of the light to meet whatever threatens the gate or those on their way to it.
function defend(world, royal, evacuees, taken, dt) {
  const post = ROYALS[royal.kind];
  if (!post.weapon) return;
  const { damage, reach, pause } = WEAPONS[post.weapon];
  Object.assign(royal, { damage, reach, pause, speed: SALLY.speed, gait: 1 });
  const isRecalled = world.flight.time > FLIGHT.closes - SALLY.backBeforeClosing;
  const threat = isRecalled ? null : threatTo(world, royal, evacuees, taken);
  if (threat) {
    taken.add(threat);
    fightBeast(world, royal, threat, dt);
    return;
  }
  goAndStand(world, royal, post, dt);
  strikeInPassing(world, royal);
}

function threatTo(world, royal, evacuees, taken) {
  const onTheirWay = evacuees.filter((person) => distanceBetween(person, GATE) < SALLY.evacueeWithin);
  const isThreat = (other) => isBeast(other) && (
    distanceBetween(other, GATE) < SALLY.aroundGate || onTheirWay.some((person) => distanceBetween(other, person) < SALLY.aroundEvacuee)
  );
  const nearest = (accept) => nearestOf(world.foeCrowd, royal.x, royal.y, SALLY.sight, accept);
  return nearest((other) => !taken.has(other) && isThreat(other)) ?? nearest(isThreat);
}

function goAndStand(world, person, spot, dt) {
  if (distanceBetween(person, spot) < ARRIVED) stand(world, person, dt);
  else goTo(world, person, spot, dt);
  return false;
}

function goTo(world, person, goal, dt) {
  if (distanceBetween(person, goal) < LEASH.longest && sees(world, person, goal)) walkAroundCorners(world, person, goal.x - person.x, goal.y - person.y, dt);
  else travel(world, person, goal, dt);
  faceAhead(person);
  return false;
}

function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
