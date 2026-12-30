p = '/scratch/work/repo/index.html'
s = open(p).read()

GL_CODE = r'''
/* ---------- WebGL2 effect stage (fast path, falls back to the 2D loops) ---------- */
let GL = null;

const GL_VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const GL_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex, uTex2;
uniform sampler3D uLut;
uniform vec2 uRes, uDir;
uniform float uT, uStage;
uniform float uGlitch, uPixelate, uEdge, uBlurAmt;
uniform float uChromaOn, uChromaTol, uChromaSoft;
uniform vec3 uChromaCol;
uniform float uExposure, uContrast, uSat, uTemp, uTint, uGamma, uLift, uGain, uPoster, uInvert;
uniform float uGrain, uScan, uVig;
uniform float uMaskOn, uMaskShape, uMaskFeather, uMaskInvert;
uniform vec4 uMask;
uniform float uLutOn, uLutSize, uBloom;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }

void main(){
  vec2 uv = vUv;

  if (uStage < 0.5){                       // stage 0 — glitch + pixelate
    if (uGlitch > 0.001){
      float row = floor(uv.y * uRes.y);
      float s = (sin(row * 0.11 + uT * 9.0) * 0.6 + (hash(vec2(row, floor(uT * 24.0))) - 0.5) * 0.4) * uGlitch * 0.07;
      uv.x = fract(uv.x + s);
    }
    if (uPixelate > 1.5){
      vec2 q = floor(uv * uRes / uPixelate) * uPixelate / uRes;
      uv = q + (uPixelate * 0.5) / uRes;
    }
    o = texture(uTex, uv);
    return;
  }

  if (uStage < 1.5){                       // stage 1 — separable gaussian
    vec3 acc = vec3(0.0);
    float wsum = 0.0;
    for (int i = -6; i <= 6; i++){
      float fi = float(i);
      float w = exp(-(fi * fi) / 18.0);
      acc += texture(uTex, uv + uDir * fi * uBlurAmt).rgb * w;
      wsum += w;
    }
    o = vec4(acc / wsum, 1.0);
    return;
  }

  if (uStage < 2.5){                       // stage 2 — bright pass
    vec3 c = texture(uTex, uv).rgb;
    float l = luma(c);
    o = vec4(l > 0.5 ? (c - 0.5) * 2.0 : vec3(0.0), 1.0);
    return;
  }

  // stage 3 — everything else
  vec4 orig = texture(uTex, uv);
  vec3 col = orig.rgb;

  if (uBloom > 0.001) col += texture(uTex2, uv).rgb * uBloom;

  if (uEdge > 0.001){
    float gx = 0.0, gy = 0.0;
    vec2 px = 1.0 / uRes;
    gx = luma(texture(uTex, uv + vec2(-px.x, 0)).rgb) * -1.0 + luma(texture(uTex, uv + vec2(px.x, 0)).rgb);
    gy = luma(texture(uTex, uv + vec2(0, -px.y)).rgb) * -1.0 + luma(texture(uTex, uv + vec2(0, px.y)).rgb);
    col += vec3(sqrt(gx * gx + gy * gy) * uEdge);
  }

  float alpha = 1.0;
  if (uChromaOn > 0.5){
    float d = distance(col, uChromaCol);
    if (d < uChromaTol) alpha = 0.0;
    else if (d < uChromaTol + uChromaSoft) alpha = (d - uChromaTol) / uChromaSoft;
  }

  float ex = pow(2.0, uExposure * 2.0);
  col *= ex;
  col.r *= 1.0 + uTemp * 0.3;
  col.b *= 1.0 - uTemp * 0.3;
  col.g *= 1.0 + uTint * 0.2;
  col = (col + uLift * 0.19) * (1.0 + uGain);
  col = (col - 0.5) * (1.0 + uContrast) + 0.5;
  float l = luma(col);
  col = mix(vec3(l), col, 1.0 + uSat);
  if (uGamma != 1.0) col = pow(max(col, 0.0), vec3(1.0 / uGamma));
  if (uPoster > 0.5){
    float n = max(2.0, uPoster) - 1.0;
    col = floor(col * n + 0.5) / n;
  }
  if (uInvert > 0.5) col = 1.0 - col;

  if (uLutOn > 0.5){
    vec3 uvw = (clamp(col, 0.0, 1.0) * (uLutSize - 1.0) + 0.5) / uLutSize;
    col = texture(uLut, uvw).rgb;
  }

  if (uScan > 0.001){
    float row = floor(uv.y * uRes.y);
    if (mod(row, 3.0) < 0.5) col *= 1.0 - uScan * 0.75;
  }
  if (uGrain > 0.001){
    float n = (hash(uv * uRes + uT * 60.0) - 0.5) * uGrain * 0.28;
    col += n;
  }
  if (uVig > 0.001){
    float r = length(uv - 0.5) * 1.414;
    col *= 1.0 - uVig * pow(max(r - 0.35, 0.0) / 0.65, 1.8);
  }

  if (uMaskOn > 0.5){
    vec2 p = (uv - uMask.xy) / uMask.zw;
    float d = uMaskShape > 0.5 ? max(abs(p.x), abs(p.y)) : length(p);
    float f = max(0.001, uMaskFeather);
    float a = d <= 1.0 - f ? 1.0 : d >= 1.0 ? 0.0 : (1.0 - d) / f;
    if (uMaskInvert > 0.5) a = 1.0 - a;
    col = mix(orig.rgb, col, a);
  }

  o = vec4(clamp(col, 0.0, 1.0), alpha);
}`;

function glProgram(g, vsSrc, fsSrc){
  const mk = (type, src) => {
    const sh = g.createShader(type);
    g.shaderSource(sh, src);
    g.compileShader(sh);
    if (!g.getShaderParameter(sh, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(sh));
    return sh;
  };
  const prog = g.createProgram();
  g.attachShader(prog, mk(g.VERTEX_SHADER, vsSrc));
  g.attachShader(prog, mk(g.FRAGMENT_SHADER, fsSrc));
  g.linkProgram(prog);
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(prog));
  return prog;
}

function initGL(){
  try {
    const c = document.createElement('canvas');
    const g = c.getContext('webgl2', {preserveDrawingBuffer: true, alpha: true, premultipliedAlpha: false});
    if (!g) return null;

    const prog = glProgram(g, GL_VERT, GL_FRAG);
    const vao = g.createVertexArray();
    g.bindVertexArray(vao);
    const buf = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, buf);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), g.STATIC_DRAW);
    const loc = g.getAttribLocation(prog, 'aPos');
    g.enableVertexAttribArray(loc);
    g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);

    const mkTex = () => {
      const t = g.createTexture();
      g.bindTexture(g.TEXTURE_2D, t);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      return t;
    };
    const mkFbo = () => {
      const t = mkTex();
      const f = g.createFramebuffer();
      g.bindFramebuffer(g.FRAMEBUFFER, f);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
      g.bindFramebuffer(g.FRAMEBUFFER, null);
      return {tex: t, fbo: f};
    };

    return {
      g, c, prog, vao,
      src: mkTex(),
      a: mkFbo(), b: mkFbo(), c2: mkFbo(),
      lutTex: g.createTexture(),
      w: 0, h: 0,
      u: {}
    };
  } catch (err) {
    console.warn('WebGL path unavailable:', err.message);
    return null;
  }
}

function glResize(GL, W, H){
  if (GL.w === W && GL.h === H) return;
  GL.w = W; GL.h = H;
  GL.c.width = W; GL.c.height = H;
  for (const f of [GL.a, GL.b, GL.c2]){
    GL.g.bindTexture(GL.g.TEXTURE_2D, f.tex);
    GL.g.texImage2D(GL.g.TEXTURE_2D, 0, GL.g.RGBA, W, H, 0, GL.g.RGBA, GL.g.UNSIGNED_BYTE, null);
  }
}

function glUploadLut(GL){
  if (!lut) return;
  const g = GL.g;
  const n = lut.size;
  const u8 = new Uint8Array(n * n * n * 3);
  for (let i = 0; i < u8.length; i++) u8[i] = Math.round(lut.data[i] * 255);
  g.bindTexture(g.TEXTURE_3D, GL.lutTex);
  g.texImage3D(g.TEXTURE_3D, 0, g.RGB8, n, n, n, 0, g.RGB, g.UNSIGNED_BYTE, u8);
  g.texParameteri(g.TEXTURE_3D, g.TEXTURE_MIN_FILTER, g.LINEAR);
  g.texParameteri(g.TEXTURE_3D, g.TEXTURE_MAG_FILTER, g.LINEAR);
  g.texParameteri(g.TEXTURE_3D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_3D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_3D, g.TEXTURE_WRAP_R, g.CLAMP_TO_EDGE);
  GL.lutSize = n;
  GL.lutReady = true;
}

function applyGL(t, W, H){
  const g = GL.g;
  glResize(GL, W, H);
  if (lut && !GL.lutReady) glUploadLut(GL);
  if (!lut) GL.lutReady = false;

  const P = GL.prog;
  g.useProgram(P);
  g.bindVertexArray(GL.vao);
  g.viewport(0, 0, W, H);

  // upload the current 2D stage (base frame + tilt) as the source texture
  g.activeTexture(g.TEXTURE0);
  g.bindTexture(g.TEXTURE_2D, GL.src);
  g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, out);

  const U = n => g.getUniformLocation(P, n);
  const set = (n, v) => {
    const l = U(n);
    if (l === null) return;
    if (typeof v === 'number') g.uniform1f(l, v);
    else if (v.length === 2) g.uniform2f(l, v[0], v[1]);
    else if (v.length === 3) g.uniform3f(l, v[0], v[1], v[2]);
    else if (v.length === 4) g.uniform4f(l, v[0], v[1], v[2], v[3]);
  };

  set('uRes', [W, H]);
  set('uT', t);
  set('uGlitch', F.glitch);
  set('uPixelate', F.pixelate);
  set('uEdge', F.edge);
  set('uChromaOn', F.chromaOn ? 1 : 0);
  const cc = hex2rgb(F.chromaColor);
  set('uChromaCol', [cc[0] / 255, cc[1] / 255, cc[2] / 255]);
  set('uChromaTol', F.chromaTol / 441.7);
  set('uChromaSoft', Math.max(1, F.chromaSmooth) / 441.7);
  set('uExposure', F.exposure);
  set('uContrast', F.contrast);
  set('uSat', F.saturation);
  set('uTemp', F.temperature);
  set('uTint', F.tint);
  set('uGamma', F.gamma);
  set('uLift', F.lift);
  set('uGain', F.gain);
  set('uPoster', F.posterize);
  set('uInvert', F.invert ? 1 : 0);
  set('uGrain', F.grain);
  set('uScan', F.scanlines);
  set('uVig', F.vignette);
  set('uMaskOn', F.maskOn ? 1 : 0);
  set('uMaskShape', F.maskShape);
  set('uMaskFeather', F.maskFeather);
  set('uMaskInvert', F.maskInvert ? 1 : 0);
  set('uMask', [F.maskX, 1 - F.maskY, F.maskW / 2, F.maskH / 2]);
  set('uLutOn', lut && F.lutOn ? 1 : 0);
  set('uLutSize', GL.lutSize || 2);
  set('uBloom', F.bloom);

  const bindTex = (unit, tex) => {
    g.activeTexture(g.TEXTURE0 + unit);
    g.bindTexture(g.TEXTURE_2D, tex);
  };
  const setInt = (n, v) => { const l = U(n); if (l !== null) g.uniform1i(l, v); };
  setInt('uTex', 0);
  setInt('uTex2', 1);
  setInt('uLut', 2);
  if (GL.lutReady){
    g.activeTexture(g.TEXTURE2);
    g.bindTexture(g.TEXTURE_3D, GL.lutTex);
  }

  const pass = (stage, target) => {
    g.bindFramebuffer(g.FRAMEBUFFER, target ? target.fbo : null);
    set('uStage', stage);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  };

  // 1 — glitch + pixelate into A
  bindTex(0, GL.src);
  pass(0, GL.a);

  // 2 — blur
  let cur = GL.a;
  if (F.blur > 0){
    const r = F.blur / W;
    bindTex(0, GL.a.tex);
    set('uDir', [r, 0]); set('uBlurAmt', 1);
    pass(1, GL.b);
    bindTex(0, GL.b.tex);
    set('uDir', [0, r]);
    pass(1, GL.a);
  }

  // 3 — bloom
  if (F.bloom > 0){
    bindTex(0, GL.a.tex);
    pass(2, GL.b);
    const r = (0.004 + F.bloom * 0.012);
    bindTex(0, GL.b.tex);
    set('uDir', [r, 0]); set('uBlurAmt', 1);
    pass(1, GL.c2);
    bindTex(0, GL.c2.tex);
    set('uDir', [0, r]);
    pass(1, GL.b);
  }

  // 4 — final composite to the screen
  bindTex(0, GL.a.tex);
  bindTex(1, (F.bloom > 0 ? GL.b : GL.a).tex);
  pass(3, null);

  ctx.drawImage(GL.c, 0, 0);
}

'''

anchor = "/* ---------- overlays ---------- */"
assert anchor in s
s = s.replace(anchor, GL_CODE + anchor, 1)

# hook into render
s = s.replace("""  // 3 — per-pixel effects
  const id = ctx.getImageData(0, 0, W, H);
  applyFx(id, W, H, t);
  ctx.putImageData(id, 0, 0);""",
"""  // 3 — per-pixel effects (GPU shader path, CPU fallback)
  if (GL){
    applyGL(t, W, H);
  } else {
    const id = ctx.getImageData(0, 0, W, H);
    applyFx(id, W, H, t);
    ctx.putImageData(id, 0, 0);
  }""")

# init on load
s = s.replace("/* ---------- go ---------- */\npushHistory();",
              "/* ---------- go ---------- */\nGL = initGL();\npushHistory();")

s = s.replace("const VERSION = '5.0';", "const VERSION = '6.0';")
s = s.replace("v5.0 · 2026-12-30", "v6.0 · 2026-12-30")

open(p, 'w').write(s)
print('gl patched', len(s))
