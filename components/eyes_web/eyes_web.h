#pragma once

#include "esphome/core/component.h"
#include "esphome/components/web_server_base/web_server_base.h"
#include "esphome/core/helpers.h"

#ifdef USE_ESP32
#include <ESPAsyncWebServer.h>
#endif

namespace esphome {
namespace eyes_web {

class EyesWeb : public Component, public AsyncWebHandler {
 public:
  EyesWeb(web_server_base::WebServerBase *base, const char *path, const char *html)
      : base_(base), path_(path), html_(html) {}

  void setup() override;
  void dump_config() override;
  float get_setup_priority() const override;

  bool canHandle(AsyncWebServerRequest *request) const override;
  void handleRequest(AsyncWebServerRequest *request) override;

 protected:
  web_server_base::WebServerBase *base_;
  const char *path_;
  const char *html_;
};

}  // namespace eyes_web
}  // namespace esphome
