# Lesson 04 — Camera, optics and motion

A frame is not "what the scene looks like". It is what one lens, at one position, at one moment, recorded. This lesson covers the optical half of that
sentence, the placement vocabulary a director uses to ask for a shot, and how both map onto the camera controls of CGI Studio v35.0. Every key name,
range and default below comes from `AGENTS.md` (v35.0: 189 fx keys, 83 methods, 37 keyable parameters) or `REALISM.md`; where the docs state nothing,
this says "not stated".

## 1. Focal length and field of view

Focal length is the distance from the lens's optical centre to the sensor, and it sets the **field of view** — how much of the world fits in the frame.
On a 36 mm-wide full-frame sensor, `FOV = 2·atan(36 / 2f)` horizontal:

| Focal length | Horizontal FOV | Reads as |
| --- | --- | --- |
| 14 mm | 104° | ultra-wide; edges stretch, architecture looms |
| 50 mm | 40° | "normal" — about the eye's centre of attention |
| 35 mm | 54° | reportage: a person plus their surroundings |
| 85 mm | 24° | portrait; background compresses and softens |
| 200 mm | 10° | very long; faces flatten, crowds stack up |

Focal length matters only because the sensor size sets the crop; what changes the picture is the field of view. **In CGI Studio** there is no
focal-length key and no documented camera-FOV control. Two controls move the frame, and they are not the same thing:

`zoom` — 0.5–2.5 (step 0.01, default 1), keyable — is a **2D scale of the composited frame**: cropping and enlarging, with no parallax, no new geometry,
no change in the subject/background relationship; past about 1.6 you are enlarging pixels and the frame softens. `t3dDist` — 2.5–16 (step 0.1, default
7.5), keyable — is the three.js **orbit radius**: the camera physically backs off or closes in, the nearest thing to changing lenses, because the
background slides against the subject and perspective genuinely changes.

Rule: if the background must shift relative to the subject, change `t3dDist`; if you only need to fill the frame with what is already in it, use `zoom`.
The FOV value `renderThree` passes to three.js is not stated in `AGENTS.md`.

## 2. The camera as a physical device

**Aperture and f-stop.** The iris opening, written as focal length ÷ diameter; the series — f/1.4, 2, 2.8, 4, 5.6, 8, 11, 16 — steps in halvings of
light, each stop halving what reaches the sensor. **Depth of field** is how much of the scene is acceptably sharp in front of and behind the focus
plane. Three levers: a wider aperture (smaller f-number) shallows it, a longer lens shallows it, a closer focus distance shallows it. Shallow DoF
isolates; deep DoF explains. **Bokeh** is not the amount of blur but its *character* — the shape of an out-of-focus highlight, set by the iris blade
count (a 7-blade iris gives 7-sided discs) and the lens design; good bokeh is round, evenly lit, slightly cat's-eyed at the corners. **Focus pulling**
(racking focus) moves the focus plane during the shot to redirect attention: three beats — start, travel, settle — and a small pull takes about 0.3–1.0
s, eased.

**In CGI Studio:** none of this is shipped — no depth-of-field control, no focus key; `REALISM.md` lists depth of field among the v37 realism-wave items
not yet in the editor. What exists is `blur` — 0–16 (step 1, default 0) — a uniform whole-frame blur with no depth awareness: it softens the subject
exactly as much as the background. `sharpen` (0–1, keyable) pushes the other way; `bloom` and `halation` affect apparent sharpness, not focus. Note also
that `setKey` accepts **any** fx key, but only the 37 in `CGI.describe().keyable` are drawn in the keyframe graph — `blur`, `grain`, `ca`, `distort` and
`flare` are settable yet appear nowhere in it. Never claim a rack focus in a client note; call it a soft hold.

## 3. Shutter and motion blur

The shutter is open for a slice of each frame, usually named as an angle of the frame interval: **180° at 24 fps = 1/48 s**, the cinema default. 90°
gives crisp, staccato motion; 360° gives a full-interval smear. Blur length is roughly object speed × shutter time.

**In CGI Studio:** motion blur is **not shipped** — `REALISM.md` lists it as a wave item ("Not yet — add `mblur`"). `trail` — 0–0.95 (step 0.01, default
0), keyable — is motion *feedback*: the previous frame is fed back into the current one, giving a ghosting smear. A legitimate look, but not motion blur
— do not call it that in a brief. The remaining levers are compositional: spread a `cameraMove` over more seconds, or lower `t3dSpin`.

## 4. Perspective and lens distortion

Perspective is geometry, not a filter: camera position plus field of view. A low camera with a wide lens looms; eye-level with a long lens flattens and
compresses. No post effect reproduces that. Real lenses then bend straight lines: **barrel** bows them outward (wide lenses), **pincushion** inward
(long lenses), **mustache** in between (zooms).

**In CGI Studio:** `distort` — 0–1 (step 0.01, default 0), labelled "Barrel distortion". 0.05–0.15 reads as a wide lens; past about 0.3 it reads as an
action camera and bows the frame edge. In the 3D scene the honest perspective comes free from the orbit camera (`t3dYaw`, `t3dPitch`, `t3dDist`,
`t3dHeight`) — add `distort` only when you want the lens to be visible. `rotate`, `tiltX`, `tiltY` and `zoom` are 2D frame transforms, not a lens: they
do not change perspective.

## 5. Lens artefacts: CA, flare, vignette, grain

| Effect | Optics | Key and range | Default | Keyable | Notes |
| --- | --- | --- | --- | --- | --- |
| Chromatic aberration | R/G/B focus at different points; red/cyan fringes on contrast edges, worst at corners on wide lenses | `ca`, 0–1 | 0 | no | 0.02–0.08 = a real lens; 0.15+ = stylised; 0 on product or interview |
| Flare | Light bouncing inside the lens: veiling glare, ghosts through the optical centre, anamorphic streaks | `flare`, 0–1 | 0 | no | An overlay: it appears wherever it likes |
| Bloom, halation, streak, rays | Glow on bright pixels, film-halation red, anamorphic streak, light rays | `bloom` 0–1.5, `halation` 0–1, `streak` 0–1, `rays` 0–1 | 0 | yes | Luma-thresholded, so they only appear on genuinely bright pixels — prefer these to `flare` |
| Vignette | Corner falloff from the lens barrel and sensor edge; also a framing device that pulls the eye in | `vignette`, 0–1 | 0 | yes | 0.2–0.3 in a graded look; past ~0.5 it reads as a mask, not a lens |
| Sensor noise / grain | Noise is luminance + chroma speckle, worst in shadow and at high ISO, plus banding in gradients; film grain is silver-halide clumping, finer in highlights and different every frame | `grain`, 0–1 | 0 | no | 0.05–0.08 for a graded look; grain also masks compression artefacts, but never use it to hide a bad render |

Preset numbers from `REALISM.md` — daylight: `bloom` 0.14, `halation` 0.12, `streak` 0.08, `rays` 0.1, `vignette` 0.3, `grain` 0.06; night arena:
`bloom` 0.22, `halation` 0.22, `vignette` 0.2, `grain` 0.05. `t3dVol` (0–1, default 0.5) drives the 3D light shafts.

## 6. Camera placement language

| Term | What it means | In CGI Studio |
| --- | --- | --- |
| Angle / yaw | Which side of the subject you are on: front, 3/4, profile, behind | `t3dYaw`, -3.14 – 3.14, default 0.6 |
| Pitch | Whether the camera looks up or down at the subject | `t3dPitch`, -0.2 – 1.2, default 0.28 |
| Distance | How far the camera sits from the subject | `t3dDist`, 2.5 – 16, default 7.5 |
| Camera height | How high the camera body is off the floor | `t3dHeight`, -0.2 – 2, default 0 |
| Orbit | An arc around the subject at constant distance | `cameraMove('orbit', …)` or key `t3dYaw` |
| Push-in | Close the distance to build intimacy | `cameraMove('push-in', …)` or key `t3dDist` down |
| Crane | A vertical move; crane-up raises the camera | `cameraMove('crane-up', …)` or key `t3dHeight` up |
| Reveal | Start tight or off-subject, end showing the whole | `cameraMove('reveal', …)` |
| Face | Land the frame on the character's face | `cameraMove('face', …)` |
| Dolly | The camera travels through space | `t3dDist` (in/out) and `t3dHeight` (up/down) |
| Handheld | Small involuntary operator movement | `t3dShake` (3D camera) and `shake` (2D frame) |
| Turn speed | The subject's own rotation, not a placement | `t3dSpin`, -3 – 3, default 0.5 |

- `t3dYaw` and `t3dPitch` run to ±3.14, so they are almost certainly radians (inferred from the bounds; the panel labels state no unit). The pitch floor
  of -0.2 keeps the camera above the floor. Pitch is the tilt of the look; `t3dHeight` is where the camera sits — a low-angle hero shot is low
  `t3dHeight` with low `t3dPitch`.
- A lateral dolly (sliding sideways without orbiting) is not exposed as a key in `AGENTS.md`; the orbit camera translates only along its radius and
  vertically. `t3dSpin` multiplies absolute time (`rotation.y = t * spin`), so key it only while constant, or accept the jump. `t3dShake` is
  deterministic camera noise in `renderThree` — yaw/pitch/dist sine sums of `t` — read from the effective fx, so the same `t` always gives the same
  jitter and offline frames stay stable; `shake` (0–1, VFX group) is a separate 2D frame jitter, not the 3D camera.

## 7. How camera keys work in CGI Studio

| Call | What it does |
| --- | --- |
| `CGI.setKey(key, t, value, ease)` | One keyframe. `ease` is `'linear'`, `'ease'` (smoothstep) or `'hold'`. Any fx key is accepted |
| `CGI.setRamp(key, on, toValue)` | Two-key shortcut: 0 → duration |
| `CGI.getKeys()` / `CGI.clearKeys(key)` | Read every track back / drop one track, or all with no argument |
| `CGI.cameraMove(name, t0, t1, opts)` | Write a preset move as keys on `t3dYaw`, `t3dPitch`, `t3dDist` (plus `t3dHeight` for `face`) between `t0` and `t1` |

Presets: `orbit`, `push-in`, `crane-up`, `reveal`, `face`. `cameraMove` returns `{ok, keys, preset, from, to, tracks}`. `opts = {ease, clear}` — `ease`
defaults to `'ease'`, `clear` defaults to `true` and **drops the previous camera tracks first**; `clear: false` layers one move on another. It needs
media loaded (keyframe times clamp to the clip duration). Since v31.1 `renderThree` reads the **effective** (keyframed) fx, so every 3D camera key
animates. Two things the docs leave open: the keyframe values each preset writes (the `CAM_MOVES` table lives in `index.html`, not in `AGENTS.md`), so
you cannot predict a preset's framing to the decimal; and whether `cameraMove` clamps its values — the one documented exception is `face`, which uses a
distance of 1.3, below the 2.5 slider minimum, where the keyframe value is not clamped but the slider is.

## 8. Worked example — a 4-second crane-orbit push-in

A 4.0 s clip at 24 fps: the camera arcs around the subject, closes from 13 to 6 units, rises from floor level to 0.5, with one decaying shake on an
impact at 2.0 s.

```js
// 0. media first — key times clamp to the clip duration
await CGI.loadMedia('/assets/hero.mp4');
// 1. the look: night-arena values from REALISM.md plus subtle lens character
CGI.setFx({
  t3dOn: 1, t3dQuality: 1, t3dShadows: 1, t3dFog: 0.016, t3dVol: 0.5,
  t3dRefl: 0.45, t3dWet: 0.45, t3dEnv: 0.9, t3dReflMode: 0,
  bloom: 0.22, halation: 0.22, vignette: 0.2, grain: 0.05, sharpen: 0.3,
  ca: 0.04, distort: 0.06, flare: 0, shake: 0, physOn: 0, letterbox: 0
});
// 2. wipe any previous camera tracks — the new move is the whole move
CGI.clearKeys();
// 3. the arc: four keys per track, all smoothstep.
//        t     yaw   pitch  dist  height
const ARC = [
  [0.00, 1.10, 0.08, 13.0, 0.00],   // wide, low, floor level
  [1.50, 0.85, 0.14, 10.0, 0.10],
  [3.00, 0.55, 0.24,  7.0, 0.35],
  [4.00, 0.45, 0.30,  6.0, 0.50]    // tight, high, 3/4 front
];
for (const [t, yaw, pitch, dist, height] of ARC) {
  CGI.setKey('t3dYaw',    t, yaw,    'ease');
  CGI.setKey('t3dPitch',  t, pitch,  'ease');
  CGI.setKey('t3dDist',   t, dist,   'ease');
  CGI.setKey('t3dHeight', t, height, 'ease');
}
// 4. one shake event on the hit: 0.10 s attack, then a decay — not a constant buzz
CGI.setKey('t3dShake', 0.00, 0.00, 'linear');
CGI.setKey('t3dShake', 1.95, 0.00, 'linear');
CGI.setKey('t3dShake', 2.05, 0.70, 'linear');   // impact: full amplitude
CGI.setKey('t3dShake', 2.60, 0.25, 'ease');
CGI.setKey('t3dShake', 3.40, 0.05, 'ease');
CGI.setKey('t3dShake', 4.00, 0.05, 'linear');
// 5. check the hit frame without exporting — renderAt is async and leaves the loop frozen
await CGI.renderAt(2.0);
const png = CGI.snapshot();
CGI.freeze(false);
```

Why these numbers (each inside its documented range — `t3dYaw` ±3.14, `t3dPitch` -0.2–1.2, `t3dDist` 2.5–16, `t3dHeight` -0.2–2, `t3dShake` 0–1):

- 13 → 6 units is the **push-in**, and because it is `t3dDist` rather than `zoom` the background slides against the subject — parallax, not enlargement.
  1.10 → 0.45 rad of yaw is about 37° of **orbit**; past roughly 60° in 4 s it feels like a carousel.
- Height 0 → 0.5 with pitch 0.08 → 0.30 is the **crane-up**: the camera rises and tilts with the subject, so the frame stays composed while the angle
  changes. The shake is one event with a 0.10 s attack decaying to 0.05, matching `REALISM.md` — "a small `t3dShake` on impacts (0.3–0.8 decaying to
  0.05)".
- Faster option: `CGI.cameraMove('push-in', 0.2, 3.6, { ease: 'ease', clear: true })` — one call, but the numbers are the preset's, not yours. Use
  `cameraMove` for speed, `setKey` for exactness; `clear` defaults to `true`, so calling it after hand-written keys wipes them.

## 9. Common mistakes

1. **Snapping moves.** `'hold'` inside a move is a teleport: it keeps a value and then steps. And `'ease'` on *every* key of a long move makes the
   camera decelerate into each key and accelerate out, so it reads as a series of small pumps. For a continuous arc use two keys, or `'linear'` on the
   inner keys and `'ease'` on the first and last.
2. **Wrong focal feel.** A push-in done with `zoom` enlarges the frame but the background never moves, so the shot looks like a photo being scaled.
   `distort` above 0.3 on a portrait, or `zoom` past ~1.6 and wondering why it is soft, are the same error.
3. **Shaking on every frame.** A constant `t3dShake` of 0.3 reads as a broken camera, not drama. Shake belongs to an event (impact, landing, a passing
   vehicle) and decays; a steady handheld base is 0.03–0.08 and never stops.
4. **Stacking every lens artefact.** `ca` + `distort` + `vignette` + `grain` + `flare` + `bloom` + `halation` + `streak` + `rays` at once is the "phone
   filter" look. Real optics are subtle: one or two, low, preferring the luma-thresholded effects to the flat `flare` overlay.
5. **Keying `t3dSpin`** (it multiplies absolute time, so changing it mid-shot jumps the model), **forgetting media** (`cameraMove` clamps key times to
   the clip duration, so a 0–4 s move collapses on an empty timeline — await `CGI.loadMedia` first), or letting **`cameraMove`'s `clear: true` default**
   drop keys you wrote by hand.
6. **Claiming what is not shipped** (no depth of field, no focus pull, no motion blur in v35.0 — `blur` is uniform, `trail` is feedback), and **vignette
   and grain at story levels** (`vignette` 0.6+, `grain` 0.3+) when `REALISM.md` says 0.2–0.3 and 0.05–0.08.

## Teach-back: 5 things to remember

1. **Focal length sets field of view; here you fake it with two different tools.** `t3dDist` (2.5–16) moves the camera in real space and gives parallax;
   `zoom` (0.5–2.5) is a 2D crop with none.
2. **Aperture → depth of field → bokeh → focus pull is one chain**, and none of it is shipped. `blur` (0–16) is uniform and depth-blind; `sharpen` is
   not focus. Never claim a rack focus.
3. **Shutter angle 180° = 1/48 s at 24 fps** is the reference for motion blur — and motion blur is not shipped. `trail` (0–0.95) is a feedback smear, a
   different thing.
4. **Lens character is a small budget, kept low:** `ca` 0.02–0.08, `distort` 0.05–0.15, `vignette` 0.2–0.3, `grain` 0.05–0.08, and luma-thresholded glow
   instead of the `flare` overlay.
5. **Camera moves are keys on `t3dYaw` / `t3dPitch` / `t3dDist` / `t3dHeight`** with ease `'linear'` | `'ease'` | `'hold'`; `cameraMove(name, t0, t1,
   {ease, clear})` writes a preset (`orbit`, `push-in`, `crane-up`, `reveal`, `face`) in one call; shake is an event that decays.

## Exercise

Build a 4-second shot in CGI Studio that you can defend line by line.

1. Load a clip (`await CGI.loadMedia(...)`), set `t3dOn: 1` and `t3dQuality: 1`, and apply the night-arena preset values from `REALISM.md` §1.
2. `CGI.clearKeys()`, then write with `setKey` a move that starts wide and low (`t3dDist` ≥ 12, `t3dHeight` ≤ 0.1, `t3dPitch` ≤ 0.1) and ends tight and
   high (`t3dDist` ≤ 7, `t3dHeight` ≥ 0.4), orbiting at least 30° of yaw. Every value must sit inside its documented range.
3. Add exactly one `t3dShake` event that peaks between 0.3 and 0.8 and decays to 0.05 within one second. Use `'hold'` once on purpose, then explain why
   `'hold'` is wrong for a decay and replace it.
4. Render three frames with `await CGI.renderAt(t)` at t = 0, 2.0 and 4.0, snapshot each, then call `CGI.freeze(false)`. Redo the move with
   `CGI.cameraMove('push-in', 0, 4, { ease: 'ease' })`, compare the end framing with your hand-written one, and say which you would ship if the client
   asked for an exact framing.
5. Audit your fx stack against the lens-character budget in section 9 point 4 — one sentence per key, naming the optical fact it stands for.

