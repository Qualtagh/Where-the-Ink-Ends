import { COMMAND } from './commands.js';
import { ITEMS, PLACE, QUICK_SLOTS } from './items.js';
import { SKILLS } from './skills.js';

const isNumber = (value) => Number.isFinite(value);
const isFlag = (value) => typeof value === 'boolean';
const isOneOf = (known) => (value) => typeof value === 'string' && Object.hasOwn(known, value);
const isItem = isOneOf(ITEMS);
const isPlace = (value) => Object.values(PLACE).includes(value);
const isIndex = (value, count) => Number.isInteger(value) && value >= 0 && value < count;
const isAmount = (value) => Number.isInteger(value) && value > 0;
const isMember = (value, { party }) => isIndex(value, party.length);
const areMembers = (value, player) => Array.isArray(value) && value.length <= player.party.length && value.every((slot) => isMember(slot, player));
const orNothing = (isSound) => (value, player) => value === undefined || isSound(value, player);

const STEERING = Object.freeze({
  moveX: isNumber, moveY: isNumber, aimX: isNumber, aimY: isNumber, aiming: isFlag, attack: isFlag, second: isFlag, autoAttack: isFlag, running: isFlag,
});

// What a guest may ask for. The rest, such as turning day into night, is up to the host.
const ALLOWED = Object.freeze({
  [COMMAND.STEER]: { steering: (value) => isSound(STEERING, value) },
  [COMMAND.PLAY]: { slot: isMember },
  [COMMAND.WALK]: { x: isNumber, y: isNumber },
  [COMMAND.FIGHT]: { targetId: isNumber },
  [COMMAND.USE]: { targetId: isNumber },
  [COMMAND.WAIT]: { slots: areMembers },
  [COMMAND.FOLLOW]: { slots: areMembers },
  [COMMAND.EQUIP]: { slot: isMember, item: isItem },
  [COMMAND.UNEQUIP]: { slot: isMember, place: isPlace },
  [COMMAND.APPLY]: { item: isItem, slot: orNothing(isMember) },
  [COMMAND.ASSIGN]: { index: (value) => isIndex(value, QUICK_SLOTS), item: (value) => value === null || isItem(value) },
  [COMMAND.EXCHANGE]: { sourceId: isNumber, index: (value) => isIndex(value, 100) },
  [COMMAND.GIVE]: { friendSlot: isNumber, item: isItem, count: isAmount },
  [COMMAND.ASK_TO_JOIN]: { friendSlot: isNumber, memberId: isNumber },
  [COMMAND.BUILD]: { item: isItem, x: isNumber, y: isNumber },
  [COMMAND.LEARN]: { skill: isOneOf(SKILLS) },
  [COMMAND.TOGGLE_SNEAK]: {},
});

// Commands come from another machine, so none is obeyed before it is known to make sense.
export function soundCommands(sent, player) {
  if (!Array.isArray(sent)) return [];
  return sent.filter((command) => Object.hasOwn(ALLOWED, command?.type) && isSound(ALLOWED[command.type], command, player));
}

function isSound(fields, value, player) {
  return typeof value === 'object' && value !== null && Object.entries(fields).every(([field, isFit]) => isFit(value[field], player));
}
