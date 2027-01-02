# examples/

Ready-to-run scripts that drive CGI Studio headlessly: each starts a static server
for the repo root, opens `index.html` in headless chromium, works through
`window.CGI`, and writes its result into `out/`.

## shot.js — render a frame-accurate shot

```bash
node examples/shot.js                     # 3D arena, no source clip
node examples/shot.js media/hero.mp4      # the same shot over a clip
CHROME_PATH=/path/to/chrome node examples/shot.js
```

Needs Node 20, `puppeteer-core` (found in `node_modules` or globally) and
`ffmpeg` on `PATH`. Output: `out/frames/frame_00000.png …` plus
`out/shot.mp4` — h264, yuv420p, `+faststart`, 24 fps. The script prints the
frame count, total render time and ms/frame.

Why offline frames instead of `CGI.exportVideo()`: export is a real-time
`MediaRecorder` capture, so heavy effect stacks drop frames. `renderAt(t)` seeks
the media, draws that exact time and leaves the renderer frozen, so
`snapshot()` returns a deterministic PNG. `renderAt` is async — always await it,
and call `CGI.freeze(false)` afterwards to give the live loop back.

### CONFIG

| Field | What it does |
| --- | --- |
| `duration` | Seconds of footage. Frames = `duration × fps`. |
| `fps` | Frames per second — used for the frame timestamps and ffmpeg's `-framerate`. |
| `width`, `height` | Output canvas size, applied with `CGI.setOutput(w, h)`. 1280×720 is the safe default; 1080p is slow under software GL. |
| `media` | Optional clip path (same as passing `argv[2]`). Read from disk, shipped as base64, rebuilt as a `File` and handed to `CGI.loadMedia`. |
| `outFile` | Name of the video inside `out/`. |
| `look` | One object passed to `CGI.setFx({...})` — the arena scene (`t3dOn`, `t3dRefl`, `t3dWet`, `t3dEnv`, `t3dLight`, `t3dAnim`), the human (`chReal`, `chRagdoll`), the grade (`bloom`, `halation`, `streak`, `grain`, `vignette`, `sharpen`) and the overlays (`letterbox`, `particles`, `text`). Values are coerced and clamped against the 182-key schema, so out-of-range numbers are safe; a bad key is reported in the returned `errors` array. |
| `keyframes` | Array of camera poses: `{ t, ease, fx }`. Each `fx` entry becomes `CGI.setKey(key, t, value, ease)`; `ease` is `linear`, `ease` or `hold`. The three poses here orbit the arena (`t3dYaw`, `t3dPitch`, `t3dDist`) — all three are keyable. |
| `ramps` | Two-key shortcuts `{ key, to }`, written with `CGI.setRamp(key, true, to)` (0 → duration). Good for a slow push on `bloom` or `t3dLight`. |

### Adapting it

- **Different scene** — change `look`. Any key in `AGENTS.md`'s fx tables works;
  `CGI.describe().fx` returns the live schema (key, type, min, max, default).
- **Different camera move** — rewrite `keyframes`. One entry per beat of the
  move; add entries for a stop, use `hold` for a hard cut.
- **Character performance** — key `charPose`, `charRotY`, `charStride`, or set
  `t3dAnim` to 0/1/2/3 (idle/walk/run/fly) and `chRagdoll: 1` for physics.
- **Sound** — add `CGI.sfxAdd(type, t, {...})` calls before rendering. Frames are
  silent PNGs, so score in ffmpeg instead: render `audio.wav` with
  `CGI.sfxRenderWav()` and pass `-i out/audio.wav -c:a aac -shortest` to the encode.
- **Longer takes** — raise `duration`, and lower `fps` to 12 while iterating on the
  look; a 720p frame costs roughly ~4–5 s (software WebGL; 2D-only ~1 s) under SwiftShader.
- **Other scripts** reuse the same `serve()` + launch + evaluate skeleton — copy it
  and swap the `CGI` calls.

Do not run two of these at once against the same `out/frames` directory — the frame
cleanup at start would delete the other run's PNGs.
