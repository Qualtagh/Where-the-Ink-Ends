import { Application } from 'pixi.js';
import { createWorld, step } from '../shared/simulation.js';
import { loadFonts } from './art/bake.js';
import { INK } from './art/colour.js';
import { createControls } from './controls.js';
import { createCreator } from './creator.js';
import { createStage } from './draw/stage.js';
import { createView } from './draw/view.js';
import { dressPage } from './frame.js';
import { createGallery } from './gallery.js';
import { createMenu } from './menu.js';
import { createMomentKeeper } from './moment-keeper.js';
import { createMoments } from './moments.js';
import { createPanel } from './panel.js';
import { takePicture } from './picture-taker.js';
import { createTooltip } from './tooltip.js';
import { keepSaving, leaveWorld, openWorld, returnToWorld, storeWorld } from './world-store.js';

const LONGEST_FRAME = 0.05;
const SHARPEST = 2;

await loadFonts();
dressPage();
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
const moments = createMoments(localStorage);
// Made before the world, so that a world that cannot be opened or played can still be left behind.
const gallery = createGallery(tooltip, moments, (text) => {
  returnToWorld(localStorage, text);
  location.reload();
});
const menu = createMenu(tooltip, gallery, () => {
  leaveWorld(localStorage);
  location.reload();
});
const world = openWorld(localStorage) ?? await beginWorld();
const stage = createStage(app);
const view = createView(stage, world);
const controls = createControls(canvas, stage, world, localStorage);
const panel = createPanel(world, controls, tooltip, menu);
stage.follow(world.hero, 0);
const keeper = createMomentKeeper(world, moments, () => takePicture(app, stage.toScreen(world.hero)));
gallery.keepWith(keeper);

app.ticker.add((ticker) => {
  const seconds = Math.min(LONGEST_FRAME, ticker.deltaMS / 1000);
  if (gallery.isOpen()) {
    // Time stands still, but the screen may be turned.
    stage.follow(world.hero, seconds);
    stage.drawLight(world.night, 0);
    tooltip.update(false);
    return;
  }
  step(world, seconds, controls.read());
  view.update(seconds, controls.pointed(), controls.revealing(), controls.planned());
  stage.follow(world.hero, seconds);
  stage.drawLight(world.night, seconds);
  panel.update(seconds);
  keeper.update(seconds);
});
keepSaving(world, localStorage);

async function beginWorld() {
  const explain = () => tooltip.update(false);
  app.ticker.add(explain);
  const { name, look } = await createCreator(tooltip);
  app.ticker.remove(explain);
  const begun = createWorld();
  Object.assign(begun.hero, { name, look });
  // Saved at once, so that the choice holds from the first moment.
  storeWorld(begun, localStorage);
  return begun;
}
