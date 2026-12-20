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
    this->draw_frame_();
    this->last_update_ = now;
  }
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
  // Blink logic
  if (!this->blinking_ && now > this->blink_timer_) {
    this->blinking_ = true;
    this->lid_px_ = 45;
    this->blink_timer_ = now + 100 + (esp_random() % 40);
  } else if (this->blinking_ && now > this->blink_timer_) {
    this->blinking_ = false;
    this->lid_px_ = 0;
    this->blink_timer_ = now + 1400 + (esp_random() % 2200);
  }

  // Target gaze based on motion mode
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
      // Gaze stays near centre; size handled in draw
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

  // Smooth ease towards target
  this->gaze_x_f_ += (target_x - this->gaze_x_f_) * 0.14f;
  this->gaze_y_f_ += (target_y - this->gaze_y_f_) * 0.14f;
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

  // Clear and circular background mask
  it.fill(Color(0, 0, 0));
  it.filled_circle(centre_x, centre_y, max_r + 2, Color(6, 6, 8));

  if (this->eye_count_ == 1) {
    this->draw_eye_(centre_x, centre_y, max_r - 6, true);
  } else {
    const int dual_r = max_r / 2 + 8;
    this->draw_eye_(centre_x - dual_r - 4, centre_y, dual_r, true);
    this->draw_eye_(centre_x + dual_r + 4, centre_y, dual_r, false);
  }
}

void EyesEngine::apply_style_overrides_(int &iris_r, Color &sclera, Color &iris, Color &pupil,
                                        bool &draw_sclera, bool &slit, bool &h_slit, bool &spiral,
                                        bool &robot, bool &scanner, bool &flaming, bool &heart,
                                        bool &wink, float &height_scale) {
  // Start with selected colour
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
      height_scale = 0.65f;
      break;
    case EyeStyle::HAPPY:
      iris = Color(80, 200, 100);
      height_scale = 0.85f;
      break;
    case EyeStyle::LOVE:
      heart = true;
      iris = Color(220, 40, 80);
      break;
    case EyeStyle::SAD:
      iris = Color(80, 100, 180);
      height_scale = 0.75f;
      break;
    case EyeStyle::SLEEPY:
      height_scale = 0.5f;
      iris = Color(120, 120, 140);
      break;
    case EyeStyle::WINK:
      wink = true;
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
      sclera = Color(255, 220, 100);   // yellow skin
      iris = Color(20, 20, 20);
      iris_r = iris_r * 55 / 100;      // small pupils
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
      sclera = Color(180, 220, 80);    // green skin tone
      iris = Color(80, 140, 40);
      iris_r = iris_r * 110 / 100;
      break;
    case EyeStyle::WALLE:
      draw_sclera = false;
      iris = Color(60, 100, 180);
      iris_r = iris_r * 120 / 100;
      break;
    default:
      break;
  }

  // Motion-driven overrides
  if (this->motion_ == EyeMotion::PULSE) {
    int pulse = 40 + static_cast<int>(fabsf(sinf(this->phase_ * 0.09f)) * 18);
    iris_r = (iris_r * pulse) / 45;
  }
}

void EyesEngine::draw_eye_(int cx, int cy, int radius, bool is_left) {
  auto &it = *this->display_;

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

  this->apply_style_overrides_(iris_r, sclera, iris, pupil, draw_sclera, slit, h_slit,
                               spiral, robot, scanner, flaming, heart, wink, height_scale);

  int gx = this->gaze_x_;
  int gy = this->gaze_y_;
  if (!is_left && this->eye_count_ == 2) gx = -gx;  // mirror for dual

  // Sclera
  if (draw_sclera) {
    it.filled_circle(cx, cy, radius, sclera);
  }

  // Apply height scale (for angry / happy / sleepy etc.) by drawing a slightly squashed iris later
  int draw_iris_r = iris_r;
  if (height_scale < 0.99f) {
    draw_iris_r = static_cast<int>(iris_r * height_scale);
  }

  const int ix = cx + gx;
  const int iy = cy + gy;

  // Wink: force heavy lid on this eye
  bool do_wink = wink && is_left;

  // Iris / special shapes
  if (heart) {
    // Simple heart approximation using two circles + triangle-like bottom
    int hr = iris_r * 70 / 100;
    it.filled_circle(ix - hr / 2, iy - hr / 3, hr / 2, iris);
    it.filled_circle(ix + hr / 2, iy - hr / 3, hr / 2, iris);
    it.filled_triangle(ix - hr, iy, ix + hr, iy, ix, iy + hr, iris);
  } else if (spiral) {
    it.filled_circle(ix, iy, iris_r, iris);
    // Spiral lines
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
  } else if (this->style_ == EyeStyle::KENNY) {
    // Orange hood rings + dark eyes
    it.circle(cx, cy, radius - 2, Color(255, 140, 0));
    it.circle(cx, cy, radius - 6, Color(255, 100, 0));
    it.filled_circle(ix, iy, iris_r * 70 / 100, Color(10, 10, 10));
    it.filled_circle(ix - 4, iy - 3, 3, Color(255, 255, 255));  // tiny highlight
  } else if (this->style_ == EyeStyle::VADER) {
    // Dark mask with glowing red lenses
    it.filled_circle(ix, iy, iris_r, Color(20, 0, 0));
    it.filled_circle(ix, iy, iris_r * 55 / 100, Color(255, 0, 0));
    it.filled_circle(ix, iy, iris_r * 25 / 100, Color(255, 80, 80));
    it.circle(cx, cy, radius - 1, Color(40, 40, 40));
  } else if (this->style_ == EyeStyle::WALLE) {
    // Binocular / camera lens look
    it.filled_circle(ix, iy, iris_r, Color(40, 60, 100));
    it.circle(ix, iy, iris_r - 2, Color(180, 200, 220));
    it.filled_circle(ix, iy, iris_r * 40 / 100, Color(200, 220, 255));
    it.filled_circle(ix - iris_r / 4, iy - iris_r / 4, iris_r / 8, Color(255, 255, 255));
  } else {
    it.filled_circle(ix, iy, draw_iris_r, iris);

    if (slit) {
      it.filled_rectangle(ix - 3, iy - draw_iris_r + 5, 6, draw_iris_r * 2 - 10, pupil);
    } else if (h_slit) {
      it.filled_rectangle(ix - draw_iris_r + 5, iy - 3, draw_iris_r * 2 - 10, 6, pupil);
    } else {
      it.filled_circle(ix, iy, draw_iris_r * 38 / 100, pupil);
      // Specular highlight
      it.filled_circle(ix - draw_iris_r / 5, iy - draw_iris_r / 5, draw_iris_r / 9, Color(255, 255, 255));
    }
  }

  // Simple lid overdraw for blink or wink
  int lid = this->lid_px_;
  if (do_wink) lid = 50;
  if (lid > 0) {
    int lid_h = lid * radius / 55;
    it.filled_rectangle(cx - radius - 2, cy - radius - 2, radius * 2 + 4, lid_h + 2, Color(0, 0, 0));
    it.filled_rectangle(cx - radius - 2, cy + radius - lid_h, radius * 2 + 4, lid_h + 2, Color(0, 0, 0));
  }
}

}  // namespace eyes_engine
}  // namespace esphome
