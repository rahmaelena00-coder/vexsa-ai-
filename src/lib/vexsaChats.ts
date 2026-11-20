export const VEXSA_CHATS_STORAGE_KEY = "vexsa_chats";
const VEXSA_VISITOR_ID_KEY = "vexsa_visitor_id";
const MAX_STORED_CHATS = 500;

export interface VexsaChatEntry {
  id: string;
  date: string;
  time?: string;
  timestamp?: number;
  visitorId: string;
  userMessage: string;
  botReply: string;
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
  const limits = [MAX_STORED_CHATS, 150, 50, 15];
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
      };
    } else {
      existing.push({
        id: params.id,
        date,
        timestamp: now.getTime(),
        visitorId: params.visitorId || getVexsaVisitorId(),
        userMessage: params.userMessage,
        botReply: params.botReply,
      });
    }

    writeVexsaChatsArray(existing);
  } catch {
    // Ignore storage access errors
  }
}
