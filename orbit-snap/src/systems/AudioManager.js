import Theme from '../config/Theme.js';

export default class AudioManager {
  static context = null;
  static muted = null;

  static isMuted() {
    if (this.muted !== null) {
      return this.muted;
    }

    try {
      this.muted = localStorage.getItem('orbitSnapMuted') === 'true';
    } catch (error) {
      this.muted = false;
    }

    return this.muted;
  }

  static toggleMute() {
    this.muted = !this.isMuted();
    try {
      localStorage.setItem('orbitSnapMuted', String(this.muted));
    } catch (error) {
      // A preferência em memória continua valendo durante esta sessão.
    }

    return this.muted;
  }

  static unlock() {
    if (this.isMuted() || typeof window === 'undefined') {
      return;
    }

    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return;
    }

    try {
      this.context ??= new AudioContextClass();
    } catch (error) {
      console.warn('O áudio do Orbit Snap não está disponível.', error);
      return;
    }

    if (this.context.state === 'suspended') {
      this.context.resume().catch((error) => {
        this.context = null;
        console.warn('Não foi possível ativar o áudio do Orbit Snap.', error);
      });
    }
  }

  static playHit() {
    this.playTone(
      Theme.audio.hitFrequency,
      Theme.audio.hitDuration,
      'sine',
      Theme.audio.hitGain,
    );
  }

  static playError() {
    this.playTone(
      Theme.audio.errorFrequency,
      Theme.audio.errorDuration,
      'triangle',
      Theme.audio.errorGain,
    );
  }

  static playTone(frequency, duration, waveform, peakGain) {
    if (this.isMuted() || !this.context || this.context.state !== 'running') {
      return;
    }

    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(
      peakGain,
      now + Theme.audio.attackDuration,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }
}
