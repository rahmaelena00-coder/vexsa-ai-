import React from "react";
import { Moon, Sun } from "lucide-react";
import { Theme } from "../hooks/useTheme";
import { Language } from "../types";
import { UI_TRANSLATIONS } from "../i18n";

interface ThemeToggleButtonProps {
  theme: Theme;
  onToggle: () => void;
  language?: Language;
}

export const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = React.memo(
  ({ theme, onToggle, language = "en" }) => {
    const isDark = theme === "dark";
    const t = UI_TRANSLATIONS[language];
    const label = isDark ? t.switchToLight : t.switchToDark;
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-label={label}
        title={label}
        className="w-btn-secondary inline-flex items-center justify-center min-h-[34px] min-w-[34px] rounded-lg cursor-pointer shrink-0"
      >
        {isDark ? (
          <Sun className="w-4 h-4 shrink-0" />
        ) : (
          <Moon className="w-4 h-4 shrink-0" />
        )}
      </button>
    );
  }
);
