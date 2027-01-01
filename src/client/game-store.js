import { heroOf } from '../shared/players.js';
import { writeSave } from '../shared/save.js';
import { createMoments } from './moments.js';

const LIST_KEY = 'where-the-ink-ends.games';
const TEXT_KEY = 'where-the-ink-ends.game.';

// The games that this browser has run. Each keeps its world, with a slot for everyone who ever played in it, and its earlier moments.
export function createGameStore(storage, now = Date.now) {
  const list = () => JSON.parse(storage.getItem(LIST_KEY)) ?? [];
  const write = (games) => storage.setItem(LIST_KEY, JSON.stringify(games));
  const momentsOf = (id) => createMoments(storage, id, { now, makeRoom });
  // An automatic moment of any game gives way when the browser has no room left.
  const makeRoom = () => {
    const [oldest] = list()
      .flatMap(({ id }) => momentsOf(id).list().filter(({ kept }) => !kept).map((moment) => ({ gameId: id, ...moment })))
      .sort((a, b) => a.at - b.at);
    if (!oldest) return false;
    momentsOf(oldest.gameId).remove(oldest.id);
    return true;
  };
  const storeText = (key, text) => {
    for (;;) {
      try {
        storage.setItem(key, text);
        return;
      } catch (error) {
        if (!makeRoom()) throw error;
      }
    }
  };
  const store = (id, text, about) => {
    storeText(TEXT_KEY + id, text);
    const kept = list().find((game) => game.id === id);
    write([{ ...kept, ...about, id, at: now() }, ...list().filter((game) => game.id !== id)]);
  };

  return {
    list,
    find: (id) => list().find((game) => game.id === id),
    momentsOf,
    store,
    keyOf: (id) => TEXT_KEY + id,
    textOf: (id) => storage.getItem(TEXT_KEY + id),
    storeWorld(id, world, about = {}) {
      store(id, writeSave(world), { ...about, heroes: world.slots.map((player) => ({ profileId: player.profileId, look: heroOf(player).look })) });
    },
    note(id, about) {
      write(list().map((game) => (game.id === id ? { ...game, ...about } : game)));
    },
    remove(id) {
      for (const moment of momentsOf(id).list()) momentsOf(id).remove(moment.id);
      momentsOf(id).forget();
      storage.removeItem(TEXT_KEY + id);
      write(list().filter((game) => game.id !== id));
    },
  };
}
