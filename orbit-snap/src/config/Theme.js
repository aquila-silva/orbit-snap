// Paleta fria com acentos saturados moderados; as durações mantêm o feedback
// legível em sessões curtas sem prolongar as respostas de cada ação.
const colors = Object.freeze({
  background: 0x0b0f1a,
  backgroundCenter: 0x111827,
  orbitBase: 0x3a4a6a,
  orbitPulse: 0x5b6f9a,
  satellite: 0xfacc15,
  satelliteError: 0xf87171,
  satelliteOutline: 0xfff7cc,
  satellitePanel: 0x38bdf8,
  satellitePanelDark: 0x2563eb,
  planet: Object.freeze([
    0x4ade80,
    0x38bdf8,
    0xa78bfa,
    0xfb923c,
    0xf472b6,
  ]),
  white: 0xffffff,
  textPrimary: 0xe2e8f0,
  textSecondary: 0x94a3b8,
  textInstruction: 0x64748b,
  accent: 0xfacc15,
  danger: 0xf87171,
  overlay: 0x000000,
  muteSurface: 0x172033,
});

const Theme = Object.freeze({
  colors,
  typography: Object.freeze({
    family: '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif',
    resolution: 2,
    weight: Object.freeze({
      regular: 'normal',
      medium: '500',
      bold: 'bold',
    }),
    size: Object.freeze({
      score: 48,
      scoreMobile: 36,
      streak: 24,
      highScore: 20,
      instruction: 16,
      gameOverTitle: 56,
      gameOverScore: 40,
      gameOverBest: 24,
      restart: 18,
      branding: 16,
      status: 16,
    }),
  }),
  geometry: Object.freeze({
    satelliteRadius: 12,
    satelliteGlowRadius: 25,
    satellitePanelWidth: 10,
    satellitePanelHeight: 18,
    satellitePanelOffset: 16,
    planetRadius: 24,
    planetHaloRadius: 34,
    planetDetailRadius: 4,
    starGlowRadius: 34,
    starRadius: 18,
    starRayInnerRadius: 21,
    starRayOuterRadius: 28,
    starRayCount: 8,
    orbitLineWidth: 2,
    innerOrbitLineWidth: 1,
  }),
  trail: Object.freeze({
    alpha: Object.freeze([0.5, 0.4, 0.3, 0.2, 0.1]),
    radius: Object.freeze([6, 5, 4, 3, 2]),
    sampleInterval: 40,
  }),
  layout: Object.freeze({
    maxOrbitRadius: 180,
    orbitRadiusRatio: 0.35,
    orbitRadiusBottomMargin: 100,
    orbitRadiusMinimum: 24,
    minimumPlanetOrbitRatio: 0.25,
    minimumTargetDistance: 0.8,
    desktopBreakpoint: 480,
    desktopScoreY: 18,
    mobileScoreY: 12,
    mobileHighScoreY: 62,
    desktopHighScoreMargin: 24,
    mobileHighScoreBadgeOffset: 90,
    actionDesktopY: 78,
    actionMobileY: 108,
    instructionGap: 65,
    instructionBottomMargin: 36,
    muteMargin: 32,
    muteHitSize: 44,
    desktopHighScoreBadgeOffset: 132,
    gameOverTitleOffset: -100,
    gameOverNewRecordOffset: -42,
    gameOverScoreOffset: -10,
    gameOverBestOffset: 40,
    gameOverRestartOffset: 120,
    gameOverBrandingMargin: 36,
  }),
  durations: Object.freeze({
    canvasFadeIn: 400,
    restartFade: 200,
    satelliteEntrance: 300,
    planetEntrance: 150,
    planetEntranceInitial: 300,
    orbitTransition: 650,
    starApproach: 1800,
    hit: 200,
    ringPulse: 150,
    haloPulse: 800,
    shake: 250,
    satelliteErrorFlash: 300,
    particles: 400,
    errorParticles: 300,
    scorePop: 120,
    highScoreBadge: 2000,
    highScoreBadgeFade: 300,
    gameOverEntrance: 250,
    restartPromptPulse: 1200,
    instructionFade: 300,
    restartCooldown: 350,
  }),
  motion: Object.freeze({
    satelliteShakeAmplitude: 6,
    particleSpeedMinimum: 60,
    particleSpeedMaximum: 120,
    particleRadiusMinimum: 3,
    particleRadiusMaximum: 5,
    particleCount: 5,
    errorParticleCount: 8,
    planetSpawnScale: 0.85,
    gameOverTitleScale: 0.8,
    overlayAlpha: 0.65,
    haloAlpha: 0.2,
    haloAlignedAlpha: 0.65,
    orbitAlpha: 0.6,
    orbitPulseAlpha: 1,
  }),
  audio: Object.freeze({
    hitFrequency: 880,
    hitDuration: 0.06,
    hitGain: 0.1,
    errorFrequency: 220,
    errorDuration: 0.12,
    errorGain: 0.15,
    attackDuration: 0.015,
  }),
});

function colorToCss(color) {
  return `#${color.toString(16).padStart(6, '0')}`;
}

function mixColors(startColor, endColor, amount) {
  const channel = (shift) => {
    const start = (startColor >> shift) & 0xff;
    const end = (endColor >> shift) & 0xff;
    return Math.round(start + (end - start) * amount);
  };

  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

function lightenColor(color, amount = 0.3) {
  return mixColors(color, colors.white, amount);
}

function darkenColor(color, amount = 0.3) {
  return mixColors(color, colors.background, amount);
}

export { colorToCss, darkenColor, lightenColor, mixColors, Theme };
export default Theme;
