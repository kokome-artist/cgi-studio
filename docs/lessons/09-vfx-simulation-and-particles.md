# Lesson 09 — VFX simulation, particles and practical effects

Checked against `index.html` and `AGENTS.md` of CGI Studio (the local checkout is v36-era: 209 fx keys, 4 of them the power-VFX keys). Every quoted name is a real key or method.

## 1. What a VFX element is

A VFX element is **one thing added to a plate that was not photographed there**, plus the light it throws back on what *was* photographed. Two families:

- **Practical (in-camera)** — real smoke, real pyro, a real spark rig, a real light with a real beam, a flare that came out of the glass. The camera and the light are physically coupled: the fire really lights the actor's face.
- **CG (digital)** — particles, sprites, meshes, shaders composited afterwards. Cheap, repeatable, scrubbable, and always at risk of looking *pasted on* because that coupling is missing.

The most common failure of a CG element is not its shape — it is that **it emits no light and receives none**. Fire with no point light on the ground beside it reads as a sticker; a spark burst with no flash frame reads as confetti. CGI Studio makes the coupling explicit: each brazier flame sprite owns a `PointLight` (`0xff8a3c`, intensity `3.0`, distance `16`, decay `1.6`), and the heat-vision beam drives a `PointLight` of intensity `16 * heat`.

A CG element also needs **three lives**: birth (spawn), life (forces + fade), death (recycle). If you cannot answer "where does each particle start, what moves it, when does it disappear", you have a texture, not a simulation.

## 2. Particle systems

**Emitter** — the shape and rate that creates particles: point (spark from a weld), cone (jet), disc (ring of dust), line (a weld seam), volume (smoke filling a room). `makePart()` in `index.html` is a literal emitter table: sparks (`particles: 1`) spawn across the lower-centre of the frame over 80% of the width with `vy` between `-80` and `-340`; rain (`3`) spawns full-frame with `vy` 900–1400; snow (`4`) drifts at 40–100.

**Lifetime** — each particle has `life`, decremented per frame; at 0 it is *recycled*, not deleted. In the 2D system `life` is also the alpha multiplier: `alpha = life * (kind === 1 ? 0.9 : 0.65)`. Stagger births and deaths so the effect never pops on or off as one block.

**Forces** — velocity is integrated per frame and gravity added: `if (F.particles === 1){ p.vy += 260*dt; p.life -= dt*0.55 }`. Rain/snow get none and wrap instead: `if (p.y > H + 10){ p.y = -10; p.x = random }`. Add drag, wind, turbulence (cheap sine or value-noise) and buoyancy for smoke.

**Sprites** — never a hard circle. Every particle here is a canvas radial gradient: opaque white centre, mid colour, fully transparent outer stop. The 3D embers and dust reuse one 32×32 `emberTex` (`white → rgba(255,210,140,.85) → rgba(255,140,40,0)`); the flame planes use a 128×128 `flameTex` on the same ramp shifted orange. The gradient edge *is* the softness — there is no anti-aliasing pass.

**Additive vs alpha** — the choice decides the physics of the image:

| | additive (`'lighter'` / `THREE.AdditiveBlending`) | alpha blend |
|---|---|---|
| result | `dst + src`, exceeds 1.0, clips to white | `mix(dst, src, a)` |
| reads as | light: sparks, embers, fire, glow, beams, shafts | matter: smoke, dust, fog, debris |
| overlap | *brighter* — density reads as energy | *thicker* — density reads as opacity |
| depth | usually `depthWrite: false`, `renderOrder` set by hand | often writes depth |

CGI Studio's 2D particles and the flare both use `'lighter'`. Every 3D VFX material (`vfxBeam`, `vfxGlow`, `vfxRing`, `vfxFlash`, `vfxTrail`, `flameMat`, the shaft cones, embers, dust) is `AdditiveBlending` with `depthWrite: false` and `fog: false` — which is why a flame never looks fogged at distance: additive elements ignore fog and stay hot.

**Overdraw cost** — the number that kills particle work in a software renderer. Additive sprites do not write depth, so *every* overlapping sprite shades its full screen area again. Cost scales with **screen area covered × layers stacked**, not with particle count: ten 300 px smoke cards cost far more than 5000 4 px sparks. The 2D system is worst — each particle calls `createRadialGradient` and `arc`/`fill` per frame on the CPU, so 60 sprites is fine and 220 (the `particleDensity` maximum) at large radius is not. Shrink the radius before you raise the count.

## 3. Deterministic seeding — so re-renders match

A shot gets rendered many times: preview, fix, export, re-export. If the smoke uses `Math.random()`, every render is a different shot and nothing can be compared. Realism's own gate: *the look is the same on two consecutive renders at the same `t`*.

1. **Seed the layout once, derive the animation from `t`.** The arena embers are the model. 320 positions are built at startup from `wrnd` (an LCG: `wseed = (wseed*1664525 + 1013904223) >>> 0`) into `emberBase = [{x, z, y0, v, ph}]`. Each frame the position is a **pure function of `t`**: `y = (y0 + t*v) % 10`, `x = e.x + sin(t*0.6 + ph)*0.9`. No state, no integration, no drift — scrub to `t = 4.2` today or next week and the ember is in the same place.
2. **Never integrate a live pool you may re-render.** A `dt`-stepped pool only reproduces if the `dt` history is identical. Closed-form beats accurate.
3. **Know what is not seeded.** The 2D `particles` overlay is built with `Math.random()` in `makePart()` and stepped by `dt`; the CPU fallback's grain and glitch passes use `Math.random()` too. The WebGL2 shader path is deterministic instead — its grain is `hash(uv * uRes + uT * 60.0)`, a function of pixel and time. So for a frame-accurate export prefer the GL path and the 3D emitters; treat the 2D particle overlay as a live-preview tool.
4. **Seed sound the same way.** A cue's noise is seeded from its `seed`, its `type` and its position in the list, so re-rendering a cue list always gives the same audio. Give a VFX cue an explicit `seed`.
5. **Determinism is per-feature, not global.** The human's clip pose was made a pure function of `t` (`action.time = t * t3dClipSpeed`) in v33 for exactly this reason; `t3dShake` is deterministic noise in `renderThree` read from the effective fx. Assume nothing — check.

## 4. Shockwaves

A shockwave is **a ring that expands and fades in the same instant** — the cheapest way to sell an impact. Three parts: the ring (additive sprite, usually a flattened quad on the ground), the displacement (camera shake + flash), the air disturbance (dust, debris, or refraction). `fxShock` (0–1, keyable) is a template:

```js
vf.ring.position.set(E.ch3X, 0.05, E.ch3Z);                        // flat on the floor at the Hulk's feet
vf.ring.scale.setScalar(3.0 + shock * 11);                          // 3 m → 14 m as the value goes 0 → 1
vf.ring.material.opacity = Math.max(0, 1 - shock) * 0.7 + 0.05;     // fades as it grows
```

There is **no clock in the effect**: the fx value *is* the animation parameter, so all timing comes from your keyframes. `setKey('fxShock', t0, 0)` then `setKey('fxShock', t0 + 0.35, 1, 'ease')` — it snaps out fast and decelerates, because real shock fronts decelerate hard. Pair it with a decaying `t3dShake` (Realism suggests 0.3–0.8 decaying to 0.05) and a `thud` or `explosion` cue. The ring sprite is a 256×256 canvas radial gradient with an *empty* centre (stops at 0, 0.55, 0.8, 1) — that hole is what makes it a ring and not a blob. Getting the hole right matters more than the colour.

## 5. Debris, dust, smoke and fire

**Debris** — particles with gravity, bounce and a *chunky* sprite. Fewer, larger, faster than dust; alpha or opaque, because it is matter. Its job is to give the impact a direction and a mass.

**Dust** — slow, large, low-alpha, alpha-blended, long-lived. The arena dust is 160 `Points`, `size 0.022`, `opacity 0.4`, additive, seeded in a ring of radius 0.6–5.8 m around the dais, animated by rotating the whole cloud: `T.dust.rotation.y = t * 0.02`. Rotating the parent gives drift with zero per-particle work. Dust does two jobs no shader can: it reveals a light beam, and it gives a flat floor depth.

**Smoke** — the opposite of a spark: many overlapping soft alpha sprites, each fading in as it spawns and out as it dies, rising, expanding, lit by the scene rather than by its own colour. Smoke reads as a *volume*, and that comes from layering, not from one big texture.

**Fire** is faked, not simulated. The arena braziers are two crossed additive `PlaneGeometry(0.62, 0.95)` quads (`flameMat`, `flameTex`), a glowing coal sphere (`emissiveIntensity 2.6`), a flickering point light and a shaft cone. Flicker is one sine of time plus a per-brazier seed:

```js
const k = 0.75 + 0.25 * Math.sin(t * 9 + b.seed * 2.1);
b.flame.scale.set(1, k, 1);
b.flame2.scale.set(1, 0.9 + 0.2 * Math.sin(t * 7.3 + b.seed * 1.7), 1);
b.light.intensity = (2.0 + k * 1.2) * 1.5;
```

Two frequencies on two planes, a light that follows one of them, and seeds that keep the four braziers out of phase. That is the whole recipe.

## 6. Sparks

The cheapest expensive-looking element: tiny, additive, high-velocity, short-lived, with gravity and a hot core. **Colour ramps by age**, not per particle — white-hot core → yellow → orange → red → gone (the 2D system gets this from the `hue: 30` field plus the `life`-driven alpha; a shader would lerp a ramp). **Direction matters more than count** — a grind throws a fan, an arc throws a spray along the weld, and `particles: 1` already biases upward (`vy` negative, gravity `+260/s²` pulling them back). **A flash frame sells the burst**: 1–2 frames of a bright additive quad at the contact point, then nothing — that is what `fxFlash` is. And **streaks beat dots**: real sparks are motion-blurred, so a stretched quad or a short trail reads far more like a spark than a round dot.

## 7. Light shafts, volumetrics and raymarching

A light shaft (god ray, volumetric beam) is *the visible path of light through haze*. Three ways, in increasing cost:

1. **A geometry cone with an additive gradient** — what CGI Studio does. Each brazier gets an open-ended `ConeGeometry(0.85, 3.4, 18, 1, true)` with `shaftTex`: a vertical gradient transparent at both ends, brightest at 35%, plus a horizontal `destination-out` gradient so the sides fade. Opacity is `0.42 * qualityShafts * t3dVol`, and the cone spins: `sh.rotation.y = t * 0.15 + i * 0.8`. A lie, but a convincing one, and it costs two triangles.
2. **Screen-space radial blur of the bright pass** — the `rays` key (0–1): twelve taps marching from the pixel toward frame centre over the bright-pass texture, `col += acc/wr * uRays * 2.4`. Cheap and screen-aligned, but it *always* originates at the centre of the frame, so it only reads correctly when the light is roughly centred.
3. **Raymarched volumetrics** — march the view ray through a density field, sampling the shadow map at each step. The real thing, and `docs/REALISM.md` lists raymarching and "raymarched god rays" as *wave/roadmap*, not shipped.

`t3dVol` (0–1, default 0.5) is the arena shaft key; `t3dQuality: 0` turns shafts off entirely (`T.qShafts = 0` sets every shaft `visible = false`).

There is no true volume in this codebase: the "volumes" are **layers of additive sprites** (shaft cones, flame planes, embers, dust) plus **fog** (`t3dFog`, a `FogExp2` density — 0 clear air, 0.03 thick haze), which is the cheapest depth cue on the list and does most of the atmospheric work.

The cost model of a raymarcher is `pixels × steps × (density fetch + shadow fetch)`: 1280×720 at 32 steps is 29 million samples per frame on the CPU — a slideshow. Mitigations that work here: render the volume to a **quarter-resolution buffer** and upsample additively; use **few steps + jitter** and let the additive blend hide the banding; **gate the pass on a threshold** (`if (uRays > 0.001)`) so a zero key costs nothing — every effect in CGI Studio's shader is guarded this way, copy the pattern; and prefer a **3D texture to procedural noise per sample**, since noise evaluation is the expensive part.

## 8. Screen-space effects

Post passes on the finished frame. In CGI Studio they are one WebGL2 fragment shader (`GL_FRAG`) run in stages, with a Canvas 2D fallback of per-pixel loops. All are fx keys, all keyable, all free at 0.

| Key | Range | What the shader does |
|---|---|---|
| `bloom` | 0–1.5 | adds the blurred bright pass (`uTex2`) back over the image |
| `halation` | 0–1 | bright pass tinted `vec3(1.0, 0.40, 0.20)` — warm film glow around highlights |
| `streak` | 0–1 | 21-tap horizontal blur of the bright pass, tinted `vec3(0.50, 0.72, 1.0)`, ×2.2 — anamorphic flare |
| `rays` | 0–1 | 12-tap radial march toward frame centre, ×2.4 |
| `ca` | 0–1 | chromatic aberration: red at `uv + d*amt`, blue at `uv - d*amt`, `amt = ca*0.03` |
| `distort` | 0–1 | barrel: `uv += cc * dot(cc,cc) * distort * 0.9` |
| `glitch` | 0–1 | per-row shift from `sin(row*0.11 + t*9)` plus `hash(row, floor(t*24))`, ×0.07 |
| `pixelate` | 0–40 | quantises `uv` to blocks of `pixelate` pixels (only above 1.5) |
| `edge` | 0–2 | luma-gradient outline added back |
| `sharpen` | 0–1 | 4-neighbour unsharp mask, ×1.6 |
| `scanlines` | 0–1 | every third row darkened by `1 - scanlines*0.75` |
| `grain` | 0–1 | `hash(uv*uRes + uT*60) - 0.5`, ×0.28 (GL path; the CPU fallback uses `Math.random`) |
| `vignette` | 0–1 | radial falloff outside r 0.35, pow 1.8 |
| `trail` | 0–0.95 | **not a shader pass** — feedback: the previous output is drawn back at `alpha = min(0.93, trail*0.9)`, cleared when `t` goes backwards |

Two rules follow from the code:

- **Bloom-type effects are thresholded.** Stage 2 is a bright pass: `luma > 0.5 ? (c-0.5)*2 : 0`. So `bloom`, `halation`, `streak` and `rays` only respond to pixels brighter than mid-grey. Adding bloom to a flat, dim frame does nothing but lift the whole image — you must first have something bright (an emissive coal, a beam, a specular hit) for it to feed on. Hence Realism's rule: *bloom only on the pixels that are actually bright*.
- **`trail` is a feedback loop with a cost and a memory.** It needs a full-size offscreen canvas, it smears *everything* including overlays, and it resets on a backwards seek — so do not combine it with scrubbing.

`flare` (0–1) is not in that shader. It is drawn in `drawOverlays` on the 2D canvas *after* the grade: one radial gradient at `(0.72W, 0.22H)`, radius `0.55H`, `'lighter'`, alpha `0.85*flare` at the core and `0.35*flare` at 25%. It is a fixed-position screen glow that does not track a light, so it only works when the bright source is upper-right. The 2D `particles` overlay is drawn in the same pass — which means **the 2D particles and the flare sit above the grade and receive no bloom, grain or vignette**, while the 3D embers, flames and shafts are inside the scene and do.

## 9. The power VFX in CGI Studio

Names confirmed in `index.html` (`const fx = {…}`, `KF_DEFS`, and the `CONTROLS` group titled **"Heroes & powers"**). All four are `range` 0–1, step 0.01, default 0, and all four are **keyable** — they are in `KF_DEFS`, so `CGI.setKey('fxHeat', t, 1)` works. They are *not* in the "VFX" control group; that group holds the 20 screen/grade keys (`bloom`, `halation`, `streak`, `rays`, `ca`, `distort`, `glitch`, `pixelate`, …).

| Key | Label | Driven object | Behaviour |
|---|---|---|---|
| `fxHeat` | Heat vision | `vfxBeam` + `vfxGlow` + `vfxLight` | Beam is `CylinderGeometry(0.03, 0.08, 1, 12, 1, true)` along +Z, `scale.z = 18 * heat`, `opacity = 0.85 * heat`, anchored on hero 2's head bone and rotated by `ch2Yaw`. Glow is a camera-facing quad, `scale = 0.5 + heat`. Light `16 * heat`. |
| `fxShock` | Shockwave | `vfxRing` | Flat additive ring on the floor at the Hulk's feet, `scale = 3.0 + shock*11`, `opacity = max(0, 1-shock)*0.7 + 0.05`. |
| `fxFlash` | Impact flash | `vfxFlash` | Camera-facing additive quad at `(ch3X, 1.9 + ch3Y, ch3Z)`, `scale = 0.8 + flash*2.4`, `opacity = min(1, flash*1.2)`. |
| `fxTrail` | Flight trail | `vfxTrail` | A `0.5 × 3` additive plane placed 1.6 m *behind* hero 2 along `ch2Yaw`, `scale.z = 0.6 + trail*2`, `opacity = 0.5 * trail`. |

Everything lives in one `THREE.Group` named `vfx` added to the scene, holding `vfxBeam`, `vfxGlow`, `vfxRing`, `vfxFlash`, `vfxTrail` and `vfxLight` (a `PointLight` at `0xff5a30`, distance 12, decay 2). Each child is `visible = false` until its value passes `0.002`, and `renderOrder` is set by hand (8 ring/trail, 9 beam/glow, 10 flash) so the additive stack composites in a fixed order.

**Gating you must know:** each effect only draws if its hero is on — `fxHeat` and `fxTrail` need `ch2On` (hero 2, Superman); `fxShock` and `fxFlash` need `ch3On` (hero 3, Hulk). Set the key and see nothing? Check the hero first. Since the value *is* the animation, a hit is written entirely with keyframes:

```js
CGI.setKey('fxFlash', 2.00, 0, 'hold');
CGI.setKey('fxFlash', 2.02, 1, 'linear');   // 1–2 frames to full
CGI.setKey('fxFlash', 2.16, 0, 'ease');     // decay over ~4 frames
CGI.setKey('fxShock', 2.00, 0, 'linear');
CGI.setKey('fxShock', 2.35, 1, 'ease');
```

**The arena's own effects** (always on, no key of their own except `t3dVol` / `t3dQuality`):

- **Embers** — 320 additive `Points`, `size 0.05`, `opacity 0.85`, `frustumCulled = false`, positions recomputed each frame from the seeded `emberBase` as a pure function of `t` (§3).
- **Dust** — 160 additive `Points`, `size 0.022`, `opacity 0.4`, seeded in a ring around the dais, drifting by rotating the cloud at `t * 0.02`. Hidden in the New York world.
- **Light shafts** — four additive cones above the braziers, opacity `0.42 * qShafts * t3dVol`, spinning at `t*0.15`.
- **Flames** — crossed additive planes plus flicker (§5).

**2D particles** — `particles` is a select: `0 = none, 1 = sparks, 2 = dust, 3 = rain, 4 = snow`; `particleDensity` is 10–220 (default 60) and is literally the pool size (`while (parts.length < F.particleDensity) parts.push(makePart(W,H))`). Drawn with `globalCompositeOperation = 'lighter'` as per-particle radial gradients. Per §3 it is `Math.random()`-driven and `dt`-stepped, so it is not reproducible frame for frame, and it sits above the grade. **Flare** is the `flare` key (0–1), the fixed-position screen glow of §8.

## 10. Timing a VFX hit to a sound cue

The ear runs 3–5 frames ahead of the eye on impact. Two workable conventions:

- **Sound leads by 1–2 frames**, so the transient and the flash land together perceptually. The built-in auto-scorer does exactly this: `sfxAuto()` adds a `whoosh` at `kf.t - 0.35` for every `zoom` / `exposure` / `glitch` / `shake` keyframe, and a `drumHit` on every detected beat.
- **The flash is the loudest frame.** `fxFlash` reaching 1 is the frame the transient sits on; the ring, debris and rumble tail follow over the next 5–20 frames.

A repeatable recipe, times in seconds:

```js
const T0 = 2.00;                                   // the contact frame
CGI.setKey('fxFlash', T0, 0, 'hold');
CGI.setKey('fxFlash', T0 + 0.02, 1, 'linear');      // peak 1 frame later
CGI.setKey('fxFlash', T0 + 0.16, 0, 'ease');
CGI.setKey('fxShock', T0, 0, 'linear');
CGI.setKey('fxShock', T0 + 0.35, 1, 'ease');
CGI.sfxAdd('explosion', T0 - 0.03, { gain: -2, pan: 0.1, p: { size: 0.7, tail: 0.55 } });
CGI.sfxAdd('thud',      T0,        { gain: -4, p: { weight: 0.7 } });
CGI.sfxAdd('whoosh',    T0 - 0.30, { gain: -12, p: { bright: 0.6, sweep: 0.8 } });
```

Rules that follow: **read the beat grid first** — `CGI.getBeats()` returns detected beat times, so put `T0` on a beat instead of fighting it. **Set `beatSync`** (1 flash, 2 zoom punch, 3 glitch) and the editor applies a decaying envelope `exp(-(t-b)*13) * beatStrength` on every beat for you. **One impact, one transient** — two overlapping explosions read as mush; stagger them 0.15–0.25 s. **Check the mix**: Realism's gate is peak ≤ −1 dBFS, mean around −20 dB, tuned with `sfxMaster` (−24…12 dB) and each cue's `gain`. Verify by rendering rather than by watching the live loop: `await CGI.renderAt(T0)`, snapshot, then `renderAt(T0 + 0.2)` and confirm the ring grew while the flash went.

## 11. Keeping it cheap in software WebGL

There is no GPU in the common case, and `exportVideo()` is a real-time `MediaRecorder` capture — a slow frame is a *dropped* frame, not a slow render. Budget accordingly:

1. **Resolution first.** `CGI.setPreviewScale(s)` (0.25–1), `CGI.setOutput(w, h)` (min 64 px). Halving each axis is a 4× saving on every per-pixel pass. 720p is the documented safe default; 1080p is slow with a heavy stack. `exportVideo({ scale: 0.5 })` is the sanctioned fast pass.
2. **`t3dQuality` is a preset, not a slider.** 0 low / 1 medium (the v34.0 look) / 2 high sets the key shadow map to 512/1024/2048, the first brazier's shadow off/512/1024, the Reflector target to 256/256/512, shafts off/on/on, the moon fill off/on/on. For anything you render ten times, start at 0.
3. **Shadows are the other per-pixel tax.** `shadowMap.autoUpdate = false` with a single `needsUpdate = true` per frame — v35's fix, so the Reflector's inner pass no longer re-renders shadow maps. `t3dShadows: 0` is a legitimate look choice for a smoke-heavy shot where nothing reads shadows.
4. **Zero is free.** Every shader branch is guarded (`if (uStreak > 0.001)`, `if (uBloom > 0.001)`), so a key left at 0 costs nothing and six passes at 0.5 do not. Turn off what the shot does not need before you tune what it does.
5. **Prefer the 3D emitters to the 2D overlay** for anything long or repeated: the ember/dust `Points` update is a tight loop over a `Float32Array` with no per-particle canvas calls, and it is deterministic.
6. **`trail` and `particles` are the two traps** — a full-size canvas copy every frame, and per-particle gradient construction. Both are the most expensive things in the editor per unit of visible effect.
7. **For a frame-accurate deliverable, render offline.** Loop `await CGI.renderAt(t)`, grab `snapshot()`/`toDataURL()` per frame, mux with ffmpeg. `renderAt` is async, seeks, draws and leaves the renderer frozen (`CGI.freeze(false)` to hand the loop back). `exportFrames()` gives a zip but always renders at full size and defaults to JPEG, not PNG.
8. **The GL path is the fast path.** `CGI.setEngine('gl' | 'cpu')` picks WebGL2 or the Canvas 2D loops; the 2D fallback is per-pixel CPU work and should be treated as compatibility mode only.

## Teach-back: 5 things to remember

1. **A VFX element is light, not a sticker.** Practical or CG, if it emits no light and receives none it reads as pasted on. The brazier flame's `PointLight` and the beam's `PointLight` are not decoration.
2. **Additive is light, alpha is matter.** Additive sums toward white and gets *brighter* where it overlaps (sparks, fire, shafts, beams); alpha blend gets *thicker* (smoke, dust, debris). Choose by what the thing physically is.
3. **Overdraw, not particle count, is the cost.** `depthWrite: false` additive sprites re-shade their whole screen area for every layer; ten big smoke cards cost more than five thousand small sparks.
4. **Determinism is designed in, not discovered.** Seed the layout once and make each frame a pure function of `t` (the ember formula) — never a `dt`-integrated pool with `Math.random()`, which is exactly why the 2D `particles` overlay cannot be re-rendered identically.
5. **Timing lives in the keyframes and the cue list, not in the effect.** `fxFlash`/`fxShock` have no clock — the fx value *is* the parameter. Write the impact as keys (flash to 1 in 1–2 frames, ring 0→1 over ~0.35 s eased out), put the sound 1–2 frames early, and verify with `renderAt`.

## Exercise

Build a 3-second "impact on the arena dais" shot in CGI Studio, end to end. **Setup.** Night arena (`t3dOn: 1, t3dWorld: 0, t3dQuality: 1`), hero 3 on (`ch3On: 1, ch3X: 0, ch3Z: 0`), `physOn: 0`, `letterbox: 1`. Grade it: `bloom: 0.22, halation: 0.22, vignette: 0.2, grain: 0.05, sharpen: 0.3, contrast: 0.08`.

**Part A — the hit, at `T0 = 1.6 s`.**
1. Key `fxFlash` 0 → 1 in 0.02 s, back to 0 over 0.14 s (ease).
2. Key `fxShock` 0 → 1 over 0.35 s with an ease-out; confirm the ring grows *and* fades (the opacity formula does the fade, so a ring that stays bright means your keys are wrong).
3. Add a decaying `t3dShake` peak (try 0.6 at `T0`, 0.05 by `T0 + 0.5`).
4. Add cues: `explosion` at `T0 - 0.03`, `thud` at `T0`, `whoosh` at `T0 - 0.30`; set `sfxMaster: -2`.
5. If a clip is loaded, read `CGI.getBeats()` first and move `T0` onto the nearest beat.

**Part B — make it cheap and repeatable.**
6. Render `await CGI.renderAt(1.6)` and again at `1.62`; snapshot both. Confirm the flash is at full and the ring is small. Then render `renderAt(1.6)` a *second* time and diff the two PNGs — they must be identical. If they are not, find which element is not seeded.
7. Now set `particles: 1, particleDensity: 120` and repeat step 6. Predict the result, then check it, and explain it in one sentence (hint: §3, item 3).
8. Drop `t3dQuality` to 0 and `setPreviewScale(0.5)`; re-render the two frames and note the difference in the shafts and the reflections.

**Part C — write it up.**
9. Answer in three sentences each: (a) why the flash reads as an impact though it is one quad; (b) which of your elements would survive on a machine with no GPU, and why; (c) where the light coupling is in your shot — which element lights what.
10. Bonus: replace `fxShock` with a hand-built ring of your own (an additive quad you key in scale and opacity). It should take two keys and read no worse. If it reads worse, say which detail you lost — the empty centre, the additive blend, the flat-on-floor rotation, or the `renderOrder`.
