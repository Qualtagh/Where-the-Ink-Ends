import { context, createCanvas } from './art/bake.js';
import { dayName, hasDayLook, texture } from './art/library.js';

const PICTURE_PX = 144;
const CELL_PICTURE_PX = 88;

export const MARK = Object.freeze({
  ATTACK: '✛', AUTO_ATTACK: '⚔', MENU: '☰', FULL_SCREEN: '🗖', ANEW: '🔄', KEEP: '🔖', RETURN: '📖', YES: '✔', NO: '✖', USE: '👆', STAY: '⚓', CALL_BACK: '📯',
  LEAVE: '🚪', INVITE: '💌', COPY: '📋', NEW: '✚', SINGLE: '🧑', HOST: '🏕', JOIN: '🤝',
  SNEAK: '🤫', BAG: '🎒', DAY: '☀', NIGHT: '🌙', ATTACK_STAT: '⚔', DEFENCE_STAT: '🛡', SPEED_STAT: '🪽', SKILLS: '🌳', CHAIN: '┃', POINT: '◆', RANDOM: '🎲', FACE: '🙂', HAIR: '💇', BEARD: '🧔', EYES: '👁', SKIN: '🖐', WOMAN: '👩', MAN: '👨', NEITHER: '🧑', BACK: '⯇', ONWARD: '⯈',
});

export function imageOf(name) {
  return texture(hasDayLook(name) ? dayName(name) : name).source.resource;
}

export function picture(name, size = PICTURE_PX) {
  return fitted(imageOf(name), size);
}

export function fitted(source, size) {
  const canvas = createCanvas(size, size);
  const scale = size / Math.max(source.width, source.height);
  const width = source.width * scale;
  const height = source.height * scale;
  context(canvas).drawImage(source, (size - width) / 2, (size - height) / 2, width, height);
  return canvas;
}

export function element(tag, className, ...children) {
  const result = document.createElement(tag);
  result.className = className;
  result.append(...children);
  return result;
}

export function iconButton(className, label, press, ...children) {
  const button = element('button', className, ...children);
  button.setAttribute('aria-label', label);
  button.addEventListener('click', press);
  return button;
}

export function createCell(className, emptyMark = '') {
  const icon = element('span', 'icon');
  const count = element('span', 'count');
  const view = element('div', `cell ${className}`, element('span', 'emptyMark glyph', emptyMark), icon, count);
  let shown = null;
  return {
    view,
    show(item, { amount = 0, dim = false, worn = false } = {}) {
      if (item !== shown) {
        shown = item;
        icon.replaceChildren(...(item ? [picture(item, CELL_PICTURE_PX)] : []));
        view.classList.toggle('filled', item !== null);
      }
      write(count, amount > 1 ? String(amount) : '');
      view.classList.toggle('dim', dim);
      view.classList.toggle('worn', worn);
    },
  };
}

export function write(target, text) {
  if (target.textContent !== text) target.textContent = text;
}

export function setHidden(target, hidden) {
  if (target.hidden !== hidden) target.hidden = hidden;
}

export function setShare(target, share) {
  const value = share.toFixed(2);
  if (target.style.getPropertyValue('--share') !== value) target.style.setProperty('--share', value);
}
