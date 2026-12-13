import React from "react";
import { Language } from "../types";
import { Volume2, VolumeX } from "lucide-react";
import { TalkingAvatarCanvas, VEXSA_AVATAR_SRC } from "./TalkingAvatarCanvas";

export { VEXSA_AVATAR_SRC };

interface VexsaRobotFaceProps {
  isSpeaking: boolean;
  isThinking: boolean;
  hasReply: boolean;
  speechBlocked: boolean;
  speechError?: string | null;
  language: Language;
  onPressFace: () => void;
}

export const VexsaRobotFace: React.FC<VexsaRobotFaceProps> = ({
  isSpeaking,
  isThinking,
  language,
  onPressFace,
}) => {
  return (
    <section
      aria-label="Vexsa avatar"
      className="block shrink-0 grow-0 w-full h-[240px] sm:h-[260px] min-h-[240px] max-h-[260px] mb-3 p-0 overflow-hidden bg-[#42342c] relative"
    >
      <TalkingAvatarCanvas
        variant="banner"
        isSpeaking={isSpeaking}
        isThinking={isThinking}
        alt="Vexsa animated portrait"
      />

      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-auto">
        <div className="bg-white/90 text-[#111111] px-3 py-1.5 rounded-lg shadow-md">
          <span className="text-xs font-bold tracking-wide whitespace-nowrap">
            Vexsa AI
          </span>
        </div>

        <button
          type="button"
          onClick={onPressFace}
          aria-label={isSpeaking ? "Stop voice" : "Play voice"}
          className="flex items-center gap-1.5 bg-white text-black font-extrabold text-xs px-4 py-2 min-h-[40px] sm:min-h-[44px] rounded-full shadow-lg cursor-pointer touch-manipulation whitespace-nowrap shrink-0 active:scale-95 transition-transform"
        >
          {isSpeaking ? (
            <>
              <VolumeX className="w-4 h-4 text-red-600 shrink-0" />
              <span>{language === "ar" ? "إيقاف" : "Stop"}</span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{language === "ar" ? "استمع للصوت" : "Listen"}</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
};
