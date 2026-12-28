#pragma once

// Procedural renderer for ESPHome displays.
//
// Everything is drawn in a 240x240 design space and mapped onto the display
// with an offset and scale, so any panel size works. Shapes are filled with
// lightweight scanline helpers (a pixel is set when its centre is inside),
// which keeps the output identical to the browser preview in the YAML builder.

#include <vector>

#include "esphome/components/display/display.h"
#include "eye_design.h"

namespace esphome {
namespace eyes_engine {

/// Per-eye expression state for one frame.
struct Look {
  float tilt{0};
  float arch{70};
  float low_arch{60};
  float pupil{1};
  float iris{1};
  float tears{0};
  float blush{0};
  float mood{0};
  float mouth_open{0};
  float upper{0};  ///< upper lid closure 0..1 (blink included)
  float lower{0};  ///< lower lid closure 0..1 (blink included)
  float blink{0};
};

/// Everything a render needs; produced once per animation tick.
struct Frame {
  uint32_t now{0};
  float gx{0};
  float gy{0};
  Look left;   ///< side +1 (left / single display)
  Look right;  ///< side -1 (right display)
  uint8_t symbol{0};
  int32_t symbol_t{-1};
  int32_t scream_t{-1};
};

struct VeinSegment {
  int16_t x0, y0, x1, y1;
  uint8_t width;
};

/// Quantised colours plus the seeded vein network for a design.
struct Palette {
  static constexpr int SCLERA_STEPS = 6;
  static constexpr int IRIS_STEPS = 7;
  static constexpr int GLOW_STEPS = 5;
  static constexpr int IRIS_BANDS = 24;

  Color sclera[SCLERA_STEPS + 1];
  Color iris[IRIS_STEPS];
  Color glow[GLOW_STEPS];
  Color iris_band[IRIS_BANDS];
  Color face_edge[SCLERA_STEPS + 1];
  Color face_glow[GLOW_STEPS];
  Color lid, lash, limbus, strand, pupil, shine, arc, vein, snow;
  Color symbol_bg, joy, heart, star, ko, dizzy, tear, blush;
  Color face, face_eye, face_pupil, face_shine, face_brow, face_nose, face_mouth, face_cheek, face_marking;
  Color ghost_mask, ghost_dark, black;
  std::vector<VeinSegment> veins[2];

  void build(const EyeDesign &d);
};

/// Scanline rasteriser writing straight into an ESPHome display.
class Raster {
 public:
  /// Maps design space with (ox, oy, scale) and clips to [x0, x1) x [y0, y1).
  Raster(display::Display &it, float ox, float oy, float scale, int x0, int y0, int x1, int y1);

  void rect(float x, float y, float w, float h, Color c);
  void ellipse(float x, float y, float rx, float ry, Color c);
  void circle(float x, float y, float r, Color c) {
    if (r > 0)
      this->ellipse(x, y, r, r, c);
  }
  /// Pixels inside radius ro but outside radius ri.
  void ring(float x, float y, float ro, float ri, Color c);
  /// The 240x240 square minus a circle.
  void outside(float x, float y, float r, Color c);
  /// Even-odd polygon; pts holds n (x, y) pairs.
  void poly(const float *pts, int n, Color c);
  void tri(float a, float b, float cc, float d, float e, float f, Color c);
  /// Line with round caps; r is half the width.
  void thick(float x0, float y0, float x1, float y1, float r, Color c);
  /// One pixel wide line (veins, strands).
  void line(float x0, float y0, float x1, float y1, Color c);

 protected:
  void span_(int y, int xa, int xb, Color c);
  bool rows_(float top, float bottom, int &ya, int &yb) const;
  bool ell_row_(float cx, float cy, float rx, float ry, int y, int &a, int &b) const;

  display::Display &it_;
  float ox_, oy_, s_;
  int cx0_, cy0_, cx1_, cy1_;
};

/// Draws one display. side: +1 = left / single, -1 = right. single: one eye alone.
void render_scene(Raster &g, const EyeDesign &d, const Palette &pal, const Frame &f, int side, bool single);

}  // namespace eyes_engine
}  // namespace esphome
