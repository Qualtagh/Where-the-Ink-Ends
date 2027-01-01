import { isStanding } from './combat.js';
import { forEachNear } from './crowd.js';
import { createFlow, spreadFlow, UNREACHED } from './flow.js';
import { cellAt, clearLine, isSolid } from './grid.js';
import { isInFirelight } from './light.js';
import { stand, walkToward } from './motion.js';
import { PROP_KINDS } from './props.js';
import { lookAbout, senses } from './watch.js';

const LOST_AFTER = 1;
const ARRIVED = 2.2;
const LOOK_SECONDS = 1.1;
const SEARCH_PACE = 0.8;
const PLACES = Object.freeze({ most: 5, apart: 3, reach: 8, rings: [4, 7], turns: 8, detour: 16 });

// What the foes know together of where the party is. It has places to look over once they have lost it.
export function createTrail() {
  return { isSeen: false, unseenFor: 0, spot: null, places: null, flows: [] };
}

export function isLost({ trail }) {
  return trail.places !== null;
}

export function isSearching(world, foe) {
  return foe.awake === true && isLost(world);
}

export function pickUpTrail(world, spot) {
  if (isLost(world)) world.flowAge = Infinity;
  Object.assign(world.trail, { isSeen: true, unseenFor: 0, spot: { x: spot.x, y: spot.y }, places: null });
}

// Foes tell each other, so one that is hunting needs no look of its own while another sees the party.
export function findsParty(world, foe) {
  if (world.trail.isSeen && foe.interest > 0) return true;
  const found = world.party.find((member) => isStanding(member) && senses(world, foe, member));
  if (found) pickUpTrail(world, found);
  return found !== undefined;
}

export function keepTrail(world, isHunted, dt) {
  const { trail } = world;
  if (!isHunted) Object.assign(trail, { spot: null, places: null, unseenFor: 0 });
  else if (trail.isSeen) trail.unseenFor = 0;
  else if (!isLost(world)) {
    trail.unseenFor += dt;
    if (trail.unseenFor > LOST_AFTER) loseTrail(world);
  }
  trail.isSeen = false;
}

function loseTrail(world) {
  const { trail, players: [{ hero }] } = world;
  trail.spot ??= { x: hero.x, y: hero.y };
  trail.places = choosePlaces(world, trail);
  world.flowAge = Infinity;
}

export function hasReachedSpot(world, foe) {
  const search = searchOf(world, foe);
  search.isAtSpot ||= isAt(world, foe, world.trail.spot);
  return search.isAtSpot;
}

// Those who search share the places out: whatever one has looked over, the others skip.
export function lookOverPlaces(world, foe, dt) {
  const search = searchOf(world, foe);
  const { places } = world.trail;
  if (!search.place || search.place.isChecked) {
    search.looked = 0;
    search.place = places.map((_, i) => places[(foe.id + i) % places.length]).find(({ isChecked }) => !isChecked);
  }
  const { place } = search;
  if (!place) {
    foe.interest = 0;
    stand(world, foe, dt);
    return;
  }
  foe.gait = SEARCH_PACE;
  if (search.looked === 0 && !isAt(world, foe, place)) {
    if (place.flow.costs[cellAt(world.map.grid, foe.x, foe.y)] === UNREACHED) lookAbout(world, foe, foe.interest, dt);
    else walkToward(world, foe, place, place.flow, dt);
    if (Math.hypot(foe.vx, foe.vy) > 0.5) foe.aim = Math.atan2(foe.vy, foe.vx);
    return;
  }
  search.looked += dt;
  lookAbout(world, foe, search.looked, dt);
  if (search.looked > LOOK_SECONDS) place.isChecked = true;
}

function searchOf(world, foe) {
  const { places } = world.trail;
  if (foe.search?.places !== places) foe.search = { places, place: null, isAtSpot: false, looked: 0 };
  return foe.search;
}

function isAt(world, foe, { x, y }) {
  return Math.hypot(x - foe.x, y - foe.y) < ARRIVED && clearLine(world.map.grid, foe.x, foe.y, x, y);
}

// One looks where the party could have gone: into the bushes and behind what blocks the view.
function choosePlaces(world, { spot, flows }) {
  const { grid } = world.map;
  const around = createFlow(grid);
  spreadFlow(grid, around, [spot], PLACES.detour);
  const isPlausible = ({ x, y }) => !isSolid(grid, x, y) && around.costs[cellAt(grid, x, y)] !== UNREACHED && !isInFirelight(world, { x, y });
  const isHiddenFrom = ({ x, y }) => !clearLine(grid, spot.x, spot.y, x, y);
  const openGround = spotsAround(spot);
  const likely = [...bushesNear(world, spot), ...openGround.filter(isHiddenFrom), ...openGround].filter(isPlausible);
  const chosen = [];
  for (const { x, y } of likely) {
    if (chosen.length === PLACES.most) break;
    if ([spot, ...chosen].every((other) => Math.hypot(other.x - x, other.y - y) >= PLACES.apart)) chosen.push({ x, y, isChecked: false });
  }
  return chosen.map((place, i) => {
    flows[i] ??= createFlow(grid);
    spreadFlow(grid, flows[i], [place], PLACES.detour * 2);
    return { ...place, flow: flows[i] };
  });
}

function bushesNear(world, { x, y }) {
  const bushes = [];
  forEachNear(world.propCrowd, x, y, PLACES.reach, (prop, distance) => { if (PROP_KINDS[prop.kind].hides) bushes.push({ x: prop.x, y: prop.y, distance }); });
  return bushes.sort((a, b) => a.distance - b.distance);
}

function spotsAround({ x, y }) {
  return PLACES.rings.flatMap((ring) => Array.from({ length: PLACES.turns }, (_, turn) => {
    const angle = (turn / PLACES.turns) * Math.PI * 2;
    return { x: x + Math.cos(angle) * ring, y: y + Math.sin(angle) * ring };
  }));
}
