import { firesOf } from '../shared/gate.js';
import { landAt, terrainAt } from '../shared/map.js';
import { forEachNear } from '../shared/crowd.js';
import { bakeText, context, createCanvas } from './art/bake.js';
import { FONT } from './art/fonts.js';
import { portraitOf } from './draw/figures.js';
import { toneOf } from './draw/ground.js';
import { element, imageOf, setHidden } from './icons.js';

const SIZE = 400;
const REACH = 21;
const UNIT = SIZE / (REACH * 2);
const REDRAWN_EVERY = 0.2;
const HEAD = 3.4;
const LANDMARKS = Object.freeze({ pine: 2.6, oak: 2.6, deadTree: 2.6, ancientTree: 3.6, rock: 1.6, tent: 3 });
const BRICK = '#8a5a3c';
const TILES = Object.freeze({ wall: BRICK, cliff: '#8d8475', secretDoor: '#8d8475', door: '#c08a3a' });
const HERO = '#a8322a';
const FRIEND = '#5a3a28';

// The land around the hero, on a map that has to be found or bought first.
export function createChart(world, player) {
  const canvas = createCanvas(SIZE, SIZE);
  const ctx = context(canvas);
  const view = element('div', 'chart', canvas);
  const lands = new Map();
  const marks = new Map();
  let age = Infinity;
  const mark = (glyph, colour) => {
    const key = glyph + colour;
    if (!marks.has(key)) marks.set(key, bakeText(glyph, { family: FONT.SYMBOLS, colour }));
    return marks.get(key);
  };
  const groundOf = (land) => {
    if (!lands.has(land)) lands.set(land, paintGround(land, mark));
    return lands.get(land);
  };
  const draw = () => {
    const { hero } = player;
    const land = landAt(hero.y);
    const put = (image, x, y, height) => {
      const tall = height * UNIT;
      const wide = (image.width / image.height) * tall;
      ctx.drawImage(image, (x - hero.x + REACH) * UNIT - wide / 2, (y - hero.y + REACH) * UNIT - tall / 2, wide, tall);
    };
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(groundOf(land), (land.left - hero.x + REACH) * UNIT, (land.top - hero.y + REACH) * UNIT);
    const landmarks = [];
    forEachNear(world.propCrowd, hero.x, hero.y, REACH * Math.SQRT2, (prop) => {
      if (prop.unseen || prop.blanked) return;
      if (TILES[prop.kind]) put(mark('■', TILES[prop.kind]), prop.x, prop.y, 1);
      else if (LANDMARKS[prop.kind]) landmarks.push(prop);
    });
    for (const { kind, x, y } of landmarks.sort((a, b) => a.y - b.y)) put(imageOf(kind), x, y, LANDMARKS[kind]);
    for (const { x, y } of firesOf(world)) put(imageOf('fire'), x, y, HEAD);
    for (const person of world.folk) if (!person.away && !person.blanked) put(imageOf(portraitOf(person)), person.x, person.y, HEAD);
    for (const member of world.party) if (member !== hero) put(mark(member.player.hero === member ? '✦' : '●', FRIEND), member.x, member.y, member.player.hero === member ? 2.4 : 1.4);
    put(mark('✦', HERO), hero.x, hero.y, 3);
  };
  return {
    view,
    update(seconds) {
      setHidden(view, !player.bag.map);
      age += seconds;
      if (view.hidden || age < REDRAWN_EVERY) return;
      age = 0;
      draw();
    },
  };
}

function paintGround({ left, top, right, bottom }, mark) {
  const canvas = createCanvas((right - left) * UNIT, (bottom - top) * UNIT);
  const ctx = context(canvas);
  for (let y = top; y < bottom; y += 1) {
    for (let x = left; x < right; x += 1) {
      ctx.drawImage(mark('■', toneOf(terrainAt(x + 0.5, y + 0.5), 'day')), (x - left) * UNIT, (y - top) * UNIT, UNIT + 1, UNIT + 1);
    }
  }
  return canvas;
}
