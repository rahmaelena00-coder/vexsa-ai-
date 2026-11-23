import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Loader2, RefreshCw, ShieldAlert, X } from "lucide-react";
import { Theme } from "../hooks/useTheme";
import { UserProfile } from "../types";
import { isAdminUser } from "../lib/adminConfig";

const ADMIN_TOKEN_SESSION_KEY = "vexsa_admin_token_v2";

export interface AdminUserRecord {
  id: string;
  visitorId: string;
  name: string;
  email: string;
  phone?: string;
  role?: "admin" | "user";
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

function doesMessageBelongToUser(
  msg: AdminChatRecord,
  user: AdminUserRecord
): boolean {
  if (msg.userId && user.id && msg.userId === user.id) return true;
  const uEmail = (user.email || "").trim().toLowerCase();
  const mEmail = (msg.userEmail || "").trim().toLowerCase();
  if (uEmail && uEmail.includes("@") && mEmail === uEmail) return true;
  if (user.phone && msg.userPhone && user.phone === msg.userPhone) return true;
  return false;
}

export const AdminView: React.FC<AdminViewProps> = ({
  currentUser,
  getAuthHeaders,
  onBackHome,
}) => {
  const isAuthorizedAdmin = isAdminUser(currentUser);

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
      if (!isAuthorizedAdmin) return false;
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
          setErrorMsg("غير مصرح بالوصول — هذه الصفحة للمشرف فقط");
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
    [getAuthHeaders, isAuthorizedAdmin]
  );

  // If tab already holds a valid admin token, auto-load stats on mount
  useEffect(() => {
    if (!isAuthorizedAdmin) {
      saveStoredAdminToken("");
      setAdminToken("");
      setIsUnlocked(false);
      return;
    }
    if (adminToken && !isUnlocked) {
      void fetchStatsFromServer({ token: adminToken, silent: true });
    }
  }, [adminToken, fetchStatsFromServer, isAuthorizedAdmin, isUnlocked]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await fetchStatsFromServer({ password });
    if (ok) {
      setPassword("");
    }
  };

  const handleRefresh = () => {
    if (!isAuthorizedAdmin || !adminToken) return;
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

  const visibleMessages = useMemo(() => {
    if (!selectedUser) return messages;
    return messages.filter((m) => doesMessageBelongToUser(m, selectedUser));
  }, [messages, selectedUser]);

  if (!isAuthorizedAdmin) {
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
      <div className="mx-auto max-w-6xl space-y-6">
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

        {/* All Users List */}
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#000000] dark:text-[#FFFFFF]">
              المستخدمون ({users.length})
            </h2>
            <p className="w-muted text-xs font-semibold">
              اضغط على أي مستخدم لعرض كل محادثاته مع فيكسا
            </p>
          </div>

          <div className="w-card rounded-2xl border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="w-card-alt w-divider border-b text-xs sm:text-sm font-bold text-[#000000] dark:text-[#FFFFFF]">
                    <th className="px-4 py-3.5 whitespace-nowrap">الاسم</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">البريد / الهاتف</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">الدور</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">تاريخ الانضمام</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">آخر نشاط</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">الرسائل</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">الصور</th>
                  </tr>
                </thead>
                <tbody className="w-divider divide-y text-sm">
                  {users.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="w-muted px-4 py-8 text-center text-sm"
                      >
                        لا يوجد مستخدمون مسجلون بعد
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => {
                      const isSelected = u.id === selectedUserId;
                      const contactLabel = u.email || u.phone || u.visitorId || "-";
                      const isRowAdmin = u.role === "admin";
                      return (
                        <tr
                          key={u.id}
                          onClick={() => {
                            setSelectedUserId((prev) => (prev === u.id ? null : u.id));
                            window.setTimeout(() => {
                              historySectionRef.current?.scrollIntoView({
                                behavior: "smooth",
                                block: "nearest",
                              });
                            }, 50);
                          }}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? "bg-[#000000] text-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#000000]"
                              : "hover:bg-black/5 dark:hover:bg-white/5 text-[#000000] dark:text-[#FFFFFF]"
                          }`}
                        >
                          <td className="px-4 py-3.5 whitespace-nowrap font-bold">
                            {u.name || "User"}
                          </td>
                          <td
                            dir="ltr"
                            className="px-4 py-3.5 whitespace-nowrap font-mono text-xs sm:text-sm"
                          >
                            {contactLabel}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-xs font-bold">
                            {isRowAdmin ? "أدمن (admin)" : "مستخدم"}
                          </td>
                          <td
                            dir="ltr"
                            className="px-4 py-3.5 whitespace-nowrap tabular-nums text-xs sm:text-sm"
                          >
                            {formatDateTime(u.enteredAt)}
                          </td>
                          <td
                            dir="ltr"
                            className="px-4 py-3.5 whitespace-nowrap tabular-nums text-xs sm:text-sm"
                          >
                            {formatDateTime(u.lastSeenAt)}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap tabular-nums font-bold">
                            {u.messageCount}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap tabular-nums font-bold">
                            {u.imageCount}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* User Chat History (or All Messages) */}
        <section ref={historySectionRef} className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#000000] dark:text-[#FFFFFF]">
              {selectedUser
                ? `سجل محادثات: ${selectedUser.name} (${selectedUser.email || selectedUser.phone || selectedUser.visitorId}) — ${visibleMessages.length} رسالة`
                : `كل المحادثات (${visibleMessages.length})`}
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
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="w-card-alt w-divider border-b text-xs sm:text-sm font-bold text-[#000000] dark:text-[#FFFFFF]">
                    <th className="px-4 py-3.5 whitespace-nowrap">التاريخ</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">المستخدم</th>
                    <th className="px-4 py-3.5 whitespace-nowrap">الوضع</th>
                    <th className="px-4 py-3.5">الرسالة</th>
                    <th className="px-4 py-3.5">رد فيكسا</th>
                  </tr>
                </thead>
                <tbody className="w-divider divide-y text-sm">
                  {visibleMessages.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="w-muted px-4 py-8 text-center text-sm"
                      >
                        لا توجد رسائل بعد
                      </td>
                    </tr>
                  ) : (
                    visibleMessages.map((entry) => {
                      const senderContact =
                        entry.userEmail || entry.userPhone || entry.visitorTag || "-";
                      return (
                        <tr key={entry.id} className="align-top">
                          <td
                            dir="ltr"
                            className="px-4 py-3.5 whitespace-nowrap tabular-nums text-xs sm:text-sm text-[#000000] dark:text-[#FFFFFF]"
                          >
                            {formatDateTime(entry.createdAt)}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-xs sm:text-sm text-[#000000] dark:text-[#FFFFFF]">
                            <div className="font-bold">{entry.userName || "User"}</div>
                            <div dir="ltr" className="w-muted font-mono text-[11px]">
                              {senderContact}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-xs font-bold text-[#000000] dark:text-[#FFFFFF]">
                            {entry.mode}
                          </td>
                          <td
                            dir="auto"
                            className="px-4 py-3.5 min-w-[200px] max-w-sm whitespace-pre-wrap break-words leading-relaxed text-[#000000] dark:text-[#FFFFFF]"
                          >
                            {entry.text}
                          </td>
                          <td
                            dir="auto"
                            className="px-4 py-3.5 min-w-[240px] max-w-md whitespace-pre-wrap break-words leading-relaxed text-[#000000] dark:text-[#FFFFFF]"
                          >
                            {entry.reply}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
