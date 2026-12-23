import Theme from '../config/Theme.js';
import Trail from './Trail.js';

const ROTATION_SLOWDOWN_FACTOR = 2;

export default class Satellite extends Phaser.GameObjects.Container {
  constructor(scene, centerX, centerY, radius, speed = 0.628) {
    super(scene, centerX + radius, centerY);

    this.orbitAngle = 0;
    this.radius = radius;
    this.speed = speed;
    this.centerX = centerX;
    this.centerY = centerY;
    this.trail = new Trail(scene);
    this.icon = scene.add.graphics();
    this.drawSatellite(Theme.colors.satellite);

    this.add(this.icon);
    scene.add.existing(this);
    this.setDepth(2);
  }

  drawSatellite(color) {
    const geometry = Theme.geometry;
    const isErrorColor = color === Theme.colors.satelliteError;
    const panelColor = isErrorColor
      ? Theme.colors.satelliteError
      : Theme.colors.satellitePanel;
    const panelFill = isErrorColor
      ? Theme.colors.satelliteError
      : Theme.colors.satellitePanelDark;
    const panelOffset = geometry.satellitePanelOffset;
    const panelHalfWidth = geometry.satellitePanelWidth / 2;
    const panelHalfHeight = geometry.satellitePanelHeight / 2;
    const bodyRadius = geometry.satelliteRadius;

    this.icon.clear();
    this.icon.fillStyle(panelColor, 0.16);
    this.icon.fillCircle(0, 0, geometry.satelliteGlowRadius);

    this.icon.fillStyle(panelFill, 1);
    this.icon.fillRoundedRect(
      -panelHalfWidth,
      -panelOffset - panelHalfHeight,
      geometry.satellitePanelWidth,
      geometry.satellitePanelHeight,
      2,
    );
    this.icon.fillRoundedRect(
      -panelHalfWidth,
      panelOffset - panelHalfHeight,
      geometry.satellitePanelWidth,
      geometry.satellitePanelHeight,
      2,
    );
    this.icon.lineStyle(1, panelColor, 0.9);
    this.icon.lineBetween(
      -panelHalfWidth,
      -panelOffset,
      panelHalfWidth,
      -panelOffset,
    );
    this.icon.lineBetween(
      -panelHalfWidth,
      panelOffset,
      panelHalfWidth,
      panelOffset,
    );

    this.icon.fillStyle(color, 1);
    this.icon.fillPoints(
      [
        { x: 0, y: -bodyRadius },
        { x: bodyRadius, y: 0 },
        { x: 0, y: bodyRadius },
        { x: -bodyRadius, y: 0 },
      ],
      true,
    );
    this.icon.lineStyle(1, Theme.colors.satelliteOutline, 1);
    this.icon.strokePoints(
      [
        { x: 0, y: -bodyRadius },
        { x: bodyRadius, y: 0 },
        { x: 0, y: bodyRadius },
        { x: -bodyRadius, y: 0 },
      ],
      true,
    );
    this.icon.fillStyle(Theme.colors.white, 0.9);
    this.icon.fillCircle(0, 0, geometry.planetDetailRadius);
    this.icon.lineStyle(2, Theme.colors.satelliteOutline, 1);
    this.icon.lineBetween(
      -bodyRadius - 2,
      0,
      -bodyRadius - 7,
      0,
    );
  }

  update(delta) {
    const clampedDelta = Math.min(delta, 50);
    this.orbitAngle +=
      this.speed * clampedDelta / 1000 / ROTATION_SLOWDOWN_FACTOR;
    this.syncPosition();
    this.trail.update(this.x, this.y, clampedDelta);
  }

  syncPosition() {
    this.x = this.centerX + Math.cos(this.orbitAngle) * this.radius;
    this.y = this.centerY + Math.sin(this.orbitAngle) * this.radius;
    this.rotation = this.orbitAngle + Math.PI / 2;
  }

  resetTrail() {
    this.trail.clear();
  }

  getAngle() {
    return this.orbitAngle;
  }

  setSpeed(newSpeed) {
    this.speed = newSpeed;
  }

  shake() {
    const scene = this.scene;
    const startX = this.x;
    const startY = this.y;
    this.drawSatellite(Theme.colors.satelliteError);
    scene.tweens.add({
      targets: this,
      x: startX + Theme.motion.satelliteShakeAmplitude,
      y: startY - Theme.motion.satelliteShakeAmplitude,
      duration: Theme.durations.shake / 2,
      yoyo: true,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.x = startX;
        this.y = startY;
      },
    });
    this.errorFlashEvent?.remove();
    this.errorFlashEvent = scene.time.delayedCall(
      Theme.durations.satelliteErrorFlash,
      () => this.drawSatellite(Theme.colors.satellite),
    );
  }

  destroy(fromScene) {
    this.errorFlashEvent?.remove();
    this.scene?.tweens.killTweensOf(this);
    this.trail.destroy();
    super.destroy(fromScene);
  }
}
