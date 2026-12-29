import { COMMAND } from './commands.js';
import { FACTION, HERO_SPEED, QUEST } from './constants.js';
import { applyCombat, livingActor, tryMove } from './combat.js';
import { ensureWalkNav } from './pathfinding.js';
import { applyQuest } from './quest.js';
import { applySpawn } from './spawn.js';
import { ALLY_SPEED, applySquad } from './squad.js';
import { applyTerrain } from './terrain.js';
import { copyWorld, entityById } from './world.js';

export function tick(world, dt, commands) {
  const next = copyWorld(world);
  const list = commands ?? [];
  const step = dt ?? 0;
  if (next.quest === QUEST.WON || next.quest === QUEST.LOST) return next;
  next.walkNav = ensureWalkNav(next, world.walkNav);
  applyMove(next, step, list);
  applyAim(next, list);
  applySquad(next, step, list);
  applyCombat(next, step, list);
  applyTerrain(next, step);
  applySpawn(next, step);
  applyQuest(next);
  return next;
}

function applyMove(world, dt, commands) {
  const unit = moveUnit(world);
  if (!unit) return;
  let dx = 0;
  let dy = 0;
  for (const command of commands) {
    if (command.type !== COMMAND.MOVE_HERO) continue;
    dx += command.dx;
    dy += command.dy;
  }
  if (dx === 0 && dy === 0) return;
  const length = Math.hypot(dx, dy);
  const speed = unit.id === world.heroId ? HERO_SPEED : ALLY_SPEED;
  const nx = unit.x + (dx / length) * speed * dt;
  const ny = unit.y + (dy / length) * speed * dt;
  unit.facing = Math.atan2(dy, dx);
  if (unit.id === world.heroId) unit.stride = unit.facing;
  tryMove(world, unit, nx, ny);
}

function moveUnit(world) {
  const selected = entityById(world, world.selectedId ?? world.heroId);
  if (selected && livingActor(selected) && selected.faction === FACTION.PLAYER) {
    return selected;
  }
  const hero = entityById(world, world.heroId);
  return hero && livingActor(hero) ? hero : null;
}

function applyAim(world, commands) {
  const hero = entityById(world, world.heroId);
  for (const command of commands) {
    if (command.type !== COMMAND.AIM) continue;
    world.aim = command.angle;
    if (Number.isFinite(command.x) && Number.isFinite(command.y)) {
      world.aimX = command.x;
      world.aimY = command.y;
    }
    if (hero) hero.facing = command.angle;
  }
}
