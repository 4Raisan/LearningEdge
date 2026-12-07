# Quantify

Shots that answer **"here is the number."** Charts, gauges, counts, coverage.

Timings at 30fps in frames (`f`).

---

## The prerequisite for every recipe here

**Real chart context.** Real axis labels, real data, real copy. Every data recipe in the
source catalogue was rejected when tried on greyscale placeholders — a chart shot without
real labels is decoration, and the audience knows it.

Also:
- Readouts, ticks and labels **≥32px**; the main readout **120–176px**.
- The chart **fills the frame** — it is not a card floating in the middle.
- **≥36f true rest** at the end.
- Each variant **≤1 per film**.

---

### chart-live-moves (3 variants)

**A — oscilloscope-stream.** *Says:* it is live.
A sampling window pans at 8px/f; a Gaussian pulse spikes (2.2× amplitude) and the readout
jumps to accent; the stream brakes to true rest, then pushes slowly toward the spike.
**Pick this when:** the claim is real-time-ness.

**B — unit-dot-swarm-regroup.** *Says:* every dot is a person.
320 dots (≈40 renders each) scatter → three clusters (sunflower-spiral packing) → queue into
bars with real axis labels → assemble into a dot-matrix number. Springs: stiffness 150,
damping 13, 8f stagger.
**Pick this when:** the claim is "each number is an individual".

**C — axis-rescale-shock.** *Says:* growth broke the chart.
The line breaks through the chart ceiling by 226px — an accent thick line running into the
title area and the KPI number — a half-beat pause — then the y-axis re-scales: old ticks fly
out, new ticks slide in, the grid densifies, the old line flattens, with a 10px shake.
**Pick this when:** the claim is "it no longer fits".

---

### gauge-readout-moves (2 variants)

**A — needle-sweep-selftest.** *Says:* power-on.
Needles sweep the full 270° arc in 12f ease-out, lighting ticks as they pass, then spring back
with ~8° overshoot to the true value; 4f stagger across three gauges; the readout pops **on
the frame the needle settles**.
**Pick this when:** a dashboard opening ritual or a multi-metric reveal. 4.7s.

**B — tape-scroll-fixed-pointer.** *Says:* one metric just jumped.
A full-height scale tape scrolls behind a fixed pointer and window: slow climb to the old
limit → the limit line breaks → 5f pre-pull → 22f sprint (peak ~100px/f, vertical motion
blur) → spring brake with overshoot.
**Pick this when:** a single big metric change. 5s.

**Hard rule for both:** ≥30f true rest. **Needle-type shots must never drift at the tail** —
a gauge that keeps creeping reads as a broken instrument.

---

### value-stagger-gradient
**Says:** the parameters drive the form.
**Skeleton:** 16 bars filling the frame.
**Beats:** beat one — delay is a time stagger, while height, hue, offset and blur are each
laid out as a gradient from first bar to last. Beat two — the stagger origin moves to the
centre and a pulse re-lays the amplitudes with the centre as the maximum.
**Pick this when:** demonstrating a parameterised or tool-driven capability; also a direct
entrance for data, spectrum or equaliser UIs. 5s. The second beat is the one clear peak.

---

### countdown-arc-scatter
**Says:** a time promise, as a number.
**Skeleton:** 9 equal-size numerals on one circle (centre (960, 1150), R = 700), placed
tangentially, 112px bold tabular; the title sits above.
**Beats:** 5f reverse anticipation (+3°) → spring 99° → 0° (`damping 12 / stiffness 60`:
~24f to a ~2° overshoot, ~34f to settle) → numbers at the arc ends fade by angle
(`op = clamp((70 − |pa|) / 22)`) → the hero number lifts off 2f before settle and travels
20f asymmetric in-out into the title's first-character slot (fixed 0.6em slot width), growing
112 → 150px → the other 8 defocus-fade **in place** (`blur(out·6)`, no displacement) 4f
before the hero moves → title words fade in on overlapping windows with `blur((1−p)·10)` and
a 0.12em rise → the last word recolours (the only colour event) → 22f hold.
**Pick this when:** "5 min to install"-style time promises, or a data reveal that wants a
dial vocabulary on a light background. 3.3s; compressible to a single 33f beat.

---

### glow-flyline-moves (3 variants)
**Says:** data is moving between things.
**Skeleton:** a dark field; glowing orbs and arcs connecting them.
**Beats:**
- *glow-orb-ambient* — orb noise as a bed. 5.7s, low energy.
- *flyline-arc* — arcs connect nodes. 4.7s, medium.
- *orb-flyline-relay* — orbs and arcs resonate on the same frame. 5.5s, medium-high.
**Pick this when:** the film's one dark segment needs atmosphere (A), a data-flow story (B),
or a background that answers the foreground (C). **Never use back-to-back with another dark
glow-line shot** — leave ≥2 bright shots between them. Entering and leaving a dark field
costs a hidden-cut transition; do not hard-cut between bright and dark.

---

### radial-wave
**Says:** the system powers on.
**Skeleton:** a 17×9 dot array filling the frame.
**Beats:** dots light by Euclidean distance from the wave source, each overshooting to 1.5×
then settling to steady; after the first wave passes, a second brighter pulse contracts
inward from the outer ring back to the centre.
**Pick this when:** a "power on" beat at the start of a product or brand shot; also an
establishing shot for data grids, node maps and coverage stories. 3.8s. One burst, then a
low-energy steady state.

---

## Numbers cheat-sheet

| Element | Minimum size |
|---|---|
| Main readout | 120–176px |
| Axis ticks, labels, secondary readouts | ≥32px |
| Captions | ≥56px (5% of 1080p) |
| Auxiliary | ≥32px (3% of 1080p) |

Use **tabular numerals** for anything that counts, so digits do not jitter horizontally.

## Source

Derived from `Vincentwei1021/video-shotcraft` —
`references/shots/data/{chart-live-moves,gauge-readout-moves}.md`,
`references/shots/ui-entrance/{value-stagger-gradient,radial-wave}.md`,
`references/shots/typography/countdown-arc-scatter.md`,
`references/shots/effects/glow-flyline-moves.md`,
`references/aesthetic-rules.md` (Q11, R1) (Apache-2.0). Fetched 2026-12-07.
Prose guidance only; no code vendored.
