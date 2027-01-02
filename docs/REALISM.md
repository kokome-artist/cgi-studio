# REALISM — the client brief: "make it look real"

A client asking for a *realistic* video is asking for the same 30 things every time. This page is the
map: what each one means, where it lives in CGI Studio, and what to reach for when you need it.
Read it together with `docs/AI_PLAYBOOK.md` (the working loop) and `AGENTS.md` (the exact keys). For the
concepts behind the list, `docs/CURRICULUM.md` has 11 lessons.

---

## 1. The default "realistic" look, in one call

**Daylight New York (v36 world):**

```js
CGI.setFx({
  t3dOn: 1, t3dWorld: 1, chReal: 0, t3dQuality: 1,
  t3dSun: 1, t3dLight: 1.2, t3dShadows: 1, t3dFog: 0.004, t3dEnv: 0.4,
  bloom: 0.14, halation: 0.12, streak: 0.08, rays: 0.1, vignette: 0.3, grain: 0.06,
  sharpen: 0.3, contrast: 0.08, saturation: 0.08, temperature: 0.03, exposure: -0.1,
  letterbox: 0, physOn: 0
});
```

**Night arena (the wet-stone dais):**

```js
CGI.setFx({
  t3dOn: 1, t3dWorld: 0, chReal: 1, t3dQuality: 1,
  t3dLight: 1.2, t3dMoon: 1, t3dFog: 0.016, t3dVol: 0.5, t3dShadows: 1,
  t3dRefl: 0.45, t3dWet: 0.45, t3dEnv: 0.9, t3dReflMode: 0,
  bloom: 0.22, halation: 0.22, vignette: 0.2, grain: 0.05, sharpen: 0.3,
  letterbox: 0, physOn: 0
});
```

Then walk the quality gates in §4. A frame that fails a gate is not "realistic" yet, whatever the
keys say.

---

## 2. The 30 realism techniques → where they live

Status: **shipped** = in `index.html` today · **partial** = present but simple · **wave** = being
prototyped as a v37 patch · **roadmap** = not yet (extend it, see `AGENTS_GUIDE.md`).

| Technique | What it does | In CGI Studio | Status |
| --- | --- | --- | --- |
| Subdivision surfaces | Smooths low-poly meshes into rounded shapes | Boulders `IcosahedronGeometry(…, 2)` + welded displacement; LatheGeometry bowls | shipped |
| Ray tracing | True traced reflections/refractions/GI | Not possible in WebGL here — use planar reflections + env map instead | partial |
| Procedural terrain | Noise-shaped ground, hills, park | Street is flat; far skyline boxes + fog hide the edge | shipped |
| Atmospheric scattering | Physical sky (Rayleigh/Mie), sun glow, horizon haze | Sky dome canvas (`skyDay`); fog colour matches | shipped |
| Volumetric clouds | Depth-aware clouds, silver lining | Cloud ellipses on the sky canvas; `skyDayTex` | shipped |
| More polygons | Higher segment counts on curved parts | Cylinders 12–32, spheres 8–16, boulders detail 2 | shipped |
| Textures | Surface detail maps | Procedural canvas maps: facades, asphalt, sidewalk, paving, runes, flames, stone, hero suit/cape/skin | shipped |
| Shadows | Cast shadows from the sun / key | `t3dShadows` 1; sun/key shadow map 1024, ortho ±30, bias −0.0006, normalBias 0.05 | shipped |
| Bounced light | Light bouncing off the ground into shadows | Hemisphere light + env map (`t3dEnv`) + fill light | shipped |
| Bump map | Micro-surface relief without geometry | Normal maps on the human (skin/cloth); road/facade normal maps | shipped |
| Reflections | Mirror-like surfaces | Arena wet-stone dais: `t3dRefl`, `t3dWet`, `t3dReflMode` (0 blend, 1 fresnel), `t3dReflRes` | shipped |
| Water spray | Splashes, spray, puddles | Not yet — puddle mask + spray particles | shipped |
| Haze | Aerial perspective, depth cue | `t3dFog` (FogExp2; density scaled ×0.25 in the city), fog colour per world | shipped |
| Lofting | Sweeping a profile along a path (car bodies, tapered shapes) | LatheGeometry bowl; tapered cape (vertex-built); most props are boxes/cylinders | shipped |
| Clearcoat | Thin glossy coat (car paint, eyes, wet surfaces) | Eye clearcoat 1.0 on the human; cars are plain standard material | shipped |
| Rigging | Bones + skinned animation | 53-bone MakeHuman rig, clips idle/walk/run/fly; `chReal` human, `ch2*` Superman, `ch3*` Hulk; ragdoll `chRagdoll` | shipped |
| Displacement | Push vertices along their normals | Boulders (welded noise); rune/paving maps; hero bulk bone scale | partial |
| Instancing | Many copies of one mesh, one draw call | Not yet (each lamp/car/tree is its own mesh) | shipped |
| Raymarching | Stepping a shader through a volume | Not yet — sky is a canvas, shafts are additive cones | partial |
| Particles | Debris, dust, sparks, rain, snow | Arena embers + dust points; 2D `particles` 0–4 + `particleDensity`; impact burst | shipped |
| Bloom | Glow around bright pixels | `bloom` 0–1.5, `halation`, `streak`, `rays` (luma-thresholded) | shipped |
| Normal mapping | Per-pixel shading normals | Human skin/cloth normal maps (`normalScale` 0.45); city normal maps | shipped |
| Contact shadows | Soft darkening where objects meet the ground | Arena decal under the human (`contactShadow`); city props | shipped |
| Custom body kit | Hero-specific body shapes | Hulk: bone-scale bulk (clavicles/arms/spine), 1.48× scale, green skin map; Superman: suit/cape/shield | shipped (simple) |
| Motion blur | Streaks on fast motion | Not yet — add `mblur` | shipped |
| Detailed geometry | Real silhouettes, not boxes | 259 city meshes, hero mesh 5.1 MB, pillars/braziers/obelisks/arch | partial |
| PBR textures | Albedo + roughness + metalness (+ AO) | `MeshStandardMaterial` everywhere; canvas maps; `t3dEnv` scales envMapIntensity | shipped |
| Planar reflections | Mirror the scene in one plane | Reflector disc on the arena dais (see Reflections) | shipped |
| Emissive bloom | Light sources that glow | Emissive lamps, traffic lights, flames, runes, portal + bloom | shipped |
| Colour grading | The final look: curve, teal-orange, LUT | `contrast`, `saturation`, `temperature`, `tint`, `gamma`, `lift`, `gain`, `exposure`, `lutOn` (+ .cube LUT) | shipped |

---

## 3. How to make a clip *read* as real (the practical order)

1. **Light it like a photo, not a game.** One sun (or key) with a shadow; one soft sky fill; one
   rim. Then `t3dEnv` low in daylight (0.3–0.5) and high in the night arena (0.8–1.1).
2. **Ground everything.** Every object that touches the floor needs a contact shadow, a cast
   shadow or a shadow-catching surface — floating props are the #1 giveaway.
3. **Give surfaces relief.** A flat colour is the second giveaway: normal/bump + roughness
   variation + a texture at the right scale (paving slabs ~1.4 m, bricks ~0.25 m, windows ~0.7 m).
4. **Atmosphere.** Haze (fog) by distance, a sky that matches the light, and bloom only on the
   pixels that are actually bright.
5. **Motion sells realism.** Slow camera moves (use `CGI.cameraMove`), a small `t3dShake` on
   impacts (0.3–0.8 decaying to 0.05), no snap cuts inside a beat.
6. **Grade last.** Slight contrast (0.05–0.15), a touch of temperature, grain 0.05–0.08, vignette
   0.2–0.3. A LUT only if you have one you trust (`lutOn`).
7. **Check the numbers, not the vibe** — see §4.

---

## 4. Quality gates before you deliver a "realistic" clip

- No clipped blocks: pixels ≥ 250 below ~2 % of the frame; blacks not crushed (p1 > 4).
- Contrast (luma std) 45–70; mean luma 70–110 for a daylight frame, 55–95 for the night arena.
- Every ground object has a shadow or a contact darkening; no floating props.
- No z-fighting, no visible tiling grid on the road or facades, no hard polygon edges on round props.
- 0 console errors, 0 page errors (see `tests/run.js`).
- The look is the same on two consecutive renders at the same `t` (determinism).
- Sound is mixed: peak ≤ −1 dBFS, mean around −20 dB.

---

## 5. v37 realism pass — what landed

All of the v37 wave-1 and wave-2 patches are merged into `index.html` (v37.0): atmospheric sky, clouds (`t3dClouds`), terrain (`t3dTerrain`), PBR + normal maps, wet-road reflections (`t3dWet`), contact shadows, debris particles (`fxDebris`), depth of field (`dof`, `dofFocus`), motion blur (`mblur`), god rays (`godrays`), instancing, subdivision, lofted cars, clearcoat, emissive bloom, bounced light + daylight IBL, soft shadows (`t3dShadowSoft`), fight poses (`ch2Pose`, `ch3Pose`), body kit, daylight LUT (`lutStrength`).

## 6. Wave 3 — v38.0

Added: volumetric fog (`vfog`, `vfogHeight`), water spray + puddle ripples (`fxSpray`), screen-space AO (`ssao`), reflection probe (`ssr`), supersampling (`aa`), speed lines / impact frame (`speedlines`, `impactFrame`), sun flare, sun-aware haze (`t3dHaze`), street props, cape cloth (`cloth`).

## 7. When the client asks for something the editor doesn't have yet

The v37 realism wave is prototyping the gaps above (sky scattering, volumetric clouds, road planar
reflections, PBR + normal maps, contact shadows, debris particles, motion blur, depth of field,
instancing, daylight LUT, terrain, raymarched god rays, subdivision, lofting, displacement,
clearcoat, rig poses, body kit, bounced light, shadow quality, water spray, haze, detailed
geometry, ray-traced-style reflections, speed lines, texture detail, anti-aliasing, AO, daylight
IBL, bump maps). Each patch lands in `index.html` only after a before/after render proves it.

To add one yourself: follow `AGENTS_GUIDE.md` — copy the repo, add the key to the `fx` literal +
`CONTROLS` + `KF_DEFS`, keep it deterministic, render a before/after at the same `t`, run
`node tests/run.js`, then update `AGENTS.md` and this table.
