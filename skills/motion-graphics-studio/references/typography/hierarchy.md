# Hierarchy

## The contract

Three rules, all of which must hold on every screen:

1. **One dominant entry point.** One element wins — not two, not three.
2. **Intentional rhythm between levels.** Hierarchy is the *contrast* between levels, not a
   list of sizes.
3. **Recoverable information flow.** A viewer who lands mid-frame can still find the top.

## Five hierarchy vectors

| Vector | Direction | Reads as |
|---|---|---|
| **Scale** | large → small | primary → secondary |
| **Weight** | heavier → lighter | primary → secondary |
| **Spacing** | more space → less | more important |
| **Tracking** | tighter | faster, more urgent |
| **Tracking** | wider | ceremonial, slower |
| **Alignment** | breaking the grid | importance |

**At least two vectors must work in the same direction for the dominant element.** A big
word in the same weight and the same spacing as everything else is not dominant; it is just
big.

Semantic role and visual role may differ — an H3 can out-rank an H2 visually — provided the
information flow stays intact.

## Two failure modes

**Flat hierarchy.** Scale steps too close (18 / 20 / 22px), weight used exactly once,
uniform spacing. Nothing wins. Fix by increasing contrast and moving **≥2 vectors at once**.

**Noise hierarchy.** Too many elements competing. Fix by promoting one and demoting
*everything else* — not by adding another emphasis.

## Three-level working model

| Level | What it is | How many |
|---|---|---|
| **Primary** | the entry point | one per visual region; may be re-established at a pacing reset |
| **Secondary** | structure — headings, group labels | as needed |
| **Tertiary** | incidental — labels, captions, metadata | as needed |

**More than three visible levels above the fold is usually a composition problem**, not a
type problem. Cut an element.

## Editorial hierarchy

The editorial pattern is the most reliable way to make a frame look designed, because the
scale jump does the work that colour and decoration usually fake.

| Element | Scale (px) | Weight | Tracking | Leading | Spacing role |
|---|---|---|---|---|---|
| Display / lede | 56–96 | light or regular | −0.02em to −0.05em | 1.0–1.1 | ≥2× line-height above **and** below |
| Deck / standfirst | 18–24 | regular | 0 | 1.4–1.5 | tight under the display |
| Body | 16–18 | regular | 0 | 1.6–1.7 (serif) | 60–70ch measure |
| Pull quote | 28–40 | **regular/light, never bold** | −0.01em | 1.2–1.3 | breaks the body column; large space above and below |
| Caption / label | 11–13 | medium | +0.01em to +0.06em (caps) | 1.4 | tight to its referent |

Rules that carry the look:

- **The gap between display and deck is the signature.** 56–96px down to 18–24px is an
  intentional cliff, not an accident.
- **Whitespace carries hierarchy.** The above-the-fold display element needs ≥2× its own
  line height of space above *and* below.
- **Restrained bold.** Display is often light or regular. Upper bound: 1–2 bold phrases per
  400 words.
- **Asymmetrical rhythm: dense → spacious → medium.** Uniform section padding reads as a
  template.
- **A pull quote is typographic. It does not need a container.** No border-left, no tinted
  background, no card. One per long-form piece is usually correct; two is the maximum.
- A pull quote may use `var(--accent)` — and that is typically the **only** accent use on
  the page.
- UI chrome does not belong in the reading column.

## Anti-patterns

- **Graduated weight ladder** — regular → medium → semibold → bold → extrabold with no role
  assignment. Weight should jump, not step.
- **Uniform section spacing** across the whole piece.
- **Heading as the only hierarchy vector** — size-only hierarchy.
- **Symmetrical emphasis** — two co-primaries. One must lose.
- **Bold display headline** when the piece is editorial.
- **Pull quote styled as a callout box.**
- **Deck set at body size** — the deck exists to be a second voice.
- **A heading for every section** — some sections should just be body.
- **Positive tracking on display type.**

## Lint checklist

- [ ] Exactly one element is visibly dominant in each visual region.
- [ ] The dominant element wins on ≥2 vectors (scale, weight, spacing, tracking, alignment).
- [ ] **No two adjacent levels share the same scale AND weight AND spacing.**
- [ ] Spacing between levels varies — **at least one gap is ≥1.5× the others**.
- [ ] Scale steps between levels are ≥1.25× apart, **or** compensated by a weight or
      spacing jump.
- [ ] ≤3 visible levels above the fold.
- [ ] Section spacing is not uniform; density alternates.
- [ ] Any pull quote has no container and is not bold.

## Source

Derived from `nexu-io/openmotion` — `library/design/craft/typography-hierarchy.md` and
`library/design/craft/typography-hierarchy-editorial.md` (Apache-2.0). Fetched 2026-12-07.
Prose guidance only; no code vendored.
