export const VEXSA_CHATS_STORAGE_KEY = "vexsa_chats";
const VEXSA_VISITOR_ID_KEY = "vexsa_visitor_id";
const MAX_STORED_CHATS = 500;

export interface VexsaChatEntry {
  id: string;
  date: string;
  time: string;
  timestamp: number;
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
    return parsed.filter(
      (item): item is VexsaChatEntry =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.id === "string" &&
        typeof item.visitorId === "string" &&
        typeof item.userMessage === "string" &&
        typeof item.botReply === "string"
    );
  } catch {
    return [];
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
    const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;
    const time = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;

    const existing = loadVexsaChats();
    const idx = existing.findIndex((entry) => entry.id === params.id);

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
        time,
        timestamp: now.getTime(),
        visitorId: params.visitorId || getVexsaVisitorId(),
        userMessage: params.userMessage,
        botReply: params.botReply,
      });
    }

    const trimmed =
      existing.length > MAX_STORED_CHATS
        ? existing.slice(existing.length - MAX_STORED_CHATS)
        : existing;

    localStorage.setItem(VEXSA_CHATS_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota / private mode errors
  }
}
