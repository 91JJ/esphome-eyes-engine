#pragma once

// The 16 emotions and the fade-in / hold / fade-out state machine that plays them.
//
// Symbol emotions (joy, love, starstruck, ko, dizzy) replace the eye with an
// animated symbol. Expression emotions blend lid, pupil and gaze targets on top
// of the current design; KEEP means "use the design's own value".

#include "eye_design.h"
#include "esphome/core/helpers.h"

namespace esphome {
namespace eyes_engine {

static constexpr float KEEP = -1000.0f;

enum Symbol : uint8_t { SYMBOL_NONE = 0, SYMBOL_JOY, SYMBOL_HEART, SYMBOL_STAR, SYMBOL_CROSS, SYMBOL_SPIRAL };

struct EmotionDef {
  const char *name;
  uint8_t symbol;
  // Lid targets (0..1 closure, px for tilt / arches) or KEEP.
  float lid_upper;
  float lid_lower;
  float lid_tilt;
  float lid_upper_arch;
  float lid_lower_arch;
  // Multipliers and offsets.
  float pupil_scale;
  float iris_scale;
  float gaze_x;
  float gaze_y;
  float speed_scale;
  float pause_scale;
  float range_scale;
  float jitter;
  float droop;
  float asymmetry;
  float mood;
  float mouth_open;
  float blink_interval_scale;
  bool scan;
  bool tears;
  bool blush;
  bool wink;
  bool no_blink;
};

// Columns: name, symbol, lid upper, lid lower, tilt, upper arch, lower arch, pupil x, iris x, gaze x, gaze y,
//          speed x, pause x, range x, jitter, droop, asymmetry, mood, mouth open, blink interval x,
//          scan, tears, blush, wink, no blink
inline constexpr EmotionDef NEUTRAL{"none", 0, KEEP, KEEP, KEEP, KEEP, KEEP, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1, false, false, false, false, false};

inline constexpr EmotionDef EMOTIONS[] = {
    {"joy", SYMBOL_JOY, KEEP, KEEP, KEEP, KEEP, KEEP, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1, false, false, false, false, false},
    {"love", SYMBOL_HEART, KEEP, KEEP, KEEP, KEEP, KEEP, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1, false, false, false, false, false},
    {"starstruck", SYMBOL_STAR, KEEP, KEEP, KEEP, KEEP, KEEP, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1, false, false, false, false, false},
    {"knockout", SYMBOL_CROSS, KEEP, KEEP, KEEP, KEEP, KEEP, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1, false, false, false, false, false},
    {"dizzy", SYMBOL_SPIRAL, KEEP, KEEP, KEEP, KEEP, KEEP, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1, false, false, false, false, false},
    {"cheerful", 0, 0.04f, 0.62f, KEEP, KEEP, -85, 1.12f, 1, 0, -6, 1, 1, 1, 0, 0, 0, 0.9f, 0, 1, false, false, false, false, false},
    {"wink", 0, KEEP, 0.55f, KEEP, KEEP, -80, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0.7f, 0, 1, false, false, false, true, false},
    {"sad", 0, 0.6f, 0.2f, -40, KEEP, KEEP, 1.2f, 1, 0, 14, 0.4f, 2.2f, 0.5f, 0, 0, 0, -1, 0, 1, false, false, false, false, false},
    {"crying", 0, 0.64f, 0.3f, -44, KEEP, KEEP, 1.25f, 1, 0, 16, 0.35f, 2.5f, 0.4f, 0, 0, 0, -1, 0.35f, 1, false, true, false, false, false},
    {"angry", 0, 0.66f, 0.3f, 50, KEEP, KEEP, 0.7f, 1, 0, 0, 1.6f, 0.5f, 1, 0, 0, 0, -0.8f, 0, 1, false, false, false, false, false},
    {"scared", 0, 0, 0, KEEP, KEEP, KEEP, 0.45f, 0.82f, 0, 0, 2, 0.3f, 1, 1.5f, 0, 0, 0, 1, 1, false, false, false, false, true},
    {"excited", 0, KEEP, KEEP, KEEP, KEEP, KEEP, 1.35f, 1, 0, 0, 2.6f, 0.22f, 1.2f, 1.2f, 0, 0, 0.6f, 0.6f, 0.35f, false, false, false, false, false},
    {"tired", 0, 0.68f, 0.25f, KEEP, KEEP, KEEP, 1, 1, 0, 10, 0.3f, 2.5f, 0.4f, 0, 0.3f, 0, -0.2f, 0, 1, false, false, false, false, false},
    {"suspicious", 0, 0.66f, 0.62f, 12, KEEP, KEEP, 0.85f, 1, 0, 0, 1, 1, 1, 0, 0, 0, -0.4f, 0, 1, true, false, false, false, false},
    {"curious", 0, 0, KEEP, KEEP, KEEP, KEEP, 1.2f, 1, 0, -12, 1.3f, 1, 1, 0, 0, 0.62f, 0.3f, 0, 1, false, false, false, false, false},
    {"shy", 0, 0.45f, KEEP, KEEP, KEEP, KEEP, 1.15f, 1, -24, 18, 0.6f, 1.6f, 0.3f, 0, 0, 0, 0.3f, 0, 1, false, false, true, false, false},
};
inline constexpr int EMOTION_COUNT = sizeof(EMOTIONS) / sizeof(EMOTIONS[0]);
static_assert(EMOTION_COUNT == sizeof(EMOTION_WEIGHT_PARAM) / sizeof(EMOTION_WEIGHT_PARAM[0]), "emotion tables out of sync");

inline int find_emotion(const char *name) {
  for (int i = 0; i < EMOTION_COUNT; i++) {
    if (std::strcmp(EMOTIONS[i].name, name) == 0)
      return i;
  }
  return -1;
}

inline float smoothstep(float x) { return x * x * (3.0f - 2.0f * x); }
inline float random_between(float a, float b) { return a + random_float() * (b - a); }

/// Plays emotions: idle -> fade in -> hold -> fade out -> idle.
class EmotionMachine {
 public:
  enum Phase : uint8_t { IDLE = 0, FADE_IN, HOLD, FADE_OUT };

  /// Starts an emotion by table index. hold = true keeps it until stop() is called.
  void start(int index, uint32_t now, const EyeDesign &d, bool hold) {
    if (index < 0 || index >= EMOTION_COUNT)
      return;
    this->index_ = index;
    this->phase_ = FADE_IN;
    this->t0_ = now;
    this->hold_forever_ = hold;
    float lo = d[P_EMOTION_DURATION_MIN];
    this->hold_ms_ = random_between(lo, std::fmax(lo, d[P_EMOTION_DURATION_MAX])) * 1000.0f;
  }

  /// Fades the current emotion out.
  void stop(uint32_t now) {
    this->hold_forever_ = false;
    if (this->phase_ == FADE_IN || this->phase_ == HOLD) {
      this->phase_ = FADE_OUT;
      this->t0_ = now;
    }
  }

  /// Advances the machine. Returns true on the frame an emotion finished.
  bool update(uint32_t now, const EyeDesign &d, bool auto_cycle, bool any_weight_fallback) {
    if (this->phase_ == IDLE && auto_cycle && (int32_t) (now - this->next_) >= 0) {
      int i = this->pick_(d, any_weight_fallback);
      if (i >= 0) {
        this->start(i, now, d, false);
      } else {
        this->next_ = now + 2000;
      }
    }
    this->symbol_t_ = -1;
    this->blend_ = 0.0f;
    if (this->phase_ == IDLE)
      return false;
    const float trans = std::fmax(1.0f, d[P_EMOTION_TRANSITION]);
    const float t = float(now - this->t0_);
    if (this->phase_ == FADE_IN) {
      this->blend_ = std::fmin(1.0f, t / trans);
      if (t >= trans) {
        this->phase_ = HOLD;
        this->t0_ = now;
      }
    } else if (this->phase_ == HOLD) {
      this->blend_ = 1.0f;
      if (EMOTIONS[this->index_].symbol)
        this->symbol_t_ = int32_t(t);
      if (!this->hold_forever_ && t >= this->hold_ms_) {
        this->phase_ = FADE_OUT;
        this->t0_ = now;
      }
    } else {
      this->blend_ = std::fmax(0.0f, 1.0f - t / trans);
      if (t >= trans) {
        this->phase_ = IDLE;
        this->index_ = -1;
        float lo = d[P_EMOTION_PAUSE_MIN];
        this->next_ = now + uint32_t(random_between(lo, std::fmax(lo, d[P_EMOTION_PAUSE_MAX])) * 1000.0f);
        return true;
      }
    }
    return false;
  }

  /// Schedules the next automatic emotion.
  void schedule(uint32_t at) { this->next_ = at; }

  const EmotionDef &current() const { return this->index_ >= 0 ? EMOTIONS[this->index_] : NEUTRAL; }
  int index() const { return this->index_; }
  Phase phase() const { return this->phase_; }
  /// Linear fade 0..1 (expressions use smoothstep of this; symbols use it to close the lids).
  float blend() const { return this->blend_; }
  /// Milliseconds the symbol has been visible, or -1.
  int32_t symbol_time() const { return this->symbol_t_; }

 protected:
  int pick_(const EyeDesign &d, bool fallback) {
    float weights[EMOTION_COUNT];
    float total = 0;
    int count = 0;
    for (int i = 0; i < EMOTION_COUNT; i++) {
      weights[i] = std::fmax(0.0f, d[EMOTION_WEIGHT_PARAM[i]]);
      total += weights[i];
      if (weights[i] > 0)
        count++;
    }
    if (count == 0) {
      if (!fallback)
        return -1;
      for (int i = 0; i < EMOTION_COUNT; i++)
        weights[i] = 1.0f;
      total = EMOTION_COUNT;
      count = EMOTION_COUNT;
    }
    if (d.choice(P_EMOTION_MODE) == 2) {
      this->sequence_ = (this->sequence_ + 1) % count;
      int seen = 0;
      for (int i = 0; i < EMOTION_COUNT; i++) {
        if (weights[i] > 0 && seen++ == this->sequence_)
          return i;
      }
      return -1;
    }
    float r = random_float() * total;
    int last = -1;
    for (int i = 0; i < EMOTION_COUNT; i++) {
      if (weights[i] <= 0)
        continue;
      last = i;
      r -= weights[i];
      if (r < 0)
        return i;
    }
    return last;
  }

  Phase phase_{IDLE};
  int index_{-1};
  int sequence_{-1};
  bool hold_forever_{false};
  uint32_t t0_{0};
  uint32_t next_{5000};
  float hold_ms_{0};
  float blend_{0};
  int32_t symbol_t_{-1};
};

}  // namespace eyes_engine
}  // namespace esphome
