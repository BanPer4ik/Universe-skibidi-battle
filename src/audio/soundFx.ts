type SampleKey = 'orb' | 'explosion' | 'laser' | 'fire' | 'speakerWave' | 'speakerJetpack';
export type BgmMode = 'menu' | 'battle' | 'none';

const SAMPLE_URLS: Record<SampleKey, string> = {
  orb: './assets/aistudio/lasershot2_0f03c159.mp3',
  explosion: './assets/aistudio/astro-mothership-laser-boom_36b03d13.mp3',
  laser: './assets/aistudio/g-toilet-lasers_538343d5.mp3',
  fire: './assets/aistudio/fire-of-update-titan-cameraman_e0c23430.mp3',
  speakerWave: './assets/aistudio/Voicy_UTSM_Sound_Wave_47d0e211.mp3',
  speakerJetpack: './assets/aistudio/Voicy_UTSM_Jetpack_4cbc8aa6.mp3',
};

const BGM_URLS: Record<Exclude<BgmMode, 'none'>, string> = {
  menu: './assets/aistudio/Mili_Compass_a49465a0.mp3',
  battle: './assets/aistudio/DM_DOKURO_-_Roar_of_The_Jungle_Dragon__SkySound7.com___1___2__0966f655.mp3',
};

const BGM_VOLUMES: Record<Exclude<BgmMode, 'none'>, number> = {
  menu: 0.28,
  battle: 0.30,
};

export class SoundFX {
  private ctx: AudioContext | null = null;
  public muted = false;
  private rawBuffers = new Map<SampleKey, ArrayBuffer>();
  private decodedBuffers = new Map<SampleKey, AudioBuffer>();
  private decodingKeys = new Set<SampleKey>();
  private lastSampleTime = new Map<SampleKey, number>();
  private preloadStarted = false;
  private bgmTracks: Partial<Record<Exclude<BgmMode, 'none'>, HTMLAudioElement>> = {};
  private currentBgmMode: BgmMode = 'none';

  constructor() {
    this.preloadSamples();
  }

  private getBgmTrack(mode: Exclude<BgmMode, 'none'>): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    let track = this.bgmTracks[mode];
    if (!track) {
      track = new Audio(BGM_URLS[mode]);
      track.loop = true;
      track.preload = 'auto';
      track.volume = BGM_VOLUMES[mode];
      track.muted = this.muted;
      this.bgmTracks[mode] = track;
    }
    return track;
  }

  public setBgmMode(mode: BgmMode, restart = false) {
    this.currentBgmMode = mode;

    (['menu', 'battle'] as const).forEach((key) => {
      if (key !== mode) {
        const other = this.bgmTracks[key];
        if (other && !other.paused) {
          other.pause();
        }
      }
    });

    if (mode === 'none') return;

    const track = this.getBgmTrack(mode);
    if (!track) return;

    track.volume = BGM_VOLUMES[mode];
    track.muted = this.muted;

    if (restart) {
      try {
        track.currentTime = 0;
      } catch {
        // Ignore seek errors before metadata loads
      }
    }

    if (!this.muted && track.paused) {
      void track.play().catch(() => {
        // Ignore browser autoplay block; resumeBgmOnGesture will start it on user interaction
      });
    }
  }

  public resumeBgmOnGesture() {
    this.init();
    if (this.muted || this.currentBgmMode === 'none') return;
    const track = this.getBgmTrack(this.currentBgmMode);
    if (!track) return;
    track.muted = false;
    if (track.paused) {
      void track.play().catch(() => {
        // Ignore autoplay rejection
      });
    }
  }

  private preloadSamples() {
    if (this.preloadStarted || typeof window === 'undefined' || typeof fetch === 'undefined') return;
    this.preloadStarted = true;

    (Object.entries(SAMPLE_URLS) as [SampleKey, string][]).forEach(([key, url]) => {
      void fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => {
          if (!buf) return;
          this.rawBuffers.set(key, buf);
          this.decodeAvailableSamples();
        })
        .catch(() => {
          // Ignore network fetch errors; synth fallback remains active
        });
    });
  }

  private decodeAvailableSamples() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    for (const [key, raw] of this.rawBuffers.entries()) {
      if (this.decodedBuffers.has(key) || this.decodingKeys.has(key)) continue;
      this.decodingKeys.add(key);
      void ctx
        .decodeAudioData(raw.slice(0))
        .then((decoded) => {
          this.decodedBuffers.set(key, decoded);
        })
        .catch(() => {
          // Ignore decode errors
        })
        .finally(() => {
          this.decodingKeys.delete(key);
        });
    }
  }

  public init() {
    this.preloadSamples();
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.decodeAvailableSamples();
    } catch {
      // Ignore browser autoplay restrictions
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    (['menu', 'battle'] as const).forEach((key) => {
      const track = this.bgmTracks[key];
      if (!track) return;
      track.muted = this.muted;
      if (this.muted && !track.paused) {
        track.pause();
      }
    });
    if (!this.muted && this.currentBgmMode !== 'none') {
      const active = this.getBgmTrack(this.currentBgmMode);
      if (active && active.paused) {
        void active.play().catch(() => {});
      }
    }
    return this.muted;
  }

  private playSample(
    key: SampleKey,
    opts: {
      offset?: number;
      duration?: number;
      gain?: number;
      fadeIn?: number;
      fadeOut?: number;
      minInterval?: number;
    } = {}
  ): boolean {
    if (this.muted) return true;
    this.init();
    if (!this.ctx) return false;

    const buffer = this.decodedBuffers.get(key);
    if (!buffer) return false;

    const now = this.ctx.currentTime;
    const minInterval = opts.minInterval ?? 0.05;
    const lastTime = this.lastSampleTime.get(key) ?? -Infinity;
    if (now - lastTime < minInterval) {
      return true;
    }
    this.lastSampleTime.set(key, now);

    try {
      const offset = Math.max(0, Math.min(buffer.duration - 0.05, opts.offset ?? 0));
      const available = Math.max(0.05, buffer.duration - offset);
      const playDur = Math.min(available, opts.duration ?? available);
      const targetGain = opts.gain ?? 0.45;
      const fadeIn = Math.min(opts.fadeIn ?? 0.008, playDur * 0.25);
      const fadeOut = Math.min(opts.fadeOut ?? 0.14, playDur * 0.45);

      const source = this.ctx.createBufferSource();
      source.buffer = buffer;

      const gain = this.ctx.createGain();
      if (fadeIn > 0) {
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(targetGain, now + fadeIn);
      } else {
        gain.gain.setValueAtTime(targetGain, now);
      }

      const fadeOutStart = Math.max(now + fadeIn, now + playDur - fadeOut);
      gain.gain.setValueAtTime(targetGain, fadeOutStart);
      gain.gain.exponentialRampToValueAtTime(0.001, now + playDur);

      source.connect(gain);
      gain.connect(this.ctx.destination);
      source.start(now, offset, playDur + 0.02);
      return true;
    } catch {
      return false;
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.14
  ) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // Ignore audio errors
    }
  }

  private playNoise(duration: number, gainVal = 0.12, highpass = 400) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    try {
      const bufferSize = Math.floor(this.ctx.sampleRate * duration);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = highpass;

      const gain = this.ctx.createGain();
      const now = this.ctx.currentTime;
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
    } catch {
      // Ignore audio errors
    }
  }

  public punch() {
    this.playTone(170, 48, 0.14, 'triangle', 0.22);
    this.playNoise(0.08, 0.14, 220);
  }

  public orb() {
    const played = this.playSample('orb', {
      offset: 0.315,
      duration: 1.5,
      gain: 0.22,
      fadeIn: 0.006,
      fadeOut: 0.22,
      minInterval: 0.06,
    });
    if (!played) {
      this.playTone(540, 220, 0.16, 'sine', 0.14);
    }
  }

  public explosion(gain = 0.32) {
    const played = this.playSample('explosion', {
      offset: 0,
      duration: 2.75,
      gain,
      fadeIn: 0.004,
      fadeOut: 0.45,
      minInterval: 0.14,
    });
    if (!played) {
      this.playNoise(0.35, 0.2, 180);
      this.playTone(110, 32, 0.35, 'sawtooth', 0.18);
    }
  }

  public laser(duration = 1.1) {
    const played = this.playSample('laser', {
      offset: 0.305,
      duration,
      gain: 0.45,
      fadeIn: 0.014,
      fadeOut: 0.22,
      minInterval: 0.08,
    });
    if (!played) {
      this.playTone(880, 260, 0.22, 'sawtooth', 0.11);
    }
  }

  public flame() {
    const played = this.playSample('fire', {
      offset: 0.95,
      duration: 1.3,
      gain: 0.5,
      fadeIn: 0.008,
      fadeOut: 0.25,
      minInterval: 0.15,
    });
    if (!played) {
      this.playNoise(0.28, 0.12, 300);
      this.playTone(130, 75, 0.24, 'sawtooth', 0.08);
    }
  }

  public shield() {
    this.playTone(320, 760, 0.28, 'sine', 0.16);
    this.playTone(480, 960, 0.25, 'triangle', 0.09);
  }

  public dash() {
    this.playNoise(0.16, 0.15, 650);
    this.playTone(260, 110, 0.15, 'sine', 0.12);
  }

  public keyboardType() {
    this.playTone(1300, 1750, 0.05, 'triangle', 0.14);
    this.playNoise(0.04, 0.12, 1400);
  }

  public hit() {
    this.playTone(120, 45, 0.11, 'square', 0.11);
  }

  public acid() {
    this.playNoise(0.32, 0.16, 750);
    this.playTone(210, 95, 0.3, 'sawtooth', 0.12);
  }

  public teleport() {
    this.playTone(220, 880, 0.24, 'sine', 0.14);
    this.playNoise(0.22, 0.11, 500);
  }

  public speakerWave() {
    this.playTone(110, 42, 0.34, 'sawtooth', 0.22);
    this.playTone(165, 60, 0.32, 'triangle', 0.16);
  }

  public utsmSoundWave() {
    const played = this.playSample('speakerWave', {
      offset: 0,
      gain: 0.56,
      fadeIn: 0.008,
      fadeOut: 0.16,
      minInterval: 0.25,
    });
    if (!played) {
      this.speakerWave();
    }
  }

  public utsmJetpack() {
    const played = this.playSample('speakerJetpack', {
      offset: 0,
      gain: 0.5,
      fadeIn: 0.008,
      fadeOut: 0.18,
      minInterval: 0.25,
    });
    if (!played) {
      this.dash();
    }
  }

  public hammerHit() {
    this.playTone(145, 36, 0.24, 'triangle', 0.28);
    this.playTone(420, 120, 0.14, 'square', 0.1);
    this.playNoise(0.14, 0.18, 260);
  }

  public hammerSpin() {
    this.playNoise(0.16, 0.13, 520);
    this.playTone(210, 320, 0.14, 'triangle', 0.11);
  }

  public modeSwitch(toBattle: boolean) {
    if (toBattle) {
      this.playTone(220, 620, 0.24, 'sawtooth', 0.14);
      setTimeout(() => this.playTone(460, 880, 0.18, 'triangle', 0.13), 85);
      this.playNoise(0.18, 0.11, 700);
    } else {
      this.playTone(540, 210, 0.22, 'triangle', 0.13);
    }
  }

  public victory() {
    this.playTone(440, 554, 0.18, 'triangle', 0.14);
    setTimeout(() => this.playTone(554, 659, 0.18, 'triangle', 0.14), 130);
    setTimeout(() => this.playTone(659, 880, 0.35, 'triangle', 0.16), 260);
  }

  public defeat() {
    this.playTone(320, 220, 0.22, 'sawtooth', 0.14);
    setTimeout(() => this.playTone(220, 110, 0.4, 'sawtooth', 0.16), 180);
  }
}
