# Making a realistic 3D-style video with CGI Studio

A recipe for an agent (or a person) driving this editor end to end.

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

## 3. 3D
- Built-in rig: `CGI.setFx('charOn', 1)`; turn with `charRotY`, tilt with `charRotX`,
  pose with `charPose` (shoulder) + `charElbow`, stride with `charStride`, weapon
  `charWeapon` 1 = mace, 2 = staff, `charAura`, `charShadow`, `charProps` (1 boulder,
  2 pillar, 3 both). The tail and cape are verlet chains — `charPhysics` on, and the
  chain advances with the render time, so offline frame rendering animates it too.
- Imported model: `CGI.loadModel(objText)` then `CGI.setFx('modelOn', 1)` — the OBJ is
  auto-normalised to 1.9 units tall with feet at y = 0, and shares the character
  transform (turn / tilt / scale / position / colour).

## 4. Motion
Keyframes over the clip, not a single ramp:
```js
CGI.setKey('zoom', 0, 1.0);  CGI.setKey('zoom', 30, 1.18, 'ease');
CGI.setKey('bloom', 0, 0.2); CGI.setKey('bloom', 30, 0.75, 'ease');
CGI.setKey('charRotY', 0, -20); CGI.setKey('charRotY', 30, 20, 'ease');
```

## 5. Audio
The export carries the source clip's audio track. For narration + score, cut the
dialogue to the picture length and mux it at the encode step.

## 6. Render
Real-time `exportVideo()` is fine for light stacks. For anything heavy use the offline
path — it is frame-accurate:
```js
for (let i = 0; i < fps * 30; i++) {
  const t = i / fps;
  await page.evaluate(async t => { await CGI.seek(t); CGI.renderAt(t); }, t);
  const png = await page.evaluate(() => document.getElementById('out').toDataURL('image/png'));
  // save frame_00000.png …
}
```
then `ffmpeg -framerate 24 -i frame_%05d.png -i audio.wav -c:v libx264 -crf 19 -pix_fmt yuv420p -c:a aac out.mp4`.

## 7. What it is not
Software 2D + a small 3D pipeline: no ray tracing, no PBR textures, no motion blur,
no depth buffer. It grades, composites, animates and renders; realism comes from the
plate and the grade, not from the model.
