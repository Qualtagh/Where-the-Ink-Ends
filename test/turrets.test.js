import assert from 'node:assert/strict';
import test from 'node:test';
import { EVENT } from '../src/shared/commands.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, openMap, run } from './field.js';

const TURRET = { x: 10, y: 9.6 };

function guarded({ foeAt = [18, 10], ...map } = {}) {
  const world = createWorld(openMap({ party: [{ kind: 'hero', x: 3, y: 18 }], turrets: [TURRET], ...map }));
  const foe = addFoe(world, 'rhino', ...foeAt, { speed: 0, charges: false });
  return { world, foe };
}

const shotsOf = (world, seconds = 2) => run(world, seconds).filter(({ type }) => type === EVENT.ARROW).length;
const warden = (x, y) => ({ kind: 'warden', route: [[x, y]], facing: Math.PI / 2 });

test('a turret shoots a foe in the open', () => {
  assert.ok(shotsOf(guarded().world) > 0);
});

test('a turret holds its fire while a peaceful guard stands between it and a foe', () => {
  assert.equal(shotsOf(guarded({ sentries: [warden(14, 10)] }).world), 0);
});

test('a turret holds its fire while a peaceful guard stands behind a foe', () => {
  assert.equal(shotsOf(guarded({ sentries: [warden(21, 10)] }).world), 0);
});

test('a turret holds its fire while one of the party stands before a foe', () => {
  assert.equal(shotsOf(guarded({ party: [{ kind: 'hero', x: 14, y: 10 }] }).world), 0);
});

test('a turret shoots another foe when the nearest one is behind a person', () => {
  const { world } = guarded({ sentries: [warden(14, 10)] });
  const other = addFoe(world, 'rhino', 10, 19, { speed: 0, charges: false });
  run(world, 2);
  assert.ok(other.health < other.maxHealth);
});

function struckByArrow(map) {
  const { world: other } = guarded();
  run(other, 0.05);
  const world = createWorld(openMap({ party: [{ kind: 'hero', x: 3, y: 18 }], ...map }));
  world.shots.push(other.shots[0]);
  run(world, 1);
  return world;
}

test('nobody blames the party for a guard struck by the arrow of a turret', () => {
  const world = struckByArrow({ sentries: [warden(14, 10)] });
  const [guard] = world.foes;
  assert.ok(guard.health < guard.maxHealth);
  assert.equal(world.grudge, null);
  assert.equal(guard.awake, false);
});

test('nobody blames the party for goods struck by the arrow of a turret', () => {
  const world = struckByArrow({ props: [{ kind: 'crate', x: 14, y: 10, owned: true }], sentries: [warden(14, 6)] });
  const [crate] = world.props.values();
  assert.ok(crate.health < crate.maxHealth);
  assert.equal(world.grudge, null);
});
