import React from "react";
import { LogIn } from "lucide-react";
import { Language } from "../types";
import { UI_TRANSLATIONS } from "../i18n";
import { PWAInstallButton } from "./PWAInstallButton";

export const VEXSA_COVER_IMAGE_URL = "/vexsa-icon.png";

interface SplashCoverViewProps {
  language: Language;
  onContinue: () => void;
  onOpenDisclaimer?: () => void;
}

export const SplashCoverView: React.FC<SplashCoverViewProps> = ({
  language,
  onContinue,
  onOpenDisclaimer,
}) => {
  const t = UI_TRANSLATIONS[language];
  const isRtl = language === "ar";

  return (
    <div
      data-vexsa-splash-cover="true"
      dir={isRtl ? "rtl" : "ltr"}
      className="fixed inset-0 z-50 min-h-[100dvh] w-full bg-[#000000] text-[#FFFFFF] flex flex-col justify-between pt-safe pb-safe overflow-y-auto"
    >
      {/* Top Bar: Blog, About & Install */}
      <header dir="ltr" className="w-full shrink-0 px-3 sm:px-6 pt-3 sm:pt-4">
        <div className="mx-auto max-w-5xl flex items-center justify-between gap-2">
          <nav aria-label="Primary links" className="flex items-center gap-2">
            <a
              href="/blog"
              className="inline-flex items-center justify-center rounded-full border border-white/20 bg-white/10 hover:bg-white/20 px-3.5 min-h-[36px] text-xs sm:text-sm font-semibold text-[#FFFFFF] transition-colors whitespace-nowrap"
            >
              {t.blog}
            </a>
            <a
              href="/about"
              className="inline-flex items-center justify-center rounded-full border border-white/15 hover:bg-white/15 px-3 min-h-[36px] text-xs sm:text-sm font-semibold text-[#D4D4D8] hover:text-[#FFFFFF] transition-colors whitespace-nowrap"
            >
              {t.aboutUs}
            </a>
          </nav>

          <PWAInstallButton language={language} variant="header" />
        </div>
      </header>

      {/* Center Hero: Glowing purple globe icon & Vexsa AI below it */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-4 gap-5">
        <div
          onClick={onContinue}
          className="flex flex-col items-center justify-center gap-4 cursor-pointer select-none"
        >
          <div className="relative w-48 h-48 sm:w-60 sm:h-60 rounded-[2.25rem] overflow-hidden bg-[#000000] shadow-[0_0_64px_rgba(168,85,247,0.42)] ring-1 ring-purple-500/25">
            <img
              src={VEXSA_COVER_IMAGE_URL}
              alt="Vexsa AI"
              decoding="async"
              fetchPriority="high"
              className="w-full h-full object-cover"
            />
          </div>
          <h1
            dir="ltr"
            className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#FFFFFF]"
          >
            Vexsa AI
          </h1>
        </div>
      </main>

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

        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-medium text-[#A3A3A3]">
          <a
            href="/blog"
            className="hover:text-[#FFFFFF] underline underline-offset-4 py-1"
          >
            {t.blog}
          </a>
          <a
            href="/about"
            className="hover:text-[#FFFFFF] underline underline-offset-4 py-1"
          >
            {t.aboutUs}
          </a>
          {onOpenDisclaimer && (
            <button
              type="button"
              onClick={onOpenDisclaimer}
              className="hover:text-[#FFFFFF] underline underline-offset-4 cursor-pointer py-1"
            >
              {t.disclaimer}
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};
