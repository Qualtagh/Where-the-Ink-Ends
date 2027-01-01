import { TEXT } from '../shared/texts.js';
import { element, iconButton, MARK, setHidden, write } from './icons.js';
import { inviteTo } from './net/game-code.js';

const COPIED_MS = 1500;

// The code by which others find the game of this host.
export function createInvitation({ root, signal }, tooltip) {
  const code = element('output', 'code');
  const state = element('p', 'notice');
  const copy = iconButton('glyph', TEXT.company.copy, async () => {
    try {
      await navigator.clipboard.writeText(inviteTo(code.textContent, location));
      write(state, TEXT.company.copied);
      setTimeout(() => write(state, ''), COPIED_MS);
    } catch (error) {
      console.warn('The link cannot be copied.', error);
      prompt(TEXT.company.copy, inviteTo(code.textContent, location));
    }
  }, MARK.COPY);
  tooltip.explain(copy, () => ({ text: TEXT.company.copy }));
  const close = () => setHidden(view, true);
  const view = element('section', 'invitation', element('div', 'pass', code, copy), state);
  code.setAttribute('aria-label', TEXT.company.code);
  root.append(view);
  window.addEventListener('pointerdown', ({ target }) => {
    if (!view.contains(target)) close();
  }, { signal });
  window.addEventListener('keydown', close, { signal });
  return {
    open: () => setHidden(view, false),
    close,
    show({ code: current, isOpen }) {
      write(code, current);
      copy.disabled = !isOpen;
      write(state, isOpen ? '' : TEXT.company.opening);
    },
  };
}
