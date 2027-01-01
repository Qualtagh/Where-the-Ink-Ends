import { Container, RenderTexture, Sprite } from 'pixi.js';
import { dayName, hasDayLook, texture } from '../art/library.js';
import { landAt } from '../../shared/map.js';
import { createGroundLayer } from './ground-layer.js';

const VISIBLE_HEIGHT = 25;
const LEAST_VISIBLE_WIDTH = 16;
const SMALLEST_UNIT = 22;
const LIGHT_DETAIL = 0.5;
const UNSEEN_MARGIN = 11;
const DAY = [255, 250, 240];
const NIGHT = [104, 114, 158];
const DUSK_SECONDS = 3;
// While the view sways it comes a little closer, so that nothing beyond the edge of the land shows.
const CLOSER = 0.03;
const WAKING_MS = 2200;

export function createStage(app) {
  const pixelsPerUnit = Math.min(56, Math.ceil(unitFor(app.screen)) * app.renderer.resolution);
  const ground = createGroundLayer(pixelsPerUnit);
  const world = new Container();
  const blank = new Container();
  const shadows = new Container();
  const objects = new Container({ sortableChildren: true });
  world.addChild(ground.night, ground.day, blank, shadows, objects);
  const lights = new Container();
  const lightMap = RenderTexture.create({ width: 16, height: 16, dynamic: true });
  const lightOverlay = new Sprite({ texture: lightMap, blendMode: 'multiply' });
  const effects = new Container();
  app.stage.addChild(world, lightOverlay, effects);

  let darkness = -1;
  let daylightListeners = [];
  let swayed = { x: 0, y: 0, strength: 0 };
  const shiftDaylight = (night, dt) => {
    const goal = night ? 1 : 0;
    const next = darkness < 0 ? goal : darkness + Math.max(-dt / DUSK_SECONDS, Math.min(dt / DUSK_SECONDS, goal - darkness));
    if (next === darkness) return;
    darkness = next;
    ground.day.alpha = 1 - darkness;
    shadows.alpha = 0.45 + darkness * 0.55;
    document.body.classList.toggle('night', darkness > 0.5);
    daylightListeners = daylightListeners.filter(({ owner }) => !owner.destroyed);
    for (const { listener } of daylightListeners) listener(1 - darkness);
  };
  const stage = {
    objects, blank, shadows, effects, lights, unit: 1, x: 0, y: 0,
    onDaylight(owner, listener) {
      daylightListeners.push({ owner, listener });
      if (darkness >= 0) listener(1 - darkness);
    },
    sway(x, y, strength) {
      swayed = { x, y, strength };
    },
    follow(target, dt) {
      const { width, height } = app.screen;
      this.unit = unitFor(app.screen) * (1 + CLOSER * swayed.strength);
      const halfWidth = width / this.unit / 2;
      const halfHeight = height / this.unit / 2;
      const land = landAt(target.y);
      const isElsewhere = this.y < land.top || this.y > land.bottom;
      const ease = dt === 0 || isElsewhere ? 1 : 1 - Math.exp(-dt * 7);
      this.x += (clampView(target.x, halfWidth, land.left, land.right) - this.x) * ease;
      this.y += (clampView(target.y, halfHeight, land.top, land.bottom) - this.y) * ease;
      for (const layer of [world, lights, effects]) {
        layer.scale.set(this.unit);
        layer.position.set(width / 2 - (this.x + swayed.x) * this.unit, height / 2 - (this.y + swayed.y) * this.unit);
      }
      ground.show(this.x - halfWidth, this.y - halfHeight, this.x + halfWidth, this.y + halfHeight);
      for (const layer of [objects, blank, shadows, lights]) {
        for (const item of layer.children) {
          item.visible = Math.abs(item.x - this.x) < halfWidth + UNSEEN_MARGIN && Math.abs(item.y - this.y) < halfHeight + UNSEEN_MARGIN;
        }
      }
    },
    remove() {
      ground.clear();
      for (const layer of [world, lightOverlay, effects, lights]) layer.destroy({ children: true });
      lightMap.destroy(true);
      document.body.classList.remove('night');
    },
    openEyes() {
      app.canvas.animate([{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }], WAKING_MS);
    },
    shows({ x, y }, margin) {
      const { width, height } = app.screen;
      return Math.abs(x - this.x) < width / this.unit / 2 - margin && Math.abs(y - this.y) < height / this.unit / 2 - margin;
    },
    toWorld(point) {
      return {
        x: this.x + (point.x - app.screen.width / 2) / this.unit,
        y: this.y + (point.y - app.screen.height / 2) / this.unit,
      };
    },
    toScreen(spot) {
      return {
        x: app.screen.width / 2 + (spot.x - this.x) * this.unit,
        y: app.screen.height / 2 + (spot.y - this.y) * this.unit,
      };
    },
    drawLight(night, dt) {
      shiftDaylight(night, dt);
      const { width, height } = app.screen;
      lightMap.resize(width, height, LIGHT_DETAIL);
      lightOverlay.setSize(width, height);
      lights.alpha = darkness;
      const ambient = DAY.map((value, i) => (value + (NIGHT[i] - value) * darkness) / 255);
      app.renderer.render({ container: lights, target: lightMap, clear: true, clearColor: [...ambient, 1] });
    },
  };
  return stage;
}

export function glyphSprite(name, height, { anchorX = 0.5, anchorY = 1, tint = 0xffffff, alpha = 1 } = {}) {
  const sprite = new Sprite({ texture: texture(name), tint, alpha });
  sprite.anchor.set(anchorX, anchorY);
  sprite.scale.set(height / sprite.texture.height);
  return sprite;
}

export function scenerySprite(stage, name, height) {
  const night = glyphSprite(name, height);
  if (!hasDayLook(name)) return night;
  const day = glyphSprite(dayName(name), height);
  stage.onDaylight(day, (daylight) => {
    day.alpha = daylight;
    night.visible = daylight < 1;
  });
  const both = new Container();
  both.addChild(night, day);
  return both;
}

export function castShadow(stage, x, y, width) {
  const shadow = glyphSprite('shadow', 1, { anchorY: 0.5, tint: 0x000000, alpha: 0.5 });
  shadow.setSize(width * 1.5, width * 0.62);
  shadow.position.set(x, y);
  stage.shadows.addChild(shadow);
  return shadow;
}

export function addLight(stage, x, y, radius, tint, strength = 1) {
  const light = glyphSprite('glow', radius * 2, { anchorY: 0.5, tint, alpha: strength });
  light.blendMode = 'add';
  light.position.set(x, y);
  stage.lights.addChild(light);
  return light;
}

function unitFor({ width, height }) {
  return Math.max(SMALLEST_UNIT, Math.min(height / VISIBLE_HEIGHT, width / LEAST_VISIBLE_WIDTH));
}

function clampView(value, half, from, to) {
  return to - from <= half * 2 ? (from + to) / 2 : Math.min(to - half, Math.max(from + half, value));
}
