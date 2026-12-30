export const MARK = Object.freeze({ TILE: '#', DOOR: 'D', OUTSIDE: ' ' });

export function markAt({ left, top, rows }, x, y) {
  return rows[Math.floor(y) - top]?.[Math.floor(x) - left] ?? MARK.OUTSIDE;
}

export function isInside(plan, x, y) {
  return markAt(plan, x, y) !== MARK.OUTSIDE;
}

export function hasTileWithin(plan, { x, y }, margin) {
  return [-margin, 0, margin].some((down) => [-margin, 0, margin].some((across) => isInside(plan, x + across, y + down)));
}

export function cellsMarked({ left, top, rows }, mark) {
  return rows.flatMap((row, down) => [...row].flatMap((found, across) => (
    found === mark ? [{ column: left + across, row: top + down }] : []
  )));
}

export function tileAt(kind, { column, row }, qualities = {}) {
  return { kind, x: column + 0.5, y: row + 0.5, column, row, ...qualities };
}
