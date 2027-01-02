# Lesson 01 — The VFX / CGI pipeline and its language

**Who this is for:** an LLM (and a human learner) who will read this once, then drive **CGI Studio**
— a single-page browser VFX/CGI editor scripted through `window.CGI` (`AGENTS.md`, v35.0: 189
`setFx` keys, 83 methods, 37 keyable params, 21 SFX generators). **Goal:** know the words, know
the order of operations, and know which `CGI.*` call implements each word. Every API name below is
taken from `AGENTS.md`; where the tool has no equivalent, the lesson says so.

## 1. The chain: plate → edit → VFX/compositing → grade → sound → delivery

A finished shot passes through six stages. Each stage owns one question.

| # | Stage | The question it answers | What it produces | In CGI Studio |
| --- | --- | --- | --- | --- |
| 1 | **Plate** | What did the camera actually capture? | Raw camera footage, or an image | `CGI.loadMedia(fileOrUrl)` (Promise → `{ok, name, duration, index}`) |
| 2 | **Edit** | Which take, which order, how long? | A cut / timeline | `CGI.addClip`, `CGI.getClips`, `CGI.setClipTrim(i, in, out)`, `CGI.clearTimeline`, `xDissolve` (default 0.6 s cross-dissolve at each cut) |
| 3 | **VFX / compositing** | What is added, removed or layered over the plate? | The comp | `setFx` VFX keys (`bloom`, `halation`, `streak`, `rays`, `trail`, `grain`, `chromaOn`…), layers 2–4, `t3dOn` 3D scene, masks |
| 4 | **Grade** | What is the final colour and look? | The graded master | `exposure`, `contrast`, `saturation`, `temperature`, `tint`, `gamma`, `lift`, `gain`, `lutOn` + `CGI.loadLut(cubeText)` |
| 5 | **Sound** | What does it sound like? | Mix | `CGI.sfxAdd(type, t, opts)`, `sfxOn` / `sfxMaster` / `sfxClip`, `await CGI.sfxRenderWav()` |
| 6 | **Delivery** | What file leaves the building? | WebM / frame sequence / project JSON | `CGI.exportVideo({scale})`, `CGI.exportFrames()`, `CGI.saveProject()` |

- **Grade after comp, sound after picture.** Glow (`bloom`) added to an ungraded plate is re-tuned the
  moment you touch `exposure`; fix light and grade first, then glow.
- **Delivery is a separate decision from look.** `CGI.setRange(on, from, to)` limits both export paths
  and the WAV bounce; `CGI.setOutput(w, h)` sets the output canvas size (min 64 px).

## 2. The vocabulary an agent must know

| Term | Plain meaning | Where it lives in CGI Studio |
| --- | --- | --- |
| **Shot** | One uninterrupted camera run, the unit of work in a film. | One timeline span; `CGI.getTime()` → `{time, duration, frozen, playing}` |
| **Take** | One attempt at a shot. Take 3 is the third try, not a different shot. | A re-render at the same `t` after one change (see the loop, §6) |
| **Plate** | The clean footage you build on, before anything is added. | The media loaded by `CGI.loadMedia`; the "2D VFX on a plate" shot type |
| **Comp** (compositing) | Stacking layers, masks and effects into one image. | Layers 2/3/4: `CGI.loadLayer(n, fileOrUrl)`, `l2On`, `l2Blend` (0 normal · 1 screen · 2 add · 3 multiply · 4 overlay · 5 difference), `l2Opacity`, `layerOrder` |
| **Matte** | A shape that hides part of the frame (also "mask"). | `maskOn`, `maskShape` (0 ellipse, 1 rect), `maskX`/`maskY`/`maskW`/`maskH`, `maskFeather`, `maskInvert`; per layer `l2MaskOn`, `l2Shape`, `l2Feather` |
| **Key / chroma key** | Removing a colour (usually green) to get transparency. | `chromaOn`, `chromaColor` (default `#00b140`), `chromaTol` (0–220), `chromaSmooth` (1–140) |
| **Keyframe** | A value pinned at a time; the machine interpolates between pins. | `CGI.setKey(key, t, value, ease)` with `ease` = `linear` \| `ease` \| `hold`; read `CGI.getKeys()`, drop `CGI.clearKeys(key)` |
| **Ramp** | A keyframe shortcut: value at 0, value at duration, nothing in between. | `CGI.setRamp(key, on, toValue)` — two keys, 0 → duration |
| **Timeline** | The ordered strip of time your clips and keys sit on. | `CGI.getClips()` → `[{name, dur, start, in, out, eff, isVideo}]`; `CGI.seek(t)` is a Promise |
| **fps** | Frames per second — how many stills make one second of motion. | Reported read-only in `CGI.state().fps` |
| **Timecode** | A frame-accurate clock: `HH:MM:SS:FF`. | No timecode field; compute from `t` and fps (§3) |
| **Resolution** | Pixel dimensions of the frame (e.g. 1280×720). | `CGI.setOutput(w, h)`; read `state().outW` / `outH`; `CGI.setPreviewScale(s)` (0.25–1) previews smaller |
| **Aspect** (aspect ratio) | Width ÷ height, e.g. 16:9. | Not a settable key — it follows from `setOutput(w, h)`. "Cinematic bars" are `letterbox` (0/1) |
| **Dailies** | The day's rendered shots, watched for review. | The frame check: `await CGI.renderAt(t)` then `CGI.snapshot()` (PNG data URL) |
| **Render** | Turning the scene description into pixels. | `renderAt(t)` for a frame; `exportVideo()` / `exportFrames()` for a movie |
| **LUT** | Look-Up Table: a `.cube` file that maps colours to a look. | `CGI.loadLut(cubeText)` then `lutOn: 1` |
| **Alpha** | Per-pixel opacity — how much of what is behind shows through. | Layer `l2Opacity` (0–1); `alpha` in `CGI.paintStroke(points, {color, width, alpha})` |

Rule of thumb: a **matte** is a shape you draw, a **key** is a colour you remove, a **LUT** is a colour you map.

## 3. Frame rates: 24 / 25 / 30

| Rate | Where it comes from | Feel |
| --- | --- | --- |
| **24 fps** | Cinema. The international film standard. | Filmic; motion judder is part of the look. |
| **25 fps** | PAL television: UK, Europe, India, Australia broadcast. | Clean on 50 Hz mains; no 3:2 pulldown. |
| **30 fps** (and 29.97) | NTSC television: US, Japan; also web/video defaults. | Slightly more "video", less "film". |

Do the arithmetic, never eyeball it:

- **Frames for a duration** = `fps × seconds`. A 6 s shot at 24 fps is 144 frames, numbered 0–143.
- **Time of frame `i`** = `i / fps`. Frame 72 at 24 fps is `t = 3.0` s.
- **Timecode** = `HH:MM:SS:FF` with `FF` running 0…fps−1. Frame 77 is `00:00:03:02` at 25 fps but
  `00:00:03:05` at 24 fps — the same `t` is a different frame number at a different rate.
- **Mixing rates** repeats frames (24 in a 30 timeline = 3:2 pulldown) or drops them. Both are
  visible. Pick one rate and keep it for the whole delivery.

In CGI Studio the rate is **reported, not set** — `CGI.state().fps`. The offline loop in
`AGENTS.md` / `AI_PLAYBOOK.md` is written at 24 fps:

```js
for (let i = 0; i < 24 * 30; i++) {           // 24 fps × 30 s (source video is trimmed to 30 s)
  const t = i / 24;
  await page.evaluate(async t => { await CGI.renderAt(t); }, t);
  // save document.getElementById('out').toDataURL('image/jpeg', 0.95) as frame_00000.jpg
}
await page.evaluate(() => CGI.freeze(false)); // hand the live loop back
```

- `exportVideo(opts)` is **real-time `MediaRecorder` capture** → WebM (VP9) + Opus audio. Heavy
  stacks slow the loop and the capture rate drops with it; with no frames captured the promise
  **rejects** — retry with `{scale: 0.5}` or go offline.
- `exportFrames()` writes a frame-sequence zip whose format follows `#seqFmt`, which **defaults to
  JPEG, not PNG**. It carries `audio.wav` and `cues.json` when `sfxOn` is on and cues exist.

## 4. How a shot is planned

Three documents, in this order. Each one narrows the next.

1. **Beat sheet** — the story as beats, no camera language: "1. Hero stands. 2. Something moves
   behind him. 3. He turns. 4. Strike. 5. Stillness." It is a list of *changes*; two beats with no
   change between them means one is filler.
2. **Storyboard** — one panel per beat: framing, subject size, angle, direction of motion. A panel
   is a promise about the frame; anything you cannot draw, you cannot shoot.
3. **Shot list** — the production table, one row per shot: `shot no. | size | move | duration |
   action | sound`. This is what the editor is driven from:

   | Shot | Size | Move | Dur | Action | Sound |
   | --- | --- | --- | --- | --- | --- |
   | 01 | Wide | push-in | 4 s | arena empty, embers | `wind` bed |
   | 02 | Medium | orbit | 3 s | hero lands, cape settles | `thud` on landing |

Beat sheet sets the count of shots, storyboard the framing, shot list the numbers. Only then `setFx`.

## 5. Shot sizes and basic camera grammar

**Shot sizes** — how much of the subject fills the frame, the most legible film signal:

| Size | Frames | Reads as | In CGI Studio |
| --- | --- | --- | --- |
| **Wide** (WS/EWS) | The whole subject plus the environment | Geography, isolation, scale | Low `zoom` (≈0.5–0.8); 3D: large `t3dDist` (2.5–16, e.g. 9–12) |
| **Medium** (MS/MCU) | Waist up, or the subject in a room | Dialogue, action, the default | `zoom` ≈ 1; `t3dDist` ≈ 6–8 |
| **Close** (CU/ECU) | Face, hands, one detail | Emotion, emphasis, threat | High `zoom` (≈1.4–2.5); `t3dDist` ≈ 3–5 |

**Camera grammar** — the moves and what they mean (`cameraMove(name, t0, t1, opts)` presets in code):

- **Push-in** — toward the subject; the audience leans in. Intensity, realisation. `push-in`, or a
  falling `setKey('t3dDist', …)`.
- **Pull-out / reveal** — away; the world is bigger than the subject. `reveal`.
- **Orbit** — around the subject; shows volume and 3D form. `orbit`, or keys on `t3dYaw`
  (−3.14–3.14) / `t3dPitch` (−0.2–1.2).
- **Crane-up** — rise vertically; scale, consequence, "look at the whole field". `crane-up`, also
  keyable as `t3dHeight` (−0.2–2).
- **Face** — settle onto the face. `face`, which uses a distance of 1.3 — below the 2.5 slider
  minimum; the keyframe value is not clamped, only the slider is.
- **Handheld / shake** — unease, impact. `t3dShake` (0–1, deterministic noise in `renderThree`);
  2D `shake` (0–1). `REALISM.md` suggests 0.3–0.8 decaying to 0.05 on an impact.
- **2D framing** — `zoom` (0.5–2.5), `rotate` (−180–180), `tiltX` / `tiltY` (−60–60) move the
  picture, not a camera: a 2D push-in on a flat plate.

`CGI.cameraMove(name, t0, t1, opts)` writes a whole move as keyframes on `t3dYaw`, `t3dPitch`,
`t3dDist` (plus `t3dHeight` for `face`) and returns `{ok, keys, preset, from, to, tracks}`.
`opts = {ease, clear}`: `ease` defaults to `'ease'`, `clear` to `true` (it drops the previous
camera tracks first; `clear: false` layers moves). It needs media loaded — keyframe times are
clamped to the clip duration. Grammar in one line: **size = how much you see, move = what you are
being told, cut = when.** Never change size and move for the same reason in one shot.

## 6. Mapping all of it to CGI Studio

The stages map one-to-one onto API groups: plate in (`loadMedia`, `addClip`, `loadLayer(n, …)`),
look (`setFx`, `applyPreset`, `getFx`, `describe`), motion (`setKey`, `setRamp`, `cameraMove`,
`getKeys`, `clearKeys`), dailies (`renderAt` + `snapshot`), sound (`sfxAdd`, `sfxAuto`,
`sfxRenderWav`), delivery (`exportVideo`, `exportFrames`, `setRange`, `saveProject`).

**The working loop** (`AI_PLAYBOOK.md`) — never guess a name:

1. `CGI.describe()` once per session (the authoritative schema — 189 `fx` keys, 83 methods).
2. `CGI.state()` — `hasVideo`, `duration`, `fps`, `outW`, `outH`, `engine`, `seqFmt`, `frozen`;
   `CGI.getFx()` — current values. Then plan the shot and the exact keys you will touch.
3. `CGI.setFx({...})` — batch it; the object form returns `{ok, applied, errors}` — **read `errors`**.
4. `await CGI.renderAt(t)` — it is **async**: freezes the live loop, seeks, draws, stays frozen.
5. `CGI.snapshot()` — PNG data URL of the output canvas. Look at it.
6. Change one thing, re-render the same `t`, diff the two snapshots.
7. `CGI.freeze(false)` to hand the loop back.

**A complete worked shot** (medium shot on the arena, 6 s, push-in, graded, scored):

```js
CGI.describe();                       // verify the key names before you use them
CGI.setFx('t3dOn', 1);                // the 3D scene is off by default (t3dOn = 0)
// wait for CGI.state().human.ready before you judge the character
CGI.setFx({ t3dAnim: 0, t3dLight: 1.8, t3dRefl: 0.55, t3dWet: 0.7, t3dEnv: 1.2,
            exposure: 0.05, contrast: 0.1, saturation: 0.08, temperature: 0.03,
            bloom: 0.35, halation: 0.3, vignette: 0.3, grain: 0.08, letterbox: 1 });
CGI.cameraMove('push-in', 0, 6, { ease: 'ease' });  // keys t3dYaw / t3dPitch / t3dDist
CGI.setKey('t3dShake', 2.0, 0.6, 'hold');           // impact at 2.0 s
CGI.setKey('t3dShake', 2.6, 0.05, 'ease');          // decays out
CGI.sfxAdd('thud', 2.0, { gain: -4, p: { weight: 0.8 } });
await CGI.renderAt(2.0);                            // ASYNC — always await
const png = CGI.snapshot();                         // the daily
CGI.freeze(false);                                  // hand the loop back
```

**Names that do NOT exist:** no `setFps`, no `setAspect`, no `setTimecode`, no `addEffect` — the
rate is read from `state().fps`, aspect follows `setOutput(w, h)`, effects are set by key name
through `setFx`, which accepts the 189 keys in `AGENTS.md` and nothing else (unknown → `false`).

**Determinism**, so a take is a take: `renderAt(t)` twice at the same `t` and the two `snapshot()`
strings should match. The human clip pose is a pure function of `t` and SFX are seeded per cue;
physics and `t3dSpin` are not — `t3dSpin` multiplies absolute time, so key it only while constant,
and call `CGI.physicsClear()` / `CGI.physicsReset()` between takes.

## 7. Teach-back: 5 things to remember

1. **The chain has an order**: plate → edit → comp/VFX → grade → sound → delivery. Grade after comp,
   sound after picture, and `setRange` before export.
2. **The vocabulary is three tools, not one**: a *matte/mask* is a shape (`maskOn`, `maskShape`,
   `maskFeather`), a *key* is a colour you remove (`chromaOn`, `chromaColor`, `chromaTol`), a *LUT*
   is a colour map (`loadLut` + `lutOn`).
3. **Frame rates are arithmetic, not vibes**: frames = `fps × seconds`, frame `i` is at `t = i / fps`,
   timecode is `HH:MM:SS:FF` with `FF` running 0…fps−1. 24 = cinema, 25 = PAL/broadcast (India),
   30 = NTSC/web. `CGI.state().fps` reports it; there is no setter.
4. **Planning narrows**: beat sheet (changes) → storyboard (framing) → shot list (numbers). Size =
   how much you see (wide/medium/close); move = what you are being told (`cameraMove`: `orbit`,
   `push-in`, `crane-up`, `reveal`, `face`).
5. **The loop is: describe → state → getFx → setFx → `await renderAt(t)` → snapshot → compare.**
   One change per iteration at a fixed `t`, diffed against the last snapshot, `freeze(false)` after.

## 8. Exercise (3 steps, all in the editor)

**Task: build and review a 6-second "hero lands" shot and prove it is repeatable.**

1. **Plate and stage.** Call `CGI.describe()` and `CGI.state()`. If no media is loaded, run
   `await CGI.loadMedia(<your file or URL>)` and confirm `CGI.state().hasVideo`. Then
   `CGI.setFx('t3dOn', 1)`, wait until `CGI.state().human.ready` is `true`, and set a medium shot:
   `t3dDist` ≈ 7, `t3dYaw` ≈ 0.6, `t3dPitch` ≈ 0.28.
2. **Move and hit.** `CGI.cameraMove('push-in', 0, 6)`. Add the impact with two keys —
   `CGI.setKey('t3dShake', 2.0, 0.6, 'hold')`, `CGI.setKey('t3dShake', 2.6, 0.05, 'ease')` — and one
   cue `CGI.sfxAdd('thud', 2.0, { gain: -4, p: { weight: 0.8 } })`. Read it back with
   `CGI.sfxGet()` and confirm the cue time is 2.0.
3. **Review and prove it.** `await CGI.renderAt(2.0)` and `CGI.snapshot()`. Repeat the same
   `await CGI.renderAt(2.0)` and diff the two snapshot strings — they must be identical. Render a
   second frame at `t = 5.5` and check the framing actually changed (the push-in happened).
   Finish with `CGI.freeze(false)`.

**Pass condition:** the two snapshots at `t = 2.0` match, the `t = 5.5` snapshot differs from them,
`CGI.getKeys()` shows tracks on `t3dYaw`/`t3dPitch`/`t3dDist`/`t3dShake`, and `CGI.sfxGet()` holds one cue.

*Sources: `AGENTS.md` (v35.0 — authoritative for every API name and fx key above), `docs/AI_PLAYBOOK.md`
(working loop), `docs/REALISM.md` (light, grade). Frame-rate/timecode conventions are general film/TV practice, not repo facts.*
