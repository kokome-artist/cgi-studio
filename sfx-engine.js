/* =============================================================================
 *  CGISfx — procedural cinematic sound-effects synthesis engine (pure JS)
 *  ---------------------------------------------------------------------------
 *  No dependencies, no Web Audio, no DOM. Renders a list of timed cues into a
 *  stereo 48 kHz Float32 buffer and exports 16-bit PCM RIFF/WAV.
 *
 *  Attaches to globalThis.CGISfx and also exports for CommonJS.
 *
 *  Everything is synthesised from layered DSP primitives:
 *      noise (white / pink / brown) -> biquad + state-variable filters ->
 *      envelopes -> modal banks -> soft clip.
 *
 *  Author: Sarvam AI   License: MIT
 * ========================================================================== */
(function (global) {
  'use strict';

  var VERSION = '1.0.0';
  var TWO_PI = Math.PI * 2;
  var SR = 48000;

  /* =========================================================================
   *  1.  DSP TOOLBOX
   * ====================================================================== */

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function dbToLin(d) { return Math.pow(10, d / 20); }
  function linToDb(v) { return 20 * Math.log10(v > 1e-12 ? v : 1e-12); }
  function smoothstep(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }

  /* ---- deterministic PRNG (mulberry32) ---------------------------------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function RNG(seed) { this._f = mulberry32((seed >>> 0) || 0x9e3779b9); }
  RNG.prototype.next = function () { return this._f(); };
  RNG.prototype.bi = function () { return this._f() * 2 - 1; };          // white noise -1..1
  RNG.prototype.range = function (a, b) { return a + this._f() * (b - a); };
  RNG.prototype.int = function (a, b) { return a + Math.floor(this._f() * (b - a + 1)); };

  /* ---- filters ----------------------------------------------------------- */

  /** Transposed-direct-form-II biquad (RBJ cookbook coefficients). */
  function Biquad() { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.b0 = 1; this.b1 = this.b2 = this.a1 = this.a2 = 0; }
  Biquad.prototype._norm = function (b0, b1, b2, a0, a1, a2) {
    var g = 1 / a0;
    this.b0 = b0 * g; this.b1 = b1 * g; this.b2 = b2 * g; this.a1 = a1 * g; this.a2 = a2 * g;
  };
  Biquad.prototype.lowpass = function (fc, q, sr) {
    fc = clamp(fc, 15, sr * 0.47); q = q || 0.707;
    var w = TWO_PI * fc / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * q);
    this._norm((1 - cs) / 2, 1 - cs, (1 - cs) / 2, 1 + al, -2 * cs, 1 - al); return this;
  };
  Biquad.prototype.highpass = function (fc, q, sr) {
    fc = clamp(fc, 15, sr * 0.47); q = q || 0.707;
    var w = TWO_PI * fc / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * q);
    this._norm((1 + cs) / 2, -(1 + cs), (1 + cs) / 2, 1 + al, -2 * cs, 1 - al); return this;
  };
  Biquad.prototype.bandpass = function (fc, q, sr) {   // constant 0 dB peak gain
    fc = clamp(fc, 15, sr * 0.47); q = q || 1;
    var w = TWO_PI * fc / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * q);
    this._norm(al, 0, -al, 1 + al, -2 * cs, 1 - al); return this;
  };
  Biquad.prototype.tick = function (x) {
    var y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  };

  /** One-pole lowpass — cheap smoothing / envelope follower. */
  function OnePole(sr, fc) { this.y = 0; this.a = 0; this.set(fc, sr); }
  OnePole.prototype.set = function (fc, sr) { this.a = Math.exp(-TWO_PI * fc / sr); };
  OnePole.prototype.tick = function (x) { this.y = x * (1 - this.a) + this.y * this.a; return this.y; };

  /** Chamberlin state-variable filter — smooth, cheap cutoff sweeps. */
  function SVF(sr) { this.sr = sr; this.low = 0; this.band = 0; this.high = 0; this.f = 0.2; this.damp = 1.4; }
  SVF.prototype.setQ = function (q) { this.damp = 1 / Math.max(q, 0.2); };
  SVF.prototype.setFreq = function (fc) {
    fc = clamp(fc, 15, this.sr * 0.14);                 // keeps f < 1 -> stable
    this.f = 2 * Math.sin(Math.PI * fc / this.sr);
  };
  SVF.prototype.tick = function (x) {
    this.low += this.f * this.band;
    this.high = x - this.low - this.damp * this.band;
    this.band += this.f * this.high;
    return this.low;
  };

  /* ---- noise generators (fill a Float32Array) --------------------------- */
  function whiteNoise(out, rng) { for (var i = 0; i < out.length; i++) out[i] = rng.bi(); return out; }

  function pinkNoise(out, rng) {          // Paul Kellet's economy filter
    var b0 = 0, b1 = 0, b2 = 0;
    for (var i = 0; i < out.length; i++) {
      var w = rng.bi();
      b0 = 0.99765 * b0 + w * 0.0990460;
      b1 = 0.96300 * b1 + w * 0.2965164;
      b2 = 0.57000 * b2 + w * 1.0526913;
      out[i] = (b0 + b1 + b2 + w * 0.1848) * 0.25;
    }
    return out;
  }

  function brownNoise(out, rng) {
    var last = 0;
    for (var i = 0; i < out.length; i++) { last = (last + 0.02 * rng.bi()) / 1.02; out[i] = last * 3.5; }
    return out;
  }

  /* ---- oscillators ------------------------------------------------------- */
  /** PolyBLEP anti-aliased sawtooth. ph in [0,1), dt = f/sr. */
  function sawAt(ph, dt) {
    var v = 2 * ph - 1;
    if (ph < dt) { var t = ph / dt; v -= t + t - t * t - 1; }
    else if (ph > 1 - dt) { var u = (ph - 1) / dt; v -= u * u + u + u + 1; }
    return v;
  }
  /** Band-limited square from two saws. */
  function sqrAt(ph, dt) { return sawAt(ph, dt) - sawAt((ph + 0.5) % 1, dt); }

  /* ---- envelopes --------------------------------------------------------- */
  /** Attack / exponential-decay envelope at time t. */
  function adEnv(t, att, dec) { return t < att ? t / att : Math.exp(-(t - att) / dec); }

  /* ---- misc -------------------------------------------------------------- */
  function mkBuf(sr, sec) {
    var n = Math.max(16, Math.ceil(sec * sr));
    return { n: n, L: new Float32Array(n), R: new Float32Array(n) };
  }
  /** Equal-power pan gains. */
  function panGains(pan, out) {
    var th = (clamp(pan, -1, 1) + 1) * 0.25 * Math.PI;
    out[0] = Math.cos(th); out[1] = Math.sin(th);
  }
  var _pg = [0, 0];

  /** Mix a mono signal into a stereo buffer at sample offset `start`. */
  function addMono(b, sig, start, gain, pan) {
    panGains(pan, _pg);
    var gl = _pg[0] * gain, gr = _pg[1] * gain;
    var L = b.L, R = b.R, n = b.n, len = sig.length, j, i;
    for (j = 0; j < len; j++) {
      i = start + j;
      if (i < 0) continue;
      if (i >= n) break;
      var s = sig[j];
      L[i] += s * gl; R[i] += s * gr;
    }
  }
  /** Mix a stereo pair into a buffer. */
  function addStereo(b, sL, sR, start, gain) {
    var L = b.L, R = b.R, n = b.n, len = Math.min(sL.length, sR.length), j, i;
    for (j = 0; j < len; j++) {
      i = start + j;
      if (i < 0) continue;
      if (i >= n) break;
      L[i] += sL[j] * gain; R[i] += sR[j] * gain;
    }
  }
  /** Normalise a cue buffer to peak 1 (before gain / pan are applied). */
  function normalizeBuf(b) {
    var pk = 0, i, v;
    for (i = 0; i < b.n; i++) { v = Math.abs(b.L[i]); if (v > pk) pk = v; v = Math.abs(b.R[i]); if (v > pk) pk = v; }
    if (pk > 1e-9) { var g = 1 / pk; for (i = 0; i < b.n; i++) { b.L[i] *= g; b.R[i] *= g; } }
    return pk;
  }

  /* =========================================================================
   *  2.  GENERATORS
   * ====================================================================== */

  var GENS = [];
  function reg(def) { GENS.push(def); }

  /* --- shared metal engine ------------------------------------------------ */
  var METAL_RATIOS = [1, 2.76, 5.40, 8.93, 13.34, 1.58, 3.94, 6.92, 10.77, 15.62,
    2.13, 4.61, 7.85, 11.90, 18.24, 2.41, 3.37, 5.99, 9.55, 14.90];

  function metalCore(c, o) {
    var sr = c.sr, rng = c.rng, pm = c.pm;
    var size = clamp(o.size, 0, 1), bright = clamp(o.bright, 0, 1), ring = clamp(o.ring, 0, 1);
    var f0 = (300 - size * 160) * pm;
    var tau0 = (0.10 + ring * 0.78) * o.tauMul * c.len;
    var total = Math.min(tau0 * 5.0 + 0.12, 9);
    var b = mkBuf(sr, total);
    var n = b.n, L = b.L, R = b.R, i, j, ch;

    /* ---- 1. inharmonic modal bank ---- */
    var M = o.partials, modGain = 0.30;
    for (i = 0; i < M; i++) {
      var ratio = METAL_RATIOS[i % METAL_RATIOS.length] * (1 + rng.range(-0.007, 0.007));
      var f = f0 * ratio;
      if (f > sr * 0.45) continue;
      var amp = (i === 0 ? 1.0 : Math.pow(ratio, -(0.95 - bright * 0.5)) * rng.range(0.55, 1.0)) * modGain;
      var tau = tau0 / (1 + 0.40 * i);
      var pan = rng.range(-0.5, 0.5) * (1 - size * 0.35);
      panGains(pan, _pg);
      var gl = _pg[0], gr = _pg[1];
      var off = rng.int(0, 4);                       // 0-4 sample inter-channel decorrelation
      var w = TWO_PI * f / sr;
      var k = Math.exp(-1 / (tau * sr));
      var ph = rng.range(0, TWO_PI), a = amp;
      var cnt = Math.min(n - off, Math.ceil(tau * 6 * sr));
      for (j = 0; j < cnt; j++) {
        var s = Math.sin(ph) * a;
        ph += w; a *= k;
        L[off + j] += s * gl; R[off + j] += s * gr;
      }
    }

    /* ---- 2. bright noise transient (band-passed 2-6 kHz) ---- */
    if (o.transient > 0) {
      var att = 0.004 + bright * 0.008;
      var dec = 0.038 + bright * 0.030;
      var tlen = Math.ceil((att * 5 + dec * 7) * sr);
      var tstart = rng.int(0, 2);
      for (ch = 0; ch < 2; ch++) {
        var bp = new Biquad().bandpass(3000 + bright * 2600, 1.3, sr);
        var hp = new Biquad().highpass(800, 0.7, sr);
        var dest = ch === 0 ? L : R;
        for (j = 0; j < tlen; j++) {
          var tt = j / sr;
          var e = tt < att ? tt / att : Math.exp(-(tt - att) / dec);
          var v = bp.tick(hp.tick(rng.bi())) * e * 0.75 * o.transient;
          if (tstart + j < n) dest[tstart + j] += v;
        }
      }
    }

    /* ---- 3. low sub thump (~90 -> 50 Hz) ---- */
    if (o.sub > 0) {
      var slen = Math.min(n, Math.ceil(0.30 * sr * c.len));
      var ph2 = 0;
      for (j = 0; j < slen; j++) {
        var t2 = j / sr;
        var fr = (50 + 40 * Math.exp(-t2 / 0.045)) * pm;
        ph2 += TWO_PI * fr / sr;
        var e2 = Math.min(1, t2 / 0.005) * Math.exp(-t2 / 0.060);
        var s2 = Math.sin(ph2) * e2 * 0.60 * o.sub * (0.45 + size * 0.85);
        L[j] += s2; R[j] += s2;
      }
    }

    /* ---- 4. sizzle tail (high-passed noise, slow decay) ---- */
    if (o.sizzle > 0) {
      var szl = Math.min(n, Math.ceil((0.45 + ring * 1.3) * c.len * sr));
      for (ch = 0; ch < 2; ch++) {
        var sb = new Biquad().bandpass(5200 + bright * 2600, 2.2, sr);
        var dest2 = ch === 0 ? L : R;
        var stau = 0.16 + ring * 0.55;
        for (j = 0; j < szl; j++) {
          var t3 = j / sr;
          var e3 = Math.min(1, t3 / 0.02) * Math.exp(-t3 / stau);
          dest2[j] += sb.tick(rng.bi()) * e3 * 0.055 * o.sizzle * (0.4 + bright);
        }
      }
    }
    return b;
  }

  reg({
    id: 'metalClash', label: 'Metal Clash', cat: 'metal',
    desc: 'Big sword-on-staff clang: 20 inharmonic modal partials, bright noise transient, sub thump and sizzle tail.',
    params: [
      { name: 'size', label: 'Size', min: 0, max: 1, step: 0.01, def: 0.6, unit: '' },
      { name: 'bright', label: 'Brightness', min: 0, max: 1, step: 0.01, def: 0.55, unit: '' },
      { name: 'ring', label: 'Ring', min: 0, max: 1, step: 0.01, def: 0.55, unit: '' }
    ],
    fn: function (c) {
      return metalCore(c, { size: c.p.size, bright: c.p.bright, ring: c.p.ring, transient: 1, sub: 1, sizzle: 1, tauMul: 1.0, partials: 20 });
    }
  });

  reg({
    id: 'metalHit', label: 'Metal Hit', cat: 'metal',
    desc: 'Lighter, shorter clang — same modal engine with a smaller body and a fast ring-out.',
    params: [
      { name: 'size', label: 'Size', min: 0, max: 1, step: 0.01, def: 0.4, unit: '' },
      { name: 'bright', label: 'Brightness', min: 0, max: 1, step: 0.01, def: 0.6, unit: '' },
      { name: 'ring', label: 'Ring', min: 0, max: 1, step: 0.01, def: 0.4, unit: '' }
    ],
    fn: function (c) {
      return metalCore(c, { size: c.p.size * 0.42, bright: c.p.bright, ring: c.p.ring * 0.4, transient: 0.95, sub: 0.45, sizzle: 0.7, tauMul: 0.38, partials: 16 });
    }
  });

  reg({
    id: 'metalRing', label: 'Metal Ring-Out', cat: 'metal',
    desc: 'Pure resonant ring-out for a shield or bell edge: modal bank only, no transient, long decay.',
    params: [
      { name: 'size', label: 'Size', min: 0, max: 1, step: 0.01, def: 0.5, unit: '' },
      { name: 'bright', label: 'Brightness', min: 0, max: 1, step: 0.01, def: 0.5, unit: '' },
      { name: 'ring', label: 'Ring', min: 0, max: 1, step: 0.01, def: 0.6, unit: '' }
    ],
    fn: function (c) {
      return metalCore(c, { size: c.p.size * 0.8, bright: c.p.bright, ring: c.p.ring, transient: 0, sub: 0, sizzle: 0.5, tauMul: 0.62, partials: 18 });
    }
  });

  /* --- thud --------------------------------------------------------------- */
  reg({
    id: 'thud', label: 'Body Thud', cat: 'impact',
    desc: 'Heavy body impact: pitch-dropping sine, low-passed noise thump and a little debris.',
    params: [{ name: 'weight', label: 'Weight', min: 0, max: 1, step: 0.01, def: 0.6, unit: '' }],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm, wt = clamp(c.p.weight, 0, 1);
      var dur = (0.30 + wt * 0.30) * c.len;
      var b = mkBuf(sr, dur), n = b.n, L = b.L, R = b.R, j, ch;

      /* 1. pitch-dropping sine 110 -> 45 Hz */
      var fhi = (110 - wt * 22) * pm, flo = (45 - wt * 10) * pm;
      var slen = Math.min(n, Math.ceil((0.18 + wt * 0.10) * sr * c.len));
      var ph = 0, tau = 0.055 + wt * 0.055;
      for (j = 0; j < slen; j++) {
        var t = j / sr;
        var fr = flo + (fhi - flo) * Math.exp(-t / 0.045);
        ph += TWO_PI * fr / sr;
        var e = Math.min(1, t / 0.004) * Math.exp(-t / tau);
        var s = Math.sin(ph) * e * 1.0;
        L[j] += s; R[j] += s;
      }
      /* 2. low-passed noise thump */
      var lp = new Biquad().lowpass(260 + (1 - wt) * 220, 0.85, sr);
      var nlen = Math.min(n, Math.ceil(0.16 * sr * c.len));
      for (ch = 0; ch < 2; ch++) {
        var lp2 = new Biquad().lowpass(260 + (1 - wt) * 220, 0.85, sr);
        var dest = ch === 0 ? L : R;
        for (j = 0; j < nlen; j++) {
          var t2 = j / sr;
          var e2 = Math.min(1, t2 / 0.003) * Math.exp(-t2 / (0.035 + wt * 0.03));
          dest[j] += lp2.tick(rng.bi()) * e2 * 0.55;
        }
      }
      /* 3. tiny debris (sparse filtered clicks) */
      for (var d = 0; d < 14; d++) {
        var st = Math.floor(rng.range(0.02, 0.20) * sr * c.len);
        var amp = rng.range(0.05, 0.22) * (0.5 + (1 - wt) * 0.6);
        var pan = rng.range(-0.7, 0.7);
        panGains(pan, _pg);
        var dl = Math.ceil(0.008 * sr), cbp = new Biquad().bandpass(rng.range(1500, 4500), 1.6, sr);
        for (j = 0; j < dl; j++) {
          if (st + j >= n) break;
          var e3 = Math.exp(-j / (0.0016 * sr));
          var v = cbp.tick(rng.bi()) * e3 * amp;
          L[st + j] += v * _pg[0]; R[st + j] += v * _pg[1];
        }
      }
      return b;
    }
  });

  /* --- explosion ---------------------------------------------------------- */
  reg({
    id: 'explosion', label: 'Explosion', cat: 'explosion',
    desc: 'Cinematic explosion: sharp crack, falling-cutoff noise body, 55->25 Hz sub drop, rumble tail and crackle pops.',
    params: [
      { name: 'size', label: 'Size', min: 0, max: 1, step: 0.01, def: 0.65, unit: '' },
      { name: 'tail', label: 'Tail', min: 0, max: 1, step: 0.01, def: 0.5, unit: '' }
    ],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm;
      var size = clamp(c.p.size, 0, 1), tail = clamp(c.p.tail, 0, 1);
      var dur = (1.15 + tail * 1.35 + size * 0.4) * c.len;
      var b = mkBuf(sr, dur), n = b.n, L = b.L, R = b.R, j, ch;

      /* 1. crack transient */
      var clen = Math.ceil(0.03 * sr);
      for (ch = 0; ch < 2; ch++) {
        var hp = new Biquad().highpass(1200, 0.7, sr);
        var dest = ch === 0 ? L : R;
        for (j = 0; j < clen; j++) {
          var t = j / sr;
          var e = Math.min(1, t / 0.0006) * Math.exp(-t / 0.0055);
          dest[j] += hp.tick(rng.bi()) * e * 1.15;
        }
      }
      /* 2. noise body with falling low-pass cutoff */
      var blen = Math.min(n, Math.ceil((0.9 + size * 0.7 + tail * 0.5) * sr * c.len));
      var tau = 0.22 + size * 0.35 + tail * 0.25;
      var fc0 = 900 + size * 3800, fc1 = 180;
      for (ch = 0; ch < 2; ch++) {
        var lp = new Biquad(); lp.lowpass(fc0, 1.1, sr);
        var dest2 = ch === 0 ? L : R;
        for (j = 0; j < blen; j++) {
          if ((j & 31) === 0) {                     // update cutoff every 32 samples
            var t2 = j / sr;
            lp.lowpass(fc1 + (fc0 - fc1) * Math.exp(-t2 / 0.22), 1.1, sr);
          }
          var tt = j / sr;
          var e2 = Math.min(1, tt / 0.005) * Math.exp(-tt / tau);
          dest2[j] += lp.tick(rng.bi()) * e2 * 0.85;
        }
      }
      /* 3. sub drop 55 -> 25 Hz */
      var sublen = Math.min(n, Math.ceil((0.6 + tail * 0.9) * sr * c.len));
      var ph = 0, stau = 0.30 + tail * 0.5;
      for (j = 0; j < sublen; j++) {
        var t3 = j / sr;
        var fr = (25 + 30 * Math.exp(-t3 / 0.14)) * pm;
        ph += TWO_PI * fr / sr;
        var e3 = Math.min(1, t3 / 0.012) * Math.exp(-t3 / stau);
        var s = Math.sin(ph) * e3 * 1.0;
        L[j] += s; R[j] += s;
      }
      /* 4. low rumble tail */
      var rlen = n;
      for (ch = 0; ch < 2; ch++) {
        var rlp = new Biquad().lowpass(110, 0.8, sr);
        var dest3 = ch === 0 ? L : R;
        var rtau = 0.55 + tail * 1.0;
        for (j = 0; j < rlen; j++) {
          var t4 = j / sr;
          var e4 = Math.min(1, t4 / 0.06) * Math.exp(-t4 / rtau);
          dest3[j] += rlp.tick(rng.bi()) * e4 * 1.6;
        }
      }
      /* 5. random crackle pops in the tail */
      var pops = Math.round(30 + tail * 40);
      for (var k = 0; k < pops; k++) {
        var st = Math.floor(rng.range(0.05, dur * 0.85) * sr);
        var amp = rng.range(0.05, 0.30) * Math.exp(-st / (sr * (0.5 + tail)));
        var pl = Math.ceil(0.012 * sr);
        var pbp = new Biquad().bandpass(rng.range(700, 3200), 1.8, sr);
        panGains(rng.range(-0.8, 0.8), _pg);
        for (j = 0; j < pl; j++) {
          if (st + j >= n) break;
          var e5 = Math.exp(-j / (0.0022 * sr));
          var v = pbp.tick(rng.bi()) * e5 * amp;
          L[st + j] += v * _pg[0]; R[st + j] += v * _pg[1];
        }
      }
      return b;
    }
  });

  /* --- boom --------------------------------------------------------------- */
  reg({
    id: 'boom', label: 'Sub Boom', cat: 'explosion',
    desc: 'Deep sub boom with a soft attack: sine drop, added harmonics and a low noise swell. No crack.',
    params: [{ name: 'depth', label: 'Depth', min: 0, max: 1, step: 0.01, def: 0.6, unit: '' }],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm, d = clamp(c.p.depth, 0, 1);
      var dur = (1.5 + d * 1.3) * c.len;
      var b = mkBuf(sr, dur), n = b.n, L = b.L, R = b.R, j, ch;
      var fhi = (72 - d * 14) * pm, flo = (28 - d * 8) * pm;
      var tau = 0.35 + d * 0.55, att = 0.030 + d * 0.05;
      var ph = 0, ph2 = 0, ph3 = 0;
      for (j = 0; j < n; j++) {
        var t = j / sr;
        var fr = flo + (fhi - flo) * Math.exp(-t / 0.55);
        ph += TWO_PI * fr / sr; ph2 += TWO_PI * fr * 2 / sr; ph3 += TWO_PI * fr * 3 / sr;
        var e = smoothstep(t / att) * Math.exp(-t / tau);
        var s = (Math.sin(ph) + 0.30 * Math.sin(ph2) + 0.12 * Math.sin(ph3)) * e * 0.85;
        L[j] += s; R[j] += s;
      }
      /* low noise swell for air */
      for (ch = 0; ch < 2; ch++) {
        var lp = new Biquad().lowpass(180, 0.7, sr);
        var dest = ch === 0 ? L : R;
        for (j = 0; j < n; j++) {
          var t2 = j / sr;
          var e2 = smoothstep(t2 / 0.05) * Math.exp(-t2 / (tau * 0.8));
          dest[j] += lp.tick(rng.bi()) * e2 * 0.7;
        }
      }
      return b;
    }
  });

  /* --- whoosh ------------------------------------------------------------- */
  reg({
    id: 'whoosh', label: 'Whoosh', cat: 'air',
    desc: 'Air whoosh: band-passed noise with a moving centre frequency, bell envelope and a stereo pan sweep.',
    params: [
      { name: 'bright', label: 'Brightness', min: 0, max: 1, step: 0.01, def: 0.55, unit: '' },
      { name: 'sweep', label: 'Sweep', min: 0, max: 1, step: 0.01, def: 0.7, unit: '' },
      { name: 'shape', label: 'Shape', min: 0, max: 1, step: 0.01, def: 0.35, unit: '' }
    ],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm;
      var bright = clamp(c.p.bright, 0, 1), sweep = clamp(c.p.sweep, 0, 1), shape = clamp(c.p.shape, 0, 1);
      var dur = (1.25 - shape * 0.80) * c.len;
      var b = mkBuf(sr, dur), n = b.n, L = b.L, R = b.R, j, ch;
      var lo = 280 * pm, peak = (620 + sweep * 3400) * pm;
      var sharp = 1.4 + shape * 1.8;
      /* two decorrelated noise streams for width */
      var src = [new Float32Array(n), new Float32Array(n)];
      whiteNoise(src[0], rng); whiteNoise(src[1], rng);
      var sv = [new SVF(sr), new SVF(sr)];
      sv[0].setQ(1.6 + bright * 1.4); sv[1].setQ(1.6 + bright * 1.4);
      var centre = 0.42 + shape * 0.08;
      for (j = 0; j < n; j++) {
        var u = j / (n - 1);
        var g = Math.exp(-Math.pow((u - centre) / 0.26, 2));   // gaussian sweep of the centre freq
        var fc = lo + (peak - lo) * g;
        if ((j & 15) === 0) { sv[0].setFreq(fc); sv[1].setFreq(fc); }
        var env = Math.pow(Math.sin(Math.PI * u), sharp);
        var comp = 0.35 + 0.9 * g;                              // compensate band-pass loss
        var p = -1 + 2 * smoothstep(u);                         // pan sweep L -> R
        panGains(p, _pg);
        var sL = sv[0].tick(src[0][j]) * env * comp;
        var sR = sv[1].tick(src[1][j]) * env * comp;
        L[j] += sL * _pg[0] * 1.4 + sR * _pg[1] * 0.35;
        R[j] += sR * _pg[1] * 1.4 + sL * _pg[0] * 0.35;
      }
      return b;
    }
  });

  /* --- swing -------------------------------------------------------------- */
  reg({
    id: 'swing', label: 'Weapon Swing', cat: 'air',
    desc: 'Fast weapon swing: short whoosh with a Doppler-style pitch drop at the end and a faint metallic hiss.',
    params: [{ name: 'weight', label: 'Weight', min: 0, max: 1, step: 0.01, def: 0.5, unit: '' }],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm, wt = clamp(c.p.weight, 0, 1);
      var dur = (0.26 + wt * 0.24) * c.len;
      var b = mkBuf(sr, dur), n = b.n, L = b.L, R = b.R, j;
      var sv = new SVF(sr); sv.setQ(1.5 + wt);
      var hi = new Biquad().bandpass(5200, 2.0, sr);
      var ph = 0;
      for (j = 0; j < n; j++) {
        var u = j / (n - 1);
        /* centre rises then drops hard at the end (Doppler) */
        var fc = (700 + wt * 300) * pm;
        if (u < 0.68) fc *= 1 + 2.4 * smoothstep(u / 0.68);
        else fc *= 2.4 * Math.pow(1 - (u - 0.68) / 0.32, 1.6) + 0.12;
        if ((j & 15) === 0) sv.setFreq(fc);
        var env = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 1.6 + wt);
        var air = sv.tick(rng.bi()) * env;
        var hiss = hi.tick(rng.bi()) * env * 0.10 * (1 - wt * 0.5);
        var p = -0.85 + 1.7 * smoothstep(u);
        panGains(p, _pg);
        var s = (air + hiss) * 1.6;
        L[j] += s * _pg[0]; R[j] += s * _pg[1];
      }
      return b;
    }
  });

  /* --- drumHit ------------------------------------------------------------ */
  reg({
    id: 'drumHit', label: 'War Drum', cat: 'perc',
    desc: 'Taiko / war drum: pitched sine drop, skin noise burst, three body modes and a room tail.',
    params: [
      { name: 'pitch', label: 'Pitch', min: 0, max: 1, step: 0.01, def: 0.5, unit: '' },
      { name: 'room', label: 'Room', min: 0, max: 1, step: 0.01, def: 0.45, unit: '' }
    ],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm;
      var pit = clamp(c.p.pitch, 0, 1), room = clamp(c.p.room, 0, 1);
      var dur = (0.55 + room * 1.5) * c.len;
      var b = mkBuf(sr, dur), n = b.n, L = b.L, R = b.R, j, ch;
      var fhi = (140 + pit * 90) * pm, flo = (58 + pit * 32) * pm;
      var dry = new Float32Array(n);

      /* 1. pitched sine drop */
      var ph = 0, tau = 0.10 + room * 0.05;
      for (j = 0; j < n; j++) {
        var t = j / sr;
        var fr = flo + (fhi - flo) * Math.exp(-t / 0.032);
        ph += TWO_PI * fr / sr;
        var e = Math.min(1, t / 0.002) * Math.exp(-t / tau);
        dry[j] += Math.sin(ph) * e * 1.0;
      }
      /* 2. skin noise burst */
      var bp = new Biquad().bandpass(1500 + pit * 800, 0.9, sr);
      var nlen = Math.min(n, Math.ceil(0.16 * sr));
      for (j = 0; j < nlen; j++) {
        var t2 = j / sr;
        var e2 = Math.min(1, t2 / 0.003) * Math.exp(-t2 / 0.030);
        dry[j] += bp.tick(rng.bi()) * e2 * 0.55;
      }
      /* 3. body modes */
      var modes = [1, 1.59, 2.14, 2.30, 2.65], mtau = [0.30, 0.20, 0.13, 0.10, 0.07];
      for (var m = 0; m < modes.length; m++) {
        var f = flo * modes[m] * (1 + rng.range(-0.01, 0.01));
        var phm = rng.range(0, TWO_PI), am = 0.5 / (m + 1), km = Math.exp(-1 / (mtau[m] * sr));
        var w = TWO_PI * f / sr;
        for (j = 0; j < n; j++) { dry[j] += Math.sin(phm) * am * 0.5; phm += w; am *= km; }
      }
      /* 4. early reflections + room bed */
      addMono(b, dry, 0, 1.0, 0);
      var taps = [0.019, 0.031, 0.047, 0.071, 0.103];
      for (var k = 0; k < taps.length; k++) {
        var off = Math.floor(taps[k] * sr * (0.7 + rng.range(0, 0.6)));
        var g = (0.30 / (k + 1)) * (0.25 + room);
        panGains(rng.range(-0.8, 0.8), _pg);
        for (j = 0; j + off < n; j++) {
          var v = dry[j] * g;
          L[j + off] += v * _pg[0]; R[j + off] += v * _pg[1];
        }
      }
      if (room > 0.01) {
        for (ch = 0; ch < 2; ch++) {
          var lp = new Biquad().lowpass(2600, 0.7, sr);
          var dest = ch === 0 ? L : R;
          var rtau = 0.25 + room * 0.65;
          for (j = 0; j < n; j++) {
            var t3 = j / sr;
            var e3 = Math.min(1, t3 / 0.04) * Math.exp(-t3 / rtau);
            dest[j] += lp.tick(rng.bi()) * e3 * 0.22 * room;
          }
        }
      }
      return b;
    }
  });

  /* --- subDrop ------------------------------------------------------------ */
  reg({
    id: 'subDrop', label: 'Sub Drop', cat: 'explosion',
    desc: 'Two-second cinematic sub drop: sine glide 70->28 Hz with harmonics and a slow attack.',
    params: [],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm;
      var dur = 2.0 * c.len;
      var b = mkBuf(sr, dur), n = b.n, L = b.L, R = b.R, j, ch;
      var ph = 0, ph2 = 0, ph3 = 0;
      for (j = 0; j < n; j++) {
        var t = j / sr;
        var fr = (28 + 42 * Math.exp(-t / 0.62)) * pm;
        ph += TWO_PI * fr / sr; ph2 += TWO_PI * fr * 2 / sr; ph3 += TWO_PI * fr * 3 / sr;
        var e = smoothstep(t / 0.10) * (1 - smoothstep((t - (dur - 0.35)) / 0.35));
        var s = (Math.sin(ph) + 0.22 * Math.sin(ph2) + 0.08 * Math.sin(ph3)) * e;
        L[j] += s; R[j] += s;
      }
      for (ch = 0; ch < 2; ch++) {
        var lp = new Biquad().lowpass(140, 0.7, sr);
        var dest = ch === 0 ? L : R;
        for (j = 0; j < n; j++) {
          var t2 = j / sr;
          var e2 = smoothstep(t2 / 0.15) * (1 - smoothstep((t2 - (dur - 0.4)) / 0.4));
          dest[j] += lp.tick(rng.bi()) * e2 * 0.5;
        }
      }
      return b;
    }
  });

  /* --- riser -------------------------------------------------------------- */
  reg({
    id: 'riser', label: 'Riser', cat: 'tone',
    desc: 'Rising tension: sweeping noise plus a pitched tone gliding up, tremolo accelerating, ends abruptly.',
    params: [],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm;
      var dur = 2.0 * c.len;
      var b = mkBuf(sr, dur), n = b.n, L = b.L, R = b.R, j, ch;
      /* noise sweep */
      for (ch = 0; ch < 2; ch++) {
        var sv = new SVF(sr); sv.setQ(1.0);
        var dest = ch === 0 ? L : R;
        for (j = 0; j < n; j++) {
          var u = j / n;
          if ((j & 15) === 0) { sv.setFreq(220 * Math.pow(30, u)); sv.setQ(1.0 + u * 3.0); }
          var e = Math.pow(u, 1.6);
          dest[j] += sv.tick(rng.bi()) * e * 1.5;
        }
      }
      /* pitched glide, two octaves up, band-limited saw */
      var ph = 0, ph2 = 0;
      for (j = 0; j < n; j++) {
        var u2 = j / n;
        var f = 80 * pm * Math.pow(4, smoothstep(u2 * 0.9 + 0.1));
        var dt = f / sr;
        ph += dt; if (ph >= 1) ph -= 1;
        ph2 += dt * 1.005; if (ph2 >= 1) ph2 -= 1;
        var trem = 1 - 0.35 * (0.5 + 0.5 * Math.sin(TWO_PI * (3 + u2 * 14) * (j / sr)));
        var s = (sawAt(ph, dt) * 0.6 + Math.sin(TWO_PI * ph) * 0.5 + sawAt(ph2, dt) * 0.3)
          * Math.pow(u2, 1.8) * trem * 0.55;
        L[j] += s; R[j] += s;
      }
      /* abrupt end: hard gate with a 5 ms declick ramp */
      var g = Math.ceil(0.005 * sr);
      for (j = 0; j < g; j++) {
        var k = 1 - j / g, idx = n - 1 - j;
        L[idx] *= k; R[idx] *= k;
      }
      return b;
    }
  });

  /* --- shimmer ------------------------------------------------------------ */
  var PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
  reg({
    id: 'shimmer', label: 'Shimmer', cat: 'tone',
    desc: 'Magical sparkle: 10-20 short bell grains at random times and pentatonic pitches with short decays.',
    params: [
      { name: 'density', label: 'Density', min: 0, max: 1, step: 0.01, def: 0.6, unit: '' },
      { name: 'tone', label: 'Tone', min: 0, max: 1, step: 0.01, def: 0.5, unit: '' }
    ],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm;
      var dens = clamp(c.p.density, 0, 1), tone = clamp(c.p.tone, 0, 1);
      var dur = (1.0 + dens * 0.6) * c.len + 0.45;
      var b = mkBuf(sr, dur), n = b.n, L = b.L, R = b.R, j;
      var grains = Math.round(10 + dens * 10);
      var fbase = (300 + tone * 900) * pm;
      for (var k = 0; k < grains; k++) {
        var st = Math.floor(rng.range(0, dur * 0.72) * sr);
        var semi = PENTA[rng.int(0, PENTA.length - 1)];
        var f = fbase * Math.pow(2, semi / 12) * rng.range(0.995, 1.005);
        if (f > sr * 0.4) f = sr * 0.4;
        var tau = rng.range(0.07, 0.30);
        var amp = rng.range(0.35, 1.0) / (1 + semi / 30);
        var pan = rng.range(-0.9, 0.9);
        panGains(pan, _pg);
        var w = TWO_PI * f / sr, w2 = TWO_PI * f * 2.76 / sr;
        var cnt = Math.ceil(tau * 6 * sr);
        var e = amp;
        for (j = 0; j < cnt; j++) {
          if (st + j >= n) break;
          var t = j / sr;
          var s = (Math.sin(w * j) + 0.28 * Math.sin(w2 * j)) * e * Math.min(1, t / 0.002);
          e *= Math.exp(-1 / (tau * sr));
          L[st + j] += s * _pg[0]; R[st + j] += s * _pg[1];
        }
      }
      return b;
    }
  });

  /* --- zap ---------------------------------------------------------------- */
  reg({
    id: 'zap', label: 'Energy Zap', cat: 'sci-fi',
    desc: 'Sci-fi energy zap: fast FM sweep down (2 kHz -> 150 Hz) with a noise click.',
    params: [{ name: 'tone', label: 'Tone', min: 0, max: 1, step: 0.01, def: 0.5, unit: '' }],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm, tone = clamp(c.p.tone, 0, 1);
      var dur = 0.34 * c.len;
      var b = mkBuf(sr, dur), n = b.n, L = b.L, R = b.R, j, ch;
      var ph = 0, mph = 0, ratio = 1.5 + tone * 2.5;
      for (j = 0; j < n; j++) {
        var t = j / sr;
        var f = (150 + 1850 * Math.exp(-t / 0.045)) * pm * (0.7 + tone * 0.7);
        var index = (6 - tone * 2) * Math.exp(-t / 0.030);
        ph += TWO_PI * f / sr; mph += TWO_PI * f * ratio / sr;
        var e = Math.min(1, t / 0.0015) * Math.exp(-t / (0.045 + tone * 0.03));
        var s = Math.sin(ph + index * Math.sin(mph)) * e;
        L[j] += s; R[j] += s;
      }
      /* noise click */
      var clen = Math.ceil(0.010 * sr);
      for (ch = 0; ch < 2; ch++) {
        var hp = new Biquad().highpass(2200, 0.7, sr);
        var dest = ch === 0 ? L : R;
        for (j = 0; j < clen; j++) {
          var t2 = j / sr;
          dest[j] += hp.tick(rng.bi()) * Math.min(1, t2 / 0.0005) * Math.exp(-t2 / 0.0025) * 0.55;
        }
      }
      return b;
    }
  });

  /* --- powerUp ------------------------------------------------------------ */
  reg({
    id: 'powerUp', label: 'Power Up', cat: 'sci-fi',
    desc: 'Rising energy hum: detuned saw stack gliding up an octave, tremolo and a choir-like formant layer.',
    params: [{ name: 'tone', label: 'Tone', min: 0, max: 1, step: 0.01, def: 0.5, unit: '' }],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm, tone = clamp(c.p.tone, 0, 1);
      var dur = 1.5 * c.len;
      var b = mkBuf(sr, dur), n = b.n, L = b.L, R = b.R, j;
      var f0 = (95 + tone * 40) * pm;
      var det = [-0.007, 0, 0.006, 0.013];
      var ph = [0, 0, 0, 0], phf = 0;
      var bp1 = new Biquad().bandpass(600 + tone * 400, 6, sr);
      var bp2 = new Biquad().bandpass(1150 + tone * 700, 8, sr);
      var bp3 = new Biquad().bandpass(2600 + tone * 1400, 9, sr);
      var rel = 0.22;
      for (j = 0; j < n; j++) {
        var t = j / sr, u = t / dur;
        var glide = 1 + smoothstep(Math.min(1, u * 1.05));        // one octave up
        var env = Math.min(1, t / 0.25) * (1 - smoothstep((t - (dur - rel)) / rel));
        var trem = 1 - 0.28 * (0.5 + 0.5 * Math.sin(TWO_PI * (5 + u * 4) * t)) * smoothstep(u * 2);
        var acc = 0;
        for (var v = 0; v < 4; v++) {
          var f = f0 * glide * (1 + det[v]);
          var dt = f / sr;
          ph[v] += dt; if (ph[v] >= 1) ph[v] -= 1;
          acc += sawAt(ph[v], dt) * (v === 1 ? 1.0 : 0.55);
        }
        acc += Math.sin(TWO_PI * (ph[1])) * 0.7;
        /* choir formant layer */
        var fsrc = f0 * glide * 0.5;
        var dtf = fsrc / sr;
        phf += dtf; if (phf >= 1) phf -= 1;
        var src = sawAt(phf, dtf) + 0.06 * rng.bi();
        var form = bp1.tick(src) + bp2.tick(src) * 0.7 + bp3.tick(src) * (0.35 + tone * 0.5);
        var s = (acc * 0.42 + form * 0.55) * env * trem;
        L[j] += s; R[j] += s;
      }
      return b;
    }
  });

  /* --- bell --------------------------------------------------------------- */
  reg({
    id: 'bell', label: 'Temple Bell', cat: 'metal',
    desc: 'Temple bell: hum / prime / tierce / quint / nominal partials with beating pairs, long decay and a soft mallet transient.',
    params: [{ name: 'size', label: 'Size', min: 0, max: 1, step: 0.01, def: 0.5, unit: '' }],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm, size = clamp(c.p.size, 0, 1);
      var f0 = (300 - size * 190) * pm;
      var total = (3.2 + (1 - size) * 1.8) * c.len;
      var b = mkBuf(sr, total), n = b.n, L = b.L, R = b.R, j;
      var RAT = [0.5, 1.0, 1.2, 1.5, 2.0, 2.5, 3.0, 4.0];
      var AMP = [0.55, 1.00, 0.62, 0.40, 0.85, 0.30, 0.24, 0.14];
      var DEC = [1.00, 0.80, 0.55, 0.45, 0.36, 0.26, 0.20, 0.13];
      var tauBase = total / 4.2;
      for (var k = 0; k < RAT.length; k++) {
        /* each partial is a beating pair for the classic bell shimmer */
        for (var p = 0; p < 2; p++) {
          var detune = p === 0 ? 1 : 1 + rng.range(0.0006, 0.0022);
          var f = f0 * RAT[k] * detune;
          if (f > sr * 0.45) continue;
          var tau = tauBase * DEC[k];
          var amp = AMP[k] * (p === 0 ? 1 : 0.55);
          var pan = rng.range(-0.35, 0.35);
          panGains(pan, _pg);
          var w = TWO_PI * f / sr, phv = rng.range(0, TWO_PI), a = amp * 0.35;
          var kk = Math.exp(-1 / (tau * sr));
          var cnt = Math.min(n, Math.ceil(tau * 6 * sr));
          for (j = 0; j < cnt; j++) {
            var s = Math.sin(phv) * a;
            phv += w; a *= kk;
            L[j] += s * _pg[0]; R[j] += s * _pg[1];
          }
        }
      }
      /* soft mallet transient: low-passed noise puff + gentle click */
      var mlen = Math.ceil(0.05 * sr);
      for (var ch = 0; ch < 2; ch++) {
        var lp = new Biquad().lowpass(900, 0.8, sr);
        var dest = ch === 0 ? L : R;
        for (j = 0; j < mlen; j++) {
          var t = j / sr;
          var e = Math.min(1, t / 0.004) * Math.exp(-t / 0.014);
          dest[j] += lp.tick(rng.bi()) * e * 0.30;
        }
      }
      return b;
    }
  });

  /* --- thunder ------------------------------------------------------------ */
  reg({
    id: 'thunder', label: 'Thunder', cat: 'ambience',
    desc: 'Distant thunder: low-passed rumble with 2-4 rolling swells and one crack at the start.',
    params: [{ name: 'distance', label: 'Distance', min: 0, max: 1, step: 0.01, def: 0.5, unit: '' }],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm, dist = clamp(c.p.distance, 0, 1);
      var dur = (2.0 + dist * 2.0) * c.len;
      var b = mkBuf(sr, dur), n = b.n, L = b.L, R = b.R, j, ch;

      /* 1. rolling swells: sum of gaussian bumps */
      var nsw = rng.int(2, 4);
      var swT = [], swA = [], swW = [];
      for (var s = 0; s < nsw; s++) {
        swT.push(rng.range(0.10, 0.80) * dur);
        swA.push(rng.range(0.5, 1.0) / (s + 1));
        swW.push(rng.range(0.18, 0.42) * dur);
      }
      var cutoff = (420 - dist * 300) * pm;
      for (ch = 0; ch < 2; ch++) {
        var lp = new Biquad().lowpass(cutoff, 0.75, sr);
        var dest = ch === 0 ? L : R;
        for (j = 0; j < n; j++) {
          var t = j / sr, e = 0;
          for (var q = 0; q < nsw; q++) {
            var d = (t - swT[q]) / swW[q];
            e += swA[q] * Math.exp(-d * d);
          }
          var fade = Math.min(1, t / 0.03) * (1 - smoothstep((t - (dur - 0.4)) / 0.4));
          dest[j] += lp.tick(rng.bi()) * e * fade * (2.2 + dist * 2.0);
        }
      }
      /* 2. the crack at the start */
      var crackGain = 1 - dist * 0.86;
      var clen = Math.ceil((0.05 + dist * 0.10) * sr);
      for (ch = 0; ch < 2; ch++) {
        var clp = new Biquad().lowpass((4000 - dist * 3400) * pm, 0.8, sr);
        var dest2 = ch === 0 ? L : R;
        for (j = 0; j < clen; j++) {
          var t2 = j / sr;
          var e2 = Math.min(1, t2 / 0.002) * Math.exp(-t2 / (0.010 + dist * 0.03));
          dest2[j] += clp.tick(rng.bi()) * e2 * crackGain * 1.6;
        }
      }
      /* 3. low sub thump under the crack */
      var ph = 0, slen = Math.min(n, Math.ceil(0.35 * sr));
      for (j = 0; j < slen; j++) {
        var t3 = j / sr;
        var fr = (40 + 30 * Math.exp(-t3 / 0.06)) * pm;
        ph += TWO_PI * fr / sr;
        var e3 = Math.min(1, t3 / 0.01) * Math.exp(-t3 / 0.10);
        var v = Math.sin(ph) * e3 * 0.7 * crackGain;
        L[j] += v; R[j] += v;
      }
      return b;
    }
  });

  /* --- rain --------------------------------------------------------------- */
  /** Equal-power crossfade the tail into the head so the buffer loops. */
  function loopCrossfade(b, xfade) {
    var n = b.n, x = Math.min(xfade, Math.floor(n / 3)), i;
    if (x < 8) return;
    for (i = 0; i < x; i++) {
      var u = i / x, a = Math.sin(u * Math.PI * 0.5), c = Math.cos(u * Math.PI * 0.5);
      b.L[i] = b.L[i] * a + b.L[n - x + i] * c;
      b.R[i] = b.R[i] * a + b.R[n - x + i] * c;
    }
    b.n = n - x;
    b.L = b.L.subarray(0, b.n);
    b.R = b.R.subarray(0, b.n);
  }

  reg({
    id: 'rain', label: 'Rain', cat: 'ambience',
    desc: 'Rain ambience: filtered noise bed plus thousands of droplet impulses. Loopable via a crossfade of the tail into the head.',
    params: [{ name: 'density', label: 'Density', min: 0, max: 1, step: 0.01, def: 0.5, unit: '' }],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm, dens = clamp(c.p.density, 0, 1);
      var dur = 5.0 * c.len;
      var b = mkBuf(sr, dur + 0.25), n = b.n, L = b.L, R = b.R, j, ch;

      /* 1. filtered noise bed */
      for (ch = 0; ch < 2; ch++) {
        var bp = new Biquad().bandpass(2400, 0.6, sr);
        var hp = new Biquad().highpass(600, 0.7, sr);
        var lp = new Biquad().lowpass(7000, 0.7, sr);
        var dest = ch === 0 ? L : R;
        for (j = 0; j < n; j++) {
          var t = j / sr;
          var slow = 0.8 + 0.2 * Math.sin(TWO_PI * (0.11 * t) + ch);
          dest[j] += lp.tick(hp.tick(bp.tick(rng.bi()))) * 0.9 * slow;
        }
      }
      /* 2. low hiss floor */
      for (ch = 0; ch < 2; ch++) {
        var lpf = new Biquad().lowpass(400, 0.7, sr);
        var dest2 = ch === 0 ? L : R;
        for (j = 0; j < n; j++) dest2[j] += lpf.tick(rng.bi()) * 0.5;
      }
      /* 3. droplet impulses */
      var drops = Math.round((1300 + dens * 5200) * (dur / 10));
      for (var d = 0; d < drops; d++) {
        var st = Math.floor(rng.next() * (n - 60));
        var fr = rng.range(1300, 7200) * pm;
        if (fr > sr * 0.45) fr = sr * 0.45;
        var amp = rng.range(0.08, 0.9);
        var tau = rng.range(0.0012, 0.0055);
        var cnt = Math.min(Math.ceil(tau * 6 * sr) + 2, 60);
        panGains(rng.range(-1, 1), _pg);
        var gl = _pg[0] * amp, gr = _pg[1] * amp;
        var w = TWO_PI * fr / sr, a = 1, k = Math.exp(-1 / (tau * sr));
        for (j = 0; j < cnt; j++) {
          var s = Math.sin(w * j) * a;
          a *= k;
          L[st + j] += s * gl; R[st + j] += s * gr;
        }
      }
      loopCrossfade(b, Math.floor(0.25 * sr));
      return b;
    }
  });

  /* --- wind --------------------------------------------------------------- */
  reg({
    id: 'wind', label: 'Wind', cat: 'ambience',
    desc: 'Wind ambience: slow band-passed noise with LFO gusts, loopable.',
    params: [{ name: 'strength', label: 'Strength', min: 0, max: 1, step: 0.01, def: 0.5, unit: '' }],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm, st = clamp(c.p.strength, 0, 1);
      var dur = 5.0 * c.len;
      var b = mkBuf(sr, dur + 0.25), n = b.n, L = b.L, R = b.R, j, ch;
      for (ch = 0; ch < 2; ch++) {
        var sv = new SVF(sr); sv.setQ(1.1 + st * 1.6);
        var lp = new Biquad().lowpass(220, 0.7, sr);
        var dest = ch === 0 ? L : R;
        var p1 = rng.range(0, TWO_PI), p2 = rng.range(0, TWO_PI), p3 = rng.range(0, TWO_PI);
        for (j = 0; j < n; j++) {
          var t = j / sr;
          /* gust LFOs: two slow sines + a faster ripple */
          var g = 0.45 + 0.35 * Math.sin(TWO_PI * 0.13 * t + p1)
            + 0.20 * Math.sin(TWO_PI * 0.31 * t + p2)
            + 0.10 * Math.sin(TWO_PI * 0.71 * t + p3);
          g = clamp(g, 0.03, 1.4);
          if ((j & 31) === 0) sv.setFreq((180 + 900 * g * (0.6 + st * 0.9)) * pm);
          var nz = sv.tick(rng.bi());
          dest[j] += (nz * g * (0.7 + st * 0.9) + lp.tick(rng.bi()) * g * 0.9) * 1.5;
        }
      }
      loopCrossfade(b, Math.floor(0.25 * sr));
      return b;
    }
  });

  /* --- footsteps ---------------------------------------------------------- */
  reg({
    id: 'footsteps', label: 'Footsteps', cat: 'foley',
    desc: 'Gravel / stone footsteps: 1-4 crunch bursts spaced by a step interval.',
    params: [
      { name: 'steps', label: 'Steps', min: 1, max: 4, step: 1, def: 2, unit: '' },
      { name: 'surface', label: 'Surface', min: 0, max: 1, step: 0.01, def: 0.35, unit: '' }
    ],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm;
      var steps = Math.round(clamp(c.p.steps, 1, 4));
      var surf = clamp(c.p.surface, 0, 1);          // 0 gravel -> 1 stone
      var interval = 0.44 * c.len;
      var dur = steps * interval + 0.30;
      var b = mkBuf(sr, dur), n = b.n, L = b.L, R = b.R, j, ch;
      for (var s = 0; s < steps; s++) {
        var st = Math.floor((0.02 + s * interval + rng.range(-0.02, 0.02)) * sr);
        if (st < 0) st = 0;
        var amp = rng.range(0.8, 1.0);
        var pan = rng.range(-0.3, 0.3);
        panGains(pan, _pg);
        var gl = _pg[0], gr = _pg[1];
        /* crunch: noise through band-pass, amplitude-chopped by a granular gate */
        var fc = (700 + surf * 2200) * pm;
        var blen = Math.ceil((0.055 + surf * 0.04) * sr);
        for (ch = 0; ch < 2; ch++) {
          var bp = new Biquad().bandpass(fc * (ch ? 1.08 : 1), 1.1, sr);
          var gate = new OnePole(sr, 200 + rng.range(0, 400));
          var dest = ch === 0 ? L : R;
          var gg = ch === 0 ? gl : gr;
          for (j = 0; j < blen; j++) {
            if (st + j >= n) break;
            var t = j / sr;
            var e = Math.min(1, t / 0.0025) * Math.exp(-t / (0.018 + surf * 0.02));
            var gran = Math.abs(gate.tick(rng.bi() * 6));        // 0..~1 random chop
            dest[st + j] += bp.tick(rng.bi()) * e * (0.35 + gran * 1.1) * amp * gg * 0.9;
          }
        }
        /* foot plant: low thump */
        var ph = 0, tlen = Math.ceil(0.09 * sr), tau = 0.022 + (1 - surf) * 0.015;
        for (j = 0; j < tlen; j++) {
          if (st + j >= n) break;
          var t2 = j / sr;
          var fr = (55 + 55 * Math.exp(-t2 / 0.02)) * pm;
          ph += TWO_PI * fr / sr;
          var e2 = Math.min(1, t2 / 0.003) * Math.exp(-t2 / tau);
          var v = Math.sin(ph) * e2 * 0.55 * amp;
          L[st + j] += v * gl; R[st + j] += v * gr;
        }
        /* stone surface: tiny pitched tick */
        if (surf > 0.5) {
          var tw = TWO_PI * rng.range(1800, 3200) * pm / sr;
          var tlen2 = Math.ceil(0.02 * sr);
          for (j = 0; j < tlen2; j++) {
            if (st + j >= n) break;
            var e3 = Math.exp(-j / (0.004 * sr));
            var v3 = Math.sin(tw * j) * e3 * 0.16 * (surf - 0.5) * amp;
            L[st + j] += v3 * gl; R[st + j] += v3 * gr;
          }
        }
      }
      return b;
    }
  });

  /* --- heartbeat ---------------------------------------------------------- */
  reg({
    id: 'heartbeat', label: 'Heartbeat', cat: 'foley',
    desc: 'Two low thumps per beat (lub-dub) at a chosen tempo.',
    params: [{ name: 'bpm', label: 'BPM', min: 40, max: 160, step: 1, def: 70, unit: 'bpm' }],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm;
      var bpm = clamp(c.p.bpm, 40, 160);
      var dur = 2.0 * c.len;
      var b = mkBuf(sr, dur), n = b.n, L = b.L, R = b.R, j;
      var period = 60 / bpm;
      var beats = Math.max(1, Math.floor(dur / period));
      for (var k = 0; k < beats; k++) {
        var base = k * period + 0.03;
        for (var h = 0; h < 2; h++) {
          var st = Math.floor((base + (h ? 0.19 : 0)) * sr);
          var amp = h ? 0.62 : 1.0;
          var fhi = (h ? 78 : 68) * pm, flo = (h ? 44 : 38) * pm;
          var tau = h ? 0.038 : 0.055;
          var ph = 0, tlen = Math.ceil(0.26 * sr);
          var lp = new Biquad().lowpass(160, 0.8, sr);
          for (j = 0; j < tlen; j++) {
            if (st + j >= n) break;
            var t = j / sr;
            var fr = flo + (fhi - flo) * Math.exp(-t / 0.03);
            ph += TWO_PI * fr / sr;
            var e = Math.min(1, t / 0.008) * Math.exp(-t / tau);
            var v = (Math.sin(ph) * 0.9 + lp.tick(rng.bi()) * 0.35) * e * amp * 0.8;
            L[st + j] += v; R[st + j] += v;
          }
        }
      }
      return b;
    }
  });

  /* --- glassBreak --------------------------------------------------------- */
  reg({
    id: 'glassBreak', label: 'Glass Break', cat: 'impact',
    desc: 'Glass shatter: bright crack, a low thump, then a spray of high shard pings.',
    params: [
      { name: 'size', label: 'Size', min: 0, max: 1, step: 0.01, def: 0.5, unit: '' },
      { name: 'spread', label: 'Spread', min: 0, max: 1, step: 0.01, def: 0.5, unit: '' }
    ],
    fn: function (c) {
      var sr = c.sr, rng = c.rng, pm = c.pm;
      var size = clamp(c.p.size, 0, 1), spread = clamp(c.p.spread, 0, 1);
      var dur = (0.7 + spread * 1.1) * c.len;
      var b = mkBuf(sr, dur), n = b.n, L = b.L, R = b.R, j, ch;
      /* 1. crack */
      var clen = Math.ceil(0.045 * sr);
      for (ch = 0; ch < 2; ch++) {
        var hp = new Biquad().highpass(2400, 0.7, sr);
        var dest = ch === 0 ? L : R;
        for (j = 0; j < clen; j++) {
          var t = j / sr;
          var e = Math.min(1, t / 0.0005) * Math.exp(-t / 0.006);
          dest[j] += hp.tick(rng.bi()) * e * 1.1;
        }
      }
      /* 2. low thump */
      var ph = 0, tlen = Math.ceil(0.16 * sr);
      for (j = 0; j < tlen; j++) {
        var t2 = j / sr;
        var fr = (58 + 60 * Math.exp(-t2 / 0.03)) * pm;
        ph += TWO_PI * fr / sr;
        var e2 = Math.min(1, t2 / 0.004) * Math.exp(-t2 / 0.045);
        var v = Math.sin(ph) * e2 * 0.5;
        L[j] += v; R[j] += v;
      }
      /* 3. shard pings */
      var shards = Math.round(24 + spread * 40 + size * 20);
      for (var s = 0; s < shards; s++) {
        var st = Math.floor(rng.range(0, dur * 0.8) * sr);
        var fr2 = rng.range(1800, 9000) * pm * (1 - size * 0.35);
        if (fr2 > sr * 0.45) fr2 = sr * 0.45;
        var tau = rng.range(0.004, 0.045);
        var amp = rng.range(0.15, 0.8) * Math.exp(-st / (sr * dur * 0.9));
        var cnt = Math.min(Math.ceil(tau * 6 * sr) + 2, 2400);
        panGains(rng.range(-0.9, 0.9), _pg);
        var w = TWO_PI * fr2 / sr, a = amp, k = Math.exp(-1 / (tau * sr));
        for (j = 0; j < cnt; j++) {
          if (st + j >= n) break;
          var s2 = Math.sin(w * j) * a;
          a *= k;
          L[st + j] += s2 * _pg[0]; R[st + j] += s2 * _pg[1];
        }
      }
      return b;
    }
  });

  /* =========================================================================
   *  3.  PUBLIC API
   * ====================================================================== */

  var BY_ID = {};
  for (var gi = 0; gi < GENS.length; gi++) BY_ID[GENS[gi].id] = GENS[gi];

  function defaults(type) {
    var g = BY_ID[type];
    if (!g) return null;
    var o = {}, i, p;
    for (i = 0; i < g.params.length; i++) { p = g.params[i]; o[p.name] = p.def; }
    return o;
  }

  function list() {
    return GENS.map(function (g) {
      return {
        id: g.id, label: g.label, cat: g.cat, desc: g.desc,
        params: g.params.map(function (p) {
          return { name: p.name, label: p.label, min: p.min, max: p.max, step: p.step, def: p.def, unit: p.unit };
        })
      };
    });
  }

  function hashSeed(a, b, c, d) {
    var h = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791);
    for (var i = 0; i < d.length; i++) h = (h * 31 + d.charCodeAt(i)) | 0;
    return h >>> 0;
  }

  /* ---- declick + DC removal for a rendered cue buffer -------------------- */
  function cleanCue(b, sr) {
    var i, sL = 0, sR = 0, n = b.n;
    for (i = 0; i < n; i++) { sL += b.L[i]; sR += b.R[i]; }
    sL /= n; sR /= n;
    var fin = Math.min(Math.floor(0.003 * sr), n >> 2);
    var fout = Math.min(Math.floor(0.003 * sr), n >> 2);
    for (i = 0; i < n; i++) {
      var g = 1;
      if (i < fin) g = i / fin;
      if (i >= n - fout) g = Math.min(g, (n - 1 - i) / fout);
      b.L[i] = (b.L[i] - sL) * g;
      b.R[i] = (b.R[i] - sR) * g;
    }
    b.L[0] = 0; b.R[0] = 0; b.L[n - 1] = 0; b.R[n - 1] = 0;
  }

  /* ---- main renderer ----------------------------------------------------- */
  function render(cues, durationSec, opts) {
    opts = opts || {};
    var sr = opts.sampleRate || SR;
    var master = (opts.master === undefined) ? 0 : opts.master;
    var doNorm = opts.normalize !== false;
    var fadeOut = (opts.fadeOut === undefined) ? 0.02 : opts.fadeOut;
    var seed = (opts.seed === undefined) ? 1 : opts.seed;

    var N = Math.max(1, Math.ceil(durationSec * sr));
    var L = new Float32Array(N), R = new Float32Array(N);
    cues = cues || [];

    for (var ci = 0; ci < cues.length; ci++) {
      var cue = cues[ci];
      if (!cue || !BY_ID[cue.type]) continue;
      var g = BY_ID[cue.type];

      /* params: defaults overridden by cue.p */
      var p = defaults(cue.type);
      if (cue.p) for (var k in cue.p) if (Object.prototype.hasOwnProperty.call(cue.p, k) && cue.p[k] !== undefined) p[k] = cue.p[k];
      for (var pi = 0; pi < g.params.length; pi++) {
        var pd = g.params[pi];
        p[pd.name] = clamp(Number(p[pd.name]), pd.min, pd.max);
        if (pd.step >= 1) p[pd.name] = Math.round(p[pd.name]);
        if (!isFinite(p[pd.name])) p[pd.name] = pd.def;
      }

      var rng = new RNG(hashSeed(seed | 0, (cue.seed === undefined ? 1 : cue.seed) | 0, ci, cue.type));
      var pm = Math.pow(2, clamp(cue.pitch === undefined ? 0 : cue.pitch, -12, 12) / 12);
      var len = clamp(cue.len === undefined ? 1 : cue.len, 0.25, 4);

      var b = g.fn({ sr: sr, rng: rng, p: p, pm: pm, len: len });
      cleanCue(b, sr);
      normalizeBuf(b);

      var gain = dbToLin(clamp(cue.gain === undefined ? 0 : cue.gain, -24, 12));
      panGains(clamp(cue.pan === undefined ? 0 : cue.pan, -1, 1), _pg);
      var gl = _pg[0] * gain, gr = _pg[1] * gain;
      var off = Math.round((cue.t || 0) * sr);
      var bn = b.n, bL = b.L, bR = b.R;
      for (var j = 0; j < bn; j++) {
        var idx = off + j;
        if (idx < 0) continue;
        if (idx >= N) break;
        L[idx] += bL[j] * gl;
        R[idx] += bR[j] * gr;
      }
    }

    /* ---- master chain: gain -> soft limit (tanh) -> fade -> normalise ---- */
    var mg = dbToLin(master);
    var i, v, pk = 0;
    for (i = 0; i < N; i++) {
      v = Math.tanh(L[i] * mg); L[i] = v; if (Math.abs(v) > pk) pk = Math.abs(v);
      v = Math.tanh(R[i] * mg); R[i] = v; if (Math.abs(v) > pk) pk = Math.abs(v);
    }
    if (fadeOut > 0) {
      var fo = Math.min(Math.floor(fadeOut * sr), N);
      for (i = 0; i < fo; i++) {
        var kk = i / fo, ix = N - 1 - i;
        L[ix] *= kk; R[ix] *= kk;
      }
    }
    /* short fade-in so the very first sample is silent */
    var fi = Math.min(Math.floor(0.001 * sr), N);
    for (i = 0; i < fi; i++) { var kf = i / fi; L[i] *= kf; R[i] *= kf; }

    if (doNorm && pk > 1e-9) {
      var tg = dbToLin(-1) / pk;
      for (i = 0; i < N; i++) { L[i] *= tg; R[i] *= tg; }
      pk *= tg;
    }

    var sum = 0;
    for (i = 0; i < N; i++) { sum += L[i] * L[i] + R[i] * R[i]; }
    var rms = Math.sqrt(sum / (2 * N));

    return { sampleRate: sr, length: N, L: L, R: R, peak: pk, rms: rms };
  }

  /* ---- 16-bit PCM WAV writer -------------------------------------------- */
  function toWav16(L, R, sampleRate) {
    var n = Math.min(L.length, R.length);
    var buf = new ArrayBuffer(44 + n * 4);
    var dv = new DataView(buf);
    function str(off, s) { for (var i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)); }
    str(0, 'RIFF');
    dv.setUint32(4, 36 + n * 4, true);
    str(8, 'WAVE');
    str(12, 'fmt ');
    dv.setUint32(16, 16, true);          // fmt chunk size
    dv.setUint16(20, 1, true);           // PCM
    dv.setUint16(22, 2, true);           // 2 channels
    dv.setUint32(24, sampleRate, true);
    dv.setUint32(28, sampleRate * 4, true);   // byte rate
    dv.setUint16(32, 4, true);           // block align
    dv.setUint16(34, 16, true);          // bits per sample
    str(36, 'data');
    dv.setUint32(40, n * 4, true);
    var o = 44, i, s;
    for (i = 0; i < n; i++) {
      s = L[i]; if (s > 1) s = 1; else if (s < -1) s = -1;
      dv.setInt16(o, s < 0 ? Math.round(s * 32768) : Math.round(s * 32767), true); o += 2;
      s = R[i]; if (s > 1) s = 1; else if (s < -1) s = -1;
      dv.setInt16(o, s < 0 ? Math.round(s * 32768) : Math.round(s * 32767), true); o += 2;
    }
    return buf;
  }

  function renderWav(cues, durationSec, opts) {
    var r = render(cues, durationSec, opts);
    return toWav16(r.L, r.R, r.sampleRate);
  }

  /* ---- export ----------------------------------------------------------- */
  var CGISfx = {
    version: VERSION,
    list: list,
    render: render,
    toWav16: toWav16,
    renderWav: renderWav,
    defaults: defaults,
    /* toolbox exposed for callers that want to build custom generators */
    dsp: {
      RNG: RNG, Biquad: Biquad, OnePole: OnePole, SVF: SVF,
      whiteNoise: whiteNoise, pinkNoise: pinkNoise, brownNoise: brownNoise,
      sawAt: sawAt, sqrAt: sqrAt, adEnv: adEnv,
      panGains: panGains, addMono: addMono, addStereo: addStereo, mkBuf: mkBuf,
      dbToLin: dbToLin, linToDb: linToDb, clamp: clamp, smoothstep: smoothstep
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = CGISfx;
  if (global) global.CGISfx = CGISfx;

})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
