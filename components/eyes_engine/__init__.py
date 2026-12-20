import esphome.codegen as cg
import esphome.config_validation as cv
from esphome.components import display
from esphome.const import CONF_ID

DEPENDENCIES = ["display"]

eyes_engine_ns = cg.esphome_ns.namespace("eyes_engine")
EyesEngine = eyes_engine_ns.class_("EyesEngine", cg.Component)

CONF_DISPLAY_ID = "display_id"
CONF_STYLE = "style"
CONF_COLOR = "color"
CONF_MOTION = "motion"
CONF_EYE_COUNT = "eye_count"
CONF_UPDATE_INTERVAL = "update_interval"

CONFIG_SCHEMA = cv.Schema({
    cv.GenerateID(): cv.declare_id(EyesEngine),
    cv.Required(CONF_DISPLAY_ID): cv.use_id(display.Display),
    cv.Optional(CONF_STYLE, default="defaultEye"): cv.string,
    cv.Optional(CONF_COLOR, default="brown"): cv.string,
    cv.Optional(CONF_MOTION, default="wander"): cv.string,
    cv.Optional(CONF_EYE_COUNT, default=1): cv.int_range(min=1, max=2),
    cv.Optional(CONF_UPDATE_INTERVAL, default="25ms"): cv.positive_time_period_milliseconds,
}).extend(cv.COMPONENT_SCHEMA)

async def to_code(config):
    var = cg.new_Pvariable(config[CONF_ID])
    await cg.register_component(var, config)

    disp = await cg.get_variable(config[CONF_DISPLAY_ID])
    cg.add(var.set_display(disp))

    cg.add(var.set_style_by_name(config[CONF_STYLE]))
    cg.add(var.set_color_by_name(config[CONF_COLOR]))
    cg.add(var.set_motion_by_name(config[CONF_MOTION]))
    cg.add(var.set_eye_count(config[CONF_EYE_COUNT]))
    cg.add(var.set_update_interval(config[CONF_UPDATE_INTERVAL]))
