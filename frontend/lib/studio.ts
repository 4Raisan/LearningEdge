import { DEFAULT_VIDEO_THEME_ID, isKnownVideoTheme, normalizeVideoThemeId, resolveThemeTokens } from "./renderer/theme";

export type AppMode = "educator" | "creator";
export type CreatorVoicePrefs = { kai: string; mira: string; narrator: string };

export type Choice = {
  provider: "ollama" | "codex_cli" | "antigravity" | "open_ai" | "gemini";
  endpoint?: string;
  model: string;
  thinking: string;
};
export type Preferences = Record<"notes" | "video" | "knowledge", Choice> & {
  mode?: AppMode;
  videoTheme?: string;
  educatorTheme?: string;
  creatorTheme?: string;
  educatorVoice?: string;
  creatorVoices?: CreatorVoicePrefs;
};

export function defaultThemeForMode(mode: AppMode): string {
  return mode === "creator" ? "whiteboard" : DEFAULT_VIDEO_THEME_ID;
}
export type Available = Omit<Choice, "thinking"> & { levels: string[]; label?: string };
export type Depth = "brief" | "standard" | "deep";
export const THINKING_ORDER = ["off", "low", "medium", "high", "xhigh", "max"] as const;
const EFFORT_SUFFIX_RE = /^(.+)-(low|medium|high|xhigh|max)$/;
const LABEL_EFFORT_RE = /\s+\((Low|Medium|High|XHigh|Extra High|Max)\)$/i;
const local: Choice = { provider: "ollama", model: "qwen3:4b", thinking: "off" };
const ALLOWED_PROVIDERS = ["ollama", "codex_cli", "antigravity", "open_ai", "gemini"];

export function groupAntigravityModels(rawEntries: string[]): Available[] {
  const grouped = new Map<string, { levels: Set<string>; label?: string }>();
  for (const raw of rawEntries) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const tabIdx = trimmed.indexOf("\t");
    const id = (tabIdx >= 0 ? trimmed.slice(0, tabIdx) : trimmed).trim();
    const rawLabel = tabIdx >= 0 ? trimmed.slice(tabIdx + 1).trim() : "";
    if (!id) continue;

    const match = id.match(EFFORT_SUFFIX_RE);
    const base = match ? match[1] : id;
    let entry = grouped.get(base);
    if (!entry) {
      entry = { levels: new Set<string>() };
      grouped.set(base, entry);
    }
    if (match) {
      entry.levels.add(match[2]);
    } else {
      entry.levels.add("off");
    }
    if (rawLabel && !entry.label) {
      entry.label = match ? rawLabel.replace(LABEL_EFFORT_RE, "").trim() : rawLabel;
    }
  }
  return Array.from(grouped.entries()).map(([model, entry]) => ({
    provider: "antigravity" as const,
    model,
    ...(entry.label ? { label: entry.label } : {}),
    levels: Array.from(entry.levels).sort(
      (a, b) =>
        THINKING_ORDER.indexOf(a as (typeof THINKING_ORDER)[number]) -
        THINKING_ORDER.indexOf(b as (typeof THINKING_ORDER)[number])
    ),
  }));
}

export function restoreVerifiedModels(saved: Available[]): Available[] {
  const nonAgy = saved.filter((m) => m.provider !== "antigravity");
  const agySaved = saved.filter((m) => m.provider === "antigravity");
  const alreadyGrouped: Available[] = [];
  const legacyRaw: string[] = [];

  for (const item of agySaved) {
    const hasLevels = Array.isArray(item.levels) && item.levels.length > 0;
    const isSuffixed = EFFORT_SUFFIX_RE.test(item.model.trim());
    if (!isSuffixed && hasLevels) {
      alreadyGrouped.push(item);
    } else {
      legacyRaw.push(item.label ? `${item.model}\t${item.label}` : item.model);
    }
  }

  const mergedAgy = [...alreadyGrouped];
  for (const groupedItem of groupAntigravityModels(legacyRaw)) {
    if (!mergedAgy.some((m) => m.model === groupedItem.model)) {
      mergedAgy.push(groupedItem);
    }
  }
  return [...nonAgy, ...mergedAgy];
}

export function normalizeChoice(c: Choice): Choice {
  if (c.provider !== "antigravity") return c;
  const match = c.model.trim().match(EFFORT_SUFFIX_RE);
  const model = match ? match[1] : c.model.trim();
  const suffix = match ? match[2] : undefined;
  const thinking = suffix
    ? c.thinking && c.thinking !== "off" && THINKING_ORDER.includes(c.thinking as (typeof THINKING_ORDER)[number])
      ? c.thinking
      : suffix
    : c.thinking && THINKING_ORDER.includes(c.thinking as (typeof THINKING_ORDER)[number])
      ? c.thinking
      : "off";
  return { ...c, model, thinking };
}

export function reconcileChoiceLevels(c: Choice, catalog: Available[]): Choice {
  const norm = normalizeChoice(c);
  const entry = catalog.find(
    (m) =>
      m.provider === norm.provider &&
      m.model === norm.model &&
      (m.endpoint ?? "") === (norm.endpoint ?? "")
  );
  if (!entry || entry.levels.length === 0 || entry.levels.includes(norm.thinking)) {
    return norm;
  }
  const thinking = entry.levels.includes("low")
    ? "low"
    : entry.levels.includes("medium")
      ? "medium"
      : entry.levels[0];
  return { ...norm, thinking };
}

export function preferences(): Preferences {
  const defaults: Preferences = {
    notes: { ...local },
    video: { ...local },
    knowledge: { ...local },
    mode: "educator",
    educatorTheme: DEFAULT_VIDEO_THEME_ID,
    creatorTheme: "whiteboard",
    educatorVoice: "en-US-AvaMultilingualNeural",
    creatorVoices: {
      kai: "en-US-AndrewMultilingualNeural",
      mira: "en-US-AvaMultilingualNeural",
      narrator: "mixed",
    },
  };
  try {
    const saved = JSON.parse(localStorage.getItem("studio-models") ?? "{}");
    for (const role of ["notes", "video", "knowledge"] as const) {
      if (
        ALLOWED_PROVIDERS.includes(saved[role]?.provider) &&
        typeof saved[role]?.model === "string" &&
        typeof saved[role]?.thinking === "string"
      ) {
        defaults[role] = normalizeChoice(saved[role]);
      }
    }
    if (saved.mode === "creator" || saved.mode === "educator") {
      defaults.mode = saved.mode;
    }
    if (typeof saved.educatorTheme === "string" && isKnownVideoTheme(saved.educatorTheme)) {
      defaults.educatorTheme = normalizeVideoThemeId(saved.educatorTheme);
    }
    if (typeof saved.creatorTheme === "string" && isKnownVideoTheme(saved.creatorTheme)) {
      defaults.creatorTheme = normalizeVideoThemeId(saved.creatorTheme);
    }
    if (typeof saved.educatorVoice === "string" && saved.educatorVoice.trim()) {
      defaults.educatorVoice = saved.educatorVoice.trim();
    }
    if (saved.creatorVoices && typeof saved.creatorVoices === "object") {
      defaults.creatorVoices = {
        kai: typeof saved.creatorVoices.kai === "string" && saved.creatorVoices.kai.trim()
          ? saved.creatorVoices.kai.trim()
          : defaults.creatorVoices!.kai,
        mira: typeof saved.creatorVoices.mira === "string" && saved.creatorVoices.mira.trim()
          ? saved.creatorVoices.mira.trim()
          : defaults.creatorVoices!.mira,
        narrator: typeof saved.creatorVoices.narrator === "string" && saved.creatorVoices.narrator.trim()
          ? saved.creatorVoices.narrator.trim()
          : defaults.creatorVoices!.narrator,
      };
    }

    const rawTheme =
      typeof saved.videoTheme === "string" && saved.videoTheme.trim()
        ? saved.videoTheme.trim()
        : localStorage.getItem("video-theme")?.trim();
    if (rawTheme) {
      if (isKnownVideoTheme(rawTheme)) {
        const norm = normalizeVideoThemeId(rawTheme);
        defaults.videoTheme = norm;
        const resolvedStyle = resolveThemeTokens(norm).tokens.renderStyle ?? "explainer";
        if (resolvedStyle === "story") {
          defaults.creatorTheme = norm;
        } else {
          defaults.educatorTheme = norm;
        }
      } else {
        console.warn(`[LearningEdge] Rejected unknown saved video theme "${rawTheme}"; reverting to "${DEFAULT_VIDEO_THEME_ID}".`);
        defaults.videoTheme = DEFAULT_VIDEO_THEME_ID;
      }
    } else {
      defaults.videoTheme =
        defaults.mode === "creator"
          ? (defaults.creatorTheme ?? "whiteboard")
          : (defaults.educatorTheme ?? DEFAULT_VIDEO_THEME_ID);
    }
  } catch {
    /* Use the offline defaults when storage is unavailable. */
  }
  return defaults;
}
