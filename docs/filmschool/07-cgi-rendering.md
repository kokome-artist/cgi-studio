# CGI Rendering Theory

How a renderer turns a scene (geometry, materials, lights, camera) into pixels — and what each choice costs.

## 1. The one-sentence version

For every pixel a renderer answers one question: *how much light, of what colour, is travelling from that point on that surface towards the camera?* Light leaves a surface either because it is emitted (a lamp, an emissive panel), or because it arrived from elsewhere and the surface scattered it. The second case is the whole problem: the light that arrived depends on other surfaces, which depend on others. Everything below is an approximation of that answer under a frame-time budget.

## 2. Three ways to compute a pixel

| | Rasterisation | Ray tracing | Path tracing |
|---|---|---|---|
| Starts from | Each triangle: which pixels does it cover? | Each pixel: what does its ray hit? | Each pixel: many random light paths |
| Knows about | One triangle at a time, plus a depth buffer | The whole scene, via an acceleration structure | The whole scene, repeatedly |
| Shadows, reflections | Faked: shadow maps, screen-space passes, probes | Traced with extra rays | Fall out of the simulation |
| Bounced light | Baked or approximated | Possible but expensive | Simulated over several bounces |
| Noise | None | Little, unless sampled randomly | Yes; falls as sample count rises |
| Speed | Real time | Real time with ray hardware, for a few effects | Seconds to hours per frame |

**Rasterisation** is object-driven: project every triangle to the screen, fill the pixels it covers, keep the nearest depth at each pixel. It maps directly onto GPU parallelism, which is why real-time graphics exists. Its blind spot is that a fragment shader knows its own surface and the lights but nothing else in the scene — so shadows, reflections and bounces each need a separate trick. Modern engines mix the two: rasterise primary visibility, trace rays where tracing pays.

**Ray tracing** is view-driven: cast a ray per pixel, find the nearest hit, then cast secondary rays to lights (shadow), along the mirror direction (reflection), through the surface (refraction). Finding the hit is the cost, which is what bounding-volume hierarchies and hardware ray units exist to reduce; historically two orders of magnitude slower than rasterisation, with dedicated ray hardware it is viable in real time for a handful of effects. **Path tracing** replaces that fixed ray set with randomised directions chosen by the material's BRDF: one path per pixel is very noisy, and averaging hundreds or thousands converges on the physically correct image. It is the film standard because soft shadows, colour bleed, glossy reflections and caustics all come from one simulation instead of one hack per effect. Cost grows linearly with samples per pixel, and a hard-pushed denoiser can flicker in animation.

## 3. The rendering equation in plain words

```
L_out(p, ω_o) = L_emit(p, ω_o) + ∫  f_r(p, ω_i, ω_o) · L_in(p, ω_i) · cos θ_i dω_i
                                     over the hemisphere
```

- **L_out** — light leaving point `p` towards the camera. This is the pixel value. **L_emit** — light the surface makes itself; zero for almost everything.
- **f_r** — the BRDF: the fraction of light arriving from `ω_i` that the surface sends back out along `ω_o`.
- **L_in** — light arriving at `p` from `ω_i`. *This is the recursive part.*
- **cos θ_i** — Lambert's cosine law: a surface facing the light obliquely catches less of it. **∫ dω_i** — sum over every direction in the hemisphere above the surface.

In words: *the light leaving a point in a given direction is the sum, over all directions light arrives from, of that light times how much the surface scatters it in that direction, weighted by how obliquely it hits.* Kajiya formalised it for graphics in 1986. Solving it needs `L_in`, which is `L_out` of some other surface. Rasterisers break the loop by evaluating the integral only for directly visible lights (local illumination) and guessing the rest; renderers that carry the recursion through are doing global illumination.

## 4. BRDFs and the metallic-roughness PBR model

A BRDF is a four-dimensional function of (incoming direction, outgoing direction) at a point. Practical BRDFs split into two lobes:

```
f = f_diffuse + f_specular
f_diffuse  = albedo/π · (1 − metalness)
f_specular = D · G · F / (4 · (n·v) · (n·l))      (Cook–Torrance microfacet)
```

- **albedo (base colour)** — diffuse reflectance, the colour of light that bounces around inside the surface. A real albedo sits around 0.03–0.9; nothing in nature is a 1.0 white.
- **roughness** — the width of the microfacet distribution `D` (GGX/Trowbridge–Reitz almost everywhere). 0 = mirror, 1 = fully diffuse; it is squared inside GGX so the slider feels linear. **G** is the geometry/visibility term: microfacets shadow and mask each other.
- **metalness** — a switch, not a blend. Metals have no diffuse lobe and their highlight is tinted by the base colour; dielectrics keep the diffuse lobe and a colourless ~4% specular. 0.5 is physically meaningless and belongs only on transitional dirt or edge wear.
- **Fresnel (F)** — reflectivity rises towards grazing angles. Schlick's `F0 + (1−F0)(1−cos θ)⁵` is within ~1% and costs one power. `F0` is 0.04 for dielectrics and the base colour for metals, blended by metalness: `F0 = mix(0.04, baseColor, metalness)`.
- **energy conservation** — a surface never returns more light than arrived, so the diffuse term is scaled by `kD = (1 − F)(1 − metalness)`. Break this and bright surfaces glow for no reason. The test is the "white furnace": inside a uniform white environment the material must vanish. three.js shipped a fix for exactly this energy loss at intermediate metalness, because multiscattering compensation must be computed separately for the dielectric and metallic paths.

The metallic-roughness workflow packages this into textures: base colour (sRGB), a roughness/metalness map (linear — roughness in green, metalness in blue), a normal map, an AO map. three.js multiplies the scalar `roughness`/`metalness` by their maps, so a map at 1.0 leaves the slider in charge.

## 5. Lights and their units

Once a renderer works in physical units, intensities have meanings and scene scale matters (1 unit = 1 metre):

| Light | `intensity` unit | Notes |
|---|---|---|
| Point | candela (cd) | `power` in lumens; `power = intensity · 4π`. 800 lm ≈ 63.7 cd |
| Spot | candela (cd) | same, plus cone `angle` and `penumbra` |
| Directional | lux (lx) | sun-like, distance-independent |
| Rect area | nits (cd/m²) | brightness of the emitter surface |
| Ambient / hemisphere | illuminance-like | a fill level; tune by eye |

- **Inverse-square falloff**: `decay = 2` is the physical default (`1/d²`). A 100 cd point light 3 m away delivers ≈11 lux to the surface. Leave `decay` at 2. **`distance`** is a non-physical cutoff for performance or art direction; `0` means no limit.
- three.js used to multiply light intensities by π to keep numbers near 1; since r155 it does not, so older scenes look different.
- Emission is a shader term, not a light: an emissive panel lights nothing else unless you pair it with bloom or an actual light.

## 6. Shadows

**Shadow mapping** is the rasterisation answer, in two passes: render the scene from the light's point of view into a depth texture, then when shading a fragment, transform it into light space and compare depths. Farther than the stored depth means something is in the way. Three consequences drive every shadow setting:

1. **Resolution.** The depth texture has finite pixels; one texel can cover a large area on screen. `mapSize` defaults to 512²; 1024–4096 is typical, and doubling both sides quadruples memory and fill cost.
2. **Precision.** Depth comparison is inexact, so a lit surface can shadow itself — **shadow acne**, a striped moiré. Fix with `bias` (small constant offset, e.g. −0.0005) or `normalBias` (offset along the normal; better at grazing angles, and the safer first knob). Over-correct and shadows detach from their casters: **peter-panning**.
3. **Coverage.** Only what the shadow camera sees is shadowed. A directional light's orthographic box defaults to 10×10 units; fit it to the scene, then call `updateProjectionMatrix()`. An oversized frustum wastes resolution and worsens acne.

**Soft shadows.** A real penumbra widens with the light's size and with distance from the caster. Shadow maps cannot cheaply represent an area light, so softening is a filter: **PCF** averages several depth comparisons (in current three.js `PCFShadowMap` is itself soft, with `shadow.radius` as blur width); **VSM** blurs the depth moments and can bleed light where casters overlap. True soft shadows need sampling the light's area — which ray-traced or path-traced shadows give for free. **Cascaded shadow maps (CSM)** split the camera frustum into slices (logarithmic or practical splits), each with its own directional light and shadow map, so near geometry gets dense texels and far geometry still gets a shadow; typical default 3 cascades at 2048², at the cost of one shadow pass per cascade.

## 7. Global illumination

- **Direct light** — straight from a light to the surface; every real-time renderer does this. **Indirect light** — arrived after bouncing off something else. This is why rooms are bright in their corners and a red wall tints a white floor pink; it is most of what makes an image look real. **Ambient** — the original cheat: one constant colour added everywhere, which lifts black shadows and flattens everything.
- **Ambient occlusion (AO)** — the share of directions above a point that are *not* blocked within a short distance. Multiply ambient/indirect light by it and creases, contacts and corners darken, which reads as depth. Not physically exact (a blocked direction is lit by whatever blocks it), but it captures the most visible part of indirect light cheaply.
- **SSAO / GTAO** — AO per frame from the depth buffer: scatter sample points in a small ball around the surface point, project them, compare depth. Cheap and screen-space, with the classic artefacts: dark halos around thin objects, occlusion that shifts as the camera moves. It is one of the pricier post effects; run it half-res and denoise.
- **Lightmaps / baked GI** — if nothing moves, precompute bounced light per surface into a texture with an offline path tracer; at runtime it is a texture lookup. Baked AO is free and often better than SSAO, and glTF has an `occlusionTexture` slot for it.
- **Light probes** — bake light in *empty space* instead of on surfaces: at each probe store incoming light from all directions, usually compressed to a few spherical-harmonic coefficients (4 per colour channel suffices for diffuse, 9 is nearly exact). Moving objects blend the nearest probes. Dynamic probes re-trace every frame and accumulate over time, trading responsiveness for stability.
- **IBL (image-based lighting)** — a light probe shaped like a photograph. The runtime integral is too expensive, so it is precomputed with the **split-sum approximation**: one half is the environment prefiltered by the GGX lobe at increasing roughness, stored in the mip levels of a cubemap; the other is a small BRDF lookup table indexed by (n·v, roughness). Shading samples two textures and multiplies. three.js's `PMREMGenerator` builds exactly this: a cube render target whose mip levels hold GGX-filtered radiance, mirror at level 0 to roughness 1. For PBR an env map is not garnish — a `MeshStandardMaterial` with no env map and no lights is black.

## 8. Anti-aliasing and sampling noise

Aliasing is one problem everywhere: sampling a signal (geometry coverage, texture detail, a lighting integral) below its Nyquist rate, so the missing detail reappears as jaggies, moiré or crawling shimmer. Two families of fix: sample more, or filter first.

- **SSAA** — render at 2× and downsample. Best quality, costs pixels, and everything improves (edges, textures, alpha).
- **MSAA** — hardware samples depth/coverage per pixel but shades once and copies the colour to every sample. Great for geometry edges, cheap-ish, blind to shading aliasing and to anything inside a transparent surface.
- **FXAA / SMAA** — post-process edge detection and blending on the finished colour buffer. Cheapest (one study measured FXAA at ~1.5% frame-rate cost against ~10% for TAA), but they cannot recover detail that was never sampled and can blur texture detail.
- **TAA** — reproject the previous frame into the current one and average over time. Effectively amortised supersampling, the standard in modern real-time renderers, and it cleans up stochastic effects too. It costs history buffers and can ghost or smear on fast motion.

Monte Carlo noise (path tracing, stochastic AO, SSR) is different: it is variance, not aliasing, and it falls as `1/√N` — four times the samples for half the noise. Denoisers and temporal accumulation exploit the fact that noise is spatially and temporally incoherent while the signal is not. Practical note for three.js: `antialias: true` gives hardware MSAA on the default framebuffer only; the moment you render into an `EffectComposer` target that is bypassed, so you need a multisampled render target or a SMAA/FXAA/SSAA pass in the chain.

## 9. Textures and filtering

- **Nearest vs linear** — point sample, or bilinear blend between four texels.
- **Mipmaps** — a chain of half-size copies. A distant floor pixel covers many texels; point-sampling it aliases into crawling moiré, so the GPU picks the level whose texel size matches the pixel footprint. Trilinear filtering blends two adjacent levels so there is no seam.
- **Anisotropic filtering** — a pixel on a floor at a grazing angle has a long thin footprint (say 16 texels along the view, 1 across). Trilinear picks the level from the long side and blurs the short side 16× too much; anisotropic filtering picks the level from the short axis and takes up to N samples (typically up to 16) along the long axis. That is why a texture stays sharp down a corridor instead of smearing at 10 m.
- **Colour space** — colour textures (base colour, emissive) are sRGB; data textures (normal, roughness, metalness, AO) are linear and must be tagged `NoColorSpace`. Get this wrong and materials look uniformly too dark or too bright, which no amount of light fixing repairs.

## 10. Transparency and blending

Opaque geometry uses the depth buffer: draw everything, keep the nearest. Transparency breaks that, because you must *combine* with what is behind.

- **Alpha blending is order-dependent**: red at 0.8 over blue at 0.8 is a different colour from blue over red. So transparent objects must be drawn back to front — the painter's order.
- three.js builds three lists per frame and draws them in order: opaque (roughly front to back, grouped by material, so hidden pixels are rejected early), transmissive (`transmission > 0`), transparent (back to front). Sorting is **per object**, using one depth per object taken at the centre of its bounding sphere — so a long wall at an angle can sort wrongly against a small pane, and there is no per-triangle sorting. Fixes: `renderOrder`, splitting large transparent meshes, or another transparency mode.
- **`depthWrite: false`** on glass, particles, smoke and 3D UI. Otherwise an early transparent surface writes depth and everything behind it, drawn later, is silently skipped — the classic "my object vanished behind the glass". **Additive blending** (glows, sparks, light shafts) is order-independent, which is why particles use it so much.
- **Cut-outs** (`alphaTest`, `alphaHash`, `alphaToCoverage`) stay in the opaque list with correct depth; `alphaHash` uses a stochastic threshold and needs TAA to hide the grain. **Transmission** is a separate, physically-motivated path: refraction through a volume with `ior`, `thickness` and attenuation, rather than fading an opacity.

## 11. Tone mapping and the display transform

Rendering happens in **linear** light: values proportional to physical radiance, unbounded above (a highlight or a lamp can be 50, a wall 0.2). Displays are non-linear and bounded. So the last stage is: **exposure** (multiply by a scalar, as a camera's exposure — `toneMappingExposure` scales *before* the curve, so raising it brightens everything while highlights still roll off), then **tone map** (compress the HDR range into [0,1] with a shoulder; `NoToneMapping` just clips, so anything brighter than 1 becomes flat white and saturated lights turn into patches), then the **transfer function** (encode to sRGB for the display).

Curve choices in three.js terms: **Reinhard** and **Cineon** are older, softer looks; **ACESFilmic** is contrasty and filmic but shifts saturated hues (reds drift orange); **AgX** handles very bright emissives and sunsets without oversaturating; **Neutral** (Khronos PBR Neutral) keeps product and brand colours closest to true. None is "correct" — pick the look and keep it consistent across a film so shots match. With a post-processing chain, tone mapping and the sRGB conversion must happen exactly once, at the end (`OutputPass`), because passes render into linear half-float targets where the renderer's own tone mapping is not applied; double-converting gives the classic washed-out or crushed image.

## 12. Real-time vs offline

- **Real time** means a frame budget: 16.7 ms at 60 fps, 41.7 ms at 24 fps. Everything is designed around that budget, which is why the rasterisation toolkit is full of fakes. Interactive editing usually has to hold at least ~30 fps while the user scrubs.
- **Offline** means a per-frame budget measured in seconds to hours, spent as samples per pixel. Path tracing parallelises trivially across pixels and GPUs, but the scene must fit in each card's memory.
- The gap is closing one way: hardware ray tracing plus temporal accumulation plus a reconstruction filter can produce a usable real-time path-traced frame at very low sample counts — noise removed spatially and temporally rather than by brute force.

## 13. Cheap fakes for expensive effects

| Expensive truth | Cheap fake | What it costs | Where it breaks |
|---|---|---|---|
| Ray-traced shadow | Shadow map + PCF | One extra pass per shadow light | Hard edges, acne, limited coverage, no real penumbra |
| Sun shadow over a large scene | Cascaded shadow maps | One pass per cascade | Cascade seams; cost scales with cascades |
| Full GI bounce | Baked lightmap | Zero at runtime | Nothing may move |
| GI on dynamic objects | Light probes / SH | A lookup and a blend | Leaks through thin walls |
| Sky + all reflections | IBL from a prefiltered env map | One prefilter, two lookups | Reflects the env, not the scene |
| Ray-traced reflection | Screen-space reflections | A depth/colour ray-march per pixel | Only reflects what is on screen; edge smear |
| True AO | SSAO / GTAO from depth | Many depth taps per pixel, usually half-res | Halos, view-dependent, misses off-screen occluders |
| Area-light soft shadow | PCF / VSM blur | Filter samples | Penumbra width is a knob, not physics |
| Volumetric light shafts | Radial blur of a light/occlusion mask | One full-screen blur | Shafts appear in front of foreground objects |
| Motion blur from sub-frame sampling | Blur along a velocity vector (depth reprojection or per-object velocity buffer) | One directional gather | No rotation blur; occlusion errors at edges |
| Lens depth of field | Depth-keyed blur (bokeh) | Expensive at large blur radius | Sharp foreground bleeds into blurred background |
| Glow of a bright light | Bloom: high-pass threshold, then a pyramid of blurred mips | Several small passes | Nothing physical; purely a look |
| Antialiasing | FXAA/SMAA post pass, or MSAA | Very cheap / hardware | Cannot recover unsampled detail |
| Displacement, thousands of particles | Billboards, imposters, instancing | Draw-call and fill | Parallax fails at grazing angles |

The general pattern: a fake is cheap because it looks up an answer someone computed earlier (a map, a probe, a bake), or because it works in 2D after the fact (screen space). It fails exactly where that precomputed or screen-space information is missing — off-screen, behind the camera, behind a wall, or when the light moves.

## 14. How this maps to CGI Studio

Knob names below (`t3dEnv`, `t3dQuality`, `ssao`, `ssr`, `dof`, `mblur`, `aa`, `godrays`, `bloom`) are the editor's own, not three.js API. What each one drives is the three.js mechanism this chapter describes. (The studio repo was not present in the sandbox when this chapter was written, so the internals of the `t3d*` wrappers are not verified here; the three.js side is.)

| Editor knob | What it is underneath | What it changes | Cost |
|---|---|---|---|
| `MeshStandardMaterial` | Metallic-roughness PBR, per-fragment | albedo, roughness, metalness, env map; the default for almost everything | Cheap; needs an env map to look right |
| `MeshPhysicalMaterial` | Extension of the above: clearcoat, sheen, iridescence, transmission, ior, thickness, anisotropy | car paint, varnish, cloth, soap film, glass | Higher per-pixel cost; each enabled feature adds shader code |
| `envMaps` / `t3dEnv` | An HDR equirect or cubemap run through `PMREMGenerator` | the whole ambient/IBL term: colour of the light in the scene and every reflection | One prefilter, then two lookups per pixel |
| Shadow settings | `castShadow`/`receiveShadow`, `shadow.mapSize`, `bias`, `normalBias`, `radius`, `shadowMap.type`, shadow camera frustum, CSM addon | sharpness, acne, peter-panning, softness, coverage | One depth pass per shadow light per frame |
| `t3dQuality` | A preset over the above | shadow map size, pixel ratio, AO resolution, which post passes run | The main lever when the viewport drops below interactive |
| `ssao` | Screen-space AO from the depth buffer | contact darkening in creases and corners | Many depth taps per pixel; run half-res |
| `ssr` | Screen-space reflection ray-march | mirror-like reflections of what is on screen | Per-pixel march; fails on off-screen geometry |
| `dof` | Depth-keyed blur | focus on the subject, soften the rest | Expensive at large blur radius |
| `mblur` | Directional blur along a velocity vector | smooths fast camera or object motion | One gather pass; artefacts at occlusion edges |
| `aa` | Renderer MSAA, or an SMAA/SSAA/TAA pass in the composer | jagged edges, shimmer on fine detail | MSAA scales with triangle count; SMAA is cheap but soft |
| `godrays` | Radial blur from the light's screen position over an occlusion mask | volumetric shafts through haze | One blur; draw order matters |
| `bloom` | High-pass threshold + blurred mip pyramid, added back | the glow around lamps, fires, emissive signs | Several small passes; must sit before tone mapping |

Order of operations that keeps all this honest: render the scene in linear HDR, then AO, SSR, bloom/god rays, DOF/motion blur, then **tone map and sRGB-encode last**. Anything after the display transform is working in the wrong space.

## Ten rules worth memorising

1. **One question per pixel**: how much light gets from that point to the camera. Every technique is a shortcut to that answer.
2. **Rasterisation fakes; ray tracing pays for truth.** Choose the cheat per effect, not per renderer.
3. **A surface cannot reflect more light than it receives.** When something glows for no reason, energy conservation is broken.
4. **Metals have no diffuse.** Metalness is a switch (0 or 1); 0.5 belongs only on transitional dirt.
5. **Roughness is the width of the highlight, not the brightness.** Albedo sets value, roughness sets sharpness, F0 sets colour.
6. **If the material looks dead, it is missing an environment.** In PBR the environment *is* the ambient light.
7. **Fit the shadow camera, then normalBias, then bias** — in that order, in small steps. Acne and peter-panning are two ends of one knob.
8. **Aliasing is a sampling problem; noise is a variance problem.** Filter before sampling for the first, average more samples for the second — and noise falls as `1/√N`.
9. **Transparency needs order.** Back to front per object, `depthWrite: false` for glass and particles; if it still sorts wrong, use `renderOrder` or split the mesh.
10. **Tone map last, and exactly once.** Render linear, compress at the end; exposure is a multiplier before the curve, not a light you move.

## Sources

- *Physically Based Rendering: From Theory to Implementation* (4th ed.), Matt Pharr, Wenzel Jakob, Greg Humphreys — https://pbr-book.org/ — Radiometry; Surface Reflection; Reflection Models; The Light Transport Equation.
- *The Rendering Equation / BRDF* (Foundations of Visual Computing) — https://learnvisualcomputing.github.io/rendering-re.html
- *Ray and Path Tracing Today* and *Are we done with Ray Tracing?* (SIGGRAPH course notes), Eric Haines et al. — https://www.realtimerendering.com/
- *Rasterization vs Ray Tracing vs Path Tracing Explained*, iRender — https://irendering.net/rasterization-vs-ray-tracing-vs-path-tracing-what-is-the-difference/
- *Rendering* lecture notes, Sung-Eui Yoon, KAIST — https://sgvr.kaist.ac.kr/~sungeui/render/intro.pdf
- *LearnOpenGL* — Textures: https://learnopengl.com/Getting-started/Textures ; Specular IBL: https://learnopengl.com/PBR/IBL/Specular-IBL ; *Mipmap selection in too much detail*, pema.dev — https://pema.dev/2025/05/09/mipmaps-too-much-detail/
- three.js docs — MeshStandardMaterial, MeshPhysicalMaterial, PointLight, SpotLight, LightShadow, CSM, PMREMGenerator, WebGLRenderer, Material — https://threejs.org/docs/ ; manual (Color Management, Transparency, Post Processing) — https://threejs.org/manual/
- *Updates to lighting in three.js r155*, three.js forum — https://discourse.threejs.org/t/updates-to-lighting-in-three-js-r155/53733
- *Real-Time Global Illumination* (SSAO, lightmaps, light probes, spherical harmonics), Taos Engine graphics notes — https://graphics.taosengine.com/22_gi.html ; *Light Probes*, Unity Manual — https://docs.unity.com/en-us/engine/7000.0/manual/lighting-overview/direct-and-indirect-lighting/light-probes/light-probes
- *Real-time anti-aliasing techniques in game graphics processing* (MSAA/SSAA/FXAA/TAA comparison) — https://oa.upm.es/90800 ; *Image anti-aliasing techniques for Internet visual media processing: a review*, JZUS — https://jzus.zju.edu.cn/opentxt.php?doi=10.1631%2Fjzus.C1400100
- *Volumetric Light Scattering as a Post-Process*, Kenny Mitchell, GPU Gems 3 ch.13 — https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process ; *Motion Blur as a Post-Processing Effect*, GPU Gems 3 ch.27 — https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-27-motion-blur-post-processing-effect
- *three.js Lights and Shadows* (shadow passes, bias, PCF/VSM, cascades) — https://www.irurueta.com/graphics-games/webgl/threejs-lights-and-shadows.html ; *three.js transparency: sorting, depthWrite, renderOrder* — https://3d-asset.com/guides/threejs-transparency-sorting-renderorder-depthwrite/
- three.js source, examples/jsm/postprocessing — https://github.com/mrdoob/three.js/tree/dev/examples/jsm/postprocessing
