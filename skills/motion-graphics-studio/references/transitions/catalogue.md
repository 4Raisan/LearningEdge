# Transition catalogue

All timings at **30fps** in frames (`f`). 1f ≈ 33ms. Every entry: what it does, the beats,
and when to reach for it.

Transitions are grouped into four families. Pick the family first, then the member.

| Family | Idea | Members |
|---|---|---|
| **Camera handoff** | the camera moves from A to B | flash-cut, whip-pan, mask-wipe / portal |
| **Hidden cut** | a hard cut hidden inside 1–3 frames of occlusion, impact or light | invisible-cut, versus-slam, light-leak-burn |
| **Spatial travel** | the camera passes through an element that belongs to the content | letterform zoom |
| **Medium / block** | the page itself is a physical object | blinds-slice, barn-door-split, ink-bleed-reveal, glitch-displace, bottom-push, card-flip, card-flock, circle-match iris, gradient morph, line carry, mosaic reframe, white-flash simplify |

---

## Camera handoff

### Flash cut
- **Beats:** 5f each side of the cut point; a white flash covers only the hard cut.
- **Use when:** you want a cut to feel like a camera shutter, not a dissolve. The flash must
  cover the swap and nothing else — it is not decoration.
- **Budget:** flash cuts are cheap; keep them off the "big slam" list unless the frame shakes.

### Whip pan
- **Beats:** hold ≥20f at the start → first **70% of the distance in 30% of the time**
  (peak ≈300px/f) → last 30% of the distance on a long ease-out tail (~48f).
- **Implementation:** one continuous velocity curve (3f ramp + exponential decay) integrated
  to displacement. **Never piecewise ease-outs** — the velocity discontinuity is visible.
- **Motion blur:** directional, `sd ≈ 0.085 × speed`, capped 64px, **only during the whip**.
- **Use when:** two shots can be stitched on the same horizontal line and the energy gap is
  large.
- **Pitfalls:** peak speed must reach ≥300px/f or the blur does not hide the swap. A tail
  longer than 60f steals the next shot's entrance.

### Mask wipe / portal wipe
- **Beats:** target card lifts −10px / 1.03× as anticipation, neighbours dim → window grows
  **40f** on `bezier(0.7, 0, 0.3, 1)`, inner scene grows from ≈0.42 to 1 on the same `t` →
  card face fades within the first ~28% of travel (`opacity = 1 − t·3.6`) → 8f soft stop →
  rest ≥30f.
- **Depth:** **only 2 parallax layers inside** (far panel 0.08 + near cards 0.3). No blur.
- **Use when:** the next shot is "inside" a card or panel that already exists on screen.

---

## Hidden cut

### Invisible cut (foreground wipe)
- **Beats:** an out-of-focus foreground object — solid core 2600px + 340px soft edge each
  side, 3280px total — sweeps right→left over **14f** on `bezier(0.3, 0, 0.7, 1)`. The cut
  point is the frame where the solid core covers the full width. Foreground casts a 640px
  soft shadow `0 → 0.38 → 0.5`.
- **"One take" illusion:** a continuous slow pan (+40 → −40px) runs *through* the cut; A is
  dragged left 28px with ease-in before, B settles from the right 28px over 14f ease-out.
- **Use when:** you want two shots to read as a single continuous take.

### Versus slam
- **Beats:** a clip-path polygon slanted ~78°; two halves rush in from ±1240px with ease-in
  cubic over **10f**, horizontal motion blur capped 36px. On the impact frame, three things
  fire **on the same frame**: paper-white flash `0.85 → 0` over 3f, shake `16px · e^(−t/1.7)`
  over ~5f, and the stamp spring (`damping 12 / stiffness 260`) scaling `1.9 → 1`. Plus an
  impact ring 16f and 12 radial speed lines 7f.
- **Use when:** a confrontation, a versus, a "two things collide" beat.
- **Budget:** counts as a whole-frame impact — see the big-slam budget below.

### Light-leak burn
- **Beats:** three radial-gradient ellipses elongated 1.35:1 and rotated −34°, long radii
  3000 / 2300 / 1700px, screen blend, **no blur filter**. Sweeps **71f**. Intensity envelope:
  ease-in `t²` over 28f → peak frame hides the cut → ease-out 43f.
- **At peak:** +40% full-screen warm overlay, a near-white hot core (`opacity = intensity³`),
  and the page filter goes **brightness +85%, contrast −50%, saturate −25%**. Old titles fade
  to ~25%.
- **Use when:** a warm, filmic scene change with no geometric logic available.
- **Budget:** light-leak-burn + medium-metaphor transitions ≤2 combined per film.

---

## Spatial travel

### Letterform zoom (through the glyph)
- **Beats:** cover = white background + black 900-weight glyph as a mask; transform-origin at
  the **stroke centre**. `scale = 30^u`, `u` over **52f** on `bezier(0.6, 0, 0.85, 0.5)`,
  preceded by 26–34f of pre-push with 2% anticipation. `ZOOM_MAX` is sized so the hole fills
  the frame.
- **Inside the hole:** show only light, not text, until mid-push; content fades in from 18px
  defocus over 64–90f. Cover opacity goes 1 → 0 for `scale ∈ [14, 26]`. Blur 0 → 20px divided
  by scale. 4 ghost layers at 0.8–3.2f earlier give the radial zoom trail.
- **The page** pushes only `1 → 1.08` plus a 28px left drift over 0–100f; at takeover it gets
  a +12% brightness flash.
- **Use when:** a chapter title is already on screen and the next shot is "inside" it.
- **Pitfall:** the origin must be inside a **solid stroke**. An origin in a counter (the hole
  in an O) shows the background colour after the zoom.

---

## Medium / block

### Blinds slice (geometric wipe)
- **Beats:** 12 blades, 160px wide, real 3D (front = A slice, back = B slice pre-rotated
  180°, backface hidden), shared 1900px perspective, `rotateY 0 → 180°`. Wave starts at f24;
  blade `i` starts at `24 + 28·(i/11)^0.78` (interval 3.4f → 2.1f, accelerating). Each blade
  is a spring: `damping 13 / stiffness 75` (~13f to 180°, ~5° overshoot).
- **Lighting:** face darkening `0.5·sin θ`, a ~35° screen highlight, a 2px lit edge ∝ `sin θ`.
  Dark slot `#1d1712 → #120d0a`. Unmount only after the last blade settles
  (`|θ − 180°| < 0.3°` for 4 consecutive frames, ~f80). Rest ≥40–50f after.
- **Use when:** neither page moves and you need a generic, content-independent handover.
- **Budget:** geometric wipes ≤2 per film. **The wipe boundary must carry a bright line or
  highlight** — an unlit boundary reads as a bug.

### Barn-door split (page turn)
- **Beats:** two 960px overflow containers. A hairline bright seam draws from the midpoint
  up and down over 20–30f; the crack opens 0 → 16px ease-in over 30–40f; the halves slide out
  ∓1000px over **24f** on `bezier(0.42, 0, 0.8, 0.25)`; the new page rises `1.08 → 1` in a
  snappy 36f, starting 2f after the doors.
- **Lighting:** a 10px lit cut face on the inner edges + a 620px screen light wash near the
  seam. The doors cast **no** shadow into the gap.
- **Easing logic:** ease-in on the doors reads as "making way"; ease-out reads as "pushed
  away". Choose deliberately.
- **Use when:** a chapter-level page change. Both pages need ≥30f still establish/settle.
- **Budget:** block transitions ≤2 per film.

### Ink-bleed reveal (print texture)
- **Beats:** SVG mask = white circle + `feTurbulence(fractalNoise, baseFrequency 0.02,
  octaves 3, fixed seed)` + `feDisplacementMap scale 60 → 160` growing with frames. Radius
  `[20, 98f] → [0, 1450px]` on `Easing.out(quad)` × `(1 + 0.08·sin(0.32f)·env)`.
- **Ink edge:** two mask circles lead the new scene by 20–42px (outer 0.42 opacity + 3.2px
  feather, inner 0.86 + 1px feather), plus a +110px heavy-feather wet halo at 0.12. New scene
  scales `1.035 → 1` inside the mask.
- **Critical:** **remove the SVG mask once the bleed completes (~f100).** `feTurbulence` has
  sub-pixel jitter and would never truly rest. Rest ≥30f.
- **Use when:** a paper-and-ink aesthetic wants a medium-metaphor scene change.

### Glitch displace (tear streak)
- **Beats:** 16 unequal horizontal bands (outer clip + inner whole-page translateY
  alignment); each band's `translateX` driven by a seeded hash `h(i·31 + f·7)`, ±70px.
  Two-colour silhouette ghosting ±12px (accent-colour monochrome copies, screen blend, only on
  heavily displaced bands). Energy distribution ~20% static / 30% full amplitude / rest light.
- **Envelope:** 44–47f out-cubic rise → plateau → 54–60f linear decay. Hard cut to B at **f54**,
  hidden inside full-amplitude shake; settles by f60. Cut cover: f54 exposure 1.28, f55 1.12,
  plus a 1.6% full-screen impact scale over 6f. Two thin ±12px bands at f30–31 act as a
  precursor.
- **Critical:** bands, ghosts, scanlines and filters must be **conditionally unmounted from
  f60**. `opacity: 0` does not count as removed.
- **Bands, never fragments.** Three fragment-style variants (vertical-bar drop,
  pixel-dissolve, brick-block) were tried and rejected.
- **Use when:** digital-fault or rupture semantics, at high energy.

### Bottom push (chapter stack)
- **Beats:** each chapter is a full-screen layer; `translateY` goes `+1080 → 0` while the old
  chapter is pushed to `−1080`, **strictly synchronised**. Push easing is a heavy ease-out
  `cubic-bezier(0.12, 0.9, 0.2, 1)`, **26f** (~12f to 95%). A 56px gradient seam shadow on
  the new chapter's top edge (0.42 → transparent) plus a 2px lit edge.
- **Rhythm:** push interval ~44f; in-chapter animation starts 12f after the push begins (95%
  landed). 2–4 consecutive pushes. **Direction must be uniform for the whole film.** In-chapter
  total stay ~44f (under 25f is too short).
- **Use when:** a multi-chapter film where each chapter is one selling point on its own
  saturated background.

### Card flip reveal
- **Beats:** perspective 1600px + `preserve-3d`, both faces `backface-hidden`, back
  pre-rotated 180°. Flip in three segments: **4f anticipation** (−10° ease-out) → **16f**
  `bezier(0.55, 0, 0.3, 1)` to 194° (14° overshoot) → spring (`damping 15`) back to 180°.
  `translateZ` lift 60px on a sin envelope.
- **Lighting:** face darkened by `(1 − |cos θ|)` (dark side 0.55, bright side 0.4), a narrow
  lit band sweeping left→right between 56° and 124°, peaking at 90°.
- **Stagger:** 12f per card, ≤4 cards. Final card rests ≥40f.
- **Back face content:** one large number (150–170px) + one label line + at most one
  comparison bar.
- **Use when:** a "feature → result" pairing across a row of cards.

### Card flock tumble
- **Beats:** one Catmull-Rom spline through three keyframes (near-90° edge → mid → staircase
  stance), `Easing.out(cubic)`, ~44f. After landing, idle rotation `ry +0.34°/f`,
  `rx −0.1°/f`, `rz +0.05°/f` (14f quadratic ease-in) — **never stops**. Collapse 10f
  `Easing.in(quad)` into centre. Flash core on the same frame as the collapse (radial
  white-hot core + 12% full-screen micro-exposure, 6f exponential decay). **One** smoke ring
  (multiple rings were rejected), `feTurbulence` with three displacement sets, cream→pink→purple
  gradient, screen blend. Giant type slams in 4f after collapse, 14f snappy `1.22 → 1`, tracking
  `+0.06em → −0.025em`, 282px italic across ~80% of frame width.
- **Critical:** **zero blur throughout** — both motion blur and depth of field were rejected.
- **Use when:** the film's energy peak: a page group collapsing into one brand line.

### Circle-match iris
- **Beats:** the two scenes' circles must be **strictly concentric** — write the anchor
  centre as one constant set referenced by the avatar, the ripple, the clip-path circle, the
  new scene's ring and the dial. Two scale pulses `1 → 1.16` with two expanding rings (start
  18f / 30f, 22f each). Solid circle becomes a ring: radius `36 → 300`, stroke `72 → 44px`
  over 28f expo-out. Iris radius = ring outer edge + ease-in expansion `0 → 2400px` over 30f on
  `bezier(.62, 0, .32, 1)`. Old page scales `1.03 → 1.22` and dims to 0.45 over 34f ease-in.
  Sweep 60–118f to 87% on `bezier(.4, 0, .12, 1)` with the number counting in sync. 47f rest.
- **Critical:** the anchor must be a **true circle**. A rounded square reads as fake.
- **Use when:** the foreground has a circular element and the next shot has a circular
  subject — a match cut with a semantic anchor.

### Gradient morph (background only)
- **Beats:** three layers, one gradient type each (linear / radial / conic), one dominant at a
  time; crossfade window narrow (**12–14f**) with both layers moving inside it.
  Linear 0–68f, angle `18° → 198°`, three lightness stops (64 → 40 → 7) interpolated
  per-channel in HSL. Radial 56–132f, centre `(24%, 72%) → (68%, 38%)`, radius `48% → 80%`.
  Conic 118–200f, three-colour ring rotating `from 0 → 250°`.
- **Performance:** draw gradients on a **480×270 canvas and `scale(4)`** to fill the frame —
  upscaling softens naturally and cuts per-frame blur cost ~16×. Overlay grain to prevent
  banding. A scrim on the text side is required.
- **Use when:** a static typographic section needs a living background that stays out of the
  way.

### Line carry
- **Beats:** a 3840px-wide world container translates as the camera over 56–112f, moving
  1920px on `bezier(.65, 0, .35, 1)`. One polyline path (progress bar 648 + run-out + right
  angle + 720×480 rect frame, total 4944) with an evolving dasharray.
- **Critical:** during the pan, `drawn = 1144 + cam` so the line **grows at camera speed**;
  the pen head stays pinned at x ≈ 1480 (never leaves frame, never lags). 8px ink line, square
  caps, mitre corners. **Velocity continuity at every hand-off** — the progress bar eases to
  zero → 6f hold → run-out at zero speed at both ends → camera starts at zero speed → frame
  closes at zero speed.
- **The pen head is the only accent dot** (r=14 + halo), conditionally unmounted after the
  frame closes. Content inside the frame grows only after the frame closes (f136). ≥24f rest.
- **Use when:** two scenes have a graphic kinship (progress bar → card frame, underline →
  chart axis). **≤1 per film**, and the line must be a natural extension of an element that
  already exists.

### Mosaic reframe
- **Beats:** three layouts hard-coded as native 1920×1080 coordinate tables (A = 4×3 grid,
  gap 24; B = 6×4 mosaic with the first tile at 3×2, gap 16; C = 300×372 portrait prints along
  a diagonal with `rot = −15° + i·3°`).
- **Critical:** each tile interpolates centre x/y, w/h and rot **independently** — never a
  whole-layer `transform: scale`. Position arrives first, w/h 2f later, rotation 4f later.
  Move curve `bezier(0.75, 0, 0.15, 1)`; A→B 26f per tile, B→C 30f. Lift envelope +3.5% scale
  with elevation 6 → 40. A segmented-control pill slides first (snappy 12f); tiles start 4f
  later (parent first, child follows). Stagger span A→B 10f, B→C 14f. Holds 30f / 36f / 34f.
- **Use when:** "the same content, several ways of looking at it" — portfolios, template
  libraries, galleries.

### White-flash logo simplify
- **Beats:** a liquid layer with four `background-clip:text` layers (iridescent base at
  `background-size: 300%` flowing 1.1%/frame, vertical volume, a chrome band at the waist, a
  diagonal highlight sweeping once over 6–34f). Charge 34–46f (brightness `1 → 1.7` +
  horizontal anamorphic flare). White-out 44–50f: radial white blob radius `80 → 1580px` on
  `t²` ease-in; 50–54f pure white hold; **scene swap at f50**. Exposure recovery 54–76f
  quint-out. The flat wordmark does only `1.03 → 1` focus (52–78f, snappy).
- **Critical:** both versions must be the **same size and position**. Highlights must be
  clipped into the glyph shape.
- **Use when:** a brand section goes from an ornate rendition to a clean, official wordmark.

---

## The big-slam budget

Whole-frame / camera-level impacts — full-frame scale pumps, screen shake, flash frames,
negative frames — are managed as **big slams**:

- **≤3 per film**, pinned to the strongest hits, **≥16 beats apart**.
- Everything else that lands on the beat acts **only on the protagonist element layer**.
- A beat-pump runs ≤4 beats per burst, **≤1 burst per film**.
- The counting unit is **one technique / set-piece use**, not its internal sub-events.

Beat-sync constrains **timing, not amplitude**. The moment you make every beat a full-frame
event, the film has no dynamic range left.

## Rest budgets (the numbers people forget)

| After a transition | Minimum rest |
|---|---|
| Any transition, general | ≥24f |
| Geometric wipe / blinds | ≥40–50f |
| Ink bleed | ≥30f |
| Iris / circle match | ≥47f |
| Card flip (final card) | ≥40f |
| Information-carrying element before a cut | ≥1s (30f) |
| Brand wordmark settle | **1 full second** |
| Batch-motion tail | 0.5s stillness |

Pre-budget these frames when laying out the timeline. The first version of any film is
almost always too fast; every piece of historical feedback pointed to "slower / hold", never
once the reverse.

## Source

Derived from `Vincentwei1021/video-shotcraft` — `references/shots/transition/*.md` (15 cards)
and `references/aesthetic-rules.md` (R1, R3, R4, Q4) (Apache-2.0). Fetched 2026-12-07.
Prose guidance only; no code vendored. Card parameters were tuned on greyscale/placeholder
material in the source repo and are starting points, not production finals.
