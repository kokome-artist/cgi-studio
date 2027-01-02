'use strict';
/*
 * CGI Studio — headless regression tests (v34.0)
 * ---------------------------------------------------------------------------
 * Self-contained: this file starts its own static HTTP server over the repo
 * root, drives index.html with puppeteer-core + chromium-headless-shell, and
 * prints one line per check.
 *
 *   node tests/run.js            (from the repo root)
 *
 * Output:
 *   PASS <check-name>
 *   # evidence <check-name>: <measured values>
 *   FAIL <check-name> :: <what was wrong>
 *   ...
 *   SUMMARY 12/12 passed, 0 failed
 *
 * Exit code 0 when every check passes, 1 otherwise.
 *
 * No external assets: the source media is a PNG drawn in-page (an image clip
 * lasts 5 s), so the suite does not depend on a sample video being present.
 * (render() returns a black frame when nothing is loaded, so media is needed
 * before the 2D/3D render checks mean anything.)
 *
 * Env overrides:
 *   CHROME_PATH   chromium/headless-shell binary (default /usr/local/bin/chromium-headless-shell)
 *   CGI_ROOT      repo root to serve (default the parent of this tests/ folder)
 *   CGI_PORT      port for the static server (default: an ephemeral free port)
 *
 * Render budget: a 3D frame costs ~4-5 s in software WebGL, so the suite makes
 * 5 renderAt() calls in total (2D, 3D, and three for the determinism check)
 * and never calls exportVideo()/exportFrames().
 */
const fs = require('fs');
const path = require('path');
const http = require('http');

/* ----------------------------------------------------------------------------
 * puppeteer-core resolution: repo-local first, then the global install
 * ------------------------------------------------------------------------- */
function loadPuppeteer() {
  const candidates = [
    'puppeteer-core',
    '/usr/lib/node_modules/puppeteer-core',
    '/usr/local/lib/node_modules/puppeteer-core',
  ];
  for (const c of candidates) {
    try { return require(c); } catch (err) { /* try the next one */ }
  }
  throw new Error(
    'puppeteer-core not found. Install it in the repo (npm i -D puppeteer-core) ' +
    'or globally (npm i -g puppeteer-core).'
  );
}
const puppeteer = loadPuppeteer();

const ROOT = path.resolve(process.env.CGI_ROOT || path.join(__dirname, '..'));
const CHROME = process.env.CHROME_PATH || '/usr/local/bin/chromium-headless-shell';
const INDEX = 'index.html';

const ARGS = [
  '--no-sandbox',
  '--enable-unsafe-swiftshader',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--ignore-gpu-blocklist',
  '--autoplay-policy=no-user-gesture-required',
  '--window-size=1440,1000',
];

/* ----------------------------------------------------------------------------
 * expectations — the counts are read from AGENTS.md so a version bump only
 * needs the docs updated; the literals below are the fallback.
 * ------------------------------------------------------------------------- */
function readExpectations() {
  const exp = {
    version: '34.0',
    stamp: 'v34.0',
    fx: 186,
    methods: 82,
    keyable: 35,
    source: 'built-in defaults',
  };
  try {
    const md = fs.readFileSync(path.join(ROOT, 'AGENTS.md'), 'utf8');
    const counts = md.match(/(\d+)\s+fx keys,\s*(\d+)\s+methods,\s*(\d+)\s+keyable/);
    const ver = md.match(/covers\s+\*\*v(\d+\.\d+)\*\*/);
    if (counts || ver) exp.source = 'AGENTS.md';
    if (counts) { exp.fx = +counts[1]; exp.methods = +counts[2]; exp.keyable = +counts[3]; }
    if (ver) { exp.version = ver[1]; exp.stamp = 'v' + ver[1]; }
  } catch (err) { /* keep the fallbacks */ }
  return exp;
}

// fx keys added in v34 and their expected default (also the initial current value)
const NEW_FX = { t3dShadows: 1, t3dFog: 0.016, t3dVol: 0.5, t3dMoon: 1, t3dGrid: 0 };
// human.glb clips that must be wired up
const HUMAN_CLIPS = ['idle', 'walk', 'run', 'fly'];
const PHYSICS_RESET_N = 6;

/* ----------------------------------------------------------------------------
 * tiny static file server over the repo root
 * ------------------------------------------------------------------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.obj': 'text/plain; charset=utf-8',
  '.cube': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wav': 'audio/wav',
  '.svg': 'image/svg+xml',
};

function startServer(root) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let urlPath;
      try { urlPath = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]); }
      catch (err) { urlPath = '/'; }
      if (urlPath === '/favicon.ico') { res.writeHead(204); res.end(); return; }   // keeps the console clean
      if (urlPath === '/' || urlPath === '') urlPath = '/' + INDEX;
      const file = path.resolve(root, '.' + urlPath);
      if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); res.end('forbidden'); return; }
      fs.readFile(file, (err, buf) => {
        if (err) {
          res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
          res.end('not found: ' + urlPath);
          return;
        }
        res.writeHead(200, {
          'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
          'cache-control': 'no-store',
        });
        res.end(buf);
      });
    });
    server.on('error', reject);
    server.listen(process.env.CGI_PORT ? +process.env.CGI_PORT : 0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

/* ----------------------------------------------------------------------------
 * check bookkeeping
 * ------------------------------------------------------------------------- */
const results = [];
let renderCount = 0;

function record(name, ok, detail) {
  results.push({ name, ok, detail: detail || '' });
  if (ok) {
    console.log('PASS ' + name);
    if (detail) console.log('# evidence ' + name + ': ' + detail);
  } else {
    console.log('FAIL ' + name + ' :: ' + detail);
  }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const r3 = n => (typeof n === 'number' ? +n.toFixed(3) : n);

/* in-page helpers: a 64x36 grid of the output canvas, used for frame diffs */
async function installGrabbers(page) {
  await page.evaluate(() => {
    window.__grabGrid = function () {
      const c = document.getElementById('out');
      const cctx = c.getContext('2d');
      const W = c.width, H = c.height;
      const img = cctx.getImageData(0, 0, W, H).data;
      const gw = 64, gh = 36;
      const grid = new Array(gw * gh * 3).fill(0);
      const counts = new Array(gw * gh).fill(0);
      for (let y = 0; y < H; y++) {
        const gy = Math.min(gh - 1, Math.floor(y * gh / H));
        for (let x = 0; x < W; x++) {
          const gx = Math.min(gw - 1, Math.floor(x * gw / W));
          const gi = gy * gw + gx;
          const p = (y * W + x) * 4;
          grid[gi * 3] += img[p];
          grid[gi * 3 + 1] += img[p + 1];
          grid[gi * 3 + 2] += img[p + 2];
          counts[gi]++;
        }
      }
      for (let i = 0; i < counts.length; i++) {
        if (counts[i]) {
          grid[i * 3] /= counts[i];
          grid[i * 3 + 1] /= counts[i];
          grid[i * 3 + 2] /= counts[i];
        }
      }
      return { w: W, h: H, grid: grid };
    };
    // mean / stddev of the grid values: a black frame has both near 0
    window.__gridStats = function () {
      const g = window.__grabGrid();
      const n = g.grid.length;
      let s = 0;
      for (let i = 0; i < n; i++) s += g.grid[i];
      const mean = s / n;
      let v = 0;
      for (let i = 0; i < n; i++) v += (g.grid[i] - mean) * (g.grid[i] - mean);
      return { w: g.w, h: g.h, mean: mean, std: Math.sqrt(v / n) };
    };
  });
}

/* renderAt() wrapper that counts frames so the render budget stays visible */
async function renderFrame(page, t) {
  renderCount++;
  await page.evaluate(async (tt) => { await CGI.renderAt(tt); }, t);
}

/* ----------------------------------------------------------------------------
 * main
 * ------------------------------------------------------------------------- */
(async () => {
  const EXP = readExpectations();
  const pageErrors = [];
  const consoleErrors = [];
  let browser = null;
  let page = null;
  let srv = null;

  console.log('# repo root: ' + ROOT);
  console.log('# expectations: version=' + EXP.version + ' stamp=' + EXP.stamp +
              ' fx=' + EXP.fx + ' methods=' + EXP.methods + ' keyable=' + EXP.keyable +
              ' (from ' + EXP.source + ')');

  try {
    if (!fs.existsSync(path.join(ROOT, INDEX))) throw new Error('index.html not found under ' + ROOT);
    if (!fs.existsSync(CHROME)) throw new Error('chromium not found at ' + CHROME + ' (set CHROME_PATH)');

    const started = await startServer(ROOT);
    srv = started.server;
    const url = 'http://127.0.0.1:' + started.port + '/' + INDEX;
    console.log('# serving ' + ROOT + ' at ' + url);

    browser = await puppeteer.launch({
      executablePath: CHROME,
      headless: 'shell',
      args: ARGS,
      defaultViewport: { width: 1280, height: 720 },
      protocolTimeout: 600000,          // software WebGL renders are slow
    });
    page = await browser.newPage();
    page.setDefaultTimeout(120000);
    page.on('pageerror', e => pageErrors.push(String((e && e.stack) || e)));
    page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

    await page.goto(url, { waitUntil: 'load', timeout: 60000 });
    await sleep(6000);                  // let the page finish its first paint + boot

    /* ---- 1. boots cleanly: version, stamp, three.js + cannon-es ready --- */
    try {
      const c = await page.evaluate(() => {
        const out = {
          hasCGI: !!window.CGI,
          version: window.CGI ? window.CGI.version : null,
          stateVersion: null,
          stamp: (document.getElementById('stamp') || {}).textContent || '',
        };
        try { out.stateVersion = window.CGI ? window.CGI.state().version : null; } catch (e) { out.stateVersion = 'ERR ' + e.message; }
        return out;
      });
      const problems = [];
      if (pageErrors.length) problems.push('pageErrors=' + pageErrors.length + ': ' + pageErrors.join(' | '));
      if (consoleErrors.length) problems.push('consoleErrors=' + consoleErrors.length + ': ' + consoleErrors.join(' | '));
      if (!c.hasCGI) problems.push('window.CGI missing');
      if (c.version !== EXP.version) problems.push('CGI.version=' + JSON.stringify(c.version) + " (expected '" + EXP.version + "')");
      if (c.stateVersion !== EXP.version) problems.push('state().version=' + JSON.stringify(c.stateVersion) + " (expected '" + EXP.version + "')");
      if (!String(c.stamp).includes(EXP.stamp)) problems.push('#stamp=' + JSON.stringify(c.stamp) + " (expected to contain '" + EXP.stamp + "')");

      // three.js + cannon-es are dynamic imports — wait for them (up to 90 s)
      let engine = null;
      const t0 = Date.now();
      while (Date.now() - t0 < 90000) {
        engine = await page.evaluate(() => {
          try {
            const s = CGI.state();
            return { three: s.three, physics: s.physics, model: s.model, engine: s.engine };
          } catch (e) { return { error: String(e) }; }
        }).catch(err => ({ error: String(err) }));
        if (engine && engine.three && engine.physics) break;
        await sleep(1000);
      }
      const waited = Date.now() - t0;
      if (engine.error) problems.push('state() failed: ' + engine.error);
      if (!engine.three) problems.push('state().three=false after ' + waited + ' ms');
      if (!engine.physics) problems.push('state().physics=false after ' + waited + ' ms');
      if (engine.three && engine.physics && ['gl', 'cpu'].indexOf(engine.engine) < 0) {
        problems.push('state().engine=' + JSON.stringify(engine.engine));
      }
      record('check01_page_boots_version_stamp_engine', problems.length === 0,
        problems.length ? problems.join('; ')
          : 'pageErrors=0 consoleErrors=0 version=' + c.version + ' state().version=' + c.stateVersion +
            ' stamp=' + JSON.stringify(c.stamp) + ' three=true physics=true engine=' + engine.engine +
            ' (engine ready after ' + waited + ' ms)');
    } catch (err) {
      record('check01_page_boots_version_stamp_engine', false, String((err && err.stack) || err));
    }

    await installGrabbers(page);

    /* ---- 2. describe() counts match AGENTS.md --------------------------- */
    try {
      const d = await page.evaluate(() => {
        const desc = CGI.describe();
        return {
          version: desc.version,
          fx: desc.fx.length,
          methods: desc.methods.length,
          keyable: desc.keyable.length,
          counts: desc.counts || null,
          dupes: desc.fx.length - new Set(desc.fx.map(f => f.key)).size,
          hasPhysicsClear: desc.methods.indexOf('physicsClear') >= 0,
          hasRenderAt: desc.methods.indexOf('renderAt') >= 0,
          hasSnapshot: desc.methods.indexOf('snapshot') >= 0,
        };
      });
      const problems = [];
      if (d.fx !== EXP.fx) problems.push('describe().fx.length=' + d.fx + ' (expected ' + EXP.fx + ')');
      if (d.methods !== EXP.methods) problems.push('describe().methods.length=' + d.methods + ' (expected ' + EXP.methods + ')');
      if (d.keyable !== EXP.keyable) problems.push('describe().keyable.length=' + d.keyable + ' (expected ' + EXP.keyable + ')');
      if (d.counts && d.counts.fx !== d.fx) problems.push('describe().counts.fx=' + d.counts.fx + ' but fx.length=' + d.fx);
      if (d.dupes) problems.push(d.dupes + ' duplicate fx keys');
      if (!d.hasPhysicsClear) problems.push("methods missing 'physicsClear'");
      if (!d.hasRenderAt) problems.push("methods missing 'renderAt'");
      if (!d.hasSnapshot) problems.push("methods missing 'snapshot'");
      if (d.version !== EXP.version) problems.push('describe().version=' + JSON.stringify(d.version) + " (expected '" + EXP.version + "')");
      record('check02_describe_counts_match_agents_md', problems.length === 0,
        problems.length ? problems.join('; ')
          : 'fx=' + d.fx + ' methods=' + d.methods + ' keyable=' + d.keyable + ' (AGENTS.md), no duplicate fx keys, version=' + d.version);
    } catch (err) {
      record('check02_describe_counts_match_agents_md', false, String((err && err.stack) || err));
    }

    /* ---- 3. the v34 fx keys exist with the documented defaults ---------- */
    try {
      const k = await page.evaluate((keys) => {
        const desc = CGI.describe();
        const cur = CGI.getFx();
        const out = {};
        for (const key of keys) {
          const def = desc.fx.filter(f => f.key === key)[0];
          out[key] = { inDescribe: !!def, def: def ? def.default : null, current: cur[key] };
        }
        return out;
      }, Object.keys(NEW_FX));
      const problems = [];
      for (const key of Object.keys(NEW_FX)) {
        const want = NEW_FX[key];
        const e = k[key];
        if (!e || !e.inDescribe) { problems.push(key + ' missing from describe().fx'); continue; }
        if (e.def !== want) problems.push(key + ' default=' + JSON.stringify(e.def) + ' (expected ' + want + ')');
        if (e.current !== want) problems.push(key + ' current=' + JSON.stringify(e.current) + ' (expected ' + want + ')');
      }
      const evidence = Object.keys(k).map(kk => kk + '=' + k[kk].def + '/' + k[kk].current).join(' ');
      record('check03_v34_fx_key_defaults', problems.length === 0,
        problems.length ? problems.join('; ') + ' [default/current: ' + evidence + ']'
          : 'default/current -> ' + evidence);
    } catch (err) {
      record('check03_v34_fx_key_defaults', false, String((err && err.stack) || err));
    }

    /* ---- 4. human.glb loaded with its clips ----------------------------- */
    try {
      const h = await page.evaluate(async () => {
        const t0 = Date.now();
        let st = CGI.state();
        while (!st.human.ready && Date.now() - t0 < 90000) {
          await new Promise(r => setTimeout(r, 500));
          st = CGI.state();
        }
        return { human: st.human, waited: Date.now() - t0 };
      });
      const humanErrs = pageErrors.concat(consoleErrors).filter(s => /human|\.glb|gltf|GLTFLoader/i.test(s));
      const problems = [];
      if (!h.human.ready) problems.push('state().human.ready=false (waited ' + h.waited + ' ms)');
      if (h.human.want !== true) problems.push('state().human.want=' + JSON.stringify(h.human.want) + ' (expected true, fx.chReal default 1)');
      const missingClips = HUMAN_CLIPS.filter(n => (h.human.clips || []).indexOf(n) < 0);
      if (missingClips.length) problems.push('human clips missing [' + missingClips.join(',') + '] (got ' + JSON.stringify(h.human.clips) + ')');
      if (humanErrs.length) problems.push('human-related errors: ' + humanErrs.join(' | '));
      record('check04_human_glb_loads', problems.length === 0,
        problems.length ? problems.join('; ')
          : 'human.ready=true clips=[' + (h.human.clips || []).join(',') + '] want=true humanErrors=0 (waited ' + h.waited + ' ms)');
    } catch (err) {
      record('check04_human_glb_loads', false, String((err && err.stack) || err));
    }

    /* ---- 5. a synthetic image clip loads through loadMedia() ------------ */
    try {
      const m = await page.evaluate(async () => {
        // draw a test plate in-page so the suite needs no media file on disk
        const c = document.createElement('canvas');
        c.width = 640; c.height = 360;
        const g = c.getContext('2d');
        const grd = g.createLinearGradient(0, 0, 640, 360);
        grd.addColorStop(0, '#203a6b');
        grd.addColorStop(1, '#c98a2e');
        g.fillStyle = grd;
        g.fillRect(0, 0, 640, 360);
        g.fillStyle = '#f2f2f2';
        g.beginPath(); g.arc(320, 180, 90, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#111111';
        g.fillRect(40, 300, 560, 20);
        const blob = await new Promise(res => c.toBlob(res, 'image/png'));
        const file = new File([blob], 'test-plate.png', { type: 'image/png' });
        let res = null, err = null;
        try { res = await CGI.loadMedia(file); } catch (e) { err = String((e && e.message) || e); }
        CGI.freeze(true);                       // stop the live loop: renders from here on are explicit
        const st = CGI.state();
        return { res: res, err: err, hasImage: st.hasImage, clips: st.clips, duration: st.duration };
      });
      const problems = [];
      if (m.err) problems.push('loadMedia() threw: ' + m.err);
      if (!m.res || !m.res.ok) problems.push('loadMedia() failed: ' + JSON.stringify(m.res));
      if (m.duration !== 5) problems.push('duration=' + m.duration + ' (expected 5 for an image clip)');
      if (m.hasImage !== true) problems.push('state().hasImage=' + JSON.stringify(m.hasImage) + ' (expected true)');
      if (m.clips !== 1) problems.push('state().clips=' + m.clips + ' (expected 1)');
      record('check05_test_image_clip_loads', problems.length === 0,
        problems.length ? problems.join('; ')
          : 'loadMedia(test-plate.png) -> ok, duration=' + m.duration + ' hasImage=true clips=1');
    } catch (err) {
      record('check05_test_image_clip_loads', false, String((err && err.stack) || err));
    }

    /* ---- 6. the 2D-only path draws a real frame (render 1) -------------- */
    try {
      await page.evaluate(() => { CGI.freeze(true); CGI.setFx('t3dOn', 0); });
      await renderFrame(page, 1.0);
      const r = await page.evaluate(() => {
        const st = window.__gridStats();
        return { t3dOn: CGI.getFx().t3dOn, mean: st.mean, std: st.std, w: st.w, h: st.h };
      });
      const problems = [];
      if (r.t3dOn !== 0) problems.push('getFx().t3dOn=' + JSON.stringify(r.t3dOn) + ' (expected 0)');
      if (!(r.mean > 3)) problems.push('mean grid value=' + r3(r.mean) + ' (blank frame, threshold > 3)');
      if (!(r.std > 5)) problems.push('grid stddev=' + r3(r.std) + ' (flat frame, threshold > 5)');
      record('check06_2d_path_renders_non_black_frame', problems.length === 0,
        problems.length ? problems.join('; ')
          : 't3dOn=0, ' + r.w + 'x' + r.h + ', mean=' + r3(r.mean) + ' stddev=' + r3(r.std));
    } catch (err) {
      record('check06_2d_path_renders_non_black_frame', false, String((err && err.stack) || err));
    }

    /* ---- 7. the 3D scene renders with the human visible (render 2) ------ */
    try {
      await page.evaluate(() => { CGI.freeze(true); CGI.setFx('t3dOn', 1); });
      await renderFrame(page, 1.0);
      const r = await page.evaluate(() => {
        const st = window.__gridStats();
        return { t3dOn: CGI.getFx().t3dOn, mean: st.mean, std: st.std, w: st.w, h: st.h, human: CGI.state().human };
      });
      const problems = [];
      if (r.t3dOn !== 1) problems.push('getFx().t3dOn=' + JSON.stringify(r.t3dOn) + ' (expected 1)');
      if (!(r.mean > 3)) problems.push('mean grid value=' + r3(r.mean) + ' (blank frame, threshold > 3)');
      if (!(r.std > 5)) problems.push('grid stddev=' + r3(r.std) + ' (flat frame, threshold > 5)');
      if (r.human.on !== true) problems.push('state().human.on=' + JSON.stringify(r.human.on) + ' (human not visible in the 3D scene)');
      record('check07_3d_scene_renders_with_human', problems.length === 0,
        problems.length ? problems.join('; ')
          : 't3dOn=1, ' + r.w + 'x' + r.h + ', mean=' + r3(r.mean) + ' stddev=' + r3(r.std) + ' human.on=true');
    } catch (err) {
      record('check07_3d_scene_renders_with_human', false, String((err && err.stack) || err));
    }

    /* ---- 8. physics lifecycle: clear / reset / drop --------------------- */
    try {
      const p = await page.evaluate(() => {
        const n = () => (CGI.physicsInfo() || {}).n;
        const out = {};
        out.clear1 = CGI.physicsClear();
        out.nAfterClear1 = n();
        out.reset = CGI.physicsReset();
        out.nAfterReset = n();
        out.yLen = ((CGI.physicsInfo() || {}).y || []).length;
        out.drop = CGI.physicsDrop();       // returns the spawn result, not necessarily `true`
        out.nAfterDrop = n();
        out.clear2 = CGI.physicsClear();
        out.nAfterClear2 = n();
        return out;
      });
      const problems = [];
      if (p.clear1 !== true) problems.push('physicsClear() returned ' + JSON.stringify(p.clear1));
      if (p.nAfterClear1 !== 0) problems.push('n after clear=' + p.nAfterClear1 + ' (expected 0)');
      if (p.reset !== true) problems.push('physicsReset() returned ' + JSON.stringify(p.reset));
      if (p.nAfterReset !== PHYSICS_RESET_N) problems.push('n after reset=' + p.nAfterReset + ' (expected ' + PHYSICS_RESET_N + ')');
      if (p.yLen !== PHYSICS_RESET_N) problems.push('physicsInfo().y length=' + p.yLen + ' (expected ' + PHYSICS_RESET_N + ')');
      if (!p.drop) problems.push('physicsDrop() returned ' + JSON.stringify(p.drop) + ' (expected truthy)');
      if (p.nAfterDrop !== PHYSICS_RESET_N + 1) problems.push('n after drop=' + p.nAfterDrop + ' (expected ' + (PHYSICS_RESET_N + 1) + ', +1)');
      if (p.clear2 !== true) problems.push('physicsClear() #2 returned ' + JSON.stringify(p.clear2));
      if (p.nAfterClear2 !== 0) problems.push('n after clear #2=' + p.nAfterClear2 + ' (expected 0)');
      record('check08_physics_clear_reset_drop', problems.length === 0,
        problems.length ? problems.join('; ') + ' [raw=' + JSON.stringify(p) + ']'
          : 'clear -> n=0, reset -> n=' + p.nAfterReset + ', drop(' + p.drop + ') -> n=' + p.nAfterDrop + ', clear -> n=0');
    } catch (err) {
      record('check08_physics_clear_reset_drop', false, String((err && err.stack) || err));
    }

    /* ---- 9. determinism: same t twice around a backward seek (renders 3-5) */
    try {
      renderCount += 3;
      const det = await page.evaluate(async () => {
        CGI.freeze(true);
        // grain / glitch / particles use Math.random() per frame — turn them off
        // so the check measures the render pipeline, not the film grain
        CGI.setFx({ grain: 0, glitch: 0, particles: 0 });
        await CGI.renderAt(2.0);
        const a = window.__grabGrid();
        const snapA = CGI.snapshot();
        await CGI.renderAt(0.5);            // backward seek in between
        // a backward seek makes stepCannon() respawn the arena crates, so empty
        // the world again — the check is about the render pipeline being a pure
        // function of t, not about physics state carried over from the seek
        CGI.physicsClear();
        await CGI.renderAt(2.0);
        const b = window.__grabGrid();
        const snapB = CGI.snapshot();
        let sum = 0, max = 0;
        for (let i = 0; i < a.grid.length; i++) {
          const d = Math.abs(a.grid[i] - b.grid[i]);
          sum += d;
          if (d > max) max = d;
        }
        return { meanAbs: sum / a.grid.length, max: max, snapSame: snapA === snapB, snapLen: snapA.length };
      });
      const problems = [];
      if (!(det.meanAbs < 0.5)) problems.push('mean abs grid diff=' + r3(det.meanAbs) + ' (threshold < 0.5)');
      record('check09_render_determinism', problems.length === 0,
        problems.length ? problems.join('; ') + ' [maxBlockDiff=' + r3(det.max) + ', snapSame=' + det.snapSame + ']'
          : 'renderAt(2.0) twice around renderAt(0.5): meanAbsDiff=' + r3(det.meanAbs) +
            ' maxBlockDiff=' + r3(det.max) + ' snapshotIdentical=' + det.snapSame);
    } catch (err) {
      record('check09_render_determinism', false, String((err && err.stack) || err));
    }

    /* ---- 10. snapshot() returns a PNG data URL (no new render) ---------- */
    try {
      const s = await page.evaluate(() => {
        const u = CGI.snapshot();
        return { prefix: String(u).slice(0, 22), len: String(u).length, head: String(u).slice(22, 38) };
      });
      const magic = Buffer.from(s.head, 'base64').subarray(0, 8);
      const wantMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const problems = [];
      if (s.prefix !== 'data:image/png;base64,') problems.push('snapshot() prefix=' + JSON.stringify(s.prefix) + " (expected 'data:image/png;base64,')");
      if (!magic.equals(wantMagic)) problems.push('decoded bytes are not a PNG header (' + magic.toString('hex') + ')');
      if (!(s.len > 5000)) problems.push('snapshot() data URL is only ' + s.len + ' chars (looks empty)');
      record('check10_snapshot_png_data_url', problems.length === 0,
        problems.length ? problems.join('; ')
          : 'data:image/png;base64, length=' + s.len + ' chars, PNG magic ok');
    } catch (err) {
      record('check10_snapshot_png_data_url', false, String((err && err.stack) || err));
    }

    /* ---- 11. export API surface ----------------------------------------- */
    try {
      const e = await page.evaluate(() => {
        const want = ['exportVideo', 'exportFrames', 'saveProject', 'loadProject', 'lastExport', 'snapshot', 'setRange', 'getRange'];
        const missing = want.filter(f => typeof CGI[f] !== 'function');
        const out = { missing: missing, projErr: null, projKeys: null, projV: null, loadOk: null, lastExportType: typeof CGI.lastExport() };
        let json = null;
        try { json = CGI.saveProject(); } catch (err) { out.projErr = String((err && err.message) || err); }
        if (json) {
          try {
            const p = JSON.parse(json);
            out.projKeys = Object.keys(p);
            out.projV = p.v;
          } catch (err) { out.projErr = 'saveProject() is not valid JSON: ' + ((err && err.message) || err); }
        }
        if (!out.projErr) {
          try { out.loadOk = CGI.loadProject(json); } catch (err) { out.projErr = 'loadProject() threw: ' + ((err && err.message) || err); }
        }
        return out;
      });
      const problems = [];
      if (e.missing.length) problems.push('CGI is missing [' + e.missing.join(',') + ']');
      if (e.projErr) problems.push(e.projErr);
      if (!e.projKeys) problems.push('saveProject() returned no JSON object');
      else {
        if (e.projV !== 3) problems.push('saveProject().v=' + JSON.stringify(e.projV) + ' (expected 3 — v39 project schema: dofFocus in metres)');
        const need = ['fx', 'keys', 'audioCues', 'captions', 'range'];
        const miss = need.filter(k => e.projKeys.indexOf(k) < 0);
        if (miss.length) problems.push('saveProject() missing keys [' + miss.join(',') + ']');
      }
      if (e.loadOk !== true) problems.push('loadProject(saveProject()) returned ' + JSON.stringify(e.loadOk) + ' (expected true)');
      if (e.lastExportType !== 'object') problems.push('lastExport() is ' + e.lastExportType + ' before any export (expected object/null)');
      record('check11_export_api_present', problems.length === 0,
        problems.length ? problems.join('; ')
          : 'exportVideo/exportFrames/saveProject/loadProject/lastExport present; saveProject v=' + e.projV +
            ' keys=[' + (e.projKeys || []).join(',') + ']; loadProject round-trip=true');
    } catch (err) {
      record('check11_export_api_present', false, String((err && err.stack) || err));
    }

    /* ---- 12. sfxAdd + sfxRenderWav -> a real WAV ------------------------ */
    try {
      const s = await page.evaluate(async () => {
        const r = {};
        CGI.sfxClear();
        CGI.setRange(true, 0, 2);                       // 2 s of audio, keeps the mix fast
        r.idx = CGI.sfxAdd('metalClash', 1.0, { gain: 0 });
        r.cues = CGI.sfxGet().length;
        r.cueType = (CGI.sfxGet()[0] || {}).type || null;
        let buf = null, err = null;
        try { buf = await CGI.sfxRenderWav(); } catch (e) { err = String((e && e.message) || e); }
        r.err = err;
        if (buf) {
          r.isArrayBuffer = buf instanceof ArrayBuffer;
          r.byteLength = buf.byteLength;
          const u8 = new Uint8Array(buf);
          r.riff = String.fromCharCode(u8[0], u8[1], u8[2], u8[3]);
          r.wave = String.fromCharCode(u8[8], u8[9], u8[10], u8[11]);
          r.dataBytes = new DataView(buf).getUint32(40, true);
        } else {
          r.isArrayBuffer = false;
          r.byteLength = null;
        }
        CGI.sfxClear();
        CGI.setRange(false, 0, 0);
        return r;
      });
      const problems = [];
      if (!(typeof s.idx === 'number' && s.idx >= 0)) problems.push('sfxAdd() returned ' + JSON.stringify(s.idx) + ' (expected >= 0)');
      if (s.cues !== 1) problems.push('sfxGet().length=' + s.cues + ' (expected 1)');
      if (s.err) problems.push('sfxRenderWav() rejected: ' + s.err);
      if (!s.isArrayBuffer) problems.push('sfxRenderWav() did not resolve to an ArrayBuffer');
      if (s.riff !== 'RIFF') problems.push('WAV header=' + JSON.stringify(s.riff) + " (expected 'RIFF')");
      if (s.wave !== 'WAVE') problems.push('WAV format tag=' + JSON.stringify(s.wave) + " (expected 'WAVE')");
      if (typeof s.byteLength === 'number' && s.dataBytes !== undefined && s.byteLength !== 44 + s.dataBytes) {
        problems.push('byteLength=' + s.byteLength + ' but 44 + data chunk=' + (44 + s.dataBytes));
      }
      if (typeof s.dataBytes === 'number' && Math.abs(s.dataBytes - 48000 * 4 * 2) > 256) {
        problems.push('data chunk=' + s.dataBytes + ' bytes (expected ~' + (48000 * 4 * 2) + ' for 2 s stereo 48 kHz)');
      }
      record('check12_sfx_add_and_render_wav', problems.length === 0,
        problems.length ? problems.join('; ') + ' [raw=' + JSON.stringify(s) + ']'
          : 'sfxAdd -> idx=' + s.idx + ', cues=1 (' + s.cueType + '), WAV ' + s.byteLength + ' bytes (' +
            s.riff + '/' + s.wave + ', data ' + s.dataBytes + ' = 2 s @ 48 kHz stereo 16-bit)');
    } catch (err) {
      record('check12_sfx_add_and_render_wav', false, String((err && err.stack) || err));
    }

    /* ---- console hygiene across the whole run --------------------------- */
    console.log('# pageErrors total=' + pageErrors.length + ' consoleErrors total=' + consoleErrors.length);
    if (pageErrors.length) console.log('# pageErrors: ' + pageErrors.join(' | '));
    if (consoleErrors.length) console.log('# consoleErrors: ' + consoleErrors.join(' | '));
  } catch (err) {
    console.log('FAIL harness :: ' + String((err && err.stack) || err));
    results.push({ name: 'harness', ok: false, detail: String(err) });
  } finally {
    if (page) { try { await page.close(); } catch (e) { /* ignore */ } }
    if (browser) { try { await browser.close(); } catch (e) { /* ignore */ } }
    if (srv) { try { srv.close(); } catch (e) { /* ignore */ } }
  }

  const passed = results.filter(r => r.ok).length;
  const failed = results.length - passed;
  console.log('# renders: ' + renderCount + ' renderAt() calls (budget 10)');
  console.log('SUMMARY ' + passed + '/' + results.length + ' passed, ' + failed + ' failed');
  if (failed) console.log('FAILED: ' + results.filter(r => !r.ok).map(r => r.name).join(', '));
  process.exit(failed === 0 ? 0 : 1);
})();
