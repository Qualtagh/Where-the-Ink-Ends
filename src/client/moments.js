const LIST_KEY = 'where-the-ink-ends.moments';
const TEXT_KEY = 'where-the-ink-ends.moment.';
const MOST_AUTOMATIC = 6;
export const MOST_KEPT = 5;

export function createMoments(storage, now = Date.now) {
  const list = () => JSON.parse(storage.getItem(LIST_KEY)) ?? [];
  const write = (moments) => storage.setItem(LIST_KEY, JSON.stringify(moments));
  const remove = (id) => {
    storage.removeItem(TEXT_KEY + id);
    write(list().filter((moment) => moment.id !== id));
  };
  const automatic = () => list().filter(({ kept }) => !kept);
  const store = (moment, text) => {
    storage.setItem(TEXT_KEY + moment.id, text);
    write([...list(), moment]);
  };

  return {
    list,
    remove,
    textOf: (id) => storage.getItem(TEXT_KEY + id),
    canKeep: () => list().filter(({ kept }) => kept).length < MOST_KEPT,
    record(text, picture, { kept = false } = {}) {
      const at = now();
      const moment = { id: 1 + Math.max(0, ...list().map(({ id }) => id)), at, kept, picture };
      while (!kept && automatic().length >= MOST_AUTOMATIC) remove(leastMissed(automatic(), at).id);
      for (;;) {
        try {
          store(moment, text);
          return;
        } catch (error) {
          storage.removeItem(TEXT_KEY + moment.id);
          const [oldest] = automatic();
          if (!oldest) {
            console.error('There is no room to keep this moment.', error);
            return;
          }
          remove(oldest.id);
        }
      }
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
