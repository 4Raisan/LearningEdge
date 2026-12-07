# Camera and depth

How the camera moves through a flat page. This file is a **dimension**, not an intent: pick
the intent first (see the other files), then choose a camera here.

Timings at 30fps in frames (`f`).

## The camera rules

- **Camera position serves legibility.** Information-dense shots are shot front-on. Text
  close-ups use a lateral horizontal camera. A stylised tilt is verified per shot.
  **Never apply one camera style globally.**
- **Camera must be steady.** No handheld shake by default in bright-field UI work. Camera
  noise belongs to dark atmospheric films only, at very small values, verified on rendered
  frames.
- **The opening gets one protagonist.** A single subject with a complete action arc
  (spotlight → push-in → hover → settle) beats a group dance.
- **Sharpness in 3D is a rasterisation problem, not a depth-of-field problem.** Rasterise UI
  textures at native size then downscale, or at 2–4× display size and downsample. Zoom with
  layout-level CSS zoom, not `transform: scale`. DoF is atmosphere only.
- **Object close-ups need four things:** a side tilt angle, a perceivable height, an orbit,
  and a contrasting dark material background (e.g. brushed metal) — then pull back to
  transition into the main scene.
- **One camera move per shot.** A camera that pushes, orbits and tilts in one shot reads as
  drift, not as intention.
- **Rest:** the camera must be genuinely still in the hold. A tail drift like `2.6 → 2.58`
  is not a hold; give the motion to the light instead.

---

### depth-layer-moves
**Says:** this flat screenshot has thickness.
**Skeleton:** three parallax layers on a horizontal track at different speeds; the protagonist
rises when the track settles.
**Beats:** 3 layers slide at a speed gradient to build depth → the track settles → the
protagonist floats up. 4–5.5s, continuous.
**Pick this when:** a card group, a list or a whole page needs a horizontal tour with body.

### graze-face-tour
**Says:** we are flying *over* the interface, and its content is landing as we pass.
**Skeleton:** a steep-angle close-up; the camera skims low across the UI surface, treating the
sidebar tree, top bar and lists as terrain.
**Beats:** page text starts **floating above the interface with same-shape soft shadows**, and
as the camera passes, each piece accelerates down onto the surface. 4–5s per segment;
segments can be chained.
**Pick this when:** a feature-area tour with a dark field and neon rim light — the "inside
world" of the product. Medium-high energy, dense.

### steep-tilt-glide
**Says:** the content slides past a fixed lens.
**Skeleton:** the page stands upright at 60° perspective (near right, far left); **the object
moves, the camera does not**.
**Beats:** the page slides along its own 3D horizontal plane past the lens with speed
ghosting; text components hover and settle; dark-to-lit reveal. 4s per shot; wider pages can
run longer.
**Pick this when:** a showy tour of a long or multi-section page. Complements
graze-face-tour — that one moves the camera, this one moves the page. Do not use both in one
film.

### overhead-camera-moves (2 variants)
**Says:** the angle itself tells the story.
**Beats:**
- *tilt-reveal* — a pitch tilt that rights itself and reveals a single page. 4s.
- *overhead-tabletop-drop* — a card array on a tabletop slides horizontally, then the camera
  drops sharply into one card. 4.7s.
**Pick this when:** an establishing shot (A) or a multi-page survey that picks one to dive
into (B).

### space-camera-moves (2 variants)
**Says:** the page is a physical object.
**Beats:**
- *exploded-view* — components blow apart along Z, hover, then reassemble, closing on a
  title. 5.7s.
- *drone-dive-landing* — a single-direction dive from a god's-eye view into the hero close-up,
  69f dive + 36f hold. 3.5s.
**Pick this when:** a highlight segment where the flat page should read as a 3D object.
**Both are big moves: ≤2 combined per film.** Do not pair the dive with crane-rise-reveal —
one descends, one ascends, and the audience reads them as the same trick.

### tension-camera-moves (2 variants)
**Says:** the camera is feeling, not showing.
**Beats:**
- *bullet-time* — freeze and orbit. 5–6s, high energy.
- *pull-back* — pull away to isolate the subject. 5–6s, low, closing.
**Pick this when:** an emotional node — awe, or a closing down. Complements the showy
space-camera moves: these are small moves with heavy feeling. **≤2 combined per film, each
≤1 use.**

---

## Camera selection by intent

| Intent | Camera |
|---|---|
| Dense information, reading | front-on, static or a single slow push |
| Text close-up | lateral horizontal |
| Establishing a page | tilt-reveal |
| Showing a page has depth | depth-layer-moves |
| Touring many areas | graze-face-tour (camera moves) or steep-tilt-glide (page moves) — pick one |
| Showing an object | side tilt + height + orbit + dark material, then pull back |
| Highlighting one module | crash-zoom-punch (see `focus-callout.md`) |
| Emotional beat | bullet-time or pull-back |
| Peak / finale | crane move, one notch bigger than you first planned |

## Budgets

| Item | Cap |
|---|---|
| space-camera-moves (exploded view + dive) | ≤2 combined per film |
| tension-camera-moves (bullet-time + pull-back) | ≤2 combined, each ≤1 |
| graze-face-tour + steep-tilt-glide | never both in one film |
| crane-rise-reveal + drone-dive-landing | never both in one film |
| Camera moves per shot | 1 |

## Source

Derived from `Vincentwei1021/video-shotcraft` —
`references/shots/camera/{depth-layer-moves,graze-face-tour,steep-tilt-glide,overhead-camera-moves,space-camera-moves,tension-camera-moves}.md`,
`references/aesthetic-rules.md` (Q2, Q3, Q5, Q6, Q7, R1) (Apache-2.0). Fetched 2026-12-07.
Prose guidance only; no code vendored.
