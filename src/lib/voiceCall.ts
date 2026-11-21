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

export const VOICE_PITCH = 1.1;
export const VOICE_RATE = 0.95;
export const SAVED_VOICE_STORAGE_KEY = "vexsa_selected_voice_uri_v1";

const PRIORITY_VOICE_RE = /google|neural|natural|wavenet|salma|zari/i;
const FEMALE_CUE_RE =
  /salma|zari|zariyah|amina|laila|layla|rana|hoda|mariam|amira|nour|noura|fatima|jamila|sara|hana|yasmin|aria|jenny|sonia|libby|samantha|victoria|karen|moira|tessa|fiona|ava|allison|susan|zira|eva|catherine|claire|amelie|audrey|aurelie|elena|helena|sabine|linda|hazel|emma|olivia|michelle|natasha|female|woman|girl|femme|أنثى|بنت|سلمى|زينة|ليلى|أميرة|مريم|نور/i;
const MALE_CUE_RE =
  /\bmale\b|\bman\b|\bboy\b|naayf|hamed|tarik|tariq|maged|shakir|hassan|omar|rami|khaled|karim|youssef|ibrahim|ahmad|mohamed|david|mark|guy|ryan|daniel|george|alex|fred|thomas|paul|nicolas|henri|eric|bruce|ralph|albert|junior|andrew|brian|christopher|steffan|roger|william|liam|james|rishi|aaron|arthur/i;
const ROBOTIC_VOICE_RE = /espeak|festival|mbrola|pico|compact/i;

export interface FemaleVoiceOption {
  voice: SpeechSynthesisVoice;
  id: string;
  name: string;
  lang: string;
  isArabic: boolean;
  isEnglish: boolean;
  isNatural: boolean;
  score: number;
}

export function getSpeechRecognitionConstructor(): BrowserSpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: BrowserSpeechRecognitionConstructor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function getAllAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  try {
    return window.speechSynthesis.getVoices() || [];
  } catch {
    return [];
  }
}

export function subscribeVoicesChanged(callback: () => void): () => void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return () => {};
  }
  const synth = window.speechSynthesis;
  const handler = () => callback();
  synth.addEventListener?.("voiceschanged", handler);

  const prevHandler = synth.onvoiceschanged;
  synth.onvoiceschanged = (ev) => {
    prevHandler?.call(synth, ev);
    callback();
  };

  // Mobile browsers (especially iOS Safari & Android Chrome) often populate voices slightly after mount
  const t1 = window.setTimeout(callback, 200);
  const t2 = window.setTimeout(callback, 750);
  const t3 = window.setTimeout(callback, 1800);

  return () => {
    window.clearTimeout(t1);
    window.clearTimeout(t2);
    window.clearTimeout(t3);
    synth.removeEventListener?.("voiceschanged", handler);
  };
}

export function loadSavedVoiceUri(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const val = localStorage.getItem(SAVED_VOICE_STORAGE_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export function saveSelectedVoiceUri(voiceId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!voiceId || !voiceId.trim()) {
      localStorage.removeItem(SAVED_VOICE_STORAGE_KEY);
    } else {
      localStorage.setItem(SAVED_VOICE_STORAGE_KEY, voiceId.trim());
    }
  } catch {
    // Ignore storage errors
  }
}

function getVoiceId(v: SpeechSynthesisVoice): string {
  return v.voiceURI || `${v.name}__${v.lang}`;
}

function isArabicLang(lang: string): boolean {
  return lang.toLowerCase().startsWith("ar");
}

function isEnglishLang(lang: string): boolean {
  return lang.toLowerCase().startsWith("en");
}

function isPriorityNaturalName(name: string): boolean {
  return PRIORITY_VOICE_RE.test(name);
}

function isMaleVoice(v: SpeechSynthesisVoice): boolean {
  return MALE_CUE_RE.test(v.name) && !FEMALE_CUE_RE.test(v.name);
}

function scoreVoiceForPriority(v: SpeechSynthesisVoice): number {
  const name = v.name || "";
  const isAr = isArabicLang(v.lang);
  const isEn = isEnglishLang(v.lang);
  const isPriority = isPriorityNaturalName(name);
  const isFemale = FEMALE_CUE_RE.test(name);
  const isMale = isMaleVoice(v);
  const isRobotic = ROBOTIC_VOICE_RE.test(name) && !isPriority;

  let score = 0;

  if (isMale) score -= 500;
  if (isRobotic) score -= 250;

  if (isAr) score += 120;
  else if (isEn) score += 80;
  else score += 20;

  if (/salma|zari/i.test(name)) score += 140;
  if (/google/i.test(name)) score += 110;
  if (/neural|natural|wavenet/i.test(name)) score += 100;
  if (/online/i.test(name)) score += 45;
  if (/aria|jenny|samantha|ava|sonia|libby|zira/i.test(name)) score += 75;
  if (isFemale) score += 60;
  if (v.localService === false) score += 25;
  if (v.lang === "ar-EG" || v.lang === "ar-SA") score += 15;
  if (v.lang === "en-US" || v.lang === "en-GB") score += 10;

  return score;
}

export function isNaturalArabicFemaleVoice(v: SpeechSynthesisVoice): boolean {
  if (!isArabicLang(v.lang)) return false;
  if (isMaleVoice(v)) return false;
  if (ROBOTIC_VOICE_RE.test(v.name) && !isPriorityNaturalName(v.name)) return false;
  return isPriorityNaturalName(v.name) || FEMALE_CUE_RE.test(v.name);
}

export function isNaturalEnglishFemaleVoice(v: SpeechSynthesisVoice): boolean {
  if (!isEnglishLang(v.lang)) return false;
  if (isMaleVoice(v)) return false;
  if (ROBOTIC_VOICE_RE.test(v.name) && !isPriorityNaturalName(v.name)) return false;
  return isPriorityNaturalName(v.name) || FEMALE_CUE_RE.test(v.name);
}

export function getFemaleVoiceOptions(): FemaleVoiceOption[] {
  const voices = getAllAvailableVoices();
  if (voices.length === 0) return [];

  const seen = new Set<string>();
  const nonMale = voices.filter((v) => {
    const id = getVoiceId(v);
    if (seen.has(id)) return false;
    seen.add(id);
    if (isMaleVoice(v)) return false;
    if (ROBOTIC_VOICE_RE.test(v.name) && !isPriorityNaturalName(v.name)) return false;
    return true;
  });

  // Prefer explicit female or priority natural voices; only fall back to non-male voices if none match
  const explicitFemale = nonMale.filter(
    (v) =>
      FEMALE_CUE_RE.test(v.name) ||
      isPriorityNaturalName(v.name) ||
      v.localService === false
  );

  const pool = explicitFemale.length > 0 ? explicitFemale : nonMale;

  return pool
    .map((voice) => ({
      voice,
      id: getVoiceId(voice),
      name: voice.name,
      lang: voice.lang,
      isArabic: isArabicLang(voice.lang),
      isEnglish: isEnglishLang(voice.lang),
      isNatural: isPriorityNaturalName(voice.name) || voice.localService === false,
      score: scoreVoiceForPriority(voice),
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

export function getBestArabicVoice(): SpeechSynthesisVoice | null {
  const voices = getAllAvailableVoices();
  const naturalArabicFemales = voices
    .filter(isNaturalArabicFemaleVoice)
    .sort((a, b) => scoreVoiceForPriority(b) - scoreVoiceForPriority(a));

  if (naturalArabicFemales.length > 0) {
    return naturalArabicFemales[0];
  }

  // Requirement: If there is no natural Arabic female voice, pick a natural English female voice
  // instead of falling back to the default annoying robotic browser voice.
  return getBestEnglishVoice();
}

export function getBestEnglishVoice(): SpeechSynthesisVoice | null {
  const voices = getAllAvailableVoices();
  const candidates = voices
    .filter(isNaturalEnglishFemaleVoice)
    .sort((a, b) => scoreVoiceForPriority(b) - scoreVoiceForPriority(a));

  if (candidates.length > 0) {
    return candidates[0];
  }

  const fallbackNonMaleEnglish = voices
    .filter(
      (v) =>
        isEnglishLang(v.lang) &&
        !isMaleVoice(v) &&
        !ROBOTIC_VOICE_RE.test(v.name)
    )
    .sort((a, b) => scoreVoiceForPriority(b) - scoreVoiceForPriority(a));

  return fallbackNonMaleEnglish[0] || null;
}

export function getSavedVoice(): SpeechSynthesisVoice | null {
  const savedId = loadSavedVoiceUri();
  if (!savedId) return null;
  const voices = getAllAvailableVoices();
  return (
    voices.find((v) => getVoiceId(v) === savedId || v.name === savedId) || null
  );
}

export function resolveActiveVoice(preferArabic: boolean): SpeechSynthesisVoice | null {
  const saved = getSavedVoice();
  if (saved) return saved;
  return preferArabic ? getBestArabicVoice() : getBestEnglishVoice();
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

export function speakWithVoice(
  text: string,
  voice: SpeechSynthesisVoice | null,
  onDone?: () => void
): void {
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
  speech.pitch = VOICE_PITCH;
  speech.rate = VOICE_RATE;
  speech.volume = 1;

  if (voice) {
    speech.voice = voice;
    speech.lang = voice.lang || (/[\u0600-\u06FF]/.test(cleanText) ? "ar-EG" : "en-US");
  } else {
    speech.lang = /[\u0600-\u06FF]/.test(cleanText) ? "ar-EG" : "en-US";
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

export function speakReply(text: string, onDone?: () => void): void {
  const cleanText = stripMarkdownForSpeech(text);
  if (!cleanText) {
    onDone?.();
    return;
  }

  const isArabic = /[\u0600-\u06FF]/.test(cleanText);
  const chosenVoice = resolveActiveVoice(isArabic);
  speakWithVoice(cleanText, chosenVoice, onDone);
}

export function testFemaleVoice(
  voice: SpeechSynthesisVoice,
  onDone?: () => void
): void {
  unlockSpeechSynthesis();
  const sample = isArabicLang(voice.lang)
    ? "أهلاً، أنا فيكسا. صوتي هادئ وطبيعي لمساعدتك في أي وقت."
    : "Hello, I am Vexsa AI. My voice is calm and natural to help you anytime.";
  speakWithVoice(sample, voice, onDone);
}
