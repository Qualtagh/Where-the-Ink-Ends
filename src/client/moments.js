const LIST_KEY = 'where-the-ink-ends.moments.';
const TEXT_KEY = 'where-the-ink-ends.moment.';
const MOST_AUTOMATIC = 6;
export const MOST_KEPT = 5;

// The earlier moments of one game. When the browser has no room left, makeRoom frees some or says that it can't.
export function createMoments(storage, gameId, { now = Date.now, makeRoom }) {
  const listKey = LIST_KEY + gameId;
  const keyOf = (id) => `${TEXT_KEY}${gameId}.${id}`;
  const list = () => JSON.parse(storage.getItem(listKey)) ?? [];
  const write = (moments) => storage.setItem(listKey, JSON.stringify(moments));
  const remove = (id) => {
    storage.removeItem(keyOf(id));
    write(list().filter((moment) => moment.id !== id));
  };
  const automatic = () => list().filter(({ kept }) => !kept);
  const nextId = () => 1 + Math.max(0, ...list().map(({ id }) => id));
  const store = (moment, text) => {
    for (;;) {
      try {
        storage.setItem(keyOf(moment.id), text);
        write([...list(), moment]);
        return;
      } catch (error) {
        storage.removeItem(keyOf(moment.id));
        if (makeRoom()) continue;
        console.error('There is no room to keep this moment.', error);
        return;
      }
    }
  };

  return {
    list,
    remove,
    forget: () => storage.removeItem(listKey),
    textOf: (id) => storage.getItem(keyOf(id)),
    canKeep: () => list().filter(({ kept }) => kept).length < MOST_KEPT,
    adopt: (moment, text) => store({ ...moment, id: nextId() }, text),
    record(text, picture, { kept = false } = {}) {
      const at = now();
      while (!kept && automatic().length >= MOST_AUTOMATIC) remove(leastMissed(automatic(), at).id);
      store({ id: nextId(), at, kept, picture }, text);
    },
  };
}

// The older the moments, the further apart they are left, so that a few of them reach far back. The newest always stays.
function leastMissed(moments, at) {
  let best = moments[0];
  let leastGap = Infinity;
  for (let i = 1; i < moments.length - 1; i += 1) {
    const gap = (moments[i + 1].at - moments[i - 1].at) / Math.max(1, at - moments[i].at);
    if (gap >= leastGap) continue;
    best = moments[i];
    leastGap = gap;
  }
  return best;
}
