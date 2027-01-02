# CGI Studio cookbook — copy-paste recipes

Recipes for driving `window.CGI` from an AI agent (Playwright / Puppeteer / MCP browser). Every key and
method below is from `AGENTS.md` (CGI Studio **v38.0** — 230 fx keys, 89 methods, 77 keyable params,
21 SFX generators). When in doubt, ask the page: `CGI.describe()`.
Load the page first: `await page.goto('https://kokome-artist.github.io/cgi-studio/');`

`CGI.setFx(key, value)` and `CGI.setFx({key: value, …})` both coerce and clamp to the control schema;
the object form returns `{ok, applied, errors}`. Anything marked **await** is async.

## 1. Load a clip or an image as media

```js
await page.evaluate(url => CGI.loadMedia(url), '/assets/hero.mp4');   // Promise → {ok,name,duration,index}
await page.waitForFunction(() => CGI.state().hasVideo);
await page.evaluate(url => CGI.loadMedia(url), '/assets/bg.jpg');      // a still works the same way
CGI.state().hasImage;                                                  // true
await page.evaluate(() => CGI.addClip('/assets/second.mp4'));          // append to the timeline
CGI.getClips();   // [{name, dur, start, in, out, eff, isVideo}]
```
**When to use:** at the top of every session — nothing renders until a plate is in.
## 2. Turn on the 3D arena and pick a camera

```js
CGI.setFx({
  t3dOn: 1,          // show the three.js arena — load a clip/image first (render() needs a media source)
  t3dYaw: 0.6,       // orbit yaw -3.14…3.14      t3dPitch: 0.28,   // -0.2…1.2 (low = heroic)
  t3dDist: 7.5,      // distance 2.5…16           t3dSpin: 0.5,     // turn speed -3…3
  t3dLight: 1.2,     // key light 0…4             t3dHeight: 0,     // height -0.2…2
  t3dGround: 1, t3dGrid: 0,
});
```
**When to use:** when the built-in arena is the plate instead of imported footage.
## 3. The real human character

```js
CGI.setFx({
  chReal: 1,          // 1 = human.glb (default), 0 = primitive robot
  chHeight: 1, chTorso: 1, chHead: 1, chArm: 1, chLeg: 1,   // 0.6 … 1.6 body shaping
  t3dAnim: 1,         // 0 idle · 1 walk · 2 run · 3 fly  (0.28 s crossfade)
  t3dClipSpeed: 1,    // 0 … 3
});
CGI.state().human;    // {on, want, ready, ragdoll, clips}

CGI.setFx('chRagdoll', 1);        // or CGI.ragdoll(1) — 15 bodies, 14 cone-twist joints
CGI.ragdollInfo();                // {on, bodies, constraints, groundAdded, y:[…]}
CGI.ragdollBlast(0, 1.2, 0, 6);   // impulse bodies within 3 m → hit count
CGI.ragdoll(0);                   // back to the clip pose
```
**When to use:** the human is the subject — walk/run cycles for motion, ragdoll for a fall or hit.
## 4. Reflections and wet stone

```js
CGI.setFx({
  t3dRefl: 0.6,     // planar Reflector alpha-blended over the dais stone, 0 … 1
  t3dReflRes: 512,  // render-target size: 256 (software-GL safe) / 512 / 1024
  t3dEnv: 1.4,      // envMapIntensity on stone, bronze, ground, gold, suit, human, 0 … 3
  t3dWet: 0.8,      // lowers stone roughness 0.80 → 0.25, 0 … 1
});
```
**When to use:** a mirror-wet temple floor — the biggest realism win in the 3D scene (drop `t3dReflRes` to 256 on a slow machine).

## 5. Lighting a shot

```js
CGI.applyPreset('Cinematic');                   // resets to DEFAULT_FX, then the preset's look
CGI.setFx({
  t3dLight: 1.6, t3dEnv: 1.2,                  // key light + environment fill
  bloom: 0.45, halation: 0.35,                 // highlight glow, warm film halation
  exposure: 0.08, vignette: 0.35, letterbox: 1, grain: 0.12, sharpen: 0.3,
  streak: 0.2, rays: 0.2,                      // anamorphic flare, light shafts
});
CGI.loadLut(cubeText); CGI.setFx('lutOn', 1);   // .cube 3D LUT text → grade
```
**When to use:** the look pass, right after media and the 3D scene are set up.
## 6. Camera moves with keyframes

```js
// 3-key push-in: wide → medium → tight
CGI.setKey('t3dDist', 0, 9.0, 'ease');  CGI.setKey('t3dDist', 3, 6.5, 'ease');  CGI.setKey('t3dDist', 6, 4.2, 'ease');
CGI.setKey('t3dYaw', 0, -0.4, 'ease');  CGI.setKey('t3dYaw', 6, 0.5, 'ease');
CGI.setKey('zoom',   0, 1.0, 'linear'); CGI.setKey('zoom',   6, 1.25, 'ease');

// hold: two keys at the same value
CGI.setKey('bloom', 2, 0.2, 'hold');  CGI.setKey('bloom', 4, 0.2, 'hold');
CGI.getKeys();  CGI.clearKeys('zoom');   // read tracks / drop one (no arg = all)
```
**When to use:** any time the shot has to move. `setKey(key, t, value, ease)` takes any fx key;
`ease` is `linear`, `ease` or `hold`. For a plain two-key move: `CGI.setRamp('zoom', true, 1.6)`.

## 7. Physics props

```js
CGI.setFx({ physOn: 1, physGravity: 9.82, physChar: 1, physRestitution: 0.35 });
CGI.physicsDrop();                     // spawn one crate
CGI.physicsReset();                    // respawn the arena crates
CGI.physicsSet({ physGravity: 14 });   // subset of physOn / physGravity / physChar
CGI.physicsInfo();                     // {n, y:[…], char}
CGI.physicsClear();                    // remove every body + mesh → clean dais for renders
```
**When to use:** debris and impacts; call `physicsClear()` before a clean hero render.
## 8. Sound design with the CGISfx engine

```js
CGI.sfxClear();
CGI.sfxAdd('whoosh',     0.4, { gain: -10, pan: -0.3, p: { bright: 0.6, sweep: 0.8 } });
CGI.sfxAdd('metalClash', 1.5, { gain: -2,  pan: 0.15, p: { size: 0.75, bright: 0.6, ring: 0.65 } });
CGI.sfxAdd('explosion',  2.6, { gain: -1,  p: { size: 0.7, tail: 0.55 } });
CGI.sfxAdd('rain',       0,   { gain: -18, len: 2, p: { density: 0.5 } });
CGI.setFx({ sfxOn: 1, sfxMaster: -2, sfxClip: 0.6 });   // master gain dB, clip-audio level
const wav = await CGI.sfxRenderWav();                    // ArrayBuffer, 16-bit stereo
```

A cue is `{type, t, gain, pan, pitch, len, seed, p}` (`gain` -24…12 dB, `pan` -1…1, `pitch` -12…12
semitones, `len` 0.25…4). Generators: `metalClash` `metalHit` `metalRing` `bell` `thud` `explosion`
`boom` `subDrop` `whoosh` `swing` `drumHit` `riser` `shimmer` `zap` `powerUp` `thunder` `rain`
`wind` `footsteps` `heartbeat` `glassBreak` — `CGI.sfxList()` gives their parameters. `sfxAuto()`
scores from the detected beats; `sfxPreview(0)` / `sfxStop()` audition; `sfxDownload()` saves the `.wav`.

**When to use:** scoring any shot — the mix is muxed into `exportVideo()` and lands in the `exportFrames()` zip as `audio.wav` + `cues.json`.

## 9. Exporting a video vs rendering frames

```js
// (a) real-time MediaRecorder capture → WebM Blob (also fires a browser download)
const blob = await CGI.exportVideo();                 // opts: {scale} 0.25 … 1
const half = await CGI.exportVideo({ scale: 0.5 });   // safer on a slow machine
CGI.lastExport();                                     // {mime, bytes, audio, clipAudio, cues}

// (b) frame-accurate: renderAt + snapshot, encode yourself
await CGI.renderAt(t);        // ASYNC — seeks, draws, leaves the loop frozen
const png = CGI.snapshot();   // PNG data URL of the output canvas
await CGI.freeze(false);      // hand the live loop back
```

`CGI.exportFrames()` is the third option: an offline zip of frames + `audio.wav` + `cues.json`
(`{ok, frames, bytes, audio}`); its frame format follows `CGI.state().seqFmt`, which **defaults
to JPEG** — switch `#seqFmt` to `png` first for PNGs. `CGI.setRange(1, 0, 6)` limits both paths
and the WAV bounce to that span.

**When to use:** `exportVideo()` for a quick deliverable; `renderAt`+`snapshot` when the stack is heavy or the output must be frame-exact.
## 10. Full mini-shot — 6 seconds, frame-accurate

```js
// ---- setup ---------------------------------------------------------------
await page.evaluate(async () => {
  await CGI.loadMedia('/assets/plate.mp4');            // or a still: '/assets/bg.jpg'
  CGI.setFx({ t3dOn: 1, t3dYaw: -0.4, t3dPitch: 0.3, t3dDist: 9, t3dLight: 1.6,
              t3dRefl: 0.6, t3dWet: 0.8, t3dEnv: 1.3,
              chReal: 1, t3dAnim: 1, chHeight: 1.05,
              bloom: 0.4, halation: 0.35, vignette: 0.35, grain: 0.12,
              sharpen: 0.3, letterbox: 1, exposure: 0.06 });
  CGI.setKey('t3dDist', 0, 9.0, 'ease');               // ---- keyframes (6 s) ----
  CGI.setKey('t3dDist', 3, 6.5, 'ease');
  CGI.setKey('t3dDist', 6, 4.2, 'ease');
  CGI.setKey('t3dYaw',  0, -0.4, 'ease'); CGI.setKey('t3dYaw', 6, 0.5, 'ease');
  CGI.setKey('bloom',   0, 0.2, 'ease');  CGI.setKey('bloom',  6, 0.7, 'ease');
  CGI.sfxClear();                                      // ---- sound ----
  CGI.sfxAdd('rain', 0, { gain: -20, len: 3, p: { density: 0.5 } });
  CGI.sfxAdd('whoosh', 1.2, { gain: -9, pan: -0.3, p: { sweep: 0.8 } });
  CGI.sfxAdd('metalClash', 3.0, { gain: -2, p: { size: 0.75, ring: 0.65 } });
  CGI.setFx({ sfxOn: 1, sfxMaster: -2, sfxClip: 0.6 });
  CGI.setRange(1, 0, 6);                               // export only 0 … 6 s
});

// ---- render loop: 24 fps × 6 s = 144 frames -------------------------------
fs.mkdirSync('frames', { recursive: true });
for (let i = 0; i < 24 * 6; i++) {
  await page.evaluate(async t => { await CGI.renderAt(t); }, i / 24);
  const png = await page.evaluate(() => CGI.snapshot());
  fs.writeFileSync(`frames/frame_${String(i).padStart(5, '0')}.png`,
                   Buffer.from(png.split(',')[1], 'base64'));
}
await page.evaluate(() => CGI.freeze(false));          // release the frozen loop

// ---- audio + encode -------------------------------------------------------
const wav = Buffer.from(await page.evaluate(async () =>
  Array.from(new Uint8Array(await CGI.sfxRenderWav()))));
fs.writeFileSync('audio.wav', wav);
```

```bash
ffmpeg -framerate 24 -i frames/frame_%05d.png -i audio.wav \
  -c:v libx264 -crf 19 -pix_fmt yuv420p -c:a aac -shortest out.mp4
```
**When to use:** the default pipeline for a finished shot — deterministic, resumable, no
MediaRecorder frame drops.
## 11. Verifying what you built

```js
CGI.describe();   // {version, methods, fx, keyable, presets, sfx, counts, hint} — live schema
CGI.state();      // {version, three, physics, model, duration, hasVideo, hasImage, exporting, playing, gl, rate,
                  //  time, frozen, width, height, outW, outH, previewScale, fps, engine, seqFmt, beats,
                  //  audioError, sfx:{cues,engine,on}, captions, clips, layers, human:{on,want,ready,ragdoll,clips}}
CGI.getFx();      // all 186 current values        CGI.getTime();   // {time, duration, frozen, playing}
CGI.getKeys();    // keyframe tracks               CGI.physicsInfo() / ragdollInfo() / modelInfo()
```

```js
// read the pixels of the frame you just rendered (works on both the gl and cpu engines)
const stats = await page.evaluate(async () => {
  const img = new Image(); img.src = CGI.snapshot(); await img.decode();
  const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, img.width, img.height).data;
  let r = 0, gg = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
  const n = d.length / 4;
  return { w: img.width, h: img.height, mean: [r / n | 0, gg / n | 0, b / n | 0] };   // 0…255
});
```
**When to use:** after every change — a black or grey frame (mean ≈ 0 or ≈ 255) means the render failed, and `state()` / `getFx()` catch a wrong key or an unloaded clip long before export.
## Gotchas

- `CGI.renderAt(t)` is **async** and leaves the loop frozen — always `await` it, and call
  `CGI.freeze(false)` before live playback. Never `renderAt` then `snapshot` un-awaited.
- Promises: `loadMedia`, `addClip`, `loadLayer`, `seek`, `renderAt`, `sfxRenderWav`, `exportVideo`,
  `exportFrames`, `exportCharacter`, `makerExport`.
- `exportVideo()` rejects with `'recorder captured no video frames …'` when the machine was too slow
  — retry with `{ scale: 0.5 }` or switch to the frame path in recipe 10.
- Source video is trimmed to 30 s; 720p is the safe default, 1080p is slow with heavy stacks.
- `t3dSpin` multiplies absolute time, so key it only while constant.
- `sfxAdd` returns the index after the list is re-sorted — re-read `CGI.sfxGet()` before `sfxRemove(i)`.
- Character presets are 0-based: `CGI.charPreset(1)` Hero, 2 Spider-Man, 3 Venom, 4 Iron Armour.
