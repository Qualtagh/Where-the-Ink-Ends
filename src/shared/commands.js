export const COMMAND = Object.freeze({
  STEER: 'steer',
  PLAY: 'play',
  WALK: 'walk',
  FIGHT: 'fight',
  USE: 'use',
  WAIT: 'wait',
  FOLLOW: 'follow',
  EQUIP: 'equip',
  UNEQUIP: 'unequip',
  APPLY: 'apply',
  ASSIGN: 'assign',
  EXCHANGE: 'exchange',
  GIVE: 'give',
  ASK_TO_JOIN: 'askToJoin',
  BUILD: 'build',
  LEARN: 'learn',
  TOGGLE_SNEAK: 'toggleSneak',
  TOGGLE_NIGHT: 'toggleNight',
});

export const ORDER = Object.freeze({ FOLLOW: 'follow', GO: 'go', STAY: 'stay', STRIKE: 'strike', FETCH: 'fetch' });

export const EVENT = Object.freeze({
  ARROW: 'arrow', ARROW_STUCK: 'arrowStuck', FIREBALL: 'fireball', THROWN: 'thrown', SHATTERED: 'shattered', BURST: 'burst', SWING: 'swing',
  WEAK_SPOT: 'weakSpot', FELL: 'fell', NEST_WOKE: 'nestWoke', NEST_FELL: 'nestFell',
  PROP_HIT: 'propHit', PROP_BROKE: 'propBroke', PROP_CHANGED: 'propChanged', PROP_ADDED: 'propAdded', PROP_ERASED: 'propErased', ERASED: 'erased', TIDE_TURNED: 'tideTurned',
  PICKED: 'picked', HEALED: 'healed', SLEPT: 'slept', SPOKE: 'spoke', PICTURES_SHOWN: 'picturesShown', ALARM: 'alarm', BLOCKED: 'blocked', SLAM_BEGUN: 'slamBegun', SLAMMED: 'slammed', DAZED: 'dazed', LURED: 'lured', OFFERS_OPENED: 'offersOpened', CHAMBER_FOUND: 'chamberFound', LOCK_STIRRED: 'lockStirred', KNOCKED: 'knocked', JOINED: 'joined', WISER: 'wiser', EYE_TOUCHED: 'eyeTouched', FLED: 'fled',
});
