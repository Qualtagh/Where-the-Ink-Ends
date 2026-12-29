import { GLYPH, glyphById } from './glyphs.js';

// Noto Color Emoji 🗡️ points down-left; catalog aimTurn assumed the opposite lean.
const SLASH_NATIVE_TIP = (3 * Math.PI) / 4;

export function heldPose(actor) {
  const held = glyphById(actor.heldGlyphId);
  if (!held) return null;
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

export function aimedRotation(glyphId, facing) {
  if (glyphId === GLYPH.SLASH) return (facing ?? 0) - SLASH_NATIVE_TIP;
  const turn = glyphById(glyphId)?.aimTurn;
  if (turn == null) return 0;
  return (facing ?? 0) + turn;
}
