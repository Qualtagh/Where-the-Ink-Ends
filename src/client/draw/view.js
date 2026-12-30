import { EVENT, ORDER } from '../../shared/commands.js';
import { createEffects } from './effects.js';
import { centre, createBar, createFigure } from './figures.js';
import { buildScenery } from './scenery.js';
import { castShadow, glyphSprite, scenerySprite } from './stage.js';

const NEST_WIDTH = 3.4;
const GROUND_LEVEL = -1;
const CHOSEN_TINT = 0xe0b070;
const BOW_POINTS = -Math.PI / 4;

export function createView(stage, world) {
  const scenery = buildScenery(stage, world.map);
  const effects = createEffects(stage);
  const members = world.party.map((member) => ({ member, figure: createFigure(stage, member), ...createMarkers(stage) }));
  const foes = new Map();
  const turrets = world.turrets.map((turret) => createTurret(stage, turret));
  const nests = world.nests.map((nest) => createNest(stage, nest));
  let time = 0;

  const show = {
    [EVENT.ARROW]: ({ shot }) => effects.arrow(shot),
    [EVENT.FIREBALL]: ({ shot }) => effects.fireball(shot),
    [EVENT.BURST]: ({ x, y }) => effects.burst(x, y),
    [EVENT.SWING]: (swing) => effects.swing(swing),
    [EVENT.FELL]: ({ actor }) => effects.fell(actor),
    [EVENT.NEST_WOKE]: ({ nest }) => effects.dissolve(nest.x, nest.y, 3),
    [EVENT.NEST_FELL]: ({ actor }) => effects.dissolve(actor.x, actor.y, 6),
  };

  return {
    update(dt) {
      time += dt;
      for (const event of world.events) show[event.type](event);
      syncFoes(stage, foes, world.foes);
      for (const figure of foes.values()) figure.update(time);
      for (const { member, figure, ring, flag } of members) {
        figure.update(time);
        ring.visible = member.selected && member !== world.hero;
        ring.position.set(member.x, member.y);
        flag.visible = member.selected && member.order.type === ORDER.HOLD;
        if (flag.visible) flag.position.set(member.order.x, member.order.y);
      }
      for (const turret of turrets) turret();
      for (const nest of nests) nest(time);
      scenery.animate(time);
      scenery.uncover(world.party, dt);
      effects.update(dt, world.shots);
    },
  };
}

function syncFoes(stage, figures, foes) {
  const present = new Set(foes);
  for (const [foe, figure] of figures) {
    if (present.has(foe)) continue;
    figure.remove();
    figures.delete(foe);
  }
  for (const foe of foes) if (!figures.has(foe)) figures.set(foe, createFigure(stage, foe));
}

function createMarkers(stage) {
  const ring = glyphSprite('ring', 1, { anchorY: 0.5, tint: CHOSEN_TINT, alpha: 0.8 });
  ring.setSize(1.25, 0.6);
  ring.zIndex = GROUND_LEVEL;
  stage.objects.addChild(ring);
  const flag = glyphSprite('flag', 0.6, { anchorX: 0.2 });
  stage.effects.addChild(flag);
  return { ring, flag };
}

function createTurret(stage, turret) {
  castShadow(stage, turret.x, turret.y, 1.6);
  const base = scenerySprite(stage, 'stump', 1.25);
  base.position.set(turret.x, turret.y);
  base.zIndex = turret.y;
  const bow = scenerySprite(stage, 'bow', 1.25);
  centre(bow);
  bow.position.set(turret.x, turret.y - 1.2);
  bow.zIndex = turret.y + 0.1;
  stage.objects.addChild(base, bow);
  return () => { bow.rotation = turret.aim - BOW_POINTS; };
}

function createNest(stage, nest) {
  const hole = glyphSprite('nest', 1, { anchorY: 0.5 });
  hole.setSize(NEST_WIDTH, NEST_WIDTH * 0.42);
  const { x: width, y: height } = hole.scale;
  hole.position.set(nest.x, nest.y);
  hole.zIndex = GROUND_LEVEL;
  stage.objects.addChild(hole);
  const bar = createBar();
  bar.view.position.set(nest.x, nest.y);
  stage.effects.addChild(bar.view);
  return (time) => {
    const standing = nest.health > 0;
    const pulse = nest.awake && nest.left > 0 ? 1 + Math.sin(time * 9) * 0.05 : 1;
    hole.scale.set(width * pulse, height * pulse);
    hole.alpha = standing ? 1 : 0.25;
    bar.show(nest.y - 1.1, nest.health / nest.maxHealth, 0xe6dcc6);
  };
}
