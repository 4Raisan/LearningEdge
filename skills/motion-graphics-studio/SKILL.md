---
name: motion-graphics-studio
description: Author and review LearningEdge concept explainers using the local Studio visual kit, theme token contract, Edge Neural TTS (or offline SAPI / optional model audio), and programmatic SFX.
---

Use [visual direction](visual-direction.md) and the local craft references in [references/](references/) for staging, theme tokens, anti-slop rules, legibility budgets, and transition discipline. The Konva implementation lives in `frontend/lib/renderer` (`theme.ts`, `visualKit.ts`, `layout.ts`, `templates.ts`, `motionVisuals.ts`). The runtime scene prompt is [motion-authoring.md](../../docs/motion-authoring.md).

1. Extract required concepts and qualifications with source references. Explain each mechanism in the script; never invent metrics or drop concepts.
2. Pick an intentional theme via the studio token contract (`THEME_PRESETS` / `registerTheme` / `themeOverrides` — defaulting away from generic dark navy+cyan+Segoe UI slop) and vary scene visual kinds/shot recipes from [references/shot-recipes/](references/shot-recipes/). Keep one visual focus per reveal and preserve sentence `cue_index` mappings.
3. Synthesize per-scene narration first (Edge Neural TTS `en-US-AvaMultilingualNeural` at `-4%` normalized via FFmpeg `loudnorm` to 48 kHz mono when online, Windows SAPI offline, or optional `ModelAudio`) and mix programmatic SFX when enabled. Use the measured sentence audio duration for frame counts and cues.
4. Paginate and run the loud layout + theme gate (`scripts/render-scene.ts` / `auditSceneLayout`) before rendering. Render still PNGs per theme (`--mode still`), downscale to **480px wide**, and visually inspect every frame for phone legibility (>= 5% height headlines/captions, bottom-anchored captions, >= 4.5:1 contrast, zero collisions).
5. Check exported MP4 streams, SRT captions, and concept coverage. Report what was visually verified in rendered stills/frames and listened to in narration.

Visual craft sources and permissive Apache-2.0 / MIT licences are documented in [ATTRIBUTION.md](ATTRIBUTION.md).
