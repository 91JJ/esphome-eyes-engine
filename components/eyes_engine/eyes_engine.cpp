#include "eyes_engine.h"
#include "esphome/core/log.h"
#include "esphome/core/hal.h"
#include <cmath>
#include <cstring>

namespace esphome {
namespace eyes_engine {

static const char *const TAG = "eyes_engine";

const EyeColor EyesEngine::COLORS[] = {
    {150, 100, 40},   // 0 brown
    {40, 80, 180},    // 1 blue
    {40, 160, 60},    // 2 green
    {180, 140, 60},   // 3 hazel
    {200, 40, 40},    // 4 red
    {220, 200, 40},   // 5 yellow
    {160, 40, 180},   // 6 purple
    {0, 180, 200},    // 7 cyan
    {220, 220, 220},  // 8 white
    {30, 30, 30},     // 9 black
    {220, 100, 20},   // 10 orange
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
    "wander",         // 0
    "static",         // 1
    "blink_only",     // 2
    "look_left",      // 3
    "look_right",     // 4
    "look_up",        // 5
    "look_down",      // 6
    "crazy",          // 7
    "slow_drift",     // 8
    "orbit",          // 9
    "pulse",          // 10
    "manual",         // 11
};

const char *EyesEngine::EMOTION_NAMES[] = {
    "off", "auto",
    "joy", "love", "starstruck", "ko", "dizzy",
    "cheerful", "wink", "sad", "crying", "angry",
    "scared", "excited", "tired", "suspicious", "curious", "shy",
};

void EyesSelect::control(const std::string &value) {
  this->publish_state(value);
  if (this->parent_ != nullptr) this->parent_->on_select(this->kind_, value);
}

void EyesEngine::on_select(const char *kind, const std::string &value) {
  if (strcmp(kind, "style") == 0) this->set_style_by_name(value);
  else if (strcmp(kind, "color") == 0) this->set_color_by_name(value);
  else if (strcmp(kind, "motion") == 0) this->set_motion_by_name(value);
  else if (strcmp(kind, "emotion") == 0) this->set_emotion_by_name(value);
  else if (strcmp(kind, "count") == 0) this->set_eye_count(value == "2" ? 2 : 1);
}

void EyesEngine::setup() {
  ESP_LOGI(TAG, "Eyes Engine setup complete");
  this->last_update_ = millis();
  this->blink_timer_ = millis() + 1800 + (esp_random() % 1200);
  this->lid_current_ = 0.0f;
  this->lid_target_ = 0.0f;
  this->blink_state_ = 0;
}

void EyesEngine::loop() {
  uint32_t now = millis();
  if (now - this->last_update_ >= 16) {
    this->update_animation_();
    this->last_update_ = now;
  }
}

void EyesEngine::dump_config() {
  ESP_LOGCONFIG(TAG, "Eyes Engine:");
  ESP_LOGCONFIG(TAG, "  Style: %s", STYLE_NAMES[static_cast<int>(this->style_)]);
  ESP_LOGCONFIG(TAG, "  Motion: %s", MOTION_NAMES[static_cast<int>(this->motion_)]);
  ESP_LOGCONFIG(TAG, "  Colour index: %d", this->color_index_);
  ESP_LOGCONFIG(TAG, "  Emotion: %s", EMOTION_NAMES[static_cast<int>(this->emotion_)]);
  ESP_LOGCONFIG(TAG, "  Eye count: %d", this->eye_count_);
  ESP_LOGCONFIG(TAG, "  Update interval: %u ms", this->update_interval_ms_);
}

void EyesEngine::set_style(int style) {
  if (style >= 0 && style < static_cast<int>(EyeStyle::STYLE_COUNT)) {
    this->style_ = static_cast<EyeStyle>(style);
  }
}

void EyesEngine::set_color_index(int idx) {
  if (idx >= 0 && idx < 11) this->color_index_ = idx;
}

void EyesEngine::set_motion(int motion) {
  if (motion >= 0 && motion < static_cast<int>(EyeMotion::MOTION_COUNT)) {
    this->motion_ = static_cast<EyeMotion>(motion);
  }
}

void EyesEngine::set_emotion(int emotion) {
  if (emotion >= 0 && emotion < static_cast<int>(EyeEmotion::EMOTION_COUNT)) {
    this->emotion_ = static_cast<EyeEmotion>(emotion);
    this->emotion_phase_ = (emotion == 0) ? 0 : 1;
    this->emotion_t0_ = millis();
    this->emotion_k_ = 0.0f;
  }
}

void EyesEngine::set_emotion_by_name(const std::string &name) {
  for (int i = 0; i < static_cast<int>(EyeEmotion::EMOTION_COUNT); i++) {
    if (name == EMOTION_NAMES[i]) {
      this->set_emotion(i);
      return;
    }
  }
  ESP_LOGW(TAG, "Unknown emotion: %s", name.c_str());
}

void EyesEngine::set_manual_gaze(float x, float y) {
  this->manual_gaze_x_ = std::max(-1.0f, std::min(1.0f, x));
  this->manual_gaze_y_ = std::max(-1.0f, std::min(1.0f, y));
}

void EyesEngine::set_style_by_name(const std::string &name) {
  for (int i = 0; i < static_cast<int>(EyeStyle::STYLE_COUNT); i++) {
    if (name == STYLE_NAMES[i]) {
      this->style_ = static_cast<EyeStyle>(i);
      return;
    }
  }
  ESP_LOGW(TAG, "Unknown style: %s", name.c_str());
}

void EyesEngine::set_motion_by_name(const std::string &name) {
  for (int i = 0; i < static_cast<int>(EyeMotion::MOTION_COUNT); i++) {
    if (name == MOTION_NAMES[i]) {
      this->motion_ = static_cast<EyeMotion>(i);
      return;
    }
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

  // Emotion blend factor (simple fade)
  if (this->emotion_phase_ == 1) {
    uint32_t elapsed = now - this->emotion_t0_;
    if (elapsed < 400) this->emotion_k_ = elapsed / 400.0f;
    else { this->emotion_k_ = 1.0f; this->emotion_phase_ = 2; }
  } else if (this->emotion_phase_ == 2) {
    this->emotion_k_ = 1.0f;
  } else {
    this->emotion_k_ = 0.0f;
  }

  // Smooth blink state machine
  if (this->blink_state_ == 0 && now > this->blink_timer_) {
    this->blink_state_ = 1;
    this->blink_phase_start_ = now;
  } else if (this->blink_state_ == 1) {
    uint32_t elapsed = now - this->blink_phase_start_;
    if (elapsed < 80) {
      this->lid_target_ = (elapsed / 80.0f) * 48.0f;
    } else {
      this->blink_state_ = 2;
      this->blink_phase_start_ = now;
      this->lid_target_ = 48.0f;
    }
  } else if (this->blink_state_ == 2) {
    uint32_t elapsed = now - this->blink_phase_start_;
    if (elapsed > 60) {
      this->blink_state_ = 3;
      this->blink_phase_start_ = now;
    }
  } else if (this->blink_state_ == 3) {
    uint32_t elapsed = now - this->blink_phase_start_;
    if (elapsed < 100) {
      this->lid_target_ = 48.0f - (elapsed / 100.0f) * 48.0f;
    } else {
      this->blink_state_ = 0;
      this->lid_target_ = 0.0f;
      this->blink_timer_ = now + 1400 + (esp_random() % 2200);
    }
  }

  this->lid_current_ += (this->lid_target_ - this->lid_current_) * 0.35f;
  this->lid_px_ = static_cast<int>(this->lid_current_ + 0.5f);

  float target_x = 0.0f;
  float target_y = 0.0f;
  switch (this->motion_) {
    case EyeMotion::LOOK_LEFT:  target_x = -32.0f; break;
    case EyeMotion::LOOK_RIGHT: target_x =  32.0f; break;
    case EyeMotion::LOOK_UP:    target_y = -28.0f; break;
    case EyeMotion::LOOK_DOWN:  target_y =  28.0f; break;
    case EyeMotion::CRAZY:
      target_x = sinf(this->phase_ * 0.18f) * 42.0f;
      target_y = cosf(this->phase_ * 0.13f) * 32.0f;
      break;
    case EyeMotion::SLOW_DRIFT:
      target_x = sinf(this->phase_ * 0.025f) * 22.0f;
      target_y = cosf(this->phase_ * 0.020f) * 16.0f;
      break;
    case EyeMotion::ORBIT:
      target_x = cosf(this->phase_ * 0.08f) * 28.0f;
      target_y = sinf(this->phase_ * 0.08f) * 20.0f;
      break;
    case EyeMotion::PULSE:
      break;
    case EyeMotion::MANUAL:
      target_x = this->manual_gaze_x_ * 36.0f;
      target_y = this->manual_gaze_y_ * 28.0f;
      break;
    case EyeMotion::WANDER:
    default:
      target_x = sinf(this->phase_ * 0.045f) * 26.0f;
      target_y = cosf(this->phase_ * 0.038f) * 18.0f;
      break;
    case EyeMotion::STATIC:
    case EyeMotion::BLINK_ONLY:
      break;
  }

  this->gaze_x_f_ += (target_x - this->gaze_x_f_) * 0.18f;
  this->gaze_y_f_ += (target_y - this->gaze_y_f_) * 0.18f;
  this->gaze_x_ = static_cast<int>(this->gaze_x_f_);
  this->gaze_y_ = static_cast<int>(this->gaze_y_f_);
}

void EyesEngine::draw(display::Display &it) {
  this->display_ = &it;
  this->draw_frame_();
}

void EyesEngine::draw_frame_() {
  if (this->display_ == nullptr) return;
  auto &it = *this->display_;
  const int w = it.get_width();
  const int h = it.get_height();
  const int centre_x = w / 2;
  const int centre_y = h / 2;
  const int max_r = (w < h ? w : h) / 2 - 4;

  it.fill(Color(0, 0, 0));
  it.filled_circle(centre_x, centre_y, max_r + 2, Color(6, 6, 8));

  if (this->eye_count_ == 1) {
    this->draw_eye_(it, centre_x, centre_y, max_r - 6, true);
  } else {
    const int dual_r = max_r / 2 + 8;
    this->draw_eye_(it, centre_x - dual_r - 4, centre_y, dual_r, true);
    this->draw_eye_(it, centre_x + dual_r + 4, centre_y, dual_r, false);
  }
}

void EyesEngine::apply_style_overrides_(int &iris_r, Color &sclera, Color &iris, Color &pupil,
                                        bool &draw_sclera, bool &slit, bool &h_slit, bool &spiral,
                                        bool &robot, bool &scanner, bool &flaming, bool &heart,
                                        bool &wink, float &height_scale, bool &extra_highlight,
                                        bool &spike, bool &toon_outline, bool &glow) {
  const auto &c = COLORS[this->color_index_];
  iris = Color(c.r, c.g, c.b);

  switch (this->style_) {
    case EyeStyle::ANIME:
      iris = Color(80, 160, 220);
      iris_r = iris_r * 118 / 100;
      break;
    case EyeStyle::CAT:
      iris = Color(200, 140, 60);
      slit = true;
      break;
    case EyeStyle::DOE:
      iris = Color(180, 120, 80);
      iris_r = iris_r * 108 / 100;
      break;
    case EyeStyle::DOOM:
      iris = Color(180, 20, 20);
      pupil = Color(255, 200, 0);
      break;
    case EyeStyle::DOOM_SPIRAL:
    case EyeStyle::SPIRAL:
      spiral = true;
      iris = Color(160, 40, 180);
      break;
    case EyeStyle::DRAGON:
      iris = Color(40, 180, 60);
      slit = true;
      iris_r = iris_r * 110 / 100;
      break;
    case EyeStyle::GOAT:
      iris = Color(200, 180, 60);
      h_slit = true;
      break;
    case EyeStyle::SNAKE:
      iris = Color(40, 160, 40);
      slit = true;
      iris_r = iris_r * 80 / 100;
      break;
    case EyeStyle::ROBOT:
      robot = true;
      iris = Color(0, 200, 255);
      break;
    case EyeStyle::SCANNER:
      robot = true;
      scanner = true;
      iris = Color(0, 180, 255);
      break;
    case EyeStyle::FLAMING:
      flaming = true;
      iris = Color(255, 80, 0);
      draw_sclera = false;
      break;
    case EyeStyle::SKULL:
      sclera = Color(28, 28, 30);
      iris = Color(200, 200, 200);
      break;
    case EyeStyle::TERMINATOR:
      iris = Color(200, 20, 20);
      pupil = Color(255, 0, 0);
      break;
    case EyeStyle::MINION:
      iris = Color(40, 40, 200);
      iris_r = iris_r * 132 / 100;
      break;
    case EyeStyle::CYBER:
      draw_sclera = false;
      iris = Color(0, 180, 255);
      glow = true;
      break;
    case EyeStyle::PUMPKIN:
      iris = Color(220, 100, 20);
      sclera = Color(40, 20, 0);
      break;
    case EyeStyle::HEART:
      heart = true;
      iris = Color(220, 40, 80);
      break;
    case EyeStyle::ANGRY:
      iris = Color(200, 40, 40);
      height_scale = 0.62f;
      slit = true;
      break;
    case EyeStyle::ANNOYED:
      iris = Color(180, 80, 40);
      height_scale = 0.70f;
      break;
    case EyeStyle::HAPPY:
      iris = Color(80, 200, 100);
      height_scale = 0.88f;
      break;
    case EyeStyle::LOVE:
      heart = true;
      iris = Color(220, 40, 80);
      break;
    case EyeStyle::SAD:
      iris = Color(80, 100, 180);
      height_scale = 0.72f;
      break;
    case EyeStyle::SLEEPY:
      height_scale = 0.48f;
      iris = Color(120, 120, 140);
      break;
    case EyeStyle::WINK:
      wink = true;
      break;
    case EyeStyle::AWE:
      iris_r = iris_r * 125 / 100;
      height_scale = 1.10f;
      extra_highlight = true;
      break;
    case EyeStyle::DAZED:
      spiral = true;
      iris = Color(140, 100, 180);
      height_scale = 0.90f;
      break;
    case EyeStyle::FURIOUS:
      iris = Color(220, 30, 30);
      height_scale = 0.52f;
      slit = true;
      break;
    case EyeStyle::GLEE:
      iris = Color(255, 180, 40);
      height_scale = 0.92f;
      extra_highlight = true;
      break;
    case EyeStyle::SCARED:
      iris_r = iris_r * 130 / 100;
      height_scale = 1.15f;
      pupil = Color(20, 20, 20);
      break;
    case EyeStyle::SQUINT:
      height_scale = 0.42f;
      iris = Color(160, 120, 60);
      break;
    case EyeStyle::STARSTRUCK:
      extra_highlight = true;
      iris = Color(220, 200, 255);
      iris_r = iris_r * 115 / 100;
      break;
    case EyeStyle::SURPRISED:
      iris_r = iris_r * 128 / 100;
      height_scale = 1.12f;
      pupil = Color(10, 10, 10);
      break;
    case EyeStyle::SUSPICIOUS:
      height_scale = 0.58f;
      iris = Color(100, 80, 140);
      break;
    case EyeStyle::WORRIED:
      height_scale = 0.68f;
      iris = Color(100, 140, 180);
      break;
    case EyeStyle::RAINBOW:
      {
        int hue = (this->phase_ * 3) % 360;
        iris = Color((hue < 120) ? 255 : 0,
                     (hue > 60 && hue < 240) ? 255 : 0,
                     (hue > 180) ? 255 : 0);
      }
      break;
    case EyeStyle::NO_SCLERA:
      draw_sclera = false;
      iris = Color(20, 20, 20);
      break;
    case EyeStyle::FLAT:
      draw_sclera = false;
      iris = Color(30, 30, 30);
      iris_r = iris_r * 120 / 100;
      break;
    case EyeStyle::GLOSSY:
      iris = Color(40, 120, 200);
      extra_highlight = true;
      glow = true;
      break;
    case EyeStyle::FROG:
      iris = Color(40, 180, 40);
      iris_r = iris_r * 125 / 100;
      break;
    case EyeStyle::OWL:
      iris = Color(200, 160, 40);
      iris_r = iris_r * 115 / 100;
      break;
    case EyeStyle::HYPNO:
      spiral = true;
      iris = Color(160, 40, 180);
      break;
    case EyeStyle::PULSE:
      break;
    case EyeStyle::HOMER:
      sclera = Color(255, 220, 100);
      iris = Color(20, 20, 20);
      iris_r = iris_r * 55 / 100;
      break;
    case EyeStyle::KENNY:
      draw_sclera = false;
      iris = Color(30, 30, 30);
      break;
    case EyeStyle::VADER:
      draw_sclera = false;
      iris = Color(40, 0, 0);
      pupil = Color(255, 0, 0);
      break;
    case EyeStyle::SHREK:
      sclera = Color(180, 220, 80);
      iris = Color(80, 140, 40);
      iris_r = iris_r * 110 / 100;
      break;
    case EyeStyle::WALLE:
      draw_sclera = false;
      iris = Color(60, 100, 180);
      iris_r = iris_r * 120 / 100;
      break;
    case EyeStyle::GRINCH:
      iris = Color(40, 180, 40);
      height_scale = 0.55f;
      sclera = Color(20, 60, 20);
      break;
    case EyeStyle::LANTERN:
      flaming = true;
      iris = Color(255, 140, 20);
      draw_sclera = false;
      glow = true;
      break;
    case EyeStyle::FISH:
      iris = Color(80, 160, 200);
      iris_r = iris_r * 90 / 100;
      height_scale = 0.75f;
      break;
    case EyeStyle::FUZZ:
      iris = Color(160, 160, 160);
      extra_highlight = true;
      break;
    case EyeStyle::NAUGA:
      iris = Color(200, 80, 40);
      iris_r = iris_r * 70 / 100;
      break;
    case EyeStyle::NEWT:
      iris = Color(60, 180, 80);
      slit = true;
      iris_r = iris_r * 85 / 100;
      break;
    case EyeStyle::REFLECT:
      extra_highlight = true;
      glow = true;
      iris = Color(180, 200, 220);
      break;
    case EyeStyle::SPIKE:
      spike = true;
      iris = Color(200, 40, 40);
      draw_sclera = false;
      break;
    case EyeStyle::TOON:
      toon_outline = true;
      iris = Color(40, 80, 200);
      iris_r = iris_r * 110 / 100;
      break;
    case EyeStyle::BIG_BLUE:
      iris = Color(40, 80, 220);
      iris_r = iris_r * 140 / 100;
      break;
    case EyeStyle::M4_HAZEL:
      iris = Color(180, 140, 60);
      iris_r = iris_r * 105 / 100;
      extra_highlight = true;
      break;
    default:
      break;
  }

  if (this->motion_ == EyeMotion::PULSE) {
    int pulse = 40 + static_cast<int>(fabsf(sinf(this->phase_ * 0.09f)) * 18);
    iris_r = (iris_r * pulse) / 45;
  }
}

void EyesEngine::draw_eye_(display::Display &it, int cx, int cy, int radius, bool is_left) {
  Color sclera(245, 242, 236);
  Color iris(150, 100, 40);
  Color pupil(8, 8, 10);
  int iris_r = radius * 45 / 100;
  bool draw_sclera = true;
  bool slit = false;
  bool h_slit = false;
  bool spiral = false;
  bool robot = false;
  bool scanner = false;
  bool flaming = false;
  bool heart = false;
  bool wink = false;
  float height_scale = 1.0f;
  bool extra_highlight = false;
  bool spike = false;
  bool toon_outline = false;
  bool glow = false;

  this->apply_style_overrides_(iris_r, sclera, iris, pupil, draw_sclera, slit, h_slit,
                               spiral, robot, scanner, flaming, heart, wink, height_scale,
                               extra_highlight, spike, toon_outline, glow);

  int gx = this->gaze_x_;
  int gy = this->gaze_y_;
  if (!is_left && this->eye_count_ == 2) gx = -gx;

  if (draw_sclera) {
    it.filled_circle(cx, cy, radius, sclera);
  }

  int draw_iris_r = iris_r;
  if (height_scale < 0.99f || height_scale > 1.01f) {
    draw_iris_r = static_cast<int>(iris_r * height_scale);
  }

  const int ix = cx + gx;
  const int iy = cy + gy;

  bool do_wink = wink && is_left;

  if (heart) {
    int hr = iris_r * 70 / 100;
    it.filled_circle(ix - hr / 2, iy - hr / 3, hr / 2, iris);
    it.filled_circle(ix + hr / 2, iy - hr / 3, hr / 2, iris);
    it.filled_triangle(ix - hr, iy, ix + hr, iy, ix, iy + hr, iris);
  } else if (spiral) {
    it.filled_circle(ix, iy, iris_r, iris);
    for (int i = 0; i < 12; i++) {
      float a = i * 0.52f + this->phase_ * 0.04f;
      int r1 = iris_r * (20 + i * 5) / 100;
      int r2 = r1 + 6;
      it.line(ix + static_cast<int>(cosf(a) * r1), iy + static_cast<int>(sinf(a) * r1),
              ix + static_cast<int>(cosf(a + 0.3f) * r2), iy + static_cast<int>(sinf(a + 0.3f) * r2),
              Color(255, 255, 255));
    }
  } else if (robot) {
    it.filled_circle(ix, iy, iris_r, iris);
    it.circle(ix, iy, iris_r - 3, Color(0, 255, 255));
    it.circle(ix, iy, iris_r / 2, Color(0, 160, 255));
    it.filled_circle(ix, iy, 7, Color(255, 255, 255));
    if (scanner) {
      int scan_y = iy + static_cast<int>(sinf(this->phase_ * 0.22f) * (iris_r - 8));
      it.line(ix - iris_r + 5, scan_y, ix + iris_r - 5, scan_y, Color(0, 255, 255));
    }
  } else if (flaming) {
    it.filled_circle(ix, iy, iris_r - 4, Color(255, 50, 0));
    it.filled_circle(ix, iy, iris_r / 2, Color(255, 180, 20));
    for (int a = 0; a < 10; a++) {
      float ang = a * 0.628f + this->phase_ * 0.06f;
      int fx = ix + static_cast<int>(cosf(ang) * (iris_r + 5));
      int fy = iy + static_cast<int>(sinf(ang) * (iris_r + 5));
      it.filled_circle(fx, fy, 3, Color(255, 120, 0));
    }
  } else if (spike) {
    it.filled_circle(ix, iy, iris_r - 2, iris);
    for (int a = 0; a < 8; a++) {
      float ang = a * 0.785f + this->phase_ * 0.02f;
      int sx = ix + static_cast<int>(cosf(ang) * (iris_r + 4));
      int sy = iy + static_cast<int>(sinf(ang) * (iris_r + 4));
      it.filled_circle(sx, sy, 4, Color(255, 60, 20));
    }
  } else if (this->style_ == EyeStyle::KENNY) {
    it.circle(cx, cy, radius - 2, Color(255, 140, 0));
    it.circle(cx, cy, radius - 6, Color(255, 100, 0));
    it.filled_circle(ix, iy, iris_r * 70 / 100, Color(10, 10, 10));
    it.filled_circle(ix - 4, iy - 3, 3, Color(255, 255, 255));
  } else if (this->style_ == EyeStyle::VADER) {
    it.filled_circle(ix, iy, iris_r, Color(20, 0, 0));
    it.filled_circle(ix, iy, iris_r * 55 / 100, Color(255, 0, 0));
    it.filled_circle(ix, iy, iris_r * 25 / 100, Color(255, 80, 80));
    it.circle(cx, cy, radius - 1, Color(40, 40, 40));
  } else if (this->style_ == EyeStyle::WALLE) {
    it.filled_circle(ix, iy, iris_r, Color(40, 60, 100));
    it.circle(ix, iy, iris_r - 2, Color(180, 200, 220));
    it.filled_circle(ix, iy, iris_r * 40 / 100, Color(200, 220, 255));
    it.filled_circle(ix - iris_r / 4, iy - iris_r / 4, iris_r / 8, Color(255, 255, 255));
  } else {
    if (glow) {
      it.filled_circle(ix, iy, draw_iris_r + 6, Color(iris.r / 3, iris.g / 3, iris.b / 3));
    }
    it.filled_circle(ix, iy, draw_iris_r, iris);

    if (toon_outline) {
      it.circle(ix, iy, draw_iris_r + 1, Color(0, 0, 0));
      it.circle(ix, iy, draw_iris_r + 2, Color(255, 255, 255));
    }

    if (slit) {
      it.filled_rectangle(ix - 3, iy - draw_iris_r + 5, 6, draw_iris_r * 2 - 10, pupil);
    } else if (h_slit) {
      it.filled_rectangle(ix - draw_iris_r + 5, iy - 3, draw_iris_r * 2 - 10, 6, pupil);
    } else {
      it.filled_circle(ix, iy, draw_iris_r * 38 / 100, pupil);
      it.filled_circle(ix - draw_iris_r / 5, iy - draw_iris_r / 5, draw_iris_r / 9, Color(255, 255, 255));
      if (extra_highlight) {
        it.filled_circle(ix - draw_iris_r / 4, iy - draw_iris_r / 3, draw_iris_r / 12, Color(255, 255, 255));
        it.filled_circle(ix + draw_iris_r / 6, iy - draw_iris_r / 6, draw_iris_r / 14, Color(255, 255, 255));
      }
    }
  }

  int lid = this->lid_px_;
  if (do_wink) lid = 50;
  if (lid > 0) {
    int lid_h = lid * radius / 55;
    it.filled_rectangle(cx - radius - 2, cy - radius - 2, radius * 2 + 4, lid_h + 2, Color(0, 0, 0));
    it.filled_rectangle(cx - radius - 2, cy + radius - lid_h, radius * 2 + 4, lid_h + 2, Color(0, 0, 0));
    if (lid_h > 4) {
      it.filled_rectangle(cx - radius / 2, cy - radius - 1, radius, lid_h / 2, Color(0, 0, 0));
      it.filled_rectangle(cx - radius / 2, cy + radius - lid_h / 2, radius, lid_h / 2, Color(0, 0, 0));
    }
  }

  // Emotion overlays
  if (this->emotion_ != EyeEmotion::OFF && this->emotion_k_ > 0.1f) {
    if (this->emotion_ == EyeEmotion::JOY || this->emotion_ == EyeEmotion::LOVE ||
        this->emotion_ == EyeEmotion::STARSTRUCK || this->emotion_ == EyeEmotion::KO ||
        this->emotion_ == EyeEmotion::DIZZY) {
      uint8_t sym = 1;
      if (this->emotion_ == EyeEmotion::LOVE) sym = 2;
      else if (this->emotion_ == EyeEmotion::STARSTRUCK) sym = 3;
      else if (this->emotion_ == EyeEmotion::KO) sym = 4;
      else if (this->emotion_ == EyeEmotion::DIZZY) sym = 5;
      this->draw_symbol_(it, ix, iy, iris_r, sym, this->emotion_k_);
    }
    if (this->emotion_ == EyeEmotion::CRYING && this->emotion_k_ > 0.3f) {
      this->draw_tear_(it, ix + 8, iy + iris_r / 2, 6);
      this->draw_tear_(it, ix - 6, iy + iris_r / 2 + 4, 5);
    }
  }
}

void EyesEngine::draw_symbol_(display::Display &it, int cx, int cy, int r, uint8_t sym, float t) {
  Color c(255, 255, 255);
  int s = static_cast<int>(r * (0.7f + 0.3f * t));
  if (sym == 1) {
    it.line(cx - s, cy - s / 2, cx - s / 2, cy, c);
    it.line(cx - s / 2, cy, cx - s, cy + s / 2, c);
    it.line(cx + s, cy - s / 2, cx + s / 2, cy, c);
    it.line(cx + s / 2, cy, cx + s, cy + s / 2, c);
  } else if (sym == 2) {
    it.filled_circle(cx - s / 3, cy - s / 4, s / 3, Color(255, 40, 80));
    it.filled_circle(cx + s / 3, cy - s / 4, s / 3, Color(255, 40, 80));
    it.filled_triangle(cx - s, cy, cx + s, cy, cx, cy + s, Color(255, 40, 80));
  } else if (sym == 3) {
    for (int i = 0; i < 5; i++) {
      float a = i * 1.256f + this->phase_ * 0.02f;
      it.line(cx, cy, cx + static_cast<int>(cosf(a) * s), cy + static_cast<int>(sinf(a) * s), Color(255, 220, 40));
    }
  } else if (sym == 4) {
    it.line(cx - s, cy - s, cx + s, cy + s, Color(200, 0, 0));
    it.line(cx - s, cy + s, cx + s, cy - s, Color(200, 0, 0));
  } else if (sym == 5) {
    for (int i = 0; i < 16; i++) {
      float a = i * 0.4f + this->phase_ * 0.05f;
      int rr = s * i / 16;
      it.line(cx + static_cast<int>(cosf(a) * rr), cy + static_cast<int>(sinf(a) * rr),
              cx + static_cast<int>(cosf(a + 0.3f) * (rr + 4)), cy + static_cast<int>(sinf(a + 0.3f) * (rr + 4)),
              Color(180, 100, 255));
    }
  }
}

void EyesEngine::draw_tear_(display::Display &it, int x, int y, int size) {
  it.filled_circle(x, y, size, Color(80, 160, 255));
  it.filled_triangle(x - size, y, x + size, y, x, y + size * 2, Color(80, 160, 255));
}

}  // namespace eyes_engine
}  // namespace esphome
