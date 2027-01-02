# CGI Studio — an AI-first VFX / CGI editor in one HTML file

**Version v35.0 · 2027-01-02** — `index.html` is the whole editor: a browser VFX compositor
plus a three.js scene with a real rigged human, a wet-stone reflective arena, cannon-es
physics and a ragdoll, a procedural sound-effect engine, and a scripting surface on
`window.CGI` that any agent can drive. No build step, no install, no server needed. This
repo is written to be **cloned by an AI agent and turned into a finished video** — the docs
below are the teaching material, and the API is the hands. **Open it:** `index.html` (or
<https://kokome-artist.github.io/cgi-studio/>).

## Start here (for AI agents)

Five steps. Commands are examples — adapt paths to your checkout.

1. **Clone it and serve it.**
   ```bash
   git clone https://github.com/kokome-artist/cgi-studio && cd cgi-studio
   python3 -m http.server 8000        # then open http://localhost:8000/index.html
   ```
   A local server is the safe choice: `file://` blocks `models/*.glb` fetches in most browsers.
   In a headless browser, `page.goto('http://localhost:8000/index.html')` and allow downloads
   so exports land in the download folder.
2. **Read `AGENTS.md`.** That is the contract: the 89 methods, the **230** `setFx` keys with
   their ranges and defaults, the **35** keyable parameters, the 21 SFX generators, the async
   semantics (`renderAt`, `loadMedia`, `exportVideo` are Promises) and the limits worth knowing.
   `CGI.describe()` returns the same schema at runtime — trust it over any doc on disagreement.
3. **Read `docs/AI_PLAYBOOK.md`.** The end-to-end recipe book: how to choose a shot, block a
   camera, time a beat, score it with SFX, and ship a file that passes the quality bar at the
   bottom of this page. `docs/COOKBOOK.md` has finished shot recipes you can copy; `docs/WORLD.md`
   documents the arena scene — every object in it and the keys that move it.
4. **Run the example shot.** `examples/shot.js` is a small scripted scene — load the page, pose
   it, add sound, export — and the fastest way to see the API working. `node examples/shot.js`
   (needs `puppeteer-core` + a local Chromium). Run it unchanged, read the console, edit one value,
   run it again. That edit-run loop is the workflow.
5. **Make your video.** Build your own scene from the recipes:
   ```js
   const d = await page.evaluate(() => CGI.describe());          // 230 fx keys, 89 methods
   await page.evaluate(() => CGI.setFx({ t3dOn: 1, t3dRefl: 0.6, t3dWet: 0.7, bloom: 0.4 }));
   await page.evaluate(() => { CGI.setKey('t3dYaw', 0, 0.4); CGI.setKey('t3dYaw', 6, 1.9, 'ease'); });
   await page.evaluate(() => CGI.sfxAdd('metalClash', 1.5, { gain: -3, pan: 0.2 }));
   const blob = await page.evaluate(async () => await CGI.exportVideo({ scale: 0.5 }));
   ```
   For frame-accurate output render offline instead: loop `await CGI.renderAt(i / fps)`, grab
   `toDataURL('image/jpeg', 0.95)` per frame, then mux the frames with the audio from
   `await CGI.sfxRenderWav()` or `await CGI.exportFrames()`. Call `CGI.freeze(false)` when done.

## What you can make

- **The 3D arena.** `t3dOn: 1` renders a three.js scene that runs with or without a clip
  loaded: a stone dais, eight pillared columns with banners, four lit braziers, crates, rocks
  and a stone arch — ACES filmic tone mapping, a PMREM environment map, shadow-casting
  lights, exponential fog, a gradient sky dome, rising embers and procedural bump/roughness
  maps on stone, bronze and the suit.
- **A real human, not a robot.** `models/human.glb` — a MakeHuman CC0 mesh with skin,
  eyes, brows, lashes, teeth, hair, shirt, jeans and shoes, a 53-bone rig, four clips
  (`idle`, `walk`, `run`, `fly`, driven by `t3dAnim` 0–3) and skin/cloth normal and roughness
  maps. `chReal: 1` is the default; `chReal: 0` brings back the primitive armoured robot.
- **Wet-stone reflections.** A planar three.js `Reflector` 1 mm above the dais top,
  alpha-blended over the stone: `t3dRefl` (strength), `t3dReflRes` (256/512/1024 — 256 is the
  software-GL-safe default), `t3dWet` (lowers stone roughness 0.80 → 0.25) and `t3dEnv`
  (`envMapIntensity` on every material). Bronze and gold got clearcoat so braziers reflect.
- **Ragdoll physics.** `CGI.ragdoll(1)` swaps the human's clip pose for a cannon-es ragdoll
  — 15 bodies, 14 cone-twist joints, a static plane at the dais top (y = 0.22),
  pelvis-driven. `CGI.ragdollBlast(x, y, z, power)` impulses every body within 3 m and returns
  how many it hit; `CGI.ragdollInfo()` reports the rig. Crates fall and settle under the same
  world (`physOn`, `physGravity`, `physChar`).
- **A keyframed camera.** `t3dYaw`, `t3dPitch`, `t3dDist`, `t3dSpin`, `t3dLight`, `t3dHeight`,
  `t3dAnim` and `t3dOpacity` are all keyable — `CGI.setKey(key, t, value, 'ease')` gives an
  orbiting, easing camera move.
- **The 2D VFX pipeline.** Import a clip or image and stack it live: transform and 3D tilt,
  colour and grade (`.cube` LUT import), chroma key, blur, bloom, halation, anamorphic streak,
  light rays, sharpen, motion trail, glitch, scanlines, grain, vignette, particles, lens
  flare, cinematic bars, title text, captions, masks, layers 2–4 with blend modes and
  cross-dissolves, a paint layer, and presets (Cinematic, Inferno, Cyberpunk, Matrix, VHS, Noir).
- **Sound, synthesised not sampled.** A pure-JS SFX engine with 21 generators — metal clash /
  hit / ring, thud, explosion, sub boom, whoosh, weapon swing, war drum, sub drop, riser,
  shimmer, energy zap, power up, temple bell, thunder, rain, wind, footsteps, heartbeat, glass
  break. Cue list per shot (start time, gain dB, pan, pitch, length, seed, generator params);
  `CGI.sfxAuto()` scores a clip from the detected beats and your keyframes. Noise is seeded
  per cue, so a re-render is deterministic.
- **Export.** `CGI.exportVideo()` → a WebM (VP9) with an Opus track carrying the SFX mix
  plus the clip's own audio; `CGI.exportFrames()` → a zip of JPEG frames (PNG optional) with
  `audio.wav` and `cues.json`; `CGI.saveProject()` → a `{v:2, fx, keys, audioCues, captions,
  range}` JSON you can reload. `CGI.setRange(on, from, to)` limits all of it to a span.

## The API in 10 lines

Everything lives on `window.CGI`. These ten calls cover a whole video; `AGENTS.md` has the other 72.

```js
CGI.describe();                     // {version, methods, fx (189), keyable (37), presets, sfx, counts, hint}
CGI.state();                        // {time, duration, fps, outW, outH, engine, sfx, clips, layers, human:{on,want,ready,ragdoll,clips}, …}
CGI.setFx('bloom', 0.6);            // one key → true/false;  CGI.setFx({…}) → {ok, applied, errors}
CGI.setKey('t3dYaw', 3, 1.2, 'ease');   // keyframe: value at t, ease = linear | ease | hold
await CGI.loadMedia('/clip.mp4');   // URL or File → {ok, name, duration, index}
await CGI.renderAt(3.5);            // async: seeks, draws, freezes the loop — CGI.freeze(false) to resume
CGI.snapshot();                     // PNG data URL of the output canvas
await CGI.exportVideo({ scale: 0.5 });  // WebM Blob (real-time capture; scale 0.5 is faster)
CGI.sfxAdd('explosion', 2.8, { gain: -2, pan: 0.1, p: { size: 0.7 } });   // procedural SFX cue
CGI.ragdoll(1);                     // ragdoll the human — CGI.ragdollBlast(0, 1, 0, 6) to hit it
```

Values passed to `setFx` are coerced and clamped to the control schema — an out-of-range number
is corrected rather than rejected, so read the `errors` array.

## Repo map

| Path | What it is |
| --- | --- |
| `index.html` | The entire editor and the `window.CGI` API. Read it when a doc is silent — it is the source of truth. |
| `models/human.glb` | MakeHuman CC0 human, 53-bone rig, idle/walk/run/fly clips, skin and cloth detail maps. |
| `models/RobotExpressive.glb` | CC0 demo robot from the three.js examples; the default glTF clip demo. |
| `AGENTS.md` | The API contract: 89 methods, 230 fx keys with ranges and defaults, 77 keyable params, 21 SFX generators, async semantics, limits. |
| `SKILL.md` | The task-level skill: how to go from a request to a finished video, in the order a shot is built. |
| `docs/AI_PLAYBOOK.md` | The agent playbook — shot planning, camera blocking, beat timing, scoring, delivery. |
| `docs/COOKBOOK.md` | Finished, copyable shot recipes with the exact `setFx` / `setKey` / `sfxAdd` calls. |
| `docs/WORLD.md` | The arena scene: what is in it, where it sits, which keys move it. |
| `docs/REALISM.md` | The client brief "make it look real": the 30 realism techniques, where each lives in the editor, the quality gates, and what is still a gap. |
| `docs/CURRICULUM.md` | 11 lessons that teach video editing, VFX and CGI from this repo (pipeline, colour, comp, camera, lighting, PBR, rendering, animation/physics, VFX, editing, sound/delivery). |
| `docs/FILM_SCHOOL.md` | 10 chapters of film school (cinematography, lighting, colour, editing, storytelling, VFX pipeline, CGI rendering, animation, sound, short-film handbook) distilled from free sources, each with a source list and ten rules. |
| `CHANGELOG.md` | What changed in each version (v31 → v34), newest first. |
| `AGENTS_GUIDE.md` | How an AI agent should improve this repo: the rules, the checklists for adding a key / method / prop, the test recipe. |
| `examples/` | Scripted example shots (e.g. `examples/shot.js`) — run one, then edit it. |
| `tests/run.js` | The repo's headless test suite (`node tests/run.js`, ~2–3 min, 12 checks). Run it after any change. |
| `training/` | The feedback loop: write a training record for an improvement, `node scripts/contribute.mjs` scores it (rubric, gate ≥ 60), appends it to `training/records/` and pushes it back to the repo; a GitHub Action validates every PR. |
| `docs/AUDIO_LAB.md`, `tools/` | The audio lab: TTS voices (Sarvam Bulbul), character voice profiles, emotion writing, the dialogue builder (`tools/audio_lab.py`), dubbing (`tools/dub_video.sh`), audio QC (`tools/audio_qc.sh`) and the studio voice (`docs/STUDIO_VOICE.md`). |

Everything listed above ships in the repo. If you ever find a path missing, `ls` it first and fall
back to `AGENTS.md` — never guess at an API name.

## Quality bar

A video is not finished until it passes every one of these. Check them with code, not by eye:

- **Exact frame count** — `round(duration × fps)` frames, no gaps, no duplicates. Print the
  count you got and the count you expected.
- **Exact duration and fps** — the file's duration matches the range you asked for
  (`CGI.getRange()`) to within one frame; the fps is the one you set (24 / 30 / 60).
- **No black or near-black frames** — sample the luma of every frame (or a stride of them);
  a frame whose mean luma is near zero, or that is byte-identical to its predecessor, is a bug.
  Offline rendering makes this checkable before you export.
- **Audio present and levelled** — the mix carries both the SFX and the clip audio. Measure
  the integrated loudness and true peak of the exported file and hold it to a target you set
  (a common web target is about −14 LUFS integrated, peaks under −1 dBFS); the repo fixes no
  loudness target, so state yours. Watch `sfxMaster` (dB) and confirm `CGI.lastExport()`
  reports the audio you expect.
- **No console errors** — zero page errors and zero failed requests across the whole
  render. A missing `models/*.glb` fetch or a blocked CDN is a failure, not a warning.
- **Deterministic re-render** — render the same shot twice and diff it. The human's clip
  pose is a pure function of `t` and SFX noise is seeded per cue, so identical input must give
  identical output. If it does not, you are reading live playback instead of `renderAt`, or
  you left the loop unfrozen.
- **Reproducible from a script** — the shot lives in a file you can re-run, not in manual clicks.
  If you cannot re-render it tomorrow, it is not done.

## License & credits

- `models/human.glb` — MakeHuman base mesh and textures, **CC0** (public domain). Rig and
  clips authored for this project.
- `models/RobotExpressive.glb` — CC0 robot character from the three.js examples
  (Tomás Laulhé / Quaternius).
- three.js 0.160.0 — MIT.
- cannon-es 0.20.0 — MIT.

Both libraries are imported from jsDelivr on load. With the network blocked the 2D editor still
works, but the 3D scene, physics, `.glb` import/export and character export do not — serve it
locally with the models vendored before you render a 3D shot.
