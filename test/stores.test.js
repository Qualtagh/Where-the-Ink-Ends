import assert from 'node:assert/strict';
import test from 'node:test';
import { createGameStore } from '../src/client/game-store.js';
import { adoptOldWorld } from '../src/client/old-world.js';
import { createProfileKeeper } from '../src/client/profile-keeper.js';
import { createProfileStore } from '../src/client/profile-store.js';
import { enter } from '../src/shared/players.js';
import { createProfile } from '../src/shared/profile.js';
import { readSave, writeSave } from '../src/shared/save.js';
import { createWorld } from '../src/shared/simulation.js';
import { openMap, storageOf } from './field.js';

const OLD = 'where-the-ink-ends.';

// The world as it was written before there were profiles: one player's belongings lay among the facts of the world.
function oldText(changes = {}) {
  const { slots: [{ party, heroId, quick }], ...rest } = JSON.parse(writeSave(createWorld(openMap())));
  return JSON.stringify({ ...rest, version: 1, party, heroId, quick, bag: { wood: 7 }, insight: 30, learned: ['hardiness'], opened: [], offered: [], sneaking: false, ...changes });
}

function adopt(storage) {
  const profiles = createProfileStore(storage);
  const games = createGameStore(storage);
  adoptOldWorld(storage, profiles, games);
  return { profiles, games };
}

test('a saved game opens with the slot of its player', () => {
  const games = createGameStore(storageOf());
  const world = createWorld(openMap());
  world.host.bag.wood = 3;
  games.storeWorld('one', world);
  const profile = { ...createProfile(), id: world.host.profileId };
  assert.deepEqual(enter(readSave(games.textOf('one'), openMap()), profile).bag, { wood: 3 });
  assert.equal(games.find('one').heroes[0].profileId, profile.id);
});

test('the game played last is the first on the list, and what is known of it stays when it is saved again', () => {
  const games = createGameStore(storageOf());
  const world = createWorld(openMap());
  games.storeWorld('one', world);
  games.note('one', { code: 'ABCDEF' });
  games.storeWorld('two', world);
  games.storeWorld('one', world);
  assert.deepEqual(games.list().map(({ id, code }) => [id, code]), [['one', 'ABCDEF'], ['two', undefined]]);
});

test('a removed game leaves nothing behind', () => {
  const storage = storageOf();
  const games = createGameStore(storage);
  games.storeWorld('one', createWorld(openMap()));
  games.momentsOf('one').record('earlier', '');
  games.remove('one');
  assert.deepEqual(storage.keys(), [`${OLD}games`]);
  assert.deepEqual(games.list(), []);
});

test('when there is no room, a game is saved at the cost of the earlier moments of any game', () => {
  const storage = storageOf(1000);
  const games = createGameStore(storage);
  games.store('one', 'x'.repeat(100), {});
  games.momentsOf('one').record('y'.repeat(300), '');
  games.store('two', 'z'.repeat(600), {});
  assert.equal(games.momentsOf('one').list().length, 0);
  assert.equal(games.textOf('two').length, 600);
});

test('a world from before there were profiles becomes a game, and its hero a profile', () => {
  const storage = storageOf();
  storage.setItem(`${OLD}world`, oldText());
  storage.setItem(`${OLD}moments`, JSON.stringify([{ id: 4, at: 9, kept: true, picture: '' }]));
  storage.setItem(`${OLD}moment.4`, oldText({ bag: {} }));
  const { profiles, games } = adopt(storage);
  const [profile] = profiles.list();
  const [{ id }] = games.list();
  assert.deepEqual([profile.insight, profile.learned], [30, ['hardiness']]);
  assert.deepEqual(enter(readSave(games.textOf(id), openMap()), profile).bag, { wood: 7 });
  const [moment] = games.momentsOf(id).list();
  assert.deepEqual(enter(readSave(games.momentsOf(id).textOf(moment.id), openMap()), profile).bag, {});
  assert.equal(storage.getItem(`${OLD}world`), null);
});

test('an old world that cannot be read stays where it is', (t) => {
  t.mock.method(console, 'error', () => {});
  const storage = storageOf();
  storage.setItem(`${OLD}world`, '{');
  assert.deepEqual(adopt(storage).games.list(), []);
  assert.equal(storage.getItem(`${OLD}world`), '{');
});

test('a profile grows with what its player learns, and no other browser can take that away', () => {
  const profiles = createProfileStore(storageOf());
  const profile = { ...createProfile({ name: 'Mara' }), insight: 10 };
  const keeper = createProfileKeeper(profiles, profile);
  const player = { profileId: '1', insight: 40, learned: ['hardiness'], opened: [] };
  keeper.update(player);
  for (const nonsense of [{ insight: 0, learned: [] }, { insight: 50, learned: ['flying'] }]) keeper.update({ ...player, ...nonsense });
  const [{ id, insight, learned }] = profiles.list();
  assert.deepEqual([id, insight, learned], [profile.id, 40, ['hardiness']]);
});
