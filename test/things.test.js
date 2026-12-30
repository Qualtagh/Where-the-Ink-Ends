import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, EVENT } from '../src/shared/commands.js';
import { isSolid } from '../src/shared/grid.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, aloneWith, openMap, run, steer } from './field.js';

function worldWith(prop, weapon) {
  const world = createWorld(openMap({ props: [{ x: 7, y: 10, ...prop }] }));
  aloneWith(world, 'hero');
  Object.assign(world.hero, { x: 6, y: 10 });
  if (weapon) {
    world.bag[weapon] = 1;
    run(world, 0.01, [{ type: COMMAND.EQUIP, slot: 0, item: weapon }]);
  }
  return world;
}

const only = (world) => [...world.props.values()][0];
const attackThing = steer({ aimX: 7, aimY: 10, attack: true });

test('an axe fells a tree into a stump, opens the way and yields wood', () => {
  const world = worldWith({ kind: 'pine' }, 'axe');
  run(world, 0.9, [attackThing]);
  assert.equal(only(world).kind, 'stump');
  run(world, 2, [steer({})]);
  assert.ok(world.bag.wood > 0);
});

test('an arrow sticks in a tree without hurting it', () => {
  const world = worldWith({ kind: 'pine' });
  const events = run(world, 0.5, [attackThing]);
  assert.equal(only(world).health, only(world).maxHealth);
  assert.ok(events.some(({ type }) => type === EVENT.ARROW_STUCK));
});

test('an arrow breaks a vase', () => {
  const world = worldWith({ kind: 'vase' });
  run(world, 0.5, [attackThing]);
  assert.equal(world.props.size, 0);
});

test('fire burns a tree but not a brick wall', () => {
  const tree = worldWith({ kind: 'pine' }, 'wand');
  const wall = worldWith({ kind: 'wall' }, 'wand');
  for (const world of [tree, wall]) run(world, 10, [attackThing]);
  assert.notEqual(only(tree)?.kind, 'pine');
  assert.equal(only(wall).health, only(wall).maxHealth);
});

test('a pickaxe opens a gap in a brick wall', () => {
  const world = worldWith({ kind: 'wall' }, 'pickaxe');
  assert.ok(isSolid(world.map.grid, 7, 10));
  run(world, 4, [attackThing]);
  assert.ok(!isSolid(world.map.grid, 7, 10));
});

test('a burning oil barrel explodes and hurts foes around it', () => {
  const world = worldWith({ kind: 'barrel' }, 'wand');
  Object.assign(world.hero, { x: 1, y: 10 });
  const foe = addFoe(world, 'rhino', 9.5, 10, { speed: 0, charges: false });
  run(world, 2.5, [attackThing]);
  assert.equal(world.props.size, 0);
  assert.ok(foe.health < foe.maxHealth);
});

test('one thing removed from shared ground leaves the other solid', () => {
  const world = createWorld(openMap({ props: [{ kind: 'rock', x: 7, y: 10 }, { kind: 'pine', x: 7, y: 10 }] }));
  aloneWith(world, 'hero');
  Object.assign(world.hero, { x: 5.5, y: 10 });
  world.bag.axe = 1;
  run(world, 3, [{ type: COMMAND.EQUIP, slot: 0, item: 'axe' }, attackThing]);
  assert.ok(isSolid(world.map.grid, 7, 9.8));
});

test('the hero walks to a chest, opens it and the loot flies into the bag', () => {
  const world = createWorld(openMap({ props: [{ kind: 'chest', x: 14, y: 10, holds: { trident: 1 } }] }));
  aloneWith(world, 'hero');
  run(world, 4, [{ type: COMMAND.USE, targetId: only(world).id }]);
  assert.equal(only(world).opened, true);
  assert.equal(world.bag.trident, 1);
});

test('walking cancels an errand', () => {
  const world = createWorld(openMap({ props: [{ kind: 'chest', x: 20, y: 10, holds: {} }] }));
  aloneWith(world, 'hero');
  run(world, 0.3, [{ type: COMMAND.USE, targetId: only(world).id }]);
  run(world, 4, [steer({ moveX: -1 })]);
  assert.equal(only(world).opened, false);
});

test('a chosen companion fetches a herb', () => {
  const world = createWorld(openMap({ props: [{ kind: 'herb', x: 16, y: 10 }] }));
  aloneWith(world, 'hero', 'guard');
  run(world, 4, [{ type: COMMAND.FETCH, targetId: only(world).id }]);
  assert.equal(world.bag.herb, 1);
});

test('a closed door blocks the way and an open one does not', () => {
  const world = createWorld(openMap({ props: [{ kind: 'door', x: 8, y: 10 }] }));
  aloneWith(world, 'hero');
  const door = only(world);
  run(world, 2, [{ type: COMMAND.USE, targetId: door.id }]);
  assert.ok(isSolid(world.map.grid, 8, 10));
  run(world, 1, [{ type: COMMAND.USE, targetId: door.id }]);
  assert.ok(!isSolid(world.map.grid, 8, 10));
});

test('changing weapons puts the old one into the bag', () => {
  const world = worldWith({ kind: 'rock' }, 'axe');
  assert.equal(world.hero.weapon, 'axe');
  assert.deepEqual(world.bag, { bow: 1 });
});

test('an animal cannot take a weapon', () => {
  const world = createWorld(openMap());
  world.bag.axe = 1;
  run(world, 0.1, [{ type: COMMAND.EQUIP, slot: 3, item: 'axe' }]);
  assert.equal(world.bag.axe, 1);
});

test('eating heals the most hurt member and uses the food up', () => {
  const world = createWorld(openMap());
  world.bag.herb = 1;
  world.party[1].health = 10;
  run(world, 0.1, [{ type: COMMAND.EAT }]);
  assert.ok(world.party[1].health >= 20);
  assert.deepEqual(world.bag, {});
});

test('a potion revives a fallen friend and a herb does not', () => {
  const world = createWorld(openMap());
  aloneWith(world, 'hero', 'guard');
  world.hero.health = 10;
  Object.assign(world.party[1], { x: 30, health: 0 });
  world.bag = { herb: 1 };
  run(world, 0.1, [{ type: COMMAND.EAT }]);
  assert.equal(world.party[1].health, 0);
  assert.ok(world.hero.health >= 20);
  world.bag.potion = 1;
  run(world, 0.1, [{ type: COMMAND.EAT }]);
  assert.ok(world.party[1].health > 0);
});

test('a nest whose brood is beaten closes and leaves its reward', () => {
  const world = createWorld(openMap({ nests: [{ x: 12, y: 10, health: 60, brood: 4, pace: 0.1, reward: { crossbow: 1 } }] }));
  Object.assign(world.hero, { damage: 50, health: 1e6, maxHealth: 1e6 });
  run(world, 1);
  for (const foe of world.foes) foe.health = 0;
  run(world, 6, [steer({ moveX: 1 })]);
  assert.equal(world.nests[0].closed, true);
  assert.equal(world.bag.crossbow, 1);
});
