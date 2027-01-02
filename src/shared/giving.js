import { isStanding } from './combat.js';
import { EVENT, ORDER } from './commands.js';
import { collect } from './drops.js';
import { EXCHANGE_REACH } from './exchange.js';
import { take } from './items.js';
import { play } from './party.js';
import { gatherParty, heroOf, own } from './players.js';
import { retrain } from './skills.js';

export function openGiving(world, player, hero) {
  world.events.push({ type: EVENT.OFFERS_OPENED, source: hero, slot: player.slot });
}

export function isWithinGiving(world, { hero }, friend) {
  return world.players.includes(friend) && isStanding(hero) && isStanding(friend.hero)
    && Math.hypot(hero.x - friend.hero.x, hero.y - friend.hero.y) < EXCHANGE_REACH;
}

export function give(world, player, friend, item, count) {
  if (!isWithinGiving(world, player, friend)) return;
  const given = Math.min(count, player.bag[item] ?? 0);
  if (given === 0) return;
  for (let i = 0; i < given; i += 1) take(player.bag, item);
  collect(world, friend, item, given, friend.hero.x, friend.hero.y);
}

export function companionsOf(player) {
  return player.party.filter((member) => member !== heroOf(player));
}

// A player always has someone left to play as, so the one played now can go only while the player's own hero stands.
export function isFreeToJoin(player, member) {
  return isStanding(member) && (member !== player.hero || isStanding(heroOf(player)));
}

export function askToJoin(world, player, friend, member) {
  if (!companionsOf(player).includes(member) || !isFreeToJoin(player, member) || !isWithinGiving(world, player, friend)) return;
  if (member === player.hero) play(world, player, heroOf(player));
  player.party = player.party.filter((other) => other !== member);
  own(friend, member);
  gatherParty(world);
  retrain(friend, member);
  member.order = { type: ORDER.FOLLOW };
  world.events.push({ type: EVENT.JOINED, member });
}
