import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, EVENT, ORDER } from '../src/shared/commands.js';
import { createFlow, spreadFlow, UNREACHED } from '../src/shared/flow.js';
import { ARRIVAL, FLIGHT, GATE, isSettled, quakeOf } from '../src/shared/gate.js';
import { hurt } from '../src/shared/combat.js';
import { GRUDGE } from '../src/shared/goodwill.js';
import { cellAt, cellCentre, isBlank } from '../src/shared/grid.js';
import { createMap, landAt } from '../src/shared/map.js';
import { HARM } from '../src/shared/materials.js';
import { isInside } from '../src/shared/plan.js';
import { blankBehind, FRONT } from '../src/shared/erasure.js';
import { ignite } from '../src/shared/props.js';
import { HOME } from '../src/shared/refuge.js';
import { CAMP_PLACE, CAMP_SPOTS } from '../src/shared/refugee-camp.js';
import { readSave, writeSave } from '../src/shared/save.js';
import { createWorld } from '../src/shared/simulation.js';
import { TIDE } from '../src/shared/tide.js';
import { addFoe, distance, reopen, run, steer, wholeParty } from './field.js';

const MARGIN = 1;

function village(party = [{ kind: 'hero', x: 29.4, y: 30 }]) {
  const world = createWorld({ ...createMap(), party });
  world.front = FRONT.end;
  blankBehind(world.map.grid, FRONT.end);
  run(world, 0.05);
  return world;
}

const eyeOf = (world) => [...world.props.values()].find(({ kind }) => kind === 'glassEye');
const touch = (world) => {
  const eye = eyeOf(world);
  Object.assign(world.host.hero, { x: eye.x - 1, y: eye.y + 1 });
  return run(world, 2, [{ type: COMMAND.USE, targetId: eye.id }]);
};

function fleeing(world = village(), seconds = 0) {
  touch(world);
  touch(world);
  if (seconds > 0) {
    world.flight.time = seconds;
    run(world, 0.05);
  }
  return world;
}

const enterGate = (world) => {
  Object.assign(world.host.hero, { x: GATE.x, y: GATE.y });
  return run(world, 0.05);
};
const linesOf = (events) => events.filter(({ type }) => type === EVENT.SPOKE).map(({ line }) => line);

test('no way leads from the village to the edge of the page', () => {
  const { map: { grid } } = village();
  const flow = createFlow(grid, { breaches: HARM.CRUSH });
  spreadFlow(grid, flow, [{ x: 29, y: 31 }]);
  const reached = [...flow.costs.keys()].filter((cell) => flow.costs[cell] !== UNREACHED).map((cell) => cellCentre(grid, cell));
  assert.ok(reached.length > 1000);
  assert.deepEqual(reached.filter(({ x, y }) => x < MARGIN || y < MARGIN || x > grid.width - MARGIN || y > FRONT.end + 2), []);
});

test('the trees that close the village in do not burn', () => {
  const world = village();
  const tree = [...world.props.values()].find(({ kind }) => kind === 'ancientTree');
  ignite(world, tree);
  run(world, 1);
  assert.ok(world.props.has(tree.id) && !tree.burning);
});

test('the Eye only looks at the first touch and goes blind at the second', () => {
  const world = village();
  assert.equal(linesOf(touch(world)).length, 1);
  assert.equal(world.flight, null);
  touch(world);
  assert.ok(world.flight);
});

test('the ground shakes before anyone runs, and lies still without a flight and after it', () => {
  const at = (time, isOver = false) => quakeOf({ flight: { time, isOver } });
  assert.equal(quakeOf({ flight: null }), 0);
  assert.equal(at(FLIGHT.surge), 1);
  assert.equal(at(FLIGHT.surge, true), 0);
});

test('whoever touches the Eye says the warning', () => {
  const world = village();
  assert.equal(touch(world).find(({ type }) => type === EVENT.SPOKE).source, world.host.hero);
});

test('the blank never comes to the Eye before the flight', () => {
  const world = village();
  world.tide = TIDE.west;
  run(world, 0.05);
  const { x, y } = eyeOf(world);
  const around = [...world.map.grid.blank.keys()].map((cell) => cellCentre(world.map.grid, cell)).filter((spot) => distance(spot, { x, y }) < 3);
  assert.deepEqual(around.filter((spot) => isBlank(world.map.grid, spot.x, spot.y)), []);
});

test('a hero who sets out from the Eye at once reaches the gate on foot', () => {
  const world = village();
  world.tide = TIDE.west;
  fleeing(world);
  world.host.hero.order = { type: ORDER.GO, x: GATE.x, y: GATE.y, stalled: 0, fromX: world.host.hero.x, fromY: world.host.hero.y };
  run(world, 20);
  assert.ok(isSettled(world));
  assert.ok(distance(world.host.hero, ARRIVAL) < distance(world.host.hero, CAMP_SPOTS.infirmary));
});

test('the horde comes and the fire no longer keeps it off', () => {
  const world = fleeing(village(), FLIGHT.surge);
  Object.assign(world.host.hero, { x: 27.5, y: 32 });
  run(world, 25);
  assert.ok(world.host.hero.health < world.host.hero.maxHealth || isSettled(world));
});

test('the villagers run through the gate by themselves', () => {
  const world = fleeing();
  run(world, 0.05);
  world.host.hero.health = world.host.hero.maxHealth = 1e6;
  run(world, 40);
  assert.deepEqual(world.folk.filter(({ kind, away }) => !away && !ROYALS.includes(kind)), []);
  assert.ok(world.foes.filter(({ kind }) => kind === 'warden').every(({ blanked }) => blanked));
});

const ROYALS = ['mage', 'knight', 'gatekeeper'];
const JUST_BEFORE_OPENING = FLIGHT.opens - 0.02;
const personOf = (world, kind) => world.folk.find((person) => person.kind === kind);
const stopHorde = (world) => { world.flight.due = -Infinity; };
function calmFlight(seconds) {
  const world = fleeing(village(), seconds);
  stopHorde(world);
  return world;
}

test('nobody goes to the place of the gate before it opens', () => {
  const world = calmFlight(FLIGHT.surge);
  while (world.flight.time < FLIGHT.opens - 0.1) {
    run(world, 0.5);
    assert.ok([...world.folk.filter(({ away }) => !away), ...world.foes.filter(({ people }) => people)].every((person) => distance(person, GATE) > 8));
  }
});

test('the old woman fetches her cow and leads her through the gate', () => {
  const world = calmFlight(FLIGHT.surge);
  const [elder, cow] = ['elder', 'cow'].map((kind) => personOf(world, kind));
  const pasture = { x: cow.x, y: cow.y };
  while (!cow.led) {
    assert.ok(distance(cow, pasture) < 0.1);
    run(world, 0.1);
  }
  while (!elder.away) {
    run(world, 0.1);
    assert.ok(distance(cow, elder) < 5);
  }
  run(world, 3);
  assert.ok(cow.away);
});

test('an old woman who has not reached her cow when the gate opens still goes for her first', () => {
  const world = calmFlight(JUST_BEFORE_OPENING);
  run(world, 30);
  assert.ok(personOf(world, 'cow').led && personOf(world, 'cow').away && personOf(world, 'elder').away);
});

test('the soldiers go out to fight a beast that threatens those on their way', () => {
  const world = calmFlight(JUST_BEFORE_OPENING);
  Object.assign(world.host.hero, { x: 27, y: 32 });
  const beast = addFoe(world, 'rhino', 29, 32, { storms: true, speed: 0, charges: false, damage: 0, health: 1e6 });
  world.foes = [beast];
  run(world, 5);
  assert.ok(ROYALS.includes(beast.rival?.kind));
});

test('the soldiers go back to the gate when nothing threatens anyone', () => {
  const world = calmFlight(JUST_BEFORE_OPENING);
  const knight = personOf(world, 'knight');
  world.foes = [];
  const post = { x: knight.x, y: knight.y };
  Object.assign(knight, { x: 27, y: 33 });
  run(world, 5);
  assert.ok(distance(knight, post) < 1);
});

test('nobody who flees falls to the horde', () => {
  const world = calmFlight(JUST_BEFORE_OPENING);
  const beast = addFoe(world, 'bull', 30, 31);
  const evacuees = [...world.folk, ...world.foes.filter(({ people }) => people)];
  for (const person of evacuees) hurt(world, person, 1000, undefined, beast);
  assert.ok(evacuees.every(({ health }) => health > 0));
});

test('the flight teaches nothing for what the others fell', () => {
  const world = calmFlight(JUST_BEFORE_OPENING);
  world.foes = [addFoe(world, 'rhino', 30, 31)];
  const { insight } = world.host;
  hurt(world, world.foes[0], 1000, undefined, personOf(world, 'knight'));
  run(world, 0.05);
  assert.equal(world.host.insight, insight);
});

test('nobody passes before the gate is open', () => {
  const world = fleeing();
  enterGate(world);
  assert.ok(!isSettled(world));
});

test('walking into the upper part of the gate counts as going through', () => {
  const world = fleeing(village(), FLIGHT.opens);
  Object.assign(world.host.hero, { x: GATE.x + 4, y: GATE.y - 2.5 });
  run(world, 1.5, [steer({ moveX: -1 })]);
  assert.ok(isSettled(world));
});

test('whoever walks through the gate is in the refuge with everyone, and the border is lost', () => {
  const world = fleeing(village(wholeParty({ x: 29, y: 30 })), FLIGHT.opens);
  world.party[1].order = { type: ORDER.STAY, x: 25, y: 45, heroWasAway: false };
  enterGate(world);
  assert.ok(isSettled(world));
  assert.ok(world.party.every(({ y }) => landAt(y) === landAt(HOME.y)));
  assert.ok(world.folk.every(({ y, away }) => !away && landAt(y) === landAt(HOME.y)));
  assert.ok(isBlank(world.map.grid, 27, 31));
  assert.deepEqual(world.foes.filter(({ storms }) => storms), []);
  assert.equal(world.nests.every(({ blanked }) => blanked), true);
});

test('a companion who fell is carried out alive but wounded', () => {
  const world = fleeing(village(wholeParty({ x: 29, y: 30 })), FLIGHT.opens);
  world.party[2].health = 0;
  enterGate(world);
  const [hero, , scribe] = world.party;
  assert.ok(scribe.health > 0 && scribe.wounds > 0);
  assert.equal(hero.wounds, 0);
});

test('a party that falls to the horde wakes in the refuge', () => {
  const world = fleeing(village(), FLIGHT.closes);
  world.host.hero.health = 0;
  run(world, 4);
  assert.ok(isSettled(world));
  assert.ok(world.host.hero.health > 0 && world.host.hero.wounds > 0);
});

test('someone who outlasts the horde is fetched in the end', () => {
  const world = fleeing(village(), FLIGHT.rescue);
  assert.ok(isSettled(world) && world.host.hero.health > 0);
});

test('whoever falls later wakes at home in the refuge', () => {
  const world = fleeing(village(), FLIGHT.opens);
  enterGate(world);
  world.host.hero.health = 0;
  run(world, 4);
  assert.ok(world.host.hero.health > 0 && distance(world.host.hero, HOME) < 5);
});

test('nothing hunts in the refuge by night', () => {
  const world = fleeing(village(), FLIGHT.opens);
  enterGate(world);
  Object.assign(world.host.hero, { x: 22, y: 160 });
  world.night = true;
  world.untilOuting = 0;
  run(world, 3);
  assert.ok(world.foes.every(({ post, blanked }) => post || blanked));
});

test('a theft is forgotten after the flight and a death is not', () => {
  for (const [before, after, guards] of [[GRUDGE.WRONG, null, true], [GRUDGE.DEATH, GRUDGE.DEATH, false]]) {
    const world = village();
    world.grudge = before;
    fleeing(world, FLIGHT.opens);
    enterGate(world);
    assert.equal(world.grudge, after);
    assert.equal(world.foes.some(({ kind }) => kind === 'warden'), guards);
  }
});

test('a flight goes on after reopening and the refuge stays settled', () => {
  const world = fleeing(village(), FLIGHT.opens);
  run(world, 3);
  const reopened = reopen(world);
  assert.equal(reopened.flight.time, world.flight.time);
  assert.ok(reopened.foes.some(({ storms }) => storms));
  run(reopened, 1, [steer({})]);
  enterGate(reopened);
  const settled = reopen(reopened);
  assert.ok(isSettled(settled));
  assert.equal(settled.props.size, reopened.props.size);
  assert.ok(isBlank(settled.map.grid, 27, 31));
  assert.deepEqual(settled.folk.map(({ x, y }) => [x, y]), reopened.folk.map(({ x, y }) => [x, y]));
  run(settled, 1);
});

test('a world saved before the village was closed in gets its Eye and its trees', () => {
  const before = village();
  const old = JSON.parse(writeSave(before));
  const added = ['glassEye', 'gate', 'wildwood'];
  old.places = old.places.filter((name) => !added.includes(name));
  old.props = old.props.filter(({ kind }) => kind !== 'glassEye' && kind !== 'ancientTree');
  delete old.flight;
  Object.assign(old.slots[0].party[0], { x: 1, y: 30 });
  const world = reopen(before, undefined, JSON.stringify(old));
  assert.ok(eyeOf(world));
  assert.ok([...world.props.values()].some(({ kind }) => kind === 'ancientTree'));
  assert.ok(distance(world.host.hero, world.map.camp) < 1);
  assert.equal(world.flight, null);
});

test('a world saved with a bell finds the Eye in its place', () => {
  const before = village();
  const old = writeSave(before).replaceAll('"glassEye"', '"bell"');
  const world = reopen(before, undefined, old);
  assert.deepEqual([...world.props.values()].filter(({ kind }) => kind === 'bell' || kind === 'glassEye').map(({ kind }) => kind), ['glassEye']);
  assert.equal(world.props.size, before.props.size);
});

function settled() {
  const world = fleeing(village(), FLIGHT.opens);
  enterGate(world);
  return world;
}
const visit = (world, kind) => {
  const person = personOf(world, kind);
  Object.assign(world.host.hero, { x: person.x, y: person.y + 1 });
  return run(world, 0.5, [{ type: COMMAND.USE, targetId: person.id }]);
};

test('the cook gives another bowl for nothing once the last one is eaten', () => {
  const world = settled();
  visit(world, 'cook');
  visit(world, 'cook');
  assert.equal(world.host.bag.stew, 1);
  delete world.host.bag.stew;
  visit(world, 'cook');
  assert.equal(world.host.bag.stew, 1);
});

test('everyone in the camp stands clear of walls and can be reached from the home', () => {
  const world = settled();
  const { grid } = world.map;
  const flow = createFlow(grid, {});
  spreadFlow(grid, flow, [HOME]);
  const isReached = ({ x, y }) => flow.costs[cellAt(grid, x, y)] !== UNREACHED;
  assert.deepEqual(world.folk.filter((person) => !isReached(person)).map(({ kind }) => kind), []);
});

test('a world that fled before there was a camp gets one in place of the village', () => {
  const before = settled();
  const old = JSON.parse(writeSave(before));
  const { plan } = CAMP_PLACE;
  old.places = old.places.filter((name) => name !== CAMP_PLACE.name);
  old.props = [...old.props.filter(({ kind }) => kind !== 'pot'), { kind: 'rock', id: 9e6, x: 58.5, y: 139, health: 14 }];
  old.folk = old.folk.filter(({ id }) => id !== personOf(settled(), 'cook').id);
  Object.assign(old.slots[0].party[0], { x: 48, y: 140 });
  const world = reopen(before, undefined, JSON.stringify(old));
  const onGround = [...world.props.values()].filter((prop) => isInside(plan, prop.x, prop.y));
  assert.equal(onGround.filter(({ kind }) => kind === 'pot').length, 1);
  assert.ok(!onGround.some(({ kind }) => kind === 'rock'));
  assert.ok(!personOf(world, 'cook').away);
  assert.ok(distance(world.host.hero, HOME) < 1);
});
