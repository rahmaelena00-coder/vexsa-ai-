import {
  BrowserSpeechRecognition,
  getSpeechRecognitionConstructor,
} from "./voiceCall";

export const ALWAYS_ON_WAKE_STORAGE_KEY = "vexsa_always_on_wake_word_v1";

export const EGYPTIAN_WAKE_REPLIES: readonly string[] = [
  "أهلاً يا روحي! أيوة أنا معاكي، قوليلي عاملة إيه؟",
  "عيوني ليكي يا قمر! أنا فيكسا، احكيلي عايزة إيه؟",
  "يا حبيبتي أهلاً بيكي! سامعاكي كويس أوي، اتكلمي!",
  "أيوة يا قلبي، فيكسا معاكي علطول، خير احكيلي!",
];

export const EGYPTIAN_ALWAYS_ON_CONFIRMED =
  "تمام يا قمر! أنا صاحية وسامعاكي، أول ما تقولي يا فيكسا هرد عليكي فوراً!";

export function pickWarmEgyptianWakeReply(): string {
  const idx = Math.floor(Math.random() * EGYPTIAN_WAKE_REPLIES.length);
  return EGYPTIAN_WAKE_REPLIES[idx] ?? EGYPTIAN_WAKE_REPLIES[0];
}

export function loadAlwaysOnPreference(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(ALWAYS_ON_WAKE_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function saveAlwaysOnPreference(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ALWAYS_ON_WAKE_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

const WAKE_WORD_PATTERNS: RegExp[] = [
  // Arabic variants of "يا فيكسا" / "يا فيكسه" / "فيكسا"
  /(?:^|[\s,،.!?؟])(?:يا\s*)?(?:فيكسا|فيكسه|فيكسى|فكسا|فكسه|بيكسا|ويكسا|ڤيكسا)(?=$|[\s,،.!?؟])/i,
  // English / transliterated variants of "Ya Vexa" / "Hey Vexa" / "Vexsa"
  /(?:^|[\s,.!?])(?:(?:ya|yah|hey|hi|ok|okay)\s+)?(?:vexa|vexsa|vixa|fiksa|bexa|fexa)(?=$|[\s,.!?])/i,
];

export interface WakeMatchResult {
  matched: boolean;
  trailingCommand: string;
}

export function matchYaVexsaWakeWord(transcript: string): WakeMatchResult {
  const clean = transcript.replace(/\s+/g, " ").trim();
  if (!clean) return { matched: false, trailingCommand: "" };

  for (const pattern of WAKE_WORD_PATTERNS) {
    const match = pattern.exec(clean);
    if (match) {
      const endIndex = match.index + match[0].length;
      const trailing = clean
        .slice(endIndex)
        .replace(/^[\s,،.!?:;\-—]+/, "")
        .trim();
      return {
        matched: true,
        trailingCommand: trailing,
      };
    }
  }
  return { matched: false, trailingCommand: "" };
}

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
}

export interface WakeWordControllerOptions {
  shouldPauseRecognition: () => boolean;
  onWakeDetected: (trailingCommand: string) => void;
  onPermissionDenied?: () => void;
  onUnsupported?: () => void;
  onStateChange?: (active: boolean) => void;
}

export class AlwaysOnWakeController {
  private recognition: BrowserSpeechRecognition | null = null;
  private running = false;
  private restartTimer: number | null = null;
  private pauseCheckTimer: number | null = null;
  private lastTriggerAt = 0;
  private wakeLock: WakeLockSentinelLike | null = null;
  private visibilityListener: (() => void) | null = null;
  private readonly options: WakeWordControllerOptions;

  constructor(options: WakeWordControllerOptions) {
    this.options = options;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public start(): boolean {
    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) {
      this.options.onUnsupported?.();
      this.options.onStateChange?.(false);
      return false;
    }

    if (this.running) return true;
    this.running = true;
    this.options.onStateChange?.(true);
    void this.acquireScreenWakeLock();
    this.installVisibilityHandler();
    this.installMediaSessionTrigger();
    this.startRecognitionCycle();
    return true;
  }

  public stop(): void {
    this.running = false;
    this.options.onStateChange?.(false);
    this.clearTimers();
    this.stopRecognitionInstance();
    this.removeVisibilityHandler();
    void this.releaseScreenWakeLock();
  }

  public pauseNow(): void {
    if (!this.running) return;
    this.clearTimers();
    this.stopRecognitionInstance();
    this.pauseCheckTimer = window.setTimeout(() => {
      this.pauseCheckTimer = null;
      this.startRecognitionCycle();
    }, 500);
  }

  public nudgeResume(): void {
    if (!this.running) return;
    if (!this.recognition && !this.options.shouldPauseRecognition()) {
      this.scheduleNextStart(180);
    }
  }

  private clearTimers(): void {
    if (this.restartTimer !== null) {
      window.clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.pauseCheckTimer !== null) {
      window.clearTimeout(this.pauseCheckTimer);
      this.pauseCheckTimer = null;
    }
  }

  private scheduleNextStart(delayMs: number): void {
    if (!this.running) return;
    if (this.restartTimer !== null) {
      window.clearTimeout(this.restartTimer);
    }
    this.restartTimer = window.setTimeout(() => {
      this.restartTimer = null;
      this.startRecognitionCycle();
    }, delayMs);
  }

  private stopRecognitionInstance(): void {
    const rec = this.recognition;
    if (!rec) return;
    this.recognition = null;
    try {
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      rec.abort();
    } catch {
      // Ignore stop errors
    }
  }

  private startRecognitionCycle(): void {
    if (!this.running || this.recognition) return;

    if (this.options.shouldPauseRecognition()) {
      if (this.pauseCheckTimer !== null) {
        window.clearTimeout(this.pauseCheckTimer);
      }
      this.pauseCheckTimer = window.setTimeout(() => {
        this.pauseCheckTimer = null;
        this.startRecognitionCycle();
      }, 450);
      return;
    }

    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) {
      this.stop();
      this.options.onUnsupported?.();
      return;
    }

    try {
      const rec = new Ctor();
      // Egyptian Arabic handles both "يا فيكسا" and common "Ya Vexa" pronunciation on Chrome Android
      rec.lang = "ar-EG";
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 3;

      let settledCycleTrigger = false;

      rec.onresult = (event) => {
        if (!this.running || settledCycleTrigger || this.options.shouldPauseRecognition()) {
          return;
        }
        const now = Date.now();
        if (now - this.lastTriggerAt < 2200) return;

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          for (let altIdx = 0; altIdx < result.length; altIdx++) {
            const altText = result[altIdx]?.transcript ?? "";
            const { matched, trailingCommand } = matchYaVexsaWakeWord(altText);
            if (matched) {
              // Wait briefly on interim if user may still be finishing a command right after "Ya Vexa",
              // or trigger immediately if final or trailing command already clearly spoken.
              if (!result.isFinal && trailingCommand.length === 0 && altText.trim().length < 18) {
                settledCycleTrigger = true;
                this.lastTriggerAt = now;
                this.stopRecognitionInstance();
                this.options.onWakeDetected("");
                return;
              }
              if (result.isFinal || trailingCommand.length > 0) {
                settledCycleTrigger = true;
                this.lastTriggerAt = now;
                this.stopRecognitionInstance();
                this.options.onWakeDetected(trailingCommand);
                return;
              }
            }
          }
        }
      };

      rec.onerror = (event) => {
        if (!this.running) return;
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          this.stop();
          this.options.onPermissionDenied?.();
          return;
        }
        if (event.error === "audio-capture") {
          this.stopRecognitionInstance();
          this.scheduleNextStart(1200);
        }
      };

      rec.onend = () => {
        if (this.recognition === rec) {
          this.recognition = null;
        }
        if (this.running) {
          this.scheduleNextStart(260);
        }
      };

      this.recognition = rec;
      rec.start();
    } catch {
      this.recognition = null;
      if (this.running) {
        this.scheduleNextStart(900);
      }
    }
  }

  private async acquireScreenWakeLock(): Promise<void> {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    if (document.visibilityState !== "visible") return;
    try {
      const navWithWakeLock = navigator as Navigator & {
        wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
      };
      if (this.wakeLock && !this.wakeLock.released) return;
      const sentinel = await navWithWakeLock.wakeLock?.request("screen");
      if (sentinel) {
        this.wakeLock = sentinel;
      }
    } catch {
      // Wake Lock can be denied in battery saver mode; listener continues cleanly
    }
  }

  private async releaseScreenWakeLock(): Promise<void> {
    if (!this.wakeLock) return;
    const current = this.wakeLock;
    this.wakeLock = null;
    try {
      await current.release();
    } catch {
      // Ignore release errors
    }
  }

  private installVisibilityHandler(): void {
    this.removeVisibilityHandler();
    if (typeof document === "undefined") return;
    const onVisibility = () => {
      if (!this.running) return;
      if (document.visibilityState === "visible") {
        void this.acquireScreenWakeLock();
        this.nudgeResume();
      }
    };
    this.visibilityListener = onVisibility;
    document.addEventListener("visibilitychange", onVisibility);
  }

  private removeVisibilityHandler(): void {
    if (typeof document === "undefined" || !this.visibilityListener) return;
    document.removeEventListener("visibilitychange", this.visibilityListener);
    this.visibilityListener = null;
  }

  private installMediaSessionTrigger(): void {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler("play", () => {
        if (this.running && !this.options.shouldPauseRecognition()) {
          this.options.onWakeDetected("");
        }
      });
    } catch {
      // Ignore unsupported mediaSession actions
    }
  }
}
