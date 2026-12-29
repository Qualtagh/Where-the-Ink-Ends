import assert from 'node:assert/strict';
import test from 'node:test';
import { FACTION, ORDER, QUEST, STATUS } from '../src/shared/constants.js';
import { GLYPH, glyphById } from '../src/shared/glyphs.js';
import { applyQuest, questCue } from '../src/shared/quest.js';

test('quest cue hides the key until the party holds it', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 4, 5, FACTION.PLAYER, 5),
  ]);
  assert.equal(questCue(world), '');
});

test('quest cue shows the key once the party holds it', () => {
  const hero = actor('hero', GLYPH.HERO, 4, 5, FACTION.PLAYER, 5);
  hero.heldKey = true;
  const world = arena([hero]);
  assert.equal(questCue(world), glyphById(GLYPH.KEY).character);
});

test('a held key opens the door', () => {
  const hero = actor('hero', GLYPH.HERO, 10, 9, FACTION.PLAYER, 5);
  hero.heldKey = true;
  const world = arena([
    hero,
    item('door', GLYPH.DOOR, 10.4, 9),
    item('lock', GLYPH.LOCK, 10.4, 9),
  ]);
  applyQuest(world);
  assert.equal(entity(world, 'door').glyphId, GLYPH.DOOR_OPEN);
});

test('hero death sets lost', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 4, 5, FACTION.PLAYER, 0),
  ]);
  applyQuest(world);
  assert.equal(world.quest, QUEST.LOST);
});

test('reaching extract after the door is open sets won', () => {
  const world = arena([
    actor('hero', GLYPH.HERO, 12, 9, FACTION.PLAYER, 5),
    item('door', GLYPH.DOOR_OPEN, 10, 9),
    item('extract', GLYPH.EXTRACT, 12.2, 9),
  ]);
  world.quest = QUEST.EXTRACT;
  applyQuest(world);
  assert.equal(world.quest, QUEST.WON);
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

function actor(id, glyphId, x, y, faction, hp) {
  return {
    id,
    glyphId,
    x,
    y,
    facing: 0,
    faction,
    hp,
    status: STATUS.NONE,
    heldGlyphId: GLYPH.SLASH,
    order: ORDER.FOLLOW,
    orderX: x,
    orderY: y,
    orderTargetId: null,
  };
}

function item(id, glyphId, x, y) {
  return actor(id, glyphId, x, y, FACTION.NEUTRAL, 1);
}

function entity(world, id) {
  return world.entities.find((entry) => entry.id === id);
}
