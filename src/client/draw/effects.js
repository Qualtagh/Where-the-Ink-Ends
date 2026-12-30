import { CHEST } from '../../shared/combat.js';
import { heightOf } from './figures.js';
import { addLight, glyphSprite } from './stage.js';

const EMBER_COLOURS = Object.freeze([0xffe0a0, 0xffb45c, 0xf0803c]);
const FIRE_LIGHT = 0xffa552;
const LETTERS = 'aeiousrtnlk';
const CROWDED = 700;
const FALL = 13;
const UNDERFOOT = -0.5;
const STRIKES = Object.freeze({
  slash: { glyph: 'slash', height: 1.7, reach: 1.15 },
  bite: { glyph: 'scratch', height: 0.35, reach: 0.85 },
  scratch: { glyph: 'scratch', height: 0.6, reach: 0.85 },
});

export function createEffects(stage) {
  let live = [];
  let arriving = [];
  const flights = new Map();

  const keep = (sprite, seconds, animate) => arriving.push({ sprite, seconds, total: seconds, animate });
  const add = (sprite, seconds, animate) => {
    stage.effects.addChild(sprite);
    keep(sprite, seconds, animate);
  };
  const flash = (x, y, radius) => {
    const light = addLight(stage, x, y, radius, FIRE_LIGHT);
    keep(light, 0.45, (share) => { light.alpha = share; });
  };
  const ember = (x, y, angle, speed) => {
    const tint = EMBER_COLOURS[Math.floor(Math.random() * EMBER_COLOURS.length)];
    const spark = glyphSprite('spark', 0.12 + Math.random() * 0.2, { anchorY: 0.5, tint });
    spark.position.set(x, y);
    add(spark, 0.25 + Math.random() * 0.35, (share, dt) => {
      spark.x += Math.cos(angle) * speed * share * dt;
      spark.y += (Math.sin(angle) * speed * share - 0.7) * dt;
      spark.alpha = share;
    });
  };

  return {
    arrow(shot) {
      const sprite = glyphSprite('arrow', 0.3, { anchorY: 0.5 });
      sprite.rotation = shot.angle;
      stage.effects.addChild(sprite);
      flights.set(shot, { sprite, animate: () => sprite.position.set(shot.x, shot.y - CHEST) });
    },
    fireball(shot) {
      const flame = glyphSprite('fire', 0.95, { anchorY: 0.78 });
      const angle = Math.atan2(shot.goalY - shot.y, shot.goalX - shot.x);
      const light = addLight(stage, shot.x, shot.y, 4, FIRE_LIGHT);
      let untilEmber = 0;
      flame.rotation = angle - Math.PI / 2;
      stage.effects.addChild(flame);
      flights.set(shot, {
        sprite: flame,
        light,
        animate(dt) {
          flame.position.set(shot.x, shot.y - CHEST);
          flame.skew.x = Math.sin(shot.left * 40) * 0.12;
          light.position.copyFrom(flame.position);
          untilEmber -= dt;
          if (untilEmber > 0) return;
          untilEmber = 0.025;
          ember(flame.x, flame.y, angle + Math.PI + (Math.random() - 0.5) * 0.9, 2.5);
        },
      });
    },
    burst(x, y) {
      const burst = glyphSprite('burst', 1, { anchorY: 0.5 });
      const size = burst.scale.x;
      burst.position.set(x, y - 0.4);
      add(burst, 0.24, (share) => {
        burst.scale.set(size * (3 - share * 2));
        burst.alpha = share;
      });
      for (let i = 0; i < 18; i += 1) ember(x, y - 0.4, (i / 18) * Math.PI * 2 + Math.random() * 0.4, 4 + Math.random() * 5);
      flash(x, y, 6.5);
    },
    swing({ attack, x, y, angle }) {
      const { glyph, height, reach } = STRIKES[attack];
      const sprite = glyphSprite(glyph, height, { anchorY: 0.5 });
      sprite.position.set(x + Math.cos(angle) * reach, y - 0.5 + Math.sin(angle) * reach);
      sprite.rotation = angle;
      add(sprite, 0.16, (share) => { sprite.alpha = share; });
    },
    dissolve(x, y, height) {
      const count = live.length > CROWDED ? 4 : Math.round(6 + height * 6);
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + Math.random();
        const speed = 1 + Math.random() * 3;
        const floor = y + Math.sin(angle) * 0.7;
        const letter = glyphSprite(LETTERS[i % LETTERS.length], 0.26, { anchorY: 0.5, tint: 0xe6dcc6 });
        let rise = 2.5 + Math.random() * 2;
        letter.position.set(x, y - height * 0.5);
        letter.zIndex = UNDERFOOT;
        stage.objects.addChild(letter);
        keep(letter, 1.5 + Math.random(), (share, dt) => {
          letter.alpha = Math.min(1, share * 2);
          if (letter.y >= floor && rise < 0) return;
          rise -= FALL * dt;
          letter.x += Math.cos(angle) * speed * dt;
          letter.y -= rise * dt;
          letter.rotation += speed * dt * 2;
        });
      }
    },
    fell(actor) {
      this.dissolve(actor.x, actor.y, heightOf(actor.kind));
    },
    update(dt, shots) {
      const flying = new Set(shots);
      for (const [shot, flight] of flights) {
        if (flying.has(shot)) {
          flight.animate(dt);
          continue;
        }
        flight.sprite.destroy();
        flight.light?.destroy();
        flights.delete(shot);
      }
      const current = live.concat(arriving);
      arriving = [];
      live = current.filter((item) => {
        item.seconds -= dt;
        if (item.seconds <= 0) {
          item.sprite.destroy();
          return false;
        }
        item.animate(item.seconds / item.total, dt);
        return true;
      });
    },
  };
}
