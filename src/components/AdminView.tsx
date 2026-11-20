import React, { useEffect, useState } from "react";
import { Theme } from "../hooks/useTheme";
import {
  loadVexsaChats,
  VEXSA_CHATS_STORAGE_KEY,
  VexsaChatEntry,
} from "../lib/vexsaChats";

const ADMIN_SESSION_KEY = "vexsa_admin_logged_in";
const ADMIN_PASSWORD = "2426";

interface AdminViewProps {
  theme?: Theme;
  onToggleTheme?: () => void;
  onBackHome?: () => void;
}

function readSessionLoggedIn(): boolean {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === "true";
  } catch {
    return false;
  }
}

export const AdminView: React.FC<AdminViewProps> = () => {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => readSessionLoggedIn());
  const [password, setPassword] = useState("");
  const [hasError, setHasError] = useState(false);
  const [chats, setChats] = useState<VexsaChatEntry[]>(() =>
    readSessionLoggedIn() ? [...loadVexsaChats()].reverse() : []
  );

  useEffect(() => {
    if (!isLoggedIn) return;

    const refresh = () => {
      setChats([...loadVexsaChats()].reverse());
    };

    refresh();

    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === VEXSA_CHATS_STORAGE_KEY) {
        refresh();
      }
    };

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [isLoggedIn]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.trim() === ADMIN_PASSWORD) {
      try {
        sessionStorage.setItem(ADMIN_SESSION_KEY, "true");
      } catch {
        // Ignore sessionStorage failures
      }
      setHasError(false);
      setPassword("");
      setIsLoggedIn(true);
      setChats([...loadVexsaChats()].reverse());
    } else {
      setHasError(true);
    }
  };

  const handleLogout = () => {
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // Ignore sessionStorage failures
    }
    setIsLoggedIn(false);
    setPassword("");
    setHasError(false);
  };

  if (!isLoggedIn) {
    return (
      <div
        dir="rtl"
        className="w-surface min-h-[100dvh] w-full flex items-center justify-center px-4 py-8 pt-safe pb-safe"
      >
        <form
          onSubmit={handleSubmit}
          className="w-card w-full max-w-sm rounded-3xl border p-6 sm:p-8 space-y-4 shadow-sm"
        >
          <input
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (hasError) setHasError(false);
            }}
            aria-label="كلمة المرور"
            autoComplete="off"
            autoFocus
            className="w-input w-full min-h-[48px] rounded-2xl px-4 py-3 text-[16px] sm:text-sm focus:outline-none"
          />

          {hasError && (
            <div
              role="alert"
              className="w-danger-btn rounded-xl px-3.5 py-2.5 text-sm font-bold text-center"
            >
              خطأ
            </div>
          )}

          <button
            type="submit"
            className="w-btn-primary w-full min-h-[48px] rounded-2xl font-bold text-sm sm:text-base cursor-pointer"
          >
            دخول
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
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#000000] dark:text-[#FFFFFF]">
            لوحة الادمن
          </h1>

          <button
            type="button"
            onClick={handleLogout}
            className="w-btn-primary rounded-2xl font-bold text-sm px-5 py-2.5 min-h-[44px] cursor-pointer"
          >
            تسجيل خروج
          </button>
        </div>

        <div className="w-card rounded-2xl border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="w-card-alt w-divider border-b text-xs sm:text-sm font-bold text-[#000000] dark:text-[#FFFFFF]">
                  <th className="px-4 py-3.5 whitespace-nowrap">التاريخ</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">الزائر</th>
                  <th className="px-4 py-3.5">الرسالة</th>
                  <th className="px-4 py-3.5">رد فيكسا</th>
                </tr>
              </thead>
              <tbody className="w-divider divide-y text-sm">
                {chats.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="w-muted px-4 py-8 text-center text-sm"
                    >
                      لا توجد محادثات مسجلة بعد
                    </td>
                  </tr>
                ) : (
                  chats.map((entry) => (
                    <tr key={entry.id} className="align-top">
                      <td
                        dir="ltr"
                        className="px-4 py-3.5 whitespace-nowrap tabular-nums text-xs sm:text-sm text-[#000000] dark:text-[#FFFFFF]"
                      >
                        {`${entry.date} ${entry.time}`.trim()}
                      </td>
                      <td
                        dir="ltr"
                        className="px-4 py-3.5 whitespace-nowrap font-mono text-xs sm:text-sm text-[#000000] dark:text-[#FFFFFF]"
                      >
                        {entry.visitorId}
                      </td>
                      <td
                        dir="auto"
                        className="px-4 py-3.5 min-w-[200px] max-w-sm whitespace-pre-wrap break-words leading-relaxed text-[#000000] dark:text-[#FFFFFF]"
                      >
                        {entry.userMessage}
                      </td>
                      <td
                        dir="auto"
                        className="px-4 py-3.5 min-w-[240px] max-w-md whitespace-pre-wrap break-words leading-relaxed text-[#000000] dark:text-[#FFFFFF]"
                      >
                        {entry.botReply}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
