import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, EVENT, ORDER } from '../src/shared/commands.js';
import { createMap } from '../src/shared/map.js';
import { enter, leave, MOST_PLAYERS } from '../src/shared/players.js';
import { createProfile, soundProfile } from '../src/shared/profile.js';
import { randomLook } from '../src/shared/looks.js';
import { readSave, writeSave } from '../src/shared/save.js';
import { createWorld, step } from '../src/shared/simulation.js';
import { addFoe, distance, FRAME, openMap, profileOf, run, steer } from './field.js';

const HERO = Object.freeze({ kind: 'hero', x: 5, y: 10 });
const MINUTES = 60;

function shared(layout = {}) {
  const world = createWorld(openMap({ width: 90, party: [HERO], ...layout }));
  const profile = createProfile({ name: 'Mara', look: randomLook('woman') });
  return { world, profile, guest: enter(world, profile) };
}

const kindsOf = ({ party }) => party.map(({ kind }) => kind);

test('whoever comes back finds the party and the things left in that game, and has neither in another one', () => {
  const { world, profile, guest } = shared({ strangers: [{ kind: 'guard', x: 20, y: 10 }] });
  Object.assign(guest.hero, { x: 19, y: 10 });
  guest.bag.herb = 2;
  run(world, 0.1);
  assert.deepEqual(kindsOf(guest), ['hero', 'guard']);
  leave(world, guest);
  assert.deepEqual(kindsOf(world), ['hero']);
  const elsewhere = enter(createWorld(openMap()), profile);
  assert.deepEqual([kindsOf(elsewhere), elsewhere.bag], [['hero'], {}]);
  const back = enter(world, profile);
  assert.deepEqual([kindsOf(back), back.bag], [['hero', 'guard'], { herb: 2 }]);
});

test('experience and skills go along to another game', () => {
  const { world, guest } = shared();
  guest.insight = 20;
  step(world, FRAME, [], [{ player: guest, command: { type: COMMAND.LEARN, skill: 'hardiness' } }]);
  const elsewhere = enter(createWorld(openMap()), profileOf(guest));
  assert.deepEqual([elsewhere.insight, elsewhere.learned], [20, ['hardiness']]);
  assert.equal(elsewhere.hero.maxHealth, guest.hero.maxHealth);
});

test('a newcomer stands where the host would wake', () => {
  const world = createWorld(createMap());
  const { camp } = world.map;
  const onTheRoad = enter(world, createProfile({ name: 'Ida' }));
  assert.ok(distance(onTheRoad.hero, world.host.hero) < 6);
  Object.assign(world.host.hero, { x: camp.x, y: camp.y });
  run(world, 0.1);
  assert.ok(distance(enter(world, createProfile({ name: 'Wren' })).hero, camp) < 4);
});

test('after a short break a player goes on from the same place, and after a long one from where the host would wake', () => {
  for (const [seconds, isSamePlace] of [[10, true], [10 * MINUTES, false]]) {
    const { world, profile, guest } = shared();
    Object.assign(guest.hero, { x: 60, y: 10 });
    leave(world, guest);
    world.time += seconds;
    assert.equal(distance(enter(world, profile).hero, { x: 60, y: 10 }) < 1, isSamePlace);
  }
});

test('a game has a limited number of slots, and each stays with its profile', () => {
  const world = createWorld(openMap());
  const profiles = Array.from({ length: MOST_PLAYERS - 1 }, () => createProfile({ name: 'Ash' }));
  for (const profile of profiles) leave(world, enter(world, profile));
  assert.equal(enter(world, createProfile({ name: 'Ash' })), null);
  assert.equal(enter(world, profiles[3]).slot, 4);
  assert.equal(new Set(world.slots.map(({ party: [hero] }) => hero.id)).size, MOST_PLAYERS);
});

test('a saved game keeps the slots of those who were away as well as of those who played', () => {
  const { world, profile, guest } = shared();
  const other = enter(world, createProfile({ name: 'Finn' }));
  other.bag.bomb = 3;
  leave(world, other);
  Object.assign(guest.hero, { x: 50, y: 12 });
  const reopened = readSave(writeSave(world), openMap({ width: 90 }));
  assert.deepEqual(reopened.players, []);
  assert.ok(distance(enter(reopened, profile).hero, { x: 50, y: 12 }) < 0.1);
  assert.equal(reopened.slots.find(({ slot }) => slot === other.slot).bag.bomb, 3);
});

test('each player has a bag of their own, and what lies about goes to whoever is near', () => {
  const { world, guest } = shared();
  Object.assign(guest.hero, { x: 40, y: 10 });
  world.drops.push({ id: world.nextId, item: 'wood', count: 2, x: 40, y: 10.3, age: 1 });
  run(world, 0.1);
  assert.deepEqual([guest.bag, world.host.bag], [{ wood: 2 }, {}]);
});

test('one player sneaks while another walks', () => {
  const { world, guest } = shared();
  step(world, FRAME, [], [{ player: guest, command: { type: COMMAND.TOGGLE_SNEAK } }]);
  assert.deepEqual([guest.sneaking, world.host.sneaking], [true, false]);
});

test('a companion keeps to the player it joined', () => {
  const { world, guest } = shared({ strangers: [{ kind: 'guard', x: 30, y: 10 }] });
  Object.assign(guest.hero, { x: 29, y: 10 });
  run(world, 4, [steer({ moveX: -1 })]);
  const [, guard] = guest.party;
  assert.ok(distance(guard, guest.hero) < 5);
});

test('a fallen player is helped up by another one', () => {
  const { world, guest } = shared();
  Object.assign(guest.hero, { x: 20, y: 10, health: 0 });
  Object.assign(world.host.hero, { x: 21, y: 10 });
  run(world, 4);
  assert.ok(guest.hero.health > 0);
  assert.ok(distance(guest.hero, { x: 20, y: 10 }) < 1);
});

test('a player who falls alone wakes at the camp, and the fight of the others goes on', () => {
  const { world, guest } = shared();
  Object.assign(guest.hero, { x: 80, y: 10, health: 0 });
  const foe = addFoe(world, 'hollow', 30, 10, { speed: 0, damage: 0 });
  run(world, 4);
  assert.ok(guest.hero.health > 0 && distance(guest.hero, world.map.camp) < 6);
  assert.ok(world.foes.includes(foe));
});

test('what one player fells teaches everyone who plays along', () => {
  const { world, guest } = shared();
  addFoe(world, 'hollow', 9, 10, { health: 0 });
  run(world, 0.1);
  assert.ok(guest.insight > 0 && guest.insight === world.host.insight);
});

test('offers are opened for the player who asked for them', () => {
  const { world, guest } = shared({ props: [{ kind: 'table', x: 41, y: 10 }] });
  Object.assign(guest.hero, { x: 40, y: 10 });
  const [table] = world.props.values();
  step(world, FRAME, [], [{ player: guest, command: { type: COMMAND.USE, targetId: table.id } }]);
  const opened = [...world.events, ...run(world, 1)].find(({ type }) => type === EVENT.OFFERS_OPENED);
  assert.equal(opened.slot, guest.slot);
});

test('companions of a player who left are met by nobody else', () => {
  const { world, guest } = shared({ strangers: [{ kind: 'guard', x: 20, y: 10 }] });
  Object.assign(guest.hero, { x: 19, y: 10 });
  run(world, 0.1);
  leave(world, guest);
  run(world, 1, [steer({ moveX: 1 })]);
  assert.deepEqual([world.strangers.length, kindsOf(world.host)], [0, ['hero']]);
});

test('a profile from elsewhere is let in only when it makes sense', () => {
  const profile = createProfile({ name: ' Mara ', look: randomLook('woman') });
  assert.equal(soundProfile(JSON.parse(JSON.stringify(profile))).name, 'Mara');
  const spoilt = [null, { ...profile, id: 'x' }, { ...profile, name: '  ' }, { ...profile, look: { ...profile.look, face: '<b>' } }, { ...profile, learned: ['might'] }, { ...profile, learned: ['flying'] }, { ...profile, insight: '5' }];
  for (const each of spoilt) assert.equal(soundProfile(each), null);
});
