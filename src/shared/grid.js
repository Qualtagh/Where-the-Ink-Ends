export const CELL = 0.5;

export function createGrid(width, height) {
  const columns = Math.ceil(width / CELL);
  const rows = Math.ceil(height / CELL);
  return { width, height, columns, rows, solid: new Uint8Array(columns * rows), tough: new Uint16Array(columns * rows), bladeproof: new Uint8Array(columns * rows), slow: new Uint8Array(columns * rows), hot: new Uint8Array(columns * rows), blank: new Uint8Array(columns * rows), tide: new Uint16Array(rows).fill(columns) };
}

export function cellAt(grid, x, y) {
  const column = Math.min(grid.columns - 1, Math.max(0, Math.floor(x / CELL)));
  const row = Math.min(grid.rows - 1, Math.max(0, Math.floor(y / CELL)));
  return row * grid.columns + column;
}

export function cellCentre(grid, cell) {
  const column = cell % grid.columns;
  return { x: (column + 0.5) * CELL, y: ((cell - column) / grid.columns + 0.5) * CELL };
}

export function cellsWithin(grid, left, top, right, bottom) {
  const cells = [];
  for (let y = top + CELL / 2; y < bottom; y += CELL) {
    for (let x = left + CELL / 2; x < right; x += CELL) cells.push(cellAt(grid, x, y));
  }
  return cells;
}

export function fillCells(grid, layer, left, top, right, bottom, change = 1) {
  for (const cell of cellsWithin(grid, left, top, right, bottom)) layer[cell] += change;
}

export function fillCircle(grid, layer, x, y, radius, change = 1) {
  for (const cell of new Set(cellsWithin(grid, x - radius, y - radius, x + radius, y + radius))) {
    const centre = cellCentre(grid, cell);
    if (Math.hypot(centre.x - x, centre.y - y) < radius) layer[cell] += change;
  }
}

export function isBlank(grid, x, y) {
  return grid.blank[cellAt(grid, x, y)] !== 0;
}

// What the tide covers is still there. What was erased is gone, whether or not the tide lies over it.
export function isErased({ blank, tide, columns }, cell) {
  const column = cell % columns;
  return blank[cell] > (column >= tide[(cell - column) / columns] ? 1 : 0);
}

export function isHot(grid, x, y) {
  return grid.hot[cellAt(grid, x, y)] !== 0;
}

export function isSolid(grid, x, y) {
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) return true;
  return grid.solid[cellAt(grid, x, y)] !== 0;
}

export function clearLine(grid, fromX, fromY, toX, toY) {
  return lineAvoids(isSolid, grid, fromX, fromY, toX, toY);
}

export function coolLine(grid, fromX, fromY, toX, toY) {
  return lineAvoids(isHot, grid, fromX, fromY, toX, toY);
}

function lineAvoids(isBad, grid, fromX, fromY, toX, toY) {
  const distance = Math.hypot(toX - fromX, toY - fromY);
  const steps = Math.ceil(distance / (CELL / 2));
  for (let step = 1; step <= steps; step += 1) {
    const part = step / steps;
    if (isBad(grid, fromX + (toX - fromX) * part, fromY + (toY - fromY) * part)) return false;
  }
  return true;
}

export function pushOutOfSolids(grid, body, radius) {
  body.x = Math.min(grid.width - radius, Math.max(radius, body.x));
  body.y = Math.min(grid.height - radius, Math.max(radius, body.y));
  const firstColumn = Math.max(0, Math.floor((body.x - radius) / CELL));
  const lastColumn = Math.min(grid.columns - 1, Math.floor((body.x + radius) / CELL));
  const firstRow = Math.max(0, Math.floor((body.y - radius) / CELL));
  const lastRow = Math.min(grid.rows - 1, Math.floor((body.y + radius) / CELL));
  for (let row = firstRow; row <= lastRow; row += 1) {
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      if (grid.solid[row * grid.columns + column] !== 0) pushOutOfCell(body, radius, column * CELL, row * CELL);
    }
  }
}

function pushOutOfCell(body, radius, left, top) {
  const dx = body.x - Math.min(left + CELL, Math.max(left, body.x));
  const dy = body.y - Math.min(top + CELL, Math.max(top, body.y));
  const distance = Math.hypot(dx, dy);
  if (distance >= radius) return;
  if (distance > 0) {
    body.x += (dx / distance) * (radius - distance);
    body.y += (dy / distance) * (radius - distance);
    return;
  }
  const exits = [
    [left - radius - body.x, 0], [left + CELL + radius - body.x, 0],
    [0, top - radius - body.y], [0, top + CELL + radius - body.y],
  ];
  const [exitX, exitY] = exits.reduce((best, exit) => (
    Math.abs(exit[0] + exit[1]) < Math.abs(best[0] + best[1]) ? exit : best
  ));
  body.x += exitX;
  body.y += exitY;
}
