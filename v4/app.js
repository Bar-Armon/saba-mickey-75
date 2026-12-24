/* Saba Mickey 75 — "Stardust Lake"
 * v4: every scene is a living 2.5D painted world: depth-relief parallax (gyro / mouse), depth of field,
 * volumetric light scattering, drifting mist, reflective water with ripples, rain rings and caustics,
 * twinkling skies, per-scene 3D particles (dust, fireflies, rain) and glossy-floor reflections.
 * The cover and finale keep the ray-traced night sky + mirror lake.
 * Raw WebGL: ray-traced night sky + mirror lake (bg canvas), floating die-cut
 * illustrations that dissolve into / assemble from GPU stardust (fx canvas),
 * a synthesized music-box, and icon-only navigation. Only greeting text is shown.
 */
(function () {
  'use strict';

  const DATA = JSON.parse(document.getElementById('data').textContent);
  const N = DATA.length;
  let cur = 0;
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const ease = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const FIXED = /[?&]fixed/.test(location.search);
  if (/[?&]clean/.test(location.search)) document.body.classList.add('clean');
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------------------------------------------------------- looks
  // palette: [skyTop, horizon, nebulaA, nebulaB, glow]; front: index in imgs ([right, left]) that stands in front
  const LOOK = [
    { pal: ['#070514', '#3a1236', '#6a2458', '#c27a2c', '#ffcf7a'] },
    { pal: ['#090b26', '#55263a', '#9a4a32', '#e0a050', '#ffc477'], front: 0 },
    { pal: ['#05101a', '#1c3a2c', '#2f6b4a', '#9cc35e', '#e2f5a6'], front: 0 },
    { pal: ['#03121e', '#0a3a48', '#11768a', '#3cc0d2', '#a4f2ff'], front: 1 },
    { pal: ['#10080e', '#3d2018', '#8a4a2a', '#d08a40', '#ffc884'], front: 0 },
    { pal: ['#0d0a05', '#33270f', '#6b5520', '#a87240', '#f4d496'], front: 0 },
    { pal: ['#040a1c', '#13274e', '#2a4a9a', '#6a86e6', '#a8c4ff'], front: 0 },
    { pal: ['#03101a', '#0e3040', '#1a6a70', '#34b4a2', '#8affe2'], front: 0 },
    { pal: ['#0f0805', '#3a2214', '#7a4a20', '#c48c30', '#ffd284'], front: 0 },
    { pal: ['#0b0617', '#2d193e', '#6a3a9a', '#c462c4', '#e6b6ff'], front: 1 },
    { pal: ['#070913', '#2a2e42', '#4a5272', '#b4363a', '#ffb8a4'], front: 0 },
    { pal: ['#11030b', '#4a0e26', '#9a1a40', '#e4a632', '#ffd484'], front: 0 }
  ].map((l) => ({ pal: l.pal.map(hex), front: l.front || 0 }));
  // painted backdrops (null = ray-traced night lake). fx: [waterShimmer, lightRays, rain, waterTopV]; ray: light source in image uv (v up)
  // painted worlds (null = ray-traced night lake)
  // fx: [mist, water, rain, caustics]  pp: [focus depth, waterline v, reflection mix, sky twinkle]
  // l1/l2: light sources [u, v, strength, warmth] in image uv (v up); refl/shadow: standee reflection + contact shadow; mote: 1 dust, 2 fireflies, 3 rain
  const BGS = [null,
    { bg: 'walk', fx: [0.5, 0, 0, 0], pp: [0.31, 0, 0, 0.6], l1: [0.576, 0.512, 0.5, 1], l2: [0, 0, 0, 0], refl: 0, shadow: 1, mote: 1 },
    { bg: 'bike', fx: [0.7, 0, 0, 0], pp: [0.38, 0, 0, 0.6], l1: [0.5, 0.6, 0.95, 1], l2: [0, 0, 0, 0], refl: 0, shadow: 1, mote: 2 },
    { bg: 'pool', fx: [0.25, 1, 0, 1], pp: [0.28, 0.385, 0.35, 1.0], l1: [0.547, 0.49, 0.35, 1], l2: [0.17, 0.63, 0.35, 1], refl: 0.7, shadow: 0.3, mote: 2 },
    { bg: 'phone', fx: [0.15, 0, 0, 0], pp: [0.3, 0, 0, 0.8], l1: [0.635, 0.59, 0.65, 1], l2: [0.493, 0.72, 0.45, 0], refl: 0.25, shadow: 1, mote: 1 },
    { bg: 'choco', fx: [0.15, 0, 0, 0], pp: [0.43, 0, 0, 0.8], l1: [0.405, 0.752, 0.75, 1], l2: [0.732, 0.727, 0.65, 1], refl: 0.25, shadow: 1, mote: 1 },
    { bg: 'conf', fx: [0.3, 0, 0, 0], pp: [0.25, 0, 0, 0], l1: [0.635, 0.975, 0.4, 1], l2: [0.53, 0.61, 0.2, 1], refl: 0.3, shadow: 1, mote: 1 },
    { bg: 'tech', fx: [0.15, 0, 0, 0], pp: [0.51, 0, 0, 0.8], l1: [0.478, 0.55, 0.85, 1], l2: [0.69, 0.71, 0.3, 0], refl: 0.2, shadow: 1, mote: 1 },
    { bg: 'watches', fx: [0.15, 0, 0, 0], pp: [0.22, 0, 0, 0], l1: [0.772, 0.49, 0.95, 1], l2: [0.3, 0.765, 0.2, 1], refl: 0.25, shadow: 1, mote: 1 },
    { bg: 'gallery', fx: [0.2, 0, 0, 0], pp: [0.37, 0, 0, 0], l1: [0.703, 0.57, 0.65, 1], l2: [0.225, 0.815, 0.45, 1], refl: 0.45, shadow: 0.6, mote: 1 },
    { bg: 'london', fx: [0.6, 1, 1, 0], pp: [0.2, 0.326, 0.55, 0.3], l1: [0.581, 0.668, 0.55, 1], l2: [0.732, 0.414, 0.6, 1], refl: 0.6, shadow: 0.4, mote: 3 },
    null];
  LOOK.forEach((l, i) => { l.w = BGS[i]; l.bg = BGS[i] ? BGS[i].bg : null; });

  // ---------------------------------------------------------------- DOM
  const bgCanvas = $('bg'), fxCanvas = $('fx'), linesEl = $('lines'), storyEl = $('story');
  const scrimEl = $('scrim'), navEl = $('nav'), nextBtn = $('next'), prevBtn = $('prev');
  const dotsEl = $('dots'), soundBtn = $('sound');
  const measureInner = document.querySelector('#measure > div');
  const measureEl = $('measure');

  for (let i = 1; i < N; i++) { const d = document.createElement('div'); d.className = 'dot'; dotsEl.appendChild(d); }

  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  function textHTML(d) {
    if (d.cover) return '';
    const all = [];
    if (d.salutation) all.push(d.salutation);
    d.couplets.forEach((c) => all.push(c[0], c[1]));
    if (d.signature) all.push(d.signature[0], d.signature[1]);
    const total = all.join(' ').split(' ').length;
    const step = Math.min(70, 1900 / total);
    let k = 0;
    const words = (s) => s.split(' ').map((w) => `<span class="w" style="--d:${Math.round(k++ * step)}">${esc(w)}</span>`).join(' ');
    let h = '';
    if (d.salutation) h += `<p class="l sal">${words(d.salutation)}</p>`;
    d.couplets.forEach((c) => { h += `<div class="couplet"><p class="l">${words(c[0])}</p><p class="l">${words(c[1])}</p></div>`; });
    if (d.signature) { k += 3; h += `<div class="sig"><p class="l">${words(d.signature[0])}</p><p class="l">${words(d.signature[1])}</p></div>`; }
    return h;
  }

  // ---------------------------------------------------------------- layout
  const L = { W: 0, H: 0, safeT: 0, safeB: 0, navH: 96, split: false, fs: 24, textH: [], textW: 0 };
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
  document.body.appendChild(probe);

  function measureOne(i, fs, width) {
    if (DATA[i].cover) return 0;
    measureEl.style.width = width + 'px';
    measureEl.style.setProperty('--fs', fs + 'px');
    measureInner.innerHTML = textHTML(DATA[i]);
    return measureInner.offsetHeight;
  }

  // Each page gets the LARGEST font that fits (big, legible text first; the scene takes what is left).
  function chooseLayout() {
    L.W = window.innerWidth; L.H = window.innerHeight;
    const cs = getComputedStyle(probe);
    L.safeT = parseFloat(cs.paddingTop) || 0; L.safeB = parseFloat(cs.paddingBottom) || 0;
    L.split = L.W > L.H * 1.2 && L.H < 640;
    L.navH = L.split ? 84 : (L.H < 640 ? 84 : 96);
    let width, avail, fs0, fsMin;
    if (L.split) {
      width = Math.floor(L.W * 0.5);
      avail = L.H - L.safeT - L.safeB - L.navH - 16;
      fs0 = 28; fsMin = 15;
    } else {
      width = L.W;
      avail = (L.H - L.safeT - L.safeB - L.navH) * (L.W > 760 ? 0.42 : 0.56);
      fs0 = L.W > 760 ? clamp(L.H * 0.04, 24, 36) : clamp(L.W * 0.07, 20, 30);
      fsMin = 17;
    }
    L.fs = []; L.textH = []; L.textW = width;
    for (let i = 0; i < N; i++) {
      let fs = fs0, h = measureOne(i, fs, width);
      while (h > avail && fs > fsMin) { fs -= 0.5; h = measureOne(i, fs, width); }
      L.fs.push(fs); L.textH.push(h);
    }
    document.documentElement.style.setProperty('--nav-h', L.navH + 'px');
    document.body.classList.toggle('split', L.split);
    if (L.split) {
      Object.assign(storyEl.style, { left: '0px', right: 'auto', width: width + 'px', top: (L.safeT + 8) + 'px', bottom: (L.navH + L.safeB) + 'px', height: 'auto' });
      Object.assign(navEl.style, { width: width + 'px', right: 'auto' });
      Object.assign(scrimEl.style, { top: '0px', height: 'auto', width: (width + 40) + 'px', right: 'auto' });
      scrimEl.style.background = 'linear-gradient(to left, rgba(3,3,10,0) 0%, rgba(3,3,10,.7) 18%, rgba(3,3,10,.82) 100%)';
    } else {
      Object.assign(storyEl.style, { left: '0px', right: '0px', width: 'auto', top: 'auto', bottom: (L.navH + L.safeB) + 'px', height: 'auto' });
      Object.assign(navEl.style, { width: 'auto', right: '0px' });
      Object.assign(scrimEl.style, { top: 'auto', width: 'auto', right: '0px' });
      scrimEl.style.background = '';
    }
  }

  function sceneRect(i) {
    if (L.split && !DATA[i].cover) {
      const x = L.textW + 4;
      return { x, y: L.safeT + 14, w: L.W - x - 14, h: L.H - L.safeT - L.safeB - 28 };
    }
    const th = L.textH[i];
    const top = L.safeT + (L.W > 760 ? 28 : 20);
    const bottom = L.H - L.safeB - L.navH - th - (th ? 16 : 8);
    return { x: 10, y: top, w: L.W - 20, h: Math.max(120, bottom - top) };
  }
  function scrimHeight(i) {
    if (L.split) return 0;
    const th = L.textH[i];
    return th ? th + L.navH + L.safeB + 70 : L.navH + L.safeB + 30;
  }

  // ---------------------------------------------------------------- images
  const IMG = {};
  function loadImg(key) {
    if (IMG[key]) return IMG[key].p;
    const im = new Image();
    im.decoding = 'async';
    const rec = { im, ok: false };
    rec.p = new Promise((res) => {
      im.onload = () => { rec.ok = true; res(rec); };
      im.onerror = () => { res(rec); };
    });
    im.src = '../assets/' + key + '.webp';
    IMG[key] = rec;
    return rec.p;
  }
  const loadSpread = (i) => Promise.all(DATA[i].imgs.map(loadImg));

  // ---------------------------------------------------------------- matrices
  const M4 = {
    persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2), nf = 1 / (n - f); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0]; },
    lookAt(e, c, u) {
      let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2]; let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
      let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx; l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
    },
    mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    xf(m, v) { return [0, 1, 2, 3].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r] * v[3]); },
    inv(m) {
      const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
      const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
      const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
      const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
      const det = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
      return [(a11 * b11 - a12 * b10 + a13 * b09) * det, (a02 * b10 - a01 * b11 - a03 * b09) * det, (a31 * b05 - a32 * b04 + a33 * b03) * det, (a22 * b04 - a21 * b05 - a23 * b03) * det,
        (a12 * b08 - a10 * b11 - a13 * b07) * det, (a00 * b11 - a02 * b08 + a03 * b07) * det, (a32 * b02 - a30 * b05 - a33 * b01) * det, (a20 * b05 - a22 * b02 + a23 * b01) * det,
        (a10 * b10 - a11 * b08 + a13 * b06) * det, (a01 * b08 - a00 * b10 - a03 * b06) * det, (a30 * b04 - a31 * b02 + a33 * b00) * det, (a21 * b02 - a20 * b04 - a23 * b00) * det,
        (a11 * b07 - a10 * b09 - a12 * b06) * det, (a00 * b09 - a01 * b07 + a02 * b06) * det, (a31 * b01 - a30 * b03 - a32 * b00) * det, (a20 * b03 - a21 * b01 + a22 * b00) * det];
    },
    model(x, y, z, ry, rx, w, h) {
      const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
      // T * Ry * Rx * S
      return [cy * w, 0, -sy * w, 0, sy * sx * h, cx * h, cy * sx * h, 0, sy * cx, -sx, cy * cx, 0, x, y, z, 1];
    }
  };

  // ---------------------------------------------------------------- arrangement + camera fit
  const CAM = { dist: 3.7, fov: 30 * Math.PI / 180, target: [0, 0.55, 0] };

  function arrangement(i, rect) {
    const d = DATA[i];
    const asp = d.imgs.map((k) => { const r = IMG[k]; return r && r.ok ? r.im.naturalWidth / r.im.naturalHeight : 1; });
    const ar = rect.w / rect.h;
    if (d.cover) {
      return { pitch: -0.04, items: [{ key: d.imgs[0], x: 0, y: 0.07, z: 0, h: 1.3, ry: 0, asp: asp[0] }] };
    }
    if (ar > 1.25) {
      const h = 1.0, g = 0.1;
      const w0 = asp[0] * h, w1 = asp[1] * h;
      return {
        pitch: -0.05, items: [
          { key: d.imgs[0], x: w0 / 2 + g / 2, y: 0.07, z: 0, h, ry: -0.2, asp: asp[0] },
          { key: d.imgs[1], x: -(w1 / 2 + g / 2), y: 0.07, z: 0, h, ry: 0.2, asp: asp[1] }
        ]
      };
    }
    const f = LOOK[i].front, b = 1 - f;
    const sx = (k) => (k === 0 ? 1 : -1);
    const items = [];
    items[b] = { key: d.imgs[b], x: sx(b) * 0.22, y: 0.6, z: -0.95, h: 1.18, ry: -sx(b) * 0.08, asp: asp[b] };
    items[f] = { key: d.imgs[f], x: sx(f) * 0.2, y: 0.06, z: 0.42, h: 0.98, ry: -sx(f) * 0.1, asp: asp[f] };
    return { pitch: -0.02, items };
  }

  function camEye(yaw, pitch) {
    const t = CAM.target, d = CAM.dist;
    return [t[0] + d * Math.sin(yaw) * Math.cos(pitch), t[1] + d * Math.sin(pitch), t[2] + d * Math.cos(yaw) * Math.cos(pitch)];
  }

  function computeFit(i) {
    const rect = sceneRect(i);
    const arr = arrangement(i, rect);
    const P = M4.persp(CAM.fov, L.W / L.H, 0.1, 200);
    const V = M4.lookAt(camEye(0, arr.pitch), CAM.target, [0, 1, 0]);
    const VP = M4.mul(P, V);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const it of arr.items) {
      const w = it.h * it.asp;
      const m = M4.model(it.x, it.y, it.z, it.ry, 0, w, it.h);
      for (const [u, v] of [[-0.54, -0.03], [0.54, -0.03], [-0.54, 1.04], [0.54, 1.04]]) {
        const c = M4.xf(VP, M4.xf(m, [u, v, 0, 1]));
        const nx = c[0] / c[3], ny = c[1] / c[3];
        x0 = Math.min(x0, nx); x1 = Math.max(x1, nx); y0 = Math.min(y0, ny); y1 = Math.max(y1, ny);
      }
    }
    const rx0 = (rect.x / L.W) * 2 - 1, rx1 = ((rect.x + rect.w) / L.W) * 2 - 1;
    const ry1 = 1 - (rect.y / L.H) * 2, ry0 = 1 - ((rect.y + rect.h) / L.H) * 2;
    const s = Math.min((rx1 - rx0) / (x1 - x0), (ry1 - ry0) / (y1 - y0));
    const tx = (rx0 + rx1) / 2 - s * (x0 + x1) / 2;
    const ty = (ry0 + ry1) / 2 - s * (y0 + y1) / 2;
    return { v: [s, tx, ty, arr.pitch], arr };
  }

  // ---------------------------------------------------------------- GL setup
  const glOpts = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' };
  let gl = null, bgl = null;
  try {
    gl = fxCanvas.getContext('webgl2', glOpts) || fxCanvas.getContext('webgl', glOpts);
    bgl = bgCanvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }) ||
      bgCanvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false });
  } catch (e) { gl = null; }
  if (!gl || !bgl) { startFlatFallback(); return; }

  const hiF = (g) => { const f = g.getShaderPrecisionFormat(g.FRAGMENT_SHADER, g.HIGH_FLOAT); return f && f.precision > 0; };
  const PREC = (g) => (hiF(g) ? 'precision highp float;\n' : 'precision mediump float;\n');

  const NOISE = `
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1.0,0.0)), f.x), mix(h21(i+vec2(0.0,1.0)), h21(i+vec2(1.0,1.0)), f.x), f.y); }
float maskIn(vec2 uv){ return clamp(0.56*(1.0-uv.y) + 0.44*(0.62*vn(uv*5.0+3.7) + 0.38*vn(uv*14.0+1.3)), 0.0, 1.0); }
float maskOut(vec2 uv){ return clamp(0.56*(1.0-uv.x) + 0.44*(0.62*vn(uv*5.0+9.1) + 0.38*vn(uv*14.0+4.2)), 0.0, 1.0); }
`;

  function prog(g, vs, fs) {
    const sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) { throw new Error(g.getShaderInfoLog(s) + '\n' + src); } return s; };
    const p = g.createProgram();
    g.attachShader(p, sh(g.VERTEX_SHADER, vs)); g.attachShader(p, sh(g.FRAGMENT_SHADER, fs)); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    const u = {}, a = {};
    for (let i = 0, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i < n; i++) { const inf = g.getActiveUniform(p, i); u[inf.name.replace('[0]', '')] = g.getUniformLocation(p, inf.name); }
    for (let i = 0, n = g.getProgramParameter(p, g.ACTIVE_ATTRIBUTES); i < n; i++) { const inf = g.getActiveAttrib(p, i); a[inf.name] = g.getAttribLocation(p, inf.name); }
    return { p, u, a };
  }

  // ---------- background: sky + mirror lake (ray traced)
  const BG_VS = `attribute vec2 a_pos; uniform mat4 u_invVP; varying vec4 v_far;
void main(){ v_far = u_invVP * vec4(a_pos, 1.0, 1.0); gl_Position = vec4(a_pos, 0.0, 1.0); }`;
  const BG_FS = PREC(bgl) + NOISE + `
varying vec4 v_far;
uniform vec3 u_cam; uniform float u_time; uniform float u_pxr;
uniform vec3 u_top, u_hor, u_n1, u_n2, u_glow, u_moon; uniform float u_flash; uniform vec3 u_flashCol; uniform vec3 u_flashDir;
uniform sampler2D u_texA, u_texB, u_auxA, u_auxB; uniform float u_procA, u_procB, u_k, u_asp; uniform vec2 u_res, u_par;
uniform vec4 u_fxA, u_fxB, u_ppA, u_ppB, u_l1A, u_l1B, u_l2A, u_l2B; uniform vec3 u_edge;
float fbm(vec2 p){ float s = 0.0, a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 4; i++){ s += a*vn(p); p = m*p; a *= 0.5; } return s; }
vec3 sky(vec3 d, float starAmt){
  float el = d.y; float az = atan(d.x, -d.z);
  vec3 col = mix(u_hor, u_top, smoothstep(-0.03, 0.62, el));
  vec2 p = vec2(az*2.1, el*3.3);
  float t = u_time*0.018;
  vec2 q = vec2(fbm(p*0.9 + vec2(0.0, t)), fbm(p*0.9 + vec2(5.2, 1.3) - t));
  float n = fbm(p + 1.9*q + vec2(t*0.6, -t*0.25));
  float band = exp(-pow((el - 0.2 - 0.09*sin(az*1.4 + 0.6))*3.6, 2.0));
  float neb = pow(smoothstep(0.42, 1.0, n), 1.6);
  float dust = smoothstep(0.45, 0.85, fbm(p*2.3 + q*1.5 + 7.0));
  col *= 1.0 - 0.45*smoothstep(0.0, 0.5, el)*(1.0 - band);
  col += u_n1 * neb * (0.25 + 0.95*band) * (1.0 - 0.6*dust);
  col += u_n2 * pow(smoothstep(0.5, 1.05, n*q.y*1.6), 2.2) * (0.25 + 1.0*band) * (1.0 - 0.5*dust);
  col += vec3(0.9, 0.85, 1.0) * 0.05 * band * vn(p*18.0) * (1.0 - dust);
  // aurora curtain
  float cur = sin(az*5.0 + vn(vec2(az*3.0, u_time*0.05))*5.0);
  col += u_glow * 0.07 * smoothstep(0.2, 1.0, cur) * exp(-pow((el-0.32)*5.0, 2.0)) * (0.6+0.4*sin(u_time*0.3));
  float m = max(dot(d, u_moon), 0.0);
  col += u_glow * (pow(m, 14.0)*0.10 + pow(m, 120.0)*0.22 + pow(m, 2500.0)*0.5);
  float disc = smoothstep(0.99972, 0.99980, m);
  float craters = 0.86 + 0.14*vn(vec2(d.x, d.y)*700.0) - 0.06*vn(vec2(d.x, d.y)*260.0);
  col = mix(col, vec3(1.0, 0.97, 0.9)*craters*1.15, disc * step(0.5, starAmt));
  if (starAmt > 0.0){
    for (int i = 0; i < 2; i++){
      float sc = 60.0 + float(i)*85.0;
      vec2 sp = vec2(az, el)*sc; vec2 id = floor(sp); vec2 f = fract(sp);
      float h = h21(id + float(i)*19.7);
      if (h > 0.83){
        vec2 o = vec2(h21(id + 3.1), h21(id + 7.7))*0.7 + 0.15;
        float rpx = length(f - o) / sc * u_pxr;
        float tw = 0.55 + 0.45*sin(u_time*(0.8 + h*3.0) + h*91.0);
        float b = (h - 0.83)*5.9;
        float sz = 0.75 + b*b*1.6;
        vec3 sc3 = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.9, 0.75), h21(id+1.7));
        col += sc3 * smoothstep(sz, 0.0, rpx) * tw * (0.35 + b) * starAmt * smoothstep(0.0, 0.12, el) * (1.0 - disc);
      }
    }
  }
  return col;
}
float wave(vec2 p){ return vn(p*vec2(1.6, 4.2) + vec2(u_time*0.13, u_time*0.31)) + 0.55*vn(p*vec2(4.5, 10.0) - vec2(u_time*0.21, u_time*0.47)); }
vec3 lake(vec3 dir){
  vec3 col;
  if (dir.y > 0.0){
    col = sky(dir, 0.0);
  } else {
    float t = -u_cam.y / dir.y;
    vec3 hit = u_cam + dir*t;
    vec2 xz = hit.xz;
    float e = 0.04;
    float w0 = wave(xz);
    vec2 g = vec2(wave(xz + vec2(e, 0.0)) - w0, wave(xz + vec2(0.0, e)) - w0) / e;
    float amp = 0.05 / (1.0 + t*0.12);
    vec3 n = normalize(vec3(-g.x*amp, 1.0, -g.y*amp));
    vec3 r = reflect(dir, n); r.y = abs(r.y);
    float fres = 0.1 + 0.9*pow(1.0 - clamp(-dir.y, 0.0, 1.0), 5.0);
    vec3 refl = sky(r, 0.85);
    vec3 deep = u_top*0.45 + vec3(0.004, 0.006, 0.012);
    col = mix(deep, refl, clamp(fres*1.1, 0.0, 1.0));
    float pool = exp(-(xz.x*xz.x*0.7 + (xz.y + 0.2)*(xz.y + 0.2)*1.6));
    col += u_glow * pool * (0.07 + 0.03*sin(u_time*0.7));
    col = mix(col, u_hor*0.9, smoothstep(14.0, 60.0, t)*0.85);
  }
  return col;
}
// ---- living painted world
float caustic(vec2 p){
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 4; n++){
    float t = u_time*0.32*(1.0 - (3.5/float(n + 1)));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0/length(vec2(p.x/(sin(i.x + t)/inten), p.y/(cos(i.y + t)/inten)));
  }
  c /= 4.0; c = 1.17 - pow(c, 1.4); return pow(abs(c), 8.0);
}
// volumetric light scattering: march toward the light, gathering the bright parts of the painting
vec3 shafts(sampler2D tex, vec2 uv, vec4 L, float seed){
  if (L.z <= 0.0) return vec3(0.0);
  vec2 dl = uv - L.xy;
  // no per-pixel jitter here: it breaks the texture derivatives and the GPU then picks a tiny mip (blocky mosaic)
  vec2 st = dl * (0.9 / 18.0);
  vec2 p = uv;
  float w = 1.0; vec3 acc = vec3(0.0);
  for (int i = 0; i < 18; i++){
    p -= st;
    vec3 s = texture2D(tex, p, 3.5).rgb;
    float near = exp(-length(p - L.xy)*4.5);
    acc += s * smoothstep(0.6, 0.97, dot(s, vec3(0.299, 0.587, 0.114))) * near * w;
    w *= 0.93;
  }
  acc /= 18.0;
  float an = atan(dl.y, dl.x);
  float flick = 0.72 + 0.28*vn(vec2(an*8.0, u_time*0.18 + seed)) * (0.8 + 0.2*sin(u_time*0.9 + seed));
  float core = exp(-length(dl*vec2(u_asp < 1.0 ? 1.0 : 1.0, 1.0))*10.0);
  vec3 tint = mix(vec3(0.85, 0.92, 1.1), vec3(1.1, 0.92, 0.7), L.w);
  return (acc*3.6*flick + core*0.16*tint) * L.z * tint;
}
vec3 painted(sampler2D tex, sampler2D aux, vec2 su, vec4 fx, vec4 pp, vec4 l1, vec4 l2, float seed){
  vec2 s = u_asp < 1.0 ? vec2(u_asp, 1.0) : vec2(1.0, 1.0 / u_asp);
  float zoom = 1.15 + 0.02*sin(u_time*0.05 + seed);
  vec2 drift = vec2(sin(u_time*0.041 + seed), cos(u_time*0.033 + seed*1.7)) * 0.007;
  vec2 uv0 = 0.5 + (su - 0.5) * s / zoom + drift;
  float focus = pp.x;
  // depth-relief parallax: fixed-point iterations on a smoothed depth map
  vec2 uv = uv0;
  for (int i = 0; i < 4; i++){ float dd = texture2D(aux, uv, 1.5).r; uv = uv0 + u_par * (focus - dd); }
  vec4 ax = texture2D(aux, uv, 0.3);
  float d = ax.r;
  float wm = fx.y * ax.g;
  // water surface: animated ripple normal (+ rain rings)
  vec2 rn = vec2(0.0);
  if (fx.y > 0.0){
    vec2 wp = uv * vec2(1.0, 3.4);
    vec2 o1 = vec2(u_time*0.30, u_time*0.80), o2 = vec2(u_time*0.55, u_time*1.30);
    float e = 0.004;
    float w0 = vn(wp*26.0 + o1) + 0.5*vn(wp*58.0 - o2);
    float wx = vn((wp + vec2(e, 0.0))*26.0 + o1) + 0.5*vn((wp + vec2(e, 0.0))*58.0 - o2);
    float wy = vn((wp + vec2(0.0, e))*26.0 + o1) + 0.5*vn((wp + vec2(0.0, e))*58.0 - o2);
    rn = vec2(wx - w0, wy - w0) / e * 0.0008;
    if (fx.z > 0.0){
      vec2 g = uv * vec2(30.0, 75.0); vec2 id = floor(g); vec2 f = fract(g) - 0.5;
      float h = h21(id); float ph = fract(u_time*0.8 + h*7.0); float r = length(f);
      float ring = exp(-pow((r - ph*0.48)/0.06, 2.0)) * (1.0 - ph) * step(0.45, h);
      rn += f / (r + 1e-3) * ring * 0.006 * fx.z;
    }
  }
  vec2 suv = uv + rn * wm;
  // depth of field around the standees' plane
  float coc = smoothstep(0.1, 0.6, abs(d - focus));
  float bias = 0.25 + coc*2.0;
  float rad = 0.0007 + coc*0.0042;
  vec3 c = texture2D(tex, suv, bias).rgb * 0.28;
  for (int i = 0; i < 6; i++){ float a = float(i)*1.0472 + 0.5; c += texture2D(tex, suv + vec2(cos(a), sin(a))*rad, bias).rgb * 0.12; }
  // mirror reflection on water
  if (fx.y > 0.0){
    vec2 ruv = vec2(suv.x + rn.x*7.0, clamp(2.0*pp.y - suv.y + rn.y*16.0, 0.0, 1.0));
    vec3 rc = texture2D(tex, ruv, 1.4).rgb;
    c = mix(c, rc*0.9 + c*0.25, pp.z * wm);
    float rl = dot(rc, vec3(0.333));
    c += wm * vec3(1.0, 0.92, 0.75) * rl*rl*rl * 5.0 * pow(vn(vec2(suv.x*150.0, suv.y*460.0) + u_time*vec2(0.25, 1.2)), 6.0);
    if (fx.w > 0.0) c += vec3(0.55, 1.0, 0.95) * caustic(suv*vec2(9.0, 21.0) - 250.0) * 0.3 * wm * fx.w;
  }
  // twinkling stars in the far sky
  if (pp.w > 0.0){
    float sky = smoothstep(0.07, 0.0, d) * step(0.42, uv.y);
    vec2 sp = uv * 120.0; vec2 id = floor(sp); vec2 f = fract(sp) - 0.5; float h = h21(id + seed);
    float st = step(0.94, h) * smoothstep(0.2, 0.0, length(f)) * pow(0.5 + 0.5*sin(u_time*(0.8 + h*4.0) + h*50.0), 2.0);
    c += vec3(0.92, 0.95, 1.0) * st * sky * pp.w;
  }
  // relight: deepen the ambient, keep the lights, bloom them
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c *= 0.64 + 0.5*smoothstep(0.35, 0.95, l);
  vec3 b3 = texture2D(tex, suv, 3.0).rgb, b5 = texture2D(tex, suv, 5.5).rgb;
  c += max(b3 - 0.62, 0.0) * 0.8 + b5*b5*0.12;
  c += shafts(tex, uv, l1, seed) + shafts(tex, uv, l2, seed + 3.7);
  // drifting mist, thicker in the distance
  if (fx.x > 0.0){
    float m = fbm(uv*vec2(2.6, 6.5) + vec2(u_time*0.018, u_time*0.004));
    float m2 = fbm(uv*vec2(5.0, 11.0) - vec2(u_time*0.03, 0.0));
    float band = (1.0 - d*0.85) * smoothstep(0.0, 0.5, 1.0 - abs(uv.y - 0.44)*2.6);
    c += mix(u_glow, vec3(0.78, 0.84, 1.0), 0.45) * smoothstep(0.3, 0.9, m*0.7 + m2*0.4) * band * 0.24 * fx.x;
  }
  if (fx.z > 0.0){
    vec2 q = vec2(su.x*u_asp*70.0 + su.y*5.0, su.y*4.0 + u_time*3.6);
    float cl = floor(q.x), off = h21(vec2(cl, 3.0))*7.0;
    float y = fract(q.y + off);
    float on = step(0.72, h21(vec2(cl, floor(q.y + off))));
    float wdt = 1.0 - smoothstep(0.0, 0.16, abs(fract(q.x) - 0.5));
    c += vec3(0.75, 0.82, 0.95) * on * wdt * smoothstep(0.0, 0.6, y) * smoothstep(1.0, 0.75, y) * 0.09 * fx.z;
  }
  vec2 vd = (su - 0.5) * vec2(1.0, 1.1);
  c *= 1.0 - 0.6*smoothstep(0.3, 0.9, length(vd));
  // filmic shoulder: keep highlights glowing instead of clipping to flat white
  c = mix(c, 0.72 + 0.3*(1.0 - exp(-(c - 0.72)*3.3)), step(0.72, c));
  return c;
}
void main(){
  vec3 dir = normalize(v_far.xyz / v_far.w - u_cam);
  vec2 su = gl_FragCoord.xy / u_res;
  vec3 cb = u_procB > 0.5 ? lake(dir) : painted(u_texB, u_auxB, su, u_fxB, u_ppB, u_l1B, u_l2B, 2.3);
  vec3 col = cb;
  if (u_k < 0.999){
    vec3 ca = u_procA > 0.5 ? (u_procB > 0.5 ? cb : lake(dir)) : painted(u_texA, u_auxA, su, u_fxA, u_ppA, u_l1A, u_l2A, 5.1);
    float m = maskOut(su);
    float thr = mix(-0.14, 1.14, u_k);
    float bm = 1.0 - smoothstep(thr - 0.035, thr + 0.035, m);
    col = mix(ca, cb, bm);
    float same = u_procA * u_procB;
    col += u_edge * (exp(-pow((m - thr)/0.03, 2.0))*1.3 + exp(-pow((m - thr)/0.11, 2.0))*0.25) * (1.0 - same);
  }
  col += u_flashCol * u_flash * (0.25 + 0.75*pow(max(dot(dir, u_flashDir), 0.0), 6.0));
  col += (h21(gl_FragCoord.xy + fract(u_time*7.0)*100.0) - 0.5) / 160.0;
  gl_FragColor = vec4(col, 1.0);
}`;

  // ---------- standee (die-cut illustration) with dissolve + rim glow
  const ST_VS = `attribute vec2 a_pos; uniform mat4 u_vp, u_model; uniform float u_pad, u_reflect, u_amt; varying vec2 v_uv; varying float v_ra;
void main(){ vec2 uv = mix(vec2(-u_pad), vec2(1.0 + u_pad), a_pos);
  vec4 w = u_model * vec4(uv.x - 0.5, 1.0 - uv.y, 0.0, 1.0);
  if (u_reflect > 1.5){ float base = u_model[3].y; w.y = base - (w.y - base)*0.09 - 0.004; }
  else if (u_reflect > 0.5){ w.y = -w.y; }
  v_uv = uv; v_ra = u_amt; gl_Position = u_vp * w; }`;
  const ST_FS = PREC(gl) + NOISE + `
varying vec2 v_uv; varying float v_ra;
uniform sampler2D u_tex; uniform float u_t, u_mode, u_d0, u_spread, u_travel, u_time, u_reflect, u_glow, u_phase, u_asp;
uniform vec3 u_gold;
float A(vec2 uv){ vec2 b = step(vec2(0.0), uv) * step(uv, vec2(1.0)); return texture2D(u_tex, uv, 1.5).a * b.x * b.y; }
void main(){
  vec2 uv = v_uv;
  if (u_reflect > 0.5 && u_reflect < 1.5){ uv.x += sin(uv.y*58.0 - u_time*2.3)*0.0035 + sin(uv.y*21.0 + u_time*1.4)*0.0045; }
  vec2 b = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  vec4 c = texture2D(u_tex, uv) * b.x * b.y;
  vec2 cu = clamp(uv, 0.0, 1.0);
  float vis = 1.0, band = 0.0;
  if (u_mode > 0.5){
    float arr = u_d0 + maskIn(cu)*u_spread + u_travel;
    vis = smoothstep(arr - 0.05, arr + 0.18, u_t);
    band = exp(-pow((u_t - arr - 0.03)/0.1, 2.0));
  } else if (u_mode > -0.5){
    float rel = u_d0 + maskOut(cu)*u_spread;
    vis = 1.0 - smoothstep(rel - 0.05, rel + 0.03, u_t);
    band = exp(-pow((u_t - rel + 0.02)/0.06, 2.0));
  }
  float g = 0.0;
  vec2 r1 = vec2(0.016, 0.016*u_asp);
  for (int i = 0; i < 10; i++){ float a = float(i)*0.6283; vec2 o = vec2(cos(a), sin(a)); g += A(uv + o*r1) + 0.6*A(uv + o*r1*2.3); }
  g /= 16.0;
  float outer = g * (1.0 - c.a);
  float sw = fract(u_time*0.075 + u_phase);
  float sx = (uv.x*0.8 + (1.0 - uv.y)*0.45) - (sw*3.2 - 1.0);
  float sheen = exp(-sx*sx*90.0) * 0.20;
  vec3 col = c.rgb;
  col += c.a * vec3(1.0, 0.96, 0.86) * sheen;
  col += c.a * u_gold * band * 1.5;
  float ga = u_glow * (0.62 + 0.38*sin(u_time*1.2 + u_phase*6.28));
  vec4 o = vec4(col*vis, c.a*vis) + vec4(u_gold * outer * ga * max(vis, band), 0.0);
  if (u_reflect > 1.5){
    float sa = clamp(0.45*c.a + 0.9*g, 0.0, 1.0) * vis * pow(clamp(uv.y, 0.0, 1.0), 3.0) * 0.6;
    o = vec4(0.0, 0.0, 0.0, sa) * v_ra;
  } else if (u_reflect > 0.5){
    float f = pow(clamp(uv.y, 0.0, 1.0), 2.6) * 0.40; o *= f * v_ra; o.rgb *= vec3(0.72, 0.84, 1.0);
  }
  gl_FragColor = o;
}`;

  // ---------- stardust particles (one per sampled pixel)
  const PT_VS = NOISE + `
attribute vec2 a_uv; attribute vec3 a_col; attribute vec4 a_rnd;
uniform mat4 u_vp, u_model; uniform float u_t, u_mode, u_d0, u_spread, u_travel, u_time, u_ps, u_size, u_reflect, u_alpha, u_reflA;
uniform vec3 u_vortex, u_gold;
varying vec3 v_col; varying float v_a;
void main(){
  vec3 T = (u_model * vec4(a_uv.x - 0.5, 1.0 - a_uv.y, 0.0, 1.0)).xyz;
  float ang0 = a_rnd.x * 6.28318;
  float rad = 0.06 + pow(a_rnd.y, 1.35) * 1.45;
  float arm = floor(a_rnd.x * 3.0) * 2.0944 + (a_rnd.w - 0.5) * (0.35 + 0.9*a_rnd.z*a_rnd.z);
  float halo = step(0.82, a_rnd.z);
  float ang = mix(arm + rad*2.6, ang0, halo) + u_time * (0.42 / (0.3 + rad));
  vec3 G = u_vortex + vec3(cos(ang)*rad*1.15, sin(ang)*rad*0.42 + (a_rnd.z - 0.5)*0.1*rad, sin(ang)*rad*0.35 + (a_rnd.y - 0.5)*0.06);
  float tw = 0.6 + 0.4*sin(u_time*(2.5 + a_rnd.w*5.0) + a_rnd.x*40.0);
  vec3 pos; float a; vec3 col; float sz;
  if (u_mode > 0.5){
    float launch = u_d0 + maskIn(a_uv)*u_spread;
    float p = clamp((u_t - launch)/u_travel, 0.0, 1.0);
    float e = p < 0.5 ? 4.0*p*p*p : 1.0 - pow(-2.0*p + 2.0, 3.0)*0.5;
    vec3 side = vec3(cos(ang0*2.0), 0.7*sin(ang0*3.0), sin(ang0*2.0));
    pos = mix(G, T, e) + side * sin(p*3.14159) * (0.22 + 0.3*a_rnd.z);
    float gin = smoothstep(0.0, 0.7, u_t);
    float post = clamp((u_t - launch - u_travel)/0.32, 0.0, 1.0);
    float core = exp(-rad*2.2);
    a = mix((0.06 + 0.18*core)*gin*tw, 0.85, smoothstep(0.0, 0.2, p)) * (1.0 - post);
    col = mix(mix(u_gold, a_col, 0.4)*1.5, a_col*1.1, smoothstep(0.5, 1.0, p));
    sz = u_size * mix(0.5*tw, 1.0, smoothstep(0.55, 1.0, p));
  } else {
    float rel = u_d0 + maskOut(a_uv)*u_spread;
    float p = clamp((u_t - rel)/u_travel, 0.0, 1.0);
    float e = p*p*(3.0 - 2.0*p);
    vec3 dest = G + vec3(0.0, 0.35 + a_rnd.z*0.7, 0.0);
    vec3 side = vec3(cos(ang0*2.0 + 1.0), 0.8*sin(ang0*3.0), sin(ang0*2.0));
    pos = mix(T, dest, e) + side * sin(p*3.14159) * (0.3 + 0.35*a_rnd.w);
    a = step(0.0001, u_t - rel) * (1.0 - smoothstep(0.5, 1.0, p)) * 0.85;
    col = mix(a_col*1.15, mix(u_gold, a_col, 0.3)*1.6, smoothstep(0.0, 0.35, p));
    sz = u_size * mix(1.0, 0.5*tw, smoothstep(0.0, 0.45, p));
  }
  if (u_reflect > 0.5){ pos.y = -pos.y; a *= 0.22 * u_reflA; }
  vec4 cp = u_vp * vec4(pos, 1.0);
  gl_Position = cp;
  gl_PointSize = clamp(sz * u_ps / cp.w, 1.0, 40.0);
  v_col = col; v_a = a * u_alpha;
}`;
  const PT_FS = 'precision mediump float;\nvarying vec3 v_col; varying float v_a;\nvoid main(){ vec2 d = gl_PointCoord - 0.5; float r2 = dot(d, d)*4.0; if (r2 > 1.0) discard; float f = exp(-r2*3.2); gl_FragColor = vec4(v_col * v_a * f, 0.0); }';

  // ---------- generic sparks (fireworks, touch magic) + ambient motes
  const SP_VS = `attribute vec3 a_pos; attribute vec4 a_col; attribute float a_size; uniform mat4 u_vp; uniform float u_ps, u_reflect, u_reflA; uniform vec2 u_zr;
varying vec4 v_col;
void main(){ vec3 p = a_pos; float k = 1.0; if (u_reflect > 0.5){ p.y = -p.y; k = 0.25 * u_reflA; }
  vec4 cp = u_vp * vec4(p, 1.0); gl_Position = cp;
  if (a_pos.z < u_zr.x || a_pos.z >= u_zr.y) gl_Position = vec4(3.0, 3.0, 3.0, 1.0); gl_PointSize = clamp(a_size * u_ps / cp.w, 1.0, 64.0); v_col = a_col * k; }`;
  const SP_FS = 'precision mediump float;\nvarying vec4 v_col;\nvoid main(){ vec2 d = gl_PointCoord - 0.5; float r2 = dot(d, d)*4.0; if (r2 > 1.0) discard; float f = exp(-r2*4.0) + 0.5*exp(-r2*40.0); gl_FragColor = vec4(v_col.rgb * v_col.a * f, 0.0); }';
  const MO_VS = `attribute vec4 a_rnd; uniform mat4 u_vp; uniform float u_ps, u_time, u_style, u_amt; uniform vec2 u_zr; uniform vec3 u_gold; varying vec4 v_col; varying float v_rain;
void main(){
  float x, y, z, a = 1.0; vec3 col = mix(u_gold, vec3(1.0, 0.95, 0.85), a_rnd.z*0.5);
  v_rain = 0.0;
  if (u_style < 0.5){
    y = mod(a_rnd.y*3.4 + u_time*0.035*(0.4 + a_rnd.z), 3.4) - 0.25;
    x = (a_rnd.x - 0.5)*7.0 + sin(u_time*0.2 + a_rnd.w*20.0)*0.25;
    z = -5.5 + a_rnd.w*8.0 + cos(u_time*0.17 + a_rnd.x*20.0)*0.2;
  } else if (u_style < 1.5){
    float t = u_time*0.05;
    x = (a_rnd.x - 0.5)*6.0 + sin(t*1.3 + a_rnd.w*30.0)*0.35 + sin(t*3.1 + a_rnd.y*11.0)*0.12;
    y = a_rnd.y*3.0 - 0.1 + sin(t*1.1 + a_rnd.x*25.0)*0.3 + sin(t*2.7 + a_rnd.z*9.0)*0.1;
    z = -4.5 + a_rnd.w*6.5;
    a = 0.85;
  } else if (u_style < 2.5){
    float t = u_time*0.22;
    x = (a_rnd.x - 0.5)*6.0 + sin(t*1.7 + a_rnd.w*30.0)*0.5 + sin(t*0.6 + a_rnd.y*7.0)*0.4;
    y = 0.05 + a_rnd.y*a_rnd.y*1.9 + sin(t*1.3 + a_rnd.x*25.0)*0.25;
    z = -4.5 + a_rnd.w*6.0 + cos(t*0.9 + a_rnd.z*13.0)*0.4;
    a = pow(0.5 + 0.5*sin(u_time*(0.8 + a_rnd.z*1.5) + a_rnd.x*60.0), 3.0) * 1.7 * step(0.35, a_rnd.z);
    col = mix(vec3(1.0, 0.85, 0.35), vec3(0.75, 1.0, 0.45), a_rnd.w);
  } else {
    float sp = 2.6 + a_rnd.z*1.2;
    y = 3.2 - mod(a_rnd.y*3.6 + u_time*sp, 3.6);
    x = (a_rnd.x - 0.5)*6.0 + y*0.12;
    z = -3.5 + a_rnd.w*5.5;
    a = 0.6; col = vec3(0.8, 0.87, 1.0); v_rain = 1.0;
  }
  vec4 cp = u_vp * vec4(x, y, z, 1.0); gl_Position = cp;
  if (z < u_zr.x || z >= u_zr.y) gl_Position = vec4(3.0, 3.0, 3.0, 1.0);
  float near = smoothstep(4.0, 1.0, cp.w);
  float s = mix(0.018, 0.09, near) * (0.6 + a_rnd.z);
  if (u_style > 1.5 && u_style < 2.5) s *= 1.7;
  if (u_style > 2.5) s = mix(0.06, 0.18, near);
  gl_PointSize = clamp(s * u_ps / cp.w, 1.0, 70.0);
  float tw = 0.5 + 0.5*sin(u_time*(1.0 + a_rnd.z*2.5) + a_rnd.x*50.0);
  float edge = smoothstep(-0.25, 0.1, y) * smoothstep(3.15, 2.6, y);
  v_col = vec4(col, (u_style > 1.5 ? a : (0.25 + 0.55*tw) * a) * edge * mix(1.0, 0.22, near) * u_amt);
}`;
  const MO_FS = 'precision mediump float;\nvarying vec4 v_col; varying float v_rain;\nvoid main(){ vec2 d = gl_PointCoord - 0.5; float f; if (v_rain > 0.5){ f = exp(-abs(d.x + d.y*0.12)*38.0) * smoothstep(0.5, 0.05, abs(d.y)); } else { float r2 = dot(d, d)*4.0; if (r2 > 1.0) discard; f = exp(-r2*4.0) + 0.5*exp(-r2*40.0); } gl_FragColor = vec4(v_col.rgb * v_col.a * f, 0.0); }';

  const STAR_VS = `attribute vec4 a_s; uniform mat4 u_vp; uniform vec3 u_eye; uniform float u_time, u_dpr, u_night; varying vec4 v_col; varying float v_flare;
void main(){
  vec3 d = normalize(a_s.xyz);
  vec4 cp = u_vp * vec4(u_eye + d*90.0, 1.0); gl_Position = cp;
  float m = a_s.w;
  float big = step(0.965, m);
  float tw = 0.55 + 0.45*sin(u_time*(0.7 + fract(m*91.0)*2.6) + m*400.0);
  gl_PointSize = (1.1 + m*m*1.9 + big*9.0) * u_dpr;
  float hz = smoothstep(0.0, 0.1, d.y);
  vec3 c = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.88, 0.72), fract(m*37.0));
  v_col = vec4(c, (0.28 + 0.72*m) * tw * hz * u_night);
  v_flare = big;
}`;
  const STAR_FS = 'precision mediump float;\nvarying vec4 v_col; varying float v_flare;\nvoid main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d)*2.0; float f; if (v_flare > 0.5){ f = exp(-r*r*40.0)*1.6 + 0.12*exp(-r*r*5.0) + 0.55*(exp(-abs(d.x)*60.0)*exp(-abs(d.y)*5.5) + exp(-abs(d.y)*60.0)*exp(-abs(d.x)*5.5)); } else { f = smoothstep(1.0, 0.15, r); } gl_FragColor = vec4(v_col.rgb * v_col.a * f, 0.0); }';
  const MOON_VS = `attribute float a_i; uniform mat4 u_vp; uniform vec3 u_eye, u_dir; uniform float u_size, u_night; varying float v_n; void main(){ v_n = u_night; vec4 cp = u_vp * vec4(u_eye + u_dir*90.0, 1.0); gl_Position = cp; gl_PointSize = u_size; }`;
  const MOON_FS = PREC(gl) + NOISE + `uniform vec3 u_glow; uniform float u_time; varying float v_n;
void main(){ vec2 d = (gl_PointCoord - 0.5)*2.0; float r = length(d);
  float disc = smoothstep(0.62, 0.58, r);
  vec2 q = d / 0.6;
  float z = sqrt(max(0.0, 1.0 - dot(q, q)));
  float lim = 0.55 + 0.45*z;
  float mare = 0.9 + 0.1*smoothstep(0.35, 0.75, vn(q*2.6 + 4.0)) - 0.09*smoothstep(0.5, 0.8, vn(q*4.5 + 1.0)) - 0.04*vn(q*13.0);
  vec3 c = vec3(1.0, 0.975, 0.92) * lim * mare * 1.25;
  float halo = exp(-max(r - 0.6, 0.0)*7.0) * (1.0 - disc) * 0.35;
  vec3 col = c*disc + u_glow*halo;
  gl_FragColor = vec4(col, disc) * v_n; }`;
  let PB, PS, PP, PK, PM, PSTAR, PMOON;
  try {
    PB = prog(bgl, BG_VS, BG_FS);
    PS = prog(gl, ST_VS, ST_FS);
    PP = prog(gl, PT_VS, PT_FS);
    PK = prog(gl, SP_VS, SP_FS);
    PM = prog(gl, MO_VS, MO_FS);
    PSTAR = prog(gl, STAR_VS, STAR_FS);
    PMOON = prog(gl, MOON_VS, MOON_FS);
  } catch (e) { console.error(e); startFlatFallback(); return; }

  const quadBuf = (g, data) => { const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array(data), g.STATIC_DRAW); return b; };
  const bgQuad = quadBuf(bgl, [-1, -1, 1, -1, -1, 1, 1, 1]);
  const stQuad = quadBuf(gl, [0, 1, 1, 1, 0, 0, 1, 0]);
  const oneBuf = quadBuf(gl, [0]);
  const maxPt = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1] || 64;
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');

  // quality
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory && navigator.deviceMemory <= 3);
  const Q = { fx: DPR, bg: Math.min(DPR, 2) * (lowEnd ? 0.42 : 0.55), grid: lowEnd ? 120 : 160, tex: 1024 };

  const BGT = {};
  const dummyTex = (() => {
    const t = bgl.createTexture(); bgl.bindTexture(bgl.TEXTURE_2D, t);
    bgl.texImage2D(bgl.TEXTURE_2D, 0, bgl.RGBA, 1, 1, 0, bgl.RGBA, bgl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    return t;
  })();
  function bgTex(im) {
    const t = bgl.createTexture(); bgl.bindTexture(bgl.TEXTURE_2D, t);
    bgl.pixelStorei(bgl.UNPACK_FLIP_Y_WEBGL, true);
    bgl.texImage2D(bgl.TEXTURE_2D, 0, bgl.RGBA, bgl.RGBA, bgl.UNSIGNED_BYTE, im);
    bgl.pixelStorei(bgl.UNPACK_FLIP_Y_WEBGL, false);
    bgl.generateMipmap(bgl.TEXTURE_2D);
    bgl.texParameteri(bgl.TEXTURE_2D, bgl.TEXTURE_MIN_FILTER, bgl.LINEAR_MIPMAP_LINEAR);
    bgl.texParameteri(bgl.TEXTURE_2D, bgl.TEXTURE_MAG_FILTER, bgl.LINEAR);
    bgl.texParameteri(bgl.TEXTURE_2D, bgl.TEXTURE_WRAP_S, bgl.CLAMP_TO_EDGE);
    bgl.texParameteri(bgl.TEXTURE_2D, bgl.TEXTURE_WRAP_T, bgl.CLAMP_TO_EDGE);
    return t;
  }
  const loadPic = (src) => new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  function loadBg(i) {
    const key = LOOK[i].bg;
    if (!key) return Promise.resolve(null);
    if (BGT[key]) return BGT[key].p;
    const rec = { tex: null, aux: null };
    rec.p = Promise.all([loadPic('bg/' + key + '.webp'), loadPic('bg/' + key + '_d.webp')]).then(([a, b]) => {
      try { if (a && b) { rec.tex = bgTex(a); rec.aux = bgTex(b); } } catch (e) { rec.tex = rec.aux = null; }
      return rec;
    });
    BGT[key] = rec;
    return rec.p;
  }
  const Z4 = [0, 0, 0, 0];
  function layerFor(i) {
    const l = LOOK[i], r = l.bg && BGT[l.bg], w = l.w;
    if (r && r.tex && r.aux) return { proc: 0, tex: r.tex, aux: r.aux, fx: w.fx, pp: w.pp, l1: w.l1, l2: w.l2, refl: w.refl, night: 0, shadow: w.shadow, mote: w.mote };
    return { proc: 1, tex: null, aux: null, fx: Z4, pp: Z4, l1: Z4, l2: Z4, refl: 1, night: 1, shadow: 0, mote: 0 };
  }

  function texFor(rec) {
    const c = document.createElement('canvas'); c.width = c.height = Q.tex;
    const g2 = c.getContext('2d'); g2.imageSmoothingEnabled = true; g2.imageSmoothingQuality = 'high';
    g2.drawImage(rec.im, 0, 0, Q.tex, Q.tex);
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  }

  function particlesFor(rec) {
    const asp = rec.im.naturalWidth / rec.im.naturalHeight;
    const gw = Q.grid, gh = Math.max(8, Math.round(Q.grid / asp));
    const c = document.createElement('canvas'); c.width = gw; c.height = gh;
    const g2 = c.getContext('2d', { willReadFrequently: true });
    g2.drawImage(rec.im, 0, 0, gw, gh);
    const px = g2.getImageData(0, 0, gw, gh).data;
    const out = [], edge = [];
    const alpha = new Uint8Array(gw * gh);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const i = (y * gw + x) * 4; alpha[y * gw + x] = px[i + 3];
      if (px[i + 3] < 150) continue;
      const a = px[i + 3] / 255;
      out.push((x + 0.5) / gw, (y + 0.5) / gh, px[i] / 255 / a, px[i + 1] / 255 / a, px[i + 2] / 255 / a, Math.random(), Math.random(), Math.random(), Math.random());
    }
    for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) {
      const k = y * gw + x;
      if (alpha[k] > 160 && (alpha[k - 1] < 60 || alpha[k + 1] < 60 || alpha[k - gw] < 60 || alpha[k + gw] < 60)) edge.push((x + 0.5) / gw, (y + 0.5) / gh);
    }
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    return { buf, count: out.length / 9, gw, gh, alpha, edge };
  }

  // ---------------------------------------------------------------- groups
  const TIM = { inD0: 0.55, introD0: 1.5, inSpread: 0.95, inTravel: 1.15, outSpread: 0.85, outTravel: 1.5 };
  function makeGroup(i, arr) {
    const items = arr.items.map((it, k) => {
      const rec = IMG[it.key];
      const p = particlesFor(rec);
      return Object.assign({}, it, { tex: texFor(rec), p, phase: (i * 0.37 + k * 0.5) % 1, wobT: -10 });
    });
    return { idx: i, items, mode: 'in', t0: 0, d0: TIM.inD0 };
  }
  function disposeGroup(g) { if (!g) return; for (const it of g.items) { gl.deleteTexture(it.tex); gl.deleteBuffer(it.p.buf); } }
  function inDone(g) { return g.d0 + TIM.inSpread + TIM.inTravel + 0.4; }
  const OUT_DONE = TIM.outSpread + TIM.outTravel + 0.1;

  // ---------------------------------------------------------------- sparks (CPU pool)
  const SPMAX = 3200;
  const sp = { n: 0, pos: new Float32Array(SPMAX * 3), vel: new Float32Array(SPMAX * 3), col: new Float32Array(SPMAX * 3), life: new Float32Array(SPMAX), max: new Float32Array(SPMAX), size: new Float32Array(SPMAX), g: new Float32Array(SPMAX), drag: new Float32Array(SPMAX), tw: new Float32Array(SPMAX) };
  const spData = new Float32Array(SPMAX * 8);
  const spBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, spBuf); gl.bufferData(gl.ARRAY_BUFFER, spData.byteLength, gl.DYNAMIC_DRAW);
  function emit(x, y, z, vx, vy, vz, col, life, size, grav, drag, tw) {
    if (sp.n >= SPMAX) return;
    const i = sp.n++;
    sp.pos[i * 3] = x; sp.pos[i * 3 + 1] = y; sp.pos[i * 3 + 2] = z;
    sp.vel[i * 3] = vx; sp.vel[i * 3 + 1] = vy; sp.vel[i * 3 + 2] = vz;
    sp.col[i * 3] = col[0]; sp.col[i * 3 + 1] = col[1]; sp.col[i * 3 + 2] = col[2];
    sp.life[i] = sp.max[i] = life; sp.size[i] = size; sp.g[i] = grav; sp.drag[i] = drag; sp.tw[i] = tw || 0;
  }
  function stepSparks(dt, T) {
    let w = 0;
    for (let i = 0; i < sp.n; i++) {
      sp.life[i] -= dt;
      if (sp.life[i] <= 0) continue;
      if (w !== i) {
        for (let k = 0; k < 3; k++) { sp.pos[w * 3 + k] = sp.pos[i * 3 + k]; sp.vel[w * 3 + k] = sp.vel[i * 3 + k]; sp.col[w * 3 + k] = sp.col[i * 3 + k]; }
        sp.life[w] = sp.life[i]; sp.max[w] = sp.max[i]; sp.size[w] = sp.size[i]; sp.g[w] = sp.g[i]; sp.drag[w] = sp.drag[i]; sp.tw[w] = sp.tw[i];
      }
      const dk = Math.pow(sp.drag[w], dt);
      sp.vel[w * 3] *= dk; sp.vel[w * 3 + 1] = sp.vel[w * 3 + 1] * dk + sp.g[w] * dt; sp.vel[w * 3 + 2] *= dk;
      sp.pos[w * 3] += sp.vel[w * 3] * dt; sp.pos[w * 3 + 1] += sp.vel[w * 3 + 1] * dt; sp.pos[w * 3 + 2] += sp.vel[w * 3 + 2] * dt;
      const lf = sp.life[w] / sp.max[w];
      let a = Math.pow(lf, 1.3);
      if (sp.tw[w] > 0 && lf < 0.45) a *= 0.35 + 0.65 * (Math.sin(T * 40 + w * 1.7) > 0 ? 1 : 0.15);
      const o = w * 8;
      spData[o] = sp.pos[w * 3]; spData[o + 1] = sp.pos[w * 3 + 1]; spData[o + 2] = sp.pos[w * 3 + 2];
      spData[o + 3] = sp.col[w * 3]; spData[o + 4] = sp.col[w * 3 + 1]; spData[o + 5] = sp.col[w * 3 + 2]; spData[o + 6] = a;
      spData[o + 7] = sp.size[w] * (0.6 + 0.4 * lf);
      w++;
    }
    sp.n = w;
  }

  // sky stars (crisp, full-res points; the low-res bg pass only paints their reflections)
  const STARS = lowEnd ? 1400 : 2400;
  const starBuf = (() => {
    const a = new Float32Array(STARS * 4);
    for (let i = 0; i < STARS; i++) {
      const y = 0.004 + Math.pow(Math.random(), 1.5) * 0.62, az = (Math.random() - 0.5) * 1.7, r = Math.sqrt(1 - y * y);
      a[i * 4] = Math.sin(az) * r; a[i * 4 + 1] = y; a[i * 4 + 2] = -Math.cos(az) * r;
      a[i * 4 + 3] = Math.pow(Math.random(), 3.2);
    }
    return quadBuf(gl, a);
  })();

  // ambient motes
  const MOTES = lowEnd ? 260 : 420;
  const moBuf = (() => { const a = new Float32Array(MOTES * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return quadBuf(gl, a); })();

  // ---------------------------------------------------------------- state
  let active = null, leaving = null, pending = null, busy = true, loading = false, speed = 1;
  let tc = 0, T = 0, last = 0;
  let fitFrom = null, fitTo = null, fitT0 = 0, fitNow = [1, 0, 0, 0.12];
  let palFrom = LOOK[0].pal, palTo = LOOK[0].pal, palT0 = 0, palNow = LOOK[0].pal;
  let bgA = layerFor(0), bgB = bgA, envFrom = [1, 1, 0], envTo = [1, 1, 0], envNow = [1, 1, 0];
  let textAt = -1, textIdx = -1;
  let scrimFrom = 0, scrimTo = 0;
  let introT0 = 0;
  const cam = { yaw: 0, pitch: 0, tyaw: 0, tpitch: 0, dragYaw: 0, gyroYaw: 0, gyroPitch: 0 };
  let moonDir = [0, 0.3, -0.95];
  let VP = null, invVP = null, eye = [0, 0, 0], Pfit = null;
  let glintAcc = 0;
  let fireworksOn = false, nextBurst = 0, flash = 0, flashCol = [1, 0.8, 0.5], flashDir = [0, 0.5, -1];

  function resize() {
    chooseLayout();
    const W = L.W, H = L.H;
    fxCanvas.width = Math.round(W * Q.fx); fxCanvas.height = Math.round(H * Q.fx);
    bgCanvas.width = Math.round(W * Q.bg); bgCanvas.height = Math.round(H * Q.bg);
    if (active) {
      const f = computeFit(active.idx);
      applyArrangement(active, f.arr);
      fitTo = f.v; fitNow = f.v.slice(); fitFrom = f.v.slice();
    }
    const h = scrimHeight(cur); scrimEl.style.height = h + 'px'; scrimFrom = scrimTo = h;
  }
  function applyArrangement(g, arr) {
    arr.items.forEach((it, k) => { if (g.items[k]) Object.assign(g.items[k], { x: it.x, y: it.y, z: it.z, h: it.h, ry: it.ry, asp: it.asp }); });
  }

  // ---------------------------------------------------------------- text
  function showText(i) {
    textIdx = i;
    const d = DATA[i];
    linesEl.classList.remove('reveal');
    linesEl.style.setProperty('--fs', L.fs[i] + 'px');
    linesEl.innerHTML = textHTML(d);
    void linesEl.offsetWidth;
    linesEl.classList.add('reveal');
    linesEl.classList.remove('out');
  }

  // ---------------------------------------------------------------- navigation
  function updateNavUI() {
    document.body.classList.toggle('cover', cur === 0);
    document.body.classList.toggle('last', cur === N - 1);
    [...dotsEl.children].forEach((d, k) => d.classList.toggle('on', k === cur - 1));
    prevBtn.style.visibility = cur <= 0 ? 'hidden' : 'visible';
  }

  async function go(to) {
    if (to < 0 || to >= N) return;
    if (busy || loading) { pending = to; if (busy) speed = 3.2; return; }
    loading = true;
    await Promise.all([loadSpread(to), loadBg(to)]);
    loading = false;
    busy = true;
    startTransition(to);
  }

  function startTransition(to) {
    const f = computeFit(to);
    if (active) { leaving && disposeGroup(leaving); leaving = active; leaving.mode = 'out'; leaving.t0 = tc; }
    const g = makeGroup(to, f.arr);
    g.t0 = tc; g.d0 = leaving ? TIM.inD0 : TIM.introD0;
    active = g;
    fitFrom = leaving ? fitNow.slice() : f.v.slice(); fitTo = f.v; fitT0 = tc;
    if (smooth((tc - palT0) / 1.9) > 0.5) bgA = bgB;
    bgB = layerFor(to);
    envFrom = envNow.slice(); envTo = [bgB.refl, bgB.night, bgB.shadow];
    palFrom = palNow; palTo = LOOK[to].pal; palT0 = tc;
    scrimFrom = scrimTo; scrimTo = scrimHeight(to);
    linesEl.classList.add('out');
    textAt = DATA[to].cover ? -1 : tc + (leaving ? 1.0 : 1.6);
    cur = to;
    fireworksOn = false;
    if (to === N - 1) setTimeout(() => { if (cur === N - 1) { fireworksOn = true; nextBurst = T; } }, FIXED ? 0 : 1600);
    updateNavUI();
    if (leaving) Sound.whoosh();
    if (navigator.vibrate && leaving) { try { navigator.vibrate(8); } catch (e) { /* noop */ } }
  }

  nextBtn.addEventListener('click', (e) => { e.stopPropagation(); Sound.start(); go(cur === N - 1 ? 0 : cur + 1); });
  prevBtn.addEventListener('click', (e) => { e.stopPropagation(); Sound.start(); go(cur - 1); });
  soundBtn.addEventListener('click', (e) => { e.stopPropagation(); Sound.toggle(); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === ' ' || e.key === 'Enter') { Sound.start(); go(cur === N - 1 ? 0 : cur + 1); }
    if (e.key === 'ArrowRight') go(cur - 1);
  });

  // ---------------------------------------------------------------- touch magic
  function screenRay(x, y) {
    const nx = (x / L.W) * 2 - 1, ny = 1 - (y / L.H) * 2;
    const a = M4.xf(invVP, [nx, ny, -1, 1]), b = M4.xf(invVP, [nx, ny, 1, 1]);
    const p0 = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], p1 = [b[0] / b[3], b[1] / b[3], b[2] / b[3]];
    const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]; const l = Math.hypot(...d);
    return { o: p0, d: d.map((v) => v / l) };
  }
  function standeeModel(it, t) {
    const bob = Math.sin(T * 0.9 + it.phase * 6.28) * 0.018;
    const wt = t - it.wobT;
    const wob = wt < 3 ? Math.sin(wt * 13) * Math.exp(-wt * 3.2) * 0.09 : 0;
    return M4.model(it.x, it.y + bob, it.z, it.ry + wob * 0.6, wob * 0.5, it.h * it.asp, it.h);
  }
  function hitTest(x, y) {
    if (!active || !invVP) return null;
    const r = screenRay(x, y);
    const order = active.items.slice().sort((a, b) => b.z - a.z);
    for (const it of order) {
      const mi = M4.inv(standeeModel(it, T));
      const o = M4.xf(mi, [...r.o, 1]), d = M4.xf(mi, [...r.d, 0]);
      if (Math.abs(d[2]) < 1e-6) continue;
      const t = -o[2] / d[2]; if (t < 0) continue;
      const lx = o[0] + d[0] * t, ly = o[1] + d[1] * t;
      const u = lx + 0.5, v = 1 - ly;
      if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      const p = it.p; const a = p.alpha[Math.min(p.gh - 1, Math.floor(v * p.gh)) * p.gw + Math.min(p.gw - 1, Math.floor(u * p.gw))];
      if (a > 100) return { it, pt: [r.o[0] + r.d[0] * t, r.o[1] + r.d[1] * t, r.o[2] + r.d[2] * t] };
    }
    return null;
  }
  function pointOnPlane(x, y, z) {
    const r = screenRay(x, y); const t = (z - r.o[2]) / r.d[2];
    return [r.o[0] + r.d[0] * t, r.o[1] + r.d[1] * t, z];
  }
  function magicBurst(p, n, strong) {
    const pal = palNow;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), s = (strong ? 0.5 : 0.25) + Math.random() * (strong ? 0.9 : 0.4);
      const c = Math.random() < 0.6 ? [1, 0.86, 0.52] : (Math.random() < 0.5 ? pal[4] : [1, 1, 1]);
      emit(p[0], p[1], p[2], Math.sin(b) * Math.cos(a) * s, Math.cos(b) * s * 0.8 + 0.15, Math.sin(b) * Math.sin(a) * s, c, 0.7 + Math.random() * 0.9, 0.022 + Math.random() * 0.03, 0.12, 0.25, 1);
    }
  }
  let ptr = null;
  fxCanvas.addEventListener('pointerdown', (e) => {
    ptr = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), moved: 0 };
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && !ptr) { cam.tyaw = ((e.clientX / L.W) - 0.5) * -0.09; cam.tpitch = ((e.clientY / L.H) - 0.5) * 0.04; }
    if (!ptr || !invVP) return;
    const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
    ptr.moved += Math.hypot(dx, dy); ptr.x = e.clientX; ptr.y = e.clientY;
    cam.dragYaw = clamp((e.clientX - ptr.x0) / L.W * -0.12, -0.08, 0.08);
    const p = pointOnPlane(e.clientX, e.clientY, 0.7);
    const n = Math.min(6, 1 + Math.floor(Math.hypot(dx, dy) / 6));
    for (let i = 0; i < n; i++) emit(p[0] + (Math.random() - 0.5) * 0.03, p[1] + (Math.random() - 0.5) * 0.03, p[2], (Math.random() - 0.5) * 0.12, Math.random() * 0.1, (Math.random() - 0.5) * 0.12, Math.random() < 0.7 ? [1, 0.85, 0.5] : palNow[4], 0.6 + Math.random() * 0.7, 0.02 + Math.random() * 0.025, 0.05, 0.3, 1);
  });
  const endPtr = (e) => {
    if (!ptr) return;
    const dx = e.clientX - ptr.x0, dy = e.clientY - ptr.y0, dt = performance.now() - ptr.t;
    cam.dragYaw = 0;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3 && dt < 900) {
      Sound.start();
      if (dx > 0) go(cur === N - 1 ? 0 : cur + 1); else go(cur - 1);
    } else if (ptr.moved < 14 && invVP) {
      Sound.start();
      const h = hitTest(e.clientX, e.clientY);
      if (h) { h.it.wobT = T; magicBurst(h.pt, 70, true); Sound.sparkle(); }
      else { magicBurst(pointOnPlane(e.clientX, e.clientY, 0.7), 36, false); Sound.sparkle(0.5); }
    }
    ptr = null;
  };
  window.addEventListener('pointerup', endPtr);
  window.addEventListener('pointercancel', () => { ptr = null; cam.dragYaw = 0; });
  document.addEventListener('touchmove', (e) => { e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  let gyro0 = null;
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma == null || e.beta == null) return;
    if (!gyro0) gyro0 = { b: e.beta, g: e.gamma };
    gyro0.b += (e.beta - gyro0.b) * 0.01; gyro0.g += (e.gamma - gyro0.g) * 0.01;
    cam.gyroYaw = clamp((e.gamma - gyro0.g) / 30, -1, 1) * -0.07;
    cam.gyroPitch = clamp((e.beta - gyro0.b) / 30, -1, 1) * 0.035;
  });

  // ---------------------------------------------------------------- fireworks
  const rockets = [];
  const FW_COLS = [[1, 0.82, 0.4], [1, 0.42, 0.5], [0.55, 0.82, 1], [1, 0.96, 0.86], [0.85, 0.55, 1], [1, 0.6, 0.25], [0.5, 1, 0.7]];
  function fireworkBurst() {
    if (!invVP) return;
    const rect = sceneRect(cur);
    const sx = L.W * (0.1 + Math.random() * 0.8);
    const sy = L.safeT + 30 + Math.random() * Math.max(60, rect.y + rect.h * 0.5 - L.safeT - 30);
    const z = -1.6 - Math.random() * 1.6;
    const c = pointOnPlane(sx, sy, z);
    rockets.push({ x: c[0] + (Math.random() - 0.5) * 0.4, y: 0, z, tx: c[0], ty: Math.max(0.6, c[1]), t: 0, dur: 0.8 + Math.random() * 0.4 });
    Sound.launch();
  }
  function stepRockets(dt) {
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i]; r.t += dt;
      const k = Math.min(1, r.t / r.dur), e = 1 - Math.pow(1 - k, 2.2);
      const x = lerp(r.x, r.tx, e), y = lerp(0, r.ty, e);
      for (let j = 0; j < 3; j++) emit(x + (Math.random() - 0.5) * 0.01, y, r.z, (Math.random() - 0.5) * 0.05, -0.1 - Math.random() * 0.15, 0, [1, 0.8, 0.5], 0.35 + Math.random() * 0.35, 0.02 + Math.random() * 0.015, -0.2, 0.4, 0);
      if (k >= 1) { rockets.splice(i, 1); burstAt([r.tx, r.ty, r.z]); }
    }
  }
  function burstAt(c) {
    const col = FW_COLS[Math.floor(Math.random() * FW_COLS.length)];
    const col2 = Math.random() < 0.45 ? [1, 0.95, 0.8] : FW_COLS[Math.floor(Math.random() * FW_COLS.length)];
    const n = lowEnd ? 160 : 260, s0 = 1.0 + Math.random() * 0.6;
    const willow = Math.random() < 0.3, ring = !willow && Math.random() < 0.25;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, b = ring ? Math.PI / 2 + (Math.random() - 0.5) * 0.15 : Math.acos(2 * Math.random() - 1);
      const s = s0 * (ring ? 1 : 0.75 + Math.random() * 0.25);
      emit(c[0], c[1], c[2], Math.sin(b) * Math.cos(a) * s, Math.cos(b) * s + (ring ? 0 : 0.05), Math.sin(b) * Math.sin(a) * s * 0.5, i % 3 ? col : col2,
        (willow ? 2.4 : 1.6) + Math.random() * 0.7, 0.06 + Math.random() * 0.04, willow ? -0.42 : -0.26, willow ? 0.35 : 0.22, 1);
    }
    flash = 1; flashCol = col; const dl = Math.hypot(c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]);
    flashDir = [(c[0] - eye[0]) / dl, (c[1] - eye[1]) / dl, (c[2] - eye[2]) / dl];
    Sound.boom();
  }

  // ---------------------------------------------------------------- rendering
  function drawStandee(g, it, t, pass) {
    const reflect = pass > 0;
    gl.uniformMatrix4fv(PS.u.u_model, false, standeeModel(it, T));
    gl.uniform1f(PS.u.u_reflect, pass);
    gl.uniform1f(PS.u.u_mode, g.mode === 'in' ? 1 : g.mode === 'out' ? 0 : -1);
    gl.uniform1f(PS.u.u_t, t);
    gl.uniform1f(PS.u.u_d0, g.mode === 'in' ? g.d0 : 0);
    gl.uniform1f(PS.u.u_spread, g.mode === 'in' ? TIM.inSpread : TIM.outSpread);
    gl.uniform1f(PS.u.u_travel, g.mode === 'in' ? TIM.inTravel : 0);
    gl.uniform1f(PS.u.u_phase, it.phase);
    gl.uniform1f(PS.u.u_asp, it.asp);
    gl.uniform1f(PS.u.u_glow, reflect ? 0.5 : 0.85);
    gl.bindTexture(gl.TEXTURE_2D, it.tex);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function drawParticles(g, it, t, reflect) {
    gl.uniformMatrix4fv(PP.u.u_model, false, standeeModel(it, T));
    gl.uniform1f(PP.u.u_reflect, reflect ? 1 : 0);
    gl.uniform1f(PP.u.u_mode, g.mode === 'in' ? 1 : 0);
    gl.uniform1f(PP.u.u_t, t);
    gl.uniform1f(PP.u.u_d0, g.mode === 'in' ? g.d0 : 0);
    gl.uniform1f(PP.u.u_spread, g.mode === 'in' ? TIM.inSpread : TIM.outSpread);
    gl.uniform1f(PP.u.u_travel, g.mode === 'in' ? TIM.inTravel : TIM.outTravel);
    gl.uniform1f(PP.u.u_size, (it.h * it.asp / it.p.gw) * 1.9);
    gl.uniform1f(PP.u.u_alpha, 140 / Q.grid);
    gl.bindBuffer(gl.ARRAY_BUFFER, it.p.buf);
    gl.vertexAttribPointer(PP.a.a_uv, 2, gl.FLOAT, false, 36, 0);
    gl.vertexAttribPointer(PP.a.a_col, 3, gl.FLOAT, false, 36, 8);
    gl.vertexAttribPointer(PP.a.a_rnd, 4, gl.FLOAT, false, 36, 20);
    gl.drawArrays(gl.POINTS, 0, it.p.count);
  }

  let sparksUploaded = -1;
  let sparkRefl = 1;
  function drawSparks(z0, z1, psScale) {
    if (sp.n <= 0) return;
    gl.useProgram(PK.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, spBuf);
    if (sparksUploaded !== frameNo) { gl.bufferSubData(gl.ARRAY_BUFFER, 0, spData.subarray(0, sp.n * 8)); sparksUploaded = frameNo; }
    gl.enableVertexAttribArray(PK.a.a_pos); gl.enableVertexAttribArray(PK.a.a_col); gl.enableVertexAttribArray(PK.a.a_size);
    gl.vertexAttribPointer(PK.a.a_pos, 3, gl.FLOAT, false, 32, 0);
    gl.vertexAttribPointer(PK.a.a_col, 4, gl.FLOAT, false, 32, 12);
    gl.vertexAttribPointer(PK.a.a_size, 1, gl.FLOAT, false, 32, 28);
    gl.uniformMatrix4fv(PK.u.u_vp, false, VP); gl.uniform1f(PK.u.u_ps, psScale);
    gl.uniform2f(PK.u.u_zr, z0, z1);
    gl.uniform1f(PK.u.u_reflA, sparkRefl);
    if (sparkRefl > 0.01) { gl.uniform1f(PK.u.u_reflect, 1); gl.drawArrays(gl.POINTS, 0, sp.n); }
    gl.uniform1f(PK.u.u_reflect, 0); gl.drawArrays(gl.POINTS, 0, sp.n);
    gl.disableVertexAttribArray(PK.a.a_pos); gl.disableVertexAttribArray(PK.a.a_col); gl.disableVertexAttribArray(PK.a.a_size);
  }
  let frameNo = 0;
  const frameTimes = [];
  function frame(ms) {
    const now = ms / 1000;
    const dt = FIXED ? 1 / 30 : (last ? clamp(now - last, 0, 0.05) : 0.016); last = now;
    T += dt; tc += dt * speed;

    // perf adaptation (once)
    if (!FIXED && T > 2.5 && frameTimes.length < 120) frameTimes.push(dt);
    if (frameTimes.length === 120) {
      frameTimes.push(0);
      const avg = frameTimes.slice(0, 120).reduce((a, b) => a + b, 0) / 120;
      if (avg > 0.026) { Q.bg *= 0.7; Q.fx = Math.min(Q.fx, 1.5); Q.grid = 110; resize(); }
    }

    // transitions
    if (leaving && tc - leaving.t0 > OUT_DONE) { disposeGroup(leaving); leaving = null; }
    if (active && active.mode === 'in' && tc - active.t0 > inDone(active)) {
      active.mode = 'still';
      if (!leaving) { busy = false; speed = 1; Sound.chime(); if (cur === N - 1) { fireworksOn = true; nextBurst = T + 0.2; } }
    }
    if (active && active.mode === 'still' && !leaving && busy && !loading) { busy = false; speed = 1; }
    if (!busy && !loading && pending !== null) { const p = pending; pending = null; go(p); }
    if (textAt > 0 && tc >= textAt) { textAt = -1; showText(cur); }

    const fk = fitFrom ? ease((tc - fitT0 - 0.15) / 1.6) : 1;
    if (fitFrom && fitTo) fitNow = fitFrom.map((v, k) => lerp(v, fitTo[k], fk));
    const pk = smooth((tc - palT0) / 1.9);
    palNow = palFrom.map((c, k) => c.map((v, j) => lerp(v, palTo[k][j], pk)));
    envNow = envFrom.map((v, k) => lerp(v, envTo[k], pk));
    const reflA = envNow[0], night = envNow[1], shadowA = envNow[2];
    const sk = smooth((tc - palT0) / 0.9);
    scrimEl.style.height = lerp(scrimFrom, scrimTo, sk) + 'px';

    // camera
    const idle = reduceMotion ? 0 : 1;
    const introK = 1 - ease((T - introT0) / 4.2);
    cam.yaw += ((cam.tyaw + cam.dragYaw + cam.gyroYaw + Math.sin(T * 0.13) * 0.035 * idle) - cam.yaw) * Math.min(1, dt * 2.5);
    cam.pitch += ((cam.tpitch + cam.gyroPitch + Math.sin(T * 0.11 + 1) * 0.012 * idle) - cam.pitch) * Math.min(1, dt * 2.5);
    const [s, tx, ty, pitch] = fitNow;
    const P = M4.persp(CAM.fov, L.W / L.H, 0.1, 200);
    Pfit = P.slice();
    for (let c = 0; c < 4; c++) { Pfit[c * 4] = s * P[c * 4] + tx * P[c * 4 + 3]; Pfit[c * 4 + 1] = s * P[c * 4 + 1] + ty * P[c * 4 + 3]; }
    eye = camEye(cam.yaw, pitch + cam.pitch);
    const tgt = [CAM.target[0], CAM.target[1] + introK * 1.6, CAM.target[2]];
    const V = M4.lookAt(eye, tgt, [0, 1, 0]);
    VP = M4.mul(Pfit, V); invVP = M4.inv(VP);
    {
      const Vb = M4.lookAt(camEye(0, pitch), CAM.target, [0, 1, 0]);
      const ib = M4.inv(M4.mul(Pfit, Vb));
      const mx = L.split ? 0.9 : 0.8, my = (L.safeT + (L.W > 760 ? 90 : 74)) / L.H;
      const a = M4.xf(ib, [mx * 2 - 1, 1 - my * 2, -1, 1]), b = M4.xf(ib, [mx * 2 - 1, 1 - my * 2, 1, 1]);
      const d = [b[0] / b[3] - a[0] / a[3], b[1] / b[3] - a[1] / a[3], b[2] / b[3] - a[2] / a[3]], l = Math.hypot(...d);
      const md = d.map((v) => v / l);
      if (md[1] < 0.06) { md[1] = 0.06; }
      const l2 = Math.hypot(...md); moonDir = md.map((v) => v / l2);
    }

    // fireworks
    if (fireworksOn && T > nextBurst) { fireworkBurst(); if (Math.random() < 0.3) setTimeout(fireworkBurst, 180); nextBurst = T + 0.9 + Math.random() * 1.4; }
    flash = Math.max(0, flash - dt * 2.2);
    if (active && active.mode === 'still' && !reduceMotion) {
      glintAcc += dt * (lowEnd ? 9 : 16);
      while (glintAcc > 1) {
        glintAcc -= 1;
        const it = active.items[Math.floor(Math.random() * active.items.length)];
        const e = it.p.edge; if (!e.length) continue;
        const k = Math.floor(Math.random() * (e.length / 2)) * 2;
        const m = standeeModel(it, T);
        const w = M4.xf(m, [e[k] - 0.5, 1 - e[k + 1], 0.01, 1]);
        const c = Math.random() < 0.7 ? [1, 0.88, 0.6] : palNow[4];
        emit(w[0], w[1], w[2] + 0.01, (Math.random() - 0.5) * 0.03, 0.03 + Math.random() * 0.05, 0, c, 0.9 + Math.random() * 1.4, 0.016 + Math.random() * 0.022, 0.01, 0.6, 1);
      }
    }
    stepRockets(dt);
    stepSparks(dt, T);

    // ---- background pass
    bgl.viewport(0, 0, bgCanvas.width, bgCanvas.height);
    bgl.useProgram(PB.p);
    bgl.bindBuffer(bgl.ARRAY_BUFFER, bgQuad);
    bgl.enableVertexAttribArray(PB.a.a_pos); bgl.vertexAttribPointer(PB.a.a_pos, 2, bgl.FLOAT, false, 0, 0);
    bgl.uniformMatrix4fv(PB.u.u_invVP, false, invVP);
    bgl.uniform3fv(PB.u.u_cam, eye);
    bgl.uniform1f(PB.u.u_time, T);
    bgl.uniform1f(PB.u.u_pxr, 0.5 * bgCanvas.height * Pfit[5]);
    bgl.uniform3fv(PB.u.u_top, palNow[0]); bgl.uniform3fv(PB.u.u_hor, palNow[1]);
    bgl.uniform3fv(PB.u.u_n1, palNow[2]); bgl.uniform3fv(PB.u.u_n2, palNow[3]); bgl.uniform3fv(PB.u.u_glow, palNow[4]);
    bgl.uniform3fv(PB.u.u_moon, moonDir);
    bgl.uniform1f(PB.u.u_flash, flash * 0.22); bgl.uniform3fv(PB.u.u_flashCol, flashCol); bgl.uniform3fv(PB.u.u_flashDir, flashDir);
    bgl.uniform2f(PB.u.u_res, bgCanvas.width, bgCanvas.height); bgl.uniform1f(PB.u.u_asp, L.W / L.H);
    bgl.uniform2f(PB.u.u_par, -cam.yaw * 0.95, -cam.pitch * 0.95);
    bgl.uniform1f(PB.u.u_k, pk); bgl.uniform1f(PB.u.u_procA, bgA.proc); bgl.uniform1f(PB.u.u_procB, bgB.proc);
    bgl.uniform4fv(PB.u.u_fxA, bgA.fx); bgl.uniform4fv(PB.u.u_fxB, bgB.fx);
    bgl.uniform4fv(PB.u.u_ppA, bgA.pp); bgl.uniform4fv(PB.u.u_ppB, bgB.pp);
    bgl.uniform4fv(PB.u.u_l1A, bgA.l1); bgl.uniform4fv(PB.u.u_l1B, bgB.l1);
    bgl.uniform4fv(PB.u.u_l2A, bgA.l2); bgl.uniform4fv(PB.u.u_l2B, bgB.l2);
    bgl.uniform3fv(PB.u.u_edge, palNow[4].map((v, k) => lerp(v, [1, 0.8, 0.45][k], 0.6)));
    const units = [[bgA.tex, PB.u.u_texA], [bgB.tex, PB.u.u_texB], [bgA.aux, PB.u.u_auxA], [bgB.aux, PB.u.u_auxB]];
    units.forEach(([t, loc], k) => { bgl.activeTexture(bgl.TEXTURE0 + k); bgl.bindTexture(bgl.TEXTURE_2D, t || dummyTex); bgl.uniform1i(loc, k); });
    bgl.activeTexture(bgl.TEXTURE0);
    bgl.drawArrays(bgl.TRIANGLE_STRIP, 0, 4);

    // ---- fx pass
    gl.viewport(0, 0, fxCanvas.width, fxCanvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const psScale = 0.5 * fxCanvas.height * Pfit[5];
    const gold = [1, 0.84, 0.5];
    const groups = [leaving, active].filter(Boolean);

    // stars
    if (night > 0.01) {
    gl.useProgram(PSTAR.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
    gl.enableVertexAttribArray(PSTAR.a.a_s); gl.vertexAttribPointer(PSTAR.a.a_s, 4, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(PSTAR.u.u_vp, false, VP); gl.uniform3fv(PSTAR.u.u_eye, eye);
    gl.uniform1f(PSTAR.u.u_time, T); gl.uniform1f(PSTAR.u.u_dpr, Q.fx); gl.uniform1f(PSTAR.u.u_night, night);
    gl.drawArrays(gl.POINTS, 0, STARS);
    gl.disableVertexAttribArray(PSTAR.a.a_s);

    // moon (crisp sprite)
    gl.useProgram(PMOON.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, oneBuf);
    gl.enableVertexAttribArray(PMOON.a.a_i); gl.vertexAttribPointer(PMOON.a.a_i, 1, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(PMOON.u.u_vp, false, VP); gl.uniform3fv(PMOON.u.u_eye, eye); gl.uniform3fv(PMOON.u.u_dir, moonDir);
    gl.uniform1f(PMOON.u.u_size, Math.min(maxPt, (L.W > 760 ? 120 : 92) * Q.fx));
    gl.uniform3fv(PMOON.u.u_glow, palNow[4]); gl.uniform1f(PMOON.u.u_time, T); gl.uniform1f(PMOON.u.u_night, night);
    gl.drawArrays(gl.POINTS, 0, 1);
    gl.disableVertexAttribArray(PMOON.a.a_i);
    }

    // motes / fireflies / rain behind the standees
    const drawMotes = (z0, z1) => {
      gl.useProgram(PM.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, moBuf);
      gl.enableVertexAttribArray(PM.a.a_rnd); gl.vertexAttribPointer(PM.a.a_rnd, 4, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix4fv(PM.u.u_vp, false, VP); gl.uniform1f(PM.u.u_ps, psScale); gl.uniform1f(PM.u.u_time, T);
      gl.uniform3fv(PM.u.u_gold, palNow[4].map((v, k) => lerp(v, gold[k], 0.5)));
      gl.uniform2f(PM.u.u_zr, z0, z1);
      if (pk < 0.999) { gl.uniform1f(PM.u.u_style, bgA.mote); gl.uniform1f(PM.u.u_amt, 1 - pk); gl.drawArrays(gl.POINTS, 0, MOTES); }
      gl.uniform1f(PM.u.u_style, bgB.mote); gl.uniform1f(PM.u.u_amt, pk < 0.999 ? pk : 1); gl.drawArrays(gl.POINTS, 0, MOTES);
      gl.disableVertexAttribArray(PM.a.a_rnd);
    };
    drawMotes(-99, 0.3);

    // far sparks (fireworks behind the scene)
    frameNo++;
    sparkRefl = reflA;
    drawSparks(-99, -1.2, psScale);

    // standees: reflections, then bodies (far → near)
    gl.useProgram(PS.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, stQuad);
    gl.enableVertexAttribArray(PS.a.a_pos); gl.vertexAttribPointer(PS.a.a_pos, 2, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(PS.u.u_vp, false, VP);
    gl.uniform1f(PS.u.u_pad, 0.06); gl.uniform1f(PS.u.u_time, T);
    gl.uniform3fv(PS.u.u_gold, palNow[4].map((v, k) => lerp(v, gold[k], 0.6)));
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(PS.u.u_tex, 0);
    const drawList = [];
    for (const g of groups) for (const it of g.items) drawList.push([g, it]);
    drawList.sort((a, b) => a[1].z - b[1].z);
    if (shadowA > 0.01) { gl.uniform1f(PS.u.u_amt, shadowA); for (const [g, it] of drawList) drawStandee(g, it, tc - g.t0, 2); }
    if (reflA > 0.01) { gl.uniform1f(PS.u.u_amt, reflA); for (const [g, it] of drawList) drawStandee(g, it, tc - g.t0, 1); }
    gl.uniform1f(PS.u.u_amt, 1);
    for (const [g, it] of drawList) drawStandee(g, it, tc - g.t0, 0);
    gl.disableVertexAttribArray(PS.a.a_pos);

    // stardust
    const anyFlying = groups.some((g) => g.mode !== 'still');
    if (anyFlying) {
      gl.useProgram(PP.p);
      gl.uniformMatrix4fv(PP.u.u_vp, false, VP);
      gl.uniform1f(PP.u.u_time, T); gl.uniform1f(PP.u.u_ps, psScale); gl.uniform1f(PP.u.u_reflA, reflA);
      gl.uniform3fv(PP.u.u_vortex, [0, 1.35, -1.7]);
      gl.uniform3fv(PP.u.u_gold, palNow[4].map((v, k) => lerp(v, gold[k], 0.55)));
      gl.enableVertexAttribArray(PP.a.a_uv); gl.enableVertexAttribArray(PP.a.a_col); gl.enableVertexAttribArray(PP.a.a_rnd);
      for (const refl of (reflA > 0.01 ? [true, false] : [false])) for (const [g, it] of drawList) if (g.mode !== 'still') drawParticles(g, it, tc - g.t0, refl);
      gl.disableVertexAttribArray(PP.a.a_uv); gl.disableVertexAttribArray(PP.a.a_col); gl.disableVertexAttribArray(PP.a.a_rnd);
    }

    drawSparks(-1.2, 99, psScale);
    drawMotes(0.3, 99);

    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- sound: synthesized music box
  const Sound = (() => {
    let ctx = null, master = null, music = null, fx = null, started = false, muted = false, nextT = 0, evIdx = 0, loopStart = 0, timer = 0;
    const BEAT = 0.66;
    const mid = (m) => 440 * Math.pow(2, (m - 69) / 12);
    // Happy Birthday (public domain) — [midi, beats]
    const MEL = [[67, .75], [67, .25], [69, 1], [67, 1], [72, 1], [71, 2], [67, .75], [67, .25], [69, 1], [67, 1], [74, 1], [72, 2],
      [67, .75], [67, .25], [79, 1], [76, 1], [72, 1], [71, 1], [69, 1], [77, .75], [77, .25], [76, 1], [72, 1], [74, 1], [72, 3]];
    const CH = { C: [48, 60, 64, 67], G7: [43, 59, 62, 65], F: [41, 57, 60, 65], G: [43, 59, 62, 67] };
    const BARS = ['C', 'G7', 'G7', 'C', 'C', 'F', 'C', 'C'];
    const EVENTS = (() => {
      const ev = []; let b = 0;
      for (const [m, d] of MEL) { ev.push([b, m + 12, 0.30]); b += d; }
      BARS.forEach((name, k) => {
        const c = CH[k === 6 ? 'C' : name], s = 1 + k * 3;
        ev.push([s, c[0] + 12, 0.16], [s + 1, c[1] + 12, 0.09], [s + 1, c[2] + 12, 0.08], [s + 2, c[2] + 12, 0.08], [s + 2, c[3] + 12, 0.08]);
        if (k === 6) ev.push([s + 2, CH.G7[0] + 12, 0.1]);
      });
      ev.sort((a, b2) => a[0] - b2[0]);
      return ev;
    })();
    const LOOP_BEATS = 31;
    function impulse(sec) {
      const len = Math.floor(ctx.sampleRate * sec), buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.4); }
      return buf;
    }
    function tine(freq, t, vel, dest) {
      const out = ctx.createGain(); out.gain.value = vel; out.connect(dest);
      const parts = [[1, 1, 2.4], [2, 0.22, 0.9], [4.1, 0.08, 0.3], [6.3, 0.035, 0.12]];
      for (const [r, a, d] of parts) {
        if (freq * r > 15000) continue;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = freq * r;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05);
      }
    }
    function schedule() {
      if (!ctx) return;
      const horizon = ctx.currentTime + 0.5;
      while (true) {
        const ev = EVENTS[evIdx];
        const t = loopStart + ev[0] * BEAT + (Math.random() - 0.5) * 0.012;
        if (t > horizon) break;
        if (t > ctx.currentTime - 0.05) tine(mid(ev[1]), Math.max(t, ctx.currentTime), ev[2], music);
        evIdx++;
        if (evIdx >= EVENTS.length) { evIdx = 0; loopStart += LOOP_BEATS * BEAT; }
      }
    }
    function start() {
      if (started) { if (ctx && ctx.state === 'suspended') ctx.resume(); return; }
      started = true;
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
        const rev = ctx.createConvolver(); rev.buffer = impulse(3.2);
        const wet = ctx.createGain(); wet.gain.value = 0.55; rev.connect(wet); wet.connect(master);
        music = ctx.createGain(); music.gain.value = 0.5; music.connect(master); music.connect(rev);
        fx = ctx.createGain(); fx.gain.value = 0.6; fx.connect(master); fx.connect(rev);
        master.gain.setTargetAtTime(0.55, ctx.currentTime, 1.2);
        loopStart = ctx.currentTime + 0.6; evIdx = 0;
        timer = setInterval(schedule, 120);
        soundBtn.classList.add('on');
        document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (!muted) ctx.resume(); });
      } catch (e) { ctx = null; }
    }
    function toggle() {
      if (!ctx) return;
      muted = !muted;
      soundBtn.classList.toggle('muted', muted);
      master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.15);
    }
    const ok = () => ctx && !muted;
    function whoosh() {
      if (!ok()) return;
      const t = ctx.currentTime, len = 2.2;
      const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(3800, t + 1.0); bp.frequency.exponentialRampToValueAtTime(900, t + 2.1);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);
      src.connect(bp); bp.connect(g); g.connect(fx); src.start(t); src.stop(t + len);
      const pent = [84, 86, 88, 91, 93, 96, 98, 100, 103];
      let k = Math.floor(Math.random() * 3);
      for (let i = 0; i < 7; i++) { k = Math.min(pent.length - 1, k + 1 + (Math.random() < 0.3 ? 1 : 0)); tine(mid(pent[k]), t + 0.25 + i * 0.09, 0.05, fx); }
    }
    function chime() { if (!ok()) return; const t = ctx.currentTime; tine(mid(96), t, 0.06, fx); tine(mid(103), t + 0.12, 0.045, fx); }
    function sparkle(v) { if (!ok()) return; const t = ctx.currentTime; const p = [91, 96, 98, 100, 103, 108]; for (let i = 0; i < 3; i++) tine(mid(p[Math.floor(Math.random() * p.length)]), t + i * 0.06, 0.035 * (v || 1), fx); }
    function launch() {
      if (!ok()) return;
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(500, t); o.frequency.exponentialRampToValueAtTime(1600, t + 0.9);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.012, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g); g.connect(fx); o.start(t); o.stop(t + 1);
    }
    function boom() {
      if (!ok()) return;
      const t = ctx.currentTime + 0.05;
      const buf = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
      const g = ctx.createGain(); g.gain.value = 0.16;
      src.connect(lp); lp.connect(g); g.connect(fx); src.start(t);
    }
    return { start, toggle, whoosh, chime, sparkle, boom, launch };
  })();

  // ---------------------------------------------------------------- boot
  async function boot() {
    resize();
    window.addEventListener('resize', () => { clearTimeout(boot.rt); boot.rt = setTimeout(resize, 120); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { resize(); });
    updateNavUI();
    await loadSpread(0);
    bgCanvas.classList.add('on');
    introT0 = T;
    busy = false;
    busy = true;
    startTransition(0);
    setTimeout(() => navEl.classList.add('on'), 2600);
    // warm the rest in reading order
    (async () => { for (let i = 1; i < N; i++) await Promise.all([loadSpread(i), loadBg(i)]); })();
  }
  fxCanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
  requestAnimationFrame(frame);
  boot();

  // ---------------------------------------------------------------- flat fallback (no WebGL)
  function startFlatFallback() {
    document.body.classList.add('nogl');
    const flat = $('flat');
    let idx = 0, imgs = [];
    chooseLayout();
    function place(i) {
      const r = sceneRect(i), d = DATA[i];
      imgs.forEach((im) => { im.classList.add('gone'); setTimeout(() => im.remove(), 1200); });
      imgs = d.imgs.map((k, j) => {
        const im = new Image(); im.src = '../assets/' + k + '.webp'; im.className = 'gone';
        const n = d.imgs.length, w = r.w / n;
        Object.assign(im.style, { left: (L.W - r.x - (j + 1) * w) + 'px', top: r.y + 'px', width: w + 'px', height: r.h + 'px' });
        flat.appendChild(im); requestAnimationFrame(() => requestAnimationFrame(() => im.classList.remove('gone')));
        return im;
      });
      linesEl.classList.add('out');
      setTimeout(() => { if (!d.cover) showText(i); else linesEl.innerHTML = ''; }, 500);
      scrimEl.style.height = scrimHeight(i) + 'px';
    }
    function showText(i) { linesEl.style.setProperty('--fs', L.fs[i] + 'px'); linesEl.innerHTML = textHTML(DATA[i]); linesEl.classList.remove('out'); linesEl.classList.add('reveal'); }
    function nav(i) { if (i < 0 || i >= N) return; idx = i; cur = i; updateNavUI(); place(i); }
    nextBtn.addEventListener('click', () => nav(idx === N - 1 ? 0 : idx + 1));
    prevBtn.addEventListener('click', () => nav(idx - 1));
    navEl.classList.add('on');
    nav(0);
  }
})();
