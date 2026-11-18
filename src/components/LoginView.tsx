import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  LogIn,
  Mail,
  User,
} from "lucide-react";
import { Language, UserProfile } from "../types";
import { UI_TRANSLATIONS } from "../i18n";
import { PWAInstallButton } from "./PWAInstallButton";

const LANGUAGE_OPTIONS: { code: Language; label: string; nativeName: string }[] = [
  { code: "ar", label: "عربي", nativeName: "العربية" },
  { code: "en", label: "EN", nativeName: "English" },
  { code: "fr", label: "FR", nativeName: "Français" },
];

interface LoginViewProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onAuthSuccess: (user: UserProfile, token: string) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  language,
  onChangeLanguage,
  onAuthSuccess,
}) => {
  const t = UI_TRANSLATIONS[language];
  const isRtl = language === "ar";

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [langOpen, setLangOpen] = useState(false);

  const langRef = useRef<HTMLDivElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const currentLangOpt =
    LANGUAGE_OPTIONS.find((opt) => opt.code === language) ?? LANGUAGE_OPTIONS[0];

  useEffect(() => {
    void fetch("/api/auth/config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { googleClientId?: string | null } | null) => {
        if (data?.googleClientId) {
          setGoogleClientId(data.googleClientId);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!langOpen) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLangOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("touchstart", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("touchstart", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [langOpen]);

  const focusLoginForm = () => {
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => {
      emailInputRef.current?.focus();
    }, 120);
  };

  const handleGoogleSignUp = () => {
    setError(null);
    setInfoNotice(null);

    if (!googleClientId) {
      setInfoNotice(t.googleNotConfigured);
      focusLoginForm();
      return;
    }

    type GoogleWindow = Window & {
      google?: {
        accounts?: {
          id?: {
            initialize: (cfg: {
              client_id: string;
              callback: (resp: { credential?: string }) => void;
            }) => void;
            prompt: () => void;
          };
        };
      };
    };

    const gWindow = window as GoogleWindow;
    const invokeGsi = () => {
      if (!gWindow.google?.accounts?.id) {
        setError(t.googleNotConfigured);
        return;
      }
      gWindow.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: (response) => {
          if (!response.credential) return;
          setSubmitting(true);
          void fetch("/api/auth/google", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ credential: response.credential }),
          })
            .then(async (res) => {
              const data = (await res.json().catch(() => ({}))) as {
                user?: UserProfile;
                token?: string;
                error?: string;
              };
              if (!res.ok || !data.user || !data.token) {
                throw new Error(data.error || t.authGenericError);
              }
              onAuthSuccess(data.user, data.token);
            })
            .catch((err) => {
              setError(err instanceof Error ? err.message : t.authGenericError);
            })
            .finally(() => setSubmitting(false));
        },
      });
      gWindow.google.accounts.id.prompt();
    };

    if (gWindow.google?.accounts?.id) {
      invokeGsi();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = invokeGsi;
    script.onerror = () => setError(t.googleNotConfigured);
    document.head.appendChild(script);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (authMode === "register" && !trimmedName) {
      setError(t.loginNameRequired);
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(t.loginEmailInvalid);
      return;
    }
    if (password.length < 6) {
      setError(t.loginPasswordTooShort);
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        authMode === "register" ? "/api/auth/register" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(authMode === "register" ? { name: trimmedName } : {}),
          email: trimmedEmail,
          password,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: UserProfile;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || t.authGenericError);
      }
      onAuthSuccess(data.user, data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authGenericError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-surface relative min-h-[100dvh] w-full flex flex-col overflow-hidden transition-colors">
      {/* Blurred ChatGPT-style Chat Background */}
      <div
        dir={isRtl ? "rtl" : "ltr"}
        aria-hidden="true"
        className="w-surface pointer-events-none select-none fixed inset-0 z-0 flex flex-col items-center justify-center px-4 blur-md scale-[1.02]"
      >
        <div className="w-full max-w-2xl mx-auto flex flex-col items-center text-center space-y-5">
          <div className="w-card w-14 h-14 rounded-full border flex items-center justify-center">
            <span aria-hidden="true" className="text-2xl leading-none select-none">🔮</span>
          </div>
          <h2 className="font-display text-4xl sm:text-5xl font-extrabold text-[#000000] dark:text-[#FFFFFF] tracking-tight">
            {t.welcomeTitle}
          </h2>
          <p className="w-muted text-lg sm:text-xl font-medium">
            {t.brandTagline}
          </p>
          <div className="w-card w-full rounded-3xl border p-4 flex items-center justify-between gap-3">
            <span className="w-muted text-sm sm:text-base px-2">
              {t.modes.chat.placeholder}
            </span>
            <span className="w-btn-primary inline-flex items-center gap-1.5 rounded-full font-bold text-sm px-5 py-2.5">
              <span>{t.send}</span>
              <ArrowUp className="w-4 h-4" />
            </span>
          </div>
        </div>
      </div>

      {/* Responsive Top Header: Left Language | Centered Brand | Top-Right Download App + Login */}
      <header
        dir="ltr"
        className="w-header relative z-20 shrink-0 w-full border-b pt-safe transition-colors"
      >
        <div className="mx-auto max-w-6xl px-2 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-1 sm:gap-3">
          {/* Left: Language Selector */}
          <div ref={langRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setLangOpen((prev) => !prev)}
              aria-label={t.languageSelectorAria}
              aria-expanded={langOpen}
              aria-haspopup="listbox"
              className="w-btn-secondary inline-flex items-center gap-1 sm:gap-1.5 rounded-full px-2 sm:px-3 py-1 text-[10px] sm:text-xs font-bold min-h-[34px] sm:min-h-[40px] cursor-pointer whitespace-nowrap transition-colors"
            >
              <Globe className="w-3.5 h-3.5 shrink-0 text-[#000000] dark:text-[#FFFFFF]" />
              <span>{currentLangOpt.label}</span>
              <ChevronDown className="w-3 h-3 shrink-0 hidden sm:block" />
            </button>

            {langOpen && (
              <div
                role="listbox"
                aria-label={t.languageSelectorAria}
                className="w-card absolute left-0 top-full mt-2 z-50 min-w-[144px] rounded-2xl border p-1.5 space-y-1 shadow-xl"
              >
                {LANGUAGE_OPTIONS.map((opt) => {
                  const isActive = language === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onClick={() => {
                        onChangeLanguage(opt.code);
                        setLangOpen(false);
                        setError(null);
                        setInfoNotice(null);
                      }}
                      className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-bold min-h-[38px] cursor-pointer whitespace-nowrap ${
                        isActive ? "w-btn-primary" : "w-btn-secondary"
                      }`}
                    >
                      <span>{opt.nativeName}</span>
                      {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Center: Full App Name Clearly Centered */}
          <div className="flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 px-0.5 sm:px-2">
            <span className="w-card w-6 h-6 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center shrink-0">
              <span aria-hidden="true" className="text-xs sm:text-base leading-none select-none">🔮</span>
            </span>
            <span
              dir="auto"
              className="font-display text-sm sm:text-xl font-extrabold tracking-tight text-[#000000] dark:text-[#FFFFFF] whitespace-nowrap"
            >
              {t.brandName}
            </span>
          </div>

          {/* Top-Right: Download App + Login Button */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <PWAInstallButton language={language} variant="header" />
            <button
              type="button"
              onClick={focusLoginForm}
              className="w-btn-primary inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-full font-bold text-[10px] sm:text-sm px-2.5 sm:px-5 min-h-[34px] sm:min-h-[40px] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <LogIn className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" />
              <span>{t.loginBtn}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Centered Login Overlay */}
      <main
        dir={isRtl ? "rtl" : "ltr"}
        className="relative z-10 flex-1 flex items-center justify-center px-4 py-6 pb-safe"
      >
        <div
          ref={cardRef}
          className="w-card w-full max-w-md rounded-3xl border shadow-2xl p-6 sm:p-8 space-y-5 transition-colors"
        >
          <div className="flex flex-col items-center text-center space-y-2.5">
            <div className="w-surface w-12 h-12 rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] flex items-center justify-center">
              <Lock className="w-6 h-6 text-[#000000] dark:text-[#FFFFFF]" />
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#000000] dark:text-[#FFFFFF]">
              {t.welcomeTitle}
            </h1>

            <p className="w-surface inline-flex items-center gap-2 rounded-full border border-[#E5E5E5] dark:border-[#2A2A2A] px-4 py-1.5 text-sm sm:text-base font-semibold text-[#000000] dark:text-[#FFFFFF]">
              <span>{t.pleaseLoginMessage}</span>
            </p>
          </div>

          {/* Sign up with Google */}
          <button
            type="button"
            onClick={handleGoogleSignUp}
            disabled={submitting}
            className="w-surface w-full min-h-[48px] rounded-full border border-[#E5E5E5] dark:border-[#2A2A2A] hover:bg-[#EBEBEB] dark:hover:bg-[#262626] disabled:opacity-60 font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 px-4 cursor-pointer transition-colors"
          >
            <svg className="w-5 h-5 shrink-0 text-[#000000] dark:text-[#FFFFFF]" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="currentColor"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="currentColor"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="currentColor"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            <span>{t.signUpGoogleBtn}</span>
          </button>

          <div className="w-muted flex items-center gap-3 text-xs font-semibold">
            <div className="h-px flex-1 bg-[#E5E5E5] dark:bg-[#2A2A2A]" />
            <span>{t.authDivider}</span>
            <div className="h-px flex-1 bg-[#E5E5E5] dark:bg-[#2A2A2A]" />
          </div>

          {/* Login / Create Account Tabs */}
          <div className="w-surface grid grid-cols-2 gap-1 rounded-full border border-[#E5E5E5] dark:border-[#2A2A2A] p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode("login");
                setError(null);
              }}
              className={`rounded-full py-2 text-xs sm:text-sm font-bold min-h-[40px] cursor-pointer transition-colors ${
                authMode === "login"
                  ? "w-btn-primary"
                  : "w-surface text-[#000000] dark:text-[#FFFFFF]"
              }`}
            >
              {t.loginEmailTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("register");
                setError(null);
              }}
              className={`rounded-full py-2 text-xs sm:text-sm font-bold min-h-[40px] cursor-pointer transition-colors ${
                authMode === "register"
                  ? "w-btn-primary"
                  : "w-surface text-[#000000] dark:text-[#FFFFFF]"
              }`}
            >
              {t.signUpEmailTab}
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5" noValidate>
            <p className="w-muted text-xs font-semibold text-center">
              {t.loginWithEmailTitle}
            </p>

            {authMode === "register" && (
              <div className="space-y-1.5">
                <label
                  htmlFor="wameed-auth-name"
                  className="block text-xs font-semibold text-[#000000] dark:text-[#FFFFFF]"
                >
                  {t.loginNameLabel}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#525252] dark:text-[#A3A3A3] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="wameed-auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={t.loginNamePlaceholder}
                    autoComplete="name"
                    className="w-surface w-full min-h-[46px] rounded-2xl border border-[#E5E5E5] focus:border-[#000000] dark:border-[#2A2A2A] dark:focus:border-[#FFFFFF] ps-10 pe-4 py-2.5 text-base sm:text-sm text-[#000000] dark:text-[#FFFFFF] placeholder:text-[#525252] dark:placeholder:text-[#A3A3A3] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="wameed-auth-email"
                className="block text-xs font-semibold text-[#000000] dark:text-[#FFFFFF]"
              >
                {t.loginEmailLabel}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#525252] dark:text-[#A3A3A3] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={emailInputRef}
                  id="wameed-auth-email"
                  type="email"
                  inputMode="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={t.loginEmailPlaceholder}
                  autoComplete="email"
                  className="w-surface w-full min-h-[46px] rounded-2xl border border-[#E5E5E5] focus:border-[#000000] dark:border-[#2A2A2A] dark:focus:border-[#FFFFFF] ps-10 pe-4 py-2.5 text-base sm:text-sm text-[#000000] dark:text-[#FFFFFF] placeholder:text-[#525252] dark:placeholder:text-[#A3A3A3] focus:outline-none text-start"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="wameed-auth-password"
                className="block text-xs font-semibold text-[#000000] dark:text-[#FFFFFF]"
              >
                {t.loginPasswordLabel}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#525252] dark:text-[#A3A3A3] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="wameed-auth-password"
                  type={showPassword ? "text" : "password"}
                  dir="ltr"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={t.loginPasswordPlaceholder}
                  autoComplete={authMode === "register" ? "new-password" : "current-password"}
                  className="w-surface w-full min-h-[46px] rounded-2xl border border-[#E5E5E5] focus:border-[#000000] dark:border-[#2A2A2A] dark:focus:border-[#FFFFFF] ps-10 pe-11 py-2.5 text-base sm:text-sm text-[#000000] dark:text-[#FFFFFF] placeholder:text-[#525252] dark:placeholder:text-[#A3A3A3] focus:outline-none text-start"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t.hidePassword : t.showPassword}
                  className="absolute end-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center min-h-[38px] min-w-[38px] rounded-xl text-[#000000] dark:text-[#FFFFFF] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {infoNotice && (
              <div
                role="status"
                className="w-surface rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] px-3.5 py-2.5 text-xs font-semibold text-[#000000] dark:text-[#FFFFFF] leading-relaxed"
              >
                {infoNotice}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="w-danger-btn rounded-2xl px-3.5 py-2.5 text-xs font-semibold leading-relaxed"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-btn-primary w-full min-h-[48px] rounded-full disabled:opacity-60 font-bold text-base flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {submitting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <LogIn className="w-5 h-5 shrink-0" />
              )}
              <span>{authMode === "register" ? t.signUpSubmitBtn : t.loginSubmitBtn}</span>
            </button>
          </form>

          <div className="w-divider pt-3 border-t">
            <PWAInstallButton language={language} variant="card" />
          </div>
        </div>
      </main>
    </div>
  );
};
