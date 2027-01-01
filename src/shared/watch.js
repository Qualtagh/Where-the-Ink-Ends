import { isOffGuard, isPeaceful, isStanding, sees } from './combat.js';
import { EVENT } from './commands.js';
import { forEachNear } from './crowd.js';
import { FOES } from './kinds.js';
import { carriedLight, isInFirelight, isLitBy, lightsAround } from './light.js';
import { face, stand, travel } from './motion.js';
import { PROP_KINDS, propNear } from './props.js';
import { isSearching } from './search.js';
import { driveOffBeasts, isQuarry, isWary } from './wardens.js';
import { knows } from './skills.js';

export const WATCH = Object.freeze({ reach: 8, halfAngle: 0.6 });
const DARK_SHARE = 0.45;
const SNEAK_PACE = Object.freeze({ usual: 0.5, soft: 0.8 });
const HEARING = 3.6;
const AUDIBLE_SPEED = 1;
const HIDDEN_REACH = 1.3;
const COVER_REACH = 0.85;
const NOTICE_SECONDS = Object.freeze({ near: 0.3, far: 1.5, heard: 0.6 });
const FORGET_SECONDS = 3;
const SUSPICIOUS = 0.2;
const SHOUT_REACH = 14;
// Whoever plays far away from an alarm goes on sneaking.
const ALARM_REACH = 30;
const ALERT_SECONDS = 14;
const PATROL_PACE = 0.55;
const LOOK_SECONDS = 2.4;
const LOOK_SWAY = 0.9;
const LOOK_RATE = 1.3;
const AT_POST = 0.5;
const LURED_SECONDS = 9;
const AT_NOISE = 1.2;
const FIRST_ID = 4e6;

export function postSentry(world, { kind, route, facing = 0, watch = WATCH.reach, shout = SHOUT_REACH }) {
  const [[x, y]] = route;
  const { health } = FOES[kind];
  world.foes.push({
    ...FOES[kind], kind, x, y, id: FIRST_ID + world.nextSentryId, maxHealth: health, patience: ALERT_SECONDS, interest: 0, awake: false, notice: 0,
    provoked: false, post: { route, facing, watch, shout, leg: 0, looked: 0 }, vx: 0, vy: 0, aim: facing, cooldown: 0, swing: 0, hurt: 0,
  });
  world.nextSentryId += 1;
}

export function sneakPace(player) {
  return knows(player, 'softStep') ? SNEAK_PACE.soft : SNEAK_PACE.usual;
}

export function hide(world) {
  for (const member of world.party) {
    member.hidden = member.player.sneaking && isStanding(member)
      && propNear(world, member.x, member.y, COVER_REACH, ({ kind }) => PROP_KINDS[kind].hides === true) !== null;
  }
}

export function lure(world, x, y, loudness) {
  forEachNear(world.foeCrowd, x, y, loudness, (foe) => {
    if (!isOffGuard(foe)) return;
    foe.post.lure = { x, y, left: LURED_SECONDS };
    world.events.push({ type: EVENT.LURED, foe });
  });
}

export function isWatching(world, foe, spot, earshot) {
  const distance = Math.hypot(spot.x - foe.x, spot.y - foe.y);
  return isInView(world, foe, spot, distance) || (distance < earshot && sees(world, foe, spot));
}

export function keepWatch(world, foe, dt) {
  if (driveOffBeasts(world, foe, dt)) return;
  if (isPeaceful(world, foe) || (!foe.provoked && !isWary(world, foe))) {
    Object.assign(foe, { notice: 0, provoked: false, gait: PATROL_PACE });
    patrol(world, foe, dt);
    return;
  }
  const suspect = mostSuspicious(world, foe);
  foe.notice = Math.max(0, foe.notice + (suspect ? dt / suspect.seconds : -dt / FORGET_SECONDS));
  if (foe.provoked || foe.notice >= 1) {
    raiseAlarm(world, foe);
    return;
  }
  foe.gait = PATROL_PACE;
  if (suspect && foe.notice > SUSPICIOUS) {
    face(foe, suspect.member);
    stand(world, foe, dt);
  } else patrol(world, foe, dt);
}

export function witnessFall(world, fallen) {
  if (fallen.slainBy) return;
  forEachNear(world.foeCrowd, fallen.x, fallen.y, WATCH.reach, (other, distance) => {
    if (other !== fallen && isOffGuard(other) && isInView(world, other, fallen, distance)) other.provoked = true;
  });
}

export function standDown(foe) {
  Object.assign(foe, { awake: false, notice: 0, provoked: false, interest: 0 });
  lowerGuard(foe);
}

export function returnToPost(foe) {
  const [[x, y]] = foe.post.route;
  standDown(foe);
  Object.assign(foe, { x, y, health: foe.maxHealth, vx: 0, vy: 0, aim: foe.post.facing });
  Object.assign(foe.post, { leg: 0, looked: 0 });
  delete foe.post.lure;
}

export function raiseAlarm(world, foe) {
  forEachNear(world.foeCrowd, foe.x, foe.y, foe.post.shout ?? SHOUT_REACH, (other) => { if (isOffGuard(other) && !isPeaceful(world, other)) alert(other); });
  alert(foe);
  for (const player of world.players) if (Math.hypot(player.hero.x - foe.x, player.hero.y - foe.y) < ALARM_REACH) player.sneaking = false;
  world.events.push({ type: EVENT.ALARM, foe });
}

function alert(foe) {
  Object.assign(foe, { awake: true, notice: 1, provoked: false, interest: foe.patience });
  if (foe.guard) raiseGuard(foe);
}

function raiseGuard(foe) {
  const { offhand, armour, damage } = foe.guard;
  Object.assign(foe, { gear: { offhand }, armour, damage });
}

function lowerGuard(foe) {
  Object.assign(foe, { gear: {}, armour: FOES[foe.kind].armour ?? 0, damage: FOES[foe.kind].damage });
}

function mostSuspicious(world, foe) {
  let best = null;
  for (const member of world.party) {
    const seconds = isStanding(member) && isQuarry(world, foe, member) && !isInFirelight(world, member) ? secondsToNotice(world, foe, member) : Infinity;
    if (seconds < (best?.seconds ?? Infinity)) best = { member, seconds };
  }
  return best;
}

function secondsToNotice(world, foe, member) {
  const distance = Math.hypot(member.x - foe.x, member.y - foe.y);
  const { near, far, heard } = NOTICE_SECONDS;
  if (isInView(world, foe, member, distance)) return (near + (far - near) * (distance / foe.post.watch)) * (1 + (member.hush ?? 0));
  return isHeard(member, distance) ? heard * (1 + (member.hush ?? 0)) : Infinity;
}

function isHeard(member, distance) {
  return distance < HEARING && !member.player.sneaking && Math.hypot(member.vx, member.vy) > AUDIBLE_SPEED;
}

// A chase needs no turning about, but a sentry that searches is back to looking ahead of it.
export function senses(world, foe, member) {
  const distance = Math.hypot(member.x - foe.x, member.y - foe.y);
  if (isHeard(member, distance)) return true;
  if (foe.post && isSearching(world, foe)) return isInView(world, foe, member, distance);
  return distance < (isCovered(world, member) ? HIDDEN_REACH : foe.sight) && sees(world, foe, member);
}

function isCovered(world, member) {
  return member.hidden && !(world.night && carriedLight(member) > 0);
}

function isInView(world, foe, member, distance) {
  if (distance > (isCovered(world, member) ? HIDDEN_REACH : foe.post.watch)) return false;
  if (distance > sightReach(world, foe, member)) return false;
  const turn = Math.atan2(member.y - foe.y, member.x - foe.x) - foe.aim;
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < WATCH.halfAngle && sees(world, foe, member);
}

export function sightReach(world, foe, spot, lights = null) {
  return !world.night || isLitBy(lights ?? lightsAround(world, spot), spot) ? foe.post.watch : foe.post.watch * DARK_SHARE;
}

function investigate(world, foe, dt) {
  const { lure: noise } = foe.post;
  noise.left -= dt;
  foe.post.looked = 0;
  if (Math.hypot(noise.x - foe.x, noise.y - foe.y) > AT_NOISE) {
    foe.gait = 1;
    travel(world, foe, noise, dt);
    foe.aim = Math.atan2(foe.vy, foe.vx);
  } else {
    lookAbout(world, foe, noise.left, dt);
  }
  if (noise.left <= 0) delete foe.post.lure;
}

export function lookAbout(world, foe, seconds, dt) {
  stand(world, foe, dt);
  foe.aim += Math.cos(seconds * LOOK_RATE) * LOOK_SWAY * LOOK_RATE * dt;
}

function patrol(world, foe, dt) {
  const { post } = foe;
  if (post.lure) {
    investigate(world, foe, dt);
    return;
  }
  const [x, y] = post.route[post.leg];
  if (Math.hypot(x - foe.x, y - foe.y) > AT_POST) {
    travel(world, foe, { x, y }, dt);
    foe.aim = Math.atan2(foe.vy, foe.vx);
    post.looked = 0;
    return;
  }
  stand(world, foe, dt);
  if (post.looked === 0) post.gaze = post.route.length > 1 ? foe.aim : post.facing;
  post.looked += dt;
  foe.aim = post.gaze + Math.sin(post.looked * LOOK_RATE) * LOOK_SWAY;
  if (post.route.length > 1 && post.looked > LOOK_SECONDS) Object.assign(post, { leg: (post.leg + 1) % post.route.length, looked: 0 });
}
