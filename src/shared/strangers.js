import { isStanding, sees } from './combat.js';
import { EVENT, ORDER } from './commands.js';
import { arm, wearGear } from './gear.js';
import { take } from './items.js';
import { everyMember, gatherParty, own } from './players.js';
import { propNear } from './props.js';
import { gainInsight, INSIGHT, train } from './skills.js';
import { say } from './speech.js';
import { TEXT } from './texts.js';
import { PARTY, WON_BY } from './kinds.js';

const FIRST_ID = 1e6;
const PARTY_ROOM = 100;
const RESCUE_REACH = 3.2;
const CALL_REACH = 6;
const HEARS_VISITORS = 5;
const KNOCK_PAUSE = 7;

export const STRANGERS = Object.freeze({
  dog: { wonBy: WON_BY.BONE },
  cat: { wonBy: WON_BY.MILK },
  guard: { wonBy: WON_BY.RESCUE, line: TEXT.guard.rescued },
  scribe: { wonBy: WON_BY.RESCUE, line: TEXT.scribe.rescued, calls: TEXT.scribe.calls },
});

export function heroIdFor(slot) {
  return FIRST_ID + slot * PARTY_ROOM;
}

export function createMember(placed, id = null) {
  const slot = PARTY.findIndex(({ kind }) => kind === placed.kind);
  const facts = PARTY[slot];
  const member = {
    ...facts, ...placed, id: id ?? FIRST_ID + slot, maxHealth: facts.health, order: { type: ORDER.FOLLOW },
    vx: 0, vy: 0, aim: 0, cooldown: 0, swing: 0, hurt: 0, sinceHurt: Infinity, wounds: 0, revival: 0, training: {},
  };
  arm(member, member.weapon);
  wearGear(member, member.gear);
  return member;
}

export function leaveStranger(world, placed) {
  if ([...everyMember(world), ...world.strangers].some(({ kind }) => kind === placed.kind)) return;
  world.strangers.push(createMember(placed));
}

export function meetStrangers(world) {
  for (const stranger of [...world.strangers]) {
    const visitor = STRANGERS[stranger.kind].wonBy === WON_BY.RESCUE && !stranger.unseen && !stranger.blanked ? visitorOf(world, stranger) : null;
    if (visitor) join(world, visitor.player, stranger);
  }
}

export function callThroughWall(world, wall) {
  const captive = captiveBehind(world, wall);
  if (!captive) return;
  const { calls } = STRANGERS[captive.kind];
  const told = wall.told ?? 0;
  say(world, wall, calls[told < calls.length ? told : 1 + ((told - 1) % (calls.length - 1))]);
  wall.told = told + 1;
  knock(world, wall);
}

// Whoever is shut in hears steps, calls once and then goes on knocking.
export function callVisitors(world) {
  for (const captive of world.strangers) {
    if (!captive.unseen || !STRANGERS[captive.kind].calls) continue;
    const wall = propNear(world, captive.x, captive.y, CALL_REACH, (prop) => prop.kind === 'secretDoor' && !prop.unseen && !prop.blanked);
    if (!wall || world.time < (wall.quietUntil ?? 0) || !hasListener(world, wall)) continue;
    if (wall.told) knock(world, wall);
    else callThroughWall(world, wall);
  }
}

function knock(world, wall) {
  wall.quietUntil = world.time + KNOCK_PAUSE;
  world.events.push({ type: EVENT.KNOCKED, wall });
}

function hasListener(world, wall) {
  return world.party.some((member) => isStanding(member) && Math.hypot(member.x - wall.x, member.y - wall.y) < HEARS_VISITORS && sees(world, member, wall));
}

function captiveBehind(world, wall) {
  return world.strangers.find((stranger) => (
    stranger.unseen && STRANGERS[stranger.kind].calls && Math.hypot(stranger.x - wall.x, stranger.y - wall.y) < CALL_REACH
  ));
}

export function approach(world, player, stranger) {
  const { wonBy } = STRANGERS[stranger.kind];
  if (wonBy !== WON_BY.RESCUE && take(player.bag, wonBy)) join(world, player, stranger);
  else world.events.push({ type: EVENT.PICTURES_SHOWN, source: stranger, words: wonBy === WON_BY.RESCUE ? ['door'] : [wonBy, 'to', 'heart'] });
}

// A gift that a stranger waits for is sure to be found, unless someone has it or it lies about already.
export function isGiftWanted(world, item) {
  return world.strangers.some(({ kind }) => STRANGERS[kind].wonBy === item)
    && !world.players.some(({ bag }) => bag[item]) && !world.drops.some((drop) => drop.item === item && !drop.blanked);
}

function visitorOf(world, stranger) {
  return world.party.find((member) => (
    isStanding(member) && Math.hypot(member.x - stranger.x, member.y - stranger.y) < RESCUE_REACH && sees(world, member, stranger)
  ));
}

function join(world, player, stranger) {
  world.strangers = world.strangers.filter((other) => other !== stranger);
  own(player, stranger);
  gatherParty(world);
  train(player, stranger);
  gainInsight(world, INSIGHT.friend);
  world.events.push({ type: EVENT.JOINED, member: stranger });
  const { line } = STRANGERS[stranger.kind];
  if (line) say(world, stranger, line);
}
