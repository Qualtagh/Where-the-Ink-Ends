// The gate that the king's mages open during the flight, and what can be told from the time since the Eye went blind.
export const GATE = Object.freeze({ x: 14.5, y: 33, light: 4.6 });
export const ARRIVAL = Object.freeze({ x: 57, y: 153.4 });
export const FLIGHT = Object.freeze({ surge: 3, opens: 15, warns: 65, closes: 90, rescue: 150 });
const OPENING_SECONDS = 0.8;
const FADING_SECONDS = 3;
const SMALLEST = 0.4;
// The ground shakes hard as the eye cracks and the blank breaks loose, and now and then again until the gate closes.
const QUAKE = Object.freeze({ from: 1, full: 1.8, eases: 5, ends: 8, againEvery: 11, again: 1.6, againStrength: 0.35 });

export function isFleeing({ flight }) {
  return Boolean(flight) && !flight.isOver;
}

export function isSettled({ flight }) {
  return Boolean(flight?.isOver);
}

export function isGateOpen(world) {
  return isFleeing(world) && world.flight.time >= FLIGHT.opens && world.flight.time < FLIGHT.closes;
}

// The fire at the camp dies when the hordes come, so that light no longer keeps them off.
export function firesOf(world) {
  const { fires } = world.map;
  if (!isFleeing(world)) return fires;
  return isGateOpen(world) ? [GATE] : [];
}

// From 0, when the ground is still, to 1.
export function quakeOf(world) {
  if (!isFleeing(world)) return 0;
  const { time } = world.flight;
  if (time < QUAKE.ends) return Math.max(0, Math.min(1, (time - QUAKE.from) / (QUAKE.full - QUAKE.from), (QUAKE.ends - time) / (QUAKE.ends - QUAKE.eases)));
  const since = (time - QUAKE.ends) % QUAKE.againEvery - (QUAKE.againEvery - QUAKE.again);
  return since > 0 ? Math.sin((since / QUAKE.again) * Math.PI) * QUAKE.againStrength : 0;
}

export function gateShown(world) {
  const { flight, time } = world;
  if (isGateOpen(world)) {
    const strain = Math.max(0, (flight.time - FLIGHT.warns) / (FLIGHT.closes - FLIGHT.warns));
    return { ...GATE, size: Math.min(1, (flight.time - FLIGHT.opens) / OPENING_SECONDS) * (1 - strain * (1 - SMALLEST)) };
  }
  const left = isSettled(world) ? 1 - (time - flight.arrivedAt) / FADING_SECONDS : 0;
  return left > 0 ? { ...ARRIVAL, size: left } : null;
}
