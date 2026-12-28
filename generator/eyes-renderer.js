/*
 * ESPHome Eyes Engine - procedural eye renderer for the browser.
 *
 * Draws into a 240x240 RGB565-quantised pixel buffer with the same scanline
 * rules as components/eyes_engine/eye_render.cpp, so the preview matches what
 * the round GC9A01 panels show. Also contains the shared animation model
 * (saccades, blinking, breathing, emotions, hood-mask timing).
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
  function mulberry(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), a | 1) >>> 0;
      t = ((t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t) >>> 0;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashUnit(i) {
    let x = Math.imul(i ^ 0x5bd1, 0x85ebca6b) >>> 0;
    x = (x ^ (x >>> 13)) >>> 0;
    x = Math.imul(x, 0xc2b2ae35) >>> 0;
    x = (x ^ (x >>> 16)) >>> 0;
    return x / 4294967296;
  }

  /** Seeded vein network for one eye: [x0, y0, x1, y1, width]. */
  function growVeins(d, eye) {
    const segs = [];
    const rnd = mulberry(d.veinPattern * 6151 + eye * 92821 + 3);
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
      grow(120 + Math.cos(a) * 117, 120 + Math.sin(a) * 117, start, len, 8, d.veinThickness, 0);
    }
    return segs;
  }

  /** Every colour a frame needs, quantised and packed. */
  function buildPalette(d) {
    const c = (k) => hexRgb(toHex(d[k]));
    const red = d.bloodshot / 100;
    const sclera = lerpRgb(c('scleraColor'), [240, 176, 160], red * 0.45);
    const shadow = lerpRgb(sclera.map((v) => jsRound(v * 0.68)), [122, 13, 13], red);
    const iOut = c('irisOuterColor'), iIn = c('irisInnerColor'), glow = c('pupilGlowColor');
    const raw = {
      sclera: [], iris: [], glow: [], irisBand: [], faceEdge: [], faceGlow: [],
      lid: c('lidColor'), lash: c('lashColor'), limbus: c('limbusColor'), strand: c('strandColor'), pupil: c('pupilColor'),
      glint: c('glintColor'), glintArc: c('glintArcColor'), vein: c('veinColor'), flake: c('flakeColor'),
      symbolBg: c('symbolBackground'), joy: c('symbolJoyColor'), heart: c('symbolHeartColor'), star: c('symbolStarColor'),
      cross: c('symbolKnockoutColor'), dizzy: c('symbolDizzyColor'), tear: c('tearColor'), blush: c('blushColor'),
      face: c('faceColor'), faceEye: c('faceEyeColor'), facePupil: c('facePupilColor'), faceGlint: c('faceGlintColor'),
      faceBrow: c('faceBrowColor'), faceNose: c('faceNoseColor'), faceMouth: c('faceMouthColor'), faceCheek: c('faceCheekColor'),
      faceMarking: c('faceMarkingColor'), halo: c('irisHaloColor'), ring1: c('ringOneColor'), ring2: c('ringTwoColor'),
      dot: c('centreDotColor'), orbit: c('orbitColor'), spiral: c('spiralColor'), scan: c('scanColor'),
      ear: c('faceEarColor'), earIn: c('faceEarInner'), hair: c('faceHairColor'), patch: c('facePatchColor'),
      muzzle: c('faceMuzzleColor'), spot: c('faceSpotColor'), fang: c('faceFangColor'), tongue: c('faceTongueColor'),
      gill: c('faceGillColor'), visor: c('faceVisorColor'), rivet: c('faceRivetColor'), scanline: c('faceScanColor'), hoodLight: [244, 244, 242], hoodDark: [2, 2, 4], black: [0, 0, 0],
    };
    for (let i = 0; i <= SCLERA_STEPS; i++) raw.sclera.push(lerpRgb(shadow, sclera, i / SCLERA_STEPS));
    for (let i = 0; i < IRIS_STEPS; i++) raw.iris.push(lerpRgb(iOut, iIn, i / (IRIS_STEPS - 1)));
    for (let i = 0; i < GLOW_STEPS; i++) raw.glow.push(lerpRgb(iIn, glow, (i + 1) / GLOW_STEPS));
    for (let i = 0; i < IRIS_BANDS; i++) raw.irisBand.push(lerpRgb(iOut, iIn, i / (IRIS_BANDS - 1)));
    for (let i = 0; i <= SCLERA_STEPS; i++) raw.faceEdge.push(lerpRgb(c('faceEdgeColor'), raw.face, i / SCLERA_STEPS));
    for (let i = 0; i < GLOW_STEPS; i++) raw.faceGlow.push(lerpRgb(raw.face, c('faceGlowColor'), (i + 1) / GLOW_STEPS));
    const pal = { veins: [growVeins(d, 0), growVeins(d, 1)] };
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
  function fillHeart(g, x, y, size, col) {
    const r = size * 0.52;
    g.circle(x - trunc(r * 0.9), y - trunc(r * 0.35), trunc(r), col);
    g.circle(x + trunc(r * 0.9), y - trunc(r * 0.35), trunc(r), col);
    g.poly([x - trunc(r * 1.85), y - trunc(r * 0.05), x + trunc(r * 1.85), y - trunc(r * 0.05), x, y + trunc(r * 1.9)], col);
  }
  function fillTear(g, x, y, col) {
    g.circle(x, y, 10, col);
    g.poly([x - 9, y - 4, x + 9, y - 4, x, y - 25], col);
  }
  function fillTriRound(g, cx, cy, R, a0, col) {
    if (R <= 1) return;
    const rc = R * 0.32, Ri = R - rc, v = [];
    for (let k = 0; k < 3; k++) v.push([cx + Math.cos(a0 + k * 2.0944) * Ri, cy + Math.sin(a0 + k * 2.0944) * Ri]);
    g.poly([trunc(v[0][0]), trunc(v[0][1]), trunc(v[1][0]), trunc(v[1][1]), trunc(v[2][0]), trunc(v[2][1])], col);
    for (let k = 0; k < 3; k++) g.thick(v[k][0], v[k][1], v[(k + 1) % 3][0], v[(k + 1) % 3][1], rc, col);
  }
  function fillOvalTilted(g, cx, cy, rx, ry, a, col) {
    const ca = Math.cos(a), sa = Math.sin(a), pts = [];
    for (let k = 0; k <= 24; k++) {
      const t = k * 0.2618, x = Math.cos(t) * rx, y = Math.sin(t) * ry;
      pts.push(cx + trunc(x * ca - y * sa), cy + trunc(x * sa + y * ca));
    }
    g.poly(pts, col);
  }
  function fillPinwheel(g, cx, cy, R, a0, twist, colA, colB) {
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
  function fillFlake(g, x, y, R, a0, col) {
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
  function fillStar(g, cx, cy, R, inner, a0, col) {
    const ri = R * inner;
    for (let i = 0; i < 10; i++) {
      const a1 = a0 + i * 0.6283, a2 = a1 + 0.6283, r1 = i % 2 ? ri : R, r2 = i % 2 ? R : ri;
      g.poly([trunc(cx), trunc(cy), trunc(cx + Math.cos(a1) * r1), trunc(cy + Math.sin(a1) * r1),
        trunc(cx + Math.cos(a2) * r2), trunc(cy + Math.sin(a2) * r2)], col);
    }
  }
  function fillGlintArc(g, cx, cy, d, col) {
    if (d.glintArcWidth <= 0) return;
    const r0 = Math.max(0, trunc(d.glintArcRadius - d.glintArcWidth / 2)), r1 = trunc(d.glintArcRadius + d.glintArcWidth / 2);
    const a0 = d.glintArcStart * DEG, a1 = (d.glintArcStart + d.glintArcSpan) * DEG;
    const n = Math.max(8, Math.ceil(d.glintArcSpan / 4)), pts = [];
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); }
    for (let i = n; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / n; pts.push(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); }
    g.poly(pts, col);
    const cr = trunc(d.glintArcWidth / 2);
    g.circle(cx + trunc(Math.cos(a0) * d.glintArcRadius), cy + trunc(Math.sin(a0) * d.glintArcRadius), cr, col);
    g.circle(cx + trunc(Math.cos(a1) * d.glintArcRadius), cy + trunc(Math.sin(a1) * d.glintArcRadius), cr, col);
  }
  function paintFlurry(g, d, pal, side, now) {
    const eye = side > 0 ? 0 : 1, secs = now / 1000;
    for (let i = 0; i < d.flakeCount; i++) {
      const id = i * 4 + eye * 1000, speed = 0.6 + 0.8 * hashUnit(id + 2);
      const y = ((hashUnit(id + 1) * 260 + d.flakeSpeed * speed * secs) % 260) - 10;
      const x = hashUnit(id) * 240 + 6 * Math.sin(now / 700 + hashUnit(id + 3) * TAU);
      g.circle(trunc(x), trunc(y), Math.max(1, jsRound(d.flakeSize * speed)), pal.flake);
    }
  }

  /** Iris colours cycling through the hues (outer ring darker). */
  function hueIris(d, now) {
    const h = (((now % 360000) / 1000) * d.irisHueSpeed) % 360, x = 1 - Math.abs(((h / 60) % 2) - 1), seg = Math.floor(h / 60);
    const rgb = [[1, x, 0], [x, 1, 0], [0, 1, x], [0, x, 1], [x, 0, 1], [1, 0, x]][seg % 6].map((v) => jsRound((0.15 + 0.85 * v) * 255));
    const outer = rgb.map((v) => jsRound(v * 0.42)), out = [];
    for (let i = 0; i < IRIS_STEPS; i++) out.push(pack(quantize(lerpRgb(outer, rgb, i / (IRIS_STEPS - 1)))));
    return out;
  }
  /** Rings, centre dot, orbiting dots, spiral dashes and scanner bar. */
  function paintAccents(g, d, pal, ix, iy, irR, now, side) {
    const t = (now % 360000) / 1000;
    if (d.spiralDashes > 0) {
      const a0 = side * d.spiralSpin * t * DEG;
      for (let i = 0; i < d.spiralDashes; i++) {
        const a = a0 + i * 0.52, r1 = irR * (0.2 + i * 0.05), r2 = r1 + 10;
        g.thick(ix + Math.cos(a) * r1, iy + Math.sin(a) * r1, ix + Math.cos(a + 0.3) * r2, iy + Math.sin(a + 0.3) * r2, 1.5, pal.spiral);
      }
    }
    const rings = [[d.ringOneSize, d.ringOneWidth, pal.ring1], [d.ringTwoSize, d.ringTwoWidth, pal.ring2]];
    for (const [size, w, col] of rings) {
      if (size <= 0) continue;
      const whole = +d.ringAnchor === 1, R = trunc(((whole ? 119 : irR) * size) / 100);
      g.ring(whole ? 120 : ix, whole ? 120 : iy, R + Math.ceil(w / 2), R - Math.floor(w / 2), col);
    }
    if (d.centreDot > 0) g.circle(ix, iy, trunc(d.centreDot), pal.dot);
    if (d.orbitCount > 0) {
      const a0 = side * d.orbitSpin * t * DEG, R = (irR * d.orbitDistance) / 100;
      for (let k = 0; k < d.orbitCount; k++) {
        const a = a0 + (k * TAU) / d.orbitCount;
        g.circle(ix + trunc(Math.cos(a) * R), iy + trunc(Math.sin(a) * R), trunc(d.orbitSize), pal.orbit);
      }
    }
    if (d.scanWidth > 0) {
      const period = trunc(d.scanPeriod), hw = trunc(Math.max(0, irR - 5));
      const y = iy + trunc(Math.sin((TAU * (now % period)) / period) * (irR - 8));
      g.rect(ix - hw, y - trunc(d.scanWidth / 2), 2 * hw, d.scanWidth, pal.scan);
    }
  }

  // ---------------------------------------------------------------- eye
  /** One procedural eye. side: +1 left / single, -1 right. */
  function paintEye(g, d, pal, gx, gy, side, L, now, single) {
    const veins = pal.veins[side > 0 ? 0 : 1];
    const spin = side * d.pupilSpin * ((now % 360000) / 1000) * DEG;
    const R0 = 119 - trunc(d.eyeRim);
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
    const irisCols = d.irisHueSpeed > 0 ? hueIris(d, now) : pal.iris, squash = d.irisSquash / 100;
    if (d.irisHalo > 0) g.circle(qx, qy, trunc(irR + d.irisHalo), pal.halo);
    if (+d.irisOutline === 1) {
      const rot = (90 + side * d.irisTriangleRotate) * DEG;
      if (d.limbusWidth > 0) fillTriRound(g, qx, qy, irR, rot, pal.limbus);
      for (let i = 0; i < IRIS_STEPS; i++) fillTriRound(g, qx, qy, ringR(i), rot, irisCols[i]);
    } else if (+d.irisOutline === 2) {
      const k = d.irisOvalWidth / 100;
      if (d.limbusWidth > 0) g.ellipse(qx, qy, Math.max(1, trunc(irR * k)), Math.max(1, trunc(irR)), pal.limbus);
      for (let i = 0; i < IRIS_STEPS; i++) g.ellipse(qx, qy, Math.max(1, trunc(ringR(i) * k)), Math.max(1, trunc(ringR(i))), irisCols[i]);
    } else if (+d.irisOutline === 3) {
      if (d.limbusWidth > 0) fillHeart(g, qx, qy, irR, pal.limbus);
      for (let i = 0; i < IRIS_STEPS; i++) fillHeart(g, qx, qy, ringR(i), irisCols[i]);
    } else if (squash !== 1 && +d.irisFill !== 1 && +d.irisGradient !== 1) {
      if (d.limbusWidth > 0) g.ellipse(qx, qy, Math.max(1, trunc(irR)), Math.max(1, trunc(irR * squash)), pal.limbus);
      for (let i = 0; i < IRIS_STEPS; i++) g.ellipse(qx, qy, Math.max(1, trunc(ringR(i))), Math.max(1, trunc(ringR(i) * squash)), irisCols[i]);
    } else {
      if (d.limbusWidth > 0) g.circle(qx, qy, trunc(irR), pal.limbus);
      if (+d.irisFill === 1) {
        fillPinwheel(g, qx, qy, rin, spin, side * 2.2, irisCols[0], irisCols[IRIS_STEPS - 1]);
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
          g.ring(qx, qy, outer, inner, irisCols[i]);
          outer = inner;
        }
        g.circle(qx, qy, outer, irisCols[IRIS_STEPS - 1]);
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
    const shape = +d.pupilForm, px = ix + trunc(os * d.pupilOffsetX), py = iy + trunc(d.pupilOffsetY);
    switch (shape) {
      case 0:
        if (squash !== 1) g.ellipse(px, py, Math.max(1, trunc(pr)), Math.max(1, trunc(pr * squash)), pal.pupil);
        else g.circle(px, py, trunc(pr), pal.pupil);
        break;
      case 1: fillOvalTilted(g, px, py, Math.max(1, (pr * d.pupilSlitWidth) / 100), Math.max(1, pr), side * d.pupilSlitTilt * DEG, pal.pupil); break;
      case 2: fillHeart(g, ix, iy, pr, pal.pupil); break;
      case 3: g.circle(ix, iy, trunc(pr), pal.pupil); g.circle(ix, iy, trunc(pr * 0.55), irisCols[IRIS_STEPS - 1]); break;
      case 4: g.ellipse(ix, iy, Math.max(1, trunc(pr)), Math.max(1, trunc((pr * d.pupilSlitWidth) / 100)), pal.pupil); break;
      case 5: fillFlake(g, px, py, pr, spin, pal.pupil); break;
      default: fillStar(g, px, py, pr, 0.45, spin - Math.PI / 2, pal.pupil); break;
    }
    paintAccents(g, d, pal, ix, iy, irR, now, side);
    fillGlintArc(g, ix, iy, d, pal.glintArc);
    const sx = +d.glintMirror === 1 ? side * d.glintX : d.glintX;
    g.circle(ix + sx, iy + d.glintY, d.glintLarge, pal.glint);
    g.circle(ix - trunc(sx * 0.9), iy - trunc(d.glintY * 0.8), d.glintMedium, pal.glint);
    g.circle(ix + trunc(sx * 0.17), iy + trunc(d.glintY * 1.65), d.glintSmall, pal.glint);
    if (d.flakeCount > 0) paintFlurry(g, d, pal, side, now);

    // Lids: parabolic curves that meet at y = 140 when closed.
    const MEET = 140, tilt = L.tilt * side * (1 - L.blink), follow = d.lidFollowGaze / 100;
    const tiltAt = (dx) => (single ? tilt * (0.6 - Math.abs(dx)) : tilt * dx);
    const top0 = -L.arch - Math.abs(L.tilt) - 12 - d.lashWidth;
    const ub = top0 + (MEET - top0) * L.upperShut + gy * follow;
    const bot0 = 252 + Math.max(0, L.lowerArch);
    const lb = bot0 + (MEET - bot0) * L.lowerShut + gy * follow * 0.5;
    const upperAt = (x) => { const dx = (x - 120) / 120; return ub + L.arch * dx * dx + tiltAt(dx); };
    const lowerAt = (x) => { const dx = (x - 120) / 120; return lb - L.lowerArch * dx * dx; };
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
        fillTear(g, tx, trunc(y0 + ph * (250 - y0)), pal.tear);
      }
    }
  }

  // ---------------------------------------------------------------- face
  function faceOutlinePoint(shape, k) {
    const t = k * 0.2618;
    let x = Math.cos(t), y = Math.sin(t);
    if (shape === 1) { if (y < 0) x *= 1 + 0.6 * y; }
    else if (shape === 2) { const r = 0.5 / Math.cos(((t + 1.5708) % 2.0944) - 1.0472); x *= r; y *= r; }
    else if (shape === 3) { const m = Math.max(Math.abs(x), Math.abs(y)); x /= m; y /= m; }
    else if (shape === 4) y = Math.max(y, -0.2);
    return [x, y];
  }
  function fillFaceEye(g, cx, cy, shape, rx, ry, a, col) {
    const ca = Math.cos(a), sa = Math.sin(a), pts = [];
    for (let k = 0; k <= 24; k++) {
      const [ex, ey] = faceOutlinePoint(shape, k), x = ex * rx, y = ey * ry;
      pts.push(cx + trunc(x * ca - y * sa), cy + trunc(x * sa + y * ca));
    }
    g.poly(pts, col);
  }
  const clampAbs = (v, m) => Math.max(-m, Math.min(m, v));

  const HOOD_OUTLINE = [124, 28, 135, 29, 145, 32, 154, 38, 161, 46, 166, 55, 168, 66, 172, 76, 177, 85, 182, 95, 186, 105, 184, 115,
    177, 123, 167, 126, 157, 127, 154, 138, 154, 148, 152, 159, 148, 169, 145, 179, 141, 189, 138, 200, 136, 210, 132, 220,
    126, 229, 116, 231, 109, 223, 105, 213, 102, 202, 100, 192, 96, 182, 93, 172, 89, 162, 87, 151, 86, 140, 84, 130,
    76, 126, 65, 125, 57, 118, 54, 108, 57, 97, 61, 88, 66, 78, 71, 68, 73, 58, 77, 48, 84, 40, 93, 33,
    103, 29, 113, 28];
  const HOOD_EYE = [102, 68, 96, 69, 92, 73, 88, 78, 85, 83, 81, 89, 77, 93, 74, 99, 76, 105, 81, 109, 87, 109, 93, 107,
    98, 103, 102, 98, 105, 93, 108, 87, 110, 81, 111, 75, 108, 70];
  const HOOD_MOUTH = [114, 127, 124, 127, 133, 131, 136, 140, 136, 150, 135, 160, 133, 170, 130, 180, 128, 190, 125, 199, 121, 208, 116, 202,
    113, 192, 110, 182, 108, 173, 106, 163, 104, 153, 104, 143, 106, 133];
  const SCREAM_SPAN = 1740;
  const smooth = (x) => x * x * (3 - 2 * x);
  /** Mouth stretch over the silent-scream timeline (inhale, open, hold, release). */
  function screamCurve(t) {
    if (!(t >= 0) || t >= SCREAM_SPAN) return 0;
    if (t < 300) return -0.3 * smooth(t / 300);
    if (t < 470) return -0.3 + 1.3 * smooth((t - 300) / 170);
    if (t < 860) return 1;
    return 1 - smooth((t - 860) / 880);
  }

  function paintHood(g, d, pal, gx, gy, L1, L2, now, screamT) {
    g.rect(0, 0, 240, 240, pal.black);
    const active = +d.maskAnim === 1;
    const ox = active ? trunc(gx * 0.62) : 0;
    const oy = d.maskOffsetY + (active && gy < 0 ? trunc(gy * 0.3) : 0);
    const mask = [];
    for (let i = 0; i < HOOD_OUTLINE.length; i += 2) mask.push(HOOD_OUTLINE[i] + ox, HOOD_OUTLINE[i + 1] + oy);
    g.poly(mask, pal.hoodLight);
    for (const side of [-1, 1]) {
      const L = side < 0 ? L1 : L2, k = Math.max(0.12, 1 - L.blink), cy = 91, pts = [];
      for (let i = 0; i < HOOD_EYE.length; i += 2) {
        const x = HOOD_EYE[i], y = HOOD_EYE[i + 1];
        pts.push((side < 0 ? x : 240 - x) + ox, cy + (y - cy) * k + oy);
      }
      g.poly(pts, pal.hoodDark);
    }
    g.tri(111 + ox, 111 + oy, 129 + ox, 111 + oy, 120 + ox, 124 + oy, pal.hoodDark);
    const mode = active ? +d.maskMouth : 0;
    const pulse = mode === 1 ? 0.5 - 0.5 * Math.cos((TAU * (now % 4000)) / 4000) : 0;
    const scream = mode === 2 ? screamCurve(screamT) : 0;
    const mouth = [];
    for (let i = 0; i < HOOD_MOUTH.length; i += 2) {
      const x = HOOD_MOUTH[i], y = HOOD_MOUTH[i + 1];
      const width = 1 + pulse * 0.08 + scream * 0.55 * Math.min(1, (208 - y) / 60);
      mouth.push(120 + (x - 120) * width + ox, 127 + (y - 127) * (1 + pulse * 0.22) + oy);
    }
    g.poly(mouth, pal.hoodDark);
  }

  const SPOTS = [-70, -42, 8, 74, -50, 7, -92, 6, 6, 94, -4, 7, -38, -82, 5, 44, -84, 6, -62, 58, 5, 68, 56, 5, 0, -96, 6,
    -100, -26, 4, 102, -30, 4, 22, 88, 4];
  function paintEars(g, d, pal, mx, oy) {
    const type = +d.faceEars, s = d.faceEarSize;
    if (!type) return;
    for (const sg of [-1, 1]) {
      const ex = mx + sg * 60, ey = 50 + oy;
      if (type === 1) {
        g.tri(ex - s * 0.75, ey + s * 0.5, ex + s * 0.75, ey + s * 0.5, ex + sg * s * 0.3, ey - s * 1.05, pal.ear);
        g.tri(ex - s * 0.4, ey + s * 0.35, ex + s * 0.4, ey + s * 0.35, ex + sg * s * 0.17, ey - s * 0.55, pal.earIn);
      } else if (type === 2) {
        g.circle(trunc(ex + sg * 4), trunc(ey - s * 0.2), trunc(s * 0.8), pal.ear);
        g.circle(trunc(ex + sg * 4), trunc(ey - s * 0.2), trunc(s * 0.45), pal.earIn);
      } else if (type === 3) {
        fillOvalTilted(g, ex - sg * 6, ey - s * 0.55, s * 0.4, s * 1.15, sg * 0.18, pal.ear);
        fillOvalTilted(g, ex - sg * 6, ey - s * 0.45, s * 0.2, s * 0.85, sg * 0.18, pal.earIn);
      } else if (type === 4) {
        fillOvalTilted(g, mx + sg * 92, 96 + oy, s * 0.5, s * 1.1, -sg * 0.35, pal.ear);
        fillOvalTilted(g, mx + sg * 90, 100 + oy, s * 0.28, s * 0.8, -sg * 0.35, pal.earIn);
      } else if (type === 5) {
        g.tri(ex - s * 0.4, ey + s * 0.35, ex + s * 0.4, ey + s * 0.35, ex + sg * s * 0.45, ey - s * 1.1, pal.ear);
        g.tri(ex - s * 0.12, ey + s * 0.3, ex + s * 0.22, ey + s * 0.3, ex + sg * s * 0.4, ey - s * 0.9, pal.earIn);
      } else {
        g.tri(ex - s * 0.55, ey + s * 0.45, ex + s * 0.35, ey + s * 0.45, ex + sg * s * 0.75, ey - s * 0.85, pal.ear);
        g.tri(ex - s * 0.2, ey + s * 0.4, ex + s * 0.25, ey + s * 0.4, ex + sg * s * 0.55, ey - s * 0.45, pal.earIn);
      }
    }
  }
  function paintHair(g, d, pal, oy) {
    const type = +d.faceHair, h = d.faceHairDepth;
    if (type === 1) {
      g.poly([0, 0, 240, 0, 240, h * 0.9 + oy, 175, h * 0.55 + oy, 120, h * 1.25 + oy, 65, h * 0.55 + oy, 0, h * 0.9 + oy], pal.hair);
    } else if (type === 2) {
      const pts = [0, 0, 240, 0];
      for (let x = 240; x >= 0; x -= 20) pts.push(x, h + oy + ((x / 20) % 2 ? 9 : 0));
      g.poly(pts, pal.hair);
    }
  }

  function paintFace(g, d, pal, gx, gy, L1, L2, now, screamT) {
    if (+d.maskStyle === 1) { paintHood(g, d, pal, gx, gy, L1, L2, now, screamT); return; }
    g.outside(120, 120, 119, pal.lid);
    let prev = 119;
    for (let i = 1; i <= SCLERA_STEPS; i++) {
      const r = 119 - trunc((d.faceEdge * i) / SCLERA_STEPS);
      g.ring(120, 120, prev, r, pal.faceEdge[i - 1]);
      prev = r;
    }
    g.circle(120, 120, prev, pal.faceEdge[SCLERA_STEPS]);
    const ox = trunc(gx * 0.25), oy = trunc(gy * 0.25), mx = 120 + ox, eyeY = 120 + d.faceEyeY + oy, mark = +d.faceMarking;
    paintEars(g, d, pal, mx, oy);
    paintHair(g, d, pal, oy);
    for (let i = 0; i < Math.min(12, d.faceSpots); i++) g.circle(mx + SPOTS[3 * i], 120 + SPOTS[3 * i + 1] + oy, SPOTS[3 * i + 2], pal.spot);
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
    if (d.facePatch > 0) for (const s of [-1, 1]) {
      g.ellipse(trunc(mx - s * d.faceEyeSpacing), trunc(eyeY), Math.max(1, trunc(d.faceEyeWidth + d.facePatch)), Math.max(1, trunc(d.faceEyeHeight + d.facePatch)), pal.patch);
    }
    const cheek = L1.blush > 0.3 ? Math.max(16, d.faceCheek) : d.faceCheek;
    if (cheek > 0) for (const s of [-1, 1]) {
      g.ellipse(trunc(mx + s * (d.faceEyeSpacing + 20)), trunc(eyeY + d.faceEyeHeight + 12), Math.max(1, trunc(cheek)), Math.max(1, trunc(cheek * 0.6)), pal.faceCheek);
    }
    if (d.faceMuzzle > 0) {
      g.ellipse(mx, trunc(120 + d.faceNoseY + oy + d.faceMuzzle * 0.45), Math.max(1, trunc(d.faceMuzzle * 1.15)), Math.max(1, trunc(d.faceMuzzle * 0.82)), pal.muzzle);
    }
    if (d.faceGills > 0) for (const s of [-1, 1]) for (let j = 0; j < 3; j++) {
      const x0 = mx + s * 74, y0 = 86 + j * 22 + oy, len = d.faceGills * (j === 1 ? 1 : 0.8);
      const x1 = x0 + s * len, y1 = y0 - len * 0.45 + (j - 1) * 6;
      g.thick(x0, y0, x1, y1, 4, pal.gill);
      g.circle(trunc(x1), trunc(y1), 6, pal.gill);
    }
    if (d.faceVisor > 0) {
      const h = d.faceVisor;
      g.rect(28 + ox, eyeY - h / 2, 184, h, pal.visor);
      g.circle(28 + ox, trunc(eyeY), trunc(h / 2), pal.visor);
      g.circle(212 + ox, trunc(eyeY), trunc(h / 2), pal.visor);
    }
    for (let i = 0; i < 2; i++) {
      const L = i ? L2 : L1, side = i ? -1 : 1, shape = +d.faceEyeShape;
      const closed = Math.max(L.blink, 0.4 * (L.upperShut + L.lowerShut)), k = Math.max(0.07, 1 - closed);
      const cx = mx - side * d.faceEyeSpacing, cy = trunc(eyeY);
      const rx = d.faceEyeWidth * L.iris, ry = Math.max(2, d.faceEyeHeight * L.iris * k), a = side * d.faceEyeTilt * DEG;
      if (d.faceGlow > 0) for (let j = 0; j < GLOW_STEPS; j++) {
        const gl = d.faceGlow * L.pupil * (1 - j / GLOW_STEPS);
        fillFaceEye(g, cx, cy, shape, rx + gl, ry + gl * k, a, pal.faceGlow[j]);
      }
      fillFaceEye(g, cx, cy, shape, rx, ry, a, pal.faceEye);
      if (k > 0.3) {
        let px = cx, py = cy, qx = rx, qy = ry;
        if (d.facePupil > 0) {
          const pr = Math.min(d.facePupil * L.pupil, ry * 0.9);
          px = cx + trunc(clampAbs(gx * 0.4, Math.max(0, rx - pr - 1)));
          py = cy + trunc(clampAbs(gy * 0.4, Math.max(0, ry - pr - 1)));
          g.circle(px, py, trunc(pr), pal.facePupil);
          qx = qy = pr;
        }
        if (d.faceGlint > 0) {
          g.circle(px - trunc(qx * 0.35), py - trunc(qy * 0.4), trunc(d.faceGlint * k), pal.faceGlint);
          g.circle(px + trunc(qx * 0.35), py + trunc(qy * 0.4), trunc(d.faceGlint * 0.45 * k), pal.faceGlint);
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
        fillTear(g, trunc(cx - side * rx * 0.4), trunc(cy + ry + 14 + ph * (240 - cy - ry)), pal.tear);
      }
    }
    const ns = d.faceNoseSize, ny = 120 + d.faceNoseY + oy, nose = +d.faceNose;
    if (nose === 1) g.tri(mx - ns, ny - ns * 0.6, mx + ns, ny - ns * 0.6, mx, ny + ns * 0.8, pal.faceNose);
    else if (nose === 2) g.tri(mx - ns, ny + ns * 0.7, mx + ns, ny + ns * 0.7, mx, ny - ns, pal.faceNose);
    else if (nose === 3) { g.circle(mx, trunc(ny), trunc(ns * 0.7), pal.faceNose); g.tri(mx, ny - ns * 0.7, mx, ny + ns * 0.7, mx + ns * 3.4, ny + ns * 0.6, pal.faceNose); }
    else if (nose === 4) g.ellipse(mx, trunc(ny), Math.max(1, trunc(ns)), Math.max(1, trunc(ns * 0.7)), pal.faceNose);
    else if (nose === 5) g.tri(mx - ns * 0.8, ny - ns * 0.5, mx + ns * 0.8, ny - ns * 0.5, mx, ny + ns * 1.4, pal.faceNose);
    else if (nose === 6) {
      g.ellipse(mx, trunc(ny), Math.max(1, trunc(ns)), Math.max(1, trunc(ns * 0.72)), pal.faceNose);
      g.circle(mx - trunc(ns * 0.35), trunc(ny - ns * 0.3), Math.max(1, trunc(ns * 0.28)), pal.faceGlint);
    }

    const mouth = +d.faceMouth, my = 120 + d.faceMouthY + oy, w = d.faceMouthWidth, h = d.faceMouthHeight;
    const curve = d.faceMouthCurve + L1.mood * 16, r = d.faceMouthThickness / 2, col = pal.faceMouth;
    const cv = (t) => my + curve * (0.5 - t * t);
    const oval = (x, y, rx, ry) => g.ellipse(trunc(x), trunc(y), Math.max(1, trunc(rx)), Math.max(1, trunc(ry)), col);
    const curveLine = () => { for (let j = 0; j < 8; j++) { const t0 = j / 4 - 1, t1 = (j + 1) / 4 - 1; g.thick(mx + t0 * w, cv(t0), mx + t1 * w, cv(t1), r, col); } };
    if (d.faceTongue > 0) {
      const tw = d.faceTongue;
      g.ellipse(trunc(mx + w * 0.12), trunc(cv(0) + tw * 0.45), Math.max(1, trunc(tw * 0.62)), Math.max(1, trunc(tw * 0.6)), pal.tongue);
    }
    if (mouth === 1) { if (L1.jaw > 0.3) oval(mx, my, w * 0.45, 18 * L1.jaw); else curveLine(); }
    else if (mouth === 2) oval(mx, my, w, h * (1 + 0.5 * L1.jaw));
    else if (mouth === 3) {
      for (let j = 0; j < 8; j++) {
        const t0 = j / 4 - 1, t1 = (j + 1) / 4 - 1, z = (h / 2) * (1 + L1.jaw);
        g.thick(mx + t0 * w, cv(t0) + (j % 2 ? z : -z), mx + t1 * w, cv(t1) + (j % 2 ? -z : z), r, col);
      }
    } else if (mouth === 4) {
      curveLine();
      for (let j = 0; j < 7; j++) { const t = (j - 3) / 3.5; g.thick(mx + t * w, cv(t) - h / 2, mx + t * w, cv(t) + h / 2, r * 0.8, col); }
    } else if (mouth === 5) {
      const hh = h * (1 + 0.5 * L1.jaw), pts = [];
      for (let j = 0; j <= 16; j++) { const t = j / 8 - 1; pts.push(mx + t * w, cv(t)); }
      for (let j = 16; j >= 0; j--) { const t = j / 8 - 1; pts.push(mx + t * w, cv(t) + hh * (1 - t * t)); }
      g.poly(pts, col);
      for (let j = 0; j < d.faceTeeth; j++) {
        const t = ((j + 0.5) / d.faceTeeth) * 1.5 - 0.75, tw = (w * 0.55) / d.faceTeeth, y = cv(t);
        g.tri(mx + t * w - tw, y - 3, mx + t * w + tw, y - 3, mx + t * w, y + hh * 0.5, pal.face);
      }
    } else if (mouth === 6) {
      for (let j = 0; j < 7; j++) { const t = (j - 3) / 3; g.circle(trunc(mx + t * w), trunc(cv(t)), trunc(r), col); }
    } else if (mouth === 7) {
      const W = [-1, -0.2, -0.5, 0.5, 0, -0.05, 0.5, 0.5, 1, -0.2];
      for (let j = 0; j < 4; j++) g.thick(mx + W[2 * j] * w, cv(W[2 * j]) + W[2 * j + 1] * h, mx + W[2 * j + 2] * w, cv(W[2 * j + 2]) + W[2 * j + 3] * h, r, col);
      if (L1.jaw > 0.3) oval(mx, cv(0) + h * 0.7, w * 0.3, 14 * L1.jaw);
    } else if (mouth === 8) {
      const b = Math.max(3, trunc(w / 3.5));
      for (let j = -3; j <= 3; j++) { const y = trunc(cv(j / 3) / b) * b; g.rect(mx + j * b - trunc(b / 2), y - trunc(b / 2), b, b, col); }
      if (L1.jaw > 0.3) g.rect(mx - trunc(b * 1.5), trunc(cv(0) / b) * b + trunc(b / 2), b * 3, b * (1 + trunc(L1.jaw * 2)), col);
    } else if (mouth === 9) {
      const hh = h * (1 + 0.5 * L1.jaw), x0 = mx - w, y0 = my - hh / 2, bars = Math.max(3, d.faceTeeth || 5), gap = (2 * w) / (bars + 1);
      g.rect(x0, y0, 2 * w, hh, col);
      for (let j = 1; j <= bars; j++) g.rect(trunc(x0 + j * gap) - 1, y0 + 3, 3, hh - 6, pal.lid);
    }
    const fang = +d.faceFangs, fs = d.faceFangSize;
    if (fang === 1) for (const s of [-1, 1]) { const x = mx + s * w * 0.38, y = cv(s * 0.38); g.tri(x - fs * 0.5, y - 1, x + fs * 0.5, y - 1, x, y + fs * 1.3, pal.fang); }
    else if (fang === 2) { const y = cv(0); g.rect(mx - fs, y - 1, fs - 1, fs * 1.3, pal.fang); g.rect(mx + 1, y - 1, fs - 1, fs * 1.3, pal.fang); }
    else if (fang === 3) for (const s of [-1, 1]) { const x = mx + s * w * 0.62, y = cv(s * 0.62) + 3; g.tri(x - fs * 0.5, y, x + fs * 0.5, y, x + s * fs * 0.15, y - fs * 1.5, pal.fang); }
    if (d.faceRivets > 0) {
      const R = 119 - Math.max(7, d.faceEdge * 0.5);
      for (let k = 0; k < d.faceRivets; k++) { const a = (k * TAU) / d.faceRivets + 0.4; g.circle(120 + trunc(Math.cos(a) * R), 120 + trunc(Math.sin(a) * R), 4, pal.rivet); }
    }
    if (d.faceScanlines > 0) {
      const st = trunc(d.faceScanlines) + 1;
      for (let y = Math.floor(now / 60) % st; y < 240; y += st) {
        const dy = y + 0.5 - 120, hw = trunc(Math.sqrt(Math.max(0, 119 * 119 - dy * dy)));
        g.rect(120 - hw, y, 2 * hw, 1, pal.scanline);
      }
    }
    if (d.flakeCount > 0) paintFlurry(g, d, pal, 1, now);
  }

  // ---------------------------------------------------------------- symbols
  /** Ease-out-back pop over the first 160 ms. */
  function popEase(t) {
    if (t >= 160) return 1;
    const x = t / 160 - 1;
    return 0.55 + 0.45 * (1 + 2.70158 * x * x * x + 1.70158 * x * x);
  }
  function paintGlyph(g, d, pal, side, t, symbol) {
    g.outside(120, 120, 119, pal.lid);
    g.circle(120, 120, 119, pal.symbolBg);
    const sc = popEase(t) * (1 + (d.symbolPulse / 100) * Math.sin((TAU * t) / d.symbolPulsePeriod));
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
      fillHeart(g, trunc(cx), trunc(cy), d.symbolSize * 0.72 * sc, pal.heart);
    } else if (symbol === 3) {
      const R = d.symbolSize * 0.8 * sc;
      fillStar(g, cx, cy, R, 0.5, rot + side * t * 0.0015 - Math.PI / 2, pal.star);
    } else if (symbol === 4) {
      const h = d.symbolSize * 0.42 * sc, a1 = at(-h, -h), a2 = at(h, h), b1 = at(-h, h), b2 = at(h, -h);
      g.thick(a1[0], a1[1], a2[0], a2[1], r, pal.cross);
      g.thick(b1[0], b1[1], b2[0], b2[1], r, pal.cross);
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
    if (frame.symbolT >= 0) paintGlyph(g, d, pal, side, frame.symbolT, frame.symbol);
    else if (face) paintFace(g, d, pal, frame.gx, frame.gy, frame.left, frame.right, frame.now, frame.screamT);
    else paintEye(g, d, pal, frame.gx, frame.gy, side, side > 0 ? frame.left : frame.right, frame.now, single);
  }

  // ---------------------------------------------------------------- animation
  const rand = (a, b) => a + Math.random() * (b - a);

  /**
   * Shared animation state: saccades with frame-rate independent easing,
   * blinking with double blinks, breathing, the emotion state machine and the
   * Hood-mask scream timer.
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
      Object.assign(this, { gx: 0, gy: 0, tx: 0, ty: 0, saccadeAt: now, blinkAt: now + 1500, blinking: false, blinkT0: 0, last: 0,
        emo: -1, phase: 0, phaseT0: 0, hold: 0, holdForever: false, emotionAt: now + 5000, seq: -1, rangeMul: 1, pauseMul: 1,
        screamT0: null, screamAt: now + 3000 });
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
    chooseTarget(now, d) {
      const rx = d.gazeRangeX * this.rangeMul, ry = d.gazeRangeY * this.rangeMul;
      if (Math.random() * 100 < d.centreChance) { this.tx = 0; this.ty = 0; }
      else {
        let x = rand(-rx, rx), y = rand(-ry, ry);
        const e = (rx ? (x / rx) ** 2 : 0) + (ry ? (y / ry) ** 2 : 0);
        if (e > 1) { x /= Math.sqrt(e); y /= Math.sqrt(e); }
        this.tx = x; this.ty = y;
      }
      this.saccadeAt = now + rand(d.saccadePauseMin, Math.max(d.saccadePauseMin, d.saccadePauseMax)) * this.pauseMul;
    }
    /** Advances the state to time now (ms) and returns everything a render needs. */
    frame(now, d, opts) {
      opts = opts || {};
      const dt = this.last ? Math.min(100, now - this.last) : 16;
      this.last = now;
      const hood = +d.layout === 1 && +d.maskStyle === 1;
      const hoodActive = hood && +d.maskAnim === 1;
      const autoEmotions = opts.autoEmotions !== undefined ? opts.autoEmotions : +d.emotionMode > 0;

      if (this.phase === 0 && autoEmotions && now >= this.emotionAt) {
        const i = this.pick(d);
        if (i >= 0) this.startEmotion(i, now, d, false); else this.emotionAt = now + 2000;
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
            this.emotionAt = now + rand(d.emotionPauseMin, Math.max(d.emotionPauseMin, d.emotionPauseMax)) * 1000;
            this.blinkAt = now + rand(d.blinkIntervalMin, Math.max(d.blinkIntervalMin, d.blinkIntervalMax));
          }
        }
      }
      const symbol = E.symbol, kk = symbol ? 0 : smooth(ek);
      const mixK = (b, v) => (v == null ? b : b + (v - b) * kk), mul = (v) => 1 + (v - 1) * kk;

      // Gaze
      this.rangeMul = mul(E.rangeScale); this.pauseMul = mul(E.pauseScale);
      if (hoodActive && +d.maskMouth === 2 && !this.drag && now >= this.screamAt && Math.abs(this.gx) > 10 &&
          Math.abs(this.tx - this.gx) < 1 && Math.abs(this.ty - this.gy) < 1) {
        this.screamT0 = now; this.screamAt = now + 7000;
        this.tx = this.gx; this.ty = this.gy; this.saccadeAt = now + SCREAM_SPAN;
      }
      const m = this.motion, rx = d.gazeRangeX || 30, ry = d.gazeRangeY || 20;
      if (!this.drag && m !== 'manual') {
        if (m === 'wander' || m === 'pulse' || hoodActive) { if ((this.randomGaze || hoodActive) && now >= this.saccadeAt) this.chooseTarget(now, d); }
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
        const allowed = this.autoBlink && (!hood || hoodActive);
        if (!this.blinking && allowed && now >= this.blinkAt && !(E.holdBlink && kk > 0.5)) { this.blinking = true; this.blinkT0 = now; }
        if (this.blinking) {
          const t = now - this.blinkT0;
          if (t >= d.blinkDuration) {
            this.blinking = false;
            this.blinkAt = now + (Math.random() * 100 < d.doubleBlinkChance ? 120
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
      let breathAmt = d.breathing, breathPeriod = d.breathingPeriod;
      if (m === 'pulse') { breathAmt = Math.max(breathAmt, 30); breathPeriod = 1200; }
      const breath = this.breathing ? 1 + (breathAmt / 100) * Math.sin((now * TAU) / breathPeriod) : 1;
      const base = {
        tilt: mixK(d.lidTilt, E.lidTilt), arch: mixK(d.lidUpperArch, E.lidUpperArch), lowerArch: mixK(d.lidLowerArch, E.lidLowerArch),
        pupil: breath * mul(E.pupilScale), iris: mul(E.irisScale), tears: E.tears ? kk : 0, blush: E.blush ? kk : 0,
        mood: E.mood * kk, jaw: E.mouthOpen * kk,
      };
      const look = (side) => {
        const u = Math.min(0.95, up + (side < 0 ? E.asymmetry * kk : 0));
        const b = E.wink && side < 0 ? Math.max(blink, kk) : blink;
        return Object.assign({}, base, { upperShut: u + (1 - u) * b, lowerShut: lo + (1 - lo) * b, blink: b });
      };
      const screamT = this.screamT0 === null ? -1 : now - this.screamT0;
      return { now, gx, gy, left: look(1), right: look(-1), symbol, symbolT, emotion: this.emo, screamT };
    }
  }

  /** Static, eyes-open frame for gallery thumbnails. */
  function restFrame(d, now) {
    const L = { tilt: d.lidTilt, arch: d.lidUpperArch, lowerArch: d.lidLowerArch, pupil: 1, iris: 1, tears: 0, blush: 0, mood: 0,
      jaw: 0, upperShut: d.lidUpper / 100, lowerShut: d.lidLower / 100, blink: 0 };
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

  return { Raster, Animator, buildPalette, renderScene, paint, restFrame, quantize, mulberry, hashUnit, screamCurve, popEase };
});
