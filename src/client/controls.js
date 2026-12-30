import { COMMAND } from '../shared/commands.js';
import { isWeapon, ITEMS, PLACE } from '../shared/items.js';
import { foeAt, inDanger, memberAt, propAt, usableAt, usableNearHero } from '../shared/pointing.js';
import { element, MARK, write } from './icons.js';
import { createWheel } from './wheel.js';

const MOVES = Object.freeze({
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
});
const LEFT = 0;
const RIGHT = 2;
const BODY_LIFT = 0.5;
const HOLD_MS = 200;
const WEAPON_CYCLE_MS = 90;

export function createControls(canvas, stage, world) {
  const wheel = createWheel(world);
  const cursor = element('div', 'cursor');
  document.body.append(cursor);

  const held = new Set();
  const pointer = { x: canvas.clientWidth * 0.75, y: canvas.clientHeight * 0.5, overField: true };
  let attack = false;
  let alwaysAttack = false;
  let revealing = false;
  let order = null;
  let orderTimer = null;
  let lastCycle = -Infinity;
  let pointed = null;
  let pending = [];

  const send = (command) => pending.push(command);
  const heroSlot = () => world.party.indexOf(world.hero);
  const companions = () => world.party.map((_, slot) => slot).filter((slot) => slot !== heroSlot());
  const callEveryoneBack = () => send({ type: COMMAND.FOLLOW, slots: companions() });
  const press = {
    Space: () => send({ type: COMMAND.TOGGLE_SLOW }),
    KeyC: () => send({ type: COMMAND.TOGGLE_SNEAK }),
    KeyF: callEveryoneBack,
    Tab({ shiftKey }) {
      const slot = nextStanding(world, heroSlot(), shiftKey ? -1 : 1);
      if (slot !== null) send({ type: COMMAND.PLAY, slot });
    },
    KeyE() {
      const thing = usableNearHero(world);
      if (thing) send({ type: COMMAND.USE, targetId: thing.id });
    },
  };

  const usedByClick = (thing, { x, y }) => (
    thing && !alwaysAttack && !inDanger(world) && !foeAt(world, x, y) ? thing : null
  );
  const cancelOrder = () => {
    clearTimeout(orderTimer);
    order = null;
    wheel.close();
  };
  const readModifiers = (event) => {
    alwaysAttack = event.shiftKey;
    revealing = event.altKey;
  };
  const drawCursor = () => { cursor.style.translate = `${pointer.x}px ${pointer.y}px`; };
  drawCursor();
  const movePointer = (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.overField = event.target === canvas;
    readModifiers(event);
    drawCursor();
    if (wheel.isOpen()) wheel.point(pointer.x, pointer.y);
  };

  window.addEventListener('keydown', (event) => {
    readModifiers(event);
    if (event.ctrlKey || event.metaKey) return;
    if (event.key === 'Alt') event.preventDefault();
    if (event.code === 'Escape') cancelOrder();
    if (MOVES[event.code]) held.add(event.code);
    else if (press[event.code]) {
      if (!event.repeat) press[event.code](event);
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    readModifiers(event);
    if (event.key === 'Alt') event.preventDefault();
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    attack = false;
    alwaysAttack = false;
    revealing = false;
    cancelOrder();
  });
  window.addEventListener('contextmenu', (event) => event.preventDefault());
  // Mouse events, because pointerdown is not sent for a second button pressed while the first is held.
  window.addEventListener('mousemove', movePointer);
  canvas.addEventListener('mousedown', (event) => {
    movePointer(event);
    if (event.button === LEFT) {
      const spot = stage.toWorld(pointer);
      const thing = usedByClick(usableAt(world, spot.x, spot.y), spot);
      if (thing) send({ type: COMMAND.USE, targetId: thing.id });
      else attack = true;
    }
    if (event.button === RIGHT) {
      cancelOrder();
      order = orderAt(world, stage.toWorld(pointer));
      orderTimer = setTimeout(() => wheel.open(pointer.x, pointer.y, companions(), order), HOLD_MS);
    }
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === LEFT) attack = false;
    if (event.button !== RIGHT || order === null) return;
    movePointer(event);
    send(wheel.isOpen() ? wheel.choose() : { ...order, slots: companions() });
    cancelOrder();
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (!world.hero.places.includes(PLACE.HAND)) return;
    if (event.deltaY === 0 || event.timeStamp - lastCycle < WEAPON_CYCLE_MS) return;
    lastCycle = event.timeStamp;
    const item = neighbourWeapon(world, Math.sign(event.deltaY));
    if (item !== world.hero.weapon) send({ type: COMMAND.EQUIP, slot: heroSlot(), item });
  }, { passive: false });

  return {
    send,
    callEveryoneBack,
    heroSlot,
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
      pointed = pointer.overField ? usableAt(world, aim.x, aim.y) : null;
      const pressing = !pointer.overField || usedByClick(pointed, aim) !== null;
      write(cursor, pressing ? MARK.USE : MARK.ATTACK);
      cursor.classList.toggle('pressing', pressing);
      const steering = { moveX, moveY, aimX: aim.x, aimY: aim.y + BODY_LIFT, attack };
      const commands = [{ type: COMMAND.STEER, steering }, ...pending];
      pending = [];
      return commands;
    },
  };
}

function orderAt(world, { x, y }) {
  const foe = foeAt(world, x, y);
  if (foe) return { type: COMMAND.STRIKE, targetId: foe.id };
  if (memberAt(world, x, y) === world.hero) return { type: COMMAND.FOLLOW };
  const usable = usableAt(world, x, y);
  if (usable) return { type: COMMAND.FETCH, targetId: usable.id };
  const prop = propAt(world, x, y);
  if (prop) return { type: COMMAND.STRIKE, targetId: prop.id };
  return { type: COMMAND.GO, x, y };
}

function nextStanding(world, current, direction) {
  const { party } = world;
  for (let away = 1; away < party.length; away += 1) {
    const slot = (current + away * direction + party.length) % party.length;
    if (party[slot].health > 0) return slot;
  }
  return null;
}

function neighbourWeapon(world, direction) {
  const { hero, bag } = world;
  const owned = Object.keys(ITEMS).filter((item) => isWeapon(item) && (item === hero.weapon || bag[item] > 0));
  return owned[(owned.indexOf(hero.weapon) + direction + owned.length) % owned.length];
}
