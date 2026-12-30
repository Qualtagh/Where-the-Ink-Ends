import { COMMAND } from '../shared/commands.js';

const MOVES = Object.freeze({
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
});
const COMPANION_KEYS = Object.freeze({ Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4 });
const LEFT = 0;
const RIGHT = 2;
const FOE_CLICK_REACH = 1;
const BODY_LIFT = 0.5;

export function createControls(canvas, stage, world) {
  const held = new Set();
  const pointer = { x: canvas.clientWidth * 0.75, y: canvas.clientHeight * 0.5 };
  let attack = false;
  let pending = [];
  const cursor = document.createElement('div');
  cursor.className = 'cursor';
  cursor.textContent = '✛';
  document.body.append(cursor);

  const everyone = () => world.party.map((_, slot) => slot).slice(1);
  const select = (slots) => pending.push({ type: COMMAND.SELECT, slots });
  const press = {
    Space: () => pending.push({ type: COMMAND.TOGGLE_SLOW }),
    KeyF: () => pending.push({ type: COMMAND.FOLLOW }),
    KeyQ: () => select(everyone()),
  };

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (MOVES[event.code]) held.add(event.code);
    else if (COMPANION_KEYS[event.code]) select([COMPANION_KEYS[event.code]]);
    else if (press[event.code]) {
      if (!event.repeat) press[event.code]();
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    attack = false;
  });
  window.addEventListener('pointermove', (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    cursor.style.translate = `${event.clientX}px ${event.clientY}px`;
  });
  window.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('pointerup', (event) => { if (event.button === LEFT) attack = false; });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button === LEFT) attack = true;
    if (event.button === RIGHT) pending.push(orderAt(world, stage.toWorld({ x: event.clientX, y: event.clientY })));
  });

  return {
    choose(slot) {
      select(slot === 0 ? everyone() : [slot]);
    },
    read() {
      let moveX = 0;
      let moveY = 0;
      for (const code of held) {
        moveX += MOVES[code][0];
        moveY += MOVES[code][1];
      }
      const aim = stage.toWorld(pointer);
      const steering = { moveX, moveY, aimX: aim.x, aimY: aim.y + BODY_LIFT, attack };
      const commands = [{ type: COMMAND.STEER, steering }, ...pending];
      pending = [];
      return commands;
    },
  };
}

function orderAt(world, { x, y }) {
  const distanceTo = (foe) => Math.hypot(foe.x - x, foe.y - BODY_LIFT - y);
  const targets = [...world.foes, ...world.nests].filter((foe) => foe.health > 0 && distanceTo(foe) < foe.size + FOE_CLICK_REACH);
  if (targets.length === 0) return { type: COMMAND.GO, x, y };
  const target = targets.reduce((best, foe) => (distanceTo(foe) < distanceTo(best) ? foe : best));
  return { type: COMMAND.STRIKE, targetId: target.id };
}
