# Lesson 07 — 3D geometry and real-time rendering

Lesson 06 covered the 2D/compositor side of CGI Studio. This lesson covers the 3D side: what a mesh is, how a scene is assembled, and how a frame becomes pixels. Specifics come from `docs/WORLD.md`, `docs/REALISM.md` and `AGENTS.md` for CGI Studio (v35.0); anything those docs do not state is marked **not stated**. One idea to hold on to: real-time rendering is a budget — every vertex, draw call, shadow-casting light and transparent pixel is spent per frame, and in software WebGL that budget is brutally small.

## 1. Meshes: vertices, triangles, normals, UVs

| Array | Holds | Why it matters |
| --- | --- | --- |
| positions | `(x, y, z)` per vertex | the silhouette |
| indices | triples of vertex numbers | triangles — the only thing GPUs rasterise |
| normals | a unit vector per vertex | which way the surface faces for lighting |
| uvs | `(u, v)` per vertex, 0..1 | where a texture lands |

- **Winding** (clockwise vs counter-clockwise) sets the front face — get it wrong and back-face culling deletes the surface. Indexed geometry shares vertices between triangles.
- **Normals** are shading normals, not geometric ones. Two triangles sharing a vertex can give it one averaged normal (smooth) or two separate vertices with the face normal each (flat); that choice decides whether a rock looks faceted.
- **UVs** are texture space. Every surface detail in CGI Studio is a procedural **canvas texture** from `ctex(w, h, draw)` (seeded, repeat-wrapped) — paving, flutes, runes, flames, banners, sky, stars.
- Scale is **metres, Y up**. The arena dais top is **y = 0.22**; human, robot, crate spawn and ragdoll ground plane all use that number. Change the dais and four other systems break.

## 2. The scene graph: groups, transforms, parenting

A scene is a tree: each node has a local transform (position, rotation, scale) and a world matrix of `parent.world × local`, so children inherit the parent's transform.

- `T.props` is the group holding the whole arena. Build a prop, then `props.add(mesh)`. Parenting is the cheapest animation there is: a banner parented to a pillar follows the pillar.
- Local order is scale, rotation, translation. Non-uniform scale on a parent plus rotation on a child shears the child. Keep the tree shallow and share geometry/materials across siblings — `WORLD.md` asks for exactly that ("Prefer shared geometry/materials").

## 3. Primitives and when to use them

Primitives are parametric meshes: a few numbers produce a surface. In three.js (what CGI Studio uses):

| Primitive | Args | Use it for | In CGI Studio |
| --- | --- | --- | --- |
| `BoxGeometry(w,h,d)` | 3 numbers | flat-faced hard surface, cheapest to batch | crates, pillar bases, capitals, brazier legs, chain links |
| `CylinderGeometry(rt,rb,h,seg)` | top r, bottom r, height, radial segments | columns, drums, tapers; radius 0 makes a cone | dais step `(2.55, 2.7, 0.10, 56)`, pillars, obelisks `(0.16, 0.46, 3.4, 4)` — 4 segments gives a square taper |
| `SphereGeometry(r, ws, hs)` | radius, width/height segments | balls, domes, the sky when inverted | sky `SphereGeometry(95)` `BackSide`, moon `(3.4)`, coals |
| `LatheGeometry(points, seg)` | a 2D profile swept around Y | anything rotationally symmetric you can draw as a silhouette | the brazier bowls |
| `TorusGeometry(r, tube, radSeg, tubSeg, arc)` | ring r, tube r, segments, arc | rims, rings, handles, arches | bronze rim `(2.0, 0.07, 14, 72)`, rune ring `(2.32, 0.016)`, arch gate `(1.7, 0.26, 12, 40, π)` — `π` is a half torus |
| `TubeGeometry(curve, …)` | a 3D curve + radius | cables, pipes, chains, rails — a lathe swept along a path | not listed in the docs; the v35 chains run between pillar capitals |
| `IcosahedronGeometry(r, detail)` | radius, subdivision detail | rocks and blobs you will displace — evenly spread vertices, no pole pinch | the 14 boulders |

Boxes and cylinders get you most hard-surface scenery; lathe and tube are for anything you would describe with a profile or a path; an icosahedron is the right start for organic rock (a sphere pinches at the poles). **Segments are a cost knob, not a style choice**: `CylinderGeometry(..., 56)` for a 2.2 m dais is smooth, `(..., 4)` for an obelisk is deliberately faceted. `REALISM.md` records: cylinders 12–32, spheres 8–16, boulders detail 2.

## 4. Subdivision, smooth shading, displacement

- **Subdivision** raises mesh density. Real-time renderers rarely run a Catmull-Clark surface; you pick a higher `detail`/segment count at creation and displace if needed. `REALISM.md` rates "subdivision surfaces" **partial**: boulders `IcosahedronGeometry(…, 2)` plus welded displacement, and lathe bowls.
- **Smooth vs flat shading**: one normal per shared vertex smooths the seam, `flatShading: true` gives each triangle its own. The boulders are flat shaded on purpose — rock reads faceted. Round props must not be: "no hard polygon edges on round props" is a delivery gate. Displacement is geometry (silhouette); bump/normal mapping is shading only — rocks need the first, skin and cloth the second.
- **Displacement** pushes each vertex along its normal by a noise value. v35.0 changed the boulders from per-vertex jitter to **welded, position-based 2-octave displacement** on an icosahedron of detail 2. "Welded" matters: two separate vertices at the same position would get different offsets and tear the mesh open; position-based noise gives both the same value, so the surface stays watertight — the most common displacement bug.

## 5. Instancing, level of detail, draw calls

- A **draw call** is one CPU→GPU request: "draw this geometry with this material and these uniforms". Each has fixed CPU overhead, so 500 separate crates cost far more than one crate drawn 500 times. Cut draw calls by sharing geometry and material so the renderer can batch, or with `InstancedMesh`, which draws N copies with per-instance matrices in one call.
- **Instancing is not implemented in CGI Studio.** `REALISM.md` marks it **wave** and says each lamp, car and tree in the city is its own mesh — which is why the city is 259 meshes and why software-GL bites there. A known gap, not a hidden one.
- **Level of detail** (detailed mesh near, cheap mesh far) is **not stated** anywhere in the docs. The documented substitutes are cheaper: per-prop segment counts, fog, a fogged r 58 hill silhouette ring hiding the arena's ground/sky seam, far skyline boxes plus fog hiding the city edge.
- When a frame is slow, in order: fewer shadow casters and smaller shadow maps, smaller render targets, fewer meshes/segments, then post effects.

## 6. Culling

- **Back-face culling** skips triangles facing away from the camera (that is what winding is for); the sky dome opts out by rendering its inside with `BackSide`.
- **Frustum culling** skips objects outside the camera frustum — which is why one giant merged mesh can be slower than many small ones. **Occlusion culling**: **not stated** in the docs.
- **Shadow-map culling is separate**: every shadow-casting light re-renders its casters into a depth map. `WORLD.md` says keep shadow casters to the key light plus one brazier light, and `t3dQuality` does exactly that (first brazier shadow off / 512 / 1024).

## 7. The render pipeline

1. **Vertex stage** — world, view and projection matrices per vertex; normals transformed; varyings interpolated out. Cost scales with vertex count.
2. **Rasterisation** — each triangle becomes covered pixels; the depth test decides visibility.
3. **Fragment stage** — per covered pixel: sample textures, evaluate the lighting model (`MeshStandardMaterial` / `MeshPhysicalMaterial` with clearcoat, normal maps, roughness maps).
4. **Shading / light accumulation** — direct lights (key `DirectionalLight`, brazier `PointLight`s, moon `DirectionalLight`, hemisphere, fill) plus the PMREM environment map for indirect light.
5. **Tone mapping** — scene-linear HDR radiance mapped to display range. CGI Studio uses **ACES filmic tone mapping** (`AGENTS.md`), which rolls highlights off instead of clipping them.
6. **Post** — the 2D stack: `bloom`, `halation`, `streak`, `rays`, `vignette`, `grain`, `sharpen`, `contrast`, `saturation`, `temperature`, `exposure`, plus `lutOn` for a `.cube` LUT — the colour grade, and the same 2D pipeline as Lesson 06.

Two consequences: the 3D scene and the 2D post stack are separate passes, so a 3D-only render still gets graded; and tone mapping and exposure are global — they cannot rescue one blown-out prop.

## 8. Shadow maps

A shadow map is a depth image rendered from the light's point of view; a fragment is shadowed if something is closer to the light. Bigger map = crisper shadow, more memory and fill, plus a resolution-versus-surface problem solved by a **bias**:

- Key/sun light: **2048** in the arena (`t3dShadows`), **1024** for the city sun with ortho ±30, bias −0.0006, normalBias 0.05. Two brazier `PointLight`s: **1024** each. `t3dQuality` re-sizes the key map 512 / 1024 / 2048 and the first brazier off / 512 / 1024.
- `bias` too small gives shadow acne (self-shadowing stripes); too large gives peter-panning (the shadow detaches). `normalBias` offsets along the normal — the usual fix on curved stone.
- v35.0 sets `shadowMap.autoUpdate = false` and flags `shadowMap.needsUpdate = true` once per frame in `renderThree`, so the planar Reflector's inner pass no longer re-renders the shadow maps.
- Shadows can be faked cheaply: a **contact-shadow decal** (`CircleGeometry(0.48)`, radial canvas texture) follows the human. "Every ground object has a shadow or a contact darkening" is a delivery gate.

## 9. Transparency and render order

Opaque geometry is depth-tested and order-independent. **Blended** geometry is not: it is drawn after opaque geometry, sorted back-to-front, and writes no depth by default.

- Additive glow (rune ring, light shafts, embers, dust) is blended, so it must draw late and never occludes. Shaft opacity is `0.42 × t3dVol`; the shafts are open-ended additive cones.
- Where blending is only for cutout shapes, prefer **alpha test**: the human's hair uses `alphaTest` 0.3 with `alphaToCoverage` and keeps `depthWrite` on, so it sorts and anti-aliases; brows and lashes use `alphaTest` 0.3 but stay blended with `depthWrite: false`.
- The wet mirror is a `Reflector` disc 1 mm above the dais top, alpha-blended over the stone and weighted by `t3dRefl`; `t3dReflMode` 1 swaps in an opaque fresnel shader. Two coplanar opaque surfaces z-fight: dais top y 0.22, mirror y 0.221 — 1 mm is the fix.
- `Points` (320 embers, 160 dust motes) are additive sprites animated in `renderThree` — no geometry per particle.

## 10. Renderer settings in CGI Studio (names confirmed against the docs)

| Setting | Where | Value / range | Note |
| --- | --- | --- | --- |
| Tone mapping | renderer | ACES filmic | stated in `AGENTS.md`; the only tone mapper named |
| Exposure | fx key `exposure` (Colour group) | −1 – 1, default 0 | the grading exposure; a 1:1 mapping to `renderer.toneMappingExposure` is **not stated** |
| Shadows on/off | fx key `t3dShadows` | 0 / 1, default 1 | key 2048 + two brazier point lights 1024 |
| Shadow map size | fx key `t3dQuality` | 0 low / 1 medium / 2 high, default 1 | pure preset: key 512/1024/2048, first brazier off/512/1024, shafts off/on/on, moon fill off/on/on |
| Reflection render target | `t3dReflRes` | 256 / 512 / 1024, default 256 | `t3dQuality` overrides it for the mirror |
| Environment reflection | `t3dEnv` | 0 – 3, default 0.9 | scales `envMapIntensity` on every env material; PMREM env map |
| Fog | `t3dFog` | 0 – 0.06, default 0.016 | `FogExp2` density; ×0.25 in the city |
| Output size | `CGI.setOutput(w, h)` | min 64 px | returns `{outW, outH}` |
| Preview resolution | `CGI.setPreviewScale(s)` | 0.25 – 1 | returns the clamped scale |
| Pixel ratio | — | **not stated** | no pixel-ratio fx key or setter appears in the `AGENTS.md` key table or method list; `CGI.state()` reports `width, height, outW, outH, previewScale`, and those plus `setOutput`/`setPreviewScale` are the documented resolution controls |

`t3dQuality` never writes `t3dReflRes`, `t3dShadows`, `t3dVol` or `t3dMoon` — it is a preset applied on top. Set quality first, then fine-tune individual keys.

## 11. Worked example: procedural scene building (arena and city)

`docs/WORLD.md` describes the arena as a self-contained night scene built entirely from three.js primitives and canvas textures — no external assets. Its layout block reads as a construction order:

1. **Ground** — `CircleGeometry(46, 96)` with a paving canvas map + bump, 16× repeat.
2. **Dais** — step cylinder `(2.55, 2.7, 0.10, 56)`, top cylinder `(1.95, 2.2, 0.22, 56)`, bronze torus rim, additive rune torus, Reflector disc, contact-shadow decal.
3. **Concentric rings outwards** — braziers r 4.2, pillars r 7.2, obelisks r 9.8 (diagonals), boulders r 11.5–15.4, arch gate at (0, 0, −10.5). Different counts on different radii is how eight repeated props become a composed, readable space.
4. **Backdrop** — sky `SphereGeometry(95)` `BackSide` from a 1024×512 canvas (night gradient, 900 stars, moon glow), moon sphere + cool directional light, `FogExp2`, ember and dust `Points`, additive shaft cones.
5. **Colliders + seeded RNG** — each solid prop pushes `{shape:'cyl', r, h, x, y, z}` or `{shape:'box', hx, hy, hz, x, y, z}` into `worldColliders`, later turned into mass-0 cannon-es bodies; the visual mesh and collider are deliberately different shapes, and a seeded RNG keeps the world deterministic — the same `t` renders identically twice.

To add a prop, `WORLD.md` gives five steps: build it in `initThree()` inside the `// ---- arena world (v34.0)` block and `props.add(mesh)`; set `castShadow`/`receiveShadow`; push a collider spec if it should block physics; use `ctex(w, h, draw)` for any texture; keep the triangle budget modest.

**City world.** The brief refers to "the arena + city worlds in docs/WORLD.md". The `WORLD.md` supplied to me is the v34.0 arena document and has no city section; the city (v36) appears only in `docs/REALISM.md` — `t3dWorld: 1` (arena 0, city 1), `t3dSun`, fog density ×0.25 in the city, a 1024 sun shadow map (ortho ±30, bias −0.0006, normalBias 0.05), 259 city meshes, city normal maps and contact shadows, a flat street with far skyline boxes. `t3dWorld` and `t3dSun` are **not** in the `AGENTS.md` 3D key table I was given (that snapshot is v35.0, 189 keys, 34 three.js keys) — treat those two names as REALISM-only and read `CGI.describe().fx` before relying on them.

## 12. The performance budget in software WebGL

Headless **software WebGL** (no GPU) runs about **4–5 s per 1280×720 frame with shadows on, and ~1 s for a 2D-only frame** (`docs/WORLD.md`). The brief's "~2–5 s/frame at 960×540" is consistent with that, but the 960×540 figure itself is not in the docs — use the documented number, expecting cost to scale with pixel count.

- Per frame you get seconds, not milliseconds. A 30 s clip at 24 fps is 720 frames; at 4 s each that is ~48 minutes of wall clock. Plan renders; do not iterate by exporting video.
- **Shadows dominate.** `t3dShadows: 0` or `t3dQuality: 0` removes two shadow passes — the first thing to try. **Render targets are second**: `t3dReflRes` 256 is the software-GL-safe default, and only quality high raises the mirror target to 512.
- **Fill rate, not vertex count, usually limits software rasterisation**: full-screen post at 1080p is expensive ("720p is the safe default, 1080p is slow with heavy stacks").
- **Cheaper output paths exist**: `CGI.setPreviewScale(0.5)`, `CGI.setOutput(w, h)`, `exportVideo({scale: 0.5})` — `AGENTS.md` notes half size is "much more likely to finish".
- **Check a frame, not a movie**: `await CGI.renderAt(t)` then `CGI.snapshot()`. `renderAt` is async and leaves the renderer frozen; always `await` it and call `CGI.freeze(false)` before resuming. Determinism is part of the budget too — seeded RNG, clip pose a pure function of `t`, no frame-rate-dependent animation.

## Teach-back: 5 things to remember

1. **A mesh is positions + indices + normals + UVs.** Winding sets the front face; shared vs split vertices sets smooth vs flat shading; `flatShading: true` on the boulders is a deliberate choice.
2. **The scene is a tree.** `props.add(mesh)`, world matrix = parent × local, scale-rotate-translate. Share geometry and materials across siblings — that is also how you cut draw calls.
3. **Pick the primitive for the shape, then the segment count for the cost.** Box and cylinder for hard surfaces, lathe for a profile, tube for a path, icosahedron for anything you displace — and displace by *position*, welded, or the mesh tears.
4. **A frame is vertex → raster → fragment → shading → ACES tone mapping → 2D post**, and each shadow-casting light adds a depth pass. Blended surfaces draw after opaque ones; alpha test is the cheap way out.
5. **In software WebGL you get seconds per frame, not milliseconds.** Shadows and render-target size dominate; `t3dQuality` 0/1/2 is the master knob, `t3dShadows` and `t3dReflRes` the fine controls, `setPreviewScale`/`setOutput` the resolution levers. Measure with `renderAt` + `snapshot`.

## Exercise

Work only from the docs — do not guess at names.

1. From the `WORLD.md` elements table, name the primitive and the segment-count parameter for each element group. Which two would look wrong with 4 segments, and which quality gate says so?
2. Write the `CGI.setFx` object for a "fast, safe preview" of the night arena — 3D on, arena world, shadows off, quality low, reflection target 256, light fog — plus a 0.5 preview scale via `CGI.setPreviewScale`. Justify each key against the cost list in §12.
3. Add one prop: a stone bench at r 5.5, height 0.45. Write the five steps from §11 as code-level notes — primitive, `castShadow`/`receiveShadow`, the `worldColliders` spec, whether it needs a `ctex` texture, and its triangle-budget cost.
4. In three sentences: why do the v35.0 boulders use position-based welded displacement on an icosahedron of detail 2 rather than per-vertex jitter on a sphere, and what artifact does each rejected alternative produce?
5. `t3dQuality` is a "pure preset" that never writes `t3dReflRes`, `t3dShadows`, `t3dVol` or `t3dMoon`. Write the order of operations for a frame with quality high, shadows on, reflection resolution 256 — and say what goes wrong if you set the keys first.
