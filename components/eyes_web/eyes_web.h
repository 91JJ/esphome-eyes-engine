#pragma once

#include <mutex>
#include <string>

#include "esphome/core/component.h"
#include "esphome/components/web_server_base/web_server_base.h"
#include "esphome/components/eyes_engine/eyes_engine.h"

namespace esphome {
namespace eyes_web {

/// Serves the phone remote page plus two small endpoints:
///   <path>/state  -> JSON with the current style, layout, colour, motion, emotion and eye count
///   <path>/set?style=..&layout=..&color=..&motion=..&emotion=..&count=..&x=..&y=..&blink=1
/// Requests arrive on the HTTP server task; they are queued and applied from loop().
class EyesWeb : public Component, public web_server_idf::AsyncWebHandler {
 public:
  EyesWeb(web_server_base::WebServerBase *base, eyes_engine::EyesEngine *eyes, const char *path, const char *html)
      : base_(base), eyes_(eyes), path_(path), html_(html) {}

  void setup() override;
  void loop() override;
  void dump_config() override;
  float get_setup_priority() const override;

  bool canHandle(web_server_idf::AsyncWebServerRequest *request) const override;
  void handleRequest(web_server_idf::AsyncWebServerRequest *request) override;

 protected:
  struct Pending {
    std::string style, layout, color, motion, emotion, count;
    bool gaze{false};
    float x{0}, y{0};
    bool blink{false};
    bool any{false};
  };

  web_server_base::WebServerBase *base_;
  eyes_engine::EyesEngine *eyes_;
  const char *path_;
  const char *html_;
  std::string set_path_;
  std::string state_path_;
  std::mutex lock_;
  Pending pending_;
};

}  // namespace eyes_web
}  // namespace esphome
