# Motion Graphics Studio visual direction

Local craft references live in [references/](references/) (Apache-2.0 / MIT, see [ATTRIBUTION.md](ATTRIBUTION.md)).

## 1. Structure & retention (why people keep watching)

- **Hook in 3 seconds.** Open with motion + a spoken promise of the payoff ("By the end you'll…"). No logos, no "welcome to my channel" throat-clearing.
- **One idea per scene, 15–25s each.** A scene = one sentence of the argument. If a scene needs two ideas, split it.
- **Open loops.** Tease what's coming ("but that breaks one thing…") and pay it off later. Every video ends with the payoff promised in the hook.
- **Pattern interrupt every 20–40s:** change layout family (diagram → grid → ladder → metaphor → chart), not just colors. Repeating one layout for 5 scenes kills retention.
- **Progress bar always on** (`drawGlobalProgressBar` draws it from `progress` tokens) — viewers stay when they see the end.
- **Recap ladder near the end** (3–5 rungs), then a one-line takeaway. Connective scenes (intro/map/outro) are expected; required concepts must map cleanly to verified notes and `coverage_check`.
- Pick layouts from [references/shot-recipes/](references/shot-recipes/) by communicative intent rather than habit, then skin them with the theme token contract (§4).

## 2. Motion (the 12 principles, translated to this engine)

| Principle | How to apply here |
|---|---|
| Slow in/out | Entrances `easeOutCubic` 0.35–0.9s; moves `easeInOutCubic`. Never linear. |
| Anticipation | Small wind-up (dip/scale 0.95) 0.1–0.2s before a big reveal. |
| Squash & stretch / overshoot | Pops use `easeOutBack` (scale 0→1 with overshoot). |
| Follow-through | Secondary elements arrive 0.1–0.2s after the primary element settles. |
| Staging | One focal point per moment; dim inactive items cleanly without sacrificing legibility. |
| Secondary action | Theme-gated ambient drift (`aurora` blobs/particles when enabled); subtle breathing pulse on active cues. |
| Arcs | Orbit/curved paths and orthogonal routed diagram edges rather than straight teleport jumps. |
| Timing | Reveal stagger 0.10–0.25s between siblings; scene entrance 0.45s (`applySceneTransition`). |
| Exaggeration | Scale pops and highlight boxes; **glow is theme-gated** (`palette.glow`, `0` = off). Use glow for emphasis, never ambient wallpaper. |
| Appeal | Theme-controlled `surface.radius` (sharp `0` on `brutalist`, architectural `0.3` on `blueprint`, round `1.3` on `chalk`). |

Never hold a static frame `> 2s`; keep idle breathing/flow alive and rest `>= 1.0s` before cutting away from key information.

## 3. Clarity, Legibility & Palette Budget (non-negotiable — real regression fixes)

- **Explicit color on every text call.** Missing color defaults to unreadable text — always pass a token-resolved `palette.*` or `C.*` color.
- **Measure with `ctx.measureText` before placing; wrap chips.** Compute widths first and stagger vertically if cramped; no overlapping labels.
- **Clamp lerps** (`seg` / `clamp01`) — overshooting progress past `1` caused real visual artifacts. Double-check helper signatures before reusing primitives.
- **Legibility floor:** Text meant to be read needs **>= 5% of frame height** (`>= 36px` at 720p, `>= 54px` at 1080p) for headlines and captions; auxiliary detail/subtitle text needs **>= 3% of frame height** (`>= 22px` at 720p, `>= 32px` at 1080p). Details: [references/typography/legibility-budget.md](references/typography/legibility-budget.md).
- **Two states of text only:** Text is either *texture* (clearly blurred/dimmed so nobody tries to read it) or *readable* (meets the size minimum and `>= 4.5:1` / `>= 3:1` contrast). There is no middle state.
- **Phone-window test:** Downscale every rendered preview still to **480px wide** and inspect it visually. If any line meant to be read blurs together, clips, or fails contrast, fix layout/sizing before shipping.
- **Captions concise & bottom-anchored:** Write concise keyword-dense cue lines (`<= ~90 chars`), never raw multi-sentence transcripts. Caption boxes anchor by their **bottom edge** inside `captionZoneHeight` and clamp to `<= 2` lines with ellipsis on overflow while keeping the `>= 5%` font height floor intact.
- **Palette budget: 3 accents + neutrals is the ceiling, not the target.** One accent is the pop color for keywords, arrows, and CTAs (`<= 2` visible uses per screen); a second accent is allowed only when it carries a distinct meaning (e.g., before vs after); a third is almost always a mistake. Use `ink` for primary text, `dim` for secondary, `faint` for scaffolding.
- **Align to the safe-area grid:** Keep content inside `x 7–93%`, `y 24–84%`, above the bottom caption band (`captionZoneHeight: 132` at 720p).
- **Match display & body typography in both measurement and drawing:** Always pass the theme's `displayFont` for titles/headings and `bodyFont` for prose/labels into `computeSceneLayout` / `wrapTextLines` and `fillText`, or word spacing collapses when display `!=` body.

## 4. Theme Token Contract (`frontend/lib/renderer/theme.ts`)

A theme is plain data, not a closed menu. Tokens resolve in studio precedence order:
`customThemes / registerTheme() / THEME_PRESETS -> partial overrides (mergeTokens) -> legacy color overrides`.

| Group | Tokens | Controls |
|---|---|---|
| `mode` | `"dark" \| "light"` | Contrast polarity and fill alpha behavior (`chip: "solid"` for light themes). |
| `color` | `bg0`, `panel`, `line`, `ink`, `dim`, `faint`, `cyan`, `teal`, `amber`, `magenta`, `green`, `red`, `blue`, `violet` | Core palette; exposed directly and via `pal(tokenKeyOrCssColor)`. `withAlpha()` supports `#rgb`, `#rrggbb`, and `rgb(...)`/`rgba(...)`. |
| `font` | `display`, `body`, `mono`, `displayWeight`, `bodyWeight`, `kickerWeight` | Resolved via Windows-installed `FONT_STACKS` (`grotesk`, `humanist`, `serif`, `display`, `mono`, `poster`, `slab`) or raw CSS stacks. |
| `surface` | `fill`, `fillAlt`, `radius`, `stroke`, `activeStroke`, `nodeCore`, `chip`, `chipInk`, `hardShadow` | Card background, radius multiplier (`14px * radius`), border width, badge polarity (`solid` fills with accent + prints `chipInk`), optional offset shadow. |
| `glow` | number (`0` = off) | Global glow multiplier on active halos, orbs, and arcs. |
| `bg` | `kind` (`"aurora" \| "paper" \| "blueprint" \| "chalk" \| "flat"`) + treatment options | Paper grain/rules, blueprint major+minor engineering grid, chalkboard dust, or dark aurora gradient/blobs/particles. |
| `header` | `kicker`, `rule`, `glow` | Palette keys or CSS colors for scene kicker pill, header divider, and title glow. |
| `caption` | `fill`, `stroke`, `ink`, `weight`, `radius`, `size` | Caption box styling (`size` in 1080p px, enforced at `>= 5%` frame height and bottom-anchored). |
| `progress` | `track`, `from`, `to` | Top timeline progress track and gradient fill. |
| `transition` | `"fade" \| "cut" \| "rise" \| "push" \| "scale" \| "wipe"` | Default 0.45s scene entrance transition. |

Shipped presets in `THEME_PRESETS`: `paper` (`""` empty default & `light` alias), `midnight` (`night` alias), `blueprint`, `chalk` (`chalkboard` alias), `ember` (`warm-print` alias), `forest`, and `brutalist`. Unknown non-empty theme names fail loudly in strict/CLI renders (`UnknownVideoThemeError`) and warn loudly in permissive preview calls (`fellBack: true`).

## 5. Anti-Slop Rules ([references/theming/taste-and-restraint.md](references/theming/taste-and-restraint.md))

1. **No default navy look — deliberate theme per video.** Empty `video_theme` defaults to `paper`. A series keeps one theme; a one-off should differ from the previous video made. Never ship navy + cyan + `Segoe UI` together unless the subject genuinely warrants dark technical framing.
2. **Glow is emphasis, not ambience.** `glow: 0` is clean and often stronger; glowing boxes everywhere read as machine-generated slop.
3. **A light theme is the strongest differentiator.** Pair `paper` / `brutalist` with `surface.chip: "solid"` and high-contrast `surface.chipInk` so chips never wash out on cream backgrounds.
4. **Let the background do less.** Grain, rules, grid, and vignette are seasoning — if you notice background texture before the core idea, turn it down.
5. **Type carries the voice.** Display `!=` body is what makes a frame look authored; headings must measure and draw in the theme's display face.
6. **Colour follows meaning; vary the layout, not the palette.** One accent per meaning, `dim` for everything secondary. Pattern interrupts come from layout structure (§1), never from adding extra accents mid-video.
7. **Banned AI tells:** No banned Tailwind indigo hexes (`#6366f1`, `#4f46e5`, `#8b5cf6`, `#a855f7`), no decorative two-stop "trust gradient" fills, no colored left-border cards on editorial (`glow === 0`) themes, no invented metrics ("10× faster", "99.9%"), and no emoji icons — use `drawVectorIcon` monoline strokes.

### Mined Craft Index ([references/](references/))

| Reference File | Purpose |
|---|---|
| [theming/taste-and-restraint.md](references/theming/taste-and-restraint.md) | Anti-slop review checklist, colour budget, contrast gates (`4.5:1` / `3:1`), banned hexes |
| [theming/theme-token-architecture.md](references/theming/theme-token-architecture.md) | Role-named token contract and resolution precedence |
| [theming/brand-kit-structure.md](references/theming/brand-kit-structure.md) | Consistent per-project/series theme kit definition |
| [typography/type-scale-and-pairing.md](references/typography/type-scale-and-pairing.md) | Scale ratios and display/body font pairing |
| [typography/hierarchy.md](references/typography/hierarchy.md) | Headline dominance vs supporting detail |
| [typography/legibility-budget.md](references/typography/legibility-budget.md) | Minimum `>= 5%` / `>= 3%` heights, scrims, phone test |
| [typography/type-animation.md](references/typography/type-animation.md) | Word/character stagger bands and mask-rise timing |
| [transitions/catalogue.md](references/transitions/catalogue.md) | Transition recipes, frame budgets, and rest windows |
| [transitions/selection-and-budgets.md](references/transitions/selection-and-budgets.md) | Per-film transition caps and selection discipline |
| [transitions/motion-timing.md](references/transitions/motion-timing.md) | Easing curves, hold budgets, and spring discipline |
| [shot-recipes/](references/shot-recipes/) | 124 scene layout skeletons organized by communicative intent |

## 6. Transition Catalogue (`transitions` & [references/transitions/selection-and-budgets.md](references/transitions/selection-and-budgets.md))

| Kind | Reads as | Use when |
|---|---|---|
| `fade` | quiet continuity | Same energy, same subject (safe neutral default). |
| `cut` | hard cut | Energy gap, brutalist clarity, or scenes that share nothing. |
| `rise` | content lifts in | Introducing a new concept or claim. |
| `push` | lateral step | Sequential process steps, flows, or timelines. |
| `scale` | camera settles in | Closer inspection of metrics, charts, or diagrams. |
| `wipe` | left-to-right reveal | Chapter boundary (cap at 2 per film). |

- **A transition is a cut with extra frames.** If you cannot state what continuity, spatial relation, or chapter shift it communicates, use `cut`.
- **Use 2–3 transition kinds per film, not 6.** Applying one transition everywhere lacks voice; using all 6 creates visual noise.
- **Never change the transition to create a pattern interrupt.** Pattern interrupts come from switching layout family (§1).
- **Match transitions to the theme's medium.** `wipe` on `paper` reads as turning a page; `wipe` on `chalk` reads as wiping a board.
- **Whole-frame impact budget:** `<= 3` (`scale` slams) per film; guarantee `>= 1.0s` settled hold before cutting away.

## 7. Visual Kit (`frontend/lib/renderer/visualKit.ts` & `motionVisuals.ts`)

- **Draw-on lines:** `drawPolylinePath` + `drawFlowPath` + `samplePolylinePoint`. Reveal containers → nodes → routed orthogonal edges → labels.
- **Kinetic text:** `drawKineticMaskText` / `drawWipeText` with word staggers 45–60ms (`easeOutExpo`).
- **Icons:** 35 monoline icons in `drawVectorIcon` (`check`, `x`, `plus`, `arrow`, `cloud`, `lock`, `bolt`, `chart`, `person`, `phone`, `mail`, `search`, `star`, `clock`, `shield`, `gear`, `database`, `brain`, `cpu`, `globe`, `router`, `server`, `git`, `packet`, `code`, etc.). Never mix icon styles or use emoji.
- **Charts & callouts:** `drawBarChart`, `drawDonutGauge`, `drawCountUp`, `drawCallout`, `drawHighlightRing`, `drawHighlightBox`, `drawStickFigure`, `drawLogoReveal`.
