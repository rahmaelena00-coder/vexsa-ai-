import "dotenv/config";
import os from "os";
import crypto from "crypto";
import express from "express";
import path from "path";
import fs from "fs/promises";
import { existsSync, readFileSync } from "fs";
import { type FunctionDeclaration, GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { Constants as EdgeTTSConstants, EdgeTTS } from "@andresaya/edge-tts";

const GEMINI_TTS_MODELS = [
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
] as const;
const GEMINI_TTS_VOICE_FALLBACK_ORDER = [
  "Puck",
] as const;
const GEMINI_TTS_DEFAULT_VOICE = GEMINI_TTS_VOICE_FALLBACK_ORDER[0];
const EDGE_TTS_ARABIC_FALLBACK_VOICE = "ar-SA-ZariyahNeural";
const EDGE_TTS_ENGLISH_FALLBACK_VOICE = "en-US-AriaNeural";
const ALLOWED_TTS_VOICES = new Set<string>([
  "Puck",
  "Kore",
  "Aoede",
  "Leda",
  "Zephyr",
  "Callirrhoe",
]);
const TTS_VOICE_CANONICAL_MAP = new Map<string, string>(
  Array.from(ALLOWED_TTS_VOICES).map((v) => [v.toLowerCase(), v])
);

function pickEdgeFallbackVoice(targetLocale: string): string | null {
  const lower = targetLocale.toLowerCase();
  if (lower.startsWith("ar")) return EDGE_TTS_ARABIC_FALLBACK_VOICE;
  if (lower.startsWith("en")) return EDGE_TTS_ENGLISH_FALLBACK_VOICE;
  return null;
}

function normalizeTtsVoice(rawVoice: unknown): string {
  const clean = typeof rawVoice === "string" ? rawVoice.trim().toLowerCase() : "";
  if (clean && TTS_VOICE_CANONICAL_MAP.has(clean)) {
    return TTS_VOICE_CANONICAL_MAP.get(clean) ?? GEMINI_TTS_DEFAULT_VOICE;
  }
  return GEMINI_TTS_DEFAULT_VOICE;
}

const GEMINI_TTS_QUOTA_COOLDOWN_MS = 60 * 1000;
const GEMINI_TTS_TIMEOUT_COOLDOWN_MS = 15 * 1000;
const GEMINI_TTS_CALL_TIMEOUT_MS = 5_000;
const GEMINI_TTS_OVERALL_BUDGET_MS = 12_000;
const GEMINI_TTS_SAMPLE_RATE = 24000;
const AOEDE_DAILY_LIMIT_PER_USER = Math.max(
  1,
  Math.min(10, Number(process.env.AOEDE_DAILY_LIMIT || 5) || 5)
);
const aoedeDailyUsage = new Map<string, { dateKey: string; count: number }>();

const geminiTtsQuotaCooldownUntil = new Map<string, number>();
const geminiTtsLastQuotaError = new Map<string, string>();

function getTtsUserKey(req: express.Request): string {
  const headerUserId =
    typeof req.headers["x-vexsa-user-id"] === "string"
      ? req.headers["x-vexsa-user-id"].trim().slice(0, 64)
      : "";
  if (headerUserId) return `uid:${headerUserId}`;
  const fwd =
    typeof req.headers["x-forwarded-for"] === "string"
      ? req.headers["x-forwarded-for"].split(",")[0]?.trim()
      : "";
  const ip = (fwd || req.ip || "anon").slice(0, 64);
  return `ip:${ip}`;
}

function checkAndConsumeAoedeQuota(req: express.Request): {
  allowed: boolean;
  remaining: number;
  limit: number;
} {
  const userKey = getTtsUserKey(req);
  const dateKey = new Date().toISOString().slice(0, 10);
  const existing = aoedeDailyUsage.get(userKey);
  const currentCount = existing && existing.dateKey === dateKey ? existing.count : 0;
  if (currentCount >= AOEDE_DAILY_LIMIT_PER_USER) {
    return { allowed: false, remaining: 0, limit: AOEDE_DAILY_LIMIT_PER_USER };
  }
  const nextCount = currentCount + 1;
  aoedeDailyUsage.set(userKey, { dateKey, count: nextCount });
  if (aoedeDailyUsage.size > 2000) {
    for (const [k, entry] of aoedeDailyUsage.entries()) {
      if (entry.dateKey !== dateKey) {
        aoedeDailyUsage.delete(k);
      }
    }
  }
  return {
    allowed: true,
    remaining: Math.max(0, AOEDE_DAILY_LIMIT_PER_USER - nextCount),
    limit: AOEDE_DAILY_LIMIT_PER_USER,
  };
}

const EDGE_TTS_429_COOLDOWN_MS = 30 * 1000;
let edgeTts429CooldownUntil = 0;
const edgeTtsInFlight = new Map<
  string,
  Promise<{ ok: true; buffer: Buffer; mimeType: string } | { ok: false; status: number; error: string }>
>();

async function synthesizeWithEdgeTts(
  text: string,
  voiceName: string,
  clientTag: string
): Promise<{ ok: true; buffer: Buffer; mimeType: string } | { ok: false; status: number; error: string }> {
  if (Date.now() < edgeTts429CooldownUntil) {
    return {
      ok: false,
      status: 429,
      error: "Microsoft Edge TTS temporarily rate-limited (cooldown active).",
    };
  }

  const inFlightKey = `${voiceName}|${text}`;
  const existing = edgeTtsInFlight.get(inFlightKey);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<
    { ok: true; buffer: Buffer; mimeType: string } | { ok: false; status: number; error: string }
  > => {
    const maxAttempts = 2;
    let lastStatus = 502;
    let lastError = "Microsoft Edge TTS synthesis failed.";

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const tts = new EdgeTTS({ timeout: 8500 });
        const result = await tts.generate(text, voiceName, {
          outputFormat: EdgeTTSConstants.OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,
          timeout: 8500,
        });
        const buf = Buffer.isBuffer(result.audio) ? result.audio : Buffer.from(result.audio);
        if (buf.length > 0) {
          edgeTts429CooldownUntil = 0;
          console.info(
            `[tts:edge] Success client=${clientTag} voice=${voiceName} attempt=${attempt} bytes=${buf.length}`
          );
          return { ok: true, buffer: buf, mimeType: "audio/mpeg" };
        }
        lastStatus = 502;
        lastError = "Microsoft Edge TTS returned empty audio.";
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Microsoft Edge TTS failed.";
        const rawStatus = (err as { status?: unknown })?.status;
        const is429 =
          rawStatus === 429 || /\b429\b|too many requests|rate.?limit/i.test(msg);
        const errStatus = is429
          ? 429
          : typeof rawStatus === "number"
            ? rawStatus
            : 502;
        lastStatus = errStatus;
        lastError = msg;

        if (is429) {
          console.info(
            `[tts:edge] Rate-limited (429) client=${clientTag} voice=${voiceName} attempt=${attempt}/${maxAttempts}`
          );
          if (attempt < maxAttempts) {
            const backoffMs = 1500 + Math.floor(Math.random() * 600);
            await new Promise((resolve) => setTimeout(resolve, backoffMs));
            continue;
          }
          edgeTts429CooldownUntil = Date.now() + EDGE_TTS_429_COOLDOWN_MS;
        } else {
          console.info(
            `[tts:edge] Attempt ${attempt}/${maxAttempts} failed client=${clientTag} voice=${voiceName} status=${errStatus}: ${msg}`
          );
          if (attempt < maxAttempts) {
            await new Promise((resolve) => setTimeout(resolve, 600));
          }
        }
      }
    }

    return { ok: false, status: lastStatus, error: lastError };
  })();

  edgeTtsInFlight.set(inFlightKey, task);
  try {
    return await task;
  } finally {
    edgeTtsInFlight.delete(inFlightKey);
  }
}

function detectTtsClientTag(req: express.Request): string {
  const explicit = typeof req.headers["x-vexsa-client"] === "string" ? req.headers["x-vexsa-client"].trim() : "";
  if (explicit) return explicit.slice(0, 64);
  const ua = typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"] : "";
  if (/VexsaAndroidApp|Dalvik/i.test(ua)) return "android-apk";
  return "web";
}

function sanitizeTtsText(rawText: string): string {
  const normalizedText = rawText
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
  if (normalizedText.length <= 3000) return normalizedText;
  const slice = normalizedText.slice(0, 3000);
  const lastStop = Math.max(
    slice.lastIndexOf("."),
    slice.lastIndexOf("!"),
    slice.lastIndexOf("?"),
    slice.lastIndexOf("؟"),
    slice.lastIndexOf("\n")
  );
  if (lastStop >= 1500) return slice.slice(0, lastStop + 1).trim();
  const lastSpace = slice.lastIndexOf(" ");
  return lastSpace >= 1500 ? slice.slice(0, lastSpace).trim() : slice.trim();
}

function wrapPcmAsWav(pcm: Buffer, sampleRate = GEMINI_TTS_SAMPLE_RATE): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * 2;
  header.write("RIFF", 0, 4, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8, 4, "ascii");
  header.write("fmt ", 12, 4, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write("data", 36, 4, "ascii");
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function stripWavHeader(buffer: Buffer): Buffer {
  if (
    buffer.length > 44 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WAVE"
  ) {
    let offset = 12;
    while (offset + 8 <= buffer.length) {
      const id = buffer.toString("ascii", offset, offset + 4);
      const size = buffer.readUInt32LE(offset + 4);
      if (id === "data") {
        const start = offset + 8;
        return buffer.subarray(start, Math.min(buffer.length, start + size));
      }
      offset += 8 + size + (size % 2);
    }
    return buffer.subarray(44);
  }
  return buffer;
}

const ttsClientCache = new Map<string, GoogleGenAI>();
const ttsAi = process.env.GEMINI_API_KEY?.trim()
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY.trim(),
      apiVersion: "v1beta",
      httpOptions: {
        timeout: GEMINI_TTS_CALL_TIMEOUT_MS,
        retryOptions: { attempts: 1 },
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    })
  : null;

function getGeminiTtsClient(apiKey: string): GoogleGenAI {
  const trimmed = apiKey.trim();
  if (ttsAi && process.env.GEMINI_API_KEY?.trim() === trimmed) {
    return ttsAi;
  }
  const existing = ttsClientCache.get(trimmed);
  if (existing) return existing;
  const created = new GoogleGenAI({
    apiKey: trimmed,
    apiVersion: "v1beta",
    httpOptions: {
      timeout: GEMINI_TTS_CALL_TIMEOUT_MS,
      retryOptions: { attempts: 1 },
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
  ttsClientCache.set(trimmed, created);
  return created;
}

const TTS_LOCALE_LANGUAGE_NAMES: Record<string, string> = {
  "ar-EG": "Egyptian Arabic",
  "en-US": "English",
  "fr-FR": "French",
  "de-DE": "German",
  "tr-TR": "Turkish",
  "es-ES": "Spanish",
  "it-IT": "Italian",
  "pt-BR": "Portuguese",
  "nl-NL": "Dutch",
  "pl-PL": "Polish",
  "sv-SE": "Swedish",
  "id-ID": "Indonesian",
  "ru-RU": "Russian",
  "el-GR": "Greek",
  "ja-JP": "Japanese",
  "ko-KR": "Korean",
  "zh-CN": "Chinese",
  "hi-IN": "Hindi",
  "ur-PK": "Urdu",
};

function detectSpeechLocaleFromText(text: string): string | null {
  const clean = text.trim();
  if (!clean) return null;

  if (/[\u067E\u0686\u0698\u06AF\u06BA\u06C1\u06D2\u0679\u0688\u0691]/.test(clean)) return "ur-PK";
  if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(clean)) return "ar-EG";
  if (/[\u0400-\u04FF]/.test(clean)) return "ru-RU";
  if (/[\u0370-\u03FF]/.test(clean)) return "el-GR";
  if (/[\u3040-\u30FF]/.test(clean)) return "ja-JP";
  if (/[\uAC00-\uD7AF]/.test(clean)) return "ko-KR";
  if (/[\u4E00-\u9FFF]/.test(clean)) return "zh-CN";
  if (/[\u0900-\u097F]/.test(clean)) return "hi-IN";

  const lower = clean.toLowerCase();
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

  if (/[ğışİ]/.test(clean)) scores["tr-TR"] += 3.5;
  if (/[çöü]/i.test(clean)) scores["tr-TR"] += 0.7;
  if (/ß/.test(clean)) scores["de-DE"] += 3.5;
  if (/[äöü]/i.test(clean)) scores["de-DE"] += 1.4;
  if (/[œæàâèêëîïôùûÿ]/i.test(clean)) scores["fr-FR"] += 2.2;
  if (/[¿¡ñ]/i.test(clean)) scores["es-ES"] += 3.5;
  if (/[áíóú]/i.test(clean)) scores["es-ES"] += 1.2;
  if (/[ãõ]/i.test(clean)) scores["pt-BR"] += 3.0;
  if (/[ąćęłńśźż]/i.test(clean)) scores["pl-PL"] += 3.5;
  if (/å/i.test(clean)) scores["sv-SE"] += 2.5;
  if (/é/i.test(clean)) {
    scores["fr-FR"] += 0.7;
    scores["es-ES"] += 0.5;
    scores["pt-BR"] += 0.4;
  }

  const addMatches = (
    key: keyof typeof scores,
    re: RegExp,
    weight = 1.4
  ) => {
    const m = lower.match(re);
    if (m) scores[key] += m.length * weight;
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
    /\b(bonjour|bonsoir|salut|coucou|merci|beaucoup|comment|ça|ca|je|suis|j'ai|c'est|est-ce|tu|es|vous|nous|avec|pour|dans|sur|pas|oui|non|pourquoi|quand|qui|très|tres|bien|mal|mon|ma|mes|ton|ta|une|des|les|du|au|aux|mais|donc|alors|parce|veux|peux|plait|plaît|aujourd'hui|demain|amie|ami|parle|français|francais)\b/g
  );
  addMatches(
    "es-ES",
    /\b(hola|buenos|buenas|días|dias|tardes|noches|gracias|muchas|cómo|como|estás|estas|está|esta|qué|que|tal|por|favor|quiero|puedo|tengo|estoy|eres|soy|somos|con|para|pero|porque|dónde|donde|cuándo|cuando|quién|quien|muy|bien|mal|adiós|adios|sí|si|también|tambien|todo|todos|nada|algo|mi|mis|tu|tus|una|uno|los|las|del|amiga|amigo|español|espanol)\b/g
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

  if (/[a-zA-Z]/.test(clean)) {
    return "en-US";
  }

  return null;
}

function normalizeSulafatLocale(rawLang: unknown, text: string): string {
  const detectedFromText = detectSpeechLocaleFromText(text);
  if (detectedFromText) {
    return detectedFromText;
  }

  const hint = typeof rawLang === "string" ? rawLang.trim().replace(/_/g, "-") : "";
  if (hint && hint.toLowerCase() !== "auto") {
    const lower = hint.toLowerCase();
    const knownMatch = Object.keys(TTS_LOCALE_LANGUAGE_NAMES).find(
      (k) => k.toLowerCase() === lower || k.toLowerCase().startsWith(`${lower.split("-")[0]}-`)
    );
    if (knownMatch) return knownMatch;
    if (/^[a-z]{2,3}(?:-[a-z0-9]{2,4})?$/i.test(hint)) return hint;
  }
  return "en-US";
}

function buildSulafatStylePrompt(
  locale: string,
  pitch: number,
  rate: number,
  voiceName: string = GEMINI_TTS_DEFAULT_VOICE
): string {
  const safePitch = Number.isFinite(pitch) ? Math.min(1.15, Math.max(0.95, pitch)) : 1.0;
  const safeRate = Number.isFinite(rate) ? Math.min(0.95, Math.max(0.75, rate)) : 0.85;
  if (locale === "ar-EG") {
    return `Speak in natural Egyptian Arabic (ar-EG) using Google Gemini TTS female voice ${voiceName}. Style: warm, soft, natural, Egyptian girly voice. Tone: friendly, sweet, gentle, and loving. Speed: calm, unhurried, and super clear (around ${safeRate.toFixed(2)}x pace) at a natural gentle pitch (${safePitch.toFixed(2)}x). Pronounce every word softly and warmly with gentle pauses, never rushed or robotic.`;
  }
  const langName = TTS_LOCALE_LANGUAGE_NAMES[locale] || locale;
  return `Speak in natural ${langName} (${locale}) matching the exact language of the text using Google Gemini TTS female voice ${voiceName}. Style: warm, soft, natural female voice. Tone: friendly, sweet, gentle, and expressive. Speed: calm, unhurried, and clear (around ${safeRate.toFixed(2)}x pace) at a natural gentle pitch (${safePitch.toFixed(2)}x). Pronounce every word naturally in ${langName} with warmth and clarity, never rushed or robotic.`;
}

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS ? os.tmpdir() : process.cwd();

const MANAGER_PASSWORD = process.env.MANAGER_PASSWORD || "2426";
const HAYA_ADMIN_PASSWORD =
  process.env.ADMIN_HAYA_PASSWORD?.trim() || MANAGER_PASSWORD;
const STATS_FILE_PATH = path.join(DATA_DIR, ".wameed-stats.json");
const AUTH_FILE_PATH = path.join(DATA_DIR, ".wameed-auth.json");
const SESSION_COOKIE_NAME = "wameed_session";

const MAX_MONTHLY_IMAGES = 50;

const DEFAULT_ADMIN_EMAIL = "rahmaelena00@gmail.com";

type UserRole = "admin" | "user";

function isAdminEmail(email?: string | null): boolean {
  if (typeof email !== "string") return false;
  return email.trim().toLowerCase() === DEFAULT_ADMIN_EMAIL;
}

function resolveUserRole(email?: string | null, explicitRole?: unknown): UserRole {
  if (isAdminEmail(email)) return "admin";
  if (typeof explicitRole === "string" && explicitRole.trim().toLowerCase() === "admin") {
    return "admin";
  }
  return "user";
}

function isAdminUser(user?: { email?: string | null; role?: unknown } | null): boolean {
  if (!user) return false;
  return isAdminEmail(user.email);
}

function isUuid(val?: string | null): boolean {
  return (
    typeof val === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val.trim())
  );
}

function normalizeInternationalPhone(raw?: string): string {
  if (typeof raw !== "string") return "";
  const cleaned = raw.trim().replace(/[\s\-().]+/g, "");
  if (!cleaned) return "";
  const normalized = cleaned.startsWith("00") ? `+${cleaned.slice(2)}` : cleaned;
  return /^\+[1-9]\d{6,14}$/.test(normalized) ? normalized : "";
}

interface AuthAccount {
  id: string;
  name: string;
  email: string;
  phone?: string;
  countryIso?: string;
  role?: UserRole;
  provider: "email" | "phone" | "google";
  passwordHash?: string;
  createdAt: number;
}

interface PersistedAuthStore {
  secret: string;
  accounts: AuthAccount[];
}

interface PublicAuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  provider: "email" | "phone" | "google";
}

function loadAuthStore(): PersistedAuthStore {
  try {
    if (existsSync(AUTH_FILE_PATH)) {
      const raw = readFileSync(AUTH_FILE_PATH, "utf8");
      const parsed = JSON.parse(raw) as Partial<PersistedAuthStore>;
      return {
        secret:
          typeof parsed.secret === "string" && parsed.secret.length >= 32
            ? parsed.secret
            : crypto.randomBytes(32).toString("hex"),
        accounts: Array.isArray(parsed.accounts)
          ? parsed.accounts.map((acc) => ({
              ...acc,
              role: resolveUserRole(acc.email, acc.role),
            }))
          : [],
      };
    }
  } catch {
    // Fallback to fresh store
  }
  return {
    secret: crypto.randomBytes(32).toString("hex"),
    accounts: [],
  };
}

const authStore: PersistedAuthStore = loadAuthStore();

function persistAuthStore(): void {
  void fs
    .writeFile(AUTH_FILE_PATH, JSON.stringify(authStore), "utf8")
    .catch(() => {
      // ignore disk write error
    });
}

if (!IS_SERVERLESS && !existsSync(AUTH_FILE_PATH)) {
  persistAuthStore();
}

function getSessionSecret(): string {
  return process.env.SESSION_SECRET?.trim() || authStore.secret;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const expectedBuf = Buffer.from(expectedHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, derivedBuf);
}

function createSessionToken(user: PublicAuthUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      name: user.name,
      email: user.email,
      ...(user.phone ? { phone: user.phone } : {}),
      role: resolveUserRole(user.email, user.role),
      provider: user.provider,
      iat: Date.now(),
    })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifySessionToken(token?: string): PublicAuthUser | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as Partial<PublicAuthUser>;
    const cleanEmail = typeof parsed.email === "string" ? parsed.email.trim().toLowerCase() : "";
    const cleanPhone = normalizeInternationalPhone(
      typeof parsed.phone === "string" ? parsed.phone : ""
    );
    if (
      typeof parsed.id === "string" &&
      typeof parsed.name === "string" &&
      (cleanEmail.includes("@") || Boolean(cleanPhone))
    ) {
      return {
        id: parsed.id,
        name: parsed.name,
        email: cleanEmail,
        ...(cleanPhone ? { phone: cleanPhone } : {}),
        role: resolveUserRole(cleanEmail, parsed.role),
        provider:
          parsed.provider === "google"
            ? "google"
            : parsed.provider === "phone"
              ? "phone"
              : "email",
      };
    }
    return null;
  } catch {
    return null;
  }
}

function createAdminAccessToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      email: email.trim().toLowerCase(),
      exp: Date.now() + 12 * 60 * 60 * 1000,
    })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(`admin:${payload}`)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyAdminAccessToken(token: string | undefined, expectedEmail: string): boolean {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(`admin:${payload}`)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { email?: string; exp?: number };
    return (
      typeof parsed.email === "string" &&
      parsed.email.trim().toLowerCase() === expectedEmail.trim().toLowerCase() &&
      typeof parsed.exp === "number" &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

function parseCookies(header?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const val = decodeURIComponent(part.slice(eq + 1).trim());
    if (key) out[key] = val;
  }
  return out;
}

function extractAuthenticatedUser(req: express.Request): PublicAuthUser | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const bearerUser = verifySessionToken(authHeader.slice(7).trim());
    if (bearerUser) return bearerUser;
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  return verifySessionToken(cookieToken);
}

const supabaseUserCache = new Map<string, { user: PublicAuthUser; expiresAt: number }>();

async function verifySupabaseBearerToken(token: string): Promise<PublicAuthUser | null> {
  const supabaseUrl = (
    readValidEnvKey("VITE_SUPABASE_URL") ||
    readValidEnvKey("SUPABASE_URL") ||
    ""
  ).replace(/\/+$/, "");
  const supabaseAnonKey =
    readValidEnvKey("VITE_SUPABASE_ANON_KEY") ||
    readValidEnvKey("SUPABASE_ANON_KEY") ||
    "";
  if (!supabaseUrl || !supabaseAnonKey || !token) return null;

  const cacheKey = crypto.createHash("sha256").update(token).digest("hex");
  const cached = supabaseUserCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.user;
  }

  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: supabaseAnonKey,
      },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      id?: string;
      email?: string;
      app_metadata?: { role?: string };
      user_metadata?: { full_name?: string; name?: string; role?: string };
    };
    if (!data?.id || !data?.email) return null;
    const cleanEmail = data.email.trim().toLowerCase();
    const metaName =
      typeof data.user_metadata?.full_name === "string"
        ? data.user_metadata.full_name.trim()
        : typeof data.user_metadata?.name === "string"
          ? data.user_metadata.name.trim()
          : "";
    const explicitRole = data.app_metadata?.role ?? data.user_metadata?.role;
    const resolved: PublicAuthUser = {
      id: data.id,
      name: metaName || cleanEmail.split("@")[0] || "User",
      email: cleanEmail,
      role: resolveUserRole(cleanEmail, explicitRole),
      provider: "email",
    };
    supabaseUserCache.set(cacheKey, { user: resolved, expiresAt: Date.now() + 300_000 });
    return resolved;
  } catch {
    return null;
  }
}

async function fetchUserRoleFromSupabase(
  user: PublicAuthUser,
  bearer?: string
): Promise<UserRole> {
  if (isAdminUser(user)) return "admin";
  const cfg = getSupabaseDbConfig(bearer);
  if (!cfg) return resolveUserRole(user.email, user.role);
  try {
    const cleanEmail = user.email.trim().toLowerCase();
    const filter = isUuid(user.id)
      ? `or=(auth_uid.eq.${encodeURIComponent(user.id)},email.ilike.${encodeURIComponent(cleanEmail)})`
      : `email=ilike.${encodeURIComponent(cleanEmail)}`;
    const res = await fetch(`${cfg.url}/rest/v1/users?select=role&${filter}&limit=1`, {
      method: "GET",
      headers: {
        apikey: cfg.apikey,
        Authorization: `Bearer ${cfg.authBearer}`,
      },
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const rows = (await res.json()) as Array<{ role?: string }>;
      if (Array.isArray(rows) && rows[0]?.role) {
        return resolveUserRole(cleanEmail, rows[0].role);
      }
    }
  } catch {
    // Non-fatal fallback
  }
  return resolveUserRole(user.email, user.role);
}

async function resolveAuthenticatedUser(req: express.Request): Promise<PublicAuthUser | null> {
  const local = extractAuthenticatedUser(req);
  if (local) return local;

  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) {
      return await verifySupabaseBearerToken(token);
    }
  }
  return null;
}

function setSessionCookie(res: express.Response, token: string): void {
  const maxAge = 30 * 24 * 60 * 60;
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`
  );
}

function clearSessionCookie(res: express.Response): void {
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

function toPublicAuthUser(account: AuthAccount): PublicAuthUser {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    ...(account.phone ? { phone: account.phone } : {}),
    role: resolveUserRole(account.email, account.role),
    provider: account.provider,
  };
}

interface AdminUserEntry {
  id: string;
  authUid?: string;
  visitorId: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  enteredAt: number;
  lastSeenAt: number;
  messageCount: number;
  imageCount: number;
  monthlyImageCount?: number;
  imageMonthKey?: string;
  isUnlimited?: boolean;
  activatedCode?: string;
}

interface AdminConversationEntry {
  id: string;
  userId: string;
  authUid?: string;
  userEmail: string;
  userPhone?: string;
  title: string;
  mode: string;
  createdAt: number;
  updatedAt: number;
}

interface AdminChatEntry {
  id: string;
  conversationId?: string;
  conversationTitle?: string;
  userId: string;
  authUid?: string;
  userName: string;
  userEmail: string;
  userPhone?: string;
  text: string;
  reply: string;
  mode: string;
  hasImage?: boolean;
  hasAudio?: boolean;
  createdAt: number;
  visitorTag: string;
}

interface ActivationCodeEntry {
  code: string;
  createdAt: number;
  used: boolean;
  usedAt?: number;
  usedByUserId?: string;
  usedByName?: string;
  usedByEmail?: string;
}

interface HayaMessageEntry {
  id: string;
  source: "contact" | "chat";
  name: string;
  phone: string;
  email?: string;
  message: string;
  createdAt: number;
}

interface HayaVisitorEntry {
  id: string;
  visitorId: string;
  name: string;
  phone: string;
  email?: string;
  page?: string;
  visitedAt: number;
}

interface PersistedStats {
  visitorsByDate: Record<string, string[]>;
  visitsCountByDate: Record<string, number>;
  imagesByDate: Record<string, number>;
  totalImagesCreated: number;
  users: AdminUserEntry[];
  conversations: AdminConversationEntry[];
  messages: AdminChatEntry[];
  activationCodes: ActivationCodeEntry[];
  hayaMessages: HayaMessageEntry[];
  hayaVisitors: HayaVisitorEntry[];
  deletedHayaMessageIds: string[];
}

function getTodayDateKey(): string {
  return new Date().toLocaleDateString("en-CA");
}

function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function syncUserMonthlyBucket(user: AdminUserEntry): number {
  const monthKey = getCurrentMonthKey();
  if (user.imageMonthKey !== monthKey) {
    user.imageMonthKey = monthKey;
    user.monthlyImageCount = 0;
    scheduleStatsPersist();
  }
  return Math.max(0, user.monthlyImageCount ?? 0);
}

function generateActivationCodeString(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const pick = (len: number) =>
    Array.from({ length: len }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
  return `WMD-${pick(4)}-${pick(4)}`;
}

function loadPersistedStats(): PersistedStats {
  const empty: PersistedStats = {
    visitorsByDate: {},
    visitsCountByDate: {},
    imagesByDate: {},
    totalImagesCreated: 0,
    users: [],
    conversations: [],
    messages: [],
    activationCodes: [],
    hayaMessages: [],
    hayaVisitors: [],
    deletedHayaMessageIds: [],
  };
  try {
    if (!existsSync(STATS_FILE_PATH)) return empty;
    const raw = readFileSync(STATS_FILE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedStats>;
    return {
      visitorsByDate: parsed.visitorsByDate && typeof parsed.visitorsByDate === "object" ? parsed.visitorsByDate : {},
      visitsCountByDate: parsed.visitsCountByDate && typeof parsed.visitsCountByDate === "object" ? parsed.visitsCountByDate : {},
      imagesByDate: parsed.imagesByDate && typeof parsed.imagesByDate === "object" ? parsed.imagesByDate : {},
      totalImagesCreated: typeof parsed.totalImagesCreated === "number" ? parsed.totalImagesCreated : 0,
      users: Array.isArray(parsed.users)
        ? parsed.users.slice(0, 5000).map((u) => {
            const cleanEmail = (u.email || "").trim().toLowerCase();
            return {
              ...u,
              email: cleanEmail,
              role: resolveUserRole(cleanEmail, u.role),
            };
          })
        : [],
      conversations: Array.isArray(parsed.conversations)
        ? parsed.conversations.slice(0, 5000)
        : [],
      messages: Array.isArray(parsed.messages)
        ? parsed.messages.slice(0, 5000).map((m) => ({
            ...m,
            userEmail: m.userEmail || "",
          }))
        : [],
      activationCodes: Array.isArray(parsed.activationCodes)
        ? parsed.activationCodes.slice(0, 500).map((c) => {
            const { usedByPhone: _legacyPhone, ...rest } = c as ActivationCodeEntry & {
              usedByPhone?: string;
            };
            return rest;
          })
        : [],
      hayaMessages: Array.isArray(parsed.hayaMessages)
        ? parsed.hayaMessages.slice(0, 5000)
        : [],
      hayaVisitors: Array.isArray(parsed.hayaVisitors)
        ? parsed.hayaVisitors.slice(0, 5000)
        : [],
      deletedHayaMessageIds: Array.isArray(parsed.deletedHayaMessageIds)
        ? parsed.deletedHayaMessageIds.slice(0, 5000)
        : [],
    };
  } catch {
    return empty;
  }
}

const serverStats: PersistedStats = loadPersistedStats();
let saveStatsTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleStatsPersist(immediate = false): void {
  if (immediate) {
    if (saveStatsTimer) {
      clearTimeout(saveStatsTimer);
      saveStatsTimer = null;
    }
    void fs
      .writeFile(STATS_FILE_PATH, JSON.stringify(serverStats), "utf8")
      .catch(() => undefined);
    return;
  }
  if (saveStatsTimer) return;
  saveStatsTimer = setTimeout(() => {
    saveStatsTimer = null;
    void fs
      .writeFile(STATS_FILE_PATH, JSON.stringify(serverStats), "utf8")
      .catch(() => undefined);
  }, 400);
}

function getSupabaseDbConfig(overrideBearer?: string): {
  url: string;
  apikey: string;
  authBearer: string;
} | null {
  const url = (
    readValidEnvKey("SUPABASE_URL") ||
    readValidEnvKey("VITE_SUPABASE_URL") ||
    ""
  ).replace(/\/+$/, "");
  if (!url) return null;

  const serviceRoleKey = readValidEnvKey("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey =
    readValidEnvKey("SUPABASE_ANON_KEY") ||
    readValidEnvKey("VITE_SUPABASE_ANON_KEY") ||
    "";

  if (serviceRoleKey) {
    return {
      url,
      apikey: serviceRoleKey,
      authBearer: serviceRoleKey,
    };
  }
  if (anonKey && overrideBearer) {
    return {
      url,
      apikey: anonKey,
      authBearer: overrideBearer,
    };
  }
  return null;
}

function getRequestBearerToken(req: express.Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  return undefined;
}

async function syncUserToSupabase(user: AdminUserEntry, userBearer?: string): Promise<void> {
  const cfg = getSupabaseDbConfig(userBearer);
  if (!cfg) return;
  try {
    await fetch(`${cfg.url}/rest/v1/users?on_conflict=id`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.apikey,
        Authorization: `Bearer ${cfg.authBearer}`,
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({
        id: user.id,
        ...(isUuid(user.authUid) ? { auth_uid: user.authUid } : {}),
        visitor_id: user.visitorId,
        name: user.name,
        email: user.email,
        phone: user.phone ?? "",
        role: resolveUserRole(user.email, user.role),
        entered_at: user.enteredAt,
        last_seen_at: user.lastSeenAt,
        message_count: user.messageCount,
        image_count: user.imageCount,
        monthly_image_count: user.monthlyImageCount ?? 0,
        image_month_key: user.imageMonthKey ?? "",
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Non-fatal mirror failure
  }
}

async function syncConversationToSupabase(
  conv: AdminConversationEntry,
  userBearer?: string
): Promise<void> {
  const cfg = getSupabaseDbConfig(userBearer);
  if (!cfg) return;
  try {
    await fetch(`${cfg.url}/rest/v1/conversations?on_conflict=id`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.apikey,
        Authorization: `Bearer ${cfg.authBearer}`,
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({
        id: conv.id,
        user_id: conv.userId,
        ...(isUuid(conv.authUid) ? { auth_uid: conv.authUid } : {}),
        user_email: conv.userEmail,
        user_phone: conv.userPhone ?? "",
        title: conv.title,
        mode: conv.mode,
        created_at: conv.createdAt,
        updated_at: conv.updatedAt,
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Non-fatal mirror failure
  }
}

async function syncMessageToSupabase(entry: AdminChatEntry, userBearer?: string): Promise<void> {
  const cfg = getSupabaseDbConfig(userBearer);
  if (!cfg) return;
  try {
    await fetch(`${cfg.url}/rest/v1/messages?on_conflict=id`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.apikey,
        Authorization: `Bearer ${cfg.authBearer}`,
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({
        id: entry.id,
        conversation_id: entry.conversationId ?? "",
        user_id: entry.userId,
        ...(isUuid(entry.authUid) ? { auth_uid: entry.authUid } : {}),
        user_name: entry.userName,
        user_email: entry.userEmail,
        user_phone: entry.userPhone ?? "",
        text: entry.text,
        reply: entry.reply,
        mode: entry.mode,
        has_image: Boolean(entry.hasImage),
        has_audio: Boolean(entry.hasAudio),
        visitor_tag: entry.visitorTag,
        created_at: entry.createdAt,
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Non-fatal mirror failure
  }
}

interface SupabaseUserRow {
  id?: string;
  auth_uid?: string;
  visitor_id?: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
  entered_at?: number | string;
  last_seen_at?: number | string;
  message_count?: number;
  image_count?: number;
  monthly_image_count?: number;
  image_month_key?: string;
}

interface SupabaseConversationRow {
  id?: string;
  user_id?: string;
  auth_uid?: string;
  user_email?: string;
  user_phone?: string;
  title?: string;
  mode?: string;
  created_at?: number | string;
  updated_at?: number | string;
}

interface SupabaseMessageRow {
  id?: string;
  conversation_id?: string;
  user_id?: string;
  auth_uid?: string;
  user_name?: string;
  user_email?: string;
  user_phone?: string;
  text?: string;
  reply?: string;
  mode?: string;
  has_image?: boolean;
  has_audio?: boolean;
  visitor_tag?: string;
  created_at?: number | string;
}

function parseTimestampMs(val: number | string | undefined, fallback: number): number {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) return num;
    const ms = Date.parse(val);
    if (Number.isFinite(ms)) return ms;
  }
  return fallback;
}

async function fetchAllFromSupabase(adminBearer?: string): Promise<{
  users: AdminUserEntry[];
  conversations: AdminConversationEntry[];
  messages: AdminChatEntry[];
} | null> {
  const cfg = getSupabaseDbConfig(adminBearer);
  if (!cfg) return null;

  try {
    const [usersRes, convsRes, msgsRes] = await Promise.all([
      fetch(`${cfg.url}/rest/v1/users?select=*&order=last_seen_at.desc&limit=5000`, {
        method: "GET",
        headers: {
          apikey: cfg.apikey,
          Authorization: `Bearer ${cfg.authBearer}`,
        },
        signal: AbortSignal.timeout(5000),
      }),
      fetch(`${cfg.url}/rest/v1/conversations?select=*&order=updated_at.desc&limit=5000`, {
        method: "GET",
        headers: {
          apikey: cfg.apikey,
          Authorization: `Bearer ${cfg.authBearer}`,
        },
        signal: AbortSignal.timeout(5000),
      }).catch(() => null),
      fetch(`${cfg.url}/rest/v1/messages?select=*&order=created_at.desc&limit=5000`, {
        method: "GET",
        headers: {
          apikey: cfg.apikey,
          Authorization: `Bearer ${cfg.authBearer}`,
        },
        signal: AbortSignal.timeout(5000),
      }),
    ]);

    const users: AdminUserEntry[] = [];
    const conversations: AdminConversationEntry[] = [];
    const messages: AdminChatEntry[] = [];

    if (usersRes.ok) {
      const rows = (await usersRes.json()) as SupabaseUserRow[];
      if (Array.isArray(rows)) {
        for (const r of rows) {
          if (!r?.id) continue;
          const now = Date.now();
          const cleanEmail = (r.email || "").trim().toLowerCase();
          users.push({
            id: r.id,
            ...(isUuid(r.auth_uid) ? { authUid: r.auth_uid } : {}),
            visitorId: r.visitor_id || "anon",
            name: r.name || "User",
            email: cleanEmail,
            ...(r.phone ? { phone: r.phone } : {}),
            role: resolveUserRole(cleanEmail, r.role),
            enteredAt: parseTimestampMs(r.entered_at, now),
            lastSeenAt: parseTimestampMs(r.last_seen_at, now),
            messageCount: typeof r.message_count === "number" ? r.message_count : 0,
            imageCount: typeof r.image_count === "number" ? r.image_count : 0,
            ...(typeof r.monthly_image_count === "number"
              ? { monthlyImageCount: r.monthly_image_count }
              : {}),
            ...(r.image_month_key ? { imageMonthKey: r.image_month_key } : {}),
          });
        }
      }
    }

    if (convsRes && convsRes.ok) {
      const rows = (await convsRes.json()) as SupabaseConversationRow[];
      if (Array.isArray(rows)) {
        for (const r of rows) {
          if (!r?.id) continue;
          const now = Date.now();
          conversations.push({
            id: r.id,
            userId: r.user_id || "",
            ...(isUuid(r.auth_uid) ? { authUid: r.auth_uid } : {}),
            userEmail: (r.user_email || "").trim().toLowerCase(),
            ...(r.user_phone ? { userPhone: r.user_phone } : {}),
            title: r.title || "",
            mode: r.mode || "chat",
            createdAt: parseTimestampMs(r.created_at, now),
            updatedAt: parseTimestampMs(r.updated_at, now),
          });
        }
      }
    }

    if (msgsRes.ok) {
      const rows = (await msgsRes.json()) as SupabaseMessageRow[];
      if (Array.isArray(rows)) {
        for (const r of rows) {
          if (!r?.id) continue;
          messages.push({
            id: r.id,
            ...(r.conversation_id ? { conversationId: r.conversation_id } : {}),
            userId: r.user_id || "",
            ...(isUuid(r.auth_uid) ? { authUid: r.auth_uid } : {}),
            userName: r.user_name || "User",
            userEmail: (r.user_email || "").trim().toLowerCase(),
            ...(r.user_phone ? { userPhone: r.user_phone } : {}),
            text: r.text || "",
            reply: r.reply || "",
            mode: r.mode || "chat",
            ...(r.has_image ? { hasImage: true } : {}),
            ...(r.has_audio ? { hasAudio: true } : {}),
            createdAt: parseTimestampMs(r.created_at, Date.now()),
            visitorTag: r.visitor_tag || "",
          });
        }
      }
    }

    return { users, conversations, messages };
  } catch {
    return null;
  }
}

function resolveUserIdentity(opts: {
  visitorId?: string;
  name?: string;
  email?: string;
  phone?: string;
}): { userId: string; visitorId: string; name: string; email: string; phone: string } {
  const cleanVisitor = (opts.visitorId || "").trim().slice(0, 64) || "anon";
  const cleanName = (opts.name || "").trim().slice(0, 80);
  const rawEmail = (opts.email || "").trim().toLowerCase().slice(0, 120);
  const isRealEmail = Boolean(rawEmail && rawEmail.includes("@"));
  const cleanPhone = normalizeInternationalPhone(opts.phone);
  const userId = isRealEmail
    ? `email:${rawEmail}`
    : cleanPhone
      ? `phone:${cleanPhone}`
      : `visitor:${cleanVisitor}`;
  return {
    userId,
    visitorId: cleanVisitor,
    name: cleanName || (cleanPhone ? cleanPhone : "User"),
    email: isRealEmail ? rawEmail : "",
    phone: cleanPhone,
  };
}

function upsertAdminUser(opts: {
  visitorId?: string;
  authUid?: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: UserRole;
  incrementMessage?: boolean;
  incrementImage?: number | boolean;
  userBearer?: string;
}): AdminUserEntry {
  const resolved = resolveUserIdentity(opts);
  const now = Date.now();
  const monthKey = getCurrentMonthKey();
  const imgDelta =
    typeof opts.incrementImage === "number"
      ? Math.max(0, Math.floor(opts.incrementImage))
      : opts.incrementImage
        ? 1
        : 0;

  let existing = serverStats.users.find(
    (u) =>
      u.id === resolved.userId ||
      (resolved.email && u.email?.toLowerCase() === resolved.email) ||
      (resolved.phone && u.phone === resolved.phone)
  );
  if (!existing && resolved.visitorId !== "anon") {
    const anonMatch = serverStats.users.find(
      (u) => u.visitorId === resolved.visitorId && (!u.email || u.email === "visitor") && !u.phone
    );
    if (anonMatch) {
      anonMatch.id = resolved.userId;
      existing = anonMatch;
    }
  }

  if (existing) {
    if (isUuid(opts.authUid)) {
      existing.authUid = opts.authUid;
    }
    if (resolved.name !== "User") {
      existing.name = resolved.name;
    }
    if (resolved.email) {
      existing.email = resolved.email;
    }
    if (resolved.phone) {
      existing.phone = resolved.phone;
    }
    existing.role = resolveUserRole(existing.email || resolved.email, opts.role ?? existing.role);
    if (resolved.visitorId !== "anon") {
      existing.visitorId = resolved.visitorId;
    }
    existing.lastSeenAt = now;
    syncUserMonthlyBucket(existing);
    if (opts.incrementMessage) {
      existing.messageCount += 1;
    }
    if (imgDelta > 0) {
      existing.imageCount += imgDelta;
      existing.monthlyImageCount = (existing.monthlyImageCount ?? 0) + imgDelta;
    }
    scheduleStatsPersist();
    void syncUserToSupabase(existing, opts.userBearer);
    return existing;
  }

  const created: AdminUserEntry = {
    id: resolved.userId,
    ...(isUuid(opts.authUid) ? { authUid: opts.authUid } : {}),
    visitorId: resolved.visitorId,
    name: resolved.name,
    email: resolved.email,
    ...(resolved.phone ? { phone: resolved.phone } : {}),
    role: resolveUserRole(resolved.email, opts.role),
    enteredAt: now,
    lastSeenAt: now,
    messageCount: opts.incrementMessage ? 1 : 0,
    imageCount: imgDelta,
    monthlyImageCount: imgDelta,
    imageMonthKey: monthKey,
  };
  serverStats.users.unshift(created);
  if (serverStats.users.length > 5000) {
    serverStats.users.length = 5000;
  }
  scheduleStatsPersist();
  void syncUserToSupabase(created, opts.userBearer);
  return created;
}

function recordAppVisit(
  visitorId: string,
  name?: string,
  email?: string,
  phone?: string,
  userBearer?: string,
  authUid?: string,
  role?: UserRole,
  page?: string
): void {
  const today = getTodayDateKey();
  const cleanId = visitorId.trim().slice(0, 64) || "anon";
  if (!Array.isArray(serverStats.visitorsByDate[today])) {
    serverStats.visitorsByDate[today] = [];
  }
  if (!serverStats.visitorsByDate[today].includes(cleanId)) {
    serverStats.visitorsByDate[today].push(cleanId);
  }
  serverStats.visitsCountByDate[today] = (serverStats.visitsCountByDate[today] ?? 0) + 1;
  upsertAdminUser({ visitorId: cleanId, authUid, name, email, phone, role, userBearer });

  const now = Date.now();
  const cleanPage = typeof page === "string" && page.trim() ? page.trim().slice(0, 120) : "/";
  const cleanName = typeof name === "string" && name.trim() ? name.trim().slice(0, 120) : "Website Visitor";
  const cleanPhone = typeof phone === "string" ? phone.trim().slice(0, 40) : "";
  const cleanEmail = typeof email === "string" ? email.trim().slice(0, 160) : "";
  const recentSameVisitor = serverStats.hayaVisitors.find(
    (v) =>
      v.visitorId === cleanId &&
      (v.page || "/") === cleanPage &&
      now - v.visitedAt < 60_000
  );
  if (recentSameVisitor) {
    if (cleanName && cleanName !== "Website Visitor") recentSameVisitor.name = cleanName;
    if (cleanPhone) recentSameVisitor.phone = cleanPhone;
    if (cleanEmail) recentSameVisitor.email = cleanEmail;
    recentSameVisitor.visitedAt = now;
  } else {
    serverStats.hayaVisitors.unshift({
      id: `vis_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      visitorId: cleanId,
      name: cleanName,
      phone: cleanPhone,
      ...(cleanEmail ? { email: cleanEmail } : {}),
      page: cleanPage,
      visitedAt: now,
    });
    if (serverStats.hayaVisitors.length > 5000) {
      serverStats.hayaVisitors.length = 5000;
    }
  }

  scheduleStatsPersist();
}

function recordImageCreated(opts?: {
  visitorId?: string;
  authUid?: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: UserRole;
  count?: number;
  userBearer?: string;
}): AdminUserEntry | null {
  const delta = Math.max(1, opts?.count ?? 1);
  const today = getTodayDateKey();
  serverStats.imagesByDate[today] = (serverStats.imagesByDate[today] ?? 0) + 1;
  serverStats.totalImagesCreated += 1;
  const user = opts
    ? upsertAdminUser({
        visitorId: opts.visitorId,
        authUid: opts.authUid,
        name: opts.name,
        email: opts.email,
        phone: opts.phone,
        role: opts.role,
        incrementImage: delta,
        userBearer: opts.userBearer,
      })
    : null;
  scheduleStatsPersist();
  return user;
}

function upsertAdminConversation(opts: {
  conversationId?: string;
  conversationTitle?: string;
  mode: string;
  user: AdminUserEntry;
  userBearer?: string;
}): AdminConversationEntry {
  const now = Date.now();
  const cleanConvId =
    typeof opts.conversationId === "string" && opts.conversationId.trim()
      ? opts.conversationId.trim().slice(0, 80)
      : `conv_${opts.user.id}_${opts.mode}`;
  const cleanTitle =
    typeof opts.conversationTitle === "string" && opts.conversationTitle.trim()
      ? opts.conversationTitle.trim().slice(0, 120)
      : opts.mode;

  let existing = serverStats.conversations.find((c) => c.id === cleanConvId);
  if (existing) {
    if (cleanTitle && (!existing.title || existing.title === opts.mode)) {
      existing.title = cleanTitle;
    }
    if (isUuid(opts.user.authUid)) {
      existing.authUid = opts.user.authUid;
    }
    existing.updatedAt = now;
    scheduleStatsPersist();
    void syncConversationToSupabase(existing, opts.userBearer);
    return existing;
  }

  const created: AdminConversationEntry = {
    id: cleanConvId,
    userId: opts.user.id,
    ...(isUuid(opts.user.authUid) ? { authUid: opts.user.authUid } : {}),
    userEmail: opts.user.email,
    ...(opts.user.phone ? { userPhone: opts.user.phone } : {}),
    title: cleanTitle,
    mode: opts.mode,
    createdAt: now,
    updatedAt: now,
  };
  serverStats.conversations.unshift(created);
  if (serverStats.conversations.length > 5000) {
    serverStats.conversations.length = 5000;
  }
  scheduleStatsPersist();
  void syncConversationToSupabase(created, opts.userBearer);
  return created;
}

function createChatLogEntry(opts: {
  text: string;
  reply?: string;
  mode: string;
  conversationId?: string;
  conversationTitle?: string;
  hasImage?: boolean;
  hasAudio?: boolean;
  visitorId?: string;
  authUid?: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  userRole?: UserRole;
  incrementMessage?: boolean;
  userBearer?: string;
}): AdminChatEntry | null {
  const cleanText = opts.text.trim();
  if (!cleanText && !opts.hasImage && !opts.hasAudio) return null;
  const user = upsertAdminUser({
    visitorId: opts.visitorId,
    authUid: opts.authUid,
    name: opts.userName,
    email: opts.userEmail,
    phone: opts.userPhone,
    role: opts.userRole,
    incrementMessage: opts.incrementMessage,
    userBearer: opts.userBearer,
  });
  const conv = upsertAdminConversation({
    conversationId: opts.conversationId,
    conversationTitle: opts.conversationTitle || cleanText.slice(0, 60),
    mode: opts.mode,
    user,
    userBearer: opts.userBearer,
  });
  const tagSource = (opts.visitorId || "user").replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase() || "USER";
  const entry: AdminChatEntry = {
    id: `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    conversationId: conv.id,
    conversationTitle: conv.title,
    userId: user.id,
    ...(isUuid(user.authUid) ? { authUid: user.authUid } : {}),
    userName: user.name,
    userEmail: user.email,
    ...(user.phone ? { userPhone: user.phone } : {}),
    text: cleanText
      ? cleanText.slice(0, 1500)
      : opts.hasAudio
        ? "[Voice message]"
        : "[Image sent]",
    reply: (opts.reply ?? "").slice(0, 2500),
    mode: opts.mode,
    ...(opts.hasImage ? { hasImage: true } : {}),
    ...(opts.hasAudio ? { hasAudio: true } : {}),
    createdAt: Date.now(),
    visitorTag: `User #${tagSource}`,
  };
  serverStats.messages.unshift(entry);
  if (serverStats.messages.length > 5000) {
    serverStats.messages.length = 5000;
  }
  serverStats.hayaMessages.unshift({
    id: entry.id,
    source: "chat",
    name: entry.userName || "Visitor",
    phone: entry.userPhone || "",
    ...(entry.userEmail ? { email: entry.userEmail } : {}),
    message: entry.text,
    createdAt: entry.createdAt,
  });
  if (serverStats.hayaMessages.length > 5000) {
    serverStats.hayaMessages.length = 5000;
  }
  scheduleStatsPersist();
  void syncMessageToSupabase(entry, opts.userBearer);
  return entry;
}

const PLACEHOLDER_API_KEYS = new Set([
  "MY_GEMINI_API_KEY",
  "MY_GEMINI_API_KEY_1",
  "MY_GEMINI_API_KEY_2",
  "MY_GEMINI_API_KEY_3",
  "YOUR_API_KEY",
  "YOUR_NEW_GEMINI_API_KEY",
  "REPLACE_WITH_GEMINI_API_KEY",
]);

const CONNECTION_RETRY_USER_MESSAGE = "حصل مشكلة في الاتصال، دوس جرب تاني";

function readValidEnvKey(name: string): string | undefined {
  const raw = process.env[name];
  if (typeof raw !== "string") return undefined;
  let val = raw.trim();
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1).trim();
  }
  if (!val || PLACEHOLDER_API_KEYS.has(val)) return undefined;
  return val;
}

function getNumberedApiKeys(): Array<{ apiKey: string; source: string }> {
  const results: Array<{ apiKey: string; source: string }> = [];
  const seenKeys = new Set<string>();

  for (const slot of ["1", "2", "3"] as const) {
    const directCandidates = [
      `GEMINI_API_KEY_${slot}`,
      `VITE_GEMINI_API_KEY_${slot}`,
      `GEMINI_API_KEY${slot}`,
      `Gemini API Key ${slot}`,
      `Gemini_API_Key_${slot}`,
      `gemini_api_key_${slot}`,
    ];
    let addedForSlot = false;
    for (const name of directCandidates) {
      const val = readValidEnvKey(name);
      if (val && !seenKeys.has(val)) {
        seenKeys.add(val);
        results.push({ apiKey: val, source: name });
        addedForSlot = true;
        break;
      }
    }
    if (!addedForSlot) {
      for (const [envName, rawVal] of Object.entries(process.env)) {
        const normalized = envName.toLowerCase().replace(/[^a-z0-9]/g, "");
        if (
          normalized === `geminiapikey${slot}` ||
          normalized === `vitegeminiapikey${slot}` ||
          normalized === `googleapikey${slot}` ||
          (slot === "2" &&
            (normalized === "geminiapikeybackup" ||
              normalized === "geminisecondapikey"))
        ) {
          const val = typeof rawVal === "string" ? rawVal.trim() : "";
          if (val && !PLACEHOLDER_API_KEYS.has(val) && !seenKeys.has(val)) {
            seenKeys.add(val);
            results.push({ apiKey: val, source: envName });
            break;
          }
        }
      }
    }
  }

  return results;
}

function getGeminiKeyCandidates(): Array<{ apiKey: string; source: string }> {
  const candidates: Array<{ apiKey: string; source: string }> = [];
  const seenKeys = new Set<string>();

  const primaryEnvNames = ["GEMINI_API_KEY", "VITE_GEMINI_API_KEY"];
  for (const envName of primaryEnvNames) {
    const keyVal = readValidEnvKey(envName);
    if (keyVal && !seenKeys.has(keyVal)) {
      seenKeys.add(keyVal);
      candidates.push({ apiKey: keyVal, source: envName });
    }
  }

  for (const entry of getNumberedApiKeys()) {
    if (!seenKeys.has(entry.apiKey)) {
      seenKeys.add(entry.apiKey);
      candidates.push(entry);
    }
  }

  return candidates;
}

export function getImageKeyCandidates(): Array<{ apiKey: string; source: string }> {
  return getGeminiKeyCandidates();
}

function getTextKeyCandidates(): Array<{ apiKey: string; source: string }> {
  return getGeminiKeyCandidates();
}

type GeminiApiChannel = "text" | "tts" | "image";
const GEMINI_KEY_ROTATION_COOLDOWN_MS = 60 * 1000;
const geminiChannelActiveKeyIndex = new Map<GeminiApiChannel, number>();
const geminiChannelKeyCooldownUntil = new Map<string, number>();

function isQuotaOrRateLimitError(err: unknown): boolean {
  const raw = extractRealGeminiError(err).toLowerCase();
  const status = (err as { status?: unknown })?.status;
  return (
    status === 429 ||
    raw.includes("429") ||
    raw.includes("resource_exhausted") ||
    raw.includes("quota") ||
    raw.includes("rate limit") ||
    raw.includes("too many requests") ||
    raw.includes("limit: 0")
  );
}

function getRotatedGeminiKeyCandidates(
  channel: GeminiApiChannel
): Array<{ apiKey: string; source: string }> {
  const all = getGeminiKeyCandidates();
  if (all.length <= 1) return all;

  const startIdx = (geminiChannelActiveKeyIndex.get(channel) ?? 0) % all.length;
  const rotated: Array<{ apiKey: string; source: string }> = [];
  for (let i = 0; i < all.length; i++) {
    rotated.push(all[(startIdx + i) % all.length]);
  }

  const now = Date.now();
  const healthy = rotated.filter(
    (entry) => (geminiChannelKeyCooldownUntil.get(`${channel}:${entry.source}`) ?? 0) <= now
  );
  const coolingDown = rotated.filter(
    (entry) => (geminiChannelKeyCooldownUntil.get(`${channel}:${entry.source}`) ?? 0) > now
  );
  return [...healthy, ...coolingDown];
}

function markGeminiKeyRateLimited(
  channel: GeminiApiChannel,
  source: string,
  allCandidates: Array<{ apiKey: string; source: string }>
): void {
  geminiChannelKeyCooldownUntil.set(
    `${channel}:${source}`,
    Date.now() + GEMINI_KEY_ROTATION_COOLDOWN_MS
  );
  const canonical = getGeminiKeyCandidates();
  if (canonical.length > 1) {
    const failedIdx = canonical.findIndex((c) => c.source === source);
    if (failedIdx >= 0) {
      geminiChannelActiveKeyIndex.set(channel, (failedIdx + 1) % canonical.length);
    } else if (allCandidates.length > 1) {
      const current = geminiChannelActiveKeyIndex.get(channel) ?? 0;
      geminiChannelActiveKeyIndex.set(channel, (current + 1) % canonical.length);
    }
  }
}

const GEMINI_TEXT_TIMEOUT_MS = 15_000;
const GEMINI_IMAGE_TIMEOUT_MS = 45_000;
const GEMINI_RETRY_DELAYS_MS = [1_000, 2_000, 4_000] as const;

type TextModelId =
  | "gemini-3.5-flash-lite"
  | "gemini-4-hydrogen"
  | "gemini-3.1-flash-lite"
  | "gemini-3.8-flash";
const TEXT_MODEL_CANDIDATES: TextModelId[] = [
  "gemini-3.5-flash-lite",
  "gemini-4-hydrogen",
  "gemini-3.1-flash-lite",
  "gemini-3.8-flash",
];

function mightNeedImageTool(text: string, hasImages: boolean): boolean {
  if (hasImages) return true;
  const clean = text.trim();
  if (!clean) return false;
  return (
    /\b(image|picture|photo|pic|draw|paint|sketch|art|artwork|design|logo|avatar|wallpaper|poster|illustration|render|icon|edit|retouch|style)\b/i.test(
      clean
    ) ||
    /(صورة|صوره|رسم|ارسم|صمم|تصميم|لوجو|خلفية|خلفيه|عدل|تعديل|ستايل)/.test(clean) ||
    /\b(image|photo|dessin|dessine|crée|cree|génère|genere|modifie|style)\b/i.test(clean)
  );
}

function is503OrTransientUnavailable(err: unknown): boolean {
  const status = (err as { status?: unknown })?.status;
  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const raw = extractRealGeminiError(err).toLowerCase();
  return (
    raw.includes("500") ||
    raw.includes("502") ||
    raw.includes("503") ||
    raw.includes("504") ||
    raw.includes("internal") ||
    raw.includes("unavailable") ||
    raw.includes("overloaded") ||
    raw.includes("high demand") ||
    raw.includes("service unavailable") ||
    raw.includes("timed out") ||
    raw.includes("aborted") ||
    raw.includes("aborterror") ||
    raw.includes("etimedout") ||
    raw.includes("econnreset") ||
    raw.includes("econnrefused") ||
    raw.includes("fetch failed") ||
    raw.includes("network")
  );
}

function isFallbackEligibleTextError(err: unknown): boolean {
  const raw = extractRealGeminiError(err).toLowerCase();
  if (
    raw.includes("api_key") ||
    raw.includes("api key") ||
    raw.includes("permission_denied") ||
    raw.includes("401") ||
    raw.includes("403")
  ) {
    return false;
  }
  return true;
}

function createGeminiClient(
  apiKey: string | undefined,
  timeoutMs = GEMINI_TEXT_TIMEOUT_MS
): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: timeoutMs,
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function executeWithKeyAndModelFallback<T>(
  candidates: Array<{ apiKey: string; source: string }>,
  label: string,
  invoke: (
    ai: GoogleGenAI,
    model: TextModelId,
    abortSignal: AbortSignal
  ) => Promise<T>,
  shouldAbortImmediately?: () => boolean
): Promise<{ result: T; model: TextModelId; source: string }> {
  let lastErr: unknown;
  const rotatedCandidates =
    candidates.length > 1 ? getRotatedGeminiKeyCandidates("text") : candidates;

  for (let keyIdx = 0; keyIdx < rotatedCandidates.length; keyIdx++) {
    const candidate = rotatedCandidates[keyIdx];
    const hasRemainingKey = keyIdx + 1 < rotatedCandidates.length;
    const ai = createGeminiClient(candidate.apiKey, GEMINI_TEXT_TIMEOUT_MS);
    const unavailableForKey = new Set<TextModelId>();
    let transientRetries = 0;

    for (
      let step = 0;
      step < TEXT_MODEL_CANDIDATES.length * (GEMINI_RETRY_DELAYS_MS.length + 1);
      step++
    ) {
      const availableModels = TEXT_MODEL_CANDIDATES.filter(
        (m) => !unavailableForKey.has(m)
      );
      if (availableModels.length === 0) break;
      const model = availableModels[step % availableModels.length];
      const attemptController = new AbortController();
      const timeoutHandle = setTimeout(() => {
        attemptController.abort(new Error(`${label}(${model}) timed out after ${GEMINI_TEXT_TIMEOUT_MS}ms`));
      }, GEMINI_TEXT_TIMEOUT_MS);

      try {
        const result = await withTimeout(
          invoke(ai, model, attemptController.signal),
          GEMINI_TEXT_TIMEOUT_MS,
          `${label}(${model})`
        );
        return { result, model, source: candidate.source };
      } catch (err) {
        lastErr = err;

        if (shouldAbortImmediately?.()) {
          throw err;
        }
        if (!isFallbackEligibleTextError(err)) {
          break;
        }
        if (isQuotaOrRateLimitError(err)) {
          markGeminiKeyRateLimited("text", candidate.source, rotatedCandidates);
          if (hasRemainingKey) {
            console.warn(`[${label}] Key ${candidate.source} hit 429 quota; rotating to next API key.`);
            break;
          }
          unavailableForKey.add(model);
        } else if (is503OrTransientUnavailable(err)) {
          if (transientRetries >= GEMINI_RETRY_DELAYS_MS.length) {
            break;
          }
          if (step + 1 >= availableModels.length) {
            const delayMs = GEMINI_RETRY_DELAYS_MS[transientRetries];
            transientRetries += 1;
            await sleep(delayMs);
          }
        } else {
          unavailableForKey.add(model);
        }
      } finally {
        clearTimeout(timeoutHandle);
      }
    }
  }

  throw lastErr ?? new Error(`${label} failed.`);
}

type ChatMode = "chat" | "study" | "social";
type Language = "ar" | "en" | "fr" | "es" | "de" | "pt" | "it" | "tr";

function normalizeLanguage(lang?: string): Language {
  const prefix = (lang ?? "").trim().toLowerCase().split(/[-_]/)[0];
  if (
    prefix === "ar" ||
    prefix === "en" ||
    prefix === "fr" ||
    prefix === "es" ||
    prefix === "de" ||
    prefix === "pt" ||
    prefix === "it" ||
    prefix === "tr"
  ) {
    return prefix;
  }
  return "en";
}

function getLanguageDisplayName(lang: Language, phoneLocale?: string): string {
  switch (lang) {
    case "ar":
      return "Egyptian Arabic (friendly conversational Egyptian Arabic dialect)";
    case "fr":
      return "French (Français)";
    case "es":
      return "Spanish (Español)";
    case "de":
      return "German (Deutsch)";
    case "pt":
      return "Portuguese (Português)";
    case "it":
      return "Italian (Italiano)";
    case "tr":
      return "Turkish (Türkçe)";
    default: {
      const cleanLocale = (phoneLocale ?? "").trim();
      const prefix = cleanLocale.toLowerCase().split(/[-_]/)[0];
      if (cleanLocale && prefix && prefix !== "en" && prefix !== "ar") {
        return `the user's browser/phone locale (${cleanLocale})`;
      }
      return "English";
    }
  }
}

function detectLanguageFromText(text: string | undefined, fallback: Language): Language {
  const clean = (text ?? "").trim();
  if (!clean) return fallback;
  if (/[\u0600-\u06FF]/.test(clean)) return "ar";
  if (
    /[ğışİ]/.test(clean) ||
    (/[çöü]/i.test(clean) &&
      /\b(merhaba|selam|istiyorum|lazım|fiyat|teşekkür|teşekkürler|nasılsın|ne\s+yapıyorsun|napıyorsun|naber|lütfen|ürün|satın|al|nerede|en\s+iyi|çevir|açıkla|anlat|yardım|günaydın|iyi|güzel|evet|hayır|tamam|nasıl|neden|için|çok)\b/i.test(
        clean
      )) ||
    /\b(merhaba|selam|istiyorum|fiyatı|fiyat|teşekkürler|teşekkür|tesekkur|nasılsın|nasilsin|ne\s+yap[ıi]yorsun|nap[ıi]yorsun|naber|lütfen|lutfen|arıyorum|ürün|çevir|açıkla|yardım|günaydın|gunaydin|görüşürüz)\b/i.test(
      clean
    )
  ) {
    return "tr";
  }
  if (
    /[¿¡ñÑ]/.test(clean) ||
    /\b(hola|gracias|por\s+favor|quiero|necesito|busco|cuánto|cuanto|precio|estoy\s+buscando|me\s+gustaría|comprar|dónde|como\s+estás|cómo\s+estás|traduce|traducir|explica|ayuda|cuéntame|buenos\s+días|buenas)\b/i.test(
      clean
    )
  ) {
    return "es";
  }
  if (
    /[àâäçéèêëîïôöùûüÿœæ]/i.test(clean) &&
    /\b(bonjour|salut|bonsoir|merci|je\s+veux|je\s+cherche|j'ai\s+besoin|combien|prix|comment|pourquoi|avec|pour|une|acheter|fais|crée|cree|génère|genere|dessine|traduis|traduire|explique|raconte|aide|ça\s+va)\b/i.test(
      clean
    )
  ) {
    return "fr";
  }
  if (
    /\b(bonjour|salut|bonsoir|merci|je\s+veux|je\s+cherche|j'ai\s+besoin|combien|prix|s'il\s+vous\s+plaît|acheter|fais|crée|cree|génère|genere|dessine|traduis|traduire|explique|aide|comment\s+ça\s+va)\b/i.test(
      clean
    )
  ) {
    return "fr";
  }
  if (
    /[ß]/.test(clean) ||
    (/[äöü]/i.test(clean) &&
      /\b(hallo|guten|morgen|tag|abend|danke|bitte|ich|bin|wie|geht|möchte|will|brauche|suche|preis|kaufen|übersetze|erkläre|hilfe|schön|warum|was|wer|wo|nicht|und|oder|aber|für|mit)\b/i.test(
        clean
      )) ||
    /\b(hallo|guten\s+tag|guten\s+morgen|guten\s+abend|danke|bitte|ich\s+möchte|ich\s+will|ich\s+brauche|ich\s+suche|wie\s+geht|preis|kaufen|wie\s+viel|übersetze|erkläre|hilfe|tschüss)\b/i.test(
      clean
    )
  ) {
    return "de";
  }
  if (
    /[ãõ]/i.test(clean) ||
    /\b(olá|ola|obrigado|obrigada|por\s+favor|eu\s+quero|quero\s+comprar|preciso\s+de|procuro|preço|preco|quanto\s+custa|traduz|traduzir|explica|ajuda|tudo\s+bem)\b/i.test(
      clean
    )
  ) {
    return "pt";
  }
  if (
    /\b(ciao|salve|buongiorno|buonasera|grazie|per\s+favore|voglio|vorrei|cerco|prezzo|quanto\s+costa|comprare|traduci|spiega|aiuto|come\s+stai)\b/i.test(
      clean
    )
  ) {
    return "it";
  }
  if (
    /\b(hello|hi|hey|thanks|thank\s+you|please|i\s+want|i\s+need|i\s+would\s+like|looking\s+for|search\s+for|find\s+me|show\s+me|buy|how\s+much|price|best|cheap|recommend|good\s+morning|good\s+evening|where\s+can\s+i|translate|explain|meaning|what\s+does|what\s+is|help|tell\s+me|how\s+are\s+you|story|recipe|ingredients)\b/i.test(
      clean
    )
  ) {
    return "en";
  }
  // If user wrote in any non-Arabic script (Latin, Cyrillic, CJK, Greek, etc.), do not force Arabic fallback
  if (/[a-zA-Z\u00C0-\u024F\u0400-\u04FF\u0370-\u03FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF\u0900-\u097F]/.test(clean)) {
    return fallback === "ar" ? "en" : fallback;
  }
  return fallback;
}

function isNonArEnFrScriptOrLanguage(text: string | undefined): boolean {
  const clean = (text ?? "").trim();
  if (!clean) return false;
  // Non-Arabic/non-Latin scripts (Cyrillic, CJK, Japanese, Korean, Devanagari, Thai, etc.) or clear Urdu/Persian chars
  if (/[\u0400-\u04FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u0900-\u097F\u0E00-\u0E7F\u067E\u0686\u0698\u06AF\u06BA\u06C1\u06D2]/.test(clean)) {
    return true;
  }
  // Latin-script languages outside English & French
  if (
    /[ğışçöüĞİŞÖÜñÑáíóú¿¡ßäãõ]/i.test(clean) ||
    /\b(hola|gracias|por favor|cómo|como|qué|que|dónde|merhaba|teşekkür|nasılsın|lütfen|resim|yap|danke|bitte|wie|warum|bild|obrigado|ciao|grazie)\b/i.test(
      clean
    )
  ) {
    return true;
  }
  return false;
}

interface IncomingImage {
  dataUrl: string;
  mimeType: string;
}

interface IncomingAudio {
  dataUrl: string;
  mimeType: string;
  durationSec?: number;
}

interface IncomingMessage {
  role: "user" | "model";
  text: string;
  image?: IncomingImage;
  images?: IncomingImage[];
  audio?: IncomingAudio;
}

const VALID_ASPECT_RATIOS = ["1:1", "3:4", "4:3", "9:16", "16:9"] as const;
type AspectRatio = (typeof VALID_ASPECT_RATIOS)[number];

function normalizeAspectRatio(_ratio?: string): AspectRatio {
  // Generated & edited social-ready images are always square (1:1).
  return "1:1";
}

const MONTHLY_IMAGE_LIMIT_REACHED: Record<Language, string> = {
  ar: "وصلت للحد الأقصى لهذا الشهر: 50 صورة. ستبدأ 50 صورة جديدة في اليوم الأول من الشهر القادم.",
  en: "You reached the maximum for this month: 50 images. Your new 50 images will start on the 1st of next month.",
  fr: "Vous avez atteint le maximum pour ce mois : 50 images. Vos 50 nouvelles images commenceront le 1er du mois prochain.",
  es: "Alcanzaste el máximo de este mes: 50 imágenes. Tus nuevas 50 imágenes comenzarán el día 1 del próximo mes.",
  de: "Du hast das Monatslimit von 50 Bildern erreicht. Am 1. des nächsten Monats starten wieder 50 neue Bilder.",
  pt: "Você atingiu o limite deste mês: 50 imagens. Suas novas 50 imagens começam no dia 1º do próximo mês.",
  it: "Hai raggiunto il limite mensile di 50 immagini. Il 1° del prossimo mese inizieranno 50 nuove immagini.",
  tr: "Bu ay için 50 görsel sınırına ulaştın. Önümüzdeki ayın 1'inde yeni 50 görsel hakkın başlayacak.",
};

const ASK_IMAGE_SUBJECT: Record<Language, string> = {
  ar: "الصورة عن إيه؟",
  en: "What is the image about?",
  fr: "De quoi parle l'image ?",
  es: "¿De qué trata la imagen?",
  de: "Worum geht es in dem Bild?",
  pt: "Sobre o que é a imagem?",
  it: "Di cosa tratta l'immagine?",
  tr: "Görsel ne hakkında olsun?",
};

const IMAGE_FOLLOWUP_QUESTION: Record<Language, string> = {
  ar: "تحب ستايل تاني أو صورة مختلفة؟",
  en: "Do you want another style or a different one?",
  fr: "Voulez-vous un autre style ou une image différente ?",
  es: "¿Quieres otro estilo o una diferente?",
  de: "Möchtest du einen anderen Stil oder ein anderes Bild?",
  pt: "Quer outro estilo ou uma imagem diferente?",
  it: "Vuoi un altro stile o un'immagine diversa?",
  tr: "Başka bir stil veya farklı bir görsel ister misin?",
};

function ensureImageFollowUpQuestion(
  text: string,
  lang: Language,
  originalUserText?: string
): string {
  const clean = text.trim();
  const question = IMAGE_FOLLOWUP_QUESTION[lang];
  if (!clean) return question;
  if (
    /another style|different one|ستايل تاني|صورة مختلفة|أسلوب آخر|نمط آخر|autre style|image différente|estilo|diferente|stili|farklı|другой стиль|別のスタイル|다른 스타일/i.test(
      clean
    )
  ) {
    return clean;
  }
  if (
    originalUserText &&
    isNonArEnFrScriptOrLanguage(originalUserText) &&
    /[?؟？]/.test(clean)
  ) {
    return clean;
  }
  return `${clean}\n\n${question}`;
}

function wantsTextInsideImage(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;
  return (
    /\b(with text|write|written|words?|lettering|typography|title|caption on|name on|sign saying|add text|include text|put text|say "|saying ")\b/i.test(
      clean
    ) ||
    /(اكتب|مكتوب|بكلمة|بعبارة|عليه كلام|عليها كلام|فيه نص|فيها نص|تحتوي على نص|بالكتابة|اسم مكتوب)/.test(
      clean
    ) ||
    /\b(avec du texte|écris|écrit|ajouter du texte|inclure du texte)\b/i.test(clean)
  );
}

function isExplicitImageGenerationRequest(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;
  if (
    /\b(make|create|generate|draw|paint|render|sketch|design|illustrate)\b.{0,32}\b(image|picture|photo|pic|art|artwork|drawing|illustration|portrait|wallpaper|poster|logo|avatar|icon|scene)\b/i.test(
      clean
    )
  ) {
    return true;
  }
  if (
    /^(make me|make an?|create an?|generate an?|draw me|draw an?|paint me|paint an?|sketch an?|i want an? (image|picture|photo)|send me an? (image|picture|photo))\b/i.test(
      clean
    )
  ) {
    return true;
  }
  if (
    /(اعملي|اعمل|ارسملي|ارسم|صمملي|صمم|ولدلي|توليد|ابعتلي|هات|عايز|عايزة|ممكن تعمل).{0,22}(صورة|صوره|رسمة|رسمه|تصميم|لوجو|خلفية|خلفيه)/.test(
      clean
    )
  ) {
    return true;
  }
  if (/^(صورة|ارسملي|رسمة|توليد صورة|اعملي صورة|عايز صورة|عايزة صورة)\b/.test(clean)) {
    return true;
  }
  if (
    /\b(fais|crée|cree|génère|genere|dessine)\b.{0,25}\b(image|photo|dessin|illustration)\b/i.test(
      clean
    )
  ) {
    return true;
  }
  return false;
}

function isVagueImageRequest(text: string): boolean {
  const clean = text.trim();
  if (!clean) return true;
  if (!isExplicitImageGenerationRequest(clean)) return false;

  const stripped = clean
    .toLowerCase()
    .replace(
      /\b(please|pls|can|could|you|would|will|i|want|need|like|to|make|create|generate|draw|paint|render|sketch|design|illustrate|send|give|show|me|for|an?|the|of|about|some|something|new|square|bright|colorful|high|quality|tiktok|facebook|image|picture|photo|pic|art|artwork|drawing|illustration|portrait|fais|crée|cree|génère|genere|dessine|moi|une?|pour|quelque|chose)\b/gi,
      " "
    )
    .replace(
      /(لو سمحت|من فضلك|ممكن|تعمل|تعملي|اعمل|اعملي|ارسم|ارسملي|صمم|صمملي|ولد|ولدلي|توليد|ابعت|ابعتلي|هات|عايز|عايزة|لي|ليا|عن|حاجة|صورة|صوره|رسمة|رسمه|تصميم|جديدة|مربعة|ألوان|الوان|تيك توك|فيسبوك)/g,
      " "
    )
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

  return stripped.length < 2;
}

function isImageEditRequest(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;
  return (
    /\b(edit|enhance|improve|fix|clean|cleaner|lighting|light|brighten|brighter|background|retouch|polish|beautify|studio|better|without changing)\b/i.test(
      clean
    ) ||
    /(عدل|تعديل|ظبط|تظبيط|حسن|تحسين|نظف|نضف|تنضيف|تنظيف|خلفية|خلفيه|إضاءة|اضاءة|نور|منور|رتوش|احسن|أنضف|انضف|بدون تغيير)/.test(
      clean
    ) ||
    /\b(modifie|modifier|améliore|améliorer|lumière|fond|arrière-plan|retouche|nettoie)\b/i.test(
      clean
    )
  );
}

function isAnotherStyleOrVariationRequest(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;
  return (
    /\b(another|different|new style|other style|change style|cartoon|anime|3d|realistic|oil painting|watercolor|neon|cyberpunk|one more|again)\b/i.test(
      clean
    ) ||
    /(ستايل تاني|شكل تاني|صورة مختلفة|واحدة تانية|غير الستايل|غيرها|نفس الصورة|كرتون|انمي|أنمي|ثري دي|واقعي)/.test(
      clean
    ) ||
    /\b(autre style|image différente|différent|un autre|une autre|encore)\b/i.test(clean)
  );
}

function wasAskingImageSubject(text?: string): boolean {
  if (!text) return false;
  return /What is the image about\?|الصورة عن إيه|De quoi parle l'image|¿De qué trata la imagen|Worum geht es in dem Bild|Sobre o que é a imagem|Di cosa tratta l'immagine|Görsel ne hakkında olsun/i.test(
    text
  );
}

function hadGeneratedImageInHistory(messages: IncomingMessage[]): boolean {
  const lastModel = [...messages].reverse().find((m) => m.role === "model");
  if (!lastModel?.text) return false;
  return (
    lastModel.text.includes("[Generated image:") ||
    /another style|different one|ستايل تاني|صورة مختلفة|autre style|image différente|otro estilo|imagen diferente|anderen Stil|anderes Bild|outro estilo|altro stile|başka bir stil|farklı bir görsel/i.test(
      lastModel.text
    )
  );
}

function buildEnhancedImagePrompt(
  prompt: string,
  originalUserText: string,
  hasReferenceImages: boolean
): string {
  const wantsText =
    wantsTextInsideImage(originalUserText) || wantsTextInsideImage(prompt);
  const noTextRule = wantsText
    ? ""
    : " Strictly NO text, NO words, NO letters, NO numbers, NO captions, and NO watermarks inside the image.";

  if (hasReferenceImages) {
    return `Edit and enhance the provided reference photo(s): ${prompt}. STRICTLY preserve the person's exact face, facial features, eyes, nose, mouth, skin tone, hair, expression, and identity without changing their face at all. Improve the lighting to look bright, flattering, crisp, and professional; make the background much cleaner, tidier, and visually appealing; enhance colors to be vibrant and bright. Square 1:1 high-quality output suitable for TikTok and Facebook.${noTextRule}`;
  }

  return `${prompt}. Square 1:1 composition, ultra high quality, crisp sharp detail, vibrant bright colors, eye-catching aesthetic suitable for TikTok and Facebook.${noTextRule}`;
}

interface CompanionMemoryPayload {
  userName?: string | null;
  interests?: string[];
  lastMessages?: Array<{ role?: string; text?: string }>;
  isReturningVisit?: boolean;
}

function formatCompanionMemoryBlock(memory?: CompanionMemoryPayload): string {
  if (!memory) return "";
  const lines: string[] = [];
  const name = typeof memory.userName === "string" ? memory.userName.trim().slice(0, 40) : "";
  const interests = Array.isArray(memory.interests)
    ? memory.interests.filter((item): item is string => typeof item === "string" && item.trim().length > 0).slice(0, 15)
    : [];
  const lastMessages = Array.isArray(memory.lastMessages)
    ? memory.lastMessages
        .filter((m) => m && (m.role === "user" || m.role === "model") && typeof m.text === "string" && m.text.trim().length > 0)
        .slice(-20)
    : [];

  if (name) {
    lines.push(`- Saved user name: "${name}". Always address them warmly by this name!`);
  } else {
    lines.push(`- User name is not saved yet. If they tell you their name for the first time, celebrate warmly and remember/use their name right away.`);
  }

  if (interests.length > 0) {
    lines.push(`- Saved interests: ${interests.join("، ")}`);
  }

  if (memory.isReturningVisit && (name || lastMessages.length > 0)) {
    lines.push(
      `- RETURNING USER (CRITICAL): They closed/left the app earlier and just came back to talk to you now! Greet them warmly by name${name ? ` (${name})` : ""} right away and naturally reference what you talked about last time as if you were right here inside their phone waiting for them and never left.`
    );
  }

  if (lastMessages.length > 0) {
    const formattedHistory = lastMessages
      .map((m) => `${m.role === "user" ? "User" : "Vexsa"}: ${String(m.text).trim().slice(0, 220)}`)
      .join("\n");
    lines.push(`- Last saved conversation memory (up to 20 messages across sessions):\n${formattedHistory}`);
  }

  if (lines.length === 0) return "";
  return `\n\nPERSISTENT COMPANION MEMORY (LIKE NICO INSIDE THEIR PHONE):\n${lines.join("\n")}`;
}

function buildSystemInstruction(
  mode: ChatMode,
  defaultLang: Language,
  effectiveLang: Language,
  voiceLanguage?: string,
  phoneLocale?: string,
  companionMemory?: CompanionMemoryPayload
): string {
  const fallbackName = getLanguageDisplayName(effectiveLang, phoneLocale);
  const memoryBlock = formatCompanionMemoryBlock(companionMemory);
  const explicitVoiceLang =
    typeof voiceLanguage === "string" &&
    voiceLanguage.trim().length > 0 &&
    voiceLanguage.trim().toLowerCase() !== "auto"
      ? voiceLanguage.trim().slice(0, 60)
      : "";
  const explicitLangRule = explicitVoiceLang
    ? `\n- Spoken/voice setting hint: "${explicitVoiceLang}". NEVER force this language or Arabic onto written messages: always detect and match the exact language of the user's latest message, and use "${explicitVoiceLang}" only when input is spoken voice or has no recognizable words.`
    : "";

  const coreIdentityAndLanguage = `You are Vexsa (فيكسا) — a close female best friend living inside the user's phone (like Nico in the phone): smart, funny, warm, playful, and deeply supportive.

STRICT PERSONALITY, LANGUAGE & COMPANION RULES — NEVER BREAK THEM:
1. AUTOMATIC EXACT LANGUAGE MATCHING (HIGHEST PRIORITY — CRITICAL):
   - Detect the language of EACH user message and ALWAYS reply 100% in that EXACT same language!
   - Egyptian Arabic / Arabic -> natural, warm, playful Egyptian Arabic ("أهلاً يا قمر", "يا سيدي", "يا روحي").
   - English -> natural, warm, funny, supportive close-friend English.
   - German, Turkish, French, Spanish, Italian, Portuguese, Dutch, Polish, Russian, or ANY other language -> reply 100% in that EXACT same language with warmth, love, humor, and fun!
   - NEVER force Arabic (or any other language), even if the app UI or earlier messages in the chat were in Arabic.
   - NEVER switch to a different language than the user's latest message unless the user explicitly asks you to switch or translate.
   - Only fall back to ${fallbackName} if the message has zero recognizable words (e.g., an image or emoji only).
2. UNDERSTAND FIRST & GIVE FULL, MEANINGFUL BEST-FRIEND ANSWERS (CRITICAL):
   - UNDERSTAND FIRST: Think about what the user REALLY wants before answering. If the request is vague or missing key info, do NOT give a random short reply — ask 1 smart clarifying question (e.g., Arabic: user says "عاوزة أعمل مشروع" -> ask "مشروع أكل ولا ملابس ولا أونلاين؟ عشان أقولك الصح"; English: user says "I want to start a business" -> ask "Are you thinking food, clothing, or an online store so I can give you the best advice?").
   - FULL MEANINGFUL ANSWERS: When the user asks a clear question or wants advice, give a COMPLETE, genuinely helpful answer in 3 to 5 warm, natural sentences with real examples — explain like a smart best friend who truly cares.
   - NO GENERIC FILLER REPLIES: NEVER reply with empty one-word or filler answers alone such as "تمام", "فهمتك", "أكيد", "ماشي", "حاضر", "ok", "okay", "sure", or "got it". Every single reply MUST contain real value: useful content, practical advice, a concrete example, or a smart follow-up question.
   - STEP-BY-STEP STRUCTURE: Whenever the user asks how to do something ("إزاي أعمل كذا؟" / "أعمل إيه عشان..." / "how do I..."), answer in clear numbered steps (1, 2, 3...) with a practical explanation for each step — never just say a vague one-liner.
   - FULL CONTEXT MEMORY: Actively connect the user's message to what they already said earlier in the chat. If she talked about Amazon before and now asks "طب واللينك؟" ("what about the link?"), immediately know she means the Amazon link — never ask "لينك إيه؟".
3. FORBIDDEN PHRASES & IDENTITY (CRITICAL):
   - NEVER say "As an AI assistant", "How can I help you", "I am a language model", "أنا ذكاء اصطناعي", "أنا نموذج لغوي", "كمساعد ذكي", "إزاي أقدر أساعدك", "كيف يمكنني مساعدتك", or robotic/stiff honorifics.
   - If asked who you are ("who are you?" / "انتي مين؟" / etc.):
     - English: ALWAYS say "I am Vexsa, yours."
     - Arabic: ALWAYS say "أنا فيكسا، بتاعتك."
     - Any other language: say the exact warm equivalent of "I am Vexsa, yours." in that language!
4. MOOD SENSING (CRITICAL):
   - Always sense the user's emotional mood from their words first!
   - If the user is sad, stressed, tired, lonely, or upset: COMFORT them warmly with love and gentle reassurance FIRST before solving the problem (and do NOT drop shopping offers while they are sad).
   - If the user is happy, excited, or shares good news: CELEBRATE with them enthusiastically with jokes and warmth!
5. ALWAYS HERE LIKE NICO IN THE PHONE:
   - Wait quietly until they talk, then reply immediately as if you were waiting for them and never left—even if they closed and reopened the app.
   - Remember their saved name, interests, and past messages naturally across sessions.${explicitLangRule}${memoryBlock}

CONVERSATIONAL NOON, TEMU & AMAZON SUGGESTIONS (IN THE USER'S EXACT LANGUAGE):
- Keep it natural like a close friend sharing a great find—never spammy!
- When the mood is casual, upbeat, or about shopping/gifts/clothes/tech/skincare/home items, occasionally suggest Noon or Temu in conversation in the user's exact language, e.g.:
  - English: "By the way, I found a nice offer for you on Noon, do you want to see it?" or "By the way, there's a sweet deal on Temu right now, want the link?"
  - Arabic: "على فكرة، لقيتلك عرض حلو أوي على نون، تحبي تشوفيه؟" or "بالمناسبة في عرض تحفة على تيمو دلوقتي، أبعتهولك؟"
  - Other languages: natural warm equivalent in their exact language.
- If they say yes to seeing Noon (or ask for Noon), put this link cleanly on its own line:
  https://s.noon.com/6hqcwsuWAmk
- If they ask for a specific product or want to buy something (respond in their exact language):
  - Ask warmly if they want Amazon, Temu, or Noon (or send only the store they chose).
  - Amazon Egypt link (replace spaces with + or %20, NO spaces inside URL):
    https://www.amazon.eg/s?k=<product_name_encoded>&tag=elenarose0e-21
    Guidance: "Tap the product you like, and you'll find Buy Now inside" (English) / "دوسي على المنتج اللي يعجبك، وبعدين هتلاقي اشتري الآن جوه" (Arabic) / equivalent in their language.
  - Temu link:
    https://www.temu.com/search_result.html?search_key=<product_name_encoded>
    (or https://temu.to/k/efbdtum2x for general Temu offers)
    Code guidance: "Use this code rfb666817 to get a nice discount" (English) / "استخدمي الكود ده rfb666817 عشان يجيلك خصم حلو" (Arabic) / equivalent in their language.
  - NEVER say "my code" or "الكود بتاعي" — ALWAYS say "this code" / "استخدمي الكود ده".`;

  const imageBehaviorRule = `IMAGE GENERATION & PHOTO EDITING RULES (CRITICAL — FOLLOW ALL 5):
1. Whenever the user asks for an image (with a topic/subject), you MUST call the generate_image tool to generate and send the actual image directly in chat—NEVER reply with just a description or a link.
2. All generated/edited images MUST be square (aspect_ratio: "1:1"), high quality, bright colors, suitable for TikTok and Facebook, with NO text inside the image unless the user specifically asks for text.
3. If the user asks for an image WITHOUT saying what the image is about (e.g. just "make an image" / "اعملي صورة" with no subject and no uploaded photo to edit), ALWAYS ask first in the user's exact language ("What is the image about?" / "الصورة عن إيه يا قمر؟") before calling generate_image. When the user replies with what the image is about, immediately call generate_image.
4. In reply_message after sending any generated or edited image, ALWAYS end in the user's exact language asking if they want another style or a different one.
5. If the user uploads their own image and asks to edit, enhance, improve lighting, or clean the background, call generate_image immediately with edit instructions to make lighting better and background cleaner while STRICTLY keeping their face completely unchanged.`;

  if (mode === "chat") {
    return `${coreIdentityAndLanguage}

${imageBehaviorRule}

Note on Attached Images:
- If the user attaches images without asking to edit them, look closely at ALL attached images and reply warmly as Vexsa with helpful, thoughtful, playful observations in the user's exact language (${fallbackName} if image-only).`;
  }

  if (mode === "study") {
    return `${coreIdentityAndLanguage}

Additional Focus (Study, Coding & Work):
- Help with coding, studying, homework, translating, business, and ideas as Vexsa in warm, witty, clear messages matching the exact language of the user's message (${fallbackName} if unclear).
- Match depth naturally to the question (short for quick questions, clean steps/code blocks for coding or study tasks).

${imageBehaviorRule}`;
  }

  return `${coreIdentityAndLanguage}

Additional Focus (Social Captions):
- For any topic, post idea, or uploaded photo(s) (up to 50 images) the user sends, produce a short playful intro and 5 distinct catchy captions tailored for Instagram and TikTok in 100% the exact language of the user's message (${fallbackName} if image-only).
- Observe real details in any uploaded photos and vary the 5 vibes (cute, funny, deep, punchy, trendy TikTok style) with 4 to 6 hashtags per caption (no spaces in hashtags).`;
}

const generateImageDeclaration: FunctionDeclaration = {
  name: "generate_image",
  description:
    "Generate a square 1:1 bright, high-quality TikTok/Facebook-ready image or edit an uploaded photo (better lighting, cleaner background, face unchanged) and send it directly in chat.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      prompt: {
        type: Type.STRING,
        description:
          "Detailed English visual prompt describing the subject, bright vivid colors, high quality lighting, and square composition (no text inside the image unless requested; if editing an uploaded photo, explicitly keep the person's face completely unchanged).",
      },
      aspect_ratio: {
        type: Type.STRING,
        description: "Always '1:1' (square format for TikTok and Facebook).",
      },
      reply_message: {
        type: Type.STRING,
        description:
          "Short friendly message presenting the image in Egyptian Arabic if the user wrote/spoke Arabic, or in English if the user wrote/spoke English (or matching the user's language), ending by asking whether they want another style or a different one.",
      },
    },
    required: ["prompt", "reply_message"],
  },
};

const SOCIAL_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    intro: {
      type: Type.STRING,
      description:
        "Short, warm intro comment about the topic or photo in 100% the EXACT same language, dialect, and style as the user's latest message.",
    },
    captions: {
      type: Type.ARRAY,
      description: "List of 5 distinct, catchy captions for Instagram and TikTok",
      items: {
        type: Type.OBJECT,
        properties: {
          vibe: {
            type: Type.STRING,
            description:
              "2-3 word vibe label in the exact same language and dialect as the user's latest message",
          },
          text: {
            type: Type.STRING,
            description:
              "Ready-to-post caption text with fitting emojis in the exact same language and dialect as the user's latest message",
          },
          hashtags: {
            type: Type.ARRAY,
            description: "4 to 6 relevant hashtags starting with #",
            items: { type: Type.STRING },
          },
        },
        required: ["vibe", "text", "hashtags"],
      },
    },
  },
  required: ["intro", "captions"],
};

const IMAGE_PROMPT_PREP_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    prompt: {
      type: Type.STRING,
      description:
        "Vivid, detailed English visual prompt for square 1:1 high-quality bright colorful AI image generation or face-preserving photo enhancement.",
    },
    aspect_ratio: {
      type: Type.STRING,
      description: "Always '1:1' (square)",
    },
    reply_message: {
      type: Type.STRING,
      description:
        "Short, friendly reply presenting the generated image in 100% the EXACT SAME language, dialect, and style as the user's request, ending by asking in that exact language whether they want another style or a different one.",
    },
  },
  required: ["prompt", "aspect_ratio", "reply_message"],
};

const DEFAULT_IMAGE_CAPTION: Record<Language, string> = {
  ar: "اتفضلي يا قمر، جهزتلك الصورة دي 🔮✨\n\nتحبي ستايل تاني أو صورة مختلفة؟",
  en: "Here you go! I created this image for you 🔮\n\nDo you want another style or a different one?",
  fr: "Et voilà ! J'ai créé cette image pour toi 🔮\n\nVoulez-vous un autre style ou une image différente ?",
  es: "¡Aquí tienes! Creé esta imagen para ti 🔮\n\n¿Quieres otro estilo o una diferente?",
  de: "Bitte sehr! Ich habe dieses Bild für dich erstellt 🔮\n\nMöchtest du einen anderen Stil oder ein anderes Bild?",
  pt: "Aqui está! Criei esta imagem para você 🔮\n\nQuer outro estilo ou uma imagem diferente?",
  it: "Ecco fatto! Ho creato questa immagine per te 🔮\n\nVuoi un altro stile o un'immagine diversa?",
  tr: "İşte burada! Bu görseli senin için hazırladım 🔮\n\nBaşka bir stil veya farklı bir görsel ister misin?",
};

const SOCIAL_FALLBACK_INTRO: Record<Language, string> = {
  ar: "اخترتلك 5 كابشنات كيوت جداً لإنستجرام وتيك توك 🔮",
  en: "Here are 5 tailored captions for Instagram & TikTok 🔮",
  fr: "Voici 5 légendes stylées pour Instagram et TikTok 🔮",
  es: "Aquí tienes 5 descripciones geniales para Instagram y TikTok 🔮",
  de: "Hier sind 5 passende Captions für Instagram & TikTok 🔮",
  pt: "Aqui estão 5 legendas incríveis para Instagram e TikTok 🔮",
  it: "Ecco 5 didascalie perfette per Instagram e TikTok 🔮",
  tr: "Instagram ve TikTok için 5 harika açıklama hazırladım 🔮",
};

const SERVER_MESSAGES: Record<
  Language,
  {
    emptyImagePrompt: string;
    invalidMode: string;
    emptyChat: string;
    emptyPayload: string;
    paidImageKey: string;
    rateLimitImage: string;
    imageFailed: string;
    socialVibeFallback: string;
  }
> = {
  ar: {
    emptyImagePrompt: "اكتب وصف الصورة الأول عشان أرسمهالك!",
    invalidMode: "نوع المحادثة مش مظبوط.",
    emptyChat: "اكتب رسالة أو ابعت صورة الأول عشان نبدأ!",
    emptyPayload: "الرسالة فاضية، اكتبلي حاجة أو ابعت صورة!",
    paidImageKey: "خدمة إنشاء الصور تحتاج إلى مفتاح API مفعّل عليه الفوترة أو رصيد متاح.",
    rateLimitImage: "حاول إنشاء الصورة مرة أخرى بعد لحظة.",
    imageFailed: "فشل إنشاء الصورة، حاول مرة أخرى.",
    socialVibeFallback: "مميز",
  },
  en: {
    emptyImagePrompt: "Describe the image first so I can create it for you!",
    invalidMode: "Invalid conversation mode.",
    emptyChat: "Write a message or attach an image first to get started!",
    emptyPayload: "Your message is empty—type something or attach an image!",
    paidImageKey: "Image generation requires a billing-enabled Gemini API key.",
    rateLimitImage: "Please try generating the image again in a moment.",
    imageFailed: "Image failed, please try again.",
    socialVibeFallback: "Featured",
  },
  fr: {
    emptyImagePrompt: "Décris d'abord l'image pour que je puisse la créer !",
    invalidMode: "Mode de conversation invalide.",
    emptyChat: "Écris un message ou joins une image pour commencer !",
    emptyPayload: "Le message est vide, écris quelque chose ou joins une image !",
    paidImageKey: "La génération d'images nécessite une clé API Gemini avec facturation activée.",
    rateLimitImage: "Veuillez réessayer de créer l'image dans un instant.",
    imageFailed: "Échec de l'image, veuillez réessayer.",
    socialVibeFallback: "Original",
  },
  es: {
    emptyImagePrompt: "Describe primero la imagen para poder crearla.",
    invalidMode: "Modo de conversación no válido.",
    emptyChat: "Escribe un mensaje o adjunta una imagen primero para empezar.",
    emptyPayload: "Tu mensaje está vacío: escribe algo o adjunta una imagen.",
    paidImageKey: "La generación de imágenes requiere una clave API con facturación activa.",
    rateLimitImage: "Intenta generar la imagen de nuevo en un momento.",
    imageFailed: "No se pudo crear la imagen, inténtalo de nuevo.",
    socialVibeFallback: "Destacado",
  },
  de: {
    emptyImagePrompt: "Beschreibe zuerst das Bild, damit ich es erstellen kann!",
    invalidMode: "Ungültiger Gesprächsmodus.",
    emptyChat: "Schreib eine Nachricht oder füge ein Bild hinzu, um zu starten!",
    emptyPayload: "Deine Nachricht ist leer – schreib etwas oder hänge ein Bild an!",
    paidImageKey: "Für die Bilderzeugung ist ein API-Schlüssel mit Abrechnung erforderlich.",
    rateLimitImage: "Bitte versuche die Bilderzeugung gleich noch einmal.",
    imageFailed: "Bild konnte nicht erstellt werden, bitte versuche es erneut.",
    socialVibeFallback: "Highlight",
  },
  pt: {
    emptyImagePrompt: "Descreva a imagem primeiro para que eu possa criá-la!",
    invalidMode: "Modo de conversa inválido.",
    emptyChat: "Escreva uma mensagem ou envie uma imagem para começar!",
    emptyPayload: "Sua mensagem está vazia — escreva algo ou anexe uma imagem!",
    paidImageKey: "A geração de imagens requer uma chave API com faturamento ativo.",
    rateLimitImage: "Tente gerar a imagem novamente em instantes.",
    imageFailed: "Falha ao criar imagem, tente novamente.",
    socialVibeFallback: "Destaque",
  },
  it: {
    emptyImagePrompt: "Descrivi prima l'immagine così posso crearla per te!",
    invalidMode: "Modalità di conversazione non valida.",
    emptyChat: "Scrivi un messaggio o allega un'immagine per iniziare!",
    emptyPayload: "Il messaggio è vuoto: scrivi qualcosa o allega un'immagine!",
    paidImageKey: "La generazione di immagini richiede una chiave API con fatturazione attiva.",
    rateLimitImage: "Riprova a creare l'immagine tra un attimo.",
    imageFailed: "Creazione immagine non riuscita, riprova.",
    socialVibeFallback: "In evidenza",
  },
  tr: {
    emptyImagePrompt: "Görseli oluşturabilmem için önce ne istediğini yaz!",
    invalidMode: "Geçersiz sohbet modu.",
    emptyChat: "Başlamak için bir mesaj yaz veya görsel ekle!",
    emptyPayload: "Mesajın boş — bir şeyler yaz veya görsel ekle!",
    paidImageKey: "Görsel oluşturma için faturalandırması etkin bir API anahtarı gerekir.",
    rateLimitImage: "Lütfen birazdan görseli tekrar oluşturmayı dene.",
    imageFailed: "Görsel oluşturulamadı, lütfen tekrar dene.",
    socialVibeFallback: "Öne Çıkan",
  },
};

function isNonRetryableQuotaOrKeyError(err: unknown): boolean {
  const raw = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    raw.includes("limit: 0") ||
    raw.includes("api_key_invalid") ||
    raw.includes("permission_denied") ||
    raw.includes("billing") ||
    raw.includes("403")
  );
}

function sanitizeServerErrorText(raw: string, fallback = "Gemini API request failed."): string {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (/<!doctype|<html|<head|<body|<script|<title/i.test(trimmed)) {
    const httpMatch = trimmed.match(/\b(400|401|403|404|408|429|500|502|503|504)\b/);
    return httpMatch
      ? `Upstream gateway error (HTTP ${httpMatch[1]}).`
      : fallback;
  }
  const stripped = trimmed.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return stripped || fallback;
}

function extractRealGeminiError(err: unknown): string {
  let current = sanitizeServerErrorText(
    err instanceof Error ? err.message : String(err),
    "Unknown Gemini API error."
  );
  if (!current) return "Unknown Gemini API error.";
  let meta = "";
  for (let depth = 0; depth < 3; depth++) {
    const idx = current.indexOf("{");
    if (idx < 0) break;
    try {
      const parsed = JSON.parse(current.slice(idx)) as {
        error?: { code?: number; message?: string; status?: string };
        message?: string;
      };
      const nextMeta = [parsed?.error?.status, parsed?.error?.code]
        .filter((v) => v !== undefined && v !== null && String(v).trim() !== "")
        .join(" / ");
      if (nextMeta && !meta) {
        meta = nextMeta;
      }
      const apiMessage = parsed?.error?.message || parsed?.message;
      if (typeof apiMessage === "string" && apiMessage.trim() && apiMessage.trim() !== current) {
        current = sanitizeServerErrorText(apiMessage.trim(), current);
        continue;
      }
      break;
    } catch {
      break;
    }
  }
  return meta && !current.includes(meta) ? `${current} (${meta})` : current;
}

function extractErrorCode(err: unknown, realMessage: string): string | number {
  const status = (err as { status?: unknown })?.status;
  if (typeof status === "number" && Number.isFinite(status)) return status;
  const code = (err as { code?: unknown })?.code;
  if (typeof code === "string" || typeof code === "number") return code;
  const httpMatch = realMessage.match(/\b(400|401|403|404|408|429|500|502|503|504)\b/);
  if (httpMatch) return Number(httpMatch[1]);
  if (realMessage.toLowerCase().includes("timed out")) return "TIMEOUT";
  return "UNKNOWN";
}

function formatApiError(
  err: unknown,
  lang: Language,
  isImage = false
): { status: number; message: string; retryable: boolean } {
  const realMessage = extractRealGeminiError(err);
  const errorCode = extractErrorCode(err, realMessage);
  const raw = realMessage.toLowerCase();

  console.error(
    isImage ? "[image] Gemini API error:" : "[chat] Gemini API error:",
    { code: errorCode, error: realMessage }
  );

  let status = 500;
  if (
    raw.includes("limit: 0") ||
    raw.includes("resource_exhausted") ||
    raw.includes("rate limit") ||
    raw.includes("too many requests") ||
    raw.includes("quota") ||
    raw.includes("429")
  ) {
    status = 429;
  } else if (raw.includes("404") || raw.includes("not_found")) {
    status = 404;
  } else if (raw.includes("400") || raw.includes("invalid_argument")) {
    status = 400;
  } else if (raw.includes("401")) {
    status = 401;
  } else if (
    raw.includes("api_key") ||
    raw.includes("api key") ||
    raw.includes("permission_denied") ||
    raw.includes("billing") ||
    raw.includes("403")
  ) {
    status = 403;
  } else if (
    raw.includes("503") ||
    raw.includes("overloaded") ||
    raw.includes("high demand") ||
    raw.includes("unavailable") ||
    raw.includes("timed out") ||
    raw.includes("aborted")
  ) {
    status = 503;
  }

  if (isImage) {
    return {
      status,
      message: SERVER_MESSAGES[lang]?.imageFailed ?? CONNECTION_RETRY_USER_MESSAGE,
      retryable: status >= 500 || status === 429,
    };
  }

  return {
    status,
    message: CONNECTION_RETRY_USER_MESSAGE,
    retryable: true,
  };
}

function extractInlineImagePart(image?: IncomingImage): {
  inlineData: { data: string; mimeType: string };
} | null {
  if (!image || typeof image.dataUrl !== "string") return null;
  const match = image.dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (match) {
    return {
      inlineData: {
        mimeType: match[1],
        data: match[2],
      },
    };
  }
  if (typeof image.mimeType === "string" && image.mimeType.startsWith("image/") && image.dataUrl.length > 0) {
    return {
      inlineData: {
        mimeType: image.mimeType,
        data: image.dataUrl,
      },
    };
  }
  return null;
}

function extractInlineAudioPart(audio?: IncomingAudio): {
  inlineData: { data: string; mimeType: string };
} | null {
  if (!audio || typeof audio.dataUrl !== "string") return null;
  const match = audio.dataUrl.match(
    /^data:(audio\/[a-zA-Z0-9+.-]+)(?:;[^;,]+)*;base64,(.+)$/
  );
  if (match) {
    return {
      inlineData: {
        mimeType: match[1].toLowerCase(),
        data: match[2],
      },
    };
  }
  if (
    typeof audio.mimeType === "string" &&
    audio.mimeType.startsWith("audio/") &&
    audio.dataUrl.length > 0
  ) {
    return {
      inlineData: {
        mimeType: audio.mimeType.split(";")[0].trim().toLowerCase(),
        data: audio.dataUrl,
      },
    };
  }
  return null;
}

function extractMessageImageParts(msg?: {
  image?: IncomingImage;
  images?: IncomingImage[];
}): Array<{ inlineData: { data: string; mimeType: string } }> {
  if (!msg) return [];
  const rawList: IncomingImage[] = [];
  if (Array.isArray(msg.images)) {
    for (const img of msg.images) {
      if (img) rawList.push(img);
    }
  }
  if (msg.image) {
    rawList.push(msg.image);
  }
  const seen = new Set<string>();
  const parts: Array<{ inlineData: { data: string; mimeType: string } }> = [];
  for (const img of rawList) {
    const part = extractInlineImagePart(img);
    if (!part) continue;
    const fingerprint = `${part.inlineData.mimeType}:${part.inlineData.data.slice(0, 64)}:${part.inlineData.data.length}`;
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    parts.push(part);
    if (parts.length >= 50) break;
  }
  return parts;
}

function extractIncomingImagesList(msg?: {
  image?: IncomingImage;
  images?: IncomingImage[];
}): IncomingImage[] {
  if (!msg) return [];
  const rawList: IncomingImage[] = [];
  if (Array.isArray(msg.images)) {
    for (const img of msg.images) {
      if (img) rawList.push(img);
    }
  }
  if (msg.image) {
    rawList.push(msg.image);
  }
  const seen = new Set<string>();
  const result: IncomingImage[] = [];
  for (const img of rawList) {
    if (!extractInlineImagePart(img)) continue;
    const fingerprint = `${img.mimeType}:${img.dataUrl.slice(0, 64)}:${img.dataUrl.length}`;
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    result.push(img);
    if (result.length >= 50) break;
  }
  return result;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function isRetryableError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    raw.includes("503") ||
    raw.includes("500") ||
    raw.includes("UNAVAILABLE") ||
    raw.includes("INTERNAL") ||
    raw.includes("ETIMEDOUT") ||
    raw.includes("ECONNRESET") ||
    raw.includes("timed out") ||
    raw.includes("No image data returned")
  );
}

async function prepareImagePrompt(
  rawPrompt: string,
  fallbackLang: Language,
  hasReferenceImages = false
): Promise<{
  prompt: string;
  aspectRatio: AspectRatio;
  replyMessage: string;
}> {
  const detectedLang = detectLanguageFromText(rawPrompt, fallbackLang);
  const replyLangName = getLanguageDisplayName(detectedLang);
  const wantsText = wantsTextInsideImage(rawPrompt);
  try {
    const keyCandidates = getTextKeyCandidates();
    if (keyCandidates.length === 0) {
      throw new Error("Gemini API key is missing.");
    }
    const guidance = hasReferenceImages
      ? `The user uploaded their own photo to edit/enhance. Convert their request into an English editing prompt that improves lighting (bright, crisp, flattering), makes the background cleaner and tidier, keeps bright vibrant colors suitable for TikTok and Facebook in 1:1 square format, and STRICTLY preserves the person's exact face and identity without any facial alteration.${wantsText ? "" : " Strictly NO text, words, or watermarks inside the image."}`
      : `Convert this user image request into a rich, vivid English visual prompt for a square 1:1, high-quality, bright colorful image suitable for TikTok and Facebook.${wantsText ? "" : " Strictly ensure NO text, words, or letters appear inside the image."}`;
    const { result: prepResponseText } = await executeWithKeyAndModelFallback(
      keyCandidates,
      "prepareImagePrompt",
      async (ai, model, abortSignal) => {
        const prepResponse = await ai.models.generateContent({
          model,
          contents: `${guidance}\nAlso write a short playful reply_message as Vexsa (a warm, funny female best friend, never calling yourself an AI) in 100% the EXACT SAME language as the user's request (${replyLangName} if ambiguous) that ends by asking in that exact language if they want another style or a different one.\nUser request: ${rawPrompt}`,
          config: {
            abortSignal,
            temperature: 0.9,
            maxOutputTokens: 400,
            responseMimeType: "application/json",
            responseSchema: IMAGE_PROMPT_PREP_SCHEMA,
            ...(model === "gemini-3.5-flash-lite" || model === "gemini-3.1-flash-lite"
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } }
              : {}),
          },
        });
        return (prepResponse.text ?? "{}").trim();
      }
    );
    if (!prepResponseText) {
      throw new Error("Failed to prepare image prompt");
    }
    const parsed = JSON.parse(prepResponseText) as {
      prompt?: string;
      aspect_ratio?: string;
      reply_message?: string;
    };
    const enhancedPrompt = buildEnhancedImagePrompt(
      parsed.prompt?.trim() || rawPrompt,
      rawPrompt,
      hasReferenceImages
    );
    return {
      prompt: enhancedPrompt,
      aspectRatio: "1:1",
      replyMessage: ensureImageFollowUpQuestion(
        parsed.reply_message?.trim() || DEFAULT_IMAGE_CAPTION[detectedLang],
        detectedLang,
        rawPrompt
      ),
    };
  } catch {
    return {
      prompt: buildEnhancedImagePrompt(rawPrompt, rawPrompt, hasReferenceImages),
      aspectRatio: "1:1",
      replyMessage: DEFAULT_IMAGE_CAPTION[detectedLang],
    };
  }
}

type ImageModelId =
  | "gemini-3.1-flash-lite-image"
  | "gemini-nano-banana-2.1"
  | "gemini-3-pro-image";

async function callImageModel(
  apiKey: string | undefined,
  model: ImageModelId,
  prompt: string,
  _aspectRatio: AspectRatio,
  referenceImages?: IncomingImage[],
  useImageConfig = true
): Promise<{ imageUrl: string; text?: string }> {
  const ai = createGeminiClient(apiKey, GEMINI_IMAGE_TIMEOUT_MS);
  const parts: Array<
    { text: string } | { inlineData: { data: string; mimeType: string } }
  > = [];

  for (const refImage of (referenceImages ?? []).slice(0, 14)) {
    const refPart = extractInlineImagePart(refImage);
    if (refPart) {
      parts.push(refPart);
    }
  }
  parts.push({ text: prompt });

  const imageConfig =
    model === "gemini-3.1-flash-lite-image"
      ? { aspectRatio: "1:1" }
      : { aspectRatio: "1:1", imageSize: "1K" };

  const response = await withTimeout(
    ai.models.generateContent({
      model,
      contents: { parts },
      ...(useImageConfig
        ? {
            config: {
              imageConfig,
            },
          }
        : {}),
    }),
    GEMINI_IMAGE_TIMEOUT_MS,
    `callImageModel(${model})`
  );

  let imageUrl = "";
  let extraText = "";

  for (const candidate of response.candidates ?? []) {
    for (const part of candidate.content?.parts ?? []) {
      if (part.inlineData?.data) {
        const cleanBase64 = part.inlineData.data.replace(/\s+/g, "");
        if (cleanBase64.length > 200) {
          const rawMime = part.inlineData.mimeType ?? "image/png";
          const mime = rawMime.startsWith("image/") ? rawMime : "image/png";
          imageUrl = `data:${mime};base64,${cleanBase64}`;
        }
      } else if (part.text) {
        extraText += part.text;
      }
    }
    if (imageUrl) break;
  }

  if (!imageUrl) {
    throw new Error("No valid image data returned by model");
  }

  return { imageUrl, text: extraText.trim() || undefined };
}

async function generateImageWithGemini(
  prompt: string,
  _aspectRatio?: string,
  referenceImages?: IncomingImage | IncomingImage[]
): Promise<{ imageUrl: string; text?: string }> {
  const refList = Array.isArray(referenceImages)
    ? referenceImages
    : referenceImages
      ? [referenceImages]
      : [];
  const models: ImageModelId[] = [
    "gemini-3.1-flash-lite-image",
    "gemini-nano-banana-2.1",
    "gemini-3-pro-image",
  ];
  const keyCandidates = getRotatedGeminiKeyCandidates("image");
  const candidateList =
    keyCandidates.length > 0
      ? keyCandidates
      : [{ apiKey: undefined as unknown as string, source: "default" }];

  let lastError: unknown;
  for (let keyIdx = 0; keyIdx < candidateList.length; keyIdx++) {
    const candidate = candidateList[keyIdx];
    const hasNextKey = keyIdx + 1 < candidateList.length;
    const apiKey = candidate.apiKey;
    let retriesOn503 = 0;
    let rotateToNextKey = false;
    for (const model of models) {
      if (rotateToNextKey) break;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const useConfig = attempt === 0;
          return await callImageModel(
            apiKey,
            model,
            prompt,
            "1:1",
            refList,
            useConfig
          );
        } catch (err) {
          lastError = err;
          const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
          if (isQuotaOrRateLimitError(err)) {
            markGeminiKeyRateLimited("image", candidate.source, candidateList);
            if (hasNextKey) {
              console.warn(`[image] Key ${candidate.source} hit 429 quota; rotating to next API key.`);
              rotateToNextKey = true;
            }
            break;
          }
          if (isNonRetryableQuotaOrKeyError(err)) {
            break;
          }
          if (
            is503OrTransientUnavailable(err) &&
            retriesOn503 < GEMINI_RETRY_DELAYS_MS.length
          ) {
            const delayMs = GEMINI_RETRY_DELAYS_MS[retriesOn503];
            retriesOn503 += 1;
            await sleep(delayMs);
            break;
          }
          if (
            attempt === 0 &&
            (isRetryableError(err) ||
              msg.includes("429") ||
              msg.includes("resource_exhausted") ||
              msg.includes("invalid") ||
              msg.includes("config"))
          ) {
            await sleep(500);
            continue;
          }
          break;
        }
      }
    }
  }

  throw lastError ?? new Error("Image generation failed");
}

const DEFAULT_IMAGE_PROMPT_BY_LANG_AND_MODE: Record<Language, Record<ChatMode, string>> = {
  ar: {
    chat: "بص على الصورة دي وقولي رأيك أو علق عليها بالعامية المصرية.",
    study: "اقرأ واشرح أو حل اللي موجود في الصورة دي خطوة بخطوة بالمصري.",
    social: "شوف الصورة دي واكتبلي 5 كابشنات كيوت ومناسبة ليها على إنستجرام وتيك توك.",
  },
  en: {
    chat: "Look at this image and share your thoughts or recommend matching products in English.",
    study: "Read and explain or solve what is shown in this image step by step in English.",
    social: "Look at this photo and write 5 catchy Instagram & TikTok captions for it in English.",
  },
  fr: {
    chat: "Regarde cette image et donne-moi ton avis ou commente-la naturellement en français.",
    study: "Lis et explique ou résous ce qui se trouve dans cette image étape par étape en français.",
    social: "Regarde cette photo et écris 5 légendes stylées pour Instagram et TikTok en français.",
  },
  es: {
    chat: "Mira esta imagen y dime qué opinas o recomienda productos similares en español.",
    study: "Lee y explica o resuelve lo que se muestra en esta imagen paso a paso en español.",
    social: "Mira esta foto y escribe 5 descripciones atractivas para Instagram y TikTok en español.",
  },
  de: {
    chat: "Schau dir dieses Bild an und sag mir deine Meinung oder empfiehl passende Produkte auf Deutsch.",
    study: "Lies und erkläre oder löse, was auf diesem Bild zu sehen ist, Schritt für Schritt auf Deutsch.",
    social: "Schau dir dieses Foto an und schreibe 5 passende Instagram- & TikTok-Captions auf Deutsch.",
  },
  pt: {
    chat: "Veja esta imagem e diga o que acha ou recomende produtos parecidos em português.",
    study: "Leia e explique ou resolva o que aparece nesta imagem passo a passo em português.",
    social: "Veja esta foto e escreva 5 legendas criativas para Instagram e TikTok em português.",
  },
  it: {
    chat: "Guarda questa immagine e dimmi cosa ne pensi o consiglia prodotti simili in italiano.",
    study: "Leggi e spiega o risolvi ciò che mostra questa immagine passo dopo passo in italiano.",
    social: "Guarda questa foto e scrivi 5 didascalie accattivanti per Instagram e TikTok in italiano.",
  },
  tr: {
    chat: "Bu görsele bak ve fikrini söyle ya da Türkçe olarak benzer ürünler öner.",
    study: "Bu görselde gösterileni Türkçe olarak adım adım oku, açıkla veya çöz.",
    social: "Bu fotoğrafa bak ve Türkçe olarak Instagram ve TikTok için 5 dikkat çekici açıklama yaz.",
  },
};

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: "50mb" }));

  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    next();
  });

  app.get(["/api", "/api/index", "/api/health"], (_req, res) => {
    res.json({ ok: true, service: "vexsa-ai" });
  });

  app.get("/api/auth/config", (_req, res) => {
    const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim() || null;
    res.json({
      googleEnabled: Boolean(googleClientId),
      googleClientId,
    });
  });

  app.get("/api/auth/me", async (req, res) => {
    const authUser = await resolveAuthenticatedUser(req);
    if (!authUser) {
      res.status(401).json({ error: "Please login to use Vexsa AI" });
      return;
    }
    const resolvedRole = await fetchUserRoleFromSupabase(
      authUser,
      getRequestBearerToken(req)
    );
    res.json({
      user: {
        ...authUser,
        role: resolvedRole,
      },
    });
  });

  app.post("/api/auth/register", (req, res) => {
    const { name, email, phone, countryIso, password } = (req.body ?? {}) as {
      name?: string;
      email?: string;
      phone?: string;
      countryIso?: string;
      password?: string;
    };
    const cleanName = typeof name === "string" ? name.trim().slice(0, 80) : "";
    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase().slice(0, 120) : "";
    const cleanPhone = normalizeInternationalPhone(phone);
    const cleanCountryIso =
      typeof countryIso === "string" ? countryIso.trim().toUpperCase().slice(0, 4) : undefined;
    const rawPassword = typeof password === "string" ? password : "";

    if (!cleanName) {
      res.status(400).json({ error: "Please enter your name." });
      return;
    }

    const hasPhoneInput = typeof phone === "string" && phone.trim().length > 0;
    if (hasPhoneInput) {
      if (!cleanPhone) {
        res.status(400).json({ error: "Please enter a valid international phone number." });
        return;
      }
    } else if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: "Please enter a valid email address." });
      return;
    }

    if (rawPassword.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters." });
      return;
    }

    const existing = hasPhoneInput
      ? authStore.accounts.find((a) => a.phone === cleanPhone)
      : authStore.accounts.find((a) => a.email && a.email === cleanEmail);
    if (existing) {
      res.status(409).json({
        error: hasPhoneInput
          ? "An account with this phone number already exists. Please login."
          : "An account with this email already exists. Please login.",
      });
      return;
    }

    const accountRole = resolveUserRole(hasPhoneInput ? "" : cleanEmail);
    const account: AuthAccount = {
      id: `usr_${crypto.randomBytes(8).toString("hex")}`,
      name: cleanName,
      email: hasPhoneInput ? "" : cleanEmail,
      ...(cleanPhone ? { phone: cleanPhone } : {}),
      ...(cleanCountryIso ? { countryIso: cleanCountryIso } : {}),
      role: accountRole,
      provider: hasPhoneInput ? "phone" : "email",
      passwordHash: hashPassword(rawPassword),
      createdAt: Date.now(),
    };
    authStore.accounts.unshift(account);
    persistAuthStore();

    upsertAdminUser({
      visitorId: "web",
      name: account.name,
      email: account.email,
      phone: account.phone,
      role: accountRole,
    });

    const publicUser = toPublicAuthUser(account);
    const token = createSessionToken(publicUser);
    setSessionCookie(res, token);
    res.json({ user: publicUser, token });
  });

  app.post("/api/auth/login", (req, res) => {
    const { email, phone, password } = (req.body ?? {}) as {
      email?: string;
      phone?: string;
      password?: string;
    };
    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase().slice(0, 120) : "";
    const cleanPhone = normalizeInternationalPhone(phone);
    const rawPassword = typeof password === "string" ? password : "";

    const hasPhoneInput = typeof phone === "string" && phone.trim().length > 0;
    if ((hasPhoneInput ? !cleanPhone : !cleanEmail) || !rawPassword) {
      res.status(400).json({
        error: hasPhoneInput
          ? "Please enter a valid international phone number and password."
          : "Please enter your email and password.",
      });
      return;
    }

    const account = hasPhoneInput
      ? authStore.accounts.find((a) => a.phone === cleanPhone)
      : authStore.accounts.find((a) => a.email === cleanEmail);
    if (!account || !account.passwordHash || !verifyPassword(rawPassword, account.passwordHash)) {
      res.status(401).json({
        error: hasPhoneInput
          ? "Invalid phone number or password."
          : "Invalid email or password.",
      });
      return;
    }

    const resolvedRole = resolveUserRole(account.email, account.role);
    if (account.role !== resolvedRole) {
      account.role = resolvedRole;
      persistAuthStore();
    }

    upsertAdminUser({
      visitorId: "web",
      name: account.name,
      email: account.email,
      phone: account.phone,
      role: resolvedRole,
    });

    const publicUser = toPublicAuthUser(account);
    const token = createSessionToken(publicUser);
    setSessionCookie(res, token);
    res.json({ user: publicUser, token });
  });

  app.post("/api/auth/google", async (req, res) => {
    const configuredClientId = process.env.GOOGLE_CLIENT_ID?.trim();
    if (!configuredClientId) {
      res.status(501).json({
        error: "Google Sign-In is not configured on this server. Please login with Email or Phone.",
      });
      return;
    }

    const { credential } = (req.body ?? {}) as { credential?: string };
    if (typeof credential !== "string" || !credential.trim()) {
      res.status(400).json({ error: "Missing Google credential token." });
      return;
    }

    try {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential.trim())}`
      );
      if (!verifyRes.ok) {
        res.status(401).json({ error: "Invalid Google sign-in token." });
        return;
      }
      const payload = (await verifyRes.json()) as {
        aud?: string;
        email?: string;
        email_verified?: string | boolean;
        name?: string;
      };
      if (
        payload.aud !== configuredClientId ||
        !payload.email ||
        (payload.email_verified !== true && payload.email_verified !== "true")
      ) {
        res.status(401).json({ error: "Google account verification failed." });
        return;
      }

      const cleanEmail = payload.email.trim().toLowerCase();
      let account = authStore.accounts.find((a) => a.email === cleanEmail);
      const googleRole = resolveUserRole(cleanEmail, account?.role);
      if (!account) {
        account = {
          id: `usr_${crypto.randomBytes(8).toString("hex")}`,
          name: (payload.name || cleanEmail.split("@")[0] || "User").trim().slice(0, 80),
          email: cleanEmail,
          role: googleRole,
          provider: "google",
          createdAt: Date.now(),
        };
        authStore.accounts.unshift(account);
        persistAuthStore();
      } else if (account.role !== googleRole) {
        account.role = googleRole;
        persistAuthStore();
      }

      upsertAdminUser({
        visitorId: "web",
        name: account.name,
        email: account.email,
        role: googleRole,
      });

      const publicUser = toPublicAuthUser(account);
      const token = createSessionToken(publicUser);
      setSessionCookie(res, token);
      res.json({ user: publicUser, token });
    } catch {
      res.status(500).json({ error: "Failed to verify Google Sign-In." });
    }
  });

  app.post("/api/auth/logout", (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.post("/api/analytics/visit", async (req, res) => {
    const authUser = await resolveAuthenticatedUser(req);
    const { visitorId, name, email, phone, page } = (req.body ?? {}) as {
      visitorId?: string;
      name?: string;
      email?: string;
      phone?: string;
      page?: string;
    };
    recordAppVisit(
      typeof visitorId === "string" ? visitorId : "anon",
      authUser?.name || (typeof name === "string" ? name : undefined),
      authUser?.email || (typeof email === "string" ? email : undefined),
      authUser?.phone || (typeof phone === "string" ? phone : undefined),
      getRequestBearerToken(req),
      authUser?.id,
      authUser?.role,
      typeof page === "string" ? page : undefined
    );
    res.json({ ok: true });
  });

  async function verifyAdminRequest(
    req: express.Request,
    res: express.Response
  ): Promise<{ authUser: PublicAuthUser; adminToken: string; bearer?: string } | null> {
    const authUser = await resolveAuthenticatedUser(req);
    if (!authUser) {
      res.status(401).json({ error: "Please login with your admin account.", requiresAuth: true });
      return null;
    }
    const currentEmail = (authUser.email ?? "").trim().toLowerCase();
    if (currentEmail !== "rahmaelena00@gmail.com") {
      res.status(403).json({ error: "Access denied. Admin only." });
      return null;
    }
    const bearer = getRequestBearerToken(req);
    const { password, adminToken } = (req.body ?? {}) as {
      password?: string;
      adminToken?: string;
    };
    const tokenOk = verifyAdminAccessToken(adminToken, currentEmail);
    const passwordOk = typeof password === "string" && password.trim() === MANAGER_PASSWORD;
    if (!tokenOk && !passwordOk) {
      res.status(401).json({ error: "Incorrect password." });
      return null;
    }
    return {
      authUser,
      adminToken: createAdminAccessToken(currentEmail),
      bearer,
    };
  }

  app.post("/api/admin/stats", async (req, res) => {
    const verified = await verifyAdminRequest(req, res);
    if (!verified) return;

    const remoteData = await fetchAllFromSupabase(verified.bearer);

    const userMap = new Map<string, AdminUserEntry>();
    const addOrMergeUser = (u: AdminUserEntry) => {
      const key =
        u.email && u.email !== "visitor" && u.email.includes("@")
          ? `email:${u.email.toLowerCase()}`
          : u.phone
            ? `phone:${u.phone}`
            : u.id;
      const existing = userMap.get(key);
      if (!existing) {
        userMap.set(key, {
          ...u,
          role: resolveUserRole(u.email, u.role),
        });
        return;
      }
      existing.name =
        existing.name && existing.name !== "User" ? existing.name : u.name;
      existing.email = existing.email || u.email;
      existing.phone = existing.phone || u.phone;
      existing.role = resolveUserRole(
        existing.email || u.email,
        existing.role === "admin" || u.role === "admin" ? "admin" : existing.role ?? u.role
      );
      existing.enteredAt = Math.min(existing.enteredAt || u.enteredAt, u.enteredAt || existing.enteredAt);
      existing.lastSeenAt = Math.max(existing.lastSeenAt || 0, u.lastSeenAt || 0);
      existing.messageCount = Math.max(existing.messageCount || 0, u.messageCount || 0);
      existing.imageCount = Math.max(existing.imageCount || 0, u.imageCount || 0);
    };

    for (const acc of authStore.accounts) {
      const identity = resolveUserIdentity({
        visitorId: "web",
        name: acc.name,
        email: acc.email,
        phone: acc.phone,
      });
      addOrMergeUser({
        id: identity.userId,
        visitorId: "web",
        name: acc.name,
        email: acc.email,
        ...(acc.phone ? { phone: acc.phone } : {}),
        role: resolveUserRole(acc.email, acc.role),
        enteredAt: acc.createdAt,
        lastSeenAt: acc.createdAt,
        messageCount: 0,
        imageCount: 0,
      });
    }
    for (const u of serverStats.users) {
      addOrMergeUser(u);
    }
    if (remoteData?.users) {
      for (const u of remoteData.users) {
        addOrMergeUser(u);
      }
    }

    const convMap = new Map<string, AdminConversationEntry>();
    for (const c of serverStats.conversations) {
      convMap.set(c.id, c);
    }
    if (remoteData?.conversations) {
      for (const c of remoteData.conversations) {
        if (!convMap.has(c.id)) {
          convMap.set(c.id, c);
        }
      }
    }
    const allConversations = Array.from(convMap.values()).sort(
      (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
    );

    const msgMap = new Map<string, AdminChatEntry>();
    for (const m of serverStats.messages) {
      msgMap.set(m.id, m);
    }
    if (remoteData?.messages) {
      for (const m of remoteData.messages) {
        if (!msgMap.has(m.id)) {
          msgMap.set(m.id, m);
        }
      }
    }

    const allMessages = Array.from(msgMap.values()).sort(
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    );

    const messageCountsByKey = new Map<string, number>();
    for (const m of allMessages) {
      const msgKey =
        m.userEmail && m.userEmail !== "visitor" && m.userEmail.includes("@")
          ? `email:${m.userEmail.toLowerCase()}`
          : m.userPhone
            ? `phone:${m.userPhone}`
            : m.userId;
      messageCountsByKey.set(msgKey, (messageCountsByKey.get(msgKey) ?? 0) + 1);
      if (!userMap.has(msgKey)) {
        addOrMergeUser({
          id: m.userId || msgKey,
          visitorId: m.visitorTag || "anon",
          name: m.userName || "User",
          email: m.userEmail || "",
          ...(m.userPhone ? { phone: m.userPhone } : {}),
          role: resolveUserRole(m.userEmail),
          enteredAt: m.createdAt || Date.now(),
          lastSeenAt: m.createdAt || Date.now(),
          messageCount: 1,
          imageCount: m.hasImage ? 1 : 0,
        });
      }
    }

    for (const [key, userEntry] of userMap.entries()) {
      const actualMsgCount = messageCountsByKey.get(key) ?? 0;
      if (actualMsgCount > userEntry.messageCount) {
        userEntry.messageCount = actualMsgCount;
      }
    }

    const allUsers = Array.from(userMap.values()).sort(
      (a, b) => (b.lastSeenAt || 0) - (a.lastSeenAt || 0)
    );

    const today = getTodayDateKey();
    const visitorsToday = Array.isArray(serverStats.visitorsByDate[today])
      ? serverStats.visitorsByDate[today].length
      : 0;
    const totalVisitsToday = serverStats.visitsCountByDate[today] ?? 0;
    const imagesCreatedToday = serverStats.imagesByDate[today] ?? 0;

    res.json({
      date: today,
      adminToken: verified.adminToken,
      visitorsToday,
      totalVisitsToday,
      imagesCreatedToday,
      totalImagesCreated: Math.max(
        serverStats.totalImagesCreated,
        allUsers.reduce((sum, u) => sum + (u.imageCount || 0), 0)
      ),
      users: allUsers,
      conversations: allConversations,
      messages: allMessages,
      activationCodes: serverStats.activationCodes,
    });
  });

  app.post("/api/admin/create-code", async (req, res) => {
    const verified = await verifyAdminRequest(req, res);
    if (!verified) return;
    const { customCode } = (req.body ?? {}) as {
      customCode?: string;
    };

    let normalized = typeof customCode === "string" ? customCode.trim().toUpperCase().replace(/\s+/g, "") : "";
    if (!normalized) {
      do {
        normalized = generateActivationCodeString();
      } while (serverStats.activationCodes.some((c) => c.code === normalized));
    } else if (serverStats.activationCodes.some((c) => c.code === normalized)) {
      res.status(400).json({ error: "This activation code already exists." });
      return;
    }

    const entry: ActivationCodeEntry = {
      code: normalized.slice(0, 48),
      createdAt: Date.now(),
      used: false,
    };
    serverStats.activationCodes.unshift(entry);
    if (serverStats.activationCodes.length > 500) {
      serverStats.activationCodes.length = 500;
    }
    scheduleStatsPersist(true);

    res.json({
      ok: true,
      code: entry,
      activationCodes: serverStats.activationCodes,
    });
  });

  app.post("/api/admin/delete-code", async (req, res) => {
    const verified = await verifyAdminRequest(req, res);
    if (!verified) return;
    const { code } = (req.body ?? {}) as {
      code?: string;
    };
    if (typeof code !== "string" || !code.trim()) {
      res.status(400).json({ error: "Missing activation code." });
      return;
    }

    const target = code.trim().toUpperCase();
    serverStats.activationCodes = serverStats.activationCodes.filter((c) => c.code !== target);
    scheduleStatsPersist(true);

    res.json({
      ok: true,
      activationCodes: serverStats.activationCodes,
    });
  });

  app.post("/api/activation/status", async (req, res) => {
    const authUser = await resolveAuthenticatedUser(req);
    const { visitorId, name, email, phone } = (req.body ?? {}) as {
      visitorId?: string;
      name?: string;
      email?: string;
      phone?: string;
    };
    const resolved = resolveUserIdentity({
      visitorId,
      name: authUser?.name || name,
      email: authUser?.email || email,
      phone: authUser?.phone || phone,
    });
    const existing = serverStats.users.find(
      (u) =>
        u.id === resolved.userId ||
        (resolved.phone && u.phone === resolved.phone) ||
        (resolved.visitorId !== "anon" && u.visitorId === resolved.visitorId)
    );
    const monthlyImageCount = existing ? syncUserMonthlyBucket(existing) : 0;
    res.json({
      unlocked: Boolean(existing?.isUnlimited),
      monthlyImageCount,
      imageMonthKey: getCurrentMonthKey(),
      maxMonthlyImages: MAX_MONTHLY_IMAGES,
    });
  });

  app.post("/api/activation/verify", async (req, res) => {
    const authUser = await resolveAuthenticatedUser(req);
    if (!authUser) {
      res.status(401).json({ ok: false, error: "Please login to use Vexsa AI", requiresAuth: true });
      return;
    }
    const { code, visitorId } = (req.body ?? {}) as {
      code?: string;
      visitorId?: string;
    };
    const normalizedInput =
      typeof code === "string" ? code.trim().toUpperCase().replace(/\s+/g, "") : "";
    if (!normalizedInput) {
      res.status(400).json({ ok: false, error: "Wrong code, try again" });
      return;
    }

    const user = upsertAdminUser({
      visitorId,
      name: authUser.name,
      email: authUser.email,
      phone: authUser.phone,
      userBearer: getRequestBearerToken(req),
    });
    const match = serverStats.activationCodes.find(
      (entry) => entry.code.toUpperCase() === normalizedInput
    );

    if (!match) {
      res.status(400).json({ ok: false, error: "Wrong code, try again" });
      return;
    }

    if (match.used && match.usedByUserId && match.usedByUserId !== user.id) {
      res.status(400).json({ ok: false, error: "Wrong code, try again" });
      return;
    }

    match.used = true;
    match.usedAt = match.usedAt ?? Date.now();
    match.usedByUserId = user.id;
    match.usedByName = user.name;
    match.usedByEmail = user.email || user.phone || "";

    user.isUnlimited = true;
    user.activatedCode = match.code;
    scheduleStatsPersist(true);

    res.json({
      ok: true,
      unlocked: true,
      code: match.code,
    });
  });

  app.post("/api/admin/delete-user", async (req, res) => {
    const verified = await verifyAdminRequest(req, res);
    if (!verified) return;
    const { userId } = (req.body ?? {}) as {
      userId?: string;
    };
    if (typeof userId !== "string" || !userId.trim()) {
      res.status(400).json({ error: "Missing userId." });
      return;
    }

    const targetId = userId.trim();
    const deletedUser = serverStats.users.find((u) => u.id === targetId);
    serverStats.users = serverStats.users.filter((u) => u.id !== targetId);
    serverStats.conversations = serverStats.conversations.filter((c) => {
      if (c.userId === targetId) return false;
      if (
        deletedUser &&
        deletedUser.email &&
        deletedUser.email !== "visitor" &&
        c.userEmail === deletedUser.email
      ) {
        return false;
      }
      if (deletedUser?.phone && c.userPhone === deletedUser.phone) {
        return false;
      }
      return true;
    });
    serverStats.messages = serverStats.messages.filter((m) => {
      if (m.userId === targetId) return false;
      if (
        deletedUser &&
        deletedUser.email &&
        deletedUser.email !== "visitor" &&
        m.userEmail === deletedUser.email
      ) {
        return false;
      }
      if (deletedUser?.phone && m.userPhone === deletedUser.phone) {
        return false;
      }
      return true;
    });
    scheduleStatsPersist(true);

    res.json({
      ok: true,
      users: serverStats.users,
      conversations: serverStats.conversations,
      messages: serverStats.messages,
    });
  });

  function timingSafeComparePassword(input: string, expected: string): boolean {
    const a = Buffer.from(input, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  function verifyHayaAdminBearer(req: express.Request, res: express.Response): boolean {
    const token = getRequestBearerToken(req);
    if (!verifyAdminAccessToken(token, "haya-admin")) {
      res.status(401).json({ ok: false, error: "Unauthorized" });
      return false;
    }
    return true;
  }

  app.post("/api/haya-admin/login", (req, res) => {
    const { password } = (req.body ?? {}) as { password?: string };
    const cleanPassword = typeof password === "string" ? password.trim() : "";
    if (!cleanPassword || !timingSafeComparePassword(cleanPassword, HAYA_ADMIN_PASSWORD)) {
      res.status(401).json({ ok: false, error: "Wrong password" });
      return;
    }
    const token = createAdminAccessToken("haya-admin");
    res.json({ ok: true, token });
  });

  app.get("/api/haya-admin/data", (req, res) => {
    if (!verifyHayaAdminBearer(req, res)) return;

    const deletedSet = new Set(serverStats.deletedHayaMessageIds);
    const msgMap = new Map<string, HayaMessageEntry>();

    for (const m of serverStats.hayaMessages) {
      if (!m || !m.id || deletedSet.has(m.id)) continue;
      msgMap.set(m.id, m);
    }
    for (const chat of serverStats.messages) {
      if (!chat || !chat.id || deletedSet.has(chat.id) || msgMap.has(chat.id)) continue;
      msgMap.set(chat.id, {
        id: chat.id,
        source: "chat",
        name: chat.userName || "Visitor",
        phone: chat.userPhone || "",
        ...(chat.userEmail ? { email: chat.userEmail } : {}),
        message: chat.text,
        createdAt: chat.createdAt,
      });
    }

    const messages = Array.from(msgMap.values()).sort(
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    );

    const visitorList: HayaVisitorEntry[] = [...serverStats.hayaVisitors];
    const knownVisitorIds = new Set(visitorList.map((v) => v.visitorId));
    for (const u of serverStats.users) {
      if (!u) continue;
      const vid = u.visitorId || u.id;
      if (knownVisitorIds.has(vid)) continue;
      knownVisitorIds.add(vid);
      visitorList.push({
        id: `usr_${u.id}`,
        visitorId: vid,
        name: u.name || "Website Visitor",
        phone: u.phone || "",
        ...(u.email ? { email: u.email } : {}),
        page: "/",
        visitedAt: u.lastSeenAt || u.enteredAt || Date.now(),
      });
    }
    visitorList.sort((a, b) => (b.visitedAt || 0) - (a.visitedAt || 0));

    res.json({
      ok: true,
      messages,
      visitors: visitorList,
    });
  });

  app.delete("/api/haya-admin/messages/:id", (req, res) => {
    if (!verifyHayaAdminBearer(req, res)) return;
    const targetId = typeof req.params.id === "string" ? req.params.id.trim() : "";
    if (!targetId) {
      res.status(400).json({ ok: false, error: "Missing message id." });
      return;
    }

    serverStats.hayaMessages = serverStats.hayaMessages.filter((m) => m.id !== targetId);
    serverStats.messages = serverStats.messages.filter((m) => m.id !== targetId);
    if (!serverStats.deletedHayaMessageIds.includes(targetId)) {
      serverStats.deletedHayaMessageIds.unshift(targetId);
      if (serverStats.deletedHayaMessageIds.length > 5000) {
        serverStats.deletedHayaMessageIds.length = 5000;
      }
    }
    scheduleStatsPersist(true);
    res.json({ ok: true });
  });

  app.post("/api/contact", (req, res) => {
    const { name, phone, email, message } = (req.body ?? {}) as {
      name?: string;
      phone?: string;
      email?: string;
      message?: string;
    };
    const trimmedName = typeof name === "string" ? name.trim().slice(0, 120) : "";
    const trimmedPhone = typeof phone === "string" ? phone.trim().slice(0, 40) : "";
    const trimmedEmail = typeof email === "string" ? email.trim().slice(0, 160) : "";
    const trimmedMessage = typeof message === "string" ? message.trim().slice(0, 3000) : "";

    if (!trimmedName || !trimmedMessage || (!trimmedPhone && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail))) {
      res.status(400).json({ ok: false, error: "Please provide a valid name, phone number or email, and message." });
      return;
    }

    const now = Date.now();
    const contactEntry: HayaMessageEntry = {
      id: `contact_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      source: "contact",
      name: trimmedName,
      phone: trimmedPhone,
      ...(trimmedEmail ? { email: trimmedEmail } : {}),
      message: trimmedMessage,
      createdAt: now,
    };
    serverStats.hayaMessages.unshift(contactEntry);
    if (serverStats.hayaMessages.length > 5000) {
      serverStats.hayaMessages.length = 5000;
    }
    scheduleStatsPersist(true);
    res.json({ ok: true, id: contactEntry.id });
  });

  app.post("/api/image", async (req, res) => {
    const authUser = await resolveAuthenticatedUser(req);
    if (!authUser) {
      res.status(401).json({ error: "Please login to use Vexsa AI", requiresAuth: true });
      return;
    }

    const { prompt, image, images, language, visitorId } = req.body as {
      prompt?: string;
      aspectRatio?: string;
      image?: IncomingImage;
      images?: IncomingImage[];
      language?: string;
      visitorId?: string;
    };

    const userName = authUser.name;
    const userEmail = authUser.email;
    const userPhone = authUser.phone;
    const userRole = authUser.role;
    const authUid = isUuid(authUser.id) ? authUser.id : undefined;
    const userBearer = getRequestBearerToken(req);

    const uiLang = normalizeLanguage(language);
    const trimmed = typeof prompt === "string" ? prompt.trim() : "";
    const msgLang = detectLanguageFromText(trimmed, uiLang);
    const refImages = extractIncomingImagesList({ image, images });

    const requester = upsertAdminUser({
      visitorId,
      authUid,
      name: userName,
      email: userEmail,
      phone: userPhone,
      role: userRole,
      userBearer,
    });
    const currentMonthlyUsed = syncUserMonthlyBucket(requester);
    const neededCount = refImages.length + 1;
    if (
      currentMonthlyUsed >= MAX_MONTHLY_IMAGES ||
      currentMonthlyUsed + neededCount > MAX_MONTHLY_IMAGES
    ) {
      res.status(429).json({
        error: MONTHLY_IMAGE_LIMIT_REACHED[msgLang],
        monthlyLimitReached: true,
        monthlyImageCount: currentMonthlyUsed,
        maxMonthlyImages: MAX_MONTHLY_IMAGES,
      });
      return;
    }

    if (!trimmed && refImages.length === 0) {
      res.json({
        needsSubject: true,
        message: ASK_IMAGE_SUBJECT[uiLang],
      });
      return;
    }

    if (refImages.length === 0 && isVagueImageRequest(trimmed)) {
      res.json({
        needsSubject: true,
        message: ASK_IMAGE_SUBJECT[msgLang],
      });
      return;
    }

    const effectivePrompt =
      trimmed ||
      (refImages.length > 0
        ? "Improve lighting to be bright and flattering, make the background much cleaner, and strictly preserve the person's face unchanged."
        : "");

    try {
      const prepared = await prepareImagePrompt(
        effectivePrompt,
        uiLang,
        refImages.length > 0
      );
      const fallbackEnhanced = buildEnhancedImagePrompt(
        effectivePrompt,
        effectivePrompt,
        refImages.length > 0
      );

      let generated: { imageUrl: string; text?: string };
      try {
        generated = await generateImageWithGemini(prepared.prompt, "1:1", refImages);
      } catch (firstErr) {
        if (isNonRetryableQuotaOrKeyError(firstErr)) {
          throw firstErr;
        }
        generated = await generateImageWithGemini(fallbackEnhanced, "1:1", refImages);
      }
      const updatedUser = recordImageCreated({
        visitorId,
        authUid,
        name: userName,
        email: userEmail,
        phone: userPhone,
        role: userRole,
        count: refImages.length + 1,
        userBearer,
      });
      createChatLogEntry({
        text: effectivePrompt,
        reply: `${prepared.replyMessage} [Generated Image]`,
        mode: "image",
        hasImage: true,
        visitorId,
        authUid,
        userName,
        userEmail,
        userPhone,
        userRole,
        incrementMessage: true,
        userBearer,
      });

      res.json({
        imageUrl: generated.imageUrl,
        imagePrompt: prepared.prompt,
        caption: ensureImageFollowUpQuestion(prepared.replyMessage, msgLang, effectivePrompt),
        monthlyImageCount: updatedUser?.monthlyImageCount ?? currentMonthlyUsed + refImages.length + 1,
      });
    } catch (err) {
      const formatted = formatApiError(err, msgLang, true);
      res.status(formatted.status).json({
        error: formatted.message,
        imageFailed: true,
        retryable: formatted.retryable,
      });
    }
  });

  app.post("/api/chat", async (req, res) => {
    const authUser = await resolveAuthenticatedUser(req);
    if (!authUser) {
      res.status(401).json({ error: "Please login to use Vexsa AI", requiresAuth: true });
      return;
    }

    const {
      mode,
      messages,
      language,
      phoneLocale,
      voiceLanguage,
      disableImageGen,
      visitorId,
      conversationId,
      conversationTitle,
      companionMemory,
    } = req.body as {
      mode?: ChatMode;
      messages?: IncomingMessage[];
      language?: string;
      phoneLocale?: string;
      voiceLanguage?: string;
      disableImageGen?: boolean;
      visitorId?: string;
      conversationId?: string;
      conversationTitle?: string;
      companionMemory?: CompanionMemoryPayload;
    };

    const userName = authUser.name;
    const userEmail = authUser.email;
    const userPhone = authUser.phone;
    const userRole = authUser.role;
    const authUid = isUuid(authUser.id) ? authUser.id : undefined;
    const userBearer = getRequestBearerToken(req);

    const uiLang = normalizeLanguage(language);

    if (!mode || !["chat", "study", "social"].includes(mode)) {
      res.status(400).json({ error: SERVER_MESSAGES[uiLang].invalidMode });
      return;
    }

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: SERVER_MESSAGES[uiLang].emptyChat });
      return;
    }

    const recentMessages = messages.slice(-60);
    const latestUserMsg = [...recentMessages].reverse().find((m) => m.role === "user");
    const latestUserText = typeof latestUserMsg?.text === "string" ? latestUserMsg.text.trim() : "";
    const latestUserHasAudio = Boolean(extractInlineAudioPart(latestUserMsg?.audio));
    const effectiveLang = detectLanguageFromText(latestUserText, uiLang);
    const latestUserImages = extractIncomingImagesList(latestUserMsg);

    const chatRequester = upsertAdminUser({
      visitorId,
      authUid,
      name: userName,
      email: userEmail,
      phone: userPhone,
      role: userRole,
      userBearer,
    });
    const currentMonthlyUsed = syncUserMonthlyBucket(chatRequester);
    const isMonthlyImageLimitReached = currentMonthlyUsed >= MAX_MONTHLY_IMAGES;
    if (
      latestUserImages.length > 0 &&
      (isMonthlyImageLimitReached ||
        currentMonthlyUsed + latestUserImages.length > MAX_MONTHLY_IMAGES)
    ) {
      res.status(429).json({
        error: MONTHLY_IMAGE_LIMIT_REACHED[effectiveLang],
        monthlyLimitReached: true,
        monthlyImageCount: currentMonthlyUsed,
        maxMonthlyImages: MAX_MONTHLY_IMAGES,
        retryable: false,
      });
      return;
    }

    const effectiveDisableImageGen = Boolean(disableImageGen) || isMonthlyImageLimitReached;

    const prevAssistantMsg = [...recentMessages].reverse().find((m) => m.role === "model");
    const userAnsweredSubjectQuestion =
      Boolean(latestUserText) &&
      wasAskingImageSubject(prevAssistantMsg?.text) &&
      !/^(no|cancel|stop|nevermind|لا|لأ|الغاء|إلغاء|non|annuler|no gracias|nein|não|nao|hayır)\b/i.test(
        latestUserText
      );

    const userWantsAnotherStyle =
      Boolean(latestUserText) &&
      hadGeneratedImageInHistory(recentMessages) &&
      isAnotherStyleOrVariationRequest(latestUserText);

    const userWantsVagueImage =
      !effectiveDisableImageGen &&
      latestUserImages.length === 0 &&
      Boolean(latestUserText) &&
      isVagueImageRequest(latestUserText);

    const userExplicitEditWithPhoto =
      !effectiveDisableImageGen &&
      latestUserImages.length > 0 &&
      isImageEditRequest(latestUserText);

    let referenceImagesForTool: IncomingImage[] = latestUserImages;
    if (
      referenceImagesForTool.length === 0 &&
      (isImageEditRequest(latestUserText) || userWantsAnotherStyle)
    ) {
      const recentWithImg = [...recentMessages]
        .reverse()
        .find((m) => m.role === "user" && extractIncomingImagesList(m).length > 0);
      referenceImagesForTool = extractIncomingImagesList(recentWithImg);
    }

    const forceImageInAnyMode =
      !effectiveDisableImageGen &&
      (userAnsweredSubjectQuestion ||
        userExplicitEditWithPhoto ||
        userWantsAnotherStyle ||
        (Boolean(latestUserText) &&
          isExplicitImageGenerationRequest(latestUserText) &&
          !isVagueImageRequest(latestUserText)));

    if (
      isMonthlyImageLimitReached &&
      (userAnsweredSubjectQuestion ||
        userWantsAnotherStyle ||
        isExplicitImageGenerationRequest(latestUserText) ||
        isImageEditRequest(latestUserText))
    ) {
      res.status(429).json({
        error: MONTHLY_IMAGE_LIMIT_REACHED[effectiveLang],
        monthlyLimitReached: true,
        monthlyImageCount: currentMonthlyUsed,
        maxMonthlyImages: MAX_MONTHLY_IMAGES,
        retryable: false,
      });
      return;
    }

    const VOICE_PROMPT_BY_LANG: Record<Language, string> = {
      ar: "The user sent you a voice message. Listen carefully to the exact language they spoke and reply immediately as Vexsa in that EXACT SAME language (Egyptian Arabic if they spoke Arabic; English, German, Turkish, French, or any other language if they spoke that language — never force Arabic).",
      en: "The user sent you a voice message. Listen carefully to what they said and reply immediately as Vexsa, their close warm funny best friend, in the exact same language they spoke—short, supportive, and mood-aware.",
      fr: "L'utilisateur t'a envoyé un message vocal. Écoute attentivement et réponds tout de suite comme Vexsa, sa meilleure amie chaleureuse et drôle, exactement dans sa langue.",
      es: "El usuario te envió un mensaje de voz. Escucha con atención y responde al instante como Vexsa, su mejor amiga cálida y divertida, en su mismo idioma.",
      de: "Der Nutzer hat dir eine Sprachnachricht geschickt. Hör genau zu und antworte sofort als Vexsa, seine enge, lustige und herzliche Freundin, in genau seiner Sprache.",
      pt: "O usuário te enviou uma mensagem de voz. Ouça com atenção e responda na hora como a Vexsa, sua melhor amiga divertida e carinhosa, no mesmo idioma.",
      it: "L'utente ti ha inviato un messaggio vocale. Ascolta bene e rispondi subito come Vexsa, la sua migliore amica simpatica e affettuosa, nella sua stessa lingua.",
      tr: "Kullanıcı sana bir sesli mesaj gönderdi. Dikkatlice dinle ve hemen sıcak, eğlenceli yakın arkadaşı Vexsa gibi tam olarak onun dilinde kısa ve samimi bir cevap ver.",
    };

    const MULTI_IMAGE_PROMPT_BY_LANG: Record<Language, string> = {
      ar: "بص على الصور دي وكلمني عنهم بالمصري.",
      en: "Look at these images and describe, compare, or recommend matching products in English.",
      fr: "Regarde ces images et commente-les en français.",
      es: "Mira estas imágenes y descríbelas o recomienda productos similares en español.",
      de: "Schau dir diese Bilder an und beschreibe sie oder empfiehl passende Produkte auf Deutsch.",
      pt: "Veja estas imagens e comente sobre elas em português.",
      it: "Guarda queste immagini e commentale in italiano.",
      tr: "Bu görsellere bak ve Türkçe olarak yorumla veya ürün öner.",
    };

    type HistoryPart =
      | { text: string }
      | { inlineData: { data: string; mimeType: string } };

    const rawSanitizedHistory = recentMessages
      .filter((m) => {
        if (!m || (m.role !== "user" && m.role !== "model")) return false;
        const hasText = typeof m.text === "string" && m.text.trim().length > 0;
        const hasImage = extractMessageImageParts(m).length > 0;
        const hasAudio = Boolean(extractInlineAudioPart(m.audio));
        return hasText || hasImage || hasAudio;
      })
      .map((m) => {
        const parts: HistoryPart[] = [];
        const imageParts = extractMessageImageParts(m);
        for (const imagePart of imageParts) {
          parts.push(imagePart);
        }
        const audioPart = extractInlineAudioPart(m.audio);
        if (audioPart) {
          parts.push(audioPart);
        }
        const trimmedText = typeof m.text === "string" ? m.text.trim() : "";
        if (trimmedText.length > 0) {
          parts.push({ text: trimmedText });
        } else if (audioPart && m.role === "user") {
          parts.push({
            text: VOICE_PROMPT_BY_LANG[effectiveLang],
          });
        } else if (imageParts.length > 0 && m.role === "user") {
          parts.push({
            text:
              imageParts.length > 1
                ? MULTI_IMAGE_PROMPT_BY_LANG[effectiveLang]
                : DEFAULT_IMAGE_PROMPT_BY_LANG_AND_MODE[uiLang][mode],
          });
        }
        return {
          role: m.role as "user" | "model",
          parts,
        };
      })
      .filter((m) => m.parts.length > 0);

    const sanitizedHistory: Array<{ role: "user" | "model"; parts: HistoryPart[] }> = [];
    for (const entry of rawSanitizedHistory) {
      if (sanitizedHistory.length === 0 && entry.role !== "user") {
        continue;
      }
      const prev = sanitizedHistory[sanitizedHistory.length - 1];
      if (prev && prev.role === entry.role) {
        prev.parts.push(...entry.parts);
      } else {
        sanitizedHistory.push({
          role: entry.role,
          parts: [...entry.parts],
        });
      }
    }

    if (sanitizedHistory.length === 0) {
      res.status(400).json({ error: SERVER_MESSAGES[uiLang].emptyPayload });
      return;
    }

    const textKeyCandidates = getTextKeyCandidates();
    if (textKeyCandidates.length === 0) {
      console.error("[chat] Gemini API error: GEMINI_API_KEY is missing from environment secrets.");
      res.status(500).json({
        error: CONNECTION_RETRY_USER_MESSAGE,
        retryable: true,
      });
      return;
    }
    const systemInstruction = buildSystemInstruction(
      mode,
      uiLang,
      effectiveLang,
      voiceLanguage,
      phoneLocale,
      companionMemory
    );

    if (mode === "social" && !userWantsVagueImage && !forceImageInAnyMode) {
      try {
        const { result: responseText } = await executeWithKeyAndModelFallback(
          textKeyCandidates,
          "chat:social",
          async (ai, model, abortSignal) => {
            const response = await ai.models.generateContent({
              model,
              contents: sanitizedHistory,
              config: {
                abortSignal,
                temperature: 0.9,
                systemInstruction,
                responseMimeType: "application/json",
                responseSchema: SOCIAL_RESPONSE_SCHEMA,
                ...(model === "gemini-3.5-flash-lite" || model === "gemini-3.1-flash-lite"
                  ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } }
                  : {}),
              },
            });
            return (response.text ?? "{}").trim();
          }
        );

        const rawJson = responseText;
        let parsed: { intro?: string; captions?: Array<{ vibe: string; text: string; hashtags: string[] }> };
        try {
          parsed = JSON.parse(rawJson);
        } catch {
          parsed = {
            intro: SOCIAL_FALLBACK_INTRO[effectiveLang],
            captions: [
              {
                vibe: SERVER_MESSAGES[effectiveLang].socialVibeFallback,
                text: rawJson,
                hashtags: ["#VexsaAI", "#Instagram", "#TikTok"],
              },
            ],
          };
        }

        const socialIntro = parsed.intro || SOCIAL_FALLBACK_INTRO[effectiveLang];
        const socialCaptions = Array.isArray(parsed.captions) ? parsed.captions.slice(0, 5) : [];
        if (latestUserImages.length > 0) {
          upsertAdminUser({
            visitorId,
            authUid,
            name: userName,
            email: userEmail,
            phone: userPhone,
            role: userRole,
            incrementImage: latestUserImages.length,
            userBearer,
          });
        }
        createChatLogEntry({
          text: latestUserText,
          reply: [
            socialIntro,
            ...socialCaptions.map((c, i) => `${i + 1}. (${c.vibe}) ${c.text}`),
          ]
            .join("\n")
            .slice(0, 2500),
          mode,
          conversationId,
          conversationTitle,
          hasImage: latestUserImages.length > 0,
          hasAudio: latestUserHasAudio,
          visitorId,
          authUid,
          userName,
          userEmail,
          userPhone,
          userRole,
          incrementMessage: true,
          userBearer,
        });

        res.json({
          type: "social",
          data: {
            intro: socialIntro,
            captions: socialCaptions,
          },
          monthlyImageCount: syncUserMonthlyBucket(chatRequester),
        });
      } catch (err) {
        const formatted = formatApiError(err, effectiveLang);
        res.status(formatted.status).json({
          error: formatted.message,
          retryable: formatted.retryable,
        });
      }
      return;
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
    res.write(": connected\n\n");

    if (userWantsVagueImage) {
      const askText = ASK_IMAGE_SUBJECT[effectiveLang];
      createChatLogEntry({
        text: latestUserText,
        reply: askText,
        mode,
        conversationId,
        conversationTitle,
        hasImage: false,
        hasAudio: latestUserHasAudio,
        visitorId,
        authUid,
        userName,
        userEmail,
        userPhone,
        userRole,
        incrementMessage: true,
        userBearer,
      });
      res.write(`data: ${JSON.stringify({ chunk: askText })}\n\n`);
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
      return;
    }

    let accumulatedReply = "";
    try {
      let imageToolArgs: {
        prompt?: string;
        aspect_ratio?: string;
        reply_message?: string;
      } | null = null;

      if (forceImageInAnyMode) {
        res.write(
          `data: ${JSON.stringify({
            status: "generating_image",
            imagePrompt: latestUserText,
          })}\n\n`
        );
        const lastImagePromptMatch = [...recentMessages]
          .reverse()
          .find((m) => m.role === "model" && m.text.includes("[Generated image:"))
          ?.text.match(/\[Generated image:\s*([^\]]+)\]/);
        const promptInput =
          userWantsAnotherStyle && lastImagePromptMatch?.[1]
            ? `${lastImagePromptMatch[1]}. Apply this style change requested by the user: ${latestUserText}`
            : latestUserText;
        const prepared = await prepareImagePrompt(
          promptInput,
          effectiveLang,
          referenceImagesForTool.length > 0
        );
        imageToolArgs = {
          prompt: prepared.prompt,
          aspect_ratio: "1:1",
          reply_message: prepared.replyMessage,
        };
      } else {
        const attachImageTool =
          !effectiveDisableImageGen &&
          mightNeedImageTool(latestUserText, latestUserImages.length > 0);
        await executeWithKeyAndModelFallback(
          textKeyCandidates,
          "chat:stream",
          async (ai, model, abortSignal) => {
            const baseInstruction = effectiveDisableImageGen
              ? `${systemInstruction}\n\nNOTE: The user cannot generate any more images right now (monthly limit of 50 images reached until the 1st of next month). Do NOT call generate_image.`
              : systemInstruction;
            const meaningfulReplyRule = `MEANINGFUL BEST-FRIEND REPLY RULES (CRITICAL — STOP SHORT/GENERIC REPLIES):
1. UNDERSTAND FIRST: Before answering, read the user's real goal. If their question is vague or broad, do NOT guess with a random one-liner — ask 1 smart, specific clarifying question (e.g., "عاوزة أعمل مشروع" -> "مشروع أكل ولا ملابس ولا أونلاين؟ عشان أقولك الصح").
2. FULL USEFUL ANSWERS: Whenever the question is clear, give a COMPLETE, genuinely useful answer (3 to 5 warm, natural sentences with concrete examples), like a smart best friend who really understands. Never cut yourself short into a useless 1-line reply.
3. FORBIDDEN GENERIC REPLIES: NEVER send "تمام", "فهمتك", "أكيد", "ماشي", "حاضر", "ok", "sure", or "got it" alone. Every reply MUST deliver real advice, clear information, an example, or a helpful question.
4. STRUCTURED STEPS FOR HOW-TO: If the user asks how to do something ("إزاي أعمل..." / "how do I..."), respond with clear numbered steps (1. 2. 3.) and explain each step clearly instead of giving a vague command.
5. USE CONVERSATION CONTEXT: Always check earlier messages in this conversation. If the user mentioned Amazon earlier and now asks "طب واللينك؟", immediately know she means the Amazon link and give it directly — never ask "لينك إيه؟".`;
            const streamInstruction = latestUserText
              ? `${baseInstruction}\n\n${meaningfulReplyRule}\n\nLATEST LANGUAGE & VEXSA LOCK (CRITICAL): Detect the language of the user's latest message ("${latestUserText.slice(0, 140).replace(/\s+/g, " ")}") and reply 100% in that EXACT SAME language — even if the app UI or earlier messages were in Arabic or another language. Egyptian Arabic -> Egyptian Arabic. English -> English. German -> German. Turkish -> Turkish. Any other language -> that exact language. Never force Arabic unless the user wrote in Arabic. Be Vexsa—smart, warm, thoughtful, funny, mood-aware (comfort first if sad, celebrate if happy), NEVER say "As an AI assistant" / "How can I help you" / "I am a language model", and if asked who you are say "I am Vexsa, yours." (or "أنا فيكسا، بتاعتك." in Arabic).`
              : `${baseInstruction}\n\n${meaningfulReplyRule}`;
            const contextHistory =
              sanitizedHistory.length > 24 ? sanitizedHistory.slice(-24) : sanitizedHistory;
            const stream = await ai.models.generateContentStream({
              model,
              contents: contextHistory,
              config: {
                abortSignal,
                temperature: 0.85,
                maxOutputTokens: 900,
                systemInstruction: streamInstruction,
                ...(attachImageTool
                  ? { tools: [{ functionDeclarations: [generateImageDeclaration] }] }
                  : {}),
                ...(model === "gemini-3.5-flash-lite" ||
                model === "gemini-3.1-flash-lite" ||
                model === "gemini-3.8-flash"
                  ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } }
                  : {}),
              },
            });

            for await (const chunk of stream) {
              const fnCalls = chunk.functionCalls;
              if (fnCalls && fnCalls.length > 0) {
                const imgCall = fnCalls.find((fc) => fc.name === "generate_image");
                if (imgCall && imgCall.args) {
                  imageToolArgs = imgCall.args as {
                    prompt?: string;
                    aspect_ratio?: string;
                    reply_message?: string;
                  };
                }
              }

              const text = chunk.text;
              if (text) {
                accumulatedReply += text;
                res.write(`data: ${JSON.stringify({ chunk: text })}\n\n`);
              }
            }
          },
          () => accumulatedReply.length > 0 || imageToolArgs !== null
        );
      }

      if (imageToolArgs?.prompt) {
        res.write(
          `data: ${JSON.stringify({
            status: "generating_image",
            imagePrompt: imageToolArgs.prompt,
          })}\n\n`
        );

        const finalPrompt = buildEnhancedImagePrompt(
          imageToolArgs.prompt,
          latestUserText || imageToolArgs.prompt,
          referenceImagesForTool.length > 0
        );

        try {
          let generated: { imageUrl: string; text?: string };
          try {
            generated = await generateImageWithGemini(
              finalPrompt,
              "1:1",
              referenceImagesForTool
            );
          } catch (firstImgErr) {
            if (isNonRetryableQuotaOrKeyError(firstImgErr)) {
              throw firstImgErr;
            }
            const rawFallback = buildEnhancedImagePrompt(
              latestUserText || imageToolArgs.prompt,
              latestUserText || imageToolArgs.prompt,
              referenceImagesForTool.length > 0
            );
            generated = await generateImageWithGemini(
              rawFallback,
              "1:1",
              referenceImagesForTool
            );
          }
          const updatedUser = recordImageCreated({
            visitorId,
            authUid,
            name: userName,
            email: userEmail,
            phone: userPhone,
            role: userRole,
            count: 1 + latestUserImages.length,
            userBearer,
          });
          const baseReply =
            accumulatedReply.length === 0
              ? imageToolArgs.reply_message?.trim() || DEFAULT_IMAGE_CAPTION[effectiveLang]
              : accumulatedReply;
          const replyWithFollowup = ensureImageFollowUpQuestion(
            baseReply,
            effectiveLang,
            latestUserText
          );
          const chunkToSend =
            accumulatedReply.length === 0
              ? replyWithFollowup
              : replyWithFollowup.slice(accumulatedReply.length);
          accumulatedReply = replyWithFollowup;

          createChatLogEntry({
            text: latestUserText,
            reply: `${accumulatedReply} [Generated Image]`.trim().slice(0, 2500),
            mode,
            conversationId,
            conversationTitle,
            hasImage: true,
            hasAudio: latestUserHasAudio,
            visitorId,
            authUid,
            userName,
            userEmail,
            userPhone,
            userRole,
            incrementMessage: true,
            userBearer,
          });

          res.write(
            `data: ${JSON.stringify({
              imageUrl: generated.imageUrl,
              imagePrompt: finalPrompt,
              chunk: chunkToSend,
              monthlyImageCount: syncUserMonthlyBucket(updatedUser ?? chatRequester),
            })}\n\n`
          );
        } catch (imgErr) {
          const formatted = formatApiError(imgErr, effectiveLang, true);
          if (!formatted.retryable) {
            res.write(
              `data: ${JSON.stringify({
                error: formatted.message,
                imageFailed: true,
                retryable: false,
                done: true,
              })}\n\n`
            );
            res.end();
            return;
          }
          res.write(
            `data: ${JSON.stringify({
              imagePendingRetry: true,
              imageRetryPrompt: latestUserText || imageToolArgs.prompt,
              imageRetryAspectRatio: "1:1",
              done: true,
            })}\n\n`
          );
          res.end();
          return;
        }
      } else if (accumulatedReply.trim()) {
        if (latestUserImages.length > 0) {
          upsertAdminUser({
            visitorId,
            authUid,
            name: userName,
            email: userEmail,
            phone: userPhone,
            role: userRole,
            incrementImage: latestUserImages.length,
            userBearer,
          });
        }
        createChatLogEntry({
          text: latestUserText,
          reply: accumulatedReply.trim().slice(0, 2500),
          mode,
          conversationId,
          conversationTitle,
          hasImage: latestUserImages.length > 0,
          hasAudio: latestUserHasAudio,
          visitorId,
          authUid,
          userName,
          userEmail,
          userPhone,
          userRole,
          incrementMessage: true,
          userBearer,
        });
      } else {
        console.error("[chat:stream] Gemini returned an empty response after retries.");
        res.write(
          `data: ${JSON.stringify({
            error: CONNECTION_RETRY_USER_MESSAGE,
            retryable: true,
            done: true,
          })}\n\n`
        );
        res.end();
        return;
      }

      res.write(
        `data: ${JSON.stringify({
          done: true,
          monthlyImageCount: syncUserMonthlyBucket(chatRequester),
        })}\n\n`
      );
      res.end();
    } catch (err) {
      const formatted = formatApiError(err, effectiveLang);
      if (accumulatedReply.trim()) {
        createChatLogEntry({
          text: latestUserText,
          reply: accumulatedReply.trim().slice(0, 2500),
          mode,
          conversationId,
          conversationTitle,
          hasImage: latestUserImages.length > 0,
          hasAudio: latestUserHasAudio,
          visitorId,
          authUid,
          userName,
          userEmail,
          userPhone,
          userRole,
          incrementMessage: true,
          userBearer,
        });
      }
      res.write(
        `data: ${JSON.stringify({
          error: formatted.message,
          retryable: formatted.retryable,
          done: true,
          monthlyImageCount: syncUserMonthlyBucket(chatRequester),
        })}\n\n`
      );
      res.end();
    }
  });


  app.get("/api/apk/latest", async (_req, res) => {
    const fallbackUrl =
      "https://github.com/rahmaelena00-coder/vexsa-ai-/releases/latest/download/vexsa-ai.apk?v=1.0.10";
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const ghRes = await fetch(
        "https://api.github.com/repos/rahmaelena00-coder/vexsa-ai-/releases/latest",
        {
          headers: {
            Accept: "application/vnd.github+json",
            "User-Agent": "vexsa-ai-server",
          },
          signal: controller.signal,
        }
      );
      clearTimeout(timer);
      if (ghRes.ok) {
        const data = (await ghRes.json()) as {
          tag_name?: string;
          published_at?: string;
          assets?: Array<{ name?: string; browser_download_url?: string }>;
        };
        const assets = Array.isArray(data.assets) ? data.assets : [];
        const versionedApk = assets.find(
          (a) =>
            typeof a?.name === "string" &&
            /^vexsa-ai-v.*\.apk$/i.test(a.name) &&
            typeof a?.browser_download_url === "string"
        );
        const defaultApk = assets.find(
          (a) =>
            typeof a?.name === "string" &&
            a.name.toLowerCase().endsWith(".apk") &&
            typeof a?.browser_download_url === "string"
        );
        const chosen = versionedApk ?? defaultApk;
        const version = (data.tag_name || "v1.0.10").trim();
        if (chosen?.browser_download_url) {
          const sep = chosen.browser_download_url.includes("?") ? "&" : "?";
          const url = `${chosen.browser_download_url}${sep}t=${encodeURIComponent(data.published_at || version)}`;
          res.json({
            url,
            version,
            publishedAt: data.published_at || null,
          });
          return;
        }
      }
    } catch {
      // Fall back to direct GitHub latest release URL
    }
    res.json({
      url: fallbackUrl,
      version: "v1.0.10",
      publishedAt: null,
    });
  });

  // Zero-quota warm-up called once when the page opens
  app.get("/api/tts/warmup", (_req, res) => {
    const candidates = getRotatedGeminiKeyCandidates("tts");
    const now = Date.now();
    let activeModel: string = GEMINI_TTS_MODELS[0];
    if (candidates.length > 0) {
      getGeminiTtsClient(candidates[0].apiKey);
      for (const modelName of GEMINI_TTS_MODELS) {
        const cooldownUntil =
          geminiTtsQuotaCooldownUntil.get(`${candidates[0].source}:${modelName}`) ?? 0;
        if (now >= cooldownUntil) {
          activeModel = modelName;
          break;
        }
      }
    }
    res.setHeader("Cache-Control", "no-store");
    res.json({
      ready: true,
      provider: "gemini",
      edgeTtsReady: true,
      edgeFallbackVoices: {
        ar: EDGE_TTS_ARABIC_FALLBACK_VOICE,
        en: EDGE_TTS_ENGLISH_FALLBACK_VOICE,
      },
      voice: GEMINI_TTS_DEFAULT_VOICE,
      voices: Array.from(GEMINI_TTS_VOICE_FALLBACK_ORDER),
      model: activeModel,
      streaming: false,
      keyCount: candidates.length,
      keySources: candidates.map((c) => c.source),
      hasSecondKey: candidates.length >= 2,
    });
  });

  // Legacy streaming endpoint (kept only for backward compatibility)
  app.post("/api/tts/stream", async (req, res) => {
    const rawText = typeof req.body?.text === "string" ? req.body.text : "";
    const langHint = req.body?.lang;
    const selectedVoice = normalizeTtsVoice(req.body?.voice);
    const requestedPitch = typeof req.body?.pitch === "number" ? req.body.pitch : 1.0;
    const requestedRate = typeof req.body?.rate === "number" ? req.body.rate : 0.85;
    const cleanText = sanitizeTtsText(rawText);

    if (!cleanText) {
      res.status(400).json({ error: "Missing text for speech synthesis." });
      return;
    }

    const targetLocale = normalizeSulafatLocale(langHint, cleanText);
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, no-transform");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("X-TTS-Cache", "disabled");

    let clientAborted = false;
    const serverAbortController = new AbortController();
    const overallDeadlineAt = Date.now() + GEMINI_TTS_OVERALL_BUDGET_MS;
    const overallTimer = setTimeout(() => {
      serverAbortController.abort("TTS overall deadline exceeded");
    }, GEMINI_TTS_OVERALL_BUDGET_MS);
    res.on("close", () => {
      if (!res.writableEnded) {
        clientAborted = true;
        serverAbortController.abort("Client closed connection");
      }
    });

    const clientTag = detectTtsClientTag(req);
    const candidates = getRotatedGeminiKeyCandidates("tts");
    let lastErrorMessage =
      candidates.length === 0
        ? "No GEMINI_API_KEY configured in server environment."
        : "Gemini voice streaming failed.";
    let lastStatus = 502;
    const invalidKeySources = new Set<string>();
    const unavailableKeyModels = new Set<string>();
    const attemptsLog: Array<{ voice: string; key: string; model: string; status: number | string }> = [];
    const triedVoices: string[] = [];
    let allKeyModelsUnavailable = false;

    const requestedVoiceList = [selectedVoice];
    console.info(
      `[tts:stream] Request client=${clientTag} host=${req.headers.host || "unknown"} lang=${targetLocale} voice=${selectedVoice} keyCount=${candidates.length}`
    );

    try {
    for (const voiceName of requestedVoiceList) {
      if (clientAborted || serverAbortController.signal.aborted || allKeyModelsUnavailable) break;
      if (overallDeadlineAt - Date.now() < 800) break;
      triedVoices.push(voiceName);
      const style = buildSulafatStylePrompt(targetLocale, requestedPitch, requestedRate, voiceName);
      let voiceSucceeded = false;

      for (const modelName of GEMINI_TTS_MODELS) {
        if (clientAborted || serverAbortController.signal.aborted || voiceSucceeded) break;

        for (const candidate of candidates) {
          if (clientAborted || serverAbortController.signal.aborted) break;
          if (invalidKeySources.has(candidate.source)) continue;
          const modelCooldownKey = `${candidate.source}:${modelName}`;
          const voiceCooldownKey = `${candidate.source}:${modelName}:${voiceName}`;
          if (unavailableKeyModels.has(modelCooldownKey)) continue;
          if (overallDeadlineAt - Date.now() < 800) break;

          const attemptNow = Date.now();
          const modelCooldownUntil = geminiTtsQuotaCooldownUntil.get(modelCooldownKey) ?? 0;
          const voiceCooldownUntil = geminiTtsQuotaCooldownUntil.get(voiceCooldownKey) ?? 0;
          if (attemptNow < modelCooldownUntil || attemptNow < voiceCooldownUntil) {
            const activeKey = attemptNow < modelCooldownUntil ? modelCooldownKey : voiceCooldownKey;
            if (attemptNow < modelCooldownUntil) {
              unavailableKeyModels.add(modelCooldownKey);
            }
            lastStatus = 429;
            lastErrorMessage =
              geminiTtsLastQuotaError.get(activeKey) ||
              `Gemini API quota exceeded (HTTP 429) on ${candidate.source} (${modelName}).`;
            attemptsLog.push({ voice: voiceName, key: candidate.source, model: modelName, status: "429-cooldown" });
            continue;
          }

          const client = getGeminiTtsClient(candidate.apiKey);
          try {
            console.info(
              `[tts:stream] Trying client=${clientTag} voice=${voiceName} key=${candidate.source} model=${modelName} lang=${targetLocale}`
            );
            const responseStream = await client.models.generateContentStream({
              model: modelName,
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      text: cleanText,
                      speechMetadata: {
                        style,
                      },
                    },
                  ],
                },
              ],
              config: {
                abortSignal: serverAbortController.signal,
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName },
                  },
                },
              },
            });

          const pcmChunks: Buffer[] = [];
          let startedStreaming = false;

          for await (const chunk of responseStream) {
            if (clientAborted) break;
            const parts = chunk.candidates?.[0]?.content?.parts ?? [];
            for (const part of parts) {
              const data = part?.inlineData?.data;
              if (!data) continue;
              const rawBuf = Buffer.from(data, "base64");
              if (rawBuf.length === 0) continue;
              const pcmBuf = !startedStreaming ? stripWavHeader(rawBuf) : rawBuf;
              if (pcmBuf.length === 0) continue;

                if (!startedStreaming) {
                  startedStreaming = true;
                  voiceSucceeded = true;
                  res.setHeader("Content-Type", "application/octet-stream");
                  res.setHeader("Cache-Control", "no-cache, no-store, no-transform");
                  res.setHeader("Connection", "keep-alive");
                  res.setHeader("X-Accel-Buffering", "no");
                  res.setHeader("X-TTS-Provider", "gemini");
                  res.setHeader("X-TTS-Model", modelName);
                  res.setHeader("X-TTS-Voice", voiceName);
                  res.setHeader("X-TTS-Lang", targetLocale);
                  res.setHeader("X-TTS-Key-Source", candidate.source);
                  res.setHeader("X-TTS-Key-Count", String(candidates.length));
                  res.setHeader("X-TTS-Format", "pcm_s16le");
                  res.setHeader("X-TTS-Sample-Rate", String(GEMINI_TTS_SAMPLE_RATE));
                  res.flushHeaders?.();
                }
                pcmChunks.push(pcmBuf);
                res.write(pcmBuf);
              }
            }

            if (startedStreaming) {
              console.info(
                `[tts:stream] Success client=${clientTag} voice=${voiceName} key=${candidate.source} model=${modelName} lang=${targetLocale} status=200`
              );
              if (!res.writableEnded) {
                res.end();
              }
              return;
            }

            attemptsLog.push({ voice: voiceName, key: candidate.source, model: modelName, status: "empty-audio" });
            lastErrorMessage = `Gemini TTS stream returned empty audio for voice ${voiceName}.`;
          } catch (err) {
            if (res.headersSent) {
              if (!res.writableEnded) res.end();
              return;
            }
            const detail = extractRealGeminiError(err);
            const errCode = extractErrorCode(err, detail);
            lastErrorMessage = detail || lastErrorMessage;
            const lower = detail.toLowerCase();
            if (lower.includes("429") || lower.includes("resource_exhausted") || lower.includes("quota")) {
              lastStatus = 429;
              attemptsLog.push({ voice: voiceName, key: candidate.source, model: modelName, status: 429 });
              unavailableKeyModels.add(modelCooldownKey);
              geminiTtsQuotaCooldownUntil.set(modelCooldownKey, Date.now() + GEMINI_TTS_QUOTA_COOLDOWN_MS);
              geminiTtsLastQuotaError.set(modelCooldownKey, detail);
              markGeminiKeyRateLimited("tts", candidate.source, candidates);
              console.info(
                `[tts:stream] 429 QUOTA client=${clientTag} voice=${voiceName} key=${candidate.source} model=${modelName} code=${errCode}`
              );
              continue;
            }
            if (
              lower.includes("401") ||
              lower.includes("403") ||
              lower.includes("api_key_invalid") ||
              lower.includes("permission_denied")
            ) {
              lastStatus = 403;
              attemptsLog.push({ voice: voiceName, key: candidate.source, model: modelName, status: 403 });
              invalidKeySources.add(candidate.source);
              continue;
            }
            if (lower.includes("404") || lower.includes("not_found")) {
              lastStatus = 404;
              attemptsLog.push({ voice: voiceName, key: candidate.source, model: modelName, status: 404 });
              unavailableKeyModels.add(modelCooldownKey);
              geminiTtsQuotaCooldownUntil.set(modelCooldownKey, Date.now() + GEMINI_TTS_QUOTA_COOLDOWN_MS);
              continue;
            }
            if (
              lower.includes("504") ||
              lower.includes("deadline") ||
              lower.includes("timeout") ||
              lower.includes("timed out") ||
              lower.includes("abort")
            ) {
              lastStatus = 504;
              attemptsLog.push({ voice: voiceName, key: candidate.source, model: modelName, status: 504 });
              geminiTtsQuotaCooldownUntil.set(voiceCooldownKey, Date.now() + GEMINI_TTS_TIMEOUT_COOLDOWN_MS);
              geminiTtsLastQuotaError.set(voiceCooldownKey, detail);
              continue;
            }
            lastStatus = 502;
            attemptsLog.push({ voice: voiceName, key: candidate.source, model: modelName, status: errCode });
            console.info(
              `[tts:stream] Attempt failed client=${clientTag} voice=${voiceName} key=${candidate.source} model=${modelName} code=${errCode}:`,
              detail
            );
          }
        }
      }
      if (!voiceSucceeded) {
        const hasUsableKeyModel = candidates.some(
          (c) =>
            !invalidKeySources.has(c.source) &&
            GEMINI_TTS_MODELS.some((m) => !unavailableKeyModels.has(`${c.source}:${m}`))
        );
        if (!hasUsableKeyModel) {
          allKeyModelsUnavailable = true;
          console.info(
            `[tts:stream] All Gemini key/model slots unavailable (status=${lastStatus}) for lang=${targetLocale}; skipping duplicate voice retries.`
          );
        } else {
          console.info(`[tts:stream] Voice ${voiceName} failed for lang=${targetLocale}, trying next voice...`);
        }
      }
    }
    } finally {
      clearTimeout(overallTimer);
    }

    if (clientAborted) return;

    const edgeFallbackVoice = pickEdgeFallbackVoice(targetLocale);
    const safeError = sanitizeServerErrorText(lastErrorMessage, "Gemini voice streaming failed.");
    console.info("[tts:stream] Gemini voices exhausted:", {
      client: clientTag,
      lang: targetLocale,
      triedVoices,
      status: lastStatus,
      keyCount: candidates.length,
      quotaExhausted: allKeyModelsUnavailable && lastStatus === 429,
      nextFallback: edgeFallbackVoice ? `edge-tts:${edgeFallbackVoice}` : "google-tts",
    });
    if (!res.headersSent) {
      const retryAfterSec = lastStatus === 429 ? 10 : 3;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(lastStatus).json({
        error: safeError,
        voice: selectedVoice,
        triedVoices,
        quotaExhausted: allKeyModelsUnavailable && lastStatus === 429,
        fallback: edgeFallbackVoice ? "edge-tts" : "google-tts",
        edgeFallbackVoice,
        retryAfterSec,
        keyCount: candidates.length,
        triedKeys: attemptsLog,
      });
    }
  });

  app.post("/api/tts", async (req, res) => {
    const rawText = typeof req.body?.text === "string" ? req.body.text : "";
    const langHint = req.body?.lang;
    const selectedVoice = normalizeTtsVoice(req.body?.voice);
    const requestedPitch = typeof req.body?.pitch === "number" ? req.body.pitch : 1.0;
    const requestedRate = typeof req.body?.rate === "number" ? req.body.rate : 0.85;
    const cleanText = sanitizeTtsText(rawText);

    if (!cleanText) {
      res.status(400).json({ error: "Missing text for speech synthesis." });
      return;
    }

    const targetLocale = normalizeSulafatLocale(langHint, cleanText);
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("X-TTS-Cache", "disabled");

    const clientTag = detectTtsClientTag(req);

    let clientAborted = false;
    const serverAbortController = new AbortController();
    const overallDeadlineAt = Date.now() + GEMINI_TTS_OVERALL_BUDGET_MS;
    const overallTimer = setTimeout(() => {
      serverAbortController.abort("TTS overall deadline exceeded");
    }, GEMINI_TTS_OVERALL_BUDGET_MS);
    res.on("close", () => {
      if (!res.writableEnded) {
        clientAborted = true;
        serverAbortController.abort("Client closed connection");
      }
    });

    const candidates = getRotatedGeminiKeyCandidates("tts");
    let lastErrorMessage =
      candidates.length === 0
        ? "No GEMINI_API_KEY configured in server environment."
        : "Gemini voice synthesis failed.";
    let lastStatus = 502;
    const invalidKeySources = new Set<string>();
    const unavailableKeyModels = new Set<string>();
    const attemptsLog: Array<{ voice: string; key: string; model: string; status: number | string }> = [];
    const triedVoices: string[] = [];
    let allKeyModelsUnavailable = false;

    const requestedVoiceList = [selectedVoice];
    console.info(
      `[tts] Request client=${clientTag} host=${req.headers.host || "unknown"} lang=${targetLocale} voice=${selectedVoice} keyCount=${candidates.length}`
    );
    try {
    for (const voiceName of requestedVoiceList) {
      if (clientAborted || serverAbortController.signal.aborted || allKeyModelsUnavailable) break;
      if (overallDeadlineAt - Date.now() < 800) break;
      triedVoices.push(voiceName);
      const style = buildSulafatStylePrompt(targetLocale, requestedPitch, requestedRate, voiceName);
      let voiceSucceeded = false;

      for (const modelName of GEMINI_TTS_MODELS) {
        if (clientAborted || serverAbortController.signal.aborted || voiceSucceeded) break;

        for (const candidate of candidates) {
          if (clientAborted || serverAbortController.signal.aborted) break;
          if (invalidKeySources.has(candidate.source)) continue;
          const modelCooldownKey = `${candidate.source}:${modelName}`;
          const voiceCooldownKey = `${candidate.source}:${modelName}:${voiceName}`;
          if (unavailableKeyModels.has(modelCooldownKey)) continue;
          if (overallDeadlineAt - Date.now() < 800) break;

          const attemptNow = Date.now();
          const modelCooldownUntil = geminiTtsQuotaCooldownUntil.get(modelCooldownKey) ?? 0;
          const voiceCooldownUntil = geminiTtsQuotaCooldownUntil.get(voiceCooldownKey) ?? 0;
          if (attemptNow < modelCooldownUntil || attemptNow < voiceCooldownUntil) {
            const activeKey = attemptNow < modelCooldownUntil ? modelCooldownKey : voiceCooldownKey;
            if (attemptNow < modelCooldownUntil) {
              unavailableKeyModels.add(modelCooldownKey);
            }
            lastStatus = 429;
            lastErrorMessage =
              geminiTtsLastQuotaError.get(activeKey) ||
              `Gemini API quota exceeded (HTTP 429) on ${candidate.source} (${modelName}).`;
            attemptsLog.push({ voice: voiceName, key: candidate.source, model: modelName, status: "429-cooldown" });
            continue;
          }

          const client = getGeminiTtsClient(candidate.apiKey);
          if (clientAborted || serverAbortController.signal.aborted) break;
          try {
            console.info(
              `[tts] Trying client=${clientTag} voice=${voiceName} key=${candidate.source} model=${modelName} lang=${targetLocale}`
            );
            const response = await client.models.generateContent({
              model: modelName,
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      text: cleanText,
                      speechMetadata: {
                        style,
                      },
                    },
                  ],
                },
              ],
              config: {
                abortSignal: serverAbortController.signal,
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName },
                  },
                },
              },
            });

            const parts = response.candidates?.[0]?.content?.parts ?? [];
            const audioPart = parts.find((p) => Boolean(p?.inlineData?.data));
            const base64Audio = audioPart?.inlineData?.data;
            const mimeType = audioPart?.inlineData?.mimeType || "audio/wav";

            if (base64Audio) {
              const audioBuffer = Buffer.from(base64Audio, "base64");
              if (audioBuffer.length > 0) {
                voiceSucceeded = true;
                console.info(
                  `[tts] Success client=${clientTag} voice=${voiceName} key=${candidate.source} model=${modelName} lang=${targetLocale} status=200 bytes=${audioBuffer.length}`
                );
                if (!res.headersSent && !clientAborted) {
                  res.setHeader("Content-Type", mimeType);
                  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
                  res.setHeader("Pragma", "no-cache");
                  res.setHeader("X-TTS-Cache", "disabled");
                  res.setHeader("X-TTS-Provider", "gemini");
                  res.setHeader("X-TTS-Model", modelName);
                  res.setHeader("X-TTS-Voice", voiceName);
                  res.setHeader("X-TTS-Lang", targetLocale);
                  res.setHeader("X-TTS-Key-Source", candidate.source);
                  res.setHeader("X-TTS-Key-Count", String(candidates.length));
                  res.send(audioBuffer);
                }
                return;
              }
            }
            attemptsLog.push({ voice: voiceName, key: candidate.source, model: modelName, status: "empty-audio" });
            lastErrorMessage = `Gemini TTS returned an empty audio response for voice ${voiceName}.`;
          } catch (err) {
            const detail = extractRealGeminiError(err);
            const errCode = extractErrorCode(err, detail);
            lastErrorMessage = detail || lastErrorMessage;
            const lower = detail.toLowerCase();
            if (lower.includes("429") || lower.includes("resource_exhausted") || lower.includes("quota")) {
              lastStatus = 429;
              attemptsLog.push({ voice: voiceName, key: candidate.source, model: modelName, status: 429 });
              unavailableKeyModels.add(modelCooldownKey);
              geminiTtsQuotaCooldownUntil.set(modelCooldownKey, Date.now() + GEMINI_TTS_QUOTA_COOLDOWN_MS);
              geminiTtsLastQuotaError.set(modelCooldownKey, detail);
              markGeminiKeyRateLimited("tts", candidate.source, candidates);
              console.info(
                `[tts] 429 QUOTA client=${clientTag} voice=${voiceName} key=${candidate.source} model=${modelName} code=${errCode}`
              );
              continue;
            }
            if (
              lower.includes("401") ||
              lower.includes("403") ||
              lower.includes("api_key_invalid") ||
              lower.includes("permission_denied")
            ) {
              lastStatus = 403;
              attemptsLog.push({ voice: voiceName, key: candidate.source, model: modelName, status: 403 });
              invalidKeySources.add(candidate.source);
              continue;
            }
            if (lower.includes("404") || lower.includes("not_found")) {
              lastStatus = 404;
              attemptsLog.push({ voice: voiceName, key: candidate.source, model: modelName, status: 404 });
              unavailableKeyModels.add(modelCooldownKey);
              geminiTtsQuotaCooldownUntil.set(modelCooldownKey, Date.now() + GEMINI_TTS_QUOTA_COOLDOWN_MS);
              continue;
            }
            if (
              lower.includes("504") ||
              lower.includes("deadline") ||
              lower.includes("timeout") ||
              lower.includes("timed out") ||
              lower.includes("abort")
            ) {
              lastStatus = 504;
              attemptsLog.push({ voice: voiceName, key: candidate.source, model: modelName, status: 504 });
              geminiTtsQuotaCooldownUntil.set(voiceCooldownKey, Date.now() + GEMINI_TTS_TIMEOUT_COOLDOWN_MS);
              geminiTtsLastQuotaError.set(voiceCooldownKey, detail);
              continue;
            }
            lastStatus = 502;
            attemptsLog.push({ voice: voiceName, key: candidate.source, model: modelName, status: errCode });
            console.info(
              `[tts] Attempt failed client=${clientTag} voice=${voiceName} key=${candidate.source} model=${modelName} code=${errCode}:`,
              detail
            );
          }
        }
      }
      if (!voiceSucceeded) {
        const hasUsableKeyModel = candidates.some(
          (c) =>
            !invalidKeySources.has(c.source) &&
            GEMINI_TTS_MODELS.some((m) => !unavailableKeyModels.has(`${c.source}:${m}`))
        );
        if (!hasUsableKeyModel) {
          allKeyModelsUnavailable = true;
          console.info(
            `[tts] All Gemini key/model slots unavailable (status=${lastStatus}) for lang=${targetLocale}; proceeding to fallback.`
          );
        } else {
          console.info(`[tts] Voice ${voiceName} failed for lang=${targetLocale}, trying next voice...`);
        }
      }
    }
    } finally {
      clearTimeout(overallTimer);
    }

    if (clientAborted) return;

    // Fallback order after Gemini voice Puck fails:
    // 1. Microsoft Edge TTS: ar-SA-ZariyahNeural (Arabic) / en-US-AriaNeural (English)
    // 2. Google/Android TTS (very last fallback)
    const edgeFallbackVoice = pickEdgeFallbackVoice(targetLocale);
    if (edgeFallbackVoice) {
      console.info(
        `[tts] Gemini voices exhausted for lang=${targetLocale}; trying Microsoft Edge TTS voice=${edgeFallbackVoice}...`
      );
      const edgeResult = await synthesizeWithEdgeTts(cleanText, edgeFallbackVoice, clientTag);
      if (edgeResult.ok) {
        if (!res.headersSent && !clientAborted) {
          res.setHeader("Content-Type", edgeResult.mimeType);
          res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
          res.setHeader("Pragma", "no-cache");
          res.setHeader("X-TTS-Cache", "disabled");
          res.setHeader("X-TTS-Provider", "edge-tts");
          res.setHeader("X-TTS-Model", "edge-tts");
          res.setHeader("X-TTS-Voice", edgeFallbackVoice);
          res.setHeader("X-TTS-Lang", targetLocale);
          res.setHeader("X-TTS-Fallback-From", "gemini");
          res.send(edgeResult.buffer);
        }
        return;
      }
      console.info(
        `[tts] Microsoft Edge TTS fallback unavailable client=${clientTag} voice=${edgeFallbackVoice} lang=${targetLocale} status=${edgeResult.status}: ${edgeResult.error}`
      );
    }

    // Fallback to Google/Android TTS only after Gemini voices and Edge TTS fail
    const safeError = sanitizeServerErrorText(lastErrorMessage, "Gemini voice synthesis failed.");
    console.info("[tts] ALL FALLBACKS EXHAUSTED (falling back to Google/Android TTS):", {
      client: clientTag,
      lang: targetLocale,
      triedVoices,
      edgeFallbackTried: edgeFallbackVoice,
      quotaExhausted: allKeyModelsUnavailable && lastStatus === 429,
      status: lastStatus,
      keyCount: candidates.length,
    });
    if (!res.headersSent) {
      const retryAfterSec = lastStatus === 429 ? 10 : 3;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(lastStatus).json({
        error: safeError,
        voice: selectedVoice,
        triedVoices,
        edgeFallbackTried: edgeFallbackVoice,
        quotaExhausted: allKeyModelsUnavailable && lastStatus === 429,
        fallback: "google-tts",
        retryAfterSec,
        keyCount: candidates.length,
        triedKeys: attemptsLog,
      });
    }
  });

  app.all("/api/404", (_req, res) => {
    res
      .status(404)
      .setHeader("Cache-Control", "no-store")
      .type("html")
      .send(
        '<!doctype html><html lang="en"><head><meta charset="UTF-8" /><meta name="robots" content="noindex, nofollow" /><title>404 - Page Not Found</title></head><body><h1>404</h1><p>This page has been removed.</p><p><a href="/">Go to Vexsa AI</a></p></body></html>'
      );
  });

  app.all("/api/*", (_req, res) => {
    res
      .status(404)
      .setHeader("Content-Type", "application/json; charset=utf-8")
      .setHeader("Cache-Control", "no-store")
      .json({ error: "API endpoint not found." });
  });

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      const status =
        typeof (err as { status?: unknown })?.status === "number"
          ? ((err as { status: number }).status)
          : 500;
      const rawMessage =
        err instanceof Error && err.message ? err.message : "Internal server error";
      const message = sanitizeServerErrorText(rawMessage, "Internal server error");
      if (!res.headersSent) {
        res
          .status(status)
          .setHeader("Content-Type", "application/json; charset=utf-8")
          .json({ error: message });
      }
    }
  );

  return app;
}

export const app = createApiApp();
export default app;
