const BUCKET = 2;
const LONGEST_PUSH = 0.12;

export function createCrowd(width) {
  return { columns: Math.ceil(width / BUCKET) + 1, buckets: new Map() };
}

export function fillCrowd(crowd, bodies) {
  crowd.buckets.clear();
  for (const body of bodies) {
    const key = keyOf(crowd, Math.floor(body.x / BUCKET), Math.floor(body.y / BUCKET));
    const bucket = crowd.buckets.get(key);
    if (bucket) bucket.push(body);
    else crowd.buckets.set(key, [body]);
  }
}

export function forEachNear(crowd, x, y, radius, visit) {
  const lastColumn = Math.floor((x + radius) / BUCKET);
  const lastRow = Math.floor((y + radius) / BUCKET);
  for (let row = Math.floor((y - radius) / BUCKET); row <= lastRow; row += 1) {
    for (let column = Math.floor((x - radius) / BUCKET); column <= lastColumn; column += 1) {
      const bucket = crowd.buckets.get(keyOf(crowd, column, row));
      if (!bucket) continue;
      for (const body of bucket) {
        const distance = Math.hypot(body.x - x, body.y - y);
        if (distance <= radius) visit(body, distance);
      }
    }
  }
}

export function nearestOf(crowd, x, y, radius, accept = () => true) {
  let best = null;
  let bestDistance = Infinity;
  forEachNear(crowd, x, y, radius, (body, distance) => {
    if (distance >= bestDistance || !accept(body)) return;
    best = body;
    bestDistance = distance;
  });
  return best;
}

export function spreadApart(crowd, bodies, gapOf) {
  for (const body of bodies) {
    body.pushX = 0;
    body.pushY = 0;
  }
  for (const body of bodies) {
    forEachNear(crowd, body.x, body.y, BUCKET, (other, distance) => {
      if (other.id <= body.id || other.pushX === undefined) return;
      const gap = gapOf(body) + gapOf(other);
      if (distance >= gap) return;
      const push = (gap - distance) * 0.5;
      const directionX = distance > 0 ? (other.x - body.x) / distance : Math.cos(body.id);
      const directionY = distance > 0 ? (other.y - body.y) / distance : Math.sin(body.id);
      body.pushX -= directionX * push;
      body.pushY -= directionY * push;
      other.pushX += directionX * push;
      other.pushY += directionY * push;
    });
  }
  for (const body of bodies) {
    const length = Math.hypot(body.pushX, body.pushY);
    const scale = length > LONGEST_PUSH ? LONGEST_PUSH / length : 1;
    body.x += body.pushX * scale;
    body.y += body.pushY * scale;
  }
}

function keyOf(crowd, column, row) {
  return row * crowd.columns + column;
}
