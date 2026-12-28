#pragma once

// Procedural renderer for ESPHome displays.
//
// Everything is drawn in a 240x240 design space and mapped onto the panel with
// an offset and scale, so any panel size works. Shapes are filled with simple
// scanline spans (a pixel is set when its centre is inside) into a small band
// of RGB565 pixels in RAM. The engine pushes each finished band to the display
// once, so every panel pixel is sent exactly once per frame no matter how many
// layers were painted. The rules match the browser preview in the YAML builder.

#include <vector>

#include "esphome/components/display/display.h"
#include "eye_design.h"

namespace esphome {
namespace eyes_engine {

/// Per-eye expression state for one frame.
struct Look {
  float tilt{0};
  float arch{70};
  float lower_arch{60};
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
  Color lid, lash, limbus, strand, pupil, glint, glint_arc, vein, flake;
  Color symbol_bg, joy, heart, star, cross, dizzy, tear, blush;
  Color face, face_eye, face_pupil, face_glint, face_brow, face_nose, face_mouth, face_cheek, face_marking;
  Color halo, ring1, ring2, dot, orbit, spiral, scan;
  Color ear, ear_in, hair, patch, muzzle, spot, fang, tongue, gill, visor, rivet, scanline;
  Color hood_light, hood_dark, black;
  std::vector<VeinSegment> veins[2];

  void build(const EyeDesign &d);
};

/// RGB565 in panel byte order (high byte first in memory).
inline uint16_t to_wire565(Color c) {
  const uint16_t v = uint16_t(((c.r & 0xF8) << 8) | ((c.g & 0xFC) << 3) | (c.b >> 3));
  return uint16_t((v >> 8) | (v << 8));
}
/// Inverse of to_wire565, expanding each channel like the builder preview.
inline Color from_wire565(uint16_t w) {
  const uint16_t v = uint16_t((w >> 8) | (w << 8));
  return Color(uint8_t((v >> 11) * 255 / 31), uint8_t(((v >> 5) & 0x3F) * 255 / 63), uint8_t((v & 0x1F) * 255 / 31));
}

/// Scanline rasteriser filling a band of panel rows held in RAM.
class Raster {
 public:
  /// band holds panel rows [y0, y1), each width pixels long. Design space is mapped with
  /// (ox, oy, scale) and clipped to [x0, x1) x [y0, y1).
  Raster(uint16_t *band, int width, float ox, float oy, float scale, int x0, int y0, int x1, int y1);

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

  uint16_t *band_;
  int width_;
  float ox_, oy_, s_;
  int cx0_, cy0_, cx1_, cy1_;
};

/// Draws one display. side: +1 = left / single, -1 = right. single: one eye alone.
void render_scene(Raster &g, const EyeDesign &d, const Palette &pal, const Frame &f, int side, bool single);

}  // namespace eyes_engine
}  // namespace esphome
