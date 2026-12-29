import { createLevel } from './level.js';

export function createWorld() {
  const level = createLevel();
  return {
    width: level.width,
    height: level.height,
    terrain: level.terrain,
    ground: level.ground,
    entities: level.entities,
    selectedId: level.heroId,
    heroId: level.heroId,
    kills: 0,
    quest: level.quest,
    aim: 0,
    spawnAge: 0,
    spawnSerial: 0,
    projectiles: [],
    strokes: [],
  };
}

export function copyWorld(world) {
  return {
    width: world.width,
    height: world.height,
    terrain: world.terrain.map((mark) => ({ ...mark })),
    ground: (world.ground ?? []).map((patch) => ({ ...patch })),
    entities: world.entities.map((entity) => ({ ...entity })),
    selectedId: world.selectedId,
    heroId: world.heroId,
    kills: world.kills,
    quest: world.quest,
    aim: world.aim,
    spawnAge: world.spawnAge ?? 0,
    spawnSerial: world.spawnSerial ?? 0,
    projectiles: world.projectiles.map((shot) => ({ ...shot })),
    strokes: world.strokes.map((stroke) => ({ ...stroke })),
  };
}

export function entityById(world, id) {
  return world.entities.find((entity) => entity.id === id);
}
