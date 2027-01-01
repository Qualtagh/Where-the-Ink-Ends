const GRID = 32;
const PULL_SOFTNESS = 0.012;

export const INK = '#15110e';

export const PALETTE = Object.freeze([
  '#1c1815', '#3a322b', '#6b6054', '#a39783', '#d9ceb4',
  '#5a3a28', '#8a5a38', '#b98a58', '#7a2f28', '#a8483a',
  '#c08a3a', '#56643a', '#7d8a52', '#34504a', '#4c6a7c', '#5d4a63',
]);

export const GRADE = Object.freeze({
  MUTED: Object.freeze({ pull: 0.72, chroma: 0.62, lightMin: 0.14, lightMax: 0.8 }),
  PALE: Object.freeze({ pull: 0.45, chroma: 0.72, lightMin: 0.3, lightMax: 0.93 }),
  VIVID: Object.freeze({ pull: 0.12, chroma: 0.98, lightMin: 0.2, lightMax: 0.94 }),
  // A chosen colour must stay recognisable, from ivory to obsidian.
  CHOSEN: Object.freeze({ pull: 0.15, chroma: 0.86, lightMin: 0.1, lightMax: 0.84 }),
  CHOSEN_PALE: Object.freeze({ pull: 0.1, chroma: 0.88, lightMin: 0.13, lightMax: 0.96 }),
});

const tables = new Map();

export function gradePixels(data, grade) {
  const table = tableFor(grade);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const at = cellIndex(data[i], data[i + 1], data[i + 2]) * 3;
    data[i] = table[at];
    data[i + 1] = table[at + 1];
    data[i + 2] = table[at + 2];
  }
}

export function gradeColour(rgb, grade, palette = PALETTE) {
  const source = toOklab(rgb);
  const target = blendTowardPalette(source, palette.map((hex) => toOklab(hexToRgb(hex))));
  const mix = (from, to) => from + (to - from) * grade.pull;
  const light = grade.lightMin + source[0] * (grade.lightMax - grade.lightMin);
  return fromOklab([
    light,
    mix(source[1], target[1]) * grade.chroma,
    mix(source[2], target[2]) * grade.chroma,
  ]);
}

export function hexToRgb(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

export function lightnessOf(hex) {
  return toOklab(hexToRgb(hex))[0];
}

export function shaded(hex, by) {
  const [light, a, b] = toOklab(hexToRgb(hex));
  return rgbToHex(fromOklab([Math.min(1, Math.max(0, light + by)), a, b]));
}

// Hue in degrees, the others from 0 to 1.
export function hslToHex({ hue, vividness, light }) {
  const reach = vividness * Math.min(light, 1 - light);
  return rgbToHex([0, 8, 4].map((offset) => {
    const turn = (offset + hue / 30) % 12;
    return 255 * (light - reach * Math.max(-1, Math.min(turn - 3, 9 - turn, 1)));
  }));
}

export function hexToHsl(hex) {
  const [red, green, blue] = hexToRgb(hex).map((value) => value / 255);
  const most = Math.max(red, green, blue);
  const spread = most - Math.min(red, green, blue);
  const light = most - spread / 2;
  if (spread === 0) return { hue: 0, vividness: 0, light };
  const sixth = most === red ? (green - blue) / spread : most === green ? 2 + (blue - red) / spread : 4 + (red - green) / spread;
  return { hue: (sixth * 60 + 360) % 360, vividness: spread / (1 - Math.abs(2 * light - 1)), light };
}

export function rgbToHex(rgb) {
  return `#${rgb.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;
}

export function mixHex(from, to, amount) {
  const end = hexToRgb(to);
  const [r, g, b] = hexToRgb(from).map((value, i) => Math.round(value + (end[i] - value) * amount));
  return (r << 16) | (g << 8) | b;
}

function blendTowardPalette(lab, swatches) {
  let total = 0;
  const sum = [0, 0, 0];
  for (const swatch of swatches) {
    const distance = 0.35 * (lab[0] - swatch[0]) ** 2
      + (lab[1] - swatch[1]) ** 2
      + (lab[2] - swatch[2]) ** 2;
    const weight = Math.exp(-distance / PULL_SOFTNESS) + 1e-9;
    total += weight;
    for (let i = 0; i < 3; i += 1) sum[i] += swatch[i] * weight;
  }
  return sum.map((value) => value / total);
}

function tableFor(grade) {
  if (tables.has(grade)) return tables.get(grade);
  const table = new Uint8ClampedArray(GRID ** 3 * 3);
  const step = 255 / (GRID - 1);
  for (let r = 0; r < GRID; r += 1) {
    for (let g = 0; g < GRID; g += 1) {
      for (let b = 0; b < GRID; b += 1) {
        table.set(gradeColour([r * step, g * step, b * step], grade), ((r * GRID + g) * GRID + b) * 3);
      }
    }
  }
  tables.set(grade, table);
  return table;
}

function cellIndex(r, g, b) {
  const cell = (value) => Math.round((value * (GRID - 1)) / 255);
  return (cell(r) * GRID + cell(g)) * GRID + cell(b);
}

function toOklab(rgb) {
  const [r, g, b] = rgb.map((value) => {
    const unit = value / 255;
    return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([light, a, b]) {
  const l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (light - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((value) => {
    const unit = Math.min(1, Math.max(0, value));
    return 255 * (unit <= 0.0031308 ? unit * 12.92 : 1.055 * unit ** (1 / 2.4) - 0.055);
  });
}
