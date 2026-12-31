import { noise } from './noise.js';

export const SHORE = 60;
// The blank in the east reaches below the shore, over the edge of the one in the south, so that no gap is left between them.
export const TIDE_END = SHORE + 4;
export const ROAD_END = 101;
// Bare page below the road, so that the view can centre on whoever begins there.
export const PAGE_END = 114;

const HALF_WIDTH = 7;
const RAGGED = 3;

export function roadX(y) {
  const bends = 1.4 + Math.min(1, Math.max(0, (y - SHORE) / 12)) * 2.6;
  return 49.6 + Math.sin(y * 0.17) * bends;
}

// The page south of the shore holds nothing but the road and a strip on each side of it.
export function isUnwritten(x, y) {
  if (y > ROAD_END + raggedness(x, y)) return true;
  return y > SHORE + raggedness(x, y) + 1 && Math.abs(x - roadX(y)) > HALF_WIDTH + raggedness(y, x);
}

export function isBehind(front, x, y) {
  return y > SHORE && y > front + raggedness(x, y);
}

function raggedness(x, y) {
  return (noise(x * 0.35, y * 0.35) - 0.5) * RAGGED;
}
