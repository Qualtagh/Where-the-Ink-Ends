import { ALLY_HP, FACTION, HERO_HP, QUEST } from '../shared/constants.js';
import { GLYPH, glyphById } from '../shared/glyphs.js';
import { terrainAt } from '../shared/terrain.js';
import { PIXELS_PER_UNIT, screenToWorld } from './render.js';

const QUEST_CUE = Object.freeze({
  [QUEST.TAKE_KEY]: '🔑',
  [QUEST.OPEN_DOOR]: '🔒',
  [QUEST.EXTRACT]: '🏁',
  [QUEST.WON]: '🏁',
  [QUEST.LOST]: '💀',
});

export function createHud(root, options = {}) {
  const camera = options.camera ?? null;
  const canvas = options.canvas ?? null;
  const onRestart = options.onRestart ?? (() => window.location.reload());

  root.replaceChildren();
  const hearts = document.createElement('div');
  hearts.className = 'hud-hearts';
  const quest = document.createElement('div');
  quest.className = 'hud-quest';
  const caption = document.createElement('div');
  caption.className = 'hud-caption';
  caption.hidden = true;
  const overlay = document.createElement('div');
  overlay.className = 'hud-overlay';
  overlay.hidden = true;
  const outcome = document.createElement('div');
  outcome.className = 'hud-outcome';
  const restart = document.createElement('button');
  restart.type = 'button';
  restart.className = 'hud-restart';
  restart.title = 'Start a new run.';
  restart.textContent = '🔄';
  const restartRun = (event) => {
    event.stopPropagation();
    onRestart();
  };
  restart.addEventListener('click', restartRun);
  overlay.addEventListener('click', restartRun);
  overlay.append(outcome, restart);
  root.append(hearts, quest, caption, overlay);

  let pointerX = 0;
  let pointerY = 0;
  const onPointerMove = (event) => {
    if (!canvas) {
      pointerX = event.clientX;
      pointerY = event.clientY;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    pointerX = event.clientX - rect.left;
    pointerY = event.clientY - rect.top;
  };
  window.addEventListener('pointermove', onPointerMove);

  return {
    root,
    draw(world) {
      drawHearts(hearts, world);
      quest.textContent = QUEST_CUE[world.quest] ?? '';
      drawCaption(caption, world, pointerToWorld(pointerX, pointerY, camera), pointerX, pointerY);
      drawOverlay(overlay, outcome, world.quest);
    },
  };
}

function drawHearts(root, world) {
  root.replaceChildren();
  for (const entity of world.entities) {
    if (entity.faction !== FACTION.PLAYER) continue;
    const row = document.createElement('div');
    row.className = 'hud-heart-row';
    const face = document.createElement('span');
    face.className = 'hud-face';
    face.textContent = glyphById(entity.glyphId)?.character ?? '';
    row.append(face);
    const maxHp = entity.id === world.heroId ? HERO_HP : ALLY_HP;
    const filled = Math.max(0, Math.round(entity.hp));
    for (let i = 0; i < maxHp; i += 1) {
      const pip = document.createElement('span');
      pip.className = 'hud-pip';
      pip.textContent = i < filled ? glyphById(GLYPH.HEART).character : glyphById(GLYPH.HEART_EMPTY).character;
      row.append(pip);
    }
    root.append(row);
  }
}

function drawCaption(caption, world, point, screenX, screenY) {
  const hit = glyphUnder(world, point);
  if (!hit) {
    caption.hidden = true;
    return;
  }
  caption.hidden = false;
  caption.textContent = glyphById(hit.glyphId)?.character ?? '';
  caption.style.left = `${screenX + 16}px`;
  caption.style.top = `${screenY + 18}px`;
}

function drawOverlay(overlay, outcome, quest) {
  const ended = quest === QUEST.WON || quest === QUEST.LOST;
  overlay.hidden = !ended;
  if (!ended) return;
  outcome.textContent = quest === QUEST.WON ? '🏁' : '💀';
}

function glyphUnder(world, point) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const entity of world.entities) {
    const reach = (glyphById(entity.glyphId)?.size ?? 1) * 0.55;
    const distance = Math.hypot(entity.x - point.x, entity.y - point.y);
    if (distance <= reach && distance < nearestDistance) {
      nearest = entity;
      nearestDistance = distance;
    }
  }
  if (nearest) return nearest;
  return terrainAt(world, point.x, point.y);
}

function pointerToWorld(px, py, camera) {
  if (camera && typeof screenToWorld === 'function' && typeof camera.toWorld === 'function') {
    return screenToWorld(camera, px, py);
  }
  if (camera && typeof camera.toWorld === 'function') return camera.toWorld(px, py);
  const zoom = camera?.zoom ?? 1;
  const unit = PIXELS_PER_UNIT * zoom;
  return {
    x: (camera?.x ?? 0) + px / unit,
    y: (camera?.y ?? 0) + py / unit,
  };
}
