import { isStanding } from './combat.js';
import { firesOf, isFleeing, isSettled } from './gate.js';
import { cellAt } from './grid.js';
import { UNREACHED } from './flow.js';
import { FOE_PAUSE, FOES } from './kinds.js';
import { carriedLight } from './light.js';
import { knows } from './skills.js';
import { hash } from './noise.js';

export const SKY = Object.freeze({ day: 600, night: 300 });
const HAVEN = 20;
const OUTING = Object.freeze({ first: 15, pause: 60, from: 24, tries: 12 });
const PATIENCE = 14;

export function turnSky(world) {
  world.night = !world.night;
  world.skyLeft = world.night ? SKY.night : SKY.day;
  world.untilOuting = OUTING.first;
}

export function isHaven(world, { x, y }) {
  return firesOf(world).some((fire) => Math.hypot(fire.x - x, fire.y - y) < HAVEN);
}

export function isRoamer({ nest, post, raids, storms }) {
  return !nest && !post && !raids && !storms;
}

export function passNight(world, dt) {
  world.skyLeft -= dt;
  if (world.skyLeft <= 0) turnSky(world);
  if (!world.night || !world.map.isWild || isFleeing(world) || isSettled(world)) return;
  world.untilOuting -= dt;
  if (world.untilOuting > 0) return;
  world.untilOuting = OUTING.pause;
  if (world.foes.some(isRoamer)) return;
  const wanderers = world.players.filter(({ hero }) => isStanding(hero) && !isHaven(world, hero));
  if (wanderers.length > 0) sendOut(world, wanderers[world.nextId % wanderers.length]);
}

// Bats come to a light that moves about, and panthers to those who walk without one.
function sendOut(world, player) {
  const people = player.party.filter(isStanding);
  const isLightCarried = people.some((member) => carriedLight(member) > 0);
  const kind = isLightCarried ? 'bat' : 'panther';
  if (kind === 'panther' && knows(player, 'nightKin')) return;
  const count = isLightCarried ? 2 + people.length : Math.ceil(people.length / 2);
  const spot = edgeOfSight(world, player);
  if (!spot) return;
  for (let i = 0; i < count; i += 1) {
    world.foes.push({
      ...FOES[kind], kind, id: world.nextId, x: spot.x + (i % 2) * 0.7, y: spot.y + Math.floor(i / 2) * 0.7, maxHealth: FOES[kind].health, interest: PATIENCE,
      vx: 0, vy: 0, aim: 0, cooldown: FOE_PAUSE, swing: 0, hurt: 0,
    });
    world.nextId += 1;
  }
}

function edgeOfSight(world, { hero, heroFlow }) {
  const { grid, width, height } = world.map;
  const start = hash(world.nextId, 31) * Math.PI * 2;
  for (let i = 0; i < OUTING.tries; i += 1) {
    const angle = start + (i / OUTING.tries) * Math.PI * 2;
    const spot = { x: hero.x + Math.cos(angle) * OUTING.from, y: hero.y + Math.sin(angle) * OUTING.from };
    if (spot.x < 1 || spot.y < 1 || spot.x > width - 2 || spot.y > height - 2 || isHaven(world, spot)) continue;
    if (heroFlow.costs[cellAt(grid, spot.x, spot.y)] !== UNREACHED) return spot;
  }
  return null;
}
