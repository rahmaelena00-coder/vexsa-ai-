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

export const FIXED_ARABIC_VOICE = "ar-EG-HamedNeural";
export const FIXED_ENGLISH_VOICE = "en-US-GuyNeural";
export const VOICE_PITCH = 0.9;
export const VOICE_RATE = 0.95;

const LEGACY_SAVED_VOICE_KEY = "vexsa_selected_voice_uri_v1";

// Minimal silent WAV for unlocking mobile HTMLAudioElement on user gesture
const SILENT_UNLOCK_WAV =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

const ARABIC_MALE_FALLBACK_RE =
  /hamed|shakir|maged|tarik|tariq|naayf|omar|rami|khaled|karim|youssef|ibrahim|laith|abdullah|moaz|hamdan|saleh|bassel|taim|fahed|hedi|\bali\b|male/i;
const ENGLISH_MALE_FALLBACK_RE =
  /guy|andrew|brian|christopher|eric|roger|steffan|david|mark|daniel|george|alex|aaron|arthur|thomas|ryan|liam|james|male/i;
const FEMALE_EXCLUSION_RE =
  /salma|zari|zariyah|amina|laila|layla|rana|hoda|mariam|amira|nour|noura|fatima|jamila|sara|hana|yasmin|aria|jenny|sonia|libby|samantha|victoria|karen|moira|tessa|fiona|ava|allison|susan|zira|eva|catherine|claire|amelie|audrey|aurelie|elena|helena|sabine|linda|hazel|emma|olivia|michelle|natasha|female|woman|girl/i;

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
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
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

  // Unlock reusable HTMLAudioElement for iOS Safari / Android Chrome async cloud TTS playback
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

  // Prime fallback device voices in case cloud TTS is unreachable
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

function pickClosestMaleDeviceVoice(
  voices: SpeechSynthesisVoice[],
  isArabic: boolean
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;

  const isNotFemale = (v: SpeechSynthesisVoice) => !FEMALE_EXCLUSION_RE.test(v.name);

  if (isArabic) {
    const arNonFemale = voices.filter(
      (v) => v.lang.toLowerCase().startsWith("ar") && isNotFemale(v)
    );
    const exactMaleAr = arNonFemale.find((v) => ARABIC_MALE_FALLBACK_RE.test(v.name));
    if (exactMaleAr) return exactMaleAr;
    const egOrSaAr = arNonFemale.find((v) => /ar-eg|ar-sa/i.test(v.lang));
    if (egOrSaAr) return egOrSaAr;
    if (arNonFemale[0]) return arNonFemale[0];
  }

  const enNonFemale = voices.filter(
    (v) => v.lang.toLowerCase().startsWith("en") && isNotFemale(v)
  );
  const exactMaleEn = enNonFemale.find((v) => ENGLISH_MALE_FALLBACK_RE.test(v.name));
  if (exactMaleEn) return exactMaleEn;
  const usEn = enNonFemale.find((v) => /en-us/i.test(v.lang));
  if (usEn) return usEn;
  if (enNonFemale[0]) return enNonFemale[0];

  return voices.find(isNotFemale) || null;
}

function speakWithMaleDeviceFallback(
  cleanText: string,
  isArabic: boolean,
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
    const maleVoice = pickClosestMaleDeviceVoice(voices, isArabic);
    if (maleVoice) {
      speech.voice = maleVoice;
      speech.lang = maleVoice.lang;
    } else {
      speech.lang = isArabic ? "ar-EG" : "en-US";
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
 * Fixed Cloud Male TTS:
 * - Arabic -> ar-EG-HamedNeural (HamedNeural)
 * - English -> en-US-GuyNeural (GuyNeural)
 * - Pitch = 0.9, Rate = 0.95
 * - Fallback to closest male device voice only if cloud TTS fails.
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
  const isArabic = /[\u0600-\u06FF]/.test(cleanText);
  const fixedVoice = isArabic ? FIXED_ARABIC_VOICE : FIXED_ENGLISH_VOICE;

  const controller = new AbortController();
  activeAbortController = controller;
  const fetchTimeout = window.setTimeout(() => controller.abort(), 14_000);

  void (async () => {
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: cleanText,
          voice: fixedVoice,
          lang: isArabic ? "ar" : "en",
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
          speakWithMaleDeviceFallback(cleanText, isArabic, myGeneration, onDone);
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
      speakWithMaleDeviceFallback(cleanText, isArabic, myGeneration, onDone);
    }
  })();
}
