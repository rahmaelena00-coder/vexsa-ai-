import React, { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { MessageAudio } from "../types";
import { formatTimerSeconds } from "../lib/recordingsStore";

interface VoiceMessagePlayerProps {
  audio: MessageAudio;
  playLabel: string;
  pauseLabel: string;
}

const WAVEFORM_BARS = [
  "h-2.5",
  "h-4",
  "h-3",
  "h-6",
  "h-4",
  "h-7",
  "h-3.5",
  "h-5",
  "h-2.5",
  "h-6",
  "h-3.5",
  "h-5",
  "h-3",
  "h-5.5",
  "h-3.5",
  "h-4.5",
  "h-3",
  "h-5.5",
  "h-4",
  "h-2.5",
];

export const VoiceMessagePlayer: React.FC<VoiceMessagePlayerProps> = ({
  audio,
  playLabel,
  pauseLabel,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(Math.max(1, audio.durationSec || 1));

  useEffect(() => {
    setDuration(Math.max(1, audio.durationSec || 1));
    setCurrentTime(0);
    setIsPlaying(false);
  }, [audio.dataUrl, audio.durationSec]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
    } else {
      void el.play().catch(() => {
        setIsPlaying(false);
      });
    }
  };

  const progressRatio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;
  const activeBarCount = Math.round(progressRatio * WAVEFORM_BARS.length);
  const displaySeconds = isPlaying || currentTime > 0 ? currentTime : duration;

  return (
    <div
      dir="ltr"
      className="flex items-center gap-3 min-w-[210px] sm:min-w-[240px] py-0.5 px-1"
    >
      <audio
        ref={audioRef}
        src={audio.dataUrl}
        playsInline
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) {
            setDuration(d);
          }
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime);
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        className="hidden"
      />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={isPlaying ? pauseLabel : playLabel}
        title={isPlaying ? pauseLabel : playLabel}
        className="w-10 h-10 rounded-full bg-[#FFFFFF] text-[#000000] dark:bg-[#000000] dark:text-[#FFFFFF] flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform shadow-sm"
      >
        {isPlaying ? (
          <Pause className="w-4 h-4 fill-current" />
        ) : (
          <Play className="w-4 h-4 fill-current ms-0.5" />
        )}
      </button>

      <div className="flex-1 min-w-0 space-y-1">
        <div
          className="flex items-center gap-[3px] h-7"
          aria-hidden="true"
        >
          {WAVEFORM_BARS.map((heightClass, idx) => {
            const isPlayed = idx < activeBarCount;
            return (
              <span
                key={idx}
                className={`w-[3px] flex-1 rounded-full transition-colors ${heightClass} ${
                  isPlayed
                    ? "bg-[#FFFFFF] dark:bg-[#000000]"
                    : "bg-[#FFFFFF]/40 dark:bg-[#000000]/35"
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums opacity-85">
          <span>{formatTimerSeconds(displaySeconds)}</span>
        </div>
      </div>
    </div>
  );
};
