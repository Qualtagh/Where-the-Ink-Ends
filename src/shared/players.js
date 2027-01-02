import { ORDER } from './commands.js';
import { isStanding } from './combat.js';
import { homeOf } from './flight.js';
import { createFlow } from './flow.js';
import { isSolid } from './grid.js';
import { QUICK_SLOTS } from './items.js';
import { openSpotNear } from './map.js';
import { createMember, heroIdFor } from './strangers.js';
import { roadX } from './road.js';
import { retrain, train } from './skills.js';
import { TEXT } from './texts.js';

export const MOST_PLAYERS = 8;
// Whoever comes back this soon, as after a lost connection, goes on where they stood.
const SHORT_ABSENCE = 120;
export const LONG_AGO = -1e9;
const WAKES_BEFORE_BLANK = 4;
const ROW = 5;
const CARRIED_IN = 0.5;
export const NEWCOMER = Object.freeze({ kind: 'hero', weapon: 'fists' });

// What a player owns in one game, apart from what goes with the profile from game to game.
export function createPlayer(world, { slot, profileId }) {
  return {
    slot, profileId, insight: 0, learned: [], opened: [], party: [], hero: null, bag: {}, quick: Array(QUICK_SLOTS).fill(null), offered: new Set(),
    steering: { moveX: 0, moveY: 0, aimX: world.map.width, aimY: world.map.camp.y, aiming: false, attack: false, second: false, autoAttack: false, running: false },
    sneaking: false, coveted: null, heroDown: 0, sinceDefeat: 0, leftAt: null, heroFlow: createFlow(world.map.grid, { wary: true }),
  };
}

export function slotOf(world, profileId) {
  return world.slots.find((player) => player.profileId === profileId) ?? null;
}

export function hasRoomFor(world, profileId) {
  return slotOf(world, profileId) !== null || world.slots.length < MOST_PLAYERS;
}

// Brings a player in, to the slot kept for the profile or to a new one. Gives null when every slot is taken.
export function enter(world, profile) {
  if (!hasRoomFor(world, profile.id)) return null;
  const kept = slotOf(world, profile.id);
  const player = kept ?? openSlot(world, profile.id);
  const { insight, learned, opened, name, look } = profile;
  Object.assign(player, { insight, learned: [...learned], opened: [...opened] });
  Object.assign(heroOf(player), { name: name ?? TEXT.names.hero, ...(look ? { look } : {}) });
  present(world, player);
  for (const member of player.party) (kept ? retrain : train)(player, member);
  const isGroundLost = player.party.some(({ x, y }) => isSolid(world.map.grid, x, y));
  if (!kept || isGroundLost || world.time - player.leftAt > SHORT_ABSENCE) bringToWakingPlace(world, player);
  player.leftAt = null;
  return player;
}

export function leave(world, player) {
  player.leftAt = world.time;
  Object.assign(player, { coveted: null, steering: createPlayer(world, player).steering });
  world.players = world.players.filter((other) => other !== player);
  gatherParty(world);
}

// The player whose visits to a camp decide where everyone wakes is the first to come in, who runs the world.
export function present(world, player) {
  world.players = [...world.players, player].sort((a, b) => a.slot - b.slot);
  world.host ??= player;
  gatherParty(world);
}

export function gatherParty(world) {
  world.party = world.players.flatMap(({ party }) => party);
}

export function everyMember(world) {
  return world.slots.flatMap(({ party }) => party);
}

export function own(player, member) {
  member.player = player;
  player.party.push(member);
  player.hero ??= member;
}

export function profileFacts({ profileId: id, insight, learned, opened }) {
  return { id, insight, learned: [...learned], opened: [...opened] };
}

export function heroOf({ party }) {
  return party.find(({ kind }) => kind === NEWCOMER.kind);
}

export function friendsOf(world, player) {
  return world.players.filter((other) => other !== player);
}

export function playerWithin(world, { x, y }, reach) {
  return world.players.find(({ hero }) => isStanding(hero) && Math.hypot(hero.x - x, hero.y - y) < reach) ?? null;
}

export function nearestHero(world, { x, y }) {
  const gap = ({ hero }) => Math.hypot(hero.x - x, hero.y - y);
  return world.players.reduce((best, player) => (gap(player) < gap(best) ? player : best)).hero;
}

// Whoever falls before the camp is found wakes back on the road, ahead of the blank.
function wakingPlace(world) {
  const { campFound, front, map: { begins } } = world;
  if (campFound || !begins) return homeOf(world);
  const y = Math.min(begins.y, front - WAKES_BEFORE_BLANK);
  return { x: roadX(y), y };
}

export function wakingSpot(world, member) {
  const { x, y } = wakingPlace(world);
  return standBeside(world, member, { x, y }, 1.3);
}

// Everyone gets a place of their own, in rows of five.
export function standBeside(world, member, { x, y }, apart) {
  const place = world.party.indexOf(member);
  const row = Math.floor(place / ROW);
  return openSpotNear(world.map.grid, x + ((place % ROW) - 2) * apart, y + (place % 2) * 0.9 + row * 1.6);
}

function bringToWakingPlace(world, player) {
  for (const member of player.party) {
    Object.assign(member, wakingSpot(world, member), { vx: 0, vy: 0, order: { type: ORDER.FOLLOW } });
    if (!isStanding(member)) Object.assign(member, { health: member.maxHealth * CARRIED_IN, revival: 0 });
  }
}

function openSlot(world, profileId) {
  const taken = new Set(world.slots.map(({ slot }) => slot));
  const slot = Array.from({ length: MOST_PLAYERS }, (_, i) => i).find((i) => !taken.has(i));
  const player = createPlayer(world, { slot, profileId });
  own(player, createMember({ ...NEWCOMER, ...world.map.camp }, heroIdFor(slot)));
  world.slots.push(player);
  return player;
}
