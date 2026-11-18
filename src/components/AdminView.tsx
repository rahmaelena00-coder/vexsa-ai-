import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { Theme } from "../hooks/useTheme";

interface AdminUserEntry {
  id: string;
  visitorId: string;
  name: string;
  email: string;
  enteredAt: number;
  lastSeenAt: number;
  messageCount: number;
  imageCount: number;
  isUnlimited?: boolean;
  activatedCode?: string;
}

interface AdminChatEntry {
  id: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  text: string;
  reply?: string;
  mode: string;
  hasImage?: boolean;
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

interface AdminStatsPayload {
  date: string;
  visitorsToday: number;
  totalVisitsToday: number;
  imagesCreatedToday: number;
  totalImagesCreated: number;
  users: AdminUserEntry[];
  messages: AdminChatEntry[];
  activationCodes: ActivationCodeEntry[];
}

interface AdminViewProps {
  theme?: Theme;
  onToggleTheme?: () => void;
  onBackHome: () => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  onBackHome,
}) => {
  const [password, setPassword] = useState("");
  const [unlockedPassword, setUnlockedPassword] = useState<string | null>(null);
  const [stats, setStats] = useState<AdminStatsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [customCodeInput, setCustomCodeInput] = useState("");
  const [creatingCode, setCreatingCode] = useState(false);
  const [deletingCode, setDeletingCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = async (pw: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/stats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: pw }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<AdminStatsPayload> & {
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Incorrect password.");
        return;
      }
      setUnlockedPassword(pw);
      setStats({
        date: data.date || new Date().toLocaleDateString("en-CA"),
        visitorsToday: data.visitorsToday ?? 0,
        totalVisitsToday: data.totalVisitsToday ?? 0,
        imagesCreatedToday: data.imagesCreatedToday ?? 0,
        totalImagesCreated: data.totalImagesCreated ?? 0,
        users: Array.isArray(data.users) ? data.users : [],
        messages: Array.isArray(data.messages) ? data.messages : [],
        activationCodes: Array.isArray(data.activationCodes) ? data.activationCodes : [],
      });
    } catch {
      setError("Connection error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!unlockedPassword || creatingCode) return;
    setCreatingCode(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/create-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: unlockedPassword,
          customCode: customCodeInput.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        activationCodes?: ActivationCodeEntry[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Could not create activation code.");
        return;
      }
      setCustomCodeInput("");
      setStats((prev) =>
        prev
          ? {
              ...prev,
              activationCodes: Array.isArray(data.activationCodes)
                ? data.activationCodes
                : prev.activationCodes,
            }
          : prev
      );
    } catch {
      setError("Connection error while creating code.");
    } finally {
      setCreatingCode(false);
    }
  };

  const handleDeleteCode = async (code: string) => {
    if (!unlockedPassword || deletingCode) return;
    setDeletingCode(code);
    setError(null);
    try {
      const res = await fetch("/api/admin/delete-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: unlockedPassword, code }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        activationCodes?: ActivationCodeEntry[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Failed to delete code.");
        return;
      }
      setStats((prev) =>
        prev
          ? {
              ...prev,
              activationCodes: Array.isArray(data.activationCodes)
                ? data.activationCodes
                : prev.activationCodes.filter((c) => c.code !== code),
            }
          : prev
      );
    } catch {
      setError("Connection error while deleting code.");
    } finally {
      setDeletingCode(null);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!unlockedPassword || deletingUserId) return;
    setDeletingUserId(userId);
    setError(null);
    try {
      const res = await fetch("/api/admin/delete-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: unlockedPassword, userId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        users?: AdminUserEntry[];
        messages?: AdminChatEntry[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Failed to delete user.");
        return;
      }
      setStats((prev) =>
        prev
          ? {
              ...prev,
              users: Array.isArray(data.users)
                ? data.users
                : prev.users.filter((u) => u.id !== userId),
              messages: Array.isArray(data.messages)
                ? data.messages
                : prev.messages.filter((m) => m.userId !== userId),
            }
          : prev
      );
      if (selectedUserId === userId) {
        setSelectedUserId(null);
      }
    } catch {
      setError("Connection error while deleting user.");
    } finally {
      setDeletingUserId(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = password.trim();
    if (!trimmed) {
      setError("Please enter the password.");
      return;
    }
    void fetchStats(trimmed);
  };

  const filteredMessages = useMemo(() => {
    if (!stats) return [];
    if (!selectedUserId) return stats.messages;
    return stats.messages.filter((m) => m.userId === selectedUserId);
  }, [stats, selectedUserId]);

  const selectedUser = useMemo(
    () => stats?.users.find((u) => u.id === selectedUserId) ?? null,
    [stats, selectedUserId]
  );

  return (
    <div
      dir="ltr"
      className="w-surface min-h-[100dvh] w-full flex flex-col pt-safe pb-safe"
    >
      <header className="w-header w-full border-b">
        <div className="mx-auto max-w-5xl px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-2 text-left cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="w-card w-9 h-9 rounded-full border flex items-center justify-center">
              <span aria-hidden="true" className="text-base leading-none select-none">🔮</span>
            </span>
            <span className="font-display text-xl font-extrabold tracking-wide text-[#000000] dark:text-[#FFFFFF]">
              Vexsa AI
            </span>
          </button>

          <button
            type="button"
            onClick={onBackHome}
            className="w-btn-secondary inline-flex items-center gap-1.5 rounded-full text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0 min-h-[40px] px-4"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full px-4 sm:px-8 py-8 sm:py-10">
        {!stats || !unlockedPassword ? (
          <div className="w-card mx-auto max-w-md rounded-3xl border p-6 sm:p-8 space-y-6">
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="w-surface w-14 h-14 rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] flex items-center justify-center text-[#000000] dark:text-[#FFFFFF]">
                <Lock className="w-6 h-6" />
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#000000] dark:text-[#FFFFFF]">
                Admin
              </h1>
              <p className="w-muted text-sm">
                Enter the admin password to view users and chat logs.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-password-input"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#000000] dark:text-[#FFFFFF]"
                >
                  Password
                </label>
                <input
                  id="admin-password-input"
                  type="password"
                  inputMode="numeric"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter password"
                  autoComplete="off"
                  autoFocus
                  className="w-surface w-full min-h-[48px] rounded-2xl border border-[#E5E5E5] focus:border-[#000000] dark:border-[#2A2A2A] dark:focus:border-[#FFFFFF] px-4 py-3 text-[16px] sm:text-sm text-[#000000] dark:text-[#FFFFFF] placeholder:text-[#525252] dark:placeholder:text-[#A3A3A3] focus:outline-none"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="w-danger-btn rounded-xl px-3.5 py-2.5 text-xs font-medium"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-btn-primary w-full min-h-[48px] rounded-2xl disabled:opacity-50 font-bold text-sm sm:text-base cursor-pointer"
              >
                {loading ? "Checking..." : "Open Admin"}
              </button>
            </form>
          </div>
        ) : (
          <div className="mx-auto max-w-5xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#000000] dark:text-[#FFFFFF]">
                  Admin Dashboard
                </h1>
                <p className="w-muted text-xs sm:text-sm">
                  Summary for {stats.date}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void fetchStats(unlockedPassword)}
                  disabled={loading}
                  className="w-btn-primary inline-flex items-center gap-1.5 rounded-xl disabled:opacity-50 font-bold text-xs sm:text-sm px-4 py-2.5 min-h-[42px] cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{loading ? "Refreshing..." : "Refresh"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUnlockedPassword(null);
                    setStats(null);
                    setPassword("");
                    setSelectedUserId(null);
                  }}
                  className="w-btn-secondary inline-flex items-center gap-1.5 rounded-xl font-semibold text-xs sm:text-sm px-4 py-2.5 min-h-[42px] cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  <span>Lock</span>
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="w-danger-btn rounded-xl px-4 py-3 text-xs sm:text-sm font-medium"
              >
                {error}
              </div>
            )}

            {/* Overview Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="w-card rounded-2xl border p-5 space-y-2">
                <div className="w-muted flex items-center justify-between text-xs font-semibold">
                  <span>Users Entered</span>
                  <Users className="w-4 h-4" />
                </div>
                <div className="text-3xl font-extrabold text-[#000000] dark:text-[#FFFFFF] tabular-nums">
                  {stats.users.length}
                </div>
                <p className="w-muted text-xs tabular-nums">
                  Unique today: {stats.visitorsToday} · Opens: {stats.totalVisitsToday}
                </p>
              </div>

              <div className="w-card rounded-2xl border p-5 space-y-2">
                <div className="w-muted flex items-center justify-between text-xs font-semibold">
                  <span>Images Created</span>
                  <ImageIcon className="w-4 h-4" />
                </div>
                <div className="text-3xl font-extrabold text-[#000000] dark:text-[#FFFFFF] tabular-nums">
                  {stats.totalImagesCreated}
                </div>
                <p className="w-muted text-xs tabular-nums">
                  Created today: {stats.imagesCreatedToday}
                </p>
              </div>

              <div className="w-card rounded-2xl border p-5 space-y-2">
                <div className="w-muted flex items-center justify-between text-xs font-semibold">
                  <span>Messages &amp; Replies</span>
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div className="text-3xl font-extrabold text-[#000000] dark:text-[#FFFFFF] tabular-nums">
                  {stats.messages.length}
                </div>
                <p className="w-muted text-xs">
                  Total logged conversations
                </p>
              </div>
            </div>

            {/* Activation Codes Management */}
            <section className="w-card rounded-2xl border overflow-hidden">
              <div className="w-divider px-5 py-4 border-b flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#000000] dark:text-[#FFFFFF]" />
                  <h2 className="font-display text-lg font-bold text-[#000000] dark:text-[#FFFFFF]">
                    Activation Codes ({stats.activationCodes.length})
                  </h2>
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-4">
                <form
                  onSubmit={(e) => void handleCreateCode(e)}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
                >
                  <input
                    type="text"
                    value={customCodeInput}
                    onChange={(e) => setCustomCodeInput(e.target.value)}
                    placeholder="Optional custom code (or leave empty to auto-generate)"
                    className="w-surface flex-1 min-h-[44px] rounded-xl border border-[#E5E5E5] focus:border-[#000000] dark:border-[#2A2A2A] dark:focus:border-[#FFFFFF] px-3.5 py-2 text-sm font-mono text-[#000000] dark:text-[#FFFFFF] placeholder:text-[#525252] dark:placeholder:text-[#A3A3A3] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={creatingCode}
                    className="w-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl disabled:opacity-50 font-bold text-xs sm:text-sm px-4 py-2.5 min-h-[44px] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span>{creatingCode ? "Creating..." : "Create Activation Code"}</span>
                  </button>
                </form>

                {stats.activationCodes.length === 0 ? (
                  <p className="w-muted text-center text-xs sm:text-sm py-3">
                    No activation codes created yet.
                  </p>
                ) : (
                  <div className="w-surface w-divider divide-y max-h-[36dvh] overflow-y-auto rounded-xl border border-[#E5E5E5] dark:border-[#2A2A2A]">
                    {stats.activationCodes.map((entry) => (
                      <div
                        key={entry.code}
                        className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-bold text-[#000000] dark:text-[#FFFFFF] tracking-wider">
                              {entry.code}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                entry.used
                                  ? "w-card"
                                  : "w-btn-primary"
                              }`}
                            >
                              {entry.used ? "Used" : "Available"}
                            </span>
                          </div>
                          <div className="w-muted text-xs tabular-nums">
                            Created: {new Date(entry.createdAt).toLocaleString()}
                            {entry.used && entry.usedByName
                              ? ` · Used by ${entry.usedByName} (${entry.usedByEmail || "User"})`
                              : ""}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleCopyCode(entry.code)}
                            className="w-btn-secondary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold min-h-[36px] cursor-pointer"
                          >
                            {copiedCode === entry.code ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#000000] dark:text-[#FFFFFF]" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCode(entry.code)}
                            disabled={deletingCode === entry.code}
                            aria-label={`Delete code ${entry.code}`}
                            className="w-danger-btn inline-flex items-center gap-1 rounded-xl disabled:opacity-50 px-3 py-1.5 text-xs font-semibold min-h-[36px] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Users list: Name + Email + Time + Counts + Delete */}
            <section className="w-card rounded-2xl border overflow-hidden">
              <div className="w-divider px-5 py-4 border-b flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[#000000] dark:text-[#FFFFFF]">
                  All Users ({stats.users.length})
                </h2>
                <span className="w-muted text-xs">
                  Name · Email · Entry Time · Messages &amp; Images
                </span>
              </div>

              {stats.users.length === 0 ? (
                <div className="w-muted p-8 text-center text-sm">
                  No users recorded yet.
                </div>
              ) : (
                <div className="w-divider divide-y max-h-[48dvh] overflow-y-auto">
                  {stats.users.map((u) => {
                    const isSelected = selectedUserId === u.id;
                    return (
                      <div
                        key={u.id}
                        className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isSelected ? "w-card-alt" : ""
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedUserId((prev) => (prev === u.id ? null : u.id))
                          }
                          className="flex-1 text-left space-y-1.5 cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 font-bold text-sm text-[#000000] dark:text-[#FFFFFF]">
                              <User className="w-3.5 h-3.5 text-[#000000] dark:text-[#FFFFFF]" />
                              {u.name}
                            </span>
                            <span className="w-surface inline-flex items-center gap-1 rounded-md border border-[#E5E5E5] dark:border-[#2A2A2A] px-2 py-0.5 text-xs font-semibold">
                              <Mail className="w-3 h-3 text-[#525252] dark:text-[#A3A3A3]" />
                              {u.email}
                            </span>
                            {u.isUnlimited && (
                              <span className="w-btn-primary inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold">
                                Unlimited
                              </span>
                            )}
                          </div>
                          <div className="w-muted flex flex-wrap items-center gap-3 text-xs tabular-nums">
                            <span>Entered: {new Date(u.enteredAt).toLocaleString()}</span>
                            <span>·</span>
                            <span className="font-semibold text-[#000000] dark:text-[#FFFFFF]">
                              {u.messageCount} messages
                            </span>
                            <span>·</span>
                            <span className="font-semibold text-[#000000] dark:text-[#FFFFFF]">
                              {u.imageCount} images
                            </span>
                          </div>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedUserId((prev) => (prev === u.id ? null : u.id))
                            }
                            className="w-btn-secondary rounded-xl px-3 py-2 text-xs font-semibold min-h-[38px] cursor-pointer"
                          >
                            {isSelected ? "Show All" : "View Chats"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteUser(u.id)}
                            disabled={deletingUserId === u.id}
                            aria-label={`Delete ${u.name}`}
                            className="w-danger-btn inline-flex items-center gap-1.5 rounded-xl disabled:opacity-50 px-3 py-2 text-xs font-bold min-h-[38px] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>
                              {deletingUserId === u.id ? "Deleting..." : "Delete"}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 3: All messages they sent — user message and Vexsa AI's reply */}
            <section className="w-card rounded-2xl border overflow-hidden">
              <div className="w-divider px-5 py-4 border-b flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-[#000000] dark:text-[#FFFFFF]">
                    {selectedUser
                      ? `Messages by ${selectedUser.name} (${selectedUser.email})`
                      : "All Messages & Replies"}
                  </h2>
                  {selectedUser && (
                    <button
                      type="button"
                      onClick={() => setSelectedUserId(null)}
                      className="text-xs font-semibold text-[#000000] dark:text-[#FFFFFF] hover:underline cursor-pointer"
                    >
                      Show all
                    </button>
                  )}
                </div>
                <span className="w-muted text-xs tabular-nums">
                  {filteredMessages.length} entries
                </span>
              </div>

              {filteredMessages.length === 0 ? (
                <div className="w-muted p-8 text-center text-sm">
                  No messages recorded yet.
                </div>
              ) : (
                <div className="w-divider divide-y max-h-[65dvh] overflow-y-auto">
                  {filteredMessages.map((msg) => (
                    <div key={msg.id} className="p-4 sm:px-5 space-y-2.5">
                      <div className="w-muted flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="w-surface inline-flex items-center rounded-md border border-[#E5E5E5] dark:border-[#2A2A2A] px-2 py-0.5 font-semibold text-[#000000] dark:text-[#FFFFFF]">
                            {msg.userName || msg.visitorTag}
                          </span>
                          {msg.userEmail && msg.userEmail !== "visitor" && (
                            <span className="text-[#000000] dark:text-[#FFFFFF]">
                              {msg.userEmail}
                            </span>
                          )}
                          <span className="w-surface uppercase tracking-wide text-[11px] rounded border border-[#E5E5E5] dark:border-[#2A2A2A] px-1.5 py-0.5">
                            {msg.mode}
                          </span>
                        </div>
                        <span className="tabular-nums">
                          {new Date(msg.createdAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="space-y-2">
                        <div className="w-bubble-user rounded-xl px-3.5 py-2.5">
                          <div className="text-[11px] font-bold uppercase tracking-wide mb-1">
                            User Message
                          </div>
                          <p
                            dir="auto"
                            className="text-sm whitespace-pre-wrap break-words leading-relaxed"
                          >
                            {msg.text}
                          </p>
                        </div>

                        <div className="w-surface rounded-xl border border-[#E5E5E5] dark:border-[#2A2A2A] px-3.5 py-2.5">
                          <div className="w-muted text-[11px] font-bold uppercase tracking-wide mb-1">
                            Vexsa AI&apos;s Reply
                          </div>
                          <p
                            dir="auto"
                            className="text-sm text-[#000000] dark:text-[#FFFFFF] whitespace-pre-wrap break-words leading-relaxed"
                          >
                            {msg.reply && msg.reply.trim()
                              ? msg.reply
                              : "(Pending or no text reply recorded)"}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
};
