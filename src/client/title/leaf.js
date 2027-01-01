import { TEXT } from '../../shared/texts.js';
import { element, iconButton, MARK, setHidden } from '../icons.js';

// A page to choose something on. Gives what was chosen once it is.
export function showLeaf(className, build) {
  return new Promise((resolve) => {
    const finish = (chosen) => {
      view.remove();
      resolve(chosen);
    };
    const view = element('section', 'title', element('div', `folio leaf ${className}`, ...build(finish)));
    document.body.append(view);
    view.querySelector('input')?.focus();
  });
}

export function explained(tooltip, button, text) {
  tooltip.explain(button, () => ({ text }));
  return button;
}

export function backButton(tooltip, goBack) {
  return explained(tooltip, iconButton('glyph goBack', TEXT.title.back, goBack, MARK.BACK), TEXT.title.back);
}

// A card that can be removed for good, which is asked about first.
export function removable(tooltip, card, label, remove) {
  const answer = (mark, text, act) => explained(tooltip, iconButton('glyph', text, act, mark), text);
  const sure = element('div', 'sure', answer(MARK.YES, TEXT.title.yes, remove), answer(MARK.NO, TEXT.title.no, () => setHidden(sure, true)));
  setHidden(sure, true);
  card.append(answer(MARK.NO, label, () => setHidden(sure, false)), sure);
  card.querySelector(':scope > button:last-of-type').classList.add('forget');
  return card;
}
