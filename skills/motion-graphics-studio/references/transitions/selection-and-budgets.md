# Choosing and budgeting transitions

## The first rule

**A transition is a cut with extra frames.** If you cannot say what the transition
communicates — continuity, a spatial relationship, a change of state, a change of chapter —
use a hard cut. Hard cuts on the beat are a legitimate, and often the best, choice.

## Decision order

Ask in this order and stop at the first "yes":

1. **Does the next shot continue the same idea as the current one?**
   → *No*: hard cut, or a hidden cut. → *Yes*: carry a shared element (line carry, circle
   match, portal wipe, letterform zoom).
2. **Is there an element on screen that already belongs to the next shot?**
   → portal/mask wipe, letterform zoom, line carry.
3. **Is this a chapter boundary?**
   → a block transition (barn-door, blinds, bottom push) or a title card.
4. **Is the energy gap between the two shots large?**
   → whip pan or hidden cut. A large energy gap with a soft transition reads as a mistake.
5. **Is there a medium/metaphor in the theme (paper, print, film, glass)?**
   → a medium transition (ink bleed, light leak).
6. **Otherwise:** hard cut on the beat.

## Family selection by energy

| Energy gap A → B | Reach for |
|---|---|
| Same energy, same subject | hard cut, invisible cut, portal wipe |
| Same energy, different subject | hard cut, blinds, barn-door |
| Low → high | whip pan, versus slam, glitch displace, card flock |
| High → low | hard cut to black, light-leak burn, title card, ink bleed |
| High → high (peak) | card flock, white-flash simplify |

## Matching transition style to content and theme

- **Derive the transition vocabulary from the product's own design system.** If the product
  is a paper-and-ink tool, ink bleed and letterpress belong; glitch displace does not. If the
  product is a developer tool, a monospace title card and a terminal frame belong.
- **A theme's transition vocabulary should be 2–3 families, not 8.** A film that uses every
  transition in the catalogue has no voice.
- **Never apply one reveal effect to every scene.** The reveal is a per-scene decision.
- **A light effect for the protagonist only, once per shot.** Mass glint/bloom across a batch
  is what makes a transition read as cheap.
- **Camera must be steady** in bright-field UI work. Camera noise belongs to dark atmospheric
  films only, at very small values, verified on rendered frames.

## Per-film budgets

| Category | Cap |
|---|---|
| Geometric wipes | ≤2 |
| Block transitions | ≤2 |
| Medium-metaphor + light-leak-burn | ≤2 combined |
| Line carry (signature transition) | ≤1 |
| Whole-frame impacts ("big slams") | ≤3, ≥16 beats apart |
| Beat-pump bursts | ≤1, ≤4 beats |
| Flash-cut strings | ≤1 |
| Panel/grid split language | ≤1 segment |
| Techniques that manipulate time in one shot | 1 (speed-ramp, frame-rate shift, hit-stop are mutually exclusive) |
| Title-entrance styles | ≤2 |
| Title cards | all the same length (50–55f) |

The counting unit for a cap is **one technique / set-piece use**, not its internal sub-events.

## Transitions that are really scene devices

These are often filed as transitions but behave like shots. Budget them as shots.

| Device | What it does | Length |
|---|---|---|
| **Trailer bumper** | three 9f hard cuts of the most striking shots, then 6f of pure black, then the title | ~4.7s |
| **Jump-cut punch-in** | same framing, three zero-tween scale jumps (1.0 → 1.6 → 2.6), each held ≥35f, a 2f brightness tick on each jump | ~4.5s |
| **Flash-cut string** | three white flashes hard-cutting between three crops of the same frame, intervals tightening 22f → 18f, then a 70f hold | ~4.7s |
| **Speed-ramp freeze** | non-linear frame remap: flow → freeze ≥45f with a marker annotation → resume | ~5.3s |
| **Title demote to label** | a full-size title shrinks to a corner label on one 26f tween while content grows beneath | ~3.7s |
| **Paper title card** | one sentence letterpressed onto paper, one accent word, a short rule; the film's breathing beat | 50–55f |
| **Brand frame snap** | a thick brand-colour frame around the whole screen hard-flips colour on the same frame as the layout changes — chapter navigation, state, and brand in one border | ~4.7s per flip |
| **Theme switch** | the same UI re-skins in place — a diagonal sweep, or a ripple from a collapsed panel | 4.7–5.2s |
| **Gradient morph** | background-only linear → radial → conic | ~6.7s |
| **Mosaic reframe** | 12 tiles morph between three layouts | ~7.1s |

Two rules for the trailer bumper: the three shots must have clearly different compositions,
and the black must be **pure black with nothing in it** — the black is a breath, not another
card.

## Beat alignment

- Pin every transition and every motion accent to the beat of the track.
- Beat-sync governs **timing, not amplitude**. Element-level beat motion is free; whole-frame
  impacts are budgeted.
- SFX are pinned in a declarative table (frame number + source + volume), relative to the
  shot's start frame — not to absolute frames.
- Repeated SFX use two-sample alternation, a volume ladder decay (e.g. 0.40 → 0.25) and
  accelerating intervals.
- **Sound is done after picture lock.** Any change to shot duration or order requires
  re-pinning the whole SFX table.
- Audio/video alignment needs two offsets: the output-track offset (AAC encoder priming,
  ≈1.28 frames at 30fps, measured per pipeline) and each source file's peak lag.

## Pre-flight checklist

- [ ] Every transition has a stated reason. Transitions with no reason are hard cuts.
- [ ] The film uses 2–3 transition families, not the whole catalogue.
- [ ] All caps in the table above are respected.
- [ ] Every transition is followed by its rest budget (see `catalogue.md`).
- [ ] No transition's tail eats the next shot's entrance.
- [ ] Filters, masks, ghosts and scanlines are **unmounted** after the transition ends —
      `opacity: 0` is not removal, and a `feTurbulence` mask never truly rests.
- [ ] The same camera style is not applied globally; each shot's camera was chosen for its
      legibility.
- [ ] Rhythm: the first version was slowed one notch. Feedback on pacing has only ever been
      "slower / hold".

## Source

Derived from `Vincentwei1021/video-shotcraft` — `SKILL.md`,
`references/aesthetic-rules.md` (R1–R4, Q3–Q6, S1–S5, P2, P4),
`references/shots/transition/*.md`, `references/shots/rhythm/*.md`,
`references/shots/typography/title-demote-to-label.md`,
`references/shots/typography/paper-title-card.md`,
`references/shots/effects/brand-frame-snap.md`,
`references/shots/interaction/theme-switch-moves.md`,
`references/shots/transition/gradient-transition.md`,
`references/shots/transition/mosaic-reframe.md` (Apache-2.0); and
`nexu-io/openmotion` — `packages/design-system/brand/MOTION_DESIGN.md` (Apache-2.0).
Fetched 2026-12-07. Prose guidance only; no code vendored.
