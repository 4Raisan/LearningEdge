# Type scale, spacing and pairing

## The scale

Build the scale **multiplicatively** — 1.2 or 1.25 per step — and cap it at **6–8 sizes**.
More sizes than that is not a system, it is a pile of one-off decisions.

| Role | Size (px) | Line height | Tracking |
|---|---|---|---|
| Display | 48–72 | 1.0–1.2 | −0.02em to −0.03em |
| H1 | 32–48 | 1.0–1.2 | −0.01em to −0.02em |
| H2 | 24–32 | 1.2–1.3 | −0.01em |
| H3 | 20–24 | 1.3–1.4 | 0 |
| Body | 15–18 | 1.5–1.6 | 0 |
| Small | 13–14 | 1.5 | 0 |
| Caption | 11–12 | 1.5 | +0.01em to +0.02em |

**Line height by size, not by taste:** ≥32px → `1.0–1.2`; 15–18px → `1.5–1.6`; ≤14px → `1.5`.

## Tracking — the rule that makes or breaks craft

No exceptions, no "it looked fine".

| Context | Tracking |
|---|---|
| Body 14–18px | `0` |
| Small 11–13px | `+0.01em` to `+0.02em` |
| UI labels / button text | `+0.02em` |
| **ALL CAPS** | **`+0.06em` to `+0.1em` (required)** |
| Headings 32px+ | `−0.01em` to `−0.02em` |
| Display 48px+ | `−0.02em` to `−0.03em` |
| Editorial display 56px+ | `−0.02em` to `−0.05em` |

The 0.06em floor for caps traces to the classic 5–10%-of-em rule for capitals. Anything
tighter makes caps read as a mistake.

**Negative tracking is Latin-only.** CJK display gets `0`. Arabic, Persian and Urdu —
cursive-joining scripts — get `0` as well.

## CJK overrides

If the film carries CJK text, these override the Latin table everywhere:

| Context | CJK line height |
|---|---|
| Display / H1 | **1.3–1.4** (even at 72–96px+) |
| Body | **1.7–1.8** |

There is no upper size tier: a cover or hero title gets 1.3–1.4 however large it is.
Latin leading on CJK display is the single most common bilingual craft failure.

## Measure

- **50–75 characters** per line.
- `max-width: 65ch` is the safe default.
- Editorial body: **60–70ch**.
- Never `text-align: justify`.

## Weights — three, not a ladder

| Role | Weight | Used for |
|---|---|---|
| **Read** | 400 / 450 | body copy |
| **Emphasize** | 510 / 550 | UI text, labels, navigation |
| **Announce** | 590 / 600 | headlines, buttons |

**700+ is rarely needed.** Do not build a graduated ladder (regular → medium → semibold →
bold → extrabold). Weight should **jump**, not step. A ladder of five weights with no role
assignment is how hierarchy becomes noise.

## Pairing

- **Maximum two typefaces per artifact** (a third is acceptable only as a monospace for code
  or data, and it must be used as a role, not as decoration).
- Always declare a **system fallback chain**. Never `font-family: system-ui` alone on a
  heading — the fallback decides the look on the machine that matters.
- Do not mix a serif and a slab without a clear role split.
- A working three-role set: `font-display` (headlines), `font-body` (everything you read),
  `font-mono` (identifiers, numbers, code, labels).

Example chains:

```
font-sans   : "Albert Sans", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif
font-display: "Albert Sans", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif
font-mono   : "IBM Plex Mono", "SFMono-Regular", Consolas, monospace
campaign    : "Instrument Serif", Georgia, serif
```

## Optical sizing and numerals

- Use **tabular numerals** (`font-variant-numeric: tabular-nums`) for anything that counts
  or animates — count-ups, timers, readouts, axis ticks. Proportional digits make a counting
  number jitter horizontally.
- For a **fixed-width slot** holding changing text, set the slot width from the *widest*
  possible value (or the heaviest weight) at build time, so the line never reflows mid-shot.
- Lay out a variable-weight animation at its **heaviest** weight; the lighter frames then
  sit inside the slot instead of pushing the line around.
- Optical sizing: at display sizes, thin strokes look thinner and counters look larger.
  A 500-weight outline word at 220px reads as elegant; the same word at 700 reads as a
  balloon.

## Common mistakes

- ALL CAPS without ≥0.06em tracking.
- Display ≥32px without negative tracking.
- CJK display set at Latin leading.
- Multi-line CJK cover title below 1.3 line height.
- Negative tracking applied to CJK or to a joining script.
- More than three type sizes above the fold.
- Serif and slab mixed with no role split.
- Body copy justified.
- Proportional digits in a count-up.

## Source

Derived from `nexu-io/openmotion` — `library/design/craft/typography.md` and
`library/design/craft/typography-hierarchy-editorial.md` (Apache-2.0), both adapted
upstream from `referodesign/refero_skill` (MIT); scale values cross-checked against
`packages/design-system/tokens.json`. Fetched 2026-12-07. Prose guidance only; no code vendored.
