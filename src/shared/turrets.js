import { foeNear, isHostile, loose, sees } from './combat.js';
import { anyoneKnows } from './skills.js';

const TURRET = Object.freeze({ reach: 13, pause: 0.7, damage: 2 });
const CLOCKWORK = 0.6;

export function commandTurret(world, turret, dt) {
  turret.cooldown -= dt;
  const from = muzzle(turret);
  const target = foeNear(world, turret.x, turret.y, TURRET.reach, (foe) => isHostile(foe) && sees(world, from, foe));
  if (!target) return;
  turret.aim = Math.atan2(target.y - turret.y, target.x - turret.x);
  if (turret.cooldown > 0) return;
  turret.cooldown = TURRET.pause * (anyoneKnows(world, 'clockwork') ? CLOCKWORK : 1);
  const { kind, x, y } = turret;
  loose(world, muzzle(turret, turret.aim), turret.aim, TURRET.damage, 0, { kind, x, y });
}

function muzzle(turret, angle = 0) {
  return { x: turret.x + Math.cos(angle) * 0.9, y: turret.y + 0.4 + Math.sin(angle) * 0.9 };
}
