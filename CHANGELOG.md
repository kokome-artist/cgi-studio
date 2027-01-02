# Changelog — CGI Studio

All notable changes to `index.html` and its docs. The current release is **v34.0** (the page
stamps `v34.0 · 2027-01-02`; `CGI.version` and `CGI.state().version` both read `34.0`).

Counts at v34.0: **186** `setFx` keys, **82** methods on `window.CGI`, **35** keyable
parameters, **21** SFX generators. `CGI.describe()` returns that schema at runtime and is
authoritative; `AGENTS.md` is the written contract. This file only summarises how the
surface got there.

---

## v39.0 — editing lab + emotion engine v3

A second toolchain next to the browser editor: a news-Shorts pipeline, and a faster acting
layer to feed it.

- **`tools/editing_lab.py`** — script.json → plan → captions.ass → acted voice → mp4.
  1080×1920, host band on top (cropped to 1020 px), footage band below (900 px), caption
  sticker on the seam, one beat per ffmpeg pass then concat (a single concat filtergraph
  needs gigabytes and dies in a small container). `check` lints a script against the
  format: 35-58 s, hook inside 3.5 s, a meme cutaway, no beat over 9 s.
- **`docs/EDITING_LAB.md`** — the format, measured off the ExtraOrdinary channel
  (@ExtraOrdinaryNeuz, 356K subs, ~163 Shorts per 28 days, median 0:46): what he posts,
  what performs (absurd India stories, 100-460K) and what does not (earnestly explained
  geopolitics, 4K).
- **`tools/lab/meme_bank.json`** — 177 dated meme cutaways in 10 groups (138 green /
  39 amber), each with `use_when`, the Hinglish line that lands it and a risk flag.
- **`tools/lab/script_templates.json`** — 10 news categories, each with 5 hook patterns,
  a 7-beat skeleton and a sample script that passes the lint (`editing_lab.py new <cat>`).
- **`tests/emotion_lab_test.py`** — round-trip, all 36 presets run, recipe stages resolve,
  arc length, lab lint, bank integrity, templates pass.
- **emotion engine v3** — vectorised STFT/ISTFT (exact edges, 1.8e-7 round-trip), FFT
  filters on a 5-smooth length, cached reference formant envelope, wav read without
  ffmpeg. `scream` 139→32 ms, `cry` 197→47 ms, `angry` 77→20 ms.
- **Recipe presets** — `tools/emotion_presets.json`: a preset is a list of stages, so a
  new emotion is JSON, not a code branch. 18 recipes on top of the 18 code presets (36 in
  `--list`): hype, newsread, deadpan, mock, panic, bhai, conspiracy, meme, hype_peak,
  newsread_fast, deadpan_sarcasm, mock_question, shock_gasp, conspiracy_low, bhai_swagger,
  meme_chipmunk, crowd_hype, whisper_reveal — each measured on a test line (duration
  ratio, centroid shift) in its own `note`.
- **`--arc A:B`** (intensity ramps across the line), **`--batch/--jobs`** (a folder in
  parallel), **`--profile`** (per-stage milliseconds).

## v34.0 — the world, light and physics pass

186 fx keys, 35 keyable.

**World** (all procedural — see `docs/WORLD.md`): stone-paved ground (canvas paving map +
bump), a two-step dais with a rune ring and bronze studs, 8 fluted pillars with bands and
banner crests, 4 tripod lathe braziers with coals, flame planes, a shadow-casting point
light and an additive light shaft each, 4 rune obelisks, an arch gate with a glowing
portal, 14 displaced boulders, a 1024×512 sky canvas with 900 stars and a moon, a cool moon
light, dust motes and rising embers.

**Shadows / light**: new keys `t3dShadows`, `t3dFog`, `t3dVol`, `t3dMoon`. Key light 2048,
two brazier point lights 1024 with `normalBias`, a shadow toggle and a fog-density control.

**Physics**: static cannon-es colliders for the dais, pillars, braziers, obelisks, arch and
boulders; `physRestitution` wired to `world.defaultContactMaterial`; solver 14 iterations,
`allowSleep`; crates spawn on the dais top with seeded RNG, damping and sleep;
`world.step(1/120, dt, 8)`; the kinematic character collider now carries a real velocity.

**Docs**: new `docs/AI_PLAYBOOK.md`, `docs/COOKBOOK.md`, `docs/WORLD.md`, `examples/shot.js`
and a new AI-first `README.md`.

## v33.0 — realism and physics pass

182 fx keys, 31 keyable.

1. **Reflections** — a three.js `Reflector` plane 1 mm above the dais top (alpha-blended over
   the stone by `t3dRefl`, custom shader uniform `uStrength`), `t3dReflRes` render-target
   size, `t3dWet` lowering the stone roughness, `t3dEnv` scaling `envMapIntensity` on the
   stone, bronze, ground, gold, suit and human materials, and a cool fill light. Materials
   upgraded: bronze → `MeshPhysicalMaterial` with clearcoat, gold/suit clearcoat raised,
   stone/ground glossier so the braziers reflect.
2. **Human detail** — `models/human.glb` (now 5.1 MB) carries a skin normal map, skin
   roughness map, cloth roughness map and a `KHR_materials_clearcoat` eye cornea; the loader
   sets per-material `envMapIntensity`/`normalScale`; a soft contact-shadow decal grounds the
   feet on the mirror. Shipped defaults: `t3dRefl` 0.45, `t3dEnv` 0.9.
3. **Physics** — `chRagdoll` turns the human into a cannon-es ragdoll (15 bodies, 14
   cone-twist joints, a static plane at the dais top y = 0.22, pelvis-driven); API
   `CGI.ragdoll(on)`, `CGI.ragdollBlast(x, y, z, power)`, `CGI.ragdollInfo()`;
   `state().human.ragdoll` reports it.
4. **Fixes** — the human clip pose is now a pure function of `t`
   (`action.time = t * t3dClipSpeed`, manual 0.28 s weight fade) so scrubbing and offline
   frames are deterministic; `coreLight` moved out of the hidden robot group and dimmed to a
   rim when the human is shown; the physics collider follows the visible character; the GLB
   is prefetched so the robot never flashes; presets/Reset keep `chReal` and `chRagdoll`;
   `chReal` is no longer keyable.

## v32.0 — the real human

177 fx keys, 28 keyable.

The three.js character is a **real human** by default (`fx.chReal` = 1): `models/human.glb`
— MakeHuman CC0 hm08 base mesh with skin, eyes, brows, lashes, teeth, short hair, shirt,
jeans and shoes (9 textures), a 53-bone MakeHuman game_engine skeleton with MPFB weights,
and four clips `idle`, `walk`, `run`, `fly` that follow `t3dAnim` (0/1/2/3) with a 0.28 s
crossfade. `chReal` = 0 brings the old primitive robot back. `state().human` reports
`{on, want, ready, ragdoll, clips}`.

## v31.2 — physicsClear and docs

`physicsClear()` removes every cannon-es rigid body and its mesh (a clean dais for renders);
with `physicsSet({physOn: 0})` nothing falls afterwards.

## v31.1 — keyframed three.js fx

`renderThree()` now reads the effective (keyframed) fx, so the three.js camera orbit
(`t3dYaw` / `t3dPitch` / `t3dDist`), key light, character height, animation mode and
colours can be animated with `setKey` like any other parameter — 8 new keyable params
(`t3dYaw`, `t3dPitch`, `t3dDist`, `t3dHeight`, `t3dSpin`, `t3dLight`, `t3dAnim`,
`t3dOpacity`). `t3dSpin` multiplies absolute time (`rotation.y = t * spin`), so key it only
while it is constant or accept the jump.

## v31.0 — Sound FX Studio, realism VFX, API fixes

176 fx keys, 27 keyable at that point.

- **Sound FX Studio**: new pure-JS `CGISfx` engine with 21 procedural generators, a cue list
  (`audioCues`), 11 `sfx*` API methods, the `sfxOn` / `sfxMaster` / `sfxClip` fx keys, SFX
  muxed into `exportVideo()`, and `audio.wav` + `cues.json` added to the `exportFrames()` zip.
- **Realism VFX**: `sharpen`, `halation`, `streak` (anamorphic), `rays` (light shafts) and
  `trail` (motion feedback) — all keyable — plus three.js upgrades (ACES tone mapping, PMREM
  environment, shadows, fog, sky dome, embers, bump maps) and the new `3D Scene (three.js)`,
  `Physics (cannon-es)` and `Paint brush` control groups.
- **API fixes**: `setFx` coerces/clamps and takes an object (`{ok, applied, errors}`);
  `renderAt` is async and freezes; `loadMedia` / `loadLayer` / `addClip` / `exportCharacter`
  / `makerExport` return Promises; `state()` reports far more; `saveProject()` is now
  `{v:2, …}` and carries the cues, captions and range; `applyPreset` / Reset restore
  `DEFAULT_FX` instead of zeroing keys (so `speed` no longer becomes 0).
- **New methods**: `describe`, `freeze`, `getTime`, `setOutput`, `setPreviewScale`,
  `setEngine`, `setClipTrim`, `physicsSet`, `lastExport`, and the `sfx*` family.
- **Corrections**: `charPreset` is 0-based (0 Custom, 1 Hero, 2 Spider-Man, 3 Venom,
  4 Iron Armour); `exportFrames()` defaults to JPEG, not PNG; `renderAt(t)` does seek the
  media; the `setFx` key list is complete.
