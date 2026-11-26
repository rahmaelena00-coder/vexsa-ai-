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
        ? `${t.themeAuto} (${isDark ? t.themeDark : t.themeLight})`
        : preference === "dark"
          ? t.themeDark
          : t.themeLight;

    return (
      <button
        type="button"
        onClick={onToggle}
        aria-label={label}
        title={label}
        className="w-btn-secondary inline-flex items-center justify-center gap-1 min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] px-2 rounded-full cursor-pointer shrink-0 transition-colors"
      >
        {preference === "auto" ? (
          <Monitor className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
        ) : isDark ? (
          <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
        ) : (
          <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
        )}
      </button>
    );
  }
);
