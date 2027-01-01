import { EVENT } from './commands.js';
import { TOUGHEST } from './flow.js';
import { FLIGHT, isFleeing, isSettled } from './gate.js';
import { CELL, isBlank } from './grid.js';
import { FOE_PAUSE, FOES } from './kinds.js';
import { openSpotNear } from './map.js';
import { noise } from './noise.js';
import { PROP_KINDS } from './props.js';
import { SHORE, TIDE_END } from './road.js';

// The blank in the east. What it covers is kept as it was, and comes back when the blank gives way.
export const TIDE = Object.freeze({ start: 106, west: 57, east: 122 });
export const BEACON_CLEARS = 12;
// During the flight the blank rushes to the stream, and once the gate is closed it goes on over the camp.
const SURGE = Object.freeze({ until: 48, pace: 9, last: 20, lastPace: 1.2 });
const LOST = -20;
const PACE_PER_NEST = 0.25 / 60;
const PACE_WHEN_WON = 3 / 60;
const RETREAT = 1.5;
const NEST_CLEARS = 14;
const KEEPS_AWAY = 3;
const SPREAD = Object.freeze({ wide: 9, narrow: 1.6 });
const RAID = Object.freeze({ first: 40, pause: 100, within: 18, fewest: 3, most: 9, patience: 60 });
const RAIDERS = Object.freeze(['rat', 'scorpion', 'rat', 'rhino', 'spider', 'hollow']);

export function edgeAt(tide, y) {
  return tide + (noise(3.1, y * 0.12) - 0.5) * SPREAD.wide + (noise(8.7, y * 0.9) - 0.5) * SPREAD.narrow;
}

export function openTide(world) {
  world.tide ??= Math.max(TIDE.start, heldBy(world));
  coverLand(world);
  for (const thing of coverable(world)) thing.blanked = isUnder(world, thing);
}

export function loseLand(world) {
  world.tide = LOST;
  world.tideOwed = 0;
  coverLand(world);
  tellWhatChanged(world);
}

function surge(world, dt) {
  const { time } = world.flight;
  if (time < FLIGHT.surge) return;
  const [until, pace] = time < FLIGHT.closes ? [SURGE.until, SURGE.pace] : [SURGE.last, SURGE.lastPace];
  const next = Math.max(Math.min(world.tide, until), world.tide - pace * dt);
  world.tide = Math.max(next, Math.min(world.tide, heldBy(world)));
  if (coverLand(world)) tellWhatChanged(world);
}

export function advanceTide(world, dt) {
  if (isSettled(world)) return;
  if (isFleeing(world)) {
    surge(world, dt);
    return;
  }
  const nests = world.nests.filter(({ closed }) => !closed).length;
  const drift = nests > 0 ? -PACE_PER_NEST * nests : PACE_WHEN_WON;
  const beaten = Math.min(world.tideOwed, RETREAT * dt);
  world.tideOwed -= beaten;
  let next = world.tide + (beaten > 0 ? beaten : drift * dt);
  const cleared = Math.max(0, ...beaconsOf(world).map(({ x }) => x + BEACON_CLEARS));
  if (cleared > next) next = Math.min(cleared, world.tide + RETREAT * dt);
  world.tide = Math.min(TIDE.east, Math.max(TIDE.west, next, Math.min(world.tide, heldBy(world))));
  if (coverLand(world)) tellWhatChanged(world);
  raid(world, dt);
}

// Moves the edge to where the host of a shared world says it is.
export function moveTide(world, tide) {
  world.tide = tide;
  coverLand(world);
}

export function pushTideBack(world) {
  world.tideOwed += NEST_CLEARS;
}

function beaconsOf(world) {
  return world.beacons.filter(({ blanked }) => !blanked);
}

// It waits a few steps away from everyone, and so never catches or cuts off anybody.
function heldBy(world) {
  return Math.max(0, ...world.party.map(lineBeyond));
}

function lineBeyond({ x, y }) {
  let line = 0;
  for (let row = y - KEEPS_AWAY; row <= Math.min(y + KEEPS_AWAY, TIDE_END); row += CELL) line = Math.max(line, x + KEEPS_AWAY - edgeAt(0, row));
  return line;
}

function coverLand({ map: { grid }, tide }) {
  let isChanged = false;
  for (let row = 0; row < TIDE_END / CELL; row += 1) {
    const edge = Math.max(0, Math.min(grid.columns, Math.round(edgeAt(tide, (row + 0.5) * CELL) / CELL)));
    const before = grid.tide[row];
    if (edge === before) continue;
    const change = edge < before ? 1 : -1;
    for (let column = Math.min(edge, before); column < Math.max(edge, before); column += 1) {
      const cell = row * grid.columns + column;
      grid.blank[cell] += change;
      grid.solid[cell] += change;
      grid.tough[cell] += change * (TOUGHEST + 1);
    }
    grid.tide[row] = edge;
    isChanged = true;
  }
  return isChanged;
}

function coverable({ props, foes, nests, strangers, drops }) {
  return [...props.values(), ...foes, ...nests, ...strangers, ...drops].filter(({ y }) => y < TIDE_END);
}

function isUnder({ map: { grid } }, { x, y }) {
  return isBlank(grid, x, y);
}

function tellWhatChanged(world) {
  const props = [];
  for (const thing of coverable(world)) {
    const isCovered = isUnder(world, thing);
    if (isCovered === (thing.blanked === true)) continue;
    // Whatever walks is pushed ahead of the edge. Only those who keep to a post are covered there.
    if (isCovered && FOES[thing.kind] && !thing.post) continue;
    thing.blanked = isCovered;
    if (PROP_KINDS[thing.kind]) props.push(thing);
  }
  world.events.push({ type: EVENT.TIDE_TURNED, props });
}

function raid(world, dt) {
  if (!world.night) {
    world.untilRaid = RAID.first;
    return;
  }
  world.untilRaid -= dt;
  if (world.untilRaid > 0) return;
  world.untilRaid = RAID.pause;
  const [beacon] = beaconsOf(world).sort((a, b) => b.x - a.x);
  if (!beacon || edgeAt(world.tide, beacon.y) - beacon.x > RAID.within || world.nests.every(({ closed }) => closed)) return;
  const count = Math.min(RAID.most, RAID.fewest + world.raids);
  world.raids += 1;
  for (let i = 0; i < count; i += 1) {
    const kind = RAIDERS[i % RAIDERS.length];
    const y = Math.min(SHORE - 2, Math.max(2, beacon.y + (i - (count - 1) / 2) * 1.1));
    world.foes.push({
      ...FOES[kind], ...openSpotNear(world.map.grid, edgeAt(world.tide, y) - 1, y), kind, id: world.nextId, maxHealth: FOES[kind].health,
      interest: RAID.patience, raids: beacon.id, vx: 0, vy: 0, aim: Math.PI, cooldown: FOE_PAUSE, swing: 0, hurt: 0,
    });
    world.nextId += 1;
  }
}
