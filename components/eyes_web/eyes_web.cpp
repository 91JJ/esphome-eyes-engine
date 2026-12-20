#include "eyes_web.h"
#include "esphome/core/log.h"

namespace esphome {
namespace eyes_web {

static const char *const TAG = "eyes_web";

void EyesWeb::setup() {
  ESP_LOGI(TAG, "Eyes web component ready (path %s). Use the standard web_server portal for now.", this->path_);
}

void EyesWeb::dump_config() {
  ESP_LOGCONFIG(TAG, "Eyes Web:");
  ESP_LOGCONFIG(TAG, "  Path: %s", this->path_);
  ESP_LOGCONFIG(TAG, "  Note: custom HTML serving not yet wired to current web_server_base");
}

float EyesWeb::get_setup_priority() const { return setup_priority::WIFI - 1.0f; }

}  // namespace eyes_web
}  // namespace esphome
