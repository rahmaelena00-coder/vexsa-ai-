import React from "react";
import { Language } from "../types";
import { UI_TRANSLATIONS } from "../i18n";
import { Loader2, Square, Volume2 } from "lucide-react";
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
  onPressFace,
}) => {
  const t = UI_TRANSLATIONS[language];
  const isRtl = language === "ar";
  const canStopVoice = isSpeaking || isVoiceLoading;

  if (ultraCompact) {
    return null;
  }

  return (
    <section
      dir={isRtl ? "rtl" : "ltr"}
      aria-label="Vexsa avatar"
      className={`w-full shrink-0 grow-0 w-surface flex flex-col items-center justify-center ${
        compact ? "py-2 gap-1.5" : "py-4 sm:py-5 gap-3"
      }`}
    >
      <button
        type="button"
        onClick={onPressFace}
        aria-label={canStopVoice ? t.stopVoiceBtnLabel : speechBlocked ? t.tapToPlayLabel : t.listenBtnLabel}
        title={canStopVoice ? t.stopVoiceBtnLabel : speechBlocked ? t.tapToPlayLabel : t.listenBtnLabel}
        className={`relative rounded-full overflow-hidden bg-[#42342c] ring-1 ring-black/10 dark:ring-white/15 shadow-sm cursor-pointer shrink-0 transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 ${
          compact
            ? "w-16 h-16 sm:w-20 sm:h-20"
            : "w-32 h-32 sm:w-40 sm:h-40"
        }`}
      >
        <TalkingAvatarCanvas
          variant="call"
          isSpeaking={isSpeaking}
          isThinking={isThinking}
          alt="Vexsa"
        />
      </button>

      {!compact && (canStopVoice || speechBlocked) && (
        <button
          type="button"
          onClick={onPressFace}
          aria-label={canStopVoice ? t.stopVoiceBtnLabel : t.tapToPlayLabel}
          className="w-btn-secondary inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer touch-manipulation whitespace-nowrap"
        >
          {isVoiceLoading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>{t.stopVoiceBtnLabel}</span>
            </>
          ) : isSpeaking ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current text-red-500 shrink-0" />
              <span>{t.stopVoiceBtnLabel}</span>
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5 shrink-0" />
              <span>{t.tapToPlayLabel}</span>
            </>
          )}
        </button>
      )}
    </section>
  );
};
