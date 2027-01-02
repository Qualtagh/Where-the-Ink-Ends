import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, EVENT, ORDER } from '../src/shared/commands.js';
import { enter } from '../src/shared/players.js';
import { createProfile } from '../src/shared/profile.js';
import { createWorld, step } from '../src/shared/simulation.js';
import { addFoe, distance, FRAME, openMap, profileOf, reopen, run, steer } from './field.js';

const HERO = Object.freeze({ kind: 'hero', x: 5, y: 10 });
const DOG = Object.freeze({ kind: 'dog', x: 6, y: 10 });
const GUARD = Object.freeze({ kind: 'guard', x: 6, y: 11 });

// The host with companions, and a friend a step away.
function shared({ friendAt = { x: 7, y: 10 }, party = [HERO, DOG, GUARD], learned = [] } = {}) {
  const world = createWorld(openMap({ width: 90, party }));
  const friend = enter(world, { ...createProfile({ name: 'Mara' }), learned });
  Object.assign(friend.hero, friendAt);
  const ask = (kind) => ({ type: COMMAND.ASK_TO_JOIN, friendSlot: friend.slot, memberId: world.host.party.find((member) => member.kind === kind).id });
  const give = (item, count = 1) => ({ type: COMMAND.GIVE, friendSlot: friend.slot, item, count });
  return { world, host: world.host, friend, ask, give };
}

const kindsOf = ({ party }) => party.map(({ kind }) => kind);

test('using another player\'s hero walks up and opens a dialog with that player', () => {
  const { world, host, friend } = shared({ friendAt: { x: 20, y: 10 } });
  const opened = run(world, 5, [{ type: COMMAND.USE, targetId: friend.hero.id }]).filter(({ type }) => type === EVENT.OFFERS_OPENED);
  assert.deepEqual(opened.map(({ source, slot }) => [source, slot]), [[friend.hero, host.slot]]);
  assert.ok(distance(host.hero, friend.hero) < 2);
});

test('own companions and the companions of others are not used', () => {
  const { world, host, friend, ask } = shared();
  const [, dog, guard] = host.party;
  step(world, FRAME, [ask('guard')]);
  for (const { id } of [host.hero, dog, guard]) step(world, FRAME, [{ type: COMMAND.USE, targetId: id }]);
  assert.equal(host.hero.order.type, ORDER.FOLLOW);
  assert.ok(friend.party.includes(guard));
});

test('no command makes a hero strike another player', () => {
  const { world, host, friend } = shared();
  run(world, 1, [{ type: COMMAND.FIGHT, targetId: friend.hero.id }]);
  assert.equal(host.hero.order.type, ORDER.FOLLOW);
  assert.equal(friend.hero.health, friend.hero.maxHealth);
});

test('a given thing leaves one bag for the other, and no more is given than there is', () => {
  const { world, host, friend, give } = shared();
  host.bag.herb = 3;
  step(world, FRAME, [give('herb')]);
  assert.deepEqual([host.bag, friend.bag], [{ herb: 2 }, { herb: 1 }]);
  step(world, FRAME, [give('herb', 50), give('potion')]);
  assert.deepEqual([host.bag, friend.bag], [{}, { herb: 3 }]);
});

test('nothing is given to someone far away or fallen, or by someone fallen', () => {
  for (const spoil of [({ friend }) => { friend.hero.x = 30; }, ({ friend }) => { friend.hero.health = 0; }, ({ host }) => { host.hero.health = 0; }]) {
    const game = shared();
    game.host.bag.herb = 1;
    spoil(game);
    step(game.world, FRAME, [game.give('herb'), game.ask('dog')]);
    assert.deepEqual([game.host.bag, kindsOf(game.friend)], [{ herb: 1 }, ['hero']]);
  }
});

test('a companion asked to join another player follows that player and keeps its gear', () => {
  const { world, host, friend, ask } = shared();
  const guard = host.party[2];
  const { weapon, gear } = guard;
  step(world, FRAME, [{ type: COMMAND.WAIT, slots: [2] }, ask('guard')]);
  assert.deepEqual([kindsOf(host), kindsOf(friend)], [['hero', 'dog'], ['hero', 'guard']]);
  assert.deepEqual([guard.weapon, guard.gear], [weapon, gear]);
  step(world, FRAME, [], [{ player: friend, command: { type: COMMAND.WALK, x: 40, y: 10 } }]);
  run(world, 9);
  assert.ok(distance(guard, friend.hero) < 6);
});

test('a companion is trained by the skills of its new player, which neither heal nor harm it', () => {
  const { world, host, friend, ask } = shared({ learned: ['hardiness'] });
  const dog = host.party[1];
  const { maxHealth } = dog;
  Object.assign(dog, { health: maxHealth / 2, hurt: 1 });
  step(world, 1e-6, [ask('dog')]);
  assert.ok(dog.maxHealth > maxHealth);
  assert.equal(dog.health, maxHealth / 2);
  Object.assign(dog, { health: dog.maxHealth, hurt: 1 });
  step(world, 1e-6, [], [{ player: friend, command: { type: COMMAND.ASK_TO_JOIN, friendSlot: host.slot, memberId: dog.id } }]);
  assert.deepEqual([dog.health, dog.maxHealth], [maxHealth, maxHealth]);
});

test('the player\'s own character never goes to another', () => {
  const { world, host, friend, ask } = shared();
  step(world, FRAME, [{ type: COMMAND.PLAY, slot: 1 }, ask('hero')]);
  assert.deepEqual([kindsOf(host), kindsOf(friend)], [['hero', 'dog', 'guard'], ['hero']]);
});

test('when the companion played now goes, its player becomes the own character again', () => {
  const { world, host, friend, ask } = shared();
  step(world, FRAME, [{ type: COMMAND.PLAY, slot: 1 }, ask('dog')]);
  assert.equal(host.hero.kind, 'hero');
  assert.deepEqual(kindsOf(friend), ['hero', 'dog']);
});

test('the companion played now stays while the own character lies fallen', () => {
  const { world, host, ask } = shared();
  const [own, dog] = host.party;
  step(world, FRAME, [{ type: COMMAND.PLAY, slot: 1 }]);
  own.health = 0;
  step(world, FRAME, [ask('dog')]);
  assert.equal(host.hero, dog);
  assert.ok(host.party.includes(dog));
});

test('orders to a companion who has just gone are let pass', () => {
  const { world, host, ask } = shared({ party: [HERO, DOG] });
  const toNobody = [{ type: COMMAND.PLAY, slot: 1 }, { type: COMMAND.FOLLOW, slots: [1] }, { type: COMMAND.WAIT, slots: [1] }, { type: COMMAND.EQUIP, slot: 1, item: 'ring' }, { type: COMMAND.UNEQUIP, slot: 1, place: 'charm' }];
  step(world, FRAME, [ask('dog'), ...toNobody]);
  assert.deepEqual(kindsOf(host), ['hero']);
});

test('a companion stays with its new player in a saved game', () => {
  const { world, friend, ask } = shared();
  step(world, FRAME, [{ type: COMMAND.PLAY, slot: 1 }, ask('dog')]);
  const reopened = reopen(world, openMap({ width: 90 }));
  assert.deepEqual(reopened.players.map(kindsOf), [['hero', 'guard'], ['hero', 'dog']]);
  assert.equal(reopened.players[0].hero.kind, 'hero');
  assert.equal(profileOf(reopened.players[1]).id, friend.profileId);
});
