import { Container } from 'pixi.js';
import { addLight, glyphSprite } from './stage.js';

const WIDTH = 1.15;
const LIFT = 1.75;
const LOOKING_SECONDS = 3.5;
const TURN_RATE = 7;
const LIGHT = Object.freeze({ radius: 3.6, tint: 0x8fc0ff });
// The layers of the eye, from the back to the front. The nearer one lies, the further it moves when the eye turns.
const LAYERS = Object.freeze([
  { width: 0.66, moves: 0.1, tint: 0xf3f0e6 }, { width: 0.44, moves: 0.17, tint: 0x6fb7e6 }, { width: 0.22, moves: 0.22, tint: 0x10121c },
]);
const WIDENED = 1.3;
const BLINDING_SECONDS = 1.6;
const BLIND = Object.freeze({ tint: 0xf6f2e6, width: 1.02 });
// Broken lines across the glass, each through the points listed, as shares of its width.
const CRACKS = Object.freeze([
  [[-0.26, -0.43], [-0.04, -0.16], [-0.14, 0.05], [0.12, 0.2], [0.05, 0.49]], [[-0.04, -0.16], [0.2, -0.22], [0.47, -0.08]], [[-0.14, 0.05], [-0.3, 0.02], [-0.47, 0.16]], [[0.12, 0.2], [0.3, 0.16], [0.4, 0.3]],
]);
const CRACK_OVERLAP = 1.12;
const CRACK_WIDTH = 0.045;
const CRACK_TINT = 0x3a3640;
const LOOSENED = Object.freeze({ letters: 16, spread: 4 });

// The eye in the stone: it watches over the village, looks at whoever touches it, and goes blind when the flight begins.
export function createGlassEye(stage, world, effects) {
  const stone = [...world.props.values()].find(({ kind }) => kind === 'glassEye');
  if (!stone) return { lookAt() {}, update() {} };
  const middle = { x: stone.x, y: stone.y - LIFT };
  const view = new Container();
  const layers = LAYERS.map(({ width, tint }) => glyphSprite('disc', width * WIDTH, { anchorY: 0.5, tint }));
  const white = glyphSprite('disc', WIDTH, { anchorY: 0.5, tint: BLIND.tint });
  const cracks = CRACKS.flatMap((points) => points.slice(1).map((to, i) => createCrack(points[i], to)));
  view.addChild(glyphSprite('eyeGlass', WIDTH, { anchorY: 0.5 }), ...layers, white, ...cracks);
  view.position.set(middle.x, middle.y);
  view.zIndex = stone.y + 0.01;
  stage.objects.addChild(view);
  const light = addLight(stage, middle.x, middle.y, LIGHT.radius, LIGHT.tint);
  const gaze = directionTo(middle, world.map.camp);
  let seen = null;
  let left = 0;
  let widened = 1;
  return {
    lookAt(hero) {
      seen = hero;
      left = LOOKING_SECONDS;
      // Words already in the air would hide the eye.
      effects.hush(hero);
      for (let i = 0; i < LOOSENED.letters; i += 1) {
        const x = stone.x + (Math.random() - 0.5) * LOOSENED.spread;
        const y = stone.y + (Math.random() - 0.5) * LOOSENED.spread * 0.6;
        effects.driftOff(x, y, Math.atan2(middle.y - y, middle.x - x));
      }
    },
    update(time, dt) {
      view.renderable = !stone.blanked;
      light.renderable = !stone.blanked;
      if (stone.blanked) return;
      const blindness = world.flight ? Math.min(1, world.flight.time / BLINDING_SECONDS) : 0;
      // Once it is going blind it can't look away.
      if (!world.flight) left = Math.max(0, left - dt);
      const isLooking = seen !== null && left > 0;
      const goal = directionTo(middle, isLooking ? seen : world.map.camp);
      const ease = 1 - Math.exp(-dt * TURN_RATE);
      gaze.x += (goal.x - gaze.x) * ease;
      gaze.y += (goal.y - gaze.y) * ease;
      widened += ((isLooking ? WIDENED : 1) - widened) * ease;
      layers.forEach((layer, i) => layer.position.set(gaze.x * LAYERS[i].moves * WIDTH, gaze.y * LAYERS[i].moves * WIDTH));
      const pupil = LAYERS.at(-1).width * WIDTH * widened;
      layers.at(-1).setSize(pupil, pupil);
      white.visible = blindness > 0;
      // The white spreads from the pupil.
      const { x, y } = layers.at(-1);
      white.position.set(x * (1 - blindness), y * (1 - blindness));
      white.setSize(blindness * BLIND.width * WIDTH, blindness * BLIND.width * WIDTH);
      for (const crack of cracks) crack.visible = blindness === 1;
      light.alpha = (1 - blindness) * (0.85 + Math.sin(time * 1.7) * 0.1);
    },
  };
}

function directionTo(from, { x, y }) {
  const away = Math.hypot(x - from.x, y - from.y) || 1;
  return { x: (x - from.x) / away, y: (y - from.y) / away };
}

function createCrack([fromX, fromY], [toX, toY]) {
  const length = Math.hypot(toX - fromX, toY - fromY);
  const crack = glyphSprite('|', length * WIDTH * CRACK_OVERLAP, { anchorY: 0.5, tint: CRACK_TINT });
  crack.width = CRACK_WIDTH;
  crack.position.set(((fromX + toX) / 2) * WIDTH, ((fromY + toY) / 2) * WIDTH);
  crack.rotation = Math.atan2(toY - fromY, toX - fromX) - Math.PI / 2;
  return crack;
}
