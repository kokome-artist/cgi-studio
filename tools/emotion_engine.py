#!/usr/bin/env python3
"""emotion_engine v3 — act a flat TTS line, fast.

The TTS voice says the words; it does not act them. This is the acting layer: a chain of
numpy DSP stages plus ffmpeg's rubberband for formant-safe pitch work. It reads a clip
(mp3/wav) and writes a wav.

    python3 tools/emotion_engine.py in.wav --emotion scream --out out.wav
    python3 tools/emotion_engine.py in.wav --emotion hype --intensity 1.2 --arc 0.5:1.6
    python3 tools/emotion_engine.py in.wav --emotion "scream,reverb" --out out.wav
    python3 tools/emotion_engine.py --batch lines/ --emotion newsread --out acted/ --jobs 8
    python3 tools/emotion_engine.py --list

v3 is the speed + range release:
  * STFT / ISTFT are vectorised (one rfft over the frame matrix instead of a Python loop)
    and the reference formant envelope is cached per clip — a preset is ~4x faster.
  * Presets are data. `tools/emotion_presets.json` holds recipes — an ordered list of
    stages with parameters — so a new emotion is a JSON entry, not a code branch. The 18
    code presets of v2 are kept and still work.
  * `--arc A:B` ramps the intensity across the line (a line that starts calm and ends
    shouting), `--batch/--jobs` acts a whole folder in parallel, `--profile` times stages.
  * New delivery presets for talking-head news/commentary: hype, newsread, deadpan, mock,
    panic, bhai, conspiracy, meme.
Needs numpy + ffmpeg only (no scipy).
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
import time

import numpy as np

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
PRESET_FILE = os.path.join(HERE, "emotion_presets.json")

_PROFILE = os.environ.get("EMOTION_PROFILE") == "1"
_TIMES = {}


def _tick(name, t0):
    if _PROFILE:
        _TIMES[name] = round(_TIMES.get(name, 0.0) + (time.perf_counter() - t0), 4)


# ---------------------------------------------------------------- io
def load(path, sr=SR):
    """Read a clip as mono float32 at SR. A plain wav is read directly (no ffmpeg spawn)."""
    if str(path).lower().endswith(".wav"):
        try:
            import wave
            with wave.open(path, "rb") as w:
                if w.getframerate() == sr and w.getsampwidth() == 2 and w.getnchannels() == 1:
                    raw = w.readframes(w.getnframes())
                    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
        except Exception:
            pass
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as t:
        tmp = t.name
    try:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-ac", "1",
                        "-ar", str(sr), "-f", "wav", tmp], check=True)
        import wave
        with wave.open(tmp, "rb") as w:
            raw = w.readframes(w.getnframes())
        return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)


def save(x, path, sr=SR):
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


def _rb(x, pitch=1.0, tempo=1.0, formant="preserved", sr=SR):
    """ffmpeg rubberband: a formant-safe pitch scale / time stretch."""
    if abs(pitch - 1.0) < 1e-4 and abs(tempo - 1.0) < 1e-4:
        return x
    a = tempfile.NamedTemporaryFile(suffix=".wav", delete=False).name
    b = tempfile.NamedTemporaryFile(suffix=".wav", delete=False).name
    try:
        save(x, a)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", a, "-af",
                        "rubberband=pitch=%.6f:tempo=%.6f:formant=%s" % (pitch, tempo, formant),
                        "-ar", str(sr), "-ac", "1", b], check=True)
        import wave
        with wave.open(b, "rb") as w:
            raw = w.readframes(w.getnframes())
        y = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
        return y if len(y) else x
    finally:
        for p in (a, b):
            if os.path.exists(p):
                os.remove(p)


# ---------------------------------------------------------------- speed-ups (v3)
_HANN = {}


def _win(n):
    if n not in _HANN:
        _HANN[n] = np.hanning(n).astype(np.float32)
    return _HANN[n]


def _curve(n, f):
    t = np.arange(n, dtype=np.float32) / SR
    return f(t).astype(np.float32)


def warp(x, rate):
    idx = np.cumsum(rate.astype(np.float64))
    idx = idx[idx < len(x) - 1]
    if len(idx) == 0:
        return x
    return np.interp(idx, np.arange(len(x)), x).astype(np.float32)


def pitch_curve(x, semitones_fn):
    rate = _curve(len(x), lambda t: 2.0 ** (semitones_fn(t) / 12.0))
    return warp(x, rate)


def _stft(x, n=1024, hop=256):
    """Vectorised STFT: one rfft over the frame matrix (v2 looped in Python)."""
    t0 = time.perf_counter()
    x = np.asarray(x, dtype=np.float32)
    # one window of zeros on each side, so the first and last frame are fully covered
    # (v2 lost the first 20 ms to the window ramp; the edge is now exact)
    xp = np.concatenate([np.zeros(n, np.float32), x, np.zeros(n, np.float32)])
    nf = 1 + (len(xp) - n) // hop
    idx = np.arange(n, dtype=np.int64)[None, :] + hop * np.arange(nf, dtype=np.int64)[:, None]
    win = _win(n)
    S = np.fft.rfft(xp[idx] * win[None, :], axis=1)
    _tick("stft", t0)
    return S, win


def _istft(S, n=1024, hop=256, length=None):
    """Vectorised ISTFT (overlap-add as one shift per hop-block, not one per frame)."""
    t0 = time.perf_counter()
    win = _win(n)
    frames = np.fft.irfft(S, n, axis=1).astype(np.float32) * win[None, :]
    F = frames.shape[0]
    if length is None:
        length = (F - 1) * hop + n - 2 * n
    pre = n                      # _stft starts one window early
    total = length + pre
    if n % hop != 0:
        y = np.zeros(total + n, dtype=np.float32)
        wsum = np.zeros(total + n, dtype=np.float32)
        for i in range(F):
            a = i * hop
            y[a:a + n] += frames[i]
            wsum[a:a + n] += win * win
        out = y[:total] / np.maximum(wsum[:total], 1e-6)
        _tick("istft", t0)
        return out[pre:total].astype(np.float32)
    K = n // hop
    nb = (total + n) // hop + 2
    O = np.zeros((nb, hop), dtype=np.float32)
    W = np.zeros((nb, hop), dtype=np.float32)
    w2 = (win * win).reshape(K, hop)
    fr = frames.reshape(F, K, hop)
    for m in range(K):
        O[m:m + F] += fr[:, m, :]
        W[m:m + F] += w2[m][None, :]
    out = O.reshape(-1)[:total] / np.maximum(W.reshape(-1)[:total], 1e-6)
    _tick("istft", t0)
    return out[pre:total].astype(np.float32)


def _envelope(S, n=1024, lifter=36):
    """Cepstral spectral envelope per frame (a smooth formant curve)."""
    logmag = np.log(np.abs(S) + 1e-6)
    cep = np.fft.irfft(logmag, n=n, axis=1)
    cep[:, lifter:-lifter] = 0.0
    return np.exp(np.fft.rfft(cep, axis=1).real)


_ENV_CACHE = {}


def _fingerprint(x):
    x = np.asarray(x, dtype=np.float32)
    n = len(x)
    if n == 0:
        return (0,)
    pick = [0.0, float(x[0]), float(x[n // 3]), float(x[n // 2]), float(x[2 * n // 3]),
            float(x[-1]), float(np.sum(x[: min(n, 4096)])), float(np.sum(x[-min(n, 4096):]))]
    return (n,) + tuple(round(p, 4) for p in pick)


def ref_envelope(x, n=1024, hop=256, lifter=36):
    """The clip's own formant envelope, computed once and cached across presets."""
    key = (_fingerprint(x), n, hop, lifter)
    hit = _ENV_CACHE.get(key)
    if hit is not None:
        return hit
    S, _ = _stft(x, n, hop)
    E = _envelope(S, n, lifter)
    if len(_ENV_CACHE) > 32:
        _ENV_CACHE.clear()
    _ENV_CACHE[key] = E
    return E


def formant_restore(y, ref, strength=1.0):
    """Put the formant envelope of ref back onto y (after a resample-based pitch shift)."""
    t0 = time.perf_counter()
    n, hop = 1024, 512          # the envelope is smooth: half the frames, same shape
    Sy, _ = _stft(y, n, hop)
    Er = ref_envelope(ref, n, hop)
    m = min(len(Sy), len(Er))
    if m < 2:
        return y
    Ey = _envelope(Sy[:m], n)
    gain = np.clip((Er[:m] / (Ey + 1e-6)) ** strength, 0.05, 20.0)
    out = _istft(Sy[:m] * gain, n, hop, len(y))
    _tick("formant", t0)
    return out.astype(np.float32)


def _jitter(t, seed=1, hz=22.0, depth=0.25):
    """A smooth random pitch wobble (a human quiver is not a sine)."""
    rng = np.random.default_rng(seed)
    n = int(t[-1] * hz) + 3 if len(t) else 3
    pts = rng.standard_normal(n).astype(np.float32)
    k = np.arange(n) / hz
    return depth * np.interp(t, k, pts).astype(np.float32)


def vibrato(x, hz=5.5, depth=0.5, ramp=0.35, jit=0.0, seed=1):
    n = len(x)

    def f(t):
        r = np.clip(t / (ramp * n / SR + 1e-6), 0, 1)
        v = depth * np.sin(2 * np.pi * hz * t) * r
        if jit:
            v = v + _jitter(t, seed, 22.0, jit * depth) * r
        return v

    return pitch_curve(x, f)


def scoop(x, start_st, end_st, jit=0.0, seed=1):
    n = len(x)

    def f(t):
        u = np.clip(t / (n / SR + 1e-6), 0, 1)
        v = start_st + (end_st - start_st) * u
        if jit:
            v = v + _jitter(t, seed, 18.0, jit)
        return v

    return pitch_curve(x, f)


def tremolo(x, hz=4.5, depth=0.4, shape=1.0):
    t = np.arange(len(x), dtype=np.float32) / SR
    env = 1.0 - depth * 0.5 * (1.0 - np.cos(2 * np.pi * hz * t)) ** shape
    return (x * env).astype(np.float32)


def saturate(x, drive=0.5):
    g = 1.0 + drive * 14.0
    y = np.tanh(x * g) / np.tanh(g)
    return (y * 0.9 + x * 0.1).astype(np.float32)


def compressor(x, thresh_db=-18.0, ratio=4.0, attack_ms=3.0, release_ms=90.0):
    """Block envelope follower + gain curve (vectorised; one small loop over blocks)."""
    t0 = time.perf_counter()
    B = 64
    env = np.abs(x)
    pad = (-len(env)) % B
    if pad:
        env = np.concatenate([env, np.zeros(pad, np.float32)])
    blk = env.reshape(-1, B).max(axis=1)
    a = float(np.exp(-1.0 / (attack_ms * 0.001 * SR)))
    r = float(np.exp(-1.0 / (release_ms * 0.001 * SR)))
    out = np.empty_like(blk)
    e = 0.0
    for i in range(len(blk)):
        m = blk[i]
        c = a if m > e else r
        e = c * e + (1 - c) * m
        out[i] = e
    lvl = 20 * np.log10(np.maximum(out, 1e-6) + 1e-9)
    over = np.maximum(lvl - thresh_db, 0.0)
    gain = 10 ** (-over * (1.0 - 1.0 / ratio) / 20.0)
    g = np.repeat(gain, B)[:len(x)]
    _tick("compressor", t0)
    return (x * g).astype(np.float32)


_FASTLEN = {}


def fast_len(n):
    """Smallest 5-smooth length >= n — a full-length FFT on an arbitrary clip length
    (197679 samples) is ~5x slower than one on a smooth length."""
    hit = _FASTLEN.get(n)
    if hit:
        return hit
    m = max(1, int(n))
    while True:
        k = m
        for p in (2, 3, 5):
            while k % p == 0:
                k //= p
        if k == 1:
            _FASTLEN[n] = m
            return m
        m += 1


def fft_filter(x, lo=None, hi=None, soft=0.15):
    n = len(x)
    nf = fast_len(n)
    X = np.fft.rfft(x, nf)
    f = np.fft.rfftfreq(nf, 1.0 / SR)
    m = np.ones_like(f)
    if lo:
        m *= 1.0 / (1.0 + (lo / np.maximum(f, 1e-6)) ** (2.0 / soft))
    if hi:
        m *= 1.0 / (1.0 + (f / hi) ** (2.0 / soft))
    return np.fft.irfft(X * m, nf)[:n].astype(np.float32)


def noise_bed(n, lo=1500, hi=7000, seed=7):
    rng = np.random.default_rng(seed)
    return fft_filter(rng.standard_normal(n).astype(np.float32), lo, hi)


def breath(x, amount=0.25, lo=900, hi=6000, seed=7):
    n = len(x)
    env = np.abs(x)
    k = int(SR * 0.01) | 1
    env = np.convolve(env, np.ones(k) / k, mode="same")
    env = env / (env.max() + 1e-6)
    return (x + amount * noise_bed(n, lo, hi, seed) * env).astype(np.float32)


def aspiration(x, amount=0.3, seed=9):
    """High-frequency air that follows the top of the spectrum (a shout's rasp)."""
    n = len(x)
    hi = fft_filter(x, 3500, None)
    env = np.abs(hi)
    k = int(SR * 0.004) | 1
    env = np.convolve(env, np.ones(k) / k, mode="same")
    env = env / (env.max() + 1e-6)
    return (x + amount * noise_bed(n, 2500, 9000, seed) * env).astype(np.float32)


def whisperize(x, amount=0.8, n=1024, hop=256, seed=11):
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


def sobs(x, hz=3.2, depth=0.55, irregular=0.35, seed=5):
    """A crying catch: an amplitude dip on a ~3 Hz cycle, made irregular like real breathing."""
    n = len(x)
    t = np.arange(n, dtype=np.float32) / SR
    wob = _jitter(t, seed, 4.0, 0.55 * irregular) if irregular else 0.0
    ph = 2 * np.pi * hz * t + wob
    env = 1.0 - depth * 0.5 * (1.0 - np.cos(ph)) ** 2
    return breath((x * env).astype(np.float32), amount=0.18, lo=500, hi=4000, seed=seed)


def bursts(x, hz=5.0, depth=0.9):
    t = np.arange(len(x), dtype=np.float32) / SR
    env = (1 - depth) + depth * np.maximum(0.0, np.sin(2 * np.pi * hz * t)) ** 0.6
    return (x * env).astype(np.float32)


def cracks(x, at=0.55, drop_st=7.0, ms=90.0, seed=4):
    """A voice crack: the pitch drops sharply for a moment and the level dips."""
    n = len(x)
    i0 = int(n * at)
    k = int(SR * ms / 1000.0)
    if i0 + k >= n:
        return x
    seg = x[i0:i0 + k]
    rate = np.full(k, 2.0 ** (-drop_st / 12.0), dtype=np.float32)
    seg2 = warp(seg, rate)
    seg2 = np.resize(seg2, k)
    ramp = np.linspace(0, 1, k, dtype=np.float32)
    seg2 *= (1 - 0.35 * np.sin(np.pi * ramp))
    y = x.copy()
    y[i0:i0 + k] = seg2
    return y.astype(np.float32)


def accent(x, beats=3, amount=0.25, seed=6):
    """Word accents: a few gentle loudness bumps across the line."""
    n = len(x)
    env = np.ones(n, dtype=np.float32)
    for b in range(beats):
        c = n * (0.15 + 0.7 * (b + 0.5) / beats)
        w = n * 0.06
        env *= 1.0 + amount * np.exp(-((np.arange(n) - c) / w) ** 2)
    return (x * env).astype(np.float32)


def stretch(x, factor):
    n = int(len(x) * factor)
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.float32)


def soften(x, amount=0.0):
    """Take the grit out: roll the top off and ease the 2-6 kHz band that reads as roughness."""
    a = float(amount)
    if a <= 0:
        return x
    hi = 9000.0 - 3500.0 * a
    y = fft_filter(x, None, hi, soft=0.25)
    n = len(y)
    nf = fast_len(n)
    X = np.fft.rfft(y, nf)
    f = np.fft.rfftfreq(nf, 1.0 / SR)
    band = np.exp(-((f - 3500.0) / 1400.0) ** 2)
    X *= (1.0 - 0.22 * a * band)
    return np.fft.irfft(X, nf)[:n].astype(np.float32)


def _pad(x, ms=60):
    k = int(SR * ms / 1000)
    return np.concatenate([np.zeros(k, np.float32), x, np.zeros(k, np.float32)])


# ---------------------------------------------------------------- presets (code)
def preset(name, x, intensity=1.0, smooth=0.0):
    """Built-in code presets (v2) + the recipe presets from emotion_presets.json."""
    if name in RECIPES:
        return run_recipe(RECIPES[name], x, intensity, smooth)
    i = float(intensity)
    k = 1.0 - 0.65 * float(smooth)      # the rough stages (drive, air, cracks) scale with --smooth
    if name == "scream":
        y = scoop(x, 2.2 * i, 4.2 * i, jit=0.25 * i)
        y = formant_restore(y, x, 0.9)                 # keep his throat, not a chipmunk
        y = cracks(y, 0.62, 6.0 * i * k, 80)               # the shout breaks
        y = saturate(y, 0.78 * i * k)
        y = aspiration(y, 0.35 * i * k)
        y = fft_filter(y, 350, 9000)
        y = compressor(y, -22, 8.0)
        y = tremolo(y, 9.0, 0.12 * i)
        return reverb(y, 1.6, 0.18)
    if name == "roar":
        y = scoop(x, 1.0 * i, 2.0 * i, jit=0.3 * i)
        y = formant_restore(y, x, 0.9)
        y = _rb(y, 0.86, 1.0)                          # a lower, bigger chest
        y = saturate(y, 0.6 * i * k)
        y = aspiration(y, 0.3 * i * k)
        y = fft_filter(y, 70, 7000)
        y = compressor(y, -20, 7.0)
        y = tremolo(y, 6.0, 0.1 * i)
        return reverb(y, 2.4, 0.26)
    if name == "angry":
        y = scoop(x, 1.2 * i, 0.4 * i, jit=0.2 * i)
        y = formant_restore(y, x, 0.8)
        y = saturate(y, 0.42 * i * k)
        y = fft_filter(y, 120, 9000)
        y = compressor(y, -18, 5.0)
        y = tremolo(y, 7.0, 0.08 * i)
        return reverb(y, 0.9, 0.12)
    if name == "furious":
        y = scoop(x, 1.8 * i, 2.6 * i, jit=0.35 * i)
        y = formant_restore(y, x, 0.9)
        y = cracks(y, 0.4, 5.0 * i * k, 60)
        y = saturate(y, 0.66 * i * k)
        y = aspiration(y, 0.4 * i * k)
        y = fft_filter(y, 200, 9500)
        y = compressor(y, -20, 7.0)
        return reverb(y, 1.2, 0.15)
    if name == "shout":
        y = scoop(x, 1.6 * i, 1.0 * i)
        y = formant_restore(y, x, 0.8)
        y = saturate(y, 0.5 * i * k)
        y = accent(y, 3, 0.2 * i)
        y = fft_filter(y, 150, 9000)
        y = compressor(y, -18, 5.0)
        return reverb(y, 1.0, 0.14)
    if name == "sad":
        y = scoop(x, 0.6, -1.6 * i, jit=0.15)
        y = vibrato(y, 4.2, 0.35 * i, ramp=0.5, jit=0.3)
        y = formant_restore(y, x, 0.8)
        y = fft_filter(y, 90, 5200)
        y = breath(y, 0.12 * i)
        y = stretch(y, 1.0 + 0.10 * i)
        return reverb(y, 2.2, 0.30)
    if name == "cry":
        y = scoop(x, 2.6 * i, -2.6 * i, jit=0.35 * i)
        y = vibrato(y, 5.2, 0.55 * i, ramp=0.25, jit=0.4)
        y = formant_restore(y, x, 0.85)
        y = cracks(y, 0.35, 5.0 * i * k, 70)
        y = sobs(y, 3.1, 0.55 * i, irregular=0.4)
        y = fft_filter(y, 110, 6500)
        y = breath(y, 0.22 * i)
        return reverb(y, 1.8, 0.22)
    if name == "sob":
        y = scoop(x, 1.0 * i, -1.2 * i, jit=0.2)
        y = sobs(y, 2.6, 0.65 * i, irregular=0.45)
        y = vibrato(y, 3.8, 0.3 * i, ramp=0.4, jit=0.3)
        y = formant_restore(y, x, 0.8)
        y = fft_filter(y, 100, 4800)
        y = breath(y, 0.28 * i)
        return reverb(y, 1.4, 0.2)
    if name == "despair":
        y = scoop(x, 1.4 * i, -3.0 * i, jit=0.3)
        y = sobs(y, 2.2, 0.6 * i, irregular=0.5)
        y = vibrato(y, 3.0, 0.5 * i, ramp=0.2, jit=0.4)
        y = formant_restore(y, x, 0.85)
        y = fft_filter(y, 90, 4200)
        y = breath(y, 0.3 * i)
        y = stretch(y, 1.0 + 0.18 * i)
        return reverb(y, 2.6, 0.34)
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
    if name == "manic_laugh":
        y = scoop(x, 1.2 * i, 0.2 * i, jit=0.3)
        y = formant_restore(y, x, 0.8)
        y = bursts(y, 7.0, 0.95 * i)
        y = saturate(y, 0.35 * i * k)
        y = fft_filter(y, 200, 9000)
        return reverb(y, 1.4, 0.2)
    if name == "hysterical":
        y = scoop(x, 2.0 * i, 3.0 * i, jit=0.5 * i)
        y = vibrato(y, 7.0, 0.8 * i, ramp=0.1, jit=0.5)
        y = cracks(y, 0.5, 8.0 * i * k, 70)
        y = sobs(y, 4.5, 0.5 * i, irregular=0.5)
        y = saturate(y, 0.3 * i * k)
        y = breath(y, 0.3 * i)
        return reverb(y, 1.2, 0.16)
    if name == "scared":
        y = vibrato(x, 6.8, 0.6 * i, ramp=0.2, jit=0.5)
        y = tremolo(y, 6.0, 0.3 * i)
        y = breath(y, 0.3 * i)
        y = fft_filter(y, 200, 7500)
        y = compressor(y, -20, 3.0)
        return reverb(y, 1.2, 0.2)
    if name == "gasp":
        y = breath(x, 0.5 * i, 500, 7000)
        y = fft_filter(y, 300, 9000)
        y = stretch(y, 0.8)
        return reverb(y, 0.9, 0.12)
    if name == "sigh":
        y = scoop(x, 0.2, -1.8 * i)
        y = breath(y, 0.45 * i, 400, 5000)
        y = fft_filter(y, 90, 4000)
        y = stretch(y, 1.2)
        return reverb(y, 1.8, 0.2)
    if name == "dramatic":
        y = scoop(x, -1.4 * i, 0.4 * i)
        y = compressor(y, -20, 3.5)
        y = accent(y, 2, 0.15 * i)
        y = fft_filter(y, 70, 8000)
        return reverb(y, 2.6, 0.3)
    if name == "tired":
        y = scoop(x, -0.8 * i, -2.2 * i)
        y = vibrato(y, 3.0, 0.2 * i, ramp=0.6, jit=0.3)
        y = fft_filter(y, 80, 3800)
        y = breath(y, 0.2 * i)
        return reverb(y, 1.2, 0.18)
    raise SystemExit("unknown emotion: %s (use --list)" % name)


PRESETS = ["scream", "roar", "angry", "furious", "shout", "sad", "cry", "sob",
           "despair", "whisper", "laugh", "manic_laugh", "hysterical", "scared",
           "gasp", "sigh", "dramatic", "tired"]


# ---------------------------------------------------------------- recipe presets (v3)
# A recipe is an ordered list of stages, each {"fn": name, "p": {...}}. The keys listed in
# I_KEYS scale with --intensity (stretch scales as 1 + (f-1)*i); keys in ROUGH scale down
# with --smooth. Everything else is a fixed setting. Add a preset by editing
# tools/emotion_presets.json — no code change needed.
I_KEYS = {"start", "end", "jit", "depth", "drive", "amount", "drop", "factor", "mix", "strength"}
ROUGH = {"drive", "amount", "drop", "depth"}
_RECIPE_FNS = {}


def _register(name, fn):
    _RECIPE_FNS[name] = fn
    return fn


_register("scoop", lambda x, p, ref: scoop(x, p.get("start", 0.0), p.get("end", 0.0), p.get("jit", 0.0)))
_register("vibrato", lambda x, p, ref: vibrato(x, p.get("hz", 5.5), p.get("depth", 0.4),
                                              p.get("ramp", 0.35), p.get("jit", 0.0)))
_register("tremolo", lambda x, p, ref: tremolo(x, p.get("hz", 5.0), p.get("depth", 0.3),
                                               p.get("shape", 1.0)))
_register("saturate", lambda x, p, ref: saturate(x, p.get("drive", 0.4)))
_register("compressor", lambda x, p, ref: compressor(x, p.get("thresh", -18.0), p.get("ratio", 5.0),
                                                     p.get("attack", 3.0), p.get("release", 90.0)))
_register("filter", lambda x, p, ref: fft_filter(x, p.get("lo"), p.get("hi"), p.get("soft", 0.15)))
_register("formant", lambda x, p, ref: formant_restore(x, ref, p.get("strength", 0.85)))
_register("breath", lambda x, p, ref: breath(x, p.get("amount", 0.2), p.get("lo", 900), p.get("hi", 6000)))
_register("aspiration", lambda x, p, ref: aspiration(x, p.get("amount", 0.3)))
_register("whisper", lambda x, p, ref: whisperize(x, min(1.0, p.get("amount", 0.85))))
_register("reverb", lambda x, p, ref: reverb(x, p.get("t60", 1.2), p.get("mix", 0.2)))
_register("sobs", lambda x, p, ref: sobs(x, p.get("hz", 3.2), p.get("depth", 0.55),
                                         p.get("irregular", 0.35)))
_register("bursts", lambda x, p, ref: bursts(x, p.get("hz", 5.0), p.get("depth", 0.9)))
_register("cracks", lambda x, p, ref: cracks(x, p.get("at", 0.55), p.get("drop", 6.0), p.get("ms", 80.0)))
_register("accent", lambda x, p, ref: accent(x, p.get("beats", 3), p.get("amount", 0.25)))
_register("stretch", lambda x, p, ref: stretch(x, p.get("factor", 1.0)))
_register("pitch", lambda x, p, ref: _rb(x, p.get("semitones_factor", 1.0), 1.0))
_register("soften", lambda x, p, ref: soften(x, p.get("amount", 0.3)))


def run_recipe(recipe, x, intensity=1.0, smooth=0.0):
    """Run a JSON recipe: a list of {"fn", "p"} stages over the clip."""
    i = float(intensity)
    k = 1.0 - 0.65 * float(smooth)
    y = x
    for stage in recipe:
        fn_name = stage.get("fn")
        fn = _RECIPE_FNS.get(fn_name)
        if fn is None:
            raise SystemExit("unknown recipe stage: %s" % fn_name)
        p = {}
        for key, val in (stage.get("p") or {}).items():
            if isinstance(val, (int, float)) and not isinstance(val, bool):
                if key in I_KEYS:
                    val = 1.0 + (val - 1.0) * i if key == "factor" else val * i
                if key in ROUGH:
                    val = val * k
            p[key] = val
        y = fn(y, p, x)
    return y.astype(np.float32)


def load_recipes(path=PRESET_FILE):
    try:
        with open(path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
    except (OSError, ValueError):
        return {}
    out = {}
    for name, rec in data.items():
        if isinstance(rec, dict):
            rec = rec.get("stages", [])
        if isinstance(rec, list) and rec:
            out[name] = rec
    return out


RECIPES = load_recipes()


def all_presets():
    return PRESETS + [n for n in RECIPES if n not in PRESETS]


# ---------------------------------------------------------------- arc + batch (v3)
def preset_arc(name, x, i0, i1, smooth=0.0, segments=6):
    """Apply a preset with the intensity ramping i0 -> i1 across the line.

    The line is cut into overlapping segments, each acted at its own intensity and
    cross-faded, so a sentence can start calm and end shouting.
    """
    n = len(x)
    if n < SR // 8 or segments < 2:
        return preset(name, x, 0.5 * (i0 + i1), smooth)
    ov = int(SR * 0.03)
    bounds = np.linspace(0, n, segments + 1).astype(int)
    out = np.zeros(n + 2 * ov, dtype=np.float32)
    wsum = np.zeros(n + 2 * ov, dtype=np.float32)
    for s in range(segments):
        a, b = int(bounds[s]), int(bounds[s + 1])
        a2, b2 = max(0, a - ov), min(n, b + ov)
        seg = x[a2:b2]
        inten = i0 + (i1 - i0) * ((s + 0.5) / segments)
        y = preset(name, seg, inten, smooth)
        y = np.resize(y, len(seg))
        w = np.ones(len(seg), dtype=np.float32)
        fade = np.linspace(0, 1, min(ov, len(seg) // 2), dtype=np.float32)
        w[:len(fade)] = fade
        w[-len(fade):] = fade[::-1]
        out[a2:a2 + len(y)] += y * w
        wsum[a2:a2 + len(y)] += w
    y = out[:n] / np.maximum(wsum[:n], 1e-6)
    return y.astype(np.float32)


def _act_one(args):
    src, dst, emotion, intensity, smooth, arc = args
    x = load(src)
    y = x
    if arc:
        y = preset_arc(emotion, y, arc[0], arc[1], smooth)
    else:
        for name in [s.strip() for s in emotion.split(",") if s.strip()]:
            y = preset(name, y, intensity, smooth)
    y = soften(y, smooth)
    y = _pad(y)
    save(y, dst)
    return {"in": src, "out": dst, "seconds": round(len(y) / SR, 2)}


def batch(src_dir, out_dir, emotion, intensity, smooth, jobs, arc=None):
    """Act every wav/mp3 in a folder, in parallel."""
    os.makedirs(out_dir, exist_ok=True)
    files = sorted(f for f in os.listdir(src_dir) if f.lower().endswith((".wav", ".mp3", ".m4a", ".ogg")))
    tasks = [(os.path.join(src_dir, f),
              os.path.join(out_dir, os.path.splitext(f)[0] + ".wav"),
              emotion, intensity, smooth, arc) for f in files]
    if jobs > 1 and len(tasks) > 1:
        from multiprocessing import Pool
        with Pool(jobs) as pool:
            res = pool.map(_act_one, tasks)
    else:
        res = [_act_one(t) for t in tasks]
    return res


def main(argv=None):
    ap = argparse.ArgumentParser(description="emotion engine v3 — act a TTS line, fast")
    ap.add_argument("input", nargs="?")
    ap.add_argument("--emotion", "-e", default="dramatic",
                    help="a preset, or a comma list: scream,reverb")
    ap.add_argument("--intensity", "-i", type=float, default=1.0)
    ap.add_argument("--smooth", "-s", type=float, default=0.0,
                    help="0..1: take the grit out (less drive, less air, softer top)")
    ap.add_argument("--arc", default="", help="A:B — ramp intensity across the line, e.g. 0.5:1.6")
    ap.add_argument("--out", "-o")
    ap.add_argument("--batch", help="act every audio file in this folder")
    ap.add_argument("--jobs", type=int, default=1, help="parallel workers for --batch")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--json", action="store_true", help="list presets as JSON")
    ap.add_argument("--profile", action="store_true", help="print per-stage timings")
    a = ap.parse_args(argv)
    if a.list or a.json:
        names = all_presets()
        print(json.dumps({"presets": names, "recipes": sorted(RECIPES)}) if a.json
              else "emotions: " + ", ".join(names))
        return 0
    arc = None
    if a.arc:
        lo, hi = (float(v) for v in a.arc.split(":"))
        arc = (lo, hi)
    if a.profile:
        os.environ["EMOTION_PROFILE"] = "1"
        globals()["_PROFILE"] = True
    if a.batch:
        res = batch(a.batch, a.out or os.path.join(a.batch, "acted"), a.emotion,
                    a.intensity, a.smooth, a.jobs, arc)
        print(json.dumps({"acted": len(res), "out": a.out or os.path.join(a.batch, "acted")}))
        return 0
    if not a.input:
        ap.print_help()
        return 1
    x = load(a.input)
    t0 = time.perf_counter()
    y = x
    if arc:
        y = preset_arc(a.emotion.split(",")[0], y, arc[0], arc[1], a.smooth)
    else:
        for name in [s.strip() for s in a.emotion.split(",") if s.strip()]:
            y = preset(name, y, a.intensity, a.smooth)
    y = soften(y, a.smooth)
    y = _pad(y)
    out = a.out or (os.path.splitext(a.input)[0] + "." + a.emotion.replace(",", "+") + ".wav")
    save(y, out)
    info = {"out": out, "emotion": a.emotion, "intensity": a.intensity,
            "smooth": a.smooth, "seconds": round(len(y) / SR, 2),
            "ms": round((time.perf_counter() - t0) * 1000, 1)}
    if _PROFILE:
        info["stages_ms"] = {k: round(v * 1000, 1) for k, v in _TIMES.items()}
    print(json.dumps(info))
    return 0


if __name__ == "__main__":
    sys.exit(main())
