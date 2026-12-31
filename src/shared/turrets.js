import { ARROW_WIDTH, foeNear, isHostile, isPeaceful, isStanding, loose, sees } from './combat.js';
import { knows } from './skills.js';

const TURRET = Object.freeze({ reach: 13, pause: 0.7, damage: 2 });
const CLOCKWORK = 0.6;
const BODY = 0.4;

export function commandTurret(world, turret, dt) {
  turret.cooldown -= dt;
  const from = muzzle(turret);
  const target = foeNear(world, turret.x, turret.y, TURRET.reach, (foe) => isHostile(foe) && sees(world, from, foe) && isLineFree(world, from, foe));
  if (!target) return;
  turret.aim = Math.atan2(target.y - turret.y, target.x - turret.x);
  if (turret.cooldown > 0) return;
  turret.cooldown = TURRET.pause * (knows(world, 'clockwork') ? CLOCKWORK : 1);
  const { kind, x, y } = turret;
  loose(world, muzzle(turret, turret.aim), turret.aim, TURRET.damage, 0, { kind, x, y });
}

function muzzle(turret, angle = 0) {
  return { x: turret.x + Math.cos(angle) * 0.9, y: turret.y + 0.4 + Math.sin(angle) * 0.9 };
}

// An arrow that misses flies on, so nobody peaceful may stand behind the foe either. It passes the party by.
function isLineFree(world, from, foe) {
  const reach = Math.hypot(foe.x - from.x, foe.y - from.y);
  const bystanders = [...world.folk, ...world.strangers, ...world.foes.filter((other) => isPeaceful(world, other))].filter(({ away, unseen, blanked }) => !away && !unseen && !blanked);
  return !world.party.some((member) => isStanding(member) && isInLine(from, foe, member, reach))
    && !bystanders.some((person) => isInLine(from, foe, person, Infinity) && sees(world, from, person));
}

function isInLine(from, goal, { x, y }, reach) {
  const angle = Math.atan2(goal.y - from.y, goal.x - from.x);
  const along = (x - from.x) * Math.cos(angle) + (y - from.y) * Math.sin(angle);
  const aside = Math.abs((y - from.y) * Math.cos(angle) - (x - from.x) * Math.sin(angle));
  return along > 0 && along < reach && aside < BODY + ARROW_WIDTH;
}
