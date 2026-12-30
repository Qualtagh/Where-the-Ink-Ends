import { element } from './icons.js';

const GAP = 7;
const EDGE = 6;

export function createTooltip() {
  const view = element('div', 'tooltip');
  view.hidden = true;
  document.body.append(view);
  let owner = null;
  let read = null;
  let shown = '';

  const hide = () => {
    shown = '';
    view.hidden = true;
  };
  const place = () => {
    const around = owner.getBoundingClientRect();
    const { width, height } = view.getBoundingClientRect();
    const left = clamp(around.left + (around.width - width) / 2, EDGE, window.innerWidth - width - EDGE);
    const above = around.top - height - GAP;
    const top = above < EDGE ? around.bottom + GAP : above;
    view.style.translate = `${Math.round(left)}px ${Math.round(top)}px`;
  };

  return {
    explain(target, readNote) {
      target.addEventListener('pointerenter', () => {
        owner = target;
        read = readNote;
        hide();
      });
      target.addEventListener('pointerleave', () => {
        if (owner !== target) return;
        owner = null;
        hide();
      });
    },
    update(silenced) {
      const note = !silenced && owner?.checkVisibility() ? read() : null;
      if (!note) {
        hide();
        return;
      }
      const content = JSON.stringify(note);
      if (content !== shown) {
        shown = content;
        view.replaceChildren(...describe(note));
        view.hidden = false;
      }
      place();
    },
  };
}

export function keycap(label) {
  return element('kbd', 'keycap', label);
}

function signedAmount(amount) {
  return element('span', amount < 0 ? 'loss' : 'gain', `${amount < 0 ? '−' : '+'}${Math.abs(amount)}`);
}

function describe({ text, amount, extra, effects = [], key }) {
  return [
    element('span', 'words', text),
    ...(amount === undefined ? [] : [element('span', 'own', String(amount))]),
    ...(extra ? [signedAmount(extra)] : []),
    ...effects.map((effect) => element('span', 'effect', element('span', 'glyph', effect.mark), signedAmount(effect.amount))),
    ...(key ? [keycap(key)] : []),
  ];
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}
