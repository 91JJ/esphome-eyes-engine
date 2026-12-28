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
CONF_DISPLAY_ID_RIGHT = "display_id_right"
CONF_STYLE = "style"
CONF_COLOR = "color"
CONF_MOTION = "motion"
CONF_EMOTION = "emotion"
CONF_LAYOUT = "layout"
CONF_EYE_COUNT = "eye_count"
CONF_UPDATE_INTERVAL = "update_interval"

STYLE_OPTIONS = [
    "defaultEye", "animeEye", "catEye", "doeEye", "doomEye", "doomSpiral",
    "dragonEye", "goatEye", "snakeEye", "robotEye", "scannerEye", "flamingEye",
    "skullEye", "terminatorEye", "minionEye", "cyberEye", "pumpkinEye", "spiralEye",
    "heartEye", "noScleraEye", "flatEye", "glossyEye", "frogEye", "owlEye",
    "hypnoEye", "pulseEye",
    "angryEye", "annoyedEye", "happyEye", "loveEye", "sadEye", "sleepyEye",
    "winkEye", "aweEye", "dazedEye", "furiousEye", "gleeEye", "scaredEye",
    "squintEye", "starstruckEye", "surprisedEye", "suspiciousEye", "worriedEye",
    "homerEye", "kennyEye", "vaderEye", "shrekEye", "wallEEye", "grinchEye",
    "lanternEye", "fishEye", "fuzzEye", "naugaEye", "newtEye", "reflectEye",
    "spikeEye", "toonEye", "bigBlue", "m4Hazel", "rainbowEye", "ghostface",
]
COLOR_OPTIONS = [
    "brown", "blue", "green", "hazel", "red", "yellow",
    "purple", "cyan", "white", "black", "orange",
]
MOTION_OPTIONS = [
    "wander", "static", "blink_only", "look_left", "look_right",
    "look_up", "look_down", "crazy", "slow_drift", "orbit", "pulse", "manual",
]
EMOTION_OPTIONS = [
    "off", "auto",
    "joy", "love", "starstruck", "ko", "dizzy", "cheerful",
    "wink", "sad", "crying", "angry", "scared", "excited",
    "tired", "suspicious", "curious", "shy",
]
LAYOUT_OPTIONS = ["eyes", "face"]
COUNT_OPTIONS = ["1", "2"]

CONFIG_SCHEMA = cv.Schema({
    cv.GenerateID(): cv.declare_id(EyesEngine),
    cv.Required(CONF_DISPLAY_ID): cv.use_id(display.Display),
    cv.Optional(CONF_DISPLAY_ID_RIGHT): cv.use_id(display.Display),
    cv.Optional(CONF_STYLE, default="defaultEye"): cv.string,
    cv.Optional(CONF_COLOR, default="brown"): cv.string,
    cv.Optional(CONF_MOTION, default="wander"): cv.string,
    cv.Optional(CONF_EMOTION, default="off"): cv.string,
    cv.Optional(CONF_LAYOUT, default="eyes"): cv.string,
    cv.Optional(CONF_EYE_COUNT, default=1): cv.int_range(min=1, max=2),
    cv.Optional(CONF_UPDATE_INTERVAL, default="25ms"): cv.positive_time_period_milliseconds,
}).extend(cv.COMPONENT_SCHEMA)

def _select_config(name: str, entity_id: str):
    sel_id = cv.declare_id(EyesSelect)(entity_id)
    return {
        CONF_ID: sel_id,
        CONF_NAME: name,
        CONF_DISABLED_BY_DEFAULT: False,
        CONF_ENTITY_CATEGORY: cv.ENTITY_CATEGORY_CONFIG,
    }

async def _make_select(parent, name: str, entity_id: str, options: list, kind: str):
    conf = _select_config(name, entity_id)
    sel = cg.new_Pvariable(conf[CONF_ID], parent, kind)
    await select.register_select(sel, conf, options=options)
    return sel

async def to_code(config):
    var = cg.new_Pvariable(config[CONF_ID])
    await cg.register_component(var, config)

    disp = await cg.get_variable(config[CONF_DISPLAY_ID])
    cg.add(var.set_display(disp))

    if CONF_DISPLAY_ID_RIGHT in config:
        disp_r = await cg.get_variable(config[CONF_DISPLAY_ID_RIGHT])
        cg.add(var.set_display_right(disp_r))

    cg.add(var.set_style_by_name(config[CONF_STYLE]))
    cg.add(var.set_color_by_name(config[CONF_COLOR]))
    cg.add(var.set_motion_by_name(config[CONF_MOTION]))
    cg.add(var.set_emotion_by_name(config[CONF_EMOTION]))
    cg.add(var.set_layout_by_name(config[CONF_LAYOUT]))
    cg.add(var.set_eye_count(config[CONF_EYE_COUNT]))
    cg.add(var.set_update_interval(config[CONF_UPDATE_INTERVAL]))

    await _make_select(var, "Eye Style", "eye_style", STYLE_OPTIONS, "style")
    await _make_select(var, "Eye Color", "eye_color", COLOR_OPTIONS, "color")
    await _make_select(var, "Eye Emotion", "eye_emotion", EMOTION_OPTIONS, "emotion")
    await _make_select(var, "Eye Motion", "eye_motion", MOTION_OPTIONS, "motion")
    await _make_select(var, "Eye Layout", "eye_layout", LAYOUT_OPTIONS, "layout")
    await _make_select(var, "Eye Count", "eye_count", COUNT_OPTIONS, "count")
