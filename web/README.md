# Optional Web Page

`eyes.html` is a lightweight optional visual selector for the Eyes Engine.

## How to use

Serve it with the existing `custom_web_server` component (or any static file server):

```yaml
external_components:
  - source: github://sylphrena0/esphome-custom-web-server@8ed5732cfe46aecbaee490e3a7dbac97545b18d2
    components: [custom_web_server]

custom_web_server:
  - path: /eyes
    html: eyes.html
```

Place `eyes.html` next to your YAML (or adjust the path).

It calls the template selects defined in the example YAML. Entity IDs may need small adjustments to match your exact configuration.

This page is completely optional and does not affect the core C++ component.
