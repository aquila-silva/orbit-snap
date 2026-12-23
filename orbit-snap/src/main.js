import Theme, { colorToCss } from './config/Theme.js';

document.body.style.backgroundColor = colorToCss(Theme.colors.background);
document.body.style.color = colorToCss(Theme.colors.textPrimary);
document.body.style.fontFamily = Theme.typography.family;
document
  .querySelector('meta[name="theme-color"]')
  ?.setAttribute('content', colorToCss(Theme.colors.background));

if (typeof window.Phaser === 'undefined') {
  window.showOrbitSnapLoadError?.();
} else {
  const config = {
    type: Phaser.AUTO,
    width: 800,
    height: 600,
    backgroundColor: Theme.colors.background,
    resolution: Math.min(Math.max(window.devicePixelRatio || 1, 1), 2),
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
  };
  const [{ default: BootScene }, { default: GameScene }] = await Promise.all([
    import('./scenes/BootScene.js'),
    import('./scenes/GameScene.js'),
  ]);
  new window.Phaser.Game({ ...config, scene: [BootScene, GameScene] });
}
