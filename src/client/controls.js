import { canBuild, tileUnder } from '../shared/building.js';
import { COMMAND, ORDER } from '../shared/commands.js';
import { isWeapon, ITEMS, PLACE } from '../shared/items.js';
import { usableAt, usableNearHero } from '../shared/pointing.js';
import { clickAt, startDeed } from './deed.js';
import { element, MARK, write } from './icons.js';
import { followTouches } from './touch.js';

const MOVES = Object.freeze({
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
});
const LEFT = 0;
const RIGHT = 2;
const BODY_LIFT = 0.5;
const AUTO_ATTACK_KEY = 'where-the-ink-ends.auto-attack';
const WEAPON_CYCLE_MS = 90;
const VAIN_OPACITY = 0.35;

export function createControls({ canvas, scene: { root, signal }, stage, world, player, storage }) {
  const cursor = element('div', 'cursor');
  root.append(cursor);

  const held = new Set();
  const pointer = { x: canvas.clientWidth * 0.75, y: canvas.clientHeight * 0.5, overField: false };
  let aiming = !isTouchFirst();
  let autoAttack = JSON.parse(storage.getItem(AUTO_ATTACK_KEY)) ?? isTouchFirst();
  let attack = false;
  let second = false;
  let shiftHeld = false;
  let itemInHand = null;
  let revealing = false;
  let lastCycle = -Infinity;
  let pointed = null;
  let pending = [];

  const send = (command) => pending.push(command);
  const heroSlot = () => player.party.indexOf(player.hero);
  const companions = () => player.party.map((_, slot) => slot).filter((slot) => slot !== heroSlot());
  const isAnyoneWaiting = () => player.party.some(({ order }) => order.type === ORDER.STAY);
  const toggleWaiting = () => send({ type: isAnyoneWaiting() ? COMMAND.FOLLOW : COMMAND.WAIT, slots: companions() });
  const toggleAutoAttack = () => {
    autoAttack = !autoAttack;
    storage.setItem(AUTO_ATTACK_KEY, JSON.stringify(autoAttack));
  };
  const press = {
    KeyC: () => send({ type: COMMAND.TOGGLE_SNEAK }),
    KeyF: toggleWaiting,
    KeyR: toggleAutoAttack,
    Tab({ shiftKey }) {
      const slot = nextStanding(player, heroSlot(), shiftKey ? -1 : 1);
      if (slot !== null) send({ type: COMMAND.PLAY, slot });
    },
    KeyE() {
      const thing = usableNearHero(world, player.hero);
      if (thing) send({ type: COMMAND.USE, targetId: thing.id });
    },
  };

  // While walking Shift means running, and a click does what it usually does.
  const alwaysAttacks = () => shiftHeld && held.size === 0;
  const applyItemInHand = () => {
    if (!itemInHand) return false;
    if (ITEMS[itemInHand].built) {
      send({ type: COMMAND.BUILD, item: itemInHand, ...stage.toWorld(pointer) });
      return true;
    }
    send({ type: COMMAND.APPLY, item: itemInHand });
    itemInHand = null;
    return true;
  };
  const readModifiers = (event) => {
    shiftHeld = event.shiftKey;
    revealing = event.altKey;
  };
  const drawCursor = () => { cursor.style.translate = `${pointer.x}px ${pointer.y}px`; };
  drawCursor();
  const movePointer = ({ clientX, clientY, target }) => {
    pointer.x = clientX;
    pointer.y = clientY;
    pointer.overField = target === canvas;
    drawCursor();
  };
  const touches = followTouches(canvas, signal, {
    touch(event) {
      aiming = false;
      movePointer(event);
      if (applyItemInHand()) return null;
      return startDeed(world, player, () => stage.toWorld(pointer), send);
    },
    move: movePointer,
    lift: () => { pointer.overField = false; },
  });

  window.addEventListener('keydown', (event) => {
    readModifiers(event);
    if (event.ctrlKey || event.metaKey) return;
    if (event.key === 'Alt') event.preventDefault();
    if (event.code === 'Escape') itemInHand = null;
    if (MOVES[event.code]) held.add(event.code);
    else if (press[event.code]) {
      if (!event.repeat) press[event.code](event);
    } else return;
    event.preventDefault();
  }, { signal });
  window.addEventListener('keyup', (event) => {
    readModifiers(event);
    if (event.key === 'Alt') event.preventDefault();
    held.delete(event.code);
  }, { signal });
  window.addEventListener('blur', () => {
    held.clear();
    attack = false;
    second = false;
    shiftHeld = false;
    revealing = false;
  }, { signal });
  window.addEventListener('contextmenu', (event) => event.preventDefault(), { signal });
  window.addEventListener('mousemove', (event) => {
    readModifiers(event);
    movePointer(event);
  }, { signal });
  canvas.addEventListener('mousedown', (event) => {
    aiming = true;
    readModifiers(event);
    movePointer(event);
    if (event.button === RIGHT) {
      second = itemInHand === null;
      itemInHand = null;
    }
    if (event.button !== LEFT || applyItemInHand()) return;
    const { isAttack, command } = alwaysAttacks() ? { isAttack: true } : clickAt(world, player, stage.toWorld(pointer));
    if (command) send(command);
    attack = isAttack;
  }, { signal });
  window.addEventListener('mouseup', (event) => {
    if (event.button === LEFT) attack = false;
    if (event.button === RIGHT) second = false;
  }, { signal });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (!player.hero.places.includes(PLACE.HAND)) return;
    if (event.deltaY === 0 || event.timeStamp - lastCycle < WEAPON_CYCLE_MS) return;
    lastCycle = event.timeStamp;
    const item = neighbourWeapon(player, Math.sign(event.deltaY));
    if (item !== player.hero.weapon) send({ type: COMMAND.EQUIP, slot: heroSlot(), item });
  }, { passive: false, signal });

  return {
    send,
    toggleWaiting,
    isAnyoneWaiting,
    toggleAutoAttack,
    attacksByItself: () => autoAttack,
    heroSlot,
    toggleInHand(item) {
      itemInHand = itemInHand === item ? null : item;
    },
    itemInHand: () => itemInHand,
    planned() {
      if (!itemInHand || !ITEMS[itemInHand].built || !pointer.overField) return null;
      const spot = stage.toWorld(pointer);
      return { item: itemInHand, ...tileUnder(spot), allowed: canBuild(world, player, itemInHand, spot) };
    },
    bind(code, action) {
      press[code] = action;
    },
    pointed: () => pointed,
    revealing: () => revealing,
    read() {
      let moveX = 0;
      let moveY = 0;
      for (const code of held) {
        moveX += MOVES[code][0];
        moveY += MOVES[code][1];
      }
      const aim = stage.toWorld(pointer);
      pointed = pointer.overField ? usableAt(world, aim.x, aim.y, player) : null;
      if (itemInHand && !player.bag[itemInHand]) itemInHand = null;
      const click = pointer.overField && !itemInHand && !alwaysAttacks() ? clickAt(world, player, aim) : null;
      const pressing = !pointer.overField || itemInHand !== null || (click !== null && click.command !== null);
      write(cursor, pressing ? MARK.USE : MARK.ATTACK);
      cursor.classList.toggle('pressing', pressing);
      cursor.style.opacity = click && !click.isAttack && !click.command ? VAIN_OPACITY : 1;
      touches.hold();
      const steering = { moveX, moveY, aimX: aim.x, aimY: aim.y + BODY_LIFT, aiming, attack, second, autoAttack, running: shiftHeld };
      const commands = [{ type: COMMAND.STEER, steering }, ...pending];
      pending = [];
      return commands;
    },
  };
}

export function isTouchFirst() {
  return matchMedia('(pointer: coarse)').matches;
}

function nextStanding({ party }, current, direction) {
  for (let away = 1; away < party.length; away += 1) {
    const slot = (current + away * direction + party.length) % party.length;
    if (party[slot].health > 0) return slot;
  }
  return null;
}

function neighbourWeapon({ hero, bag }, direction) {
  const owned = Object.keys(ITEMS).filter((item) => isWeapon(item) && (item === hero.weapon || bag[item] > 0));
  if (owned.length === 0) return hero.weapon;
  if (!owned.includes(hero.weapon)) return owned.at(direction > 0 ? 0 : -1);
  return owned[(owned.indexOf(hero.weapon) + direction + owned.length) % owned.length];
}
