/*
 * ESPHome Eyes Engine - procedural eye renderer for the browser.
 *
 * Draws into a 240x240 RGB565-quantised pixel buffer with the same scanline
 * rules as components/eyes_engine/eye_render.cpp, so the preview matches what
 * the round GC9A01 panels show. Also contains the shared animation model
 * (saccades, blinking, breathing, emotions, Ghostface timing).
 *
 * Browser global: window.EyesRenderer. CommonJS: module.exports.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EyesRenderer = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TAU = 6.2832;
  const DEG = Math.PI / 180;
  const SCLERA_STEPS = 6, IRIS_STEPS = 7, GLOW_STEPS = 5, IRIS_BANDS = 24;
  const trunc = Math.trunc;
  const jsRound = (v) => Math.floor(v + 0.5);

  // ---------------------------------------------------------------- colours
  const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const toHex = (v) => (typeof v === 'number' ? '#' + (v >>> 0).toString(16).padStart(6, '0') : v);
  const lerpRgb = (a, b, t) => a.map((v, i) => jsRound(v + (b[i] - v) * t));
  /** Rounds a colour through RGB565 and back, like the panel does. */
  function quantize(c) {
    const r5 = c[0] >> 3, g6 = c[1] >> 2, b5 = c[2] >> 3;
    return [trunc(r5 * 255 / 31), trunc(g6 * 255 / 63), trunc(b5 * 255 / 31)];
  }
  const pack = (c) => (0xff000000 | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0;

  // Deterministic generators (identical bit-for-bit to the C++ versions).
  function seededRandom(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), a | 1) >>> 0;
      t = ((t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t) >>> 0;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash01(i) {
    let x = Math.imul(i ^ 0x9e37, 0x85ebca6b) >>> 0;
    x = (x ^ (x >>> 13)) >>> 0;
    x = Math.imul(x, 0xc2b2ae35) >>> 0;
    x = (x ^ (x >>> 16)) >>> 0;
    return x / 4294967296;
  }

  /** Seeded vein network for one eye: [x0, y0, x1, y1, width]. */
  function buildVeins(d, eye) {
    const segs = [];
    const rnd = seededRandom(d.veinSeed * 7919 + eye * 104729 + 1);
    function grow(x, y, ang, len, steps, w, depth) {
      const step = len / steps;
      for (let i = 0; i < steps && segs.length < 500; i++) {
        ang += (rnd() - 0.5) * 0.9;
        const nx = x + Math.cos(ang) * step, ny = y + Math.sin(ang) * step;
        segs.push([jsRound(x), jsRound(y), jsRound(nx), jsRound(ny), w > 1 && i < steps / 2 ? 2 : 1]);
        if (depth < 2 && rnd() < (d.veinBranching / 100) * 0.35) {
          const turn = (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5);
          grow(nx, ny, ang + turn, len * 0.45, Math.max(2, steps >> 1), 1, depth + 1);
        }
        x = nx; y = ny;
      }
    }
    for (let i = 0; i < d.veinCount; i++) {
      const a = rnd() * Math.PI * 2;
      const start = a + Math.PI + (rnd() - 0.5) * 0.6;
      const len = 87 * (d.veinLength / 100) * (0.5 + 0.5 * rnd());
      grow(120 + Math.cos(a) * 117, 120 + Math.sin(a) * 117, start, len, 8, d.veinWidth, 0);
    }
    return segs;
  }

  /** Every colour a frame needs, quantised and packed. */
  function makePalette(d) {
    const c = (k) => hexRgb(toHex(d[k]));
    const red = d.redness / 100;
    const sclera = lerpRgb(c('scleraColor'), [240, 176, 160], red * 0.45);
    const shadow = lerpRgb(sclera.map((v) => jsRound(v * 0.68)), [122, 13, 13], red);
    const iOut = c('irisOuterColor'), iIn = c('irisInnerColor'), glow = c('pupilGlowColor');
    const raw = {
      sclera: [], iris: [], glow: [], irisBand: [], faceEdge: [], faceGlow: [],
      lid: c('lidColor'), lash: c('lashColor'), limbus: c('limbusColor'), strand: c('strandColor'), pupil: c('pupilColor'),
      shine: c('shineColor'), arc: c('shineArcColor'), vein: c('veinColor'), snow: c('snowColor'),
      symbolBg: c('symbolBackground'), joy: c('symbolJoyColor'), heart: c('symbolHeartColor'), star: c('symbolStarColor'),
      ko: c('symbolKoColor'), dizzy: c('symbolDizzyColor'), tear: c('tearColor'), blush: c('blushColor'),
      face: c('faceColor'), faceEye: c('faceEyeColor'), facePupil: c('facePupilColor'), faceShine: c('faceShineColor'),
      faceBrow: c('faceBrowColor'), faceNose: c('faceNoseColor'), faceMouth: c('faceMouthColor'), faceCheek: c('faceCheekColor'),
      faceMarking: c('faceMarkingColor'), ghostMask: [244, 244, 242], ghostDark: [2, 2, 4], black: [0, 0, 0],
    };
    for (let i = 0; i <= SCLERA_STEPS; i++) raw.sclera.push(lerpRgb(shadow, sclera, i / SCLERA_STEPS));
    for (let i = 0; i < IRIS_STEPS; i++) raw.iris.push(lerpRgb(iOut, iIn, i / (IRIS_STEPS - 1)));
    for (let i = 0; i < GLOW_STEPS; i++) raw.glow.push(lerpRgb(iIn, glow, (i + 1) / GLOW_STEPS));
    for (let i = 0; i < IRIS_BANDS; i++) raw.irisBand.push(lerpRgb(iOut, iIn, i / (IRIS_BANDS - 1)));
    for (let i = 0; i <= SCLERA_STEPS; i++) raw.faceEdge.push(lerpRgb(c('faceEdgeColor'), raw.face, i / SCLERA_STEPS));
    for (let i = 0; i < GLOW_STEPS; i++) raw.faceGlow.push(lerpRgb(raw.face, c('faceGlowColor'), (i + 1) / GLOW_STEPS));
    const pal = { veins: [buildVeins(d, 0), buildVeins(d, 1)] };
    for (const k in raw) pal[k] = Array.isArray(raw[k][0]) ? raw[k].map((x) => pack(quantize(x))) : pack(quantize(raw[k]));
    return pal;
  }

  // ---------------------------------------------------------------- raster
  /**
   * Scanline rasteriser over a packed RGBA buffer. Shapes are given in the
   * 240x240 design space and mapped with (ox, oy, scale). A pixel is filled
   * when its centre lies inside the shape.
   */
  class Raster {
    constructor(width, height) {
      this.w = width; this.h = height;
      this.buf = new Uint32Array(width * height);
      this.view(0, 0, 1, 0, 0, width, height);
      this.xs = new Float64Array(64);
    }
    view(ox, oy, s, x0, y0, x1, y1) {
      this.ox = ox; this.oy = oy; this.s = s;
      this.cx0 = Math.max(0, x0); this.cy0 = Math.max(0, y0);
      this.cx1 = Math.min(this.w, x1); this.cy1 = Math.min(this.h, y1);
    }
    span(y, xa, xb, col) {
      if (y < this.cy0 || y >= this.cy1) return;
      if (xa < this.cx0) xa = this.cx0;
      if (xb >= this.cx1) xb = this.cx1 - 1;
      if (xb < xa) return;
      this.buf.fill(col, y * this.w + xa, y * this.w + xb + 1);
    }
    rows(top, bottom) {
      return [Math.max(this.cy0, Math.ceil(top - 0.5)), Math.min(this.cy1 - 1, Math.floor(bottom - 0.5))];
    }
    rect(x, y, w, h, col) {
      const X0 = this.ox + x * this.s, Y0 = this.oy + y * this.s, X1 = X0 + w * this.s, Y1 = Y0 + h * this.s;
      const [ya, yb] = this.rows(Y0, Y1);
      const xa = Math.ceil(X0 - 0.5), xb = Math.ceil(X1 - 0.5) - 1;
      for (let yy = ya; yy <= yb; yy++) this.span(yy, xa, xb, col);
    }
    // Horizontal extent of an ellipse on device row yy, or null.
    ellRow(cx, cy, rx, ry, yy) {
      const dy = yy + 0.5 - cy;
      if (ry <= 0 || Math.abs(dy) > ry) return null;
      const half = rx * Math.sqrt(1 - (dy * dy) / (ry * ry));
      const a = Math.ceil(cx - half - 0.5), b = Math.floor(cx + half - 0.5);
      return b < a ? null : [a, b];
    }
    ellipse(x, y, rx, ry, col) {
      if (rx <= 0 || ry <= 0) return;
      const cx = this.ox + x * this.s, cy = this.oy + y * this.s, RX = rx * this.s, RY = ry * this.s;
      const [ya, yb] = this.rows(cy - RY, cy + RY);
      for (let yy = ya; yy <= yb; yy++) { const r = this.ellRow(cx, cy, RX, RY, yy); if (r) this.span(yy, r[0], r[1], col); }
    }
    circle(x, y, r, col) { if (r > 0) this.ellipse(x, y, r, r, col); }
    /** Pixels inside radius ro but outside radius ri (same centre). */
    ring(x, y, ro, ri, col) {
      if (ro <= 0) return;
      if (ri <= 0) { this.circle(x, y, ro, col); return; }
      const cx = this.ox + x * this.s, cy = this.oy + y * this.s, RO = ro * this.s, RI = ri * this.s;
      const [ya, yb] = this.rows(cy - RO, cy + RO);
      for (let yy = ya; yy <= yb; yy++) {
        const o = this.ellRow(cx, cy, RO, RO, yy);
        if (!o) continue;
        const i = this.ellRow(cx, cy, RI, RI, yy);
        if (!i) { this.span(yy, o[0], o[1], col); continue; }
        this.span(yy, o[0], i[0] - 1, col);
        this.span(yy, i[1] + 1, o[1], col);
      }
    }
    /** The 240x240 square minus a circle. */
    outside(x, y, r, col) {
      const X0 = this.ox, Y0 = this.oy, X1 = X0 + 240 * this.s, Y1 = Y0 + 240 * this.s;
      const cx = this.ox + x * this.s, cy = this.oy + y * this.s, R = r * this.s;
      const [ya, yb] = this.rows(Y0, Y1);
      const xa = Math.ceil(X0 - 0.5), xb = Math.ceil(X1 - 0.5) - 1;
      for (let yy = ya; yy <= yb; yy++) {
        const i = this.ellRow(cx, cy, R, R, yy);
        if (!i) { this.span(yy, xa, xb, col); continue; }
        this.span(yy, xa, i[0] - 1, col);
        this.span(yy, i[1] + 1, xb, col);
      }
    }
    /** Even-odd scanline polygon fill; pts = [x0, y0, x1, y1, ...]. */
    poly(pts, col) {
      const n = pts.length >> 1;
      if (n < 3) return;
      const s = this.s, ox = this.ox, oy = this.oy;
      let top = Infinity, bot = -Infinity;
      for (let i = 0; i < n; i++) { const y = oy + pts[2 * i + 1] * s; if (y < top) top = y; if (y > bot) bot = y; }
      const [ya, yb] = this.rows(top, bot);
      const xs = this.xs;
      for (let yy = ya; yy <= yb; yy++) {
        const sy = yy + 0.5;
        let m = 0;
        for (let i = 0, j = n - 1; i < n; j = i++) {
          const y0 = oy + pts[2 * j + 1] * s, y1 = oy + pts[2 * i + 1] * s;
          if ((y0 <= sy && sy < y1) || (y1 <= sy && sy < y0)) {
            const x0 = ox + pts[2 * j] * s, x1 = ox + pts[2 * i] * s;
            if (m < 64) xs[m++] = x0 + ((sy - y0) / (y1 - y0)) * (x1 - x0);
          }
        }
        if (m < 2) continue;
        const arr = Array.prototype.slice.call(xs, 0, m).sort((a, b) => a - b);
        for (let k = 0; k + 1 < m; k += 2) this.span(yy, Math.ceil(arr[k] - 0.5), Math.ceil(arr[k + 1] - 0.5) - 1, col);
      }
    }
    tri(a, b, c, d, e, f, col) { this.poly([trunc(a), trunc(b), trunc(c), trunc(d), trunc(e), trunc(f)], col); }
    /** Thick line with round caps, r = half width. */
    thick(x0, y0, x1, y1, r, col) {
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
      if (L < 0.01) return;
      const nx = trunc((-dy / L) * r), ny = trunc((dx / L) * r);
      x0 = trunc(x0); y0 = trunc(y0); x1 = trunc(x1); y1 = trunc(y1);
      this.poly([x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny], col);
      this.circle(x0, y0, trunc(r), col);
      this.circle(x1, y1, trunc(r), col);
    }
    /** One-pixel line through pixel centres (veins, strands). */
    line(x0, y0, x1, y1, col) {
      const s = this.s, X0 = this.ox + x0 * s, Y0 = this.oy + y0 * s, X1 = this.ox + x1 * s, Y1 = this.oy + y1 * s;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(X1 - X0), Math.abs(Y1 - Y0))));
      const w = Math.max(1, Math.round(s));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, px = Math.floor(X0 + (X1 - X0) * t), py = Math.floor(Y0 + (Y1 - Y0) * t);
        for (let k = 0; k < w; k++) this.span(py + k, px, px + w - 1, col);
      }
    }
  }

  // ---------------------------------------------------------------- shapes
  function heartShape(g, x, y, size, col) {
    const r = size * 0.52;
    g.circle(x - trunc(r * 0.9), y - trunc(r * 0.35), trunc(r), col);
    g.circle(x + trunc(r * 0.9), y - trunc(r * 0.35), trunc(r), col);
    g.poly([x - trunc(r * 1.85), y - trunc(r * 0.05), x + trunc(r * 1.85), y - trunc(r * 0.05), x, y + trunc(r * 1.9)], col);
  }
  function teardrop(g, x, y, col) {
    g.circle(x, y, 10, col);
    g.poly([x - 9, y - 4, x + 9, y - 4, x, y - 25], col);
  }
  function roundedTriangle(g, cx, cy, R, a0, col) {
    if (R <= 1) return;
    const rc = R * 0.32, Ri = R - rc, v = [];
    for (let k = 0; k < 3; k++) v.push([cx + Math.cos(a0 + k * 2.0944) * Ri, cy + Math.sin(a0 + k * 2.0944) * Ri]);
    g.poly([trunc(v[0][0]), trunc(v[0][1]), trunc(v[1][0]), trunc(v[1][1]), trunc(v[2][0]), trunc(v[2][1])], col);
    for (let k = 0; k < 3; k++) g.thick(v[k][0], v[k][1], v[(k + 1) % 3][0], v[(k + 1) % 3][1], rc, col);
  }
  function rotatedOval(g, cx, cy, rx, ry, a, col) {
    const ca = Math.cos(a), sa = Math.sin(a), pts = [];
    for (let k = 0; k <= 24; k++) {
      const t = k * 0.261799, x = Math.cos(t) * rx, y = Math.sin(t) * ry;
      pts.push(cx + trunc(x * ca - y * sa), cy + trunc(x * sa + y * ca));
    }
    g.poly(pts, col);
  }
  function candySwirl(g, cx, cy, R, a0, twist, colA, colB) {
    g.circle(cx, cy, trunc(R), colB);
    for (let k = 0; k < 6; k++) {
      const b0 = a0 + k * 1.0472, b1 = b0 + 0.5236;
      for (let j = 0; j < 10; j++) {
        const t0 = j / 10, t1 = (j + 1) / 10, r0 = t0 * R, r1 = t1 * R;
        const q = [[b0 + twist * t0, r0], [b0 + twist * t1, r1], [b1 + twist * t1, r1], [b1 + twist * t0, r0]];
        const pts = [];
        for (const [a, r] of q) pts.push(cx + trunc(Math.cos(a) * r), cy + trunc(Math.sin(a) * r));
        g.poly(pts, colA);
      }
    }
  }
  function snowflake(g, x, y, R, a0, col) {
    const w = Math.max(1.5, R * 0.09);
    for (let k = 0; k < 6; k++) {
      const a = a0 + k * 1.0472;
      g.thick(x, y, x + Math.cos(a) * R, y + Math.sin(a) * R, w, col);
      for (const t of [0.5, 0.75]) {
        const mx = x + Math.cos(a) * R * t, my = y + Math.sin(a) * R * t, b = R * 0.28 * (1.2 - t);
        g.thick(mx, my, mx + Math.cos(a - 0.8) * b, my + Math.sin(a - 0.8) * b, w * 0.8, col);
        g.thick(mx, my, mx + Math.cos(a + 0.8) * b, my + Math.sin(a + 0.8) * b, w * 0.8, col);
      }
    }
  }
  function starShape(g, cx, cy, R, inner, a0, col) {
    const ri = R * inner;
    for (let i = 0; i < 10; i++) {
      const a1 = a0 + i * 0.6283, a2 = a1 + 0.6283, r1 = i % 2 ? ri : R, r2 = i % 2 ? R : ri;
      g.poly([trunc(cx), trunc(cy), trunc(cx + Math.cos(a1) * r1), trunc(cy + Math.sin(a1) * r1),
        trunc(cx + Math.cos(a2) * r2), trunc(cy + Math.sin(a2) * r2)], col);
    }
  }
  function shineArc(g, cx, cy, d, col) {
    if (d.shineArcWidth <= 0) return;
    const r0 = Math.max(0, trunc(d.shineArcRadius - d.shineArcWidth / 2)), r1 = trunc(d.shineArcRadius + d.shineArcWidth / 2);
    const a0 = d.shineArcStart * DEG, a1 = (d.shineArcStart + d.shineArcSpan) * DEG;
    const n = Math.max(8, Math.ceil(d.shineArcSpan / 4)), pts = [];
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); }
    for (let i = n; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / n; pts.push(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); }
    g.poly(pts, col);
    const cr = trunc(d.shineArcWidth / 2);
    g.circle(cx + trunc(Math.cos(a0) * d.shineArcRadius), cy + trunc(Math.sin(a0) * d.shineArcRadius), cr, col);
    g.circle(cx + trunc(Math.cos(a1) * d.shineArcRadius), cy + trunc(Math.sin(a1) * d.shineArcRadius), cr, col);
  }
  function snowfall(g, d, pal, side, now) {
    const eye = side > 0 ? 0 : 1, secs = now / 1000;
    for (let i = 0; i < d.snowCount; i++) {
      const id = i * 4 + eye * 1000, speed = 0.6 + 0.8 * hash01(id + 2);
      const y = ((hash01(id + 1) * 260 + d.snowSpeed * speed * secs) % 260) - 10;
      const x = hash01(id) * 240 + 6 * Math.sin(now / 700 + hash01(id + 3) * TAU);
      g.circle(trunc(x), trunc(y), Math.max(1, jsRound(d.snowSize * speed)), pal.snow);
    }
  }

  // ---------------------------------------------------------------- eye
  /** One procedural eye. side: +1 left / single, -1 right. */
  function drawEye(g, d, pal, gx, gy, side, L, now, single) {
    const veins = pal.veins[side > 0 ? 0 : 1];
    const spin = side * d.pupilSpin * ((now % 360000) / 1000) * DEG;
    const R0 = 119 - trunc(d.rim);
    g.outside(120, 120, R0, pal.lid);
    let prev = R0;
    for (let i = 1; i <= SCLERA_STEPS; i++) {
      const r = R0 - trunc((d.scleraShadow * i) / SCLERA_STEPS);
      g.ring(120, 120, prev, r, pal.sclera[i - 1]);
      prev = r;
    }
    g.circle(120, 120, prev, pal.sclera[SCLERA_STEPS]);
    for (const v of veins) {
      g.line(v[0], v[1], v[2], v[3], pal.vein);
      if (v[4] > 1) g.line(v[0] + 1, v[1], v[2] + 1, v[3], pal.vein);
    }

    const fixed = +d.irisFixed === 1, os = single ? 0 : side;
    const bx = 120 + trunc(os * d.irisOffsetX), by = 120 + trunc(d.irisOffsetY);
    const ix = bx + trunc(gx), iy = by + trunc(gy), qx = fixed ? bx : ix, qy = fixed ? by : iy;
    const irR = d.irisSize * (fixed ? 1 : L.iris), rin = irR - d.limbusWidth;
    const ringR = (i) => rin * (1 - (0.75 * i) / IRIS_STEPS);
    if (+d.irisShape === 1) {
      const rot = (90 + side * d.irisTriangleRotate) * DEG;
      if (d.limbusWidth > 0) roundedTriangle(g, qx, qy, irR, rot, pal.limbus);
      for (let i = 0; i < IRIS_STEPS; i++) roundedTriangle(g, qx, qy, ringR(i), rot, pal.iris[i]);
    } else if (+d.irisShape === 2) {
      const k = d.irisOvalWidth / 100;
      if (d.limbusWidth > 0) g.ellipse(qx, qy, Math.max(1, trunc(irR * k)), Math.max(1, trunc(irR)), pal.limbus);
      for (let i = 0; i < IRIS_STEPS; i++) g.ellipse(qx, qy, Math.max(1, trunc(ringR(i) * k)), Math.max(1, trunc(ringR(i))), pal.iris[i]);
    } else {
      if (d.limbusWidth > 0) g.circle(qx, qy, trunc(irR), pal.limbus);
      if (+d.irisPattern === 1) {
        candySwirl(g, qx, qy, rin, spin, side * 2.2, pal.iris[0], pal.iris[IRIS_STEPS - 1]);
      } else if (+d.irisGradient === 1) {
        const R = trunc(rin);
        for (let dy = -R; dy <= R; dy++) {
          const w = trunc(Math.sqrt(R * R - dy * dy));
          g.rect(qx - w, qy + dy, 2 * w + 1, 1, pal.irisBand[trunc(((dy + R) * IRIS_BANDS) / (2 * R + 1))]);
        }
      } else {
        let outer = trunc(rin);
        for (let i = 0; i < IRIS_STEPS - 1; i++) {
          const inner = trunc(ringR(i + 1));
          g.ring(qx, qy, outer, inner, pal.iris[i]);
          outer = inner;
        }
        g.circle(qx, qy, outer, pal.iris[IRIS_STEPS - 1]);
      }
    }

    const pr = d.pupilSize * L.pupil;
    if (d.strandCount > 0) {
      for (let k = 0; k < d.strandCount; k++) {
        const a = (k * TAU) / d.strandCount + 0.13 * (k % 3), r0 = pr * 1.05, r1 = r0 + ((rin - r0) * d.strandLength) / 100;
        g.line(ix + Math.cos(a) * r0, iy + Math.sin(a) * r0, ix + Math.cos(a) * r1, iy + Math.sin(a) * r1, pal.strand);
      }
    }
    if (d.pupilGlow > 0) {
      for (let i = 0; i < GLOW_STEPS; i++) g.circle(ix, iy, trunc(pr + d.pupilGlow * (1 - i / GLOW_STEPS)), pal.glow[i]);
    }
    const shape = +d.pupilShape, px = ix + trunc(os * d.pupilOffsetX), py = iy + trunc(d.pupilOffsetY);
    switch (shape) {
      case 0: g.circle(px, py, trunc(pr), pal.pupil); break;
      case 1: rotatedOval(g, px, py, Math.max(1, (pr * d.pupilSlitWidth) / 100), Math.max(1, pr), side * d.pupilSlitTilt * DEG, pal.pupil); break;
      case 2: heartShape(g, ix, iy, pr, pal.pupil); break;
      case 3: g.circle(ix, iy, trunc(pr), pal.pupil); g.circle(ix, iy, trunc(pr * 0.55), pal.iris[IRIS_STEPS - 1]); break;
      case 4: g.ellipse(ix, iy, Math.max(1, trunc(pr)), Math.max(1, trunc((pr * d.pupilSlitWidth) / 100)), pal.pupil); break;
      case 5: snowflake(g, px, py, pr, spin, pal.pupil); break;
      default: starShape(g, px, py, pr, 0.45, spin - Math.PI / 2, pal.pupil); break;
    }
    shineArc(g, ix, iy, d, pal.arc);
    const sx = +d.shineMirror === 1 ? side * d.shineX : d.shineX;
    g.circle(ix + sx, iy + d.shineY, d.shineLarge, pal.shine);
    g.circle(ix - trunc(sx * 0.9), iy - trunc(d.shineY * 0.8), d.shineMedium, pal.shine);
    g.circle(ix + trunc(sx * 0.17), iy + trunc(d.shineY * 1.65), d.shineSmall, pal.shine);
    if (d.snowCount > 0) snowfall(g, d, pal, side, now);

    // Lids: parabolic curves that meet at y = 140 when closed.
    const MEET = 140, tilt = L.tilt * side * (1 - L.blink), follow = d.lidFollowGaze / 100;
    const tiltAt = (dx) => (single ? tilt * (0.6 - Math.abs(dx)) : tilt * dx);
    const top0 = -L.arch - Math.abs(L.tilt) - 12 - d.lashWidth;
    const ub = top0 + (MEET - top0) * L.upC + gy * follow;
    const bot0 = 252 + Math.max(0, L.lowArch);
    const lb = bot0 + (MEET - bot0) * L.loC + gy * follow * 0.5;
    const upperAt = (x) => { const dx = (x - 120) / 120; return ub + L.arch * dx * dx + tiltAt(dx); };
    const lowerAt = (x) => { const dx = (x - 120) / 120; return lb - L.lowArch * dx * dx; };
    const up = [0, 0];
    for (let x = 0; x <= 240; x += 2) up.push(x, upperAt(x));
    up.push(240, 0);
    g.poly(up, pal.lid);
    if (d.lashWidth > 0) {
      const lash = [];
      for (let x = 0; x <= 240; x += 2) lash.push(x, upperAt(x));
      for (let x = 240; x >= 0; x -= 2) lash.push(x, upperAt(x) + d.lashWidth);
      g.poly(lash, pal.lash);
    }
    const lo = [0, 240];
    for (let x = 0; x <= 240; x += 2) lo.push(x, lowerAt(x));
    lo.push(240, 240);
    g.poly(lo, pal.lid);

    if (L.blush > 0.3) g.ellipse(120 - side * 48, 214, 26, 9, pal.blush);
    if (L.tears > 0.5) {
      const tx = 120 - side * 56, y0 = Math.min(196, Math.max(150, trunc(lowerAt(tx)) - 6));
      for (let j = 0; j < 2; j++) {
        const ph = ((now + j * 550) % 1100) / 1100;
        teardrop(g, tx, trunc(y0 + ph * (250 - y0)), pal.tear);
      }
    }
  }

  // ---------------------------------------------------------------- face
  function faceEyePoint(shape, k) {
    const t = k * 0.261799;
    let x = Math.cos(t), y = Math.sin(t);
    if (shape === 1) { if (y < 0) x *= 1 + 0.6 * y; }
    else if (shape === 2) { const r = 0.5 / Math.cos(((t + 1.5708) % 2.0944) - 1.0472); x *= r; y *= r; }
    else if (shape === 3) { const m = Math.max(Math.abs(x), Math.abs(y)); x /= m; y /= m; }
    else if (shape === 4) y = Math.max(y, -0.2);
    return [x, y];
  }
  function faceEyeShape(g, cx, cy, shape, rx, ry, a, col) {
    const ca = Math.cos(a), sa = Math.sin(a), pts = [];
    for (let k = 0; k <= 24; k++) {
      const [ex, ey] = faceEyePoint(shape, k), x = ex * rx, y = ey * ry;
      pts.push(cx + trunc(x * ca - y * sa), cy + trunc(x * sa + y * ca));
    }
    g.poly(pts, col);
  }
  const clampAbs = (v, m) => Math.max(-m, Math.min(m, v));

  const GHOST_MASK = [120, 28, 137, 29, 150, 35, 160, 44, 166, 55, 169, 68, 175, 81, 182, 94, 186, 106, 184, 116, 178, 123,
    170, 126, 159, 126, 155, 132, 154, 145, 152, 159, 147, 173, 141, 189, 137, 205, 132, 220, 126, 229, 120, 232, 114, 229,
    108, 220, 103, 205, 99, 189, 93, 173, 88, 159, 86, 145, 85, 132, 81, 126, 70, 126, 62, 123, 56, 116, 54, 106, 58, 94,
    65, 81, 71, 68, 74, 55, 80, 44, 90, 35, 103, 29];
  const GHOST_EYE = [105, 68, 96, 69, 90, 75, 85, 83, 80, 90, 75, 96, 75, 103, 79, 108, 86, 109, 94, 106, 100, 101, 105, 94,
    109, 85, 111, 76, 109, 71];
  const GHOST_MOUTH = [111, 128, 129, 128, 135, 137, 136, 150, 134, 165, 130, 181, 126, 196, 123, 205, 120, 209, 117, 205,
    114, 196, 110, 181, 106, 165, 104, 150, 105, 137];
  const SCREAM_MS = 1750;
  const smooth = (x) => x * x * (3 - 2 * x);
  /** Mouth stretch over the silent-scream timeline (inhale, open, hold, release). */
  function screamAmount(t) {
    if (!(t >= 0) || t >= SCREAM_MS) return 0;
    if (t < 280) return -0.3 * smooth(t / 280);
    if (t < 460) return -0.3 + 1.3 * smooth((t - 280) / 180);
    if (t < 850) return 1;
    return 1 - smooth((t - 850) / 900);
  }

  function drawGhostface(g, d, pal, gx, gy, L1, L2, now, screamT) {
    g.rect(0, 0, 240, 240, pal.black);
    const active = +d.ghostAnim === 1;
    const ox = active ? trunc(gx * 0.62) : 0;
    const oy = d.ghostOffsetY + (active && gy < 0 ? trunc(gy * 0.3) : 0);
    const mask = [];
    for (let i = 0; i < GHOST_MASK.length; i += 2) mask.push(GHOST_MASK[i] + ox, GHOST_MASK[i + 1] + oy);
    g.poly(mask, pal.ghostMask);
    for (const side of [-1, 1]) {
      const L = side < 0 ? L1 : L2, k = Math.max(0.12, 1 - L.blink), cy = 91, pts = [];
      for (let i = 0; i < GHOST_EYE.length; i += 2) {
        const x = GHOST_EYE[i], y = GHOST_EYE[i + 1];
        pts.push((side < 0 ? x : 240 - x) + ox, cy + (y - cy) * k + oy);
      }
      g.poly(pts, pal.ghostDark);
    }
    g.tri(111 + ox, 111 + oy, 129 + ox, 111 + oy, 120 + ox, 124 + oy, pal.ghostDark);
    const mode = active ? +d.ghostMouth : 0;
    const pulse = mode === 1 ? 0.5 - 0.5 * Math.cos((TAU * (now % 4000)) / 4000) : 0;
    const scream = mode === 2 ? screamAmount(screamT) : 0;
    const mouth = [];
    for (let i = 0; i < GHOST_MOUTH.length; i += 2) {
      const x = GHOST_MOUTH[i], y = GHOST_MOUTH[i + 1];
      const width = 1 + pulse * 0.08 + scream * 0.55 * Math.min(1, (209 - y) / 59);
      mouth.push(120 + (x - 120) * width + ox, 128 + (y - 128) * (1 + pulse * 0.22) + oy);
    }
    g.poly(mouth, pal.ghostDark);
  }

  function drawFace(g, d, pal, gx, gy, L1, L2, now, screamT) {
    if (+d.ghostface === 1) { drawGhostface(g, d, pal, gx, gy, L1, L2, now, screamT); return; }
    g.outside(120, 120, 119, pal.lid);
    let prev = 119;
    for (let i = 1; i <= SCLERA_STEPS; i++) {
      const r = 119 - trunc((d.faceEdge * i) / SCLERA_STEPS);
      g.ring(120, 120, prev, r, pal.faceEdge[i - 1]);
      prev = r;
    }
    g.circle(120, 120, prev, pal.faceEdge[SCLERA_STEPS]);
    const ox = trunc(gx * 0.25), oy = trunc(gy * 0.25), mx = 120 + ox, eyeY = 120 + d.faceEyeY + oy, mark = +d.faceMarking;
    const mc = pal.faceMarking;
    if (mark === 1) {
      for (const s of [-1, 1]) for (let j = -1; j <= 1; j++) {
        g.thick(mx + s * 48, 120 + d.faceNoseY + 8 + oy + j * 7, mx + s * 92, 120 + d.faceNoseY + 8 + oy + j * 17, 1.5, mc);
      }
    } else if (mark === 2) {
      g.thick(mx + 18, 38 + oy, mx + 74, 58 + oy, 2, mc);
      for (let j = 0; j < 4; j++) { const x = mx + 25 + j * 14, y = 40.5 + j * 5 + oy; g.thick(x + 3, y - 8, x - 3, y + 8, 2, mc); }
    } else if (mark === 3) {
      g.thick(mx - 14, 8 + oy, mx - 4, 26 + oy, 1.5, mc);
      g.thick(mx - 4, 26 + oy, mx - 15, 40 + oy, 1.5, mc);
      g.thick(mx - 15, 40 + oy, mx - 8, 54 + oy, 1.5, mc);
      g.thick(mx - 4, 26 + oy, mx + 10, 34 + oy, 1.5, mc);
    }
    const cheek = L1.blush > 0.3 ? Math.max(16, d.faceCheek) : d.faceCheek;
    if (cheek > 0) for (const s of [-1, 1]) {
      g.ellipse(trunc(mx + s * (d.faceEyeSpacing + 20)), trunc(eyeY + d.faceEyeHeight + 12), Math.max(1, trunc(cheek)), Math.max(1, trunc(cheek * 0.6)), pal.faceCheek);
    }
    for (let i = 0; i < 2; i++) {
      const L = i ? L2 : L1, side = i ? -1 : 1, shape = +d.faceEyeShape;
      const closed = Math.max(L.blink, 0.4 * (L.upC + L.loC)), k = Math.max(0.07, 1 - closed);
      const cx = mx - side * d.faceEyeSpacing, cy = trunc(eyeY);
      const rx = d.faceEyeWidth * L.iris, ry = Math.max(2, d.faceEyeHeight * L.iris * k), a = side * d.faceEyeTilt * DEG;
      if (d.faceGlow > 0) for (let j = 0; j < GLOW_STEPS; j++) {
        const gl = d.faceGlow * L.pupil * (1 - j / GLOW_STEPS);
        faceEyeShape(g, cx, cy, shape, rx + gl, ry + gl * k, a, pal.faceGlow[j]);
      }
      faceEyeShape(g, cx, cy, shape, rx, ry, a, pal.faceEye);
      if (k > 0.3) {
        let px = cx, py = cy, qx = rx, qy = ry;
        if (d.facePupil > 0) {
          const pr = Math.min(d.facePupil * L.pupil, ry * 0.9);
          px = cx + trunc(clampAbs(gx * 0.4, Math.max(0, rx - pr - 1)));
          py = cy + trunc(clampAbs(gy * 0.4, Math.max(0, ry - pr - 1)));
          g.circle(px, py, trunc(pr), pal.facePupil);
          qx = qy = pr;
        }
        if (d.faceShine > 0) {
          g.circle(px - trunc(qx * 0.35), py - trunc(qy * 0.4), trunc(d.faceShine * k), pal.faceShine);
          g.circle(px + trunc(qx * 0.35), py + trunc(qy * 0.4), trunc(d.faceShine * 0.45 * k), pal.faceShine);
        }
      }
      const cut = (Math.abs(L.tilt) / 60) * d.faceEyeHeight * 1.2 * (1 - L.blink);
      if (cut > 1) {
        const e = d.faceGlow + 3, s = L.tilt > 0 ? side : -side, xi = cx + s * (rx + e), xo = cx - s * (rx + e), yt = cy - ry - e;
        g.tri(xo, yt, xi, yt, xi, yt + cut + e * 2, pal.face);
        g.tri(xo, yt, xi, yt + cut + e * 2, xo, yt + e, pal.face);
      }
      if (d.faceBrow > 0) {
        const by = eyeY - d.faceEyeHeight - d.faceBrowGap, bt = d.faceBrowTilt + L.tilt * 0.25;
        g.thick(cx - side * rx * 0.9, by - bt / 2, cx + side * rx * 0.9, by + bt / 2, d.faceBrow / 2, pal.faceBrow);
      }
      if (L.tears > 0.5) for (let j = 0; j < 2; j++) {
        const ph = ((now + j * 550) % 1100) / 1100;
        teardrop(g, trunc(cx - side * rx * 0.4), trunc(cy + ry + 14 + ph * (240 - cy - ry)), pal.tear);
      }
    }
    const ns = d.faceNoseSize, ny = 120 + d.faceNoseY + oy, nose = +d.faceNose;
    if (nose === 1) g.tri(mx - ns, ny - ns * 0.6, mx + ns, ny - ns * 0.6, mx, ny + ns * 0.8, pal.faceNose);
    else if (nose === 2) g.tri(mx - ns, ny + ns * 0.7, mx + ns, ny + ns * 0.7, mx, ny - ns, pal.faceNose);
    else if (nose === 3) { g.circle(mx, trunc(ny), trunc(ns * 0.7), pal.faceNose); g.tri(mx, ny - ns * 0.7, mx, ny + ns * 0.7, mx + ns * 3.4, ny + ns * 0.6, pal.faceNose); }
    else if (nose === 4) g.ellipse(mx, trunc(ny), Math.max(1, trunc(ns)), Math.max(1, trunc(ns * 0.7)), pal.faceNose);

    const mouth = +d.faceMouth, my = 120 + d.faceMouthY + oy, w = d.faceMouthWidth, h = d.faceMouthHeight;
    const curve = d.faceMouthCurve + L1.mood * 16, r = d.faceMouthThickness / 2, col = pal.faceMouth;
    const cv = (t) => my + curve * (0.5 - t * t);
    const oval = (x, y, rx, ry) => g.ellipse(trunc(x), trunc(y), Math.max(1, trunc(rx)), Math.max(1, trunc(ry)), col);
    const curveLine = () => { for (let j = 0; j < 8; j++) { const t0 = j / 4 - 1, t1 = (j + 1) / 4 - 1; g.thick(mx + t0 * w, cv(t0), mx + t1 * w, cv(t1), r, col); } };
    if (mouth === 1) { if (L1.mopen > 0.3) oval(mx, my, w * 0.45, 18 * L1.mopen); else curveLine(); }
    else if (mouth === 2) oval(mx, my, w, h * (1 + 0.5 * L1.mopen));
    else if (mouth === 3) {
      for (let j = 0; j < 8; j++) {
        const t0 = j / 4 - 1, t1 = (j + 1) / 4 - 1, z = (h / 2) * (1 + L1.mopen);
        g.thick(mx + t0 * w, cv(t0) + (j % 2 ? z : -z), mx + t1 * w, cv(t1) + (j % 2 ? -z : z), r, col);
      }
    } else if (mouth === 4) {
      curveLine();
      for (let j = 0; j < 7; j++) { const t = (j - 3) / 3.5; g.thick(mx + t * w, cv(t) - h / 2, mx + t * w, cv(t) + h / 2, r * 0.8, col); }
    } else if (mouth === 5) {
      const hh = h * (1 + 0.5 * L1.mopen), pts = [];
      for (let j = 0; j <= 16; j++) { const t = j / 8 - 1; pts.push(mx + t * w, cv(t)); }
      for (let j = 16; j >= 0; j--) { const t = j / 8 - 1; pts.push(mx + t * w, cv(t) + hh * (1 - t * t)); }
      g.poly(pts, col);
      for (let j = 0; j < d.faceTeeth; j++) {
        const t = ((j + 0.5) / d.faceTeeth) * 1.5 - 0.75, tw = (w * 0.55) / d.faceTeeth, y = cv(t);
        g.tri(mx + t * w - tw, y - 3, mx + t * w + tw, y - 3, mx + t * w, y + hh * 0.5, pal.face);
      }
    } else if (mouth === 6) {
      for (let j = 0; j < 7; j++) { const t = (j - 3) / 3; g.circle(trunc(mx + t * w), trunc(cv(t)), trunc(r), col); }
    }
    if (d.snowCount > 0) snowfall(g, d, pal, 1, now);
  }

  // ---------------------------------------------------------------- symbols
  /** Ease-out-back pop over the first 160 ms. */
  function popScale(t) {
    if (t >= 160) return 1;
    const x = t / 160 - 1;
    return 0.55 + 0.45 * (1 + 2.70158 * x * x * x + 1.70158 * x * x);
  }
  function drawSymbol(g, d, pal, side, t, symbol) {
    g.outside(120, 120, 119, pal.lid);
    g.circle(120, 120, 119, pal.symbolBg);
    const sc = popScale(t) * (1 + (d.symbolPulse / 100) * Math.sin((TAU * t) / d.symbolPulsePeriod));
    const ph = (TAU * t) / d.symbolWigglePeriod;
    const cx = 120 + side * d.symbolWiggle * Math.sin(ph), cy = 120 + d.symbolWiggle * 0.6 * Math.sin(ph * 0.5 + 1.3);
    const rot = side * d.symbolRock * DEG * Math.sin((TAU * t) / d.symbolRockPeriod), cr = Math.cos(rot), sr = Math.sin(rot);
    const r = (d.symbolThickness / 2) * sc;
    const at = (x, y) => [cx + x * cr - y * sr, cy + x * sr + y * cr];
    if (symbol === 1) {
      const L = d.symbolSize * sc, a = d.symbolJoyOpening * DEG, hx = L * Math.cos(a) * 0.5, hy = L * Math.sin(a);
      const tip = at(side * hx, 0), e1 = at(-side * hx, -hy), e2 = at(-side * hx, hy);
      g.thick(e1[0], e1[1], tip[0], tip[1], r, pal.joy);
      g.thick(tip[0], tip[1], e2[0], e2[1], r, pal.joy);
    } else if (symbol === 2) {
      heartShape(g, trunc(cx), trunc(cy), d.symbolSize * 0.72 * sc, pal.heart);
    } else if (symbol === 3) {
      const R = d.symbolSize * 0.8 * sc;
      starShape(g, cx, cy, R, 0.5, rot + side * t * 0.0015 - Math.PI / 2, pal.star);
    } else if (symbol === 4) {
      const h = d.symbolSize * 0.42 * sc, a1 = at(-h, -h), a2 = at(h, h), b1 = at(-h, h), b2 = at(h, -h);
      g.thick(a1[0], a1[1], a2[0], a2[1], r, pal.ko);
      g.thick(b1[0], b1[1], b2[0], b2[1], r, pal.ko);
    } else {
      const k = (d.symbolSize / 78) * sc, dot = Math.max(2, trunc(d.symbolThickness * 0.45 * sc));
      for (let i = 0; i < 90; i++) {
        const a = i * 0.25 + side * t * 0.006, rr = (3 + i * 0.72) * k;
        g.circle(trunc(cx + Math.cos(a) * rr), trunc(cy + Math.sin(a) * rr), dot, pal.dizzy);
      }
    }
  }

  /**
   * Renders one display. frame comes from Animator.frame(); side +1 = left /
   * single display, -1 = right display. opts.single: one eye on one display.
   */
  function renderScene(g, d, pal, frame, side, opts) {
    const single = !!(opts && opts.single);
    const face = +d.layout === 1;
    if (frame.symbolT >= 0) drawSymbol(g, d, pal, side, frame.symbolT, frame.symbol);
    else if (face) drawFace(g, d, pal, frame.gx, frame.gy, frame.left, frame.right, frame.now, frame.screamT);
    else drawEye(g, d, pal, frame.gx, frame.gy, side, side > 0 ? frame.left : frame.right, frame.now, single);
  }

  // ---------------------------------------------------------------- animation
  const rand = (a, b) => a + Math.random() * (b - a);

  /**
   * Shared animation state: saccades with frame-rate independent easing,
   * blinking with double blinks, breathing, the emotion state machine and the
   * Ghostface scream timer.
   */
  class Animator {
    constructor(emotions, neutral) {
      this.emotions = emotions;
      this.neutral = neutral;
      this.autoBlink = true; this.randomGaze = true; this.breathing = true;
      this.motion = 'wander'; this.drag = false;
      this.reset(0);
    }
    reset(now) {
      Object.assign(this, { gx: 0, gy: 0, tx: 0, ty: 0, nextSacc: now, nextBlink: now + 1500, blinking: false, blinkStart: 0, last: 0,
        emo: -1, phase: 0, phaseT0: 0, hold: 0, holdForever: false, nextEmo: now + 5000, seq: -1, rangeF: 1, pauseF: 1,
        screamStart: null, nextScream: now + 3000 });
    }
    setManual(x, y, d) {
      // x, y in -1..1, clamped to the gaze ellipse.
      const e = x * x + y * y;
      if (e > 1) { x /= Math.sqrt(e); y /= Math.sqrt(e); }
      this.tx = x * d.gazeRangeX; this.ty = y * d.gazeRangeY;
    }
    weights(d) {
      return this.emotions.map((e) => d['weight' + e.id[0].toUpperCase() + e.id.slice(1)] || 0);
    }
    pick(d) {
      let w = this.weights(d);
      let list = w.map((v, i) => i).filter((i) => w[i] > 0);
      if (!list.length) return -1;
      if (+d.emotionMode === 2) { this.seq = (this.seq + 1) % list.length; return list[this.seq]; }
      let total = 0; list.forEach((i) => { total += w[i]; });
      let r = Math.random() * total;
      for (const i of list) { r -= w[i]; if (r < 0) return i; }
      return list[list.length - 1];
    }
    /** Starts an emotion now; hold = true keeps it until stopEmotion(). */
    startEmotion(i, now, d, hold) {
      this.emo = i; this.phase = 1; this.phaseT0 = now; this.blinking = false;
      this.holdForever = !!hold;
      this.hold = rand(d.emotionDurationMin, Math.max(d.emotionDurationMin, d.emotionDurationMax)) * 1000;
    }
    stopEmotion(now) { if (this.phase && this.phase < 3) { this.phase = 3; this.phaseT0 = now; } this.holdForever = false; }
    pickTarget(now, d) {
      const rx = d.gazeRangeX * this.rangeF, ry = d.gazeRangeY * this.rangeF;
      if (Math.random() * 100 < d.centreChance) { this.tx = 0; this.ty = 0; }
      else {
        let x = rand(-rx, rx), y = rand(-ry, ry);
        const e = (rx ? (x / rx) ** 2 : 0) + (ry ? (y / ry) ** 2 : 0);
        if (e > 1) { x /= Math.sqrt(e); y /= Math.sqrt(e); }
        this.tx = x; this.ty = y;
      }
      this.nextSacc = now + rand(d.saccadePauseMin, Math.max(d.saccadePauseMin, d.saccadePauseMax)) * this.pauseF;
    }
    /** Advances the state to time now (ms) and returns everything a render needs. */
    frame(now, d, opts) {
      opts = opts || {};
      const dt = this.last ? Math.min(100, now - this.last) : 16;
      this.last = now;
      const ghost = +d.layout === 1 && +d.ghostface === 1;
      const ghostActive = ghost && +d.ghostAnim === 1;
      const autoEmotions = opts.autoEmotions !== undefined ? opts.autoEmotions : +d.emotionMode > 0;

      if (this.phase === 0 && autoEmotions && now >= this.nextEmo) {
        const i = this.pick(d);
        if (i >= 0) this.startEmotion(i, now, d, false); else this.nextEmo = now + 2000;
      }
      const E = this.emo >= 0 ? this.emotions[this.emo] : this.neutral;
      let ek = 0, symbolT = -1;
      if (this.phase) {
        const t = now - this.phaseT0;
        if (this.phase === 1) { ek = Math.min(1, t / d.emotionTransition); if (t >= d.emotionTransition) { this.phase = 2; this.phaseT0 = now; } }
        else if (this.phase === 2) { ek = 1; if (E.symbol) symbolT = t; if (!this.holdForever && t >= this.hold) { this.phase = 3; this.phaseT0 = now; } }
        else {
          ek = Math.max(0, 1 - t / d.emotionTransition);
          if (t >= d.emotionTransition) {
            this.phase = 0; this.emo = -1;
            this.nextEmo = now + rand(d.emotionPauseMin, Math.max(d.emotionPauseMin, d.emotionPauseMax)) * 1000;
            this.nextBlink = now + rand(d.blinkIntervalMin, Math.max(d.blinkIntervalMin, d.blinkIntervalMax));
          }
        }
      }
      const symbol = E.symbol, kk = symbol ? 0 : smooth(ek);
      const mixK = (b, v) => (v == null ? b : b + (v - b) * kk), mul = (v) => 1 + (v - 1) * kk;

      // Gaze
      this.rangeF = mul(E.rangeScale); this.pauseF = mul(E.pauseScale);
      if (ghostActive && +d.ghostMouth === 2 && !this.drag && now >= this.nextScream && Math.abs(this.gx) > 10 &&
          Math.abs(this.tx - this.gx) < 1 && Math.abs(this.ty - this.gy) < 1) {
        this.screamStart = now; this.nextScream = now + 7000;
        this.tx = this.gx; this.ty = this.gy; this.nextSacc = now + SCREAM_MS;
      }
      const m = this.motion, rx = d.gazeRangeX || 30, ry = d.gazeRangeY || 20;
      if (!this.drag && m !== 'manual') {
        if (m === 'wander' || m === 'pulse' || ghostActive) { if ((this.randomGaze || ghostActive) && now >= this.nextSacc) this.pickTarget(now, d); }
        else if (m === 'look_left') { this.tx = -rx; this.ty = 0; }
        else if (m === 'look_right') { this.tx = rx; this.ty = 0; }
        else if (m === 'look_up') { this.tx = 0; this.ty = -ry; }
        else if (m === 'look_down') { this.tx = 0; this.ty = ry; }
        else if (m === 'crazy') { this.tx = Math.sin(now * 0.0072) * rx; this.ty = Math.cos(now * 0.0052) * ry; }
        else if (m === 'slow_drift') { this.tx = Math.sin(now * 0.001) * rx * 0.6; this.ty = Math.cos(now * 0.0008) * ry * 0.6; }
        else if (m === 'orbit') { this.tx = Math.cos(now * 0.0032) * rx * 0.8; this.ty = Math.sin(now * 0.0032) * ry * 0.8; }
        else { this.tx = 0; this.ty = 0; }
      }
      const sp = Math.min(0.95, (d.gazeSpeed / 100) * mul(E.speedScale)), k = 1 - Math.pow(1 - sp, dt / 33);
      this.gx += (this.tx - this.gx) * k; this.gy += (this.ty - this.gy) * k;

      // Blink (triangle profile, optional double blink)
      let blink = 0;
      if (symbol && this.phase) blink = this.phase === 2 ? 1 : ek;
      else {
        const allowed = this.autoBlink && (!ghost || ghostActive);
        if (!this.blinking && allowed && now >= this.nextBlink && !(E.noBlink && kk > 0.5)) { this.blinking = true; this.blinkStart = now; }
        if (this.blinking) {
          const t = now - this.blinkStart;
          if (t >= d.blinkDuration) {
            this.blinking = false;
            this.nextBlink = now + (Math.random() * 100 < d.doubleBlinkChance ? 120
              : rand(d.blinkIntervalMin, Math.max(d.blinkIntervalMin, d.blinkIntervalMax)) * mul(E.blinkIntervalScale));
          } else { const h = d.blinkDuration / 2; blink = t < h ? t / h : (d.blinkDuration - t) / h; }
        }
      }

      // Expression
      let gx = this.gx + E.gazeX * kk, gy = this.gy + E.gazeY * kk;
      if (E.scan) gx += ((d.gazeRangeX > 0 ? d.gazeRangeX : 30) * Math.sin((now * TAU) / 2600) - gx) * kk;
      if (E.jitter > 0 && kk > 0) { gx += (Math.random() * 2 - 1) * E.jitter * kk * 2; gy += (Math.random() * 2 - 1) * E.jitter * kk * 2; }
      let up = mixK(d.lidUpper / 100, E.lidUpper);
      const lo = mixK(d.lidLower / 100, E.lidLower);
      if (E.droop > 0) up = Math.min(0.95, up + E.droop * kk * 0.5 * (1 + Math.sin((now * TAU) / 2600)));
      let breathAmt = d.breathing, breathMs = d.breathingPeriod;
      if (m === 'pulse') { breathAmt = Math.max(breathAmt, 30); breathMs = 1200; }
      const breath = this.breathing ? 1 + (breathAmt / 100) * Math.sin((now * TAU) / breathMs) : 1;
      const base = {
        tilt: mixK(d.lidTilt, E.lidTilt), arch: mixK(d.lidUpperArch, E.lidUpperArch), lowArch: mixK(d.lidLowerArch, E.lidLowerArch),
        pupil: breath * mul(E.pupilScale), iris: mul(E.irisScale), tears: E.tears ? kk : 0, blush: E.blush ? kk : 0,
        mood: E.mood * kk, mopen: E.mouthOpen * kk,
      };
      const look = (side) => {
        const u = Math.min(0.95, up + (side < 0 ? E.asymmetry * kk : 0));
        const b = E.wink && side < 0 ? Math.max(blink, kk) : blink;
        return Object.assign({}, base, { upC: u + (1 - u) * b, loC: lo + (1 - lo) * b, blink: b });
      };
      const screamT = this.screamStart === null ? -1 : now - this.screamStart;
      return { now, gx, gy, left: look(1), right: look(-1), symbol, symbolT, emotion: this.emo, screamT };
    }
  }

  /** Static, eyes-open frame for gallery thumbnails. */
  function stillFrame(d, now) {
    const L = { tilt: d.lidTilt, arch: d.lidUpperArch, lowArch: d.lidLowerArch, pupil: 1, iris: 1, tears: 0, blush: 0, mood: 0,
      mopen: 0, upC: d.lidUpper / 100, loC: d.lidLower / 100, blink: 0 };
    return { now: now || 0, gx: 0, gy: 0, left: L, right: L, symbol: 0, symbolT: -1, emotion: -1, screamT: -1 };
  }

  /** Renders a design into a <canvas> (240x240 backing store). */
  function paint(canvas, d, pal, frame, side, opts) {
    const ctx = canvas.getContext('2d');
    if (!canvas._raster) { canvas._raster = new Raster(240, 240); canvas._image = ctx.createImageData(240, 240); }
    const g = canvas._raster;
    renderScene(g, d, pal, frame, side, opts);
    canvas._image.data.set(new Uint8ClampedArray(g.buf.buffer));
    ctx.putImageData(canvas._image, 0, 0);
  }

  return { Raster, Animator, makePalette, renderScene, paint, stillFrame, quantize, seededRandom, hash01, screamAmount, popScale };
});
