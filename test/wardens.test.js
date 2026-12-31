import assert from 'node:assert/strict';
import test from 'node:test';
import { hurt } from '../src/shared/combat.js';
import { GRUDGE } from '../src/shared/goodwill.js';
import { createWorld } from '../src/shared/simulation.js';
import { isWary, strikeInPassing } from '../src/shared/wardens.js';
import { addFoe, distance, openMap, run } from './field.js';

const POST = [20, 10];
const INSIDE = [16, 10];
const OUTSIDE = [10, 10];
const YARD = { left: 14, top: 4, rows: Array.from({ length: 12 }, () => '.'.repeat(12)) };

function guarded({ hero = [3, 18], grudge = null, posts = [POST] } = {}) {
  const sentries = posts.map((at) => ({ kind: 'warden', route: [at], facing: Math.PI, watch: 12 }));
  const world = createWorld(openMap({ party: [{ kind: 'hero', x: hero[0], y: hero[1] }], places: [{ name: 'yard', plan: YARD, props: [], sentries, chambers: [] }] }));
  world.grudge = grudge;
  return { world, warden: world.foes[0] };
}

const rat = (world, x, y, changes) => addFoe(world, 'rat', x, y, { speed: 0, interest: 0, nest: { x, y: y + 9, left: 0 }, ...changes });

test('a guard drives off a beast inside the place it guards and returns to its post', () => {
  const { world, warden } = guarded();
  rat(world, 15, 14);
  run(world, 8);
  assert.deepEqual(world.foes, [warden]);
  assert.ok(distance(warden, { x: POST[0], y: POST[1] }) < 1);
});

test('a guard leaves alone a beast that stays far from its place', () => {
  const { world } = guarded();
  const far = rat(world, 5, 4, { nest: { x: 60, y: 4, left: 0 } });
  run(world, 3);
  assert.equal(far.health, far.maxHealth);
});

test('a beast bites back at the guard who fights it', () => {
  const { world, warden } = guarded();
  addFoe(world, 'rhino', 17, 10, { interest: 0, nest: { x: 17, y: 19, left: 0 } });
  run(world, 6);
  assert.ok(warden.health < warden.maxHealth);
});

test('a guard on its way strikes what comes within reach', () => {
  const { world, warden } = guarded();
  const near = addFoe(world, 'rhino', 21, 10, { speed: 0, charges: false });
  run(world, 0.05);
  near.health = near.maxHealth;
  Object.assign(warden, { x: 20, y: 10, cooldown: 0 });
  strikeInPassing(world, warden);
  assert.ok(near.health < near.maxHealth && warden.cooldown > 0);
});

test('a guard leaves alone a gentle soldier of the ruin inside the place it guards', () => {
  const { world } = guarded();
  const gentle = addFoe(world, 'brother', 17, 10, { interest: 0 });
  run(world, 3);
  assert.equal(gentle.health, gentle.maxHealth);
});

test('nobody blames the party for a guard who falls to beasts', () => {
  const { world, warden } = guarded({ hero: INSIDE, posts: [POST, [23, 10]] });
  hurt(world, warden, 1000, undefined, rat(world, 24, 14));
  run(world, 1);
  assert.equal(world.foes.filter(({ kind }) => kind === 'warden').length, 1);
  assert.equal(world.grudge, null);
});

test('guards with a grudge attack whoever enters their place and leave alone those outside', () => {
  const attacksAt = (hero) => {
    const { world, warden } = guarded({ hero, grudge: GRUDGE.WRONG });
    run(world, 3);
    return warden.awake;
  };
  assert.equal(attacksAt(INSIDE), true);
  assert.equal(attacksAt(OUTSIDE), false);
});

test('a guard with a grudge fights back when it is struck from outside', () => {
  const { world, warden } = guarded({ hero: OUTSIDE, grudge: GRUDGE.WRONG });
  hurt(world, warden, 1);
  run(world, 0.1);
  assert.equal(warden.awake, true);
});

test('a guard calms down once those it chased are outside its place', () => {
  const { world, warden } = guarded({ hero: OUTSIDE, grudge: GRUDGE.WRONG });
  Object.assign(warden, { damage: 0, speed: 0 });
  hurt(world, warden, 1);
  run(world, warden.patience + 1);
  assert.equal(warden.awake, false);
});

test('a guard is wary only of those it would attack where they stand', () => {
  const waryOf = (hero, grudge) => {
    const { world, warden } = guarded({ hero, grudge });
    return isWary(world, warden);
  };
  assert.deepEqual([waryOf(INSIDE, GRUDGE.WRONG), waryOf(OUTSIDE, GRUDGE.WRONG), waryOf(INSIDE, null)], [true, false, false]);
});
