import { readSave, writeSave } from '../shared/save.js';
import { createWorld } from '../shared/simulation.js';

const WORLD_KEY = 'where-the-ink-ends.world';
const LEFT_KEY = 'where-the-ink-ends.left-world';
const RETURN_KEY = 'where-the-ink-ends.returned-world';
const UNREADABLE_KEY = 'where-the-ink-ends.unreadable-world';
const SAVE_EVERY_MS = 10_000;

// Only a mark, because the page saves the old world once more while it closes.
export function leaveWorld(storage) {
  storage.setItem(LEFT_KEY, 'true');
}

// Set beside the world for the same reason, and put in its place on opening.
export function returnToWorld(storage, text) {
  storage.setItem(RETURN_KEY, text);
}

export function openWorld(storage) {
  const returned = storage.getItem(RETURN_KEY);
  if (returned !== null) {
    storage.removeItem(RETURN_KEY);
    storage.setItem(WORLD_KEY, returned);
  }
  if (storage.getItem(LEFT_KEY) !== null) {
    storage.removeItem(LEFT_KEY);
    storage.removeItem(WORLD_KEY);
  }
  const text = storage.getItem(WORLD_KEY);
  if (text === null) return createWorld();
  try {
    return readSave(text);
  } catch (error) {
    console.error('The saved world cannot be read; it is set aside and a new one begins.', error);
    storage.setItem(UNREADABLE_KEY, text);
    return createWorld();
  }
}

export function storeWorld(world, storage) {
  storage.setItem(WORLD_KEY, writeSave(world));
}

export function keepSaving(world, storage) {
  let playedElsewhere = false;
  const save = () => {
    if (!playedElsewhere) storeWorld(world, storage);
  };
  setInterval(() => {
    if (!document.hidden) save();
  }, SAVE_EVERY_MS);
  // Closing the page hides it first, so this also saves on the way out.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
    else if (playedElsewhere) location.reload();
  });
  // Another tab saved the world, so the copy in this one is out of date.
  window.addEventListener('storage', ({ key }) => {
    if (key === WORLD_KEY) playedElsewhere = true;
  });
}
