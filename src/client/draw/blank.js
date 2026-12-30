import { cellCentre, CELL } from '../../shared/grid.js';
import { hash } from '../../shared/noise.js';
import { TERRAIN, terrainAt } from '../../shared/map.js';
import { SHORE } from '../../shared/road.js';
import { edgeAt } from '../../shared/tide.js';
import { mixHex } from '../art/colour.js';
import { toneOf } from './ground.js';
import { glyphSprite } from './stage.js';

const FADE_SECONDS = 0.7;
const OVERLAP = 2.3;
const FRINGE = 1.5;
const BEYOND = 8;
const tideRows = Array.from({ length: SHORE / CELL }, (_, row) => (row + 0.5) * CELL);
const LETTERS_FROM = 0.86;

// Ground is painted once, so what is erased later is covered with bare page.
export function createBlank(stage, { map: { grid } }, effects) {
  const page = { night: toneOf(TERRAIN.BLANK, 'night'), day: toneOf(TERRAIN.BLANK, 'day') };
  stage.onDaylight(stage.blank, (daylight) => { stage.blank.tint = mixHex(page.night, page.day, daylight); });
  let fading = [];
  const cover = ({ x, y }, alpha) => {
    const patch = glyphSprite('disc', CELL, { anchorY: 0.5, alpha });
    patch.setSize(CELL * OVERLAP, CELL * OVERLAP);
    patch.position.set(x, y);
    stage.blank.addChild(patch);
    return patch;
  };
  for (let cell = 0; cell < grid.blank.length; cell += 1) {
    if (grid.blank[cell] === 0) continue;
    const spot = cellCentre(grid, cell);
    if (spot.y < SHORE && spot.x > grid.tide[Math.floor(spot.y / CELL)] * CELL) continue;
    if (terrainAt(spot.x, spot.y) !== TERRAIN.BLANK) cover(spot, 1);
  }
  const edge = tideRows.map((y) => {
    const strip = glyphSprite('block', CELL, { anchorX: 0, anchorY: 0.5 });
    const fringe = glyphSprite('disc', CELL, { anchorY: 0.5 });
    fringe.setSize(FRINGE, FRINGE);
    for (const part of [strip, fringe]) stage.blank.addChild(part);
    return { y, strip, fringe };
  });
  let shownTide = null;
  const drawTide = (tide) => {
    if (tide === undefined || tide === shownTide) return;
    shownTide = tide;
    for (const { y, strip, fringe } of edge) {
      const x = edgeAt(tide, y);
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
      drawTide(tide);
      for (const patch of fading) patch.alpha = Math.min(1, patch.alpha + dt / FADE_SECONDS);
      fading = fading.filter(({ alpha }) => alpha < 1);
    },
  };
}
