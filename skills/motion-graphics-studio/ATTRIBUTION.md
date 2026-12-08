# References — mined craft, not installed pipelines

Curated copies of MIT- and Apache-2.0-licensed skill references, adapted for the LearningEdge Konva motion-graphics engine from the companion Motion Studio workspace. The source packs target Remotion/GSAP/Lottie pipelines; we do NOT install or run them (studio contract: one engine). These docs are design guidance only.
Fetched 2026-11-22 (initial packs) and 2026-12-07 (second pass).

| Folder | Source repo | Licence | What we took |
|---|---|---|---|
| `javascript-animation/` | [iart-ai/javascript-animation-skills](https://github.com/iart-ai/javascript-animation-skills) | MIT | Layout-collision audit model, character construction rules, QC passes, hand-drawn "boil" technique |
| `kinetic-typography/` | [iart-ai/kinetic-typography-skills](https://github.com/iart-ai/kinetic-typography-skills) | MIT | Mask-rise reveal, stagger timings (line 60–100ms / word 40–70ms / char 20–40ms), easeOutExpo, ~800ms reveal cap → `drawKineticMaskText` / `drawWipeText` |
| `motion-design/` | [iart-ai/motion-design-skills](https://github.com/iart-ai/motion-design-skills) | MIT | Logo reveal patterns, palette discipline, shot grids |
| `data-animation/` | [iart-ai/explainer-video-skills](https://github.com/iart-ai/explainer-video-skills), [iart-ai/data-animation-skills](https://github.com/iart-ai/data-animation-skills) | MIT | Node→edge→label reveal order, dash draw-on, marching-dash flow, bar growth + count-up easing → `drawPolylinePath` / `drawBarChart` / `drawCountUp` |
| `lottie-recipes/` | [diffusionstudio/lottie](https://github.com/diffusionstudio/lottie) | MIT | Design/motion taste rules and logo/type/icon/diagram/data recipes (guidance only; no Lottie runtime) |
| `theming/` | [nexu-io/openmotion](https://github.com/nexu-io/openmotion), [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft), upstream [referodesign/refero_skill](https://github.com/referodesign/refero_skill), [kaomei/stickman-video-director](https://github.com/kaomei/stickman-video-director) | Apache-2.0 / MIT | Role-named token model, minimum token set, resolution precedence, brand-kit structure, anti-slop review checklist, colour budget, contrast gates, plus the 9 B-series palette/backdrop presets (`minimal-line` through `whiteboard`, MIT) |
| `typography/` | [nexu-io/openmotion](https://github.com/nexu-io/openmotion), [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft), [iart-ai/kinetic-typography-skills](https://github.com/iart-ai/kinetic-typography-skills) | Apache-2.0 / MIT | Type scale and display/body pairing, hierarchy construction, legibility + flash thresholds, per-word/char reveal timings and stagger bands |
| `transitions/` | [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) | Apache-2.0 | Transition catalogue with frame budgets, rest budgets, whole-frame impact cap, and transition selection discipline |
| `shot-recipes/` | [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) | Apache-2.0 | The 124 named shot recipes regrouped by communicative intent: layout skeleton, entrance/exit beats, per-film caps, camera/depth |

### Provenance note — shotcraft recipe cards

The 124 cards in [references/shot-recipes/](references/shot-recipes/) are **prose technique cards** (intent, motion core, parameter tables, known pitfalls), not code. We took only the abstract technique descriptions and numbers; no code, footage, screenshots, or external brand assets were vendored.

### Deliberately not used

| Repo | Why not |
|---|---|
| [remotion-dev/remotion](https://github.com/remotion-dev/remotion) | Custom licence — paid company licence above a threshold; React toolchain is outside this Konva/Canvas engine. |
| [OpenMontage](https://github.com/calesthio/OpenMontage) | AGPL-3.0 (excluded). |
| StykAnimate | GPL-3.0 (excluded). |
| MoneyPrinter / MoneyPrinterTurbo | Excluded (not a design reference). |
| manim | Maths-animation renderer, not a UI/explainer design source. |
