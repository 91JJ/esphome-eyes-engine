# Contributing

Thanks for wanting to add to the Eyes Engine.

## Adding a new eye

1. Pick a short unique name (`alienEye`, `zombieEye`, etc.).
2. Add it to the `EyeStyle` enum in `components/eyes_engine/eyes_engine.h`.
3. Add the same name to `STYLE_NAMES` in `eyes_engine.cpp` and to `styles/style_list.h`.
4. Add a case in `apply_style_overrides_` (and extra drawing in `draw_eye_` if it needs special shapes).
5. Test on a single eye first.
6. Open a pull request.

Keep drawing procedural (circles, lines, fills). Avoid large bitmaps when possible.

## Style ideas

- Emotion variants (squashed lids, different iris size)
- Character approximations (procedural, from public reference)
- Special effects (rings, scan lines, flames, hearts)

## Rules

- Do not remove existing styles without discussion.
- Comment non-obvious drawing logic.
- Follow the MIT license.

## Issues

Open an issue with a short description and, if you have one, a reference image. Proprietary looks will be recreated procedurally from public descriptions.
