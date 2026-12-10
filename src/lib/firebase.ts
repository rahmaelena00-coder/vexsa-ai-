import { deleteApp, getApp, getApps, initializeApp } from "firebase/app";
import {
  addDoc,
  collection,
  doc,
  Firestore,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from "firebase/firestore";

interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId?: string;
  appId?: string;
  measurementId?: string;
}

const FIREBASE_PROJECT_DEFAULTS: Omit<FirebaseClientConfig, "apiKey"> = {
  authDomain: "vexsaai.firebaseapp.com",
  projectId: "vexsaai",
  storageBucket: "vexsaai.firebasestorage.app",
  messagingSenderId: "1095102529805",
  appId: "1:1095102529805:web:9ae453db99a87af3d27044",
  measurementId: "G-H19E2KB628",
};

let cachedDb: Firestore | null = null;
let inFlightDbInit: Promise<Firestore> | null = null;
let memoryVisitorId: string | null = null;

function formatFirebaseError(err: unknown): string {
  if (err instanceof Error) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === "string" && code && !err.message.includes(code)) {
      return `${code}: ${err.message}`;
    }
    return err.message;
  }
  return String(err || "Unknown Firestore error");
}

function extractApiKeyFromRaw(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const propMatch = trimmed.match(/apiKey\s*:\s*["']([^"']+)["']/i);
  if (propMatch?.[1]) return propMatch[1].trim();
  const aizaMatch = trimmed.match(/AIza[0-9A-Za-z_-]{20,}/);
  if (aizaMatch?.[0]) return aizaMatch[0].trim();
  if (!/\s/.test(trimmed) && !trimmed.includes("{") && !trimmed.includes(";")) {
    return trimmed.replace(/^["']|["']$/g, "").trim();
  }
  return "";
}

function readStaticEnvFirebaseApiKey(): string {
  try {
    const viteEnv = (import.meta as { env?: Record<string, unknown> }).env;
    const rawViteKey =
      typeof viteEnv?.VITE_FIREBASE_API_KEY === "string"
        ? viteEnv.VITE_FIREBASE_API_KEY
        : "";
    const cleanVite = extractApiKeyFromRaw(rawViteKey);
    if (cleanVite) return cleanVite;
  } catch {
    // Ignore import.meta.env access errors
  }

  try {
    if (typeof process !== "undefined" && process.env) {
      const rawProcKey =
        process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || "";
      const cleanProc = extractApiKeyFromRaw(rawProcKey);
      if (cleanProc) return cleanProc;
    }
  } catch {
    // Ignore process.env access errors
  }

  return "";
}

async function resolveFirebaseConfig(): Promise<FirebaseClientConfig> {
  const staticApiKey = readStaticEnvFirebaseApiKey();
  if (staticApiKey) {
    return {
      ...FIREBASE_PROJECT_DEFAULTS,
      apiKey: staticApiKey,
    };
  }

  if (typeof window === "undefined") {
    throw new Error("FIREBASE_API_KEY is not configured in environment.");
  }

  const res = await fetch("/api/firebase/config", {
    cache: "no-store",
    credentials: "include",
  });
  const data = (await res.json().catch(() => null)) as {
    configured?: boolean;
    error?: string;
    config?: Partial<FirebaseClientConfig> | null;
  } | null;

  if (!res.ok || !data?.configured) {
    throw new Error(
      data?.error ||
        `Failed to load Firebase config from server (HTTP ${res.status}).`
    );
  }

  const apiKey =
    typeof data.config?.apiKey === "string"
      ? extractApiKeyFromRaw(data.config.apiKey)
      : "";
  if (!apiKey) {
    throw new Error("FIREBASE_API_KEY secret is empty or invalid.");
  }

  const serverProjectId =
    data.config?.projectId || FIREBASE_PROJECT_DEFAULTS.projectId;
  const defaults =
    serverProjectId === FIREBASE_PROJECT_DEFAULTS.projectId
      ? FIREBASE_PROJECT_DEFAULTS
      : {
          authDomain: `${serverProjectId}.firebaseapp.com`,
          projectId: serverProjectId,
          storageBucket: `${serverProjectId}.firebasestorage.app`,
        };

  return {
    ...defaults,
    ...data.config,
    apiKey,
    projectId: serverProjectId,
  };
}

export async function initializeFirebaseApp(
  forceReconnect = false
): Promise<Firestore> {
  if (forceReconnect) {
    cachedDb = null;
    inFlightDbInit = null;
  }
  if (cachedDb) return cachedDb;
  if (inFlightDbInit) return inFlightDbInit;

  inFlightDbInit = (async () => {
    const config = await resolveFirebaseConfig();
    const existingApps = getApps();
    let app = existingApps.length > 0 ? getApp() : null;
    if (
      app &&
      (app.options.apiKey !== config.apiKey ||
        app.options.projectId !== config.projectId)
    ) {
      await deleteApp(app).catch(() => {});
      app = null;
    }
    const activeApp = app ?? initializeApp(config);
    const firestore = getFirestore(activeApp);
    cachedDb = firestore;
    return firestore;
  })().finally(() => {
    inFlightDbInit = null;
  });

  return inFlightDbInit;
}

export async function reconnectFirestoreFromSecrets(): Promise<Firestore> {
  return initializeFirebaseApp(true);
}

export function getVisitorSessionId(): string {
  if (memoryVisitorId) return memoryVisitorId;
  const SESSION_KEY = "vexsa_session_visitor_id";
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const existing = window.sessionStorage.getItem(SESSION_KEY);
      if (existing && existing.trim()) {
        memoryVisitorId = existing.trim();
        return memoryVisitorId;
      }
      const created = `visitor-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString(36)}`;
      window.sessionStorage.setItem(SESSION_KEY, created);
      memoryVisitorId = created;
      return created;
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
  memoryVisitorId = `visitor-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString(36)}`;
  return memoryVisitorId;
}

export interface FirestoreUserRecord {
  id: string;
  userId: string;
  visitorId: string;
  name: string;
  email?: string;
  phone?: string;
  firstSeen: number;
  lastSeen: number;
  country: string;
  deviceType: string;
}

export interface FirestoreMessageRecord {
  id: string;
  user: string;
  userId: string;
  visitorId?: string;
  userName?: string;
  userEmail?: string;
  role: "user" | "model";
  sender?: string;
  text: string;
  reply?: string;
  mode?: string;
  conversationId?: string;
  clientMessageId?: string;
  time: number;
  timestamp: number;
}

const COUNTRY_SESSION_CACHE_KEY = "vexsa_detected_country_v1";

const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  "Africa/Cairo": "Egypt",
  "Asia/Riyadh": "Saudi Arabia",
  "Asia/Dubai": "United Arab Emirates",
  "Asia/Kuwait": "Kuwait",
  "Asia/Qatar": "Qatar",
  "Asia/Bahrain": "Bahrain",
  "Asia/Muscat": "Oman",
  "Asia/Amman": "Jordan",
  "Asia/Beirut": "Lebanon",
  "Asia/Baghdad": "Iraq",
  "Africa/Casablanca": "Morocco",
  "Africa/Tunis": "Tunisia",
  "Africa/Algiers": "Algeria",
  "Africa/Tripoli": "Libya",
  "Africa/Khartoum": "Sudan",
  "Europe/Istanbul": "Turkey",
  "Asia/Istanbul": "Turkey",
  "Europe/London": "United Kingdom",
  "Europe/Paris": "France",
  "Europe/Berlin": "Germany",
  "Europe/Madrid": "Spain",
  "Europe/Rome": "Italy",
  "America/New_York": "United States",
  "America/Chicago": "United States",
  "America/Denver": "United States",
  "America/Los_Angeles": "United States",
  "America/Toronto": "Canada",
  "America/Sao_Paulo": "Brazil",
  "Asia/Tokyo": "Japan",
  "Asia/Seoul": "South Korea",
  "Asia/Kolkata": "India",
  "Asia/Karachi": "Pakistan",
  "Asia/Jakarta": "Indonesia",
};

const REGION_CODE_TO_COUNTRY: Record<string, string> = {
  EG: "Egypt",
  SA: "Saudi Arabia",
  AE: "United Arab Emirates",
  KW: "Kuwait",
  QA: "Qatar",
  BH: "Bahrain",
  OM: "Oman",
  JO: "Jordan",
  LB: "Lebanon",
  IQ: "Iraq",
  MA: "Morocco",
  TN: "Tunisia",
  DZ: "Algeria",
  LY: "Libya",
  SD: "Sudan",
  TR: "Turkey",
  US: "United States",
  GB: "United Kingdom",
  FR: "France",
  DE: "Germany",
  ES: "Spain",
  IT: "Italy",
  BR: "Brazil",
  CA: "Canada",
  IN: "India",
  PK: "Pakistan",
  ID: "Indonesia",
  JP: "Japan",
  KR: "South Korea",
};

export function detectDeviceType(): string {
  if (typeof navigator === "undefined") return "Unknown";
  const ua = navigator.userAgent || "";
  if (
    /iPad|Tablet|PlayBook|Silk/i.test(ua) ||
    (/Android/i.test(ua) && !/Mobile/i.test(ua))
  ) {
    if (/iPad/i.test(ua)) return "Tablet (iPad)";
    if (/Android/i.test(ua)) return "Tablet (Android)";
    return "Tablet";
  }
  if (/iPhone|iPod/i.test(ua)) return "Mobile (iPhone)";
  if (/Android/i.test(ua)) return "Mobile (Android)";
  if (/Mobi|Mobile/i.test(ua)) return "Mobile";
  if (/Macintosh|Mac OS X/i.test(ua)) return "Desktop (Mac)";
  if (/Windows/i.test(ua)) return "Desktop (Windows)";
  if (/Linux/i.test(ua)) return "Desktop (Linux)";
  return "Desktop";
}

function getFallbackCountryFromBrowser(): string {
  if (typeof window === "undefined") return "Unknown";
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TIMEZONE_TO_COUNTRY[tz]) {
      return TIMEZONE_TO_COUNTRY[tz];
    }
    const lang = navigator.language || "";
    const parts = lang.split(/[-_]/);
    if (parts.length >= 2) {
      const region = parts[1].toUpperCase();
      if (REGION_CODE_TO_COUNTRY[region]) {
        return REGION_CODE_TO_COUNTRY[region];
      }
      if (typeof Intl.DisplayNames === "function") {
        const display = new Intl.DisplayNames(["en"], { type: "region" });
        const name = display.of(region);
        if (name) return name;
      }
      return region;
    }
    if (tz && tz.includes("/")) {
      return tz.split("/").pop()?.replace(/_/g, " ") || "Unknown";
    }
  } catch {
    // Ignore browser locale errors
  }
  return "Unknown";
}

export async function detectCountry(): Promise<string> {
  if (typeof window === "undefined") return "Unknown";
  try {
    const cached = sessionStorage.getItem(COUNTRY_SESSION_CACHE_KEY);
    if (cached && cached.trim()) return cached.trim();
  } catch {
    // Ignore sessionStorage errors
  }

  const browserFallback = getFallbackCountryFromBrowser();
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1800);
    const res = await fetch("https://get.geojs.io/v1/ip/country/full.json", {
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json().catch(() => null)) as { name?: string } | null;
      const countryName = data?.name?.trim();
      if (countryName && countryName !== "Nil") {
        try {
          sessionStorage.setItem(COUNTRY_SESSION_CACHE_KEY, countryName);
        } catch {
          // Ignore cache write errors
        }
        return countryName;
      }
    }
  } catch {
    // Fall back to timezone/locale detection
  }

  return browserFallback;
}

function toEpochMs(value: unknown, fallback = Date.now()): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value instanceof Timestamp) return value.toMillis();
  if (
    value &&
    typeof value === "object" &&
    "toMillis" in value &&
    typeof (value as { toMillis?: unknown }).toMillis === "function"
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export async function ensureFirestoreCollectionsAndUser(params: {
  userId: string;
  visitorId: string;
  name?: string;
  email?: string;
  phone?: string;
}): Promise<void> {
  const db = await initializeFirebaseApp();
  const docId = (params.userId || params.visitorId || "").trim();
  if (!docId) return;

  const userRef = doc(db, "users", docId);
  const [existingSnap, country, existingMessagesSnap] = await Promise.all([
    getDoc(userRef).catch(() => null),
    detectCountry(),
    getDocs(query(collection(db, "messages"), limit(1))).catch(() => null),
  ]);

  const nowMs = Date.now();
  const deviceType = detectDeviceType();
  const cleanName = params.name?.trim() || "";
  const existingData = existingSnap?.exists()
    ? (existingSnap.data() as Record<string, unknown>)
    : null;

  const resolvedName =
    cleanName && cleanName !== "Guest" && cleanName !== "Visitor"
      ? cleanName
      : typeof existingData?.name === "string" &&
          existingData.name.trim() &&
          existingData.name !== "Guest"
        ? existingData.name.trim()
        : cleanName || "Guest";

  const firstSeenValue = existingData?.firstSeen ?? serverTimestamp();
  const firstSeenMsValue =
    typeof existingData?.firstSeenMs === "number" &&
    Number.isFinite(existingData.firstSeenMs)
      ? existingData.firstSeenMs
      : nowMs;

  await setDoc(
    userRef,
    {
      userId: docId,
      visitorId: params.visitorId || docId,
      name: resolvedName,
      ...(params.email ? { email: params.email.trim().toLowerCase() } : {}),
      ...(params.phone ? { phone: params.phone.trim() } : {}),
      firstSeen: firstSeenValue,
      firstSeenMs: firstSeenMsValue,
      lastSeen: serverTimestamp(),
      lastSeenMs: nowMs,
      country,
      deviceType,
    },
    { merge: true }
  );

  // Automatically create the "messages" collection if it has no documents yet
  if (existingMessagesSnap && existingMessagesSnap.empty) {
    await setDoc(
      doc(db, "messages", "_init"),
      {
        isSystemInit: true,
        type: "collection_init",
        timestamp: nowMs,
        createdAt: serverTimestamp(),
      },
      { merge: true }
    );
  }
}

export async function saveMessageToFirestore(params: {
  userId: string;
  visitorId?: string;
  userName?: string;
  userEmail?: string;
  role: "user" | "model";
  text: string;
  mode?: string;
  conversationId?: string;
  clientMessageId?: string;
  timestamp?: number;
}): Promise<void> {
  const db = await initializeFirebaseApp();
  const cleanText = params.text.trim();
  if (!cleanText) return;

  const nowMs = params.timestamp ?? Date.now();
  const docUserId = (params.userId || params.visitorId || "").trim();
  if (!docUserId) return;

  const displayName =
    params.userName?.trim() ||
    params.userEmail?.trim() ||
    docUserId ||
    "Guest";
  const messageUserField = params.role === "user" ? displayName : "Vexsa";

  await addDoc(collection(db, "messages"), {
    user: messageUserField,
    text: cleanText,
    time: nowMs,
    userId: docUserId,
    visitorId: params.visitorId || docUserId,
    userName: displayName,
    ...(params.userEmail
      ? { userEmail: params.userEmail.trim().toLowerCase() }
      : {}),
    role: params.role,
    sender: params.role === "user" ? "user" : "vexsa",
    mode: params.mode || "chat",
    ...(params.conversationId ? { conversationId: params.conversationId } : {}),
    ...(params.clientMessageId ? { clientMessageId: params.clientMessageId } : {}),
    timestamp: nowMs,
    createdAt: serverTimestamp(),
  });

  // Update user's lastSeen in Firestore
  void setDoc(
    doc(db, "users", docUserId),
    {
      userId: docUserId,
      lastSeen: serverTimestamp(),
      lastSeenMs: nowMs,
      ...(params.userName?.trim() ? { name: params.userName.trim() } : {}),
    },
    { merge: true }
  ).catch(() => {});
}

function mapUserDoc(
  id: string,
  data: Record<string, unknown>
): FirestoreUserRecord {
  const firstSeen =
    typeof data.firstSeenMs === "number"
      ? data.firstSeenMs
      : toEpochMs(data.firstSeen, Date.now());
  const lastSeen =
    typeof data.lastSeenMs === "number"
      ? data.lastSeenMs
      : toEpochMs(data.lastSeen, firstSeen);

  return {
    id,
    userId: typeof data.userId === "string" && data.userId.trim() ? data.userId.trim() : id,
    visitorId:
      typeof data.visitorId === "string" && data.visitorId.trim()
        ? data.visitorId.trim()
        : id,
    name: typeof data.name === "string" && data.name.trim() ? data.name.trim() : "Guest",
    ...(typeof data.email === "string" && data.email.trim()
      ? { email: data.email.trim().toLowerCase() }
      : {}),
    ...(typeof data.phone === "string" && data.phone.trim()
      ? { phone: data.phone.trim() }
      : {}),
    firstSeen,
    lastSeen,
    country:
      typeof data.country === "string" && data.country.trim()
        ? data.country.trim()
        : "Unknown",
    deviceType:
      typeof data.deviceType === "string" && data.deviceType.trim()
        ? data.deviceType.trim()
        : "Unknown",
  };
}

function isSystemInitMessageDoc(id: string, data: Record<string, unknown>): boolean {
  return id === "_init" || data.isSystemInit === true;
}

function mapMessageDoc(
  id: string,
  data: Record<string, unknown>
): FirestoreMessageRecord {
  const ts =
    typeof data.time === "number" && Number.isFinite(data.time)
      ? data.time
      : typeof data.timestamp === "number" && Number.isFinite(data.timestamp)
        ? data.timestamp
        : toEpochMs(data.createdAt, Date.now());
  const rawRole = data.role === "model" || data.sender === "vexsa" ? "model" : "user";
  const rawUserField =
    typeof data.user === "string" && data.user.trim() ? data.user.trim() : "";
  const rawUserName =
    typeof data.userName === "string" && data.userName.trim()
      ? data.userName.trim()
      : rawRole === "user" && rawUserField
        ? rawUserField
        : "";
  const resolvedUser =
    rawUserField || rawUserName || (rawRole === "model" ? "Vexsa" : "Guest");

  return {
    id,
    user: resolvedUser,
    userId:
      typeof data.userId === "string" && data.userId.trim()
        ? data.userId.trim()
        : typeof data.visitorId === "string" && data.visitorId.trim()
          ? data.visitorId.trim()
          : "unknown",
    ...(typeof data.visitorId === "string" && data.visitorId.trim()
      ? { visitorId: data.visitorId.trim() }
      : {}),
    ...(rawUserName ? { userName: rawUserName } : {}),
    ...(typeof data.userEmail === "string" && data.userEmail.trim()
      ? { userEmail: data.userEmail.trim().toLowerCase() }
      : {}),
    role: rawRole,
    ...(typeof data.sender === "string" ? { sender: data.sender } : {}),
    text:
      typeof data.text === "string"
        ? data.text
        : typeof data.userMessage === "string"
          ? data.userMessage
          : "",
    ...(typeof data.reply === "string" ? { reply: data.reply } : {}),
    ...(typeof data.mode === "string" ? { mode: data.mode } : {}),
    ...(typeof data.conversationId === "string"
      ? { conversationId: data.conversationId }
      : {}),
    ...(typeof data.clientMessageId === "string"
      ? { clientMessageId: data.clientMessageId }
      : {}),
    time: ts,
    timestamp: ts,
  };
}

export async function fetchAdminFirestoreSnapshot(): Promise<{
  users: FirestoreUserRecord[];
  messages: FirestoreMessageRecord[];
}> {
  try {
    const db = await initializeFirebaseApp();
    const [usersSnap, messagesSnap] = await Promise.all([
      getDocs(collection(db, "users")),
      getDocs(collection(db, "messages")),
    ]);

    const users = usersSnap.docs
      .map((d) => mapUserDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.lastSeen - a.lastSeen);

    const messages = messagesSnap.docs
      .filter((d) => !isSystemInitMessageDoc(d.id, d.data() as Record<string, unknown>))
      .map((d) => mapMessageDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.timestamp - b.timestamp);

    return { users, messages };
  } catch (err) {
    throw new Error(formatFirebaseError(err));
  }
}

export function subscribeAdminFirestoreSnapshot(
  onUpdate: (data: {
    users: FirestoreUserRecord[];
    messages: FirestoreMessageRecord[];
  }) => void,
  onError: (err: Error) => void
): () => void {
  let disposed = false;
  let unsubUsers: (() => void) | null = null;
  let unsubMessages: (() => void) | null = null;

  void initializeFirebaseApp()
    .then((db) => {
      if (disposed) return;

      let latestUsers: FirestoreUserRecord[] = [];
      let latestMessages: FirestoreMessageRecord[] = [];
      let usersReady = false;
      let messagesReady = false;

      const emitIfReady = () => {
        if (!disposed && (usersReady || messagesReady)) {
          onUpdate({ users: latestUsers, messages: latestMessages });
        }
      };

      unsubUsers = onSnapshot(
        collection(db, "users"),
        (snap) => {
          usersReady = true;
          latestUsers = snap.docs
            .map((d) => mapUserDoc(d.id, d.data() as Record<string, unknown>))
            .sort((a, b) => b.lastSeen - a.lastSeen);
          emitIfReady();
        },
        (err) => {
          if (!disposed) onError(new Error(formatFirebaseError(err)));
        }
      );

      unsubMessages = onSnapshot(
        collection(db, "messages"),
        (snap) => {
          messagesReady = true;
          latestMessages = snap.docs
            .filter((d) => !isSystemInitMessageDoc(d.id, d.data() as Record<string, unknown>))
            .map((d) => mapMessageDoc(d.id, d.data() as Record<string, unknown>))
            .sort((a, b) => a.timestamp - b.timestamp);
          emitIfReady();
        },
        (err) => {
          if (!disposed) onError(new Error(formatFirebaseError(err)));
        }
      );
    })
    .catch((err) => {
      if (!disposed) onError(new Error(formatFirebaseError(err)));
    });

  return () => {
    disposed = true;
    if (unsubUsers) unsubUsers();
    if (unsubMessages) unsubMessages();
  };
}

export function subscribeUserMessagesSnapshot(
  params: {
    userIds: string[];
    userEmail?: string;
  },
  onUpdate: (messages: FirestoreMessageRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  let disposed = false;
  let unsubscribe: (() => void) | null = null;
  const idSet = new Set(
    params.userIds.map((id) => id.trim()).filter(Boolean)
  );
  const normalizedEmail = params.userEmail?.trim().toLowerCase() || "";

  void initializeFirebaseApp()
    .then((db) => {
      if (disposed) return;

      unsubscribe = onSnapshot(
        collection(db, "messages"),
        (snap) => {
          if (disposed) return;
          const matching = snap.docs
            .filter((d) => !isSystemInitMessageDoc(d.id, d.data() as Record<string, unknown>))
            .map((d) => mapMessageDoc(d.id, d.data() as Record<string, unknown>))
            .filter((msg) => {
              if (msg.userId && idSet.has(msg.userId)) return true;
              if (msg.visitorId && idSet.has(msg.visitorId)) return true;
              if (
                normalizedEmail &&
                msg.userEmail &&
                msg.userEmail.toLowerCase() === normalizedEmail
              ) {
                return true;
              }
              return false;
            })
            .sort((a, b) => a.timestamp - b.timestamp);
          onUpdate(matching);
        },
        (err) => {
          if (!disposed && onError) {
            onError(new Error(formatFirebaseError(err)));
          }
        }
      );
    })
    .catch((err) => {
      if (!disposed && onError) {
        onError(new Error(formatFirebaseError(err)));
      }
    });

  return () => {
    disposed = true;
    if (unsubscribe) unsubscribe();
  };
}
