# Reveal / establish

Shots that answer **"here it is."** Openings, in-place reveals, and assembly. Every entry:
what it communicates, the layout skeleton, the beats, and when to pick it.

Timings at 30fps in frames (`f`).

---

### brand-ink-open
**Says:** the name, before any product appears. Quiet, ink-on-paper, with a full rest.
**Skeleton:** centred wordmark on a paper-toned field; a kicker line beneath; nothing else.
**Beats:** crosshair strokes draw (vertical 0→9f, horizontal 8→18f, fade out 24→34f) →
wordmark letterpresses per letter (delay `10 + i·3`, 12f each, scale `1.6 → 1` from
bottom-centre, blur `6px → 0`) → kicker types at 0.7f/char with a 2f-period accent cursor →
**full 1s hold** → exit: 7f float up 40px, shrink 12%, fade.
**Pick this when:** you need to establish the brand name before the product. Low energy on
purpose — it leaves headroom for the climb later. The 1s hold is a hard floor, not a
suggestion. (The crosshair must fade; a lingering crosshair fights the wordmark.)

### letterspace-materialize
**Says:** the wordmark *crystallises* — written by an invisible hand all at once.
**Skeleton:** a wide-tracked, thin, single-line wordmark over an atmospheric background;
the wordmark is the only moving thing.
**Beats:** ~15f still → ~50f continuous stroke draw → ≥30f still. All characters share **one**
progress value: same start frame, same end frame, `pathLength` normalised so different
stroke lengths finish together. Ease-in-out with a slightly faster middle.
**Pick this when:** a quiet, premium brand mark at the head or tail. Two constraints define
the effect: **continuous** (no mask segments — any mid-frame must look half-written) and
**synchronous** (per-character stagger reads as a typewriter, not a ritual). Needs hand-drawn
skeleton paths; a font outline is double-lined and draws differently. Wide tracking (~0.6em)
is the identity — below 0.3em use a plain draw-on.

### stroke-segment-build
**Says:** the title *develops* — unreadable fragments, then meaning lands.
**Skeleton:** a 4–6 letter word in single-line neon geometry on a dark wall, with a floor
reflection.
**Beats:** 12f dark field → ~60f of random segment ignition (intervals 9f → 3f, each segment
flickers on in 7f then holds at 0.58 brightness) → **14f breath with nothing new** → three
key segments land on three beats (7f / 6f / 6f) → reveal: all tubes `0.58 → 1`, a surge to
1.25 and back, whole word scales `1 → 1.02`, wall and floor light up → ≥2s hold with a 3.5%
slow push.
**Pick this when:** you want suspense before a product name or a big number. The first ~60%
of the shot must be genuinely unreadable — QA a mid frame and ask "can I guess it?" The
readability-key segments go **last**. Word must be one the audience already knows; an invented
word has no recognition moment. ≤1 per film.

### text-as-mask
**Says:** the word and the product are the same thing — the glyphs are a window.
**Skeleton:** an ultra-heavy title (470px / 900 weight, tracking −22, ~72% of frame width) cut
out of a bright stage; inside the strokes, a dark live product panel drifts.
**Beats:** mask wipes up from the baseline (16f) with a `1.04 → 1` settle → the product layer
inside drifts `+150 → −150px` over 78f while the glyphs stay still → 8f "inhale" (`1 → 0.965`)
→ 24f exponential push: the mask wrapper scales `0.965 → 46×`, interpolated in log space as
`t^1.8`, while the content layer counter-scales `1/S` so the product does not distort → the
product takes over the full frame → ≥30f hold.
**Pick this when:** a brand word or slogan and the product must share one frame, or as a
chapter card that hands off into the product. The transform-origin **must sit inside a solid
stroke** — an origin in a counter shows the background. Do not use alongside a letterform-zoom
transition; the audience reads it as the same trick twice.

### blur-slide (the default title reveal)
**Says:** a title and its subtitle arrive as one sentence.
**Skeleton:** two lines, ≥2× apart in size; left-aligned or centred; nothing else.
**Beats:** one progress value drives opacity, translateY and blur together.
Title 170px serif, `dy = 64px`, `blur = 18px`, 3 words, 4f stagger, 22f each. Subtitle 46px
sans, `dy = 26px`, `blur = 9px`, 9 words, 2.4f stagger, 20f each, starting ~26f **before**
the title finishes.
**Pick this when:** almost always. This is the professional-but-quiet default; reach for
anything else only when the content earns it. Split by word, never by character. Blur beyond
~12% of font size turns mid-frames into colour blocks.

### type-assembly-moves (3 variants)
**Says:** the title assembles out of parts.
**Skeleton:** one large title on a clean field.
**Beats:**
- *split-text-stagger* — each glyph rises `115% → 0` inside an overflow box with **10%
  overshoot**, delay `i × 2f`. ~56f action. The universal default.
- *letterform-drift-assembly* — seeded direction ±260–360px + blur 8px + rotation ±24° +
  depth 1.22, 45f per glyph, 3f stagger, **all channels on one progress**, then a lock-in
  pulse (darkens to black, stroke `0 → 3px → 0` over 8f). ~104f.
- *text-on-path* — the string advances rigidly along an arc (last glyph leads, tangent
  rotation, readable while travelling), then lifts to the title position with 1.1f stagger
  over 18f. ~110f.
**Pick this when:** a headline needs more presence than blur-slide. **Title-entrance
techniques ≤2 per film.**

### type-entrance-moves (letter-drop-physics)
**Says:** the title falls into place with weight, then stands to attention.
**Skeleton:** one large title, centred, on a clean field.
**Beats:** glyph `i` starts at `4 + 36·(1 − (1 − i/(n−1))^1.5)` (first 4f, last 40f, gaps
densifying). Fall is gravity: `y = −DROP + DROP·(t/24)²`, then a **30%** bounce, then **9%**.
Each glyph lands rotated to a seeded ±6° and holds. Final beat: all rotate to 0 and scale
`1.06 → 1` over 6f. ≥20f rest.
**Pick this when:** a chapter card or headline should feel physical and a little playful.
Two bounces is the sweet spot; three reads as jelly. Mutually exclusive with the other
title-entrance families.

### typewriter-moves (error-retype)
**Says:** "not that word — *this* word." The copy corrects itself.
**Skeleton:** one line of monospace text, left-anchored, fixed-width per-character slots.
**Beats:** type at 2f/char → hesitate 16f (cursor blinks twice) → delete at 1.5f/char →
retype at 1.5f/char with no hesitation → ≥50f rest. Cursor solid while typing, blinking only
while hesitating, removed at the end.
**Pick this when:** a slogan or a negated claim; copy that carries its own timeline. The three
speed tiers must be **perceptibly** different — equal-speed retype reads as a bug. ≤1 per film.

### lead-word-zoom-assemble
**Says:** one word fills the frame, then the rest of the sentence completes it.
**Skeleton:** a single line of display type; the lead word starts at 2.3× and ends at 1×.
**Beats:** lead word holds 12f while pushing in 6% → **one curve** shrinks it to final size
*and* slides the line left into place (`scale` and `translate` on `cubic-bezier(.5,0,.05,1)`)
→ later words are pushed in from `0.5em` to the right (`cubic-bezier(.22,.8,.36,1)`, 12f,
4f stagger, 6f delay) with only a **2f** fade → the line moves up 56px while a subline
appears (same window) → 26f rest → optional 12f crash zoom into the next shot.
**Pick this when:** an "Introducing X" card or a one-line claim that should start with one
word. The transform-origin must be **(lead-word centre %, baseline px)** — measure the
baseline with a zero-size inline-block ruler, never estimate from `lineHeight`.

### crane-rise-reveal
**Says:** the row you are looking at is one cell of a whole wall.
**Skeleton:** starts on a 3× close-up of one data row; ends on the full dashboard filling the
frame.
**Beats:** ≥20f close-up hold (only the tracked row is in focus; the rest is at 38%) → 102f
crane rise, scale `3.0 → 1.0` on `bezier(0.2, 0, 0.25, 1)`, transform-origin top-left, one
progress value for both scale and translate → rows "wash" with an accent sweep as the camera's
visible top edge crosses each row's top → focus returns to 100% within 26f → a status pill
flips to "done" (the only event in the hold) → ≥30f rest.
**Pick this when:** the selling point is volume or breadth, and you want detail → whole.
Do not pair with a dive-landing in the same film — rise and dive are mirrors and read as one
trick used twice.

### dataviz-landscape-open
**Says:** many streams converge into one product.
**Skeleton:** a dark perspective landscape; 8–14 tributary lines merge into one trunk toward
a vanishing point placed on the right third; small ID labels stand on the lines.
**Beats:** trunk draws on first (30–40f out-cubic), tributaries stagger 3–6f → camera flies
low and steady across ~950 world units over 180f on `bezier(0.3, 0.3, 0.55, 1)` with a
−140 → +110 lateral drift → labels rise 44–96f → labels stop ≥15f before hand-off → an
accent glow ignites at the vanishing point and a two-line 108px title rises → ≥30f hold.
**Pick this when:** a brand-level abstract open. Three things make it read as space rather
than a wireframe: real perspective projection, three depth layers (near blurred, mid sharp,
far fogged), and a slow steady camera. Above ~16 tributaries it reads as a screensaver.
**≤1 per film**, and never back-to-back with another dark glow-line shot — leave ≥2 bright
shots between them.

### fracture
**Says:** the picture assembles out of chaos, and can be torn apart again.
**Skeleton:** a 5×5 grid of tiles (380×230px, perspective 900px) that together form one
poster.
**Beats:** tiles fly in from seeded 3D offsets (±450 / ±300 / −210..+490px, ±180° on three
axes) with a Manhattan-distance ripple (`delay = (|r−2| + |c−2|) × 0.045`, centre first), each
tile taking 0.34 of the timeline on `bezier(0.42, 0, 0.3, 1)` → a ≤2.5° damped rock on
landing → opacity rises fast (`t·2.5`) so tiles read as solid, not fading → the poster's
title lights up for the hold → exit: each tile flies **away from centre** 620–880px with
rotation, `inCubic`, fully out of frame before t ≈ 0.97.
**Pick this when:** a first shot of "order from chaos". The exit must be **displacement, not
fade** — a fade reads as "disappearing", not "flying away". Keep the logo entirely inside one
tile so no seam cuts through it. Reusable as a hard transition by using only the fly-apart
half.

### icon-field-colorize
**Says:** the whole capability surface, then the brand switches it on.
**Skeleton:** 150–200 small icons in a half-offset grid (17×10 at 1080p), greyscale, filling
the frame.
**Beats:** ~48f staggered fade-in in 10 batches (4.4f apart), each icon micro-pops
`0.6 → 1.06 → 1` and floats up 10px → ~18f still so "it is full" registers → last 10f the
whole field dims 12% (the inhale) → colour waves sweep **downward by row** (1.4f per row,
0.25f column tilt, ≤1.5f jitter), each icon filling by top-down clip in 4f with a 1.22× sine
pop and a 5f screen flash → a radial dark scrim rises at centre and a two-line 132px title
appears → ≥1s hold.
**Pick this when:** you want to show capability breadth and then brand it. **Never flip colour
on a single frame** — the wave is the effect. Never cross-fade the colour (warm translucent
over dark passes through a muddy olive); use a clip wipe. Four waves in one hue family read
as brand; four different hues read as a rainbow.

### magician-card-flourish
**Says:** the card is *produced* — conjured out of light.
**Skeleton:** a single card, centred-left at ~86% of frame height, on a dark stage; copy to
the right after the freeze.
**Beats:** 9f (0.3s) starburst — X-shaped needle beams rotating 90° during the flash, with a
tiny bright core, a blue halo and 10 radiating short spikes → the card launches from the
flash point (scale ≈0.11) along a single sinusoidal arc, slow-in for the first 14% of travel
then a burst, then `easeOut(cubic)` into place → 13 whole spins, decelerating as it nears the
lens (2.4-power decay over the last 60%) → **hard freeze, zero bounce**, at f57 → a
card-shaped light pulse expands 22f, stage light comes up, and after 8f a sheen sweeps once
(inside the rounded corners) → eyebrow, two-line 132px title, then a 36px subline word by
word.
**Pick this when:** a single hero card, poster or cover needs a reveal with ceremony. The
light is the ritual, not the subject: over 15f it steals the card's scene. The freeze must be
instant — a bounce makes it a toy. Never put thin beams inside multi-sample motion blur; the
rotation smears into striped duplicates.

### orbit-ring-title-open
**Says:** "there is a whole set of these" — with the title holding the centre.
**Skeleton:** 8 cards on a 720×380 ellipse (RY/RX ≈ 0.53 reads as a ring seen from above),
title centred on top, a radial scrim between them.
**Beats:** f0–24 the ring opens `0.62 → 1` (expo-out) while cards fade in at `2 + 1.5i`;
**card contents stay frozen on their first frame until f24**, then all play → the ring
revolves at 0.3 rad/s throughout; depth comes from `sin θ` alone (scale ±12%, z-order,
far-side blur ≤1.6px and dimming) → two-level title de-blurs in (upper 64px, lower 156px,
1–2f per-glyph stagger) → a highlighter block sweeps left→right on a spring at f50, inverting
the type as it passes → mono subline → hold with a 2.5% push.
**Pick this when:** the opening claim is "this product has a whole set of things". Cards
**never tilt** — rotation turns the ring into a rollercoaster and kills legibility. Card
first frames must not be empty. Do not add a second moving element (particles, sweeps) — the
ring is already moving.

### spotlight-hero-card
**Says:** one object is the product's atom.
**Skeleton:** a real page screenshot dimmed to ~6–14%, one card lit, camera pushing from
front-on to an oblique side close-up.
**Beats:** lights down → a tungsten pool wanders through 3 stations (2–3f pauses) and locks
on the card (6% pulse) → 18f push-in, zoom 0.8 → 2.6, rotY 34°, rotX 8°, then the camera
locks → the round pool cross-fades into a **card-shaped soft hole** in page space so the card
is lit edge to edge → card rises (10f, overshoot), hovers 58f, an outline beam runs two laps
(fast then slow) → a 3D annotation with a marker bar appears beside it → card reseats (18f)
with a landing glow → ≥30f true rest.
**Pick this when:** a single-protagonist opening. Two rules: the pool must become a
**card-shaped** hole (a round flashlight pool blows out the middle and darkens the ends), and
the annotation is drawn on its own layer above the lighting — inside the lighting layer it
gets dimmed to grey. The action arc runs ~3.6s; first versions are always too fast.

### scanline-assemble-flyin
**Says:** the page generates itself.
**Skeleton:** a blueprint board with grid and dashed slots; components fly in from off-frame
into their slots.
**Beats:** one bright scanline sweeps top→bottom at constant speed → as it crosses each slot,
that component flies in with overshoot, directional motion blur and a landing bracket → the
page is complete exactly when the sweep ends → hold.
**Pick this when:** "AI builds the page" or "blank → finished" is the claim. The scanline is
the steady clock; each component landing is a beat. Density rises toward the end.

### assemble-then-type-flyin
**Says:** skeleton first, then words.
**Skeleton:** an empty dark grid; textless component skeletons arrive, then all the copy flies
in from 3D.
**Beats:** skeletons fly in from all sides and settle (sparse) → text arrives per character
from 3D space with rotation, headline first, then small labels (dense) → the page is complete
→ hold.
**Pick this when:** the product is about layout or typography, and you want a two-act
"structure, then content" narrative. Energy rises monotonically to the end.

### draw-svg-trace
**Says:** this element is being pointed at.
**Skeleton:** one card, chart or title; an ink line with a pen head traces its outline.
**Beats:** 10f preview → 40f outline trace → at closure a black flash hands off, content
fades in → 18f underline trace → 40f hold.
**Pick this when:** a single element needs a call-out entrance. Element-level only; a
whole-page blueprint trace is a different recipe (wall-reveal).

### neon-frame-forerun
**Says:** the frame arrives first, the content lands inside it.
**Skeleton:** a strong-perspective right-angle neon frame; the page inside goes from dark to
lit; components settle onto the page from above with soft same-shape shadows.
**Beats:** frame runs in from the left edge (~0.7s) → page lights up while components land
staggered from 3D with shadows converging → background neon echoes fade out → settle.
**Pick this when:** a UI panel's entrance ceremony in a dark brand film. Three layers, one
event.

### neon-frame-orbit-drop
**Says:** the whole page arrives at once, ceremonially.
**Skeleton:** same frame grammar, but the camera orbits left→right around the page while
**every** component drops into place on the **same frame**.
**Beats:** frame trace ~0.5s → orbit + simultaneous landing ~2.5s → settle ~1s.
**Pick this when:** a single page needs one grand entrance rather than a tour. Sister shot to
neon-frame-forerun — do not use both in one film.

### aurora-bloom-bg-flip
**Says:** "for years… and then everything changed."
**Skeleton:** a light grey field; soft blurred colour blobs rise from the bottom; copy sits
centre.
**Beats:** blobs rise and breathe (the long build) → the whole field darkens to near-black in
~0.36s and the blobs compress into afterglow → copy blurs out and the new line blurs in,
with a **gap between them, never a cross-fade**.
**Pick this when:** a narrative turn — the beat where a film goes from setup to payoff, or
from light to dark. The darkening instant is the accent; everything before it is build.

### gradient-transition
**Says:** nothing — it is a living background for a static typographic section.
**Skeleton:** full-frame gradient behind static type, with a scrim on the text side.
**Beats:** linear (0–68f, angle 18°→198°, three HSL stops interpolated per channel) →
radial (56–132f, centre and radius move) → conic (118–200f, ring rotates 0→250°). Crossfade
windows 12–14f, both layers moving inside the window.
**Pick this when:** a typographic section would otherwise be a static screen. Draw gradients
on a 480×270 canvas and scale ×4 — upscaling softens naturally and cuts blur cost ~16×. Add
grain to prevent banding.

### flying-words
**Says:** nothing — a background layer that says "there is a lot here".
**Skeleton:** 22 keywords on a golden-angle layout in a flattened ellipse, travelling along z
toward the lens.
**Beats:** opacity life curve `[0, 1, 0.5, 0.2, 0]` at `[0, 0.25, 0.6, 0.85, 1]`; near-end
defocus for `u > 0.86`; integer cycle count for a seamless loop.
**Pick this when:** you need depth and motion behind a foreground claim. Background only —
the mid-life 0.5 opacity exists so the foreground can win.

---

## Budgets for this family

| Recipe | Cap |
|---|---|
| stroke-segment-build | ≤1 per film |
| dataviz-landscape-open | ≤1 per film |
| text-as-mask + letterform-zoom transition | never both in one film |
| crane-rise-reveal + dive-landing | never both in one film |
| neon-frame-forerun + neon-frame-orbit-drop | never both in one film |
| Title-entrance techniques | ≤2 per film |
| typewriter / error-retype | ≤1 per film |
| Opening energy | start low; openings that show off kill the climb that follows |

## Source

Derived from `Vincentwei1021/video-shotcraft` — `references/shots/opening/*.md` (11 cards),
`references/shots/typography/{blur-slide,type-assembly-moves,type-entrance-moves,typewriter-moves,lead-word-zoom-assemble,flying-words}.md`,
`references/shots/effects/{assemble-then-type-flyin,aurora-bloom-bg-flip}.md`,
`references/shots/ui-entrance/{draw-svg-trace,neon-frame-forerun,neon-frame-orbit-drop}.md`,
`references/shots/transition/gradient-transition.md`,
`references/aesthetic-rules.md` (R1, R3, Q2, Q4, Q5, Q6) (Apache-2.0). Fetched 2026-12-07.
Prose guidance only; no code vendored.
