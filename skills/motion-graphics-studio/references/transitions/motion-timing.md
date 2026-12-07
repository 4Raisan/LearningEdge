# Motion timing: durations, curves, springs

## When motion earns its place

The research consensus is uncomfortable but useful: **animation does not beat a static
diagram for teaching.** A meta-analysis of animation-and-instruction studies found no
general advantage; the one reliably endorsed use case is **real-time spatial or temporal
reorientation** — page transitions, container morphs, viewpoint changes, progress
indicators.

So:

| Animate | Do not animate |
|---|---|
| moving through space | to teach a concept |
| moving through time | to decorate |
| changing state | to signal "premium" |
| reorienting the viewer | to fill silence |

Everything below assumes the motion has a job.

## Duration table

| Duration | Use |
|---|---|
| **50–100ms** | instant feedback — button press, toggle, hover |
| **150ms** | **the default for state confirmation.** This is the convergence point across Material 3 (`short3`), IBM Carbon (`moderate-01`), Shopify Polaris, Tailwind's default and Salesforce SLDS (`duration-fast`). |
| **200–300ms** | entering UI — modals, sheets, dropdowns |
| **300–500ms** | cross-screen transitions, container morphs |
| **>500ms** | reserved for cross-screen, staged, or platform-native motion |

Two constraints on top:

- **Non-navigation micro-interactions stay under 500ms.**
- **Frequent animations stay ≤200ms.** A hover seen 50 times a session must be near-instant.
- **Mobile runs 20–30% shorter than desktop.**

The 150ms default is not arbitrary — it is where five independent design systems landed. If
you have no reason, use it.

## Curve or spring?

| Change | Use |
|---|---|
| opacity, colour, a value between two known points | **curve** (cubic-bezier) |
| position, scale, rotation, anything gesture-driven | **spring** |

A curve knows where it ends. A spring knows how it gets there. Using a curve for a
gesture-driven move produces a dead stop; using a spring for an opacity change produces an
overshoot you did not ask for.

## Easing curves

| Name | Value | Character |
|---|---|---|
| M3 standard | `cubic-bezier(0.2, 0, 0, 1)` | front-loaded; the modern default |
| M2 legacy | `cubic-bezier(0.4, 0, 0.2, 1)` | the old Material curve; renamed `legacy` |
| ease-out | `cubic-bezier(0, 0, 0, 1)` | fast start, long settle |
| ease-standard | `cubic-bezier(0.33, 0, 0.67, 1)` | symmetric |
| ease-out-quint | `cubic-bezier(0.22, 1, 0.36, 1)` | snappy with a soft landing — the workhorse for text reveals |
| ease-out-expo | `cubic-bezier(0.23, 1, 0.32, 1)` | very front-loaded; arrivals that should feel instant |
| ease-in-out-circ | `cubic-bezier(0.77, 0, 0.175, 1)` | slow-fast-slow; camera moves |
| ease-in (doors) | `cubic-bezier(0.42, 0, 0.8, 0.25)` | "making way" |
| ease-in (push) | `cubic-bezier(0.12, 0.9, 0.2, 1)` | heavy object arriving |
| ease-in-out (camera pan) | `cubic-bezier(0.65, 0, 0.35, 1)` | smooth pan |
| asymmetric reveal | `cubic-bezier(0.6, 0, 0.18, 1)` | title demotion, one-way moves |

Note: Material 3's `emphasized` easing is a **two-segment Bézier path**, not a single
cubic-bezier. Do not approximate it with one curve if you need the real feel.

**Easing direction carries meaning.** Ease-out on an entrance reads as "arriving"; ease-in
on an exit reads as "making way" / "evaporating"; ease-out on an exit reads as "floating
away", which is usually wrong.

## Springs

Spring parameters are `(damping, stiffness)` — the values below are the tuned ones from
working shots.

| Use | damping | stiffness | Behaviour |
|---|---|---|---|
| Brace expansion | 14 | 130 | ~8f to position, ~11f to a ~9% overshoot peak, ~24f to settle |
| Card flip settle | 15 | — | settles after a 14° overshoot |
| Wipe blade | 13 | 75 | ~13f to 180°, ~5° overshoot |
| Dot swarm regroup | 13 | 150 | tight, minimal bounce |
| Marker block sweep | 20 | 190 | no visible bounce (damping <14 bounces past the edge) |
| Icon spring-in | 14 | 90 | soft, deliberate |
| Logo bloom from a line | 11 | 130 | visible bounce, brand energy |
| Diagonal cut follow-up | 16 | 170 | crisp, no bounce |
| Versus stamp | 12 | 260 | hard hit |
| Countdown arc | 12 | 60 | slow, heavy, ~2° overshoot |
| Timeline card | ~11 | — | visible overshoot |

Framework defaults disagree wildly, so never trust them:

| Framework | Default damping ratio |
|---|---|
| motion.dev physics | ζ ≈ 0.5 — bouncy |
| React Spring `default` | ζ = 0.997 — critically damped |
| Apple SwiftUI default | `(response: 0.5, dampingFraction: 0.825, blendDuration: 0)` |

All three SwiftUI presets share the 0.5s base and differ only in bounce (0 / 0.15 / 0.3).

**Rest condition:** unmount or stop a spring only when it has measurably settled — e.g.
`|θ − target| < 0.3°` for 4 consecutive frames. Removing a still-moving spring produces a
visible pop.

## Speed and blur

- **Sense of speed comes from acceleration, not uniform fast motion.** Uniform motion reads
  as a cheap slideshow.
- Directional motion blur amount ≈ `0.085 × speed` (px/frame), capped — 64px for a whip pan,
  36px for a versus slam, 30px vertical for a long scroll, 22px for a flying card, 16px for
  a brace expansion.
- Do not mount the blur filter when speed is low (`|v| < 8px/f`) — an idle blur softens text
  for nothing.
- **Do not put thin beams or line art inside multi-sample motion blur.** Rotation gets
  sampled into striped duplicates — a hidden source of cheapness. Render thin light effects
  on their own layer.
- **Do not put semi-transparent overlays inside multi-sample motion blur** — it produces
  vertical banding artefacts. Give them their own layer on the same camera.

## Looping motion

- Carousels: run 3–5 cycles, then pause.
- Skeleton shimmer: until content lands.
- Reward animations: **one-shot**, never looped.
- Spinners: stop at 60s.
- Anything with `feTurbulence` (boil, grain, hand-drawn wobble) must **freeze** before a
  hold, or the frame never truly rests.

## Reduced motion

- Strip translate, scale, rotate and parallax. Keep opacity and colour crossfades.
- Provide a pause control for motion longer than 5 seconds (WCAG 2.2.2, Level A).
- Vestibular safety (WCAG 2.3.3) is AAA but the flashing threshold is not negotiable:
  **≤3 flashes per second** (2.3.1, Level A).

For a video file the practical equivalent is: no full-frame flash faster than 3Hz, and keep
whole-frame impacts ≤3 per film.

## Common mistakes to lint for

- **"Doherty Threshold = 400ms."** The paper's lowest value is 300ms. Cite it correctly.
- **"Heer & Robertson showed 1s per stage."** They tested 1.25s and 2s only.
- **"Skeleton screens are 11% faster."** A misattribution; do not repeat it as fact.
- **Animation that performs rather than confirms a state change.**
- **>500ms on a non-cross-screen transition.**
- **Animation as the only signal of a state change** — always pair with a static cue
  (colour, icon, position).
- **Hero choreography in a productivity context** — a tool's first screen should be usable,
  not a show.

## Source

Derived from `nexu-io/openmotion` — `library/design/craft/animation-discipline.md`
(Apache-2.0, citing Tversky, Morrison & Bétrancourt 2002; Material 3; IBM Carbon; Shopify
Polaris; Salesforce SLDS; Apple SwiftUI; WCAG 2.2) and
`packages/design-system/tokens.json` (Apache-2.0); spring and blur values from
`Vincentwei1021/video-shotcraft` — `references/shots/**/*.md` (Apache-2.0).
Fetched 2026-12-07. Prose guidance only; no code vendored.
