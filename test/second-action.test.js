import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, openMap, run, steer } from './field.js';

const HERO = { kind: 'hero', x: 8, y: 10, weapon: 'sword' };
const second = (changes = {}) => steer({ second: true, aiming: true, ...changes });

function duel(kind, x, { gear = {}, ...changes } = {}, weapon = 'sword') {
  const world = createWorld(openMap({ party: [{ ...HERO, weapon, gear }] }));
  return { world, foe: addFoe(world, kind, x, 10, changes) };
}

test('a raised shield stops blows from the front but not from behind', () => {
  const lossFrom = (x, held) => {
    const { world } = duel('hollow', x, { gear: { offhand: 'shield' }, speed: 0 });
    run(world, 3, [held ? second() : steer({})]);
    return world.host.hero.maxHealth - world.host.hero.health;
  };
  assert.ok(lossFrom(9, true) < lossFrom(9, false) * 0.3);
  assert.ok(lossFrom(7, true) > lossFrom(7, false) * 0.8);
});

test('a shield raised just before a blow dazes the attacker', () => {
  const { world, foe } = duel('hollow', 9, { gear: { offhand: 'shield' }, speed: 0, cooldown: 0.2 });
  run(world, 0.3, [second()]);
  assert.ok(foe.dazed > 0);
});

test('letting go strikes hard only after strength was gathered', () => {
  const lossAfter = (seconds) => {
    const { world, foe } = duel('rhino', 9.5, { speed: 0, charges: false, damage: 0, health: 1000 });
    run(world, seconds, [second({ aimX: 12 })]);
    assert.equal(foe.health, 1000);
    run(world, 0.1, [steer({ aiming: true, aimX: 12 })]);
    return 1000 - foe.health;
  };
  assert.equal(lossAfter(0.2), 0);
  assert.ok(lossAfter(1) > 10);
});

test('a heavy shot goes through several foes', () => {
  const { world } = duel('rhino', 11, { speed: 0, charges: false }, 'bow');
  addFoe(world, 'rhino', 13, 10, { speed: 0, charges: false });
  run(world, 1, [second({ aimX: 20 })]);
  run(world, 0.6, [steer({ aiming: true, aimX: 20 })]);
  assert.ok(world.foes.every(({ health, maxHealth }) => health < maxHealth));
});

test('a bull warns before it slams, and one who steps away is not hurt', () => {
  const lossWhen = (moveX) => {
    const { world } = duel('bull', 10);
    run(world, 1.3, [steer({ moveX })]);
    return world.host.hero.maxHealth - world.host.hero.health;
  };
  assert.ok(lossWhen(0) > 10);
  assert.equal(lossWhen(-1), 0);
});

test('a heavy blow breaks off a slam and gets through the hide of a bull', () => {
  const { world, foe } = duel('bull', 10, { speed: 0, cooldown: 0.4 });
  run(world, 0.8, [second({ aimX: 12 })]);
  assert.ok(foe.slam > 0);
  run(world, 0.1, [steer({ aiming: true, aimX: 12 })]);
  assert.equal(foe.slam, 0);
  assert.ok(foe.maxHealth - foe.health > 12);
  run(world, 0.6);
  assert.equal(world.host.hero.health, world.host.hero.maxHealth);
});

test('blow after heavy blow does not keep a foe dazed', () => {
  const { world, foe } = duel('bull', 9.5, { speed: 0, health: 1000 });
  let dazedFor = 0;
  for (let i = 0; i < 5; i += 1) {
    run(world, 0.75, [second({ aimX: 12 })]);
    dazedFor += foe.dazed > 0 ? 1 : 0;
    run(world, 0.05, [steer({ aiming: true, aimX: 12 })]);
  }
  assert.ok(dazedFor < 3);
});

test('companions step out of a slam', () => {
  const world = createWorld(openMap({ party: [{ ...HERO, x: 3 }, { kind: 'guard', x: 8, y: 10 }] }));
  addFoe(world, 'bull', 10, 10);
  run(world, 1.4);
  assert.equal(world.party[1].health, world.party[1].maxHealth);
});
