import { ALLY_HP, FACTION, HERO_HP, QUEST, ROLE } from '../shared/constants.js';
import { GLYPH, glyphById } from '../shared/glyphs.js';
import { questCue } from '../shared/quest.js';
import { entityById } from '../shared/world.js';
import { PIXELS_PER_UNIT } from './render.js';

export function createHud(root, options = {}) {
  const camera = options.camera ?? null;
  const canvas = options.canvas ?? null;
  const onRestart = options.onRestart ?? (() => window.location.reload());
  const partyIds = new Set();

  root.replaceChildren();
  const hearts = document.createElement('div');
  hearts.className = 'hud-hearts';
  const quest = document.createElement('div');
  quest.className = 'hud-quest';
  const select = createSelectMarks();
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
  const fps = document.createElement('div');
  fps.className = 'hud-fps';
  const fpsMeter = { frames: 0, start: performance.now() };
  root.append(hearts, quest, select, overlay, fps);

  return {
    root,
    draw(world) {
      drawHearts(hearts, world, partyIds);
      quest.textContent = questCue(world);
      drawOverlay(overlay, outcome, world.quest);
      drawSelect(select, world, camera, canvas, overlay);
      drawFps(fps, fpsMeter);
    },
  };
}

const FPS_WINDOW_MS = 500;

function drawFps(root, meter) {
  meter.frames += 1;
  const now = performance.now();
  const elapsed = now - meter.start;
  if (elapsed < FPS_WINDOW_MS) return;
  root.textContent = `${Math.round((meter.frames * 1000) / elapsed)} fps`;
  meter.frames = 0;
  meter.start = now;
}

function createSelectMarks() {
  const select = document.createElement('div');
  select.className = 'hud-select';
  select.hidden = true;
  for (const corner of ['nw', 'ne', 'sw', 'se']) {
    const mark = document.createElement('span');
    mark.className = `hud-select-corner hud-select-${corner}`;
    select.append(mark);
  }
  return select;
}

function drawHearts(root, world, partyIds) {
  root.replaceChildren();
  for (const entity of world.entities) {
    if (entity.faction === FACTION.PLAYER) partyIds.add(entity.id);
  }
  for (const entity of world.entities) {
    if (livingPartyMember(entity)) {
      root.append(livingHeartRow(entity, world));
      continue;
    }
    if (deadAlly(entity, world, partyIds)) root.append(deadAllyRow());
  }
}

function livingPartyMember(entity) {
  return entity.faction === FACTION.PLAYER && entity.hp > 0;
}

function deadAlly(entity, world, partyIds) {
  return partyIds.has(entity.id)
    && entity.id !== world.heroId
    && (entity.hp <= 0 || glyphById(entity.glyphId)?.role === ROLE.CORPSE);
}

function livingHeartRow(entity, world) {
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
  return row;
}

function deadAllyRow() {
  const row = document.createElement('div');
  row.className = 'hud-heart-row';
  const skull = document.createElement('span');
  skull.className = 'hud-face hud-skull';
  skull.textContent = glyphById(GLYPH.CORPSE).character;
  row.append(skull);
  return row;
}

function drawSelect(select, world, camera, canvas, overlay) {
  const selected = entityById(world, world.selectedId);
  const show = Boolean(
    selected
    && selected.id !== world.heroId
    && selected.hp > 0
    && selected.faction === FACTION.PLAYER
    && camera
    && typeof camera.toScreen === 'function'
    && overlay.hidden,
  );
  select.hidden = !show;
  if (!show) return;
  const size = glyphById(selected.glyphId)?.size ?? 1;
  const unit = PIXELS_PER_UNIT * (camera.zoom ?? 1);
  const box = size * unit * 1.85;
  const screen = camera.toScreen(selected.x, selected.y);
  const rect = canvas?.getBoundingClientRect();
  select.style.width = `${box}px`;
  select.style.height = `${box}px`;
  select.style.left = `${(rect?.left ?? 0) + screen.x}px`;
  select.style.top = `${(rect?.top ?? 0) + screen.y}px`;
}

function drawOverlay(overlay, outcome, quest) {
  const ended = quest === QUEST.WON || quest === QUEST.LOST;
  overlay.hidden = !ended;
  if (!ended) return;
  outcome.textContent = quest === QUEST.WON ? '🏁' : '💀';
}
