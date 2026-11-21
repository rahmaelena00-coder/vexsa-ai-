import React, { useCallback, useEffect, useState } from "react";
import { Check, RefreshCw, Square, Volume2, X } from "lucide-react";
import { UiStrings } from "../i18n";
import {
  FemaleVoiceOption,
  getBestArabicVoice,
  getFemaleVoiceOptions,
  loadSavedVoiceUri,
  saveSelectedVoiceUri,
  stopSpeaking,
  subscribeVoicesChanged,
  testFemaleVoice,
  unlockSpeechSynthesis,
} from "../lib/voiceCall";

interface VoiceSettingsModalProps {
  open: boolean;
  isRtl: boolean;
  t: UiStrings;
  onClose: () => void;
  onVoiceChanged?: (voiceId: string | null) => void;
}

export const VoiceSettingsModal: React.FC<VoiceSettingsModalProps> = ({
  open,
  isRtl,
  t,
  onClose,
  onVoiceChanged,
}) => {
  const [voices, setVoices] = useState<FemaleVoiceOption[]>(() => getFemaleVoiceOptions());
  const [selectedId, setSelectedId] = useState<string | null>(() => loadSavedVoiceUri());
  const [testingId, setTestingId] = useState<string | null>(null);
  const [autoVoice, setAutoVoice] = useState<SpeechSynthesisVoice | null>(() =>
    getBestArabicVoice()
  );

  const reloadVoices = useCallback(() => {
    setVoices(getFemaleVoiceOptions());
    setAutoVoice(getBestArabicVoice());
  }, []);

  useEffect(() => {
    if (!open) return;
    reloadVoices();
    setSelectedId(loadSavedVoiceUri());
    const unsub = subscribeVoicesChanged(reloadVoices);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      unsub();
      window.removeEventListener("keydown", onKeyDown);
      stopSpeaking();
      setTestingId(null);
    };
  }, [open, onClose, reloadVoices]);

  if (!open) return null;

  const handleSelectVoice = (voiceId: string | null) => {
    unlockSpeechSynthesis();
    saveSelectedVoiceUri(voiceId);
    setSelectedId(voiceId);
    window.dispatchEvent(new Event("vexsa-voice-changed"));
    onVoiceChanged?.(voiceId);
  };

  const handleTestVoice = (voiceId: string, voice: SpeechSynthesisVoice) => {
    if (testingId === voiceId) {
      stopSpeaking();
      setTestingId(null);
      return;
    }
    setTestingId(voiceId);
    testFemaleVoice(voice, () => {
      setTestingId((prev) => (prev === voiceId ? null : prev));
    });
  };

  const handleRefresh = () => {
    unlockSpeechSynthesis();
    reloadVoices();
  };

  const activeVoiceOption = voices.find((v) => v.id === selectedId) || null;
  const activeSummary = activeVoiceOption
    ? activeVoiceOption.name
    : autoVoice
      ? `${t.autoVoiceOption} · ${autoVoice.name}`
      : t.autoVoiceOption;

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      role="dialog"
      aria-modal="true"
      aria-label={t.voiceSettings}
      onClick={onClose}
      className="fixed inset-0 z-[10030] flex items-center justify-center bg-[#000000]/75 dark:bg-[#000000]/85 p-3 sm:p-4 pt-safe pb-safe touch-manipulation"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-card w-full max-w-lg max-h-[86dvh] rounded-3xl border flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="w-header flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full w-surface border border-[#E5E5E5] dark:border-[#2A2A2A] flex items-center justify-center shrink-0">
              <Volume2 className="w-4 h-4 text-[#000000] dark:text-[#FFFFFF]" />
            </span>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#000000] dark:text-[#FFFFFF] truncate">
              {t.voiceSettings}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleRefresh}
              aria-label={t.refreshVoicesBtn}
              title={t.refreshVoicesBtn}
              className="w-btn-secondary inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold min-h-[38px] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t.refreshVoicesBtn}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeVoiceSettings}
              className="w-btn-secondary flex items-center justify-center min-h-[38px] min-w-[38px] rounded-full cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Description & Current Active Voice */}
        <div className="px-4 sm:px-5 pt-3 pb-2.5 border-b w-divider space-y-2 shrink-0">
          <p className="w-muted text-xs sm:text-sm leading-relaxed">
            {t.voiceSettingsDesc}
          </p>
          <div className="w-surface rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] px-3 py-2 flex items-center justify-between gap-2 text-xs">
            <span className="w-muted font-bold shrink-0">{t.activeVoiceLabel}</span>
            <span className="font-bold text-[#000000] dark:text-[#FFFFFF] truncate">
              {activeSummary}
            </span>
          </div>
        </div>

        {/* Female Voices List */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3 space-y-2.5">
          {/* Auto Option */}
          <div
            className={`rounded-2xl border p-3 flex items-center justify-between gap-2.5 transition-colors ${
              selectedId === null
                ? "bg-[#000000] text-[#FFFFFF] border-[#000000] dark:bg-[#FFFFFF] dark:text-[#000000] dark:border-[#FFFFFF]"
                : "w-surface border-[#E5E5E5] dark:border-[#2A2A2A]"
            }`}
          >
            <button
              type="button"
              onClick={() => handleSelectVoice(null)}
              className="flex-1 min-w-0 flex items-center gap-2.5 text-start cursor-pointer min-h-[40px]"
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                  selectedId === null
                    ? "border-[#FFFFFF] bg-[#FFFFFF] text-[#000000] dark:border-[#000000] dark:bg-[#000000] dark:text-[#FFFFFF]"
                    : "border-[#A1A1AA]"
                }`}
              >
                {selectedId === null && <Check className="w-3.5 h-3.5" />}
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold truncate">
                  {t.autoVoiceOption}
                </div>
                {autoVoice && (
                  <div
                    className={`text-[11px] truncate ${
                      selectedId === null
                        ? "text-[#D4D4D8] dark:text-[#52525B]"
                        : "w-muted"
                    }`}
                  >
                    {autoVoice.name} ({autoVoice.lang})
                  </div>
                )}
              </div>
            </button>

            {autoVoice && (
              <button
                type="button"
                onClick={() => handleTestVoice("__auto__", autoVoice)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold min-h-[38px] shrink-0 cursor-pointer transition-colors ${
                  selectedId === null
                    ? "bg-[#FFFFFF] text-[#000000] dark:bg-[#000000] dark:text-[#FFFFFF]"
                    : "w-btn-secondary"
                }`}
              >
                {testingId === "__auto__" ? (
                  <>
                    <Square className="w-3 h-3 fill-current shrink-0" />
                    <span>{t.stopTestVoiceBtn}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.testVoiceBtn}</span>
                  </>
                )}
              </button>
            )}
          </div>

          {voices.length === 0 ? (
            <div className="w-surface rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] px-4 py-6 text-center text-xs sm:text-sm w-muted leading-relaxed">
              {t.noFemaleVoicesFound}
            </div>
          ) : (
            voices.map((opt) => {
              const isSelected = selectedId === opt.id;
              const isTesting = testingId === opt.id;
              return (
                <div
                  key={opt.id}
                  className={`rounded-2xl border p-3 flex items-center justify-between gap-2.5 transition-colors ${
                    isSelected
                      ? "bg-[#000000] text-[#FFFFFF] border-[#000000] dark:bg-[#FFFFFF] dark:text-[#000000] dark:border-[#FFFFFF]"
                      : "w-surface border-[#E5E5E5] dark:border-[#2A2A2A]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectVoice(opt.id)}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-start cursor-pointer min-h-[40px]"
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                        isSelected
                          ? "border-[#FFFFFF] bg-[#FFFFFF] text-[#000000] dark:border-[#000000] dark:bg-[#000000] dark:text-[#FFFFFF]"
                          : "border-[#A1A1AA]"
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </span>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-xs sm:text-sm font-bold truncate">
                        {opt.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={
                            isSelected
                              ? "text-[#D4D4D8] dark:text-[#52525B]"
                              : "w-muted"
                          }
                        >
                          {opt.lang}
                        </span>
                        {opt.isNatural && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                              isSelected
                                ? "bg-[#FFFFFF]/20 text-[#FFFFFF] dark:bg-[#000000]/15 dark:text-[#000000]"
                                : "bg-[#10B981]/15 text-[#047857] dark:text-[#34D399]"
                            }`}
                          >
                            {t.naturalVoiceBadge}
                          </span>
                        )}
                        {isSelected && (
                          <span className="rounded-md px-1.5 py-0.5 text-[10px] font-bold bg-[#FFFFFF]/20 text-[#FFFFFF] dark:bg-[#000000]/15 dark:text-[#000000]">
                            {t.selectedVoiceBadge}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTestVoice(opt.id, opt.voice)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold min-h-[38px] shrink-0 cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-[#FFFFFF] text-[#000000] dark:bg-[#000000] dark:text-[#FFFFFF]"
                        : "w-btn-secondary"
                    }`}
                  >
                    {isTesting ? (
                      <>
                        <Square className="w-3 h-3 fill-current shrink-0" />
                        <span>{t.stopTestVoiceBtn}</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.testVoiceBtn}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
