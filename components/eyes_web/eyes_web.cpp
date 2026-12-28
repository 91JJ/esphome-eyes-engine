#include "eyes_web.h"
#include "esphome/core/log.h"

#include <cstdlib>

namespace esphome {
namespace eyes_web {

static const char *const TAG = "eyes_web";
using eyes_engine::SelectKind;

void EyesWeb::setup() {
  this->set_path_ = std::string(this->path_) + "/set";
  this->state_path_ = std::string(this->path_) + "/state";
  this->base_->add_handler(this);
}

void EyesWeb::dump_config() {
  ESP_LOGCONFIG(TAG, "Eyes Web:");
  ESP_LOGCONFIG(TAG, "  Page: %s (control: %s, state: %s)", this->path_, this->set_path_.c_str(), this->state_path_.c_str());
}

float EyesWeb::get_setup_priority() const { return setup_priority::WIFI - 1.0f; }

bool EyesWeb::canHandle(web_server_idf::AsyncWebServerRequest *request) const {
  char buf[web_server_idf::AsyncWebServerRequest::URL_BUF_SIZE];
  auto url = request->url_to(buf);
  return url == this->path_ || url == this->set_path_.c_str() || url == this->state_path_.c_str();
}

static void json_field(std::string &out, const char *key, const std::string &value) {
  if (out.size() > 1)
    out += ',';
  out += '"';
  out += key;
  out += "\":\"";
  for (char c : value) {
    if (c == '"' || c == '\\')
      out += '\\';
    out += c;
  }
  out += '"';
}

void EyesWeb::handleRequest(web_server_idf::AsyncWebServerRequest *request) {
  char buf[web_server_idf::AsyncWebServerRequest::URL_BUF_SIZE];
  auto url = request->url_to(buf);
  if (url == this->state_path_.c_str()) {
    // Reading a few ints/strings for a status snapshot; worst case one field is a frame stale.
    std::string out = "{";
    json_field(out, "style", this->eyes_->get_select_value(SelectKind::STYLE));
    json_field(out, "layout", this->eyes_->get_select_value(SelectKind::LAYOUT));
    json_field(out, "color", this->eyes_->get_select_value(SelectKind::COLOR));
    json_field(out, "motion", this->eyes_->get_select_value(SelectKind::MOTION));
    json_field(out, "emotion", this->eyes_->get_select_value(SelectKind::EMOTION));
    json_field(out, "count", this->eyes_->get_select_value(SelectKind::COUNT));
    json_field(out, "screens", this->eyes_->get_screens() == 2 ? "2" : "1");
    out += '}';
    request->send(200, "application/json", out.c_str());
    return;
  }
  if (url == this->set_path_.c_str()) {
    {
      std::lock_guard<std::mutex> guard(this->lock_);
      Pending &p = this->pending_;
      auto take = [&](const char *key, std::string &dst) {
        if (request->hasParam(key)) {
          dst = request->arg(key);
          p.any = true;
        }
      };
      take("style", p.style);
      take("layout", p.layout);
      take("color", p.color);
      take("motion", p.motion);
      take("emotion", p.emotion);
      take("count", p.count);
      if (request->hasParam("x") && request->hasParam("y")) {
        p.x = strtof(request->arg("x").c_str(), nullptr);
        p.y = strtof(request->arg("y").c_str(), nullptr);
        p.gaze = true;
        p.any = true;
      }
      if (request->hasParam("blink")) {
        p.blink = true;
        p.any = true;
      }
    }
    request->send(200, "application/json", "{\"ok\":true}");
    return;
  }
  request->send(200, "text/html", this->html_);
}

void EyesWeb::loop() {
  Pending p;
  {
    std::lock_guard<std::mutex> guard(this->lock_);
    if (!this->pending_.any)
      return;
    p = this->pending_;
    this->pending_ = Pending{};
  }
  // Style first: picking a style resets the layout to the style's own, then an explicit layout wins.
  if (!p.style.empty())
    this->eyes_->on_select(SelectKind::STYLE, p.style);
  if (!p.layout.empty())
    this->eyes_->on_select(SelectKind::LAYOUT, p.layout);
  if (!p.color.empty())
    this->eyes_->on_select(SelectKind::COLOR, p.color);
  if (!p.motion.empty())
    this->eyes_->on_select(SelectKind::MOTION, p.motion);
  if (!p.emotion.empty())
    this->eyes_->on_select(SelectKind::EMOTION, p.emotion);
  if (!p.count.empty())
    this->eyes_->on_select(SelectKind::COUNT, p.count);
  if (p.gaze)
    this->eyes_->set_manual_gaze(p.x, p.y);
  if (p.blink)
    this->eyes_->blink();
}

}  // namespace eyes_web
}  // namespace esphome
