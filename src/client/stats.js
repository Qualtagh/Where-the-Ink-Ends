import { canWear, outfitWith, statsOf } from '../shared/gear.js';
import { isGear, ITEMS, PLACE } from '../shared/items.js';
import { element, MARK } from './icons.js';

const PIP = '◆';
const PIP_COUNT = 10;
const STATS = Object.freeze([
  { name: 'attack', label: 'Attack', mark: MARK.ATTACK_STAT, perPip: 2.4, points: 1 },
  { name: 'defence', label: 'Defence', mark: MARK.DEFENCE_STAT, perPip: 0.06, points: 100 },
  { name: 'speed', label: 'Speed', mark: MARK.SPEED_STAT, perPip: 0.8, points: 1 },
]);

export function createStats(tooltip) {
  let current = null;
  const rows = STATS.map(({ name, label, mark, perPip, points }) => {
    const layers = Object.fromEntries(['empty', 'own', 'worn', 'gained', 'lost'].map((layer) => [layer, element('span', `pips ${layer}`, PIP.repeat(PIP_COUNT))]));
    const view = element('div', 'stat', element('span', 'glyph', mark), element('span', 'scale', ...Object.values(layers)));
    tooltip.explain(view, () => {
      const { own, total } = current[name];
      return { text: label, amount: inPoints(own, points), extra: inPoints(total - own, points) };
    });
    return {
      view,
      show(before, after) {
        const kept = Math.min(before.total, after.total);
        const bare = Math.min(after.own, kept);
        const reveal = (layer, from, to) => fill(layers[layer], from / perPip, to / perPip);
        reveal('own', 0, bare);
        reveal('worn', bare, kept);
        reveal('gained', kept, after.total);
        reveal('lost', after.total, Math.max(before.total, after.own));
      },
    };
  });
  return {
    view: element('div', 'stats', ...rows.map(({ view }) => view)),
    show(member, tried) {
      current = statsOf(member);
      const next = tried && isWearable(member, tried) ? statsOf(member, outfitWith(member, tried)) : current;
      rows.forEach((row, i) => row.show(current[STATS[i].name], next[STATS[i].name]));
    },
  };
}

export function isWorn({ weapon, gear }, item) {
  return weapon === item || Object.values(gear).includes(item);
}

export function isWearable(member, item) {
  return isGear(item) && canWear(member, item);
}

export function noteOn(member, item, key) {
  return { text: ITEMS[item].label, effects: isWearable(member, item) ? effectsOf(member, item) : [], key };
}

function effectsOf(member, item) {
  const worn = isWorn(member, item);
  if (worn && ITEMS[item].place === PLACE.HAND) return [];
  const before = statsOf(member, worn ? outfitWithout(member, item) : undefined);
  const after = statsOf(member, worn ? undefined : outfitWith(member, item));
  return STATS
    .map(({ name, mark, points }) => ({ mark, amount: inPoints(after[name].total - before[name].total, points) }))
    .filter(({ amount }) => amount !== 0);
}

function outfitWithout({ weapon, gear }, item) {
  return { weapon, gear: Object.fromEntries(Object.entries(gear).filter(([, worn]) => worn !== item)) };
}

function inPoints(value, points) {
  return Math.round(value * points * 10) / 10;
}

function fill(layer, from, to) {
  const start = Math.min(PIP_COUNT, from);
  const end = Math.max(start, Math.min(PIP_COUNT, to));
  const clip = `inset(-3px ${percent(PIP_COUNT - end)} -3px ${percent(start)})`;
  if (layer.dataset.clip === clip) return;
  layer.dataset.clip = clip;
  layer.style.clipPath = clip;
}

function percent(pips) {
  return `${((pips / PIP_COUNT) * 100).toFixed(1)}%`;
}
