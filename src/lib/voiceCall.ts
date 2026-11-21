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
export const TEST_VOICE_PHRASE = "ازيك انا فيكسا";

const PRIORITY_VOICE_RE = /google|neural|natural|wavenet|salma|zari/i;
const FEMALE_CUE_RE =
  /salma|zari|zariyah|amina|laila|layla|rana|hoda|mariam|amira|nour|noura|fatima|jamila|sara|hana|yasmin|aria|jenny|sonia|libby|samantha|victoria|karen|moira|tessa|fiona|ava|allison|susan|zira|eva|catherine|claire|amelie|audrey|aurelie|elena|helena|sabine|linda|hazel|emma|olivia|michelle|natasha|female|woman|girl|femme|google us english|google deutsch|google español|google français|google italiano|google العربية|أنثى|بنت|سلمى|زينة|ليلى|أميرة|مريم|نور/i;
const MALE_CUE_RE =
  /\bmale\b|\bman\b|\bboy\b|naayf|hamed|tarik|tariq|maged|shakir|hassan|omar|rami|khaled|karim|youssef|ibrahim|ahmad|mohamed|david|mark|guy|ryan|daniel|george|alex|fred|thomas|paul|nicolas|henri|eric|bruce|ralph|albert|junior|andrew|brian|christopher|steffan|roger|william|liam|james|rishi|aaron|arthur|eddy|reed|grandpa|rocko|sandy|shelley/i;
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

let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesLoadedPromise: Promise<SpeechSynthesisVoice[]> | null = null;
let speakGeneration = 0;

export function getSpeechRecognitionConstructor(): BrowserSpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: BrowserSpeechRecognitionConstructor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function getVoiceId(v: SpeechSynthesisVoice): string {
  return v.voiceURI || `${v.name}__${v.lang}`;
}

export function getAllAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  try {
    const current = window.speechSynthesis.getVoices();
    if (current && current.length > 0) {
      cachedVoices = current;
      return current;
    }
    return cachedVoices;
  } catch {
    return cachedVoices;
  }
}

function logVoicesOnce(list: SpeechSynthesisVoice[], label: string): void {
  if (typeof console === "undefined") return;
  console.log(
    `[Vexsa Voice] ${label} (${list.length}):`,
    list.map((v, idx) => ({
      index: idx,
      name: v.name,
      lang: v.lang,
      voiceURI: v.voiceURI,
      localService: v.localService,
      default: v.default,
    }))
  );
}

/**
 * Wait for window.speechSynthesis.onvoiceschanged before picking a voice.
 * Never picks a voice synchronously while getVoices() is still empty.
 */
export function waitForVoices(timeoutMs = 3000): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return Promise.resolve([]);
  }

  const immediate = window.speechSynthesis.getVoices();
  if (immediate && immediate.length > 0) {
    cachedVoices = immediate;
    logVoicesOnce(immediate, "Available speechSynthesis voices");
    return Promise.resolve(immediate);
  }

  if (voicesLoadedPromise) {
    return voicesLoadedPromise;
  }

  voicesLoadedPromise = new Promise<SpeechSynthesisVoice[]>((resolve) => {
    let settled = false;
    let pollTimer: number | null = null;
    let timeoutTimer: number | null = null;

    const cleanup = () => {
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
      if (timeoutTimer !== null) {
        window.clearTimeout(timeoutTimer);
        timeoutTimer = null;
      }
      window.speechSynthesis.removeEventListener?.("voiceschanged", handleVoicesChanged);
    };

    const finish = (list: SpeechSynthesisVoice[], source: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      voicesLoadedPromise = null;
      if (list.length > 0) {
        cachedVoices = list;
      }
      logVoicesOnce(list, source);
      resolve(list);
    };

    const handleVoicesChanged = () => {
      const loaded = window.speechSynthesis.getVoices();
      if (loaded && loaded.length > 0) {
        finish(loaded, "Loaded speechSynthesis voices (onvoiceschanged)");
      }
    };

    window.speechSynthesis.addEventListener?.("voiceschanged", handleVoicesChanged);
    window.speechSynthesis.onvoiceschanged = handleVoicesChanged;

    // Kick browser voice loading
    window.speechSynthesis.getVoices();

    pollTimer = window.setInterval(() => {
      const loaded = window.speechSynthesis.getVoices();
      if (loaded && loaded.length > 0) {
        finish(loaded, "Loaded speechSynthesis voices (poll)");
      }
    }, 100);

    timeoutTimer = window.setTimeout(() => {
      const fallbackList = window.speechSynthesis.getVoices() || [];
      finish(fallbackList, "speechSynthesis voices after timeout");
    }, timeoutMs);
  });

  return voicesLoadedPromise;
}

export function subscribeVoicesChanged(callback: () => void): () => void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return () => {};
  }

  const synth = window.speechSynthesis;
  const handler = () => {
    const loaded = synth.getVoices();
    if (loaded && loaded.length > 0) {
      cachedVoices = loaded;
    }
    callback();
  };

  synth.addEventListener?.("voiceschanged", handler);

  void waitForVoices().then(() => {
    callback();
  });

  return () => {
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

export function getFemaleVoiceOptions(
  providedVoices?: SpeechSynthesisVoice[]
): FemaleVoiceOption[] {
  const voices = providedVoices ?? getAllAvailableVoices();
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

/**
 * Default voice rule:
 * 1) First voice where name includes Google | Neural | Natural | Wavenet | Salma | Zari
 *    AND lang starts with ar (preferring non-male if multiple exist).
 * 2) If none, pick any female Google voice.
 * 3) If none (e.g., browser has no Google voices), pick a natural female voice (never blindly voices[0]).
 */
export function pickDefaultNaturalVoice(
  providedVoices?: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  const voices = providedVoices ?? getAllAvailableVoices();
  if (voices.length === 0) return null;

  // Rule 1: Priority natural Arabic voice (preferring female / non-male first)
  const priorityArabicMatches = voices.filter(
    (v) => isArabicLang(v.lang) && PRIORITY_VOICE_RE.test(v.name)
  );
  if (priorityArabicMatches.length > 0) {
    const femalePriorityAr = priorityArabicMatches.filter((v) => !isMaleVoice(v));
    if (femalePriorityAr.length > 0) {
      femalePriorityAr.sort((a, b) => scoreVoiceForPriority(b) - scoreVoiceForPriority(a));
      return femalePriorityAr[0];
    }
    return priorityArabicMatches[0];
  }

  // Rule 2: Any female Google voice
  const femaleGoogleVoices = voices.filter(
    (v) => /google/i.test(v.name) && !isMaleVoice(v)
  );
  if (femaleGoogleVoices.length > 0) {
    const preferredGoogle =
      femaleGoogleVoices.find((v) => /female|us english|uk english female/i.test(v.name)) ||
      femaleGoogleVoices[0];
    return preferredGoogle;
  }

  // Rule 3: Natural non-male female voice (excluding index 0 default fallback if alternatives exist)
  const nonDefaultPool = voices.length > 1 ? voices.slice(1) : voices;
  const naturalFemales = nonDefaultPool
    .filter((v) => !isMaleVoice(v) && (isPriorityNaturalName(v.name) || FEMALE_CUE_RE.test(v.name)))
    .sort((a, b) => scoreVoiceForPriority(b) - scoreVoiceForPriority(a));

  if (naturalFemales.length > 0) {
    return naturalFemales[0];
  }

  const anyFemale = voices
    .filter((v) => !isMaleVoice(v) && FEMALE_CUE_RE.test(v.name))
    .sort((a, b) => scoreVoiceForPriority(b) - scoreVoiceForPriority(a));

  return anyFemale[0] || null;
}

export function getBestArabicVoice(
  providedVoices?: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  return pickDefaultNaturalVoice(providedVoices);
}

export function getBestEnglishVoice(
  providedVoices?: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  const voices = providedVoices ?? getAllAvailableVoices();
  const candidates = voices
    .filter(isNaturalEnglishFemaleVoice)
    .sort((a, b) => scoreVoiceForPriority(b) - scoreVoiceForPriority(a));

  if (candidates.length > 0) {
    return candidates[0];
  }

  return pickDefaultNaturalVoice(voices);
}

export function getSavedVoice(
  providedVoices?: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  const savedId = loadSavedVoiceUri();
  if (!savedId) return null;
  const voices = providedVoices ?? getAllAvailableVoices();
  return (
    voices.find((v) => getVoiceId(v) === savedId || v.name === savedId) || null
  );
}

export function resolveActiveVoice(
  preferArabic: boolean,
  providedVoices?: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | null {
  const voices = providedVoices ?? getAllAvailableVoices();
  const saved = getSavedVoice(voices);
  if (saved) return saved;
  if (preferArabic) {
    return pickDefaultNaturalVoice(voices);
  }
  const enCandidates = voices
    .filter(isNaturalEnglishFemaleVoice)
    .sort((a, b) => scoreVoiceForPriority(b) - scoreVoiceForPriority(a));
  return enCandidates[0] || pickDefaultNaturalVoice(voices);
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  void waitForVoices();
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
  speakGeneration += 1;
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancel errors
  }
}

function speakUtterance(
  cleanText: string,
  voice: SpeechSynthesisVoice | null,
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
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onDone?.();
    return;
  }

  const cleanText = stripMarkdownForSpeech(text);
  if (!cleanText) {
    onDone?.();
    return;
  }

  const myGeneration = ++speakGeneration;

  void waitForVoices().then((voices) => {
    if (myGeneration !== speakGeneration) {
      onDone?.();
      return;
    }
    const isArabic = /[\u0600-\u06FF]/.test(cleanText);
    const chosenVoice = resolveActiveVoice(isArabic, voices);
    console.log(
      "[Vexsa Voice] Speaking reply with:",
      chosenVoice ? `${chosenVoice.name} (${chosenVoice.lang})` : "browser-fallback",
      { pitch: VOICE_PITCH, rate: VOICE_RATE }
    );
    speakUtterance(cleanText, chosenVoice, myGeneration, onDone);
  });
}

export function testFemaleVoice(
  voiceOrId?: SpeechSynthesisVoice | string | null,
  onDone?: () => void
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onDone?.();
    return;
  }

  unlockSpeechSynthesis();
  const myGeneration = ++speakGeneration;

  void waitForVoices().then((voices) => {
    if (myGeneration !== speakGeneration) {
      onDone?.();
      return;
    }

    let chosenVoice: SpeechSynthesisVoice | null = null;
    if (typeof voiceOrId === "string" && voiceOrId.trim()) {
      chosenVoice =
        voices.find((v) => getVoiceId(v) === voiceOrId || v.name === voiceOrId) || null;
    } else if (voiceOrId && typeof voiceOrId === "object") {
      chosenVoice = voiceOrId;
    } else {
      chosenVoice = resolveActiveVoice(true, voices);
    }

    console.log(
      "[Vexsa Voice] Testing voice:",
      chosenVoice ? `${chosenVoice.name} (${chosenVoice.lang})` : "default",
      { phrase: TEST_VOICE_PHRASE, pitch: VOICE_PITCH, rate: VOICE_RATE }
    );

    speakUtterance(TEST_VOICE_PHRASE, chosenVoice, myGeneration, onDone);
  });
}
