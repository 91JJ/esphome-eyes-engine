# ESPHome Eyes Engine

Animated eyes and faces for round GC9A01 displays, as an ESPHome external component.

The engine draws everything on the ESP32: smooth gaze, blinks, breathing pupils, 16 emotions, faces and 118 styles. Your YAML only describes the hardware and a starting look. After flashing you can change the look from Home Assistant, the ESPHome web page or the built-in `/eyes` control page.

![Eye styles](docs/images/styles.png)

## Features

- **118 styles**: 58 detailed designs (cute, seasonal, spooky and full faces) plus the 60 classic styles, so older YAML files keep working.
- **One or two displays**: one eye on one display, a whole face on one display, or a pair of eyes on two displays sharing one SPI bus.
- **Face mode**: parametric faces with eyes, mouth, cheeks and markings, plus a Ghostface mask with its own animation and a silent scream.
- **16 emotions**: joy, love, starstruck, K.O., dizzy, cheerful, wink, sad, crying, angry, scared, excited, tired, suspicious, curious and shy. They fade in and out, and some show symbols (hearts, stars, ✕, spirals, > <) or tears and blushes.
- **Natural movement**: saccades, double blinks, breathing pupils, plus 12 motion modes, including manual gaze you can drive from Home Assistant.
- **Fine-tuning**: over 150 design parameters, which you can set from the builder or in YAML.
- **Builder** on GitHub Pages: pick a style, watch it move, drag the gaze, try emotions, tune it, then copy a complete YAML.

## Quick start

1. Open the **[builder](https://91jj.github.io/esphome-eyes-engine/generator/)**.
2. Pick a style and a setup: *1 display · eye*, *1 display · face* or *2 displays · eyes*.
3. Check the board and pins under **Hardware & YAML**. The defaults match the tested wiring below.
4. Copy or download the YAML, add your `wifi_ssid`, `wifi_password` and `fallback_password` secrets, and flash.
5. Change the look from Home Assistant, the ESPHome web page or `http://<device-ip>/eyes`.

Ready-made files are also in [`examples/`](examples).

| Example | Setup |
|---|---|
| [`quickstart/eyes.yaml`](examples/quickstart/eyes.yaml) | One display, one eye |
| [`face-gc9a01/eyes_face.yaml`](examples/face-gc9a01/eyes_face.yaml) | One display, whole face |
| [`dual-gc9a01/eyes_dual.yaml`](examples/dual-gc9a01/eyes_dual.yaml) | Two displays, left and right eye |

## The builder

Everything happens on one page: **[91jj.github.io/esphome-eyes-engine/generator](https://91jj.github.io/esphome-eyes-engine/generator/)**. You can also open `generator/index.html` locally.

1. **Style**: all 118 styles with thumbnails, grouped and searchable.
2. **Preview**: a live preview at the displays' real resolution. It uses the same drawing code as the device, so what you see is what the displays show. Drag an eye to steer the gaze. You can also force a blink, look ahead, toggle auto blink, random gaze, pupil breathing and the Ghostface animation, and choose a backdrop and the preview size. There is also a mounting rotation (0–270°, optionally mirrored) for each display.
3. **Emotion**: *Auto* plays the style's own emotion mix, *Off* disables emotions, and picking one of the 16 holds it.
4. **Fine-tune**: every design parameter, grouped (eyeball, iris, pupil, highlights, lids, face, mouth, emotions, symbols, movement…). Changed values are marked, and you can reset them per value, per group or all at once.
5. **My designs**: save designs in your browser, or share one as an `EYES1:` code.
6. **Hardware & YAML**: board presets (AZ-Delivery ESP32 DevKit V4, ESP32 30-pin and 38-pin, ESP32-C3, ESP32-S3), pin pickers that warn about clashes and strapping pins, SPI frequency and mode, driver (`mipi_spi` or `ili9xxx`), colour options and the `/eyes` page. Copy or download the finished YAML.

## Wiring

Tested hardware: **AZ-Delivery ESP32 DevKit V4** with **1.28" 240×240 GC9A01A** round displays.

| Display pin | ESP32 | Notes |
|---|---|---|
| SCL (SCK) | GPIO18 | shared |
| SDA (MOSI) | GPIO23 | shared |
| DC | GPIO16 | shared |
| RST | GPIO17 | shared |
| CS | GPIO5 | left / only display |
| CS (second display) | GPIO15 | right display |
| VCC | 3V3 | |
| GND | GND | |

Display settings that work with these panels: `platform: mipi_spi`, `model: GC9A01A`, `invert_colors: true`, `color_order: bgr`, `data_rate: 20MHz`, `spi_mode: MODE3`.

With two displays, only CS is separate. Only the first display gets `reset_pin`: it resets both panels once at boot. The shared DC pin is marked `allow_other_uses: true`. The builder and the dual example already do this.

⚠️ Power the displays from 3V3, connect GND, and double-check the wiring before powering on.

## Configuration

### One display

```yaml
external_components:
  - source: github://91JJ/esphome-eyes-engine@main
    components: [eyes_engine]

spi:
  - id: eye_spi
    clk_pin: GPIO18
    mosi_pin: GPIO23

display:
  - platform: mipi_spi
    id: eye_display
    model: GC9A01A
    spi_id: eye_spi
    cs_pin: GPIO5
    dc_pin: GPIO16
    reset_pin: GPIO17
    invert_colors: true
    color_order: bgr
    data_rate: 20MHz
    spi_mode: MODE3
    dimensions:
      width: 240
      height: 240
    update_interval: 25ms
    lambda: |-
      id(eyes).draw(it);

eyes_engine:
  id: eyes
  display_id: eye_display
  style: defaultEye      # any style id, e.g. panda, pony, cat, ghost_face
  # layout: face         # a whole face on this display
```

### Two displays

```yaml
display:
  - platform: mipi_spi
    id: eye_left
    model: GC9A01A
    spi_id: eye_spi
    cs_pin: GPIO5
    dc_pin:
      number: GPIO16
      allow_other_uses: true
    reset_pin: GPIO17
    invert_colors: true
    color_order: bgr
    data_rate: 20MHz
    spi_mode: MODE3
    dimensions: { width: 240, height: 240 }
    update_interval: 25ms
    lambda: |-
      id(eyes).draw(it, 0);

  - platform: mipi_spi
    id: eye_right
    model: GC9A01A
    spi_id: eye_spi
    cs_pin: GPIO15
    dc_pin:
      number: GPIO16
      allow_other_uses: true
    invert_colors: true
    color_order: bgr
    data_rate: 20MHz
    spi_mode: MODE3
    dimensions: { width: 240, height: 240 }
    update_interval: 25ms
    lambda: |-
      id(eyes).draw(it, 1);

eyes_engine:
  id: eyes
  display_id: eye_left
  display_id_right: eye_right
  style: panda
```

### All options

| Option | Default | Description |
|---|---|---|
| `display_id` | – | The (left) display. |
| `display_id_right` | – | The second display; this turns on two-display mode. |
| `screens` | 1, or 2 with `display_id_right` | Number of physical displays. |
| `style` (or `preset`) | `defaultEye` | Starting style. Every style id is listed in the builder and the *Eye Style* select. |
| `layout` | from the style | `eyes` or `face`. |
| `color` | `preset` | `preset` keeps the style's colours; `brown`, `blue`, `green`, `hazel`, `red`, `yellow`, `purple`, `cyan`, `white`, `black` or `orange` tints the iris. |
| `motion` | `wander` | `wander`, `static`, `blink_only`, `look_left`, `look_right`, `look_up`, `look_down`, `crazy`, `slow_drift`, `orbit`, `pulse`, `manual`. |
| `emotion` | `auto` | `auto` (the style's own emotion mix), `off`, or one emotion name to hold it. |
| `eye_count` | 1 | 2 draws two small eyes on a single display. |
| `update_interval` | 25ms | Animation step. |
| `params` | – | Fine-tuning on top of the style (see below). |
| `style_select`, `color_select`, `motion_select`, `count_select`, `emotion_select`, `layout_select`, `gaze_x_number`, `gaze_y_number` | created automatically | Override an entity's name, icon or other entity options. |

### Fine-tuning with `params`

Every parameter from the builder's *Fine-tune* panel can be set in YAML using its snake_case name. Colours are written as `"#rrggbb"`, and choices as their index. The builder writes this block for you.

```yaml
eyes_engine:
  id: eyes
  display_id: eye_display
  style: panda
  params:
    iris_size: 90
    lid_color: "#123456"
    gaze_speed: 40
```

## Controls after flashing

The component creates these entities. They show up in Home Assistant and on the ESPHome web page:

| Entity | Type | What it does |
|---|---|---|
| Eye Style | select | Any of the 118 styles (also switches between eyes and face to match the style). |
| Eye Color | select | `preset` or a colour tint. |
| Eye Motion | select | Motion mode. |
| Eye Count | select | 1 or 2 eyes per display. |
| Eye Emotion | select | `off`, `auto` or one of the 16 emotions. |
| Eye Layout | select | `eyes` or `face`. |
| Eye Gaze X / Eye Gaze Y | number (−100…100) | Point the eyes somewhere (switches motion to `manual`). |

From lambdas and automations:

```yaml
on_...:
  - lambda: |-
      id(eyes).trigger_emotion("joy");     // play one emotion once
      id(eyes).blink();                    // blink now
      id(eyes).set_manual_gaze(0.5, -0.2); // x, y in -1..1
```

## The /eyes page

Add the `eyes_web` component for a phone-friendly control page at `http://<device-ip>/eyes`. It has a style gallery, emotion buttons, layout, colour, motion and eye-count controls, and a drag pad that steers the gaze.

```yaml
web_server:
  port: 80
  version: 3

external_components:
  - source: github://91JJ/esphome-eyes-engine@main
    components: [eyes_engine, eyes_web]

eyes_web:
  path: /eyes
  # html: my_eyes.html   # optional: your own page (local file or URL)
```

The page talks to the ESPHome web server's REST API, so `web_server` is required. When the phone has internet access, the style cards show live thumbnails.

## Styles

![Faces](docs/images/faces.png)

- **Cute** (18): Panda, Pony, Highland Cow, glossy eyes, Googly, hearts, anime, Cat, Owl, Sleepy, Puppy, Frog, Robot, Alien and more
- **Seasonal** (10): Aurora, Mulled Wine, Midnight, Ice Blue, Bauble, Snowflake, Gold Star, Candy Cane, Snow Globe…
- **Spooky** (19): Poison, Grinch, Fire, Bloodshot, Monster, Skeleton, Zombie, Demon, Vampire, Werewolf, Dragon, Cyborg, Possessed…
- **1-display faces** (11): Shadow Spirit, Ghost Face, Skull, Jack-o'-Lantern, Stitched Zombie, Tin Robot, Martian, Kitten, Little Bear, Beaming Face, Snowman
- **Classic** (60): the original styles (`defaultEye`, `catEye`, `robotEye`, `hypnoEye`…), kept so existing configs work unchanged

![Classic styles](docs/images/classic.png)

## Project layout

| Path | What it is |
|---|---|
| `components/eyes_engine/` | The ESPHome component (C++ renderer, animation, entities) |
| `components/eyes_web/` | Optional `/eyes` page server |
| `generator/` | The builder (GitHub Pages) and its shared design data and renderer |
| `web/eyes.html` | The `/eyes` control page |
| `examples/` | Ready-made YAML files |
| `tools/` | Generators that keep the C++ tables, option lists and examples in sync |

## Contributing

See [CONTRIBUTING.md](docs/CONTRIBUTING.md).

## License

MIT – see [LICENSE](LICENSE).
