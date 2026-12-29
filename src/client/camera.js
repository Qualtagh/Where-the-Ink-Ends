import { PIXELS_PER_UNIT } from './render.js';

export function createCamera(viewWidth, viewHeight) {
  return {
    x: 0,
    y: 0,
    zoom: 1,
    viewWidth,
    viewHeight,
    worldWidth: 0,
    worldHeight: 0,
    resize(nextWidth, nextHeight) {
      this.viewWidth = nextWidth;
      this.viewHeight = nextHeight;
      this.clamp();
    },
    follow(targetOrX, y) {
      const lookX = typeof targetOrX === 'object' ? targetOrX.x : targetOrX;
      const lookY = typeof targetOrX === 'object' ? targetOrX.y : y;
      const unit = PIXELS_PER_UNIT * this.zoom;
      this.x = lookX - this.viewWidth / (2 * unit);
      this.y = lookY - this.viewHeight / (2 * unit);
      this.clamp();
    },
    clamp() {
      if (!this.worldWidth || !this.worldHeight) return;
      const unit = PIXELS_PER_UNIT * this.zoom;
      const viewW = this.viewWidth / unit;
      const viewH = this.viewHeight / unit;
      this.x = clampAxis(this.x, viewW, this.worldWidth);
      this.y = clampAxis(this.y, viewH, this.worldHeight);
    },
    toScreen(x, y) {
      const unit = PIXELS_PER_UNIT * this.zoom;
      return {
        x: (x - this.x) * unit,
        y: (y - this.y) * unit,
      };
    },
    toWorld(screenX, screenY) {
      const unit = PIXELS_PER_UNIT * this.zoom;
      return {
        x: this.x + screenX / unit,
        y: this.y + screenY / unit,
      };
    },
  };
}

function clampAxis(value, viewSize, worldSize) {
  if (worldSize <= viewSize) return (worldSize - viewSize) / 2;
  return Math.min(Math.max(value, 0), worldSize - viewSize);
}
