import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, EVENT } from '../src/shared/commands.js';
import { collect } from '../src/shared/drops.js';
import { isSolid } from '../src/shared/grid.js';
import { outfitWith, statsOf, wearGear } from '../src/shared/gear.js';
import { createWorld } from '../src/shared/simulation.js';
import { addFoe, aloneWith, openMap, run, steer } from './field.js';

function worldWith(prop, weapon) {
  const world = createWorld(openMap({ props: [{ x: 7, y: 10, ...prop }] }));
  aloneWith(world, 'hero');
  Object.assign(world.host.hero, { x: 6, y: 10 });
  if (weapon) {
    world.host.bag[weapon] = 1;
    run(world, 0.01, [{ type: COMMAND.EQUIP, slot: 0, item: weapon }]);
  }
  return world;
}

function unarm(world) {
  run(world, 0.01, [{ type: COMMAND.UNEQUIP, slot: 0, place: 'hand' }]);
}

const only = (world) => [...world.props.values()][0];
const attackThing = steer({ aimX: 7, aimY: 10, attack: true });

test('an axe fells a tree into a stump, opens the way and yields wood', () => {
  const world = worldWith({ kind: 'pine' }, 'axe');
  run(world, 0.9, [attackThing]);
  assert.equal(only(world).kind, 'stump');
  run(world, 2, [steer({})]);
  assert.ok(world.host.bag.wood > 0);
});

test('an arrow sticks in a tree without hurting it', () => {
  const world = worldWith({ kind: 'pine' });
  const events = run(world, 0.5, [attackThing]);
  assert.equal(only(world).health, only(world).maxHealth);
  assert.ok(events.some(({ type }) => type === EVENT.ARROW_STUCK));
});

test('an arrow breaks a vase', () => {
  const world = worldWith({ kind: 'vase' });
  run(world, 0.5, [attackThing]);
  assert.equal(world.props.size, 0);
});

test('a few arrows break a crate', () => {
  const world = worldWith({ kind: 'crate' });
  run(world, 0.5, [attackThing]);
  assert.equal(world.props.size, 1);
  run(world, 2, [attackThing]);
  assert.equal(world.props.size, 0);
});

test('fire burns a tree but not a brick wall', () => {
  const tree = worldWith({ kind: 'pine' }, 'wand');
  const wall = worldWith({ kind: 'wall' }, 'wand');
  for (const world of [tree, wall]) run(world, 10, [attackThing]);
  assert.notEqual(only(tree)?.kind, 'pine');
  assert.equal(only(wall).health, only(wall).maxHealth);
});

test('a pickaxe roots out a stump and fells no tree', () => {
  const [stump, pine] = ['stump', 'pine'].map((kind) => worldWith({ kind }, 'pickaxe'));
  for (const world of [stump, pine]) run(world, 5, [attackThing]);
  assert.equal(stump.props.size, 0);
  assert.equal(only(pine).health, only(pine).maxHealth);
});

test('bare hands leave a tree and a brick wall whole', () => {
  for (const kind of ['pine', 'wall']) {
    const world = worldWith({ kind });
    unarm(world);
    run(world, 3, [attackThing]);
    assert.equal(only(world).health, only(world).maxHealth);
  }
});

test('a thing that a blow cannot harm does not stir', () => {
  const world = worldWith({ kind: 'stump' });
  unarm(world);
  const events = run(world, 2, [attackThing]);
  assert.ok(events.every(({ type }) => type !== EVENT.PROP_HIT));
});

test('a blow passes over what it cannot harm to what it can', () => {
  const world = createWorld(openMap({ props: [{ kind: 'stump', x: 6.9, y: 9.6 }, { kind: 'chair', x: 7, y: 10.2 }] }));
  aloneWith(world, 'hero');
  Object.assign(world.host.hero, { x: 6, y: 10 });
  unarm(world);
  run(world, 5, [attackThing]);
  assert.deepEqual([...world.props.values()].map(({ kind }) => kind), ['stump']);
});

test('a blow does not reach a thing behind a wall', () => {
  const world = createWorld(openMap({ props: [{ kind: 'wall', x: 7.5, y: 10.5 }, { kind: 'vase', x: 8.3, y: 10.5 }] }));
  aloneWith(world, 'hero');
  Object.assign(world.host.hero, { x: 6.7, y: 10.5 });
  world.host.bag.sword = 1;
  run(world, 1, [{ type: COMMAND.EQUIP, slot: 0, item: 'sword' }, steer({ aimX: 9, aimY: 10.5, attack: true })]);
  assert.equal(world.props.size, 2);
});

test('hands of a stronger party break sturdy boards and still fell no tree', () => {
  const beatBare = (kind, learned) => {
    const world = worldWith({ kind });
    world.host.learned = learned;
    unarm(world);
    run(world, 9, [attackThing]);
    return world.props.size === 0;
  };
  assert.equal(beatBare('table', []), false);
  assert.equal(beatBare('table', ['might']), true);
  assert.equal(beatBare('pine', ['might']), false);
});

test('bare hands break a crate at the cost of a small wound', () => {
  const world = worldWith({ kind: 'crate' });
  unarm(world);
  run(world, 4, [attackThing]);
  const { health, maxHealth, wounds } = world.host.hero;
  assert.equal(world.props.size, 0);
  assert.ok(wounds > 0);
  assert.ok(maxHealth - health > 1 && maxHealth - health < 3);
});

test('splinters never fell anyone', () => {
  const world = worldWith({ kind: 'crate' });
  unarm(world);
  world.host.hero.health = 1.2;
  run(world, 4, [attackThing]);
  assert.equal(world.props.size, 0);
  assert.ok(world.host.hero.health >= 1);
});

test('a pickaxe opens a gap in a brick wall', () => {
  const world = worldWith({ kind: 'wall' }, 'pickaxe');
  assert.ok(isSolid(world.map.grid, 7, 10));
  run(world, 4, [attackThing]);
  assert.ok(!isSolid(world.map.grid, 7, 10));
});

test('a pickaxe goes through a secret door much sooner than through the cliff', () => {
  const [door, cliff] = ['secretDoor', 'cliff'].map((kind) => worldWith({ kind }, 'pickaxe'));
  for (const world of [door, cliff]) run(world, 4, [attackThing]);
  assert.equal(door.props.size, 0);
  assert.ok(only(cliff).health > only(cliff).maxHealth / 2);
});

test('a burning oil barrel explodes and hurts foes around it', () => {
  const world = worldWith({ kind: 'barrel' }, 'wand');
  Object.assign(world.host.hero, { x: 1, y: 10 });
  const foe = addFoe(world, 'rhino', 9.5, 10, { speed: 0, charges: false });
  run(world, 2.5, [attackThing]);
  assert.equal(world.props.size, 0);
  assert.ok(foe.health < foe.maxHealth);
});

test('one thing removed from shared ground leaves the other solid', () => {
  const world = createWorld(openMap({ props: [{ kind: 'rock', x: 7, y: 10 }, { kind: 'pine', x: 7, y: 10 }] }));
  aloneWith(world, 'hero');
  Object.assign(world.host.hero, { x: 5.5, y: 10 });
  world.host.bag.axe = 1;
  run(world, 3, [{ type: COMMAND.EQUIP, slot: 0, item: 'axe' }, attackThing]);
  assert.ok(isSolid(world.map.grid, 7, 9.8));
});

test('the hero walks to a chest, opens it and the loot flies into the bag', () => {
  const world = createWorld(openMap({ props: [{ kind: 'chest', x: 14, y: 10, holds: { trident: 1 } }] }));
  aloneWith(world, 'hero');
  run(world, 4, [{ type: COMMAND.USE, targetId: only(world).id }]);
  assert.equal(only(world).opened, true);
  assert.equal(world.host.bag.trident, 1);
});

test('walking cancels an errand', () => {
  const world = createWorld(openMap({ props: [{ kind: 'chest', x: 20, y: 10, holds: {} }] }));
  aloneWith(world, 'hero');
  run(world, 0.3, [{ type: COMMAND.USE, targetId: only(world).id }]);
  run(world, 4, [steer({ moveX: -1 })]);
  assert.equal(only(world).opened, false);
});

test('a closed door blocks the way and an open one does not', () => {
  const world = createWorld(openMap({ props: [{ kind: 'door', x: 8, y: 10 }] }));
  aloneWith(world, 'hero');
  const door = only(world);
  run(world, 2, [{ type: COMMAND.USE, targetId: door.id }]);
  assert.ok(isSolid(world.map.grid, 8, 10));
  run(world, 1, [{ type: COMMAND.USE, targetId: door.id }]);
  assert.ok(!isSolid(world.map.grid, 8, 10));
});

test('changing weapons puts the old one into the bag', () => {
  const world = worldWith({ kind: 'rock' }, 'axe');
  assert.equal(world.host.hero.weapon, 'axe');
  assert.deepEqual(world.host.bag, { bow: 1 });
});

test('a weapon put away goes into the bag and leaves bare hands', () => {
  const world = worldWith({ kind: 'rock' }, 'axe');
  run(world, 0.1, [{ type: COMMAND.UNEQUIP, slot: 0, place: 'hand' }]);
  assert.equal(world.host.hero.weapon, 'fists');
  assert.deepEqual(world.host.bag, { bow: 1, axe: 1 });
});

test('whoever put a weapon away does not take the next one found', () => {
  const world = createWorld(openMap({ props: [{ kind: 'chest', x: 7, y: 10, holds: { axe: 1 } }] }));
  aloneWith(world, 'hero');
  run(world, 3, [{ type: COMMAND.UNEQUIP, slot: 0, place: 'hand' }, { type: COMMAND.USE, targetId: only(world).id }]);
  assert.equal(world.host.bag.axe, 1);
  assert.equal(world.host.hero.weapon, 'fists');
});

function find(item, gear) {
  const world = createWorld(openMap());
  aloneWith(world, 'hero', 'guard').forEach((member, slot) => wearGear(member, gear[slot] ?? {}));
  collect(world, world.host, item, 1, 5, 10);
  return { world, worn: world.party.map((member) => member.gear) };
}

test('found gear goes to the played hero first, and then to whoever has the place empty', () => {
  assert.deepEqual(find('helmet', []).worn, [{ head: 'helmet' }, {}]);
  assert.deepEqual(find('helmet', [{ head: 'crown' }]).worn, [{ head: 'crown' }, { head: 'helmet' }]);
});

test('found gear replaces what is plainly worse and leaves what is better in some way', () => {
  const { world, worn } = find('helmet', [{ head: 'crown' }, { head: 'strawHat' }]);
  assert.deepEqual(worn, [{ head: 'crown' }, { head: 'helmet' }]);
  assert.deepEqual(world.host.bag, { strawHat: 1 });
});

test('a found lantern goes into an empty hand and never takes the place of a shield', () => {
  assert.deepEqual(find('lantern', []).worn, [{ offhand: 'lantern' }, {}]);
  assert.deepEqual(find('lantern', [{ offhand: 'shield' }, { offhand: 'shield' }]).worn, [{ offhand: 'shield' }, { offhand: 'shield' }]);
});

test('a found shield takes the place of a lantern', () => {
  const { world, worn } = find('shield', [{ offhand: 'lantern' }]);
  assert.deepEqual(worn, [{ offhand: 'shield' }, {}]);
  assert.deepEqual(world.host.bag, { lantern: 1 });
});

test('a place bared by hand stays bare until something is put there again', () => {
  const world = createWorld(openMap());
  const [hero] = aloneWith(world, 'hero');
  wearGear(hero, { head: 'strawHat' });
  run(world, 0.1, [{ type: COMMAND.UNEQUIP, slot: 0, place: 'head' }]);
  collect(world, world.host, 'helmet', 1, hero.x, hero.y);
  assert.equal(hero.gear.head, undefined);
  run(world, 0.1, [{ type: COMMAND.EQUIP, slot: 0, item: 'strawHat' }]);
  collect(world, world.host, 'helmet', 1, hero.x, hero.y);
  assert.equal(hero.gear.head, 'helmet');
});

test('an animal keeps its fangs', () => {
  const world = createWorld(openMap());
  const slot = world.party.findIndex(({ kind }) => kind === 'dog');
  run(world, 0.1, [{ type: COMMAND.UNEQUIP, slot, place: 'hand' }]);
  assert.equal(world.party[slot].weapon, 'fangs');
  assert.deepEqual(world.host.bag, {});
});

test('an animal cannot take a weapon', () => {
  const world = createWorld(openMap());
  world.host.bag.axe = 1;
  run(world, 0.1, [{ type: COMMAND.EQUIP, slot: 3, item: 'axe' }]);
  assert.equal(world.host.bag.axe, 1);
});

test('eating heals the most hurt member and uses the food up', () => {
  const world = createWorld(openMap());
  world.host.bag.herb = 1;
  world.party[1].health = 10;
  run(world, 0.1, [{ type: COMMAND.APPLY, item: 'herb' }]);
  assert.ok(world.party[1].health >= 20);
  assert.deepEqual(world.host.bag, {});
});

test('a potion revives a fallen friend and a herb does not', () => {
  const world = createWorld(openMap());
  aloneWith(world, 'hero', 'guard');
  world.host.hero.health = 10;
  Object.assign(world.party[1], { x: 30, health: 0 });
  world.host.bag = { herb: 1 };
  run(world, 0.1, [{ type: COMMAND.APPLY, item: 'herb' }]);
  assert.equal(world.party[1].health, 0);
  assert.ok(world.host.hero.health >= 20);
  world.host.bag.potion = 1;
  run(world, 0.1, [{ type: COMMAND.APPLY, item: 'potion' }]);
  assert.ok(world.party[1].health > 0);
});

test('an axe fells a tree sooner than a sword', () => {
  const secondsToFell = (weapon) => {
    const world = worldWith({ kind: 'pine' }, weapon);
    let seconds = 0;
    while (only(world).kind === 'pine' && seconds < 20) {
      run(world, 0.1, [attackThing]);
      seconds += 0.1;
    }
    return seconds;
  };
  assert.ok(secondsToFell('axe') * 2 < secondsToFell('sword'));
});

test('a weapon hurts a foe weak to it more', () => {
  const lossFrom = (weapon) => {
    const world = createWorld(openMap());
    aloneWith(world, 'hero');
    world.host.bag[weapon] = 1;
    const foe = addFoe(world, 'rat', world.host.hero.x + 1, world.host.hero.y, {
      health: 1e4, speed: 0, damage: 0, takes: { chop: 3 },
    });
    run(world, 0.2, [{ type: COMMAND.EQUIP, slot: 0, item: weapon }, steer({ attack: true, aimX: foe.x, aimY: foe.y })]);
    return (1e4 - foe.health) / world.host.hero.damage;
  };
  assert.ok(lossFrom('axe') > lossFrom('sword') * 2);
});

test('worn armour softens a blow', () => {
  const lossWith = (gear) => {
    const world = createWorld(openMap());
    const [hero] = aloneWith(world, 'hero');
    wearGear(hero, gear);
    addFoe(world, 'rat', hero.x + 0.5, hero.y, { speed: 0, damage: 5 });
    run(world, 0.1);
    return hero.maxHealth - hero.health;
  };
  assert.ok(lossWith({ offhand: 'shield' }) < lossWith({}));
});

test('putting on a hat returns the old one to the bag', () => {
  const world = createWorld(openMap());
  world.host.bag.crown = 1;
  run(world, 0.1, [{ type: COMMAND.EQUIP, slot: 1, item: 'crown' }]);
  assert.equal(world.party[1].gear.head, 'crown');
  assert.deepEqual(world.host.bag, { helmet: 1 });
});

test('picking the weapon already in hand loses nothing', () => {
  const world = createWorld(openMap());
  world.host.bag.bow = 1;
  run(world, 0.1, [{ type: COMMAND.EQUIP, slot: 0, item: 'bow' }]);
  assert.equal(world.host.hero.weapon, 'bow');
  assert.deepEqual(world.host.bag, { bow: 1 });
});

test('trying on faster boots raises only the total speed', () => {
  const { hero } = createWorld(openMap()).host;
  const now = statsOf(hero).speed;
  const then = statsOf(hero, outfitWith(hero, 'hikingBoot')).speed;
  assert.equal(then.own, now.own);
  assert.ok(then.total > now.total);
});

test('a bomb hurts foes where it is thrown and spares the party', () => {
  const world = createWorld(openMap());
  const [hero, guard] = aloneWith(world, 'hero', 'guard');
  Object.assign(guard, { x: hero.x + 6, y: hero.y });
  world.host.bag.bomb = 1;
  const foe = addFoe(world, 'hollow', hero.x + 7, hero.y, { speed: 0, damage: 0 });
  const before = guard.health;
  run(world, 1, [steer({ aimX: foe.x, aimY: foe.y }), { type: COMMAND.APPLY, item: 'bomb' }]);
  assert.ok(foe.health < foe.maxHealth);
  assert.equal(guard.health, before);
  assert.deepEqual(world.host.bag, {});
});

test('a newly found supply takes the first free quick slot, and only once', () => {
  const world = createWorld(openMap({ props: [{ kind: 'herb', x: 7, y: 10 }, { kind: 'herb', x: 7, y: 11 }] }));
  aloneWith(world, 'hero');
  const [first, second] = world.props.values();
  run(world, 2, [{ type: COMMAND.USE, targetId: first.id }]);
  assert.equal(world.host.quick[0], 'herb');
  run(world, 2, [{ type: COMMAND.ASSIGN, index: 0, item: null }, { type: COMMAND.USE, targetId: second.id }]);
  assert.equal(world.host.bag.herb, 2);
  assert.equal(world.host.quick[0], null);
});

test('a nest whose brood is beaten closes and leaves its reward', () => {
  const world = createWorld(openMap({ nests: [{ x: 12, y: 10, health: 60, brood: 4, pace: 0.1, reward: { crossbow: 1 } }] }));
  aloneWith(world, 'hero');
  Object.assign(world.host.hero, { damage: 50, health: 1e6, maxHealth: 1e6 });
  run(world, 1);
  for (const foe of world.foes) foe.health = 0;
  run(world, 6, [steer({ moveX: 1 })]);
  assert.equal(world.nests[0].closed, true);
  assert.equal(world.host.bag.crossbow, 1);
});

test('sleeping in a bed turns day into night and back', () => {
  const world = worldWith({ kind: 'bed' });
  const sleep = { type: COMMAND.USE, targetId: only(world).id };
  run(world, 0.5, [sleep]);
  assert.equal(world.night, true);
  run(world, 0.5, [sleep]);
  assert.equal(world.night, false);
});

test('a person says something new each time and gives a gift only once', () => {
  const world = createWorld(openMap({ folk: [{ kind: 'elder', x: 6, y: 10 }] }));
  const [elder] = world.folk;
  const talk = () => run(world, 2, [{ type: COMMAND.USE, targetId: elder.id }]).filter(({ type }) => type === EVENT.SPOKE).map(({ line }) => line);
  const first = talk();
  const herbs = world.host.bag.herb;
  const second = talk();
  assert.equal(first.length, 1);
  assert.equal(second.length, 1);
  assert.notEqual(first[0], second[0]);
  assert.ok(herbs > 0);
  assert.equal(world.host.bag.herb, herbs);
});
