import { createProfile } from '../../shared/profile.js';
import { TEXT } from '../../shared/texts.js';
import { createCreator } from '../creator.js';
import { BACK, chooseMode, chooseProfile, chooseSavedGame, joinByCode, MODE, NEW } from './pages.js';

// Leads from the choice of a character to a game. The profile is the one played just now, if any.
export async function chooseGame({ tooltip, profiles, games, profile, notice, invited, connect }) {
  let chosen = profile;
  let words = notice && TEXT.failures[notice];
  let code = invited;
  for (;;) {
    chosen ??= await pickProfile(tooltip, profiles);
    if (!chosen) continue;
    const mode = code ? MODE.JOIN : await chooseMode(tooltip, chosen, words);
    words = undefined;
    if (mode === BACK) {
      chosen = null;
      continue;
    }
    if (mode === MODE.JOIN) {
      const joined = await joinByCode(tooltip, { invited: code, connect: (typed, isWanted) => connect(typed, chosen, isWanted) });
      code = '';
      if (joined !== BACK) return { profile: chosen, mode, ...joined };
    } else {
      const game = games.list().length > 0 ? await chooseSavedGame(tooltip, games, chosen) : NEW;
      if (game !== BACK) return { profile: chosen, mode, id: game === NEW ? crypto.randomUUID() : game };
    }
  }
}

async function pickProfile(tooltip, profiles) {
  const hasAny = profiles.list().length > 0;
  const picked = hasAny ? await chooseProfile(tooltip, profiles) : NEW;
  if (picked !== NEW) return picked;
  const created = await createCreator(tooltip, { canGoBack: profiles.list().length > 0 });
  if (!created) return null;
  const profile = createProfile(created);
  profiles.save(profile);
  return profile;
}
