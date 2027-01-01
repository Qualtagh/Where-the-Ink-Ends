import { context, createCanvas, repaint, trim, withOutline } from './bake.js';
import { GRADE, gradePixels, hexToRgb, lightnessOf, mixHex, shaded } from './colour.js';
import { HEAD_SHAPES } from './head-shapes.js';

// In the units of the font, upwards from the line that letters stand on. Every head fills the same frame, so that no haircut changes the size of a face.
const FRAME = Object.freeze({ left: -60, right: 1335, top: 1010, bottom: -560 });
const CHIN = -212;
const PIXELS_PER_UNIT = 0.16;
const OUTLINE = 5;
const DARK_SKIN = 0.42;
const DARK_HAIR = 0.3;
const INSIDE_OF_MOUTH = '#3a120f';
const TONGUE = '#d9625c';
const PALE_LIPS = '#d99a8a';
const DARK_LIPS = '#5a1c16';
const WHITE = '#f6f1e7';
const PUPIL = '#0d0a09';
const EYE = Object.freeze({ white: 1.42, iris: 1, pupil: 0.5, glint: 0.2, glintLift: 0.32 });
const LIP_ROOM = 46;
const LINE_WIDTH = 10;
const STUBBLE = 0.34;
// A beard ends at the ears, where the hair begins.
const SIDEBURNS = Object.freeze({ from: 250, to: 360 });
const GOATEE = Object.freeze({ x: 638, y: -60, width: 205, height: 200 });

// What each beard is made of, and how it is trimmed.
const BEARDS = Object.freeze({
  stubble: { shape: 'full', alpha: STUBBLE },
  moustache: { shape: 'moustache' },
  goatee: { shape: 'full', isChinOnly: true },
  full: { shape: 'full' },
  pointed: { shape: 'pointed' },
  long: { shape: 'long' },
});

const CROWN = 913;
// Clothes reach up to here. Hair that hangs lower lies behind them, while the chin and the beard stay before them.
const COLLAR = 48;
// Rows of pixels shared by both parts of the hair, so that nothing shows between them.
const SEAM = 4;

// Where the frame stands when the face is as tall as the given height.
export function frameFor(height) {
  const unit = height / (CROWN - CHIN);
  return { height: (FRAME.top - FRAME.bottom) * unit, drop: (CHIN - FRAME.bottom) * unit };
}

export function hasHangingHair({ haircut }) {
  return HEAD_SHAPES.hair[haircut].back.length > 0;
}

// The head as it is worn over clothes: without the hair that hangs below the collar.
export function bakeHeadOverClothes(look, light) {
  const whole = bakeHead(look, light);
  if (!hasHangingHair(look)) return whole;
  const collar = collarOn(whole);
  const result = createCanvas(whole.width, whole.height);
  const ctx = context(result);
  copyRows(ctx, whole, 0, collar);
  copyRows(ctx, bakeHead({ ...look, haircut: 'bald' }, light), collar, whole.height);
  return result;
}

// What the head above leaves out, in the same frame.
export function bakeHangingHair(look, light) {
  const whole = bakeHead(look, light);
  const result = createCanvas(whole.width, whole.height);
  copyRows(context(result), whole, collarOn(whole) - SEAM, whole.height);
  return result;
}

function collarOn({ height }) {
  return Math.round(OUTLINE + ((FRAME.top - COLLAR) / (FRAME.top - FRAME.bottom)) * (height - OUTLINE * 2));
}

function copyRows(ctx, source, from, to) {
  ctx.drawImage(source, 0, from, source.width, to - from, 0, from, source.width, to - from);
}

export function bakeHead(look, { isDay, rim, trimmed = false }) {
  const canvas = createCanvas((FRAME.right - FRAME.left) * PIXELS_PER_UNIT, (FRAME.top - FRAME.bottom) * PIXELS_PER_UNIT);
  const ctx = context(canvas);
  ctx.setTransform(PIXELS_PER_UNIT, 0, 0, -PIXELS_PER_UNIT, -FRAME.left * PIXELS_PER_UNIT, FRAME.top * PIXELS_PER_UNIT);
  drawHead(ctx, look);
  const grade = isDay ? GRADE.CHOSEN_PALE : GRADE.CHOSEN;
  repaint(canvas, (data) => gradePixels(data, grade));
  return withOutline(trimmed ? trim(canvas) : canvas, OUTLINE, rim);
}

function drawHead(ctx, look) {
  const colours = coloursOf(look);
  const draw = (shapes) => drawShapes(ctx, shapes, colours);
  const hair = HEAD_SHAPES.hair[look.haircut];
  const face = HEAD_SHAPES.faces[look.face];
  draw(hair.back);
  draw(HEAD_SHAPES.ears);
  draw(hair.sides);
  draw(HEAD_SHAPES.face);
  const beard = BEARDS[look.beard];
  if (beard) {
    drawBeard(ctx, beard, colours);
    drawLips(ctx, face.mouth, colours.skin);
  }
  if (face.opened) drawLips(ctx, face.mouth, colours.line, LINE_WIDTH);
  draw(face.mouth);
  if (beard?.shape === 'moustache') drawBeard(ctx, beard, colours);
  draw(HEAD_SHAPES.nose);
  drawEyes(ctx, face.eyes ?? HEAD_SHAPES.eyes, colours);
  draw(face.brows ?? HEAD_SHAPES.brows[look.gender]);
  draw(hair.front);
}

function coloursOf({ skin, hair, eyes }) {
  const isDark = lightnessOf(skin) < DARK_SKIN;
  const isDarkHair = lightnessOf(hair) < DARK_HAIR;
  return {
    skin,
    skinShade: shaded(skin, isDark ? 0.09 : -0.12),
    line: isDark ? blend(shaded(skin, 0.3), PALE_LIPS, 0.3) : blend(shaded(skin, -0.34), DARK_LIPS, 0.3),
    hair,
    hairLight: shaded(hair, isDarkHair ? 0.11 : 0.08),
    hairDark: shaded(hair, isDarkHair ? 0.05 : -0.1),
    brow: browColour(skin, hair),
    iris: eyes,
    depth: INSIDE_OF_MOUTH,
    tongue: TONGUE,
    white: WHITE,
  };
}

function blend(from, to, amount) {
  return `#${mixHex(from, to, amount).toString(16).padStart(6, '0')}`;
}

// Brows are as dark as the hair, unless they would be lost on the skin.
function browColour(skin, hair) {
  const between = lightnessOf(hair) - lightnessOf(skin);
  if (Math.abs(between) > 0.16) return hair;
  return shaded(hair, lightnessOf(skin) < DARK_SKIN ? 0.2 : -0.2);
}

function drawShapes(ctx, shapes, colours) {
  for (const shape of shapes) drawShape(ctx, shape, colours);
}

function drawShape(ctx, { d, role, matrix, gradient, stops }, colours) {
  ctx.save();
  if (gradient) {
    ctx.transform(...matrix);
    const fill = gradient.length === 6 ? ctx.createRadialGradient(...gradient) : ctx.createLinearGradient(...gradient);
    for (const [offset, name, alpha] of stops) fill.addColorStop(offset, `rgb(${hexToRgb(colours[name]).join(' ')} / ${alpha})`);
    ctx.fillStyle = fill;
  } else {
    ctx.fillStyle = colours[role];
  }
  ctx.fill(new Path2D(d));
  ctx.restore();
}

function drawEyes(ctx, shapes, colours) {
  for (const shape of shapes) {
    if (shape.oval) drawEye(ctx, shape, colours.iris);
    else drawShape(ctx, shape, colours);
  }
}

// A wide eye has whites and glints of its own.
function drawEye(ctx, { role, oval: [x, y, width, height] }, iris) {
  const isWide = role === 'wideEye';
  const fill = (share, colour, lift = 0) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(x + lift * width, y + lift * height, width * share, height * share, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  if (!isWide) fill(EYE.white, WHITE);
  fill(EYE.iris, iris);
  fill(EYE.pupil, PUPIL);
  if (!isWide) fill(EYE.glint, WHITE, EYE.glintLift);
}

// Leaves room around the mouth, so that it is seen in a beard of any colour.
function drawLips(ctx, mouth, colour, width = LIP_ROOM) {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineJoin = 'round';
  ctx.lineWidth = width;
  for (const { d } of mouth) ctx.stroke(new Path2D(d));
  ctx.restore();
}

function drawBeard(ctx, { shape, alpha = 1, isChinOnly = false }, colours) {
  const { hair, bare } = HEAD_SHAPES.beards[shape];
  const layer = createCanvas(ctx.canvas.width, ctx.canvas.height);
  const beard = context(layer);
  beard.setTransform(ctx.getTransform());
  drawShapes(beard, hair, colours);
  beard.globalCompositeOperation = 'destination-out';
  drawShapes(beard, bare, colours);
  const fade = beard.createLinearGradient(0, SIDEBURNS.from, 0, SIDEBURNS.to);
  fade.addColorStop(0, '#0000');
  fade.addColorStop(1, '#000');
  beard.fillStyle = fade;
  beard.fillRect(FRAME.left, SIDEBURNS.from, FRAME.right - FRAME.left, FRAME.top - SIDEBURNS.from);
  if (isChinOnly) {
    beard.globalCompositeOperation = 'destination-in';
    beard.fillStyle = '#000';
    beard.beginPath();
    beard.ellipse(GOATEE.x, GOATEE.y, GOATEE.width, GOATEE.height, 0, 0, Math.PI * 2);
    beard.fill();
  }
  ctx.save();
  ctx.resetTransform();
  ctx.globalAlpha = alpha;
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
}
