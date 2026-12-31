import { isStanding } from './combat.js';
import { EVENT, ORDER } from './commands.js';
import { ARRIVAL, FLIGHT, GATE, isFleeing, isGateOpen, isSettled } from './gate.js';
import { GRUDGE } from './goodwill.js';
import { pushOutOfSolids } from './grid.js';
import { calmFoes } from './horde.js';
import { BODY_RADIUS, FOE_ORDER, FOE_PAUSE, FOES, isAnimal } from './kinds.js';
import { openSpotNear } from './map.js';
import { faceAhead, stand, travel } from './motion.js';
import { turnSky } from './night.js';
import { hash } from './noise.js';
import { settle } from './places.js';
import { createRefugePlace, REFUGE_SPOTS } from './refuge.js';
import { roadX } from './road.js';
import { edgeAt, loseLand } from './tide.js';
import { standDown } from './watch.js';

const ASKING_SECONDS = 30;
const SECOND_RING_AFTER = 0.6;
const HORDE = Object.freeze({ first: 1.5, growth: 0.06, fastest: 6, most: 110, away: 26, spread: 18, bullEvery: 45, southEvery: 3, southY: 55 });
const FOLK_SPEED = 3.8;
// As large as the gate is drawn, so that walking into any part of it counts.
const THROUGH = Object.freeze({ halfWidth: 1.2, above: 3, below: 0.8 });
const GATHER = 2.6;
const HURT_SHARE = 0.5;
const ROYALS = Object.freeze({ mage: { x: GATE.x - 1.9, y: GATE.y + 0.6 }, knight: { x: GATE.x + 2, y: GATE.y + 1 }, gatekeeper: { x: GATE.x + 1.8, y: GATE.y - 1.2 } });

// One touch warns and the next one means it, because there is no way back.
export function ringBell(world, bell) {
  if (world.flight) return;
  const since = world.time - (bell.askedAt ?? -Infinity);
  if (since < SECOND_RING_AFTER) return;
  const isAsking = since > ASKING_SECONDS;
  world.events.push({ type: EVENT.BELL_RUNG, bell, isAsking });
  if (isAsking) {
    bell.askedAt = world.time;
    say(world, speakerOf(world), world.strangers.length > 0 ? 'It hums under my hand. Should I touch it again while someone is still out there?' : 'It hums under my hand. Do I really want to touch it again?');
    return;
  }
  world.flight = { time: 0, due: 0, isOver: false };
  for (const foe of world.foes) if (FOES[foe.kind].people) flee(foe);
  say(world, speakerOf(world), 'Everyone must have heard that.');
}

export function advanceFlight(world, dt) {
  if (!isFleeing(world)) return;
  const { flight } = world;
  const before = flight.time;
  flight.time += dt;
  const comes = (moment) => before < moment && flight.time >= moment;
  if (comes(FLIGHT.surge)) say(world, speakerOf(world), 'Something is coming! I must run west, to the village!');
  if (comes(FLIGHT.opens)) {
    placeFolk(world, ROYALS);
    say(world, neighbour(world, 'mage'), 'Through the gate, all of you! I can\'t hold it for long!');
  }
  if (comes(FLIGHT.warns)) say(world, neighbour(world, 'mage'), 'It\'s closing! Leave them and come!');
  if (comes(FLIGHT.closes)) for (const person of world.folk) person.away = true;
  if (flight.time >= FLIGHT.surge) sendHorde(world, dt);
  for (const person of world.folk) if (!person.away && !ROYALS[person.kind]) person.away = runToGate(world, person, dt);
  for (const foe of world.foes) if (foe.flees && !foe.blanked) foe.blanked = runToGate(world, foe, dt);
  const isThrough = isGateOpen(world) && isStanding(world.hero) && isInGate(world.hero);
  if (isThrough || flight.time >= FLIGHT.rescue) arrive(world, !isThrough);
}

// The king's people bring out everyone who fell or stayed behind.
export function arrive(world, isRescued) {
  const anyoneFell = world.party.some((member) => !isStanding(member));
  const place = isRescued ? REFUGE_SPOTS.infirmary : ARRIVAL;
  Object.assign(world.flight, { isOver: true, arrivedAt: world.time });
  world.party.forEach((member) => { if (isRescued || !isStanding(member)) carryOut(member); });
  Object.assign(world, { shots: [], coveted: null, sinceDefeat: 0, heroDown: 0, sneaking: false, flowAge: Infinity, campFound: true });
  loseLand(world);
  calmFoes(world);
  moveIn(world);
  world.party.forEach((member, slot) => {
    const spot = openSpotNear(world.map.grid, place.x + (slot - 2) * 1.1, place.y + 1.2 + (slot % 2) * 0.9);
    Object.assign(member, spot, { vx: 0, vy: 0, order: { type: ORDER.FOLLOW } });
  });
  if (world.night) turnSky(world);
  world.events.push({ type: EVENT.FLED });
  if (isRescued) say(world, neighbour(world, 'knight'), 'They told us someone had stayed behind. We went back for you.');
  else if (anyoneFell) say(world, neighbour(world, 'mage'), 'We carried your friends out. They\'re hurt, but they\'ll live.');
  else say(world, neighbour(world, 'mage'), 'That was close. You\'re safe here.');
}

// What was taken is forgotten after such a night. A death is not: the guards of the storehouse go elsewhere, and the grudge stays.
function settleScores(world) {
  if (world.grudge === GRUDGE.WRONG) world.grudge = null;
  if (world.grudge === GRUDGE.DEATH) world.foes = world.foes.filter(({ flees }) => !flees);
}

function moveIn(world) {
  settleScores(world);
  const known = world.props.size === 0 ? 0 : Math.max(...world.props.keys());
  settle(world, createRefugePlace());
  for (const prop of world.props.values()) if (prop.id > known) world.events.push({ type: EVENT.PROP_ADDED, prop });
  placeFolk(world, REFUGE_SPOTS.folk);
  for (const person of world.folk) person.told = 0;
  const wardens = world.foes.filter(({ flees }) => flees);
  wardens.forEach((warden, i) => {
    const route = REFUGE_SPOTS.wardens[i % REFUGE_SPOTS.wardens.length];
    const [[x, y]] = route;
    Object.assign(warden, { x, y, vx: 0, vy: 0, blanked: false, flees: false, post: { ...warden.post, route, leg: 0, looked: 0 } });
  });
}

function placeFolk(world, spots) {
  for (const person of world.folk) if (spots[person.kind]) Object.assign(person, spots[person.kind], { away: false, vx: 0, vy: 0 });
}

function carryOut(member) {
  const wounds = member.maxHealth * HURT_SHARE;
  Object.assign(member, { wounds, health: member.maxHealth - wounds, revival: 0 });
}

function flee(foe) {
  standDown(foe);
  foe.flees = true;
}

function runToGate(world, person, dt) {
  person.speed ??= FOLK_SPEED;
  person.gait = 1;
  const away = distanceTo(person, GATE);
  if (isGateOpen(world) && isInGate(person)) return true;
  if (!isGateOpen(world) && away < GATHER) stand(world, person, dt);
  else {
    travel(world, person, GATE, dt);
    faceAhead(person);
  }
  pushOutOfSolids(world.map.grid, person, BODY_RADIUS);
  return false;
}

function sendHorde(world, dt) {
  const { flight } = world;
  flight.due += Math.min(HORDE.fastest, HORDE.first + flight.time * HORDE.growth) * dt;
  let raging = world.foes.filter(({ storms }) => storms).length;
  for (; flight.due >= 1; flight.due -= 1) {
    if (raging >= HORDE.most) continue;
    raging += 1;
    const { nextId: id } = world;
    const kind = id % HORDE.bullEvery === 0 ? 'bull' : FOE_ORDER[id % FOE_ORDER.length];
    world.foes.push({
      ...FOES[kind], ...hordeSpot(world, id), kind, id, storms: true, maxHealth: FOES[kind].health, interest: FOES[kind].patience,
      vx: 0, vy: 0, aim: Math.PI, cooldown: FOE_PAUSE, swing: 0, hurt: 0,
    });
    world.nextId += 1;
  }
}

function hordeSpot(world, id) {
  const { camp, grid } = world.map;
  if (id % HORDE.southEvery === 0) return openSpotNear(grid, roadX(HORDE.southY) + (hash(id, 2) - 0.5) * 6, HORDE.southY);
  const y = camp.y + (hash(id, 4) - 0.5) * HORDE.spread;
  return openSpotNear(grid, Math.min(edgeAt(world.tide, y) - 1, camp.x + HORDE.away), y);
}

function neighbour(world, kind) {
  return world.folk.find((person) => person.kind === kind && !person.away);
}

function speakerOf({ hero, party }) {
  return [hero, ...party].find((member) => isStanding(member) && !isAnimal(member.kind));
}

function say(world, source, line) {
  if (source) world.events.push({ type: EVENT.SPOKE, source, line });
}

function isInGate({ x, y }) {
  return Math.abs(x - GATE.x) < THROUGH.halfWidth && y > GATE.y - THROUGH.above && y < GATE.y + THROUGH.below;
}

function distanceTo({ x, y }, spot) {
  return Math.hypot(spot.x - x, spot.y - y);
}

export function isReadyToLeave(world) {
  return !world.flight && world.strangers.length === 0 && [...world.props.values()].some(({ kind }) => kind === 'bell');
}

export function homeOf(world) {
  return isSettled(world) ? REFUGE_SPOTS.camp : world.map.camp;
}
