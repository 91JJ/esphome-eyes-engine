#pragma once

#include "esphome/core/component.h"
#include "esphome/components/web_server_base/web_server_base.h"

namespace esphome {
namespace eyes_web {

// Minimal component – does not use ESPAsyncWebServer (removed in newer ESPHome / IDF).
// The standard web_server portal still works. Custom /eyes page will be added later
// via web_server_base when the API is stable.
class EyesWeb : public Component {
 public:
  EyesWeb(web_server_base::WebServerBase *base, const char *path, const char *html)
      : base_(base), path_(path), html_(html) {}

  void setup() override;
  void dump_config() override;
  float get_setup_priority() const override;

 protected:
  web_server_base::WebServerBase *base_;
  const char *path_;
  const char *html_;
};

}  // namespace eyes_web
}  // namespace esphome
