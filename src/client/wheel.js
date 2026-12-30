import { COMMAND } from '../shared/commands.js';
import { portraitOf } from './draw/figures.js';
import { element, MARK, picture } from './icons.js';

const SPOKE_LENGTH = 92;
const HALF_SIZE = 136;
const HUB_RADIUS = 38;
const STILL_REACH = 8;
const PORTRAIT = 60;
const DOWN = Math.PI / 2;

export function createWheel(world, companions) {
  const hub = createChoice(element('span', 'glyph', MARK.EVERYONE), { type: COMMAND.SELECT, slots: companions });
  const spokes = [
    createChoice(element('span', 'glyph', MARK.CALL_BACK), { type: COMMAND.FOLLOW, slots: companions }),
    ...companions.map((slot) => createChoice(
      picture(portraitOf(world.party[slot].kind), PORTRAIT),
      { type: COMMAND.SELECT, slots: [slot] },
      world.party[slot],
    )),
  ];
  const spokeAngle = (Math.PI * 2) / spokes.length;
  spokes.forEach(({ view }, i) => {
    const angle = DOWN + i * spokeAngle;
    view.style.left = `${Math.cos(angle) * SPOKE_LENGTH}px`;
    view.style.top = `${Math.sin(angle) * SPOKE_LENGTH}px`;
  });
  const choices = [hub, ...spokes];
  const wheel = element('div', 'wheel', ...choices.map(({ view }) => view));
  wheel.hidden = true;
  document.body.append(wheel);

  let start = null;
  let centre = null;
  let highlighted = hub;

  const highlight = (choice) => {
    highlighted.view.classList.remove('highlighted');
    highlighted = choice;
    highlighted.view.classList.add('highlighted');
  };
  const choiceAt = (x, y) => {
    const awayX = x - centre.x;
    const awayY = y - centre.y;
    if (Math.hypot(awayX, awayY) < HUB_RADIUS) return hub;
    const turn = Math.round((Math.atan2(awayY, awayX) - DOWN) / spokeAngle);
    return spokes[(turn + spokes.length) % spokes.length];
  };

  return {
    isOpen: () => !wheel.hidden,
    open(x, y) {
      start = { x, y };
      centre = { x: keepInside(x, window.innerWidth), y: keepInside(y, window.innerHeight) };
      wheel.style.translate = `${centre.x}px ${centre.y}px`;
      for (const { view, member } of spokes) view.classList.toggle('fallen', member?.health <= 0);
      highlight(hub);
      wheel.hidden = false;
    },
    point(x, y) {
      const still = highlighted === hub && Math.hypot(x - start.x, y - start.y) < STILL_REACH;
      if (!still) highlight(choiceAt(x, y));
    },
    choose() {
      wheel.hidden = true;
      return highlighted.command;
    },
    close() {
      wheel.hidden = true;
    },
  };
}

function createChoice(icon, command, member) {
  return { view: element('div', 'choice', icon), command, member };
}

function keepInside(value, length) {
  return Math.max(HALF_SIZE, Math.min(length - HALF_SIZE, value));
}
