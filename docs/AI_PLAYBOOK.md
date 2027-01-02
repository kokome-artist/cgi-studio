# AI Agent Playbook — CGI Studio v34.0

Practical playbook for an AI agent that has just cloned this repo. `AGENTS.md` is the authoritative reference (220 fx keys, 87 methods, 67 keyable params, 21 SFX generators); this file is the *working method*. Every name and key below comes from `AGENTS.md` — do not invent any.

## 0. What this repo is

One HTML file (`index.html`, ~6200 lines) that opens from disk or from https://kokome-artist.github.io/cgi-studio/ — a browser VFX/CGI editor with a scripting surface on `window.CGI`. No build step, no server, no GPU required; three.js 0.160.0 and cannon-es 0.20.0 load from CDN (blocked network = the 2D editor still works, 3D/physics/`.glb` do not).

## 1. The 60-second quickstart

```js
const d = await page.evaluate(() => CGI.describe());   // {version, methods, fx, keyable, presets, sfx, counts, hint}
CGI.state();                                           // {hasVideo, duration, fps, outW, outH, engine, seqFmt, human:{on,want,ready,ragdoll,clips}, sfx:{cues,engine,on}, …}
await CGI.loadMedia('/path/clip.mp4');                 // Promise -> {ok, name, duration, index}
CGI.setFx('t3dOn', 1);                                 // three.js arena on — a media source must still be loaded (see step 1)
CGI.setFx({ bloom: 0.45, halation: 0.35, vignette: 0.3, letterbox: 1, sharpen: 0.3 });  // -> {ok, applied, errors}
await CGI.renderAt(1.5);                               // ASYNC: freezes, seeks, draws, stays frozen
const png = CGI.snapshot();                            // data URL of the output canvas
CGI.freeze(false);                                     // hand the live loop back
```

`setFx(key, value)` returns `true`/`false`; the object form returns `{ok, applied, errors}` — **read `errors`**. Values are coerced and clamped to the schema (`setFx('zoom', 99)` stores 2.5); an unknown key returns `false` / lands in `errors`.

## 2. The loop — never guess

1. **describe** — `CGI.describe()` once per session; `CGI.getFx()` for current values.
2. **plan** — pick the shot (section 3) and the exact keys you will touch.
3. **setFx** — batch with the object form, in one `page.evaluate`.
4. **renderAt(t)** — `await` it: it seeks, draws and leaves the renderer frozen.
5. **snapshot()** — PNG data URL; look at the frame (or diff two snapshots as strings).
6. **state()** — verify, don't assume: `hasVideo`, `duration`, `frozen`, `human.ready`, `sfx.cues`, `outW`/`outH`, `fps`, `seqFmt`, `engine`.
7. **adjust** — change one thing, re-render the same `t`, compare. `CGI.freeze(false)` to resume live playback.

One change per iteration, always at a fixed `t`, always compared against the previous snapshot.

## 3. Choosing a shot

- **2D VFX on a plate** — `loadMedia` a video or image, then grade/VFX keys: `bloom`, `halation`, `streak`, `rays`, `trail`, `grain`, `vignette`, `letterbox`, `particles` (0 none, 1 sparks, 2 dust, 3 rain, 4 snow) + `particleDensity`, `text`/`textSize`/`textFont`.
- **3D arena** — `t3dOn: 1`. three.js gives you the real human character (`models/human.glb`, `chReal: 1` by default, 53-bone rig, clips `idle`/`walk`/`run`/`fly`), a wet-stone reflective dais (`t3dRefl`, `t3dReflRes`, `t3dWet`, `t3dEnv`), eight pillared columns with banners, four lit braziers, crates, rocks, a stone arch, ACES tone mapping, a PMREM environment, shadows, fog, a sky dome and rising embers.
- **Hybrid** — arena under or over a plate: `t3dOn` + `t3dOpacity` (0–1), or put the plate on layer 2/3/4 (`CGI.loadLayer(2, url)`, `l2On`, `l2Blend`, `l2Opacity`, `l2MaskOn` …).
- **Physical play** — `CGI.physicsDrop()` (spawn a crate), `CGI.physicsReset()`, `CGI.physicsClear()` (empty the dais for a clean render), `CGI.physicsSet({physOn, physGravity, physChar})`, `CGI.physicsInfo()`; ragdoll: `CGI.ragdoll(1)`, `CGI.ragdollBlast(x, y, z, power)`, `CGI.ragdollInfo()` (15 bodies, 14 joints, static plane at the dais top y = 0.22).

## 4. Lighting & look checklist

Walk these in order and stop when the frame reads well:

- **3D light** — `t3dLight` (0–4, default 1.2) key light. **Environment** — `t3dEnv` (0–3, default 0.9) scales `envMapIntensity` on stone, bronze, ground, gold, suit and human materials; raise it before you raise `exposure`.
- **Floor** — `t3dRefl` (0–1, default 0.45) mirror strength, `t3dReflRes` 256/512/1024 (keep 256 — software-GL safe), `t3dWet` (0–1) wet gloss. **Space** — `t3dGround`, `t3dGrid`, `t3dHeight`.
- **Grade** — `exposure`, `contrast`, `saturation`, `temperature`, `tint`, `gamma`, `lift`, `gain`, plus `lutOn` with `CGI.loadLut(cubeText)` for a real `.cube` LUT.
- **Film finish** — `bloom` (0–1.5), `halation` (0–1, warm glow on highlights), `streak` (anamorphic), `rays` (light shafts), `vignette`, `letterbox`, `grain`, `sharpen`.
- **Mask the grade to the subject** when the sky must stay clean: `maskOn`, `maskShape` (0 ellipse, 1 rect), `maskX`/`maskY`/`maskW`/`maskH`, `maskFeather`, `maskInvert`.
- **Preset first, overrides after** — `CGI.applyPreset('Cinematic')` (Cinematic, Inferno, Cyberpunk, Matrix, Hologram, VHS, Noir, None). A preset restores `DEFAULT_FX` first, so keys it does not mention go back to their **defaults**, not to zero.

## 5. Camera & motion

- **Orbit** — `t3dYaw` (-3.14–3.14), `t3dPitch` (-0.2–1.2), `t3dDist` (2.5–16), `t3dSpin` (-3–3 — it multiplies absolute time, so key it only while constant or accept the jump).
- **Human clips** — `t3dAnim` 0 idle · 1 walk · 2 run · 3 fly; speed `t3dClipSpeed` (0–3).
- **Character tuning** — `charOn`, `charRotY`, `charRotX`, `charScale`, `charX`, `charY`, `charPose`, `charElbow`, `charStride`, `charWeapon` (1 mace, 2 staff), `charAura`, `charShadow`, `charProps`, `charColor`. `CGI.charPreset(i)` is **0-based** (1 Hero, 2 Spider-Man, 3 Venom, 4 Iron Armour; 0 = Custom returns `false`).
- **Keyframes, not one ramp** — `CGI.setKey(key, t, value, ease)` with `ease` = `linear` | `ease` | `hold`; two-key shortcut `CGI.setRamp(key, on, toValue)` spans 0 → duration; read with `CGI.getKeys()`, drop with `CGI.clearKeys(key)` (all with no argument).
- The 3D orbit, light, height, animation mode, colours, opacity, reflection, environment and wet gloss are keyable; the 67 keyable params are `CGI.describe().keyable`. `renderThree()` reads the **effective** (keyframed) fx, so what you key is what renders.

```js
CGI.setKey('t3dYaw', 0, 0.6);   CGI.setKey('t3dYaw', 6, 2.2, 'ease');
CGI.setKey('t3dDist', 0, 9);    CGI.setKey('t3dDist', 6, 5.5, 'ease');
CGI.setKey('t3dAnim', 0, 1, 'hold'); CGI.setKey('t3dAnim', 3, 2, 'hold');
```

## 6. Sound

- `CGI.sfxList()` — the 21 generators with parameter names and ranges. `CGI.sfxAdd(type, t, opts)` with `opts = {gain, pan, pitch, len, seed, p}` returns the new list length minus one, or `-1` when rejected. `CGI.sfxClear()` starts over, `CGI.sfxGet()` reads back, `CGI.sfxRemove(i)` deletes (re-read `sfxGet()` first — the list is sorted by `t`).
- Generators to reach for: `metalClash`, `metalHit`, `metalRing`, `thud`, `explosion`, `boom`, `whoosh`, `swing`, `drumHit`, `subDrop`, `riser`, `shimmer`, `zap`, `powerUp`, `bell`, `thunder`, `rain`, `wind`, `footsteps`, `heartbeat`, `glassBreak`.
- Cue to the picture with `CGI.getBeats()` (detected beat times) and `CGI.sfxAuto()` (a `drumHit` per beat plus a `whoosh` on each `zoom`/`exposure`/`glitch`/`shake` keyframe).
- Audition `CGI.sfxPreview(0)` / `CGI.sfxStop()`; bounce `await CGI.sfxRenderWav()` (ArrayBuffer, 16-bit stereo WAV) or `CGI.sfxDownload()`. Rendering is deterministic (seeded per cue).
- Mix keys: `sfxOn`, `sfxMaster` (-24…12 dB), `sfxClip` (source clip audio, default 0.8).

```js
CGI.sfxClear();
CGI.sfxAdd('whoosh', 0.4, { gain: -10, pan: -0.3, p: { bright: 0.6, sweep: 0.8 } });
CGI.sfxAdd('metalClash', 1.5, { gain: -2, pan: 0.15, p: { size: 0.75, bright: 0.6, ring: 0.65 } });
CGI.sfxAdd('explosion', 2.6, { gain: -1, p: { size: 0.7, tail: 0.55 } });
CGI.setFx({ sfxOn: 1, sfxMaster: -2, sfxClip: 0.6 });
```

## 7. Export

- **Real-time** — `await CGI.exportVideo()` → WebM Blob (VP9 + Opus; SFX and clip audio muxed). It also fires a browser download, so in headless runs allow downloads and collect the file. `opts = {scale}` 0.25…1. On a slow machine it **rejects** ("recorder captured no video frames") — retry with `{scale: 0.5}` or use the offline path. `CGI.lastExport()` → `{mime, bytes, audio, clipAudio, cues}`.
- **Zip** — `await CGI.exportFrames()` → `{ok, frames, bytes, audio}`; the frame format follows the `#seqFmt` select which **defaults to JPEG** — switch to `png` first. The zip carries `audio.wav` and `cues.json` when `sfxOn` is on and cues exist.
- **Span & size** — `CGI.setRange(on, from, to)` limits both export paths and the WAV bounce (`CGI.getRange()` reads it); `CGI.setOutput(w, h)`, `CGI.setPreviewScale(s)`, `CGI.setEngine('gl' | 'cpu')`.
- **Project state** — `CGI.saveProject()` (JSON string, `{v:2, fx, keys, audioCues, captions, range}`) / `CGI.loadProject(json)`; `CGI.undo()` / `CGI.redo()`.

**Offline, frame-accurate path** (then ffmpeg):

```js
for (let i = 0; i < 24 * 30; i++) {
  await page.evaluate(async t => { await CGI.renderAt(t); }, i / 24);
  // save document.getElementById('out').toDataURL('image/jpeg', 0.95) as frame_00000.jpg
}
await page.evaluate(() => CGI.freeze(false));
// ffmpeg -framerate 24 -i frame_%05d.jpg -i audio.wav -c:v libx264 -crf 19 -pix_fmt yuv420p -c:a aac out.mp4
```

## 8. Quality gates before you call it done

Check numbers, not vibes:

- **Frame count** — offline: exactly `fps × duration` files, numbered from 0, none missing; `exportFrames()` result `.frames` matches.
- **Duration** — `CGI.getTime().duration` vs the rendered length (probe the file) within ~1 frame.
- **fps / size / format** — `CGI.state().fps`, `outW`, `outH`, `seqFmt`, `engine` are what you meant.
- **No black frames** — sample 5 snapshots across the timeline (or scan the sequence): mean luminance and variance above zero. A black frame usually means no media source is loaded (`render()` needs a clip or image, the 3D scene alone renders nothing) or `renderAt` was not awaited.
- **Media really loaded** — `state().hasVideo` (or `hasImage`) true, `duration` > 0; for 3D, `state().human.ready` true before you judge the character.
- **Loudness** — check `CGI.sfxGet()` (cue count and times) and inspect `await CGI.sfxRenderWav()` for peak/RMS; anything at full scale or `sfxMaster` > 0 gets lowered.
- **Export happened** — `CGI.lastExport().bytes` > 0 and its `cues` equals `sfxGet().length`; `lastExport()` is `null` if nothing was exported.
- **Console errors** — none, and `CGI.state().audioError` empty.
- **Determinism** — `renderAt(t)` twice at the same `t`, diff the two `snapshot()` strings; they should match. A drift means a physics body or `t3dSpin` is not deterministic there (`CGI.physicsReset()` / `CGI.physicsClear()` between takes).
- **`errors` empty** from your last `CGI.setFx({...})` call.

## 9. Common mistakes that waste time

- **Guessing fx names.** `setFx` accepts the 186 keys in `AGENTS.md` and nothing else; an unknown key silently returns `false`. Use `CGI.describe()` and read `fx[i].key`.
- **Not waiting for the human.** `models/human.glb` is ~5 MB and prefetched — poll `CGI.state().human.ready` before you snapshot, or you grade an empty dais.
- **Forgetting `t3dOn: 1`.** The 3D arena is off by default (`t3dOn` default 0); you get a flat 2D frame and wonder where the pillars went.
- **Rendering before media is loaded.** `loadMedia` / `addClip` / `loadLayer` are Promises — await them, confirm `state().hasVideo`. Without a clip or image `renderAt` produces a black frame even with `t3dOn: 1`.
- **Physics props appear on their own.** `physOn` is 1 by default and `physicsReset()` spawns 6 crates on the dais; call `CGI.physicsClear()` before a clean hero shot, and `physicsReset()` when you want them.
- **Slow software renders.** In headless software WebGL a 1280×720 3D frame takes ~4–5 s (2D-only ~1 s). Set puppeteer's `protocolTimeout: 600000`, keep frame counts small (render 8–12 fps and duplicate with ffmpeg), and remember `state().human.on` only turns true after a frame has rendered.
- **Un-awaited `renderAt`.** It races `snapshot()` and leaves the loop frozen. Always `await` it, and call `CGI.freeze(false)` before live playback or a real-time export.
- **Scrub determinism.** The human clip pose is a pure function of `t` (`action.time = t * t3dClipSpeed`) and SFX render deterministically, but physics and `t3dSpin` are not: key `t3dSpin` only while constant, and reset bodies before a deterministic take.
- **Software-WebGL speed.** Rendering is CPU-bound: keep `t3dReflRes` at 256, stay at 720p, lower `setPreviewScale` while iterating, use `exportVideo({scale: 0.5})` or the offline path for heavy stacks, and never expect a heavy stack to capture in real time.
- **Preset surprise.** `applyPreset` restores `DEFAULT_FX` first — set overrides *after* it. **`charPreset` is 0-based**, and `charPreset(0)` (Custom) returns `false`. **`exportFrames()` defaults to JPEG**, not PNG.
- **`sfxAdd` index** is list length minus one *after* sorting, not your cue's slot — re-read `sfxGet()` before `sfxRemove(i)`.
- **Expecting what the tool is not.** No ray tracing, no path tracing, no motion blur, no depth buffer in the 2D stack; source video is trimmed to 30 s. Realism comes from the plate, the grade and the light.

## 10. Prompt templates

**"A cinematic 8-second clip of a hero in a temple as the camera pushes in."**
```js
CGI.setFx('t3dOn', 1);
await page.waitForFunction(() => CGI.state().human.ready);
CGI.setFx({ t3dAnim: 0, t3dRefl: 0.6, t3dWet: 0.7, t3dEnv: 1.4, t3dLight: 1.8, bloom: 0.45,
            halation: 0.35, vignette: 0.35, letterbox: 1, grain: 0.15, sharpen: 0.3 });
CGI.setKey('t3dDist', 0, 9);  CGI.setKey('t3dDist', 8, 5.5, 'ease');
CGI.setKey('t3dYaw', 0, 0.6); CGI.setKey('t3dYaw', 8, 1.2, 'ease');
await CGI.renderAt(4); CGI.snapshot();
```

**"Add a sword fight with sound."**
```js
CGI.setFx({ t3dAnim: 2, t3dClipSpeed: 1, t3dRefl: 0.55, t3dWet: 0.8 });
CGI.sfxClear();
CGI.sfxAdd('swing', 0.6, { gain: -8, p: { weight: 0.6 } });
CGI.sfxAdd('metalClash', 1.4, { gain: -2, pan: 0.2, p: { size: 0.75, bright: 0.6, ring: 0.65 } });
CGI.sfxAdd('thud', 2.4, { gain: -4, p: { weight: 0.8 } });
CGI.setFx({ sfxOn: 1, sfxMaster: -2, sfxClip: 0.5 });   // then CGI.sfxPreview(0) / sfxStop()
```

**"Make him collapse — ragdoll."**
```js
await page.waitForFunction(() => CGI.state().human.ready);
CGI.setFx('chRagdoll', 1);              // or CGI.ragdoll(1); read CGI.ragdollInfo()
CGI.ragdollBlast(0, 1.2, 0, 6);         // impulse the bodies within 3 m
CGI.physicsClear();                     // clean the crates before the take
await CGI.renderAt(2.0); CGI.snapshot(); CGI.freeze(false);
```

**"An anamorphic sci-fi grade on my footage."**
```js
CGI.applyPreset('Cyberpunk');
CGI.setFx({ bloom: 0.7, streak: 0.4, halation: 0.3, ca: 0.25, vignette: 0.4, grain: 0.2,
            sharpen: 0.35, letterbox: 1, maskOn: 1, maskShape: 0, maskFeather: 0.4 });
CGI.loadLut(cubeText); CGI.setFx('lutOn', 1);
```

**"Score it and export a 24 fps MP4."** — `CGI.sfxAuto()` → `await CGI.sfxRenderWav()` → the offline frame loop (section 7) → the ffmpeg line.

**First calls an agent should always make, in order:** `CGI.describe()` → `CGI.state()` → `CGI.getFx()` → (media) `await CGI.loadMedia(...)` → (3D) `t3dOn: 1` and wait for `state().human.ready` → `setFx({...})` → `await CGI.renderAt(t)` → `CGI.snapshot()`.

When the brief says *realistic*: read `docs/REALISM.md` — the 30-technique map, the default daylight/night look and the quality gates.
