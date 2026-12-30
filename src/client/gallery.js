import { element, iconButton, MARK, setHidden } from './icons.js';

const AGO = new Intl.RelativeTimeFormat('en', { numeric: 'auto', style: 'short' });
const UNITS = Object.freeze([['day', 86_400], ['hour', 3600], ['minute', 60]]);

// Usable without a world, so that a world that cannot be opened can be left for an earlier moment of it.
export function createGallery(tooltip, moments, returnTo) {
  let keeper = null;
  const shelf = element('div', 'shelf');
  const close = () => setHidden(view, true);
  const fill = () => {
    const newestFirst = moments.list().reverse();
    const inOrder = [...newestFirst.filter(({ kept }) => kept), ...newestFirst.filter(({ kept }) => !kept)];
    shelf.replaceChildren(
      ...(keeper && moments.canKeep() ? [createKeepButton()] : []),
      ...inOrder.map(createCard),
    );
  };
  const createKeepButton = () => {
    const button = iconButton('moment keep glyph', 'Keep this moment', () => {
      keeper.record({ kept: true });
      fill();
    }, MARK.KEEP);
    tooltip.explain(button, () => ({ text: 'Keep this moment' }));
    return button;
  };
  const createCard = ({ id, at, kept, picture }) => {
    const image = element('img', 'picture');
    image.src = picture;
    image.alt = '';
    const age = ageOf(at);
    const back = iconButton('back', `Return to the moment ${age}`, () => {
      const text = moments.textOf(id);
      // The present is marked too, so that a return can itself be taken back.
      keeper?.record();
      returnTo(text);
    }, image, element('span', 'age', age));
    tooltip.explain(back, () => ({ text: 'Return to this moment' }));
    const card = element('div', 'moment', back);
    if (!kept) return card;
    const forget = iconButton('forget glyph', 'Forget this moment', () => {
      moments.remove(id);
      fill();
    }, MARK.NO);
    tooltip.explain(forget, () => ({ text: 'Forget this moment' }));
    card.classList.add('kept');
    card.append(forget);
    return card;
  };
  const view = element('section', 'gallery', shelf, iconButton('glyph leave', 'Go on playing', close, MARK.NO));
  close();
  document.body.append(view);
  window.addEventListener('pointerdown', ({ target }) => {
    if (!view.contains(target)) close();
  });
  window.addEventListener('keydown', ({ code }) => {
    if (code === 'Escape') close();
  });

  return {
    isOpen: () => !view.hidden,
    open() {
      fill();
      setHidden(view, false);
    },
    keepWith(createdKeeper) {
      keeper = createdKeeper;
    },
  };
}

function ageOf(at) {
  const seconds = (Date.now() - at) / 1000;
  const [unit, length] = UNITS.find(([, each]) => seconds >= each) ?? ['minute', 60];
  return AGO.format(-Math.floor(seconds / length), unit).replace('this minute', 'just now');
}
