import Theme from '../config/Theme.js';

const PROGRESS_KEY = 'orbitSnapHighestUnlockedPhase';
const solarTargetNames = [
  'Pluto',
  'Neptune',
  'Uranus',
  'Saturn',
  'Jupiter',
  'Mars',
  'Earth',
  'Venus',
  'Mercury',
];

const makePlanet = (name, color, distanceAu) =>
  Object.freeze({ name, color, distanceAu, kind: 'planet', hitsRequired: 1 });

const makePhase = (name, targets) =>
  Object.freeze({
    name,
    targets: Object.freeze([
      ...targets,
      Object.freeze({
        name: name === 'Solar System' ? 'Sun' : `${name} star`,
        color: Theme.colors.accent,
        kind: 'star',
        hitsRequired: 0,
      }),
    ]),
  });

export const LEVELS = Object.freeze([
  makePhase('Kepler-10', [
    makePlanet('Kepler-10 c', Theme.colors.planet[0], 0.24),
    makePlanet('Kepler-10 b', Theme.colors.planet[1], 0.01684),
  ]),
  makePhase('Kepler-9', [
    makePlanet('Kepler-9 c', Theme.colors.planet[0], 0.225),
    makePlanet('Kepler-9 b', Theme.colors.planet[1], 0.14),
    makePlanet('Kepler-9 d', Theme.colors.planet[2], 0.027),
  ]),
  makePhase('TOI-700', [
    makePlanet('TOI-700 d', Theme.colors.planet[0], 0.163),
    makePlanet('TOI-700 e', Theme.colors.planet[1], 0.134),
    makePlanet('TOI-700 c', Theme.colors.planet[2], 0.092),
    makePlanet('TOI-700 b', Theme.colors.planet[3], 0.064),
  ]),
  makePhase('55 Cancri', [
    makePlanet('55 Cancri d', Theme.colors.planet[0], 5.77),
    makePlanet('55 Cancri f', Theme.colors.planet[1], 0.781),
    makePlanet('55 Cancri c', Theme.colors.planet[2], 0.24),
    makePlanet('55 Cancri b', Theme.colors.planet[3], 0.113),
    makePlanet('55 Cancri e', Theme.colors.planet[4], 0.01544),
  ]),
  makePhase(
    'Solar System',
    solarTargetNames.map((name, index) =>
      makePlanet(
        name,
        Theme.colors.planet[index % Theme.colors.planet.length],
        [39.5, 30.07, 19.2, 9.58, 5.2, 1.52, 1, 0.723, 0.387][index],
      ),
    ),
  ),
]);

export default class LevelManager {
  static memoryHighestUnlockedPhase = 0;

  static getPhase(phaseIndex) {
    const phase = LEVELS[phaseIndex];
    if (!phase) {
      throw new RangeError(`Unknown phase index: ${phaseIndex}`);
    }

    return phase;
  }

  static getOrbitRadii(phaseIndex, outerRadius, innerRadius) {
    const phase = this.getPhase(phaseIndex);
    if (
      !Number.isFinite(outerRadius) ||
      !Number.isFinite(innerRadius) ||
      innerRadius < 0 ||
      outerRadius <= innerRadius
    ) {
      throw new RangeError('Orbit radii must be finite and ordered.');
    }

    const planets = phase.targets.filter((target) => target.kind === 'planet');
    const logDistances = planets.map((target) => Math.log(target.distanceAu));
    const minimumLogDistance = Math.min(...logDistances);
    const maximumLogDistance = Math.max(...logDistances);
    const logDistanceRange = maximumLogDistance - minimumLogDistance;

    if (logDistanceRange === 0) {
      return planets.map(() => (outerRadius + innerRadius) / 2);
    }

    // Log spacing keeps inner orbits distinguishable at screen scale.
    return planets.map((target, index) => {
      const progress =
        (logDistances[index] - minimumLogDistance) / logDistanceRange;
      return innerRadius + progress * (outerRadius - innerRadius);
    });
  }

  static getHighestUnlockedPhase() {
    try {
      const storedPhase = Number(
        globalThis.localStorage?.getItem(PROGRESS_KEY),
      );
      if (
        Number.isSafeInteger(storedPhase) &&
        storedPhase >= 0 &&
        storedPhase < LEVELS.length
      ) {
        this.memoryHighestUnlockedPhase = Math.max(
          this.memoryHighestUnlockedPhase,
          storedPhase,
        );
      }
    } catch (error) {
      console.warn('Could not read unlocked phase progress.', error);
    }

    return this.memoryHighestUnlockedPhase;
  }

  static unlockNextPhase(completedPhaseIndex) {
    this.getPhase(completedPhaseIndex);
    const highestUnlocked = this.getHighestUnlockedPhase();
    if (completedPhaseIndex > highestUnlocked) {
      return highestUnlocked;
    }

    const nextPhase = Math.min(completedPhaseIndex + 1, LEVELS.length - 1);
    if (nextPhase <= highestUnlocked) {
      return highestUnlocked;
    }

    this.memoryHighestUnlockedPhase = nextPhase;
    try {
      globalThis.localStorage?.setItem(PROGRESS_KEY, String(nextPhase));
    } catch (error) {
      console.warn('Could not save unlocked phase progress.', error);
    }

    return this.memoryHighestUnlockedPhase;
  }
}
