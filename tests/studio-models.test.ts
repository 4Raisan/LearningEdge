import { describe, expect, it } from "vitest";
import {
  defaultThemeForMode,
  groupAntigravityModels,
  normalizeChoice,
  preferences,
  reconcileChoiceLevels,
  restoreVerifiedModels,
} from "../frontend/lib/studio";

const AGY_27_MODELS = [
  "gemini-4-neon-high",
  "gemini-4-neon-xhigh",
  "gemini-4-neon-medium",
  "gemini-4-neon-low",
  "gemini-4-carbon-medium",
  "gemini-4-carbon-high",
  "gemini-4-carbon-low",
  "gemini-4-argon-medium",
  "gemini-4-argon-high",
  "gemini-4-argon-low",
  "gemini-4-hydrogen-high",
  "gemini-4-hydrogen-xhigh",
  "gemini-4-hydrogen-medium",
  "gemini-4-hydrogen-low",
  "gemini-pro-orchestrator-neon",
  "gemini-pro-orchestrator",
  "gemini-pro-orchestrator-argon",
  "gemini-3.8-flash-high",
  "gemini-3.8-flash-medium",
  "gemini-3.8-flash-low",
  "claude-opus-5-5-low",
  "claude-opus-5-5-medium",
  "claude-opus-5-5-high",
  "claude-sonnet-5-5-low",
  "claude-sonnet-5-5-medium",
  "claude-sonnet-5-5-high",
  "gpt-oss-120b-medium",
];

describe("Antigravity base model grouping & choice normalization", () => {
  it("groups 27 raw agy models into 11 base models with ordered thinking levels", () => {
    const grouped = groupAntigravityModels(AGY_27_MODELS);
    expect(grouped).toHaveLength(11);

    const hydrogen = grouped.find((m) => m.model === "gemini-4-hydrogen");
    expect(hydrogen?.levels).toEqual(["low", "medium", "high", "xhigh"]);

    const orchestrator = grouped.find((m) => m.model === "gemini-pro-orchestrator");
    expect(orchestrator?.levels).toEqual(["off"]);

    const orchestratorNeon = grouped.find((m) => m.model === "gemini-pro-orchestrator-neon");
    expect(orchestratorNeon?.levels).toEqual(["off"]);

    const gptOss = grouped.find((m) => m.model === "gpt-oss-120b");
    expect(gptOss?.levels).toEqual(["medium"]);
  });

  it("strips legacy suffixed Antigravity IDs while preserving or inferring effort", () => {
    expect(
      normalizeChoice({
        provider: "antigravity",
        model: "gemini-4-neon-medium",
        thinking: "high",
      })
    ).toEqual({
      provider: "antigravity",
      model: "gemini-4-neon",
      thinking: "high",
    });

    expect(
      normalizeChoice({
        provider: "antigravity",
        model: "gemini-4-hydrogen-low",
        thinking: "off",
      })
    ).toEqual({
      provider: "antigravity",
      model: "gemini-4-hydrogen",
      thinking: "low",
    });

    expect(
      normalizeChoice({
        provider: "antigravity",
        model: "gemini-pro-orchestrator-neon",
        thinking: "off",
      })
    ).toEqual({
      provider: "antigravity",
      model: "gemini-pro-orchestrator-neon",
      thinking: "off",
    });
  });

  it("reconciles saved thinking levels against discovered model catalog", () => {
    const grouped = groupAntigravityModels(AGY_27_MODELS);

    expect(
      reconcileChoiceLevels(
        {
          provider: "antigravity",
          model: "gemini-pro-orchestrator-neon",
          thinking: "high",
        },
        grouped
      )
    ).toEqual({
      provider: "antigravity",
      model: "gemini-pro-orchestrator-neon",
      thinking: "off",
    });

    expect(
      reconcileChoiceLevels(
        {
          provider: "antigravity",
          model: "gemini-4-hydrogen",
          thinking: "high",
        },
        grouped
      )
    ).toEqual({
      provider: "antigravity",
      model: "gemini-4-hydrogen",
      thinking: "high",
    });

    expect(
      reconcileChoiceLevels(
        {
          provider: "antigravity",
          model: "gpt-oss-120b",
          thinking: "high",
        },
        grouped
      )
    ).toEqual({
      provider: "antigravity",
      model: "gpt-oss-120b",
      thinking: "medium",
    });
  });

  it("parses tab-separated display labels and supports max effort", () => {
    const grouped = groupAntigravityModels([
      "gemini-4-neon-low\tGemini 4 Neon (Low)",
      "gemini-4-neon-high\tGemini 4 Neon (High)",
      "gemini-4-neon-xhigh\tGemini 4 Neon (XHigh)",
      "gemini-4-neon-max\tGemini 4 Neon (Max)",
      "gemini-pro-orchestrator-neon\tOrchestrator (Neon)",
      "gemini-pro-orchestrator\tOrchestrator (Carbon)",
      "claude-opus-5-5-medium\tClaude Opus 5.5 (Medium)",
    ]);

    expect(grouped.find((m) => m.model === "gemini-4-neon")).toEqual({
      provider: "antigravity",
      model: "gemini-4-neon",
      label: "Gemini 4 Neon",
      levels: ["low", "high", "xhigh", "max"],
    });
    expect(grouped.find((m) => m.model === "gemini-pro-orchestrator-neon")).toEqual({
      provider: "antigravity",
      model: "gemini-pro-orchestrator-neon",
      label: "Orchestrator (Neon)",
      levels: ["off"],
    });
    expect(grouped.find((m) => m.model === "gemini-pro-orchestrator")).toEqual({
      provider: "antigravity",
      model: "gemini-pro-orchestrator",
      label: "Orchestrator (Carbon)",
      levels: ["off"],
    });
    expect(grouped.find((m) => m.model === "claude-opus-5-5")).toEqual({
      provider: "antigravity",
      model: "claude-opus-5-5",
      label: "Claude Opus 5.5",
      levels: ["medium"],
    });
  });

  it("preserves verified Antigravity thinking levels on reload without wiping to off", () => {
    const restored = restoreVerifiedModels([
      {
        provider: "codex_cli",
        model: "codex-default",
        levels: ["low", "medium", "high"],
      },
      {
        provider: "antigravity",
        model: "gemini-4-neon",
        label: "Gemini 4 Neon",
        levels: ["low", "medium", "high", "xhigh"],
      },
      {
        provider: "antigravity",
        model: "gemini-4-hydrogen-low",
        levels: ["low"],
      },
    ]);

    expect(restored.find((m) => m.model === "gemini-4-neon")?.levels).toEqual([
      "low",
      "medium",
      "high",
      "xhigh",
    ]);
    expect(restored.find((m) => m.model === "gemini-4-hydrogen")?.levels).toEqual(["low"]);
    expect(restored.find((m) => m.model === "codex-default")?.levels).toEqual([
      "low",
      "medium",
      "high",
    ]);
  });

  it("provides separate Educator and Creator mode defaults and preserves persisted preferences", () => {
    expect(defaultThemeForMode("educator")).toBe("paper");
    expect(defaultThemeForMode("creator")).toBe("whiteboard");

    const store: Record<string, string> = {
      "studio-models": JSON.stringify({
        mode: "creator",
        educatorTheme: "blueprint",
        creatorTheme: "greek-myth",
        creatorVoices: {
          kai: "en-US-AndrewMultilingualNeural",
          mira: "en-US-AvaMultilingualNeural",
          narrator: "mixed",
        },
      }),
    };
    (globalThis as any).localStorage = {
      getItem: (k: string) => (k in store ? store[k] : null),
      setItem: (k: string, v: string) => {
        store[k] = v;
      },
      removeItem: (k: string) => {
        delete store[k];
      },
    };
    const prefs = preferences();
    expect(prefs.mode).toBe("creator");
    expect(prefs.educatorTheme).toBe("blueprint");
    expect(prefs.creatorTheme).toBe("greek-myth");
    expect(prefs.videoTheme).toBe("greek-myth");
    expect(prefs.creatorVoices?.kai).toBe("en-US-AndrewMultilingualNeural");
    expect(prefs.creatorVoices?.narrator).toBe("mixed");
  });
});
