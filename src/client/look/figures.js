import { Container } from '/node_modules/pixi.js/dist/pixi.mjs';
import { addLight, castShadow, glyphSprite } from './stage.js';

const WEAPON_POINTS = Object.freeze({ 
  bow: -Math.PI / 4, wand: -Math.PI / 4, sword: (Math.PI * 3) / 4, blightSword: (Math.PI * 3) / 4,
});
const SWUNG = new Set(['sword', 'blightSword']);
const HURT_TINT = 0xe05a44;
const LIFE_WIDTH = 0.9;
const GLOW = Object.freeze({
  blighted: { radius: 2, tint: 0xd8d0bc, strength: 0.75 },
  leader: { radius: 6.5, tint: 0xffcf96, strength: 0.6 },
});

export function createFigure(stage, actor) {
  const root = new Container();
  const body = new Container();
  root.addChild(body);
  const boots = actor.looks.person ? addPerson(body, actor.looks) : addBeast(body, actor.looks);
  const weapon = actor.looks.weapon ? glyphSprite(actor.looks.weapon, 0.95, { anchorY: 0.5 }) : null;
  if (weapon) root.addChild(weapon);
  const life = glyphSprite('block', 0.09, { anchorX: 0, tint: actor.ally ? 0x93a860 : 0xe6dcc6 });
  root.addChild(life);
  stage.objects.addChild(root);
  const shadow = castShadow(stage, actor.x, actor.y, actor.looks.height * 0.62);
  const glow = GLOW[actor.looks.glow];
  const light = glow ? addLight(stage, actor.x, actor.y, glow.radius, glow.tint, glow.strength) : null;

  return {
    update(time) {
      const moving = Math.hypot(actor.vx, actor.vy) > 0.3;
      const step = moving ? Math.sin(time * 13 + actor.seed) : 0;
      const lunge = Math.max(0, actor.swing) * 0.35;
      root.position.set(actor.x + Math.cos(actor.aim) * lunge, actor.y + Math.sin(actor.aim) * lunge);
      root.zIndex = actor.y;
      shadow.position.set(actor.x, actor.y);
      light?.position.set(actor.x, actor.y - actor.looks.height * 0.5);
      body.scale.x = Math.cos(actor.aim) > 0 ? -1 : 1;
      body.y = -Math.abs(step) * 0.09;
      body.rotation = step * 0.05;
      body.scale.y = 1 + (moving ? 0 : Math.sin(time * 2.4 + actor.seed) * 0.015);
      boots.forEach((boot, i) => {
        boot.y = -Math.max(0, i === 0 ? step : -step) * 0.16;
      });
      const tint = actor.hurt > 0 ? HURT_TINT : 0xffffff;
      for (const part of body.children) part.tint = tint;
      if (weapon) poseWeapon(weapon, actor);
      life.visible = actor.health < actor.maxHealth;
      life.setSize(LIFE_WIDTH * Math.max(0, actor.health / actor.maxHealth), 0.09);
      life.position.set(-LIFE_WIDTH / 2, -actor.looks.height - 0.12);
    },
    remove() {
      root.destroy({ children: true });
      shadow.destroy();
      light?.destroy();
    },
  };
}

function poseWeapon(weapon, actor) {
  const swing = SWUNG.has(actor.looks.weapon) ? (actor.swing > 0 ? 1.3 - actor.swing * 2.6 : -0.7) : 0;
  const angle = actor.aim + swing * (Math.cos(actor.aim) < 0 ? -1 : 1);
  weapon.rotation = angle - WEAPON_POINTS[actor.looks.weapon];
  weapon.position.set(Math.cos(angle) * 0.66, -0.5 + Math.sin(angle) * 0.4);
}

function addPerson(body, { head, clothes, hat, boots: footwear = 'boot' }) {
  const boots = [-0.17, 0.17].map((x) => {
    const boot = glyphSprite(footwear, 0.42);
    boot.x = x;
    return boot;
  });
  const torso = glyphSprite(clothes, 0.88);
  torso.y = -0.22;
  const face = glyphSprite(head, 0.78);
  face.y = -0.92;
  body.addChild(...boots, torso, face);
  if (hat) {
    const cover = glyphSprite(hat, 0.62);
    cover.y = -1.31;
    body.addChild(cover);
  }
  return boots;
}

function addBeast(body, { glyph, height }) {
  body.addChild(glyphSprite(glyph, height));
  return [];
}
