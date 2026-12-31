import { Container } from 'pixi.js';
import { isOffGuard, sees } from '../../shared/combat.js';
import { lightsAround } from '../../shared/light.js';
import { isSearching } from '../../shared/search.js';
import { sightReach, WATCH } from '../../shared/watch.js';
import { isWary } from '../../shared/wardens.js';
import { mixHex } from '../art/colour.js';
import { heightOf } from './figures.js';
import { glyphSprite } from './stage.js';

const SHOWN_WITHIN = 20;
const RAYS = 9;
const RING_GAP = 0.8;
const FIRST_RING = 1.2;
const CALM = Object.freeze({ night: '#e6dcc6', day: '#6b5038' });
const ALERT = '#c8402c';
const GROUND_LEVEL = -1;

export function createWatch(stage, foe) {
  const gaze = new Container();
  gaze.zIndex = GROUND_LEVEL;
  const marks = [];
  for (let away = FIRST_RING; away <= foe.post.watch; away += RING_GAP) {
    for (let ray = 0; ray < RAYS; ray += 1) {
      const mark = glyphSprite('gazeMark', 0.17, { anchorY: 0.5 });
      gaze.addChild(mark);
      marks.push({ mark, away, turn: ((ray / (RAYS - 1)) * 2 - 1) * WATCH.halfAngle, fade: 1 - (away / foe.post.watch) * 0.6 });
    }
  }
  const eye = glyphSprite('eye', 0.6);
  stage.objects.addChild(gaze);
  stage.effects.addChild(eye);
  let calm = CALM.night;
  stage.onDaylight(gaze, (daylight) => { calm = daylight > 0.5 ? CALM.day : CALM.night; });

  return {
    update(world) {
      const { hero } = world;
      const searching = isSearching(world, foe);
      const shown = (searching || (isOffGuard(foe) && isWary(world, foe))) && Math.hypot(hero.x - foe.x, hero.y - foe.y) < SHOWN_WITHIN;
      gaze.renderable = shown;
      // An eye opens as suspicion grows, and closes as a search is given up.
      const notice = Math.min(1, searching ? foe.interest / foe.patience : foe.notice);
      eye.visible = shown && notice > 0;
      if (!shown) return;
      gaze.position.set(foe.x, foe.y);
      const tint = mixHex(calm, ALERT, notice);
      const lights = world.night ? lightsAround(world, foe, foe.post.watch) : [];
      for (const { mark, away, turn, fade } of marks) {
        const x = Math.cos(foe.aim + turn) * away;
        const y = Math.sin(foe.aim + turn) * away;
        mark.position.set(x, y);
        mark.rotation = foe.aim + turn;
        mark.tint = tint;
        const spot = { x: foe.x + x, y: foe.y + y };
        mark.alpha = away <= sightReach(world, foe, spot, lights) && sees(world, foe, spot) ? fade : 0;
      }
      eye.position.set(foe.x, foe.y - heightOf(foe.kind) - 0.2);
      eye.alpha = 0.35 + notice * 0.65;
      eye.scale.set((0.35 + notice * 0.45) / eye.texture.height);
    },
    remove() {
      gaze.destroy({ children: true });
      eye.destroy();
    },
  };
}
