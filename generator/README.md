# Builder

The builder is one page: **https://91jj.github.io/esphome-eyes-engine/generator/**. You can also open `index.html` locally. It is built for phones first and also works on desktop.

- **Eyes | Faces** at the top. Faces mode shows only faces and uses one display; Eyes mode shows eye styles and lets you pick 1 or 2 screens.
- **Live preview** that stays in view, with *Blink*, *Centre* and a small gaze pad (you can also drag on the eye).
- Four tabs instead of one long page:
  - **Style**: category menu + search, colour and movement.
  - **Emotions**: tap a mood; toggles for auto blink, wander, breathing and the hood-mask animation.
  - **Fine-tune**: 200+ settings in folded sections, with a section menu, search, *Changed only* and reset buttons.
  - **Hardware**: board, pins (with clash and strapping checks), SPI speed (80/40/20 MHz), draw buffer, frame rate, driver, colours, rotation, saved looks, `LOOK2.` look codes and the YAML.

## Files

| File | Role |
|---|---|
| `index.html` | Page layout and styles |
| `eyes-presets.js` | Styles, settings, emotions (shared with the device code generator) |
| `eyes-renderer.js` | Renderer and animation (same output as the device) |
| `eyes-ui.js` | Builder logic and YAML generator (usable from Node for tests) |

Defaults match the tested hardware: AZ-Delivery ESP32 DevKit V4 with GC9A01A displays on SCL GPIO18, SDA GPIO23, CS GPIO5 (second display GPIO15), DC GPIO16 and RST GPIO17, using `mipi_spi`, MODE3, 40 MHz, a 25% buffer, 33 ms frames, inverted colours and BGR.
