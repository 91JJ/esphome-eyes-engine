# ESPHome Eyes Engine

Custom C++ component for smooth, high-performance animated eyes on ESPHome (GC9A01 and other displays).

All eye styles, animations, gaze, blinks and effects live in C++ for maximum smoothness and the largest possible set of eyes. YAML only configures hardware and selects.

## Quick start (copy-paste YAML)

Ready-to-use configuration that pulls the component, creates the web-portal selects, and serves the `/eyes` page:

- [`examples/quickstart/eyes.yaml`](examples/quickstart/eyes.yaml)

Works on ESPHome 2026.1.0 through 2026.4.2+.

Default hardware is the AZ-Delivery ESP32 DevKit V4 + GC9A01A. Change board/pins as needed.

## YAML Generator

A simple browser-based generator lives in [`generator/`](generator/).
Select version, board, display, eye count and starting style → it outputs a complete YAML.

## Eyes Engine Component

The custom C++ component lives in `components/eyes_engine/`.

It currently includes 38 styles and 11 motion modes with smooth gaze, randomised blinks, height scaling for emotions, wink support, improved character approximations (Homer, Kenny, Vader, Shrek, Wall-E), and single/dual.

A ready-to-use example that drives a GC9A01A with the component is in:

- [`examples/eyes-engine-gc9a01/`](examples/eyes-engine-gc9a01/)

Optional lightweight web selector:

- [`web/eyes.html`](web/eyes.html) (see `web/README.md`)

The original full YAML + lambda version is preserved as a reference:

- [`examples/az-delivery-esp32-gc9a01/`](examples/az-delivery-esp32-gc9a01/)

⚠️ Always read the electronics safety warnings in the example READMEs.

## Goals

- All drawing and animation in custom component (no heavy YAML lambdas).
- Easy example YAMLs for ESPHome ≥ 2025.1 covering common boards and displays.
- Optional custom `/eyes` web page for live selection.
- Future GitHub Pages interactive generator that produces a flashable YAML for any board/display combination.
- Clear contribution path so anyone can add new eyes.

## Status

Early stage. Component, quickstart YAML, optional web page and generator are usable.

## License

MIT – see [LICENSE](LICENSE).
