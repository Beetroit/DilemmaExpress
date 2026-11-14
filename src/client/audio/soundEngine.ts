class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public init(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    volume = 0.08,
    delay = 0,
  ): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public horn(): void {
    this.playTone(124, 0.35, 'sawtooth', 0.09, 0);
    this.playTone(156, 0.42, 'sawtooth', 0.09, 0.05);
  }

  public brake(): void {
    this.playTone(280, 0.14, 'triangle', 0.07, 0);
    this.playTone(210, 0.18, 'triangle', 0.05, 0.07);
  }

  public tick(urgent: boolean): void {
    this.playTone(urgent ? 880 : 540, 0.05, 'square', urgent ? 0.07 : 0.045, 0);
  }

  public phaseAlert(): void {
    this.playTone(680, 0.08, 'square', 0.065, 0);
  }

  public scan(isBio: boolean): void {
    if (isBio) {
      this.playTone(320, 0.12, 'sawtooth', 0.07, 0);
      this.playTone(760, 0.22, 'sawtooth', 0.07, 0.09);
    } else {
      this.playTone(460, 0.08, 'square', 0.06, 0);
      this.playTone(620, 0.12, 'triangle', 0.06, 0.07);
    }
  }

  public boardDoor(): void {
    this.playTone(440, 0.1, 'sine', 0.085, 0);
    this.playTone(660, 0.14, 'sine', 0.085, 0.07);
  }

  public outbreak(): void {
    this.playTone(92, 0.38, 'square', 0.13, 0);
    this.playTone(68, 0.45, 'sawtooth', 0.13, 0.1);
  }
}

export const soundEngine = new SoundEngine();
