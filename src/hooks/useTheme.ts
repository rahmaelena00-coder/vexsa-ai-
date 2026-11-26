import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark";
export type ThemePreference = "auto" | "light" | "dark";

export const THEME_STORAGE_KEY = "vexsa_theme_preference_v1";
const LEGACY_THEME_STORAGE_KEY = "vexsa_theme_v2";

export function getSystemTheme(): Theme {
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return "dark";
}

export function loadStoredThemePreference(): ThemePreference {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "auto" || saved === "light" || saved === "dark") {
      return saved;
    }
    localStorage.removeItem(LEGACY_THEME_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return "auto";
}

export function applyThemeToDocument(theme: Theme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.classList.toggle("light", theme === "light");
  root.style.colorScheme = theme;

  const themeMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]'
  );
  if (themeMeta) {
    themeMeta.setAttribute("content", theme === "dark" ? "#000000" : "#FFFFFF");
  }
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(() =>
    loadStoredThemePreference()
  );
  const [systemTheme, setSystemTheme] = useState<Theme>(() => getSystemTheme());

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const updateFromSystem = (matches: boolean) => {
      setSystemTheme(matches ? "dark" : "light");
    };
    updateFromSystem(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      updateFromSystem(event.matches);
    };

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }
    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  const theme: Theme = preference === "auto" ? systemTheme : preference;

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      // Ignore storage errors
    }
  }, [preference]);

  const setThemePreference = useCallback((next: ThemePreference) => {
    setPreference(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setPreference((prev) => {
      const currentSys = getSystemTheme();
      const opposite: Theme = currentSys === "dark" ? "light" : "dark";
      if (prev === "auto") return opposite;
      if (prev === opposite) return currentSys;
      return "auto";
    });
  }, []);

  return {
    theme,
    preference,
    systemTheme,
    setThemePreference,
    toggleTheme,
  };
}
