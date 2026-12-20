# Contributing to ESPHome Eyes Engine

## Adding a new eye style

1. Decide on a unique short name (e.g. `alienEye`, `zombieEye`). Avoid duplicates with existing styles.

2. Add a drawing function or extend the style switch in `components/eyes_engine/eyes_engine.cpp`.
   Current styles are registered in the `EyeStyle` enum and `STYLE_NAMES` array in the header / cpp.
   Keep the enum and name array in sync.
   Also update `styles/style_list.h`.

3. Register the style in the component’s style table / switch so it can be selected by index or name.

4. Add the name to the YAML `select` options (and to the optional web page if it lists styles).

5. Add a short comment describing the look and any special parameters.

6. Test on at least one hardware target (single eye first).

7. Update this file or the notes if the process changes.

## General rules

- Keep drawing procedural where possible (circles, lines, filled shapes). Avoid large bitmaps unless necessary.
- Prefer integer math and pre-calculated values for speed.
- Comment non-obvious drawing logic.
- Preserve existing styles; do not remove them without discussion.
- Follow the MIT license.

## Reporting issues / suggestions

Open an issue or describe the desired eye (with reference images if possible). Proprietary looks will be recreated procedurally from public descriptions or images.
