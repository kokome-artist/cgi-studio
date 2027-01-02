/* hero_textures.js — canvas-generated textures/decals for the Superman-vs-Hulk street scene.
 * three.js r160, single-file editor. No imports: pass THREE in as the first argument.
 * Every factory is seeded (mulberry32) so results are identical on every run.
 * All factories return a THREE.CanvasTexture (or, where noted, a small { map, ... } object).
 * Usage: const T = makeHeroTextures(THREE);  // or call the factories individually.
 */

function heroTextures(THREE) {
  'use strict';

  // ---------- tiny seeded helpers ----------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function toTexture(canvas, opts) {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    if (opts && opts.wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }
  // soft radial blob (used for blotches, glows, dust)
  function blob(ctx, x, y, r, rgba) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba);
    g.addColorStop(1, rgba.replace(/[\d.]+\)$/, '0)'));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // fine grain overlay
  function grain(ctx, w, h, rand, amount, alpha) {
    for (let i = 0; i < amount; i++) {
      const x = rand() * w, y = rand() * h;
      const v = rand() < 0.5 ? 255 : 0;
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + alpha + ')';
      ctx.fillRect(x, y, 1 + rand() * 2, 1 + rand() * 2);
    }
  }

  // =====================================================================
  // 1) supermanChest() — 512x512 decal, transparent background.
  //    Use: plane (or decal) on the chest, MeshBasicMaterial map, transparent:true,
  //    polygonOffset so it sits over the suit. Classic S-shield, drawn original.
  // =====================================================================
  function supermanChest(seed) {
    const rand = rng(seed || 0x5C0DE1);
    const S = 512;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    ctx.clearRect(0, 0, S, S);

    // --- shield outline: a 5-point diamond-pentagon (top-left/right shoulders, side points, bottom point)
    function shieldPath(inset) {
      const k = inset;
      ctx.beginPath();
      ctx.moveTo(256, 40 + k);          // top centre dip
      ctx.lineTo(470 - k, 74 + k);      // right shoulder
      ctx.lineTo(452 - k, 250);         // right side point
      ctx.lineTo(256, 472 - k);         // bottom point
      ctx.lineTo(60 + k, 250);          // left side point
      ctx.lineTo(42 + k, 74 + k);       // left shoulder
      ctx.closePath();
    }

    // yellow field with red border
    shieldPath(0);
    ctx.fillStyle = '#d81f26';
    ctx.fill();
    shieldPath(26);
    ctx.fillStyle = '#f6c81f';
    ctx.fill();

    // --- stylised bold 'S' as a hand-built path (not a font, so it is original and font-independent)
    ctx.save();
    ctx.fillStyle = '#d81f26';
    ctx.beginPath();
    // outer top curve of the S
    ctx.moveTo(365, 150);
    ctx.bezierCurveTo(320, 100, 205, 96, 158, 140);
    ctx.bezierCurveTo(120, 178, 140, 226, 200, 240);
    ctx.lineTo(310, 262);
    ctx.bezierCurveTo(352, 272, 366, 300, 340, 320);
    ctx.bezierCurveTo(300, 352, 205, 348, 150, 306);
    // lower arm (thick block terminal)
    ctx.lineTo(132, 372);
    ctx.bezierCurveTo(200, 420, 340, 420, 390, 350);
    ctx.bezierCurveTo(432, 290, 400, 236, 330, 220);
    ctx.lineTo(220, 198);
    ctx.bezierCurveTo(196, 192, 192, 176, 210, 168);
    ctx.bezierCurveTo(248, 152, 320, 158, 348, 196);
    ctx.closePath();
    ctx.fill();
    // inner negative-space slit to suggest the classic S silhouette
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.moveTo(300, 286);
    ctx.bezierCurveTo(330, 292, 338, 306, 322, 314);
    ctx.bezierCurveTo(296, 328, 252, 326, 224, 310);
    ctx.lineTo(214, 336);
    ctx.bezierCurveTo(258, 358, 322, 356, 350, 332);
    ctx.bezierCurveTo(374, 310, 360, 288, 330, 280);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // subtle wear: light scuffs + slight edge darkening so it doesn't look vector-flat
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 40; i++) {
      blob(ctx, rand() * S, rand() * S, 10 + rand() * 30, 'rgba(0,0,0,0.05)');
    }
    grain(ctx, S, S, rand, 2200, 0.05);
    ctx.restore();

    const t = toTexture(c);
    t.userData = { size: 512, use: 'chest decal (transparent plane)' };
    return t;
  }

  // =====================================================================
  // 2) supermanSuit() — 1024x1024 blue suit fabric COLOUR MAP.
  //    Use as material.map MULTIPLIED over the MakeHuman clothes map
  //    (clothes.map = humanClothesTex, colour map = this, or blend in a canvas).
  // =====================================================================
  function supermanSuit(seed) {
    const rand = rng(seed || 0x50E17);
    const S = 1024;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');

    // base blue with a soft vertical gradient (darker toward hem)
    const g = ctx.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, '#2f6fd0');
    g.addColorStop(0.55, '#2a63bd');
    g.addColorStop(1, '#214e9c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);

    // lighter chest panel (soft rounded rectangle, upper third)
    ctx.save();
    const pg = ctx.createRadialGradient(512, 300, 40, 512, 300, 420);
    pg.addColorStop(0, 'rgba(140,195,255,0.34)');
    pg.addColorStop(1, 'rgba(140,195,255,0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(512, 300, 360, 250, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // weave noise: tiny cross-hatch fibres
    ctx.save();
    ctx.globalAlpha = 0.10;
    for (let i = 0; i < 9000; i++) {
      const x = rand() * S, y = rand() * S;
      ctx.fillStyle = rand() < 0.5 ? '#ffffff' : '#0a1e3f';
      ctx.fillRect(x, y, 1 + rand() * 2, 1);
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.05;
    for (let i = 0; i < 2600; i++) {
      const x = rand() * S, y = rand() * S;
      ctx.fillStyle = rand() < 0.5 ? '#ffffff' : '#08152e';
      ctx.fillRect(x, y, 1, 1 + rand() * 2);
    }
    ctx.restore();

    // muscle / seam shading: soft vertical streaks and darker fold lines
    for (let i = 0; i < 26; i++) {
      const x = rand() * S, w = 6 + rand() * 22;
      const lg = ctx.createLinearGradient(x, 0, x + w, 0);
      lg.addColorStop(0, 'rgba(6,18,40,0)');
      lg.addColorStop(0.5, 'rgba(6,18,40,' + (0.06 + rand() * 0.10) + ')');
      lg.addColorStop(1, 'rgba(6,18,40,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(x, 0, w, S);
    }
    // a few lighter highlight streaks to imply muscle volume
    for (let i = 0; i < 14; i++) {
      const x = rand() * S, w = 8 + rand() * 20;
      const lg = ctx.createLinearGradient(x, 0, x + w, 0);
      lg.addColorStop(0, 'rgba(170,210,255,0)');
      lg.addColorStop(0.5, 'rgba(170,210,255,' + (0.05 + rand() * 0.08) + ')');
      lg.addColorStop(1, 'rgba(170,210,255,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(x, 0, w, S);
    }
    // stitched seam lines (faint dashes down the sides and across the chest)
    ctx.save();
    ctx.strokeStyle = 'rgba(10,25,55,0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    for (const x of [180, 844]) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(180, 430); ctx.lineTo(844, 430); ctx.stroke();
    ctx.restore();

    // broad low-frequency tonal variation so the fabric is not flat
    for (let i = 0; i < 18; i++) {
      blob(ctx, rand() * S, rand() * S, 80 + rand() * 160, 'rgba(20,50,110,0.05)');
    }
    grain(ctx, S, S, rand, 8000, 0.035);

    const t = toTexture(c, { wrap: true });
    t.userData = { size: 1024, use: 'suit colour map (multiply over clothes map)' };
    return t;
  }

  // =====================================================================
  // 3) supermanCape() — 512x1024 red cape cloth colour map.
  //    Use as material.map on a cape mesh (plane/cloth); DoubleSide.
  // =====================================================================
  function supermanCape(seed) {
    const rand = rng(seed || 0xCA9E);
    const W = 512, H = 1024;
    const c = makeCanvas(W, H), ctx = c.getContext('2d');

    // deep red base, slightly darker at the bottom (in shadow)
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#b2121a');
    g.addColorStop(0.6, '#9c0f16');
    g.addColorStop(1, '#7d0c12');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // vertical fold streaks: alternating dark and light soft bands
    for (let i = 0; i < 30; i++) {
      const x = rand() * W, w = 10 + rand() * 46;
      const dark = rand() < 0.68;
      const lg = ctx.createLinearGradient(x, 0, x + w, 0);
      const col = dark ? '40,4,8' : '255,150,140';
      const a = dark ? 0.10 + rand() * 0.22 : 0.05 + rand() * 0.10;
      lg.addColorStop(0, 'rgba(' + col + ',0)');
      lg.addColorStop(0.5, 'rgba(' + col + ',' + a + ')');
      lg.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = lg;
      ctx.fillRect(x, 0, w, H);
    }
    // wobbling fold centre-lines (painted with low alpha strokes)
    ctx.save();
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      let x = rand() * W;
      ctx.strokeStyle = 'rgba(50,5,10,' + (0.10 + rand() * 0.16) + ')';
      ctx.beginPath(); ctx.moveTo(x, 0);
      for (let y = 0; y <= H; y += 64) {
        x += (rand() - 0.5) * 26;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // hem line near the bottom: a darker band + a stitched line
    ctx.fillStyle = 'rgba(45,3,6,0.35)';
    ctx.fillRect(0, H - 44, W, 44);
    ctx.strokeStyle = 'rgba(255,210,200,0.22)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 8]);
    ctx.beginPath(); ctx.moveTo(0, H - 48); ctx.lineTo(W, H - 48); ctx.stroke();
    ctx.setLineDash([]);

    // collar seam at the top
    ctx.fillStyle = 'rgba(255,190,180,0.10)';
    ctx.fillRect(0, 0, W, 26);

    // cloth grain
    grain(ctx, W, H, rand, 14000, 0.045);
    for (let i = 0; i < 12; i++) {
      blob(ctx, rand() * W, rand() * H, 60 + rand() * 120, 'rgba(255,120,110,0.04)');
    }

    const t = toTexture(c, { wrap: true });
    t.userData = { size: '512x1024', use: 'cape cloth colour map' };
    return t;
  }

  // =====================================================================
  // 4) hulkSkin() — 512x512 green skin TINT MAP.
  //    Use as a MULTIPLY over the MakeHuman skin map (skin.map * this),
  //    or set material.map = this with the base skin as the underlying layer.
  // =====================================================================
  function hulkSkin(seed) {
    const rand = rng(seed || 0x401C);
    const S = 512;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');

    // base green ~#5a8f3a
    ctx.fillStyle = '#5a8f3a';
    ctx.fillRect(0, 0, S, S);

    // darker blotches
    for (let i = 0; i < 70; i++) {
      const x = rand() * S, y = rand() * S, r = 18 + rand() * 70;
      blob(ctx, x, y, r, 'rgba(38,72,26,' + (0.10 + rand() * 0.18) + ')');
    }
    // slightly lighter mottling to break it up
    for (let i = 0; i < 40; i++) {
      const x = rand() * S, y = rand() * S, r = 14 + rand() * 50;
      blob(ctx, x, y, r, 'rgba(140,190,110,' + (0.05 + rand() * 0.10) + ')');
    }

    // muscle shading streaks (soft vertical dark bands)
    for (let i = 0; i < 22; i++) {
      const x = rand() * S, w = 8 + rand() * 26;
      const lg = ctx.createLinearGradient(x, 0, x + w, 0);
      lg.addColorStop(0, 'rgba(30,58,20,0)');
      lg.addColorStop(0.5, 'rgba(30,58,20,' + (0.08 + rand() * 0.14) + ')');
      lg.addColorStop(1, 'rgba(30,58,20,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(x, 0, w, S);
    }
    // highlight streaks
    for (let i = 0; i < 12; i++) {
      const x = rand() * S, w = 8 + rand() * 22;
      const lg = ctx.createLinearGradient(x, 0, x + w, 0);
      lg.addColorStop(0, 'rgba(190,225,160,0)');
      lg.addColorStop(0.5, 'rgba(190,225,160,' + (0.05 + rand() * 0.08) + ')');
      lg.addColorStop(1, 'rgba(190,225,160,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(x, 0, w, S);
    }

    // subtle veins: faint blue-green branching lines
    ctx.save();
    ctx.strokeStyle = 'rgba(24,70,52,0.30)';
    ctx.lineWidth = 1.6;
    for (let v = 0; v < 14; v++) {
      let x = rand() * S, y = rand() * S;
      ctx.beginPath(); ctx.moveTo(x, y);
      const steps = 4 + Math.floor(rand() * 5);
      for (let s = 0; s < steps; s++) {
        x += (rand() - 0.5) * 40;
        y += (rand() - 0.5) * 40;
        ctx.lineTo(x, y);
        if (rand() < 0.35) { // small branch
          ctx.moveTo(x, y);
          ctx.lineTo(x + (rand() - 0.5) * 26, y + (rand() - 0.5) * 26);
          ctx.moveTo(x, y);
        }
      }
      ctx.stroke();
    }
    ctx.restore();

    grain(ctx, S, S, rand, 6000, 0.04);

    const t = toTexture(c, { wrap: true });
    t.userData = { size: 512, use: 'green skin tint (multiply over human skin map)' };
    return t;
  }

  // =====================================================================
  // 5) hulkPants() — 512x512 torn purple trousers colour map with ALPHA.
  //    Use: material.map with transparent:true, alphaTest ~0.5, side: DoubleSide.
  //    Returned texture is a CanvasTexture with alpha (ragged hem cut out).
  // =====================================================================
  function hulkPants(seed) {
    const rand = rng(seed || 0x9A47);
    const S = 512;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    ctx.clearRect(0, 0, S, S);

    // draw the trouser panel into a temp canvas, then cut the ragged hem with destination-out
    const body = makeCanvas(S, S), b = body.getContext('2d');
    // purple denim base
    const g = b.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, '#5a2a8a');
    g.addColorStop(0.6, '#4a2175');
    g.addColorStop(1, '#3a1a5c');
    b.fillStyle = g; b.fillRect(0, 0, S, S);

    // denim twill: diagonal weave lines
    b.save();
    b.globalAlpha = 0.14;
    b.strokeStyle = '#2a1145';
    b.lineWidth = 1;
    for (let i = -S; i < S * 2; i += 4) {
      b.beginPath(); b.moveTo(i, 0); b.lineTo(i + S, S); b.stroke();
    }
    b.globalAlpha = 0.08;
    b.strokeStyle = '#c8a8ff';
    for (let i = -S; i < S * 2; i += 7) {
      b.beginPath(); b.moveTo(i, S); b.lineTo(i + S, 0); b.stroke();
    }
    b.restore();

    // faded/worn areas
    for (let i = 0; i < 22; i++) {
      blob(b, rand() * S, rand() * S, 30 + rand() * 80, 'rgba(190,150,240,' + (0.05 + rand() * 0.10) + ')');
    }
    // darker dirt / grime blotches
    for (let i = 0; i < 26; i++) {
      blob(b, rand() * S, rand() * S, 20 + rand() * 70, 'rgba(20,8,35,' + (0.10 + rand() * 0.15) + ')');
    }

    // patches (rectangular, stitched) — 3 patches
    const patches = [
      { x: 90, y: 150, w: 90, h: 70, col: '#6b3aa0' },
      { x: 300, y: 250, w: 110, h: 80, col: '#3f1c66' },
      { x: 180, y: 350, w: 80, h: 60, col: '#7a48b0' }
    ];
    for (const p of patches) {
      b.save();
      b.fillStyle = p.col;
      b.fillRect(p.x, p.y, p.w, p.h);
      b.strokeStyle = 'rgba(240,225,255,0.55)';
      b.lineWidth = 2;
      b.setLineDash([6, 5]);
      b.strokeRect(p.x + 3, p.y + 3, p.w - 6, p.h - 6);
      b.restore();
    }

    // torn waistband (top): ragged cut with a belt line
    b.fillStyle = '#2e1248';
    b.fillRect(0, 0, S, 40);
    b.fillStyle = 'rgba(255,255,255,0.06)';
    b.fillRect(0, 36, S, 4);

    // weave grain
    grain(b, S, S, rand, 9000, 0.05);

    // --- copy the body onto the main canvas, then punch ragged tears
    ctx.drawImage(body, 0, 0);

    // 1) ragged bottom hem: destination-out notches along the bottom
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.moveTo(0, S);
    let x = 0;
    while (x <= S) {
      const drop = 40 + rand() * 90;      // how far up the tear goes
      const w = 14 + rand() * 40;
      ctx.lineTo(x, S - drop);
      ctx.lineTo(x + w * 0.5, S - drop - 10 - rand() * 22);
      ctx.lineTo(x + w, S - drop * (0.5 + rand() * 0.5));
      x += w;
    }
    ctx.lineTo(S, S);
    ctx.closePath();
    ctx.fill();

    // 2) ragged top waistband: a few bites out of the top edge
    ctx.beginPath();
    x = 0;
    while (x <= S) {
      const drop = 4 + rand() * 26;
      const w = 18 + rand() * 46;
      ctx.lineTo(x, drop);
      ctx.lineTo(x + w, drop * (0.4 + rand() * 0.6));
      x += w;
    }
    ctx.lineTo(S, 0);
    ctx.closePath();
    ctx.fill();

    // 3) random holes / rips in the fabric
    for (let i = 0; i < 7; i++) {
      const hx = rand() * S, hy = 80 + rand() * (S - 200);
      const hr = 8 + rand() * 26;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 2; a += 0.5) {
        const rr = hr * (0.6 + rand() * 0.8);
        ctx.lineTo(hx + Math.cos(a) * rr, hy + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const t = toTexture(c, { wrap: true });
    t.userData = { size: 512, use: 'torn purple trousers colour map (alpha cut-out, alphaTest)' };
    return t;
  }

  // =====================================================================
  // 6) heatVisionBeam() — 128x256 ADDITIVE beam texture for a laser cone.
  //    Use: MeshBasicMaterial { map, blending: AdditiveBlending, transparent:true,
  //    depthWrite:false } on a cone/cylinder; map is white-hot core -> red falloff.
  //    U across the beam width (bright centre), V along the beam length.
  // =====================================================================
  function heatVisionBeam(seed) {
    const rand = rng(seed || 0xBEA3);
    const W = 128, H = 256;
    const c = makeCanvas(W, H), ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    // horizontal gradient: transparent edges -> red-orange -> white-hot core
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0.00, 'rgba(255,60,0,0)');
    g.addColorStop(0.22, 'rgba(255,60,0,0.25)');
    g.addColorStop(0.38, 'rgba(255,90,20,0.80)');
    g.addColorStop(0.50, 'rgba(255,245,225,1.0)');
    g.addColorStop(0.62, 'rgba(255,90,20,0.80)');
    g.addColorStop(0.78, 'rgba(255,60,0,0.25)');
    g.addColorStop(1.00, 'rgba(255,60,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // vertical fade: slightly stronger at the origin (top), fading at the tip
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    const vg = ctx.createLinearGradient(0, 0, 0, H);
    vg.addColorStop(0, 'rgba(255,255,255,1)');
    vg.addColorStop(0.75, 'rgba(255,255,255,0.85)');
    vg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // faint energy flicker streaks along the beam
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 30; i++) {
      const y = rand() * H;
      ctx.fillStyle = 'rgba(255,200,150,' + (0.04 + rand() * 0.08) + ')';
      ctx.fillRect(0, y, W, 1 + rand() * 2);
    }
    ctx.restore();

    const t = toTexture(c);
    t.userData = { size: '128x256', use: 'additive heat-vision beam / cone' };
    return t;
  }

  // =====================================================================
  // 7) shockwaveRing() — 256x256 ADDITIVE ring texture for a ground-smash shockwave.
  //    Use: plane lying flat on the ground (or camera-facing sprite) with
  //    AdditiveBlending, transparent:true, depthWrite:false; animate scale + opacity.
  // =====================================================================
  function shockwaveRing(seed) {
    const rand = rng(seed || 0x5417);
    const S = 256;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    ctx.clearRect(0, 0, S, S);
    const cx = S / 2, cy = S / 2;

    // bright ring: radial gradient peaking at r ~ 0.72 of half-size, fading outward
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, S / 2);
    g.addColorStop(0.00, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,240,210,0.05)');
    g.addColorStop(0.62, 'rgba(255,230,180,0.35)');
    g.addColorStop(0.72, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.80, 'rgba(255,190,120,0.55)');
    g.addColorStop(0.92, 'rgba(255,140,70,0.15)');
    g.addColorStop(1.00, 'rgba(255,120,50,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // dust noise: small specks concentrated around the ring band
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 700; i++) {
      const a = rand() * Math.PI * 2;
      const r = (0.62 + rand() * 0.28) * (S / 2);
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      const sz = 1 + rand() * 2.5;
      ctx.fillStyle = 'rgba(255,235,200,' + (0.10 + rand() * 0.35) + ')';
      ctx.fillRect(px, py, sz, sz);
    }
    ctx.restore();

    // slight asymmetry: a couple of brighter arcs so the ring isn't perfectly even
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const a0 = rand() * Math.PI * 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 5 + rand() * 8;
      ctx.beginPath();
      ctx.arc(cx, cy, (S / 2) * 0.72, a0, a0 + 0.3 + rand() * 0.5);
      ctx.stroke();
    }
    ctx.restore();

    const t = toTexture(c);
    t.userData = { size: 256, use: 'additive ground shockwave ring' };
    return t;
  }

  // =====================================================================
  // 8) impactFlash() — 128x128 radial flash sprite.
  //    Use: THREE.Sprite (SpriteMaterial map, AdditiveBlending, transparent,
  //    depthWrite:false) at the point of impact; scale up quickly then fade.
  // =====================================================================
  function impactFlash(seed) {
    const rand = rng(seed || 0xF1A5);
    const S = 128;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    ctx.clearRect(0, 0, S, S);
    const cx = S / 2, cy = S / 2;

    // white-hot core -> yellow -> orange -> transparent
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, S / 2);
    g.addColorStop(0.00, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.18, 'rgba(255,250,220,0.95)');
    g.addColorStop(0.40, 'rgba(255,200,90,0.60)');
    g.addColorStop(0.68, 'rgba(255,120,40,0.22)');
    g.addColorStop(1.00, 'rgba(255,80,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // 4-point star spikes
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(cx, cy);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      const sg = ctx.createLinearGradient(0, 0, 0, -S / 2);
      sg.addColorStop(0, 'rgba(255,255,240,0.85)');
      sg.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(-5, 0); ctx.lineTo(0, -S / 2 + 6 + rand() * 8); ctx.lineTo(5, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    const t = toTexture(c);
    t.userData = { size: 128, use: 'additive impact flash sprite' };
    return t;
  }

  // Convenience bundle: call once, get all eight textures.
  function all(seed) {
    const s = seed || 1234;
    return {
      supermanChest: supermanChest(s + 1),
      supermanSuit: supermanSuit(s + 2),
      supermanCape: supermanCape(s + 3),
      hulkSkin: hulkSkin(s + 4),
      hulkPants: hulkPants(s + 5),
      heatVisionBeam: heatVisionBeam(s + 6),
      shockwaveRing: shockwaveRing(s + 7),
      impactFlash: impactFlash(s + 8)
    };
  }

  return {
    supermanChest: supermanChest,
    supermanSuit: supermanSuit,
    supermanCape: supermanCape,
    hulkSkin: hulkSkin,
    hulkPants: hulkPants,
    heatVisionBeam: heatVisionBeam,
    shockwaveRing: shockwaveRing,
    impactFlash: impactFlash,
    all: all
  };
}

// --- Standalone single-texture entry points: THREE is always the first argument ---
// (Each builds the factory set for the given THREE instance and calls one factory.)
function supermanChest(THREE, seed) { return heroTextures(THREE).supermanChest(seed); }
function supermanSuit(THREE, seed) { return heroTextures(THREE).supermanSuit(seed); }
function supermanCape(THREE, seed) { return heroTextures(THREE).supermanCape(seed); }
function hulkSkin(THREE, seed) { return heroTextures(THREE).hulkSkin(seed); }
function hulkPants(THREE, seed) { return heroTextures(THREE).hulkPants(seed); }
function heatVisionBeam(THREE, seed) { return heroTextures(THREE).heatVisionBeam(seed); }
function shockwaveRing(THREE, seed) { return heroTextures(THREE).shockwaveRing(seed); }
function impactFlash(THREE, seed) { return heroTextures(THREE).impactFlash(seed); }

// Node/browser-global export guard (harmless in the single-file editor).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    heroTextures: heroTextures,
    supermanChest: supermanChest,
    supermanSuit: supermanSuit,
    supermanCape: supermanCape,
    hulkSkin: hulkSkin,
    hulkPants: hulkPants,
    heatVisionBeam: heatVisionBeam,
    shockwaveRing: shockwaveRing,
    impactFlash: impactFlash
  };
}
