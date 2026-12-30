import { COMMAND } from '../shared/commands.js';
import { WEAPONS } from '../shared/items.js';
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
  const companions = world.party.map((_, slot) => slot).slice(1);
  const wheel = createWheel(world, companions);
  const cursor = element('div', 'cursor');
  document.body.append(cursor);

  const held = new Set();
  const pointer = { x: canvas.clientWidth * 0.75, y: canvas.clientHeight * 0.5, overField: true };
  let attack = false;
  let alwaysAttack = false;
  let orderTimer = null;
  let lastCycle = -Infinity;
  let pointed = null;
  let pending = [];

  const send = (command) => pending.push(command);
  const select = (slots) => send({ type: COMMAND.SELECT, slots });
  const callEveryoneBack = () => send({ type: COMMAND.FOLLOW, slots: companions });
  const press = {
    Space: () => send({ type: COMMAND.TOGGLE_SLOW }),
    KeyQ: () => select(companions),
    KeyF: callEveryoneBack,
    KeyH: () => send({ type: COMMAND.EAT }),
    KeyE() {
      const thing = usableNearHero(world);
      if (thing) send({ type: COMMAND.USE, targetId: thing.id });
    },
  };
  for (const slot of companions) press[`Digit${slot}`] = () => select([slot]);

  const usedByClick = (thing, { x, y }) => (
    thing && !alwaysAttack && !inDanger(world) && !foeAt(world, x, y) ? thing : null
  );
  const cancelOrder = () => {
    clearTimeout(orderTimer);
    orderTimer = null;
    wheel.close();
  };
  const movePointer = (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.overField = event.target === canvas;
    alwaysAttack = event.shiftKey;
    cursor.style.translate = `${pointer.x}px ${pointer.y}px`;
    if (wheel.isOpen()) wheel.point(pointer.x, pointer.y);
  };

  window.addEventListener('keydown', (event) => {
    alwaysAttack = event.shiftKey;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === 'Escape') cancelOrder();
    if (MOVES[event.code]) held.add(event.code);
    else if (press[event.code]) {
      if (!event.repeat) press[event.code]();
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    alwaysAttack = event.shiftKey;
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    attack = false;
    alwaysAttack = false;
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
      orderTimer = setTimeout(() => wheel.open(pointer.x, pointer.y), HOLD_MS);
    }
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === LEFT) attack = false;
    if (event.button !== RIGHT || orderTimer === null) return;
    movePointer(event);
    send(wheel.isOpen() ? wheel.choose() : orderAt(world, stage.toWorld(pointer)));
    cancelOrder();
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (event.deltaY === 0 || event.timeStamp - lastCycle < WEAPON_CYCLE_MS) return;
    lastCycle = event.timeStamp;
    const item = neighbourWeapon(world, Math.sign(event.deltaY));
    if (item !== world.hero.weapon) send({ type: COMMAND.EQUIP, slot: 0, item });
  }, { passive: false });

  return {
    send,
    callEveryoneBack,
    choose(slot) {
      select(slot === 0 ? companions : [slot]);
    },
    bind(code, action) {
      press[code] = action;
    },
    pointed: () => pointed,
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
  if (memberAt(world, x, y) === world.hero) return { type: COMMAND.FOLLOW, slots: chosenSlots(world) };
  const usable = usableAt(world, x, y);
  if (usable) return { type: COMMAND.FETCH, targetId: usable.id };
  const prop = propAt(world, x, y);
  if (prop) return { type: COMMAND.STRIKE, targetId: prop.id };
  return { type: COMMAND.GO, x, y };
}

function chosenSlots(world) {
  return world.party.flatMap((member, slot) => (slot > 0 && member.selected ? [slot] : []));
}

function neighbourWeapon(world, direction) {
  const { hero, bag } = world;
  const owned = Object.keys(WEAPONS).filter((item) => item === hero.weapon || bag[item] > 0);
  return owned[(owned.indexOf(hero.weapon) + direction + owned.length) % owned.length];
}
