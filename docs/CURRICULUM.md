# CURRICULUM — teaching video editing, VFX and CGI from this repo

Eleven lessons, ~2,450 lines, written so that an AI agent (or a person) can go from "what is a
plate?" to driving CGI Studio to a graded, mixed, delivered clip. Each lesson is grounded in the
real keys and methods of this editor, ends with **Teach-back: 5 things to remember** and an
**Exercise** you can run in the editor.

Read them in order the first time. After that, jump by topic.

| # | Lesson | What you learn |
| --- | --- | --- |
| 01 | [The pipeline and its language](lessons/01-pipeline-and-language.md) | plate → edit → VFX → grade → sound → delivery; the vocabulary (shot, take, plate, comp, matte, keyframe, timeline, fps, timecode, LUT, alpha); 24/25/30 fps arithmetic; shot sizes; the working loop |
| 02 | [Colour and image science](lessons/02-colour-and-image-science.md) | RGB and luma, Kelvin, bit depth, sRGB / linear / ACES, gamma, tone mapping, exposure and clipping, dynamic range, contrast, saturation, white balance, lift/gamma/gain, LUTs, judging a frame by numbers |
| 03 | [Compositing](lessons/03-compositing.md) | layers and stacking, alpha and premultiply, blend modes, masks and mattes, green-screen keying, roto / tracking / stabilisation (what exists, what doesn't), colour matching, render order, the 2D post chain |
| 04 | [Camera, optics and motion](lessons/04-camera-optics-motion.md) | focal length and FOV, aperture / DOF / bokeh, shutter and motion blur, lens distortion, CA, flare, vignette, grain; camera placement language; camera keys, easing, `cameraMove` presets |
| 05 | [Lighting and shadows](lessons/05-lighting-and-shadows.md) | key/fill/rim, motivated light, time-of-day colour, hard vs soft shadows, bias and acne, shadow-map size, contact shadows, ambient and bounce, IBL / `t3dEnv`, fog, shafts, emissive lights |
| 06 | [Materials, textures and PBR](lessons/06-materials-textures-pbr.md) | albedo / roughness / metalness / normal / AO / emissive / clearcoat, UVs, tiling and texel density, procedural vs image textures, normal maps, filtering, colour space of maps, the editor's materials |
| 07 | [3D geometry and real-time rendering](lessons/07-geometry-and-rendering.md) | meshes, normals, UVs, the scene graph, primitives, subdivision, displacement, instancing, draw calls, culling, the render pipeline, shadow maps, transparency and render order, the frame budget |
| 08 | [Animation, rigging and physics](lessons/08-animation-rigging-physics.md) | keyframes and easing, curves, loops, skeleton / skinning / FK / IK, clips and cross-fades, the 53-bone human, ragdoll and rigid bodies, constraints, damping, restitution, collision filters, staging a beat |
| 09 | [VFX simulation and particles](lessons/09-vfx-simulation-and-particles.md) | practical vs CG, emitters and lifetimes, additive vs alpha and overdraw, deterministic seeding, shockwaves, debris, dust, sparks, light shafts, screen-space effects, the power VFX and their gotchas |
| 10 | [Editing and storytelling](lessons/10-editing-and-storytelling.md) | the edit as story, cut on action, J/L cuts, match cuts, continuity, the 180° rule, pacing, the establishing → build → impact → aftermath shape, a worked 12 s timeline |
| 11 | [Sound design and delivery](lessons/11-sound-and-delivery.md) | ambience / foley / SFX / music, layering, EQ, dBFS and LUFS targets, sync, the 21 CGISfx generators, codecs, CRF, yuv420p, faststart, muxing, QC with ffmpeg, the export paths |

---

## How to study with this repo

1. Read `README.md` (5 min), then lesson 01, then `AGENTS.md` (the API contract).
2. Do the exercise at the end of each lesson **in the editor** — an exercise you did not run is not
   learned. `examples/shot.js` and `examples/fight.js` are complete worked shots.
3. Keep `docs/REALISM.md` open when a brief says "realistic": it maps 30 techniques to the keys
   and the quality gates.
4. Keep `docs/AI_PLAYBOOK.md` (the working loop) and `docs/COOKBOOK.md` (recipes) next to you.
5. Run `node tests/run.js` after any change to the editor.

## Note on the v36 keys

The lessons were written against `AGENTS.md` at v35.0, so a few things are flagged in them as
"not stated" or "unconfirmed": the daylight New York world (`t3dWorld`, `t3dSun`), the two hero
clones (`ch2*` Superman, `ch3*` Hulk, built with SkeletonUtils from `models/human.glb`), and the
power VFX (`fxHeat`, `fxShock`, `fxFlash`, `fxTrail`). They **do exist** in `index.html` (v36.0) —
confirm any key at runtime with `CGI.describe().fx` or `CGI.getFx()`.

See also `docs/FILM_SCHOOL.md` — 10 chapters on the craft itself (cinematography, lighting, colour, editing, storytelling, VFX pipeline, CGI rendering theory, animation, sound, the short-film handbook).

When you make something better, write it back: `training/README.md` — one JSON record, scored by `scripts/score.mjs`, pushed by `scripts/contribute.mjs`, gated by CI.

For voice and sound, see `docs/AUDIO_LAB.md`, `docs/EMOTION_WRITING.md`, `docs/COMEDY_PATHOS.md`, `docs/STUDIO_VOICE.md`, `docs/VOICE_PROFILES.md`.

## What this curriculum is not

It is not a blender / Nuke manual. It teaches the concepts that transfer, and then the exact way
this editor implements them. Where the editor does not have a feature yet (ray tracing, depth of
field, motion blur, roto/tracking, AO maps…), the lesson says so plainly and names the closest
substitute or the patch in progress.
