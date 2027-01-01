import { EVENT, ORDER } from '../../shared/commands.js';
import { SLAM, slamSpot } from '../../shared/horde.js';
import { isGear, ITEMS } from '../../shared/items.js';
import { createBlank } from './blank.js';
import { createCovetedMark } from './coveted.js';
import { createEffects } from './effects.js';
import { centre, createBar, createFigure, heightOf } from './figures.js';
import { createGate } from './gate.js';
import { createGlassEye } from './glass-eye.js';
import { createHighlights } from './highlights.js';
import { createQuake } from './quake.js';
import { buildScenery } from './scenery.js';
import { addLight, castShadow, glyphSprite, scenerySprite } from './stage.js';
import { createNames } from './names.js';
import { createWatch } from './watch.js';

const NEST_WIDTH = 3.4;
const GROUND_LEVEL = -1;
const PLAN_HEIGHT = 1.2;
const GOLD = 0xe0b070;
const BLOOD = 0xe0503c;
const LAMP = Object.freeze({ radius: 4.5, tint: 0xffcf96, strength: 0.4, lift: 0.9 });
const BOW_POINTS = -Math.PI / 4;

export function createView(stage, world, player) {
  const effects = createEffects(stage);
  const scenery = buildScenery(stage, world, effects);
  const blank = createBlank(stage, world, effects);
  const members = new Map();
  const heroMark = createHeroMark(stage);
  const goalMark = createGoalMark(stage);
  const covetedMark = createCovetedMark(stage);
  const names = createNames(stage, world, player);
  const folk = new Map();
  const gate = createGate(stage, world, player, effects);
  const glassEye = createGlassEye(stage, world, effects);
  const quake = createQuake(stage, world, scenery, effects);
  const foes = new Map();
  const watches = new Map();
  const drops = new Map();
  const highlight = createHighlights(stage, world, player, scenery, (person) => folk.get(person) ?? members.get(person) ?? foes.get(person));
  const turrets = new Map();
  const plan = createPlan(stage);
  const nests = world.nests.map((nest) => createNest(stage, nest));
  for (const shot of world.shots) effects[shot.attack](shot);
  let time = 0;

  const show = {
    [EVENT.ARROW]: ({ shot }) => effects.arrow(shot),
    [EVENT.FIREBALL]: ({ shot }) => effects.fireball(shot),
    [EVENT.THROWN]: ({ shot }) => effects[shot.attack](shot),
    [EVENT.SHATTERED]: ({ x, y }) => effects.shatter(x, y),
    [EVENT.LURED]: ({ foe }) => effects.rise('?', foe.x, foe.y - heightOf(foe.kind)),
    [EVENT.OFFERS_OPENED]: () => {},
    [EVENT.WEAK_SPOT]: ({ x, y }) => effects.weakSpot(x, y),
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
    [EVENT.PROP_ERASED]: ({ prop }) => scenery.erase(prop),
    [EVENT.TIDE_TURNED]: ({ props }) => scenery.turn(props),
    [EVENT.ERASED]: ({ cells }) => blank.spread(cells),
    [EVENT.WISER]: ({ member }) => effects.rise('spark', member.x, member.y - 1.4),
    [EVENT.JOINED]: ({ member }) => effects.rise('heart', member.x, member.y - 1),
    [EVENT.PICKED]: ({ item, x, y }) => effects.rise(item, x, y),
    [EVENT.HEALED]: ({ member }) => effects.rise('heart', member.x, member.y - 1),
    [EVENT.SLEPT]: () => stage.openEyes(),
    [EVENT.LOCK_STIRRED]: ({ door }) => scenery.tremble(door),
    [EVENT.KNOCKED]: ({ wall }) => {
      scenery.tremble(wall);
      effects.knock(wall.x, wall.y);
    },
    [EVENT.EYE_TOUCHED]: ({ by }) => glassEye.lookAt(by),
    [EVENT.FLED]: () => stage.openEyes(),
    [EVENT.SPOKE]: ({ source, line }) => effects.speak(source, line),
    [EVENT.PICTURES_SHOWN]: ({ source, words }) => effects.showPictures(source, words),
    [EVENT.BLOCKED]: ({ target }) => effects.weakSpot(target.x + Math.cos(target.aim) * 0.6, target.y + Math.sin(target.aim) * 0.4),
    [EVENT.DAZED]: () => {},
    [EVENT.SLAM_BEGUN]: ({ foe }) => effects.warn(slamSpot(foe), SLAM.reach, SLAM.windUp, () => foe.slam > 0),
    [EVENT.SLAMMED]: ({ x, y }) => effects.dissolve(x, y, 2),
    [EVENT.ALARM]: ({ foe }) => effects.rise('alarm', foe.x, foe.y - heightOf(foe.kind)),
    [EVENT.CHAMBER_FOUND]: ({ chamber, props }) => scenery.reveal(chamber, props),
  };

  return {
    update(dt, pointed, revealing, planned) {
      time += dt;
      for (const event of world.events) show[event.type](event);
      sync(foes, world.foes.filter(isShown), (foe) => createFigure(stage, foe));
      sync(watches, world.foes.filter((foe) => foe.post && isShown(foe)), (foe) => createWatch(stage, foe));
      for (const watch of watches.values()) watch.update(world, player.hero);
      sync(drops, world.drops.filter(isShown), (drop) => createDrop(stage, drop));
      for (const drop of drops.values()) drop.update(time);
      sync(folk, world.folk.filter((person) => !person.away && isShown(person)), (person) => createFigure(stage, person));
      for (const person of folk.values()) person.update(time);
      gate(time, dt);
      glassEye.update(time, dt);
      quake(dt);
      highlight(dt, time, pointed, revealing);
      heroMark(player.hero);
      goalMark(player.hero, time);
      covetedMark(world, player, time);
      names();
      for (const figure of foes.values()) figure.update(time);
      sync(members, [...world.party, ...world.strangers.filter((stranger) => !stranger.unseen && isShown(stranger))], (member) => createFigure(stage, member));
      for (const [member, figure] of members) figure.update(time, member.player?.sneaking ?? false);
      sync(turrets, world.turrets.filter(isShown), (turret) => createTurret(stage, turret));
      for (const turret of turrets.values()) turret.update();
      plan(planned);
      for (const nest of nests) nest(time);
      scenery.animate(time, dt);
      scenery.uncover(world.party, dt);
      blank.update(dt, world.tide);
      effects.update(dt, world.shots);
    },
  };
}

function isShown({ blanked }) {
  return !blanked;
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
  const glow = isPrecious(drop.item) ? glyphSprite('circle', 1, { anchorY: 0.5, tint: GOLD }) : null;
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
  return isGear(item) || ITEMS[item].revives === true;
}

function createHeroMark(stage) {
  const circle = glyphSprite('circle', 1, { anchorY: 0.5, tint: GOLD, alpha: 0.9 });
  circle.setSize(1.4, 0.68);
  circle.zIndex = GROUND_LEVEL;
  stage.objects.addChild(circle);
  const lamp = addLight(stage, 0, 0, LAMP.radius, LAMP.tint, LAMP.strength);
  return ({ x, y }) => {
    circle.position.set(x, y);
    lamp.position.set(x, y - LAMP.lift);
  };
}

function createGoalMark(stage) {
  const circle = glyphSprite('circle', 1, { anchorY: 0.5 });
  circle.zIndex = GROUND_LEVEL;
  stage.objects.addChild(circle);
  return ({ order }, time) => {
    circle.alpha = order.type === ORDER.FOLLOW ? 0 : 0.8;
    const { x, y } = order.target ?? order;
    if (circle.alpha === 0) return;
    const width = (order.target ? 1.5 : 0.7) + Math.sin(time * 6) * 0.1;
    circle.tint = order.type === ORDER.STRIKE ? BLOOD : GOLD;
    circle.setSize(width, width * 0.5);
    circle.position.set(x, y);
  };
}

function createTurret(stage, turret) {
  const shadow = castShadow(stage, turret.x, turret.y, 1.6);
  const base = scenerySprite(stage, 'stump', 1.25);
  base.position.set(turret.x, turret.y);
  base.zIndex = turret.y;
  const bow = scenerySprite(stage, 'bow', 1.25);
  centre(bow);
  bow.position.set(turret.x, turret.y - 1.2);
  bow.zIndex = turret.y + 0.1;
  stage.objects.addChild(base, bow);
  return {
    update() { bow.rotation = turret.aim - BOW_POINTS; },
    remove() {
      for (const part of [shadow, base, bow]) part.destroy({ children: true });
    },
  };
}

function createPlan(stage) {
  let shown = null;
  let sprite = null;
  return (planned) => {
    if (shown !== (planned?.item ?? null)) {
      sprite?.destroy();
      shown = planned?.item ?? null;
      sprite = shown && glyphSprite(shown, PLAN_HEIGHT, { alpha: 0.75 });
      if (sprite) stage.effects.addChild(sprite);
    }
    if (!planned) return;
    sprite.tint = planned.allowed ? 0xffffff : BLOOD;
    sprite.position.set(planned.column + 0.5, planned.row + 1);
  };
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
    hole.renderable = !nest.blanked;
    bar.show(nest.y - 1.1, nest.blanked ? 0 : nest.health / nest.maxHealth, 0xe6dcc6);
  };
}
