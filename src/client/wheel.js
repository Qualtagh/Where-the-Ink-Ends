import { COMMAND } from '../shared/commands.js';
import { portraitOf } from './draw/figures.js';
import { element, MARK, picture } from './icons.js';

const SPOKE_LENGTH = 104;
const HALF_SIZE = 150;
const HUB_RADIUS = 38;
const STILL_REACH = 8;
const DOWN = Math.PI / 2;

export function createWheel(world) {
  const wheel = element('div', 'wheel');
  wheel.hidden = true;
  document.body.append(wheel);

  let start = null;
  let centre = null;
  let order = null;
  let hub = null;
  let spokes = [];
  let highlighted = null;

  const highlight = (choice) => {
    highlighted?.view.classList.remove('highlighted');
    highlighted = choice;
    highlighted.view.classList.add('highlighted');
  };
  const choiceAt = (x, y) => {
    const awayX = x - centre.x;
    const awayY = y - centre.y;
    if (Math.hypot(awayX, awayY) < HUB_RADIUS) return hub;
    const turn = Math.round((Math.atan2(awayY, awayX) - DOWN) / turnBetween(spokes));
    return spokes[(turn + spokes.length) % spokes.length];
  };

  return {
    isOpen: () => !wheel.hidden,
    open(x, y, slots, givenOrder) {
      order = givenOrder;
      start = { x, y };
      centre = { x: keepInside(x, window.innerWidth), y: keepInside(y, window.innerHeight) };
      hub = createChoice(mark(MARK.EVERYONE), slots);
      spokes = [
        { ...createChoice(mark(MARK.CALL_BACK), slots), recalls: true },
        ...slots.map((slot) => createCompanionChoice(world.party[slot], slot)),
      ];
      arrange(spokes);
      wheel.replaceChildren(element('div', 'ring'), hub.view, ...spokes.map(({ view }) => view));
      wheel.style.translate = `${centre.x}px ${centre.y}px`;
      highlight(hub);
      wheel.hidden = false;
    },
    point(x, y) {
      const still = highlighted === hub && Math.hypot(x - start.x, y - start.y) < STILL_REACH;
      if (!still) highlight(choiceAt(x, y));
    },
    choose() {
      wheel.hidden = true;
      const { slots, recalls } = highlighted;
      return recalls ? { type: COMMAND.FOLLOW, slots } : { ...order, slots };
    },
    close() {
      wheel.hidden = true;
    },
  };
}

function createChoice(icon, slots) {
  return { view: element('div', 'choice', icon), slots };
}

function createCompanionChoice(member, slot) {
  const choice = createChoice(picture(portraitOf(member.kind)), [slot]);
  choice.view.classList.toggle('fallen', member.health <= 0);
  choice.view.append(element('span', 'name', member.name));
  return choice;
}

function mark(character) {
  return element('span', 'glyph', character);
}

function arrange(spokes) {
  spokes.forEach(({ view }, i) => {
    const angle = DOWN + i * turnBetween(spokes);
    view.style.left = `${Math.cos(angle) * SPOKE_LENGTH}px`;
    view.style.top = `${Math.sin(angle) * SPOKE_LENGTH}px`;
  });
}

function turnBetween(spokes) {
  return (Math.PI * 2) / spokes.length;
}

function keepInside(value, length) {
  return Math.max(HALF_SIZE, Math.min(length - HALF_SIZE, value));
}
