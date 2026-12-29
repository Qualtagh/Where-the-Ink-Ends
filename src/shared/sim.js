import { COMMAND } from './commands.js';
import { HERO_SPEED } from './constants.js';
import { copyWorld, entityById } from './world.js';

export function tick(world, dt, commands) {
  const next = copyWorld(world);
  applyMoveHero(next, dt, commands);
  return next;
}

function applyMoveHero(world, dt, commands) {
  const hero = entityById(world, world.heroId);
  if (!hero) return;
  let dx = 0;
  let dy = 0;
  for (const command of commands) {
    if (command.type !== COMMAND.MOVE_HERO) continue;
    dx += command.dx;
    dy += command.dy;
  }
  if (dx === 0 && dy === 0) return;
  const length = Math.hypot(dx, dy);
  hero.x += (dx / length) * HERO_SPEED * dt;
  hero.y += (dy / length) * HERO_SPEED * dt;
  hero.facing = Math.atan2(dy, dx);
}
