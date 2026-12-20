import esphome.codegen as cg
import esphome.config_validation as cv
from esphome.components import web_server_base
from esphome.components.web_server_base import CONF_WEB_SERVER_BASE_ID
from esphome.const import CONF_ID
import urllib.request
import os

DEPENDENCIES = ["network"]
AUTO_LOAD = ["web_server_base"]

eyes_web_ns = cg.esphome_ns.namespace("eyes_web")
EyesWeb = eyes_web_ns.class_("EyesWeb", cg.Component)

CONF_PATH = "path"
CONF_HTML = "html"

def _html_source(value):
    """Accept a local path or an http(s) URL. Do not force file existence for URLs."""
    if not isinstance(value, str):
        raise cv.Invalid("html must be a string (local path or URL)")
    if value.startswith("http://") or value.startswith("https://"):
        return value
    # Local file – let ESPHome resolve it relative to the config dir
    return cv.file_(value)

CONFIG_SCHEMA = cv.Schema({
    cv.GenerateID(): cv.declare_id(EyesWeb),
    cv.GenerateID(CONF_WEB_SERVER_BASE_ID): cv.use_id(web_server_base.WebServerBase),
    cv.Optional(CONF_PATH, default="/eyes"): cv.string,
    cv.Required(CONF_HTML): _html_source,
}).extend(cv.COMPONENT_SCHEMA)

def _load_html(source: str) -> str:
    if source.startswith("http://") or source.startswith("https://"):
        with urllib.request.urlopen(source, timeout=20) as resp:
            return resp.read().decode("utf-8")
    # Local path (already resolved by cv.file_)
    with open(source, "r", encoding="utf-8") as f:
        return f.read()

async def to_code(config):
    base = await cg.get_variable(config[CONF_WEB_SERVER_BASE_ID])
    path = config[CONF_PATH]
    raw = _load_html(config[CONF_HTML])

    # Escape only backslash and quote so the C string is valid.
    escaped = raw.replace("\\", "\\\\").replace('"', '\\"')

    var = cg.new_Pvariable(config[CONF_ID], base, path, escaped)
    await cg.register_component(var, config)
