# The VFX pipeline and compositing
A shot is not one picture. It is a stack of pictures that have to agree with each other about where the camera was, where the light came from, and what glass the lens was made of. This chapter walks the production path, then the craft of making the stack invisible.
## 1. The shot pipeline
The order is not arbitrary. Every stage depends on the accuracy of the one before it, and a mistake made early is paid for by every artist downstream.

1. **Breakdown and previs.** The script is broken into shots, each costed and scoped. Rough animated previs fixes camera moves and timing before anyone spends money on set.
2. **Turnover.** Editorial hands over the chosen takes with frame ranges, handles (extra frames either side of the cut) and notes. Handles exist so comp can work past the edit point.
3. **Plate prep.** Plates are conformed, colour-managed into the working space, stabilised, undistorted, degrained where needed. Paint removes wires, rigs, tracking markers, harnesses. Prep is unglamorous and decisive: sloppy prep becomes expensive comp on every frame of every shot.
4. **Roto and key.** Mattes are produced — hand-drawn (roto) or extracted from a colour (key) — for anything that must be isolated, occluded or held out.
5. **Matchmove / layout.** The real camera's motion is reconstructed in 3D, set geometry roughed in, CG placed in the scene. Solves are signed off before animation, because anything built on a wrong camera has to be rebuilt.
6. **Asset build, animation, FX.** Model, texture, lookdev, rig, animate; simulate fire, smoke, water, cloth, destruction, crowds.
7. **Lighting and render.** CG is lit to match the plate and rendered into many separate passes.
8. **Compositing.** Plate, roto, CG, elements and effect passes are assembled, then graded, lensed and grained. Comp is where the shot is finally judged.
9. **Review and delivery.** Defined review rounds, versioned shots, notes in a tracker. Delivery follows the show spec exactly: resolution, colour space, codec, naming, handles.
10. **Grade.** The approved shot goes to the colourist carrying matte channels (the CG element, the holdout, the effect) so the final grade can still treat layers differently.

The useful mental model: the pipeline is a relay of measurements, not of pictures. Lens data, scale, frame range, colour space and camera solve travel further than any image does.
## 2. Roles
- **VFX Supervisor.** Creative and administrative head of the effects work. Does the breakdown and budget, decides methodology, sits on set to protect the shots, and bridges the director and the artists. A studio-side supervisor owns the work inside one vendor; a production-side supervisor owns the show across vendors.
- **Compositor.** Builds the final image: keys, roto cleanup, colour match, light wrap, grain, lens effects, final QC. Needs a working understanding of photography, not just software.
- **Matchmover.** Reconstructs the camera — focal length, position, orientation, per-frame movement, lens distortion. Also object tracks (attach CG to a moving prop) and rough geometry reconstruction for occlusion and lighting reference. Entry-level, precision-critical.
- **Technical Director (TD).** Turns creative technique into process: tools, scripts, automation, pipeline glue. Every department has its own flavour — lighting TD, FX TD, rigging TD, pipeline TD.
- **Lighter.** Sets up CG lights and shaders so the render matches the plate's lighting, and publishes the passes comp will need.
- **Roto / paint artist.** Produces and cleans mattes. Often the first real look at every frame.
- **FX artist.** Simulates the physics: fire, smoke, water, destruction, debris, cloth.
## 3. Keying and mattes
A **matte** is a grayscale image saying how much of each pixel is visible. A **key** is a matte extracted automatically from colour; **roto** is a matte drawn by hand.

A good keyer compares each pixel to the screen — a single **screen colour**, or, for a locked-off camera, a **clean plate** of the empty screen, which cancels uneven lighting and shadows that a single colour cannot. A colour-difference key outputs opaque on the subject, transparent on the screen, and partly transparent on hair, motion blur and glass.

Two different greens need two different fixes. **Transparency**: on a fine hair or a blurred edge, part of the pixel is the screen; that green belongs to the background and the key should remove it. **Spill**: light bouncing off the screen onto the subject — a green rim on a shoulder, green in blonde hair. Those pixels are fully opaque; the key cannot help them. That is what despill is for.

The classic despill is one line: green is not allowed above a limit built from red and blue, `g' = min(g, L(r, b))`. Choosing the limit is the whole dilemma — `min(r,b)` cleans everything and ruins yellows and skin; `max(r,b)` is safe on yellows and leaves spill behind; the average `(r+b)/2` is the usual starting compromise. Removing green also removes light (green is about 71.5% of luminance), so despilled edges go dull: add the removed luminance back as neutral grey, or better, tinted with a blurred copy of the new background so the edge picks up its colour.

Order matters: key first, then despill the plate the key will cut out — never despill the finished comp, or the new background gets hit too. Check the comp with saturation pushed up; leftover green jumps out. Soften every matte edge slightly: razor-sharp matte lines read as "cut out" even when the key is otherwise perfect.
## 4. Rotoscoping
Roto is edge work, and its enemy has a name: **chatter** — a matte edge that buzzes frame to frame.

- **Start on the hardest frame** — the one where the subject is closest and most detailed. Draw the spline there and work outward; adding points later disturbs every keyframe already set.
- **Segment the subject.** Upper arm, forearm, hand. Overlap the shapes so no matte holes appear. If the shape genuinely changes character, hand over to a new spline instead of fighting one.
- **Few control points, few keyframes.** Put points on real features (a knuckle, a lapel corner) and keep each point on the same feature throughout. Keyframe at the extremes, then fill in where the spline deviates most.
- **Transform before you edit.** Move, rotate and scale the whole shape before nudging individual points; it prevents boiling.
- **Be consistent, not accurate.** A spline one pixel inside the edge at the start and one pixel inside at the end is fine — comp can dilate or erode. Inconsistent is not.
- **Use the tracker.** Point and planar tracking let you animate a spline with far fewer keys.
- **Track the soft edge.** For motion-blurred or defocused edges, lay the spline on the midpoint between fully opaque and fully transparent and let the tool generate the blur.
- **Soften.** Almost no real matte edge is razor sharp. Blur the matte slightly; garbage mattes need a lot.
## 5. Camera tracking / matchmoving
The goal: rebuild a virtual camera whose position, orientation, focal length and frame-by-frame motion match the real one, so CG sits in the same perspective.

Workflow in a tracking package (3DEqualizer, PFTrack, SynthEyes, or Nuke's CameraTracker): mask out anything that moves independently or would confuse the solver → set focal length and film back from the camera report or survey → track many features across the shot → solve → clean bad tracks in the deviation browser → add lens distortion → orient and scale the scene to a known ground plane → bake and export.

What gets handed on is a **package**, not a camera: the animated camera, film back and plate resolution, the point cloud, any helper geometry (ground plane, proxies), the distortion model in the form the comp tool needs, a frame range on the shot's convention, and a note listing scale source, known limitations and problem frames.

Two rules cause most of the pain when ignored. Track in undistorted space and deliver distorted: undistort the plate for tracking and paint, then apply lens distortion to the CG at the end so the CG inherits the plate's geometry. The default direction is distort the CG to match the plate, not the reverse. And solve before animation: occlusion, shadows and light direction all inherit the solve's errors.
## 6. Colour matching CG to a plate
Do it in a fixed order, because each step changes what the next one sees.

1. **Black level first.** Photographed images rarely reach true black. Sample a fully shadowed area of the plate, read its RGB (something like 30/29/32), and never let your CG go darker. An ambient light tinted to the shadow cast is the clean way to lift the CG floor.
2. **Overall balance.** Find something near-white in direct light; its tint is your key light's colour. A grey card, chrome ball or white painted metal in the plate is ground truth.
3. **Contrast.** Match the ratio between light and shade — that is what makes two images look like the same exposure.
4. **Highlights.** No CG highlight should be brighter than the brightest highlight in the plate.
5. **Saturation and tint last**, in small moves.

Where a grade is needed in comp, prefer dividing out albedo: diffuse light is albedo × arriving light, so grading the light separately lets every material react correctly. Then test the rebuild — add the lighting passes back together, subtract from the beauty, and check the difference is black. A glow in the difference means a missing pass.
## 7. Light matching
Four properties, in the order you should solve them.

- **Direction.** Read it from existing shadows in the plate. Get it wrong and the shot looks wrong even to viewers who cannot say why; changing apparent light direction later is close to impossible. A CG aircraft added to a backplate takes its key angle from the shadow of a real fountain in the plate.
- **Colour.** From the tint of a neutral in direct light. Shadows take the colour of sky or bounce, not of the key — a slightly blue ambient is normal.
- **Intensity.** Reverse-engineer it: render a known material (18% grey, a white card), compare to the plate, and treat the difference as your light. Establish the ambient or IBL dome first, then calibrate key lights from most dominant to least.
- **Softness.** Shadow edge softness tells you source size. Hard shadows mean a small source, broad soft shadows a large or diffused one. Match the shadow and the penumbra, not just the dark patch.

Fill light has no rule of thumb beyond this: it represents bounce, so it is generally the colour of the ground or walls and comes from roughly the opposite side to the key. Keep adding until the light-to-shade ratio resembles the plate. Also match the black level and the highlight ceiling (§6), and remember CG lighting is additive in comp but multiplicative against diffuse at render time — that asymmetry is why a "correct" light can still composite wrong.
## 8. Lens matching
A render is perfectly sharp, perfectly clean and perfectly distortion-free. No camera is. This is usually the single biggest tell.

- **Focal length / field of view.** From the camera report. A wrong FOV shows up as CG that never quite tracks the plate's perspective or parallax.
- **Defocus.** One plane is in focus; everything else is progressively softer. Judge by finding something in the plate at the same depth and comparing edge sharpness at 200%. Defocus is not a Gaussian blur — real out-of-focus highlights become discs or polygons the shape of the aperture, so use a defocus tool with an aperture shape. For a rack focus, find the sharpest frame of the plate, measure how far a highlight spreads on the softest frame, and key your defocus to that spread.
- **Distortion.** Wide lenses bend straight lines. Undistort the plate, comp, redistort; or apply a matching distortion to the insert alone. Near the frame centre nobody notices; at the edges a straight CG edge in a curved plate is obvious.
- **Chromatic aberration.** Red and blue land slightly apart, so high-contrast edges — dark silhouette against bright sky, metal edges — show cyan/magenta or red/blue fringing, worst at the corners. Offset R and B radially by a fraction of a pixel, scaled by distance from centre. Subtle; too much looks like a broken phone panorama.
- **Vignette.** Off-axis light is shaded by the lens barrel, so corners go darker. Match strength, shape (round vs anamorphic oval), how early it starts from centre, and whether it is pure exposure loss or also a slight desaturation. Check by exposing up the comp — corner mismatch becomes obvious.
- **Bloom / halation.** Bright sources bleed a soft glow; halation is the red-orange bleed from light bouncing off the film base. If the plate has it, CG highlights without it look pasted. Threshold matters: a night shot needs a low bloom threshold to show any at all.
- **Diffusion.** If the plate was shot through a pro-mist or similar filter, clinical-sharp CG will never sit. Match with mild glow, slight global softening, or a dedicated diffusion tool.
- **Grain.** Match amplitude, size and channel balance. Shot noise scales with the square root of the signal, so uniform noise looks wrong. The most accurate method is not to synthesise it: take a flat featureless patch of plate, subtract a heavily blurred copy of itself, and you have the plate's real grain as a signed difference to add to your insert.

**Order of operations** — a defensible default; departures should be deliberate: (1) key or roto, build the matte → (2) despill → (3) colour match: black, balance, contrast → (4) defocus to match depth → (5) light wrap → (6) motion blur → (7) lens distortion → (8) grain. Grain and distortion are last because they are properties of the camera, and the camera is the outermost thing in the chain. Anything applied after them is, physically, happening inside the lens.
## 9. Integration tricks
- **Light wrap.** Light from a bright background spills around the edge of a foreground subject. Blur the background, cut it with a blurred matte, keep what falls inside the subject, add it back. Use it sparingly: exaggerated wrap gives ghost-like fuzzy edges and is a common way to paper over a bad matte. Apply it to the foreground element before the merge, not after.
- **Edge blend.** A thin edge matte (from an edge-detect filter) used to slightly blur the composite edge, so a little background bleeds through. Keep it thin or the object goes transparent.
- **Contact shadow.** The dark core where an object touches or nearly touches a surface. Without it, CG floats. AO is ideal for contact and proximity shadows because it is independent of the actual lights: multiply the background by the AO pass. A separate shadow matte from the real lighting then supplies the correct softness.
- **Proximity occlusion.** The very soft, very subtle darkening of a wider area under a walking actor. Almost imperceptible; it does a great deal of work.
- **Atmosphere.** Aerial perspective: distant things lose contrast, take the atmosphere's colour and go slightly diffuse. Do it with the Z depth pass or by eye. Lift the low end toward the horizon colour (humidity sits low) and never brighten the highlights — clean air leaves highlights intact. A blurred copy of the sky screened (not added) over the comp is the classic cheap move, because screen protects the top range.
- **Motion blur.** Blur length ≈ image-plane speed × open time. A 180° shutter at 24 fps means 1/48 s; matching "180°" is not enough if your CG subject's on-screen velocity differs from the plate's. Do it in the renderer. Motion vectors plus a 2D vector blur are a cheap approximation and fail on rotation, movement toward or away from camera, deformation and occlusion. Note that 2D vector blur leaves the original object area fully opaque, so fast objects read slightly more solid than a true 3D shutter integration.
- **Atmospheric elements, composited correctly.** Fog and smoke are particles, not light: they occlude, they do not add. Screen or Add a fog element and you blow out the plate. Instead use the fog element's luminance as a matte over a solid sampled from the horizon colour, and compound-blur the plate behind it. Fire, lasers, flares and sparks are light — those do get Add or Screen.
- **Interactive light.** A fireball must light the actors and the set. Render or shoot a separate lighting pass and add it over the plate.
## 10. The classic VFX breakdown
**Fire and explosions.** Build in layers and separate them: fireball or core (brightest element), smoke or plume (the volumetric body), debris (shrapnel, dust, chunks), a shockwave or heat layer, and the light the explosion throws onto actors and set. Each renders as its own pass so timing can be retimed in comp — a common practice is rendering every explosion, its lights and its reflections separately precisely so timing can be tweaked downstream. Fire dissipates as it burns; smoke lingers. High-speed practical fire plates shot against black screen over a clean plate and carry a natural interactive lighting pass for free.

**Debris.** Rigid-body simulation with pre-assigned velocity and angular velocity so it can be art-directed. Fracture in levels: big pieces first, secondary fractures next, then particles emitted from the inside faces of the fractured pieces to instance debris and seed dust.

**Smoke and dust.** Volume simulation, where the bounding box is the cost — align emitters to axes and simulate trails one at a time at higher resolution rather than all at once. In comp, a rolling curtain of dust is often dozens of separate elements layered and retimed.

**Water.** The hard part is coupling: the breaking object drives the water, and the water then decides where the debris settles. Chicken and egg, solved iteratively.

**Destruction.** Match the fracture pattern to the material (glass shards, splintered wood, rubble), add a ground shadow pass, and give fragments depth and ID passes so focus and lighting can be adjusted per piece in comp. A trick for glass: run noise through an edge detect and add the result as glints.
## 11. Render passes
Passes come in two families, and keeping them apart is the first best practice.

**Lighting (beauty) passes** are slices of the light: diffuse direct, diffuse indirect, specular, reflection, refraction, emission, coat, subsurface, volume. Added together they equal the beauty. Rebuild them, subtract from the beauty, and the difference should be black — that is the proof nothing is missing. Watch the renderer's convention: in Arnold, V-Ray and Redshift the main diffuse passes already include surface colour, so you just add; in Cycles the diffuse passes are pure light and must be multiplied by the Diffuse Color pass first. Getting this wrong gives a grey or doubly saturated rebuild.

**Data (utility) passes** are not light at all. Never add them into the picture; use them to make decisions.

| Pass | Holds | Used for |
|---|---|---|
| Beauty (RGB) | the finished render | the picture |
| Depth / Z | distance from camera | depth of field, fog, depth merges |
| Normals (N) | surface direction as XYZ | relighting: dot with a light direction for new diffuse |
| Position (P) | world XYZ per pixel | 3D masks that stick to geometry as the camera moves |
| Motion vectors | screen-space pixel offset | vector blur |
| Ambient occlusion | proximity darkening | contact and proximity shadows, independent of lights |
| Shadow / shadow matte | where light is blocked | masking a shadow grade on the plate |
| Emission / volume | glow, volumetric contribution | adding light-emitting or volumetric elements |
| ID / crypto matte | which object is which | per-object mattes without roto |

Know your depth convention — some renderers write true distance, others write 1/Z where far is zero. Unpremultiply data layers before using them for math, and never put them through a view transform or a grade.

**Cryptomatte** (Friedman and Jones, 2015) stores, per pixel, a list of object IDs with how much of the pixel each covers. The matte is therefore soft at edges, works through motion blur and transparency, and lets you click any object in the scene. Request it by object, material and asset, and it removes most roto requests for CG. Old flat ID passes are all-or-nothing at every edge and leave a jagged line through a grade.

Passes travel in one multi-channel OpenEXR: beauty in R/G/B/A, every pass as its own named layer. In comp, one Read brings in the whole file and a Shuffle pulls out the layer you want.
## 12. How this maps to CGI Studio
CGI Studio is a browser three.js VFX editor, not Nuke: there are no AOVs, no EXR layers, no separate roto department. What it has is a 2D comp stack and a set of procedural FX. The pipeline above still applies — the difference is which job each key does. (Caveat: the CGI Studio source tree was not present in this workspace, so the key names below are the ones supplied in the brief; where a key's exact parameter set matters, check `docs/lessons/03-compositing.md` in the repo.)

**Layers and blend modes.** `layers` (l2, l3, l4) are your merges, and the maths is the same as a Nuke Merge. *Over* for a cut-out element with alpha. *Add* for light-emitting things — flares, sparks, fire, rays, lasers — knowing it clips fast. *Screen* for the safer glow, since `A+B−AB` approaches white gradually and protects highlights. *Multiply* for shadows, dust and dark textures. *Overlay* for grain and texture built around mid-grey. The classic mistake is putting a black-background sparkle element on overlay: the blacks darken the whole image. If a black-background element makes your picture murky, it wants screen or add.

**chromaOn / chromaColor.** This is the key. `chromaColor` is the screen colour the keyer compares against — pick it from the actual green in the footage, not a default pure green. Uneven screen lighting is the main reason a single-colour key fails, which is the case for keying the plate in prep and letting the composite layer carry the matte. Everything in §3 holds: key first, despill the foreground only, soften the matte edge.

**maskOn / maskShape / maskFeather.** The matte. `maskShape` is the roto — a region rather than a spline network — so the rotoscoping advice compresses to: put the shape where it survives the whole shot, and let `maskFeather` do the edge softening a hand-drawn spline would have needed. Feather is also the cheap defocus: a heavily feathered mask over a background layer is a depth-of-field cheat, and a feathered mask holding a blurred copy of the background over the foreground edge is a light wrap.

**The 2D post keys** are the lens package of §8, delivered as keys you turn up and down:

- `bloom`, `halation` — highlight bleed. Threshold matters; low for night.
- `streak`, `rays`, `flare` — optical artefacts from bright sources. Additive; keep them small and directional, and only where the plate justifies them.
- `ca` — chromatic aberration. A fraction of a pixel, radially. Subtle.
- `distort` — lens distortion. Apply it to the CG element, not to the plate.
- `glitch` — a deliberate break, not a lens property. Use it as an effect, never as integration.
- `blur`, `sharpen` — the softness match. A render is too sharp; a touch of blur is usually the single biggest improvement you can make to a CG element.
- `grain` — the last step before delivery, always. Blurring grain destroys it, so grain goes after blur, distortion and the grade.
- `vignette` — corner falloff, on the whole stack, not per element.
- `letterbox` — framing and delivery, applied last with the LUT.

**fxHeat / fxShock / fxFlash / fxDebris / fxSpray.** The classic breakdown of §10, pre-packaged as single keys: the heat or shock layer, the flash core, the debris field, the spray or dust. The rule still governs: build the effect in layers and time them separately. Fire = flash core + heat/shock + smoke + debris, each on its own layer, with the light it throws added over the plate as a separate additive layer rather than baked in. `fxSpray` is a particle cloud — smoke, dust, water mist — so it occludes, it does not add. Put it on a normal or multiply blend, not add, or you will blow out the plate.

**DOF / mblur.** Depth of field and motion blur. Both belong late: after the element is placed and graded, before grain. Motion blur length follows on-screen speed, not just a slider — a fast element near camera smears far more than a distant one. Remember that a 2D motion blur leaves the element's original footprint opaque, so fast movers read a little too solid.

**LUT.** The view transform. Work in scene-referred linear and view through the LUT; do not grade through it. A LUT is an output transform — it maps working-space values to display values and bakes in a look. Applying it before your grade, or grading a LUT'd image, throws away the highlight range the render was made in. Practical rule: LUT and letterbox are the outermost operations, last in the stack, right beside grain.
## Ten rules worth memorising
1. **Prep is the shot.** A clean, undistorted, degrained, stabilised plate makes everything after it cheap. Sloppy prep costs more than any lookdev.
2. **Solve first, animate second.** Every department inherits the matchmove's errors.
3. **Distort the CG to the plate**, not the plate to the CG.
4. **Black level before colour, colour before contrast, contrast before saturation.**
5. **Key first, despill the foreground only, never the comp.** Give the removed green back as light, tinted with the new background.
6. **Edges give you away.** Soften every matte. Light wrap sparingly. A razor edge reads as pasted on, whatever else is right.
7. **Nothing floats.** Contact shadow and proximity occlusion under every CG element.
8. **The lens is the outermost thing in the chain.** Defocus, distortion, CA, vignette, bloom, grain — in that physical order, grain last.
9. **Occlude, don't add, unless it emits light.** Smoke, fog and dust occlude; fire, sparks, flares and lasers add.
10. **Renders are too clean and too sharp.** Add the plate's softness, grain and imperfections until you can no longer point at which pixels are CG.
## Sources
1. "The VFX Pipeline Explained, Stage by Stage" — Fuke's Media — https://www.fukesmedia.com/insights/vfx-pipeline-explained
2. "Visual effects in the production pipeline" (CINE-302, Lesson 1) — HSM University — https://www.hsmuniversity.org/us/course/cine-302-visual-effects-and-virtual-production/lesson-1-vfx-in-the-production-pipeline
3. "VFX Pipeline Explained: Roto, Paint, Matchmove, and Compositing" — DigiAura — https://digiaura.co.in/blog/vfx-pipeline-explained-roto-paint-matchmove-compositing/
4. "Visual Effects Roles" — City of Toronto — https://www.toronto.ca/business-economy/industry-sector-support/film/careers-training-for-the-toronto-film-industry/visual-effects-roles/
5. "Australian Screen Industry Roles: VFX, Animation & VP" — Ausfilm — https://media.ausfilm.com.au/wp-content/uploads/2023/04/Australian-Screen-Industry-Roles%5FVFX-Animation-VP%5FApr23.pdf
6. "What is a Technical Director? VFX roles explained" — Foundry — https://www.foundry.com/insights/technical-director-vfx-roles-explained
7. "The Math of Despill in Nuke: Limits, Spill Maps, Luminance and Screen Subtraction" — Andrea Geremia — https://www.andreageremia.it/tutorial_math_despill.html
8. "Color Difference Key" — Maxon (Cinema 4D documentation) — https://help.maxon.net/ag/en-us/Content/html/Modifier_image_keyer_coldifkey.html
9. "My Top 10 Roto Tips" — Conrad Olson — https://conradolson.com/my-top-10-roto-tips
10. "Professional Rotoscoping in Nuke" — Keheka — https://www.keheka.com/professional-rotoscoping-in-nuke/
11. "Camera Tracking" — Foundry Nuke documentation — https://learn.foundry.com/nuke/current/content/comp_environment/cameratracker/camera_tracking.html
12. "Export and handover" — Field Notes on Camera Tracking — https://3deplumber.eu/tracking/32-export-and-handover/
13. "Matching CG Lighting to a Plate" — Andrew Whitehurst — http://andrew-whitehurst.net/fx_light.html
14. "HDRI and Backplate Matching: CG Integration Guide" — HDRI Hub — https://www.hdri-hub.com/how-to-match-hdri-and-backplate
15. "VFX Lighting Techniques & Workflows from Framestore" — CG Spectrum — https://www.cgspectrum.com/blog/vfx-lighting-artist-workflow-tips
16. "Lensing" — CompStart — https://compstart.pro/lessons/lensing
17. "Black level, grain, focus, and the order to do them in" — addaly — https://addaly.com/learn/motion-and-audio/matching-the-plate
18. "Integrating CGI Into a Live-Action Plate" — The Rookies — https://www.therookies.co/blog/education/integrating-cgi-into-a-live-action-plates
19. "Background Reflections on Foreground Elements" (LightWrap) — Foundry Nuke documentation — https://learn.foundry.com/nuke/17.0v1/content/comp_environment/effects/bg_reflections_fg_elements.html
20. "'Inspired 3D': Compositing Techniques and Methods — Part 2" — Animation World Network — https://www.awn.com/vfxworld/inspired-3d-compositing-techniques-and-methods-part-2
21. "The 2D World — A Guide to Photorealism" — Inferno Creative Studio — https://infernocreativestudio.com/teaching/photoreal/part4-the-2d-world.html
22. "VFX Tip #3 — Compositing Fog or Mist" — Daniel Broadway — http://danielbroadway.blogspot.com/2009/01/vfx-tip-3-compositing-fog-or-mist.html
23. "Motion Blur for VFX" — CompStart — https://compstart.pro/lessons/motion-blur-for-vfx
24. "How to Integrate Explosion Simulations into Live-Action Footage" — The Rookies — https://www.therookies.co/blog/education/explosion-simulation-integrated-with-live-action-footage
25. "'Hot Fuzz': A Cop Spoof CG Investigation" — Animation World Network — https://www.awn.com/vfxworld/hot-fuzz-cop-spoof-cg-investigation
26. "Visual Effects (VFX)" — FotoKem — https://fotokem.com/vfx/
27. "Render AOVs" — CompStart — https://compstart.pro/lessons/render-aovs
28. "Render Passes & AOVs for Multi-Pass Compositing" — YounesFilm — https://younesfilm.com/blog/pull-the-render-apart
29. "Merge Operations" — Foundry Nuke documentation — https://learn.foundry.com/nuke/current/content/comp_environment/merging/merge_operations.html
30. "Screen vs Add vs Overlay: Video Blend Modes Explained" — ANFX — https://anfx.co/blog/screen-vs-add-vs-overlay-blend-modes-video-compositing/
31. "What is Color Management" — Netflix Studio Partner Hub — https://studiopartner.netflix.net/studio/branded-what-is-color-management
32. "ACES System — Overview" — ACES Documentation — https://docs.acescentral.com/background/overview/
