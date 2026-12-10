import React, { useEffect, useMemo, useRef, useState } from "react";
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
  Phone,
  Search,
  Shield,
  User,
} from "lucide-react";
import { Language, UserProfile } from "../types";
import { LANGUAGE_OPTIONS, UI_TRANSLATIONS } from "../i18n";
import { PWAInstallButton } from "./PWAInstallButton";
import { ThemeToggleButton } from "./ThemeToggleButton";
import { Theme, ThemePreference } from "../hooks/useTheme";
import { mapSupabaseUser, supabase } from "../lib/supabase";
import {
  ALL_COUNTRIES,
  CountryDialCode,
  formatInternationalPhone,
  isValidInternationalPhone,
} from "../data/countries";

interface LoginViewProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onAuthSuccess: (user: UserProfile, token: string) => void;
  onOpenDisclaimer?: () => void;
  onOpenAdmin?: () => void;
  theme?: Theme;
  themePreference?: ThemePreference;
  onToggleTheme?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  language,
  onChangeLanguage,
  onAuthSuccess,
  onOpenDisclaimer,
  onOpenAdmin,
  theme = "dark",
  themePreference = "auto",
  onToggleTheme,
}) => {
  const t = UI_TRANSLATIONS[language];
  const isRtl = language === "ar";

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authMethod, setAuthMethod] = useState<"email" | "phone">("phone");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [selectedCountry, setSelectedCountry] = useState<CountryDialCode>(ALL_COUNTRIES[0]);
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [langOpen, setLangOpen] = useState(false);

  const langRef = useRef<HTMLDivElement | null>(null);
  const countryDropdownRef = useRef<HTMLDivElement | null>(null);
  const countrySearchInputRef = useRef<HTMLInputElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const currentLangOpt =
    LANGUAGE_OPTIONS.find((opt) => opt.code === language) ?? LANGUAGE_OPTIONS[0];

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return ALL_COUNTRIES;
    const qNoPlus = q.replace(/^\+/, "");
    return ALL_COUNTRIES.filter((c) => {
      const en = c.nameEn.toLowerCase();
      const ar = c.nameAr.toLowerCase();
      const iso = c.iso2.toLowerCase();
      const dial = c.dialCode.toLowerCase();
      const dialNoPlus = dial.slice(1);
      const kw = c.keywords?.toLowerCase() ?? "";
      return (
        en.includes(q) ||
        ar.includes(q) ||
        iso === q ||
        dial.includes(q) ||
        (qNoPlus.length > 0 && dialNoPlus.includes(qNoPlus)) ||
        kw.includes(q)
      );
    });
  }, [countrySearch]);

  const fullInternationalPhone = useMemo(
    () => formatInternationalPhone(selectedCountry.dialCode, phoneInput),
    [selectedCountry.dialCode, phoneInput]
  );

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

  useEffect(() => {
    if (!countryDropdownOpen) return;
    const focusTimer = window.setTimeout(() => {
      countrySearchInputRef.current?.focus();
    }, 30);
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        countryDropdownRef.current &&
        !countryDropdownRef.current.contains(e.target as Node)
      ) {
        setCountryDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCountryDropdownOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("touchstart", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("touchstart", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [countryDropdownOpen]);

  const focusLoginForm = () => {
    cardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => {
      if (authMethod === "phone") {
        phoneInputRef.current?.focus();
      } else {
        emailInputRef.current?.focus();
      }
    }, 120);
  };

  const submitServerAuth = async (
    endpoint: "/api/auth/register" | "/api/auth/login",
    payload: Record<string, string>
  ) => {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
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
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);

    const trimmedName = name.trim();

    if (authMode === "register" && !trimmedName) {
      setError(t.loginNameRequired);
      return;
    }

    if (authMethod === "phone") {
      if (!isValidInternationalPhone(fullInternationalPhone)) {
        setError(t.loginPhoneInvalid);
        return;
      }
      if (password.length < 6) {
        setError(t.loginPasswordTooShort);
        return;
      }

      setSubmitting(true);
      try {
        if (authMode === "register") {
          await submitServerAuth("/api/auth/register", {
            name: trimmedName,
            phone: fullInternationalPhone,
            countryIso: selectedCountry.iso2,
            password,
          });
        } else {
          await submitServerAuth("/api/auth/login", {
            phone: fullInternationalPhone,
            password,
          });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const trimmedEmail = email.trim().toLowerCase();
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
      if (!supabase) {
        if (authMode === "register") {
          await submitServerAuth("/api/auth/register", {
            name: trimmedName || trimmedEmail.split("@")[0],
            email: trimmedEmail,
            password,
          });
        } else {
          await submitServerAuth("/api/auth/login", {
            email: trimmedEmail,
            password,
          });
        }
        return;
      }

      if (authMode === "register") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              full_name: trimmedName || trimmedEmail.split("@")[0],
            },
          },
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (data.session && data.user) {
          onAuthSuccess(mapSupabaseUser(data.user), data.session.access_token);
          return;
        }

        const { data: loginData, error: loginError } =
          await supabase.auth.signInWithPassword({
            email: trimmedEmail,
            password,
          });

        if (loginError) {
          setError(loginError.message);
          return;
        }

        if (loginData.user && loginData.session) {
          onAuthSuccess(mapSupabaseUser(loginData.user), loginData.session.access_token);
          return;
        }

        setError("Account created, but no active session was returned by Supabase.");
        return;
      }

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      if (data.user && data.session) {
        onAuthSuccess(mapSupabaseUser(data.user), data.session.access_token);
        return;
      }

      setError("Login did not return an active Supabase session.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-surface relative min-h-[100dvh] w-full flex flex-col overflow-hidden transition-colors">
      {/* Subtle ChatGPT-style Chat Background (lightweight for fast mobile rendering) */}
      <div
        dir={isRtl ? "rtl" : "ltr"}
        aria-hidden="true"
        className="w-surface pointer-events-none select-none fixed inset-0 z-0 flex flex-col items-center justify-center px-4 opacity-15"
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
              className="font-display text-xs sm:text-xl font-extrabold tracking-tight text-[#000000] dark:text-[#FFFFFF] whitespace-nowrap"
            >
              {t.brandName}
            </span>
          </div>

          {/* Top-Right: Admin Login + Theme Toggle + Download Vexsa App + Login Button */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                aria-label="Admin Login"
                title="Admin Login"
                className="w-btn-secondary inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-full font-bold text-[10px] sm:text-xs px-2 sm:px-3 min-h-[34px] sm:min-h-[38px] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>Admin Login</span>
              </button>
            )}
            {onToggleTheme && (
              <ThemeToggleButton
                theme={theme}
                preference={themePreference}
                onToggle={onToggleTheme}
                language={language}
              />
            )}
            <PWAInstallButton language={language} variant="header" />
            <button
              type="button"
              onClick={focusLoginForm}
              aria-label={t.loginBtn}
              className="w-btn-secondary inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-full font-bold text-[10px] sm:text-sm px-2 sm:px-4 min-h-[34px] sm:min-h-[38px] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="hidden sm:inline">{t.loginBtn}</span>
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

          {/* Auth Method Toggle: Phone (All Countries) or Email */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setAuthMethod("phone");
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border py-2 text-xs font-bold min-h-[40px] cursor-pointer transition-colors ${
                authMethod === "phone"
                  ? "w-btn-primary border-transparent"
                  : "w-btn-secondary"
              }`}
            >
              <Phone className="w-3.5 h-3.5 shrink-0" />
              <span>{t.authMethodPhone}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMethod("email");
                setCountryDropdownOpen(false);
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-2xl border py-2 text-xs font-bold min-h-[40px] cursor-pointer transition-colors ${
                authMethod === "email"
                  ? "w-btn-primary border-transparent"
                  : "w-btn-secondary"
              }`}
            >
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span>{t.authMethodEmail}</span>
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5" noValidate>
            <p className="w-muted text-xs font-semibold text-center">
              {authMethod === "phone" ? t.loginWithPhoneTitle : t.loginWithEmailTitle}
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

            {authMethod === "phone" ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="wameed-auth-phone"
                  className="block text-xs font-semibold text-[#000000] dark:text-[#FFFFFF]"
                >
                  {t.loginPhoneLabel}
                </label>

                <div ref={countryDropdownRef} className="relative space-y-2">
                  <div dir="ltr" className="flex items-stretch gap-2">
                    {/* Country Code Selector Trigger */}
                    <button
                      type="button"
                      onClick={() => {
                        setCountryDropdownOpen((prev) => !prev);
                        setCountrySearch("");
                      }}
                      aria-expanded={countryDropdownOpen}
                      aria-haspopup="listbox"
                      className="w-surface shrink-0 inline-flex items-center gap-1.5 rounded-2xl border border-[#E5E5E5] hover:border-[#000000] dark:border-[#2A2A2A] dark:hover:border-[#FFFFFF] px-3 py-2.5 min-h-[46px] text-sm font-bold text-[#000000] dark:text-[#FFFFFF] cursor-pointer transition-colors max-w-[165px]"
                    >
                      <span className="text-base leading-none shrink-0" aria-hidden="true">
                        {selectedCountry.flag}
                      </span>
                      <span className="tabular-nums shrink-0">{selectedCountry.dialCode}</span>
                      <span className="hidden sm:inline truncate text-xs w-muted">
                        {language === "ar" ? selectedCountry.nameAr : selectedCountry.nameEn}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    </button>

                    {/* Phone Number Input */}
                    <div className="relative flex-1 min-w-0">
                      <Phone className="w-4 h-4 text-[#525252] dark:text-[#A3A3A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        ref={phoneInputRef}
                        id="wameed-auth-phone"
                        type="tel"
                        inputMode="tel"
                        dir="ltr"
                        value={phoneInput}
                        onChange={(e) => {
                          setPhoneInput(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder={t.loginPhonePlaceholder}
                        autoComplete="tel-national"
                        className="w-surface w-full min-h-[46px] rounded-2xl border border-[#E5E5E5] focus:border-[#000000] dark:border-[#2A2A2A] dark:focus:border-[#FFFFFF] pl-10 pr-4 py-2.5 text-base sm:text-sm text-[#000000] dark:text-[#FFFFFF] placeholder:text-[#525252] dark:placeholder:text-[#A3A3A3] focus:outline-none text-left"
                      />
                    </div>
                  </div>

                  {/* Full Searchable All-Countries Dropdown */}
                  {countryDropdownOpen && (
                    <div
                      role="listbox"
                      dir={isRtl ? "rtl" : "ltr"}
                      className="w-card absolute inset-x-0 top-[50px] z-50 rounded-2xl border shadow-2xl overflow-hidden"
                    >
                      <div className="p-2 border-b w-divider">
                        <div className="relative">
                          <Search className="w-4 h-4 text-[#525252] dark:text-[#A3A3A3] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            ref={countrySearchInputRef}
                            type="text"
                            value={countrySearch}
                            onChange={(e) => setCountrySearch(e.target.value)}
                            placeholder={t.countrySearchPlaceholder}
                            aria-label={t.countrySearchPlaceholder}
                            className="w-surface w-full min-h-[40px] rounded-xl border border-[#E5E5E5] focus:border-[#000000] dark:border-[#2A2A2A] dark:focus:border-[#FFFFFF] ps-9 pe-3 py-1.5 text-sm text-[#000000] dark:text-[#FFFFFF] placeholder:text-[#525252] dark:placeholder:text-[#A3A3A3] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="max-h-64 overflow-y-auto divide-y w-divider">
                        {filteredCountries.length === 0 ? (
                          <div className="w-muted px-4 py-6 text-center text-xs font-medium">
                            {t.countryNotFound}
                          </div>
                        ) : (
                          filteredCountries.map((country) => {
                            const isSelected = country.iso2 === selectedCountry.iso2;
                            return (
                              <button
                                key={country.iso2}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => {
                                  setSelectedCountry(country);
                                  setCountryDropdownOpen(false);
                                  setCountrySearch("");
                                  setError(null);
                                  window.setTimeout(() => {
                                    phoneInputRef.current?.focus();
                                  }, 20);
                                }}
                                className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                                  isSelected
                                    ? "bg-[#000000] text-[#FFFFFF] dark:bg-[#FFFFFF] dark:text-[#000000]"
                                    : "hover:bg-black/5 dark:hover:bg-white/10 text-[#000000] dark:text-[#FFFFFF]"
                                }`}
                              >
                                <span className="flex items-center gap-2.5 min-w-0 text-start">
                                  <span className="text-base leading-none shrink-0" aria-hidden="true">
                                    {country.flag}
                                  </span>
                                  <span className="truncate">
                                    {language === "ar"
                                      ? `${country.nameAr} (${country.nameEn})`
                                      : country.nameEn}
                                  </span>
                                </span>
                                <span
                                  dir="ltr"
                                  className="tabular-nums font-mono text-xs shrink-0 opacity-80"
                                >
                                  {country.dialCode}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}

                  {fullInternationalPhone && (
                    <p
                      dir={isRtl ? "rtl" : "ltr"}
                      className="w-muted text-[11px] font-medium flex items-center gap-1.5 px-1"
                    >
                      <span>{t.savedPhonePreview}</span>
                      <span dir="ltr" className="font-mono font-bold tabular-nums">
                        {fullInternationalPhone}
                      </span>
                    </p>
                  )}
                </div>
              </div>
            ) : (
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
            )}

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
                data-vexsa-auth-error="true"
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

      {onOpenDisclaimer && (
        <footer
          dir={isRtl ? "rtl" : "ltr"}
          className="relative z-10 w-full py-3 px-4 text-center pb-safe"
        >
          <button
            type="button"
            onClick={onOpenDisclaimer}
            className="w-muted text-xs font-medium hover:underline underline-offset-4 cursor-pointer"
          >
            {t.disclaimer}
          </button>
        </footer>
      )}
    </div>
  );
};
