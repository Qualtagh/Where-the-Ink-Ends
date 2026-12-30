export const WORLD_WIDTH = 128;
export const WORLD_HEIGHT = 72;
export const TERRAIN_REACH = 0.55;
export const TICK_HZ = 60;
export const HERO_SPEED = 11;
export const SQUAD_SIZE = 3;
export const ALLY_COUNT = 2;
export const HERO_HP = 5;
export const ALLY_HP = 4;
export const ENEMY_HP = 3;
export const GROWTH_KILLS = 5;
export const BEAM_LENGTH = 18;
export const BEAM_STEP = 0.72;
export const SERVER_PORT = 4173;

export const FACTION = Object.freeze({
  PLAYER: 'player',
  ENEMY: 'enemy',
  NEUTRAL: 'neutral',
});

export const STATUS = Object.freeze({
  NONE: 'none',
  BURN: 'burn',
  WET: 'wet',
});

export const ORDER = Object.freeze({
  FOLLOW: 'follow',
  MOVE: 'move',
  HOLD: 'hold',
  ATTACK: 'attack',
  PICKUP: 'pickup',
});

export const STRATEGY = Object.freeze({
  FOLLOW: 'follow',
  LURK: 'lurk',
  PATROL: 'patrol',
  STEADY: 'steady',
});

export const QUEST = Object.freeze({
  TAKE_KEY: 'takeKey',
  OPEN_DOOR: 'openDoor',
  EXTRACT: 'extract',
  WON: 'won',
  LOST: 'lost',
});

export const ROLE = Object.freeze({
  ACTOR: 'actor',
  WEAPON: 'weapon',
  PICKUP: 'pickup',
  BUILDING: 'building',
  DOOR: 'door',
  LOCK: 'lock',
  KEY: 'key',
  TERRAIN: 'terrain',
  EFFECT: 'effect',
  CORPSE: 'corpse',
});

export const VERB = Object.freeze({
  SLASH: 'slash',
  BOMB: 'bomb',
  SPEAR: 'spear',
  BEAM: 'beam',
  FIRE: 'fire',
  WATER: 'water',
  KEY: 'key',
  LOCK: 'lock',
  EXTRACT: 'extract',
  NONE: 'none',
});

export const LAYER = Object.freeze({
  TERRAIN: 'terrain',
  TRAILS: 'trails',
  UNITS: 'units',
  STROKES: 'strokes',
  CAPTIONS: 'captions',
});

export const FONT = Object.freeze({
  SANS: 'Noto Sans',
  SYMBOLS: 'Noto Sans Symbols 2',
  EMOJI: 'Noto Color Emoji',
  EMOJI_LINE: 'Noto Emoji',
});
