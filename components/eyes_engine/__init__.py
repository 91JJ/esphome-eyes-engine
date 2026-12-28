"""ESPHome Eyes Engine: procedural animated eyes and faces for round SPI displays."""

import esphome.codegen as cg
from esphome.components import display, number, select
import esphome.config_validation as cv
from esphome.const import CONF_ID, CONF_UPDATE_INTERVAL, ENTITY_CATEGORY_CONFIG

DEPENDENCIES = ["display"]
AUTO_LOAD = ["select", "number"]

eyes_engine_ns = cg.esphome_ns.namespace("eyes_engine")
EyesEngine = eyes_engine_ns.class_("EyesEngine", cg.Component)
EyesSelect = eyes_engine_ns.class_("EyesSelect", select.Select, cg.Parented.template(EyesEngine))
EyesNumber = eyes_engine_ns.class_("EyesNumber", number.Number, cg.Parented.template(EyesEngine))
SelectKind = eyes_engine_ns.enum("SelectKind", is_class=True)
NumberKind = eyes_engine_ns.enum("NumberKind", is_class=True)

CONF_DISPLAY_ID = "display_id"
CONF_DISPLAY_ID_RIGHT = "display_id_right"
CONF_SCREENS = "screens"
CONF_LAYOUT = "layout"
CONF_STYLE = "style"
CONF_PRESET = "preset"
CONF_COLOR = "color"
CONF_MOTION = "motion"
CONF_EMOTION = "emotion"
CONF_EYE_COUNT = "eye_count"
CONF_PARAMS = "params"

# BEGIN GENERATED (tools/sync_design.mjs)
STYLE_OPTIONS = [
    "panda",
    "pony",
    "highland_cow",
    "gloss_yellow",
    "gloss_pink",
    "gloss_turquoise",
    "googly_white",
    "little_hearts",
    "anime_blue",
    "cat",
    "owl",
    "sleepy",
    "puppy_eyes",
    "frog",
    "robot",
    "alien",
    "red_eye_friendly",
    "red_eye_cheeky",
    "aurora",
    "mulled_wine",
    "midnight",
    "ice_blue",
    "bauble",
    "fir_green_and_gold",
    "snowflake_pupil",
    "gold_star_eyes",
    "candy_cane",
    "snow_globe",
    "poison_eye",
    "grump",
    "grinch_eyes",
    "fire_eye",
    "bloodshot",
    "monster",
    "skeleton",
    "zombie",
    "demon",
    "pumpkin_glow",
    "goat",
    "grim",
    "vampire",
    "ghost",
    "witch",
    "werewolf",
    "dragon",
    "cyborg",
    "possessed",
    "shadow_spirit",
    "ghost_face",
    "skull",
    "jack_o_lantern",
    "stitched_zombie",
    "tin_robot",
    "martian",
    "kitten",
    "little_bear",
    "beaming_face",
    "snowman",
    "defaultEye",
    "animeEye",
    "catEye",
    "doeEye",
    "doomEye",
    "doomSpiral",
    "dragonEye",
    "goatEye",
    "snakeEye",
    "robotEye",
    "scannerEye",
    "flamingEye",
    "skullEye",
    "terminatorEye",
    "minionEye",
    "cyberEye",
    "pumpkinEye",
    "spiralEye",
    "heartEye",
    "noScleraEye",
    "flatEye",
    "glossyEye",
    "frogEye",
    "owlEye",
    "hypnoEye",
    "pulseEye",
    "angryEye",
    "annoyedEye",
    "happyEye",
    "loveEye",
    "sadEye",
    "sleepyEye",
    "winkEye",
    "aweEye",
    "dazedEye",
    "furiousEye",
    "gleeEye",
    "scaredEye",
    "squintEye",
    "starstruckEye",
    "surprisedEye",
    "suspiciousEye",
    "worriedEye",
    "homerEye",
    "kennyEye",
    "vaderEye",
    "shrekEye",
    "wallEEye",
    "grinchEye",
    "lanternEye",
    "fishEye",
    "fuzzEye",
    "naugaEye",
    "newtEye",
    "reflectEye",
    "spikeEye",
    "toonEye",
    "bigBlue",
    "m4Hazel",
    "rainbowEye",
]
COLOR_OPTIONS = [
    "preset",
    "brown",
    "blue",
    "green",
    "hazel",
    "red",
    "yellow",
    "purple",
    "cyan",
    "white",
    "black",
    "orange",
]
MOTION_OPTIONS = [
    "wander",
    "static",
    "blink_only",
    "look_left",
    "look_right",
    "look_up",
    "look_down",
    "crazy",
    "slow_drift",
    "orbit",
    "pulse",
    "manual",
]
EMOTION_OPTIONS = [
    "off",
    "auto",
    "joy",
    "love",
    "starstruck",
    "ko",
    "dizzy",
    "cheerful",
    "wink",
    "sad",
    "crying",
    "angry",
    "scared",
    "excited",
    "tired",
    "suspicious",
    "curious",
    "shy",
]
# parameter name -> "color" | "number"
PARAM_KINDS = {
    "face_color": "color",
    "face_edge": "number",
    "face_edge_color": "color",
    "face_marking": "number",
    "face_marking_color": "color",
    "face_cheek": "number",
    "face_cheek_color": "color",
    "face_eye_shape": "number",
    "face_eye_width": "number",
    "face_eye_height": "number",
    "face_eye_spacing": "number",
    "face_eye_y": "number",
    "face_eye_tilt": "number",
    "face_eye_color": "color",
    "face_glow": "number",
    "face_glow_color": "color",
    "face_pupil": "number",
    "face_pupil_color": "color",
    "face_shine": "number",
    "face_shine_color": "color",
    "face_brow": "number",
    "face_brow_gap": "number",
    "face_brow_tilt": "number",
    "face_brow_color": "color",
    "face_nose": "number",
    "face_nose_size": "number",
    "face_nose_y": "number",
    "face_nose_color": "color",
    "face_mouth": "number",
    "face_mouth_width": "number",
    "face_mouth_height": "number",
    "face_mouth_y": "number",
    "face_mouth_curve": "number",
    "face_mouth_thickness": "number",
    "face_teeth": "number",
    "face_mouth_color": "color",
    "ghostface": "number",
    "ghost_anim": "number",
    "ghost_mouth": "number",
    "ghost_offset_y": "number",
    "sclera_color": "color",
    "sclera_shadow": "number",
    "rim": "number",
    "redness": "number",
    "lid_color": "color",
    "vein_count": "number",
    "vein_color": "color",
    "vein_length": "number",
    "vein_branching": "number",
    "vein_width": "number",
    "vein_seed": "number",
    "iris_size": "number",
    "iris_gradient": "number",
    "iris_fixed": "number",
    "iris_shape": "number",
    "iris_pattern": "number",
    "iris_oval_width": "number",
    "iris_triangle_rotate": "number",
    "iris_offset_x": "number",
    "iris_offset_y": "number",
    "iris_outer_color": "color",
    "iris_inner_color": "color",
    "limbus_width": "number",
    "limbus_color": "color",
    "strand_count": "number",
    "strand_color": "color",
    "strand_length": "number",
    "pupil_shape": "number",
    "pupil_size": "number",
    "pupil_slit_width": "number",
    "pupil_slit_tilt": "number",
    "pupil_spin": "number",
    "pupil_offset_x": "number",
    "pupil_offset_y": "number",
    "pupil_color": "color",
    "pupil_glow": "number",
    "pupil_glow_color": "color",
    "shine_large": "number",
    "shine_medium": "number",
    "shine_small": "number",
    "shine_x": "number",
    "shine_y": "number",
    "shine_color": "color",
    "shine_mirror": "number",
    "shine_arc_width": "number",
    "shine_arc_radius": "number",
    "shine_arc_start": "number",
    "shine_arc_span": "number",
    "shine_arc_color": "color",
    "snow_count": "number",
    "snow_color": "color",
    "snow_size": "number",
    "snow_speed": "number",
    "lid_upper": "number",
    "lid_lower": "number",
    "lid_upper_arch": "number",
    "lid_lower_arch": "number",
    "lid_tilt": "number",
    "lash_width": "number",
    "lash_color": "color",
    "lid_follow_gaze": "number",
    "emotion_mode": "number",
    "emotion_pause_min": "number",
    "emotion_pause_max": "number",
    "emotion_duration_min": "number",
    "emotion_duration_max": "number",
    "emotion_transition": "number",
    "weight_joy": "number",
    "weight_love": "number",
    "weight_starstruck": "number",
    "weight_ko": "number",
    "weight_dizzy": "number",
    "weight_cheerful": "number",
    "weight_wink": "number",
    "weight_sad": "number",
    "weight_crying": "number",
    "weight_angry": "number",
    "weight_scared": "number",
    "weight_excited": "number",
    "weight_tired": "number",
    "weight_suspicious": "number",
    "weight_curious": "number",
    "weight_shy": "number",
    "symbol_background": "color",
    "symbol_joy_color": "color",
    "symbol_heart_color": "color",
    "symbol_star_color": "color",
    "symbol_ko_color": "color",
    "symbol_dizzy_color": "color",
    "tear_color": "color",
    "blush_color": "color",
    "symbol_size": "number",
    "symbol_thickness": "number",
    "symbol_joy_opening": "number",
    "symbol_rock": "number",
    "symbol_rock_period": "number",
    "symbol_pulse": "number",
    "symbol_pulse_period": "number",
    "symbol_wiggle": "number",
    "symbol_wiggle_period": "number",
    "gaze_range_x": "number",
    "gaze_range_y": "number",
    "breathing": "number",
    "breathing_period": "number",
    "gaze_speed": "number",
    "saccade_pause_min": "number",
    "saccade_pause_max": "number",
    "centre_chance": "number",
    "blink_duration": "number",
    "blink_interval_min": "number",
    "blink_interval_max": "number",
    "double_blink_chance": "number",
    "layout": "number",
}
# END GENERATED

LAYOUT_OPTIONS = ["eyes", "face"]
COUNT_OPTIONS = ["1", "2"]

# (config key, entity name, select kind, options, icon)
SELECTS = [
    ("style_select", "Eye Style", "STYLE", STYLE_OPTIONS, "mdi:eye"),
    ("color_select", "Eye Color", "COLOR", COLOR_OPTIONS, "mdi:palette"),
    ("motion_select", "Eye Motion", "MOTION", MOTION_OPTIONS, "mdi:eye-arrow-right"),
    ("count_select", "Eye Count", "COUNT", COUNT_OPTIONS, "mdi:numeric"),
    ("emotion_select", "Eye Emotion", "EMOTION", EMOTION_OPTIONS, "mdi:emoticon-outline"),
    ("layout_select", "Eye Layout", "LAYOUT", LAYOUT_OPTIONS, "mdi:face-man-outline"),
]
# (config key, entity name, number kind, icon)
NUMBERS = [
    ("gaze_x_number", "Eye Gaze X", "GAZE_X", "mdi:arrow-left-right"),
    ("gaze_y_number", "Eye Gaze Y", "GAZE_Y", "mdi:arrow-up-down"),
]


def _emotion(value):
    # YAML 1.1 turns a bare "off" / "on" into booleans.
    if isinstance(value, bool):
        value = "auto" if value else "off"
    return cv.one_of(*EMOTION_OPTIONS, lower=True)(value)


def _color_value(value):
    if isinstance(value, int):
        return cv.int_range(min=0, max=0xFFFFFF)(value)
    value = cv.string_strict(value).strip()
    if value.startswith("#"):
        value = value[1:]
    if len(value) != 6:
        raise cv.Invalid("colours must look like \"#rrggbb\"")
    try:
        return int(value, 16)
    except ValueError as err:
        raise cv.Invalid(f"invalid colour '{value}'") from err


PARAMS_SCHEMA = cv.Schema(
    {
        cv.Optional(name): (_color_value if kind == "color" else cv.float_)
        for name, kind in PARAM_KINDS.items()
    }
)


def _select_entry(key, name, icon):
    return cv.Optional(key, default={"name": name}), select.select_schema(
        EyesSelect, entity_category=ENTITY_CATEGORY_CONFIG, icon=icon
    )


def _number_entry(key, name, icon):
    return cv.Optional(key, default={"name": name}), number.number_schema(
        EyesNumber, entity_category=ENTITY_CATEGORY_CONFIG, icon=icon
    )


_entities = {}
for _key, _name, _kind, _opts, _icon in SELECTS:
    _k, _v = _select_entry(_key, _name, _icon)
    _entities[_k] = _v
for _key, _name, _kind, _icon in NUMBERS:
    _k, _v = _number_entry(_key, _name, _icon)
    _entities[_k] = _v


def _check_screens(config):
    screens = config.get(CONF_SCREENS, 2 if CONF_DISPLAY_ID_RIGHT in config else 1)
    if screens == 2 and CONF_DISPLAY_ID_RIGHT not in config:
        raise cv.Invalid("screens: 2 needs display_id_right (the second display)")
    config[CONF_SCREENS] = screens
    return config


CONFIG_SCHEMA = cv.All(
    cv.Schema(
        {
            cv.GenerateID(): cv.declare_id(EyesEngine),
            cv.Optional(CONF_DISPLAY_ID): cv.use_id(display.Display),
            cv.Optional(CONF_DISPLAY_ID_RIGHT): cv.use_id(display.Display),
            cv.Optional(CONF_SCREENS): cv.int_range(min=1, max=2),
            cv.Optional(CONF_LAYOUT): cv.one_of(*LAYOUT_OPTIONS, lower=True),
            cv.Optional(CONF_STYLE): cv.one_of(*STYLE_OPTIONS),
            cv.Optional(CONF_PRESET): cv.one_of(*STYLE_OPTIONS),
            cv.Optional(CONF_COLOR, default="preset"): cv.one_of(*COLOR_OPTIONS, lower=True),
            cv.Optional(CONF_MOTION, default="wander"): cv.one_of(*MOTION_OPTIONS, lower=True),
            cv.Optional(CONF_EMOTION, default="auto"): _emotion,
            cv.Optional(CONF_EYE_COUNT, default=1): cv.int_range(min=1, max=2),
            cv.Optional(CONF_UPDATE_INTERVAL, default="25ms"): cv.positive_time_period_milliseconds,
            cv.Optional(CONF_PARAMS, default={}): PARAMS_SCHEMA,
            **_entities,
        }
    ).extend(cv.COMPONENT_SCHEMA),
    cv.has_at_most_one_key(CONF_STYLE, CONF_PRESET),
    _check_screens,
)


async def to_code(config):
    var = cg.new_Pvariable(config[CONF_ID])
    await cg.register_component(var, config)

    if CONF_DISPLAY_ID in config:
        cg.add(var.set_display(await cg.get_variable(config[CONF_DISPLAY_ID])))
    if CONF_DISPLAY_ID_RIGHT in config:
        cg.add(var.set_display_right(await cg.get_variable(config[CONF_DISPLAY_ID_RIGHT])))
    cg.add(var.set_screens(config[CONF_SCREENS]))

    style = config.get(CONF_PRESET, config.get(CONF_STYLE, "defaultEye"))
    cg.add(var.set_style_by_name(style))
    if CONF_LAYOUT in config:
        cg.add(var.set_layout_by_name(config[CONF_LAYOUT]))
    cg.add(var.set_color_by_name(config[CONF_COLOR]))
    cg.add(var.set_motion_by_name(config[CONF_MOTION]))
    cg.add(var.set_emotion_by_name(config[CONF_EMOTION]))
    cg.add(var.set_eye_count(config[CONF_EYE_COUNT]))
    cg.add(var.set_update_interval(config[CONF_UPDATE_INTERVAL]))
    for name, value in config[CONF_PARAMS].items():
        cg.add(var.set_param_by_name(name, float(value)))

    for key, _name, kind, options, _icon in SELECTS:
        sel = cg.new_Pvariable(config[key][CONF_ID])
        await select.register_select(sel, config[key], options=options)
        cg.add(var.add_select(sel, getattr(SelectKind, kind)))
    for key, _name, kind, _icon in NUMBERS:
        num = cg.new_Pvariable(config[key][CONF_ID])
        await number.register_number(num, config[key], min_value=-100, max_value=100, step=1)
        cg.add(var.add_number(num, getattr(NumberKind, kind)))
