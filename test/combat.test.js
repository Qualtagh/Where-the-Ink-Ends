import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND } from '../src/shared/commands.js';
import { BEAM_LENGTH, FACTION, GROWTH_KILLS, HERO_HP, ORDER, QUEST, STATUS } from '../src/shared/constants.js';
import {
  applyCombat,
  BOMB_THROW_DISTANCE,
  WATER_PUSH,
  WATER_REACH,
  WET_SECONDS,
} from '../src/shared/combat.js';
import { GLYPH } from '../src/shared/glyphs.js';
import { createWorld, entityById } from '../src/shared/world.js';

test('the starting hero has 5 HP', () => {
  const world = createWorld();
  assert.equal(entityById(world, world.heroId).hp, 5);
});

test('an enemy slash reduces hero HP', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, HERO_HP, GLYPH.SLASH),
    actor('foe', GLYPH.ENEMY_GRUNT, 6, 5, FACTION.ENEMY, 3, GLYPH.SLASH),
  ]);
  applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'hero').hp, 4);
});

test('guarding blocks a frontal enemy slash', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, HERO_HP, GLYPH.SLASH),
    actor('foe', GLYPH.ENEMY_GRUNT, 6, 5, FACTION.ENEMY, 3, GLYPH.SLASH),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.DEFEND }]);
  assert.equal(entity(world, 'hero').hp, HERO_HP);
});

test('guarding does not block a slash from behind', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, HERO_HP, GLYPH.SLASH),
    actor('foe', GLYPH.ENEMY_GRUNT, 4, 5, FACTION.ENEMY, 3, GLYPH.SLASH),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.DEFEND }]);
  assert.equal(entity(world, 'hero').hp, 4);
});

test('the hero can fire while guarding', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, HERO_HP, GLYPH.SLASH),
    actor('foe', GLYPH.ENEMY_GRUNT, 6, 5, FACTION.ENEMY, 3, GLYPH.SLASH),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.DEFEND }, { type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').hp, 2);
  assert.equal(entity(world, 'hero').hp, HERO_HP);
});

test('a second hit in the same instant does not drain another HP', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, HERO_HP, GLYPH.SLASH),
    actor('foeA', GLYPH.ENEMY_GRUNT, 6, 5, FACTION.ENEMY, 3, GLYPH.SLASH),
    actor('foeB', GLYPH.ENEMY_GRUNT, 4, 5, FACTION.ENEMY, 3, GLYPH.SLASH),
  ]);
  applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'hero').hp, 4);
});

test('enough hits kill the hero', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, HERO_HP, GLYPH.SLASH),
    actor('foe', GLYPH.ENEMY_GRUNT, 6, 5, FACTION.ENEMY, 20, GLYPH.SLASH),
  ]);
  for (let i = 0; i < 12; i += 1) {
    applyCombat(world, 0.8, []);
  }
  assert.equal(entity(world, 'hero').hp, 0);
});

test('a beam hits a distant fixture target', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.BEAM),
    actor('foe', GLYPH.ENEMY_GRUNT, 19, 9, FACTION.ENEMY, 3, null),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').hp, 2);
});

test('a pulse hits a nearby target', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.PULSE),
    actor('foe', GLYPH.ENEMY_GRUNT, 6, 9, FACTION.ENEMY, 3, null),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').hp, 2);
});

test('a pulse flies forward after it is fired', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.PULSE),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  const pulse = world.strokes.find((entry) => entry.glyphId === GLYPH.PULSE);
  const startX = pulse.x;
  applyCombat(world, 1 / 60, []);
  const moved = world.strokes.find((entry) => entry.glyphId === GLYPH.PULSE);
  assert.ok(moved.x > startX);
});

test('a pulse reaches a distant target after flying', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.PULSE),
    actor('foe', GLYPH.ENEMY_GRUNT, 12, 9, FACTION.ENEMY, 3, null),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').hp, 3);
  for (let i = 0; i < 30; i += 1) applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'foe').hp, 2);
});

test('holding fire launches a later pulse behind the first', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.PULSE),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  for (let i = 0; i < 12; i += 1) applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  const pulses = world.strokes.filter((entry) => entry.glyphId === GLYPH.PULSE);
  assert.ok(pulses.length >= 2);
  const xs = pulses.map((entry) => entry.x).sort((a, b) => a - b);
  assert.ok(xs[xs.length - 1] - xs[0] > 1);
});

test('a pulse stops at a solid tree', () => {
  const tree = { id: 'tree', glyphId: GLYPH.TREE_LARGE, x: 10, y: 9, size: 2.05 };
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.PULSE),
    actor('foe', GLYPH.ENEMY_GRUNT, 16, 9, FACTION.ENEMY, 3, null),
  ]);
  world.terrain = [tree];
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  for (let i = 0; i < 40; i += 1) applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'foe').hp, 3);
  assert.equal(world.strokes.filter((entry) => entry.glyphId === GLYPH.PULSE).length, 0);
});

test('a beam stops at a solid tree', () => {
  const tree = { id: 'tree', glyphId: GLYPH.TREE_LARGE, x: 10, y: 9, size: 2.05 };
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.BEAM),
    actor('foe', GLYPH.ENEMY_GRUNT, 16, 9, FACTION.ENEMY, 3, null),
  ]);
  world.terrain = [tree];
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  const stroke = world.strokes.find((entry) => entry.glyphId === GLYPH.BEAM);
  assert.equal(entity(world, 'foe').hp, 3);
  assert.ok(stroke.glyphs.every((glyph) => glyph.x < tree.x));
});

test('a beam ends at a nearby aim point', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.BEAM),
  ]);
  world.aimX = 9;
  world.aimY = 9;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  const stroke = world.strokes.find((entry) => entry.glyphId === GLYPH.BEAM);
  assert.equal(stroke.length, 4);
  assert.ok(stroke.glyphs.every((glyph) => glyph.x <= 9 + 1e-9));
});

test('a beam keeps max range when the aim point is farther', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.BEAM),
  ]);
  world.aimX = 5 + BEAM_LENGTH + 4;
  world.aimY = 9;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  const stroke = world.strokes.find((entry) => entry.glyphId === GLYPH.BEAM);
  assert.equal(stroke.length, BEAM_LENGTH);
});

test('a beam does not hit a foe beyond a nearby aim point', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.BEAM),
    actor('foe', GLYPH.ENEMY_GRUNT, 12, 9, FACTION.ENEMY, 3, null),
  ]);
  world.aimX = 8;
  world.aimY = 9;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').hp, 3);
});

test('a pulse does not reach a foe beyond a nearby aim point', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.PULSE),
    actor('foe', GLYPH.ENEMY_GRUNT, 12, 9, FACTION.ENEMY, 3, null),
  ]);
  world.aimX = 8;
  world.aimY = 9;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  for (let i = 0; i < 30; i += 1) applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'foe').hp, 3);
});

test('a beam aimed past an enemy still hits if the segment intersects', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.BEAM),
    actor('foe', GLYPH.ENEMY_GRUNT, 12, 9.5, FACTION.ENEMY, 3, null),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').hp, 2);
});

test('a pulse aimed past an enemy still hits if the segment intersects', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.PULSE),
    actor('foe', GLYPH.ENEMY_GRUNT, 12, 9.5, FACTION.ENEMY, 3, null),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  for (let i = 0; i < 30; i += 1) applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'foe').hp, 2);
});

test('a trident stream stops at brick', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.SPEAR),
    actor('brick', GLYPH.BRICK, 8, 9, FACTION.NEUTRAL, 1, null),
    actor('foe', GLYPH.ENEMY_GRUNT, 12, 9, FACTION.ENEMY, 3, null),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  const stroke = world.strokes.find((entry) => entry.kind === 'water');
  assert.ok(stroke.length < 3);
  assert.equal(entity(world, 'foe').status, STATUS.NONE);
});

test('walking over a pulse weapon equips it', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SLASH),
    item('pulsePickup', GLYPH.PULSE, 5.2, 5),
  ]);
  applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'hero').heldGlyphId, GLYPH.PULSE);
});

test('slash damages an adjacent enemy', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SLASH),
    actor('foe', GLYPH.ENEMY_GRUNT, 6, 5, FACTION.ENEMY, 3, null),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').hp, 2);
});

test('walking over a weapon equips it', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SLASH),
    item('bombPickup', GLYPH.BOMB, 5.2, 5),
  ]);
  applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'hero').heldGlyphId, GLYPH.BOMB);
});

test('a swapped weapon stays equipped on the next tick', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SLASH),
    item('bombPickup', GLYPH.BOMB, 5.2, 5),
  ]);
  applyCombat(world, 1 / 60, []);
  applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'hero').heldGlyphId, GLYPH.BOMB);
});

test('a kill rewrites the foe into a corpse', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SLASH),
    actor('foe', GLYPH.ENEMY_GRUNT, 6, 5, FACTION.ENEMY, 1, GLYPH.SPEAR),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').glyphId, GLYPH.CORPSE);
});

test('growth rewrites the hero after GROWTH_KILLS', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SLASH),
    actor('foe', GLYPH.ENEMY_GRUNT, 6, 5, FACTION.ENEMY, 1, null),
  ]);
  world.kills = GROWTH_KILLS - 1;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'hero').glyphId, GLYPH.HERO_GROWN);
});

test('using a trident sets wet status', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SPEAR),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'hero').status, STATUS.WET);
});

test('a held trident sprays a water stream', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SPEAR),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.ok(world.strokes.some((entry) => entry.kind === 'water'));
});

test('a thrown bomb flies forward', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.BOMB),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  const bomb = world.projectiles.find((entry) => entry.kind === 'bomb');
  assert.ok(bomb.groundX > 5);
});

test('a thrown bomb rises on an arc', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.BOMB),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  for (let i = 0; i < 12; i += 1) applyCombat(world, 1 / 60, []);
  const bomb = world.projectiles.find((entry) => entry.kind === 'bomb');
  assert.ok(bomb.z > 0);
  assert.ok(bomb.y < bomb.groundY);
});

test('a bomb flies over a solid tree and explodes on landing', () => {
  const tree = { id: 'tree', glyphId: GLYPH.TREE_LARGE, x: 8, y: 9, size: 2.05 };
  const landX = 5 + BOMB_THROW_DISTANCE;
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.BOMB),
    actor('foe', GLYPH.ENEMY_GRUNT, landX, 9, FACTION.ENEMY, 3, GLYPH.BEAM),
  ]);
  world.terrain = [tree];
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  for (let i = 0; i < 40; i += 1) applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'foe').hp, 1);
  assert.equal(world.projectiles.length, 0);
});

test('a bomb burst leaves a short explosion stroke', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 9, FACTION.PLAYER, HERO_HP, GLYPH.BOMB),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  let blast = null;
  for (let i = 0; i < 40; i += 1) {
    applyCombat(world, 1 / 60, []);
    blast = world.strokes.find((entry) => entry.kind === 'bomb') ?? blast;
  }
  assert.ok(blast);
  assert.ok(blast.x > 5 + BOMB_THROW_DISTANCE * 0.8);
});

test('a water stream wets a foe ahead of the spray', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SPEAR),
    actor('foe', GLYPH.ENEMY_GRUNT, 5 + WATER_REACH * 0.6, 5, FACTION.ENEMY, 3, GLYPH.BEAM),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').status, STATUS.WET);
});

test('a water stream ends at a nearby aim point', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SPEAR),
  ]);
  world.aimX = 6.5;
  world.aimY = 5;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  const stroke = world.strokes.find((entry) => entry.kind === 'water');
  assert.equal(stroke.length, 1.5);
});

test('a water stream does not wet a foe beyond a nearby aim point', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SPEAR),
    actor('foe', GLYPH.ENEMY_GRUNT, 8, 5, FACTION.ENEMY, 3, GLYPH.BEAM),
  ]);
  world.aimX = 6.2;
  world.aimY = 5;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').status, STATUS.NONE);
});

test('a water stream does not wet a foe behind the spray', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SPEAR),
    actor('foe', GLYPH.ENEMY_GRUNT, 3.2, 5, FACTION.ENEMY, 3, GLYPH.BEAM),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').status, STATUS.NONE);
});

test('a water stream pushes a foe away', () => {
  const foeX = 6.4;
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SPEAR),
    actor('foe', GLYPH.ENEMY_GRUNT, foeX, 5, FACTION.ENEMY, 3, GLYPH.BEAM),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.ok(entity(world, 'foe').x >= foeX + WATER_PUSH * 0.5);
});

test('a water stream douses fire on the ground', () => {
  const fire = { id: 'fire', glyphId: GLYPH.FIRE, x: 6.5, y: 5 };
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SPEAR),
  ]);
  world.terrain = [fire];
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(fire.glyphId, GLYPH.WET);
});

test('a water stream grows a plant where it hits the ground', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SPEAR),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.ok(world.terrain.some((mark) => mark.glyphId === GLYPH.SPROUT));
});

test('a water stream restores ash to a sprout', () => {
  const ash = { id: 'ash', glyphId: GLYPH.ASH, x: 6.4, y: 5 };
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SPEAR),
  ]);
  world.terrain = [ash];
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(ash.glyphId, GLYPH.SPROUT);
});

test('wet status dries after a short time', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SPEAR),
  ]);
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  applyCombat(world, WET_SECONDS + 0.1, []);
  assert.equal(entity(world, 'hero').status, STATUS.NONE);
});

test('a wet foe does not catch fire', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.FIRE),
    actor('foe', GLYPH.ENEMY_GRUNT, 5.6, 5, FACTION.ENEMY, 3, GLYPH.BEAM),
  ]);
  entity(world, 'foe').status = STATUS.WET;
  applyCombat(world, 1 / 60, [{ type: COMMAND.FIRE }]);
  assert.equal(entity(world, 'foe').status, STATUS.WET);
});

test('walking over a spear equips it', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SLASH),
    item('spearPickup', GLYPH.SPEAR, 5.2, 5),
  ]);
  applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'hero').heldGlyphId, GLYPH.SPEAR);
});

test('walking over a water drop does not equip it', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, 5, GLYPH.SLASH),
    item('waterDrop', GLYPH.WATER, 5.2, 5),
  ]);
  applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'hero').heldGlyphId, GLYPH.SLASH);
  assert.ok(entity(world, 'waterDrop'));
});

test('an enemy trident sprays water at the hero', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 5, 5, FACTION.PLAYER, HERO_HP, GLYPH.SLASH),
    actor('foe', GLYPH.ENEMY_GRUNT, 7, 5, FACTION.ENEMY, 3, GLYPH.SPEAR),
  ]);
  applyCombat(world, 1 / 60, []);
  assert.equal(entity(world, 'hero').status, STATUS.WET);
});

test('an unarmed ally slashes instead of throwing a knife', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 4, 8, FACTION.PLAYER, 5, GLYPH.SLASH),
    actor('ally', GLYPH.ALLY_SCOUT, 5, 5, FACTION.PLAYER, 4, null),
    actor('foe', GLYPH.ENEMY_GRUNT, 6, 5, FACTION.ENEMY, 3, null),
  ]);
  applyCombat(world, 1 / 60, []);
  assert.equal(world.projectiles.length, 0);
  assert.equal(entity(world, 'foe').hp, 2);
});

test('an enemy paths around a solid tree toward the hero', () => {
  const tree = { id: 'tree', glyphId: GLYPH.TREE_LARGE, x: 10, y: 9, size: 2.05 };
  const world = arena([
    actor('hero', GLYPH.HERO, 16, 9, FACTION.PLAYER, HERO_HP, GLYPH.SLASH),
    actor('foe', GLYPH.ENEMY_GRUNT, 4, 9, FACTION.ENEMY, 3, GLYPH.SPEAR),
  ]);
  world.terrain = [tree];
  const before = entity(world, 'foe').x;
  for (let i = 0; i < 80; i += 1) {
    applyCombat(world, 0.1, []);
    const foe = entity(world, 'foe');
    assert.ok(Math.hypot(foe.x - tree.x, foe.y - tree.y) > tree.size / 2 + 0.3);
  }
  assert.ok(entity(world, 'foe').x > before + 4);
});

function arena(entities) {
  return {
    width: 32,
    height: 18,
    terrain: [],
    entities,
    selectedId: 'hero',
    heroId: 'hero',
    kills: 0,
    quest: QUEST.TAKE_KEY,
    aim: 0,
    projectiles: [],
    strokes: [],
  };
}

function actor(id, glyphId, x, y, faction, hp, heldGlyphId) {
  return {
    id,
    glyphId,
    x,
    y,
    facing: 0,
    faction,
    hp,
    status: STATUS.NONE,
    heldGlyphId,
    order: ORDER.FOLLOW,
    orderX: x,
    orderY: y,
    orderTargetId: null,
  };
}

function item(id, glyphId, x, y) {
  return actor(id, glyphId, x, y, FACTION.NEUTRAL, 1, null);
}

function entity(world, id) {
  return world.entities.find((entry) => entry.id === id);
}
