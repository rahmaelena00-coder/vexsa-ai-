import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Images,
  Loader2,
  LogOut,
  Menu,
  RotateCcw,
  SquarePen,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { BLOG_POSTS } from "./data/blogPosts";
import {
  ChatMode,
  Conversation,
  Language,
  Message,
  MessageAudio,
  MessageImage,
  SocialPayload,
  UserProfile,
} from "./types";
import {
  detectInitialLanguage,
  detectPhoneLanguage,
  getDetectedPhoneLocaleTag,
  LANGUAGE_MANUAL_KEY,
  LANGUAGE_STORAGE_KEY,
  UI_TRANSLATIONS,
  UiStrings,
} from "./i18n";
import { SocialCaptionsView } from "./components/SocialCaptionsView";
import { GeneratedImageCard } from "./components/GeneratedImageCard";
import { VoiceMessagePlayer } from "./components/VoiceMessagePlayer";
import { Sidebar } from "./components/Sidebar";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { LoginView } from "./components/LoginView";
import { SplashCoverView } from "./components/SplashCoverView";
import { ChatComposer } from "./components/ChatComposer";
import { MarkdownRenderer } from "./components/MarkdownRenderer";
import { ShopWithMyCodes } from "./components/ShopWithMyCodes";
import { VEXSA_AVATAR_SRC, VexsaRobotFace } from "./components/VexsaRobotFace";
import { VoiceOrbModal } from "./components/VoiceOrbModal";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { ApkDownloadView } from "./components/ApkDownloadView";
import { ThemeToggleButton } from "./components/ThemeToggleButton";
import { AdSenseBanner } from "./components/AdSenseBanner";
import { useTheme } from "./hooks/useTheme";
import { useVisualViewport } from "./hooks/useVisualViewport";
import { mapSupabaseUser, supabase } from "./lib/supabase";
import { resolveUserRole } from "./lib/adminConfig";
import {
  ensureFirestoreCollectionsAndUser,
  FirestoreMessageRecord,
  getVisitorSessionId,
  initializeFirebaseApp,
  saveMessageToFirestore,
  setFirebaseClientConfig,
  subscribeUserMessagesSnapshot,
} from "./lib/firebase";
import { loadVexsaMemory, recordVexsaMemoryTurn } from "./lib/vexsaMemory";
import { getBestAudioMimeType } from "./lib/recordingsStore";
import {
  BrowserSpeechRecognition,
  detectUserMessageSpeechLocale,
  getSpeechRecognitionConstructor,
  getVoiceLanguagePromptLabel,
  installGlobalAudioUnlock,
  loadSpeechLanguagePreference,
  loadVoicePreference,
  resolveSpeechRecognitionLocale,
  ROBOT_VOICE_PITCH,
  ROBOT_VOICE_RATE,
  saveSpeechLanguagePreference,
  saveVoicePreference,
  speak,
  SpeechLanguagePref,
  stopSpeaking,
  unlockSpeechSynthesis,
  VoiceOrbMood,
  warmupSulafatVoice,
} from "./lib/voiceCall";
import {
  AlwaysOnWakeController,
  EGYPTIAN_ALWAYS_ON_CONFIRMED,
  loadAlwaysOnPreference,
  pickWarmEgyptianWakeReply,
  saveAlwaysOnPreference,
} from "./lib/wakeWord";

function extractApiErrorMessage(err: unknown): string {
  let current = (
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : JSON.stringify(err)
  )?.trim();

  if (!current) return "Request failed.";

  let meta = "";
  for (let depth = 0; depth < 3; depth++) {
    const jsonStart = current.indexOf("{");
    if (jsonStart < 0) break;
    try {
      const parsed = JSON.parse(current.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
        message?: string;
      };
      const nextMeta = [parsed?.error?.status, parsed?.error?.code]
        .filter((v) => v !== undefined && v !== null && String(v).trim() !== "")
        .join(" / ");
      if (nextMeta && !meta) {
        meta = nextMeta;
      }
      const apiMsg = parsed?.error?.message || parsed?.message;
      if (typeof apiMsg === "string" && apiMsg.trim() && apiMsg.trim() !== current) {
        current = apiMsg.trim();
        continue;
      }
      break;
    } catch {
      break;
    }
  }

  return meta && !current.includes(meta) ? `${current} (${meta})` : current;
}

function isNonRetryableApiError(err: unknown): boolean {
  const msg = extractApiErrorMessage(err).toLowerCase();
  return (
    msg.includes("400") ||
    msg.includes("401") ||
    msg.includes("403") ||
    msg.includes("404") ||
    msg.includes("429") ||
    msg.includes("permission_denied") ||
    msg.includes("invalid_argument") ||
    msg.includes("not_found") ||
    msg.includes("unauthenticated") ||
    msg.includes("quota") ||
    msg.includes("resource_exhausted") ||
    msg.includes("خلصت محاولاتي النهاردة")
  );
}

const AboutUsView = lazy(() =>
  import("./components/AboutUsView").then((m) => ({ default: m.AboutUsView }))
);
const PrivacyPolicyView = lazy(() =>
  import("./components/PrivacyPolicyView").then((m) => ({
    default: m.PrivacyPolicyView,
  }))
);
const DisclaimerView = lazy(() =>
  import("./components/DisclaimerView").then((m) => ({
    default: m.DisclaimerView,
  }))
);
const ContactUsView = lazy(() =>
  import("./components/ContactUsView").then((m) => ({
    default: m.ContactUsView,
  }))
);
const BlogView = lazy(() =>
  import("./components/BlogView").then((m) => ({ default: m.BlogView }))
);
const TermsView = lazy(() =>
  import("./components/TermsView").then((m) => ({ default: m.TermsView }))
);
const TermsOfUseView = lazy(() =>
  import("./components/TermsOfUseView").then((m) => ({
    default: m.TermsOfUseView,
  }))
);
const AdminView = lazy(() =>
  import("./components/AdminView").then((m) => ({ default: m.AdminView }))
);
const HayaAdminView = lazy(() =>
  import("./components/HayaAdminView").then((m) => ({ default: m.HayaAdminView }))
);

export const firebaseConfig = {
  apiKey: "AIzaSyDJflB_zYo16vBP-g_ae1A7_ZRkxL6UfgM",
  authDomain: "vexsaai.firebaseapp.com",
  projectId: "vexsaai",
  storageBucket: "vexsaai.firebasestorage.app",
  messagingSenderId: "1095102529805",
  appId: "1:1095102529805:web:9ae453db99a87af3d27044",
  measurementId: "G-H19E2KB628",
};
setFirebaseClientConfig(firebaseConfig);

const USER_STORAGE_KEY = "wameed_user_v1";
const AUTH_TOKEN_STORAGE_KEY = "wameed_auth_token_v1";
const IMAGE_COUNT_STORAGE_KEY = "wameed_image_count";
const IMAGE_MONTH_STORAGE_KEY = "wameed_image_month";
const VISITOR_ID_STORAGE_KEY = "wameed_visitor_id";
const VOICE_REPLY_STORAGE_KEY = "vexsa_voice_reply_enabled_v4";
const LEGACY_VOICE_REPLY_STORAGE_KEY = "vexsa_voice_reply_enabled_v1";
const LEGACY_VOICE_REPLY_STORAGE_KEY_V2 = "vexsa_voice_reply_enabled_v2";
const LEGACY_VOICE_REPLY_STORAGE_KEY_V3 = "vexsa_voice_reply_enabled_v3";
const MAX_MONTHLY_IMAGES = 50;
const MAX_ATTACHED_IMAGES = MAX_MONTHLY_IMAGES;
const MAX_IMAGE_DIMENSION = 800;
const MAX_RAW_DATAURL_LENGTH = 150_000;

const VOICE_GREETING_BY_LANG: Record<Language, string> = {
  ar: "أهلاً بيكي في فيكسا، أنا مساعدتك",
  en: "Hey! Voice reply is on and I'm listening. Talk to me!",
  fr: "Coucou ! La réponse vocale est activée, je t'écoute !",
  es: "¡Hola! La respuesta de voz está activada, ¡te escucho!",
  de: "Hey! Die Sprachantwort ist an und ich höre dir zu!",
  pt: "Oi! A resposta por voz está ativada e eu estou te ouvindo!",
  it: "Ciao! La risposta vocale è attiva e ti ascolto!",
  tr: "Selam! Sesli yanıt açık ve seni dinliyorum!",
};

function loadVoiceReplyEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    localStorage.removeItem(LEGACY_VOICE_REPLY_STORAGE_KEY);
    localStorage.removeItem(LEGACY_VOICE_REPLY_STORAGE_KEY_V2);
    localStorage.removeItem(LEGACY_VOICE_REPLY_STORAGE_KEY_V3);
    const saved = localStorage.getItem(VOICE_REPLY_STORAGE_KEY);
    if (saved === "false") return false;
    return true;
  } catch {
    return true;
  }
}

let inMemoryImageCount = 0;
let inMemoryImageMonth = "";

function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

const MAX_CHAT_RETRIES = 0;
const CHAT_RETRY_DELAY_MS = 1000;

function sleepWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const onAbort = () => {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      reject(new DOMException("Aborted", "AbortError"));
    };
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function createId(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeChatMode(raw?: string): ChatMode {
  if (raw === "study" || raw === "social" || raw === "chat") return raw;
  return "chat";
}

function mergeFirestoreMessagesIntoConversations(
  firestoreMessages: FirestoreMessageRecord[],
  prevConversations: Conversation[]
): Conversation[] {
  const prevConvMap = new Map<string, Conversation>();
  const prevMsgById = new Map<string, Message>();
  const prevMsgByFallbackKey = new Map<string, Message>();

  for (const conv of prevConversations) {
    prevConvMap.set(conv.id, conv);
    for (const m of conv.messages) {
      prevMsgById.set(m.id, m);
      prevMsgByFallbackKey.set(`${conv.id}:${m.role}:${m.text.trim()}`, m);
    }
  }

  const grouped = new Map<
    string,
    { mode: ChatMode; messages: Message[]; updatedAt: number; firestoreIds: Set<string> }
  >();

  for (const fm of firestoreMessages) {
    const mode = normalizeChatMode(fm.mode);
    const convId = fm.conversationId?.trim() || `firestore_${mode}`;
    const existingGroup = grouped.get(convId) ?? {
      mode,
      messages: [],
      updatedAt: 0,
      firestoreIds: new Set<string>(),
    };

    const localId = fm.clientMessageId?.trim() || fm.id;
    const matchedLocal =
      prevMsgById.get(localId) ??
      prevMsgById.get(fm.id) ??
      prevMsgByFallbackKey.get(`${convId}:${fm.role}:${fm.text.trim()}`);

    const msgTs = fm.time || fm.timestamp || Date.now();
    const mappedMsg: Message = {
      ...(matchedLocal ?? {}),
      id: matchedLocal?.id || localId,
      role: fm.role,
      text: fm.text || matchedLocal?.text || "",
      createdAt: matchedLocal?.createdAt || msgTs,
      isRetrying: false,
      isGeneratingImage: false,
    };

    if (!existingGroup.messages.some((m) => m.id === mappedMsg.id)) {
      existingGroup.messages.push(mappedMsg);
    }
    existingGroup.firestoreIds.add(mappedMsg.id);
    if (fm.clientMessageId) existingGroup.firestoreIds.add(fm.clientMessageId);
    existingGroup.firestoreIds.add(fm.id);
    existingGroup.updatedAt = Math.max(existingGroup.updatedAt, msgTs);
    grouped.set(convId, existingGroup);
  }

  const nextConversations: Conversation[] = [];

  for (const [convId, group] of grouped.entries()) {
    const prevConv = prevConvMap.get(convId);
    const unsyncedLocal = (prevConv?.messages ?? []).filter((m) => {
      if (group.firestoreIds.has(m.id)) return false;
      const alreadyMatchedByText = group.messages.some(
        (gm) =>
          gm.role === m.role &&
          gm.text.trim() === m.text.trim() &&
          Math.abs(gm.createdAt - m.createdAt) < 120_000
      );
      if (alreadyMatchedByText) return false;
      return Boolean(
        m.isGeneratingImage ||
          m.text === "" ||
          Date.now() - m.createdAt < 120_000
      );
    });

    const combinedMessages = [...group.messages, ...unsyncedLocal].sort(
      (a, b) => a.createdAt - b.createdAt
    );
    const firstUserMsg = combinedMessages.find((m) => m.role === "user" && m.text.trim());
    const fallbackTitle =
      prevConv?.title ||
      (firstUserMsg
        ? firstUserMsg.text.trim().length > 36
          ? `${firstUserMsg.text.trim().slice(0, 36)}...`
          : firstUserMsg.text.trim()
        : "Vexsa Chat");

    const latestTs = combinedMessages.reduce(
      (acc, m) => Math.max(acc, m.createdAt),
      group.updatedAt
    );

    nextConversations.push({
      id: convId,
      mode: prevConv?.mode ?? group.mode,
      title: fallbackTitle,
      messages: combinedMessages,
      updatedAt: Math.max(prevConv?.updatedAt ?? 0, latestTs),
    });
  }

  // Keep local conversations that don't yet have persisted Firestore docs (e.g. just started turn)
  for (const prevConv of prevConversations) {
    if (grouped.has(prevConv.id)) continue;
    const hasActiveLocalTurn = prevConv.messages.some(
      (m) => m.isGeneratingImage || m.text === "" || Date.now() - m.createdAt < 120_000
    );
    if (hasActiveLocalTurn) {
      nextConversations.push(prevConv);
    }
  }

  return nextConversations.sort((a, b) => b.updatedAt - a.updatedAt);
}

function loadAuthToken(): string | null {
  try {
    const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    return token && token.trim() ? token.trim() : null;
  } catch {
    return null;
  }
}

function saveAuthToken(token: string): void {
  try {
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage errors
  }
}

function clearAuthToken(): void {
  try {
    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = loadAuthToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extra ?? {}),
  };
}

async function getFreshAuthHeaders(
  forceRefresh = false,
  extra?: Record<string, string>
): Promise<Record<string, string>> {
  let token = loadAuthToken();
  if (supabase) {
    try {
      if (forceRefresh) {
        const { data } = await supabase.auth.refreshSession();
        if (data.session?.access_token) {
          token = data.session.access_token;
          saveAuthToken(token);
        }
      } else {
        const { data } = await supabase.auth.getSession();
        if (data.session?.access_token) {
          token = data.session.access_token;
          saveAuthToken(token);
        }
      }
    } catch {
      // Fallback to stored token
    }
  }
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extra ?? {}),
  };
}

function loadUserProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    const cleanEmail =
      typeof parsed?.email === "string" ? parsed.email.trim().toLowerCase() : "";
    const cleanPhone =
      typeof parsed?.phone === "string" ? parsed.phone.trim() : "";
    if (
      typeof parsed?.id === "string" &&
      parsed.id.trim() &&
      typeof parsed?.name === "string" &&
      parsed.name.trim() &&
      (cleanEmail.includes("@") || cleanPhone.startsWith("+"))
    ) {
      return {
        id: parsed.id.trim(),
        name: parsed.name.trim(),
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

function getOrCreateVisitorId(): string {
  return getVisitorSessionId();
}

function loadImageCount(): number {
  const currentMonth = getCurrentMonthKey();
  try {
    const savedMonth = localStorage.getItem(IMAGE_MONTH_STORAGE_KEY);
    if (savedMonth && savedMonth !== currentMonth) {
      inMemoryImageCount = 0;
      inMemoryImageMonth = currentMonth;
      localStorage.setItem(IMAGE_MONTH_STORAGE_KEY, currentMonth);
      localStorage.setItem(IMAGE_COUNT_STORAGE_KEY, "0");
      return 0;
    }
    if (!savedMonth) {
      localStorage.setItem(IMAGE_MONTH_STORAGE_KEY, currentMonth);
    }
    inMemoryImageMonth = currentMonth;
    const raw = localStorage.getItem(IMAGE_COUNT_STORAGE_KEY);
    if (!raw) {
      return inMemoryImageMonth === currentMonth ? inMemoryImageCount : 0;
    }
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      inMemoryImageCount = parsed;
      return parsed;
    }
    return inMemoryImageMonth === currentMonth ? inMemoryImageCount : 0;
  } catch {
    if (inMemoryImageMonth && inMemoryImageMonth !== currentMonth) {
      inMemoryImageCount = 0;
      inMemoryImageMonth = currentMonth;
    }
    return inMemoryImageCount;
  }
}

function saveImageCount(count: number): void {
  const currentMonth = getCurrentMonthKey();
  const normalized = Math.max(0, Math.min(MAX_MONTHLY_IMAGES, Math.floor(count)));
  inMemoryImageCount = normalized;
  inMemoryImageMonth = currentMonth;
  try {
    localStorage.setItem(IMAGE_MONTH_STORAGE_KEY, currentMonth);
    localStorage.setItem(IMAGE_COUNT_STORAGE_KEY, String(normalized));
  } catch {
    // Ignore Safari private browsing quota errors
  }
}

function readFileAsDataUrl(file: File, errorMsg: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error(errorMsg));
      }
    };
    reader.onerror = () => reject(new Error(errorMsg));
    reader.readAsDataURL(file);
  });
}

async function processImageFile(
  file: File,
  strings: Pick<UiStrings, "invalidImageError" | "openImageError">
): Promise<MessageImage> {
  const hasImageMime = file.type.startsWith("image/");
  const hasImageExt = /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.name);
  if (!hasImageMime && !hasImageExt) {
    throw new Error(strings.invalidImageError);
  }

  const rawDataUrl = await readFileAsDataUrl(file, strings.openImageError);

  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      const { naturalWidth, naturalHeight } = img;
      const needsResize =
        naturalWidth > MAX_IMAGE_DIMENSION ||
        naturalHeight > MAX_IMAGE_DIMENSION ||
        rawDataUrl.length > MAX_RAW_DATAURL_LENGTH;

      if (!needsResize) {
        resolve({
          dataUrl: rawDataUrl,
          mimeType: file.type || "image/png",
        });
        return;
      }

      const scale = Math.min(
        1,
        MAX_IMAGE_DIMENSION / Math.max(naturalWidth, naturalHeight)
      );
      const targetW = Math.max(1, Math.round(naturalWidth * scale));
      const targetH = Math.max(1, Math.round(naturalHeight * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve({
          dataUrl: rawDataUrl,
          mimeType: file.type || "image/jpeg",
        });
        return;
      }

      ctx.drawImage(img, 0, 0, targetW, targetH);
      const webpUrl = canvas.toDataURL("image/webp", 0.78);
      if (webpUrl.startsWith("data:image/webp") && webpUrl.length <= MAX_RAW_DATAURL_LENGTH) {
        resolve({
          dataUrl: webpUrl,
          mimeType: "image/webp",
        });
        return;
      }

      const jpegUrl = canvas.toDataURL("image/jpeg", 0.8);
      resolve({
        dataUrl: jpegUrl,
        mimeType: "image/jpeg",
      });
    };
    img.onerror = () => reject(new Error(strings.openImageError));
    img.src = rawDataUrl;
  });
}

export default function App() {
  const { theme, preference: themePreference, setThemePreference, toggleTheme } = useTheme();
  const [visitorId] = useState<string>(() => getOrCreateVisitorId());
  const [user, setUser] = useState<UserProfile | null>(() => loadUserProfile());
  const [showSplashCover, setShowSplashCover] = useState<boolean>(() => !loadUserProfile());
  const [usedImages, setUsedImages] = useState<number>(() => loadImageCount());
  const [language, setLanguage] = useState<Language>(() => detectInitialLanguage());
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeMode, setActiveMode] = useState<ChatMode>("chat");
  const [activeIdsByMode, setActiveIdsByMode] = useState<Record<ChatMode, string | null>>({
    chat: null,
    study: null,
    social: null,
  });
  const [composerInput, setComposerInput] = useState("");
  const [attachedImages, setAttachedImages] = useState<MessageImage[]>([]);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  const [messageGalleryImages, setMessageGalleryImages] = useState<MessageImage[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [activePage, setActivePage] = useState<
    | "home"
    | "about"
    | "privacy"
    | "disclaimer"
    | "contact"
    | "terms"
    | "terms-of-use"
    | "blog"
    | "apk"
    | "admin"
    | "admin-haya"
    | "not-found"
  >(() => {
    if (typeof window === "undefined") return "home";
    const path = window.location.pathname.replace(/\/+$/, "") || "/";
    if (path.toLowerCase().includes("montego")) return "not-found";
    if (path === "/") return "home";
    if (path === "/apk") return "apk";
    if (path === "/admin-haya") return "admin-haya";
    if (path === "/admin") return "admin";
    if (path === "/about") return "about";
    if (path === "/privacy" || path === "/privacy-policy") return "privacy";
    if (path === "/disclaimer") return "disclaimer";
    if (path === "/contact" || path === "/contact-us") return "contact";
    if (path === "/terms-of-use") return "terms-of-use";
    if (path === "/terms" || path === "/terms-and-conditions") return "terms";
    if (path === "/blog" || path.startsWith("/blog/")) return "blog";
    return "not-found";
  });
  const [blogSlug, setBlogSlug] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const path = window.location.pathname;
    if (path.startsWith("/blog/")) {
      return decodeURIComponent(path.slice("/blog/".length)) || null;
    }
    return null;
  });

  const isChatViewActive = Boolean(user) && activePage === "home";
  const {
    top: viewportTop,
    bottom: viewportBottom,
    availableHeight: viewportAvailableHeight,
    isKeyboardOpen,
  } = useVisualViewport(isChatViewActive);

  const scrollContainerRef = useRef<HTMLElement | null>(null);
  const prevMsgCountRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const visitLoggedRef = useRef(false);
  const guestVisitLoggedRef = useRef(false);
  const countedImageMsgIdsRef = useRef<Set<string>>(new Set());
  const headerRef = useRef<HTMLElement | null>(null);

  const [inCall, setInCall] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [isCallMuted, setIsCallMuted] = useState(false);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);
  const [isCallListening, setIsCallListening] = useState(false);
  const [isCallSpeaking, setIsCallSpeaking] = useState(false);
  const [callTranscript, setCallTranscript] = useState("");
  const [lastVoiceReply, setLastVoiceReply] = useState("");
  const [voiceUsedByReply, setVoiceUsedByReply] = useState<Record<string, string>>({});
  const [isRobotSpeaking, setIsRobotSpeaking] = useState(false);
  const [isVoiceLoading, setIsVoiceLoading] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState<boolean>(() =>
    loadVoiceReplyEnabled()
  );
  const [selectedVoice, setSelectedVoice] = useState<string>(() =>
    loadVoicePreference()
  );
  const [speechLangPref, setSpeechLangPref] = useState<SpeechLanguagePref>(() =>
    loadSpeechLanguagePreference()
  );
  const selectedVoiceRef = useRef(selectedVoice);
  selectedVoiceRef.current = selectedVoice;
  const [speechBlocked, setSpeechBlocked] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const lastUserPromptForSpeechRef = useRef<string>("");

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [alwaysOnEnabled, setAlwaysOnEnabled] = useState<boolean>(() =>
    loadAlwaysOnPreference()
  );

  const voiceReplyEnabledRef = useRef(voiceReplyEnabled);
  const alwaysOnEnabledRef = useRef(alwaysOnEnabled);
  const inCallRef = useRef(false);
  const isCallMutedRef = useRef(false);
  const isSpeakerMutedRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const isVoiceLoadingRef = useRef(false);
  const isLoadingRef = useRef(false);
  const isRecordingRef = useRef(false);
  const sendingVoiceTurnRef = useRef(false);
  const lastSpeechEndedAtRef = useRef(0);
  const callListeningLocaleRef = useRef<string | undefined>(undefined);
  const wakeControllerRef = useRef<AlwaysOnWakeController | null>(null);
  const pendingWakeTriggerHandledRef = useRef(false);
  const userRef = useRef(user);

  useEffect(() => {
    voiceReplyEnabledRef.current = voiceReplyEnabled;
    try {
      localStorage.setItem(VOICE_REPLY_STORAGE_KEY, String(voiceReplyEnabled));
    } catch {
      // Ignore storage errors
    }
  }, [voiceReplyEnabled]);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const callRestartTimerRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<BlobPart[]>([]);
  const recordStartMsRef = useRef<number>(0);
  const recordTimerRef = useRef<number | null>(null);
  const languageRef = useRef<Language>(language);
  const hasHydratedFirestoreRef = useRef<boolean>(false);
  const isReturningVisitRef = useRef<boolean>(false);
  useEffect(() => {
    const initialMem = loadVexsaMemory();
    isReturningVisitRef.current = Boolean(
      initialMem.userName || initialMem.lastMessages.length > 0
    );
  }, []);
  const sendMessageRef = useRef<
    (
      customPrompt: string,
      customImages?: MessageImage[],
      customAudio?: MessageAudio
    ) => Promise<void>
  >(async () => {});
  const speakFromRobotFaceRef = useRef<
    (
      replyText: string,
      userPromptText: string,
      onComplete?: () => void,
      userInitiated?: boolean
    ) => void
  >(() => {});

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    isLoadingRef.current = isLoading;
  }, [isLoading]);

  useEffect(() => {
    isRecordingRef.current = isRecording;
  }, [isRecording]);

  useEffect(() => {
    alwaysOnEnabledRef.current = alwaysOnEnabled;
  }, [alwaysOnEnabled]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    if (!inCall) {
      setCallSeconds(0);
      return;
    }
    setCallSeconds(0);
    const id = window.setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [inCall]);

  const stopRecordingTracks = useCallback(() => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
  }, []);

  const stopCallRecognition = useCallback(() => {
    if (callRestartTimerRef.current !== null) {
      window.clearTimeout(callRestartTimerRef.current);
      callRestartTimerRef.current = null;
    }
    setIsCallListening(false);
    const rec = recognitionRef.current;
    if (rec) {
      recognitionRef.current = null;
      try {
        rec.onstart = null;
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.abort();
      } catch {
        // Ignore recognition stop errors
      }
    }
  }, []);

  const endCall = useCallback(() => {
    inCallRef.current = false;
    isCallMutedRef.current = false;
    isSpeakerMutedRef.current = false;
    isSpeakingRef.current = false;
    sendingVoiceTurnRef.current = false;
    callListeningLocaleRef.current = undefined;
    setInCall(false);
    setIsCallMuted(false);
    setIsSpeakerMuted(false);
    setCallSeconds(0);
    setIsCallListening(false);
    setIsCallSpeaking(false);
    setCallTranscript("");
    setLastVoiceReply("");
    stopCallRecognition();
    stopSpeaking();
    isVoiceLoadingRef.current = false;
    lastSpeechEndedAtRef.current = Date.now();
  }, [stopCallRecognition]);

  const startCallListening = useCallback((overrideLocale?: string) => {
    if (overrideLocale) {
      callListeningLocaleRef.current = overrideLocale;
    }
    if (
      !inCallRef.current ||
      isCallMutedRef.current ||
      isLoadingRef.current ||
      isSpeakingRef.current ||
      sendingVoiceTurnRef.current
    ) {
      return;
    }
    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      setIsCallListening(false);
      return;
    }

    stopCallRecognition();

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang =
        overrideLocale ||
        callListeningLocaleRef.current ||
        resolveSpeechRecognitionLocale(languageRef.current);
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let handledFinal = false;

      recognition.onstart = () => {
        if (!inCallRef.current || isCallMutedRef.current) return;
        setIsCallListening(true);
        setCallTranscript("");
      };

      recognition.onresult = (event) => {
        if (!inCallRef.current || isCallMutedRef.current) return;
        let combined = "";
        let finalText = "";
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? "";
          combined += text;
          if (result.isFinal) {
            finalText += text;
          }
        }
        const trimmedCombined = combined.trim();
        if (trimmedCombined) {
          setCallTranscript(trimmedCombined);
        }
        const trimmedFinal = finalText.trim();
        if (trimmedFinal && !handledFinal) {
          handledFinal = true;
          sendingVoiceTurnRef.current = true;
          stopCallRecognition();
          setCallTranscript("");
          void sendMessageRef.current(trimmedFinal);
        }
      };

      recognition.onerror = (event) => {
        if (!inCallRef.current) return;
        if (
          event.error === "not-allowed" ||
          event.error === "service-not-allowed"
        ) {
          setAttachError(UI_TRANSLATIONS[languageRef.current].callMicDenied);
          endCall();
        }
      };

      recognition.onend = () => {
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }
        setIsCallListening(false);
        if (
          inCallRef.current &&
          !isCallMutedRef.current &&
          !handledFinal &&
          !isLoadingRef.current &&
          !isSpeakingRef.current &&
          !sendingVoiceTurnRef.current
        ) {
          callRestartTimerRef.current = window.setTimeout(() => {
            callRestartTimerRef.current = null;
            startCallListening();
          }, 280);
        }
      };

      recognitionRef.current = recognition;
      setIsCallListening(true);
      recognition.start();
    } catch {
      setIsCallListening(false);
    }
  }, [endCall, stopCallRecognition]);

  const handleToggleCall = useCallback(() => {
    if (inCallRef.current) {
      endCall();
      return;
    }
    unlockSpeechSynthesis(true);
    warmupSulafatVoice();
    callListeningLocaleRef.current = undefined;
    inCallRef.current = true;
    isCallMutedRef.current = false;
    isSpeakerMutedRef.current = false;
    isSpeakingRef.current = false;
    sendingVoiceTurnRef.current = false;
    setInCall(true);
    setIsCallMuted(false);
    setIsSpeakerMuted(false);
    setCallSeconds(0);
    setIsCallSpeaking(true);
    setCallTranscript("");
    setLastVoiceReply("");

    const callGreeting =
      VOICE_GREETING_BY_LANG[languageRef.current] || VOICE_GREETING_BY_LANG.en;
    speakFromRobotFaceRef.current(callGreeting, callGreeting, () => {
      setIsCallSpeaking(false);
      if (inCallRef.current && !isCallMutedRef.current && !isLoadingRef.current) {
        startCallListening();
      }
    });
  }, [endCall, startCallListening]);

  const handleToggleCallMute = useCallback(() => {
    if (!inCallRef.current) return;
    const nextMuted = !isCallMutedRef.current;
    isCallMutedRef.current = nextMuted;
    setIsCallMuted(nextMuted);
    if (nextMuted) {
      stopCallRecognition();
      setCallTranscript("");
    } else if (!isLoadingRef.current && !isSpeakingRef.current) {
      startCallListening();
    }
  }, [startCallListening, stopCallRecognition]);

  const handleToggleCallSpeaker = useCallback(() => {
    if (!inCallRef.current) return;
    const nextMuted = !isSpeakerMutedRef.current;
    isSpeakerMutedRef.current = nextMuted;
    setIsSpeakerMuted(nextMuted);
    if (nextMuted) {
      stopSpeaking();
      isSpeakingRef.current = false;
      setIsVoiceLoading(false);
      setIsRobotSpeaking(false);
      setIsCallSpeaking(false);
      if (!isCallMutedRef.current && !isLoadingRef.current) {
        startCallListening();
      }
    }
  }, [startCallListening]);

  const handleTalkBtnClick = useCallback(() => {
    if (!inCallRef.current) {
      handleToggleCall();
      return;
    }
    unlockSpeechSynthesis(true);
    stopSpeaking();
    isCallMutedRef.current = false;
    setIsCallMuted(false);
    isSpeakingRef.current = false;
    setIsCallSpeaking(false);
    if (!isLoadingRef.current) {
      startCallListening();
    }
  }, [handleToggleCall, startCallListening]);

  const handleToggleRecording = useCallback(async () => {
    unlockSpeechSynthesis(true);
    const activeRecorder = mediaRecorderRef.current;
    if (activeRecorder && activeRecorder.state !== "inactive") {
      try {
        activeRecorder.stop();
      } catch {
        stopRecordingTracks();
        setIsRecording(false);
      }
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setAttachError(UI_TRANSLATIONS[languageRef.current].recordingUnsupported);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = getBestAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recordChunksRef.current = [];
      recordStartMsRef.current = Date.now();
      setRecordingSeconds(0);
      setIsRecording(true);

      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds(
          Math.max(0, Math.floor((Date.now() - recordStartMsRef.current) / 1000))
        );
      }, 1000);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const elapsedSec = Math.max(
          1,
          Math.round((Date.now() - recordStartMsRef.current) / 1000)
        );
        const chunks = recordChunksRef.current;
        recordChunksRef.current = [];
        mediaRecorderRef.current = null;
        stopRecordingTracks();
        unlockSpeechSynthesis(false);
        setIsRecording(false);
        setRecordingSeconds(0);

        if (chunks.length > 0) {
          const finalMime = recorder.mimeType || mimeType || "audio/webm";
          const blob = new Blob(chunks, { type: finalMime });
          if (blob.size > 0) {
            const reader = new FileReader();
            reader.onloadend = () => {
              const dataUrl = typeof reader.result === "string" ? reader.result : "";
              if (dataUrl) {
                void sendMessageRef.current("", undefined, {
                  dataUrl,
                  mimeType: finalMime,
                  durationSec: elapsedSec,
                });
              }
            };
            reader.readAsDataURL(blob);
          }
        }
      };

      recorder.onerror = () => {
        mediaRecorderRef.current = null;
        stopRecordingTracks();
        setIsRecording(false);
        setRecordingSeconds(0);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
    } catch {
      stopRecordingTracks();
      setIsRecording(false);
      setRecordingSeconds(0);
      setAttachError(UI_TRANSLATIONS[languageRef.current].recordingMicDenied);
    }
  }, [stopRecordingTracks]);

  const orbMood: VoiceOrbMood = isLoading
    ? "thinking"
    : isCallSpeaking
      ? "speaking"
      : isCallListening
        ? "listening"
        : "idle";

  useEffect(() => {
    return () => {
      endCall();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore unmount stop errors
        }
      }
      stopRecordingTracks();
    };
  }, [endCall, stopRecordingTracks]);

  const handleToggleSidebar = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setSidebarOpen((prev) => !prev);
  }, []);

  const handleCloseSidebar = useCallback(() => {
    setSidebarOpen(false);
  }, []);

  const t = UI_TRANSLATIONS[language];
  const isRtl = language === "ar";
  const isMonthlyImageLimitReached = usedImages >= MAX_MONTHLY_IMAGES;

  const clearAuthLocalState = useCallback(() => {
    clearAuthToken();
    try {
      localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setUser(null);
  }, []);

  // Revalidate session with Supabase Auth and/or backend session (/api/auth/me)
  useEffect(() => {
    let active = true;

    const verifyBackendSession = () => {
      void fetch("/api/auth/me", {
        method: "GET",
        headers: buildAuthHeaders(),
        credentials: "include",
      })
        .then(async (res) => {
          if (!active) return;
          if (res.status === 401) {
            clearAuthLocalState();
            return;
          }
          if (!res.ok) return;
          const data = (await res.json().catch(() => ({}))) as { user?: UserProfile };
          if (!active) return;
          if (data.user && (data.user.email || data.user.phone)) {
            const normalizedUser: UserProfile = {
              ...data.user,
              role: resolveUserRole(data.user.email, data.user.role),
            };
            try {
              localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(normalizedUser));
            } catch {
              // Ignore storage errors
            }
            setUser(normalizedUser);
            setShowSplashCover(false);
          } else {
            clearAuthLocalState();
          }
        })
        .catch(() => {
          // Keep offline cached session only if token already present
        });
    };

    if (supabase) {
      void supabase.auth
        .getSession()
        .then(({ data, error }) => {
          if (!active) return;
          if (error) {
            verifyBackendSession();
            return;
          }
          const session = data.session;
          if (session?.user) {
            const profile = mapSupabaseUser(session.user);
            saveAuthToken(session.access_token);
            try {
              localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
            } catch {
              // Ignore storage errors
            }
            setUser(profile);
            setShowSplashCover(false);
          } else {
            verifyBackendSession();
          }
        })
        .catch(() => {
          if (active) verifyBackendSession();
        });

      const { data: authSub } = supabase.auth.onAuthStateChange((event, session) => {
        if (!active) return;
        if (session?.user) {
          const profile = mapSupabaseUser(session.user);
          saveAuthToken(session.access_token);
          try {
            localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
          } catch {
            // Ignore storage errors
          }
          setUser(profile);
          setShowSplashCover(false);
        } else if (event === "SIGNED_OUT") {
          const cached = loadUserProfile();
          if (!cached || cached.provider !== "phone") {
            clearAuthLocalState();
          }
        }
      });

      return () => {
        active = false;
        authSub?.subscription?.unsubscribe();
      };
    }

    verifyBackendSession();
    return () => {
      active = false;
    };
  }, [clearAuthLocalState]);

  // Initialize Firebase & ensure Firestore collections ("users", "messages") and current user exist on app open
  useEffect(() => {
    if (activePage === "admin-haya" || activePage === "admin" || activePage === "not-found" || activePage === "apk") return;

    const memName = loadVexsaMemory().userName;
    const effectiveUserId = user?.id || visitorId;
    const effectiveName = user?.name || memName || "Guest";

    void initializeFirebaseApp(false, firebaseConfig)
      .then(() =>
        ensureFirestoreCollectionsAndUser({
          userId: effectiveUserId,
          visitorId,
          name: effectiveName,
          email: user?.email,
          phone: user?.phone,
        })
      )
      .catch(() => {
        // Keep public homepage free of Firebase error banners or noisy errors
      });

    if (guestVisitLoggedRef.current) return;
    guestVisitLoggedRef.current = true;
    const currentPage =
      typeof window !== "undefined" ? window.location.pathname || "/" : "/";
    void fetch("/api/analytics/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        visitorId,
        name: user?.name || undefined,
        email: user?.email || undefined,
        phone: user?.phone || undefined,
        page: currentPage,
      }),
    }).catch(() => {});
  }, [activePage, visitorId, user?.id, user?.email, user?.name, user?.phone]);

  // Record authenticated visit & sync activation + monthly image quota
  useEffect(() => {
    if (!user) return;

    if (!visitLoggedRef.current) {
      visitLoggedRef.current = true;
      const currentPage =
        typeof window !== "undefined" ? window.location.pathname || "/" : "/";
      void fetch("/api/analytics/visit", {
        method: "POST",
        headers: buildAuthHeaders(),
        credentials: "include",
        body: JSON.stringify({
          visitorId,
          name: user.name,
          email: user.email,
          phone: user.phone,
          page: currentPage,
        }),
      }).catch(() => {});
    }

    void fetch("/api/activation/status", {
      method: "POST",
      headers: buildAuthHeaders(),
      credentials: "include",
      body: JSON.stringify({
        visitorId,
        name: user.name,
        email: user.email,
        phone: user.phone,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            unlocked?: boolean;
            monthlyImageCount?: number;
            imageMonthKey?: string;
          } | null
        ) => {
          if (!data) return;
          const currentMonth = getCurrentMonthKey();
          if (
            typeof data.monthlyImageCount === "number" &&
            (!data.imageMonthKey || data.imageMonthKey === currentMonth)
          ) {
            const localCount = loadImageCount();
            const mergedCount = Math.min(
              MAX_MONTHLY_IMAGES,
              Math.max(localCount, Math.max(0, Math.floor(data.monthlyImageCount)))
            );
            saveImageCount(mergedCount);
            setUsedImages(mergedCount);
          }
        }
      )
      .catch(() => {});
  }, [visitorId, user]);

  // Follow the device / phone language automatically when Language setting is "auto"
  useEffect(() => {
    const syncPhoneLang = () => {
      if (loadSpeechLanguagePreference() !== "auto") return;
      const detected = detectPhoneLanguage();
      try {
        localStorage.removeItem(LANGUAGE_MANUAL_KEY);
        sessionStorage.removeItem(LANGUAGE_MANUAL_KEY);
        localStorage.setItem(LANGUAGE_STORAGE_KEY, detected);
      } catch {
        // Ignore storage errors
      }
      setLanguage(detected);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        syncPhoneLang();
      }
    };
    window.addEventListener("languagechange", syncPhoneLang);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("languagechange", syncPhoneLang);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  // Sync HTML lang, dir, and document title cleanly before paint
  useLayoutEffect(() => {
    if (activePage === "about") {
      document.documentElement.lang = "en";
      document.documentElement.dir = "ltr";
      document.title = "About Vexsa AI — Your Smart Friend & AI Assistant";
      return;
    }
    if (activePage === "blog") {
      document.documentElement.lang = "en";
      document.documentElement.dir = "ltr";
      const matchedPost = blogSlug
        ? BLOG_POSTS.find((p) => p.slug === blogSlug)
        : null;
      document.title = matchedPost
        ? `${matchedPost.title} — Vexsa AI Blog`
        : "Vexsa AI Blog — 30 Practical Guides on English, Study & AI";
      return;
    }
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    const localizedStrings = UI_TRANSLATIONS[language];
    document.title = `${localizedStrings.welcomeTitle} — ${localizedStrings.brandTagline}`;
  }, [language, activePage, blogSlug]);

  // Ensure no legacy conversations remain in localStorage
  useEffect(() => {
    try {
      localStorage.removeItem("wameed_conversations_v1");
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Real-time Firestore onSnapshot listener for chat messages (no localStorage)
  useEffect(() => {
    if (!user || activePage === "admin-haya" || activePage === "admin" || activePage === "not-found" || activePage === "apk") return;

    const userIds = [user.id, visitorId].filter((v): v is string => Boolean(v && v.trim()));
    const unsubscribe = subscribeUserMessagesSnapshot(
      {
        userIds,
        userEmail: user.email,
      },
      (firestoreMessages) => {
        setConversations((prev) =>
          mergeFirestoreMessagesIntoConversations(firestoreMessages, prev)
        );

        if (!hasHydratedFirestoreRef.current) {
          hasHydratedFirestoreRef.current = true;
          if (firestoreMessages.length > 0) {
            setActiveIdsByMode((prevIds) => {
              const next = { ...prevIds };
              const latestByMode = new Map<ChatMode, { id: string; ts: number }>();
              for (const fm of firestoreMessages) {
                const mode = normalizeChatMode(fm.mode);
                const convId = fm.conversationId?.trim() || `firestore_${mode}`;
                const ts = fm.time || fm.timestamp || 0;
                const existing = latestByMode.get(mode);
                if (!existing || ts >= existing.ts) {
                  latestByMode.set(mode, { id: convId, ts });
                }
              }
              for (const [mode, entry] of latestByMode.entries()) {
                if (!next[mode]) {
                  next[mode] = entry.id;
                }
              }
              return next;
            });
          }
        }
      },
      () => {
        // Silently ignore background listener errors on public homepage
      }
    );

    return () => {
      unsubscribe();
    };
  }, [activePage, user?.id, user?.email, visitorId]);

  const activeConversationId = activeIdsByMode[activeMode];
  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const messages = activeConversation?.messages ?? [];
  const modeMeta = t.modes[activeMode];

  const latestAssistantReply = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.role === "model" && !m.error && m.text.trim().length > 0) {
        return m;
      }
    }
    return null;
  }, [messages]);

  const latestUserMessageText = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.role === "user" && m.text.trim().length > 0) {
        return m.text;
      }
    }
    return "";
  }, [messages]);

  const stopRobotSpeech = useCallback(() => {
    stopSpeaking();
    isSpeakingRef.current = false;
    isVoiceLoadingRef.current = false;
    lastSpeechEndedAtRef.current = Date.now();
    setIsVoiceLoading(false);
    setIsRobotSpeaking(false);
    setIsCallSpeaking(false);
    setSpeechBlocked(false);
    setSpeechError(null);
    wakeControllerRef.current?.nudgeResume();
  }, []);

  const speakFromRobotFace = useCallback(
    (
      replyText: string,
      userPromptText: string,
      onComplete?: () => void,
      userInitiated = false
    ) => {
      const clean = replyText.trim();
      if (!clean) {
        onComplete?.();
        return;
      }
      const targetLocale = detectUserMessageSpeechLocale(clean, userPromptText);
      lastUserPromptForSpeechRef.current = userPromptText;
      setSpeechBlocked(false);
      setSpeechError(null);
      setLastVoiceReply(clean);

      if (inCallRef.current && isSpeakerMutedRef.current) {
        isSpeakingRef.current = false;
        isVoiceLoadingRef.current = false;
        setIsVoiceLoading(false);
        setIsRobotSpeaking(false);
        onComplete?.();
        return;
      }

      // Release Android microphone focus from background wake-word recognition & unmute speaker before TTS
      wakeControllerRef.current?.pauseNow();
      const nativeBridge = (window as unknown as {
        VexsaAndroid?: {
          ensureAudioUnmuted?: () => void;
          pauseWakeMicForSpeech?: () => void;
          resumeWakeMic?: () => void;
        };
      }).VexsaAndroid;
      nativeBridge?.ensureAudioUnmuted?.();
      nativeBridge?.pauseWakeMicForSpeech?.();

      try {
        speak(clean, {
          lang: targetLocale,
          voice: selectedVoiceRef.current || "Callirrhoe",
          userText: userPromptText,
          pitch: ROBOT_VOICE_PITCH,
          rate: ROBOT_VOICE_RATE,
          userInitiated,
          onLoadingChange: (loading) => {
            isVoiceLoadingRef.current = loading;
            setIsVoiceLoading(loading);
          },
          onVoiceUsed: (voiceLabel) => {
            setVoiceUsedByReply((prev) =>
              prev[clean] === voiceLabel ? prev : { ...prev, [clean]: voiceLabel }
            );
          },
          onStart: () => {
            isSpeakingRef.current = true;
            isVoiceLoadingRef.current = false;
            setIsVoiceLoading(false);
            setSpeechBlocked(false);
            setSpeechError(null);
            setIsRobotSpeaking(true);
          },
          onBlocked: () => {
            console.warn("[Vexsa Speaker] Audio playback waiting for user tap.");
            isSpeakingRef.current = false;
            isVoiceLoadingRef.current = false;
            lastSpeechEndedAtRef.current = Date.now();
            setIsVoiceLoading(false);
            setIsRobotSpeaking(false);
            setSpeechBlocked(true);
            wakeControllerRef.current?.nudgeResume();
            nativeBridge?.resumeWakeMic?.();
          },
          onGeminiError: (message) => {
            console.warn("[Vexsa Speaker] TTS fallback notice:", message);
          },
          onError: (message) => {
            console.warn("[Vexsa Speaker] TTS error:", message);
            setSpeechError(message);
            isSpeakingRef.current = false;
            isVoiceLoadingRef.current = false;
            lastSpeechEndedAtRef.current = Date.now();
            setIsVoiceLoading(false);
            setIsRobotSpeaking(false);
            wakeControllerRef.current?.nudgeResume();
            nativeBridge?.resumeWakeMic?.();
          },
          onEnd: () => {
            isSpeakingRef.current = false;
            isVoiceLoadingRef.current = false;
            lastSpeechEndedAtRef.current = Date.now();
            setIsVoiceLoading(false);
            setIsRobotSpeaking(false);
            onComplete?.();
            wakeControllerRef.current?.nudgeResume();
            nativeBridge?.resumeWakeMic?.();
          },
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to start voice playback";
        console.error("[Vexsa Speaker] speak() threw:", err);
        isSpeakingRef.current = false;
        isVoiceLoadingRef.current = false;
        setIsVoiceLoading(false);
        setIsRobotSpeaking(false);
        setSpeechError(msg);
      }
    },
    []
  );
  speakFromRobotFaceRef.current = speakFromRobotFace;

  const handleSelectVoice = useCallback((nextVoice: string) => {
    saveVoicePreference(nextVoice);
    const saved = loadVoicePreference();
    selectedVoiceRef.current = saved;
    setSelectedVoice(saved);
    const nativeBridge = (window as unknown as {
      VexsaAndroid?: { setVoiceSettings?: (voice: string, lang: string) => void };
    }).VexsaAndroid;
    nativeBridge?.setVoiceSettings?.(saved, loadSpeechLanguagePreference());
  }, []);

  const handleSelectSpeechLangPref = useCallback((nextLang: SpeechLanguagePref) => {
    saveSpeechLanguagePreference(nextLang);
    setSpeechLangPref(nextLang);
    if (nextLang === "auto") {
      try {
        localStorage.removeItem(LANGUAGE_MANUAL_KEY);
        sessionStorage.removeItem(LANGUAGE_MANUAL_KEY);
        const detected = detectPhoneLanguage();
        localStorage.setItem(LANGUAGE_STORAGE_KEY, detected);
        setLanguage(detected);
      } catch {
        setLanguage(detectPhoneLanguage());
      }
    } else {
      const uiLang: Language =
        nextLang === "ar-EG" ? "ar" : nextLang === "fr-FR" ? "fr" : "en";
      try {
        localStorage.setItem(LANGUAGE_MANUAL_KEY, uiLang);
        localStorage.setItem(LANGUAGE_STORAGE_KEY, uiLang);
      } catch {
        // Ignore storage errors
      }
      setLanguage(uiLang);
    }
    const nativeBridge = (window as unknown as {
      VexsaAndroid?: { setVoiceSettings?: (voice: string, lang: string) => void };
    }).VexsaAndroid;
    nativeBridge?.setVoiceSettings?.(selectedVoiceRef.current, nextLang);
  }, []);

  useEffect(() => {
    const nativeBridge = (window as unknown as {
      VexsaAndroid?: { setVoiceSettings?: (voice: string, lang: string) => void };
    }).VexsaAndroid;
    nativeBridge?.setVoiceSettings?.(selectedVoice, speechLangPref);
  }, [selectedVoice, speechLangPref]);

  useEffect(() => {
    const win = window as unknown as {
      __vexsaNativeTtsError?: (msg: string) => void;
      VexsaAndroid?: { ensureAudioUnmuted?: () => void };
    };
    win.VexsaAndroid?.ensureAudioUnmuted?.();
    win.__vexsaNativeTtsError = (msg: string) => {
      console.warn("[Vexsa Android TTS]", msg);
    };
    warmupSulafatVoice();
    const uninstall = installGlobalAudioUnlock();
    return () => {
      if (win.__vexsaNativeTtsError) {
        delete win.__vexsaNativeTtsError;
      }
      uninstall();
    };
  }, []);

  const handlePressRobotFace = useCallback(() => {
    if (isRobotSpeaking || isVoiceLoading) {
      stopRobotSpeech();
      return;
    }
    setVoiceReplyEnabled(true);
    voiceReplyEnabledRef.current = true;
    isSpeakerMutedRef.current = false;
    setIsSpeakerMuted(false);
    setSpeechBlocked(false);
    setSpeechError(null);
    unlockSpeechSynthesis(true);
    const replyText = latestAssistantReply?.text?.trim();
    if (replyText) {
      const promptForLang =
        latestUserMessageText || lastUserPromptForSpeechRef.current;
      speakFromRobotFace(replyText, promptForLang, undefined, true);
      return;
    }
    const greeting =
      VOICE_GREETING_BY_LANG[languageRef.current] || VOICE_GREETING_BY_LANG.en;
    speakFromRobotFace(greeting, greeting, undefined, true);
  }, [
    isRobotSpeaking,
    isVoiceLoading,
    latestAssistantReply?.text,
    latestUserMessageText,
    speakFromRobotFace,
    stopRobotSpeech,
  ]);


  // Keep the newest message smoothly scrolled into view without fighting manual upward scroll
  const prevConvIdRef = useRef<string | null>(null);
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (messages.length === 0) {
      prevMsgCountRef.current = 0;
      prevConvIdRef.current = activeConversationId;
      return;
    }

    const switchedConversation = prevConvIdRef.current !== activeConversationId;
    const addedMessage = messages.length > prevMsgCountRef.current;
    prevConvIdRef.current = activeConversationId;
    prevMsgCountRef.current = messages.length;

    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNearBottom = distanceFromBottom < 220;

    if (!switchedConversation && !addedMessage && !isNearBottom) {
      return;
    }

    const rafId = window.requestAnimationFrame(() => {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: addedMessage && !switchedConversation ? "smooth" : "auto",
      });
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [
    activeConversationId,
    messages.length,
    messages[messages.length - 1]?.text,
    messages[messages.length - 1]?.imageUrl,
  ]);

  // Close lightbox on Escape
  useEffect(() => {
    if (!lightboxImageUrl) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxImageUrl(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxImageUrl]);

  // Close logout confirm modal on Escape
  useEffect(() => {
    if (!logoutConfirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLogoutConfirmOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [logoutConfirmOpen]);

  // Track header bottom position so drawer opens cleanly below the header
  useEffect(() => {
    const headerEl = headerRef.current;
    if (!headerEl || typeof window === "undefined") return;

    const updateHeight = () => {
      const rect = headerEl.getBoundingClientRect();
      setHeaderHeight(Math.round(rect.bottom));
    };

    updateHeight();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateHeight);
      observer.observe(headerEl);
    }
    window.addEventListener("resize", updateHeight);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateHeight);
    };
  }, [user, activePage, language, viewportTop, viewportBottom, viewportAvailableHeight]);

  // Keep latest message in view when opening keyboard if user was near bottom
  const prevViewportHeightRef = useRef<number | null>(null);
  useEffect(() => {
    const el = scrollContainerRef.current;
    const prevHeight = prevViewportHeightRef.current;
    prevViewportHeightRef.current = viewportAvailableHeight;
    if (!el || viewportAvailableHeight === null) return;
    if (prevHeight !== null && viewportAvailableHeight < prevHeight) {
      const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      if (distanceFromBottom < 220) {
        window.requestAnimationFrame(() => {
          el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
        });
      }
    }
  }, [viewportAvailableHeight]);

  // Close the hamburger menu automatically whenever user clicks/taps outside it
  useEffect(() => {
    if (!sidebarOpen) return;
    const handleOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (
        target.closest('[data-wameed-sidebar="true"]') ||
        target.closest('[data-wameed-menu-toggle="true"]')
      ) {
        return;
      }
      setSidebarOpen(false);
    };
    document.addEventListener("pointerdown", handleOutsidePointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", handleOutsidePointerDown, true);
    };
  }, [sidebarOpen]);

  // Always strip any rogue floating video / Picture-in-Picture overlays so buttons are never covered
  useEffect(() => {
    if (typeof document === "undefined") return;

    const stripFloatingVideoAndPip = () => {
      try {
        if (document.pictureInPictureElement && document.exitPictureInPicture) {
          void document.exitPictureInPicture().catch(() => {});
        }
      } catch {
        // Ignore PiP exit errors
      }

      const rogueNodes = Array.from(
        document.querySelectorAll<HTMLElement>(
          'video:not([data-vexsa-camera="true"]):not([data-chat-media="true"]), [class*="pip" i], [id*="pip" i]'
        )
      );
      for (const node of rogueNodes) {
        if (
          node.closest('[data-vexsa-camera-modal="true"]') ||
          node.closest('[role="dialog"]') ||
          node.dataset.vexsaCamera === "true" ||
          node.dataset.chatMedia === "true"
        ) {
          continue;
        }
        if (node instanceof HTMLVideoElement) {
          try {
            node.pause();
            node.removeAttribute("src");
            node.srcObject = null;
          } catch {
            // Ignore
          }
          node.remove();
          continue;
        }
        const style = window.getComputedStyle(node);
        if (style.position === "fixed" || style.position === "sticky") {
          node.remove();
        }
      }
    };

    const handleEnterPiP = () => {
      try {
        if (document.pictureInPictureElement && document.exitPictureInPicture) {
          void document.exitPictureInPicture().catch(() => {});
        }
      } catch {
        // Ignore
      }
      stripFloatingVideoAndPip();
    };

    stripFloatingVideoAndPip();
    document.addEventListener("enterpictureinpicture", handleEnterPiP, true);

    const observer = new MutationObserver((mutations) => {
      let hasCandidate = false;
      for (const mutation of mutations) {
        for (const node of Array.from(mutation.addedNodes)) {
          if (!(node instanceof HTMLElement)) continue;
          if (
            node.tagName === "VIDEO" ||
            node.querySelector("video") ||
            /pip/i.test(node.className?.toString?.() ?? "") ||
            /pip/i.test(node.id ?? "")
          ) {
            hasCandidate = true;
            break;
          }
        }
        if (hasCandidate) break;
      }
      if (hasCandidate) {
        stripFloatingVideoAndPip();
      }
    });
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }

    return () => {
      document.removeEventListener("enterpictureinpicture", handleEnterPiP, true);
      observer.disconnect();
    };
  }, []);

  // Pause & hide any floating video/audio players behind the menu when it opens
  useEffect(() => {
    if (typeof document === "undefined") return;
    const rootEl = document.documentElement;
    if (!sidebarOpen) {
      rootEl.removeAttribute("data-menu-open");
      return;
    }

    rootEl.setAttribute("data-menu-open", "true");
    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const modifiedEls: Array<{
      el: HTMLElement;
      visibility: string;
      opacity: string;
      pointerEvents: string;
    }> = [];

    try {
      if (document.pictureInPictureElement && document.exitPictureInPicture) {
        void document.exitPictureInPicture().catch(() => {});
      }

      const mediaEls = Array.from(
        document.querySelectorAll<HTMLMediaElement>("video, audio")
      );
      for (const media of mediaEls) {
        if (media.closest("[data-wameed-sidebar]")) continue;
        try {
          if (!media.paused) {
            media.pause();
          }
        } catch {
          // Ignore pause error
        }
        modifiedEls.push({
          el: media,
          visibility: media.style.visibility,
          opacity: media.style.opacity,
          pointerEvents: media.style.pointerEvents,
        });
        media.style.visibility = "hidden";
        media.style.opacity = "0";
        media.style.pointerEvents = "none";

        let parent = media.parentElement;
        while (parent && parent !== document.body && parent.id !== "root") {
          const computed = window.getComputedStyle(parent);
          if (
            (computed.position === "fixed" || computed.position === "sticky") &&
            !parent.closest("[data-wameed-sidebar]") &&
            !parent.closest("header")
          ) {
            modifiedEls.push({
              el: parent,
              visibility: parent.style.visibility,
              opacity: parent.style.opacity,
              pointerEvents: parent.style.pointerEvents,
            });
            parent.style.visibility = "hidden";
            parent.style.opacity = "0";
            parent.style.pointerEvents = "none";
          }
          parent = parent.parentElement;
        }
      }

      const overlayCandidates = Array.from(
        document.querySelectorAll<HTMLElement>(
          'iframe, [class*="video" i], [id*="video" i], [class*="player" i], [id*="player" i], [class*="pip" i]'
        )
      );
      for (const node of overlayCandidates) {
        if (
          node.closest("[data-wameed-sidebar]") ||
          node.closest("header") ||
          node.id === "root"
        ) {
          continue;
        }
        if (node.tagName === "IFRAME") {
          const iframe = node as HTMLIFrameElement;
          try {
            iframe.contentWindow?.postMessage(
              JSON.stringify({ event: "command", func: "pauseVideo", args: [] }),
              "*"
            );
            iframe.contentWindow?.postMessage(
              JSON.stringify({ method: "pause" }),
              "*"
            );
          } catch {
            // Ignore cross-origin frame messaging
          }
        }
        const computed = window.getComputedStyle(node);
        if (
          node.tagName === "IFRAME" ||
          computed.position === "fixed" ||
          computed.position === "sticky"
        ) {
          modifiedEls.push({
            el: node,
            visibility: node.style.visibility,
            opacity: node.style.opacity,
            pointerEvents: node.style.pointerEvents,
          });
          node.style.visibility = "hidden";
          node.style.opacity = "0";
          node.style.pointerEvents = "none";
        }
      }
    } catch {
      // Ignore DOM inspection errors
    }

    return () => {
      rootEl.removeAttribute("data-menu-open");
      document.body.style.overflow = prevBodyOverflow;
      for (const entry of modifiedEls) {
        entry.el.style.visibility = entry.visibility;
        entry.el.style.opacity = entry.opacity;
        entry.el.style.pointerEvents = entry.pointerEvents;
      }
    };
  }, [sidebarOpen]);

  // Sync browser back/forward navigation for subpages and /admin route
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.replace(/\/+$/, "") || "/";
      if (path.toLowerCase().includes("montego")) {
        setActivePage("not-found");
        setBlogSlug(null);
      } else if (path === "/") {
        setActivePage("home");
        setBlogSlug(null);
      } else if (path === "/apk") {
        setActivePage("apk");
        setBlogSlug(null);
      } else if (path === "/admin-haya") {
        setActivePage("admin-haya");
        setBlogSlug(null);
      } else if (path === "/admin") {
        setActivePage("admin");
        setBlogSlug(null);
      } else if (path === "/about") {
        setActivePage("about");
        setBlogSlug(null);
      } else if (path === "/privacy" || path === "/privacy-policy") {
        setActivePage("privacy");
        setBlogSlug(null);
      } else if (path === "/disclaimer") {
        setActivePage("disclaimer");
        setBlogSlug(null);
      } else if (path === "/contact" || path === "/contact-us") {
        setActivePage("contact");
        setBlogSlug(null);
      } else if (path === "/terms-of-use") {
        setActivePage("terms-of-use");
        setBlogSlug(null);
      } else if (path === "/terms" || path === "/terms-and-conditions") {
        setActivePage("terms");
        setBlogSlug(null);
      } else if (path === "/blog" || path.startsWith("/blog/")) {
        setActivePage("blog");
        setBlogSlug(
          path.startsWith("/blog/")
            ? decodeURIComponent(path.slice("/blog/".length)) || null
            : null
        );
      } else {
        setActivePage("not-found");
        setBlogSlug(null);
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const openAboutPage = useCallback(() => {
    setBlogSlug(null);
    setActivePage("about");
    if (window.location.pathname !== "/about") {
      window.history.pushState(null, "", "/about");
    }
  }, []);

  const openPrivacyPage = useCallback(() => {
    setBlogSlug(null);
    setActivePage("privacy");
    if (window.location.pathname !== "/privacy-policy") {
      window.history.pushState(null, "", "/privacy-policy");
    }
  }, []);

  const openDisclaimerPage = useCallback(() => {
    setBlogSlug(null);
    setActivePage("disclaimer");
    if (window.location.pathname !== "/disclaimer") {
      window.history.pushState(null, "", "/disclaimer");
    }
  }, []);

  const openTermsOfUsePage = useCallback(() => {
    setBlogSlug(null);
    setActivePage("terms-of-use");
    if (window.location.pathname !== "/terms-of-use") {
      window.history.pushState(null, "", "/terms-of-use");
    }
  }, []);

  const openContactPage = useCallback(() => {
    setBlogSlug(null);
    setActivePage("contact");
    if (window.location.pathname !== "/contact-us") {
      window.history.pushState(null, "", "/contact-us");
    }
  }, []);

  const openBlogPage = useCallback((slug: string | null = null) => {
    setActivePage("blog");
    setBlogSlug(slug);
    const targetPath = slug ? `/blog/${encodeURIComponent(slug)}` : "/blog";
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, "", targetPath);
    }
  }, []);

  const goHomePage = useCallback(() => {
    setBlogSlug(null);
    setActivePage("home");
    if (window.location.pathname !== "/") {
      window.history.pushState(null, "", "/");
    }
  }, []);

  const handleWakeTriggered = useCallback(
    (trailingCommand: string) => {
      unlockSpeechSynthesis(true);
      warmupSulafatVoice();
      setSidebarOpen(false);
      setBlogSlug(null);
      setActivePage("home");
      if (window.location.pathname !== "/") {
        window.history.replaceState(null, "", "/");
      }

      stopCallRecognition();
      callListeningLocaleRef.current = "ar-EG";
      inCallRef.current = true;
      isCallMutedRef.current = false;
      isSpeakerMutedRef.current = false;
      isSpeakingRef.current = false;
      setInCall(true);
      setIsCallMuted(false);
      setIsSpeakerMuted(false);
      setCallSeconds(0);
      setCallTranscript("");
      setLastVoiceReply("");

      const trimmedCommand = trailingCommand.trim();
      if (trimmedCommand) {
        sendingVoiceTurnRef.current = true;
        setIsCallSpeaking(false);
        setCallTranscript(trimmedCommand);
        void sendMessageRef.current(trimmedCommand);
        return;
      }

      sendingVoiceTurnRef.current = false;
      setIsCallSpeaking(true);
      const warmReply = pickWarmEgyptianWakeReply();
      speakFromRobotFaceRef.current(warmReply, warmReply, () => {
        setIsCallSpeaking(false);
        if (inCallRef.current && !isCallMutedRef.current && !isLoadingRef.current) {
          startCallListening("ar-EG");
        }
      });
    },
    [startCallListening, stopCallRecognition]
  );

  const ensureWakeController = useCallback(() => {
    if (wakeControllerRef.current) {
      return wakeControllerRef.current;
    }
    const controller = new AlwaysOnWakeController({
      shouldPauseRecognition: () =>
        !userRef.current ||
        inCallRef.current ||
        isSpeakingRef.current ||
        isVoiceLoadingRef.current ||
        isLoadingRef.current ||
        isRecordingRef.current ||
        Date.now() - lastSpeechEndedAtRef.current < 700,
      onWakeDetected: (trailingCommand) => {
        handleWakeTriggered(trailingCommand);
      },
      onPermissionDenied: () => {
        alwaysOnEnabledRef.current = false;
        saveAlwaysOnPreference(false);
        setAlwaysOnEnabled(false);
        setAttachError(UI_TRANSLATIONS[languageRef.current].alwaysOnMicDenied);
      },
      onUnsupported: () => {
        alwaysOnEnabledRef.current = false;
        saveAlwaysOnPreference(false);
        setAlwaysOnEnabled(false);
        setAttachError(UI_TRANSLATIONS[languageRef.current].alwaysOnUnsupported);
      },
    });
    wakeControllerRef.current = controller;
    return controller;
  }, [handleWakeTriggered]);

  useEffect(() => {
    const win = window as unknown as {
      VexsaAndroid?: {
        isNativeAndroid?: () => boolean;
        isAlwaysOnRunning?: () => boolean;
      };
      __vexsaNativeWake?: (trailingCommand?: string) => void;
      __vexsaNativeAlwaysOnChanged?: (running: boolean) => void;
    };

    if (win.VexsaAndroid?.isNativeAndroid?.()) {
      const nativeRunning = Boolean(win.VexsaAndroid.isAlwaysOnRunning?.());
      alwaysOnEnabledRef.current = nativeRunning;
      saveAlwaysOnPreference(nativeRunning);
      setAlwaysOnEnabled(nativeRunning);
      wakeControllerRef.current?.stop();
    }

    win.__vexsaNativeWake = (trailingCommand?: string) => {
      if (!userRef.current) return;
      handleWakeTriggered(typeof trailingCommand === "string" ? trailingCommand : "");
    };
    win.__vexsaNativeAlwaysOnChanged = (running: boolean) => {
      const next = Boolean(running);
      alwaysOnEnabledRef.current = next;
      saveAlwaysOnPreference(next);
      setAlwaysOnEnabled(next);
    };

    return () => {
      delete win.__vexsaNativeWake;
      delete win.__vexsaNativeAlwaysOnChanged;
    };
  }, [handleWakeTriggered]);

  useEffect(() => {
    const nativeBridge = (window as unknown as {
      VexsaAndroid?: { isNativeAndroid?: () => boolean };
    }).VexsaAndroid;
    if (nativeBridge?.isNativeAndroid?.()) {
      wakeControllerRef.current?.stop();
      return;
    }
    if (!user || !alwaysOnEnabled) {
      wakeControllerRef.current?.stop();
      return;
    }
    const controller = ensureWakeController();
    controller.start();
    controller.nudgeResume();
  }, [alwaysOnEnabled, ensureWakeController, user]);

  useEffect(() => {
    return () => {
      wakeControllerRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (
      alwaysOnEnabled &&
      user &&
      !inCall &&
      !isRobotSpeaking &&
      !isVoiceLoading &&
      !isLoading &&
      !isRecording
    ) {
      const timer = window.setTimeout(() => {
        wakeControllerRef.current?.nudgeResume();
      }, 720);
      return () => window.clearTimeout(timer);
    }
  }, [alwaysOnEnabled, inCall, isLoading, isRecording, isRobotSpeaking, isVoiceLoading, user]);

  const handleToggleAlwaysOn = useCallback(() => {
    const nativeBridge = (window as unknown as {
      VexsaAndroid?: {
        isNativeAndroid?: () => boolean;
        startAlwaysOn?: () => void;
        stopAlwaysOn?: () => void;
      };
    }).VexsaAndroid;

    if (nativeBridge?.isNativeAndroid?.()) {
      if (alwaysOnEnabledRef.current) {
        alwaysOnEnabledRef.current = false;
        saveAlwaysOnPreference(false);
        setAlwaysOnEnabled(false);
        nativeBridge.stopAlwaysOn?.();
      } else {
        stopCallRecognition();
        stopRobotSpeech();
        unlockSpeechSynthesis(true);
        warmupSulafatVoice();
        alwaysOnEnabledRef.current = true;
        saveAlwaysOnPreference(true);
        setAlwaysOnEnabled(true);
        nativeBridge.startAlwaysOn?.();
      }
      return;
    }

    if (alwaysOnEnabledRef.current) {
      alwaysOnEnabledRef.current = false;
      saveAlwaysOnPreference(false);
      setAlwaysOnEnabled(false);
      wakeControllerRef.current?.stop();
      return;
    }

    if (!getSpeechRecognitionConstructor()) {
      alwaysOnEnabledRef.current = false;
      saveAlwaysOnPreference(false);
      setAlwaysOnEnabled(false);
      setAttachError(UI_TRANSLATIONS[languageRef.current].alwaysOnUnsupported);
      return;
    }

    stopCallRecognition();
    stopRobotSpeech();
    unlockSpeechSynthesis(true);
    warmupSulafatVoice();

    ensureWakeController();
    alwaysOnEnabledRef.current = true;
    saveAlwaysOnPreference(true);
    setAlwaysOnEnabled(true);
    speakFromRobotFaceRef.current(
      EGYPTIAN_ALWAYS_ON_CONFIRMED,
      EGYPTIAN_ALWAYS_ON_CONFIRMED
    );
  }, [ensureWakeController, stopCallRecognition, stopRobotSpeech]);

  useEffect(() => {
    if (!user || pendingWakeTriggerHandledRef.current) return;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const wakeParam = params.get("wake");
    const hasWakeHash = window.location.hash === "#wake";
    if (wakeParam === "voice" || hasWakeHash) {
      pendingWakeTriggerHandledRef.current = true;
      params.delete("wake");
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}`;
      window.history.replaceState(null, "", nextUrl);
      handleWakeTriggered("");
    }
  }, [handleWakeTriggered, user]);

  const handleAuthSuccess = useCallback(
    (profile: UserProfile, token: string) => {
      const normalizedProfile: UserProfile = {
        ...profile,
        role: resolveUserRole(profile.email, profile.role),
      };
      saveAuthToken(token);
      try {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(normalizedProfile));
      } catch {
        // Ignore storage errors
      }
      setUser(normalizedProfile);
      void ensureFirestoreCollectionsAndUser({
        userId: normalizedProfile.id,
        visitorId,
        name: normalizedProfile.name,
        email: normalizedProfile.email,
        phone: normalizedProfile.phone,
      }).catch(() => {});
      setUsedImages(loadImageCount());
      visitLoggedRef.current = true;
      void fetch("/api/analytics/visit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
        body: JSON.stringify({
          visitorId,
          name: normalizedProfile.name,
          email: normalizedProfile.email,
          phone: normalizedProfile.phone,
          page: typeof window !== "undefined" ? window.location.pathname || "/" : "/",
        }),
      }).catch(() => {});
    },
    [visitorId]
  );

  const handleLogout = useCallback(() => {
    stopRobotSpeech();
    endCall();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        stopRecordingTracks();
      }
    } else {
      stopRecordingTracks();
    }
    if (isLoading) {
      abortControllerRef.current?.abort();
      setIsLoading(false);
    }
    if (supabase) {
      void supabase.auth.signOut().catch(() => {});
    }
    void fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    }).catch(() => {});

    clearAuthToken();
    try {
      localStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem("wameed_conversations_v1");
    } catch {
      // Ignore storage errors
    }
    hasHydratedFirestoreRef.current = false;
    setLogoutConfirmOpen(false);
    setUser(null);
    setConversations([]);
    setActiveIdsByMode({ chat: null, study: null, social: null });
    setComposerInput("");
    setAttachedImages([]);
    setAttachError(null);
    setSidebarOpen(false);
  }, [endCall, isLoading, stopRecordingTracks]);

  const incrementImageUsage = useCallback((count = 1) => {
    const latestUsed = loadImageCount();
    const nextCount = Math.min(
      MAX_MONTHLY_IMAGES,
      latestUsed + Math.max(1, count)
    );
    saveImageCount(nextCount);
    setUsedImages(nextCount);
  }, []);

  const syncMonthlyCountFromServer = useCallback((serverCount?: number) => {
    if (typeof serverCount !== "number" || !Number.isFinite(serverCount)) return;
    const localCount = loadImageCount();
    const merged = Math.min(
      MAX_MONTHLY_IMAGES,
      Math.max(localCount, Math.max(0, Math.floor(serverCount)))
    );
    saveImageCount(merged);
    setUsedImages(merged);
  }, []);

  const handleGeneratedImageAppeared = useCallback(
    (convId: string, msgId: string) => {
      if (countedImageMsgIdsRef.current.has(msgId)) return;
      countedImageMsgIdsRef.current.add(msgId);
      incrementImageUsage();
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === msgId ? { ...m, imageCounted: true } : m
                ),
              }
            : c
        )
      );
    },
    [incrementImageUsage]
  );

  const handleGeneratedImageFailed = useCallback(
    (convId: string, msgId: string) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === msgId
                    ? {
                        ...m,
                        text: t.imageFailedRetry,
                        imageUrl: undefined,
                        isGeneratingImage: false,
                        error: true,
                        isImageError: true,
                      }
                    : m
                ),
              }
            : c
        )
      );
    },
    [t.imageFailedRetry]
  );

  const handleNewChat = useCallback(
    (targetMode: ChatMode = activeMode) => {
      stopRobotSpeech();
      if (isLoading) {
        abortControllerRef.current?.abort();
        setIsLoading(false);
      }
      lastUserPromptForSpeechRef.current = "";
      setActiveMode(targetMode);
      setActiveIdsByMode((prev) => ({ ...prev, [targetMode]: null }));
      setAttachedImages([]);
      setAttachError(null);
    },
    [activeMode, isLoading, stopRobotSpeech]
  );

  const handleSelectConversation = useCallback(
    (id: string) => {
      if (isLoading) return;
      stopRobotSpeech();
      lastUserPromptForSpeechRef.current = "";
      setConversations((prev) => {
        const conv = prev.find((c) => c.id === id);
        if (conv) {
          setActiveMode(conv.mode);
          setActiveIdsByMode((ids) => ({ ...ids, [conv.mode]: conv.id }));
        }
        return prev;
      });
    },
    [isLoading, stopRobotSpeech]
  );

  const handleDeleteConversation = useCallback(
    (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      setConversations((prev) => {
        const target = prev.find((c) => c.id === id);
        if (target) {
          setActiveIdsByMode((ids) => {
            if (ids[target.mode] === id) {
              stopRobotSpeech();
              return { ...ids, [target.mode]: null };
            }
            return ids;
          });
        }
        return prev.filter((c) => c.id !== id);
      });
    },
    [stopRobotSpeech]
  );

  const handleAttachFiles = useCallback(
    async (files: File[]) => {
      if (!files || files.length === 0 || !user) return;
      const latestImgUsed = loadImageCount();
      if (latestImgUsed >= MAX_MONTHLY_IMAGES) {
        setUsedImages(latestImgUsed);
        setAttachError(t.monthlyImageLimitReached);
        return;
      }
      const remainingMonthlySlots = Math.max(
        0,
        MAX_MONTHLY_IMAGES - latestImgUsed - attachedImages.length
      );
      const remainingSlots = Math.min(
        remainingMonthlySlots,
        Math.max(0, MAX_ATTACHED_IMAGES - attachedImages.length)
      );
      if (remainingSlots <= 0) {
        setAttachError(t.monthlyImageLimitReached);
        return;
      }
      const filesToProcess = files.slice(0, remainingSlots);
      setAttachError(null);
      setIsProcessingImage(true);
      try {
        const processedList: MessageImage[] = [];
        for (const file of filesToProcess) {
          const processed = await processImageFile(file, t);
          processedList.push(processed);
        }
        setAttachedImages((prev) =>
          [...prev, ...processedList].slice(0, MAX_ATTACHED_IMAGES)
        );
      } catch (err) {
        setAttachError(
          err instanceof Error ? err.message : t.prepareImageError
        );
      } finally {
        setIsProcessingImage(false);
      }
    },
    [attachedImages.length, t, user]
  );

  const handleRemoveAttachedImage = useCallback((index: number) => {
    setAttachedImages((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const handleClearAttachedImages = useCallback(() => {
    setAttachedImages([]);
  }, []);

  const handleDismissAttachError = useCallback(() => {
    setAttachError(null);
  }, []);

  const updateConversationMessages = (
    convId: string,
    updater: (prevMsgs: Message[]) => Message[]
  ) => {
    setConversations((prev) =>
      prev.map((c) =>
        c.id === convId
          ? { ...c, messages: updater(c.messages), updatedAt: Date.now() }
          : c
      )
    );
  };

  const requestImageWithSilentRetries = async (opts: {
    prompt: string;
    aspectRatio?: string;
    refImages: MessageImage[];
    signal: AbortSignal;
  }): Promise<{
    imageUrl?: string;
    imagePrompt?: string;
    caption?: string;
    needsSubject?: boolean;
    message?: string;
    monthlyLimitReached?: boolean;
    monthlyImageCount?: number;
    requiresAuth?: boolean;
  } | null> => {
    const maxAttempts = 3;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (opts.signal.aborted) return null;
      try {
        const headers = await getFreshAuthHeaders(attempt > 0);
        const res = await fetch("/api/image", {
          method: "POST",
          headers,
          credentials: "include",
          body: JSON.stringify({
            prompt: opts.prompt,
            aspectRatio: "1:1",
            language,
            visitorId,
            ...(opts.refImages[0] ? { image: opts.refImages[0] } : {}),
            ...(opts.refImages.length > 0 ? { images: opts.refImages } : {}),
          }),
          signal: opts.signal,
        });
        if (res.status === 401) {
          if (supabase && attempt === 0) {
            continue;
          }
          return { requiresAuth: true };
        }
        const data = (await res.json().catch(() => ({}))) as {
          imageUrl?: string;
          imagePrompt?: string;
          caption?: string;
          needsSubject?: boolean;
          message?: string;
          monthlyLimitReached?: boolean;
          monthlyImageCount?: number;
          retryable?: boolean;
        };
        if (data.monthlyLimitReached) {
          syncMonthlyCountFromServer(data.monthlyImageCount ?? MAX_MONTHLY_IMAGES);
          return { monthlyLimitReached: true, monthlyImageCount: data.monthlyImageCount };
        }
        if (res.ok && data.needsSubject) {
          return {
            needsSubject: true,
            message: data.message || t.askImageSubject,
          };
        }
        if (res.ok && data.imageUrl) {
          return {
            imageUrl: data.imageUrl,
            imagePrompt: data.imagePrompt,
            caption: data.caption,
            monthlyImageCount: data.monthlyImageCount,
          };
        }
        if (data.retryable === false) {
          return null;
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return null;
      }
      if (attempt < maxAttempts - 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 750 * (attempt + 1)));
      }
    }
    return null;
  };

  const sendMessage = async (
    customPrompt: string,
    customImages?: MessageImage[],
    customAudio?: MessageAudio,
    overridePrevMessages?: Message[]
  ) => {
    if (!user) {
      sendingVoiceTurnRef.current = false;
      clearAuthLocalState();
      return;
    }

    const trimmed = customPrompt.trim();
    const imagesToSend =
      customImages !== undefined ? customImages : attachedImages;

    if ((!trimmed && imagesToSend.length === 0 && !customAudio) || isLoading || isProcessingImage) {
      sendingVoiceTurnRef.current = false;
      return;
    }
    if (imagesToSend.length > 0) {
      const latestImgUsed = loadImageCount();
      if (latestImgUsed >= MAX_MONTHLY_IMAGES || latestImgUsed + imagesToSend.length > MAX_MONTHLY_IMAGES) {
        sendingVoiceTurnRef.current = false;
        setUsedImages(latestImgUsed);
        setAttachError(t.monthlyImageLimitReached);
        return;
      }
    }

    // Stop prior speech and release background mic first, then unlock mobile audio cleanly on send
    stopRobotSpeech();
    wakeControllerRef.current?.pauseNow();
    unlockSpeechSynthesis(true);

    const currentMode = activeMode;
    let convId = activeIdsByMode[currentMode];

    const userMessage: Message = {
      id: createId(),
      role: "user",
      text: trimmed,
      ...(imagesToSend[0] ? { image: imagesToSend[0] } : {}),
      ...(imagesToSend.length > 0 ? { images: imagesToSend } : {}),
      ...(customAudio ? { audio: customAudio } : {}),
      createdAt: Date.now(),
    };

    const assistantMsgId = createId();
    const placeholderAssistant: Message = {
      id: assistantMsgId,
      role: "model",
      text: "",
      createdAt: Date.now(),
    };

    const chatVisitorId = visitorId || getVisitorSessionId();
    const loggedUserMessage =
      trimmed ||
      (customAudio
        ? t.voiceMessageTag
        : imagesToSend.length > 0
          ? `[${t.imageOnlyTitle}]`
          : "");

    let historyForApi: {
      role: "user" | "model";
      text: string;
      image?: MessageImage;
      images?: MessageImage[];
      audio?: MessageAudio;
    }[] = [];

    let convTitleForApi = "";

    if (!convId || !conversations.some((c) => c.id === convId)) {
      convId = createId();
      const shortTitle = trimmed
        ? trimmed.length > 36
          ? `${trimmed.slice(0, 36)}...`
          : trimmed
        : customAudio
          ? t.voiceMessageTitle
          : t.imageOnlyTitle;
      convTitleForApi = shortTitle;
      const newConv: Conversation = {
        id: convId,
        mode: currentMode,
        title: shortTitle,
        messages: [userMessage, placeholderAssistant],
        updatedAt: Date.now(),
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveIdsByMode((prev) => ({ ...prev, [currentMode]: convId! }));
      historyForApi = [
        {
          role: "user",
          text: trimmed,
          ...(imagesToSend[0] ? { image: imagesToSend[0] } : {}),
          ...(imagesToSend.length > 0 ? { images: imagesToSend } : {}),
          ...(customAudio ? { audio: customAudio } : {}),
        },
      ];
    } else {
      const existing = conversations.find((c) => c.id === convId);
      convTitleForApi = existing?.title ?? "";
      const sourceMessages = overridePrevMessages ?? existing?.messages ?? [];
      const validPrev = sourceMessages
        .filter(
          (m) =>
            !m.error &&
            (m.text.trim().length > 0 ||
              Boolean(m.image) ||
              (m.images?.length ?? 0) > 0 ||
              Boolean(m.audio))
        )
        .slice(-60);

      let keptImageCount = imagesToSend.length;
      const mappedPrev = [...validPrev]
        .reverse()
        .map((m) => {
          const msgImgs =
            m.images && m.images.length > 0
              ? m.images
              : m.image
                ? [m.image]
                : [];
          const includedImgs: MessageImage[] = [];
          for (const img of msgImgs) {
            if (keptImageCount < 12) {
              includedImgs.push(img);
              keptImageCount += 1;
            }
          }
          const formattedText = m.imagePrompt
            ? `${m.text}\n[Generated image: ${m.imagePrompt}]`
            : m.audio && !m.text
              ? "[Voice message]"
              : m.text;
          return {
            role: m.role,
            text: formattedText,
            ...(includedImgs.length > 0 ? { images: includedImgs } : {}),
          };
        })
        .reverse();

      historyForApi = [
        ...mappedPrev,
        {
          role: "user",
          text: trimmed,
          ...(imagesToSend.length > 0 ? { images: imagesToSend } : {}),
          ...(customAudio ? { audio: customAudio } : {}),
        },
      ];
      updateConversationMessages(convId, (msgs) => [
        ...(overridePrevMessages ?? msgs),
        userMessage,
        placeholderAssistant,
      ]);
    }

    const userFirestorePromise = saveMessageToFirestore({
      userId: user.id || chatVisitorId,
      visitorId: chatVisitorId,
      userName: user.name || loadVexsaMemory().userName || "Guest",
      userEmail: user.email,
      role: "user",
      text: loggedUserMessage,
      mode: currentMode,
      conversationId: convId ?? undefined,
      clientMessageId: userMessage.id,
      timestamp: userMessage.createdAt,
    }).catch(() => {});

    const persistFinalReply = async (botReply: string) => {
      await userFirestorePromise;
      try {
        await saveMessageToFirestore({
          userId: user.id || chatVisitorId,
          visitorId: chatVisitorId,
          userName: user.name || loadVexsaMemory().userName || "Guest",
          userEmail: user.email,
          role: "model",
          text: botReply,
          mode: currentMode,
          conversationId: convId ?? undefined,
          clientMessageId: assistantMsgId,
          timestamp: Math.max(Date.now(), userMessage.createdAt + 1),
        });
      } catch {
        // Silently ignore on public UI
      }
    };

    if (customImages === undefined) {
      setAttachedImages([]);
      setAttachError(null);
    }
    setIsLoading(true);
    isLoadingRef.current = true;
    sendingVoiceTurnRef.current = false;

    stopRobotSpeech();
    if (trimmed) {
      lastUserPromptForSpeechRef.current = trimmed;
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let callReplyToSpeak = "";

    try {
      let succeeded = false;
      let countedAsImageError = false;
      let lastErrorMessage = "";

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        updateConversationMessages(convId, (msgs) =>
          msgs.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  text: t.connectionError,
                  socialData: undefined,
                  error: true,
                  isImageError: false,
                  isBusyError: false,
                  isRetrying: false,
                  isGeneratingImage: false,
                }
              : m
          )
        );
        return;
      }

      for (let retryAttempt = 0; !succeeded && retryAttempt <= MAX_CHAT_RETRIES; retryAttempt++) {
        if (controller.signal.aborted) return;

        if (retryAttempt > 0) {
          updateConversationMessages(convId, (msgs) =>
            msgs.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    text: "",
                    error: false,
                    isRetrying: true,
                    isGeneratingImage: false,
                  }
                : m
            )
          );
          await sleepWithAbort(CHAT_RETRY_DELAY_MS, controller.signal);
        }

        try {
          let headers = await getFreshAuthHeaders(false);
          const activeVoiceLang = getVoiceLanguagePromptLabel();
          const phoneLocale = getDetectedPhoneLocaleTag();
          const currentCompanionMem = loadVexsaMemory();
          const companionMemoryPayload = {
            userName: currentCompanionMem.userName,
            interests: currentCompanionMem.interests,
            lastMessages: currentCompanionMem.lastMessages.slice(-20).map((m) => ({
              role: m.role,
              text: m.text,
            })),
            isReturningVisit: isReturningVisitRef.current,
          };
          let res = await fetch("/api/chat", {
            method: "POST",
            headers,
            credentials: "include",
            body: JSON.stringify({
              mode: currentMode,
              messages: historyForApi,
              language,
              phoneLocale,
              voiceLanguage: activeVoiceLang,
              disableImageGen: isMonthlyImageLimitReached,
              visitorId,
              conversationId: convId,
              conversationTitle: convTitleForApi,
              companionMemory: companionMemoryPayload,
            }),
            signal: controller.signal,
          });

          if (res.status === 401 && supabase) {
            headers = await getFreshAuthHeaders(true);
            res = await fetch("/api/chat", {
              method: "POST",
              headers,
              credentials: "include",
              body: JSON.stringify({
                mode: currentMode,
                messages: historyForApi,
                language,
                phoneLocale,
                voiceLanguage: activeVoiceLang,
                disableImageGen: isMonthlyImageLimitReached,
                visitorId,
                conversationId: convId,
                conversationTitle: convTitleForApi,
                companionMemory: companionMemoryPayload,
              }),
              signal: controller.signal,
            });
          }

          if (res.status === 401) {
            clearAuthLocalState();
            return;
          }

          const contentType = res.headers.get("content-type") || "";
          if (!res.ok) {
            const errData = (await res.json().catch(() => ({}))) as {
              error?: string;
              retryable?: boolean;
              monthlyLimitReached?: boolean;
              monthlyImageCount?: number;
            };
            if (errData.monthlyLimitReached) {
              syncMonthlyCountFromServer(errData.monthlyImageCount ?? MAX_MONTHLY_IMAGES);
              const monthlyErr = new Error(t.monthlyImageLimitReached) as Error & {
                nonRetryable?: boolean;
                isMonthlyLimit?: boolean;
              };
              monthlyErr.nonRetryable = true;
              monthlyErr.isMonthlyLimit = true;
              throw monthlyErr;
            }
            const apiErr = new Error(
              errData.error || t.connectionError
            ) as Error & {
              nonRetryable?: boolean;
              statusCode?: number;
            };
            apiErr.statusCode = res.status;
            if (
              res.status === 404 ||
              errData.retryable === false ||
              (res.status >= 400 && res.status < 500)
            ) {
              apiErr.nonRetryable = true;
            }
            throw apiErr;
          }

          if (
            !contentType.includes("text/event-stream") &&
            !contentType.includes("application/json")
          ) {
            const unavailableErr = new Error(t.connectionError) as Error & {
              nonRetryable?: boolean;
              statusCode?: number;
            };
            unavailableErr.statusCode = res.status;
            unavailableErr.nonRetryable = true;
            throw unavailableErr;
          }

          if (currentMode === "social" && contentType.includes("application/json")) {
            const json = (await res.json()) as {
              type: "social";
              data: SocialPayload;
              monthlyImageCount?: number;
            };
            if (typeof json.monthlyImageCount === "number") {
              syncMonthlyCountFromServer(json.monthlyImageCount);
            }
            const socialData = json.data;
            const readableText = [
              socialData.intro,
              ...socialData.captions.map(
                (c, i) => `${i + 1}. (${c.vibe})\n${c.text}\n${c.hashtags.join(" ")}`
              ),
            ].join("\n\n");

            updateConversationMessages(convId, (msgs) =>
              msgs.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, text: readableText, socialData, isRetrying: false, error: false }
                  : m
              )
            );
            void persistFinalReply(readableText);
            const updatedMem = recordVexsaMemoryTurn({
              userText: trimmed || loggedUserMessage,
              assistantText: readableText,
            });
            if (updatedMem.userName) {
              const resolvedName = user.name || updatedMem.userName;
              void ensureFirestoreCollectionsAndUser({
                userId: user.id || chatVisitorId,
                visitorId: chatVisitorId,
                name: resolvedName,
                email: user.email,
                phone: user.phone,
              }).catch(() => {});
            }
            isReturningVisitRef.current = false;
            callReplyToSpeak = readableText;
            succeeded = true;
            break;
          } else {
            const decoder = new TextDecoder();
            let buffer = "";
            let accumulated = "";
            let receivedImageUrl = false;
            let hasRenderedFirstChunk = false;
            let rafPending = false;
            let pendingRetryPrompt: string | null = null;
            let pendingRetryRatio: string | undefined;

            const flushTextUpdate = () => {
              rafPending = false;
              const snapshot = accumulated;
              updateConversationMessages(convId, (msgs) =>
                msgs.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, text: snapshot, isRetrying: false }
                    : m
                )
              );
            };

            const scheduleTextUpdate = () => {
              if (!hasRenderedFirstChunk) {
                hasRenderedFirstChunk = true;
                flushTextUpdate();
                return;
              }
              if (rafPending) return;
              rafPending = true;
              window.requestAnimationFrame(flushTextUpdate);
            };

            let nonRetryableImageError = false;

            const processEvents = (events: string[]) => {
              for (const event of events) {
                const lines = event.split(/\r?\n/);
                for (const line of lines) {
                  if (!line.startsWith("data: ")) continue;
                  const payloadRaw = line.slice(6).trim();
                  if (!payloadRaw) continue;
                  try {
                    const payload = JSON.parse(payloadRaw) as {
                      chunk?: string;
                      status?: string;
                      imageUrl?: string;
                      imagePrompt?: string;
                      imagePendingRetry?: boolean;
                      imageRetryPrompt?: string;
                      imageRetryAspectRatio?: string;
                      done?: boolean;
                      error?: string;
                      imageFailed?: boolean;
                      retryable?: boolean;
                    };
                    if (payload.imagePendingRetry) {
                      pendingRetryPrompt = payload.imageRetryPrompt || trimmed;
                      pendingRetryRatio = payload.imageRetryAspectRatio;
                      continue;
                    }
                    if (payload.error) {
                      if (payload.imageFailed) {
                        if (payload.retryable === false) {
                          nonRetryableImageError = true;
                          pendingRetryPrompt = null;
                          continue;
                        }
                        pendingRetryPrompt = trimmed;
                        continue;
                      }
                      throw new Error(payload.error);
                    }
                    if (payload.status === "generating_image") {
                      updateConversationMessages(convId, (msgs) =>
                        msgs.map((m) =>
                          m.id === assistantMsgId
                            ? {
                                ...m,
                                isRetrying: false,
                                isGeneratingImage: true,
                                imagePrompt: payload.imagePrompt,
                              }
                            : m
                        )
                      );
                    }
                    if (payload.chunk) {
                      accumulated += payload.chunk;
                      if (!payload.imageUrl) {
                        scheduleTextUpdate();
                      }
                    }
                    if (payload.imageUrl) {
                      receivedImageUrl = true;
                      const snapshot = accumulated;
                      updateConversationMessages(convId, (msgs) =>
                        msgs.map((m) =>
                          m.id === assistantMsgId
                            ? {
                                ...m,
                                text: snapshot,
                                imageUrl: payload.imageUrl,
                                imagePrompt: payload.imagePrompt ?? m.imagePrompt,
                                isGeneratingImage: false,
                                isRetrying: false,
                                imageCounted: false,
                              }
                            : m
                        )
                      );
                    }
                  } catch (parseErr) {
                    if (
                      parseErr instanceof Error &&
                      parseErr.message !== "Unexpected end of JSON input"
                    ) {
                      throw parseErr;
                    }
                  }
                }
              }
            };

            const reader = res.body?.getReader();
            if (reader) {
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const events = buffer.split(/\r?\n\r?\n/);
                buffer = events.pop() ?? "";
                processEvents(events);
              }
              if (buffer.trim()) {
                processEvents([buffer]);
              }
            } else {
              const rawText = await res.text();
              processEvents(rawText.split(/\r?\n\r?\n/));
            }

            if (accumulated.trim().length > 0) {
              flushTextUpdate();
            }

            if (nonRetryableImageError && !controller.signal.aborted) {
              countedAsImageError = true;
              updateConversationMessages(convId, (msgs) =>
                msgs.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        text: t.imageFailedRetry,
                        error: true,
                        isImageError: true,
                        isGeneratingImage: false,
                        isRetrying: false,
                        imageUrl: undefined,
                      }
                    : m
                )
              );
              void persistFinalReply(t.imageFailedRetry);
              break;
            }

            let retriedImageReplyText: string | null = null;

            if (pendingRetryPrompt && !controller.signal.aborted) {
              const retried = await requestImageWithSilentRetries({
                prompt: pendingRetryPrompt,
                aspectRatio: pendingRetryRatio,
                refImages: imagesToSend,
                signal: controller.signal,
              });
              if (retried?.requiresAuth) {
                clearAuthLocalState();
                return;
              }
              if (retried?.monthlyLimitReached) {
                countedAsImageError = true;
                updateConversationMessages(convId, (msgs) =>
                  msgs.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          text: t.monthlyImageLimitReached,
                          error: true,
                          isImageError: false,
                          isBusyError: false,
                          isGeneratingImage: false,
                          isRetrying: false,
                          imageUrl: undefined,
                        }
                      : m
                  )
                );
                void persistFinalReply(t.monthlyImageLimitReached);
                break;
              }
              if (retried?.imageUrl) {
                receivedImageUrl = true;
                const fallbackCaption = `${t.imageCreatedCaption}\n\n${t.askAnotherStyle}`;
                retriedImageReplyText =
                  accumulated || retried.caption || fallbackCaption;
                updateConversationMessages(convId, (msgs) =>
                  msgs.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          text: retriedImageReplyText ?? accumulated,
                          imageUrl: retried.imageUrl,
                          imagePrompt: retried.imagePrompt || pendingRetryPrompt || trimmed,
                          isGeneratingImage: false,
                          isRetrying: false,
                          imageCounted: false,
                        }
                      : m
                  )
                );
              } else {
                countedAsImageError = true;
                updateConversationMessages(convId, (msgs) =>
                  msgs.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          text: t.imageFailedRetry,
                          error: true,
                          isImageError: true,
                          isGeneratingImage: false,
                          isRetrying: false,
                          imageUrl: undefined,
                        }
                      : m
                  )
                );
                void persistFinalReply(t.imageFailedRetry);
                break;
              }
            }

            if (accumulated.trim().length === 0 && !receivedImageUrl) {
              throw new Error("Empty response from service");
            }

            const finalSavedReply =
              retriedImageReplyText ??
              (accumulated.trim() || (receivedImageUrl ? `[${t.imageOnlyTitle}]` : ""));
            void persistFinalReply(finalSavedReply);
            const updatedMem = recordVexsaMemoryTurn({
              userText: trimmed || loggedUserMessage,
              assistantText: finalSavedReply,
            });
            if (updatedMem.userName) {
              const resolvedName = user.name || updatedMem.userName;
              void ensureFirestoreCollectionsAndUser({
                userId: user.id || chatVisitorId,
                visitorId: chatVisitorId,
                name: resolvedName,
                email: user.email,
                phone: user.phone,
              }).catch(() => {});
            }
            isReturningVisitRef.current = false;
            callReplyToSpeak = retriedImageReplyText ?? accumulated.trim();

            succeeded = true;
            break;
          }
        } catch (attemptErr) {
          if ((attemptErr as Error).name === "AbortError" || controller.signal.aborted) {
            throw attemptErr;
          }
          const rawAttemptMsg = extractApiErrorMessage(attemptErr);
          console.error("[chat] Request failed:", {
            status: (attemptErr as { statusCode?: number })?.statusCode,
            error: rawAttemptMsg,
          });
          lastErrorMessage =
            rawAttemptMsg.includes("حصل مشكلة في الاتصال") ||
            rawAttemptMsg === t.connectionError
              ? rawAttemptMsg
              : t.connectionError;
          const isMonthlyLimitErr =
            attemptErr instanceof Error &&
            Boolean((attemptErr as Error & { isMonthlyLimit?: boolean }).isMonthlyLimit);
          if (isMonthlyLimitErr) {
            countedAsImageError = true;
            updateConversationMessages(convId, (msgs) =>
              msgs.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      text: t.monthlyImageLimitReached,
                      error: true,
                      isImageError: false,
                      isBusyError: false,
                      isRetrying: false,
                      isGeneratingImage: false,
                    }
                  : m
              )
            );
            void persistFinalReply(t.monthlyImageLimitReached);
            break;
          }
          const isNonRetryable =
            (attemptErr instanceof Error &&
              Boolean((attemptErr as Error & { nonRetryable?: boolean }).nonRetryable)) ||
            isNonRetryableApiError(attemptErr);
          if (isNonRetryable || retryAttempt >= MAX_CHAT_RETRIES) {
            break;
          }
          updateConversationMessages(convId, (msgs) =>
            msgs.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    text: "",
                    error: false,
                    isRetrying: true,
                    isGeneratingImage: false,
                  }
                : m
            )
          );
        }
      }

      if (succeeded) {
        if (imagesToSend.length > 0) {
          incrementImageUsage(imagesToSend.length);
        }
      } else if (!countedAsImageError && !controller.signal.aborted) {
        const realErrorText = lastErrorMessage || t.connectionError;
        updateConversationMessages(convId, (msgs) =>
          msgs.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  text: realErrorText,
                  socialData: undefined,
                  error: true,
                  isImageError: false,
                  isBusyError: false,
                  isRetrying: false,
                  isGeneratingImage: false,
                }
              : m
          )
        );
        void persistFinalReply(realErrorText);
        if (!callReplyToSpeak) {
          callReplyToSpeak = realErrorText;
        }
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      console.error("[chat] Unexpected error:", extractApiErrorMessage(err));
      updateConversationMessages(convId, (msgs) =>
        msgs.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                text: t.connectionError,
                socialData: undefined,
                error: true,
                isImageError: false,
                isBusyError: false,
                isRetrying: false,
                isGeneratingImage: false,
              }
            : m
        )
      );
      void persistFinalReply(t.connectionError);
      if (!callReplyToSpeak) {
        callReplyToSpeak = t.connectionError;
      }
    } finally {
      setIsLoading(false);
      isLoadingRef.current = false;
      sendingVoiceTurnRef.current = false;
      abortControllerRef.current = null;

      if (inCallRef.current) {
        if (callReplyToSpeak) {
          stopCallRecognition();
          setIsCallSpeaking(true);
          speakFromRobotFace(callReplyToSpeak, trimmed, () => {
            setIsCallSpeaking(false);
            if (inCallRef.current && !isLoadingRef.current) {
              startCallListening();
            }
          });
        } else if (!controller.signal.aborted) {
          startCallListening();
        }
      } else if (
        callReplyToSpeak &&
        !controller.signal.aborted &&
        (voiceReplyEnabledRef.current || Boolean(customAudio))
      ) {
        const replySnapshot = callReplyToSpeak;
        const promptSnapshot = trimmed;
        window.setTimeout(() => {
          speakFromRobotFace(replySnapshot, promptSnapshot);
        }, 20);
      }
    }
  };
  sendMessageRef.current = sendMessage;

  const handleAskImageSubject = useCallback(() => {
    if (isLoading || isProcessingImage || !user) return;
    if (loadImageCount() >= MAX_MONTHLY_IMAGES) {
      setUsedImages(loadImageCount());
      return;
    }
    const currentMode = activeMode;
    let convId = activeIdsByMode[currentMode];
    const askMsg: Message = {
      id: createId(),
      role: "model",
      text: t.askImageSubject,
      createdAt: Date.now(),
    };
    if (!convId || !conversations.some((c) => c.id === convId)) {
      convId = createId();
      const newConv: Conversation = {
        id: convId,
        mode: currentMode,
        title: t.generateImage,
        messages: [askMsg],
        updatedAt: Date.now(),
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveIdsByMode((prev) => ({ ...prev, [currentMode]: convId! }));
    } else {
      updateConversationMessages(convId, (msgs) => [...msgs, askMsg]);
    }
  }, [activeIdsByMode, activeMode, conversations, isLoading, isProcessingImage, t.askImageSubject, t.generateImage, user]);

  const generateImage = async (
    customPrompt: string,
    customImages?: MessageImage[]
  ) => {
    if (!user) {
      clearAuthLocalState();
      return;
    }

    const trimmed = customPrompt.trim();
    const refImages = customImages !== undefined ? customImages : attachedImages;
    if ((!trimmed && refImages.length === 0) || isLoading || isProcessingImage) return;
    const latestImgUsed = loadImageCount();
    if (
      latestImgUsed >= MAX_MONTHLY_IMAGES ||
      latestImgUsed + refImages.length + 1 > MAX_MONTHLY_IMAGES
    ) {
      setUsedImages(latestImgUsed);
      setAttachError(t.monthlyImageLimitReached);
      return;
    }

    const currentMode = activeMode;
    let convId = activeIdsByMode[currentMode];

    const userMessage: Message = {
      id: createId(),
      role: "user",
      text: trimmed,
      ...(refImages[0] ? { image: refImages[0] } : {}),
      ...(refImages.length > 0 ? { images: refImages } : {}),
      createdAt: Date.now(),
    };

    const assistantMsgId = createId();
    const placeholderAssistant: Message = {
      id: assistantMsgId,
      role: "model",
      text: "",
      isGeneratingImage: true,
      createdAt: Date.now(),
    };

    const chatVisitorId = visitorId || getVisitorSessionId();
    const loggedUserMessage =
      trimmed || (refImages.length > 0 ? `[${t.imageOnlyTitle}]` : "");

    if (!convId || !conversations.some((c) => c.id === convId)) {
      convId = createId();
      const shortTitle = trimmed
        ? trimmed.length > 36
          ? `${trimmed.slice(0, 36)}...`
          : trimmed
        : t.imageOnlyTitle;
      const newConv: Conversation = {
        id: convId,
        mode: currentMode,
        title: shortTitle,
        messages: [userMessage, placeholderAssistant],
        updatedAt: Date.now(),
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveIdsByMode((prev) => ({ ...prev, [currentMode]: convId! }));
    } else {
      updateConversationMessages(convId, (msgs) => [
        ...msgs,
        userMessage,
        placeholderAssistant,
      ]);
    }

    const imageUserFirestorePromise = saveMessageToFirestore({
      userId: user.id || chatVisitorId,
      visitorId: chatVisitorId,
      userName: user.name || loadVexsaMemory().userName || "Guest",
      userEmail: user.email,
      role: "user",
      text: loggedUserMessage,
      mode: "image",
      conversationId: convId,
      clientMessageId: userMessage.id,
      timestamp: userMessage.createdAt,
    }).catch(() => {});

    const persistImageFinalReply = async (botReply: string, targetConvId?: string | null) => {
      await imageUserFirestorePromise;
      try {
        await saveMessageToFirestore({
          userId: user.id || chatVisitorId,
          visitorId: chatVisitorId,
          userName: user.name || loadVexsaMemory().userName || "Guest",
          userEmail: user.email,
          role: "model",
          text: botReply,
          mode: "image",
          conversationId: targetConvId ?? undefined,
          clientMessageId: assistantMsgId,
          timestamp: Math.max(Date.now(), userMessage.createdAt + 1),
        });
      } catch {
        // Silently ignore on public UI
      }
    };

    if (customImages === undefined) {
      setAttachedImages([]);
      setAttachError(null);
    }
    setIsLoading(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, 90_000);

    try {
      const result = await requestImageWithSilentRetries({
        prompt: trimmed,
        refImages,
        signal: controller.signal,
      });

      if (result?.requiresAuth) {
        clearAuthLocalState();
        return;
      }

      if (result?.monthlyLimitReached) {
        updateConversationMessages(convId, (msgs) =>
          msgs.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  text: t.monthlyImageLimitReached,
                  error: true,
                  isImageError: false,
                  isBusyError: false,
                  isGeneratingImage: false,
                  imageUrl: undefined,
                }
              : m
          )
        );
        void persistImageFinalReply(t.monthlyImageLimitReached, convId);
      } else if (result?.needsSubject) {
        const subjectReply = result.message || t.askImageSubject;
        updateConversationMessages(convId, (msgs) =>
          msgs.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  text: subjectReply,
                  isGeneratingImage: false,
                  error: false,
                }
              : m
          )
        );
        void persistImageFinalReply(subjectReply, convId);
        if (voiceReplyEnabledRef.current && !controller.signal.aborted) {
          speakFromRobotFace(subjectReply, trimmed);
        }
      } else if (result?.imageUrl) {
        if (refImages.length > 0) {
          incrementImageUsage(refImages.length);
        }
        const fallbackCaption = `${t.imageCreatedCaption}\n\n${t.askAnotherStyle}`;
        const finalImgReply = result.caption || fallbackCaption;

        updateConversationMessages(convId, (msgs) =>
          msgs.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  text: finalImgReply,
                  imageUrl: result.imageUrl,
                  imagePrompt: result.imagePrompt || trimmed,
                  isGeneratingImage: false,
                  imageCounted: false,
                }
              : m
          )
        );
        void persistImageFinalReply(finalImgReply, convId);
        if (!controller.signal.aborted) {
          speakFromRobotFace(finalImgReply, trimmed);
        }
      } else if (!controller.signal.aborted) {
        updateConversationMessages(convId, (msgs) =>
          msgs.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  text: t.imageFailedRetry,
                  error: true,
                  isImageError: true,
                  isGeneratingImage: false,
                  imageUrl: undefined,
                }
              : m
          )
        );
        void persistImageFinalReply(t.imageFailedRetry, convId);
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  const handleRetryLast = (targetAssistantId?: string) => {
    if (!activeConversation || isLoading || !user) return;
    const msgs = activeConversation.messages;
    const targetIdx = targetAssistantId
      ? msgs.findIndex((m) => m.id === targetAssistantId)
      : msgs.length - 1;
    if (targetIdx < 0) return;

    const targetMsg = msgs[targetIdx];
    const shouldRetryAsImage = Boolean(targetMsg?.isImageError || targetMsg?.isGeneratingImage);

    let userIdx = -1;
    for (let i = targetIdx - 1; i >= 0; i--) {
      if (msgs[i].role === "user") {
        userIdx = i;
        break;
      }
    }
    if (userIdx < 0) return;
    const lastUserMsg = msgs[userIdx];

    const retryImages =
      lastUserMsg.images && lastUserMsg.images.length > 0
        ? lastUserMsg.images
        : lastUserMsg.image
          ? [lastUserMsg.image]
          : [];

    if (composerInput.trim() === lastUserMsg.text.trim()) {
      setComposerInput("");
    }
    const remaining = msgs.filter((_, idx) => idx !== targetIdx && idx !== userIdx);
    updateConversationMessages(activeConversation.id, () => remaining);
    if (shouldRetryAsImage) {
      void generateImage(lastUserMsg.text, retryImages);
    } else {
      void sendMessage(lastUserMsg.text, retryImages, lastUserMsg.audio, remaining);
    }
  };

  const routeFallback = <div className="w-surface min-h-[100dvh] w-full" />;

  if (activePage === "not-found") {
    return (
      <div
        dir="ltr"
        className="w-surface min-h-[100dvh] w-full flex flex-col items-center justify-center px-6 text-center"
      >
        <div className="max-w-md space-y-4">
          <h1 className="font-display text-5xl font-extrabold text-[#000000] dark:text-[#FFFFFF]">
            404
          </h1>
          <p className="w-muted text-base leading-relaxed">
            This page does not exist or has been removed.
          </p>
          <button
            type="button"
            onClick={goHomePage}
            className="w-btn-primary inline-flex items-center justify-center rounded-2xl px-6 py-3 text-sm font-bold cursor-pointer"
          >
            Go to Vexsa AI
          </button>
        </div>
      </div>
    );
  }

  if (activePage === "apk") {
    return <ApkDownloadView />;
  }

  if (activePage === "admin-haya") {
    return (
      <Suspense fallback={routeFallback}>
        <HayaAdminView />
      </Suspense>
    );
  }

  if (activePage === "admin") {
    return (
      <Suspense fallback={routeFallback}>
        <AdminView
          currentUser={user}
          getAuthHeaders={getFreshAuthHeaders}
          theme={theme}
          onToggleTheme={toggleTheme}
          onBackHome={goHomePage}
        />
      </Suspense>
    );
  }

  if (activePage === "about") {
    return (
      <Suspense fallback={routeFallback}>
        <AboutUsView
          onBackHome={goHomePage}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </Suspense>
    );
  }

  if (activePage === "privacy") {
    return (
      <Suspense fallback={routeFallback}>
        <PrivacyPolicyView
          onBackHome={goHomePage}
          onOpenContact={openContactPage}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </Suspense>
    );
  }

  if (activePage === "disclaimer") {
    return (
      <Suspense fallback={routeFallback}>
        <DisclaimerView
          language={language}
          onBackHome={goHomePage}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </Suspense>
    );
  }

  if (activePage === "contact") {
    return (
      <Suspense fallback={routeFallback}>
        <ContactUsView
          onBackHome={goHomePage}
          defaultName={user?.name ?? ""}
          defaultPhone={user?.phone ?? ""}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </Suspense>
    );
  }

  if (activePage === "terms") {
    return (
      <Suspense fallback={routeFallback}>
        <TermsView
          onBackHome={goHomePage}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </Suspense>
    );
  }

  if (activePage === "terms-of-use") {
    return (
      <Suspense fallback={routeFallback}>
        <TermsOfUseView
          onBackHome={goHomePage}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </Suspense>
    );
  }

  if (activePage === "blog") {
    return (
      <Suspense fallback={routeFallback}>
        <BlogView
          selectedSlug={blogSlug}
          onSelectPost={(slug) => openBlogPage(slug)}
          onBackHome={goHomePage}
          theme={theme}
          themePreference={themePreference}
          onToggleTheme={toggleTheme}
        />
      </Suspense>
    );
  }

  if (!user) {
    if (showSplashCover) {
      return (
        <SplashCoverView
          language={language}
          onContinue={() => setShowSplashCover(false)}
          onOpenDisclaimer={openDisclaimerPage}
        />
      );
    }
    return (
      <LoginView
        language={language}
        onOpenDisclaimer={openDisclaimerPage}
        theme={theme}
        themePreference={themePreference}
        onToggleTheme={toggleTheme}
        onAuthSuccess={(profile, token) => {
          setShowSplashCover(false);
          handleAuthSuccess(profile, token);
        }}
      />
    );
  }

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      style={{
        top: `${viewportTop}px`,
        bottom: `${viewportBottom}px`,
      }}
      className="fixed inset-x-0 w-full flex flex-col overflow-hidden w-surface"
    >
      {/* Hamburger Side Menu */}
      <Sidebar
        conversations={conversations}
        activeId={activeConversationId}
        activeMode={activeMode}
        language={language}
        userName={user?.name}
        isOpen={sidebarOpen}
        topOffset={headerHeight}
        onClose={handleCloseSidebar}
        onSelectConversation={handleSelectConversation}
        onNewChat={handleNewChat}
        onSelectSuggestion={(promptText) => {
          void sendMessage(promptText);
        }}
        onDeleteConversation={handleDeleteConversation}
        onLogout={handleLogout}
        onOpenAbout={openAboutPage}
        onOpenPrivacy={openPrivacyPage}
        onOpenDisclaimer={openDisclaimerPage}
        onOpenTermsOfUse={openTermsOfUsePage}
        onOpenContact={openContactPage}
        onOpenBlog={() => openBlogPage(null)}
        onOpenBlogPost={(slug) => openBlogPage(slug)}
        themePreference={themePreference}
        onSelectThemePreference={setThemePreference}
        selectedVoice={selectedVoice}
        onSelectVoice={handleSelectVoice}
        speechLangPref={speechLangPref}
        onSelectSpeechLangPref={handleSelectSpeechLangPref}
        alwaysOn={alwaysOnEnabled}
        onToggleAlwaysOn={handleToggleAlwaysOn}
      />

      {/* Compact Header Bar fixed at top of chat stack */}
      <header
          ref={headerRef}
          dir={isRtl ? "rtl" : "ltr"}
          className="w-header w-full shrink-0 border-b pt-safe"
        >
          <div className="w-full max-w-none ps-[max(0.375rem,env(safe-area-inset-left))] pe-[max(0.375rem,env(safe-area-inset-right))] min-[375px]:ps-[max(0.625rem,env(safe-area-inset-left))] min-[375px]:pe-[max(0.625rem,env(safe-area-inset-right))] sm:px-4 h-[54px] sm:h-[58px] flex items-center justify-between gap-1 sm:gap-3">
            {/* Start Controls: Menu + Language + (New on md+) */}
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <button
                type="button"
                data-wameed-menu-toggle="true"
                onClick={handleToggleSidebar}
                onDoubleClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                style={{ zIndex: 9999 }}
                aria-label={sidebarOpen ? t.closeMenu : t.openMenu}
                aria-expanded={sidebarOpen}
                className="w-btn-secondary relative z-[9999] pointer-events-auto touch-manipulation select-none flex items-center justify-center w-8 h-8 min-[375px]:w-9 min-[375px]:h-9 sm:w-10 sm:h-10 rounded-full cursor-pointer shrink-0 transition-colors"
              >
                <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleNewChat(activeMode)}
                  aria-label={t.newShort}
                  className={`w-btn-secondary hidden md:inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 h-10 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    sidebarOpen ? "pointer-events-none select-none" : ""
                  }`}
                >
                  <SquarePen className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.newShort}</span>
                </button>
              )}
            </div>

            {/* Centered App Brand */}
            <button
              type="button"
              onClick={() => {
                goHomePage();
                handleNewChat(activeMode);
              }}
              className={`min-w-0 flex items-center justify-center gap-1 sm:gap-1.5 px-1 py-1 cursor-pointer ${
                sidebarOpen ? "pointer-events-none" : ""
              }`}
            >
              <span className="w-6 h-6 sm:w-8 sm:h-8 rounded-full overflow-hidden bg-[#000000] ring-1 ring-purple-500/25 flex items-center justify-center shrink-0">
                <img src="/pwa-192x192.png" alt="Vexsa AI" className="w-full h-full object-cover" />
              </span>
              <span
                dir="ltr"
                className="font-display text-xs min-[375px]:text-sm sm:text-xl font-extrabold tracking-tight text-[var(--w-text)] whitespace-nowrap truncate"
              >
                {t.brandName}
              </span>
            </button>

            {/* End Controls: Theme Toggle + Install App + Logout */}
            <div
              className={`flex items-center gap-1 sm:gap-2 shrink-0 ${
                sidebarOpen ? "pointer-events-none select-none" : ""
              }`}
            >
              <button
                type="button"
                onClick={handlePressRobotFace}
                aria-pressed={!isSpeakerMuted && voiceReplyEnabled}
                aria-label={
                  isRobotSpeaking || isVoiceLoading
                    ? t.stopVoiceBtnLabel
                    : t.playVoiceAria
                }
                title={
                  isRobotSpeaking || isVoiceLoading
                    ? t.stopVoiceBtnLabel
                    : t.voiceReplyOn
                }
                className={`w-btn-secondary inline-flex items-center justify-center rounded-full w-8 h-8 min-[375px]:w-9 min-[375px]:h-9 sm:w-10 sm:h-10 cursor-pointer shrink-0 transition-colors touch-manipulation ${
                  isRobotSpeaking
                    ? "ring-2 ring-purple-500 bg-purple-500/15 text-purple-600 dark:text-purple-400"
                    : !isSpeakerMuted && voiceReplyEnabled
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/40"
                      : "text-red-500"
                }`}
              >
                {isVoiceLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : isSpeakerMuted || !voiceReplyEnabled ? (
                  <VolumeX className="w-4 h-4 text-red-500 shrink-0" />
                ) : isRobotSpeaking ? (
                  <Volume2 className="w-4 h-4 animate-pulse shrink-0" />
                ) : (
                  <Volume2 className="w-4 h-4 shrink-0" />
                )}
              </button>
              <a
                href="/blog"
                aria-label={t.blog}
                title={t.blog}
                className="w-btn-secondary inline-flex items-center justify-center gap-1 rounded-full font-bold text-xs w-8 h-8 min-[375px]:w-9 min-[375px]:h-9 sm:w-auto sm:px-3 sm:h-10 cursor-pointer whitespace-nowrap shrink-0 transition-colors touch-manipulation"
              >
                <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden sm:inline">{t.blog}</span>
              </a>
              <ThemeToggleButton
                theme={theme}
                preference={themePreference}
                onToggle={toggleTheme}
                language={language}
              />
              <PWAInstallButton language={language} variant="header" />
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(true)}
                aria-label={t.logoutBtn}
                title={t.logoutBtn}
                className="w-btn-secondary inline-flex items-center justify-center gap-1.5 rounded-full font-bold text-xs sm:text-sm w-8 h-8 min-[375px]:w-9 min-[375px]:h-9 sm:w-10 sm:h-10 lg:w-auto lg:px-3.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors touch-manipulation"
              >
                <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden lg:inline">{t.logoutBtn}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Rectangular Robot Face at the top of the Vexsa page */}
        <VexsaRobotFace
          isSpeaking={isRobotSpeaking}
          isVoiceLoading={isVoiceLoading}
          isThinking={isLoading && !isRobotSpeaking}
          hasReply={Boolean(latestAssistantReply)}
          speechBlocked={speechBlocked}
          speechError={speechError}
          language={language}
          compact={
            isKeyboardOpen ||
            (viewportAvailableHeight !== null && viewportAvailableHeight < 500)
          }
          ultraCompact={Boolean(
            viewportAvailableHeight !== null && viewportAvailableHeight < 340
          )}
          alwaysOn={alwaysOnEnabled}
          onToggleAlwaysOn={handleToggleAlwaysOn}
          onPressFace={handlePressRobotFace}
        />

        {/* BLOCK 2 - MIDDLE: Independently Scrollable Chat Messages Area */}
        <main
          ref={scrollContainerRef}
          dir={isRtl ? "rtl" : "ltr"}
          className={`chat-touch-scroll flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden w-surface ps-[max(0.75rem,env(safe-area-inset-left))] pe-[max(0.75rem,env(safe-area-inset-right))] pt-4 pb-6 sm:px-5 sm:py-5 ${
            sidebarOpen ? "pointer-events-none select-none" : ""
          }`}
        >
          {messages.length === 0 ? (
            <div className="w-full flex flex-col items-center justify-start gap-5">
              <div className="w-full max-w-3xl mx-auto">
                <AdSenseBanner placement="header" />
              </div>

              <div className="w-full max-w-none flex flex-col items-center text-center">
                <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[var(--w-text)] tracking-tight text-balance leading-tight">
                  {t.welcomeTitle}
                </h1>

                <p className="w-muted mt-1.5 text-sm sm:text-lg font-medium w-full max-w-none leading-relaxed">
                  {t.brandTagline}
                </p>
              </div>

              <div className="w-full">
                <ShopWithMyCodes />
              </div>

              <div className="w-full max-w-3xl mx-auto pt-1">
                <AdSenseBanner placement="footer" />
              </div>

              <footer className="mt-4 w-full max-w-none flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs w-muted">
                <a
                  href="/about"
                  className="hover:underline underline-offset-4 cursor-pointer py-1"
                >
                  {t.aboutUs}
                </a>
                <a
                  href="/blog"
                  className="hover:underline underline-offset-4 cursor-pointer py-1"
                >
                  {t.blog}
                </a>
                <button
                  type="button"
                  onClick={openPrivacyPage}
                  className="hover:underline underline-offset-4 cursor-pointer py-1"
                >
                  {t.privacyPolicy}
                </button>
                <button
                  type="button"
                  onClick={openDisclaimerPage}
                  className="hover:underline underline-offset-4 cursor-pointer py-1"
                >
                  {t.disclaimer}
                </button>
                <button
                  type="button"
                  onClick={openTermsOfUsePage}
                  className="hover:underline underline-offset-4 cursor-pointer py-1"
                >
                  {t.termsOfUse}
                </button>
                <button
                  type="button"
                  onClick={openContactPage}
                  className="hover:underline underline-offset-4 cursor-pointer py-1"
                >
                  {t.contactUs}
                </button>
              </footer>
            </div>
          ) : (
            <div className="w-full max-w-none flex flex-col gap-3">
              {messages.map((msg, idx) => {
                const isUser = msg.role === "user";
                const isLastAssistantLoading =
                  isLoading && idx === messages.length - 1 && !isUser;

                if (isUser) {
                  const userImages =
                    msg.images && msg.images.length > 0
                      ? msg.images
                      : msg.image
                        ? [msg.image]
                        : [];
                  const maxMessageThumbs = 5;
                  const visibleMsgThumbs = userImages.slice(0, maxMessageThumbs);
                  const hiddenMsgCount = Math.max(0, userImages.length - maxMessageThumbs);

                  return (
                    <React.Fragment key={msg.id}>
                      <div data-msg-id={msg.id} className="w-full flex justify-start min-w-0">
                        <div className="w-bubble-user min-w-0 max-w-[90%] sm:max-w-[80%] overflow-hidden rounded-3xl rounded-se-md p-3 sm:p-3.5 text-[15px] sm:text-base font-medium leading-[1.65] whitespace-pre-wrap [overflow-wrap:anywhere] space-y-2 shadow-sm">
                          {userImages.length === 1 && (
                            <button
                              type="button"
                              onClick={() => setLightboxImageUrl(userImages[0].dataUrl)}
                              aria-label={t.viewFullImage}
                              className="w-surface block w-full max-w-full overflow-hidden rounded-2xl cursor-zoom-in"
                            >
                              <img
                                src={userImages[0].dataUrl}
                                alt={t.sentImageAlt}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="block w-full max-w-full h-auto rounded-2xl max-h-72 object-contain"
                              />
                            </button>
                          )}

                          {userImages.length > 1 && (
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-xs font-bold opacity-90 px-0.5">
                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <Images className="w-3.5 h-3.5 shrink-0" />
                                  <span>{t.imagesCountLabel(userImages.length)}</span>
                                </span>
                                {hiddenMsgCount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setMessageGalleryImages(userImages)}
                                    className="underline underline-offset-2 opacity-95 cursor-pointer"
                                  >
                                    {t.viewAllImages}
                                  </button>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
                                {visibleMsgThumbs.map((img, imgIdx) => (
                                  <button
                                    key={imgIdx}
                                    type="button"
                                    onClick={() => setLightboxImageUrl(img.dataUrl)}
                                    aria-label={t.viewFullImage}
                                    className="w-surface shrink-0 overflow-hidden rounded-xl border border-[var(--w-border)] cursor-zoom-in"
                                  >
                                    <img
                                      src={img.dataUrl}
                                      alt={`${t.sentImageAlt} ${imgIdx + 1}`}
                                      loading="lazy"
                                      decoding="async"
                                      referrerPolicy="no-referrer"
                                      className="block h-12 w-12 object-cover"
                                    />
                                  </button>
                                ))}
                                {hiddenMsgCount > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setMessageGalleryImages(userImages)}
                                    aria-label={t.viewAllImages}
                                    className="w-card h-12 min-w-[48px] px-2 shrink-0 rounded-xl border text-xs font-extrabold tabular-nums flex items-center justify-center cursor-pointer"
                                  >
                                    +{hiddenMsgCount}
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {msg.audio && (
                            <VoiceMessagePlayer
                              audio={msg.audio}
                              playLabel={t.playVoiceMessage}
                              pauseLabel={t.pauseVoiceMessage}
                            />
                          )}

                          {msg.text && (
                            <div dir="auto" className="px-1.5 py-0.5 [unicode-bidi:plaintext] [overflow-wrap:anywhere]">
                              {msg.text}
                            </div>
                          )}
                        </div>
                      </div>
                    </React.Fragment>
                  );
                }

                const trimmedAssistantText = (msg.text || "").trim();
                const errorDisplayText = msg.isImageError
                  ? t.imageFailedRetry
                  : trimmedAssistantText;
                const showTypingBubble =
                  isLastAssistantLoading &&
                  !trimmedAssistantText &&
                  !msg.error &&
                  !msg.isGeneratingImage;

                if (
                  !msg.error &&
                  !msg.isGeneratingImage &&
                  !msg.socialData &&
                  !(msg.imageUrl && activeConversation) &&
                  !trimmedAssistantText &&
                  !showTypingBubble
                ) {
                  return null;
                }

                const prevUserPrompt = (() => {
                  for (let j = idx - 1; j >= 0; j--) {
                    if (messages[j]?.role === "user" && messages[j]?.text?.trim()) {
                      return messages[j].text.trim();
                    }
                  }
                  return latestUserMessageText || lastUserPromptForSpeechRef.current;
                })();

                return (
                  <React.Fragment key={msg.id}>
                    <div data-msg-id={msg.id} className="w-full flex items-end justify-end gap-2 min-w-0">
                      <div className="min-w-0 max-w-[88%] sm:max-w-[78%] overflow-hidden space-y-2">
                        {msg.error ? (
                          <div
                            className={`rounded-3xl rounded-es-md p-4 text-sm space-y-3 max-w-full overflow-hidden [overflow-wrap:anywhere] ${
                              msg.isImageError
                                ? "w-danger-btn"
                                : "w-card border"
                            }`}
                          >
                            <p dir="auto" className="leading-relaxed font-medium [unicode-bidi:plaintext]">{errorDisplayText}</p>
                            {msg.text !== t.monthlyImageLimitReached && (
                              <button
                                type="button"
                                onClick={() => {
                                  unlockSpeechSynthesis();
                                  handleRetryLast(msg.id);
                                }}
                                className="w-btn-primary inline-flex items-center gap-1.5 rounded-full font-bold text-xs px-4 py-2 min-h-[42px] cursor-pointer"
                              >
                                <RotateCcw className="w-4 h-4" />
                                <span>{msg.isImageError ? t.retryBtn : t.tryAgain}</span>
                              </button>
                            )}
                          </div>
                        ) : msg.isGeneratingImage && !msg.imageUrl ? (
                          <div className="w-bubble-assistant inline-flex items-center gap-2.5 rounded-3xl rounded-es-md px-4 py-3 text-sm font-medium max-w-full">
                            <Loader2 className="w-4 h-4 animate-spin text-[var(--w-text)] shrink-0" />
                            <span>{t.generatingImageSimple}</span>
                          </div>
                        ) : showTypingBubble ? (
                          <div
                            aria-label={t.typing}
                            className="w-bubble-assistant inline-flex items-center gap-1.5 rounded-2xl rounded-es-md px-4 py-3.5 shadow-sm"
                          >
                            <span className="w-2 h-2 rounded-full bg-[var(--w-text-muted)] animate-bounce [animation-delay:0ms]" />
                            <span className="w-2 h-2 rounded-full bg-[var(--w-text-muted)] animate-bounce [animation-delay:150ms]" />
                            <span className="w-2 h-2 rounded-full bg-[var(--w-text-muted)] animate-bounce [animation-delay:300ms]" />
                          </div>
                        ) : msg.socialData ? (
                          <SocialCaptionsView data={msg.socialData} language={language} />
                        ) : msg.imageUrl && activeConversation ? (
                          <GeneratedImageCard
                            imageUrl={msg.imageUrl}
                            prompt={msg.imagePrompt}
                            language={language}
                            onImageLoaded={
                              msg.imageCounted === false
                                ? () => handleGeneratedImageAppeared(activeConversation.id, msg.id)
                                : undefined
                            }
                            onImageError={() =>
                              handleGeneratedImageFailed(activeConversation.id, msg.id)
                            }
                          />
                        ) : trimmedAssistantText ? (
                          <div className="w-bubble-assistant text-[var(--w-assistant-text)] min-w-0 max-w-full overflow-hidden rounded-2xl rounded-es-md px-3.5 sm:px-4 py-3 shadow-sm flex flex-col gap-2">
                            <div dir="auto" className="w-full min-w-0 max-w-full text-[15px] leading-[1.65] text-[var(--w-assistant-text)] [overflow-wrap:anywhere]">
                              <MarkdownRenderer
                                content={trimmedAssistantText}
                                language={language}
                                copyLabel={t.copy}
                                copiedLabel={t.copied}
                              />
                            </div>
                            {!isLastAssistantLoading && (
                              <div className="flex items-center justify-between gap-2 border-t border-[var(--w-border)] pt-1.5">
                                <span className="text-[11px] font-medium text-[var(--w-text-muted)] truncate">
                                  {voiceUsedByReply[trimmedAssistantText] || ""}
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                {isVoiceLoading && lastVoiceReply === trimmedAssistantText ? (
                                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--w-text-muted)]">
                                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                    <span>{t.voiceLoadingLabel}</span>
                                  </span>
                                ) : (speechError || speechBlocked) && lastVoiceReply === trimmedAssistantText ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      unlockSpeechSynthesis(true);
                                      speakFromRobotFace(trimmedAssistantText, prevUserPrompt);
                                    }}
                                    className="text-[11px] font-medium text-[var(--w-text-muted)] hover:text-[var(--w-text)] cursor-pointer touch-manipulation"
                                  >
                                    {t.tapToPlayLabel}
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const isThisActive =
                                      lastVoiceReply === trimmedAssistantText &&
                                      (isVoiceLoading || isRobotSpeaking);
                                    if (isThisActive) {
                                      stopRobotSpeech();
                                      return;
                                    }
                                    unlockSpeechSynthesis(true);
                                    speakFromRobotFace(trimmedAssistantText, prevUserPrompt);
                                  }}
                                  aria-label={
                                    lastVoiceReply === trimmedAssistantText &&
                                    (isVoiceLoading || isRobotSpeaking)
                                      ? t.stopVoiceBtnLabel
                                      : t.playVoiceAria
                                  }
                                  title={
                                    lastVoiceReply === trimmedAssistantText &&
                                    (isVoiceLoading || isRobotSpeaking)
                                      ? t.stopVoiceBtnLabel
                                      : t.playVoiceAria
                                  }
                                  className="w-btn-secondary inline-flex items-center justify-center w-8 h-8 rounded-full cursor-pointer transition-colors touch-manipulation shrink-0"
                                >
                                  {isVoiceLoading && lastVoiceReply === trimmedAssistantText ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : isRobotSpeaking && lastVoiceReply === trimmedAssistantText ? (
                                    <VolumeX className="w-4 h-4 text-red-500" />
                                  ) : (
                                    <Volume2 className="w-4 h-4" />
                                  )}
                                </button>
                                </div>
                              </div>
                            )}
                          </div>
                        ) : null}
                      </div>

                      <img
                        src={VEXSA_AVATAR_SRC}
                        alt="Vexsa"
                        className="w-7 h-7 rounded-full object-cover object-[50%_28%] border border-[var(--w-border)] shrink-0 mb-1 select-none"
                      />
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </main>

        {/* BLOCK 3 - BOTTOM: Standalone Input Bar fixed at bottom of vertical stack, never overlapping messages */}
        <footer
          dir={isRtl ? "rtl" : "ltr"}
          className={`shrink-0 z-20 w-full w-header border-t ps-[max(0.625rem,env(safe-area-inset-left))] pe-[max(0.625rem,env(safe-area-inset-right))] sm:px-4 pt-2 ${
            isKeyboardOpen ? "pb-2" : "pb-[max(0.5rem,env(safe-area-inset-bottom))]"
          } ${sidebarOpen ? "pointer-events-none select-none" : ""}`}
        >
          <OfflineIndicator language={language} />

          <div className="w-full space-y-2">
            {isMonthlyImageLimitReached && (
              <div
                role="alert"
                className="w-card w-full max-w-none rounded-2xl border px-3 sm:px-4 py-2.5 flex items-center gap-2 text-xs sm:text-sm font-bold"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 text-[#000000] dark:text-[#FFFFFF]" />
                <span>{t.monthlyImageLimitReached}</span>
              </div>
            )}

            <ChatComposer
              value={composerInput}
              onValueChange={setComposerInput}
              placeholder={modeMeta.placeholder}
              isLoading={isLoading}
              isProcessingImage={isProcessingImage}
              isMonthlyImageLimitReached={isMonthlyImageLimitReached}
              usedImages={usedImages}
              attachedImages={attachedImages}
              maxAttachedImages={MAX_MONTHLY_IMAGES}
              attachError={attachError}
              t={t}
              onAttachFiles={(files) => void handleAttachFiles(files)}
              onRemoveAttachedImage={handleRemoveAttachedImage}
              onClearAttachedImages={handleClearAttachedImages}
              onDismissAttachError={handleDismissAttachError}
              onSend={(text) => {
                unlockSpeechSynthesis(true);
                void sendMessage(text);
              }}
              onGenerateImage={(prompt) => {
                unlockSpeechSynthesis(true);
                void generateImage(prompt);
              }}
              onEnhancePhoto={() => {
                unlockSpeechSynthesis(true);
                void generateImage(t.enhancePhotoDefaultPrompt, attachedImages);
              }}
              onAskImageSubject={handleAskImageSubject}
              inCall={inCall}
              isRecording={isRecording}
              onToggleCall={handleToggleCall}
              onToggleRecording={() => void handleToggleRecording()}
            />

            {messages.length > 0 && (
              <div className="text-center pt-0.5">
                <button
                  type="button"
                  onClick={openDisclaimerPage}
                  className="w-muted text-[11px] font-medium hover:underline underline-offset-4 cursor-pointer"
                >
                  {t.disclaimer}
                </button>
              </div>
            )}
          </div>
        </footer>

      {/* Header Logout Confirmation Dialog */}
      {logoutConfirmOpen && (
        <div
          dir={isRtl ? "rtl" : "ltr"}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="wameed-header-logout-confirm-title"
          onClick={() => setLogoutConfirmOpen(false)}
          className="fixed inset-0 z-[10010] flex items-center justify-center bg-[#000000]/75 dark:bg-[#000000]/85 px-4 touch-manipulation"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-card w-full max-w-sm rounded-3xl border p-6 text-center space-y-5 shadow-2xl"
          >
            <div className="w-surface mx-auto w-14 h-14 rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] flex items-center justify-center">
              <LogOut className="w-7 h-7" />
            </div>

            <p
              id="wameed-header-logout-confirm-title"
              className="text-base sm:text-lg font-bold text-[#000000] dark:text-[#FFFFFF] leading-relaxed"
            >
              {t.logoutConfirmTitle}
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleLogout}
                className="w-btn-primary rounded-full font-bold text-sm sm:text-base py-3 min-h-[48px] cursor-pointer touch-manipulation"
              >
                {t.confirmYes}
              </button>

              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="w-btn-secondary rounded-full font-bold text-sm sm:text-base py-3 min-h-[48px] cursor-pointer touch-manipulation"
              >
                {t.confirmNo}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Message Multi-Image Gallery Modal */}
      {messageGalleryImages && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/75 dark:bg-[#000000]/85 p-4 pt-safe pb-safe"
          onClick={() => setMessageGalleryImages(null)}
          role="dialog"
          aria-modal="true"
          aria-label={t.viewAllImages}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-card w-full max-w-lg rounded-3xl border p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#000000] dark:text-[#FFFFFF] tabular-nums">
                {t.imagesCountLabel(messageGalleryImages.length)}
              </span>
              <button
                type="button"
                onClick={() => setMessageGalleryImages(null)}
                aria-label={t.closePreview}
                className="w-btn-secondary flex items-center justify-center min-h-[36px] min-w-[36px] rounded-full cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[70dvh] overflow-y-auto grid grid-cols-3 sm:grid-cols-4 gap-2">
              {messageGalleryImages.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setMessageGalleryImages(null);
                    setLightboxImageUrl(img.dataUrl);
                  }}
                  aria-label={t.viewFullImage}
                  className="w-surface aspect-square rounded-xl overflow-hidden border border-[#E5E5E5] dark:border-[#2A2A2A] cursor-zoom-in"
                >
                  <img
                    src={img.dataUrl}
                    alt={`${t.sentImageAlt} ${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover block"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Preview for Sent Images */}
      {lightboxImageUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/95 p-4 pt-safe pb-safe"
          onClick={() => setLightboxImageUrl(null)}
          role="dialog"
          aria-modal="true"
          aria-label={t.viewFullImage}
        >
          <button
            type="button"
            onClick={() => setLightboxImageUrl(null)}
            aria-label={t.closePreview}
            className="w-btn-secondary absolute top-4 end-4 flex items-center justify-center min-h-[48px] min-w-[48px] rounded-full cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImageUrl}
            alt={t.sentImageAlt}
            decoding="async"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[86dvh] max-w-[92vw] rounded-2xl border border-[#2A2A2A] object-contain"
          />
        </div>
      )}

      {/* Visible Voice / Gemini TTS Error Popup */}
      {speechError && (
        <div
          role="alertdialog"
          aria-live="assertive"
          aria-label={t.playVoiceAria}
          className="fixed bottom-24 inset-x-3 sm:inset-x-auto sm:end-5 sm:max-w-md z-[10050] w-surface border border-red-500/40 bg-[#ffffff] dark:bg-[#141418] text-[var(--w-text)] rounded-2xl shadow-xl p-3.5 flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 text-xs sm:text-sm leading-snug">
            <div className="font-bold text-red-600 dark:text-red-400 mb-0.5">
              {language === "ar"
                ? "تنبيه الصوت"
                : language === "fr"
                  ? "Avis vocal"
                  : "Voice Notice"}
            </div>
            <p className="w-muted break-words">{speechError}</p>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSpeechError(null);
                  handlePressRobotFace();
                }}
                className="w-btn-primary inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                <span>{t.tapToPlayLabel}</span>
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSpeechError(null)}
            aria-label={t.closeMenu}
            className="w-btn-secondary w-7 h-7 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Voice Orb Live Call Modal */}
      <VoiceOrbModal
        open={inCall}
        mood={orbMood}
        callSeconds={callSeconds}
        isMuted={isCallMuted}
        isSpeakerMuted={isSpeakerMuted}
        isSpeechSupported={Boolean(getSpeechRecognitionConstructor())}
        transcript={callTranscript}
        lastReply={lastVoiceReply}
        isRtl={isRtl}
        t={t}
        onToggleMute={handleToggleCallMute}
        onToggleSpeaker={handleToggleCallSpeaker}
        onTalkClick={handleTalkBtnClick}
        onEndCall={endCall}
        onLanguagePreferenceChange={() => {
          callListeningLocaleRef.current = undefined;
          if (
            inCallRef.current &&
            !isCallMutedRef.current &&
            !isLoadingRef.current &&
            !isSpeakingRef.current
          ) {
            startCallListening();
          }
        }}
      />
    </div>
  );
}
