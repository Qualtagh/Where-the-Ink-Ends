import { ATTACK } from './kinds.js';
import { EVENT } from './commands.js';
import { clearLine, isSolid } from './grid.js';
import { forEachNear, nearestOf } from './crowd.js';

export const CHEST = 0.55;
const ARROW_SPEED = 22;
const ARROW_RANGE = 15;
const ARROW_REACH = 0.3;
const FIREBALL_SPEED = 13;
const FIREBALL_RADIUS = 2.1;
const SLASH_ARC = 1.1;
const SWING_SECONDS = 0.18;
const HURT_SECONDS = 0.1;

export function isStanding(actor) {
  return actor.health > 0;
}

export function sees(world, from, target) {
  return clearLine(world.map.grid, from.x, from.y, target.x, target.y);
}

export function attack(world, actor, angle, target = null) {
  actor.cooldown = actor.pause;
  actor.swing = SWING_SECONDS;
  actor.aim = angle;
  if (actor.attack === ATTACK.ARROW) {
    loose(world, actor, angle, actor.damage);
    return;
  }
  if (actor.attack === ATTACK.FIREBALL) {
    throwFireball(world, actor, target);
    return;
  }
  world.events.push({ type: EVENT.SWING, attack: actor.attack, x: actor.x, y: actor.y, angle });
  if (actor.attack === ATTACK.SLASH) sweep(world, actor, angle);
  else if (target) hurt(world, target, actor.damage);
}

export function loose(world, source, angle, damage) {
  const shot = {
    id: world.nextId, attack: ATTACK.ARROW, x: source.x, y: source.y, angle, damage, left: ARROW_RANGE / ARROW_SPEED,
  };
  world.nextId += 1;
  world.shots.push(shot);
  world.events.push({ type: EVENT.ARROW, shot });
}

export function hurt(world, target, damage) {
  if (!isStanding(target)) return;
  target.health = Math.max(0, target.health - damage);
  target.hurt = HURT_SECONDS;
  if (isStanding(target)) return;
  world.events.push({ type: target.brood === undefined ? EVENT.FELL : EVENT.NEST_FELL, actor: target });
}

export function advanceShots(world, dt) {
  world.shots = world.shots.filter((shot) => {
    shot.left -= dt;
    const ended = shot.attack === ATTACK.ARROW ? flyArrow(world, shot, dt) : flyFireball(world, shot, dt);
    return !ended;
  });
}

export function foeNear(world, x, y, reach, accept) {
  return nearestOf(world.foeCrowd, x, y, reach, (foe) => isStanding(foe) && (!accept || accept(foe)));
}

function flyArrow(world, shot, dt) {
  shot.x += Math.cos(shot.angle) * ARROW_SPEED * dt;
  shot.y += Math.sin(shot.angle) * ARROW_SPEED * dt;
  if (shot.left <= 0 || isSolid(world.map.grid, shot.x, shot.y)) return true;
  const target = foeNear(world, shot.x, shot.y, 1.2, (foe) => (
    Math.hypot(foe.x - shot.x, foe.y - shot.y) < foe.size + ARROW_REACH
  ));
  if (!target) return false;
  hurt(world, target, shot.damage);
  return true;
}

function throwFireball(world, actor, target) {
  const seconds = Math.max(0.05, Math.hypot(target.x - actor.x, target.y - actor.y) / FIREBALL_SPEED);
  const shot = {
    id: world.nextId, attack: ATTACK.FIREBALL, x: actor.x, y: actor.y, goalX: target.x, goalY: target.y, damage: actor.damage, left: seconds, seconds,
  };
  world.nextId += 1;
  world.shots.push(shot);
  world.events.push({ type: EVENT.FIREBALL, shot });
}

function flyFireball(world, shot, dt) {
  const part = Math.min(1, dt / Math.max(dt, shot.left + dt));
  shot.x += (shot.goalX - shot.x) * part;
  shot.y += (shot.goalY - shot.y) * part;
  if (shot.left > 0) return false;
  forEachNear(world.foeCrowd, shot.goalX, shot.goalY, FIREBALL_RADIUS, (foe) => hurt(world, foe, shot.damage));
  world.events.push({ type: EVENT.BURST, x: shot.goalX, y: shot.goalY });
  return true;
}

function sweep(world, actor, angle) {
  forEachNear(world.foeCrowd, actor.x, actor.y, actor.reach + 0.4, (foe) => {
    const direction = Math.atan2(foe.y - actor.y, foe.x - actor.x);
    const turn = Math.abs(Math.atan2(Math.sin(direction - angle), Math.cos(direction - angle)));
    if (turn < SLASH_ARC) hurt(world, foe, actor.damage);
  });
}
