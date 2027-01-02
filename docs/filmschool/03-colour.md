# Colour in Film and the Digital Image Pipeline

A film image is not a picture of light; it is a set of numbers that a display turns back into light. Everything in this chapter is about keeping those numbers honest from the moment photons hit a sensor (or a renderer) to the moment a pixel glows. Grading is the fun part, but grading a broken pipeline just moves the damage around.

## 1. The physical basis of colour

Light is a spectrum, colour is a response. Before the three facts that do most of the work, fix one vocabulary point: **luminance** is a physical measure of light, while **luma** (written Y′, with the prime) is the weighted sum of *gamma-encoded* R, G and B — a signal, not a measurement. Confusing the two is the root of most colour bugs.

- **The eye samples three bands.** Human vision is trichromatic; nearly all camera and display engineering is built on matching three broad sensitivities, which is why "RGB" is the whole vocabulary of consumer imaging.
- **Brightness is not linear in perception.** Doubling the light does not double the perceived lightness — it buys a modest step. This is why we encode images with a transfer curve at all, and why a linear image stored at 8 bits wastes codes on highlights and starves the shadows.
- **Colour is relative.** A white shirt at sunset is orange light; you still call it white. Vision discounts the illuminant, and so does a camera's white balance — but only approximately. Every "look" in cinema is a deliberate decision about how much of that discount to undo.

## 2. Colour temperature and white balance

A blackbody radiates a spectrum that depends only on its temperature. Heat it and the colour runs dull red → orange → yellow → white → blue. Colour temperature, in kelvin, is that temperature. Real sources — LEDs, fluorescents, HMIs — are not blackbodies, so they get a **correlated colour temperature (CCT)**: the blackbody that looks nearest.

Rough benchmarks worth knowing cold: candlelight ≈ 1900 K, tungsten studio lamps ≈ 3200 K, golden hour ≈ 2500–3500 K, film "daylight" ≈ 5500–5600 K, overcast sky ≈ 6500 K, clear blue sky ≈ 7100 K, blue hour 9000 K and up.

Three consequences that matter on set and in the grade:

1. **CCT is one axis only.** It says how blue or orange a source is. It says nothing about green–magenta drift, which is what "tint" corrects. LEDs and discharge sources often need both axes fixed.
2. **Kelvin is non-linear in perception.** 2500 → 3000 K is a huge visible jump; 6000 → 6500 K is barely there. The fix is the **mired**: `mired = 1,000,000 / T`. A gel shifts light by a fixed number of mireds regardless of starting temperature, so mired arithmetic is how you actually match two sources. Full CTB is about −131 mireds, full CTO about +159.
3. **White balance works backwards from temperature.** Colour temperature describes the *light*; white balance tells the camera which temperature to treat as white. Raise the WB number and the picture gets warmer; lower it and the picture gets cooler. Shooting at 3200 K under tungsten renders tungsten neutral and daylight blue. Shooting at 4300 K splits the difference and lets a warm lamp sit against a cool window — a look, not an error.

For a film, the reliable habit is: pick one white balance for a scene, light to it, and keep it locked across coverage. Consistency across cuts reads as competence; a drifting WB reads as a mistake even when each shot is individually defensible.

## 3. Colour models and spaces

A *model* is a way to arrange numbers. A *space* pins those numbers to real colours. "RGB = 200, 120, 60" is meaningless until you say which RGB.

### RGB

Additive, device-shaped, and the working currency of every renderer. Simple, but terrible for artistic control: to make a colour less saturated you must move all three channels together, and perceived brightness depends on which channel dominates.

### HSL / HSV

Cylindrical rearrangements of the RGB cube: hue as an angle, saturation as distance from the grey axis, lightness or value as height. The two differ in that third axis — HSL takes the midpoint of the largest and smallest component, HSV takes the maximum. So a fully saturated yellow is L = 0.5 in HSL but V = 1 in HSV, and "saturation" means something different in each. They are picker conveniences, not perceptual spaces: equal steps in HSL are not equal steps in appearance, and both inherit the primaries of whatever RGB space they sit on. Still, HSL-style reasoning ("desaturate the background greens, lift the orange luminance on skin") is how most colourists actually think about a frame.

### YCbCr

Split colour into luma (Y′) and two colour-difference channels (Cb = blue−yellow, Cr = red−cyan). The transform is applied *after* gamma encoding, so Y′ is not luminance. YCbCr is not an absolute colour space — it restricts no gamut, it just re-expresses RGB. Its payoff is decorrelation: natural images carry most of their information in luma, so chroma can be stored at reduced resolution. That is **chroma subsampling** — 4:2:2 halves chroma horizontally, 4:2:0 halves it in both directions and is what nearly every delivered video file uses. The eye tolerates it because it is far less sensitive to high-frequency colour than to high-frequency brightness. The known failure: fine saturated edges (text, neon signage, red on black) go soft or fringed.

### Linear vs display-referred

- **Scene-referred / linear**: pixel values are proportional to physical light. Highlights can exceed 1.0 (0–∞). Rendering, lighting, blur, compositing and any operation that mixes light must happen here — averaging two linear values is physically correct, averaging two gamma-encoded values is not.
- **Display-referred**: values are encoded for a particular screen, clamped to 0–1, with a transfer curve baked in. Textures, JPEG/PNG, and the final picture live here.

The three.js manual puts the rule plainly: the working space is linear, the output space is non-linear, and getting both wrong does not cancel out.

### The named spaces

| Space | Primaries | White | Transfer | Use |
|---|---|---|---|---|
| **sRGB** | Rec.709 set | D65 | piecewise, ~2.2 average | web, computer displays, 8-bit images |
| **Rec.709** | same as sRGB | D65 | camera OETF ≈ 0.45 with a linear toe; display EOTF ≈ 2.4 per BT.1886 | HDTV, broadcast/streaming masters |
| **Display P3** | DCI-P3 set (wider) | D65 | sRGB curve | Apple hardware, wide-gamut SDR |
| **DCI-P3** | P3 set | DCI white | 2.6 | theatrical projection |
| **ACES 2065-1** | very wide | ACES white | linear, scene-referred | VFX interchange, archiving |

Two things trip people up. First, sRGB and Rec.709 share primaries and white point and differ only in the transfer curve — so a Rec.709 file shown as sRGB is the wrong contrast, not the wrong colours. Second, "P3" names three different spaces sharing one primary set; the white point and transfer differ, and calling a file "P3" without both is ambiguous. Rec.709 covers about 35.9% of the CIE 1931 xy diagram; P3 is roughly a third more area, concentrated in reds and greens.

## 4. Bit depth and banding

Bit depth sets how many codes a sample can take: 8 bits = 256 levels, 10 bits = 1,024, 12 bits = 4,096. Rounding a smooth gradient onto that ladder produces visible contours — **banding** (also posterisation, false contouring). Sky, fog, fades and dark HDR shadows are where it shows first, because that is where a long ramp spans very few codes.

- **Banding is not only a delivery problem.** It can enter at render, compositing, LUT lookup, grading, export, compression, or the panel. A 10-bit file proves nothing about the precision of the stages that fed it.
- **You cannot recover steps later.** Two pixels that both rounded to 135 are still equal when you write them into a 16-bit container. Do the grade on more precision than you deliver.
- **Dither trades bands for noise.** Add a fraction of a code value before rounding and the contour becomes fine grain the eye averages out. Ordered (Bayer) and triangular-PDF/blue-noise patterns are the standard GPU options. Pixel error goes up; average error goes down.
- **Linear light needs more bits than display light.** sRGB-encoded 8-bit is often enough; a linear working buffer generally wants 16-bit half-float.
- **Grading amplifies banding.** A steep curve or a strong contrast push multiplies small steps into big ones. Saturated LUTs and heavy split-tones make it worse. Grain is not only a look — it is dither with good PR.

## 5. Tone mapping and the ACES workflow

A render produces scene-linear values that can reach 10 or 100. A display accepts 0–1. **Tone mapping** is the curve that compresses the first into the second while trying not to look like a clamp: highlights roll off instead of clipping flat, and mid-tone contrast stays believable.

The VES white paper's framing is the clearest one: split the view transform in two. First a rendering transform that gives scene-linear data a filmic, local-contrast-boosting look (the RRT in ACES 1), then an output transform that maps to a specific device's gamut and gamma (the ODT — separate ones for sRGB, Rec.709, DCI-P3 and so on). Input device transforms (IDTs) do the same job on the way in, converting each camera's colourimetry into the shared scene-linear space.

**ACES** is the Academy's attempt to make that shared space unambiguous: high dynamic range, scene-linear, middle grey pegged at 0.18, very wide gamut, stored in a constrained OpenEXR. The intent is that artistic choices are made on the ACES data *while viewing it through the output transform* — never baked into the archive. ACES 1.0 shipped in 2015; **ACES 2.0** arrived in April 2025 with redesigned output transforms — a gentler tone scale with less mid-tone contrast and softer highlight roll-off, a hue-preserving rendering path computed in a JMh colour-appearance space (J lightness, M colourfulness, h hue) so that tone-mapping the J channel does not drag hue, better gamut compression, and improved transform invertibility. It moved under the Academy Software Foundation in August 2025.

Practical reading of all this: **middle grey at 0.18** is the anchor. Expose so that a grey card lands there and everything else follows. And an ACES-style view transform is not a look you apply for style — it is the honest way to see HDR data on an SDR screen. Looks go on top.

## 6. The colour grading toolset

**Exposure** — a uniform multiply, measured in stops. On scene-linear data one stop is ×2, so exposure belongs before tone mapping, not after.

**Contrast** — an S-curve pivoting around mid-grey. Pushes shadows down and highlights up; flattens the opposite way.

**Lift / Gamma / Gain** — the video-grading convention, three controls with three centres of gravity. Lift moves the black point and leaves white alone. Gain moves white and leaves black alone. Gamma redistributes everything in between and barely touches either end. Each has a master (contrast) and per-channel (colour balance) form, so lift-toward-teal and gain-toward-orange is a two-slider operation. These are a convention, not a standard — implementations differ.

**ASC CDL** — the standardised cousin. Per channel: `out = (in × slope + offset)^power`, with slope ≈ gain, offset ≈ lift, power ≈ gamma, plus a tenth number, Saturation, weighted with Rec.709 coefficients. Ten numbers that any tool can exchange. Slope pivots at zero, offset is a pedestal, power is the non-linear part and is applied last.

**Curves** — arbitrary transfer functions, per channel or master. The only tool that lets you put a specific shape at a specific point on the ramp. Per-channel curves are also the cleanest way to tint shadows without touching highlights.

**Saturation and vibrance** — saturation scales all colours equally and will clip already-strong channels first (reds, skies, orange skin). Vibrance boosts muted colours more than saturated ones and generally protects skin tones; negative vibrance pulls the loudest colours down first. Use vibrance for "more colour", saturation for an even change.

**Split-toning / three-way colour grading** — apply a hue to shadows, midtones and highlights independently. Balance moves the boundaries; blending controls how much the three zones overlap. Warm highlights plus cool shadows is the single most used grade in commercial cinema.

**LUTs** — a lookup table is a colour-in, colour-out table. A **1D LUT** is one curve per channel and can only do per-channel moves (black point, gamma, per-channel gain). A **3D LUT** is a lattice through the RGB cube: `LUT_3D_SIZE 33` means 33 points per axis, 35,937 rows of three numbers, read with trilinear or tetrahedral interpolation. In `.cube` files the red index changes fastest, then green, then blue; `DOMAIN_MIN`/`DOMAIN_MAX` declare the expected input range. A 3D LUT can do what a 1D LUT cannot — hue rotations, selective desaturation, film cross-talk, gamut compression — and it still cannot do anything spatial: no grain, no bloom, no vignette, no mask.

Three rules for LUTs that save hours:

1. **Convert, correct, then look, then finish.** A creative LUT goes last, on its own node. A conversion LUT is not a look and must never be dialled down to taste — half a log-to-Rec.709 transform is a broken transform, not a subtler one.
2. **A LUT knows nothing about your image.** It assumes whatever the author saw as mid-grey. Feed a log-built LUT a corrected Rec.709 frame and it goes washed out or crushed.
3. **Strength is a mix, not a scale.** Reducing strength interpolates between the original and the graded result — at 50% you get half the original colour and half the style, so contrast and saturation both drop. Most creative LUTs read best somewhere around 30–70%.

**Bloom and halation** — different phenomena that are constantly conflated. *Bloom* is lens scatter: light spreading before it reaches the sensor, roughly neutral in colour, roughly symmetric, proportional to brightness, present around every bright area. *Halation* is film stock: light passes through the emulsion, reflects off the base, and re-exposes the emulsion from behind. It is therefore reddish (red-sensitive layers sit deepest, so red survives the round trip), much wider than bloom, and **gated** — only highlights bright enough to punch through produce it, which is why a threshold is correct for halation and wrong for bloom. Bloom also responds to brightness; halation responds to contrast at an edge. A single slider doing both has to pick one threshold for two jobs.

## 7. The classic looks, and how they are built

**Teal and orange.** Push skin-tone midtones and highlights warm, push shadows and background cool. It works because human skin — across a wide range of complexions — sits in a narrow band between red and yellow, and the complement of orange is roughly teal; maximum colour contrast makes faces separate from their surroundings. It predates digital grading (warm tungsten on faces, cool daylight behind), but secondaries in a DI made it cheap and repeatable, and commercial pressure for instantly legible images made it ubiquitous. Worth knowing: the claim that it "dominates modern cinema" is impressionistic — it rests on selected frames, and the same film looks different on a print, a DCP and an HDR stream. Also worth knowing: it is a cliché, and audiences can feel it.

**Bleach bypass / skip bleach.** In the lab, the bleach-fix bath is skipped so exposed silver is retained alongside the dyes. Retained silver raises contrast and adds grey/black to the dye image, cutting saturation and boosting apparent grain. Done on the negative it gives thin, blown highlights; done on the print it gives deep, heavy, blocked shadows and muted colour, often with a slight cyan shift. It reads as harsh, cold, abstract — war and documentary. Digitally: overlay a monochrome version over the colour, desaturate, raise contrast, then pull a little warmth back into skin so it is not merely ugly.

**Warm golden hour.** Low sun, light through a long path of atmosphere, colour temperature down around 2500–3500 K, long soft shadows, low contrast. Warm highlights, slightly cool open shade, gentle roll-off, mild bloom on backlight. The grade is a small nudge: warmth in the highlights, a touch of magenta in the skin, and restraint — over-graded golden hour turns into a filter.

**Cold thriller.** The inverse: blue-cyan shadows, desaturated midtones, cyan rather than pure blue (pure blue reads as video), higher contrast, cooler skin, often a lifted-but-blue black. It signals distance, control, isolation. The trap is making skin look dead; keep a warm residue in the face and let the environment carry the cold.

**Film emulation.** A print-film emulation is a specific S-shaped tone curve with a soft shoulder and a toe that never quite reaches black, plus cross-talk between channels (dye layers do not record independently), plus halation, plus grain. It is usually delivered as a 3D LUT. What makes it convincing is the highlight roll-off and the non-linear saturation (colours get richer as they get brighter, up to a point) — not the grain.

## 8. Colour contrast and harmony

The schemes are simple; the discipline is area and value.

- **Complementary** — opposite hues. Maximum contrast, maximum tension, each colour making the other look more vivid. Orange/teal, red/green. Easy to overdo; saturation must be managed or it looks like a poster.
- **Analogous** — neighbouring hues (yellow/orange/red, or blue/cyan/green). Harmonious, calm, unified; mood comes through strongly because everything pushes the same way. The risk is flatness — with little hue contrast, separation has to come from value and texture.
- **Split-complementary** — the base hue plus the two hues flanking its complement. High contrast, less tension than a straight pair, and it reads as more natural and less designed.
- **Triadic and monochromatic** — three evenly spaced hues; or one hue pushed to the extreme, where the frame is effectively monochrome and reads as graphic.

A palette is not a scheme; it is a proportion. The working rule of thumb is roughly 60% dominant hue (walls, sky, overall light), 30% supporting hues, 10% accent — the saturated note that pulls the eye. Fix saturation and value as well as hue: two films can both be "blue" and feel nothing alike.

Mood associations are real but soft and culturally variable — white means mourning in parts of East Asia, orange means prosperity in much of Asia and danger in parts of the Middle East. The near-universal associations are the physical ones: red like fire is warm, blue like water is cool. Lean on the physical, treat the cultural as a bonus, and remember that *how* you use a colour matters more than which one you pick.

## 9. How colour guides the eye and sets mood

The eye is not a camera. It is drawn, in order, by luminance contrast, then saturation, then hue contrast, then sharpness and motion. Colour is a targeting system:

- **The warmest, most saturated thing in frame wins.** If that is not your subject, you have given the shot to something else.
- **Warm advances, cool recedes.** A warm face against a cool background separates the figure without any lighting change. This is the real engine of teal and orange.
- **The eye follows the accent, not the dominant.** The 10% is what gets looked at. Spend it deliberately — a lamp, a door, a coat — and be careful about stray saturated objects in the background.
- **Value range does more than hue.** A flat, analogous frame with a clean range from near-black to near-white reads beautifully; a rich palette compressed into mid-greys reads as mush.
- **Colour is the cheapest continuity tool.** A hue change between scenes registers as a change of world, of time, or of state of mind, without a line of dialogue.
- **Breaking the palette is an event.** Once the audience has learned the film's colours, one warm lamp in a cold film, or colour draining out of a character's surroundings, lands harder than any cut.

And the corollary: a limited palette is not an aesthetic affectation, it is attention management. Unmanaged colour is noise, and noise costs you the frame.

## 10. How this maps to CGI Studio

CGI Studio sits on three.js, so the colour pipeline is the three.js one: a **linear working space** (Linear-sRGB), **ACES Filmic tone mapping** (`THREE.ACESFilmicToneMapping`) with an `exposure` multiplier, and an output pass that converts linear to **sRGB** for the canvas. Tone mapping and the output conversion are applied only when rendering to screen — a custom render target keeps the working space, which is exactly the linear-vs-display-referred split from §3.

Per-shot effects keys, and what they are actually doing:

| Key | What it is | Where it belongs |
|---|---|---|
| `exposure` | stop-based multiply before tone mapping | first — it is camera exposure |
| `contrast` | S-curve pivoting near mid-grey | after exposure |
| `gamma` | power function on mid-tones | after contrast |
| `lift` | black-point shift, white pinned | shadows |
| `gain` | white-point scale, black pinned | highlights |
| `saturation` | uniform chroma scale | after tone controls |
| `temperature` | blue↔orange axis of white balance | the cool/warm look |
| `tint` | green↔magenta axis | fixes what temperature cannot |
| `lutOn` / `lutStrength` | enable and blend a 3D LUT | last, on the graded image |
| `bloom` / `halation` | glow and red highlight bleed | before tone mapping, on linear HDR |

Specific guidance:

- **`temperature` and `tint` are the two-axis white-balance pair from §2.** Temperature alone cannot fix a green LED cast; that is what tint is for. Both should be small — a couple of hundred kelvin of equivalent shift reads clearly, and beyond that skin goes wrong.
- **`lutOn` / `lutStrength` is the mix from §6.** Strength interpolates between ungraded and graded, so 100% is the LUT verbatim and 50% is half the original image. The shipped `daylight_grade.cube` is a creative daylight look: treat it as the *look* stage, not a conversion, and audition it between roughly 0.3 and 0.7 rather than pinning it at 1.0. If a shot is already warm or cool in the key light, pull strength down before pulling temperature against it — otherwise the two fight and the image goes muddy.
- **Order matters and the order above is the safe one.** Exposure → contrast/gamma/lift/gain → saturation → temperature/tint → LUT. A LUT applied before white balance bakes the cast in.
- **`bloom` and `halation` want linear HDR input, before tone mapping.** After the output transform every pixel is a 0–1 display value, so a brightness threshold finds nothing and a threshold low enough to catch something will also catch white walls. `UnrealBloomPass` takes `(resolution, strength, radius, threshold)`; a threshold at or near 1.0 means only genuinely HDR pixels glow. `radius` widens the glow, `strength` scales it, and the pass requires tone mapping to be enabled on the renderer. Halation, per §6, should be the narrower, redder, threshold-gated sibling — if one control is doing both jobs, expect a choice between a clean sky and a glowing streetlamp.
- **Banding is a real risk in CGI.** Synthetic gradients (sky domes, fog, glows) have no grain to hide their steps, and a 3D LUT lookup plus a strong contrast curve multiplies the problem. Keep the working buffer at half-float, grade before quantising, and treat grain or dither as a finishing step, not a texture.
- **Middle grey is your calibration point.** In a linear working space, 0.18 is middle grey. Set exposure so a neutral surface lands there and the ACES view transform will render it as a believable mid-tone. If you find yourself compensating with contrast for a bad exposure, fix the exposure.

## Ten rules worth memorising

1. Render in linear, deliver in display-referred; never mix the two in one operation.
2. Middle grey is 0.18 — expose to it and the rest of the pipeline behaves.
3. Colour temperature is the light; white balance is the camera. They move in opposite directions.
4. Kelvin is not linear — use mireds to compare or match sources.
5. sRGB and Rec.709 share primaries and differ in transfer; "P3" alone names three spaces. Name both gamut and transfer.
6. Grade in more precision than you deliver; banding you create cannot be recovered later.
7. Tone mapping is a viewing transform, not a look. Looks go on top of it.
8. Lift moves blacks, gain moves whites, gamma moves the middle. Curves are the tool for one specific point on the ramp.
9. A LUT answers one question — this colour in, what colour out. It knows nothing about your exposure, and its strength is a blend, not a scale.
10. The eye goes to the brightest, most saturated, warmest thing in frame. If that is not your subject, you have lit or graded the wrong thing.

## Sources

- *Cinematic Color: From Your Monitor to the Big Screen* — Jeremy Selan, VES Technology Committee White Paper, 2012. https://www.cgw.com/documents/WHITEPAPERS/VESCinematicColor.pdf · *What is ACES 2?* and *Output Transforms* — ACES Documentation, AMPAS, 2025. https://docs.acescentral.com/background/about-aces-2/ · https://docs.acescentral.com/system-components/output-transforms/ · *Academy Launches the Next Chapter of ACES with the ASWF* — Academy Press Office, 6 Aug 2025. https://press.oscars.org/news/academy-motion-picture-arts-and-sciences-launches-next-chapter-aces-academy-software · *CHANGELOG — ACES 2.0* — ampas/aces-core. https://github.com/ampas/aces-core/blob/master/CHANGELOG.md
- *BT.709 vs. sRGB: What's the Difference?* — Image Engineering. https://www.image-engineering.de/en/resources/tech-notes/color-spaces · *RGB color space*, *HSL and HSV*, *ASC CDL* — Wikipedia. https://en.wikipedia.org/wiki/RGB_color_space · https://en.wikipedia.org/wiki/HSL_and_HSV · https://en.wikipedia.org/wiki/ASC_CDL · *Color Spaces and Transfer Functions* — Digital Intermediates and VFX for Modern Independent Film Production. https://divfx.tashitrieu.com/wiki/color/
- *Y'CbCr color space* — Stanford CS348K lecture notes, 2021. https://gfxcourses.stanford.edu/cs348k/spring21content/media/videocompression/12_videocompression.pdf · *Video Coding, Part II of Fundamentals of Source and Video Coding* — H. Schwarz and T. Wiegand. https://www.inf.fu-berlin.de/lehre/SS26/ImageVideoCoding/extra/VBpart2.pdf
- *Bit depth and banding* — encoding.info. https://encoding.info/bit-depth-and-banding.html · *10-Bit Video Explained: Banding, Dithering, and HDR* — whyitlookslikethat.com. https://whyitlookslikethat.com/articles/tv-bit-depth-8-bit-vs-10-bit-banding-hdr · *Color Banding and Dithering Explained* — DeepRaster. https://deepraster.com/articles/color-banding-and-dithering-explained/
- *An in-depth look at ASC-CDL based color controls* — Pomfort, 2019. https://pomfort.com/article/an-in-depth-look-at-asc-cdl-based-color-controls/ · *What's In a Name?* — Alexis Van Hurkman, ProVideo Coalition, 2013. https://www.provideocoalition.com/whats-in-a-name/
- *Cube LUT Specification 1.0* — Adobe. https://kono.phpage.fr/images/a/a1/Adobe-cube-lut-specification-1.0.pdf · *What is a LUT? 1D vs 3D, .cube files and log input* — lut.openanthropic.com. https://lut.openanthropic.com/en/guides/what-is-lut · *How to Use .cube LUTs Without Ruining the Image* — PN Scripts. https://blog.pnscripts.com/how-to-use-cube-luts-without-ruining-the-image
- *Motion Picture Film Processing Techniques (skip bleach / ENR)* — Eastman Kodak Company. https://www.kodak.com/en/motion/page/processing-techniques/ · *About Bleach Bypass* — Finalcolor. https://www.finalcolor.com/bleach-bypass · *How Digital Color Grading Gave Modern Movies Their Teal and Orange Look* — Spettacolo Film. https://spettacolofilm.com/post/how-digital-color-grading-gave-modern-movies-their-teal-and-orange-look/
- *5 Common Film Color Schemes* — CineD, 2015. https://www.cined.com/film-color-schemes-cinematic-color-design/ · *Colour Schemes* — Neil Oseman, 2018. https://neiloseman.com/colour-schemes/ · *Colour theory in film* — Raindance, 2023. https://raindance.org/colour-theory-in-film-how-to-create-a-colour-palette-for-your-film/ · *Chapter 2: Color Theory* — Chris Brejon, CG Cinematography. https://chrisbrejon.com/cg-cinematography/chapter-2-color-theory/
- *Color temperature, gels and color quality on set* (CINE-220 Lesson 6) and *Dusk, magic hour and continuity of light* (CINE-221 Lesson 9) — HSM University. https://hsmuniversity.org/us/course/cine-220-lighting-for-the-moving-image-i/lesson-6-color-temperature-gels-and-color-quality · https://www.hsmuniversity.org/us/course/cine-221-lighting-ii-motivated-and-naturalistic-lighting/lesson-9-dusk-magic-hour-and-continuity-of-light · *Everything you ever need to know about white balance* — RedShark News, 2022. https://www.redsharknews.com/everything-you-ever-need-to-know-about-white-balance
- *Halation is not bloom* — Andrew Detwiler. https://andrewdetwiler.com/sdf/notes/halation/ · *Bloom — how it works* and *Halation in Dehancer* — Dehancer. https://www.dehancer.com/learn/articles/bloom-how-it-works · https://www.dehancer.com/learn/articles/halation-in-dehancer · *Color adjustments and black and white* (PHOT-202 Lesson 4) — HSM University. https://www.hsmuniversity.org/us/course/phot-202-digital-darkroom-and-retouching/lesson-4-color-adjustments-and-black-and-white · *Introducing Color Grading* — Adobe Blog, 2020. https://blog.adobe.com/en/publish/2020/10/20/introducing-color-grading
- *Color Management* — three.js manual. https://threejs.org/manual/pages/color-management.html · *WebGLRenderer*, *UnrealBloomPass*, *OutputPass* — three.js documentation. https://threejs.org/docs/pages/WebGLRenderer.html · https://threejs.org/docs/pages/UnrealBloomPass.html · https://threejs.org/docs/pages/OutputPass.html
