import React, { useEffect, useState } from "react";
import { Globe, Mic, MicOff, PhoneOff } from "lucide-react";
import { UiStrings } from "../i18n";
import { formatTimerSeconds } from "../lib/recordingsStore";
import {
  loadSpeechLanguagePreference,
  saveSpeechLanguagePreference,
  VOICE_LANG_CHANGED_EVENT,
  VoiceOrbMood,
  WORLD_SPEECH_LANGUAGES,
} from "../lib/voiceCall";

interface VoiceOrbModalProps {
  open: boolean;
  mood: VoiceOrbMood;
  callSeconds: number;
  isMuted: boolean;
  isRecording: boolean;
  recordingSeconds: number;
  transcript: string;
  lastReply?: string;
  isRtl: boolean;
  t: UiStrings;
  onToggleMute: () => void;
  onToggleRecording: () => void;
  onTalkClick: () => void;
  onEndCall: () => void;
  onLanguagePreferenceChange?: (langCode: string) => void;
}

export const VoiceOrbModal: React.FC<VoiceOrbModalProps> = ({
  open,
  mood,
  callSeconds,
  isMuted,
  isRecording,
  recordingSeconds,
  transcript,
  lastReply,
  isRtl,
  t,
  onToggleMute,
  onToggleRecording,
  onTalkClick,
  onEndCall,
  onLanguagePreferenceChange,
}) => {
  const [speechLang, setSpeechLang] = useState<string>(() =>
    loadSpeechLanguagePreference()
  );

  useEffect(() => {
    const syncSpeechLang = () => {
      setSpeechLang(loadSpeechLanguagePreference());
    };
    window.addEventListener(VOICE_LANG_CHANGED_EVENT, syncSpeechLang);
    return () => {
      window.removeEventListener(VOICE_LANG_CHANGED_EVENT, syncSpeechLang);
    };
  }, []);

  if (!open) return null;

  const statusLabel = isMuted
    ? t.callMuted
    : mood === "listening"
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
      className="fixed inset-0 z-[10020] flex flex-col items-center justify-between bg-[#09090B]/95 backdrop-blur-md px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.75rem,env(safe-area-inset-bottom))] text-[#FFFFFF]"
    >
      {/* Top Bar: Brand + Live Call Timer + Recordings List Button */}
      <div className="w-full max-w-md flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-full bg-[#1A1A1A] border border-[#2A2A2A] flex items-center justify-center text-base shrink-0 select-none">
            🔮
          </span>
          <div className="min-w-0">
            <p className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[#FFFFFF] truncate">
              {t.brandName}
            </p>
            <p className="text-xs font-mono tabular-nums text-[#A1A1AA]">
              {formatTimerSeconds(callSeconds)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isRecording && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EF4444]/20 border border-[#EF4444]/60 px-2.5 py-1 text-[11px] font-bold font-mono tabular-nums text-[#FCA5A5]">
              <span className="h-2 w-2 rounded-full bg-[#EF4444] animate-pulse" />
              <span>{formatTimerSeconds(recordingSeconds)}</span>
            </span>
          )}
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#1F1F26] border border-[#3F3F46] px-2.5 py-1 text-xs text-[#FFFFFF]">
            <Globe className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
            <select
              aria-label={t.voiceLanguageLabel}
              value={speechLang}
              onChange={(e) => {
                const next = e.target.value;
                saveSpeechLanguagePreference(next);
                setSpeechLang(next);
                onLanguagePreferenceChange?.(next);
              }}
              className="bg-transparent text-xs font-semibold text-[#FFFFFF] max-w-[130px] cursor-pointer focus:outline-none"
            >
              {WORLD_SPEECH_LANGUAGES.map((item) => (
                <option key={item.code} value={item.code} className="bg-[#18181B] text-[#FFFFFF]">
                  {item.code === "auto" ? t.autoDetectLangLabel : item.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Center Vexsa Orb Stage */}
      <div className="flex flex-col items-center justify-center text-center max-w-md w-full space-y-5 my-auto">
        <button
          type="button"
          onClick={onTalkClick}
          aria-label={t.talkBtnLabel}
          className="bg-transparent border-0 p-0 cursor-pointer focus:outline-none touch-manipulation"
        >
          <div id="vexsa-orb" className={isMuted ? "idle" : mood} />
        </button>

        <div className="space-y-2.5 min-h-[84px] flex flex-col items-center justify-start px-2">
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

      {/* Bottom Call Controls: Mute, Record (red circle), End Call (red) */}
      <div className="w-full max-w-md flex items-center justify-center gap-4 sm:gap-5">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? t.unmute : t.mute}
          title={isMuted ? t.unmute : t.mute}
          className={`w-14 h-14 rounded-full flex items-center justify-center cursor-pointer transition-all active:scale-95 shadow-lg touch-manipulation ${
            isMuted
              ? "bg-[#FFFFFF] text-[#000000]"
              : "bg-[#262626] border border-[#3F3F46] text-[#FFFFFF] hover:bg-[#3F3F46]"
          }`}
        >
          {isMuted ? (
            <MicOff className="w-6 h-6 shrink-0" />
          ) : (
            <Mic className="w-6 h-6 shrink-0" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleRecording}
          aria-label={isRecording ? t.stopRecording : t.startRecording}
          title={isRecording ? t.stopRecording : t.startRecording}
          className={`w-14 h-14 rounded-full flex items-center justify-center cursor-pointer transition-all active:scale-95 shadow-lg touch-manipulation ${
            isRecording
              ? "bg-[#DC2626] ring-4 ring-[#EF4444]/50 animate-pulse"
              : "bg-[#EF4444] hover:brightness-110"
          }`}
        >
          <span
            className={`block transition-all ${
              isRecording
                ? "w-4 h-4 rounded-sm bg-[#FFFFFF]"
                : "w-5 h-5 rounded-full bg-[#FFFFFF]"
            }`}
          />
        </button>

        <button
          type="button"
          onClick={onEndCall}
          aria-label={t.endCall}
          title={t.endCall}
          className="w-16 h-14 rounded-full bg-[#EF4444] text-[#FFFFFF] hover:brightness-110 active:scale-95 flex items-center justify-center cursor-pointer shadow-lg transition-all touch-manipulation"
        >
          <PhoneOff className="w-6 h-6 shrink-0" />
        </button>
      </div>
    </div>
  );
};
