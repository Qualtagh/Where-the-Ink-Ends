import { FACTION, QUEST, ROLE, VERB } from './constants.js';
import { GLYPH, glyphById } from './glyphs.js';
import { entityById } from './world.js';

export const QUEST_REACH = 1.15;

export function questCue(world) {
  if (world.quest === QUEST.LOST) return glyphById(GLYPH.CORPSE).character;
  if (world.quest === QUEST.WON || world.quest === QUEST.EXTRACT) {
    return glyphById(GLYPH.EXTRACT).character;
  }
  if (world.quest === QUEST.OPEN_DOOR) return glyphById(GLYPH.LOCK).character;
  if (keyTaken(world)) return glyphById(GLYPH.KEY).character;
  return '';
}

export function applyQuest(world) {
  const hero = entityById(world, world.heroId);
  if (!hero) return world;
  if (hero.hp <= 0 && world.quest !== QUEST.WON) {
    world.quest = QUEST.LOST;
    return world;
  }
  if (world.quest === QUEST.WON || world.quest === QUEST.LOST) return world;

  if (world.quest === QUEST.TAKE_KEY && keyTaken(world) && touchingLockOrDoor(world, hero)) {
    openDoor(world);
    world.quest = QUEST.OPEN_DOOR;
  }
  if (world.quest === QUEST.OPEN_DOOR && doorIsOpen(world)) {
    world.quest = QUEST.EXTRACT;
  }
  if (world.quest === QUEST.EXTRACT && reachedExtract(world, hero)) {
    world.quest = QUEST.WON;
  }
  return world;
}

function keyTaken(world) {
  return world.entities.some((entity) => (
    entity.heldKey && entity.faction === FACTION.PLAYER
  ));
}

function touchingLockOrDoor(world, hero) {
  return world.entities.some((entity) => {
    const glyph = glyphById(entity.glyphId);
    if (!glyph) return false;
    if (glyph.role !== ROLE.LOCK && glyph.id !== GLYPH.DOOR) return false;
    return Math.hypot(entity.x - hero.x, entity.y - hero.y) <= QUEST_REACH;
  });
}

function openDoor(world) {
  for (const entity of world.entities) {
    if (entity.glyphId === GLYPH.DOOR) entity.glyphId = GLYPH.DOOR_OPEN;
  }
  world.entities = world.entities.filter((entity) => entity.glyphId !== GLYPH.LOCK);
}

function doorIsOpen(world) {
  return world.entities.some((entity) => entity.glyphId === GLYPH.DOOR_OPEN);
}

function reachedExtract(world, hero) {
  return world.entities.some((entity) => (
    glyphById(entity.glyphId)?.role === ROLE.PICKUP
    && glyphById(entity.glyphId)?.verb === VERB.EXTRACT
    && Math.hypot(entity.x - hero.x, entity.y - hero.y) <= QUEST_REACH
  ));
}
