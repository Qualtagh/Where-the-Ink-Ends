import { COMMAND } from './commands.js';
import { HERO_SPEED, QUEST } from './constants.js';
import { applyCombat, livingActor, tryMove } from './combat.js';
import { applyQuest } from './quest.js';
import { applySpawn } from './spawn.js';
import { applySquad } from './squad.js';
import { applyTerrain } from './terrain.js';
import { copyWorld, entityById } from './world.js';

export function tick(world, dt, commands) {
  const next = copyWorld(world);
  const list = commands ?? [];
  const step = dt ?? 0;
  if (next.quest === QUEST.WON || next.quest === QUEST.LOST) return next;
  applyMoveHero(next, step, list);
  applyAim(next, list);
  applySquad(next, step, list);
  applyCombat(next, step, list);
  applyTerrain(next, step);
  applySpawn(next, step);
  applyQuest(next);
  return next;
}

function applyMoveHero(world, dt, commands) {
  const hero = entityById(world, world.heroId);
  if (!hero || !livingActor(hero)) return;
  let dx = 0;
  let dy = 0;
  for (const command of commands) {
    if (command.type !== COMMAND.MOVE_HERO) continue;
    dx += command.dx;
    dy += command.dy;
  }
  if (dx === 0 && dy === 0) return;
  const length = Math.hypot(dx, dy);
  const nx = hero.x + (dx / length) * HERO_SPEED * dt;
  const ny = hero.y + (dy / length) * HERO_SPEED * dt;
  hero.facing = Math.atan2(dy, dx);
  hero.stride = hero.facing;
  tryMove(world, hero, nx, ny);
}

function applyAim(world, commands) {
  const hero = entityById(world, world.heroId);
  for (const command of commands) {
    if (command.type !== COMMAND.AIM) continue;
    world.aim = command.angle;
    if (hero) hero.facing = command.angle;
  }
}
