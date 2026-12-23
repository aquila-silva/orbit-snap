import assert from 'node:assert/strict';
import { test } from 'node:test';
import LevelManager, { LEVELS } from '../src/systems/LevelManager.js';

globalThis.Phaser = {
  Scene: class {},
  GameObjects: {
    Container: class {},
  },
};
const { default: GameScene } = await import('../src/scenes/GameScene.js');
const { default: ScoreManager } = await import(
  '../src/systems/ScoreManager.js'
);

function createPlanet(angle) {
  return {
    angle,
    color: 0x4ade80,
    x: 100,
    y: 120,
    destroyed: false,
    flashed: false,
    getAngle() {
      return this.angle;
    },
    flashHit() {
      this.flashed = true;
    },
    setAligned() {},
    destroy() {
      this.destroyed = true;
    },
  };
}

function createGame(targetAngle = 0) {
  const effects = {
    delayedCalls: [],
    particleCount: 0,
    pulseCount: 0,
    restartCount: 0,
    shakeCount: 0,
    tweenCount: 0,
    tweens: [],
  };
  const game = Object.create(GameScene.prototype);
  const createText = (value = '') => ({
    value,
    setText(text) {
      this.value = text;
      return this;
    },
    setColor() {
      return this;
    },
    setVisible() {
      return this;
    },
    setAlpha() {
      return this;
    },
    setOrigin() {
      return this;
    },
    setDepth() {
      return this;
    },
    setScale() {
      return this;
    },
    setFontSize() {
      return this;
    },
    setPosition() {
      return this;
    },
    setInteractive() {
      return this;
    },
    on(event, handler) {
      this.handlers ??= {};
      this.handlers[event] = handler;
      return this;
    },
    setResolution() {
      return this;
    },
  });
  const satellite = {
    angle: 0,
    radius: 180,
    speed: 0.628,
    updateCalls: 0,
    getAngle() {
      return this.angle;
    },
    update(delta) {
      this.updateCalls += 1;
      this.angle += this.speed * delta / 1000;
    },
    setSpeed(speed) {
      this.speed = speed;
    },
    syncPosition() {},
    resetTrail() {},
    shake() {
      effects.shakeCount += 1;
    },
    setVisible() {},
    trail: { graphics: { setVisible() {} } },
  };
  const createShape = () => ({
    setDepth() {
      return this;
    },
    setPosition() {
      return this;
    },
    setSize() {
      return this;
    },
    setAlpha() {
      return this;
    },
    setVisible() {
      return this;
    },
  });
  const phase = {
    name: 'Test System',
    targets: [
      {
        name: 'Test Body',
        color: 0x4ade80,
        kind: 'planet',
        hitsRequired: 100,
      },
    ],
  };
  const registryValues = new Map();
  Object.assign(game, {
    actionText: createText(),
    add: {
      circle() {
        effects.particleCount += 1;
        return {
          setDepth() {
            return this;
          },
          destroy() {},
        };
      },
      rectangle() {
        return createShape();
      },
      text(x, y, value) {
        return createText(value);
      },
    },
    cameras: { main: {} },
    centralStar: createText(),
    gameHeight: 600,
    gameState: 'playing',
    gameWidth: 800,
    highScore: 0,
    highScoreText: createText(),
    highScoreTimer: null,
    hitsSinceDifficultyIncrease: 0,
    instructionDismissed: true,
    instructionText: createText(),
    phase,
    phaseIndex: 0,
    phaseText: createText(),
    targetText: createText(),
    targetIndex: 0,
    targetHits: 0,
    currentTarget: phase.targets[0],
    bodyCount: 1,
    muteButton: null,
    newHighScoreText: createText(),
    orbitRing: {
      pulse() {
        effects.pulseCount += 1;
      },
      setActiveRadius(radius) {
        this.activeRadius = radius;
      },
    },
    planet: createPlanet(targetAngle),
    restartReady: false,
    restartStarted: false,
    scene: {
      restart() {
        effects.restartCount += 1;
      },
    },
    score: 0,
    scoreText: createText(),
    streak: 0,
    streakText: createText(),
    satellite,
    time: {
      delayedCall(delay) {
        effects.delayedCalls.push(delay);
        return { remove() {} };
      },
    },
    tolerance: 0.45,
    tweens: {
      add(config) {
        effects.tweenCount += 1;
        effects.lastTween = config;
        effects.tweens.push(config);
        return {
          stop() {},
          pause() {},
          resume() {},
        };
      },
      killTweensOf() {
      },
    },
    registry: {
      get(key) {
        return registryValues.get(key);
      },
      set(key, value) {
        registryValues.set(key, value);
      },
    },
  });
  game.createPlanet = () => {
    game.currentTarget = game.phase.targets[game.targetIndex];
    return createPlanet(2);
  };
  game.dismissInstruction = () => {};
  return { effects, game, satellite, registryValues };
}

function installProgressStorage(t) {
  const originalStorage = Object.getOwnPropertyDescriptor(
    globalThis,
    'localStorage',
  );
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  });
  LevelManager.memoryHighestUnlockedPhase = 0;
  t.after(() => {
    LevelManager.memoryHighestUnlockedPhase = 0;
    if (originalStorage) {
      Object.defineProperty(globalThis, 'localStorage', originalStorage);
    } else {
      delete globalThis.localStorage;
    }
  });
  return values;
}

function finishSatelliteTween(effects, satellite, radius) {
  const tween = [...effects.tweens]
    .reverse()
    .find((entry) => entry.targets === satellite && entry.radius === radius);
  assert.ok(tween, `Expected a satellite tween to radius ${radius}`);
  tween.onComplete();
}

function completeFirstPhase(effects, game, satellite) {
  game.phase = LEVELS[0];
  game.phaseIndex = 0;
  game.bodyCount = 2;
  game.orbitRadii = LevelManager.getOrbitRadii(0, 180, 45);
  satellite.radius = game.orbitRadii[0];
  game.targetIndex = 0;
  game.targetHits = 0;
  game.currentTarget = game.phase.targets[0];

  for (let hit = 0; hit < game.bodyCount; hit += 1) {
    game.planet = createPlanet(satellite.getAngle());
    game.handleInput();
    if (game.gameState === 'movingOrbit') {
      finishSatelliteTween(
        effects,
        satellite,
        game.orbitRadii[game.targetIndex],
      );
    }
  }

  if (game.gameState === 'approachingStar') {
    finishSatelliteTween(effects, satellite, 0);
  }
}

test('a timed hit scores, flashes, pulses and spawns the next target', () => {
  ScoreManager.memoryHighScore = 0;
  const { effects, game, satellite } = createGame(0.1);
  const oldPlanet = game.planet;

  game.handleInput();

  assert.equal(game.score, 1);
  assert.equal(game.streak, 1);
  assert.equal(game.highScore, 1);
  assert.equal(game.scoreText.value, 'Score: 1');
  assert.equal(game.streakText.value, 'x1');
  assert.equal(oldPlanet.flashed, true);
  assert.notEqual(game.planet, oldPlanet);
  assert.equal(effects.particleCount, 5);
  assert.equal(effects.pulseCount, 1);
  assert.ok(effects.delayedCalls.includes(220));
  assert.ok(effects.delayedCalls.includes(2000));
  assert.equal(satellite.speed, 0.628);
});

test('orbit speed changes with radius while tolerance tightens every five hits', () => {
  ScoreManager.memoryHighScore = 0;
  const { game, satellite } = createGame(0);

  for (let hit = 0; hit < 20; hit += 1) {
    game.planet = createPlanet(satellite.angle);
    game.handleInput();

    const difficultySteps = Math.floor((hit + 1) / 5);
    assert.equal(satellite.speed, 0.628);
    assert.ok(
      Math.abs(
        game.tolerance - Math.max(0.15, 0.45 * 0.97 ** difficultySteps),
      ) < 1e-12,
    );
  }

  assert.equal(game.score, 20);
  assert.equal(game.streak, 20);
  assert.equal(game.hitsSinceDifficultyIncrease, 0);
  assert.equal(satellite.speed, 0.628);
  assert.ok(Math.abs(game.tolerance - 0.45 * 0.97 ** 4) < 1e-12);
});

test('each successful planet hit moves inward and increases orbital speed', () => {
  const { effects, game, satellite } = createGame(0);
  game.phase = LEVELS[0];
  game.bodyCount = 2;
  game.orbitRadii = LevelManager.getOrbitRadii(0, 180, 45);
  game.targetIndex = 0;
  game.currentTarget = game.phase.targets[0];
  satellite.radius = game.orbitRadii[0];
  game.planet = createPlanet(satellite.getAngle());

  game.handleInput();

  assert.equal(game.gameState, 'movingOrbit');
  assert.equal(effects.lastTween.radius, game.orbitRadii[1]);
  assert.equal(game.orbitRing.activeRadius, game.orbitRadii[1]);
  assert.ok(satellite.speed > 0.628);
  finishSatelliteTween(effects, satellite, game.orbitRadii[1]);
  assert.equal(game.gameState, 'playing');
  assert.equal(satellite.radius, game.orbitRadii[1]);
});

test('a rapid follow-up cannot score twice on the newly spawned target', () => {
  const { game } = createGame(0);

  game.handleInput();
  game.handleInput();

  assert.equal(game.score, 1);
  assert.equal(game.gameState, 'gameover');
});

test('clearing every body and the star unlocks the next system', (t) => {
  const values = installProgressStorage(t);
  const { effects, game, satellite, registryValues } = createGame(0);

  completeFirstPhase(effects, game, satellite);

  assert.equal(game.score, 2);
  assert.equal(game.gameState, 'levelcomplete');
  assert.equal(game.targetIndex, game.bodyCount);
  assert.equal(satellite.radius, 0);
  assert.equal(LevelManager.getHighestUnlockedPhase(), 1);
  assert.equal(values.get('orbitSnapHighestUnlockedPhase'), '1');
  assert.equal(registryValues.get('orbitSnapCampaignScore'), 2);
  assert.match(game.levelCompleteOverlay.status.value, /Kepler-9/);
  game.levelCompleteOverlay.continueButton.handlers.pointerdown();
  game.levelCompleteOverlay.continueButton.handlers.pointerdown();
  assert.equal(registryValues.get('orbitSnapCurrentPhase'), 1);
  effects.lastTween.onComplete();
  assert.equal(effects.restartCount, 1);
});

test('the player can end the session after unlocking the next system', (t) => {
  installProgressStorage(t);
  const { effects, game, satellite, registryValues } = createGame(0);

  completeFirstPhase(effects, game, satellite);
  game.levelCompleteOverlay.finishButton.handlers.pointerdown();

  assert.equal(game.gameState, 'finished');
  assert.equal(game.levelCompleteOverlay.title.value, 'PROGRESS SAVED');
  assert.match(game.levelCompleteOverlay.status.value, /next session/i);
  assert.equal(registryValues.get('orbitSnapCurrentPhase'), 1);
});

test('GameScene updates the satellite once per frame and logs every 60 frames', (t) => {
  const { game, satellite } = createGame(0);
  const originalLog = console.log;
  const logs = [];
  game.frameCount = 0;
  console.log = (...args) => logs.push(args);
  t.after(() => {
    console.log = originalLog;
  });

  for (let frame = 0; frame < 60; frame += 1) {
    game.update(frame * (1000 / 60), 1000 / 60);
  }

  assert.equal(game.frameCount, 60);
  assert.equal(satellite.updateCalls, 60);
  assert.equal(logs.length, 1);
  assert.equal(logs[0][0], '[DEBUG Orbit Snap]');
  assert.equal(logs[0][1].frame, 60);
  assert.equal(logs[0][1].speed, 0.628);
  assert.ok(Math.abs(logs[0][1].angle - 0.628) < 1e-10);
});

test('a miss ends play, and restart waits for its cooldown', () => {
  const { effects, game } = createGame(1);

  game.handleInput();

  assert.equal(game.gameState, 'gameover');
  assert.equal(game.restartReady, false);
  assert.equal(effects.shakeCount, 1);
  assert.ok(effects.delayedCalls.includes(350));
  assert.match(game.gameOverOverlay.title.value, /GAME OVER/);
  assert.match(game.gameOverOverlay.score.value, /Score: 0/);
  assert.match(game.gameOverOverlay.restart.value, /Click \/ Tap \/ Space/);

  game.handleInput();
  assert.equal(effects.restartCount, 0);
  game.restartReady = true;
  game.handleInput();
  assert.equal(game.restartStarted, true);
  effects.lastTween.onComplete();
  assert.equal(effects.restartCount, 1);
});
