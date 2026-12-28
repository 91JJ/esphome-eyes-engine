#pragma once

// ESPHome Eyes Engine component: owns the design, the animation state and the
// selects/numbers, and renders frames into one or two displays.

#include <string>
#include <utility>
#include <vector>

#include "esphome/components/display/display.h"
#include "esphome/components/number/number.h"
#include "esphome/components/select/select.h"
#include "esphome/core/component.h"
#include "esphome/core/helpers.h"
#include "esphome/core/macros.h"
#include "esphome/core/version.h"

#include "eye_design.h"
#include "eye_emotions.h"
#include "eye_render.h"

namespace esphome {
namespace eyes_engine {

enum class Motion : uint8_t {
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
  MANUAL,
};
inline constexpr const char *MOTION_NAMES[] = {"wander",     "static",     "blink_only", "look_left",
                                               "look_right", "look_up",    "look_down",  "crazy",
                                               "slow_drift", "orbit",      "pulse",      "manual"};
inline constexpr int MOTION_COUNT = sizeof(MOTION_NAMES) / sizeof(MOTION_NAMES[0]);

/// Legacy colour select. Index 0 ("preset") keeps the design's own iris colours.
inline constexpr const char *COLOR_NAMES[] = {"preset", "brown",  "blue",   "green", "hazel", "red",
                                              "yellow", "purple", "cyan",   "white", "black", "orange"};
inline constexpr uint32_t COLOR_VALUES[] = {0x000000, 0x966428, 0x2850B4, 0x28A03C, 0xB48C3C, 0xC82828,
                                            0xDCC828, 0xA028B4, 0x00B4C8, 0xDCDCDC, 0x1E1E1E, 0xDC6414};
inline constexpr int COLOR_COUNT = sizeof(COLOR_NAMES) / sizeof(COLOR_NAMES[0]);

enum class SelectKind : uint8_t { STYLE = 0, COLOR, MOTION, COUNT, EMOTION, LAYOUT };
enum class NumberKind : uint8_t { GAZE_X = 0, GAZE_Y };

class EyesEngine;

class EyesSelect : public select::Select, public Parented<EyesEngine> {
 public:
  void set_kind(SelectKind kind) { this->kind_ = kind; }
  SelectKind get_kind() const { return this->kind_; }

 protected:
  using select::Select::control;
  void control(const std::string &value) override;
  SelectKind kind_{SelectKind::STYLE};
};

class EyesNumber : public number::Number, public Parented<EyesEngine> {
 public:
  void set_kind(NumberKind kind) { this->kind_ = kind; }

 protected:
  void control(float value) override;
  NumberKind kind_{NumberKind::GAZE_X};
};

class EyesEngine : public Component {
 public:
  void setup() override;
  void loop() override;
  void dump_config() override;
  float get_setup_priority() const override { return setup_priority::PROCESSOR; }

  // ---- configuration (called from __init__.py) ----
  void set_display(display::Display *disp) { this->display_ = disp; }
  void set_display_right(display::Display *disp) {
    this->display_right_ = disp;
    this->screens_ = 2;
  }
  void set_screens(int screens) { this->screens_ = screens >= 2 ? 2 : 1; }
  void set_update_interval(uint32_t ms) { this->update_interval_ms_ = ms; }
  void set_eye_count(int count);
  void set_style_by_name(const std::string &name);
  void set_preset_by_name(const std::string &name) { this->set_style_by_name(name); }
  void set_color_by_name(const std::string &name);
  void set_motion_by_name(const std::string &name);
  void set_emotion_by_name(const std::string &name);
  void set_layout_by_name(const std::string &name);
  /// Overrides one design parameter (snake_case name, colours as 0xRRGGBB).
  void set_param_by_name(const std::string &name, float value);
  void add_select(EyesSelect *sel, SelectKind kind);
  void add_number(EyesNumber *num, NumberKind kind);

  // ---- runtime API (usable from lambdas) ----
  /// Points the eyes at x, y in -1..1 and switches motion to "manual".
  void set_manual_gaze(float x, float y);
  /// Plays one emotion once (fade in, hold, fade out).
  void trigger_emotion(const std::string &name);
  /// Starts a blink now.
  void blink();
  const EyeDesign &get_design() const { return this->design_; }
  int get_screens() const { return this->screens_; }
  /// Current value of one of the select entities (style, layout, colour, ...).
  std::string get_select_value(SelectKind kind) const { return this->select_value_(kind); }

  void on_select(SelectKind kind, const std::string &value);
  void on_number(NumberKind kind, float value);

  /// Draws display 0 (left / single). Call from the display lambda.
  void draw(display::Display &it) { this->draw(it, 0); }
  /// Draws screen 0 (left / single) or 1 (right).
  void draw(display::Display &it, int screen);

 protected:
  enum EmotionMode : uint8_t { EMOTION_OFF = 0, EMOTION_AUTO, EMOTION_FIXED };

  void rebuild_design_();
  void tick_(uint32_t now);
  void choose_target_(uint32_t now);
  void publish_state_(SelectKind kind);
  /// Sends rows [y0, y0 + rows) of the band to the display.
  void flush_band_(display::Display &it, int y0, int rows);
  std::string select_value_(SelectKind kind) const;

  display::Display *display_{nullptr};
  display::Display *display_right_{nullptr};
  int screens_{1};
  int eye_count_{1};
  uint32_t update_interval_ms_{25};

  // design
  int preset_index_{0};
  int color_index_{0};
  int layout_{-1};  ///< -1 = follow the preset
  std::vector<std::pair<uint8_t, float>> overrides_;
  EyeDesign design_;
  Palette palette_;
  bool ready_{false};

  // selects / numbers
  EyesSelect *selects_[6]{};
  EyesNumber *numbers_[2]{};

  // animation
  Motion motion_{Motion::WANDER};
  EmotionMode emotion_mode_{EMOTION_AUTO};
  int fixed_emotion_{-1};
  EmotionMachine emotions_;
  Frame frame_;
  uint32_t last_tick_{0};
  uint32_t last_draw_ms_{0};  ///< when a display last started a frame
  uint32_t last_frame_ms_{0};
  uint32_t loop_count_{0};
  float gx_{0}, gy_{0}, tx_{0}, ty_{0};
  float manual_x_{0}, manual_y_{0};
  float range_mul_{1}, pause_mul_{1};
  uint32_t saccade_at_{0};
  uint32_t blink_at_{1500};
  uint32_t blink_t0_{0};
  bool blinking_{false};
  bool scream_active_{false};
  uint32_t scream_t0_{0};
  uint32_t scream_at_{3000};

  // Partial-buffer displays call the lambda once per strip; track strips so
  // each call only rasterises the rows it can actually write.
  struct StripTracker {
    uint32_t loop{0xFFFFFFFF};
    int calls{0};
    int last_calls{0};
  } strips_[2];

  /// A few panel rows of RGB565 pixels; shapes are painted here, then sent once.
  std::vector<uint16_t> band_;
};

}  // namespace eyes_engine
}  // namespace esphome
