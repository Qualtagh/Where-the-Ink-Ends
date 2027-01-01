import { Text } from 'pixi.js';
import { heroOf } from '../../shared/players.js';
import { FONT } from '../art/fonts.js';
import { heightOf } from './figures.js';

const LINE = Object.freeze({ fontPx: 48, size: 0.5, leastPx: 15 });
const INK = 0x140c08;
const PARCHMENT = 0xf3d58c;
const GAP = 0.35;

// The names of the other players, above whoever each of them plays now.
export function createNames(stage, world, player) {
  const labels = new Map();
  return () => {
    const others = world.players.filter((other) => other !== player);
    for (const [other, label] of labels) {
      if (others.includes(other)) continue;
      label.destroy();
      labels.delete(other);
    }
    for (const other of others) {
      if (!labels.has(other)) labels.set(other, createLabel(stage, heroOf(other).name));
      const label = labels.get(other);
      const { kind, x, y } = other.hero;
      label.scale.set(Math.max(LINE.size, LINE.leastPx / stage.unit) / LINE.fontPx);
      label.position.set(x, y - heightOf(kind) - GAP);
    }
  };
}

function createLabel(stage, name) {
  const label = new Text({
    text: name, anchor: { x: 0.5, y: 1 },
    style: { fontFamily: [FONT.SANS, FONT.EMOJI], fontSize: LINE.fontPx, fill: PARCHMENT, stroke: { color: INK, width: 8, join: 'round' } },
  });
  stage.effects.addChild(label);
  return label;
}
