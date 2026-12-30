import { element, iconButton, MARK } from './icons.js';

export function createTouch(canvas, { move, leave, beginDeed, endDeed, beginOrder, endOrder, cancelOrder, halt }) {
  let finger = null;
  let ordering = false;
  const attackButton = createHeldButton('Hold to attack without moving', MARK.ATTACK, halt);
  const orderButton = createHeldButton('Hold to send the others', MARK.GO);

  const lift = () => {
    if (finger === null) return;
    finger = null;
    leave();
    if (ordering) cancelOrder();
    else endDeed();
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return;
    // Without this the browser repeats the touch as mouse events.
    event.preventDefault();
    lift();
    finger = event.pointerId;
    ordering = orderButton.isHeld();
    move(event);
    if (ordering) beginOrder();
    else beginDeed();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId === finger) move(event);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (event.pointerId !== finger) return;
    move(event);
    if (ordering) endOrder();
    lift();
  });
  canvas.addEventListener('pointercancel', (event) => {
    if (event.pointerId === finger) lift();
  });
  window.addEventListener('blur', lift);

  return {
    buttons: element('div', 'touchButtons', attackButton.view, orderButton.view),
    isAttacking: attackButton.isHeld,
  };
}

function createHeldButton(label, mark, whenPressed = () => {}) {
  let held = false;
  const hold = (next) => {
    held = next;
    view.classList.toggle('held', held);
  };
  const view = iconButton('heldButton glyph', label, () => {}, mark);
  view.addEventListener('pointerdown', (event) => {
    view.setPointerCapture(event.pointerId);
    hold(true);
    whenPressed();
  });
  view.addEventListener('lostpointercapture', () => hold(false));
  return { view, isHeld: () => held };
}
