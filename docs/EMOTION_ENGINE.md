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
