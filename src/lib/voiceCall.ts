import { Language } from "../types";

export interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

export interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

export interface BrowserSpeechRecognitionResultList {
  length: number;
  [index: number]: BrowserSpeechRecognitionResult;
}

export interface BrowserSpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: BrowserSpeechRecognitionResultList;
}

export interface BrowserSpeechRecognitionErrorEvent extends Event {
  error: string;
  message?: string;
}

export interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: ((this: BrowserSpeechRecognition, ev: Event) => unknown) | null;
  onend: ((this: BrowserSpeechRecognition, ev: Event) => unknown) | null;
  onerror:
    | ((this: BrowserSpeechRecognition, ev: BrowserSpeechRecognitionErrorEvent) => unknown)
    | null;
  onresult:
    | ((this: BrowserSpeechRecognition, ev: BrowserSpeechRecognitionEvent) => unknown)
    | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

export type VoiceOrbMood = "idle" | "listening" | "thinking" | "speaking";

export const DEFAULT_GEMINI_VOICE = "Puck";
export const FIXED_MULTILINGUAL_VOICE = DEFAULT_GEMINI_VOICE;
export const VOICE_PITCH = 1.0;
export const VOICE_RATE = 0.85;
export const ROBOT_VOICE_PITCH = 1.0;
export const ROBOT_VOICE_RATE = 0.85;

export const VOICE_STORAGE_KEY = "vexsa_tts_voice_v9";
export const VOICE_CHANGED_EVENT = "vexsa-tts-voice-changed";
export const SPEECH_LANG_STORAGE_KEY = "vexsa_speech_language_v1";
export const VOICE_LANG_CHANGED_EVENT = "vexsa-speech-lang-changed";
const LEGACY_SAVED_VOICE_KEY = "vexsa_selected_voice_uri_v1";

export interface GeminiVoiceOption {
  id: string;
  label: string;
}

export const GEMINI_VOICE_OPTIONS: GeminiVoiceOption[] = [
  { id: "Puck", label: "Puck (Default)" },
  { id: "Kore", label: "Kore" },
  { id: "Aoede", label: "Aoede" },
  { id: "Leda", label: "Leda" },
  { id: "Zephyr", label: "Zephyr" },
  { id: "Callirrhoe", label: "Callirrhoe" },
];

export type SpeechLanguagePref = "auto" | "ar-EG" | "en-US" | "fr-FR";
const ALLOWED_SPEECH_LANG_PREFS = new Set<SpeechLanguagePref>([
  "auto",
  "ar-EG",
  "en-US",
  "fr-FR",
]);

export interface WorldSpeechLanguage {
  code: string;
  label: string;
  promptName: string;
}

export const WORLD_SPEECH_LANGUAGES: WorldSpeechLanguage[] = [
  { code: "auto", label: "Auto", promptName: "auto" },
  { code: "ar-EG", label: "العربية (Arabic)", promptName: "Arabic" },
  { code: "en-US", label: "English", promptName: "English" },
  { code: "fr-FR", label: "Français (French)", promptName: "French" },
  { code: "es-ES", label: "Español (Spanish)", promptName: "Spanish" },
  { code: "tr-TR", label: "Türkçe (Turkish)", promptName: "Turkish" },
  { code: "de-DE", label: "Deutsch (German)", promptName: "German" },
  { code: "it-IT", label: "Italiano (Italian)", promptName: "Italian" },
  { code: "pt-BR", label: "Português (Portuguese)", promptName: "Portuguese" },
  { code: "ru-RU", label: "Русский (Russian)", promptName: "Russian" },
  { code: "hi-IN", label: "हिन्दी (Hindi)", promptName: "Hindi" },
  { code: "ur-PK", label: "اردو (Urdu)", promptName: "Urdu" },
  { code: "id-ID", label: "Bahasa Indonesia", promptName: "Indonesian" },
  { code: "ja-JP", label: "日本語 (Japanese)", promptName: "Japanese" },
  { code: "ko-KR", label: "한국어 (Korean)", promptName: "Korean" },
  { code: "zh-CN", label: "中文 (Chinese)", promptName: "Chinese" },
  { code: "nl-NL", label: "Nederlands (Dutch)", promptName: "Dutch" },
  { code: "pl-PL", label: "Polski (Polish)", promptName: "Polish" },
  { code: "sv-SE", label: "Svenska (Swedish)", promptName: "Swedish" },
  { code: "el-GR", label: "Ελληνικά (Greek)", promptName: "Greek" },
];

// Minimal silent WAV for unlocking mobile HTMLAudioElement on user gesture
const SILENT_UNLOCK_WAV =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

export const MAX_TTS_CHARS = 3000;
const TTS_TIMEOUT_MS = 20000;
const MAX_CLIENT_CLIP_CACHE = 6;
const ACCEPTED_FEMALE_GEMINI_VOICES = new Set([
  "puck",
  "leda",
  "aoede",
  "zephyr",
  "callirrhoe",
  "kore",
  "ar-sa-zariyahneural",
  "en-us-arianeural",
]);

let sharedAudioCtx: AudioContext | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
const activeStreamSources = new Set<AudioBufferSourceNode>();
let activeCloudAudio: HTMLAudioElement | null = null;
let userHasInteracted = false;
let htmlAudioUnlocked = false;
let isUnlockingHtmlAudio = false;
let globalUnlockInstalled = false;
let voiceWarmupStarted = false;
let pendingBlockedResume: (() => void) | null = null;
let activeBlobUrl: string | null = null;
export interface AvatarViseme {
  open: number;
  spread: number;
  round: number;
  emphasis: number;
}

const ZERO_VISEME: AvatarViseme = { open: 0, spread: 0, round: 0, emphasis: 0 };

interface CachedSpeechClip {
  buffer: ArrayBuffer;
  mimeType: string;
  envelope: number[];
  visemes: AvatarViseme[];
  durationMs?: number;
  voiceLabel?: string;
}
const cachedSpeechClips = new Map<string, CachedSpeechClip>();

export function formatVoiceDisplayLabel(
  rawVoice?: string | null,
  provider?: string | null
): string {
  const v = (rawVoice || "").trim();
  const p = (provider || "").trim().toLowerCase();
  const lower = v.toLowerCase();
  if (lower === "ar-sa-zariyahneural" || lower.includes("zariyah")) return "Zariyah";
  if (lower === "en-us-arianeural" || lower.includes("aria")) return "Aria";
  if (lower === "puck") return "Puck";
  if (lower === "kore") return "Kore";
  if (lower === "leda") return "Leda";
  if (lower === "aoede") return "Aoede";
  if (lower === "zephyr") return "Zephyr";
  if (lower === "callirrhoe") return "Callirrhoe";
  if (p.includes("google") || p.includes("android") || lower.includes("google")) {
    return "Google TTS";
  }
  return v || "Google TTS";
}
let activeAbortController: AbortController | null = null;
let activeLipSyncRaf: number | null = null;
let robotSpeechTimers: number[] = [];
let speakGeneration = 0;
let currentMouthLevel = 0;
let currentAvatarViseme: AvatarViseme = ZERO_VISEME;
const mouthLevelListeners = new Set<(level: number) => void>();
const visemeListeners = new Set<(viseme: AvatarViseme) => void>();

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (sharedAudioCtx && sharedAudioCtx.state !== "closed") {
    return sharedAudioCtx;
  }
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctor = win.AudioContext || win.webkitAudioContext;
  if (!Ctor) return null;
  try {
    sharedAudioCtx = new Ctor();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function resetDeadAudioContext(): void {
  const dead = sharedAudioCtx;
  sharedAudioCtx = null;
  if (dead && dead.state !== "closed") {
    try {
      void dead.close().catch(() => {});
    } catch {
      // Ignore close errors
    }
  }
}

function clampUnit(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

const SPEECH_ENVELOPE_FPS = 48;

function computeAcousticViseme(open: number, rms: number, diffRms: number, zcr: number): AvatarViseme {
  if (open <= 0.012 || rms <= 0.012) {
    return ZERO_VISEME;
  }
  const hfRatio = diffRms / Math.max(0.006, rms);
  const bright = clampUnit((hfRatio - 0.24) * 1.25 + zcr * 0.45);
  return {
    open: clampUnit(open),
    spread: clampUnit(open * (0.18 + 0.52 * bright)),
    round: clampUnit(open * (1 - bright) * 0.62),
    emphasis: clampUnit((open - 0.32) * 1.15),
  };
}

function shapeAcousticOpenLevel(rms: number, normBase: number): number {
  // Real speech noise gate: ignore low breath/room floor so closed lips stay shut cleanly
  if (rms < 0.013) return 0;
  const normalized = Math.min(1, rms / Math.max(normBase, 0.08));
  if (normalized < 0.14) return 0;
  const gated = (normalized - 0.14) / 0.86;
  // Natural conversational Egyptian Arabic curve (avoids wide cartoonish opening)
  return clampUnit(Math.pow(gated, 1.16) * 0.86);
}

function sampleVisemeFrame(
  envelope: number[],
  visemes: AvatarViseme[],
  timeSec: number,
  fps = SPEECH_ENVELOPE_FPS
): { level: number; viseme: AvatarViseme } {
  if (timeSec < 0 || envelope.length === 0) {
    return { level: 0, viseme: ZERO_VISEME };
  }
  const exact = timeSec * fps;
  if (exact >= envelope.length - 0.25) {
    return { level: 0, viseme: ZERO_VISEME };
  }
  const i0 = Math.min(envelope.length - 1, Math.max(0, Math.floor(exact)));
  const i1 = Math.min(envelope.length - 1, i0 + 1);
  const frac = exact - i0;

  const l0 = envelope[i0] ?? 0;
  const l1 = envelope[i1] ?? 0;
  const level = l0 + (l1 - l0) * frac;
  if (level <= 0.012) {
    return { level: 0, viseme: ZERO_VISEME };
  }

  const v0 = visemes[i0] ?? ZERO_VISEME;
  const v1 = visemes[i1] ?? ZERO_VISEME;
  return {
    level,
    viseme: {
      open: v0.open + (v1.open - v0.open) * frac,
      spread: v0.spread + (v1.spread - v0.spread) * frac,
      round: v0.round + (v1.round - v0.round) * frac,
      emphasis: v0.emphasis + (v1.emphasis - v0.emphasis) * frac,
    },
  };
}

function emitMouthLevel(level: number, viseme?: AvatarViseme): void {
  const clamped = level <= 0.012 ? 0 : Math.min(1, level);
  currentMouthLevel = clamped;
  const resolvedViseme: AvatarViseme =
    clamped === 0
      ? ZERO_VISEME
      : viseme && viseme.open > 0.012
        ? viseme
        : {
            open: clamped,
            spread: clampUnit(clamped * 0.42),
            round: clampUnit(clamped * 0.22),
            emphasis: clampUnit((clamped - 0.32) * 1.1),
          };
  currentAvatarViseme = resolvedViseme;
  for (const listener of mouthLevelListeners) {
    listener(clamped);
  }
  for (const listener of visemeListeners) {
    listener(resolvedViseme);
  }
}

export function subscribeRobotMouthLevel(listener: (level: number) => void): () => void {
  mouthLevelListeners.add(listener);
  listener(currentMouthLevel);
  return () => {
    mouthLevelListeners.delete(listener);
  };
}

export function subscribeAvatarViseme(listener: (viseme: AvatarViseme) => void): () => void {
  visemeListeners.add(listener);
  listener(currentAvatarViseme);
  return () => {
    visemeListeners.delete(listener);
  };
}

export function getSubtitleWords(text: string): string[] {
  return stripMarkdownForSpeech(text).split(/\s+/).filter(Boolean);
}

function buildWordEndFractions(words: string[], envelope: number[]): number[] {
  if (words.length === 0) return [];
  if (words.length === 1) return [1];

  const weights = words.map((word) => {
    const coreLen = word.replace(/[^\p{L}\p{N}]/gu, "").length;
    let weight = Math.max(1.6, coreLen * 1.0);
    if (/[.!?؟…]+$/.test(word)) {
      weight += 6.0;
    } else if (/[,،;؛:]+$/.test(word)) {
      weight += 3.2;
    }
    return weight;
  });

  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || 1;
  const targetFracs: number[] = [];
  let running = 0;
  for (const w of weights) {
    running += w;
    targetFracs.push(running / totalWeight);
  }

  if (envelope.length < 4) {
    return targetFracs;
  }

  // Project word durations onto the non-silent WAV energy curve so pauses & leading silence stay synced
  const cumEnergy = new Float64Array(envelope.length);
  let energySum = 0;
  for (let i = 0; i < envelope.length; i++) {
    const v = envelope[i];
    energySum += v > 0.06 ? 0.35 + v : 0.04;
    cumEnergy[i] = energySum;
  }
  if (energySum <= 0) {
    return targetFracs;
  }

  const totalFrames = envelope.length;
  return targetFracs.map((frac, idx) => {
    if (idx === targetFracs.length - 1) return 1;
    const target = frac * energySum;
    let lo = 0;
    let hi = totalFrames - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumEnergy[mid] < target) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    return (lo + 1) / totalFrames;
  });
}

function clearLipSyncLoop(): void {
  if (typeof window !== "undefined" && activeLipSyncRaf !== null) {
    window.cancelAnimationFrame(activeLipSyncRaf);
  }
  activeLipSyncRaf = null;
  emitMouthLevel(0);
}

function clearRobotSpeechTimers(): void {
  clearLipSyncLoop();
  if (typeof window === "undefined") {
    robotSpeechTimers = [];
    return;
  }
  for (const id of robotSpeechTimers) {
    window.clearTimeout(id);
    window.clearInterval(id);
  }
  robotSpeechTimers = [];
}

function extractWavAcousticAnalysis(
  buffer: ArrayBuffer,
  fps = SPEECH_ENVELOPE_FPS
): { envelope: number[]; visemes: AvatarViseme[] } {
  if (buffer.byteLength < 44) return { envelope: [], visemes: [] };
  const view = new DataView(buffer);
  const riff =
    String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  const wave =
    String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
  if (riff !== "RIFF" || wave !== "WAVE") return { envelope: [], visemes: [] };

  let sampleRate = 24000;
  let numChannels = 1;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;
  let offset = 12;

  while (offset + 8 <= buffer.byteLength) {
    const chunkId = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3)
    );
    const chunkSize = view.getUint32(offset + 4, true);
    if (chunkId === "fmt " && offset + 24 <= buffer.byteLength) {
      numChannels = Math.max(1, view.getUint16(offset + 10, true));
      sampleRate = Math.max(8000, view.getUint32(offset + 12, true));
      bitsPerSample = view.getUint16(offset + 22, true);
    } else if (chunkId === "data") {
      dataOffset = offset + 8;
      dataSize = Math.min(chunkSize, buffer.byteLength - dataOffset);
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  if (dataOffset < 0 || dataSize <= 0 || bitsPerSample !== 16) {
    return { envelope: [], visemes: [] };
  }

  const bytesPerFrame = numChannels * 2;
  const totalSamples = Math.floor(dataSize / bytesPerFrame);
  const samplesPerBucket = Math.max(1, Math.floor(sampleRate / fps));
  const bucketCount = Math.ceil(totalSamples / samplesPerBucket);
  const rawLevels: number[] = new Array(bucketCount);
  const rawDiffRms: number[] = new Array(bucketCount);
  const rawZcr: number[] = new Array(bucketCount);
  let peak = 0.001;

  for (let b = 0; b < bucketCount; b++) {
    const startSample = b * samplesPerBucket;
    const endSample = Math.min(totalSamples, startSample + samplesPerBucket);
    let sumSq = 0;
    let diffSq = 0;
    let signFlips = 0;
    let prev = 0;
    let count = 0;
    const step = Math.max(1, Math.floor((endSample - startSample) / 64));
    for (let s = startSample; s < endSample; s += step) {
      const bytePos = dataOffset + s * bytesPerFrame;
      if (bytePos + 1 >= buffer.byteLength) break;
      const sample = view.getInt16(bytePos, true) / 32768;
      sumSq += sample * sample;
      if (count > 0) {
        const d = sample - prev;
        diffSq += d * d;
        if ((sample >= 0) !== (prev >= 0)) signFlips += 1;
      }
      prev = sample;
      count += 1;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    rawLevels[b] = rms;
    rawDiffRms[b] = count > 1 ? Math.sqrt(diffSq / (count - 1)) : 0;
    rawZcr[b] = count > 1 ? signFlips / (count - 1) : 0;
    if (rms > peak) peak = rms;
  }

  const normBase = Math.max(peak * 0.88, 0.09);
  const rawOpen: number[] = new Array(bucketCount);
  for (let i = 0; i < bucketCount; i++) {
    rawOpen[i] = shapeAcousticOpenLevel(rawLevels[i], normBase);
  }

  const envelope: number[] = new Array(bucketCount);
  const visemes: AvatarViseme[] = new Array(bucketCount);
  for (let i = 0; i < bucketCount; i++) {
    // Keep silent frames crisp at 0 while gently smoothing active syllables
    const cur = rawOpen[i];
    const open =
      cur === 0
        ? 0
        : (rawOpen[Math.max(0, i - 1)] * 0.2 +
            cur * 0.6 +
            rawOpen[Math.min(bucketCount - 1, i + 1)] * 0.2);
    envelope[i] = open;
    visemes[i] = computeAcousticViseme(open, rawLevels[i], rawDiffRms[i], rawZcr[i]);
  }
  return { envelope, visemes };
}

function extractAudioBufferAcousticAnalysis(
  audioBuffer: AudioBuffer,
  fps = SPEECH_ENVELOPE_FPS
): { envelope: number[]; visemes: AvatarViseme[] } {
  if (!audioBuffer || audioBuffer.length === 0 || audioBuffer.numberOfChannels === 0) {
    return { envelope: [], visemes: [] };
  }
  const channel = audioBuffer.getChannelData(0);
  const sampleRate = Math.max(8000, audioBuffer.sampleRate || 24000);
  const samplesPerBucket = Math.max(1, Math.floor(sampleRate / fps));
  const bucketCount = Math.ceil(channel.length / samplesPerBucket);
  const rawLevels: number[] = new Array(bucketCount);
  const rawDiffRms: number[] = new Array(bucketCount);
  const rawZcr: number[] = new Array(bucketCount);
  let peak = 0.001;

  for (let b = 0; b < bucketCount; b++) {
    const startSample = b * samplesPerBucket;
    const endSample = Math.min(channel.length, startSample + samplesPerBucket);
    const step = Math.max(1, Math.floor((endSample - startSample) / 64));
    let sumSq = 0;
    let diffSq = 0;
    let signFlips = 0;
    let prev = 0;
    let count = 0;
    for (let s = startSample; s < endSample; s += step) {
      const sample = channel[s];
      sumSq += sample * sample;
      if (count > 0) {
        const d = sample - prev;
        diffSq += d * d;
        if ((sample >= 0) !== (prev >= 0)) signFlips += 1;
      }
      prev = sample;
      count += 1;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    rawLevels[b] = rms;
    rawDiffRms[b] = count > 1 ? Math.sqrt(diffSq / (count - 1)) : 0;
    rawZcr[b] = count > 1 ? signFlips / (count - 1) : 0;
    if (rms > peak) peak = rms;
  }

  const normBase = Math.max(peak * 0.88, 0.09);
  const rawOpen: number[] = new Array(bucketCount);
  for (let i = 0; i < bucketCount; i++) {
    rawOpen[i] = shapeAcousticOpenLevel(rawLevels[i], normBase);
  }

  const envelope: number[] = new Array(bucketCount);
  const visemes: AvatarViseme[] = new Array(bucketCount);
  for (let i = 0; i < bucketCount; i++) {
    const cur = rawOpen[i];
    const open =
      cur === 0
        ? 0
        : (rawOpen[Math.max(0, i - 1)] * 0.2 +
            cur * 0.6 +
            rawOpen[Math.min(bucketCount - 1, i + 1)] * 0.2);
    envelope[i] = open;
    visemes[i] = computeAcousticViseme(open, rawLevels[i], rawDiffRms[i], rawZcr[i]);
  }
  return { envelope, visemes };
}

function decodeAudioDataSafe(ctx: AudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const onOk = (decoded: AudioBuffer) => {
      if (settled) return;
      settled = true;
      resolve(decoded);
    };
    const onErr = (err: unknown) => {
      if (settled) return;
      settled = true;
      reject(err);
    };
    try {
      const maybePromise = ctx.decodeAudioData(data, onOk, onErr);
      if (maybePromise && typeof maybePromise.then === "function") {
        maybePromise.then(onOk, onErr);
      }
    } catch (err) {
      onErr(err);
    }
  });
}

if (typeof window !== "undefined") {
  try {
    localStorage.removeItem(LEGACY_SAVED_VOICE_KEY);
    localStorage.removeItem("vexsa_tts_voice_v1");
    localStorage.removeItem("vexsa_tts_voice_v2");
    localStorage.removeItem("vexsa_tts_voice_v3");
    localStorage.removeItem("vexsa_tts_voice_v4");
    localStorage.removeItem("vexsa_tts_voice_v5");
    localStorage.removeItem("vexsa_tts_voice_v6");
    localStorage.removeItem("vexsa_tts_voice_v7");
    localStorage.removeItem("vexsa_tts_voice_v8");
    cachedSpeechClips.clear();
  } catch {
    // Ignore storage errors
  }
}

export function clearAllCachedSpeechAudio(): void {
  cachedSpeechClips.clear();
}

const CANONICAL_GEMINI_VOICE_MAP = new Map<string, string>(
  GEMINI_VOICE_OPTIONS.map((v) => [v.id.toLowerCase(), v.id])
);

export function normalizeGeminiVoice(raw?: string | null): string {
  const clean = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (clean && CANONICAL_GEMINI_VOICE_MAP.has(clean)) {
    return CANONICAL_GEMINI_VOICE_MAP.get(clean) ?? DEFAULT_GEMINI_VOICE;
  }
  return DEFAULT_GEMINI_VOICE;
}

export function loadVoicePreference(): string {
  if (typeof window === "undefined") return DEFAULT_GEMINI_VOICE;
  try {
    return normalizeGeminiVoice(localStorage.getItem(VOICE_STORAGE_KEY));
  } catch {
    return DEFAULT_GEMINI_VOICE;
  }
}

export function saveVoicePreference(voice: string): void {
  if (typeof window === "undefined") return;
  const normalized = normalizeGeminiVoice(voice);
  try {
    localStorage.setItem(VOICE_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event(VOICE_CHANGED_EVENT));
}

export function detectDeviceSpeechLocale(): "ar-EG" | "en-US" | "fr-FR" {
  if (typeof navigator === "undefined") return "en-US";
  const fromLanguages =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages.find((l) => Boolean(l && l.trim()))
      : undefined;
  let locale = (fromLanguages || navigator.language || "").trim().toLowerCase();
  if (!locale) {
    try {
      locale = (Intl.DateTimeFormat().resolvedOptions().locale || "").trim().toLowerCase();
    } catch {
      locale = "";
    }
  }
  if (locale.startsWith("ar")) return "ar-EG";
  if (locale.startsWith("fr")) return "fr-FR";
  return "en-US";
}

export function loadSpeechLanguagePreference(): SpeechLanguagePref {
  if (typeof window === "undefined") return "auto";
  try {
    const saved = (localStorage.getItem(SPEECH_LANG_STORAGE_KEY) || "").trim();
    if (ALLOWED_SPEECH_LANG_PREFS.has(saved as SpeechLanguagePref)) {
      return saved as SpeechLanguagePref;
    }
  } catch {
    // Ignore storage errors
  }
  return "auto";
}

export function saveSpeechLanguagePreference(code: string): void {
  if (typeof window === "undefined") return;
  const normalized: SpeechLanguagePref = ALLOWED_SPEECH_LANG_PREFS.has(
    code as SpeechLanguagePref
  )
    ? (code as SpeechLanguagePref)
    : "auto";
  try {
    localStorage.setItem(SPEECH_LANG_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event(VOICE_LANG_CHANGED_EVENT));
}

export function getVoiceLanguagePromptLabel(): string {
  const code = loadSpeechLanguagePreference();
  if (code === "auto") return "auto";
  const found = WORLD_SPEECH_LANGUAGES.find((item) => item.code === code);
  return found?.promptName || "auto";
}

export function resolveSpeechRecognitionLocale(uiLang: Language): string {
  const pref = loadSpeechLanguagePreference();
  if (pref !== "auto") {
    return pref;
  }
  if (uiLang === "ar") return "ar-EG";
  if (uiLang === "fr") return "fr-FR";
  return detectDeviceSpeechLocale();
}

export function getSpeechRecognitionConstructor(): BrowserSpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: BrowserSpeechRecognitionConstructor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/\[\/?(?:BUY|TEMU_CARD|ALI_CARD|NOON_CARD)\]/gi, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[#*_~>]+/g, " ")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, " ")
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

export function truncateTextForTts(rawText: string, maxChars = MAX_TTS_CHARS): string {
  const normalized = stripMarkdownForSpeech(rawText);
  if (!normalized) return "";
  if (normalized.length <= maxChars) return normalized;
  const slice = normalized.slice(0, maxChars);
  const lastStop = Math.max(
    slice.lastIndexOf("."),
    slice.lastIndexOf("!"),
    slice.lastIndexOf("?"),
    slice.lastIndexOf("؟"),
    slice.lastIndexOf("\n")
  );
  if (lastStop >= Math.floor(maxChars * 0.45)) {
    return slice.slice(0, lastStop + 1).trim();
  }
  const lastSpace = slice.lastIndexOf(" ");
  if (lastSpace >= Math.floor(maxChars * 0.5)) {
    return slice.slice(0, lastSpace).trim();
  }
  return slice.trim();
}

function revokeActiveBlobUrl(): void {
  const url = activeBlobUrl;
  activeBlobUrl = null;
  if (url) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore revoke errors
    }
  }
}

function disposeActiveCloudAudio(): void {
  const audio = activeCloudAudio;
  activeCloudAudio = null;
  if (audio) {
    try {
      audio.onplaying = null;
      audio.onpause = null;
      audio.onwaiting = null;
      audio.onended = null;
      audio.onerror = null;
      if (!audio.paused) {
        audio.pause();
      }
      audio.removeAttribute("src");
      audio.load();
    } catch {
      // Ignore disposal errors
    }
  }
  revokeActiveBlobUrl();
}

function createFreshCloudAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  disposeActiveCloudAudio();
  const audio = new Audio();
  audio.setAttribute("playsinline", "true");
  audio.setAttribute("webkit-playsinline", "true");
  audio.preload = "auto";
  activeCloudAudio = audio;
  return audio;
}

function createCachedBlobUrl(buffer: ArrayBuffer, mimeType: string): string {
  revokeActiveBlobUrl();
  const url = URL.createObjectURL(new Blob([buffer], { type: mimeType || "audio/wav" }));
  activeBlobUrl = url;
  return url;
}

function setCachedSpeechClip(
  _key: string,
  _buffer: ArrayBuffer,
  _mimeType: string,
  _envelope: number[],
  _visemes: AvatarViseme[],
  _durationMs?: number
): void {
  // TTS audio cache disabled so every reply generates a fresh voice.
  cachedSpeechClips.clear();
}

export function hasUserInteracted(): boolean {
  return userHasInteracted;
}

function stopActiveBufferSource(): void {
  if (activeBufferSource) {
    try {
      activeBufferSource.onended = null;
      activeBufferSource.stop();
    } catch {
      // Already stopped
    }
    try {
      activeBufferSource.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    activeBufferSource = null;
  }
  if (activeStreamSources.size > 0) {
    for (const node of activeStreamSources) {
      try {
        node.onended = null;
        node.stop();
      } catch {
        // Already stopped
      }
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    activeStreamSources.clear();
  }
}

/**
 * Warms up the reusable audio player and server-side singleton Gemini Sulafat TTS client
 * once when the page opens (plays no sound and consumes zero TTS quota).
 */
export function warmupSulafatVoice(): void {
  if (typeof window === "undefined" || voiceWarmupStarted) return;
  voiceWarmupStarted = true;
  void fetch("/api/tts/warmup", { method: "GET", cache: "no-store" }).catch(() => {
    // Retry warm-up silently only if the initial network request failed
    voiceWarmupStarted = false;
  });
}

export function unlockSpeechSynthesis(forceReunlock = false): void {
  if (typeof window === "undefined") return;
  userHasInteracted = true;

  // 1. Unlock persistent Web AudioContext (most reliable on mobile Chrome & iOS Safari)
  try {
    const ctx = getOrCreateAudioContext();
    if (ctx) {
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
      const silentBuffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = silentBuffer;
      source.connect(ctx.destination);
      source.start(0);
    }
  } catch {
    // Ignore AudioContext unlock errors
  }

  // 2. One-time disposable silent HTMLAudioElement unlock so we never leak a persistent Audio object
  try {
    if (
      typeof Audio !== "undefined" &&
      (forceReunlock || !htmlAudioUnlocked) &&
      !isUnlockingHtmlAudio &&
      !activeCloudAudio
    ) {
      isUnlockingHtmlAudio = true;
      const unlockAudio = new Audio();
      unlockAudio.setAttribute("playsinline", "true");
      unlockAudio.setAttribute("webkit-playsinline", "true");
      unlockAudio.muted = false;
      unlockAudio.volume = 0.001;
      unlockAudio.src = SILENT_UNLOCK_WAV;
      const disposeUnlockAudio = () => {
        isUnlockingHtmlAudio = false;
        try {
          unlockAudio.pause();
          unlockAudio.removeAttribute("src");
          unlockAudio.load();
        } catch {
          // Ignore cleanup errors
        }
      };
      const playPromise = unlockAudio.play();
      if (playPromise && typeof playPromise.then === "function") {
        void playPromise
          .then(() => {
            htmlAudioUnlocked = true;
            disposeUnlockAudio();
          })
          .catch(() => {
            disposeUnlockAudio();
          });
      } else {
        htmlAudioUnlocked = true;
        disposeUnlockAudio();
      }
    }
  } catch {
    isUnlockingHtmlAudio = false;
  }

  // 3. Ensure Android native audio stream is unmuted & routed to speaker
  try {
    const nativeBridge = (window as unknown as {
      VexsaAndroid?: { ensureAudioUnmuted?: () => void };
    }).VexsaAndroid;
    nativeBridge?.ensureAudioUnmuted?.();
  } catch {
    // Ignore native audio unmute errors
  }

  // 4. Prime browser SpeechSynthesis voice list so female Google TTS fallback is ready immediately on user gesture
  try {
    if (typeof window.speechSynthesis !== "undefined") {
      window.speechSynthesis.getVoices();
      if (typeof window.speechSynthesis.resume === "function") {
        window.speechSynthesis.resume();
      }
    }
  } catch {
    // Ignore SpeechSynthesis unlock errors
  }

  // 5. If a voice clip was waiting for the user's first tap, immediately resume it inside this gesture
  if (pendingBlockedResume) {
    const resume = pendingBlockedResume;
    pendingBlockedResume = null;
    resume();
  }
}

export function installGlobalAudioUnlock(): () => void {
  if (typeof window === "undefined" || globalUnlockInstalled) {
    return () => {};
  }
  globalUnlockInstalled = true;
  const onFirstGesture = () => {
    const needsCtxUnlock = !sharedAudioCtx || sharedAudioCtx.state !== "running";
    if (needsCtxUnlock || !htmlAudioUnlocked || pendingBlockedResume) {
      unlockSpeechSynthesis();
    }
  };
  const events: Array<keyof WindowEventMap> = [
    "pointerdown",
    "touchstart",
    "touchend",
    "click",
    "keydown",
  ];
  for (const eventName of events) {
    window.addEventListener(eventName, onFirstGesture, { capture: true, passive: true });
  }
  const onVisibilityChange = () => {
    if (document.visibilityState === "visible" && userHasInteracted && sharedAudioCtx) {
      if (sharedAudioCtx.state !== "running") {
        void sharedAudioCtx.resume().catch(() => {
          resetDeadAudioContext();
        });
      }
    }
  };
  document.addEventListener("visibilitychange", onVisibilityChange);
  return () => {
    globalUnlockInstalled = false;
    for (const eventName of events) {
      window.removeEventListener(eventName, onFirstGesture, true);
    }
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}

if (typeof window !== "undefined") {
  installGlobalAudioUnlock();
}

export function stopSpeaking(): void {
  speakGeneration += 1;
  pendingBlockedResume = null;
  isUnlockingHtmlAudio = false;
  clearRobotSpeechTimers();
  stopActiveBufferSource();

  if (activeAbortController) {
    try {
      activeAbortController.abort("Speech stopped or replaced");
    } catch {
      // Ignore abort errors
    }
    activeAbortController = null;
  }

  disposeActiveCloudAudio();

  try {
    if (typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined") {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore SpeechSynthesis cancel errors
  }

  try {
    if (typeof window !== "undefined") {
      const nativeBridge = (window as unknown as {
        VexsaAndroid?: { stopNativeSpeech?: () => void };
      }).VexsaAndroid;
      nativeBridge?.stopNativeSpeech?.();
    }
  } catch {
    // Ignore native stop errors
  }
}

function detectCoreSpeechLocale(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;

  if (/[\u067E\u0686\u0698\u06AF\u06BA\u06C1\u06D2\u0679\u0688\u0691]/.test(text)) {
    return "ur-PK";
  }
  if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text)) {
    return "ar-EG";
  }
  if (/[\u0400-\u04FF]/.test(text)) return "ru-RU";
  if (/[\u0370-\u03FF]/.test(text)) return "el-GR";
  if (/[\u3040-\u30FF]/.test(text)) return "ja-JP";
  if (/[\uAC00-\uD7AF]/.test(text)) return "ko-KR";
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh-CN";
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";

  const lower = text.toLowerCase();
  const scores: Record<
    "tr-TR" | "de-DE" | "fr-FR" | "es-ES" | "it-IT" | "pt-BR" | "nl-NL" | "pl-PL" | "sv-SE" | "id-ID",
    number
  > = {
    "tr-TR": 0,
    "de-DE": 0,
    "fr-FR": 0,
    "es-ES": 0,
    "it-IT": 0,
    "pt-BR": 0,
    "nl-NL": 0,
    "pl-PL": 0,
    "sv-SE": 0,
    "id-ID": 0,
  };

  if (/[ğışİ]/.test(text)) scores["tr-TR"] += 3.5;
  if (/[çöü]/i.test(text)) scores["tr-TR"] += 0.7;
  if (/ß/.test(text)) scores["de-DE"] += 3.5;
  if (/[äöü]/i.test(text)) scores["de-DE"] += 1.4;
  if (/[œæàâèêëîïôùûÿ]/i.test(text)) scores["fr-FR"] += 2.2;
  if (/[¿¡ñ]/i.test(text)) scores["es-ES"] += 3.5;
  if (/[áíóú]/i.test(text)) scores["es-ES"] += 1.2;
  if (/[ãõ]/i.test(text)) scores["pt-BR"] += 3.0;
  if (/[ąćęłńśźż]/i.test(text)) scores["pl-PL"] += 3.5;
  if (/å/i.test(text)) scores["sv-SE"] += 2.5;
  if (/é/i.test(text)) {
    scores["fr-FR"] += 0.7;
    scores["es-ES"] += 0.5;
    scores["pt-BR"] += 0.4;
  }

  const addMatches = (key: keyof typeof scores, re: RegExp) => {
    const m = lower.match(re);
    if (m) scores[key] += m.length * 1.4;
  };

  addMatches(
    "tr-TR",
    /\b(merhaba|selam|nasılsın|nasilsin|teşekkür|teşekkürler|tesekkur|lütfen|lutfen|evet|hayır|hayir|ben|sen|biz|siz|bir|bu|şu|çok|cok|iyi|güzel|guzel|günaydın|gunaydin|akşamlar|aksamlar|nasıl|nasil|neden|için|icin|ama|ve|ile|tamam|istiyorum|lazım|yardım|ne|var|yok|harika|görüşürüz)\b/g
  );
  addMatches(
    "de-DE",
    /\b(hallo|guten|morgen|tag|abend|nacht|tschüss|tschuss|danke|bitte|schön|schon|wie|geht|gehts|ich|bin|habe|hast|bist|ist|sind|wir|ihr|sie|du|nicht|und|oder|aber|weil|warum|wann|wo|wer|was|sehr|gut|schlecht|mein|meine|dein|deine|ein|eine|der|die|das|den|dem|mit|für|fur|auf|aus|von|zu|kann|kannst|möchte|mochte|will|deutsch|sprechen|hilfe|gerne|natürlich)\b/g
  );
  addMatches(
    "fr-FR",
    /\b(bonjour|bonsoir|salut|coucou|merci|beaucoup|comment|ça|ca|je|suis|j'ai|c'est|est-ce|tu|es|vous|nous|ils|elles|avec|pour|dans|sur|pas|oui|non|pourquoi|quand|qui|très|tres|bien|mal|mon|ma|mes|ton|ta|une|des|les|du|au|aux|mais|donc|alors|parce|veux|peux|plait|plaît|aujourd'hui|demain|amie|ami|faire|dire|parle|français|francais)\b/g
  );
  addMatches(
    "es-ES",
    /\b(hola|buenos|buenas|días|dias|tardes|noches|gracias|muchas|cómo|como|estás|estas|está|esta|qué|que|tal|por|favor|quiero|puedo|tengo|estoy|eres|soy|somos|con|para|pero|porque|dónde|donde|cuándo|cuando|quién|quien|muy|bien|mal|adiós|adios|sí|si|también|tambien|todo|todos|nada|algo|mi|mis|tu|tus|una|uno|los|las|del|amiga|amigo|hacer|decir|habla|español|espanol)\b/g
  );
  addMatches(
    "it-IT",
    /\b(ciao|salve|buongiorno|buonasera|grazie|prego|per|favore|come|stai|sto|bene|male|sono|sei|siamo|con|non|sì|molto|perché|perche|quando|dove|chi|che|cosa|questo|questa|amico|amica|italiano|aiuto)\b/g
  );
  addMatches(
    "pt-BR",
    /\b(olá|ola|oi|tudo|bem|bom|boa|dia|noite|tarde|obrigado|obrigada|por|favor|eu|você|voce|estou|está|esta|não|nao|sim|com|para|muito|porque|como|quando|onde|quem|isso|amigo|amiga|português|portugues|ajuda)\b/g
  );
  addMatches(
    "nl-NL",
    /\b(hallo|hoi|goedemorgen|goedenavond|dank|bedankt|alstublieft|alsjeblieft|hoe|gaat|het|met|jou|ik|ben|jij|wij|goed|niet|ja|nee|voor|maar|waarom|wat|wie|nederlands|hulp)\b/g
  );
  addMatches(
    "pl-PL",
    /\b(cześć|czesc|hej|dzień|dobry|dziękuję|dziekuje|proszę|prosze|jak|się|sie|masz|jestem|dobrze|tak|nie|dlaczego|co|kto|gdzie|bardzo|polski|pomoc)\b/g
  );
  addMatches(
    "sv-SE",
    /\b(hej|hallå|god|morgon|tack|snälla|hur|mår|du|jag|är|bra|inte|ja|nej|för|med|och|varför|vad|vem|var|svenska|hjälp)\b/g
  );
  addMatches(
    "id-ID",
    /\b(halo|hai|selamat|pagi|malam|terima|kasih|apa|kabar|saya|aku|kamu|anda|baik|tidak|ya|tolong|bagaimana|kenapa|apa|siapa|dimana|indonesia)\b/g
  );

  const ranked = (Object.entries(scores) as Array<[keyof typeof scores, number]>).sort(
    (a, b) => b[1] - a[1]
  );

  if (ranked[0][1] >= 1.4 && ranked[0][1] > ranked[1][1]) {
    return ranked[0][0];
  }

  if (/[a-zA-Z]/.test(text)) {
    return "en-US";
  }

  return null;
}

/**
 * Matches speech locale strictly to the reply/user language without forcing Arabic.
 */
export function detectUserMessageSpeechLocale(
  primaryText: string,
  fallbackText?: string
): string {
  const pref = loadSpeechLanguagePreference();
  if (pref !== "auto") return pref;
  const fromPrimary = detectCoreSpeechLocale(primaryText);
  if (fromPrimary) {
    return fromPrimary;
  }
  if (fallbackText) {
    const fromFallback = detectCoreSpeechLocale(fallbackText);
    if (fromFallback) {
      return fromFallback;
    }
  }
  return detectDeviceSpeechLocale();
}

function detectTextLangHint(text: string): string {
  const pref = loadSpeechLanguagePreference();
  if (pref !== "auto") return pref;
  const core = detectCoreSpeechLocale(text);
  if (core) return core;
  return detectDeviceSpeechLocale();
}

function splitSpeechIntoChunks(text: string, maxLen = 185): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];
  if (normalized.length <= maxLen) return [normalized];

  const rawSentences = normalized.match(/[^.!?؟\n]+[.!?؟]?/g) ?? [normalized];
  const chunks: string[] = [];
  let current = "";

  for (const raw of rawSentences) {
    const piece = raw.trim();
    if (!piece) continue;

    if (piece.length > maxLen) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      const words = piece.split(/\s+/);
      for (const word of words) {
        if (!current) {
          current = word;
        } else if (current.length + 1 + word.length <= maxLen) {
          current = `${current} ${word}`;
        } else {
          chunks.push(current);
          current = word;
        }
      }
      continue;
    }

    if (!current) {
      current = piece;
    } else if (current.length + 1 + piece.length <= maxLen) {
      current = `${current} ${piece}`;
    } else {
      chunks.push(current);
      current = piece;
    }
  }

  if (current) {
    chunks.push(current);
  }
  return chunks;
}

function isMobileBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent || "");
}

export interface RobotSpeechOptions {
  lang?: string;
  voice?: string;
  userText?: string;
  pitch?: number;
  rate?: number;
  userInitiated?: boolean;
  onLoadingChange?: (loading: boolean) => void;
  onStart?: () => void;
  onVoiceUsed?: (voiceLabel: string) => void;
  onBoundary?: () => void;
  onAmplitude?: (level: number) => void;
  onWordProgress?: (activeWordIndex: number, words: string[]) => void;
  onEnd?: (completedNaturally: boolean) => void;
  onBlocked?: () => void;
  onGeminiError?: (message: string) => void;
  onError?: (message: string) => void;
}

function playWavViaHtmlAudio(
  arrayBuffer: ArrayBuffer,
  mimeType: string,
  envelope: number[],
  visemes: AvatarViseme[],
  words: string[],
  rate: number,
  myGeneration: number,
  options: RobotSpeechOptions,
  onFallbackOrBlocked: (wasBlocked: boolean) => void
): void {
  if (myGeneration !== speakGeneration) {
    emitMouthLevel(0);
    options.onAmplitude?.(0);
    options.onEnd?.(false);
    return;
  }
  const audio = createFreshCloudAudio();
  if (!audio || myGeneration !== speakGeneration) {
    emitMouthLevel(0);
    options.onAmplitude?.(0);
    options.onEnd?.(false);
    return;
  }

  const blobUrl = createCachedBlobUrl(arrayBuffer, mimeType);
  isUnlockingHtmlAudio = false;
  const wordEndFractions = buildWordEndFractions(words, envelope);
  let started = false;
  let finished = false;
  let lastSyllablePeak = 0;
  let lastWordIdx = -1;
  let safetyTimer: number | null = null;
  let startStallTimer: number | null = null;
  const ENVELOPE_FPS = SPEECH_ENVELOPE_FPS;

  const stopLoopAndTimers = () => {
    clearLipSyncLoop();
    if (startStallTimer !== null) {
      window.clearTimeout(startStallTimer);
      startStallTimer = null;
    }
    if (safetyTimer !== null) {
      window.clearTimeout(safetyTimer);
      safetyTimer = null;
    }
    if (activeCloudAudio === audio) {
      disposeActiveCloudAudio();
    } else {
      try {
        audio.onplaying = null;
        audio.onpause = null;
        audio.onwaiting = null;
        audio.onended = null;
        audio.onerror = null;
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      } catch {
        // Ignore cleanup errors
      }
      if (activeBlobUrl === blobUrl) {
        revokeActiveBlobUrl();
      } else {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {
          // Ignore revoke errors
        }
      }
    }
  };

  const finish = (completedNaturally: boolean, blocked = false, errorMsg?: string) => {
    if (finished) return;
    finished = true;
    stopLoopAndTimers();
    emitMouthLevel(0);
    options.onAmplitude?.(0);
    if (completedNaturally && words.length > 0) {
      options.onWordProgress?.(words.length - 1, words);
    }
    if (blocked) {
      onFallbackOrBlocked(true);
      return;
    }
    if (errorMsg) {
      onFallbackOrBlocked(false);
      return;
    }
    options.onEnd?.(completedNaturally);
  };

  const startLipSyncLoop = () => {
    clearLipSyncLoop();
    const tick = () => {
      if (finished || myGeneration !== speakGeneration || audio.paused || audio.ended) {
        emitMouthLevel(0);
        options.onAmplitude?.(0);
        return;
      }
      const now = performance.now();
      let level = 0;
      let viseme: AvatarViseme = ZERO_VISEME;
      const nearEnd =
        Number.isFinite(audio.duration) &&
        audio.duration > 0 &&
        audio.currentTime >= audio.duration - 0.025;
      if (!nearEnd && envelope.length > 0) {
        const sampled = sampleVisemeFrame(envelope, visemes, audio.currentTime, ENVELOPE_FPS);
        level = sampled.level;
        viseme = sampled.viseme;
      }
      emitMouthLevel(level, viseme);
      options.onAmplitude?.(level);

      if (words.length > 0 && Number.isFinite(audio.duration) && audio.duration > 0) {
        const progress = Math.min(1, Math.max(0, audio.currentTime / audio.duration));
        let idx = wordEndFractions.length - 1;
        for (let i = 0; i < wordEndFractions.length; i++) {
          if (progress <= wordEndFractions[i]) {
            idx = i;
            break;
          }
        }
        if (idx !== lastWordIdx) {
          lastWordIdx = idx;
          options.onWordProgress?.(idx, words);
        }
      }

      if (level > 0.42 && now - lastSyllablePeak > 150) {
        lastSyllablePeak = now;
        options.onBoundary?.();
      }
      activeLipSyncRaf = window.requestAnimationFrame(tick);
    };
    activeLipSyncRaf = window.requestAnimationFrame(tick);
  };

  audio.onplaying = () => {
    if (finished || myGeneration !== speakGeneration) return;
    if (startStallTimer !== null) {
      window.clearTimeout(startStallTimer);
      startStallTimer = null;
    }
    htmlAudioUnlocked = true;
    audio.muted = false;
    audio.volume = 1;
    if (!started) {
      started = true;
      options.onStart?.();
      if (words.length > 0 && lastWordIdx < 0) {
        lastWordIdx = 0;
        options.onWordProgress?.(0, words);
      }
    }
    const durMs =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? Math.ceil(audio.duration * 1000) + 5000
        : 120_000;
    if (safetyTimer !== null) window.clearTimeout(safetyTimer);
    safetyTimer = window.setTimeout(() => finish(true), durMs);
    robotSpeechTimers.push(safetyTimer);
    startLipSyncLoop();
  };

  audio.onpause = () => {
    emitMouthLevel(0);
    options.onAmplitude?.(0);
  };
  audio.onwaiting = () => {
    emitMouthLevel(0);
    options.onAmplitude?.(0);
  };
  audio.onended = () => finish(true);
  audio.onerror = () => {
    if (myGeneration !== speakGeneration) return;
    finish(false, false, "Audio playback failed. Tap retry.");
  };

  audio.muted = false;
  audio.volume = 1;
  audio.playbackRate = 1.0;
  audio.src = blobUrl;

  startStallTimer = window.setTimeout(() => {
    startStallTimer = null;
    if (!started && !finished && myGeneration === speakGeneration) {
      finish(false, false, "Audio playback stalled.");
    }
  }, 2400);
  robotSpeechTimers.push(startStallTimer);

  const playPromise = audio.play();
  if (playPromise && typeof playPromise.then === "function") {
    void playPromise.catch((err: unknown) => {
      if (finished || myGeneration !== speakGeneration) return;
      const errName = (err as { name?: string } | undefined)?.name || "";
      if (errName === "NotAllowedError" || errName === "AbortError" || errName === "SecurityError") {
        finish(false, true);
      } else {
        finish(false, false, "Audio playback failed. Tap retry.");
      }
    });
  }
}

function playDecodedClipWithLipSync(
  arrayBuffer: ArrayBuffer,
  mimeType: string,
  envelope: number[],
  visemes: AvatarViseme[],
  words: string[],
  rate: number,
  myGeneration: number,
  options: RobotSpeechOptions
): void {
  const safeRate = Number.isFinite(rate) && rate > 0.4 ? rate : ROBOT_VOICE_RATE;
  const markBlockedAndQueue = () => {
    if (myGeneration !== speakGeneration) return;
    pendingBlockedResume = () => {
      const nextGen = ++speakGeneration;
      playDecodedClipWithLipSync(
        arrayBuffer,
        mimeType,
        envelope,
        visemes,
        words,
        safeRate,
        nextGen,
        options
      );
    };
    options.onBlocked?.();
    options.onEnd?.(false);
  };

  const tryWebAudioFallback = () => {
    if (myGeneration !== speakGeneration) return;
    const ctx = getOrCreateAudioContext();
    if (!ctx) {
      markBlockedAndQueue();
      return;
    }

    void (async () => {
      try {
        if (ctx.state === "suspended") {
          await Promise.race([
            ctx.resume().catch(() => {}),
            new Promise<void>((resolve) => {
              const id = window.setTimeout(resolve, 450);
              robotSpeechTimers.push(id);
            }),
          ]);
        }

        if (myGeneration !== speakGeneration) return;

        if (ctx.state !== "running") {
          markBlockedAndQueue();
          return;
        }

      const decoded = await decodeAudioDataSafe(ctx, arrayBuffer.slice(0));
      if (myGeneration !== speakGeneration) return;

      const fallbackAnalysis =
        envelope.length > 0 && visemes.length > 0
          ? { envelope, visemes }
          : extractAudioBufferAcousticAnalysis(decoded, SPEECH_ENVELOPE_FPS);
      const activeEnvelope = fallbackAnalysis.envelope;
      const activeVisemes = fallbackAnalysis.visemes;

      stopActiveBufferSource();
      const source = ctx.createBufferSource();
      source.buffer = decoded;
      source.playbackRate.value = 1.0;
      source.connect(ctx.destination);
      activeBufferSource = source;

      const wordEndFractions = buildWordEndFractions(words, activeEnvelope);
      const ENVELOPE_FPS = SPEECH_ENVELOPE_FPS;
      const duration = decoded.duration || 0.1;
      const startedAt = ctx.currentTime;
      let finished = false;
      let lastSyllablePeak = 0;
      let lastWordIdx = -1;
      let safetyTimer: number | null = null;

      const finish = (completedNaturally: boolean) => {
        if (finished) return;
        finished = true;
        clearLipSyncLoop();
        if (safetyTimer !== null) {
          window.clearTimeout(safetyTimer);
          safetyTimer = null;
        }
        if (activeBufferSource === source) {
          stopActiveBufferSource();
        }
        emitMouthLevel(0);
        options.onAmplitude?.(0);
        if (completedNaturally && words.length > 0) {
          options.onWordProgress?.(words.length - 1, words);
        }
        options.onEnd?.(completedNaturally);
      };

      source.onended = () => finish(true);
      source.start(0);

      options.onStart?.();
      if (words.length > 0) {
        lastWordIdx = 0;
        options.onWordProgress?.(0, words);
      }

      // Generous hardware-drain safety margin so the ending syllable is never cut off;
      // source.onended is the primary completion trigger.
      const durMs = Math.ceil(duration * 1000) + 5000;
      safetyTimer = window.setTimeout(() => finish(true), durMs);
      robotSpeechTimers.push(safetyTimer);

      const clockWatchdog = window.setTimeout(() => {
        if (!finished && myGeneration === speakGeneration && ctx.currentTime <= startedAt + 0.01) {
          finish(false);
          resetDeadAudioContext();
          markBlockedAndQueue();
        }
      }, 650);
      robotSpeechTimers.push(clockWatchdog);

      const tick = () => {
        if (finished || myGeneration !== speakGeneration || activeBufferSource !== source) {
          emitMouthLevel(0);
          return;
        }
        if (ctx.state === "suspended") {
          void ctx.resume().catch(() => {});
        }
        const elapsed = Math.max(0, ctx.currentTime - startedAt);
        if (elapsed >= duration - 0.015) {
          emitMouthLevel(0);
          options.onAmplitude?.(0);
          activeLipSyncRaf = window.requestAnimationFrame(tick);
          return;
        }
        const now = performance.now();
        const sampled = sampleVisemeFrame(activeEnvelope, activeVisemes, elapsed, ENVELOPE_FPS);
        const level = sampled.level;
        emitMouthLevel(level, sampled.viseme);
        options.onAmplitude?.(level);

        if (words.length > 0 && duration > 0) {
          const progress = Math.min(1, elapsed / duration);
          let idx = wordEndFractions.length - 1;
          for (let i = 0; i < wordEndFractions.length; i++) {
            if (progress <= wordEndFractions[i]) {
              idx = i;
              break;
            }
          }
          if (idx !== lastWordIdx) {
            lastWordIdx = idx;
            options.onWordProgress?.(idx, words);
          }
        }

        if (level > 0.42 && now - lastSyllablePeak > 150) {
          lastSyllablePeak = now;
          options.onBoundary?.();
        }
        activeLipSyncRaf = window.requestAnimationFrame(tick);
      };
      activeLipSyncRaf = window.requestAnimationFrame(tick);
      } catch {
        markBlockedAndQueue();
      }
    })();
  };

  // Primary playback via fresh disposable HTMLAudioElement so mobile speakers, Bluetooth, and iOS silent mode
  // all output full audible Gemini Leda audio without leaking memory; fall back to Web AudioContext if needed.
  playWavViaHtmlAudio(
    arrayBuffer,
    mimeType,
    envelope,
    visemes,
    words,
    safeRate,
    myGeneration,
    options,
    () => {
      tryWebAudioFallback();
    }
  );
}

function isRetryableTtsStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

function isRateLimit429Error(message?: string | null): boolean {
  if (!message) return false;
  return /\b429\b|quota|resource_exhausted|too many requests|rate limit/i.test(message);
}

function sanitizeVoiceErrorMessage(raw: string, status?: number): string {
  const trimmed = (raw || "").trim();
  const isHtml = /<!doctype|<html|<head|<body|<script|<title|<style/i.test(trimmed);
  if (!trimmed || isHtml) {
    if (status === 502) return "Gemini voice server temporarily unavailable (HTTP 502)";
    if (status === 503) return "Gemini voice service temporarily busy (HTTP 503)";
    if (status === 504) return "Gemini voice request timed out (HTTP 504)";
    if (status === 429) return "HTTP 429: Gemini voice rate limit reached";
    return status ? `Voice service temporarily unavailable (HTTP ${status})` : "Voice service temporarily unavailable";
  }
  const clean = trimmed.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return clean ? clean.slice(0, 220) : "Voice service temporarily unavailable";
}

function waitCancelable(ms: number, myGeneration: number): Promise<boolean> {
  return new Promise((resolve) => {
    const id = window.setTimeout(() => {
      resolve(myGeneration === speakGeneration);
    }, ms);
    robotSpeechTimers.push(id);
  });
}

function splitIntoFastSentences(text: string, maxLen = 155): string[] {
  const lines = text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const rawParts: string[] = [];
  for (const line of lines) {
    if (line.length <= maxLen && !/[^\d][.!?\u061F]\s+\S/.test(line)) {
      rawParts.push(line);
      continue;
    }
    // Split at sentence-ending punctuation without detaching numbered list prefixes like "1. "
    const parts = line.split(/(?<!\b\d)(?<!\b\d\d)(?<=[.!?\u061F])\s+/);
    for (const p of parts) {
      const trimmed = p.trim();
      if (trimmed) rawParts.push(trimmed);
    }
  }

  const sentences: string[] = [];
  for (const piece of rawParts) {
    if (piece.length <= maxLen) {
      // Merge tiny standalone fragments (e.g. a short intro) with the next sentence when comfortable
      if (
        sentences.length > 0 &&
        sentences[sentences.length - 1].length < 22 &&
        sentences[sentences.length - 1].length + 1 + piece.length <= maxLen
      ) {
        sentences[sentences.length - 1] = `${sentences[sentences.length - 1]} ${piece}`;
      } else {
        sentences.push(piece);
      }
      continue;
    }

    // Split overly long sentence along commas first, then word boundaries
    const clauses = piece.split(/(?<=[,\u060C;؛])\s+/);
    let current = "";
    for (const clause of clauses) {
      if (!current) {
        current = clause;
      } else if (current.length + 1 + clause.length <= maxLen) {
        current = `${current} ${clause}`;
      } else {
        sentences.push(current);
        current = clause;
      }
    }
    if (current) {
      if (current.length <= maxLen) {
        sentences.push(current);
      } else {
        sentences.push(...splitSpeechIntoChunks(current, maxLen));
      }
    }
  }

  return sentences.filter(Boolean);
}

function makeClipKey(
  sentence: string,
  targetLocale: string,
  voiceName: string,
  pitch: number,
  rate: number
): string {
  return `v6|${voiceName}|${targetLocale}|${pitch}|${rate}|${sentence}`;
}

async function readHttpErrorDetail(res: Response): Promise<string> {
  try {
    const contentType = (res.headers.get("Content-Type") || "").toLowerCase();
    const raw = (await res.text()).trim();
    if (!raw || contentType.includes("text/html") || /<!doctype|<html|<head|<body/i.test(raw)) {
      return sanitizeVoiceErrorMessage("", res.status);
    }
    try {
      const parsed = JSON.parse(raw) as {
        error?: unknown;
        message?: unknown;
        keyCount?: unknown;
        triedKeys?: Array<{ key?: string; model?: string; status?: number | string }>;
      };
      const msg =
        typeof parsed?.error === "string"
          ? parsed.error
          : typeof parsed?.message === "string"
            ? parsed.message
            : raw;
      const keyMeta =
        typeof parsed?.keyCount === "number"
          ? ` [keys=${parsed.keyCount}${
              Array.isArray(parsed.triedKeys) && parsed.triedKeys.length > 0
                ? `: ${parsed.triedKeys.map((k) => `${k.key}/${k.model}=${k.status}`).join(", ")}`
                : ""
            }]`
          : "";
      return `HTTP ${res.status}: ${sanitizeVoiceErrorMessage(msg, res.status)}${keyMeta}`;
    } catch {
      return `HTTP ${res.status}: ${sanitizeVoiceErrorMessage(raw, res.status)}`;
    }
  } catch {
    return sanitizeVoiceErrorMessage("", res.status);
  }
}

function buildTtsRequestHeaders(): Record<string, string> {
  let clientTag = "web";
  let userId = "";
  if (typeof window !== "undefined") {
    const bridge = (window as unknown as { VexsaAndroid?: { isNativeAndroid?: () => boolean } }).VexsaAndroid;
    if (bridge?.isNativeAndroid?.() || /VexsaAndroidApp/i.test(navigator.userAgent || "")) {
      clientTag = "android-apk-webview";
    }
    try {
      const rawUser = localStorage.getItem("wameed_user_v1");
      if (rawUser) {
        const parsed = JSON.parse(rawUser) as { id?: string; email?: string };
        userId = (parsed?.id || parsed?.email || "").trim();
      }
      if (!userId) {
        userId = (localStorage.getItem("wameed_visitor_id") || "").trim();
      }
    } catch {
      // Ignore storage errors
    }
  }
  return {
    "Content-Type": "application/json",
    "X-Vexsa-Client": clientTag,
    ...(userId ? { "X-Vexsa-User-Id": userId.slice(0, 64) } : {}),
  };
}

function getAudioDurationMs(buffer: ArrayBuffer, mimeType = "audio/wav"): number {
  if (buffer.byteLength > 44) {
    const view = new DataView(buffer);
    const riff = String.fromCharCode(
      view.getUint8(0),
      view.getUint8(1),
      view.getUint8(2),
      view.getUint8(3)
    );
    if (riff === "RIFF") {
      const byteRate = view.getUint32(28, true);
      if (byteRate > 0) {
        return Math.max(400, Math.ceil(((buffer.byteLength - 44) / byteRate) * 1000));
      }
    }
  }
  if (/mpeg|mp3/i.test(mimeType)) {
    // Azure output format audio-24khz-48kbitrate-mono-mp3 = 6,000 bytes/sec
    return Math.max(500, Math.ceil((buffer.byteLength / 6000) * 1000));
  }
  return 4000;
}

function buildSyntheticSpeechEnvelope(durationMs: number, fps = SPEECH_ENVELOPE_FPS): {
  envelope: number[];
  visemes: AvatarViseme[];
} {
  const frameCount = Math.max(8, Math.ceil((durationMs / 1000) * fps));
  const envelope: number[] = new Array(frameCount);
  const visemes: AvatarViseme[] = new Array(frameCount);
  for (let i = 0; i < frameCount; i++) {
    const t = i / fps;
    const wave =
      Math.abs(Math.sin(t * 11.5)) * 0.55 + Math.abs(Math.sin(t * 5.2 + 0.8)) * 0.35;
    const open = clampUnit(wave > 0.2 ? wave * 0.8 : 0.05);
    envelope[i] = open;
    visemes[i] = {
      open,
      spread: clampUnit(open * 0.45),
      round: clampUnit(open * 0.28),
      emphasis: clampUnit((open - 0.35) * 1.1),
    };
  }
  return { envelope, visemes };
}

async function analyzeAudioForClip(
  arrayBuffer: ArrayBuffer,
  mimeType: string
): Promise<{ envelope: number[]; visemes: AvatarViseme[]; durationMs: number }> {
  const wavAnalysis = extractWavAcousticAnalysis(arrayBuffer, SPEECH_ENVELOPE_FPS);
  if (wavAnalysis.envelope.length > 0) {
    return {
      ...wavAnalysis,
      durationMs: getAudioDurationMs(arrayBuffer, mimeType),
    };
  }

  try {
    const ctx = getOrCreateAudioContext();
    if (ctx) {
      const decoded = await decodeAudioDataSafe(ctx, arrayBuffer.slice(0));
      const mp3Analysis = extractAudioBufferAcousticAnalysis(decoded, SPEECH_ENVELOPE_FPS);
      const durationMs = Math.max(400, Math.ceil((decoded.duration || 0.5) * 1000));
      if (mp3Analysis.envelope.length > 0) {
        return { ...mp3Analysis, durationMs };
      }
      const synthetic = buildSyntheticSpeechEnvelope(durationMs);
      return { ...synthetic, durationMs };
    }
  } catch {
    // Fall back to estimated duration + smooth envelope
  }

  const estDurationMs = getAudioDurationMs(arrayBuffer, mimeType);
  const synthetic = buildSyntheticSpeechEnvelope(estDurationMs);
  return { ...synthetic, durationMs: estDurationMs };
}

function fetchSulafatSentenceOnce(
  sentence: string,
  targetLocale: string,
  voiceName: string,
  pitch: number,
  rate: number,
  signal?: AbortSignal
): Promise<{
  clip: CachedSpeechClip | null;
  retryAfterMs: number;
  fatal: boolean;
  errorDetail?: string;
}> {
  // TTS audio cache disabled so every reply fetches a fresh voice.
  cachedSpeechClips.clear();

  return (async () => {
    const timeoutController = new AbortController();
    const onParentAbort = () =>
      timeoutController.abort(signal?.reason ?? "Speech cancelled");
    signal?.addEventListener("abort", onParentAbort, { once: true });
    const fetchTimeout = window.setTimeout(
      () => timeoutController.abort("TTS /api/tts request timed out"),
      TTS_TIMEOUT_MS
    );
    robotSpeechTimers.push(fetchTimeout);

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        cache: "no-store",
        headers: {
          ...buildTtsRequestHeaders(),
          "Cache-Control": "no-cache, no-store",
          Pragma: "no-cache",
        },
        body: JSON.stringify({
          text: sentence,
          lang: targetLocale,
          voice: voiceName,
          pitch,
          rate,
        }),
        signal: timeoutController.signal,
      });

      window.clearTimeout(fetchTimeout);
      signal?.removeEventListener("abort", onParentAbort);

      if (!res.ok) {
        const detail = await readHttpErrorDetail(res);
        console.warn("[Vexsa Voice] /api/tts unavailable:", detail);
        return {
          clip: null,
          retryAfterMs: 0,
          fatal: true,
          errorDetail: detail,
        };
      }

      const returnedProvider = (res.headers.get("X-TTS-Provider") || "").trim();
      const returnedVoice = (res.headers.get("X-TTS-Voice") || "").trim();

      const contentType = res.headers.get("Content-Type") || "audio/mpeg";
      const arrayBuffer = await res.arrayBuffer();
      if (arrayBuffer.byteLength === 0) {
        const detail = "Empty audio response from /api/tts";
        console.warn("[Vexsa Voice]", detail);
        return { clip: null, retryAfterMs: 0, fatal: true, errorDetail: detail };
      }

      const { envelope, visemes, durationMs } = await analyzeAudioForClip(
        arrayBuffer,
        contentType
      );
      const voiceLabel = formatVoiceDisplayLabel(
        returnedVoice || voiceName,
        returnedProvider
      );
      const freshClip: CachedSpeechClip = {
        buffer: arrayBuffer,
        mimeType: contentType,
        envelope,
        visemes,
        durationMs,
        voiceLabel,
      };
      return { clip: freshClip, retryAfterMs: 0, fatal: false };
    } catch (err) {
      window.clearTimeout(fetchTimeout);
      signal?.removeEventListener("abort", onParentAbort);
      const isParentAborted = Boolean(signal?.aborted);
      const isAbortErr =
        isParentAborted ||
        (err instanceof DOMException && err.name === "AbortError") ||
        (typeof err === "string" && /abort|cancel/i.test(err));
      if (isParentAborted) {
        return { clip: null, retryAfterMs: 0, fatal: false };
      }
      const detail = isAbortErr
        ? typeof timeoutController.signal.reason === "string"
          ? timeoutController.signal.reason
          : `TTS /api/tts request timed out (${TTS_TIMEOUT_MS}ms)`
        : err instanceof Error
          ? err.message
          : typeof err === "string"
            ? err
            : "Network error during /api/tts";
      console.warn("[Vexsa Voice] /api/tts unavailable:", detail);
      return { clip: null, retryAfterMs: 0, fatal: true, errorDetail: detail };
    }
  })();
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return btoa(parts.join(""));
}

function tryPlayGeminiWavViaAndroidNative(
  clip: CachedSpeechClip,
  words: string[],
  myGeneration: number,
  isFirstSentence: boolean,
  options: RobotSpeechOptions,
  hasNotifiedStart: { value: boolean }
): Promise<"ended" | "failed" | "cancelled"> {
  if (typeof window === "undefined" || myGeneration !== speakGeneration) {
    return Promise.resolve("cancelled");
  }
  const nativeBridge = (window as unknown as {
    VexsaAndroid?: {
      isNativeAndroid?: () => boolean;
      ensureAudioUnmuted?: () => void;
      playTtsAudioBase64?: (base64Audio: string, mimeType: string) => boolean;
      playGeminiWavBase64?: (base64Wav: string) => boolean;
    };
  }).VexsaAndroid;
  const isApp = Boolean(
    nativeBridge?.isNativeAndroid?.() || /VexsaAndroidApp/i.test(navigator.userAgent || "")
  );
  const canPlayTts =
    typeof nativeBridge?.playTtsAudioBase64 === "function" ||
    typeof nativeBridge?.playGeminiWavBase64 === "function";
  if (!isApp || !canPlayTts) {
    return Promise.resolve("failed");
  }
  try {
    nativeBridge?.ensureAudioUnmuted?.();
    const b64 = arrayBufferToBase64(clip.buffer);
    const ok =
      typeof nativeBridge?.playTtsAudioBase64 === "function"
        ? nativeBridge.playTtsAudioBase64(b64, clip.mimeType || "audio/mpeg")
        : Boolean(nativeBridge?.playGeminiWavBase64?.(b64));
    if (!ok) {
      return Promise.resolve("failed");
    }
  } catch (err) {
    console.warn("[Vexsa Voice] native audio playback bridge failed:", err);
    return Promise.resolve("failed");
  }

  return new Promise((resolve) => {
    const durationMs = clip.durationMs || getAudioDurationMs(clip.buffer, clip.mimeType);
    const durationSec = durationMs / 1000;
    const startedAt = performance.now();
    const wordEndFractions = buildWordEndFractions(words, clip.envelope);
    let lastWordIdx = -1;
    let lastSyllablePeak = 0;
    let finished = false;

    options.onLoadingChange?.(false);
    if (!hasNotifiedStart.value || isFirstSentence) {
      hasNotifiedStart.value = true;
      options.onStart?.();
    }
    if (words.length > 0) {
      lastWordIdx = 0;
      options.onWordProgress?.(0, words);
    }

    const finish = (completed: boolean) => {
      if (finished) return;
      finished = true;
      clearLipSyncLoop();
      emitMouthLevel(0);
      options.onAmplitude?.(0);
      if (completed && words.length > 0) {
        options.onWordProgress?.(words.length - 1, words);
      }
      resolve(completed ? "ended" : "cancelled");
    };

    const tick = () => {
      if (finished || myGeneration !== speakGeneration) {
        finish(false);
        return;
      }
      const elapsedSec = (performance.now() - startedAt) / 1000;
      if (elapsedSec >= durationSec) {
        finish(true);
        return;
      }
      if (clip.envelope.length > 0) {
        const sampled = sampleVisemeFrame(
          clip.envelope,
          clip.visemes,
          elapsedSec,
          SPEECH_ENVELOPE_FPS
        );
        emitMouthLevel(sampled.level, sampled.viseme);
        options.onAmplitude?.(sampled.level);
        const now = performance.now();
        if (sampled.level > 0.42 && now - lastSyllablePeak > 150) {
          lastSyllablePeak = now;
          options.onBoundary?.();
        }
      }
      if (words.length > 0 && durationSec > 0) {
        const progress = Math.min(1, Math.max(0, elapsedSec / durationSec));
        let idx = wordEndFractions.length - 1;
        for (let i = 0; i < wordEndFractions.length; i++) {
          if (progress <= wordEndFractions[i]) {
            idx = i;
            break;
          }
        }
        if (idx !== lastWordIdx) {
          lastWordIdx = idx;
          options.onWordProgress?.(idx, words);
        }
      }
      activeLipSyncRaf = window.requestAnimationFrame(tick);
    };
    activeLipSyncRaf = window.requestAnimationFrame(tick);

    const endTimer = window.setTimeout(
      () => finish(myGeneration === speakGeneration),
      durationMs + 120
    );
    robotSpeechTimers.push(endTimer);
  });
}

function playSingleClipPromise(
  clip: CachedSpeechClip,
  words: string[],
  rate: number,
  myGeneration: number,
  isFirstSentence: boolean,
  options: RobotSpeechOptions,
  hasNotifiedStart: { value: boolean }
): Promise<"ended" | "blocked" | "cancelled"> {
  return new Promise((resolve) => {
    if (myGeneration !== speakGeneration) {
      resolve("cancelled");
      return;
    }
    let settled = false;
    const finish = (outcome: "ended" | "blocked" | "cancelled") => {
      if (settled) return;
      settled = true;
      resolve(outcome);
    };

    playDecodedClipWithLipSync(
      clip.buffer,
      clip.mimeType,
      clip.envelope,
      clip.visemes,
      words,
      rate,
      myGeneration,
      {
        ...options,
        onStart: () => {
          if (!hasNotifiedStart.value || isFirstSentence) {
            hasNotifiedStart.value = true;
            options.onStart?.();
          }
        },
        onBlocked: () => {
          finish("blocked");
        },
        onEnd: (completedNaturally) => {
          if (myGeneration !== speakGeneration) {
            finish("cancelled");
          } else {
            finish(completedNaturally ? "ended" : "cancelled");
          }
        },
      }
    );
  });
}

function encodePcmToWavBuffer(pcmChunks: Uint8Array[], sampleRate = 24000): ArrayBuffer {
  let totalBytes = 0;
  for (const chunk of pcmChunks) totalBytes += chunk.byteLength;
  const wav = new ArrayBuffer(44 + totalBytes);
  const view = new DataView(wav);
  const writeAscii = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };
  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + totalBytes, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, totalBytes, true);
  const out = new Uint8Array(wav, 44);
  let cursor = 0;
  for (const chunk of pcmChunks) {
    out.set(chunk, cursor);
    cursor += chunk.byteLength;
  }
  return wav;
}

async function ensureRunningAudioContext(timeoutMs = 450): Promise<AudioContext | null> {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return null;
  if (ctx.state === "running") return ctx;
  try {
    await Promise.race([
      ctx.resume().catch(() => {}),
      new Promise<void>((resolve) => {
        const id = window.setTimeout(resolve, timeoutMs);
        robotSpeechTimers.push(id);
      }),
    ]);
  } catch {
    return null;
  }
  return (ctx.state as AudioContextState) === "running" ? ctx : null;
}

/**
 * Streams headerless 24kHz mono 16-bit LE PCM chunks from /api/tts/stream and schedules
 * each chunk gaplessly onto the reused AudioContext the moment it arrives.
 * Also stores the finished clip as WAV in cachedSpeechClips for instant 0ms replay.
 */
async function streamSulafatSentenceAndPlay(
  sentence: string,
  targetLocale: string,
  voiceName: string,
  pitch: number,
  rate: number,
  myGeneration: number,
  signal: AbortSignal,
  isFirstSentence: boolean,
  options: RobotSpeechOptions,
  hasNotifiedStart: { value: boolean },
  onErrorDetail?: (detail: string) => void
): Promise<"ended" | "failed" | "use-html-audio" | "cancelled"> {
  if (myGeneration !== speakGeneration) return "cancelled";

  const ctx = await ensureRunningAudioContext(450);
  if (myGeneration !== speakGeneration) return "cancelled";
  if (!ctx) return "use-html-audio";

  const safeRate = Number.isFinite(rate) && rate > 0.4 ? rate : ROBOT_VOICE_RATE;
  const timeoutController = new AbortController();
  const onParentAbort = () =>
    timeoutController.abort(signal.reason ?? "Stream cancelled");
  signal.addEventListener("abort", onParentAbort, { once: true });
  const clearFirstByteTimer = () => {
    if (firstByteTimer !== null) {
      window.clearTimeout(firstByteTimer);
      firstByteTimer = null;
    }
  };
  let firstByteTimer: number | null = window.setTimeout(
    () => timeoutController.abort("Gemini /api/tts/stream timed out"),
    TTS_TIMEOUT_MS
  );
  robotSpeechTimers.push(firstByteTimer);

  try {
    const res = await fetch("/api/tts/stream", {
      method: "POST",
      headers: buildTtsRequestHeaders(),
      body: JSON.stringify({
        text: sentence,
        lang: targetLocale,
        voice: voiceName,
        pitch,
        rate: safeRate,
      }),
      signal: timeoutController.signal,
    });

    if (myGeneration !== speakGeneration) {
      clearFirstByteTimer();
      signal.removeEventListener("abort", onParentAbort);
      return "cancelled";
    }

    if (!res.ok) {
      clearFirstByteTimer();
      signal.removeEventListener("abort", onParentAbort);
      const detail = await readHttpErrorDetail(res);
      onErrorDetail?.(detail);
      console.warn("[Vexsa Voice] /api/tts/stream unavailable:", detail);
      return res.status === 404 || res.status === 400 ? "use-html-audio" : "failed";
    }

    const returnedVoice = (res.headers.get("X-TTS-Voice") || "").trim();
    if (
      returnedVoice &&
      returnedVoice.toLowerCase() !== voiceName.toLowerCase() &&
      !ACCEPTED_FEMALE_GEMINI_VOICES.has(returnedVoice.toLowerCase())
    ) {
      clearFirstByteTimer();
      signal.removeEventListener("abort", onParentAbort);
      const detail = `Unexpected TTS stream voice: ${returnedVoice}`;
      onErrorDetail?.(detail);
      console.warn("[Vexsa Voice]", detail);
      return "failed";
    }

    if (!res.body || typeof res.body.getReader !== "function") {
      clearFirstByteTimer();
      signal.removeEventListener("abort", onParentAbort);
      return "use-html-audio";
    }

    const headerRate = Number(res.headers.get("X-TTS-Sample-Rate"));
    const sampleRate = Number.isFinite(headerRate) && headerRate >= 8000 ? headerRate : 24000;
    const reader = res.body.getReader();
    const ENVELOPE_FPS = SPEECH_ENVELOPE_FPS;
    const samplesPerBucket = Math.max(1, Math.floor(sampleRate / ENVELOPE_FPS));
    const liveEnvelope: number[] = [];
    const liveVisemes: AvatarViseme[] = [];
    const rawPcmChunks: Uint8Array[] = [];
    let carryByte: number | null = null;
    let streamStartedAt = 0;
    let clockBaselineAtSchedule = 0;
    let nextStartTime = 0;
    let runningPeak = 0.22;
    let scheduledAny = false;
    let lastSource: AudioBufferSourceNode | null = null;
    let lastSyllablePeak = 0;

    const startLiveLipSync = () => {
      clearLipSyncLoop();
      const tick = () => {
        if (myGeneration !== speakGeneration) {
          emitMouthLevel(0);
          options.onAmplitude?.(0);
          return;
        }
        const elapsed = ctx.currentTime - streamStartedAt;
        if (elapsed < 0 || ctx.currentTime >= nextStartTime - 0.01) {
          emitMouthLevel(0);
          options.onAmplitude?.(0);
        } else {
          const sampled = sampleVisemeFrame(liveEnvelope, liveVisemes, elapsed, ENVELOPE_FPS);
          emitMouthLevel(sampled.level, sampled.viseme);
          options.onAmplitude?.(sampled.level);
          const now = performance.now();
          if (sampled.level > 0.42 && now - lastSyllablePeak > 150) {
            lastSyllablePeak = now;
            options.onBoundary?.();
          }
        }
        if (ctx.currentTime < nextStartTime + 0.06 || activeStreamSources.size > 0) {
          activeLipSyncRaf = window.requestAnimationFrame(tick);
        } else {
          emitMouthLevel(0);
          options.onAmplitude?.(0);
        }
      };
      activeLipSyncRaf = window.requestAnimationFrame(tick);
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (myGeneration !== speakGeneration) {
        void reader.cancel().catch(() => {});
        clearFirstByteTimer();
        signal.removeEventListener("abort", onParentAbort);
        stopActiveBufferSource();
        clearLipSyncLoop();
        return "cancelled";
      }
      if (!value || value.byteLength === 0) continue;
      clearFirstByteTimer();

      let bytes: Uint8Array;
      if (carryByte !== null) {
        bytes = new Uint8Array(value.byteLength + 1);
        bytes[0] = carryByte;
        bytes.set(value, 1);
        carryByte = null;
      } else {
        bytes = value;
      }

      if (bytes.byteLength % 2 === 1) {
        carryByte = bytes[bytes.byteLength - 1];
        bytes = bytes.subarray(0, bytes.byteLength - 1);
      }
      if (bytes.byteLength < 2) continue;

      rawPcmChunks.push(bytes.slice());
      const sampleCount = bytes.byteLength >> 1;
      const audioBuffer = ctx.createBuffer(1, sampleCount, sampleRate);
      const channel = audioBuffer.getChannelData(0);
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

      for (let i = 0; i < sampleCount; i++) {
        channel[i] = view.getInt16(i * 2, true) / 32768;
      }

      // Append live RMS + spectral viseme buckets for realistic synced articulation
      for (let start = 0; start < sampleCount; start += samplesPerBucket) {
        const end = Math.min(sampleCount, start + samplesPerBucket);
        const step = Math.max(1, Math.floor((end - start) / 48));
        let sumSq = 0;
        let diffSq = 0;
        let signFlips = 0;
        let prev = 0;
        let count = 0;
        for (let s = start; s < end; s += step) {
          const sample = channel[s];
          sumSq += sample * sample;
          if (count > 0) {
            const d = sample - prev;
            diffSq += d * d;
            if ((sample >= 0) !== (prev >= 0)) signFlips += 1;
          }
          prev = sample;
          count += 1;
        }
        const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
        const diffRms = count > 1 ? Math.sqrt(diffSq / (count - 1)) : 0;
        const zcr = count > 1 ? signFlips / (count - 1) : 0;
        runningPeak = Math.max(0.18, runningPeak * 0.996, rms);
        const open = shapeAcousticOpenLevel(rms, runningPeak * 0.88);
        liveEnvelope.push(open);
        liveVisemes.push(computeAcousticViseme(open, rms, diffRms, zcr));
      }

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.playbackRate.value = 1.0;
      source.connect(ctx.destination);
      activeStreamSources.add(source);
      source.onended = () => {
        activeStreamSources.delete(source);
        try {
          source.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      };

      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
      const startAt = Math.max(ctx.currentTime + 0.015, nextStartTime);
      if (!scheduledAny) {
        scheduledAny = true;
        streamStartedAt = startAt;
        clockBaselineAtSchedule = ctx.currentTime;
        options.onLoadingChange?.(false);
        if (!hasNotifiedStart.value || isFirstSentence) {
          hasNotifiedStart.value = true;
          options.onStart?.();
        }
        startLiveLipSync();
      }
      source.start(startAt);
      nextStartTime = startAt + audioBuffer.duration;
      lastSource = source;
    }

    clearFirstByteTimer();
    signal.removeEventListener("abort", onParentAbort);

    if (!scheduledAny || myGeneration !== speakGeneration) {
      clearLipSyncLoop();
      return myGeneration !== speakGeneration ? "cancelled" : "failed";
    }

    // Client TTS audio cache disabled.

    // Detect if AudioContext hardware clock froze (common on Android Chrome after power-saving toggle)
    let hardwareStalled = false;
    const finalSource = lastSource;
    const remainingMs = Math.max(0, Math.ceil((nextStartTime - ctx.currentTime) * 1000));
    if (finalSource && activeStreamSources.has(finalSource) && remainingMs > 10) {
      await new Promise<void>((resolve) => {
        let done = false;
        let stallCheckTimer: number | null = null;
        const finish = () => {
          if (done) return;
          done = true;
          window.clearTimeout(timer);
          if (stallCheckTimer !== null) window.clearTimeout(stallCheckTimer);
          resolve();
        };
        const prevEnded = finalSource.onended;
        finalSource.onended = (ev) => {
          prevEnded?.call(finalSource, ev);
          finish();
        };
        stallCheckTimer = window.setTimeout(() => {
          if (!done && myGeneration === speakGeneration && ctx.currentTime <= clockBaselineAtSchedule + 0.01) {
            hardwareStalled = true;
            stopActiveBufferSource();
            resetDeadAudioContext();
            finish();
          }
        }, 550);
        robotSpeechTimers.push(stallCheckTimer);
        const timer = window.setTimeout(finish, remainingMs + 1500);
        robotSpeechTimers.push(timer);
      });
    }

    clearLipSyncLoop();
    emitMouthLevel(0);
    options.onAmplitude?.(0);
    if (hardwareStalled && myGeneration === speakGeneration) {
      return "use-html-audio";
    }
    return myGeneration === speakGeneration ? "ended" : "cancelled";
  } catch (err) {
    clearFirstByteTimer();
    signal.removeEventListener("abort", onParentAbort);
    stopActiveBufferSource();
    clearLipSyncLoop();
    if (signal.aborted || myGeneration !== speakGeneration) {
      return "cancelled";
    }
    const detail =
      typeof timeoutController.signal.reason === "string"
        ? timeoutController.signal.reason
        : err instanceof Error
          ? err.message
          : typeof err === "string"
            ? err
            : "Gemini voice stream error";
    onErrorDetail?.(detail);
    return "failed";
  }
}

const MALE_TTS_VOICE_PATTERN =
  /\b(male|david|mark|george|daniel|alex|fred|tom|oliver|james|john|paul|richard|bruce|ralph|albert|arthur|gordon|lee|aaron|nicky|tarik|majed|maged|omar|hamed|naayf|shakir|bassel|muhammad|ahmed|ali|thomas|mathieu|nicolas|henri|remy|antoine|jean|pierre|lucas)\b/i;

const FEMALE_TTS_VOICE_PATTERN =
  /\b(female|samantha|victoria|karen|moira|tessa|fiona|veena|zira|hazel|susan|aria|jenny|ava|emma|allison|amelie|audrey|aurelie|celine|charlotte|julie|marie|denise|salma|laila|layla|hoda|zariyah|fatima|amira|nora|mariam|rania|rana|sara|sarah|yasmin|yasmine|mena|aisha|reem|mona)\b/i;

function buildFemaleFallbackVoiceCandidates(
  voices: SpeechSynthesisVoice[],
  targetLocale: string,
  text: string
): Array<SpeechSynthesisVoice | null> {
  const norm = targetLocale.replace("_", "-").toLowerCase();
  const baseLang = norm.split("-")[0] || "en";
  const hasArabicText = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);

  const isExactLang = (v: SpeechSynthesisVoice) =>
    v.lang.replace("_", "-").toLowerCase() === norm;
  const isBaseLang = (v: SpeechSynthesisVoice) =>
    v.lang.replace("_", "-").toLowerCase().startsWith(baseLang);
  const isGoogle = (v: SpeechSynthesisVoice) => /google/i.test(v.name);
  const isNotMale = (v: SpeechSynthesisVoice) => !MALE_TTS_VOICE_PATTERN.test(v.name);
  const isFemale = (v: SpeechSynthesisVoice) =>
    FEMALE_TTS_VOICE_PATTERN.test(v.name) ||
    (isGoogle(v) && isNotMale(v));

  const scoreVoice = (v: SpeechSynthesisVoice): number => {
    let score = 0;
    if (isExactLang(v)) score += 120;
    else if (isBaseLang(v)) score += 90;
    else if (v.lang.toLowerCase().startsWith("en")) score += 10;
    // Prefer localService voices slightly higher than cloud voices to avoid Chrome synthesis-failed
    if (v.localService) score += 35;
    if (FEMALE_TTS_VOICE_PATTERN.test(v.name)) score += 45;
    if (isFemale(v)) score += 20;
    if (isGoogle(v)) score += 15;
    if (!isNotMale(v)) score -= 150;
    return score;
  };

  const langMatches = voices.filter((v) => isExactLang(v) || isBaseLang(v));
  const nonMaleLang = langMatches.filter(isNotMale);

  const ordered: Array<SpeechSynthesisVoice | null> = [];
  const pushUnique = (v: SpeechSynthesisVoice | null) => {
    if (v === null) {
      if (!ordered.includes(null)) ordered.push(null);
      return;
    }
    if (!ordered.some((existing) => existing && existing.voiceURI === v.voiceURI && existing.name === v.name)) {
      ordered.push(v);
    }
  };

  const matchingPool =
    nonMaleLang.length > 0
      ? nonMaleLang
      : langMatches.length > 0
        ? langMatches
        : !hasArabicText
          ? voices.filter(isNotMale)
          : [];

  const sortedMatching = matchingPool.slice().sort((a, b) => scoreVoice(b) - scoreVoice(a));
  // 1. Best matching local voice (if any) + best Google/remote voice
  const bestLocal = sortedMatching.find((v) => v.localService);
  const bestRemote = sortedMatching.find((v) => !v.localService);
  if (bestLocal) pushUnique(bestLocal);
  if (bestRemote) pushUnique(bestRemote);
  if (sortedMatching[0]) pushUnique(sortedMatching[0]);

  // 2. Always include OS default (`null` voice) so browser/OS chooses its native engine cleanly
  pushUnique(null);

  return ordered;
}

function speakWithFemaleGoogleFallback(
  text: string,
  targetLocale: string,
  rate: number,
  myGeneration: number,
  options: RobotSpeechOptions,
  geminiFailureReason?: string
): boolean {
  if (typeof window === "undefined" || myGeneration !== speakGeneration) {
    return false;
  }

  // 1. Inside native Android APK: use Android native TextToSpeech engine via WebView bridge
  try {
    const nativeBridge = (window as unknown as {
      VexsaAndroid?: {
        isNativeAndroid?: () => boolean;
        ensureAudioUnmuted?: () => void;
        speakFallbackTts?: (msg: string, lang: string) => boolean;
      };
    }).VexsaAndroid;
    const isApp = Boolean(
      nativeBridge?.isNativeAndroid?.() ||
      /VexsaAndroidApp/i.test(navigator.userAgent || "")
    );
    if (isApp && typeof nativeBridge?.speakFallbackTts === "function") {
      nativeBridge.ensureAudioUnmuted?.();
      const started = nativeBridge.speakFallbackTts(text, targetLocale);
      if (started) {
        options.onLoadingChange?.(false);
        options.onVoiceUsed?.("Google TTS");
        options.onStart?.();
        const estimatedMs = Math.min(25_000, Math.max(2000, text.length * 90));
        let pulseStep = 0;
        const pulseTimer = window.setInterval(() => {
          if (myGeneration !== speakGeneration) {
            window.clearInterval(pulseTimer);
            return;
          }
          pulseStep += 1;
          const level = 0.25 + Math.abs(Math.sin(pulseStep * 0.85)) * 0.45;
          emitMouthLevel(level);
          options.onAmplitude?.(level);
        }, 120);
        robotSpeechTimers.push(pulseTimer as unknown as number);
        const doneTimer = window.setTimeout(() => {
          window.clearInterval(pulseTimer);
          if (myGeneration === speakGeneration) {
            emitMouthLevel(0);
            options.onAmplitude?.(0);
            options.onEnd?.(true);
          }
        }, estimatedMs);
        robotSpeechTimers.push(doneTimer);
        return true;
      }
    }
  } catch (err) {
    console.warn("[Vexsa Voice] Android native fallback TTS call failed:", err);
  }

  // 2. Web / PWA / Desktop / Mobile Browser: female Google / OS SpeechSynthesis voice with multi-attempt retry
  try {
    if (typeof window.speechSynthesis === "undefined" || typeof SpeechSynthesisUtterance === "undefined") {
      console.warn("[Vexsa Voice] window.speechSynthesis is unavailable in this browser.");
      return false;
    }
    const synth = window.speechSynthesis;
    const wasBusy = Boolean(synth.speaking || synth.pending);
    if (wasBusy) {
      try {
        synth.cancel();
      } catch {
        // Ignore cancel errors
      }
    }
    try {
      if (typeof synth.resume === "function") synth.resume();
    } catch {
      // Ignore resume errors
    }

    // Remote Chrome Google TTS fails on long (>180 chars) strings; keep fallback concise & clean
    const safeFallbackText = truncateTextForTts(text, 180) || text.slice(0, 180);

    let finished = false;
    let started = false;
    let pulseTimer: number | null = null;
    let safetyTimer: number | null = null;
    let startCheckTimer: number | null = null;

    const clearTimers = () => {
      if (startCheckTimer !== null) {
        window.clearTimeout(startCheckTimer);
        startCheckTimer = null;
      }
      if (pulseTimer !== null) {
        window.clearInterval(pulseTimer);
        pulseTimer = null;
      }
      if (safetyTimer !== null) {
        window.clearTimeout(safetyTimer);
        safetyTimer = null;
      }
    };

    const cleanup = (completed: boolean, errMsg?: string) => {
      if (finished) return;
      finished = true;
      clearTimers();
      if (myGeneration === speakGeneration) {
        options.onLoadingChange?.(false);
        emitMouthLevel(0);
        options.onAmplitude?.(0);
        if (errMsg) {
          console.warn("[Vexsa Voice] Google TTS fallback unavailable:", errMsg);
        }
        options.onEnd?.(completed);
      }
    };

    const markStarted = () => {
      if (started || finished || myGeneration !== speakGeneration) return;
      started = true;
      if (startCheckTimer !== null) {
        window.clearTimeout(startCheckTimer);
        startCheckTimer = null;
      }
      options.onLoadingChange?.(false);
      options.onVoiceUsed?.("Google TTS");
      options.onStart?.();
      let step = 0;
      pulseTimer = window.setInterval(() => {
        if (finished || myGeneration !== speakGeneration) {
          if (pulseTimer !== null) window.clearInterval(pulseTimer);
          return;
        }
        step += 1;
        const level = 0.25 + Math.abs(Math.sin(step * 0.9)) * 0.45;
        emitMouthLevel(level);
        options.onAmplitude?.(level);
      }, 120);
      robotSpeechTimers.push(pulseTimer);
    };

    if (geminiFailureReason) {
      console.warn("[Vexsa Voice] Silent fallback triggered:", sanitizeVoiceErrorMessage(geminiFailureReason));
    }

    const maxWaitMs = Math.min(30_000, Math.max(5500, safeFallbackText.length * 140));
    safetyTimer = window.setTimeout(() => cleanup(true), maxWaitMs);
    robotSpeechTimers.push(safetyTimer);

    const runAttempt = (candidates: Array<SpeechSynthesisVoice | null>, idx: number) => {
      if (finished || myGeneration !== speakGeneration) return;
      const candidate = candidates[idx] ?? null;
      const utterance = new SpeechSynthesisUtterance(safeFallbackText);
      if (candidate) {
        utterance.voice = candidate;
        utterance.lang = candidate.lang || targetLocale;
      } else {
        utterance.lang = targetLocale;
      }
      utterance.pitch = 1.0;
      utterance.rate = Number.isFinite(rate) ? Math.min(1.0, Math.max(0.85, rate + 0.05)) : 0.95;
      utterance.volume = 1.0;

      utterance.onstart = () => {
        markStarted();
      };

      utterance.onend = () => {
        cleanup(true);
      };

      utterance.onerror = (ev) => {
        const code = (ev as { error?: string } | undefined)?.error || "unknown";
        if (code === "canceled" || code === "interrupted") {
          return;
        }
        if (startCheckTimer !== null) {
          window.clearTimeout(startCheckTimer);
          startCheckTimer = null;
        }
        if (!started && idx + 1 < candidates.length && myGeneration === speakGeneration && !finished) {
          const retryId = window.setTimeout(() => runAttempt(candidates, idx + 1), 60);
          robotSpeechTimers.push(retryId);
          return;
        }
        cleanup(false, `Browser Google TTS unavailable (${code})`);
      };

      try {
        synth.speak(utterance);
        startCheckTimer = window.setTimeout(() => {
          if (finished || started || myGeneration !== speakGeneration) return;
          if (synth.speaking || synth.pending) {
            markStarted();
            return;
          }
          if (idx + 1 < candidates.length) {
            try {
              synth.cancel();
            } catch {
              // Ignore cancel errors
            }
            const retryId = window.setTimeout(() => runAttempt(candidates, idx + 1), 60);
            robotSpeechTimers.push(retryId);
            return;
          }
          cleanup(false, "Browser voice synthesis produced no audio output");
        }, 1100);
        robotSpeechTimers.push(startCheckTimer);
      } catch (err) {
        if (idx + 1 < candidates.length) {
          const retryId = window.setTimeout(() => runAttempt(candidates, idx + 1), 60);
          robotSpeechTimers.push(retryId);
          return;
        }
        cleanup(
          false,
          err instanceof Error ? err.message : "Failed to start browser speech synthesis"
        );
      }
    };

    const startWithVoices = () => {
      if (finished || myGeneration !== speakGeneration) return;
      const voices = synth.getVoices();
      const candidates = buildFemaleFallbackVoiceCandidates(voices, targetLocale, safeFallbackText);
      runAttempt(candidates, 0);
    };

    const initialVoices = synth.getVoices();
    if (initialVoices.length === 0) {
      // Chrome populates getVoices() asynchronously on first query; wait briefly once
      const loadId = window.setTimeout(startWithVoices, wasBusy ? 110 : 90);
      robotSpeechTimers.push(loadId);
    } else if (wasBusy) {
      const delayId = window.setTimeout(startWithVoices, 55);
      robotSpeechTimers.push(delayId);
    } else {
      startWithVoices();
    }
    return true;
  } catch (err) {
    console.warn("[Vexsa Voice] Browser Google TTS fallback exception:", err);
    return false;
  }
}

/**
 * Speaks Vexsa's latest reply using Google Gemini TTS voice "Leda" (default),
 * automatically falling back to a female Google TTS voice and reporting the error if Leda fails.
 */
export function speakWithRobotVoice(
  text: string,
  options: RobotSpeechOptions = {}
): void {
  if (typeof window === "undefined") {
    options.onEnd?.(false);
    return;
  }

  if (options.userInitiated) {
    unlockSpeechSynthesis(true);
  }

  // Always stop & dispose previous playback/request immediately before starting a new one
  stopSpeaking();

  const cleanText = truncateTextForTts(text, MAX_TTS_CHARS);
  if (!cleanText) {
    options.onLoadingChange?.(false);
    options.onEnd?.(false);
    return;
  }

  const myGeneration = speakGeneration;

  // Never trigger TTS audio before the user's first tap (browsers block autoplay)
  if (!userHasInteracted && !options.userInitiated) {
    pendingBlockedResume = () => {
      speakWithRobotVoice(cleanText, options);
    };
    options.onLoadingChange?.(false);
    options.onBlocked?.();
    return;
  }
  userHasInteracted = true;

  const speechPref = loadSpeechLanguagePreference();
  const targetLocale =
    speechPref !== "auto"
      ? speechPref
      : detectCoreSpeechLocale(cleanText) ||
        options.lang ||
        detectUserMessageSpeechLocale(cleanText, options.userText || "");
  const selectedVoice = normalizeGeminiVoice(options.voice ?? loadVoicePreference());
  const pitch = options.pitch ?? ROBOT_VOICE_PITCH;
  const rate = options.rate ?? ROBOT_VOICE_RATE;

  const controller = new AbortController();
  activeAbortController = controller;

  // Always generate a fresh voice (no client TTS clip cache).
  cachedSpeechClips.clear();
  const cachedClip: CachedSpeechClip | null = null;
  const words = cleanText.split(/\s+/).filter(Boolean);
  const hasNotifiedStart = { value: false };
  let timedOutBeforePlay = false;
  let fallbackTriggered = false;
  let lastGeminiFailure = "";

  const runFallbackOnce = (reasonOverride?: string): boolean => {
    if (fallbackTriggered || myGeneration !== speakGeneration || hasNotifiedStart.value) {
      return false;
    }
    fallbackTriggered = true;
    const rawReason =
      reasonOverride ||
      lastGeminiFailure ||
      `${selectedVoice} TTS unavailable`;
    const reason = sanitizeVoiceErrorMessage(rawReason);
    console.warn("[Vexsa Voice] Falling back silently to Google TTS:", reason);
    const ok = speakWithFemaleGoogleFallback(
      cleanText,
      targetLocale,
      rate,
      myGeneration,
      options,
      reason
    );
    if (!ok && myGeneration === speakGeneration) {
      options.onLoadingChange?.(false);
      emitMouthLevel(0);
      options.onAmplitude?.(0);
      options.onEnd?.(false);
    }
    return ok;
  };

  options.onLoadingChange?.(!cachedClip);

  // Hard deadline before playback begins — falls back silently to Google TTS
  const deadlineTimer = window.setTimeout(() => {
    if (myGeneration !== speakGeneration || hasNotifiedStart.value) return;
    timedOutBeforePlay = true;
    try {
      controller.abort(`TTS timed out after ${TTS_TIMEOUT_MS}ms`);
    } catch {
      // Ignore abort errors
    }
    if (activeAbortController === controller) {
      activeAbortController = null;
    }
    disposeActiveCloudAudio();
    stopActiveBufferSource();
    runFallbackOnce(lastGeminiFailure || `TTS timed out after ${TTS_TIMEOUT_MS}ms`);
  }, TTS_TIMEOUT_MS);
  robotSpeechTimers.push(deadlineTimer);

  const clearDeadline = () => {
    window.clearTimeout(deadlineTimer);
  };

  void (async () => {
    try {
      // 1. Instant replay from client cache (native MediaPlayer on Android APK, HTMLAudio/WebAudio on web)
      if (cachedClip) {
        clearDeadline();
        options.onLoadingChange?.(false);
        const nativeOutcome = await tryPlayGeminiWavViaAndroidNative(
          cachedClip,
          words,
          myGeneration,
          true,
          {
            ...options,
            onStart: () => {
              clearDeadline();
              options.onStart?.();
            },
          },
          hasNotifiedStart
        );
        if (nativeOutcome !== "failed") {
          if (activeAbortController === controller) activeAbortController = null;
          if (myGeneration === speakGeneration) {
            options.onLoadingChange?.(false);
            emitMouthLevel(0);
            options.onAmplitude?.(0);
            options.onEnd?.(nativeOutcome === "ended");
          }
          return;
        }
        const outcome = await playSingleClipPromise(
          cachedClip,
          words,
          rate,
          myGeneration,
          true,
          {
            ...options,
            onStart: () => {
              clearDeadline();
              options.onStart?.();
            },
          },
          hasNotifiedStart
        );
        if (outcome === "blocked" && myGeneration === speakGeneration) {
          if (!runFallbackOnce("Browser blocked cached audio playback")) {
            pendingBlockedResume = () => speakWithRobotVoice(cleanText, options);
            options.onBlocked?.();
          }
          return;
        }
        if (activeAbortController === controller) activeAbortController = null;
        if (myGeneration === speakGeneration) {
          options.onLoadingChange?.(false);
          emitMouthLevel(0);
          options.onAmplitude?.(0);
          options.onEnd?.(outcome === "ended");
        }
        return;
      }

      // 2. Single-request TTS synthesis (/api/tts -> Azure MP3 or optional Aoede WAV, no sentence splitting)
      if (!controller.signal.aborted && !timedOutBeforePlay) {
        const unary = await fetchSulafatSentenceOnce(
          cleanText,
          targetLocale,
          selectedVoice,
          pitch,
          rate,
          controller.signal
        );
        if (unary.errorDetail) {
          lastGeminiFailure = unary.errorDetail;
        }
        if (timedOutBeforePlay) {
          clearDeadline();
          if (activeAbortController === controller) activeAbortController = null;
          return;
        }
        if (myGeneration !== speakGeneration) {
          clearDeadline();
          if (activeAbortController === controller) activeAbortController = null;
          return;
        }
        if (unary.clip) {
          clearDeadline();
          options.onLoadingChange?.(false);
          const actualVoiceLabel =
            unary.clip.voiceLabel || formatVoiceDisplayLabel(selectedVoice);
          const nativeOutcome = await tryPlayGeminiWavViaAndroidNative(
            unary.clip,
            words,
            myGeneration,
            true,
            {
              ...options,
              onStart: () => {
                clearDeadline();
                options.onVoiceUsed?.(actualVoiceLabel);
                options.onStart?.();
              },
            },
            hasNotifiedStart
          );
          if (nativeOutcome !== "failed") {
            if (activeAbortController === controller) activeAbortController = null;
            if (myGeneration === speakGeneration) {
              options.onLoadingChange?.(false);
              emitMouthLevel(0);
              options.onAmplitude?.(0);
              options.onEnd?.(nativeOutcome === "ended");
            }
            return;
          }
          const outcome = await playSingleClipPromise(
            unary.clip,
            words,
            rate,
            myGeneration,
            true,
            {
              ...options,
              onStart: () => {
                clearDeadline();
                options.onVoiceUsed?.(actualVoiceLabel);
                options.onStart?.();
              },
            },
            hasNotifiedStart
          );
          if (outcome === "blocked" && myGeneration === speakGeneration) {
            if (!runFallbackOnce("Browser blocked HTMLAudioElement playback")) {
              pendingBlockedResume = () => speakWithRobotVoice(cleanText, options);
              options.onBlocked?.();
            }
            return;
          }
          if (activeAbortController === controller) activeAbortController = null;
          if (myGeneration === speakGeneration) {
            options.onLoadingChange?.(false);
            emitMouthLevel(0);
            options.onAmplitude?.(0);
            options.onEnd?.(outcome === "ended");
          }
          return;
        }
      }

      // 3. Server TTS unavailable or failed -> show real error message on screen
      clearDeadline();
      if (activeAbortController === controller) activeAbortController = null;
      if (myGeneration === speakGeneration) {
        options.onLoadingChange?.(false);
        emitMouthLevel(0);
        options.onAmplitude?.(0);
        const errDetail = lastGeminiFailure || "Gemini TTS server request failed.";
        options.onError?.(errDetail);
      }
    } catch (err) {
      clearDeadline();
      if (activeAbortController === controller) activeAbortController = null;
      if (myGeneration === speakGeneration) {
        options.onLoadingChange?.(false);
        emitMouthLevel(0);
        options.onAmplitude?.(0);
        const msg = err instanceof Error ? err.message : "TTS error";
        options.onError?.(msg);
      }
    }
  })();
}

/**
 * Primary speech entry point defaulting to Google Gemini TTS voice "Leda",
 * with automatic female Google TTS fallback and error reporting.
 */
export function speak(text: string, options: RobotSpeechOptions = {}): void {
  speakWithRobotVoice(text, {
    voice: options.voice ?? DEFAULT_GEMINI_VOICE,
    ...options,
  });
}

/**
 * Speaks Vexsa's reply using Google Gemini TTS voice "Leda" (default),
 * falling back to a female Google TTS voice if Gemini fails or times out.
 */
export function speakWithSulafat(
  text: string,
  options: RobotSpeechOptions = {}
): void {
  speak(text, options);
}

export function speakReply(text: string, onDone?: () => void): void {
  speak(text, {
    lang: detectTextLangHint(text),
    pitch: VOICE_PITCH,
    rate: VOICE_RATE,
    onEnd: () => onDone?.(),
  });
}
