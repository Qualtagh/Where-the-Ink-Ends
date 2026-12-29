import assert from 'node:assert/strict';
import test from 'node:test';
import { groundRegions, regionContains } from '../src/shared/ground.js';

const WIDTH = 16;
const HEIGHT = 12;
const SEEDS = [
  { id: 'a', x: 3.2, y: 3.4, tone: 0.1 },
  { id: 'b', x: 11.5, y: 2.8, tone: 0.45 },
  { id: 'c', x: 7.4, y: 8.6, tone: 0.8 },
  { id: 'd', x: 13.1, y: 9.2, tone: 0.62 },
];

test('ground regions cover sample points of the field', () => {
  const regions = groundRegions(SEEDS, WIDTH, HEIGHT);
  const samples = [
    { x: 0.4, y: 0.4 },
    { x: 8, y: 6 },
    { x: 15.5, y: 11.4 },
    { x: 2.1, y: 10.2 },
    { x: 14.2, y: 1.1 },
  ];
  for (const sample of samples) {
    assert.equal(regions.some((region) => regionContains(region, sample)), true);
  }
});

test('a ground seed lies inside its own region', () => {
  const regions = groundRegions(SEEDS, WIDTH, HEIGHT);
  assert.equal(regionContains(regions[0], SEEDS[0]), true);
});

test('ground region outlines are not ellipses', () => {
  const regions = groundRegions(SEEDS, WIDTH, HEIGHT);
  for (const region of regions) {
    assert.equal(outlineFitsEllipse(region.points), false);
  }
});

function outlineFitsEllipse(points) {
  if (points.length < 5) return false;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rx = (maxX - minX) / 2;
  const ry = (maxY - minY) / 2;
  if (rx < 1e-6 || ry < 1e-6) return false;
  return points.every((point) => {
    const nx = (point.x - cx) / rx;
    const ny = (point.y - cy) / ry;
    return Math.abs(nx * nx + ny * ny - 1) < 0.12;
  });
}
