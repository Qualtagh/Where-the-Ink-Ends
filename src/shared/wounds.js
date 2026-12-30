import { EVENT } from './commands.js';

// A part of every blow stays as a wound. Rest brings health back only up to the wounds; food, medicine and sleep close them.
const WOUND = Object.freeze({ share: 0.4, most: 0.5 });

export function wound(member, harm) {
  member.wounds = Math.min(member.maxHealth * WOUND.most, member.wounds + harm * WOUND.share);
}

export function recover(member, amount) {
  member.health = Math.min(member.maxHealth - member.wounds, member.health + amount);
}

export function mend(world, member, amount) {
  member.wounds = Math.max(0, member.wounds - amount);
  recover(member, amount);
  member.revival = 0;
  world.events.push({ type: EVENT.HEALED, member });
}
