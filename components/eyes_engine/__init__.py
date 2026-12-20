import esphome.codegen as cg
import esphome.config_validation as cv
from esphome.components import display, select
from esphome.const import CONF_ID, CONF_NAME, CONF_DISABLED_BY_DEFAULT, CONF_ENTITY_CATEGORY

DEPENDENCIES = ["display"]
AUTO_LOAD = ["select"]

eyes_engine_ns = cg.esphome_ns.namespace("eyes_engine")
EyesEngine = eyes_engine_ns.class_("EyesEngine", cg.Component)
EyesSelect = eyes_engine_ns.class_("EyesSelect", select.Select)

CONF_DISPLAY_ID = "display_id"
CONF_STYLE = "style"
CONF_COLOR = "color"
CONF_MOTION = "motion"
CONF_EYE_COUNT = "eye_count"
CONF_UPDATE_INTERVAL = "update_interval"

STYLE_OPTIONS = [
    "defaultEye", "animeEye", "catEye", "robotEye", "scannerEye",
    "flamingEye", "skullEye", "terminatorEye", "minionEye", "cyberEye",
    "pumpkinEye", "spiralEye", "heartEye", "angryEye", "happyEye",
    "loveEye", "sadEye", "sleepyEye", "winkEye", "homerEye",
    "kennyEye", "vaderEye", "shrekEye", "wallEEye",
]
COLOR_OPTIONS = [
    "brown", "blue", "green", "hazel", "red", "yellow",
    "purple", "cyan", "white", "black", "orange",
]
MOTION_OPTIONS = [
    "wander", "static", "blink_only", "look_left", "look_right",
    "look_up", "look_down", "crazy", "slow_drift", "orbit", "pulse",
]
COUNT_OPTIONS = ["1", "2"]

CONFIG_SCHEMA = cv.Schema({
    cv.GenerateID(): cv.declare_id(EyesEngine),
    cv.Required(CONF_DISPLAY_ID): cv.use_id(display.Display),
    cv.Optional(CONF_STYLE, default="defaultEye"): cv.string,
    cv.Optional(CONF_COLOR, default="brown"): cv.string,
    cv.Optional(CONF_MOTION, default="wander"): cv.string,
    cv.Optional(CONF_EYE_COUNT, default=1): cv.int_range(min=1, max=2),
    cv.Optional(CONF_UPDATE_INTERVAL, default="25ms"): cv.positive_time_period_milliseconds,
}).extend(cv.COMPONENT_SCHEMA)

def _select_config(name: str):
    """Minimal validated select config with the keys entity setup expects."""
    sel_id = cv.declare_id(EyesSelect)(f"{name.lower().replace(' ', '_')}_sel")
    return {
        CONF_ID: sel_id,
        CONF_NAME: name,
        CONF_DISABLED_BY_DEFAULT: False,
        CONF_ENTITY_CATEGORY: cv.ENTITY_CATEGORY_CONFIG,
    }

async def _make_select(parent, name: str, options: list, kind: str):
    conf = _select_config(name)
    sel = cg.new_Pvariable(conf[CONF_ID], parent, kind)
    await select.register_select(sel, conf, options=options)
    return sel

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

    await _make_select(var, "Eye Type", STYLE_OPTIONS, "style")
    await _make_select(var, "Eye Color", COLOR_OPTIONS, "color")
    await _make_select(var, "Eye Motion", MOTION_OPTIONS, "motion")
    await _make_select(var, "Eye Count", COUNT_OPTIONS, "count")
