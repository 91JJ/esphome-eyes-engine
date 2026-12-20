# Optional Web Page

`eyes.html` is a lightweight visual selector for the Eyes Engine.

## How to use (our own component)

```yaml
external_components:
  - source: github://91JJ/esphome-eyes-engine@main
    components: [eyes_engine, eyes_web]

web_server:
  port: 80

eyes_web:
  path: /eyes
  html: eyes.html          # place this file next to your YAML
```

This uses the project’s own `eyes_web` component. No external web-server component is required.

The page is optional. With only `web_server:` the Style / Color / Motion / Count selects still appear in the normal ESPHome portal.
