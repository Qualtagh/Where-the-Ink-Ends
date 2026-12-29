import { COMMAND } from './commands.js';
import { FACTION, ORDER, ROLE, VERB } from './constants.js';
import { glyphById } from './glyphs.js';
import { entityById } from './world.js';
import { livingActor, tryMove } from './combat.js';

export const ALLY_SPEED = 9.5;
export const FOLLOW_DISTANCE = 1.35;
export const FOLLOW_SPREAD = 0.7;
export const ARRIVE_REACH = 0.18;

export function applySquad(world, dt, commands) {
  const list = commands ?? [];
  applySelect(world, list);
  applyOrders(world, list);
  moveAllies(world, dt ?? 0);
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

function moveAllies(world, dt) {
  const hero = entityById(world, world.heroId);
  const allies = world.entities.filter((entity) => (
    livingActor(entity)
    && entity.faction === FACTION.PLAYER
    && entity.id !== world.heroId
  ));
  allies.forEach((ally, index) => {
    const goal = allyGoal(world, hero, ally, index, allies.length);
    if (!goal) return;
    stepToward(world, ally, goal.x, goal.y, dt);
  });
}

function allyGoal(world, hero, ally, index, count) {
  if (ally.order === ORDER.MOVE) {
    return { x: ally.orderX, y: ally.orderY };
  }
  if (ally.order === ORDER.ATTACK || ally.order === ORDER.PICKUP) {
    const target = ally.orderTargetId ? entityById(world, ally.orderTargetId) : null;
    if (target) {
      ally.orderX = target.x;
      ally.orderY = target.y;
      return { x: target.x, y: target.y };
    }
  }
  if (!hero || !livingActor(hero)) return { x: ally.orderX, y: ally.orderY };
  return followSlot(hero, index, count);
}

function followSlot(hero, index, count) {
  const back = (hero.facing ?? 0) + Math.PI;
  const spread = count <= 1 ? 0 : (index - (count - 1) / 2) * FOLLOW_SPREAD;
  const angle = back + spread;
  return {
    x: hero.x + Math.cos(angle) * FOLLOW_DISTANCE,
    y: hero.y + Math.sin(angle) * FOLLOW_DISTANCE,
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
