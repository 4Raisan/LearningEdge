# Close / recap

Shots that answer **"and that is us."** Outros, lockups and recaps.

Timings at 30fps in frames (`f`).

## The rules for this whole family

- **A brand wordmark holds a full 1 second after it settles.** This is the single most
  repeated piece of feedback in the source project, and it is a hard floor. Give the breath
  to brand memory points, not to ordinary content cards.
- **First versions of endings are almost always too conservative.** Default to adding one
  notch: a crane move, a stage light, particles.
- **The film's energy curve is low open → mid push → outro peak.** An opening that shows off
  kills the climb; an ending that holds back wastes the peak.
- **The closing URL or CTA is the line that should least be small.**
- Copy is rewritten **after picture lock**, per final shot. Pure animation shots still get a
  short caption — no silent stretch longer than 3s — except the brand closing shot, which
  stays clean.
- Taglines are written as **team + product feature name + concrete benefit**. Abstract
  metaphor words are made concrete.

---

### logo-shrink-wordmark-lockup
**Says:** the standard lockup: icon + wordmark + tagline.
**Skeleton:** a large graphic collapses to a small solid mark at centre; the wordmark slides
in to its right; the tagline sits beneath.
**Beats:** collapse scale `5.4 → 1` (t = 0.02–0.28, inOutCubic) with a `sin(π)·0.06`
overshoot brake at t = 0.26–0.37 → gap healing and colour change run on the **same track**
(t = 0.10–0.28) → icon swap at t = 0.24–0.32 → the icon moves left −90.5px (t = 0.34–0.47,
inOutCubic) to make room → wordmark letters slide in at `0.46 + i·(0.24/15)`, each 0.10 long,
opacity 0 → 1 with an 8px → 0 translateX → the tagline fades in as a whole line
(t = 0.72–0.84) — **deliberately not per-letter**, because the tagline is a footnote.
**Pick this when:** the standard brand close, converging from full-screen graphic energy into
the lockup. 4.4s.

### outro-group-photo-launch
**Says:** everything, together, at the peak.
**Skeleton:** nine page elements fly in from all four directions and surround the wordmark,
like a launch-event group photo.
**Beats:** elements enter from f4, one every 3f, each flying 12f from ±360–500px on
`bezier(0.34, 1.4, 0.44, 1)` — **the y1 must exceed 1 for a real overshoot** (the older
`bezier(0.25, 0.9, 0.3, 1)` never crossed 1 and read as mush). In-flight rotation doubles then
settles within ±5°; scale ×1.12 → 1; directional motion blur 0.3 × px/frame capped 22; a
contact shadow tightens and a 1.5% press happens on landing.
**Wordmark entrance:** the supporting cast dims −12% opacity / −8% saturation at f42–50;
letters enter at `delay = 42 + i·1.8`, 8f each, letterpress; a rule grows 58→70f; then the
**full 1 second hold**.
**Atmosphere trio:** a light sweep 2–14f (600px overlay, peak opacity 0.12); a stage light
42→50→58f (0 → 0.5 → 0.25); 20 gold dust particles at 2.4–4.2px, all parameters derived
deterministically from the index — **above 30 particles it starts to look like snow**.
**Crane:** `perspective(1400px) rotateX(4° → 0) scale(1.06 → 1)` over 40f, then a +0.035 push.
**Pick this when:** the film's peak — a multi-feature product's final frame. 4.8s.

### ui-strip-away-outro
**Says:** one click, and all the complexity disappears.
**Skeleton:** a full editor UI; a cursor clicks a terminal button; the UI evaporates layer by
layer; the button survives, moves to centre, grows, then hands off to the wordmark.
**Beats:** cursor in position (34f) → click → **six evaporation layers** (sidebar → property
panel → canvas cards → toolbar ends → canvas floor → toolbar middle), one every 4f from +4f,
each 14f on `Easing.in(quad)` — **ease-out reads as "floating away", not "evaporating"** —
with fade + directional displacement (50–140px, each toward its own frame edge) + 0→7px blur.
The four canvas cards stagger a further 3f each with alternating ±70px displacement. The
background darkens to `#111110` over 20f.
**The survivor:** the clicked button migrates 18f inOut cubic to screen centre at ×1.5 with a
halo growing 30 → 70px, then fades over 12f from +52f. The wordmark takes over at +62f with
a spring (`damping 14 / stiffness 90`), scale 86% → 100%. The cursor fades within 10f of the
click.
**Pick this when:** a "publish / ship / done" ending. **The trigger must be a terminal verb —
Publish, Ship, Done — not Save.** 4.8s.

### ui-to-brand-morph (2 variants)
**Says:** the UI you use every day *is* this brand.
**Beats:**
- *icon-flip-bloom* — anticipation tilt −12° / +14° / −18° → 0° over 12–34f (inOut sin,
  origin at 78% height) → flatten `scaleX 1 → 0.04` over 34–46f (in-cubic) with two ghost
  layers (opacity 0.22 / 0.14, blur 6px, lagging 0.12 / 0.24) → **the entity swap happens on
  the thinnest frame (`scaleX ≤ 0.05`)** → the logo springs open from the vertical line
  (`damping 11 / stiffness 130`) from f46 → a diagonal cut springs in 7f later
  (`damping 16 / stiffness 170`) → the mark moves left −471px over 64–82f → wordmark letters
  at 2.6f stagger, 12f each, scale `1.9 → 1` + blur `14 → 0`. 4.3s.
- *input-morph-assemble* — the text flies away 11f ease-in (+760, −420, rotate −9°) → ink
  floods the input from the send key via a circular clip-path over 28–40f (**solid colour
  throughout** — an opacity fade passes through a grey half-transparent state) → x/y/w/h/r all
  driven by **one** spring (`damping 15 / stiffness 95`) from 1040×132 r34 to 89×330 → three
  primitives drop at 58 / 72 / 86f into dashed construction slots drawn 10f earlier → a
  z-order swap to a single path at f108 to avoid 1px anti-aliasing seams. 5.6s.
**Pick this when:** the last beat before the outro — a visual argument that the everyday UI
and the brand are one thing.

### white-flash-logo-simplify-cut
**Says:** the ornate version becomes the official one.
**Skeleton:** a liquid-metal coloured wordmark, then a flat wordmark in the same place.
**Beats:** the liquid layer runs four `background-clip:text` layers (iridescent base at
`background-size: 300%` flowing 1.1%/frame, vertical volume, a chrome band at the waist, a
diagonal highlight sweeping once over 6–34f) → charge 34–46f (brightness `1 → 1.7` + a
horizontal anamorphic flare) → white-out 44–50f: a radial white blob grows `80 → 1580px` on
`t²` ease-in → 50–54f pure white → **the scene swaps at f50** → exposure recovers 54–76f
quint-out → the flat wordmark does only `1.03 → 1` focus (52–78f, snappy) → hold to 120f.
**Hard rules:** both versions must be the **same size (190px) and position**, and highlights
must be clipped into the glyph shape.
**Pick this when:** a brand section converging from showy to formal. 4s.

### grain-dissolve
**Says:** a long line condenses into the short wordmark.
**Skeleton:** one long line of text that bursts into boiling grain and re-condenses as a
larger glowing short wordmark.
**Beats:** one `burst` curve (t = 0.13–0.28, outCubic) drives the whole filter chain —
`feTurbulence(fractalNoise, baseFrequency 0.9 → 1.3)` + `feDisplacementMap(scale 0 → 52)` +
`feGaussianBlur(0 → 1.1px)`. "Boiling" comes from re-rolling `seed = floor(t·46)` every frame.
The cross-fade from the long line to the short wordmark sits at t = 0.60–0.71, **inside the
most turbulent window**. A `lock` curve (t = 0.68–0.90) pulls displacement and blur back to 0.
Glow envelope `burst·0.3 + cond·0.7 − settle·0.45`. A diagonal-hatch selection marquee appears
with the burst and is removed at t = 0.55–0.64, before condensation completes.
**Pick this when:** an "X. Now Live" announcement, or compressing a long line into the brand
short mark. 2s. A natural outro hit.

### neon-triple-marquee
**Says:** three words, again and again — the aftertaste.
**Skeleton:** three rows of hollow neon-tube type (286px condensed, 290px leading) on a brick
wall, odd and even rows scrolling in opposite directions.
**Beats:** linear scroll at 9 / 11 / 9 px/f (linear is the sanctioned exception for
marquees). **Call-and-response lighting: 42f cycle, 14f slot per row, 16f slot length** (2f
overlap so there is never an all-dark beat) — one row lit, two dark at any moment. Each tube
is three layers: dark glass at 0.3 opacity always on → an energised coloured stroke 6 → 10px
with drop-shadows at 9 / 36 / 90px → a near-white core 2 → 3.8px, plus wall spill light.
Camera `rotateY −17° → −9°` in perspective 1700 with scale `1 → 1.05`. Power-on staggered
0 / 5 / 10f; power-off from f124 staggered 6f; 8f dark hold.
**Pick this when:** a recap of three words, or a music section with no narration. 4–5s.

### text-column-converge
**Says:** a list of features resolves into the product name.
**Skeleton:** "NEW" pinned at the left margin, a feature word pinned at the right margin; they
swap; finally they slide together and bite into one phrase.
**Beats:** word swaps are pure hard cuts with **uneven** dwell (16 / 12 / 9 / 8 / 7 / 8 / 10 /
12f); **zero contraction during the rotation** (a progressive-contraction version was
rejected); one single converge ~10f after the last word settles, 36f ease-in-out cubic, with
the end position computed from the monospace advance (`0.6em + letterSpacing`) × characters so
the two words bite with exactly one space; a small italic line appears ~18f after the freeze
with a 4f fade and **zero displacement**; ≥42px type at 1080p. 5–6s.
**Pick this when:** a launch-style recap or version reveal — "NEW × feature × feature → NEW
<product>". Machine rhythm, spec-sheet register, not a slam.

---

## Ending checklist

- [ ] The wordmark settles and holds a full second.
- [ ] Energy peaks here — the ending was not held back.
- [ ] Copy is final and concrete; no abstract metaphor words.
- [ ] The closing URL / CTA is large (≥5% of frame height).
- [ ] The last shot is clean — no caption, no HUD.
- [ ] Particles ≤30, deterministic, index-derived.
- [ ] Every filter, mask and particle layer is unmounted before the hold, so the final frames
      are truly still.
- [ ] The final frames were rendered and inspected.

## Source

Derived from `Vincentwei1021/video-shotcraft` —
`references/shots/outro/{grain-dissolve,logo-shrink-wordmark-lockup,neon-triple-marquee,outro-group-photo-launch,ui-strip-away-outro,ui-to-brand-morph}.md`,
`references/shots/transition/white-flash-logo-simplify-cut.md`,
`references/shots/typography/text-column-converge.md`,
`references/aesthetic-rules.md` (R1, Q8, C1, C2) (Apache-2.0). Fetched 2026-12-07.
Prose guidance only; no code vendored.
