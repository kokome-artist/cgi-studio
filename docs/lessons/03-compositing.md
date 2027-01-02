# Lesson 03 — Compositing

Compositing is assembling one image from several: a **plate** (the photographed background) at the bottom, and above it every element — keyed
actor, CG render, glow, title — added in a defined order with a defined blend rule. Grounding: CGI Studio v35.0 (189 `setFx` keys, 83
methods). Every key named below is verified against `AGENTS.md`; where the page has no control for a technique, that is said plainly.

## 1. Layers and the stacking order

A comp is a **stack**, read bottom to top. In CGI Studio the stack is literal:

- Layer 1 is the media loaded with `CGI.loadMedia` (clip or still). Layers 2, 3, 4 load with `CGI.loadLayer(n, fileOrUrl)` (`loadLayer2` is an
  alias), clear with `CGI.clearLayer(n)`, switch with `l2On` / `l3On` / `l4On`.
- `layerOrder` (0–5) sets their bottom→top order: `0` = 2 › 3 › 4, `1` = 2 › 4 › 3, `2` = 3 › 2 › 4, `3` = 3 › 4 › 2, `4` = 4 › 2 › 3, `5` = 4
  › 3 › 2.
- Each layer has its own transform (`l2Scale` 0.2–2.5, `l2X`/`l2Y` −0.5–0.5), opacity (`l2Opacity`), blend (`l2Blend`), timing (`l2In`,
  `l2Out`, `l2Diss`) and mask (`l2MaskOn` … `l2Invert`).

Two rules. **Content before light:** elements go under glow, grain and vignette — a glow applied under an element cannot wrap around it. **Cut
by shape deliberately:** an element trimmed by another's silhouette goes above it and is masked, or below it and is occluded — choose by
whether the cut edge should move with the foreground. The classic order, bottom to top: plate → CG render → keyed/graded foreground →
atmosphere (haze, dust, particles) → light (bloom, streak, rays, flare) → lens artefacts (halation, CA, vignette) → finishing (grain, sharpen)
→ overlays (letterbox, text, captions).

## 2. Alpha and premultiplication

**Alpha** is per-pixel coverage: 1 opaque, 0 invisible, in between a partial mix — which is what a soft edge, a motion-blurred edge, a
feathered mask and a hair matte all are. **Premultiplied (associated) alpha** means colour has already been multiplied by alpha: a
50%-transparent white pixel is (0.5, 0.5, 0.5, 0.5), not (1, 1, 1, 0.5). "Over" is then just `out.rgb = src.rgb + dst.rgb * (1 − src.a)` and
`out.a = src.a + dst.a * (1 − src.a)`.

**Straight (unassociated) alpha** keeps colour and coverage separate. The two are not interchangeable, and the classic bug is running a colour
operation — blur, grade, resize — on premultiplied data without unpremultiplying first: the transparent region's black leaks inward and you
get a dark halo. Treating straight data as premultiplied gives a bright fringe. Rule: **unpremultiply → process → premultiply → composite.**
CGI Studio does not document which convention its pipeline uses (not stated in `AGENTS.md`).

## 3. Blending modes — and when each is right

Modes are per-pixel functions of source `s` and destination `d`. CGI Studio exposes them on layers 2–4 via `lNBlend`: **0 normal · 1 screen ·
2 add · 3 multiply · 4 overlay · 5 difference** (`l2Blend` defaults to 0, `l3Blend` to 1, `l4Blend` to 2). The character glow has a smaller
set: `charBlend` 0 normal · 1 screen · 2 add.

| Mode | Formula (0–1) | Use it for | Failure mode |
| --- | --- | --- | --- |
| Normal | `s·a + d·(1−a)` | Any real element — actors, CG, cut-outs. The default, usually the answer. | — |
| Add | `d + s` | Hot cores, sparks, muzzle flash, light shafts, embers (`t3dVol` shafts are additive cones) | Clips fast; two adds stack to white |
| Screen | `1 − (1−s)(1−d)` | Haze, glass, smoke, reflections, soft glow that must not clip | Milky if pushed |
| Multiply | `s·d` | Shadows, grime, a lighting pass, a coloured gel | Anything with black in it becomes a hole |
| Overlay | `d<0.5 ? 2sd : 1−2(1−s)(1−d)` | Texture and contrast: dirt, grain plates, skin detail | Crushes shadows or blows highlights on a bright plate |
| Difference | `abs(d − s)` | Alignment checks (a perfect match goes black), stylised looks | Not a beauty mode |

**Soft light** — overlay's gentle dodge/burn sibling — is standard in Nuke, After Effects and Photoshop, but it is **not** one of the six
`lNBlend` values in CGI Studio. Get the feel by lowering `lNOpacity` on an overlay, or using screen / multiply at low opacity. Choosing: if
the element is a *thing*, normal; *light*, add for speculars and screen for volume; *absence of light*, multiply; *detail*, overlay.

## 4. Masks and mattes

A **matte** is a grayscale image saying how much of each pixel to keep; a **mask** is the same thing drawn by hand. Shape, position/size and
edge softness always matter. The post-effects mask (8 keys) is `maskOn` (0/1, "Mask effects"), `maskShape` (0 ellipse, 1 rect),
`maskX`/`maskY` (0–1, default 0.5 — frame fractions; `maskX` keyable), `maskW`/`maskH` (0.05–1.5, default 0.6, so 1.0 = full frame),
`maskFeather` (0.01–1, default 0.25, keyable) and `maskInvert`. Crucially `maskOn` **limits the effect stack to a region — it does not cut a
layer.**

The layer mask is the other half: `l2MaskOn` … `l2Invert` cut **the layer itself** out of the frame. Note the range difference — layer feather
(`l2Feather`, `l3Feather`, `l4Feather`) starts at 0, post-effect `maskFeather` at 0.01. A hard matte is almost always wrong: feather it, then
check the edge at 100% on a bright *and* a dark background. The practical use of the post mask is a **local effect**:
`maskOn: 1, maskShape: 0, maskX: 0.3, maskY: 0.35, maskW: 0.25, maskH: 0.25, maskFeather: 0.5` confines bloom, blur or grade to a soft pool on
one side of frame. Key `maskX` and the pool follows a subject.

## 5. Green-screen keying basics

Keying is matte extraction by colour. The workflow is the same everywhere: light the screen evenly and separated from the subject (spill is
the enemy); pick the key colour from the actual screen pixels, not from a mental green; raise tolerance until the screen is fully transparent;
add softness so hair, motion blur and thin objects become a gradient rather than a step; check the edge on a bright plate and a dark plate
(every key looks fine on mid-grey); kill spill, or green bounce on skin will betray you.

CGI Studio's key is four keys: `chromaOn` (0/1), `chromaColor` (`#rrggbb`, default `#00b140`), `chromaTol` (0–220, default 70), `chromaSmooth`
(1–140, default 40). There is **no spill-suppression key** (not stated in `AGENTS.md`) — pull the fringe back with the colour group: lower
`saturation` (−1–2) and nudge `tint` (−1–1) toward magenta to cancel green.

## 6. Rotoscoping, tracking, stabilisation

**Rotoscoping** is hand-drawing a matte frame by frame over live action — slow, unavoidable when the subject has no chroma difference from its
background; roto key frames, let software interpolate, correct drift. **Tracking / matchmoving** solves camera motion (and lens) from the
plate so CG inherits it: a 2D track gives x/y/scale/rotation for a screen-aligned element, a 3D matchmove a renderable camera.
**Stabilisation** is the inverse — remove unwanted motion so a fixed-position element stays registered, then re-apply it at the end if the
shot should still feel handheld.

CGI Studio exposes **none of these** — no roto, tracker or stabiliser key appears in `AGENTS.md`. What it gives is the handheld *look*:
`t3dShake` (0–1, keyable) is deterministic camera noise in `renderThree`, and `shake` (0–1) is 2D camera shake.
`CGI.cameraMove(name, t0, t1, opts)` writes camera keys for `orbit`, `push-in`, `crane-up`, `reveal`, `face` — procedural camera animation,
not tracking of footage. Transferable lesson: a comp that is not *registered* — every element moving with the plate — fails no matter how good
the key is.

## 7. Colour matching a foreground to a plate

A keyed or rendered element arrives with its own white balance, exposure, contrast and lens. Five things, in order:

1. **Black and white point.** Match the plate's darkest and brightest areas, not the midtones: `lift` (−0.5–0.5) for the floor, `gain`
   (−0.5–1) for the ceiling, `gamma` (0.4–2.5) for the middle.
2. **White balance and exposure.** `temperature` (−1–1) cool/warm, `tint` (−1–1) green/magenta, `exposure` (−1–1) — match the plate's key
   side, not its average.
3. **Contrast and saturation.** `contrast` (−0.8–1.5), `saturation` (−1–2). CG is usually too saturated, a key too clean; a sunlit plate needs
   a punchier element.
4. **A shared grade.** `CGI.loadLut(cubeText)` + `lutOn` (default 1) puts the whole frame — plate and element together — through one `.cube`
   LUT. That is what makes a comp look like one photograph.
5. **Grain and softness.** `grain` (0–1), `blur` (0–16). Sharp CG on a soft plate is the loudest giveaway in compositing. Lower `sharpen`
   (0–1) before adding blur — sharpening an element that should be soft only makes the mismatch crisper.

## 8. Light wrap and edge blending

**Light wrap** is the physical fact that bright background light bleeds around a foreground silhouette onto its edges. Without it a keyed
subject reads as a cut-out, because in a real lens the background illuminates the subject's rim. Standard build: blur the plate wide, mask
that to the subject's edge (inverted matte, eroded inward), composite the rim light over the subject with screen or add at low opacity. **Edge
blending** reaches the same goal by other means — soften the matte, tint the fringe toward the plate's average colour, let a little of the
plate's blur live in the element.

CGI Studio has **no light-wrap control** — not a key in `AGENTS.md`. The approximations: `edge` (0–2, "Outline") draws a stylised outline, not
a physical wrap; `bloom` (0–1.5) and `halation` (0–1) glow the bright regions of the *composited frame*, which incidentally rims the subject
where a bright plate meets it; a feathered layer mask (`l2Feather`) with slightly lowered `l2Opacity` lets the plate show through at the edge;
`blur` (0–16) on the element softens its edge to match the plate.

## 9. Render order and depth

**Painter's order** draws back to front — correct for opaque things you sort yourself, wrong the moment two objects interpenetrate. **The
depth buffer** is per-pixel depth: `depthTest` rejects a fragment that is behind something already drawn; `depthWrite` records the fragment's
depth so later fragments can be rejected against it. Standard for opaque geometry: `depthTest: true, depthWrite: true`. **Transparency breaks
both:** a transparent surface must blend against what is behind it, so it cannot write depth (it would hide things behind it) and must be
drawn *after* all opaque geometry, sorted back to front. With depth-write on for a blended surface, objects behind it vanish; with it off and
the sort wrong, alpha layers composite in the wrong order and edges go muddy.

`AGENTS.md` records exactly this trade-off in the v35.0 human: hair gets `alphaTest` 0.3 plus `alphaToCoverage` plus `depthWrite` (a cut-out
can afford to write depth), while brows and lashes get `alphaTest` 0.3, stay blended, and are set `depthWrite: false` — one asset, two depth
policies, because one is a cut-out and one is a blend. The rule: **opaque → depth-tested, depth-writing, any order; cut-out (alpha test) →
depth-writing; blended → no depth write, drawn last, sorted back to front.** Whole-frame equivalents: `t3dOpacity` (0–1, the 3D scene over the
plate) and `l2Opacity`/`l3Opacity`/`l4Opacity`.

## 10. The 2D post chain in CGI Studio

All verified in `AGENTS.md`. It does not document the internal order the shader applies them in, so treat the list below as **the order you
build in**, not a claim about the implementation — `CGI.describe().fx` is the authoritative schema at runtime.

| Group | Keys | Range | Notes |
| --- | --- | --- | --- |
| Glow | `bloom` / `halation` / `streak` / `rays` / `flare` | 0–1.5 / 0–1 / 0–1 / 0–1 / 0–1 | bloom, halation, streak, rays keyable; `flare` is a lens flare (overlay group) |
| Lens / image | `vignette` / `grain` / `sharpen` / `ca` / `distort` / `blur` / `pixelate` | 0–1 / 0–1 / 0–1 / 0–1 / 0–1 / 0–16 / 0–40 | vignette, sharpen keyable; `ca` = chromatic aberration, `distort` = barrel distortion |
| Damage | `glitch` / `scanlines` / `trail` / `edge` | 0–1 / 0–1 / 0–0.95 / 0–2 | `glitch`, `trail` keyable; `glitch` is also a `beatSync` option (3); `edge` = outline |
| Masking | `maskOn`, `maskShape`, `maskX`, `maskY`, `maskW`, `maskH`, `maskFeather`, `maskInvert` | see §4 | limits the effect stack to a region |
| Overlays | `letterbox` (0/1), `particles` (0–4: none/sparks/dust/rain/snow), `particleDensity` (10–220), `text`, `textSize`, `textY`, `textColor`, `textFont`, `textSpacing`, `textStroke` | — | bars, particles, title text |
| Camera | `shake` | 0–1 | 2D camera shake |

Keyable subset that matters here: `bloom`, `glitch`, `vignette`, `sharpen`, `halation`, `streak`, `rays`, `trail`, `maskX`, `maskFeather`,
`exposure`, `zoom`, `rotate`, `textY`. Discipline: **glow before grain before sharpen, and nothing after the grade.** Grain over a sharpen is
noise the sharpener amplifies; a vignette after grain looks like a vignette over dirt. And every key in the table is a physical claim about a
lens or a film stock — on a clean digital plate, `halation`, `ca` and `distort` are lies unless you are matching a reference that has them.

## 11. Building a VFX comp step by step in the editor

1. **Load the plate.** `await CGI.loadMedia('/assets/plate.mp4')`, wait on `CGI.state().hasVideo` — nothing renders until media is in. Then
   `await CGI.renderAt(1.5)` + `CGI.snapshot()` to look before you touch it; `renderAt` is async, seeks, draws and **leaves the loop frozen**,
   so call `CGI.freeze(false)` after.
2. **Set output and resolution.** `CGI.setOutput(w, h)`, `CGI.setPreviewScale(0.5)` while iterating (720p is the safe default; 1080p is slow
   with heavy stacks); `CGI.setEngine('gl' | 'cpu')` and read the return.
3. **Add the elements.** `await CGI.loadLayer(2, '/assets/actor.png')`, then layer 3. Set `l2On`, `l2Scale`, `l2X`/`l2Y`,
   `l2In`/`l2Out`/`l2Diss`, and `layerOrder` if 2 › 3 › 4 is wrong.
4. **Key, cut, blend, match.** `chromaOn: 1`, `chromaColor` sampled from the screen, `chromaTol` up until the screen goes, `chromaSmooth` for
   the edge; `l2MaskOn: 1` with `l2Shape`/`l2MX`/`l2MY`/`l2MW`/`l2MH`/`l2Feather`/`l2Invert` (the layer mask, not the post mask); `l2Blend`
   per §3 and `l2Opacity`; then the steps of §7 and `CGI.loadLut` with `lutOn: 1`.
5. **Atmosphere, light, finish.** `particles: 2` with `particleDensity: 40` sits between plate and foreground; then `bloom`, `halation`,
   `streak`, `rays`, `flare` in small numbers; then `vignette`, `grain`, `sharpen`. A post mask (`maskOn: 1`) confines any of these to one
   region.
6. **Animate what moves.** `CGI.setKey('maskX', 0, 0.4, 'ease')` and `CGI.setKey('maskX', 3, 0.62, 'ease')`; `CGI.setRamp('zoom', true, 1.6)`
   for a two-key move; `CGI.cameraMove('push-in', 0, 4)` for a camera move. `ease` is `linear`, `ease` or `hold`.
7. **Score and verify.** `CGI.sfxClear()`, `CGI.sfxAdd('whoosh', 1.2, {gain: -9})`, then `sfxRenderWav()` or let `exportVideo()` mux it. Then
   `CGI.getFx()` for stored values, `CGI.state()` for loaded clips and layers, and read pixels back (COOKBOOK recipe 11) — a mean near 0 or
   255 means the render failed.
8. **Export and save.** `await CGI.exportVideo()` for a quick WebM; the frame path (`await CGI.renderAt(t)` + `CGI.snapshot()` in a loop, then
   ffmpeg) when the stack is heavy or output must be frame-exact. `CGI.setRange(1, 0, 6)` limits either path. `CGI.saveProject()` → JSON
   `{v:2, fx, keys, audioCues, captions, range}`; `CGI.loadProject(json)` restores it — do this before you experiment.

Order matters more than any single value: plate, elements, mattes, blend, match, atmosphere, light, finish, overlay. Each stage assumes the
one below it is already correct.

## Teach-back: 5 things to remember

1. **The stack is the comp.** Plate at the bottom, elements above, glow and grain above those, overlays last. `layerOrder` (0–5) is the
   bottom→top order of layers 2, 3 and 4; the plate is always bottom.
2. **Premultiplied alpha: unpremultiply → process → premultiply → composite.** Processing premultiplied data without unpremultiplying gives a
   dark halo; the reverse gives a bright fringe.
3. **Mode follows meaning.** Normal for things, screen for volume and haze, add for hot light, multiply for shadow, overlay for detail,
   difference for checking alignment. Soft light is *not* an `lNBlend` value (0 normal · 1 screen · 2 add · 3 multiply · 4 overlay · 5
   difference).
4. **Two masks, two jobs.** `maskOn` limits the *effect stack* to a region; `l2MaskOn` cuts the *layer* out of the frame. Feather both — a
   hard matte is almost always wrong.
5. **Depth: opaque writes depth, cut-out writes depth, blended does not.** Blends draw last, sorted back to front — the hair-vs-eyelash split
   in the v35.0 human is the same rule in miniature.

## Exercise

Build a 6-second comp and prove each stage. Load a plate with `await CGI.loadMedia('/assets/plate.mp4')` and a foreground element with
`await CGI.loadLayer(2, '/assets/actor.png')`; work at `CGI.setPreviewScale(0.5)` and call `CGI.freeze(false)` after every `renderAt`
inspection.

1. **Stack.** Read `CGI.state().layers`, flip `layerOrder` between 0 and 5 and describe what changed on screen. Which order puts layer 4 on
   top?
2. **Key.** `chromaOn: 1`, sample `chromaColor`, sweep `chromaTol` from 30 to 160 and find the value where the screen disappears but the
   subject's edge survives. Then raise `chromaSmooth` from 10 to 100 and describe what happens to the edge.
3. **Cut.** `l2MaskOn: 1`, `l2Shape: 0` (ellipse), `l2Feather: 0.2`, then compare the same region using the *post* mask (`maskOn: 1`) with
   `bloom: 0.8`. In one sentence: which masks the layer, which the effects?
4. **Blend.** `l2Blend` 0, then 1 (screen), then 2 (add), at `l2Opacity: 0.6` each. Which is right for a keyed actor, which for a lens flare?
   Justify from the formula, not from taste.
5. **Match and finish.** Bring the element to the plate with `lift`, `gain`, `gamma`, `temperature`, `tint`, `exposure`, `contrast`,
   `saturation`, then add a shared LUT (`CGI.loadLut(cubeText)`, `lutOn: 1`) and explain why one shared LUT does more for believability than
   any slider. Then add `grain: 0.12`, `vignette: 0.3`, `sharpen: 0.25`, `letterbox: 1`, `particles: 2`, `particleDensity: 40` and say for
   each whether it belongs under or over the foreground, and why.
6. **Animate and verify.** Key `maskX` 0 → 0.62 over 6 s with `maskOn: 1`, `maskShape: 0`, `maskW: 0.3`, `maskH: 0.3`, `maskFeather: 0.5`,
   `bloom: 0.9`, and confirm the bloom only appears inside the pool. Render at 24 fps with `await CGI.renderAt(t)` + `CGI.snapshot()` and
   verify one frame's mean pixel value is neither ~0 nor ~255.

**Deliver.** Short written answers for tasks 1, 3, 4 and 5 (the reasoning is the point), plus the final `CGI.getFx()` output and one rendered
frame.
