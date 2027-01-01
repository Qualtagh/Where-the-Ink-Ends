// The gate that the king's mages open during the flight, and what can be told from the time since the Eye went blind.
export const GATE = Object.freeze({ x: 14.5, y: 33, light: 4.6 });
export const ARRIVAL = Object.freeze({ x: 57, y: 153.4 });
export const FLIGHT = Object.freeze({ surge: 3, opens: 15, warns: 65, closes: 90, rescue: 150 });
const OPENING_SECONDS = 0.8;
const FADING_SECONDS = 3;
const SMALLEST = 0.4;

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

export function gateShown(world) {
  const { flight, time } = world;
  if (isGateOpen(world)) {
    const strain = Math.max(0, (flight.time - FLIGHT.warns) / (FLIGHT.closes - FLIGHT.warns));
    return { ...GATE, size: Math.min(1, (flight.time - FLIGHT.opens) / OPENING_SECONDS) * (1 - strain * (1 - SMALLEST)) };
  }
  const left = isSettled(world) ? 1 - (time - flight.arrivedAt) / FADING_SECONDS : 0;
  return left > 0 ? { ...ARRIVAL, size: left } : null;
}
