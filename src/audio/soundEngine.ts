class SoundEngine {
  private audioCtx: AudioContext | null = null;
  private musicInterval: number | null = null;
  private sfxEnabled = true;
  private musicEnabled = true;
  private isPlayingChecker: () => boolean = () => false;

  public setPreferences(sfx: boolean, music: boolean): void {
    this.sfxEnabled = sfx;
    this.musicEnabled = music;
    if (!music) {
      this.stopMusic();
    }
  }

  public setPlayingChecker(checker: () => boolean): void {
    this.isPlayingChecker = checker;
  }

  private ensureAudio(): void {
    if (!this.audioCtx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.audioCtx = new AC();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    vol = 0.12,
    slideTo?: number,
  ): void {
    if (!this.sfxEnabled) return;
    this.ensureAudio();
    if (!this.audioCtx) return;
    try {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.audioCtx.currentTime);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, this.audioCtx.currentTime + duration);
      }
      gain.gain.setValueAtTime(vol, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start();
      osc.stop(this.audioCtx.currentTime + duration);
    } catch {
      // Ignore audio errors
    }
  }

  public jump(): void {
    this.playTone(280, 0.14, 'triangle', 0.14, 580);
  }

  public doubleJump(): void {
    this.playTone(440, 0.16, 'sine', 0.14, 880);
  }

  public coin(): void {
    this.playTone(880, 0.08, 'sine', 0.1, 1320);
  }

  public checkpoint(): void {
    this.playTone(523.25, 0.12, 'triangle', 0.12);
    window.setTimeout(() => this.playTone(659.25, 0.18, 'triangle', 0.12), 90);
  }

  public death(): void {
    this.playTone(200, 0.28, 'sawtooth', 0.14, 55);
  }

  public win(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      window.setTimeout(() => this.playTone(f, 0.18, 'triangle', 0.12), i * 80);
    });
  }

  public click(): void {
    this.playTone(600, 0.05, 'sine', 0.06, 750);
  }

  public startMusic(): void {
    this.stopMusic();
    if (!this.musicEnabled) return;
    const notes = [110, 110, 130.81, 146.83, 110, 164.81, 146.83, 130.81];
    let step = 0;
    this.musicInterval = window.setInterval(() => {
      if (!this.musicEnabled || !this.isPlayingChecker()) return;
      this.ensureAudio();
      if (!this.audioCtx) return;
      try {
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(notes[step % notes.length], this.audioCtx.currentTime);
        gain.gain.setValueAtTime(0.035, this.audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.18);
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start();
        osc.stop(this.audioCtx.currentTime + 0.19);
        step++;
      } catch {
        // Ignore audio errors
      }
    }, 210);
  }

  public stopMusic(): void {
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  public dispose(): void {
    this.stopMusic();
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}

export const soundEngine = new SoundEngine();
