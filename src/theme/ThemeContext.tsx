import React, { createContext, useContext, useMemo, useState, useEffect } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DARK_PALETTE, LIGHT_PALETTE, ThemePalette } from "./tokens";
import { ThemeMode } from "../types";

const THEME_STORAGE_KEY = "skriva_mobile_theme_v1";

interface ThemeContextValue {
  mode: ThemeMode;
  colors: ThemePalette;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: "dark",
  colors: DARK_PALETTE,
  toggleTheme: () => {},
  setThemeMode: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>(systemScheme === "light" ? "light" : "dark");

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved === "dark" || saved === "light") setMode(saved);
      })
      .catch(() => {});
  }, []);

  const setThemeMode = (next: ThemeMode) => {
    setMode(next);
    AsyncStorage.setItem(THEME_STORAGE_KEY, next).catch(() => {});
  };

  const toggleTheme = () => setThemeMode(mode === "dark" ? "light" : "dark");

  const value = useMemo(
    () => ({
      mode,
      colors: mode === "dark" ? DARK_PALETTE : LIGHT_PALETTE,
      toggleTheme,
      setThemeMode,
    }),
    [mode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
