import assert from 'node:assert/strict';
import test from 'node:test';
import { GLYPH, glyphById } from '../src/shared/glyphs.js';
import { brickDrawnSize, createLevel } from '../src/shared/level.js';
import { blocked } from '../src/shared/terrain.js';

test('packed wall bricks sit closer than one drawn brick', () => {
  const bricks = createLevel().entities.filter((entity) => entity.glyphId === GLYPH.BRICK);
  const drawn = brickDrawnSize();
  assert.ok(bricks.length >= 2);
  for (const brick of bricks) {
    const nearest = nearestOther(brick, bricks);
    assert.ok(nearest < drawn);
  }
});

test('door sits in the building opening on the wall line', () => {
  const level = createLevel();
  const door = level.entities.find((entity) => entity.id === 'door');
  const bricks = level.entities.filter((entity) => entity.glyphId === GLYPH.BRICK);
  const wall = bricks.filter((brick) => Math.abs(brick.x - door.x) < 1e-6);
  assert.ok(wall.length >= 2);
  assert.equal(wall.some((brick) => Math.hypot(brick.x - door.x, brick.y - door.y) < 0.2), false);
  assert.ok(wall.some((brick) => brick.y < door.y));
  assert.ok(wall.some((brick) => brick.y > door.y));
  const nearest = Math.min(...wall.map((brick) => Math.abs(brick.y - door.y)));
  assert.ok(nearest > glyphById(GLYPH.DOOR).size * 0.5);
});

test('lock sits on the door', () => {
  const level = createLevel();
  const door = level.entities.find((entity) => entity.id === 'door');
  const lock = level.entities.find((entity) => entity.id === 'lock');
  assert.ok(Math.hypot(lock.x - door.x, lock.y - door.y) < 0.05);
});

test('key stays on the near side and extract sits beyond the door', () => {
  const level = createLevel();
  const hero = level.entities.find((entity) => entity.id === 'hero');
  const key = level.entities.find((entity) => entity.id === 'key');
  const door = level.entities.find((entity) => entity.id === 'door');
  const extract = level.entities.find((entity) => entity.id === 'extract');
  assert.ok(distance(hero, key) < distance(hero, door));
  assert.ok(distance(hero, extract) > distance(hero, door));
});

test('quest markers and the building stay inside the field', () => {
  const level = createLevel();
  const ids = ['hero', 'key', 'door', 'lock', 'extract'];
  for (const id of ids) {
    const entity = level.entities.find((entry) => entry.id === id);
    assert.equal(insideField(entity, level), true);
  }
  const bricks = level.entities.filter((entity) => entity.glyphId === GLYPH.BRICK);
  assert.ok(bricks.length >= 2);
  assert.equal(bricks.every((brick) => insideField(brick, level)), true);
});

test('scattered terrain stays inside the field', () => {
  const level = createLevel();
  assert.ok(level.terrain.length >= 1);
  assert.equal(level.terrain.every((mark) => insideField(mark, level)), true);
});

test('foliage marks are not all the same rotation', () => {
  const foliage = createLevel().terrain.filter((mark) => glyphById(mark.glyphId)?.foliage);
  assert.ok(foliage.length >= 2);
  assert.equal(foliage.every((mark) => mark.rotation === foliage[0].rotation), false);
});

test('trees stay nearly upright', () => {
  const trees = createLevel().terrain.filter((mark) => glyphById(mark.glyphId)?.tree);
  assert.ok(trees.length >= 1);
  for (const tree of trees) {
    assert.ok(Math.abs(tree.rotation) <= Math.PI / 8);
  }
});

test('small plants and fungi stay mostly upright', () => {
  const plants = createLevel().terrain.filter((mark) => {
    const glyph = glyphById(mark.glyphId);
    return glyph?.foliage && !glyph.tree;
  });
  assert.ok(plants.length >= 1);
  for (const plant of plants) {
    assert.ok(Math.abs(plant.rotation) <= Math.PI / 6);
  }
});

test('mushrooms do not lie on the ground', () => {
  const mushrooms = createLevel().terrain.filter((mark) => mark.glyphId === GLYPH.MUSHROOM);
  assert.ok(mushrooms.length >= 1);
  for (const mushroom of mushrooms) {
    const tilt = Math.abs(mushroom.rotation);
    assert.ok(tilt <= Math.PI / 6);
    assert.ok(Math.abs(tilt - Math.PI / 2) > Math.PI / 6);
    assert.ok(Math.abs(tilt - Math.PI) > Math.PI / 6);
  }
});

test('some plants tilt more than any tree', () => {
  const marks = createLevel().terrain;
  const trees = marks.filter((mark) => glyphById(mark.glyphId)?.tree);
  const plants = marks.filter((mark) => {
    const glyph = glyphById(mark.glyphId);
    return glyph?.foliage && !glyph.tree;
  });
  assert.ok(trees.length >= 1);
  assert.ok(plants.length >= 1);
  const maxTreeTilt = Math.max(...trees.map((mark) => Math.abs(mark.rotation)));
  const maxPlantTilt = Math.max(...plants.map((mark) => Math.abs(mark.rotation)));
  assert.ok(maxPlantTilt > maxTreeTilt);
});

test('foliage marks are not all the same size', () => {
  const foliage = createLevel().terrain.filter((mark) => glyphById(mark.glyphId)?.foliage);
  assert.ok(foliage.length >= 2);
  assert.equal(foliage.every((mark) => mark.size === foliage[0].size), false);
});

test('trees of one kind can finish at different max sizes', () => {
  const trees = createLevel().terrain.filter((mark) => mark.glyphId === GLYPH.TREE);
  assert.ok(trees.length >= 2);
  assert.equal(trees.every((mark) => mark.maxSize === trees[0].maxSize), false);
});

test('each plant stays within its max size', () => {
  const foliage = createLevel().terrain.filter((mark) => glyphById(mark.glyphId)?.foliage);
  assert.ok(foliage.length >= 1);
  for (const mark of foliage) {
    assert.ok(Number.isFinite(mark.maxSize));
    assert.ok(drawnSize(mark) <= mark.maxSize + 1e-9);
  }
});

test('the same seed rebuilds the same map', () => {
  const first = createLevel();
  const second = createLevel();
  assert.equal(first.terrain.length, second.terrain.length);
  for (let i = 0; i < first.terrain.length; i += 1) {
    assert.deepEqual(pickMark(first.terrain[i]), pickMark(second.terrain[i]));
  }
  assert.equal(first.ground.length, second.ground.length);
  for (let i = 0; i < first.ground.length; i += 1) {
    assert.deepEqual(first.ground[i], second.ground[i]);
  }
});

test('the field includes at least one tree', () => {
  const trees = createLevel().terrain.filter((mark) => glyphById(mark.glyphId)?.tree);
  assert.ok(trees.length >= 1);
});

test('the field includes bushes', () => {
  const bushes = createLevel().terrain.filter((mark) => glyphById(mark.glyphId)?.bush);
  assert.ok(bushes.length >= 1);
});

test('a bush does not block the ground', () => {
  const level = createLevel();
  const solids = level.terrain.filter((mark) => glyphById(mark.glyphId)?.solid);
  const bush = level.terrain.find((mark) => {
    if (!glyphById(mark.glyphId)?.bush) return false;
    return solids.every((tree) => Math.hypot(tree.x - mark.x, tree.y - mark.y) > 4);
  });
  assert.ok(bush);
  const world = { entities: [], terrain: level.terrain };
  assert.equal(blocked(world, bush.x, bush.y, 0.3), false);
});

test('the field uses several plant types', () => {
  const plants = createLevel().terrain.filter((mark) => {
    const glyph = glyphById(mark.glyphId);
    return glyph?.foliage && !glyph.tree;
  });
  const types = new Set(plants.map((mark) => mark.glyphId));
  assert.ok(types.size >= 4);
});

test('plants stay smaller than the hero', () => {
  const level = createLevel();
  const hero = level.entities.find((entity) => entity.id === 'hero');
  const heroSize = glyphById(hero.glyphId).size;
  const plants = level.terrain.filter((mark) => {
    const glyph = glyphById(mark.glyphId);
    return glyph?.foliage && !glyph.tree;
  });
  assert.ok(plants.length >= 1);
  for (const mark of plants) {
    assert.ok(drawnSize(mark) < heroSize);
  }
});

test('some trees grow larger than the hero', () => {
  const level = createLevel();
  const hero = level.entities.find((entity) => entity.id === 'hero');
  const heroSize = glyphById(hero.glyphId).size;
  const trees = level.terrain.filter((mark) => glyphById(mark.glyphId)?.tree);
  assert.ok(trees.some((mark) => drawnSize(mark) > heroSize));
});

test('the field includes solid obstacle trees', () => {
  const trees = createLevel().terrain.filter((mark) => {
    const glyph = glyphById(mark.glyphId);
    return glyph?.tree && glyph.solid;
  });
  assert.ok(trees.length >= 1);
});

test('a large tree blocks the ground at its trunk', () => {
  const level = createLevel();
  const tree = level.terrain.find((mark) => glyphById(mark.glyphId)?.solid);
  assert.ok(tree);
  const world = { entities: [], terrain: level.terrain };
  assert.equal(blocked(world, tree.x, tree.y, 0.3), true);
});

test('a small plant does not block the ground', () => {
  const level = createLevel();
  const solids = level.terrain.filter((mark) => glyphById(mark.glyphId)?.solid);
  const plant = level.terrain.find((mark) => {
    const glyph = glyphById(mark.glyphId);
    if (!glyph?.foliage || glyph.tree) return false;
    return solids.every((tree) => Math.hypot(tree.x - mark.x, tree.y - mark.y) > 4);
  });
  assert.ok(plant);
  const world = { entities: [], terrain: level.terrain };
  assert.equal(blocked(world, plant.x, plant.y, 0.3), false);
});

test('starting actors stand clear of solid trees', () => {
  const level = createLevel();
  const world = { entities: level.entities, terrain: level.terrain };
  const actors = level.entities.filter((entity) => (
    entity.id === 'hero'
    || entity.id === 'allyScout'
    || entity.id === 'allyGuard'
    || entity.id === 'enemyGrunt'
    || entity.id === 'enemyBrute'
    || entity.id === 'enemySpitter'
  ));
  assert.equal(actors.length, 6);
  for (const actor of actors) {
    assert.equal(blocked(world, actor.x, actor.y, 0.3), false);
  }
});

test('plants and trees grow denser in some regions than others', () => {
  const level = createLevel();
  const growth = level.terrain.filter((mark) => glyphById(mark.glyphId)?.foliage);
  const cell = 16;
  const counts = [];
  for (let y = cell / 2; y < level.height; y += cell) {
    for (let x = cell / 2; x < level.width; x += cell) {
      counts.push(growth.filter((mark) => (
        Math.hypot(mark.x - x, mark.y - y) < cell * 0.7
      )).length);
    }
  }
  const densest = Math.max(...counts);
  const sparsest = Math.min(...counts);
  const quietCells = counts.filter((count) => count <= densest * 0.2).length;
  assert.ok(densest >= sparsest * 4);
  assert.ok(quietCells >= 3);
});

test('ground patches are not all the same tone', () => {
  const ground = createLevel().ground ?? [];
  assert.ok(ground.length >= 2);
  assert.equal(ground.every((patch) => patch.tone === ground[0].tone), false);
});

function drawnSize(mark) {
  return Number.isFinite(mark.size) ? mark.size : glyphById(mark.glyphId).size;
}

function pickMark(mark) {
  return {
    id: mark.id,
    glyphId: mark.glyphId,
    x: mark.x,
    y: mark.y,
    size: mark.size,
    maxSize: mark.maxSize,
    rotation: mark.rotation,
  };
}

function nearestOther(brick, bricks) {
  let nearest = Infinity;
  for (const other of bricks) {
    if (other === brick) continue;
    nearest = Math.min(nearest, Math.hypot(other.x - brick.x, other.y - brick.y));
  }
  return nearest;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function insideField(point, level) {
  return point.x >= 0 && point.x <= level.width && point.y >= 0 && point.y <= level.height;
}
