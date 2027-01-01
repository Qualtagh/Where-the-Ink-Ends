import { profileFromOldSave, renewOldSave } from '../shared/old-save.js';

const WORLD_KEY = 'where-the-ink-ends.world';
const MOMENTS_KEY = 'where-the-ink-ends.moments';
const MOMENT_KEY = 'where-the-ink-ends.moment.';

// The one world kept before there were profiles becomes a game like any other, and its hero a profile.
export function adoptOldWorld(storage, profiles, games) {
  const text = storage.getItem(WORLD_KEY);
  if (text === null) return;
  try {
    const profile = profileFromOldSave(text);
    const id = crypto.randomUUID();
    const moments = JSON.parse(storage.getItem(MOMENTS_KEY)) ?? [];
    const renewed = renewOldSave(text, profile.id);
    storage.removeItem(WORLD_KEY);
    try {
      games.store(id, renewed, { heroes: [{ profileId: profile.id, look: profile.look }], picture: moments.at(-1)?.picture });
    } catch (error) {
      storage.setItem(WORLD_KEY, text);
      throw error;
    }
    profiles.save(profile);
    for (const { id: momentId, ...moment } of moments) {
      const momentText = storage.getItem(MOMENT_KEY + momentId);
      storage.removeItem(MOMENT_KEY + momentId);
      if (momentText !== null) games.momentsOf(id).adopt(moment, renewOldSave(momentText, profile.id));
    }
    storage.removeItem(MOMENTS_KEY);
  } catch (error) {
    console.error('The world kept before there were profiles cannot be read; it stays where it is.', error);
  }
}
