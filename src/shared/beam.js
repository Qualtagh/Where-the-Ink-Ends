import { BEAM_STEP } from './constants.js';
import { GLYPH } from './glyphs.js';

export const BEAM_FRINGE_OFFSET = 0.28;

const MIX_BAND = Math.PI / 16;
const STROKE_FAMILIES = [
  { glyphId: GLYPH.BEAM_H, center: 0 },
  { glyphId: GLYPH.BEAM_D2, center: Math.PI / 4 },
  { glyphId: GLYPH.BEAM_V, center: Math.PI / 2 },
  { glyphId: GLYPH.BEAM_D1, center: (3 * Math.PI) / 4 },
];

export function layoutBeam(origin, angle, length) {
  const placed = [];
  const steps = Math.max(1, Math.round(length / BEAM_STEP));
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  const perpX = -dirY;
  const perpY = dirX;
  const strokes = strokeGlyphIds(angle);

  for (let i = 0; i <= steps; i += 1) {
    const distance = Math.min(length, i * BEAM_STEP);
    const x = origin.x + dirX * distance;
    const y = origin.y + dirY * distance;
    const glyphId = strokes[i % strokes.length];
    placed.push({ glyphId, x, y, facing: angle });
    placed.push({
      glyphId,
      x: x + perpX * BEAM_FRINGE_OFFSET,
      y: y + perpY * BEAM_FRINGE_OFFSET,
      facing: angle,
      fringe: true,
    });
    placed.push({
      glyphId,
      x: x - perpX * BEAM_FRINGE_OFFSET,
      y: y - perpY * BEAM_FRINGE_OFFSET,
      facing: angle,
      fringe: true,
    });
  }
  return placed;
}

function strokeGlyphIds(angle) {
  const turn = wrapTurn(angle);
  const ranked = STROKE_FAMILIES
    .map((family) => ({
      glyphId: family.glyphId,
      distance: turnDistance(turn, family.center),
    }))
    .sort((left, right) => left.distance - right.distance);
  if (ranked[1].distance - ranked[0].distance < MIX_BAND) {
    return [ranked[0].glyphId, ranked[1].glyphId];
  }
  return [ranked[0].glyphId];
}

function wrapTurn(angle) {
  return ((angle % Math.PI) + Math.PI) % Math.PI;
}

function turnDistance(left, right) {
  const delta = Math.abs(left - right);
  return Math.min(delta, Math.PI - delta);
}
