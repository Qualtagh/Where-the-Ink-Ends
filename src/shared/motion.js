import { clearLine, isSolid, cellAt } from './grid.js';
import { flowTarget } from './flow.js';
import { BODY_RADIUS } from './kinds.js';

const TURN_RATE = 12;
const SLOW_PACE = 0.55;
const DIRECT_REACH = 6;
const PROBE = 0.55;
const SIDESTEPS = Object.freeze([0, 0.6, -0.6, 1, -1, 1.5, -1.5]);

export function walk(world, actor, dx, dy, dt) {
  const length = Math.hypot(dx, dy);
  const pace = world.map.grid.slow[cellAt(world.map.grid, actor.x, actor.y)] === 1 ? SLOW_PACE : 1;
  const speed = length > 0 ? actor.speed * pace : 0;
  const ease = 1 - Math.exp(-dt * TURN_RATE);
  actor.vx += ((length > 0 ? (dx / length) * speed : 0) - actor.vx) * ease;
  actor.vy += ((length > 0 ? (dy / length) * speed : 0) - actor.vy) * ease;
  actor.x += actor.vx * dt;
  actor.y += actor.vy * dt;
}

export function walkAroundCorners(world, actor, dx, dy, dt) {
  if (dx === 0 && dy === 0) {
    stand(world, actor, dt);
    return;
  }
  const { grid } = world.map;
  const heading = Math.atan2(dy, dx);
  const turn = SIDESTEPS.find((side) => hasRoomAhead(grid, actor, heading + side)) ?? 0;
  walk(world, actor, Math.cos(heading + turn), Math.sin(heading + turn), dt);
}

function hasRoomAhead(grid, actor, heading) {
  const x = Math.cos(heading);
  const y = Math.sin(heading);
  return [-BODY_RADIUS, 0, BODY_RADIUS].every((shoulder) => (
    !isSolid(grid, actor.x + x * PROBE - y * shoulder, actor.y + y * PROBE + x * shoulder)
  ));
}

export function stand(world, actor, dt) {
  walk(world, actor, 0, 0, dt);
}

export function walkToward(world, actor, goal, flow, dt) {
  const { grid } = world.map;
  const distance = Math.hypot(goal.x - actor.x, goal.y - actor.y);
  const direct = distance < DIRECT_REACH && !isSolid(grid, goal.x, goal.y) && clearLine(grid, actor.x, actor.y, goal.x, goal.y);
  const target = direct ? goal : flowTarget(grid, flow, actor.x, actor.y) ?? goal;
  walk(world, actor, target.x - actor.x, target.y - actor.y, dt);
}

export function face(actor, target) {
  actor.aim = Math.atan2(target.y - actor.y, target.x - actor.x);
}
