import { GLYPH, glyphById } from './glyphs.js';

// Noto Color Emoji 🗡️ points down-left; catalog aimTurn assumed the opposite lean.
const SLASH_NATIVE_TIP = (3 * Math.PI) / 4;
const SLASH_SWING = Math.PI * 0.72;
const SLASH_TRAIL = 5;

export function heldPose(actor, swing) {
  const held = glyphById(actor.heldGlyphId);
  if (!held) return null;
  if (held.id === GLYPH.SLASH && Number.isFinite(swing)) {
    return slashHeldPose(actor, held, swing);
  }
  const body = glyphById(actor.glyphId);
  const facing = actor.facing ?? 0;
  const reach = (body?.size ?? 1) * 0.5 + held.holdReach;
  const side = held.holdSide;
  const perp = facing + Math.PI / 2;
  return {
    x: actor.x + Math.cos(facing) * reach + Math.cos(perp) * side,
    y: actor.y + Math.sin(facing) * reach + Math.sin(perp) * side,
    rotation: aimedRotation(held.id, facing),
  };
}

export function slashArcPieces(stroke) {
  const angle = stroke.angle ?? stroke.facing ?? 0;
  const radius = stroke.length ?? 1.15;
  const glyphId = stroke.glyphId ?? GLYPH.SLASH;
  const pieces = [];
  for (let i = 0; i < SLASH_TRAIL; i += 1) {
    const progress = i / (SLASH_TRAIL - 1);
    const pose = slashArcPose(stroke, angle, progress, radius);
    pieces.push({
      glyphId,
      x: pose.x,
      y: pose.y,
      facing: pose.blade,
    });
  }
  return pieces;
}

export function aimedRotation(glyphId, facing) {
  if (glyphId === GLYPH.SLASH) return (facing ?? 0) - SLASH_NATIVE_TIP;
  const turn = glyphById(glyphId)?.aimTurn;
  if (turn == null) return 0;
  return (facing ?? 0) + turn;
}

function slashHeldPose(actor, held, swing) {
  const body = glyphById(actor.glyphId);
  const facing = actor.facing ?? 0;
  const radius = (body?.size ?? 1) * 0.5 + held.holdReach;
  const pose = slashArcPose(actor, facing, clamp01(swing), radius);
  return {
    x: pose.x,
    y: pose.y,
    rotation: aimedRotation(held.id, pose.blade),
  };
}

function slashArcPose(origin, angle, progress, radius) {
  const phi = angle + SLASH_SWING / 2 - SLASH_SWING * progress;
  return {
    x: origin.x + Math.cos(phi) * radius,
    y: origin.y + Math.sin(phi) * radius,
    blade: phi - Math.PI / 2,
  };
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}
