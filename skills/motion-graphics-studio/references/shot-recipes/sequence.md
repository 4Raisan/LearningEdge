# Sequence / process

Shots that answer **"this happens, then this."** Order, flow, timelines, cause and effect.

Timings at 30fps in frames (`f`).

---

### list-reveal
**Says:** the interface grows its own menu.
**Skeleton:** a vertical list of 6 items with icons and shortcut badges; the container drifts.
**Beats:** items enter at 10f stagger, each over a 24f window (window ≈ 2.4× stagger so 2–3
neighbours move at once): scale `0.82 → 1` + translateY `44 → 0` + focus blur `8px → 0`,
opacity `min(1, lin·2.2)`, on a soft back curve `bezier(0.3, 1.18, 0.5, 1)` (~1.5% overshoot).
Icons follow 2f later, badges 4f later. **The container drifts a constant 96px across the
whole shot (≈0.8px/f)** — two completely decoupled motion layers. The final frame does not
return to origin.
**Pick this when:** nav, sidebar or settings-panel entrances; a low-energy bed under narration.
The decoupled drift is what stops it looking like a slide transition.

### list-stack-press
**Says:** new things keep arriving.
**Skeleton:** cards fly up from the bottom of frame and stack.
**Beats:** each card lands and presses the whole stack (a small bounce), and a counter ticks
+1 on the same frame.
**Pick this when:** feeds, inboxes, radars — "every day there is something new". Short
(3s).

### row-embed
**Says:** structured data grows into the page.
**Skeleton:** content rows descend from above and flatten into a table.
**Beats:** each row drops, `rotateX` flattens to 0, and at the moment it embeds a 2px accent
seam lights along its bottom edge.
**Pick this when:** detail pages and lists where rows arrive in bulk. Element-level; pair it
with a slow whole-shot push for continuity.

### timeline-travel
**Says:** we have been shipping all along.
**Skeleton:** a horizontal scale axis; cards stand up at each tick; the camera travels along it.
**Beats:** world translates with input breakpoints `[0, 0.15, 0.88, 1]` → output
`[0, 0.055, 0.9, 1]` (a slow start, a long cruise, a hard stop). Each card springs up
(damping ~11, visible overshoot) 6f **before** the camera reaches its tick, growing from its
bottom edge. Hard stop, then `1 → 1.28` scale over 10f (out-cubic). **≥30f rest budgeted
before laying out the travel.**
**Pick this when:** changelogs, milestones, history. Distinct from scroll-brake: that one is a
vertical list braking; this one is horizontal time travel.

### scroll-brake-moves (2 variants)
**Says:** "it keeps shipping — and today is the big one."
**Skeleton:** a long vertical list, one row is the target.
**Beats:**
- *changelog-scroll-brake* — translateY ≈2400px on `cubic-bezier(.45, 0, .06, 1)` (~5f to
  full speed, then a long exponential tail, 50f total). Vertical directional blur from the
  frame difference `|p(f) − p(f−1)| × 0.32`, capped 30px. The stop row lifts (scale 1.03,
  shadow, 2px accent stroke); the others fade to **0.38**, not 0.
- *brake-reticle-lock* — sin-in acceleration → cubic-out hard deceleration overshooting
  +30px → rebound. Blur = `v × 0.15` capped 32px. Four L-corner reticles fly in from
  ±620 / ±320 on `Easing.back(2.4)`; **their launch frame must equal the list's first stop
  frame exactly.**
**Pick this when:** a changelog or release history where one entry matters most. Vary row
heights (72 / 94 / 116px) so the list does not read as a spreadsheet.

### document-typewriter-reveal
**Says:** the document writes itself.
**Skeleton:** a full page of real typeset content in a floating window, with a sidebar and a
history list; the camera pulls back from an oblique title close-up to the whole window.
**Beats:** 20 content blocks written in pairs, cue `8 + g·4.4`, each wiping over 9f (last
pair done ~f57); a single 3px accent caret rides the reveal front and fades 2f after writing;
@-mention highlights land 4f after their wipe, 8f growth, accent at 0.4 with multiply blend;
two columns enter at cues 54/62 with a 10f top→bottom patch wipe and a 2px accent line fading
over 24f; 6 history items drop from −48px on `bezier(0.2, 1.15, 0.3, 1)`, cue `66 + i·5`, 9f
each. Camera: Hermite spline from zoom 1.42 / rotY −18° / rotX 8° → 1.24 at f26 → 0.86 at
f64 → 0.74 at f104.
**Pick this when:** document, report or notes features — the highest information density in
the catalogue. Keep the pace steady so the audience can read.

### product-card-progressive-assemble
**Says:** the system extracts field after field.
**Skeleton:** one detail card filling the frame, with a very slow push-in throughout.
**Beats:** a "fill cursor" jumps ahead to each field: image pops → title pops → category pill
pops → original price appears then gets struck through and demoted → the accent new price
springs out → body lines reveal with a highlight block sweeping left→right → colour swatches
light → the button fills. No single big moment; the slow push keeps it moving.
**Pick this when:** structured extraction, auto-fill, "data grows itself" claims.

### type-and-filter
**Says:** type, and the interface converges on the answer.
**Skeleton:** a real UI with a search field over a grid, then a detail page.
**Beats:** typing at ~3f/char (interaction typing, not decorative) → the grid converges to
one card → a click drills into the detail page.
**Pick this when:** an "operation narrative" — search, filter, drill-down. A calmer beat after
a high-energy dealing shot. Note the typing speed: decorative kickers type at 0.7f/char;
interaction typing needs ~3f/char or it reads as fake.

### canvas-materialize-moves (2 variants)
**Says:** generated results land on the canvas.
**Skeleton:**
- *panel-to-canvas* — a table row flies out of a panel along an arc, morphing into a canvas
  card as it crosses containers.
- *diagram-cascade* — a prompt types, then nodes pop layer by layer while edges grow
  **before** their nodes.
**Pick this when:** AI or collaboration tools. The first says "existing content changed
form"; the second says "a structure grew from one sentence".

### doc-park-left-pill-deal
**Says:** here are the findings, one at a time, at narration speed.
**Skeleton:** the document slides left until only ~35% of its width is visible (scale 0.92)
and keeps auto-scrolling slowly; three outlined pills are dealt on the right.
**Beats:** document parks (never fades) → pills pop in on `outBack`, one per narration beat →
under each pill its caption deepens word by word → the whole sentence fades before the next
pill → hold.
**Pick this when:** narration-driven "analysis conclusions, one by one". The slowest recipe
in the catalogue — no peak at all; the auto-scroll keeps it alive.

### hashtag-to-pill-materialize
**Says:** typed text becomes a UI object, then lands in the finished page.
**Skeleton:** centred `#word` typing, then a wide pill, then a position in the final page.
**Beats:** type ~40f with a solid red cursor → **1-frame hard cut** to a wide pill tag →
~18f hold → 14f shrink-and-move to its tag position → **1-frame hard cut** to the finished
page → ~1.2s rest.
**Pick this when:** tags, categories, keywords — an "input → UI entity → placed in the
product" three-act narrative. The rhythm skeleton is **two hard cuts and one slide**; it gets
its energy from the cuts, not from bounce.

### bezier-source-converge-merge
**Says:** many sources, one entry point.
**Skeleton:** four source nodes on the left, one convergence point on the right, thin Bézier
curves between them.
**Beats:** curves draw on left→right, staggered → each node slides along its own curve toward
the merge point, accelerating in three stages and shrinking to nothing → an accent data
packet rides the paths throughout → after the merge, the curves erase from the left, leaving
only the brand mark → hold.
**Pick this when:** integration, aggregation, single-entry-point claims. A long slow shot; the
packet keeps it alive.

### integration-hub-map
**Says:** a new page opens and the whole ecosystem plugs in at once.
**Skeleton:** an old page flips 180° to a new hub page; five app icons appear; five coloured
light pipes connect them.
**Beats:** ~0.5s anticipation → ~1.2s fast flip (a bright flash at the thin edge) → five icons
pop **on the same frame** → five light pipes connect **on the same frame** → pulses flow
through the pipes for ≥1.5s.
**Pick this when:** ecosystem or integration segments, or a "version refresh" narrative. Two
beats of simultaneity are the point — a staggered connect reads as an animation, a
same-frame connect reads as a system.

### line-carry-transition
**Says:** these two scenes are the same idea, drawn twice.
**Skeleton:** a 3840px-wide world; scene A on the left, scene B on the right; one continuous
polyline runs from A's progress bar into B's card frame.
**Beats:** progress bar fills (36f) → runs off (10f) → the camera pans 1920px (56f) while the
line keeps growing at camera speed → the line turns a corner and closes B's frame (24f) →
content inside the frame grows (30f) → ≥24f rest.
**Pick this when:** the two scenes share a graphic kinship — progress bar → card frame,
underline → chart axis. **≤1 per film**; it is a signature move. The pen head must never
leave the frame or lag behind the camera, and velocity must be continuous at every hand-off.

### terminal-3d
**Says:** three commands, three stops.
**Skeleton:** three terminal windows scattered in 3D space; the camera flies between them.
**Beats:** at each window, a command types and results slide out line by line; flights
between windows are ~30f with a sinusoidal pull-back mid-flight; ends on a single bright
"READY" state.
**Pick this when:** developer products and CLI workflows. Calm technical storytelling; the
flights give motion, the typing gives rhythm.

### basic-3d-scene
**Says:** a concept, a roadmap or a three-step method, laid out in space.
**Skeleton:** cards scattered in 3D at different positions, rotations and scales; the camera
takes the inverse of each step's pose in turn.
**Beats:** four stations, three flights of 28/32/32f, each station held ≥30f; the last station
pulls back to an overview.
**Pick this when:** you want to replace flat slides with "every step gets its own viewpoint".
~7.5s. It is a spatial alternative to a bullet list, not a decoration for one.

### cursor-flyover
**Says:** one page, four features, one continuous take.
**Skeleton:** whole-page overhead first, then four zoom-in stations; an SVG cursor leads.
**Beats:** 22f overhead → four stations of 44f each (20f flight + 24f dwell) → the cursor
arrives first, clicks, leaves a ripple and triggers a UI response → 24f pull back → 18f hold.
**Pick this when:** a single-page product tour where the cursor is the guide's finger. ~8s.

---

## Budgets for this family

| Recipe | Cap |
|---|---|
| line-carry-transition | ≤1 per film (signature move) |
| Time-manipulating shots (speed ramp, frame-rate shift, hit-stop) | 1 per shot, mutually exclusive |
| Dark glow-line shots | never back-to-back; ≥2 bright shots between |
| Whole-frame impacts | ≤3 per film, ≥16 beats apart |
| Interaction typing | ~3f/char; decorative kickers 0.7f/char |

## Source

Derived from `Vincentwei1021/video-shotcraft` —
`references/shots/ui-entrance/{list-reveal,list-stack-press,row-embed,product-card-progressive-assemble}.md`,
`references/shots/data/{timeline-travel,scroll-brake-moves}.md`,
`references/shots/typography/document-typewriter-reveal.md`,
`references/shots/interaction/{type-and-filter,canvas-materialize-moves,hashtag-to-pill-materialize}.md`,
`references/shots/ui-entrance/{doc-park-left-pill-deal,bezier-source-converge-merge,integration-hub-map}.md`,
`references/shots/transition/line-carry-transition.md`,
`references/shots/camera/{terminal-3d,basic-3d-scene,cursor-flyover}.md`,
`references/aesthetic-rules.md` (R1, R3, Q2, Q9) (Apache-2.0). Fetched 2026-12-07.
Prose guidance only; no code vendored.
