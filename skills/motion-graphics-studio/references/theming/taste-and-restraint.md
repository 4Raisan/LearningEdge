# Taste, restraint and anti-slop

The failure mode this file exists to prevent: output that is *recognisably machine-made*.
Every rule below is a check you can run against a rendered frame.

## The seven cardinal sins (block the ship)

1. **Default Tailwind indigo as the accent.** The exact values to grep for and ban:
   `#6366f1`, `#4f46e5`, `#4338ca`, `#3730a3`, `#8b5cf6`, `#7c3aed`, `#a855f7`.
   If your accent is one of these, nobody will believe a human chose it.
2. **Two-stop "trust" gradient on the hero.** Purple→blue, blue→cyan, indigo→pink. A gradient
   whose only job is to signal "modern".
3. **Emoji as feature icons.** ✨ 🚀 🎯 ⚡ 🔥 💡. Use monoline SVG at **1.6–1.8px stroke**,
   `currentColor` fill/stroke, so the icon takes the theme's ink.
4. **Sans-serif on display text when the theme binds a serif.** If a display face is defined,
   display text uses it. No exceptions, no "it looked cleaner".
5. **Rounded card with a coloured left-border accent.** The single most recognisable
   template tell.
6. **Invented metrics.** "10× faster", "99.9% uptime", "50% less". If the number is not
   sourced, delete it — a plausible fake number reads as a lie, not as polish.
7. **Filler copy.** Lorem ipsum, "Feature one / Feature two / Feature three", "Welcome to
   our platform". If you cannot write the real sentence, the frame is not ready.

## Soft tells (fix before review)

- **The standard sequence with no variation**: Hero → Features → Pricing → FAQ → CTA. Vary
  the order, the density, or the entry point.
- **External placeholder image CDNs**: `unsplash.com`, `placehold.co`, `placekitten.com`,
  `picsum.photos`. A placeholder that survived to delivery.
- **More than ~12 raw hex values outside the theme file.** Past that threshold you do not
  have a palette, you have a pile.
- **`var(--accent)` used 6+ times in the rendered body.** Cap at **2 visible accent uses per
  screen** (see colour budget below).

## Polish tells (fix if you have time)

- Sections with no stable identifier, so a reviewer cannot point at the thing they dislike.
- **Decorative blob / wave SVG backgrounds.** They add motion without meaning.
- **Perfectly symmetric layout with no visual tension.** Alternate density — one tight
  section, one breathing section. Uniform section spacing reads as a template.

## The soul rule

**~80% proven patterns + ~20% distinctive choice.** The 20% lives in exactly four places:

1. one bold visual move
2. voice and microcopy
3. one memorable micro-interaction
4. one detail only someone who actually used the product would add

Test: *if a reviewer screenshots the artifact and someone outside the project can identify
which product it's from, you have soul. If not, you shipped a template.*

## Colour budget

Four layers, by share of pixels:

| Layer | Share | Tokens |
|---|---|---|
| Neutrals | **70–90%** | `--bg`, `--surface`, `--fg`, `--muted`, `--border` |
| Accent (exactly one) | **5–10%** | `--accent` — never invent a second accent |
| Semantic | 0–5% | `--success`, `--warn`, `--danger` |
| Effect | <1% | gradients, glows — rarely justified |

**Accent discipline: at most 2 visible uses of `--accent` per screen.** The typical pair is
one eyebrow/chip plus one primary CTA. Links count as accent. Hover and focus rings count
as accent. If you need a third, you need hierarchy, not colour.

### Contrast gates

| Element | Minimum ratio |
|---|---|
| Body text ≤16px on background | **4.5:1** |
| Large text (>18px, or 14px bold) | **3:1** |
| UI component against adjacent surface | **3:1** |

For text, use a darkened accent (a `600`-level shade); keep the brand-bright value for fills
only. A bright accent on text is the most common contrast failure.

### Base values that avoid the two ugly extremes

| Theme | Background | Foreground |
|---|---|---|
| Dark | `#0f0f0f` (never `#000`) | `#f0f0f0` (never `#fff`) |
| Light | `#fafafa` (never `#fff`) | `#111111` |

On dark surfaces prefer **semi-transparent white borders** — 1px `rgba(255,255,255,0.08)` —
over a solid grey hex, so borders stay consistent across every surface step.

### Gradients

A gradient must **separate hierarchies**, not decorate empty space. If removing the gradient
loses no information, remove it.

## Restraint in motion

- **Highlight/sweep effects: better none than many.** Batch entrances rely on the motion
  itself, not per-item glow. Mass glint and bloom are cheap; one high-quality light effect
  is fine. **One light effect for the protagonist, per shot.**
- Any retained light effect must be **clipped by the host element's corner radius**. Light
  spilling past the rounded corner is a classic source of cheapness.
- **A single protagonist per shot, with a complete action arc.** One subject that goes
  spotlight → push-in → hover → settle beats a group dance.
- **Camera position serves legibility.** Information-dense shots are shot front-on; text
  close-ups use a lateral horizontal camera. Never apply one camera style globally.
- **Sense of speed comes from acceleration, not uniform fast motion.** Uniform motion reads
  as a cheap slideshow. Always non-linear easing plus non-uniform stagger.
- **Fly-in destinations must be real slots in the layout.** Elements must not float above
  the page at rest.

## Restraint in sound

- Choose music and SFX by **film genre**, not by event. A strong-drum electronic bed plus a
  cinematic SFX vocabulary (whoosh / impact / riser / sparkle / transition).
- **Game sound-pack timbres are banned.** The ban is on timbre, not on action — real-world
  object sounds are wanted. Test question: *does this sound like the real object, or like a
  game-engine feedback beep?*
- **Foley over decorative sound.** Trim every sound to exactly the length of its action.
- Batch entrances do not get per-item sounds. One sound for a group; individual sounds for
  the protagonist only.

## Review checklist

Run this against a rendered frame, not against the source:

- [ ] Accent is not one of the banned indigo hexes; exactly one accent colour.
- [ ] ≤2 visible accent uses on screen.
- [ ] No two-stop trust gradient; no decorative blob/wave background.
- [ ] No emoji icons; icons are monoline, 1.6–1.8px, `currentColor`.
- [ ] Display type uses the theme's display face; no invented metrics; no filler copy.
- [ ] No card with a coloured left border.
- [ ] Hex count outside the theme file ≤12.
- [ ] Body text ≥4.5:1, large text ≥3:1.
- [ ] One light effect, clipped to its host's radius.
- [ ] Section spacing is not uniform; density alternates.
- [ ] Shrink the frame to 480px wide — is every line that is meant to be read still legible?

## Source

Derived from `nexu-io/openmotion` — `library/design/craft/anti-ai-slop.md` and
`library/design/craft/color.md` (Apache-2.0), both themselves adapted upstream from
`referodesign/refero_skill` (MIT); and from `Vincentwei1021/video-shotcraft` —
`SKILL.md` and `references/aesthetic-rules.md` (rules Q4, Q5, Q6, Q9, R2, S1, S4)
(Apache-2.0). Fetched 2026-12-07. Prose guidance only; no code vendored.
