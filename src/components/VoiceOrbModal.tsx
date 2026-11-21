import React from "react";
import { PhoneOff, X } from "lucide-react";
import { UiStrings } from "../i18n";
import { VoiceOrbMood } from "../lib/voiceCall";

interface VoiceOrbModalProps {
  open: boolean;
  mood: VoiceOrbMood;
  transcript: string;
  lastReply?: string;
  isRtl: boolean;
  t: UiStrings;
  onTalkClick: () => void;
  onEndCall: () => void;
}

export const VoiceOrbModal: React.FC<VoiceOrbModalProps> = ({
  open,
  mood,
  transcript,
  lastReply,
  isRtl,
  t,
  onTalkClick,
  onEndCall,
}) => {
  if (!open) return null;

  const statusLabel =
    mood === "listening"
      ? t.callListening
      : mood === "thinking"
        ? t.callThinking
        : mood === "speaking"
          ? t.callSpeaking
          : t.callIdle;

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      role="dialog"
      aria-modal="true"
      aria-label={t.startCall}
      className="fixed inset-0 z-[10020] flex flex-col items-center justify-between bg-[#09090B]/95 backdrop-blur-md px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] text-[#FFFFFF]"
    >
      {/* Top Bar */}
      <div className="w-full max-w-md flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-full bg-[#1A1A1A] border border-[#2A2A2A] flex items-center justify-center text-base select-none">
            🔮
          </span>
          <span className="font-display text-lg font-extrabold tracking-tight text-[#FFFFFF]">
            {t.brandName}
          </span>
        </div>

        <button
          type="button"
          onClick={onEndCall}
          aria-label={t.endCall}
          className="w-10 h-10 rounded-full bg-[#1A1A1A] border border-[#2A2A2A] flex items-center justify-center text-[#FFFFFF] hover:bg-[#262626] cursor-pointer transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Center Orb Stage */}
      <div className="flex flex-col items-center justify-center text-center max-w-md w-full space-y-6 my-auto">
        <div id="niko-orb" className={mood} aria-hidden="true" />

        <div className="space-y-3 min-h-[84px] flex flex-col items-center justify-start px-2">
          <p className="text-base sm:text-lg font-bold text-[#FFFFFF]">
            {statusLabel}
          </p>

          {transcript.trim() ? (
            <p
              dir="auto"
              className="text-sm sm:text-base text-[#2EFF9A] font-medium leading-relaxed max-w-sm line-clamp-3"
            >
              “{transcript}”
            </p>
          ) : mood === "speaking" && lastReply?.trim() ? (
            <p
              dir="auto"
              className="text-sm text-[#D4D4D8] leading-relaxed max-w-sm line-clamp-3"
            >
              {lastReply}
            </p>
          ) : null}
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="w-full max-w-md flex items-center justify-center gap-4">
        <button
          id="talk-btn"
          type="button"
          onClick={onTalkClick}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FFFFFF] text-[#000000] hover:bg-[#E5E5E5] active:scale-95 font-bold text-sm sm:text-base px-6 min-h-[52px] cursor-pointer shadow-lg transition-all whitespace-nowrap"
        >
          {t.talkBtnLabel}
        </button>

        <button
          type="button"
          onClick={onEndCall}
          aria-label={t.endCall}
          title={t.endCall}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#EF4444] text-[#FFFFFF] hover:brightness-110 active:scale-95 font-bold text-sm sm:text-base px-5 min-h-[52px] cursor-pointer shadow-lg transition-all whitespace-nowrap"
        >
          <PhoneOff className="w-5 h-5 shrink-0" />
          <span>{t.endCall}</span>
        </button>
      </div>
    </div>
  );
};
