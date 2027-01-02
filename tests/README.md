# tests/ — headless regression suite for CGI Studio

`tests/run.js` is a single, self-contained Node script that loads `index.html` in
headless Chromium and asserts the things a v34 bump is most likely to break: the
`window.CGI` contract, the `describe()` counts, the new v34 fx defaults, that a 2D
frame and a 3D frame both really draw, that `models/human.glb` loads, the physics
lifecycle, frame determinism, the export surface, and the SFX → WAV path.

It starts its own static HTTP server over the repo root, so there is nothing to
launch by hand and no test fixtures to install.

## Run it

```bash
# from the repo root
node tests/run.js
```

Exit code is `0` when every check passes and `1` on any failure (or if the harness
itself cannot start), so it can be wired straight into CI:

```bash
node tests/run.js || exit 1
```

### Requirements

| what | why |
| --- | --- |
| Node 18+ | the script uses `node --check`-clean CommonJS, `fs`, `http`, `Buffer` |
| `puppeteer-core` | resolved from the repo first, then from the global install (`npm i -D puppeteer-core`, or `npm i -g puppeteer-core`) |
| `chromium-headless-shell` | default path `/usr/local/bin/chromium-headless-shell`; override with `CHROME_PATH` |
| network access to `cdn.jsdelivr.net` | `index.html` imports three.js and cannon-es from jsDelivr — with no network the page never becomes 3D-ready and check 1 fails |
| `models/human.glb` in the repo | check 4 |

Environment overrides:

| variable | default | effect |
| --- | --- | --- |
| `CHROME_PATH` | `/usr/local/bin/chromium-headless-shell` | browser binary |
| `CGI_ROOT` | the parent of `tests/` | which directory to serve |
| `CGI_PORT` | an ephemeral free port | static server port |

The browser is launched with
`--no-sandbox --enable-unsafe-swiftshader --use-gl=angle --use-angle=swiftshader --ignore-gpu-blocklist --autoplay-policy=no-user-gesture-required --window-size=1440,1000`
and `protocolTimeout: 600000`, because software WebGL renders are slow.

## Expected output

```
# repo root: /path/to/cgi-studio
# expectations: version=34.0 stamp=v34.0 fx=186 methods=82 keyable=35 (from AGENTS.md)
# serving /path/to/cgi-studio at http://127.0.0.1:41851/index.html
PASS check01_page_boots_version_stamp_engine
# evidence check01_page_boots_version_stamp_engine: pageErrors=0 consoleErrors=0 version=34.0 state().version=34.0 stamp="v34.0 · 2027-01-02" three=true physics=true engine=gl (engine ready after 6 ms)
PASS check02_describe_counts_match_agents_md
# evidence check02_describe_counts_match_agents_md: fx=186 methods=82 keyable=35 (AGENTS.md), no duplicate fx keys, version=34.0
PASS check03_v34_fx_key_defaults
# evidence check03_v34_fx_key_defaults: default/current -> t3dShadows=1/1 t3dFog=0.016/0.016 t3dVol=0.5/0.5 t3dMoon=1/1 t3dGrid=0/0
PASS check04_human_glb_loads
# evidence check04_human_glb_loads: human.ready=true clips=[idle,walk,run,fly] want=true humanErrors=0 (waited 0 ms)
PASS check05_test_image_clip_loads
# evidence check05_test_image_clip_loads: loadMedia(test-plate.png) -> ok, duration=5 hasImage=true clips=1
PASS check06_2d_path_renders_non_black_frame
# evidence check06_2d_path_renders_non_black_frame: t3dOn=0, 1280x720, mean=108.517 stddev=57.168
PASS check07_3d_scene_renders_with_human
# evidence check07_3d_scene_renders_with_human: t3dOn=1, 1280x720, mean=83.81 stddev=44.777 human.on=true
PASS check08_physics_clear_reset_drop
# evidence check08_physics_clear_reset_drop: clear -> n=0, reset -> n=6, drop(7) -> n=7, clear -> n=0
PASS check09_render_determinism
# evidence check09_render_determinism: renderAt(2.0) twice around renderAt(0.5): meanAbsDiff=0 maxBlockDiff=0 snapshotIdentical=true
PASS check10_snapshot_png_data_url
# evidence check10_snapshot_png_data_url: data:image/png;base64, length=1525562 chars, PNG magic ok
PASS check11_export_api_present
# evidence check11_export_api_present: exportVideo/exportFrames/saveProject/loadProject/lastExport present; saveProject v=2 keys=[v,fx,keys,audioCues,captions,range]; loadProject round-trip=true
PASS check12_sfx_add_and_render_wav
# evidence check12_sfx_add_and_render_wav: sfxAdd -> idx=0, cues=1 (metalClash), WAV 384044 bytes (RIFF/WAVE, data 384000 = 2 s @ 48 kHz stereo 16-bit)
# pageErrors total=0 consoleErrors total=0
# renders: 5 renderAt() calls (budget 10)
SUMMARY 12/12 passed, 0 failed
```

A failure looks like `FAIL check07_3d_scene_renders_with_human :: mean grid value=0 (blank frame, threshold > 3); state().human.on=false (human not visible in the 3D scene)`,
and the last line repeats the failing names:

```
SUMMARY 11/12 passed, 1 failed
FAILED: check07_3d_scene_renders_with_human
```

Lines starting with `#` are diagnostics, not checks. `PASS`/`FAIL` lines are the
machine-readable ones: `PASS <name>` or `FAIL <name> :: <detail>`.

## Runtime

About **2–3 minutes** on a software-GL machine, dominated by five `renderAt()`
calls (a 3D frame costs roughly 4–5 s there) plus a 6 s settle after load. On a
faster box the same suite finishes in ~35 s. `protocolTimeout` is 600 s and the
per-wait loops (engine ready, human ready) give up after 90 s each, so a broken
page fails in bounded time instead of hanging.

## The render budget

Software WebGL is expensive, so the suite makes **5 `renderAt()` calls in total**
and never calls `exportVideo()` / `exportFrames()` (both are real-time captures):

| check | renders |
| --- | --- |
| 06 (2D path) | 1 |
| 07 (3D scene) | 1 |
| 09 (determinism: 2.0 → 0.5 → 2.0) | 3 |

The script counts them and prints `# renders: 5 renderAt() calls (budget 10)` at
the end. If you add a render-heavy check, keep the total at 10 or below.

## What each check covers

| # | check | asserts |
| --- | --- | --- |
| 1 | `check01_page_boots_version_stamp_engine` | no `pageerror` and no `console.error` during load; `window.CGI` exists; `CGI.version` and `CGI.state().version` equal the version in `AGENTS.md` (34.0); `#stamp` contains `v34.0`; three.js + cannon-es finished their dynamic import within 90 s and `state().engine` is `gl` or `cpu` |
| 2 | `check02_describe_counts_match_agents_md` | `describe().fx.length` = 186, `methods.length` = 82, `keyable.length` = 35 (the numbers are parsed out of `AGENTS.md` at startup); no duplicate fx keys; `counts.fx` agrees with `fx.length`; `methods` includes `physicsClear`, `renderAt`, `snapshot`; `describe().version` matches |
| 3 | `check03_v34_fx_key_defaults` | the v34 keys are in `describe().fx` and their schema default **and** initial current value are `t3dShadows 1`, `t3dFog 0.016`, `t3dVol 0.5`, `t3dMoon 1`, `t3dGrid 0` |
| 4 | `check04_human_glb_loads` | `state().human.ready` becomes true (up to 90 s); `human.want` is true (`fx.chReal` default 1); clips include `idle`, `walk`, `run`, `fly`; no console/page error mentioning human/glb/gltf |
| 5 | `check05_test_image_clip_loads` | a PNG drawn in-page and passed to `loadMedia()` resolves `{ok:true}` with `duration` 5, `state().hasImage` true and `state().clips` 1 — this is the source frame for every later render, so no sample video is needed |
| 6 | `check06_2d_path_renders_non_black_frame` | with `t3dOn` 0, `renderAt(1.0)` leaves a non-black, non-flat frame on the output canvas (mean grid value > 3, stddev > 5) |
| 7 | `check07_3d_scene_renders_with_human` | with `t3dOn` 1, `renderAt(1.0)` draws a non-black 3D frame (same thresholds) and `state().human.on` is true, i.e. the human is actually visible in the scene |
| 8 | `check08_physics_clear_reset_drop` | `physicsClear()` → n = 0; `physicsReset()` → n = 6 with `physicsInfo().y.length` = 6; `physicsDrop()` is truthy and adds exactly one body (n = 7); a second `physicsClear()` → n = 0 |
| 9 | `check09_render_determinism` | `renderAt(2.0)` twice, with `renderAt(0.5)` in between, produces the same frame: mean absolute difference of the 64×36 block grid < 0.5 (it is 0 in practice, and the PNG data URLs are identical) |
| 10 | `check10_snapshot_png_data_url` | `snapshot()` returns `data:image/png;base64,…`, the decoded bytes carry the PNG signature, and the URL is not trivially short |
| 11 | `check11_export_api_present` | `exportVideo`, `exportFrames`, `saveProject`, `loadProject`, `lastExport`, `snapshot`, `setRange`, `getRange` are all functions; `saveProject()` is valid JSON with `v: 2` and `fx`/`keys`/`audioCues`/`captions`/`range`; `loadProject(saveProject())` returns true; `lastExport()` is an object (or null) before any export |
| 12 | `check12_sfx_add_and_render_wav` | `sfxAdd('metalClash', 1.0, {gain: 0})` returns an index ≥ 0 and leaves 1 cue; `sfxRenderWav()` resolves to an `ArrayBuffer` whose header is `RIFF`/`WAVE`, whose `data` chunk matches `byteLength − 44`, and whose length is ~2 s of 48 kHz stereo 16-bit PCM (the check sets the export range to 0–2 s first) |

### Two things the checks deliberately work around

* **A backward seek respawns the arena crates.** `stepCannon()` calls `physReset()`
  when `t < lastPhysT`, so check 9 calls `physicsClear()` after the seek to 0.5 and
  before the second render at 2.0. Without it the two frames differ by the falling
  crates and the check fails at ~3.6 mean difference.
* **Grain, glitch and particles are randomized per frame** (`Math.random()` inside
  `grainPass`, `glitchPass` and the particle spawner). Check 9 sets
  `grain: 0, glitch: 0, particles: 0` first, so it measures the render pipeline as
  a function of `t` rather than the film grain.

## How to add a check

1. Copy the block shape from any existing check — every one is wrapped in
   `try { … } catch (err) { record(name, false, String(err)); }` so a thrown error
   becomes a `FAIL`, not a dead run.
2. Do the page work in one `page.evaluate()` that returns plain JSON, and put the
   assertions in Node, collecting `problems[]` so one check reports every
   disagreement at once:

   ```js
   /* ---- 13. something new ------------------------------------------- */
   try {
     const r = await page.evaluate(() => {
       CGI.setFx('someKey', 1);              // everything you do lives in the page
       return { value: CGI.getFx().someKey, keys: Object.keys(CGI.getKeys()) };
     });
     const problems = [];
     if (r.value !== 1) problems.push('someKey=' + JSON.stringify(r.value) + ' (expected 1)');
     if (!r.keys.length) problems.push('getKeys() is empty');
     record('check13_some_new_invariant', problems.length === 0,
       problems.length ? problems.join('; ') : 'someKey=1, keys=' + r.keys.length);
   } catch (err) {
     record('check13_some_new_invariant', false, String((err && err.stack) || err));
   }
   ```

3. Add it inside the main `try` block, **after** the check it depends on (media is
   loaded in check 5, so any render check must come later).
4. Name it `checkNN_what_it_guards`, keep the count at 12 or add one knowingly, and
   add a row to the table above.
5. If it renders, use `await renderFrame(page, t)` instead of calling
   `CGI.renderAt` directly — that keeps the render counter (and the `# renders:`
   line) honest, and stay inside the 10-render budget.
6. Run `node --check tests/run.js`, then `node tests/run.js` from the repo root.

### Gotchas worth knowing

* Nothing renders until media is loaded: `render()` fills black and returns early
  when there is no source clip, so a render check placed before check 5 will see a
  black frame no matter what.
* `renderAt(t)` is async, freezes the live loop and leaves the frame on screen.
  Read pixels with the `window.__grabGrid()` / `window.__gridStats()` helpers that
  `installGrabbers()` puts on the page (64×36 block averages of the output canvas),
  not with a fresh screenshot.
* `physicsDrop()` returns the spawn result, not `true` — assert truthiness and the
  body-count delta (`physicsInfo().n`), not `=== true`.
* `describe().methods` is derived from `window.CGI`, so adding an API method
  changes the count in check 2 — update `AGENTS.md` (the counts are read from
  there) and the page together.
