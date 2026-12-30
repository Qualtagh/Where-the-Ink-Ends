import { texture } from '../art/library.js';
import { createCanvas, context } from '../art/bake.js';

const PORTRAIT_PX = 72;
const LIFE_MARKS = 8;

export function createPanel(party, stage) {
  const panel = document.createElement('div');
  panel.className = 'look-party';
  const rows = party.map((member) => {
    const row = document.createElement('div');
    const life = document.createElement('span');
    row.append(portrait(member.looks.head ?? member.looks.glyph), life);
    panel.append(row);
    return { member, row, life };
  });
  const sky = document.createElement('button');
  sky.className = 'look-sky';
  sky.title = 'Switch between day and night';
  sky.addEventListener('click', () => { stage.night = !stage.night; });
  document.body.append(panel, sky);

  return {
    update() {
      sky.textContent = stage.night ? '☾' : '☼';
      for (const { member, row, life } of rows) {
        const filled = Math.ceil((Math.max(0, member.health) / member.maxHealth) * LIFE_MARKS);
        const text = '▰'.repeat(filled) + '▱'.repeat(LIFE_MARKS - filled);
        if (life.textContent !== text) life.textContent = text;
        row.classList.toggle('look-fallen', member.health <= 0);
      }
    },
  };
}

function portrait(name) {
  const source = texture(name).source.resource;
  const canvas = createCanvas(PORTRAIT_PX, PORTRAIT_PX);
  const scale = PORTRAIT_PX / Math.max(source.width, source.height);
  const width = source.width * scale;
  const height = source.height * scale;
  context(canvas).drawImage(source, (PORTRAIT_PX - width) / 2, (PORTRAIT_PX - height) / 2, width, height);
  return canvas;
}
