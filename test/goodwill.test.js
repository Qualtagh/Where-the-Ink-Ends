import assert from 'node:assert/strict';
import test from 'node:test';
import { hurt } from '../src/shared/combat.js';
import { COMMAND, EVENT } from '../src/shared/commands.js';
import { AMENDS, GRUDGE } from '../src/shared/goodwill.js';
import { createMap } from '../src/shared/map.js';
import { foeAt, usableAt } from '../src/shared/pointing.js';
import { readSave, writeSave } from '../src/shared/save.js';
import { createWorld } from '../src/shared/simulation.js';
import { OFFERS } from '../src/shared/exchange.js';
import { distance, openMap, run, steer } from './field.js';

const WEST = Math.PI;
const EAST = 0;

function village({ facing = WEST, at = [14, 10], hero = [8, 10], folk = [], props = [{ kind: 'chest', x: 9, y: 10, owned: true, holds: { ring: 1 } }], ...map } = {}) {
  const world = createWorld(openMap({ party: [{ kind: 'hero', x: hero[0], y: hero[1] }], sentries: [{ kind: 'warden', route: [at], facing }], folk, props, ...map }));
  return { world, warden: world.foes[0] };
}

const openChest = (world, seconds = 0.5) => run(world, seconds, [{ type: COMMAND.USE, targetId: [...world.props.keys()][0] }]);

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

test('theft behind a warden\'s back goes unnoticed', () => {
  const { world, warden } = village({ facing: EAST });
  openChest(world, 1.5);
  assert.equal(world.bag.ring, 1);
  assert.equal(world.grudge, null);
  assert.equal(warden.awake, false);
});

test('the noise of a vase draws a warden away and it comes back', () => {
  const { world, warden } = village();
  world.bag.vase = 1;
  run(world, 5, [steer({ aimX: 13, aimY: 16 }), { type: COMMAND.APPLY, item: 'vase' }]);
  assert.ok(distance(warden, { x: 13, y: 16 }) < 2);
  run(world, 10);
  assert.ok(distance(warden, { x: 14, y: 10 }) < 1);
  assert.equal(world.grudge, null);
});

test('a vase draws a blighted sentry too', () => {
  const { world, warden: sentry } = village({ hero: [5, 18], sentries: [{ kind: 'hollow', route: [[14, 10]], facing: EAST }] });
  world.bag.vase = 1;
  run(world, 4, [{ type: COMMAND.TOGGLE_SNEAK }, steer({ aimX: 12, aimY: 14 }), { type: COMMAND.APPLY, item: 'vase' }]);
  assert.ok(distance(sentry, { x: 14, y: 10 }) > 1);
});

test('a wrong can be paid for, a death cannot', () => {
  const elder = { kind: 'elder', x: 7, y: 10 };
  const payFor = (grudge) => {
    const { world } = village({ folk: [elder], at: [38, 3], facing: EAST });
    Object.assign(world, { grudge, bag: { ...AMENDS } });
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
  assert.equal(readSave(writeSave(world), openMap()).grudge, GRUDGE.DEATH);
});

function market(bag, changes = {}) {
  const { world } = village({ folk: [{ kind: 'trader', x: 9, y: 10 }], props: [{ kind: 'chest', x: 30, y: 10, owned: true, holds: { ring: 1, potion: 1 } }] });
  Object.assign(world, { bag: { ...bag }, ...changes });
  const buy = (item) => run(world, 0.05, [{ type: COMMAND.EXCHANGE, sourceId: world.folk[0].id, index: OFFERS.trader.findIndex((offer) => offer.item === item) }]);
  return { world, buy };
}

const priceOf = (wanted, times = 1) => Object.fromEntries(Object.entries(OFFERS.trader.find(({ item }) => item === wanted).asks).map(([item, count]) => [item, count * times]));

test('trade takes the price and hands over the goods, and a rare thing only once', () => {
  const { world, buy } = market(priceOf('shield', 2));
  buy('shield');
  assert.equal(world.bag.shield, 1);
  buy('shield');
  assert.equal(world.bag.shield, 1);
  assert.deepEqual({ ...world.bag, shield: undefined }, { ...priceOf('shield'), shield: undefined });
});

test('what is bought from the store is no longer in its chest', () => {
  const { world, buy } = market(priceOf('ring', 2));
  buy('ring');
  buy('ring');
  assert.equal(world.bag.ring, 1);
  assert.deepEqual([...world.props.values()][0].holds, { potion: 1 });
});

test('nobody trades with one who wronged them', () => {
  const { world, buy } = market(priceOf('shield'), { grudge: GRUDGE.WRONG });
  buy('shield');
  assert.equal(world.bag.shield, undefined);
});

function sisterOnRealMap() {
  const world = createWorld(createMap());
  const sister = world.folk.find(({ kind }) => kind === 'sister');
  Object.assign(world.hero, { x: sister.x - 1, y: sister.y + 0.5 });
  const talk = () => run(world, 0.6, [{ type: COMMAND.USE, targetId: sister.id }]).filter(({ type }) => type === EVENT.SPOKE).length;
  return { world, talk };
}

test('bringing the picture pays when nobody in the ruin has died', () => {
  const { world, talk } = sisterOnRealMap();
  talk();
  talk();
  const chest = [...world.props.values()].find(({ holds }) => holds?.portrait);
  assert.ok(chest);
  world.bag.portrait = 1;
  talk();
  assert.equal(world.bag.scarf, 1);
  assert.equal(world.bag.portrait, undefined);
});

test('the picture pays nothing once a soldier of the ruin has died', () => {
  const { world, talk } = sisterOnRealMap();
  talk();
  talk();
  world.foes.find(({ kind }) => kind === 'hollow').health = 0;
  world.bag.portrait = 1;
  assert.equal(talk(), 1);
  assert.equal(world.bag.scarf, undefined);
});
