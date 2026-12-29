import { Container, Sprite } from '/node_modules/pixi.js/dist/pixi.mjs';
import { glyphById } from '../shared/glyphs.js';
import { entityById } from '../shared/world.js';
import { ATLAS_BAKE_PX } from './atlas.js';

export const PIXELS_PER_UNIT = 36;

export function createRenderer(app, atlas) {
  const terrainLayer = new Container();
  const unitLayer = new Container();
  app.stage.addChild(terrainLayer);
  app.stage.addChild(unitLayer);

  return {
    app,
    atlas,
    terrainLayer,
    unitLayer,
    sprites: new Map(),
    draw(world, camera) {
      const seen = new Set();
      for (const mark of world.terrain) {
        place(this, seen, terrainLayer, `t:${mark.id}`, mark.glyphId, mark.x, mark.y, 1, 0, camera);
      }
      for (const entity of world.entities) {
        place(
          this,
          seen,
          unitLayer,
          `e:${entity.id}`,
          entity.glyphId,
          entity.x,
          entity.y,
          1,
          entity.facing ?? 0,
          camera,
        );
      }
      const hero = entityById(world, world.heroId);
      if (hero?.heldGlyphId) {
        place(this, seen, unitLayer, 'held', hero.heldGlyphId, hero.x + 0.45, hero.y + 0.35, 0.7, hero.facing ?? 0, camera);
      }
      for (const [key, sprite] of this.sprites) {
        if (seen.has(key)) continue;
        sprite.destroy();
        this.sprites.delete(key);
      }
    },
  };
}

function place(renderer, seen, layer, key, glyphId, x, y, scale, rotation, camera) {
  const glyph = glyphById(glyphId);
  const texture = renderer.atlas[glyphId];
  if (!glyph || !texture) return;

  let sprite = renderer.sprites.get(key);
  if (!sprite) {
    sprite = new Sprite(texture);
    sprite.anchor.set(0.5);
    layer.addChild(sprite);
    renderer.sprites.set(key, sprite);
  } else if (sprite.texture !== texture) {
    sprite.texture = texture;
  }

  const zoom = camera.zoom ?? 1;
  const unit = PIXELS_PER_UNIT * zoom;
  sprite.x = (x - camera.x) * unit;
  sprite.y = (y - camera.y) * unit;
  sprite.rotation = rotation;
  sprite.scale.set((glyph.size * scale * unit) / ATLAS_BAKE_PX);
  seen.add(key);
}
