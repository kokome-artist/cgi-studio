# EMOTION ENGINE — acting on a TTS line

A TTS voice says the words; it does not act them. `tools/emotion_engine.py` is the acting
layer: it reads a clip (mp3/wav) and applies a chain of numpy DSP stages — pitch contour,
loudness contour, saturation, compression, breath, a noise-vocoder whisper, reverb, sobs,
bursts — and writes a wav.

```bash
python3 tools/emotion_engine.py in.wav --emotion scream --out out.wav
python3 tools/emotion_engine.py in.wav --emotion cry --intensity 1.3
python3 tools/emotion_engine.py --list
```

Needs numpy + ffmpeg only (no scipy).

## The presets

| preset | pitch | loudness | other stages | what it sounds like |
| --- | --- | --- | --- | --- |
| `scream` | +2.2 → +4.0 st, climbing | drive 0.75, comp −22 / 8:1, tremolo 9 Hz | band 350–9000, reverb 1.6 s | a shout that breaks up at the top |
| `angry` | +1.2 → +0.4 st | drive 0.42, comp −18 / 5:1, tremolo 7 Hz | band 120–9000, reverb 0.9 s | a hard, pressed voice |
| `sad` | +0.6 → −1.6 st, falling | vibrato 4.2 Hz × 0.35, stretch ×1.10 | band 90–5200, reverb 2.2 s | the voice falling away |
| `cry` | +2.6 → −2.4 st | vibrato 5.2 Hz × 0.55, sobs 3.1 Hz, breath 0.22 | band 110–6500, reverb 1.8 s | a sob — up, then collapse |
| `sob` | +1.0 → −1.2 st | sobs 2.6 Hz × 0.65, vibrato 3.8 Hz, breath 0.28 | band 100–4800, reverb 1.4 s | a quiet catching breath |
| `whisper` | — | noise-vocoder 0.85, breath 0.12 | band 400–8000, reverb 0.8 s | harmonics replaced by shaped noise |
| `laugh` | +0.4 → −0.2 st | bursts 5.2 Hz × 0.92 | band 150–8000, reverb 1.0 s | a chopped, giggling burst |
| `scared` | vibrato 6.8 Hz × 0.6 | tremolo 6 Hz × 0.3, breath 0.3, comp −20 / 3:1 | band 200–7500, reverb 1.2 s | a quiver |
| `dramatic` | −1.4 → +0.4 st | comp −20 / 3.5:1 | band 70–8000, reverb 2.6 s | lean in, then open up |
| `tired` | −0.8 → −2.2 st | vibrato 3.0 Hz × 0.2, breath 0.2 | band 80–3800, reverb 1.2 s | flat, worn out |

`--intensity` scales every dial at once (0.5 = half the effect, 1.3 = pushed).

## The stages (what each does)

- **pitch contour** — variable-rate resampling: `2^(semitones/12)` per sample. A `scoop` is a
  bend from a start pitch to an end pitch; a **vibrato** is a sine on top of it.
- **saturate** — tanh waveshaping (`1 + drive·14`): the broken-up edge of a shout. A whisper
  has none.
- **compressor** — envelope-follower gain reduction (attack 3 ms, release 90 ms): a scream is
  squashed flat, a sigh is not.
- **tremolo** — amplitude wobble (a sob is 3–5 Hz, a shout's growl 7–9 Hz).
- **sobs** — a ~3 Hz amplitude catch plus a noise puff.
- **bursts** — a fast decaying gate: the laugh chop.
- **breath** — band-limited noise (900–6000 Hz) that follows the voice envelope.
- **whisperize** — STFT noise vocoder: keep the spectral envelope, replace the harmonics with
  noise, mix by amount.
- **reverb** — FFT convolution with a decaying-noise impulse response (t60 seconds, mix).
- **stretch** — a resample-based time stretch for a slower, heavier line.

## Workflow

1. Write the line and make the flat TTS clip (`docs/EMOTION_WRITING.md` for the words).
2. Run the engine: `--emotion <preset> --intensity 1.0` → wav.
3. Listen (or check with `tools/audio_qc.sh`): the engine re-normalises the peak to −1.5 dBFS.
4. Mix with `tools/audio_lab.py` / `tools/dub_video.sh`, then loudness-normalise to −14..−16 LUFS.

## What it is and is not

It is DSP on a synthetic voice: it adds the *shape* of an emotion (a rising scream, a falling
cry, a quiver, a whisper) that the TTS lacks. It is **not** a human performance: a real scream
is a different phonation (false-fold vibration), a real sob has an irregular breath; the
engine approximates those with saturation, noise and modulation. For a genuine scream, record a
performer — the engine then still helps (reverb, breath, placement).

## Demo

`audio_lab_samples/16_emotion_engine_before_after.mp3` — five lines, each played flat then
through the engine: scream, angry, cry (from a sad line), sob, whisper. 29.8 s.

## v2 — what changed

1. **Formant-preserving pitch contours.** A resample-based pitch shift also moves the formants, so a
   +4 semitone scream turns into a chipmunk. v2 runs the contour through `rubberband
   formant=preserved` (via ffmpeg) and restores the spectral envelope with a cepstral match
   (`formant_restore`), so the pitch moves but the throat stays his.
2. **Jitter** — a smooth random wobble on the pitch contour (18–22 Hz). A human quiver is not a
   sine; `vibrato(..., jit=0.4)` and `scoop(..., jit=0.3)` now add it.
3. **Voice cracks** (`cracks(at, drop_st, ms)`) — a sudden pitch drop of 5–8 semitones for 60–90 ms
   with a level dip: the moment a shout breaks.
4. **Irregular sobs** — the ~3 Hz catch is now modulated by noise, so the spacing is uneven like
   real breathing.
5. **Aspiration** — high-frequency air (2.5–9 kHz noise following the top of the spectrum): a
   shout's rasp.
6. **Word accents** (`accent`) — gentle loudness bumps across the line.
7. **`--chain`** — compose stages: `--emotion "scream,reverb"`.

### The 18 presets

| preset | the acting |
| --- | --- |
| `scream` | +2.2 → +4.2 st climbing, crack at 62%, drive 0.78, aspiration 0.35, comp −22 / 8:1, 9 Hz growl, reverb 1.6 s |
| `roar` | a lower, bigger chest (rubberband 0.86), +1.0 → +2.0 st, drive 0.6, aspiration 0.3, reverb 2.4 s |
| `angry` | +1.2 → +0.4 st, drive 0.42, comp −18 / 5:1, 7 Hz tremolo |
| `furious` | +1.8 → +2.6 st, crack at 40%, drive 0.66, aspiration 0.4, comp −20 / 7:1 |
| `shout` | +1.6 → +1.0 st, drive 0.5, 3 word accents |
| `sad` | +0.6 → −1.6 st falling, vibrato 4.2 Hz, stretch 1.10, reverb 2.2 s |
| `cry` | +2.6 → −2.6 st, vibrato 5.2 Hz, crack at 35%, irregular sobs 3.1 Hz, breath 0.22 |
| `sob` | 2.6 Hz irregular sobs, vibrato 3.8 Hz, breath 0.28 |
| `despair` | +1.4 → −3.0 st, slow sobs 2.2 Hz, vibrato 3.0 Hz, stretch 1.18, reverb 2.6 s |
| `whisper` | noise vocoder 0.85, band 400–8k, reverb 0.8 s |
| `laugh` | 5.2 Hz burst gate |
| `manic_laugh` | 7 Hz bursts, +1.2 → +0.2 st, drive 0.35 |
| `hysterical` | +2.0 → +3.0 st, vibrato 7 Hz × 0.8, crack at 50%, 4.5 Hz sobs, breath 0.3 |
| `scared` | vibrato 6.8 Hz × 0.6, tremolo 6 Hz, breath 0.3 |
| `gasp` | breath 0.5, 0.8× stretch |
| `sigh` | pitch falls, breath 0.45, stretch 1.2 |
| `dramatic` | −1.4 → +0.4 st, comp 3.5:1, 2 accents, reverb 2.6 s |
| `tired` | −0.8 → −2.2 st, vibrato 3 Hz × 0.2, breath 0.2 |

Demo: `audio_lab_samples/17_emotion_engine_v2.mp3` (39.7 s) — flat → v2 for scream, roar, cry,
despair, hysterical, whisper.

## Taking the grit out — `--smooth`

The v2 presets were too rough by ear: drive, air and cracks all at once. `--smooth` (0..1) scales the
three rough stages down together (saturation drive, aspiration, crack depth × `1 − 0.65·smooth`) and
rolls the top off (a 9 kHz → 5.5 kHz shelf plus a −22 % dip around 3.5 kHz, where a shout's grit sits).

```bash
python3 tools/emotion_engine.py in.wav --emotion scream --smooth 0.7 --out out.wav
```

Measured (high-frequency share of the spectrum / spectral centroid):

| take | rough | `--smooth 0.7` |
| --- | --- | --- |
| scream | 37.3 % / 2930 Hz | 27.0 % / 2151 Hz |
| cry | 28.4 % / 2149 Hz | 24.5 % / 1964 Hz |
| roar | 20.0 % / 1550 Hz | 13.7 % / 1200 Hz |

Rule of thumb: `--smooth 0.5` for a shout you still want to bite, `0.7–0.8` for a natural voice, `0`
for the raw rough take. Demo: `audio_lab_samples/18_emotion_engine_smooth.mp3` (rough → smooth,
scream / cry / roar).

---

# v3 — speed, recipes, arc, batch

Same 18 code presets and the same CLI; v3 makes them fast and adds a way to add new ones
without touching the code.

## Speed

Measured on a 3.0 s 48 kHz mono clip, same machine, warm cache, seconds per line:

| preset | v2 | v3 | |
| --- | --- | --- | --- |
| `scream` | 139 ms | 32 ms | 4.3× |
| `cry` | 197 ms | 47 ms | 4.2× |
| `angry` | 77 ms | 20 ms | 3.9× |
| `laugh` | 42 ms | 14 ms | 3.0× |
| `dramatic` | 32 ms | 30 ms | 1.1× |

What changed:

- **STFT / ISTFT are vectorised.** v2 looped in Python, one rfft per frame; v3 builds the
  frame matrix once and does one rfft over it, and the overlap-add is one add per
  hop-block instead of one per frame. The ISTFT round-trip error is now 1.8e-7.
- **Edges are exact.** v2 lost the first ~20 ms to the window ramp; v3 pads one window on
  each side and slices it back.
- **FFT filters run on a 5-smooth length** (`fast_len`): a full-length FFT on an arbitrary
  clip length (197679 samples) is ~5× slower than on the next smooth length. This was the
  single biggest cost in `scream` and `cry`.
- **The reference formant envelope is cached** per clip (`ref_envelope`), so the 2nd–6th
  formant stage in a chain no longer recomputes it; the envelope path runs at hop 512.
- **A wav loads without spawning ffmpeg** (direct `wave` read); mp3/m4a still go through
  ffmpeg.

## Recipe presets — `tools/emotion_presets.json`

A preset is data now: an ordered list of stages. Add one by editing the JSON; `--list`
picks it up on the next run.

```json
"hype": [
  {"fn": "scoop",      "p": {"start": 1.4, "end": 2.6, "jit": 0.18}},
  {"fn": "formant",    "p": {"strength": 0.85}},
  {"fn": "accent",     "p": {"beats": 3, "amount": 0.28}},
  {"fn": "saturate",   "p": {"drive": 0.26}},
  {"fn": "filter",     "p": {"lo": 120, "hi": 9000}},
  {"fn": "compressor", "p": {"thresh": -18, "ratio": 5}},
  {"fn": "reverb",     "p": {"t60": 0.8, "mix": 0.10}}
]
```

Stages: `scoop` (pitch contour, semitones start→end), `vibrato`, `tremolo`, `saturate`,
`compressor`, `filter` (lo/hi band, `soft` slope), `formant` (restore the speaker's
envelope), `breath`, `aspiration`, `whisper`, `reverb`, `sobs`, `bursts`, `cracks`,
`accent` (word accents), `stretch`, `pitch` (rubberband factor), `soften`.

Keys in `I_KEYS` (`start, end, jit, depth, drive, amount, drop, factor, mix, strength`)
scale with `--intensity`; keys in `ROUGH` (`drive, amount, drop, depth`) also scale down
with `--smooth`; `factor` scales as `1 + (f-1)·i`. Everything else is a fixed setting.

Shipped delivery presets for the news-Shorts voice (17 recipes + 18 code presets = 35
in `--list`):

| preset | what it is for |
| --- | --- |
| `hype` | the hook line — excited, lifted, a bit of drive |
| `newsread` | the clean broadcast read — almost no colour |
| `deadpan` | the punch line — flat, dry, no pitch movement |
| `mock` | sarcasm — rises, then falls away |
| `panic` | fast and rattled — vibrato, breath |
| `bhai` | street Hinglish swagger — accent beats, light drive |
| `conspiracy` | whispered, slowed, low |
| `meme` | the cutaway voice — pitched up 3.5→5 st |
| `hype_peak` | a hook that starts normal and ends shouting |
| `newsread_fast` | crisp, tight, 5% faster read for the context beats |
| `deadpan_sarcasm` | the flat shrug for the punch line (centroid −8%) |
| `mock_question` | the sarcastic closing question — rising contour |
| `shock_gasp` | the short "kya?!" reaction — breath, upward scoop, hard transient |
| `conspiracy_low` | the low, dark "sach kya hai" reveal (centroid −18%) |
| `bhai_swagger` | the street-Hinglish anchor, 4 accent beats, tight room |
| `meme_chipmunk` | the squeaky meme cutaway voice (+5 st, formant kept, 5% faster) |
| `crowd_hype` | the wide echoing "breaking" announcement |
| `whisper_reveal` | the quiet close beat before a punchline, small rise at the end |

Each recipe was measured on a 3.0 s test line: duration ratio, peak, RMS and spectral
centroid before/after, recorded in the preset's own `note` in the JSON. Measured examples
at intensity 1.0: `deadpan_sarcasm` centroid 979→856 Hz, `conspiracy_low` →819 Hz,
`shock_gasp` →3995 Hz, `meme_chipmunk` duration ×0.95 and +5.6 semitones.

## `--arc`, `--batch`, `--profile`

```bash
# a line that starts calm and ends shouting
python3 tools/emotion_engine.py line.wav -e hype --arc 0.5:1.6 -o line.hype.wav

# a whole folder of lines, 8 at a time
python3 tools/emotion_engine.py --batch lines/ -e newsread --out acted/ --jobs 8

# where the time went
python3 tools/emotion_engine.py line.wav -e scream --profile
```

`--arc A:B` cuts the line into 6 overlapping segments, acts each at its own intensity and
cross-fades — 30 ms overlaps, so a ramp is smooth, not stepped. `--batch` uses
`multiprocessing.Pool`; `--profile` prints per-stage milliseconds.

## With the editing lab

`tools/editing_lab.py voice plan.json --voices lines/ --out acted/` calls the engine once
per beat with the beat's `emotion`, `intensity` and `arc` — see `docs/EDITING_LAB.md`.
