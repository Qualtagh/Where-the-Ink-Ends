import { isSame, LIVE, OWN_FACTS, roundTo, WORLD_FACTS } from './live.js';
import { writeSave } from './save.js';

// Farther than any screen shows.
const WITHIN = 34;

// Tells one guest about the world: first all of it, and then whatever has changed since the last time.
export function createFeed(world, player, survey) {
  const known = Object.fromEntries(Object.keys(LIVE).map((kind) => [kind, new Map()]));
  const told = { world: {}, own: {} };
  let events = [];

  const isNear = ({ x, y }) => Math.hypot(x - player.hero.x, y - player.hero.y) < WITHIN;
  const compareThings = (kind, { write, isLocal }, news) => {
    const things = known[kind];
    const seen = survey.seen[kind];
    for (const [id, { thing, now }] of seen) {
      if (isLocal && !isNear(thing)) continue;
      const before = things.get(id);
      if (before === now) continue;
      things.set(id, now);
      // Of a kind with no way to write it down there are never more than the whole world began with.
      if (!before && !write) continue;
      if (!before) (news.born[kind] ??= []).push(write(thing));
      else (news.changed[kind] ??= []).push([id, ...now.flatMap((value, i) => (isSame(value, before[i]) ? [] : [i, value]))]);
    }
    for (const id of things.keys()) {
      const view = seen.get(id);
      if (view && !(isLocal && !isNear(view.thing))) continue;
      things.delete(id);
      (news.gone[kind] ??= []).push(id);
    }
  };
  const compareFacts = (name, readers, source) => {
    const changed = {};
    for (const [fact, read] of Object.entries(readers)) {
      const text = JSON.stringify(read(source) ?? null);
      if (told[name][fact] === text) continue;
      told[name][fact] = text;
      changed[fact] = JSON.parse(text);
    }
    return changed;
  };
  const takeNews = () => {
    const news = { world: compareFacts('world', WORLD_FACTS, world), own: compareFacts('own', OWN_FACTS, player), born: {}, changed: {}, gone: {} };
    for (const [kind, rules] of Object.entries(LIVE)) compareThings(kind, rules, news);
    const justGone = new Set(Object.values(news.gone).flat());
    const isKnown = (thing) => justGone.has(thing.id) || world.hearths.includes(thing) || Object.values(known).some((things) => things.has(thing.id));
    news.events = events.filter((event) => isWorthTelling(event, isNear, isKnown)).map((event) => mapValues(event, encode));
    events = [];
    return news;
  };

  return {
    // All of the world, to be followed by the news.
    wholeWorld() {
      survey.look();
      takeNews();
      for (const name of Object.keys(told)) told[name] = {};
      return writeForGuest(world, player, known);
    },
    note(happened) {
      events.push(...happened);
    },
    takeNews,
  };
}

// The guest gets neither the profile ids of others nor what they carry, and nothing that moves too far away to be followed.
function writeForGuest(world, player, known) {
  const { slots, foes, drops, ...rest } = JSON.parse(writeSave(world));
  return JSON.stringify({
    ...rest,
    foes: foes.filter(({ id }) => known.foes.has(id)),
    drops: drops.filter(({ id }) => known.drops.has(id)),
    shots: world.shots.filter(({ id }) => known.shots.has(id)).map(LIVE.shots.write),
    slots: world.players.map((other) => ({
      ...slots.find(({ slot }) => slot === other.slot), profileId: String(other.slot), party: other.party.map(LIVE.people.write),
      ...(other === player ? {} : { bag: {}, offered: [] }),
    })),
  });
}

function isWorthTelling(event, isNear, isKnown) {
  if (event.x !== undefined && !isNear(event)) return false;
  return Object.values(event).every((value) => !isThing(value) || isKnown(value));
}

function isThing(value) {
  return typeof value === 'object' && value !== null && value.id !== undefined;
}

function encode(value) {
  if (typeof value === 'number') return roundTo(value, 2);
  if (typeof value !== 'object' || value === null) return value;
  if (Array.isArray(value)) return value.map(encode);
  if (value.id !== undefined) return { thing: value.id };
  if (value.cells) return { chamber: value.name };
  return mapValues(value, encode);
}

export function mapValues(source, change) {
  return Object.fromEntries(Object.entries(source).map(([key, value]) => [key, change(value)]));
}
