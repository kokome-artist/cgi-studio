# Making a realistic 3D-style video with CGI Studio

A recipe for an agent (or a person) driving this editor end to end, for CGI Studio v32.0.

Start with `CGI.describe()` — it returns the live schema (`fx`: 177 keys with type, range
and default; `methods`: 79; `keyable`: 28; `sfx`: 21 generators with their parameters).
Everything below is a shortcut through that list.

## 1. Source plate
- Real footage or a rendered plate works best: import it, the editor only *adds* look.
- If there is no footage, render a plate: a sky gradient, sun glow, mountain ridges,
  foreground silhouettes, drifting particles — 24 fps PNG sequence → h264 mp4.
- Keep the source ≤ 30 s (the editor trims to 30 s).

## 2. Look
1. `CGI.applyPreset('Cinematic')` — contrast, saturation, temperature, vignette, bloom,
   letterbox, grain.
2. Push bloom on the highlights only: `CGI.setFx('bloom', 0.45)`.
3. Add depth haze: `CGI.setFx('lift', 0.06)`.
4. Optional LUT: `CGI.loadLut(cubeText)` then `CGI.setFx('lutOn', 1)`.
5. Mask the grade to the subject when the sky should stay clean:
   `CGI.setFx('maskOn', 1)`, `maskShape`, `maskX/Y/W/H`, `maskFeather`.
6. Realism pass — the v31 keys, all keyable:
   `CGI.setFx({ sharpen: 0.3, halation: 0.35, streak: 0.25, rays: 0.2, trail: 0.4 })`
   (`sharpen` unsharp mask, `halation` warm film glow around highlights, `streak`
   anamorphic horizontal flare, `rays` light shafts, `trail` motion feedback).
   Set several at once with the object form: `CGI.setFx({...})` returns
   `{ok, applied, errors}` and clamps every value to the control range.

## 3. 3D
- Built-in rig: `CGI.setFx('charOn', 1)`; turn with `charRotY`, tilt with `charRotX`,
  pose with `charPose` (shoulder) + `charElbow`, stride with `charStride`, weapon
  `charWeapon` 1 = mace, 2 = staff, `charAura`, `charShadow`, `charProps` (1 boulder,
  2 pillar, 3 both). The tail and cape are verlet chains — `charPhysics` on, and the
  chain advances with the render time, so offline frame rendering animates it too.
- Imported model: `CGI.loadModel(objText)` then `CGI.setFx('modelOn', 1)` — the OBJ is
  auto-normalised to 1.9 units tall with feet at y = 0, and shares the character
  transform (turn / tilt / scale / position / colour).
- three.js scene: `CGI.setFx('t3dOn', 1)` — it renders even with no clip loaded, with ACES
  tone mapping, a PMREM environment map, shadows, fog, a sky dome and rising embers.
  Orbit with `t3dYaw` / `t3dPitch` / `t3dDist`, animation with `t3dAnim`
  (0 idle, 1 walk, 2 run, 3 fly).
- Physics: `CGI.setFx('physOn', 1)` steps the cannon-es world every frame (clip or no
  clip); `CGI.physicsDrop()`, `CGI.physicsReset()`, `CGI.physicsSet({physGravity})`,
  `CGI.physicsInfo()`.
- Character presets are 0-based: `CGI.charPreset(1)` Hero, 2 Spider-Man, 3 Venom,
  4 Iron Armour.

## 4. Motion
Keyframes over the clip, not a single ramp:
```js
CGI.setKey('zoom', 0, 1.0);  CGI.setKey('zoom', 30, 1.18, 'ease');
CGI.setKey('bloom', 0, 0.2); CGI.setKey('bloom', 30, 0.75, 'ease');
CGI.setKey('charRotY', 0, -20); CGI.setKey('charRotY', 30, 20, 'ease');
```

## 5. Audio and sound effects
The export carries the source clip's audio track (level: `sfxClip`, default 0.8). On top of
it, the built-in **Sound FX Studio** synthesises a score with no samples:

```js
CGI.sfxClear();
CGI.sfxAdd('whoosh', 0.4, { gain: -10, pan: -0.3, p: { bright: 0.6, sweep: 0.8 } });
CGI.sfxAdd('metalClash', 1.5, { gain: -2, pan: 0.15, p: { size: 0.75, bright: 0.6, ring: 0.65 } });
CGI.sfxAdd('explosion', 2.6, { gain: -1, p: { size: 0.7, tail: 0.55 } });
CGI.sfxAdd('thunder', 4.0, { gain: -8, p: { distance: 0.4 } });
CGI.sfxAdd('rain', 0, { gain: -18, len: 2 });          // len = length multiplier
CGI.setFx({ sfxOn: 1, sfxMaster: -2 });
CGI.sfxAuto();                                          // or score from the detected beats
await CGI.sfxRenderWav();                               // 16-bit stereo WAV as an ArrayBuffer
```

A cue is `{type, t, gain, pan, pitch, len, seed, p}` — `CGI.sfxList()` gives the 21
generators and their parameter names/ranges. Rendering is deterministic — a cue's noise is
seeded from its `seed`, type and position in the list, so the same cue list always renders
the same audio.
The mix is muxed into `exportVideo()`, and `exportFrames()` puts `audio.wav` and
`cues.json` in the zip. For narration + score, cut the dialogue to the picture length and
mux it at the encode step.

## 6. Render
Real-time `exportVideo()` is fine for light stacks. For anything heavy use the offline
path — it is frame-accurate:
```js
for (let i = 0; i < fps * 30; i++) {
  const t = i / fps;
  await page.evaluate(async t => { await CGI.renderAt(t); }, t);   // renderAt is async: it seeks, draws and freezes
  const jpg = await page.evaluate(() => document.getElementById('out').toDataURL('image/jpeg', 0.95));
  // save frame_00000.jpg …
}
await page.evaluate(() => CGI.freeze(false));   // renderAt leaves the live loop frozen — release it
```
then `ffmpeg -framerate 24 -i frame_%05d.jpg -i audio.wav -c:v libx264 -crf 19 -pix_fmt yuv420p -c:a aac out.mp4`.

`renderAt(t)` **must be awaited**: it freezes the live loop, seeks the video, draws the
frame and stays frozen until `CGI.freeze(false)`. Never call it un-awaited and then
`snapshot()`.

Two tips for the real-time path: `CGI.exportVideo({ scale: 0.5 })` captures at half size
and is far more likely to finish on a slow machine (a plain `exportVideo()` rejects with a
clear message if no frames were captured); and `CGI.exportFrames()` renders the zip
offline — its frame format follows the `#seqFmt` select, which **defaults to JPEG**, so set
it to `png` if you want PNG frames. `CGI.state()` tells you the current `seqFmt`, `fps`,
`outW` / `outH` and `engine`.

## 7. What it is not
Software 2D compositing plus a small 3D pipeline (three.js with ACES tone mapping, a PMREM
environment, shadows, fog and procedural bump maps): no ray tracing, no path tracing, no
motion blur, and the 2D effect stack has no depth buffer. It grades, composites, animates
and renders; realism comes from the plate, the grade and the light, not from the model.
