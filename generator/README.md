# Builder

The builder is a single page: **https://91jj.github.io/esphome-eyes-engine/generator/**. You can also open `index.html` locally.

It has five steps:

1. **Style**: all styles with thumbnails, grouped and searchable.
2. **Preview**: a live animation at real display resolution, with drag-to-gaze, blink and look-ahead buttons, and toggles for auto blink, random gaze, breathing and the Ghostface animation. You can also pick a backdrop, the preview size and a mounting rotation for each display.
3. **Emotion**: auto, off, or hold one of the 16 emotions.
4. **Fine-tune**: every design parameter, with changed values marked.
5. **My designs and Hardware & YAML**: saved designs, `EYES1:` share codes, board and pin selection with clash checks, then Copy or Download the YAML.

## Files

| File | Role |
|---|---|
| `index.html` | Page layout and styles |
| `eyes-presets.js` | Styles, parameters, emotions (shared with the device code generator) |
| `eyes-renderer.js` | Renderer and animation (same output as the device) |
| `eyes-ui.js` | Builder logic and YAML generator (usable from Node for tests) |

Defaults match the tested hardware: AZ-Delivery ESP32 DevKit V4 with GC9A01A displays on SCL GPIO18, SDA GPIO23, CS GPIO5 (second display GPIO15), DC GPIO16 and RST GPIO17, using `mipi_spi`, MODE3, 20 MHz, inverted colours and BGR.
