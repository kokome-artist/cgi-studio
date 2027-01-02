# Lesson 11 — Sound design and delivery

Prerequisite: Lesson 10 (editing and pacing). Sections 1–5 and 8–9 are general practice, not
a CGI Studio API. The engine, cue and export facts in sections 6–7 and 10 are from
`AGENTS.md` for v35.0 (189 `setFx` keys, 83 methods, 21 SFX generators). When a name is in
doubt, ask the page: `CGI.describe()` / `CGI.sfxList()`.

## 1. The four sound categories

Every soundtrack is built from four tracks, and each has a job. Name them separately before
you place a single cue; most amateur mixes fail by collapsing all four into one.

| Category | Job | On screen | CGI Studio generators |
| --- | --- | --- | --- |
| **Ambience** | The room and the world: the bed that says "we are still here". Continuous, low, no attention. | nothing — it is what you notice when it is *missing* | `rain`, `wind`, `thunder` |
| **Foley** | Human-scale physical action: footsteps, cloth, breath, a hand on a hilt. | the character's body | `footsteps`, `heartbeat` |
| **SFX / hard effects** | The event: impacts, weapons, explosions, machinery. Loud, transient, punctuating. | the event itself | `metalClash`, `metalHit`, `metalRing`, `thud`, `explosion`, `boom`, `glassBreak`, `swing`, `whoosh`, `bell`, `drumHit` |
| **Music / tone** | Emotion and time: tells the audience how to feel and how long to wait. | nothing | `riser`, `shimmer`, `subDrop`, `zap`, `powerUp` |

A cue list is these four layers, not a list of hits. Ask of every cue: which of the four is
this, and is that layer already covered? Note that the engine's own category column in
`CGI.sfxList()` differs from this grouping — `subDrop` is filed under explosion, `zap` and
`powerUp` under sci-fi, `bell` under metal — because that column describes how a sound is
synthesised. The four categories above describe its job in the mix, which is what you
place cues by.

## 2. Layering

Layering means stacking sounds on the *same event* so no single one has to do the whole job.
A real impact is never one sound; three layers is the working minimum for a hero event:

- **Sub** — weight, 20–80 Hz. `boom` (depth), `subDrop`, `thud` weight.
- **Body** — character, 100–800 Hz. `metalClash` `size`, `thud`.
- **Detail / transient** — the crack that says "now", 2–10 kHz. `metalClash` `bright`,
  `glassBreak` spread, `explosion` crack.

Layer across time as well as frequency: the transient fires on the impact frame, the body
rings 0.5–2 s, the sub tail runs under the next shot. You layer by placing several cues at
(or within a few frames of) the same `t`, each with its own `gain`, `pan` and `p`.
`explosion` already bakes this in — crack, noise body, 55→25 Hz sub drop, rumble tail,
crackle pops — so do not stack three explosions where one plus a `boom` does the job.
Two mix rules: **one thing at a time may be loud** (the impact, not the ambience), and
**panning separates layers** — `pan` -1 hard left, 1 hard right. Put the clash where the
clash is on screen; keep the bed centred.

## 3. EQ and filter basics

An equaliser changes level per frequency band; a filter removes a band. Four shapes cover
almost everything:

- **High-pass (low cut)** — removes rumble below a chosen frequency; keeps ambience out of
  the sub range so the sub is free for impacts.
- **Low-pass (high cut)** — removes brightness. Distance *is* a low-pass: `thunder` has a
  `distance` param (0–1, default 0.5) that is exactly this, and `boom` is a low-passed swell
  with no crack.
- **Bell / peaking** — boost or cut a band around a centre frequency. The surgical tool: cut
  300–500 Hz for boxiness, cut 2–4 kHz for harshness.
- **Shelf** — tilt everything above or below a frequency: air above 8 kHz, warmth below 200 Hz.

Principles: cut before you boost; if two sounds fight, carve the one that matters less
rather than turning the other up; anything below about 60 Hz is felt more than heard, so
reserve it. CGI Studio has no per-cue EQ — you choose the generator, its `p` parameters and
its `pitch` (semitones, -12…12). `pitch` up reads smaller and closer; down, bigger and
further.

## 4. Loudness

Two different measurements, and mixing them up is the classic beginner error.

- **dBFS peak** — sample level in the digital domain. 0 dBFS is the ceiling: a sample above
  it clips, and clipping is unrecoverable distortion. Peak tells you whether you are safe,
  nothing about how loud it feels.
- **LUFS integrated** — loudness in loudness units, full-scale, integrated over the whole
  programme. It is a perceptual measure (ITU-R BS.1770 / EBU R128) and it is what platforms
  normalise on. Integrated is the whole-programme figure; short-term LUFS is the 3 s window
  used to see the loudness *curve*.

Typical targets, as general practice — verify against the platform's current spec:

| Delivery | Integrated loudness | True peak |
| --- | --- | --- |
| Web video (YouTube-style, social) | around -14 LUFS | ≤ -1 dBTP |
| Podcast / spoken word | around -16 LUFS | ≤ -1 dBTP |
| EBU broadcast (R128) | -23 LUFS | ≤ -1 dBTP |
| ATSC broadcast (A/85) | -24 LKFS | ≤ -1 dBTP |

Platforms normalise playback loudness, so mixing hotter than the target buys nothing and
costs you the peaks. In CGI Studio the mix controls are three fx keys: `sfxOn` (master
switch, default 1), `sfxMaster` (mix level in dB, -24…12, default 0) and `sfxClip` (level of
the source clip's audio track, 0–1, default 0.8); cue `gain` is -24…12 dB. The quality gate
in `AI_PLAYBOOK.md` is blunt: anything at full scale, or `sfxMaster` above 0, gets lowered.
Leave 6–10 dB of headroom in the cue list and take it back in the encode.

## 5. Sync to picture

Sound must land on the frame, not near it. Three kinds of sync:

- **Hard sync** — a transient exactly on the visible event. Same frame or 1 frame early;
  late is always wrong, early reads as tight.
- **Physical sync** — sound follows physics: a whoosh peaks as the object passes camera, a
  Doppler drop as it recedes (`swing` has that drop built in), debris crackle after impact.
- **Narrative sync** — the sound of a cut arriving before the picture (J cut) or running on
  after it (L cut), as in Lesson 10.

Timing tools: cue `t` in seconds on the same clock as the picture; `CGI.getBeats()` for the
detected beat times of the loaded clip; `CGI.sfxAuto()` to draft a score (a `drumHit` per
beat plus a `whoosh` on each `zoom` / `exposure` / `glitch` / `shake` keyframe) — then
hand-place. `CGI.sfxPreview(from)` auditions from a time, `CGI.sfxStop()` stops it.
Rendering is deterministic: a cue's random source is seeded from its `seed`, its `type` and
its position in the list, so the same cue list always renders the same audio.

## 6. The CGISfx engine and its 21 generators

`CGISfx` is a pure-JS procedural synthesis engine bundled in the page — no samples, no
network, no Web Audio needed to render. `window.CGISfx.version` is `1.0.0`, exposed as
`CGI.state().sfx.engine`. It renders a **cue list** offline into a stereo buffer, which the
page mixes for preview, for `sfxRenderWav()`, for the frame zip and for `exportVideo()`.

| Generator | Category | Parameters (defaults) | What it is |
| --- | --- | --- | --- |
| `metalClash` | metal | size 0.6, bright 0.55, ring 0.55 | Big sword-on-staff clang: 20 inharmonic partials, noise transient, sub thump, sizzle tail |
| `metalHit` | metal | size 0.4, bright 0.6, ring 0.4 | Lighter, shorter clang — smaller body, fast ring-out |
| `metalRing` | metal | size 0.5, bright 0.5, ring 0.6 | Pure resonant ring-out, no transient, long decay |
| `bell` | metal | size 0.5 | Temple bell: hum/prime/tierce/quint/nominal partials, beating pairs, soft mallet |
| `thud` | impact | weight 0.6 | Heavy body impact: pitch-dropping sine, low-passed noise thump, debris |
| `glassBreak` | impact | size 0.5, spread 0.5 | Bright crack, low thump, spray of high shard pings |
| `explosion` | explosion | size 0.65, tail 0.5 | Crack, falling-cutoff noise body, 55→25 Hz sub drop, rumble tail, crackle |
| `boom` | explosion | depth 0.6 | Deep sub boom, soft attack, no crack |
| `subDrop` | explosion | — | Two-second sine glide 70→28 Hz with harmonics |
| `whoosh` | air | bright 0.55, sweep 0.7, shape 0.35 | Band-passed noise with moving centre frequency and a stereo pan sweep |
| `swing` | air | weight 0.5 | Short whoosh with a Doppler-style pitch drop and a faint metallic hiss |
| `drumHit` | perc | pitch 0.5, room 0.45 | Taiko / war drum: sine drop, skin noise burst, three body modes, room tail |
| `riser` | tone | — | Sweeping noise plus a gliding tone, accelerating tremolo, ends abruptly |
| `shimmer` | tone | density 0.6, tone 0.5 | 10–20 short bell grains at random times and pentatonic pitches |
| `zap` | sci-fi | tone 0.5 | Fast FM sweep down (2 kHz → 150 Hz) with a noise click |
| `powerUp` | sci-fi | tone 0.5 | Detuned saw stack gliding up an octave, tremolo, choir-like formant |
| `thunder` | ambience | distance 0.5 | Low-passed rumble, 2–4 rolling swells, one crack at the start |
| `rain` | ambience | density 0.5 | Filtered noise bed plus thousands of droplet impulses; loopable |
| `wind` | ambience | strength 0.5 | Slow band-passed noise with LFO gusts; loopable |
| `footsteps` | foley | steps 1–4 (2), surface 0.35 | Gravel / stone footsteps: 1–4 crunch bursts spaced by a step interval |
| `heartbeat` | foley | bpm 40–160 (70) | Two low thumps per beat (lub-dub) at a chosen tempo |

A cue is `{type, t, gain, pan, pitch, len, seed, p}`: `type` required, `t` ≥ 0, `gain` -24…12
dB, `pan` -1…1, `pitch` -12…12 semitones, `len` 0.25…4 (length multiplier), `seed` optional,
`p` the per-generator parameters above. Cues are sanitised on the way in — unknown types and
non-numeric `t` are dropped — and the list is kept sorted by `t`.

The sound API, all on `window.CGI`:

- `CGI.sfxAdd(type, t, opts)` — add one cue; returns the list length minus one **after the
  sort**, which is not necessarily your cue's slot, or `-1` when rejected. Re-read
  `CGI.sfxGet()` before `CGI.sfxRemove(i)`.
- `CGI.sfxClear()` empties the cue list and stops the preview; `CGI.sfxGet()` is a deep copy;
  `CGI.sfxSet(array)` replaces the whole list (sanitised, sorted); `CGI.sfxList()` gives the
  21 generators with their parameter descriptors; `CGI.sfxRemove(i)` deletes one.
- `CGI.sfxRenderWav()` — **Promise** → `ArrayBuffer` of the 16-bit stereo WAV mix for the
  current range (or `null` if the engine is missing). `CGI.sfxDownload()` → `{ok, bytes}`.
- `CGI.sfxPreview(from)` / `CGI.sfxStop()` / `CGI.sfxAuto()`.

```js
CGI.sfxClear();
CGI.sfxAdd('rain',       0,   { gain: -20, len: 3, p: { density: 0.5 } });   // ambience
CGI.sfxAdd('footsteps',  1.1, { gain: -16, pan: -0.2, p: { steps: 3, surface: 0.4 } }); // foley
CGI.sfxAdd('swing',      3.0, { gain: -9, pan: 0.2, p: { weight: 0.7 } });    // air
CGI.sfxAdd('metalClash', 3.4, { gain: -2, pan: 0.15, p: { size: 0.75, bright: 0.6, ring: 0.65 } });
CGI.sfxAdd('boom',       3.4, { gain: -8, p: { depth: 0.8 } });               // sub layer
CGI.sfxAdd('riser',      2.0, { gain: -14, len: 1 });                         // tone
CGI.setFx({ sfxOn: 1, sfxMaster: -3, sfxClip: 0.6 });
CGI.sfxPreview(0);                     // audition, then CGI.sfxStop()
const wav = await CGI.sfxRenderWav();  // ArrayBuffer — save as audio.wav
```

## 7. The mix keys

`sfxOn` (check, default 1) is the master switch for the procedural SFX layer; `sfxMaster`
(range, -24…12 dB, default 0) is the level of the cue mix; `sfxClip` (range, 0…1, default
0.8) is the level of the source clip's own audio track. With `sfxOn` on, the cue mix and the
clip audio are summed through a `MediaStreamDestination` and muxed into the `exportVideo()`
WebM (VP9 + Opus); the frame zip gets `audio.wav` and `cues.json` beside the frames. Those
three keys are the whole mix — everything else is the cue list.

## 8. Delivery: codecs, containers, bitrate

**Codecs.** H.264 (libx264) is the universal web codec — plays everywhere, encodes fast, good
at 4–10 Mbps for 1080p. H.265 / HEVC (libx265) gives roughly half the bitrate for the same
quality but has patchier playback support and slower encodes; use it when the target is
known to accept it. ProRes (e.g. `prores_ks` 422 HQ) is an intermediate/master codec — huge
files, near-lossless, made for editing and grading, never for delivery to a viewer.

**Containers.** `.mp4` holds H.264/H.265 + AAC and is the default deliverable; `.mov` is the
usual home for ProRes; `.webm` (VP9 + Opus) is what CGI Studio's own `exportVideo()`
produces. Match container to codec — H.264 in WebM is not a thing.

**Rate control.** CRF (constant rate factor) is quality-targeted encoding: lower number =
higher quality and bigger file. CRF 18 is visually near-lossless, 23 a common web default,
and the CGI Studio cookbook uses `-crf 19` for its frame-sequence encode. Use a bitrate
target (or `-maxrate` / `-bufsize`) instead when a platform imposes a hard limit.

**Pixel format and chroma.** `-pix_fmt yuv420p` — 8-bit 4:2:0 chroma, where the two colour
difference channels are stored at half resolution in each axis and shared between 2×2 pixel
blocks. It is the compatibility baseline: players that accept H.264 accept yuv420p, and
several refuse `yuv444p` or 10-bit. 4:2:2 is for keying and grading intermediates, not for
delivery. An RGB source (a PNG sequence is) must be converted to yuv420p on the way in or
the file may play in one player and not another.

**Frame rate.** Constant, and it must match the render loop. A 24 fps render encoded at
`-framerate 24` gives `fps × duration` frames — 12 s is 288 frames. Mixing rates (a 30 fps
sequence encoded at 24) silently drops or duplicates frames.

**Faststart.** `-movflags +faststart` moves the MP4 index (`moov` atom) to the front of the
file so playback can begin before the whole file is downloaded. Without it the file works
locally and stalls in a browser.

**Muxing audio.** `-c:a aac -b:a 192k` for web stereo, `-shortest` so the audio track does
not extend the video, and the audio as a second `-i`. The reference line, from the cookbook:

```bash
ffmpeg -framerate 24 -i frames/frame_%05d.png -i audio.wav \
  -c:v libx264 -crf 19 -pix_fmt yuv420p -c:a aac -shortest out.mp4
```

The delivery-grade version of the same line adds preset, audio bitrate and faststart:

```bash
ffmpeg -framerate 24 -i frames/frame_%05d.png -i audio.wav \
  -c:v libx264 -preset slow -crf 19 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -movflags +faststart -shortest out.mp4
```

## 9. QC checks before you ship

Check numbers, not vibes. These are ffmpeg/ffprobe checks on the encoded file:

```bash
ffmpeg -i out.mp4 -vf blackdetect=d=0.1:pix_th=0.10 -an -f null -   # black runs: black_start/black_end
ffmpeg -i out.mp4 -vf freezedetect=n=0.003:d=2 -an -f null -         # any stretch with no motion
ffmpeg -i out.mp4 -af volumedetect -f null -                         # mean_volume / max_volume, dBFS
ffmpeg -i out.mp4 -af ebur128=peak=true -f null -                    # integrated LUFS + true peak
ffprobe -v error -select_streams v:0 -count_frames \
  -show_entries stream=nb_read_frames,duration,r_frame_rate,width,height,pix_fmt \
  -of default=nw=1 out.mp4                                           # frame count, fps, size, pix_fmt
ffprobe -v error -select_streams a:0 \
  -show_entries stream=codec_name,sample_rate,channels -of default=nw=1 out.mp4
```

What to assert: no unexpected black run (a black frame usually means no media was loaded, or
`renderAt` was not awaited); no freeze longer than your longest intentional hold; `max_volume`
below 0 dBFS with no clipping; integrated loudness at the target from section 4;
`nb_read_frames` equal to `fps × duration` (288 for 12 s at 24 fps); `pix_fmt` = `yuv420p`;
`r_frame_rate` = the rate you rendered at; an audio stream present with the codec and channel
count you meant.

## 10. Export in CGI Studio

Three paths, and they are not interchangeable.

**`CGI.exportVideo(opts)` — Promise → WebM Blob.** Real-time `MediaRecorder` capture of the
canvas, VP9 + Opus, SFX and clip audio muxed in. `opts = {scale}` (0.25…1) renders smaller
and faster. It also fires a browser download, so in a headless run allow downloads and
collect the file. It **rejects** with `'recorder captured no video frames …'` when the
machine was too slow to capture anything — retry with `{scale: 0.5}` or switch to the frame
path. A heavy effect stack slows the render loop and the capture frame rate drops with it.

**`CGI.exportFrames()` — Promise → `{ok, frames, bytes, audio}`.** An offline zip of
`frame_00000.jpg …` plus `audio.wav` and `cues.json` when `sfxOn` is on and cues exist
(`audio: true`). The frame format follows the `#seqFmt` select, which **defaults to JPEG** —
switch it to `png` first if you want PNGs.

**`CGI.renderAt(t)` + `CGI.snapshot()` — the frame-accurate path.** `renderAt` is **async**:
it freezes the live loop, seeks, draws, and leaves the renderer frozen. Always `await` it;
`CGI.freeze(false)` hands the loop back. Encode the sequence with ffmpeg yourself (section
8). This is the default pipeline for a finished shot — deterministic, resumable, no
MediaRecorder frame drops.

**`CGI.lastExport()`** reports the last `exportVideo` result — `{mime, bytes, audio,
clipAudio, cues}` — or `null` if nothing was exported. Gate on it: `bytes` > 0, and `cues`
equal to `CGI.sfxGet().length`.

Related controls: `CGI.setRange(on, from, to)` limits both export paths and the WAV bounce
(`CGI.getRange()` reads it back); `CGI.setOutput(w, h)` sets the output canvas (min 64 px);
`CGI.setPreviewScale(s)` 0.25…1 while iterating; `CGI.setEngine('gl' | 'cpu')`. Limits: source
video is trimmed to 30 s, 720p is the safe default, 1080p is slow with heavy stacks.
`CGI.saveProject()` round-trips the whole state — `{v:2, fx, keys, audioCues, captions,
range}` — so a shot is reproducible from one JSON string.

## 11. Teach-back: 5 things to remember

1. **Four layers, four jobs.** Ambience is the world, foley is the body, SFX is the event,
   music is the feeling. Name the layer of every cue.
2. **Layer on one event: sub, body, detail** — and across time: transient on the frame, body
   ringing, sub tail under the next shot. One thing at a time may be loud.
3. **Peak dBFS is safety, LUFS integrated is loudness.** 0 dBFS is a ceiling that clips;
   web video sits around -14 LUFS integrated with true peak ≤ -1 dBTP, and platforms
   normalise anyway.
4. **CGISfx is a cue list, not a timeline of clips.** 21 procedural generators, a cue is
   `{type, t, gain, pan, pitch, len, seed, p}`, `sfxAdd` returns a post-sort index, the
   render is deterministic, and `sfxOn` / `sfxMaster` / `sfxClip` are the whole mix.
5. **Delivery is a spec, not a hope.** H.264 in MP4, `-crf 19`, `-pix_fmt yuv420p`,
   `-c:a aac`, `-movflags +faststart`, constant frame rate, then blackdetect, freezedetect,
   volumedetect and a frame count that equals `fps × duration`.

## 12. Exercise

Score and deliver a 6 s, 24 fps (144-frame) beat, then prove it.

1. **Build the cue list** in three layers: an ambience bed (`rain` or `wind`, gain -18 to -20,
   `len` 3), one foley (`footsteps` or `heartbeat`), one layered hero event — a `swing` into
   a `metalClash` plus a `boom` sub at the same `t`. `CGI.sfxPreview(0)` and listen.
2. **Mix.** `CGI.setFx({sfxOn: 1, sfxMaster: -3, sfxClip: 0.6})`, bounce
   `await CGI.sfxRenderWav()`, save `audio.wav`, measure with
   `ffmpeg -i audio.wav -af volumedetect -f null -`. If `max_volume` is above -1 dBFS, lower
   the loudest cue's `gain` and re-bounce — do not fix it with `sfxMaster`.
3. **Sync test.** Move the `metalClash` cue 2 frames late (0.083 s at 24 fps), re-render, and
   note whether you can hear the lag; then 1 frame early. This calibrates your judgement.
4. **Render frames** on the offline path: `CGI.setRange(1, 0, 6)`, then 144 frames via
   `await CGI.renderAt(t)` + `CGI.snapshot()`, then `CGI.freeze(false)`.
5. **Encode twice** — the reference ffmpeg line, then the delivery line (`-preset slow -b:a
   192k -movflags +faststart`). Compare file sizes with `ls -l`.
6. **QC.** Run all six commands from section 9 on the delivery file and assert: 144 frames,
   `yuv420p`, 24 fps, no black run, no freeze over 2 s, `max_volume` below 0 dBFS, an AAC
   audio stream, integrated loudness within 2 LU of target. Report failures as numbers.
7. **Gate.** Call `CGI.exportVideo()` on the same shot and check `CGI.lastExport()`: `bytes`
   > 0 and `cues` equal to `CGI.sfxGet().length`. If it rejects, retry with `{scale: 0.5}`.

Deliverable: the encoded `out.mp4` plus one line per QC command with its measured value.
