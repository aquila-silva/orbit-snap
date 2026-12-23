import Theme, { mixColors } from '../config/Theme.js';

export default class OrbitRing {
  constructor(
    scene,
    centerX,
    centerY,
    radii,
    activeRadius = Array.isArray(radii) ? radii[0] : radii,
  ) {
    this.scene = scene;
    this.centerX = centerX;
    this.centerY = centerY;
    this.radii = Array.isArray(radii) ? [...radii] : [radii];
    this.activeRadius = activeRadius;
    this.graphics = scene.add.graphics();
    this.pulseState = {
      lineWidth: Theme.geometry.orbitLineWidth,
      alpha: Theme.motion.orbitAlpha,
    };
    this.draw();
  }

  draw() {
    const pulseProgress =
      (this.pulseState.alpha - Theme.motion.orbitAlpha) /
      (Theme.motion.orbitPulseAlpha - Theme.motion.orbitAlpha);
    const activeOrbitColor = mixColors(
      Theme.colors.orbitBase,
      Theme.colors.orbitPulse,
      Phaser.Math.Clamp(pulseProgress, 0, 1),
    );

    this.graphics.clear();
    for (const radius of this.radii) {
      const active = radius === this.activeRadius;
      this.graphics.lineStyle(
        active
          ? this.pulseState.lineWidth
          : Theme.geometry.innerOrbitLineWidth,
        active ? activeOrbitColor : Theme.colors.orbitBase,
        active ? this.pulseState.alpha : 0.48,
      );
      this.graphics.strokeCircle(this.centerX, this.centerY, radius);
    }
  }

  setActiveRadius(radius) {
    this.activeRadius = radius;
    this.draw();
  }

  pulse() {
    this.pulseTween?.stop();
    this.pulseState.lineWidth = Theme.geometry.orbitLineWidth;
    this.pulseState.alpha = Theme.motion.orbitAlpha;
    this.draw();
    this.pulseTween = this.scene.tweens.add({
      targets: this.pulseState,
      lineWidth: Theme.geometry.orbitLineWidth * 2,
      alpha: Theme.motion.orbitPulseAlpha,
      duration: Theme.durations.ringPulse / 2,
      yoyo: true,
      onUpdate: () => this.draw(),
      onComplete: () => {
        this.pulseState.lineWidth = Theme.geometry.orbitLineWidth;
        this.pulseState.alpha = Theme.motion.orbitAlpha;
        this.draw();
      },
    });
  }

  destroy() {
    this.pulseTween?.stop();
    this.graphics.destroy();
  }
}
