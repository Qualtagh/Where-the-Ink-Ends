import { MOST_PLAYERS } from '../../shared/players.js';
import { progressOf } from '../../shared/skills.js';
import { TEXT } from '../../shared/texts.js';
import { ageOf } from '../age.js';
import { portraitOf } from '../draw/figures.js';
import { element, iconButton, MARK, picture, write } from '../icons.js';
import { CODE_LENGTH, properCode } from '../net/game-code.js';
import { backButton, explained, removable, showLeaf } from './leaf.js';

export const MODE = Object.freeze({ SINGLE: 'single', HOST: 'host', JOIN: 'join' });
export const BACK = null;
export const NEW = 'new';

const MODES = Object.freeze([{ mode: MODE.SINGLE, mark: MARK.SINGLE }, { mode: MODE.HOST, mark: MARK.HOST }, { mode: MODE.JOIN, mark: MARK.JOIN }]);

// Gives a profile, or NEW to create one.
export function chooseProfile(tooltip, profiles) {
  return showLeaf('characters', (choose) => {
    const shelf = element('div', 'shelf');
    const fill = () => {
      const all = profiles.list();
      if (all.length === 0) choose(NEW);
      shelf.replaceChildren(...all.map((profile) => removable(tooltip, element(
        'div', 'moment character',
        iconButton('back', TEXT.title.play(profile.name), () => choose(profile), portraitFor(profile), element('span', 'age', profile.name)),
        explained(tooltip, element('span', 'level', String(progressOf(profile).level)), TEXT.progress.level),
      ), TEXT.title.removeCharacter, () => {
        profiles.remove(profile.id);
        fill();
      })), newCard(tooltip, TEXT.title.newCharacter, () => choose(NEW)));
    };
    fill();
    return [shelf];
  });
}

export function chooseMode(tooltip, profile, notice = '') {
  return showLeaf('modes', (choose) => [
    element('header', 'heading', backButton(tooltip, () => choose(BACK)), portraitFor(profile), element('span', 'words', profile.name)),
    element('div', 'ways', ...MODES.map(({ mode, mark }) => iconButton('mode', TEXT.title[mode], () => choose(mode), element('span', 'glyph', mark), element('span', 'words', TEXT.title[mode])))),
    element('p', 'notice', notice),
  ]);
}

// Gives the id of a saved game, or NEW to begin one.
export function chooseSavedGame(tooltip, games, profile) {
  return showLeaf('games', (choose) => {
    const shelf = element('div', 'shelf');
    const fill = () => {
      const all = games.list();
      if (all.length === 0) choose(NEW);
      shelf.replaceChildren(newCard(tooltip, TEXT.title.newGame, () => choose(NEW)), ...all.map((game) => {
        const { id, at, heroes, picture: source } = game;
        const view = element('img', 'picture');
        if (source) view.src = source;
        view.alt = '';
        const age = ageOf(at);
        const hasPlace = heroes.length < MOST_PLAYERS || heroes.some(({ profileId }) => profileId === profile.id);
        const resume = iconButton('back', TEXT.title.continue(age), () => choose(id), view, element('span', 'heads', ...heroes.map(({ look }) => portraitFor({ look }))), element('span', 'age', age));
        resume.disabled = !hasPlace;
        if (!hasPlace) explained(tooltip, resume, TEXT.title.noSlot);
        return removable(tooltip, element('div', 'moment game', resume), TEXT.title.removeGame, () => {
          games.remove(id);
          fill();
        });
      }));
    };
    fill();
    return [element('header', 'heading', backButton(tooltip, () => choose(BACK))), shelf];
  });
}

// Stays until the game answers, and says why it does not. Gives what connecting gave.
export function joinByCode(tooltip, { invited, connect }) {
  return showLeaf('joining', (choose) => {
    const code = element('input', 'name code');
    Object.assign(code, { type: 'text', value: invited, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false });
    code.setAttribute('aria-label', TEXT.title.code);
    code.placeholder = TEXT.title.code;
    const notice = element('p', 'notice');
    let attempt = null;
    const check = () => { go.disabled = attempt !== null || code.value.length !== CODE_LENGTH; };
    const join = async () => {
      if (go.disabled) return;
      const current = {};
      attempt = current;
      check();
      write(notice, TEXT.title.connecting);
      try {
        const connected = await connect(code.value, () => attempt === current);
        if (attempt === current) choose(connected);
      } catch (error) {
        if (attempt !== current) return;
        attempt = null;
        check();
        write(notice, TEXT.failures[error.code]);
      }
    };
    const go = explained(tooltip, iconButton('glyph begin', TEXT.title.connect, join, MARK.YES), TEXT.title.connect);
    code.addEventListener('input', () => {
      code.value = properCode(code.value);
      check();
    });
    code.addEventListener('keydown', ({ key }) => { if (key === 'Enter') join(); });
    check();
    if (invited) join();
    return [
      element('header', 'heading', backButton(tooltip, () => {
        attempt = null;
        choose(BACK);
      })),
      element('div', 'naming', code, go), notice,
    ];
  });
}

function portraitFor({ look }) {
  return picture(portraitOf({ kind: 'hero', look }));
}

function newCard(tooltip, label, act) {
  return explained(tooltip, iconButton('moment keep glyph', label, act, MARK.NEW), label);
}
