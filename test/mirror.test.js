import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, EVENT, ORDER } from '../src/shared/commands.js';
import { createFeed } from '../src/shared/feed.js';
import { soundCommands } from '../src/shared/guest-commands.js';
import { isSolid } from '../src/shared/grid.js';
import { createSurvey } from '../src/shared/live.js';
import { createMap } from '../src/shared/map.js';
import { openMirror } from '../src/shared/mirror.js';
import { enter, leave } from '../src/shared/players.js';
import { createProfile } from '../src/shared/profile.js';
import { createWorld, step } from '../src/shared/simulation.js';
import { addFoe, distance, FRAME, openMap, steer } from './field.js';

const guestSteers = (changes) => steer({ aiming: false, autoAttack: false, running: false, ...changes });

const HERO = Object.freeze({ kind: 'hero', x: 5, y: 10 });
const NEWS_EVERY = 3;

// A host and a guest who hear of each other only through what is sent between them.
function connect(world, makeMap) {
  const survey = createSurvey(world);
  const guest = enter(world, createProfile({ name: 'Mara' }));
  const feed = createFeed(world, guest, survey);
  const sent = (value) => JSON.parse(JSON.stringify(value));
  const mirror = openMirror(feed.wholeWorld(), guest.slot, makeMap());
  const play = (seconds, { host = [], commands = [], steering } = {}) => {
    const heard = [];
    let orders = commands;
    if (steering) Object.assign(mirror.player.steering, steering.steering);
    for (let frame = 0; frame < seconds / FRAME; frame += 1) {
      const fromGuests = soundCommands(sent([...(steering ? [steering] : []), ...orders]), guest).map((command) => ({ player: guest, command }));
      orders = [];
      step(world, FRAME, frame === 0 ? host : [], fromGuests);
      feed.note(world.events);
      if (frame % NEWS_EVERY === 0) {
        survey.look();
        mirror.receive(sent(feed.takeNews()));
      }
      mirror.advance(FRAME);
      heard.push(...mirror.world.events);
    }
    return heard;
  };
  return { world, guest, mirror, play };
}

function shared(layout = {}) {
  const makeMap = () => openMap({ width: 90, party: [HERO], ...layout });
  return connect(createWorld(makeMap()), makeMap);
}

test('a guest sees the host walk', () => {
  const { world, mirror, play } = shared();
  play(2, { host: [steer({ moveX: 1 })] });
  const host = mirror.world.players.find(({ slot }) => slot === world.host.slot);
  assert.ok(world.host.hero.x > 10);
  assert.ok(distance(host.hero, world.host.hero) < 0.6);
});

test('a guest\'s own hero sets out at once and ends up where the host says', () => {
  const { guest, mirror, play } = shared();
  const { y } = mirror.player.hero;
  Object.assign(mirror.player.steering, { moveY: 1 });
  for (let i = 0; i < 12; i += 1) mirror.advance(FRAME);
  assert.ok(mirror.player.hero.y > y + 0.3);
  play(1, { steering: guestSteers({ moveY: 1 }) });
  play(2, { steering: guestSteers({}) });
  assert.ok(guest.hero.y > y + 2);
  assert.ok(distance(mirror.player.hero, guest.hero) < 0.1);
});

test('a guest fights, and both see the same foe fall', () => {
  const { world, guest, mirror, play } = shared();
  addFoe(world, 'rat', guest.hero.x + 6, guest.hero.y, { speed: 0 });
  play(0.1);
  const [rat] = mirror.world.foes;
  const heard = play(6, { commands: [{ type: COMMAND.FIGHT, targetId: rat.id }] });
  assert.ok(heard.some(({ type, actor }) => type === EVENT.FELL && actor === rat));
  assert.deepEqual([world.foes.length, mirror.world.foes.length], [0, 0]);
  assert.equal(mirror.player.insight, guest.insight);
});

test('foes far from a guest are not told of until they come near', () => {
  const { world, guest, mirror, play } = shared();
  const foe = addFoe(world, 'hollow', guest.hero.x + 60, 10, { speed: 0 });
  play(0.1);
  assert.equal(mirror.world.foes.length, 0);
  foe.x = guest.hero.x + 20;
  play(0.1);
  assert.equal(mirror.world.foes[0].id, foe.id);
});

test('a door shut and a tree felled on one side are so on the other', () => {
  const { world, guest, mirror, play } = shared({ props: [{ kind: 'pine', x: 9, y: 10 }, { kind: 'door', x: 5, y: 6 }] });
  const [pine, door] = world.props.values();
  guest.bag.axe = 1;
  play(8, { commands: [{ type: COMMAND.EQUIP, slot: 0, item: 'axe' }, { type: COMMAND.FIGHT, targetId: pine.id }] });
  assert.deepEqual([...mirror.world.props.values()].map(({ kind }) => kind).sort(), ['door', 'stump']);
  assert.ok(mirror.player.bag.wood > 0);
  play(4, { commands: [{ type: COMMAND.USE, targetId: door.id }] });
  assert.equal(door.solid, true);
  assert.ok(isSolid(mirror.world.map.grid, door.x, door.y));
});

test('a companion won by a guest walks with the guest on both sides', () => {
  const { guest, mirror, play } = shared({ strangers: [{ kind: 'guard', x: 20, y: 10 }] });
  play(0.1);
  assert.equal(mirror.world.strangers.length, 1);
  play(6, { commands: [{ type: COMMAND.WALK, x: 19, y: 10 }] });
  assert.deepEqual(mirror.player.party.map(({ kind }) => kind), ['hero', 'guard']);
  play(0.2, { commands: [{ type: COMMAND.WAIT, slots: [1] }] });
  assert.equal(mirror.player.party[1].order.type, ORDER.STAY);
  play(0.2, { commands: [{ type: COMMAND.PLAY, slot: 1 }] });
  assert.equal(mirror.player.hero.kind, 'guard');
  assert.equal(guest.hero.kind, 'guard');
});

test('a companion goes from the host to a guest and back on both sides', () => {
  const { world, guest, mirror, play } = shared({ party: [HERO, { kind: 'dog', x: 6, y: 10 }, { kind: 'guard', x: 6, y: 11 }] });
  const { host } = world;
  Object.assign(guest.hero, { x: 7, y: 10 });
  const [, dog] = host.party;
  const partiesOf = ({ players }) => players.map(({ party, hero }) => [hero.id, ...party.map(({ id }) => id)]);
  play(0.2, { host: [{ type: COMMAND.ASK_TO_JOIN, friendSlot: guest.slot, memberId: dog.id }] });
  assert.ok(mirror.player.party.some(({ id }) => id === dog.id));
  assert.deepEqual(partiesOf(mirror.world), partiesOf(world));
  play(0.2, { commands: [{ type: COMMAND.PLAY, slot: 1 }] });
  assert.equal(mirror.player.hero.id, dog.id);
  play(0.2, { commands: [{ type: COMMAND.ASK_TO_JOIN, friendSlot: host.slot, memberId: dog.id }] });
  assert.equal(mirror.player.hero.kind, 'hero');
  assert.ok(host.party.includes(dog));
  assert.deepEqual(partiesOf(mirror.world), partiesOf(world));
});

test('a guest sees the health of a companion that came under other skills', () => {
  const { world, guest, mirror, play } = shared({ party: [HERO, { kind: 'dog', x: 6, y: 10 }] });
  Object.assign(guest.hero, { x: 7, y: 10 });
  guest.learned.push('hardiness');
  const [, dog] = world.host.party;
  Object.assign(dog, { health: 10, hurt: 1 });
  play(0.2, { host: [{ type: COMMAND.ASK_TO_JOIN, friendSlot: guest.slot, memberId: dog.id }] });
  const seen = mirror.player.party[1];
  assert.equal(seen.health, 10);
  assert.ok(Math.abs(seen.maxHealth - dog.maxHealth) < 0.1);
});

test('a guest opens a dialog with the host and gives a thing', () => {
  const { world, guest, mirror, play } = shared();
  guest.bag.bread = 2;
  const heard = play(3, { commands: [{ type: COMMAND.USE, targetId: world.host.hero.id }] });
  const opened = heard.find(({ type }) => type === EVENT.OFFERS_OPENED);
  assert.equal(opened.source.player.slot, world.host.slot);
  assert.equal(opened.slot, mirror.player.slot);
  play(0.2, { commands: [{ type: COMMAND.GIVE, friendSlot: world.host.slot, item: 'bread', count: 2 }] });
  assert.deepEqual([world.host.bag, mirror.player.bag], [{ bread: 2 }, {}]);
});

test('others come and go', () => {
  const { world, mirror, play } = shared();
  const third = enter(world, createProfile({ name: 'Wren' }));
  play(0.1);
  assert.equal(mirror.world.players.length, 3);
  assert.ok(mirror.world.party.some(({ name }) => name === 'Wren'));
  leave(world, third);
  play(0.1);
  assert.deepEqual([mirror.world.players.length, mirror.world.party.length, mirror.world.strangers.length], [2, 2, 0]);
});

test('a guest is told neither whose slots the others have nor what they carry', () => {
  const world = createWorld(openMap({ party: [HERO] }));
  world.host.bag.crown = 1;
  const guest = enter(world, createProfile({ name: 'Mara' }));
  const text = createFeed(world, guest, createSurvey(world)).wholeWorld();
  assert.ok(!text.includes(world.host.profileId) && !text.includes('"crown"'));
});

test('on the real map the two sides agree after a while of play', () => {
  const { world, guest, mirror, play } = connect(createWorld(createMap()), createMap);
  play(6, { host: [steer({ moveY: -1 })], steering: guestSteers({ moveY: -1, attack: true, aimX: 60, aimY: 0 }) });
  play(1.5, { host: [steer({})], steering: guestSteers({}) });
  const grid = ({ map }) => map.grid;
  const differing = grid(world).solid.reduce((count, value, cell) => count + ((value > 0) === (grid(mirror.world).solid[cell] > 0) ? 0 : 1), 0);
  assert.ok(differing < 10, `${differing} cells differ`);
  assert.equal(mirror.world.props.size, world.props.size);
  assert.ok(distance(mirror.player.hero, guest.hero) < 0.2);
});

test('commands that make no sense are not passed on', () => {
  const { guest } = shared();
  const nonsense = [null, {}, { type: 'toString' }, { type: COMMAND.TOGGLE_NIGHT }, { type: COMMAND.EQUIP, slot: 7, item: 'axe' }, { type: COMMAND.EQUIP, slot: 0, item: 'constructor' }, { type: COMMAND.WALK, x: 'a', y: 1 }, { type: COMMAND.GIVE, friendSlot: 0, item: 'herb', count: -1 }, { type: COMMAND.GIVE, friendSlot: 0, item: 'herb', count: 0.5 }, { type: COMMAND.STEER, steering: { moveX: 1 } }];
  assert.deepEqual(soundCommands(nonsense, guest), []);
});
