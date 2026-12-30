const SOLID_ALPHA = 110;

export function enclosedArea(alpha, width, height) {
  const outside = new Uint8Array(width * height);
  const queue = [];
  const visit = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const at = y * width + x;
    if (outside[at] || alpha[at] >= SOLID_ALPHA) return;
    outside[at] = 1;
    queue.push(at);
  };
  for (let x = 0; x < width; x += 1) {
    visit(x, 0);
    visit(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    visit(0, y);
    visit(width - 1, y);
  }
  while (queue.length > 0) {
    const at = queue.pop();
    const x = at % width;
    const y = (at - x) / width;
    visit(x - 1, y);
    visit(x + 1, y);
    visit(x, y - 1);
    visit(x, y + 1);
  }
  return outside.map((value) => 1 - value);
}

export function largestPiece(alpha, width, height) {
  const piece = new Int32Array(alpha.length);
  let largest = 0;
  let largestSize = 0;
  for (let start = 0, name = 1; start < alpha.length; start += 1) {
    if (alpha[start] < SOLID_ALPHA || piece[start] !== 0) continue;
    const queue = [start];
    piece[start] = name;
    let size = 0;
    while (queue.length > 0) {
      const at = queue.pop();
      const x = at % width;
      size += 1;
      for (const next of [x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
        if (next < 0 || next >= alpha.length || alpha[next] < SOLID_ALPHA || piece[next] !== 0) continue;
        piece[next] = name;
        queue.push(next);
      }
    }
    if (size > largestSize) {
      largest = name;
      largestSize = size;
    }
    name += 1;
  }
  return Uint8Array.from(piece, (name) => (name === largest && largest > 0 ? 1 : 0));
}

export function gapsBelow(alpha, width, height) {
  const lowest = [];
  for (let x = 0; x < width; x += 1) {
    let y = height - 1;
    while (y >= 0 && alpha[y * width + x] < SOLID_ALPHA) y -= 1;
    if (y >= 0) lowest.push({ x, y });
  }
  const hull = [];
  for (const point of lowest) {
    while (hull.length > 1 && !bulgesDown(hull.at(-2), hull.at(-1), point)) hull.pop();
    hull.push(point);
  }
  let span = 0;
  return lowest.flatMap(({ x, y }) => {
    while (span < hull.length - 2 && x > hull[span + 1].x) span += 1;
    const [start, end] = [hull[span], hull[span + 1] ?? hull[span]];
    const share = end.x === start.x ? 0 : (x - start.x) / (end.x - start.x);
    const to = Math.floor(start.y + (end.y - start.y) * share);
    return to > y ? [{ x, from: y + 1, to, edgeX: start.x, edgeY: start.y }] : [];
  });
}

function bulgesDown(start, middle, end) {
  return (middle.y - start.y) * (end.x - start.x) > (end.y - start.y) * (middle.x - start.x);
}

export function inkBounds(alpha, width, height, threshold = 12) {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (alpha[y * width + x] < threshold) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return null;
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}
