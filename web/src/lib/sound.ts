/**
 * Cinematic audio engine for the S.H.I.E.L.D. HUD.
 *
 * Static cues live in /assets/audio/*.mp3 and are decoded lazily (and eagerly
 * warmed after the first user gesture). If a file is missing or cannot be
 * decoded, a layered procedural Web Audio cue is synthesized instead.
 *
 * SSR-safe: every browser API is behind a `typeof window` guard.
 */

export type SoundEffect =
  | 'breach_ambient'
  | 'breach_branch'
  | 'breach_approach'
  | 'breach_hack_tick'
  | 'breach_unlock'
  | 'breach_shield_zoom'
  | 'breach_welcome'
  | 'breach_glitch'
  | 'breach_morph'
  | 'ui_hover'
  | 'ui_click'
  | 'ui_toggle'
  | 'chat_send'
  | 'tool_start'
  | 'tool_success'
  | 'tool_error'
  | 'answer_ready'
  | 'node_select'
  | 'node_hover'
  | 'graph_expand'
  | 'graph_collapse'
  | 'modal_open'
  | 'modal_close';

export interface PlayOptions {
  volume?: number;
  rate?: number;
  loop?: boolean;
}

const STATIC_AUDIO: Record<SoundEffect, string> = {
  breach_ambient: '/assets/audio/breach_ambient.mp3',
  breach_branch: '/assets/audio/breach_branch.mp3',
  breach_approach: '/assets/audio/breach_approach.mp3',
  breach_hack_tick: '/assets/audio/breach_hack_tick.mp3',
  breach_unlock: '/assets/audio/breach_unlock.mp3',
  breach_shield_zoom: '/assets/audio/breach_shield_zoom.mp3',
  breach_welcome: '/assets/audio/breach_welcome.mp3',
  breach_glitch: '/assets/audio/breach_glitch.mp3',
  breach_morph: '/assets/audio/breach_morph.mp3',
  ui_hover: '/assets/audio/ui_hover.mp3',
  ui_click: '/assets/audio/ui_click.mp3',
  ui_toggle: '/assets/audio/ui_toggle.mp3',
  chat_send: '/assets/audio/chat_send.mp3',
  tool_start: '/assets/audio/tool_start.mp3',
  tool_success: '/assets/audio/tool_success.mp3',
  tool_error: '/assets/audio/tool_error.mp3',
  answer_ready: '/assets/audio/answer_ready.mp3',
  node_select: '/assets/audio/node_select.mp3',
  node_hover: '/assets/audio/node_hover.mp3',
  graph_expand: '/assets/audio/graph_expand.mp3',
  graph_collapse: '/assets/audio/graph_collapse.mp3',
  modal_open: '/assets/audio/modal_open.mp3',
  modal_close: '/assets/audio/modal_close.mp3',
};

const SOUND_IDS = Object.keys(STATIC_AUDIO) as SoundEffect[];

const MUTE_STORAGE_KEY = 'shield-audio-muted';
const VOLUME_STORAGE_KEY = 'shield-audio-volume';
const DEFAULT_VOLUME = 0.7;
const HOVER_DEBOUNCE_MS = 45;
const FADE_OUT_SECONDS = 0.05;
const MAX_VOICES_PER_EFFECT = 5;

interface ActiveVoice {
  gain: GainNode;
  sources: AudioScheduledSourceNode[];
  extras: AudioNode[];
  stopped: boolean;
}

interface StoredPrefs {
  muted: boolean;
  volume: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function readPrefs(): StoredPrefs {
  if (typeof window === 'undefined') {
    return { muted: false, volume: DEFAULT_VOLUME };
  }
  let muted = false;
  let volume = DEFAULT_VOLUME;
  try {
    const storedMute = window.localStorage.getItem(MUTE_STORAGE_KEY);
    if (storedMute === '1') muted = true;
    if (storedMute === '0') muted = false;
    const storedVolume = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    if (storedVolume !== null) {
      const parsed = Number.parseFloat(storedVolume);
      if (Number.isFinite(parsed)) volume = clamp(parsed, 0, 1);
    }
  } catch {
    // Storage can be blocked (private mode, embedded frames). Keep defaults.
  }
  return { muted, volume };
}

const initialPrefs = readPrefs();
let muted = initialPrefs.muted;
let volume = initialPrefs.volume;

const listeners = new Set<() => void>();
const bufferCache = new Map<SoundEffect, AudioBuffer>();
const failedCues = new Set<SoundEffect>();
const loading = new Map<SoundEffect, Promise<AudioBuffer | null>>();
const activeVoices = new Map<SoundEffect, Set<ActiveVoice>>();
const lastPlayedAt = new Map<SoundEffect, number>();

let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;
let reverbInput: GainNode | null = null;
let reverbImpulse: AudioBuffer | null = null;
let noiseBuffer: AudioBuffer | null = null;
let unlockHandler: (() => void) | null = null;
let wasUnlocked = false;

function notify(): void {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // A broken subscriber must not break audio for the rest of the app.
    }
  });
}

function persistPrefs(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
    window.localStorage.setItem(VOLUME_STORAGE_KEY, volume.toFixed(2));
  } catch {
    // Storage is optional; never break playback because of it.
  }
}

type AudioContextConstructor = new () => AudioContext;

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null;
  const host = window as Window & { webkitAudioContext?: AudioContextConstructor };
  return window.AudioContext ?? host.webkitAudioContext ?? null;
}

function applyMasterLevel(immediate: boolean): void {
  if (!audioContext || !masterGain) return;
  const target = muted ? 0 : volume;
  const now = audioContext.currentTime;
  const gain = masterGain.gain;
  gain.cancelScheduledValues(now);
  if (immediate) {
    gain.setValueAtTime(target, now);
  } else {
    gain.setTargetAtTime(target, now, 0.02);
  }
}

function installUnlockListeners(): void {
  if (typeof window === 'undefined' || unlockHandler) return;
  unlockHandler = () => {
    void unlockAudio();
  };
  window.addEventListener('pointerdown', unlockHandler, { capture: true, passive: true });
  window.addEventListener('keydown', unlockHandler, { capture: true });
}

function removeUnlockListeners(): void {
  if (typeof window === 'undefined' || !unlockHandler) return;
  window.removeEventListener('pointerdown', unlockHandler, { capture: true });
  window.removeEventListener('keydown', unlockHandler, { capture: true });
  unlockHandler = null;
}

function ensureReverb(context: AudioContext): GainNode | null {
  if (!masterGain) return null;
  if (reverbInput && reverbImpulse) return reverbInput;
  const seconds = 1.7;
  const rate = context.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = context.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      const decay = Math.pow(1 - i / length, 2.6);
      data[i] = (Math.random() * 2 - 1) * decay;
    }
  }
  const convolver = context.createConvolver();
  convolver.buffer = impulse;
  const wet = context.createGain();
  wet.gain.value = 0.32;
  const input = context.createGain();
  input.gain.value = 1;
  input.connect(convolver);
  convolver.connect(wet);
  wet.connect(masterGain);
  reverbInput = input;
  reverbImpulse = impulse;
  return input;
}

function ensureNoiseBuffer(context: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer;
  const length = Math.floor(context.sampleRate * 2);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function initAudio(): void {
  if (typeof window === 'undefined' || audioContext) return;
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return;
  try {
    audioContext = new Ctor();
    masterGain = audioContext.createGain();
    const limiter = audioContext.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 18;
    limiter.ratio.value = 5;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.25;
    masterGain.connect(limiter);
    limiter.connect(audioContext.destination);
    applyMasterLevel(true);
  } catch {
    audioContext = null;
    masterGain = null;
    return;
  }
  installUnlockListeners();
}

async function unlockAudio(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  initAudio();
  if (!audioContext) return false;
  try {
    if (audioContext.state !== 'running') {
      await audioContext.resume();
    }
  } catch {
    return false;
  }
  const running = audioContext.state === 'running';
  if (running) {
    removeUnlockListeners();
    if (!wasUnlocked) {
      wasUnlocked = true;
      notify();
      warmCache();
    }
  }
  return running;
}

function warmCache(): void {
  if (typeof window === 'undefined') return;
  const run = () => {
    SOUND_IDS.forEach((id) => {
      void loadBuffer(id);
    });
  };
  const idleHost = window as Window & {
    requestIdleCallback?: (cb: () => void, options?: { timeout?: number }) => number;
  };
  if (typeof idleHost.requestIdleCallback === 'function') {
    idleHost.requestIdleCallback(run, { timeout: 2500 });
  } else {
    window.setTimeout(run, 250);
  }
}

async function loadBuffer(id: SoundEffect): Promise<AudioBuffer | null> {
  if (bufferCache.has(id)) return bufferCache.get(id) ?? null;
  if (failedCues.has(id)) return null;
  const pending = loading.get(id);
  if (pending) return pending;
  if (!audioContext) return null;
  const context = audioContext;
  const promise = (async () => {
    try {
      const response = await fetch(STATIC_AUDIO[id], { cache: 'force-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = await response.arrayBuffer();
      const decoded = await context.decodeAudioData(bytes);
      bufferCache.set(id, decoded);
      return decoded;
    } catch {
      failedCues.add(id);
      return null;
    } finally {
      loading.delete(id);
    }
  })();
  loading.set(id, promise);
  return promise;
}

function registerVoice(id: SoundEffect, voice: ActiveVoice): void {
  const voices = activeVoices.get(id) ?? new Set<ActiveVoice>();
  voices.add(voice);
  activeVoices.set(id, voices);
  // Cap overlapping one-shots so rapid UI spam stays clean.
  if (voices.size > MAX_VOICES_PER_EFFECT) {
    const oldest = voices.values().next().value;
    if (oldest && oldest !== voice) fadeVoice(oldest);
  }
}

function releaseVoice(id: SoundEffect, voice: ActiveVoice): void {
  const voices = activeVoices.get(id);
  if (voices) {
    voices.delete(voice);
    if (voices.size === 0) activeVoices.delete(id);
  }
  voice.sources.forEach((source) => {
    try {
      source.disconnect();
    } catch {
      // Already disconnected.
    }
  });
  voice.extras.forEach((node) => {
    try {
      node.disconnect();
    } catch {
      // Already disconnected.
    }
  });
  try {
    voice.gain.disconnect();
  } catch {
    // Already disconnected.
  }
}

function fadeVoice(voice: ActiveVoice): void {
  if (!audioContext || voice.stopped) return;
  voice.stopped = true;
  const now = audioContext.currentTime;
  const gain = voice.gain.gain;
  if (typeof gain.cancelAndHoldAtTime === 'function') {
    gain.cancelAndHoldAtTime(now);
  } else {
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(Math.max(0.0001, gain.value), now);
  }
  gain.linearRampToValueAtTime(0, now + FADE_OUT_SECONDS);
  voice.sources.forEach((source) => {
    try {
      source.stop(now + FADE_OUT_SECONDS + 0.01);
    } catch {
      // Already stopped.
    }
  });
}

function attachLifetime(id: SoundEffect, voice: ActiveVoice): void {
  let remaining = voice.sources.length;
  if (remaining === 0) {
    releaseVoice(id, voice);
    return;
  }
  voice.sources.forEach((source) => {
    source.onended = () => {
      remaining -= 1;
      if (remaining <= 0) releaseVoice(id, voice);
    };
  });
}

function startBufferVoice(
  id: SoundEffect,
  buffer: AudioBuffer,
  rate: number,
  level: number,
  loop: boolean
): void {
  if (!audioContext || !masterGain) return;
  const now = audioContext.currentTime;
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  source.loop = loop;
  source.playbackRate.setValueAtTime(clamp(rate, 0.25, 4), now);
  const gain = audioContext.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(level, now + 0.008);
  source.connect(gain);
  gain.connect(masterGain);
  const voice: ActiveVoice = { gain, sources: [source], extras: [], stopped: false };
  registerVoice(id, voice);
  attachLifetime(id, voice);
  source.start(now);
}

/* -------------------------------------------------------------------------- */
/* Procedural fallback                                                         */
/* -------------------------------------------------------------------------- */

type Layer =
  | {
      kind: 'sweep';
      wave: OscillatorType;
      freq: number;
      endFreq: number;
      at: number;
      dur: number;
      level: number;
      attack: number;
    }
  | {
      kind: 'fm';
      freq: number;
      ratio: number;
      index: number;
      at: number;
      dur: number;
      level: number;
      attack: number;
    }
  | {
      kind: 'noise';
      at: number;
      dur: number;
      level: number;
      from: number;
      to: number;
      filter: BiquadFilterType;
      q: number;
      attack: number;
    }
  | {
      kind: 'arp';
      notes: number[];
      step: number;
      at: number;
      dur: number;
      level: number;
      wave: OscillatorType;
      ratio: number;
      index: number;
    };

interface FallbackSpec {
  duration: number;
  reverb: number;
  layers: Layer[];
}

function sweep(
  wave: OscillatorType,
  freq: number,
  endFreq: number,
  at: number,
  dur: number,
  level: number,
  attack = 0.004
): Layer {
  return { kind: 'sweep', wave, freq, endFreq, at, dur, level, attack };
}

function fm(
  freq: number,
  ratio: number,
  index: number,
  at: number,
  dur: number,
  level: number,
  attack = 0.003
): Layer {
  return { kind: 'fm', freq, ratio, index, at, dur, level, attack };
}

function noiseLayer(
  at: number,
  dur: number,
  level: number,
  from: number,
  to: number,
  filter: BiquadFilterType = 'bandpass',
  q = 1,
  attack = 0.004
): Layer {
  return { kind: 'noise', at, dur, level, from, to, filter, q, attack };
}

function arp(
  notes: number[],
  step: number,
  at: number,
  dur: number,
  level: number,
  wave: OscillatorType = 'sine',
  ratio = 3.01,
  index = 1.6
): Layer {
  return { kind: 'arp', notes, step, at, dur, level, wave, ratio, index };
}

const FALLBACKS: Record<SoundEffect, FallbackSpec> = {
  breach_ambient: {
    // Dark server-room bed: 55/110 Hz sub drone, band-passed data floor,
    // staggered layers keep the bed alive despite the per-layer decay.
    duration: 6.0,
    reverb: 0.34,
    layers: [
      sweep('sine', 55, 55, 0, 2.25, 0.46, 0.5),
      sweep('sine', 55, 55, 1.6, 2.25, 0.46, 0.45),
      sweep('sine', 55, 55, 3.2, 2.25, 0.46, 0.45),
      sweep('sine', 55, 55, 4.7, 1.3, 0.46, 0.3),
      sweep('sine', 110, 110, 0, 2.7, 0.12, 0.7),
      sweep('sine', 110, 110, 2.7, 3.2, 0.12, 0.7),
      noiseLayer(0, 5.9, 0.06, 520, 320, 'bandpass', 0.9, 1.2),
      noiseLayer(0.4, 5.4, 0.05, 1450, 1150, 'bandpass', 3.2, 1.2),
      noiseLayer(0.85, 0.022, 0.16, 1400, 1200, 'bandpass', 7, 0.001),
      fm(1760, 2.41, 1.1, 0.9, 0.05, 0.06, 0.001),
      noiseLayer(1.75, 0.022, 0.14, 690, 640, 'bandpass', 7, 0.001),
      fm(1180, 2.41, 1.1, 1.8, 0.05, 0.05, 0.001),
      noiseLayer(2.9, 0.022, 0.14, 1400, 1200, 'bandpass', 7, 0.001),
      fm(1760, 2.41, 1.1, 2.95, 0.05, 0.06, 0.001),
      noiseLayer(4.05, 0.022, 0.12, 980, 900, 'bandpass', 7, 0.001),
      noiseLayer(5.15, 0.022, 0.12, 1420, 1300, 'bandpass', 7, 0.001),
      fm(2080, 2.41, 1.1, 5.2, 0.05, 0.05, 0.001),
      sweep('sine', 76, 48, 3.55, 0.45, 0.1, 0.004),
    ],
  },
  breach_branch: {
    // Dry optical-relay clicks fanning out across dark fiber, plus tight
    // band-passed packet-routing bursts. No tonal content beyond the 55 Hz bed.
    duration: 2.4,
    reverb: 0.2,
    layers: [
      sweep('sine', 58, 40, 0, 0.34, 0.24, 0.004),
      noiseLayer(0.005, 0.09, 0.16, 420, 90, 'lowpass', 0.8, 0.002),
      sweep('sine', 55, 55, 0.02, 2.15, 0.1, 0.25),
      noiseLayer(0.02, 2.15, 0.05, 900, 320, 'bandpass', 0.9, 0.3),
      noiseLayer(0.045, 0.01, 0.34, 2600, 2250, 'bandpass', 7, 0.001),
      fm(2870, 2.41, 1.7, 0.046, 0.02, 0.1, 0.001),
      noiseLayer(0.115, 0.01, 0.32, 2900, 2500, 'bandpass', 7, 0.001),
      fm(3120, 2.41, 1.7, 0.116, 0.02, 0.1, 0.001),
      noiseLayer(0.183, 0.012, 0.3, 2450, 2100, 'bandpass', 7, 0.001),
      fm(2700, 2.41, 1.7, 0.184, 0.02, 0.09, 0.001),
      noiseLayer(0.247, 0.01, 0.28, 3000, 2600, 'bandpass', 7, 0.001),
      fm(3380, 2.41, 1.7, 0.248, 0.02, 0.09, 0.001),
      noiseLayer(0.318, 0.011, 0.27, 2500, 2150, 'bandpass', 7, 0.001),
      noiseLayer(0.389, 0.01, 0.26, 3050, 2650, 'bandpass', 7, 0.001),
      fm(2960, 2.41, 1.7, 0.39, 0.02, 0.08, 0.001),
      noiseLayer(0.462, 0.01, 0.25, 2600, 2200, 'bandpass', 7, 0.001),
      noiseLayer(0.541, 0.011, 0.24, 3100, 2700, 'bandpass', 7, 0.001),
      noiseLayer(0.63, 0.01, 0.22, 2450, 2100, 'bandpass', 7, 0.001),
      noiseLayer(0.722, 0.012, 0.21, 3000, 2600, 'bandpass', 7, 0.001),
      fm(3250, 2.41, 1.7, 0.723, 0.02, 0.07, 0.001),
      noiseLayer(0.83, 0.01, 0.2, 2550, 2200, 'bandpass', 7, 0.001),
      noiseLayer(0.94, 0.011, 0.19, 3150, 2750, 'bandpass', 7, 0.001),
      noiseLayer(1.06, 0.01, 0.18, 2350, 2000, 'bandpass', 7, 0.001),
      noiseLayer(1.19, 0.012, 0.17, 2800, 2400, 'bandpass', 7, 0.001),
      fm(3050, 2.41, 1.6, 1.19, 0.02, 0.06, 0.001),
      noiseLayer(1.34, 0.01, 0.16, 2500, 2150, 'bandpass', 7, 0.001),
      noiseLayer(1.5, 0.012, 0.15, 3000, 2600, 'bandpass', 7, 0.001),
      noiseLayer(0.07, 0.075, 0.16, 1800, 4200, 'bandpass', 3.2, 0.002),
      noiseLayer(0.21, 0.06, 0.15, 2400, 5600, 'bandpass', 3.2, 0.002),
      noiseLayer(0.36, 0.09, 0.15, 1500, 3600, 'bandpass', 3.4, 0.002),
      noiseLayer(0.55, 0.055, 0.14, 3000, 6400, 'bandpass', 3.4, 0.002),
      noiseLayer(0.8, 0.08, 0.14, 1300, 3200, 'bandpass', 3.2, 0.002),
      noiseLayer(1.1, 0.1, 0.13, 2000, 4800, 'bandpass', 3.4, 0.002),
      noiseLayer(1.42, 0.07, 0.12, 2600, 5400, 'bandpass', 3.4, 0.002),
      sweep('sine', 62, 38, 1.55, 0.55, 0.26, 0.004),
      noiseLayer(1.6, 0.6, 0.03, 900, 320, 'bandpass', 0.9, 0.02),
    ],
  },
  breach_approach: {
    // Filtered sub-riser into a neutral radar lock-on, then a dark sub impact.
    duration: 3.3,
    reverb: 0.36,
    layers: [
      sweep('sine', 34, 68, 0, 2.9, 0.26, 0.7),
      sweep('sawtooth', 51, 96, 0.1, 2.7, 0.05, 0.9),
      noiseLayer(0, 2.85, 0.17, 170, 2500, 'bandpass', 1.3, 1.2),
      noiseLayer(0.4, 2.4, 0.07, 1500, 4200, 'bandpass', 2.8, 1.1),
      noiseLayer(2.32, 0.03, 0.2, 1200, 1150, 'bandpass', 9, 0.001),
      sweep('sine', 620, 600, 2.32, 0.05, 0.12, 0.002),
      noiseLayer(2.56, 0.03, 0.18, 1200, 1150, 'bandpass', 9, 0.001),
      sweep('sine', 620, 600, 2.56, 0.05, 0.1, 0.002),
      sweep('sine', 118, 30, 2.78, 0.55, 0.55, 0.003),
      noiseLayer(2.78, 0.3, 0.18, 420, 90, 'lowpass', 0.8, 0.002),
      fm(520, 3.31, 2.2, 2.79, 0.4, 0.09, 0.004),
      noiseLayer(2.8, 0.5, 0.05, 2400, 400, 'bandpass', 1.1, 0.004),
    ],
  },
  breach_hack_tick: {
    // Ultra-dry keystream micro-click: filtered noise transient plus an
    // inharmonic metallic edge. No pitch, no chime.
    duration: 0.22,
    reverb: 0.1,
    layers: [
      noiseLayer(0.003, 0.014, 0.62, 4200, 3600, 'bandpass', 8, 0.0005),
      fm(3100, 2.41, 2.6, 0.003, 0.024, 0.3, 0.0005),
      sweep('sine', 210, 130, 0.003, 0.018, 0.16, 0.001),
      sweep('sine', 96, 58, 0.004, 0.09, 0.08, 0.001),
    ],
  },
  breach_unlock: {
    // Vault-lock disengagement thud, relay clack, clinical confirmation double-pulse.
    duration: 3.6,
    reverb: 0.38,
    layers: [
      sweep('sine', 84, 30, 0.02, 0.85, 0.6, 0.003),
      noiseLayer(0.02, 0.45, 0.22, 420, 90, 'lowpass', 0.8, 0.002),
      fm(96, 3.31, 2.4, 0.03, 0.75, 0.12, 0.01),
      noiseLayer(0.05, 0.6, 0.13, 700, 2200, 'bandpass', 1.4, 0.01),
      fm(180, 3.31, 1.6, 0.05, 0.55, 0.09, 0.01),
      noiseLayer(0.17, 0.009, 0.33, 2700, 2300, 'bandpass', 8, 0.001),
      fm(1900, 2.76, 2, 0.171, 0.03, 0.09),
      noiseLayer(0.205, 0.009, 0.31, 3000, 2600, 'bandpass', 8, 0.001),
      fm(2120, 2.76, 2, 0.206, 0.03, 0.09),
      noiseLayer(0.238, 0.009, 0.29, 3300, 2900, 'bandpass', 8, 0.001),
      fm(2340, 2.76, 2, 0.239, 0.03, 0.08),
      sweep('triangle', 196, 193, 0.62, 0.055, 0.14, 0.004),
      sweep('sine', 588, 579, 0.62, 0.05, 0.09, 0.004),
      noiseLayer(0.621, 0.008, 0.12, 1500, 1350, 'bandpass', 6, 0.001),
      sweep('triangle', 196, 193, 0.7, 0.055, 0.13, 0.004),
      sweep('sine', 588, 579, 0.7, 0.05, 0.09, 0.004),
      noiseLayer(0.701, 0.008, 0.12, 1500, 1350, 'bandpass', 6, 0.001),
      sweep('sine', 55, 55, 0.64, 2.2, 0.3, 0.3),
      sweep('sine', 55, 55, 2.6, 0.9, 0.3, 0.1),
      sweep('sine', 110, 110, 0.64, 2.6, 0.12, 0.4),
      noiseLayer(0.7, 2.3, 0.03, 1200, 420, 'bandpass', 0.9, 0.3),
    ],
  },
  breach_shield_zoom: {
    // Low-pass magnetic turbine swell into a dark sub-bass impact.
    duration: 2.7,
    reverb: 0.45,
    layers: [
      noiseLayer(0, 1.75, 0.22, 120, 880, 'bandpass', 2.4, 0.7),
      sweep('sine', 47, 63, 0, 1.75, 0.24, 0.7),
      sweep('triangle', 94, 126, 0, 1.75, 0.06, 0.9),
      noiseLayer(0.15, 1.5, 0.05, 340, 1150, 'bandpass', 5, 0.6),
      sweep('sine', 128, 27, 1.6, 1.0, 0.66, 0.003),
      noiseLayer(1.6, 0.55, 0.2, 420, 90, 'lowpass', 0.8, 0.002),
      fm(320, 3.31, 2.6, 1.61, 0.6, 0.1, 0.004),
      noiseLayer(1.63, 0.9, 0.05, 2200, 260, 'bandpass', 1.2, 0.003),
    ],
  },
  breach_welcome: {
    // Biometric scan sweep into a resonant terminal lock-in; octave stack only.
    duration: 3.6,
    reverb: 0.3,
    layers: [
      noiseLayer(0.05, 1.55, 0.1, 430, 2750, 'bandpass', 5, 0.5),
      sweep('sine', 440, 660, 0.05, 1.55, 0.05, 0.6),
      sweep('sine', 447, 667, 0.05, 1.55, 0.05, 0.6),
      noiseLayer(0.3, 1.2, 0.02, 5200, 8400, 'bandpass', 2.2, 0.5),
      noiseLayer(1.62, 0.009, 0.12, 1600, 1450, 'bandpass', 8, 0.001),
      noiseLayer(1.7, 0.009, 0.1, 1840, 1680, 'bandpass', 8, 0.001),
      noiseLayer(1.78, 0.009, 0.09, 2080, 1900, 'bandpass', 8, 0.001),
      sweep('sine', 55, 55, 1.86, 1.7, 0.4, 0.05),
      sweep('sine', 110, 110, 1.86, 1.6, 0.14, 0.08),
      sweep('sine', 220, 220, 1.86, 1.5, 0.06, 0.12),
      fm(82, 1.5, 0.9, 1.87, 1.5, 0.06, 0.05),
      noiseLayer(1.87, 1.2, 0.02, 1400, 520, 'bandpass', 1.1, 0.1),
    ],
  },
  breach_glitch: {
    // Raw bit-crushed tear (band-passed static gates), arc crackle, sub drop.
    duration: 2.8,
    reverb: 0.18,
    layers: [
      noiseLayer(0.03, 0.15, 0.26, 700, 4200, 'bandpass', 1.6, 0.0015),
      sweep('sawtooth', 210, 150, 0.03, 0.12, 0.07, 0.001),
      noiseLayer(0.19, 0.06, 0.26, 1200, 6200, 'bandpass', 1.6, 0.0015),
      sweep('sawtooth', 200, 140, 0.19, 0.05, 0.06, 0.001),
      noiseLayer(0.3, 0.05, 0.24, 500, 3000, 'bandpass', 1.6, 0.0015),
      noiseLayer(0.42, 0.06, 0.24, 900, 5200, 'bandpass', 1.6, 0.0015),
      sweep('sawtooth', 190, 130, 0.42, 0.05, 0.06, 0.001),
      sweep('sine', 148, 26, 0.1, 1.15, 0.5, 0.003),
      noiseLayer(0.56, 0.004, 0.16, 3200, 4200, 'bandpass', 1.4, 0.0003),
      noiseLayer(0.63, 0.003, 0.12, 2600, 5400, 'bandpass', 1.4, 0.0003),
      noiseLayer(0.71, 0.005, 0.18, 3800, 5000, 'bandpass', 1.4, 0.0003),
      fm(3300, 2.41, 2.8, 0.71, 0.03, 0.07, 0.001),
      noiseLayer(0.84, 0.003, 0.13, 2900, 4600, 'bandpass', 1.4, 0.0003),
      noiseLayer(0.97, 0.004, 0.15, 2200, 6800, 'bandpass', 1.4, 0.0003),
      noiseLayer(1.12, 0.006, 0.17, 3400, 4800, 'bandpass', 1.4, 0.0003),
      fm(3600, 2.41, 2.8, 1.12, 0.03, 0.06, 0.001),
      noiseLayer(1.28, 0.003, 0.12, 2700, 5200, 'bandpass', 1.4, 0.0003),
      noiseLayer(1.41, 0.005, 0.16, 4100, 6200, 'bandpass', 1.4, 0.0003),
      noiseLayer(1.57, 0.004, 0.13, 2400, 4400, 'bandpass', 1.4, 0.0003),
      noiseLayer(0.9, 1.4, 0.14, 7200, 180, 'bandpass', 1.0, 0.02),
      sweep('sine', 90, 32, 2.3, 0.42, 0.3, 0.003),
      noiseLayer(2.31, 0.25, 0.08, 420, 90, 'lowpass', 0.8, 0.002),
    ],
  },
  breach_morph: {
    // Holographic snap-in whoosh, relay snaps, low-end settle thump.
    duration: 1.95,
    reverb: 0.22,
    layers: [
      noiseLayer(0.02, 0.19, 0.17, 520, 7200, 'bandpass', 3, 0.006),
      noiseLayer(0.2, 0.14, 0.13, 6800, 1100, 'bandpass', 2.6, 0.002),
      noiseLayer(0.065, 0.008, 0.12, 2900, 2600, 'bandpass', 8, 0.001),
      fm(2400, 2.41, 2.2, 0.065, 0.025, 0.1, 0.001),
      noiseLayer(0.145, 0.008, 0.12, 3300, 2950, 'bandpass', 8, 0.001),
      fm(2900, 2.41, 2.2, 0.145, 0.025, 0.1, 0.001),
      noiseLayer(0.225, 0.008, 0.12, 3700, 3300, 'bandpass', 8, 0.001),
      fm(3400, 2.41, 2.2, 0.225, 0.025, 0.09, 0.001),
      sweep('sine', 1500, 760, 0.06, 0.24, 0.04, 0.004),
      sweep('sine', 92, 36, 0.42, 0.5, 0.36, 0.003),
      noiseLayer(0.42, 0.3, 0.1, 420, 90, 'lowpass', 0.8, 0.002),
      fm(180, 3.31, 2, 0.43, 0.28, 0.05, 0.004),
      noiseLayer(0.98, 0.008, 0.06, 2100, 1900, 'bandpass', 7, 0.001),
      sweep('sine', 64, 48, 0.98, 0.22, 0.1, 0.003),
    ],
  },
  ui_hover: {
    duration: 0.1,
    reverb: 0.08,
    layers: [
      fm(2100, 1.41, 1.2, 0, 0.08, 0.32, 0.001),
      noiseLayer(0, 0.018, 0.14, 4200, 5200, 'bandpass', 5, 0.001),
    ],
  },
  ui_click: {
    duration: 0.16,
    reverb: 0.14,
    layers: [
      noiseLayer(0, 0.02, 0.7, 3000, 4200, 'bandpass', 7, 0.001),
      fm(920, 2.01, 2.6, 0, 0.1, 0.4, 0.001),
      sweep('sine', 220, 95, 0, 0.08, 0.35, 0.001),
    ],
  },
  ui_toggle: {
    duration: 0.26,
    reverb: 0.16,
    layers: [
      fm(760, 2.01, 2.4, 0, 0.12, 0.34, 0.001),
      fm(1140, 2.01, 2.4, 0.075, 0.12, 0.32, 0.001),
      sweep('sine', 300, 600, 0.03, 0.15, 0.1, 0.002),
    ],
  },
  chat_send: {
    duration: 0.6,
    reverb: 0.3,
    layers: [
      sweep('sine', 380, 1900, 0, 0.32, 0.3, 0.005),
      arp([760, 1140, 1520, 1900], 0.055, 0.06, 0.3, 0.13),
      noiseLayer(0, 0.35, 0.22, 900, 8000, 'bandpass', 1.8, 0.01),
    ],
  },
  tool_start: {
    duration: 0.7,
    reverb: 0.28,
    layers: [
      noiseLayer(0, 0.55, 0.26, 400, 6000, 'bandpass', 1.4, 0.05),
      fm(880, 2.01, 2.2, 0.02, 0.5, 0.22, 0.004),
      sweep('sine', 110, 220, 0, 0.5, 0.3, 0.01),
      arp([1320, 1760, 2200], 0.1, 0.18, 0.2, 0.08),
    ],
  },
  tool_success: {
    // Flat clinical telemetry confirmation: neutral 784 Hz double-pulse.
    duration: 1.0,
    reverb: 0.18,
    layers: [
      sweep('triangle', 784, 780, 0.02, 0.075, 0.17, 0.007),
      sweep('sine', 1568, 1560, 0.02, 0.042, 0.06, 0.005),
      sweep('triangle', 784, 780, 0.115, 0.075, 0.16, 0.007),
      sweep('sine', 1568, 1560, 0.115, 0.042, 0.06, 0.005),
      noiseLayer(0.021, 0.008, 0.14, 3800, 3400, 'bandpass', 7, 0.001),
      noiseLayer(0.116, 0.007, 0.1, 3200, 2900, 'bandpass', 7, 0.001),
      sweep('sine', 58, 44, 0.021, 0.45, 0.18, 0.003),
      sweep('sine', 110, 110, 0.03, 0.55, 0.06, 0.06),
      noiseLayer(0.025, 0.45, 0.02, 2600, 900, 'bandpass', 1.2, 0.01),
    ],
  },
  tool_error: {
    duration: 0.9,
    reverb: 0.22,
    layers: [
      sweep('sawtooth', 110, 108, 0, 0.7, 0.18, 0.002),
      sweep('square', 116.54, 114, 0, 0.7, 0.12, 0.002),
      noiseLayer(0, 0.05, 0.32, 150, 9000, 'highpass', 0.7, 0.001),
      sweep('sine', 120, 60, 0, 0.6, 0.36, 0.002),
      fm(440, 2.01, 3, 0.1, 0.35, 0.12, 0.002),
      fm(349.23, 2.01, 3, 0.22, 0.35, 0.1, 0.002),
    ],
  },
  answer_ready: {
    // Neutral descending two-note statement and clinical data ticks.
    duration: 1.7,
    reverb: 0.26,
    layers: [
      sweep('triangle', 262, 260, 0.05, 0.07, 0.16, 0.006),
      noiseLayer(0.051, 0.008, 0.1, 2100, 1900, 'bandpass', 7, 0.001),
      sweep('triangle', 196, 194, 0.17, 0.07, 0.15, 0.006),
      noiseLayer(0.171, 0.008, 0.1, 1400, 1250, 'bandpass', 7, 0.001),
      noiseLayer(0.34, 0.007, 0.1, 2200, 1980, 'bandpass', 9, 0.001),
      noiseLayer(0.46, 0.007, 0.09, 2900, 2600, 'bandpass', 9, 0.001),
      noiseLayer(0.58, 0.007, 0.08, 2200, 1980, 'bandpass', 9, 0.001),
      noiseLayer(0.72, 0.007, 0.07, 3600, 3200, 'bandpass', 9, 0.001),
      noiseLayer(0.88, 0.007, 0.06, 2700, 2400, 'bandpass', 9, 0.001),
      sweep('sine', 55, 55, 0.04, 1.4, 0.12, 0.12),
      sweep('sine', 55, 55, 1.36, 0.3, 0.12, 0.04),
      noiseLayer(0.05, 1.4, 0.022, 1600, 640, 'bandpass', 1.1, 0.15),
      sweep('triangle', 131, 130, 1.04, 0.5, 0.11, 0.02),
    ],
  },
  node_select: {
    duration: 0.45,
    reverb: 0.24,
    layers: [
      fm(1180, 2.76, 2.6, 0, 0.4, 0.3, 0.002),
      fm(2360, 1.41, 1.2, 0, 0.3, 0.08, 0.001),
      noiseLayer(0, 0.025, 0.28, 3600, 4600, 'bandpass', 6, 0.001),
      sweep('sine', 160, 90, 0, 0.15, 0.2, 0.001),
    ],
  },
  node_hover: {
    duration: 0.09,
    reverb: 0.06,
    layers: [
      fm(2600, 1.41, 1.0, 0, 0.06, 0.26, 0.001),
      noiseLayer(0, 0.015, 0.12, 5000, 6200, 'bandpass', 5, 0.001),
    ],
  },
  graph_expand: {
    duration: 0.9,
    reverb: 0.3,
    layers: [
      noiseLayer(0, 0.6, 0.28, 350, 9000, 'bandpass', 1.5, 0.02),
      sweep('sine', 190, 720, 0, 0.6, 0.16, 0.01),
      sweep('sine', 90, 45, 0.52, 0.35, 0.42, 0.002),
      noiseLayer(0.52, 0.03, 0.35, 200, 3000, 'lowpass', 1, 0.001),
      fm(1046.5, 3.01, 1.6, 0.45, 0.4, 0.1, 0.003),
    ],
  },
  graph_collapse: {
    duration: 0.9,
    reverb: 0.3,
    layers: [
      noiseLayer(0, 0.6, 0.28, 8000, 300, 'bandpass', 1.5, 0.02),
      sweep('sine', 620, 140, 0, 0.55, 0.16, 0.01),
      sweep('sine', 100, 40, 0.4, 0.4, 0.42, 0.002),
      noiseLayer(0.4, 0.04, 0.35, 160, 2500, 'lowpass', 1, 0.001),
    ],
  },
  modal_open: {
    duration: 0.8,
    reverb: 0.34,
    layers: [
      noiseLayer(0, 0.45, 0.26, 500, 8500, 'bandpass', 1.5, 0.02),
      fm(660, 3.01, 1.8, 0.05, 0.5, 0.15, 0.003),
      fm(990, 1.41, 1.2, 0.16, 0.45, 0.1, 0.002),
      noiseLayer(0.02, 0.02, 0.28, 3000, 4000, 'bandpass', 6, 0.001),
      sweep('sine', 140, 55, 0, 0.4, 0.25, 0.002),
    ],
  },
  modal_close: {
    duration: 0.6,
    reverb: 0.3,
    layers: [
      noiseLayer(0, 0.4, 0.24, 7000, 400, 'bandpass', 1.5, 0.02),
      fm(880, 2.76, 1.6, 0, 0.35, 0.13, 0.002),
      noiseLayer(0.02, 0.02, 0.28, 2800, 3800, 'bandpass', 6, 0.001),
      sweep('sine', 160, 60, 0, 0.3, 0.22, 0.002),
    ],
  },
};

function buildFallbackVoice(
  id: SoundEffect,
  rate: number,
  level: number
): ActiveVoice | null {
  if (!audioContext || !masterGain) return null;
  const context = audioContext;
  const spec = FALLBACKS[id];
  const now = context.currentTime;
  const timeScale = 1 / rate;
  const voiceGain = context.createGain();
  voiceGain.gain.value = 1;
  voiceGain.connect(masterGain);
  const extras: AudioNode[] = [];
  const reverb = ensureReverb(context);
  if (reverb) {
    const send = context.createGain();
    send.gain.value = spec.reverb;
    voiceGain.connect(send);
    send.connect(reverb);
    extras.push(send);
  }
  const sources: AudioScheduledSourceNode[] = [];

  const layerGain = (layerLevel: number, at: number, dur: number, attack: number): GainNode => {
    const start = now + at;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(
      Math.max(0.0001, layerLevel * level),
      start + Math.min(attack * timeScale, dur * 0.5)
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    gain.connect(voiceGain);
    return gain;
  };

  spec.layers.forEach((layer) => {
    const at = layer.at * timeScale;
    const dur = Math.max(0.02, layer.dur * timeScale);
    if (layer.kind === 'sweep') {
      const osc = context.createOscillator();
      osc.type = layer.wave;
      const start = now + at;
      const endFreq = Math.max(20, layer.endFreq * rate);
      osc.frequency.setValueAtTime(Math.max(20, layer.freq * rate), start);
      osc.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
      const gain = layerGain(layer.level, at, dur, layer.attack);
      osc.connect(gain);
      osc.start(start);
      osc.stop(start + dur + 0.02);
      sources.push(osc);
    } else if (layer.kind === 'fm') {
      const start = now + at;
      const carrier = context.createOscillator();
      carrier.type = 'sine';
      carrier.frequency.value = Math.max(20, layer.freq * rate);
      const modulator = context.createOscillator();
      modulator.type = 'sine';
      modulator.frequency.value = Math.max(20, layer.freq * layer.ratio * rate);
      const modDepth = context.createGain();
      modDepth.gain.value = Math.max(0.01, layer.freq * layer.index * rate);
      modulator.connect(modDepth);
      modDepth.connect(carrier.frequency);
      const gain = layerGain(layer.level, at, dur, layer.attack);
      carrier.connect(gain);
      carrier.start(start);
      modulator.start(start);
      carrier.stop(start + dur + 0.02);
      modulator.stop(start + dur + 0.02);
      sources.push(carrier, modulator);
    } else if (layer.kind === 'noise') {
      const start = now + at;
      const source = context.createBufferSource();
      source.buffer = ensureNoiseBuffer(context);
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = layer.filter;
      filter.Q.value = layer.q;
      filter.frequency.setValueAtTime(clamp(layer.from, 30, 16000), start);
      filter.frequency.exponentialRampToValueAtTime(
        clamp(layer.to, 30, 16000),
        start + dur
      );
      const gain = layerGain(layer.level, at, dur, layer.attack);
      source.connect(filter);
      filter.connect(gain);
      source.start(start);
      source.stop(start + dur + 0.02);
      sources.push(source);
    } else {
      layer.notes.forEach((note, index) => {
        const noteAt = at + index * layer.step * timeScale;
        const noteDur = Math.max(0.05, layer.dur * timeScale);
        const start = now + noteAt;
        const carrier = context.createOscillator();
        carrier.type = layer.wave;
        carrier.frequency.value = Math.max(20, note * rate);
        const gain = layerGain(layer.level, noteAt, noteDur, 0.003);
        if (layer.ratio > 1) {
          const mod = context.createOscillator();
          mod.type = 'sine';
          mod.frequency.value = Math.max(20, note * layer.ratio * rate);
          const depth = context.createGain();
          depth.gain.value = Math.max(0.01, note * layer.index * rate);
          mod.connect(depth);
          depth.connect(carrier.frequency);
          mod.start(start);
          mod.stop(start + noteDur + 0.02);
          sources.push(mod);
        }
        carrier.connect(gain);
        carrier.start(start);
        carrier.stop(start + noteDur + 0.02);
        sources.push(carrier);
      });
    }
  });

  if (sources.length === 0) {
    extras.forEach((node) => node.disconnect());
    voiceGain.disconnect();
    return null;
  }
  return { gain: voiceGain, sources, extras, stopped: false };
}

function buildAmbientLoopFallback(level: number): ActiveVoice | null {
  if (!audioContext || !masterGain) return null;
  const context = audioContext;
  const now = context.currentTime;
  const voiceGain = context.createGain();
  voiceGain.gain.setValueAtTime(0.0001, now);
  voiceGain.gain.linearRampToValueAtTime(1, now + 0.45);
  voiceGain.connect(masterGain);
  const extras: AudioNode[] = [];
  const reverb = ensureReverb(context);
  if (reverb) {
    const send = context.createGain();
    send.gain.value = 0.5;
    voiceGain.connect(send);
    send.connect(reverb);
    extras.push(send);
  }
  const sources: AudioScheduledSourceNode[] = [];
  const drone = (
    frequency: number,
    wave: OscillatorType,
    gainValue: number,
    detune = 0
  ) => {
    const osc = context.createOscillator();
    osc.type = wave;
    osc.frequency.value = frequency;
    osc.detune.value = detune;
    const gain = context.createGain();
    gain.gain.value = gainValue * level;
    osc.connect(gain);
    gain.connect(voiceGain);
    osc.start(now);
    sources.push(osc);
  };
  drone(55, 'sine', 0.3);
  drone(55.15, 'sine', 0.16, 5);
  drone(110, 'sine', 0.09, -7);
  const air = context.createBufferSource();
  air.buffer = ensureNoiseBuffer(context);
  air.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 520;
  filter.Q.value = 0.9;
  const airGain = context.createGain();
  airGain.gain.value = 0.09 * level;
  air.connect(filter);
  filter.connect(airGain);
  airGain.connect(voiceGain);
  air.start(now);
  sources.push(air);
  const lfo = context.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoDepth = context.createGain();
  lfoDepth.gain.value = 260;
  lfo.connect(lfoDepth);
  lfoDepth.connect(filter.frequency);
  lfo.start(now);
  sources.push(lfo);
  return { gain: voiceGain, sources, extras, stopped: false };
}

function playEffect(id: SoundEffect, opts: PlayOptions = {}): void {
  if (typeof window === 'undefined') return;
  if (muted) return;
  initAudio();
  if (!audioContext || !masterGain) return;
  if (audioContext.state !== 'running') {
    void unlockAudio();
    return;
  }
  if (id === 'ui_hover' || id === 'node_hover') {
    const last = lastPlayedAt.get(id) ?? 0;
    const current = Date.now();
    if (current - last < HOVER_DEBOUNCE_MS) return;
    lastPlayedAt.set(id, current);
  }
  const rate = clamp(opts.rate ?? 1, 0.25, 4);
  const level = clamp(opts.volume ?? 1, 0, 1);
  const loop = opts.loop ?? false;
  const buffer = bufferCache.get(id);
  if (buffer) {
    startBufferVoice(id, buffer, rate, level, loop);
    return;
  }
  const fallback =
    id === 'breach_ambient' && loop
      ? buildAmbientLoopFallback(level)
      : buildFallbackVoice(id, rate, level);
  if (fallback) {
    registerVoice(id, fallback);
    attachLifetime(id, fallback);
  }
  // Warm the static cue so later plays use the recorded version.
  void loadBuffer(id);
}

function stopEffect(id: SoundEffect): void {
  const voices = activeVoices.get(id);
  if (!voices) return;
  Array.from(voices).forEach((voice) => fadeVoice(voice));
}

export const soundEngine: {
  init(): void;
  unlock(): Promise<boolean>;
  isUnlocked(): boolean;
  isMuted(): boolean;
  setMuted(muted: boolean): void;
  toggleMute(): boolean;
  getVolume(): number;
  setVolume(volume: number): void;
  play(id: SoundEffect, opts?: PlayOptions): void;
  stop(id: SoundEffect): void;
  stopAll(): void;
  subscribe(listener: () => void): () => void;
} = {
  init(): void {
    initAudio();
  },

  unlock(): Promise<boolean> {
    return unlockAudio();
  },

  isUnlocked(): boolean {
    if (typeof window === 'undefined') return false;
    return audioContext?.state === 'running';
  },

  isMuted(): boolean {
    return muted;
  },

  setMuted(nextMuted: boolean): void {
    muted = Boolean(nextMuted);
    persistPrefs();
    applyMasterLevel(false);
    notify();
  },

  toggleMute(): boolean {
    muted = !muted;
    persistPrefs();
    applyMasterLevel(false);
    notify();
    return muted;
  },

  getVolume(): number {
    return volume;
  },

  setVolume(nextVolume: number): void {
    const parsed = Number.isFinite(nextVolume) ? nextVolume : DEFAULT_VOLUME;
    volume = clamp(parsed, 0, 1);
    persistPrefs();
    applyMasterLevel(false);
    notify();
  },

  play(id: SoundEffect, opts?: PlayOptions): void {
    playEffect(id, opts);
  },

  stop(id: SoundEffect): void {
    if (typeof window === 'undefined') return;
    stopEffect(id);
  },

  stopAll(): void {
    if (typeof window === 'undefined') return;
    Array.from(activeVoices.keys()).forEach((id) => stopEffect(id));
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
