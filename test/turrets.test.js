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

test('nobody blames the party for a guard struck by the arrow of a turret', () => {
  const { world } = guarded({ sentries: [warden(14, 10)] });
  const guard = world.foes.find(({ kind }) => kind === 'warden');
  run(world, 1.5);
  assert.ok(guard.health < guard.maxHealth);
  assert.equal(world.grudge, null);
  assert.equal(guard.awake, false);
});

test('nobody blames the party for goods struck by the arrow of a turret', () => {
  const { world } = guarded({ props: [{ kind: 'crate', x: 14, y: 10, owned: true }], sentries: [warden(14, 6)] });
  run(world, 1.5);
  const [crate] = world.props.values();
  assert.ok(crate.health < crate.maxHealth);
  assert.equal(world.grudge, null);
});
