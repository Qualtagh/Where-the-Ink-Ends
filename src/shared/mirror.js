import { fly } from './combat.js';
import { ORDER } from './commands.js';
import { blankBehind } from './erasure.js';
import { mapValues } from './feed.js';
import { arm, wearGear } from './gear.js';
import { pushOutOfSolids } from './grid.js';
import { BODY_RADIUS } from './kinds.js';
import { LIVE } from './live.js';
import { foreseeStep } from './party.js';
import { gatherParty, own, present } from './players.js';
import { clearProps, restoreProps, setSolid } from './props.js';
import { readSave } from './save.js';
import { thingById } from './simulation.js';
import { retrain, train } from './skills.js';
import { moveTide } from './tide.js';

const FOLLOW_RATE = 14;
const SETTLE_RATE = 5;
const LEAP = 4;
// Without news nobody goes on walking for longer than this.
const LONGEST_GUESS = 0.3;
// How far one's own hero may be ahead of what the host has told, before being held back.
const LEAD = 1.5;
const MOVING = new Set(['x', 'y', 'vx', 'vy', 'aim']);

// The world of the host as a guest sees it. The host alone decides what happens in it.
// Here bodies only glide from where they were to where they are said to be.
export function openMirror(text, slot, map) {
  const world = readSave(text, map);
  for (const player of world.slots) {
    present(world, player);
    player.leftAt = null;
  }
  const player = world.players.find((each) => each.slot === slot);
  const goals = new Map();
  let sinceNews = 0;
  let heard = [];
  const isAhead = (body) => body === player.hero && isSteered(player) && body.health > 0;

  const find = {
    people: (id) => [...world.party, ...world.strangers].find((person) => person.id === id),
    props: (id) => world.props.get(id),
  };
  const findIn = (kind, id) => (find[kind] ?? ((wanted) => world[kind].find((thing) => thing.id === wanted)))(id);
  const byId = (id) => thingById(world, id) ?? [...world.party, ...world.shots].find((thing) => thing.id === id) ?? null;

  const tell = {
    time(time) { if (Math.abs(world.time - time) > 1) world.time = time; },
    front(front) {
      if (front < world.front) blankBehind(world.map.grid, front, world.front);
      world.front = front;
    },
    tide(tide) { if (tide !== null) moveTide(world, tide); },
    found(names) { for (const chamber of world.chambers) chamber.found = names.includes(chamber.name); },
    isLost(isLost) { world.trail.places = isLost ? [] : null; },
    roster: seat,
  };
  const tellOwn = {
    learned(learned) {
      player.learned = learned;
      for (const member of player.party) train(player, member);
    },
    coveted(coveted) { player.coveted = coveted && { thing: byId(coveted.id), by: coveted.by }; },
  };

  function seat(roster) {
    const people = new Map([...world.party, ...world.strangers].map((person) => [person.id, person]));
    world.strangers = [...people.values()].filter(({ id }) => !roster.some(({ members }) => members.includes(id)));
    world.players = roster.map(({ slot: taken, heroId, members, sneaking }) => {
      const other = world.players.find((each) => each.slot === taken) ?? { slot: taken, learned: [], party: [], leftAt: null };
      const before = other.party;
      Object.assign(other, { party: [], hero: null, sneaking });
      for (const id of members) own(other, people.get(id));
      other.hero = people.get(heroId);
      if (other === player) for (const member of player.party) if (!before.includes(member)) retrain(player, member);
      return other;
    });
    gatherParty(world);
  }

  function orderFrom(told) {
    if (!told) return { type: ORDER.FOLLOW };
    if (told.targetId === undefined) return told;
    const target = byId(told.targetId);
    return target ? { type: told.type, target } : { type: ORDER.FOLLOW };
  }

  function change(kind, thing, fact, value) {
    if (fact === 'x' || fact === 'y') {
      goals.set(thing, { x: thing.x, y: thing.y, ...goals.get(thing), [fact]: value });
    } else if (fact === 'solid') setSolid(world, thing, value);
    else if (fact === 'gear' && kind === 'people') wearGear(thing, value);
    else if (fact === 'weapon') arm(thing, value);
    else if (fact === 'order') thing.order = orderFrom(value);
    else if (!(MOVING.has(fact) && isAhead(thing))) thing[fact] = value ?? undefined;
  }

  function add(kind, born) {
    if (kind === 'props') {
      restoreProps(world, born);
      return;
    }
    const things = born.map((facts) => LIVE[kind].read(world, facts));
    if (kind === 'people') world.strangers.push(...things);
    else world[kind].push(...things);
  }

  function remove(kind, ids) {
    const isGone = ({ id }) => ids.includes(id);
    if (kind === 'props') clearProps(world, isGone);
    else if (kind === 'people') world.strangers = world.strangers.filter((person) => !isGone(person));
    else world[kind] = world[kind].filter((thing) => !isGone(thing));
    for (const thing of goals.keys()) if (isGone(thing)) goals.delete(thing);
  }

  const decode = (value) => {
    if (typeof value !== 'object' || value === null) return value;
    if (Array.isArray(value)) return value.map(decode);
    if (value.thing !== undefined) return byId(value.thing);
    if (value.chamber !== undefined) return world.chambers.find(({ name }) => name === value.chamber);
    return mapValues(value, decode);
  };

  return {
    world,
    player,
    receive({ world: changedFacts, own: ownFacts, born, changed, gone, events }) {
      sinceNews = 0;
      for (const [kind, things] of Object.entries(born)) add(kind, things);
      const { roster, ...facts } = changedFacts;
      if (roster) tell.roster(roster);
      for (const [fact, value] of Object.entries(facts)) {
        if (tell[fact]) tell[fact](value);
        else world[fact] = value;
      }
      for (const [fact, value] of Object.entries(ownFacts)) {
        if (tellOwn[fact]) tellOwn[fact](value);
        else player[fact] = value;
      }
      for (const [kind, things] of Object.entries(changed)) {
        for (const [id, ...pairs] of things) {
          const thing = findIn(kind, id);
          for (let i = 0; i < pairs.length; i += 2) change(kind, thing, LIVE[kind].facts[pairs[i]], pairs[i + 1]);
        }
      }
      // Before what is gone is taken away, because most of what happens to it is told at the same time.
      const isKnown = (event) => Object.values(event).every((value) => value?.thing === undefined || byId(value.thing) !== null);
      heard.push(...events.filter(isKnown).map((event) => mapValues(event, decode)));
      for (const [kind, ids] of Object.entries(gone)) remove(kind, ids);
    },
    advance(dt) {
      world.events = heard;
      heard = [];
      world.time += dt;
      for (const shot of world.shots) fly(shot, dt);
      sinceNews += dt;
      for (const [body, goal] of goals) {
        if (isAhead(body)) continue;
        if (sinceNews < LONGEST_GUESS) {
          goal.x += (body.vx ?? 0) * dt;
          goal.y += (body.vy ?? 0) * dt;
        }
        glide(body, goal, body === player.hero ? SETTLE_RATE : FOLLOW_RATE, dt);
      }
      if (!isAhead(player.hero)) return;
      if (!goals.has(player.hero)) goals.set(player.hero, { x: player.hero.x, y: player.hero.y });
      foreseeStep(world, player, dt);
      pushOutOfSolids(world.map.grid, player.hero, BODY_RADIUS);
      holdBack(player.hero, goals.get(player.hero));
    },
  };
}

function isSteered({ steering: { moveX, moveY } }) {
  return moveX !== 0 || moveY !== 0;
}

function glide(body, goal, rate, dt) {
  const isFar = Math.hypot(goal.x - body.x, goal.y - body.y) > LEAP;
  const share = isFar ? 1 : 1 - Math.exp(-dt * rate);
  body.x += (goal.x - body.x) * share;
  body.y += (goal.y - body.y) * share;
}

function holdBack(hero, goal) {
  const ahead = Math.hypot(hero.x - goal.x, hero.y - goal.y);
  if (ahead <= LEAD) return;
  hero.x = goal.x + ((hero.x - goal.x) / ahead) * LEAD;
  hero.y = goal.y + ((hero.y - goal.y) / ahead) * LEAD;
}
