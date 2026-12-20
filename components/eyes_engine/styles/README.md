# Per-eye style code

This folder holds (or will hold) the individual eye drawing implementations.

The GitHub Pages generator and future selective builds can include only the styles a user chooses by compiling the corresponding files from here.

Current full drawing logic still lives in `../eyes_engine.cpp` for simplicity.
As styles are split out they will move into files such as:

- `homer.cpp` / `homer.h`
- `vader.cpp` / `vader.h`
- etc.

`style_list.h` is the single source of truth for the list of available style names.
