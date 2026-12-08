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

export const FIXED_MULTILINGUAL_VOICE = "en-US-AvaMultilingualNeural";
export const VOICE_PITCH = 1.04;
export const VOICE_RATE = 1.0;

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
  /salma|zari|zariyah|fatima|amina|laila|layla|rana|hoda|mariam|amira|nour|noura|jamila|sara|hana|yasmin|aria|jenny|sonia|libby|samantha|victoria|karen|moira|tessa|fiona|ava|allison|susan|zira|eva|catherine|claire|amelie|audrey|aurelie|elena|helena|sabine|linda|hazel|emma|olivia|michelle|natasha|female|woman|girl/i;
const MALE_EXCLUSION_RE =
  /andrew|christopher|brian|guy|david|mark|daniel|george|alex|aaron|arthur|thomas|ryan|liam|james|hamed|shakir|maged|tarik|naayf|omar|rami|khaled|\bmale\b/i;

let sharedCloudAudio: HTMLAudioElement | null = null;
let activeBlobUrl: string | null = null;
let activeAbortController: AbortController | null = null;
let speakGeneration = 0;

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
  if (activeBlobUrl) {
    try {
      URL.revokeObjectURL(activeBlobUrl);
    } catch {
      // Ignore revoke errors
    }
    activeBlobUrl = null;
  }
}

export function unlockSpeechSynthesis(): void {
  if (typeof window === "undefined") return;

  try {
    const audio = getOrCreateCloudAudio();
    if (audio && !audio.src) {
      audio.src = SILENT_UNLOCK_WAV;
      audio.muted = true;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        void playPromise
          .then(() => {
            audio.pause();
            audio.muted = false;
          })
          .catch(() => {
            audio.muted = false;
          });
      } else {
        audio.muted = false;
      }
    }
  } catch {
    // Ignore audio unlock errors
  }

  if ("speechSynthesis" in window) {
    try {
      window.speechSynthesis.getVoices();
      const unlock = new SpeechSynthesisUtterance("");
      unlock.volume = 0;
      window.speechSynthesis.speak(unlock);
    } catch {
      // Ignore unlock errors
    }
  }
}

export function stopSpeaking(): void {
  speakGeneration += 1;

  if (activeAbortController) {
    try {
      activeAbortController.abort();
    } catch {
      // Ignore abort errors
    }
    activeAbortController = null;
  }

  if (sharedCloudAudio) {
    try {
      sharedCloudAudio.onended = null;
      sharedCloudAudio.onerror = null;
      sharedCloudAudio.pause();
      sharedCloudAudio.removeAttribute("src");
      sharedCloudAudio.load();
    } catch {
      // Ignore pause/reset errors
    }
  }

  revokeActiveBlobUrl();

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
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

function pickFemaleDeviceFallbackVoice(
  voices: SpeechSynthesisVoice[],
  langHint: string
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const nonMale = voices.filter((v) => !MALE_EXCLUSION_RE.test(v.name));
  const normalizedHint = langHint.toLowerCase();
  const baseLang = normalizedHint.split("-")[0] || "en";
  const preferredFemale =
    nonMale.find((v) => v.lang.toLowerCase() === normalizedHint && FEMALE_FALLBACK_CUE_RE.test(v.name)) ||
    nonMale.find((v) => v.lang.toLowerCase().startsWith(baseLang) && FEMALE_FALLBACK_CUE_RE.test(v.name)) ||
    nonMale.find((v) => v.lang.toLowerCase() === normalizedHint) ||
    nonMale.find((v) => v.lang.toLowerCase().startsWith(baseLang)) ||
    nonMale.find((v) => FEMALE_FALLBACK_CUE_RE.test(v.name)) ||
    nonMale[0];
  return preferredFemale || null;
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
  if (
    /[¿¡ñÑ]/.test(text) ||
    /\b(hola|gracias|buenos|cómo|estás|quiero|pero|para|con|qué|feliz|triste|amiga)\b/i.test(text)
  ) {
    return "es-ES";
  }
  if (
    /[àâäçéèêëîïôöùûüÿœæ]/i.test(text) &&
    /\b(bonjour|salut|coucou|merci|comment|je|suis|tu|pour|avec|très|bien|mon|ma)\b/i.test(text)
  ) {
    return "fr-FR";
  }
  if (
    /[ß]/.test(text) ||
    /\b(hallo|danke|bitte|ich|bin|wie|geht|und|für|mit|sehr|schön|gut)\b/i.test(text)
  ) {
    return "de-DE";
  }
  if (
    /[ãõ]/i.test(text) ||
    /\b(olá|obrigado|obrigada|tudo|você|com|para|muito|feliz|amiga)\b/i.test(text)
  ) {
    return "pt-BR";
  }
  if (/\b(ciao|grazie|come|stai|sono|molto|bene|bella|amica)\b/i.test(text)) {
    return "it-IT";
  }
  if (/[a-zA-Z]{2,}/.test(text)) {
    return "en-US";
  }
  const pref = loadSpeechLanguagePreference();
  if (pref !== "auto") return pref;
  if (typeof navigator !== "undefined" && navigator.language) {
    return navigator.language;
  }
  return "en-US";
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
