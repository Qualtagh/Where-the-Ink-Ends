import { TEXT } from '../shared/texts.js';
import { context, createCanvas } from './art/bake.js';
import { hexToHsl, hslToHex } from './art/colour.js';
import { element, iconButton } from './icons.js';

const FIELD = Object.freeze({ width: 180, height: 60 });
const STRIP = Object.freeze({ width: 180, height: 1 });

// Ready colours, and a field of every hue from light to dark with a strip that makes it duller or more vivid.
export function createColourPicker({ colours, pick }) {
  let mixed = { hue: 0, vividness: 0, light: 0 };
  const choose = (next, isSettled) => {
    mixed = next;
    show();
    pick(hslToHex(mixed), isSettled);
  };
  const swatches = colours.map((hex) => {
    const button = iconButton('swatch', TEXT.creator.colour(hex), () => choose(hexToHsl(hex), true));
    button.style.background = hex;
    return { hex, button };
  });
  const field = createPad('field', FIELD, ({ x, y }, isSettled) => choose({ ...mixed, hue: x * 359, light: 1 - y }, isSettled));
  const strip = createPad('strip', STRIP, ({ x }, isSettled) => choose({ ...mixed, vividness: x }, isSettled));
  const show = () => {
    const { hue, vividness, light } = mixed;
    const hex = hslToHex(mixed);
    for (const { hex: own, button } of swatches) button.classList.toggle('chosen', own === hex);
    field.show({ x: hue / 359, y: 1 - light }, hex, (x, y) => ({ hue: x * 359, vividness, light: 1 - y }));
    strip.show({ x: vividness, y: 0.5 }, hex, (x) => ({ hue, vividness: x, light }));
  };
  return {
    swatches: element('div', 'swatches', ...swatches.map(({ button }) => button)),
    mixer: element('div', 'mixer', field.view, strip.view),
    show(hex) {
      // A colour that came from the field keeps its hue even where it has turned black, white or grey.
      if (hex !== hslToHex(mixed)) mixed = hexToHsl(hex);
      show();
    },
  };
}

function createPad(className, { width, height }, pick) {
  const canvas = createCanvas(width, height);
  const dot = element('div', 'dot');
  const view = element('div', `pad ${className}`, canvas, dot);
  const ctx = context(canvas);
  const follow = (event, isSettled) => {
    const box = view.getBoundingClientRect();
    pick({ x: share(event.clientX - box.left, box.width), y: share(event.clientY - box.top, box.height) }, isSettled);
  };
  view.addEventListener('pointerdown', (event) => {
    view.setPointerCapture(event.pointerId);
    follow(event, false);
  });
  view.addEventListener('pointermove', (event) => {
    if (view.hasPointerCapture(event.pointerId)) follow(event, false);
  });
  view.addEventListener('pointerup', (event) => follow(event, true));
  return {
    view,
    show({ x, y }, colour, colourAt) {
      const image = ctx.createImageData(width, height);
      for (let row = 0; row < height; row += 1) {
        for (let column = 0; column < width; column += 1) {
          const hex = hslToHex(colourAt(column / (width - 1), height > 1 ? row / (height - 1) : 0));
          image.data.set([Number.parseInt(hex.slice(1, 3), 16), Number.parseInt(hex.slice(3, 5), 16), Number.parseInt(hex.slice(5), 16), 255], (row * width + column) * 4);
        }
      }
      ctx.putImageData(image, 0, 0);
      dot.style.left = `${x * 100}%`;
      dot.style.top = `${y * 100}%`;
      dot.style.background = colour;
    },
  };
}

function share(value, whole) {
  return Math.max(0, Math.min(1, value / whole));
}
