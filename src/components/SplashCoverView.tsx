import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe, LogIn } from "lucide-react";
import { Language } from "../types";
import { UI_TRANSLATIONS } from "../i18n";
import { PWAInstallButton } from "./PWAInstallButton";
import { AdsterraNativeBanner } from "./AdsterraNativeBanner";

export const VEXSA_COVER_IMAGE_URL =
  "/assets/aistudio/Meta_AI_916844397_2178807099666085_3191645054972267352_n_20261118_160320_48117c90.webp";

const LANGUAGE_OPTIONS: { code: Language; label: string; nativeName: string }[] = [
  { code: "ar", label: "عربي", nativeName: "العربية" },
  { code: "en", label: "EN", nativeName: "English" },
  { code: "fr", label: "FR", nativeName: "Français" },
];

interface SplashCoverViewProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onContinue: () => void;
  onOpenDisclaimer?: () => void;
}

export const SplashCoverView: React.FC<SplashCoverViewProps> = ({
  language,
  onChangeLanguage,
  onContinue,
  onOpenDisclaimer,
}) => {
  const t = UI_TRANSLATIONS[language];
  const isRtl = language === "ar";
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef<HTMLDivElement | null>(null);

  const currentLangOpt =
    LANGUAGE_OPTIONS.find((opt) => opt.code === language) ?? LANGUAGE_OPTIONS[0];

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

  return (
    <div
      data-vexsa-splash-cover="true"
      dir={isRtl ? "rtl" : "ltr"}
      className="fixed inset-0 z-50 min-h-[100dvh] w-full bg-[#000000] text-[#FFFFFF] flex flex-col justify-between pt-safe pb-safe overflow-y-auto"
    >
      {/* Top Bar: Language + Install */}
      <header dir="ltr" className="w-full shrink-0 px-3 sm:px-6 pt-3 sm:pt-4">
        <div className="mx-auto max-w-5xl flex items-center justify-between gap-2">
          <div ref={langRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setLangOpen((prev) => !prev)}
              aria-label={t.languageSelectorAria}
              aria-expanded={langOpen}
              aria-haspopup="listbox"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1A1A1A] text-[#FFFFFF] border border-[#2A2A2A] hover:bg-[#262626] px-3 py-1.5 text-xs font-bold min-h-[38px] cursor-pointer whitespace-nowrap transition-colors"
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>{currentLangOpt.label}</span>
              <ChevronDown className="w-3 h-3 shrink-0" />
            </button>

            {langOpen && (
              <div
                role="listbox"
                aria-label={t.languageSelectorAria}
                className="absolute left-0 top-full mt-2 z-50 min-w-[144px] rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] p-1.5 space-y-1 shadow-2xl"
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
                      }}
                      className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-bold min-h-[38px] cursor-pointer whitespace-nowrap transition-colors ${
                        isActive
                          ? "bg-[#FFFFFF] text-[#000000]"
                          : "bg-[#1A1A1A] text-[#FFFFFF] hover:bg-[#262626]"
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

          <PWAInstallButton language={language} variant="header" />
        </div>
      </header>

      {/* Center Hero: Black circle with purple orb & Vexsa AI below it */}
      <main className="flex-1 flex flex-col items-center justify-center px-2 sm:px-6 py-3">
        <div
          onClick={onContinue}
          className="w-full max-w-4xl flex items-center justify-center bg-[#000000] cursor-pointer select-none"
        >
          <img
            src={VEXSA_COVER_IMAGE_URL}
            alt="Vexsa AI"
            className="w-full max-h-[58dvh] aspect-[3/2] object-contain"
          />
        </div>
      </main>

      <AdsterraNativeBanner />

      {/* Bottom Actions: Login & Install App */}
      <footer className="w-full max-w-sm mx-auto px-5 pb-6 sm:pb-8 flex flex-col gap-2.5 shrink-0">
        <button
          type="button"
          data-vexsa-splash-login="true"
          onClick={onContinue}
          className="w-full min-h-[48px] rounded-full bg-[#FFFFFF] text-[#000000] hover:bg-[#E5E5E5] font-bold text-base flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <LogIn className="w-5 h-5 shrink-0" />
          <span>{t.loginBtn}</span>
        </button>

        <PWAInstallButton language={language} variant="splash" />

        {onOpenDisclaimer && (
          <button
            type="button"
            onClick={onOpenDisclaimer}
            className="mt-1 text-center text-xs font-medium text-[#A3A3A3] hover:text-[#FFFFFF] underline underline-offset-4 cursor-pointer py-1"
          >
            {t.disclaimer}
          </button>
        )}
      </footer>
    </div>
  );
};
