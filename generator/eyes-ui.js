/*
 * ESPHome Eyes Engine – builder logic and page.
 * Pure helpers (state, validation, YAML, share codes) work in Node too:
 *   const B = require('./eyes-ui.js'); B.buildYaml(B.defaultState());
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./eyes-presets.js'), null);
  else root.EyesUI = factory(root.EyesPresets, root.EyesRenderer);
})(typeof self !== 'undefined' ? self : this, function (E, R) {
  'use strict';

  // ================================================================== hardware tables
  const GPIO_CLASSIC = [0, 2, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33];
  const GPIO_C3 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 21];
  const GPIO_S3 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 21, 38, 39, 40, 41, 42, 45, 46, 47, 48];
  const WIRING_CLASSIC = { clk: 18, mosi: 23, cs: 5, cs2: 15, dc: 16, rst: 17 };

  /** Supported boards; the first entry is the tested reference build. */
  const BOARDS = {
    azdelivery: { name: 'AZ-Delivery ESP32 DevKit V4', board: 'az-delivery-devkit-v4', gpios: GPIO_CLASSIC,
      strapping: [0, 2, 5, 12, 15], note: 'Tested reference hardware.', pins: WIRING_CLASSIC, iram: true },
    esp32_30: { name: 'ESP32 DevKit (30-pin)', board: 'esp32dev', gpios: GPIO_CLASSIC, strapping: [0, 2, 5, 12, 15], pins: WIRING_CLASSIC, iram: true },
    esp32_38: { name: 'ESP32 DevKitC (38-pin)', board: 'esp32dev', gpios: GPIO_CLASSIC, strapping: [0, 2, 5, 12, 15], pins: WIRING_CLASSIC, iram: true },
    c3: { name: 'ESP32-C3 SuperMini / DevKitM-1', board: 'esp32-c3-devkitm-1', gpios: GPIO_C3, strapping: [2, 8, 9],
      busy: [20, 21], pins: { clk: 4, mosi: 6, cs: 7, cs2: 10, dc: 5, rst: 3 } },
    s3: { name: 'ESP32-S3 DevKitC-1', board: 'esp32-s3-devkitc-1', gpios: GPIO_S3, strapping: [0, 3, 45, 46],
      pins: { clk: 12, mosi: 11, cs: 10, cs2: 9, dc: 13, rst: 14 } },
  };
  const DRIVERS = { mipi_spi: 'mipi_spi (recommended)', ili9xxx: 'ili9xxx (legacy)' };
  /** SPI clock choices, fastest first. 40 MHz is the safe default for GC9A01 on short wires. */
  const SPI_SPEEDS = { '80MHz': '80 MHz – fastest, short wires only', '40MHz': '40 MHz – smooth (default)', '20MHz': '20 MHz – long or noisy wires' };
  /** Draw buffer as a share of one 240x240 panel (mipi_spi only). */
  const BUFFERS = { '12.5%': '12.5% – least RAM', '25%': '25% – balanced (default)', '50%': '50% – fewer strips, more RAM' };
  const REFRESH = { '25ms': '40 fps', '33ms': '30 fps (default)', '50ms': '20 fps' };
  const SPI_MODES = ['MODE0', 'MODE3'];
  const ROTATIONS = ['0°', '90°', '180°', '270°', '0° M', '90° M', '180° M', '270° M'];
  /** Output kinds: 'eyes' on one or two displays, or a whole 'face' on one display. */
  const MODES = { single: 'Eyes · 1 display', dual: 'Eyes · 2 displays', face: 'Face · 1 display' };

  function defaultHardware() {
    return { board: 'azdelivery', driver: 'mipi_spi', clk: 18, mosi: 23, cs: 5, cs2: 15, dc: 16, rst: 17,
      dataRate: '40MHz', buffer: '25%', refresh: '33ms', spiMode: 'MODE3', invert: true, colorOrder: 'bgr',
      name: 'eyes', web: true, rot: [0, 0] };
  }
  function defaultState() {
    return { mode: 'single', preset: 'defaultEye', overrides: {}, color: 'preset', motion: 'wander', emotion: 'auto', hw: defaultHardware() };
  }

  // ================================================================== catalogue helpers
  const COLOR_HEX = {};
  E.COLORS.forEach(function (c) { COLOR_HEX[c[0]] = c[1]; });
  const kindOfGroup = function (g) { return g.kind === 'face' ? 'face' : 'eyes'; };
  const GROUP_BY_ID = {};
  E.GROUPS.forEach(function (g) { GROUP_BY_ID[g.id] = g; });
  function kindOf(id) {
    const p = E.PRESET_BY_ID[id];
    if (!p) return 'eyes';
    const g = GROUP_BY_ID[p.group];
    return g ? kindOfGroup(g) : (+p.values.layout === 1 ? 'face' : 'eyes');
  }
  /** Groups shown for a kind ('eyes' or 'face'). */
  function groupsFor(kind) { return E.GROUPS.filter(function (g) { return kindOfGroup(g) === kind; }); }

  /** Preset values plus colour tint: what overrides are measured against. */
  function baseDesign(st) {
    const d = E.design(st.preset);
    if (st.color !== 'preset' && COLOR_HEX[st.color]) Object.assign(d, E.tintValues(COLOR_HEX[st.color]));
    return d;
  }
  /** The design exactly as the device builds it. */
  function effectiveDesign(st) {
    const d = Object.assign(baseDesign(st), st.overrides);
    d.layout = st.mode === 'face' ? 1 : 0;
    return d;
  }
  function sameValue(a, b) {
    if (typeof a === 'string' || typeof b === 'string') return String(a).toLowerCase() === String(b).toLowerCase();
    return Math.abs(+a - +b) < 1e-6;
  }
  function changedParams(st) {
    const base = baseDesign(st), out = {};
    Object.keys(st.overrides).forEach(function (k) {
      if (k === 'layout' || !E.PARAM_BY_KEY[k]) return;
      if (!sameValue(st.overrides[k], base[k])) out[k] = st.overrides[k];
    });
    return out;
  }

  // ================================================================== wiring checks
  function wiredPins(hw, mode) {
    const out = [['SPI clock (SCL)', hw.clk], ['SPI data (SDA)', hw.mosi], [mode === 'dual' ? 'CS left' : 'CS', hw.cs], ['DC', hw.dc]];
    if (mode === 'dual') out.push(['CS right', hw.cs2]);
    if (hw.rst !== null && hw.rst !== '' && hw.rst !== undefined && hw.rst >= 0) out.push(['Reset', hw.rst]);
    return out;
  }
  /** [{level: 'bad'|'warn', text, roles}] */
  function validate(st) {
    const hw = st.hw, b = BOARDS[hw.board] || BOARDS.azdelivery, issues = [], seen = {};
    const pins = wiredPins(hw, st.mode);
    pins.forEach(function (p) {
      if (b.gpios.indexOf(+p[1]) < 0) issues.push({ level: 'bad', text: p[0] + ': GPIO' + p[1] + ' cannot be used on ' + b.name + '.', roles: [p[0]] });
      (seen[p[1]] = seen[p[1]] || []).push(p[0]);
    });
    Object.keys(seen).forEach(function (g) {
      if (seen[g].length > 1) issues.push({ level: 'bad', text: 'GPIO' + g + ' is wired twice (' + seen[g].join(' + ') + ').', roles: seen[g] });
    });
    pins.forEach(function (p) {
      if (b.strapping.indexOf(+p[1]) >= 0) issues.push({ level: 'warn', text: p[0] + ' sits on strapping pin GPIO' + p[1] + '. Fine for a display, ESPHome just prints a reminder.', roles: [p[0]] });
      if (b.busy && b.busy.indexOf(+p[1]) >= 0) issues.push({ level: 'warn', text: p[0] + ' is on GPIO' + p[1] + ', also used for USB/serial on this board.', roles: [p[0]] });
    });
    if (hw.dataRate === '80MHz') issues.push({ level: 'warn', text: '80 MHz needs short, tidy wires. Drop to 40 MHz if you see noise or colour speckles.', roles: [] });
    if (!/^[a-z0-9-]{1,31}$/.test(slug(hw.name))) issues.push({ level: 'bad', text: 'Device name: use a-z, 0-9 and hyphens.', roles: [] });
    return issues;
  }

  // ================================================================== YAML
  const SUB = function (n) { return '$' + '{' + n + '}'; };
  function slug(s) { return String(s || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 31); }
  function titleCase(s) { return (slug(s) || 'eyes').split('-').map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' '); }
  function num(v) { return String(Math.round(+v * 1000) / 1000); }
  function quote(s) { return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'; }

  function panelYaml(out, st, id, cs, resets, rot, lambda, sharedDc) {
    const hw = st.hw, mipi = hw.driver !== 'ili9xxx';
    out.push('  - platform: ' + (mipi ? 'mipi_spi' : 'ili9xxx'));
    out.push('    id: ' + id);
    out.push('    model: GC9A01A');
    out.push('    spi_id: eye_spi');
    out.push('    cs_pin: GPIO' + cs);
    if (sharedDc) {
      out.push('    dc_pin:');
      out.push('      number: GPIO' + hw.dc);
      out.push('      allow_other_uses: true  # shared by both displays');
    } else {
      out.push('    dc_pin: GPIO' + hw.dc);
    }
    if (resets && hw.rst >= 0) out.push('    reset_pin: GPIO' + hw.rst);
    else if (sharedDc && hw.rst >= 0) out.push('    # no reset_pin: the left display resets both panels at boot');
    out.push('    invert_colors: ' + (hw.invert ? 'true' : 'false'));
    out.push('    color_order: ' + hw.colorOrder);
    out.push('    data_rate: ' + hw.dataRate);
    out.push('    spi_mode: ' + hw.spiMode);
    if (mipi) out.push('    buffer_size: ' + hw.buffer);
    out.push('    dimensions:');
    out.push('      width: 240');
    out.push('      height: 240');
    const r = (+rot || 0) & 7;
    if (!mipi) {
      if (r) {
        const t = [[0, 0, 0], [1, 0, 1], [1, 1, 0], [0, 1, 1]][r % 4];
        if (r >= 4) t[0] ^= 1;
        out.push('    transform:');
        out.push('      mirror_x: ' + !!t[0]);
        out.push('      mirror_y: ' + !!t[1]);
        out.push('      swap_xy: ' + !!t[2]);
      }
    } else {
      if (r % 4) out.push('    rotation: ' + (r % 4) * 90);
      if (r >= 4) {
        out.push('    transform:');
        out.push('      mirror_x: true');
        out.push('      mirror_y: false');
        out.push('      swap_xy: false');
      }
    }
    out.push('    auto_clear_enabled: false  # the engine paints every pixel');
    out.push('    update_interval: ' + hw.refresh);
    out.push('    lambda: |-');
    out.push('      ' + lambda);
  }

  function buildYaml(st) {
    const hw = st.hw, b = BOARDS[hw.board] || BOARDS.azdelivery, dual = st.mode === 'dual';
    const preset = E.PRESET_BY_ID[st.preset] || E.PRESET_BY_ID.defaultEye;
    const name = slug(hw.name) || 'eyes', rot = hw.rot || [0, 0], out = [];
    out.push('# ESPHome Eyes Engine – made with the builder');
    out.push('# ' + MODES[st.mode] + ' · ' + b.name + ' · style: ' + preset.name);
    out.push('# Wiring: SCL→GPIO' + hw.clk + ', SDA→GPIO' + hw.mosi + ', DC→GPIO' + hw.dc +
      (hw.rst >= 0 ? ', RST→GPIO' + hw.rst : '') + ', CS' + (dual ? ' left' : '') + '→GPIO' + hw.cs + (dual ? ', CS right→GPIO' + hw.cs2 : '') +
      ', VCC→3V3, GND→GND');
    if (dual) out.push('# Both displays share SCL, SDA, DC and RST; only CS differs.');
    out.push('');
    out.push('substitutions:');
    out.push('  device_name: ' + name);
    out.push('  friendly_name: ' + titleCase(name));
    out.push('');
    out.push('esphome:');
    out.push('  name: ' + SUB('device_name'));
    out.push('  friendly_name: ' + SUB('friendly_name'));
    out.push('');
    out.push('esp32:');
    out.push('  board: ' + b.board);
    out.push('  framework:');
    out.push('    type: arduino');
    if (b.iram) {
      out.push('    advanced:');
      out.push('      sram1_as_iram: true  # +40 KB IRAM on classic ESP32');
    }
    out.push('');
    out.push('logger:');
    out.push('  level: INFO');
    out.push('');
    out.push('api:');
    out.push('');
    out.push('ota:');
    out.push('  - platform: esphome');
    out.push('');
    out.push('wifi:');
    out.push('  ssid: !secret wifi_ssid');
    out.push('  password: !secret wifi_password');
    out.push('  ap:');
    out.push('    ssid: ' + SUB('device_name'));
    out.push('    password: !secret fallback_password');
    out.push('');
    out.push('captive_portal:');
    out.push('');
    if (hw.web) {
      out.push('web_server:');
      out.push('  port: 80');
      out.push('  version: 3');
      out.push('');
    }
    out.push('external_components:');
    out.push('  - source: github://91JJ/esphome-eyes-engine@main');
    out.push('    components: [' + (hw.web ? 'eyes_engine, eyes_web' : 'eyes_engine') + ']');
    out.push('');
    if (hw.web) {
      out.push('# Phone remote at http://<device-ip>/eyes');
      out.push('eyes_web:');
      out.push('  path: /eyes');
      out.push('');
    }
    out.push('spi:');
    out.push('  - id: eye_spi');
    out.push('    clk_pin: GPIO' + hw.clk);
    out.push('    mosi_pin: GPIO' + hw.mosi);
    out.push('');
    out.push('display:');
    if (dual) {
      panelYaml(out, st, 'eye_left', hw.cs, true, rot[0], 'id(eyes).draw(it, 0);', true);
      out.push('');
      panelYaml(out, st, 'eye_right', hw.cs2, false, rot[1], 'id(eyes).draw(it, 1);', true);
    } else {
      panelYaml(out, st, 'eye_display', hw.cs, true, rot[0], 'id(eyes).draw(it);', false);
    }
    out.push('');
    out.push('eyes_engine:');
    out.push('  id: eyes');
    if (dual) {
      out.push('  display_id: eye_left');
      out.push('  display_id_right: eye_right');
    } else {
      out.push('  display_id: eye_display');
    }
    out.push('  style: ' + preset.id);
    if ((st.mode === 'face') !== (kindOf(preset.id) === 'face')) out.push('  layout: ' + (st.mode === 'face' ? 'face' : 'eyes'));
    out.push('  color: ' + st.color);
    out.push('  motion: ' + st.motion);
    out.push('  emotion: ' + quote(st.emotion));
    const ch = changedParams(st), keys = Object.keys(ch);
    if (keys.length) {
      out.push('  # Your fine-tuning on top of the style');
      out.push('  params:');
      keys.forEach(function (k) {
        const p = E.PARAM_BY_KEY[k], v = ch[k];
        out.push('    ' + E.snake(k) + ': ' + (p.t === 'color' ? quote(String(v).toLowerCase()) : num(v)));
      });
    }
    out.push('');
    return out.join('\n');
  }

  // ================================================================== share codes ("look codes")
  const CODE_TAG = 'LOOK2.';
  function toB64Url(s) {
    const b = typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64');
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function fromB64Url(s) {
    let b = s.replace(/-/g, '+').replace(/_/g, '/');
    while (b.length % 4) b += '=';
    return typeof atob === 'function' ? decodeURIComponent(escape(atob(b))) : Buffer.from(b, 'base64').toString('utf8');
  }
  /** Compact snapshot of the look (no hardware). */
  function lookData(st) {
    return { style: st.preset, out: st.mode, tint: st.color, move: st.motion, mood: st.emotion, tweaks: changedParams(st) };
  }
  function encodeShare(st) { return CODE_TAG + toB64Url(JSON.stringify(lookData(st))); }
  /** Applies a look snapshot to a copy of st; throws on bad input. */
  function applyLook(st, data) {
    if (!data || typeof data !== 'object') throw new Error('Not a look');
    if (!E.PRESET_BY_ID[data.style]) throw new Error('Unknown style ' + data.style);
    const out = Object.assign({}, st, { preset: data.style, overrides: {} });
    if (MODES[data.out]) out.mode = data.out;
    if (COLOR_HEX[data.tint] !== undefined) out.color = data.tint;
    if (E.MOTIONS.indexOf(data.move) >= 0) out.motion = data.move;
    if (data.mood === 'auto' || data.mood === 'off' || E.EMOTIONS.some(function (x) { return x.id === data.mood; })) out.emotion = data.mood;
    const tw = data.tweaks || {};
    Object.keys(tw).forEach(function (k) {
      const p = E.PARAM_BY_KEY[k];
      if (!p || k === 'layout') return;
      const v = tw[k];
      if (p.t === 'color') { if (/^#[0-9a-f]{6}$/i.test(v)) out.overrides[k] = v.toLowerCase(); }
      else if (isFinite(+v)) out.overrides[k] = +v;
    });
    return out;
  }
  function parseShare(code) {
    const s = String(code || '').trim();
    if (s.indexOf(CODE_TAG) !== 0 || !/^[A-Za-z0-9_-]+$/.test(s.slice(CODE_TAG.length))) throw new Error('Look codes start with ' + CODE_TAG);
    return JSON.parse(fromB64Url(s.slice(CODE_TAG.length)));
  }
  function decodeShare(st, code) { return applyLook(st, parseShare(code)); }

  const api = { BOARDS: BOARDS, DRIVERS: DRIVERS, MODES: MODES, ROTATIONS: ROTATIONS, SPI_SPEEDS: SPI_SPEEDS, BUFFERS: BUFFERS,
    REFRESH: REFRESH, defaultState: defaultState, defaultHardware: defaultHardware, effectiveDesign: effectiveDesign,
    changedParams: changedParams, validate: validate, buildYaml: buildYaml, encodeShare: encodeShare, decodeShare: decodeShare,
    parseShare: parseShare, applyLook: applyLook, kindOf: kindOf, groupsFor: groupsFor, slug: slug };
  if (!R || typeof document === 'undefined') return api;

  // ================================================================== page
  const KEY_STATE = 'eyesEngine.builder.v2', KEY_LOOKS = 'eyesEngine.looks.v2', KEY_TAB = 'eyesEngine.tab.v2';
  const $ = function (id) { return document.getElementById(id); };
  function h(tag, props, kids) {
    const n = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      const v = props[k];
      if (v === undefined || v === null) return;
      if (k === 'text') n.textContent = v;
      else if (k === 'class') n.className = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function note(t) { const n = $('toast'); n.textContent = t; n.classList.add('show'); clearTimeout(note.t); note.t = setTimeout(function () { n.classList.remove('show'); }, 1700); }
  function readKey(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v === null ? fallback : v; } catch (e) { return fallback; } }
  function writeKey(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* storage off */ } }
  function press(node, on) { node.setAttribute('aria-pressed', on ? 'true' : 'false'); }

  let S = defaultState();
  (function restore() {
    const saved = readKey(KEY_STATE, null);
    if (!saved) return;
    try { S = applyLook(S, saved.look); } catch (e) { S = defaultState(); }
    S.hw = Object.assign(defaultHardware(), saved.hw || {});
    if (!BOARDS[S.hw.board]) S.hw.board = 'azdelivery';
    if (!SPI_SPEEDS[S.hw.dataRate]) S.hw.dataRate = '40MHz';
    if (!BUFFERS[S.hw.buffer]) S.hw.buffer = '25%';
    if (!REFRESH[S.hw.refresh]) S.hw.refresh = '33ms';
  })();
  const recent = { eyes: S.mode === 'face' ? 'defaultEye' : S.preset, face: S.mode === 'face' ? S.preset : 'honey_bear',
    screens: S.mode === 'dual' ? 2 : 1 };
  const anim = new R.Animator(E.EMOTIONS, E.EMOTION_DEFAULTS);
  anim.reset(performance.now());
  anim.motion = S.motion;
  let D = effectiveDesign(S), P = R.buildPalette(D), stale = false, yamlTimer = 0;
  const kind = function () { return S.mode === 'face' ? 'face' : 'eyes'; };

  function saveState() { writeKey(KEY_STATE, { look: lookData(S), hw: S.hw }); }
  /** Called after any state change. */
  function refresh(opts) {
    stale = true;
    saveState();
    if (opts && opts.rebuild) buildTuning();
    else syncTuning();
    syncQuick();
    clearTimeout(yamlTimer);
    yamlTimer = setTimeout(renderYaml, 80);
  }

  // ------------------------------------------------------------------ Eyes | Faces
  function setKind(k) {
    if (k === kind()) return;
    if (k === 'face') { recent.eyes = S.preset; S.mode = 'face'; S.preset = recent.face; }
    else { recent.face = S.preset; S.mode = recent.screens === 2 ? 'dual' : 'single'; S.preset = recent.eyes; }
    if (kindOf(S.preset) !== k) S.preset = groupsFor(k)[0].presets[0].id;
    S.overrides = {};
    category = groupOf(S.preset);
    fillCategories();
    refresh({ rebuild: true });
    placeScreens();
  }
  function setScreens(n) {
    if (kind() === 'face') return;
    recent.screens = n;
    S.mode = n === 2 ? 'dual' : 'single';
    refresh({ rebuild: true });
    placeScreens();
  }

  // ------------------------------------------------------------------ style picker
  let category = null;
  const tiles = {};
  function groupOf(id) { const p = E.PRESET_BY_ID[id]; return p ? p.group : null; }
  function orderedGroups(k) {
    const list = groupsFor(k).slice();
    list.sort(function (a, b) { return (b.id === 'originals') - (a.id === 'originals'); });
    return list;
  }
  function fillCategories() {
    const sel = $('catSel');
    sel.innerHTML = '';
    const k = kind();
    const total = orderedGroups(k).reduce(function (n, g) { return n + g.presets.length; }, 0);
    sel.appendChild(h('option', { value: '*', text: (k === 'face' ? 'All faces' : 'All eyes') + ' (' + total + ')' }));
    orderedGroups(k).forEach(function (g) { sel.appendChild(h('option', { value: g.id, text: g.name + ' (' + g.presets.length + ')' })); });
    if (!category || (category !== '*' && !orderedGroups(k).some(function (g) { return g.id === category; }))) category = groupOf(S.preset) || '*';
    sel.value = category;
    showTiles();
  }
  function tileFor(p) {
    if (tiles[p.id]) return tiles[p.id];
    const cv = h('canvas', { width: 240, height: 240, 'aria-hidden': 'true' });
    const btn = h('button', { class: 'tile', type: 'button', 'data-id': p.id, title: p.name, onclick: function () { pickStyle(p.id); } },
      [cv, h('span', { text: p.name })]);
    tiles[p.id] = { node: btn, canvas: cv, painted: false, words: (p.name + ' ' + p.id.replace(/_/g, ' ')).toLowerCase() };
    return tiles[p.id];
  }
  let paintQueue = [];
  function pump() {
    const t0 = performance.now();
    while (paintQueue.length && performance.now() - t0 < 12) {
      const t = paintQueue.shift();
      if (t.painted) continue;
      const id = t.node.dataset.id, d = E.design(id);
      if (kindOf(id) === 'face') d.layout = 1;
      R.paint(t.canvas, d, R.buildPalette(d), R.restFrame(d, 0), 1, { single: true });
      t.painted = true;
    }
    if (paintQueue.length) requestAnimationFrame(pump);
  }
  function showTiles() {
    const grid = $('styleGrid'), term = $('findStyle').value.trim().toLowerCase(), k = kind();
    grid.innerHTML = '';
    paintQueue = [];
    let n = 0;
    orderedGroups(k).forEach(function (g) {
      if (category !== '*' && g.id !== category && !term) return;
      g.presets.forEach(function (p) {
        const t = tileFor(p);
        if (term && t.words.indexOf(term) < 0) return;
        t.node.classList.toggle('on', p.id === S.preset);
        grid.appendChild(t.node);
        if (!t.painted) paintQueue.push(t);
        n++;
      });
    });
    if (!n) grid.appendChild(h('p', { class: 'muted', text: 'No styles match “' + term + '”.' }));
    $('styleCount').textContent = n + (n === 1 ? ' style' : ' styles');
    requestAnimationFrame(pump);
  }
  function pickStyle(id) {
    S.preset = id;
    S.overrides = {};
    recent[kind()] = id;
    Object.keys(tiles).forEach(function (k) { tiles[k].node.classList.toggle('on', k === id); });
    refresh({ rebuild: true });
  }

  // ------------------------------------------------------------------ preview
  const screens = [];
  function screenCanvas(index) {
    const cv = h('canvas', { width: 240, height: 240, class: 'screen', 'aria-label': index ? 'Right display' : 'Left display' });
    let held = false;
    const aim = function (ev) {
      const r = cv.getBoundingClientRect();
      anim.setManual(((ev.clientX - r.left) / r.width) * 2 - 1, ((ev.clientY - r.top) / r.height) * 2 - 1, D);
    };
    cv.addEventListener('pointerdown', function (ev) { held = true; anim.drag = true; cv.setPointerCapture(ev.pointerId); aim(ev); });
    cv.addEventListener('pointermove', function (ev) { if (held) aim(ev); });
    const let_go = function () { if (!held) return; held = false; anim.drag = false; anim.saccadeAt = performance.now() + 700; };
    cv.addEventListener('pointerup', let_go);
    cv.addEventListener('pointercancel', let_go);
    return cv;
  }
  function placeScreens() {
    const box = $('screens');
    box.innerHTML = '';
    screens.length = 0;
    const two = S.mode === 'dual';
    box.classList.toggle('two', two);
    for (let i = 0; i < (two ? 2 : 1); i++) {
      const cv = screenCanvas(i);
      screens.push(cv);
      box.appendChild(h('figure', null, [cv, h('figcaption', { text: (two ? (i ? 'Right' : 'Left') + ' · ' : '') + 'CS GPIO' + (i ? S.hw.cs2 : S.hw.cs) })]));
    }
  }
  function frameLoop() {
    const now = performance.now();
    if (stale) { D = effectiveDesign(S); P = R.buildPalette(D); stale = false; }
    anim.motion = S.motion;
    const f = anim.frame(now, D, { autoEmotions: S.emotion === 'auto' ? undefined : false });
    if (S.mode === 'dual') {
      if (screens[0]) R.paint(screens[0], D, P, f, 1, { single: false });
      if (screens[1]) R.paint(screens[1], D, P, f, -1, { single: false });
    } else if (screens[0]) {
      R.paint(screens[0], D, P, f, 1, { single: true });
    }
    requestAnimationFrame(frameLoop);
  }
  function wireGazePad() {
    const pad = $('gazePad'), dot = pad.querySelector('i');
    let held = false;
    const aim = function (ev) {
      const r = pad.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, ((ev.clientX - r.left) / r.width) * 2 - 1));
      const y = Math.max(-1, Math.min(1, ((ev.clientY - r.top) / r.height) * 2 - 1));
      dot.style.left = (50 + x * 40) + '%';
      dot.style.top = (50 + y * 40) + '%';
      anim.setManual(x, y, D);
    };
    pad.addEventListener('pointerdown', function (ev) { held = true; anim.drag = true; pad.setPointerCapture(ev.pointerId); aim(ev); });
    pad.addEventListener('pointermove', function (ev) { if (held) aim(ev); });
    const done = function () {
      if (!held) return;
      held = false; anim.drag = false; anim.saccadeAt = performance.now() + 900;
      dot.style.left = dot.style.top = '50%';
    };
    pad.addEventListener('pointerup', done);
    pad.addEventListener('pointercancel', done);
  }
  function syncQuick() {
    const k = kind();
    document.querySelectorAll('#kindSwitch button').forEach(function (b) { press(b, b.dataset.kind === k); });
    document.querySelectorAll('#screenCount button').forEach(function (b) { press(b, +b.dataset.n === (S.mode === 'dual' ? 2 : 1)); });
    $('screenCount').hidden = k === 'face';
    const p = E.PRESET_BY_ID[S.preset];
    $('nowShowing').textContent = (p ? p.name : S.preset) + ' · ' + MODES[S.mode];
    document.body.dataset.kind = k;
    $('tintSel').value = S.color;
    $('moveSel').value = S.motion;
    document.querySelectorAll('#moodChips button').forEach(function (b) { press(b, b.dataset.mood === S.emotion); });
    const d = effectiveDesign(S);
    $('maskToggle').hidden = !(k === 'face' && +d.maskStyle === 1);
    press($('maskToggle'), +d.maskAnim === 1);
    $('rotRight').hidden = S.mode !== 'dual';
    [['rotLeft', 0], ['rotRight', 1]].forEach(function (r) {
      $(r[0]).querySelectorAll('button').forEach(function (b) { press(b, +b.dataset.i === (S.hw.rot[r[1]] || 0)); });
    });
  }

  // ------------------------------------------------------------------ moods
  function setMood(v) {
    S.emotion = v;
    const now = performance.now();
    if (v === 'auto' || v === 'off') anim.stopEmotion(now);
    else {
      const i = E.EMOTIONS.findIndex(function (x) { return x.id === v; });
      if (i >= 0) anim.startEmotion(i, now, D, true);
    }
    refresh();
  }
  function buildMoods() {
    const box = $('moodChips');
    [['auto', 'Auto'], ['off', 'Off']].concat(E.EMOTIONS.map(function (x) { return [x.id, x.name]; })).forEach(function (m) {
      box.appendChild(h('button', { type: 'button', class: 'pill', 'data-mood': m[0], text: m[1], onclick: function () { setMood(m[0]); } }));
    });
    const flip = function (id, fn) {
      $(id).addEventListener('click', function () { const on = this.getAttribute('aria-pressed') !== 'true'; press(this, on); fn(on); });
    };
    flip('autoBlink', function (on) { anim.autoBlink = on; });
    flip('autoGaze', function (on) { anim.randomGaze = on; });
    flip('autoBreath', function (on) { anim.breathing = on; });
    flip('maskToggle', function (on) { setTweak('maskAnim', on ? 1 : 0); });
  }

  // ------------------------------------------------------------------ fine-tune
  let fields = {};
  function setTweak(k, v) {
    if (sameValue(v, baseDesign(S)[k])) delete S.overrides[k];
    else S.overrides[k] = v;
    refresh();
  }
  function shown(p, v) {
    if (p.t !== 'range') return '';
    return (Math.round(+v * 100) / 100) + (p.u ? ' ' + p.u : '');
  }
  function sectionsFor(k) {
    return E.SCHEMA.filter(function (sec) {
      if (sec.scope === 'hidden') return false;
      if (sec.scope !== 'all' && sec.scope !== k) return false;
      return true;
    });
  }
  function buildTuning() {
    const box = $('tuneList'), pick = $('tuneSection');
    const k = kind(), keep = pick.value;
    box.innerHTML = '';
    pick.innerHTML = '';
    pick.appendChild(h('option', { value: '*', text: 'All sections' }));
    fields = {};
    sectionsFor(k).forEach(function (sec) {
      pick.appendChild(h('option', { value: sec.id, text: sec.name + ' (' + sec.items.length + ')' }));
      const rows = sec.items.map(function (p) {
        let input;
        const id = 'tw_' + p.k;
        if (p.t === 'color') {
          input = h('input', { type: 'color', id: id });
          input.addEventListener('input', function () { setTweak(p.k, this.value.toLowerCase()); });
        } else if (p.t === 'select') {
          input = h('select', { id: id });
          p.opts.forEach(function (o, i) { input.appendChild(h('option', { value: i, text: o })); });
          input.addEventListener('change', function () { setTweak(p.k, +this.value); });
        } else {
          input = h('input', { type: 'range', id: id, min: p.min, max: p.max, step: p.step || 1 });
          input.addEventListener('input', function () { setTweak(p.k, +this.value); });
        }
        const val = h('output', { for: id });
        const undo = h('button', { type: 'button', class: 'undo', title: 'Back to the style value', 'aria-label': 'Reset ' + p.l, text: '↺',
          onclick: function () { delete S.overrides[p.k]; refresh(); } });
        const row = h('div', { class: 'knob', title: p.hint || '' }, [h('label', { for: id, text: p.l }), input, val, undo]);
        fields[p.k] = { p: p, input: input, val: val, row: row, sec: sec.id, words: (p.l + ' ' + (p.hint || '') + ' ' + p.k).toLowerCase() };
        return row;
      });
      const reset = h('button', { type: 'button', class: 'pill small', text: 'Reset', onclick: function (ev) {
        ev.preventDefault();
        sec.items.forEach(function (p) { delete S.overrides[p.k]; });
        refresh();
      } });
      box.appendChild(h('details', { class: 'fold', 'data-sec': sec.id }, [
        h('summary', null, [h('span', { text: sec.name }), h('em', { class: 'badge' }), reset]),
        h('div', { class: 'knobs' }, rows),
      ]));
    });
    pick.value = Array.prototype.some.call(pick.options, function (o) { return o.value === keep; }) ? keep : '*';
    syncTuning();
  }
  function syncTuning() {
    const d = effectiveDesign(S), base = baseDesign(S);
    const only = $('changedOnly').getAttribute('aria-pressed') === 'true', term = $('findTweak').value.trim().toLowerCase();
    const sec = $('tuneSection').value || '*';
    const counts = {};
    let total = 0;
    Object.keys(fields).forEach(function (k) {
      const f = fields[k], v = d[k];
      if (document.activeElement !== f.input) f.input.value = f.p.t === 'color' ? String(v).toLowerCase() : v;
      f.val.textContent = shown(f.p, v);
      const mod = S.overrides[k] !== undefined && !sameValue(S.overrides[k], base[k]);
      f.row.classList.toggle('mod', mod);
      f.row.hidden = (only && !mod) || (!!term && f.words.indexOf(term) < 0);
      if (mod) { counts[f.sec] = (counts[f.sec] || 0) + 1; total++; }
    });
    document.querySelectorAll('#tuneList details.fold').forEach(function (det) {
      const id = det.dataset.sec, n = counts[id] || 0;
      det.querySelector('.badge').textContent = n ? n + ' changed' : '';
      const anyRow = Array.prototype.some.call(det.querySelectorAll('.knob'), function (r) { return !r.hidden; });
      det.hidden = (sec !== '*' && id !== sec) || !anyRow;
      if (term && anyRow && !det.dataset.autoOpened) { det.open = true; det.dataset.autoOpened = '1'; }
      if (!term && det.dataset.autoOpened) { det.open = false; delete det.dataset.autoOpened; }
    });
    $('tuneCount').textContent = total ? total + ' tweak' + (total === 1 ? '' : 's') + ' on top of the style' : 'Exactly as the style was designed';
  }

  // ------------------------------------------------------------------ saved looks + look codes
  function listLooks() {
    const looks = readKey(KEY_LOOKS, []), box = $('lookList');
    box.innerHTML = '';
    if (!looks.length) { box.appendChild(h('p', { class: 'muted', text: 'Nothing saved yet.' })); return; }
    looks.forEach(function (item, i) {
      box.appendChild(h('div', { class: 'saved' }, [
        h('span', { text: item.name }),
        h('button', { type: 'button', class: 'pill small', text: 'Open', onclick: function () { openLook(item.look, item.name); } }),
        h('button', { type: 'button', class: 'pill small', text: 'Delete', onclick: function () {
          if (!confirm('Delete “' + item.name + '”?')) return;
          looks.splice(i, 1); writeKey(KEY_LOOKS, looks); listLooks();
        } }),
      ]));
    });
  }
  function openLook(data, label) {
    try {
      const hw = S.hw;
      S = applyLook(S, data);
      S.hw = hw;
      recent[kind()] = S.preset;
      if (S.mode !== 'face') recent.screens = S.mode === 'dual' ? 2 : 1;
      if (S.emotion !== 'auto' && S.emotion !== 'off') setMood(S.emotion); else anim.stopEmotion(performance.now());
      category = groupOf(S.preset);
      fillCategories();
      refresh({ rebuild: true });
      placeScreens();
      note('Opened ' + (label || 'look'));
    } catch (e) { alert('Could not open: ' + e.message); }
  }
  function wireLooks() {
    $('saveLook').addEventListener('click', function () {
      const name = $('lookName').value.trim() || (E.PRESET_BY_ID[S.preset].name + ' (mine)');
      const looks = readKey(KEY_LOOKS, []).filter(function (x) { return x.name !== name; });
      looks.push({ name: name, look: lookData(S), at: new Date().toISOString() });
      writeKey(KEY_LOOKS, looks);
      listLooks();
      note('Saved ' + name);
    });
    $('copyCode').addEventListener('click', function () { $('lookCode').value = encodeShare(S); copyText($('lookCode').value, 'Look code copied'); });
    $('openCode').addEventListener('click', function () {
      let data;
      try { data = parseShare($('lookCode').value); applyLook(S, data); } catch (e) { alert('That is not a valid look code (' + CODE_TAG + '…).'); return; }
      openLook(data, 'look code');
    });
    listLooks();
  }

  // ------------------------------------------------------------------ hardware + YAML
  let pinRows = [];
  function optionList(sel, map) { Object.keys(map).forEach(function (k) { sel.appendChild(h('option', { value: k, text: map[k] })); }); }
  function field(box, label, node, cls) { const l = h('label', { class: cls || 'field' }, [h('span', { text: label }), node]); box.appendChild(l); return l; }
  function wireHardware() {
    const wiring = $('hwWiring'), speed = $('hwSpeed'), extra = $('hwExtra');
    const board = h('select', { id: 'hwBoard' });
    Object.keys(BOARDS).forEach(function (k) { board.appendChild(h('option', { value: k, text: BOARDS[k].name + (k === 'azdelivery' ? ' (default)' : '') })); });
    board.addEventListener('change', function () { S.hw.board = this.value; Object.assign(S.hw, BOARDS[this.value].pins); fillPins(); refresh(); placeScreens(); });
    field(wiring, 'Board', board);
    pinRows = [['clk', 'SPI clock (SCL)'], ['mosi', 'SPI data (SDA)'], ['cs', 'CS'], ['cs2', 'CS right'], ['dc', 'DC'], ['rst', 'Reset', true]].map(function (x) {
      const sel = h('select', { id: 'hwPin_' + x[0] });
      sel.addEventListener('change', function () { S.hw[x[0]] = +this.value; refresh(); placeScreens(); });
      return { key: x[0], none: !!x[2], sel: sel, lab: field(wiring, x[1], sel) };
    });
    const rate = h('select', { id: 'hwRate' }); optionList(rate, SPI_SPEEDS);
    rate.addEventListener('change', function () { S.hw.dataRate = this.value; refresh(); });
    field(speed, 'SPI speed', rate);
    const buf = h('select', { id: 'hwBuffer' }); optionList(buf, BUFFERS);
    buf.addEventListener('change', function () { S.hw.buffer = this.value; refresh(); });
    field(speed, 'Draw buffer', buf);
    const fps = h('select', { id: 'hwRefresh' }); optionList(fps, REFRESH);
    fps.addEventListener('change', function () { S.hw.refresh = this.value; refresh(); });
    field(speed, 'Frame rate', fps);
    const mode = h('select', { id: 'hwSpiMode' }); SPI_MODES.forEach(function (m) { mode.appendChild(h('option', { value: m, text: m })); });
    mode.addEventListener('change', function () { S.hw.spiMode = this.value; refresh(); });
    field(speed, 'SPI mode', mode);
    const drv = h('select', { id: 'hwDriver' }); optionList(drv, DRIVERS);
    drv.addEventListener('change', function () { S.hw.driver = this.value; refresh(); });
    field(extra, 'Driver', drv);
    const order = h('select', { id: 'hwOrder' }); ['bgr', 'rgb'].forEach(function (o) { order.appendChild(h('option', { value: o, text: o.toUpperCase() })); });
    order.addEventListener('change', function () { S.hw.colorOrder = this.value; refresh(); });
    field(extra, 'Colour order', order);
    const name = h('input', { type: 'text', id: 'hwName', maxlength: 31, autocomplete: 'off' });
    name.addEventListener('input', function () { S.hw.name = this.value; refresh(); });
    field(extra, 'Device name', name);
    const inv = h('input', { type: 'checkbox', id: 'hwInvert' });
    inv.addEventListener('change', function () { S.hw.invert = this.checked; refresh(); });
    extra.appendChild(h('label', { class: 'tick' }, [inv, h('span', { text: 'Invert colours (most GC9A01 panels need this)' })]));
    const web = h('input', { type: 'checkbox', id: 'hwWeb' });
    web.addEventListener('change', function () { S.hw.web = this.checked; refresh(); });
    extra.appendChild(h('label', { class: 'tick' }, [web, h('span', { text: 'Phone remote at /eyes' })]));
    [['rotLeft', 0], ['rotRight', 1]].forEach(function (r) {
      const row = $(r[0]);
      ROTATIONS.forEach(function (label, i) {
        row.appendChild(h('button', { type: 'button', class: 'pill small', text: label, 'data-i': i, title: label.replace(' M', ' mirrored'),
          onclick: function () { S.hw.rot[r[1]] = i; refresh(); } }));
      });
    });
    $('copyYaml').addEventListener('click', function () { copyText($('yamlOut').textContent, 'YAML copied'); });
    $('saveYaml').addEventListener('click', function () {
      const blob = new Blob([$('yamlOut').textContent], { type: 'text/yaml' });
      const a = h('a', { href: URL.createObjectURL(blob), download: (slug(S.hw.name) || 'eyes') + '.yaml' });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
    $('hwDefaults').addEventListener('click', function (ev) { ev.preventDefault(); S.hw = defaultHardware(); fillPins(); refresh(); placeScreens(); });
    fillPins();
  }
  function fillPins() {
    const b = BOARDS[S.hw.board];
    pinRows.forEach(function (r) {
      r.sel.innerHTML = '';
      if (r.none) r.sel.appendChild(h('option', { value: -1, text: 'Not connected' }));
      b.gpios.forEach(function (g) { r.sel.appendChild(h('option', { value: g, text: 'GPIO' + g + (b.strapping.indexOf(g) >= 0 ? ' (strapping)' : '') })); });
    });
    $('hwBoard').value = S.hw.board;
  }
  function renderYaml() {
    const hw = S.hw;
    pinRows.forEach(function (r) { r.sel.value = hw[r.key]; });
    pinRows[2].lab.firstChild.textContent = S.mode === 'dual' ? 'CS left' : 'CS';
    pinRows[3].lab.hidden = S.mode !== 'dual';
    $('hwRate').value = hw.dataRate; $('hwBuffer').value = hw.buffer; $('hwRefresh').value = hw.refresh; $('hwSpiMode').value = hw.spiMode;
    $('hwDriver').value = hw.driver; $('hwOrder').value = hw.colorOrder; $('hwInvert').checked = hw.invert; $('hwWeb').checked = hw.web;
    $('hwBuffer').disabled = hw.driver === 'ili9xxx';
    if (document.activeElement !== $('hwName')) $('hwName').value = hw.name;
    const issues = validate(S), ul = $('hwIssues'), bad = {};
    ul.innerHTML = '';
    issues.forEach(function (i) {
      ul.appendChild(h('li', { class: i.level, text: (i.level === 'bad' ? 'Fix: ' : 'Note: ') + i.text }));
      if (i.level === 'bad') i.roles.forEach(function (r) { bad[r] = true; });
    });
    pinRows.forEach(function (r) { r.lab.classList.toggle('bad', !!bad[r.lab.firstChild.textContent]); });
    $('yamlOut').textContent = buildYaml(S);
    $('copyYaml').disabled = issues.some(function (i) { return i.level === 'bad'; });
  }
  function copyText(text, msg) {
    const ok = function () { note(msg); };
    const fallback = function () {
      const t = h('textarea'); t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); ok(); } catch (e) { alert('Copy failed – select the text by hand.'); }
      t.remove();
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, fallback);
    else fallback();
  }

  // ------------------------------------------------------------------ tabs
  function openTab(id) {
    document.querySelectorAll('#tabBar button').forEach(function (b) {
      const on = b.dataset.tab === id;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      $('pane-' + b.dataset.tab).hidden = !on;
    });
    writeKey(KEY_TAB, id);
  }

  // ------------------------------------------------------------------ start
  function start() {
    E.COLORS.forEach(function (c) { $('tintSel').appendChild(h('option', { value: c[0], text: c[0] === 'preset' ? 'As designed' : c[0] })); });
    $('tintSel').addEventListener('change', function () { S.color = this.value; refresh(); });
    E.MOTIONS.forEach(function (m) { $('moveSel').appendChild(h('option', { value: m, text: m.replace(/_/g, ' ') })); });
    $('moveSel').addEventListener('change', function () { S.motion = this.value; refresh(); });
    document.querySelectorAll('#kindSwitch button').forEach(function (b) { b.addEventListener('click', function () { setKind(b.dataset.kind); }); });
    document.querySelectorAll('#screenCount button').forEach(function (b) { b.addEventListener('click', function () { setScreens(+b.dataset.n); }); });
    document.querySelectorAll('#tabBar button').forEach(function (b) { b.addEventListener('click', function () { openTab(b.dataset.tab); }); });
    $('catSel').addEventListener('change', function () { category = this.value; showTiles(); });
    $('findStyle').addEventListener('input', showTiles);
    $('tuneSection').addEventListener('change', function () { syncTuning(); });
    $('findTweak').addEventListener('input', function () { syncTuning(); });
    $('changedOnly').addEventListener('click', function () { press(this, this.getAttribute('aria-pressed') !== 'true'); syncTuning(); });
    $('clearTweaks').addEventListener('click', function () { S.overrides = {}; refresh(); note('Back to the style'); });
    $('blinkNow').addEventListener('click', function () { anim.blinking = true; anim.blinkT0 = performance.now(); });
    $('lookAhead').addEventListener('click', function () { anim.tx = 0; anim.ty = 0; anim.saccadeAt = performance.now() + 2500; });
    wireGazePad();
    buildMoods();
    wireLooks();
    wireHardware();
    category = groupOf(S.preset);
    fillCategories();
    if (S.emotion !== 'auto' && S.emotion !== 'off') setMood(S.emotion);
    refresh({ rebuild: true });
    placeScreens();
    renderYaml();
    const tab = readKey(KEY_TAB, 'style');
    openTab($('pane-' + tab) ? tab : 'style');
    requestAnimationFrame(frameLoop);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  return api;
});
