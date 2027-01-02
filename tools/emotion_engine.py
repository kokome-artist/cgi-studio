#!/usr/bin/env python3
"""emotion_engine — turn a flat TTS line into a performance.

The TTS voice is neutral: it says the words, it does not act. This engine is the
acting layer. It reads a clip (mp3/wav), applies a chain of numpy DSP stages and
writes a wav — pitch contour, loudness contour, saturation, compression, breath,
whisper (noise vocoder), reverb, sobs, bursts.

    python3 tools/emotion_engine.py in.mp3 --emotion scream --out out.wav
    python3 tools/emotion_engine.py in.mp3 --emotion cry --intensity 1.3
    python3 tools/emotion_engine.py --list

Presets: scream, angry, sad, cry, sob, whisper, laugh, dramatic, scared, tired.
Needs numpy + ffmpeg only (no scipy).

The dials (see docs/EMOTION_ENGINE.md):
  pitch    semitones at the start and the end of the line (scoop, drift, bend)
  vibrato  Hz and depth in semitones (a steady voice has none; fear has a fast, wide one)
  tremolo  loudness wobble Hz/depth (a sob is 3-5 Hz, a shout is a growl)
  drive    tanh saturation 0..1 (a shout breaks up; a whisper does not)
  comp     compressor threshold/ratio (a scream is squashed flat)
  breath   filtered noise mixed under the voice 0..1
  whisper  noise-vocoder amount 0..1 (replaces the harmonics with shaped noise)
  reverb   t60 in seconds and mix (a cry in a hall, a whisper in a room)
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile

import numpy as np

SR = 48000


# ---------------------------------------------------------------- io
def load(path, sr=SR):
    """Decode anything ffmpeg reads into a mono float32 array at sr."""
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as t:
        tmp = t.name
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-ac", "1",
             "-ar", str(sr), "-f", "wav", tmp], check=True)
        import wave
        with wave.open(tmp, "rb") as w:
            n = w.getnframes()
            raw = w.readframes(n)
        x = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
        return x
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)


def save(x, path, sr=SR):
    """Write a mono 16-bit wav; peak-normalise to -1.5 dBFS."""
    x = np.asarray(x, dtype=np.float32)
    peak = float(np.max(np.abs(x))) or 1.0
    x = x / peak * 0.84
    import wave
    pcm = np.clip(x * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


# ---------------------------------------------------------------- dsp primitives
def _curve(n, f):
    """Sample a callable f(t) over n samples at SR."""
    t = np.arange(n, dtype=np.float32) / SR
    return f(t).astype(np.float32)


def warp(x, rate):
    """Variable-rate playback: rate is an array (samples of x per output sample)."""
    idx = np.cumsum(rate.astype(np.float64))
    idx = idx[idx < len(x) - 1]
    if len(idx) == 0:
        return x
    return np.interp(idx, np.arange(len(x)), x).astype(np.float32)


def pitch_curve(x, semitones_fn):
    """Play x with a time-varying pitch offset given in semitones."""
    rate = _curve(len(x), lambda t: 2.0 ** (semitones_fn(t) / 12.0))
    return warp(x, rate)


def vibrato(x, hz=5.5, depth=0.5, ramp=0.35):
    n = len(x)
    def f(t):
        r = np.clip(t / (ramp * n / SR + 1e-6), 0, 1)
        return depth * np.sin(2 * np.pi * hz * t) * r
    return pitch_curve(x, f)


def scoop(x, start_st, end_st):
    """Pitch bend across the line: start_st at t=0 -> end_st at the end."""
    n = len(x)
    def f(t):
        u = np.clip(t / (n / SR + 1e-6), 0, 1)
        return start_st + (end_st - start_st) * u
    return pitch_curve(x, f)


def tremolo(x, hz=4.5, depth=0.4, shape=1.0):
    n = len(x)
    t = np.arange(n, dtype=np.float32) / SR
    env = 1.0 - depth * 0.5 * (1.0 - np.cos(2 * np.pi * hz * t)) ** shape
    return x * env


def saturate(x, drive=0.5):
    """tanh waveshaping — the broken-up edge of a shout."""
    g = 1.0 + drive * 14.0
    y = np.tanh(x * g) / np.tanh(g)
    return (y * 0.9 + x * 0.1).astype(np.float32)


def compressor(x, thresh_db=-18.0, ratio=4.0, attack_ms=3.0, release_ms=90.0):
    """A simple feed-forward compressor on the envelope (float32, mono)."""
    env = np.abs(x)
    a = np.exp(-1.0 / (attack_ms * 0.001 * SR))
    r = np.exp(-1.0 / (release_ms * 0.001 * SR))
    # one-pole attack/release envelope, vectorised in blocks of 64
    out = np.empty_like(env)
    e = 0.0
    block = 64
    for i in range(0, len(env), block):
        seg = env[i:i + block]
        m = float(seg.max()) if len(seg) else 0.0
        c = a if m > e else r
        e = c * e + (1 - c) * m
        out[i:i + block] = e
    env = np.maximum(out, 1e-6)
    lvl_db = 20 * np.log10(env + 1e-9)
    over = np.maximum(lvl_db - thresh_db, 0.0)
    gain_db = -over * (1.0 - 1.0 / ratio)
    return (x * (10 ** (gain_db / 20.0))).astype(np.float32)


def fft_filter(x, lo=None, hi=None, soft=0.15):
    """Zero-phase band filter by shaping the spectrum."""
    n = len(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1.0 / SR)
    m = np.ones_like(f)
    if lo:
        m *= 1.0 / (1.0 + (lo / np.maximum(f, 1e-6)) ** (2.0 / soft))
    if hi:
        m *= 1.0 / (1.0 + (f / hi) ** (2.0 / soft))
    return np.fft.irfft(X * m, n).astype(np.float32)


def noise_bed(n, lo=1500, hi=7000, seed=7):
    rng = np.random.default_rng(seed)
    return fft_filter(rng.standard_normal(n).astype(np.float32), lo, hi)


def breath(x, amount=0.25, lo=900, hi=6000, seed=7):
    """Add a breath noise that follows the voice envelope."""
    n = len(x)
    env = np.abs(x)
    k = int(SR * 0.01) | 1
    env = np.convolve(env, np.ones(k) / k, mode="same")
    env = env / (env.max() + 1e-6)
    nz = noise_bed(n, lo, hi, seed) * env
    return (x + amount * nz).astype(np.float32)


def _stft(x, n=1024, hop=256):
    win = np.hanning(n).astype(np.float32)
    frames = []
    for i in range(0, max(1, len(x) - n), hop):
        frames.append(np.fft.rfft(x[i:i + n] * win))
    return np.array(frames), win


def _istft(S, n, hop, length):
    win = np.hanning(n).astype(np.float32)
    y = np.zeros(length + n, dtype=np.float32)
    wsum = np.zeros(length + n, dtype=np.float32)
    for i, s in enumerate(S):
        seg = np.fft.irfft(s, n).astype(np.float32) * win
        a = i * hop
        y[a:a + n] += seg
        wsum[a:a + n] += win * win
    y /= np.maximum(wsum, 1e-6)
    return y[:length]


def whisperize(x, amount=0.8, n=1024, hop=256, seed=11):
    """Noise vocoder: keep the spectral envelope, replace the harmonics with noise."""
    S, _ = _stft(x, n, hop)
    mag = np.abs(S)
    rng = np.random.default_rng(seed)
    noise = rng.standard_normal(len(x)).astype(np.float32)
    Sn, _ = _stft(noise, n, hop)
    m = min(len(S), len(Sn))
    out = Sn[:m] / (np.abs(Sn[:m]) + 1e-6) * mag[:m]
    y = _istft(out, n, hop, len(x))
    y = y / (np.max(np.abs(y)) + 1e-6) * (np.max(np.abs(x)) + 1e-6)
    return ((1 - amount) * x + amount * y).astype(np.float32)


def reverb(x, t60=1.2, mix=0.25, seed=3):
    """Convolution reverb with a decaying-noise impulse response (FFT convolution)."""
    n_ir = int(SR * t60)
    rng = np.random.default_rng(seed)
    ir = rng.standard_normal(n_ir).astype(np.float32)
    ir *= np.exp(-6.9 * np.arange(n_ir) / n_ir)
    ir[0] = 1.0
    n = len(x) + n_ir - 1
    nfft = 1 << (n - 1).bit_length()
    y = np.fft.irfft(np.fft.rfft(x, nfft) * np.fft.rfft(ir, nfft), nfft)[:n].astype(np.float32)
    y = y / (np.max(np.abs(y)) + 1e-6) * (np.max(np.abs(x)) + 1e-6)
    out = np.zeros(n, dtype=np.float32)
    out[:len(x)] += (1 - mix) * x
    out += mix * y
    return out


def sobs(x, hz=3.2, depth=0.55, seed=5):
    """A crying catch: the amplitude dips on a ~3 Hz cycle with a little noise puff."""
    n = len(x)
    t = np.arange(n, dtype=np.float32) / SR
    env = 1.0 - depth * 0.5 * (1.0 - np.cos(2 * np.pi * hz * t)) ** 2
    y = x * env
    return breath(y, amount=0.18, lo=500, hi=4000, seed=seed)


def bursts(x, hz=5.0, depth=0.9):
    """Chop into a laugh: a fast decaying amplitude gate."""
    n = len(x)
    t = np.arange(n, dtype=np.float32) / SR
    env = (1 - depth) + depth * np.maximum(0.0, np.sin(2 * np.pi * hz * t)) ** 0.6
    return (x * env).astype(np.float32)


def stretch(x, factor):
    """Simple resample-based time stretch (factor > 1 = longer)."""
    n = int(len(x) * factor)
    idx = np.linspace(0, len(x) - 1, n)
    return np.interp(idx, np.arange(len(x)), x).astype(np.float32)


# ---------------------------------------------------------------- the presets
def _silence_pad(x, ms=60):
    k = int(SR * ms / 1000)
    return np.concatenate([np.zeros(k, np.float32), x, np.zeros(k, np.float32)])


def preset(name, x, intensity=1.0):
    i = float(intensity)
    if name == "scream":
        y = scoop(x, 2.2 * i, 4.0 * i)               # the pitch climbs as it is pushed
        y = saturate(y, 0.75 * i)                     # the edge of the voice breaking
        y = fft_filter(y, 350, 9000)
        y = compressor(y, -22, 8.0)
        y = tremolo(y, 9.0, 0.12 * i)                 # the growl under the shout
        return reverb(y, 1.6, 0.18)
    if name == "angry":
        y = scoop(x, 1.2 * i, 0.4 * i)
        y = saturate(y, 0.42 * i)
        y = fft_filter(y, 120, 9000)
        y = compressor(y, -18, 5.0)
        y = tremolo(y, 7.0, 0.08 * i)
        return reverb(y, 0.9, 0.12)
    if name == "sad":
        y = scoop(x, 0.6, -1.6 * i)                   # the voice falls away
        y = vibrato(y, 4.2, 0.35 * i, ramp=0.5)
        y = fft_filter(y, 90, 5200)
        y = stretch(y, 1.0 + 0.10 * i)
        return reverb(y, 2.2, 0.30)
    if name == "cry":
        y = scoop(x, 2.6 * i, -2.4 * i)               # the sob: up, then collapse
        y = vibrato(y, 5.2, 0.55 * i, ramp=0.25)
        y = sobs(y, 3.1, 0.55 * i)
        y = fft_filter(y, 110, 6500)
        y = breath(y, 0.22 * i)
        return reverb(y, 1.8, 0.22)
    if name == "sob":
        y = scoop(x, 1.0 * i, -1.2 * i)
        y = sobs(y, 2.6, 0.65 * i)
        y = vibrato(y, 3.8, 0.3 * i, ramp=0.4)
        y = fft_filter(y, 100, 4800)
        y = breath(y, 0.28 * i)
        return reverb(y, 1.4, 0.2)
    if name == "whisper":
        y = whisperize(x, min(1.0, 0.85 * i))
        y = fft_filter(y, 400, 8000)
        y = breath(y, 0.12 * i)
        return reverb(y, 0.8, 0.14)
    if name == "laugh":
        y = scoop(x, 0.4 * i, -0.2)
        y = bursts(y, 5.2, 0.92 * i)
        y = fft_filter(y, 150, 8000)
        return reverb(y, 1.0, 0.16)
    if name == "scared":
        y = vibrato(x, 6.8, 0.6 * i, ramp=0.2)        # the quiver
        y = tremolo(y, 6.0, 0.3 * i)
        y = breath(y, 0.3 * i)
        y = fft_filter(y, 200, 7500)
        y = compressor(y, -20, 3.0)
        return reverb(y, 1.2, 0.2)
    if name == "dramatic":
        y = scoop(x, -1.4 * i, 0.4 * i)               # lean in, then open up
        y = compressor(y, -20, 3.5)
        y = fft_filter(y, 70, 8000)
        return reverb(y, 2.6, 0.3)
    if name == "tired":
        y = scoop(x, -0.8 * i, -2.2 * i)
        y = vibrato(y, 3.0, 0.2 * i, ramp=0.6)
        y = fft_filter(y, 80, 3800)
        y = breath(y, 0.2 * i)
        return reverb(y, 1.2, 0.18)
    raise SystemExit("unknown emotion: %s (use --list)" % name)


PRESETS = ["scream", "angry", "sad", "cry", "sob", "whisper", "laugh", "scared",
           "dramatic", "tired"]


def main(argv=None):
    ap = argparse.ArgumentParser(description="emotion engine — act a TTS line")
    ap.add_argument("input", nargs="?")
    ap.add_argument("--emotion", "-e", default="dramatic")
    ap.add_argument("--intensity", "-i", type=float, default=1.0)
    ap.add_argument("--out", "-o")
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args(argv)
    if a.list or not a.input:
        print("emotions:", ", ".join(PRESETS))
        return 0
    x = load(a.input)
    y = _silence_pad(preset(a.emotion, x, a.intensity))
    out = a.out or (os.path.splitext(a.input)[0] + "." + a.emotion + ".wav")
    save(y, out)
    print(json.dumps({"out": out, "emotion": a.emotion, "intensity": a.intensity,
                      "seconds": round(len(y) / SR, 2)}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
