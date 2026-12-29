import { BEAM_STEP } from './constants.js';
import { GLYPH } from './glyphs.js';

export const BEAM_FRINGE_OFFSET = 0.07;

const STROKE_GLYPH = GLYPH.BEAM_V;
const STROKE_TURN = -Math.PI / 2;

export function beamRotation(facing) {
  return (facing ?? 0) + STROKE_TURN;
}

export function layoutBeam(origin, angle, length) {
  const placed = [];
  const steps = Math.max(1, Math.round(length / BEAM_STEP));
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  const perpX = -dirY;
  const perpY = dirX;

  for (let i = 0; i <= steps; i += 1) {
    const distance = Math.min(length, i * BEAM_STEP);
    const x = origin.x + dirX * distance;
    const y = origin.y + dirY * distance;
    placed.push(strokeSample(x, y, angle, false));
    placed.push(strokeSample(
      x + perpX * BEAM_FRINGE_OFFSET,
      y + perpY * BEAM_FRINGE_OFFSET,
      angle,
      true,
    ));
    placed.push(strokeSample(
      x - perpX * BEAM_FRINGE_OFFSET,
      y - perpY * BEAM_FRINGE_OFFSET,
      angle,
      true,
    ));
  }
  return placed;
}

function strokeSample(x, y, angle, fringe) {
  const sample = {
    glyphId: STROKE_GLYPH,
    x,
    y,
    facing: angle,
    rotation: beamRotation(angle),
  };
  if (fringe) sample.fringe = true;
  return sample;
}
