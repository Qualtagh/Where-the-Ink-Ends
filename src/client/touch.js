export function followTouches(canvas, signal, { touch, move, lift }) {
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
  }, { signal });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId === finger) move(event);
  }, { signal });
  for (const type of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(type, (event) => {
      if (event.pointerId === finger) end();
    }, { signal });
  }
  window.addEventListener('blur', end, { signal });

  return { hold: () => hold?.() };
}
