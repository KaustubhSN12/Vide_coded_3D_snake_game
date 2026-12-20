/**
 * Procedural Web Audio API sound synthesizer for Tbonesaap.
 * Requires zero external audio assets and initializes lazily on user interaction.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _ready() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
    return true;
  }

  _tone(freq, duration, type = 'sine', volume = 0.14, delay = 0, slideTo = null) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playDiceRoll() {
    if (!this._ready()) return;
    for (let i = 0; i < 6; i++) {
      const jitter = 0.055 * i + Math.random() * 0.02;
      const f = 190 + Math.random() * 170;
      this._tone(f, 0.055, 'triangle', 0.1, jitter, f * 0.6);
    }
  }

  playDiceLand() {
    this._tone(210, 0.11, 'triangle', 0.16, 0, 95);
    this._tone(420, 0.06, 'sine', 0.08, 0.01, 260);
  }

  playStep(tileNumber = 1) {
    const pitch = 290 + (tileNumber % 10) * 18 + Math.floor(tileNumber / 20) * 20;
    this._tone(pitch, 0.09, 'sine', 0.12, 0, pitch * 1.18);
    this._tone(pitch * 0.5, 0.07, 'triangle', 0.07, 0.005, pitch * 0.4);
  }

  playLadderClimb() {
    const notes = [392, 493.88, 587.33, 783.99, 987.77, 1174.66];
    notes.forEach((n, idx) => {
      this._tone(n, 0.18, 'triangle', 0.13, idx * 0.075, n * 1.03);
    });
  }

  playSnakeBite() {
    this._tone(580, 0.48, 'sawtooth', 0.08, 0, 140);
    this._tone(440, 0.52, 'sine', 0.12, 0.04, 110);
    this._tone(160, 0.18, 'triangle', 0.16, 0.44, 72);
  }

  playBonusSix() {
    this._tone(523.25, 0.16, 'triangle', 0.14, 0);
    this._tone(659.25, 0.16, 'triangle', 0.14, 0.07);
    this._tone(783.99, 0.28, 'sine', 0.16, 0.14);
  }

  playBump() {
    this._tone(190, 0.14, 'square', 0.06, 0, 115);
  }

  playVictory() {
    const chord = [
      { f: 523.25, d: 0.2, t: 0 },
      { f: 659.25, d: 0.2, t: 0.11 },
      { f: 783.99, d: 0.2, t: 0.22 },
      { f: 1046.5, d: 0.55, t: 0.34 },
      { f: 659.25, d: 0.55, t: 0.34 },
      { f: 783.99, d: 0.55, t: 0.34 },
      { f: 1318.5, d: 0.7, t: 0.58 },
    ];
    chord.forEach((n) => this._tone(n.f, n.d, 'triangle', 0.13, n.t));
  }
}
