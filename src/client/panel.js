import { ORDER } from '../shared/commands.js';
import { SLOW_SECONDS } from '../shared/simulation.js';
import { context, createCanvas } from './art/bake.js';
import { dayName, texture } from './art/library.js';
import { portraitOf } from './draw/figures.js';

const PORTRAIT_PX = 72;
const LIFE_MARKS = 8;
const TASK_MARK = Object.freeze({ [ORDER.FOLLOW]: '', [ORDER.HOLD]: '⚑', [ORDER.STRIKE]: '⚔' });

export function createPanel(world, stage, controls) {
  const panel = document.createElement('div');
  panel.className = 'party';
  const rows = world.party.map((member, slot) => {
    const row = document.createElement('button');
    row.className = 'member';
    row.title = slot === 0 ? 'Choose everyone (Q)' : `Choose (${slot}), then right-click to order, F to call back`;
    const life = document.createElement('span');
    life.className = 'life';
    const task = document.createElement('span');
    task.className = 'task';
    row.append(portrait(portraitOf(member.kind)), life, task);
    row.addEventListener('click', () => {
      controls.choose(slot);
      row.blur();
    });
    panel.append(row);
    return { member, row, life, task };
  });
  const sky = document.createElement('button');
  sky.className = 'sky';
  sky.title = 'Switch between day and night';
  sky.addEventListener('click', () => {
    stage.night = !stage.night;
    sky.blur();
  });
  const slow = document.createElement('div');
  slow.className = 'slow';
  slow.textContent = '⏳';
  document.body.append(panel, sky, slow);

  return {
    update() {
      write(sky, stage.night ? '☾' : '☼');
      slow.style.opacity = world.slowLeft > 0 ? 0.35 + (world.slowLeft / SLOW_SECONDS) * 0.65 : 0;
      for (const { member, row, life, task } of rows) {
        const filled = Math.ceil((member.health / member.maxHealth) * LIFE_MARKS);
        write(life, '▰'.repeat(filled) + '▱'.repeat(LIFE_MARKS - filled));
        write(task, TASK_MARK[member.order.type]);
        row.classList.toggle('chosen', member === world.hero || member.selected);
        row.classList.toggle('fallen', member.health <= 0);
      }
    },
  };
}

function write(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function portrait(name) {
  const source = texture(dayName(name)).source.resource;
  const canvas = createCanvas(PORTRAIT_PX, PORTRAIT_PX);
  const scale = PORTRAIT_PX / Math.max(source.width, source.height);
  const width = source.width * scale;
  const height = source.height * scale;
  context(canvas).drawImage(source, (PORTRAIT_PX - width) / 2, (PORTRAIT_PX - height) / 2, width, height);
  return canvas;
}
