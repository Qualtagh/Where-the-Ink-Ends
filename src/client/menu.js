import { TEXT } from '../shared/texts.js';
import { element, iconButton, MARK, setHidden } from './icons.js';

export function createMenu(tooltip, gallery, beginAnew) {
  const explained = (button, text) => {
    tooltip.explain(button, () => ({ text }));
    return button;
  };
  const question = element(
    'div', 'question', element('span', 'words', TEXT.menu.question),
    iconButton('glyph', TEXT.menu.yes, beginAnew, MARK.YES),
    iconButton('glyph', TEXT.menu.no, () => setHidden(question, true), MARK.NO),
  );
  const fullScreen = explained(iconButton('glyph', TEXT.menu.fullScreen, toggleFullScreen, MARK.FULL_SCREEN), TEXT.menu.fullScreen);
  setHidden(fullScreen, !document.fullscreenEnabled);
  const anew = iconButton('glyph', TEXT.menu.anew, () => setHidden(question, !question.hidden), MARK.ANEW);
  const goBack = iconButton('glyph', TEXT.menu.moments, () => {
    close();
    gallery.open();
  }, MARK.RETURN);
  const choices = element('div', 'choices', fullScreen, explained(goBack, TEXT.menu.moments), element('div', 'anew', question, explained(anew, TEXT.menu.anew)));
  const close = () => {
    setHidden(choices, true);
    setHidden(question, true);
  };
  const toggle = () => {
    if (choices.hidden) setHidden(choices, false);
    else close();
  };
  const view = element('div', 'corner', explained(iconButton('glyph', TEXT.menu.menu, toggle, MARK.MENU), TEXT.menu.menu), choices);
  close();
  document.body.append(view);
  view.addEventListener('mousedown', (event) => event.preventDefault());
  window.addEventListener('pointerdown', ({ target }) => {
    if (!view.contains(target)) close();
  });

  return {
    close,
    add(button) {
      anew.parentElement.before(button);
    },
  };
}

function toggleFullScreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen({ navigationUI: 'hide' });
}
