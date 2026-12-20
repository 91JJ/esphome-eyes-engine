#pragma once

// Master list of every eye style found across the project folders, original YAMLs and the zip.
// Keep in sync with EyeStyle enum and STYLE_NAMES in the component.

namespace esphome {
namespace eyes_engine {

static const char *const AVAILABLE_STYLES[] = {
    // Core
    "defaultEye", "animeEye", "catEye", "doeEye", "doomEye", "doomSpiral",
    "dragonEye", "goatEye", "snakeEye", "robotEye", "scannerEye", "flamingEye",
    "skullEye", "terminatorEye", "minionEye", "cyberEye", "pumpkinEye", "spiralEye",
    "heartEye", "noScleraEye", "flatEye", "glossyEye", "frogEye", "owlEye",
    "hypnoEye", "pulseEye",
    // Emotions
    "angryEye", "annoyedEye", "happyEye", "loveEye", "sadEye", "sleepyEye",
    "winkEye", "aweEye", "dazedEye", "furiousEye", "gleeEye", "scaredEye",
    "squintEye", "starstruckEye", "surprisedEye", "suspiciousEye", "worriedEye",
    // Characters / special
    "homerEye", "kennyEye", "vaderEye", "shrekEye", "wallEEye", "grinchEye",
    "lanternEye", "fishEye", "fuzzEye", "naugaEye", "newtEye", "reflectEye",
    "spikeEye", "toonEye", "bigBlue", "m4Hazel", "rainbowEye",
};

static constexpr size_t AVAILABLE_STYLE_COUNT = sizeof(AVAILABLE_STYLES) / sizeof(AVAILABLE_STYLES[0]);

}  // namespace eyes_engine
}  // namespace esphome
