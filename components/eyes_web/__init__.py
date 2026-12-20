import esphome.codegen as cg
import esphome.config_validation as cv
from esphome.components import web_server
from esphome.const import CONF_ID

DEPENDENCIES = ["web_server"]

eyes_web_ns = cg.esphome_ns.namespace("eyes_web")
EyesWeb = eyes_web_ns.class_("EyesWeb", cg.Component)

CONF_WEB_SERVER_ID = "web_server_id"
CONF_PATH = "path"
CONF_HTML = "html"

CONFIG_SCHEMA = cv.Schema({
    cv.GenerateID(): cv.declare_id(EyesWeb),
    cv.Required(CONF_WEB_SERVER_ID): cv.use_id(web_server.WebServer),
    cv.Optional(CONF_PATH, default="/eyes"): cv.string,
    cv.Required(CONF_HTML): cv.string,
}).extend(cv.COMPONENT_SCHEMA)

async def to_code(config):
    var = cg.new_Pvariable(config[CONF_ID])
    await cg.register_component(var, config)

    server = await cg.get_variable(config[CONF_WEB_SERVER_ID])
    cg.add(var.set_web_server(server))
    cg.add(var.set_path(config[CONF_PATH]))
    cg.add(var.set_html(config[CONF_HTML]))
