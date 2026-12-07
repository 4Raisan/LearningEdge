# Legibility budget

The single most common way a motion graphic looks amateur: text that is technically present
but unreadable at the size the viewer actually sees it.

## Minimum effective text height

| Class | Minimum | At 1080p |
|---|---|---|
| **Captions / text meant to be read** | **≥5% of frame height** | ≥56px, **60px recommended** |
| **Auxiliary text** | ≥3% of frame height | ≥32px |

**Effective height is not `fontSize`.** It is:

```
effective = fontSize × (every ancestor scale) × (perspective compression)
```

For 3D shots estimate perspective compression as `cos(rotY)`. Measure **actual pixels on
rendered frames**, never the number in the source.

## Text has exactly two states

| State | Rule |
|---|---|
| **Texture** | decorative small text inside a screenshot or mock. Must be **clearly** blurred or dimmed so nobody tries to read it. |
| **To be read** | meets the size minimum **and** has enough contrast, with a scrim or shadow over light backgrounds. |

**There is no middle state.** Text that is "reflowed but still unreadable" should be
deleted, not shrunk. The closing URL or CTA is the line that should least be small.

## The phone-window test

Shrink each captioned shot's frame to **480px wide** and look at it. If any line that is
meant to be read is not legible, the shot fails. This is the cheapest and most reliable
check in the whole pipeline.

## Camera and legibility

- **Information-dense shots are shot front-on.** Tilt is for texture, not for content.
- **Text close-ups use a lateral horizontal camera.** Side-on beats top-down for reading.
- **Never apply one camera style globally.** Choose per shot, verify per shot.
- **Camera must be steady.** No handheld shake by default in bright-field UI work. Camera
  noise is allowed only in dark atmospheric films, at very small values, verified on
  rendered frames.

## Sharpness in 3D

When text goes soft in a perspective shot, the cause is almost always **texture
rasterisation resolution**, not depth of field.

- Rasterise UI textures at **native size, then downscale** — or at **2–4× display size and
  downsample**.
- Zoom with **layout-level CSS zoom**, not `transform: scale`, so glyphs are re-rasterised
  at the new size.
- **Depth of field is atmosphere only.** It is never the fix for sharpness.

## Mock content quality

Hand-built UI is allowed only for non-replication scenes, and must pass a publication-grade
bar:

- native typography (the real type scale, real weights)
- text that fills the frame, not two sad words in a huge card
- a complete layout in shot — sidebar, comment column, toolbar — not a floating rectangle
- fictionalised or desensitised data: no real customer names, personal data, internal
  identifiers, keys, or live values

If the shot replicates a real page, use **real screenshots**; do not rebuild the UI by hand.

## Colour and contrast for animated text

- Body text ≤16px: **4.5:1** against its background. Large text: **3:1**.
- Text crossing a busy or light background needs a **scrim** (a soft dark radial or linear
  wash behind the text) or a shadow. A 1px shadow is not a scrim.
- Text over a moving background needs the scrim to be **screen-space and static**, not
  attached to the moving layer.
- On dark surfaces prefer 1px `rgba(255,255,255,0.08)` borders over solid grey hex.
- Flashing: **≤3 flashes per second** (WCAG 2.3.1, Level A). Above that is a hard fail
  regardless of area (2.3.3 is AAA but the threshold is the same).

## Anti-patterns

- Text that shrinks to fit, silently, at render time.
- A caption at 24px because "it looked fine on my monitor".
- Per-item glow used to make small text "pop" instead of making it bigger.
- Text on a light background with a hairline shadow and no scrim.
- Depth of field applied to the only readable text in the shot.
- Screenshot text at 1× inside a 2.45× zoom.
- Small text inside a mock UI that is *almost* readable — pick texture or readable.

## Source

Derived from `Vincentwei1021/video-shotcraft` — `references/aesthetic-rules.md` (Q1, Q2, Q3,
Q6, Q10, Q11) and `SKILL.md` (Apache-2.0); contrast and flash thresholds from
`nexu-io/openmotion` — `library/design/craft/color.md` and
`library/design/craft/animation-discipline.md` (Apache-2.0). Fetched 2026-12-07.
Prose guidance only; no code vendored.
