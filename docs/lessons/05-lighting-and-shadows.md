# Lesson 05 — Lighting and shadows

**Prerequisites:** Lesson 04 (materials, PBR, roughness/metalness). **Scope:** why light is the biggest realism lever, the vocabulary of a lighting
setup, the shadow-map failure modes, and the exact CGI Studio fx keys that drive them. **Keys verified against:** `AGENTS.md` (v35.0, 189 fx keys, 37
keyable), `docs/REALISM.md`, `docs/WORLD.md`. At runtime `CGI.describe().fx` is authoritative — read it before trusting any table.

## 1. Why light sells realism

A render is 2D pixels. The brain reconstructs 3D from shading gradients, shadow edges, specular highlights and occlusion — all lighting output, not
geometry output. A perfect mesh under flat ambient reads as plastic; a crude box with a hard key and a soft fill reads as a photograph.

- **Light defines form.** A sphere with no gradient is a disc. The terminator (light-to-shadow boundary) is what tells you the object is round.
- **Shadows ground objects.** No cast shadow and no contact darkening = a floating prop. REALISM.md calls floating props the *number-one giveaway*.
- **Consistency sells it.** Warm key with warm fill, or a sun behind the hero with a shadow falling forward, and the brain rejects the frame before it can say why.

## 2. Key, fill, rim — three-point lighting

| Role | Job | Ratio to key | Placement |
| --- | --- | --- | --- |
| **Key** | Main modelling light; owns the shadow | 1.0 | 30–45° off camera axis, 20–45° above |
| **Fill** | Opens the shadow side so detail survives | 0.2–0.5 | Opposite the key, broad, shadowless |
| **Rim / kicker** | Separates subject from background | 0.6–1.5 | Behind the subject, aimed at camera |

Only the key normally casts a hard shadow; fill stands in for bounce, so it should be shadowless, and rim shadows fall out of frame. The ratio is the
choice: 8:1 is hard noir, 2:1 is overcast daylight.

The arena is exactly this rig (AGENTS.md v35.0): warm key `t3dLight` moved to `(-7, 4.6, -2)` so the hero's shadow crosses the dais, hemisphere sky
fill dimmed 0.55 → 0.32, a separate fill light dimmed 0.35 → 0.20, a cool moon directional fill `t3dMoon` (`DirectionalLight(0x9fc0ff)`, sphere at
`(-34, 26, -62)`), and the rim raised 0.9 → 1.4.

```js
CGI.setFx({ t3dOn: 1, t3dShadows: 1, t3dLight: 1.2, t3dMoon: 1.0, t3dEnv: 0.9 });
CGI.setKey('t3dLight', 0.0, 0.9);   // low key at rest
CGI.setKey('t3dLight', 1.6, 2.4);   // punch on the hit
```

## 3. Motivated light

**Motivated** = the viewer can see, or infer, what emits the light. A modelled, glowing brazier with a matching point light is motivated; a bright
patch on the hero with no source is not. The source need not be in frame — a window-frame shadow, an off-screen warm spill, the moon in the sky all
motivate. What fails is light that contradicts the visible world. Each of the four arena braziers carries a `PointLight`, emissive coal material,
flame planes and an additive shaft cone (WORLD.md): that is why the night arena reads correctly.

## 4. Time of day: colour temperature (Kelvin) and mood

Standard photographic reference points. The engine has no Kelvin input — emulate with light colours, `temperature` / `tint` (−1 … 1, default 0) and
`exposure` (−1 … 1, default 0).

| Source | Kelvin | Reads as |
| --- | --- | --- |
| Candle / ember / brazier | ~1800 K | deep orange, low contrast |
| Tungsten practical | 2700–2900 K | warm amber interior |
| Tungsten studio lamp | 3200 K | warm, clean |
| Golden hour sun | 3000–4000 K | long warm key, soft shadows |
| Noon sun / flash | 5500–5600 K | neutral white |
| Overcast sky | 6500–7500 K | flat, cool, very soft |
| Open shade / blue sky fill | 8000–10000 K | blue shadows |
| Moonlight (stylised) | 9000–12000 K | blue key, desaturated |

Rule: **warm key + cool fill**, or cool key + warm practicals — never warm + warm. The arena pairs warm brazier/key light with the cool `0x9fc0ff`
moon, which is why shadows stay blue and the fire side stays orange.

## 5. Hard vs soft shadows

Penumbra width scales with light size relative to caster distance: a 0.5° sun gives a near-hard edge, a 1 m softbox 2 m from a face a very soft one.
Soft shadows cost more (PCSS or a wide blur) and are the honest look of overcast and indoor light; a `PointLight` shadow is hard by definition. CGI
Studio has no softness slider — `t3dShadows` switches the maps, `t3dQuality` sets their sizes.

## 6. Shadow bias, normal bias, peter-panning, acne

A shadow map is a depth image from the light; comparing scene depth to it is imprecise, hence two knobs.

- **`bias`** — a constant depth offset on the comparison. Too small → **shadow acne** (moiré or stipple banding on lit surfaces, worst where the surface is near-parallel to the light). Too large → **peter-panning**: the shadow detaches from the object's base and the object appears to hover.
- **`normalBias`** — offsets the sample along the surface normal instead of along the light ray, so it does not slide the shadow sideways the way a large `bias` does. Better knob for curved geometry: the arena's brazier point lights ship with `normalBias` (v34.0 notes), and REALISM.md lists the daylight sun as **ortho ±30, bias −0.0006, normalBias 0.05**.

Order of operations: raise `normalBias` first, then `bias` in small steps, then the map size; if the shadow still swims, tighten the orthographic
frustum.

## 7. Shadow map size vs quality

Quality is **texels per metre of shadow frustum**, not pixels. A 2048 map over a 60 m frustum is 34 texels/m — coarser than a 1024 map over 15 m (68
texels/m). Never ask "is 2048 enough"; ask "how much world does the frustum cover".

`t3dQuality` (select `0` low / `1` medium / `2` high, **default 1**) is a pure preset that drives:

| | low (0) | medium (1) | high (2) |
| --- | --- | --- | --- |
| Key shadow map | 512 | 1024 | 2048 |
| First brazier shadow | off | 512 | 1024 |
| Reflector render target | 256 | 256 | 512 |
| Light shafts | off | on | on |
| Moon fill | off | on | on |

It never writes `t3dReflRes` / `t3dShadows` / `t3dVol` / `t3dMoon`, and it wins over `t3dReflRes` for reflection resolution. Cost is real: WORLD.md
notes headless software WebGL runs ~4–5 s per 1280×720 frame with shadows on, ~1 s without — keep casters to the key light plus one brazier.

## 8. Contact shadows

A **contact shadow** is a small soft dark decal where an object meets the floor. It is not derived from the light; it fakes the ambient occlusion a
shadow map cannot resolve at that scale, and it is the cheapest cure for a floating prop. The arena carries a `CircleGeometry(0.48)` radial decal that
follows the human (WORLD.md, v33.0); in 2D, `charShadow` (0–1, default 0) is the flat ground shadow for the composited character. REALISM.md scores
city contact shadows *partial / wave*.

## 9. Ambient, hemisphere light and bounced light (fake GI)

**Ambient** is a constant colour added to every surface — physically wrong (it lights undersides as much as tops) but cheap. **Hemisphere** is the
useful version: a sky colour from above and a ground colour from below, blended by the surface normal, so up-facing surfaces take sky blue and
down-facing ones take warm bounce. The arena's hemisphere light was cut 0.55 → 0.32 in v35.0 precisely to stop the night scene reading flat.
Ambient/hemisphere is the floor of your exposure, never your key.

**Bounced light (fake GI).** Real GI bounces light off the ground into the shadows, tinting them with the ground's colour. WebGL here cannot ray-trace it (REALISM.md: *roadmap*).
The shipped approximation is three things together: hemisphere light (ground colour from below), the environment map (`t3dEnv`), and a fill light —
scored *partial*. The tell that you have not faked it: shadows that are pure black or pure grey while the ground is bright and coloured. A red floor
must tint its own shadows.

## 10. Environment maps / IBL (PMREM, envMapIntensity, t3dEnv)

An **IBL** is a panorama used for specular reflections and diffuse ambient. Rough surfaces need a blurred version, so the map is pre-filtered — the
PMREM step (three.js `PMREMGenerator`). AGENTS.md confirms the scene uses "a PMREM environment map"; each material then scales its contribution with
`envMapIntensity`.

`t3dEnv` (range 0–3, step 0.01, **default 0.9**) scales `envMapIntensity` on stone, bronze, ground, gold, suit and every human material. Two rules:
scale it per time of day — REALISM.md wants 0.3–0.5 in daylight and 0.8–1.1 in the night arena, because daylight already has a sun and sky fill and a
strong IBL there washes the key out, while at night the IBL is most of your visible metal; and re-check metal after an update, since v35.0 multiplied
every `envMats` base by 0.60.

## 11. Fog and haze

Fog is **aerial perspective**: distant surfaces lose contrast and take the fog colour, which gives depth ordering for free. CGI Studio uses `FogExp2`
(density, not linear start/end) with a per-world fog colour. `t3dFog` is range **0–0.06**, step 0.002, **default 0.016** — 0 is clear air, 0.03 thick
haze. REALISM.md's daylight recipe uses 0.004, the night arena 0.016; in the city the density is scaled ×0.25. Fog colour must match the sky or the
horizon seam shows — hence the arena's fogged r 58 hill silhouette ring and the city's far skyline of boxes.

## 12. Volumetric shafts

True god rays are raymarched (REALISM.md: *wave*). The shipped version is additive cone geometry over each brazier: `ConeGeometry(0.85, 3.4, open)`
with a shaft texture, opacity `0.42 × t3dVol` (WORLD.md). `t3dVol` is range **0–1**, default **0.5**. Two rules: a shaft must start at a visible
emitter or it is a mystery cone; and additive geometry cannot be occluded, so a shaft draws straight through a pillar unless you keep it short. The 2D
screen-space equivalent is `rays` (0–1, default 0, luma-thresholded).

## 13. Emissive sources and practical lights

**Emissive** means the material emits colour — coals, flames, rune bands, the portal, the lens glow. An emissive surface is *not* a light: it
illuminates nothing on its own. That is why every brazier also carries a real `PointLight`, and why "practical" lights (a visible lamp in frame that
also lights the set) are the professional answer: a source for the eye and a key for the render at once. Pair emissives with `bloom` (0–1.5, default
0) and `halation` (0–1, default 0); per REALISM.md let bloom touch only pixels that are genuinely bright.

## 14. Lighting keys in CGI Studio — confirmed names and defaults

| Key | Control | Type / range | Default | Notes |
| --- | --- | --- | --- | --- |
| `t3dLight` | Key light | range 0–4, step 0.05 | 1.2 | keyable |
| `t3dMoon` | Moon light | range 0–2, step 0.01 | 1 | cool directional fill; keyable |
| `t3dShadows` | Shadows on/off | check 0/1 | 1 | key 2048 + two brazier point lights 1024; keyable |
| `t3dFog` | Fog density | range 0–0.06, step 0.002 | 0.016 | `FogExp2`; keyable |
| `t3dVol` | Light shafts | range 0–1, step 0.01 | 0.5 | additive cones above the braziers; keyable |
| `t3dEnv` | Environment reflections | range 0–3, step 0.01 | 0.9 | scales `envMapIntensity`; keyable |
| `t3dQuality` | Quality preset | select 0/1/2 | 1 | pure preset, not keyable |
| `bloom` | Bloom | range 0–1.5, step 0.01 | 0 | keyable |
| `halation` | Halation (film glow) | range 0–1, step 0.01 | 0 | keyable |
| `rays` / `streak` | Light rays / anamorphic streak | range 0–1 | 0 | keyable |
| `charShadow` | Ground shadow (2D char) | range 0–1 | 0 | not the 3D scene |
| `t3dRefl` / `t3dWet` / `t3dReflRes` / `t3dReflMode` | Wet-stone mirror | 0–1 / 0–1 / 256·512·1024 / 0·1 | 0.45 / 0.45 / 256 / 0 | `t3dWet` drops stone roughness 0.80 → 0.25 |
| `t3dShake` | Handheld shake | range 0–1, step 0.01 | 0 | keyable |

Also in the docs: `shadowMap.autoUpdate = false` with a single `needsUpdate = true` per frame in `renderThree` (v35.0) — the Reflector's inner pass no
longer re-renders shadow maps, so if an animated caster's shadow lags, that is the mechanism. The 3D renderer uses ACES filmic tone mapping, a PMREM
environment, shadow-casting lights, exponential fog, a gradient sky dome and procedural bump/roughness maps.

**Not confirmed in AGENTS.md v35.0:** `t3dSun` and `t3dWorld` appear in REALISM.md's "Daylight New York (v36 world)" recipe but are absent from the
v35.0 fx table and keyable list. Treat them as v36 keys and confirm with `CGI.describe().fx` before use — `setFx` returns `false` on an unknown key.

```js
// the two reference looks from REALISM.md §1
CGI.setFx({ t3dOn: 1, t3dWorld: 1, chReal: 0, t3dQuality: 1, t3dSun: 1, t3dLight: 1.2,   // daylight
  t3dShadows: 1, t3dFog: 0.004, t3dEnv: 0.4, bloom: 0.14, halation: 0.12, streak: 0.08, rays: 0.1,
  vignette: 0.3, grain: 0.06, sharpen: 0.3, contrast: 0.08, saturation: 0.08, temperature: 0.03,
  exposure: -0.1, letterbox: 0, physOn: 0 });
CGI.setFx({ t3dOn: 1, t3dWorld: 0, chReal: 1, t3dQuality: 1, t3dLight: 1.2, t3dMoon: 1,   // night arena
  t3dFog: 0.016, t3dVol: 0.5, t3dShadows: 1, t3dRefl: 0.45, t3dWet: 0.45, t3dEnv: 0.9,
  t3dReflMode: 0, bloom: 0.22, halation: 0.22, vignette: 0.2, grain: 0.05, sharpen: 0.3,
  letterbox: 0, physOn: 0 });
```

## 15. Daylight vs night look

| Aspect | Daylight | Night arena |
| --- | --- | --- |
| Key | Sun, 5500–5600 K, high, near-hard | Warm brazier/key, low, directional |
| Fill | Sky / hemisphere, cool, strong | Hemisphere 0.32, fill 0.20 (v35.0) |
| Rim | Often unnecessary — sky separates | Raised to 1.4; the subject must separate |
| `t3dEnv` | 0.3–0.5 | 0.8–1.1 |
| `t3dFog` | 0.004 | 0.016 |
| `t3dVol` | off / minimal | 0.5 over the braziers |
| Shadows | Short, hard, one direction | Long, pooled from 4 braziers + moon |
| Reflections | Sky in every glossy surface | Wet-stone mirror (`t3dRefl` 0.45) is the hero |
| Bloom / halation | 0.14 / 0.12 | 0.22 / 0.22 (fire, runes) |
| Gate: mean luma | 70–110 | 55–95 |
| Gate: contrast (luma std) | 45–70 | 45–70 |

## 16. The 5 lighting mistakes that make a render look CG

1. **Ambient used as key.** Everything evenly lit: no direction, no terminator, no shadow. Fix: kill ambient/hemisphere until the frame goes dark, then add one key.
2. **Missing or mismatched shadow.** Props float, or the shadow points the wrong way, or it is soft while the key is a bare point light. Fix: every caster gets a shadow or a contact decal, and the shadow direction must agree with the key's screen position.
3. **Shadow-map artefacts left in.** Acne stipple on the ground, or a shadow detached from the object's base (peter-panning from an over-large bias). Fix: `normalBias` up, `bias` up in tiny steps, then `t3dQuality` up, then tighten the frustum.
4. **Flat, unmotivated fill — or none.** Shadow side pure black (no bounce, low `t3dEnv`), or a mystery bright patch with no source. Fix: hemisphere + `t3dEnv` for bounce, and make every light traceable to something in frame or implied.
5. **Glow everywhere.** Bloom/halation on mid-tones, fog so thick nothing has contrast, a shaft cone with no emitter. Fix: bloom only above the luma threshold, fog only for depth, shafts only over a visible flame.

---

## Teach-back: 5 things to remember

1. **One key, one fill, one rim** — and the key is the only light that normally casts a shadow. You are choosing a ratio, not a brightness.
2. **Shadows ground, light models.** A floating prop is a lighting bug, not a geometry bug; contact shadows are the cheap fix.
3. **Bias vs normalBias.** Too little bias = acne; too much = peter-panning. Prefer `normalBias`. Shadow quality is texels per metre of frustum, not map pixels.
4. **Match the environment to the hour.** `t3dEnv` 0.3–0.5 by day, 0.8–1.1 at night; `t3dFog` 0.004 by day, 0.016 at night; warm key against cool fill, never warm against warm.
5. **Everything must be motivated.** Emissive is not a light; every glow needs a source, and every source needs a reason to be in frame.

## Exercise

Prove the two looks with numbers, not vibes.

1. `CGI.setFx({ t3dOn: 1, t3dShadows: 1, t3dQuality: 1 })`, then `await CGI.renderAt(0.0)` and `CGI.snapshot()`. Measure mean luma and luma std in Python (PIL + numpy) and record them.
2. Apply the night-arena recipe from §14 verbatim and re-measure. Target mean luma 55–95, std 45–70. If you are out of band, fix it with `t3dLight` / `t3dEnv` / `exposure` only.
3. **Artefact sweep.** Capture `t3dQuality` 0, 1 and 2, plus `t3dShadows` 0 vs 1 at quality 2. Note at which quality the ground shows acne or the hero's shadow detaches.
4. **Bias intuition.** REALISM.md states the daylight sun as ortho ±30, bias −0.0006, normalBias 0.05. In three sentences: why can a bias be negative, and what would break if `normalBias` were raised to 0.5? (There is no fx key for these two numbers — they are shader constants.)
5. **Motivation test.** Compare `t3dVol` 0 vs 1, then `t3dMoon` 0 vs 2. Which change breaks motivation, and why?
6. **Keyframe it.** Ramp `t3dLight` 0.9 → 2.4 across 1.6 s and `t3dShake` 0.6 → 0.05 over the same span with `CGI.setKey`; render at `t = 0.8` twice and confirm the frames are identical (determinism gate). Then report four numbers per look (mean luma, luma std, % pixels ≥ 250, p1) and one sentence naming which key you changed and why.
