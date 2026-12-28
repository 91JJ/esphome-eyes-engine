#!/usr/bin/env node
/*
 * Regenerates the firmware-side design tables from generator/eyes-presets.js:
 *   - components/eyes_engine/eye_design.h      (parameter table + presets)
 *   - components/eyes_engine/__init__.py       (block between GENERATED markers)
 *   - web/eyes.html                            (block between GENERATED markers)
 *
 * Usage:  node tools/sync_design.mjs          write files
 *         node tools/sync_design.mjs --check  exit 1 if anything is out of date
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const E = require(join(root, 'generator/eyes-presets.js'));
const check = process.argv.includes('--check');

const upper = (k) => 'P_' + E.snake(k).toUpperCase();
const num = (v) => {
  const n = typeof v === 'string' && v[0] === '#' ? parseInt(v.slice(1), 16) : Number(v);
  if (!Number.isFinite(n)) throw new Error('bad value ' + v);
  return Number.isInteger(n) ? n + '.0f' : n + 'f';
};
const kind = (p) => (p.t === 'color' ? 'COLOR' : p.t === 'select' ? 'CHOICE' : 'NUMBER');

// ------------------------------------------------------------------ eye_design.h
const STRUCT = `/// A complete design: one value per parameter. Colours are stored as 0xRRGGBB
/// (exact in a float), choices as their option index.
struct EyeDesign {
  float v[PARAM_COUNT];

  EyeDesign() { this->reset(); }
  void reset() {
    for (size_t i = 0; i < PARAM_COUNT; i++)
      this->v[i] = PARAM_INFO[i].default_value;
  }
  void apply(const PresetInfo &preset) {
    this->reset();
    for (uint8_t i = 0; i < preset.count; i++) {
      if (preset.values[i].param < PARAM_COUNT)
        this->v[preset.values[i].param] = preset.values[i].value;
    }
  }
  float operator[](Param p) const { return this->v[p]; }
  int choice(Param p) const { return static_cast<int>(this->v[p]); }
  uint32_t rgb(Param p) const { return static_cast<uint32_t>(this->v[p]) & 0xFFFFFF; }

  /// Recolours the iris from one base colour (same maths as tintValues() in the builder).
  void tint(uint32_t base) {
    const float c[3] = {float((base >> 16) & 0xFF), float((base >> 8) & 0xFF), float(base & 0xFF)};
    auto ch = [](float x) -> uint32_t {
      float y = std::floor(x + 0.5f);
      return y < 0 ? 0u : (y > 255 ? 255u : static_cast<uint32_t>(y));
    };
    auto pack = [&](float r, float g, float b) { return float((ch(r) << 16) | (ch(g) << 8) | ch(b)); };
    auto lift = [&](int i, float t) { return c[i] + (255.0f - c[i]) * t; };
    this->v[P_IRIS_OUTER_COLOR] = pack(c[0] * 0.45f, c[1] * 0.45f, c[2] * 0.45f);
    this->v[P_IRIS_INNER_COLOR] = pack(lift(0, 0.15f), lift(1, 0.15f), lift(2, 0.15f));
    this->v[P_STRAND_COLOR] = pack(lift(0, 0.45f), lift(1, 0.45f), lift(2, 0.45f));
    this->v[P_LIMBUS_COLOR] = pack(c[0] * 0.2f, c[1] * 0.2f, c[2] * 0.2f);
  }
};

inline int find_param(const char *name) {
  for (size_t i = 0; i < PARAM_COUNT; i++) {
    if (std::strcmp(PARAM_INFO[i].name, name) == 0)
      return static_cast<int>(i);
  }
  return -1;
}

inline int find_preset(const char *name) {
  for (size_t i = 0; i < PRESET_COUNT; i++) {
    if (std::strcmp(PRESETS[i].name, name) == 0)
      return static_cast<int>(i);
  }
  return -1;
}
`;

let h = '';
h += '// GENERATED FILE - do not edit by hand.\n';
h += '// Source: generator/eyes-presets.js  ->  node tools/sync_design.mjs\n';
h += '#pragma once\n\n#include <cmath>\n#include <cstddef>\n#include <cstdint>\n#include <cstring>\n\n';
h += 'namespace esphome {\nnamespace eyes_engine {\n\n';
h += '/// Every design parameter, in schema order.\nenum Param : uint8_t {\n';
for (const p of E.PARAMS) h += '  ' + upper(p.k) + ',\n';
h += '  PARAM_COUNT\n};\n\n';
h += 'enum class ParamKind : uint8_t { NUMBER, COLOR, CHOICE };\n\n';
h += 'struct ParamInfo {\n  const char *name;\n  float default_value;\n  float min_value;\n  float max_value;\n  ParamKind kind;\n};\n\n';
h += 'inline constexpr ParamInfo PARAM_INFO[PARAM_COUNT] = {\n';
for (const p of E.PARAMS) {
  const lo = p.t === 'range' ? p.min : 0;
  const hi = p.t === 'range' ? p.max : p.t === 'select' ? p.opts.length - 1 : 0xffffff;
  h += '    {"' + E.snake(p.k) + '", ' + num(p.d) + ', ' + num(lo) + ', ' + num(hi) + ', ParamKind::' + kind(p) + '},\n';
}
h += '};\n\n';
h += '/// Weight parameter for each emotion (same order as EMOTIONS in eye_emotions.h).\n';
h += 'inline constexpr Param EMOTION_WEIGHT_PARAM[' + E.EMOTIONS.length + '] = {\n';
h += E.EMOTIONS.map((e) => '    ' + upper('weight' + e.id[0].toUpperCase() + e.id.slice(1))).join(',\n') + ',\n};\n\n';
h += 'struct ParamValue {\n  Param param;\n  float value;\n};\n\n';
h += 'struct PresetInfo {\n  const char *name;\n  const char *group;\n  const ParamValue *values;\n  uint8_t count;\n};\n\n';
E.PRESETS.forEach((p, i) => {
  const vals = Object.entries(p.values);
  h += '// ' + p.name + '\n';
  h += 'inline constexpr ParamValue PRESET_VALUES_' + i + '[] = {';
  h += vals.length ? '\n' + vals.map(([k, v]) => '    {' + upper(k) + ', ' + num(v) + '}').join(',\n') + ',\n' : '{PARAM_COUNT, 0.0f}';
  h += '};\n';
});
h += '\ninline constexpr PresetInfo PRESETS[] = {\n';
E.PRESETS.forEach((p, i) => {
  h += '    {"' + p.id + '", "' + p.group + '", PRESET_VALUES_' + i + ', ' + Object.keys(p.values).length + '},\n';
});
h += '};\ninline constexpr size_t PRESET_COUNT = sizeof(PRESETS) / sizeof(PRESETS[0]);\n\n';
h += STRUCT + '\n}  // namespace eyes_engine\n}  // namespace esphome\n';

// ------------------------------------------------------------------ python block
const pyList = (name, items) => name + ' = [\n' + items.map((x) => '    "' + x + '",').join('\n') + '\n]\n';
let py = '';
py += pyList('STYLE_OPTIONS', E.PRESETS.map((p) => p.id));
py += pyList('COLOR_OPTIONS', E.COLORS.map((c) => c[0]));
py += pyList('MOTION_OPTIONS', E.MOTIONS);
py += pyList('EMOTION_OPTIONS', ['off', 'auto'].concat(E.EMOTIONS.map((e) => e.id)));
py += '# parameter name -> "color" | "number"\nPARAM_KINDS = {\n' +
  E.PARAMS.map((p) => '    "' + E.snake(p.k) + '": "' + (p.t === 'color' ? 'color' : 'number') + '",').join('\n') + '\n}\n';

// ------------------------------------------------------------------ web block
const web = 'const STYLE_GROUPS = ' + JSON.stringify(E.GROUPS.map((g) => ({ name: g.name, kind: g.kind === 'face' ? 'face' : 'eyes', styles: g.presets.map((p) => [p.id, p.name]) }))) + ';\n' +
  'const EMOTIONS = ' + JSON.stringify(E.EMOTIONS.map((e) => [e.id, e.name])) + ';\n' +
  'const COLORS = ' + JSON.stringify(E.COLORS.map((c) => c[0])) + ';\n' +
  'const MOTIONS = ' + JSON.stringify(E.MOTIONS) + ';\n';

function replaceBlock(file, text, start, end) {
  const src = readFileSync(join(root, file), 'utf8');
  const a = src.indexOf(start), b = src.indexOf(end);
  if (a < 0 || b < 0) throw new Error('GENERATED markers missing in ' + file);
  return src.slice(0, a + start.length) + '\n' + text + src.slice(b);
}

const outputs = [
  ['components/eyes_engine/eye_design.h', h],
  ['components/eyes_engine/__init__.py', replaceBlock('components/eyes_engine/__init__.py', py, '# BEGIN GENERATED (tools/sync_design.mjs)', '# END GENERATED')],
  ['web/eyes.html', replaceBlock('web/eyes.html', web, '// BEGIN GENERATED (tools/sync_design.mjs)', '// END GENERATED')],
];
let stale = 0;
for (const [file, text] of outputs) {
  const path = join(root, file);
  let cur = '';
  try { cur = readFileSync(path, 'utf8'); } catch (e) { /* new file */ }
  if (cur === text) continue;
  stale++;
  if (check) console.error('out of date: ' + file);
  else { writeFileSync(path, text); console.log('wrote ' + file); }
}
if (check && stale) process.exit(1);
if (!stale) console.log('design tables up to date (' + E.PARAMS.length + ' params, ' + E.PRESETS.length + ' presets)');
