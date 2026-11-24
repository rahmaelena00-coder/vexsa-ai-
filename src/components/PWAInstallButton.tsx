import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, ShieldCheck, X } from "lucide-react";
import { Language } from "../types";
import { UI_TRANSLATIONS } from "../i18n";
import { usePWAInstall } from "../hooks/usePWAInstall";

const VEXSA_PREVIEW_IMAGE_URL =
  "/assets/aistudio/Meta_AI_916844397_2178807099666085_3191645054972267352_n_20261118_160320_48117c90.webp";

interface PWAInstallButtonProps {
  language: Language;
  variant?: "header" | "card" | "splash" | "sidebar" | "compact" | "primary";
  onAction?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  language,
  variant = "header",
  onAction,
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isSamsungBrowser,
    isXiaomiBrowser,
    isInAppBrowser,
    install,
  } = usePWAInstall();
  const [modalOpen, setModalOpen] = useState(false);
  const t = UI_TRANSLATIONS[language];
  const isRtl = language === "ar";

  useEffect(() => {
    if (isInstalled) {
      setModalOpen(false);
      onAction?.();
    }
  }, [isInstalled, onAction]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  if (isInstalled) {
    return null;
  }

  const triggerDirectInstall = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === "accepted") {
        setModalOpen(false);
        onAction?.();
        return;
      }
      if (outcome === "dismissed") {
        return;
      }
    }
    setModalOpen(true);
  };

  const deviceInstruction = isInAppBrowser
    ? t.installStepInApp
    : isIOS
      ? t.installStepIos
      : isSamsungBrowser
        ? t.installStepSamsung
        : isXiaomiBrowser
          ? t.installStepXiaomi
          : t.installStepBrowser;

  const buttonClasses =
    variant === "header"
      ? "w-btn-primary inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-full font-bold text-[11px] sm:text-xs px-2.5 sm:px-3.5 min-h-[34px] sm:min-h-[38px] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
      : variant === "splash"
        ? "w-full min-h-[46px] rounded-full bg-[#1A1A1A] text-[#FFFFFF] border border-[#2A2A2A] hover:bg-[#262626] font-bold text-sm sm:text-base flex items-center justify-center gap-2 px-5 cursor-pointer transition-colors"
        : variant === "card"
          ? "w-btn-primary w-full min-h-[48px] rounded-full font-bold text-sm sm:text-base flex items-center justify-center gap-2 px-5 cursor-pointer transition-colors"
          : variant === "sidebar"
            ? "w-btn-primary w-full flex items-center justify-center gap-2 rounded-full font-bold text-sm px-4 py-3 min-h-[46px] cursor-pointer transition-colors"
            : variant === "compact"
              ? "w-btn-primary inline-flex items-center justify-center gap-1.5 rounded-full font-bold text-xs sm:text-sm px-3.5 py-2 min-h-[38px] whitespace-nowrap cursor-pointer shrink-0 transition-colors"
              : "w-btn-primary inline-flex items-center justify-center gap-2 rounded-full font-bold text-base px-6 py-3.5 min-h-[48px] cursor-pointer transition-colors";

  const modalContent =
    modalOpen && typeof document !== "undefined"
      ? createPortal(
          <div
            dir={isRtl ? "rtl" : "ltr"}
            role="dialog"
            aria-modal="true"
            aria-label={t.installPromptTitle}
            className="fixed inset-0 z-[10050] flex items-center justify-center p-4"
          >
            <div
              onClick={() => setModalOpen(false)}
              style={{ backgroundColor: "var(--w-overlay)" }}
              className="absolute inset-0 opacity-80 cursor-pointer"
            />
            <div className="w-card relative z-10 w-full max-w-sm rounded-3xl border shadow-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-surface w-10 h-10 rounded-full border border-[#2A2A2A] flex items-center justify-center shrink-0">
                    <span aria-hidden="true" className="text-lg leading-none select-none">
                      🔮
                    </span>
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display text-base sm:text-lg font-extrabold text-[#FFFFFF]">
                      {t.installPromptTitle}
                    </h2>
                    <p className="w-muted text-xs font-medium mt-0.5">
                      {t.brandName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label={t.closeInstallModal}
                  className="w-btn-secondary flex items-center justify-center min-h-[36px] min-w-[36px] rounded-full cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* PWA Install Preview Image */}
              <div className="w-full max-w-[240px] mx-auto aspect-[3/2] rounded-2xl bg-[#000000] border border-[#2A2A2A] overflow-hidden flex items-center justify-center">
                <img
                  src={VEXSA_PREVIEW_IMAGE_URL}
                  alt={t.installPreviewAlt}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#4ADE80]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{t.installSafeBadge}</span>
              </div>

              <p className="text-xs sm:text-sm font-medium leading-relaxed text-[#FFFFFF] text-center">
                {t.installPromptSubtitle}
              </p>

              <div className="w-surface rounded-2xl border border-[#2A2A2A] p-3.5 text-xs sm:text-sm font-semibold leading-relaxed text-[#FFFFFF]">
                {deviceInstruction}
              </div>

              <div className="flex items-center gap-2 pt-1">
                {isInstallable && (
                  <button
                    type="button"
                    onClick={async () => {
                      const outcome = await install();
                      if (outcome === "accepted") {
                        setModalOpen(false);
                        onAction?.();
                        return;
                      }
                      setModalOpen(false);
                    }}
                    className="w-btn-primary flex-1 min-h-[44px] rounded-full font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>{t.installActionBtn}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className={`${
                    isInstallable ? "w-btn-secondary px-4" : "w-btn-primary flex-1"
                  } min-h-[44px] rounded-full font-bold text-sm cursor-pointer transition-colors`}
                >
                  {t.closeInstallModal}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        data-vexsa-install-btn="true"
        onClick={() => void triggerDirectInstall()}
        aria-label={t.downloadApp}
        className={buttonClasses}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{t.downloadApp}</span>
      </button>
      {modalContent}
    </>
  );
};
