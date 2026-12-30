import { COMMAND } from '../src/shared/commands.js';
import { createGrid, fillCells } from '../src/shared/grid.js';
import { FOES, PARTY } from '../src/shared/kinds.js';
import { step } from '../src/shared/simulation.js';

export const FRAME = 1 / 60;

export function wholeParty({ x, y }) {
  return PARTY.map(({ kind }, slot) => ({ kind, x: x + (slot - 2) * 1.3, y: y + (slot % 2) * 0.9 }));
}

export function openMap({ width = 40, height = 20, walls = [], nests = [], turrets = [], sentries = [], chambers = [], places = [{ name: 'here', props: [], sentries, chambers }], props = [], folk = [], fires = [], party = wholeParty({ x: 5, y: 10 }), strangers = [], strays = [] } = {}) {
  const grid = createGrid(width, height);
  for (const [left, top, right, bottom] of walls) fillCells(grid, grid.solid, left, top, right, bottom);
  return { width, height, grid, props: [...props, ...turrets.map((spot) => ({ kind: 'turret', ...spot }))], folk, fires, nests, places, party, strangers, strays, camp: { x: 5, y: 10 } };
}

export function addFoe(world, kind, x, y, changes = {}) {
  const foe = {
    ...FOES[kind], kind, x, y, id: world.nextId, nest: { x, y, health: 1, left: 0 }, maxHealth: FOES[kind].health,
    interest: 60, vx: 0, vy: 0, aim: 0, cooldown: 0, swing: 0, hurt: 0, ...changes,
  };
  world.nextId += 1;
  world.foes.push(foe);
  return foe;
}

export function run(world, seconds, commands = []) {
  const events = [];
  step(world, FRAME, commands);
  events.push(...world.events);
  for (let time = FRAME; time < seconds; time += FRAME) {
    step(world, FRAME);
    events.push(...world.events);
  }
  return events;
}

export function steer(changes) {
  return { type: COMMAND.STEER, steering: { moveX: 0, moveY: 0, aimX: 39, aimY: 10, attack: false, second: false, ...changes } };
}

export function aloneWith(world, ...kinds) {
  world.party = world.party.filter(({ kind }) => kinds.includes(kind));
  return world.party;
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
