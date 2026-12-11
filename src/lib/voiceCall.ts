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

export const FIXED_MULTILINGUAL_VOICE = "Zephyr";
export const VOICE_PITCH = 1.1;
export const VOICE_RATE = 1.0;
export const ROBOT_VOICE_PITCH = 1.1;
export const ROBOT_VOICE_RATE = 1.0;

export const SPEECH_LANG_STORAGE_KEY = "vexsa_speech_language_v1";
export const VOICE_LANG_CHANGED_EVENT = "vexsa-speech-lang-changed";
const LEGACY_SAVED_VOICE_KEY = "vexsa_selected_voice_uri_v1";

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

const FEMALE_FALLBACK_CUE_RE =
  /salma|zari|zariyah|fatima|fatma|amina|laila|layla|leila|rana|hoda|mariam|amira|nour|noura|noor|jamila|sara|hana|yasmin|yasmeen|maha|nada|samira|reem|dalia|dina|salwa|mona|zeina|hala|iman|farah|yara|aya|heba|samar|suha|zahra|khadija|aisha|esraa|سلمى|مريم|ليلى|فاطمة|زارية|هدى|رنا|أمينة|نور|سارة|حلا|ياسمين|ar-xa-x-(?:arz|arc|arf)|aria|jenny|sonia|libby|samantha|victoria|karen|moira|tessa|fiona|ava|allison|susan|zira|eva|nicky|shelley|sandy|flo|kathy|catherine|claire|amelie|amélie|audrey|aurelie|aurélie|denise|julie|hortense|celine|céline|virginie|marie|lea|léa|elena|helena|monica|mónica|paulina|laura|elvira|lucia|lucía|conchita|marisol|sofia|sofía|carmen|sabine|anna|petra|katja|amala|hedda|marlene|vicki|steffi|claudia|linda|hazel|emma|olivia|michelle|natasha|female|woman|girl|أنثى/i;
const MALE_EXCLUSION_RE =
  /andrew|christopher|brian|guy|david|mark|daniel|george|alex|aaron|arthur|thomas|ryan|liam|james|fred|ralph|albert|bruce|junior|hamed|shakir|maged|majed|tarik|tariq|naayf|omar|rami|khaled|hassan|bassel|fahd|fahed|faizal|jamal|laith|moaz|abdullah|salman|hamdan|youssef|karim|waleed|samir|mahmoud|شاكر|حامد|ماجد|طارق|نايف|عمر|خالد|ar-xa-x-(?:ard|are)|henri|nicolas|paul|pierre|jacques|alvaro|álvaro|jorge|diego|carlos|juan|pablo|enrique|conrad|stefan|markus|martin|hans|klaus|yannick|florian|reed|rocko|eddy|grandpa|\bmale\b|ذكر/i;
const GOOGLE_VOICE_RE = /\bgoogle\b/i;
const GOOGLE_ARABIC_VOICE_RE = /google.*(?:arabic|العربية|\bar\b)/i;
const TOP_NATURAL_ARABIC_FEMALE_RE =
  /salma|zariyah|mariam|laila|layla|rana|amira|fatima|amina|noura|sara|hoda|zeina|dalia|farah|سلمى|مريم|ليلى/i;
const NEURAL_NATURAL_RE = /\b(?:natural|neural|wavenet|chirp|studio)\b/i;
const HIGH_QUALITY_VOICE_RE = /\b(?:online|enhanced|premium|siri|hd)\b/i;
const NETWORK_VOICE_RE = /[-_\s]network\b/i;
const LOW_QUALITY_VOICE_RE = /\b(?:espeak|festival|compact|pico|flite|mbrola|eloquence)\b/i;

let sharedAudioCtx: AudioContext | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
const activeStreamSources = new Set<AudioBufferSourceNode>();
let sharedCloudAudio: HTMLAudioElement | null = null;
let userHasInteracted = false;
let htmlAudioUnlocked = false;
let isUnlockingHtmlAudio = false;
let globalUnlockInstalled = false;
let voiceWarmupStarted = false;
let pendingBlockedResume: (() => void) | null = null;
let activeBlobUrl: string | null = null;
interface CachedSpeechClip {
  buffer: ArrayBuffer;
  mimeType: string;
  blobUrl: string;
  envelope: number[];
}
const MAX_CLIENT_CLIP_CACHE = 30;
const cachedSpeechClips = new Map<string, CachedSpeechClip>();
const inFlightClipFetches = new Map<string, Promise<CachedSpeechClip | null>>();
let activeAbortController: AbortController | null = null;
let activeLipSyncRaf: number | null = null;
let robotSpeechTimers: number[] = [];
let speakGeneration = 0;
let currentMouthLevel = 0;
const mouthLevelListeners = new Set<(level: number) => void>();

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

function emitMouthLevel(level: number): void {
  const clamped = level <= 0.005 ? 0 : Math.min(1, level);
  currentMouthLevel = clamped;
  for (const listener of mouthLevelListeners) {
    listener(clamped);
  }
}

export function subscribeRobotMouthLevel(listener: (level: number) => void): () => void {
  mouthLevelListeners.add(listener);
  listener(currentMouthLevel);
  return () => {
    mouthLevelListeners.delete(listener);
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

function extractWavAmplitudeEnvelope(buffer: ArrayBuffer, fps = 24): number[] {
  if (buffer.byteLength < 44) return [];
  const view = new DataView(buffer);
  const riff =
    String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  const wave =
    String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
  if (riff !== "RIFF" || wave !== "WAVE") return [];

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

  if (dataOffset < 0 || dataSize <= 0 || bitsPerSample !== 16) return [];

  const bytesPerFrame = numChannels * 2;
  const totalSamples = Math.floor(dataSize / bytesPerFrame);
  const samplesPerBucket = Math.max(1, Math.floor(sampleRate / fps));
  const bucketCount = Math.ceil(totalSamples / samplesPerBucket);
  const rawLevels: number[] = new Array(bucketCount);
  let peak = 0.001;

  for (let b = 0; b < bucketCount; b++) {
    const startSample = b * samplesPerBucket;
    const endSample = Math.min(totalSamples, startSample + samplesPerBucket);
    let sumSq = 0;
    let count = 0;
    const step = Math.max(1, Math.floor((endSample - startSample) / 64));
    for (let s = startSample; s < endSample; s += step) {
      const bytePos = dataOffset + s * bytesPerFrame;
      if (bytePos + 1 >= buffer.byteLength) break;
      const sample = view.getInt16(bytePos, true) / 32768;
      sumSq += sample * sample;
      count += 1;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    rawLevels[b] = rms;
    if (rms > peak) peak = rms;
  }

  // Soft-compress so everyday conversational syllables open Vexsa's mouth expressively
  const normBase = Math.max(peak * 0.78, 0.04);
  return rawLevels.map((val) => {
    const normalized = Math.min(1, val / normBase);
    return normalized < 0.08 ? 0 : Math.pow(normalized, 0.72);
  });
}

function extractAudioBufferEnvelope(audioBuffer: AudioBuffer, fps = 24): number[] {
  if (!audioBuffer || audioBuffer.length === 0 || audioBuffer.numberOfChannels === 0) {
    return [];
  }
  const channel = audioBuffer.getChannelData(0);
  const sampleRate = Math.max(8000, audioBuffer.sampleRate || 24000);
  const samplesPerBucket = Math.max(1, Math.floor(sampleRate / fps));
  const bucketCount = Math.ceil(channel.length / samplesPerBucket);
  const rawLevels: number[] = new Array(bucketCount);
  let peak = 0.001;

  for (let b = 0; b < bucketCount; b++) {
    const startSample = b * samplesPerBucket;
    const endSample = Math.min(channel.length, startSample + samplesPerBucket);
    const step = Math.max(1, Math.floor((endSample - startSample) / 64));
    let sumSq = 0;
    let count = 0;
    for (let s = startSample; s < endSample; s += step) {
      const sample = channel[s];
      sumSq += sample * sample;
      count += 1;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    rawLevels[b] = rms;
    if (rms > peak) peak = rms;
  }

  const normBase = Math.max(peak * 0.78, 0.04);
  return rawLevels.map((val) => {
    const normalized = Math.min(1, val / normBase);
    return normalized < 0.08 ? 0 : Math.pow(normalized, 0.72);
  });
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
  } catch {
    // Ignore storage errors
  }
}

export function loadSpeechLanguagePreference(): string {
  if (typeof window === "undefined") return "auto";
  try {
    const raw = localStorage.getItem(SPEECH_LANG_STORAGE_KEY)?.trim();
    if (raw && WORLD_SPEECH_LANGUAGES.some((item) => item.code === raw)) {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return "auto";
}

export function saveSpeechLanguagePreference(code: string): void {
  if (typeof window === "undefined") return;
  const normalized = WORLD_SPEECH_LANGUAGES.some((item) => item.code === code)
    ? code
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
  if (uiLang === "ar") {
    return "ar-EG";
  }
  if (typeof navigator !== "undefined" && navigator.language) {
    if (navigator.language.toLowerCase().startsWith("ar")) {
      return "ar-EG";
    }
    return navigator.language;
  }
  const localeMap: Record<Language, string> = {
    ar: "ar-EG",
    en: "en-US",
    fr: "fr-FR",
    es: "es-ES",
    de: "de-DE",
    pt: "pt-BR",
    it: "it-IT",
    tr: "tr-TR",
  };
  return localeMap[uiLang] ?? "ar-EG";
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

function getOrCreateCloudAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  if (!sharedCloudAudio) {
    sharedCloudAudio = new Audio();
    sharedCloudAudio.setAttribute("playsinline", "true");
    sharedCloudAudio.setAttribute("webkit-playsinline", "true");
    sharedCloudAudio.preload = "auto";
  }
  return sharedCloudAudio;
}

function isBlobUrlCached(url: string): boolean {
  for (const clip of cachedSpeechClips.values()) {
    if (clip.blobUrl === url) return true;
  }
  return false;
}

function revokeActiveBlobUrl(): void {
  if (activeBlobUrl && !isBlobUrlCached(activeBlobUrl)) {
    try {
      URL.revokeObjectURL(activeBlobUrl);
    } catch {
      // Ignore revoke errors
    }
  }
  activeBlobUrl = null;
}

function setCachedSpeechClip(
  key: string,
  buffer: ArrayBuffer,
  mimeType: string,
  blobUrl: string,
  envelope: number[]
): void {
  const existing = cachedSpeechClips.get(key);
  if (existing && existing.blobUrl !== blobUrl) {
    try {
      URL.revokeObjectURL(existing.blobUrl);
    } catch {
      // Ignore revoke errors
    }
    cachedSpeechClips.delete(key);
  }
  cachedSpeechClips.set(key, { buffer, mimeType, blobUrl, envelope });
  while (cachedSpeechClips.size > MAX_CLIENT_CLIP_CACHE) {
    const oldestKey = cachedSpeechClips.keys().next().value;
    if (oldestKey === undefined) break;
    const evicted = cachedSpeechClips.get(oldestKey);
    cachedSpeechClips.delete(oldestKey);
    if (evicted && evicted.blobUrl !== activeBlobUrl) {
      try {
        URL.revokeObjectURL(evicted.blobUrl);
      } catch {
        // Ignore revoke errors
      }
    }
  }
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
 * Warms up the reusable audio player and server-side singleton Gemini Zephyr TTS client
 * once when the page opens (plays no sound and consumes zero TTS quota).
 */
export function warmupZephyrVoice(): void {
  if (typeof window === "undefined" || voiceWarmupStarted) return;
  voiceWarmupStarted = true;
  getOrCreateCloudAudio();
  void fetch("/api/tts/warmup", { method: "GET", cache: "no-store" }).catch(() => {
    // Retry warm-up silently only if the initial network request failed
    voiceWarmupStarted = false;
  });
}

export function unlockSpeechSynthesis(): void {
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

  // 2. Unlock shared HTMLAudioElement unmuted (quiet volume) without wiping active playback
  try {
    const audio = getOrCreateCloudAudio();
    if (audio && !htmlAudioUnlocked && !isUnlockingHtmlAudio && audio.paused) {
      isUnlockingHtmlAudio = true;
      audio.muted = false;
      audio.volume = 0.001;
      audio.src = SILENT_UNLOCK_WAV;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        void playPromise
          .then(() => {
            htmlAudioUnlocked = true;
            isUnlockingHtmlAudio = false;
            if (audio.src === SILENT_UNLOCK_WAV) {
              audio.pause();
            }
            audio.volume = 1;
          })
          .catch(() => {
            isUnlockingHtmlAudio = false;
            audio.volume = 1;
          });
      } else {
        htmlAudioUnlocked = true;
        isUnlockingHtmlAudio = false;
        audio.volume = 1;
      }
    }
  } catch {
    isUnlockingHtmlAudio = false;
  }

  // 3. If a voice clip was waiting for the user's first tap, immediately resume it inside this gesture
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
      if (sharedAudioCtx.state === "suspended") {
        void sharedAudioCtx.resume().catch(() => {});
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
  clearRobotSpeechTimers();
  stopActiveBufferSource();

  if (activeAbortController) {
    try {
      activeAbortController.abort();
    } catch {
      // Ignore abort errors
    }
    activeAbortController = null;
  }

  // Never call removeAttribute("src") or load() here — doing so breaks mobile Chrome's gesture unlock
  if (sharedCloudAudio) {
    isUnlockingHtmlAudio = false;
    try {
      sharedCloudAudio.onplaying = null;
      sharedCloudAudio.onended = null;
      sharedCloudAudio.onerror = null;
      if (!sharedCloudAudio.paused) {
        sharedCloudAudio.pause();
      }
      if (sharedCloudAudio.currentTime > 0) {
        sharedCloudAudio.currentTime = 0;
      }
      sharedCloudAudio.volume = 1;
    } catch {
      // Ignore pause/reset errors
    }
  }

  revokeActiveBlobUrl();

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore cancel errors
    }
  }
}

function waitForDeviceVoicesFallback(timeoutMs = 1000): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return Promise.resolve([]);
  }
  const immediate = window.speechSynthesis.getVoices();
  if (immediate && immediate.length > 0) {
    return Promise.resolve(immediate);
  }
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      window.speechSynthesis.removeEventListener?.("voiceschanged", onChanged);
      resolve(window.speechSynthesis.getVoices() || []);
    };
    const onChanged = () => {
      if ((window.speechSynthesis.getVoices() || []).length > 0) finish();
    };
    window.speechSynthesis.addEventListener?.("voiceschanged", onChanged);
    const timer = window.setTimeout(finish, timeoutMs);
  });
}

function normalizeVoiceLang(lang: string): string {
  return (lang || "").trim().replace(/_/g, "-").toLowerCase();
}

function scoreFemaleSpeechVoice(
  voice: SpeechSynthesisVoice,
  normalizedHint: string,
  baseLang: string
): number {
  const voiceLang = normalizeVoiceLang(voice.lang);
  const voiceBase = voiceLang.split("-")[0] || "";
  const descriptor = `${voice.name || ""} ${voice.voiceURI || ""}`;

  let score = 0;

  if (voiceLang === normalizedHint) {
    score += 55;
  } else if (baseLang === "ar" && (voiceLang === "ar-xa" || voiceLang === "ar")) {
    score += 50;
  } else if (voiceBase === baseLang) {
    score += 42;
  } else {
    score -= 220;
  }

  const isMale = MALE_EXCLUSION_RE.test(descriptor);
  const isFemale = FEMALE_FALLBACK_CUE_RE.test(descriptor);
  const isGoogle = GOOGLE_VOICE_RE.test(descriptor);
  const isGoogleArabic = baseLang === "ar" && (GOOGLE_ARABIC_VOICE_RE.test(descriptor) || (isGoogle && voiceBase === "ar"));

  if (isMale) {
    score -= 180;
  }

  if (isGoogleArabic && !isMale) {
    // Prefer Google Arabic female natural voice whenever available
    score += 115;
    if (isFemale) score += 25;
  } else if (isGoogle && !isMale) {
    score += 75;
  }

  if (NEURAL_NATURAL_RE.test(descriptor)) {
    score += 100;
  } else if (HIGH_QUALITY_VOICE_RE.test(descriptor)) {
    score += 65;
  }

  if (NETWORK_VOICE_RE.test(descriptor)) {
    score += 40;
  }

  if (!voice.localService) {
    score += 35;
  }

  if (baseLang === "ar" && TOP_NATURAL_ARABIC_FEMALE_RE.test(descriptor)) {
    score += 70;
    if (/salma|سلمى/i.test(descriptor) || voiceLang === "ar-eg") {
      score += 20;
    }
  } else if (isFemale) {
    score += 55;
  }

  if (LOW_QUALITY_VOICE_RE.test(descriptor)) {
    score -= 130;
  }

  if (voice.default && voiceBase === baseLang && !isMale) {
    score += 8;
  }

  return score;
}

export function pickBestFemaleSpeechVoice(
  voices: SpeechSynthesisVoice[],
  langHint: string
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const normalizedHint = normalizeVoiceLang(langHint || "en-US");
  const baseLang = normalizedHint.split("-")[0] || "en";

  const matchingLang = voices.filter(
    (v) => normalizeVoiceLang(v.lang).split("-")[0] === baseLang
  );
  const pool = matchingLang.length > 0 ? matchingLang : voices;
  const nonMalePool = pool.filter(
    (v) => !MALE_EXCLUSION_RE.test(`${v.name || ""} ${v.voiceURI || ""}`)
  );
  const candidates = nonMalePool.length > 0 ? nonMalePool : pool;

  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -Infinity;
  for (const voice of candidates) {
    const score = scoreFemaleSpeechVoice(voice, normalizedHint, baseLang);
    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }
  return best;
}

function pickFemaleDeviceFallbackVoice(
  voices: SpeechSynthesisVoice[],
  langHint: string
): SpeechSynthesisVoice | null {
  return pickBestFemaleSpeechVoice(voices, langHint);
}

function detectCoreSpeechLocale(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;

  // Arabic script -> ar-EG
  if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text)) {
    return "ar-EG";
  }

  const lower = text.toLowerCase();
  const scores: Record<"fr-FR" | "es-ES" | "de-DE", number> = {
    "fr-FR": 0,
    "es-ES": 0,
    "de-DE": 0,
  };

  // Strong script/diacritic indicators
  if (/[œæçàâèêëîïôùûÿ]/i.test(text)) scores["fr-FR"] += 2.5;
  if (/[¿¡ñ]/i.test(text)) scores["es-ES"] += 3;
  if (/[áíóú]/i.test(text)) scores["es-ES"] += 1.5;
  if (/é/i.test(text)) {
    scores["fr-FR"] += 0.8;
    scores["es-ES"] += 0.5;
  }
  if (/ß/.test(text)) scores["de-DE"] += 3.5;
  if (/[äöü]/i.test(text)) scores["de-DE"] += 2;

  const frMatches = lower.match(
    /\b(bonjour|bonsoir|salut|coucou|merci|beaucoup|comment|ca va|ça va|je|suis|j'ai|c'est|qu'est|est-ce|tu|es|vous|nous|ils|elles|avec|pour|dans|sur|pas|oui|non|pourquoi|quand|qui|tres|très|bien|mal|mon|ma|mes|ton|ta|une|des|les|du|au|aux|mais|donc|alors|parce|veux|peux|s'il|plait|plaît|aujourd'hui|demain|amie|ami|faire|dire|parle|francais|français)\b/g
  );
  if (frMatches) scores["fr-FR"] += frMatches.length * 1.4;

  const esMatches = lower.match(
    /\b(hola|buenos|buenas|dias|días|tardes|noches|gracias|muchas|como|cómo|estas|estás|esta|está|que|qué|tal|por|favor|quiero|puedo|tengo|estoy|eres|soy|somos|con|para|pero|porque|donde|dónde|cuando|cuándo|quien|quién|muy|bien|mal|hola|adios|adiós|si|sí|tambien|también|todo|todos|nada|algo|mi|mis|tu|tus|una|uno|los|las|del|amiga|amigo|hacer|decir|habla|espanol|español)\b/g
  );
  if (esMatches) scores["es-ES"] += esMatches.length * 1.4;

  const deMatches = lower.match(
    /\b(hallo|guten|morgen|tag|abend|nacht|tschuss|tschüss|danke|bitte|schon|schön|wie|geht|gehts|geht's|ich|bin|habe|hast|bist|ist|sind|wir|ihr|sie|du|nicht|und|oder|aber|weil|warum|wann|wo|wer|was|sehr|gut|schlecht|mein|meine|dein|deine|ein|eine|der|die|das|den|dem|mit|fur|für|auf|aus|von|zu|kann|kannst|mochte|möchte|will|deutsch|sprechen|hilfe)\b/g
  );
  if (deMatches) scores["de-DE"] += deMatches.length * 1.4;

  const ranked = (Object.entries(scores) as Array<["fr-FR" | "es-ES" | "de-DE", number]>).sort(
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
 * Matches speech locale strictly to the user's written language:
 * Arabic -> ar-EG, English -> en-US, French -> fr-FR, Spanish -> es-ES, German -> de-DE.
 */
export function detectUserMessageSpeechLocale(
  userText: string,
  fallbackReplyText?: string
): string {
  const fromUser = detectCoreSpeechLocale(userText);
  if (fromUser) return fromUser;
  if (fallbackReplyText) {
    const fromReply = detectCoreSpeechLocale(fallbackReplyText);
    if (fromReply) return fromReply;
  }
  const pref = loadSpeechLanguagePreference();
  if (pref !== "auto") return pref;
  return "en-US";
}

function detectTextLangHint(text: string): string {
  if (/[\u0600-\u06FF]/.test(text)) return "ar-EG";
  if (/[\u0400-\u04FF]/.test(text)) return "ru-RU";
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";
  if (/[\u3040-\u30FF]/.test(text)) return "ja-JP";
  if (/[\uAC00-\uD7AF]/.test(text)) return "ko-KR";
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh-CN";
  if (/[\u0370-\u03FF]/.test(text)) return "el-GR";
  if (
    /[ğışçöüĞİŞÖÜ]/.test(text) &&
    /\b(merhaba|selam|canım|tatlım|nasılsın|iyiyim|teşekkür|ben|sen|bir|için|ama|çok|harika)\b/i.test(text)
  ) {
    return "tr-TR";
  }
  const core = detectCoreSpeechLocale(text);
  if (core) return core;
  const pref = loadSpeechLanguagePreference();
  if (pref !== "auto") return pref;
  if (typeof navigator !== "undefined" && navigator.language) {
    return navigator.language;
  }
  return "en-US";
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
  userText?: string;
  pitch?: number;
  rate?: number;
  onLoadingChange?: (loading: boolean) => void;
  onStart?: () => void;
  onBoundary?: () => void;
  onAmplitude?: (level: number) => void;
  onWordProgress?: (activeWordIndex: number, words: string[]) => void;
  onEnd?: (completedNaturally: boolean) => void;
  onBlocked?: () => void;
  onError?: (message: string) => void;
}

function playWavViaHtmlAudio(
  blobUrl: string,
  envelope: number[],
  words: string[],
  rate: number,
  myGeneration: number,
  options: RobotSpeechOptions,
  onFallbackOrBlocked: (wasBlocked: boolean) => void
): void {
  const audio = getOrCreateCloudAudio();
  if (!audio || myGeneration !== speakGeneration) {
    emitMouthLevel(0);
    options.onAmplitude?.(0);
    options.onEnd?.(false);
    return;
  }

  isUnlockingHtmlAudio = false;
  activeBlobUrl = blobUrl;
  const wordEndFractions = buildWordEndFractions(words, envelope);
  let started = false;
  let finished = false;
  let lastSyllablePeak = 0;
  let lastWordIdx = -1;
  let safetyTimer: number | null = null;
  const ENVELOPE_FPS = 24;

  const stopLoopAndTimers = () => {
    clearLipSyncLoop();
    if (safetyTimer !== null) {
      window.clearTimeout(safetyTimer);
      safetyTimer = null;
    }
    audio.onplaying = null;
    audio.onended = null;
    audio.onerror = null;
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
      if (envelope.length > 0) {
        const frameIdx = Math.min(
          envelope.length - 1,
          Math.max(0, Math.floor(audio.currentTime * ENVELOPE_FPS))
        );
        level = envelope[frameIdx] ?? 0;
      } else {
        const t = now * 0.015;
        level = Math.max(0, Math.min(1, 0.45 + 0.35 * Math.sin(t) + 0.2 * Math.sin(t * 2.3)));
      }
      emitMouthLevel(level);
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

      if (level > 0.48 && now - lastSyllablePeak > 150) {
        lastSyllablePeak = now;
        options.onBoundary?.();
      }
      activeLipSyncRaf = window.requestAnimationFrame(tick);
    };
    activeLipSyncRaf = window.requestAnimationFrame(tick);
  };

  audio.onplaying = () => {
    if (finished || myGeneration !== speakGeneration) return;
    htmlAudioUnlocked = true;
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
        ? Math.ceil((audio.duration / Math.max(0.5, rate)) * 1000) + 5000
        : 120_000;
    if (safetyTimer !== null) window.clearTimeout(safetyTimer);
    safetyTimer = window.setTimeout(() => finish(true), durMs);
    robotSpeechTimers.push(safetyTimer);
    startLipSyncLoop();
  };

  audio.onended = () => finish(true);
  audio.onerror = () => {
    if (myGeneration !== speakGeneration) return;
    finish(false, false, "Audio playback failed. Tap retry.");
  };

  audio.muted = false;
  audio.volume = 1;
  audio.playbackRate = Number.isFinite(rate) ? rate : ROBOT_VOICE_RATE;
  audio.src = blobUrl;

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
  blobUrl: string,
  envelope: number[],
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
        blobUrl,
        envelope,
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

      const activeEnvelope =
        envelope.length > 0 ? envelope : extractAudioBufferEnvelope(decoded, 24);

      stopActiveBufferSource();
      const source = ctx.createBufferSource();
      source.buffer = decoded;
      source.playbackRate.value = safeRate;
      source.connect(ctx.destination);
      activeBufferSource = source;

      const wordEndFractions = buildWordEndFractions(words, activeEnvelope);
      const ENVELOPE_FPS = 24;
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
      const durMs = Math.ceil((duration / safeRate) * 1000) + 5000;
      safetyTimer = window.setTimeout(() => finish(true), durMs);
      robotSpeechTimers.push(safetyTimer);

      const tick = () => {
        if (finished || myGeneration !== speakGeneration || activeBufferSource !== source) {
          emitMouthLevel(0);
          return;
        }
        if (ctx.state === "suspended") {
          void ctx.resume().catch(() => {});
        }
        const elapsed = Math.max(0, (ctx.currentTime - startedAt) * safeRate);
        if (elapsed >= duration) {
          emitMouthLevel(0);
          options.onAmplitude?.(0);
          activeLipSyncRaf = window.requestAnimationFrame(tick);
          return;
        }
        const now = performance.now();
        let level = 0;
        if (activeEnvelope.length > 0) {
          const frameIdx = Math.min(
            activeEnvelope.length - 1,
            Math.max(0, Math.floor(elapsed * ENVELOPE_FPS))
          );
          level = activeEnvelope[frameIdx] ?? 0;
        } else {
          const t = now * 0.015;
          level = Math.max(0, Math.min(1, 0.45 + 0.35 * Math.sin(t) + 0.2 * Math.sin(t * 2.3)));
        }
        emitMouthLevel(level);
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

        if (level > 0.48 && now - lastSyllablePeak > 150) {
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

  // Primary playback via native HTMLAudioElement so mobile speakers, Bluetooth, and iOS silent mode
  // all output full audible Gemini Zephyr audio; fall back to Web AudioContext if needed.
  playWavViaHtmlAudio(
    blobUrl,
    envelope,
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
  pitch: number,
  rate: number
): string {
  return `${FIXED_MULTILINGUAL_VOICE}|${targetLocale}|${pitch}|${rate}|${sentence}`;
}

function fetchZephyrSentenceOnce(
  sentence: string,
  targetLocale: string,
  pitch: number,
  rate: number,
  signal?: AbortSignal
): Promise<{ clip: CachedSpeechClip | null; retryAfterMs: number; fatal: boolean }> {
  const clipKey = makeClipKey(sentence, targetLocale, pitch, rate);
  const existing = cachedSpeechClips.get(clipKey);
  if (existing) {
    return Promise.resolve({ clip: existing, retryAfterMs: 0, fatal: false });
  }

  return (async () => {
    const timeoutController = new AbortController();
    const onParentAbort = () => timeoutController.abort();
    signal?.addEventListener("abort", onParentAbort, { once: true });
    const fetchTimeout = window.setTimeout(() => timeoutController.abort(), 20_000);
    robotSpeechTimers.push(fetchTimeout);

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sentence,
          lang: targetLocale,
          voice: FIXED_MULTILINGUAL_VOICE,
          pitch,
          rate,
        }),
        signal: timeoutController.signal,
      });

      window.clearTimeout(fetchTimeout);
      signal?.removeEventListener("abort", onParentAbort);

      if (!res.ok) {
        let retryAfterMs = 0;
        try {
          const payload = (await res.json()) as { retryAfterSec?: number };
          if (typeof payload?.retryAfterSec === "number" && payload.retryAfterSec > 0) {
            retryAfterMs = Math.min(15_000, Math.round(payload.retryAfterSec * 1000));
          }
        } catch {
          // Keep default backoff
        }
        return {
          clip: null,
          retryAfterMs,
          fatal: res.status === 400 || res.status === 403,
        };
      }

      // Enforce strict Gemini Zephyr lock — never play audio from any other voice
      const returnedVoice = (res.headers.get("X-TTS-Voice") || "").trim();
      if (returnedVoice && returnedVoice.toLowerCase() !== FIXED_MULTILINGUAL_VOICE.toLowerCase()) {
        return { clip: null, retryAfterMs: 1200, fatal: false };
      }

      const contentType = res.headers.get("Content-Type") || "audio/wav";
      const arrayBuffer = await res.arrayBuffer();
      if (arrayBuffer.byteLength === 0) {
        return { clip: null, retryAfterMs: 1200, fatal: false };
      }

      const envelope = extractWavAmplitudeEnvelope(arrayBuffer, 24);
      const audioBlob = new Blob([arrayBuffer], { type: contentType });
      const blobUrl = URL.createObjectURL(audioBlob);
      setCachedSpeechClip(clipKey, arrayBuffer, contentType, blobUrl, envelope);
      const saved = cachedSpeechClips.get(clipKey) ?? {
        buffer: arrayBuffer,
        mimeType: contentType,
        blobUrl,
        envelope,
      };
      return { clip: saved, retryAfterMs: 0, fatal: false };
    } catch {
      window.clearTimeout(fetchTimeout);
      signal?.removeEventListener("abort", onParentAbort);
      return { clip: null, retryAfterMs: 1200, fatal: false };
    }
  })();
}

function prefetchSentenceClip(
  sentence: string,
  targetLocale: string,
  pitch: number,
  rate: number,
  signal: AbortSignal
): Promise<CachedSpeechClip | null> {
  const clipKey = makeClipKey(sentence, targetLocale, pitch, rate);
  const cached = cachedSpeechClips.get(clipKey);
  if (cached) return Promise.resolve(cached);

  const existingFlight = inFlightClipFetches.get(clipKey);
  if (existingFlight) return existingFlight;

  const promise = fetchZephyrSentenceOnce(sentence, targetLocale, pitch, rate, signal)
    .then((result) => result.clip)
    .finally(() => {
      inFlightClipFetches.delete(clipKey);
    });
  inFlightClipFetches.set(clipKey, promise);
  return promise;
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
      clip.blobUrl,
      clip.envelope,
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

async function ensureRunningAudioContext(timeoutMs = 180): Promise<AudioContext | null> {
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
async function streamZephyrSentenceAndPlay(
  sentence: string,
  targetLocale: string,
  pitch: number,
  rate: number,
  myGeneration: number,
  signal: AbortSignal,
  isFirstSentence: boolean,
  options: RobotSpeechOptions,
  hasNotifiedStart: { value: boolean }
): Promise<"ended" | "failed" | "use-html-audio" | "cancelled"> {
  if (myGeneration !== speakGeneration) return "cancelled";

  const ctx = await ensureRunningAudioContext(180);
  if (myGeneration !== speakGeneration) return "cancelled";
  if (!ctx) return "use-html-audio";

  const safeRate = Number.isFinite(rate) && rate > 0.4 ? rate : ROBOT_VOICE_RATE;
  const timeoutController = new AbortController();
  const onParentAbort = () => timeoutController.abort();
  signal.addEventListener("abort", onParentAbort, { once: true });
  const clearFirstByteTimer = () => {
    if (firstByteTimer !== null) {
      window.clearTimeout(firstByteTimer);
      firstByteTimer = null;
    }
  };
  let firstByteTimer: number | null = window.setTimeout(() => timeoutController.abort(), 20_000);
  robotSpeechTimers.push(firstByteTimer);

  try {
    const res = await fetch("/api/tts/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: sentence,
        lang: targetLocale,
        voice: FIXED_MULTILINGUAL_VOICE,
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
      return res.status === 404 || res.status === 400 ? "use-html-audio" : "failed";
    }

    const returnedVoice = (res.headers.get("X-TTS-Voice") || "").trim();
    if (returnedVoice && returnedVoice.toLowerCase() !== FIXED_MULTILINGUAL_VOICE.toLowerCase()) {
      clearFirstByteTimer();
      signal.removeEventListener("abort", onParentAbort);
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
    const ENVELOPE_FPS = 24;
    const samplesPerBucket = Math.max(1, Math.floor(sampleRate / ENVELOPE_FPS));
    const liveEnvelope: number[] = [];
    const rawPcmChunks: Uint8Array[] = [];
    let carryByte: number | null = null;
    let streamStartedAt = 0;
    let nextStartTime = 0;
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
        const elapsed = Math.max(0, (ctx.currentTime - streamStartedAt) * safeRate);
        const frameIdx = Math.floor(elapsed * ENVELOPE_FPS);
        const level = frameIdx >= 0 && frameIdx < liveEnvelope.length ? liveEnvelope[frameIdx] : 0;
        emitMouthLevel(level);
        options.onAmplitude?.(level);
        const now = performance.now();
        if (level > 0.48 && now - lastSyllablePeak > 150) {
          lastSyllablePeak = now;
          options.onBoundary?.();
        }
        if (ctx.currentTime < nextStartTime + 0.08 || activeStreamSources.size > 0) {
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

      // Append live RMS envelope buckets for smooth synced lip movement
      for (let start = 0; start < sampleCount; start += samplesPerBucket) {
        const end = Math.min(sampleCount, start + samplesPerBucket);
        const step = Math.max(1, Math.floor((end - start) / 48));
        let sumSq = 0;
        let count = 0;
        for (let s = start; s < end; s += step) {
          sumSq += channel[s] * channel[s];
          count += 1;
        }
        const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
        const normalized = Math.min(1, rms / 0.16);
        liveEnvelope.push(normalized < 0.08 ? 0 : Math.pow(normalized, 0.72));
      }

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.playbackRate.value = safeRate;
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

      const startAt = Math.max(ctx.currentTime + 0.015, nextStartTime);
      if (!scheduledAny) {
        scheduledAny = true;
        streamStartedAt = startAt;
        options.onLoadingChange?.(false);
        if (!hasNotifiedStart.value || isFirstSentence) {
          hasNotifiedStart.value = true;
          options.onStart?.();
        }
        startLiveLipSync();
      }
      source.start(startAt);
      nextStartTime = startAt + audioBuffer.duration / safeRate;
      lastSource = source;
    }

    clearFirstByteTimer();
    signal.removeEventListener("abort", onParentAbort);

    if (!scheduledAny || myGeneration !== speakGeneration) {
      clearLipSyncLoop();
      return myGeneration !== speakGeneration ? "cancelled" : "failed";
    }

    // Cache full WAV clip immediately so tapping replay plays in 0ms
    try {
      const clipKey = makeClipKey(sentence, targetLocale, pitch, safeRate);
      const wavBuffer = encodePcmToWavBuffer(rawPcmChunks, sampleRate);
      const envelope = extractWavAmplitudeEnvelope(wavBuffer, 24);
      const blobUrl = URL.createObjectURL(new Blob([wavBuffer], { type: "audio/wav" }));
      setCachedSpeechClip(clipKey, wavBuffer, "audio/wav", blobUrl, envelope);
    } catch {
      // Caching is best-effort
    }

    // Wait cleanly until the final scheduled PCM chunk drains
    const finalSource = lastSource;
    const remainingMs = Math.max(0, Math.ceil((nextStartTime - ctx.currentTime) * 1000));
    if (finalSource && activeStreamSources.has(finalSource) && remainingMs > 10) {
      await new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          window.clearTimeout(timer);
          resolve();
        };
        const prevEnded = finalSource.onended;
        finalSource.onended = (ev) => {
          prevEnded?.call(finalSource, ev);
          finish();
        };
        const timer = window.setTimeout(finish, remainingMs + 1500);
        robotSpeechTimers.push(timer);
      });
    }

    clearLipSyncLoop();
    emitMouthLevel(0);
    options.onAmplitude?.(0);
    return myGeneration === speakGeneration ? "ended" : "cancelled";
  } catch {
    clearFirstByteTimer();
    signal.removeEventListener("abort", onParentAbort);
    stopActiveBufferSource();
    clearLipSyncLoop();
    return myGeneration === speakGeneration ? "failed" : "cancelled";
  }
}

/**
 * Speaks Vexsa's reply strictly locked to Google Gemini TTS voice "Zephyr".
 * Streams raw PCM chunks immediately on the reused AudioContext for fastest first-word playback,
 * pipelines subsequent short sentences in parallel, stops any prior audio to prevent overlap,
 * retries automatically once after 1 second on failure, and cleanly leaves the replay button ready.
 */
export function speakWithRobotVoice(
  text: string,
  options: RobotSpeechOptions = {}
): void {
  if (typeof window === "undefined") {
    options.onEnd?.(false);
    return;
  }

  const cleanText = stripMarkdownForSpeech(text);
  const sentences = splitIntoFastSentences(cleanText, 155);
  if (!cleanText || sentences.length === 0) {
    options.onEnd?.(false);
    return;
  }

  // Always stop previous playback before starting anything new (zero overlap)
  stopSpeaking();
  const myGeneration = speakGeneration;

  // Never trigger TTS audio before the user's first tap (browsers block autoplay)
  if (!userHasInteracted) {
    pendingBlockedResume = () => {
      speakWithRobotVoice(text, options);
    };
    options.onBlocked?.();
    return;
  }

  const targetLocale =
    options.lang || detectUserMessageSpeechLocale(options.userText || "", cleanText);
  const pitch = options.pitch ?? ROBOT_VOICE_PITCH;
  const rate = options.rate ?? ROBOT_VOICE_RATE;

  const controller = new AbortController();
  activeAbortController = controller;

  const firstKey = makeClipKey(sentences[0], targetLocale, pitch, rate);
  const firstAlreadyCached = cachedSpeechClips.has(firstKey);
  options.onLoadingChange?.(!firstAlreadyCached);

  void (async () => {
    const MAX_ATTEMPTS = 2;
    const RETRY_DELAY_MS = 1000;
    const hasNotifiedStart = { value: false };
    const prefetched = new Map<number, Promise<CachedSpeechClip | null>>();

    const kickPrefetch = (idx: number) => {
      if (idx >= sentences.length || prefetched.has(idx) || myGeneration !== speakGeneration) {
        return;
      }
      prefetched.set(
        idx,
        prefetchSentenceClip(sentences[idx], targetLocale, pitch, rate, controller.signal)
      );
    };

    // Prefetch sentence 2 in parallel while sentence 1 streams immediately
    if (sentences.length > 1) {
      kickPrefetch(1);
    }

    for (let i = 0; i < sentences.length; i++) {
      if (myGeneration !== speakGeneration) {
        options.onLoadingChange?.(false);
        emitMouthLevel(0);
        options.onAmplitude?.(0);
        options.onEnd?.(false);
        return;
      }

      const sentence = sentences[i];
      const sentenceKey = makeClipKey(sentence, targetLocale, pitch, rate);
      const sentenceWords = sentence.split(/\s+/).filter(Boolean);

      // Keep the next sentence downloading while the current sentence plays
      if (i + 1 < sentences.length) {
        kickPrefetch(i + 1);
      }

      let sentenceSucceeded = false;
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        if (myGeneration !== speakGeneration) {
          options.onLoadingChange?.(false);
          emitMouthLevel(0);
          options.onAmplitude?.(0);
          options.onEnd?.(false);
          return;
        }

        // 1. Instant 0ms playback from client LRU cache (or already-prefetched sentence)
        let clip = cachedSpeechClips.get(sentenceKey) ?? null;
        if (!clip && attempt === 0 && prefetched.has(i)) {
          if (!hasNotifiedStart.value) options.onLoadingChange?.(true);
          clip = await prefetched.get(i)!;
        }

        if (myGeneration !== speakGeneration) {
          options.onLoadingChange?.(false);
          return;
        }

        if (clip) {
          options.onLoadingChange?.(false);
          const outcome = await playSingleClipPromise(
            clip,
            sentenceWords,
            rate,
            myGeneration,
            i === 0,
            options,
            hasNotifiedStart
          );
          if (outcome === "blocked") {
            const remainingText = sentences.slice(i).join(" ");
            pendingBlockedResume = () => {
              speakWithRobotVoice(remainingText, options);
            };
            options.onLoadingChange?.(false);
            options.onBlocked?.();
            options.onEnd?.(false);
            return;
          }
          if (outcome === "cancelled" || myGeneration !== speakGeneration) {
            options.onLoadingChange?.(false);
            return;
          }
          sentenceSucceeded = true;
          break;
        }

        // 2. Progressive raw PCM streaming so the first word starts right away
        if (!hasNotifiedStart.value) {
          options.onLoadingChange?.(true);
        }
        const streamOutcome = await streamZephyrSentenceAndPlay(
          sentence,
          targetLocale,
          pitch,
          rate,
          myGeneration,
          controller.signal,
          i === 0,
          options,
          hasNotifiedStart
        );

        if (streamOutcome === "ended") {
          sentenceSucceeded = true;
          break;
        }
        if (streamOutcome === "cancelled" || myGeneration !== speakGeneration) {
          options.onLoadingChange?.(false);
          return;
        }

        // 3. Fall back to unary HTMLAudioElement playback when AudioContext isn't running or stream unavailable
        if (streamOutcome === "use-html-audio" || attempt === 1) {
          const unary = await fetchZephyrSentenceOnce(
            sentence,
            targetLocale,
            pitch,
            rate,
            controller.signal
          );
          if (myGeneration !== speakGeneration) {
            options.onLoadingChange?.(false);
            return;
          }
          if (unary.clip) {
            options.onLoadingChange?.(false);
            const outcome = await playSingleClipPromise(
              unary.clip,
              sentenceWords,
              rate,
              myGeneration,
              i === 0,
              options,
              hasNotifiedStart
            );
            if (outcome === "blocked") {
              const remainingText = sentences.slice(i).join(" ");
              pendingBlockedResume = () => {
                speakWithRobotVoice(remainingText, options);
              };
              options.onLoadingChange?.(false);
              options.onBlocked?.();
              options.onEnd?.(false);
              return;
            }
            if (outcome === "cancelled" || myGeneration !== speakGeneration) {
              options.onLoadingChange?.(false);
              return;
            }
            sentenceSucceeded = true;
            break;
          }
        }

        // Retry automatically once after 1 second; after 2 failures stop cleanly with speaker button available
        if (attempt + 1 < MAX_ATTEMPTS) {
          const stillActive = await waitCancelable(RETRY_DELAY_MS, myGeneration);
          if (!stillActive) {
            options.onLoadingChange?.(false);
            return;
          }
        }
      }

      if (!sentenceSucceeded) {
        if (activeAbortController === controller) {
          activeAbortController = null;
        }
        options.onLoadingChange?.(true);
        // Retry automatically after 1s until Zephyr successfully loads and plays
        const stillActive = await waitCancelable(1200, myGeneration);
        if (!stillActive) {
          options.onLoadingChange?.(false);
          return;
        }
        // Decrement loop index to retry this sentence
        i--;
        continue;
      }
    }

    if (activeAbortController === controller) {
      activeAbortController = null;
    }
    if (myGeneration === speakGeneration) {
      options.onLoadingChange?.(false);
      emitMouthLevel(0);
      options.onAmplitude?.(0);
      options.onEnd?.(true);
    }
  })();
}

function speakWithFemaleDeviceFallback(
  cleanText: string,
  generation: number,
  onDone?: () => void
): void {
  if (
    typeof window === "undefined" ||
    !("speechSynthesis" in window) ||
    generation !== speakGeneration
  ) {
    onDone?.();
    return;
  }

  void waitForDeviceVoicesFallback().then((voices) => {
    if (generation !== speakGeneration) {
      onDone?.();
      return;
    }

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(cleanText);
    const langHint = detectTextLangHint(cleanText);
    const femaleVoice = pickFemaleDeviceFallbackVoice(voices, langHint);
    if (femaleVoice) {
      speech.voice = femaleVoice;
      speech.lang = femaleVoice.lang;
    } else {
      speech.lang = langHint;
    }

    speech.pitch = VOICE_PITCH;
    speech.rate = VOICE_RATE;
    speech.volume = 1;

    let finished = false;
    let safetyTimer: number | null = null;
    const handleComplete = () => {
      if (finished) return;
      finished = true;
      if (safetyTimer !== null) {
        window.clearTimeout(safetyTimer);
        safetyTimer = null;
      }
      onDone?.();
    };

    speech.onend = handleComplete;
    speech.onerror = handleComplete;

    const estimatedMs = Math.min(45000, Math.max(6000, cleanText.length * 95));
    safetyTimer = window.setTimeout(handleComplete, estimatedMs);

    window.speechSynthesis.speak(speech);
  });
}

/**
 * Speaks Vexsa's reply strictly locked to Google Gemini TTS voice "Zephyr".
 * Never falls back to any browser SpeechSynthesis or alternate voice.
 */
export function speakReply(text: string, onDone?: () => void): void {
  speakWithRobotVoice(text, {
    lang: detectTextLangHint(text),
    pitch: VOICE_PITCH,
    rate: VOICE_RATE,
    onEnd: () => onDone?.(),
  });
}
