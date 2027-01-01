import { createProfile } from './profile.js';
import { TEXT } from './texts.js';

const OLD_VERSION = 1;

// Before there were profiles, a world held one player and everything that player knew.
export function profileFromOldSave(text) {
  const { version, party, insight = 0, learned = [], opened = [] } = JSON.parse(text);
  if (version !== OLD_VERSION) throw new Error(`Not an old save: ${version}`);
  const { name = TEXT.names.hero, look } = party.find(({ kind }) => kind === 'hero');
  return { ...createProfile({ name, look }), insight, learned, opened };
}

export function renewOldSave(text, profileId) {
  const { version, party, heroId, bag, quick, offered, sneaking, heroDown, sinceDefeat, insight, learned, opened, ...world } = JSON.parse(text);
  if (version !== OLD_VERSION) throw new Error(`Not an old save: ${version}`);
  return JSON.stringify({
    ...world, version: OLD_VERSION + 1,
    slots: [{ slot: 0, profileId, sneaking: sneaking ?? false, heroDown: heroDown ?? 0, sinceDefeat: sinceDefeat ?? 0, bag, quick, offered: offered ?? [], party, heroId, leftAt: world.time }],
  });
}
