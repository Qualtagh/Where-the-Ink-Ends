import { cellAt, clearLine, coolLine, isHot, isSolid } from './grid.js';
import { createFlow, flowTarget, pathToCool, spreadFlow } from './flow.js';
import { BODY_RADIUS } from './kinds.js';

const TURN_RATE = 12;
const SLOW_PACE = 0.55;
const DIRECT_REACH = 6;
const PROBE = 0.55;
const ROUTE_SECONDS = 1;
const ROUTE_DRIFT = 0.7;
const ROUTE_DRIFT_SHARE = 0.15;
const SIDESTEPS = Object.freeze([0, 0.6, -0.6, 1, -1, 1.5, -1.5]);

export function walk(world, actor, dx, dy, dt) {
  const length = Math.hypot(dx, dy);
  const pace = !actor.flutters && world.map.grid.slow[cellAt(world.map.grid, actor.x, actor.y)] === 1 ? SLOW_PACE : 1;
  const speed = length > 0 ? actor.speed * pace * (actor.gait ?? 1) * (1 + (actor.haste ?? 0)) : 0;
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
  const safe = !flow.wary || coolLine(grid, actor.x, actor.y, goal.x, goal.y);
  const direct = safe && distance < DIRECT_REACH && !isSolid(grid, goal.x, goal.y) && clearLine(grid, actor.x, actor.y, goal.x, goal.y);
  const target = direct ? goal : flowTarget(grid, flow, actor.x, actor.y) ?? (safe ? goal : actor);
  walk(world, actor, target.x - actor.x, target.y - actor.y, dt);
}

export function face(actor, target) {
  actor.aim = Math.atan2(target.y - actor.y, target.x - actor.x);
}

export function faceAhead(actor) {
  actor.aim = Math.atan2(actor.vy, actor.vx);
}

export function fleeHeat(world, actor, dt) {
  const { grid } = world.map;
  if (!isHot(grid, actor.x, actor.y)) return false;
  const [next] = pathToCool(grid, actor.x, actor.y);
  if (!next) return false;
  walk(world, actor, next.x - actor.x, next.y - actor.y, dt);
  faceAhead(actor);
  return true;
}

export function travel(world, actor, goal, dt) {
  actor.route ??= { flow: createFlow(world.map.grid), x: Infinity, y: Infinity, age: 0 };
  const { route } = actor;
  route.flow.wary = actor.player?.hero !== actor;
  route.age += dt;
  const drift = Math.max(ROUTE_DRIFT, Math.hypot(goal.x - actor.x, goal.y - actor.y) * ROUTE_DRIFT_SHARE);
  if (route.age > ROUTE_SECONDS || Math.hypot(route.x - goal.x, route.y - goal.y) > drift) {
    spreadFlow(world.map.grid, route.flow, [goal]);
    Object.assign(route, { x: goal.x, y: goal.y, age: 0 });
  }
  walkToward(world, actor, goal, route.flow, dt);
}
