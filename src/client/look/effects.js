import { addLight, glyphSprite } from './stage.js';

const ARROW_SPEED = 21;
const ARROW_RANGE_SECONDS = 0.75;
const FIREBALL_SPEED = 13;
const EMBER_COLOURS = Object.freeze([0xffe0a0, 0xffb45c, 0xf0803c]);
const FIRE_LIGHT = 0xffa552;
const LETTERS = 'aeiousrtnlk';
const STRIKE_GLYPHS = Object.freeze({ slash: ['slash', 1.7], bite: ['scratch', 0.35], scratch: ['scratch', 0.6] });

export function createEffects(stage) {
  let live = [];
  let arriving = [];
  const add = (sprite, seconds, step = () => false) => {
    stage.effects.addChild(sprite);
    arriving.push({ sprite, seconds, total: seconds, step });
    return sprite;
  };

  const explode = ({ x, y }) => {
    const burst = glyphSprite('burst', 1, { anchorY: 0.5 });
    const size = burst.scale.x;
    burst.position.set(x, y);
    add(burst, 0.22, (item) => {
      burst.scale.set(size * (2.3 - (item.seconds / item.total) * 1.5));
      burst.alpha = item.seconds / item.total;
    });
    for (let i = 0; i < 16; i += 1) ember(add, x, y, (i / 16) * Math.PI * 2 + Math.random() * 0.4, 3 + Math.random() * 4);
    flash(stage, arriving, x, y, 6, FIRE_LIGHT, 0.45);
  };

  return {
    arrow(source, angle, strikes) {
      const sprite = glyphSprite('arrow', 0.3, { anchorY: 0.5 });
      sprite.position.set(source.x, source.y);
      sprite.rotation = angle;
      add(sprite, ARROW_RANGE_SECONDS, (item, dt) => {
        sprite.x += Math.cos(angle) * ARROW_SPEED * dt;
        sprite.y += Math.sin(angle) * ARROW_SPEED * dt;
        return strikes(sprite);
      });
    },
    fireball(caster, target, land) {
      const from = { x: caster.x + Math.cos(caster.aim) * 0.9, y: caster.y - 0.7 };
      const goal = { x: target.x, y: target.y - 0.4 };
      const angle = Math.atan2(goal.y - from.y, goal.x - from.x);
      const seconds = Math.max(0.05, Math.hypot(goal.x - from.x, goal.y - from.y) / FIREBALL_SPEED);
      const flame = glyphSprite('fire', 0.95, { anchorY: 0.78 });
      const light = addLight(stage, from.x, from.y, 4, FIRE_LIGHT);
      flame.rotation = angle - Math.PI / 2;
      let untilEmber = 0;
      add(flame, seconds, (item, dt) => {
        const travelled = 1 - Math.max(0, item.seconds) / item.total;
        flame.position.set(from.x + (goal.x - from.x) * travelled, from.y + (goal.y - from.y) * travelled);
        flame.skew.x = Math.sin(item.seconds * 40) * 0.12;
        light.position.copyFrom(flame.position);
        untilEmber -= dt;
        if (untilEmber <= 0) {
          untilEmber = 0.025;
          ember(add, flame.x, flame.y, angle + Math.PI + (Math.random() - 0.5) * 0.9, 2.5);
        }
        if (item.seconds > 0) return;
        light.destroy();
        explode(goal);
        land();
      });
    },
    strike(kind, actor, angle) {
      const [name, height] = STRIKE_GLYPHS[kind];
      const reach = kind === 'slash' ? 1.15 : 0.85;
      const sprite = glyphSprite(name, height, { anchorY: 0.5 });
      sprite.position.set(actor.x + Math.cos(angle) * reach, actor.y - 0.5 + Math.sin(angle) * reach);
      sprite.rotation = angle;
      add(sprite, 0.16, (item) => { sprite.alpha = item.seconds / item.total; });
    },
    dissolve(actor) {
      const count = Math.round(7 + actor.looks.height * 7);
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + Math.random();
        const speed = 1 + Math.random() * 3;
        const letter = glyphSprite(LETTERS[i % LETTERS.length], 0.24, { anchorY: 0.5, tint: actor.ally ? 0xd8a070 : 0xe6dcc6 });
        letter.position.set(actor.x, actor.y - actor.looks.height * 0.5);
        let rise = 2.5 + Math.random() * 2;
        const floor = actor.y + Math.sin(angle) * 0.7;
        add(letter, 1.5 + Math.random(), (item, dt) => {
          letter.alpha = Math.min(1, item.seconds);
          if (letter.y >= floor && rise < 0) return;
          rise -= 13 * dt;
          letter.x += Math.cos(angle) * speed * dt;
          letter.y -= rise * dt;
          letter.rotation += speed * dt * 2;
        });
      }
    },
    update(dt) {
      const current = live.concat(arriving);
      arriving = [];
      live = current.filter((item) => {
        item.seconds -= dt;
        const finished = item.step(item, dt) === true || item.seconds <= 0;
        if (finished) item.sprite.destroy();
        return !finished;
      });
    },
  };
}

function ember(add, x, y, angle, speed) {
  const tint = EMBER_COLOURS[Math.floor(Math.random() * EMBER_COLOURS.length)];
  const spark = glyphSprite('spark', 0.12 + Math.random() * 0.2, { anchorY: 0.5, tint });
  spark.position.set(x, y);
  add(spark, 0.25 + Math.random() * 0.35, (item, dt) => {
    const life = Math.max(0, item.seconds / item.total);
    spark.x += Math.cos(angle) * speed * life * dt;
    spark.y += (Math.sin(angle) * speed * life - 0.7) * dt;
    spark.alpha = life;
  });
}

function flash(stage, arriving, x, y, radius, tint, seconds) {
  const sprite = addLight(stage, x, y, radius, tint);
  arriving.push({ sprite, seconds, total: seconds, step: (item) => { sprite.alpha = item.seconds / item.total; } });
}
