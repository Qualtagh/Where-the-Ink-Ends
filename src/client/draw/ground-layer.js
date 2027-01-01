import { Container, Sprite } from 'pixi.js';
import { FIELD } from '../../shared/map.js';
import { textureOf } from '../art/library.js';
import { CHUNK, paintChunk, readChunk } from './ground.js';

const KEEP_DISTANCE = 2;

export function createGroundLayer(pixelsPerUnit) {
  const layer = { night: new Container(), day: new Container() };
  const chunks = new Map();
  const columns = Math.ceil(FIELD.width / CHUNK);
  const rows = Math.ceil(FIELD.height / CHUNK);

  const startChunk = (column, row) => {
    const chunk = { sprites: [], steps: [] };
    let cells;
    const paint = (time) => () => {
      const sprite = new Sprite(textureOf(paintChunk(cells, pixelsPerUnit, time)));
      sprite.setSize(CHUNK, CHUNK);
      sprite.position.set(column * CHUNK, row * CHUNK);
      layer[time].addChild(sprite);
      chunk.sprites.push(sprite);
    };
    chunk.steps.push(() => { cells = readChunk(column, row); }, paint('night'), paint('day'));
    return chunk;
  };
  const drop = (key) => {
    for (const sprite of chunks.get(key).sprites) sprite.destroy({ texture: true, textureSource: true });
    chunks.delete(key);
  };

  return {
    ...layer,
    clear() {
      for (const key of chunks.keys()) drop(key);
    },
    show(left, top, right, bottom) {
      const [firstColumn, firstRow, lastColumn, lastRow] = [left, top, right, bottom].map((edge) => Math.floor(edge / CHUNK));
      let stepTaken = false;
      for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
          const key = row * columns + column;
          const distance = Math.max(firstColumn - column, column - lastColumn, firstRow - row, row - lastRow);
          if (distance > KEEP_DISTANCE && chunks.has(key)) drop(key);
          if (distance > 1) continue;
          if (!chunks.has(key)) chunks.set(key, startChunk(column, row));
          const { steps } = chunks.get(key);
          if (distance <= 0) {
            while (steps.length > 0) steps.shift()();
          } else if (steps.length > 0 && !stepTaken) {
            steps.shift()();
            stepTaken = true;
          }
        }
      }
    },
  };
}
