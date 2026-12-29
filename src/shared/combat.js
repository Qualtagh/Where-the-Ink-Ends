import { BEAM_FRINGE_OFFSET, layoutBeam, PULSE_DASH, PULSE_GAP } from './beam.js';
import { COMMAND } from './commands.js';
import {
  BEAM_LENGTH,
  FACTION,
  GROWTH_KILLS,
  ORDER,
  ROLE,
  STATUS,
  VERB,
} from './constants.js';
import { GLYPH, glyphById } from './glyphs.js';
import { ensureWalkNav, navBlocks, stepAlongPath } from './pathfinding.js';
import { blocked } from './terrain.js';
import { entityById } from './world.js';

export const ACTOR_RADIUS = 0.3;
export const PICKUP_REACH = 0.7;
export const SLASH_LENGTH = 1.35;
export const SLASH_REACH = 0.55;
export const SLASH_DAMAGE = 1;
export const SLASH_TTL = 0.12;
export const BOMB_THROW_DISTANCE = 5.4;
export const BOMB_FLIGHT = 0.5;
export const BOMB_ARC_HEIGHT = 1.8;
export const BOMB_RADIUS = 1.8;
export const BOMB_DAMAGE = 2;
export const BOMB_TTL = 0.18;
export const SPEAR_SPEED = 14;
export const SPEAR_LIFE = 0.7;
export const SPEAR_RADIUS = 0.22;
export const SPEAR_DAMAGE = 1;
export const BEAM_DAMAGE = 1;
export const BEAM_RADIUS = BEAM_FRINGE_OFFSET;
export const BEAM_TTL = 0.14;
export const PULSE_SPEED = 24;
export const PULSE_COOLDOWN = (PULSE_DASH + PULSE_GAP) / PULSE_SPEED;
export const PULSE_LIFE = BEAM_LENGTH / PULSE_SPEED;
export const WATER_REACH = 3.6;
export const WATER_STREAM_TTL = 0.22;
export const WATER_COOLDOWN = 0.1;
export const WATER_PUSH = 0.42;
export const WATER_STREAM_PAD = 0.55;
export const WATER_STREAM_RADIUS = 0.12;
export const WET_SECONDS = 2;
export const PLANT_STREAM_GAP = 0.7;
export const FIRE_REACH = 0.7;
export const FIRE_COOLDOWN = 0.32;
export const ENEMY_FIRE_COOLDOWN = 0.78;
export const HURT_COOLDOWN = 0.5;
export const GROWN_DAMAGE_BONUS = 1;
export const ENEMY_SPEED = 7.4;
export const ENEMY_SIGHT = 24;
export const ALLY_FIGHT_REACH = 8;

export function applyCombat(world, dt, commands) {
  const step = dt ?? 0;
  const list = commands ?? [];
  world.projectiles ??= [];
  world.strokes ??= [];
  world.terrain ??= [];
  coolActors(world, step);
  collectPickups(world);
  applyDefend(world, list);
  fireHero(world, list);
  fightAllies(world);
  actEnemies(world, step);
  advanceProjectiles(world, step);
  advancePulses(world, step);
  ageStrokes(world, step);
  growHero(world);
  return world;
}

export function blockedAt(world, x, y, radius = ACTOR_RADIUS) {
  if (x < radius || y < radius || x > world.width - radius || y > world.height - radius) {
    return true;
  }
  const nav = world.walkNav;
  if (nav && radius === nav.radius) return navBlocks(nav, x, y);
  return blocked(world, x, y, radius);
}

export function tryMove(world, entity, nx, ny) {
  if (!blockedAt(world, nx, entity.y)) entity.x = nx;
  if (!blockedAt(world, entity.x, ny)) entity.y = ny;
}

export function livingActor(entity) {
  return glyphById(entity.glyphId)?.role === ROLE.ACTOR && entity.hp > 0;
}

function coolActors(world, dt) {
  for (const entity of world.entities) {
    if (!livingActor(entity)) continue;
    entity.cooldown = Math.max(0, (entity.cooldown ?? 0) - dt);
    entity.hurtCooldown = Math.max(0, (entity.hurtCooldown ?? 0) - dt);
    ageWet(entity, dt);
  }
}

function collectPickups(world) {
  const taken = new Set();
  const items = world.entities.filter((entity) => !livingActor(entity));
  for (const actor of world.entities) {
    if (!livingActor(actor) || actor.faction !== FACTION.PLAYER) continue;
    for (const item of items) {
      if (taken.has(item.id) || item.id === actor.id) continue;
      if (Math.hypot(item.x - actor.x, item.y - actor.y) > PICKUP_REACH) continue;
      if (takePickup(world, actor, item)) taken.add(item.id);
    }
  }
  if (taken.size === 0) return;
  world.entities = world.entities.filter((entity) => !taken.has(entity.id));
}

function takePickup(world, actor, item) {
  const glyph = glyphById(item.glyphId);
  if (!glyph) return false;
  if (glyph.role === ROLE.KEY || glyph.verb === VERB.KEY) {
    actor.heldKey = true;
    const hero = entityById(world, world.heroId);
    if (hero) hero.heldKey = true;
    return true;
  }
  if (!canHold(glyph)) return false;
  if (actor.heldGlyphId && actor.heldGlyphId !== item.glyphId) {
    dropHeld(world, actor);
  }
  actor.heldGlyphId = item.glyphId;
  return true;
}

function canHold(glyph) {
  return glyph.role === ROLE.WEAPON || glyph.verb === VERB.WATER;
}

function dropHeld(world, actor) {
  const glyph = glyphById(actor.heldGlyphId);
  if (!glyph || !canHold(glyph)) return;
  const facing = actor.facing ?? 0;
  const dropReach = PICKUP_REACH + 0.25;
  world.entities.push(makeItem(
    `drop:${actor.id}:${actor.heldGlyphId}:${world.entities.length}`,
    actor.heldGlyphId,
    actor.x - Math.cos(facing) * dropReach,
    actor.y - Math.sin(facing) * dropReach,
  ));
}

function applyDefend(world, commands) {
  const hero = entityById(world, world.heroId);
  if (!hero) return;
  hero.defending = livingActor(hero) && commands.some((command) => command.type === COMMAND.DEFEND);
}

function fireHero(world, commands) {
  if (!commands.some((command) => command.type === COMMAND.FIRE)) return;
  const hero = entityById(world, world.heroId);
  if (!hero || !livingActor(hero)) return;
  fireActor(world, hero, world.aim ?? hero.facing ?? 0);
}

function fightAllies(world) {
  for (const ally of world.entities) {
    if (!livingActor(ally) || ally.faction !== FACTION.PLAYER || ally.id === world.heroId) continue;
    const target = allyFightTarget(world, ally);
    if (!target) continue;
    const angle = Math.atan2(target.y - ally.y, target.x - ally.x);
    ally.facing = angle;
    fireActor(world, ally, angle, target);
  }
}

function allyFightTarget(world, ally) {
  if (ally.orderTargetId) {
    const ordered = entityById(world, ally.orderTargetId);
    if (ordered && livingActor(ordered) && ordered.faction === FACTION.ENEMY) {
      if (Math.hypot(ordered.x - ally.x, ordered.y - ally.y) <= fightReach(ally)) {
        return ordered;
      }
    }
  }
  return nearestFoe(world, ally, Math.max(ALLY_FIGHT_REACH, fightReach(ally)));
}

function actEnemies(world, dt) {
  const nav = ensureWalkNav(world);
  world.walkNav = nav;
  for (const enemy of world.entities) {
    if (!livingActor(enemy) || enemy.faction !== FACTION.ENEMY) continue;
    const prey = nearestPlayer(world, enemy, ENEMY_SIGHT);
    if (!prey) continue;
    const angle = Math.atan2(prey.y - enemy.y, prey.x - enemy.x);
    const distance = Math.hypot(prey.x - enemy.x, prey.y - enemy.y);
    const reach = fightReach(enemy);
    if (distance > reach * 0.85) {
      stepAlongPath(world, enemy, prey.x, prey.y, dt, ENEMY_SPEED, nav);
    } else {
      enemy.facing = angle;
    }
    if (distance <= reach) fireActor(world, enemy, angle, prey);
  }
}

function fireActor(world, actor, angle, target = null) {
  if ((actor.cooldown ?? 0) > 0) return;
  const verb = heldVerb(actor);
  if (verb === VERB.SLASH || verb === VERB.NONE) slash(world, actor, angle);
  else if (verb === VERB.BOMB) throwBomb(world, actor, angle);
  else if (verb === VERB.SPEAR) throwSpear(world, actor, angle);
  else if (verb === VERB.BEAM) {
    if (actor.heldGlyphId === GLYPH.PULSE) firePulse(world, actor, angle, target);
    else fireBeam(world, actor, angle, target);
  }
  else if (verb === VERB.WATER) sprayWater(world, actor, angle, target);
  else if (verb === VERB.FIRE) ignite(world, actor, angle);
  actor.cooldown = weaponCooldown(actor);
}

function heldVerb(actor) {
  if (actor.heldGlyphId) return glyphById(actor.heldGlyphId)?.verb ?? VERB.NONE;
  if (actor.faction === FACTION.ENEMY) return VERB.SLASH;
  return VERB.NONE;
}

function slash(world, actor, angle) {
  const damage = weaponDamage(actor, SLASH_DAMAGE);
  world.strokes.push({
    kind: VERB.SLASH,
    x: actor.x,
    y: actor.y,
    angle,
    length: SLASH_LENGTH,
    ttl: SLASH_TTL,
    glyphId: GLYPH.SLASH,
  });
  for (const target of foesOf(world, actor)) {
    if (!hitsStroke(actor, angle, SLASH_LENGTH, target, SLASH_REACH)) continue;
    hurt(world, target, damage, actor.faction, actor);
  }
}

function throwBomb(world, actor, angle) {
  const speed = BOMB_THROW_DISTANCE / BOMB_FLIGHT;
  world.projectiles.push({
    kind: VERB.BOMB,
    x: actor.x,
    y: actor.y,
    groundX: actor.x,
    groundY: actor.y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    angle,
    ttl: BOMB_FLIGHT,
    flight: BOMB_FLIGHT,
    z: 0,
    glyphId: GLYPH.BOMB,
    faction: actor.faction,
    damage: weaponDamage(actor, BOMB_DAMAGE),
    ownerId: actor.id,
  });
}

function throwSpear(world, actor, angle) {
  world.projectiles.push(shot(actor, angle, VERB.SPEAR, GLYPH.SPEAR, SPEAR_SPEED, SPEAR_LIFE, weaponDamage(actor, SPEAR_DAMAGE)));
}

function shot(actor, angle, kind, glyphId, speed, life, damage) {
  return {
    kind,
    x: actor.x,
    y: actor.y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    angle,
    ttl: life,
    glyphId,
    faction: actor.faction,
    damage,
    ownerId: actor.id,
  };
}

function weaponCooldown(actor) {
  if (actor.heldGlyphId === GLYPH.PULSE) return PULSE_COOLDOWN;
  if (heldVerb(actor) === VERB.WATER) return WATER_COOLDOWN;
  return actor.faction === FACTION.ENEMY ? ENEMY_FIRE_COOLDOWN : FIRE_COOLDOWN;
}

function fireBeam(world, actor, angle, target) {
  const origin = { x: actor.x, y: actor.y };
  const reach = shotLimit(world, actor, BEAM_LENGTH, target);
  const length = firstSolidDistance(world, origin.x, origin.y, angle, reach, BEAM_RADIUS);
  world.strokes.push({
    kind: VERB.BEAM,
    x: actor.x,
    y: actor.y,
    angle,
    length,
    ttl: BEAM_TTL,
    glyphId: GLYPH.BEAM,
    faction: actor.faction,
    glyphs: layoutBeam(origin, angle, length),
  });
  const damage = weaponDamage(actor, BEAM_DAMAGE);
  for (const target of foesOf(world, actor)) {
    if (!hitsBeamSegment(origin, angle, length, target, beamHitPad(target))) continue;
    hurt(world, target, damage, actor.faction, actor);
  }
}

function firePulse(world, actor, angle, target) {
  const stroke = {
    kind: VERB.BEAM,
    x: actor.x,
    y: actor.y,
    angle,
    length: PULSE_DASH,
    ttl: PULSE_LIFE,
    glyphId: GLYPH.PULSE,
    faction: actor.faction,
    damage: weaponDamage(actor, BEAM_DAMAGE),
    speed: PULSE_SPEED,
    traveled: 0,
    maxTravel: shotLimit(world, actor, BEAM_LENGTH, target),
    glyphs: [],
  };
  world.strokes.push(stroke);
  placePulse(world, stroke);
  strikePulse(world, stroke, actor.x, actor.y, 0);
}

function sprayWater(world, actor, angle, target) {
  const reach = shotLimit(world, actor, WATER_REACH, target);
  const length = firstSolidDistance(
    world,
    actor.x,
    actor.y,
    angle,
    reach,
    WATER_STREAM_RADIUS,
  );
  world.strokes.push({
    kind: VERB.WATER,
    x: actor.x,
    y: actor.y,
    angle,
    length,
    ttl: WATER_STREAM_TTL,
    glyphId: GLYPH.WATER,
    faction: actor.faction,
  });
  wetActor(actor);
  const origin = { x: actor.x, y: actor.y };
  for (const other of world.entities) {
    if (other.id === actor.id) continue;
    if (livingActor(other)) {
      if (!hitsStroke(origin, angle, length, other, WATER_STREAM_PAD)) continue;
      wetActor(other);
      if (isFoe(actor, other)) pushAlong(world, other, angle, WATER_PUSH);
      continue;
    }
    if (other.glyphId !== GLYPH.FIRE) continue;
    if (!hitsStroke(origin, angle, length, other, WATER_STREAM_PAD)) continue;
    other.glyphId = GLYPH.WET;
  }
  douseFireAlong(world, origin, angle, length);
  growAlongStream(world, origin, angle, length);
}

function ignite(world, actor, angle) {
  world.strokes.push({
    kind: VERB.FIRE,
    x: actor.x,
    y: actor.y,
    angle,
    length: FIRE_REACH,
    ttl: SLASH_TTL,
    glyphId: GLYPH.FIRE,
  });
  for (const target of foesOf(world, actor)) {
    if (!hitsStroke(actor, angle, FIRE_REACH, target, SLASH_REACH)) continue;
    burnActor(target);
    hurt(world, target, weaponDamage(actor, SLASH_DAMAGE), actor.faction, actor);
  }
}

function advanceProjectiles(world, dt) {
  const kept = [];
  for (const projectile of world.projectiles) {
    projectile.ttl -= dt;
    if (projectile.kind === VERB.BOMB) {
      flyBomb(projectile, dt);
      if (projectile.ttl > 0 && !outOfWorld(world, bombGroundX(projectile), bombGroundY(projectile))) {
        kept.push(projectile);
        continue;
      }
      explodeBomb(world, projectile);
      continue;
    }
    const fromX = projectile.x;
    const fromY = projectile.y;
    projectile.x += projectile.vx * dt;
    projectile.y += projectile.vy * dt;
    if (projectile.ttl <= 0) continue;
    if (outOfWorld(world, projectile.x, projectile.y)) continue;
    const radius = SPEAR_RADIUS;
    const travel = Math.hypot(projectile.x - fromX, projectile.y - fromY);
    const heading = travel > 1e-9
      ? Math.atan2(projectile.y - fromY, projectile.x - fromX)
      : (projectile.angle ?? 0);
    const obstacleAt = firstSolidDistance(world, fromX, fromY, heading, travel, radius);
    const victimHit = firstVictimAlong(
      world,
      projectile,
      fromX,
      fromY,
      heading,
      travel,
      radius + ACTOR_RADIUS,
    );
    if (victimHit && victimHit.distance <= obstacleAt) {
      hurt(world, victimHit.victim, projectile.damage, projectile.faction, projectile);
      continue;
    }
    if (obstacleAt <= travel) continue;
    kept.push(projectile);
  }
  world.projectiles = kept;
}

function flyBomb(bomb, dt) {
  const groundX = bombGroundX(bomb) + bomb.vx * dt;
  const groundY = bombGroundY(bomb) + bomb.vy * dt;
  const flight = bomb.flight ?? BOMB_FLIGHT;
  const flown = Math.min(1, Math.max(0, 1 - bomb.ttl / flight));
  bomb.groundX = groundX;
  bomb.groundY = groundY;
  bomb.z = 4 * BOMB_ARC_HEIGHT * flown * (1 - flown);
  bomb.x = groundX;
  bomb.y = groundY - bomb.z;
}

function bombGroundX(bomb) {
  return bomb.groundX ?? bomb.x;
}

function bombGroundY(bomb) {
  return bomb.groundY ?? bomb.y;
}

function explodeBomb(world, bomb) {
  const x = bombGroundX(bomb);
  const y = bombGroundY(bomb);
  world.strokes.push({
    kind: VERB.BOMB,
    x,
    y,
    angle: bomb.angle ?? 0,
    length: BOMB_RADIUS,
    ttl: BOMB_TTL,
    glyphId: GLYPH.BOMB,
  });
  for (const entity of world.entities) {
    if (!livingActor(entity) || entity.faction === bomb.faction) continue;
    if (Math.hypot(entity.x - x, entity.y - y) > BOMB_RADIUS) continue;
    hurt(world, entity, bomb.damage, bomb.faction, { x, y });
  }
}

function firstVictimAlong(world, projectile, fromX, fromY, angle, travel, reach) {
  let nearest = null;
  let nearestDistance = travel + 1e-9;
  for (const entity of world.entities) {
    if (!livingActor(entity) || entity.faction === projectile.faction) continue;
    if (entity.faction === FACTION.NEUTRAL) continue;
    const hitAt = rayHitsCircle(fromX, fromY, angle, entity.x, entity.y, reach);
    if (hitAt == null || hitAt > nearestDistance) continue;
    nearest = entity;
    nearestDistance = hitAt;
  }
  return nearest ? { victim: nearest, distance: nearestDistance } : null;
}

function shotLimit(world, actor, maxRange, target) {
  if (target) {
    return Math.min(maxRange, Math.hypot(target.x - actor.x, target.y - actor.y));
  }
  if (actor.id !== world.heroId) return maxRange;
  if (!Number.isFinite(world.aimX) || !Number.isFinite(world.aimY)) return maxRange;
  return Math.min(maxRange, Math.hypot(world.aimX - actor.x, world.aimY - actor.y));
}

function pulseTravel(stroke) {
  return Number.isFinite(stroke.maxTravel) ? stroke.maxTravel : BEAM_LENGTH;
}

function firstSolidDistance(world, x, y, angle, maxLength, radius) {
  if (maxLength <= 0) return 0;
  const solids = solidBodies(world);
  if (overlapsSolid(solids, x, y, radius)) return 0;
  let nearest = maxLength;
  for (const solid of solids) {
    const hit = rayHitsCircle(x, y, angle, solid.x, solid.y, radius + solid.radius);
    if (hit == null || hit < 0 || hit > nearest) continue;
    nearest = hit;
  }
  return nearest;
}

function solidBodies(world) {
  const bodies = [];
  collectSolids(bodies, world.entities);
  collectSolids(bodies, world.terrain);
  return bodies;
}

function collectSolids(bodies, items) {
  for (const item of items ?? []) {
    const glyph = glyphById(item.glyphId);
    if (!glyph?.solid) continue;
    const size = Number.isFinite(item.size) ? item.size : glyph.size;
    bodies.push({ x: item.x, y: item.y, radius: size / 2 });
  }
}

function overlapsSolid(solids, x, y, radius) {
  for (const solid of solids) {
    if (Math.hypot(solid.x - x, solid.y - y) <= radius + solid.radius) return true;
  }
  return false;
}

function rayHitsCircle(ox, oy, angle, cx, cy, radius) {
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  const fx = ox - cx;
  const fy = oy - cy;
  const b = fx * dirX + fy * dirY;
  const c = fx * fx + fy * fy - radius * radius;
  if (c > 0 && b > 0) return null;
  const disc = b * b - c;
  if (disc < 0) return null;
  const first = -b - Math.sqrt(disc);
  if (first >= 0) return first;
  const second = -b + Math.sqrt(disc);
  if (second >= 0) return 0;
  return null;
}

function advancePulses(world, dt) {
  for (const stroke of world.strokes) {
    if (!isPulseStroke(stroke) || stroke.ttl <= 0) continue;
    const fromX = stroke.x;
    const fromY = stroke.y;
    const step = stroke.speed * dt;
    stroke.x += Math.cos(stroke.angle) * step;
    stroke.y += Math.sin(stroke.angle) * step;
    stroke.traveled += step;
    placePulse(world, stroke);
    strikePulse(world, stroke, fromX, fromY, step);
    if (stroke.traveled >= pulseTravel(stroke) || outOfWorld(world, stroke.x, stroke.y)) {
      stroke.ttl = 0;
    }
  }
}

function isPulseStroke(stroke) {
  return stroke.glyphId === GLYPH.PULSE && Number.isFinite(stroke.speed);
}

function placePulse(world, stroke) {
  const remain = Math.max(0, pulseTravel(stroke) - stroke.traveled);
  const want = Math.min(PULSE_DASH, remain);
  const clear = firstSolidDistance(world, stroke.x, stroke.y, stroke.angle, want, BEAM_RADIUS);
  stroke.length = clear;
  stroke.glyphs = clear > 0
    ? layoutBeam({ x: stroke.x, y: stroke.y }, stroke.angle, clear)
    : [];
  if (clear + 1e-4 < want) stroke.ttl = 0;
}

function strikePulse(world, stroke, fromX, fromY, step) {
  if (stroke.ttl <= 0 && stroke.length <= 0) return;
  const reach = step + Math.max(stroke.length, 0);
  for (const target of world.entities) {
    if (!livingActor(target) || target.faction === stroke.faction) continue;
    if (target.faction === FACTION.NEUTRAL) continue;
    if (!hitsStroke({ x: fromX, y: fromY }, stroke.angle, reach, target, beamHitPad(target))) {
      continue;
    }
    hurt(world, target, stroke.damage, stroke.faction, { x: fromX, y: fromY });
    stroke.ttl = 0;
    return;
  }
}

function hitsBeamSegment(origin, angle, length, target, pad) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const tx = target.x - origin.x;
  const ty = target.y - origin.y;
  const along = tx * dx + ty * dy;
  if (along < 0 || along > length) return false;
  const px = origin.x + dx * along;
  const py = origin.y + dy * along;
  return Math.hypot(target.x - px, target.y - py) <= pad;
}

function beamHitPad(target) {
  const size = glyphById(target.glyphId)?.size ?? ACTOR_RADIUS * 2;
  return size / 2 + BEAM_RADIUS;
}

function ageStrokes(world, dt) {
  world.strokes = world.strokes
    .map((stroke) => ({ ...stroke, ttl: stroke.ttl - dt }))
    .filter((stroke) => stroke.ttl > 0);
}

function hurt(world, target, amount, attackerFaction, origin) {
  if (!livingActor(target)) return;
  if (blocksGuard(world, target, origin)) return;
  if ((target.hurtCooldown ?? 0) > 0) return;
  target.hp = Math.max(0, target.hp - amount);
  target.hurtCooldown = HURT_COOLDOWN;
  if (target.hp > 0) return;
  kill(world, target, attackerFaction);
}

function blocksGuard(world, target, origin) {
  if (!target.defending || target.id !== world.heroId) return false;
  if (!origin) return true;
  const dx = origin.x - target.x;
  const dy = origin.y - target.y;
  if (dx === 0 && dy === 0) return true;
  const facing = target.facing ?? world.aim ?? 0;
  return dx * Math.cos(facing) + dy * Math.sin(facing) >= 0;
}

function kill(world, target, attackerFaction) {
  const wasEnemy = target.faction === FACTION.ENEMY;
  if (target.heldGlyphId && canHold(glyphById(target.heldGlyphId) ?? {})) {
    world.entities.push(makeItem(
      `drop:${target.id}`,
      target.heldGlyphId,
      target.x,
      target.y,
    ));
  }
  target.glyphId = GLYPH.CORPSE;
  target.hp = 0;
  target.heldGlyphId = null;
  target.status = STATUS.NONE;
  target.faction = FACTION.NEUTRAL;
  target.orderTargetId = null;
  if (attackerFaction === FACTION.PLAYER && wasEnemy) {
    world.kills += 1;
  }
}

function growHero(world) {
  if (world.kills < GROWTH_KILLS) return;
  const hero = entityById(world, world.heroId);
  if (!hero || hero.glyphId !== GLYPH.HERO) return;
  hero.glyphId = GLYPH.HERO_GROWN;
}

function weaponDamage(actor, base) {
  return actor.glyphId === GLYPH.HERO_GROWN ? base + GROWN_DAMAGE_BONUS : base;
}

function fightReach(actor) {
  const verb = heldVerb(actor);
  if (verb === VERB.BEAM) return BEAM_LENGTH;
  if (verb === VERB.SPEAR) return 6;
  if (verb === VERB.BOMB) return BOMB_THROW_DISTANCE;
  if (verb === VERB.WATER) return WATER_REACH;
  return SLASH_LENGTH + SLASH_REACH;
}

function foesOf(world, actor) {
  return world.entities.filter((entity) => (
    livingActor(entity)
    && entity.faction !== actor.faction
    && entity.faction !== FACTION.NEUTRAL
  ));
}

function nearestFoe(world, actor, reach) {
  return nearestMatch(world, actor, reach, (entity) => (
    livingActor(entity)
    && entity.faction !== actor.faction
    && entity.faction !== FACTION.NEUTRAL
  ));
}

function nearestPlayer(world, actor, reach) {
  return nearestMatch(world, actor, reach, (entity) => (
    livingActor(entity) && entity.faction === FACTION.PLAYER
  ));
}

function nearestMatch(world, actor, reach, match) {
  let nearest = null;
  let nearestDistance = reach;
  for (const entity of world.entities) {
    if (entity.id === actor.id || !match(entity)) continue;
    const distance = Math.hypot(entity.x - actor.x, entity.y - actor.y);
    if (distance <= nearestDistance) {
      nearest = entity;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function hitsStroke(origin, angle, length, target, pad) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const tx = target.x - origin.x;
  const ty = target.y - origin.y;
  const along = Math.max(0, Math.min(length, tx * dx + ty * dy));
  const px = origin.x + dx * along;
  const py = origin.y + dy * along;
  return Math.hypot(target.x - px, target.y - py) <= pad;
}

function wetActor(actor) {
  actor.status = STATUS.WET;
  actor.wetAge = 0;
}

function ageWet(actor, dt) {
  if (actor.status !== STATUS.WET) {
    delete actor.wetAge;
    return;
  }
  actor.wetAge = (actor.wetAge ?? 0) + dt;
  if (actor.wetAge < WET_SECONDS) return;
  actor.status = STATUS.NONE;
  delete actor.wetAge;
}

function burnActor(actor) {
  if (actor.status === STATUS.WET) return;
  actor.status = STATUS.BURN;
}

function isFoe(actor, other) {
  return other.faction !== actor.faction && other.faction !== FACTION.NEUTRAL;
}

function pushAlong(world, target, angle, distance) {
  tryMove(
    world,
    target,
    target.x + Math.cos(angle) * distance,
    target.y + Math.sin(angle) * distance,
  );
}

function douseFireAlong(world, origin, angle, length) {
  for (const mark of world.terrain) {
    if (mark.glyphId !== GLYPH.FIRE) continue;
    if (!hitsStroke(origin, angle, length, mark, WATER_STREAM_PAD)) continue;
    mark.glyphId = GLYPH.WET;
    delete mark.burnAge;
  }
}

function growAlongStream(world, origin, angle, length) {
  if (length <= 0) return;
  const tip = {
    x: origin.x + Math.cos(angle) * length,
    y: origin.y + Math.sin(angle) * length,
  };
  restoreAshNear(world, origin, angle, length);
  if (blocked(world, tip.x, tip.y, ACTOR_RADIUS)) return;
  if (foliageNear(world, tip.x, tip.y, PLANT_STREAM_GAP)) return;
  world.terrain.push({
    id: nextTerrainId(world, 'grown'),
    glyphId: GLYPH.SPROUT,
    x: tip.x,
    y: tip.y,
    size: glyphById(GLYPH.SPROUT).size,
    rotation: 0,
  });
}

function restoreAshNear(world, origin, angle, length) {
  for (const mark of world.terrain) {
    if (mark.glyphId !== GLYPH.ASH) continue;
    if (!hitsStroke(origin, angle, length, mark, WATER_STREAM_PAD)) continue;
    mark.glyphId = GLYPH.SPROUT;
    mark.size = glyphById(GLYPH.SPROUT).size;
    mark.rotation = mark.rotation ?? 0;
  }
}

function foliageNear(world, x, y, reach) {
  return world.terrain.some((mark) => (
    glyphById(mark.glyphId)?.foliage
    && Math.hypot(mark.x - x, mark.y - y) <= reach
  ));
}

function nextTerrainId(world, prefix) {
  const used = new Set(world.terrain.map((mark) => mark.id));
  let index = world.terrain.length;
  let id = `${prefix}${index}`;
  while (used.has(id)) {
    index += 1;
    id = `${prefix}${index}`;
  }
  return id;
}

function outOfWorld(world, x, y) {
  return x < 0 || y < 0 || x > world.width || y > world.height;
}

function makeItem(id, glyphId, x, y) {
  return {
    id,
    glyphId,
    x,
    y,
    facing: 0,
    faction: FACTION.NEUTRAL,
    hp: 1,
    status: STATUS.NONE,
    heldGlyphId: null,
    order: ORDER.FOLLOW,
    orderX: x,
    orderY: y,
    orderTargetId: null,
  };
}
