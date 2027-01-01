import { quakeOf } from '../../shared/gate.js';

const SWAY = Object.freeze({ width: 0.24, height: 0.18 });
const CALMED = 0.25;
const LOOSENED_PER_SECOND = 45;
const RATTLED_PER_SECOND = 60;
const SPREAD = Object.freeze({ width: 30, height: 24 });
const UP = -Math.PI / 2;

// The whole view sways, things rattle and letters come loose, wherever one stands.
export function createQuake(stage, world, scenery, effects) {
  const wantsLittleMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let time = 0;
  let loosened = 0;
  let rattled = 0;
  return (dt) => {
    const strength = quakeOf(world);
    time += dt;
    const sway = strength * (wantsLittleMotion.matches ? CALMED : 1);
    stage.sway(
      (Math.sin(time * 47) + Math.sin(time * 31 + 1)) * 0.5 * SWAY.width * sway,
      (Math.sin(time * 53 + 2) + Math.sin(time * 37)) * 0.5 * SWAY.height * sway,
      sway,
    );
    if (strength === 0) return;
    for (loosened += dt * LOOSENED_PER_SECOND * strength; loosened >= 1; loosened -= 1) {
      effects.driftOff(stage.x + (Math.random() - 0.5) * SPREAD.width, stage.y + (Math.random() - 0.5) * SPREAD.height, UP);
    }
    rattled += dt * RATTLED_PER_SECOND * strength;
    scenery.rattle(Math.floor(rattled));
    rattled %= 1;
  };
}
