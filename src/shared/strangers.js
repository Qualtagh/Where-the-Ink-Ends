import { isStanding, sees } from './combat.js';
import { EVENT, ORDER } from './commands.js';
import { arm, wearGear } from './gear.js';
import { take } from './items.js';
import { gainInsight, INSIGHT, train } from './skills.js';
import { PARTY } from './kinds.js';

const FIRST_ID = 1e6;
const COMPANY_REACH = 2.4;
const COMPANY_SECONDS = 4;
const RESCUE_REACH = 3.2;
const CALL_REACH = 6;
const STILL = 1;

export const WON_BY = Object.freeze({ FOOD: 'food', MILK: 'milk', RESCUE: 'rescue' });

export const STRANGERS = Object.freeze({
  dog: { wonBy: WON_BY.FOOD },
  cat: { wonBy: WON_BY.MILK },
  guard: { wonBy: WON_BY.RESCUE, line: 'You opened the door! I\'m coming with you. They keep my sword in the chest.' },
  scribe: { wonBy: WON_BY.RESCUE, line: 'The door shut behind me. I thought nobody would find those candles.', calls: ['Hello? The wall just moved! What did you touch?', 'I saw a picture of these candles in the ruin, down south. Not all of them burned.'] },
});

export function createMember(placed) {
  const slot = PARTY.findIndex(({ kind }) => kind === placed.kind);
  const facts = PARTY[slot];
  const member = {
    ...facts, ...placed, id: FIRST_ID + slot, maxHealth: facts.health, order: { type: ORDER.FOLLOW },
    vx: 0, vy: 0, aim: 0, cooldown: 0, swing: 0, hurt: 0, sinceHurt: Infinity, wounds: 0, revival: 0, trust: 0, training: {},
  };
  arm(member, member.weapon);
  wearGear(member, member.gear);
  return member;
}

export function leaveStranger(world, placed) {
  if ([...world.party, ...world.strangers].some(({ kind }) => kind === placed.kind)) return;
  world.strangers.push(createMember(placed));
}

export function meetStrangers(world, dt) {
  for (const stranger of [...world.strangers]) {
    if (!stranger.unseen && !stranger.blanked) befriend[STRANGERS[stranger.kind].wonBy](world, stranger, dt);
  }
}

export function callThroughWall(world, wall) {
  const captive = world.strangers.find((stranger) => (
    stranger.unseen && STRANGERS[stranger.kind].calls && Math.hypot(stranger.x - wall.x, stranger.y - wall.y) < CALL_REACH
  ));
  if (!captive) return;
  const { calls } = STRANGERS[captive.kind];
  const told = wall.told ?? 0;
  world.events.push({ type: EVENT.SPOKE, source: wall, line: calls[Math.min(told, calls.length - 1)] });
  wall.told = told + 1;
}

export function approach(world, stranger) {
  const food = tasteOf(stranger).find((item) => take(world.bag, item));
  if (food) join(world, stranger);
  else world.events.push({ type: EVENT.PICTURES_SHOWN, source: stranger, words: wishOf[STRANGERS[stranger.kind].wonBy] });
}

const FED_WITH = Object.freeze(['mushroom', 'herb', 'milk']);
const wishOf = Object.freeze({ [WON_BY.FOOD]: ['herb', 'to', 'heart'], [WON_BY.MILK]: ['milk', 'to', 'heart'], [WON_BY.RESCUE]: ['door'] });

function tasteOf({ kind }) {
  const { wonBy } = STRANGERS[kind];
  if (wonBy === WON_BY.FOOD) return FED_WITH;
  return wonBy === WON_BY.MILK ? ['milk'] : [];
}

const befriend = {
  [WON_BY.FOOD](world, stranger, dt) {
    const friend = visitor(world, stranger, COMPANY_REACH);
    const isCalm = friend !== undefined && Math.hypot(friend.vx, friend.vy) < STILL;
    stranger.trust = Math.max(0, stranger.trust + (isCalm ? dt : -dt) / COMPANY_SECONDS);
    if (friend) stranger.aim = Math.atan2(friend.y - stranger.y, friend.x - stranger.x);
    if (stranger.trust >= 1) join(world, stranger);
  },
  [WON_BY.MILK]() {},
  [WON_BY.RESCUE](world, stranger) {
    if (visitor(world, stranger, RESCUE_REACH)) join(world, stranger);
  },
};

function visitor(world, stranger, reach) {
  return world.party.find((member) => (
    isStanding(member) && Math.hypot(member.x - stranger.x, member.y - stranger.y) < reach && sees(world, member, stranger)
  ));
}

function join(world, stranger) {
  world.strangers = world.strangers.filter((other) => other !== stranger);
  world.party.push(stranger);
  train(world, stranger);
  gainInsight(world, INSIGHT.friend);
  world.events.push({ type: EVENT.JOINED, member: stranger });
  const { line } = STRANGERS[stranger.kind];
  if (line) world.events.push({ type: EVENT.SPOKE, source: stranger, line });
}
