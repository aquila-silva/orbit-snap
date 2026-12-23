import Theme, { darkenColor, lightenColor } from '../config/Theme.js';

export default class Planet extends Phaser.GameObjects.Container {
  constructor(
    scene,
    centerX,
    centerY,
    orbitRadius,
    angleRadians,
    color = Theme.colors.planet[0],
  ) {
    const x = centerX + Math.cos(angleRadians) * orbitRadius;
    const y = centerY + Math.sin(angleRadians) * orbitRadius;
    super(scene, x, y);

    this.orbitAngle = angleRadians;
    this.color = color;
    this.isAligned = false;

    this.halo = scene.add.graphics();
    this.halo.fillStyle(this.color, 1);
    this.halo.fillCircle(0, 0, Theme.geometry.planetHaloRadius);
    this.halo.lineStyle(
      2,
      lightenColor(this.color),
      0.75,
    );
    this.halo.strokeCircle(0, 0, Theme.geometry.planetHaloRadius);

    this.visual = scene.add.graphics();
    this.draw(this.color);
    this.add(this.halo);
    this.add(this.visual);
    this.halo.setAlpha(Theme.motion.haloAlpha);
    scene.add.existing(this);
    this.setDepth(1);

    this.haloPulse = scene.tweens.add({
      targets: this.halo,
      scale: 1.15,
      duration: Theme.durations.haloPulse / 2,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  draw(color) {
    const radius = Theme.geometry.planetRadius;
    this.visual.clear();
    this.visual.fillStyle(color, 1);
    this.visual.fillCircle(0, 0, radius);
    this.visual.fillStyle(darkenColor(color), 0.55);
    this.visual.fillEllipse(
      -radius * 0.3,
      -radius * 0.17,
      radius * 0.62,
      radius * 0.34,
    );
    this.visual.fillEllipse(
      radius * 0.3,
      radius * 0.3,
      radius * 0.46,
      radius * 0.28,
    );
    this.visual.fillStyle(Theme.colors.white, 0.55);
    this.visual.fillCircle(
      -radius * 0.36,
      -radius * 0.38,
      Theme.geometry.planetDetailRadius,
    );
    this.visual.lineStyle(2, lightenColor(color), 1);
    this.visual.strokeCircle(0, 0, radius);
  }

  setAligned(isAligned) {
    if (this.isAligned === isAligned) {
      return;
    }

    this.isAligned = isAligned;
    this.scene.tweens.add({
      targets: this.halo,
      alpha: isAligned
        ? Theme.motion.haloAlignedAlpha
        : Theme.motion.haloAlpha,
      duration: Theme.durations.hit / 2,
    });
  }

  flashHit() {
    this.draw(Theme.colors.white);
    this.scene.tweens.add({
      targets: this,
      scale: 1.35,
      duration: Theme.durations.hit / 2,
      yoyo: true,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.setScale(1);
        this.draw(this.color);
      },
    });
  }

  getAngle() {
    return this.orbitAngle;
  }

  destroy(fromScene) {
    if (this.scene?.tweens) {
      this.scene.tweens.killTweensOf(this);
      this.scene.tweens.killTweensOf(this.halo);
    }
    this.haloPulse?.stop();
    super.destroy(fromScene);
  }
}
