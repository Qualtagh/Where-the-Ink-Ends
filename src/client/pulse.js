const EVERY_MS = 40;
const SOURCE = `setInterval(() => postMessage(null), ${EVERY_MS});`;

// Goes on while the page is hidden, when the browser draws no frames and holds its own timers back.
export function keepPulse(signal, beat) {
  const url = URL.createObjectURL(new Blob([SOURCE], { type: 'text/javascript' }));
  const worker = new Worker(url);
  URL.revokeObjectURL(url);
  let last = performance.now();
  worker.addEventListener('message', () => {
    const now = performance.now();
    if (document.hidden) beat((now - last) / 1000);
    last = now;
  });
  signal.addEventListener('abort', () => worker.terminate());
}
