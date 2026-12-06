import type { ThemeMode } from "../types";

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  section: 48,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const TOUCH_TARGET = 48;

export interface ThemePalette {
  mode: ThemeMode;
  bg: string;
  bgElevated: string;
  surface: string;
  surfaceSubtle: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  tabBarBg: string;
  scrim: string;
}

export const DARK_PALETTE: ThemePalette = {
  mode: "dark",
  bg: "#0A0A0B",
  bgElevated: "#111114",
  surface: "#16161A",
  surfaceSubtle: "#1C1C21",
  border: "rgba(255,255,255,0.08)",
  borderStrong: "rgba(255,255,255,0.16)",
  textPrimary: "#F7F7F8",
  textSecondary: "#B4B4BC",
  textMuted: "#7C7C86",
  accent: "#00C8D7",
  accentSoft: "rgba(0,200,215,0.12)",
  accentText: "#051316",
  success: "#22C55E",
  successSoft: "rgba(34,197,94,0.12)",
  warning: "#F59E0B",
  warningSoft: "rgba(245,158,11,0.12)",
  danger: "#EF4444",
  dangerSoft: "rgba(239,68,68,0.12)",
  tabBarBg: "#0E0E10",
  scrim: "rgba(0,0,0,0.72)",
};

export const LIGHT_PALETTE: ThemePalette = {
  mode: "light",
  bg: "#FAFAFB",
  bgElevated: "#FFFFFF",
  surface: "#FFFFFF",
  surfaceSubtle: "#F2F3F5",
  border: "rgba(10,10,11,0.08)",
  borderStrong: "rgba(10,10,11,0.16)",
  textPrimary: "#111113",
  textSecondary: "#4B4B55",
  textMuted: "#767682",
  accent: "#0891B2",
  accentSoft: "rgba(8,145,178,0.10)",
  accentText: "#FFFFFF",
  success: "#16A34A",
  successSoft: "rgba(22,163,74,0.10)",
  warning: "#D97706",
  warningSoft: "rgba(217,119,6,0.10)",
  danger: "#DC2626",
  dangerSoft: "rgba(220,38,38,0.10)",
  tabBarBg: "#FFFFFF",
  scrim: "rgba(10,10,11,0.48)",
};

export const TYPOGRAPHY = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: "700" as const, letterSpacing: -0.6 },
  h1: { fontSize: 22, lineHeight: 28, fontWeight: "700" as const, letterSpacing: -0.4 },
  h2: { fontSize: 18, lineHeight: 24, fontWeight: "600" as const, letterSpacing: -0.2 },
  h3: { fontSize: 15, lineHeight: 21, fontWeight: "600" as const },
  body: { fontSize: 15, lineHeight: 22, fontWeight: "400" as const },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: "600" as const },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: "400" as const },
  captionStrong: { fontSize: 13, lineHeight: 18, fontWeight: "600" as const },
  micro: { fontSize: 11, lineHeight: 15, fontWeight: "600" as const, letterSpacing: 0.4 },
} as const;
