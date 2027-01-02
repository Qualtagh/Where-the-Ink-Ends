import assert from 'node:assert/strict';
import test from 'node:test';
import { hurt } from '../src/shared/combat.js';
import { COMMAND, EVENT } from '../src/shared/commands.js';
import { AMENDS, GRUDGE } from '../src/shared/goodwill.js';
import { foeAt, usableAt } from '../src/shared/pointing.js';
import { enter } from '../src/shared/players.js';
import { createProfile } from '../src/shared/profile.js';
import { createWorld, step } from '../src/shared/simulation.js';
import { OFFERS } from '../src/shared/exchange.js';
import { TEXT } from '../src/shared/texts.js';
import { itemsFor } from '../src/shared/payment.js';
import { covetedAt, markSpot } from '../src/shared/theft.js';
import { distance, openMap, reopen, run, steer } from './field.js';

const WEST = Math.PI;
const EAST = 0;

function village({ facing = WEST, at = [14, 10], hero = [8, 10], folk = [], props = [{ kind: 'chest', x: 9, y: 10, owned: true, holds: { ring: 1 } }], ...map } = {}) {
  const world = createWorld(openMap({ party: [{ kind: 'hero', x: hero[0], y: hero[1] }], sentries: [{ kind: 'warden', route: [at], facing }], folk, props, ...map }));
  return { world, warden: world.foes[0] };
}

// What is found may be put on at once.
const countOf = ({ host: { bag, party } }, item) => (bag[item] ?? 0) + party.filter(({ gear }) => Object.values(gear).includes(item)).length;
const touchGoods = (world, seconds, type = COMMAND.USE) => run(world, seconds, [{ type, targetId: [...world.props.keys()][0] }]);
const openChest = (world, seconds = 0.5) => {
  touchGoods(world, 0.5);
  return touchGoods(world, seconds);
};

test('wardens let a stranger walk about and are neither foes nor targets', () => {
  const { world, warden } = village();
  run(world, 4, [steer({ autoAttack: true })]);
  assert.equal(warden.awake, false);
  assert.equal(warden.health, warden.maxHealth);
  assert.equal(foeAt(world, warden.x, warden.y - 0.5), null);
  assert.equal(usableAt(world, warden.x, warden.y - 0.8), warden);
});

test('theft in plain view turns the wardens against the party', () => {
  const { world, warden } = village();
  openChest(world);
  assert.equal(world.grudge, GRUDGE.WRONG);
  assert.equal(warden.awake, true);
});

test('only a theft makes the guards shout about a thief', () => {
  const criesOver = (events) => events.filter(({ type }) => type === EVENT.SPOKE).map(({ line }) => line);
  const stolen = village().world;
  const broken = village({ props: [{ kind: 'vase', x: 9, y: 10, owned: true }] }).world;
  const struck = village().world;
  touchGoods(broken, 0.5, COMMAND.FIGHT);
  hurt(struck, struck.foes[0], 1);
  assert.deepEqual(criesOver(openChest(stolen)), [TEXT.warden.robbed]);
  assert.deepEqual(criesOver(touchGoods(broken, 1, COMMAND.FIGHT)), [TEXT.warden.damaged]);
  assert.deepEqual(criesOver(run(struck, 0.1)), [TEXT.warden.attacked]);
});

test('a single touch on what belongs to others takes nothing', () => {
  const { world } = village();
  touchGoods(world, 3);
  assert.equal(world.host.coveted.thing.kind, 'chest');
  assert.equal(countOf(world, 'ring'), 0);
  assert.equal(world.grudge, null);
});

test('two touches in quick succession are still taken for a stray one', () => {
  const { world } = village();
  touchGoods(world, 0.1);
  touchGoods(world, 2);
  assert.equal(countOf(world, 'ring'), 0);
});

test('walking on means leaving the goods alone', () => {
  const { world } = village();
  touchGoods(world, 1);
  run(world, 0.5, [{ type: COMMAND.WALK, x: 5, y: 12 }]);
  touchGoods(world, 1);
  assert.equal(countOf(world, 'ring'), 0);
});

test('what belongs to nobody is taken at once', () => {
  const { world } = village({ props: [{ kind: 'chest', x: 9, y: 10, holds: { ring: 1 } }] });
  touchGoods(world, 1.5);
  assert.equal(countOf(world, 'ring'), 1);
});

test('others\' crate is broken only at the second command', () => {
  const { world } = village({ facing: EAST, props: [{ kind: 'crate', x: 9, y: 10, owned: true }] });
  world.host.bag.axe = 1;
  run(world, 0.1, [{ type: COMMAND.EQUIP, slot: 0, item: 'axe' }]);
  touchGoods(world, 2, COMMAND.FIGHT);
  const [crate] = world.props.values();
  assert.equal(crate.health, crate.maxHealth);
  touchGoods(world, 1, COMMAND.FIGHT);
  assert.ok(crate.health < crate.maxHealth);
});

test('a careless swing spares what belongs to others', () => {
  const { world } = village({ props: [{ kind: 'crate', x: 9, y: 10, owned: true }] });
  world.host.bag.axe = 1;
  run(world, 1.5, [{ type: COMMAND.EQUIP, slot: 0, item: 'axe' }, steer({ attack: true, aimX: 9 })]);
  assert.equal(world.grudge, null);
});

test('a touch on the mark above the goods means the goods', () => {
  const { world } = village();
  assert.equal(covetedAt(world.host, 9, 8.3), null);
  touchGoods(world, 1);
  const { x, y } = markSpot(world.host.coveted.thing);
  assert.deepEqual(covetedAt(world.host, x, y - 0.5), { type: COMMAND.USE, targetId: world.host.coveted.thing.id });
});

test('theft behind a warden\'s back goes unnoticed', () => {
  const { world, warden } = village({ facing: EAST });
  openChest(world, 1.5);
  assert.equal(countOf(world, 'ring'), 1);
  assert.equal(world.grudge, null);
  assert.equal(warden.awake, false);
});

test('the noise of a vase draws a warden away and it comes back', () => {
  const { world, warden } = village();
  world.host.bag.vase = 1;
  run(world, 5, [steer({ aimX: 13, aimY: 16 }), { type: COMMAND.APPLY, item: 'vase' }]);
  assert.ok(distance(warden, { x: 13, y: 16 }) < 2);
  run(world, 10);
  assert.ok(distance(warden, { x: 14, y: 10 }) < 1);
  assert.equal(world.grudge, null);
});

test('a vase draws a blighted sentry too', () => {
  const { world, warden: sentry } = village({ hero: [5, 18], sentries: [{ kind: 'hollow', route: [[14, 10]], facing: EAST }] });
  world.host.bag.vase = 1;
  run(world, 4, [{ type: COMMAND.TOGGLE_SNEAK }, steer({ aimX: 12, aimY: 14 }), { type: COMMAND.APPLY, item: 'vase' }]);
  assert.ok(distance(sentry, { x: 14, y: 10 }) > 1);
});

test('a wrong can be paid for, a death cannot', () => {
  const elder = { kind: 'elder', x: 7, y: 10 };
  const payFor = (grudge) => {
    const { world } = village({ folk: [elder], at: [38, 3], facing: EAST });
    world.grudge = grudge;
    world.host.bag = { ...AMENDS };
    run(world, 1.5, [{ type: COMMAND.USE, targetId: world.folk[0].id }]);
    return world.grudge;
  };
  assert.equal(payFor(GRUDGE.WRONG), null);
  assert.equal(payFor(GRUDGE.DEATH), GRUDGE.DEATH);
});

test('killing a warden is remembered as a death', () => {
  const { world, warden } = village();
  hurt(world, warden, 1000);
  run(world, 0.1);
  assert.equal(world.grudge, GRUDGE.DEATH);
  assert.equal(reopen(world, openMap()).grudge, GRUDGE.DEATH);
});

function market(bag, changes = {}) {
  const { world } = village({ folk: [{ kind: 'trader', x: 9, y: 10 }], props: [{ kind: 'chest', x: 30, y: 10, owned: true, holds: { shield: 1, potion: 1 } }] });
  Object.assign(world, changes);
  world.host.bag = { ...bag };
  const buy = (item) => run(world, 0.05, [{ type: COMMAND.EXCHANGE, sourceId: world.folk[0].id, index: OFFERS.trader.findIndex((offer) => offer.item === item) }]);
  return { world, buy };
}

const priceOf = (wanted, times = 1) => Object.fromEntries(Object.entries(OFFERS.trader.find(({ item }) => item === wanted).asks).map(([asked, count]) => [itemsFor(asked)[0], count * times]));

test('trade takes the price and hands over the goods from the chest, while they last', () => {
  const { world, buy } = market(priceOf('shield', 2));
  buy('shield');
  buy('shield');
  assert.equal(countOf(world, 'shield'), 1);
  assert.deepEqual(world.host.bag, priceOf('shield'));
  assert.deepEqual([...world.props.values()][0].holds, { potion: 1 });
});

test('different meals add up to one price', () => {
  const { world, buy } = market({ stew: 1, bread: 1 });
  buy('shield');
  assert.equal(countOf(world, 'shield'), 1);
  assert.deepEqual(world.host.bag, {});
});

test('worn clothes can be given in a trade, and spare ones take their place', () => {
  const { world, buy } = market({ coat: 1 });
  world.host.hero.gear = { body: 'warmCoat' };
  Object.assign([...world.props.values()][0].holds, { sword: 1 });
  buy('sword');
  assert.equal(countOf(world, 'warmCoat'), 0);
  assert.equal(world.host.hero.gear.body, 'coat');
  assert.equal(world.host.bag.sword, 1);
});

test('a map is sold only after the flight', () => {
  for (const [flight, count] of [[null, 0], [{ time: 90, isOver: true, arrivedAt: 0 }, 1]]) {
    const { world, buy } = market(priceOf('map'), { flight });
    buy('map');
    assert.equal(countOf(world, 'map'), count);
  }
});

test('every player can buy one map', () => {
  const { world } = market(priceOf('map', 2), { flight: { time: 90, isOver: true, arrivedAt: 0 } });
  const guest = enter(world, createProfile({ name: 'Mara' }));
  Object.assign(guest.hero, { x: world.host.hero.x, y: world.host.hero.y });
  guest.bag = priceOf('map', 2);
  const command = { type: COMMAND.EXCHANGE, sourceId: world.folk[0].id, index: OFFERS.trader.findIndex(({ item }) => item === 'map') };
  for (let i = 0; i < 2; i += 1) step(world, 0.05, [command], [{ player: guest, command }]);
  assert.deepEqual([world.host.bag, guest.bag], [{ ...priceOf('map'), map: 1 }, { ...priceOf('map'), map: 1 }]);
});

test('a trader whose goods are gone says so instead of opening a trade', () => {
  const { world, buy } = market(priceOf('shield'));
  const ask = () => run(world, 1, [{ type: COMMAND.USE, targetId: world.folk[0].id }]).filter(({ type }) => type === EVENT.OFFERS_OPENED || type === EVENT.SPOKE).map(({ type }) => type);
  assert.deepEqual(ask(), [EVENT.OFFERS_OPENED]);
  buy('shield');
  assert.deepEqual(ask(), [EVENT.SPOKE]);
});

test('nobody trades with one who wronged them', () => {
  const { world, buy } = market(priceOf('shield'), { grudge: GRUDGE.WRONG });
  buy('shield');
  assert.equal(countOf(world, 'shield'), 0);
});
