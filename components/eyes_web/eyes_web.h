#pragma once

#include "esphome/core/component.h"
#include "esphome/components/web_server_base/web_server_base.h"

namespace esphome {
namespace eyes_web {

// On ESP32, web_server_base pulls in web_server_idf which defines AsyncWebHandler.
// Do not include ESPAsyncWebServer.h – it is not available on the IDF path.
class EyesWeb : public Component, public web_server_idf::AsyncWebHandler {
 public:
  EyesWeb(web_server_base::WebServerBase *base, const char *path, const char *html)
      : base_(base), path_(path), html_(html) {}

  void setup() override;
  void dump_config() override;
  float get_setup_priority() const override;

  bool canHandle(web_server_idf::AsyncWebServerRequest *request) const override;
  void handleRequest(web_server_idf::AsyncWebServerRequest *request) override;

 protected:
  web_server_base::WebServerBase *base_;
  const char *path_;
  const char *html_;
};

}  // namespace eyes_web
}  // namespace esphome
