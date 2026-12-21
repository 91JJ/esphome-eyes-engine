#pragma once

#include "esphome/core/component.h"
#include "esphome/components/display/display.h"
#include "esphome/components/select/select.h"
#include <string>

namespace esphome {
namespace eyes_engine {

enum class EyeStyle : uint8_t {
  STYLE_DEFAULT = 0,
  ANIME, CAT, DOE, DOOM, DOOM_SPIRAL,
  DRAGON, GOAT, SNAKE, ROBOT, SCANNER, FLAMING,
  SKULL, TERMINATOR, MINION, CYBER, PUMPKIN, SPIRAL,
  HEART, NO_SCLERA, FLAT, GLOSSY, FROG, OWL,
  HYPNO, PULSE,
  ANGRY, ANNOYED, HAPPY, LOVE, SAD, SLEEPY,
  WINK, AWE, DAZED, FURIOUS, GLEE, SCARED,
  SQUINT, STARSTRUCK, SURPRISED, SUSPICIOUS, WORRIED,
  HOMER, KENNY, VADER, SHREK, WALLE, GRINCH,
  LANTERN, FISH, FUZZ, NAUGA, NEWT, REFLECT,
  SPIKE, TOON, BIG_BLUE, M4_HAZEL, RAINBOW,
  // Keep STYLE_COUNT last
  STYLE_COUNT
};

enum class EyeMotion : uint8_t {
  WANDER = 0,
  STATIC,
  BLINK_ONLY,
  LOOK_LEFT,
  LOOK_RIGHT,
  LOOK_UP,
  LOOK_DOWN,
  CRAZY,
  SLOW_DRIFT,
  ORBIT,
  PULSE,
  // Keep MOTION_COUNT last
  MOTION_COUNT
};

struct EyeColor { uint8_t r, g, b; };

class EyesEngine;

class EyesSelect : public select::Select {
 public:
  EyesSelect(EyesEngine *parent, const char *kind) : parent_(parent), kind_(kind) {}

 protected:
  void control(const std::string &value) override;

  EyesEngine *parent_;
  const char *kind_;
};

class EyesEngine : public Component {
 public:
  void setup() override;
  void loop() override;
  void dump_config() override;

  void set_display(display::Display *disp) { this->display_ = disp; }
  void set_style(int style);
  void set_color_index(int idx);
  void set_motion(int motion);
  void set_eye_count(int count) { this->eye_count_ = (count >= 2) ? 2 : 1; }
  void set_update_interval(uint32_t ms) { this->update_interval_ms_ = ms; }

  void set_style_by_name(const std::string &name);
  void set_motion_by_name(const std::string &name);
  void set_color_by_name(const std::string &name);

  void on_select(const char *kind, const std::string &value);

  // Call this from the display lambda so the buffer is flushed to the panel.
  void draw(display::Display &it);

 protected:
  void update_animation_();
  void draw_frame_();
  void draw_eye_(int cx, int cy, int radius, bool is_left);
  void apply_style_overrides_(int &iris_r, Color &sclera, Color &iris, Color &pupil,
                              bool &draw_sclera, bool &slit, bool &h_slit, bool &spiral,
                              bool &robot, bool &scanner, bool &flaming, bool &heart,
                              bool &wink, float &height_scale, bool &extra_highlight,
                              bool &spike, bool &toon_outline, bool &glow);

  display::Display *display_{nullptr};
  EyeStyle style_{EyeStyle::STYLE_DEFAULT};
  EyeMotion motion_{EyeMotion::WANDER};
  int color_index_{0};
  int eye_count_{1};
  int gaze_x_{0};
  int gaze_y_{0};
  int lid_px_{0};
  float gaze_x_f_{0.0f};
  float gaze_y_f_{0.0f};
  float lid_current_{0.0f};
  float lid_target_{0.0f};
  uint32_t last_update_{0};
  uint32_t update_interval_ms_{25};
  uint32_t phase_{0};
  uint32_t blink_timer_{0};
  uint32_t blink_phase_start_{0};
  uint8_t blink_state_{0};  // 0=idle, 1=closing, 2=closed, 3=opening
  bool blinking_{false};

  static const EyeColor COLORS[];
  static const char *STYLE_NAMES[];
  static const char *MOTION_NAMES[];
};

}  // namespace eyes_engine
}  // namespace esphome
