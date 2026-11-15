export type SoundKey =
  | 'train_loop'
  | 'horn'
  | 'door_open'
  | 'wind_whoosh'
  | 'scream_man'
  | 'scream_woman'
  | 'attack'
  | 'needle';

const SOUND_KEYS: readonly SoundKey[] = [
  'train_loop',
  'horn',
  'door_open',
  'wind_whoosh',
  'scream_man',
  'scream_woman',
  'attack',
  'needle',
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private buffers = new Map<SoundKey, AudioBuffer>();
  private loadingStarted = false;
  private loopSource: AudioBufferSourceNode | null = null;
  private loopGain: GainNode | null = null;
  private loopDesired = false;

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
    if (!this.loadingStarted) {
      this.loadingStarted = true;
      void this.preloadAll();
    }
  }

  private async preloadAll(): Promise<void> {
    if (!this.ctx) return;
    await Promise.all(
      SOUND_KEYS.map(async (key) => {
        try {
          const res = await fetch(`./audio/${key}.ogg`);
          if (!res.ok || !this.ctx) return;
          const bytes = await res.arrayBuffer();
          const decoded = await this.ctx.decodeAudioData(bytes);
          this.buffers.set(key, decoded);
          if (key === 'train_loop' && this.loopDesired && !this.loopSource && !this.muted) {
            this.startTrainLoop();
          }
        } catch {
          // Optional sample not bundled yet; procedural Foley fallback handles it cleanly
        }
      }),
    );
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) {
      this.pauseLoopAudio();
    } else if (this.loopDesired) {
      this.startTrainLoop();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public startTrainLoop(): void {
    this.loopDesired = true;
    if (this.muted || !this.ctx || this.loopSource) return;

    const buffer = this.buffers.get('train_loop');
    if (!buffer) return;

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, this.ctx.currentTime);
    source.connect(gain);
    gain.connect(this.ctx.destination);
    source.start();

    this.loopSource = source;
    this.loopGain = gain;
  }

  public duckTrainLoop(ducked: boolean): void {
    if (!this.ctx || !this.loopGain) return;
    const target = ducked ? 0.08 : 0.22;
    this.loopGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  public stopTrainLoop(): void {
    this.loopDesired = false;
    this.pauseLoopAudio();
  }

  private pauseLoopAudio(): void {
    if (this.loopSource) {
      try {
        this.loopSource.stop();
        this.loopSource.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
      this.loopSource = null;
    }
    if (this.loopGain) {
      this.loopGain.disconnect();
      this.loopGain = null;
    }
  }

  private playSample(key: SoundKey, volume = 0.65, playbackRate = 1): boolean {
    if (this.muted || !this.ctx) return false;
    const buffer = this.buffers.get(key);
    if (!buffer) return false;

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(playbackRate, this.ctx.currentTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    source.connect(gain);
    gain.connect(this.ctx.destination);
    source.start();
    return true;
  }

  private playFilteredNoise(
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    volume: number,
    delay = 0,
  ): void {
    if (this.muted || !this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
    const channel = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      channel[i] = Math.random() * 2 - 1;
    }

    const start = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(start);
    src.stop(start + duration);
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
    if (this.playSample('horn', 0.55)) return;
    this.playTone(124, 0.35, 'sawtooth', 0.09, 0);
    this.playTone(156, 0.42, 'sawtooth', 0.09, 0.05);
  }

  public brake(): void {
    if (this.playSample('door_open', 0.45)) return;
    this.playFilteredNoise(0.28, 'bandpass', 1800, 420, 0.09, 0);
    this.playTone(210, 0.16, 'triangle', 0.05, 0.06);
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
    if (this.playSample('door_open', 0.6)) return;
    this.playFilteredNoise(0.32, 'highpass', 2400, 650, 0.11, 0);
    this.playTone(140, 0.14, 'triangle', 0.09, 0.14);
  }

  public windWhoosh(): void {
    if (this.playSample('wind_whoosh', 0.6)) return;
    this.playFilteredNoise(0.55, 'bandpass', 260, 1400, 0.14, 0);
  }

  public needle(): void {
    if (this.playSample('needle', 0.65)) return;
    this.playTone(1320, 0.04, 'sine', 0.06, 0);
    this.playFilteredNoise(0.22, 'highpass', 3200, 1100, 0.11, 0.04);
  }

  public outbreak(femaleVoice = false): void {
    const playedAttack = this.playSample('attack', 0.65);
    const playedScream = femaleVoice
      ? this.playSample('scream_woman', 0.72) || this.playSample('scream_man', 0.72, 1.32)
      : this.playSample('scream_man', 0.75);

    if (!playedAttack && !playedScream) {
      this.playFilteredNoise(0.38, 'bandpass', 900, 260, 0.16, 0);
      this.playTone(92, 0.38, 'square', 0.13, 0);
      this.playTone(68, 0.45, 'sawtooth', 0.13, 0.1);
    }
  }
}

export const soundEngine = new SoundEngine();
