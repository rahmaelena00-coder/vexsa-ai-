import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Globe,
  Lock,
  MessageSquare,
  RefreshCw,
  Smartphone,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import { Theme } from "../hooks/useTheme";
import { UserProfile } from "../types";
import {
  fetchAdminFirestoreSnapshot,
  FirestoreMessageRecord,
  FirestoreUserRecord,
  reconnectFirestoreFromSecrets,
  subscribeAdminFirestoreSnapshot,
} from "../lib/firebase";

const ADMIN_SESSION_KEY = "vexsa_admin_unlocked_2426";
const ADMIN_PASSCODE = "2426";

export interface AdminUserRecord {
  id: string;
  userId: string;
  visitorId: string;
  name: string;
  email?: string;
  phone?: string;
  country: string;
  deviceType: string;
  firstSeen: number;
  lastSeen: number;
  messageCount: number;
}

export interface AdminChatRecord {
  id: string;
  userId: string;
  visitorId?: string;
  userName?: string;
  userEmail?: string;
  role: "user" | "model";
  text: string;
  reply?: string;
  mode: string;
  timestamp: number;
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

function isSameCalendarDay(ts: number, referenceMs: number): boolean {
  if (!ts || !Number.isFinite(ts)) return false;
  const d1 = new Date(ts);
  const d2 = new Date(referenceMs);
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

function doesMessageBelongToUser(
  msg: AdminChatRecord,
  user: AdminUserRecord
): boolean {
  if (msg.userId && (msg.userId === user.userId || msg.userId === user.id)) {
    return true;
  }
  if (
    msg.userEmail &&
    user.email &&
    msg.userEmail.toLowerCase() === user.email.toLowerCase()
  ) {
    return true;
  }
  if (
    msg.visitorId &&
    user.visitorId &&
    msg.visitorId === user.visitorId &&
    (!msg.userId || msg.userId === msg.visitorId || user.id === user.visitorId)
  ) {
    return true;
  }
  return false;
}

function normalizeFirestoreData(
  rawUsers: FirestoreUserRecord[],
  rawMessages: FirestoreMessageRecord[]
): {
  users: AdminUserRecord[];
  messages: AdminChatRecord[];
} {
  const messages: AdminChatRecord[] = rawMessages
    .map((m) => ({
      id: m.id,
      userId: m.userId || m.visitorId || "unknown",
      visitorId: m.visitorId,
      userName: m.userName || (m.role === "user" ? m.user : undefined),
      userEmail: m.userEmail,
      role: m.role,
      text: m.text || "",
      reply: m.reply,
      mode: m.mode || "chat",
      timestamp: m.time || m.timestamp,
    }))
    .sort((a, b) => a.timestamp - b.timestamp);

  const usersList: AdminUserRecord[] = rawUsers.map((u) => ({
    id: u.id,
    userId: u.userId || u.id,
    visitorId: u.visitorId || u.id,
    name: u.name || "Guest",
    email: u.email,
    phone: u.phone,
    country: u.country || "Unknown",
    deviceType: u.deviceType || "Unknown",
    firstSeen: u.firstSeen,
    lastSeen: u.lastSeen,
    messageCount: 0,
  }));

  for (const m of messages) {
    const matched = usersList.find((u) => doesMessageBelongToUser(m, u));
    if (matched) {
      if (m.timestamp > matched.lastSeen) matched.lastSeen = m.timestamp;
      if (m.timestamp < matched.firstSeen) matched.firstSeen = m.timestamp;
      if (
        m.userName &&
        m.userName !== "Guest" &&
        m.userName !== "Vexsa" &&
        (matched.name === "Guest" || matched.name === "Visitor")
      ) {
        matched.name = m.userName;
      }
    } else {
      usersList.push({
        id: m.userId,
        userId: m.userId,
        visitorId: m.visitorId || m.userId,
        name: (m.userName && m.userName !== "Vexsa" ? m.userName : null) || "Guest",
        email: m.userEmail,
        country: "Unknown",
        deviceType: "Unknown",
        firstSeen: m.timestamp,
        lastSeen: m.timestamp,
        messageCount: 0,
      });
    }
  }

  const enrichedUsers = usersList
    .map((u) => {
      const sentCount = messages.filter(
        (m) => m.role === "user" && doesMessageBelongToUser(m, u)
      ).length;
      return {
        ...u,
        messageCount: sentCount,
      };
    })
    .filter((u) => u.messageCount > 0)
    .sort((a, b) => b.lastSeen - a.lastSeen);

  return { users: enrichedUsers, messages };
}

export const AdminView: React.FC<AdminViewProps> = ({ onBackHome }) => {
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => readUnlockedSession());
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [firestoreConnected, setFirestoreConnected] = useState<boolean | null>(null);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [messages, setMessages] = useState<AdminChatRecord[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const historySectionRef = useRef<HTMLDivElement | null>(null);

  const refreshFromFirestore = useCallback(async () => {
    setLoading(true);
    try {
      await reconnectFirestoreFromSecrets();
      const snapshot = await fetchAdminFirestoreSnapshot();
      const normalized = normalizeFirestoreData(snapshot.users, snapshot.messages);
      setUsers(normalized.users);
      setMessages(normalized.messages);
      setFirestoreConnected(true);
      setFirestoreError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || "Unknown Firestore error");
      setFirestoreConnected(false);
      setFirestoreError(msg);
      setUsers([]);
      setMessages([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isUnlocked) return;
    let active = true;
    setLoading(true);

    void fetchAdminFirestoreSnapshot()
      .then((snapshot) => {
        if (!active) return;
        const normalized = normalizeFirestoreData(snapshot.users, snapshot.messages);
        setUsers(normalized.users);
        setMessages(normalized.messages);
        setFirestoreConnected(true);
        setFirestoreError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : String(err || "Unknown Firestore error");
        setFirestoreConnected(false);
        setFirestoreError(msg);
        setUsers([]);
        setMessages([]);
        setLoading(false);
      });

    const unsubscribe = subscribeAdminFirestoreSnapshot(
      (snapshot) => {
        if (!active) return;
        const normalized = normalizeFirestoreData(snapshot.users, snapshot.messages);
        setUsers(normalized.users);
        setMessages(normalized.messages);
        setFirestoreConnected(true);
        setFirestoreError(null);
        setLoading(false);
      },
      (err) => {
        if (!active) return;
        setFirestoreConnected(false);
        setFirestoreError(err.message);
        setLoading(false);
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [isUnlocked]);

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

  const totalMessagesToday = useMemo(() => {
    const now = Date.now();
    return messages.filter((m) => isSameCalendarDay(m.timestamp, now)).length;
  }, [messages]);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) ?? null,
    [users, selectedUserId]
  );

  const selectedUserMessages = useMemo(() => {
    if (!selectedUser) return [];
    return messages.filter((m) => doesMessageBelongToUser(m, selectedUser));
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
              Admin Login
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
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#000000] dark:text-[#FFFFFF]">
              Admin Dashboard
            </h1>
            <div className="text-sm font-bold">
              {firestoreConnected === true ? (
                <span className="text-[#059669] dark:text-[#34D399]">
                  Connected to Firestore: Yes
                </span>
              ) : firestoreConnected === false ? (
                <span className="text-[#DC2626] dark:text-[#F87171]">
                  Connected to Firestore: No
                </span>
              ) : (
                <span className="w-muted">Connecting to Firestore...</span>
              )}
            </div>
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
              onClick={() => void refreshFromFirestore()}
              disabled={loading}
              className="w-btn-secondary inline-flex items-center gap-1.5 rounded-2xl font-bold text-sm px-4 py-2.5 min-h-[44px] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${loading ? "animate-spin" : ""}`}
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

        {firestoreError && (
          <div
            role="alert"
            className="w-card rounded-2xl border border-[#DC2626]/40 dark:border-[#F87171]/40 bg-[#DC2626]/5 dark:bg-[#F87171]/10 px-4 py-3 text-sm font-semibold text-[#DC2626] dark:text-[#F87171] break-words"
          >
            Firestore Error: {firestoreError}
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="w-card rounded-2xl border p-4 sm:p-5 space-y-1">
            <div className="w-muted text-xs font-bold flex items-center gap-1.5">
              <Users className="w-4 h-4 shrink-0" />
              <span>Total Users</span>
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#000000] dark:text-[#FFFFFF] tabular-nums">
              {users.length}
            </div>
          </div>

          <div className="w-card rounded-2xl border p-4 sm:p-5 space-y-1">
            <div className="w-muted text-xs font-bold flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>Total Messages Today</span>
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#000000] dark:text-[#FFFFFF] tabular-nums">
              {totalMessagesToday}
            </div>
          </div>

          <div className="w-card rounded-2xl border p-4 sm:p-5 space-y-1">
            <div className="w-muted text-xs font-bold flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>All Messages</span>
            </div>
            <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#000000] dark:text-[#FFFFFF] tabular-nums">
              {messages.length}
            </div>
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
                    {loading
                      ? "Loading users from Firestore..."
                      : firestoreError
                        ? "Failed to load users from Firestore."
                        : "No users recorded in Firestore yet."}
                  </div>
                ) : (
                  users.map((u) => {
                    const isSelected = u.id === selectedUserId;
                    const contact = u.email || u.phone || u.userId;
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
                            <div dir="auto" className="font-bold text-sm truncate flex items-center gap-2">
                              <span className="truncate">{u.name || "Guest"}</span>
                              <span
                                className={`shrink-0 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${
                                  isSelected
                                    ? "bg-[#FFFFFF]/20 text-[#FFFFFF] dark:bg-[#000000]/15 dark:text-[#000000]"
                                    : "w-surface border border-[#E5E5E5] dark:border-[#2A2A2A]"
                                }`}
                              >
                                {u.messageCount}{" "}
                                {u.messageCount === 1 ? "message" : "messages"}
                              </span>
                            </div>
                            <div
                              className={`font-mono text-xs truncate ${
                                isSelected ? "opacity-80" : "w-muted"
                              }`}
                            >
                              {contact}
                            </div>
                          </div>
                        </div>

                        <div
                          className={`mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] ${
                            isSelected ? "opacity-85" : "w-muted"
                          }`}
                        >
                          <span className="inline-flex items-center gap-1">
                            <Globe className="w-3 h-3 shrink-0" />
                            <span>{u.country}</span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Smartphone className="w-3 h-3 shrink-0" />
                            <span>{u.deviceType}</span>
                          </span>
                        </div>

                        <div
                          className={`mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums ${
                            isSelected ? "opacity-75" : "w-muted"
                          }`}
                        >
                          <span>First seen: {formatDateTime(u.firstSeen)}</span>
                          <span>Last seen: {formatDateTime(u.lastSeen)}</span>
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

            {selectedUser && (
              <div className="w-card rounded-2xl border px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs w-muted tabular-nums">
                <span>
                  <strong className="text-[#000000] dark:text-[#FFFFFF]">Country:</strong>{" "}
                  {selectedUser.country}
                </span>
                <span>
                  <strong className="text-[#000000] dark:text-[#FFFFFF]">Device:</strong>{" "}
                  {selectedUser.deviceType}
                </span>
                <span>
                  <strong className="text-[#000000] dark:text-[#FFFFFF]">First seen:</strong>{" "}
                  {formatDateTime(selectedUser.firstSeen)}
                </span>
                <span>
                  <strong className="text-[#000000] dark:text-[#FFFFFF]">Last seen:</strong>{" "}
                  {formatDateTime(selectedUser.lastSeen)}
                </span>
              </div>
            )}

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
                    <article key={entry.id} className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs w-muted tabular-nums">
                        <span className="font-bold">{entry.mode}</span>
                        <span>{formatDateTime(entry.timestamp)}</span>
                      </div>

                      <div
                        className={`${
                          entry.role === "user" ? "w-card-alt" : "w-surface"
                        } rounded-xl border border-[#E5E5E5] dark:border-[#2A2A2A] p-3 space-y-1`}
                      >
                        <div className="w-muted text-[11px] font-bold">
                          {entry.role === "user"
                            ? selectedUser.name || entry.userName || "User"
                            : "Vexsa"}
                        </div>
                        <div
                          dir="auto"
                          className="text-sm whitespace-pre-wrap break-words leading-relaxed text-[#000000] dark:text-[#FFFFFF]"
                        >
                          {entry.text}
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
