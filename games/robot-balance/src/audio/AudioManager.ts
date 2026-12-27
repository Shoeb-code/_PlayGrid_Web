export class AudioManager {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.75;
  private disposed = false;
  private lastStepTime = 0;
  private lastWarnTime = 0;
  private lastServoTime = 0;
  private stepAlt = 0;

  public configure(muted: boolean, volume = 0.75): void {
    this.muted = muted;
    this.volume = Math.max(0, Math.min(1, volume));
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public unlock(): void {
    this.ensureCtx();
  }

  private ensureCtx(): AudioContext | null {
    if (this.disposed || this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, gainAmt: number, delay = 0): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
    }
    const peak = Math.max(0.0001, this.volume * gainAmt);
    g.gain.setValueAtTime(peak, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  public playFootstep(speed: number, surfaceFriction = 0.85): void {
    const now = performance.now();
    const interval = Math.max(165, 400 - speed * 22);
    if (now - this.lastStepTime < interval) return;
    this.lastStepTime = now;
    this.stepAlt = (this.stepAlt + 1) % 2;
    const pitchShift = this.stepAlt === 0 ? 1.0 : 0.92;
    if (surfaceFriction < 0.28) {
      // Cryo / icy crisp skate tap
      this.tone(440 * pitchShift, 260, 0.04, 'sine', 0.045);
      this.tone(920 * pitchShift, 680, 0.025, 'triangle', 0.025);
    } else {
      // Mechanical rubber-sole clack + micro servo click
      this.tone(145 * pitchShift, 82, 0.048, 'triangle', 0.065);
      this.tone(360 * pitchShift, 220, 0.025, 'sine', 0.022);
    }
  }

  public playServoBalance(tiltIntensity: number): void {
    if (tiltIntensity < 0.18) return;
    const now = performance.now();
    if (now - this.lastServoTime < 340) return;
    this.lastServoTime = now;
    const base = 220 + Math.min(260, tiltIntensity * 320);
    this.tone(base, base * 1.18, 0.075, 'sine', 0.032);
  }

  public playJump(): void {
    this.tone(210, 480, 0.13, 'triangle', 0.12);
    this.tone(340, 620, 0.09, 'sine', 0.06, 0.02);
  }

  public playLand(impact = 1.0): void {
    const gain = Math.min(0.16, 0.09 + impact * 0.035);
    this.tone(135, 58, 0.11, 'triangle', gain);
    this.tone(280, 140, 0.045, 'sine', 0.04, 0.01);
  }

  public playSpring(): void {
    this.tone(290, 880, 0.22, 'sine', 0.15);
    this.tone(440, 1180, 0.14, 'triangle', 0.07, 0.03);
  }

  public playHazardHit(): void {
    this.tone(190, 72, 0.18, 'sawtooth', 0.14);
    this.tone(540, 290, 0.12, 'square', 0.06, 0.01);
  }

  public playBalanceWarning(): void {
    const now = performance.now();
    if (now - this.lastWarnTime < 720) return;
    this.lastWarnTime = now;
    this.tone(490, 410, 0.075, 'sawtooth', 0.065);
  }

  public playCrystal(): void {
    this.tone(880, 1320, 0.09, 'sine', 0.13);
    this.tone(1320, 1760, 0.11, 'triangle', 0.09, 0.04);
  }

  public playCheckpoint(): void {
    this.tone(523, 659, 0.09, 'triangle', 0.13, 0);
    this.tone(659, 880, 0.14, 'sine', 0.14, 0.08);
  }

  public playFall(): void {
    this.tone(320, 78, 0.36, 'sawtooth', 0.14);
  }

  public playVictory(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, f * 1.01, 0.2, 'triangle', 0.15, i * 0.085);
    });
  }

  public playClick(): void {
    this.tone(600, 720, 0.038, 'sine', 0.065);
  }

  public dispose(): void {
    this.disposed = true;
    try {
      void this.ctx?.close();
    } catch {
      // Ignore close error
    }
    this.ctx = null;
  }
}
