import assert from 'node:assert/strict';
import test from 'node:test';
import { blankBehind, FRONT } from '../src/shared/erasure.js';
import { cellCentre, isBlank, isSolid } from '../src/shared/grid.js';
import { createMap } from '../src/shared/map.js';
import { addProp, removeProp } from '../src/shared/props.js';
import { readSave, writeSave } from '../src/shared/save.js';
import { createWorld } from '../src/shared/simulation.js';
import { BEACON_CLEARS, edgeAt, loseLand, TIDE } from '../src/shared/tide.js';
import { SHORE } from '../src/shared/road.js';
import { run } from './field.js';

function frontier({ tide = 100, x = 30, y = 33, nests } = {}) {
  const map = createMap();
  const world = createWorld({ ...map, nests: nests ?? map.nests, party: [{ kind: 'hero', x, y }] });
  world.tide = tide;
  run(world, 0.02);
  return world;
}

const beaconAt = (world, x, y = 31) => addProp(world, { kind: 'beacon', x, y });

test('the blank creeps in while there are nests to feed it', () => {
  const world = frontier();
  run(world, 5);
  assert.ok(world.tide < 100 && world.tide > 99);
  assert.ok(isSolid(world.map.grid, edgeAt(world.tide, 30) + 1, 30));
});

test('with every nest closed the land comes back by itself', () => {
  const world = frontier({ nests: [] });
  run(world, 5);
  assert.ok(world.tide > 100);
});

test('the blank stops short of whoever stands before it', () => {
  const world = frontier({ x: edgeAt(100, 33) - 2 });
  run(world, 3);
  assert.equal(world.tide, 100);
});

test('closing a nest drives the blank back', () => {
  const world = frontier();
  world.nests[0].health = 0;
  run(world, 12);
  assert.ok(world.tide > 110);
});

test('a beacon wins land back and holds it until it falls', () => {
  const world = frontier({ tide: 80 });
  const beacon = beaconAt(world, 74);
  run(world, 6);
  assert.equal(world.tide.toFixed(1), (74 + BEACON_CLEARS).toFixed(1));
  removeProp(world, beacon, null);
  run(world, 5);
  assert.ok(world.tide < 74 + BEACON_CLEARS);
});

test('what the blank covers comes back as it was', () => {
  const world = frontier();
  const [sentry] = world.foes.filter(({ post, kind }) => post && kind === 'hollow');
  const inRuin = [...world.props.values()].filter(({ x, y }) => x > 74 && x < 80 && y > 36 && y < 50).length;
  const at = () => ({ x: sentry.x, y: sentry.y, health: sentry.health });
  world.tide = TIDE.west;
  run(world, 0.02);
  assert.ok(isBlank(world.map.grid, sentry.x, sentry.y));
  const covered = at();
  run(world, 3);
  assert.deepEqual(at(), covered);
  world.tide = 100;
  run(world, 0.02);
  assert.equal(sentry.blanked, false);
  assert.equal([...world.props.values()].filter(({ x, y }) => x > 74 && x < 80 && y > 36 && y < 50).length, inRuin);
  assert.ok(!isBlank(world.map.grid, sentry.x, sentry.y));
});

function eraseRoad(world) {
  world.front = FRONT.end;
  blankBehind(world.map.grid, FRONT.end);
}

function drawBack(world) {
  world.tide = TIDE.east;
  run(world, 0.02);
  return world.map.grid.blank;
}

const cellsAlongShore = ({ map: { grid } }) => [...grid.blank.keys()].map((cell) => cellCentre(grid, cell)).filter(({ y }) => y > SHORE - 3 && y < SHORE + 6);

test('the blank in the east meets the one in the south and leaves no gap', () => {
  const world = frontier({ tide: TIDE.west });
  run(world, 20);
  const { map: { grid }, tide } = world;
  const gaps = cellsAlongShore(world).filter(({ x, y }) => x > edgeAt(tide, y) + 1 && !(isBlank(grid, x, y) && isSolid(grid, x, y)));
  assert.equal(world.front, FRONT.end);
  assert.deepEqual(gaps, []);
});

test('road erased under the blank in the east stays erased when that gives way, also after reopening', () => {
  const plain = frontier();
  eraseRoad(plain);
  const world = frontier();
  loseLand(world);
  eraseRoad(world);
  const reopened = readSave(writeSave(world));
  const erased = drawBack(plain);
  for (const each of [world, reopened]) assert.ok(drawBack(each).every((layers, cell) => layers === erased[cell]));
});

test('by night raiders come out of the blank to put out a beacon', () => {
  const world = frontier({ tide: 80 });
  const beacon = beaconAt(world, 70, 31);
  run(world, 5);
  world.night = true;
  world.untilRaid = 0;
  run(world, 1);
  assert.ok(world.foes.some(({ raids }) => raids === beacon.id));
  run(world, 40);
  assert.ok(!world.props.has(beacon.id));
  assert.equal(world.isBeaconLost, true);
});

test('the frontier is where it was after reopening', () => {
  const world = frontier({ tide: 88 });
  const reopened = readSave(writeSave(world));
  assert.equal(reopened.tide, world.tide);
  assert.deepEqual([...reopened.map.grid.blank], [...world.map.grid.blank]);
});
