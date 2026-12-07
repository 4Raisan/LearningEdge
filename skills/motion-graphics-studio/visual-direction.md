# Motion Graphics Studio visual direction

Craft references live locally in [references/](references/) (Apache-2.0 / MIT, see [ATTRIBUTION.md](ATTRIBUTION.md)).

## 1. Structure & retention (why people keep watching)

- **Hook in 3 seconds.** Open with motion + a spoken promise of the payoff ("By the end you'll…"). No logos, no "welcome to my channel" throat-clearing.
- **One idea per scene, 15–25s each.** A scene = one sentence of the argument. If a scene needs two ideas, split it.
- **Open loops.** Tease what's coming ("but that breaks one thing…") and pay it off later. Every video ends with the payoff promised in the hook.
- **Pattern interrupt every 20–40s:** change layout family (diagram → grid → ladder → metaphor → chart), not just colors. Repeating one layout for 5 scenes kills retention.
- **Progress bar always on** (`drawGlobalProgressBar` draws it from the theme's `progress` tokens).
- **Recap ladder near the end** (3–5 rungs), then a one-line takeaway. Connective scenes are expected; required concepts must map cleanly to verified notes.
- Pick scene patterns from [references/shot-recipes/](references/shot-recipes/) by communicative intent, then skin them with the theme token contract (§4).

## 2. Motion (the 12 principles, translated to this engine)

| Principle | How to apply here |
|---|---|
| Slow in/out | Entrances `easeOutCubic` 0.35–0.9s; moves `easeInOutCubic`. Never linear. |
| Anticipation | Small wind-up (dip/scale 0.95) 0.1–0.2s before a big reveal. |
| Squash & stretch / overshoot | Pops use `easeOutBack` (scale 0→1 with overshoot). |
| Follow-through | Secondary elements arrive 0.1–0.2s after the primary element settles. |
| Staging | One focal point per moment; dim inactive items cleanly without sacrificing legibility. |
| Secondary action | Theme-gated ambient drift (`aurora` blobs/particles when enabled); subtle breathing pulse on active cues. |
| Arcs | Orbit/curved paths and orthogonal routed diagram edges rather than abrupt teleporting. |
| Timing | Reveal stagger 0.10–0.25s between siblings; scene entrance 0.45s (`applySceneTransition`). |
| Exaggeration | Scale pops and highlight boxes; **glow is theme-gated** (`palette.glow`, 0 = off). Glow is emphasis, never ambient wallpaper. |
| Appeal | Theme-controlled `surface.radius` (sharp `0` on `brutalist`, architectural `0.3` on `blueprint`, round `1.3` on `chalk`). |

## 3. Legibility & Clarity Budget (non-negotiable)

- **Legibility floor:** Text meant to be read needs **>= 5% of frame height** (`>= 36px` at 720p, `>= 54px` at 1080p) for headlines and captions; auxiliary detail/subtitle text needs **>= 3% of frame height** (`>= 22px` at 720p, `>= 32px` at 1080p). See [references/typography/legibility-budget.md](references/typography/legibility-budget.md).
- **Phone-window test:** Downscale every rendered preview still to **480px wide** and inspect it visually. If any line meant to be read blurs together, clips, or fails contrast, adjust typography/layout before shipping.
- **Bottom-anchored captions:** Caption boxes anchor by their **bottom edge** (`height - bottomMargin - boxH`) so larger caption sizes or wraps grow upward instead of leaving the frame.
- **Explicit theme tokens:** Never hardcode hex literals in scenes or SVG sketches when a theme token applies (`palette.textPrimary`, `palette.accentPrimary`, `palette.accentSecondary`, `palette.surface`, `palette.border`). Pass the theme's `displayFont` for titles/headings and `bodyFont` for prose/labels so layout measurement and canvas rendering always use the exact same typeface.
- **Caption = concise spoken cue:** Keep captions short and readable; `auditSceneLayout` holds rendering loudly if any text drops below `THEME.minFontSize`, overlaps another box, or leaves safe margins.

## 4. Theme Token Contract (`frontend/lib/renderer/theme.ts`)

Every visual decision flows from a single plain-data token contract resolved in order:
`preset (or custom registered theme) -> partial overrides (mergeTokens) -> legacy color overrides`.

| Group | Tokens | Controls |
|---|---|---|
| `mode` | `"dark" \| "light"` | Contrast polarity and fill alpha behavior (`chip: "solid"` for light themes). |
| `color` | `bg0`, `panel`, `line`, `ink`, `dim`, `faint`, `cyan`, `teal`, `amber`, `magenta`, `green`, `red`, `blue`, `violet` | Core palette; exposed directly and via `pal(tokenKeyOrCssColor)`. |
| `font` | `display`, `body`, `mono`, `displayWeight`, `bodyWeight`, `kickerWeight` | Resolved via Windows-installed `FONT_STACKS` (`grotesk`, `humanist`, `serif`, `display`, `mono`, `poster`, `slab`) or raw CSS stacks. |
| `surface` | `fill`, `fillAlt`, `radius`, `stroke`, `activeStroke`, `nodeCore`, `chip`, `chipInk`, `hardShadow` | Card background, radius multiplier (`14px * radius`), border width, badge polarity (`solid` vs `tinted`), optional offset shadow. |
| `glow` | number (`0` = off) | Global glow multiplier on active halos, orbs, and arcs. |
| `bg` | `kind` (`"aurora" \| "paper" \| "blueprint" \| "chalk" \| "flat"`) + treatment options | Paper grain/rules, blueprint major+minor engineering grid, chalkboard dust, or dark aurora gradient/blobs/particles. |
| `header` | `kicker`, `rule`, `glow` | Palette keys or CSS colors for scene kicker pill, header divider, and title glow. |
| `caption` | `fill`, `stroke`, `ink`, `weight`, `radius`, `size` | Caption box styling (`size` in 1080p px, enforced at `>= 5%` frame height). |
| `progress` | `track`, `from`, `to` | Top timeline progress track and gradient fill. |
| `transition` | `"fade" \| "cut" \| "rise" \| "push" \| "scale" \| "wipe"` | Default 0.45s scene entrance transition. |

Shipped presets in `THEME_PRESETS`: `midnight` (`night` alias), `paper` (`light` alias — light warm editorial default in GUI), `blueprint`, `chalk` (`chalkboard` alias), `ember` (`warm-print` alias), `forest`, and `brutalist`. Unknown non-empty theme names fail loudly in strict/CLI renders (`UnknownVideoThemeError`) and warn loudly in permissive preview calls.

## 5. Anti-Slop Rules ([references/theming/taste-and-restraint.md](references/theming/taste-and-restraint.md))

1. **No default navy + cyan + Segoe UI wallpaper.** Pick a deliberate theme per project (`paper`, `blueprint`, `chalk`, `ember`, `forest`, `brutalist`, or a custom registered theme); reserve `midnight` for fitting technical dark aesthetics.
2. **Glow is emphasis, not ambience.** `glow: 0` is clean and intentional; never smear glow across every box and caption.
3. **Display ≠ body typography.** When a theme binds a serif, display, or poster face (`paper`, `blueprint`, `ember`, `forest`, `brutalist`), headings must measure and render with it.
4. **No banned Tailwind indigo hexes** (`#6366f1`, `#4f46e5`, `#8b5cf6`, `#a855f7`) and no decorative "trust gradient" fills.
5. **No colored left-border card tell on editorial/light themes** (`glow === 0`). Keep cards structurally clean.
6. **Palette & accent discipline:** `<= 2` visible accent roles per screen, `4.5:1` contrast minimum for body copy (`>= 3:1` for large headings/UI), no invented metrics ("10× faster", "99.9%"), and no emoji icons — use `drawVectorIcon` monoline vectors (`references/` + `visualKit.ts`).

## 6. Transition Catalogue (`transitions` & [references/transitions/selection-and-budgets.md](references/transitions/selection-and-budgets.md))

| Kind | Reads as | Use when |
|---|---|---|
| `fade` | quiet continuity | Same topic, steady pacing. |
| `cut` | crisp topic shift | Unrelated scenes or brutalist clarity. |
| `rise` | new concept entering | Introducing a definition or claim. |
| `push` | lateral step | Process steps, timelines, sequences. |
| `scale` | closer inspection | Zooming into metrics, charts, or anatomy. |
| `wipe` | chapter divider | Major section shift (cap at 2 per film). |

- Use **2–3 transition kinds per film**, not all 6.
- Budget **<= 3 whole-frame impacts** (`scale` / dramatic slams) per film.
- Guarantee **>= 1.0s settled hold** before cutting away from key information.

## 7. Visual Kit (`frontend/lib/renderer/visualKit.ts` & `motionVisuals.ts`)

- **Draw-on lines:** `drawPolylinePath` + `drawFlowPath` + `samplePolylinePoint`. Reveal containers → nodes → routed orthogonal edges → labels.
- **Kinetic text:** `drawKineticMaskText` / `drawWipeText` with word staggers 45–60ms (`easeOutExpo`).
- **Icons:** 35 monoline icons in `drawVectorIcon` (`check`, `x`, `plus`, `arrow`, `cloud`, `lock`, `bolt`, `chart`, `person`, `phone`, `mail`, `search`, `star`, `clock`, `shield`, `gear`, `database`, `brain`, `cpu`, `globe`, `router`, `server`, `git`, `packet`, `code`, etc.). Never mix icon styles or hand-roll emoji.
- **Charts & callouts:** `drawBarChart`, `drawDonutGauge`, `drawCountUp`, `drawCallout`, `drawHighlightRing`, `drawHighlightBox`, `drawStickFigure`, `drawLogoReveal`.
