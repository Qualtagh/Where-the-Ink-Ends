export const COMMAND = Object.freeze({
  STEER: 'steer',
  PLAY: 'play',
  WALK: 'walk',
  FIGHT: 'fight',
  USE: 'use',
  HALT: 'halt',
  GO: 'go',
  STRIKE: 'strike',
  FETCH: 'fetch',
  FOLLOW: 'follow',
  EQUIP: 'equip',
  UNEQUIP: 'unequip',
  APPLY: 'apply',
  ASSIGN: 'assign',
  TOGGLE_SLOW: 'toggleSlow',
  TOGGLE_SNEAK: 'toggleSneak',
  TOGGLE_NIGHT: 'toggleNight',
});

export const ORDER = Object.freeze({ FOLLOW: 'follow', GO: 'go', STAY: 'stay', STRIKE: 'strike', FETCH: 'fetch' });

export const EVENT = Object.freeze({
  ARROW: 'arrow', ARROW_STUCK: 'arrowStuck', FIREBALL: 'fireball', BOMB: 'bomb', BURST: 'burst', SWING: 'swing',
  WEAK_SPOT: 'weakSpot', FELL: 'fell', NEST_WOKE: 'nestWoke', NEST_FELL: 'nestFell',
  PROP_HIT: 'propHit', PROP_BROKE: 'propBroke', PROP_CHANGED: 'propChanged', PROP_ADDED: 'propAdded',
  PICKED: 'picked', HEALED: 'healed', SPOKE: 'spoke', ALARM: 'alarm', CHAMBER_FOUND: 'chamberFound',
});
