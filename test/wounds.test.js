import assert from 'node:assert/strict';
import test from 'node:test';
import { hurt } from '../src/shared/combat.js';
import { COMMAND, EVENT } from '../src/shared/commands.js';
import { OFFERS } from '../src/shared/exchange.js';
import { HARM } from '../src/shared/materials.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, openMap, reopen, run } from './field.js';

const HERO = Object.freeze({ kind: 'hero', x: 5, y: 10 });

function woundedHero(options = {}) {
  const map = openMap({ party: [HERO], ...options });
  const world = createWorld(map);
  hurt(world, world.host.hero, 20, HARM.CUT);
  return world;
}

function rested(world) {
  run(world, 25);
  return world.host.hero;
}

test('rest brings health back only up to the wounds', () => {
  const hero = rested(woundedHero());
  assert.ok(hero.health > hero.maxHealth / 2);
  assert.ok(hero.health < hero.maxHealth);
  assert.equal(hero.health, hero.maxHealth - hero.wounds);
});

test('rest always brings back half of the health, however many the blows', () => {
  const world = woundedHero();
  for (let i = 0; i < 10; i += 1) {
    world.host.hero.health = world.host.hero.maxHealth;
    hurt(world, world.host.hero, 30, HARM.CUT);
  }
  assert.equal(rested(world).health, world.host.hero.maxHealth / 2);
});

test('food closes wounds of one who has rested', () => {
  const world = woundedHero();
  const before = rested(world).health;
  world.host.bag.herb = 1;
  run(world, 0.1, [{ type: COMMAND.APPLY, item: 'herb' }]);
  assert.ok(world.host.hero.health > before);
});

test('a healer\'s bag closes the wounds of everyone who stands', () => {
  const world = createWorld(openMap());
  for (const member of world.party) hurt(world, member, 20, HARM.CUT);
  world.host.bag.medkit = 1;
  run(world, 0.1, [{ type: COMMAND.APPLY, item: 'medkit' }]);
  assert.ok(world.party.every(({ health, maxHealth }) => health === maxHealth));
  assert.deepEqual(world.host.bag, {});
});

for (const kind of ['tent', 'bed']) {
  test(`sleep in a ${kind} closes wounds and passes the time until the sky turns`, () => {
    const world = woundedHero({ props: [{ kind, x: 6.5, y: 10 }] });
    const [bed] = world.props.values();
    const { time, skyLeft } = world;
    run(world, 0.5, [{ type: COMMAND.USE, targetId: bed.id }]);
    assert.equal(world.host.hero.health, world.host.hero.maxHealth);
    assert.equal(world.night, true);
    assert.ok(world.time >= time + skyLeft);
  });
}

test('nobody sleeps with foes near', () => {
  const world = woundedHero({ props: [{ kind: 'tent', x: 6.5, y: 10 }] });
  const [tent] = world.props.values();
  addFoe(world, 'rat', 14, 10, { speed: 0 });
  const events = run(world, 0.5, [{ type: COMMAND.USE, targetId: tent.id }]);
  assert.equal(world.night, false);
  assert.ok(!events.some(({ type }) => type === EVENT.SLEPT));
});

test('wounds are kept in the save', () => {
  const world = woundedHero();
  assert.equal(reopen(world, openMap({ party: [HERO] })).host.hero.wounds, world.host.hero.wounds);
});

test('things for the front can be made only once a nest is closed', () => {
  const world = createWorld(openMap({ party: [HERO], props: [{ kind: 'table', x: 6.5, y: 10 }], nests: [{ x: 35, y: 3, health: 9, brood: 1, pace: 1, reward: {} }] }));
  const [table] = world.props.values();
  const index = OFFERS.table.findIndex(({ forFront }) => forFront);
  const { asks, item } = OFFERS.table[index];
  const make = () => run(world, 0.05, [{ type: COMMAND.EXCHANGE, sourceId: table.id, index }]);
  Object.assign(world.host.bag, asks);
  make();
  assert.equal(world.host.bag[item], undefined);
  world.nests[0].closed = true;
  make();
  assert.equal(world.host.bag[item], 1);
});
