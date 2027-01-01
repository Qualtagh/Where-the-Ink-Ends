import { Container, Text } from 'pixi.js';
import { CHEST } from '../../shared/combat.js';
import { FONT } from '../art/fonts.js';
import { dayName, hasDayLook } from '../art/library.js';
import { heightOf } from './figures.js';
import { addLight, glyphSprite } from './stage.js';

const EMBER_COLOURS = Object.freeze([0xffe0a0, 0xffb45c, 0xf0803c]);
const FIRE_LIGHT = 0xffa552;
const WEAK_SPOT_TINT = 0xffe08a;
const THROW_ARC = 2.2;
const SHARDS = 14;
const DANGER = 0xd8452f;
const CLAY = 0xc4774f;
const LETTERS = 'aeiousrtnlk';
const CROWDED = 700;
const FALL = 13;
const UNDERFOOT = -0.5;
const STUCK_SECONDS = 3;
const TOPPLE_SECONDS = 1.1;
const LOOSE_SECONDS = 3.5;
const SPEECH_SECONDS = 5;
const BUBBLE_LIFT = 1.8;
const BUBBLE_INK = 0x5c4633;
const ROW_HEIGHT = 0.9;
const WORD_WIDTH = 0.85;
const KNOCKS = Object.freeze({ count: 3, seconds: 0.35, width: 1.6 });
const BEFORE_EMOJI = / (?=\p{Extended_Pictographic})/gu;
const UNBREAKABLE_SPACE = '\u00a0';
const LINE = Object.freeze({ fontPx: 48, size: 0.46, leastPx: 12, widest: 7.5, padding: 0.25 });
const STRIKES = Object.freeze({
  slash: { glyph: 'slash', height: 1.7, reach: 1.15 },
  bite: { glyph: 'scratch', height: 0.35, reach: 0.85 },
  scratch: { glyph: 'scratch', height: 0.6, reach: 0.85 },
});

function buildBubble(width, height) {
  const bubble = new Container();
  const paper = glyphSprite('bubble', 1);
  paper.setSize(width, height);
  bubble.addChild(paper);
  return bubble;
}

function buildLineBubble(line, pixelsPerUnit) {
  const { fontPx, size, leastPx, widest, padding } = LINE;
  const scale = Math.max(size, leastPx / pixelsPerUnit) / fontPx;
  const text = new Text({
    text: line.replace(BEFORE_EMOJI, UNBREAKABLE_SPACE),
    anchor: { x: 0.5, y: 1 },
    style: { fontFamily: [FONT.SANS, FONT.EMOJI], fontSize: fontPx, fill: BUBBLE_INK, align: 'center', wordWrap: true, wordWrapWidth: widest / scale },
  });
  text.scale.set(scale);
  text.y = -padding;
  const bubble = buildBubble(text.width + padding * 2, text.height + padding * 2);
  bubble.addChild(text);
  return bubble;
}

// Words stand in one row, or in several when they are given as a list of rows.
export function buildPictureBubble(words) {
  const rows = Array.isArray(words[0]) ? words : [words];
  const longest = Math.max(...rows.map((row) => row.length));
  const bubble = buildBubble(longest * WORD_WIDTH + 0.4, rows.length * ROW_HEIGHT + 0.2);
  rows.forEach((row, down) => row.forEach((word, across) => {
    const sprite = glyphSprite(hasDayLook(word) ? dayName(word) : word, 0.7, { anchorY: 0.5 });
    const fit = Math.min(1, 0.75 / Math.max(sprite.width, sprite.height));
    sprite.scale.set(sprite.scale.x * fit);
    if (word.length === 1) sprite.tint = BUBBLE_INK;
    sprite.position.set((across - (longest - 1) / 2) * WORD_WIDTH, (down - rows.length + 0.5) * ROW_HEIGHT - 0.1);
    bubble.addChild(sprite);
  }));
  return bubble;
}

export function createEffects(stage) {
  let live = [];
  let arriving = [];
  const flights = new Map();

  const speech = new Map();
  const keep = (sprite, seconds, animate) => {
    const item = { sprite, seconds, total: seconds, animate };
    arriving.push(item);
    return item;
  };
  const add = (sprite, seconds, animate) => {
    stage.effects.addChild(sprite);
    return keep(sprite, seconds, animate);
  };
  const hush = (source) => speech.get(source)?.end();
  const hangBubble = (source, bubble) => {
    hush(source);
    const follow = () => bubble.position.set(source.x, source.y - BUBBLE_LIFT);
    follow();
    const item = add(bubble, SPEECH_SECONDS, (share) => {
      follow();
      bubble.alpha = Math.min(1, share * 8);
    });
    speech.set(source, { end: () => { item.seconds = 0; } });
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

  const fly = (shot, name, trail = () => {}) => {
    const sprite = glyphSprite(name, 0.6, { anchorY: 0.5 });
    stage.effects.addChild(sprite);
    flights.set(shot, {
      sprite,
      animate(dt) {
        const share = shot.left / shot.total;
        sprite.position.set(shot.x, shot.y - CHEST * share - Math.sin(share * Math.PI) * THROW_ARC);
        sprite.rotation += dt * 9;
        trail(sprite);
      },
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
    bomb(shot) {
      fly(shot, 'bomb', (sprite) => ember(sprite.x, sprite.y - 0.3, Math.random() * Math.PI * 2, 1.5));
    },
    vase(shot) {
      fly(shot, 'vase');
    },
    shatter(x, y) {
      for (let i = 0; i < SHARDS; i += 1) {
        const angle = (i / SHARDS) * Math.PI * 2 + Math.random();
        const shard = glyphSprite('▴', 0.16 + Math.random() * 0.14, { anchorY: 0.5, tint: CLAY });
        shard.position.set(x, y);
        add(shard, 0.5 + Math.random() * 0.4, (share, dt) => {
          shard.x += Math.cos(angle) * 3.5 * share * dt;
          shard.y += Math.sin(angle) * 2 * share * dt;
          shard.rotation += dt * 8 * share;
          shard.alpha = Math.min(1, share * 3);
        });
      }
    },
    weakSpot(x, y) {
      if (live.length > CROWDED) return;
      const star = glyphSprite('spark', 0.9, { anchorY: 0.5, tint: WEAK_SPOT_TINT });
      star.position.set(x, y - 0.8);
      add(star, 0.22, (share) => {
        star.rotation = share * 2;
        star.alpha = share;
      });
    },
    stick(x, y, angle) {
      const sprite = glyphSprite('arrow', 0.3, { anchorY: 0.5 });
      sprite.rotation = angle;
      sprite.position.set(x, y - CHEST);
      add(sprite, STUCK_SECONDS, (share) => { sprite.alpha = Math.min(1, share * 5); });
    },
    rise(item, x, y) {
      const sprite = glyphSprite(item, 0.6);
      sprite.position.set(x, y - 0.6);
      add(sprite, 0.9, (share, dt) => {
        sprite.y -= dt * 1.6 * share;
        sprite.alpha = Math.min(1, share * 2);
      });
    },
    topple(sprite) {
      const side = sprite.scale.x > 0 ? 1 : -1;
      keep(sprite, TOPPLE_SECONDS, (share) => {
        const fallen = Math.min(1, (1 - share) * 1.7);
        sprite.rotation = side * fallen * fallen * (Math.PI / 2);
        sprite.alpha = Math.min(1, share * 4);
      });
    },
    hush,
    speak(source, line) {
      hangBubble(source, buildLineBubble(line, stage.unit));
    },
    showPictures(source, words) {
      hangBubble(source, buildPictureBubble(words));
    },
    knock(x, y) {
      for (let i = 0; i < KNOCKS.count; i += 1) {
        const ring = glyphSprite('circle', 1, { anchorY: 0.5, tint: WEAK_SPOT_TINT, alpha: 0 });
        ring.position.set(x, y);
        const wait = i * KNOCKS.seconds;
        const total = wait + KNOCKS.seconds * 2;
        add(ring, total, (share) => {
          const heard = (1 - share) * total - wait;
          const spread = Math.max(0, heard / (KNOCKS.seconds * 2));
          ring.setSize(0.3 + spread * KNOCKS.width);
          ring.alpha = heard > 0 ? 1 - spread : 0;
        });
      }
    },
    burst(x, y, scale = 1) {
      const burst = glyphSprite('burst', 1, { anchorY: 0.5 });
      const size = burst.scale.x;
      burst.position.set(x, y - 0.4);
      add(burst, 0.24, (share) => {
        burst.scale.set(size * scale * (3 - share * 2));
        burst.alpha = share;
      });
      for (let i = 0; i < 18; i += 1) ember(x, y - 0.4, (i / 18) * Math.PI * 2 + Math.random() * 0.4, 4 + Math.random() * 5);
      flash(x, y, 6.5 * scale);
    },
    swing({ attack, x, y, angle, reach: weaponReach = 0 }) {
      const { glyph, height, reach: usualReach } = STRIKES[attack];
      const reach = Math.max(usualReach, weaponReach - 0.5);
      const sprite = glyphSprite(glyph, (height * reach) / usualReach, { anchorY: 0.5 });
      sprite.position.set(x + Math.cos(angle) * reach, y - 0.5 + Math.sin(angle) * reach);
      sprite.rotation = angle;
      add(sprite, 0.16, (share) => { sprite.alpha = share; });
    },
    driftOff(x, y, angle, pace = 0.6) {
      const letter = glyphSprite(LETTERS[Math.floor(Math.random() * LETTERS.length)], 0.26, { anchorY: 0.5, tint: 0x9c9078, alpha: 0 });
      letter.position.set(x, y);
      letter.zIndex = UNDERFOOT;
      stage.objects.addChild(letter);
      const turn = Math.random() - 0.5;
      keep(letter, LOOSE_SECONDS, (share, dt) => {
        letter.alpha = Math.sin(share * Math.PI) * 0.9;
        letter.rotation += turn * dt;
        letter.x += Math.cos(angle) * dt * pace;
        letter.y += (Math.sin(angle) * pace - 0.15) * dt;
      });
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
    warn({ x, y }, reach, seconds, isComing) {
      const ring = glyphSprite('circle', 1, { anchorY: 0.5, tint: DANGER });
      const spot = glyphSprite('disc', 1, { anchorY: 0.5, tint: DANGER, alpha: 0.25 });
      for (const mark of [ring, spot]) {
        mark.position.set(x, y);
        mark.zIndex = UNDERFOOT;
        stage.objects.addChild(mark);
      }
      ring.setSize(reach * 2, reach * 1.5);
      keep(ring, seconds, () => { ring.alpha = isComing() ? 1 : 0; });
      keep(spot, seconds, (share) => {
        spot.setSize(reach * 2 * (1 - share), reach * 1.5 * (1 - share));
        spot.alpha = isComing() ? 0.3 : 0;
      });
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
          item.sprite.destroy({ children: true });
          return false;
        }
        item.animate(item.seconds / item.total, dt);
        return true;
      });
    },
  };
}
