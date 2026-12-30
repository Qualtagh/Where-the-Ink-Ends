import { createGrid, fillCells } from '../src/shared/grid.js';
import { FOE_PAUSE, FOES } from '../src/shared/kinds.js';

export function openMap({ width = 40, height = 20, walls = [], nests = [], turrets = [] } = {}) {
  const grid = createGrid(width, height);
  for (const [left, top, right, bottom] of walls) fillCells(grid, grid.solid, left, top, right, bottom);
  return { width, height, grid, walls: [], props: [], nests, turrets, camp: { x: 5, y: 10 } };
}

export function addFoe(world, kind, x, y, changes = {}) {
  const foe = {
    ...FOES[kind], kind, x, y, id: world.nextId, nest: { x, y, health: 1, left: 0 }, maxHealth: FOES[kind].health, pause: FOE_PAUSE,
    attack: 'bite', vx: 0, vy: 0, aim: 0, cooldown: 0, swing: 0, hurt: 0, ...changes,
  };
  world.nextId += 1;
  world.foes.push(foe);
  return foe;
}
