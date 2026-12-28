#include "eye_render.h"

#include <algorithm>
#include <cmath>

namespace esphome {
namespace eyes_engine {

namespace {

constexpr float TAU = 6.2832f;
constexpr float DEG = 3.14159265f / 180.0f;
constexpr float PI_F = 3.14159265f;
constexpr int SCLERA_STEPS = Palette::SCLERA_STEPS;
constexpr int IRIS_STEPS = Palette::IRIS_STEPS;
constexpr int GLOW_STEPS = Palette::GLOW_STEPS;
constexpr int IRIS_BANDS = Palette::IRIS_BANDS;

inline int ti(float v) { return static_cast<int>(v); }  // truncate toward zero
inline float round_half_up(float v) { return std::floor(v + 0.5f); }

// ------------------------------------------------------------------ colours
struct Rgb {
  float r, g, b;
};

Rgb unpack(uint32_t c) { return {float((c >> 16) & 0xFF), float((c >> 8) & 0xFF), float(c & 0xFF)}; }

Rgb lerp(const Rgb &a, const Rgb &b, float t) {
  return {round_half_up(a.r + (b.r - a.r) * t), round_half_up(a.g + (b.g - a.g) * t), round_half_up(a.b + (b.b - a.b) * t)};
}

/// Rounds through RGB565 exactly like the builder preview.
Color quantize(const Rgb &c) {
  int r5 = int(c.r) >> 3, g6 = int(c.g) >> 2, b5 = int(c.b) >> 3;
  return Color(uint8_t(r5 * 255 / 31), uint8_t(g6 * 255 / 63), uint8_t(b5 * 255 / 31));
}

// ------------------------------------------------------------------ deterministic generators
class Mulberry {
 public:
  explicit Mulberry(uint32_t seed) : a_(seed) {}
  float next() {
    this->a_ += 0x6D2B79F5u;
    uint32_t t = (this->a_ ^ (this->a_ >> 15)) * (this->a_ | 1u);
    t = (t + (t ^ (t >> 7)) * (t | 61u)) ^ t;
    return float(double(t ^ (t >> 14)) / 4294967296.0);
  }

 protected:
  uint32_t a_;
};

float hash_unit(uint32_t i) {
  uint32_t x = (i ^ 0x5BD1u) * 0x85EBCA6Bu;
  x ^= x >> 13;
  x *= 0xC2B2AE35u;
  x ^= x >> 16;
  return float(double(x) / 4294967296.0);
}

void extend_vein(std::vector<VeinSegment> &segs, Mulberry &rnd, float branching, float x, float y, float ang,
               float len, int steps, int w, int depth) {
  const float step = len / steps;
  for (int i = 0; i < steps && segs.size() < 500; i++) {
    ang += (rnd.next() - 0.5f) * 0.9f;
    float nx = x + std::cos(ang) * step, ny = y + std::sin(ang) * step;
    segs.push_back({int16_t(round_half_up(x)), int16_t(round_half_up(y)), int16_t(round_half_up(nx)),
                    int16_t(round_half_up(ny)), uint8_t((w > 1 && i < steps / 2.0f) ? 2 : 1)});
    if (depth < 2 && rnd.next() < branching / 100.0f * 0.35f) {
      float turn = (rnd.next() < 0.5f ? -1.0f : 1.0f) * (0.5f + rnd.next() * 0.5f);
      extend_vein(segs, rnd, branching, nx, ny, ang + turn, len * 0.45f, std::max(2, steps >> 1), 1, depth + 1);
    }
    x = nx;
    y = ny;
  }
}

void grow_veins(std::vector<VeinSegment> &segs, const EyeDesign &d, int eye) {
  segs.clear();
  Mulberry rnd(uint32_t(int(d[P_VEIN_PATTERN]) * 6151 + eye * 92821 + 3));
  const int count = int(d[P_VEIN_COUNT]);
  for (int i = 0; i < count; i++) {
    float a = rnd.next() * PI_F * 2;
    float start = a + PI_F + (rnd.next() - 0.5f) * 0.6f;
    float len = 87.0f * (d[P_VEIN_LENGTH] / 100.0f) * (0.5f + 0.5f * rnd.next());
    extend_vein(segs, rnd, d[P_VEIN_BRANCHING], 120 + std::cos(a) * 117, 120 + std::sin(a) * 117, start, len, 8,
              int(d[P_VEIN_THICKNESS]), 0);
  }
}

}  // namespace

void Palette::build(const EyeDesign &d) {
  auto c = [&](Param p) { return unpack(d.rgb(p)); };
  auto q = [&](Param p) { return quantize(c(p)); };
  const float red = d[P_BLOODSHOT] / 100.0f;
  Rgb scl = lerp(c(P_SCLERA_COLOR), {240, 176, 160}, red * 0.45f);
  Rgb shade = lerp({round_half_up(scl.r * 0.68f), round_half_up(scl.g * 0.68f), round_half_up(scl.b * 0.68f)}, {122, 13, 13}, red);
  Rgb io = c(P_IRIS_OUTER_COLOR), ii = c(P_IRIS_INNER_COLOR), gc = c(P_PUPIL_GLOW_COLOR);
  Rgb face_rgb = c(P_FACE_COLOR), edge = c(P_FACE_EDGE_COLOR), fglow = c(P_FACE_GLOW_COLOR);
  for (int i = 0; i <= SCLERA_STEPS; i++)
    this->sclera[i] = quantize(lerp(shade, scl, float(i) / SCLERA_STEPS));
  for (int i = 0; i < IRIS_STEPS; i++)
    this->iris[i] = quantize(lerp(io, ii, float(i) / (IRIS_STEPS - 1)));
  for (int i = 0; i < GLOW_STEPS; i++)
    this->glow[i] = quantize(lerp(ii, gc, float(i + 1) / GLOW_STEPS));
  for (int i = 0; i < IRIS_BANDS; i++)
    this->iris_band[i] = quantize(lerp(io, ii, float(i) / (IRIS_BANDS - 1)));
  for (int i = 0; i <= SCLERA_STEPS; i++)
    this->face_edge[i] = quantize(lerp(edge, face_rgb, float(i) / SCLERA_STEPS));
  for (int i = 0; i < GLOW_STEPS; i++)
    this->face_glow[i] = quantize(lerp(face_rgb, fglow, float(i + 1) / GLOW_STEPS));
  this->lid = q(P_LID_COLOR);
  this->lash = q(P_LASH_COLOR);
  this->limbus = q(P_LIMBUS_COLOR);
  this->strand = q(P_STRAND_COLOR);
  this->pupil = q(P_PUPIL_COLOR);
  this->glint = q(P_GLINT_COLOR);
  this->glint_arc = q(P_GLINT_ARC_COLOR);
  this->vein = q(P_VEIN_COLOR);
  this->flake = q(P_FLAKE_COLOR);
  this->symbol_bg = q(P_SYMBOL_BACKGROUND);
  this->joy = q(P_SYMBOL_JOY_COLOR);
  this->heart = q(P_SYMBOL_HEART_COLOR);
  this->star = q(P_SYMBOL_STAR_COLOR);
  this->cross = q(P_SYMBOL_KNOCKOUT_COLOR);
  this->dizzy = q(P_SYMBOL_DIZZY_COLOR);
  this->tear = q(P_TEAR_COLOR);
  this->blush = q(P_BLUSH_COLOR);
  this->face = quantize(face_rgb);
  this->face_eye = q(P_FACE_EYE_COLOR);
  this->face_pupil = q(P_FACE_PUPIL_COLOR);
  this->face_glint = q(P_FACE_GLINT_COLOR);
  this->face_brow = q(P_FACE_BROW_COLOR);
  this->face_nose = q(P_FACE_NOSE_COLOR);
  this->face_mouth = q(P_FACE_MOUTH_COLOR);
  this->face_cheek = q(P_FACE_CHEEK_COLOR);
  this->face_marking = q(P_FACE_MARKING_COLOR);
  this->halo = q(P_IRIS_HALO_COLOR);
  this->ring1 = q(P_RING_ONE_COLOR);
  this->ring2 = q(P_RING_TWO_COLOR);
  this->dot = q(P_CENTRE_DOT_COLOR);
  this->orbit = q(P_ORBIT_COLOR);
  this->spiral = q(P_SPIRAL_COLOR);
  this->scan = q(P_SCAN_COLOR);
  this->ear = q(P_FACE_EAR_COLOR);
  this->ear_in = q(P_FACE_EAR_INNER);
  this->hair = q(P_FACE_HAIR_COLOR);
  this->patch = q(P_FACE_PATCH_COLOR);
  this->muzzle = q(P_FACE_MUZZLE_COLOR);
  this->spot = q(P_FACE_SPOT_COLOR);
  this->fang = q(P_FACE_FANG_COLOR);
  this->tongue = q(P_FACE_TONGUE_COLOR);
  this->gill = q(P_FACE_GILL_COLOR);
  this->visor = q(P_FACE_VISOR_COLOR);
  this->rivet = q(P_FACE_RIVET_COLOR);
  this->scanline = q(P_FACE_SCAN_COLOR);
  this->hood_light = quantize({244, 244, 242});
  this->hood_dark = quantize({2, 2, 4});
  this->black = Color(0, 0, 0);
  grow_veins(this->veins[0], d, 0);
  grow_veins(this->veins[1], d, 1);
}

// ------------------------------------------------------------------ raster
Raster::Raster(uint16_t *band, int width, float ox, float oy, float scale, int x0, int y0, int x1, int y1)
    : band_(band), width_(width), ox_(ox), oy_(oy), s_(scale) {
  this->cx0_ = std::max(0, x0);
  this->cy0_ = y0;
  this->cx1_ = std::min(width, x1);
  this->cy1_ = y1;
}

void Raster::span_(int y, int xa, int xb, Color c) {
  if (y < this->cy0_ || y >= this->cy1_)
    return;
  if (xa < this->cx0_)
    xa = this->cx0_;
  if (xb >= this->cx1_)
    xb = this->cx1_ - 1;
  if (xb < xa)
    return;
  std::fill_n(this->band_ + size_t(y - this->cy0_) * this->width_ + xa, xb - xa + 1, to_wire565(c));
}

bool Raster::rows_(float top, float bottom, int &ya, int &yb) const {
  ya = std::max(this->cy0_, int(std::ceil(top - 0.5f)));
  yb = std::min(this->cy1_ - 1, int(std::floor(bottom - 0.5f)));
  return ya <= yb;
}

bool Raster::ell_row_(float cx, float cy, float rx, float ry, int y, int &a, int &b) const {
  float dy = y + 0.5f - cy;
  if (ry <= 0 || std::fabs(dy) > ry)
    return false;
  float half = rx * std::sqrt(std::fmax(0.0f, 1.0f - (dy * dy) / (ry * ry)));
  a = int(std::ceil(cx - half - 0.5f));
  b = int(std::floor(cx + half - 0.5f));
  return b >= a;
}

void Raster::rect(float x, float y, float w, float h, Color c) {
  float X0 = this->ox_ + x * this->s_, Y0 = this->oy_ + y * this->s_;
  float X1 = X0 + w * this->s_, Y1 = Y0 + h * this->s_;
  int ya, yb;
  if (!this->rows_(Y0, Y1, ya, yb))
    return;
  int xa = int(std::ceil(X0 - 0.5f)), xb = int(std::ceil(X1 - 0.5f)) - 1;
  for (int y2 = ya; y2 <= yb; y2++)
    this->span_(y2, xa, xb, c);
}

void Raster::ellipse(float x, float y, float rx, float ry, Color c) {
  if (rx <= 0 || ry <= 0)
    return;
  float cx = this->ox_ + x * this->s_, cy = this->oy_ + y * this->s_, RX = rx * this->s_, RY = ry * this->s_;
  int ya, yb, a, b;
  if (!this->rows_(cy - RY, cy + RY, ya, yb))
    return;
  for (int y2 = ya; y2 <= yb; y2++) {
    if (this->ell_row_(cx, cy, RX, RY, y2, a, b))
      this->span_(y2, a, b, c);
  }
}

void Raster::ring(float x, float y, float ro, float ri, Color c) {
  if (ro <= 0)
    return;
  if (ri <= 0) {
    this->circle(x, y, ro, c);
    return;
  }
  float cx = this->ox_ + x * this->s_, cy = this->oy_ + y * this->s_, RO = ro * this->s_, RI = ri * this->s_;
  int ya, yb, oa, ob, ia, ib;
  if (!this->rows_(cy - RO, cy + RO, ya, yb))
    return;
  for (int y2 = ya; y2 <= yb; y2++) {
    if (!this->ell_row_(cx, cy, RO, RO, y2, oa, ob))
      continue;
    if (!this->ell_row_(cx, cy, RI, RI, y2, ia, ib)) {
      this->span_(y2, oa, ob, c);
      continue;
    }
    this->span_(y2, oa, ia - 1, c);
    this->span_(y2, ib + 1, ob, c);
  }
}

void Raster::outside(float x, float y, float r, Color c) {
  float X0 = this->ox_, Y0 = this->oy_, X1 = X0 + 240 * this->s_, Y1 = Y0 + 240 * this->s_;
  float cx = this->ox_ + x * this->s_, cy = this->oy_ + y * this->s_, R = r * this->s_;
  int ya, yb, ia, ib;
  if (!this->rows_(Y0, Y1, ya, yb))
    return;
  int xa = int(std::ceil(X0 - 0.5f)), xb = int(std::ceil(X1 - 0.5f)) - 1;
  for (int y2 = ya; y2 <= yb; y2++) {
    if (!this->ell_row_(cx, cy, R, R, y2, ia, ib)) {
      this->span_(y2, xa, xb, c);
      continue;
    }
    this->span_(y2, xa, ia - 1, c);
    this->span_(y2, ib + 1, xb, c);
  }
}

void Raster::poly(const float *pts, int n, Color c) {
  if (n < 3)
    return;
  float top = 1e9f, bottom = -1e9f;
  for (int i = 0; i < n; i++) {
    float y = this->oy_ + pts[2 * i + 1] * this->s_;
    top = std::min(top, y);
    bottom = std::max(bottom, y);
  }
  int ya, yb;
  if (!this->rows_(top, bottom, ya, yb))
    return;
  float xs[64];
  for (int y2 = ya; y2 <= yb; y2++) {
    const float sy = y2 + 0.5f;
    int m = 0;
    for (int i = 0, j = n - 1; i < n; j = i++) {
      float y0 = this->oy_ + pts[2 * j + 1] * this->s_, y1 = this->oy_ + pts[2 * i + 1] * this->s_;
      if ((y0 <= sy && sy < y1) || (y1 <= sy && sy < y0)) {
        float x0 = this->ox_ + pts[2 * j] * this->s_, x1 = this->ox_ + pts[2 * i] * this->s_;
        if (m < 64)
          xs[m++] = x0 + (sy - y0) / (y1 - y0) * (x1 - x0);
      }
    }
    if (m < 2)
      continue;
    std::sort(xs, xs + m);
    for (int k = 0; k + 1 < m; k += 2)
      this->span_(y2, int(std::ceil(xs[k] - 0.5f)), int(std::ceil(xs[k + 1] - 0.5f)) - 1, c);
  }
}

void Raster::tri(float a, float b, float cc, float d, float e, float f, Color c) {
  const float pts[6] = {float(ti(a)), float(ti(b)), float(ti(cc)), float(ti(d)), float(ti(e)), float(ti(f))};
  this->poly(pts, 3, c);
}

void Raster::thick(float x0, float y0, float x1, float y1, float r, Color c) {
  float dx = x1 - x0, dy = y1 - y0, len = std::sqrt(dx * dx + dy * dy);
  if (len < 0.01f)
    return;
  int nx = ti(-dy / len * r), ny = ti(dx / len * r);
  int ax = ti(x0), ay = ti(y0), bx = ti(x1), by = ti(y1);
  const float pts[8] = {float(ax + nx), float(ay + ny), float(bx + nx), float(by + ny),
                        float(bx - nx), float(by - ny), float(ax - nx), float(ay - ny)};
  this->poly(pts, 4, c);
  this->circle(ax, ay, ti(r), c);
  this->circle(bx, by, ti(r), c);
}

void Raster::line(float x0, float y0, float x1, float y1, Color c) {
  float X0 = this->ox_ + x0 * this->s_, Y0 = this->oy_ + y0 * this->s_;
  float X1 = this->ox_ + x1 * this->s_, Y1 = this->oy_ + y1 * this->s_;
  int w = std::max(1, int(std::lround(this->s_)));
  if (std::max(Y0, Y1) + w < this->cy0_ || std::min(Y0, Y1) >= this->cy1_)
    return;  // entirely outside this band
  int steps = std::max(1, int(std::ceil(std::max(std::fabs(X1 - X0), std::fabs(Y1 - Y0)))));
  for (int i = 0; i <= steps; i++) {
    float t = float(i) / steps;
    int px = int(std::floor(X0 + (X1 - X0) * t)), py = int(std::floor(Y0 + (Y1 - Y0) * t));
    for (int k = 0; k < w; k++)
      this->span_(py + k, px, px + w - 1, c);
  }
}

// ------------------------------------------------------------------ shapes
namespace {

void fill_heart(Raster &g, float x, float y, float size, Color c) {
  float r = size * 0.52f;
  g.circle(x - ti(r * 0.9f), y - ti(r * 0.35f), ti(r), c);
  g.circle(x + ti(r * 0.9f), y - ti(r * 0.35f), ti(r), c);
  const float pts[6] = {x - ti(r * 1.85f), y - ti(r * 0.05f), x + ti(r * 1.85f), y - ti(r * 0.05f), x, y + ti(r * 1.9f)};
  g.poly(pts, 3, c);
}

void fill_tear(Raster &g, float x, float y, Color c) {
  g.circle(x, y, 10, c);
  const float pts[6] = {x - 9, y - 4, x + 9, y - 4, x, y - 25};
  g.poly(pts, 3, c);
}

void fill_tri_round(Raster &g, float cx, float cy, float R, float a0, Color c) {
  if (R <= 1)
    return;
  float rc = R * 0.32f, ri = R - rc, v[3][2];
  for (int k = 0; k < 3; k++) {
    v[k][0] = cx + std::cos(a0 + k * 2.0944f) * ri;
    v[k][1] = cy + std::sin(a0 + k * 2.0944f) * ri;
  }
  const float pts[6] = {float(ti(v[0][0])), float(ti(v[0][1])), float(ti(v[1][0])),
                        float(ti(v[1][1])), float(ti(v[2][0])), float(ti(v[2][1]))};
  g.poly(pts, 3, c);
  for (int k = 0; k < 3; k++)
    g.thick(v[k][0], v[k][1], v[(k + 1) % 3][0], v[(k + 1) % 3][1], rc, c);
}

void fill_oval_tilted(Raster &g, float cx, float cy, float rx, float ry, float a, Color c) {
  float ca = std::cos(a), sa = std::sin(a), pts[50];
  for (int k = 0; k <= 24; k++) {
    float t = k * 0.2618f, x = std::cos(t) * rx, y = std::sin(t) * ry;
    pts[2 * k] = cx + ti(x * ca - y * sa);
    pts[2 * k + 1] = cy + ti(x * sa + y * ca);
  }
  g.poly(pts, 25, c);
}

void fill_pinwheel(Raster &g, float cx, float cy, float R, float a0, float twist, Color ca, Color cb) {
  g.circle(cx, cy, ti(R), cb);
  for (int k = 0; k < 6; k++) {
    float b0 = a0 + k * 1.0472f, b1 = b0 + 0.5236f;
    for (int j = 0; j < 10; j++) {
      float t0 = j / 10.0f, t1 = (j + 1) / 10.0f, r0 = t0 * R, r1 = t1 * R;
      const float q[4][2] = {{b0 + twist * t0, r0}, {b0 + twist * t1, r1}, {b1 + twist * t1, r1}, {b1 + twist * t0, r0}};
      float pts[8];
      for (int i = 0; i < 4; i++) {
        pts[2 * i] = cx + ti(std::cos(q[i][0]) * q[i][1]);
        pts[2 * i + 1] = cy + ti(std::sin(q[i][0]) * q[i][1]);
      }
      g.poly(pts, 4, ca);
    }
  }
}

void fill_flake(Raster &g, float x, float y, float R, float a0, Color c) {
  float w = std::max(1.5f, R * 0.09f);
  for (int k = 0; k < 6; k++) {
    float a = a0 + k * 1.0472f;
    g.thick(x, y, x + std::cos(a) * R, y + std::sin(a) * R, w, c);
    for (float t : {0.5f, 0.75f}) {
      float mx = x + std::cos(a) * R * t, my = y + std::sin(a) * R * t, b = R * 0.28f * (1.2f - t);
      g.thick(mx, my, mx + std::cos(a - 0.8f) * b, my + std::sin(a - 0.8f) * b, w * 0.8f, c);
      g.thick(mx, my, mx + std::cos(a + 0.8f) * b, my + std::sin(a + 0.8f) * b, w * 0.8f, c);
    }
  }
}

void fill_star(Raster &g, float cx, float cy, float R, float inner, float a0, Color c) {
  float ri = R * inner;
  for (int i = 0; i < 10; i++) {
    float a1 = a0 + i * 0.6283f, a2 = a1 + 0.6283f, r1 = (i % 2) ? ri : R, r2 = (i % 2) ? R : ri;
    const float pts[6] = {float(ti(cx)), float(ti(cy)), float(ti(cx + std::cos(a1) * r1)), float(ti(cy + std::sin(a1) * r1)),
                          float(ti(cx + std::cos(a2) * r2)), float(ti(cy + std::sin(a2) * r2))};
    g.poly(pts, 3, c);
  }
}

void fill_glint_arc(Raster &g, float cx, float cy, const EyeDesign &d, Color c) {
  const float width = d[P_GLINT_ARC_WIDTH], radius = d[P_GLINT_ARC_RADIUS];
  if (width <= 0)
    return;
  float r0 = std::max(0, ti(radius - width / 2)), r1 = ti(radius + width / 2);
  float a0 = d[P_GLINT_ARC_START] * DEG, a1 = (d[P_GLINT_ARC_START] + d[P_GLINT_ARC_SPAN]) * DEG;
  int n = std::min(48, std::max(8, int(std::ceil(d[P_GLINT_ARC_SPAN] / 4))));
  float pts[2 * 2 * 49];
  int k = 0;
  for (int i = 0; i <= n; i++) {
    float a = a0 + (a1 - a0) * i / n;
    pts[k++] = cx + std::cos(a) * r1;
    pts[k++] = cy + std::sin(a) * r1;
  }
  for (int i = n; i >= 0; i--) {
    float a = a0 + (a1 - a0) * i / n;
    pts[k++] = cx + std::cos(a) * r0;
    pts[k++] = cy + std::sin(a) * r0;
  }
  g.poly(pts, k / 2, c);
  int cr = ti(width / 2);
  g.circle(cx + ti(std::cos(a0) * radius), cy + ti(std::sin(a0) * radius), cr, c);
  g.circle(cx + ti(std::cos(a1) * radius), cy + ti(std::sin(a1) * radius), cr, c);
}

void paint_flurry(Raster &g, const EyeDesign &d, const Palette &pal, int side, uint32_t now) {
  const int eye = side > 0 ? 0 : 1;
  const float secs = now / 1000.0f;
  const int count = int(d[P_FLAKE_COUNT]);
  for (int i = 0; i < count; i++) {
    uint32_t id = uint32_t(i * 4 + eye * 1000);
    float speed = 0.6f + 0.8f * hash_unit(id + 2);
    float y = std::fmod(hash_unit(id + 1) * 260 + d[P_FLAKE_SPEED] * speed * secs, 260.0f) - 10;
    float x = hash_unit(id) * 240 + 6 * std::sin(now / 700.0f + hash_unit(id + 3) * TAU);
    g.circle(ti(x), ti(y), std::max(1.0f, round_half_up(d[P_FLAKE_SIZE] * speed)), pal.flake);
  }
}

// ------------------------------------------------------------------ eye accents
/// Iris colours cycling through the hues (outer ring darker).
void hue_iris(const EyeDesign &d, uint32_t now, Color *out) {
  const double h = std::fmod(double(now % 360000) / 1000.0 * d[P_IRIS_HUE_SPEED], 360.0);
  const double x = 1 - std::fabs(std::fmod(h / 60, 2.0) - 1);
  const int seg = int(std::floor(h / 60)) % 6;
  static const int PICK[6][3] = {{0, 1, 2}, {1, 0, 2}, {2, 0, 1}, {2, 1, 0}, {1, 2, 0}, {0, 2, 1}};
  // PICK[seg][channel] selects 1, x or 0 for that channel
  const double slot[3] = {1.0, x, 0.0};
  float v[3];
  for (int ch = 0; ch < 3; ch++)
    v[ch] = float(std::floor((0.15 + 0.85 * slot[PICK[seg][ch]]) * 255 + 0.5));
  const Rgb in{v[0], v[1], v[2]};
  const Rgb outer{round_half_up(v[0] * 0.42f), round_half_up(v[1] * 0.42f), round_half_up(v[2] * 0.42f)};
  for (int i = 0; i < IRIS_STEPS; i++)
    out[i] = quantize(lerp(outer, in, float(i) / (IRIS_STEPS - 1)));
}

/// Rings, centre dot, orbiting dots, spiral dashes and scanner bar.
void paint_accents(Raster &g, const EyeDesign &d, const Palette &pal, int ix, int iy, float ir, uint32_t now, int side) {
  const float t = float(now % 360000) / 1000.0f;
  const int dashes = int(d[P_SPIRAL_DASHES]);
  if (dashes > 0) {
    const float a0 = side * d[P_SPIRAL_SPIN] * t * DEG;
    for (int i = 0; i < dashes; i++) {
      const float a = a0 + i * 0.52f, r1 = ir * (0.2f + i * 0.05f), r2 = r1 + 10;
      g.thick(ix + std::cos(a) * r1, iy + std::sin(a) * r1, ix + std::cos(a + 0.3f) * r2, iy + std::sin(a + 0.3f) * r2, 1.5f,
              pal.spiral);
    }
  }
  const float sizes[2] = {d[P_RING_ONE_SIZE], d[P_RING_TWO_SIZE]}, widths[2] = {d[P_RING_ONE_WIDTH], d[P_RING_TWO_WIDTH]};
  const Color cols[2] = {pal.ring1, pal.ring2};
  const bool whole = d.choice(P_RING_ANCHOR) == 1;
  for (int k = 0; k < 2; k++) {
    if (sizes[k] <= 0)
      continue;
    const int R = ti((whole ? 119 : ir) * sizes[k] / 100);
    g.ring(whole ? 120 : ix, whole ? 120 : iy, R + int(std::ceil(widths[k] / 2)), R - int(std::floor(widths[k] / 2)), cols[k]);
  }
  if (d[P_CENTRE_DOT] > 0)
    g.circle(ix, iy, ti(d[P_CENTRE_DOT]), pal.dot);
  const int orbits = int(d[P_ORBIT_COUNT]);
  if (orbits > 0) {
    const float a0 = side * d[P_ORBIT_SPIN] * t * DEG, R = ir * d[P_ORBIT_DISTANCE] / 100;
    for (int k = 0; k < orbits; k++) {
      const float a = a0 + k * TAU / orbits;
      g.circle(ix + ti(std::cos(a) * R), iy + ti(std::sin(a) * R), ti(d[P_ORBIT_SIZE]), pal.orbit);
    }
  }
  if (d[P_SCAN_WIDTH] > 0) {
    const uint32_t period = uint32_t(d[P_SCAN_PERIOD]);
    const int hw = ti(std::max(0.0f, ir - 5));
    const int y = iy + ti(std::sin(TAU * float(now % period) / period) * (ir - 8));
    g.rect(ix - hw, y - ti(d[P_SCAN_WIDTH] / 2), 2 * hw, d[P_SCAN_WIDTH], pal.scan);
  }
}

// ------------------------------------------------------------------ eye
void paint_eye(Raster &g, const EyeDesign &d, const Palette &pal, float gx, float gy, int side, const Look &L,
              uint32_t now, bool single) {
  const auto &veins = pal.veins[side > 0 ? 0 : 1];
  const float spin = side * d[P_PUPIL_SPIN] * (float(now % 360000) / 1000.0f) * DEG;
  const int R0 = 119 - ti(d[P_EYE_RIM]);
  g.outside(120, 120, R0, pal.lid);
  int prev = R0;
  for (int i = 1; i <= SCLERA_STEPS; i++) {
    int r = R0 - ti(d[P_SCLERA_SHADOW] * i / SCLERA_STEPS);
    g.ring(120, 120, prev, r, pal.sclera[i - 1]);
    prev = r;
  }
  g.circle(120, 120, prev, pal.sclera[SCLERA_STEPS]);
  for (const auto &v : veins) {
    g.line(v.x0, v.y0, v.x1, v.y1, pal.vein);
    if (v.width > 1)
      g.line(v.x0 + 1, v.y0, v.x1 + 1, v.y1, pal.vein);
  }

  const bool fixed = d.choice(P_IRIS_FIXED) == 1;
  const int os = single ? 0 : side;
  const int bx = 120 + ti(os * d[P_IRIS_OFFSET_X]), by = 120 + ti(d[P_IRIS_OFFSET_Y]);
  const int ix = bx + ti(gx), iy = by + ti(gy), qx = fixed ? bx : ix, qy = fixed ? by : iy;
  const float iris_r = d[P_IRIS_SIZE] * (fixed ? 1.0f : L.iris), rin = iris_r - d[P_LIMBUS_WIDTH];
  auto ring_r = [&](int i) { return rin * (1.0f - 0.75f * i / IRIS_STEPS); };
  Color hue[IRIS_STEPS];
  const bool cycling = d[P_IRIS_HUE_SPEED] > 0;
  if (cycling)
    hue_iris(d, now, hue);
  const Color *ic = cycling ? hue : pal.iris;
  const float squash = d[P_IRIS_SQUASH] / 100.0f;
  if (d[P_IRIS_HALO] > 0)
    g.circle(qx, qy, ti(iris_r + d[P_IRIS_HALO]), pal.halo);
  const int shape = d.choice(P_IRIS_OUTLINE);
  if (shape == 1) {
    float rot = (90 + side * d[P_IRIS_TRIANGLE_ROTATE]) * DEG;
    if (d[P_LIMBUS_WIDTH] > 0)
      fill_tri_round(g, qx, qy, iris_r, rot, pal.limbus);
    for (int i = 0; i < IRIS_STEPS; i++)
      fill_tri_round(g, qx, qy, ring_r(i), rot, ic[i]);
  } else if (shape == 2) {
    float k = d[P_IRIS_OVAL_WIDTH] / 100.0f;
    if (d[P_LIMBUS_WIDTH] > 0)
      g.ellipse(qx, qy, std::max(1, ti(iris_r * k)), std::max(1, ti(iris_r)), pal.limbus);
    for (int i = 0; i < IRIS_STEPS; i++)
      g.ellipse(qx, qy, std::max(1, ti(ring_r(i) * k)), std::max(1, ti(ring_r(i))), ic[i]);
  } else if (shape == 3) {
    if (d[P_LIMBUS_WIDTH] > 0)
      fill_heart(g, qx, qy, iris_r, pal.limbus);
    for (int i = 0; i < IRIS_STEPS; i++)
      fill_heart(g, qx, qy, ring_r(i), ic[i]);
  } else if (squash != 1.0f && d.choice(P_IRIS_FILL) != 1 && d.choice(P_IRIS_GRADIENT) != 1) {
    if (d[P_LIMBUS_WIDTH] > 0)
      g.ellipse(qx, qy, std::max(1, ti(iris_r)), std::max(1, ti(iris_r * squash)), pal.limbus);
    for (int i = 0; i < IRIS_STEPS; i++)
      g.ellipse(qx, qy, std::max(1, ti(ring_r(i))), std::max(1, ti(ring_r(i) * squash)), ic[i]);
  } else {
    if (d[P_LIMBUS_WIDTH] > 0)
      g.circle(qx, qy, ti(iris_r), pal.limbus);
    if (d.choice(P_IRIS_FILL) == 1) {
      fill_pinwheel(g, qx, qy, rin, spin, side * 2.2f, ic[0], ic[IRIS_STEPS - 1]);
    } else if (d.choice(P_IRIS_GRADIENT) == 1) {
      int R = ti(rin);
      for (int dy = -R; dy <= R; dy++) {
        int w = ti(std::sqrt(float(R * R - dy * dy)));
        g.rect(qx - w, qy + dy, 2 * w + 1, 1, pal.iris_band[(dy + R) * IRIS_BANDS / (2 * R + 1)]);
      }
    } else {
      int outer = ti(rin);
      for (int i = 0; i < IRIS_STEPS - 1; i++) {
        int inner = ti(ring_r(i + 1));
        g.ring(qx, qy, outer, inner, ic[i]);
        outer = inner;
      }
      g.circle(qx, qy, outer, ic[IRIS_STEPS - 1]);
    }
  }

  const float pr = d[P_PUPIL_SIZE] * L.pupil;
  const int strands = int(d[P_STRAND_COUNT]);
  for (int k = 0; k < strands; k++) {
    float a = k * TAU / strands + 0.13f * (k % 3), r0 = pr * 1.05f, r1 = r0 + (rin - r0) * d[P_STRAND_LENGTH] / 100.0f;
    g.line(ix + std::cos(a) * r0, iy + std::sin(a) * r0, ix + std::cos(a) * r1, iy + std::sin(a) * r1, pal.strand);
  }
  if (d[P_PUPIL_GLOW] > 0) {
    for (int i = 0; i < GLOW_STEPS; i++)
      g.circle(ix, iy, ti(pr + d[P_PUPIL_GLOW] * (1.0f - float(i) / GLOW_STEPS)), pal.glow[i]);
  }
  const int px = ix + ti(os * d[P_PUPIL_OFFSET_X]), py = iy + ti(d[P_PUPIL_OFFSET_Y]);
  switch (d.choice(P_PUPIL_FORM)) {
    case 0:
      if (squash != 1.0f) {
        g.ellipse(px, py, std::max(1, ti(pr)), std::max(1, ti(pr * squash)), pal.pupil);
      } else {
        g.circle(px, py, ti(pr), pal.pupil);
      }
      break;
    case 1:
      fill_oval_tilted(g, px, py, std::max(1.0f, pr * d[P_PUPIL_SLIT_WIDTH] / 100.0f), std::max(1.0f, pr),
                   side * d[P_PUPIL_SLIT_TILT] * DEG, pal.pupil);
      break;
    case 2:
      fill_heart(g, ix, iy, pr, pal.pupil);
      break;
    case 3:
      g.circle(ix, iy, ti(pr), pal.pupil);
      g.circle(ix, iy, ti(pr * 0.55f), ic[IRIS_STEPS - 1]);
      break;
    case 4:
      g.ellipse(ix, iy, std::max(1, ti(pr)), std::max(1, ti(pr * d[P_PUPIL_SLIT_WIDTH] / 100.0f)), pal.pupil);
      break;
    case 5:
      fill_flake(g, px, py, pr, spin, pal.pupil);
      break;
    default:
      fill_star(g, px, py, pr, 0.45f, spin - PI_F / 2, pal.pupil);
      break;
  }
  paint_accents(g, d, pal, ix, iy, iris_r, now, side);
  fill_glint_arc(g, ix, iy, d, pal.glint_arc);
  const float sx = d.choice(P_GLINT_MIRROR) == 1 ? side * d[P_GLINT_X] : d[P_GLINT_X];
  const float sy = d[P_GLINT_Y];
  g.circle(ix + sx, iy + sy, d[P_GLINT_LARGE], pal.glint);
  g.circle(ix - ti(sx * 0.9f), iy - ti(sy * 0.8f), d[P_GLINT_MEDIUM], pal.glint);
  g.circle(ix + ti(sx * 0.17f), iy + ti(sy * 1.65f), d[P_GLINT_SMALL], pal.glint);
  if (d[P_FLAKE_COUNT] > 0)
    paint_flurry(g, d, pal, side, now);

  // Lids: parabolic curves that meet at y = 140 when closed.
  const float meet = 140, tilt = L.tilt * side * (1 - L.blink), follow = d[P_LID_FOLLOW_GAZE] / 100.0f;
  const float lash = d[P_LASH_WIDTH];
  auto tilt_at = [&](float dx) { return single ? tilt * (0.6f - std::fabs(dx)) : tilt * dx; };
  const float top0 = -L.arch - std::fabs(L.tilt) - 12 - lash;
  const float ub = top0 + (meet - top0) * L.upper + gy * follow;
  const float bot0 = 252 + std::max(0.0f, L.lower_arch);
  const float lb = bot0 + (meet - bot0) * L.lower + gy * follow * 0.5f;
  auto upper_at = [&](float x) {
    float dx = (x - 120) / 120;
    return ub + L.arch * dx * dx + tilt_at(dx);
  };
  auto lower_at = [&](float x) {
    float dx = (x - 120) / 120;
    return lb - L.lower_arch * dx * dx;
  };
  float pts[2 * 2 * 122];
  int k = 0;
  pts[k++] = 0;
  pts[k++] = 0;
  for (int x = 0; x <= 240; x += 2) {
    pts[k++] = x;
    pts[k++] = upper_at(x);
  }
  pts[k++] = 240;
  pts[k++] = 0;
  g.poly(pts, k / 2, pal.lid);
  if (lash > 0) {
    k = 0;
    for (int x = 0; x <= 240; x += 2) {
      pts[k++] = x;
      pts[k++] = upper_at(x);
    }
    for (int x = 240; x >= 0; x -= 2) {
      pts[k++] = x;
      pts[k++] = upper_at(x) + lash;
    }
    g.poly(pts, k / 2, pal.lash);
  }
  k = 0;
  pts[k++] = 0;
  pts[k++] = 240;
  for (int x = 0; x <= 240; x += 2) {
    pts[k++] = x;
    pts[k++] = lower_at(x);
  }
  pts[k++] = 240;
  pts[k++] = 240;
  g.poly(pts, k / 2, pal.lid);

  if (L.blush > 0.3f)
    g.ellipse(120 - side * 48, 214, 26, 9, pal.blush);
  if (L.tears > 0.5f) {
    int tx = 120 - side * 56;
    int y0 = std::min(196, std::max(150, ti(lower_at(tx)) - 6));
    for (int j = 0; j < 2; j++) {
      float ph = float((now + j * 550) % 1100) / 1100.0f;
      fill_tear(g, tx, ti(y0 + ph * (250 - y0)), pal.tear);
    }
  }
}

// ------------------------------------------------------------------ face
void face_outline_point(int shape, int k, float &x, float &y) {
  float t = k * 0.2618f;
  x = std::cos(t);
  y = std::sin(t);
  if (shape == 1) {
    if (y < 0)
      x *= 1 + 0.6f * y;
  } else if (shape == 2) {
    float r = 0.5f / std::cos(std::fmod(t + 1.5708f, 2.0944f) - 1.0472f);
    x *= r;
    y *= r;
  } else if (shape == 3) {
    float m = std::max(std::fabs(x), std::fabs(y));
    x /= m;
    y /= m;
  } else if (shape == 4) {
    y = std::max(y, -0.2f);
  }
}

void fill_face_eye(Raster &g, float cx, float cy, int shape, float rx, float ry, float a, Color c) {
  float ca = std::cos(a), sa = std::sin(a), pts[50];
  for (int k = 0; k <= 24; k++) {
    float ex, ey;
    face_outline_point(shape, k, ex, ey);
    float x = ex * rx, y = ey * ry;
    pts[2 * k] = cx + ti(x * ca - y * sa);
    pts[2 * k + 1] = cy + ti(x * sa + y * ca);
  }
  g.poly(pts, 25, c);
}

inline float clamp_abs(float v, float m) { return std::max(-m, std::min(m, v)); }

constexpr int16_t HOOD_OUTLINE[] = {124, 28, 135, 29, 145, 32, 154, 38, 161, 46, 166, 55, 168, 66, 172, 76, 177, 85, 182, 95, 186, 105, 184, 115,
    177, 123, 167, 126, 157, 127, 154, 138, 154, 148, 152, 159, 148, 169, 145, 179, 141, 189, 138, 200, 136, 210, 132, 220,
    126, 229, 116, 231, 109, 223, 105, 213, 102, 202, 100, 192, 96, 182, 93, 172, 89, 162, 87, 151, 86, 140, 84, 130,
    76, 126, 65, 125, 57, 118, 54, 108, 57, 97, 61, 88, 66, 78, 71, 68, 73, 58, 77, 48, 84, 40, 93, 33,
    103, 29, 113, 28};
constexpr int16_t HOOD_EYE[] = {102, 68, 96, 69, 92, 73, 88, 78, 85, 83, 81, 89, 77, 93, 74, 99, 76, 105, 81, 109, 87, 109, 93, 107,
    98, 103, 102, 98, 105, 93, 108, 87, 110, 81, 111, 75, 108, 70};
constexpr int16_t HOOD_MOUTH[] = {114, 127, 124, 127, 133, 131, 136, 140, 136, 150, 135, 160, 133, 170, 130, 180, 128, 190, 125, 199, 121, 208, 116, 202,
    113, 192, 110, 182, 108, 173, 106, 163, 104, 153, 104, 143, 106, 133};
constexpr int HOOD_OUTLINE_N = sizeof(HOOD_OUTLINE) / sizeof(HOOD_OUTLINE[0]) / 2;
constexpr int HOOD_EYE_N = sizeof(HOOD_EYE) / sizeof(HOOD_EYE[0]) / 2;
constexpr int HOOD_MOUTH_N = sizeof(HOOD_MOUTH) / sizeof(HOOD_MOUTH[0]) / 2;
constexpr float SCREAM_SPAN = 1740;

inline float smooth(float x) { return x * x * (3 - 2 * x); }

/// Mouth stretch over the silent-scream timeline: inhale, open, hold, release.
float scream_curve(float t) {
  if (!(t >= 0) || t >= SCREAM_SPAN)
    return 0;
  if (t < 300)
    return -0.3f * smooth(t / 300);
  if (t < 470)
    return -0.3f + 1.3f * smooth((t - 300) / 170);
  if (t < 860)
    return 1;
  return 1 - smooth((t - 860) / 880);
}

void paint_hood(Raster &g, const EyeDesign &d, const Palette &pal, const Frame &f) {
  g.rect(0, 0, 240, 240, pal.black);
  const bool active = d.choice(P_MASK_ANIM) == 1;
  const int ox = active ? ti(f.gx * 0.62f) : 0;
  const int oy = ti(d[P_MASK_OFFSET_Y]) + ((active && f.gy < 0) ? ti(f.gy * 0.3f) : 0);
  float pts[2 * HOOD_OUTLINE_N];
  for (int i = 0; i < HOOD_OUTLINE_N; i++) {
    pts[2 * i] = HOOD_OUTLINE[2 * i] + ox;
    pts[2 * i + 1] = HOOD_OUTLINE[2 * i + 1] + oy;
  }
  g.poly(pts, HOOD_OUTLINE_N, pal.hood_light);
  for (int side : {-1, 1}) {
    const Look &L = side < 0 ? f.left : f.right;
    const float k = std::max(0.12f, 1 - L.blink), cy = 91;
    for (int i = 0; i < HOOD_EYE_N; i++) {
      float x = HOOD_EYE[2 * i], y = HOOD_EYE[2 * i + 1];
      pts[2 * i] = (side < 0 ? x : 240 - x) + ox;
      pts[2 * i + 1] = cy + (y - cy) * k + oy;
    }
    g.poly(pts, HOOD_EYE_N, pal.hood_dark);
  }
  g.tri(111 + ox, 111 + oy, 129 + ox, 111 + oy, 120 + ox, 124 + oy, pal.hood_dark);
  const int mode = active ? d.choice(P_MASK_MOUTH) : 0;
  const float pulse = mode == 1 ? 0.5f - 0.5f * std::cos(TAU * float(f.now % 4000) / 4000.0f) : 0;
  const float scream = mode == 2 ? scream_curve(float(f.scream_t)) : 0;
  for (int i = 0; i < HOOD_MOUTH_N; i++) {
    float x = HOOD_MOUTH[2 * i], y = HOOD_MOUTH[2 * i + 1];
    float width = 1 + pulse * 0.08f + scream * 0.55f * std::min(1.0f, (208 - y) / 60);
    pts[2 * i] = 120 + (x - 120) * width + ox;
    pts[2 * i + 1] = 127 + (y - 127) * (1 + pulse * 0.22f) + oy;
  }
  g.poly(pts, HOOD_MOUTH_N, pal.hood_dark);
}

// ------------------------------------------------------------------ face extras
static const int8_t SPOTS[36] = {-70, -42, 8, 74, -50, 7, -92, 6, 6, 94, -4, 7, -38, -82, 5, 44, -84, 6,
                                 -62, 58, 5, 68, 56, 5, 0, -96, 6, -100, -26, 4, 102, -30, 4, 22, 88, 4};

void paint_ears(Raster &g, const EyeDesign &d, const Palette &pal, int mx, int oy) {
  const int type = d.choice(P_FACE_EARS);
  const float s = d[P_FACE_EAR_SIZE];
  if (type == 0)
    return;
  for (int sg : {-1, 1}) {
    const float ex = mx + sg * 60, ey = 50 + oy;
    switch (type) {
      case 1:
        g.tri(ex - s * 0.75f, ey + s * 0.5f, ex + s * 0.75f, ey + s * 0.5f, ex + sg * s * 0.3f, ey - s * 1.05f, pal.ear);
        g.tri(ex - s * 0.4f, ey + s * 0.35f, ex + s * 0.4f, ey + s * 0.35f, ex + sg * s * 0.17f, ey - s * 0.55f, pal.ear_in);
        break;
      case 2:
        g.circle(ti(ex + sg * 4), ti(ey - s * 0.2f), ti(s * 0.8f), pal.ear);
        g.circle(ti(ex + sg * 4), ti(ey - s * 0.2f), ti(s * 0.45f), pal.ear_in);
        break;
      case 3:
        fill_oval_tilted(g, ex - sg * 6, ey - s * 0.55f, s * 0.4f, s * 1.15f, sg * 0.18f, pal.ear);
        fill_oval_tilted(g, ex - sg * 6, ey - s * 0.45f, s * 0.2f, s * 0.85f, sg * 0.18f, pal.ear_in);
        break;
      case 4:
        fill_oval_tilted(g, mx + sg * 92, 96 + oy, s * 0.5f, s * 1.1f, -sg * 0.35f, pal.ear);
        fill_oval_tilted(g, mx + sg * 90, 100 + oy, s * 0.28f, s * 0.8f, -sg * 0.35f, pal.ear_in);
        break;
      case 5:
        g.tri(ex - s * 0.4f, ey + s * 0.35f, ex + s * 0.4f, ey + s * 0.35f, ex + sg * s * 0.45f, ey - s * 1.1f, pal.ear);
        g.tri(ex - s * 0.12f, ey + s * 0.3f, ex + s * 0.22f, ey + s * 0.3f, ex + sg * s * 0.4f, ey - s * 0.9f, pal.ear_in);
        break;
      default:
        g.tri(ex - s * 0.55f, ey + s * 0.45f, ex + s * 0.35f, ey + s * 0.45f, ex + sg * s * 0.75f, ey - s * 0.85f, pal.ear);
        g.tri(ex - s * 0.2f, ey + s * 0.4f, ex + s * 0.25f, ey + s * 0.4f, ex + sg * s * 0.55f, ey - s * 0.45f, pal.ear_in);
        break;
    }
  }
}

void paint_hair(Raster &g, const EyeDesign &d, const Palette &pal, int oy) {
  const int type = d.choice(P_FACE_HAIR);
  const float h = d[P_FACE_HAIR_DEPTH];
  if (type == 1) {
    const float pts[14] = {0, 0, 240, 0, 240, h * 0.9f + oy, 175, h * 0.55f + oy, 120, h * 1.25f + oy, 65, h * 0.55f + oy, 0, h * 0.9f + oy};
    g.poly(pts, 7, pal.hair);
  } else if (type == 2) {
    float pts[30] = {0, 0, 240, 0};
    int k = 4;
    for (int x = 240; x >= 0; x -= 20) {
      pts[k++] = x;
      pts[k++] = h + oy + (((x / 20) % 2) ? 9 : 0);
    }
    g.poly(pts, k / 2, pal.hair);
  }
}

void paint_face(Raster &g, const EyeDesign &d, const Palette &pal, const Frame &f) {
  if (d.choice(P_MASK_STYLE) == 1) {
    paint_hood(g, d, pal, f);
    return;
  }
  const Look &L1 = f.left, &L2 = f.right;
  g.outside(120, 120, 119, pal.lid);
  int prev = 119;
  for (int i = 1; i <= SCLERA_STEPS; i++) {
    int r = 119 - ti(d[P_FACE_EDGE] * i / SCLERA_STEPS);
    g.ring(120, 120, prev, r, pal.face_edge[i - 1]);
    prev = r;
  }
  g.circle(120, 120, prev, pal.face_edge[SCLERA_STEPS]);

  const int ox = ti(f.gx * 0.25f), oy = ti(f.gy * 0.25f), mx = 120 + ox;
  const float eye_y = 120 + d[P_FACE_EYE_Y] + oy, nose_y0 = d[P_FACE_NOSE_Y];
  const Color mc = pal.face_marking;
  paint_ears(g, d, pal, mx, oy);
  paint_hair(g, d, pal, oy);
  for (int i = 0; i < std::min(12, int(d[P_FACE_SPOTS])); i++)
    g.circle(mx + SPOTS[3 * i], 120 + SPOTS[3 * i + 1] + oy, SPOTS[3 * i + 2], pal.spot);
  switch (d.choice(P_FACE_MARKING)) {
    case 1:
      for (int s : {-1, 1})
        for (int j = -1; j <= 1; j++)
          g.thick(mx + s * 48, 120 + nose_y0 + 8 + oy + j * 7, mx + s * 92, 120 + nose_y0 + 8 + oy + j * 17, 1.5f, mc);
      break;
    case 2:
      g.thick(mx + 18, 38 + oy, mx + 74, 58 + oy, 2, mc);
      for (int j = 0; j < 4; j++) {
        float x = mx + 25 + j * 14, y = 40.5f + j * 5 + oy;
        g.thick(x + 3, y - 8, x - 3, y + 8, 2, mc);
      }
      break;
    case 3:
      g.thick(mx - 14, 8 + oy, mx - 4, 26 + oy, 1.5f, mc);
      g.thick(mx - 4, 26 + oy, mx - 15, 40 + oy, 1.5f, mc);
      g.thick(mx - 15, 40 + oy, mx - 8, 54 + oy, 1.5f, mc);
      g.thick(mx - 4, 26 + oy, mx + 10, 34 + oy, 1.5f, mc);
      break;
    default:
      break;
  }
  if (d[P_FACE_PATCH] > 0) {
    for (int s : {-1, 1})
      g.ellipse(ti(mx - s * d[P_FACE_EYE_SPACING]), ti(eye_y), std::max(1, ti(d[P_FACE_EYE_WIDTH] + d[P_FACE_PATCH])),
                std::max(1, ti(d[P_FACE_EYE_HEIGHT] + d[P_FACE_PATCH])), pal.patch);
  }
  const float cheek = L1.blush > 0.3f ? std::max(16.0f, d[P_FACE_CHEEK]) : d[P_FACE_CHEEK];
  if (cheek > 0) {
    for (int s : {-1, 1})
      g.ellipse(ti(mx + s * (d[P_FACE_EYE_SPACING] + 20)), ti(eye_y + d[P_FACE_EYE_HEIGHT] + 12), std::max(1, ti(cheek)),
                std::max(1, ti(cheek * 0.6f)), pal.face_cheek);
  }
  const float muz = d[P_FACE_MUZZLE];
  if (muz > 0)
    g.ellipse(mx, ti(120 + nose_y0 + oy + muz * 0.45f), std::max(1, ti(muz * 1.15f)), std::max(1, ti(muz * 0.82f)), pal.muzzle);
  if (d[P_FACE_GILLS] > 0) {
    for (int s : {-1, 1}) {
      for (int j = 0; j < 3; j++) {
        const float x0 = mx + s * 74, y0 = 86 + j * 22 + oy, len = d[P_FACE_GILLS] * (j == 1 ? 1.0f : 0.8f);
        const float x1 = x0 + s * len, y1 = y0 - len * 0.45f + (j - 1) * 6;
        g.thick(x0, y0, x1, y1, 4, pal.gill);
        g.circle(ti(x1), ti(y1), 6, pal.gill);
      }
    }
  }
  if (d[P_FACE_VISOR] > 0) {
    const float vh = d[P_FACE_VISOR];
    g.rect(28 + ox, eye_y - vh / 2, 184, vh, pal.visor);
    g.circle(28 + ox, ti(eye_y), ti(vh / 2), pal.visor);
    g.circle(212 + ox, ti(eye_y), ti(vh / 2), pal.visor);
  }
  const int shape = d.choice(P_FACE_EYE_SHAPE);
  const float glow = d[P_FACE_GLOW];
  for (int i = 0; i < 2; i++) {
    const Look &L = i ? L2 : L1;
    const int side = i ? -1 : 1;
    const float closed = std::max(L.blink, 0.4f * (L.upper + L.lower)), k = std::max(0.07f, 1 - closed);
    const float cx = mx - side * d[P_FACE_EYE_SPACING], cy = ti(eye_y);
    const float rx = d[P_FACE_EYE_WIDTH] * L.iris, ry = std::max(2.0f, d[P_FACE_EYE_HEIGHT] * L.iris * k);
    const float a = side * d[P_FACE_EYE_TILT] * DEG;
    if (glow > 0) {
      for (int j = 0; j < GLOW_STEPS; j++) {
        float gl = glow * L.pupil * (1 - float(j) / GLOW_STEPS);
        fill_face_eye(g, cx, cy, shape, rx + gl, ry + gl * k, a, pal.face_glow[j]);
      }
    }
    fill_face_eye(g, cx, cy, shape, rx, ry, a, pal.face_eye);
    if (k > 0.3f) {
      float px = cx, py = cy, qx = rx, qy = ry;
      if (d[P_FACE_PUPIL] > 0) {
        float pr = std::min(d[P_FACE_PUPIL] * L.pupil, ry * 0.9f);
        px = cx + ti(clamp_abs(f.gx * 0.4f, std::max(0.0f, rx - pr - 1)));
        py = cy + ti(clamp_abs(f.gy * 0.4f, std::max(0.0f, ry - pr - 1)));
        g.circle(px, py, ti(pr), pal.face_pupil);
        qx = qy = pr;
      }
      if (d[P_FACE_GLINT] > 0) {
        g.circle(px - ti(qx * 0.35f), py - ti(qy * 0.4f), ti(d[P_FACE_GLINT] * k), pal.face_glint);
        g.circle(px + ti(qx * 0.35f), py + ti(qy * 0.4f), ti(d[P_FACE_GLINT] * 0.45f * k), pal.face_glint);
      }
    }
    const float cut = std::fabs(L.tilt) / 60 * d[P_FACE_EYE_HEIGHT] * 1.2f * (1 - L.blink);
    if (cut > 1) {
      float e = glow + 3, s = L.tilt > 0 ? side : -side, xi = cx + s * (rx + e), xo = cx - s * (rx + e), yt = cy - ry - e;
      g.tri(xo, yt, xi, yt, xi, yt + cut + e * 2, pal.face);
      g.tri(xo, yt, xi, yt + cut + e * 2, xo, yt + e, pal.face);
    }
    if (d[P_FACE_BROW] > 0) {
      float by = eye_y - d[P_FACE_EYE_HEIGHT] - d[P_FACE_BROW_GAP], bt = d[P_FACE_BROW_TILT] + L.tilt * 0.25f;
      g.thick(cx - side * rx * 0.9f, by - bt / 2, cx + side * rx * 0.9f, by + bt / 2, d[P_FACE_BROW] / 2, pal.face_brow);
    }
    if (L.tears > 0.5f) {
      for (int j = 0; j < 2; j++) {
        float ph = float((f.now + j * 550) % 1100) / 1100.0f;
        fill_tear(g, ti(cx - side * rx * 0.4f), ti(cy + ry + 14 + ph * (240 - cy - ry)), pal.tear);
      }
    }
  }

  const float ns = d[P_FACE_NOSE_SIZE], ny = 120 + nose_y0 + oy;
  switch (d.choice(P_FACE_NOSE)) {
    case 1:
      g.tri(mx - ns, ny - ns * 0.6f, mx + ns, ny - ns * 0.6f, mx, ny + ns * 0.8f, pal.face_nose);
      break;
    case 2:
      g.tri(mx - ns, ny + ns * 0.7f, mx + ns, ny + ns * 0.7f, mx, ny - ns, pal.face_nose);
      break;
    case 3:
      g.circle(mx, ti(ny), ti(ns * 0.7f), pal.face_nose);
      g.tri(mx, ny - ns * 0.7f, mx, ny + ns * 0.7f, mx + ns * 3.4f, ny + ns * 0.6f, pal.face_nose);
      break;
    case 4:
      g.ellipse(mx, ti(ny), std::max(1, ti(ns)), std::max(1, ti(ns * 0.7f)), pal.face_nose);
      break;
    case 5:
      g.tri(mx - ns * 0.8f, ny - ns * 0.5f, mx + ns * 0.8f, ny - ns * 0.5f, mx, ny + ns * 1.4f, pal.face_nose);
      break;
    case 6:
      g.ellipse(mx, ti(ny), std::max(1, ti(ns)), std::max(1, ti(ns * 0.72f)), pal.face_nose);
      g.circle(mx - ti(ns * 0.35f), ti(ny - ns * 0.3f), std::max(1, ti(ns * 0.28f)), pal.face_glint);
      break;
    default:
      break;
  }

  const float my = 120 + d[P_FACE_MOUTH_Y] + oy, w = d[P_FACE_MOUTH_WIDTH], h = d[P_FACE_MOUTH_HEIGHT];
  const float curve = d[P_FACE_MOUTH_CURVE] + L1.mood * 16, r = d[P_FACE_MOUTH_THICKNESS] / 2;
  const Color col = pal.face_mouth;
  auto cv = [&](float t) { return my + curve * (0.5f - t * t); };
  auto oval = [&](float x, float y, float rx, float ry) {
    g.ellipse(ti(x), ti(y), std::max(1, ti(rx)), std::max(1, ti(ry)), col);
  };
  auto curve_line = [&]() {
    for (int j = 0; j < 8; j++) {
      float t0 = j / 4.0f - 1, t1 = (j + 1) / 4.0f - 1;
      g.thick(mx + t0 * w, cv(t0), mx + t1 * w, cv(t1), r, col);
    }
  };
  const float jaw = L1.mouth_open;
  if (d[P_FACE_TONGUE] > 0) {
    const float tw = d[P_FACE_TONGUE];
    g.ellipse(ti(mx + w * 0.12f), ti(cv(0) + tw * 0.45f), std::max(1, ti(tw * 0.62f)), std::max(1, ti(tw * 0.6f)), pal.tongue);
  }
  switch (d.choice(P_FACE_MOUTH)) {
    case 1:
      if (jaw > 0.3f) {
        oval(mx, my, w * 0.45f, 18 * jaw);
      } else {
        curve_line();
      }
      break;
    case 2:
      oval(mx, my, w, h * (1 + 0.5f * jaw));
      break;
    case 3:
      for (int j = 0; j < 8; j++) {
        float t0 = j / 4.0f - 1, t1 = (j + 1) / 4.0f - 1, z = h / 2 * (1 + jaw);
        g.thick(mx + t0 * w, cv(t0) + ((j % 2) ? z : -z), mx + t1 * w, cv(t1) + ((j % 2) ? -z : z), r, col);
      }
      break;
    case 4:
      curve_line();
      for (int j = 0; j < 7; j++) {
        float t = (j - 3) / 3.5f;
        g.thick(mx + t * w, cv(t) - h / 2, mx + t * w, cv(t) + h / 2, r * 0.8f, col);
      }
      break;
    case 5: {
      const float hh = h * (1 + 0.5f * jaw);
      float pts[2 * 34];
      int k = 0;
      for (int j = 0; j <= 16; j++) {
        float t = j / 8.0f - 1;
        pts[k++] = mx + t * w;
        pts[k++] = cv(t);
      }
      for (int j = 16; j >= 0; j--) {
        float t = j / 8.0f - 1;
        pts[k++] = mx + t * w;
        pts[k++] = cv(t) + hh * (1 - t * t);
      }
      g.poly(pts, k / 2, col);
      const int teeth = int(d[P_FACE_TEETH]);
      for (int j = 0; j < teeth; j++) {
        float t = (j + 0.5f) / teeth * 1.5f - 0.75f, tw = w * 0.55f / teeth, y = cv(t);
        g.tri(mx + t * w - tw, y - 3, mx + t * w + tw, y - 3, mx + t * w, y + hh * 0.5f, pal.face);
      }
      break;
    }
    case 6:
      for (int j = 0; j < 7; j++) {
        float t = (j - 3) / 3.0f;
        g.circle(ti(mx + t * w), ti(cv(t)), ti(r), col);
      }
      break;
    case 7: {
      static const float W[10] = {-1, -0.2f, -0.5f, 0.5f, 0, -0.05f, 0.5f, 0.5f, 1, -0.2f};
      for (int j = 0; j < 4; j++)
        g.thick(mx + W[2 * j] * w, cv(W[2 * j]) + W[2 * j + 1] * h, mx + W[2 * j + 2] * w, cv(W[2 * j + 2]) + W[2 * j + 3] * h, r,
                col);
      if (jaw > 0.3f)
        oval(mx, cv(0) + h * 0.7f, w * 0.3f, 14 * jaw);
      break;
    }
    case 8: {
      const int b = std::max(3, ti(w / 3.5f));
      for (int j = -3; j <= 3; j++) {
        const int y = ti(cv(j / 3.0f) / b) * b;
        g.rect(mx + j * b - b / 2, y - b / 2, b, b, col);
      }
      if (jaw > 0.3f)
        g.rect(mx - ti(b * 1.5f), ti(cv(0) / b) * b + b / 2, b * 3, b * (1 + ti(jaw * 2)), col);
      break;
    }
    case 9: {
      const float hh = h * (1 + 0.5f * jaw), x0 = mx - w, y0 = my - hh / 2;
      const float teeth = d[P_FACE_TEETH] > 0 ? d[P_FACE_TEETH] : 5;
      const int bars = std::max(3, int(teeth));
      const float gap = 2 * w / (bars + 1);
      g.rect(x0, y0, 2 * w, hh, col);
      for (int j = 1; j <= bars; j++)
        g.rect(ti(x0 + j * gap) - 1, y0 + 3, 3, hh - 6, pal.lid);
      break;
    }
    default:
      break;
  }
  const float fs = d[P_FACE_FANG_SIZE];
  switch (d.choice(P_FACE_FANGS)) {
    case 1:
      for (int s : {-1, 1}) {
        const float x = mx + s * w * 0.38f, y = cv(s * 0.38f);
        g.tri(x - fs * 0.5f, y - 1, x + fs * 0.5f, y - 1, x, y + fs * 1.3f, pal.fang);
      }
      break;
    case 2: {
      const float y = cv(0);
      g.rect(mx - fs, y - 1, fs - 1, fs * 1.3f, pal.fang);
      g.rect(mx + 1, y - 1, fs - 1, fs * 1.3f, pal.fang);
      break;
    }
    case 3:
      for (int s : {-1, 1}) {
        const float x = mx + s * w * 0.62f, y = cv(s * 0.62f) + 3;
        g.tri(x - fs * 0.5f, y, x + fs * 0.5f, y, x + s * fs * 0.15f, y - fs * 1.5f, pal.fang);
      }
      break;
    default:
      break;
  }
  const int rivets = int(d[P_FACE_RIVETS]);
  if (rivets > 0) {
    const float R = 119 - std::max(7.0f, d[P_FACE_EDGE] * 0.5f);
    for (int k = 0; k < rivets; k++) {
      const float a = k * TAU / rivets + 0.4f;
      g.circle(120 + ti(std::cos(a) * R), 120 + ti(std::sin(a) * R), 4, pal.rivet);
    }
  }
  if (d[P_FACE_SCANLINES] > 0) {
    const int st = ti(d[P_FACE_SCANLINES]) + 1;
    for (int y = int((f.now / 60) % uint32_t(st)); y < 240; y += st) {
      const float dy = y + 0.5f - 120;
      const int hw = ti(std::sqrt(std::max(0.0f, 119 * 119 - dy * dy)));
      g.rect(120 - hw, y, 2 * hw, 1, pal.scanline);
    }
  }
  if (d[P_FLAKE_COUNT] > 0)
    paint_flurry(g, d, pal, 1, f.now);
}

// ------------------------------------------------------------------ symbols
/// Ease-out-back pop over the first 160 ms.
float pop_ease(float t) {
  if (t >= 160)
    return 1;
  float x = t / 160 - 1;
  return 0.55f + 0.45f * (1 + 2.70158f * x * x * x + 1.70158f * x * x);
}

void paint_glyph(Raster &g, const EyeDesign &d, const Palette &pal, int side, float t, int symbol) {
  g.outside(120, 120, 119, pal.lid);
  g.circle(120, 120, 119, pal.symbol_bg);
  const float sc = pop_ease(t) * (1 + d[P_SYMBOL_PULSE] / 100 * std::sin(TAU * t / d[P_SYMBOL_PULSE_PERIOD]));
  const float ph = TAU * t / d[P_SYMBOL_WIGGLE_PERIOD], wig = d[P_SYMBOL_WIGGLE];
  const float cx = 120 + side * wig * std::sin(ph), cy = 120 + wig * 0.6f * std::sin(ph * 0.5f + 1.3f);
  const float rot = side * d[P_SYMBOL_ROCK] * DEG * std::sin(TAU * t / d[P_SYMBOL_ROCK_PERIOD]);
  const float cr = std::cos(rot), sr = std::sin(rot), r = d[P_SYMBOL_THICKNESS] / 2 * sc, size = d[P_SYMBOL_SIZE];
  auto at = [&](float x, float y, float &ox, float &oy) {
    ox = cx + x * cr - y * sr;
    oy = cy + x * sr + y * cr;
  };
  float ax, ay, bx, by, ex, ey;
  switch (symbol) {
    case 1: {
      float L = size * sc, a = d[P_SYMBOL_JOY_OPENING] * DEG, hx = L * std::cos(a) * 0.5f, hy = L * std::sin(a);
      at(side * hx, 0, ax, ay);
      at(-side * hx, -hy, bx, by);
      at(-side * hx, hy, ex, ey);
      g.thick(bx, by, ax, ay, r, pal.joy);
      g.thick(ax, ay, ex, ey, r, pal.joy);
      break;
    }
    case 2:
      fill_heart(g, ti(cx), ti(cy), size * 0.72f * sc, pal.heart);
      break;
    case 3:
      fill_star(g, cx, cy, size * 0.8f * sc, 0.5f, rot + side * t * 0.0015f - PI_F / 2, pal.star);
      break;
    case 4: {
      float hh = size * 0.42f * sc;
      at(-hh, -hh, ax, ay);
      at(hh, hh, bx, by);
      g.thick(ax, ay, bx, by, r, pal.cross);
      at(-hh, hh, ax, ay);
      at(hh, -hh, bx, by);
      g.thick(ax, ay, bx, by, r, pal.cross);
      break;
    }
    default: {
      float k = size / 78 * sc;
      int dot = std::max(2, ti(d[P_SYMBOL_THICKNESS] * 0.45f * sc));
      for (int i = 0; i < 90; i++) {
        float a = i * 0.25f + side * t * 0.006f, rr = (3 + i * 0.72f) * k;
        g.circle(ti(cx + std::cos(a) * rr), ti(cy + std::sin(a) * rr), dot, pal.dizzy);
      }
      break;
    }
  }
}

}  // namespace

void render_scene(Raster &g, const EyeDesign &d, const Palette &pal, const Frame &f, int side, bool single) {
  if (f.symbol_t >= 0 && f.symbol != 0) {
    paint_glyph(g, d, pal, side, float(f.symbol_t), f.symbol);
  } else if (d.choice(P_LAYOUT) == 1) {
    paint_face(g, d, pal, f);
  } else {
    paint_eye(g, d, pal, f.gx, f.gy, side, side > 0 ? f.left : f.right, f.now, single);
  }
}

}  // namespace eyes_engine
}  // namespace esphome
