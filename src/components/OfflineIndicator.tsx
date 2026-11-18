import React from "react";
import { WifiOff } from "lucide-react";
import { Language } from "../types";
import { UI_TRANSLATIONS } from "../i18n";
import { useOnlineStatus } from "../hooks/useOnlineStatus";

interface OfflineIndicatorProps {
  language: Language;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ language }) => {
  const isOnline = useOnlineStatus();
  const t = UI_TRANSLATIONS[language];

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="w-card mx-auto max-w-3xl w-full mb-2 flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-[#000000] dark:text-[#FFFFFF]" />
      <span>{t.offlineBanner}</span>
    </div>
  );
};
