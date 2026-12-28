# ESPHome Eyes Engine

Smooth animated eyes for ESPHome, written in C++ so they stay fluid even with many styles.

The component draws everything. Your YAML only sets the hardware and a starting look. After flashing you can change style, colour, emotion, motion and eye count from the web portal or Home Assistant.

## What you get

- 60 eye styles (default, anime, cat, robot, flaming, Homer, Kenny, Vader, Shrek, Wall-E and more)
- Emotion system (Off / Auto + 16 emotions) with fade blend, symbol overlays (`><`, heart, star, X, spiral) and animated tears
- Smooth gaze, randomised blinks, height scaling and wink
- MANUAL motion mode for external gaze control
- Single or dual eyes on one display (optional second display pointer supported)
- Five selects (eye_style, eye_color, eye_emotion, eye_motion, eye_count) that appear automatically in the ESPHome web portal
- Optional `/eyes` page for a simple visual selector

## Latest changes (v2026.12.28)

- **Emotion system**: new `emotion` select with simple fade-in blend.
- **Symbol overlays**: `><` (joy), heart, star, X, spiral drawn over the iris when the matching emotion is active.
- **Tear drops**: animated tears for the Crying emotion.
- **MANUAL motion mode**: external control of gaze via `set_manual_gaze()`.
- Existing 60 styles, smooth blink state machine, and gaze easing are fully preserved.
- `/eyes` web page updated with Emotion dropdown.
- Component now auto-creates the `eye_emotion` select.

Previous release: [v2026.12.21](https://github.com/91JJ/esphome-eyes-engine/releases/tag/v2026.12.21)

## Visual examples

These are illustrative previews. The real eyes are drawn procedurally in C++ on the device (circles, slits, rings, highlights). The look is close but not a pixel-perfect screenshot.

| Default | Cat | Robot |
|---------|-----|-------|
| ![default](docs/images/default-eye.svg) | ![cat](docs/images/cat-eye.svg) | ![robot](docs/images/robot-eye.svg) |

More styles (anime, flaming, skull, terminator, minion, pumpkin, heart, etc.) are included in the component.

## Quick start

1. Copy the example YAML below (or use the [builder](https://91JJ.github.io/esphome-eyes-engine/generator/)).
2. For the custom `/eyes` page, add the `eyes_web` component (see Web options below).
3. Set your Wi-Fi secrets.
4. Flash.
5. Open the normal ESPHome web portal or `http://<ip>/eyes`.

### Short YAML example

```yaml
external_components:
  - source: github://91JJ/esphome-eyes-engine@v2026.12.28
    components: [eyes_engine]

web_server:
  port: 80
  version: 3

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

eyes_engine:
  id: eyes
  display_id: eye_display
  style: defaultEye          # starting style only
  color: brown
  emotion: off
  motion: wander
  eye_count: 1
  update_interval: 25ms
```

The full ready-to-flash file (with board, pins and Wi-Fi) is in [`examples/quickstart/eyes.yaml`](examples/quickstart/eyes.yaml).  
Default hardware is the AZ-Delivery ESP32 DevKit V4 + GC9A01A.

## Web options

Choose one:

| Option | What you get | YAML |
|--------|--------------|------|
| **Full** | Custom `/eyes` visual page (project’s own `eyes_web` component) | See below |
| **Lightweight** (default) | Normal ESPHome web portal with the Style / Color / Emotion / Motion / Count selects | `web_server:` only |
| **None** | No web UI at all | Omit `web_server` |

The component always creates the selects, so even with **None** you can still control the eyes from Home Assistant.

### Full option (custom `/eyes` page)

Add `eyes_web` to the components list and the block:

```yaml
external_components:
  - source: github://91JJ/esphome-eyes-engine@v2026.12.28
    components: [eyes_engine, eyes_web]

eyes_web:
```

That is all. The page is fetched from GitHub at build time and embedded. No local file needed.

## YAML builder

A multi-step browser builder lives at [https://91JJ.github.io/esphome-eyes-engine/generator/](https://91JJ.github.io/esphome-eyes-engine/generator/).  
Look → Display → Board → Pins → YAML.  
It outputs the same compact config.

## Hardware notes

Default wiring (AZ-Delivery + GC9A01A):

| Display | ESP32 |
|---------|-------|
| SCL     | GPIO18 |
| SDA     | GPIO23 |
| CS      | GPIO5 |
| DC      | GPIO16 |
| RST     | GPIO17 |
| VCC     | 3V3 |
| GND     | GND |

⚠️ Power the display from 3V3, common ground, double-check pins before powering on.  
Full warnings and product link are in the example READMEs.

## Adding your own eyes

See [CONTRIBUTING.md](docs/CONTRIBUTING.md).

## License

MIT – see [LICENSE](LICENSE).

## ⚠️ Electronics warning

- Power the GC9A01A from the ESP32 **3V3** pin (or a regulated 3.3 V supply). Do not connect VCC to 5 V unless you have confirmed the module is 5 V tolerant.
- Always connect a common ground between the ESP32 and the display.
- Double-check SCL, SDA, CS, DC and RST before powering on. Wrong pins can leave the display blank or damage the module.
- Do not power multiple high-current devices from the ESP32’s 3V3 regulator without checking the load. If anything gets hot, stop.
- This is a hobby project. Use at your own risk. The authors are not responsible for damaged hardware.

Full pinout and product link are in the example READMEs.
