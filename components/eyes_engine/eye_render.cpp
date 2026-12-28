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
class SeededRandom {
 public:
  explicit SeededRandom(uint32_t seed) : a_(seed) {}
  float next() {
    this->a_ += 0x6D2B79F5u;
    uint32_t t = (this->a_ ^ (this->a_ >> 15)) * (this->a_ | 1u);
    t = (t + (t ^ (t >> 7)) * (t | 61u)) ^ t;
    return float(double(t ^ (t >> 14)) / 4294967296.0);
  }

 protected:
  uint32_t a_;
};

float hash01(uint32_t i) {
  uint32_t x = (i ^ 0x9E37u) * 0x85EBCA6Bu;
  x ^= x >> 13;
  x *= 0xC2B2AE35u;
  x ^= x >> 16;
  return float(double(x) / 4294967296.0);
}

void grow_vein(std::vector<VeinSegment> &segs, SeededRandom &rnd, float branching, float x, float y, float ang,
               float len, int steps, int w, int depth) {
  const float step = len / steps;
  for (int i = 0; i < steps && segs.size() < 500; i++) {
    ang += (rnd.next() - 0.5f) * 0.9f;
    float nx = x + std::cos(ang) * step, ny = y + std::sin(ang) * step;
    segs.push_back({int16_t(round_half_up(x)), int16_t(round_half_up(y)), int16_t(round_half_up(nx)),
                    int16_t(round_half_up(ny)), uint8_t((w > 1 && i < steps / 2.0f) ? 2 : 1)});
    if (depth < 2 && rnd.next() < branching / 100.0f * 0.35f) {
      float turn = (rnd.next() < 0.5f ? -1.0f : 1.0f) * (0.5f + rnd.next() * 0.5f);
      grow_vein(segs, rnd, branching, nx, ny, ang + turn, len * 0.45f, std::max(2, steps >> 1), 1, depth + 1);
    }
    x = nx;
    y = ny;
  }
}

void build_veins(std::vector<VeinSegment> &segs, const EyeDesign &d, int eye) {
  segs.clear();
  SeededRandom rnd(uint32_t(int(d[P_VEIN_SEED]) * 7919 + eye * 104729 + 1));
  const int count = int(d[P_VEIN_COUNT]);
  for (int i = 0; i < count; i++) {
    float a = rnd.next() * PI_F * 2;
    float start = a + PI_F + (rnd.next() - 0.5f) * 0.6f;
    float len = 87.0f * (d[P_VEIN_LENGTH] / 100.0f) * (0.5f + 0.5f * rnd.next());
    grow_vein(segs, rnd, d[P_VEIN_BRANCHING], 120 + std::cos(a) * 117, 120 + std::sin(a) * 117, start, len, 8,
              int(d[P_VEIN_WIDTH]), 0);
  }
}

}  // namespace

void Palette::build(const EyeDesign &d) {
  auto c = [&](Param p) { return unpack(d.rgb(p)); };
  auto q = [&](Param p) { return quantize(c(p)); };
  const float red = d[P_REDNESS] / 100.0f;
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
  this->shine = q(P_SHINE_COLOR);
  this->arc = q(P_SHINE_ARC_COLOR);
  this->vein = q(P_VEIN_COLOR);
  this->snow = q(P_SNOW_COLOR);
  this->symbol_bg = q(P_SYMBOL_BACKGROUND);
  this->joy = q(P_SYMBOL_JOY_COLOR);
  this->heart = q(P_SYMBOL_HEART_COLOR);
  this->star = q(P_SYMBOL_STAR_COLOR);
  this->ko = q(P_SYMBOL_KO_COLOR);
  this->dizzy = q(P_SYMBOL_DIZZY_COLOR);
  this->tear = q(P_TEAR_COLOR);
  this->blush = q(P_BLUSH_COLOR);
  this->face = quantize(face_rgb);
  this->face_eye = q(P_FACE_EYE_COLOR);
  this->face_pupil = q(P_FACE_PUPIL_COLOR);
  this->face_shine = q(P_FACE_SHINE_COLOR);
  this->face_brow = q(P_FACE_BROW_COLOR);
  this->face_nose = q(P_FACE_NOSE_COLOR);
  this->face_mouth = q(P_FACE_MOUTH_COLOR);
  this->face_cheek = q(P_FACE_CHEEK_COLOR);
  this->face_marking = q(P_FACE_MARKING_COLOR);
  this->ghost_mask = quantize({244, 244, 242});
  this->ghost_dark = quantize({2, 2, 4});
  this->black = Color(0, 0, 0);
  build_veins(this->veins[0], d, 0);
  build_veins(this->veins[1], d, 1);
}

// ------------------------------------------------------------------ raster
Raster::Raster(display::Display &it, float ox, float oy, float scale, int x0, int y0, int x1, int y1)
    : it_(it), ox_(ox), oy_(oy), s_(scale) {
  this->cx0_ = std::max(0, x0);
  this->cy0_ = std::max(0, y0);
  this->cx1_ = std::min(it.get_width(), x1);
  this->cy1_ = std::min(it.get_height(), y1);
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
  this->it_.horizontal_line(xa, y, xb - xa + 1, c);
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
  int steps = std::max(1, int(std::ceil(std::max(std::fabs(X1 - X0), std::fabs(Y1 - Y0)))));
  int w = std::max(1, int(std::lround(this->s_)));
  for (int i = 0; i <= steps; i++) {
    float t = float(i) / steps;
    int px = int(std::floor(X0 + (X1 - X0) * t)), py = int(std::floor(Y0 + (Y1 - Y0) * t));
    for (int k = 0; k < w; k++)
      this->span_(py + k, px, px + w - 1, c);
  }
}

// ------------------------------------------------------------------ shapes
namespace {

void heart_shape(Raster &g, float x, float y, float size, Color c) {
  float r = size * 0.52f;
  g.circle(x - ti(r * 0.9f), y - ti(r * 0.35f), ti(r), c);
  g.circle(x + ti(r * 0.9f), y - ti(r * 0.35f), ti(r), c);
  const float pts[6] = {x - ti(r * 1.85f), y - ti(r * 0.05f), x + ti(r * 1.85f), y - ti(r * 0.05f), x, y + ti(r * 1.9f)};
  g.poly(pts, 3, c);
}

void teardrop(Raster &g, float x, float y, Color c) {
  g.circle(x, y, 10, c);
  const float pts[6] = {x - 9, y - 4, x + 9, y - 4, x, y - 25};
  g.poly(pts, 3, c);
}

void rounded_triangle(Raster &g, float cx, float cy, float R, float a0, Color c) {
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

void rotated_oval(Raster &g, float cx, float cy, float rx, float ry, float a, Color c) {
  float ca = std::cos(a), sa = std::sin(a), pts[50];
  for (int k = 0; k <= 24; k++) {
    float t = k * 0.261799f, x = std::cos(t) * rx, y = std::sin(t) * ry;
    pts[2 * k] = cx + ti(x * ca - y * sa);
    pts[2 * k + 1] = cy + ti(x * sa + y * ca);
  }
  g.poly(pts, 25, c);
}

void candy_swirl(Raster &g, float cx, float cy, float R, float a0, float twist, Color ca, Color cb) {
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

void snowflake(Raster &g, float x, float y, float R, float a0, Color c) {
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

void star_shape(Raster &g, float cx, float cy, float R, float inner, float a0, Color c) {
  float ri = R * inner;
  for (int i = 0; i < 10; i++) {
    float a1 = a0 + i * 0.6283f, a2 = a1 + 0.6283f, r1 = (i % 2) ? ri : R, r2 = (i % 2) ? R : ri;
    const float pts[6] = {float(ti(cx)), float(ti(cy)), float(ti(cx + std::cos(a1) * r1)), float(ti(cy + std::sin(a1) * r1)),
                          float(ti(cx + std::cos(a2) * r2)), float(ti(cy + std::sin(a2) * r2))};
    g.poly(pts, 3, c);
  }
}

void shine_arc(Raster &g, float cx, float cy, const EyeDesign &d, Color c) {
  const float width = d[P_SHINE_ARC_WIDTH], radius = d[P_SHINE_ARC_RADIUS];
  if (width <= 0)
    return;
  float r0 = std::max(0, ti(radius - width / 2)), r1 = ti(radius + width / 2);
  float a0 = d[P_SHINE_ARC_START] * DEG, a1 = (d[P_SHINE_ARC_START] + d[P_SHINE_ARC_SPAN]) * DEG;
  int n = std::min(48, std::max(8, int(std::ceil(d[P_SHINE_ARC_SPAN] / 4))));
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

void snowfall(Raster &g, const EyeDesign &d, const Palette &pal, int side, uint32_t now) {
  const int eye = side > 0 ? 0 : 1;
  const float secs = now / 1000.0f;
  const int count = int(d[P_SNOW_COUNT]);
  for (int i = 0; i < count; i++) {
    uint32_t id = uint32_t(i * 4 + eye * 1000);
    float speed = 0.6f + 0.8f * hash01(id + 2);
    float y = std::fmod(hash01(id + 1) * 260 + d[P_SNOW_SPEED] * speed * secs, 260.0f) - 10;
    float x = hash01(id) * 240 + 6 * std::sin(now / 700.0f + hash01(id + 3) * TAU);
    g.circle(ti(x), ti(y), std::max(1.0f, round_half_up(d[P_SNOW_SIZE] * speed)), pal.snow);
  }
}

// ------------------------------------------------------------------ eye
void draw_eye(Raster &g, const EyeDesign &d, const Palette &pal, float gx, float gy, int side, const Look &L,
              uint32_t now, bool single) {
  const auto &veins = pal.veins[side > 0 ? 0 : 1];
  const float spin = side * d[P_PUPIL_SPIN] * (float(now % 360000) / 1000.0f) * DEG;
  const int R0 = 119 - ti(d[P_RIM]);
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
  const int shape = d.choice(P_IRIS_SHAPE);
  if (shape == 1) {
    float rot = (90 + side * d[P_IRIS_TRIANGLE_ROTATE]) * DEG;
    if (d[P_LIMBUS_WIDTH] > 0)
      rounded_triangle(g, qx, qy, iris_r, rot, pal.limbus);
    for (int i = 0; i < IRIS_STEPS; i++)
      rounded_triangle(g, qx, qy, ring_r(i), rot, pal.iris[i]);
  } else if (shape == 2) {
    float k = d[P_IRIS_OVAL_WIDTH] / 100.0f;
    if (d[P_LIMBUS_WIDTH] > 0)
      g.ellipse(qx, qy, std::max(1, ti(iris_r * k)), std::max(1, ti(iris_r)), pal.limbus);
    for (int i = 0; i < IRIS_STEPS; i++)
      g.ellipse(qx, qy, std::max(1, ti(ring_r(i) * k)), std::max(1, ti(ring_r(i))), pal.iris[i]);
  } else {
    if (d[P_LIMBUS_WIDTH] > 0)
      g.circle(qx, qy, ti(iris_r), pal.limbus);
    if (d.choice(P_IRIS_PATTERN) == 1) {
      candy_swirl(g, qx, qy, rin, spin, side * 2.2f, pal.iris[0], pal.iris[IRIS_STEPS - 1]);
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
        g.ring(qx, qy, outer, inner, pal.iris[i]);
        outer = inner;
      }
      g.circle(qx, qy, outer, pal.iris[IRIS_STEPS - 1]);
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
  switch (d.choice(P_PUPIL_SHAPE)) {
    case 0:
      g.circle(px, py, ti(pr), pal.pupil);
      break;
    case 1:
      rotated_oval(g, px, py, std::max(1.0f, pr * d[P_PUPIL_SLIT_WIDTH] / 100.0f), std::max(1.0f, pr),
                   side * d[P_PUPIL_SLIT_TILT] * DEG, pal.pupil);
      break;
    case 2:
      heart_shape(g, ix, iy, pr, pal.pupil);
      break;
    case 3:
      g.circle(ix, iy, ti(pr), pal.pupil);
      g.circle(ix, iy, ti(pr * 0.55f), pal.iris[IRIS_STEPS - 1]);
      break;
    case 4:
      g.ellipse(ix, iy, std::max(1, ti(pr)), std::max(1, ti(pr * d[P_PUPIL_SLIT_WIDTH] / 100.0f)), pal.pupil);
      break;
    case 5:
      snowflake(g, px, py, pr, spin, pal.pupil);
      break;
    default:
      star_shape(g, px, py, pr, 0.45f, spin - PI_F / 2, pal.pupil);
      break;
  }
  shine_arc(g, ix, iy, d, pal.arc);
  const float sx = d.choice(P_SHINE_MIRROR) == 1 ? side * d[P_SHINE_X] : d[P_SHINE_X];
  const float sy = d[P_SHINE_Y];
  g.circle(ix + sx, iy + sy, d[P_SHINE_LARGE], pal.shine);
  g.circle(ix - ti(sx * 0.9f), iy - ti(sy * 0.8f), d[P_SHINE_MEDIUM], pal.shine);
  g.circle(ix + ti(sx * 0.17f), iy + ti(sy * 1.65f), d[P_SHINE_SMALL], pal.shine);
  if (d[P_SNOW_COUNT] > 0)
    snowfall(g, d, pal, side, now);

  // Lids: parabolic curves that meet at y = 140 when closed.
  const float meet = 140, tilt = L.tilt * side * (1 - L.blink), follow = d[P_LID_FOLLOW_GAZE] / 100.0f;
  const float lash = d[P_LASH_WIDTH];
  auto tilt_at = [&](float dx) { return single ? tilt * (0.6f - std::fabs(dx)) : tilt * dx; };
  const float top0 = -L.arch - std::fabs(L.tilt) - 12 - lash;
  const float ub = top0 + (meet - top0) * L.upper + gy * follow;
  const float bot0 = 252 + std::max(0.0f, L.low_arch);
  const float lb = bot0 + (meet - bot0) * L.lower + gy * follow * 0.5f;
  auto upper_at = [&](float x) {
    float dx = (x - 120) / 120;
    return ub + L.arch * dx * dx + tilt_at(dx);
  };
  auto lower_at = [&](float x) {
    float dx = (x - 120) / 120;
    return lb - L.low_arch * dx * dx;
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
      teardrop(g, tx, ti(y0 + ph * (250 - y0)), pal.tear);
    }
  }
}

// ------------------------------------------------------------------ face
void face_eye_point(int shape, int k, float &x, float &y) {
  float t = k * 0.261799f;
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

void face_eye_shape(Raster &g, float cx, float cy, int shape, float rx, float ry, float a, Color c) {
  float ca = std::cos(a), sa = std::sin(a), pts[50];
  for (int k = 0; k <= 24; k++) {
    float ex, ey;
    face_eye_point(shape, k, ex, ey);
    float x = ex * rx, y = ey * ry;
    pts[2 * k] = cx + ti(x * ca - y * sa);
    pts[2 * k + 1] = cy + ti(x * sa + y * ca);
  }
  g.poly(pts, 25, c);
}

inline float clamp_abs(float v, float m) { return std::max(-m, std::min(m, v)); }

constexpr int16_t GHOST_MASK[] = {120, 28,  137, 29,  150, 35,  160, 44,  166, 55,  169, 68,  175, 81,  182, 94,  186,
                                  106, 184, 116, 178, 123, 170, 126, 159, 126, 155, 132, 154, 145, 152, 159, 147, 173,
                                  141, 189, 137, 205, 132, 220, 126, 229, 120, 232, 114, 229, 108, 220, 103, 205, 99,
                                  189, 93,  173, 88,  159, 86,  145, 85,  132, 81,  126, 70,  126, 62,  123, 56,  116,
                                  54,  106, 58,  94,  65,  81,  71,  68,  74,  55,  80,  44,  90,  35,  103, 29};
constexpr int16_t GHOST_EYE[] = {105, 68, 96, 69,  90, 75,  85, 83,  80,  90,  75,  96,  75,  103, 79,
                                 108, 86, 109, 94, 106, 100, 101, 105, 94, 109, 85, 111, 76, 109, 71};
constexpr int16_t GHOST_MOUTH[] = {111, 128, 129, 128, 135, 137, 136, 150, 134, 165, 130, 181, 126, 196, 123, 205,
                                   120, 209, 117, 205, 114, 196, 110, 181, 106, 165, 104, 150, 105, 137};
constexpr int GHOST_MASK_N = sizeof(GHOST_MASK) / sizeof(GHOST_MASK[0]) / 2;
constexpr int GHOST_EYE_N = sizeof(GHOST_EYE) / sizeof(GHOST_EYE[0]) / 2;
constexpr int GHOST_MOUTH_N = sizeof(GHOST_MOUTH) / sizeof(GHOST_MOUTH[0]) / 2;
constexpr float SCREAM_MS = 1750;

inline float smooth(float x) { return x * x * (3 - 2 * x); }

/// Mouth stretch over the silent-scream timeline: inhale, open, hold, release.
float scream_amount(float t) {
  if (!(t >= 0) || t >= SCREAM_MS)
    return 0;
  if (t < 280)
    return -0.3f * smooth(t / 280);
  if (t < 460)
    return -0.3f + 1.3f * smooth((t - 280) / 180);
  if (t < 850)
    return 1;
  return 1 - smooth((t - 850) / 900);
}

void draw_ghostface(Raster &g, const EyeDesign &d, const Palette &pal, const Frame &f) {
  g.rect(0, 0, 240, 240, pal.black);
  const bool active = d.choice(P_GHOST_ANIM) == 1;
  const int ox = active ? ti(f.gx * 0.62f) : 0;
  const int oy = ti(d[P_GHOST_OFFSET_Y]) + ((active && f.gy < 0) ? ti(f.gy * 0.3f) : 0);
  float pts[2 * GHOST_MASK_N];
  for (int i = 0; i < GHOST_MASK_N; i++) {
    pts[2 * i] = GHOST_MASK[2 * i] + ox;
    pts[2 * i + 1] = GHOST_MASK[2 * i + 1] + oy;
  }
  g.poly(pts, GHOST_MASK_N, pal.ghost_mask);
  for (int side : {-1, 1}) {
    const Look &L = side < 0 ? f.left : f.right;
    const float k = std::max(0.12f, 1 - L.blink), cy = 91;
    for (int i = 0; i < GHOST_EYE_N; i++) {
      float x = GHOST_EYE[2 * i], y = GHOST_EYE[2 * i + 1];
      pts[2 * i] = (side < 0 ? x : 240 - x) + ox;
      pts[2 * i + 1] = cy + (y - cy) * k + oy;
    }
    g.poly(pts, GHOST_EYE_N, pal.ghost_dark);
  }
  g.tri(111 + ox, 111 + oy, 129 + ox, 111 + oy, 120 + ox, 124 + oy, pal.ghost_dark);
  const int mode = active ? d.choice(P_GHOST_MOUTH) : 0;
  const float pulse = mode == 1 ? 0.5f - 0.5f * std::cos(TAU * float(f.now % 4000) / 4000.0f) : 0;
  const float scream = mode == 2 ? scream_amount(float(f.scream_t)) : 0;
  for (int i = 0; i < GHOST_MOUTH_N; i++) {
    float x = GHOST_MOUTH[2 * i], y = GHOST_MOUTH[2 * i + 1];
    float width = 1 + pulse * 0.08f + scream * 0.55f * std::min(1.0f, (209 - y) / 59);
    pts[2 * i] = 120 + (x - 120) * width + ox;
    pts[2 * i + 1] = 128 + (y - 128) * (1 + pulse * 0.22f) + oy;
  }
  g.poly(pts, GHOST_MOUTH_N, pal.ghost_dark);
}

void draw_face(Raster &g, const EyeDesign &d, const Palette &pal, const Frame &f) {
  if (d.choice(P_GHOSTFACE) == 1) {
    draw_ghostface(g, d, pal, f);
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
  const float cheek = L1.blush > 0.3f ? std::max(16.0f, d[P_FACE_CHEEK]) : d[P_FACE_CHEEK];
  if (cheek > 0) {
    for (int s : {-1, 1})
      g.ellipse(ti(mx + s * (d[P_FACE_EYE_SPACING] + 20)), ti(eye_y + d[P_FACE_EYE_HEIGHT] + 12), std::max(1, ti(cheek)),
                std::max(1, ti(cheek * 0.6f)), pal.face_cheek);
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
        face_eye_shape(g, cx, cy, shape, rx + gl, ry + gl * k, a, pal.face_glow[j]);
      }
    }
    face_eye_shape(g, cx, cy, shape, rx, ry, a, pal.face_eye);
    if (k > 0.3f) {
      float px = cx, py = cy, qx = rx, qy = ry;
      if (d[P_FACE_PUPIL] > 0) {
        float pr = std::min(d[P_FACE_PUPIL] * L.pupil, ry * 0.9f);
        px = cx + ti(clamp_abs(f.gx * 0.4f, std::max(0.0f, rx - pr - 1)));
        py = cy + ti(clamp_abs(f.gy * 0.4f, std::max(0.0f, ry - pr - 1)));
        g.circle(px, py, ti(pr), pal.face_pupil);
        qx = qy = pr;
      }
      if (d[P_FACE_SHINE] > 0) {
        g.circle(px - ti(qx * 0.35f), py - ti(qy * 0.4f), ti(d[P_FACE_SHINE] * k), pal.face_shine);
        g.circle(px + ti(qx * 0.35f), py + ti(qy * 0.4f), ti(d[P_FACE_SHINE] * 0.45f * k), pal.face_shine);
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
        teardrop(g, ti(cx - side * rx * 0.4f), ti(cy + ry + 14 + ph * (240 - cy - ry)), pal.tear);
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
  const float mopen = L1.mouth_open;
  switch (d.choice(P_FACE_MOUTH)) {
    case 1:
      if (mopen > 0.3f) {
        oval(mx, my, w * 0.45f, 18 * mopen);
      } else {
        curve_line();
      }
      break;
    case 2:
      oval(mx, my, w, h * (1 + 0.5f * mopen));
      break;
    case 3:
      for (int j = 0; j < 8; j++) {
        float t0 = j / 4.0f - 1, t1 = (j + 1) / 4.0f - 1, z = h / 2 * (1 + mopen);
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
      const float hh = h * (1 + 0.5f * mopen);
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
    default:
      break;
  }
  if (d[P_SNOW_COUNT] > 0)
    snowfall(g, d, pal, 1, f.now);
}

// ------------------------------------------------------------------ symbols
/// Ease-out-back pop over the first 160 ms.
float pop_scale(float t) {
  if (t >= 160)
    return 1;
  float x = t / 160 - 1;
  return 0.55f + 0.45f * (1 + 2.70158f * x * x * x + 1.70158f * x * x);
}

void draw_symbol(Raster &g, const EyeDesign &d, const Palette &pal, int side, float t, int symbol) {
  g.outside(120, 120, 119, pal.lid);
  g.circle(120, 120, 119, pal.symbol_bg);
  const float sc = pop_scale(t) * (1 + d[P_SYMBOL_PULSE] / 100 * std::sin(TAU * t / d[P_SYMBOL_PULSE_PERIOD]));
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
      heart_shape(g, ti(cx), ti(cy), size * 0.72f * sc, pal.heart);
      break;
    case 3:
      star_shape(g, cx, cy, size * 0.8f * sc, 0.5f, rot + side * t * 0.0015f - PI_F / 2, pal.star);
      break;
    case 4: {
      float hh = size * 0.42f * sc;
      at(-hh, -hh, ax, ay);
      at(hh, hh, bx, by);
      g.thick(ax, ay, bx, by, r, pal.ko);
      at(-hh, hh, ax, ay);
      at(hh, -hh, bx, by);
      g.thick(ax, ay, bx, by, r, pal.ko);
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
    draw_symbol(g, d, pal, side, float(f.symbol_t), f.symbol);
  } else if (d.choice(P_LAYOUT) == 1) {
    draw_face(g, d, pal, f);
  } else {
    draw_eye(g, d, pal, f.gx, f.gy, side, side > 0 ? f.left : f.right, f.now, single);
  }
}

}  // namespace eyes_engine
}  // namespace esphome
