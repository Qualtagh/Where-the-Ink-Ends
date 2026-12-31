import { cellCentre, CELL, isBlank, isErased } from '../../shared/grid.js';
import { isSettled } from '../../shared/gate.js';
import { hash } from '../../shared/noise.js';
import { terrainAt } from '../../shared/map.js';
import { TIDE_END } from '../../shared/road.js';
import { TERRAIN } from '../../shared/terrain.js';
import { edgeAt } from '../../shared/tide.js';
import { mixHex } from '../art/colour.js';
import { toneOf } from './ground.js';
import { glyphSprite } from './stage.js';

const FADE_SECONDS = 0.7;
const OVERLAP = 2.3;
// Painted ground runs softly over the edge of the road strip, further than an ordinary patch covers.
const SPILL_OVERLAP = 4.4;
const FRINGE = 1.5;
const BEYOND = 8;
const SWAY = Object.freeze({ width: 0.3, rate: 1 });
const SWELL = Object.freeze({ seconds: 3.2, size: 1.7, perSecond: 22 });
const LOOKS = 60;
const VIEW = Object.freeze({ width: 46, height: 26 });
const EDGE_REACH = 0.8;
const LIFTS_LETTER = 0.45;
const tideRows = Array.from({ length: TIDE_END / CELL }, (_, row) => (row + 0.5) * CELL);
const LETTERS_FROM = 0.86;

// Ground is painted once, so what is erased later is covered with bare page.
export function createBlank(stage, world, effects) {
  const { grid } = world.map;
  const page = { night: toneOf(TERRAIN.BLANK, 'night'), day: toneOf(TERRAIN.BLANK, 'day') };
  stage.onDaylight(stage.blank, (daylight) => { stage.blank.tint = mixHex(page.night, page.day, daylight); });
  let fading = [];
  const cover = ({ x, y }, alpha) => {
    const patch = glyphSprite('disc', CELL, { anchorY: 0.5, alpha });
    const size = CELL * (isBesideUnwritten(x, y) ? SPILL_OVERLAP : OVERLAP);
    patch.setSize(size, size);
    patch.position.set(x, y);
    stage.blank.addChild(patch);
    return patch;
  };
  // Nobody sees the lost border again, so its bare page need not be laid out.
  for (let cell = 0; cell < grid.blank.length && !isSettled(world); cell += 1) {
    if (!isErased(grid, cell)) continue;
    const spot = cellCentre(grid, cell);
    if (terrainAt(spot.x, spot.y) !== TERRAIN.BLANK) cover(spot, 1);
  }
  const edge = tideRows.map((y) => {
    const strip = glyphSprite('block', CELL, { anchorX: 0, anchorY: 0.5 });
    const fringe = glyphSprite('disc', CELL, { anchorY: 0.5 });
    fringe.setSize(FRINGE, FRINGE);
    for (const part of [strip, fringe]) stage.blank.addChild(part);
    return { y, strip, fringe };
  });
  let time = 0;
  let swells = [];
  let due = 0;
  // The page seeps in and out all along its edge, and now and then a letter comes loose.
  const seep = (dt) => {
    due = Math.min(SWELL.perSecond, due + dt * SWELL.perSecond);
    for (let look = 0; look < LOOKS && due >= 1; look += 1) {
      const x = stage.x + (Math.random() - 0.5) * VIEW.width;
      const y = stage.y + (Math.random() - 0.5) * VIEW.height;
      const angle = Math.random() * Math.PI * 2;
      if (!isWithin(grid, x, y) || isBlank(grid, x, y)) continue;
      const beyond = { x: x + Math.cos(angle) * EDGE_REACH, y: y + Math.sin(angle) * EDGE_REACH };
      if (!isWithin(grid, beyond.x, beyond.y) || !isBlank(grid, beyond.x, beyond.y)) continue;
      due -= 1;
      const disc = cover({ x: beyond.x, y: beyond.y }, 1);
      swells.push({ disc, age: 0 });
      if (Math.random() < LIFTS_LETTER) effects.driftOff(x, y, angle);
    }
    for (const swell of swells) {
      swell.age += dt;
      const size = Math.max(0.01, Math.sin(Math.min(1, swell.age / SWELL.seconds) * Math.PI) * SWELL.size);
      swell.disc.setSize(size, size);
      if (swell.age >= SWELL.seconds) swell.disc.destroy();
    }
    swells = swells.filter(({ age }) => age < SWELL.seconds);
  };
  const drawTide = (tide) => {
    if (tide === undefined) return;
    for (const { y, strip, fringe } of edge) {
      if (Math.abs(y - stage.y) > VIEW.height) continue;
      const x = edgeAt(tide, y) + (Math.sin(time * SWAY.rate + y * 1.3) + Math.sin(time * SWAY.rate * 2.3 - y * 0.7) * 0.5) * SWAY.width;
      const width = Math.max(0.01, grid.width + BEYOND - x);
      strip.setSize(width, CELL * OVERLAP);
      strip.position.set(x, y);
      fringe.position.set(x, y);
    }
  };
  return {
    spread(cells) {
      for (const spot of cells) {
        fading.push(cover(spot, 0));
        if (hash(spot.x, spot.y) > LETTERS_FROM) effects.dissolve(spot.x, spot.y, 0);
      }
    },
    update(dt, tide) {
      time += dt;
      drawTide(tide);
      seep(dt);
      for (const patch of fading) patch.alpha = Math.min(1, patch.alpha + dt / FADE_SECONDS);
      fading = fading.filter(({ alpha }) => alpha < 1);
    },
  };
}

function isBesideUnwritten(x, y) {
  return [-CELL, CELL].some((step) => terrainAt(x + step, y) === TERRAIN.BLANK);
}

function isWithin({ width, height }, x, y) {
  return x >= 0 && y >= 0 && x < width && y < height;
}
