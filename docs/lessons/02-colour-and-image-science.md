# Lesson 02 — Colour and image science

Every frame a viewer reads as "real" or "cinematic" passes through one stage: the numbers in each pixel. This lesson is the physics and arithmetic behind the grade, the exact CGI Studio keys that move those numbers, and the numbers you check before you deliver.

## 1. Light and colour basics

**RGB.** A pixel is three primaries added together — red, green, blue — usually 0–255 in 8-bit display space. Two traps: RGB is not brightness (`(128,128,128)` is ~21% of the linear light of `(255,255,255)`, not half), and RGB is not absolute (`(200,120,60)` is an orange only inside a stated colour space; the same numbers are a different colour in another space).

**Luminance (Y).** Perceived brightness as a weighted sum, because the eye is far more sensitive to green than blue:

```
Y = 0.2126·R + 0.7152·G + 0.0722·B     (Rec.709 / sRGB weights)
```

On linear light this is luminance (cd/m²). On gamma-encoded 0–255 values it is technically **luma** — that is what "mean luma" and "luma std" mean here, and what your measurement script computes.

**Colour temperature (Kelvin).** The colour of a black body at that temperature; it is the white balance reference of a light. 1900–2000 K candle/fire · 2700–3200 K tungsten · 4000–4500 K warm LED, late afternoon · 5500–5600 K noon daylight, flash · 6500 K D65, the white point of sRGB and Rec.709 · 7500–10000 K open shade, overcast, blue sky. Lower = warmer (red/yellow), higher = cooler (blue). A camera's **white balance** is the Kelvin it calls neutral: set it to 3200 K under tungsten and the 5600 K daylight outside the window goes blue — exactly what real footage does. That warm-practicals / cool-ambient split is the most-used colour idea in film.

## 2. Bit depth — 8 vs 16

| Depth | Levels per channel | Use |
| --- | --- | --- |
| 8-bit integer | 256 | delivery (H.264/H.265, WebM, PNG, JPEG, the browser canvas) |
| 10-bit integer | 1024 | HDR/broadcast delivery, log capture |
| 16-bit integer | 65 536 | stills, scans, high-precision intermediates |
| 16-bit half-float | ~10-bit mantissa, wide exponent | scene-linear compositing, EXR |

Every arithmetic operation on an 8-bit image quantises. Stretch contrast or lift shadows on 8-bit footage and the gaps between adjacent levels show up as **banding** in a sky, a wall, a fog gradient. Grade in the highest precision you have and quantise once, at delivery. Also: 8-bit is per channel, so a saturated orange can clip red at 255 while blue is still 40 — that is a hue shift, not just a hot highlight.

## 3. Colour spaces

- **sRGB** — the web/display space. Rec.709 primaries, D65 white, its own piecewise transfer curve (~2.2). Your output canvas and PNG/JPEG snapshots are in it.
- **Rec.709** — the HDTV standard. Same primaries and white point as sRGB, camera-side OETF of roughly a 1/0.45 power with a linear toe. In grading talk "709" usually means this display space plus broadcast legal range (16–235).
- **Linear** — no gamma; values proportional to actual light. Doubling a value doubles the light, adding lights adds correctly, blur/resample are correct. Shading, blur, bloom and compositing belong here. It is a **working** space: shown raw, a linear image looks washed out.
- **ACES** — the Academy's VFX colour framework: scene-linear working space (ACEScg, wide AP1 primaries), plus an **Output Transform** mapping scene-linear to any display. The point is that the display transform is separated from the working space, so a grade survives a change of delivery format. ACES also defines the filmic look most modern film uses.

The pipeline, in order: **scene-linear light → exposure → grade → tone map → display transfer → 8-bit sRGB.** A grade applied in the wrong space misbehaves: contrast in linear is violent in the highlights, contrast in display space is violent in the shadows.

## 4. Gamma and tone mapping

**Gamma** is the non-linear transfer between light and code value — historically the CRT, more importantly because the eye's response is roughly logarithmic, so a ~2.2 encode buys perceptually even steps in 8 bits. Consequences: decode before computing, encode before showing (mismatched decode/encode is the classic "muddy" or "crushed" bug); and gamma is **not** exposure — gamma pivots around mid-grey and moves shadows and highlights in opposite directions, exposure scales everything. In CGI Studio `gamma` is a real gamma value: 0.4–2.5, default 1; below 1 brightens midtones.

**Tone mapping** compresses a scene-linear image (a 20 000:1 sun-to-shadow ratio) into the ~100:1 an SDR display can show, and what it does above 1.0 defines the look: **clamp** (everything over 1.0 goes white — harsh, the reason amateur CG looks like plastic), **Reinhard** (`x/(1+x)`, soft but flat and desaturating), **ACES filmic** (S-curve with a filmic toe and shoulder; highlights roll off smoothly and *desaturate as they brighten*, like film, and shadows are held off black). CGI Studio's three.js renderer uses **ACES filmic tone mapping**, so a well-lit 3D frame arrives already inside a filmic curve and your grade is a secondary look on top of it — not the primary tone map. The 2D effect path (bloom, halation, contrast, lift, gamma, gain, exposure) works on the canvas after that.

## 5. Exposure, clipping — detect and fix

**Exposure** is a linear multiplier before tone mapping, in stops (2^EV). CGI Studio's `exposure` is an offset in a -1…1 range, default 0 — not calibrated stops; treat it as a trim, ±0.3 is a visible but gentle shift.

**Clipping** is any value past maximum, clamped and gone forever. Three kinds: highlight clipping (one or more channels pinned at 255 — texture lost in clouds, skin, white shirts); channel clipping (a saturated red hits 255 while blue is 40, so the hue rotates — a red object "goes orange"); shadow crush (values pinned at 0, blacks become dead flat patches).

**Detect.** By eye on a scope: a waveform flattening into a hard line at 100% or 0%, a histogram spiked against an edge. By number: count the pixels at the ceiling. The gate used in this course is **pixels with any channel ≥ 250 under ~2% of the frame**, and **p1 (1st percentile luma) > 4**.

**Fix, in order.** (1) Lower `exposure` until the spike retreats — never chase clipping with contrast. (2) If only the top 1% is hot, use the shoulder: lower `gain` (highlights) rather than `exposure` (everything), or back off `contrast` slightly. (3) If blacks are crushed, raise `lift`, or `gamma` a little (gamma moves midtones without lifting the black point as brutally). (4) Saturation last: any `saturation` boost raises the risk of channel clipping, so trim 0.05–0.1 after a highlight fix and re-measure. (5) Re-measure — clipping is pass/fail, not taste.

## 6. Dynamic range, contrast, saturation

**Dynamic range** is brightest-to-darkest recordable ratio in stops. An 8-bit SDR display shows roughly 6–7 usable stops, a modern camera records 12–14, a scene-linear half-float EXR holds effectively unlimited range. A frame has only the dynamic range its weakest stage allows: a 14-stop render delivered through an 8-bit canvas and a compressed WebM is an 8-bit frame.

**Contrast** is spread around a pivot. A contrast S-curve pushes values below the pivot down and above it up, so it increases clipping risk at *both* ends. CGI Studio `contrast` is -0.8…1.5, default 0; the realistic band is a mild 0.05–0.15. Cinematic contrast is a slight S-curve.

**Saturation** is distance from each pixel's own luma. CGI Studio `saturation` is -1…2, default 0 (0 neutral, -1 fully desaturated, 2 = +200%). Raising it barely moves mean luma but moves channel clipping a lot; lowering it is the fastest way to make CG look less like CG, because over-saturated colour is the strongest "this is a render" cue.

## 7. White balance

Two axes, and CGI Studio exposes exactly those two: **`temperature`** blue ↔ amber (negative cools, positive warms) and **`tint`** green ↔ magenta (fixes fluorescent green casts, separates skin from background). Both are -1…1, default 0. Set white balance from *what the light is*, not from taste: the night arena is warm-key (braziers) and cool-fill (moon), so its grade leans cool while the flames stay amber. Correct a cast on a surface that should be neutral — not on skin, which is naturally warm.

## 8. The grading toolset

**Lift / gamma / gain** — three-point control of the tonal range, the backbone of film grading.

| Control | Moves | CGI Studio key | Range | Default |
| --- | --- | --- | --- | --- |
| Lift | shadows / black point | `lift` | -0.5 … 0.5 | 0 |
| Gamma | midtones | `gamma` | 0.4 … 2.5 | 1 |
| Gain | highlights / white point | `gain` | -0.5 … 1 | 0 |

Lift and gain here are offsets (default 0), gamma is a power (default 1). Classic film usage: lift a little and drop gain → milky blacks with a soft top; the reverse for a crushed, punchy look.

**Temperature / tint** — white balance (§7). **Contrast / saturation / exposure** — §5–6.

**Curves** — a per-channel transfer function drawn as a graph: the general form of everything above. A luma curve with a lifted toe and a rolled shoulder is a hand-built tone map; an RGB curve with blue lifted in the shadows and red lifted in the highlights is a teal-and-orange grade. CGI Studio's 2D grade is parametric rather than a curve editor, so you express a curve by *stacking* keys: `lift` for the toe, `gamma` for the mid pivot, `gain` for the shoulder, `contrast` for the slope, `temperature`/`tint` for the channel split.

**LUT (.cube)** — a 3D lookup table mapping an input RGB triplet to an output triplet through a lattice (typically 17³ or 33³ entries, trilinear interpolation): a *baked grade* carrying a whole look (film-stock emulation, a show LUT, an ACES output transform). In CGI Studio: `CGI.loadLut(cubeText)` parses `.cube` text and returns `true`/`false`; `lutOn` is the 0/1 switch and **defaults to 1**, so a LUT takes effect as soon as it parses — set `lutOn: 0` to A/B it. A LUT is applied *after* primary correction and assumes the space it was built for; a log-authored LUT on a display-referred image crushes or washes out. Use one only if you trust it.

## 9. Grading in CGI Studio — confirmed fx keys

All eleven are in the **Colour** group of `AGENTS.md`, and the realism table names the grading surface as `contrast`, `saturation`, `temperature`, `tint`, `gamma`, `lift`, `gain`, `exposure`, `lutOn` plus a `.cube` LUT. `CGI.setFx` coerces and clamps every value to the schema.

| Key | Type | Range / options | Default | Note |
| --- | --- | --- | --- | --- |
| `exposure` | range | -1 … 1 (step 0.01) | 0 | trim, not stops; **keyable** |
| `contrast` | range | -0.8 … 1.5 (step 0.01) | 0 | 0.05–0.15 realistic |
| `saturation` | range | -1 … 2 (step 0.01) | 0 | 0 = neutral |
| `temperature` | range | -1 … 1 (step 0.01) | 0 | blue ↔ amber |
| `tint` | range | -1 … 1 (step 0.01) | 0 | green ↔ magenta |
| `gamma` | range | 0.4 … 2.5 (step 0.01) | 1 | a real gamma value |
| `lift` | range | -0.5 … 0.5 (step 0.01) | 0 | shadows |
| `gain` | range | -0.5 … 1 (step 0.01) | 0 | highlights |
| `lutOn` | check | 0 / 1 | **1** | apply the loaded `.cube` LUT |
| `posterize` | range | 0 … 12 (step 1) | 0 | quantise levels — banding on purpose |
| `invert` | check | 0 / 1 | 0 | negative |

Neighbours you will use with them (VFX group): `bloom` 0–1.5, `halation` 0–1, `streak` 0–1, `rays` 0–1, `sharpen` 0–1, `grain` 0–1 (default 0), `vignette` 0–1 (default 0), `ca` 0–1, `distort` 0–1, `shake` 0–1. Note `grain` and `vignette` live in the VFX group, not Colour, even though they are part of the look.

Operational facts: `CGI.setFx({...})` returns `{ok, applied, errors}` and an unknown key returns `false` (a silent typo produces no grade at all); `CGI.applyPreset(name)` (Cinematic, Inferno, Cyberpunk, Matrix, Hologram, VHS, Noir, None) **restores `DEFAULT_FX` first**, wiping your grading keys, so grade after the preset, never before; `exposure` and `vignette` are in `describe().keyable` (37 parameters) and animate in the keyframe graph, while `contrast`, `saturation`, `temperature`, `tint`, `gamma`, `lift` and `gain` are not in that list — though `setKey` accepts any fx key.

```js
CGI.setFx({ exposure: -0.05, contrast: 0.10, saturation: 0.05, temperature: 0.03,
            tint: 0, gamma: 1, lift: 0.01, gain: -0.02, lutOn: 0 });
```

## 10. Practical recipes

**Daylight.** Base set from the brief: `t3dSun: 1, t3dLight: 1.2, t3dShadows: 1, t3dFog: 0.004, t3dEnv: 0.4, bloom: 0.14, halation: 0.12, streak: 0.08, rays: 0.1, vignette: 0.3, grain: 0.06, sharpen: 0.3, contrast: 0.08, saturation: 0.08, temperature: 0.03, exposure: -0.1, letterbox: 0, physOn: 0`. (`t3dWorld` and `t3dSun` appear in `REALISM.md`'s v36 world but not in the v35.0 key tables in `AGENTS.md` — check `CGI.describe().fx` before relying on them.) Why: expose slightly down (-0.1), because daylight is the clipping danger — sky, wet highlights and white surfaces all want to sit at 255, so buy headroom first. Slight contrast and slight saturation (0.08 each); daylight should look neutral and clean, and the mistake is grading daylight like a trailer. A hair warm (0.03) because sun is ~5500 K against a 6500 K display white. Atmosphere does more than colour: `bloom 0.14`, `halation 0.12`, `rays 0.1`, small and on bright pixels only. Finish with `grain 0.06`, `vignette 0.3`, `sharpen 0.3` — grain above ~0.1 is noise, vignette above ~0.4 reads as a mistake. Measure: mean luma **70–110**, luma std **45–70**, clipping **<2%**, p1 **> 4**.

**Night (wet-stone arena).** Base set: `t3dOn: 1, t3dWorld: 0, chReal: 1, t3dQuality: 1, t3dLight: 1.2, t3dMoon: 1, t3dFog: 0.016, t3dVol: 0.5, t3dShadows: 1, t3dRefl: 0.45, t3dWet: 0.45, t3dEnv: 0.9, t3dReflMode: 0, bloom: 0.22, halation: 0.22, vignette: 0.2, grain: 0.05, sharpen: 0.3, letterbox: 0, physOn: 0` — it deliberately carries no contrast, saturation or temperature keys, so add them in the grade pass:

```js
CGI.setFx({ exposure: -0.08, contrast: 0.12, saturation: 0.06, temperature: -0.05,
            tint: 0.01, gamma: 1.02, lift: 0.015, gain: -0.03, lutOn: 0 });
```

Cool the balance (-0.05) and let the braziers stay amber — that warm-key/cool-fill split is what reads as night. Lift the toe (0.015) and keep `p1 > 4`: night is where blacks crush, and a crushed night frame loses the wet-stone reflections that are the point of the arena. Hold the highlights down (`gain -0.03`) because `bloom 0.22` and `halation 0.22` push small hot sources further. More atmosphere (`t3dFog 0.016` vs 0.004), and `t3dEnv 0.9` vs 0.4 — a night arena is lit mostly by reflections, not the sky. Measure: mean luma **55–95** (a night frame *should* be darker), luma std **45–70**, clipping **<2%**, p1 **> 4**.

## 11. The numbers used to judge a frame

| Number | What it is | Pass |
| --- | --- | --- |
| **Mean luma** | average of `0.2126R + 0.7152G + 0.0722B` over all pixels (0–255) | 70–110 daylight, 55–95 night |
| **Luma std** | standard deviation of those values — the contrast measure | 45–70 |
| **Clipping %** | share of pixels with any channel ≥ 250 | under ~2% |
| **p1** | 1st percentile luma — the shadow floor | > 4 |

A frame can pass mean luma and still be unusable (a flat grey card has a fine mean and a luma std near 0), so measure all of them, always on the **final** frame after every effect. Sketch of the measurement, run in the page on the PNG data URL from `CGI.snapshot()`:

```js
function frameStats(png) {
  return new Promise(res => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data, n = d.length / 4;
      const lum = new Float64Array(n); let sum = 0, sum2 = 0, clip = 0;
      for (let i = 0, p = 0; i < d.length; i += 4, p++) {
        const y = 0.2126*d[i] + 0.7152*d[i+1] + 0.0722*d[i+2];
        lum[p] = y; sum += y; sum2 += y*y;
        if (d[i] >= 250 || d[i+1] >= 250 || d[i+2] >= 250) clip++;
      }
      lum.sort();
      const mean = sum / n;
      res({ mean: +mean.toFixed(1),
            std: +Math.sqrt(Math.max(0, sum2/n - mean*mean)).toFixed(1),
            clipPct: +(100*clip/n).toFixed(2),
            p1: +lum[Math.floor(n*0.01)].toFixed(1) });
    };
    img.src = png;
  });
}
```

Keep this as your feedback signal: change one grading key, re-render at the same `t`, re-measure, keep the change only if the numbers moved the right way. `CGI.renderAt(t)` is async and leaves the renderer frozen — `await` it, and `CGI.freeze(false)` before returning to playback. The same `t` twice must give the same frame (determinism is one of the brief's quality gates).

## Teach-back: 5 things to remember

1. **Compute in linear, show in sRGB.** Decode → light → grade → tone map → encode. Grading in the wrong space is the root cause of most muddy or crushed frames.
2. **Clipping is destruction, not taste.** Count pixels with any channel ≥ 250 (gate: under ~2%) and check `p1 > 4` for the blacks; fix with exposure first, gain/lift second, and re-measure after every saturation change.
3. **Tone mapping is the look's foundation.** ACES filmic rolls off and desaturates highlights; clamping does not. CGI Studio's three.js scene is already ACES-tone-mapped, so your grade is a secondary look, not a rescue.
4. **The keys**: `lift` -0.5…0.5 (0) and `gain` -0.5…1 (0) for the ends, `gamma` 0.4…2.5 (1) for the middle, `temperature`/`tint` -1…1 (0) for white balance, `contrast` -0.8…1.5 (0), `saturation` -1…2 (0), `exposure` -1…1 (0), `lutOn` 0/1 (default **1**). `applyPreset` resets all of them first, so grade last.
5. **Judge with three numbers, not the vibe**: mean luma (70–110 daylight / 55–95 night), luma std (45–70), clipping % (<2%). A grade that fails a gate is not finished, whatever it looks like on your screen.

## Exercise

1. Load any clip, `await CGI.renderAt(1.0)`, `CGI.snapshot()`, run `frameStats`. Record the four numbers as your baseline.
2. Grade the daylight look: `exposure: -0.1, contrast: 0.08, saturation: 0.08, temperature: 0.03, gamma: 1, lift: 0, gain: 0, lutOn: 0` plus `bloom: 0.14, halation: 0.12, rays: 0.1, vignette: 0.3, grain: 0.06, sharpen: 0.3`. Re-measure at the same `t`. Did mean luma land in 70–110 and luma std in 45–70? If not, change **one** key by a small step and record which number moved.
3. Grade the night look on the same clip: `exposure: -0.08, contrast: 0.12, saturation: 0.06, temperature: -0.05, gamma: 1.02, lift: 0.015, gain: -0.03` with `bloom: 0.22, halation: 0.22, vignette: 0.2, grain: 0.05`. Target 55–95 mean luma and confirm `p1 > 4`.
4. Break it on purpose: set `exposure: 0.6` and re-measure. Note how clipping % and luma std respond, and whether a saturated object shifts hue as one channel clips. Fix it in the stated order (exposure → gain/contrast → lift/gamma) and get back under the gate.
5. Push `saturation: 0.6`, compare clipping % before and after, then set `saturation: -0.3` and describe what "less like a render" looks like numerically.
6. With a `.cube` file, `CGI.loadLut(text)` and A/B `lutOn: 1` against `lutOn: 0` at the same `t`; record which gate each version passes.
7. Finally `CGI.applyPreset('Cinematic')` *after* your grade, re-measure, and explain from the numbers alone why grading before a preset is wasted work.
