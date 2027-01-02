import { COMMAND } from '../../shared/commands.js';
import { ITEMS } from '../../shared/items.js';
import { LIVE, OWN_FACTS, WORLD_FACTS } from '../../shared/live.js';
import { VERSION } from '../../shared/save.js';

// The host sends WORLD and UPDATE, a guest sends HELLO and COMMANDS. REFUSED is the last that a guest hears.
export const MESSAGE = Object.freeze({ HELLO: 'hello', COMMANDS: 'commands', WORLD: 'world', UPDATE: 'update', REFUSED: 'refused' });

// Why a guest is not in the game.
export const FAILURE = Object.freeze({
  NO_BROKER: 'noBroker', NO_GAME: 'noGame', NO_ROUTE: 'noRoute', FULL: 'full', SAME_PROFILE: 'sameProfile', OTHER_VERSION: 'otherVersion', BAD_PROFILE: 'badProfile', REPLACED: 'replaced', CLOSED: 'closed',
});

// Facts are sent by their place in the lists, and orders and things by name, so both sides must have the same ones.
export const DIALECT = JSON.stringify([VERSION, Object.values(LIVE).map(({ facts }) => facts), Object.keys(WORLD_FACTS), Object.keys(OWN_FACTS), Object.values(COMMAND), Object.keys(ITEMS)]);

export function failure(code) {
  return Object.assign(new Error(code), { code });
}
