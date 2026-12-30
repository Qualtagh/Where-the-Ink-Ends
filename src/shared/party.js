import { attack, foeNear, isStanding, sees } from './combat.js';
import { ORDER } from './commands.js';
import { createFlow, spreadFlow } from './flow.js';
import { face, stand, walkAroundCorners, walkToward } from './motion.js';

const FOLLOW_REACH = 9;
const HOLD_REACH = 7;
const FOLLOW_RING = 2.2;
const ARRIVED = 0.5;
const REVIVE_REACH = 1.3;
const REVIVE_SECONDS = 2.5;
const REVIVED_SHARE = 0.5;
const REST_DELAY = 5;
const REST_RATE = 0.06;
const DANGER_REACH = 5;
const WAKE_DELAY = 3;

export function commandHero(world, steering, dt) {
  const { hero } = world;
  if (!isStanding(hero)) return;
  hero.aim = Math.atan2(steering.aimY - hero.y, steering.aimX - hero.x);
  walkAroundCorners(world, hero, steering.moveX, steering.moveY, dt);
  if (steering.attack && hero.cooldown <= 0) attack(world, hero, hero.aim);
}

export function commandCompanion(world, ally, slot, dt) {
  const patient = fallenFriend(world, ally);
  if (patient && ally.order.type === ORDER.FOLLOW) {
    goTo(world, ally, patient, REVIVE_REACH * 0.7, dt);
    return;
  }
  const foe = chooseFoe(world, ally);
  if (foe) {
    fight(world, ally, foe, dt);
    return;
  }
  if (ally.order.type === ORDER.STRIKE) ally.order = { type: ORDER.FOLLOW };
  goTo(world, ally, restingSpot(world, ally, slot), ARRIVED, dt);
}

export function order(world, ally, next) {
  ally.order = next;
  if (next.type === ORDER.HOLD) {
    ally.flow ??= createFlow(world.map.grid);
    spreadFlow(world.map.grid, ally.flow, [next]);
  }
}

export function tendFallen(world, dt) {
  const { party } = world;
  for (const member of party) {
    if (isStanding(member)) continue;
    const helped = party.some((other) => isStanding(other) && Math.hypot(other.x - member.x, other.y - member.y) < REVIVE_REACH);
    member.revival = helped ? member.revival + dt / REVIVE_SECONDS : Math.max(0, member.revival - dt / REVIVE_SECONDS);
    if (member.revival < 1) continue;
    member.health = member.maxHealth * REVIVED_SHARE;
    member.revival = 0;
  }
  if (party.some(isStanding)) {
    world.sinceDefeat = 0;
    return;
  }
  world.sinceDefeat += dt;
  if (world.sinceDefeat >= WAKE_DELAY) wakeAtCamp(world);
}

export function rest(world, member, dt) {
  member.sinceHurt = member.hurt > 0 ? 0 : member.sinceHurt + dt;
  if (!isStanding(member) || member.sinceHurt < REST_DELAY) return;
  member.health = Math.min(member.maxHealth, member.health + member.maxHealth * REST_RATE * dt);
}

export function campSpot(world, slot) {
  const { camp } = world.map;
  return { x: camp.x + (slot - 2) * 1.3, y: camp.y + (slot % 2) * 0.9 };
}

function wakeAtCamp(world) {
  world.sinceDefeat = 0;
  world.party.forEach((member, slot) => {
    Object.assign(member, campSpot(world, slot), { health: member.maxHealth, revival: 0, vx: 0, vy: 0 });
    member.order = { type: ORDER.FOLLOW };
  });
}

function fallenFriend(world, ally) {
  if (foeNear(world, ally.x, ally.y, DANGER_REACH, isHostile)) return null;
  return world.party.find((member) => !isStanding(member) && Math.hypot(member.x - ally.x, member.y - ally.y) < FOLLOW_REACH * 2);
}

function chooseFoe(world, ally) {
  if (ally.order.type === ORDER.STRIKE && isStanding(ally.order.target)) return ally.order.target;
  const holding = ally.order.type === ORDER.HOLD;
  const centre = holding || !isStanding(world.hero) ? (holding ? ally.order : ally) : world.hero;
  const reach = Math.max(ally.reach, holding ? HOLD_REACH : FOLLOW_REACH);
  const close = foeNear(world, ally.x, ally.y, ally.reach, isHostile);
  if (close && sees(world, ally, close)) return close;
  return foeNear(world, ally.x, ally.y, reach, (foe) => (
    isHostile(foe) && Math.hypot(foe.x - centre.x, foe.y - centre.y) < reach && sees(world, ally, foe)
  ));
}

function isHostile(foe) {
  return foe.awake !== false;
}

function fight(world, ally, foe, dt) {
  const distance = Math.hypot(foe.x - ally.x, foe.y - ally.y);
  face(ally, foe);
  if (!sees(world, ally, foe)) {
    walkToward(world, ally, foe, strikeFlow(world, ally, foe, dt), dt);
    return;
  }
  if (distance > ally.reach + foe.size) {
    walkAroundCorners(world, ally, foe.x - ally.x, foe.y - ally.y, dt);
    return;
  }
  stand(world, ally, dt);
  if (ally.cooldown <= 0) attack(world, ally, ally.aim, foe);
}

function strikeFlow(world, ally, foe, dt) {
  ally.flow ??= createFlow(world.map.grid);
  ally.flowAge = (ally.flowAge ?? Infinity) + dt;
  if (ally.flowAge > 0.4) {
    spreadFlow(world.map.grid, ally.flow, [foe]);
    ally.flowAge = 0;
  }
  return ally.flow;
}

function restingSpot(world, ally, slot) {
  if (ally.order.type === ORDER.HOLD) return ally.order;
  const { hero } = world;
  const angle = slot * 1.7 + 2.2;
  return { x: hero.x + Math.cos(angle) * FOLLOW_RING, y: hero.y + Math.sin(angle) * FOLLOW_RING * 0.8 };
}

function goTo(world, ally, spot, near, dt) {
  if (Math.hypot(spot.x - ally.x, spot.y - ally.y) < near) {
    stand(world, ally, dt);
    return;
  }
  const holding = ally.order.type === ORDER.HOLD;
  walkToward(world, ally, spot, holding ? ally.flow : world.heroFlow, dt);
  if (Math.hypot(ally.vx, ally.vy) > 0.5) ally.aim = Math.atan2(ally.vy, ally.vx);
}

