import { ENEMY_HP, FACTION, ORDER, STATUS, STRATEGY } from './constants.js';
import { GLYPH } from './glyphs.js';
import { livingActor } from './combat.js';
import { blocked } from './terrain.js';

export const ENEMY_CAP = 6;
export const SPAWN_EVERY = 2.2;

const SPAWN_KINDS = Object.freeze([
  { glyphId: GLYPH.ENEMY_GRUNT, heldGlyphId: GLYPH.SPEAR },
  { glyphId: GLYPH.ENEMY_BRUTE, heldGlyphId: GLYPH.BOMB },
  { glyphId: GLYPH.ENEMY_SPITTER, heldGlyphId: GLYPH.BEAM },
]);

export function applySpawn(world, dt) {
  world.spawnAge = (world.spawnAge ?? 0) + (dt ?? 0);
  world.spawnSerial ??= 0;
  if (livingEnemies(world) >= ENEMY_CAP) return world;
  if (world.spawnAge < SPAWN_EVERY) return world;
  world.spawnAge = 0;
  world.entities.push(makeEnemy(world));
  world.spawnSerial += 1;
  return world;
}

export function livingEnemies(world) {
  return (world.entities ?? []).filter((entity) => (
    livingActor(entity) && entity.faction === FACTION.ENEMY
  )).length;
}

function makeEnemy(world) {
  const kind = SPAWN_KINDS[world.spawnSerial % SPAWN_KINDS.length];
  const spot = spawnSpot(world);
  return {
    id: `spawn${world.spawnSerial}`,
    glyphId: kind.glyphId,
    x: spot.x,
    y: spot.y,
    facing: 0,
    stride: Math.PI,
    faction: FACTION.ENEMY,
    hp: ENEMY_HP,
    status: STATUS.NONE,
    heldGlyphId: kind.heldGlyphId,
    order: ORDER.FOLLOW,
    orderX: spot.x,
    orderY: spot.y,
    orderTargetId: null,
    strategy: STRATEGY.STEADY,
    slot: 0,
    phase: 0,
    homeX: spot.x,
    homeY: spot.y,
  };
}

function spawnSpot(world) {
  const serial = world.spawnSerial ?? 0;
  const hero = (world.entities ?? []).find((entity) => entity.id === world.heroId);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const spot = edgeSpot(world, serial + attempt);
    if (blocked(world, spot.x, spot.y, 0.4)) continue;
    if (hero && Math.hypot(spot.x - hero.x, spot.y - hero.y) < 6) continue;
    return spot;
  }
  return { x: world.width - 1.3, y: 1.3 };
}

function edgeSpot(world, serial) {
  const edge = serial % 4;
  const span = (edge < 2 ? world.height : world.width) - 2.8;
  const along = 1.4 + ((serial * 0.37) % 1) * span;
  if (edge === 0) return { x: 1.3, y: along };
  if (edge === 1) return { x: world.width - 1.3, y: along };
  if (edge === 2) return { x: along, y: 1.3 };
  return { x: along, y: world.height - 1.3 };
}
