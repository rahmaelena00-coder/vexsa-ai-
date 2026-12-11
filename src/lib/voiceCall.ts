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
let sharedCloudAudio: HTMLAudioElement | null = null;
let htmlAudioUnlocked = false;
let isUnlockingHtmlAudio = false;
let globalUnlockInstalled = false;
let pendingBlockedResume: (() => void) | null = null;
let activeBlobUrl: string | null = null;
let cachedSpeechKey: string | null = null;
let cachedSpeechBuffer: ArrayBuffer | null = null;
let cachedSpeechMimeType = "audio/wav";
let cachedSpeechBlobUrl: string | null = null;
let cachedSpeechEnvelope: number[] = [];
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
    .replace(/\s+/g, " ")
    .trim();
}

function getOrCreateCloudAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  if (!sharedCloudAudio) {
    sharedCloudAudio = new Audio();
    sharedCloudAudio.setAttribute("playsinline", "true");
    sharedCloudAudio.preload = "auto";
  }
  return sharedCloudAudio;
}

function revokeActiveBlobUrl(): void {
  if (activeBlobUrl && activeBlobUrl !== cachedSpeechBlobUrl) {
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
  if (cachedSpeechBlobUrl && cachedSpeechBlobUrl !== blobUrl) {
    try {
      URL.revokeObjectURL(cachedSpeechBlobUrl);
    } catch {
      // Ignore revoke errors
    }
  }
  cachedSpeechKey = key;
  cachedSpeechBuffer = buffer;
  cachedSpeechMimeType = mimeType;
  cachedSpeechBlobUrl = blobUrl;
  cachedSpeechEnvelope = envelope;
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
}

export function unlockSpeechSynthesis(): void {
  if (typeof window === "undefined") return;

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
  return () => {
    globalUnlockInstalled = false;
    for (const eventName of events) {
      window.removeEventListener(eventName, onFirstGesture, true);
    }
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
  if (sharedCloudAudio && !isUnlockingHtmlAudio) {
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
  onAutoplayBlocked: () => void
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
      onAutoplayBlocked();
      options.onBlocked?.();
    } else if (errorMsg) {
      options.onError?.(errorMsg);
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
        ? Math.ceil((audio.duration / Math.max(0.5, rate)) * 1000) + 2500
        : 90_000;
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
  const queueResumeOnNextTap = () => {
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
  };

  const fallbackToHtml = () => {
    if (myGeneration !== speakGeneration) return;
    playWavViaHtmlAudio(
      blobUrl,
      envelope,
      words,
      safeRate,
      myGeneration,
      options,
      queueResumeOnNextTap
    );
  };

  const ctx = getOrCreateAudioContext();
  if (!ctx) {
    fallbackToHtml();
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
        // Browser hasn't unlocked AudioContext yet — attempt HTMLAudio or wait seamlessly for next tap
        fallbackToHtml();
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

      const durMs = Math.ceil((duration / safeRate) * 1000) + 1800;
      safetyTimer = window.setTimeout(() => finish(true), durMs);
      robotSpeechTimers.push(safetyTimer);

      const tick = () => {
        if (finished || myGeneration !== speakGeneration || activeBufferSource !== source) {
          emitMouthLevel(0);
          return;
        }
        const elapsed = Math.max(0, (ctx.currentTime - startedAt) * safeRate);
        if (elapsed >= duration + 0.15) {
          finish(true);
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
      fallbackToHtml();
    }
  })();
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

/**
 * Speaks Vexsa's reply strictly using Google Gemini TTS voice "Zephyr" via /api/tts
 * across all supported languages (ar-EG, en-US, fr-FR, es-ES, de-DE), with unlocked
 * mobile Web AudioContext playback, automatic retries, and real-time lip-sync amplitude.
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
  const words = cleanText.split(/\s+/).filter(Boolean);
  if (!cleanText || words.length === 0) {
    options.onEnd?.(false);
    return;
  }

  stopSpeaking();
  const myGeneration = speakGeneration;

  const targetLocale =
    options.lang || detectUserMessageSpeechLocale(options.userText || "", cleanText);
  const pitch = options.pitch ?? ROBOT_VOICE_PITCH;
  const rate = options.rate ?? ROBOT_VOICE_RATE;
  const clipKey = `${FIXED_MULTILINGUAL_VOICE}|${targetLocale}|${pitch}|${rate}|${cleanText}`;

  // Instant playback on mobile tap-to-listen / replay when this clip is already cached
  if (cachedSpeechKey === clipKey && cachedSpeechBuffer && cachedSpeechBlobUrl) {
    playDecodedClipWithLipSync(
      cachedSpeechBuffer,
      cachedSpeechMimeType,
      cachedSpeechBlobUrl,
      cachedSpeechEnvelope,
      words,
      rate,
      myGeneration,
      options
    );
    return;
  }

  void (async () => {
    const retryDelays = [600, 1400];
    let lastError = "Could not load voice audio.";

    for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
      if (myGeneration !== speakGeneration) {
        emitMouthLevel(0);
        options.onAmplitude?.(0);
        options.onEnd?.(false);
        return;
      }

      const controller = new AbortController();
      activeAbortController = controller;
      const fetchTimeout = window.setTimeout(() => controller.abort(), 24_000);
      robotSpeechTimers.push(fetchTimeout);

      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: cleanText,
            lang: targetLocale,
            voice: FIXED_MULTILINGUAL_VOICE,
            pitch,
            rate,
          }),
          signal: controller.signal,
        });

        window.clearTimeout(fetchTimeout);
        if (activeAbortController === controller) {
          activeAbortController = null;
        }

        if (myGeneration !== speakGeneration) {
          emitMouthLevel(0);
          options.onAmplitude?.(0);
          options.onEnd?.(false);
          return;
        }

        if (!res.ok) {
          let serverError = `Voice error (${res.status})`;
          try {
            const payload = (await res.json()) as { error?: string };
            if (payload?.error) serverError = payload.error;
          } catch {
            // Keep default status message
          }
          lastError = serverError;
          if (attempt < retryDelays.length && isRetryableTtsStatus(res.status)) {
            const stillActive = await waitCancelable(retryDelays[attempt], myGeneration);
            if (!stillActive) return;
            continue;
          }
          break;
        }

        const contentType = res.headers.get("Content-Type") || "audio/wav";
        const arrayBuffer = await res.arrayBuffer();
        if (myGeneration !== speakGeneration) {
          emitMouthLevel(0);
          options.onAmplitude?.(0);
          options.onEnd?.(false);
          return;
        }

        if (arrayBuffer.byteLength === 0) {
          lastError = "Empty voice audio received.";
          if (attempt < retryDelays.length) {
            const stillActive = await waitCancelable(retryDelays[attempt], myGeneration);
            if (!stillActive) return;
            continue;
          }
          break;
        }

        const envelope = extractWavAmplitudeEnvelope(arrayBuffer, 24);
        const audioBlob = new Blob([arrayBuffer], { type: contentType });
        const blobUrl = URL.createObjectURL(audioBlob);
        setCachedSpeechClip(clipKey, arrayBuffer, contentType, blobUrl, envelope);

        playDecodedClipWithLipSync(
          arrayBuffer,
          contentType,
          blobUrl,
          envelope,
          words,
          rate,
          myGeneration,
          options
        );
        return;
      } catch (err) {
        window.clearTimeout(fetchTimeout);
        if (activeAbortController === controller) {
          activeAbortController = null;
        }
        if (myGeneration !== speakGeneration) {
          emitMouthLevel(0);
          options.onAmplitude?.(0);
          options.onEnd?.(false);
          return;
        }
        const isAbort = (err as { name?: string } | undefined)?.name === "AbortError";
        lastError = isAbort ? "Voice request timed out." : "Could not load voice audio.";
        if (attempt < retryDelays.length) {
          const stillActive = await waitCancelable(retryDelays[attempt], myGeneration);
          if (!stillActive) return;
          continue;
        }
      }
    }

    if (myGeneration === speakGeneration) {
      emitMouthLevel(0);
      options.onAmplitude?.(0);
      options.onError?.(lastError);
      options.onEnd?.(false);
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
 * Speaks Vexsa's reply using a warm female cloud voice matching the reply language,
 * falling back to a matching female device voice if Cloud TTS fails.
 */
export function speakReply(text: string, onDone?: () => void): void {
  if (typeof window === "undefined") {
    onDone?.();
    return;
  }

  const cleanText = stripMarkdownForSpeech(text);
  if (!cleanText) {
    onDone?.();
    return;
  }

  stopSpeaking();
  const myGeneration = speakGeneration;

  const controller = new AbortController();
  activeAbortController = controller;
  const fetchTimeout = window.setTimeout(() => controller.abort(), 14_000);
  const detectedLang = detectTextLangHint(cleanText);

  void (async () => {
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: cleanText,
          lang: detectedLang,
          voice: FIXED_MULTILINGUAL_VOICE,
          pitch: VOICE_PITCH,
          rate: VOICE_RATE,
        }),
        signal: controller.signal,
      });

      window.clearTimeout(fetchTimeout);
      if (activeAbortController === controller) {
        activeAbortController = null;
      }

      if (myGeneration !== speakGeneration) {
        onDone?.();
        return;
      }

      if (!res.ok) {
        throw new Error(`Cloud TTS HTTP ${res.status}`);
      }

      const audioBlob = await res.blob();
      if (!audioBlob || audioBlob.size === 0 || myGeneration !== speakGeneration) {
        throw new Error("Empty cloud TTS audio payload");
      }

      const audio = getOrCreateCloudAudio();
      if (!audio) {
        throw new Error("Audio playback unavailable");
      }

      revokeActiveBlobUrl();
      const blobUrl = URL.createObjectURL(audioBlob);
      activeBlobUrl = blobUrl;

      let finished = false;
      let playbackSafetyTimer: number | null = null;

      const finishAudio = (fallbackOnErr = false) => {
        if (finished) return;
        finished = true;
        if (playbackSafetyTimer !== null) {
          window.clearTimeout(playbackSafetyTimer);
          playbackSafetyTimer = null;
        }
        audio.onended = null;
        audio.onerror = null;
        if (activeBlobUrl === blobUrl) {
          revokeActiveBlobUrl();
        } else {
          try {
            URL.revokeObjectURL(blobUrl);
          } catch {
            // Ignore revoke error
          }
        }
        if (fallbackOnErr && myGeneration === speakGeneration) {
          speakWithFemaleDeviceFallback(cleanText, myGeneration, onDone);
        } else {
          onDone?.();
        }
      };

      audio.onended = () => finishAudio(false);
      audio.onerror = () => finishAudio(true);

      const estimatedMs = Math.min(60_000, Math.max(8_000, cleanText.length * 100));
      playbackSafetyTimer = window.setTimeout(() => finishAudio(false), estimatedMs);

      audio.muted = false;
      audio.volume = 1;
      audio.playbackRate = 1;
      audio.src = blobUrl;
      await audio.play();
    } catch {
      window.clearTimeout(fetchTimeout);
      if (activeAbortController === controller) {
        activeAbortController = null;
      }
      if (myGeneration !== speakGeneration) {
        onDone?.();
        return;
      }
      speakWithFemaleDeviceFallback(cleanText, myGeneration, onDone);
    }
  })();
}
