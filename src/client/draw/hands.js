export const LEFT = -1;
export const RIGHT = 1;

const TURN_FROM = 0.2;
const HAND = Object.freeze({ x: 0.42, y: -0.5 });
const FLATTENED = 0.8;
const WIDEST_REST = 1.4;

// Aiming nearly straight up or down keeps the side, so that nothing flickers from hand to hand.
export function sideFacing(aim, before) {
  const across = Math.cos(aim);
  if (before !== undefined && Math.abs(across) < TURN_FROM) return before;
  return across > 0 ? RIGHT : LEFT;
}

// A held thing stays on its own side of the body and at rest never leans across it.
export function poseInHand(side, aim, lean, reach, isSwinging) {
  const outward = normal(side === RIGHT ? aim : Math.PI - aim) + lean;
  const turn = isSwinging ? outward : Math.max(-WIDEST_REST, Math.min(WIDEST_REST, outward));
  return {
    x: side * (HAND.x + Math.cos(turn) * reach),
    y: HAND.y + Math.sin(turn) * reach * FLATTENED,
    rotation: side === RIGHT ? turn : Math.PI - turn,
  };
}

function normal(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
