export class AudioManager {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterVolume = 0.75;
  private engineVolume = 0.65;
  private sfxVolume = 0.85;
  private disposed = false;

  private engineOscPrimary: OscillatorNode | null = null;
  private engineOscFifth: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private skidNoiseNode: AudioBufferSourceNode | null = null;
  private skidFilter: BiquadFilterNode | null = null;
  private skidGain: GainNode | null = null;
  private lastGear = 1;

  public configure(muted: boolean, masterVolume = 0.75, engineVolume = 0.65, sfxVolume = 0.85): void {
    this.muted = muted;
    this.masterVolume = Math.max(0, Math.min(1, masterVolume));
    this.engineVolume = Math.max(0, Math.min(1, engineVolume));
    this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    if (this.muted) {
      this.silenceContinuous();
    }
  }

  public getVolumes() {
    return {
      muted: this.muted,
      masterVolume: this.masterVolume,
      engineVolume: this.engineVolume,
      sfxVolume: this.sfxVolume,
    };
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed || this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public unlockFromUserGesture(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.engineOscPrimary) {
      this.setupContinuousLayers(ctx);
    }
  }

  private makeDriveCurve(amount = 24): Float32Array {
    const samples = 256;
    const curve = new Float32Array(samples);
    const k = amount;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  private setupContinuousLayers(ctx: AudioContext): void {
    try {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.makeDriveCurve(16) as Float32Array<ArrayBuffer>;
      shaper.oversample = '2x';

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      filter.Q.value = 2.1;

      const gain = ctx.createGain();
      gain.gain.value = 0.0001;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 54;

      const oscFifth = ctx.createOscillator();
      oscFifth.type = 'sawtooth';
      oscFifth.frequency.value = 81;

      const oscSub = ctx.createOscillator();
      oscSub.type = 'triangle';
      oscSub.frequency.value = 108;

      const fifthGain = ctx.createGain();
      fifthGain.gain.value = 0.36;

      osc1.connect(shaper);
      oscFifth.connect(fifthGain);
      fifthGain.connect(shaper);
      oscSub.connect(filter);
      shaper.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start();
      oscFifth.start();
      oscSub.start();

      this.engineOscPrimary = osc1;
      this.engineOscFifth = oscFifth;
      this.engineOscSub = oscSub;
      this.engineFilter = filter;
      this.engineGain = gain;

      // Surface / tire screech / curb / wind noise generator
      const bufferSize = ctx.sampleRate * 1.5;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1280;
      skidFilter.Q.value = 2.4;

      const sGain = ctx.createGain();
      sGain.gain.value = 0.0001;

      noise.connect(skidFilter);
      skidFilter.connect(sGain);
      sGain.connect(ctx.destination);
      noise.start();

      this.skidNoiseNode = noise;
      this.skidFilter = skidFilter;
      this.skidGain = sGain;
    } catch {
      // Audio initialization is optional in restricted contexts
    }
  }

  public updateTelemetry(
    rpm: number,
    gear: number,
    speedKmh: number,
    isDrifting: boolean,
    active: boolean,
    surface = 'asphalt',
    braking = false
  ): void {
    if (!this.ctx || this.muted || !active) {
      this.silenceContinuous();
      return;
    }

    if (!this.engineOscPrimary) return;

    const now = this.ctx.currentTime;
    const normRpm = Math.max(0, Math.min(1, (rpm - 900) / 7000));
    const speedNorm = Math.max(0, Math.min(1.25, speedKmh / 200));
    const baseFreq = 46 + normRpm * 150 + speedNorm * 20;

    this.engineOscPrimary.frequency.setTargetAtTime(baseFreq, now, 0.032);
    this.engineOscFifth?.frequency.setTargetAtTime(baseFreq * 1.498, now, 0.032);
    this.engineOscSub?.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.032);
    this.engineFilter?.frequency.setTargetAtTime(240 + normRpm * 1120 + speedNorm * 460, now, 0.045);

    const engVol = this.masterVolume * this.engineVolume * (0.042 + normRpm * 0.072 + speedNorm * 0.02);
    this.engineGain?.gain.setTargetAtTime(engVol, now, 0.042);

    if (gear !== this.lastGear && speedKmh > 25) {
      if (gear > this.lastGear) {
        // Upshift exhaust snap
        this.playTone(165, 0.06, 'sawtooth', 0.075);
      } else {
        // Downshift blip
        this.playTone(220, 0.045, 'triangle', 0.055);
      }
    }
    this.lastGear = gear;

    // Tire/surface noise adaptation (asphalt drift screech, curb rumble, gravel scatter, or high-speed wind rush)
    const windVol = speedKmh > 65 ? Math.min(0.034, ((speedKmh - 65) / 145) * 0.034) : 0.0001;
    let targetFreq = 1280;
    let targetQ = 2.4;
    let targetSkid = windVol;

    if (isDrifting) {
      targetFreq = 1480;
      targetQ = 3.2;
      targetSkid = 0.095;
    } else if (surface === 'curb' && speedKmh > 18) {
      targetFreq = 320;
      targetQ = 1.1;
      targetSkid = 0.055;
    } else if ((surface === 'shoulder' || surface === 'grass') && speedKmh > 15) {
      targetFreq = 680;
      targetQ = 0.8;
      targetSkid = 0.068;
    } else if (braking && speedKmh > 55) {
      targetFreq = 1850;
      targetQ = 4.0;
      targetSkid = 0.042;
    }

    this.skidFilter?.frequency.setTargetAtTime(targetFreq, now, 0.05);
    this.skidFilter?.Q.setTargetAtTime(targetQ, now, 0.05);
    this.skidGain?.gain.setTargetAtTime(this.masterVolume * this.sfxVolume * targetSkid, now, 0.05);
  }

  public silenceContinuous(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.engineGain?.gain.setTargetAtTime(0.0001, now, 0.04);
    this.skidGain?.gain.setTargetAtTime(0.0001, now, 0.04);
  }

  public playTone(freq: number, durationSec: number, type: OscillatorType = 'triangle', gainScale = 0.18): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(Math.max(0.0001, this.masterVolume * this.sfxVolume * gainScale), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec);
  }

  public playCountdownBeep(isGo: boolean): void {
    this.playTone(isGo ? 880 : 440, isGo ? 0.28 : 0.12, 'triangle', isGo ? 0.24 : 0.16);
  }

  public playCheckpoint(): void {
    this.playTone(587.33, 0.08, 'triangle', 0.15);
    setTimeout(() => this.playTone(880, 0.15, 'triangle', 0.14), 65);
  }

  public playImpact(intensity = 0.6): void {
    this.playTone(92, 0.2, 'sawtooth', 0.14 + intensity * 0.14);
  }

  public playUiClick(): void {
    this.playTone(620, 0.04, 'sine', 0.07);
  }

  public playFinishFanfare(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.24, 'triangle', 0.18), idx * 95);
    });
  }

  public dispose(): void {
    this.disposed = true;
    try {
      this.engineOscPrimary?.stop();
      this.engineOscFifth?.stop();
      this.engineOscSub?.stop();
      this.skidNoiseNode?.stop();
    } catch {
      // Already stopped
    }
    this.engineOscPrimary = null;
    this.engineOscFifth = null;
    this.engineOscSub = null;
    this.skidNoiseNode = null;
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => undefined);
    }
    this.ctx = null;
  }
}
