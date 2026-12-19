import React from "react";
import { LogIn } from "lucide-react";
import { Language } from "../types";
import { UI_TRANSLATIONS } from "../i18n";
import { PWAInstallButton } from "./PWAInstallButton";

export const VEXSA_COVER_IMAGE_URL =
  "/assets/aistudio/Meta_AI_916844397_2178807099666085_3191645054972267352_n_20261118_160320_48117c90.webp";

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
      {/* Top Bar: Install */}
      <header dir="ltr" className="w-full shrink-0 px-3 sm:px-6 pt-3 sm:pt-4">
        <div className="mx-auto max-w-5xl flex items-center justify-end gap-2">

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
            decoding="async"
            fetchPriority="high"
            className="w-full max-h-[58dvh] aspect-[3/2] object-contain"
          />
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
