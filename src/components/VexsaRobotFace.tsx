import React from "react";
import { Language } from "../types";
import { Volume2, VolumeX } from "lucide-react";

export const VEXSA_AVATAR_SRC = "/assets/aistudio/elena_cafe_avatar.jpg";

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
  language,
  onPressFace,
}) => {
  return (
    <section
      aria-label="Vexsa avatar"
      className="block shrink-0 grow-0 w-full h-[240px] sm:h-[260px] min-h-[240px] max-h-[260px] mb-3 p-0 overflow-hidden bg-[#111111] relative"
    >
      <div className="w-full h-full relative overflow-hidden bg-neutral-900">
        <img
          src={VEXSA_AVATAR_SRC}
          alt="Vexsa"
          loading="eager"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-[50%_35%] select-none pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20 pointer-events-none" />

        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-auto">
          <div className="flex items-center gap-2 bg-black/70 px-3 py-1.5 rounded-full border border-white/15">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
            <span className="text-xs font-bold text-white tracking-wide">Vexsa AI</span>
          </div>

          <button
            type="button"
            onClick={onPressFace}
            aria-label={isSpeaking ? "Stop voice" : "Play voice"}
            className="flex items-center gap-1.5 bg-white text-black font-extrabold text-xs px-3.5 py-2 rounded-full shadow-lg cursor-pointer touch-manipulation"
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
      </div>
    </section>
  );
};
