#include "eyes_engine.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>

#include "esphome/core/hal.h"
#include "esphome/core/log.h"

namespace esphome {
namespace eyes_engine {

static const char *const TAG = "eyes_engine";

void EyesSelect::control(const std::string &value) { this->parent_->on_select(this->kind_, value); }
void EyesNumber::control(float value) { this->parent_->on_number(this->kind_, value); }

// ------------------------------------------------------------------ configuration
void EyesEngine::set_eye_count(int count) { this->eye_count_ = count >= 2 ? 2 : 1; }

void EyesEngine::set_style_by_name(const std::string &name) {
  int i = find_preset(name.c_str());
  if (i < 0) {
    ESP_LOGW(TAG, "Unknown style '%s', keeping '%s'", name.c_str(), PRESETS[this->preset_index_].name);
    return;
  }
  this->preset_index_ = i;
  this->ready_ = false;
}

void EyesEngine::set_color_by_name(const std::string &name) {
  for (int i = 0; i < COLOR_COUNT; i++) {
    if (name == COLOR_NAMES[i]) {
      this->color_index_ = i;
      this->ready_ = false;
      return;
    }
  }
  ESP_LOGW(TAG, "Unknown colour '%s'", name.c_str());
}

void EyesEngine::set_motion_by_name(const std::string &name) {
  for (int i = 0; i < MOTION_COUNT; i++) {
    if (name == MOTION_NAMES[i]) {
      this->motion_ = static_cast<Motion>(i);
      return;
    }
  }
  ESP_LOGW(TAG, "Unknown motion '%s'", name.c_str());
}

void EyesEngine::set_emotion_by_name(const std::string &name) {
  if (name == "off") {
    this->emotion_mode_ = EMOTION_OFF;
    this->fixed_emotion_ = -1;
    this->emotions_.stop(millis());
  } else if (name == "auto") {
    this->emotion_mode_ = EMOTION_AUTO;
    this->fixed_emotion_ = -1;
    this->emotions_.stop(millis());
  } else {
    int i = find_emotion(name.c_str());
    if (i < 0) {
      ESP_LOGW(TAG, "Unknown emotion '%s'", name.c_str());
      return;
    }
    this->emotion_mode_ = EMOTION_FIXED;
    this->fixed_emotion_ = i;
    this->emotions_.start(i, millis(), this->design_, true);
  }
}

void EyesEngine::set_layout_by_name(const std::string &name) {
  if (name == "face") {
    this->layout_ = 1;
  } else if (name == "eyes") {
    this->layout_ = 0;
  } else {
    ESP_LOGW(TAG, "Unknown layout '%s' (use eyes or face)", name.c_str());
    return;
  }
  this->ready_ = false;
}

void EyesEngine::set_param_by_name(const std::string &name, float value) {
  int p = find_param(name.c_str());
  if (p < 0) {
    ESP_LOGW(TAG, "Unknown design parameter '%s'", name.c_str());
    return;
  }
  for (auto &o : this->overrides_) {
    if (o.first == p) {
      o.second = value;
      this->ready_ = false;
      return;
    }
  }
  this->overrides_.emplace_back(uint8_t(p), value);
  this->ready_ = false;
}

void EyesEngine::add_select(EyesSelect *sel, SelectKind kind) {
  sel->set_kind(kind);
  sel->set_parent(this);
  this->selects_[static_cast<int>(kind)] = sel;
}

void EyesEngine::add_number(EyesNumber *num, NumberKind kind) {
  num->set_kind(kind);
  num->set_parent(this);
  this->numbers_[static_cast<int>(kind)] = num;
}

// ------------------------------------------------------------------ runtime API
void EyesEngine::set_manual_gaze(float x, float y) {
  this->manual_x_ = std::max(-1.0f, std::min(1.0f, x));
  this->manual_y_ = std::max(-1.0f, std::min(1.0f, y));
  if (this->motion_ != Motion::MANUAL) {
    this->motion_ = Motion::MANUAL;
    this->publish_state_(SelectKind::MOTION);
  }
}

void EyesEngine::trigger_emotion(const std::string &name) {
  int i = find_emotion(name.c_str());
  if (i >= 0)
    this->emotions_.start(i, millis(), this->design_, false);
}

void EyesEngine::blink() {
  this->blinking_ = true;
  this->blink_t0_ = millis();
}

void EyesEngine::on_select(SelectKind kind, const std::string &value) {
  switch (kind) {
    case SelectKind::STYLE: {
      int i = find_preset(value.c_str());
      if (i < 0)
        return;
      this->preset_index_ = i;
      this->overrides_.clear();  // a new style starts from its own preset values
      this->layout_ = -1;
      this->rebuild_design_();
      this->publish_state_(SelectKind::LAYOUT);
      break;
    }
    case SelectKind::COLOR:
      this->set_color_by_name(value);
      this->rebuild_design_();
      break;
    case SelectKind::MOTION:
      this->set_motion_by_name(value);
      break;
    case SelectKind::COUNT:
      this->set_eye_count(atoi(value.c_str()));
      break;
    case SelectKind::EMOTION:
      this->set_emotion_by_name(value);
      break;
    case SelectKind::LAYOUT:
      this->set_layout_by_name(value);
      this->rebuild_design_();
      break;
  }
  this->publish_state_(kind);
}

void EyesEngine::on_number(NumberKind kind, float value) {
  float x = this->manual_x_, y = this->manual_y_;
  if (kind == NumberKind::GAZE_X) {
    x = value / 100.0f;
  } else {
    y = value / 100.0f;
  }
  this->set_manual_gaze(x, y);
  if (this->numbers_[static_cast<int>(kind)] != nullptr)
    this->numbers_[static_cast<int>(kind)]->publish_state(value);
}

std::string EyesEngine::select_value_(SelectKind kind) const {
  switch (kind) {
    case SelectKind::STYLE:
      return PRESETS[this->preset_index_].name;
    case SelectKind::COLOR:
      return COLOR_NAMES[this->color_index_];
    case SelectKind::MOTION:
      return MOTION_NAMES[static_cast<int>(this->motion_)];
    case SelectKind::COUNT:
      return this->eye_count_ == 2 ? "2" : "1";
    case SelectKind::EMOTION:
      if (this->emotion_mode_ == EMOTION_FIXED && this->fixed_emotion_ >= 0)
        return EMOTIONS[this->fixed_emotion_].name;
      return this->emotion_mode_ == EMOTION_AUTO ? "auto" : "off";
    case SelectKind::LAYOUT:
      return this->design_.choice(P_LAYOUT) == 1 ? "face" : "eyes";
  }
  return "";
}

void EyesEngine::publish_state_(SelectKind kind) {
  EyesSelect *sel = this->selects_[static_cast<int>(kind)];
  if (sel != nullptr)
    sel->publish_state(this->select_value_(kind));
}

// ------------------------------------------------------------------ lifecycle
void EyesEngine::rebuild_design_() {
  this->design_.apply(PRESETS[this->preset_index_]);
  if (this->color_index_ > 0)
    this->design_.tint(COLOR_VALUES[this->color_index_]);
  for (const auto &o : this->overrides_)
    this->design_.v[o.first] = o.second;
  if (this->layout_ >= 0)
    this->design_.v[P_LAYOUT] = float(this->layout_);
  this->palette_.build(this->design_);
  this->ready_ = true;
}

void EyesEngine::setup() {
  this->rebuild_design_();
  const uint32_t now = millis();
  this->blink_at_ = now + 1500;
  this->saccade_at_ = now;
  this->scream_at_ = now + 3000;
  this->emotions_.schedule(now + 5000);
  if (this->emotion_mode_ == EMOTION_FIXED && this->fixed_emotion_ >= 0)
    this->emotions_.start(this->fixed_emotion_, now, this->design_, true);
  this->tick_(now);
  for (int k = 0; k < 6; k++)
    this->publish_state_(static_cast<SelectKind>(k));
  for (auto *num : this->numbers_) {
    if (num != nullptr)
      num->publish_state(0);
  }
}

void EyesEngine::loop() {
  this->loop_count_++;
  // While a display is drawing, the animation advances once at the start of
  // each frame (see draw()). Without one, keep timers and emotions running.
  const uint32_t now = millis();
  if (now - this->last_draw_ms_ > 250 && now - this->last_tick_ >= this->update_interval_ms_) {
    this->last_tick_ = now;
    this->tick_(now);
  }
}

void EyesEngine::dump_config() {
  ESP_LOGCONFIG(TAG, "Eyes Engine:");
  ESP_LOGCONFIG(TAG, "  Style: %s (%s)", PRESETS[this->preset_index_].name, PRESETS[this->preset_index_].group);
  ESP_LOGCONFIG(TAG, "  Layout: %s", this->design_.choice(P_LAYOUT) == 1 ? "face" : "eyes");
  ESP_LOGCONFIG(TAG, "  Screens: %d, eyes per screen: %d", this->screens_, this->eye_count_);
  ESP_LOGCONFIG(TAG, "  Colour: %s, motion: %s", COLOR_NAMES[this->color_index_],
                MOTION_NAMES[static_cast<int>(this->motion_)]);
  ESP_LOGCONFIG(TAG, "  Parameter overrides: %u", unsigned(this->overrides_.size()));
  ESP_LOGCONFIG(TAG, "  Update interval: %ums", unsigned(this->update_interval_ms_));
}

// ------------------------------------------------------------------ animation
void EyesEngine::choose_target_(uint32_t now) {
  const EyeDesign &d = this->design_;
  const float rx = d[P_GAZE_RANGE_X] * this->range_mul_, ry = d[P_GAZE_RANGE_Y] * this->range_mul_;
  if (random_float() * 100 < d[P_CENTRE_CHANCE]) {
    this->tx_ = 0;
    this->ty_ = 0;
  } else {
    float x = random_between(-rx, rx), y = random_between(-ry, ry);
    float e = (rx > 0 ? (x / rx) * (x / rx) : 0) + (ry > 0 ? (y / ry) * (y / ry) : 0);
    if (e > 1) {
      x /= std::sqrt(e);
      y /= std::sqrt(e);
    }
    this->tx_ = x;
    this->ty_ = y;
  }
  const float lo = d[P_SACCADE_PAUSE_MIN];
  this->saccade_at_ = now + uint32_t(random_between(lo, std::max(lo, d[P_SACCADE_PAUSE_MAX])) * this->pause_mul_);
}

static inline bool reached(uint32_t now, uint32_t at) { return int32_t(now - at) >= 0; }

void EyesEngine::tick_(uint32_t now) {
  if (!this->ready_)
    this->rebuild_design_();
  const EyeDesign &d = this->design_;
  const float dt = this->last_frame_ms_ ? std::min(100.0f, float(now - this->last_frame_ms_)) : 16.0f;
  this->last_frame_ms_ = now;
  const bool hood = d.choice(P_LAYOUT) == 1 && d.choice(P_MASK_STYLE) == 1;
  const bool hood_active = hood && d.choice(P_MASK_ANIM) == 1;
  const float blink_lo = d[P_BLINK_INTERVAL_MIN], blink_hi = std::max(blink_lo, d[P_BLINK_INTERVAL_MAX]);

  // Emotions
  // "auto" follows the design's own emotion mode and weights.
  const bool auto_cycle = this->emotion_mode_ == EMOTION_AUTO && d.choice(P_EMOTION_MODE) > 0;
  if (this->emotions_.update(now, d, auto_cycle, false))
    this->blink_at_ = now + uint32_t(random_between(blink_lo, blink_hi));
  const EmotionDef &E = this->emotions_.current();
  const float ek = this->emotions_.blend();
  const uint8_t symbol = E.symbol;
  const float kk = symbol ? 0.0f : smoothstep(ek);
  auto mix = [kk](float base, float target) { return target == KEEP ? base : base + (target - base) * kk; };
  auto mul = [kk](float v) { return 1.0f + (v - 1.0f) * kk; };

  // Gaze
  this->range_mul_ = mul(E.range_scale);
  this->pause_mul_ = mul(E.pause_scale);
  const bool manual = this->motion_ == Motion::MANUAL;
  if (hood_active && d.choice(P_MASK_MOUTH) == 2 && !manual && reached(now, this->scream_at_) &&
      std::fabs(this->gx_) > 10 && std::fabs(this->tx_ - this->gx_) < 1 && std::fabs(this->ty_ - this->gy_) < 1) {
    this->scream_active_ = true;
    this->scream_t0_ = now;
    this->scream_at_ = now + 7000;
    this->tx_ = this->gx_;
    this->ty_ = this->gy_;
    this->saccade_at_ = now + 1740;
  }
  const float rx = d[P_GAZE_RANGE_X] > 0 ? d[P_GAZE_RANGE_X] : 30, ry = d[P_GAZE_RANGE_Y] > 0 ? d[P_GAZE_RANGE_Y] : 20;
  const float t = float(now);
  switch (this->motion_) {
    case Motion::MANUAL: {
      float x = this->manual_x_, y = this->manual_y_, e = x * x + y * y;
      if (e > 1) {
        x /= std::sqrt(e);
        y /= std::sqrt(e);
      }
      this->tx_ = x * d[P_GAZE_RANGE_X];
      this->ty_ = y * d[P_GAZE_RANGE_Y];
      break;
    }
    case Motion::WANDER:
    case Motion::PULSE:
      if (reached(now, this->saccade_at_))
        this->choose_target_(now);
      break;
    case Motion::LOOK_LEFT:
      this->tx_ = -rx;
      this->ty_ = 0;
      break;
    case Motion::LOOK_RIGHT:
      this->tx_ = rx;
      this->ty_ = 0;
      break;
    case Motion::LOOK_UP:
      this->tx_ = 0;
      this->ty_ = -ry;
      break;
    case Motion::LOOK_DOWN:
      this->tx_ = 0;
      this->ty_ = ry;
      break;
    case Motion::CRAZY:
      this->tx_ = std::sin(t * 0.0072f) * rx;
      this->ty_ = std::cos(t * 0.0052f) * ry;
      break;
    case Motion::SLOW_DRIFT:
      this->tx_ = std::sin(t * 0.001f) * rx * 0.6f;
      this->ty_ = std::cos(t * 0.0008f) * ry * 0.6f;
      break;
    case Motion::ORBIT:
      this->tx_ = std::cos(t * 0.0032f) * rx * 0.8f;
      this->ty_ = std::sin(t * 0.0032f) * ry * 0.8f;
      break;
    default:  // STATIC, BLINK_ONLY
      if (hood_active) {
        if (reached(now, this->saccade_at_))
          this->choose_target_(now);
      } else {
        this->tx_ = 0;
        this->ty_ = 0;
      }
      break;
  }
  const float sp = std::min(0.95f, d[P_GAZE_SPEED] / 100.0f * mul(E.speed_scale));
  const float k = 1.0f - std::pow(1.0f - sp, dt / 33.0f);
  this->gx_ += (this->tx_ - this->gx_) * k;
  this->gy_ += (this->ty_ - this->gy_) * k;

  // Blink: triangle profile, optional quick double blink.
  float blink = 0;
  const auto phase = this->emotions_.phase();
  if (symbol && phase != EmotionMachine::IDLE) {
    blink = phase == EmotionMachine::HOLD ? 1.0f : ek;
  } else {
    const bool allowed = !hood || hood_active;
    if (!this->blinking_ && allowed && reached(now, this->blink_at_) && !(E.no_blink && kk > 0.5f)) {
      this->blinking_ = true;
      this->blink_t0_ = now;
    }
    if (this->blinking_) {
      const float bt = float(now - this->blink_t0_), dur = std::max(1.0f, d[P_BLINK_DURATION]);
      if (bt >= dur) {
        this->blinking_ = false;
        const bool twice = random_float() * 100 < d[P_DOUBLE_BLINK_CHANCE];
        this->blink_at_ = now + (twice ? 120u : uint32_t(random_between(blink_lo, blink_hi) * mul(E.blink_interval_scale)));
      } else {
        const float half = dur / 2;
        blink = bt < half ? bt / half : (dur - bt) / half;
      }
    }
  }

  // Expression
  float gx = this->gx_ + E.gaze_x * kk, gy = this->gy_ + E.gaze_y * kk;
  if (E.scan)
    gx += ((d[P_GAZE_RANGE_X] > 0 ? d[P_GAZE_RANGE_X] : 30) * std::sin(t * 6.2832f / 2600.0f) - gx) * kk;
  if (E.jitter > 0 && kk > 0) {
    gx += (random_float() * 2 - 1) * E.jitter * kk * 2;
    gy += (random_float() * 2 - 1) * E.jitter * kk * 2;
  }
  float up = mix(d[P_LID_UPPER] / 100.0f, E.lid_upper);
  const float lo = mix(d[P_LID_LOWER] / 100.0f, E.lid_lower);
  if (E.droop > 0)
    up = std::min(0.95f, up + E.droop * kk * 0.5f * (1 + std::sin(t * 6.2832f / 2600.0f)));
  float breath_amount = d[P_BREATHING], breath_ms = std::max(100.0f, d[P_BREATHING_PERIOD]);
  if (this->motion_ == Motion::PULSE) {
    breath_amount = std::max(breath_amount, 30.0f);
    breath_ms = 1200;
  }
  const float breath = 1 + breath_amount / 100.0f * std::sin(t * 6.2832f / breath_ms);

  Look base;
  base.tilt = mix(d[P_LID_TILT], E.lid_tilt);
  base.arch = mix(d[P_LID_UPPER_ARCH], E.lid_upper_arch);
  base.lower_arch = mix(d[P_LID_LOWER_ARCH], E.lid_lower_arch);
  base.pupil = breath * mul(E.pupil_scale);
  base.iris = mul(E.iris_scale);
  base.tears = E.tears ? kk : 0;
  base.blush = E.blush ? kk : 0;
  base.mood = E.mood * kk;
  base.mouth_open = E.mouth_open * kk;
  auto look = [&](int side) {
    Look L = base;
    const float u = std::min(0.95f, up + (side < 0 ? E.asymmetry * kk : 0));
    const float b = (E.wink && side < 0) ? std::max(blink, kk) : blink;
    L.upper = u + (1 - u) * b;
    L.lower = lo + (1 - lo) * b;
    L.blink = b;
    return L;
  };

  this->frame_.now = now;
  this->frame_.gx = gx;
  this->frame_.gy = gy;
  this->frame_.left = look(1);
  this->frame_.right = look(-1);
  this->frame_.symbol = symbol;
  this->frame_.symbol_t = this->emotions_.symbol_time();
  this->frame_.scream_t = this->scream_active_ ? int32_t(now - this->scream_t0_) : -1;
  if (this->scream_active_ && now - this->scream_t0_ > 2000)
    this->scream_active_ = false;
}

// ------------------------------------------------------------------ drawing
void EyesEngine::draw(display::Display &it, int screen) {
  const uint32_t now = millis();
  if (!this->ready_)
    this->tick_(now);
  const int W = it.get_width(), H = it.get_height();
  if (W <= 0 || H <= 0)
    return;

  // Partial-buffer drivers (mipi_spi without PSRAM) call the lambda once per
  // horizontal strip, top to bottom, all within one update. The animation is
  // advanced only on the first call of an update, so every strip of the frame
  // shows the same moment and the eye can never be split across strips. The
  // right display reuses the frame of the left one, so both eyes stay in step.
  StripTracker &tr = this->strips_[screen ? 1 : 0];
  if (tr.loop != this->loop_count_) {
    tr.last_calls = tr.calls;
    tr.calls = 0;
    tr.loop = this->loop_count_;
    if (screen == 0 || now - this->last_draw_ms_ > 500) {
      this->tick_(now);
      this->last_tick_ = now;
      this->last_draw_ms_ = now;
    }
  }

  // After one full update we know how many strips there are and only paint
  // the rows this call can possibly write. Rotated panels
  // always paint everything.
  const int strip = tr.calls++;
  int y0 = 0, y1 = H;
  const int n = tr.last_calls;
  if (n > 1 && strip < n && it.get_rotation() == display::DISPLAY_ROTATION_0_DEGREES) {
    const int min_rows = (H + n - 1) / n;            // smallest strip height giving n strips
    const int max_rows = (H + n - 2) / (n - 1) - 1;  // largest strip height giving n strips
    y0 = std::min(H, strip * min_rows);
    y1 = std::min(H, (strip + 1) * std::max(min_rows, max_rows));
  }

  const bool face = this->design_.choice(P_LAYOUT) == 1;
  const bool pair = this->screens_ == 1 && this->eye_count_ == 2 && !face;
  const float half = W / 2.0f;
  const float s = pair ? std::min(half, float(H)) / 240.0f : std::min(W, H) / 240.0f;

  // Paint a band of rows in RAM (black wherever the design does not reach),
  // then send it in one go.
  static constexpr int BAND_ROWS = 16;
  if (this->band_.size() < size_t(W) * BAND_ROWS)
    this->band_.assign(size_t(W) * BAND_ROWS, 0);
  uint16_t *band = this->band_.data();
  for (int b0 = y0; b0 < y1; b0 += BAND_ROWS) {
    const int b1 = std::min(y1, b0 + BAND_ROWS);
    std::fill_n(band, size_t(W) * (b1 - b0), uint16_t(0));
    if (pair) {
      for (int i = 0; i < 2; i++) {
        const float ox = i * half + (half - 240 * s) / 2, oy = (H - 240 * s) / 2;
        Raster g(band, W, ox, oy, s, int(i * half), b0, int((i + 1) * half), b1);
        render_scene(g, this->design_, this->palette_, this->frame_, i == 0 ? 1 : -1, false);
      }
    } else {
      Raster g(band, W, (W - 240 * s) / 2, (H - 240 * s) / 2, s, 0, b0, W, b1);
      render_scene(g, this->design_, this->palette_, this->frame_, screen == 0 ? 1 : -1, this->screens_ == 1);
    }
    this->flush_band_(it, b0, b1 - b0);
  }
}

void EyesEngine::flush_band_(display::Display &it, int y0, int rows) {
  const int W = it.get_width();
  const uint16_t *px = this->band_.data();
#if ESPHOME_VERSION_CODE >= VERSION_CODE(2026, 11, 0)
  // Block copy: buffered drivers such as mipi_spi copy whole rows at once.
  it.draw_pixels_at(0, y0, W, rows, reinterpret_cast<const uint8_t *>(px), display::COLOR_BITNESS_565, true);
#else
  // Older ESPHome: one pixel at a time, but still only once per pixel.
  uint16_t last = px[0];
  Color c = from_wire565(last);
  for (int y = 0; y < rows; y++) {
    for (int x = 0; x < W; x++, px++) {
      if (*px != last) {
        last = *px;
        c = from_wire565(last);
      }
      it.draw_pixel_at(x, y0 + y, c);
    }
  }
#endif
}

}  // namespace eyes_engine
}  // namespace esphome
