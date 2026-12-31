# AGENTS.md — driving CGI Studio from an AI agent

CGI Studio is a plain page with a scripting surface on `window.CGI`. Any browser agent
(Playwright, Puppeteer, an MCP browser tool, a human in devtools) can operate it.

## Load it

```js
await page.goto('https://kokome-artist.github.io/cgi-studio/');   // or file:///…/index.html
```

## Typical recipe

```js
// 1. bring in media (URL or File)
await page.evaluate(() => CGI.loadMedia('/assets/hero.mp4'));
await page.waitForFunction(() => CGI.state().hasVideo);

// 2. build the look
await page.evaluate(() => {
  CGI.applyPreset('Cinematic');
  CGI.setFx('bloom', 0.45);
  CGI.setFx('tiltY', 18);
  CGI.setFx('text', 'HANUMAN vs WUKONG');
  CGI.setFx('textSize', 72);
  CGI.setFx('particles', 1);
});

// 3. animate something across the clip
await page.evaluate(() => CGI.setRamp('zoom', true, 1.6));

// 4. check a frame without exporting
const png = await page.evaluate(() => { CGI.renderAt(1.5); return CGI.snapshot(); });

// 5. render the file
const blob = await page.evaluate(async () => {
  const b = await CGI.exportVideo();
  return await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
});
```

`exportVideo()` triggers a browser download as well as resolving the Blob, so in a
headless run allow downloads (`Page.setDownloadBehavior`) and pick the file up from
the download folder.

`exportVideo()` is a real-time `MediaRecorder` capture: heavy effect stacks slow the
render loop and the capture frame rate drops with it. For frame-accurate output render
offline instead:

```js
for (let i = 0; i < 24 * 30; i++) {
  const t = i / 24;
  await page.evaluate(async t => { await CGI.seek(t); CGI.renderAt(t); }, t);
  const jpg = await page.evaluate(() => document.getElementById('out').toDataURL('image/jpeg', 0.95));
  // save jpg, then ffmpeg the frame sequence with the audio
}
```

## Keys accepted by `CGI.setFx`

`zoom, rotate, flipH, flipV, tiltX, tiltY, exposure, contrast, saturation, temperature,
tint, gamma, posterize, invert, chromaOn, chromaColor, chromaTol, chromaSmooth, blur,
bloom, edge, pixelate, glitch, scanlines, grain, vignette, particles, particleDensity,
flare, letterbox, text, textSize, textY, textColor`

- `particles`: 0 none · 1 sparks · 2 dust · 3 rain · 4 snow
- `charWeapon`: 0 none · 1 mace (gada) · 2 staff
- booleans are 0 / 1
- `chromaColor` / `textColor`: `#rrggbb`

## Ramps

`CGI.setKey(key, t, value, ease)` puts a keyframe on a parameter at time `t`; `ease` is
`linear`, `ease` or `hold`. `CGI.clearKeys(key)` removes them, `CGI.getKeys()` reads them.
`CGI.setRamp(key, on, toValue)` still works as a two-key shortcut.
Keyable: `zoom, rotate, exposure, bloom, glitch, vignette, textY, charRotY, charX, charY,
charScale, charPose, maskX, maskFeather`.

Layers: `CGI.loadLayer(n, fileOrUrl)` adds clip/image to layer n (2, 3 or 4), `CGI.clearLayer(n)` drops it.
`CGI.loadLayer2(fileOrUrl)` is kept as an alias for layer 2.
Per layer: `lNIn` / `lNOut` / `lNDiss` = cross-dissolve in/out times and duration (seconds);
`lNMaskOn`, `lNShape` (0 ellipse, 1 rect), `lNMX/MY/MW/MH`, `lNFeather`, `lNInvert` cut the layer out.
`layerOrder` 0–5 picks the bottom→top order of layers 2, 3, 4.
`l2Blend`: 0 normal · 1 screen · 2 add · 3 multiply · 4 overlay · 5 difference.

Captions: `CGI.loadSrt(text)` parses SRT/VTT text and turns the overlay on; `CGI.setCaptions([{t0,t1,text}])`,
`CGI.getCaptions()`.

Audio: `CGI.getBeats()` returns the detected beat times (seconds) for the loaded clip;
`CGI.analyseAudio(file)` re-runs detection. `beatSync`: 0 off · 1 flash · 2 zoom punch · 3 glitch.

Range: `CGI.setRange(on, from, to)` limits both export paths to that span; `CGI.getRange()` reads it.

glTF clips: `CGI.clips3d()` lists the loaded model's animation clips, `CGI.setClip(i)` selects one.

Blender: `CGI.blenderScript()` returns the bpy script text for the current scene, `CGI.blenderDownload()` downloads it as .py.

Paint: `CGI.paintOn(1)`, `CGI.paintStroke([[x,y],…], {color, width, alpha})`, `CGI.paintLine`, `CGI.paintRect`, `CGI.paintCircle`, `CGI.paintText(text, x, y, {size, color, font})`, `CGI.paintClear()` — coords are 0..1 fractions of the frame.

Character export: `CGI.exportCharacter()` downloads the current built character as a .glb.

Character builder: `CGI.charPresets()` lists the presets, `CGI.charPreset(i)` applies one (1 Hero, 2 Spider-Man, 3 Venom, 4 Iron Armour).

Physics: `CGI.physicsDrop()` spawns a crate, `CGI.physicsReset()` respawns the arena crates,
`CGI.physicsInfo()` returns body count and heights.

Model maker: `CGI.makerAdd(shape, x, y, z, size, colour)` adds a part (0 box, 1 sphere, 2 cylinder,
3 cone, 4 capsule, 5 torus), `CGI.makerCount()`, `CGI.makerUse()` puts it in the scene,
`CGI.makerExport()` downloads a `.glb`, `CGI.makerClear()`.

Other calls: `CGI.loadLut(cubeText)`, `CGI.loadModel(objText)`, `CGI.undo()`, `CGI.redo()`,
`CGI.saveProject()`, `CGI.loadProject(json)`, `CGI.exportFrames()` (PNG sequence zip).

## Limits worth knowing

- Source video is trimmed to 30 s.
- Export is real-time `MediaRecorder` capture of the canvas → WebM (VP9) + source audio.
- Per-pixel effects are CPU loops; 720p is the safe default, 1080p is slow with heavy stacks.
- No WebGL: works in any browser including software-rendered headless Chromium.
