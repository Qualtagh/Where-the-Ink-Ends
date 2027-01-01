import { EVENT } from './commands.js';
import { forEachNear, nearestOf } from './crowd.js';
import { hasShield } from './gear.js';
import { clearLine, isSolid } from './grid.js';
import { ATTACK, ITEMS, WEAPONS } from './items.js';
import { FOES } from './kinds.js';
import { HARM } from './materials.js';
import { batter, blast, canHarm, girthOf, harmOf, harmProp, igniteAround, materialOf, PROP_KINDS, propNear } from './props.js';
import { anyoneKnows, knows } from './skills.js';
import { lure } from './watch.js';
import { wound } from './wounds.js';

export const CHEST = 0.55;
const ARROW_SPEED = 22;
const ARROW_RANGE = 15;
const ARROW_WIDTH = 0.3;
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
const ALL_AROUND = 2 * Math.PI;
const WEAK_SPOT_FACTOR = 1.5;
const SURPRISE_FACTOR = 5;
const WARY_NOTICE = 0.3;
const SWING_SECONDS = 0.18;
const HURT_SECONDS = 0.1;
const ELBOW_ROOM = 0.4;
const BLADE_WIDTH = 0.1;
const HEAVY = Object.freeze({ pierces: 3, spread: 1.5, reach: 0.6, leap: 7, push: 11, daze: 0.8 });
const GUARD = Object.freeze({ halfAngle: 1.2, lets: 0.12, parrySeconds: 0.3, daze: 1.8, lightDaze: 0.8 });
export const WILDFIRE = 1.35;
const STEADY_SECONDS = 2;
const LEAST_HEALTH = 1;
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
  return FOES[foe.kind]?.gentle === true || (FOES[foe.kind]?.people === true && !world.grudge);
}

export function sees(world, from, target) {
  const distance = Math.hypot(target.x - from.x, target.y - from.y);
  const clear = target.solid ? Math.max(0, distance - girthOf(target) - 0.5) : distance;
  const share = distance > 0 ? clear / distance : 0;
  return clearLine(world.map.grid, from.x, from.y, from.x + (target.x - from.x) * share, from.y + (target.y - from.y) * share);
}

// A finger has no second action, so there the skills that improve it work on plain blows.
function usesByFinger(actor, skill) {
  const { player } = actor;
  return player?.hero === actor && !player.steering.aiming && knows(player, skill);
}

export function attack(world, actor, goal, target = null, force = 1) {
  const angle = Math.atan2(goal.y - actor.y, goal.x - actor.x);
  const weapon = WEAPONS[actor.weapon];
  actor.cooldown = actor.pause / (1 + (actor.quick ?? 0));
  actor.swing = SWING_SECONDS;
  actor.aim = angle;
  if (weapon.attack === ATTACK.ARROW) {
    for (let i = 0; i < weapon.arrows; i += 1) {
      loose(world, actor, angle + (i - (weapon.arrows - 1) / 2) * ARROW_FAN, powerOf(actor) * force, weapon.pierces + (force > 1 ? HEAVY.pierces : 0));
    }
    return;
  }
  if (weapon.attack === ATTACK.FIREBALL) {
    const shot = lob(world, actor, goal, { attack: ATTACK.FIREBALL, reach: actor.reach + 1, speed: FIREBALL_SPEED, damage: powerOf(actor) * force, spread: FIREBALL_RADIUS * (force > 1 ? HEAVY.spread : 1) * (knows(actor.player, 'wildfire') ? WILDFIRE : 1) });
    world.events.push({ type: EVENT.FIREBALL, shot });
    return;
  }
  const whirls = (force > 1 && knows(actor.player, 'whirl')) || usesByFinger(actor, 'whirl');
  const arc = whirls ? ALL_AROUND : weapon.arc ?? BITE_ARC;
  const reach = actor.reach + (force > 1 ? HEAVY.reach : 0);
  world.events.push({ type: EVENT.SWING, attack: weapon.attack, x: actor.x, y: actor.y, angle, reach });
  if (force > 1) {
    leap(actor, angle);
    sweep(world, { ...actor, reach }, angle, { arc, harm: weapon.harm }, force);
    hew(world, actor, angle, weapon.arc, null, force);
    return;
  }
  if (weapon.attack === ATTACK.SLASH) {
    sweep(world, actor, angle, { arc, harm: weapon.harm });
    if (target === null || isProp(target)) hew(world, actor, angle, weapon.arc, target);
    return;
  }
  const victim = target ?? foeAhead(world, actor, angle);
  if (victim) strike(world, actor, victim, weapon.harm);
  else hew(world, actor, angle);
}

export function throwItem(world, actor, item, goal) {
  actor.cooldown = THROW_PAUSE;
  actor.swing = SWING_SECONDS;
  const shot = lob(world, actor, goal, { attack: ITEMS[item].thrown, reach: THROW_REACH, speed: THROW_SPEED });
  world.events.push({ type: EVENT.THROWN, shot });
}

export function loose(world, source, angle, damage, pierces = 0, turret = null) {
  const shot = {
    id: world.nextId, attack: ATTACK.ARROW, x: source.x, y: source.y, angle, damage, pierces, struck: [], turret, left: ARROW_RANGE / ARROW_SPEED,
  };
  world.nextId += 1;
  world.shots.push(shot);
  world.events.push({ type: EVENT.ARROW, shot });
}

export function daze(world, target, seconds) {
  if (!isStanding(target) || isNest(target) || target.steadied > 0) return;
  Object.assign(target, { dazed: seconds, steadied: seconds + STEADY_SECONDS, slam: 0, charge: 0 });
  world.events.push({ type: EVENT.DAZED, target });
}

// A raised shield stops what comes from the front, and one raised just in time throws the attacker off balance.
function meetGuard(world, target, source) {
  if (!source || turnBetween(target.aim, target, source) > GUARD.halfAngle) return 1;
  if (!target.guarding) {
    if (usesByFinger(target, 'parry') && hasShield(target)) daze(world, source, GUARD.lightDaze);
    return 1;
  }
  world.events.push({ type: EVENT.BLOCKED, target });
  if (target.guardedFor < GUARD.parrySeconds * (knows(target.player, 'parry') ? 2 : 1)) daze(world, source, GUARD.daze);
  return GUARD.lets;
}

// Only foes and turrets are named as the source. Harm without one is the party's doing.
export function hurt(world, target, blow, harm, source = null) {
  if (!isStanding(target)) return;
  const damage = blow * meetGuard(world, target, source);
  const offGuard = isOffGuard(target);
  const isPartysDoing = source === null;
  const surprised = isPartysDoing && offGuard && !FOES[target.kind].gentle && target.notice < WARY_NOTICE;
  const factor = (target.takes?.[harm] ?? 1) * (surprised ? SURPRISE_FACTOR * (anyoneKnows(world, 'ambush') ? 2 : 1) : 1) * (harm === HARM.FIRE ? heatOf(world, target) : 1);
  // Whoever is in the flight holds out against the horde until the gate.
  const mostHarm = target.flees && !isPartysDoing ? target.health - LEAST_HEALTH : target.health;
  const harmDone = Math.min(mostHarm, damage * factor * (1 - (target.dazed > 0 ? 0 : target.armour ?? 0)));
  target.health -= harmDone;
  if (target.wounds !== undefined) wound(target, harmDone);
  target.hurt = HURT_SECONDS;
  if (isPartysDoing && FOES[target.kind]?.people) world.misdeeds.push({ victim: target });
  if (factor >= WEAK_SPOT_FACTOR) world.events.push({ type: EVENT.WEAK_SPOT, x: target.x, y: target.y });
  if (isNest(target) || (isPartysDoing && FOES[target.kind])) target.provoked = true;
  if (isNest(target) || isStanding(target)) return;
  target.slainBy = source;
  world.events.push({ type: EVENT.FELL, actor: target });
}

function heatOf(world, target) {
  if (FOES[target.kind]) return anyoneKnows(world, 'scorching') ? 1.5 : 1;
  return target.player && knows(target.player, 'fireproof') ? 0.5 : 1;
}

export function advanceShots(world, dt) {
  world.shots = world.shots.filter((shot) => {
    fly(shot, dt);
    if (shot.attack === ATTACK.ARROW) return !meetsEnd(world, shot);
    if (shot.left > 0) return true;
    land[shot.attack](world, shot);
    return false;
  });
}

export function fly(shot, dt) {
  shot.left -= dt;
  if (shot.attack === ATTACK.ARROW) {
    shot.x += Math.cos(shot.angle) * ARROW_SPEED * dt;
    shot.y += Math.sin(shot.angle) * ARROW_SPEED * dt;
  } else glide(shot, dt);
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
  return foeNear(world, actor.x, actor.y, actor.reach + ELBOW_ROOM, (foe) => turnBetween(angle, actor, foe) < BITE_ARC && sees(world, actor, foe));
}

function isProp(target) {
  return target !== null && PROP_KINDS[target.kind] !== undefined;
}

function strike(world, actor, target, harm) {
  if (isProp(target)) pound(world, actor, target, powerOf(actor));
  else if (sees(world, actor, target)) hurt(world, target, powerOf(actor), harm);
}

function meetsEnd(world, shot) {
  if (shot.left <= 0) return true;
  const blocked = isSolid(world.map.grid, shot.x, shot.y);
  const prop = propNear(world, shot.x, shot.y, SOLID_THING_REACH, (thing) => (
    (blocked && thing.solid) || (stopsArrows(thing) && Math.hypot(thing.x - shot.x, thing.y - shot.y) < TRUNK)
  ));
  if (blocked || prop) {
    if (prop && shot.turret) batter(world, prop, shot.damage, HARM.PIERCE);
    else if (prop) harmProp(world, prop, HARM.PIERCE, shot.damage);
    if (!prop || isStanding(prop)) world.events.push({ type: EVENT.ARROW_STUCK, x: shot.x, y: shot.y, angle: shot.angle });
    return true;
  }
  const target = foeNear(world, shot.x, shot.y, 1.2, (foe) => (
    Math.hypot(foe.x - shot.x, foe.y - shot.y) < foe.size + ARROW_WIDTH && !shot.struck.includes(foe.id)
  ));
  if (!target) return false;
  hurt(world, target, shot.damage, HARM.PIERCE, shot.turret);
  shot.struck.push(target.id);
  return shot.struck.length > shot.pierces;
}

function stopsArrows(thing) {
  return thing.solid || PROP_KINDS[thing.kind].hit !== undefined;
}

function lob(world, actor, goal, { attack: kind, reach, speed, damage = 0, spread }) {
  const distance = Math.hypot(goal.x - actor.x, goal.y - actor.y);
  const share = Math.min(1, reach / Math.max(distance, 0.01));
  const seconds = Math.max(0.05, (distance * share) / speed);
  const shot = {
    id: world.nextId, attack: kind, x: actor.x, y: actor.y,
    goalX: actor.x + (goal.x - actor.x) * share, goalY: actor.y + (goal.y - actor.y) * share, damage, spread, left: seconds, total: seconds,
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
  [ATTACK.FIREBALL](world, { goalX: x, goalY: y, damage, spread = FIREBALL_RADIUS }) {
    scald(world, world.foeCrowd, x, y, spread, damage, HARM.FIRE);
    const hit = propNear(world, x, y, 1);
    if (hit) harmProp(world, hit, HARM.FIRE, damage);
    igniteAround(world, x, y, spread);
    world.events.push({ type: EVENT.BURST, x, y, size: spread / FIREBALL_RADIUS });
  },
  [ATTACK.BOMB](world, { goalX: x, goalY: y }) {
    blast(world, { x, y }, (...harmed) => scald(world, world.foeCrowd, ...harmed), anyoneKnows(world, 'wildfire') ? WILDFIRE : 1);
  },
  [ATTACK.VASE](world, { goalX: x, goalY: y }) {
    lure(world, x, y, CRASH_LOUDNESS);
    world.events.push({ type: EVENT.SHATTERED, x, y });
  },
};

function leap(actor, angle) {
  actor.vx += Math.cos(angle) * HEAVY.leap;
  actor.vy += Math.sin(angle) * HEAVY.leap;
}

// A blade swung at foes passes by the peaceful among them.
function sweep(world, actor, angle, { arc, harm }, force = 1) {
  const struck = [];
  forEachNear(world.foeCrowd, actor.x, actor.y, actor.reach + LARGEST_FOE, (foe, distance) => {
    if (distance < actor.reach + foe.size + BLADE_WIDTH && turnBetween(angle, actor, foe) < arc && sees(world, actor, foe)) struck.push(foe);
  });
  const isMeantForFoes = struck.some((foe) => !isPeaceful(world, foe));
  for (const foe of struck) {
    if (isMeantForFoes && isPeaceful(world, foe)) continue;
    if (force > 1) stagger(world, actor, foe);
    hurt(world, foe, powerOf(actor) * force, harm);
  }
}

function stagger(world, actor, foe) {
  if (isPeaceful(world, foe) || isOffGuard(foe)) return;
  const angle = Math.atan2(foe.y - actor.y, foe.x - actor.x);
  daze(world, foe, HEAVY.daze);
  if (foe.vx === undefined) return;
  foe.vx += Math.cos(angle) * HEAVY.push;
  foe.vy += Math.sin(angle) * HEAVY.push;
}

// Another's goods are broken only when they are chosen as the target.
function isSpared(world, { owned }) {
  return owned === true && !world.grudge;
}

function hew(world, actor, angle, arc = BITE_ARC, target = null, force = 1) {
  const reach = actor.reach + ELBOW_ROOM;
  const prop = isProp(target) ? target : propNear(world, actor.x, actor.y, reach + 0.6, (thing) => (
    canHarm(actor, thing) && !isSpared(world, thing) && Math.hypot(thing.x - actor.x, thing.y - actor.y) < reach + girthOf(thing) - 0.3 && turnBetween(angle, actor, thing) < arc && sees(world, actor, thing)
  ));
  if (prop && isStanding(prop)) pound(world, actor, prop, powerOf(actor) * force);
}

function pound(world, actor, prop, damage) {
  const before = prop.health;
  const harm = harmOf(actor);
  harmProp(world, prop, harm, damage);
  if (harm === HARM.PUNCH || harm === HARM.SMASH) splinter(world, actor, prop, before - Math.max(0, prop.health));
}

function splinter(world, actor, prop, broken) {
  const { splinters = 0 } = materialOf(prop);
  const scratch = Math.min(broken * splinters, actor.health - LEAST_HEALTH);
  if (scratch > 0) hurt(world, actor, scratch, HARM.PIERCE);
}

function turnBetween(angle, actor, target) {
  const direction = Math.atan2(target.y - actor.y, target.x - actor.x);
  return Math.abs(Math.atan2(Math.sin(direction - angle), Math.cos(direction - angle)));
}
