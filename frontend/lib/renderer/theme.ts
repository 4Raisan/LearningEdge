export const THEME = {
  width: 1280,
  height: 720,
  safeMargin: 52,
  captionZoneHeight: 84,
  minFontSize: 18,
  titleFontSize: 32,
  subtitleFontSize: 19,
  labelFontSize: 21,
  detailFontSize: 18,
  badgeFontSize: 18,
  footerFontSize: 18,
  fontFamily: "Segoe UI, Inter, Arial, sans-serif",
  colors: {
    bg: "#0b1120",
    bgTopGlow: "#111b33",
    surface: "#131f38",
    surfaceActive: "#172b4d",
    surfaceBorder: "#263759",
    accent: "#38bdf8",
    accentSoft: "#0c4a6e",
    emerald: "#34d399",
    amber: "#fbbf24",
    textPrimary: "#f8fafc",
    textSecondary: "#cbd5e1",
    textMuted: "#94a3b8",
    captionBg: "rgba(9, 14, 28, 0.90)",
    captionBorder: "#334155",
  },
} as const;

export const FONT_STACKS = {
  grotesk: '"Segoe UI", system-ui, -apple-system, Arial, sans-serif',
  humanist: '"Candara", "Corbel", "Segoe UI", system-ui, sans-serif',
  serif: '"Cambria", "Constantia", Georgia, "Times New Roman", serif',
  display: '"Bahnschrift", "DIN Alternate", "Arial Narrow", "Segoe UI", sans-serif',
  mono: '"Cascadia Mono", Consolas, "Courier New", monospace',
  poster: '"Franklin Gothic Medium", "Arial Narrow", Impact, "Segoe UI", sans-serif',
} as const;

export type VideoThemeId =
  | "paper"
  | "midnight"
  | "chalk"
  | "blueprint"
  | "warm-print"
  | "brutalist"
  | "forest";

export type VideoBackdropKind = "aurora" | "paper" | "blueprint" | "chalk" | "flat";

export interface VideoTheme {
  id: VideoThemeId;
  label: string;
  mode: "light" | "dark";
  bg: {
    kind: VideoBackdropKind;
    start: string;
    end: string;
    grid?: string;
    gridStep?: number;
    grain?: number;
    rules?: string;
    vignette?: number;
    blobs: boolean;
    particles: boolean;
    blobPrimary?: string;
    blobSecondary?: string;
    blobWarm?: string;
    particle?: string;
  };
  fonts: {
    display: string;
    body: string;
    mono: string;
    displayWeight: number;
    bodyWeight: number;
    kickerWeight: number;
  };
  surface: {
    fill: string;
    fillActive: string;
    border: string;
    borderActive: string;
    radius: number;
    strokeWidth: number;
    activeStrokeWidth: number;
    hardShadow?: boolean;
  };
  glow: number;
  colors: {
    accentPrimary: string;
    accentSecondary: string;
    accentWarm: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    badgeText: string;
    captionBg: string;
    captionBorder: string;
    captionInk: string;
  };
}

export const VIDEO_THEMES: Record<VideoThemeId, VideoTheme> = {
  paper: {
    id: "paper",
    label: "Paper (Light)",
    mode: "light",
    bg: {
      kind: "paper",
      start: "#f5f0e6",
      end: "#f5f0e6",
      grain: 0.045,
      rules: "rgba(27, 26, 23, 0.045)",
      vignette: 0.09,
      blobs: false,
      particles: false,
    },
    fonts: {
      display: FONT_STACKS.serif,
      body: FONT_STACKS.humanist,
      mono: FONT_STACKS.mono,
      displayWeight: 700,
      bodyWeight: 600,
      kickerWeight: 700,
    },
    surface: {
      fill: "rgba(255, 253, 248, 0.96)",
      fillActive: "#fffdf8",
      border: "#d6ccb8",
      borderActive: "#b23a2e",
      radius: 6,
      strokeWidth: 1.5,
      activeStrokeWidth: 2.2,
    },
    glow: 0,
    colors: {
      accentPrimary: "#b23a2e",
      accentSecondary: "#24558f",
      accentWarm: "#a87614",
      textPrimary: "#1b1a17",
      textSecondary: "#454037",
      textMuted: "#5d574c",
      badgeText: "#fffdf8",
      captionBg: "rgba(27, 26, 23, 0.93)",
      captionBorder: "rgba(27, 26, 23, 0.25)",
      captionInk: "#f5f0e6",
    },
  },
  midnight: {
    id: "midnight",
    label: "Midnight",
    mode: "dark",
    bg: {
      kind: "aurora",
      start: "#090d1a",
      end: "#0f172a",
      grid: "rgba(148, 163, 184, 0.06)",
      gridStep: 72,
      blobs: true,
      particles: true,
      blobPrimary: "rgba(56, 189, 248, 0.14)",
      blobSecondary: "rgba(129, 140, 248, 0.13)",
      blobWarm: "rgba(251, 191, 36, 0.08)",
      particle: "rgba(125, 211, 252, 0.34)",
    },
    fonts: {
      display: FONT_STACKS.grotesk,
      body: FONT_STACKS.grotesk,
      mono: FONT_STACKS.mono,
      displayWeight: 800,
      bodyWeight: 600,
      kickerWeight: 700,
    },
    surface: {
      fill: "rgba(15, 23, 42, 0.84)",
      fillActive: "rgba(23, 37, 68, 0.94)",
      border: "rgba(148, 163, 184, 0.24)",
      borderActive: "#38bdf8",
      radius: 14,
      strokeWidth: 1.3,
      activeStrokeWidth: 2.4,
    },
    glow: 1,
    colors: {
      accentPrimary: "#38bdf8",
      accentSecondary: "#818cf8",
      accentWarm: "#fbbf24",
      textPrimary: "#f8fafc",
      textSecondary: "#cbd5e1",
      textMuted: "#94a3b8",
      badgeText: "#082f49",
      captionBg: "rgba(9, 13, 26, 0.88)",
      captionBorder: "rgba(56, 189, 248, 0.32)",
      captionInk: "#f8fafc",
    },
  },
  chalk: {
    id: "chalk",
    label: "Chalkboard",
    mode: "dark",
    bg: {
      kind: "chalk",
      start: "#20382e",
      end: "#1a3027",
      grain: 0.045,
      vignette: 0.24,
      blobs: false,
      particles: false,
    },
    fonts: {
      display: FONT_STACKS.humanist,
      body: FONT_STACKS.humanist,
      mono: FONT_STACKS.mono,
      displayWeight: 700,
      bodyWeight: 600,
      kickerWeight: 700,
    },
    surface: {
      fill: "rgba(24, 44, 36, 0.92)",
      fillActive: "rgba(33, 59, 49, 0.96)",
      border: "#4a6b5c",
      borderActive: "#f2d27a",
      radius: 18,
      strokeWidth: 1.8,
      activeStrokeWidth: 2.6,
    },
    glow: 0,
    colors: {
      accentPrimary: "#f2d27a",
      accentSecondary: "#8fd3e8",
      accentWarm: "#f0a6b8",
      textPrimary: "#f3efe4",
      textSecondary: "#d3dfd5",
      textMuted: "#b9c7bb",
      badgeText: "#182c24",
      captionBg: "rgba(18, 34, 28, 0.93)",
      captionBorder: "rgba(243, 239, 228, 0.28)",
      captionInk: "#f3efe4",
    },
  },
  blueprint: {
    id: "blueprint",
    label: "Blueprint",
    mode: "dark",
    bg: {
      kind: "blueprint",
      start: "#0e2a47",
      end: "#0b223a",
      grid: "rgba(190, 225, 255, 0.14)",
      gridStep: 60,
      vignette: 0.28,
      blobs: false,
      particles: false,
    },
    fonts: {
      display: FONT_STACKS.display,
      body: FONT_STACKS.mono,
      mono: FONT_STACKS.mono,
      displayWeight: 700,
      bodyWeight: 600,
      kickerWeight: 700,
    },
    surface: {
      fill: "rgba(8, 32, 56, 0.90)",
      fillActive: "rgba(12, 46, 78, 0.96)",
      border: "#3f7fb0",
      borderActive: "#7fd4ff",
      radius: 4,
      strokeWidth: 1.5,
      activeStrokeWidth: 2.3,
    },
    glow: 0.25,
    colors: {
      accentPrimary: "#7fd4ff",
      accentSecondary: "#ffd166",
      accentWarm: "#6ee7c8",
      textPrimary: "#eaf6ff",
      textSecondary: "#c4e0f5",
      textMuted: "#9cc4e4",
      badgeText: "#06182a",
      captionBg: "rgba(6, 24, 42, 0.92)",
      captionBorder: "rgba(127, 212, 255, 0.45)",
      captionInk: "#eaf6ff",
    },
  },
  "warm-print": {
    id: "warm-print",
    label: "Warm Print",
    mode: "dark",
    bg: {
      kind: "aurora",
      start: "#241a16",
      end: "#120d0b",
      grid: "rgba(240, 160, 60, 0.05)",
      gridStep: 72,
      blobs: true,
      particles: false,
      blobPrimary: "rgba(240, 160, 60, 0.11)",
      blobSecondary: "rgba(232, 105, 90, 0.10)",
      blobWarm: "rgba(143, 212, 184, 0.06)",
    },
    fonts: {
      display: FONT_STACKS.serif,
      body: FONT_STACKS.grotesk,
      mono: FONT_STACKS.mono,
      displayWeight: 700,
      bodyWeight: 600,
      kickerWeight: 700,
    },
    surface: {
      fill: "rgba(30, 22, 19, 0.92)",
      fillActive: "rgba(42, 30, 25, 0.96)",
      border: "#533d35",
      borderActive: "#f0a03c",
      radius: 12,
      strokeWidth: 1.5,
      activeStrokeWidth: 2.4,
    },
    glow: 0.35,
    colors: {
      accentPrimary: "#f0a03c",
      accentSecondary: "#e8695a",
      accentWarm: "#8fd4b8",
      textPrimary: "#f6ece2",
      textSecondary: "#d8c3b4",
      textMuted: "#c2a898",
      badgeText: "#17110f",
      captionBg: "rgba(14, 10, 9, 0.92)",
      captionBorder: "rgba(240, 160, 60, 0.35)",
      captionInk: "#f6ece2",
    },
  },
  brutalist: {
    id: "brutalist",
    label: "Brutalist",
    mode: "light",
    bg: {
      kind: "flat",
      start: "#f2efe9",
      end: "#f2efe9",
      vignette: 0.04,
      blobs: false,
      particles: false,
    },
    fonts: {
      display: FONT_STACKS.poster,
      body: FONT_STACKS.mono,
      mono: FONT_STACKS.mono,
      displayWeight: 800,
      bodyWeight: 600,
      kickerWeight: 700,
    },
    surface: {
      fill: "#ffffff",
      fillActive: "#fffbeb",
      border: "#111111",
      borderActive: "#d9381e",
      radius: 0,
      strokeWidth: 2.4,
      activeStrokeWidth: 3.2,
      hardShadow: true,
    },
    glow: 0,
    colors: {
      accentPrimary: "#d9381e",
      accentSecondary: "#1d4ed8",
      accentWarm: "#ca8a04",
      textPrimary: "#111111",
      textSecondary: "#262626",
      textMuted: "#4b5563",
      badgeText: "#ffffff",
      captionBg: "#111111",
      captionBorder: "#111111",
      captionInk: "#f2efe9",
    },
  },
  forest: {
    id: "forest",
    label: "Forest",
    mode: "dark",
    bg: {
      kind: "chalk",
      start: "#0d2019",
      end: "#142e24",
      grain: 0.035,
      vignette: 0.22,
      blobs: false,
      particles: false,
    },
    fonts: {
      display: FONT_STACKS.serif,
      body: FONT_STACKS.humanist,
      mono: FONT_STACKS.mono,
      displayWeight: 700,
      bodyWeight: 600,
      kickerWeight: 700,
    },
    surface: {
      fill: "rgba(14, 34, 26, 0.92)",
      fillActive: "rgba(21, 50, 39, 0.96)",
      border: "rgba(110, 231, 183, 0.28)",
      borderActive: "#6ee7b7",
      radius: 12,
      strokeWidth: 1.5,
      activeStrokeWidth: 2.3,
    },
    glow: 0,
    colors: {
      accentPrimary: "#6ee7b7",
      accentSecondary: "#eab308",
      accentWarm: "#5eead4",
      textPrimary: "#ecfdf5",
      textSecondary: "#c7f5df",
      textMuted: "#9be5c2",
      badgeText: "#052e16",
      captionBg: "rgba(7, 19, 15, 0.92)",
      captionBorder: "rgba(110, 231, 183, 0.30)",
      captionInk: "#ecfdf5",
    },
  },
};

export const VIDEO_THEME_OPTIONS: Array<{ id: VideoThemeId; label: string }> = [
  { id: "paper", label: VIDEO_THEMES.paper.label },
  { id: "midnight", label: VIDEO_THEMES.midnight.label },
  { id: "chalk", label: VIDEO_THEMES.chalk.label },
  { id: "blueprint", label: VIDEO_THEMES.blueprint.label },
  { id: "warm-print", label: VIDEO_THEMES["warm-print"].label },
  { id: "brutalist", label: VIDEO_THEMES.brutalist.label },
  { id: "forest", label: VIDEO_THEMES.forest.label },
];

export function normalizeVideoThemeId(raw?: string): VideoThemeId {
  const key = (raw ?? "").trim().toLowerCase();
  if (!key || key === "night") return "midnight";
  if (key === "light") return "paper";
  if (key === "chalkboard") return "chalk";
  if (key === "ember") return "warm-print";
  if (key in VIDEO_THEMES) return key as VideoThemeId;
  return "midnight";
}

export function resolveVideoTheme(raw?: string): VideoTheme {
  return VIDEO_THEMES[normalizeVideoThemeId(raw)];
}
