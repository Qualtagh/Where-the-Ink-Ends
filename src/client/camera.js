import { PIXELS_PER_UNIT } from './render.js';

export function createCamera(viewWidth, viewHeight) {
  return {
    x: 0,
    y: 0,
    zoom: 1,
    viewWidth,
    viewHeight,
    followTarget: null,
    resize(nextWidth, nextHeight) {
      this.viewWidth = nextWidth;
      this.viewHeight = nextHeight;
    },
    setFollowTarget(target) {
      this.followTarget = target && target.x != null && target.y != null ? target : null;
    },
    follow(targetOrX, y) {
      const look = this.followTarget
        ?? (typeof targetOrX === 'object' ? targetOrX : { x: targetOrX, y });
      const unit = PIXELS_PER_UNIT * this.zoom;
      this.x = look.x - this.viewWidth / (2 * unit);
      this.y = look.y - this.viewHeight / (2 * unit);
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
