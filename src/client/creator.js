import { PARTY } from '../shared/kinds.js';
import { BEARDS, COLOURS, FACES, GENDERS, HAIRCUTS, LONGEST_NAME, pickOne, properName, randomLook } from '../shared/looks.js';
import { TEXT } from '../shared/texts.js';
import { createCanvas } from './art/bake.js';
import { bakePart, hairName, headName, portraitName } from './art/library.js';
import { partsOf } from './draw/figures.js';
import { drawFigure } from './figure-picture.js';
import { element, fitted, iconButton, imageOf, MARK, setHidden } from './icons.js';

const FIGURE = Object.freeze({ width: 480, height: 620 });
const OPTION_PX = 128;
const HERO = PARTY.find(({ kind }) => kind === 'hero');
const GENDER_MARK = Object.freeze({ woman: MARK.WOMAN, man: MARK.MAN, neither: MARK.NEITHER });
// Each tab chooses a shape, a colour or both, and every one is a field of the look.
const TABS = Object.freeze([
  { name: 'face', mark: MARK.FACE, shape: 'face', options: FACES, labels: TEXT.creator.faces },
  { name: 'haircut', mark: MARK.HAIR, shape: 'haircut', options: HAIRCUTS, labels: TEXT.creator.haircuts, colour: 'hair' },
  { name: 'beard', mark: MARK.BEARD, shape: 'beard', options: BEARDS, labels: TEXT.creator.beards },
  { name: 'eyes', mark: MARK.EYES, colour: 'eyes' },
  { name: 'skin', mark: MARK.SKIN, colour: 'skin' },
]);

// Shows the choice of a name and a look, and gives both once the player begins, or null when they go back.
export function createCreator(tooltip, { canGoBack }) {
  return new Promise((resolve) => {
    let look = randomLook(pickOne(GENDERS));
    let isNameTyped = false;
    const explained = (button, text) => {
      tooltip.explain(button, () => ({ text }));
      return button;
    };
    const figure = createCanvas(FIGURE.width, FIGURE.height);
    figure.className = 'likeness';
    const name = element('input', 'name');
    Object.assign(name, { type: 'text', maxLength: LONGEST_NAME, autocomplete: 'off', spellcheck: false });
    name.setAttribute('aria-label', TEXT.creator.name);
    const suggestName = () => {
      name.value = pickOne(TEXT.heroNames[look.gender].filter((other) => other !== name.value));
      isNameTyped = false;
      begin.disabled = false;
    };
    const change = (changes) => {
      look = { ...look, ...changes };
      show();
    };
    const finish = () => {
      if (begin.disabled) return;
      view.remove();
      resolve({ name: properName(name.value), look });
    };
    const goBack = () => {
      view.remove();
      resolve(null);
    };
    const back = explained(iconButton('glyph dice', TEXT.title.back, goBack, MARK.BACK), TEXT.title.back);
    setHidden(back, !canGoBack);
    const begin = explained(iconButton('glyph begin', TEXT.creator.begin, finish, MARK.YES), TEXT.creator.begin);
    name.addEventListener('input', () => {
      isNameTyped = properName(name.value) !== '';
      begin.disabled = !isNameTyped;
    });
    name.addEventListener('keydown', ({ key, isComposing }) => {
      if (key === 'Enter' && !isComposing) finish();
    });
    const dice = (label, roll) => explained(iconButton('glyph dice', label, roll, MARK.RANDOM), label);
    const nameDice = dice(TEXT.creator.randomName, suggestName);
    const lookDice = dice(TEXT.creator.randomLook, () => change(randomLook(look.gender)));
    const genders = GENDERS.map((gender) => {
      const label = TEXT.creator.genders[gender];
      const button = explained(iconButton('glyph gender', label, () => {
        if (gender === look.gender) return;
        change({ gender });
        if (!isNameTyped) suggestName();
      }, GENDER_MARK[gender]), label);
      return { gender, button };
    });
    const pages = TABS.map((tab) => createPage(tab, tooltip, change));
    let open = pages[0];
    const tabs = pages.map((page) => explained(iconButton('glyph tab', page.label, () => {
      open = page;
      show();
    }, page.mark), page.label));
    const show = () => {
      const own = [hairName(look), headName(look)];
      drawFigure(figure, partsOf({ ...HERO, look }), (part) => (own.includes(part) ? bakePart(part) : imageOf(part)));
      for (const { gender, button } of genders) button.classList.toggle('chosen', gender === look.gender);
      pages.forEach((page, i) => {
        tabs[i].classList.toggle('chosen', page === open);
        setHidden(page.view, page !== open);
      });
      open.show(look);
    };
    const view = element(
      'section', 'creator',
      element(
        'div', 'folio',
        element('div', 'sitter', figure, element('div', 'genders', ...genders.map(({ button }) => button), lookDice)),
        element('div', 'choosing', element('div', 'naming', back, name, nameDice, begin), element('div', 'tabs', ...tabs), ...pages.map((page) => page.view)),
      ),
    );
    suggestName();
    show();
    document.body.append(view);
  });
}

function createPage({ name, mark, shape, options = [], labels, colour }, tooltip, change) {
  const label = TEXT.creator.tabs[name];
  const buttons = options.map((option) => {
    const button = iconButton('option', labels[option], () => change({ [shape]: option }));
    tooltip.explain(button, () => ({ text: labels[option] }));
    return { option, button };
  });
  const swatches = (COLOURS[colour] ?? []).map((hex) => {
    const button = iconButton('swatch', TEXT.creator.colour(hex), () => change({ [colour]: hex }));
    button.style.background = hex;
    return { hex, button };
  });
  let drawn = '';
  const view = element('div', 'page', element('div', 'swatches', ...swatches.map(({ button }) => button)), element('div', 'options', ...buttons.map(({ button }) => button)));
  setHidden(view.firstChild, !colour);
  return {
    label,
    mark,
    view,
    show(look) {
      for (const { hex, button } of swatches) button.classList.toggle('chosen', hex === look[colour]);
      for (const { option, button } of buttons) button.classList.toggle('chosen', option === look[shape]);
      const rest = JSON.stringify({ ...look, [shape]: null });
      if (!shape || drawn === rest) return;
      drawn = rest;
      for (const { option, button } of buttons) button.replaceChildren(fitted(bakePart(portraitName({ ...look, [shape]: option })), OPTION_PX));
    },
  };
}
