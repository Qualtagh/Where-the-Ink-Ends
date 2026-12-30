import { addLight, glyphSprite } from './stage.js';

const ARROW_SPEED = 21;
const ARROW_RANGE_SECONDS = 0.75;
const SPELL = 'burn·it·down·';
const SPELL_COLOUR = 0xffb45c;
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
    script(caster, target) {
      const from = { x: caster.x, y: caster.y - 0.7 };
      const angle = Math.atan2(target.y - 0.5 - from.y, target.x - from.x);
      const length = Math.hypot(target.x - from.x, target.y - 0.5 - from.y);
      const upsideDown = Math.cos(angle) < 0;
      const count = Math.max(1, Math.floor((length - 0.8) / 0.3));
      for (let i = 0; i < count; i += 1) {
        const along = 0.9 + i * 0.3;
        const at = upsideDown ? count - 1 - i : i;
        const letter = glyphSprite(SPELL[at % SPELL.length], 1, { anchorY: 0.5, tint: SPELL_COLOUR });
        letter.scale.set(0.0036);
        letter.rotation = angle + (upsideDown ? Math.PI : 0);
        const baseX = from.x + Math.cos(angle) * along;
        const baseY = from.y + Math.sin(angle) * along;
        letter.position.set(baseX, baseY);
        add(letter, 0.45 + i * 0.012, (item) => {
          const wave = Math.sin(i * 0.8 + item.seconds * 26) * 0.09;
          letter.position.set(baseX - Math.sin(angle) * wave, baseY + Math.cos(angle) * wave);
          letter.alpha = Math.min(1, (item.seconds / item.total) * 1.6);
        });
      }
      flash(stage, arriving, target.x, target.y - 0.4, 4.5, SPELL_COLOUR, 0.4);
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

function flash(stage, arriving, x, y, radius, tint, seconds) {
  const sprite = addLight(stage, x, y, radius, tint);
  arriving.push({ sprite, seconds, total: seconds, step: (item) => { sprite.alpha = item.seconds / item.total; } });
}
