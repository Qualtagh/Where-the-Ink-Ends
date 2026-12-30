const MOVES = Object.freeze({
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
});

export function createControls(canvas, stage) {
  const held = new Set();
  const pointer = { x: canvas.clientWidth * 0.75, y: canvas.clientHeight * 0.5 };
  let attack = false;
  const cursor = document.createElement('div');
  cursor.className = 'look-cursor';
  cursor.textContent = '✛';
  document.body.append(cursor);

  window.addEventListener('keydown', (event) => {
    if (!MOVES[event.code]) return;
    event.preventDefault();
    held.add(event.code);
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
  canvas.addEventListener('pointerdown', (event) => { if (event.button === 0) attack = true; });
  window.addEventListener('pointerup', () => { attack = false; });

  return {
    read() {
      let moveX = 0;
      let moveY = 0;
      for (const code of held) {
        moveX += MOVES[code][0];
        moveY += MOVES[code][1];
      }
      return { moveX, moveY, attack, aim: stage.toWorld(pointer) };
    },
  };
}
