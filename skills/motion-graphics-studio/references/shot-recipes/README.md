# Shot recipes — a catalogue by communicative intent

A **shot recipe** is a named, reusable scene layout: what it communicates, the layout
skeleton, the entrance/exit beats, and when to reach for it. This catalogue is derived from
124 named recipe cards, regrouped by *what the shot is trying to say* rather than by the
technique used.

Recipes are **skeletons, not skins.** Inherit the structure, motion grammar, rhythm and
tuned parameters. Re-skin fonts, typography, colour and materials to the product's own
design system. See `../theming/brand-kit-structure.md`.

## Files

| File | Intent | Answers |
|---|---|---|
| `reveal.md` | reveal / establish | "here it is" — openings, in-place reveals, assembly |
| `sequence.md` | sequence / process | "this happens, then this" — order, flow, timelines |
| `compare-contrast.md` | compare / contrast | "before vs after", "A vs B", "same thing, new skin" |
| `quantify.md` | quantify | "here is the number" — charts, gauges, counts |
| `hierarchy-enumerate.md` | hierarchy / enumerate | "there are many of these" — lists, grids, walls, cycles |
| `focus-callout.md` | focus / callout | "look at this one" — spotlights, reticles, impacts |
| `rhythm-density.md` | rhythm / density | "a lot is happening" — cuts, interrupts, time manipulation |
| `close-recap.md` | close / recap | "and that is us" — outros, lockups, recaps |
| `camera-and-depth.md` | camera / depth | how the camera moves through a flat page |

## How to pick

1. **Write the sentence the shot must say.** One sentence, one shot.
2. **Pick the intent file** from the table above.
3. **Pick one recipe** from that file. If two fit, pick the one whose *exit* hands off
   cleanly to the next shot.
4. **Budget the holds before you animate anything.** Every recipe has a rest budget; the
   first version of a film is almost always too fast.
5. **Check the per-film caps.** One animation technique is the protagonist **only once in
   the whole film**.

## Rules that apply to every recipe

**Content**
- One shot, one motion. After the key information lands, the shot breathes.
- One protagonist per shot, with a complete action arc. A group dance is not a shot.
- The same asset or the same information appears **once**. Duplicates are deleted.
- Filter cuts by asking: *what new information does this shot give?*
- Every shot's visual language comes from the product's design system, never from an
  unrelated "promo skin".

**Timing**
- Information-carrying elements rest **≥1s** before the cut.
- A brand wordmark settles and holds a **full 1 second**.
- Batch motion leaves **0.5s of stillness** at the tail.
- An opening subject's action arc gets a **full 3 seconds**.
- Pre-budget hold and rest frames when laying out the timeline, not after.
- Default the first version **one notch slower**. Historical feedback on pacing has only ever
  been "slower / hold".

**Motion quality**
- Sense of speed comes from **acceleration**, not uniform fast motion. Uniform motion reads
  as a cheap slideshow.
- Batch entrances rely on the motion itself, not per-item glow. Mass glint and bloom are
  cheap; one high-quality light effect is fine.
- Any retained light effect is **clipped to its host's corner radius**. Light spilling past
  a rounded corner is a classic source of cheapness.
- Fly-in destinations are **real slots in the layout**. Elements never float above the page.

**Determinism**
- No `Date.now()`, no `Math.random()`. All pseudo-randomness is fixed-seed (mulberry32 or a
  hash), with the seed derived from an index. Every frame must reproduce.

**Text**
- Text meant to be read: **≥5% of frame height** (≥56px at 1080p, 60px recommended).
  Auxiliary: ≥3% (≥32px). Measure pixels on rendered frames, not `fontSize` in code.
- See `../typography/legibility-budget.md`.

**Review**
- Render and inspect frames yourself before delivery. Never hand the first review to
  someone else.

## Recipe index (all 124)

| Recipe | Intent file |
|---|---|
| assemble-then-type-flyin | reveal |
| aurora-bloom-bg-flip | reveal |
| basic-3d-scene | sequence |
| beat-cut-moves | rhythm-density |
| beat-step-list-theme-cycle | compare-contrast |
| before-after-slider-scrub | compare-contrast |
| bezier-source-converge-merge | sequence |
| bottom-push-stack-wipe | rhythm-density |
| brace-expand | focus-callout |
| brand-frame-snap | compare-contrast |
| brand-ink-open | reveal |
| blur-slide | reveal |
| canvas-materialize-moves | sequence |
| card-flip-reveal | compare-contrast |
| card-flock-tumble | close-recap |
| card-stack | hierarchy-enumerate |
| carousel-3d | hierarchy-enumerate |
| chart-live-moves | quantify |
| chip-grid-single-select-blackout | hierarchy-enumerate |
| circle-match-iris | compare-contrast |
| cloner-depth-echo | hierarchy-enumerate |
| collab-cursor-moves | focus-callout |
| countdown-arc-scatter | quantify |
| crane-rise-reveal | reveal |
| crash-zoom-punch | focus-callout |
| cursor-flyover | sequence |
| dataviz-landscape-open | reveal |
| deck-deal-flyin | hierarchy-enumerate |
| depth-layer-moves | camera-and-depth |
| doc-park-left-pill-deal | sequence |
| document-typewriter-reveal | sequence |
| draw-svg-trace | reveal |
| element-body-moves | focus-callout |
| flying-words | reveal |
| fracture | reveal |
| fui-hud-moves | focus-callout |
| gauge-readout-moves | quantify |
| glass-pill-dictation-typing | focus-callout |
| glitch-cycle | focus-callout |
| glow-flyline-moves | quantify |
| gradient-transition | reveal |
| gradient-word-sweep | focus-callout |
| grain-dissolve | close-recap |
| graze-face-tour | camera-and-depth |
| hashtag-to-pill-materialize | sequence |
| icon-field-colorize | reveal |
| icon-performance-moves | focus-callout |
| impact-feedback | focus-callout |
| integration-hub-map | sequence |
| lead-word-zoom-assemble | reveal |
| letterspace-materialize | reveal |
| light-play-moves | focus-callout |
| line-carry-transition | sequence |
| list-reveal | sequence |
| list-stack-press | sequence |
| logo-shrink-wordmark-lockup | close-recap |
| magician-card-flourish | reveal |
| marker-underline-title | focus-callout |
| mosaic-reframe | hierarchy-enumerate |
| neon-frame-forerun | reveal |
| neon-frame-orbit-drop | reveal |
| neon-triple-marquee | close-recap |
| orbit-ring-title-open | reveal |
| outro-group-photo-launch | close-recap |
| outline-word-fill | focus-callout |
| overhead-camera-moves | camera-and-depth |
| page-turn-transitions | rhythm-density |
| page-waterfall-wall | hierarchy-enumerate |
| panel-grid-moves | hierarchy-enumerate |
| paper-title-card | rhythm-density |
| picker-carousel-feature-cycle | hierarchy-enumerate |
| pill-chip-slot-cycle-handled | hierarchy-enumerate |
| pill-slot-cycle | hierarchy-enumerate |
| print-texture-transitions | rhythm-density |
| product-card-progressive-assemble | sequence |
| quad-split-parallel-scenes | hierarchy-enumerate |
| radial-ripple-phone-chips | hierarchy-enumerate |
| radial-wave | quantify |
| research-card-stack-scroll | hierarchy-enumerate |
| rhythm-interrupt-moves | rhythm-density |
| riso-print-hits | focus-callout |
| row-embed | sequence |
| sakuga-timing-shift | rhythm-density |
| scan-bracket-sweep | focus-callout |
| scanline-annotate-focus | focus-callout |
| scanline-assemble-flyin | reveal |
| scroll-brake-moves | sequence |
| segmented-thumb-hero | focus-callout |
| shot-transitions | rhythm-density |
| slam-entrance-moves | focus-callout |
| space-camera-moves | camera-and-depth |
| speed-ramp-freeze | rhythm-density |
| spotlight-hero-card | reveal |
| spotlight-sweep-moves | focus-callout |
| steep-tilt-glide | camera-and-depth |
| stroke-segment-build | reveal |
| tear-streak-transitions | rhythm-density |
| tension-camera-moves | camera-and-depth |
| terminal-3d | sequence |
| text-as-mask | reveal |
| text-column-converge | close-recap |
| theme-switch-moves | compare-contrast |
| timeline-travel | sequence |
| title-demote-to-label | rhythm-density |
| trailer-grammar-moves | rhythm-density |
| transition-hidden-cut | rhythm-density |
| transition-travel | rhythm-density |
| type-and-filter | sequence |
| type-assembly-moves | reveal |
| type-entrance-moves | reveal |
| type-rhythm-sync | rhythm-density |
| typewriter-moves | reveal |
| ui-strip-away-outro | close-recap |
| ui-to-brand-morph | close-recap |
| value-stagger-gradient | quantify |
| vertical-word-roll-blur-cycle | hierarchy-enumerate |
| voice-waveform-live | focus-callout |
| wall-reveal-moves | hierarchy-enumerate |
| white-flash-logo-simplify-cut | close-recap |
| wipe-transitions | rhythm-density |
| word-relay-filmstrip | hierarchy-enumerate |
| word-relay-geometry | hierarchy-enumerate |
| autolayout-gap-dial | hierarchy-enumerate |
| avatar-bracket-carousel | hierarchy-enumerate |

## A note on provenance

These recipes were written by their source project as **prose technique cards** — intent,
motion core, parameter tables, known pitfalls — not as code. The source project states that
every implementation was written from scratch after studying publicly released films and
open-source project pages; no footage, screenshots, art assets or brand elements are
included. Some cards are annotated with a research-provenance note. Treat every parameter
here as a **tuned starting point**, re-verify against real material.

## Source

Derived from `Vincentwei1021/video-shotcraft` — `references/shots/**/*.md` (124 cards),
`SKILL.md`, `references/aesthetic-rules.md` (Apache-2.0). Fetched 2026-12-07.
Prose guidance only; no code vendored.
