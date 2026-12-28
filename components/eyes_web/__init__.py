import esphome.codegen as cg
import esphome.config_validation as cv
from esphome.components import web_server_base
from esphome.components.web_server_base import CONF_WEB_SERVER_BASE_ID
from esphome.const import CONF_ID
import urllib.request

DEPENDENCIES = ["network"]
AUTO_LOAD = ["web_server_base"]

eyes_web_ns = cg.esphome_ns.namespace("eyes_web")
EyesWeb = eyes_web_ns.class_("EyesWeb", cg.Component)

CONF_PATH = "path"
CONF_HTML = "html"

DEFAULT_HTML_URL = "https://raw.githubusercontent.com/91JJ/esphome-eyes-engine/main/web/eyes.html"

def _html_source(value):
    if not isinstance(value, str):
        raise cv.Invalid("html must be a string (local path or URL)")
    if value.startswith("http://") or value.startswith("https://"):
        return value
    return str(cv.file_(value))

CONFIG_SCHEMA = cv.Schema({
    cv.GenerateID(): cv.declare_id(EyesWeb),
    cv.GenerateID(CONF_WEB_SERVER_BASE_ID): cv.use_id(web_server_base.WebServerBase),
    cv.Optional(CONF_PATH, default="/eyes"): cv.string,
    cv.Optional(CONF_HTML, default=DEFAULT_HTML_URL): _html_source,
}).extend(cv.COMPONENT_SCHEMA)

def _load_html(source) -> str:
    source = str(source)
    if source.startswith("http://") or source.startswith("https://"):
        with urllib.request.urlopen(source, timeout=20) as resp:
            return resp.read().decode("utf-8")
    with open(source, "r", encoding="utf-8") as f:
        return f.read()

async def to_code(config):
    base = await cg.get_variable(config[CONF_WEB_SERVER_BASE_ID])
    path = config[CONF_PATH]
    # The page is embedded as a C++ string literal; codegen escapes it for us.
    html = _load_html(config[CONF_HTML])
    var = cg.new_Pvariable(config[CONF_ID], base, path, html)
    await cg.register_component(var, config)
