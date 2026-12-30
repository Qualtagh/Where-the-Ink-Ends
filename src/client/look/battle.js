import { FIELD, HOUSE, isWall, TERRAIN, terrainAt } from './layout.js';
import { createEffects } from './effects.js';
import { createFigure } from './figures.js';

const PARTY = Object.freeze([
  { name: 'hero', x: 29, y: 19.4, health: 14, speed: 5.4, reach: 11, pause: 0.32, attack: 'arrow', damage: 1.6, looks: { person: true, head: 'bearded', clothes: 'coat', weapon: 'bow', height: 1.75, glow: 'leader' } },
  { name: 'guard', x: 31.4, y: 20.6, health: 18, speed: 4.6, reach: 1.7, pause: 0.55, attack: 'slash', damage: 2.4, looks: { person: true, head: 'youth', clothes: 'vest', hat: 'helmet', weapon: 'sword', height: 1.95 } },
  { name: 'scribe', x: 30, y: 22, health: 10, speed: 4.4, reach: 9, pause: 1.5, attack: 'fireball', damage: 2.6, looks: { person: true, head: 'woman', clothes: 'robe', weapon: 'wand', height: 1.75 } },
  { name: 'dog', x: 32, y: 22.4, health: 11, speed: 6.4, reach: 1.3, pause: 0.6, attack: 'bite', damage: 1.8, looks: { glyph: 'dog', height: 1.15 } },
  { name: 'cat', x: 28.4, y: 23, health: 8, speed: 6.6, reach: 1.3, pause: 0.35, attack: 'scratch', damage: 1, looks: { glyph: 'cat', height: 0.95 } },
]);
const FOES = Object.freeze([
  { health: 2, speed: 4.2, damage: 0.4, looks: { glyph: 'blightRat', height: 0.75 } },
  { health: 2.5, speed: 3.7, damage: 0.5, looks: { glyph: 'blightSpider', height: 0.95 } },
  { health: 5, speed: 3.4, damage: 0.8, looks: { glyph: 'blightScorpion', height: 1.2 } },
  { health: 7, speed: 2.7, damage: 1, looks: { glyph: 'blightBull', height: 1.5 } },
  { health: 14, speed: 2.3, damage: 1.6, looks: { person: true, head: 'blightSkull', clothes: 'blightCoat', boots: 'blightBoot', weapon: 'blightSword', height: 1.8 } },
]);
const FOE_CAP = 26;
const FOE_PAUSE = 0.7;
const FOE_REACH = 1.15;
const FOLLOW_DISTANCE = 2.8;
const LEASH = 9;
const RECOVERY_SECONDS = 6;
const SWING_SECONDS = 0.18;
const TURRET_REACH = 12;
const TURRET_PAUSE = 0.8;

export function createBattle(stage, turrets) {
  const effects = createEffects(stage);
  const party = PARTY.map((kind) => enlist(stage, kind, true));
  const hero = party[0];
  let foes = [];
  let untilSpawn = 0;
  let spawned = 0;

  const hit = (target, damage) => {
    if (target.health <= 0) return;
    target.health -= damage;
    target.hurt = 0.1;
    if (target.health > 0) return;
    effects.dissolve(target);
    if (target.ally) target.recovery = RECOVERY_SECONDS;
    target.figure.remove();
  };
  const shoot = (source, angle, damage) => effects.arrow(source, angle, (shot) => {
    const target = foes.find((foe) => foe.health > 0 && Math.hypot(foe.x - shot.x, foe.y - 0.5 - shot.y) < 0.65);
    if (target) hit(target, damage);
    return Boolean(target) || wallAt(shot.x, shot.y);
  });

  const act = (actor, angle, target) => {
    actor.cooldown = actor.pause;
    actor.swing = SWING_SECONDS;
    if (actor.attack === 'arrow') {
      shoot({ x: actor.x + Math.cos(angle) * 0.7, y: actor.y - 0.62 + Math.sin(angle) * 0.5 }, angle, actor.damage);
      return;
    }
    if (actor.attack === 'fireball') {
      effects.fireball(actor, target, () => hit(target, actor.damage));
      return;
    }
    effects.strike(actor.attack, actor, angle);
    hit(target, actor.damage);
  };

  const spawn = () => {
    const kind = FOES[[0, 1, 0, 2, 1, 3, 0, 2, 4][spawned % 9]];
    spawned += 1;
    const y = 6 + ((spawned * 7.31) % (FIELD.height - 12));
    foes.push(enlist(stage, { ...kind, looks: { ...kind.looks, glow: 'blighted' }, x: FIELD.width - 6 - ((spawned * 3.7) % 5), y, pause: FOE_PAUSE, attack: 'bite' }, false));
  };

  return {
    hero,
    party,
    update(dt, time, controls) {
      untilSpawn -= dt;
      if (untilSpawn <= 0 && foes.length < FOE_CAP) {
        spawn();
        untilSpawn = 0.55;
      }
      const standing = party.filter((member) => member.health > 0);
      for (const actor of [...standing, ...foes]) cool(actor, dt);
      if (hero.health > 0) {
        hero.aim = Math.atan2(controls.aim.y - hero.y + 0.6, controls.aim.x - hero.x);
        steer(hero, controls.moveX, controls.moveY, dt);
        if (controls.attack && hero.cooldown <= 0) act(hero, hero.aim);
      }
      standing.forEach((ally, slot) => {
        if (ally !== hero) commandAlly(ally, slot, hero, foes, act, dt);
      });
      for (const foe of foes) commandFoe(foe, standing, act, dt);
      for (const turret of turrets) commandTurret(turret, foes, shoot, dt);
      const fighters = [...standing, ...foes];
      separate(fighters);
      for (const actor of fighters) stayOutOfWalls(actor);
      for (const member of party) {
        if (member.health > 0) continue;
        member.recovery -= dt;
        if (member.recovery <= 0) recover(stage, member);
      }
      foes = foes.filter((foe) => foe.health > 0);
      for (const actor of [...party, ...foes]) if (actor.health > 0) actor.figure.update(time);
      effects.update(dt);
    },
  };
}

function enlist(stage, kind, ally) {
  const actor = {
    ...kind, ally, maxHealth: kind.health, vx: 0, vy: 0, aim: ally ? 0 : Math.PI,
    cooldown: 0, swing: 0, hurt: 0, seed: kind.x * 7 + kind.y,
  };
  actor.figure = createFigure(stage, actor);
  return actor;
}

function recover(stage, member) {
  const start = PARTY.find((kind) => kind.name === member.name);
  Object.assign(member, { health: member.maxHealth, x: start.x, y: start.y, vx: 0, vy: 0, hurt: 0 });
  member.figure = createFigure(stage, member);
}

function cool(actor, dt) {
  actor.cooldown -= dt;
  actor.swing -= dt;
  actor.hurt -= dt;
}

function commandAlly(ally, slot, hero, foes, act, dt) {
  const anchor = hero.health > 0 ? hero : ally;
  const near = foes.filter((foe) => foe.health > 0 && Math.hypot(foe.x - anchor.x, foe.y - anchor.y) < LEASH);
  const target = nearest(ally, near);
  if (target) {
    ally.aim = Math.atan2(target.y - ally.y, target.x - ally.x);
    if (Math.hypot(target.x - ally.x, target.y - ally.y) < ally.reach) {
      steer(ally, 0, 0, dt);
      if (ally.cooldown <= 0) act(ally, ally.aim, target);
      return;
    }
    steer(ally, target.x - ally.x, target.y - ally.y, dt);
    return;
  }
  const spot = {
    x: anchor.x + Math.cos(slot * 1.9 + 1.8) * FOLLOW_DISTANCE * 0.7,
    y: anchor.y + Math.sin(slot * 1.9 + 1.8) * FOLLOW_DISTANCE * 0.6,
  };
  const dx = spot.x - ally.x;
  const dy = spot.y - ally.y;
  const away = Math.hypot(dx, dy) > 0.6;
  if (away) ally.aim = Math.atan2(dy, dx);
  steer(ally, away ? dx : 0, away ? dy : 0, dt);
}

function commandFoe(foe, party, act, dt) {
  const target = nearest(foe, party);
  if (!target) {
    steer(foe, 0, 0, dt);
    return;
  }
  foe.aim = Math.atan2(target.y - foe.y, target.x - foe.x);
  const close = Math.hypot(target.x - foe.x, target.y - foe.y) < FOE_REACH;
  steer(foe, close ? 0 : target.x - foe.x, close ? 0 : target.y - foe.y, dt);
  if (close && foe.cooldown <= 0) act(foe, foe.aim, target);
}

function commandTurret(turret, foes, shoot, dt) {
  turret.cooldown -= dt;
  const target = nearest(turret, foes.filter((foe) => foe.health > 0));
  if (!target || Math.hypot(target.x - turret.x, target.y - turret.y) > TURRET_REACH) return;
  const angle = Math.atan2(target.y - 0.5 - turret.y, target.x - turret.x);
  turret.bow.rotation = angle + Math.PI / 4;
  if (turret.cooldown > 0) return;
  turret.cooldown = TURRET_PAUSE;
  shoot(turret, angle, 1.4);
}

function steer(actor, dx, dy, dt) {
  const length = Math.hypot(dx, dy);
  const speed = length === 0 ? 0 : actor.speed * (terrainAt(actor.x, actor.y) === TERRAIN.WATER ? 0.55 : 1);
  const ease = 1 - Math.exp(-dt * 12);
  actor.vx += ((length && (dx / length) * speed) - actor.vx) * ease;
  actor.vy += ((length && (dy / length) * speed) - actor.vy) * ease;
  actor.x = Math.min(FIELD.width - 1, Math.max(1, actor.x + actor.vx * dt));
  actor.y = Math.min(FIELD.height - 1, Math.max(2, actor.y + actor.vy * dt));
}

function separate(actors) {
  for (let i = 0; i < actors.length; i += 1) {
    for (let j = i + 1; j < actors.length; j += 1) {
      const a = actors[i];
      const b = actors[j];
      const gap = (a.looks.height + b.looks.height) * 0.3;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy) || 0.01;
      if (distance >= gap) continue;
      const push = (gap - distance) * 0.25;
      a.x -= (dx / distance) * push;
      a.y -= (dy / distance) * push;
      b.x += (dx / distance) * push;
      b.y += (dy / distance) * push;
    }
  }
}

function stayOutOfWalls(actor) {
  const radius = 0.3;
  if (actor.x < HOUSE.left - 1 || actor.x > HOUSE.right + 2 || actor.y < HOUSE.top - 1 || actor.y > HOUSE.bottom + 2) return;
  for (let y = Math.floor(actor.y) - 1; y <= actor.y + 1; y += 1) {
    for (let x = Math.floor(actor.x) - 1; x <= actor.x + 1; x += 1) {
      if (!isWall(x, y)) continue;
      const nearX = Math.min(x + 1, Math.max(x, actor.x));
      const nearY = Math.min(y + 1, Math.max(y, actor.y));
      const dx = actor.x - nearX;
      const dy = actor.y - nearY;
      const distance = Math.hypot(dx, dy);
      if (distance >= radius || distance === 0) continue;
      actor.x = nearX + (dx / distance) * radius;
      actor.y = nearY + (dy / distance) * radius;
    }
  }
}

function wallAt(x, y) {
  return isWall(Math.floor(x), Math.floor(y));
}

function nearest(from, others) {
  let best = null;
  let bestDistance = Infinity;
  for (const other of others) {
    const distance = Math.hypot(other.x - from.x, other.y - from.y);
    if (distance >= bestDistance) continue;
    best = other;
    bestDistance = distance;
  }
  return best;
}
