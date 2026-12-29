import { WATER_REACH } from '../shared/combat.js';
import { ROLE, VERB } from '../shared/constants.js';
import { GLYPH, glyphById } from '../shared/glyphs.js';

export const WATER_STREAM_TINT = 0x2f8fbf;

const WATER_DROP_SCALE = 0.34;

const STREAM_START = 0.22;
const WAVE_STEP = 0.18;
const DROP_GAP = 0.48;
const FLOW_SPEED = 3.6;
const WAVE_FREQ = 5.4;
const WAVE_AMP = 0.15;
const FRINGE_OFFSET = 0.2;
const HOLDER_MATCH = 0.7;

export function waterStreams(world) {
  const streams = [];
  const covered = [];

  for (const stroke of world.strokes ?? []) {
    if (!isWaterStroke(stroke)) continue;
    const stream = {
      id: stroke.id ?? `stroke:${streams.length}`,
      x: stroke.x,
      y: stroke.y,
      angle: stroke.angle ?? stroke.facing ?? 0,
      length: stroke.length ?? WATER_REACH,
    };
    streams.push(stream);
    covered.push(stream);
  }

  for (const actor of world.entities ?? []) {
    if (!sprayingWater(actor)) continue;
    if (covered.some((stream) => nearStream(stream, actor))) continue;
    streams.push({
      id: `held:${actor.id}`,
      x: actor.x,
      y: actor.y,
      angle: streamAngle(world, actor),
      length: heldStreamLength(world, actor),
    });
  }

  return streams;
}

export function layoutWater(origin, angle, length, time = 0) {
  const span = Math.max(0, length ?? 0);
  if (span <= STREAM_START) return [];

  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  const perpX = -dirY;
  const perpY = dirX;
  const flow = time * FLOW_SPEED;
  const placed = [];
  const waveCount = Math.max(2, Math.round((span - STREAM_START) / WAVE_STEP));

  for (let i = 0; i <= waveCount; i += 1) {
    const along = STREAM_START + ((span - STREAM_START) * i) / waveCount;
    const wobble = waveOffset(along, flow, span);
    placed.push(waveSample(
      origin,
      dirX,
      dirY,
      perpX,
      perpY,
      along,
      wobble,
      angle,
      flow,
      false,
    ));
    if (i % 2 === 0) {
      placed.push(waveSample(
        origin,
        dirX,
        dirY,
        perpX,
        perpY,
        along,
        wobble + FRINGE_OFFSET,
        angle,
        flow,
        true,
      ));
      placed.push(waveSample(
        origin,
        dirX,
        dirY,
        perpX,
        perpY,
        along,
        wobble - FRINGE_OFFSET,
        angle,
        flow,
        true,
      ));
    }
  }

  const dropTravel = flow % DROP_GAP;
  for (let along = STREAM_START + dropTravel; along <= span + 1e-9; along += DROP_GAP) {
    const wobble = waveOffset(along, flow, span) * 0.65;
    placed.push({
      glyphId: GLYPH.WATER,
      x: origin.x + dirX * along + perpX * wobble,
      y: origin.y + dirY * along + perpY * wobble,
      facing: angle,
      scale: WATER_DROP_SCALE,
      alpha: 0.92,
    });
  }

  return placed;
}

export function waterRibbon(origin, angle, length, time = 0) {
  const span = Math.max(0, length ?? 0);
  if (span <= STREAM_START) return [];

  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  const perpX = -dirY;
  const perpY = dirX;
  const flow = time * FLOW_SPEED;
  const steps = Math.max(8, Math.round((span - STREAM_START) / 0.1));
  const points = [];

  for (let i = 0; i <= steps; i += 1) {
    const along = STREAM_START + ((span - STREAM_START) * i) / steps;
    const wobble = waveOffset(along, flow, span);
    points.push({
      x: origin.x + dirX * along + perpX * wobble,
      y: origin.y + dirY * along + perpY * wobble,
    });
  }
  return points;
}

function waveSample(origin, dirX, dirY, perpX, perpY, along, offset, angle, flow, fringe) {
  const pulse = 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(along * WAVE_FREQ - flow));
  const sample = {
    glyphId: GLYPH.WATER_WAVE,
    x: origin.x + dirX * along + perpX * offset,
    y: origin.y + dirY * along + perpY * offset,
    facing: angle,
    rotation: angle,
    scale: fringe ? 0.78 : 1.12,
    alpha: fringe ? 0.42 * pulse : 0.95 * pulse,
  };
  if (fringe) sample.fringe = true;
  return sample;
}

function waveOffset(along, flow, span) {
  const fade = 0.35 + 0.65 * Math.min(1, along / Math.max(span, 0.01));
  const phase = along * WAVE_FREQ - flow;
  return (Math.sin(phase) + 0.35 * Math.sin(phase * 2.15 + 0.8)) * WAVE_AMP * fade;
}

function isWaterStroke(stroke) {
  return stroke.kind === VERB.WATER || stroke.verb === VERB.WATER;
}

function sprayingWater(actor) {
  if ((actor.hp ?? 0) <= 0) return false;
  if (glyphById(actor.heldGlyphId)?.verb !== VERB.WATER) return false;
  if ((actor.cooldown ?? 0) <= 0) return false;
  return glyphById(actor.glyphId)?.role === ROLE.ACTOR;
}

function streamAngle(world, actor) {
  if (actor.id === world.heroId) return world.aim ?? actor.facing ?? 0;
  return actor.facing ?? 0;
}

function heldStreamLength(world, actor) {
  if (actor.id !== world.heroId) return WATER_REACH;
  if (!Number.isFinite(world.aimX) || !Number.isFinite(world.aimY)) return WATER_REACH;
  return Math.min(WATER_REACH, Math.hypot(world.aimX - actor.x, world.aimY - actor.y));
}

function nearStream(stream, actor) {
  return Math.hypot(stream.x - actor.x, stream.y - actor.y) <= HOLDER_MATCH;
}
