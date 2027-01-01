import { firesOf } from '../../shared/gate.js';
import { hasWindow } from '../../shared/houses.js';
import { streamX } from '../../shared/map.js';
import { isBlank } from '../../shared/grid.js';
import { HARM } from '../../shared/materials.js';
import { hash } from '../../shared/noise.js';
import { heightOf, PROP_KINDS } from '../../shared/props.js';
import { SHORE } from '../../shared/road.js';
import { mixHex } from '../art/colour.js';
import { texture } from '../art/library.js';
import { addLight, castShadow, glyphSprite, scenerySprite } from './stage.js';

const WARM = 0xffa552;
const COVERING_ALPHA = 0.4;
const COVERED_BODY = 1.2;
const FADE_RATE = 8;
const SHAKE_SECONDS = 0.25;
const TREMBLE_SECONDS = 0.8;
const TREMBLE_WIDTH = 0.09;
const DUST = 0.6;
const SIGHT = Object.freeze({ width: 26, height: 16 });
const COVERS = new Set(['ancientTree', 'pine', 'oak', 'deadTree', 'tent']);
const TOPPLES = new Set(['pine', 'oak', 'deadTree', 'sign']);
const DRAWN_ELSEWHERE = new Set(['turret']);
const FLAT = new Set(['fern', 'wheat', 'herb', 'mushroom', 'candle', 'door']);
const GLOW_SPREAD = 1.6;
const NARROW_DOOR = 0.45;
const OPENED_TINT = 0x9a8f80;
const ROOF_FADE_SECONDS = 0.7;
const BRICKWORK = Object.freeze({
  cap: { night: '#3b2d24', day: '#b4926f' }, edge: { night: '#5a4636', day: '#947352' }, marks: [['#', 0.4]],
  face: 'brick', faceTint: { night: '#b8a898', day: '#ffffff' },
});
const CLIFF = Object.freeze({
  cap: { night: '#27241f', day: '#8d8475' }, edge: { night: '#4b463f', day: '#6b6357' }, marks: [['^', 0.24], ['^', 0.16], [',', 0.16], ['.', 0.08]],
  face: 'block', faceTint: { night: '#1c1916', day: '#9f9686' }, crags: ['/', '^', '\\'],
});
const TILES = Object.freeze({ wall: BRICKWORK, cliff: CLIFF, secretDoor: { ...CLIFF, crags: ['(', '·', ')'] } });

export function buildScenery(stage, world, effects) {
  const { props, chambers, map: { grid, fires } } = world;
  const flames = new Set();
  const covers = new Set();
  const views = new Map();
  const shaking = new Map();
  const trembling = new Map();
  const tiles = new Map();
  const roofs = new Map();
  const fading = new Map();

  const isInSight = ({ x, y }) => Math.abs(x - stage.x) < SIGHT.width && Math.abs(y - stage.y) < SIGHT.height;
  const placeTile = (prop) => {
    views.set(prop, { sprites: buildTile(stage, prop, tiles.has(keyOf(prop.column, prop.row + 1))) });
  };
  const redrawAbove = ({ column, row }) => {
    const above = tiles.get(keyOf(column, row - 1));
    if (!above) return;
    for (const sprite of views.get(above).sprites) sprite.destroy();
    placeTile(above);
  };
  const place = (prop) => {
    if (DRAWN_ELSEWHERE.has(prop.kind) || prop.unseen || prop.blanked) return;
    if (TILES[prop.kind]) placeTile(prop);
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

  for (const prop of props.values()) if (TILES[prop.kind] && !prop.blanked) tiles.set(keyOf(prop.column, prop.row), prop);
  for (const prop of props.values()) place(prop);
  for (const chamber of chambers) if (!chamber.found) roofs.set(chamber, chamber.cells.flatMap((cell) => buildCap(stage, cell, CLIFF)));
  const veilRoofs = () => {
    for (const sprite of [...roofs.values()].flat()) sprite.renderable = !isBlank(grid, sprite.x, sprite.y);
  };
  veilRoofs();
  for (const fire of fires) buildCampfire(stage, flames, fire, { get lit() { return firesOf(world).includes(fire); } });
  const ripples = buildRipples(stage);

  return {
    add(prop) {
      if (TILES[prop.kind]) tiles.set(keyOf(prop.column, prop.row), prop);
      place(prop);
      if (TILES[prop.kind]) redrawAbove(prop);
    },
    turn(changed) {
      for (const prop of changed) {
        if (!prop.blanked) this.add(prop);
        else if (TILES[prop.kind]) this.remove(prop, null);
        else this.erase(prop);
      }
      veilRoofs();
    },
    reveal(chamber, found) {
      for (const prop of found) place(prop);
      fading.set(roofs.get(chamber), ROOF_FADE_SECONDS);
      roofs.delete(chamber);
    },
    poseOf(prop) {
      if (!views.has(prop)) return { x: prop.x, y: prop.y, stretch: 1 };
      const { sprite, fullWidth } = views.get(prop);
      return { x: sprite.x, y: sprite.y, stretch: sprite.scale.x / Math.abs(fullWidth) };
    },
    change(prop) {
      if (views.has(prop)) dress(stage, prop, views.get(prop), flames);
    },
    tremble(tile) {
      if (!views.has(tile)) return;
      trembling.set(tile, TREMBLE_SECONDS);
      effects.dissolve(tile.x, tile.y + 0.5, DUST);
    },
    shake(prop) {
      if (views.get(prop)?.sprite) shaking.set(prop, SHAKE_SECONDS);
    },
    // Shakes some of what is in sight, picked at random.
    rattle(count) {
      if (count === 0) return;
      const near = [...views.keys()].filter(isInSight);
      for (let i = 0; i < count && near.length > 0; i += 1) this.shake(near[Math.floor(Math.random() * near.length)]);
    },
    erase(prop) {
      const view = views.get(prop);
      if (!view) return;
      views.delete(prop);
      shaking.delete(prop);
      clear(view);
      view.sprite.destroy({ children: true });
      if (isInSight(prop)) effects.dissolve(prop.x, prop.y, heightOf(prop));
    },
    remove(prop, harm) {
      const view = views.get(prop);
      if (!view) return;
      views.delete(prop);
      shaking.delete(prop);
      clear(view);
      if (TILES[prop.kind]) {
        for (const sprite of view.sprites) sprite.destroy();
        tiles.delete(keyOf(prop.column, prop.row));
        redrawAbove(prop);
        if (isInSight(prop)) effects.dissolve(prop.x, prop.y + 0.5, 1);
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
        if (flame) flame.renderable = lit;
        if (!flame) continue;
        flame.scale.y = flame.baseScale * (1 + flicker * 1.6);
        flame.skew.x = Math.sin(time * 5 + seed) * 0.09;
      }
      for (const [tile, left] of trembling) {
        const sprites = views.get(tile)?.sprites ?? [];
        const sway = left > dt ? Math.sin(left * 55) * TREMBLE_WIDTH * (left / TREMBLE_SECONDS) : 0;
        for (const sprite of sprites) sprite.pivot.x = sway / sprite.scale.x;
        if (left > dt) trembling.set(tile, left - dt);
        else trembling.delete(tile);
      }
      for (const [prop, left] of shaking) {
        const { sprite } = views.get(prop);
        sprite.rotation = left > dt ? Math.sin(left * 60) * 0.05 * (left / SHAKE_SECONDS) : 0;
        if (left > dt) shaking.set(prop, left - dt);
        else shaking.delete(prop);
      }
      for (const [roof, left] of fading) {
        for (const sprite of roof) sprite.alpha = Math.max(0, left - dt) / ROOF_FADE_SECONDS;
        if (left > dt) fading.set(roof, left - dt);
        else {
          for (const sprite of roof) sprite.destroy();
          fading.delete(roof);
        }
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
  const { light } = PROP_KINDS[kind];
  if (light) {
    view.lamp = { light: addLight(stage, x, y - 0.4, light * GLOW_SPREAD, WARM), seed: x, source: prop, flame: createLampFlame(stage, prop, height) };
    flames.add(view.lamp);
  }
  return view;
}

function createLampFlame(stage, { kind, x, y }, height) {
  const flame = glyphSprite('fire', kind === 'beacon' ? 1 : 0.38);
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
  if (prop.kind === 'candle') view.sprite.texture = texture(prop.lit ? 'candle' : 'snuffedCandle');
  if (prop.opened) view.sprite.tint = OPENED_TINT;
  if (!prop.burning || view.blaze) return;
  const flame = glyphSprite('fire', Math.min(2.2, view.height * 0.75));
  flame.baseScale = flame.scale.y;
  put(stage, flame, prop.x, prop.y, 0.05);
  view.blaze = { light: addLight(stage, prop.x, prop.y - 0.5, 6, WARM), flame, seed: prop.id };
  flames.add(view.blaze);
}

function buildTile(stage, { kind, column, row, ruined }, coveredBelow) {
  const look = TILES[kind];
  const sprites = buildCap(stage, { column, row }, look);
  if (coveredBelow) return sprites;
  const add = (sprite, x, y, raise) => {
    put(stage, sprite, x, y, raise);
    sprites.push(sprite);
  };
  const face = glyphSprite(look.face, 1);
  face.setSize(1.01, 1);
  tintByTime(stage, face, look.faceTint);
  add(face, column + 0.5, row + 1);
  look.crags?.forEach((crag, i) => {
    const mark = glyphSprite(crag, 0.3 + hash(column, i) * 0.2, { anchorY: 0.5 });
    tintByTime(stage, mark, look.edge);
    add(mark, column + 0.2 + i * 0.3, row + 0.35 + hash(row + i, column) * 0.35, 0.6);
  });
  if (kind === 'wall' && !ruined && hasWindow(column, row)) add(glyphSprite('window', 0.72), column + 0.5, row + 0.88, 0.2);
  return sprites;
}

function buildCap(stage, { column, row }, look) {
  const cap = glyphSprite('block', 1);
  cap.setSize(1.01, 1.01);
  tintByTime(stage, cap, look.cap);
  put(stage, cap, column + 0.5, row, 1.01);
  const marks = [0, 1, 2, 3].map((place) => {
    const [glyph, height] = look.marks[Math.floor(hash(column * 4 + place, row) * look.marks.length)];
    const mark = glyphSprite(glyph, height, { anchorY: 0.5 });
    tintByTime(stage, mark, look.edge);
    put(stage, mark, column + 0.26 + (place % 2) * 0.48, row - 0.74 + Math.floor(place / 2) * 0.48, 1.8);
    return mark;
  });
  return [cap, ...marks];
}

function buildCampfire(stage, flames, { x, y }, source) {
  for (const side of [-1, 1]) {
    const log = glyphSprite('wood', 0.62, { anchorY: 0.5 });
    log.rotation = side * 1.15;
    put(stage, log, x + side * 0.3, y - 0.12);
  }
  const flame = glyphSprite('fire', 1.35);
  flame.baseScale = flame.scale.y;
  put(stage, flame, x, y - 0.05, 0.05);
  flames.add({ light: addLight(stage, x, y - 0.4, 10.5, WARM), flame, seed: 2, source });
}

function buildRipples(stage) {
  const ripples = [];
  for (let i = 0; i < 70; i += 1) {
    const homeY = hash(i, 3) * SHORE;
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
