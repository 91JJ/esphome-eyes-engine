# YAML Generator

Open `index.html` in a browser (or host it on GitHub Pages).

It walks through:
- ESPHome version
- Board (defaults to AZ-Delivery ESP32 DevKit V4)
- Display (GC9A01A)
- Eye count, starting style and colour

Then it produces a complete copy-paste YAML that includes the Eyes Engine component, web-portal selects, and the `/eyes` page.

The component creates the selects itself, so the generated YAML stays compact.
