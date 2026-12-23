export default class ScoreManager {
  static memoryHighScore = 0;

  static getHighScore() {
    try {
      const storedValue = localStorage.getItem('orbitSnapHighScore');
      const storedScore = Number.parseInt(storedValue, 10);
      if (Number.isSafeInteger(storedScore) && storedScore >= 0) {
        this.memoryHighScore = Math.max(this.memoryHighScore, storedScore);
      }
    } catch (error) {
      // O recorde em memória preserva a sessão quando o storage está bloqueado.
    }

    return this.memoryHighScore;
  }

  static saveHighScore(score) {
    const safeScore = Number.isFinite(score)
      ? Math.max(0, Math.floor(score))
      : 0;

    if (safeScore <= this.getHighScore()) {
      return this.memoryHighScore;
    }

    this.memoryHighScore = safeScore;
    try {
      localStorage.setItem('orbitSnapHighScore', String(safeScore));
    } catch (error) {
      // O jogo continua funcionando quando o armazenamento não está disponível.
    }

    return this.memoryHighScore;
  }
}
