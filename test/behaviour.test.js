import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, ORDER } from '../src/shared/commands.js';
import { ignite, setSolid } from '../src/shared/props.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, aloneWith, distance, FRAME, openMap, run, steer } from './field.js';

test('companions do not run off to a foe far from the hero', () => {
  const world = createWorld(openMap());
  const [hero, guard] = aloneWith(world, 'hero', 'guard');
  addFoe(world, 'rhino', 14, 10, { speed: 0, charges: false });
  run(world, 3);
  assert.ok(distance(guard, hero) < 4);
});

test('companions break off a fight when the hero leaves', () => {
  const world = createWorld(openMap({ width: 80 }));
  const [hero, guard] = aloneWith(world, 'hero', 'guard');
  addFoe(world, 'rhino', 8, 10, { speed: 0, charges: false, health: 1e6, damage: 0 });
  run(world, 2);
  run(world, 6, [steer({ moveX: 1 })]);
  assert.ok(distance(guard, hero) < 8);
});

test('a companion comes to help a friend beaten by a crowd', () => {
  const world = createWorld(openMap());
  const [hero, guard] = aloneWith(world, 'hero', 'guard');
  Object.assign(hero, { x: 10, y: 10, health: 1e6 });
  Object.assign(guard, { x: 17, y: 10, order: { type: ORDER.STAY, x: 17, y: 10 } });
  for (let i = 0; i < 16; i += 1) addFoe(world, 'rat', 9 - (i % 4) * 0.3, 9 + i * 0.1, { damage: 0.1 });
  run(world, 3);
  assert.equal(world.foes.length, 0);
});

test('a companion keeps away from a foe only with a weapon that reaches it from there', () => {
  const farthestFrom = (weapon) => {
    const world = createWorld(openMap({ party: [{ kind: 'hero', x: 5, y: 10 }, { kind: 'scribe', x: 6, y: 10, weapon }] }));
    const foe = addFoe(world, 'rhino', 7, 10, { speed: 0, charges: false, damage: 0, health: 1e6 });
    run(world, 2);
    let farthest = 0;
    for (let i = 0; i < 180; i += 1) {
      run(world, FRAME);
      farthest = Math.max(farthest, distance(world.party[1], foe));
    }
    return farthest;
  };
  assert.ok(farthestFrom('fists') < 2);
  assert.ok(farthestFrom('bow') > 3);
});

test('a badly hurt companion hides behind the hero', () => {
  const world = createWorld(openMap());
  const [hero, guard] = aloneWith(world, 'hero', 'guard');
  Object.assign(hero, { x: 10, y: 10, health: 1e6 });
  Object.assign(guard, { x: 12, y: 10, health: 5 });
  const foe = addFoe(world, 'hollow', 14.5, 10, { speed: 0, damage: 0 });
  run(world, 2);
  assert.ok(distance(guard, foe) > distance(hero, foe));
});

test('the cat leaves big foes alone', () => {
  const world = createWorld(openMap());
  aloneWith(world, 'hero', 'cat');
  const rhino = addFoe(world, 'rhino', 9, 10, { speed: 0, damage: 0 });
  run(world, 3);
  assert.equal(rhino.health, rhino.maxHealth);
});

test('a lone rat keeps its distance and a pack does not', () => {
  const nearestAfter = (count) => {
    const world = createWorld(openMap());
    const [hero] = aloneWith(world, 'hero');
    Object.assign(hero, { x: 8, y: 10, health: 1e6 });
    for (let i = 0; i < count; i += 1) addFoe(world, 'rat', 18, 9 + i * 0.4, { damage: 0 });
    run(world, 4);
    return Math.min(...world.foes.map((foe) => distance(foe, hero)));
  };
  assert.ok(nearestAfter(1) > 4);
  assert.ok(nearestAfter(6) < 2);
});

test('a foe that loses the party searches for a while and then goes home', () => {
  const world = createWorld(openMap({ width: 60, height: 40, walls: [[14, 14, 15, 26]] }));
  const [hero] = aloneWith(world, 'hero');
  Object.assign(hero, { x: 16.5, y: 20 });
  const foe = addFoe(world, 'spider', 24, 20, { nest: { x: 50, y: 20, left: 0 }, damage: 0 });
  run(world, 0.5);
  Object.assign(hero, { x: 2, y: 38 });
  world.host.sneaking = true;
  run(world, 3.5);
  assert.ok(foe.x < 24 && foe.interest > 0);
  run(world, 10);
  assert.ok(foe.gone || foe.x > 30);
});

function countTurnsBack(world, foe, seconds) {
  let turns = 0;
  for (let time = 0; time < seconds; time += FRAME) {
    const before = foe.aim;
    run(world, FRAME);
    if (Math.cos(foe.aim - before) < 0) turns += 1;
  }
  return turns;
}

test('a lone rat stands and watches instead of turning back and forth', () => {
  const world = createWorld(openMap());
  const [hero] = aloneWith(world, 'hero');
  Object.assign(hero, { x: 8, y: 10 });
  const rat = addFoe(world, 'rat', 12, 10);
  assert.ok(countTurnsBack(world, rat, 10) < 5);
});

test('foes that search do not turn back and forth', () => {
  for (const kind of ['rat', 'hollow']) {
    const world = createWorld(openMap({ width: 60, height: 40, walls: [[14, 14, 15, 26]] }));
    const [hero] = aloneWith(world, 'hero');
    Object.assign(hero, { x: 16.5, y: 20 });
    const foe = addFoe(world, kind, 24, 20, { nest: { x: 50, y: 20, left: 0 }, damage: 0, patience: 25 });
    run(world, 0.5);
    Object.assign(hero, { x: 2, y: 38 });
    world.host.sneaking = true;
    assert.ok(countTurnsBack(world, foe, 15) < 5);
  }
});

test('a raiding rat does not waver between the beacon and whoever stands in its way', () => {
  const world = createWorld(openMap({ props: [{ kind: 'beacon', x: 5, y: 10 }] }));
  const [hero] = aloneWith(world, 'hero');
  Object.assign(hero, { x: 9, y: 10, health: 1e6 });
  const [{ id }] = world.props.values();
  const rat = addFoe(world, 'rat', 15, 10, { nest: undefined, raids: id });
  assert.ok(countTurnsBack(world, rat, 10) < 5);
});

test('a rhino charges faster than it walks', () => {
  const world = createWorld(openMap());
  const [hero] = aloneWith(world, 'hero');
  Object.assign(hero, { x: 8, y: 10 });
  const rhino = addFoe(world, 'rhino', 14, 10);
  run(world, 1.3);
  assert.ok(14 - rhino.x > rhino.speed * 1.3);
  assert.ok(hero.health < hero.maxHealth);
});

test('a rhino hits harder at the end of its run than when it stands beside its prey', () => {
  const firstLossFrom = (x) => {
    const world = createWorld(openMap());
    const [hero] = aloneWith(world, 'hero');
    Object.assign(hero, { x: 8, y: 10 });
    addFoe(world, 'rhino', x, 10);
    while (hero.health === hero.maxHealth && world.time < 5) run(world, FRAME);
    return hero.maxHealth - hero.health;
  };
  assert.ok(firstLossFrom(14) > firstLossFrom(9) * 1.5);
});

test('foes do not follow the party into the firelight', () => {
  const world = createWorld(openMap({ fires: [{ x: 5, y: 10, light: 6 }] }));
  aloneWith(world, 'hero');
  const foe = addFoe(world, 'hollow', 14, 10, { nest: { x: 30, y: 10, left: 0 } });
  run(world, 5);
  assert.ok(foe.x > 11);
});

test('a foe waits at the rim of the firelight while one it hunts steps in and out', () => {
  const world = createWorld(openMap({ fires: [{ x: 5, y: 10, light: 3 }] }));
  const [hero] = aloneWith(world, 'hero');
  Object.assign(hero, { x: 7.8, y: 10, health: 1e6 });
  const foe = addFoe(world, 'spider', 12, 10, { nest: { x: 30, y: 10, left: 0 } });
  let turns = 0;
  for (let i = 0; i < 10; i += 1) {
    hero.x = i % 2 === 0 ? 7.8 : 8.2;
    turns += countTurnsBack(world, foe, 1);
  }
  assert.ok(turns < 3);
  assert.ok(distance(foe, hero) < 3);
});

test('a foe caught in the firelight steps out of it', () => {
  const world = createWorld(openMap({ fires: [{ x: 5, y: 10, light: 6 }] }));
  aloneWith(world, 'hero');
  const foe = addFoe(world, 'hollow', 9, 10);
  run(world, 3);
  assert.ok(distance(foe, { x: 5, y: 10 }) > 6);
});

function postedGuard(world, x) {
  const [, guard] = aloneWith(world, 'hero', 'guard');
  guard.order = { type: ORDER.STAY, x, y: 10 };
  run(world, 5);
  return guard;
}

test('a companion goes to its post and waits there', () => {
  const world = createWorld(openMap());
  const guard = postedGuard(world, 20);
  run(world, 5);
  assert.equal(guard.order.type, ORDER.STAY);
  assert.ok(Math.abs(guard.x - 20) < 1);
});

test('a waiting companion joins the hero who passes by', () => {
  const world = createWorld(openMap());
  const guard = postedGuard(world, 16);
  run(world, 3, [steer({ moveX: 1 })]);
  assert.equal(guard.order.type, ORDER.FOLLOW);
});

test('a companion waiting beside the hero stays while he stands there', () => {
  const world = createWorld(openMap());
  const guard = postedGuard(world, world.host.hero.x + 1.5);
  run(world, 2);
  assert.equal(guard.order.type, ORDER.STAY);
});

test('a waiting companion keeps waiting however far the hero goes', () => {
  const world = createWorld(openMap({ width: 90 }));
  const guard = postedGuard(world, 1);
  run(world, 6, [steer({ moveX: 1 })]);
  assert.ok(distance(world.host.hero, guard) > 25);
  assert.equal(guard.order.type, ORDER.STAY);
});

test('the former hero follows the member the player switches to', () => {
  const world = createWorld(openMap({ width: 80 }));
  const [hero, guard] = aloneWith(world, 'hero', 'guard');
  run(world, 5, [{ type: COMMAND.PLAY, slot: 1 }, steer({ moveX: 1 })]);
  assert.equal(world.host.hero, guard);
  assert.ok(guard.x > 20);
  assert.ok(distance(hero, guard) < 8);
});

test('control passes to a standing member when the hero falls', () => {
  const world = createWorld(openMap());
  const [hero, guard] = aloneWith(world, 'hero', 'guard');
  hero.health = 0;
  run(world, 1.5);
  assert.equal(world.host.hero, guard);
});

test('a nest shot from afar wakes and sends its brood', () => {
  const world = createWorld(openMap({ width: 60, nests: [{ x: 20, y: 10, health: 60, brood: 5, pace: 0.1 }] }));
  const [hero] = aloneWith(world, 'hero');
  Object.assign(hero, { x: 7, y: 10 });
  run(world, 1);
  assert.equal(world.nests[0].awake, false);
  run(world, 1.5, [steer({ attack: true })]);
  assert.ok(world.foes.length > 0);
});

function wallAcross(x, height, kind = 'wall') {
  return Array.from({ length: height }, (_, y) => ({ kind: y === 10 ? kind : 'wall', x: x + 0.5, y: y + 0.5 }));
}

function besiegedHero(kind, props) {
  const world = createWorld(openMap({ props }));
  const [hero] = aloneWith(world, 'hero');
  Object.assign(hero, { x: 8, y: 10.5, health: 1e6 });
  const foe = addFoe(world, kind, 17, 10.5);
  return { world, hero, foe };
}

test('a rhino breaks through a wall that shuts it out', () => {
  const { world, hero, foe } = besiegedHero('rhino', wallAcross(12, 20));
  run(world, 10);
  assert.ok(world.props.size < 20);
  assert.ok(distance(foe, hero) < 2);
});

for (const kind of ['rhino', 'hollow']) {
  test(`a ${kind} breaks down a closed door`, () => {
    const { world, hero, foe } = besiegedHero(kind, wallAcross(12, 20, 'door'));
    const [door] = [...world.props.values()].filter((prop) => prop.kind === 'door');
    setSolid(world, door, true);
    run(world, 12);
    assert.equal(world.props.has(door.id), false);
    assert.equal(world.props.size, 19);
    assert.ok(distance(foe, hero) < 2);
  });
}

test('a foe walks around a short wall instead of breaking it', () => {
  const { world, hero, foe } = besiegedHero('rhino', wallAcross(12, 20).slice(9, 12));
  run(world, 8);
  assert.equal(world.props.size, 3);
  assert.ok([...world.props.values()].every(({ health, maxHealth }) => health === maxHealth));
  assert.ok(distance(foe, hero) < 2);
});

test('a foe does not see a way through a secret door', () => {
  const { world } = besiegedHero('rhino', wallAcross(12, 20).map((tile) => ({ ...tile, kind: 'secretDoor' })));
  run(world, 8);
  assert.equal(world.props.size, 20);
});

function lossThroughWall(kind, changes) {
  const world = createWorld(openMap({ walls: [[10, 0, 10.5, 20]] }));
  const [hero] = aloneWith(world, 'hero');
  Object.assign(hero, { x: 9.75, y: 10 });
  addFoe(world, kind, 10.75, 10, changes);
  run(world, 3);
  return hero.maxHealth - hero.health;
}

test('a foe does not bite through a wall', () => {
  assert.equal(lossThroughWall('spider'), 0);
});

function lossOfFoeBehindWall(kind, ...commands) {
  const world = createWorld(openMap({ walls: [[10, 0, 10.5, 20]] }));
  [world.host.hero] = aloneWith(world, kind);
  Object.assign(world.host.hero, { x: 9.75, y: 10 });
  const foe = addFoe(world, 'rhino', 10.75, 10, { speed: 0, charges: false });
  world.host.bag.sword = 1;
  run(world, 2, [...commands, steer({ attack: true, aimX: 12 })]);
  return foe.maxHealth - foe.health;
}

test('a sword does not reach a foe through a wall', () => {
  assert.equal(lossOfFoeBehindWall('hero', { type: COMMAND.EQUIP, slot: 0, item: 'sword' }), 0);
});

test('fangs do not reach a foe through a wall', () => {
  assert.equal(lossOfFoeBehindWall('dog'), 0);
});

test('the bull\'s blow does not reach through a wall', () => {
  assert.equal(lossThroughWall('bull', { slam: 0.1 }), 0);
});

for (const kind of ['rat', 'hollow']) {
  test(`a ${kind} does not break a wall`, () => {
    const { world } = besiegedHero(kind, wallAcross(12, 20));
    run(world, 8);
    assert.equal(world.props.size, 20);
    assert.ok([...world.props.values()].every(({ health, maxHealth }) => health === maxHealth));
  });
}

function burningStumps(...spots) {
  const world = createWorld(openMap({ props: spots.map(([x, y]) => ({ kind: 'stump', x, y })) }));
  for (const prop of world.props.values()) {
    prop.health = 1e6;
    ignite(world, prop);
  }
  return world;
}

test('a companion goes around a fire on its way', () => {
  const world = burningStumps([12, 9], [12, 10], [12, 11]);
  const guard = postedGuard(world, 18);
  assert.equal(guard.health, guard.maxHealth);
  assert.ok(distance(guard, { x: 18, y: 10 }) < 1);
});

test('a companion steps out of a fire that starts beside it', () => {
  const world = burningStumps([12, 10]);
  const [hero, guard] = aloneWith(world, 'hero', 'guard');
  Object.assign(hero, { x: 14.5, y: 10 });
  Object.assign(guard, { x: 12.6, y: 10, order: { type: ORDER.STAY, x: 12.6, y: 10 }, mends: 0 });
  run(world, 4);
  assert.ok(guard.health >= guard.maxHealth - 1);
  assert.ok(distance(guard, { x: 12, y: 10 }) > 0.9);
});

test('a companion keeps out of a fire where it would rest beside the hero', () => {
  const world = burningStumps([12, 10]);
  const [hero, guard] = aloneWith(world, 'hero', 'guard');
  Object.assign(hero, { x: 13.6, y: 11.2 });
  guard.mends = 0;
  run(world, 6);
  assert.equal(guard.health, guard.maxHealth);
  assert.ok(distance(guard, hero) < 4);
});

test('a companion goes around a fire to reach a foe', () => {
  const world = burningStumps([12, 10]);
  const [hero, guard] = aloneWith(world, 'hero', 'guard');
  Object.assign(hero, { x: 9.5, y: 10 });
  Object.assign(guard, { x: 9, y: 10, mends: 0 });
  const foe = addFoe(world, 'rhino', 13.2, 10, { speed: 0, charges: false, damage: 0, health: 1e6, maxHealth: 1e6 });
  run(world, 5);
  assert.equal(guard.health, guard.maxHealth);
  assert.ok(foe.health < foe.maxHealth);
});

test('a companion returns to its post once the fire there is out', () => {
  const world = createWorld(openMap({ props: [{ kind: 'fern', x: 20, y: 10 }] }));
  const guard = postedGuard(world, 20);
  ignite(world, [...world.props.values()][0]);
  run(world, 1);
  assert.ok(distance(guard, { x: 20, y: 10 }) > 0.9);
  run(world, 3);
  assert.ok(distance(guard, { x: 20, y: 10 }) < 0.6);
});
