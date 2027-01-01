import { EVENT } from './commands.js';
import { createCrowd, fillCrowd, forEachNear, nearestOf } from './crowd.js';
import { scatter } from './drops.js';
import { TOUGHEST } from './flow.js';
import { CELL, cellCentre, cellsWithin, fillCircle } from './grid.js';
import { WEAPONS } from './items.js';
import { HARM, MATERIAL, wear } from './materials.js';
import { anyoneKnows, knows } from './skills.js';
import { hash } from './noise.js';

export const USE = Object.freeze({
  GATHER: 'gather', OPEN: 'open', READ: 'read', SLEEP: 'sleep', LIGHT: 'light', DOOR: 'door', TAKE: 'take', OFFERS: 'offers', TOUCH: 'touch', EAT: 'eat',
});

export const PROP_KINDS = Object.freeze({
  pine: { height: 3.5, material: MATERIAL.TREE, health: 12, reach: 0.3, yields: { wood: 2 }, remains: 'stump' },
  ancientTree: { height: 5.6, material: MATERIAL.ANCIENT, health: 1 },
  oak: { height: 3.1, material: MATERIAL.TREE, health: 15, reach: 0.3, yields: { wood: 3 }, remains: 'stump' },
  cart: { height: 1.5, material: MATERIAL.WOOD, health: 10, reach: 0.7, yields: { wood: 3 }, use: USE.OPEN },
  deadTree: { height: 2.7, material: MATERIAL.DEAD_TREE, health: 8, reach: 0.3, yields: { wood: 1 }, remains: 'stump' },
  fern: { height: 0.8, material: MATERIAL.PLANT, health: 1, hides: true },
  wheat: { height: 1.05, material: MATERIAL.PLANT, health: 1, hides: true, yields: { wheat: 1 }, use: USE.GATHER },
  herb: { height: 0.55, material: MATERIAL.PLANT, health: 1, yields: { herb: 1 }, use: USE.GATHER },
  mushroom: { height: 0.55, material: MATERIAL.PLANT, health: 1, yields: { mushroom: 1 }, use: USE.GATHER },
  stump: { height: 0.75, material: MATERIAL.STUMP, health: 8, reach: 0.25, yields: { wood: 1 } },
  rock: { height: 1.2, material: MATERIAL.STONE, health: 14, reach: 0.45, yields: { stone: 3 } },
  grave: { height: 1.2, material: MATERIAL.STONE, health: 8, reach: 0.35, yields: { stone: 1 }, use: USE.READ },
  wall: { height: 1, tile: true, solid: true, material: MATERIAL.BRICK, health: 14, yields: { stone: 1 } },
  cliff: { height: 1, tile: true, solid: true, material: MATERIAL.STONE, health: 64, yields: { stone: 1 } },
  secretDoor: { height: 1, tile: true, solid: true, looksLikeRock: true, material: MATERIAL.STONE, health: 16, yields: { stone: 1 } },
  sign: { height: 1.4, material: MATERIAL.THIN_WOOD, health: 4, reach: 0.2, yields: { wood: 1 }, use: USE.READ },
  tent: { height: 2.3, material: MATERIAL.CLOTH, health: 12, reach: 0.95, yields: { cloth: 2 }, use: USE.SLEEP },
  bed: { height: 1.35, material: MATERIAL.BED, health: 10, reach: 0.8, yields: { cloth: 1, wood: 1 }, use: USE.SLEEP },
  books: { height: 0.75, material: MATERIAL.PAPER, health: 2, hit: 0.35, use: USE.READ },
  table: { height: 0.95, material: MATERIAL.WOOD, health: 6, reach: 0.4, yields: { wood: 1 }, use: USE.OFFERS },
  chair: { height: 1.05, material: MATERIAL.THIN_WOOD, health: 4, hit: 0.35, yields: { wood: 1 } },
  crate: { height: 0.95, material: MATERIAL.SLATS, health: 5, reach: 0.35, yields: { wood: 1, herb: 1 } },
  barrel: { height: 1.05, material: MATERIAL.OIL, health: 6, reach: 0.35 },
  vase: { height: 0.8, material: MATERIAL.PORCELAIN, health: 1, hit: 0.35, yields: { potion: 1 }, taken: { vase: 1, potion: 1 }, use: USE.TAKE },
  medkit: { height: 0.7, material: MATERIAL.CLOTH, health: 3, hit: 0.35, taken: { medkit: 1 }, use: USE.TAKE },
  chest: { height: 0.85, material: MATERIAL.WOOD, health: 10, reach: 0.35, use: USE.OPEN },
  lantern: { height: 0.8, material: MATERIAL.PAPER, health: 1, hit: 0.3, light: 3.4, taken: { lantern: 1 }, use: USE.TAKE },
  candle: { height: 0.75, material: MATERIAL.IRON, health: 1, light: 4.6, use: USE.LIGHT },
  pot: { height: 1.05, material: MATERIAL.IRON, health: 1, reach: 0.35, use: USE.EAT },
  glassEye: { height: 3, material: MATERIAL.ANCIENT, health: 1, reach: 0.45, use: USE.TOUCH },
  door: { height: 1.35, tile: true, material: MATERIAL.WOOD, health: 10, yields: { wood: 1 }, use: USE.DOOR },
  beacon: { height: 1.3, material: MATERIAL.STONE, health: 40, reach: 0.35, light: 6, yields: { stone: 2 } },
  turret: { height: 1.8, material: MATERIAL.WOOD, health: 24, reach: 0.4, yields: { wood: 4 } },
});

const GATHERED = new Set(['wood', 'stone', 'cloth']);
const FIRST_ID = 2e6;
const SPREAD_REACH = 2.1;
const SCORCH_REACH = 0.9;
const HEAT_MARGIN = CELL * Math.SQRT1_2;
const SCORCH_PAUSE = 0.5;
const SCORCH_DAMAGE = 1;
const BATTERING = HARM.CRUSH;
const TOUGHNESS = 2;
const WIDEST_REACH = 1.3;
const BLAST = Object.freeze({ reach: 3.2, damage: 18, breaks: 14, loudness: 16 });

export function setUpProps(world, placed) {
  world.props = new Map();
  world.burning = new Set();
  world.turrets = [];
  world.beacons = [];
  world.propCrowd = createCrowd(world.map.width);
  addProps(world, placed);
}

export function addProps(world, placed) {
  for (const spot of placed) enter(world, spot);
  indexProps(world);
}

export function clearProps(world, isUnwanted) {
  for (const prop of [...world.props.values()].filter(isUnwanted)) {
    forget(world, prop);
  }
  indexProps(world);
}

export function eraseProps(world, isErased) {
  const erased = [...world.props.values()].filter(isErased);
  if (erased.length === 0) return;
  for (const prop of erased) {
    prop.health = 0;
    forget(world, prop);
    world.events.push({ type: EVENT.PROP_ERASED, prop });
  }
  indexProps(world);
}

export function mendProp(world, prop) {
  prop.health = prop.maxHealth;
  world.events.push({ type: EVENT.PROP_HIT, prop });
}

export function restoreProps(world, saved) {
  for (const { solid, ...facts } of saved) {
    const prop = { ...facts, maxHealth: fullHealthOf(facts), solid: false };
    register(world, prop);
    setSolid(world, prop, solid);
    if (prop.burning) startBurning(world, prop);
  }
  indexProps(world);
}

export function addProp(world, spot) {
  const prop = enter(world, spot);
  indexProps(world);
  world.events.push({ type: EVENT.PROP_ADDED, prop });
  return prop;
}

export function propNear(world, x, y, reach, accept) {
  return nearestOf(world.propCrowd, x, y, reach, accept);
}

export function solidPropAt(world, cell) {
  const { x, y } = cellCentre(world.map.grid, cell);
  return propNear(world, x, y, WIDEST_REACH, (prop) => prop.solid && cellsUnder(world, prop).includes(cell));
}

export function batter(world, prop, damage, harm = BATTERING) {
  if (wear(materialOf(prop), harm) === 0) return;
  strain(world, prop, harm, damage);
}

export function materialOf(prop) {
  return PROP_KINDS[prop.kind].material;
}

// Trained hands also break sturdy boards.
export function harmOf({ weapon, player }) {
  const { harm } = WEAPONS[weapon];
  return harm === HARM.PUNCH && knows(player, 'might') ? HARM.SMASH : harm;
}

export function canHarm(actor, target) {
  return !PROP_KINDS[target.kind] || wear(materialOf(target), harmOf(actor)) > 0;
}

export function heightOf(prop) {
  return PROP_KINDS[prop.kind].height * prop.size;
}

export function girthOf(prop) {
  const { reach, hit } = PROP_KINDS[prop.kind];
  return reach ?? hit ?? 0.5;
}

export function harmProp(world, prop, harm, damage) {
  if (wear(materialOf(prop), harm) === 0) return;
  if (prop.owned) world.misdeeds.push({ spot: prop, isDamage: true });
  strain(world, prop, harm, damage);
}

function strain(world, prop, harm, damage) {
  prop.health -= damage * wear(materialOf(prop), harm);
  world.events.push({ type: EVENT.PROP_HIT, prop });
  if (harm === HARM.FIRE) ignite(world, prop);
  if (prop.health <= 0) breakProp(world, prop, harm);
}

export function ignite(world, prop) {
  const { burns } = materialOf(prop);
  if (!burns || prop.burning) return;
  prop.burning = true;
  prop.spreadsIn = burns / 2;
  prop.scorchesIn = SCORCH_PAUSE;
  startBurning(world, prop);
  world.events.push({ type: EVENT.PROP_CHANGED, prop });
}

function startBurning(world, prop) {
  world.burning.add(prop);
  heatAround(world, prop, 1);
}

function heatAround(world, prop, change) {
  const { grid } = world.map;
  const reach = materialOf(prop).explodes ? BLAST.reach : SCORCH_REACH;
  fillCircle(grid, grid.hot, prop.x, prop.y, reach + HEAT_MARGIN, change);
}

export function igniteAround(world, x, y, reach, keenness = 1) {
  const caught = [];
  forEachNear(world.propCrowd, x, y, reach, (prop) => {
    if (hash(prop.id, x + y) < (materialOf(prop).catches ?? 0) * keenness) caught.push(prop);
  });
  for (const prop of caught) ignite(world, prop);
}

export function burn(world, dt, scorch) {
  for (const prop of [...world.burning]) {
    if (!world.burning.has(prop)) continue;
    prop.health -= (prop.maxHealth / materialOf(prop).burns) * dt;
    prop.scorchesIn -= dt;
    if (prop.scorchesIn <= 0) {
      prop.scorchesIn += SCORCH_PAUSE;
      scorch(prop.x, prop.y, SCORCH_REACH, SCORCH_DAMAGE, HARM.FIRE);
    }
    const spreading = prop.spreadsIn > 0;
    prop.spreadsIn -= dt;
    if (spreading && prop.spreadsIn <= 0) igniteAround(world, prop.x, prop.y, SPREAD_REACH);
    if (prop.health > 0) continue;
    breakProp(world, prop, HARM.FIRE);
    if (materialOf(prop).explodes) blast(world, prop, scorch);
  }
}

function register(world, prop) {
  world.props.set(prop.id, prop);
  if (prop.kind === 'beacon') world.beacons.push(prop);
  if (prop.kind === 'turret') world.turrets.push(Object.assign(prop, { aim: prop.aim ?? 0, cooldown: prop.cooldown ?? 0 }));
}

function forget(world, prop) {
  world.props.delete(prop.id);
  world.turrets = world.turrets.filter((turret) => turret !== prop);
  world.beacons = world.beacons.filter((beacon) => beacon !== prop);
  if (world.burning.delete(prop)) heatAround(world, prop, -1);
  setSolid(world, prop, false);
}

export function removeProp(world, prop, harm) {
  prop.health = 0;
  forget(world, prop);
  indexProps(world);
  world.events.push({ type: EVENT.PROP_BROKE, prop, harm });
}

export function setSolid(world, prop, solid) {
  if (prop.solid === solid) return;
  prop.solid = solid;
  const { grid } = world.map;
  const change = solid ? 1 : -1;
  const toughness = toughnessOf(prop);
  const isBladeproof = wear(materialOf(prop), HARM.CUT) === 0;
  for (const cell of cellsUnder(world, prop)) {
    grid.solid[cell] += change;
    grid.tough[cell] += change * toughness;
    if (isBladeproof) grid.bladeproof[cell] += change;
  }
}

// Foes don't tell a secret door from the cliff, so none sets out to break through it.
function toughnessOf(prop) {
  if (PROP_KINDS[prop.kind].looksLikeRock) return TOUGHEST + 1;
  const factor = wear(materialOf(prop), BATTERING);
  return factor > 0 ? Math.min(TOUGHEST + 1, Math.ceil((prop.maxHealth / factor) * TOUGHNESS)) : TOUGHEST + 1;
}

function cellsUnder(world, prop) {
  const { left, top, right, bottom } = footprint(prop);
  return cellsWithin(world.map.grid, left, top, right, bottom);
}

function enter(world, spot) {
  const health = fullHealthOf(spot);
  const prop = {
    size: 1, lit: true, opened: false, ...spot, id: FIRST_ID + world.nextPropId, health, maxHealth: health, burning: false, solid: false,
  };
  world.nextPropId += 1;
  register(world, prop);
  setSolid(world, prop, blocks(prop));
  return prop;
}

function fullHealthOf({ kind, sturdy }) {
  return PROP_KINDS[kind].health * (sturdy ? 2 : 1);
}

function blocks({ kind, shut }) {
  const { solid, reach } = PROP_KINDS[kind];
  return shut === true || solid === true || reach !== undefined;
}

function footprint({ kind, x, y }) {
  const { tile, reach } = PROP_KINDS[kind];
  if (tile) return { left: x - 0.5, top: y - 0.5, right: x + 0.5, bottom: y + 0.5 };
  return { left: x - reach, top: y - 0.4, right: x + reach, bottom: y + 0.1 };
}

function indexProps(world) {
  fillCrowd(world.propCrowd, world.props.values());
}

function breakProp(world, prop, harm) {
  const { yields, remains } = PROP_KINDS[prop.kind];
  removeProp(world, prop, harm);
  if (harm !== HARM.FIRE) {
    scatter(world, prop.x, prop.y, { ...(anyoneKnows(world, 'gathering') ? plenty(yields) : yields), ...(prop.opened ? {} : prop.holds) });
  } else if (prop.holds && !prop.opened) scatter(world, prop.x, prop.y, prop.holds);
  if (remains) addProp(world, { kind: remains, x: prop.x, y: prop.y });
}

function plenty(yields = {}) {
  return Object.fromEntries(Object.entries(yields).map(([item, count]) => [item, GATHERED.has(item) ? count + 1 : count]));
}

export function blast(world, { x, y }, scorch, width = 1) {
  const reach = BLAST.reach * width;
  world.events.push({ type: EVENT.BURST, x, y, size: 1.7 * width });
  scorch(x, y, reach, BLAST.damage, HARM.CRUSH);
  forEachNear(world.foeCrowd, x, y, BLAST.loudness, (foe) => { if (foe.post) foe.provoked = true; });
  const near = [];
  forEachNear(world.propCrowd, x, y, reach, (prop) => near.push(prop));
  for (const prop of near) if (prop.health > 0) harmProp(world, prop, HARM.CRUSH, BLAST.breaks);
  igniteAround(world, x, y, reach, 3);
}
