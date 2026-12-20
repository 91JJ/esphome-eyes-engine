# ESPHome Eyes Engine

Smooth animated eyes for ESPHome, written in C++ so they stay fluid even with many styles.

The component draws everything. Your YAML only sets the hardware and a starting look. After flashing you can change style, colour, motion and eye count from the web portal or Home Assistant.

## What you get

- 38 eye styles (default, anime, cat, robot, flaming, Homer, Kenny, Vader, Shrek, Wall-E and more)
- Smooth gaze, randomised blinks, height scaling and wink
- Single or dual eyes on one display
- Four selects that appear automatically in the ESPHome web portal
- Optional `/eyes` page for a simple visual selector

## Visual examples

| Default | Cat | Robot |
|---------|-----|-------|
| ![default](docs/images/default-eye.jpg) | ![cat](docs/images/cat-eye.jpg) | ![robot](docs/images/robot-eye.jpg) |

More styles (anime, flaming, skull, terminator, minion, pumpkin, heart, etc.) are included in the component.

## Quick start

1. Copy the example YAML below (or use the [builder](generator/index.html)).
2. Place `web/eyes.html` next to your YAML if you want the `/eyes` page.
3. Set your Wi-Fi secrets.
4. Flash.
5. Open the normal ESPHome web portal or `http://<ip>/eyes`.

### Short YAML example

```yaml
external_components:
  - source: github://91JJ/esphome-eyes-engine@main
    components: [eyes_engine]
  - source: github://sylphrena0/esphome-custom-web-server@8ed5732cfe46aecbaee490e3a7dbac97545b18d2
    components: [custom_web_server]

web_server:
  port: 80
  version: 3

custom_web_server:
  - path: /eyes
    html: eyes.html

# ... spi + display ...

eyes_engine:
  id: eyes
  display_id: eye_display
  style: defaultEye          # starting style only
  color: brown
  motion: wander
  eye_count: 1
  update_interval: 25ms
```

The full ready-to-flash file (with board, pins and Wi-Fi) is in [`examples/quickstart/eyes.yaml`](examples/quickstart/eyes.yaml).  
Default hardware is the AZ-Delivery ESP32 DevKit V4 + GC9A01A.

## Optional /eyes page

A tiny HTML selector is included. Serve it with the custom web server shown above.

Snippet:

```html
<label>Style<br>
  <select id="style" onchange="setStyle(this.value)">
    <option>defaultEye</option>
    <option>animeEye</option>
    <option>catEye</option>
    <option>robotEye</option>
    <!-- more options -->
  </select>
</label>
```

Full page: [`web/eyes.html`](web/eyes.html)

## YAML builder

A multi-step browser builder lives in [`generator/`](generator/).  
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
