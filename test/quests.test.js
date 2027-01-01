import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMAND, EVENT } from '../src/shared/commands.js';
import { createMap } from '../src/shared/map.js';
import { foeAt, usableAt } from '../src/shared/pointing.js';
import { QUEST } from '../src/shared/quests.js';
import { createWorld } from '../src/shared/simulation.js';
import { aloneWith, openMap, run, steer } from './field.js';

const POST = { x: 9, y: 10 };
const spokenBy = (events, person) => events.filter(({ type, source }) => type === EVENT.SPOKE && source === person).length;

function sisterOnRealMap() {
  const world = createWorld(createMap());
  const sister = world.folk.find(({ kind }) => kind === 'sister');
  Object.assign(world.host.hero, { x: sister.x - 1, y: sister.y + 0.5 });
  const talk = () => run(world, 0.6, [{ type: COMMAND.USE, targetId: sister.id }]).filter(({ type }) => type === EVENT.SPOKE).map(({ line }) => line);
  return { world, talk };
}

function brotherNearby({ hero = { x: 5, y: 10 }, others = [] } = {}) {
  const world = createWorld(openMap({ party: [{ kind: 'hero', ...hero }], sentries: [{ kind: 'brother', route: [[POST.x, POST.y]] }, ...others] }));
  return { world, brother: world.foes[0] };
}

test('the picture is thanked for at the first meeting too', () => {
  const { world, talk } = sisterOnRealMap();
  world.host.bag.portrait = 1;
  talk();
  assert.ok([world.host.bag.scarf, ...world.party.map(({ gear }) => gear.charm)].some((worn) => worn === 1 || worn === 'scarf'));
  assert.equal(world.host.bag.portrait, undefined);
});

test('the death of another soldier of the ruin changes nothing for the sister', () => {
  const { world } = sisterOnRealMap();
  world.foes.find(({ kind }) => kind === 'hollow').health = 0;
  run(world, 0.1);
  assert.equal(world.quests.brother, undefined);
});

test('the death of the brother ends the quest and leaves the picture to the party', () => {
  const { world, talk } = sisterOnRealMap();
  world.foes.find(({ kind }) => kind === 'brother').health = 0;
  run(world, 0.1);
  world.host.bag.portrait = 1;
  talk();
  assert.equal(world.quests.brother, QUEST.FAILED);
  assert.equal(world.host.bag.portrait, 1);
});

test('the sister hears of her brother from one who has heard him, once', () => {
  const plain = sisterOnRealMap();
  const { world, talk } = sisterOnRealMap();
  world.quests.brotherHeard = true;
  assert.deepEqual(talk(), plain.talk());
  const ordinary = plain.talk();
  assert.notDeepEqual(talk(), ordinary);
  assert.deepEqual(talk(), ordinary);
});

test('the brother mutters again and again while someone is near', () => {
  const { world, brother } = brotherNearby();
  assert.equal(spokenBy(run(world, 20), brother), 3);
});

test('the brother is silent when nobody is near to hear', () => {
  const { world, brother } = brotherNearby({ hero: { x: 30, y: 10 } });
  assert.equal(spokenBy(run(world, 10), brother), 0);
});

test('the brother stays calm when another sentry raises the alarm', () => {
  const { world, brother } = brotherNearby({ others: [{ kind: 'hollow', route: [[11, 10]], facing: Math.PI }] });
  world.host.hero.health = world.host.hero.maxHealth = 1e6;
  run(world, 4);
  assert.equal(world.foes[1].awake, true);
  assert.equal(brother.awake, false);
});

test('the brother is offered for talk and not for a blow', () => {
  const { world, brother } = brotherNearby();
  assert.equal(usableAt(world, POST.x, POST.y - 0.8), brother);
  assert.equal(foeAt(world, POST.x, POST.y - 0.5), null);
});

test('auto-attack leaves the brother alone', () => {
  const { world, brother } = brotherNearby({ hero: { x: 8, y: 10 } });
  run(world, 3, [steer({ autoAttack: true })]);
  assert.equal(brother.health, brother.maxHealth);
});

test('companions leave the brother alone', () => {
  const world = createWorld(openMap({ sentries: [{ kind: 'brother', route: [[7, 10]] }] }));
  aloneWith(world, 'hero', 'guard', 'dog');
  run(world, 4);
  assert.equal(world.foes[0].health, world.foes[0].maxHealth);
});

const swing = (world) => {
  Object.assign(world.host.hero, { weapon: 'sword', reach: 1.8, damage: 5, health: 1e6, maxHealth: 1e6 });
  run(world, 0.1, [steer({ aimX: 12, aimY: 10, aiming: true, attack: true })]);
};

test('a blade aimed at the brother alone hurts him', () => {
  const { world, brother } = brotherNearby({ hero: { x: 8, y: 10 } });
  swing(world);
  assert.ok(brother.health < brother.maxHealth);
});

test('a blade swung at a foe beside the brother passes him by', () => {
  const { world, brother } = brotherNearby({ hero: { x: 8, y: 10 }, others: [{ kind: 'hollow', route: [[9, 10.6]] }] });
  const [, foe] = world.foes;
  swing(world);
  assert.ok(foe.health < foe.maxHealth);
  assert.equal(brother.health, brother.maxHealth);
});
