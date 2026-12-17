import React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { Theme, ThemePreference } from "../hooks/useTheme";
import { Language } from "../types";
import { UI_TRANSLATIONS } from "../i18n";

interface ThemeToggleButtonProps {
  theme: Theme;
  preference?: ThemePreference;
  onToggle: () => void;
  language?: Language;
}

export const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = React.memo(
  ({ theme, preference = "auto", onToggle, language = "en" }) => {
    const isDark = theme === "dark";
    const t = UI_TRANSLATIONS[language];
    const label =
      preference === "auto"
        ? `${t.themeAuto}: ${isDark ? t.switchToLight : t.switchToDark}`
        : isDark
          ? t.switchToLight
          : t.switchToDark;

    return (
      <button
        type="button"
        onClick={onToggle}
        aria-label={label}
        title={label}
        className="w-btn-secondary inline-flex items-center justify-center w-8 h-8 min-[375px]:w-9 min-[375px]:h-9 sm:w-10 sm:h-10 rounded-full cursor-pointer shrink-0 transition-colors touch-manipulation"
      >
        {isDark ? (
          <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
        ) : (
          <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
        )}
      </button>
    );
  }
);
