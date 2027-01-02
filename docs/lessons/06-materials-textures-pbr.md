# Lesson 06 — Materials, textures and PBR

A mesh is a shape. A **material** answers "what is this shape made of" — how it reflects, how rough it is, what colour it is, what fine detail sits on it. A render that
looks fake is wrong in one of three places: lighting, shadow, or material. This lesson is the third, grounded in CGI Studio (`index.html`, `hero_textures.js`,
`docs/REALISM.md`).

## 1. What a material is

A material is a bundle of parameters a shader reads per pixel.

| Channel | Controls — and in CGI Studio |
| --- | --- |
| **Albedo / base colour** | Diffuse colour, no lighting baked in — dais stone `#39445f` |
| **Roughness** | Width of the specular highlight; 0 = mirror, 1 = chalk — road `0.93`, gold `0.26` |
| **Metalness** | Does it tint reflections like a metal? — stone `0.08`, bronze `0.9` |
| **Normal map** | Per-pixel shading normal, faking micro-relief — human skin, cloth |
| **Displacement** | Actually moves vertices along their normals — arena boulders |
| **Ambient occlusion (AO)** | Crevice darkening — not used: no `aoMap` in `index.html` |
| **Emissive** | Light the surface emits, ignoring scene lights — coals `emissiveIntensity 2.6` |
| **Clearcoat** | Thin second glossy layer (car paint, wet, eyes) — bronze `0.35`, cornea `1.0` |
| **Transparency / alpha** | How much shows through, how edges cut — hair `alphaTest 0.3` |

**Albedo carries no lighting** — no baked highlights or shadows, because a map with light in it fights every light you add later. And **roughness decides whether a
surface reads as a material at all**: uniformly smooth, uniformly coloured is what the eye calls "CGI plastic".

## 2. The metallic-roughness PBR workflow

PBR is not a look but a constraint: parameters are set to numbers corresponding to real measured surfaces, and the shader conserves energy. The **metallic-roughness**
workflow — what three.js implements in `MeshStandardMaterial` and `MeshPhysicalMaterial` — uses three numbers:

- **base colour** — for a metal its reflectance colour (gold yellowish, iron greyish); for a dielectric, plain diffuse albedo;
- **metalness** — 0 or 1 in production; intermediate values are almost always a mistake, since nothing real is 40% metal;
- **roughness** — the only finish control you need: dusty, worn and matte are high; polished, wet and varnished are low.

Physically-based values matter because they **survive lighting changes** — if roughness means "microfacet distribution width", moving the key light or swapping the
environment map gives a plausible result for free, while hand-tuned specular hacks break the moment the light moves. They **make maps meaningful** (a roughness map reads
as grime only if the base value is in the right range) and are **shared between assets**: a GLB from MakeHuman, Blender or Substance uses the same convention, so
`models/human.glb` drops in and lights correctly.

## 3. Texture types and channels

A texture is an image or canvas sampled through the mesh's UVs. Each channel is 0..1 and each slot interprets it differently:

- **Albedo** — RGB, sRGB, colour only. **Roughness** — one channel (three.js reads green), linear, greyscale. **Metalness** — one channel, in practice a constant.
- **Normal** — RGB encodes an XYZ direction remapped from −1..1 into 0..1. **Never sRGB.** Blue ≈ 1 (pointing out of the surface) is why a normal map looks lavender.
- **Bump** — a greyscale height field with no direction; simpler than a normal map. **AO** — greyscale cavity darkening; three.js needs a second UV set.
- **Emissive** — RGB, sRGB, added on top of the lit result. **Alpha** — fourth channel or separate mask, used as cutout (`alphaTest`) or blend. **Displacement** — a
  height field that moves geometry, not shading.

## 4. UV mapping, tiling and texel density

UVs are the 2D 0..1 coordinates gluing a texture to a surface. Two things go wrong constantly.

**Stretching.** When two triangles cover very different amounts of UV for the same 3D area, the texture is squashed on one of them. Cylinders, spheres and hand-built
geometry need UVs that follow the shape — the tapered cape in `index.html` is a `PlaneGeometry(0.60, 1.02, 6, 9)` pushed per-vertex.

**Tiling.** A repeating texture with a recognisable feature shows a grid; `docs/REALISM.md` makes this a quality gate — *"no visible tiling grid on the road or facades"*.
Three fixes, all in the repo: **match repeat to real size** (paving `repeat.set(16, 16)` over a 46 m circle, road `repeat [1, 11]` on a `PlaneGeometry(14, 150)`);
**derive repeat from object dimensions** (facades do `m.map.repeat.set(Math.round(w / 3.4), Math.round(h / 3.2))`, so a 10 m and a 30 m block get the same windows per
metre); **author the texture to tile** (`makeNoiseTexture` wraps its noise grid with modulo indexing, and the canvas gets `RepeatWrapping`).

**Texel density** is texels per metre. `docs/REALISM.md` gives the anchors — paving slabs ~1.4 m, bricks ~0.25 m, windows ~0.7 m. Get it wrong and the object reads as a
miniature or a toy: 2 m bricks look like a giant's house.

## 5. Procedural (canvas / noise) vs image textures

**Image textures** come from photographs, scans or a bake from a high-poly sculpt: real-world irregularity that is hard to fake, at the cost of file size, load time,
licence, resolution and baked-in lighting.

**Procedural textures** are generated in code. CGI Studio uses two families:

- **Canvas drawing** — a `<canvas>` painted with 2D primitives and wrapped as `THREE.CanvasTexture`. Every world colour map is made this way through `ctex(w, h, draw,
  rep)`: asphalt, crosswalk, sidewalk, fluted column, paving, facades, banners, sky dome, rune ring, contact-shadow decal. `hero_textures.js` goes further —
  `heroTextures(THREE)` returns eight seeded factories (`supermanChest`, `supermanSuit`, `supermanCape`, `hulkSkin`, `hulkPants`, `heatVisionBeam`, `shockwaveRing`,
  `impactFlash`) plus an `all(seed)` bundle, behind a plain `<script src="hero_textures.js">`, called as `heroTextures(TH)`.
- **Noise** — `makeNoiseTexture(THREE, {size, seed, repeat})` builds a tileable 2-octave value-noise field into an `ImageData` buffer; used for the dais stone (`seed 2,
  repeat 3`), bronze (`seed 7, repeat 2`) and the hero suit (`seed 11, repeat 4`).

For an agent the point is **determinism and no assets**: every generator is seeded (`mulberry32` in `hero_textures.js`, a linear-congruential stream in `index.html`, seed
`20270102` for the world), so the same code gives the same pixels every run — which is what makes a before/after render a valid proof.

## 6. Normal maps and bump maps — faking relief

Both pretend a surface has detail it does not have. Neither changes the silhouette.

- A **bump map** is a greyscale height field: the shader estimates slope from neighbouring heights and tilts the shading normal. Cheap, easy, one strength number —
  `bumpScale`: stone `0.07`, dark stone `0.05`, fluted columns `0.09`, bronze `0.03`, paving `0.05`.
- A **normal map** stores the normal direction directly as RGB. Harder to author (bake from a high-poly model or a height field) but cleaner and free of derivative noise.
  `models/human.glb` ships a skin normal map and the loader scales it down: `if (m.normalMap) m.normalScale.set(0.45, 0.45)` — a full-strength skin normal under a hard
  key reads as sandpaper.

When the silhouette itself must change you need **displacement**, which moves real vertices. The arena boulders are the honest example: `IcosahedronGeometry` at detail 2
with a 2-octave hash displacement as a pure function of vertex position (amplitudes `0.30` and `0.14`, `y` squashed by `0.8`), then `computeVertexNormals()` and
`flatShading: true`; position is quantised to `Math.round(x * 512) / 512` so the duplicated vertices of a non-indexed icosahedron stay welded. `displacementMap` appears
nowhere in `index.html`.

## 7. Mipmapping, anisotropy and filtering

Sampling one texel per pixel from a 2048 px texture on a 40 px object produces shimmer that changes every frame — the classic crawling texture.

- **Mipmaps** — the GPU precomputes halved copies and picks the level matching on-screen size. `CanvasTexture` generates them by default; the cost is ~33% more memory.
- **Anisotropic filtering** — a surface at a grazing angle (road, floor, a wall running away from camera) needs more samples along one axis. `texture.anisotropy` sets it:
  CGI Studio asks for `4` on world and city canvas maps, `8` on hero textures and `composeMap` output; three.js clamps the request to the GPU's maximum.
- **Filtering modes** — `minFilter` / `magFilter` choose nearest vs linear and how mip levels blend; the defaults are correct here and nothing in `index.html` overrides
  them.

## 8. Colour space of texture maps (sRGB vs linear)

The most common silent bug in texture work. **sRGB** is gamma-encoded, tuned for monitors and eyes, and is where colour images live (albedo, emissive, anything drawn with
`fillStyle`); **linear** is where the lighting maths runs, and roughness, metalness, bump, normal and AO carry raw numbers, so they must be linear. Tag a roughness map as
sRGB and the renderer decodes it, shifting your values; leave an albedo map linear and everything comes out washed out and flat.

In three.js the property is `colorSpace`. CGI Studio's split is visible in the source: every canvas **colour** map sets `t.colorSpace = THREE.SRGBColorSpace` — in
`ctex()`, the city `c2()` helper, `toTexture()` in `hero_textures.js`, `composeMap()` and `skyTex` — while `makeNoiseTexture()`, used **only** as bump and roughness, sets
no colour space. The maths is linear and the page ends in ACES filmic tone mapping, so an albedo of `#39445f` is not what appears on screen — which is why the human skin
is a muted `setRGB(0.62, 0.55, 0.48)`; the loader comment says the lowered diffuse multiply *stops the face clipping*.

## 9. How materials are built in CGI Studio

Read off the repo: `index.html` stamps **v36.0**, while the shipped `AGENTS.md` documents v35.0 and does not list `t3dWorld` / `t3dSun` (they exist in the page).

**9.1 The base material.** `MeshStandardMaterial` everywhere, as `docs/REALISM.md` states, upgraded to `MeshPhysicalMaterial` where a second glossy layer is needed. The
dais stone is `color 0x39445f, roughness 0.62, metalness 0.08, bumpMap stoneTex, bumpScale 0.07, roughnessMap stoneTex`; the bronze is `MeshPhysicalMaterial` with `color
0x8a6a3a, roughness 0.38, metalness 0.9, clearcoat 0.35, clearcoatRoughness 0.3, envMapIntensity 1.3`. Note the metalness split: stone `0.08`, paving `0.18`, bronze
`0.9`, suit `0.92`, gold `0.96`.

**9.2 The human GLB's skin / cloth / eye materials.** `models/human.glb` is a MakeHuman CC0 mesh arriving with its own materials and maps (9 textures, 5.1 MB, including a
skin normal map, a skin roughness map, a cloth roughness map and a `KHR_materials_clearcoat` eye cornea). `loadHumanGLB()` adjusts each material **by name**:

| Material | What the loader does |
| --- | --- |
| `skin` | `color.setRGB(0.62, 0.55, 0.48)`, `roughness 1.0`, `envMapIntensity 0.45`, `normalScale 0.45` |
| `clothes` | `roughness 1.0`, `envMapIntensity 0.6` |
| `eyes` | `envMapIntensity 1.6`, `roughness 0.04`, `clearcoat 1.0`, `emissive (0.03, 0.03, 0.035)` |
| `hair` | `roughness 0.75`, `envMapIntensity 0.5`, `alphaTest 0.3`, `depthWrite true`, `alphaToCoverage` where MSAA exists |
| `eyelashes` / `eyebrows` | `alphaTest 0.3`, `depthWrite false` |
| `teeth` | `roughness 0.25`, `envMapIntensity 0.7` |
| `shoes` | `envMapIntensity 0.9` |

`roughness 1.0` on skin and clothes does not mean chalk — it means *let the roughness map in the GLB decide*, since the map multiplies the scalar down. The eye is the
textbook clearcoat case: a wet cornea over a matte iris, so `clearcoat 1.0` with `roughness 0.04` on the base layer.

**9.3 The environment, wet and reflection keys.** `t3dEnv` (0–3, default 0.9) scales `envMapIntensity` on every registered material; the registry is a list of `[material,
base]` pairs — `[[stone, 0.30], [stoneDark, 0.27], [bronze, 0.78], [ground, 0.48], [suit, 0.72], [gold, 0.84], [dark, 0.48]]` — and each frame `renderThree` writes
`envMapIntensity = base * t3dEnv`. Human materials are appended with their own base, so one slider controls how much sky is reflected in every surface.

`t3dWet` (0–1, default 0.45) is the wet-dais roughness control and is a single line: `T.stone.roughness = 0.80 - 0.55 * wet` — 0 gives dry 0.80, 1 gives wet 0.25. It is
the cheapest realism trick in the file: lowering floor roughness makes the braziers and the human reflect in it, at the cost of one scalar.

`t3dRefl` (0–1, default 0.45) drives a `Reflector` disc 1 mm above the dais top, alpha-blended over the stone. `t3dReflMode = 1` swaps in a custom
`WetStoneReflectorShader`: a 512² 4-octave fbm stone canvas sampled in world space (`stoneScale 0.28`) perturbs the reflection lookup UVs (`ripple 5.0` texels, so the
mirror wobbles like wet stone) and forms the base stone colour, while the mix is a fresnel, `s = clamp(strength + fresnel * pow(1 - N·V, 3), 0, 1)` — strong at grazing
angles, weak straight down, as water is — with a 5-tap box blur (`blur 2.0`) standing in for roughness. Colour from a texture, roughness as a blur, fresnel as the mix
weight: the PBR lesson in one place.

**9.4 The city canvas textures (t3dWorld = 1).** The daylight New York world is built from canvas maps through one helper, `c2(w, h, draw, rep)` — RepeatWrapping,
`colorSpace = SRGBColorSpace`, `anisotropy = 4`, optional repeat:

| Map | Size | On | Material |
| --- | --- | --- | --- |
| `roadTex` asphalt + lane dashes | 512² | road `PlaneGeometry(14, 150)`, repeat `[1, 11]` | `roughness 0.93, metalness 0.02` |
| `cwTex` crosswalk | 256×64 | crosswalk plane, `ClampToEdgeWrapping` | `roughness 0.8` |
| `walkTex` sidewalk slabs | 256² | sidewalks, repeat `[3, 30]` | `roughness 0.9` |
| `facade(...)` | per building | 12 street buildings | three `facMats`, `roughness 0.9 / 0.85 / 0.7` |
| `skyDayTex` | 1024×512 | sky sphere, `MeshBasicMaterial` | unlit |

The facade map is **cloned per building** with a repeat derived from that building's own size, so the window grid keeps constant texel density across a 10 m and a 30 m
block. Emissive is used as emissive: `coalMat` at `emissiveIntensity 2.6`, the character's lens glow at `3.0`, lamp heads at `0.6`, traffic lights `2.2` lit and `0.3`
unlit — never painted bright in albedo and left to bloom.

**9.5 hero_textures.js.** The hero looks (Superman suit and cape, Hulk skin and trousers) are canvas generators, not image files: one function `heroTextures(THREE)`, no
imports, seeded by `mulberry32`, returning `CanvasTexture`s. Its shared `toTexture()` sets `colorSpace = SRGBColorSpace`, `anisotropy = 8` and, where asked,
`RepeatWrapping`. The set covers additive sprites (`heatVisionBeam`, `shockwaveRing`), an alpha decal (`supermanChest` 512²) and colour maps (`supermanSuit` 1024²,
`supermanCape` 512×1024, `hulkSkin` 512², `hulkPants` 512² with alpha). They are **composited onto** the GLB's own maps rather than replacing them: `composeMap()` draws
the GLB base map into a new canvas, draws the hero canvas over it with `globalCompositeOperation = 'multiply'`, copies `flipY` and wrap modes and returns a new
`CanvasTexture`.

## 10. Common mistakes

- **Plastic look** — roughness near 0 under a strong environment map. Raise roughness, or add a roughness map (`makeNoiseTexture` as `roughnessMap` on stone is the
  pattern).
- **Flat colour** — one `color`, no map, no bump, no roughness variation. The second giveaway listed in `docs/REALISM.md`.
- **Wrong roughness range** — a map authored 0.05–0.2 everywhere makes a wall look wet and oily; one authored bright turns metal into clay.
- **Baked lighting in albedo, or sRGB on a data map** — the two silent bugs of §8.
- **Tiling grid / stretched UVs** — a recognisable repeated feature at a repeat that ignores object size, or UVs that squash hand-built geometry.
- **Emissive on the wrong object** — glow belongs in `emissive` + `emissiveIntensity`, never in `color`, or bloom will never see it.
- **Alpha the wrong way** — a blended hair card that also writes depth hides the face behind it; hence `depthWrite: false` on `eyelashes`/`eyebrows`, `alphaTest 0.3` with
  `depthWrite: true` on `hair`.

## Teach-back: 5 things to remember

1. **A material is a set of physical numbers, not a look** — albedo (no lighting in it), roughness, metalness, plus optional normal/bump, emissive, clearcoat and alpha:
   `MeshStandardMaterial`, upgraded to `MeshPhysicalMaterial` when clearcoat is needed.
2. **Metalness is 0 or 1; roughness is the whole finish.** CGI Studio obeys this everywhere — stone 0.62, bronze 0.38 at metalness 0.9, gold 0.26 at metalness 0.96, the
   wet dais sliding 0.80 → 0.25 with `t3dWet`.
3. **Maps must be read in the right colour space.** Colour maps get `SRGBColorSpace`; roughness, bump and normal stay linear — which is why `makeNoiseTexture` sets no
   colour space while `ctex()` and `hero_textures.js` do.
4. **Normal and bump change shading; displacement changes shape.** Bump is a height field (`bumpScale 0.07` on stone), normal is baked directions (`normalScale 0.45` on
   skin), displacement is moved vertices (the welded boulders). UVs must give constant texel density.
5. **Procedural canvas and noise textures are the house style here** — deterministic, seeded, no assets: `ctex()`, `makeNoiseTexture()`, `hero_textures.js`,
   `composeMap()`. They still need grain, blotches and a repeat derived from object size, or they look generated.

## Exercise

Add a **weathered bronze plate** to the arena dais using `index.html`'s own patterns, and prove it with two frames at the same `t`.

1. **Albedo** — a `ctex(512, 512, draw, [2, 2])` canvas: warm bronze base, a band of darker tarnish, a few bright scratches, 3000 grain pixels (`ctex` already sets
   `SRGBColorSpace`).
2. **Data map** — `makeNoiseTexture(THREE, {seed: 21, repeat: 3})`, bound as `roughnessMap` only, with no colour space set on it.
3. **Material** — `MeshPhysicalMaterial` with `metalness: 1`, `roughness: 0.5`, `clearcoat: 0.15`, `clearcoatRoughness: 0.5`, `bumpMap` = the same noise at `bumpScale:
   0.02`. Push it into `envMats` with a base of `0.7` so `t3dEnv` scales it.
4. **Place it** — a `PlaneGeometry(0.6, 0.4)` on the dais top (y ≈ 0.221); check the repeat keeps texel density constant against the paving (slabs ~1.4 m).
5. **Compare** — `CGI.renderAt(1.5)` before and after; vary `t3dEnv` between 0.2 and 1.5 and `t3dWet` between 0 and 1. The plate should read as metal at both, with
   modulated roughness rather than a uniform sheen. Pass criteria: no tiling seam, no stretch, the metal stays metal when `t3dEnv` changes, and two renders at the same
   `t` are identical (determinism).

Then answer in your own words: which mistakes in §10 did steps 2 and 3 avoid, and why would tagging the noise map as sRGB have changed the result?
