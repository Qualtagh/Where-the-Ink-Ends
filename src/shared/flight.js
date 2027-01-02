import { isStanding } from './combat.js';
import { EVENT, ORDER } from './commands.js';
import { COTTAGE_DOORSTEP, createCottagePlace, isCottageWhole } from './cottage.js';
import { beginEvacuation, bringRoyals, endEvacuation, evacuate, isInGate } from './evacuation.js';
import { ARRIVAL, FLIGHT, isFleeing, isGateOpen, isSettled } from './gate.js';
import { GRUDGE } from './goodwill.js';
import { calmFoes } from './horde.js';
import { FOE_ORDER, FOE_PAUSE, FOES } from './kinds.js';
import { openSpotNear } from './map.js';
import { turnSky } from './night.js';
import { hash } from './noise.js';
import { settle, settleLater } from './places.js';
import { LONG_AGO, standBeside } from './players.js';
import { createRefugePlace } from './refuge.js';
import { CAMP_PLACE, CAMP_SPOTS } from './refugee-camp.js';
import { say, speakerOf } from './speech.js';
import { TEXT } from './texts.js';
import { roadX } from './road.js';
import { edgeAt, loseLand } from './tide.js';
import { standDown } from './watch.js';

const ASKING_SECONDS = 30;
// The words would hide the eye, so they wait until it has been seen to turn, and the next touch waits for them.
const WORDS_AFTER = 1.4;
const SECOND_TOUCH_AFTER = 1.8;
const HORDE = Object.freeze({ first: 1.5, growth: 0.06, fastest: 6, most: 110, away: 26, spread: 18, bullEvery: 45, southEvery: 3, southY: 55 });
const HURT_SHARE = 0.5;

// One touch warns and the next one means it, because there is no way back.
export function touchEye(world, player, eye) {
  if (world.flight) return;
  const since = world.time - (player.eyeAskedAt ?? -Infinity);
  if (since < SECOND_TOUCH_AFTER) return;
  const isAsking = since > ASKING_SECONDS;
  world.events.push({ type: EVENT.EYE_TOUCHED, eye, by: player.hero, isAsking });
  if (isAsking) {
    player.eyeAskedAt = world.time;
    return;
  }
  world.flight = { time: 0, due: 0, isOver: false };
  for (const foe of world.foes) if (FOES[foe.kind].people) standDown(foe);
  beginEvacuation(world);
}

function answerGaze(world, dt) {
  for (const player of world.players) {
    const since = world.time - (player.eyeAskedAt ?? -Infinity);
    if (since < WORDS_AFTER || since - dt >= WORDS_AFTER) continue;
    say(world, speakerOf(player), world.strangers.length > 0 ? TEXT.flight.seenWithOthersLost : TEXT.flight.seen);
  }
}

export function advanceFlight(world, dt) {
  if (!world.flight) answerGaze(world, dt);
  if (!isFleeing(world)) return;
  const { flight } = world;
  const before = flight.time;
  flight.time += dt;
  const comes = (moment) => before < moment && flight.time >= moment;
  if (comes(FLIGHT.surge)) for (const player of world.players) say(world, speakerOf(player), TEXT.flight.surge);
  if (comes(FLIGHT.opens)) {
    bringRoyals(world);
    say(world, neighbour(world, 'mage'), TEXT.flight.open);
  }
  if (comes(FLIGHT.warns)) say(world, neighbour(world, 'mage'), TEXT.flight.closing);
  if (comes(FLIGHT.closes)) for (const person of world.folk) person.away = true;
  if (flight.time >= FLIGHT.surge) sendHorde(world, dt);
  evacuate(world, dt);
  const isThrough = isGateOpen(world) && world.players.some(({ hero }) => isStanding(hero) && isInGate(hero));
  if (isThrough || flight.time >= FLIGHT.rescue) arrive(world, !isThrough);
}

// The king's people bring out everyone who fell or stayed behind.
export function arrive(world, isRescued) {
  const anyoneFell = world.party.some((member) => !isStanding(member));
  const place = isRescued ? CAMP_SPOTS.infirmary : ARRIVAL;
  Object.assign(world.flight, { isOver: true, arrivedAt: world.time });
  world.party.forEach((member) => { if (isRescued || !isStanding(member)) carryOut(member); });
  Object.assign(world, { shots: [], flowAge: Infinity, campFound: true });
  for (const player of world.players) Object.assign(player, { coveted: null, sinceDefeat: 0, heroDown: 0, sneaking: false });
  // Nobody comes back to the place they left in the village.
  for (const player of world.slots) if (player.leftAt !== null) player.leftAt = LONG_AGO;
  loseLand(world);
  calmFoes(world);
  moveIn(world);
  world.party.forEach((member) => {
    Object.assign(member, standBeside(world, member, { x: place.x, y: place.y + 1.2 }, 1.1), { vx: 0, vy: 0, order: { type: ORDER.FOLLOW } });
  });
  if (world.night) turnSky(world);
  world.events.push({ type: EVENT.FLED });
  if (isRescued) say(world, neighbour(world, 'knight'), TEXT.flight.fetched);
  else if (anyoneFell) say(world, neighbour(world, 'mage'), TEXT.flight.carried);
  else say(world, neighbour(world, 'mage'), TEXT.flight.safe);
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
  settle(world, CAMP_PLACE);
  settleLater(world, createCottagePlace(), CAMP_SPOTS.infirmary);
  for (const prop of world.props.values()) if (prop.id > known) world.events.push({ type: EVENT.PROP_ADDED, prop });
  placeFolk(world);
  const wardens = world.foes.filter(({ flees }) => flees);
  wardens.forEach((warden, i) => {
    const route = CAMP_SPOTS.wardens[i % CAMP_SPOTS.wardens.length];
    const [[x, y]] = route;
    Object.assign(warden, { x, y, vx: 0, vy: 0, blanked: false, post: { ...warden.post, route, leg: 0, looked: 0 } });
  });
  endEvacuation(world);
}

// A world whose flight was over before there was a camp has a village on its ground, and one from before the cottage has only trees on its.
export function completeRefuge(world) {
  if (!isSettled(world)) return;
  const missing = [CAMP_PLACE, createCottagePlace()].filter(({ name }) => !world.places.includes(name));
  for (const place of missing) settleLater(world, place, CAMP_SPOTS.infirmary);
  if (missing.includes(CAMP_PLACE)) placeFolk(world);
}

function placeFolk(world) {
  for (const person of world.folk) Object.assign(person, CAMP_SPOTS.folk[person.kind], { away: false, told: 0, vx: 0, vy: 0 });
}

function carryOut(member) {
  const wounds = member.maxHealth * HURT_SHARE;
  Object.assign(member, { wounds, health: member.maxHealth - wounds, revival: 0 });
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

export function isReadyToLeave(world) {
  return !world.flight && world.strangers.length === 0 && [...world.props.values()].some(({ kind }) => kind === 'glassEye');
}

export function homeOf(world) {
  if (!isSettled(world)) return world.map.camp;
  return isCottageWhole(world) ? COTTAGE_DOORSTEP : CAMP_SPOTS.infirmary;
}
