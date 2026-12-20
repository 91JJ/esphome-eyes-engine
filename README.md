# ESPHome Eyes Engine

Smooth animated eyes for ESPHome, written in C++ so they stay fluid even with many styles.

The component draws everything. Your YAML only sets the hardware and a starting look. After flashing you can change style, colour, motion and eye count from the web portal or Home Assistant.

## What you get

- 60 eye styles (default, anime, cat, robot, flaming, Homer, Kenny, Vader, Shrek, Wall-E and more)
- Smooth gaze, randomised blinks, height scaling and wink
- Single or dual eyes on one display
- Four selects that appear automatically in the ESPHome web portal
- Optional `/eyes` page (served by our own `eyes_web` component)

## Visual examples

These are simple illustrative previews (SVG). The real eyes are drawn procedurally in C++ on the device. The look is close in style but not a pixel-perfect screenshot.

| Default | Cat | Robot |
|---------|-----|-------|
| ![default](docs/images/default-eye.svg) | ![cat](docs/images/cat-eye.svg) | ![robot](docs/images/robot-eye.svg) |

## Quick start

1. Copy the example YAML below (or use the [YAML builder](https://91jj.github.io/esphome-eyes-engine/generator/)).
2. Set your Wi-Fi secrets.
3. Flash.
4. Open the normal ESPHome web portal or `http://<ip>/eyes`.

### Short YAML example (lightweight)

```yaml
external_components:
  - source: github://91JJ/esphome-eyes-engine@main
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
    update_interval: 25ms
    lambda: |-
      id(eyes).draw(it);

eyes_engine:
  id: eyes
  display_id: eye_display
  style: defaultEye
  color: brown
  motion: wander
  eye_count: 1
  update_interval: 25ms
```

The `lambda` and `update_interval` on the display are required. Without them the panel stays on the RGB test card.

### Full option (custom /eyes page)

Add `eyes_web` to the components list and the block:

```yaml
external_components:
  - source: github://91JJ/esphome-eyes-engine@main
    components: [eyes_engine, eyes_web]

eyes_web:
```

That is all. The page is fetched from GitHub at build time and embedded. No local file needed.

### Private repository

If the repo is private, `github://` cannot clone it. Use a token instead:

```yaml
external_components:
  - source:
      type: git
      url: https://github.com/91JJ/esphome-eyes-engine
      ref: main
      username: 91JJ
      password: !secret github_token
    components: [eyes_engine]   # or [eyes_engine, eyes_web]
```

The full ready-to-flash file is in [`examples/quickstart/eyes.yaml`](examples/quickstart/eyes.yaml).  
Default hardware is the AZ-Delivery ESP32 DevKit V4 + GC9A01A.

## Web options

| Option | What you get |
|--------|--------------|
| **Full** | Custom `/eyes` page via `eyes_web` (`components: [eyes_engine, eyes_web]` + `eyes_web:`) |
| **Lightweight** (default) | Normal ESPHome portal with the selects (`components: [eyes_engine]`) |
| **None** | No web UI (Home Assistant still works) |

## YAML builder

[https://91jj.github.io/esphome-eyes-engine/generator/](https://91jj.github.io/esphome-eyes-engine/generator/)

Pick a starting eye from the visual grid, choose board and options, then copy the generated YAML.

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
