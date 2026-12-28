#!/usr/bin/env node
// Regenerates the example YAMLs from the builder's own YAML generator, so the
// examples and the builder can never drift apart.
//   node tools/make_examples.mjs          write examples/
//   node tools/make_examples.mjs --check  fail if an example is out of date
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const UI = require(join(root, 'generator', 'eyes-ui.js'));

const examples = [
  { file: 'examples/quickstart/eyes.yaml', name: 'eyes', mode: 'single', preset: 'defaultEye',
    intro: ['Quick start: one GC9A01 round display showing one eye.'] },
  { file: 'examples/dual-gc9a01/eyes_dual.yaml', name: 'eyes-dual', mode: 'dual', preset: 'defaultEye',
    intro: ['Two GC9A01 round displays on one SPI bus: a left and a right eye.',
      ] },
  { file: 'examples/face-gc9a01/eyes_face.yaml', name: 'eyes-face', mode: 'face', preset: 'night_wraith',
    intro: ['One GC9A01 round display showing a whole face (eyes and mouth).',
      'Try style: phantom_scream for the hood mask, or kit_fox, neon_visor and oni_mask.'] },
];

const check = process.argv.includes('--check');
let stale = 0;
for (const ex of examples) {
  const st = UI.defaultState();
  st.mode = ex.mode;
  st.preset = ex.preset;
  st.hw.name = ex.name;
  const yaml = ex.intro.map((l) => '# ' + l).join('\n') + '\n' +
    '# Edit it in the builder: https://91jj.github.io/esphome-eyes-engine/generator/\n' +
    UI.buildYaml(st).replace(/^# ESPHome Eyes Engine – made with the builder\n/, '');
  const path = join(root, ex.file);
  const old = existsSync(path) ? readFileSync(path, 'utf8') : '';
  if (old === yaml) continue;
  if (check) { console.error('out of date: ' + ex.file); stale++; continue; }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, yaml);
  console.log('wrote ' + ex.file);
}
if (check) {
  if (stale) { console.error('run: node tools/make_examples.mjs'); process.exit(1); }
  console.log('examples up to date');
}
