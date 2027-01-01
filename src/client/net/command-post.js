import { COMMAND } from '../../shared/commands.js';
import { roundTo } from '../../shared/live.js';

const STEER_EVERY = 1 / 30;
const AT_LEAST_EVERY = 0.5;

// Sends what a guest orders at once, and how they steer no more often than is needed.
export function createCommandPost(send) {
  let sent = {};
  let since = Infinity;
  return (commands, seconds) => {
    since += seconds;
    const orders = commands.filter(({ type }) => type !== COMMAND.STEER);
    const steering = rounded(commands.find(({ type }) => type === COMMAND.STEER).steering);
    const changed = Object.keys(steering).filter((name) => steering[name] !== sent[name]);
    const isUrgent = orders.length > 0 || changed.some((name) => typeof steering[name] === 'boolean');
    if (!isUrgent && since < (changed.length > 0 ? STEER_EVERY : AT_LEAST_EVERY)) return;
    since = 0;
    sent = steering;
    send([{ type: COMMAND.STEER, steering }, ...orders]);
  };
}

function rounded(steering) {
  return Object.fromEntries(Object.entries(steering).map(([name, value]) => [name, typeof value === 'number' ? roundTo(value, 2) : value]));
}
