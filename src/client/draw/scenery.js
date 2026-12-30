import { CAMPFIRE, FIELD, HOUSE, streamX } from '../../shared/map.js';
import { hash } from '../../shared/noise.js';
import { mixHex } from '../art/colour.js';
import { addLight, castShadow, glyphSprite, scenerySprite } from './stage.js';

const WARM = 0xffa552;
const COVERING_ALPHA = 0.4;
const COVERED_BODY = 1.2;
const FADE_RATE = 8;
const COVERS = new Set(['pine', 'oak', 'deadTree', 'tent']);
const PROP_HEIGHT = Object.freeze({
  pine: 3.5, oak: 3.1, fern: 0.8, herb: 0.55, mushroom: 0.55, deadTree: 2.7, rock: 1.2, grave: 1.2,
  stump: 0.75, tent: 2.3, sign: 1.4, bed: 1.35, books: 0.75, table: 1.1, chair: 1.05, crate: 0.95,
  barrel: 1.05, vase: 0.8, candle: 0.55, lantern: 0.8,
});
const FLAT = new Set(['fern', 'herb', 'mushroom', 'candle']);
const WALL_CAP = Object.freeze({ night: '#3b2d24', day: '#b4926f' });
const WALL_CAP_EDGE = Object.freeze({ night: '#5a4636', day: '#947352' });
const WALL_FACE = Object.freeze({ night: '#b8a898', day: '#ffffff' });

export function buildScenery(stage, map) {
  const flames = [];
  const covers = [];
  for (const prop of map.props) placeProp(stage, prop, flames, covers);
  const walled = new Set(map.walls.map(({ x, y }) => `${x}:${y}`));
  for (const tile of map.walls) placeWall(stage, tile, walled);
  placeDoorway(stage);
  buildCampfire(stage, flames);
  const ripples = buildRipples(stage);
  return {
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
    animate(time) {
      for (const { light, flame, seed } of flames) {
        const flicker = Math.sin(time * 9 + seed) * 0.05 + Math.sin(time * 23 + seed * 3) * 0.04;
        light.alpha = 0.92 + flicker * 1.5;
        if (!flame) continue;
        flame.scale.y = flame.baseScale * (1 + flicker * 1.6);
        flame.skew.x = Math.sin(time * 5 + seed) * 0.09;
      }
      for (const ripple of ripples) {
        const phase = time * 0.5 + ripple.seed;
        ripple.alpha = Math.max(0, Math.sin(phase * Math.PI * 2)) * 0.6;
        ripple.y = ripple.homeY + (phase % 1) * 0.9;
      }
    },
  };
}

function placeProp(stage, { kind, x, y, size }, flames, covers) {
  const sprite = scenerySprite(stage, kind, PROP_HEIGHT[kind] * size);
  if (sprite.width > 0 && hash(x, y) > 0.5 && kind !== 'sign') sprite.scale.x *= -1;
  put(stage, sprite, x, y, kind === 'candle' ? 1 : 0);
  if (COVERS.has(kind)) covers.push({ sprite, halfWidth: Math.abs(sprite.width) / 2, height: PROP_HEIGHT[kind] * size });
  if (!FLAT.has(kind)) castShadow(stage, x, y - 0.05, Math.abs(sprite.width) * 0.95);
  if (kind === 'lantern') flames.push({ light: addLight(stage, x, y - 0.4, 5.5, WARM), seed: x });
  if (kind === 'candle') flames.push({ light: addLight(stage, x, y - 0.4, 7.5, WARM), seed: x });
}

function placeWall(stage, { x, y, ruined }, walled) {
  if (!walled.has(`${x}:${y + 1}`)) {
    const face = glyphSprite('brick', 1);
    face.setSize(1.01, 1);
    tintByTime(stage, face, WALL_FACE);
    put(stage, face, x + 0.5, y + 1);
    if (!ruined && y === HOUSE.bottom && (x === HOUSE.doorX - 2 || x === HOUSE.doorX + 2 || x === HOUSE.left + 2 || x === HOUSE.right - 2)) {
      put(stage, glyphSprite('window', 0.72), x + 0.5, y + 0.88, 0.2);
    }
  }
  const lift = 1;
  const cap = glyphSprite('block', 1);
  cap.setSize(1.01, 1.01);
  tintByTime(stage, cap, WALL_CAP);
  put(stage, cap, x + 0.5, y + 1 - lift, lift + 0.01);
  for (let mark = 0; mark < 4; mark += 1) {
    const stone = glyphSprite('#', 0.4, { anchorY: 0.5 });
    tintByTime(stage, stone, WALL_CAP_EDGE);
    put(stage, stone, x + 0.26 + (mark % 2) * 0.48, y - 0.74 + Math.floor(mark / 2) * 0.48, lift + 0.8);
  }
}

function placeDoorway(stage) {
  const door = glyphSprite('door', 1.35);
  door.scale.x *= 0.45;
  put(stage, door, HOUSE.doorX + 0.12, HOUSE.bottom + 1.12);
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
  flames.push({ light: addLight(stage, x, y - 0.4, 10.5, WARM), flame, seed: 2 });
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
  stage.onDaylight((daylight) => { sprite.tint = mixHex(night, day, daylight); });
}

function put(stage, sprite, x, y, raise = 0) {
  sprite.position.set(x, y);
  sprite.zIndex = y + raise;
  stage.objects.addChild(sprite);
}
