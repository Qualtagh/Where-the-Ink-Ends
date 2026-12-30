export function followTouches(canvas, { touch, move, lift }) {
  let finger = null;
  let hold = null;

  const end = () => {
    if (finger === null) return;
    finger = null;
    hold = null;
    lift();
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return;
    // Without this the browser repeats the touch as mouse events.
    event.preventDefault();
    finger = event.pointerId;
    hold = touch(event);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId === finger) move(event);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(type, (event) => {
      if (event.pointerId === finger) end();
    });
  }
  window.addEventListener('blur', end);

  return { hold: () => hold?.() };
}
