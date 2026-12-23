import assert from 'node:assert/strict';
import { test } from 'node:test';
import LevelManager, { LEVELS } from '../src/systems/LevelManager.js';

test('five solar systems progress from two planets to the terrestrial system', () => {
  assert.equal(LEVELS.length, 5);
  assert.deepEqual(
    LEVELS.map((phase) =>
      phase.targets.filter((target) => target.kind === 'planet').length,
    ),
    [2, 3, 4, 5, 9],
  );
  assert.equal(LEVELS[4].targets[0].name, 'Pluto');
  assert.equal(LEVELS[4].targets.at(-1).name, 'Sun');
  assert.ok(LEVELS.every((phase) => phase.targets.at(-1).hitsRequired === 0));
});

test('planet distances map to distinct outer-to-inner orbital radii', () => {
  for (let phaseIndex = 0; phaseIndex < LEVELS.length; phaseIndex += 1) {
    const radii = LevelManager.getOrbitRadii(phaseIndex, 180, 45);
    const planetCount = LEVELS[phaseIndex].targets.length - 1;

    assert.equal(radii.length, planetCount);
    assert.ok(Math.abs(radii[0] - 180) < 1e-10);
    assert.ok(Math.abs(radii.at(-1) - 45) < 1e-10);
    assert.ok(radii.every((radius, index) => index === 0 || radius < radii[index - 1]));
  }
});

test('phase unlocks persist and advance one system at a time', (t) => {
  const originalStorage = Object.getOwnPropertyDescriptor(
    globalThis,
    'localStorage',
  );
  const values = new Map([['orbitSnapHighestUnlockedPhase', 'invalid']]);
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

  assert.equal(LevelManager.getHighestUnlockedPhase(), 0);
  assert.equal(LevelManager.unlockNextPhase(2), 0);
  assert.equal(LevelManager.unlockNextPhase(0), 1);
  assert.equal(values.get('orbitSnapHighestUnlockedPhase'), '1');
  assert.equal(LevelManager.unlockNextPhase(1), 2);
  assert.equal(LevelManager.unlockNextPhase(2), 3);
  assert.equal(LevelManager.unlockNextPhase(3), 4);
  assert.equal(LevelManager.unlockNextPhase(4), 4);
  assert.equal(LevelManager.getHighestUnlockedPhase(), 4);
});
