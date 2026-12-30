import { EVENT } from './commands.js';
import { forEachNear, nearestOf } from './crowd.js';
import { clearLine, isSolid } from './grid.js';
import { ATTACK, WEAPONS } from './items.js';
import { HARM } from './materials.js';
import { girthOf, harmProp, igniteAround, PROP_KINDS, propNear } from './props.js';

export const CHEST = 0.55;
const ARROW_SPEED = 22;
const ARROW_RANGE = 15;
const ARROW_REACH = 0.3;
const ARROW_FAN = 0.11;
const TRUNK = 0.35;
const SOLID_THING_REACH = 1.3;
const FIREBALL_SPEED = 13;
const FIREBALL_RADIUS = 2.1;
const SWING_SECONDS = 0.18;
const HURT_SECONDS = 0.1;
const ELBOW_ROOM = 0.4;

export function isStanding(actor) {
  return actor.health > 0;
}

export function isHostile(foe) {
  return foe.awake !== false;
}

export function sees(world, from, target) {
  const distance = Math.hypot(target.x - from.x, target.y - from.y);
  const clear = target.solid ? Math.max(0, distance - girthOf(target) - 0.5) : distance;
  const share = distance > 0 ? clear / distance : 0;
  return clearLine(world.map.grid, from.x, from.y, from.x + (target.x - from.x) * share, from.y + (target.y - from.y) * share);
}

export function arm(member, weapon) {
  const { reach, pause, damage } = WEAPONS[weapon];
  Object.assign(member, { weapon, reach, pause, damage });
}

export function attack(world, actor, goal, target = null) {
  const angle = Math.atan2(goal.y - actor.y, goal.x - actor.x);
  const weapon = WEAPONS[actor.weapon];
  actor.cooldown = actor.pause;
  actor.swing = SWING_SECONDS;
  actor.aim = angle;
  if (weapon.attack === ATTACK.ARROW) {
    for (let i = 0; i < weapon.arrows; i += 1) {
      loose(world, actor, angle + (i - (weapon.arrows - 1) / 2) * ARROW_FAN, actor.damage, weapon.pierces);
    }
    return;
  }
  if (weapon.attack === ATTACK.FIREBALL) {
    throwFireball(world, actor, goal);
    return;
  }
  world.events.push({ type: EVENT.SWING, attack: weapon.attack, x: actor.x, y: actor.y, angle, reach: actor.reach });
  if (weapon.attack === ATTACK.SLASH) sweep(world, actor, angle, weapon.arc);
  else if (target) strike(world, actor, target, weapon.harm);
  if (weapon.attack === ATTACK.SLASH && (actor === world.hero || isProp(target))) hew(world, actor, angle, weapon, target);
}

export function loose(world, source, angle, damage, pierces = 0) {
  const shot = {
    id: world.nextId, attack: ATTACK.ARROW, x: source.x, y: source.y, angle, damage, pierces, struck: [], left: ARROW_RANGE / ARROW_SPEED,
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
  if (target.brood === undefined) world.events.push({ type: EVENT.FELL, actor: target });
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

function isProp(target) {
  return target !== null && PROP_KINDS[target.kind] !== undefined;
}

function strike(world, actor, target, harm) {
  if (isProp(target)) harmProp(world, target, harm, actor.damage);
  else hurt(world, target, actor.damage);
}

function flyArrow(world, shot, dt) {
  shot.x += Math.cos(shot.angle) * ARROW_SPEED * dt;
  shot.y += Math.sin(shot.angle) * ARROW_SPEED * dt;
  if (shot.left <= 0) return true;
  const blocked = isSolid(world.map.grid, shot.x, shot.y);
  const prop = propNear(world, shot.x, shot.y, SOLID_THING_REACH, (thing) => (
    (blocked && thing.solid) || (stopsArrows(thing) && Math.hypot(thing.x - shot.x, thing.y - shot.y) < TRUNK)
  ));
  if (blocked || prop) {
    if (prop) harmProp(world, prop, HARM.PIERCE, shot.damage);
    if (!prop || isStanding(prop)) world.events.push({ type: EVENT.ARROW_STUCK, x: shot.x, y: shot.y, angle: shot.angle });
    return true;
  }
  const target = foeNear(world, shot.x, shot.y, 1.2, (foe) => (
    Math.hypot(foe.x - shot.x, foe.y - shot.y) < foe.size + ARROW_REACH && !shot.struck.includes(foe.id)
  ));
  if (!target) return false;
  hurt(world, target, shot.damage);
  shot.struck.push(target.id);
  return shot.struck.length > shot.pierces;
}

function stopsArrows(thing) {
  return thing.solid || PROP_KINDS[thing.kind].hit !== undefined;
}

function throwFireball(world, actor, goal) {
  const distance = Math.hypot(goal.x - actor.x, goal.y - actor.y);
  const share = Math.min(1, (actor.reach + 1) / distance);
  const seconds = Math.max(0.05, (distance * share) / FIREBALL_SPEED);
  const shot = {
    id: world.nextId, attack: ATTACK.FIREBALL, x: actor.x, y: actor.y,
    goalX: actor.x + (goal.x - actor.x) * share, goalY: actor.y + (goal.y - actor.y) * share, damage: actor.damage, left: seconds,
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
  const { goalX: x, goalY: y } = shot;
  forEachNear(world.foeCrowd, x, y, FIREBALL_RADIUS, (foe) => hurt(world, foe, shot.damage));
  const hit = propNear(world, x, y, 1);
  if (hit) harmProp(world, hit, HARM.FIRE, shot.damage);
  igniteAround(world, x, y, FIREBALL_RADIUS);
  world.events.push({ type: EVENT.BURST, x, y, size: 1 });
  return true;
}

function sweep(world, actor, angle, arc) {
  forEachNear(world.foeCrowd, actor.x, actor.y, actor.reach + ELBOW_ROOM, (foe) => {
    if (turnBetween(angle, actor, foe) < arc) hurt(world, foe, actor.damage);
  });
}

function hew(world, actor, angle, { harm, arc }, target) {
  const reach = actor.reach + ELBOW_ROOM;
  const prop = isProp(target) ? target : propNear(world, actor.x, actor.y, reach + 0.6, (thing) => (
    Math.hypot(thing.x - actor.x, thing.y - actor.y) < reach + girthOf(thing) - 0.3 && turnBetween(angle, actor, thing) < arc
  ));
  if (prop && isStanding(prop)) harmProp(world, prop, harm, actor.damage);
}

function turnBetween(angle, actor, target) {
  const direction = Math.atan2(target.y - actor.y, target.x - actor.x);
  return Math.abs(Math.atan2(Math.sin(direction - angle), Math.cos(direction - angle)));
}
