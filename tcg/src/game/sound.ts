const MUTE_KEY = 'picto_duel_muted';
const MASTER_VOL_KEY = 'picto_duel_master_vol';
const SFX_VOL_KEY = 'picto_duel_sfx_vol';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private masterVolume: number = 0.85;
  private sfxVolume: number = 0.65;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
      const mv = Number(localStorage.getItem(MASTER_VOL_KEY));
      const sv = Number(localStorage.getItem(SFX_VOL_KEY));
      if (Number.isFinite(mv) && mv >= 0 && mv <= 1 && localStorage.getItem(MASTER_VOL_KEY) !== null) {
        this.masterVolume = mv;
      }
      if (Number.isFinite(sv) && sv >= 0 && sv <= 1 && localStorage.getItem(SFX_VOL_KEY) !== null) {
        this.sfxVolume = sv;
      }
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    try {
      localStorage.setItem(MASTER_VOL_KEY, String(this.masterVolume));
    } catch {
      // ignore storage errors
    }
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    try {
      localStorage.setItem(SFX_VOL_KEY, String(this.sfxVolume));
    } catch {
      // ignore storage errors
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ) {
    const effectiveVol = volume * this.masterVolume * this.sfxVolume * 1.4;
    if (effectiveVol <= 0.0005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 20), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(effectiveVol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  public select() {
    this.playTone(420, 480, 0.06, 'sine', 0.06);
  }

  public draw() {
    this.playTone(300, 520, 0.08, 'triangle', 0.045);
  }

  public mana() {
    // Calm two-note kalimba chime
    this.playTone(523.25, 523.25, 0.28, 'sine', 0.08, 0);
    this.playTone(659.25, 659.25, 0.36, 'sine', 0.06, 0.07);
  }

  public summon() {
    // Grounded wooden thump + warm harmonic
    this.playTone(170, 95, 0.16, 'triangle', 0.14, 0);
    this.playTone(340, 392, 0.22, 'sine', 0.065, 0.04);
  }

  public magic() {
    // Soft ascending triad shimmer
    this.playTone(440, 554.37, 0.22, 'sine', 0.06, 0);
    this.playTone(554.37, 659.25, 0.24, 'sine', 0.055, 0.06);
    this.playTone(659.25, 880, 0.3, 'triangle', 0.04, 0.12);
  }

  public attack(power = 2) {
    const scale = Math.min(1.5, 0.85 + power * 0.12);
    this.playTone(185, 62, 0.18, 'sawtooth', 0.08 * scale, 0);
    this.playTone(110, 48, 0.22, 'triangle', 0.14 * scale, 0.02);
  }

  public destroy() {
    this.playTone(210, 72, 0.28, 'triangle', 0.12, 0);
    this.playTone(145, 55, 0.32, 'sine', 0.09, 0.06);
  }

  public heal() {
    this.playTone(392, 523.25, 0.25, 'sine', 0.065, 0);
    this.playTone(523.25, 659.25, 0.32, 'sine', 0.055, 0.08);
  }

  public turnStart(isPlayer: boolean) {
    if (isPlayer) {
      this.playTone(440, 440, 0.2, 'sine', 0.065, 0);
      this.playTone(587.33, 587.33, 0.32, 'sine', 0.06, 0.1);
    } else {
      this.playTone(392, 392, 0.2, 'sine', 0.05, 0);
      this.playTone(329.63, 329.63, 0.28, 'sine', 0.045, 0.1);
    }
  }

  public victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.45, 'sine', 0.07, i * 0.11);
    });
  }

  public defeat() {
    const notes = [392, 349.23, 329.63, 261.63];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.45, 'sine', 0.065, i * 0.13);
    });
  }
}

export const sound = new SoundEngine();
