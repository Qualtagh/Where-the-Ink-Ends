import { BEAM_STEP } from './constants.js';
import { GLYPH } from './glyphs.js';

export const BEAM_FRINGE_OFFSET = 0.28;
export const PULSE_DASH = 1.6;
export const PULSE_GAP = 0.9;

const FAMILY_SPAN = Math.PI / 4;
const PURE_BAND = 0.2;
const MIN_STEP = 0.22;
const OFF_AXIS_DENSITY = 0.55;
const MIX_DENSITY = 0.5;
const STROKE_FAMILIES = [
  { glyphId: GLYPH.BEAM_H, native: 0 },
  { glyphId: GLYPH.BEAM_D2, native: Math.PI / 4 },
  { glyphId: GLYPH.BEAM_V, native: Math.PI / 2 },
  { glyphId: GLYPH.BEAM_D1, native: (3 * Math.PI) / 4 },
];

export function layoutBeam(origin, angle, length) {
  const placed = [];
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  const perpX = -dirY;
  const perpY = dirX;
  const blend = strokeBlend(angle);
  const step = sampleStep(blend);
  const steps = Math.max(1, Math.round(length / step));

  for (let i = 0; i <= steps; i += 1) {
    const distance = Math.min(length, (i * length) / steps);
    const x = origin.x + dirX * distance;
    const y = origin.y + dirY * distance;
    const family = strokeFamily(blend, i);
    placed.push(strokeSample(family, x, y, angle, false));
    placed.push(strokeSample(
      family,
      x + perpX * BEAM_FRINGE_OFFSET,
      y + perpY * BEAM_FRINGE_OFFSET,
      angle,
      true,
    ));
    placed.push(strokeSample(
      family,
      x - perpX * BEAM_FRINGE_OFFSET,
      y - perpY * BEAM_FRINGE_OFFSET,
      angle,
      true,
    ));
  }
  return placed;
}

export function pulseDashes(length) {
  const dashes = [];
  const span = length ?? 0;
  let distance = 0;
  while (distance < span - 1e-9) {
    const dash = Math.min(PULSE_DASH, span - distance);
    dashes.push({ start: distance, length: dash });
    distance += PULSE_DASH + PULSE_GAP;
  }
  return dashes;
}

export function layoutPulse(origin, angle, length) {
  const placed = [];
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  for (const dash of pulseDashes(length)) {
    const dashOrigin = {
      x: origin.x + dirX * dash.start,
      y: origin.y + dirY * dash.start,
    };
    placed.push(...layoutBeam(dashOrigin, angle, dash.length));
  }
  return placed;
}

function strokeBlend(angle) {
  const turn = wrapTurn(angle);
  const sector = Math.min(STROKE_FAMILIES.length - 1, Math.floor(turn / FAMILY_SPAN));
  const from = STROKE_FAMILIES[sector];
  const to = STROKE_FAMILIES[(sector + 1) % STROKE_FAMILIES.length];
  const t = (turn - sector * FAMILY_SPAN) / FAMILY_SPAN;
  return { from, to, t, mix: mixAmount(t) };
}

function mixAmount(t) {
  if (t <= PURE_BAND) return 0;
  if (t >= 1 - PURE_BAND) return 1;
  return (t - PURE_BAND) / (1 - 2 * PURE_BAND);
}

function sampleStep(blend) {
  const off = 2 * Math.min(blend.t, 1 - blend.t);
  const mixFill = blend.mix <= 0 || blend.mix >= 1
    ? 0
    : 1 - Math.abs(2 * blend.mix - 1);
  const density = 1 + OFF_AXIS_DENSITY * off + MIX_DENSITY * mixFill;
  return Math.max(MIN_STEP, BEAM_STEP / density);
}

function strokeFamily(blend, index) {
  if (blend.mix <= 0) return blend.from;
  if (blend.mix >= 1) return blend.to;
  const before = Math.floor(index * blend.mix);
  const after = Math.floor((index + 1) * blend.mix);
  return after > before ? blend.to : blend.from;
}

function strokeSample(family, x, y, angle, fringe) {
  const sample = {
    glyphId: family.glyphId,
    x,
    y,
    facing: angle,
    rotation: 0,
  };
  if (fringe) sample.fringe = true;
  return sample;
}

function wrapTurn(angle) {
  return ((angle % Math.PI) + Math.PI) % Math.PI;
}
