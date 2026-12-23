import assert from 'node:assert/strict';
import { test } from 'node:test';
import ScoreManager from '../src/systems/ScoreManager.js';
import TimingSystem from '../src/systems/TimingSystem.js';
import ParticleBurst from '../src/objects/ParticleBurst.js';
import Theme from '../src/config/Theme.js';
import Trail from '../src/objects/Trail.js';

globalThis.Phaser = {
  Math: {
    Clamp(value, min, max) {
      return Math.min(max, Math.max(min, value));
    },
  },
  GameObjects: {
    Container: class {},
  },
};
const { default: Satellite } = await import('../src/objects/Satellite.js');
const { default: Planet } = await import('../src/objects/Planet.js');
const { default: OrbitRing } = await import('../src/objects/OrbitRing.js');

test('TimingSystem normalizes the angle at the 0/2π boundary', () => {
  assert.equal(TimingSystem.isHit(0.01, Math.PI * 2 - 0.01, 0.03), true);
  assert.equal(TimingSystem.isHit(0.1, 0, 0.03), false);
  assert.equal(TimingSystem.isHit(0.3, 0, 0.3), true);
});

test('new target angles keep a safe gap from the satellite', () => {
  for (const random of [() => 0, () => 0.5, () => 0.999]) {
    const targetAngle = TimingSystem.randomSafeAngle(
      Math.PI * 8 + 0.2,
      0.8,
      random,
    );
    assert.equal(
      TimingSystem.isHit(Math.PI * 8 + 0.2, targetAngle, 0.799),
      false,
    );
  }
});

test('ScoreManager sanitizes storage and keeps a memory fallback', (t) => {
  const originalStorage = Object.getOwnPropertyDescriptor(
    globalThis,
    'localStorage',
  );
  t.after(() => {
    ScoreManager.memoryHighScore = 0;
    if (originalStorage) {
      Object.defineProperty(globalThis, 'localStorage', originalStorage);
    } else {
      delete globalThis.localStorage;
    }
  });

  const values = new Map([['orbitSnapHighScore', 'NaN']]);
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  ScoreManager.memoryHighScore = 0;
  assert.equal(ScoreManager.getHighScore(), 0);
  values.set('orbitSnapHighScore', '-4');
  assert.equal(ScoreManager.getHighScore(), 0);
  values.set('orbitSnapHighScore', 'abc');
  assert.equal(ScoreManager.getHighScore(), 0);
  assert.equal(ScoreManager.saveHighScore(3), 3);
  assert.equal(values.get('orbitSnapHighScore'), '3');
  assert.equal(ScoreManager.saveHighScore(2), 3);
  assert.equal(values.get('orbitSnapHighScore'), '3');

  ScoreManager.memoryHighScore = 0;
  globalThis.localStorage = {
    getItem() {
      throw new Error('Storage unavailable');
    },
    setItem() {
      throw new Error('Storage unavailable');
    },
  };
  assert.equal(ScoreManager.getHighScore(), 0);
  assert.equal(ScoreManager.saveHighScore(5), 5);
  assert.equal(ScoreManager.getHighScore(), 5);
});

test('Satellite rotates slower without coupling orbit and display angles', () => {
  const makeSatelliteState = () => ({
    orbitAngle: 0,
    angle: 0,
    speed: 0.628,
    centerX: 0,
    centerY: 0,
    radius: 10,
    x: 10,
    y: 0,
    trail: { update() {} },
    get rotation() {
      return this.angle * Math.PI / 180;
    },
    set rotation(value) {
      this.angle = value * 180 / Math.PI;
    },
    syncPosition() {
      Satellite.prototype.syncPosition.call(this);
    },
  });

  const stalled = makeSatelliteState();
  Satellite.prototype.update.call(stalled, 500);
  assert.ok(Math.abs(stalled.orbitAngle - 0.0157) < 1e-12);

  const at60Hz = makeSatelliteState();
  const at144Hz = makeSatelliteState();
  for (let frame = 0; frame < 60; frame += 1) {
    Satellite.prototype.update.call(at60Hz, 1000 / 60);
  }
  for (let frame = 0; frame < 144; frame += 1) {
    Satellite.prototype.update.call(at144Hz, 1000 / 144);
  }

  assert.ok(Math.abs(at60Hz.orbitAngle - at144Hz.orbitAngle) < 1e-10);
  assert.ok(Math.abs(at60Hz.orbitAngle - 0.314) < 1e-10);
  assert.ok(
    Math.abs(
      at60Hz.angle - (at60Hz.orbitAngle + Math.PI / 2) * 180 / Math.PI,
    ) < 1e-10,
  );
});

test('Planet exposes its orbital angle independently from Phaser display angle', () => {
  const planet = Object.assign(Object.create(Planet.prototype), {
    angle: 90,
    orbitAngle: 1.25,
  });

  assert.equal(planet.getAngle(), 1.25);
});

test('OrbitRing draws and highlights each planet orbit', () => {
  const circles = [];
  const styles = [];
  let style;
  const graphics = {
    clear() {},
    lineStyle(...nextStyle) {
      style = nextStyle;
      styles.push(nextStyle);
    },
    strokeCircle(x, y, radius) {
      circles.push({ radius, style });
    },
    destroy() {},
  };
  const ring = new OrbitRing(
    {
      add: { graphics: () => graphics },
      tweens: { add: () => ({ stop() {} }) },
    },
    0,
    0,
    [180, 110, 45],
    110,
  );

  assert.deepEqual(
    circles.map(({ radius }) => radius),
    [180, 110, 45],
  );
  assert.equal(circles[1].style[0], Theme.geometry.orbitLineWidth);
  assert.equal(circles[0].style[0], Theme.geometry.innerOrbitLineWidth);

  ring.setActiveRadius(45);
  assert.deepEqual(
    circles.slice(-3).map(({ radius }) => radius),
    [180, 110, 45],
  );
  assert.equal(circles.at(-1).style[0], Theme.geometry.orbitLineWidth);
  ring.destroy();
});

test('ParticleBurst spawns themed particles with the requested lifetime', () => {
  const particles = [];
  const tweens = [];
  const scene = {
    add: {
      circle(x, y, radius, color) {
        const particle = {
          x,
          y,
          radius,
          color,
          setDepth() {
            return this;
          },
          destroy() {},
        };
        particles.push(particle);
        return particle;
      },
    },
    tweens: {
      add(config) {
        tweens.push(config);
      },
    },
  };

  const burst = ParticleBurst.spawn(
    scene,
    100,
    120,
    Theme.colors.danger,
    Theme.motion.errorParticleCount,
    Theme.durations.errorParticles,
  );

  assert.equal(burst.length, Theme.motion.errorParticleCount);
  assert.equal(particles.length, Theme.motion.errorParticleCount);
  assert.ok(particles.every((particle) => particle.color === Theme.colors.danger));
  assert.ok(tweens.every((tween) => tween.duration === Theme.durations.errorParticles));
});

test('Trail keeps five timed samples with descending alpha and radius', () => {
  const circles = [];
  let alpha = 1;
  const graphics = {
    setDepth() {
      return this;
    },
    clear() {},
    fillStyle(color, nextAlpha) {
      alpha = nextAlpha;
    },
    fillCircle(x, y, radius) {
      circles.push({ x, y, radius, alpha });
    },
    destroy() {},
  };
  const trail = new Trail({ add: { graphics: () => graphics } });

  for (let index = 0; index < 6; index += 1) {
    trail.update(index * 10, 0, Theme.trail.sampleInterval);
  }

  assert.equal(trail.positions.length, 5);
  assert.equal(trail.positions[0].x, 50);
  assert.deepEqual(
    circles.slice(-5).map(({ radius }) => radius),
    Theme.trail.radius,
  );
  assert.deepEqual(
    circles.slice(-5).map(({ alpha: circleAlpha }) => circleAlpha),
    Theme.trail.alpha,
  );
});
