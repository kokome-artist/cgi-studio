#!/usr/bin/env python3
"""
make_daylight_lut.py — generates daylight_grade.cube

"Daylight NYC" cinematic grade for the CGI Studio NYC fight scene (v37).

  * lifted, slightly cool filmic blacks (toe lift, per channel)
  * gentle S-curve above a low pivot (toe protected, so shadows stay lifted)
  * teal shadows / warm highlights (split tone)
  * sky cyan  (blue-dominant bright pixels pulled toward cyan)
  * brick warm (red-dominant mid pixels pushed warmer)
  * slight desaturation of greens
  * soft highlight shoulder so speculars roll off instead of clipping

The LUT is display-referred (sRGB-encoded 0..1), because that is where CGI
Studio applies it: the 2D path (applyLut) works on 8-bit canvas values and the
GL post pass samples it after the exposure/contrast/sat/temp/lift block.

File format: standard Adobe .cube, LUT_3D_SIZE 33, RED varies fastest
(index = r + g*n + b*n*n) — the ordering DaVinci Resolve / ffmpeg expect.

usage:  python3 make_daylight_lut.py [--size 33] [--strength 1.0] [--out daylight_grade.cube]
"""
import argparse
import numpy as np

# ---------------------------------------------------------------- parameters
# blacks lift, per channel (slightly more blue than red -> cool filmic blacks)
LIFT = (0.032, 0.040, 0.044)
# gentle S-curve: pivot + strength (1+k = slope of the mid tones)
S_PIVOT, S_CURVE_K = 0.34, 0.20
# split tone
SHADOW_TEAL = (-0.034, +0.026, +0.034)     # r, g, b deltas at full shadow weight
HIGH_WARM   = (+0.022, +0.008, -0.024)     # r, g, b deltas at full highlight weight
# colour selectors
SKY_CYAN    = (-0.050, +0.045, -0.090)     # sky (blue-dominant, bright) -> cyan
BRICK_WARM  = (+0.026, +0.006, -0.026)     # warm/brick (r-dominant, mid) -> warmer
GREEN_DESAT = 0.45                          # fraction of green saturation removed
# highlight shoulder: everything above SHOULDER is compressed by SHOULDER_K
SHOULDER, SHOULDER_K = 0.68, 0.70


def clamp(x, a=0.0, b=1.0):
    return np.clip(x, a, b)


def smoothstep(e0, e1, x):
    t = clamp((x - e0) / (e1 - e0))
    return t * t * (3 - 2 * t)


def grade(rgb, strength=1.0):
    """rgb: (N,3) float in 0..1 -> graded (N,3) in 0..1."""
    r, g, b = rgb[:, 0], rgb[:, 1], rgb[:, 2]

    # ---- selectors, evaluated on the *input* colour -----------------------
    l0 = 0.2126 * r + 0.7152 * g + 0.0722 * b
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)

    # sky: blue clearly above red & green, and reasonably bright
    sky = clamp((b - np.maximum(r, g)) * 3.2) * smoothstep(0.28, 0.55, l0)
    # brick / warm surfaces: red dominant, mid tones (not blown highlights)
    warm = clamp((r - np.maximum(g, b)) * 4.0) * smoothstep(0.10, 0.25, l0) * (1.0 - smoothstep(0.75, 0.95, l0))
    # greens: green dominant and saturated enough to read as foliage
    green = clamp((g - np.maximum(r, b)) * 4.0) * smoothstep(0.03, 0.14, mx - mn)

    # ---- 1. tone: lifted toe + gentle S above the pivot ---------------------
    def tone(x, lift):
        base = lift + x * (1.0 - lift)                      # lifted blacks, 1 -> 1
        t = (base - S_PIVOT) * (1.0 + S_CURVE_K) + S_PIVOT  # gentle S / contrast
        w = 1.0 - smoothstep(0.04, 0.22, base)              # toe protection: keep blacks lifted
        return t * (1.0 - w) + base * w

    r, g, b = tone(r, LIFT[0]), tone(g, LIFT[1]), tone(b, LIFT[2])

    # ---- 2. selective colour shaping --------------------------------------
    r = r + SKY_CYAN[0] * sky + BRICK_WARM[0] * warm
    g = g + SKY_CYAN[1] * sky + BRICK_WARM[1] * warm
    b = b + SKY_CYAN[2] * sky + BRICK_WARM[2] * warm

    # ---- 3. split tone: teal shadows, warm highlights ----------------------
    l1 = clamp(0.2126 * r + 0.7152 * g + 0.0722 * b)
    ws = (1.0 - l1) ** 2.2          # shadow weight
    wh = l1 ** 2.2                  # highlight weight
    r = r + SHADOW_TEAL[0] * ws + HIGH_WARM[0] * wh
    g = g + SHADOW_TEAL[1] * ws + HIGH_WARM[1] * wh
    b = b + SHADOW_TEAL[2] * ws + HIGH_WARM[2] * wh

    # ---- 3b. slight desaturation of greens (after the split tone, so the
    #          teal shadow cast does not put the chroma straight back) --------
    lg = 0.2126 * r + 0.7152 * g + 0.0722 * b
    r = r + (lg - r) * GREEN_DESAT * green
    g = g + (lg - g) * GREEN_DESAT * green
    b = b + (lg - b) * GREEN_DESAT * green

    # ---- 4. soft highlight shoulder (roll off instead of clipping) ---------
    out = []
    for ch in (r, g, b):
        out.append(np.where(ch > SHOULDER, SHOULDER + (ch - SHOULDER) * SHOULDER_K, ch))
    r, g, b = out

    graded = clamp(np.stack([r, g, b], axis=1))

    # ---- 5. strength: blend the whole grade back toward identity -----------
    if strength < 1.0:
        graded = rgb + (graded - rgb) * strength
    return clamp(graded)


def build(size=33, strength=1.0):
    """Return (N,3) table in .cube order: red fastest, then green, then blue."""
    n = size
    vals = np.linspace(0.0, 1.0, n)
    # b slowest, g middle, r fastest  -> index = r + g*n + b*n*n
    bb, gg, rr = np.meshgrid(vals, vals, vals, indexing='ij')   # [b, g, r]
    rgb = np.stack([rr.ravel(), gg.ravel(), bb.ravel()], axis=1)
    return grade(rgb, strength)


def write_cube(path, table, size, strength):
    with open(path, 'w') as f:
        f.write('TITLE "Daylight NYC v37"\n')
        f.write('# CGI Studio v37 daylight grade: lifted filmic blacks, gentle S-curve,\n')
        f.write('# teal shadows / warm highlights, sky cyan, brick warm, slight desat of greens,\n')
        f.write('# soft highlight shoulder. Display-referred (sRGB-encoded), standard .cube order.\n')
        f.write('# strength baked in: %.3f\n' % strength)
        f.write('# generated by make_daylight_lut.py\n')
        f.write('LUT_3D_SIZE %d\n' % size)
        f.write('DOMAIN_MIN 0.0 0.0 0.0\n')
        f.write('DOMAIN_MAX 1.0 1.0 1.0\n')
        for r, g, b in table:
            f.write('%.6f %.6f %.6f\n' % (r, g, b))


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--size', type=int, default=33)
    ap.add_argument('--strength', type=float, default=1.0)
    ap.add_argument('--out', default='daylight_grade.cube')
    a = ap.parse_args()
    t = build(a.size, a.strength)
    write_cube(a.out, t, a.size, a.strength)
    print('wrote %s  size=%d entries=%d strength=%.2f' % (a.out, a.size, len(t), a.strength))
