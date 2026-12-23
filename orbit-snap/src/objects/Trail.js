import Theme from '../config/Theme.js';

export default class Trail {
  constructor(scene) {
    this.graphics = scene.add.graphics().setDepth(1.5);
    this.positions = [];
    this.sampleAccumulator = 0;
  }

  update(x, y, delta) {
    this.sampleAccumulator += delta;
    if (this.sampleAccumulator < Theme.trail.sampleInterval) {
      return;
    }

    this.sampleAccumulator %= Theme.trail.sampleInterval;
    this.positions.unshift({ x, y });
    this.positions.length = Math.min(this.positions.length, Theme.trail.alpha.length);

    this.graphics.clear();
    this.positions.forEach((position, index) => {
      this.graphics.fillStyle(Theme.colors.satellitePanel, Theme.trail.alpha[index]);
      this.graphics.fillCircle(position.x, position.y, Theme.trail.radius[index]);
    });
  }

  clear() {
    this.positions = [];
    this.sampleAccumulator = 0;
    this.graphics.clear();
  }

  destroy() {
    this.graphics.destroy();
  }
}
