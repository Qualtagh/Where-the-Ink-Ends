import { BEAM_STEP } from './constants.js';
import { GLYPH } from './glyphs.js';

export function layoutBeam(origin, angle, length) {
  const placed = [];
  const steps = Math.max(1, Math.round(length / BEAM_STEP));
  const glyphId = beamGlyphId(angle);
  for (let i = 0; i <= steps; i += 1) {
    const distance = Math.min(length, i * BEAM_STEP);
    placed.push({
      glyphId,
      x: origin.x + Math.cos(angle) * distance,
      y: origin.y + Math.sin(angle) * distance,
      facing: angle,
    });
  }
  return placed;
}

function beamGlyphId(angle) {
  const turn = ((angle % Math.PI) + Math.PI) % Math.PI;
  const slice = Math.PI / 8;
  if (turn < slice || turn >= Math.PI - slice) return GLYPH.BEAM_H;
  if (turn < 3 * slice) return GLYPH.BEAM_D2;
  if (turn < 5 * slice) return GLYPH.BEAM_V;
  return GLYPH.BEAM_D1;
}
