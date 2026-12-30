import { Application } from '/node_modules/pixi.js/dist/pixi.mjs';
import { loadFonts } from '../art/bake.js';
import { INK } from '../art/colour.js';
import { createBattle } from './battle.js';
import { createControls } from './controls.js';
import { createPanel } from './panel.js';
import { buildScenery } from './scenery.js';
import { createStage } from './stage.js';

const LONGEST_STEP = 0.05;

await loadFonts();
const canvas = document.querySelector('#view');
const app = new Application();
await app.init({
  canvas,
  resizeTo: window,
  background: INK,
  preference: 'webgl',
  resolution: window.devicePixelRatio || 1,
  autoDensity: true,
});

const stage = createStage(app);
const scenery = buildScenery(stage);
const battle = createBattle(stage, scenery.turrets);
const controls = createControls(canvas, stage);
const panel = createPanel(battle.party, stage);
stage.follow(battle.hero, 0);

let time = 0;
app.ticker.add((ticker) => {
  const dt = Math.min(LONGEST_STEP, ticker.deltaMS / 1000);
  time += dt;
  battle.update(dt, time, controls.read());
  scenery.animate(time);
  stage.follow(battle.hero, dt);
  stage.drawLight(dt);
  panel.update();
});
