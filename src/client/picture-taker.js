import { context, createCanvas } from './art/bake.js';

const WIDTH = 240;
const HEIGHT = 160;
const LARGEST_SHARE = 0.8;
const WIDEST = 420;
const QUALITY = 0.72;

export function takePicture(app, centre) {
  const { screen, renderer: { resolution } } = app;
  const width = Math.min(WIDEST, screen.width * LARGEST_SHARE, (screen.height * LARGEST_SHARE * WIDTH) / HEIGHT);
  const height = (width * HEIGHT) / WIDTH;
  const left = Math.max(0, Math.min(screen.width - width, centre.x - width / 2));
  const top = Math.max(0, Math.min(screen.height - height, centre.y - height / 2));
  const picture = createCanvas(WIDTH, HEIGHT);
  // The canvas holds its image only until the browser shows it, so it is drawn anew just before it is copied.
  app.render();
  context(picture).drawImage(app.canvas, left * resolution, top * resolution, width * resolution, height * resolution, 0, 0, WIDTH, HEIGHT);
  return picture.toDataURL('image/jpeg', QUALITY);
}
