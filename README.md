# ESPHome Eyes Engine

Animated eyes and faces for round GC9A01 displays, as an ESPHome external component.

Everything is drawn on the ESP32: smooth gaze, blinks, breathing pupils, 16 emotions, 23 full faces and 107 eye styles. Your YAML only describes the hardware and a starting look. After flashing you can change the look from Home Assistant, the ESPHome web page or the built-in phone remote at `/eyes`.

![Eye styles](docs/images/styles.png)

## Features

- **Eyes or faces**: one eye on one display, a pair of eyes on two displays sharing one SPI bus, or a whole face on one display.
- **130 styles**: 47 detailed eye designs (cute, festive, spooky), the 60 **Original / Classic** eyes, and 23 faces (cute, spooky, robot & space).
- **Faces built from parts**: ears, horns, hair, muzzle, patches, gills, visor, rivets, scanlines, fangs, tongues and nine mouth shapes, plus a hood mask with its own animation and a silent scream.
- **Eye accents**: rings, centre dots, orbiting sparks, spiral dashes, scanner bars, halos, hue-cycling irises and mood-shaped (squashed) irises.
- **16 emotions**: joy, love, starstruck, knockout, dizzy, cheerful, wink, sad, crying, angry, scared, excited, tired, suspicious, curious and shy. They fade in and out; some add symbols, tears or blushes.
- **Natural movement**: saccades, double blinks, breathing pupils and 12 motion modes, including manual gaze from Home Assistant.
- **Smooth on real hardware**: each frame is fixed before the first strip is sent and every pixel is written once, so the top and bottom of an eye always move together.
- **200+ fine-tune settings**, in the builder or in YAML.

## Quick start

1. Open the **[builder](https://91jj.github.io/esphome-eyes-engine/generator/)** (it works on a phone).
2. Choose **Eyes** or **Faces** at the top, and 1 or 2 screens for eyes.
3. Pick a style in the **Style** tab (category menu + search).
4. Check the **Hardware** tab. The defaults match the tested wiring below.
5. Copy or download the YAML, add your `wifi_ssid`, `wifi_password` and `fallback_password` secrets, and flash.
6. Change the look from Home Assistant, the ESPHome web page or `http://<device-ip>/eyes`.

Ready-made files are in [`examples/`](examples).

| Example | Setup |
|---|---|
| [`quickstart/eyes.yaml`](examples/quickstart/eyes.yaml) | One display, one eye |
| [`face-gc9a01/eyes_face.yaml`](examples/face-gc9a01/eyes_face.yaml) | One display, whole face |
| [`dual-gc9a01/eyes_dual.yaml`](examples/dual-gc9a01/eyes_dual.yaml) | Two displays, left and right eye |

## The builder

**[91jj.github.io/esphome-eyes-engine/generator](https://91jj.github.io/esphome-eyes-engine/generator/)**, or open `generator/index.html` locally.

- **Eyes | Faces** switch at the top. Faces mode lists only faces; Eyes mode lists eye styles (Original / Classic first) and offers 1 or 2 screens.
- **Live preview** that stays in view while you scroll, using the same drawing code as the device. Drag an eye or the small gaze pad to steer, or tap *Blink* / *Centre*.
- **Style**: a category menu and a search box instead of one endless list, plus colour and movement.
- **Emotions**: tap a mood to play it; *Auto* lets the style choose. Toggles for auto blink, wander, breathing and the hood-mask animation.
- **Fine-tune**: every setting in folded sections (closed by default), with a section menu, a search box, *Changed only* and per-setting reset.
- **Hardware**: board presets (AZ-Delivery ESP32 DevKit V4, ESP32 30/38-pin, ESP32-C3, ESP32-S3), pin pickers with clash and strapping warnings, SPI speed, draw buffer, frame rate, driver, colour options, rotation, saved looks and `LOOK2.` look codes, and the finished YAML.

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

With two displays only CS is separate. Only the first display gets `reset_pin` (it resets both panels at boot), and the shared DC pin is marked `allow_other_uses: true`. GPIO5 and GPIO15 are strapping pins: ESPHome prints a reminder, but they work fine for chip-select.

⚠️ Power the displays from 3V3, connect GND, and double-check the wiring before powering on.

## Smooth motion

Without PSRAM, `mipi_spi` sends each frame as a series of horizontal strips. If a frame takes longer to send than the eye takes to move, the top strips show the new position while the bottom strips still show the old one: half the eye seems to move first. The engine prevents this by fixing the animation frame before the first strip and writing each pixel exactly once. The builder's YAML also keeps every frame short:

| Setting | Builder default | Why |
|---|---|---|
| `data_rate` | `40MHz` (80 / 40 / 20) | Twice as fast as 20 MHz. Use 20 MHz only for long or noisy wires. |
| `buffer_size` | `25%` (12.5 / 25 / 50%) | Fewer strips per frame. |
| display `update_interval` | `33ms` (25 / 33 / 50 ms) | About 30 fps, with time left over for Wi-Fi and the API. |
| `auto_clear_enabled` | `false` | The engine paints every pixel, so clearing first is wasted work. |
| `sram1_as_iram` (esp32 → framework → advanced) | `true` on classic ESP32 | +40 KB IRAM, as ESPHome's boot log suggests. |

Tips:

- **ESPHome 2026.11 or newer** copies whole blocks of pixels to the panel instead of one pixel at a time, which is faster still. Older versions work, just a little slower.
- If ESPHome warns that the `custom_components` folder is deprecated, delete `/config/custom_components`. This project only needs `external_components`.
- A "cannot lock ref" git message while updating external components is harmless: ESPHome re-clones the repository automatically.

## Configuration

### One display

```yaml
esp32:
  board: az-delivery-devkit-v4
  framework:
    type: arduino
    advanced:
      sram1_as_iram: true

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
    data_rate: 40MHz
    spi_mode: MODE3
    buffer_size: 25%
    dimensions:
      width: 240
      height: 240
    auto_clear_enabled: false
    update_interval: 33ms
    lambda: |-
      id(eyes).draw(it);

eyes_engine:
  id: eyes
  display_id: eye_display
  style: defaultEye      # any style id, e.g. bamboo_bear, robotEye, kit_fox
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
    data_rate: 40MHz
    spi_mode: MODE3
    buffer_size: 25%
    dimensions: { width: 240, height: 240 }
    auto_clear_enabled: false
    update_interval: 33ms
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
    data_rate: 40MHz
    spi_mode: MODE3
    buffer_size: 25%
    dimensions: { width: 240, height: 240 }
    auto_clear_enabled: false
    update_interval: 33ms
    lambda: |-
      id(eyes).draw(it, 1);

eyes_engine:
  id: eyes
  display_id: eye_left
  display_id_right: eye_right
  style: bamboo_bear
```

Both displays share one animation frame, so the left and right eye always match.

### All options

| Option | Default | Description |
|---|---|---|
| `display_id` | – | The (left) display. |
| `display_id_right` | – | The second display; turns on two-display mode. |
| `screens` | 1, or 2 with `display_id_right` | Number of physical displays. |
| `style` (or `preset`) | `defaultEye` | Starting style. Every id is listed in the builder and the *Eye Style* select. |
| `layout` | from the style | `eyes` or `face`. |
| `color` | `preset` | `preset` keeps the style's colours; `brown`, `blue`, `green`, `hazel`, `red`, `yellow`, `purple`, `cyan`, `white`, `black` or `orange` tints the iris. |
| `motion` | `wander` | `wander`, `static`, `blink_only`, `look_left`, `look_right`, `look_up`, `look_down`, `crazy`, `slow_drift`, `orbit`, `pulse`, `manual`. |
| `emotion` | `auto` | `auto` (the style's own mix), `off`, or one emotion name to hold it. |
| `eye_count` | 1 | 2 draws two small eyes on a single display. |
| `update_interval` | 25ms | Animation step while no display is drawing. |
| `params` | – | Fine-tuning on top of the style (see below). |
| `style_select`, `color_select`, `motion_select`, `count_select`, `emotion_select`, `layout_select`, `gaze_x_number`, `gaze_y_number` | created automatically | Override an entity's name, icon or other options. |

### Fine-tuning with `params`

Every setting in the builder's *Fine-tune* tab can be set in YAML by its snake_case name. Colours are written as `"#rrggbb"` and choices as their index. The builder writes this block for you.

```yaml
eyes_engine:
  id: eyes
  display_id: eye_display
  style: robotEye
  params:
    iris_size: 90
    ring_one_color: "#00ffff"
    orbit_count: 6
```

## Controls after flashing

| Entity | Type | What it does |
|---|---|---|
| Eye Style | select | Any of the 130 styles (switches between eyes and face to match). |
| Eye Color | select | `preset` or a colour tint. |
| Eye Motion | select | Motion mode. |
| Eye Count | select | 1 or 2 eyes per display. |
| Eye Emotion | select | `off`, `auto` or one of the 16 emotions. |
| Eye Layout | select | `eyes` or `face`. |
| Eye Gaze X / Eye Gaze Y | number (−100…100) | Point the eyes (switches motion to `manual`). |

From lambdas and automations:

```yaml
on_...:
  - lambda: |-
      id(eyes).trigger_emotion("joy");     // play one emotion once
      id(eyes).blink();                    // blink now
      id(eyes).set_manual_gaze(0.5, -0.2); // x, y in -1..1
```

## The /eyes phone remote

Add `eyes_web` for a phone-first remote at `http://<device-ip>/eyes`. It has an **Eyes | Faces** switch, a category menu with search, colour, movement and eyes-per-screen controls, a gaze pad with Blink / Centre / Wander, and emotion buttons. Tapping a face sends `layout=face` and the face's style in one request; tapping an eye style sends `layout=eyes`.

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

The page uses two small endpoints served by the component, `/eyes/state` and `/eyes/set`, and changes are applied on ESPHome's main loop. With older firmware it falls back to the web server's entity-name URLs. When the phone has internet access, the style cards show live thumbnails.

## Styles

### Faces

![Faces](docs/images/faces.png)

- **Cute Faces** (11): Honey Bear, Marmalade, Kit Fox, Happy Shiba, Bunny, Wise Owl, Axolotl, Frog Prince, Grumpy Cat, Sunny, Frosty Pal
- **Spooky Faces** (7): Night Wraith, Phantom Scream (hood mask), Bonehead, Pumpkin Head, Patchwork, Oni Mask, Count Nocturne
- **Robot & Space Faces** (5): Tin Pal, Brass Bot, Neon Visor, Retro CRT, Spaceling

### Eyes

- **Original / Classic** (60): `defaultEye`, `catEye`, `robotEye`, `scannerEye`, `flamingEye`, `hypnoEye`, `rainbowEye` and more, with rings, orbits, spirals, scanners and mood-shaped irises
- **Critters & Cute** (18): Bamboo Bear, Paddock Pony, Shaggy Coo, Lemon Drop, Bubblegum, Lagoon, Googly, Sweetheart, Manga Blue, Tabby, Night Owl, Dozy, Pleading Pup, Pond Frog, Servo Bot, Little Green, Ruby Friend, Ruby Rascal
- **Festive & Frosty** (10): Northern Lights, Spiced Plum, Silent Night, Glacier, Ornament, Evergreen, Frost Flake, Star Topper, Peppermint, Flurry Globe
- **Fright Night** (19): Venom, Grouch, Green Meanie, Inferno, All-Nighter, Bog Beast, Bone Socket, Walker, Hellfire, Gourd Glow, Old Billy, Reaper, Nosferatu, Wisp, Hex, Full Moon, Wyrm, Chrome Optic, Hollow Gaze

![Original / Classic eyes](docs/images/classic.png)

## Project layout

| Path | What it is |
|---|---|
| `components/eyes_engine/` | The ESPHome component (C++ renderer, animation, entities) |
| `components/eyes_web/` | Optional `/eyes` remote (page, `/eyes/set`, `/eyes/state`) |
| `generator/` | The builder (GitHub Pages) with the shared design data and renderer |
| `web/eyes.html` | The `/eyes` remote page |
| `examples/` | Ready-made YAML files |
| `tools/` | Generators that keep the C++ tables, option lists and examples in sync |

## Contributing

See [CONTRIBUTING.md](docs/CONTRIBUTING.md).

## License

MIT – see [LICENSE](LICENSE).
