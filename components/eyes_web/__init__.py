import esphome.codegen as cg
import esphome.config_validation as cv
from esphome.components import web_server_base
from esphome.components.web_server_base import CONF_WEB_SERVER_BASE_ID
from esphome.const import CONF_ID

DEPENDENCIES = ["network"]
AUTO_LOAD = ["web_server_base"]

eyes_web_ns = cg.esphome_ns.namespace("eyes_web")
EyesWeb = eyes_web_ns.class_("EyesWeb", cg.Component)

CONF_PATH = "path"
CONF_HTML = "html"

CONFIG_SCHEMA = cv.Schema({
    cv.GenerateID(): cv.declare_id(EyesWeb),
    cv.GenerateID(CONF_WEB_SERVER_BASE_ID): cv.use_id(web_server_base.WebServerBase),
    cv.Optional(CONF_PATH, default="/eyes"): cv.string,
    cv.Required(CONF_HTML): cv.file_,
}).extend(cv.COMPONENT_SCHEMA)

async def to_code(config):
    base = await cg.get_variable(config[CONF_WEB_SERVER_BASE_ID])
    path = config[CONF_PATH]
    html_path = config[CONF_HTML]

    with open(html_path, "r", encoding="utf-8") as f:
        raw = f.read()

    # Escape for a C string: backslash and quote only. Newlines stay as real newlines
    # so the generated C string contains actual line breaks (or use \n which the compiler interprets).
    # ESPHome codegen quotes the argument, so we only need to escape " and \.
    escaped = raw.replace("\\", "\\\\").replace('"', '\\"')

    var = cg.new_Pvariable(config[CONF_ID], base, path, escaped)
    await cg.register_component(var, config)
