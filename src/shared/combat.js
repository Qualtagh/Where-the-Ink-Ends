import { EVENT } from './commands.js';
import { forEachNear, nearestOf } from './crowd.js';
import { clearLine, isSolid } from './grid.js';
import { ATTACK, ITEMS, WEAPONS } from './items.js';
import { FOES } from './kinds.js';
import { HARM } from './materials.js';
import { blast, girthOf, harmProp, igniteAround, PROP_KINDS, propNear } from './props.js';
import { lure } from './watch.js';

export const CHEST = 0.55;
const ARROW_SPEED = 22;
const ARROW_RANGE = 15;
const ARROW_REACH = 0.3;
const ARROW_FAN = 0.11;
const TRUNK = 0.35;
const SOLID_THING_REACH = 1.3;
const FIREBALL_SPEED = 13;
const FIREBALL_RADIUS = 2.1;
const THROW_SPEED = 11;
const THROW_REACH = 10;
const THROW_PAUSE = 0.6;
const CRASH_LOUDNESS = 9;
const BITE_ARC = 1.2;
const WEAK_SPOT_FACTOR = 1.5;
const SURPRISE_FACTOR = 5;
const WARY_NOTICE = 0.3;
const SWING_SECONDS = 0.18;
const HURT_SECONDS = 0.1;
const ELBOW_ROOM = 0.4;
const BLADE_WIDTH = 0.1;
export const LARGEST_FOE = 1;

export function isStanding(actor) {
  return actor.health > 0;
}

export function isHostile(foe) {
  return foe.awake !== false;
}

export function isOffGuard(foe) {
  return foe.post !== undefined && !foe.awake;
}

export function isPeaceful(world, foe) {
  return FOES[foe.kind]?.people === true && !world.grudge;
}

export function sees(world, from, target) {
  const distance = Math.hypot(target.x - from.x, target.y - from.y);
  const clear = target.solid ? Math.max(0, distance - girthOf(target) - 0.5) : distance;
  const share = distance > 0 ? clear / distance : 0;
  return clearLine(world.map.grid, from.x, from.y, from.x + (target.x - from.x) * share, from.y + (target.y - from.y) * share);
}

export function attack(world, actor, goal, target = null) {
  const angle = Math.atan2(goal.y - actor.y, goal.x - actor.x);
  const weapon = WEAPONS[actor.weapon];
  actor.cooldown = actor.pause;
  actor.swing = SWING_SECONDS;
  actor.aim = angle;
  if (weapon.attack === ATTACK.ARROW) {
    for (let i = 0; i < weapon.arrows; i += 1) {
      loose(world, actor, angle + (i - (weapon.arrows - 1) / 2) * ARROW_FAN, powerOf(actor), weapon.pierces);
    }
    return;
  }
  if (weapon.attack === ATTACK.FIREBALL) {
    const shot = lob(world, actor, goal, { attack: ATTACK.FIREBALL, reach: actor.reach + 1, speed: FIREBALL_SPEED, damage: powerOf(actor) });
    world.events.push({ type: EVENT.FIREBALL, shot });
    return;
  }
  world.events.push({ type: EVENT.SWING, attack: weapon.attack, x: actor.x, y: actor.y, angle, reach: actor.reach });
  if (weapon.attack === ATTACK.SLASH) {
    sweep(world, actor, angle, weapon);
    if (target === null || isProp(target)) hew(world, actor, angle, weapon, target);
    return;
  }
  const victim = target ?? foeAhead(world, actor, angle);
  if (victim) strike(world, actor, victim, weapon.harm);
  else hew(world, actor, angle, { harm: weapon.harm, arc: BITE_ARC }, null);
}

export function throwItem(world, actor, item, goal) {
  actor.cooldown = THROW_PAUSE;
  actor.swing = SWING_SECONDS;
  const shot = lob(world, actor, goal, { attack: ITEMS[item].thrown, reach: THROW_REACH, speed: THROW_SPEED });
  world.events.push({ type: EVENT.THROWN, shot });
}

export function loose(world, source, angle, damage, pierces = 0) {
  const shot = {
    id: world.nextId, attack: ATTACK.ARROW, x: source.x, y: source.y, angle, damage, pierces, struck: [], left: ARROW_RANGE / ARROW_SPEED,
  };
  world.nextId += 1;
  world.shots.push(shot);
  world.events.push({ type: EVENT.ARROW, shot });
}

export function hurt(world, target, damage, harm) {
  if (!isStanding(target)) return;
  const offGuard = isOffGuard(target);
  const surprised = offGuard && target.notice < WARY_NOTICE;
  const factor = (target.takes?.[harm] ?? 1) * (surprised ? SURPRISE_FACTOR : 1);
  target.health = Math.max(0, target.health - damage * factor * (1 - (target.armour ?? 0)));
  target.hurt = HURT_SECONDS;
  if (FOES[target.kind]?.people) world.misdeeds.push({ victim: target });
  if (factor >= WEAK_SPOT_FACTOR) world.events.push({ type: EVENT.WEAK_SPOT, x: target.x, y: target.y });
  if (isNest(target) || offGuard) target.provoked = true;
  if (!isNest(target) && !isStanding(target)) world.events.push({ type: EVENT.FELL, actor: target });
}

export function advanceShots(world, dt) {
  world.shots = world.shots.filter((shot) => {
    shot.left -= dt;
    if (shot.attack === ATTACK.ARROW) return !flyArrow(world, shot, dt);
    glide(shot, dt);
    if (shot.left > 0) return true;
    land[shot.attack](world, shot);
    return false;
  });
}

export function foeNear(world, x, y, reach, accept) {
  return nearestOf(world.foeCrowd, x, y, reach, (foe) => isStanding(foe) && (!accept || accept(foe)));
}

export function scorch(world, x, y, reach, damage, harm) {
  for (const crowd of [world.foeCrowd, world.partyCrowd]) scald(world, crowd, x, y, reach, damage, harm);
}

function scald(world, crowd, x, y, reach, damage, harm) {
  forEachNear(crowd, x, y, reach, (body) => hurt(world, body, damage, harm));
}

function isNest(target) {
  return target.brood !== undefined;
}

function powerOf(actor) {
  return actor.damage * (1 + (actor.might ?? 0));
}

function foeAhead(world, actor, angle) {
  return foeNear(world, actor.x, actor.y, actor.reach + ELBOW_ROOM, (foe) => turnBetween(angle, actor, foe) < BITE_ARC);
}

function isProp(target) {
  return target !== null && PROP_KINDS[target.kind] !== undefined;
}

function strike(world, actor, target, harm) {
  if (isProp(target)) harmProp(world, target, harm, powerOf(actor));
  else hurt(world, target, powerOf(actor), harm);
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
  hurt(world, target, shot.damage, HARM.PIERCE);
  shot.struck.push(target.id);
  return shot.struck.length > shot.pierces;
}

function stopsArrows(thing) {
  return thing.solid || PROP_KINDS[thing.kind].hit !== undefined;
}

function lob(world, actor, goal, { attack: kind, reach, speed, damage = 0 }) {
  const distance = Math.hypot(goal.x - actor.x, goal.y - actor.y);
  const share = Math.min(1, reach / Math.max(distance, 0.01));
  const seconds = Math.max(0.05, (distance * share) / speed);
  const shot = {
    id: world.nextId, attack: kind, x: actor.x, y: actor.y,
    goalX: actor.x + (goal.x - actor.x) * share, goalY: actor.y + (goal.y - actor.y) * share, damage, left: seconds, total: seconds,
  };
  world.nextId += 1;
  world.shots.push(shot);
  return shot;
}

function glide(shot, dt) {
  const part = Math.min(1, dt / Math.max(dt, shot.left + dt));
  shot.x += (shot.goalX - shot.x) * part;
  shot.y += (shot.goalY - shot.y) * part;
}

const land = {
  [ATTACK.FIREBALL](world, { goalX: x, goalY: y, damage }) {
    scald(world, world.foeCrowd, x, y, FIREBALL_RADIUS, damage, HARM.FIRE);
    const hit = propNear(world, x, y, 1);
    if (hit) harmProp(world, hit, HARM.FIRE, damage);
    igniteAround(world, x, y, FIREBALL_RADIUS);
    world.events.push({ type: EVENT.BURST, x, y, size: 1 });
  },
  [ATTACK.BOMB](world, { goalX: x, goalY: y }) {
    blast(world, { x, y }, (...harmed) => scald(world, world.foeCrowd, ...harmed));
  },
  [ATTACK.VASE](world, { goalX: x, goalY: y }) {
    lure(world, x, y, CRASH_LOUDNESS);
    world.events.push({ type: EVENT.SHATTERED, x, y });
  },
};

function sweep(world, actor, angle, { arc, harm }) {
  forEachNear(world.foeCrowd, actor.x, actor.y, actor.reach + LARGEST_FOE, (foe, distance) => {
    if (distance < actor.reach + foe.size + BLADE_WIDTH && turnBetween(angle, actor, foe) < arc) hurt(world, foe, powerOf(actor), harm);
  });
}

function hew(world, actor, angle, { harm, arc }, target) {
  const reach = actor.reach + ELBOW_ROOM;
  const prop = isProp(target) ? target : propNear(world, actor.x, actor.y, reach + 0.6, (thing) => (
    Math.hypot(thing.x - actor.x, thing.y - actor.y) < reach + girthOf(thing) - 0.3 && turnBetween(angle, actor, thing) < arc
  ));
  if (prop && isStanding(prop)) harmProp(world, prop, harm, powerOf(actor));
}

function turnBetween(angle, actor, target) {
  const direction = Math.atan2(target.y - actor.y, target.x - actor.x);
  return Math.abs(Math.atan2(Math.sin(direction - angle), Math.cos(direction - angle)));
}
