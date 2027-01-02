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
    t.colorSpace = (opts && opts.linear) ? THREE.NoColorSpace : THREE.SRGBColorSpace;   // v40: normal / roughness maps stay linear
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

  // ---------- v40: shared helpers for the realism pass ----------
  // soft blur of a canvas in place (Chromium supports ctx.filter; the try/catch keeps older engines alive)
  function blurCanvas(cv, px) {
    const g = cv.getContext('2d');
    try {
      const c2 = makeCanvas(cv.width, cv.height), g2 = c2.getContext('2d');
      g2.filter = 'blur(' + px + 'px)';
      g2.drawImage(cv, 0, 0);
      g.filter = 'none';
      g.clearRect(0, 0, cv.width, cv.height);
      g.drawImage(c2, 0, 0);
    } catch (e) { /* no canvas filter: keep the crisp height field */ }
    return cv;
  }

  // height (luminance) canvas -> tangent-space normal map canvas. wrap=true makes it tile.
  function heightToNormal(hc, strength, wrap) {
    const w = hc.width, h = hc.height;
    const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
    const out = makeCanvas(w, h), octx = out.getContext('2d');
    const img = octx.createImageData(w, h), d = img.data;
    const s = (strength === undefined) ? 2 : strength;
    const H = function (x, y) {
      if (wrap) { x = ((x % w) + w) % w; y = ((y % h) + h) % h; }
      else { x = x < 0 ? 0 : (x > w - 1 ? w - 1 : x); y = y < 0 ? 0 : (y > h - 1 ? h - 1 : y); }
      return src[(y * w + x) * 4] / 255;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (H(x + 1, y) - H(x - 1, y)) * s;      // +u
        const dy = (H(x, y + 1) - H(x, y - 1)) * s;      // +row == -v after flipY, so ny = +dy is OpenGL (+Y up)
        let nx = -dx, ny = dy, nz = 1;
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        const i = (y * w + x) * 4;
        d[i]     = Math.round((nx / l * 0.5 + 0.5) * 255);
        d[i + 1] = Math.round((ny / l * 0.5 + 0.5) * 255);
        d[i + 2] = Math.round((nz / l * 0.5 + 0.5) * 255);
        d[i + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    return out;
  }

  // height canvas -> normal CanvasTexture (linear colour space, never sRGB)
  function normalFromHeight(hc, strength, wrap) {
    const t = toTexture(heightToNormal(hc, strength, wrap), { linear: true, wrap: !!wrap });
    t.userData = { normalMap: true };
    return t;
  }

  // linear-space grayscale CanvasTexture (roughness / metalness maps)
  function grayTexture(cv, wrap) {
    const t = toTexture(cv, { linear: true, wrap: !!wrap });
    t.userData = { dataMap: true };
    return t;
  }

  // ---- S-shield geometry, shared by the colour / normal / roughness maps (1024 design space) ----
  // k = inset amount; the shape shrinks about its own centre.
  function sShieldPath(ctx, k) {
    const s = 1 - (k || 0) * 0.0016;
    const X = function (x) { return 512 + (x - 512) * s; };
    const Y = function (y) { return 528 + (y - 528) * s; };
    ctx.beginPath();
    ctx.moveTo(X(512), Y(118));                                             // top centre peak
    ctx.bezierCurveTo(X(676), Y(126), X(822), Y(148), X(946), Y(208));      // right shoulder
    ctx.bezierCurveTo(X(932), Y(330), X(912), Y(430), X(886), Y(508));      // right flank -> widest point
    ctx.bezierCurveTo(X(802), Y(704), X(680), Y(842), X(512), Y(938));      // right lower edge -> bottom point
    ctx.bezierCurveTo(X(344), Y(842), X(222), Y(704), X(138), Y(508));      // left lower edge
    ctx.bezierCurveTo(X(112), Y(430), X(92), Y(330), X(78), Y(208));        // left flank
    ctx.bezierCurveTo(X(202), Y(148), X(348), Y(126), X(512), Y(118));      // left shoulder -> top peak
    ctx.closePath();
  }

  // the bold 'S' as a stroked centre-line (even weight, font-independent, original drawing)
  function sSStroke(ctx, width) {
    ctx.lineWidth = width || 120;
    ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(772, 430);                                                   // top-right terminal
    ctx.bezierCurveTo(742, 320, 640, 244, 512, 244);                        // top arc -> crown
    ctx.bezierCurveTo(390, 244, 300, 306, 300, 372);                        // left shoulder of the S
    ctx.bezierCurveTo(300, 452, 380, 484, 520, 502);                        // into the spine
    ctx.bezierCurveTo(650, 520, 724, 546, 724, 612);                        // spine -> lower bowl
    ctx.bezierCurveTo(724, 686, 630, 736, 512, 736);                        // bottom arc
    ctx.bezierCurveTo(390, 736, 296, 676, 268, 574);                        // bottom-left terminal
  }

  // stroke the S (path points are baked in device space, so the transform is live while stroking)
  function sSPath(ctx, width, style) {
    sSStroke(ctx, width);
    if (style) ctx.strokeStyle = style;
    ctx.stroke();
  }

  // =====================================================================
  // 1) supermanChest() — 1024x1024 S-shield decal, transparent background.
  //    v40: bevelled gold border, red enamel field, gold 'S', gloss + wear.
  //    Use: plane (or decal) on the chest, MeshPhysicalMaterial map, transparent:true,
  //    alphaTest ~0.4, polygonOffset so it sits over the suit.
  //    Pairs with supermanChestNormal() / supermanChestRough() (identical layout).
  // =====================================================================
  function supermanChest(seed) {
    const rand = rng(seed || 0x5C0DE1);
    const S = 1024;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    ctx.clearRect(0, 0, S, S);

    // --- 1. gold border: the full shield, lit from the top-left so the rim reads as a bevel
    ctx.save();
    sShieldPath(ctx, 0);
    const goldG = ctx.createLinearGradient(140, 90, 880, 940);
    goldG.addColorStop(0.00, '#fff6bc');
    goldG.addColorStop(0.14, '#f4d471');
    goldG.addColorStop(0.36, '#cda033');
    goldG.addColorStop(0.56, '#f0cd6a');
    goldG.addColorStop(0.78, '#a2761e');
    goldG.addColorStop(1.00, '#6b4910');
    ctx.fillStyle = goldG;
    ctx.fill();
    ctx.restore();

    // --- 2. red enamel field, inset so the gold reads as a border, with a contact shadow rim
    ctx.save();
    sShieldPath(ctx, 42);
    const redG = ctx.createRadialGradient(392, 268, 40, 512, 540, 660);
    redG.addColorStop(0.00, '#f43b42');
    redG.addColorStop(0.30, '#db2029');
    redG.addColorStop(0.66, '#ab131c');
    redG.addColorStop(1.00, '#6b0a10');
    ctx.fillStyle = redG;
    ctx.fill();
    ctx.restore();
    ctx.save();
    sShieldPath(ctx, 42);
    ctx.strokeStyle = 'rgba(56,3,7,0.62)'; ctx.lineWidth = 9; ctx.stroke();
    ctx.restore();

    // --- 3. bevel highlights: a bright lip on the outer gold edge and a soft inner shade
    ctx.save();
    sShieldPath(ctx, 2);
    ctx.strokeStyle = 'rgba(255,248,200,0.80)'; ctx.lineWidth = 6; ctx.stroke();
    ctx.restore();
    ctx.save();
    sShieldPath(ctx, 26);
    ctx.strokeStyle = 'rgba(92,62,6,0.42)'; ctx.lineWidth = 5; ctx.stroke();
    ctx.restore();

    // --- 4. the 'S' in gold with its own bevel (dark drop, gold body, lit upper edge)
    ctx.save();
    ctx.translate(6, 10); sSPath(ctx, 120, 'rgba(46,4,8,0.50)'); ctx.translate(-6, -10);   // contact shadow on the enamel
    const sG = ctx.createLinearGradient(300, 180, 720, 700);
    sG.addColorStop(0.00, '#fff4b4');
    sG.addColorStop(0.32, '#f3d271');
    sG.addColorStop(0.66, '#c69530');
    sG.addColorStop(1.00, '#8a6214');
    sSPath(ctx, 120, sG);
    ctx.save();
    ctx.translate(-4, -5); sSPath(ctx, 104, 'rgba(255,251,224,0.34)'); ctx.restore();
    ctx.save();
    ctx.translate(5, 6); sSPath(ctx, 78, 'rgba(74,42,4,0.30)'); ctx.restore();
    ctx.restore();

    // --- 5. gloss: one broad diagonal sheen band + two sharp speculars, clipped to the shield
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const sh = ctx.createLinearGradient(110, 80, 800, 880);
    sh.addColorStop(0.00, 'rgba(255,255,255,0)');
    sh.addColorStop(0.26, 'rgba(255,255,255,0.24)');
    sh.addColorStop(0.40, 'rgba(255,255,255,0.04)');
    sh.addColorStop(0.58, 'rgba(255,255,255,0)');
    sh.addColorStop(0.74, 'rgba(255,255,255,0.11)');
    sh.addColorStop(1.00, 'rgba(255,255,255,0)');
    ctx.fillStyle = sh; ctx.fillRect(0, 0, S, S);
    ctx.save();
    ctx.translate(300, 190); ctx.rotate(-0.62);
    const sp = ctx.createLinearGradient(0, 0, 250, 0);
    sp.addColorStop(0, 'rgba(255,255,255,0)');
    sp.addColorStop(0.5, 'rgba(255,255,255,0.34)');
    sp.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sp; ctx.fillRect(0, 0, 250, 26);
    ctx.restore();
    ctx.restore();

    // --- 6. wear: light scuffs, faint edge darkening and grain so it is not vector-flat
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 46; i++) blob(ctx, rand() * S, rand() * S, 10 + rand() * 34, 'rgba(0,0,0,0.055)');
    for (let i = 0; i < 26; i++) {
      const x = rand() * S, y = rand() * S, l = 20 + rand() * 70, a = rand() * Math.PI;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.03 + rand() * 0.07) + ')';
      ctx.lineWidth = 0.8 + rand();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    }
    grain(ctx, S, S, rand, 5200, 0.05);
    ctx.restore();

    const t = toTexture(c);
    t.userData = { size: 1024, use: 'chest decal (transparent plane)' };
    return t;
  }

  // =====================================================================
  // 1b) supermanChestNormal() — 512x512 bevel normal map for the shield.
  //     Border and 'S' stand proud, the enamel field is recessed.
  // =====================================================================
  function supermanChestNormal(seed) {
    const S = 512;
    const h = makeCanvas(S, S), g = h.getContext('2d');
    g.fillStyle = '#000000'; g.fillRect(0, 0, S, S);
    g.save();
    g.scale(S / 1024, S / 1024);
    sShieldPath(g, 0); g.fillStyle = '#585858'; g.fill();          // gold border plateau
    sShieldPath(g, 42); g.fillStyle = '#3a3a3a'; g.fill();          // enamel: recessed
    sSPath(g, 120, '#8e8e8e');                                      // the S stands proud
    g.restore();
    blurCanvas(h, 4.5);
    return normalFromHeight(h, 3.4, false);
  }

  // =====================================================================
  // 1c) supermanChestRough() — 512x512 roughness map (G channel):
  //     gold satin ~0.22, enamel gloss ~0.09, gold S ~0.16, plus dust.
  // =====================================================================
  function supermanChestRough(seed) {
    const rand = rng(seed || 0x5C0DE2);
    const S = 512;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    ctx.fillStyle = 'rgb(128,128,128)'; ctx.fillRect(0, 0, S, S);
    ctx.save();
    ctx.scale(S / 1024, S / 1024);
    sShieldPath(ctx, 0); ctx.fillStyle = 'rgb(58,58,58)'; ctx.fill();
    sShieldPath(ctx, 42); ctx.fillStyle = 'rgb(24,24,24)'; ctx.fill();
    sSPath(ctx, 120, 'rgb(42,42,42)');
    ctx.restore();
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.02 + rand() * 0.07) + ')';
      ctx.fillRect(rand() * S, rand() * S, 1 + rand() * 2, 1 + rand() * 2);
    }
    return grayTexture(c, false);
  }

  // =====================================================================
  // 2) supermanSuit() — 1024x1024 blue suit fabric COLOUR MAP (v40).
  //    Fine diagonal knit, stitched shoulder + side seams, subtle muscle gradient.
  //    Pairs with supermanSuitNormal() / supermanSuitRough() (same UV layout, 1024).
  // =====================================================================
  function supermanSuit(seed) {
    const rand = rng(seed || 0x50E17);
    const S = 1024;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');

    // base blue: lifted toward the shoulders, deeper toward the hem
    const g = ctx.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0.00, '#3472d2');
    g.addColorStop(0.45, '#2b60c2');
    g.addColorStop(0.80, '#244ea6');
    g.addColorStop(1.00, '#1e3f8c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);

    // --- muscle shading via a subtle gradient: lit chest dome, pec split, darker flanks/waist
    ctx.save();
    const pg = ctx.createRadialGradient(512, 292, 40, 512, 292, 430);
    pg.addColorStop(0.00, 'rgba(150,205,255,0.22)');
    pg.addColorStop(0.55, 'rgba(140,195,255,0.07)');
    pg.addColorStop(1.00, 'rgba(140,195,255,0)');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.ellipse(512, 292, 380, 250, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // form shadow: soft elliptical lobes only — no hard-edged shapes (the anatomy-aligned
    // muscle shading is done in the material's fragment shader, see buildHeroes)
    ctx.save();
    const lobe = function (x, y, rx, ry, rgba) {
      const gg = ctx.createRadialGradient(x, y, 0, x, y, 1);
      gg.addColorStop(0, rgba);
      gg.addColorStop(1, rgba.replace(/[\d.]+\)$/, '0)'));
      ctx.save();
      ctx.translate(x, y); ctx.scale(rx, ry); ctx.translate(-x, -y);
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(x, y, 1, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    };
    lobe(512, 430, 150, 210, 'rgba(8,22,56,0.13)');          // sternum / centre-line shade
    lobe(430, 250, 190, 150, 'rgba(150,205,255,0.10)');      // lit pec
    lobe(600, 250, 190, 150, 'rgba(150,205,255,0.10)');      // lit pec
    lobe(512, 700, 260, 190, 'rgba(8,22,56,0.12)');          // waist shade
    lobe(120, 512, 190, 620, 'rgba(6,18,48,0.22)');          // left flank
    lobe(904, 512, 190, 620, 'rgba(6,18,48,0.22)');          // right flank
    ctx.restore();

    // --- fine diagonal knit: two crossing ridge families (twill), light + dark every other row
    ctx.save();
    ctx.lineWidth = 1;
    for (let d = -S; d < S * 2; d += 4) {
      const light = ((d / 4) & 1) === 0;
      ctx.strokeStyle = light ? 'rgba(205,232,255,0.075)' : 'rgba(8,22,54,0.085)';
      ctx.beginPath(); ctx.moveTo(d, 0); ctx.lineTo(d + S, S); ctx.stroke();
    }
    for (let d = -S; d < S * 2; d += 4) {
      const light = ((d / 4) & 1) === 0;
      ctx.strokeStyle = light ? 'rgba(205,232,255,0.040)' : 'rgba(8,22,54,0.050)';
      ctx.beginPath(); ctx.moveTo(d + S, 0); ctx.lineTo(d, S); ctx.stroke();
    }
    ctx.restore();

    // --- seams: shoulder yoke lines across the top of each torso island, side seams down the flanks
    ctx.save();
    ctx.lineCap = 'butt';
    const seam = function (pts, w, a) {
      ctx.strokeStyle = 'rgba(6,18,46,' + a + ')'; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(190,220,255,' + (a * 0.55) + ')'; ctx.lineWidth = w * 0.5;
      ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    // shirt-front island (upper-left of the MakeHuman clothes atlas): shoulder yoke + side seams
    seam([[118, 372], [206, 344], [300, 356]], 4, 0.34);
    seam([[92, 396], [104, 560], [126, 668]], 4, 0.30);
    seam([[292, 386], [306, 540], [300, 660]], 4, 0.28);
    // shirt-back island (lower-left): matching yoke + sides
    seam([[70, 792], [186, 758], [300, 778]], 4, 0.30);
    seam([[54, 820], [70, 940], [96, 1010]], 4, 0.26);
    seam([[300, 800], [318, 920], [310, 1006]], 4, 0.26);
    ctx.restore();

    // --- broad low-frequency tonal variation so the fabric is not flat
    for (let i = 0; i < 18; i++) blob(ctx, rand() * S, rand() * S, 80 + rand() * 160, 'rgba(20,50,110,0.05)');
    for (let i = 0; i < 10; i++) blob(ctx, rand() * S, rand() * S, 70 + rand() * 140, 'rgba(150,200,255,0.035)');
    grain(ctx, S, S, rand, 9000, 0.03);

    const t = toTexture(c, { wrap: true });
    t.userData = { size: 1024, use: 'suit colour map (composited over the clothes map)' };
    return t;
  }

  // =====================================================================
  // 2b) supermanSuitNormal() — 1024x1024 fabric weave normal map (tiles).
  //     Fine diagonal knit ridges + raised stitch seams. linear colour space.
  // =====================================================================
  function supermanSuitNormal(seed) {
    const rand = rng(seed || 0x50E18);
    const S = 1024;
    const h = makeCanvas(S, S), ctx = h.getContext('2d');
    ctx.fillStyle = '#666666'; ctx.fillRect(0, 0, S, S);

    // twill ridges: +45 deg lit, -45 deg grooved
    ctx.lineWidth = 2;
    for (let d = -S; d < S * 2; d += 8) {
      ctx.strokeStyle = 'rgba(255,255,255,0.80)';
      ctx.beginPath(); ctx.moveTo(d, 0); ctx.lineTo(d + S, S); ctx.stroke();
    }
    for (let d = -S; d < S * 2; d += 8) {
      ctx.strokeStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.moveTo(d + S, 0); ctx.lineTo(d, S); ctx.stroke();
    }
    // knit loops: small bright knots on the 8px lattice (keeps the tile seamless)
    for (let i = 0; i < 9000; i++) {
      const x = Math.floor(rand() * (S / 8)) * 8, y = Math.floor(rand() * (S / 8)) * 8;
      ctx.fillStyle = 'rgba(255,255,255,' + (0.10 + rand() * 0.22) + ')';
      ctx.fillRect(x, y, 2, 2);
    }
    blurCanvas(h, 1.2);

    // stitched seams sit proud of the weave
    ctx.save();
    ctx.lineCap = 'butt';
    const seam = function (pts, w) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    };
    seam([[118, 372], [206, 344], [300, 356]], 7);
    seam([[92, 396], [104, 560], [126, 668]], 7);
    seam([[292, 386], [306, 540], [300, 660]], 7);
    seam([[70, 792], [186, 758], [300, 778]], 7);
    seam([[54, 820], [70, 940], [96, 1010]], 7);
    seam([[300, 800], [318, 920], [310, 1006]], 7);
    ctx.restore();
    blurCanvas(h, 1.6);

    return normalFromHeight(h, 1.7, true);
  }

  // =====================================================================
  // 2c) supermanSuitRough() — 1024x1024 roughness map (G channel).
  //     Knit valleys rougher (~0.74), ridges smoother (~0.52), seams rougher.
  //     Multiply by material.roughness (set to 1.0 so this map is the value).
  // =====================================================================
  function supermanSuitRough(seed) {
    const rand = rng(seed || 0x50E19);
    const S = 1024;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    ctx.fillStyle = 'rgb(162,162,162)'; ctx.fillRect(0, 0, S, S);      // ~0.64 base

    // weave: alternate ridge / valley
    ctx.lineWidth = 2;
    for (let d = -S; d < S * 2; d += 8) {
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';                    // valley = rougher
      ctx.beginPath(); ctx.moveTo(d, 0); ctx.lineTo(d + S, S); ctx.stroke();
    }
    for (let d = -S; d < S * 2; d += 8) {
      ctx.strokeStyle = 'rgba(0,0,0,0.30)';                          // ridge = smoother (a little sheen)
      ctx.beginPath(); ctx.moveTo(d + S, 0); ctx.lineTo(d, S); ctx.stroke();
    }
    blurCanvas(c, 1.1);

    // seams are duller than the cloth
    ctx.save();
    ctx.lineCap = 'butt';
    const seam = function (pts, w) {
      ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    };
    seam([[118, 372], [206, 344], [300, 356]], 8);
    seam([[92, 396], [104, 560], [126, 668]], 8);
    seam([[292, 386], [306, 540], [300, 660]], 8);
    seam([[70, 792], [186, 758], [300, 778]], 8);
    seam([[54, 820], [70, 940], [96, 1010]], 8);
    seam([[300, 800], [318, 920], [310, 1006]], 8);
    ctx.restore();

    // worn/smoother patches + dust so it never reads as a constant
    for (let i = 0; i < 26; i++) blob(ctx, rand() * S, rand() * S, 60 + rand() * 160, 'rgba(0,0,0,0.10)');
    for (let i = 0; i < 20; i++) blob(ctx, rand() * S, rand() * S, 50 + rand() * 130, 'rgba(255,255,255,0.07)');
    grain(ctx, S, S, rand, 9000, 0.05);

    return grayTexture(c, true);
  }

  // =====================================================================
  // 3) supermanCape() — 512x1024 red cape cloth colour map (v40).
  //    Twill weave + folds + hem + collar seam. This is the OUTER (bright) face.
  //    supermanCapeInner() is the same cloth, darker, for the lining that faces the body.
  // =====================================================================
  function capeMap(seed, inner) {
    const rand = rng(seed || 0xCA9E);
    const W = 512, H = 1024;
    const c = makeCanvas(W, H), ctx = c.getContext('2d');

    // deep red base, slightly darker at the bottom (in shadow)
    const g = ctx.createLinearGradient(0, 0, 0, H);
    if (inner) { g.addColorStop(0, '#780d12'); g.addColorStop(0.6, '#660a0f'); g.addColorStop(1, '#4c070b'); }
    else       { g.addColorStop(0, '#b2121a'); g.addColorStop(0.6, '#9c0f16'); g.addColorStop(1, '#7d0c12'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // vertical fold streaks: alternating dark and light soft bands
    for (let i = 0; i < 30; i++) {
      const x = rand() * W, w = 10 + rand() * 46;
      const dark = rand() < 0.68;
      const lg = ctx.createLinearGradient(x, 0, x + w, 0);
      const col = dark ? '40,4,8' : '255,150,140';
      const a = (dark ? 0.10 + rand() * 0.22 : 0.05 + rand() * 0.10) * (inner ? 0.7 : 1);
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
      for (let y = 0; y <= H; y += 64) { x += (rand() - 0.5) * 26; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();

    // --- v40: fine twill weave across the cloth
    ctx.save();
    ctx.lineWidth = 1;
    for (let d = -H; d < W + H; d += 4) {
      const light = ((d / 4) & 1) === 0;
      ctx.strokeStyle = light ? 'rgba(255,190,180,' + (inner ? 0.035 : 0.065) + ')' : 'rgba(40,4,8,' + (inner ? 0.06 : 0.09) + ')';
      ctx.beginPath(); ctx.moveTo(d, 0); ctx.lineTo(d + H, H); ctx.stroke();
    }
    for (let d = -H; d < W + H; d += 4) {
      ctx.strokeStyle = 'rgba(40,4,8,' + (inner ? 0.04 : 0.055) + ')';
      ctx.beginPath(); ctx.moveTo(d + H, 0); ctx.lineTo(d, H); ctx.stroke();
    }
    ctx.restore();

    // hem line near the bottom: a darker band + a stitched line
    ctx.fillStyle = 'rgba(45,3,6,0.35)';
    ctx.fillRect(0, H - 44, W, 44);
    ctx.strokeStyle = 'rgba(255,210,200,' + (inner ? 0.12 : 0.22) + ')';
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
      blob(ctx, rand() * W, rand() * H, 60 + rand() * 120, inner ? 'rgba(255,120,110,0.025)' : 'rgba(255,120,110,0.04)');
    }
    return c;
  }

  function supermanCape(seed) {
    const t = toTexture(capeMap(seed || 0xCA9E, false), { wrap: true });
    t.userData = { size: '512x1024', use: 'cape cloth colour map (outer face)' };
    return t;
  }

  // the lining that faces the body: same weave, roughly half the value and a touch cooler
  function supermanCapeInner(seed) {
    const t = toTexture(capeMap((seed || 0xCA9E) ^ 0x1F, true), { wrap: true });
    t.userData = { size: '512x1024', use: 'cape cloth colour map (inner / lining face)' };
    return t;
  }

  // =====================================================================
  // 3c) supermanCapeNormal() — 512x1024 twill weave + fold normal map.
  // =====================================================================
  function supermanCapeNormal(seed) {
    const rand = rng(seed || 0xCA9F);
    const W = 512, H = 1024;
    const h = makeCanvas(W, H), ctx = h.getContext('2d');
    ctx.fillStyle = '#666666'; ctx.fillRect(0, 0, W, H);
    ctx.lineWidth = 2;
    for (let d = -H; d < W + H; d += 8) {
      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath(); ctx.moveTo(d, 0); ctx.lineTo(d + H, H); ctx.stroke();
    }
    for (let d = -H; d < W + H; d += 8) {
      ctx.strokeStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath(); ctx.moveTo(d + H, 0); ctx.lineTo(d, H); ctx.stroke();
    }
    blurCanvas(h, 1.2);
    // long soft fold ridges so the cloth has shape even where the mesh is flat
    ctx.save();
    for (let i = 0; i < 14; i++) {
      let x = rand() * W;
      const w = 14 + rand() * 40;
      const gg = ctx.createLinearGradient(x - w, 0, x + w, 0);
      gg.addColorStop(0, 'rgba(255,255,255,0)');
      gg.addColorStop(0.5, 'rgba(255,255,255,' + (0.18 + rand() * 0.2) + ')');
      gg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = gg; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x, 0);
      for (let y = 0; y <= H; y += 64) { x += (rand() - 0.5) * 22; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();
    blurCanvas(h, 3);
    return normalFromHeight(h, 2.2, true);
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

  // =====================================================================
  // 9) supermanSkin() — 1024x1024 skin TINT MAP, multiplied over the MakeHuman
  //    skin map: pores, fine mottling, a little warmth variation. Near-neutral so
  //    the base skin map keeps its own large-scale detail.
  // =====================================================================
  function supermanSkin(seed) {
    const rand = rng(seed || 0x5C1A);
    const S = 1024;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    ctx.fillStyle = '#ece6e2'; ctx.fillRect(0, 0, S, S);

    // low-frequency mottling: warm patches and paler patches (never flat)
    for (let i = 0; i < 90; i++) blob(ctx, rand() * S, rand() * S, 30 + rand() * 90, 'rgba(214,168,150,' + (0.04 + rand() * 0.07) + ')');
    for (let i = 0; i < 70; i++) blob(ctx, rand() * S, rand() * S, 24 + rand() * 70, 'rgba(255,246,240,' + (0.04 + rand() * 0.06) + ')');

    // pores: dark pinpricks with a soft lit lip — the main "this is skin" cue
    for (let i = 0; i < 20000; i++) {
      const x = rand() * S, y = rand() * S, r = 0.6 + rand() * 1.0;
      ctx.fillStyle = 'rgba(110,70,56,' + (0.025 + rand() * 0.055) + ')';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      if (rand() < 0.40) {
        ctx.fillStyle = 'rgba(255,246,240,' + (0.02 + rand() * 0.035) + ')';
        ctx.beginPath(); ctx.arc(x - r * 0.8, y - r * 0.8, r * 0.7, 0, Math.PI * 2); ctx.fill();
      }
    }
    // freckle-ish specks + fine skin grain
    for (let i = 0; i < 520; i++) blob(ctx, rand() * S, rand() * S, 2 + rand() * 4, 'rgba(150,100,78,0.035)');
    grain(ctx, S, S, rand, 9000, 0.03);

    const t = toTexture(c, { wrap: true });
    t.userData = { size: 1024, use: 'skin tint map (multiply over the base skin map)' };
    return t;
  }

  // =====================================================================
  // 9b) supermanSkinRough() — 512x512 roughness map (G channel): a soft sheen
  //     (base ~0.52), pores rougher, oily patches smoother.
  // =====================================================================
  function supermanSkinRough(seed) {
    const rand = rng(seed || 0x5C1B);
    const S = 512;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    ctx.fillStyle = 'rgb(156,156,156)'; ctx.fillRect(0, 0, S, S);          // ~0.61

    // oily patches: smoother (darker)
    for (let i = 0; i < 46; i++) blob(ctx, rand() * S, rand() * S, 30 + rand() * 110, 'rgba(0,0,0,0.12)');
    // dry patches: rougher (lighter)
    for (let i = 0; i < 34; i++) blob(ctx, rand() * S, rand() * S, 24 + rand() * 90, 'rgba(255,255,255,0.12)');
    // pores
    for (let i = 0; i < 11000; i++) {
      const x = rand() * S, y = rand() * S;
      ctx.fillStyle = 'rgba(255,255,255,' + (0.10 + rand() * 0.22) + ')';
      ctx.fillRect(x, y, 1 + rand() * 1.4, 1 + rand() * 1.4);
    }
    blurCanvas(c, 0.6);
    return grayTexture(c, true);
  }

  // =====================================================================
  // 10) supermanHair() — 1024x1024 hair STRAND texture, dark blue-black.
  //     Drawn with source-atop over the GLB hair map so its alpha silhouette survives.
  // =====================================================================
  function supermanHair(seed) {
    const rand = rng(seed || 0x4A1E);
    const S = 1024;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    ctx.fillStyle = '#090b12'; ctx.fillRect(0, 0, S, S);            // blue-black base

    // long strands flowing down the atlas
    for (let i = 0; i < 5200; i++) {
      const x = rand() * S, y0 = rand() * S - 120, len = 90 + rand() * 420;
      const a = 0.05 + rand() * 0.22, t = rand();
      ctx.strokeStyle = t > 0.86 ? 'rgba(104,134,196,' + (a * 1.5) + ')'
        : (t > 0.46 ? 'rgba(44,60,102,' + a + ')' : 'rgba(2,3,8,' + (a * 1.2) + ')');
      ctx.lineWidth = 0.6 + rand() * 1.7;
      ctx.beginPath(); ctx.moveTo(x, y0);
      let px = x, py = y0;
      for (let s = 0; s < 6; s++) { px += (rand() - 0.5) * 16; py += len / 6; ctx.lineTo(px, py); }
      ctx.stroke();
    }
    // a few broad blue sheen bands so the mass is not a black hole
    for (let i = 0; i < 14; i++) {
      const x = rand() * S, w = 20 + rand() * 60;
      const gg = ctx.createLinearGradient(x - w, 0, x + w, 0);
      gg.addColorStop(0, 'rgba(70,96,150,0)');
      gg.addColorStop(0.5, 'rgba(70,96,150,' + (0.05 + rand() * 0.07) + ')');
      gg.addColorStop(1, 'rgba(70,96,150,0)');
      ctx.fillStyle = gg; ctx.fillRect(x - w, 0, w * 2, S);
    }
    grain(ctx, S, S, rand, 12000, 0.03);

    const t = toTexture(c, { wrap: true });
    t.userData = { size: 1024, use: 'hair strand colour map (source-atop over the hair map)' };
    return t;
  }

  // =====================================================================
  // 10b) supermanHairNormal() — 1024x1024 strand normal map.
  // =====================================================================
  function supermanHairNormal(seed) {
    const rand = rng(seed || 0x4A1F);
    const S = 1024;
    const h = makeCanvas(S, S), ctx = h.getContext('2d');
    ctx.fillStyle = '#606060'; ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 3800; i++) {
      let x = rand() * S, y = rand() * S - 80;
      const len = 80 + rand() * 360;
      ctx.strokeStyle = rand() < 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 0.8 + rand() * 1.6;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 6; s++) { x += (rand() - 0.5) * 14; y += len / 6; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    blurCanvas(h, 0.8);
    return normalFromHeight(h, 2.0, true);
  }

  // =====================================================================
  // 10c) supermanBrows() — 512x512 brow / lash tint: near-black with a blue cast and
  //      a little strand structure. Used source-atop over the GLB brow / lash maps so
  //      their alpha shape (the actual hairs) is preserved.
  // =====================================================================
  function supermanBrows(seed) {
    const rand = rng(seed || 0xB4A);
    const S = 512;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    ctx.fillStyle = '#0b0a0c'; ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) {
      const x = rand() * S, y = rand() * S;
      ctx.strokeStyle = 'rgba(52,56,74,' + (0.05 + rand() * 0.18) + ')';
      ctx.lineWidth = 0.6 + rand();
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 12, y + 6 + rand() * 16);
      ctx.stroke();
    }
    const t = toTexture(c, { wrap: true });
    t.userData = { size: 512, use: 'brow / lash tint (source-atop, keeps alpha)' };
    return t;
  }

  // =====================================================================
  // v41 FACE SET — eyes, skin normal, lips, face shading, hair strands.
  // The atlas constants below are read off models/human.glb (body + eye mesh UVs);
  // they are what makes a generated map land on the right piece of the face.
  // =====================================================================
  // eye map: two irises, centre + radius in UV (glTF UV space, v down)
  const EYE_IRIS = [{ u: 0.303, v: 0.697, r: 0.127 }, { u: 0.717, v: 0.301, r: 0.127 }];
  const EYE_PUPIL = 0.036;
  // face island of the MakeHuman skin map: the mid-line is v = 0.517, u runs
  // forehead (0.777) -> brow (0.820) -> nose (0.863) -> lips (0.910) -> chin (0.969)
  const FACE_V0 = 0.517;
  const LIP_RECT = { u0: 0.884, v0: 0.488, u1: 0.936, v1: 0.548 };

  // ---------------------------------------------------------------------
  // 11) supermanEye(baseImg) — 512x512 FULL eye map, replaces the GLB amber eye.
  //     Wet near-white sclera (the MakeHuman veins are kept, just lifted), a steel-blue
  //     iris with radial fibres + collarette + dark limbal ring, a crisp black pupil.
  // ---------------------------------------------------------------------
  function supermanEye(baseImg, seed) {
    const rand = rng(seed || 0xE1E5);
    const S = 512;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    ctx.fillStyle = '#e6e3e0'; ctx.fillRect(0, 0, S, S);
    if (baseImg) { try { ctx.drawImage(baseImg, 0, 0, S, S); } catch (e) {} }

    // sclera: the GLB sclera is a dull grey (~165) which is why the eye read as a dark
    // slit. Lift it towards a wet white but hold the red veins back a little.
    const im = ctx.getImageData(0, 0, S, S), d = im.data;
    for (let i = 0, n = S * S; i < n; i++) {
      const o = i * 4;
      const x = (i % S) / S, y = Math.floor(i / S) / S;
      let inIris = false;
      for (let k = 0; k < EYE_IRIS.length; k++) {
        const e = EYE_IRIS[k], dx = x - e.u, dy = y - e.v;
        if (dx * dx + dy * dy < e.r * e.r * 1.14) { inIris = true; break; }
      }
      if (inIris) continue;
      const r = d[o], g = d[o + 1], b = d[o + 2];
      const vein = Math.max(0, r - b);                       // the red veins survive the lift
      const lift = 0.95 - 0.26 * Math.min(1, vein / 55);   // v41: NO lift — the eye sits under a hard key and clipped
      d[o]     = Math.min(255, r * lift * 1.00);
      d[o + 1] = Math.min(255, g * lift * 1.015);
      d[o + 2] = Math.min(255, b * lift * 1.035);
    }
    ctx.putImageData(im, 0, 0);

    // iris / pupil
    for (let k = 0; k < EYE_IRIS.length; k++) {
      const e = EYE_IRIS[k], cx = e.u * S, cy = e.v * S, R = e.r * S, rp = EYE_PUPIL * S;
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
      const g0 = ctx.createRadialGradient(cx, cy, rp * 0.55, cx, cy, R);
      g0.addColorStop(0.00, '#7fa8d4');
      g0.addColorStop(0.30, '#2f6ba3');
      g0.addColorStop(0.68, '#12365c');
      g0.addColorStop(1.00, '#050d17');
      ctx.fillStyle = g0; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      // radial fibres: the texture that makes an iris read as tissue, not a flat disc
      for (let i = 0; i < 460; i++) {
        const a = rand() * Math.PI * 2;
        const r0 = rp * (0.85 + rand() * 0.40), r1 = R * (0.70 + rand() * 0.30);
        const light = rand() < 0.54;
        ctx.strokeStyle = light ? 'rgba(198,224,248,' + (0.08 + rand() * 0.30) + ')'
                                : 'rgba(9,20,36,' + (0.10 + rand() * 0.34) + ')';
        ctx.lineWidth = 0.6 + rand() * 1.5;
        const am = a + (rand() - 0.5) * 0.18;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.quadraticCurveTo(cx + Math.cos(am) * (r0 + r1) * 0.5, cy + Math.sin(am) * (r0 + r1) * 0.5,
                             cx + Math.cos(a + (rand() - 0.5) * 0.12) * r1,
                             cy + Math.sin(a + (rand() - 0.5) * 0.12) * r1);
        ctx.stroke();
      }
      // collarette: the lighter ring that wraps the pupil
      ctx.strokeStyle = 'rgba(210,230,250,0.28)'; ctx.lineWidth = R * 0.10;
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.44, 0, Math.PI * 2); ctx.stroke();
      // limbal ring
      ctx.strokeStyle = 'rgba(4,9,16,0.94)'; ctx.lineWidth = R * 0.19;
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.93, 0, Math.PI * 2); ctx.stroke();
      // pupil
      const gp = ctx.createRadialGradient(cx, cy, 0, cx, cy, rp);
      gp.addColorStop(0.00, '#000000');
      gp.addColorStop(0.80, '#02050a');
      gp.addColorStop(1.00, 'rgba(3,7,13,0)');
      ctx.fillStyle = gp;
      ctx.beginPath(); ctx.arc(cx, cy, rp, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const t = toTexture(c);
    t.flipY = false;                                    // the GLB eye map is a glTF texture
    t.userData = { size: 512, use: 'Superman eye map (sclera lift + steel-blue iris)' };
    return t;
  }

  // ---------------------------------------------------------------------
  // 11b) supermanEyeRough() — 256x256 roughness (G): the sclera is moist but not a
  //      mirror (~0.29), the cornea over the iris is ~0.02 so the iris stays wet and
  //      the clearcoat specular reads as a single sharp highlight.
  // ---------------------------------------------------------------------
  function supermanEyeRough(seed) {
    const S = 256;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    ctx.fillStyle = 'rgb(74,74,74)'; ctx.fillRect(0, 0, S, S);
    for (let k = 0; k < EYE_IRIS.length; k++) {
      const e = EYE_IRIS[k];
      const g = ctx.createRadialGradient(e.u * S, e.v * S, 0, e.u * S, e.v * S, e.r * S);
      g.addColorStop(0.0, 'rgb(5,5,5)');
      g.addColorStop(0.8, 'rgb(14,14,14)');
      g.addColorStop(1.0, 'rgb(74,74,74)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(e.u * S, e.v * S, e.r * S, 0, Math.PI * 2); ctx.fill();
    }
    blurCanvas(c, 1.2);
    const t = grayTexture(c, true);
    t.flipY = false;
    t.userData = { size: 256, use: 'Superman eye roughness (cornea 0.02 / sclera 0.29)' };
    return t;
  }

  // ---------------------------------------------------------------------
  // 11c) supermanSkinNormal() — 1024x1024 pore / micro-relief normal map. Sized so the
  //      relief still reads at a head close-up (~1-2 screen px per pore), not sub-pixel.
  // ---------------------------------------------------------------------
  function supermanSkinNormal(seed) {
    const rand = rng(seed || 0x5C1C);
    const S = 1024;
    const h = makeCanvas(S, S), ctx = h.getContext('2d');
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, S, S);
    // pore clusters: a slow mottling so the relief is not uniform
    for (let i = 0; i < 240; i++) blob(ctx, rand() * S, rand() * S, 18 + rand() * 60, 'rgba(0,0,0,' + (0.03 + rand() * 0.05) + ')');
    // pores: shallow dimples
    for (let i = 0; i < 21000; i++) {
      const x = rand() * S, y = rand() * S, r = 1.1 + rand() * 2.0;
      const a = 0.10 + rand() * 0.22;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,' + a + ')');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    // fine creases
    for (let i = 0; i < 5200; i++) {
      const x = rand() * S, y = rand() * S, l = 5 + rand() * 15, a = rand() * Math.PI;
      ctx.strokeStyle = 'rgba(0,0,0,' + (0.05 + rand() * 0.10) + ')';
      ctx.lineWidth = 0.7 + rand() * 0.9;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    }
    blurCanvas(h, 0.8);
    const t = normalFromHeight(h, 2.2, true);
    t.flipY = false;
    t.userData = { size: 1024, use: 'skin pore / micro-relief normal (blended onto the GLB skin normal)' };
    return t;
  }

  // ---------------------------------------------------------------------
  // 11d) blendNormalMaps(baseImg, detailImg, amount) — add two tangent-space normal
  //      maps (base + amount * detail) and re-normalise. Keeps the GLB's macro skin
  //      normal and adds the generated pore relief on top.
  // ---------------------------------------------------------------------
  function blendNormalMaps(baseImg, detailImg, amount) {
    const w = (baseImg && baseImg.width) || 1024, h = (baseImg && baseImg.height) || 1024;
    const bc = makeCanvas(w, h), bg = bc.getContext('2d');
    bg.drawImage(baseImg, 0, 0, w, h);
    const dc = makeCanvas(w, h), dg = dc.getContext('2d');
    dg.drawImage(detailImg, 0, 0, w, h);
    const bd = bg.getImageData(0, 0, w, h), dd = dg.getImageData(0, 0, w, h);
    const k = (amount === undefined) ? 1 : amount;
    for (let i = 0, n = w * h * 4; i < n; i += 4) {
      let x = (bd.data[i] / 127.5 - 1) + k * (dd.data[i] / 127.5 - 1);
      let y = (bd.data[i + 1] / 127.5 - 1) + k * (dd.data[i + 1] / 127.5 - 1);
      let z = 1;
      const l = Math.sqrt(x * x + y * y + z * z) || 1;
      x /= l; y /= l; z /= l;
      bd.data[i]     = (x * 0.5 + 0.5) * 255;
      bd.data[i + 1] = (y * 0.5 + 0.5) * 255;
      bd.data[i + 2] = (z * 0.5 + 0.5) * 255;
      bd.data[i + 3] = 255;
    }
    bg.putImageData(bd, 0, 0);
    const t = toTexture(bc, { linear: true, wrap: true });
    t.flipY = false;
    t.userData = { normalMap: true, use: 'GLB skin normal + pore relief' };
    return t;
  }

  // ---------------------------------------------------------------------
  // 11e) supermanFaceShade() — 1024x1024 MULTIPLY map: cheek flush, the shadow the
  //      brow throws into the socket, temple / hairline falloff and a cool jaw line.
  //      Painted in the face island of the MakeHuman atlas, so it follows the head
  //      exactly (no world-space mask to drift with the animation).
  // ---------------------------------------------------------------------
  function supermanFaceShade(seed) {
    const rand = rng(seed || 0x5C1D);
    const S = 1024;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, S, S);
    const P = (u, v) => [u * S, v * S];
    // cheek flush (both sides of the mid-line)
    for (const s of [-1, 1]) {
      blob(ctx, P(0.868, FACE_V0 + s * 0.049)[0], P(0.868, FACE_V0 + s * 0.049)[1], 26, 'rgba(226,152,144,0.30)');
      blob(ctx, P(0.872, FACE_V0 + s * 0.040)[0], P(0.872, FACE_V0 + s * 0.040)[1], 15, 'rgba(222,140,132,0.24)');
      // socket shadow under the brow
      blob(ctx, P(0.832, FACE_V0 + s * 0.047)[0], P(0.832, FACE_V0 + s * 0.047)[1], 20, 'rgba(126,108,112,0.34)');
      // temple / hairline falloff
      blob(ctx, P(0.786, FACE_V0 + s * 0.078)[0], P(0.786, FACE_V0 + s * 0.078)[1], 30, 'rgba(140,124,128,0.30)');
      // jaw line: cool, a little darker, so the jaw reads as a plane
      blob(ctx, P(0.948, FACE_V0 + s * 0.052)[0], P(0.948, FACE_V0 + s * 0.052)[1], 26, 'rgba(150,136,142,0.30)');
      blob(ctx, P(0.960, FACE_V0 + s * 0.030)[0], P(0.960, FACE_V0 + s * 0.030)[1], 18, 'rgba(152,138,144,0.24)');
      // side of the face: narrow the head with a soft falloff
      blob(ctx, P(0.870, FACE_V0 + s * 0.115)[0], P(0.870, FACE_V0 + s * 0.115)[1], 40, 'rgba(168,152,154,0.28)');
    }
    // under-nose / philtrum and the chin dimple: a touch of shade for form
    blob(ctx, P(0.940, FACE_V0)[0], P(0.940, FACE_V0)[1], 13, 'rgba(168,146,146,0.26)');
    // forehead: gentle vertical falloff into the hairline
    blob(ctx, P(0.772, FACE_V0)[0], P(0.772, FACE_V0)[1], 34, 'rgba(150,134,138,0.30)');
    blurCanvas(c, 6);
    const t = toTexture(c);
    t.flipY = false;
    t.userData = { size: 1024, use: 'face shading (multiply: cheek flush, socket, temple, jaw)' };
    return t;
  }

  // ---------------------------------------------------------------------
  // 11f) supermanLips(baseImg) — the skin map with the lips deepened to a rose.
  //      The mask is derived from the map itself (the lips are the only red thing in
  //      that island), so the painted lip shape is followed exactly.
  // ---------------------------------------------------------------------
  function supermanLips(baseImg, seed) {
    const S = 1024;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    if (baseImg) { try { ctx.drawImage(baseImg, 0, 0, S, S); } catch (e) {} }
    else { ctx.fillStyle = '#e8c8b4'; ctx.fillRect(0, 0, S, S); }
    const im = ctx.getImageData(0, 0, S, S), d = im.data;
    // whole-map pass: the MakeHuman skin is a very saturated tan and it clips orange under the
    // key. Pull ~14% of the chroma out and cool the blue a touch so the face keeps its form.
    for (let i = 0, n = S * S * 4; i < n; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      d[i]     = r + (l - r) * 0.14;
      d[i + 1] = g + (l - g) * 0.14;
      d[i + 2] = Math.min(255, (b + (l - b) * 0.14) * 1.045);
    }
    const x0 = Math.max(0, Math.floor(LIP_RECT.u0 * S)), x1 = Math.min(S, Math.ceil(LIP_RECT.u1 * S));
    const y0 = Math.max(0, Math.floor(LIP_RECT.v0 * S)), y1 = Math.min(S, Math.ceil(LIP_RECT.v1 * S));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const o = (y * S + x) * 4;
        const r = d[o], g = d[o + 1], b = d[o + 2];
        // the lips are the only place in this island where green drops well below red
        // (skin g/r ~0.84, lip g/r ~0.60) — far cleaner than a red-minus-blue test
        let m = (0.80 - g / Math.max(1, r)) / 0.08;
        if (m <= 0.001) continue;
        if (m > 1) m = 1;
        const k = m * 0.50;
        d[o]     = r + (178 - r) * k;
        d[o + 1] = g + (106 - g) * k;
        d[o + 2] = b + (108 - b) * k;
      }
    }
    ctx.putImageData(im, 0, 0);
    const t = toTexture(c);
    t.flipY = false;
    t.userData = { size: 1024, use: 'skin map with the lips deepened (rose)' };
    return t;
  }

  // ---------------------------------------------------------------------
  // 11g) supermanLipGloss(baseRoughImg) — the skin roughness map with the lip
  //      ellipse dropped to ~0.16, so the lips pick up a wet highlight.
  // ---------------------------------------------------------------------
  function supermanLipGloss(baseRoughImg, seed) {
    const S = 512;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    if (baseRoughImg) { try { ctx.drawImage(baseRoughImg, 0, 0, S, S); } catch (e) {} }
    else { ctx.fillStyle = 'rgb(156,156,156)'; ctx.fillRect(0, 0, S, S); }
    const cx = (LIP_RECT.u0 + LIP_RECT.u1) * 0.5 * S;
    const cy = (LIP_RECT.v0 + LIP_RECT.v1) * 0.5 * S;
    const rx = (LIP_RECT.u1 - LIP_RECT.u0) * 0.47 * S;
    const ry = (LIP_RECT.v1 - LIP_RECT.v0) * 0.45 * S;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0.00, 'rgba(58,58,58,0.90)');
    g.addColorStop(0.60, 'rgba(70,70,70,0.78)');
    g.addColorStop(1.00, 'rgba(156,156,156,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    blurCanvas(c, 2.2);
    const t = grayTexture(c, true);
    t.flipY = false;
    t.userData = { size: 512, use: 'skin roughness with a glossy lip ellipse' };
    return t;
  }

  // ---------------------------------------------------------------------
  // 12) supermanHairStrand() — 1024x1024 RGBA strand-card map: the comb of flyaway
  //     strands over transparency, for the shell layer that sits over the hair cap.
  // ---------------------------------------------------------------------
  function supermanHairStrand(seed) {
    const rand = rng(seed || 0x4A2E);
    const S = 1024;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    ctx.clearRect(0, 0, S, S);
    for (let i = 0; i < 4200; i++) {
      let x = rand() * S, y = rand() * S - 90;
      const len = 70 + rand() * 300, a = 0.30 + rand() * 0.52, t = rand();
      ctx.strokeStyle = t > 0.96 ? 'rgba(40,54,88,' + a + ')'
        : (t > 0.40 ? 'rgba(14,19,34,' + a + ')' : 'rgba(2,3,7,' + a + ')');
      ctx.lineWidth = 0.6 + rand() * 1.2;
      ctx.beginPath(); ctx.moveTo(x, y);
      let px = x, py = y;
      for (let s = 0; s < 6; s++) { px += (rand() - 0.5) * 13; py += len / 6; ctx.lineTo(px, py); }
      ctx.stroke();
    }
    const t = toTexture(c, { wrap: true });
    t.userData = { size: 1024, use: 'hair strand card (alpha) for the shell layer' };
    return t;
  }

  // ---------------------------------------------------------------------
  // 12b) supermanHairEdge(baseImg) — the GLB hair map with its ALPHA only blurred by
  //      ~1 texel. The cutout hairline was stair-stepped; the 1-texel ramp plus
  //      alpha-to-coverage gives a clean anti-aliased edge without losing the hairs.
  // ---------------------------------------------------------------------
  function supermanHairEdge(baseImg, seed) {
    const S = (baseImg && baseImg.width) || 1024;
    const c = makeCanvas(S, S), ctx = c.getContext('2d');
    if (baseImg) { try { ctx.drawImage(baseImg, 0, 0, S, S); } catch (e) {} }
    const im = ctx.getImageData(0, 0, S, S), d = im.data;
    const a0 = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) a0[i] = d[i * 4 + 3];
    for (let y = 1; y < S - 1; y++) {
      for (let x = 1; x < S - 1; x++) {
        const i = y * S + x;
        const s = a0[i] * 4 + a0[i - 1] + a0[i + 1] + a0[i - S] + a0[i + S]
                + a0[i - S - 1] + a0[i - S + 1] + a0[i + S - 1] + a0[i + S + 1];
        d[i * 4 + 3] = s / 12;
      }
    }
    ctx.putImageData(im, 0, 0);
    const t = toTexture(c, { wrap: true });
    t.flipY = false;
    t.userData = { size: S, use: 'GLB hair map, alpha edge softened by 1 texel' };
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
      impactFlash: impactFlash(s + 8),
      // v40 Superman realism set
      supermanChestNormal: supermanChestNormal(s + 9),
      supermanChestRough: supermanChestRough(s + 10),
      supermanSuitNormal: supermanSuitNormal(s + 11),
      supermanSuitRough: supermanSuitRough(s + 12),
      supermanCapeInner: supermanCapeInner(s + 13),
      supermanCapeNormal: supermanCapeNormal(s + 14),
      supermanSkin: supermanSkin(s + 15),
      supermanSkinRough: supermanSkinRough(s + 16),
      supermanHair: supermanHair(s + 17),
      supermanHairNormal: supermanHairNormal(s + 18),
      supermanBrows: supermanBrows(s + 19),
      // v41 face set
      supermanEye: supermanEye(null, s + 20),
      supermanEyeRough: supermanEyeRough(s + 21),
      supermanSkinNormal: supermanSkinNormal(s + 22),
      supermanFaceShade: supermanFaceShade(s + 23),
      supermanHairStrand: supermanHairStrand(s + 24)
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
    // v40 Superman realism set (normal / roughness / inner-face companions)
    supermanChestNormal: supermanChestNormal,
    supermanChestRough: supermanChestRough,
    supermanSuitNormal: supermanSuitNormal,
    supermanSuitRough: supermanSuitRough,
    supermanCapeInner: supermanCapeInner,
    supermanCapeNormal: supermanCapeNormal,
    supermanSkin: supermanSkin,
    supermanSkinRough: supermanSkinRough,
    supermanHair: supermanHair,
    supermanHairNormal: supermanHairNormal,
    supermanBrows: supermanBrows,
    // v41 face set (eyes / skin normal / lips / face shading / hair strands)
    supermanEye: supermanEye,
    supermanEyeRough: supermanEyeRough,
    supermanSkinNormal: supermanSkinNormal,
    blendNormalMaps: blendNormalMaps,
    supermanFaceShade: supermanFaceShade,
    supermanLips: supermanLips,
    supermanLipGloss: supermanLipGloss,
    supermanHairStrand: supermanHairStrand,
    supermanHairEdge: supermanHairEdge,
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
function supermanChestNormal(THREE, seed) { return heroTextures(THREE).supermanChestNormal(seed); }
function supermanChestRough(THREE, seed) { return heroTextures(THREE).supermanChestRough(seed); }
function supermanSuitNormal(THREE, seed) { return heroTextures(THREE).supermanSuitNormal(seed); }
function supermanSuitRough(THREE, seed) { return heroTextures(THREE).supermanSuitRough(seed); }
function supermanCapeInner(THREE, seed) { return heroTextures(THREE).supermanCapeInner(seed); }
function supermanCapeNormal(THREE, seed) { return heroTextures(THREE).supermanCapeNormal(seed); }
function supermanSkin(THREE, seed) { return heroTextures(THREE).supermanSkin(seed); }
function supermanSkinRough(THREE, seed) { return heroTextures(THREE).supermanSkinRough(seed); }
function supermanHair(THREE, seed) { return heroTextures(THREE).supermanHair(seed); }
function supermanHairNormal(THREE, seed) { return heroTextures(THREE).supermanHairNormal(seed); }
function supermanBrows(THREE, seed) { return heroTextures(THREE).supermanBrows(seed); }
function supermanEye(THREE, baseImg, seed) { return heroTextures(THREE).supermanEye(baseImg, seed); }
function supermanEyeRough(THREE, seed) { return heroTextures(THREE).supermanEyeRough(seed); }
function supermanSkinNormal(THREE, seed) { return heroTextures(THREE).supermanSkinNormal(seed); }
function supermanFaceShade(THREE, seed) { return heroTextures(THREE).supermanFaceShade(seed); }
function supermanLips(THREE, baseImg, seed) { return heroTextures(THREE).supermanLips(baseImg, seed); }
function supermanLipGloss(THREE, baseImg, seed) { return heroTextures(THREE).supermanLipGloss(baseImg, seed); }
function supermanHairStrand(THREE, seed) { return heroTextures(THREE).supermanHairStrand(seed); }
function supermanHairEdge(THREE, baseImg, seed) { return heroTextures(THREE).supermanHairEdge(baseImg, seed); }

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
    impactFlash: impactFlash,
    supermanChestNormal: supermanChestNormal,
    supermanChestRough: supermanChestRough,
    supermanSuitNormal: supermanSuitNormal,
    supermanSuitRough: supermanSuitRough,
    supermanCapeInner: supermanCapeInner,
    supermanCapeNormal: supermanCapeNormal,
    supermanSkin: supermanSkin,
    supermanSkinRough: supermanSkinRough,
    supermanHair: supermanHair,
    supermanHairNormal: supermanHairNormal,
    supermanBrows: supermanBrows,
    supermanEye: supermanEye,
    supermanEyeRough: supermanEyeRough,
    supermanSkinNormal: supermanSkinNormal,
    supermanFaceShade: supermanFaceShade,
    supermanLips: supermanLips,
    supermanLipGloss: supermanLipGloss,
    supermanHairStrand: supermanHairStrand,
    supermanHairEdge: supermanHairEdge
  };
}
