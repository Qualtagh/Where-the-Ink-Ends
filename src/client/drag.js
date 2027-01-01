import { element, picture } from './icons.js';

const DRAG_START = 6;

export function createDrag({ root, signal }) {
  const ghost = element('div', 'ghost');
  ghost.hidden = true;
  root.append(ghost);
  let load = null;

  const moveGhost = (event) => { ghost.style.translate = `${event.clientX}px ${event.clientY}px`; };
  const stop = () => {
    load = null;
    ghost.hidden = true;
  };
  window.addEventListener('pointermove', (event) => {
    if (!load) return;
    if (ghost.hidden && Math.hypot(event.clientX - load.x, event.clientY - load.y) > DRAG_START) {
      ghost.replaceChildren(picture(load.item));
      ghost.hidden = false;
    }
    moveGhost(event);
  }, { signal });
  window.addEventListener('pointerup', (event) => {
    if (!load) return;
    const { item, tap, drop } = load;
    const dragged = !ghost.hidden;
    stop();
    if (dragged) drop(item, document.elementFromPoint(event.clientX, event.clientY));
    else tap(item);
  }, { signal });
  window.addEventListener('pointercancel', stop, { signal });
  window.addEventListener('blur', stop, { signal });

  return {
    isDragging: () => !ghost.hidden,
    start(event, item, { tap, drop }) {
      load = { item, tap, drop, x: event.clientX, y: event.clientY };
    },
  };
}
