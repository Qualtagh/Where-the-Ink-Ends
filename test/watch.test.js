import assert from 'node:assert/strict';
import test from 'node:test';
import { hurt } from '../src/shared/combat.js';
import { COMMAND, EVENT } from '../src/shared/commands.js';
import { isLost } from '../src/shared/search.js';
import { createWorld } from '../src/shared/simulation.js';
import { aloneWith, distance, openMap, run, steer } from './field.js';

const SNEAK = { type: COMMAND.TOGGLE_SNEAK };
const EAST = 0;
const WEST = Math.PI;

function watched({ at = [14, 10], facing = WEST, hero = [8, 10], party = ['hero'], ...map } = {}) {
  const world = createWorld(openMap({ sentries: [{ kind: 'hollow', route: [at], facing }], ...map }));
  aloneWith(world, ...party);
  Object.assign(world.host.hero, { x: hero[0], y: hero[1] });
  return { world, sentry: world.foes[0] };
}

const alarms = (events) => events.filter(({ type }) => type === EVENT.ALARM).length;

test('a sentry raises the alarm over a stranger in plain view', () => {
  const { world, sentry } = watched();
  assert.equal(alarms(run(world, 3)), 1);
  assert.equal(sentry.awake, true);
});

test('a sentry raises no alarm over one who stands in the firelight', () => {
  const { world } = watched({ fires: [{ x: 7, y: 10, light: 3 }] });
  assert.equal(alarms(run(world, 5)), 0);
});

test('a sentry does not see behind its back', () => {
  const { world, sentry } = watched({ facing: EAST });
  run(world, 6);
  assert.equal(sentry.awake, false);
});

test('a sentry does not see through a wall', () => {
  const { world, sentry } = watched({ walls: [[11, 6, 12, 14]] });
  run(world, 6);
  assert.equal(sentry.awake, false);
});

test('a glimpse makes a sentry suspicious and is then forgotten', () => {
  const { world, sentry } = watched();
  run(world, 0.5);
  assert.ok(sentry.notice > 0);
  world.host.hero.y = 1;
  run(world, 5);
  assert.equal(sentry.notice, 0);
  assert.equal(sentry.awake, false);
});

test('steps behind a sentry are heard unless the hero sneaks', () => {
  const passBehind = (...commands) => {
    const { world, sentry } = watched({ facing: EAST, hero: [11.5, 5] });
    run(world, 2.5, [...commands, steer({ moveY: 1 })]);
    return sentry.notice > 0 || sentry.awake;
  };
  assert.equal(passBehind(), true);
  assert.equal(passBehind(SNEAK), false);
});

test('a fern hides only one who sneaks', () => {
  const lieInFern = (...commands) => {
    const { world, sentry } = watched({ props: [{ kind: 'fern', x: 8, y: 10 }] });
    run(world, 4, commands);
    return sentry.awake;
  };
  assert.equal(lieInFern(), true);
  assert.equal(lieInFern(SNEAK), false);
});

test('a sneaking party moves slower and sneaks until told otherwise', () => {
  const walked = (...commands) => {
    const world = createWorld(openMap());
    const start = world.host.hero.x;
    run(world, 2, [...commands, steer({ moveX: 1 })]);
    return world.host.hero.x - start;
  };
  assert.ok(walked(SNEAK) < walked() * 0.6);
  assert.ok(walked(SNEAK, SNEAK) > walked(SNEAK) * 1.5);
});

test('a sword fells an unsuspecting sentry in one blow but not an alarmed one', () => {
  const strikeOnce = (changes) => {
    const { world, sentry } = watched({ at: [9.2, 10], facing: EAST });
    Object.assign(sentry, { speed: 0, damage: 0, ...changes });
    world.host.bag.sword = 1;
    run(world, 0.2, [{ type: COMMAND.EQUIP, slot: 0, item: 'sword' }, steer({ attack: true })]);
    return sentry.health;
  };
  assert.equal(strikeOnce({}), 0);
  assert.ok(strikeOnce({ awake: true, interest: 60 }) > 0);
});

test('a sentry that survives a blow raises the alarm for those around it', () => {
  const { world, sentry } = watched({
    facing: EAST, sentries: [{ kind: 'hollow', route: [[14, 10]], facing: EAST }, { kind: 'hollow', route: [[22, 10]], facing: EAST }],
  });
  run(world, 1, [steer({ attack: true })]);
  assert.ok(sentry.health > 0 && sentry.health < sentry.maxHealth);
  assert.ok(world.foes.every(({ awake }) => awake));
});

test('an alarmed sentry raises a shield that softens blows, and lowers it back at its post', () => {
  const lossWhen = (awake) => {
    const { world, sentry } = watched({ at: [20, 10], facing: EAST });
    sentry.notice = 0.9;
    if (awake) sentry.provoked = true;
    run(world, 0.02);
    const before = sentry.health;
    hurt(world, sentry, 5);
    return { loss: before - sentry.health, sentry, world };
  };
  const ready = lossWhen(true);
  assert.ok(ready.loss < lossWhen(false).loss / 2);
  assert.ok(ready.sentry.gear.offhand);
  run(ready.world, 12);
  assert.equal(ready.sentry.awake, false);
  assert.equal(ready.sentry.gear.offhand, undefined);
});

test('a sentry that has begun to notice is not surprised by a blow', () => {
  const lossAt = (notice) => {
    const { world, sentry } = watched({ facing: EAST });
    sentry.notice = notice;
    hurt(world, sentry, 1);
    return sentry.maxHealth - sentry.health;
  };
  assert.ok(lossAt(0) > lossAt(0.9) * 2);
});

test('a sentry that sees another fall raises the alarm and one looking away does not', () => {
  const wakesWhenFacing = (facing) => {
    const { world } = watched({
      hero: [2, 18], sentries: [{ kind: 'hollow', route: [[14, 10]], facing: EAST }, { kind: 'hollow', route: [[19, 10]], facing }],
    });
    const [fallen, witness] = world.foes;
    fallen.health = 0;
    run(world, 0.2);
    return witness.awake;
  };
  assert.equal(wakesWhenFacing(WEST), true);
  assert.equal(wakesWhenFacing(EAST), false);
});

test('an explosion alarms sentries out of its reach', () => {
  const { world, sentry } = watched({ at: [20, 10], facing: EAST });
  world.host.bag.bomb = 1;
  run(world, 1.5, [steer({ aimX: 13, aimY: 10 }), { type: COMMAND.APPLY, item: 'bomb' }]);
  assert.equal(sentry.awake, true);
  assert.equal(sentry.health, sentry.maxHealth);
});

test('companions leave a sentry alone', () => {
  const { world, sentry } = watched({ facing: EAST, hero: [10, 10], party: ['hero', 'guard'] });
  Object.assign(world.party[1], { x: 9, y: 10 });
  run(world, 2, [SNEAK]);
  assert.equal(sentry.health, sentry.maxHealth);
});

test('a sentry walks its round', () => {
  const { world, sentry } = watched({ sentries: [{ kind: 'hollow', route: [[14, 5], [22, 5]] }], hero: [5, 18] });
  run(world, 8);
  assert.ok(distance(sentry, { x: 22, y: 5 }) < 1);
  run(world, 9);
  assert.ok(distance(sentry, { x: 14, y: 5 }) < 1);
});

test('a sentry that loses the party goes back to its post', () => {
  const { world, sentry } = watched({ width: 80 });
  run(world, 3);
  assert.equal(sentry.awake, true);
  Object.assign(world.host.hero, { x: 75, y: 10 });
  run(world, 20);
  assert.equal(sentry.awake, false);
  assert.ok(distance(sentry, { x: 14, y: 10 }) < 1);
});

function chasing({ party = ['hero'], ...map } = {}) {
  const { world, sentry } = watched({ width: 60, height: 40, at: [22, 20], hero: [16, 20], walls: [[14, 14, 15, 26]], party, ...map });
  run(world, 1.5);
  return { world, sentry };
}

function slipAway(world, x, y) {
  Object.assign(world.host.hero, { x, y });
  world.host.sneaking = true;
}

test('a sentry that loses sight of one who sneaks away goes where it saw them last, though they are elsewhere', () => {
  const { world, sentry } = chasing({ walls: [[14, 0, 15, 40]] });
  slipAway(world, 12, 36);
  run(world, 5);
  assert.equal(sentry.awake, true);
  assert.ok(distance(sentry, { x: 16, y: 20 }) < 6);
});

test('a sentry that finds no one gives up the search and goes back to its post', () => {
  const { world, sentry } = chasing();
  slipAway(world, 2, 38);
  run(world, 30);
  assert.equal(sentry.awake, false);
  assert.ok(distance(sentry, { x: 22, y: 20 }) < 1);
});

test('a sentry that searches takes up the chase when it sees the party again', () => {
  const { world, sentry } = chasing();
  slipAway(world, 2, 38);
  run(world, 4);
  const { interest } = sentry;
  Object.assign(world.host.hero, { x: sentry.x + Math.cos(sentry.aim) * 4, y: sentry.y + Math.sin(sentry.aim) * 4 });
  run(world, 0.1);
  assert.ok(interest < sentry.patience);
  assert.ok(sentry.interest > interest);
  assert.ok(distance(sentry, world.host.hero) < 5);
});

test('running steps behind a wall keep a chase going', () => {
  const lostAfterPassing = (sneaking) => {
    const { world, sentry } = chasing({ walls: [[14, 0, 15, 40]] });
    Object.assign(sentry, { x: 16, y: 20, speed: 0, damage: 0 });
    slipAway(world, 13, 16);
    world.host.sneaking = sneaking;
    run(world, 1.3, [steer({ moveY: 1 })]);
    return isLost(world);
  };
  assert.equal(lostAfterPassing(false), false);
  assert.equal(lostAfterPassing(true), true);
});

test('sentries return to their posts when the whole party is beaten', () => {
  const { world, sentry } = watched();
  Object.assign(sentry, { awake: true, interest: 60, x: 9, health: 3 });
  world.host.hero.health = 0;
  run(world, 3.5);
  assert.equal(sentry.awake, false);
  assert.equal(sentry.health, sentry.maxHealth);
  assert.ok(distance(sentry, { x: 14, y: 10 }) < 1);
});
