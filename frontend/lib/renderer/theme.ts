export const THEME = {
  width: 1280,
  height: 720,
  safeMargin: 52,
  captionZoneHeight: 132,
  minFontSize: 20,
  titleFontSize: 38,
  subtitleFontSize: 22,
  labelFontSize: 26,
  detailFontSize: 22,
  badgeFontSize: 20,
  footerFontSize: 20,
  fontFamily: '"Segoe UI", system-ui, -apple-system, sans-serif',
  colors: {
    bg: "#05070f",
    bgTopGlow: "#0b1226",
    surface: "#0d1526",
    surfaceActive: "#101a30",
    surfaceBorder: "#22355c",
    accent: "#22d3ee",
    accentSoft: "#0c4a6e",
    emerald: "#4ade80",
    amber: "#fbbf24",
    textPrimary: "#eaf2ff",
    textSecondary: "#cbd5e1",
    textMuted: "#8fa3c8",
    captionBg: "rgba(5, 7, 15, 0.85)",
    captionBorder: "rgba(45, 212, 191, 0.35)",
  },
} as const;

export const FONT_STACKS = {
  grotesk: '"Segoe UI", system-ui, -apple-system, sans-serif',
  humanist: '"Candara", "Corbel", "Segoe UI", system-ui, sans-serif',
  serif: '"Cambria", "Constantia", Georgia, "Times New Roman", serif',
  display: '"Bahnschrift", "DIN Alternate", "Arial Narrow", "Segoe UI", sans-serif',
  mono: '"Cascadia Mono", Consolas, "SF Mono", "Roboto Mono", monospace',
  poster: '"Franklin Gothic Medium", "Arial Narrow", Impact, "Segoe UI", sans-serif',
  slab: 'Rockwell, "Roboto Slab", Georgia, serif',
} as const;

export type FontStackKey = keyof typeof FONT_STACKS;

export type ThemeMode = "dark" | "light";
export type VideoBackdropKind = "aurora" | "paper" | "blueprint" | "chalk" | "flat";
export type SceneTransitionKind = "fade" | "cut" | "rise" | "push" | "scale" | "wipe";

export interface ThemeColorTokens {
  bg0: string;
  panel: string;
  line: string;
  ink: string;
  dim: string;
  faint: string;
  cyan: string;
  teal: string;
  amber: string;
  magenta: string;
  green: string;
  red: string;
  blue: string;
  violet: string;
}

export interface ThemeFontTokens {
  display: string;
  body: string;
  mono: string;
  displayWeight: number;
  bodyWeight: number;
  kickerWeight: number;
}

export interface ThemeSurfaceTokens {
  fill: string;
  fillAlt: string;
  radius: number;
  stroke: number;
  activeStroke?: number;
  nodeCore: string;
  chip?: "tinted" | "solid";
  chipInk?: string;
  hardShadow?: boolean;
}

export interface ThemeBgTokens {
  kind: VideoBackdropKind;
  stopA?: string;
  stopB?: string;
  blobs?: number;
  particles?: number;
  grid?: string;
  gridStep?: number;
  grain?: number;
  vignette?: number;
  rules?: string;
}

export interface ThemeHeaderTokens {
  kicker: string;
  rule: string;
  glow: number;
}

export interface ThemeCaptionTokens {
  fill: string;
  stroke: string;
  ink: string;
  weight: number;
  radius: number;
  size: number;
}

export interface ThemeProgressTokens {
  track: string;
  from: string;
  to: string;
}

export interface VideoThemeTokens {
  mode: ThemeMode;
  color: ThemeColorTokens;
  font: ThemeFontTokens;
  surface: ThemeSurfaceTokens;
  glow: number;
  bg: ThemeBgTokens;
  header: ThemeHeaderTokens;
  caption: ThemeCaptionTokens;
  progress: ThemeProgressTokens;
  transition: SceneTransitionKind;
}

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Array<infer U>
    ? Array<U>
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

export type VideoThemeOverrides = DeepPartial<VideoThemeTokens>;

export type VideoThemeId =
  | "midnight"
  | "paper"
  | "blueprint"
  | "chalk"
  | "ember"
  | "forest"
  | "brutalist";

export const DEFAULT_VIDEO_THEME_ID: VideoThemeId = "paper";

export interface ResolvedVideoTheme {
  id: string;
  label: string;
  tokens: VideoThemeTokens;
  color: ThemeColorTokens;
  fonts: {
    display: string;
    body: string;
    mono: string;
    displayWeight: number;
    bodyWeight: number;
    kickerWeight: number;
  };
  pal: (value: string) => string;
  fellBack: boolean;
  unknownTheme?: string;
}

export class UnknownVideoThemeError extends Error {
  readonly requestedTheme: string;
  constructor(requestedTheme: string) {
    super(
      `Unknown video theme "${requestedTheme}". Expected one of: ${Object.keys(THEME_PRESETS).join(", ")}, or register it via registerTheme().`
    );
    this.name = "UnknownVideoThemeError";
    this.requestedTheme = requestedTheme;
  }
}

export const THEME_PRESETS: Record<VideoThemeId, VideoThemeTokens> = {
  /* the original studio look, adapted with 5% caption floor */
  midnight: {
    mode: "dark",
    color: {
      bg0: "#05070f",
      panel: "#0d1526",
      line: "#22355c",
      ink: "#eaf2ff",
      dim: "#8fa3c8",
      faint: "#55688f",
      cyan: "#22d3ee",
      teal: "#2dd4bf",
      amber: "#fbbf24",
      magenta: "#f472b6",
      green: "#4ade80",
      red: "#f87171",
      blue: "#60a5fa",
      violet: "#a78bfa",
    },
    font: {
      display: "grotesk",
      body: "grotesk",
      mono: "mono",
      displayWeight: 800,
      bodyWeight: 600,
      kickerWeight: 700,
    },
    surface: {
      fill: "rgba(10, 17, 32, 0.88)",
      fillAlt: "rgba(13, 22, 42, 0.92)",
      radius: 1,
      stroke: 1.5,
      activeStroke: 2.4,
      nodeCore: "#ffffff",
      chip: "tinted",
    },
    glow: 1,
    bg: {
      kind: "aurora",
      stopA: "#0b1226",
      stopB: "#0a0d1c",
      blobs: 1,
      particles: 1,
      grid: "rgba(80, 110, 170, 0.06)",
      gridStep: 72,
    },
    header: { kicker: "amber", rule: "amber", glow: 1 },
    caption: {
      fill: "rgba(5, 7, 15, 0.85)",
      stroke: "rgba(45, 212, 191, 0.35)",
      ink: "#eaf2ff",
      weight: 700,
      radius: 14,
      size: 54,
    },
    progress: { track: "rgba(255, 255, 255, 0.08)", from: "amber", to: "magenta" },
    transition: "fade",
  },
  /* light editorial: warm paper, serif display, solid chips, zero glow */
  paper: {
    mode: "light",
    color: {
      bg0: "#f5f0e6",
      panel: "#fffdf8",
      line: "#d6ccb8",
      ink: "#1b1a17",
      dim: "#5d574c",
      faint: "#9a9284",
      cyan: "#1f6f8b",
      teal: "#2f7d6b",
      amber: "#a87614",
      magenta: "#a63a5a",
      green: "#3d7a45",
      red: "#b23a2e",
      blue: "#24558f",
      violet: "#6a4c93",
    },
    font: {
      display: "serif",
      body: "humanist",
      mono: "mono",
      displayWeight: 700,
      bodyWeight: 600,
      kickerWeight: 700,
    },
    surface: {
      fill: "rgba(255, 253, 248, 0.94)",
      fillAlt: "rgba(255, 253, 248, 0.97)",
      radius: 0.5,
      stroke: 1.5,
      activeStroke: 2.2,
      nodeCore: "#1b1a17",
      chip: "solid",
      chipInk: "#fffdf8",
    },
    glow: 0,
    bg: {
      kind: "paper",
      grain: 0.05,
      vignette: 0.1,
      rules: "rgba(27, 26, 23, 0.045)",
    },
    header: { kicker: "red", rule: "red", glow: 0 },
    caption: {
      fill: "rgba(27, 26, 23, 0.93)",
      stroke: "rgba(27, 26, 23, 0)",
      ink: "#f5f0e6",
      weight: 600,
      radius: 5,
      size: 54,
    },
    progress: { track: "rgba(27, 26, 23, 0.10)", from: "red", to: "blue" },
    transition: "fade",
  },
  /* technical drawing: dominant grid, condensed display, mono body */
  blueprint: {
    mode: "dark",
    color: {
      bg0: "#0e2a47",
      panel: "#123a5e",
      line: "#3f7fb0",
      ink: "#eaf6ff",
      dim: "#9cc4e4",
      faint: "#5f8fb3",
      cyan: "#7fd4ff",
      teal: "#6ee7c8",
      amber: "#ffd166",
      magenta: "#ff9eb5",
      green: "#8ef0a8",
      red: "#ff8f8f",
      blue: "#a8d8ff",
      violet: "#c4b5fd",
    },
    font: {
      display: "display",
      body: "mono",
      mono: "mono",
      displayWeight: 700,
      bodyWeight: 600,
      kickerWeight: 700,
    },
    surface: {
      fill: "rgba(8, 32, 56, 0.88)",
      fillAlt: "rgba(10, 40, 68, 0.94)",
      radius: 0.3,
      stroke: 1.5,
      activeStroke: 2.3,
      nodeCore: "#eaf6ff",
      chip: "tinted",
    },
    glow: 0.25,
    bg: {
      kind: "blueprint",
      grid: "rgba(190, 225, 255, 0.15)",
      gridStep: 60,
      vignette: 0.3,
    },
    header: { kicker: "amber", rule: "cyan", glow: 0 },
    caption: {
      fill: "rgba(6, 24, 42, 0.90)",
      stroke: "rgba(127, 212, 255, 0.45)",
      ink: "#eaf6ff",
      weight: 600,
      radius: 3,
      size: 54,
    },
    progress: { track: "rgba(190, 225, 255, 0.14)", from: "cyan", to: "amber" },
    transition: "fade",
  },
  /* chalkboard: green slate, dusty grain, rounder, zero glow */
  chalk: {
    mode: "dark",
    color: {
      bg0: "#20382e",
      panel: "#28453a",
      line: "#4a6b5c",
      ink: "#f3efe4",
      dim: "#b9c7bb",
      faint: "#7d9285",
      cyan: "#8fd3e8",
      teal: "#9fe0c2",
      amber: "#f2d27a",
      magenta: "#f0a6b8",
      green: "#a8e0a0",
      red: "#f09a8c",
      blue: "#a9c6f0",
      violet: "#c9b8f0",
    },
    font: {
      display: "humanist",
      body: "humanist",
      mono: "mono",
      displayWeight: 700,
      bodyWeight: 600,
      kickerWeight: 700,
    },
    surface: {
      fill: "rgba(24, 44, 36, 0.90)",
      fillAlt: "rgba(28, 50, 41, 0.94)",
      radius: 1.3,
      stroke: 1.8,
      activeStroke: 2.6,
      nodeCore: "#f3efe4",
      chip: "tinted",
    },
    glow: 0,
    bg: {
      kind: "chalk",
      grain: 0.045,
      vignette: 0.24,
    },
    header: { kicker: "amber", rule: "amber", glow: 0 },
    caption: {
      fill: "rgba(18, 34, 28, 0.92)",
      stroke: "rgba(243, 239, 228, 0.26)",
      ink: "#f3efe4",
      weight: 600,
      radius: 10,
      size: 54,
    },
    progress: { track: "rgba(243, 239, 228, 0.12)", from: "amber", to: "teal" },
    transition: "fade",
  },
  /* warm dark: aurora with non-navy stops + serif headline */
  ember: {
    mode: "dark",
    color: {
      bg0: "#17110f",
      panel: "#221a17",
      line: "#4a3731",
      ink: "#f6ece2",
      dim: "#c2a898",
      faint: "#8a6f62",
      cyan: "#7fc8d8",
      teal: "#8fd4b8",
      amber: "#f0a03c",
      magenta: "#e8829a",
      green: "#9ad07f",
      red: "#e8695a",
      blue: "#8fb4e0",
      violet: "#b79fe0",
    },
    font: {
      display: "serif",
      body: "grotesk",
      mono: "mono",
      displayWeight: 700,
      bodyWeight: 600,
      kickerWeight: 700,
    },
    surface: {
      fill: "rgba(30, 22, 19, 0.90)",
      fillAlt: "rgba(36, 26, 22, 0.94)",
      radius: 1,
      stroke: 1.5,
      activeStroke: 2.4,
      nodeCore: "#f6ece2",
      chip: "tinted",
    },
    glow: 0.45,
    bg: {
      kind: "aurora",
      stopA: "#241a16",
      stopB: "#120d0b",
      blobs: 1,
      particles: 1,
      grid: "rgba(240, 160, 60, 0.05)",
      gridStep: 72,
    },
    header: { kicker: "amber", rule: "amber", glow: 0 },
    caption: {
      fill: "rgba(14, 10, 9, 0.90)",
      stroke: "rgba(240, 160, 60, 0.32)",
      ink: "#f6ece2",
      weight: 700,
      radius: 12,
      size: 54,
    },
    progress: { track: "rgba(246, 236, 226, 0.10)", from: "amber", to: "red" },
    transition: "fade",
  },
  /* deep emerald forest: preserved LearningEdge dark organic look */
  forest: {
    mode: "dark",
    color: {
      bg0: "#091b14",
      panel: "#112920",
      line: "#275342",
      ink: "#ecfdf5",
      dim: "#a7e3c6",
      faint: "#5f9d82",
      cyan: "#34d399",
      teal: "#2dd4bf",
      amber: "#fbbf24",
      magenta: "#f472b6",
      green: "#6ee7b7",
      red: "#f87171",
      blue: "#60a5fa",
      violet: "#a78bfa",
    },
    font: {
      display: "serif",
      body: "humanist",
      mono: "mono",
      displayWeight: 700,
      bodyWeight: 600,
      kickerWeight: 700,
    },
    surface: {
      fill: "rgba(14, 34, 26, 0.92)",
      fillAlt: "rgba(21, 50, 39, 0.96)",
      radius: 0.9,
      stroke: 1.5,
      activeStroke: 2.3,
      nodeCore: "#ecfdf5",
      chip: "tinted",
    },
    glow: 0,
    bg: {
      kind: "chalk",
      grain: 0.035,
      vignette: 0.22,
    },
    header: { kicker: "cyan", rule: "teal", glow: 0 },
    caption: {
      fill: "rgba(7, 19, 15, 0.92)",
      stroke: "rgba(110, 231, 183, 0.32)",
      ink: "#ecfdf5",
      weight: 700,
      radius: 10,
      size: 54,
    },
    progress: { track: "rgba(167, 243, 208, 0.12)", from: "cyan", to: "amber" },
    transition: "fade",
  },
  /* brutalist light: flat off-white, zero corner radius, offset solid shadow */
  brutalist: {
    mode: "light",
    color: {
      bg0: "#f2efe9",
      panel: "#ffffff",
      line: "#111111",
      ink: "#111111",
      dim: "#374151",
      faint: "#6b7280",
      cyan: "#d9381e",
      teal: "#1d4ed8",
      amber: "#ca8a04",
      magenta: "#be185d",
      green: "#15803d",
      red: "#d9381e",
      blue: "#1d4ed8",
      violet: "#5b21b6",
    },
    font: {
      display: "poster",
      body: "mono",
      mono: "mono",
      displayWeight: 800,
      bodyWeight: 600,
      kickerWeight: 700,
    },
    surface: {
      fill: "#ffffff",
      fillAlt: "#fffbeb",
      radius: 0,
      stroke: 2.4,
      activeStroke: 3.2,
      nodeCore: "#111111",
      chip: "solid",
      chipInk: "#ffffff",
      hardShadow: true,
    },
    glow: 0,
    bg: {
      kind: "flat",
      vignette: 0.04,
    },
    header: { kicker: "red", rule: "line", glow: 0 },
    caption: {
      fill: "#111111",
      stroke: "#111111",
      ink: "#f2efe9",
      weight: 700,
      radius: 0,
      size: 54,
    },
    progress: { track: "rgba(17, 17, 17, 0.14)", from: "red", to: "blue" },
    transition: "cut",
  },
};

export const THEME_ALIASES: Record<string, string> = {
  "": DEFAULT_VIDEO_THEME_ID,
  night: "midnight",
  light: "paper",
  chalkboard: "chalk",
  "warm-print": "ember",
};

const THEME_LABELS: Record<string, { label: string; tagline: string }> = {
  paper: { label: "Paper", tagline: "Warm stock · Serif · No glow" },
  midnight: { label: "Midnight", tagline: "Dark slate · Grotesk · Glow" },
  blueprint: { label: "Blueprint", tagline: "Tech grid · Condensed + Mono" },
  chalk: { label: "Chalkboard", tagline: "Green slate · Humanist · No glow" },
  ember: { label: "Ember", tagline: "Warm dark · Serif · Soft aura" },
  forest: { label: "Forest", tagline: "Deep emerald · Serif · Organic" },
  brutalist: { label: "Brutalist", tagline: "Flat cream · Poster + Mono · Crisp" },
};

const REGISTERED_THEMES = new Map<
  string,
  { tokens: VideoThemeTokens; label: string; tagline: string }
>();

const REGISTRY_LISTENERS = new Set<() => void>();

function notifyThemeRegistry(): void {
  for (const listener of REGISTRY_LISTENERS) {
    try {
      listener();
    } catch {
      // Ignore listener errors to keep registry mutations isolated.
    }
  }
}

export function subscribeThemeRegistry(listener: () => void): () => void {
  REGISTRY_LISTENERS.add(listener);
  return () => {
    REGISTRY_LISTENERS.delete(listener);
  };
}

export function isThemeRegistered(name: string): boolean {
  const key = name.trim().toLowerCase();
  if (!key) return false;
  const aliased = Object.prototype.hasOwnProperty.call(THEME_ALIASES, key)
    ? THEME_ALIASES[key]
    : key;
  return REGISTERED_THEMES.has(key) || REGISTERED_THEMES.has(aliased);
}

export function isKnownVideoTheme(raw?: string): boolean {
  const key = (raw ?? "").trim().toLowerCase();
  const aliased = Object.prototype.hasOwnProperty.call(THEME_ALIASES, key)
    ? THEME_ALIASES[key]
    : key;
  return (
    REGISTERED_THEMES.has(key) ||
    REGISTERED_THEMES.has(aliased) ||
    aliased in THEME_PRESETS
  );
}

export function mergeTokens<T extends object>(
  base: T,
  over?: DeepPartial<T> | Record<string, unknown> | null
): T {
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  if (!over) return out as T;
  for (const key of Object.keys(over)) {
    const val = (over as Record<string, unknown>)[key];
    if (val === undefined) continue;
    const prev = out[key];
    if (
      val &&
      typeof val === "object" &&
      !Array.isArray(val) &&
      prev &&
      typeof prev === "object" &&
      !Array.isArray(prev)
    ) {
      out[key] = mergeTokens(prev as Record<string, unknown>, val as Record<string, unknown>);
    } else {
      out[key] = val;
    }
  }
  return out as T;
}

export function pal(value: string, colorMap: Partial<ThemeColorTokens> | Record<string, string>): string {
  if (typeof value === "string" && Object.prototype.hasOwnProperty.call(colorMap, value)) {
    const mapped = (colorMap as Record<string, string | undefined>)[value];
    if (typeof mapped === "string" && mapped.length > 0) return mapped;
  }
  return value;
}

export function withAlpha(color: string, alpha: number): string {
  if (typeof color !== "string") return color;
  const trimmed = color.trim();
  if (trimmed.startsWith("#")) {
    let hex = trimmed.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split("")
        .map((c) => c + c)
        .join("");
    }
    if (hex.length >= 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }
    }
  }
  const rgbMatch = trimmed.match(/^rgba?\(([^)]+)\)$/i);
  if (rgbMatch) {
    const parts = rgbMatch[1].split(",").map((s) => s.trim());
    if (parts.length >= 3) {
      return `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${alpha})`;
    }
  }
  return color;
}

function resolveFontStack(keyOrFamily: string): string {
  if (Object.prototype.hasOwnProperty.call(FONT_STACKS, keyOrFamily)) {
    return FONT_STACKS[keyOrFamily as FontStackKey];
  }
  return keyOrFamily;
}

/**
 * Registers or overrides a theme by name without modifying renderer files.
 * Partial token objects inherit from the matching preset or `THEME_PRESETS[DEFAULT_VIDEO_THEME_ID]`.
 */
export function registerTheme(
  name: string,
  tokens: VideoThemeTokens | VideoThemeOverrides,
  meta?: { label?: string; tagline?: string }
): void {
  const key = name.trim().toLowerCase();
  if (!key) throw new Error("Theme name cannot be empty.");
  const base =
    key in THEME_PRESETS
      ? THEME_PRESETS[key as VideoThemeId]
      : THEME_PRESETS[DEFAULT_VIDEO_THEME_ID];
  const fullTokens = mergeTokens(base as unknown as Record<string, unknown>, tokens as Record<string, unknown>) as unknown as VideoThemeTokens;
  REGISTERED_THEMES.set(key, {
    tokens: fullTokens,
    label: meta?.label ?? THEME_LABELS[key]?.label ?? name.trim(),
    tagline: meta?.tagline ?? THEME_LABELS[key]?.tagline ?? "Custom theme",
  });
  notifyThemeRegistry();
}

export function unregisterTheme(name: string): boolean {
  const removed = REGISTERED_THEMES.delete(name.trim().toLowerCase());
  if (removed) notifyThemeRegistry();
  return removed;
}

export function getRegisteredThemes(): Record<string, VideoThemeTokens> {
  const out: Record<string, VideoThemeTokens> = {};
  for (const [k, v] of REGISTERED_THEMES.entries()) {
    out[k] = v.tokens;
  }
  return out;
}

/**
 * Resolves theme tokens in studio precedence order:
 * 1) customThemes / REGISTERED_THEMES / built-in THEME_PRESETS (via alias lookup)
 * 2) partial `overrides` (`mergeTokens`)
 * 3) legacy flat `legacyColors` on top of `color`
 *
 * Empty/undefined selects `DEFAULT_VIDEO_THEME_ID` (`"paper"`, `fellBack: false`).
 * Non-empty unknown theme names fail loudly when `strict` is true, or log `console.warn` and flag `fellBack: true`.
 */
export function resolveThemeTokens(
  rawName?: string,
  overrides?: VideoThemeOverrides,
  legacyColors?: Partial<ThemeColorTokens>,
  options?: {
    strict?: boolean;
    customThemes?: Record<string, VideoThemeTokens | VideoThemeOverrides>;
  }
): ResolvedVideoTheme {
  const raw = (rawName ?? "").trim();
  const normalizedKey = raw.toLowerCase();
  const resolvedLookupKey = Object.prototype.hasOwnProperty.call(THEME_ALIASES, normalizedKey)
    ? THEME_ALIASES[normalizedKey]
    : normalizedKey;

  let baseTokens: VideoThemeTokens | undefined;
  let id = resolvedLookupKey;
  let label = THEME_LABELS[resolvedLookupKey]?.label ?? raw;
  let fellBack = false;
  let unknownTheme: string | undefined;

  if (options?.customThemes) {
    const directCustom =
      options.customThemes[normalizedKey] ??
      options.customThemes[raw] ??
      options.customThemes[resolvedLookupKey];
    if (directCustom) {
      const inheritBase =
        resolvedLookupKey in THEME_PRESETS
          ? THEME_PRESETS[resolvedLookupKey as VideoThemeId]
          : THEME_PRESETS[DEFAULT_VIDEO_THEME_ID];
      baseTokens = mergeTokens(
        inheritBase as unknown as Record<string, unknown>,
        directCustom as Record<string, unknown>
      ) as unknown as VideoThemeTokens;
      id =
        normalizedKey in options.customThemes
          ? normalizedKey
          : resolvedLookupKey in options.customThemes
            ? resolvedLookupKey
            : raw.toLowerCase();
      label = raw || THEME_LABELS[id]?.label || id;
    }
  }

  if (!baseTokens) {
    const reg = REGISTERED_THEMES.get(normalizedKey) ?? REGISTERED_THEMES.get(resolvedLookupKey);
    if (reg) {
      baseTokens = reg.tokens;
      id = REGISTERED_THEMES.has(normalizedKey) ? normalizedKey : resolvedLookupKey;
      label = reg.label;
    }
  }

  if (!baseTokens && resolvedLookupKey in THEME_PRESETS) {
    baseTokens = THEME_PRESETS[resolvedLookupKey as VideoThemeId];
    id = resolvedLookupKey;
    label = THEME_LABELS[id]?.label ?? id;
  }

  if (!baseTokens) {
    if (options?.strict) {
      throw new UnknownVideoThemeError(raw);
    }
    fellBack = true;
    unknownTheme = raw;
    id = DEFAULT_VIDEO_THEME_ID;
    label = THEME_LABELS[DEFAULT_VIDEO_THEME_ID].label;
    baseTokens = THEME_PRESETS[DEFAULT_VIDEO_THEME_ID];
    console.warn(
      `[LearningEdge] Unknown video theme "${raw}"; falling back to "${id}".`
    );
  }

  const merged = mergeTokens(
    baseTokens as unknown as Record<string, unknown>,
    overrides as Record<string, unknown> | undefined
  ) as unknown as VideoThemeTokens;

  const finalColor: ThemeColorTokens = legacyColors
    ? { ...merged.color, ...legacyColors }
    : { ...merged.color };
  merged.color = finalColor;

  const fonts = {
    display: resolveFontStack(merged.font.display),
    body: resolveFontStack(merged.font.body),
    mono: resolveFontStack(merged.font.mono),
    displayWeight: merged.font.displayWeight,
    bodyWeight: merged.font.bodyWeight,
    kickerWeight: merged.font.kickerWeight,
  };

  return {
    id,
    label,
    tokens: merged,
    color: finalColor,
    fonts,
    pal: (value: string) => pal(value, finalColor),
    fellBack,
    unknownTheme,
  };
}

export interface VideoThemeOption {
  id: string;
  label: string;
  tagline: string;
  mode: ThemeMode;
  bgPreview: string;
  surfacePreview: string;
  accentPreview: string;
  accentSecondaryPreview: string;
  inkPreview: string;
  displayFont: string;
  glow: number;
}

const OPTION_ORDER: VideoThemeId[] = [
  "paper",
  "midnight",
  "blueprint",
  "chalk",
  "ember",
  "forest",
  "brutalist",
];

function buildThemeOption(
  id: string,
  t: VideoThemeTokens,
  label: string,
  tagline: string
): VideoThemeOption {
  return {
    id,
    label,
    tagline,
    mode: t.mode,
    bgPreview: t.color.bg0,
    surfacePreview: t.color.panel,
    accentPreview: pal(t.header.kicker, t.color),
    accentSecondaryPreview: t.color.cyan,
    inkPreview: t.color.ink,
    displayFont: resolveFontStack(t.font.display),
    glow: t.glow,
  };
}

export function getVideoThemeOptions(): VideoThemeOption[] {
  const options: VideoThemeOption[] = [];
  const seen = new Set<string>();
  for (const id of OPTION_ORDER) {
    seen.add(id);
    const reg = REGISTERED_THEMES.get(id);
    const tokens = reg ? reg.tokens : THEME_PRESETS[id];
    const meta = reg ?? THEME_LABELS[id];
    options.push(buildThemeOption(id, tokens, meta.label, meta.tagline));
  }
  for (const [id, reg] of REGISTERED_THEMES.entries()) {
    if (seen.has(id)) continue;
    options.push(buildThemeOption(id, reg.tokens, reg.label, reg.tagline));
  }
  return options;
}

export const VIDEO_THEME_OPTIONS: VideoThemeOption[] = getVideoThemeOptions();

/**
 * Legacy-compatible VideoTheme shape derived directly from `THEME_PRESETS` (single source of truth).
 */
export interface VideoTheme {
  id: VideoThemeId;
  label: string;
  mode: ThemeMode;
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

function toLegacyVideoTheme(id: VideoThemeId): VideoTheme {
  const t = THEME_PRESETS[id];
  const radiusPx = t.surface.radius <= 0 ? 0 : Math.round(t.surface.radius * 14);
  return {
    id,
    label: THEME_LABELS[id].label,
    mode: t.mode,
    bg: {
      kind: t.bg.kind,
      start: t.bg.stopA ?? t.color.bg0,
      end: t.bg.stopB ?? t.color.bg0,
      grid: t.bg.grid,
      gridStep: t.bg.gridStep,
      grain: t.bg.grain,
      rules: t.bg.rules,
      vignette: t.bg.vignette,
      blobs: (t.bg.blobs ?? 0) > 0,
      particles: (t.bg.particles ?? 0) > 0,
      blobPrimary: withAlpha(t.color.amber, 0.08),
      blobSecondary: withAlpha(t.color.violet, 0.09),
      blobWarm: withAlpha(t.color.magenta, 0.07),
      particle: withAlpha(t.color.cyan, 0.3),
    },
    fonts: {
      display: resolveFontStack(t.font.display),
      body: resolveFontStack(t.font.body),
      mono: resolveFontStack(t.font.mono),
      displayWeight: t.font.displayWeight,
      bodyWeight: t.font.bodyWeight,
      kickerWeight: t.font.kickerWeight,
    },
    surface: {
      fill: t.surface.fill,
      fillActive: t.surface.fillAlt,
      border: t.color.line,
      borderActive: pal(t.header.rule, t.color),
      radius: radiusPx,
      strokeWidth: t.surface.stroke,
      activeStrokeWidth: t.surface.activeStroke ?? t.surface.stroke + 0.8,
      hardShadow: t.surface.hardShadow,
    },
    glow: t.glow,
    colors: {
      accentPrimary: t.color.cyan,
      accentSecondary: t.color.blue,
      accentWarm: t.color.amber,
      textPrimary: t.color.ink,
      textSecondary: t.color.dim,
      textMuted: t.color.faint,
      badgeText: t.surface.chipInk ?? t.color.bg0,
      captionBg: t.caption.fill,
      captionBorder: t.caption.stroke,
      captionInk: pal(t.caption.ink, t.color),
    },
  };
}

export const VIDEO_THEMES: Record<VideoThemeId, VideoTheme> = {
  midnight: toLegacyVideoTheme("midnight"),
  paper: toLegacyVideoTheme("paper"),
  blueprint: toLegacyVideoTheme("blueprint"),
  chalk: toLegacyVideoTheme("chalk"),
  ember: toLegacyVideoTheme("ember"),
  forest: toLegacyVideoTheme("forest"),
  brutalist: toLegacyVideoTheme("brutalist"),
};

export function normalizeVideoThemeId(raw?: string): string {
  const key = (raw ?? "").trim().toLowerCase();
  const aliased = Object.prototype.hasOwnProperty.call(THEME_ALIASES, key)
    ? THEME_ALIASES[key]
    : key;
  if (REGISTERED_THEMES.has(key)) return key;
  if (REGISTERED_THEMES.has(aliased)) return aliased;
  if (aliased in VIDEO_THEMES) return aliased;
  console.warn(
    `[LearningEdge] Unknown video theme "${raw}"; falling back to "${DEFAULT_VIDEO_THEME_ID}".`
  );
  return DEFAULT_VIDEO_THEME_ID;
}

export function resolveVideoTheme(raw?: string): VideoTheme {
  const id = normalizeVideoThemeId(raw);
  if (id in VIDEO_THEMES) {
    return VIDEO_THEMES[id as VideoThemeId];
  }
  const resolved = resolveThemeTokens(id);
  const t = resolved.tokens;
  const radiusPx = t.surface.radius <= 0 ? 0 : Math.round(t.surface.radius * 14);
  return {
    id: DEFAULT_VIDEO_THEME_ID,
    label: resolved.label,
    mode: t.mode,
    bg: {
      kind: t.bg.kind,
      start: t.bg.stopA ?? t.color.bg0,
      end: t.bg.stopB ?? t.color.bg0,
      grid: t.bg.grid,
      gridStep: t.bg.gridStep,
      grain: t.bg.grain,
      rules: t.bg.rules,
      vignette: t.bg.vignette,
      blobs: (t.bg.blobs ?? 0) > 0,
      particles: (t.bg.particles ?? 0) > 0,
      blobPrimary: withAlpha(t.color.amber, 0.08),
      blobSecondary: withAlpha(t.color.violet, 0.09),
      blobWarm: withAlpha(t.color.magenta, 0.07),
      particle: withAlpha(t.color.cyan, 0.3),
    },
    fonts: {
      display: resolved.fonts.display,
      body: resolved.fonts.body,
      mono: resolved.fonts.mono,
      displayWeight: t.font.displayWeight,
      bodyWeight: t.font.bodyWeight,
      kickerWeight: t.font.kickerWeight,
    },
    surface: {
      fill: t.surface.fill,
      fillActive: t.surface.fillAlt,
      border: t.color.line,
      borderActive: pal(t.header.rule, t.color),
      radius: radiusPx,
      strokeWidth: t.surface.stroke,
      activeStrokeWidth: t.surface.activeStroke ?? t.surface.stroke + 0.8,
      hardShadow: t.surface.hardShadow,
    },
    glow: t.glow,
    colors: {
      accentPrimary: t.color.cyan,
      accentSecondary: t.color.blue,
      accentWarm: t.color.amber,
      textPrimary: t.color.ink,
      textSecondary: t.color.dim,
      textMuted: t.color.faint,
      badgeText: t.surface.chipInk ?? t.color.bg0,
      captionBg: t.caption.fill,
      captionBorder: t.caption.stroke,
      captionInk: pal(t.caption.ink, t.color),
    },
  };
}
