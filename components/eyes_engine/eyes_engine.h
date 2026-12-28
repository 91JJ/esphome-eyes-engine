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
  MANUAL,          // new: controlled by external gaze_x / gaze_y
  // Keep MOTION_COUNT last
  MOTION_COUNT
};

enum class EyeEmotion : uint8_t {
  OFF = 0,
  AUTO,
  JOY,           // >< symbol
  LOVE,          // heart
  STARSTRUCK,    // star
  KO,            // X
  DIZZY,         // spiral
  CHEERFUL,
  WINK,
  SAD,
  CRYING,        // tears
  ANGRY,
  SCARED,
  EXCITED,
  TIRED,
  SUSPICIOUS,
  CURIOUS,
  SHY,
  // Keep EMOTION_COUNT last
  EMOTION_COUNT
};

struct EyeColor { uint8_t r, g, b; };

// Parametric eye description (filled by style or emotion blend)
struct EyeParams {
  float lid_upper{0.0f};     // 0–1 closure
  float lid_lower{0.0f};
  float lid_arch{0.0f};
  float lid_tilt{0.0f};
  float pupil_ratio{0.45f};
  float iris_ratio{1.0f};
  uint8_t symbol{0};         // 0=none, 1=><, 2=heart, 3=star, 4=X, 5=spiral
  float tears{0.0f};
  float blush{0.0f};
  float glow{0.0f};
  bool slit{false};
  bool h_slit{false};
  bool heart_shape{false};
  bool spiral{false};
  bool robot{false};
  bool scanner{false};
  bool flaming{false};
  bool wink{false};
  float height_scale{1.0f};
  bool extra_highlight{false};
  bool spike{false};
  bool toon_outline{false};
};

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
  void set_display_right(display::Display *disp) { this->display_right_ = disp; }
  void set_style(int style);
  void set_color_index(int idx);
  void set_motion(int motion);
  void set_emotion(int emotion);
  void set_eye_count(int count) { this->eye_count_ = (count >= 2) ? 2 : 1; }
  void set_update_interval(uint32_t ms) { this->update_interval_ms_ = ms; }
  void set_manual_gaze(float x, float y);   // -1..1 normalised

  void set_style_by_name(const std::string &name);
  void set_motion_by_name(const std::string &name);
  void set_color_by_name(const std::string &name);
  void set_emotion_by_name(const std::string &name);

  void on_select(const char *kind, const std::string &value);

  // Call this from the display lambda so the buffer is flushed to the panel.
  void draw(display::Display &it);

 protected:
  void update_animation_();
  void draw_frame_();
  void draw_eye_(display::Display &it, int cx, int cy, int radius, bool is_left);
  void apply_style_and_emotion_(EyeParams &p, Color &iris, Color &sclera, Color &pupil);
  void draw_symbol_(display::Display &it, int cx, int cy, int r, uint8_t sym, float t);
  void draw_tear_(display::Display &it, int x, int y, int size);

  display::Display *display_{nullptr};
  display::Display *display_right_{nullptr};   // optional second screen
  EyeStyle style_{EyeStyle::STYLE_DEFAULT};
  EyeMotion motion_{EyeMotion::WANDER};
  EyeEmotion emotion_{EyeEmotion::OFF};
  int color_index_{0};
  int eye_count_{1};
  int gaze_x_{0};
  int gaze_y_{0};
  float gaze_x_f_{0.0f};
  float gaze_y_f_{0.0f};
  float manual_gaze_x_{0.0f};
  float manual_gaze_y_{0.0f};
  float lid_current_{0.0f};
  float lid_target_{0.0f};
  uint32_t last_update_{0};
  uint32_t update_interval_ms_{25};
  uint32_t phase_{0};
  uint32_t blink_timer_{0};
  uint32_t blink_phase_start_{0};
  uint8_t blink_state_{0};  // 0=idle, 1=closing, 2=closed, 3=opening
  bool blinking_{false};
  uint8_t emotion_phase_{0};  // 0=idle, 1=fade-in, 2=hold, 3=fade-out
  uint32_t emotion_t0_{0};
  float emotion_k_{0.0f};

  static const EyeColor COLORS[];
  static const char *STYLE_NAMES[];
  static const char *MOTION_NAMES[];
  static const char *EMOTION_NAMES[];
};

}  // namespace eyes_engine
}  // namespace esphome
