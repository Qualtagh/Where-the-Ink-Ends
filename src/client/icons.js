import { context, createCanvas } from './art/bake.js';
import { dayName, hasDayLook, texture } from './art/library.js';

const SHARPNESS = 2;

export const MARK = Object.freeze({
  ATTACK: '✛', USE: '👆', FETCH: '✋', HOLD: '⚑', STRIKE: '⚔', CALL_BACK: '👣', EVERYONE: '👥',
  SLOW: '⏳', BAG: '🎒', DAY: '☼', NIGHT: '☾',
});

export function picture(name, size) {
  const source = texture(hasDayLook(name) ? dayName(name) : name).source.resource;
  const pixels = size * SHARPNESS;
  const canvas = createCanvas(pixels, pixels);
  const scale = pixels / Math.max(source.width, source.height);
  const width = source.width * scale;
  const height = source.height * scale;
  context(canvas).drawImage(source, (pixels - width) / 2, (pixels - height) / 2, width, height);
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  return canvas;
}

export function element(tag, className, ...children) {
  const result = document.createElement(tag);
  result.className = className;
  result.append(...children);
  return result;
}

export function iconButton(className, title, press, ...children) {
  const button = element('button', className, ...children);
  button.title = title;
  button.addEventListener('mousedown', keepFocus);
  button.addEventListener('click', press);
  return button;
}

export function write(target, text) {
  if (target.textContent !== text) target.textContent = text;
}

export function setHidden(target, hidden) {
  if (target.hidden !== hidden) target.hidden = hidden;
}

function keepFocus(event) {
  event.preventDefault();
}
