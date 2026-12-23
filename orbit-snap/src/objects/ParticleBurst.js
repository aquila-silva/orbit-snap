import Theme from '../config/Theme.js';

export default class ParticleBurst {
  static spawn(
    scene,
    x,
    y,
    color,
    count = Theme.motion.particleCount,
    duration = Theme.durations.particles,
  ) {
    const particles = [];

    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed =
        Theme.motion.particleSpeedMinimum +
        Math.random() *
          (Theme.motion.particleSpeedMaximum -
            Theme.motion.particleSpeedMinimum);
      const radius =
        Theme.motion.particleRadiusMinimum +
        Math.random() *
          (Theme.motion.particleRadiusMaximum -
            Theme.motion.particleRadiusMinimum);
      const distance = speed * (duration / 1000);
      const particle = scene.add.circle(x, y, radius, color).setDepth(4);
      particles.push(particle);

      scene.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        scale: 0.5,
        alpha: 0,
        duration,
        ease: 'Cubic.easeOut',
        onComplete: () => particle.destroy(),
      });
    }

    return particles;
  }
}
