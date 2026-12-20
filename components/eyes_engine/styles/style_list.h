#pragma once

// Central list of available eye styles.
// Each style can later live in its own file under styles/ for selective inclusion.
// The GitHub Pages generator will use this list (or a matching manifest) so users
// can choose only the eyes they want.

namespace esphome {
namespace eyes_engine {

// Keep this in sync with EyeStyle enum and STYLE_NAMES in eyes_engine.cpp
static const char *const AVAILABLE_STYLES[] = {
    "defaultEye",
    "animeEye",
    "catEye",
    "doeEye",
    "doomEye",
    "doomSpiral",
    "dragonEye",
    "goatEye",
    "snakeEye",
    "robotEye",
    "scannerEye",
    "flamingEye",
    "skullEye",
    "terminatorEye",
    "minionEye",
    "cyberEye",
    "pumpkinEye",
    "spiralEye",
    "heartEye",
    "angryEye",
    "happyEye",
    "loveEye",
    "sadEye",
    "sleepyEye",
    "winkEye",
    "rainbowEye",
    "noScleraEye",
    "flatEye",
    "glossyEye",
    "frogEye",
    "owlEye",
    "hypnoEye",
    "pulseEye",
    "homerEye",
    "kennyEye",
    "vaderEye",
    "shrekEye",
    "wallEEye",
};

static constexpr size_t AVAILABLE_STYLE_COUNT = sizeof(AVAILABLE_STYLES) / sizeof(AVAILABLE_STYLES[0]);

}  // namespace eyes_engine
}  // namespace esphome
