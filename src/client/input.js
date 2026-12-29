import { COMMAND } from '../shared/commands.js';
import { FACTION, ROLE, VERB } from '../shared/constants.js';
import { glyphById } from '../shared/glyphs.js';
import { PIXELS_PER_UNIT, screenToWorld } from './render.js';

const CLICK_SLOP_PX = 6;
const CURSOR = Object.freeze({
  ATTACK: '⚔️',
  GUARD: '🛡️',
});

export function createInput(target, options = {}) {
  const camera = options.camera ?? null;
  const keys = new Set();
  const pending = [];
  let pointerX = 0;
  let pointerY = 0;
  let pointerDown = false;
  let downX = 0;
  let downY = 0;
  let pressOnUnit = false;
  let firing = false;
  let defending = false;
  let aim = 0;
  let world = null;

  const cursor = createCursor();

  const onKeyDown = (event) => {
    const key = event.key.toLowerCase();
    if (isMoveKey(key)) event.preventDefault();
    keys.add(key);
  };
  const onKeyUp = (event) => {
    keys.delete(event.key.toLowerCase());
  };
  const onPointerMove = (event) => {
    const point = localPoint(target, event);
    pointerX = point.x;
    pointerY = point.y;
    moveCursor(cursor, event.clientX, event.clientY);
    paintCursor(cursor, world, pointerToWorld(point.x, point.y, camera), firing && pointerDown, defending);
  };
  const onPointerDown = (event) => {
    if (event.button === 2) {
      event.preventDefault();
      const point = localPoint(target, event);
      pointerX = point.x;
      pointerY = point.y;
      defending = true;
      target.setPointerCapture?.(event.pointerId);
      moveCursor(cursor, event.clientX, event.clientY);
      paintCursor(cursor, world, pointerToWorld(point.x, point.y, camera), firing && pointerDown, defending);
      return;
    }
    if (event.button !== 0) return;
    const point = localPoint(target, event);
    pointerX = point.x;
    pointerY = point.y;
    pointerDown = true;
    downX = point.x;
    downY = point.y;
    const hit = world ? entityAt(world, pointerToWorld(point.x, point.y, camera)) : null;
    pressOnUnit = Boolean(hit && isSelectable(hit));
    firing = !pressOnUnit;
    target.setPointerCapture?.(event.pointerId);
    moveCursor(cursor, event.clientX, event.clientY);
    paintCursor(cursor, world, pointerToWorld(point.x, point.y, camera), firing && pointerDown, defending);
  };
  const onPointerUp = (event) => {
    const point = localPoint(target, event);
    pointerX = point.x;
    pointerY = point.y;
    if (event.button === 2) {
      defending = false;
      if (pointerDown) target.setPointerCapture?.(event.pointerId);
      paintCursor(cursor, world, pointerToWorld(point.x, point.y, camera), firing && pointerDown, defending);
      return;
    }
    if (event.button !== 0) return;
    const dragged = Math.hypot(point.x - downX, point.y - downY) > CLICK_SLOP_PX;
    if (!dragged) pending.push({ x: point.x, y: point.y });
    pointerDown = false;
    firing = false;
    pressOnUnit = false;
    if (defending) target.setPointerCapture?.(event.pointerId);
    paintCursor(cursor, world, pointerToWorld(point.x, point.y, camera), false, defending);
  };
  const onPointerLeave = () => {
    if (!pointerDown) firing = false;
  };
  const onPointerCancel = () => {
    pointerDown = false;
    firing = false;
    pressOnUnit = false;
    defending = false;
    paintCursor(cursor, world, pointerToWorld(pointerX, pointerY, camera), false, defending);
  };
  const onContextMenu = (event) => {
    event.preventDefault();
  };
  const onBlur = () => {
    pointerDown = false;
    firing = false;
    pressOnUnit = false;
    defending = false;
  };
  const onWindowPointerUp = (event) => {
    if (event.button === 2) defending = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('pointerup', onWindowPointerUp);
  target.addEventListener('pointermove', onPointerMove);
  target.addEventListener('pointerdown', onPointerDown);
  target.addEventListener('pointerup', onPointerUp);
  target.addEventListener('pointerleave', onPointerLeave);
  target.addEventListener('pointercancel', onPointerCancel);
  target.addEventListener('contextmenu', onContextMenu);

  return {
    target,
    observe(nextWorld) {
      world = nextWorld;
    },
    pointer() {
      return { x: pointerX, y: pointerY };
    },
    worldPointer() {
      return pointerToWorld(pointerX, pointerY, camera);
    },
    commands(nextWorld = world) {
      world = nextWorld ?? world;
      const list = [];
      const move = moveFromKeys(keys);
      if (move) list.push(move);

      const hero = world?.entities.find((entity) => entity.id === world.heroId);
      const pointerWorld = pointerToWorld(pointerX, pointerY, camera);
      if (hero) {
        aim = Math.atan2(pointerWorld.y - hero.y, pointerWorld.x - hero.x);
        list.push({ type: COMMAND.AIM, angle: aim, x: pointerWorld.x, y: pointerWorld.y });
      }

      if (defending) list.push({ type: COMMAND.DEFEND });
      if (firing && pointerDown) list.push({ type: COMMAND.FIRE });

      for (const click of pending) {
        resolveClick(list, world, pointerToWorld(click.x, click.y, camera));
      }
      pending.length = 0;
      paintCursor(cursor, world, pointerWorld, firing && pointerDown, defending);
      return list;
    },
  };
}

function resolveClick(list, world, point) {
  if (!world) return;
  const hit = entityAt(world, point);
  if (hit && isSelectable(hit)) {
    list.push({ type: COMMAND.SELECT, id: hit.id });
    return;
  }
  const selectedId = world.selectedId ?? world.heroId;
  if (!selectedId) return;
  const attack = hit && isEnemy(hit);
  list.push({
    type: COMMAND.ORDER,
    id: selectedId,
    x: attack ? hit.x : point.x,
    y: attack ? hit.y : point.y,
    targetId: attack ? hit.id : pickupId(hit),
  });
}

function pickupId(hit) {
  return hit && isPickup(hit) ? hit.id : null;
}

function entityAt(world, point) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const entity of world.entities) {
    const glyph = glyphById(entity.glyphId);
    const reach = (glyph?.size ?? 1) * 0.7;
    const distance = Math.hypot(entity.x - point.x, entity.y - point.y);
    if (distance <= reach && distance < nearestDistance) {
      nearest = entity;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function isSelectable(entity) {
  const glyph = glyphById(entity.glyphId);
  return glyph?.role === ROLE.ACTOR && entity.faction === FACTION.PLAYER && entity.hp > 0;
}

function isEnemy(entity) {
  const glyph = glyphById(entity.glyphId);
  return glyph?.role === ROLE.ACTOR && entity.faction === FACTION.ENEMY && entity.hp > 0;
}

function isPickup(entity) {
  const glyph = glyphById(entity.glyphId);
  if (!glyph) return false;
  return glyph.role === ROLE.WEAPON
    || glyph.role === ROLE.KEY
    || glyph.role === ROLE.PICKUP
    || glyph.verb === VERB.WATER;
}

function moveFromKeys(keys) {
  let dx = 0;
  let dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  if (dx === 0 && dy === 0) return null;
  return { type: COMMAND.MOVE_HERO, dx, dy };
}

function isMoveKey(key) {
  return key === 'w' || key === 'a' || key === 's' || key === 'd'
    || key === 'arrowup' || key === 'arrowdown' || key === 'arrowleft' || key === 'arrowright';
}

function pointerToWorld(px, py, camera) {
  if (camera && typeof screenToWorld === 'function' && typeof camera.toWorld === 'function') {
    return screenToWorld(camera, px, py);
  }
  if (camera && typeof camera.toWorld === 'function') return camera.toWorld(px, py);
  const zoom = camera?.zoom ?? 1;
  const unit = PIXELS_PER_UNIT * zoom;
  return {
    x: (camera?.x ?? 0) + px / unit,
    y: (camera?.y ?? 0) + py / unit,
  };
}

function localPoint(target, event) {
  const rect = target.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

function createCursor() {
  const cursor = document.createElement('div');
  cursor.id = 'cursor';
  paintAim(cursor);
  document.body.appendChild(cursor);
  return cursor;
}

function moveCursor(cursor, clientX, clientY) {
  if (clientX == null || clientY == null) return;
  cursor.style.left = `${clientX}px`;
  cursor.style.top = `${clientY}px`;
}

function paintCursor(cursor, world, point, aiming, defending) {
  cursor.hidden = document.querySelector('.hud-overlay:not([hidden])') != null;
  if (cursor.hidden) return;
  const glyph = cursorGlyph(world, point, aiming, defending);
  if (glyph) {
    cursor.classList.remove('cursor-aim');
    cursor.replaceChildren();
    cursor.textContent = glyph;
    return;
  }
  paintAim(cursor);
}

function paintAim(cursor) {
  cursor.classList.add('cursor-aim');
  cursor.replaceChildren();
}

function cursorGlyph(world, point, aiming, defending) {
  if (defending) return CURSOR.GUARD;
  if (aiming) return null;
  if (!world || !point) return null;
  const hit = entityAt(world, point);
  if (hit && isEnemy(hit)) return CURSOR.ATTACK;
  return null;
}
