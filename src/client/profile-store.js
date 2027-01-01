const KEY = 'where-the-ink-ends.profiles';

// The characters of whoever plays in this browser, the one played last first.
export function createProfileStore(storage) {
  const list = () => JSON.parse(storage.getItem(KEY)) ?? [];
  const write = (profiles) => storage.setItem(KEY, JSON.stringify(profiles));
  return {
    list,
    save(profile) {
      const { id, name, look, insight, learned, opened } = profile;
      write([{ id, name, look, insight, learned, opened }, ...list().filter((other) => other.id !== id)]);
    },
    remove(id) {
      write(list().filter((other) => other.id !== id));
    },
  };
}
