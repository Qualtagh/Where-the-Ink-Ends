import { Application } from 'pixi.js';
import { SLOW_PACE, step } from '../shared/simulation.js';
import { loadFonts } from './art/bake.js';
import { INK } from './art/colour.js';
import { createControls } from './controls.js';
import { createStage } from './draw/stage.js';
import { createView } from './draw/view.js';
import { createMenu } from './menu.js';
import { createPanel } from './panel.js';
import { createTooltip } from './tooltip.js';
import { keepSaving, leaveWorld, openWorld } from './world-store.js';

const LONGEST_FRAME = 0.05;
const SHARPEST = 2;

await loadFonts();
const canvas = document.querySelector('#view');
const app = new Application();
await app.init({
  canvas,
  resizeTo: window,
  background: INK,
  preference: 'webgl',
  resolution: Math.min(SHARPEST, window.devicePixelRatio),
  autoDensity: true,
});

const tooltip = createTooltip();
// Made before the world, so that a world that cannot be opened or played can still be left behind.
const menu = createMenu(tooltip, () => {
  leaveWorld(localStorage);
  location.reload();
});
const world = openWorld(localStorage);
const stage = createStage(app);
const view = createView(stage, world);
const controls = createControls(canvas, stage, world, localStorage);
const panel = createPanel(world, controls, tooltip, menu);
stage.follow(world.hero, 0);

app.ticker.add((ticker) => {
  const seconds = Math.min(LONGEST_FRAME, ticker.deltaMS / 1000);
  step(world, seconds, controls.read());
  view.update(seconds * (world.slowLeft > 0 ? SLOW_PACE : 1), controls.pointed(), controls.revealing(), controls.planned());
  stage.follow(world.hero, seconds);
  stage.drawLight(world.night, seconds);
  panel.update();
});
keepSaving(world, localStorage);
