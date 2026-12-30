import assert from 'node:assert/strict';
import test from 'node:test';
import { GRADE, gradeColour } from '../src/client/art/colour.js';
import { enclosedArea, gapsBelow, inkBounds, largestPiece } from '../src/client/art/silhouette.js';

const spread = (rgb) => Math.max(...rgb) - Math.min(...rgb);

function alphaMap(rows) {
  return {
    alpha: Uint8Array.from(rows.join(''), (mark) => (mark === '#' ? 255 : 0)),
    width: rows[0].length,
    height: rows.length,
  };
}

test('muted grading takes the glare out of a bright yellow', () => {
  const yellow = [255, 204, 34];
  assert.ok(spread(gradeColour(yellow, GRADE.MUTED)) < spread(yellow) * 0.6);
});

test('muted grading keeps darker greys darker', () => {
  const lights = [0, 60, 120, 180, 255].map((grey) => gradeColour([grey, grey, grey], GRADE.MUTED)[1]);
  assert.deepEqual(lights, lights.toSorted((a, b) => a - b));
});

test('vivid grading stays more colourful than muted grading', () => {
  const flame = [255, 110, 20];
  assert.ok(spread(gradeColour(flame, GRADE.VIVID)) > spread(gradeColour(flame, GRADE.MUTED)));
});

test('a closed outline is filled and its surroundings are not', () => {
  const { alpha, width, height } = alphaMap(['.....', '.###.', '.#.#.', '.###.', '.....']);
  const inside = enclosedArea(alpha, width, height);
  assert.equal(inside[2 * width + 2], 1);
  assert.equal(inside[0], 0);
});

test('an outline with a gap is not filled', () => {
  const { alpha, width, height } = alphaMap(['.....', '.#.#.', '.#.#.', '.###.', '.....']);
  assert.equal(enclosedArea(alpha, width, height)[2 * width + 2], 0);
});

test('loose specks are not part of the largest piece', () => {
  const { alpha, width, height } = alphaMap(['#....', '...##', '...##', '.....']);
  const body = largestPiece(alpha, width, height);
  assert.equal(body[0], 0);
  assert.equal(body.reduce((sum, value) => sum + value), 4);
});

test('ink bounds hug the drawn pixels', () => {
  const { alpha, width, height } = alphaMap(['......', '..##..', '..#...', '......']);
  assert.deepEqual(inkBounds(alpha, width, height), { left: 2, top: 1, width: 2, height: 2 });
});

test('an empty drawing has no ink bounds', () => {
  assert.equal(inkBounds(new Uint8Array(9), 3, 3), null);
});

test('a notch in a lower edge is found and the ends of the edge are left alone', () => {
  const { alpha, width, height } = alphaMap(['#####', '#####', '##.##', '.....']);
  const gaps = gapsBelow(alpha, width, height).map(({ x, from, to }) => ({ x, from, to }));
  assert.deepEqual(gaps, [{ x: 2, from: 2, to: 2 }]);
});
