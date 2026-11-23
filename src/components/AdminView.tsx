import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Loader2, MessageSquare, RefreshCw, ShieldAlert, User as UserIcon, X } from "lucide-react";
import { Theme } from "../hooks/useTheme";
import { UserProfile } from "../types";

const ADMIN_TOKEN_SESSION_KEY = "vexsa_admin_token_v2";
const ALLOWED_ADMIN_EMAIL = "rahmaelena00@gmail.com";

export interface AdminUserRecord {
  id: string;
  visitorId: string;
  name: string;
  email: string;
  phone?: string;
  enteredAt: number;
  lastSeenAt: number;
  messageCount: number;
  imageCount: number;
  conversationCount?: number;
}

export interface AdminConversationRecord {
  id: string;
  userId: string;
  userEmail: string;
  userPhone?: string;
  title: string;
  mode: string;
  createdAt: number;
  updatedAt: number;
}

export interface AdminChatRecord {
  id: string;
  conversationId?: string;
  conversationTitle?: string;
  userId: string;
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

interface AdminStatsResponse {
  date?: string;
  adminToken?: string;
  visitorsToday?: number;
  totalVisitsToday?: number;
  imagesCreatedToday?: number;
  totalImagesCreated?: number;
  users?: AdminUserRecord[];
  conversations?: AdminConversationRecord[];
  messages?: AdminChatRecord[];
  error?: string;
  requiresAuth?: boolean;
}

interface AdminViewProps {
  currentUser: UserProfile | null;
  getAuthHeaders: (
    forceRefresh?: boolean,
    extra?: Record<string, string>
  ) => Promise<Record<string, string>>;
  theme?: Theme;
  onToggleTheme?: () => void;
  onBackHome?: () => void;
}

function readStoredAdminToken(): string {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_SESSION_KEY) || "";
  } catch {
    return "";
  }
}

function saveStoredAdminToken(token: string): void {
  try {
    if (token) {
      sessionStorage.setItem(ADMIN_TOKEN_SESSION_KEY, token);
    } else {
      sessionStorage.removeItem(ADMIN_TOKEN_SESSION_KEY);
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

function doesConversationBelongToUser(
  conv: AdminConversationRecord,
  user: AdminUserRecord
): boolean {
  if (conv.userId && user.id && conv.userId === user.id) return true;
  const uEmail = (user.email || "").trim().toLowerCase();
  const cEmail = (conv.userEmail || "").trim().toLowerCase();
  if (uEmail && uEmail.includes("@") && cEmail === uEmail) return true;
  if (user.phone && conv.userPhone && user.phone === conv.userPhone) return true;
  return false;
}

function doesMessageBelongToUser(
  msg: AdminChatRecord,
  user: AdminUserRecord,
  userConversationIds: Set<string>
): boolean {
  if (msg.userId && user.id && msg.userId === user.id) return true;
  const uEmail = (user.email || "").trim().toLowerCase();
  const mEmail = (msg.userEmail || "").trim().toLowerCase();
  if (uEmail && uEmail.includes("@") && mEmail === uEmail) return true;
  if (user.phone && msg.userPhone && user.phone === msg.userPhone) return true;
  if (msg.conversationId && userConversationIds.has(msg.conversationId)) return true;
  return false;
}

export const AdminView: React.FC<AdminViewProps> = ({
  currentUser,
  getAuthHeaders,
  onBackHome,
}) => {
  const email = (currentUser?.email ?? "").trim().toLowerCase();
  const hasAdminAccess = email === ALLOWED_ADMIN_EMAIL;

  const [adminToken, setAdminToken] = useState<string>(() => readStoredAdminToken());
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [conversations, setConversations] = useState<AdminConversationRecord[]>([]);
  const [messages, setMessages] = useState<AdminChatRecord[]>([]);
  const [totalImagesCreated, setTotalImagesCreated] = useState<number>(0);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const historySectionRef = useRef<HTMLDivElement | null>(null);

  const fetchStatsFromServer = useCallback(
    async (opts: { password?: string; token?: string; silent?: boolean }) => {
      if (!hasAdminAccess) return false;
      if (opts.silent) {
        setRefreshing(true);
      } else {
        setSubmitting(true);
      }
      setErrorMsg(null);

      try {
        const requestBody = JSON.stringify({
          ...(opts.password !== undefined ? { password: opts.password } : {}),
          ...(opts.token ? { adminToken: opts.token } : {}),
        });
        let headers = await getAuthHeaders(false);
        let res = await fetch("/api/admin/stats", {
          method: "POST",
          headers,
          credentials: "include",
          body: requestBody,
        });

        let data = (await res.json().catch(() => ({}))) as AdminStatsResponse;

        if (res.status === 401 && data.requiresAuth) {
          headers = await getAuthHeaders(true);
          res = await fetch("/api/admin/stats", {
            method: "POST",
            headers,
            credentials: "include",
            body: requestBody,
          });
          data = (await res.json().catch(() => ({}))) as AdminStatsResponse;
        }

        if (res.status === 403) {
          saveStoredAdminToken("");
          setAdminToken("");
          setIsUnlocked(false);
          setErrorMsg("غير مصرح بالوصول");
          return false;
        }

        if (!res.ok) {
          if (opts.token && !opts.password) {
            saveStoredAdminToken("");
            setAdminToken("");
            setIsUnlocked(false);
          } else {
            setErrorMsg(res.status === 401 ? "خطأ" : data.error || "تعذر تحميل البيانات");
          }
          return false;
        }

        if (data.adminToken) {
          saveStoredAdminToken(data.adminToken);
          setAdminToken(data.adminToken);
        }
        setUsers(Array.isArray(data.users) ? data.users : []);
        setConversations(Array.isArray(data.conversations) ? data.conversations : []);
        setMessages(Array.isArray(data.messages) ? data.messages : []);
        setTotalImagesCreated(
          typeof data.totalImagesCreated === "number" ? data.totalImagesCreated : 0
        );
        setIsUnlocked(true);
        return true;
      } catch {
        setErrorMsg("تعذر الاتصال بالخادم");
        return false;
      } finally {
        setSubmitting(false);
        setRefreshing(false);
      }
    },
    [getAuthHeaders, hasAdminAccess]
  );

  // If tab already holds a valid admin token, auto-load stats on mount
  useEffect(() => {
    if (!hasAdminAccess) {
      saveStoredAdminToken("");
      setAdminToken("");
      setIsUnlocked(false);
      return;
    }
    if (adminToken && !isUnlocked) {
      void fetchStatsFromServer({ token: adminToken, silent: true });
    }
  }, [adminToken, fetchStatsFromServer, hasAdminAccess, isUnlocked]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await fetchStatsFromServer({ password });
    if (ok) {
      setPassword("");
    }
  };

  const handleRefresh = () => {
    if (!hasAdminAccess || !adminToken) return;
    void fetchStatsFromServer({ token: adminToken, silent: true });
  };

  const handleLogout = () => {
    saveStoredAdminToken("");
    setAdminToken("");
    setIsUnlocked(false);
    setPassword("");
    setErrorMsg(null);
    setUsers([]);
    setConversations([]);
    setMessages([]);
    setSelectedUserId(null);
  };

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) ?? null,
    [users, selectedUserId]
  );

  const selectedUserConversationIds = useMemo(() => {
    const ids = new Set<string>();
    if (!selectedUser) return ids;
    for (const c of conversations) {
      if (doesConversationBelongToUser(c, selectedUser)) {
        ids.add(c.id);
      }
    }
    return ids;
  }, [conversations, selectedUser]);

  const conversationTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of conversations) {
      if (c.id && c.title) {
        map.set(c.id, c.title);
      }
    }
    return map;
  }, [conversations]);

  const visibleMessages = useMemo(() => {
    if (!selectedUser) return messages;
    return messages.filter((m) =>
      doesMessageBelongToUser(m, selectedUser, selectedUserConversationIds)
    );
  }, [messages, selectedUser, selectedUserConversationIds]);

  if (email !== ALLOWED_ADMIN_EMAIL) {
    return (
      <div
        dir="rtl"
        className="w-surface min-h-[100dvh] w-full flex items-center justify-center px-4 py-8 pt-safe pb-safe"
      >
        <div className="w-card w-full max-w-sm rounded-3xl border p-6 sm:p-8 text-center space-y-4 shadow-sm">
          <div className="w-surface mx-auto w-12 h-12 rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-[#000000] dark:text-[#FFFFFF]" />
          </div>
          <h1 className="font-display text-xl font-extrabold text-[#000000] dark:text-[#FFFFFF]">
            غير مصرح بالوصول
          </h1>
          <p className="w-muted text-sm font-medium leading-relaxed">
            هذه الصفحة مخصصة للمشرف فقط ولا يمكن للمستخدمين العاديين عرضها.
          </p>
          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="w-btn-primary w-full min-h-[46px] rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4 shrink-0" />
              <span>العودة للرئيسية</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <div
        dir="rtl"
        className="w-surface min-h-[100dvh] w-full flex items-center justify-center px-4 py-8 pt-safe pb-safe"
      >
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="w-card w-full max-w-sm rounded-3xl border p-6 sm:p-8 space-y-4 shadow-sm"
        >
          <input
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            aria-label="كلمة المرور"
            autoComplete="off"
            autoFocus
            className="w-input w-full min-h-[48px] rounded-2xl px-4 py-3 text-[16px] sm:text-sm focus:outline-none"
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
            disabled={submitting}
            className="w-btn-primary w-full min-h-[48px] rounded-2xl font-bold text-sm sm:text-base flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
            <span>دخول</span>
          </button>
        </form>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="w-surface min-h-[100dvh] w-full px-4 sm:px-8 py-6 sm:py-10 pt-safe pb-safe"
    >
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#000000] dark:text-[#FFFFFF]">
              لوحة الادمن
            </h1>
            <p className="w-muted text-sm font-bold tabular-nums">
              المستخدمون: {users.length} • المحادثات: {conversations.length} • الرسائل: {messages.length} • الصور: {totalImagesCreated}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="w-btn-secondary inline-flex items-center gap-1.5 rounded-2xl font-bold text-sm px-4 py-2.5 min-h-[44px] cursor-pointer"
              >
                <ArrowRight className="w-4 h-4 shrink-0" />
                <span>الرئيسية</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="w-btn-secondary inline-flex items-center gap-1.5 rounded-2xl font-bold text-sm px-4 py-2.5 min-h-[44px] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${refreshing ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="w-btn-primary rounded-2xl font-bold text-sm px-5 py-2.5 min-h-[44px] cursor-pointer"
            >
              تسجيل خروج
            </button>
          </div>
        </div>

        {/* Side-by-side Split Layout: Users List (Right) + User Chat History (Left) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Users List Panel */}
          <section className="lg:col-span-5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#000000] dark:text-[#FFFFFF] inline-flex items-center gap-2">
                <UserIcon className="w-4 h-4 shrink-0" />
                <span>المستخدمون ({users.length})</span>
              </h2>
              <p className="w-muted text-xs font-semibold">
                اضغط على أي مستخدم لعرض محادثاته
              </p>
            </div>

            <div className="w-card rounded-2xl border overflow-hidden">
              <div className="max-h-[72vh] overflow-y-auto w-divider divide-y">
                {users.length === 0 ? (
                  <div className="w-muted px-4 py-10 text-center text-sm">
                    لا يوجد مستخدمون مسجلون بعد
                  </div>
                ) : (
                  users.map((u) => {
                    const isSelected = u.id === selectedUserId;
                    const contactLabel = u.email || u.phone || u.visitorId || "-";
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setSelectedUserId((prev) => (prev === u.id ? null : u.id));
                          window.setTimeout(() => {
                            historySectionRef.current?.scrollIntoView({
                              behavior: "smooth",
                              block: "nearest",
                            });
                          }, 50);
                        }}
                        className={`w-full text-right px-4 py-3.5 transition-colors cursor-pointer block ${
                          isSelected
                            ? "bg-[#000000] text-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#000000]"
                            : "hover:bg-black/5 dark:hover:bg-white/5 text-[#000000] dark:text-[#FFFFFF]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="font-bold text-sm truncate">
                              {u.name || "User"}
                            </div>
                            <div
                              dir="ltr"
                              className={`font-mono text-xs truncate text-right ${
                                isSelected ? "opacity-85" : "w-muted"
                              }`}
                            >
                              {contactLabel}
                            </div>
                          </div>
                          <div className="shrink-0 text-left space-y-0.5 tabular-nums text-xs font-bold">
                            <div>الرسائل: {u.messageCount}</div>
                            <div className={isSelected ? "opacity-85" : "w-muted"}>
                              الصور: {u.imageCount}
                            </div>
                          </div>
                        </div>
                        <div
                          className={`mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums ${
                            isSelected ? "opacity-80" : "w-muted"
                          }`}
                        >
                          <span>انضم: <span dir="ltr">{formatDateTime(u.enteredAt)}</span></span>
                          <span>آخر نشاط: <span dir="ltr">{formatDateTime(u.lastSeenAt)}</span></span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </section>

          {/* Chat History Panel */}
          <section ref={historySectionRef} className="lg:col-span-7 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#000000] dark:text-[#FFFFFF] inline-flex items-center gap-2">
                <MessageSquare className="w-4 h-4 shrink-0" />
                <span>
                  {selectedUser
                    ? `محادثات: ${selectedUser.name} (${selectedUser.email || selectedUser.phone || selectedUser.visitorId}) — ${visibleMessages.length} رسالة`
                    : `كل المحادثات (${visibleMessages.length})`}
                </span>
              </h2>

              {selectedUser && (
                <button
                  type="button"
                  onClick={() => setSelectedUserId(null)}
                  className="w-btn-secondary inline-flex items-center gap-1.5 rounded-2xl font-bold text-xs px-3.5 py-2 min-h-[38px] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 shrink-0" />
                  <span>عرض كل الرسائل</span>
                </button>
              )}
            </div>

            <div className="w-card rounded-2xl border overflow-hidden">
              <div className="max-h-[72vh] overflow-y-auto w-divider divide-y">
                {visibleMessages.length === 0 ? (
                  <div className="w-muted px-4 py-10 text-center text-sm">
                    {selectedUser
                      ? "لا توجد رسائل مسجلة لهذا المستخدم بعد"
                      : "لا توجد رسائل بعد"}
                  </div>
                ) : (
                  visibleMessages.map((entry) => {
                    const senderContact =
                      entry.userEmail || entry.userPhone || entry.visitorTag || "-";
                    const convTitle =
                      entry.conversationTitle ||
                      (entry.conversationId
                        ? conversationTitleMap.get(entry.conversationId)
                        : "") ||
                      "";
                    return (
                      <article key={entry.id} className="p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="font-bold text-[#000000] dark:text-[#FFFFFF]">
                              {entry.userName || "User"}
                            </span>
                            <span dir="ltr" className="w-muted font-mono text-[11px] truncate">
                              {senderContact}
                            </span>
                            {convTitle && (
                              <span className="w-muted text-[11px] font-semibold truncate max-w-[180px]">
                                • {convTitle}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="w-muted font-bold">{entry.mode}</span>
                            <span dir="ltr" className="w-muted tabular-nums text-[11px]">
                              {formatDateTime(entry.createdAt)}
                            </span>
                          </div>
                        </div>

                        <div className="w-card-alt rounded-xl border border-[#E5E5E5] dark:border-[#2A2A2A] p-3 space-y-1">
                          <div className="w-muted text-[11px] font-bold">المستخدم</div>
                          <div
                            dir="auto"
                            className="text-sm whitespace-pre-wrap break-words leading-relaxed text-[#000000] dark:text-[#FFFFFF]"
                          >
                            {entry.text}
                          </div>
                        </div>

                        <div className="w-surface rounded-xl border border-[#E5E5E5] dark:border-[#2A2A2A] p-3 space-y-1">
                          <div className="w-muted text-[11px] font-bold">Vexsa AI</div>
                          <div
                            dir="auto"
                            className="text-sm whitespace-pre-wrap break-words leading-relaxed text-[#000000] dark:text-[#FFFFFF]"
                          >
                            {entry.reply}
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

