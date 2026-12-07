# Compare / contrast

Shots that answer **"before vs after"**, **"A vs B"**, or **"same thing, new skin."**

Timings at 30fps in frames (`f`).

---

### before-after-slider-scrub
**Says:** here is the same thing, processed.
**Skeleton:** two versions of the identical layout stacked; a vertical divider handle between
them; the "after" layer is clipped to the left of the handle.
**Beats:**
1. rest f0–14 (handle at 8%, pre-pulls to 6.5% at f10–14)
2. fast fling 12f, 8% → 76% (out-cubic)
3. rebound 12f, 76% → 70%
4. pause ~18f
5. slow sweep ~48f, 70% → 40%
6. ≥40f rest

**Non-negotiables:**
- **Speed ratio fast : slow ≈ 5:1.** Below 3:1 the rhythm contrast is imperceptible and the
  shot reads as one slow drag.
- The after-layer's clip edge follows the handle x **exactly** — no easing on the clip.
- The handle stretches in `scaleX` with velocity (peak 1.18).
- Both versions share layout and camera.
- **The "before" must be believable, not deliberately ugly.** A rigged before makes the
  comparison worthless.
- The slow sweep ends at **40%**, not 0% — leaving the "before" visible keeps the claim
  honest.
**Pick this when:** enhancement, optimisation or refactoring features. 4–5s.

### theme-switch-moves (2 variants)
**Says:** the same UI, re-skinned in front of you.
**Skeleton:** one real UI filling the frame; no scene change.
**Beats:**
- *theme-sweep* — a diagonal boundary sweeps across; the surface re-skins exactly where the
  boundary has passed. ~4.7s.
- *palette-ripple* — a ⌘K panel collapses to a point, a ripple expands from that point and
  the theme changes behind the ripple. ~5.2s. Full causal chain.
**Pick this when:** dark mode or theming features. The point is that the UI does not cut to a
new scene — it changes in place. The ripple variant has a cause (the command), which is why
it reads better.

### card-flip-reveal
**Says:** each feature has a result.
**Skeleton:** a row of ≤4 cards, front = feature UI, back = a large number + one label +
at most one comparison bar.
**Beats:** per card: **4f anticipation** (−10° ease-out) → **16f** `bezier(0.55, 0, 0.3, 1)`
to 194° → spring (`damping 15`) back to 180°. `translateZ` lift 60px on a sin envelope.
Lighting: face darkened by `(1 − |cos θ|)` (dark side 0.55, bright side 0.4) with a narrow
lit band sweeping left→right between 56° and 124°, peaking at 90°. **12f stagger**, ≤4 cards.
Final card rests ≥40f.
**Pick this when:** a "feature → outcome" pairing across a row. Back-face content is capped
at three elements: a number (150–170px), one label line, one bar. Anything more is unreadable
in the ~0.4s the back is visible.

### circle-match-iris
**Says:** these two things are the same thing.
**Skeleton:** a circular element in the foreground of A (avatar, icon, round button) and a
circular subject in B (donut chart, ring progress).
**Beats:** two scale pulses `1 → 1.16` with two expanding rings (start 18f / 30f, 22f each) →
the solid circle becomes a ring (radius `36 → 300`, stroke `72 → 44px`, 28f expo-out) → the
iris opens from the ring's outer edge with an ease-in expansion `0 → 2400px` over 30f on
`bezier(.62, 0, .32, 1)` → the old page scales `1.03 → 1.22` and dims to 0.45 over 34f → the
new page's chart sweeps 60–118f to 87% on `bezier(.4, 0, .12, 1)` with its number counting in
sync → 47f rest.
**Non-negotiables:**
- The two circles must be **strictly concentric**. Write the anchor centre as one constant set
  and reference it from every layer (avatar, ripple, clip circle, new ring, dial).
- The anchor must be a **true circle**. A rounded square reads as fake.
**Pick this when:** a match cut with a semantic anchor. 5.5s.

### beat-step-list-theme-cycle
**Says:** one product, many temperaments.
**Skeleton:** a dark field with a vertical list of adjectives; a fixed pill sits on the
centre row; the list steps one row per beat.
**Beats:** 30f of stillness first (so the audience sees "this is a list") → **18f per beat
(0.6s ≈ 100 BPM)**, of which the change occupies only the **first 6f** (`snap = 1 − (1 − x)^3.2`)
and the remaining 12f is completely still → three channels locked to the same beat: list
translation, pill/background colour cross-mix, pill squash (vertical `1.14 → 0.96 → 1`,
horizontal anti-phase `0.97 → 1.01 → 1`) → each theme also swaps the selected word's typeface
→ 3–4 beats → ≥30f hold on the final colour.
**Non-negotiables:**
- **The jump must be a jump, not a slide.** A change window over 10f, or a gentle curve,
  collapses the metronome into a scrolling list.
- All three channels read from **one clock**. Any channel half a beat late and "everything
  jumps together" degrades into three independent animations.
- The pill is a **lens**: outside it the list is uniform dark; inside is a clipped copy with
  the theme's colour and typeface. Colour changes only where geometry says so.
- Adjacent theme backgrounds must share lightness and differ in hue. A lightness jump reads
  as a flicker, not a re-skin.
- The list must be longer than the beat count — stopping on the last row exposes "there is
  nothing below".
**Pick this when:** a multi-theme or multi-persona claim; the densest rhythm in the film.
Strongly sound-dependent — pin the beats to the track or it reads as an interface glitch.

### brand-frame-snap
**Says:** we have switched mode / chapter.
**Skeleton:** a thick, pure brand-colour frame around the entire screen; a screen-recording
window inside it.
**Beats:** the frame grows first and encloses the screen; the recording drops into it. On a
mode change, the **whole frame hard-flips colour on the same frame as the layout inside it
changes**.
**Pick this when:** a two-mode or two-chapter product film where one `borderColor` does three
jobs at once: chapter navigation, state indication, brand presence. The frame can stay on
screen for the whole film as a packaging layer.

---

## Budgets for this family

| Recipe | Cap |
|---|---|
| Before/after slider | ≤1 per film (it is a strong, slow claim) |
| Card flip | ≤4 cards, 12f stagger |
| beat-step-list-theme-cycle | 3–4 beats; sound-bound |
| brand-frame-snap | frame may persist all film; colour flips are the beats |

## Source

Derived from `Vincentwei1021/video-shotcraft` —
`references/shots/data/before-after-slider-scrub.md`,
`references/shots/interaction/{theme-switch-moves}.md`,
`references/shots/rhythm/beat-step-list-theme-cycle.md`,
`references/shots/transition/{card-flip-reveal,circle-match-iris}.md`,
`references/shots/effects/brand-frame-snap.md` (Apache-2.0). Fetched 2026-12-07.
Prose guidance only; no code vendored.
