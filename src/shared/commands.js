export const COMMAND = Object.freeze({
  STEER: 'steer',
  SELECT: 'select',
  GO: 'go',
  STRIKE: 'strike',
  FOLLOW: 'follow',
  TOGGLE_SLOW: 'toggleSlow',
});

export const ORDER = Object.freeze({ FOLLOW: 'follow', HOLD: 'hold', STRIKE: 'strike' });

export const EVENT = Object.freeze({
  ARROW: 'arrow', FIREBALL: 'fireball', BURST: 'burst', SWING: 'swing', FELL: 'fell', NEST_WOKE: 'nestWoke', NEST_FELL: 'nestFell',
});
