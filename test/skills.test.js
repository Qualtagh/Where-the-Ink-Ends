import assert from 'node:assert/strict';
import test from 'node:test';
import { hurt } from '../src/shared/combat.js';
import { COMMAND } from '../src/shared/commands.js';
import { statsOf } from '../src/shared/gear.js';
import { createWorld } from '../src/shared/simulation.js';
import { BRANCHES, gainInsight, isBranchShown, isOpen, isWithinGrasp, pointsLeft, SKILLS } from '../src/shared/skills.js';
import { addFoe, openMap, reopen, run, steer } from './field.js';

const HERO = { kind: 'hero', x: 8, y: 10, weapon: 'sword' };
const PLENTY = 5000;
const learn = (skill) => ({ type: COMMAND.LEARN, skill });
const branch = (name) => BRANCHES.find((each) => each.name === name);

function alone(changes = {}) {
  return createWorld(openMap({ party: [HERO], ...changes }));
}

function settled() {
  return Object.assign(alone(), { flight: { isOver: true, arrivedAt: 0 } });
}

function taught(...skills) {
  const world = settled();
  gainInsight(world, PLENTY);
  run(world, 0.02, skills.map(learn));
  assert.deepEqual(world.host.learned, skills);
  return world;
}

test('a fallen foe brings the party closer to a point, and a fallen person does not', () => {
  const insightFrom = (kind) => {
    const world = alone();
    addFoe(world, kind, 9, 10, { health: 0 });
    run(world, 0.1);
    return world.host.insight;
  };
  assert.ok(insightFrom('hollow') > 0);
  assert.equal(insightFrom('warden'), 0);
});

test('a skill costs a point and asks for the one before it', () => {
  const world = alone();
  run(world, 0.02, [learn('might')]);
  assert.deepEqual(world.host.learned, []);
  gainInsight(world, 20);
  assert.equal(pointsLeft(world.host), 1);
  run(world, 0.02, [learn('quickness')]);
  assert.deepEqual(world.host.learned, []);
  run(world, 0.02, [learn('might')]);
  assert.deepEqual(world.host.learned, ['might']);
  assert.equal(pointsLeft(world.host), 0);
});

test('before the calm land only the first skill of a branch can be learned', () => {
  const rush = (world) => {
    gainInsight(world, PLENTY);
    run(world, 0.02, [learn('might'), learn('quickness')]);
    return world.host.learned;
  };
  assert.deepEqual(rush(alone()), ['might']);
  assert.deepEqual(rush(settled()), ['might', 'quickness']);
});

test('the branch of fire stays hidden until it is found', () => {
  const world = alone();
  assert.equal(isBranchShown(world.host, branch('fire')), false);
  world.host.opened.push('fire');
  assert.equal(isBranchShown(world.host, branch('fire')), true);
});

test('there is a point for every skill and none beyond', () => {
  const world = alone();
  gainInsight(world, PLENTY);
  assert.equal(pointsLeft(world.host), Object.keys(SKILLS).length);
});

test('a book opens the branch of fire', () => {
  const world = alone({ props: [{ kind: 'books', x: 9, y: 10, teaches: 'fire', words: ['fire'] }] });
  assert.equal(isWithinGrasp(world, world.host, 'fireproof'), false);
  const [{ id }] = world.props.values();
  run(world, 1, [{ type: COMMAND.USE, targetId: id }]);
  assert.equal(isWithinGrasp(world, world.host, 'fireproof'), true);
});

test('building something opens the branch of hands, and an animal friend that of beasts', () => {
  const world = alone();
  assert.equal(isOpen(world.host, branch('hands')), false);
  world.host.bag.wall = 1;
  run(world, 0.02, [{ type: COMMAND.BUILD, item: 'wall', x: 10, y: 10 }]);
  assert.equal(isOpen(world.host, branch('hands')), true);
  assert.equal(isOpen(world.host, branch('beasts')), false);
  assert.equal(isOpen(createWorld(openMap()).host, branch('beasts')), true);
});

test('skills change what the party can do', () => {
  assert.ok(statsOf(taught('might').host.hero).attack.total > statsOf(alone().host.hero).attack.total * 1.1);
  assert.ok(taught('hardiness').host.hero.maxHealth > alone().host.hero.maxHealth);
  const walked = (world) => {
    run(world, 2, [{ type: COMMAND.TOGGLE_SNEAK }, steer({ moveX: 1 })]);
    return world.host.hero.x;
  };
  assert.ok(walked(taught('softStep')) > walked(alone()) + 1);
});

test('a heavy blow of one who learned to whirl reaches those behind', () => {
  const lossBehind = (world) => {
    const foe = addFoe(world, 'rhino', 6.8, 10, { speed: 0, charges: false, damage: 0 });
    run(world, 1, [steer({ second: true, aiming: true, aimX: 12 })]);
    run(world, 0.1, [steer({ aiming: true, aimX: 12 })]);
    return foe.maxHealth - foe.health;
  };
  assert.equal(lossBehind(alone()), 0);
  assert.ok(lossBehind(taught('might', 'quickness', 'whirl')) > 0);
});

test('a finger gets the whirl with plain blows, and a mouse does not', () => {
  const lossBehind = (aiming, ...skills) => {
    const world = taught(...skills);
    addFoe(world, 'rhino', 9.2, 10, { speed: 0, charges: false, damage: 0, health: 1000 });
    const behind = addFoe(world, 'rhino', 6.6, 10, { speed: 0, charges: false, damage: 0 });
    run(world, 0.1, [steer({ aiming, autoAttack: true })]);
    return behind.maxHealth - behind.health;
  };
  assert.ok(lossBehind(false, 'might', 'quickness', 'whirl') > 0);
  assert.equal(lossBehind(true, 'might', 'quickness', 'whirl'), 0);
  assert.equal(lossBehind(false, 'might', 'quickness'), 0);
});

test('a finger gets the daze from a carried shield that is not raised, and a mouse does not', () => {
  const dazes = (aiming, gear = { offhand: 'shield' }, x = 9) => {
    const world = taught('hardiness', 'mending', 'parry');
    world.host.hero.gear = gear;
    const foe = addFoe(world, 'hollow', x, 10, { speed: 0 });
    run(world, 0.1, [steer({ aiming, aimX: 12 })]);
    return foe.dazed > 0;
  };
  assert.ok(dazes(false));
  assert.ok(!dazes(true));
  assert.ok(!dazes(false, {}));
  assert.ok(!dazes(false, { offhand: 'shield' }, 7));
});

test('fire hurts less those who learned to bear it', () => {
  const burnt = (world) => {
    hurt(world, world.host.hero, 10, 'fire');
    return world.host.hero.maxHealth - world.host.hero.health;
  };
  const ready = alone();
  gainInsight(ready, PLENTY);
  ready.host.opened.push('fire');
  run(ready, 0.02, [learn('fireproof')]);
  assert.ok(burnt(ready) < burnt(alone()) * 0.6);
});

test('skills last over a saved game', () => {
  const world = taught('hardiness');
  world.host.hero.health = 12;
  const reopened = reopen(world, openMap({ party: [HERO] }));
  assert.deepEqual(reopened.host.learned, ['hardiness']);
  assert.equal(reopened.host.hero.maxHealth, world.host.hero.maxHealth);
  assert.equal(reopened.host.hero.health, 12);
});
