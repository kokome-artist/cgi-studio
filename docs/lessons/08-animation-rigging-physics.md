# Lesson 08 — Animation, rigging and physics

A still frame is geometry plus light; a moving frame is geometry plus light plus a **function of `t`**.
This lesson covers the two ways that function is built — keyframes you author and physics you simulate —
and the rig between them. Names are checked against `AGENTS.md` and `docs/AI_PLAYBOOK.md` for CGI Studio
**v35.0** (189 fx keys, 83 methods, 37 keyable params); anything undocumented is marked *not stated*.

## 1. Keyframe animation

A keyframe is a tuple: **(parameter, time, value, easing)**. `CGI.setKey(key, t, value, ease)` is the whole
authoring surface — three keys make a motion, e.g. `CGI.setKey('t3dDist', 0, 9)`,
`CGI.setKey('t3dDist', 3, 6.5, 'ease')`, `CGI.setKey('t3dDist', 6, 5.5, 'ease')`. It takes **any** fx key;
the 37 in `CGI.describe().keyable` are only the ones the graph UI draws. `CGI.setRamp(key, on, toValue)` is
the two-key shortcut (0 → duration); `CGI.getKeys()` reads every track back; `CGI.clearKeys(key)` drops one
track, or all with no argument. `CGI.cameraMove(name, t0, t1, opts)` writes a whole camera move as keys on
`t3dYaw`, `t3dPitch`, `t3dDist` (presets `orbit`, `push-in`, `crane-up`, `reveal`, `face`; `opts = {ease,
clear}`). Keyframe times are **clamped to the clip duration** — a key at t=8 on a 5 s clip lands at 5.

**Interpolation.** Between two keys the renderer has to guess; it evaluates the track at the current `t`.
**linear** = constant rate, right for things already travelling at speed and for mechanical motion.
**ease** = smoothstep with zero velocity at both keys: the default, and the one that makes motion feel like
it has mass. **hold** = a step, the value staying at the previous key until the next one — not a motion, a
**switch**. The easing on a key governs the segment *arriving* at it: `ease` into a hit, `linear` out of it.

**Curves.** Keys are control points; the *curve* is what the audience sees. Ease **both** ends of a move —
one `ease` key and one default key gives a move that accelerates then stops dead, which reads as a cut,
not a settle. Hold then ease is an impact: a long hold then a short ease into a new value reads as a pause
then a snap. And **`t3dSpin` is not a curve you can key safely** — it multiplies absolute time
(`rotation.y = t * spin`), so changing it mid-clip teleports the rotation. (`renderThree()` reads the
**effective**, keyframed fx — what you key is what renders.)

**Cycles and loops.** There is **no cycle/loop modifier** on the keyframe system — nothing in the
documented API flags a track to repeat every N seconds, so a repeating move is written out as repeated keys
or generated in a loop in your driver script (any internal cycling: not stated). The human's clips **loop**
(`action.time = t * t3dClipSpeed`).

## 2. The pose → skeleton → skinning chain

`skeleton (a parent/child hierarchy of bones) → pose (a rotation per bone) → mesh → skinning`, the skinning
being the per-vertex step in which the mesh follows the bones.

**A bone** is a transform with a parent — a hip, a femur, a shin, a foot. Rotating the hip carries the
femur, shin and foot with it; that inheritance is the entire point of a hierarchy. **A pose** is a set of
per-bone rotations; the rest pose is the bind pose, and a clip is a sequence of poses. **Skinning** (linear
blend skinning) is where each vertex carries **weights** summing to 1 naming the bones that pull it. A
vertex on the elbow might be 0.5 upper arm / 0.5 forearm — that gradient is why an elbow bends smoothly
instead of tearing. Weights are computed at export time; **the mesh does not know about motion, the weights
do.** Bad weights collapse a shoulder or dent a thigh; bad bones give the wrong *shape* of motion.

**FK vs IK.** In forward kinematics you set each joint's rotation and the end effector (hand, foot) goes
wherever the chain puts it — simple, predictable, hard to plant a foot. In inverse kinematics you specify
where the end effector must be and the solver works back up the chain for the joint rotations — that is what
keeps a planted foot planted while the hips move. FK suits limbs in flight, IK limbs in contact. CGI
Studio's rigs are clip-driven and the documented API exposes **no IK controls** — no IK targets or pole
vectors in the fx key list. Need a planted foot? Bake it into the clip.

## 3. Animation clips and cross-fading

A **clip** is a named, time-indexed set of bone curves — an asset, not a value. The human ships four,
selected by `t3dAnim`: **0 `idle` · 1 `walk` · 2 `run` · 3 `fly`**. `t3dAnim` is a **select** key, so
interpolating it is meaningless — key it with `hold` (`CGI.setKey('t3dAnim', 0, 1, 'hold')`).

`t3dClipSpeed` (0–3, step 0.05, default 1) scales playback rate — how a walk becomes a stalk, or a run a
sprint. **Cross-fading** is the blend between two clips: both play and their bone rotations are lerped by a
weight ramping 0 → 1 over a short window instead of snapping. The human uses a **0.28 s crossfade**, a
manual weight fade rather than the mixer's built-in one, so the pose stays a pure function of `t`:
`action.time = t * t3dClipSpeed`, plus that weight fade.

That determinism is the point: scrubbing to any `t`, or rendering offline frames out of order, gives the
same pose every time — why the human is safe for the frame-accurate export path and the physics is not.
(Not `xDissolve`, default 0.6 s: that is the timeline's **video** cross-dissolve, not a rig blend.) For
glTF models you load yourself, `CGI.clips3d()` lists clip names and `CGI.setClip(i)` selects one.

## 4. Procedural animation vs baked clips

**Baked**: every bone curve is precomputed and stored; playback is a lookup — cheap, deterministic,
identical every run, unable to react. **Procedural**: the pose is computed at render time from a function
of time and state — sines, springs, noise, a solver — so it can react, is compact, and is harder to make
expressive. CGI Studio uses both: **baked clips for anything that must be identical on re-render, physics
for anything that must look un-authored.**

- **Baked** — the 53-bone human's `idle` / `walk` / `run` / `fly` clips.
- **Procedural parameters** — the primitive robot's `charPose` (arm raise), `charElbow`, `charStride` (leg
  stride, −1…1), `charAura`, and the `charPhysics` "tail & cape physics" toggle.
- **Procedural but deterministic** — `t3dShake` is camera noise from sin sums of `t`; `t3dSpin` is the same
  idea (`rotation.y = t * spin`). **Simulated** — the ragdoll and crates: neither authored nor a function of
  `t`, and **not** deterministic across runs.

## 5. The human character in CGI Studio

`models/human.glb` is a MakeHuman CC0 hm08 mesh (skin, eyes, brows, lashes, teeth, hair, shirt, jeans,
shoes) on a **53-bone MakeHuman `game_engine` skeleton with MPFB weights**, with the four clips above.

| Key | Type | Range / options | Default |
| --- | --- | --- | --- |
| `chReal` | check | 1 = real human, 0 = primitive robot | 1 |
| `t3dAnim` | select | 0 idle, 1 walk, 2 run, 3 fly | 0 |
| `t3dClipSpeed` | range | 0–3, step 0.05 | 1 |
| `chHeight` | range | 0.6–1.5, step 0.01 | 1 |
| `chRagdoll` | check | 0 / 1 | 0 |

- `chReal` **swaps the character**, it does not recolour it, and it is **not keyable** (removed in v33.0) —
  set it, do not animate it. `chReal: 0` brings back the primitive robot, which `charPose` / `charElbow` /
  `charStride` drive.
- `chHeight` scales the character's **size**; `t3dHeight` (−0.2–2, keyable) is the **3D scene height
  offset**. `chHeight` is not keyable. Read `CGI.state().human` → `{on, want, ready, ragdoll, clips}` and
  **poll `ready`** before judging a frame: the GLB is ~5 MB and prefetched, and `on` only turns true after a
  frame has rendered.

**The "Superman / Hulk clone" characters (`ch2*`, `ch3*`): not stated.** Neither `AGENTS.md` nor
`AI_PLAYBOOK.md` mentions any `ch2*` or `ch3*` fx keys, nor any clone or variant character beyond the human
and the robot. The only documented variant mechanism is `CGI.charPreset(i)`, 0-based: 1 Hero (default), 2
Spider-Man, 3 Venom, 4 Iron Armour; 0 = Custom and returns `false` — and that table recolours the
**primitive** character; it does not load a second mesh. Do not write `ch2*` keys: `setFx` returns `false`
for any key outside the 189.

## 6. Ragdoll physics and rigid-body simulation

**The vocabulary.** A **body** is a rigid object with position, orientation, velocity and mass. A **shape**
is the collision geometry on it (box, sphere, capsule, plane) — a cheap stand-in, since the visual mesh
never collides. **Mass** resists acceleration: static bodies never move, kinematic bodies are moved by
animation and push others without being pushed. **Constraints / joints** tie bodies together (hinge,
cone-twist, distance). **Damping** is per-body drag on linear and angular velocity — without it a tumbling
body spins forever. **Restitution** is bounciness, 0 a dead stop and 1 a perfect bounce. **Sleeping** takes
a body below a velocity threshold out of the solver until something touches it — the difference between a
stable pile and a jittering one. **Collision filters** are bitmasks deciding which pairs are even tested
(usually: ragdoll parts do not collide with each other). **Substeps** integrate the frame in small fixed
steps — a fixed timestep plus a max substep count keeps it stable on a slow frame.

**The cannon-es setup.** Four physics keys plus one ungrouped key:

| Key | Type | Range | Default |
| --- | --- | --- | --- |
| `physOn` | check | 0 / 1 | 1 |
| `physGravity` | range | 0–30 m/s², step 0.1 | 9.82 |
| `physChar` | check | 0 / 1 | 1 |
| `chRagdoll` | check | 0 / 1 | 0 |
| `physRestitution` | number (ungrouped) | — | 0.35 |

Documented internals (v34.0 / v33.0 notes): `physRestitution` is wired to `world.defaultContactMaterial`;
the solver runs **14 iterations** with **`allowSleep`**; crates spawn on the dais top with seeded RNG,
damping and sleep; the world steps as **`world.step(1/120, dt, 8)`** — a fixed 1/120 s step, up to 8
substeps per frame. Static colliders exist for the dais, pillars, braziers, obelisks, arch and boulders; the
character collider is **kinematic and carries a real velocity** (v34.0). Per-body masses, damping and
collision filter groups are **not stated**.

**The ragdoll.** `chRagdoll` replaces the human's clip pose with a simulated skeleton: **15 cannon-es
bodies + 14 cone-twist joints** on the main bones, a **static plane at the dais top, y = 0.22** as ground
(`groundAdded` in `ragdollInfo()`), **pelvis-driven**; turning it **off returns the clip pose**.

```js
CGI.ragdoll(1);                 // or setFx('chRagdoll', 1) — keyable, so it can be keyed
CGI.ragdollInfo();              // {on, bodies, constraints, groundAdded, y:[...]} or null
CGI.ragdollBlast(0, 1.2, 0, 6); // impulse bodies within 3 m; returns how many were hit
CGI.physicsDrop(); CGI.physicsReset(); CGI.physicsClear();  // spawn / respawn 6 crates / remove all
CGI.physicsSet({ physOn: 1, physGravity: 9.82, physChar: 1 }); CGI.physicsInfo();
```

`ragdollBlast(x, y, z, power)` is the action beat: a world-space point, a 3 m radius, a strength — and it
returns the hit count, so **0 means the ragdoll is inactive**. `physicsClear()` removes bodies **and** their
meshes; `physOn` defaults to **1** and `physicsReset()` spawns crates, so props appear unasked.
**Determinism, honestly:** the clip pose is a pure function of `t`, physics is not — two renders of the same
`t` after a simulation has run will differ. Reset bodies between takes.

## 7. Staging a believable action beat

A believable beat is **anticipation → action → contact → settle**. Keyframes carry the first two and the
last; physics carries contact and settle, because contact is where authored curves stop looking real. A
hero is blasted off his feet at t = 2.0 s in a 6 s shot:

```js
CGI.setFx('t3dOn', 1);                                     // 0. prep
await page.waitForFunction(() => CGI.state().human.ready); // the human is ~5 MB — wait for it
CGI.physicsClear();                                        // crates you did not ask for
CGI.setFx({ t3dAnim: 2, t3dClipSpeed: 1.1, t3dRefl: 0.55, t3dWet: 0.8 });
CGI.setKey('t3dDist', 0, 9.0);  CGI.setKey('t3dDist', 1.6, 7.2, 'ease');   // 1. anticipation
CGI.setKey('t3dDist', 2.0, 7.2, 'linear');                 // hold through the hit
CGI.setKey('chRagdoll', 0, 0, 'hold');                     // 2. contact: clipped human
CGI.setKey('chRagdoll', 2.0, 1, 'hold');                   // physics takes over at t=2.0
CGI.ragdollBlast(0, 1.2, 0, 6);                            // the impulse: point, radius, power
CGI.setKey('t3dYaw', 2.0, 0.6, 'hold'); CGI.setKey('t3dYaw', 5.0, 0.9, 'ease');   // 3. settle
CGI.sfxClear();                                            // 4. sound, on the same clock
CGI.sfxAdd('whoosh', 1.6, { gain: -10, p: { bright: 0.6, sweep: 0.8 } });
CGI.sfxAdd('thud', 2.05, { gain: -3, p: { weight: 0.85 } });   // 0.05 s after the hit
// then: await CGI.renderAt(2.5); CGI.snapshot(); CGI.ragdollInfo(); CGI.freeze(false);
```

**Why each choice reads.** The **`hold` on `chRagdoll`**: it is a boolean, and the switch *is* the impact —
same rule as `t3dAnim`, `charWeapon`, `charProps`. **`ease` on the push-in, then `linear` through the hit**:
the camera decelerates into the moment and then stops, so the eye stays on the body. **`ragdollBlast` at
2.0, the same instant the mode switches**: before the ragdoll exists it returns 0; after, it launches a body
already on its way down. **The 0.05 s offset on the `thud`**: sound a hair after picture reads as weight.
**The camera move ends before the body does**, and **`physicsClear()` first** or the ragdoll lands among six
crates.

**Failure modes**, in the order they bite: forgetting `t3dOn: 1` (flat 2D frame); not waiting for
`state().human.ready` (empty dais); keying `chRagdoll` with `ease`; expecting the same ragdoll twice.

## Teach-back: 5 things to remember

1. **A key is (parameter, time, value, ease) and the ease is the performance.** `linear` for things in
   flight, `ease` for things with mass, `hold` for anything that is a switch — `t3dAnim`, `chRagdoll`.
2. **Skinning is weights, not bones.** The skeleton supplies the hierarchy; the weights decide how the mesh
   follows it. A smooth elbow is a weight gradient, not a bone.
3. **FK is authored, IK is solved, clips are baked.** The human is a 53-bone MakeHuman rig playing four
   baked clips (`idle` / `walk` / `run` / `fly`) with a 0.28 s crossfade and `action.time = t * t3dClipSpeed`.
4. **Physics buys contact and costs determinism.** `chRagdoll` = 15 bodies, 14 cone-twist joints, a static
   plane at y = 0.22, pelvis-driven; `ragdollBlast` returns the hit count (0 = inactive);
   `world.step(1/120, dt, 8)`, 14 solver iterations, `allowSleep`. Reset bodies between takes.
5. **Never guess a key.** `setFx` accepts the 189 keys in `AGENTS.md` and nothing else, and an unknown key
   silently returns `false`. Call `CGI.describe()` and read `fx[i].key` first.

## Exercise

Build a **4-second, 24 fps "ragdoll hit" shot** in CGI Studio and prove it.

1. Call `CGI.describe()` once. Confirm the version, that `chRagdoll` is keyable, and that `chReal` is not.
2. Set `t3dOn: 1`, wait for `CGI.state().human.ready`, then `CGI.physicsClear()`.
3. Author the anticipation: `t3dAnim` to `run` (2) with `hold` at t = 0, and a `t3dDist` push-in from 9 to
   7.2 over 1.6 s with `ease`. Use `CGI.getKeys()` to confirm you have exactly the tracks you meant.
4. At t = 2.0 key `chRagdoll` to 1 with `hold` and fire `CGI.ragdollBlast` with a power you chose. Record
   what `ragdollInfo()` reports before and after.
5. Add a `thud` cue ~0.05 s after the hit and a `whoosh` just before it; confirm with `CGI.sfxGet()`. Then
   render `await CGI.renderAt(2.5)`, snapshot, and `CGI.freeze(false)`.
6. **The check:** render `renderAt(2.5)` twice from a clean reset and diff the two `snapshot()` strings.
   Report whether they match, and why the answer is what it is.
7. **Then the fix:** key `chRagdoll` to 0 at t = 3.0 and confirm the character returns to its clip pose.
   State which mode — clip or ragdoll — you would use for a frame-accurate offline export, and why.
8. Write down, without looking, what `ch2*` and `ch3*` are; anything but "not documented in AGENTS.md"
   means re-read section 5.
