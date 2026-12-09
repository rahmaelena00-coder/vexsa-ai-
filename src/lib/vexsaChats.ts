export const VEXSA_CHATS_STORAGE_KEY = "vexsa_chats";
export const VEXSA_USERS_STORAGE_KEY = "vexsa_local_users_v1";
const VEXSA_VISITOR_ID_KEY = "vexsa_visitor_id";
const MAX_STORED_CHATS = 1000;
const MAX_STORED_USERS = 500;

export interface VexsaChatEntry {
  id: string;
  date: string;
  time?: string;
  timestamp?: number;
  visitorId: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  mode?: string;
  conversationId?: string;
  conversationTitle?: string;
  userMessage: string;
  botReply: string;
}

export interface LocalAdminUser {
  id: string;
  visitorId: string;
  name: string;
  email: string;
  phone?: string;
  enteredAt: number;
  lastSeenAt: number;
  messageCount: number;
}

let memoryVisitorId: string | null = null;

function generateRandomVisitorId(): string {
  const num = 1000 + Math.floor(Math.random() * 9000);
  return `visitor-${num}`;
}

export function getVexsaVisitorId(): string {
  if (memoryVisitorId) return memoryVisitorId;
  try {
    const existing = localStorage.getItem(VEXSA_VISITOR_ID_KEY);
    if (existing && /^visitor-\d+$/.test(existing.trim())) {
      memoryVisitorId = existing.trim();
      return memoryVisitorId;
    }
    const created = generateRandomVisitorId();
    localStorage.setItem(VEXSA_VISITOR_ID_KEY, created);
    memoryVisitorId = created;
    return created;
  } catch {
    memoryVisitorId = generateRandomVisitorId();
    return memoryVisitorId;
  }
}

function normalizeEmail(email?: string): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function normalizePhone(phone?: string): string {
  return typeof phone === "string" ? phone.trim() : "";
}

function readStoredUsersRaw(): LocalAdminUser[] {
  try {
    const raw = localStorage.getItem(VEXSA_USERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const users: LocalAdminUser[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const record = item as Partial<LocalAdminUser>;
      const id = typeof record.id === "string" ? record.id.trim() : "";
      const visitorId =
        typeof record.visitorId === "string" && record.visitorId.trim()
          ? record.visitorId.trim()
          : id || "visitor-0000";
      if (!id && !visitorId) continue;
      users.push({
        id: id || visitorId,
        visitorId,
        name:
          typeof record.name === "string" && record.name.trim()
            ? record.name.trim()
            : "User",
        email: normalizeEmail(record.email),
        ...(normalizePhone(record.phone)
          ? { phone: normalizePhone(record.phone) }
          : {}),
        enteredAt:
          typeof record.enteredAt === "number" && Number.isFinite(record.enteredAt)
            ? record.enteredAt
            : Date.now(),
        lastSeenAt:
          typeof record.lastSeenAt === "number" && Number.isFinite(record.lastSeenAt)
            ? record.lastSeenAt
            : Date.now(),
        messageCount:
          typeof record.messageCount === "number" && Number.isFinite(record.messageCount)
            ? record.messageCount
            : 0,
      });
    }
    return users;
  } catch {
    return [];
  }
}

function writeStoredUsers(users: LocalAdminUser[]): void {
  const sorted = [...users].sort((a, b) => b.lastSeenAt - a.lastSeenAt);
  const sliced =
    sorted.length > MAX_STORED_USERS ? sorted.slice(0, MAX_STORED_USERS) : sorted;
  try {
    localStorage.setItem(VEXSA_USERS_STORAGE_KEY, JSON.stringify(sliced));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertLocalAdminUser(params: {
  id?: string;
  visitorId?: string;
  name?: string;
  email?: string;
  phone?: string;
}): LocalAdminUser | null {
  if (typeof window === "undefined") return null;
  try {
    const cleanId = typeof params.id === "string" ? params.id.trim() : "";
    const cleanVisitor =
      typeof params.visitorId === "string" && params.visitorId.trim()
        ? params.visitorId.trim()
        : getVexsaVisitorId();
    const cleanEmail = normalizeEmail(params.email);
    const cleanPhone = normalizePhone(params.phone);
    const cleanName = typeof params.name === "string" ? params.name.trim() : "";

    const users = readStoredUsersRaw();
    const now = Date.now();

    const idx = users.findIndex((u) => {
      if (cleanId && u.id === cleanId) return true;
      if (cleanEmail && cleanEmail.includes("@") && u.email === cleanEmail) return true;
      if (cleanPhone && u.phone === cleanPhone) return true;
      if (!cleanId && !cleanEmail && !cleanPhone && cleanVisitor && u.visitorId === cleanVisitor) {
        return true;
      }
      return false;
    });

    if (idx >= 0) {
      const prev = users[idx];
      const updated: LocalAdminUser = {
        ...prev,
        id: cleanId || prev.id,
        visitorId: cleanVisitor || prev.visitorId,
        name:
          cleanName && cleanName !== "User" && cleanName !== "Visitor"
            ? cleanName
            : prev.name,
        email: cleanEmail || prev.email,
        ...(cleanPhone || prev.phone ? { phone: cleanPhone || prev.phone } : {}),
        lastSeenAt: now,
      };
      users[idx] = updated;
      writeStoredUsers(users);
      return updated;
    }

    const fallbackId =
      cleanId ||
      (cleanEmail && cleanEmail.includes("@") ? cleanEmail : "") ||
      cleanPhone ||
      cleanVisitor;
    const created: LocalAdminUser = {
      id: fallbackId,
      visitorId: cleanVisitor,
      name: cleanName || (cleanEmail ? cleanEmail.split("@")[0] : "") || cleanPhone || "Visitor",
      email: cleanEmail,
      ...(cleanPhone ? { phone: cleanPhone } : {}),
      enteredAt: now,
      lastSeenAt: now,
      messageCount: 0,
    };
    users.push(created);
    writeStoredUsers(users);
    return created;
  } catch {
    return null;
  }
}

export function loadVexsaChats(): VexsaChatEntry[] {
  try {
    const raw = localStorage.getItem(VEXSA_CHATS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const normalized: VexsaChatEntry[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i] as Record<string, unknown> | null;
      if (!item || typeof item !== "object") continue;

      const rawDate = typeof item.date === "string" ? item.date.trim() : "";
      const rawTime = typeof item.time === "string" ? item.time.trim() : "";
      const date =
        rawDate && rawTime && !rawDate.includes(rawTime)
          ? `${rawDate} ${rawTime}`
          : rawDate || rawTime;

      const visitorId =
        typeof item.visitorId === "string" && item.visitorId.trim()
          ? item.visitorId.trim()
          : "visitor-0000";
      const userMessage =
        typeof item.userMessage === "string" ? item.userMessage : "";
      const botReply =
        typeof item.botReply === "string" ? item.botReply : "";
      const id =
        typeof item.id === "string" && item.id.trim()
          ? item.id
          : `row_${i}_${date}_${visitorId}`;
      const timestamp =
        typeof item.timestamp === "number" && Number.isFinite(item.timestamp)
          ? item.timestamp
          : undefined;

      normalized.push({
        id,
        date,
        ...(rawTime ? { time: rawTime } : {}),
        ...(timestamp !== undefined ? { timestamp } : {}),
        visitorId,
        ...(typeof item.userId === "string" && item.userId.trim()
          ? { userId: item.userId.trim() }
          : {}),
        ...(typeof item.userName === "string" && item.userName.trim()
          ? { userName: item.userName.trim() }
          : {}),
        ...(typeof item.userEmail === "string" && item.userEmail.trim()
          ? { userEmail: normalizeEmail(item.userEmail) }
          : {}),
        ...(typeof item.userPhone === "string" && item.userPhone.trim()
          ? { userPhone: normalizePhone(item.userPhone) }
          : {}),
        ...(typeof item.mode === "string" && item.mode.trim()
          ? { mode: item.mode.trim() }
          : {}),
        ...(typeof item.conversationId === "string" && item.conversationId.trim()
          ? { conversationId: item.conversationId.trim() }
          : {}),
        ...(typeof item.conversationTitle === "string" && item.conversationTitle.trim()
          ? { conversationTitle: item.conversationTitle.trim() }
          : {}),
        userMessage,
        botReply,
      });
    }
    return normalized;
  } catch {
    return [];
  }
}

export function loadVexsaChatsNewestFirst(): VexsaChatEntry[] {
  const entries = loadVexsaChats();
  return entries
    .map((entry, idx) => ({ entry, idx }))
    .sort((a, b) => {
      if (
        typeof a.entry.timestamp === "number" &&
        typeof b.entry.timestamp === "number" &&
        b.entry.timestamp !== a.entry.timestamp
      ) {
        return b.entry.timestamp - a.entry.timestamp;
      }
      return b.idx - a.idx;
    })
    .map((item) => item.entry);
}

function writeVexsaChatsArray(entries: VexsaChatEntry[]): void {
  const limits = [MAX_STORED_CHATS, 300, 100, 25];
  for (const limit of limits) {
    const slice =
      entries.length > limit ? entries.slice(entries.length - limit) : entries;
    try {
      localStorage.setItem(VEXSA_CHATS_STORAGE_KEY, JSON.stringify(slice));
      return;
    } catch {
      // Try smaller slice if localStorage quota is tight
    }
  }
}

export function saveVexsaChatTurn(params: {
  id: string;
  userMessage: string;
  botReply: string;
  visitorId?: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  mode?: string;
  conversationId?: string;
  conversationTitle?: string;
}): void {
  try {
    const now = new Date();
    const datePart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(now.getDate()).padStart(2, "0")}`;
    const timePart = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
    const date = `${datePart} ${timePart}`;

    const resolvedVisitorId = params.visitorId || getVexsaVisitorId();
    const cleanEmail = normalizeEmail(params.userEmail);
    const cleanPhone = normalizePhone(params.userPhone);
    const cleanUserId = typeof params.userId === "string" ? params.userId.trim() : "";
    const cleanUserName = typeof params.userName === "string" ? params.userName.trim() : "";

    const raw = localStorage.getItem(VEXSA_CHATS_STORAGE_KEY);
    let existing: VexsaChatEntry[] = [];
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          existing = parsed as VexsaChatEntry[];
        }
      } catch {
        existing = [];
      }
    }

    const idx = existing.findIndex((entry) => entry && entry.id === params.id);
    if (idx >= 0) {
      existing[idx] = {
        ...existing[idx],
        userMessage: params.userMessage,
        botReply: params.botReply,
        ...(cleanUserId ? { userId: cleanUserId } : {}),
        ...(cleanUserName ? { userName: cleanUserName } : {}),
        ...(cleanEmail ? { userEmail: cleanEmail } : {}),
        ...(cleanPhone ? { userPhone: cleanPhone } : {}),
        ...(params.mode ? { mode: params.mode } : {}),
        ...(params.conversationId ? { conversationId: params.conversationId } : {}),
        ...(params.conversationTitle ? { conversationTitle: params.conversationTitle } : {}),
      };
    } else {
      existing.push({
        id: params.id,
        date,
        timestamp: now.getTime(),
        visitorId: resolvedVisitorId,
        ...(cleanUserId ? { userId: cleanUserId } : {}),
        ...(cleanUserName ? { userName: cleanUserName } : {}),
        ...(cleanEmail ? { userEmail: cleanEmail } : {}),
        ...(cleanPhone ? { userPhone: cleanPhone } : {}),
        ...(params.mode ? { mode: params.mode } : {}),
        ...(params.conversationId ? { conversationId: params.conversationId } : {}),
        ...(params.conversationTitle ? { conversationTitle: params.conversationTitle } : {}),
        userMessage: params.userMessage,
        botReply: params.botReply,
      });
    }

    writeVexsaChatsArray(existing);

    upsertLocalAdminUser({
      id: cleanUserId || cleanEmail || cleanPhone || resolvedVisitorId,
      visitorId: resolvedVisitorId,
      name: cleanUserName,
      email: cleanEmail,
      phone: cleanPhone,
    });
  } catch {
    // Ignore storage access errors
  }
}

export function doesChatEntryBelongToLocalUser(
  entry: VexsaChatEntry,
  user: LocalAdminUser
): boolean {
  if (entry.userId && user.id && entry.userId === user.id) return true;
  const uEmail = normalizeEmail(user.email);
  const eEmail = normalizeEmail(entry.userEmail);
  if (uEmail && uEmail.includes("@") && eEmail === uEmail) return true;
  if (user.phone && entry.userPhone && user.phone === entry.userPhone) return true;
  if (entry.visitorId && user.visitorId && entry.visitorId === user.visitorId) {
    // Only fall back to visitorId when neither side specifies a conflicting distinct account
    if (
      (!entry.userId && !eEmail && !entry.userPhone) ||
      (!user.email && !user.phone)
    ) {
      return true;
    }
  }
  return false;
}

export function loadLocalAdminSnapshot(): {
  users: LocalAdminUser[];
  messages: VexsaChatEntry[];
} {
  const users = readStoredUsersRaw();
  const messages = loadVexsaChats();

  // Include current logged-in profile if stored in wameed_user_v1
  try {
    const rawCurrentUser = localStorage.getItem("wameed_user_v1");
    if (rawCurrentUser) {
      const parsed = JSON.parse(rawCurrentUser) as {
        id?: string;
        name?: string;
        email?: string;
        phone?: string;
      };
      if (parsed?.id || parsed?.email || parsed?.phone) {
        const currentVisitor = getVexsaVisitorId();
        const exists = users.some(
          (u) =>
            (parsed.id && u.id === parsed.id) ||
            (parsed.email && u.email === normalizeEmail(parsed.email)) ||
            (parsed.phone && u.phone === normalizePhone(parsed.phone))
        );
        if (!exists) {
          users.push({
            id: parsed.id || normalizeEmail(parsed.email) || normalizePhone(parsed.phone) || currentVisitor,
            visitorId: currentVisitor,
            name: parsed.name?.trim() || "User",
            email: normalizeEmail(parsed.email),
            ...(normalizePhone(parsed.phone)
              ? { phone: normalizePhone(parsed.phone) }
              : {}),
            enteredAt: Date.now(),
            lastSeenAt: Date.now(),
            messageCount: 0,
          });
        }
      }
    }
  } catch {
    // Ignore storage read error
  }

  // Ensure every message has a matching user in the users list
  for (const entry of messages) {
    const existing = users.find((u) => doesChatEntryBelongToLocalUser(entry, u));
    const entryTs = entry.timestamp ?? Date.now();
    if (existing) {
      if (entryTs > existing.lastSeenAt) existing.lastSeenAt = entryTs;
      if (entryTs < existing.enteredAt) existing.enteredAt = entryTs;
      if (
        entry.userName &&
        (existing.name === "User" || existing.name === "Visitor")
      ) {
        existing.name = entry.userName;
      }
    } else {
      const derivedId =
        entry.userId ||
        (entry.userEmail && entry.userEmail.includes("@") ? entry.userEmail : "") ||
        entry.userPhone ||
        entry.visitorId;
      users.push({
        id: derivedId,
        visitorId: entry.visitorId,
        name:
          entry.userName ||
          (entry.userEmail ? entry.userEmail.split("@")[0] : "") ||
          entry.userPhone ||
          entry.visitorId,
        email: normalizeEmail(entry.userEmail),
        ...(normalizePhone(entry.userPhone)
          ? { phone: normalizePhone(entry.userPhone) }
          : {}),
        enteredAt: entryTs,
        lastSeenAt: entryTs,
        messageCount: 0,
      });
    }
  }

  // Compute exact message counts per user
  const enrichedUsers = users
    .map((u) => {
      const count = messages.filter((m) =>
        doesChatEntryBelongToLocalUser(m, u)
      ).length;
      return {
        ...u,
        messageCount: count,
      };
    })
    .sort((a, b) => b.lastSeenAt - a.lastSeenAt);

  // Sort messages chronologically (oldest -> newest) for full chat history display
  const chronologicalMessages = [...messages].sort((a, b) => {
    const tsA = a.timestamp ?? 0;
    const tsB = b.timestamp ?? 0;
    return tsA - tsB;
  });

  return {
    users: enrichedUsers,
    messages: chronologicalMessages,
  };
}
