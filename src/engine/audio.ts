// Extended single game audio manager: supports Master/Music/SFX/Ambience volumes & toggles,
// cooldown deduplication, distance attenuation, active voice cap, asset URL loading,
// lightweight original Web Audio cues for interactive feedback, and proper disposal.
import type { AudioApi, SoundBus } from '../core/contracts.ts';
import type { ErrorReporter } from '../core/events.ts';
import {
  getAudioRegistryEntry,
  type AudioEventKey,
} from '../data/audioRegistry.ts';
import {
  AUDIO_CATEGORIES,
  DEFAULT_AUDIO_SETTINGS,
  type AudioCategoryId,
  type AudioSettings,
} from '../systems/settings/gameSettings.ts';

export type SpatialAudioOptions = {
  distanceMeters?: number;
  pan?: number; // -1 (left) .. +1 (right)
  surfaceFallback?: 'water' | 'sand' | 'wetSand' | 'mud' | 'grass' | 'rock' | 'road';
  allowSynthFallback?: boolean;
};

type ActiveLoopHandle = {
  source: AudioBufferSourceNode;
  gain: GainNode;
  filter?: BiquadFilterNode;
  panner: StereoPannerNode | null;
  baseScale: number;
};

const MAX_ACTIVE_VOICES = 10;

export class AudioManager implements AudioApi {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private gains = new Map<SoundBus, GainNode>();
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private volumes: Record<SoundBus, number> = {
    music: DEFAULT_AUDIO_SETTINGS.musicVolume,
    sfx: DEFAULT_AUDIO_SETTINGS.sfxVolume,
    ambience: DEFAULT_AUDIO_SETTINGS.ambienceVolume,
  };
  private enabled: Record<SoundBus, boolean> = {
    music: DEFAULT_AUDIO_SETTINGS.musicEnabled,
    sfx: DEFAULT_AUDIO_SETTINGS.sfxEnabled,
    ambience: DEFAULT_AUDIO_SETTINGS.ambienceEnabled,
  };
  private masterVolume = DEFAULT_AUDIO_SETTINGS.masterVolume;
  private lastPlayedAt = new Map<string, number>();
  private activeLoops = new Map<string, ActiveLoopHandle>();
  private failedUrls = new Set<string>();
  private loadedIds = new Set<string>();
  private noiseBuffer: AudioBuffer | null = null;
  private activeVoices = 0;
  private urlFor: (soundId: string) => string | undefined;
  private report: ErrorReporter;

  constructor(urlFor: (soundId: string) => string | undefined, report: ErrorReporter) {
    this.urlFor = urlFor;
    this.report = report;
  }

  /** Call from the first touch: phones block sound before that. */
  unlock(): void {
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.masterGain = this.context.createGain();
        this.masterGain.gain.value = this.masterVolume;
        this.masterGain.connect(this.context.destination);

        for (const bus of ['music', 'sfx', 'ambience'] as SoundBus[]) {
          const gain = this.context.createGain();
          gain.gain.value = this.enabled[bus] ? this.volumes[bus] : 0;
          gain.connect(this.masterGain);
          this.gains.set(bus, gain);
        }
      }
      this.resume();
    } catch (error) {
      this.report('audio unlock', error);
    }
  }

  applySettings(settings: AudioSettings): void {
    this.masterVolume = Math.min(1, Math.max(0, settings.masterVolume));
    this.volumes.music = Math.min(1, Math.max(0, settings.musicVolume));
    this.volumes.sfx = Math.min(1, Math.max(0, settings.sfxVolume));
    this.volumes.ambience = Math.min(1, Math.max(0, settings.ambienceVolume));
    this.enabled.music = settings.musicEnabled;
    this.enabled.sfx = settings.sfxEnabled;
    this.enabled.ambience = settings.ambienceEnabled;

    if (this.masterGain) this.masterGain.gain.value = this.masterVolume;
    for (const bus of ['music', 'sfx', 'ambience'] as SoundBus[]) {
      const gain = this.gains.get(bus);
      if (gain) gain.gain.value = this.enabled[bus] ? this.volumes[bus] : 0;
    }
  }

  setVolume(bus: SoundBus, volume: number): void {
    this.volumes[bus] = Math.min(1, Math.max(0, volume));
    const gain = this.gains.get(bus);
    if (gain) gain.gain.value = this.enabled[bus] ? this.volumes[bus] : 0;
  }

  private canPlay(key: string, cooldownMs: number): boolean {
    if (this.activeVoices >= MAX_ACTIVE_VOICES) return false;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastPlayedAt.get(key) ?? 0;
    if (now - prev < cooldownMs) return false;
    this.lastPlayedAt.set(key, now);
    return true;
  }

  play(soundId: string, bus: SoundBus, loop = false, distanceMeters = 0, maxDistance = 0, pan = 0): void {
    if (!this.enabled[bus] || this.masterVolume <= 0.001 || this.volumes[bus] <= 0.001) return;
    if (maxDistance > 0 && distanceMeters >= maxDistance) return;

    const attenuation = maxDistance > 0 ? Math.max(0.05, 1 - distanceMeters / maxDistance) : 1;
    const context = this.context;
    const output = this.gains.get(bus);
    const url = this.urlFor(soundId);
    if (!context || !output || !url) return;

    if (this.failedUrls.has(url)) return;

    const reg = getAudioRegistryEntry(soundId as AudioEventKey);
    const cat = AUDIO_CATEGORIES.find((c) => c.id === soundId);
    if (!this.canPlay(soundId, reg?.cooldownMs ?? cat?.cooldownMs ?? 120)) return;

    let buffer = this.buffers.get(soundId);
    if (!buffer) {
      buffer = this.fetchAndDecode(url, context);
      this.buffers.set(soundId, buffer);
    }
    buffer.then(
      (decoded) => {
        this.loadedIds.add(soundId);
        if (this.context !== context || this.activeVoices >= MAX_ACTIVE_VOICES) return;
        const source = context.createBufferSource();
        source.buffer = decoded;
        source.loop = loop;
        const localGain = context.createGain();
        localGain.gain.value = attenuation;
        const panner = typeof context.createStereoPanner === 'function' ? context.createStereoPanner() : null;
        if (panner) {
          panner.pan.value = Math.max(-1, Math.min(1, pan));
          source.connect(localGain);
          localGain.connect(panner);
          panner.connect(output);
        } else {
          source.connect(localGain);
          localGain.connect(output);
        }
        this.activeVoices += 1;
        source.onended = () => {
          this.activeVoices = Math.max(0, this.activeVoices - 1);
          localGain.disconnect();
          panner?.disconnect();
        };
        source.start();
      },
      (error: unknown) => {
        this.buffers.delete(soundId);
        this.failedUrls.add(url);
        this.report(`sound ${soundId}`, error);
      },
    );
  }

  private fetchAndDecode(url: string, context: AudioContext): Promise<AudioBuffer> {
    return fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
        const ct = r.headers.get('content-type') ?? '';
        // Guard against SPA fallback returning index.html with HTTP 200 for a missing local WAV.
        if (ct.includes('text/html')) throw new Error(`Unexpected HTML response for audio ${url}`);
        return r.arrayBuffer();
      })
      .then((bytes) => context.decodeAudioData(bytes));
  }

  /** Safely preloads essential local audio URLs without blocking startup or repeating failed fetches. */
  async preload(keys: readonly AudioEventKey[]): Promise<void> {
    const context = this.context;
    if (!context) return;
    const unique = Array.from(new Set(keys));
    await Promise.all(
      unique.map(async (key) => {
        const url = this.urlFor(key);
        if (!url || this.failedUrls.has(url) || this.buffers.has(key)) return;
        const promise = this.fetchAndDecode(url, context);
        this.buffers.set(key, promise);
        try {
          await promise;
          this.loadedIds.add(key);
        } catch (error) {
          this.buffers.delete(key);
          this.failedUrls.add(url);
          this.report(`preload ${key}`, error);
        }
      }),
    );
  }

  /** Distinguishes real decoded recordings from synthesized fallback cues. */
  isRealAssetLoaded(key: string): boolean {
    return this.loadedIds.has(key);
  }

  /**
   * Plays an audio category: routes to licensed external asset in ASSET_MANIFEST if present,
   * otherwise uses a clean original Web Audio feedback cue for interactive SFX categories.
   */
  playCategory(categoryId: AudioCategoryId, surfaceOrPitch?: 'water' | 'sand' | 'wetSand' | 'mud' | 'grass' | 'rock' | 'road', distanceMeters = 0): void {
    const cat = AUDIO_CATEGORIES.find((c) => c.id === categoryId);
    if (!cat) return;
    if (!this.enabled[cat.bus] || this.masterVolume <= 0.001 || this.volumes[cat.bus] <= 0.001) return;
    if (cat.maxDistance > 0 && distanceMeters >= cat.maxDistance) return;

    if (this.urlFor(categoryId)) {
      this.play(categoryId, cat.bus, cat.loop, distanceMeters, cat.maxDistance);
      return;
    }

    const ctx = this.context;
    const output = this.gains.get(cat.bus);
    if (!ctx || !output || ctx.state !== 'running') return;
    if (!this.canPlay(categoryId, cat.cooldownMs)) return;

    const att = cat.maxDistance > 0 ? Math.max(0.08, 1 - distanceMeters / cat.maxDistance) : 1;
    const now = ctx.currentTime;

    if (categoryId === 'sfxFootstep') {
      if (surfaceOrPitch === 'mud') {
        this.triggerNoiseBurst(ctx, output, now, 'bandpass', 520, 1.8, 0.11, 0.16 * att);
        this.triggerTone(ctx, output, now, 'triangle', 145, 78, 0.09, 0.09 * att);
      } else if (surfaceOrPitch === 'wetSand') {
        this.triggerNoiseBurst(ctx, output, now, 'bandpass', 1100, 1.2, 0.085, 0.13 * att);
        this.triggerTone(ctx, output, now, 'triangle', 170, 95, 0.06, 0.07 * att);
      } else if (surfaceOrPitch === 'water') {
        this.triggerNoiseBurst(ctx, output, now, 'bandpass', 1800, 0.9, 0.14, 0.18 * att);
        this.triggerTone(ctx, output, now, 'sine', 260, 130, 0.08, 0.08 * att);
      } else if (surfaceOrPitch === 'rock' || surfaceOrPitch === 'road') {
        this.triggerTone(ctx, output, now, 'triangle', 290, 155, 0.05, 0.14 * att);
      } else if (surfaceOrPitch === 'sand') {
        this.triggerNoiseBurst(ctx, output, now, 'highpass', 1400, 0.8, 0.07, 0.09 * att);
      } else {
        this.triggerNoiseBurst(ctx, output, now, 'bandpass', 950, 0.9, 0.075, 0.08 * att);
      }
    } else if (categoryId === 'sfxWeapon') {
      this.triggerTone(ctx, output, now, 'sawtooth', 190, 48, 0.12, 0.24 * att);
    } else if (categoryId === 'sfxInteractLoot') {
      this.triggerTone(ctx, output, now, 'sine', 520, 740, 0.11, 0.16 * att);
    } else if (categoryId === 'sfxCampfireCook') {
      this.triggerTone(ctx, output, now, 'triangle', 320, 190, 0.08, 0.06 * att);
    } else if (categoryId === 'musicVictory') {
      this.triggerTone(ctx, output, now, 'sine', 440, 660, 0.35, 0.18);
    } else if (categoryId === 'musicDefeat') {
      this.triggerTone(ctx, output, now, 'sine', 280, 165, 0.42, 0.18);
    }
  }

  private triggerTone(
    ctx: AudioContext,
    output: AudioNode,
    startTime: number,
    wave: OscillatorType,
    startFreq: number,
    endFreq: number,
    durationSec: number,
    peakGain: number,
  ): void {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + durationSec);
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);
    osc.connect(env);
    env.connect(output);
    this.activeVoices += 1;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      env.disconnect();
    };
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 2.0);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Pink-tinted deterministic pseudo-noise for warm rain/wind ambience.
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const white = (w - Math.floor(w)) * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.16) * 0.85));
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private triggerNoiseBurst(
    ctx: AudioContext,
    output: AudioNode,
    startTime: number,
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    durationSec: number,
    peakGain: number,
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, startTime);
    filter.Q.setValueAtTime(q, startTime);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);
    src.connect(filter);
    filter.connect(env);
    env.connect(output);
    this.activeVoices += 1;
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      filter.disconnect();
      env.disconnect();
    };
    const offset = Math.random() * 1.1;
    src.start(startTime, offset, durationSec + 0.02);
  }

  /**
   * Computes left/right stereo pan (-1..+1) from world-space source & listener positions + yaw.
   */
  static computePan(
    sourceX: number,
    sourceZ: number,
    listenerX: number,
    listenerZ: number,
    listenerYaw: number,
  ): number {
    const dx = sourceX - listenerX;
    const dz = sourceZ - listenerZ;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.01) return 0;
    const rightX = Math.cos(listenerYaw);
    const rightZ = -Math.sin(listenerYaw);
    return Math.max(-1, Math.min(1, (dx * rightX + dz * rightZ) / dist));
  }

  /**
   * Centralized playback for all 51 AUDIO_REGISTRY events.
   * Plays licensed asset from ASSET_MANIFEST if loaded; never fakes missing audio tracks.
   */
  playEvent(key: AudioEventKey, options?: SpatialAudioOptions): void {
    const entry = getAudioRegistryEntry(key);
    if (!entry) return;
    if (!this.enabled[entry.bus] || this.masterVolume <= 0.001 || this.volumes[entry.bus] <= 0.001) return;

    const dist = options?.distanceMeters ?? 0;
    if (entry.maxDistance > 0 && dist >= entry.maxDistance) return;

    const url = this.urlFor(key);
    if (url) {
      this.play(key, entry.bus, entry.loop, dist, entry.maxDistance, options?.pan ?? 0);
      return;
    }

    // Only play subtle synthesized UI/interaction/monsoon fallback cues when explicitly requested.
    if (!options?.allowSynthFallback) return;
    if (key.startsWith('footstep.')) this.playCategory('sfxFootstep', options.surfaceFallback, dist);
    else if (key === 'combat.pistolFire' || key === 'combat.reload') {
      const ctx = this.context;
      const out = this.gains.get('sfx');
      if (ctx && out && ctx.state === 'running' && this.canPlay(key, entry.cooldownMs)) {
        const now = ctx.currentTime;
        const att = entry.maxDistance > 0 ? Math.max(0.08, 1 - dist / entry.maxDistance) : 1;
        if (key === 'combat.pistolFire') {
          // Original compact handgun cue: sharp broadband crack, short low body and bright mechanical tail.
          this.triggerNoiseBurst(ctx, out, now, 'bandpass', 1850, 1.15, 0.075, 0.23 * att);
          this.triggerTone(ctx, out, now, 'triangle', 178, 54, 0.085, 0.19 * att);
          this.triggerNoiseBurst(ctx, out, now + 0.012, 'highpass', 4300, 0.75, 0.026, 0.075 * att);
        } else {
          // Original metallic magazine/slide handling cue; recorded WAV remains preferred when supplied.
          this.triggerNoiseBurst(ctx, out, now, 'bandpass', 1380, 0.85, 0.065, 0.105 * att);
          this.triggerTone(ctx, out, now + 0.035, 'triangle', 620, 260, 0.075, 0.085 * att);
        }
      }
    } else if (key === 'combat.rifleFire' || key === 'combat.rifleBurst' || key === 'combat.shotgunFire') {
      this.playCategory('sfxWeapon', undefined, dist);
    } else if (key === 'interact.loot' || key === 'combat.emptyClick') {
      this.playCategory('sfxInteractLoot', undefined, dist);
    } else if (key === 'env.thunder') {
      const ctx = this.context;
      const out = this.gains.get('sfx');
      if (ctx && out && ctx.state === 'running' && this.canPlay(key, entry.cooldownMs)) {
        const now = ctx.currentTime;
        this.triggerNoiseBurst(ctx, out, now, 'lowpass', 190, 0.7, 1.85, 0.34);
        this.triggerNoiseBurst(ctx, out, now + 0.04, 'bandpass', 620, 0.8, 0.28, 0.16);
      }
    } else if (key === 'env.waterDrip') {
      const ctx = this.context;
      const out = this.gains.get('ambience');
      if (ctx && out && ctx.state === 'running' && this.canPlay(key, entry.cooldownMs)) {
        this.triggerTone(ctx, out, ctx.currentTime, 'sine', 1380, 920, 0.055, 0.045);
      }
    } else if (key === 'music.victory') this.playCategory('musicVictory');
    else if (key === 'music.defeat') this.playCategory('musicDefeat');
  }

  /** Starts, attenuates, pans, or cleanly stops a continuous looping ambient/engine asset. */
  updateLoop(key: AudioEventKey, targetGain: number, pan = 0): void {
    const entry = getAudioRegistryEntry(key);
    if (!entry) return;
    const enabled = this.enabled[entry.bus] && this.masterVolume > 0.001 && this.volumes[entry.bus] > 0.001;
    const clampedGain = enabled ? Math.max(0, Math.min(1, targetGain)) : 0;

    const existing = this.activeLoops.get(key);
    if (clampedGain <= 0.01) {
      if (existing) this.stopLoop(key);
      return;
    }
    if (existing) {
      existing.gain.gain.value = clampedGain * existing.baseScale;
      if (existing.panner) existing.panner.pan.value = Math.max(-1, Math.min(1, pan));
      return;
    }

    const url = this.urlFor(key);
    const ctx = this.context;
    const output = this.gains.get(entry.bus);
    if (!ctx || !output || ctx.state !== 'running') return;

    // Lightweight procedural filtered-noise fallback loops for monsoon weather when .wav files are missing.
    if (!url || this.failedUrls.has(url)) {
      const isRainStorm = key === 'env.rainStorm';
      const isRainHeavy = key === 'env.rainHeavy';
      const isWind = key === 'env.windAmbience';
      const isRoofLeaves = key === 'env.rainRoofLeaves';
      if (!isRainStorm && !isRainHeavy && !isWind && !isRoofLeaves) return;
      const source = ctx.createBufferSource();
      source.buffer = this.getNoiseBuffer(ctx);
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      if (isWind) {
        filter.type = 'lowpass';
        filter.frequency.value = 340;
        filter.Q.value = 1.6;
      } else if (isRainHeavy) {
        filter.type = 'bandpass';
        filter.frequency.value = 920;
        filter.Q.value = 0.55;
      } else if (isRoofLeaves) {
        filter.type = 'bandpass';
        filter.frequency.value = 2150;
        filter.Q.value = 0.85;
      } else {
        filter.type = 'highpass';
        filter.frequency.value = 1250;
        filter.Q.value = 0.6;
      }
      const baseScale = isWind ? 0.22 : isRainHeavy ? 0.28 : isRoofLeaves ? 0.14 : 0.18;
      const gain = ctx.createGain();
      gain.gain.value = clampedGain * baseScale;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(output);
      source.start();
      this.activeLoops.set(key, { source, gain, filter, panner: null, baseScale });
      return;
    }

    let buffer = this.buffers.get(key);
    if (!buffer) {
      buffer = this.fetchAndDecode(url, ctx);
      this.buffers.set(key, buffer);
    }
    buffer.then(
      (decoded) => {
        this.loadedIds.add(key);
        if (this.context !== ctx || this.activeLoops.has(key)) return;
        const source = ctx.createBufferSource();
        source.buffer = decoded;
        source.loop = true;
        const gain = this.context.createGain();
        gain.gain.value = clampedGain;
        const panner = typeof this.context.createStereoPanner === 'function'
          ? this.context.createStereoPanner()
          : null;
        if (panner) {
          panner.pan.value = Math.max(-1, Math.min(1, pan));
          source.connect(gain);
          gain.connect(panner);
          panner.connect(output);
        } else {
          source.connect(gain);
          gain.connect(output);
        }
        source.start();
        this.activeLoops.set(key, { source, gain, panner, baseScale: 1 });
      },
      (error: unknown) => {
        this.buffers.delete(key);
        this.failedUrls.add(url);
        this.report(`loop ${key}`, error);
      },
    );
  }

  stopLoop(key: string): void {
    const handle = this.activeLoops.get(key);
    if (!handle) return;
    try {
      handle.source.stop();
    } catch {
      // Already stopped.
    }
    handle.source.disconnect();
    handle.filter?.disconnect();
    handle.gain.disconnect();
    handle.panner?.disconnect();
    this.activeLoops.delete(key);
  }

  suspend(): void {
    this.context?.suspend().catch((e: unknown) => this.report('audio suspend', e));
  }

  resume(): void {
    this.context?.resume().catch((e: unknown) => this.report('audio resume', e));
  }

  dispose(): void {
    for (const key of Array.from(this.activeLoops.keys())) {
      this.stopLoop(key);
    }
    this.buffers.clear();
    this.lastPlayedAt.clear();
    this.failedUrls.clear();
    this.loadedIds.clear();
    this.noiseBuffer = null;
    this.gains.clear();
    this.masterGain = null;
    if (this.context) {
      this.context.close().catch(() => {});
      this.context = null;
    }
    this.activeVoices = 0;
  }
}
