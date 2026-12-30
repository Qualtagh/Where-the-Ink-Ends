import { cellCentre, CELL } from '../../shared/grid.js';
import { hash } from '../../shared/noise.js';
import { TERRAIN, terrainAt } from '../../shared/map.js';
import { mixHex } from '../art/colour.js';
import { toneOf } from './ground.js';
import { glyphSprite } from './stage.js';

const FADE_SECONDS = 0.7;
const OVERLAP = 2.3;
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
    if (terrainAt(spot.x, spot.y) !== TERRAIN.BLANK) cover(spot, 1);
  }
  return {
    spread(cells) {
      for (const spot of cells) {
        fading.push(cover(spot, 0));
        if (hash(spot.x, spot.y) > LETTERS_FROM) effects.dissolve(spot.x, spot.y, 0);
      }
    },
    update(dt) {
      for (const patch of fading) patch.alpha = Math.min(1, patch.alpha + dt / FADE_SECONDS);
      fading = fading.filter(({ alpha }) => alpha < 1);
    },
  };
}
