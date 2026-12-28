# ESPHome Eyes Engine

Smooth animated eyes for ESPHome, written in C++ so they stay fluid even with many styles.

The component draws everything. Your YAML only sets the hardware and a starting look. After flashing you can change style, colour, emotion, motion, layout and eye count from the web portal or Home Assistant.

## What you get

- 60 eye styles plus a ghostface face layout
- Emotion system (Off / Auto + 16 emotions) with fade blend, symbol overlays (`><`, heart, star, X, spiral) and animated tears
- Smooth gaze, randomised blinks, height scaling and wink
- MANUAL motion mode for external gaze control
- Single display (one or two eyes) or **dual independent GC9A01 displays**
- Layout select: `eyes` or `face` (simple Ghostface-style mask + mouth)
- Six selects that appear automatically in the ESPHome web portal
- Optional `/eyes` page and a browser **Eyes Studio** preview

## Latest changes (v2026.12.28+)

- Dual independent display support (`display_id_right`)
- Layout select (`eye_layout`: eyes / face)
- Eyes Studio live canvas preview with drag-to-gaze and YAML export
- Dual-screen example YAML
- Emotion system, symbol overlays, tears, MANUAL gaze (from prior release)

Previous release: [v2026.12.28](https://github.com/91JJ/esphome-eyes-engine/releases/tag/v2026.12.28)

## Quick start

1. Use the [YAML builder](https://91JJ.github.io/esphome-eyes-engine/generator/) or the [Eyes Studio](https://91JJ.github.io/esphome-eyes-engine/generator/studio.html).
2. For two physical displays, see the dual example below.
3. Set your Wi-Fi secrets and flash.
4. Open the ESPHome web portal or `http://<ip>/eyes`.

### Dual-display YAML (two GC9A01s)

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
    id: eye_left
    model: GC9A01A
    spi_id: eye_spi
    cs_pin: GPIO5
    dc_pin: GPIO16
    reset_pin: GPIO17
    invert_colors: true
    color_order: bgr
    data_rate: 20MHz
    spi_mode: MODE3
    dimensions: { width: 240, height: 240 }

  - platform: mipi_spi
    id: eye_right
    model: GC9A01A
    spi_id: eye_spi
    cs_pin: GPIO15
    dc_pin: GPIO16
    reset_pin: GPIO17
    invert_colors: true
    color_order: bgr
    data_rate: 20MHz
    spi_mode: MODE3
    dimensions: { width: 240, height: 240 }

eyes_engine:
  id: eyes
  display_id: eye_left
  display_id_right: eye_right
  style: defaultEye
  emotion: off
  motion: wander
  layout: eyes
  eye_count: 1
```

Full file: [`examples/dual-gc9a01/eyes_dual.yaml`](examples/dual-gc9a01/eyes_dual.yaml)

### Single-display YAML

```yaml
eyes_engine:
  id: eyes
  display_id: eye_display
  style: defaultEye
  emotion: off
  motion: wander
  eye_count: 1
```

## Eyes Studio (GitHub Pages)

Live canvas preview, drag-to-gaze, style/emotion/layout controls, and YAML export:

**https://91JJ.github.io/esphome-eyes-engine/generator/studio.html**

## Hardware notes

Default single-display wiring (AZ-Delivery + GC9A01A):

| Display | ESP32 |
|---------|-------|
| SCL     | GPIO18 |
| SDA     | GPIO23 |
| CS      | GPIO5 |
| DC      | GPIO16 |
| RST     | GPIO17 |
| VCC     | 3V3 |
| GND     | GND |

For dual: add a second CS on GPIO15 (or any free pin). Share SCL/SDA/DC/RST. Power both from 3V3, common ground.

⚠️ Power from 3V3, common ground, double-check pins before powering on.

## Adding your own eyes

See [CONTRIBUTING.md](docs/CONTRIBUTING.md).

## License

MIT – see [LICENSE](LICENSE).
