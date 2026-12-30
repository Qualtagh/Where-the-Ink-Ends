import { element, iconButton, MARK, setHidden } from './icons.js';

export function createMenu(tooltip, gallery, beginAnew) {
  const explained = (button, text) => {
    tooltip.explain(button, () => ({ text }));
    return button;
  };
  const question = element(
    'div', 'question', element('span', 'words', 'Begin a new world and lose this one?'),
    iconButton('glyph', 'Begin a new world', beginAnew, MARK.YES),
    iconButton('glyph', 'Keep this world', () => setHidden(question, true), MARK.NO),
  );
  const fullScreen = explained(iconButton('glyph', 'Full screen', toggleFullScreen, MARK.FULL_SCREEN), 'Full screen');
  setHidden(fullScreen, !document.fullscreenEnabled);
  const anew = iconButton('glyph', 'Begin a new world', () => setHidden(question, !question.hidden), MARK.ANEW);
  const goBack = iconButton('glyph', 'Return to an earlier moment', () => {
    close();
    gallery.open();
  }, MARK.RETURN);
  const choices = element('div', 'choices', fullScreen, explained(goBack, 'Return to an earlier moment'), element('div', 'anew', question, explained(anew, 'Begin a new world')));
  const close = () => {
    setHidden(choices, true);
    setHidden(question, true);
  };
  const toggle = () => {
    if (choices.hidden) setHidden(choices, false);
    else close();
  };
  const view = element('div', 'corner', explained(iconButton('glyph', 'Menu', toggle, MARK.MENU), 'Menu'), choices);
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
