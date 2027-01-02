# Lesson 10 — Editing, pacing and storytelling

Prerequisite: Lesson 9 (keyframes and camera moves). All names below are CGI Studio v35.0 —
189 `setFx` keys, 83 `window.CGI` methods, 37 keyable params, 21 SFX generators. When in
doubt ask the page: `CGI.describe()`.

## 1. The edit is the story

A shot is evidence; the sequence is the story. Kuleshov's experiment is the field in one
line: the same face plus a plate of food reads as hunger, plus a coffin reads as grief,
plus a child reads as tenderness — nothing changed but the second shot. The editor's job
is not "remove the boring bits" but to decide, per moment, what the audience already
knows, what it wants next, and how long it can be made to want it. Three questions at
every cut: what does the audience know before and after? Does the cut carry information
or just change the wallpaper? Is it early, on the beat, or merely where the clip ran out?

## 2. Cut on action

Cut *inside* a movement, not after it. If a character swings a weapon, the cut lands while
the arm is moving; the eye is tracking motion and forgives the jump because it is busy.
Cut before the swing and the shot feels clipped; cut after it and the shot feels finished
— and dead. Rule: cut 2–4 frames before the peak of the action so the new shot inherits
motion already in flight. In CGI Studio `CGI.setClipTrim(i, in, out)` sets per-clip trim
in seconds and `CGI.getClips()` returns `{name, dur, start, in, out, eff, isVideo}` — the
trim points *are* your cut points. At 24 fps a frame is 0.0417 s: trim in 1/24 s steps or
you are cutting at arbitrary sub-frame positions.

## 3. J cuts and L cuts

A straight cut moves picture and sound together. A **J cut** lets the next shot's audio
arrive early; an **L cut** lets the current shot's audio run on over the next picture.

- **J cut** (sound leads): next scene's sound starts 0.3–1.0 s before the picture cut. It
  pulls the audience forward — they hear the door and want to see it.
- **L cut** (sound trails): outgoing ambience or dialogue runs 0.5–2.0 s under the incoming
  shot. It stitches two shots into one place and one mood.

Sound editing and picture editing are one job. In CGI Studio the cue list *is* the sound
edit: `CGI.sfxAdd(type, t, opts)` places a cue on the same clock as the picture and
`CGI.sfxGet()` returns the list sorted by `t`. To J-cut an ambience, put the `rain` cue at
a `t` *before* the shot that shows the rain.

## 4. Match cut

A match cut links two shots by a shared shape, motion, colour or sound — the bone thrown
into the air becoming the satellite. The eye locks onto the shared element and reads the
cut as continuous. Types: **graphic** (same shape/composition/colour), **motion** (a
movement continues across the cut in the same screen direction), **sound** (a sound
bridges the cut — a close cousin of the L cut). In CGI Studio you build a match by making
the two frames agree: the same `t3dYaw` / `t3dDist` geometry either side of the cut, the
same `zoom` and `rotate`, and a `CGI.cameraMove(name, t0, t1, opts)` whose end pose equals
the next shot's start pose. Presets are `orbit`, `push-in`, `crane-up`, `reveal`, `face`;
`opts = {ease, clear}` and `clear` defaults to `true`, so pass `{clear: false}` to layer a
move on existing camera tracks instead of replacing them.

## 5. Continuity

Continuity is the promise that consecutive shots show the same event in the same world.
Break it and the audience stops watching the story and starts watching the edit. Check on
every cut:

- **Position** — leaving frame left should not mean re-entering frame left.
- **Eyeline** — if A looks screen-right at B, B looks screen-left at A.
- **Props, costume, light, weather** — weapon in the right hand stays there; key light
  from the left stays there; rain, fog and shadow length stay continuous.

In CGI Studio continuity is *parameter* continuity: `t3dLight`, `t3dFog`, `t3dMoon`,
`exposure`, `temperature`, `particles` / `particleDensity`, `charWeapon`, `charColor`,
`charX` / `charY`. `CGI.getFx()` returns all 189 current values — diff two snapshots of it
to catch a key that drifted between shots.

## 6. The 180-degree rule

Draw a line between the two subjects of a scene (the *action axis*). Keep the camera on one
side of it. Every shot from that side shows A facing one way and B the other, so the
audience always knows who is where. Cross the line and A and B swap screen sides — the
geography inverts and the audience feels a jolt it cannot name. Crossing is legitimate
when motivated: a moving subject, a camera travelling with the subject, or a deliberate
re-establishment of geography.

In CGI Studio the axis is `t3dYaw`. Put A near yaw 0 and B near yaw 3.0 and keep every
shot between those values. A `t3dYaw` keyframe travelling through the far side of the
circle (0.6 → -2.4) is a line crossing: take it on purpose.

## 7. Screen direction

Screen direction is the vector a subject moves in frame — left-to-right, right-to-left,
toward camera, away. Left-to-right reads as progress and right-to-left as return in
left-to-right-reading cultures: a convention, not a law.

- **Match on action** — shot A ends with the runner moving right, shot B starts moving
  right. A flip reads as a turnaround.
- **Preserve it across scale changes** — a wide moving right and a close-up moving left is
  confusing, not dynamic.
- **Use it for the reversal** — drive the hero back, reverse the direction, and the
  audience feels the reversal before they understand it.
- **Lead room** — a subject moving right wants space to the right of frame.

In CGI Studio screen direction lives in `charX` (0–1 across the frame), `flipH`, `rotate`
and camera `t3dYaw`. `flipH` mirrors the plate and everything in it: it reverses screen
direction, and it also flips any text or asymmetric detail in the shot.

## 8. Pacing and beat structure

Pacing is not speed. Pacing is the **rate of new information**: a slow shot that reveals
something every second feels fast; a fast shot that reveals nothing feels endless.

- **Shot length** — vary it. A 12 s beat is often 2 / 3 / 2.5 / 4.5 s, not 3 / 3 / 3 / 3.
- **Beat** — a unit of change: an arrival, a decision, an impact, a reveal. One beat per
  shot, and each beat deserves its own shot.
- **Acceleration** — shorten shots toward the climax. Shortening shot length is read as
  rising urgency with no other cue needed.

Structure a beat like a sentence: setup, build, turn, release. The turn must land on a
specific frame, not in a general area.

## 9. A 12 s action beat: establishing → build → impact → aftermath

12 s at 24 fps = **288 frames**.

| Phase | Share | Time | Job |
| --- | --- | --- | --- |
| Establishing | ~17% | 0.0–2.0 s | Where we are, who is here, which way is "forward". Wide, calm, one move at most. |
| Build | ~42% | 2.0–7.0 s | Raise the stakes, shorten the shots, commit the subject to the action. |
| Impact | ~13% | 7.0–7.6 s | The turn. Shortest shot in the piece; everything peaks on one frame. |
| Aftermath | ~28% | 7.6–12.0 s | Consequence, held. Let the audience read what changed. |

The build gets the most time because that is where the audience is made to *want* the
impact. The impact is over in a blink because impact is; stretching it kills it. The
aftermath is long because reading takes time — this is the shot amateurs cut too short.
Non-negotiable: the impact is the **shortest** interval, the aftermath is **longer** than
the impact, at most one camera move per shot, and no camera move *during* the impact
frame — that frame must be still and legible.

## 10. The role of camera moves

A camera move is a sentence, not decoration.

- **Push-in** (`t3dDist` falling, `cameraMove('push-in', …)`) — attention narrowing,
  commitment, encroaching threat. **Pull-out** — isolation, scale, loss of control.
- **Orbit** (`t3dYaw` sweeping, `cameraMove('orbit', …)`) — examination, circling, unease.
- **Crane up** (`t3dHeight`, `cameraMove('crane-up', …)`) — scale, release, summary.
- **Shake** (`t3dShake`, `shake`) — instability, chaos, documentary presence.
- **Reveal** (`cameraMove('reveal', …)`) — the move that *is* the beat.

Two rules. The move must stop before the cut or start after it; a move still travelling
when the picture cuts reads as an interruption. And the move carries the beat — start the
push-in when the decision is made, not when the shot begins. `CGI.setKey(key, t, value, ease)`
takes `ease` = `linear` | `ease` | `hold`; `hold` is how you keep a camera still between
two keys at the same value. `CGI.setRamp(key, on, toValue)` spans 0 → duration and is too
blunt for anything with a beat in it.

## 11. Timing the VFX and sound hits

The impact frame is a synchronisation problem. Five things land on or within ±1 frame of
the same `t`: (1) the **picture event** — the frame of contact; (2) the **VFX peak** — the
keyframed maximum of `bloom`, `exposure`, `shake`, `zoom`, `glitch`; (3) the **sound
transient** — `CGI.sfxAdd('metalClash', t, …)` places the cue's start and the transient is
at the start, so cue time is hit time; (4) the **camera reaction** — a `shake` or `zoom`
punch *after* the event, never before; (5) the **animation change** — `t3dAnim`
(0 idle · 1 walk · 2 run · 3 fly) switched with `hold` keys so the clip changes on the beat,
not on a crossfade.

Conventions that read as correct:

- **Sound leads picture by 0–1 frame** at impact — tighter and more physical; picture
  leading sound reads as lag.
- **VFX peaks 1–2 frames after contact** — light and debris are consequences.
- **Shake decays, it does not switch off**: key it up on the impact frame and back to 0
  over 6–12 frames with `ease`.
- **Sound tails are free** — `explosion` has a `tail` param (0–1, default 0.5) and
  `subDrop` runs two seconds. The aftermath shot is *for* those tails.

`CGI.sfxAuto()` is a useful starting point and a bad finishing point: a `drumHit` on every
detected beat plus a `whoosh` on each `zoom` / `exposure` / `glitch` / `shake` keyframe. It
scores the grid, not the story. Beat times come from `CGI.getBeats()`.

## 12. Worked 12 s timeline (24 fps, 288 frames)

Hero-and-brazier beat: walk in, swing, clash, aftermath. Frames are `round(t × 24)`.

| Time | Frame | Phase | Picture | Camera / VFX | Sound cues |
| --- | --- | --- | --- | --- | --- |
| 0.0 | 0 | Establishing | Arena, hero mid-frame, braziers lit | `t3dDist` 9.0, `t3dYaw` 0.6, `t3dPitch` 0.28, `t3dShake` 0.05 | `rain` 0, gain -18, len 3; `wind` 0, gain -22, len 4 |
| 0.8 | 19 | Establishing | Slow drift begins | `t3dDist` 9.0 → 7.6 at 2.0, `ease` | — |
| 2.0 | 48 | Build | `t3dAnim` 1 (walk), `hold` key | `t3dYaw` 0.6 → 0.9 at 5.0 | `footsteps` 2.1, gain -14, `p.steps` 3 |
| 2.4 | 58 | Build | Tension starts | `bloom` 0.2 → 0.35 at 5.0 | `riser` 2.4, gain -12, len 2 |
| 4.2 | 101 | Build | Weapon raised, `charPose` ramps | `t3dDist` 7.6 → 6.0 at 7.0, `ease` | `heartbeat` 4.2, gain -16, `p.bpm` 110 |
| 5.4 | 130 | Build | Swing begins — shortest pre-impact shot | `zoom` 1.0 → 1.12 at 7.0 | `swing` 5.4, gain -8, `p.weight` 0.7 |
| 7.0 | 168 | Impact | Contact frame; picture event and transient share it | `t3dAnim` 2 (run) `hold`; `bloom` 0.35 → 1.0; `exposure` 0 → 0.12 | `metalClash` 7.0, gain -2, pan 0.15, `p.size` 0.75 |
| 7.0 | 168 | Impact | Camera reacts after contact | `shake` 0 → 0.5 at 7.0, → 0 at 7.5; `zoom` 1.12 → 1.0 at 7.5 | `subDrop` 7.05, gain -6 (2 s tail under the aftermath) |
| 7.6 | 182 | Impact → Aftermath | Debris settles, hero back on the dais | `t3dDist` 6.0 → 8.5 at 11.0, `ease`; `t3dShake` → 0 | `thunder` 7.8, gain -10, `p.distance` 0.4 |
| 8.6 | 206 | Aftermath | Held wide — longest shot in the piece | `bloom` 1.0 → 0.25 at 11.0; `exposure` 0.12 → 0 | `wind` 8.8, gain -20, len 3 |
| 11.0 | 264 | Aftermath | Settle | `t3dDist` hold at 8.5; `vignette` 0.35 → 0.5 | — |
| 12.0 | 288 | End | Last frame is 287 | — | `rain` tail cut by the range |

Phase lengths: establishing 2.0 s, build 5.0 s, impact 0.6 s (shortest interval), aftermath
4.4 s (longer than impact). The arithmetic checks of section 9 both hold.

```js
CGI.sfxClear();
CGI.sfxAdd('rain', 0, { gain: -18, len: 3, p: { density: 0.5 } });
CGI.sfxAdd('swing', 5.4, { gain: -8, p: { weight: 0.7 } });
CGI.sfxAdd('metalClash', 7.0, { gain: -2, pan: 0.15, p: { size: 0.75, bright: 0.6, ring: 0.65 } });
CGI.sfxAdd('subDrop', 7.05, { gain: -6 });
CGI.setFx({ sfxOn: 1, sfxMaster: -2, sfxClip: 0.5 });
CGI.setKey('t3dDist', 0, 9.0, 'ease');  CGI.setKey('t3dDist', 2, 7.6, 'ease');
CGI.setKey('t3dDist', 7, 6.0, 'ease');  CGI.setKey('t3dDist', 11, 8.5, 'ease');
CGI.setKey('shake', 0, 0, 'hold');      CGI.setKey('shake', 7, 0.5, 'ease');
CGI.setKey('shake', 7.5, 0, 'ease');   // hold 0 until 7, jump, then decay
CGI.setKey('t3dAnim', 0, 0, 'hold');    CGI.setKey('t3dAnim', 2, 1, 'hold');
CGI.setKey('t3dAnim', 7, 2, 'hold');
CGI.setRange(1, 0, 12);
```

Check before you commit: `await CGI.renderAt(7.0)` then `CGI.snapshot()` — the impact frame
must read at a glance, subject silhouetted, pose at full extension. If that frame is
unreadable, no amount of pacing fixes the shot.

## 13. Teach-back: 5 things to remember

1. **The cut is the meaning.** A shot is evidence; the sequence is the story.
2. **Cut inside motion and overlap the sound.** Trim to the action (`setClipTrim`), cut
   2–4 frames before the peak, use J and L cuts to carry the audience across the join.
3. **Continuity and the 180-degree rule are audience trust.** Same side of the axis
   (`t3dYaw`), same screen direction (`charX`, `flipH`), same light, same props.
4. **Pacing is the rate of new information.** Vary shot length, one beat per shot, shorten
   toward the climax.
5. **The impact frame is a synchronisation problem.** Picture event, VFX peak, sound
   transient, camera reaction and clip change all within ±1 frame; sound leads by a hair,
   VFX peaks 1–2 frames late, shake decays.

## 14. Exercise

Build the section 12 beat, then break it on purpose.

1. Set up the arena and hero, place the cues with `CGI.sfxAdd`, key camera and VFX with
   `CGI.setKey`, and `CGI.setRange(1, 0, 12)`.
2. Render the check frames 0, 2, 5.4, 7.0, 7.6, 8.6, 11.0 with `await CGI.renderAt(t)` +
   `CGI.snapshot()`; confirm 7.0 is the most legible frame in the set.
3. **Move the clash.** Re-time `metalClash` to 7.4 (4 frames late), re-render 7.0 and 7.4;
   then to 6.9 (sound leading). One sentence on how each version differs.
4. **Cross the line.** Add `CGI.setKey('t3dYaw', 9, -1.8, 'ease')`, render 8.6 and 9.5,
   describe the jolt; then motivate it with a `whoosh` at 8.4 and a `shake` ramp.
5. **Flatten the rhythm.** Re-time to equal 3 s shots and note what the piece loses.
6. Finish with the Lesson 8 checks: `CGI.getFx()` diffed against your continuity set,
   `CGI.sfxGet()` cue count and times, `CGI.lastExport().cues` matching after export.

Deliverable: one paragraph naming the two cuts that carry the most meaning and the exact
frame each lands on.
