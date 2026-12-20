#include "eyes_engine.h"
#include "esphome/core/log.h"
#include "esphome/core/hal.h"
#include <cmath>
#include <cstring>

namespace esphome {
namespace eyes_engine {

static const char *const TAG = "eyes_engine";

const EyeColor EyesEngine::COLORS[] = {
    {150, 100, 40}, {40, 80, 180}, {40, 160, 60}, {180, 140, 60}, {200, 40, 40},
    {220, 200, 40}, {160, 40, 180}, {0, 180, 200}, {220, 220, 220}, {30, 30, 30}, {220, 100, 20},
};

const char *EyesEngine::STYLE_NAMES[] = {
    "defaultEye", "animeEye", "catEye", "doeEye", "doomEye", "doomSpiral",
    "dragonEye", "goatEye", "snakeEye", "robotEye", "scannerEye", "flamingEye",
    "skullEye", "terminatorEye", "minionEye", "cyberEye", "pumpkinEye", "spiralEye",
    "heartEye", "noScleraEye", "flatEye", "glossyEye", "frogEye", "owlEye",
    "hypnoEye", "pulseEye",
    "angryEye", "annoyedEye", "happyEye", "loveEye", "sadEye", "sleepyEye",
    "winkEye", "aweEye", "dazedEye", "furiousEye", "gleeEye", "scaredEye",
    "squintEye", "starstruckEye", "surprisedEye", "suspiciousEye", "worriedEye",
    "homerEye", "kennyEye", "vaderEye", "shrekEye", "wallEEye", "grinchEye",
    "lanternEye", "fishEye", "fuzzEye", "naugaEye", "newtEye", "reflectEye",
    "spikeEye", "toonEye", "bigBlue", "m4Hazel", "rainbowEye",
};

const char *EyesEngine::MOTION_NAMES[] = {
    "wander", "static", "blink_only", "look_left", "look_right", "look_up", "look_down",
    "crazy", "slow_drift", "orbit", "pulse",
};

void EyesSelect::control(const std::string &value) {
  this->publish_state(value);
  if (this->parent_ != nullptr) this->parent_->on_select(this->kind_, value);
}

void EyesEngine::on_select(const char *kind, const std::string &value) {
  if (strcmp(kind, "style") == 0) this->set_style_by_name(value);
  else if (strcmp(kind, "color") == 0) this->set_color_by_name(value);
  else if (strcmp(kind, "motion") == 0) this->set_motion_by_name(value);
  else if (strcmp(kind, "count") == 0) this->set_eye_count(value == "2" ? 2 : 1);
}

void EyesEngine::setup() {
  ESP_LOGI(TAG, "Eyes Engine setup complete");
  this->last_update_ = millis();
  this->blink_timer_ = millis() + 1800 + (esp_random() % 1200);
}

void EyesEngine::loop() {
  uint32_t now = millis();
  if (now - this->last_update_ >= this->update_interval_ms_) {
    this->update_animation_();
    this->last_update_ = now;
  }
}

void EyesEngine::draw(display::Display &it) {
  this->display_ = &it;
  this->draw_frame_();
}

void EyesEngine::dump_config() {
  ESP_LOGCONFIG(TAG, "Eyes Engine:");
  ESP_LOGCONFIG(TAG, "  Style: %s", STYLE_NAMES[static_cast<int>(this->style_)]);
  ESP_LOGCONFIG(TAG, "  Motion: %s", MOTION_NAMES[static_cast<int>(this->motion_)]);
  ESP_LOGCONFIG(TAG, "  Colour index: %d", this->color_index_);
  ESP_LOGCONFIG(TAG, "  Eye count: %d", this->eye_count_);
  ESP_LOGCONFIG(TAG, "  Update interval: %u ms", this->update_interval_ms_);
}

void EyesEngine::set_style(int style) {
  if (style >= 0 && style < static_cast<int>(EyeStyle::STYLE_COUNT)) this->style_ = static_cast<EyeStyle>(style);
}
void EyesEngine::set_color_index(int idx) { if (idx >= 0 && idx < 11) this->color_index_ = idx; }
void EyesEngine::set_motion(int motion) {
  if (motion >= 0 && motion < static_cast<int>(EyeMotion::MOTION_COUNT)) this->motion_ = static_cast<EyeMotion>(motion);
}

void EyesEngine::set_style_by_name(const std::string &name) {
  for (int i = 0; i < static_cast<int>(EyeStyle::STYLE_COUNT); i++) {
    if (name == STYLE_NAMES[i]) { this->style_ = static_cast<EyeStyle>(i); return; }
  }
  ESP_LOGW(TAG, "Unknown style: %s", name.c_str());
}
void EyesEngine::set_motion_by_name(const std::string &name) {
  for (int i = 0; i < static_cast<int>(EyeMotion::MOTION_COUNT); i++) {
    if (name == MOTION_NAMES[i]) { this->motion_ = static_cast<EyeMotion>(i); return; }
  }
  ESP_LOGW(TAG, "Unknown motion: %s", name.c_str());
}
void EyesEngine::set_color_by_name(const std::string &name) {
  if (name == "brown") this->color_index_ = 0;
  else if (name == "blue") this->color_index_ = 1;
  else if (name == "green") this->color_index_ = 2;
  else if (name == "hazel") this->color_index_ = 3;
  else if (name == "red") this->color_index_ = 4;
  else if (name == "yellow") this->color_index_ = 5;
  else if (name == "purple") this->color_index_ = 6;
  else if (name == "cyan") this->color_index_ = 7;
  else if (name == "white") this->color_index_ = 8;
  else if (name == "black") this->color_index_ = 9;
  else if (name == "orange") this->color_index_ = 10;
  else ESP_LOGW(TAG, "Unknown colour: %s", name.c_str());
}

void EyesEngine::update_animation_() {
  this->phase_++;
  uint32_t now = millis();
  if (!this->blinking_ && now > this->blink_timer_) {
    this->blinking_ = true; this->lid_px_ = 45;
    this->blink_timer_ = now + 100 + (esp_random() % 40);
  } else if (this->blinking_ && now > this->blink_timer_) {
    this->blinking_ = false; this->lid_px_ = 0;
    this->blink_timer_ = now + 1400 + (esp_random() % 2200);
  }
  float target_x = 0.0f, target_y = 0.0f;
  switch (this->motion_) {
    case EyeMotion::LOOK_LEFT:  target_x = -32.0f; break;
    case EyeMotion::LOOK_RIGHT: target_x =  32.0f; break;
    case EyeMotion::LOOK_UP:    target_y = -28.0f; break;
    case EyeMotion::LOOK_DOWN:  target_y =  28.0f; break;
    case EyeMotion::CRAZY:
      target_x = sinf(this->phase_ * 0.18f) * 42.0f;
      target_y = cosf(this->phase_ * 0.13f) * 32.0f; break;
    case EyeMotion::SLOW_DRIFT:
      target_x = sinf(this->phase_ * 0.025f) * 22.0f;
      target_y = cosf(this->phase_ * 0.020f) * 16.0f; break;
    case EyeMotion::ORBIT:
      target_x = cosf(this->phase_ * 0.08f) * 28.0f;
      target_y = sinf(this->phase_ * 0.08f) * 20.0f; break;
    case EyeMotion::WANDER:
    default:
      target_x = sinf(this->phase_ * 0.045f) * 26.0f;
      target_y = cosf(this->phase_ * 0.038f) * 18.0f; break;
    case EyeMotion::STATIC: case EyeMotion::BLINK_ONLY: case EyeMotion::PULSE: break;
  }
  this->gaze_x_f_ += (target_x - this->gaze_x_f_) * 0.14f;
  this->gaze_y_f_ += (target_y - this->gaze_y_f_) * 0.14f;
  this->gaze_x_ = static_cast<int>(this->gaze_x_f_);
  this->gaze_y_ = static_cast<int>(this->gaze_y_f_);
}

void EyesEngine::draw_frame_() {
  if (this->display_ == nullptr) return;
  auto &it = *this->display_;
  const int w = it.get_width(), h = it.get_height();
  const int cx = w / 2, cy = h / 2;
  const int max_r = (w < h ? w : h) / 2 - 4;
  it.fill(Color(0, 0, 0));
  it.filled_circle(cx, cy, max_r + 2, Color(8, 8, 10));
  if (this->eye_count_ == 1) this->draw_eye_(cx, cy, max_r - 8, true);
  else {
    const int dual_r = max_r / 2 + 6;
    this->draw_eye_(cx - dual_r - 4, cy, dual_r, true);
    this->draw_eye_(cx + dual_r + 4, cy, dual_r, false);
  }
}

void EyesEngine::apply_style_overrides_(int &iris_r, Color &sclera, Color &iris, Color &pupil,
                                        bool &draw_sclera, bool &slit, bool &h_slit, bool &spiral,
                                        bool &robot, bool &scanner, bool &flaming, bool &heart,
                                        bool &wink, float &height_scale) {
  const auto &c = COLORS[this->color_index_];
  iris = Color(c.r, c.g, c.b);
  sclera = Color(240, 240, 245);
  pupil = Color(8, 8, 10);
  draw_sclera = true;
  height_scale = 1.0f;
  switch (this->style_) {
    case EyeStyle::CAT: case EyeStyle::SNAKE: slit = true; break;
    case EyeStyle::ROBOT: robot = true; break;
    case EyeStyle::SCANNER: scanner = true; break;
    case EyeStyle::HEART: heart = true; draw_sclera = false; break;
    case EyeStyle::WINK: wink = true; break;
    case EyeStyle::SLEEPY: height_scale = 0.45f; break;
    case EyeStyle::ANGRY: height_scale = 0.7f; break;
    default: break;
  }
}

void EyesEngine::draw_eye_(int cx, int cy, int radius, bool is_left) {
  if (this->display_ == nullptr) return;
  auto &it = *this->display_;

  int iris_r = radius * 45 / 100;
  Color sclera(240, 240, 245);
  Color iris(150, 100, 40);
  Color pupil(8, 8, 10);
  bool draw_sclera = true, slit = false, h_slit = false, spiral = false;
  bool robot = false, scanner = false, flaming = false, heart = false, wink = false;
  float height_scale = 1.0f;
  this->apply_style_overrides_(iris_r, sclera, iris, pupil, draw_sclera, slit, h_slit, spiral, robot, scanner, flaming, heart, wink, height_scale);

  const int gx = this->gaze_x_;
  const int gy = this->gaze_y_;
  const int lid = this->blinking_ ? (radius * 70 / 100) : this->lid_px_;

  if (draw_sclera) it.filled_circle(cx, cy, radius, sclera);

  const int ix = cx + gx;
  const int iy = cy + gy;
  it.filled_circle(ix, iy, iris_r, iris);
  int pr = iris_r * 40 / 100;
  if (slit) it.filled_rectangle(ix - 2, iy - pr, 4, pr * 2, pupil);
  else it.filled_circle(ix, iy, pr, pupil);

  it.filled_circle(ix - iris_r / 3, iy - iris_r / 3, iris_r / 5, Color(255, 255, 255));

  if (lid > 0 || height_scale < 0.95f) {
    int cover = (height_scale < 0.95f) ? static_cast<int>(radius * (1.0f - height_scale)) : lid;
    if (cover > 0) {
      it.filled_rectangle(cx - radius, cy - radius, radius * 2, cover, Color(0, 0, 0));
      it.filled_rectangle(cx - radius, cy + radius - cover, radius * 2, cover, Color(0, 0, 0));
    }
  }
}

}  // namespace eyes_engine
}  // namespace esphome
