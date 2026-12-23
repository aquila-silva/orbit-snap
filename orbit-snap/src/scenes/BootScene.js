export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create() {
    // Integre aqui o init do SDK da CrazyGames quando a plataforma for escolhida.
    this.scene.start('GameScene');
  }

  // Adicione preload() aqui quando houver assets para carregar.
}
