export const HARM = Object.freeze({ PIERCE: 'pierce', CUT: 'cut', CHOP: 'chop', MINE: 'mine', FIRE: 'fire', CLAW: 'claw' });

const { PIERCE, CUT, CHOP, MINE, FIRE, CLAW } = HARM;

export const MATERIAL = Object.freeze({
  TREE: { [CUT]: 0.7, [CHOP]: 2, [MINE]: 0.4, [FIRE]: 0.5, burns: 6, catches: 0.16 },
  DEAD_TREE: { [CUT]: 1, [CHOP]: 2.5, [MINE]: 0.6, [FIRE]: 1, burns: 4, catches: 0.3 },
  PLANT: { [CUT]: 1, [CHOP]: 1, [MINE]: 1, [FIRE]: 1, [CLAW]: 1, burns: 1.5, catches: 0.25 },
  WOOD: { [CUT]: 1, [CHOP]: 2, [MINE]: 1, [FIRE]: 0.6, burns: 5, catches: 0.35 },
  CLOTH: { [CUT]: 1, [CHOP]: 1, [MINE]: 0.6, [FIRE]: 1, [CLAW]: 0.5, burns: 4, catches: 0.5 },
  PAPER: { [CUT]: 1, [CHOP]: 1, [MINE]: 1, [FIRE]: 2, [CLAW]: 1, burns: 2, catches: 0.7 },
  PORCELAIN: { [PIERCE]: 1, [CUT]: 1, [CHOP]: 1, [MINE]: 1, [CLAW]: 1 },
  OIL: { [CHOP]: 0.5, [MINE]: 1, [FIRE]: 1, burns: 0.6, catches: 1, explodes: true },
  STONE: { [MINE]: 1 },
  BRICK: { [MINE]: 1 },
  IRON: {},
});

export function wear(material, harm) {
  return material[harm] ?? 0;
}
