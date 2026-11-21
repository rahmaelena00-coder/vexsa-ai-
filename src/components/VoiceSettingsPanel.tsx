import React, { useCallback, useEffect, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { UiStrings } from "../i18n";
import {
  FemaleVoiceOption,
  getFemaleVoiceOptions,
  getVoiceId,
  loadSavedVoiceUri,
  pickDefaultNaturalVoice,
  saveSelectedVoiceUri,
  stopSpeaking,
  subscribeVoicesChanged,
  testFemaleVoice,
  unlockSpeechSynthesis,
} from "../lib/voiceCall";

export const VOICE_CHANGED_EVENT = "vexsa-voice-changed";

interface VoiceSettingsPanelProps {
  isRtl: boolean;
  t: UiStrings;
  variant?: "surface" | "dark";
}

export const VoiceSettingsPanel: React.FC<VoiceSettingsPanelProps> = ({
  isRtl,
  t,
  variant = "surface",
}) => {
  const [femaleVoices, setFemaleVoices] = useState<FemaleVoiceOption[]>(() =>
    getFemaleVoiceOptions()
  );
  const [defaultVoiceId, setDefaultVoiceId] = useState<string>(() => {
    const def = pickDefaultNaturalVoice();
    return def ? getVoiceId(def) : "";
  });
  const [savedVoiceId, setSavedVoiceId] = useState<string>(
    () => loadSavedVoiceUri() || ""
  );
  const [isTesting, setIsTesting] = useState(false);

  const syncVoices = useCallback(() => {
    const list = getFemaleVoiceOptions();
    setFemaleVoices(list);
    const def = pickDefaultNaturalVoice();
    setDefaultVoiceId(def ? getVoiceId(def) : list[0]?.id || "");
    setSavedVoiceId(loadSavedVoiceUri() || "");
  }, []);

  useEffect(() => {
    syncVoices();
    const unsub = subscribeVoicesChanged(syncVoices);
    const onVoiceChanged = () => {
      setSavedVoiceId(loadSavedVoiceUri() || "");
    };
    window.addEventListener(VOICE_CHANGED_EVENT, onVoiceChanged);
    return () => {
      unsub();
      window.removeEventListener(VOICE_CHANGED_EVENT, onVoiceChanged);
    };
  }, [syncVoices]);

  const effectiveVoiceId =
    savedVoiceId && femaleVoices.some((v) => v.id === savedVoiceId)
      ? savedVoiceId
      : defaultVoiceId;

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextId = e.target.value;
    unlockSpeechSynthesis();
    saveSelectedVoiceUri(nextId || null);
    setSavedVoiceId(nextId);
    window.dispatchEvent(new Event(VOICE_CHANGED_EVENT));
  };

  const handleTestClick = () => {
    if (isTesting) {
      stopSpeaking();
      setIsTesting(false);
      return;
    }
    setIsTesting(true);
    testFemaleVoice(effectiveVoiceId || null, () => {
      setIsTesting(false);
    });
  };

  const isDark = variant === "dark";

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      data-voice-settings-panel="true"
      className={
        isDark
          ? "w-full rounded-2xl border border-[#27272A] bg-[#141418]/90 px-3 py-2.5 text-[#FFFFFF]"
          : "w-card w-full rounded-2xl border px-3 py-2.5 shadow-sm"
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="flex items-center gap-2 shrink-0">
          <Volume2
            className={`w-4 h-4 shrink-0 ${
              isDark ? "text-[#FF5DA2]" : "text-[#000000] dark:text-[#FFFFFF]"
            }`}
          />
          <span
            className={`text-xs font-bold whitespace-nowrap ${
              isDark ? "text-[#FFFFFF]" : "text-[#000000] dark:text-[#FFFFFF]"
            }`}
          >
            {t.voiceSettings}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-1 min-w-0">
          <select
            aria-label={t.voiceSettings}
            value={effectiveVoiceId}
            onChange={handleSelectChange}
            className={`flex-1 min-w-0 rounded-xl border px-2.5 py-2 text-xs font-semibold min-h-[38px] cursor-pointer focus:outline-none ${
              isDark
                ? "bg-[#1F1F26] border-[#3F3F46] text-[#FFFFFF]"
                : "w-surface border-[#E5E5E5] dark:border-[#2A2A2A] text-[#000000] dark:text-[#FFFFFF]"
            }`}
          >
            {femaleVoices.length === 0 ? (
              <option value="">{t.autoVoiceOption}</option>
            ) : (
              femaleVoices.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name} ({opt.lang})
                </option>
              ))
            )}
          </select>

          <button
            type="button"
            onClick={handleTestClick}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold min-h-[38px] shrink-0 whitespace-nowrap cursor-pointer transition-colors touch-manipulation ${
              isDark
                ? "bg-[#FFFFFF] text-[#000000] hover:bg-[#E4E4E7]"
                : "w-btn-primary"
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
      </div>
    </div>
  );
};
