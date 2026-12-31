import { isStanding, sees } from './combat.js';
import { EVENT, ORDER } from './commands.js';
import { arm, wearGear } from './gear.js';
import { take } from './items.js';
import { gainInsight, INSIGHT, train } from './skills.js';
import { PARTY, WON_BY } from './kinds.js';

const FIRST_ID = 1e6;
const RESCUE_REACH = 3.2;
const CALL_REACH = 6;

export const STRANGERS = Object.freeze({
  dog: { wonBy: WON_BY.BONE },
  cat: { wonBy: WON_BY.MILK },
  guard: { wonBy: WON_BY.RESCUE, line: 'Thank you! I thought I\'d end up like them. My sword is in one of those chests.' },
  scribe: { wonBy: WON_BY.RESCUE, line: 'Thank you! I hid here from the soldiers of bone, and then I couldn\'t get out.', calls: [
    'Hello? Did you touch a candle? The wall just moved!',
    'I saw a picture of these candles in the ruin, down south. Not all of them were burning.',
    'It moves every time you touch one. Some should burn, and some shouldn\'t.',
    'The wall sounds thin here. A pickaxe might break it.',
  ] },
});

export function createMember(placed) {
  const slot = PARTY.findIndex(({ kind }) => kind === placed.kind);
  const facts = PARTY[slot];
  const member = {
    ...facts, ...placed, id: FIRST_ID + slot, maxHealth: facts.health, order: { type: ORDER.FOLLOW },
    vx: 0, vy: 0, aim: 0, cooldown: 0, swing: 0, hurt: 0, sinceHurt: Infinity, wounds: 0, revival: 0, training: {},
  };
  arm(member, member.weapon);
  wearGear(member, member.gear);
  return member;
}

export function leaveStranger(world, placed) {
  if ([...world.party, ...world.strangers].some(({ kind }) => kind === placed.kind)) return;
  world.strangers.push(createMember(placed));
}

export function meetStrangers(world) {
  for (const stranger of [...world.strangers]) {
    const isRescued = STRANGERS[stranger.kind].wonBy === WON_BY.RESCUE && !stranger.unseen && !stranger.blanked && hasVisitor(world, stranger);
    if (isRescued) join(world, stranger);
  }
}

export function callThroughWall(world, wall) {
  const captive = world.strangers.find((stranger) => (
    stranger.unseen && STRANGERS[stranger.kind].calls && Math.hypot(stranger.x - wall.x, stranger.y - wall.y) < CALL_REACH
  ));
  if (!captive) return;
  const { calls } = STRANGERS[captive.kind];
  const told = wall.told ?? 0;
  world.events.push({ type: EVENT.SPOKE, source: wall, line: calls[told < calls.length ? told : 1 + ((told - 1) % (calls.length - 1))] });
  wall.told = told + 1;
}

export function approach(world, stranger) {
  const { wonBy } = STRANGERS[stranger.kind];
  if (wonBy !== WON_BY.RESCUE && take(world.bag, wonBy)) join(world, stranger);
  else world.events.push({ type: EVENT.PICTURES_SHOWN, source: stranger, words: wonBy === WON_BY.RESCUE ? ['door'] : [wonBy, 'to', 'heart'] });
}

// A gift has no other use, so there is never more of it than one stranger needs.
export function isGiftWanted(world, item) {
  return world.strangers.some(({ kind }) => STRANGERS[kind].wonBy === item)
    && !world.bag[item] && !world.drops.some((drop) => drop.item === item && !drop.blanked);
}

function hasVisitor(world, stranger) {
  return world.party.some((member) => (
    isStanding(member) && Math.hypot(member.x - stranger.x, member.y - stranger.y) < RESCUE_REACH && sees(world, member, stranger)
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
