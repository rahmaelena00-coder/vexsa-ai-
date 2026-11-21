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

export function getSpeechRecognitionConstructor(): BrowserSpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: BrowserSpeechRecognitionConstructor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function getBestEnglishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const bestVoice =
    voices.find((v) => v.name === "Google US English") ||
    voices.find((v) => v.name.includes("Aria")) ||
    voices.find((v) => v.name.includes("Jenny")) ||
    voices.find((v) => v.name.includes("Samantha")) ||
    voices.find((v) => v.name.includes("Zira")) ||
    voices.find((v) => v.lang === "en-US" && v.name.includes("Female")) ||
    voices.find((v) => v.lang === "en-US");
  return bestVoice || null;
}

export function getBestArabicVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const arabicVoice =
    voices.find(
      (v) =>
        v.lang.startsWith("ar") &&
        /salma|laila|rana|hoda|mariam|amira|nour|female|google/i.test(v.name)
    ) ||
    voices.find((v) => v.lang === "ar-EG") ||
    voices.find((v) => v.lang.startsWith("ar"));
  return arabicVoice || null;
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
  };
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

export function unlockSpeechSynthesis(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.getVoices();
    const unlock = new SpeechSynthesisUtterance("");
    unlock.volume = 0;
    window.speechSynthesis.speak(unlock);
  } catch {
    // Ignore unlock errors on unsupported browsers
  }
}

export function stopSpeaking(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancel errors
  }
}

export function speakReply(text: string, onDone?: () => void): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onDone?.();
    return;
  }

  const cleanText = stripMarkdownForSpeech(text);
  if (!cleanText) {
    onDone?.();
    return;
  }

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(cleanText);
  const isArabic = /[\u0600-\u06FF]/.test(cleanText);

  if (isArabic) {
    speech.lang = "ar-EG";
    speech.rate = 0.96;
    speech.pitch = 1.05;
    speech.volume = 1;
    const arVoice = getBestArabicVoice();
    if (arVoice) speech.voice = arVoice;
  } else {
    speech.lang = "en-US";
    speech.rate = 0.92;
    speech.pitch = 1.05;
    speech.volume = 1;
    const bestVoice = getBestEnglishVoice();
    if (bestVoice) speech.voice = bestVoice;
  }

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

  // Fallback timer in case mobile browsers fail to fire speech.onend
  const estimatedMs = Math.min(45000, Math.max(6000, cleanText.length * 95));
  safetyTimer = window.setTimeout(handleComplete, estimatedMs);

  window.speechSynthesis.speak(speech);
}
