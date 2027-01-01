import { element } from './icons.js';

// A part of the page that is taken away whole, with everything in it that listens to the window.
export function openScene() {
  const closing = new AbortController();
  const root = element('div', 'scene');
  document.body.append(root);
  return {
    root,
    signal: closing.signal,
    close() {
      closing.abort();
      root.remove();
    },
  };
}
