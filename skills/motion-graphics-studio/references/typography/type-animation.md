# Type animation

Numbers below are tuned starting points at **30fps**, expressed in frames (`f`).
1f = 33ms. Convert with `ms = f × 33.3`.

## The default reveal: blur-slide

Use this for almost every title/subtitle pair. It is the "professional but not showy"
default; reach for anything else only when the content earns it.

One progress value `p = ramp(frame, start, dur, easeOutQuint)` drives **all three channels**:

```
opacity    = p
translateY = (1 − p) · dy
blur       = (1 − p) · B
```

Reference values:

| Element | Size | `dy` | `B` | Word stagger | Per-word duration |
|---|---|---|---|---|---|
| Main title (3 words) | 170px serif | 64px (≈0.38em) | 18px | 4f | 22f |
| Hero word | 170px | 64px | 18px | — | 30f |
| Subtitle (9 words) | 46px sans | 26px | 9px | 2.4f | 20f |

Rules that make it read as designed:

- **Hierarchy comes from amplitude, not duration.** The subtitle uses smaller `dy` and `B`
  but nearly the same duration. Same curve, different magnitude.
- **The subtitle starts before the title finishes** — overlap by ~26f. Queued reveals read
  as two beats; overlapping reveals read as one sentence.
- **Split by word, not by character.** Word gap via `gap: 0.32em`, not literal spaces.
- **Word stagger sweet spot: 3–4f.** Below 2f there is no stagger; above 8f the viewer
  starts counting words.
- **Blur beyond ~12% of font size turns mid-frames into colour blocks.** Scale `B` with the
  font size, never use one global blur.
- **Title and subtitle must differ by ≥2× in size** or the pair reads as one mushy block.

### Character-level variant

Per-character stagger of **1–2f** reads as "the whole line de-blurs together"; ≥3f reads as
a typewriter. Keep the per-glyph duration long (27–32f) and let the stagger be the only
variable.

A two-channel split gives a nicer settle: **translate finishes in the first third, blur
finishes over the full duration.** The word stops, then keeps focusing — it reads as
"landed and still sharpening".

```
blur       = (1 − p) · fontSize / 6      over the full duration
translateY = (1 − p) · fontSize · 0.22   over the first 1/3 only
```

## Stagger and duration reference

| Granularity | Stagger | Notes |
|---|---|---|
| Character | 1–2f | "whole line at once" feel |
| Character (typewriter-ish) | ≥3f | reads as typing |
| Word | 3–4f (2.4f for small text) | default |
| Word (heavy, big type) | 4–6f | |
| Line | 60–100ms | |
| List item | 8–12f | window = 2–2.4× stagger so 2–3 neighbours move at once |
| Card in a grid | 3–6f | |
| Card flip | 12f | ≤4 cards |

| Move | Duration |
|---|---|
| Per-word reveal | 20–30f |
| Per-character reveal | 27–32f |
| Glyph rise (mask) | ~10–16f per glyph |
| Whole-title settle | ≤800ms total |
| Emphasis stroke / underline | 8–12f |
| Colour change | 4–10f |
| Title → label demotion | 26f |
| Glyph drop with bounce | ~24f fall + 2 bounces |

## Split-text rise (the mask-rise default)

Each glyph translates `115% → 0` inside an overflow-hidden box, with **10% overshoot**,
delay `i × 2f`.

- The overshoot is the point. 6% was measurable but not perceptible; 10% reads.
- One curve, one direction, no per-glyph rotation. This is the "universal default" title
  entrance — use it unless the shot needs something else.
- **Title-entrance techniques: ≤2 per film.** A third entrance style is how a film starts
  to feel like a template pack.

## Named type-animation patterns

Each entry: what it does, the numbers, and the budget.

**Marker underline** — variable-width stroke under one keyword, widest mid-stroke, rough
edges, ~−0.1em below the text. Stroke **8–12f** (10f typical; 14f reads slow; under 6f you
cannot see the pen direction). **Must rise left-low to right-high following an italic
slant** — drawing it the wrong way is instantly fake. Starts 4–8f *after* the title settles.

**Outline → fill** — outline word at **500 weight** (700+ reads as a balloon), 2px stroke,
shrinks from 3.2× to 1× in **11f only**. Stroke pre-heats, then the solid fill arrives by
**frame comparison** (`lit = frame >= F ? 1 : 0`) — any sweep longer than 3f demotes the hit
to a beautification animation. 8f flash + 14f shock ring. 90f total with a 36f hold.

**Word slot cycle (pill)** — a fixed sentence stem, with one word slot cycling.
**21f per beat: 8f swap + 13f rest**, 5–7 words. Exit `translateY 0 → −130` + blur `0 → 10`
with ease-in; enter `translateY 120 → 0` + blur `14 → 4 → 0` with ease-out cubic. The stem
must be **absolutely positioned** — a flex-centred stem reflows every time the pill width
changes. An invisible placeholder pill holds the slot width. Closing beat: last pill flies
up 7f ease-in, the conclusion lands from 90px below with `easeBack(1.4)` over 14f — the only
overshoot in the shot. Hold the complete sentence ≥45f.

**Vertical word roll** — 3 swaps, window ≈16f (~0.55s), 0.09 rest between. Easing is a
**blend: `0.7·outQuint + 0.3·outBack`**. Row height 44px, mask height 132px (three rows
visible, centre row constant). Distance-driven channels with `d = |i − p|`: blur `3d` (max
5px, vertical only), opacity `1 − 0.65d` for `d<1`, colour mixes toward accent by
`clamp01(1 − 2.4d)` so **only the settled moment is accent**. Stem and reel must be identical
size and weight.

**Typewriter with error-retype** — three speed tiers that must be *perceptibly* different:
type 2f/char → pause 16f (cursor blinks twice) → delete 1.5f/char → retype 1.5f/char with no
hesitation. Equal-speed retype reads as a bug. Cursor solid while typing, blinks only while
hesitating, removed at the end. Fixed-width per-character slots. ≥50f rest. **≤1 per film.**

**Title demote to label** — one continuous tween, **26f** asymmetric in-out
`bezier(0.6, 0, 0.18, 1)`, scale 1 → 0.22 and position centre → top-left on the same curve,
`transform-origin: left middle`. The title stands ≥18f first. Content starts growing 12f
into the demotion — no dead air.

**Lead-word zoom assemble** — the first word fills the frame at 2.3×, pushes in 6% during a
12f hold, then **one curve** does both the shrink and the left-slide:
`scale` on `cubic-bezier(.5,0,.05,1)`, `translate` on the same curve.
**Transform-origin must be (lead-word centre %, baseline px)** — measure the baseline with a
zero-size inline-block ruler, never estimate from `lineHeight`. Later words are *pushed in*
from `0.5em` to the right (`cubic-bezier(.22,.8,.36,1)`, 12f, 4f stagger, 6f delay) with only
a **2f fade** — more than 6f reads as "floating up" rather than "shoved into a slot".

**Glyph drop physics** — glyph `i` starts at `4 + 36·(1 − (1 − i/(n−1))^1.5)` (first and last
fixed at 4f / 40f, gaps densifying). Fall: `y = −DROP + DROP·(t/24)²` (gravity), then bounce
**30%**, then **9%**. Two bounces is the "elastic but not silly" sweet spot; three reads as
jelly. Each glyph lands rotated to a seeded ±6° and holds. Final beat: all rotate to 0 and
scale `1.06 → 1` over 6f. ≥20f rest.

**Paper title card (letterpress)** — word `i` delay `4 + i·4`, 9f each,
`bezier(0.2, 0.75, 0.3, 1)`, scale `1.28 → 1` + blur `7px → 0` + opacity. Exactly one accent
word per sentence (italic + accent). Underline `scaleX 0 → 1` over 16→34f, 220×6px.
**All title cards in the film run 50–55f (≈1.8s).** 8f fade out at the tail. Mono subline and
digit roll must settle before the card fades.

**Text column converge** — left word's left edge and right word's right edge pinned to equal
screen margins; word swaps are pure hard cuts with **uneven** dwell (16/12/9/8/7/8/10/12f);
**zero contraction during rotation**; one single converge ~10f after the last word settles,
36f ease-in-out cubic. Compute the converge end from the monospace advance
(`0.6em + letterSpacing`) × chars so the two words bite with exactly one space.

**Weight pump (beat-bound)** — `env = (1 − t/D)^0.8`, `fontWeight = 250 + 650·env` on a
variable font, per-glyph decay 9f at centre → 13f at edges. **Lay out the slots at the
heaviest weight (900)** so the line never reflows. At 128 BPM a beat is 14f, and beat spacing
must exceed the longest decay window. Strongly sound-dependent.

**Karaoke fill (voice-bound)** — per-word `[start, end]` frame intervals taken from the
narration timing table, **never evenly distributed**; 4–10f breath gaps between words; soft
edge mask `linear-gradient(90deg, #000 e−4%, transparent e+4%)` with `e = p·108 − 4`.
Active word in accent, settles to main ink after 10f. Underline **8px** rounded (4px is
invisible at 1080p thumbnails). ≤6 words per screen.

**Brace expand** — a pair of `{}` hard-cuts in at 0.4× with inner edges touching, rests 8f,
then springs open (`damping 14 / stiffness 130`: ~8f to position, ~11f to a ~9% overshoot
peak, ~24f to settle). **The text reveal width is `2x`, strictly bound to the brace inner
edges** — clip only crops, never scales. Tracking relaxes −0.05em → −0.03em over 40–64f.
Everything absolutely positioned; a flex layout reflows every frame.

**Glitch cycle** — one fixed-width slot, characters swapped not added/removed. Per-phrase
38f. Glitch probability keyframes `[1, 0, 0, 0.1, 0, 0, 1]` over phrase progress (1.0 at both
ends, a 0.1 twitch at the midpoint); the last phrase uses `[1, 0, 0, 0.1, 0, 0, 0]`. Re-roll
every 2 frames. **One noise variable `g` drives character swap, row jitter and RGB split
simultaneously** so the three never fight. `g > 0.25` adds a tear band; `g > 0.45` adds
pixel-block ghosts. Phrases must have similar character counts.

**Gradient word sweep (charge)** — sweep **15–20f** (over 28f reads as a progress bar).
Wavefront band ≈34% of word width, brightest at the front. Steady glow layers at opacity
0.55 / 0.55 / 0.62 / 0.72 — 0.75–0.95 was rejected as too strong. **No following sparkle or
light-dot during the fill.** Blurred glow layers must live in a box expanded **90px on all
sides**, or the blur clips into a rectangular "box glow".

**Word relay (filmstrip)** — left column of equal-height cards, **stepped**: completely still
except an 18f asymmetric in-out scroll of exactly one card height at each word change. Depth
by distance: neighbours dimmed `0.68·dist`, scaled 0.94, blurred ≤3px. Right column: noun
constant, verb relayed **in place** — old word greys 10f then exits upward over 8f, new word
rises letter-by-letter from the mask's lower edge starting +7f (1.2f stagger, 16f per letter).
**No cross-fade overlap.** Word block centre must align pixel-exactly with the current card's
midpoint.

**Countdown arc scatter** — 9 equal numbers on one circle, tangential placement, tabular
numerals. Sweep: 5f reverse anticipation, then spring 99° → 0° (`damping 12 / stiffness 60`).
The hero number lifts off 2f before settle and travels 20f asymmetric in-out into the title's
first-character slot (fixed 0.6em slot width) while growing. The other 8 defocus-fade **in
place** (no displacement) 4f before the hero moves.

**Flying words (background only)** — 22 keywords on a golden-angle layout, `z` from −1750 to
+800px. Life curve opacity `[0, 1, 0.5, 0.2, 0]` at `[0, 0.25, 0.6, 0.85, 1]`. Near-end
defocus for `u > 0.86`. Cycle count must be an integer for a seamless loop. The mid-life 0.5
opacity exists to yield to the foreground — this is a background layer, never the subject.

## Budgets (per film)

| Technique | Cap |
|---|---|
| Title-entrance styles | ≤2 |
| Typewriter / error-retype | ≤1 |
| Glitch or tear effects | ≤1 |
| Weight pump / karaoke | ≤1 each, sound-bound |
| Marker underline | ≤2 |
| Highlight/sweep light effects | 1 per shot, protagonist only |

## Non-negotiables

- **Titles stay stable while being read.** Once a title has landed, it does not drift, breathe
  or re-animate.
- **Do not apply one reveal effect to every scene.** Reveal style is a per-scene decision.
- After key information lands, **breathe**: information-carrying elements rest **≥1s** before
  the cut; a brand wordmark holds a full **1 second**.
- Every title card in the film runs the **same duration** (50–55f) so pacing is predictable.
- Deterministic randomness only — seeded PRNG (mulberry32/hash) keyed by index. Never
  `Date.now()` or `Math.random()`.

## Source

Derived from `Vincentwei1021/video-shotcraft` — `references/shots/typography/*.md` (22 cards),
`references/shots/ui-entrance/list-reveal.md`, `references/shots/outro/*.md`,
`references/aesthetic-rules.md` (R1, R3, Q11), `SKILL.md` (Apache-2.0); stagger/duration
bands cross-checked against `iart-ai/kinetic-typography-skills` (MIT). Fetched 2026-12-07.
Prose guidance only; no code vendored.
