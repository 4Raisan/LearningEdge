# Hierarchy / enumerate

Shots that answer **"there are many of these"** — lists, grids, walls, stacks and word
cycles. The risk in this family is monotony: many similar things entering in a uniform way.

Timings at 30fps in frames (`f`).

## The rule for this whole family

**Uniform motion reads as a cheap slideshow.** Every entrance here needs non-linear easing
**and** non-uniform stagger, and batch entrances must rely on the motion itself — not
per-item glow. Where the source catalogue used a physical metaphor (a deck being dealt), the
acceleration follows that metaphor. After the batch lands, leave **0.5s of stillness**.

---

## Stacks and decks

### card-stack
**Says:** we have a set.
**Skeleton:** 9 template cards spring up from below the frame and stack; then the stack fans.
**Beats:** cards enter one at a time with springs, landing faster and faster → once all are
down, the whole stack fans out in one smooth motion, each card offset 6.5° and 138px →
the centre card is drawn out last.
**Pick this when:** you need to say "there is a group of these" — template libraries, plan
lists, card walls. 5s. The fan is one motion, not nine.

### deck-deal-flyin
**Says:** content keeps pouring in.
**Skeleton:** a physical deck in close-up on a dark graphite surface, then a full board in a
runway-style overhead view.
**Beats:** 0–36f deck close-up with a slow orbit, light spreads from the deck to the page
board → 36–~101f the cards are dealt into the grid with hard acceleration (a deck being
dealt) → the camera rises and tilts back with the deal → 108–150f full-board hold.
**Pick this when:** establishing information density — "a lot of content arrives". 5s. **A
rhythm-climb workhorse, not an opening shot.**

### research-card-stack-scroll
**Says:** it read a huge amount of material.
**Skeleton:** dark document cards flying in along a bottom-right axis, stacking at centre;
only the top card is fully rendered.
**Beats:** one card every **12f**, each landing with a 1-frame compression → cards below the
top blur and darken progressively by stack depth, showing only their title bar → a background
grid scrolls horizontally as a speed reference.
**Pick this when:** volume of processing — research, retrieval, batch tools. 4.8s. Steady
high frequency with no burst; the pressure is the point.

### cloner-depth-echo
**Says:** one becomes many.
**Skeleton:** one main card that instantly "photocopies" 7 translucent clones along a
diagonal into depth.
**Beats:** clones appear at once → a beat of stillness → all accelerate back into the
original and bounce on merge.
**Pick this when:** multi-copy, multi-tenant, scale or batch-processing claims. 4.6s. A
display-then-collapse shape.

---

## Rings, walls and grids

### carousel-3d
**Says:** a library, looping.
**Skeleton:** 8 cards on a true 3D ring; each card revolves around Y and billboards outward;
front and back faces share a texture with `backface-visibility: hidden`.
**Beats:** a steady base rotation with a stop every 45°; the front card lights up and the
caption beneath changes with it; the camera holds a shallow overhead angle.
**Pick this when:** portfolios, template libraries, integration lists — and any shot that
must loop seamlessly. 5.6s. Cards do flip to the back of the ring here; if you need cards to
always face the viewer with a title on top, use the 2D ellipse ring instead.

### page-waterfall-wall
**Says:** more pages than you can count.
**Skeleton:** real page screenshots cut into 3–4 columns on a 3D wall tilted back, columns
scrolling in opposite directions at different speeds.
**Beats:** continuous differential scroll with parallax and a slow push. 4–6s, infinitely
loopable.
**Pick this when:** breadth and volume. Real screenshots only — this shot is nothing without
them.

### wall-reveal-moves (2 variants)
**Says:** the wall is there; it lights up.
**Skeleton:** a bento grid or a full page, elements already in place.
**Beats:**
- *bento cell-by-cell* — cells light in place, no displacement.
- *blueprint trace* — outline lines draw the structure, then content appears in place.
**Pick this when:** the content is already in position and should **appear**, not arrive.
Complements the fly-in school. ~5s each.

### mosaic-reframe
**Says:** the same content, several ways of looking at it.
**Skeleton:** 12 tiles, three hard-coded layouts as native 1920×1080 coordinate tables —
A: 4×3 grid, gap 24; B: 6×4 mosaic with the first tile at 3×2, gap 16; C: 300×372 portrait
prints along a diagonal with `rot = −15° + i·3°`.
**Beats:** each tile interpolates centre x/y, w/h and rotation **independently** — never a
whole-layer `transform: scale`. Position arrives first, w/h 2f later, rotation 4f later.
Move curve `bezier(0.75, 0, 0.15, 1)`; A→B 26f per tile, B→C 30f. Lift envelope +3.5% scale
with elevation 6 → 40. A segmented-control pill slides first (12f); tiles start 4f later
(parent first, child follows). Stagger span A→B 10f, B→C 14f. Holds 30f / 36f / 34f.
**Pick this when:** layout capability is the selling point. 7.1s. Calm, continuous, no burst.

### panel-grid-moves
**Says:** one subject, three angles, at once.
**Skeleton:** three slanted comic panels (12° slant) cut from one full-screen shot.
**Beats:** 20f full-screen side shot → three cuts, one every 4f from top to bottom, each panel
hard-cutting in (5f, scale `1.07 → 1`, white flash) → the three panels are the same subject
at three camera positions (full / close / macro) → 29f hold, kept alive by the subject's own
motion (focus ring turning, aperture closing) → the last panel's slanted edge sweeps across
and eats the screen → ~50f poster hold.
**Details:** the seams are double lines — ink edge plus cream paper core, 18px total. Caption
boxes are cream with a 4px ink stroke and a 7px hard shadow, stamped in at −2°.
**Pick this when:** one product, multiple viewpoints, with a comic register. **The three
panels must be the same subject** — three different contents read as a bento layout, not
comic panels. ≤1 segment per film; the visual language is too distinctive to repeat.

### quad-split-parallel-scenes
**Says:** everything is happening at once.
**Skeleton:** a hard cut to a 2×2 grid; four quadrants each run their own micro-scene; a
light/dark/accent/light checkerboard of backgrounds, 8px seams, 20px rounded corners.
**Beats:** the **off-beat is the recipe**. Adjacent heavy events are 3–6f apart — never less
than 3f (that reads as simultaneous, which reads as stiff) and never more than 8f (density
dissolves). Example schedule: TL 6/11/16/21 then 44; TR 27/33 then a whip push at 37; BL
14/30/49; BR click 25, colour change 27, click 52, notification 56. Two typing cursors blink
on different periods (16f vs 14f + 5 phase). Everything settles by 62f, then a 28f hold on the
finished poster.
**Pick this when:** a montage peak — "many features, all at once". 3s. **Re-time the off-beat
table when you swap the content**; inheriting the old schedule turns it into four unrelated
videos. Two quadrants typing or popping at the same time is the most common failure — walk
it frame by frame and check no frame has two heavy events.

### radial-ripple-phone-chips
**Says:** this is the product, in one still.
**Skeleton:** a warm sand field; four concentric circles breathing out of phase like water
ripples; a phone mock in the centre with its feed auto-scrolling; white chips on both sides.
**Beats:** chips spring-pop in one after another and float. 5.6s.
**Pick this when:** a mobile product's "this is it" frame, or a feature list flanking the
device. Low energy with breath — the ripple undulation keeps it from going cold.

---

## Word cycles (enumerate in one sentence)

### pill-slot-cycle
**Says:** one sentence, many verbs.
**Skeleton:** a fixed sentence stem with a pill slot at the end.
**Beats:** **21f per beat: 8f swap + 13f rest**, 5–7 words. Exit `translateY 0 → −130` + blur
`0 → 10` (ease-in); enter `translateY 120 → 0` + blur `14 → 4 → 0` (ease-out cubic).
Closing beat: last pill flies up 7f ease-in, the conclusion lands from 90px below on
`easeBack(1.4)` over 14f — the only overshoot in the shot — then the whole line re-centres
over 26f. **≥45f hold on the complete sentence.**
**Pick this when:** feature enumeration where a bullet list would be slower and a character
roll would be meaningless. The most elegant solution to that problem. The stem must be
**absolutely positioned** — a flex-centred stem reflows on every width change.

### pill-chip-slot-cycle-handled
**Says:** "we handle ___ for you."
**Skeleton:** a white field, a sentence with a dark chip in the middle; ghost items above and
below the chip.
**Beats:** switch points at 0.25 / 0.47 / 0.69 of the shot, window 0.12 (~18f), `inOutCubic`
(both ends eased = wheel start and stop). Widths pre-measured from hidden spans
(`offsetWidth` + 74px padding); the chip width is interpolated per frame so the surrounding
text is pushed naturally. Ghost items at −38px and +58px sit at **0.13 opacity** and move at
**half-speed parallax**. Word-length ratio must stay within 2×.
**Pick this when:** a SaaS feature list compressed into one line. 5s.

### vertical-word-roll-blur-cycle
**Says:** "built for ___."
**Skeleton:** a sentence stem with a vertical reel at the end; three rows visible in a
132px mask, centre row constant.
**Beats:** 3 swaps, window 0.11 (~16f, ~0.55s), 0.09 rest between. Easing is a **blend**:
`0.7·outQuint + 0.3·outBack`. Channels are distance-driven by `d = |i − p|`: vertical blur
`3d` (max 5px), opacity `1 − 0.65d` for `d < 1`, colour mixing toward accent by
`clamp01(1 − 2.4d)` so **only the settled moment is accent**. Stem and reel must be identical
size and weight. Mask width fixed at 190px.
**Pick this when:** audience or use-case enumeration on a light background. 5s. A clean
three-beat with no peak.

### word-relay-filmstrip
**Says:** one subject, many capabilities.
**Skeleton:** a left column of equal-height page cards (940×530, gap 105) alternating
dark/light; a right column of large serif type in two lines — noun constant, verb relayed.
**Beats:** the column is **stepped**: completely still except an 18f asymmetric in-out scroll
of exactly one card height at each word change. Depth by distance: neighbours dimmed
`0.68·dist`, scaled 0.94, blurred ≤3px. The verb relays **in place**: the old word greys 10f
then exits upward over 8f; the new word rises letter-by-letter from the mask's lower edge
starting +7f (1.2f stagger, 16f per letter). **No cross-fade overlap.** The word block's
centre must align pixel-exactly with the current card's midpoint.
**Pick this when:** "frames / builds / ships" enumeration, portfolio flows, multi-scenario
tours. ~1.5–2s per word. Editorial register.

### word-relay-geometry
**Says:** three benefits, one world each.
**Skeleton:** three words, each with its own geometry behind it.
**Beats:** word 1 — a dashed circle (r 400, `dash 10 16`) plus a 120-tick counter-rotating
outer ring (r 452) entering over 22f from 0.4 with an extra 160° of braking rotation, and a
16-segment comet arc at 7.5°/frame (8× the ring's speed so the difference reads). Word 2 —
three solid circles (r 218) with `pathLength=1` trim growth at delays 0/6/12f, 22f each, then
spacing tightening 340 → 300 over 14f with rivet points at the intersections. Word 3 — no
geometry, but a chrome vertical gradient with a 100° sheen sweep over 24f, collapsing to
pure white over 12f with a glow pulse. Segments ≈60f each with 6f overlap; entrance 14f snappy
`1.06 → 1`; exit 10f `1 → 0.86`; outline→fill 18f with ±7% soft edge, outline kept at 0.2 as
a ghost.
**Pick this when:** a three-point benefit statement. 6s. Geometry sits at ~0.42 alpha — one
notch darker than the type.

### picker-carousel-feature-cycle
**Says:** pick one.
**Skeleton:** a mobile-style vertical picker; the focus pill never moves, the content passes
through it.
**Beats:** each item decelerates with a clear outQuint snap and then is **completely still**;
opacity, size and grey level are driven by distance from centre; on settle the pill does a
very slight `scaleY` breath. 5 beats at even spacing. 3.6s.
**Pick this when:** reading out feature or scenario names one by one, or showing a picker
control.

### chip-grid-single-select-blackout
**Says:** choose one, and here is what it costs.
**Skeleton:** five option chips in a 3+2 centred arrangement, with a price below.
**Beats:** chips fade in → on the selection frame, insert **one frame** of grey pressed state,
then within a few frames the chip goes ink-black with white text and a `1 → 1.04 → 1` rebound;
the other chips fade to 18% but **keep their positions** → the rest go to zero, the black chip
moves up and narrows, and the settled price rises below. 5.5s.
**Pick this when:** single-select, plan or tier selection, and price settlement. The single
grey frame is the only burst; everything else is contraction.

### autolayout-gap-dial
**Says:** change one number and the layout obeys.
**Skeleton:** a row of link blocks with a selection stroke and gap annotations.
**Beats:** selection enters → 10f pre-pull → 34f loosening (the badge number ticks and the
blocks are pushed apart in real time) → 20f held breath → spring rebound → settled hold.
**Pick this when:** design tools and low-code products — "change a parameter, the interface
follows". 5s. The pleasure is the lock between the number and the displacement.

### avatar-bracket-carousel
**Says:** one slot, many roles.
**Skeleton:** a sentence with a blank; four corner brackets fixed on the blank; an avatar
queue cycles vertically inside the brackets.
**Beats:** three spring swaps; avatars entering the frame grow and sharpen, those leaving
shrink, fade and blur by distance; the role label changes with them; on each swap the
brackets breathe 7%. 5.2s.
**Pick this when:** "your ___ agent" — capability enumeration where one position holds many
identities, personas or presets.

---

## Budgets for this family

| Recipe | Cap |
|---|---|
| panel-grid-moves | ≤1 segment per film |
| quad-split-parallel-scenes | one 3s burst; re-time the off-beat table if content changes |
| deck-deal-flyin | rhythm climb, not an opening |
| carousel-3d vs orbit-ring-title-open | pick one ring grammar per film |
| Word-cycle variants | ≤1 per film |

## Source

Derived from `Vincentwei1021/video-shotcraft` —
`references/shots/ui-entrance/{card-stack,deck-deal-flyin,research-card-stack-scroll,cloner-depth-echo,carousel-3d,page-waterfall-wall,wall-reveal-moves,radial-ripple-phone-chips,picker-carousel-feature-cycle,chip-grid-single-select-blackout,autolayout-gap-dial,avatar-bracket-carousel}.md`,
`references/shots/transition/mosaic-reframe.md`,
`references/shots/rhythm/{panel-grid-moves,quad-split-parallel-scenes}.md`,
`references/shots/typography/{pill-slot-cycle,pill-chip-slot-cycle-handled,vertical-word-roll-blur-cycle,word-relay-filmstrip,word-relay-geometry}.md`,
`references/aesthetic-rules.md` (R1, R2, R3, Q4) (Apache-2.0). Fetched 2026-12-07.
Prose guidance only; no code vendored.
