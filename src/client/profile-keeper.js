import { profileFacts } from '../shared/players.js';
import { soundProfile } from '../shared/profile.js';

// Keeps what the character learns in any game, in the browser of whoever plays it.
// In the game of another browser it is that browser's word, so what makes no sense or takes experience away is not believed.
export function createProfileKeeper(profiles, profile) {
  let current = profile;
  let heard = '';
  return {
    current: () => current,
    update(player) {
      const facts = JSON.stringify(profileFacts(player));
      if (facts === heard) return;
      heard = facts;
      const next = soundProfile({ ...current, ...JSON.parse(facts), id: current.id });
      if (!next || next.insight < current.insight) return;
      current = next;
      profiles.save(current);
    },
  };
}
