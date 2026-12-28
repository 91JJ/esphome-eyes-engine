# Contributing

Thanks for helping with the Eyes Engine.

## How the project fits together

All styles, parameters and emotions are defined in one place: **`generator/eyes-presets.js`**. Everything else is generated from it, so the builder preview and the device always match.

| File | Role |
|---|---|
| `generator/eyes-presets.js` | Parameter schema, styles, emotions, colours, backdrops (source of truth) |
| `generator/eyes-renderer.js` | Browser renderer and animation (mirrors the C++ code) |
| `generator/eyes-ui.js` | Builder UI and YAML generator |
| `components/eyes_engine/eye_render.cpp` | Device renderer (mirrors the JS renderer) |
| `components/eyes_engine/eye_design.h` | **Generated** parameter and style tables |
| `components/eyes_engine/__init__.py` | YAML schema; the option lists between the GENERATED markers are generated |
| `web/eyes.html` | `/eyes` page; the lists between the GENERATED markers are generated |
| `examples/*` | **Generated** from the builder's YAML generator |

## Adding or changing a style

1. Add the style to the right group in `generator/eyes-presets.js`, with a unique id and only the values that differ from the defaults.
2. Run `node tools/sync_design.mjs` to regenerate the C++ tables and option lists.
3. If you changed the YAML generator, run `node tools/make_examples.mjs`.
4. Open `generator/index.html` and check the style in the preview.
5. Open a pull request.

If you change drawing code, change `eyes-renderer.js` and `eye_render.cpp` together so the preview and the device stay identical.

## Checks before a pull request

```sh
node tools/sync_design.mjs --check
node tools/make_examples.mjs --check
node --check generator/eyes-presets.js generator/eyes-renderer.js generator/eyes-ui.js
```

## Rules

- Keep drawing procedural (shapes and fills, no bitmaps).
- Don't remove or rename existing style ids: people's YAML files use them.
- Comment non-obvious drawing logic.

## Issues

Open an issue with a short description and, if you have one, a reference image.
