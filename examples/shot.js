#!/usr/bin/env node
/**
 * examples/shot.js — render a frame-accurate CGI Studio shot to out/shot.mp4
 *
 *   node examples/shot.js                   # the 3D arena, no source clip
 *   node examples/shot.js path/to/clip.mp4  # the same shot over a media clip
 *
 * Serves the repo root (node http) -> headless chromium -> index.html -> waits for
 * CGI.state().three -> optional clip (base64 -> File -> CGI.loadMedia) -> look via
 * CGI.setFx -> animation via setKey / setRamp -> per frame await CGI.renderAt(t) +
 * CGI.snapshot() PNG -> ffmpeg to out/shot.mp4 (24 fps, h264, yuv420p, faststart).
 *
 * Edit CONFIG below — nothing else usually needs to change. API: AGENTS.md (v33.0).
 */

'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');   // the repo root (index.html lives here)
const OUT = path.join(ROOT, 'out');
const FRAMES = path.join(OUT, 'frames');

// ---------------------------------------------------------------------------
// CONFIG — the only part you normally edit
// ---------------------------------------------------------------------------
const CONFIG = {
  duration: 3,          // seconds of footage
  fps: 24,              // frames per second; also ffmpeg's -framerate
  width: 1280,          // output canvas size (CGI.setOutput)
  height: 720,
  media: null,          // optional clip path; or pass one as argv[2]
  outFile: 'shot.mp4',  // file name inside out/

  // The look: handed straight to CGI.setFx({...}), which coerces and clamps
  // every value against the 182-key control schema, so out-of-range is safe.
  look: {
    t3dOn: 1,           // show the three.js arena scene
    t3dRefl: 0.85,      // wet-stone floor reflection strength
    t3dWet: 0.7,        // lower the dais roughness so the braziers mirror
    t3dEnv: 1.4,        // environment reflections (stone / bronze / human)
    t3dLight: 2.2,      // key light
    t3dAnim: 1,         // 0 idle · 1 walk · 2 run · 3 fly
    chReal: 1,          // 1 = the human.glb character, 0 = primitive robot
    chRagdoll: 0,       // no ragdoll — we want a clean walk
    bloom: 0.55, halation: 0.35, streak: 0.25,
    grain: 0.12, vignette: 0.4, sharpen: 0.3, letterbox: 1,
    particles: 1,       // 0 none · 1 sparks · 2 dust · 3 rain · 4 snow
    text: 'CGI STUDIO', textSize: 84, textY: 0.9,
  },

  // Camera keyframes: one time per entry, any fx keys as a pose.
  // Written with CGI.setKey(key, t, value, ease); ease = linear | ease | hold.
  keyframes: [
    { t: 0,   ease: 'ease', fx: { t3dYaw: -0.9, t3dPitch: 0.10, t3dDist: 11.0 } },
    { t: 1.5, ease: 'ease', fx: { t3dYaw: 0.25, t3dPitch: 0.30, t3dDist: 7.5 } },
    { t: 3,   ease: 'ease', fx: { t3dYaw: 1.5,  t3dPitch: 0.18, t3dDist: 6.0 } },
  ],

  // Two-key ramps (0 -> duration), written with CGI.setRamp(key, on, toValue).
  ramps: [
    { key: 'bloom', to: 1.0 },
    { key: 't3dLight', to: 3.2 },
  ],
};

const CHROME = process.env.CHROME_PATH || '/usr/local/bin/chromium-headless-shell';
const CHROME_ARGS = [
  '--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle',
  '--use-angle=swiftshader', '--ignore-gpu-blocklist',
  '--autoplay-policy=no-user-gesture-required', '--window-size=1440,1000',
];
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.mp4': 'video/mp4', '.webm': 'video/webm',
};

/** Throwaway static file server for the repo root, on an ephemeral port. */
function serve(dir) {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(dir, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
    if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      return res.writeHead(404).end('not found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/** puppeteer-core is installed globally in this sandbox — fall back to that path. */
function loadPuppeteer() {
  for (const id of ['puppeteer-core', '/usr/lib/node_modules/puppeteer-core']) {
    try { return require(id); } catch (_) { /* try the next candidate */ }
  }
  throw new Error('puppeteer-core not found — npm i puppeteer-core');
}

async function main() {
  const mediaArg = process.argv[2] || CONFIG.media;
  const total = Math.round(CONFIG.duration * CONFIG.fps);

  fs.mkdirSync(FRAMES, { recursive: true });
  for (const f of fs.readdirSync(FRAMES)) if (f.startsWith('frame_')) fs.unlinkSync(path.join(FRAMES, f));

  const server = await serve(ROOT);
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await loadPuppeteer().launch({
    executablePath: CHROME, args: CHROME_ARGS, headless: 'shell',
  });

  try {
    const page = await browser.newPage();
    page.on('pageerror', e => console.error('  page error:', e.message));
    await page.setViewport({ width: 1440, height: 1000 });
    await page.goto(`${base}/index.html`, { waitUntil: 'domcontentloaded' });

    // 1. wait for the scripting surface: CGI.state().three is truthy once three.js is up
    await page.waitForFunction(() => window.CGI && CGI.state().three, { timeout: 60000 });

    // 2. optional media: read the file, ship it as base64, rebuild a File in the page
    if (mediaArg) {
      const file = path.resolve(mediaArg);
      const loaded = await page.evaluate(async (b64, name) => {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const type = /\.(png|jpe?g)$/i.test(name) ? 'image/png' : 'video/mp4';
        return await CGI.loadMedia(new File([bytes], name, { type }));
      }, fs.readFileSync(file).toString('base64'), path.basename(file));
      if (!loaded || !loaded.ok) throw new Error(`loadMedia failed: ${JSON.stringify(loaded)}`);
      console.log(`media: ${loaded.name} (${Number(loaded.duration).toFixed(2)} s)`);
    }

    // 3. output size, the look, then the animation
    await page.evaluate((w, h) => CGI.setOutput(w, h), CONFIG.width, CONFIG.height);
    const look = await page.evaluate(fx => CGI.setFx(fx), CONFIG.look);
    if (look && look.errors && look.errors.length) console.warn('  setFx errors:', look.errors);

    await page.evaluate(kfs => {
      CGI.clearKeys();                                  // drop any existing tracks
      for (const kf of kfs)
        for (const [key, value] of Object.entries(kf.fx)) CGI.setKey(key, kf.t, value, kf.ease || 'ease');
    }, CONFIG.keyframes);
    await page.evaluate(rs => { for (const r of rs) CGI.setRamp(r.key, true, r.to); }, CONFIG.ramps);

    // 4. render every frame offline. renderAt is async, seeks the media, draws the
    //    frame and leaves the renderer frozen — await it before snapshot() reads.
    const started = Date.now();
    for (let i = 0; i < total; i++) {
      await page.evaluate(async tt => { await CGI.renderAt(tt); }, i / CONFIG.fps);
      const dataUrl = await page.evaluate(() => CGI.snapshot());   // PNG data URL
      const png = Buffer.from(String(dataUrl).split(',')[1], 'base64');
      fs.writeFileSync(path.join(FRAMES, `frame_${String(i).padStart(5, '0')}.png`), png);
      if (i % CONFIG.fps === 0 || i === total - 1) process.stdout.write(`\r  rendering ${i + 1}/${total}`);
    }
    const ms = Date.now() - started;
    await page.evaluate(() => CGI.freeze(false));       // hand the live loop back
    process.stdout.write('\n');

    // 5. encode the sequence
    const outPath = path.join(OUT, CONFIG.outFile);
    const ff = spawnSync('ffmpeg', [
      '-y', '-loglevel', 'error',
      '-framerate', String(CONFIG.fps),
      '-i', path.join(FRAMES, 'frame_%05d.png'),
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18',
      '-movflags', '+faststart', outPath,
    ], { stdio: 'inherit' });
    if (ff.status !== 0) throw new Error('ffmpeg failed — is it on PATH?');

    const size = fs.statSync(outPath).size;
    console.log(`\nframes:  ${total} @ ${CONFIG.fps} fps (${CONFIG.duration} s) -> out/frames/`);
    console.log(`render:  ${(ms / 1000).toFixed(1)} s total, ${(ms / total).toFixed(0)} ms/frame`);
    console.log(`output:  out/${CONFIG.outFile} (${(size / 1e6).toFixed(2)} MB)`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(err => { console.error(err); process.exit(1); });
