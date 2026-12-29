import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  DAISYUI_THEMES,
  DEFAULT_THEME_ID,
  THEME_MAP,
  getThemeMeta,
} from "../constants/themes";

const ThemeContext = createContext();

function resolveInitialTheme() {
  try {
    let saved = localStorage.getItem("theme");
    // "light" used to be written automatically as the default, so it never meant
    // a deliberate choice. Move it (and its dark twin) to the signature pair once.
    if (!localStorage.getItem("theme-campus-migrated")) {
      localStorage.setItem("theme-campus-migrated", "1");
      if (saved === "light") saved = "campus";
      if (saved === "dark") saved = "campus-night";
    }
    if (saved && THEME_MAP[saved]) return saved;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_THEME_ID;
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(resolveInitialTheme);

  const currentTheme = useMemo(() => getThemeMeta(theme), [theme]);
  const isDark = currentTheme.scheme === "dark";
  const colorScheme = isDark ? "dark" : "light";

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", theme);
    root.setAttribute("data-theme-mode", colorScheme);
    root.style.colorScheme = colorScheme;
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // ignore storage errors
    }
  }, [theme, colorScheme]);

  const setTheme = useCallback((nextTheme) => {
    if (THEME_MAP[nextTheme]) {
      setThemeState(nextTheme);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (getThemeMeta(prev).scheme === "dark" ? "campus" : "campus-night"));
  }, []);

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      toggleTheme,
      isDark,
      colorScheme,
      themes: DAISYUI_THEMES,
      currentTheme,
    }),
    [theme, setTheme, toggleTheme, isDark, colorScheme, currentTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
