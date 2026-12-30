export const COMMAND = Object.freeze({
  STEER: 'steer',
  USE: 'use',
  SELECT: 'select',
  GO: 'go',
  STRIKE: 'strike',
  FETCH: 'fetch',
  FOLLOW: 'follow',
  EQUIP: 'equip',
  EAT: 'eat',
  TOGGLE_SLOW: 'toggleSlow',
});

export const ORDER = Object.freeze({ FOLLOW: 'follow', HOLD: 'hold', STRIKE: 'strike', FETCH: 'fetch' });

export const EVENT = Object.freeze({
  ARROW: 'arrow', ARROW_STUCK: 'arrowStuck', FIREBALL: 'fireball', BURST: 'burst', SWING: 'swing',
  FELL: 'fell', NEST_WOKE: 'nestWoke', NEST_FELL: 'nestFell',
  PROP_HIT: 'propHit', PROP_BROKE: 'propBroke', PROP_CHANGED: 'propChanged', PROP_ADDED: 'propAdded',
  PICKED: 'picked', HEALED: 'healed', SPOKE: 'spoke', SLEPT: 'slept',
});
