export const HARM = Object.freeze({
  PIERCE: 'pierce', CUT: 'cut', THRUST: 'thrust', CHOP: 'chop', CRUSH: 'crush', FIRE: 'fire', BITE: 'bite', CLAW: 'claw', PUNCH: 'punch', SMASH: 'smash',
});

const { PIERCE, CUT, THRUST, CHOP, CRUSH, FIRE, BITE, CLAW, PUNCH, SMASH } = HARM;

// Splinters are the health lost by bare hands for each point they break off.
const WOOD = Object.freeze({ [CUT]: 0.4, [THRUST]: 0.3, [CHOP]: 1, [CRUSH]: 0.8, [FIRE]: 0.6, [SMASH]: 0.3, splinters: 0.5, burns: 5, catches: 0.35 });
const THIN_WOOD = Object.freeze({ ...WOOD, [PUNCH]: 0.8 });
const CLOTH = Object.freeze({ [CUT]: 1, [THRUST]: 0.7, [CHOP]: 0.8, [CRUSH]: 0.2, [FIRE]: 1, [BITE]: 0.5, [CLAW]: 0.7, burns: 4, catches: 0.5 });

export const MATERIAL = Object.freeze({
  TREE: { [CUT]: 0.25, [CHOP]: 1, [FIRE]: 0.5, burns: 6, catches: 0.16 },
  DEAD_TREE: { [CUT]: 0.35, [CHOP]: 1.4, [FIRE]: 1, burns: 4, catches: 0.3 },
  STUMP: { [CHOP]: 0.6, [CRUSH]: 0.5, [FIRE]: 0.5, burns: 6, catches: 0.16 },
  PLANT: { [CUT]: 1, [THRUST]: 1, [CHOP]: 1, [CRUSH]: 1, [FIRE]: 1, [BITE]: 1, [CLAW]: 1, [PUNCH]: 1, burns: 1.5, catches: 0.25 },
  WOOD,
  THIN_WOOD,
  SLATS: { ...THIN_WOOD, [PIERCE]: 0.5 },
  CLOTH,
  BED: { ...CLOTH, [SMASH]: WOOD[SMASH], splinters: WOOD.splinters },
  PAPER: { [CUT]: 1, [THRUST]: 1, [CHOP]: 1, [CRUSH]: 1, [FIRE]: 2, [BITE]: 1, [CLAW]: 1, [PUNCH]: 1, burns: 2, catches: 0.7 },
  PORCELAIN: { [PIERCE]: 1, [CUT]: 1, [THRUST]: 1, [CHOP]: 1, [CRUSH]: 1, [BITE]: 1, [CLAW]: 1, [PUNCH]: 1 },
  OIL: { [THRUST]: 0.4, [CHOP]: 0.5, [CRUSH]: 1, [FIRE]: 1, [SMASH]: 0.3, splinters: 0.5, burns: 0.6, catches: 1, explodes: true },
  STONE: { [CRUSH]: 1 },
  BRICK: { [CRUSH]: 1 },
  IRON: {},
  ANCIENT: {},
});

export function wear(material, harm) {
  return Math.max(material[harm] ?? 0, harm === SMASH ? wear(material, PUNCH) : 0);
}
