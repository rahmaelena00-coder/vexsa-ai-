import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Lock, LogOut, RefreshCw, Search, Trash2, X } from "lucide-react";

export interface HayaMessageItem {
  id: string;
  source: "contact" | "chat";
  name: string;
  phone: string;
  email?: string;
  message: string;
  createdAt: number;
}

export interface HayaVisitorItem {
  id: string;
  visitorId: string;
  name: string;
  phone: string;
  email?: string;
  page?: string;
  visitedAt: number;
}

interface HayaAdminDataResponse {
  ok?: boolean;
  messages?: HayaMessageItem[];
  visitors?: HayaVisitorItem[];
  error?: string;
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

export const HayaAdminView: React.FC = () => {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [messages, setMessages] = useState<HayaMessageItem[]>([]);
  const [visitors, setVisitors] = useState<HayaVisitorItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const prevTitle = document.title;
    document.title = "Haya Boutiq - Admin Dashboard";
    return () => {
      document.title = prevTitle;
    };
  }, []);

  const loadDashboardData = useCallback(async (token: string) => {
    setLoadingData(true);
    setDataError(null);
    try {
      const res = await fetch("/api/haya-admin/data", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.status === 401) {
        setAdminToken(null);
        setMessages([]);
        setVisitors([]);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as HayaAdminDataResponse;
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Failed to load dashboard data.");
      }
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      setVisitors(Array.isArray(data.visitors) ? data.visitors : []);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : "Failed to load dashboard data."
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = password.trim();
    if (!trimmed) {
      setLoginError("Wrong password");
      return;
    }

    setLoggingIn(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/haya-admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.token) {
        setLoginError(data.error || "Wrong password");
        return;
      }
      setPassword("");
      setAdminToken(data.token);
      await loadDashboardData(data.token);
    } catch {
      setLoginError("Wrong password");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleDeleteMessage = async (id: string) => {
    if (!adminToken || deletingId) return;
    setDeletingId(id);
    setDataError(null);
    try {
      const res = await fetch(`/api/haya-admin/messages/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not delete message.");
      }
      setMessages((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : "Could not delete message."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setPassword("");
    setLoginError(null);
    setMessages([]);
    setVisitors([]);
    setSearchQuery("");
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredMessages = useMemo(() => {
    if (!normalizedQuery) return messages;
    return messages.filter((m) => {
      const nameMatch = (m.name || "").toLowerCase().includes(normalizedQuery);
      const phoneMatch = (m.phone || "").toLowerCase().includes(normalizedQuery);
      return nameMatch || phoneMatch;
    });
  }, [messages, normalizedQuery]);

  const filteredVisitors = useMemo(() => {
    if (!normalizedQuery) return visitors;
    return visitors.filter((v) => {
      const nameMatch = (v.name || "").toLowerCase().includes(normalizedQuery);
      const phoneMatch = (v.phone || "").toLowerCase().includes(normalizedQuery);
      const idMatch = (v.visitorId || "").toLowerCase().includes(normalizedQuery);
      return nameMatch || phoneMatch || idMatch;
    });
  }, [visitors, normalizedQuery]);

  // 1. Login-only screen until password 2426 is verified on the server
  if (!adminToken) {
    return (
      <div
        dir="ltr"
        className="min-h-[100dvh] w-full bg-[#FFFFFF] text-[#000000] flex items-center justify-center p-4"
      >
        <main className="w-full max-w-sm border border-[#000000] rounded-2xl bg-[#FFFFFF] p-6 sm:p-8 space-y-6">
          <div className="space-y-2 text-center">
            <div className="w-11 h-11 mx-auto rounded-full bg-[#000000] text-[#FFFFFF] flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#000000] text-balance">
              Haya Boutiq - Admin Dashboard
            </h1>
            <p className="text-sm text-[#525252]">
              Enter your password to continue
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="haya-admin-password"
                className="block text-xs font-semibold text-[#000000]"
              >
                Password
              </label>
              <input
                id="haya-admin-password"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (loginError) setLoginError(null);
                }}
                placeholder="Enter password"
                autoComplete="current-password"
                autoFocus
                className="w-full min-h-[48px] rounded-xl border border-[#D4D4D4] focus:border-[#000000] bg-[#FFFFFF] px-4 py-3 text-[16px] sm:text-sm text-[#000000] placeholder:text-[#737373] focus:outline-none"
              />
            </div>

            {loginError && (
              <p
                role="alert"
                className="text-sm font-semibold text-[#000000] border border-[#000000] bg-[#F5F5F5] rounded-xl px-3.5 py-2.5 text-center"
              >
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full min-h-[48px] rounded-xl bg-[#000000] hover:bg-[#171717] text-[#FFFFFF] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
            >
              {loggingIn && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Sign In</span>
            </button>
          </form>
        </main>
      </div>
    );
  }

  // 2. Clean Black & White Dashboard
  return (
    <div
      dir="ltr"
      className="min-h-[100dvh] w-full bg-[#FFFFFF] text-[#000000] pt-safe pb-safe"
    >
      <header className="w-full border-b border-[#E5E5E5] bg-[#FFFFFF] sticky top-0 z-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <h1 className="font-display text-base sm:text-xl font-bold tracking-tight text-[#000000] truncate">
            Haya Boutiq - Admin Dashboard
          </h1>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadDashboardData(adminToken)}
              disabled={loadingData}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-[#D4D4D4] hover:border-[#000000] bg-[#FFFFFF] text-[#000000] text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 transition-colors"
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${loadingData ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#000000] hover:bg-[#171717] text-[#FFFFFF] text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Log out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-8 py-6 sm:py-10 space-y-10">
        {/* Search & Live Totals */}
        <div className="space-y-4">
          <div className="relative w-full">
            <Search
              className="w-4 h-4 text-[#525252] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name or phone number..."
              aria-label="Search by name or phone"
              className="w-full min-h-[48px] rounded-xl border border-[#D4D4D4] focus:border-[#000000] bg-[#FFFFFF] pl-11 pr-11 py-3 text-[16px] sm:text-sm text-[#000000] placeholder:text-[#737373] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-[#525252] hover:text-[#000000] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#525252] tabular-nums">
            <span>
              Messages: <strong className="text-[#000000]">{filteredMessages.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Visitors: <strong className="text-[#000000]">{filteredVisitors.length}</strong>
            </span>
          </div>

          {dataError && (
            <p
              role="alert"
              className="text-sm font-medium text-[#000000] border border-[#000000] bg-[#F5F5F5] rounded-xl px-4 py-3"
            >
              {dataError}
            </p>
          )}
        </div>

        {/* Section 1: All Messages */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4 border-b border-[#000000] pb-2.5">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#000000]">
              All Messages
            </h2>
            <span className="text-xs sm:text-sm text-[#525252] tabular-nums whitespace-nowrap shrink-0">
              {filteredMessages.length} total
            </span>
          </div>

          {loadingData && messages.length === 0 ? (
            <div className="space-y-2">
              <div className="h-12 w-full rounded-xl bg-[#F5F5F5]" />
              <div className="h-12 w-full rounded-xl bg-[#F5F5F5]" />
              <div className="h-12 w-full rounded-xl bg-[#F5F5F5]" />
            </div>
          ) : filteredMessages.length === 0 ? (
            <div className="border border-[#E5E5E5] rounded-xl p-8 text-center text-sm text-[#525252]">
              {normalizedQuery
                ? "No messages match your search."
                : "No messages yet. Messages sent from the contact form and chat will appear here automatically."}
            </div>
          ) : (
            <>
              {/* Desktop / Tablet Table */}
              <div className="hidden md:block overflow-x-auto border border-[#E5E5E5] rounded-xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA] text-xs font-semibold text-[#525252]">
                      <th className="py-3 px-4 whitespace-nowrap">Name</th>
                      <th className="py-3 px-4 whitespace-nowrap">Phone Number</th>
                      <th className="py-3 px-4 whitespace-nowrap">Date &amp; Time</th>
                      <th className="py-3 px-4">Message</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E5] text-sm">
                    {filteredMessages.map((msg) => (
                      <tr key={msg.id} className="hover:bg-[#FAFAFA] align-top">
                        <td className="py-3.5 px-4 font-semibold text-[#000000] whitespace-nowrap">
                          {msg.name || "-"}
                        </td>
                        <td className="py-3.5 px-4 text-[#000000] tabular-nums whitespace-nowrap">
                          {msg.phone || msg.email || "-"}
                        </td>
                        <td className="py-3.5 px-4 text-[#525252] tabular-nums whitespace-nowrap">
                          {formatDateTime(msg.createdAt)}
                        </td>
                        <td className="py-3.5 px-4 text-[#000000] max-w-md break-words whitespace-pre-wrap leading-relaxed">
                          {msg.message}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => void handleDeleteMessage(msg.id)}
                            disabled={deletingId === msg.id}
                            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-[#000000] bg-[#FFFFFF] hover:bg-[#000000] hover:text-[#FFFFFF] text-[#000000] text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                          >
                            {deletingId === msg.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                            <span>Delete</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Rows */}
              <div className="md:hidden divide-y divide-[#E5E5E5] border border-[#E5E5E5] rounded-xl bg-[#FFFFFF]">
                {filteredMessages.map((msg) => (
                  <div key={msg.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-bold text-[#000000] break-words">
                          {msg.name || "-"}
                        </p>
                        <p className="text-xs text-[#525252] tabular-nums break-all">
                          {msg.phone || msg.email || "No phone"} · {formatDateTime(msg.createdAt)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleDeleteMessage(msg.id)}
                        disabled={deletingId === msg.id}
                        aria-label={`Delete message from ${msg.name || "user"}`}
                        className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-lg border border-[#000000] bg-[#FFFFFF] active:bg-[#000000] active:text-[#FFFFFF] text-[#000000] text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        {deletingId === msg.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        <span>Delete</span>
                      </button>
                    </div>

                    <p className="text-sm text-[#000000] leading-relaxed break-words whitespace-pre-wrap">
                      {msg.message}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Section 2: All Visitors */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4 border-b border-[#000000] pb-2.5">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#000000]">
              All Visitors
            </h2>
            <span className="text-xs sm:text-sm text-[#525252] tabular-nums whitespace-nowrap shrink-0">
              {filteredVisitors.length} total
            </span>
          </div>

          {loadingData && visitors.length === 0 ? (
            <div className="space-y-2">
              <div className="h-12 w-full rounded-xl bg-[#F5F5F5]" />
              <div className="h-12 w-full rounded-xl bg-[#F5F5F5]" />
            </div>
          ) : filteredVisitors.length === 0 ? (
            <div className="border border-[#E5E5E5] rounded-xl p-8 text-center text-sm text-[#525252]">
              {normalizedQuery
                ? "No visitors match your search."
                : "No website visitors recorded yet."}
            </div>
          ) : (
            <>
              {/* Desktop / Tablet Table */}
              <div className="hidden md:block overflow-x-auto border border-[#E5E5E5] rounded-xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA] text-xs font-semibold text-[#525252]">
                      <th className="py-3 px-4 whitespace-nowrap">Name / Visitor</th>
                      <th className="py-3 px-4 whitespace-nowrap">Phone Number</th>
                      <th className="py-3 px-4 whitespace-nowrap">Page</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Date &amp; Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E5] text-sm">
                    {filteredVisitors.map((vis) => (
                      <tr key={vis.id} className="hover:bg-[#FAFAFA]">
                        <td className="py-3 px-4 font-semibold text-[#000000]">
                          {vis.name || "Website Visitor"}
                          {vis.visitorId ? (
                            <span className="ml-2 text-xs font-normal text-[#525252] tabular-nums">
                              · {vis.visitorId}
                            </span>
                          ) : null}
                        </td>
                        <td className="py-3 px-4 text-[#000000] tabular-nums whitespace-nowrap">
                          {vis.phone || vis.email || "-"}
                        </td>
                        <td className="py-3 px-4 text-[#525252] whitespace-nowrap">
                          {vis.page || "/"}
                        </td>
                        <td className="py-3 px-4 text-right text-[#525252] tabular-nums whitespace-nowrap">
                          {formatDateTime(vis.visitedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Rows */}
              <div className="md:hidden divide-y divide-[#E5E5E5] border border-[#E5E5E5] rounded-xl bg-[#FFFFFF]">
                {filteredVisitors.map((vis) => (
                  <div key={vis.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-bold text-[#000000] truncate">
                        {vis.name || "Website Visitor"}
                      </p>
                      <p className="text-xs text-[#525252] tabular-nums truncate">
                        {vis.phone || vis.email || vis.visitorId || "-"} · {vis.page || "/"}
                      </p>
                    </div>
                    <span className="text-xs text-[#525252] tabular-nums shrink-0 text-right">
                      {formatDateTime(vis.visitedAt)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
};
