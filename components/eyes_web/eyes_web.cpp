#include "eyes_web.h"
#include "esphome/core/log.h"

namespace esphome {
namespace eyes_web {

static const char *const TAG = "eyes_web";

void EyesWeb::setup() {
  this->base_->add_handler(this);
  ESP_LOGI(TAG, "Serving eyes page at %s", this->path_);
}

void EyesWeb::dump_config() {
  ESP_LOGCONFIG(TAG, "Eyes Web:");
  ESP_LOGCONFIG(TAG, "  Path: %s", this->path_);
}

float EyesWeb::get_setup_priority() const { return setup_priority::WIFI - 1.0f; }

bool EyesWeb::canHandle(AsyncWebServerRequest *request) const {
  return request->url() == this->path_;
}

void EyesWeb::handleRequest(AsyncWebServerRequest *request) {
  request->send(200, "text/html", this->html_);
}

}  // namespace eyes_web
}  // namespace esphome
