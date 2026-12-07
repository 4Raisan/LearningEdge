# Brand kit and theme structure

Two independent systems, both useful, and they solve different problems:

- A **semantic palette** (7 roles) is what a scene engine actually consumes.
- A **brand kit document** is the human-readable art direction that decides *which* values
  fill those roles and what the motion should feel like.

A studio needs both: the palette is the contract, the brand kit is the brief.

## The 7-role semantic palette

The smallest palette that still produces a designed look. Every preset — light, dark,
editorial, neon — is exactly these seven values.

| Role | What it is | Typical relationship |
|---|---|---|
| `page` | the canvas / frame background | darkest in a dark theme, lightest in a light theme |
| `surface` | cards, panels, windows sitting on the page | one step *away* from `page` in lightness |
| `field` | inputs, wells, inset areas inside a surface | one step back toward `page` |
| `text` | body and heading ink | max contrast against `surface` |
| `muted` | secondary text, labels, captions | ~4.5:1 against `surface`, clearly below `text` |
| `accent` | **the** accent — one per theme, never two | the only saturated colour on screen |
| `border` | hairlines, dividers, card edges | barely visible; one step from `surface` |

Read as a ladder: `page → surface → field` walk lightness in one direction, `text → muted`
walk it back. A palette where those three surface roles are the same value has no depth and
reads as a flat slide.

### Nine worked presets

| Preset | page | surface | field | text | muted | accent | border |
|---|---|---|---|---|---|---|---|
| vintage-kraft | #c8aa7d | #dfc69e | #ccb086 | #382a20 | #6b513b | #8b4937 | #ac895e |
| deep-ocean | #0b1620 | #142735 | #1c3443 | #e8f1f5 | #9fb6c3 | #7cc8b4 | #304957 |
| obsidian-violet | #14121b | #211d2c | #2e283d | #f0edf7 | #b3a9c5 | #bca0e8 | #41364f |
| modern-light | #f4f7fb | #ffffff | #edf2f8 | #142238 | #5c6b82 | #2563eb | #d8e2ef |
| midnight | #090f1a | #111c2c | #162438 | #f0f5ff | #9babbe | #61d9ef | #293b52 |
| solar-pop | #f9faf6 | #ffffff | #f0f3e7 | #26342b | #637067 | #527434 | #dde4d5 |
| coral-burst | #fffffe | #ffffff | #f9f2f3 | #1f1235 | #716579 | #d94e59 | #e9dfe6 |
| color-play | #f7f5fb | #ffffff | #eee9f7 | #282039 | #726781 | #7354b5 | #e2dbea |

Note what every preset does: `surface` and `field` are never the same value; `muted` is a
desaturated sibling of `text`, not a grey; `border` is a hairline that disappears at thumbnail
size. Copy the *relationships*, not the hexes.

### Preset mechanics worth copying

- **One palette file, two consumers.** The scene adapter and the theme picker both read the
  same source, so a preset can never mean two different things.
- **Overrides are stored separately** (`themeId` + optional `themeColors` in the project
  file), never by mutating the preset.
- **A render call can pass a theme inline**: `{"theme":"coral-burst","colors":{"accent":"#2459ad","surface":"#e1ecff"}}` —
  a preset plus a partial override, no new preset needed.
- **Unknown or missing preset ID falls back to the default preset**, never to a black frame.
- **A continuous colour-picker drag is one undo step**, not one step per frame.
- **Compact preset captions** (36px, near the bottom) — the picker must not compete with the
  canvas it is previewing.

## Brand kit document structure

A brand kit is a **document**, not a token dump. It is supplied explicitly to whoever is
making the film; it is *not* an automatically applied theme. Write one per brand, keep it
under two pages, and use these sections:

1. **Name and message** — the brand name as it must be spelled, the one-sentence promise,
   the words that are banned.
2. **Visual language** — a colour *role* table, not a swatch wall. For each role: name,
   hex, and one line on what it is for.
   Example role set: Paper / Type / Sky / Water / Pigment / Soft wash / Accent.
3. **Assets** — logo files and their clear-space rule, wordmark variants, icon set and its
   stroke weight, approved photography or illustration direction.
4. **Motion handoff** — what the motion should feel like, stated as constraints
   ("painted, not glossy 3D plastic", "titles stay still while being read").

## Motion design direction document

The companion to the brand kit, written for the film rather than the product. Sections:

1. **Identity and message** — what this film says, in one line.
2. **Composition and material** — what the canvas should feel like. Say what it must *not*
   feel like; that half does more work than the positive half.
3. **Motion and pacing** — tempo, which moves are allowed, which are banned.
4. **Sound** — vocabulary of sounds, and which families are banned.
5. **Adaptation** — how the direction degrades across aspect ratios and lengths.
6. **Review** — the checklist a reviewer runs before sign-off.

Two rules that appear verbatim in a working direction doc, and are worth lifting:

- **"Do not apply one reveal effect to every scene."** The reveal is a per-scene decision.
- **"Carry a shared visual element across a transition only when the next shot continues
  the same idea."** A transition that is merely pretty is a cut with extra frames.

## Design-system document structure (per system)

For a full design system rather than a single brand, the per-system folder is:

```
library/design/systems/<id>/
├─ DESIGN.md      human-readable spec
├─ tokens.css     the machine map
└─ manifest.json  schema + file pointers + which craft rules apply
```

`DESIGN.md` uses nine fixed sections, in this order:

1. Visual Theme & Atmosphere
2. Color
3. Typography
4. Spacing & Grid
5. Layout & Composition
6. Components
7. Motion & Interaction
8. Voice & Brand
9. Anti-patterns

The **Anti-patterns** section is not optional — it is the part that stops a system from
drifting back to defaults. A working example's list: no off-palette colours; don't flatten
hierarchy; no decorative effects that reduce readability; don't mix unrelated visual metaphors.

`manifest.json` carries `schemaVersion`, a `files` map (`design`, `tokens`, `designTokens`,
`tailwind`, `components`), a `craft` block (`applies`, `suggested`, `exemptions`) naming
which craft rules the system opts into or out of, plus `preview` and `sourceFiles`.

Content shape inside the sections, as a concrete sample:

- **Color** — Primary / Secondary / Success / Warning / Danger / Surface / Text / Neutral,
  each with hex **and** a line on when to use it.
- **Typography** — `Scale: 14/16/18/24/32/40`, `Families: primary=…, display=…, mono=…`,
  `Weights: 100…900`.
- **Spacing & Grid** — a stated baseline ("8pt baseline grid").
- **Motion & Interaction** — "short, purposeful transitions (150–250ms) with stable easing."

## Deriving a theme from the product, not from taste

The strongest rule in this whole area: **the film's visual language must grow out of the
product itself.** Before any styleframe, extract a design spec from the product's own design
system, source, or computed styles:

- font families and the weights actually used
- size hierarchy, line-height, tracking
- grid and spacing rhythm, alignment habits, information density
- corner radius
- background / surface / body / accent / status colours, gradients, materials

Then every title, caption, number, card, layout, transition, particle and light effect must
reuse — or restrainedly extend — those tokens.

When you use a shot recipe or template, inherit **only** its structure, motion grammar,
rhythm and tuned parameters. Fonts, typography, colour and materials are re-skinned to the
target product. A recipe card is a skeleton, not a skin.

## Source

Derived from `Vincentwei1021/video-shotcraft` — `SKILL.md`, `template/THEMES.md`,
`src/themes/palettes.json`, `assets/brand/BRAND.md` (Apache-2.0); and `nexu-io/openmotion` —
`packages/design-system/brand/BRANDKIT.md`, `packages/design-system/brand/MOTION_DESIGN.md`,
`library/design/systems/agentic/DESIGN.md` + `manifest.json` (Apache-2.0).
Fetched 2026-12-07. Prose guidance only; no code vendored.
