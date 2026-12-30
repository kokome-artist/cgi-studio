import re, io

p = '/scratch/work/repo/index.html'
s = open(p).read()
orig_len = len(s)

# ---------------------------------------------------------------- 1. fx keys
s = s.replace(
"""  charPose:0.35, charWeapon:1, charColor:'#ffb347', charAura:0
};""",
"""  charPose:0.35, charWeapon:1, charColor:'#ffb347', charAura:0, charShadow:0, charBlend:0,
  maskOn:0, maskShape:0, maskX:0.5, maskY:0.5, maskW:0.6, maskH:0.6, maskFeather:0.25, maskInvert:0,
  lift:0, gain:0, lutOn:1, modelOn:0
};""")

# ---------------------------------------------------------------- 2. keyframes
s = s.replace(
"""/* ---------- animation ramps (start value -> end value over the clip) ---------- */
const RAMP_ITEMS = [
  {k:'zoom', label:'Zoom', min:0.5, max:2.5, step:0.01},
  {k:'rotate', label:'Rotate °', min:-360, max:360, step:1},
  {k:'exposure', label:'Exposure', min:-1, max:1, step:0.01},
  {k:'bloom', label:'Bloom', min:0, max:1.5, step:0.01},
  {k:'glitch', label:'Glitch', min:0, max:1, step:0.01},
  {k:'vignette', label:'Vignette', min:0, max:1, step:0.01},
  {k:'textY', label:'Text height', min:0.1, max:0.95, step:0.01},
  {k:'charRotY', label:'Char turn °', min:-180, max:180, step:1},
];
const ramps = {};
RAMP_ITEMS.forEach(r => { ramps[r.k] = {on:false, to:fx[r.k]}; });""",
"""/* ---------- keyframe animation ---------- */
const KF_DEFS = [
  {k:'zoom', label:'Zoom', min:0.5, max:2.5},
  {k:'rotate', label:'Rotate °', min:-360, max:360},
  {k:'exposure', label:'Exposure', min:-1, max:1},
  {k:'bloom', label:'Bloom', min:0, max:1.5},
  {k:'glitch', label:'Glitch', min:0, max:1},
  {k:'vignette', label:'Vignette', min:0, max:1},
  {k:'textY', label:'Text height', min:0.1, max:0.95},
  {k:'charRotY', label:'Char turn °', min:-180, max:180},
  {k:'charX', label:'Char X', min:0, max:1},
  {k:'charY', label:'Char Y', min:0, max:1},
  {k:'charScale', label:'Char scale', min:0.3, max:2.5},
  {k:'charPose', label:'Arm raise', min:0, max:1},
  {k:'maskX', label:'Mask X', min:0, max:1},
  {k:'maskFeather', label:'Mask feather', min:0, max:1},
];
const KF_BY_KEY = {};
KF_DEFS.forEach(d => { KF_BY_KEY[d.k] = d; });
const keys = {};                       // key -> [{t, v, ease}] sorted by t

function evalKey(key, t){
  const arr = keys[key];
  if (!arr || !arr.length) return fx[key];
  if (t <= arr[0].t) return arr[0].v;
  const last = arr[arr.length - 1];
  if (t >= last.t) return last.v;
  for (let i = 0; i < arr.length - 1; i++){
    const a = arr[i], b = arr[i + 1];
    if (t >= a.t && t <= b.t){
      const p = (b.t - a.t) ? (t - a.t) / (b.t - a.t) : 0;
      const q = a.ease === 'hold' ? 0 : a.ease === 'ease' ? p * p * (3 - 2 * p) : p;
      return a.v + (b.v - a.v) * q;
    }
  }
  return last.v;
}
function addKey(key, t, v, ease){
  if (!(key in fx)) return false;
  const arr = keys[key] || (keys[key] = []);
  const i = arr.findIndex(x => Math.abs(x.t - t) < 1e-3);
  const k = {t: Math.max(0, Math.min(duration || 30, t)), v: v, ease: ease || 'linear'};
  if (i >= 0) arr[i] = k; else arr.push(k);
  arr.sort((a, b) => a.t - b.t);
  return true;
}""")

# ---------------------------------------------------------------- 3. panel section
s = s.replace(
"""  // animation ramps
  const sec = document.createElement('section');
  const h = document.createElement('h3');
  h.textContent = 'Animate (start → end)';
  sec.appendChild(h);

  RAMP_ITEMS.forEach(r => {
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = ramps[r.k].on;
    cb.dataset.rampOn = r.k;
    cb.oninput = () => { ramps[r.k].on = cb.checked; };

    const sl = document.createElement('input');
    sl.type = 'range';
    sl.min = r.min; sl.max = r.max; sl.step = r.step;
    sl.value = ramps[r.k].to;
    sl.dataset.rampTo = r.k;
    const o = document.createElement('output');
    o.textContent = ramps[r.k].to;
    sl.oninput = () => { ramps[r.k].to = parseFloat(sl.value); o.textContent = sl.value; };

    const row = document.createElement('div');
    row.className = 'row';
    const nm = document.createElement('span');
    nm.textContent = r.label;
    nm.style.flex = '0 0 72px';
    row.appendChild(nm);
    row.appendChild(cb);
    row.appendChild(sl);
    row.appendChild(o);
    sec.appendChild(row);
  });
  panel.appendChild(sec);
}
buildPanel();""",
"""  buildKeyframeUI(panel);
  buildProjectUI(panel);
}
buildPanel();""")

# ---------------------------------------------------------------- 4. effectiveFx
s = s.replace(
"""function effectiveFx(t){
  const o = Object.assign({}, fx);
  const p = duration ? Math.max(0, Math.min(1, t / duration)) : 0;
  for (const k in ramps){
    if (ramps[k].on) o[k] = fx[k] + (ramps[k].to - fx[k]) * p;
  }
  return o;
}""",
"""function effectiveFx(t){
  const o = Object.assign({}, fx);
  for (const k in keys){
    if (keys[k] && keys[k].length) o[k] = evalKey(k, t);
  }
  return o;
}""")

# ---------------------------------------------------------------- 5. colour: lift/gain + lut
s = s.replace(
"""  const wr = 1 + temp * 0.3, wb = 1 - temp * 0.3, wg = 1 + tint * 0.2;

  for (let i = 0; i < d.length; i += 4){
    let r = d[i] * ex * wr;
    let g = d[i+1] * ex * wg;
    let b = d[i+2] * ex * wb;""",
"""  const wr = 1 + temp * 0.3, wb = 1 - temp * 0.3, wg = 1 + tint * 0.2;
  const lift = F.lift * 48, gain = 1 + F.gain;

  for (let i = 0; i < d.length; i += 4){
    let r = (d[i] * ex * wr + lift) * gain;
    let g = (d[i+1] * ex * wg + lift) * gain;
    let b = (d[i+2] * ex * wb + lift) * gain;""")

# ---------------------------------------------------------------- 6. applyFx: mask + lut
s = s.replace(
"""  if (F.glitch) glitchPass(d, W, H, F.glitch, t);""",
"""  let before = null;
  if (F.maskOn) before = new Uint8ClampedArray(d);

  if (F.glitch) glitchPass(d, W, H, F.glitch, t);""")

s = s.replace(
"""  if (F.vignette) vignettePass(d, W, H, F.vignette);
}""",
"""  if (F.vignette) vignettePass(d, W, H, F.vignette);
  if (lut && F.lutOn) applyLut(d);
  if (before) maskBlend(before, d, W, H);
}

/* ---------- mask ---------- */
function maskBlend(before, d, W, H){
  const cx = F.maskX * W, cy = F.maskY * H;
  const rx = Math.max(1, F.maskW * W / 2), ry = Math.max(1, F.maskH * H / 2);
  const f = Math.max(0.001, F.maskFeather);
  const rect = F.maskShape === 1;
  for (let y = 0; y < H; y++){
    for (let x = 0; x < W; x++){
      let dist;
      if (rect){
        dist = Math.max(Math.abs(x - cx) / rx, Math.abs(y - cy) / ry);
      } else {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        dist = Math.sqrt(dx * dx + dy * dy);
      }
      let a = dist <= 1 - f ? 1 : dist >= 1 ? 0 : (1 - dist) / f;
      if (F.maskInvert) a = 1 - a;
      const i = (y * W + x) * 4;
      d[i]   = before[i]   + (d[i]   - before[i])   * a;
      d[i+1] = before[i+1] + (d[i+1] - before[i+1]) * a;
      d[i+2] = before[i+2] + (d[i+2] - before[i+2]) * a;
    }
  }
}

/* ---------- LUT (.cube) ---------- */
let lut = null;
function parseCube(text){
  let size = 0;
  const vals = [];
  for (const raw of text.split('\\n')){
    const ln = raw.trim();
    if (!ln || ln[0] === '#') continue;
    if (ln.startsWith('LUT_3D_SIZE')){ size = parseInt(ln.split(/\\s+/)[1], 10); continue; }
    if (/^[A-Za-z]/.test(ln)) continue;
    const p = ln.split(/\\s+/).map(Number);
    if (p.length >= 3 && !isNaN(p[0]) && !isNaN(p[1]) && !isNaN(p[2])) vals.push(p[0], p[1], p[2]);
  }
  if (!size || vals.length !== size * size * size * 3) return null;
  return {size, data: vals};
}
function applyLut(d){
  const n = lut.size, s = n - 1, v = lut.data;
  for (let i = 0; i < d.length; i += 4){
    const r = Math.round(d[i] / 255 * s);
    const g = Math.round(d[i+1] / 255 * s);
    const b = Math.round(d[i+2] / 255 * s);
    const j = (r * n * n + g * n + b) * 3;
    d[i]   = v[j] * 255;
    d[i+1] = v[j+1] * 255;
    d[i+2] = v[j+2] * 255;
  }
}""")

# ---------------------------------------------------------------- 7. OBJ model + zip + history
s = s.replace("/* ---------- overlays ---------- */", r'''/* ---------- OBJ model import ---------- */
let model = null;                       // {verts, faces}
function parseObj(text){
  const verts = [], faces = [];
  for (const raw of text.split('\n')){
    const p = raw.trim().split(/\s+/);
    if (p[0] === 'v' && p.length >= 4){
      verts.push([parseFloat(p[1]), parseFloat(p[2]), parseFloat(p[3])]);
    } else if (p[0] === 'f' && p.length >= 4){
      const idx = p.slice(1).map(a => parseInt(a.split('/')[0], 10) - 1).filter(i => i >= 0);
      for (let i = 1; i + 1 < idx.length; i++) faces.push([idx[0], idx[i], idx[i + 1]]);
    }
  }
  if (!verts.length || !faces.length) return null;
  // normalise: height 1.9, feet at y = 0, centred in x/z
  let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9, minz = 1e9, maxz = -1e9;
  for (const v of verts){
    minx = Math.min(minx, v[0]); maxx = Math.max(maxx, v[0]);
    miny = Math.min(miny, v[1]); maxy = Math.max(maxy, v[1]);
    minz = Math.min(minz, v[2]); maxz = Math.max(maxz, v[2]);
  }
  const sc = 1.9 / Math.max(1e-6, maxy - miny);
  const ox = (minx + maxx) / 2, oz = (minz + maxz) / 2;
  const out = verts.map(v => [(v[0] - ox) * sc, (v[1] - miny) * sc, (v[2] - oz) * sc]);
  return {verts: out, faces};
}

function drawModel(c, W, H){
  if (!model || !F.modelOn) return;
  const unit = H * 0.24 * F.charScale;
  const cx = W * F.charX, cy = H * F.charY;
  const yaw = F.charRotY * Math.PI / 180, pitch = F.charRotX * Math.PI / 180;
  const rgb = hex2rgb(F.charColor);
  const light = [0.45, 0.75, -0.48];

  const pts = model.verts.map(v => rotX(rotY(v, yaw), pitch));
  const faces = [];
  for (const f of model.faces){
    const a = pts[f[0]], b = pts[f[1]], d = pts[f[2]];
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
    const vx = d[0]-a[0], vy = d[1]-a[1], vz = d[2]-a[2];
    let nx = uy*vz - uz*vy, ny = uz*vx - ux*vz, nz = ux*vy - uy*vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    const cxx = (a[0]+b[0]+d[0])/3, cyy = (a[1]+b[1]+d[1])/3, czz = (a[2]+b[2]+d[2])/3;
    if (nx*cxx + ny*cyy + nz*(czz + CHAR_CAM) > 0) continue;
    const lam = Math.max(0, nx*light[0] + ny*light[1] + nz*light[2]);
    const sh = 0.28 + 0.85 * lam;
    faces.push({
      z: czz,
      pts: [a, b, d].map(q => {
        const f2 = unit * CHAR_CAM / (CHAR_CAM + q[2]);
        return [cx + q[0] * f2, cy - q[1] * f2];
      }),
      col: `rgb(${Math.min(255, rgb[0]*sh|0)},${Math.min(255, rgb[1]*sh|0)},${Math.min(255, rgb[2]*sh|0)})`
    });
  }
  faces.sort((p, q) => q.z - p.z);
  c.save();
  for (const f of faces){
    c.beginPath();
    c.moveTo(f.pts[0][0], f.pts[0][1]);
    c.lineTo(f.pts[1][0], f.pts[1][1]);
    c.lineTo(f.pts[2][0], f.pts[2][1]);
    c.closePath();
    c.fillStyle = f.col;
    c.fill();
  }
  c.restore();
}

/* ---------- zip writer (store, no compression) ---------- */
function crc32(u8){
  let c, crc = 0xFFFFFFFF;
  for (let i = 0; i < u8.length; i++){
    c = (crc ^ u8[i]) & 0xFF;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function makeZip(files){
  const enc = new TextEncoder();
  const parts = [], central = [];
  let offset = 0;
  for (const f of files){
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const lh = new Uint8Array(30 + name.length);
    const dv = new DataView(lh.buffer);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint32(14, crc, true);
    dv.setUint32(18, f.data.length, true);
    dv.setUint32(22, f.data.length, true);
    dv.setUint16(26, name.length, true);
    lh.set(name, 30);
    parts.push(lh, f.data);
    central.push({name, crc, size: f.data.length, offset});
    offset += lh.length + f.data.length;
  }
  const cdStart = offset;
  for (const e of central){
    const ch = new Uint8Array(46 + e.name.length);
    const dv = new DataView(ch.buffer);
    dv.setUint32(0, 0x02014b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint16(6, 20, true);
    dv.setUint32(16, e.crc, true);
    dv.setUint32(20, e.size, true);
    dv.setUint32(24, e.size, true);
    dv.setUint16(28, e.name.length, true);
    dv.setUint32(42, e.offset, true);
    ch.set(e.name, 46);
    parts.push(ch);
    offset += ch.length;
  }
  const eocd = new Uint8Array(22);
  const dv = new DataView(eocd.buffer);
  dv.setUint32(0, 0x06054b50, true);
  dv.setUint16(8, central.length, true);
  dv.setUint16(10, central.length, true);
  dv.setUint32(12, offset - cdStart, true);
  dv.setUint32(16, cdStart, true);
  parts.push(eocd);
  return new Blob(parts, {type: 'application/zip'});
}

/* ---------- history ---------- */
let undoStack = [], redoStack = [];
function snapshot(){ return JSON.stringify({fx, keys}); }
function pushHistory(){
  undoStack.push(snapshot());
  if (undoStack.length > 80) undoStack.shift();
  redoStack.length = 0;
}
function restoreState(json){
  const o = JSON.parse(json);
  Object.assign(fx, o.fx);
  Object.keys(keys).forEach(k => delete keys[k]);
  Object.assign(keys, o.keys || {});
  buildPanel();
}
function undo(){ if (!undoStack.length) return; redoStack.push(snapshot()); restoreState(undoStack.pop()); }
function redo(){ if (!redoStack.length) return; undoStack.push(snapshot()); restoreState(redoStack.pop()); }

/* ---------- overlays ---------- */''')

# ---------------------------------------------------------------- 8. call model + shadow
s = s.replace("  drawParts(c, W, H);\n  drawCharacter(c, W, H);",
              "  drawParts(c, W, H);\n  drawShadow(c, W, H);\n  drawCharacter(c, W, H);\n  drawModel(c, W, H);")

# ---------------------------------------------------------------- 9. CONTROLS additions
s = s.replace(
"""    {k:'gamma', label:'Gamma', type:'range', min:0.4, max:2.5, step:0.01},""",
"""    {k:'gamma', label:'Gamma', type:'range', min:0.4, max:2.5, step:0.01},
    {k:'lift', label:'Lift', type:'range', min:-0.5, max:0.5, step:0.01},
    {k:'gain', label:'Gain', type:'range', min:-0.5, max:1, step:0.01},
    {k:'lutOn', label:'Apply LUT', type:'check'},""")

s = s.replace(
"""  {title:'3D Character', items:[""",
"""  {title:'Mask', items:[
    {k:'maskOn', label:'Mask effects', type:'check'},
    {k:'maskShape', label:'Shape', type:'select', options:[['0','Ellipse'],['1','Rectangle']]},
    {k:'maskX', label:'Centre X', type:'range', min:0, max:1, step:0.01},
    {k:'maskY', label:'Centre Y', type:'range', min:0, max:1, step:0.01},
    {k:'maskW', label:'Width', type:'range', min:0.05, max:1.5, step:0.01},
    {k:'maskH', label:'Height', type:'range', min:0.05, max:1.5, step:0.01},
    {k:'maskFeather', label:'Feather', type:'range', min:0.01, max:1, step:0.01},
    {k:'maskInvert', label:'Invert', type:'check'},
  ]},
  {title:'3D Character', items:[""")

s = s.replace(
"""    {k:'charAura', label:'Aura', type:'range', min:0, max:1, step:0.01},
  ]},""",
"""    {k:'charAura', label:'Aura', type:'range', min:0, max:1, step:0.01},
    {k:'charShadow', label:'Ground shadow', type:'range', min:0, max:1, step:0.01},
    {k:'charBlend', label:'Glow blend', type:'select', options:[['0','Normal'],['1','Screen'],['2','Add']]},
    {k:'modelOn', label:'Show OBJ model', type:'check'},
  ]},""")

# ---------------------------------------------------------------- 10. drawShadow
s = s.replace("function drawCharacter(c, W, H){",
"""function drawShadow(c, W, H){
  if (!F.charShadow || !(F.charOn || (model && F.modelOn))) return;
  const unit = H * 0.24 * F.charScale;
  const cx = W * F.charX, cy = H * F.charY;
  c.save();
  c.fillStyle = `rgba(0,0,0,${0.5 * F.charShadow})`;
  c.beginPath();
  c.ellipse(cx, cy, unit * 0.75, unit * 0.18, 0, 0, 6.283);
  c.fill();
  c.restore();
}

function drawCharacter(c, W, H){""")

# ---------------------------------------------------------------- 11. keyframe + project UI
s = s.replace("/* ---------- preset selector ---------- */", r'''/* ---------- keyframe + project UI ---------- */
let kfParam = 'zoom';

function buildKeyframeUI(panel){
  const sec = document.createElement('section');
  const h = document.createElement('h3');
  h.textContent = 'Keyframes';
  sec.appendChild(h);

  const sel = document.createElement('select');
  KF_DEFS.forEach(d => {
    const o = document.createElement('option');
    o.value = d.k; o.textContent = d.label;
    sel.appendChild(o);
  });
  sel.value = kfParam;
  sel.onchange = () => { kfParam = sel.value; drawKfCanvas(); };
  sec.appendChild(sel);

  const cv = document.createElement('canvas');
  cv.id = 'kfCanvas';
  cv.width = 300; cv.height = 70;
  cv.style.cssText = 'width:100%;height:70px;margin:6px 0;background:#0d1017;border:1px solid #1f2430;border-radius:6px;cursor:crosshair';
  cv.onclick = ev => {
    const r = cv.getBoundingClientRect();
    const d = KF_BY_KEY[kfParam];
    const tt = ((ev.clientX - r.left) / r.width) * (duration || 30);
    const vv = d.min + (1 - (ev.clientY - r.top) / r.height) * (d.max - d.min);
    pushHistory();
    addKey(kfParam, tt, Math.max(d.min, Math.min(d.max, vv)));
    drawKfCanvas();
  };
  sec.appendChild(cv);

  const row = document.createElement('div');
  row.className = 'row';
  const bAdd = document.createElement('button');
  bAdd.textContent = '＋ Key at playhead';
  bAdd.onclick = () => {
    const t = video ? video.currentTime : 0;
    pushHistory();
    addKey(kfParam, t, fx[kfParam]);
    drawKfCanvas();
  };
  const bClr = document.createElement('button');
  bClr.textContent = 'Clear';
  bClr.onclick = () => { pushHistory(); delete keys[kfParam]; drawKfCanvas(); };
  row.appendChild(bAdd); row.appendChild(bClr);
  sec.appendChild(row);

  const ease = document.createElement('select');
  ['linear', 'ease', 'hold'].forEach(e => {
    const o = document.createElement('option');
    o.value = e; o.textContent = e;
    ease.appendChild(o);
  });
  ease.onchange = () => {
    (keys[kfParam] || []).forEach(k => { k.ease = ease.value; });
  };
  sec.appendChild(ease);

  const info = document.createElement('div');
  info.id = 'kfInfo';
  info.style.cssText = 'color:#8b93a7;font-size:11px;padding-top:4px';
  sec.appendChild(info);

  panel.appendChild(sec);
  drawKfCanvas();
}

function drawKfCanvas(){
  const cv = document.getElementById('kfCanvas');
  if (!cv) return;
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const d = KF_BY_KEY[kfParam];
  const dur = duration || 30;
  g.clearRect(0, 0, W, H);

  const val = t => evalKey(kfParam, t);
  g.beginPath();
  for (let i = 0; i <= 200; i++){
    const t = i / 200 * dur;
    const v = (val(t) - d.min) / (d.max - d.min);
    const y = H - Math.max(0, Math.min(1, v)) * H;
    i ? g.lineTo(i / 200 * W, y) : g.moveTo(0, y);
  }
  g.strokeStyle = '#4f8cff';
  g.lineWidth = 1.5;
  g.stroke();

  const arr = keys[kfParam] || [];
  g.fillStyle = '#ffd166';
  for (const k of arr){
    const x = k.t / dur * W;
    const y = H - Math.max(0, Math.min(1, (k.v - d.min) / (d.max - d.min))) * H;
    g.beginPath();
    g.moveTo(x, y - 4); g.lineTo(x + 4, y); g.lineTo(x, y + 4); g.lineTo(x - 4, y);
    g.closePath(); g.fill();
  }
  const ph = video ? video.currentTime : 0;
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.beginPath(); g.moveTo(ph / dur * W, 0); g.lineTo(ph / dur * W, H); g.stroke();

  const info = document.getElementById('kfInfo');
  if (info) info.textContent = arr.length
    ? arr.map(k => `${k.t.toFixed(2)}s → ${k.v.toFixed(2)}`).join('  ·  ')
    : 'click the graph to add a keyframe';
}

function buildProjectUI(panel){
  const sec = document.createElement('section');
  const h = document.createElement('h3');
  h.textContent = 'Project';
  sec.appendChild(h);

  const mk = (label, fn) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = fn;
    b.style.margin = '3px 4px 3px 0';
    return b;
  };

  sec.appendChild(mk('Undo', () => undo()));
  sec.appendChild(mk('Redo', () => redo()));
  sec.appendChild(mk('Save project', () => {
    const blob = new Blob([snapshot()], {type: 'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'cgi-project.json';
    a.click();
  }));

  const inProj = document.createElement('input');
  inProj.type = 'file'; inProj.accept = '.json'; inProj.hidden = true;
  inProj.onchange = e => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { restoreState(r.result); } catch (err) { alert('Bad project file'); } };
    r.readAsText(f);
  };
  sec.appendChild(inProj);
  sec.appendChild(mk('Load project', () => inProj.click()));

  const inLut = document.createElement('input');
  inLut.type = 'file'; inLut.accept = '.cube'; inLut.hidden = true;
  inLut.onchange = e => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const parsed = parseCube(r.result);
      if (parsed){ lut = parsed; fx.lutOn = 1; buildPanel(); }
      else alert('Could not read that .cube LUT');
    };
    r.readAsText(f);
  };
  sec.appendChild(inLut);
  sec.appendChild(mk('Load LUT (.cube)', () => inLut.click()));

  const inObj = document.createElement('input');
  inObj.type = 'file'; inObj.accept = '.obj'; inObj.hidden = true;
  inObj.onchange = e => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const m = parseObj(r.result);
      if (m){ model = m; fx.modelOn = 1; buildPanel(); }
      else alert('Could not read that .obj file');
    };
    r.readAsText(f);
  };
  sec.appendChild(inObj);
  sec.appendChild(mk('Load OBJ model', () => inObj.click()));

  const bSeq = document.createElement('button');
  bSeq.textContent = 'Export PNG sequence (zip)';
  bSeq.style.marginTop = '6px';
  bSeq.onclick = exportFrames;
  sec.appendChild(bSeq);

  const st = document.createElement('div');
  st.id = 'projStatus';
  st.style.cssText = 'color:#8b93a7;font-size:11px;padding-top:4px';
  sec.appendChild(st);

  panel.appendChild(sec);
}

/* ---------- preset selector ---------- */''')

# ---------------------------------------------------------------- 12. PNG sequence export
s = s.replace("/* ---------- keyboard ---------- */", r'''/* ---------- offline PNG sequence export ---------- */
let exportingSeq = false;
async function exportFrames(){
  if (exportingSeq || !video) return;
  exportingSeq = true;
  const fps = parseInt(document.getElementById('fps').value, 10) || 30;
  const total = Math.round(duration * fps);
  const status = document.getElementById('projStatus');
  const files = [];
  for (let i = 0; i < total; i++){
    const t = i / fps;
    video.currentTime = Math.min(duration, t);
    await new Promise(res => {
      let done = false;
      const fin = () => { if (!done){ done = true; res(); } };
      video.onseeked = fin;
      setTimeout(fin, 400);
    });
    render(t);
    const url = out.toDataURL('image/png');
    const bin = atob(url.split(',')[1]);
    const u8 = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
    files.push({name: `frame_${String(i).padStart(5, '0')}.png`, data: u8});
    if (status) status.textContent = `rendering ${i + 1} / ${total}`;
    if (i % 4 === 0) await new Promise(r => setTimeout(r, 0));
  }
  const zip = makeZip(files);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(zip);
  a.download = `cgi-frames-${Date.now()}.zip`;
  a.click();
  if (status) status.textContent = `done — ${total} PNG frames, ${(zip.size / 1048576).toFixed(1)} MB`;
  exportingSeq = false;
}

/* ---------- keyboard ---------- */''')

# ---------------------------------------------------------------- 13. API
s = s.replace("""  setRamp(key, on, to){
    if (!ramps[key]) return false;
    ramps[key].on = !!on;
    if (to !== undefined) ramps[key].to = to;
    buildPanel();
    return true;
  },
  getRamps(){ return JSON.parse(JSON.stringify(ramps)); },""",
"""  setRamp(key, on, to){
    if (!(key in fx)) return false;
    if (!on){ delete keys[key]; }
    else { keys[key] = [{t: 0, v: fx[key], ease: 'linear'}, {t: duration || 30, v: to, ease: 'linear'}]; }
    drawKfCanvas();
    return true;
  },
  setKey(key, t, v, ease){
    if (!(key in fx)) return false;
    const ok = addKey(key, t, v, ease);
    drawKfCanvas();
    return ok;
  },
  getKeys(){ return JSON.parse(JSON.stringify(keys)); },
  clearKeys(key){ if (key) delete keys[key]; else Object.keys(keys).forEach(k => delete keys[k]); drawKfCanvas(); return true; },
  undo, redo,
  saveProject(){ return snapshot(); },
  loadProject(json){ restoreState(json); return true; },
  loadLut(text){ const l = parseCube(text); if (l){ lut = l; fx.lutOn = 1; return true; } return false; },
  loadModel(text){ const m = parseObj(text); if (m){ model = m; fx.modelOn = 1; return true; } return false; },
  exportFrames(){ return exportFrames(); },""")

# ---------------------------------------------------------------- 14. version
s = s.replace("const VERSION = '3.0';", "const VERSION = '4.0';")
s = s.replace("v3.0 · 2026-12-30", "v4.0 · 2026-12-30")

open(p, 'w').write(s)
print('patched', orig_len, '->', len(s))
