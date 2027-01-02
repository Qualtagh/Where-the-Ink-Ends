import { Container } from 'pixi.js';
import { ATTACK, WEAPONS } from '../../shared/items.js';
import { SLAM } from '../../shared/horde.js';
import { carriedLight } from '../../shared/light.js';
import { landAt } from '../../shared/map.js';
import { REFUGE } from '../../shared/refuge.js';
import { dirtyName, footName, hairName, headName, portraitName } from '../art/library.js';
import { frameFor, hasHangingHair } from '../art/heads.js';
import { poseInHand, RIGHT, sideFacing } from './hands.js';
import { addLight, castShadow, glyphSprite, scenerySprite } from './stage.js';

const LOOKS = Object.freeze({
  hero: { head: 'bearded', height: 1.95 },
  guard: { head: 'youth', height: 1.95 },
  scribe: { head: 'woman', height: 1.95 },
  dog: { beast: 'dog', height: 1.15 },
  cat: { beast: 'cat', height: 0.95 },
  elder: { head: 'grandmother', gear: { body: 'robe', feet: 'boot' }, dirt: 8, height: 1.7 },
  trader: { head: 'greybeard', gear: { body: 'coat', feet: 'boot' }, dirt: 2, height: 1.9 },
  sister: { head: 'redhead', gear: { body: 'robe', feet: 'boot' }, dirt: 3, height: 1.85 },
  warden: { head: 'curly', gear: { body: 'coat', feet: 'hikingBoot' }, weapon: 'sword', height: 1.95 },
  mage: { head: 'mage', gear: { body: 'robe', feet: 'boot' }, weapon: 'wand', height: 2 },
  knight: { head: 'royalGuard', gear: { body: 'vest', feet: 'boot' }, weapon: 'sword', height: 2.05 },
  gatekeeper: { head: 'royalGuard', gear: { body: 'vest', feet: 'boot' }, weapon: 'trident', height: 2.05 },
  cook: { head: 'baldMan', gear: { body: 'vest', feet: 'boot' }, height: 1.9 },
  steward: { head: 'fairWoman', gear: { body: 'coat', feet: 'boot' }, height: 1.85 },
  mother: { head: 'curlyWoman', gear: { body: 'homespun', feet: 'foot' }, dirt: 4, height: 1.8 },
  carter: { head: 'redheadMan', gear: { body: 'coat', feet: 'hikingBoot' }, dirt: 7, height: 1.95 },
  campfire: { beast: 'fire', height: 1.35 },
  cow: { beast: 'cow', height: 1.55 },
  rat: { beast: 'blightRat', height: 0.75, glow: 'blighted' },
  spider: { beast: 'blightSpider', height: 0.95, glow: 'blighted' },
  scorpion: { beast: 'blightScorpion', height: 1.2, glow: 'blighted' },
  rhino: { beast: 'blightRhino', height: 1.3, glow: 'blighted' },
  bull: { beast: 'blightBull', height: 1.9, glow: 'blighted' },
  panther: { beast: 'blightPanther', height: 1.15, glow: 'faint' },
  bat: { beast: 'blightBat', height: 0.8, glow: 'blighted', aloft: 0.7 },
  hollow: { head: 'blightSkull', gear: { body: 'blightCoat', feet: 'blightBoot' }, weapon: 'blightSword', height: 1.8, glow: 'blighted' },
  brother: { head: 'blightSkull', gear: { body: 'coat', feet: 'blightBoot' }, height: 1.8, glow: 'faint' },
});
const WEAPON_POINTS = Object.freeze({
  bow: -Math.PI / 4, crossbow: -Math.PI / 4, axe: (-Math.PI * 3) / 4, pickaxe: (-Math.PI * 3) / 4, trident: -Math.PI / 2, wand: -Math.PI / 4, sword: (Math.PI * 3) / 4, blightSword: (Math.PI * 3) / 4,
});
// Figures face left, as animals do in the font. Things drawn there facing right are mirrored.
const HATS = Object.freeze({
  helmet: { name: 'wornHelmet', y: -1.32, height: 0.55, mirrored: true }, crown: { y: -1.52, height: 0.45 }, strawHat: { y: -1.36, height: 0.5 },
});
const FOOTWEAR = Object.freeze({
  foot: { height: 0.4, toAnkle: 0.1 },
  boot: { height: 0.42, toAnkle: 0.05, mirrored: true },
  blightBoot: { height: 0.42, toAnkle: 0.05, mirrored: true },
  hikingBoot: { height: 0.42, toAnkle: 0.09, mirrored: true },
});
const LEGS = Object.freeze([-0.15, 0.17]);
const NECK = -0.92;
const HEAD_HEIGHT = 0.78;
const CHOSEN_HEAD = Object.freeze(frameFor(HEAD_HEIGHT));
const BARE = Object.freeze({ body: 'shirt', feet: 'foot' });
const GRIP = 0.24;
const LONG_GRIP = Object.freeze({ axe: 0.38, pickaxe: 0.38, trident: 0.38 });
const isSwung = (weapon) => weapon === 'blightSword' || WEAPONS[weapon].attack === ATTACK.SLASH;
const isBow = (weapon) => WEAPONS[weapon]?.attack === ATTACK.ARROW;
const GLOW = Object.freeze({
  blighted: { radius: 2, tint: 0xd8d0bc, strength: 0.75 },
  faint: { radius: 1.3, tint: 0xd8d0bc, strength: 0.4 },
  lantern: { radius: 7.2, tint: 0xffb566, strength: 0.95 },
});
const CROUCH = 0.86;
const RAISED_SHIELD = 0.95;
const STAR_TINT = 0xffe08a;
const HIDDEN_ALPHA = 0.5;
const HURT_TINT = 0xe05a44;
const BAR_WIDTH = 0.9;
const BAR_HEIGHT = 0.1;
const BAR_TINT = Object.freeze({ life: 0x93a860, blight: 0xe6dcc6, revival: 0xe0b070, wounds: 0x8e2f26 });

export function heightOf(kind) {
  return LOOKS[kind].height;
}

export function portraitOf(actor) {
  const { kind, look } = actor;
  const name = look ? portraitName(look) : LOOKS[kind].head ?? LOOKS[kind].beast;
  return isDirty(actor) ? dirtyName(name, 'face', LOOKS[kind].dirt) : name;
}

// Only those who fled have slept on the ground: the villagers are clean while they live at home.
function isDirty({ kind, y }) {
  return LOOKS[kind].dirt !== undefined && landAt(y) === REFUGE;
}

export function partsOf(actor) {
  const { dirt } = LOOKS[actor.kind];
  const parts = cleanPartsOf(actor);
  return isDirty(actor) ? parts.map((part) => (part.dirtPlace ? { ...part, name: dirtyName(part.name, part.dirtPlace, dirt) } : part)) : parts;
}

function cleanPartsOf({ kind, gear, look }) {
  const looks = LOOKS[kind];
  if (looks.beast) return [{ name: looks.beast, x: 0, y: 0, height: looks.height }];
  const { head, body = BARE.body, feet = BARE.feet, offhand } = { ...looks.gear, ...gear };
  const headPlace = { x: 0, y: NECK + CHOSEN_HEAD.drop, height: CHOSEN_HEAD.height };
  return [
    ...(look && hasHangingHair(look) ? [{ name: hairName(look), ...headPlace }] : []),
    ...LEGS.map((leg, foot) => footwear(feet, leg, foot, look)),
    { name: body, x: 0, y: -0.22, height: 0.88, dirtPlace: 'clothes' },
    { ...(look ? { name: headName(look), ...headPlace } : { name: looks.head, x: 0, y: NECK, height: HEAD_HEIGHT }), dirtPlace: 'face' },
    ...(head ? [{ name: head, x: 0, ...HATS[head] }] : []),
    ...(offhand ? [{ name: offhand, x: 0.3, y: -0.2, height: 0.62 }] : []),
  ];
}

function footwear(name, leg, foot, look) {
  const { height, toAnkle, mirrored } = FOOTWEAR[name];
  return { name: look && name === BARE.feet ? footName(look) : name, x: leg - toAnkle, y: 0, height, mirrored, foot, dirtPlace: name === BARE.feet ? 'foot' : 'boot' };
}

export function createFigure(stage, actor) {
  const looks = LOOKS[actor.kind];
  let crouch = 1;
  const root = new Container();
  const body = new Container();
  root.addChild(body);
  let boots = [];
  let offhand = null;
  let side = sideFacing(actor.aim);
  let worn = null;
  let wasDirty = false;
  const dress = () => {
    worn = actor.gear;
    wasDirty = isDirty(actor);
    for (const old of body.removeChildren()) old.destroy({ children: true });
    const parts = partsOf(actor).map((part) => ({ part, sprite: createPart(stage, part) }));
    body.addChild(...parts.map(({ sprite }) => sprite));
    boots = parts.filter(({ part }) => part.foot !== undefined).map(({ sprite }) => sprite);
    offhand = parts.find(({ part }) => part.name === actor.gear?.offhand)?.sprite;
  };
  dress();
  const hand = new Container();
  root.addChild(hand);
  let held = null;
  const hold = (weapon) => {
    held = weapon;
    for (const old of hand.removeChildren()) old.destroy({ children: true });
    const sprite = scenerySprite(stage, weapon, 0.95);
    centre(sprite);
    sprite.rotation = -WEAPON_POINTS[weapon];
    hand.addChild(sprite);
  };
  const plea = actor.revival === undefined ? null : glyphSprite('heart', 0.5);
  if (plea) root.addChild(plea);
  const guard = createGuard(stage, root);
  const stars = createStars(root);
  const bar = createBar();
  root.addChild(bar.view);
  stage.objects.addChild(root);
  const shadow = castShadow(stage, actor.x, actor.y, looks.height * 0.62);
  const glow = GLOW[looks.glow];
  const light = glow ? addLight(stage, actor.x, actor.y, glow.radius, glow.tint, glow.strength) : null;
  const lantern = createLantern(stage);
  const seed = actor.id * 1.7;

  return {
    side: () => side,
    update(time, sneaking = false) {
      side = sideFacing(actor.aim, side);
      if (worn !== actor.gear || wasDirty !== isDirty(actor)) dress();
      const standing = actor.health > 0;
      const moving = standing && Math.hypot(actor.vx, actor.vy) > 0.4;
      const stride = moving ? Math.sin(time * 13 + seed) : 0;
      const weapon = looks.weapon ?? (WEAPON_POINTS[actor.weapon] === undefined ? null : actor.weapon);
      const lunge = isBow(weapon) ? 0 : Math.max(0, actor.swing) * 1.6;
      root.position.set(actor.x + Math.cos(actor.aim) * lunge, actor.y + Math.sin(actor.aim) * lunge);
      root.zIndex = actor.y;
      shadow.position.set(actor.x, actor.y);
      light?.position.set(actor.x, actor.y - looks.height * 0.5);
      lantern.show(actor, standing);
      crouch += ((sneaking && standing ? CROUCH : 1) - crouch) * 0.2;
      body.scale.set(-side, crouch + (moving || !standing ? 0 : Math.sin(time * 2.4 + seed) * 0.015));
      body.y = -Math.abs(stride) * 0.09 - reared(actor) - (looks.aloft && standing ? looks.aloft + Math.sin(time * 9 + seed) * 0.15 : 0);
      body.rotation = standing ? stride * 0.05 : Math.PI / 2;
      body.alpha = standing ? 1 : 0.7;
      root.alpha = actor.hidden ? HIDDEN_ALPHA : 1;
      body.tint = actor.hurt > 0 ? HURT_TINT : 0xffffff;
      boots.forEach((boot, i) => { boot.y = -Math.max(0, i === 0 ? stride : -stride) * 0.16; });
      if (weapon) {
        if (held !== weapon) hold(weapon);
        hand.visible = standing && !actor.guarding;
        poseWeapon(hand, weapon, actor, side, time);
      }
      if (offhand) offhand.renderable = !(actor.guarding && standing);
      guard(actor, side, standing);
      stars(actor, time, looks.height);
      if (plea) {
        plea.visible = !standing;
        plea.y = -1.1 + Math.sin(time * 5) * 0.08;
      }
      bar.show(-looks.height - 0.12, standing ? actor.health / actor.maxHealth : actor.revival, barTint(looks, standing), standing ? (actor.wounds ?? 0) / actor.maxHealth : 0);
    },
    remove() {
      root.destroy({ children: true });
      shadow.destroy();
      light?.destroy();
      lantern.remove();
    },
  };
}

export function createBar() {
  const view = new Container();
  const back = glyphSprite('block', BAR_HEIGHT, { anchorX: 0, tint: 0x15110e, alpha: 0.7 });
  const fill = glyphSprite('block', BAR_HEIGHT, { anchorX: 0 });
  back.setSize(BAR_WIDTH + 0.08, BAR_HEIGHT + 0.08);
  back.position.set(-BAR_WIDTH / 2 - 0.04, 0.04);
  fill.x = -BAR_WIDTH / 2;
  const wounds = glyphSprite('block', BAR_HEIGHT, { anchorX: 1, tint: BAR_TINT.wounds });
  wounds.x = BAR_WIDTH / 2;
  view.addChild(back, fill, wounds);
  return {
    view,
    show(y, share, tint, wounded = 0) {
      view.visible = share > 0 && share < 1;
      if (!view.visible) return;
      view.y = y;
      fill.tint = tint;
      fill.setSize(BAR_WIDTH * share, BAR_HEIGHT);
      wounds.visible = wounded > 0;
      if (wounds.visible) wounds.setSize(BAR_WIDTH * wounded, BAR_HEIGHT);
    },
  };
}

function createGuard(stage, root) {
  let shown = null;
  let sprite = null;
  return ({ guarding, gear, aim }, side, standing) => {
    const name = guarding && standing ? gear.offhand : null;
    if (name !== shown) {
      sprite?.destroy({ children: true });
      sprite = name ? scenerySprite(stage, name, RAISED_SHIELD) : null;
      if (sprite) root.addChild(sprite);
      shown = name;
    }
    sprite?.position.set(side * 0.45, -0.05 + Math.sin(aim) * 0.35);
  };
}

function createLantern(stage) {
  let light = null;
  return {
    show(actor, standing) {
      const isCarried = standing && carriedLight(actor) > 0;
      if (isCarried && !light) light = addLight(stage, actor.x, actor.y, GLOW.lantern.radius, GLOW.lantern.tint, GLOW.lantern.strength);
      if (light) light.alpha = isCarried ? GLOW.lantern.strength : 0;
      light?.position.set(actor.x, actor.y - 0.4);
    },
    remove() { light?.destroy(); },
  };
}

function createStars(root) {
  const stars = [0, 1, 2].map(() => glyphSprite('spark', 0.3, { anchorY: 0.5, tint: STAR_TINT }));
  root.addChild(...stars);
  return ({ dazed = 0 }, time, height) => stars.forEach((star, i) => {
    star.visible = dazed > 0;
    star.position.set(Math.cos(time * 6 + i * 2.1) * 0.5, -height - 0.1 + Math.sin(time * 6 + i * 2.1) * 0.16);
  });
}

function reared({ slam = 0 }) {
  return slam > 0 ? Math.min(0.45, (SLAM.windUp - slam) * 0.9) : 0;
}

export function centre(view) {
  for (const sprite of view.children.length > 0 ? view.children : [view]) sprite.anchor.set(0.5);
}

function barTint(looks, standing) {
  if (!standing) return BAR_TINT.revival;
  return looks.glow === 'blighted' ? BAR_TINT.blight : BAR_TINT.life;
}

function poseWeapon(weapon, name, actor, side, time) {
  const { strain = 0 } = actor;
  const raised = actor.swing > 0 ? 1.3 - actor.swing * 14 : -0.7 - strain * 0.9;
  const lean = (isSwung(name) ? raised : 0) + (strain >= 1 ? Math.sin(time * 40) * 0.05 : 0);
  const { x, y, rotation } = poseInHand(side, actor.aim, lean, LONG_GRIP[name] ?? GRIP, actor.swing > 0);
  weapon.rotation = rotation;
  const size = 1 + strain * 0.25;
  weapon.scale.set(size, side === RIGHT ? -size : size);
  weapon.tint = strain >= 1 ? STAR_TINT : 0xffffff;
  weapon.position.set(x, y);
}

function createPart(stage, { name, x, y, height, mirrored }) {
  const sprite = scenerySprite(stage, name, height);
  sprite.position.set(x, y);
  if (mirrored) sprite.scale.x *= -1;
  return sprite;
}
