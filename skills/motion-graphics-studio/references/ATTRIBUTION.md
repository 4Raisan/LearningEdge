# References — mined craft, not installed pipelines

Curated copies of MIT-licensed skill references, adapted for the `_studio` canvas
engine. The source packs target Remotion/GSAP/Lottie pipelines; we do NOT install
or run them (studio contract: one engine). These docs are design guidance only.
Fetched 2026-11-22.

| Folder | Source repo (MIT) | What we took |
|---|---|---|
| `javascript-animation/` | [iart-ai/javascript-animation-skills](https://github.com/iart-ai/javascript-animation-skills) | `claim()` layout-collision model (adapted into engine + `render.js --layout`), character construction rules, QC passes, hand-drawn "boil" technique |
| `kinetic-typography/` | [iart-ai/kinetic-typography-skills](https://github.com/iart-ai/kinetic-typography-skills) | Mask-rise reveal, stagger timings (line 60–100ms / word 40–70ms / char 20–40ms), easeOutExpo, ~800ms reveal cap → `kineticText`/`wipeText` |
| `motion-design/` | [iart-ai/motion-design-skills](https://github.com/iart-ai/motion-design-skills) | Logo reveal patterns, palette discipline, shot grids (for future logo helper + PLAYBOOK rules) |
| `data-animation/` | [iart-ai/explainer-video-skills](https://github.com/iart-ai/explainer-video-skills), [iart-ai/data-animation-skills](https://github.com/iart-ai/data-animation-skills) | Node→edge→label reveal order, dash draw-on, marching-dash flow, bar growth + count-up easing → `drawPath`/`bars`/`countUp` |
| `lottie-recipes/` | [diffusionstudio/lottie](https://github.com/diffusionstudio/lottie) | Design/motion taste rules and logo/type/icon/diagram/data recipes (guidance only; no Lottie runtime) |

 Umbrella index: [iart-ai/motion-skills](https://github.com/iart-ai/motion-skills).

## Second pass — 2026-12-07 (theming, typography, transitions)

Distilled from the Perplexity-suggested repo list. Same rule: **prose guidance
only, no code vendored**, every file carries its own `## Source` footer naming the
upstream path and licence. Numbers (durations, stagger bands, rest budgets,
contrast ratios) were kept; implementation techniques were not.

| Folder | Source repos | Licence | What we took |
|---|---|---|---|
| `theming/` | [nexu-io/openmotion](https://github.com/nexu-io/openmotion) (`packages/design-system/`, `library/design/craft/`, `library/design/systems/agentic/`), [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) (`SKILL.md`, `references/aesthetic-rules.md`, `template/THEMES.md`, `src/themes/palettes.json`) | Apache-2.0; upstream [referodesign/refero_skill](https://github.com/referodesign/refero_skill) MIT | Role-named token model, the minimum token set for a canvas engine, resolution precedence, brand-kit structure, and the anti-slop review checklist + colour budget + contrast gates |
| `typography/` | [nexu-io/openmotion](https://github.com/nexu-io/openmotion) (`library/design/craft/typography*.md`, `color.md`, `animation-discipline.md`), [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) (`references/shots/typography/*.md`, `references/shots/ui-entrance/`, `references/shots/outro/`, `references/aesthetic-rules.md`), cross-checked against [iart-ai/kinetic-typography-skills](https://github.com/iart-ai/kinetic-typography-skills) | Apache-2.0, MIT | Type scale and display/body pairing, hierarchy construction, legibility + flash thresholds, per-word/char reveal timings and stagger bands |
| `transitions/` | [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) (`references/shots/transition/*.md` — 15 cards, `references/shots/rhythm/*.md`, `references/aesthetic-rules.md`) | Apache-2.0 | Transition catalogue with frame budgets, rest budgets, the big-slam budget, and how to choose between families |
| `shot-recipes/` | [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) (`references/shots/**/*.md` — all 124 recipe cards, `SKILL.md`, `references/aesthetic-rules.md`) | Apache-2.0 | The 124 named shot recipes regrouped by communicative intent: what each communicates, layout skeleton, entrance/exit beats, "pick this when…", per-film caps, and the camera/depth dimension |

### Provenance note — shotcraft recipe cards

The 124 cards are **prose technique cards** (intent, motion core, parameter tables, known
pitfalls), not code. `references/shots/ATTRIBUTION.md` in that repo records that every
implementation was written from scratch after studying publicly released films and
open-source project pages, and that the repo contains **no footage, screenshots, art assets
or brand elements**. It also states plainly that "publicly released" is not a licence to
replicate, and that the source list is a research-traceability record rather than a grant of
rights. We took only the *abstract technique descriptions and numbers*, re-expressed in our
own words; we vendored no code, no demo implementations, no copy and no assets.

Card parameters were tuned upstream on greyscale/placeholder material and are treated here as
starting points to re-verify against real footage.

### Deliberately not used

| Repo | Why not |
|---|---|
| [remotion-dev/remotion](https://github.com/remotion-dev/remotion) | Custom licence — free for individuals/small teams, paid company licence above a threshold. Also a React toolchain the studio contract has already retired. |
| [OpenMontage](https://github.com/calesthio/OpenMontage) | AGPL-3.0. |
| StykAnimate | GPL-3.0. |
| MoneyPrinter / MoneyPrinterTurbo | The links in the Perplexity answer pointed at `github.locker`, which is **not** GitHub. Not fetched. The real repos are `FujiwaraChoki/MoneyPrinter` and `harry0703/MoneyPrinterTurbo`; neither was used. |
| manim | A maths-animation renderer, not a design source. |