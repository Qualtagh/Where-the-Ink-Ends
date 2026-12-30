import { CAMPFIRE, FIELD, HOUSE, streamX } from '../../shared/map.js';
import { HARM } from '../../shared/materials.js';
import { hash } from '../../shared/noise.js';
import { heightOf } from '../../shared/props.js';
import { mixHex } from '../art/colour.js';
import { addLight, castShadow, glyphSprite, scenerySprite } from './stage.js';

const WARM = 0xffa552;
const COVERING_ALPHA = 0.4;
const COVERED_BODY = 1.2;
const FADE_RATE = 8;
const SHAKE_SECONDS = 0.25;
const COVERS = new Set(['pine', 'oak', 'deadTree', 'tent']);
const TOPPLES = new Set(['pine', 'oak', 'deadTree', 'sign']);
const DRAWN_ELSEWHERE = new Set(['turret']);
const FLAT = new Set(['fern', 'herb', 'mushroom', 'candle', 'door']);
const LAMPS = Object.freeze({ lantern: 5.5, candle: 7.5 });
const NARROW_DOOR = 0.45;
const OPENED_TINT = 0x9a8f80;
const WALL_CAP = Object.freeze({ night: '#3b2d24', day: '#b4926f' });
const WALL_CAP_EDGE = Object.freeze({ night: '#5a4636', day: '#947352' });
const WALL_FACE = Object.freeze({ night: '#b8a898', day: '#ffffff' });

export function buildScenery(stage, props, effects) {
  const flames = new Set();
  const covers = new Set();
  const views = new Map();
  const shaking = new Map();
  const walls = new Map();

  const placeWall = (prop) => {
    views.set(prop, { sprites: buildWall(stage, prop, walls.has(keyOf(prop.column, prop.row + 1))) });
  };
  const place = (prop) => {
    if (DRAWN_ELSEWHERE.has(prop.kind)) return;
    if (prop.kind === 'wall') placeWall(prop);
    else {
      const view = buildProp(stage, prop, flames);
      views.set(prop, view);
      if (COVERS.has(prop.kind)) covers.add(view);
      dress(stage, prop, view, flames);
    }
  };
  const clear = (view) => {
    covers.delete(view);
    for (const flame of [view.lamp, view.blaze]) {
      if (!flame) continue;
      flames.delete(flame);
      flame.light.destroy();
      flame.flame?.destroy();
    }
    view.shadow?.destroy();
  };

  for (const prop of props.values()) if (prop.kind === 'wall') walls.set(keyOf(prop.column, prop.row), prop);
  for (const prop of props.values()) place(prop);
  buildCampfire(stage, flames);
  const ripples = buildRipples(stage);

  return {
    add: place,
    poseOf(prop) {
      const { sprite, fullWidth } = views.get(prop);
      return { x: sprite.x, y: sprite.y, stretch: sprite.scale.x / Math.abs(fullWidth) };
    },
    change(prop) {
      dress(stage, prop, views.get(prop), flames);
    },
    shake(prop) {
      if (views.get(prop)?.sprite) shaking.set(prop, SHAKE_SECONDS);
    },
    remove(prop, harm) {
      const view = views.get(prop);
      if (!view) return;
      views.delete(prop);
      shaking.delete(prop);
      clear(view);
      if (prop.kind === 'wall') {
        for (const sprite of view.sprites) sprite.destroy();
        walls.delete(keyOf(prop.column, prop.row));
        const above = walls.get(keyOf(prop.column, prop.row - 1));
        if (above) {
          for (const sprite of views.get(above).sprites) sprite.destroy();
          placeWall(above);
        }
        effects.dissolve(prop.x, prop.y + 0.5, 1);
      } else if (TOPPLES.has(prop.kind) && harm !== HARM.FIRE) effects.topple(view.sprite);
      else {
        view.sprite.destroy({ children: true });
        if (harm) effects.dissolve(prop.x, prop.y, heightOf(prop));
      }
    },
    uncover(party, dt) {
      for (const { sprite, halfWidth, height } of covers) {
        if (!sprite.visible) continue;
        const covering = party.some(({ x, y }) => (
          y < sprite.y && y > sprite.y - height && Math.abs(x - sprite.x) < halfWidth + COVERED_BODY / 2
        ));
        const goal = covering ? COVERING_ALPHA : 1;
        if (sprite.alpha !== goal) sprite.alpha = Math.abs(goal - sprite.alpha) < 0.01 ? goal : sprite.alpha + (goal - sprite.alpha) * Math.min(1, dt * FADE_RATE);
      }
    },
    animate(time, dt) {
      for (const { light, flame, seed, source } of flames) {
        const flicker = Math.sin(time * 9 + seed) * 0.05 + Math.sin(time * 23 + seed * 3) * 0.04;
        const lit = source?.lit !== false;
        light.alpha = lit ? 0.92 + flicker * 1.5 : 0;
        if (flame) flame.visible = lit;
        if (!flame) continue;
        flame.scale.y = flame.baseScale * (1 + flicker * 1.6);
        flame.skew.x = Math.sin(time * 5 + seed) * 0.09;
      }
      for (const [prop, left] of shaking) {
        const { sprite } = views.get(prop);
        sprite.rotation = left > dt ? Math.sin(left * 60) * 0.05 * (left / SHAKE_SECONDS) : 0;
        if (left > dt) shaking.set(prop, left - dt);
        else shaking.delete(prop);
      }
      for (const ripple of ripples) {
        const phase = time * 0.5 + ripple.seed;
        ripple.alpha = Math.max(0, Math.sin(phase * Math.PI * 2)) * 0.6;
        ripple.y = ripple.homeY + (phase % 1) * 0.9;
      }
    },
  };
}

function keyOf(column, row) {
  return `${column}:${row}`;
}

function buildProp(stage, prop, flames) {
  const { kind, x, y } = prop;
  const height = heightOf(prop);
  const sprite = scenerySprite(stage, kind, height);
  const halfWidth = sprite.width / 2;
  if (hash(x, y) > 0.5 && kind !== 'sign' && kind !== 'door') sprite.scale.x *= -1;
  put(stage, sprite, x, y, kind === 'candle' ? 1 : 0);
  const view = { sprite, halfWidth, height, fullWidth: sprite.scale.x };
  if (!FLAT.has(kind)) view.shadow = castShadow(stage, x, y - 0.05, halfWidth * 1.9);
  if (LAMPS[kind]) {
    view.lamp = { light: addLight(stage, x, y - 0.4, LAMPS[kind], WARM), seed: x, source: prop, flame: createLampFlame(stage, prop, height) };
    flames.add(view.lamp);
  }
  return view;
}

function createLampFlame(stage, { x, y }, height) {
  const flame = glyphSprite('fire', 0.38);
  flame.baseScale = flame.scale.y;
  put(stage, flame, x, y - height * 0.8, 1.1 + height);
  return flame;
}

function dress(stage, prop, view, flames) {
  if (prop.kind === 'door') {
    view.sprite.scale.x = view.fullWidth * (prop.solid ? 1 : NARROW_DOOR);
    view.sprite.position.set(prop.x - (prop.solid ? 0 : 0.38), prop.y + 0.62);
    view.sprite.zIndex = view.sprite.y;
  }
  if (prop.opened) view.sprite.tint = OPENED_TINT;
  if (!prop.burning || view.blaze) return;
  const flame = glyphSprite('fire', Math.min(2.2, view.height * 0.75));
  flame.baseScale = flame.scale.y;
  put(stage, flame, prop.x, prop.y, 0.05);
  view.blaze = { light: addLight(stage, prop.x, prop.y - 0.5, 6, WARM), flame, seed: prop.id };
  flames.add(view.blaze);
}

function buildWall(stage, { column, row, ruined }, coveredBelow) {
  const sprites = [];
  const add = (sprite, x, y, raise) => {
    put(stage, sprite, x, y, raise);
    sprites.push(sprite);
  };
  if (!coveredBelow) {
    const face = glyphSprite('brick', 1);
    face.setSize(1.01, 1);
    tintByTime(stage, face, WALL_FACE);
    add(face, column + 0.5, row + 1);
    const windowed = [HOUSE.doorX - 2, HOUSE.doorX + 2, HOUSE.left + 2, HOUSE.right - 2].includes(column);
    if (!ruined && row === HOUSE.bottom && windowed) add(glyphSprite('window', 0.72), column + 0.5, row + 0.88, 0.2);
  }
  const lift = 1;
  const cap = glyphSprite('block', 1);
  cap.setSize(1.01, 1.01);
  tintByTime(stage, cap, WALL_CAP);
  add(cap, column + 0.5, row + 1 - lift, lift + 0.01);
  for (let mark = 0; mark < 4; mark += 1) {
    const stone = glyphSprite('#', 0.4, { anchorY: 0.5 });
    tintByTime(stage, stone, WALL_CAP_EDGE);
    add(stone, column + 0.26 + (mark % 2) * 0.48, row - 0.74 + Math.floor(mark / 2) * 0.48, lift + 0.8);
  }
  return sprites;
}

function buildCampfire(stage, flames) {
  const { x, y } = CAMPFIRE;
  for (const side of [-1, 1]) {
    const log = glyphSprite('wood', 0.62, { anchorY: 0.5 });
    log.rotation = side * 1.15;
    put(stage, log, x + side * 0.3, y - 0.12);
  }
  const flame = glyphSprite('fire', 1.35);
  flame.baseScale = flame.scale.y;
  put(stage, flame, x, y - 0.05, 0.05);
  flames.add({ light: addLight(stage, x, y - 0.4, 10.5, WARM), flame, seed: 2 });
}

function buildRipples(stage) {
  const ripples = [];
  for (let i = 0; i < 70; i += 1) {
    const homeY = hash(i, 3) * FIELD.height;
    const ripple = glyphSprite('~', 0.16, { anchorY: 0.5, tint: 0x9cc0cc });
    ripple.position.set(streamX(homeY) + (hash(i, 8) - 0.5) * 2.6, homeY);
    ripple.homeY = homeY;
    ripple.seed = hash(i, 5) * 2;
    stage.shadows.addChild(ripple);
    ripples.push(ripple);
  }
  return ripples;
}

function tintByTime(stage, sprite, { night, day }) {
  stage.onDaylight(sprite, (daylight) => { sprite.tint = mixHex(night, day, daylight); });
}

function put(stage, sprite, x, y, raise = 0) {
  sprite.position.set(x, y);
  sprite.zIndex = y + raise;
  stage.objects.addChild(sprite);
}
