import { Container, Graphics, Sprite } from '/node_modules/pixi.js/dist/pixi.mjs';
import { BEAM_LENGTH, FACTION, LAYER, ROLE, STATUS, VERB } from '../shared/constants.js';
import { beamRotation, layoutBeam } from '../shared/beam.js';
import { GLYPH, glyphById } from '../shared/glyphs.js';
import { aimedRotation, heldPose } from '../shared/hold.js';
import { entityById } from '../shared/world.js';
import { ATLAS_BAKE_PX } from './atlas.js';

export const PIXELS_PER_UNIT = 24;

const BEAM_GLYPHS = new Set([GLYPH.BEAM_H, GLYPH.BEAM_V, GLYPH.BEAM_D1, GLYPH.BEAM_D2]);
const HOLD_SCALE = 0.72;
const STATUS_SCALE = 0.42;
const TERRAIN_ALPHA = 0.82;
const FRINGE_ALPHA = 0.34;
const LASER_PLAYER = 0x3dff6a;
const LASER_ENEMY = 0xff3b30;
const WET_PUDDLE = 0x3d9ad4;
const GROUND_WARM = Object.freeze({ r: 232, g: 214, b: 186 });
const GROUND_COOL = Object.freeze({ r: 214, g: 224, b: 196 });
const GROUND_DRY = Object.freeze({ r: 236, g: 220, b: 198 });
const GROUND_ALPHA = 0.34;
const FACTION_INK = Object.freeze({
  [FACTION.PLAYER]: 0x2f6f8f,
  [FACTION.ENEMY]: 0x8f3d32,
});

export function createRenderer(app, atlas) {
  const layers = {
    [LAYER.TERRAIN]: new Container(),
    [LAYER.TRAILS]: new Container(),
    [LAYER.UNITS]: new Container(),
    [LAYER.STROKES]: new Container(),
    [LAYER.CAPTIONS]: new Container(),
  };
  for (const name of [LAYER.TERRAIN, LAYER.TRAILS, LAYER.UNITS, LAYER.STROKES, LAYER.CAPTIONS]) {
    app.stage.addChild(layers[name]);
  }

  const ground = new Graphics();
  layers[LAYER.TERRAIN].addChild(ground);
  const marks = new Graphics();
  layers[LAYER.TRAILS].addChild(marks);

  return {
    app,
    atlas,
    layers,
    ground,
    marks,
    sprites: new Map(),
    draw(world, camera) {
      syncCamera(this.app, world, camera);
      const seen = new Set();
      drawGround(this, world, camera);
      drawTerrain(this, seen, world, camera);
      drawMarks(this, world, camera);
      drawEntities(this, seen, world, camera);
      drawStrokes(this, seen, world, camera);
      sweepSprites(this, seen);
    },
  };
}

export function worldToScreen(camera, x, y) {
  return screenOf(camera, x, y);
}

export function screenToWorld(camera, screenX, screenY) {
  if (typeof camera.toWorld === 'function') return camera.toWorld(screenX, screenY);
  const unit = PIXELS_PER_UNIT * (camera.zoom ?? 1);
  return {
    x: camera.x + screenX / unit,
    y: camera.y + screenY / unit,
  };
}

function screenOf(camera, x, y) {
  if (typeof camera.toScreen === 'function') return camera.toScreen(x, y);
  const unit = PIXELS_PER_UNIT * (camera.zoom ?? 1);
  return {
    x: (x - camera.x) * unit,
    y: (y - camera.y) * unit,
  };
}

function syncCamera(app, world, camera) {
  camera.viewWidth = app.screen.width;
  camera.viewHeight = app.screen.height;
  camera.worldWidth = world.width;
  camera.worldHeight = world.height;
  const target = followTarget(world);
  if (typeof camera.setFollowTarget === 'function') camera.setFollowTarget(target);
  if (typeof camera.follow === 'function') {
    if (target) camera.follow(target);
    else if (typeof camera.clamp === 'function') camera.clamp();
    return;
  }
  if (target) {
    camera.x = target.x;
    camera.y = target.y;
  }
}

function followTarget(world) {
  const selected = entityById(world, world.selectedId);
  if (livingPlayer(selected)) return selected;
  return entityById(world, world.heroId) ?? null;
}

function livingPlayer(entity) {
  return Boolean(entity && entity.hp > 0 && entity.faction === FACTION.PLAYER);
}

function drawGround(renderer, world, camera) {
  const graphics = renderer.ground;
  graphics.clear();
  const unit = PIXELS_PER_UNIT * (camera.zoom ?? 1);
  for (const patch of world.ground ?? []) {
    const center = screenOf(camera, patch.x, patch.y);
    graphics.ellipse(center.x, center.y, patch.rx * unit, patch.ry * unit);
    graphics.fill({ color: groundColor(patch.tone), alpha: GROUND_ALPHA });
  }
}

function groundColor(tone) {
  const t = Number.isFinite(tone) ? tone : 0.5;
  if (t < 0.5) return mixInk(GROUND_WARM, GROUND_DRY, t * 2);
  return mixInk(GROUND_DRY, GROUND_COOL, (t - 0.5) * 2);
}

function mixInk(left, right, t) {
  const r = Math.round(left.r + (right.r - left.r) * t);
  const g = Math.round(left.g + (right.g - left.g) * t);
  const b = Math.round(left.b + (right.b - left.b) * t);
  return (r << 16) | (g << 8) | b;
}

function drawTerrain(renderer, seen, world, camera) {
  const layer = renderer.layers[LAYER.TERRAIN];
  for (const mark of world.terrain ?? []) {
    const glyph = glyphById(mark.glyphId);
    const quiet = glyph?.role === ROLE.TERRAIN;
    const foliage = Boolean(glyph?.foliage);
    place(renderer, seen, layer, `t:${mark.id}`, mark.glyphId, mark.x, mark.y, camera, {
      alpha: quiet ? TERRAIN_ALPHA : 1,
      scale: foliage && Number.isFinite(mark.size) && glyph.size
        ? mark.size / glyph.size
        : 1,
      rotation: foliage && Number.isFinite(mark.rotation) ? mark.rotation : 0,
    });
  }
}

function drawMarks(renderer, world, camera) {
  const graphics = renderer.marks;
  graphics.clear();

  for (const entity of world.entities ?? []) {
    const glyph = glyphById(entity.glyphId);
    if (glyph?.role !== ROLE.ACTOR) continue;
    if (entity.status === STATUS.WET) drawWetPuddle(graphics, entity, camera);
    drawFactionMark(graphics, entity, camera);
  }
}

function drawEntities(renderer, seen, world, camera) {
  const layer = renderer.layers[LAYER.UNITS];
  const entities = [...(world.entities ?? [])].sort(compareDrawOrder);
  const time = performance.now() / 1000;

  for (const entity of entities) {
    const glyph = glyphById(entity.glyphId);
    const actor = glyph?.role === ROLE.ACTOR;
    const pulse = actor ? 1 + Math.sin(time * 3.2 + entity.x) * 0.025 : 1;
    place(renderer, seen, layer, `e:${entity.id}`, entity.glyphId, entity.x, entity.y, camera, {
      scale: pulse,
      tint: statusTint(entity.status),
    });
    if (actor) drawStatusOverlay(renderer, seen, layer, entity, camera);
    if (entity.heldGlyphId) drawHeldGlyph(renderer, seen, layer, entity, camera);
  }
}

function drawStrokes(renderer, seen, world, camera) {
  const layer = renderer.layers[LAYER.STROKES];
  const strokes = world.strokes ?? [];
  for (let i = 0; i < strokes.length; i += 1) {
    const stroke = strokes[i];
    const pieces = strokePieces(stroke);
    const tint = isBeamStroke(stroke) ? laserTint(world, stroke) : 0xffffff;
    for (let j = 0; j < pieces.length; j += 1) {
      drawStrokePiece(renderer, seen, layer, `s:${stroke.id ?? i}:${j}`, pieces[j], camera, 1, tint);
    }
  }

  const shots = world.projectiles ?? [];
  for (let i = 0; i < shots.length; i += 1) {
    const shot = shots[i];
    const glyphId = shot.glyphId ?? glyphForKind(shot.kind);
    if (!glyphId) continue;
    place(renderer, seen, layer, `p:${shot.id ?? i}`, glyphId, shot.x, shot.y, camera, {
      rotation: aimedRotation(glyphId, shot.facing ?? shot.angle ?? 0),
    });
  }
}

function drawStrokePiece(renderer, seen, layer, key, piece, camera, alpha, tint = 0xffffff) {
  const fringe = Boolean(piece.fringe);
  place(renderer, seen, layer, key, piece.glyphId, piece.x, piece.y, camera, {
    rotation: strokeRotation(piece),
    scale: fringe ? 0.82 : 1,
    alpha: fringe ? alpha * FRINGE_ALPHA : alpha,
    tint,
  });
}

function strokePieces(stroke) {
  if (Array.isArray(stroke.glyphs)) return stroke.glyphs;
  if (Array.isArray(stroke.placed)) return stroke.placed;
  if (isBeamStroke(stroke)) {
    return layoutBeam(
      { x: stroke.x, y: stroke.y },
      strokeAngle(stroke),
      stroke.length ?? BEAM_LENGTH,
    );
  }
  if (stroke.kind === VERB.SLASH || stroke.glyphId === GLYPH.SLASH) {
    return slashPieces(stroke);
  }
  if (stroke.kind === VERB.BOMB) return blastPieces(stroke);
  if (stroke.kind === VERB.WATER || stroke.kind === VERB.FIRE) {
    return sprayPieces(stroke);
  }
  if (stroke.glyphId && stroke.x != null && stroke.y != null) return [stroke];
  return [];
}

function slashPieces(stroke) {
  const angle = strokeAngle(stroke);
  const length = stroke.length ?? 1.15;
  const glyphId = stroke.glyphId ?? GLYPH.SLASH;
  const pieces = [];
  for (let i = 0; i < 3; i += 1) {
    const distance = length * (0.35 + i * 0.28);
    pieces.push({
      glyphId,
      x: stroke.x + Math.cos(angle) * distance,
      y: stroke.y + Math.sin(angle) * distance,
      facing: angle,
    });
  }
  return pieces;
}

function sprayPieces(stroke) {
  const angle = strokeAngle(stroke);
  const length = stroke.length ?? 1.2;
  const glyphId = stroke.glyphId ?? glyphForKind(stroke.kind);
  const pieces = [];
  for (let i = 0; i < 3; i += 1) {
    const distance = length * (0.28 + i * 0.3);
    pieces.push({
      glyphId,
      x: stroke.x + Math.cos(angle) * distance,
      y: stroke.y + Math.sin(angle) * distance,
      facing: angle,
    });
  }
  return pieces;
}

function blastPieces(stroke) {
  const radius = (stroke.length ?? 1.8) * 0.72;
  const pieces = [{ glyphId: stroke.glyphId ?? GLYPH.BOMB, x: stroke.x, y: stroke.y, facing: 0 }];
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    pieces.push({
      glyphId: GLYPH.FIRE,
      x: stroke.x + Math.cos(angle) * radius,
      y: stroke.y + Math.sin(angle) * radius,
      facing: angle,
    });
  }
  return pieces;
}

function isBeamStroke(stroke) {
  return stroke.kind === VERB.BEAM || stroke.verb === VERB.BEAM;
}

function laserTint(world, stroke) {
  const faction = stroke.faction ?? shooterFaction(world, stroke);
  return faction === FACTION.ENEMY ? LASER_ENEMY : LASER_PLAYER;
}

function shooterFaction(world, stroke) {
  let nearest = null;
  let nearestDistance = 0.85;
  for (const entity of world.entities ?? []) {
    if (glyphById(entity.glyphId)?.role !== ROLE.ACTOR) continue;
    const distance = Math.hypot(entity.x - stroke.x, entity.y - stroke.y);
    if (distance < nearestDistance) {
      nearest = entity;
      nearestDistance = distance;
    }
  }
  return nearest?.faction ?? FACTION.PLAYER;
}

function drawHeldGlyph(renderer, seen, layer, entity, camera) {
  const pose = heldPose(entity);
  if (!pose) return;
  place(
    renderer,
    seen,
    layer,
    `h:${entity.id}`,
    entity.heldGlyphId,
    pose.x,
    pose.y,
    camera,
    { scale: HOLD_SCALE, rotation: pose.rotation },
  );
}

function drawStatusOverlay(renderer, seen, layer, entity, camera) {
  const glyphId = statusGlyph(entity.status);
  if (!glyphId) return;
  place(
    renderer,
    seen,
    layer,
    `u:${entity.id}`,
    glyphId,
    entity.x + 0.38,
    entity.y - 0.42,
    camera,
    { scale: STATUS_SCALE },
  );
}

function drawWetPuddle(graphics, entity, camera) {
  const size = glyphById(entity.glyphId)?.size ?? 1;
  const feet = screenOf(camera, entity.x, entity.y + size * 0.38);
  const body = screenOf(camera, entity.x, entity.y);
  const unit = PIXELS_PER_UNIT * (camera.zoom ?? 1);
  graphics.ellipse(feet.x, feet.y, size * 0.72 * unit, size * 0.32 * unit);
  graphics.fill({ color: WET_PUDDLE, alpha: 0.62 });
  graphics.ellipse(feet.x, feet.y, size * 0.42 * unit, size * 0.18 * unit);
  graphics.fill({ color: 0xb9e4ff, alpha: 0.5 });
  graphics.ellipse(body.x, body.y, size * 0.78 * unit, size * 0.78 * unit);
  graphics.stroke({ width: 2.6, color: 0x2b8ec4, alpha: 0.88 });
}

function drawFactionMark(graphics, entity, camera) {
  const ink = FACTION_INK[entity.faction];
  if (!ink) return;
  const size = glyphById(entity.glyphId)?.size ?? 1;
  const center = screenOf(camera, entity.x, entity.y + size * 0.62);
  const unit = PIXELS_PER_UNIT * camera.zoom;
  const w = 0.16 * unit;
  const h = 0.12 * unit;
  if (entity.faction === FACTION.PLAYER) {
    graphics.poly([center.x, center.y - h, center.x + w, center.y + h, center.x - w, center.y + h]);
  } else {
    graphics.poly([center.x, center.y + h, center.x + w, center.y - h, center.x - w, center.y - h]);
  }
  graphics.fill({ color: ink, alpha: 0.9 });
}

function place(renderer, seen, layer, key, glyphId, x, y, camera, options = {}) {
  const glyph = glyphById(glyphId);
  const texture = renderer.atlas[glyphId];
  if (!glyph || !texture) return;

  let sprite = renderer.sprites.get(key);
  if (!sprite) {
    sprite = new Sprite(texture);
    sprite.anchor.set(0.5);
    layer.addChild(sprite);
    renderer.sprites.set(key, sprite);
  } else if (sprite.texture !== texture) {
    sprite.texture = texture;
  }

  const zoom = camera.zoom ?? 1;
  const unit = PIXELS_PER_UNIT * zoom;
  const screen = screenOf(camera, x, y);
  sprite.x = screen.x;
  sprite.y = screen.y;
  sprite.rotation = options.rotation ?? 0;
  sprite.alpha = options.alpha ?? 1;
  sprite.tint = options.tint ?? 0xffffff;
  sprite.scale.set((glyph.size * (options.scale ?? 1) * unit) / ATLAS_BAKE_PX);
  seen.add(key);
}

function sweepSprites(renderer, seen) {
  for (const [key, sprite] of renderer.sprites) {
    if (seen.has(key)) continue;
    sprite.destroy();
    renderer.sprites.delete(key);
  }
}

function compareDrawOrder(left, right) {
  return drawRank(left) - drawRank(right);
}

function drawRank(entity) {
  const role = glyphById(entity.glyphId)?.role;
  if (role === ROLE.BUILDING) return 0;
  if (role === ROLE.DOOR) return 1;
  if (role === ROLE.LOCK) return 2;
  if (role === ROLE.CORPSE) return 3;
  if (role === ROLE.ACTOR) return 5;
  return 4;
}

function strokeRotation(piece) {
  if (Number.isFinite(piece.rotation)) return piece.rotation;
  if (BEAM_GLYPHS.has(piece.glyphId)) return beamRotation(piece.facing ?? piece.angle ?? 0);
  return aimedRotation(piece.glyphId, piece.facing ?? piece.angle ?? 0);
}

function strokeAngle(stroke) {
  return stroke.angle ?? stroke.facing ?? 0;
}

function statusGlyph(status) {
  if (status === STATUS.BURN) return GLYPH.FIRE;
  return null;
}

function statusTint(status) {
  if (status === STATUS.BURN) return 0xffd0b0;
  return 0xffffff;
}

function glyphForKind(kind) {
  if (kind === VERB.SPEAR) return GLYPH.SPEAR;
  if (kind === VERB.BOMB) return GLYPH.BOMB;
  if (kind === VERB.FIRE) return GLYPH.FIRE;
  if (kind === VERB.WATER) return GLYPH.WATER;
  if (kind === VERB.SLASH) return GLYPH.SLASH;
  if (kind === VERB.BEAM) return GLYPH.BEAM;
  return null;
}
