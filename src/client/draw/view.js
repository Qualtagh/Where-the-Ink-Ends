import { EVENT, ORDER } from '../../shared/commands.js';
import { isWeapon, ITEMS } from '../../shared/items.js';
import { createEffects } from './effects.js';
import { centre, createBar, createFigure } from './figures.js';
import { buildScenery } from './scenery.js';
import { castShadow, glyphSprite, scenerySprite } from './stage.js';

const NEST_WIDTH = 3.4;
const GROUND_LEVEL = -1;
const CHOSEN_TINT = 0xe0b070;
const BOW_POINTS = -Math.PI / 4;

export function createView(stage, world) {
  const effects = createEffects(stage);
  const scenery = buildScenery(stage, world.props, effects);
  const members = world.party.map((member) => ({ member, figure: createFigure(stage, member), ...createMarkers(stage) }));
  const folk = world.folk.map((person) => createFigure(stage, person));
  const foes = new Map();
  const drops = new Map();
  const pointer = createPointer(stage);
  const turrets = world.turrets.map((turret) => createTurret(stage, turret));
  const nests = world.nests.map((nest) => createNest(stage, nest));
  let time = 0;

  const show = {
    [EVENT.ARROW]: ({ shot }) => effects.arrow(shot),
    [EVENT.FIREBALL]: ({ shot }) => effects.fireball(shot),
    [EVENT.ARROW_STUCK]: ({ x, y, angle }) => effects.stick(x, y, angle),
    [EVENT.BURST]: ({ x, y, size }) => effects.burst(x, y, size),
    [EVENT.SWING]: (swing) => effects.swing(swing),
    [EVENT.FELL]: ({ actor }) => effects.fell(actor),
    [EVENT.NEST_WOKE]: ({ nest }) => effects.dissolve(nest.x, nest.y, 3),
    [EVENT.NEST_FELL]: ({ nest }) => effects.dissolve(nest.x, nest.y, 6),
    [EVENT.PROP_HIT]: ({ prop }) => scenery.shake(prop),
    [EVENT.PROP_BROKE]: ({ prop, harm }) => scenery.remove(prop, harm),
    [EVENT.PROP_CHANGED]: ({ prop }) => scenery.change(prop),
    [EVENT.PROP_ADDED]: ({ prop }) => scenery.add(prop),
    [EVENT.PICKED]: ({ item, x, y }) => effects.rise(item, x, y),
    [EVENT.HEALED]: ({ member }) => effects.rise('heart', member.x, member.y - 1),
    [EVENT.SPOKE]: ({ source, words }) => effects.speak(source, words),
    [EVENT.SLEPT]: () => { stage.night = !stage.night; },
  };

  return {
    update(dt, pointed) {
      time += dt;
      for (const event of world.events) show[event.type](event);
      sync(foes, world.foes, (foe) => createFigure(stage, foe));
      sync(drops, world.drops, (drop) => createDrop(stage, drop));
      for (const drop of drops.values()) drop.update(time);
      for (const person of folk) person.update(time);
      pointer(pointed, time);
      for (const figure of foes.values()) figure.update(time);
      for (const { member, figure, ring, flag } of members) {
        figure.update(time);
        ring.visible = member.selected && member !== world.hero;
        ring.position.set(member.x, member.y);
        flag.visible = member.order.type === ORDER.HOLD;
        if (flag.visible) flag.position.set(member.order.x, member.order.y);
      }
      for (const turret of turrets) turret();
      for (const nest of nests) nest(time);
      scenery.animate(time, dt);
      scenery.uncover(world.party, dt);
      effects.update(dt, world.shots);
    },
  };
}

function sync(views, items, create) {
  const present = new Set(items);
  for (const [item, view] of views) {
    if (present.has(item)) continue;
    view.remove();
    views.delete(item);
  }
  for (const item of items) if (!views.has(item)) views.set(item, create(item));
}

function createDrop(stage, drop) {
  const sprite = scenerySprite(stage, drop.item, isPrecious(drop.item) ? 0.95 : 0.6);
  const glow = isPrecious(drop.item) ? glyphSprite('ring', 1, { anchorY: 0.5, tint: CHOSEN_TINT }) : null;
  if (glow) {
    glow.zIndex = GROUND_LEVEL;
    stage.objects.addChild(glow);
  }
  stage.objects.addChild(sprite);
  return {
    update(time) {
      sprite.position.set(drop.x, drop.y - 0.12 - Math.abs(Math.sin(time * 3 + drop.id)) * 0.12);
      sprite.zIndex = drop.y;
      if (!glow) return;
      const width = 1.1 + Math.sin(time * 4) * 0.15;
      glow.setSize(width, width * 0.5);
      glow.position.set(drop.x, drop.y);
    },
    remove() {
      sprite.destroy({ children: true });
      glow?.destroy();
    },
  };
}

function isPrecious(item) {
  return isWeapon(item) || ITEMS[item].revives === true;
}

function createPointer(stage) {
  const ring = glyphSprite('ring', 1, { anchorY: 0.5, tint: CHOSEN_TINT });
  ring.zIndex = GROUND_LEVEL;
  stage.objects.addChild(ring);
  return (thing, time) => {
    ring.alpha = thing ? 1 : 0;
    if (!thing) return;
    const width = 1.5 + Math.sin(time * 6) * 0.08;
    ring.setSize(width, width * 0.5);
    ring.position.set(thing.x, thing.y);
  };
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
    const pulse = nest.awake && nest.left > 0 ? 1 + Math.sin(time * 9) * 0.05 : 1;
    hole.scale.set(width * pulse, height * pulse);
    hole.alpha = nest.closed ? 0.25 : 1;
    bar.show(nest.y - 1.1, nest.health / nest.maxHealth, 0xe6dcc6);
  };
}
