# Theme token architecture

A theme is a **flat map of role-named tokens**, never a list of hues. Two files carry it:
a machine map (`tokens.json`) and a CSS custom-property sheet (`tokens.css`). Everything a
scene draws — fill, stroke, type size, radius, duration, easing — resolves through those
role names, so a re-skin is a token swap, not a scene rewrite.

## The three-map shape

```
tokens.json
├─ $schemaVersion   "motion.ui-tokens@1"
├─ source           { project, revision, files[], extracted }   ← provenance, not styling
├─ shared           scale tokens shared by every theme (type, space, radius, duration, easing, fonts)
├─ themes
│   ├─ light        role → value   (must have the SAME key set as dark)
│   └─ dark         role → value
└─ studio           the authoring-tool chrome (a third theme, not a variant of the two above)
```

Rules the schema enforces:

- `themes.light` and `themes.dark` must have **identical key sets**. A role that exists in
  one and not the other is a validation error, not a fallback.
- **No circular references.** A token may reference another token; the graph must be acyclic.
- `shared` holds only theme-independent *scales*. Anything that changes with the theme
  belongs in `themes.*`.

## Token naming: role, never hue

Name tokens by **purpose**, never by colour. `--accent`, not `--blue-500`. A token called
`--blue-500` cannot survive a rebrand; `--accent` can.

### Colour roles — three groups

**Neutrals** (the page and its structure)

| Token | Role |
|---|---|
| `bg` | page background |
| `panel` | panel background |
| `raised` | overlay / popover background |
| `inset` | inset fill (wells, code blocks, inputs) |
| `hover` | hover fill |
| `border` | default border |
| `border-strong` | emphasis border |
| `strong` | emphasis text |
| `text` | body text |
| `muted` | secondary text |
| `dim` | auxiliary text |
| `placeholder` | placeholder text |

**Brand & interaction**

| Token | Role |
|---|---|
| `brand` | brand colour (logo, brand surfaces) |
| `accent` | the single accent |
| `accent-hover` | accent hover state |
| `accent-soft` | tinted accent background (chips, selected rows) |
| `brand-soft` | tinted brand background |
| `highlight` | highlighter / marker fill |
| `action` | primary action fill |
| `action-hover` | primary action hover |
| `on-action` | text on `action` |
| `selected` | selection state |

**Functional**

| Token | Role |
|---|---|
| `success` | positive status |
| `status-on` | text on a status fill |
| `danger` / `danger-soft` | destructive status + its tint |
| `warning` / `warning-soft` | warning status + its tint |

### Non-colour role families

| Family | Token names |
|---|---|
| Fonts | `font-sans`, `font-display`, `font-mono` (+ project extras, e.g. `font-campaign-display`) |
| Weights | `weight-regular` … `weight-bold` |
| Leading | `leading-tight`, `leading-body`, `leading-prose` |
| Type scale | `text-xs` … `text-display-lg` |
| Space | `space-*` (2 → 70px ladder) |
| Radius | `radius-xs`, `-sm`, `-md`, `-lg`, `-xl`, `-full` / `-pill` |
| Control metrics | `control`, `control-sm`, `icon`, `icon-button`, `topbar`, `panel-header` |
| Duration | `duration-fast`, `-normal`, `-slow`, `-loading`, `-control` |
| Easing | `ease-out`, `ease-standard` (+ `ease-out-quint`, `ease-out-expo`, `ease-in-out-circ`) |
| Elevation | `shadow-xs` … `shadow-lg` |
| Effects | `overlay`, `glass`, `scrim` |

### Token `kind` taxonomy

Every token is classified by key prefix, which is how tooling knows how to edit it:

```
color       → any colour role
reference   → a token that points at another token
font        → ^font-
weight      → ^weight-
number      → ^leading-
duration    → ^duration-
easing      → ^ease-
shadow      → ^shadow-
effect      → ^(overlay|glass|scrim)
length      → ^(radius|space|text|control|icon|topbar|panel-header)
```

Keep this taxonomy when adding tokens: a new token whose prefix matches no rule is
invisible to the theme editor.

## Reference values (one coherent light theme)

**Type scale (px):** `text-xs` 11 · `text-sm` 12 · `text-md` 13 · `text-body` 14 ·
`text-heading` 16 · `text-title` 20 · `text-section` 24 · `text-display` 32 ·
`text-display-sm` 32 · `text-display-lg` 48

**Weights:** `weight-regular` 400 · `weight-medium` 500 · `weight-semibold` 600 ·
`weight-bold` 700

**Leading:** `leading-tight` 1.25 · `leading-body` 1.5 · `leading-prose` 1.7

**Space ladder (px):** 2, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 44, 48, 56, 64, 70

**Radius (px):** `radius-xs` 2 · `sm` 4 · `md` 6 · `lg` 10 · `xl` 12 · `full`/`pill` 999

**Control metrics (px):** `control-sm` 28 · `control` 32 · `icon` 16 · `icon-button` 32 ·
`topbar` 56 · `panel-header` 44

**Duration (ms):** `duration-control` 100 · `duration-fast` 150 · `duration-normal` 200 ·
`duration-slow` 300 · `duration-loading` 1043

**Easing:** `ease-out` `cubic-bezier(0, 0, 0, 1)` · `ease-standard` `cubic-bezier(0.33, 0, 0.67, 1)`

**Studio motion extras:** `ease-out-quint` `cubic-bezier(0.22, 1, 0.36, 1)` ·
`ease-out-expo` `cubic-bezier(0.23, 1, 0.32, 1)` ·
`ease-in-out-circ` `cubic-bezier(0.77, 0, 0.175, 1)` ·
`duration-focus` 100 · `duration-press` 120 · `duration-hover` 150 · `duration-expand` 160 ·
`duration-open` 160 · `duration-close` 90 · `duration-tooltip` 100 ·
`popup-enter-opacity` 0.8 · `popup-enter-scale` 0.97

**Shadows (light):**
- `shadow-xs` `0 1px 0 rgb(28 27 26 / 4%)`
- `shadow-sm` `0 1px 2px rgb(28 27 26 / 5%), 0 1px 3px rgb(28 27 26 / 4%)`
- `shadow-md` `0 6px 24px rgb(28 27 26 / 7%), 0 2px 6px rgb(28 27 26 / 4%)`
- `shadow-lg` `0 24px 60px rgb(28 27 26 / 16%), 0 8px 16px rgb(28 27 26 / 7%)`

**Effects:** `overlay` `rgb(32 32 32 / 28%)` · `glass` `rgba(250,250,250,0.66)` ·
`scrim` `rgba(255,255,255,0.6)` · `glass-backdrop` `blur(28px) saturate(1.8)` ·
`scrim-backdrop` `blur(50px)`

**Light role values:** `bg` #ffffff · `panel` #fafafa · `raised` #ffffff · `inset`/`hover` #ededed ·
`border` #dbdbdb · `border-strong` #bdbdbd · `text` #494949 · `strong` #202020 ·
`muted` #5c5c5c · `dim` #696969 · `accent` #007106 · `accent-hover` #004a04 ·
`accent-soft` #eaffeb · `action` #121212 · `on-action` #ffffff · `success` #007a3d ·
`danger` #c52b32 · `warning` #925500 · `selected` #7652b5

**Neutral ramp:** `neutral-n0` … `neutral-n11` — a fixed 12-step ramp both themes sample from,
so light and dark stay related instead of being two unrelated palettes.

## Resolution precedence

When several layers can supply a value, resolve in this order (later wins):

```
schema defaults → preset defaults → project palette → explicit per-clip edits
```

Consequences worth designing around:

- Switching preset **clears palette overrides** — a preset is a whole look, not a patch.
- "Restore preset" clears overrides for the *current* preset only.
- Explicit per-clip edits always win and are never inferred away or discarded by a migration.
- A project with no theme marker is normalised **once**; after that, no edit is ever guessed.

## Minimal theme for a canvas scene engine

A scene engine does not need the full UI set. This is the subset that removes most
"machine default" looks:

```
color   bg, surface, field, text, muted, accent, border        (7 roles, see brand-kit-structure.md)
type    font-display, font-body, font-mono
        text-caption, text-body, text-title, text-display      (4 sizes, ratio ≥1.25 between steps)
        leading-tight, leading-body
        tracking-display, tracking-caps
space   space-1 … space-6 (a 4/8/12/16/24/32 ladder)
stroke  stroke-hair (1px), stroke-line (2px), stroke-heavy (4px)
radius  radius-sm, radius-md, radius-lg, radius-pill
motion  duration-fast, duration-base, duration-slow
        ease-out, ease-standard, ease-out-expo, ease-back
elev    shadow-flat (none), shadow-raised, shadow-float
```

Two rules make it work:

1. **Every draw call names a role, never a hex.** A hex literal outside the theme file is a bug.
2. **Elevation is a token, not a per-scene choice.** `shadow-raised` is one value for the whole
   film; a scene that wants a bigger shadow is arguing with the theme.

## Source

Derived from `nexu-io/openmotion` — `packages/design-system/` (`tokens.json`,
`token-model.js`, `README.md`) and `library/design/systems/agentic/tokens.css`.
License: Apache-2.0. Fetched 2026-12-07. Prose guidance only; no code vendored.
