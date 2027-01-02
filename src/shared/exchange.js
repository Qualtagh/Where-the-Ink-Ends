import { EVENT } from './commands.js';
import { collect } from './drops.js';
import { isSettled } from './gate.js';
import { canPay, pay } from './payment.js';
import { say } from './speech.js';
import { TEXT } from './texts.js';

export const EXCHANGE_REACH = 4;

// A single thing is given to each player who has none, a stored one only while it lies in the storehouse, and one for the front or for the calm land only once a nest is closed or the flight is over.
export const OFFERS = Object.freeze({
  trader: [
    { asks: { meal: 2 }, item: 'shield', count: 1, stored: true },
    { asks: { warmCoat: 1 }, item: 'sword', count: 1, stored: true },
    { asks: { wood: 6 }, item: 'map', count: 1, single: true, afterFlight: true },
  ],
  table: [
    { asks: { stone: 2 }, item: 'wall', count: 2 },
    { asks: { pelt: 2, cloth: 1 }, item: 'warmCoat', count: 1 },
    { asks: { wood: 3 }, item: 'door', count: 1, forFront: true, afterFlight: true },
    { asks: { wood: 6, cloth: 2, wheat: 6 }, item: 'bed', count: 1, afterFlight: true },
    { asks: { wood: 8, stone: 4, cloth: 1 }, item: 'turret', count: 1, forFront: true },
    { asks: { wood: 6, stone: 6 }, item: 'beacon', count: 1, forFront: true },
  ],
  campfire: [
    { asks: { mushroom: 3, herb: 1 }, item: 'stew', count: 1 },
    { asks: { wheat: 3 }, item: 'bread', count: 1 },
  ],
});

export function openOffers(world, player, source) {
  if (source.kind === 'trader' && world.grudge) {
    say(world, source, TEXT.trader.grudge);
    return;
  }
  if (!hasOffers(world, player, source)) {
    say(world, source, isSettled(world) ? TEXT.trader.settled : TEXT.trader.soldOut);
    return;
  }
  world.events.push({ type: EVENT.OFFERS_OPENED, source, slot: player.slot });
}

function hasOffers(world, player, { kind }) {
  return OFFERS[kind].some((offer) => isOffered(world, player, offer));
}

export function isOffered(world, { bag }, offer) {
  if (offer.stored) return storeOf(world, offer) !== undefined;
  const isDue = (offer.forFront && world.nests.some(({ closed }) => closed)) || (offer.afterFlight && isSettled(world));
  if ((offer.forFront || offer.afterFlight) && !isDue) return false;
  return !offer.single || !bag[offer.item];
}

export function canExchange(world, player, offer) {
  return isOffered(world, player, offer) && canPay(player, offer.asks);
}

export function isWithinExchange(world, player, source) {
  const { hero } = player;
  if (source.kind === 'trader' && world.grudge) return false;
  if (source.health <= 0 || source.burning || !hasOffers(world, player, source)) return false;
  return Math.hypot(hero.x - source.x, hero.y - source.y) < EXCHANGE_REACH;
}

export function exchange(world, player, source, index) {
  const offer = OFFERS[source?.kind]?.[index];
  if (!offer || !isWithinExchange(world, player, source) || !canExchange(world, player, offer)) return;
  pay(player, offer.asks);
  if (offer.stored) {
    const store = storeOf(world, offer);
    const { [offer.item]: given, ...left } = store.holds;
    store.holds = left;
  }
  collect(world, player, offer.item, offer.count, source.x, source.y);
}

function storeOf(world, { item }) {
  return [...world.props.values()].find(({ owned, opened, blanked, holds }) => owned && !opened && !blanked && holds?.[item]);
}
