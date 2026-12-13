import React, { useEffect, useRef, useState } from "react";
import { Globe, Heart, Mic, MicOff, Volume2, VolumeX } from "lucide-react";
import { UiStrings } from "../i18n";
import { formatTimerSeconds } from "../lib/recordingsStore";
import {
  loadSpeechLanguagePreference,
  saveSpeechLanguagePreference,
  subscribeRobotMouthLevel,
  VOICE_LANG_CHANGED_EVENT,
  VoiceOrbMood,
  WORLD_SPEECH_LANGUAGES,
} from "../lib/voiceCall";

const VEXSA_CALL_AVATAR_SRC = "/assets/aistudio/elena_cafe_avatar.jpg";

interface VoiceOrbModalProps {
  open: boolean;
  mood: VoiceOrbMood;
  callSeconds: number;
  isMuted: boolean;
  isSpeakerMuted: boolean;
  isSpeechSupported?: boolean;
  transcript: string;
  lastReply?: string;
  isRtl: boolean;
  t: UiStrings;
  onToggleMute: () => void;
  onToggleSpeaker: () => void;
  onTalkClick: () => void;
  onEndCall: () => void;
  onLanguagePreferenceChange?: (langCode: string) => void;
}

export const VoiceOrbModal: React.FC<VoiceOrbModalProps> = ({
  open,
  mood,
  callSeconds,
  isMuted,
  isSpeakerMuted,
  isSpeechSupported = true,
  transcript,
  lastReply,
  isRtl,
  t,
  onToggleMute,
  onToggleSpeaker,
  onTalkClick,
  onEndCall,
  onLanguagePreferenceChange,
}) => {
  const [speechLang, setSpeechLang] = useState<string>(() =>
    loadSpeechLanguagePreference()
  );
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mouthLevelRef = useRef(0);
  const moodRef = useRef<VoiceOrbMood>(mood);
  const isMutedRef = useRef(isMuted);
  const isSpeakerMutedRef = useRef(isSpeakerMuted);

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    isSpeakerMutedRef.current = isSpeakerMuted;
  }, [isSpeakerMuted]);

  useEffect(() => {
    const syncSpeechLang = () => {
      setSpeechLang(loadSpeechLanguagePreference());
    };
    window.addEventListener(VOICE_LANG_CHANGED_EVENT, syncSpeechLang);
    return () => {
      window.removeEventListener(VOICE_LANG_CHANGED_EVENT, syncSpeechLang);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const unsubscribe = subscribeRobotMouthLevel((level) => {
      mouthLevelRef.current = level;
    });

    const canvas = waveCanvasRef.current;
    if (!canvas) {
      return unsubscribe;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return unsubscribe;
    }

    let rafId: number | null = null;
    const barCount = 13;
    const smoothedBars = new Float32Array(barCount);

    const renderWave = (now: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssWidth = 240;
      const cssHeight = 52;
      if (canvas.width !== cssWidth * dpr || canvas.height !== cssHeight * dpr) {
        canvas.width = cssWidth * dpr;
        canvas.height = cssHeight * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssWidth, cssHeight);

      const activeMood = moodRef.current;
      const muted = isMutedRef.current;
      const speakerMuted = isSpeakerMutedRef.current;
      const tSec = now * 0.001;
      const speechLevel = speakerMuted ? 0 : mouthLevelRef.current;

      const grad = ctx.createLinearGradient(0, 0, cssWidth, 0);
      if (activeMood === "speaking" && !speakerMuted) {
        grad.addColorStop(0, "#2EFF9A");
        grad.addColorStop(0.5, "#F472B6");
        grad.addColorStop(1, "#2EFF9A");
      } else if (activeMood === "listening" && !muted) {
        grad.addColorStop(0, "#10B981");
        grad.addColorStop(0.5, "#2EFF9A");
        grad.addColorStop(1, "#F472B6");
      } else if (activeMood === "thinking") {
        grad.addColorStop(0, "#A855F7");
        grad.addColorStop(0.5, "#F472B6");
        grad.addColorStop(1, "#A855F7");
      } else {
        grad.addColorStop(0, "rgba(255,255,255,0.28)");
        grad.addColorStop(0.5, "rgba(244,114,182,0.45)");
        grad.addColorStop(1, "rgba(255,255,255,0.28)");
      }
      ctx.fillStyle = grad;

      const barWidth = 6;
      const gap = (cssWidth - barCount * barWidth) / (barCount - 1);
      const centerIndex = (barCount - 1) / 2;

      for (let i = 0; i < barCount; i++) {
        const distFromCenter = Math.abs(i - centerIndex) / centerIndex;
        const envelopeWeight = 1 - distFromCenter * 0.58;

        let targetRatio = 0.14;
        if (activeMood === "speaking" && !speakerMuted) {
          const liveAmp = Math.max(0.22, Math.min(1, speechLevel * 1.45));
          const waveRipple =
            0.55 +
            0.45 * Math.sin(tSec * 8.5 + i * 0.72) * Math.cos(tSec * 3.1 - i * 0.35);
          targetRatio = 0.18 + liveAmp * waveRipple * envelopeWeight * 0.78;
        } else if (activeMood === "listening" && !muted) {
          const gentle = 0.5 + 0.5 * Math.sin(tSec * 3.4 - Math.abs(i - centerIndex) * 0.65);
          targetRatio = 0.16 + gentle * envelopeWeight * 0.34;
        } else if (activeMood === "thinking") {
          const pulse = 0.5 + 0.5 * Math.sin(tSec * 4.5 - i * 0.55);
          targetRatio = 0.15 + pulse * envelopeWeight * 0.28;
        } else {
          const calm = 0.5 + 0.5 * Math.sin(tSec * 1.6 + i * 0.45);
          targetRatio = 0.11 + calm * 0.05;
        }

        smoothedBars[i] += (targetRatio - smoothedBars[i]) * 0.22;
        const barH = Math.max(5, Math.min(cssHeight - 4, smoothedBars[i] * cssHeight));
        const x = i * (barWidth + gap);
        const y = (cssHeight - barH) / 2;
        const radius = barWidth / 2;

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, radius);
        ctx.fill();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(renderWave);
    };

    rafId = window.requestAnimationFrame(renderWave);

    return () => {
      unsubscribe();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [open]);

  if (!open) return null;

  const statusLabel = isMuted
    ? t.callMuted
    : !isSpeechSupported
      ? t.callUnsupported
      : mood === "listening"
        ? t.callListening
        : mood === "thinking"
          ? t.callThinking
          : mood === "speaking"
            ? isSpeakerMuted
              ? t.speakerOff
              : t.callSpeaking
            : t.callIdle;

  const avatarRingClass =
    mood === "speaking" && !isSpeakerMuted
      ? "ring-4 ring-[#F472B6]/85 shadow-[0_0_52px_rgba(244,114,182,0.58),0_0_28px_rgba(16,185,129,0.35)] scale-[1.03]"
      : mood === "listening" && !isMuted
        ? "ring-4 ring-[#2EFF9A]/80 shadow-[0_0_44px_rgba(46,255,154,0.42)]"
        : mood === "thinking"
          ? "ring-4 ring-[#A855F7]/80 shadow-[0_0_40px_rgba(168,85,247,0.42)]"
          : "ring-2 ring-white/25 shadow-[0_0_24px_rgba(255,255,255,0.08)]";

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      role="dialog"
      aria-modal="true"
      aria-label={t.startCall}
      className="fixed inset-0 z-[10020] flex flex-col items-center justify-between overflow-hidden bg-[#09090B] px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.75rem,env(safe-area-inset-bottom))] text-[#FFFFFF]"
    >
      {/* Subtle ambient glow behind Vexsa portrait */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(244,114,182,0.18),rgba(16,185,129,0.10)_42%,transparent_72%)]"
      />

      {/* Top Bar: Vexsa Identity + Live 00:00 Call Timer + Language Selector */}
      <div className="relative z-10 w-full max-w-md flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center justify-center w-2.5 h-2.5 rounded-full bg-[#2EFF9A] shadow-[0_0_10px_#2EFF9A] animate-pulse shrink-0" />
          <div className="min-w-0">
            <p className="font-display text-base sm:text-lg font-extrabold tracking-tight text-[#FFFFFF] truncate">
              {t.brandName}
            </p>
            <p
              data-testid="call-timer"
              className="text-sm font-mono font-bold tabular-nums text-[#2EFF9A]"
            >
              {formatTimerSeconds(callSeconds)}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#18181B] border border-[#27272A] px-3 py-1.5 text-xs text-[#FFFFFF] shrink-0">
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

      {/* Center Stage: Big Vexsa Avatar + Animated Speaking Wave + Subtitles */}
      <div className="relative z-10 flex flex-col items-center justify-center text-center max-w-md w-full space-y-5 my-auto">
        <button
          type="button"
          onClick={onTalkClick}
          aria-label={t.talkBtnLabel}
          className="group relative bg-transparent border-0 p-1 cursor-pointer focus:outline-none touch-manipulation"
        >
          <div
            className={`w-44 h-44 sm:w-52 sm:h-52 rounded-full overflow-hidden bg-[#18181B] transition-all duration-300 ${avatarRingClass}`}
          >
            <img
              src={VEXSA_CALL_AVATAR_SRC}
              alt={t.brandName}
              className="w-full h-full object-cover object-[50%_24%] select-none block"
            />
          </div>
        </button>

        {/* Animated Speaking Wave */}
        <div className="w-full flex items-center justify-center">
          <canvas
            ref={waveCanvasRef}
            width={240}
            height={52}
            aria-hidden="true"
            className="w-60 h-[52px] block"
          />
        </div>

        <div className="space-y-2 min-h-[80px] flex flex-col items-center justify-start px-3">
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
          ) : lastReply?.trim() ? (
            <p
              dir="auto"
              className="text-sm text-[#D4D4D8] leading-relaxed max-w-sm line-clamp-3"
            >
              {lastReply}
            </p>
          ) : null}
        </div>
      </div>

      {/* Bottom 3 Call Controls: Mute 🎤, Speaker 🔊, End Call ❤️ */}
      <div className="relative z-10 w-full max-w-sm flex items-start justify-center gap-6 sm:gap-8">
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? t.unmute : t.mute}
            title={isMuted ? t.unmute : t.mute}
            className={`w-16 h-16 rounded-full flex items-center justify-center cursor-pointer transition-all active:scale-95 shadow-lg touch-manipulation ${
              isMuted
                ? "bg-[#FFFFFF] text-[#09090B]"
                : "bg-[#27272A] border border-[#3F3F46] text-[#FFFFFF] hover:bg-[#3F3F46]"
            }`}
          >
            {isMuted ? (
              <MicOff className="w-6 h-6 shrink-0" />
            ) : (
              <Mic className="w-6 h-6 shrink-0" />
            )}
          </button>
          <span className="text-xs font-medium text-[#D4D4D8]">
            {isMuted ? t.unmute : t.mute}
          </span>
        </div>

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={onToggleSpeaker}
            aria-label={isSpeakerMuted ? t.speakerOff : t.speakerOn}
            title={isSpeakerMuted ? t.speakerOff : t.speakerOn}
            className={`w-16 h-16 rounded-full flex items-center justify-center cursor-pointer transition-all active:scale-95 shadow-lg touch-manipulation ${
              isSpeakerMuted
                ? "bg-[#FFFFFF] text-[#09090B]"
                : "bg-[#27272A] border border-[#3F3F46] text-[#2EFF9A] hover:bg-[#3F3F46]"
            }`}
          >
            {isSpeakerMuted ? (
              <VolumeX className="w-6 h-6 shrink-0" />
            ) : (
              <Volume2 className="w-6 h-6 shrink-0" />
            )}
          </button>
          <span className="text-xs font-medium text-[#D4D4D8]">
            {isSpeakerMuted ? t.speakerOff : t.speakerOn}
          </span>
        </div>

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={onEndCall}
            aria-label={t.endCall}
            title={t.endCall}
            className="w-16 h-16 rounded-full bg-gradient-to-br from-[#EF4444] to-[#E11D48] text-[#FFFFFF] hover:brightness-110 active:scale-95 flex items-center justify-center cursor-pointer shadow-[0_0_24px_rgba(239,68,68,0.45)] transition-all touch-manipulation"
          >
            <Heart className="w-6 h-6 fill-current shrink-0" />
          </button>
          <span className="text-xs font-medium text-[#FDA4AF]">
            {t.endCall}
          </span>
        </div>
      </div>
    </div>
  );
};
