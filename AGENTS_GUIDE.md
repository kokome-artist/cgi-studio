# AGENTS_GUIDE.md — how to improve this repo

For an AI agent that has cloned `cgi-studio` and wants to change it — a new fx key, a new `CGI` method, a new prop in the arena, a better look. Read this before editing `index.html`.

## Read first

1. `AGENTS.md` — the API contract (186 fx keys, 82 methods, 35 keyable, 21 SFX generators); `README.md` — what
  the repo is, the repo map, the quality bar.
2. `docs/AI_PLAYBOOK.md` — shot planning, camera blocking, scoring, common mistakes; `docs/COOKBOOK.md` —
  finished shot recipes; `docs/WORLD.md` — the arena scene.
3. `index.html` — the single source of truth. `CGI.describe()` at runtime beats any doc on disagreement.
  `examples/shot.js` is the reference headless driver.

## Rules

- **Never rename, remove or re-scope an existing fx key or `CGI` method.** Shots, presets and saved projects
  (`{v:2, fx, keys, audioCues, captions, range}`) depend on them. Add new keys; keep old ones working.
- **Keep the counts in sync everywhere**: the fx-key, method, keyable and SFX-generator totals appear in
  `AGENTS.md` (intro, `describe()`, section headings, fx tables, "What changed"), `README.md` (steps, API
  lines, repo map) and `SKILL.md`. Update all in one change, and state the new counts in the version's "What
  changed" entry.
- **A new fx key needs four edits**: the `const fx = {…}` literal (its value is the default — `DEFAULT_FX` is
  a deep copy, so Reset/presets follow), the `CONTROLS` array (group, label, type, min/max/step/options — it
  builds the panel *and* `fxSchema()`, so clamping and `describe()` come free), `KF_DEFS` if keyable, and the
  tables in `AGENTS.md`.
- **Bump the version** in `index.html` (`VERSION`, the page stamp `v34.0 · date`) and add a changelog-style
  entry to `AGENTS.md` "What changed".
- **Update `docs/WORLD.md`** whenever the arena changes — new prop, moved collider, new world key, changed
  dais height. It documents every object's geometry, material and collider.
- **Keep it single-file.** `index.html` is the whole editor (plus `sfx-engine.js`). No build step, no bundler,
  no dependency beyond three.js and cannon-es (imported from the CDN); `models/*.glb` are the only binary
  assets.
- **Prefer procedural three.js**: primitives, `ctex(w, h, draw)` canvas textures, seeded randomness. No new
  image files, no external textures.
- **Determinism is a feature.** The human clip pose is a pure function of `t`, SFX noise and the world RNG are
  seeded. Keep new randomness seeded; never read wall-clock time in a render path.
- **Test before you claim it works** (recipe below); say plainly what you could not verify rather than
  inventing a number.

## Checklist — add an fx key

1. Add `key: default` to the `const fx = {…}` literal.
2. Add `{k:'key', label:'…', type, min, max, step, options}` to the matching group in `CONTROLS` (type: `range`
  / `check` / `select` / `color` / `text`). A key left out of `CONTROLS` still works via `setFx` but gets no
  panel control and no range clamping.
3. Add `{k:'key', label:'…', min, max}` to `KF_DEFS` only if it should be keyable.
4. Read it through the effective (keyframed) fx in the render path, not raw `fx`, so `setKey` animates it.
5. Add the row to the right `AGENTS.md` table, update the totals in `AGENTS.md`, `README.md` and `SKILL.md`,
  and note it in "What changed".
6. Test: `CGI.describe().fx` lists it with the right type/min/max/default; `setFx('key', v)` clamps; an out-of-
  range value is corrected, an unknown key still returns `false`.

## Checklist — add a `CGI` method

1. Add the function to the object assigned to `window.CGI` in `index.html` (methods are discovered from
  `Object.keys(this)` — no separate registry).
2. Return a plain JSON-safe value (or a Promise like `loadMedia` / `exportVideo`); push history with
  `pushHistory()` before a mutating edit.
3. Document it in the matching `AGENTS.md` group list and update the method total in `AGENTS.md`, `README.md`
  and `SKILL.md`.
4. Test: `CGI.describe().methods` contains it; call it headless and check the return value; zero console errors.

## Checklist — add a world prop

1. Build the mesh in `initThree()` inside the `// ---- arena world (v34.0)` block and `props.add(mesh)`
  (exposed as `T.props`).
2. Set `castShadow` / `receiveShadow`; shadows come from the key light (2048) and the two even-numbered brazier
  point lights (1024 each).
3. If it should block physics, push a collider spec into `worldColliders`: `{shape:'cyl', r, h, x, y, z}` or
  `{shape:'box', hx, hy, hz, x, y, z}`.
4. Use `ctex(w, h, draw)` for any canvas texture (seeded, repeat-wrapped) so the world stays deterministic.
5. Keep the triangle budget modest and share geometry/materials — the scene also runs in software WebGL (~4–5 s
  per 1280×720 frame with shadows, ~1 s 2D-only).
6. Document the prop in `docs/WORLD.md` (geometry, material, collider) and mention any new fx key that drives
  it.

## Test recipe (headless chromium)

- Serve the repo root: `python3 -m http.server 8000` (`file://` blocks `models/*.glb`), or reuse `serve()` in
  `examples/shot.js` — an ephemeral-port static server for that root.
- Drive it with **puppeteer-core** (in `node_modules` or globally) against **chromium-headless-shell**
  (`/usr/local/bin/chromium-headless-shell`, override with `CHROME_PATH`), launched `headless: 'shell'` with
  `--no-sandbox`, `--enable-unsafe-swiftshader`, `--use-gl=angle`, `--use-angle=swiftshader`, `--ignore-gpu-
  blocklist`, `--autoplay-policy=no-user-gesture-required`.
- Set **`protocolTimeout: 600000`** — a software-GL frame takes ~4–5 s and the default protocol timeout fires
  mid-render.
- Wait for the surface: `page.waitForFunction(() => window.CGI && CGI.state().three)`.
- Read the schema first: `CGI.describe()` (fx / methods / keyable / sfx / counts) and `CGI.state()` (version,
  three, physics, model, human `{on, want, ready, ragdoll, clips}`, hasVideo, outW/outH, fps, engine, seqFmt,
  sfx). For 3D, poll `state().human.ready`.
- Exercise the change, then check a frame: `await CGI.renderAt(t)` (**async**, seeks, draws and leaves the
  loop frozen), `CGI.snapshot()`, `CGI.freeze(false)` at the end.
- Assert **zero console errors** and zero failed requests (`page.on('pageerror')` plus
  `page.on('requestfailed')`); a missing `models/*.glb` fetch or a blocked CDN is a failure.
- Fast loop: 8–12 fps, `CGI.setOutput(1280, 720)`, `t3dReflRes: 256`, lower `setPreviewScale` while iterating;
  `node examples/shot.js` is the frame-accurate path.

## Quality bar

A change is not done until, checked with code rather than by eye:
- **Exact frame count** — `round(duration × fps)` frames, no gaps, no duplicates.
- **Exact duration and fps** — matches `CGI.getRange()` to within one frame.
- **No black or near-black frames** — mean luma above zero, not byte-identical to the previous frame (usually
  an un-awaited `renderAt`, no media loaded, or `t3dOn` still 0).
- **Audio present and levelled** — SFX mix and clip audio both there; state your loudness target;
  `CGI.lastExport()` reports the audio you expect.
- **No console errors**; `CGI.state().audioError` empty; `errors` empty from the last `CGI.setFx({…})`.
- **Deterministic re-render** — same input, identical output (reset physics bodies between takes; key
  `t3dSpin` only while constant).
- **Reproducible from a script** — the shot lives in a file you can re-run, not in clicks.
