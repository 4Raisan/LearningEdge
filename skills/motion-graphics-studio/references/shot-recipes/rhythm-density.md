# Rhythm / density

Shots and devices that answer **"a lot is happening"** — cut patterns, interruptions, time
manipulation, and the block transitions that structure a film.

Timings at 30fps in frames (`f`). For the full transition parameter tables see
`../transitions/catalogue.md`; this file covers them as **rhythm devices**.

## The rule for this whole family

**Rhythm preference is one-directional: slower, not faster.** Every piece of historical
feedback pointed to "slower / hold", never once the reverse. Default the first version one
notch slower and pre-budget the rest frames.

The one deliberate exception is a hard-cut string — and the rule there is that the harder you
cut, the **longer** the hold that follows.

**Beat-sync constrains timing, not amplitude.** Whole-frame / camera-level beat impacts are
big slams: ≤3 per film, pinned to the strongest hits, ≥16 beats apart. Everything else that
lands on a beat acts only on the protagonist element layer. A beat-pump runs ≤4 beats per
burst, ≤1 burst per film. The counting unit is one technique / set-piece use.

**One time-manipulator per shot.** Speed-ramp freeze, frame-rate shift and hit-stop are
mutually exclusive — two manipulators in one shot read as a rendering fault.

---

## Cut patterns

### beat-cut-moves (paparazzi flash string)
**Says:** this moment is being crowned.
**Skeleton:** three crops of the same frame — wide → card → extreme close-up.
**Beats:** 30f of live material first (something must be *alive* before the flashes, or the
freezes do not read) → three white flashes hard-cutting at f30 / f52 / f70 (intervals
tightening 22f → 18f), each flash `0.95 → 0` over 4f ease-out with ±2px seeded full-screen
jitter → each cut settles `1.03 → 1` over 6f with a −16px sink → 8f before each flash a
focus frame shrinks from 1.3× to the next crop and turns champagne 3f before the flash →
the third flash holds the close-up for **70f** with only a 1.5% push.
**Pick this when:** an awards-style coronation of a key number or line. **≤1 per film** — it
is the loudest hit in the film, and a second one wastes the first. The three crops must be
progressive zooms on the *same* picture. Sound-dependent: one shutter click per flash, pinned
to the beat.

### trailer-grammar-moves (trailer bumper)
**Says:** here is the trailer for the trailer.
**Skeleton:** three 9f hard cuts of the most striking shots, then pure black, then the title.
**Beats:** cuts at 0 / 9 / 18, each with an internal `1 → 1.04` linear push (still frames read
as a slideshow — the push is the point) → 27–33f **pure black `#000`, nothing in it** → 33f
the title fades in over 16f with a 44px out-cubic rise → letter-spacing settles by 63f, then
the frame freezes for 77f.
**Pick this when:** a cold open. The black is a breath, not another card. Cuts are equal
length; compositions must differ clearly.

### rhythm-interrupt-moves (jump-cut punch-in)
**Says:** look here. Closer. *There.*
**Skeleton:** one framing, three scale steps, zero tween.
**Beats:** `1.0 → 1.6 → 2.6`, each held ≥35f, with a 2f whole-frame brightness pulse (0.92)
on each jump; the last step holds ≥45f.
**Pick this when:** forcing focus onto a metric, documentary-style. A step ratio under 1.5×
reads as a glitch, not a jump. All three steps must share one transform-origin pinned to the
target centre — re-composing each step makes it three shots, not a jump cut. Sound-dependent:
one tick per jump.

### quad-split-parallel-scenes
See `hierarchy-enumerate.md` — the off-beat schedule is the recipe.

---

## Time manipulation

### speed-ramp-freeze
**Says:** stop — this one matters.
**Skeleton:** a flowing card stream; one card is frozen, circled and annotated.
**Beats:** source animation is uniform; the output frame is a non-linear remap of the source
frame (slope = speed): flow at slope 1 (26px per source frame) → **freeze at slope 0, ≥45f**,
instantly, no ease-in → resume with smootherstep over 22f, average slope >1 to compensate for
the lost time.
**Freeze signals** (without them the audience cannot tell a freeze from a stall): a 3f shutter
flash, viewfinder corners popping in, the timecode switching from LIVE to PAUSED and stopping.
**Annotation:** an accent marker draws a superellipse in 10f (1.08 turns, deliberately not
closed), an arrow shaft 6f + head 3f, `feTurbulence` (scale ≈6) for hand-drawn wobble, then a
68px bold note with a hand-drawn underline; ink fades out in 8f, but a comment pin stays on
the card as it leaves.
**Blur:** directional, driven by the remapped speed; no filter below 8px/f; the freeze frame
renders bare. Do **not** use multi-sample camera motion blur here — it tints page textures.
**Pick this when:** a teaching or review context where one item in a stream must be examined.
≤2 per 30s film.

### sakuga-timing-shift
**Says:** hand-made, then explosive.
**Skeleton:** one element crossing the frame.
**Beats:** *on 3s* — the driving frame is `floor(f/3)·3`, so the element moves once every 3
frames (10fps flip-book), with a pose change per step: `sin(q)` rotate ±5°, alternating
squash/stretch 0.97 / 1.035, and an up-down hop. Step size must be **≥30px** (below that it
reads as dropped frames, not as stepped animation) → at f48 a **two-frame impact frame**
(negative image + concentration lines) marks the switch → *on 1s* — smooth per-frame motion
on `Easing.out(poly(4))` with a 40px overshoot and 6f rebound, landing squashed
(scaleX 0.92 / scaleY 1.07).
**Signals:** an on-screen label switches "ON 3s → ON 1s", and a bottom exposure sheet shows
one drawing number every third cell during the stepped section and every cell after. Without
the label the audience only registers "it got faster".
**Pick this when:** an emphasised displacement of a single element — a card entrance, a metric
crossing a line. The impact frame is a whole-frame impact; one per shot, 2f only. Sound: one
tick at the switch.

### type-rhythm-sync (2 variants)
**Says:** the type is bound to the track.
**Beats:**
- *font-weight-pump* — `env = (1 − t/D)^0.8`, `fontWeight = 250 + 650·env` on a variable
  font; per-glyph decay 9f at the centre → 13f at the edges. **Lay out slots at weight 900**
  so the line never reflows. At 128 BPM a beat is 14f; beat spacing must exceed the longest
  decay window. Echo rows (2px outlined copies, 2f later, pushed 26px per beat) from bar 2.
- *karaoke-fill-sync* — per-word `[start, end]` intervals from the narration timing table,
  **never evenly distributed**; 4–10f breath gaps; soft-edge mask
  `linear-gradient(90deg, #000 e−4%, transparent e+4%)` with `e = p·108 − 4`; active word in
  accent, settling to ink after 10f; 8px rounded underline. ≤6 words per screen.
**Pick this when:** a title must be locked to the drum (A) or to the voice (B). Both are
strongly sound-dependent — a silent version reads as a glitch.

---

## Structure: block transitions as rhythm

These live in `../transitions/catalogue.md` with full parameters. As rhythm devices:

| Device | Rhythm it creates | Length | Cap |
|---|---|---|---|
| **bottom-push-stack-wipe** | a page-turn pulse: 26f heavy ease-out push, ~44f interval, 2–4 consecutive pushes, direction uniform for the whole film | ~5.7s for three | chapter skeleton |
| **barn-door-split** | a "turning the page" ceremony between two large sections | ~5s | ≤2 per film |
| **blinds-slice** | a geometric boundary sweeping a still page | ~4.4s | ≤2 per film |
| **ink-bleed-reveal** | slow, medium-based; no impact beat | 4–4.5s | ≤2 combined with light-leak |
| **glitch-displace** | rupture; the cut hides inside full-amplitude shake at f54 | ~4.5s | ≤1 |
| **shot-transitions** | camera handoff: flash-cut, whip-pan, portal wipe | borrowed from adjacent shots | technique card |
| **transition-hidden-cut** | seamless: invisible cut, versus slam, light-leak burn | borrowed | technique card |
| **transition-travel** | the camera goes *through* the chapter title | 52f main push | ≤1 |

Every one of them needs its rest budget afterwards (≥24f general, ≥40–50f after a geometric
wipe, ≥30f after an ink bleed). Pre-budget them.

---

## Breathing beats

### paper-title-card
**Says:** one sentence, and then a pause.
**Skeleton:** a sentence on a paper-toned field, one accent word in italic accent colour, a
short rule beneath, a mono subline.
**Beats:** word `i` delay `4 + i·4`, 9f each, `bezier(0.2, 0.75, 0.3, 1)`, scale `1.28 → 1` +
blur `7px → 0` (letterpress) → the underline `scaleX 0 → 1` over 16→34f, 220×6px → mono
subline and digit roll settle → 8f fade out at the tail.
**Pick this when:** a chapter transition, a value-prop card, a lead-in before an important
feature, or the film's breathing beat between two high-energy shots.
**Hard rule:** every title card in the film runs **50–55f (≈1.8s)**. Consistency is what makes
them read as punctuation.

### title-demote-to-label
**Says:** the title hands over to the content.
**Skeleton:** a full-size title that shrinks into a corner section label while content grows
beneath it.
**Beats:** the title appears and **stands ≥18f** → one continuous tween, **26f** asymmetric
in-out `bezier(0.6, 0, 0.18, 1)`, scale `1 → 0.22` and position centre → top-left on the same
curve, `transform-origin: left middle` → content skeleton starts growing **12f into** the
demotion (no dead air) → blocks reveal with a width clip `0.3 → 1` (text is not squashed)
plus a 30px rise. When chaining sections, the old label moves up a line, scales to 0.7 and
greys out.
**Pick this when:** a chapter opening where the title is briefly the protagonist and then
serves the content. ~3.7s.

---

## Budgets for this family

| Device | Cap |
|---|---|
| Whole-frame impacts (flash, shake, negative frame) | ≤3 per film, ≥16 beats apart |
| Beat-pump bursts | ≤1, ≤4 beats |
| beat-cut-moves flash string | ≤1 |
| Panel/grid split language | ≤1 segment |
| Time manipulators | 1 per shot, mutually exclusive |
| speed-ramp-freeze | ≤2 per 30s |
| Block transitions | ≤2 per film |
| Geometric wipes | ≤2 per film |
| Title cards | all the same length (50–55f) |

## Source

Derived from `Vincentwei1021/video-shotcraft` —
`references/shots/rhythm/{beat-cut-moves,trailer-grammar-moves,speed-ramp-freeze,sakuga-timing-shift,rhythm-interrupt-moves}.md`,
`references/shots/transition/*.md`,
`references/shots/typography/{paper-title-card,title-demote-to-label,type-rhythm-sync}.md`,
`references/aesthetic-rules.md` (R1–R4, S1–S5) (Apache-2.0). Fetched 2026-12-07.
Prose guidance only; no code vendored.
