import { VERB } from './constants.js';
import { GLYPH, glyphById } from './glyphs.js';

// Noto Color Emoji 🗡️ points down-left; catalog aimTurn assumed the opposite lean.
const SLASH_NATIVE_TIP = (3 * Math.PI) / 4;
const SLASH_SWING = Math.PI * 0.72;

export function heldPose(actor, swing) {
  const held = glyphById(actor.heldGlyphId);
  if (!held) return null;
  if (held.verb === VERB.SLASH) {
    return swordPose(actor, held, Number.isFinite(swing) ? swing : null);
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

export function slashPieces(stroke, swing, actor) {
  const held = glyphById(GLYPH.SLASH);
  const holder = actor ?? {
    x: stroke.x,
    y: stroke.y,
    facing: stroke.angle ?? stroke.facing ?? 0,
    glyphId: GLYPH.HERO,
    heldGlyphId: GLYPH.SLASH,
  };
  const pose = swordPose(
    {
      ...holder,
      facing: stroke.angle ?? stroke.facing ?? holder.facing ?? 0,
      heldGlyphId: GLYPH.SLASH,
    },
    held,
    Number.isFinite(swing) ? swing : 0,
  );
  return [{
    glyphId: stroke.glyphId ?? GLYPH.SLASH,
    x: pose.x,
    y: pose.y,
    rotation: pose.rotation,
    pivot: pose.pivot,
  }];
}

export function aimedRotation(glyphId, facing) {
  if (glyphId === GLYPH.SLASH) return (facing ?? 0) - SLASH_NATIVE_TIP;
  const turn = glyphById(glyphId)?.aimTurn;
  if (turn == null) return 0;
  return (facing ?? 0) + turn;
}

function swordPose(actor, held, swing) {
  const handle = swordHandle(actor, held);
  const facing = actor.facing ?? 0;
  const blade = swing == null ? facing : slashBlade(facing, swing);
  return {
    x: handle.x,
    y: handle.y,
    rotation: aimedRotation(held.id, blade),
    pivot: 'handle',
  };
}

function swordHandle(actor, held) {
  const body = glyphById(actor.glyphId);
  const facing = actor.facing ?? 0;
  const reach = (body?.size ?? 1) * 0.5 + held.holdReach;
  const side = held.holdSide;
  const perp = facing + Math.PI / 2;
  return {
    x: actor.x + Math.cos(facing) * reach + Math.cos(perp) * side,
    y: actor.y + Math.sin(facing) * reach + Math.sin(perp) * side,
  };
}

function slashBlade(facing, swing) {
  return facing + SLASH_SWING / 2 - SLASH_SWING * clamp01(swing);
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}
