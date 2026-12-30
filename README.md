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
| Overlays | particles (sparks, dust, rain, snow), lens flare, cinematic bars, title text |
| **3D Character** | procedural rigged 3D figure — turn Y / tilt X, scale, position, arm raise, mace / staff / none, colour, aura |
| Presets | Cinematic, Inferno, Cyberpunk, Matrix, Hologram, VHS, Noir |
| Animation | start → end ramps for zoom, rotate, exposure, bloom, glitch, vignette, text height, character turn |

Transport: scrub, play/pause (Space), loop, 480p / 720p / 1080p output, 24/30/60 fps.
Export writes a WebM (VP9) with the source audio track through `MediaRecorder`.

Everything except the export encoder runs on the CPU in plain Canvas 2D + `ImageData`
loops — no shaders, no GPU requirement. The 3D character is a software-rendered
low-poly rig (projection, backface culling, Lambert shading, painter's sort).

## Agent API

The page exposes `window.CGI` so an automated browser agent can drive it:

```js
CGI.setFx('bloom', 0.6);          // any key from CGI.getFx()
CGI.setFx('tiltY', 25);
CGI.applyPreset('Cinematic');     // CGI.presets() lists them
CGI.setRamp('zoom', true, 2.0);   // animate zoom 1 -> 2 across the clip
CGI.loadMedia('/clip.mp4');       // URL or a File object
CGI.seek(3.5);                    // async: jump the video to 3.5 s
CGI.renderAt(3.5);                // draw the frame at t = 3.5 s
CGI.snapshot();                   // data URL of the current canvas
await CGI.exportVideo();          // resolves with the WebM Blob
CGI.state();                      // {duration, hasVideo, hasImage, exporting, playing, width, height}
```

See `AGENTS.md` for a ready-made agent recipe.

## Notes

- Videos longer than 30 s are trimmed to the first 30 s.
- Pixel effects are CPU work: at 1080p with blur + bloom + pixelate the preview will
  drop frames. 720p is the comfortable default.
- Export is real-time capture, so a 10 s clip takes about 10 s to render.

## Version

v3.0 — 2026-12-30
