#!/usr/bin/env python3
"""Tests for the v39 toolchain: emotion_engine v3 + editing_lab + the lab data files.

    python3 tests/emotion_lab_test.py

Plain python, no pytest needed. Exits non-zero on the first failure.
"""
import json
import os
import sys
import wave

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))

import editing_lab as L          # noqa: E402
import emotion_engine as EE      # noqa: E402

SR = 48000


def test_line(seconds=2.0, seed=0):
    """A voiced, speech-shaped test signal — no external audio file needed."""
    t = np.arange(int(SR * seconds)) / SR
    f0 = 120 + 15 * np.sin(2 * np.pi * 0.7 * t)
    ph = 2 * np.pi * np.cumsum(f0) / SR
    src = np.zeros_like(t)
    for h in range(1, 25):
        src += np.sin(h * ph) / h
    X = np.fft.rfft(src)
    f = np.fft.rfftfreq(len(src), 1 / SR)
    env = 0.02 + np.exp(-((f - 700) / 220) ** 2) + 0.6 * np.exp(-((f - 1200) / 260) ** 2)
    y = np.fft.irfft(X * env, len(src)) * (0.5 + 0.5 * np.sin(2 * np.pi * 3.2 * t))
    return (y / np.max(np.abs(y)) * 0.7).astype(np.float32)


def check(cond, msg):
    if not cond:
        raise AssertionError(msg)


def main():
    x = test_line()

    # 1. the vectorised STFT/ISTFT is exact
    S, _ = EE._stft(x)
    r = EE._istft(S, 1024, 256, len(x))
    err = float(np.max(np.abs(r - x[:len(r)])))
    check(len(r) == len(x) and err < 1e-4, "stft roundtrip err %.2e" % err)
    print("ok  stft roundtrip  err=%.2e" % err)

    # 2. every preset runs and returns sane audio
    names = EE.all_presets()
    check(len(names) >= 26, "expected >= 26 presets, got %d" % len(names))
    for n in names:
        y = EE.preset(n, x, 1.0, 0.0)
        check(len(y) > SR * 0.3, "%s: too short (%d samples)" % (n, len(y)))
        check(np.all(np.isfinite(y)), "%s: non-finite samples" % n)
        check(float(np.max(np.abs(y))) > 0.01, "%s: silent" % n)
    print("ok  %d presets run" % len(names))

    # 3. every recipe stage resolves
    for name, rec in EE.RECIPES.items():
        for st in rec:
            check(st.get("fn") in EE._RECIPE_FNS, "%s: unknown stage %s" % (name, st.get("fn")))
    print("ok  %d recipe presets, stages resolve" % len(EE.RECIPES))

    # 4. arc ramps without changing the length
    a = EE.preset_arc("hype", x, 0.4, 1.6)
    check(abs(len(a) - len(x)) < 64, "arc changed length: %d vs %d" % (len(a), len(x)))
    print("ok  --arc length stable")

    # 5. the lab pipeline: demo -> plan -> check -> ass
    p = L.plan(L.DEMO)
    check(p["total"] > 0 and len(p["beats"]) == len(L.DEMO["beats"]), "plan beats mismatch")
    probs = L.check(p)
    check(not probs, "demo script fails its own lint: %s" % probs)
    tmp_ass = os.path.join("/tmp", "lab_test.ass")
    L.ass(p, tmp_ass)
    body = open(tmp_ass, encoding="utf-8").read()
    check(body.count("Dialogue:") >= 3 and "Style: Sticker" in body, "ass output malformed")
    print("ok  lab demo plan + lint + ass (%.1fs)" % p["total"])

    # 6. the meme bank and the templates
    bank = json.load(open(os.path.join(ROOT, "tools", "lab", "meme_bank.json"), encoding="utf-8"))
    ids = [m["id"] for m in bank["memes"]]
    check(len(ids) == len(set(ids)), "duplicate meme ids")
    for m in bank["memes"]:
        for k in ("id", "name", "use_when", "line", "risk"):
            check(m.get(k), "meme %s missing %s" % (m.get("id"), k))
        check(m["risk"] in ("green", "amber"), "meme %s bad risk" % m["id"])
    print("ok  meme bank: %d entries, %d groups" % (len(ids), len(bank.get("groups", []))))

    tmpl = json.load(open(os.path.join(ROOT, "tools", "lab", "script_templates.json"), encoding="utf-8"))
    for cat, t in tmpl["templates"].items():
        s = t["sample_script"]
        pr = L.check(L.plan(s))
        check(not pr, "template %s sample fails lint: %s" % (cat, pr))
        for b in s["beats"]:
            if b.get("meme"):
                check(b["meme"] in ids, "template %s uses unknown meme %s" % (cat, b["meme"]))
    print("ok  %d script templates pass the lint" % len(tmpl["templates"]))
    print("\nALL PASS")


if __name__ == "__main__":
    main()
