# AGENTS.md — driving CGI Studio from an AI agent

CGI Studio is a plain page with a scripting surface on `window.CGI`. Any browser agent
(Playwright, Puppeteer, an MCP browser tool, a human in devtools) can operate it.
This document covers **v40.0** (the page stamps `v40.0 · 2027-01-02`; `CGI.version` and
`CGI.state().version` both read `39.0`).

## Load it

```js
await page.goto('https://kokome-artist.github.io/cgi-studio/');   // or file:///…/index.html
```

## Typical recipe

```js
// 0. ask the page what it can do (253 fx keys, 90 methods, 88 keyable params, 21 SFX generators)
const d = await page.evaluate(() => CGI.describe());

// 1. bring in media (URL or File) — the promise resolves once the clip is really loaded
await page.evaluate(() => CGI.loadMedia('/assets/hero.mp4'));
await page.waitForFunction(() => CGI.state().hasVideo);

// 2. build the look — setFx coerces and clamps against the control schema
await page.evaluate(() => {
  CGI.applyPreset('Cinematic');
  CGI.setFx({ bloom: 0.45, tiltY: 18, sharpen: 0.35, halation: 0.4, text: 'HANUMAN vs WUKONG', textSize: 72, particles: 1 });
  // object form returns {ok, applied, errors}
});

// 3. animate something across the clip
await page.evaluate(() => CGI.setRamp('zoom', true, 1.6));

// 4. score it — procedural sound effects, no samples needed
await page.evaluate(() => {
  CGI.sfxClear();
  CGI.sfxAdd('metalClash', 1.2, { gain: -3, pan: 0.2, pitch: 0, len: 1, p: { size: 0.7, bright: 0.6, ring: 0.6 } });
  CGI.sfxAdd('explosion', 2.8, { gain: -2, p: { size: 0.7, tail: 0.6 } });
  CGI.setFx('sfxMaster', -2);
});

// 5. check a frame without exporting — renderAt is ASYNC and freezes the live loop
const png = await page.evaluate(async () => { await CGI.renderAt(1.5); return CGI.snapshot(); });

// 6. render the file (SFX + clip audio are muxed into the WebM)
const blob = await page.evaluate(async () => {
  const b = await CGI.exportVideo();   // or exportVideo({ scale: 0.5 }) for a faster, smaller pass
  return await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
});
```

`exportVideo()` triggers a browser download as well as resolving the Blob, so in a
headless run allow downloads (`Page.setDownloadBehavior`) and pick the file up from
the download folder. `CGI.lastExport()` reports what the last export produced
(`{mime, bytes, audio, clipAudio, cues}`).

`exportVideo()` is a real-time `MediaRecorder` capture: heavy effect stacks slow the
render loop and the capture frame rate drops with it. If the recorder ends up with no
video frames the promise **rejects** with an explanatory message — pass `{ scale: 0.5 }`
or switch to `exportFrames()`. For frame-accurate output render offline instead:

```js
for (let i = 0; i < 24 * 30; i++) {
  const t = i / 24;
  await page.evaluate(async t => { await CGI.renderAt(t); }, t);   // renderAt seeks + draws + stays frozen
  const jpg = await page.evaluate(() => document.getElementById('out').toDataURL('image/jpeg', 0.95));
  // save jpg, then ffmpeg the frame sequence with the audio
}
await page.evaluate(() => CGI.freeze(false));   // hand the loop back
```

## The API, grouped by purpose

All 90 methods on `window.CGI` (this is the same list `CGI.describe().methods` returns).

**Introspection, state and timing**
- `CGI.describe()` — the whole machine-readable schema: `{version, methods, fx, keyable, presets, sfx, counts, hint}`. `fx` is 189 entries of `{key, type, group, min, max, step, options, default, current}`.
- `CGI.state()` — `{version, three, physics, model, duration, hasVideo, hasImage, exporting, playing, gl, rate, time, frozen, width, height, outW, outH, previewScale, fps, engine, seqFmt, beatsReady, beats, audioError, sfx:{cues, engine, on}, captions, clips, layers, human: {on, want, ready, ragdoll, clips}}`.
- `CGI.getFx()` — a copy of all 189 current fx values.
- `CGI.getTime()` — `{time, duration, frozen, playing}`.
- `CGI.freeze(on)` — pause the live loop (default `on = true`); `freeze(false)` resumes and returns `false`.
- `CGI.lastExport()` — `{mime, bytes, audio, clipAudio, cues}` of the last `exportVideo`, or `null`.
- `CGI.modelInfo()` — bounding box / scale / visibility of the loaded 3D model, or `null`.

**Effects and output settings**
- `CGI.setFx(key, value)` — set one key; returns `true`/`false`.
- `CGI.setFx({key: value, …})` — set many; values are coerced and clamped to the control schema; returns `{ok, applied, errors}`.
- `CGI.applyPreset(name)` — Cinematic, Inferno, Cyberpunk, Matrix, Hologram, VHS, Noir (and `None`). Restores `DEFAULT_FX` first, so keys the preset does not mention go back to their defaults rather than to 0.
- `CGI.presets()` — the preset names.
- `CGI.undo()`, `CGI.redo()` — history.
- `CGI.setEngine('gl' | 'cpu')` — pick the WebGL2 shader path or the Canvas 2D path; returns what was actually selected.
- `CGI.setOutput(w, h)` — set the output canvas size (min 64 px); returns `{outW, outH}`.
- `CGI.setPreviewScale(s)` — 0.25 … 1 preview resolution; returns the clamped scale.

**Keyframes**
- `CGI.setKey(key, t, value, ease)` — put a keyframe on a parameter at time `t`; `ease` is `linear`, `ease` or `hold`.
- `CGI.setRamp(key, on, toValue)` — two-key shortcut (0 → duration).
- `CGI.getKeys()` — all keyframe tracks.
- `CGI.clearKeys(key)` — drop one track, or all of them with no argument.
- `CGI.cameraMove(name, t0, t1, opts)` — write a whole camera move as keyframes on `t3dYaw`,
  `t3dPitch`, `t3dDist` (plus `t3dHeight` for `face`) between `t0` and `t1`; returns
  `{ok, keys, preset, from, to, tracks}`. Presets: `orbit`, `push-in`, `crane-up`, `reveal`, `face`.
  `opts = {ease, clear}` — `ease` defaults to `'ease'` (smoothstep, same as `setKey`), `clear`
  defaults to `true` and drops the previous camera tracks first (`clear: false` layers moves).
  Needs media loaded, because keyframe times are clamped to the clip duration. The `face` preset
  uses a distance of 1.3, below the 2.5 slider minimum — the keyframe value is not clamped, only
  the panel slider is.

**Media, timeline, playhead**
- `CGI.loadMedia(fileOrUrl)` — **Promise** → `{ok, name, duration, index}`.
- `CGI.addClip(file)` — **Promise**, appends to the timeline → `{ok, name, duration, index}`.
- `CGI.getClips()` — `[{name, dur, start, in, out, eff, isVideo}]`.
- `CGI.setClipTrim(i, in, out)` — per-clip trim points in seconds.
- `CGI.clearTimeline()` — drop every clip and reset the transport.
- `CGI.seek(t)` — **Promise**, resolves `true` when the media is at `t` (image clips resolve `true` immediately).
- `CGI.renderAt(t)` — **async**, see *Async semantics*.
- `CGI.snapshot()` — PNG data URL of the output canvas.

**Export**
- `CGI.exportVideo(opts)` — **Promise** → WebM Blob; `opts = {scale}` (0.25 … 1).
- `CGI.exportFrames()` — **Promise** → `{ok, frames, bytes, audio}`; frame-sequence zip.
- `CGI.saveProject()` — JSON string `{v:2, fx, keys, audioCues, captions, range}`.
- `CGI.loadProject(json)` — restores that snapshot.

**Sound FX**
- `CGI.sfxList()` — the 21 generators with their parameter descriptors.
- `CGI.sfxGet()` — the cue list (a deep copy).
- `CGI.sfxSet(array)` — replace the whole cue list (sanitised, sorted); returns the cue count.
- `CGI.sfxAdd(type, t, opts)` — add one cue, `opts` = `{gain, pan, pitch, len, seed, p}`; returns the new list length minus one (the cue is inserted in time order), or `-1` when it was rejected.
- `CGI.sfxRemove(i)` — delete cue `i`; returns `true`/`false`.
- `CGI.sfxClear()` — empty the cue list and stop the preview.
- `CGI.sfxAuto()` — auto-score from the detected beats (a `drumHit` on every beat) plus a `whoosh` at each `zoom` / `exposure` / `glitch` / `shake` keyframe; returns how many cues were added.
- `CGI.sfxRenderWav()` — **Promise** → `ArrayBuffer` of the 16-bit WAV mix for the current range.
- `CGI.sfxDownload()` — trigger the `.wav` download; returns `{ok, bytes}`.
- `CGI.sfxPreview(from)` — audition the cue list from `from` seconds; returns `true`/`false`.
- `CGI.sfxStop()` — stop the audition.

**Audio analysis and captions**
- `CGI.getBeats()` — detected beat times in seconds.
- `CGI.analyseAudio(file)` — re-run onset detection; **Promise** → `{ok, beats, duration}` (or `{ok:false, error}`).
- `CGI.loadSrt(text)` — parse SRT/VTT text and turn the caption overlay on; returns the caption count.
- `CGI.setCaptions([{t0, t1, text}])` — set them directly; returns the count.
- `CGI.getCaptions()` — the current captions.

**Layers 2–4**
- `CGI.loadLayer(n, fileOrUrl)` — **Promise**, `n` = 2, 3 or 4 → `{ok, layer}`.
- `CGI.clearLayer(n)` — drop layer `n`.
- `CGI.loadLayer2(fileOrUrl)` — alias for layer 2.
- `CGI.clearLayer2()` — alias for layer 2.

**Export range**
- `CGI.setRange(on, from, to)` — limit both export paths to that span.
- `CGI.getRange()` — `{on, from, to}`.

**3D scene, models, LUT**
- `CGI.clips3d()` — the loaded glTF model's animation clip names.
- `CGI.setClip(i)` — select clip `i` (sets `t3dClip`).
- `CGI.loadModel(objText)` — parse an `.obj`; returns `true`/`false`.
- `CGI.loadLut(cubeText)` — parse a `.cube` 3D LUT; returns `true`/`false`.

**Character builder**
- `CGI.charPresets()` — the preset names.
- `CGI.charPreset(i)` — apply preset `i` (0-based, see the table below); returns `true`/`false`.
- `CGI.exportCharacter()` — **Promise** → `{ok, bytes}` after the `.glb` download is fired.

**Physics**
- `CGI.physicsDrop()` — spawn a crate; returns `true`/`false`.
- `CGI.physicsClear()` — remove every rigid body and its mesh (a clean dais for renders); returns `true`/`false`.
- `CGI.physicsReset()` — respawn the arena crates.
- `CGI.physicsSet({physOn, physGravity, physChar})` — set any subset of the physics keys; returns `true`/`false`.
- `CGI.physicsInfo()` — `{n, crates, ragdoll, y: [...], char}` total bodies in the world (crates + ragdoll bodies while the ragdoll is active), crate heights and character-collider height, or `null`.
- `CGI.ragdoll(on)` — toggle the human ragdoll (`fx.chRagdoll`); returns true when active.
- `CGI.ragdollBlast(x, y, z, power)` — impulse the ragdoll bodies within 3 m; returns how many were hit (0 when inactive).
- `CGI.ragdollInfo()` — `{on, bodies, constraints, groundAdded, y:[...]}` or null.

**Paint layer** (coords are 0..1 fractions of the frame)
- `CGI.paintOn(v)` — turn the paint layer on/off.
- `CGI.paintStroke(points, opts)` — `[[x, y], …]` with `{color, width, alpha}`.
- `CGI.paintLine(x1, y1, x2, y2, opts)`.
- `CGI.paintRect(x, y, w, h, opts)`.
- `CGI.paintCircle(cx, cy, r, opts)`.
- `CGI.paintText(text, x, y, {size, color, font})`.
- `CGI.paintClear()` — wipe the paint layer.

**Model maker**
- `CGI.makerAdd(shape, x, y, z, size, colour)` — 0 box, 1 sphere, 2 cylinder, 3 cone, 4 capsule, 5 torus.
- `CGI.makerCount()` — part count.
- `CGI.makerUse()` — put the built model in the scene.
- `CGI.makerExport()` — **Promise** → `{ok, bytes}` after the `.glb` download is fired.
- `CGI.makerClear()` — empty the part list.

**Blender**
- `CGI.blenderScript()` — the bpy script text for the current scene.
- `CGI.blenderDownload()` — download it as `.py`.

## Effects: the 189 `setFx` keys

`CGI.setFx(key, value)` accepts every key in this list, and nothing else — an unknown key
returns `false`. `CGI.getFx()` returns them all; `CGI.describe().fx` returns the schema at
runtime (authoritative — regenerate these tables from it if the page changes).

Types: `range` = numeric slider, `check` = boolean (0 / 1), `select` = one of the listed
string values, `color` = `#rrggbb`, `text` / `string` = free text, `number` = plain number.
Values are **coerced and clamped** to the schema: `setFx('zoom', 99)` stores 2.5, and a
value that cannot be coerced makes the single-key call return `false` (and the object call
list it in `errors`).

### Transform (7 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `zoom` | Zoom | range | 0.5 – 2.5 (step 0.01) | 1 |
| `rotate` | Rotate ° | range | -180 – 180 (step 1) | 0 |
| `tiltX` | Tilt X ° | range | -60 – 60 (step 1) | 0 |
| `tiltY` | Tilt Y ° | range | -60 – 60 (step 1) | 0 |
| `speed` | Speed | select | 0.25 = 0.25×, 0.5 = 0.5×, 1 = 1×, 1.5 = 1.5×, 2 = 2×, 3 = 3×, 4 = 4× | 1 |
| `flipH` | Flip horizontal | check | 0 / 1 | 0 |
| `flipV` | Flip vertical | check | 0 / 1 | 0 |

### Colour (11 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `exposure` | Exposure | range | -1 – 1 (step 0.01) | 0 |
| `contrast` | Contrast | range | -0.8 – 1.5 (step 0.01) | 0 |
| `saturation` | Saturation | range | -1 – 2 (step 0.01) | 0 |
| `temperature` | Temperature | range | -1 – 1 (step 0.01) | 0 |
| `tint` | Tint | range | -1 – 1 (step 0.01) | 0 |
| `gamma` | Gamma | range | 0.4 – 2.5 (step 0.01) | 1 |
| `lift` | Lift | range | -0.5 – 0.5 (step 0.01) | 0 |
| `gain` | Gain | range | -0.5 – 1 (step 0.01) | 0 |
| `lutOn` | Apply LUT | check | 0 / 1 | 1 |
| `posterize` | Posterize | range | 0 – 12 (step 1) | 0 |
| `invert` | Invert | check | 0 / 1 | 0 |

### VFX (20 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `chromaOn` | Chroma key | check | 0 / 1 | 0 |
| `chromaColor` | Key colour | color | `#rrggbb` | `#00b140` |
| `chromaTol` | Key tolerance | range | 0 – 220 (step 1) | 70 |
| `chromaSmooth` | Key softness | range | 1 – 140 (step 1) | 40 |
| `blur` | Blur | range | 0 – 16 (step 1) | 0 |
| `bloom` | Bloom | range | 0 – 1.5 (step 0.01) | 0 |
| `halation` | Halation (film glow) | range | 0 – 1 (step 0.01) | 0 |
| `streak` | Anamorphic streak | range | 0 – 1 (step 0.01) | 0 |
| `rays` | Light rays | range | 0 – 1 (step 0.01) | 0 |
| `sharpen` | Sharpen | range | 0 – 1 (step 0.01) | 0 |
| `trail` | Motion trail | range | 0 – 0.95 (step 0.01) | 0 |
| `edge` | Outline | range | 0 – 2 (step 0.01) | 0 |
| `pixelate` | Pixelate | range | 0 – 40 (step 1) | 0 |
| `glitch` | Glitch | range | 0 – 1 (step 0.01) | 0 |
| `scanlines` | Scanlines | range | 0 – 1 (step 0.01) | 0 |
| `grain` | Film grain | range | 0 – 1 (step 0.01) | 0 |
| `vignette` | Vignette | range | 0 – 1 (step 0.01) | 0 |
| `ca` | Chromatic aberration | range | 0 – 1 (step 0.01) | 0 |
| `distort` | Barrel distortion | range | 0 – 1 (step 0.01) | 0 |
| `shake` | Camera shake | range | 0 – 1 (step 0.01) | 0 |

### Mask (8 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `maskOn` | Mask effects | check | 0 / 1 | 0 |
| `maskShape` | Shape | select | 0 = ellipse, 1 = rect | 0 |
| `maskX` | Centre X | range | 0 – 1 (step 0.01) | 0.5 |
| `maskY` | Centre Y | range | 0 – 1 (step 0.01) | 0.5 |
| `maskW` | Width | range | 0.05 – 1.5 (step 0.01) | 0.6 |
| `maskH` | Height | range | 0.05 – 1.5 (step 0.01) | 0.6 |
| `maskFeather` | Feather | range | 0.01 – 1 (step 0.01) | 0.25 |
| `maskInvert` | Invert | check | 0 / 1 | 0 |

### 3D Character (17 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `charOn` | Show character | check | 0 / 1 | 0 |
| `charRotY` | Turn Y ° | range | -180 – 180 (step 1) | 0 |
| `charRotX` | Tilt X ° | range | -45 – 45 (step 1) | 0 |
| `charScale` | Scale | range | 0.3 – 2.5 (step 0.01) | 1 |
| `charX` | Position X | range | 0 – 1 (step 0.01) | 0.5 |
| `charY` | Position Y | range | 0 – 1 (step 0.01) | 0.92 |
| `charPose` | Arm raise | range | 0 – 1 (step 0.01) | 0.35 |
| `charWeapon` | Weapon | select | 0 = none, 1 = mace (gada), 2 = staff | 1 |
| `charColor` | Colour | color | `#rrggbb` | `#ffb347` |
| `charAura` | Aura | range | 0 – 1 (step 0.01) | 0 |
| `charElbow` | Elbow bend | range | 0 – 1 (step 0.01) | 0.25 |
| `charStride` | Leg stride | range | -1 – 1 (step 0.01) | 0 |
| `charPhysics` | Tail & cape physics | check | 0 / 1 | 1 |
| `charProps` | Props | select | 0 = none, 1 = boulder, 2 = pillar, 3 = boulder + pillar | 0 |
| `charShadow` | Ground shadow | range | 0 – 1 (step 0.01) | 0 |
| `charBlend` | Glow blend | select | 0 = normal, 1 = screen, 2 = add | 0 |
| `modelOn` | Show OBJ model | check | 0 / 1 | 0 |

### Beat sync (2 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `beatSync` | On beat | select | 0 = off, 1 = flash, 2 = zoom punch, 3 = glitch | 0 |
| `beatStrength` | Strength | range | 0 – 1 (step 0.01) | 0.6 |

### Captions (5 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `capOn` | Show captions | check | 0 / 1 | 0 |
| `capSize` | Size | range | 16 – 80 (step 1) | 40 |
| `capY` | Height | range | 0.45 – 0.97 (step 0.01) | 0.86 |
| `capBg` | Backing | range | 0 – 1 (step 0.01) | 0.45 |
| `capColor` | Colour | color | `#rrggbb` | `#ffffff` |

### Overlays (11 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `particles` | Particles | select | 0 = none, 1 = sparks, 2 = dust, 3 = rain, 4 = snow | 0 |
| `particleDensity` | Density | range | 10 – 220 (step 1) | 60 |
| `flare` | Lens flare | range | 0 – 1 (step 0.01) | 0 |
| `letterbox` | Cinematic bars | check | 0 / 1 | 0 |
| `text` | Title text | text | free text | `""` (empty) |
| `textSize` | Text size | range | 16 – 140 (step 1) | 64 |
| `textY` | Text height | range | 0.1 – 0.95 (step 0.01) | 0.86 |
| `textColor` | Text colour | color | `#rrggbb` | `#ffffff` |
| `textFont` | Font | select | 0 = sans, 1 = serif, 2 = mono, 3 = display | 0 |
| `textSpacing` | Letter spacing | range | 0 – 40 (step 1) | 0 |
| `textStroke` | Outline | range | 0 – 1 (step 0.01) | 0 |

### Sound FX (3 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `sfxOn` | Sound FX on | check | 0 / 1 | 1 |
| `sfxMaster` | SFX master dB | range | -24 – 12 (step 0.5) | 0 |
| `sfxClip` | Clip audio level | range | 0 – 1 (step 0.01) | 0.8 |

### Layer 2 (17 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `l2On` | Show layer 2 | check | 0 / 1 | 0 |
| `l2Blend` | Blend | select | 0, 1, 2, 3, 4, 5 | 0 |
| `l2Opacity` | Opacity | range | 0 – 1 (step 0.01) | 1 |
| `l2Scale` | Scale | range | 0.2 – 2.5 (step 0.01) | 1 |
| `l2X` | Offset X | range | -0.5 – 0.5 (step 0.01) | 0 |
| `l2Y` | Offset Y | range | -0.5 – 0.5 (step 0.01) | 0 |
| `l2In` | Fade in at | range | 0 – 30 (step 0.1) | 0 |
| `l2Out` | Fade out at | range | 0 – 30 (step 0.1) | 30 |
| `l2Diss` | Dissolve | range | 0 – 5 (step 0.05) | 1 |
| `l2MaskOn` | Mask layer | check | 0 / 1 | 0 |
| `l2Shape` | Mask shape | select | 0, 1 | 0 |
| `l2MX` | Mask X | range | 0 – 1 (step 0.01) | 0.5 |
| `l2MY` | Mask Y | range | 0 – 1 (step 0.01) | 0.5 |
| `l2MW` | Mask width | range | 0.05 – 1.5 (step 0.01) | 0.6 |
| `l2MH` | Mask height | range | 0.05 – 1.5 (step 0.01) | 0.6 |
| `l2Feather` | Mask feather | range | 0 – 1 (step 0.01) | 0.2 |
| `l2Invert` | Mask invert | check | 0 / 1 | 0 |

### Layer 3 (17 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `l3On` | Show layer 3 | check | 0 / 1 | 0 |
| `l3Blend` | Blend | select | 0, 1, 2, 3, 4, 5 | 1 |
| `l3Opacity` | Opacity | range | 0 – 1 (step 0.01) | 1 |
| `l3Scale` | Scale | range | 0.2 – 2.5 (step 0.01) | 1 |
| `l3X` | Offset X | range | -0.5 – 0.5 (step 0.01) | 0 |
| `l3Y` | Offset Y | range | -0.5 – 0.5 (step 0.01) | 0 |
| `l3In` | Fade in at | range | 0 – 30 (step 0.1) | 0 |
| `l3Out` | Fade out at | range | 0 – 30 (step 0.1) | 30 |
| `l3Diss` | Dissolve | range | 0 – 5 (step 0.05) | 1 |
| `l3MaskOn` | Mask layer | check | 0 / 1 | 0 |
| `l3Shape` | Mask shape | select | 0, 1 | 0 |
| `l3MX` | Mask X | range | 0 – 1 (step 0.01) | 0.5 |
| `l3MY` | Mask Y | range | 0 – 1 (step 0.01) | 0.5 |
| `l3MW` | Mask width | range | 0.05 – 1.5 (step 0.01) | 0.6 |
| `l3MH` | Mask height | range | 0.05 – 1.5 (step 0.01) | 0.6 |
| `l3Feather` | Mask feather | range | 0 – 1 (step 0.01) | 0.2 |
| `l3Invert` | Mask invert | check | 0 / 1 | 0 |

### Layer 4 (17 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `l4On` | Show layer 4 | check | 0 / 1 | 0 |
| `l4Blend` | Blend | select | 0, 1, 2, 3, 4, 5 | 2 |
| `l4Opacity` | Opacity | range | 0 – 1 (step 0.01) | 1 |
| `l4Scale` | Scale | range | 0.2 – 2.5 (step 0.01) | 1 |
| `l4X` | Offset X | range | -0.5 – 0.5 (step 0.01) | 0 |
| `l4Y` | Offset Y | range | -0.5 – 0.5 (step 0.01) | 0 |
| `l4In` | Fade in at | range | 0 – 30 (step 0.1) | 0 |
| `l4Out` | Fade out at | range | 0 – 30 (step 0.1) | 30 |
| `l4Diss` | Dissolve | range | 0 – 5 (step 0.05) | 1 |
| `l4MaskOn` | Mask layer | check | 0 / 1 | 0 |
| `l4Shape` | Mask shape | select | 0, 1 | 0 |
| `l4MX` | Mask X | range | 0 – 1 (step 0.01) | 0.5 |
| `l4MY` | Mask Y | range | 0 – 1 (step 0.01) | 0.5 |
| `l4MW` | Mask width | range | 0.05 – 1.5 (step 0.01) | 0.6 |
| `l4MH` | Mask height | range | 0.05 – 1.5 (step 0.01) | 0.6 |
| `l4Feather` | Mask feather | range | 0 – 1 (step 0.01) | 0.2 |
| `l4Invert` | Mask invert | check | 0 / 1 | 0 |

### Layer order (1 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `layerOrder` | Bottom → top | select | 0 = 2 › 3 › 4, 1 = 2 › 4 › 3, 2 = 3 › 2 › 4, 3 = 3 › 4 › 2, 4 = 4 › 2 › 3, 5 = 4 › 3 › 2 | 0 |

### 3D Scene (three.js) (34 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `t3dOn` | Show 3D scene | check | 0 / 1 | 0 |
| `t3dQuality` | Quality preset — pure preset: key shadow map 512 / 1024 / 2048, first brazier shadow off / 512 / 1024, Reflector render target 256 / 256 / 512, light shafts off / on / on, moon fill off / on / on. Never writes the `t3dReflRes` / `t3dShadows` / `t3dVol` / `t3dMoon` fx keys | select | 0 = low, 1 = medium (the v34.0 look), 2 = high | 1 |
| `t3dOpacity` | Opacity | range | 0 – 1 (step 0.01) | 1 |
| `t3dYaw` | Orbit yaw | range | -3.14 – 3.14 (step 0.01) | 0.6 |
| `t3dPitch` | Orbit pitch | range | -0.2 – 1.2 (step 0.01) | 0.28 |
| `t3dDist` | Distance | range | 2.5 – 16 (step 0.1) | 7.5 |
| `t3dSpin` | Turn speed | range | -3 – 3 (step 0.05) | 0.5 |
| `t3dLight` | Key light | range | 0 – 4 (step 0.05) | 1.2 |
| `t3dAnim` | Animation | select | 0 = idle, 1 = walk, 2 = run, 3 = fly | 0 |
| `t3dHeight` | Height | range | -0.2 – 2 (step 0.01) | 0 |
| `t3dGround` | Ground | check | 0 / 1 | 1 |
| `t3dGrid` | Debug grid (off by default — turn on only to inspect the floor) | check | 0 / 1 | 0 |
| `t3dColor` | Suit colour | color | `#rrggbb` | `#c8402f` |
| `chAccent` | Accent colour | color | `#rrggbb` | `#d6a03a` |
| `chLens` | Lens glow | color | `#rrggbb` | `#d8f2ff` |
| `chHead` | Head size | range | 0.6 – 1.6 (step 0.01) | 1 |
| `chTorso` | Torso width | range | 0.6 – 1.6 (step 0.01) | 1 |
| `chArm` | Arm thickness | range | 0.6 – 1.6 (step 0.01) | 1 |
| `chLeg` | Leg thickness | range | 0.6 – 1.6 (step 0.01) | 1 |
| `chHeight` | Height scale | range | 0.6 – 1.5 (step 0.01) | 1 |
| `chWeb` | Web pattern | check | 0 / 1 | 0 |
| `chEmblem` | Emblem | check | 0 / 1 | 0 |
| `t3dClipSpeed` | Clip speed | range | 0 – 3 (step 0.05) | 1 |
| `chReal` | Real human (`models/human.glb`: MakeHuman CC0 mesh, skin normal/roughness maps, cloth roughness map, eye clearcoat, 53-bone rig, idle/walk/run/fly clips) — 1 = human (default), 0 = primitive robot | check | 0 / 1 | 1 |
| `t3dRefl` | Floor reflection — planar three.js Reflector (r 1.98 disc at y 0.221, white tint) alpha-blended over the stone (wet-stone mirror) | range | 0 – 1 (step 0.01) | 0.45 |
| `t3dReflRes` | Reflection resolution (render-target size; 256 is the software-GL-safe default) | select | 256 / 512 / 1024 | 256 |
| `t3dReflMode` | Mirror mode — 0 = alpha-blended `Reflector` (v34.0), 1 = opaque wet-stone fresnel reflector (512² RT, built lazily on the first mode-1 frame) | select | 0 = alpha blend, 1 = wet fresnel | 0 |
| `t3dEnv` | Environment reflections — scales `envMapIntensity` on stone, bronze, ground, gold, suit and every human material | range | 0 – 3 (step 0.01) | 0.9 |
| `t3dWet` | Wet floor gloss — lowers the dais stone roughness (0.80 → 0.25) | range | 0 – 1 (step 0.01) | 0.45 |
| `t3dShadows` | Shadows — shadow maps on/off (warm key light 2048 + two brazier point lights 1024) | check | 0 / 1 | 1 |
| `t3dFog` | Fog density — `FogExp2` density (0 = clear air, 0.03 = thick haze) | range | 0 – 0.06 (step 0.002) | 0.016 |
| `t3dVol` | Light shafts — additive cones above the braziers | range | 0 – 1 (step 0.01) | 0.5 |
| `t3dMoon` | Moon light — cool directional fill from the moon | range | 0 – 2 (step 0.01) | 1 |
| `t3dShake` | Handheld shake — deterministic camera noise in `renderThree` (yaw/pitch/dist sin sums of `t`) | range | 0 – 1 (step 0.01) | 0 |

### Physics (cannon-es) (4 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `physOn` | Simulate | check | 0 / 1 | 1 |
| `physGravity` | Gravity m/s² | range | 0 – 30 (step 0.1) | 9.82 |
| `physChar` | Character collider | check | 0 / 1 | 1 |
| `chRagdoll` | Ragdoll physics for the human (15 cannon-es bodies + 14 cone-twist joints on the main bones; falls on the dais; off returns to the clip pose) | check | 0 / 1 | 0 |

### Paint brush (5 keys)

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `paintOn` | Paint layer | check | 0 / 1 | 0 |
| `paintBrush` | Brush size | range | 2 – 120 (step 1) | 22 |
| `paintOpacity` | Opacity | range | 0.05 – 1 (step 0.01) | 1 |
| `paintColor` | Colour | color | `#rrggbb` | `#ffffff` |
| `paintErase` | Eraser | check | 0 / 1 | 0 |

### Ungrouped keys (10 keys)

These ten keys are settable through `setFx` but are driven by their own panels rather than a
main control section (model-maker parts, timeline cross-dissolve, character preset, glTF
clip index, physics bounciness).

| Key | Control | Type | Range / options | Default |
| --- | --- | --- | --- | --- |
| `xDissolve` | Timeline cross-dissolve seconds (Timeline panel) | number | number | 0.6 |
| `mkShape` | Model-maker part shape: 0 box, 1 sphere, 2 cylinder, 3 cone, 4 capsule, 5 torus | number | number | 0 |
| `mkX` | Model-maker part position X | number | number | 0 |
| `mkY` | Model-maker part position Y | number | number | 0.5 |
| `mkZ` | Model-maker part position Z | number | number | 0 |
| `mkSize` | Model-maker part size | number | number | 0.6 |
| `mkColor` | Model-maker part colour | string | string | `#c8402f` |
| `chPreset` | Character-builder preset index (0–4, see the charPreset table) | number | number | 0 |
| `t3dClip` | glTF animation clip index (set via setClip(i)) | number | number | 0 |
| `physRestitution` | Physics bounciness of the arena crates | number | number | 0.35 |


## Keyable parameters

`CGI.describe().keyable` — the 37 parameters shown in the keyframe graph. `setKey` accepts
any fx key; the ones below are also listed in `describe().keyable`.

| Key | Label | Keyable range |
| --- | --- | --- |
| `zoom` | Zoom | 0.5 – 2.5 |
| `rotate` | Rotate ° | -360 – 360 |
| `exposure` | Exposure | -1 – 1 |
| `bloom` | Bloom | 0 – 1.5 |
| `glitch` | Glitch | 0 – 1 |
| `vignette` | Vignette | 0 – 1 |
| `textY` | Text height | 0.1 – 0.95 |
| `charRotY` | Char turn ° | -180 – 180 |
| `charX` | Char X | 0 – 1 |
| `charY` | Char Y | 0 – 1 |
| `charScale` | Char scale | 0.3 – 2.5 |
| `charPose` | Arm raise | 0 – 1 |
| `maskX` | Mask X | 0 – 1 |
| `maskFeather` | Mask feather | 0 – 1 |
| `sharpen` | Sharpen | 0 – 1 |
| `halation` | Halation | 0 – 1 |
| `streak` | Anamorphic streak | 0 – 1 |
| `rays` | Light rays | 0 – 1 |
| `trail` | Motion trail | 0 – 0.95 |
| `t3dYaw` | 3D orbit yaw | -3.14 – 3.14 |
| `t3dPitch` | 3D orbit pitch | -0.2 – 1.2 |
| `t3dDist` | 3D distance | 2.5 – 16 |
| `t3dHeight` | 3D height | -0.2 – 2 |
| `t3dSpin` | 3D turn speed | -3 – 3 |
| `t3dLight` | 3D key light | 0 – 4 |
| `t3dAnim` | 3D animation | 0 – 3 |
| `t3dOpacity` | 3D opacity | 0 – 1 |
| `t3dRefl` | Floor reflection | 0 – 1 |
| `t3dEnv` | Environment reflections | 0 – 3 |
| `t3dReflMode` | Mirror mode | 0 – 1 |
| `t3dWet` | Wet floor gloss | 0 – 1 |
| `t3dShadows` | Shadows | 0 – 1 |
| `t3dFog` | Fog density | 0 – 0.06 |
| `t3dVol` | Light shafts | 0 – 1 |
| `t3dMoon` | Moon light | 0 – 2 |
| `t3dShake` | Camera shake | 0 – 1 |
| `chRagdoll` | Ragdoll physics | 0 – 1 |

**v31.1:** `renderThree()` now reads the effective (keyframed) fx, so the three.js camera
orbit (`t3dYaw` / `t3dPitch` / `t3dDist`), key light, character height, animation mode and
colours can be animated with `setKey` like any other parameter. `t3dSpin` multiplies the
absolute time (`rotation.y = t * spin`), so key it only while it is constant or accept the jump.

Beat sync reads the **effective** (keyframed) values for the current time, so a `zoom`
keyframe also drives the zoom punch, and `beatStrength` scales it.

## Sound FX Studio

`CGISfx` is a pure-JS procedural synthesis engine bundled in the page (no samples, no
network, no Web Audio required to render): `window.CGISfx.version` is `1.0.0`, exposed as
`CGI.state().sfx.engine`. It renders a **cue list** offline into a stereo buffer, which
the page mixes for preview, for `sfxRenderWav()`, for the zip and for `exportVideo()`.

### The 21 generators

| Generator | Category | Parameters | What it is |
| --- | --- | --- | --- |
| `metalClash` | metal | size (0–1, def 0.6), bright (0–1, def 0.55), ring (0–1, def 0.55) | Big sword-on-staff clang: 20 inharmonic modal partials, bright noise transient, sub thump and sizzle tail. |
| `metalHit` | metal | size (0–1, def 0.4), bright (0–1, def 0.6), ring (0–1, def 0.4) | Lighter, shorter clang — same modal engine with a smaller body and a fast ring-out. |
| `metalRing` | metal | size (0–1, def 0.5), bright (0–1, def 0.5), ring (0–1, def 0.6) | Pure resonant ring-out for a shield or bell edge: modal bank only, no transient, long decay. |
| `thud` | impact | weight (0–1, def 0.6) | Heavy body impact: pitch-dropping sine, low-passed noise thump and a little debris. |
| `explosion` | explosion | size (0–1, def 0.65), tail (0–1, def 0.5) | Cinematic explosion: sharp crack, falling-cutoff noise body, 55->25 Hz sub drop, rumble tail and crackle pops. |
| `boom` | explosion | depth (0–1, def 0.6) | Deep sub boom with a soft attack: sine drop, added harmonics and a low noise swell. No crack. |
| `whoosh` | air | bright (0–1, def 0.55), sweep (0–1, def 0.7), shape (0–1, def 0.35) | Air whoosh: band-passed noise with a moving centre frequency, bell envelope and a stereo pan sweep. |
| `swing` | air | weight (0–1, def 0.5) | Fast weapon swing: short whoosh with a Doppler-style pitch drop at the end and a faint metallic hiss. |
| `drumHit` | perc | pitch (0–1, def 0.5), room (0–1, def 0.45) | Taiko / war drum: pitched sine drop, skin noise burst, three body modes and a room tail. |
| `subDrop` | explosion | — | Two-second cinematic sub drop: sine glide 70->28 Hz with harmonics and a slow attack. |
| `riser` | tone | — | Rising tension: sweeping noise plus a pitched tone gliding up, tremolo accelerating, ends abruptly. |
| `shimmer` | tone | density (0–1, def 0.6), tone (0–1, def 0.5) | Magical sparkle: 10-20 short bell grains at random times and pentatonic pitches with short decays. |
| `zap` | sci-fi | tone (0–1, def 0.5) | Sci-fi energy zap: fast FM sweep down (2 kHz -> 150 Hz) with a noise click. |
| `powerUp` | sci-fi | tone (0–1, def 0.5) | Rising energy hum: detuned saw stack gliding up an octave, tremolo and a choir-like formant layer. |
| `bell` | metal | size (0–1, def 0.5) | Temple bell: hum / prime / tierce / quint / nominal partials with beating pairs, long decay and a soft mallet transient. |
| `thunder` | ambience | distance (0–1, def 0.5) | Distant thunder: low-passed rumble with 2-4 rolling swells and one crack at the start. |
| `rain` | ambience | density (0–1, def 0.5) | Rain ambience: filtered noise bed plus thousands of droplet impulses. Loopable via a crossfade of the tail into the head. |
| `wind` | ambience | strength (0–1, def 0.5) | Wind ambience: slow band-passed noise with LFO gusts, loopable. |
| `footsteps` | foley | steps (1–4, def 2), surface (0–1, def 0.35) | Gravel / stone footsteps: 1-4 crunch bursts spaced by a step interval. |
| `heartbeat` | foley | bpm (40–160, def 70 bpm) | Two low thumps per beat (lub-dub) at a chosen tempo. |
| `glassBreak` | impact | size (0–1, def 0.5), spread (0–1, def 0.5) | Glass shatter: bright crack, a low thump, then a spray of high shard pings. |


### The cue object

A cue is `{type, t, gain, pan, pitch, len, seed, p}`:

| Field | Meaning | Clamped to |
| --- | --- | --- |
| `type` | generator id from the table above (required) | — |
| `t` | start time in seconds on the timeline (required) | ≥ 0 |
| `gain` | level in dB | -24 … 12 |
| `pan` | -1 (left) … 1 (right) | -1 … 1 |
| `pitch` | transposition in semitones | -12 … 12 |
| `len` | length multiplier | 0.25 … 4 |
| `seed` | RNG seed for this cue's noise (the generator hashes it with the cue's type and position in the list) | any number (optional) |
| `p` | generator parameters, e.g. `{size: 0.7, bright: 0.6}` — names and ranges are in `CGI.sfxList()` | per generator |

Rendering is deterministic: a cue's random source is seeded from its `seed`, its `type` and
its position in the list, so re-rendering the same cue list always gives the same audio.

Cues are sanitised on the way in (`sfxAdd`, `sfxSet`, `loadProject`): unknown `type`s and
non-numeric `t` are dropped, and the list is kept sorted by `t`. `sfxAdd` returns the list
length minus one after that sort, which is not necessarily the slot your cue landed in —
re-read `CGI.sfxGet()` before `sfxRemove(i)` by index.

The fx keys that drive the mix are `sfxOn` (master switch, default 1), `sfxMaster` (mix
level in dB, default 0) and `sfxClip` (level of the source clip's own audio track, default
0.8). With `sfxOn` on, the cue mix and the clip audio are summed through a
`MediaStreamDestination` and muxed into the `exportVideo()` WebM (VP9 + Opus); the frame
zip gets `audio.wav` and `cues.json` next to the frames.

### Scoring a clip

```js
// add cues — sfxAdd(type, t, opts)
CGI.sfxAdd('whoosh', 0.4, { gain: -10, pan: -0.3, p: { bright: 0.6, sweep: 0.8 } });
CGI.sfxAdd('metalClash', 1.5, { gain: -2, pan: 0.15, p: { size: 0.75, bright: 0.6, ring: 0.65 } });
CGI.sfxAdd('explosion', 2.6, { gain: -1, p: { size: 0.7, tail: 0.55 } });
CGI.sfxAdd('thunder', 4.0, { gain: -8, p: { distance: 0.4 } });
CGI.sfxAdd('rain', 0, { gain: -18, len: 2, p: { density: 0.5 } });
CGI.setFx({ sfxOn: 1, sfxMaster: -2, sfxClip: 0.6 });

// audition, then bounce the mix as a 16-bit stereo WAV
CGI.sfxPreview(0);
CGI.sfxStop();
const wav = await CGI.sfxRenderWav();     // ArrayBuffer — save it as audio.wav
CGI.sfxDownload();                        // or let the page download it

// the muxed video: SFX + clip audio land in the WebM's Opus track
const blob = await CGI.exportVideo();
```

Whole-list workflow: `CGI.sfxSet([...])` replaces every cue, `CGI.sfxGet()` reads them
back, `CGI.sfxRemove(i)` deletes one, `CGI.sfxAuto()` scores from the detected beats, and
`CGI.sfxClear()` starts over. The cue list is project state: it round-trips through
`CGI.saveProject()` / `CGI.loadProject()`, and it is what `exportFrames()` writes to
`cues.json`.

## Character presets

`CGI.charPreset(i)` is **0-based** (the old 1-based table in this file was wrong):

| `i` | Preset | Suit | Accent | Lens | Web pattern | Emblem |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | Custom | — (current values are kept; `charPreset(0)` returns `false`) | | | | |
| 1 | Hero (default) | `#c8402f` | `#d6a03a` | `#d8f2ff` | off | off |
| 2 | Spider-Man | `#c41e22` | `#1b3f8f` | `#ffffff` | on | on |
| 3 | Venom | `#0b0b12` | `#1a1a24` | `#ffffff` | off | on |
| 4 | Iron Armour | `#a51c1c` | `#d9a13a` | `#bfe9ff` | off | off |

`CGI.charPresets()` returns the names in that order. The applied index is stored in the
`chPreset` fx key.

## Async semantics

- **`await CGI.renderAt(t)`** — it is `async` now. It freezes the live loop, stops the SFX
  preview, awaits `seek(t)` when a video or timeline clip is loaded, draws the frame at `t`
  and **leaves the renderer frozen** so the frame stays on screen. The live loop skips
  every tick while `frozen` is set, so you must call `CGI.freeze(false)` to resume
  (`CGI.getTime().frozen` tells you the current state). An un-awaited `renderAt` will
  race your `snapshot()`.
- **`CGI.seek(t)`** — returns a Promise that resolves `true` when the video has actually
  sought (it gives up after 1.5 s), `true` immediately for image clips and empty timelines.
- **`CGI.loadMedia` / `CGI.addClip` / `CGI.loadLayer`** — Promises that resolve
  `{ok, …}` when the file is really decoded (`loadMedia` also resolves `{ok:false, error}`
  on an HTTP or decode failure instead of rejecting).
- **`CGI.exportCharacter()` / `CGI.makerExport()`** — Promises that resolve `{ok, bytes}`
  once the glTF exporter has finished and the download has been fired.
- **`CGI.exportVideo(opts)`** — Promise → WebM Blob. Rejects with
  `'recorder captured no video frames …'` when the machine was too slow to capture
  anything; `{scale: 0.5}` renders at half size and is much more likely to finish.
- **`CGI.exportFrames()`** — Promise → `{ok, frames, bytes, audio}` (or `{ok:false, error}`).
  The frame format comes from the `#seqFmt` select, which **defaults to JPEG** (`jpg`), not
  PNG — switch it to `png` before exporting if you want PNGs. The zip contains
  `frame_00000.jpg …` plus `audio.wav` and `cues.json` when `sfxOn` is on and cues exist
  (`audio: true` in the result).
- **`CGI.sfxRenderWav()`** — Promise → `ArrayBuffer` (or `null` if the SFX engine is
  missing).

## Per-feature notes

Layers: `CGI.loadLayer(n, fileOrUrl)` adds a clip/image to layer n (2, 3 or 4) and turns
it on, `CGI.clearLayer(n)` drops it. `CGI.loadLayer2(fileOrUrl)` is kept as an alias.
Per layer: `lNIn` / `lNOut` / `lNDiss` = cross-dissolve in/out times and duration
(seconds); `lNMaskOn`, `lNShape` (0 ellipse, 1 rect), `lNMX/MY/MW/MH`, `lNFeather`,
`lNInvert` cut the layer out. `layerOrder` 0–5 picks the bottom→top order of layers 2, 3, 4.
`lNBlend`: 0 normal · 1 screen · 2 add · 3 multiply · 4 overlay · 5 difference.

Timeline: `CGI.addClip(file)` appends, `CGI.getClips()` lists, `CGI.setClipTrim(i, in, out)`
trims, `CGI.clearTimeline()` empties. `xDissolve` (default 0.6 s) is the cross-dissolve at
each cut.

Captions: `CGI.loadSrt(text)` parses SRT/VTT text and turns the overlay on;
`CGI.setCaptions([{t0,t1,text}])`, `CGI.getCaptions()`.

Audio: `CGI.getBeats()` returns the detected beat times (seconds) for the loaded clip;
`CGI.analyseAudio(file)` re-runs detection. `beatSync`: 0 off · 1 flash · 2 zoom punch ·
3 glitch, scaled by `beatStrength`.

Range: `CGI.setRange(on, from, to)` limits both export paths and the WAV bounce to that
span; `CGI.getRange()` reads it.

3D scene: `t3dOn` is a normal fx key now — the three.js scene renders (and its arena
animates) even with no clip loaded, and `cannon-es` physics steps in `render()` whenever
`physOn` is on, clip or no clip. The renderer uses ACES filmic tone mapping, a PMREM
environment map, shadow-casting lights, exponential fog, a gradient sky dome, rising
embers and procedural bump / roughness maps.

Physics: `CGI.physicsDrop()` spawns a crate, `CGI.physicsReset()` respawns the arena
crates, `CGI.physicsSet({physOn, physGravity, physChar})` sets the controls,
`CGI.physicsInfo()` returns body count and heights.

Paint: `CGI.paintOn(1)`, `CGI.paintStroke([[x,y],…], {color, width, alpha})`,
`CGI.paintLine`, `CGI.paintRect`, `CGI.paintCircle`,
`CGI.paintText(text, x, y, {size, color, font})`, `CGI.paintClear()` — coords are 0..1
fractions of the frame.

Character export: `CGI.exportCharacter()` downloads the current built character as a `.glb`.

Model maker: `CGI.makerAdd(shape, x, y, z, size, colour)`, `CGI.makerCount()`,
`CGI.makerUse()`, `CGI.makerExport()`, `CGI.makerClear()`.

Other calls: `CGI.loadLut(cubeText)`, `CGI.loadModel(objText)`, `CGI.undo()`, `CGI.redo()`,
`CGI.saveProject()`, `CGI.loadProject(json)`.

## Limits worth knowing

- Source video is trimmed to 30 s.
- Export is real-time `MediaRecorder` capture of the canvas → WebM (VP9) with an Opus
  audio track (SFX mix + clip audio).
- Per-pixel effects are CPU loops on the fallback path and shader work on the WebGL2 path;
  720p is the safe default, 1080p is slow with heavy stacks.
- three.js and cannon-es are imported from a CDN on load — with the network blocked the
  rest of the editor still works, but the 3D scene, physics, `.glb` import/export and
  `exportCharacter`/`makerExport` do not.
- `renderAt` leaves the renderer frozen — always `await` it and call `freeze(false)` before
  returning to live playback.

## v40.0 — realism wave 2

New keys (5): `bloom2`, `halThresh`, `lensDirt`, `veil`, `heroLife`. Sky: display-referred radiance, sun disc + corona, rebuilt cloud ring, skyline rings + river + bridge, golden-hour sun. Atmosphere: fog balance, god-ray screen-blend + sun-coverage gate, street shaft cards, puddle damping. Street furniture (lamps, signals, hydrants, bins, scaffold, awnings, neon, cart), leaf-card trees with wind, two-radius bloom + halation mask + anamorphic streak + lens dirt + CPU/GL glow parity, hero idle life layer, face (cornea UV re-projection so the iris shows, catch-lights, lips, hair strand shell), performance (Reflector pass stubbing, mblur scissor corner, RT gates).

## v39.0 — realism wave 1

New keys (18): `fxCityDetail`, `t3dKey`, `t3dShadowDir`, `camLookY`, `handheld`, `handheldSeed`, `lensBreath`, `letterboxRatio`, `filmCurve`, `curveSat`, `blackPoint`, `whitePoint`, `splitTone`, `satRed`, `satBlue`, `hlGuard`, `bloomThresh`, `caEdge`. New method: `CGI.camInfo()`. New LUT `daylight_grade.cube` (v40: black 0.020, white 0.959, slope 1.105). New `hero_textures.js` (14 textures: suit/cape/skin/hair/shield maps + normals/roughness). Buildings: facade in metres, inset windows, storefronts, roofs, grime. Cars: lofted body, wheels, glass, lamps, 4 body types. Road: Reflector on roadH, asphalt, puddles, crosswalk, kerbs, sidewalks.

## v38.0 — wave 3 (sky, fog, spray, AO, SSR, AA, speed lines)

New fx keys (9): `aa` (supersampling 0..1), `ssao` (screen-space ambient occlusion), `ssr` (reflection probe env for cars/wet road), `fxSpray` (water spray + puddle ripples, default 1), `vfog`, `vfogHeight` (volumetric ground fog), `speedlines`, `impactFrame`, `t3dHaze` (sun-aware aerial perspective, default 0.5). New methods: `CGI.ssaoInfo()`, `CGI.probeInfo()`. `flare` now follows the sun. Street props: manholes, drains, fire escapes, meters, cones, bus stop.

## v37.0 — realism pass (merged from 20 tested patches)

New fx keys (31 since v35): `t3dWorld` (0 night arena / 1 New York day), `t3dSun`, `ch2On`, `ch2X`, `ch2Y`, `ch2Z`, `ch2Yaw`, `ch2Anim`, `ch2Scale` (Superman), `ch3On`, `ch3X`, `ch3Y`, `ch3Z`, `ch3Yaw`, `ch3Anim`, `ch3Scale` (Hulk), `fxHeat`, `fxShock`, `fxFlash`, `fxTrail`, `t3dClouds`, `dof`, `dofFocus`, `mblur`, `godrays`, `t3dTerrain`, `t3dShadowSoft`, `ch2Pose`, `ch3Pose`, `fxDebris`, `lutStrength`, `cloth` (procedural cape cloth, v37.1).
New methods: `CGI.loadLut(cubeText)`, `CGI.dofFocusForTarget()`, `CGI.dofFocusDistance(v)`, `CGI.dofInfo()`, `CGI.mblurStats()`.
Also in the repo: `hero_textures.js` (procedural hero/VFX textures), `daylight_grade.cube` (33^3 daylight LUT, load with `CGI.loadLut`), `make_daylight_lut.py`.

## What changed in v31

- **Sound FX Studio**: new pure-JS `CGISfx` engine with 21 procedural generators, a cue
  list (`audioCues`), 11 `sfx*` API methods, the `sfxOn` / `sfxMaster` / `sfxClip` fx keys,
  SFX muxed into `exportVideo()` and `audio.wav` + `cues.json` added to the `exportFrames()`
  zip.
- **Realism VFX**: `sharpen`, `halation`, `streak` (anamorphic), `rays` (light shafts) and
  `trail` (motion feedback) — all keyable — plus three.js upgrades (ACES tone mapping,
  PMREM environment, shadows, fog, sky dome, embers, bump maps) and the new
  `3D Scene (three.js)`, `Physics (cannon-es)` and `Paint brush` control groups.
- **API fixes**: `setFx` coerces/clamps and takes an object (`{ok, applied, errors}`);
  `renderAt` is async and freezes; `loadMedia` / `loadLayer` / `addClip` / `exportCharacter`
  / `makerExport` return Promises; `state()` reports far more; `saveProject()` is now
  `{v:2, …}` and carries the cues, captions and range; `applyPreset` / Reset restore
  `DEFAULT_FX` instead of zeroing keys (so `speed` no longer becomes 0).
- **New methods**: `describe`, `freeze`, `getTime`, `setOutput`, `setPreviewScale`,
  `setEngine`, `setClipTrim`, `physicsSet`, `lastExport`, and the `sfx*` family.
- **Corrections to this file**: `charPreset` is 0-based (0 Custom, 1 Hero, 2 Spider-Man,
  3 Venom, 4 Iron Armour); `exportFrames()` defaults to JPEG, not PNG; `renderAt(t)` does
  seek the media; the `setFx` key list is now complete (176 keys, 27 keyable).
- **v32.0**: the three.js character is a **real human** by default (`fx.chReal` = 1): `models/human.glb` — MakeHuman
  CC0 hm08 base mesh with skin, eyes, brows, lashes, teeth, short hair, shirt, jeans and shoes (9 textures, 3.8 MB then, 5.1 MB with the v33.0 detail maps),
  a 53-bone MakeHuman game_engine skeleton with MPFB weights, and four clips `idle`, `walk`, `run`, `fly` that follow
  `t3dAnim` (0/1/2/3) with a 0.28 s crossfade. `chReal` = 0 brings the old primitive robot back. `state().human`
  reports `{on, want, ready, ragdoll, clips}`. 177 fx keys, 28 keyable.
- **v33.0** — realism and physics pass. (1) **Reflections**: a three.js `Reflector` plane 1 mm above the dais
  top (alpha-blended over the stone by `t3dRefl`, custom shader uniform `uStrength`), `t3dReflRes` render-target
  size, `t3dWet` lowering the stone roughness, `t3dEnv` scaling `envMapIntensity` on the stone, bronze, ground,
  gold, suit and human materials, and a cool fill light. Materials upgraded: bronze → `MeshPhysicalMaterial`
  with clearcoat, gold/suit clearcoat raised, stone/ground glossier so the braziers reflect. (2) **Human detail**:
  `models/human.glb` (now 5.1 MB) carries a skin normal map, skin roughness map, cloth roughness map and a
  `KHR_materials_clearcoat` eye cornea; the loader sets per-material `envMapIntensity`/`normalScale`; a soft
  contact-shadow decal grounds the feet on the mirror; defaults `t3dRefl` 0.45, `t3dEnv` 0.9. (3) **Physics**:
  `chRagdoll` turns the human into a cannon-es ragdoll (15 bodies, 14 cone-twist joints, a static plane at the dais
  top y = 0.22, pelvis-driven); API `CGI.ragdoll(on)`, `CGI.ragdollBlast(x, y, z, power)`, `CGI.ragdollInfo()`;
  `state().human.ragdoll` reports it. (4) Fixes: the human clip pose is now a pure function of `t`
  (`action.time = t * t3dClipSpeed`, manual 0.28 s weight fade) so scrubbing and offline frames are deterministic;
  `coreLight` moved out of the hidden robot group and dimmed to a rim when the human is shown; the physics collider
  follows the visible character; the GLB is prefetched so the robot never flashes; presets/Reset keep `chReal` and
  `chRagdoll`; `chReal` is no longer keyable. 182 fx keys, 31 keyable.
- **v34.0** — the world, light and physics pass. (1) **World** (all procedural, see `docs/WORLD.md`): stone-paved
  ground (canvas paving map + bump), two-step dais with a rune ring and bronze studs, 8 fluted pillars with
  bands and banner crests, 4 tripod lathe braziers with coals, flame planes, a shadow-casting point light and
  an additive light shaft each, 4 rune obelisks, an arch gate with a glowing portal, 14 displaced boulders,
  a 1024×512 sky canvas with 900 stars and a moon, a cool moon light, dust motes and rising embers.
  (2) **Shadows/light**: new keys `t3dShadows`, `t3dFog`, `t3dVol`, `t3dMoon`; key light 2048, two brazier
  point lights 1024 with `normalBias`, shadow toggle, fog density control. (3) **Physics**: static cannon-es
  colliders for the dais, pillars, braziers, obelisks, arch and boulders; `physRestitution` wired to
  `world.defaultContactMaterial`; solver 14 iterations, `allowSleep`; crates spawn on the dais top with
  seeded RNG, damping and sleep; `world.step(1/120, dt, 8)`; the kinematic character collider now carries a
  real velocity. (4) **Docs**: new `docs/AI_PLAYBOOK.md`, `docs/COOKBOOK.md`, `docs/WORLD.md`, `examples/shot.js`,
  new AI-first `README.md`. 186 fx keys, 35 keyable.
- **v35.0** — six merged feature passes. (1) **Light / shadow**: `shadowMap.autoUpdate = false` with a
  single `shadowMap.needsUpdate = true` per frame in `renderThree` (the Reflector's inner pass no longer
  re-renders the shadow maps), hemisphere 0.55 → 0.32, fill light 0.35 → 0.20, every `envMats` base
  × 0.60, key light (5, 9, 6) → (-7, 4.6, -2) so the hero's shadow falls across the dais, rim 0.9 → 1.4,
  brazier point light (2.6, 12, 2) → (3.0, 16, 1.6) with the flicker × 1.5. (2) **World**: boulders
  welded (position-based 2-octave displacement on icosahedron detail 2 instead of per-vertex jitter),
  bronze sconces with shadowless point lights on the 4 bare pillars, 8 iron chain catenaries between the
  capitals, and a fogged r 58 hill silhouette ring hiding the ground/sky seam. (3) **Human**
  (`loadHumanGLB`): skin 0.62/0.55/0.48, env base 0.45, normalScale 0.45; eyes clearcoat 1.0,
  roughness 0.04, env 1.6, emissive 0.03; teeth roughness 0.25 / env 0.7; hair `alphaTest` 0.3 +
  `alphaToCoverage` + `depthWrite`; brows and lashes `alphaTest` 0.3, still blended, `depthWrite: false`.
  (4) **Mirror**: new `t3dReflMode` (0 = alpha blend, 1 = wet-stone fresnel) with a lazily built opaque
  fresnel `Reflector` (512² RT, fbm stone texture, fresnel mix driven by `t3dRefl`).
  (5) **Camera**: new `CGI.cameraMove(name, t0, t1, opts)` with the `CAM_MOVES` table (`orbit`,
  `push-in`, `crane-up`, `reveal`, `face`) and the new keyable fx key `t3dShake` (deterministic handheld
  noise in `renderThree`, read from the effective fx). (6) **Performance**: new `t3dQuality` preset
  (0 low / 1 medium / 2 high) — `QUALITY` table + `applyQuality(q)` driving the key shadow map size, the
  first brazier's shadow, the Reflector render target, shaft opacity (`T.qShafts`) and the moon fill;
  the preset wins over `t3dReflRes` for the reflection resolution. 189 fx keys, 37 keyable.
- **v31.2**: `physicsClear()` removes all cannon-es bodies and their meshes (clean arena for renders);
  with `physicsSet({physOn: 0})` nothing falls afterwards.
- **v31.1**: `renderThree()` uses the effective fx (keyframed 3D camera orbit, light, height,
  animation mode and colours now animate); 8 new keyable params: `t3dYaw`, `t3dPitch`,
  `t3dDist`, `t3dHeight`, `t3dSpin`, `t3dLight`, `t3dAnim`, `t3dOpacity`.

Realism checklist and technique map: `docs/REALISM.md` (lighting, shadows, textures, reflections, grading, quality gates).

After you improve something: write a training record and push it back — `training/README.md` (schema, rubric, `node scripts/contribute.mjs <record.json>`).

For voiceovers and audio: `docs/AUDIO_LAB.md` (tools: `tools/audio_lab.py`, `tools/dub_video.sh`, `tools/audio_qc.sh`), `docs/STUDIO_VOICE.md` (the studio narrator voice), `docs/VOICE_PROFILES.md`, `docs/EMOTION_WRITING.md`.
