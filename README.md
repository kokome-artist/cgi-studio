# CGI Studio

A single-file, browser-based CGI / VFX editor. No build step, no server, no WebGL —
one HTML file that opens from disk or from GitHub Pages.

**Open it:** `index.html` (or https://kokome-artist.github.io/cgi-studio/)

## What it does

Import a video (auto-trimmed to 30 s) or an image, then stack effects live on the canvas:

| Group | Controls |
| --- | --- |
| Transform | zoom, rotate, flip H/V, **3D tilt X / Y** (perspective warp) |
| Colour | exposure, contrast, saturation, temperature, tint, gamma, posterize, invert |
| VFX | chroma key (colour + tolerance + softness), blur, bloom, outline, pixelate, glitch, scanlines, film grain, vignette |
| Overlays | particles (sparks, dust, rain, snow), lens flare, cinematic bars, title text (4 fonts, letter spacing, outline) |
| **3D Character** | jointed rig (neck, shoulders, elbows, hips, knees, feet) with a face, verlet-physics tail and cape, specular + rim shading, ground shadow, props (boulder, pillar), mace / staff, colour, aura |
| Presets | Cinematic, Inferno, Cyberpunk, Matrix, Hologram, VHS, Noir |
| Keyframes | per-parameter keyframe curves — click the graph to add keys, linear / ease / hold easing |
| Mask | ellipse or rectangle mask with feather and invert, gating every effect |
| Grade | lift / gain, and `.cube` 3D LUT import |
| Physics | cannon-es rigid-body world — gravity, bounciness, a kinematic character collider that follows the hero, drop-crate and reset controls, crates that fall and settle in the arena |
| Character builder | presets (Hero, Spider-Man, Venom, Iron Armour), suit / accent / lens colours, head size, torso width, arm & leg thickness, height, procedural web-pattern texture, chest emblem, **Export character .glb**; the physics collider follows the character's proportions |
| 3D | OBJ model import, ground shadow, glow blend, the built-in box rig, and a **three.js scene** — a detailed PBR-lit armoured humanoid (jointed arms/legs, shoulder pads, faceplate, arc reactor) with idle / walk / run / fly cycles and a height control, plus .glb/.gltf model import with clip playback (AnimationMixer, clip picker, clip speed) — `models/RobotExpressive.glb` ships with the repo, ground, grid, shadows and an orbit camera — plus an arena: dais, eight pillared columns with banners, four lit braziers, crates, rocks and a stone arch |
| Project | undo / redo, save / load `.json` project files, PNG-sequence export (zip) |
| Blender | "Export Blender script (.py)" — a bpy/Cycles script of the current scene (ground, dais, pillars, character, lights, camera orbit baked from keyframes); "Load Blender render" imports a Blender-rendered clip |
| Paint layer | draw on the frame with the mouse (brush size, colour, eraser, opacity, undo, clear) — or from an agent: stroke, line, rect, circle, text |
| Model maker | build a model from primitives (box, sphere, cylinder, cone, capsule, torus — position, size, colour), use it in the scene, and export it as a `.glb` |
| Audio | waveform display, onset-based beat detection, beat-synced flash / zoom punch / glitch |
| Scopes | live RGB histogram (97th-percentile clipped) and a luma waveform |
| Timeline | several clips end-to-end with per-clip trim in/out points, cross-dissolve at every cut, playhead across the whole timeline |
| Extras | camera shake, speed 0.25×–4×, chromatic aberration, barrel distortion, saved looks (named grades in localStorage), autosave to localStorage, share-by-link (project encoded in the URL hash) |
| Speed | preview at 1:1 / 1/2 / 1/4 resolution while editing, JPEG or PNG frame-sequence export via toBlob, Ctrl+Z / Ctrl+Shift+Z undo-redo, one-click Reset effects |
| Range export | tick Range in the Project panel and set from / to (seconds) — both the frame sequence and the realtime export render only that span |
| Captions | SRT / VTT import, word-wrapped caption overlay with size, height, colour and backing controls |
| Layers 2–4 | three extra video/image layers composited bottom-to-top — normal, screen, add, multiply, overlay, difference, each with opacity, scale, offset, a feathered ellipse/rect mask and a fade-in / fade-out cross-dissolve; plus a layer order selector |

Transport: scrub, play/pause (Space), loop, 480p / 720p / 1080p output, 24/30/60 fps.
Export writes a WebM (VP9) with the source audio track through `MediaRecorder`.

Effects run on a WebGL2 shader path (one fragment shader for grade, chroma key, edge,
grain, scanlines, vignette and mask; separable blur; bright-pass bloom; 3D LUT) with
the original Canvas 2D + `ImageData` path kept as an automatic fallback — switch with
the engine selector in the header. The 3D character is a software-rendered low-poly
rig (projection, backface culling, Lambert + specular + rim, painter's sort).

## Agent API

The page exposes `window.CGI` so an automated browser agent can drive it:

```js
CGI.setFx('bloom', 0.6);          // any key from CGI.getFx()
CGI.setFx('tiltY', 25);
CGI.applyPreset('Cinematic');     // CGI.presets() lists them
CGI.setKey('zoom', 0, 1);         // keyframes: value at time t
CGI.setKey('zoom', 6, 2.2, 'ease');
CGI.clearKeys('zoom');
CGI.loadLut(cubeText);            // .cube 3D LUT
CGI.loadModel(objText);           // .obj model
CGI.undo(); CGI.redo();
CGI.saveProject(); CGI.loadProject(json);
CGI.loadMedia('/clip.mp4');       // URL or a File object
CGI.seek(3.5);                    // async: jump the video to 3.5 s
CGI.renderAt(3.5);                // draw the frame at t = 3.5 s
CGI.snapshot();                   // data URL of the current canvas
await CGI.exportVideo();          // resolves with the WebM Blob
CGI.state();                      // {duration, hasVideo, hasImage, exporting, playing, width, height}
```

See `AGENTS.md` for a ready-made agent recipe.

## Notes

- three.js is imported from jsDelivr on load (optional — if the network is blocked the rest of the editor still works).

- Videos longer than 30 s are trimmed to the first 30 s.
- Pixel effects are CPU work: at 1080p with blur + bloom + pixelate the preview will
  drop frames. 720p is the comfortable default.
- Export is real-time capture, so a 10 s clip takes about 10 s to render.

## Version

v30.0 — 2026-12-31


## Bundled model

`models/RobotExpressive.glb` — CC0 robot character from the three.js examples (Tomás Laulhé / Quaternius), used as the demo character. Load it with **Load 3D model (.glb)**.
