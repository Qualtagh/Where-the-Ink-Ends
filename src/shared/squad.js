import { COMMAND } from './commands.js';
import { FACTION, ORDER, ROLE, STRATEGY, VERB } from './constants.js';
import { glyphById } from './glyphs.js';
import { entityById } from './world.js';
import { livingActor, tryMove } from './combat.js';

export const ALLY_SPEED = 9.5;
export const FOLLOW_DISTANCE = 1.35;
export const LURK_DISTANCE = 1.9;
export const PATROL_RADIUS = 1.05;
export const PATROL_RATE = 1.35;
export const ARRIVE_REACH = 0.18;
export const REJOIN_DISTANCE = 2.4;
export const LEASH_DISTANCE = 12;

export function applySquad(world, dt, commands) {
  const list = commands ?? [];
  applySelect(world, list);
  applyOrders(world, list);
  moveAllies(world, dt ?? 0, list);
  return world;
}

function applySelect(world, commands) {
  for (const command of commands) {
    if (command.type !== COMMAND.SELECT) continue;
    if (entityById(world, command.id)) world.selectedId = command.id;
  }
}

function applyOrders(world, commands) {
  for (const command of commands) {
    if (command.type !== COMMAND.ORDER) continue;
    const unit = entityById(world, command.id);
    if (!unit || unit.faction !== FACTION.PLAYER || unit.id === world.heroId) continue;
    assignOrder(world, unit, command);
  }
}

function assignOrder(world, unit, command) {
  const target = command.targetId ? entityById(world, command.targetId) : null;
  if (target && livingActor(target) && target.faction === FACTION.ENEMY) {
    unit.order = ORDER.ATTACK;
    unit.orderTargetId = target.id;
    unit.orderX = target.x;
    unit.orderY = target.y;
    return;
  }
  if (target && isPickupTarget(target)) {
    unit.order = ORDER.PICKUP;
    unit.orderTargetId = target.id;
    unit.orderX = target.x;
    unit.orderY = target.y;
    return;
  }
  unit.order = ORDER.MOVE;
  unit.orderTargetId = null;
  unit.orderX = command.x ?? unit.x;
  unit.orderY = command.y ?? unit.y;
}

function isPickupTarget(entity) {
  const glyph = glyphById(entity.glyphId);
  if (!glyph) return false;
  return glyph.role === ROLE.WEAPON
    || glyph.role === ROLE.KEY
    || glyph.verb === VERB.WATER;
}

function moveAllies(world, dt, commands) {
  const hero = entityById(world, world.heroId);
  const steeredId = steeredAllyId(world, commands);
  const allies = world.entities.filter((entity) => (
    livingActor(entity)
    && entity.faction === FACTION.PLAYER
    && entity.id !== world.heroId
  ));
  for (const ally of allies) {
    if (ally.id === steeredId) {
      plantHold(ally, hero);
      continue;
    }
    const goal = allyGoal(world, hero, ally, dt);
    if (!goal) continue;
    stepToward(world, ally, goal.x, goal.y, dt);
  }
}

function steeredAllyId(world, commands) {
  if (!hasMove(commands)) return null;
  const selected = entityById(world, world.selectedId);
  if (!selected || selected.id === world.heroId) return null;
  if (!livingActor(selected) || selected.faction !== FACTION.PLAYER) return null;
  return selected.id;
}

function hasMove(commands) {
  let dx = 0;
  let dy = 0;
  for (const command of commands ?? []) {
    if (command.type !== COMMAND.MOVE_HERO) continue;
    dx += command.dx;
    dy += command.dy;
  }
  return dx !== 0 || dy !== 0;
}

function allyGoal(world, hero, ally, dt) {
  if (ally.order === ORDER.MOVE) {
    if (arrived(ally, ally.orderX, ally.orderY)) {
      plantHold(ally, hero);
      return holdGoal(hero, ally, dt);
    }
    return { x: ally.orderX, y: ally.orderY };
  }
  if (ally.order === ORDER.HOLD) {
    return holdGoal(hero, ally, dt);
  }
  if (ally.order === ORDER.ATTACK || ally.order === ORDER.PICKUP) {
    const target = ally.orderTargetId ? entityById(world, ally.orderTargetId) : null;
    if (target) {
      ally.orderX = target.x;
      ally.orderY = target.y;
      return { x: target.x, y: target.y };
    }
    resumeDefault(ally);
  }
  return strategyGoal(hero, ally, dt);
}

function holdGoal(hero, ally, dt) {
  if (releaseHold(hero, ally)) {
    resumeDefault(ally);
    return strategyGoal(hero, ally, dt);
  }
  return { x: ally.orderX ?? ally.x, y: ally.orderY ?? ally.y };
}

function plantHold(ally, hero) {
  ally.order = ORDER.HOLD;
  ally.orderTargetId = null;
  ally.orderX = ally.x;
  ally.orderY = ally.y;
  const gap = heroGap(hero, ally);
  ally.holdRejoinArmed = gap > REJOIN_DISTANCE;
  ally.holdLeashArmed = gap <= LEASH_DISTANCE;
}

function releaseHold(hero, ally) {
  const gap = heroGap(hero, ally);
  if (!Number.isFinite(gap)) return false;
  if (gap > REJOIN_DISTANCE) ally.holdRejoinArmed = true;
  if (gap <= LEASH_DISTANCE) ally.holdLeashArmed = true;
  if (ally.holdLeashArmed && gap > LEASH_DISTANCE) return true;
  return Boolean(ally.holdRejoinArmed && gap <= REJOIN_DISTANCE);
}

function resumeDefault(ally) {
  ally.order = ORDER.FOLLOW;
  ally.orderTargetId = null;
  ally.holdRejoinArmed = false;
  ally.holdLeashArmed = false;
}

function arrived(ally, x, y) {
  return Math.hypot((x ?? ally.x) - ally.x, (y ?? ally.y) - ally.y) <= ARRIVE_REACH;
}

function heroGap(hero, ally) {
  if (!hero || !livingActor(hero)) return Infinity;
  return Math.hypot(hero.x - ally.x, hero.y - ally.y);
}

function strategyGoal(hero, ally, dt) {
  const strategy = ally.strategy ?? STRATEGY.FOLLOW;
  if (strategy === STRATEGY.STEADY) {
    return { x: ally.homeX ?? ally.x, y: ally.homeY ?? ally.y };
  }
  if (!hero || !livingActor(hero)) {
    return { x: ally.homeX ?? ally.orderX, y: ally.homeY ?? ally.orderY };
  }
  if (strategy === STRATEGY.LURK) return lurkGoal(hero, ally, dt);
  if (strategy === STRATEGY.PATROL) return patrolGoal(hero, ally, dt);
  return followGoal(hero, ally);
}

function followGoal(hero, ally) {
  const slot = nearHero(hero, ally, FOLLOW_DISTANCE);
  return slot;
}

function lurkGoal(hero, ally, dt) {
  ally.phase = (ally.phase ?? 0) + dt;
  const anchor = nearHero(hero, ally, LURK_DISTANCE);
  return {
    x: anchor.x + Math.cos(ally.phase * 0.8) * 0.22,
    y: anchor.y + Math.sin(ally.phase * 1.1) * 0.22,
  };
}

function patrolGoal(hero, ally, dt) {
  ally.phase = (ally.phase ?? 0) + PATROL_RATE * dt;
  const anchor = nearHero(hero, ally, FOLLOW_DISTANCE + 0.35);
  return {
    x: anchor.x + Math.cos(ally.phase) * PATROL_RADIUS,
    y: anchor.y + Math.sin(ally.phase) * PATROL_RADIUS,
  };
}

function nearHero(hero, ally, distance) {
  const stride = hero.stride ?? Math.PI;
  const slot = ally.slot ?? 0;
  const angle = stride + Math.PI + slot * 0.85;
  return {
    x: hero.x + Math.cos(angle) * distance,
    y: hero.y + Math.sin(angle) * distance,
  };
}

function stepToward(world, ally, x, y, dt) {
  const dx = x - ally.x;
  const dy = y - ally.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= ARRIVE_REACH) return;
  const step = Math.min(distance, ALLY_SPEED * dt);
  const nx = ally.x + (dx / distance) * step;
  const ny = ally.y + (dy / distance) * step;
  ally.facing = Math.atan2(dy, dx);
  tryMove(world, ally, nx, ny);
}
