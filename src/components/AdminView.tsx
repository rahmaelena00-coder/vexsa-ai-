import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Lock,
  MessageSquare,
  RefreshCw,
  User as UserIcon,
  X,
} from "lucide-react";
import { Theme } from "../hooks/useTheme";
import { UserProfile } from "../types";
import {
  doesChatEntryBelongToLocalUser,
  loadLocalAdminSnapshot,
  LocalAdminUser,
  VexsaChatEntry,
} from "../lib/vexsaChats";

const ADMIN_SESSION_KEY = "vexsa_admin_unlocked_2426";
const ADMIN_PASSCODE = "2426";
const SERVER_ADMIN_EMAIL = "rahmaelena00@gmail.com";

export interface AdminUserRecord extends LocalAdminUser {
  imageCount?: number;
  conversationCount?: number;
}

export interface AdminChatRecord {
  id: string;
  userId?: string;
  userName: string;
  userEmail?: string;
  userPhone?: string;
  visitorId: string;
  text: string;
  reply: string;
  mode: string;
  createdAt: number;
}

interface AdminViewProps {
  currentUser: UserProfile | null;
  getAuthHeaders?: (
    forceRefresh?: boolean,
    extra?: Record<string, string>
  ) => Promise<Record<string, string>>;
  theme?: Theme;
  onToggleTheme?: () => void;
  onBackHome?: () => void;
}

function readUnlockedSession(): boolean {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

function saveUnlockedSession(unlocked: boolean): void {
  try {
    if (unlocked) {
      sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
    } else {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    }
  } catch {
    // Ignore sessionStorage errors
  }
}

function formatDateTime(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return "-";
  try {
    return new Date(ts).toLocaleString("en-GB", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "-";
  }
}

function mapLocalEntryToChatRecord(entry: VexsaChatEntry): AdminChatRecord {
  const parsedTs =
    typeof entry.timestamp === "number" && Number.isFinite(entry.timestamp)
      ? entry.timestamp
      : Date.parse(entry.date.replace(" ", "T")) || Date.now();
  return {
    id: entry.id,
    userId: entry.userId,
    userName:
      entry.userName ||
      (entry.userEmail ? entry.userEmail.split("@")[0] : "") ||
      entry.userPhone ||
      entry.visitorId ||
      "Visitor",
    userEmail: entry.userEmail,
    userPhone: entry.userPhone,
    visitorId: entry.visitorId,
    text: entry.userMessage || "-",
    reply: entry.botReply || "-",
    mode: entry.mode || "chat",
    createdAt: parsedTs,
  };
}

export const AdminView: React.FC<AdminViewProps> = ({
  currentUser,
  getAuthHeaders,
  onBackHome,
}) => {
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => readUnlockedSession());
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [messages, setMessages] = useState<AdminChatRecord[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const historySectionRef = useRef<HTMLDivElement | null>(null);

  const loadDeviceAndOptionalServerData = useCallback(async () => {
    setRefreshing(true);
    try {
      const local = loadLocalAdminSnapshot();
      const mergedUsers: AdminUserRecord[] = local.users.map((u) => ({ ...u }));
      const mergedMessages: AdminChatRecord[] = local.messages.map(
        mapLocalEntryToChatRecord
      );

      // If currently signed in with the server admin account, also merge server records when reachable
      const email = (currentUser?.email ?? "").trim().toLowerCase();
      if (email === SERVER_ADMIN_EMAIL && getAuthHeaders) {
        try {
          const headers = await getAuthHeaders(false);
          const res = await fetch("/api/admin/stats", {
            method: "POST",
            headers,
            credentials: "include",
            body: JSON.stringify({ password: ADMIN_PASSCODE }),
          });
          if (res.ok) {
            const data = (await res.json().catch(() => ({}))) as {
              users?: Array<{
                id: string;
                visitorId: string;
                name: string;
                email: string;
                phone?: string;
                enteredAt: number;
                lastSeenAt: number;
                messageCount: number;
              }>;
              messages?: Array<{
                id: string;
                userId: string;
                userName: string;
                userEmail: string;
                userPhone?: string;
                text: string;
                reply: string;
                mode: string;
                createdAt: number;
                visitorTag: string;
              }>;
            };
            const seenMsgIds = new Set(mergedMessages.map((m) => m.id));
            if (Array.isArray(data.messages)) {
              for (const sm of data.messages) {
                if (!seenMsgIds.has(sm.id)) {
                  seenMsgIds.add(sm.id);
                  mergedMessages.push({
                    id: sm.id,
                    userId: sm.userId,
                    userName: sm.userName || "User",
                    userEmail: sm.userEmail,
                    userPhone: sm.userPhone,
                    visitorId: sm.visitorTag || sm.userId,
                    text: sm.text || "-",
                    reply: sm.reply || "-",
                    mode: sm.mode || "chat",
                    createdAt: sm.createdAt || Date.now(),
                  });
                }
              }
            }
            if (Array.isArray(data.users)) {
              for (const su of data.users) {
                const existing = mergedUsers.find(
                  (lu) =>
                    lu.id === su.id ||
                    (su.email && lu.email === su.email.toLowerCase()) ||
                    (su.phone && lu.phone === su.phone)
                );
                if (!existing) {
                  mergedUsers.push({
                    id: su.id,
                    visitorId: su.visitorId || su.id,
                    name: su.name || "User",
                    email: (su.email || "").toLowerCase(),
                    ...(su.phone ? { phone: su.phone } : {}),
                    enteredAt: su.enteredAt || Date.now(),
                    lastSeenAt: su.lastSeenAt || Date.now(),
                    messageCount: su.messageCount || 0,
                  });
                } else {
                  existing.lastSeenAt = Math.max(existing.lastSeenAt, su.lastSeenAt || 0);
                }
              }
            }
          }
        } catch {
          // LocalStorage data remains available offline or without server access
        }
      }

      // Recompute accurate sent-message count per user across merged messages
      const finalUsers = mergedUsers
        .map((u) => {
          const sentCount = mergedMessages.filter((m) =>
            doesChatEntryBelongToLocalUser(
              {
                id: m.id,
                date: "",
                timestamp: m.createdAt,
                visitorId: m.visitorId,
                userId: m.userId,
                userName: m.userName,
                userEmail: m.userEmail,
                userPhone: m.userPhone,
                userMessage: m.text,
                botReply: m.reply,
              },
              u
            )
          ).length;
          return {
            ...u,
            messageCount: Math.max(sentCount, u.messageCount || 0),
          };
        })
        .sort((a, b) => b.lastSeenAt - a.lastSeenAt);

      mergedMessages.sort((a, b) => a.createdAt - b.createdAt);

      setUsers(finalUsers);
      setMessages(mergedMessages);
    } finally {
      setRefreshing(false);
    }
  }, [currentUser?.email, getAuthHeaders]);

  useEffect(() => {
    if (!isUnlocked) return;
    void loadDeviceAndOptionalServerData();
  }, [isUnlocked, loadDeviceAndOptionalServerData]);

  useEffect(() => {
    if (!isUnlocked) return;
    const onStorage = () => {
      void loadDeviceAndOptionalServerData();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [isUnlocked, loadDeviceAndOptionalServerData]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.trim() === ADMIN_PASSCODE) {
      saveUnlockedSession(true);
      setIsUnlocked(true);
      setPassword("");
      setErrorMsg(null);
    } else {
      setErrorMsg("Wrong password");
    }
  };

  const handleLock = () => {
    saveUnlockedSession(false);
    setIsUnlocked(false);
    setPassword("");
    setErrorMsg(null);
    setSelectedUserId(null);
  };

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) ?? null,
    [users, selectedUserId]
  );

  const selectedUserMessages = useMemo(() => {
    if (!selectedUser) return [];
    return messages.filter((m) =>
      doesChatEntryBelongToLocalUser(
        {
          id: m.id,
          date: "",
          timestamp: m.createdAt,
          visitorId: m.visitorId,
          userId: m.userId,
          userName: m.userName,
          userEmail: m.userEmail,
          userPhone: m.userPhone,
          userMessage: m.text,
          botReply: m.reply,
        },
        selectedUser
      )
    );
  }, [messages, selectedUser]);

  if (!isUnlocked) {
    return (
      <div className="w-surface min-h-[100dvh] w-full flex items-center justify-center px-4 py-8 pt-safe pb-safe">
        <form
          onSubmit={handleUnlock}
          className="w-card w-full max-w-sm rounded-3xl border p-6 sm:p-8 space-y-4 shadow-sm"
        >
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="w-surface w-12 h-12 rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] flex items-center justify-center">
              <Lock className="w-5 h-5 text-[#000000] dark:text-[#FFFFFF]" />
            </div>
            <h1 className="font-display text-xl font-extrabold text-[#000000] dark:text-[#FFFFFF]">
              Admin
            </h1>
            <p className="w-muted text-xs font-medium">
              Enter admin password to view users & chat history
            </p>
          </div>

          <input
            type="password"
            inputMode="numeric"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="Password"
            aria-label="Admin password"
            autoComplete="off"
            autoFocus
            className="w-input w-full min-h-[48px] rounded-2xl px-4 py-3 text-center text-base tracking-widest focus:outline-none"
          />

          {errorMsg && (
            <div
              role="alert"
              className="w-danger-btn rounded-xl px-3.5 py-2.5 text-sm font-bold text-center"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            className="w-btn-primary w-full min-h-[48px] rounded-2xl font-bold text-sm sm:text-base flex items-center justify-center cursor-pointer"
          >
            Unlock
          </button>

          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="w-btn-secondary w-full min-h-[44px] rounded-2xl font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Back to Vexsa</span>
            </button>
          )}
        </form>
      </div>
    );
  }

  return (
    <div className="w-surface min-h-[100dvh] w-full px-4 sm:px-8 py-6 sm:py-10 pt-safe pb-safe">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#000000] dark:text-[#FFFFFF]">
              Admin Dashboard
            </h1>
            <p className="w-muted text-sm font-bold tabular-nums">
              Users: {users.length} • Messages: {messages.length}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="w-btn-secondary inline-flex items-center gap-1.5 rounded-2xl font-bold text-sm px-4 py-2.5 min-h-[44px] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Home</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void loadDeviceAndOptionalServerData()}
              disabled={refreshing}
              className="w-btn-secondary inline-flex items-center gap-1.5 rounded-2xl font-bold text-sm px-4 py-2.5 min-h-[44px] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleLock}
              className="w-btn-primary rounded-2xl font-bold text-sm px-5 py-2.5 min-h-[44px] cursor-pointer"
            >
              Lock
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Users List */}
          <section className="lg:col-span-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#000000] dark:text-[#FFFFFF] inline-flex items-center gap-2">
                <UserIcon className="w-4 h-4 shrink-0" />
                <span>Users ({users.length})</span>
              </h2>
              <span className="w-muted text-xs font-medium">
                Click a user to view chat
              </span>
            </div>

            <div className="w-card rounded-2xl border overflow-hidden">
              <div className="max-h-[72vh] overflow-y-auto w-divider divide-y">
                {users.length === 0 ? (
                  <div className="w-muted px-4 py-10 text-center text-sm">
                    No users saved on this device yet.
                  </div>
                ) : (
                  users.map((u) => {
                    const isSelected = u.id === selectedUserId;
                    const contact = u.email || u.phone || u.visitorId;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setSelectedUserId(u.id);
                          window.setTimeout(() => {
                            historySectionRef.current?.scrollIntoView({
                              behavior: "smooth",
                              block: "nearest",
                            });
                          }, 40);
                        }}
                        className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer block ${
                          isSelected
                            ? "bg-[#000000] text-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#000000]"
                            : "hover:bg-black/5 dark:hover:bg-white/5 text-[#000000] dark:text-[#FFFFFF]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div dir="auto" className="font-bold text-sm truncate">
                              {u.name || "Visitor"}
                            </div>
                            <div
                              className={`font-mono text-xs truncate ${
                                isSelected ? "opacity-80" : "w-muted"
                              }`}
                            >
                              {contact}
                            </div>
                          </div>

                          <div className="shrink-0 text-right tabular-nums">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                                isSelected
                                  ? "bg-[#FFFFFF]/20 text-[#FFFFFF] dark:bg-[#000000]/15 dark:text-[#000000]"
                                  : "w-surface border border-[#E5E5E5] dark:border-[#2A2A2A]"
                              }`}
                            >
                              {u.messageCount}{" "}
                              {u.messageCount === 1 ? "message" : "messages"}
                            </span>
                          </div>
                        </div>

                        <div
                          className={`mt-2 text-[11px] tabular-nums ${
                            isSelected ? "opacity-75" : "w-muted"
                          }`}
                        >
                          Last active: {formatDateTime(u.lastSeenAt)}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </section>

          {/* Full Chat History Panel */}
          <section ref={historySectionRef} className="lg:col-span-7 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#000000] dark:text-[#FFFFFF] inline-flex items-center gap-2 min-w-0">
                <MessageSquare className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {selectedUser
                    ? `${selectedUser.name} — ${selectedUserMessages.length} ${
                        selectedUserMessages.length === 1 ? "message" : "messages"
                      }`
                    : "Full Chat History"}
                </span>
              </h2>

              {selectedUser && (
                <button
                  type="button"
                  onClick={() => setSelectedUserId(null)}
                  className="w-btn-secondary inline-flex items-center gap-1 rounded-2xl font-bold text-xs px-3 py-2 min-h-[36px] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 shrink-0" />
                  <span>Close</span>
                </button>
              )}
            </div>

            <div className="w-card rounded-2xl border overflow-hidden">
              <div className="max-h-[72vh] overflow-y-auto w-divider divide-y">
                {!selectedUser ? (
                  <div className="w-muted px-4 py-14 text-center text-sm font-medium">
                    Click on a user in the list to view their full chat history.
                  </div>
                ) : selectedUserMessages.length === 0 ? (
                  <div className="w-muted px-4 py-14 text-center text-sm font-medium">
                    No messages sent by {selectedUser.name} yet.
                  </div>
                ) : (
                  selectedUserMessages.map((entry) => (
                    <article key={entry.id} className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs w-muted tabular-nums">
                        <span className="font-bold">{entry.mode}</span>
                        <span>{formatDateTime(entry.createdAt)}</span>
                      </div>

                      <div className="w-card-alt rounded-xl border border-[#E5E5E5] dark:border-[#2A2A2A] p-3 space-y-1">
                        <div className="w-muted text-[11px] font-bold">
                          {selectedUser.name || entry.userName}
                        </div>
                        <div
                          dir="auto"
                          className="text-sm whitespace-pre-wrap break-words leading-relaxed text-[#000000] dark:text-[#FFFFFF]"
                        >
                          {entry.text}
                        </div>
                      </div>

                      <div className="w-surface rounded-xl border border-[#E5E5E5] dark:border-[#2A2A2A] p-3 space-y-1">
                        <div className="w-muted text-[11px] font-bold">Vexsa</div>
                        <div
                          dir="auto"
                          className="text-sm whitespace-pre-wrap break-words leading-relaxed text-[#000000] dark:text-[#FFFFFF]"
                        >
                          {entry.reply}
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
