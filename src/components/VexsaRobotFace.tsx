import React from "react";
import { Language } from "../types";
import { UI_TRANSLATIONS } from "../i18n";
import { Loader2, Mic, Volume2, VolumeX } from "lucide-react";
import { TalkingAvatarCanvas, VEXSA_AVATAR_SRC } from "./TalkingAvatarCanvas";

export { VEXSA_AVATAR_SRC };

interface VexsaRobotFaceProps {
  isSpeaking: boolean;
  isVoiceLoading?: boolean;
  isThinking: boolean;
  hasReply: boolean;
  speechBlocked: boolean;
  speechError?: string | null;
  language: Language;
  compact?: boolean;
  ultraCompact?: boolean;
  alwaysOn?: boolean;
  onToggleAlwaysOn?: () => void;
  onPressFace: () => void;
}

export const VexsaRobotFace: React.FC<VexsaRobotFaceProps> = ({
  isSpeaking,
  isVoiceLoading = false,
  isThinking,
  speechBlocked,
  language,
  compact = false,
  ultraCompact = false,
  alwaysOn = false,
  onToggleAlwaysOn,
  onPressFace,
}) => {
  const t = UI_TRANSLATIONS[language];
  const isRtl = language === "ar";
  const canStopVoice = isSpeaking || isVoiceLoading;

  const heightClass = ultraCompact
    ? "h-0 min-h-0 max-h-0 mb-0 opacity-0 pointer-events-none"
    : compact
      ? "h-[88px] sm:h-[124px] mb-1 opacity-100"
      : "h-[190px] sm:h-[240px] mb-1 opacity-100";

  return (
    <section
      dir={isRtl ? "rtl" : "ltr"}
      aria-label="Vexsa avatar"
      aria-hidden={ultraCompact}
      className={`block shrink-0 grow-0 w-full ${heightClass} p-0 overflow-hidden bg-[#42342c] relative transition-[height,opacity] duration-150 ease-out`}
    >
      <TalkingAvatarCanvas
        variant="banner"
        isSpeaking={isSpeaking}
        isThinking={isThinking}
        alt="Vexsa animated portrait"
      />

      <div className="absolute bottom-2 inset-x-2.5 sm:inset-x-3 flex items-center justify-between gap-1.5 pointer-events-auto">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="hidden sm:flex bg-white/90 dark:bg-black/75 text-[#111111] dark:text-[#FFFFFF] backdrop-blur-xs px-3 py-1.5 rounded-lg shadow-md shrink-0">
            <span className="text-xs font-bold tracking-wide whitespace-nowrap">
              {t.brandName}
            </span>
          </div>

          {onToggleAlwaysOn && (
            <button
              type="button"
              onClick={onToggleAlwaysOn}
              aria-pressed={alwaysOn}
              aria-label={t.keepAlwaysOnBtn}
              title={alwaysOn ? t.alwaysOnListeningBadge : t.alwaysOnOffHint}
              className={`flex items-center gap-1.5 font-extrabold text-[11px] sm:text-xs px-3 py-2 min-h-[38px] sm:min-h-[42px] rounded-full shadow-lg cursor-pointer touch-manipulation whitespace-nowrap shrink-0 active:scale-95 transition-all border ${
                alwaysOn
                  ? "bg-emerald-600 text-white border-emerald-400/70 ring-2 ring-emerald-400/40"
                  : "bg-white/95 dark:bg-[#17171D]/95 text-[#111111] dark:text-[#FFFFFF] border-black/10 dark:border-white/15 hover:bg-white"
              }`}
            >
              <Mic
                className={`w-3.5 h-3.5 shrink-0 ${
                  alwaysOn ? "text-white animate-pulse" : "text-purple-600 dark:text-purple-400"
                }`}
              />
              <span>{alwaysOn ? t.alwaysOnListeningBadge : t.keepAlwaysOnBtn}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onPressFace}
          aria-label={canStopVoice ? t.stopVoiceBtnLabel : speechBlocked ? t.tapToPlayLabel : t.listenBtnLabel}
          title={canStopVoice ? t.stopVoiceBtnLabel : speechBlocked ? t.tapToPlayLabel : t.listenBtnLabel}
          className="flex items-center gap-1.5 bg-white dark:bg-[#17171D] text-[#111111] dark:text-[#FFFFFF] border border-black/10 dark:border-white/15 font-extrabold text-[11px] sm:text-xs px-3 sm:px-4 py-2 min-h-[38px] sm:min-h-[42px] rounded-full shadow-lg cursor-pointer touch-manipulation whitespace-nowrap shrink-0 active:scale-95 transition-transform"
        >
          {isVoiceLoading ? (
            <>
              <Loader2 className="w-4 h-4 text-purple-600 dark:text-purple-400 animate-spin shrink-0" />
              <span>{t.stopVoiceBtnLabel}</span>
            </>
          ) : isSpeaking ? (
            <>
              <VolumeX className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
              <span>{t.stopVoiceBtnLabel}</span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{speechBlocked ? t.tapToPlayLabel : t.listenBtnLabel}</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
};
