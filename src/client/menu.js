import { TEXT } from '../shared/texts.js';
import { element, iconButton, MARK, setHidden } from './icons.js';

// Only the host and whoever plays alone may begin anew or go back to an earlier moment.
export function createMenu({ root, signal }, tooltip, { leave, gallery, beginAnew }) {
  const explained = (button, text) => {
    tooltip.explain(button, () => ({ text }));
    return button;
  };
  const fullScreen = explained(iconButton('glyph', TEXT.menu.fullScreen, toggleFullScreen, MARK.FULL_SCREEN), TEXT.menu.fullScreen);
  setHidden(fullScreen, !document.fullscreenEnabled);
  const choices = element('div', 'choices', fullScreen);
  const questions = [];
  const close = () => {
    for (const part of [choices, ...questions]) setHidden(part, true);
  };
  const add = (button) => choices.append(button);
  // Asked before what can't be taken back.
  const addWithQuestion = (mark, label, words, act) => {
    const question = element(
      'div', 'question', element('span', 'words', words.question),
      iconButton('glyph', words.yes, act, MARK.YES),
      iconButton('glyph', words.no, () => setHidden(question, true), MARK.NO),
    );
    questions.push(question);
    add(element('div', 'asking', question, explained(iconButton('glyph', label, () => setHidden(question, !question.hidden), mark), label)));
  };
  if (gallery) {
    add(explained(iconButton('glyph', TEXT.menu.moments, () => {
      close();
      gallery.open();
    }, MARK.RETURN), TEXT.menu.moments));
  }
  if (beginAnew) addWithQuestion(MARK.ANEW, TEXT.menu.anew, TEXT.menu.anewQuestion, beginAnew);
  add(explained(iconButton('glyph', TEXT.menu.leave, leave, MARK.LEAVE), TEXT.menu.leave));
  const toggle = () => {
    if (choices.hidden) setHidden(choices, false);
    else close();
  };
  const view = element('div', 'corner', explained(iconButton('glyph', TEXT.menu.menu, toggle, MARK.MENU), TEXT.menu.menu), choices);
  close();
  root.append(view);
  view.addEventListener('mousedown', (event) => event.preventDefault());
  window.addEventListener('pointerdown', ({ target }) => {
    if (!view.contains(target)) close();
  }, { signal });

  return {
    close,
    add(button) {
      fullScreen.after(button);
    },
  };
}

function toggleFullScreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen({ navigationUI: 'hide' });
}
