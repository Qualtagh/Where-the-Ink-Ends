import { createControls } from './controls.js';
import { createStage } from './draw/stage.js';
import { createView } from './draw/view.js';
import { createFriends } from './friends.js';
import { createPanel } from './panel.js';
import { takePicture } from './picture-taker.js';
import { keepPulse } from './pulse.js';

const LONGEST_FRAME = 0.05;

// Shows one world and lets one player play in it. What moves that world is the game's own matter.
export function openScreen({ app, scene, tooltip, menu, game, canTurnSky, isPaused = () => false }) {
  const { world, player } = game;
  const stage = createStage(app);
  const view = createView(stage, world, player);
  const controls = createControls({ canvas: app.canvas, scene, stage, world, player, storage: localStorage });
  const panel = createPanel({ scene, world, player, controls, tooltip, menu, canTurnSky });
  const friends = createFriends(scene, tooltip, stage, world, player, controls);
  stage.follow(player.hero, 0);

  const beat = (elapsed) => {
    const seconds = Math.min(LONGEST_FRAME, elapsed);
    if (isPaused()) {
      // Time stands still, but the screen may be turned.
      stage.follow(player.hero, seconds);
      stage.drawLight(world.night, 0);
      tooltip.update(false);
      return;
    }
    game.advance(seconds, controls.read());
    view.update(seconds, controls.pointed(), controls.revealing(), controls.planned());
    stage.follow(player.hero, seconds);
    stage.drawLight(world.night, seconds);
    panel.update(seconds);
    friends.update();
    game.afterBeat(seconds);
  };
  const tick = ({ deltaMS }) => beat(deltaMS / 1000);
  app.ticker.add(tick);
  keepPulse(scene.signal, (seconds) => {
    if (game.isShared()) beat(seconds);
  });
  scene.signal.addEventListener('abort', () => {
    app.ticker.remove(tick);
    stage.remove();
  });
  return { takePicture: () => takePicture(app, stage.toScreen(player.hero)) };
}
