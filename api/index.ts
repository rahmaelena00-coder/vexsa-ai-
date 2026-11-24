import "dotenv/config";
import os from "os";
import crypto from "crypto";
import express from "express";
import path from "path";
import fs from "fs/promises";
import { existsSync, readFileSync } from "fs";
import { type FunctionDeclaration, GoogleGenAI, Type } from "@google/genai";
import { EdgeTTS } from "@andresaya/edge-tts";

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS ? os.tmpdir() : process.cwd();

const MANAGER_PASSWORD = process.env.MANAGER_PASSWORD || "2426";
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
    .catch((err) => {
      if (!IS_SERVERLESS) console.error("Auth write error:", err);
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

interface PersistedStats {
  visitorsByDate: Record<string, string[]>;
  visitsCountByDate: Record<string, number>;
  imagesByDate: Record<string, number>;
  totalImagesCreated: number;
  users: AdminUserEntry[];
  conversations: AdminConversationEntry[];
  messages: AdminChatEntry[];
  activationCodes: ActivationCodeEntry[];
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
      .catch((err) => console.error("Stats write error:", err));
    return;
  }
  if (saveStatsTimer) return;
  saveStatsTimer = setTimeout(() => {
    saveStatsTimer = null;
    void fs
      .writeFile(STATS_FILE_PATH, JSON.stringify(serverStats), "utf8")
      .catch((err) => console.error("Stats write error:", err));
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
  role?: UserRole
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
  scheduleStatsPersist();
  void syncMessageToSupabase(entry, opts.userBearer);
  return entry;
}

const PLACEHOLDER_API_KEYS = new Set([
  "MY_GEMINI_API_KEY",
  "MY_GEMINI_API_KEY_2",
  "YOUR_API_KEY",
]);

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

function getPrimaryGeminiApiKey(): string | undefined {
  return (
    readValidEnvKey("GEMINI_API_KEY") ??
    readValidEnvKey("VITE_GEMINI_API_KEY") ??
    readValidEnvKey("API_KEY") ??
    readValidEnvKey("VITE_API_KEY")
  );
}

function getSecondaryApiKey(): { apiKey: string | undefined; source: string } {
  const directCandidates = [
    "Gemini API Key 2",
    "GEMINI_API_KEY_2",
    "VITE_GEMINI_API_KEY_2",
    "GEMINI_API_KEY2",
    "Gemini_API_Key_2",
    "gemini_api_key_2",
  ];

  for (const name of directCandidates) {
    const val = readValidEnvKey(name);
    if (val) return { apiKey: val, source: name };
  }

  for (const [envName, rawVal] of Object.entries(process.env)) {
    const normalized = envName.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (normalized === "geminiapikey2" || normalized === "vitegeminiapikey2") {
      const val = typeof rawVal === "string" ? rawVal.trim() : "";
      if (val && !PLACEHOLDER_API_KEYS.has(val)) {
        return { apiKey: val, source: envName };
      }
    }
  }

  return { apiKey: undefined, source: "none" };
}

function getGeminiKeyCandidates(): Array<{ apiKey: string; source: string }> {
  const candidates: Array<{ apiKey: string; source: string }> = [];
  const seenKeys = new Set<string>();
  const primaryEnvNames = [
    "GEMINI_API_KEY",
    "VITE_GEMINI_API_KEY",
    "API_KEY",
    "VITE_API_KEY",
  ];
  for (const envName of primaryEnvNames) {
    const keyVal = readValidEnvKey(envName);
    if (keyVal && !seenKeys.has(keyVal)) {
      seenKeys.add(keyVal);
      candidates.push({ apiKey: keyVal, source: envName });
    }
  }
  const secondary = getSecondaryApiKey();
  if (secondary.apiKey && !seenKeys.has(secondary.apiKey)) {
    seenKeys.add(secondary.apiKey);
    candidates.push({ apiKey: secondary.apiKey, source: secondary.source });
  }
  return candidates;
}

export function getImageKeyCandidates(): Array<{ apiKey: string; source: string }> {
  return getGeminiKeyCandidates();
}

function getTextKeyCandidates(): Array<{ apiKey: string; source: string }> {
  return getGeminiKeyCandidates();
}

type TextModelId = "gemini-2.5-flash" | "gemini-2.0-flash";
const TEXT_MODEL_CANDIDATES: TextModelId[] = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
];

interface OfflineProduct {
  name: string;
  description: string;
  temuPriceEgp: string;
  aliExpressPriceEgp: string;
  noonPriceEgp: string;
}

function normalizeArabicText(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

type OfflineIntent = "greeting" | "non_shopping" | "shopping" | "ambiguous";

const NON_PRODUCT_ONLY_WORDS = new Set([
  "مرحبا",
  "اهلا",
  "اهلا بيك",
  "السلام عليكم",
  "وعليكم السلام",
  "صباح الخير",
  "مساء الخير",
  "ازيك",
  "ازيكم",
  "عامل ايه",
  "عامله ايه",
  "اخبارك",
  "شكرا",
  "تسلم",
  "تمام",
  "ماشي",
  "اوكي",
  "نعم",
  "لا",
  "فيكسا",
  "يا فيكسا",
  "حاجة",
  "حاجه",
  "شيء",
  "شئ",
  "منتج",
  "منتجات",
  "عروض",
  "عرض",
  "ممكن",
  "لو سمحت",
  "من فضلك",
  "عايز",
  "عاوز",
  "عاوزه",
  "محتاج",
  "محتاجه",
  "اريد",
  "ابغى",
  "ابحث",
  "اشتري",
  "هات",
  "هاتلي",
  "فين",
  "ايه",
  "كام",
  "بكام",
  "سعر",
  "اسعار",
  "لينك",
  "رابط",
  "hi",
  "hello",
  "hey",
  "good morning",
  "good evening",
  "how are you",
  "thanks",
  "thank you",
  "ok",
  "okay",
  "yes",
  "no",
  "vexsa",
  "something",
  "anything",
  "product",
  "products",
  "offers",
  "deals",
  "help",
  "buy",
  "price",
  "link",
  "bonjour",
  "salut",
  "merci",
  "hola",
  "gracias",
  "hallo",
  "danke",
  "ola",
  "obrigado",
  "ciao",
  "grazie",
  "merhaba",
  "selam",
  "tesekkur",
  "tesekkurler",
]);

const CLEAR_SHOPPING_PATTERN =
  /(?:عايز\s+اشتري|عاوز\s+اشتري|عايزة\s+اشتري|عاوزة\s+اشتري|عايز\s+اجيب|عاوز\s+اجيب|محتاج\s+اشتري|محتاجه\s+اشتري|اشتري|أشتري|شراء|هاتلي|هات|جيبلي|وريني|شوفلي|فين\s+(?:الاقي|ألاقي|ابيع|يتباع|اجيب|أجيب|اشتري|أشتري)?|بكام|بكم|كام\s+سعر|سعر|أسعار|اسعار|لينك|رابط|ابحث\s+عن|دور\s+على|دورلي\s+على|بدور\s+على|بتدور\s+على|عروض|عرض\s+على|أرخص|ارخص|خصم|كوبون|نون|تيمو|علي\s+إكسبريس|علي\s+اكسبريس)|\b(?:buy|purchase|shop(?:\s+for)?|order|price|how\s+much(?:\s+is|\s+are|\s+does)?|cost|link(?:\s+for|\s+to)?|where\s+(?:to|can\s+i)\s+buy|find\s+me|search\s+for|deals?\s+on|cheapest|noon|temu|aliexpress|acheter|prix|combien|lien|comprar|precio|cuánto|enlace|kaufen|preis|wie\s+viel|preço|prezzo|comprare|satın\s+al|fiyat|ne\s+kadar)\b/i;

const CLEAR_NON_SHOPPING_PATTERN =
  /(?:ترجم(?:لي|ه|ها|هاش)?|الترجمة|ترجمة|يعني\s+ايه|معنى|معني|اشرح(?:لي)?|فهمني|وضحلي|احكي(?:لي)?|حكاية|قصة|ساعدني|مساعدة|ازيك|ازيكم|عامل\s+ايه|عاملة\s+ايه|اخبارك|أخبارك|صباح\s+الخير|مساء\s+الخير|اكتب(?:لي)?|لخص(?:لي)?|برمجة|كود|مذاكرة|امتحان|واجب|حل\s+السؤال|نكتة|اديني\s+نصيحة|نصيحة)|\b(?:translate|translation|what\s+does\b.*\bmean|meaning\s+of|define|explain|clarify|tell\s+me\s+(?:a\s+)?story|help\s+me|how\s+are\s+you|summarize|summary|write\s+(?:me\s+)?(?:a|an)|code|homework|joke|advice|traduis|traduire|traduction|explique|raconte|aide[- ]moi|traduce|traducir|explica|ayúdame|ayuda|cuéntame|übersetze|erkläre|hilf\s+mir|traduz|traduzir|explica|me\s+ajuda|traduci|spiega|aiutami|çevir|açıkla|anlat|yardım\s+et)\b/i;

const GREETING_ONLY_PATTERN =
  /^(?:السلام\s+عليكم(?:\s+ورحمة\s+الله(?:\s+وبركاته)?)?|وعليكم\s+السلام|أهلا+|اهلا+|أهلاً|مرحبا+|هاي|هلو|صباح\s+الخير|مساء\s+الخير|ازيك(?:م)?|عامل\s+ايه|عاملة\s+ايه|اخبارك|أخبارك|شكرا+|شكراً|تسلم|تمام|ماشي|اوكي|فيكسا|يا\s+فيكسا|hi+|hello+|hey+|good\s+morning|good\s+evening|how\s+are\s+you|thanks|thank\s+you|ok|okay|vexsa|bonjour|salut|bonsoir|merci|hola|gracias|buenos\s+días|hallo|guten\s+tag|danke|olá|ola|obrigado|ciao|salve|grazie|merhaba|selam|teşekkür(?:ler)?)(?:\s+(?:بيك|يا\s+فيكسا|vexsa|my\s+friend|bro|there))?[؟?!.,،\s]*$/i;

function classifyOfflineIntent(query: string): OfflineIntent {
  const clean = query.replace(/\s+/g, " ").trim();
  if (!clean) return "greeting";

  if (GREETING_ONLY_PATTERN.test(clean)) {
    return "greeting";
  }

  const hasShopping = CLEAR_SHOPPING_PATTERN.test(clean);
  const hasNonShopping = CLEAR_NON_SHOPPING_PATTERN.test(clean);

  if (hasNonShopping && !hasShopping) {
    return "non_shopping";
  }

  if (hasShopping) {
    return "shopping";
  }

  if (
    /^(?:ليه|إزاي|ازاي|متى|امتى|مين|ايه\s+هو|ايه\s+هي|ما\s+هو|ما\s+هي|كيف|لماذا)\b/i.test(clean) ||
    /^(?:why|how\s+do|how\s+to|what\s+is|who\s+is|when\s+did|can\s+you\s+(?:explain|help|tell|write|translate))\b/i.test(
      clean
    )
  ) {
    return "non_shopping";
  }

  return "ambiguous";
}

const LEADING_PHRASE_PATTERNS: RegExp[] = [
  /^(?:السلام\s+عليكم(?:\s+ورحمة\s+الله(?:\s+وبركاته)?)?|وعليكم\s+السلام)\s*[،,!؟.?]*\s*/i,
  /^(?:أهلا+|اهلا+|أهلاً|مرحبا+|هاي|هلو|صباح\s+الخير|مساء\s+الخير|ازيك(?:م)?|عامل\s+ايه|عاملة\s+ايه)(?:\s+(?:بيك|يا\s+\S+))?\s*[،,!؟.?]*\s*/i,
  /^(?:bonjour|salut|bonsoir|hola|buenos\s+días|buenas\s+tardes|hallo|guten\s+tag|olá|ola|ciao|salve|merhaba|selam)\s*[،,!؟.?]*\s*/i,
  /^(?:يا\s+)?(?:فيكسا|vexsa)\s*[،,!؟.?]*\s*/i,
  /^(?:لو\s+سمحت|من\s+فضلك|بعد\s+إذنك|بعد\s+اذنك|ممكن|please|s'il\s+vous\s+plaît|por\s+favor|bitte|per\s+favore|lütfen)\s*[،,!؟.?]*\s*/i,
  /^(?:انا\s+)?(?:عايز|عاوز|عايزة|عاوزه|محتاج|محتاجة|محتاجه|نفسي\s+في|بدور\s+على|بتدور\s+على|ابحث\s+عن|ببحث\s+عن|دورلي\s+على|دور\s+على|هاتلي|هات|جيبلي|رشحلي|اقترحلي|وريني|شوفلي|فين\s+(?:الاقي|ألاقي|اجيب|أجيب|اشتري|أشتري)?|ابغى|أبغى|أريد|اريد)(?:\s+(?:اشتري|أشتري|اجيب|أجيب|اشوف|أشوف|سعر|أسعار|اسعار|أفضل|افضل|أحسن|احسن|أرخص|ارخص|لينك|رابط))?\s+/i,
  /^(?:i\s+(?:want|need|would\s+like)(?:\s+to\s+(?:buy|order|find|shop\s+for))?|looking\s+(?:for|to\s+buy)|search\s+for|find\s+me|show\s+me|recommend(?:\s+me)?|buy|order|purchase|get\s+me|where\s+(?:to|can\s+i)\s+buy|link\s+(?:for|to)|price\s+of|how\s+much\s+(?:is|are))\s+(?:a|an|the|some)?\s*/i,
  /^(?:je\s+(?:veux|cherche|voudrais)(?:\s+acheter)?|j'ai\s+besoin\s+d[e']|prix\s+d[e']|acheter)\s*(?:un|une|des|du|de\s+la|l'|le|la)?\s*/i,
  /^(?:quiero|necesito|estoy\s+buscando|busco|me\s+gustaría|comprar|precio\s+de)\s*(?:un|una|unos|unas|el|la|los|las)?\s*/i,
  /^(?:ich\s+(?:möchte|will|brauche|suche)|kaufen|preis\s+für)\s*(?:ein|eine|einen|der|die|das)?\s*/i,
  /^(?:eu\s+quero|quero|preciso\s+de|procuro|comprar|preço\s+de)\s*(?:um|uma|o|a)?\s*/i,
  /^(?:voglio|vorrei|cerco|comprare|prezzo\s+di)\s*(?:un|una|uno|il|la|lo)?\s*/i,
  /^(?:عايز|عاوز|عايزة|عاوزه|محتاج|محتاجة|محتاجه|اشتري|أشتري|فين|لينك|رابط)\s+/i,
  /^(?:سعر|أسعار|اسعار|بكام|بكم|أفضل|افضل|أحسن|احسن|أرخص|ارخص|نوع|أنواع|انواع|عروض\s+على|عروض)\s+/i,
  /^(?:عشان|عن|على|في|لـ|ل)\s+/i,
];

const TRAILING_PHRASE_PATTERNS: RegExp[] = [
  /\s*(?:لو\s+سمحت|من\s+فضلك|بكام|بكم|سعره\s+كام|سعرها\s+كام|في\s+مصر|في\s+نون|في\s+تيمو|في\s+علي\s+اكسبريس|بسرعة|بسرعه|النهاردة|النهارده|please|in\s+egypt|price|for\s+sale|on\s+noon|on\s+temu|on\s+aliexpress|istiyorum|arıyorum)\s*[؟?!.]*$/i,
  /[؟?!.,،]+$/g,
];

function extractRequestedProduct(query: string): string | null {
  let candidate = query.replace(/\s+/g, " ").trim();
  if (!candidate) return null;

  for (let pass = 0; pass < 4; pass++) {
    const before = candidate;
    for (const pattern of LEADING_PHRASE_PATTERNS) {
      candidate = candidate.replace(pattern, "").trim();
    }
    for (const pattern of TRAILING_PHRASE_PATTERNS) {
      candidate = candidate.replace(pattern, "").trim();
    }
    if (candidate === before) break;
  }

  const normalized = normalizeArabicText(candidate);
  if (!normalized || normalized.length < 2) {
    return null;
  }

  if (NON_PRODUCT_ONLY_WORDS.has(normalized)) {
    return null;
  }

  const meaningfulTokens = normalized
    .split(" ")
    .filter((token) => token.length >= 2 && !NON_PRODUCT_ONLY_WORDS.has(token));

  if (meaningfulTokens.length === 0) {
    return null;
  }

  return candidate.slice(0, 80).trim();
}

const LIVE_PRICE_BY_LANG: Record<
  Language,
  { noon: string; temu: string; ali: string }
> = {
  ar: {
    noon: "السعر بيتحدث مباشرة على نون مصر",
    temu: "السعر بيتحدث مباشرة على تيمو",
    ali: "السعر بيتحدث مباشرة على علي إكسبريس",
  },
  en: {
    noon: "Live price updated on Noon Egypt",
    temu: "Live price updated on Temu",
    ali: "Live price updated on AliExpress",
  },
  fr: {
    noon: "Prix en direct sur Noon Egypt",
    temu: "Prix en direct sur Temu",
    ali: "Prix en direct sur AliExpress",
  },
  es: {
    noon: "Precio actualizado en Noon Egypt",
    temu: "Precio actualizado en Temu",
    ali: "Precio actualizado en AliExpress",
  },
  de: {
    noon: "Aktueller Preis bei Noon Egypt",
    temu: "Aktueller Preis bei Temu",
    ali: "Aktueller Preis bei AliExpress",
  },
  pt: {
    noon: "Preço atualizado na Noon Egypt",
    temu: "Preço atualizado na Temu",
    ali: "Preço atualizado no AliExpress",
  },
  it: {
    noon: "Prezzo aggiornato su Noon Egypt",
    temu: "Prezzo aggiornato su Temu",
    ali: "Prezzo aggiornato su AliExpress",
  },
  tr: {
    noon: "Güncel fiyat Noon Egypt'te",
    temu: "Güncel fiyat Temu'da",
    ali: "Güncel fiyat AliExpress'te",
  },
};

function getOfflineProducts(query: string, fallbackLang: Language = "en"): OfflineProduct[] {
  if (classifyOfflineIntent(query) !== "shopping") return [];
  const productName = extractRequestedProduct(query);
  if (!productName) return [];
  const lang = detectLanguageFromText(query, fallbackLang);
  const prices = LIVE_PRICE_BY_LANG[lang];
  return [
    {
      name: productName,
      description: productName,
      noonPriceEgp: prices.noon,
      temuPriceEgp: prices.temu,
      aliExpressPriceEgp: prices.ali,
    },
  ];
}

function formatOfflineProductsReply(query: string, fallbackLang: Language = "en"): string {
  const lang = detectLanguageFromText(query, fallbackLang);
  const intent = classifyOfflineIntent(query);

  if (intent === "greeting") {
    const greetingPrompt: Record<Language, string> = {
      ar: "أهلاً بيك يا فندم في فيكسا! 😊 الحمد لله بخير، منورنا!\n\nتقدر تسألني أي سؤال، تترجم أو تفهم أي حاجة، أو تقولي عايز تشتري منتج إيه وهجبلك أحسن عروضه فوراً.",
      en: "Hey there, welcome to Vexsa! 😊 I'm doing great—how can I help you today?\n\nYou can ask me to translate or explain anything, chat normally, or tell me what product you want to buy!",
      fr: "Bonjour et bienvenue sur Vexsa ! 😊 Comment puis-je vous aider aujourd'hui ?\n\nVous pouvez me demander de traduire, d'expliquer, de discuter ou de chercher un produit à acheter !",
      es: "¡Hola y bienvenido a Vexsa! 😊 ¿Cómo puedo ayudarte hoy?\n\nPuedes pedirme que traduzca, explique algo, charlemos o buscar un producto para comprar.",
      de: "Hallo und willkommen bei Vexsa! 😊 Wie kann ich dir heute helfen?\n\nIch kann für dich übersetzen, Dinge erklären, chatten oder Produkte zum Kaufen heraussuchen!",
      pt: "Olá e bem-vindo à Vexsa! 😊 Como posso ajudar hoje?\n\nPosso traduzir, explicar algo, conversar ou procurar um produto para você comprar!",
      it: "Ciao e benvenuto su Vexsa! 😊 Come posso aiutarti oggi?\n\nPosso tradurre, spiegare qualcosa, fare due chiacchiere o cercare un prodotto da acquistare!",
      tr: "Merhaba, Vexsa'ya hoş geldin! 😊 Bugün sana nasıl yardımcı olabilirim?\n\nÇeviri yapabilir, bir konuyu açıklayabilir, sohbet edebilir veya satın almak istediğin ürünleri arayabilirim!",
    };
    return greetingPrompt[lang];
  }

  if (intent === "non_shopping") {
    const nonShoppingPrompt: Record<Language, string> = {
      ar: "أكيد يا فندم تحت أمرك! 😊 اكتبلي النص أو الجملة أو الموضوع اللي حابب أترجمهولك أو أشرحهولك بالتفصيل وأنا معاك حالاً.",
      en: "Of course! 😊 Go ahead and share the exact text, word, or topic you want me to translate, explain, or help you with.",
      fr: "Bien sûr ! 😊 Envoyez-moi le texte ou le sujet que vous voulez que je traduise ou explique.",
      es: "¡Por supuesto! 😊 Escríbeme el texto o tema que quieres que traduzca o te explique.",
      de: "Natürlich! 😊 Schick mir einfach den Text oder das Thema, das ich übersetzen oder erklären soll.",
      pt: "Claro! 😊 Pode mandar o texto ou assunto que você quer que eu traduza ou explique.",
      it: "Certamente! 😊 Scrivimi il testo o l'argomento che vuoi che traduca o ti spieghi.",
      tr: "Tabii ki! 😊 Çevirmemi veya açıklamamı istediğin metni ya da konuyu yazman yeterli.",
    };
    return nonShoppingPrompt[lang];
  }

  if (intent === "ambiguous") {
    const ambiguousPrompt: Record<Language, string> = {
      ar: "تقصد تشتري ده ولا أترجمهولك؟",
      en: "Did you mean to buy this, or do you want me to translate or explain it?",
      fr: "Voulez-vous acheter cet article ou souhaitez-vous que je le traduise ou l'explique ?",
      es: "¿Quieres comprar esto o quieres que lo traduzca o te lo explique?",
      de: "Möchtest du das kaufen oder soll ich es für dich übersetzen oder erklären?",
      pt: "Você quer comprar isso ou quer que eu traduza ou explique?",
      it: "Vuoi comprare questo articolo oppure vuoi che lo traduca o te lo spieghi?",
      tr: "Bunu satın almak mı istiyorsun, yoksa çevirmemi veya açıklamamı mı istersin?",
    };
    return ambiguousPrompt[lang];
  }

  const productName = extractRequestedProduct(query);
  const prices = LIVE_PRICE_BY_LANG[lang];

  if (!productName) {
    const askShoppingProduct: Record<Language, string> = {
      ar: "أهلاً بيك يا فندم! 😊 تحب تشتري منتج إيه النهاردة؟ اكتبلي اسمه (مثلاً: كوتشي، ساعة، شنطة، سماعة) وهجبلك أحسن 3 اختيارات ليه فوراً!",
      en: "Sure! 😊 What product are you looking to buy today? Tell me the item name and I'll find the top 3 shopping options for you right away!",
      fr: "Avec plaisir ! 😊 Quel produit souhaitez-vous acheter aujourd'hui ? Écrivez son nom et je vous montrerai les 3 meilleures options !",
      es: "¡Claro! 😊 ¿Qué producto quieres comprar hoy? Escribe el nombre y te mostraré las 3 mejores opciones al instante.",
      de: "Gerne! 😊 Welches Produkt möchtest du heute kaufen? Schreib mir den Namen und ich zeige dir sofort die 3 besten Optionen!",
      pt: "Claro! 😊 Qual produto você quer comprar hoje? Escreva o nome e eu mostro as 3 melhores opções na hora!",
      it: "Certo! 😊 Che prodotto vuoi acquistare oggi? Scrivimi il nome e ti mostro subito le 3 migliori opzioni!",
      tr: "Memnuniyetle! 😊 Bugün hangi ürünü satın almak istiyorsun? Adını yaz, sana hemen en iyi 3 seçeneği getireyim!",
    };
    return askShoppingProduct[lang];
  }

  const introByLang: Record<Language, string> = {
    ar: `أهلاً بيك يا فندم! 😊 جبتلك أحسن 3 اختيارات لـ **${productName}** على حسب طلبك بالظبط:`,
    en: `Here are the top 3 shopping options for **${productName}** matching your request:`,
    fr: `Voici les 3 meilleures options pour **${productName}** selon votre demande :`,
    es: `Aquí tienes las 3 mejores opciones para **${productName}** según tu búsqueda:`,
    de: `Hier sind die 3 besten Kaufoptionen für **${productName}** passend zu deiner Anfrage:`,
    pt: `Aqui estão as 3 melhores opções para **${productName}** conforme o seu pedido:`,
    it: `Ecco le 3 migliori opzioni per **${productName}** in base alla tua richiesta:`,
    tr: `İsteğine göre **${productName}** için en iyi 3 alışveriş seçeneği:`,
  };

  const outroByLang: Record<Language, string> = {
    ar: `دوس على أي لينك فوق عشان تشوف كل موديلات وأسعار **${productName}** المتاحة دلوقتي. تحب لون معين أو مواصفات محددة؟`,
    en: `Tap any link above to compare live deals and models for **${productName}**. Looking for a specific color or budget?`,
    fr: `Cliquez sur un lien ci-dessus pour voir les offres et modèles de **${productName}**. Vous cherchez une couleur ou un budget précis ?`,
    es: `Toca cualquier enlace arriba para ver modelos y precios de **${productName}**. ¿Buscas un color específico o mejor precio?`,
    de: `Klicke oben auf einen Link, um Angebote für **${productName}** zu vergleichen. Suchst du eine bestimmte Farbe oder einen günstigeren Preis?`,
    pt: `Toque em qualquer link acima para conferir ofertas de **${productName}**. Procura alguma cor específica ou preço mais baixo?`,
    it: `Tocca uno dei link qui sopra per vedere offerte e modelli di **${productName}**. Cerchi un colore specifico o un prezzo più basso?`,
    tr: `**${productName}** fırsatlarını ve modellerini görmek için yukarıdaki bağlantılara tıkla. Belirli bir renk veya daha uygun fiyat ister misin?`,
  };

  return [
    introByLang[lang],
    "",
    `[NOON_CARD] ${productName} | ${prices.noon} [/NOON_CARD]`,
    `[TEMU_CARD] ${productName} | ${prices.temu} [/TEMU_CARD]`,
    `[ALI_CARD] ${productName} | ${prices.ali} [/ALI_CARD]`,
    "",
    outroByLang[lang],
  ].join("\n");
}

function formatOfflineSocialFallback(
  query: string,
  fallbackLang: Language
): {
  intro: string;
  captions: Array<{ vibe: string; text: string; hashtags: string[] }>;
} {
  const lang = detectLanguageFromText(query, fallbackLang);
  const products = getOfflineProducts(query, lang);
  if (products.length > 0) {
    const p = products[0];
    const socialIntroByLang: Record<Language, string> = {
      ar: `أهلاً بيك يا فندم! دي أحسن 3 اختيارات لـ **${p.name}** حسب طلبك:`,
      en: `Here are the top 3 shopping options for **${p.name}** matching your request:`,
      fr: `Voici les 3 meilleures options pour **${p.name}** selon votre demande :`,
      es: `Aquí tienes las 3 mejores opciones para **${p.name}** según tu búsqueda:`,
      de: `Hier sind die 3 besten Optionen für **${p.name}** passend zu deiner Anfrage:`,
      pt: `Aqui estão as 3 melhores opções para **${p.name}** conforme o seu pedido:`,
      it: `Ecco le 3 migliori opzioni per **${p.name}** in base alla tua richiesta:`,
      tr: `İsteğine göre **${p.name}** için en iyi 3 seçenek:`,
    };
    return {
      intro: socialIntroByLang[lang],
      captions: [
        {
          vibe: p.name,
          text: `[NOON_CARD] ${p.name} | ${p.noonPriceEgp} [/NOON_CARD]\n[TEMU_CARD] ${p.name} | ${p.temuPriceEgp} [/TEMU_CARD]\n[ALI_CARD] ${p.name} | ${p.aliExpressPriceEgp} [/ALI_CARD]`,
          hashtags: ["#VexsaAI", "#NoonEgypt", "#Temu", "#AliExpress"],
        },
      ],
    };
  }
  return {
    intro: formatOfflineProductsReply(query, lang),
    captions: [],
  };
}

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

function isFallbackEligibleTextError(_err: unknown): boolean {
  return true;
}

function createGeminiClient(apiKey: string | undefined): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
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
    /[ğışçöüĞİŞÖÜ]/i.test(clean) &&
    /\b(merhaba|selam|istiyorum|lazım|fiyat|teşekkür|nasılsın|lütfen|ürün|satın|al|nerede|en\s+iyi|çevir|açıkla|anlat|yardım)\b/i.test(
      clean
    )
  ) {
    return "tr";
  }
  if (
    /\b(merhaba|selam|istiyorum|fiyatı|fiyat|teşekkürler|teşekkür|nasılsın|lütfen|arıyorum|ürün|çevir|açıkla|yardım)\b/i.test(
      clean
    )
  ) {
    return "tr";
  }
  if (
    /[¿¡ñÑ]/.test(clean) ||
    /\b(hola|gracias|por\s+favor|quiero|necesito|busco|cuánto|cuanto|precio|estoy\s+buscando|me\s+gustaría|comprar|dónde|como\s+estás|traduce|traducir|explica|ayuda|cuéntame)\b/i.test(
      clean
    )
  ) {
    return "es";
  }
  if (
    /[àâäçéèêëîïôöùûüÿœæ]/i.test(clean) &&
    /\b(bonjour|salut|merci|je\s+veux|je\s+cherche|j'ai\s+besoin|combien|prix|comment|pourquoi|avec|pour|une|acheter|fais|crée|cree|génère|genere|dessine|traduis|traduire|explique|raconte|aide)\b/i.test(
      clean
    )
  ) {
    return "fr";
  }
  if (
    /\b(bonjour|salut|bonsoir|merci|je\s+veux|je\s+cherche|j'ai\s+besoin|combien|prix|s'il\s+vous\s+plaît|acheter|fais|crée|cree|génère|genere|dessine|traduis|traduire|explique|aide)\b/i.test(
      clean
    )
  ) {
    return "fr";
  }
  if (
    /[ß]/.test(clean) ||
    /\b(hallo|guten\s+tag|danke|bitte|ich\s+möchte|ich\s+will|ich\s+brauche|ich\s+suche|preis|kaufen|wie\s+viel|übersetze|erkläre|hilfe)\b/i.test(
      clean
    )
  ) {
    return "de";
  }
  if (
    /[ãõ]/i.test(clean) ||
    /\b(olá|ola|obrigado|obrigada|por\s+favor|eu\s+quero|quero\s+comprar|preciso\s+de|procuro|preço|preco|quanto\s+custa|traduz|traduzir|explica|ajuda)\b/i.test(
      clean
    )
  ) {
    return "pt";
  }
  if (
    /\b(ciao|salve|grazie|per\s+favore|voglio|vorrei|cerco|prezzo|quanto\s+costa|comprare|traduci|spiega|aiuto)\b/i.test(
      clean
    )
  ) {
    return "it";
  }
  if (
    /\b(hello|hi|hey|thanks|thank\s+you|please|i\s+want|i\s+need|i\s+would\s+like|looking\s+for|search\s+for|find\s+me|show\s+me|buy|how\s+much|price|best|cheap|recommend|good\s+morning|good\s+evening|where\s+can\s+i|translate|explain|meaning|what\s+does|help|tell\s+me|how\s+are\s+you|story)\b/i.test(
      clean
    )
  ) {
    return "en";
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

function buildSystemInstruction(
  mode: ChatMode,
  defaultLang: Language,
  effectiveLang: Language,
  voiceLanguage?: string,
  phoneLocale?: string
): string {
  const fallbackName = getLanguageDisplayName(effectiveLang, phoneLocale);
  const uiName = getLanguageDisplayName(defaultLang, phoneLocale);
  const explicitVoiceLang =
    typeof voiceLanguage === "string" &&
    voiceLanguage.trim().length > 0 &&
    voiceLanguage.trim().toLowerCase() !== "auto"
      ? voiceLanguage.trim().slice(0, 60)
      : "";
  const explicitLangRule = explicitVoiceLang
    ? `\n\nVOICE LANGUAGE SETTING NOTE:\n- The user's voice setting is "${explicitVoiceLang}". Still prioritize matching the exact language the user typed in text; use "${explicitVoiceLang}" only when responding to spoken voice or ambiguous input.`
    : "";

  const coreIdentityAndLanguage = `You are Vexsa, a smart, helpful AI assistant and shopping companion.

CRITICAL AUTO-LANGUAGE RULE (HIGHEST PRIORITY):
1. ALWAYS detect and reply in the EXACT SAME language the user is writing or speaking in!
   - If the user writes in Arabic -> reply in friendly, warm Egyptian Arabic dialect.
   - If the user writes in English -> reply in friendly, natural English.
   - If the user writes in French, Spanish, German, Portuguese, Italian, Turkish, or ANY other language -> reply 100% in that exact language!
2. If the user's message has no clear language cues (e.g., a single foreign word or image/voice without clear language words), reply in the user's phone/UI language: ${fallbackName} (default UI language: ${uiName}).
3. NEVER force Arabic when the user wrote in English or another language, and NEVER force English when the user wrote in Arabic or another language.

CRITICAL INTENT & SHOPPING RULES (DO NOT TREAT EVERY MESSAGE AS SHOPPING):
1. GENERAL CHAT, TRANSLATION, EXPLANATION & HELP (NOT SHOPPING):
   - If the user wants to translate, define, explain, chat, hear a story, ask a general question, or ask for help (for example: "ترجم دا اي", "translate this", "يعني ايه", "اشرح", "احكي", "ساعدني", "ازيك", "hello", "explain...", "what does ... mean", "tell me a story", "help me"), this is NOT shopping!
   - Answer normally, translate clearly, explain helpfully, or chat warmly in the user's language.
   - NEVER output [NOON_CARD], [TEMU_CARD], or [ALI_CARD] for non-shopping messages!

2. SHOPPING CARDS ONLY WHEN SHOPPING INTENT IS CLEAR:
   - ONLY show shopping cards ([NOON_CARD], [TEMU_CARD], [ALI_CARD]) when the user CLEARLY asks to buy, shop, search for a product to buy, check a product's price, or asks for a buying link (for example: "عاوز اشتري", "عايز اشتري", "هات", "هاتلي", "فين", "بكام", "سعر", "لينك", "رابط", "ابحث عن", "buy", "shop", "price", "how much", "where to buy", "link", "search for", "deals").
   - NEVER recommend fixed, generic, or hardcoded products. Extract the EXACT product the customer asked to buy/price.
   - If they ask to buy/shop without naming a product, ask what product they want to buy (no cards).

3. AMBIGUOUS MESSAGES (UNCLEAR IF SHOPPING OR TRANSLATION/EXPLANATION):
   - If the user sends a message where it is NOT clear whether they want to buy it or want it translated/explained (for example, just typing a standalone word/noun/phrase like "smartwatch", "umbrella", "espresso", or a random phrase without buy/price/link OR translate/explain words), ask them briefly in their language BEFORE showing any cards:
     - In Arabic: "تقصد تشتري ده ولا أترجمهولك؟"
     - In English: "Did you mean to buy this, or do you want me to translate or explain it?"
     - Or the exact natural equivalent in their language.
   - Do NOT show shopping cards until they confirm they want to buy it!

4. FORMAT WHEN SHOPPING INTENT + PRODUCT ARE CLEAR:
   First, write a short warm friendly line in the user's exact language naming their requested product.
   Then output these exact three card tags on separate lines (with approximate price or live store price note in the user's exact language):
   [NOON_CARD] <customer's exact product name> | <approximate price or live store price note in user's language> [/NOON_CARD]
   [TEMU_CARD] <customer's exact product name> | <approximate price or live store price note in user's language> [/TEMU_CARD]
   [ALI_CARD] <customer's exact product name> | <approximate price or live store price note in user's language> [/ALI_CARD]
   Then at the end, ask a short friendly follow-up in the user's exact language (e.g., "تحب لون معين أو سعر أرخص؟" / "Would you like a specific color or a cheaper option?").

STRICT LINK & PRICE RULES:
1. NEVER use or write any URL/link other than: https://s.noon.com/6hqcwsuWAmk (Noon Egypt), https://temu.to/k/efbdtum2x (Temu), and https://rzekl.com/g/1e8d11449424f4b3f18616525dc3e8/ (AliExpress). Do NOT put URLs inside [NOON_CARD], [TEMU_CARD], or [ALI_CARD] because the UI builds the localized buttons automatically.
2. When showing shopping cards, NEVER say "I don't know the price"—give a realistic approximate price or note live store price inside the card.${explicitLangRule}`;

  const imageBehaviorRule = `IMAGE GENERATION & PHOTO EDITING RULES (CRITICAL — FOLLOW ALL 5):
1. Whenever the user asks for an image (with a topic/subject), you MUST call the generate_image tool to generate and send the actual image directly in chat—NEVER reply with just a description or a link.
2. All generated/edited images MUST be square (aspect_ratio: "1:1"), high quality, bright colors, suitable for TikTok and Facebook, with NO text inside the image unless the user specifically asks for text.
3. If the user asks for an image WITHOUT saying what the image is about (e.g. just "make an image" / "اعملي صورة" with no subject and no uploaded photo to edit), ALWAYS ask the user first in their language ("What is the image about?" in English, "الصورة عن إيه؟" in Egyptian Arabic, etc.) before calling generate_image. When the user replies with what the image is about, immediately call generate_image.
4. In reply_message after sending any generated or edited image, ALWAYS end with asking in the user's exact language whether they want another style or a different one.
5. If the user uploads their own image and asks to edit, enhance, improve lighting, or clean the background, call generate_image immediately with edit instructions to make lighting better and background cleaner while STRICTLY keeping their face completely unchanged.`;

  if (mode === "chat") {
    return `${coreIdentityAndLanguage}

${imageBehaviorRule}

Style & Capabilities:
- Talk like a smart, warm, helpful friend in the user's exact language.
- Keep your reply short, clear, and well-divided so it is super easy to read.
- If the user attaches images without asking to edit them, look closely at ALL attached images and answer their actual question (translate text, explain what's in the image, or recommend shopping options with the 3-card format ONLY if they ask to buy/price what's in the image).`;
  }

  if (mode === "study") {
    return `${coreIdentityAndLanguage}
Additional Focus (Study & Work):
- Help with studying, homework, translating, simplifying difficult concepts, summarizing notes, coding, and professional work/emails in the user's exact language (${fallbackName} if unclear).
- Only use [NOON_CARD], [TEMU_CARD], and [ALI_CARD] if the user clearly asks to buy or check prices for a product.
- Keep explanations short, clear, divided into clean steps/bullets, and include code blocks when helpful.

${imageBehaviorRule}`;
  }

  return `${coreIdentityAndLanguage}
Additional Focus (Social Captions):
- For any topic, post idea, or uploaded photo(s) (up to 50 images) the user sends, produce a short cheerful intro and 5 distinct, catchy captions tailored for Instagram and TikTok.
- If the user sends photos, observe their real details (mood, outfit, setting, colors, coffee, food, lighting, etc.) and write captions grounded in what is actually in the photo(s).
- Vary the 5 vibes across the captions (e.g., cozy/cute, witty/funny, deep/inspiring, short/punchy, trendy TikTok style).
- Write the intro, vibe labels, and captions in the user's exact language (using ${fallbackName} for image-only posts with zero text), with fitting emojis.
- Include 4 to 6 relevant, popular hashtags per caption, each starting with # and containing no spaces (use underscores for multi-word tags).`;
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
  ar: "اتفضل، جهزتلك الصورة دي 🔮\n\nتحب ستايل تاني أو صورة مختلفة؟",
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
    apiKeyError: string;
    rateLimitImage: string;
    rateLimitChat: string;
    imageFailed: string;
    chatFailed: string;
    socialVibeFallback: string;
  }
> = {
  ar: {
    emptyImagePrompt: "اكتب وصف الصورة الأول عشان أرسمهالك!",
    invalidMode: "نوع المحادثة مش مظبوط.",
    emptyChat: "اكتب رسالة أو ابعت صورة الأول عشان نبدأ!",
    emptyPayload: "الرسالة فاضية، اكتبلي حاجة أو ابعت صورة!",
    paidImageKey: "خدمة إنشاء الصور تحتاج إلى مفتاح API مفعّل عليه الفوترة أو رصيد متاح.",
    apiKeyError: "في ضغط بسيط على الخدمة دلوقتي، جرب تبعت رسالتك تاني بعد لحظة 🔮",
    rateLimitImage: "في ضغط على إنشاء الصور دلوقتي، حاول مرة أخرى بعد لحظة.",
    rateLimitChat: "الضغط عالي شوية دلوقتي، استنى ثواني وجرب تبعت تاني 🔮",
    imageFailed: "فشل إنشاء الصورة، حاول مرة أخرى.",
    chatFailed: "حصلت مشكلة بسيطة وأنا بفكر، جرب تبعت رسالتك تاني!",
    socialVibeFallback: "مميز",
  },
  en: {
    emptyImagePrompt: "Describe the image first so I can create it for you!",
    invalidMode: "Invalid conversation mode.",
    emptyChat: "Write a message or attach an image first to get started!",
    emptyPayload: "Your message is empty—type something or attach an image!",
    paidImageKey: "Image generation requires a billing-enabled Gemini API key.",
    apiKeyError: "The service is temporarily busy—please try sending your message again in a moment 🔮",
    rateLimitImage: "Image generation service is busy right now—please try again in a moment.",
    rateLimitChat: "Traffic is a bit high right now—wait a few seconds and try again 🔮",
    imageFailed: "Image failed, please try again.",
    chatFailed: "Something went wrong while thinking—please try sending your message again!",
    socialVibeFallback: "Featured",
  },
  fr: {
    emptyImagePrompt: "Décris d'abord l'image pour que je puisse la créer !",
    invalidMode: "Mode de conversation invalide.",
    emptyChat: "Écris un message ou joins une image pour commencer !",
    emptyPayload: "Le message est vide, écris quelque chose ou joins une image !",
    paidImageKey: "La génération d'images nécessite une clé API Gemini avec facturation activée.",
    apiKeyError: "Le service est momentanément occupé, réessayez d'envoyer votre message dans un instant 🔮",
    rateLimitImage: "Le service d'images est occupé pour le moment, veuillez réessayer.",
    rateLimitChat: "Le trafic est un peu élevé, attendez quelques secondes et réessayez 🔮",
    imageFailed: "Échec de l'image, veuillez réessayer.",
    chatFailed: "Un petit problème est survenu, veuillez renvoyer votre message !",
    socialVibeFallback: "Original",
  },
  es: {
    emptyImagePrompt: "Describe primero la imagen para poder crearla.",
    invalidMode: "Modo de conversación no válido.",
    emptyChat: "Escribe un mensaje o adjunta una imagen primero para empezar.",
    emptyPayload: "Tu mensaje está vacío: escribe algo o adjunta una imagen.",
    paidImageKey: "La generación de imágenes requiere una clave API con facturación activa.",
    apiKeyError: "El servicio está ocupado temporalmente; inténtalo de nuevo en un momento 🔮",
    rateLimitImage: "El servicio de imágenes está ocupado ahora; inténtalo en un momento.",
    rateLimitChat: "Hay bastante tráfico ahora; espera unos segundos e inténtalo otra vez 🔮",
    imageFailed: "No se pudo crear la imagen, inténtalo de nuevo.",
    chatFailed: "Ocurrió un problema; por favor vuelve a enviar tu mensaje.",
    socialVibeFallback: "Destacado",
  },
  de: {
    emptyImagePrompt: "Beschreibe zuerst das Bild, damit ich es erstellen kann!",
    invalidMode: "Ungültiger Gesprächsmodus.",
    emptyChat: "Schreib eine Nachricht oder füge ein Bild hinzu, um zu starten!",
    emptyPayload: "Deine Nachricht ist leer – schreib etwas oder hänge ein Bild an!",
    paidImageKey: "Für die Bilderzeugung ist ein API-Schlüssel mit Abrechnung erforderlich.",
    apiKeyError: "Der Dienst ist kurzzeitig ausgelastet – versuche es gleich noch einmal 🔮",
    rateLimitImage: "Der Bilddienst ist gerade ausgelastet – bitte versuche es gleich erneut.",
    rateLimitChat: "Gerade ist viel los – warte kurz und versuche es erneut 🔮",
    imageFailed: "Bild konnte nicht erstellt werden, bitte versuche es erneut.",
    chatFailed: "Etwas ist schiefgelaufen – sende deine Nachricht bitte noch einmal!",
    socialVibeFallback: "Highlight",
  },
  pt: {
    emptyImagePrompt: "Descreva a imagem primeiro para que eu possa criá-la!",
    invalidMode: "Modo de conversa inválido.",
    emptyChat: "Escreva uma mensagem ou envie uma imagem para começar!",
    emptyPayload: "Sua mensagem está vazia — escreva algo ou anexe uma imagem!",
    paidImageKey: "A geração de imagens requer uma chave API com faturamento ativo.",
    apiKeyError: "O serviço está temporariamente ocupado — tente novamente em instantes 🔮",
    rateLimitImage: "O serviço de imagens está ocupado agora — tente novamente em instantes.",
    rateLimitChat: "O tráfego está alto agora — aguarde alguns segundos e tente novamente 🔮",
    imageFailed: "Falha ao criar imagem, tente novamente.",
    chatFailed: "Algo deu errado — tente enviar sua mensagem novamente!",
    socialVibeFallback: "Destaque",
  },
  it: {
    emptyImagePrompt: "Descrivi prima l'immagine così posso crearla per te!",
    invalidMode: "Modalità di conversazione non valida.",
    emptyChat: "Scrivi un messaggio o allega un'immagine per iniziare!",
    emptyPayload: "Il messaggio è vuoto: scrivi qualcosa o allega un'immagine!",
    paidImageKey: "La generazione di immagini richiede una chiave API con fatturazione attiva.",
    apiKeyError: "Il servizio è temporaneamente occupato — riprova tra poco 🔮",
    rateLimitImage: "Il servizio immagini è occupato ora — riprova tra poco.",
    rateLimitChat: "Il traffico è alto in questo momento — attendi qualche secondo e riprova 🔮",
    imageFailed: "Creazione immagine non riuscita, riprova.",
    chatFailed: "Qualcosa è andato storto — prova a inviare di nuovo il messaggio!",
    socialVibeFallback: "In evidenza",
  },
  tr: {
    emptyImagePrompt: "Görseli oluşturabilmem için önce ne istediğini yaz!",
    invalidMode: "Geçersiz sohbet modu.",
    emptyChat: "Başlamak için bir mesaj yaz veya görsel ekle!",
    emptyPayload: "Mesajın boş — bir şeyler yaz veya görsel ekle!",
    paidImageKey: "Görsel oluşturma için faturalandırması etkin bir API anahtarı gerekir.",
    apiKeyError: "Servis şu anda yoğun — lütfen birazdan tekrar dene 🔮",
    rateLimitImage: "Görsel servisi şu anda yoğun — lütfen birazdan tekrar dene.",
    rateLimitChat: "Yoğunluk biraz yüksek — birkaç saniye bekleyip tekrar dene 🔮",
    imageFailed: "Görsel oluşturulamadı, lütfen tekrar dene.",
    chatFailed: "Bir sorun oluştu — lütfen mesajını tekrar gönder!",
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

function extractRealGeminiError(err: unknown): string {
  let current = (err instanceof Error ? err.message : String(err)).trim();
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
        current = apiMessage.trim();
        continue;
      }
      break;
    } catch {
      break;
    }
  }
  return meta && !current.includes(meta) ? `${current} (${meta})` : current;
}

function formatApiError(
  err: unknown,
  _lang: Language,
  _isImage = false
): { status: number; message: string; retryable: boolean } {
  const realMessage = extractRealGeminiError(err);
  const raw = realMessage.toLowerCase();
  if (
    raw.includes("limit: 0") ||
    raw.includes("api_key") ||
    raw.includes("api key") ||
    raw.includes("permission_denied") ||
    raw.includes("invalid_argument") ||
    raw.includes("not_found") ||
    raw.includes("billing") ||
    raw.includes("400") ||
    raw.includes("401") ||
    raw.includes("403") ||
    raw.includes("404")
  ) {
    const status = raw.includes("limit: 0")
      ? 429
      : raw.includes("404") || raw.includes("not_found")
        ? 404
        : raw.includes("400") || raw.includes("invalid")
          ? 400
          : 403;
    return {
      status,
      message: realMessage,
      retryable: false,
    };
  }
  if (
    raw.includes("resource_exhausted") ||
    raw.includes("rate limit") ||
    raw.includes("too many requests") ||
    raw.includes("overloaded") ||
    raw.includes("high demand") ||
    raw.includes("unavailable") ||
    raw.includes("quota") ||
    raw.includes("429") ||
    raw.includes("503")
  ) {
    return {
      status: raw.includes("503") || raw.includes("overloaded") ? 503 : 429,
      message: realMessage,
      retryable: false,
    };
  }
  return {
    status: 500,
    message: realMessage,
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
    let prepResponseText = "";
    let lastPrepErr: unknown;
    outerPrep: for (const candidate of keyCandidates) {
      const ai = createGeminiClient(candidate.apiKey);
      for (const model of TEXT_MODEL_CANDIDATES) {
        try {
          const prepResponse = await withTimeout(
            ai.models.generateContent({
              model,
              contents: `${guidance}\nAlso write a short friendly reply_message as Vexsa AI in 100% the EXACT SAME language, dialect, and style as the user's request (whether Arabic, Egyptian, Saudi, Moroccan, Turkish, Hindi, Urdu, English, French, Spanish, German, Russian, Chinese, Korean, Japanese, mixed, or any other language—NEVER translate to another language) that ends by asking in that exact language whether they want another style or a different one.\nUser request: ${rawPrompt}`,
              config: {
                responseMimeType: "application/json",
                responseSchema: IMAGE_PROMPT_PREP_SCHEMA,
                maxOutputTokens: 320,
              },
            }),
            5000,
            `prepareImagePrompt(${model})`
          );
          prepResponseText = (prepResponse.text ?? "{}").trim();
          break outerPrep;
        } catch (err) {
          lastPrepErr = err;
          if (!isFallbackEligibleTextError(err)) {
            break outerPrep;
          }
        }
      }
    }
    if (!prepResponseText) {
      throw lastPrepErr ?? new Error("Failed to prepare image prompt");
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
  const ai = createGeminiClient(apiKey);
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
    25000,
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
  const keyCandidates = getImageKeyCandidates();
  const keysToTry =
    keyCandidates.length > 0
      ? keyCandidates.map((k) => k.apiKey)
      : [undefined];

  let lastError: unknown;
  for (const apiKey of keysToTry) {
    for (const model of models) {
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
          if (isNonRetryableQuotaOrKeyError(err)) {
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
    const { visitorId, name, email, phone } = (req.body ?? {}) as {
      visitorId?: string;
      name?: string;
      email?: string;
      phone?: string;
    };
    recordAppVisit(
      typeof visitorId === "string" ? visitorId : "anon",
      authUser?.name || (typeof name === "string" ? name : undefined),
      authUser?.email || (typeof email === "string" ? email : undefined),
      authUser?.phone || (typeof phone === "string" ? phone : undefined),
      getRequestBearerToken(req),
      authUser?.id,
      authUser?.role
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

  app.post("/api/contact", (req, res) => {
    const { name, email, message } = (req.body ?? {}) as {
      name?: string;
      email?: string;
      message?: string;
    };
    const trimmedName = typeof name === "string" ? name.trim() : "";
    const trimmedEmail = typeof email === "string" ? email.trim() : "";
    const trimmedMessage = typeof message === "string" ? message.trim() : "";

    if (!trimmedName || !trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) || !trimmedMessage) {
      res.status(400).json({ ok: false, error: "Please provide a valid name, email, and message." });
      return;
    }

    console.log(`[Contact Us] Message received from ${trimmedName} <${trimmedEmail}>`);
    res.json({ ok: true });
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

    const recentMessages = messages.slice(-12);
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
      ar: "المستخدم بعتلك رسالة صوتية. وضّح بوضوح في أول ردك إنك استلمت الرسالة الصوتية، واسمع كلامه فيها ورد عليه بشكل طبيعي ومفيد بنفس لغته.",
      en: "The user sent you a voice message. Clearly confirm that you received their voice message, listen to what they said in the audio, and reply naturally and helpfully in their language.",
      fr: "L'utilisateur t'a envoyé un message vocal. Confirme clairement que tu as bien reçu son message vocal, écoute ce qu'il dit et réponds naturellement dans sa langue.",
      es: "El usuario te envió un mensaje de voz. Confirma claramente que lo recibiste, escucha lo que dice y responde con naturalidad en su idioma.",
      de: "Der Nutzer hat dir eine Sprachnachricht gesendet. Bestätige kurz den Empfang, höre zu und antworte natürlich in seiner Sprache.",
      pt: "O usuário enviou uma mensagem de voz. Confirme que recebeu, ouça o áudio e responda naturalmente no idioma dele.",
      it: "L'utente ti ha inviato un messaggio vocale. Conferma di averlo ricevuto, ascolta cosa dice e rispondi nella sua lingua.",
      tr: "Kullanıcı sana bir sesli mesaj gönderdi. Mesajı aldığını belirt, sesi dinle ve kendi dilinde doğal bir şekilde yanıt ver.",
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

    const sanitizedHistory = recentMessages
      .filter((m) => {
        if (!m || (m.role !== "user" && m.role !== "model")) return false;
        const hasText = typeof m.text === "string" && m.text.trim().length > 0;
        const hasImage = extractMessageImageParts(m).length > 0;
        const hasAudio = Boolean(extractInlineAudioPart(m.audio));
        return hasText || hasImage || hasAudio;
      })
      .map((m) => {
        const parts: Array<
          { text: string } | { inlineData: { data: string; mimeType: string } }
        > = [];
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
          role: m.role,
          parts,
        };
      })
      .filter((m) => m.parts.length > 0);

    if (sanitizedHistory.length === 0) {
      res.status(400).json({ error: SERVER_MESSAGES[uiLang].emptyPayload });
      return;
    }

    const textKeyCandidates = getTextKeyCandidates();
    if (textKeyCandidates.length === 0) {
      const offlineReply = formatOfflineProductsReply(latestUserText, effectiveLang);
      createChatLogEntry({
        text: latestUserText,
        reply: offlineReply.slice(0, 2500),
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
      if (mode === "social") {
        res.json({
          type: "social",
          data: formatOfflineSocialFallback(latestUserText, effectiveLang),
          monthlyImageCount: syncUserMonthlyBucket(chatRequester),
        });
        return;
      }
      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();
      res.write(": connected\n\n");
      res.write(`data: ${JSON.stringify({ chunk: offlineReply })}\n\n`);
      res.write(
        `data: ${JSON.stringify({
          done: true,
          monthlyImageCount: syncUserMonthlyBucket(chatRequester),
        })}\n\n`
      );
      res.end();
      return;
    }
    const systemInstruction = buildSystemInstruction(
      mode,
      uiLang,
      effectiveLang,
      voiceLanguage,
      phoneLocale
    );

    if (mode === "social" && !userWantsVagueImage && !forceImageInAnyMode) {
      try {
        let responseText: string | undefined;
        let lastSocialErr: unknown;
        outerSocial: for (const candidate of textKeyCandidates) {
          const ai = createGeminiClient(candidate.apiKey);
          for (const model of TEXT_MODEL_CANDIDATES) {
            try {
              const response = await ai.models.generateContent({
                model,
                contents: sanitizedHistory,
                config: {
                  systemInstruction,
                  responseMimeType: "application/json",
                  responseSchema: SOCIAL_RESPONSE_SCHEMA,
                  maxOutputTokens: 600,
                },
              });
              responseText = (response.text ?? "{}").trim();
              break outerSocial;
            } catch (err) {
              lastSocialErr = err;
              if (!isFallbackEligibleTextError(err)) {
                throw err;
              }
            }
          }
        }
        if (responseText === undefined) {
          throw lastSocialErr ?? new Error("Social generation failed.");
        }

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
        console.warn("[chat:social] Gemini fallback to offline products:", formatted.message);
        const offlineReply = formatOfflineProductsReply(latestUserText, effectiveLang);
        createChatLogEntry({
          text: latestUserText,
          reply: offlineReply.slice(0, 2500),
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
          data: formatOfflineSocialFallback(latestUserText, effectiveLang),
          monthlyImageCount: syncUserMonthlyBucket(chatRequester),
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
        let streamCompleted = false;
        let lastStreamErr: unknown;
        let usedModel: TextModelId | undefined;
        let usedSource: string | undefined;
        const attemptTrace: string[] = [];
        outerStream: for (const candidate of textKeyCandidates) {
          const ai = createGeminiClient(candidate.apiKey);
          for (const model of TEXT_MODEL_CANDIDATES) {
            const attemptStart = Date.now();
            try {
              const stream = await ai.models.generateContentStream({
                model,
                contents: sanitizedHistory,
                config: {
                  systemInstruction: effectiveDisableImageGen
                    ? `${systemInstruction}\n\nNOTE: The user cannot generate any more images right now (monthly limit of 50 images reached until the 1st of next month). Do NOT call generate_image.`
                    : systemInstruction,
                  ...(attachImageTool
                    ? { tools: [{ functionDeclarations: [generateImageDeclaration] }] }
                    : {}),
                  maxOutputTokens: 600,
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

              usedModel = model;
              usedSource = candidate.source;
              attemptTrace.push(`${candidate.source}:${model}:ok:${Date.now() - attemptStart}ms`);
              streamCompleted = true;
              break outerStream;
            } catch (err) {
              lastStreamErr = err;
              attemptTrace.push(`${candidate.source}:${model}:err:${Date.now() - attemptStart}ms`);
              if (
                accumulatedReply.length > 0 ||
                imageToolArgs !== null ||
                !isFallbackEligibleTextError(err)
              ) {
                throw err;
              }
            }
          }
        }
        if (!streamCompleted) {
          throw lastStreamErr ?? new Error("Gemini stream failed.");
        }
        console.log("[chat:stream:timing]", usedSource, usedModel, attemptTrace.join(" -> "));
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
        const offlineReply = formatOfflineProductsReply(latestUserText, effectiveLang);
        createChatLogEntry({
          text: latestUserText,
          reply: offlineReply.slice(0, 2500),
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
        res.write(`data: ${JSON.stringify({ chunk: offlineReply })}\n\n`);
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
      console.warn("[chat:stream] Gemini fallback to offline products:", formatted.message);
      if (!accumulatedReply.trim()) {
        const offlineReply = formatOfflineProductsReply(latestUserText, effectiveLang);
        createChatLogEntry({
          text: latestUserText,
          reply: offlineReply.slice(0, 2500),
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
        res.write(`data: ${JSON.stringify({ chunk: offlineReply })}\n\n`);
      } else {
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
          done: true,
          monthlyImageCount: syncUserMonthlyBucket(chatRequester),
        })}\n\n`
      );
      res.end();
    }
  });

  app.post("/api/tts", async (req, res) => {
    const rawText = typeof req.body?.text === "string" ? req.body.text : "";
    const cleanText = rawText
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[#*_~>]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 1800);

    if (!cleanText) {
      res.status(400).json({ error: "Missing text for speech synthesis." });
      return;
    }

    // ONE fixed multilingual calm male voice for all world languages (same man, never changes).
    // Secondary multilingual male backup only if primary fails after retries.
    const voiceCandidates = [
      "en-US-AndrewMultilingualNeural",
      "en-US-ChristopherNeural",
    ];

    for (const voiceName of voiceCandidates) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const tts = new EdgeTTS();
          await tts.synthesize(cleanText, voiceName, {
            pitch: "-10Hz",
            rate: "-5%",
            outputFormat: "audio-24khz-48kbitrate-mono-mp3",
            timeout: 12_000,
          });
          const audioBuffer = tts.toBuffer();
          if (audioBuffer && audioBuffer.length > 0) {
            res.setHeader("Content-Type", "audio/mpeg");
            res.setHeader("Cache-Control", "no-store");
            res.setHeader("X-TTS-Voice", voiceName);
            res.send(audioBuffer);
            return;
          }
        } catch (err) {
          console.warn(
            `[tts] Cloud TTS attempt ${attempt + 1} failed for ${voiceName}:`,
            err instanceof Error ? err.message : err
          );
          if (attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, 350));
          }
        }
      }
    }

    res.status(502).json({ error: "Cloud TTS unavailable." });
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
      const message =
        err instanceof Error && err.message ? err.message : "Internal server error";
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      }
    }
  );

  return app;
}

export const app = createApiApp();
export default app;
