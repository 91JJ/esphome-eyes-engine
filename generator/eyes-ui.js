/*
 * ESPHome Eyes Engine – builder UI.
 * Gallery, live preview, inspector, saved designs, share codes and the YAML generator.
 * The YAML/share helpers are pure functions so they can be tested in Node:
 *   const UI = require('./eyes-ui.js'); UI.buildYaml(UI.defaultState());
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./eyes-presets.js'), null);
  else root.EyesUI = factory(root.EyesPresets, root.EyesRenderer);
})(typeof self !== 'undefined' ? self : this, function (E, R) {
  'use strict';

  // ------------------------------------------------------------------ hardware
  const ESP32_GPIOS = [0, 2, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33];
  const C3_GPIOS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 21];
  const S3_GPIOS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 21, 38, 39, 40, 41, 42, 45, 46, 47, 48];
  const ESP32_PINS = { clk: 18, mosi: 23, cs: 5, cs2: 15, dc: 16, rst: 17 };

  /** Boards. The first one is the tested reference hardware. */
  const BOARDS = {
    azdelivery: { name: 'AZ-Delivery ESP32 DevKit V4', board: 'az-delivery-devkit-v4', gpios: ESP32_GPIOS,
      strapping: [0, 2, 12], note: 'Tested reference hardware.', pins: ESP32_PINS },
    esp32_30: { name: 'ESP32 DevKit (30-pin)', board: 'esp32dev', gpios: ESP32_GPIOS, strapping: [0, 2, 12], pins: ESP32_PINS },
    esp32_38: { name: 'ESP32 DevKitC (38-pin)', board: 'esp32dev', gpios: ESP32_GPIOS, strapping: [0, 2, 12], pins: ESP32_PINS },
    c3: { name: 'ESP32-C3 SuperMini / DevKitM-1', board: 'esp32-c3-devkitm-1', gpios: C3_GPIOS, strapping: [2, 8, 9],
      busy: [20, 21], pins: { clk: 4, mosi: 6, cs: 7, cs2: 10, dc: 5, rst: 3 } },
    s3: { name: 'ESP32-S3 DevKitC-1', board: 'esp32-s3-devkitc-1', gpios: S3_GPIOS, strapping: [0, 3, 45, 46],
      pins: { clk: 12, mosi: 11, cs: 10, cs2: 9, dc: 13, rst: 14 } },
  };
  const DRIVERS = { mipi_spi: 'mipi_spi (recommended)', ili9xxx: 'ili9xxx (legacy)' };
  const DATA_RATES = ['10MHz', '20MHz', '40MHz', '80MHz'];
  const SPI_MODES = ['MODE0', 'MODE3'];
  const ROTATIONS = ['0°', '90°', '180°', '270°', '0° M', '90° M', '180° M', '270° M'];
  const MODES = {
    single: '1 display · one eye',
    face: '1 display · full face',
    dual: '2 displays · pair of eyes',
  };

  function defaultHardware() {
    return { board: 'azdelivery', driver: 'mipi_spi', clk: 18, mosi: 23, cs: 5, cs2: 15, dc: 16, rst: 17,
      dataRate: '20MHz', spiMode: 'MODE3', invert: true, colorOrder: 'bgr', name: 'eyes', web: true, rot: [0, 0] };
  }
  function defaultState() {
    return { mode: 'single', preset: 'defaultEye', overrides: {}, color: 'preset', motion: 'wander', emotion: 'auto',
      backdrop: 'auto', hw: defaultHardware() };
  }

  // ------------------------------------------------------------------ design helpers
  const COLOR_HEX = {};
  E.COLORS.forEach(function (c) { COLOR_HEX[c[0]] = c[1]; });
  const isFacePreset = function (id) { const p = E.PRESET_BY_ID[id]; return !!(p && +p.values.layout === 1); };

  /** Preset values plus the colour tint (what the overrides are compared against). */
  function baseDesign(st) {
    const d = E.design(st.preset);
    if (st.color !== 'preset' && COLOR_HEX[st.color]) Object.assign(d, E.tintValues(COLOR_HEX[st.color]));
    return d;
  }
  /** The design exactly as the device builds it: preset, tint, overrides, layout. */
  function effectiveDesign(st) {
    const d = Object.assign(baseDesign(st), st.overrides);
    d.layout = st.mode === 'face' ? 1 : 0;
    return d;
  }
  function sameValue(a, b) {
    if (typeof a === 'string' || typeof b === 'string') return String(a).toLowerCase() === String(b).toLowerCase();
    return Math.abs(+a - +b) < 1e-6;
  }
  /** Overrides that really differ from the preset (+tint). */
  function changedParams(st) {
    const base = baseDesign(st), out = {};
    Object.keys(st.overrides).forEach(function (k) {
      if (k === 'layout' || !E.PARAM_BY_KEY[k]) return;
      if (!sameValue(st.overrides[k], base[k])) out[k] = st.overrides[k];
    });
    return out;
  }

  // ------------------------------------------------------------------ validation
  function usedPins(hw, mode) {
    const list = [['SPI clock (SCL)', hw.clk], ['SPI data (SDA/MOSI)', hw.mosi], [mode === 'dual' ? 'CS left' : 'CS', hw.cs],
      ['DC', hw.dc]];
    if (mode === 'dual') list.push(['CS right', hw.cs2]);
    if (hw.rst !== null && hw.rst !== '' && hw.rst !== undefined && hw.rst >= 0) list.push(['Reset', hw.rst]);
    return list;
  }
  /** Returns [{level: 'bad'|'warn', text, pins: [roles]}]. */
  function validate(st) {
    const hw = st.hw, b = BOARDS[hw.board] || BOARDS.azdelivery, issues = [];
    const pins = usedPins(hw, st.mode), seen = {};
    pins.forEach(function (p) {
      if (b.gpios.indexOf(+p[1]) < 0) issues.push({ level: 'bad', text: p[0] + ': GPIO' + p[1] + ' is not usable on ' + b.name + '.', roles: [p[0]] });
      (seen[p[1]] = seen[p[1]] || []).push(p[0]);
    });
    Object.keys(seen).forEach(function (g) {
      if (seen[g].length > 1) issues.push({ level: 'bad', text: 'GPIO' + g + ' is used twice (' + seen[g].join(' and ') + ').', roles: seen[g] });
    });
    pins.forEach(function (p) {
      if (b.strapping.indexOf(+p[1]) >= 0) issues.push({ level: 'warn', text: p[0] + ' is on GPIO' + p[1] + ', a boot strapping pin – it usually works, but can stop the board booting while the display holds it.', roles: [p[0]] });
      if (b.busy && b.busy.indexOf(+p[1]) >= 0) issues.push({ level: 'warn', text: p[0] + ' is on GPIO' + p[1] + ', which this board uses for USB/serial.', roles: [p[0]] });
    });
    if (!/^[a-z0-9-]{1,31}$/.test(slug(hw.name))) issues.push({ level: 'bad', text: 'Device name must use a-z, 0-9 and hyphens.', roles: [] });
    return issues;
  }

  // ------------------------------------------------------------------ YAML
  const SUB = function (n) { return '$' + '{' + n + '}'; };
  function slug(s) { return String(s || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 31); }
  function friendly(s) { const t = slug(s) || 'eyes'; return t.split('-').map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' '); }
  function num(v) { const n = Math.round(+v * 1000) / 1000; return String(n); }
  function q(s) { return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'; }

  function displayBlock(L, st, id, cs, withReset, rot, lambda, sharedDc) {
    const hw = st.hw;
    if (hw.driver === 'ili9xxx') { L.push('  - platform: ili9xxx'); }
    else { L.push('  - platform: mipi_spi'); }
    L.push('    id: ' + id);
    L.push('    model: GC9A01A');
    L.push('    spi_id: eye_spi');
    L.push('    cs_pin: GPIO' + cs);
    if (sharedDc) {
      L.push('    dc_pin:');
      L.push('      number: GPIO' + hw.dc);
      L.push('      allow_other_uses: true  # shared by both displays');
    } else {
      L.push('    dc_pin: GPIO' + hw.dc);
    }
    if (withReset && hw.rst >= 0) L.push('    reset_pin: GPIO' + hw.rst);
    else if (sharedDc && hw.rst >= 0) L.push('    # no reset_pin: the left display resets both panels once at boot');
    L.push('    invert_colors: ' + (hw.invert ? 'true' : 'false'));
    L.push('    color_order: ' + hw.colorOrder);
    L.push('    data_rate: ' + hw.dataRate);
    L.push('    spi_mode: ' + hw.spiMode);
    L.push('    dimensions:');
    L.push('      width: 240');
    L.push('      height: 240');
    const r = (+rot || 0) & 7;
    if (hw.driver === 'ili9xxx') {
      // ili9xxx takes either rotation or transform, so express both as one transform.
      if (r) {
        const t = [[0, 0, 0], [1, 0, 1], [1, 1, 0], [0, 1, 1]][r % 4];
        if (r >= 4) t[0] ^= 1;
        L.push('    transform:');
        L.push('      mirror_x: ' + (t[0] ? 'true' : 'false'));
        L.push('      mirror_y: ' + (t[1] ? 'true' : 'false'));
        L.push('      swap_xy: ' + (t[2] ? 'true' : 'false'));
      }
    } else {
      if (r % 4) L.push('    rotation: ' + (r % 4) * 90);
      if (r >= 4) {
        L.push('    transform:');
        L.push('      mirror_x: true');
        L.push('      mirror_y: false');
        L.push('      swap_xy: false');
      }
    }
    L.push('    update_interval: 25ms');
    L.push('    lambda: |-');
    L.push('      ' + lambda);
  }

  function buildYaml(st) {
    const hw = st.hw, b = BOARDS[hw.board] || BOARDS.azdelivery, dual = st.mode === 'dual';
    const preset = E.PRESET_BY_ID[st.preset] || E.PRESET_BY_ID.defaultEye;
    const name = slug(hw.name) || 'eyes';
    const rot = hw.rot || [0, 0];
    const L = [];
    L.push('# ESPHome Eyes Engine – made with the builder');
    L.push('# ' + MODES[st.mode] + ' · ' + b.name + ' · style: ' + preset.name);
    L.push('# Wiring: SCL→GPIO' + hw.clk + ', SDA→GPIO' + hw.mosi + ', DC→GPIO' + hw.dc +
      (hw.rst >= 0 ? ', RST→GPIO' + hw.rst : '') + ', CS' + (dual ? ' left' : '') + '→GPIO' + hw.cs + (dual ? ', CS right→GPIO' + hw.cs2 : '') +
      ', VCC→3V3, GND→GND');
    if (dual) L.push('# Both displays share SCL, SDA, DC and RST; only CS is separate.');
    L.push('');
    L.push('substitutions:');
    L.push('  device_name: ' + name);
    L.push('  friendly_name: ' + friendly(name));
    L.push('');
    L.push('esphome:');
    L.push('  name: ' + SUB('device_name'));
    L.push('  friendly_name: ' + SUB('friendly_name'));
    L.push('');
    L.push('esp32:');
    L.push('  board: ' + b.board);
    L.push('  framework:');
    L.push('    type: arduino');
    L.push('');
    L.push('logger:');
    L.push('  level: INFO');
    L.push('');
    L.push('api:');
    L.push('');
    L.push('ota:');
    L.push('  - platform: esphome');
    L.push('');
    L.push('wifi:');
    L.push('  ssid: !secret wifi_ssid');
    L.push('  password: !secret wifi_password');
    L.push('  ap:');
    L.push('    ssid: ' + SUB('device_name'));
    L.push('    password: !secret fallback_password');
    L.push('');
    if (hw.web) {
      L.push('web_server:');
      L.push('  port: 80');
      L.push('  version: 3');
      L.push('');
    }
    L.push('external_components:');
    L.push('  - source: github://91JJ/esphome-eyes-engine@main');
    L.push('    components: [' + (hw.web ? 'eyes_engine, eyes_web' : 'eyes_engine') + ']');
    L.push('');
    if (hw.web) {
      L.push('# Control page at http://<device-ip>/eyes');
      L.push('eyes_web:');
      L.push('  path: /eyes');
      L.push('');
    }
    L.push('spi:');
    L.push('  - id: eye_spi');
    L.push('    clk_pin: GPIO' + hw.clk);
    L.push('    mosi_pin: GPIO' + hw.mosi);
    L.push('');
    L.push('display:');
    if (dual) {
      displayBlock(L, st, 'eye_left', hw.cs, true, rot[0], 'id(eyes).draw(it, 0);', true);
      L.push('');
      displayBlock(L, st, 'eye_right', hw.cs2, false, rot[1], 'id(eyes).draw(it, 1);', true);
    } else {
      displayBlock(L, st, 'eye_display', hw.cs, true, rot[0], 'id(eyes).draw(it);', false);
    }
    L.push('');
    L.push('eyes_engine:');
    L.push('  id: eyes');
    if (dual) {
      L.push('  display_id: eye_left');
      L.push('  display_id_right: eye_right');
    } else {
      L.push('  display_id: eye_display');
    }
    L.push('  style: ' + preset.id);
    const presetFace = +preset.values.layout === 1;
    if ((st.mode === 'face') !== presetFace) L.push('  layout: ' + (st.mode === 'face' ? 'face' : 'eyes'));
    L.push('  color: ' + st.color);
    L.push('  motion: ' + st.motion);
    L.push('  emotion: ' + q(st.emotion));
    L.push('  update_interval: 25ms');
    const ch = changedParams(st), keys = Object.keys(ch);
    if (keys.length) {
      L.push('  # Your fine-tuning on top of the style');
      L.push('  params:');
      keys.forEach(function (k) {
        const p = E.PARAM_BY_KEY[k], v = ch[k];
        L.push('    ' + E.snake(k) + ': ' + (p.t === 'color' ? q(String(v).toLowerCase()) : num(v)));
      });
    }
    L.push('');
    return L.join('\n');
  }

  // ------------------------------------------------------------------ share codes
  function utf8ToB64(s) {
    if (typeof btoa === 'function') return btoa(unescape(encodeURIComponent(s)));
    return Buffer.from(s, 'utf8').toString('base64');
  }
  function b64ToUtf8(s) {
    if (typeof atob === 'function') return decodeURIComponent(escape(atob(s)));
    return Buffer.from(s, 'base64').toString('utf8');
  }
  function designData(st) {
    return { v: 1, p: st.preset, m: st.mode, c: st.color, mo: st.motion, e: st.emotion, b: st.backdrop, o: changedParams(st) };
  }
  function encodeShare(st) { return 'EYES1:' + utf8ToB64(JSON.stringify(designData(st))); }
  /** Applies design data to a state copy; throws on bad input. */
  function applyDesignData(st, data) {
    if (!data || typeof data !== 'object') throw new Error('Not a design');
    if (!E.PRESET_BY_ID[data.p]) throw new Error('Unknown style ' + data.p);
    const out = Object.assign({}, st, { preset: data.p, overrides: {} });
    if (MODES[data.m]) out.mode = data.m;
    if (COLOR_HEX[data.c] !== undefined) out.color = data.c;
    if (E.MOTIONS.indexOf(data.mo) >= 0) out.motion = data.mo;
    if (data.e === 'auto' || data.e === 'off' || E.EMOTIONS.some(function (x) { return x.id === data.e; })) out.emotion = data.e;
    if (data.b && (data.b === 'auto' || E.BACKDROPS[data.b])) out.backdrop = data.b;
    Object.keys(data.o || {}).forEach(function (k) {
      const p = E.PARAM_BY_KEY[k];
      if (!p || k === 'layout') return;
      const v = data.o[k];
      if (p.t === 'color') { if (/^#[0-9a-f]{6}$/i.test(v)) out.overrides[k] = v.toLowerCase(); }
      else if (isFinite(+v)) out.overrides[k] = +v;
    });
    return out;
  }
  function parseShare(code) {
    const m = String(code || '').trim().match(/^EYES1:([A-Za-z0-9+/=_-]+)$/);
    if (!m) throw new Error('Share codes start with EYES1:');
    return JSON.parse(b64ToUtf8(m[1].replace(/-/g, '+').replace(/_/g, '/')));
  }
  function decodeShare(st, code) { return applyDesignData(st, parseShare(code)); }

  const api = { BOARDS: BOARDS, DRIVERS: DRIVERS, MODES: MODES, ROTATIONS: ROTATIONS, defaultState: defaultState,
    defaultHardware: defaultHardware, effectiveDesign: effectiveDesign, changedParams: changedParams, validate: validate,
    buildYaml: buildYaml, encodeShare: encodeShare, decodeShare: decodeShare, parseShare: parseShare, applyDesignData: applyDesignData, slug: slug };
  if (!R || typeof document === 'undefined') return api;

  // ================================================================== browser UI
  const LS_STATE = 'eyesEngine.builder.v1', LS_DESIGNS = 'eyesEngine.designs.v1';
  const $ = function (id) { return document.getElementById(id); };
  function el(tag, props, kids) {
    const n = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      if (k === 'text') n.textContent = props[k];
      else if (k === 'class') n.className = props[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), props[k]);
      else n.setAttribute(k, props[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function toast(t) { const n = $('toast'); n.textContent = t; n.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { n.classList.remove('show'); }, 1600); }
  function load(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v === null ? fallback : v; } catch (e) { return fallback; } }
  function store(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* private mode */ } }

  let S = defaultState();
  (function restore() {
    const saved = load(LS_STATE, null);
    if (!saved) return;
    try {
      S = applyDesignData(S, { p: saved.preset, m: saved.mode, c: saved.color, mo: saved.motion, e: saved.emotion, b: saved.backdrop, o: saved.overrides });
    } catch (e) { S = defaultState(); }
    S.hw = Object.assign(defaultHardware(), saved.hw || {});
    if (!BOARDS[S.hw.board]) S.hw.board = 'azdelivery';
  })();
  let lastEyesMode = S.mode === 'dual' ? 'dual' : 'single';
  const anim = new R.Animator(E.EMOTIONS, E.EMOTION_DEFAULTS);
  anim.reset(performance.now());
  anim.motion = S.motion;
  let D = effectiveDesign(S), P = R.makePalette(D), dirty = false, yamlTimer = 0;

  function changed(opts) {
    dirty = true;
    store(LS_STATE, { preset: S.preset, mode: S.mode, color: S.color, motion: S.motion, emotion: S.emotion, backdrop: S.backdrop, overrides: S.overrides, hw: S.hw });
    if (opts && opts.inspector) buildInspector();
    else syncInspector();
    syncControls();
    clearTimeout(yamlTimer);
    yamlTimer = setTimeout(renderYaml, 60);
  }

  // ------------------------------------------------------------------ gallery
  let activeGroup = 'all';
  const cards = {};
  function buildGallery() {
    const tabs = $('groupTabs'), search = $('search');
    const groups = [{ id: 'all', name: 'All' }].concat(E.GROUPS);
    groups.forEach(function (g) {
      const n = g.presets ? g.presets.length : E.PRESETS.length;
      const b = el('button', { class: 'chip', 'data-g': g.id, text: g.name + ' (' + n + ')', onclick: function () { activeGroup = g.id; filterGallery(); } });
      tabs.insertBefore(b, search);
    });
    search.addEventListener('input', filterGallery);
    $('styleCount').textContent = E.PRESETS.length + ' styles';
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { paintThumb(en.target.dataset.id); io.unobserve(en.target); } });
    }, { root: $('gallery'), rootMargin: '120px' }) : null;
    E.PRESETS.forEach(function (p) {
      const cv = el('canvas', { width: 240, height: 240 });
      const card = el('div', { class: 'card', 'data-id': p.id, 'data-g': p.group, title: p.name, onclick: function () { selectPreset(p.id); } },
        [cv, el('span', { text: p.name })]);
      cards[p.id] = { card: card, canvas: cv, painted: false, search: (p.name + ' ' + p.id).toLowerCase() };
      $('gallery').appendChild(card);
      if (io) io.observe(card); else paintThumb(p.id);
    });
    filterGallery();
  }
  function paintThumb(id) {
    const c = cards[id];
    if (!c || c.painted) return;
    const d = E.design(id), pal = R.makePalette(d);
    R.paint(c.canvas, d, pal, R.stillFrame(d, 0), 1, { single: true });
    c.painted = true;
  }
  function filterGallery() {
    const term = $('search').value.trim().toLowerCase();
    document.querySelectorAll('#groupTabs .chip').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.g === activeGroup); });
    Object.keys(cards).forEach(function (id) {
      const c = cards[id];
      c.card.hidden = !((activeGroup === 'all' || c.card.dataset.g === activeGroup) && (!term || c.search.indexOf(term) >= 0));
    });
  }
  function selectPreset(id) {
    S.preset = id;
    S.overrides = {};
    S.backdrop = 'auto';
    if (isFacePreset(id)) S.mode = 'face';
    else if (S.mode === 'face') S.mode = lastEyesMode;
    changed({ inspector: true });
    layoutStage();
  }

  // ------------------------------------------------------------------ stage
  const canvases = [];
  function makeEyeCanvas(index) {
    const cv = el('canvas', { width: 240, height: 240, 'aria-label': index ? 'Right display' : 'Left display' });
    let active = false;
    const move = function (ev) {
      const r = cv.getBoundingClientRect();
      const x = ((ev.clientX - r.left) / r.width) * 2 - 1, y = ((ev.clientY - r.top) / r.height) * 2 - 1;
      anim.setManual(x, y, D);
    };
    cv.addEventListener('pointerdown', function (ev) { active = true; anim.drag = true; cv.classList.add('dragging'); cv.setPointerCapture(ev.pointerId); move(ev); });
    cv.addEventListener('pointermove', function (ev) { if (active) move(ev); });
    const end = function () {
      if (!active) return;
      active = false; cv.classList.remove('dragging');
      anim.drag = false; anim.nextSacc = performance.now() + 700;
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    return cv;
  }
  function layoutStage() {
    const scene = $('scene'), stage = $('stage');
    const size = +$('sizeRange').value / 100;
    canvases.forEach(function (c) { c.remove(); });
    scene.querySelectorAll('.tag').forEach(function (t) { t.remove(); });
    canvases.length = 0;
    const dual = S.mode === 'dual';
    const spots = dual ? [[195, 200], [405, 200]] : [[300, 210]];
    const dia = (dual ? 184 : 280) * size;
    spots.forEach(function (s, i) {
      const cv = makeEyeCanvas(i);
      cv.style.width = cv.style.height = dia + 'px';
      cv.style.left = (s[0] - dia / 2) + 'px';
      cv.style.top = (s[1] - dia / 2) + 'px';
      scene.appendChild(cv);
      canvases.push(cv);
      const tag = el('div', { class: 'tag', text: (dual ? (i ? 'Right' : 'Left') + ' · ' : '') + 'CS GPIO' + (i ? S.hw.cs2 : S.hw.cs) });
      tag.style.left = s[0] + 'px';
      tag.style.top = (s[1] + dia / 2 + 12) + 'px';
      scene.appendChild(tag);
    });
    // backdrop (pair of eyes only)
    const bd = $('backdrop');
    const key = S.backdrop === 'auto' ? (E.PRESET_BY_ID[S.preset].backdrop || 'none') : S.backdrop;
    const art = dual && E.BACKDROPS[key] ? E.BACKDROPS[key].svg : '';
    bd.innerHTML = art ? '<svg viewBox="0 0 600 440" width="600" height="440" xmlns="http://www.w3.org/2000/svg">' + art + '</svg>' : '';
    $('backdropRow').hidden = !dual;
    const fit = Math.min(1, (stage.clientWidth - 12) / 600);
    scene.style.transform = 'scale(' + fit + ')';
    stage.style.height = Math.max(300, 440 * fit) + 'px';
  }

  function tick() {
    const now = performance.now();
    if (dirty) { D = effectiveDesign(S); P = R.makePalette(D); dirty = false; }
    anim.motion = S.motion;
    const f = anim.frame(now, D, { autoEmotions: S.emotion === 'auto' ? undefined : false });
    if (S.mode === 'dual') {
      if (canvases[0]) R.paint(canvases[0], D, P, f, 1, { single: false });
      if (canvases[1]) R.paint(canvases[1], D, P, f, -1, { single: false });
    } else if (canvases[0]) {
      R.paint(canvases[0], D, P, f, 1, { single: true });
    }
    requestAnimationFrame(tick);
  }

  function setEmotion(v) {
    S.emotion = v;
    const now = performance.now();
    if (v === 'auto' || v === 'off') anim.stopEmotion(now);
    else {
      const i = E.EMOTIONS.findIndex(function (x) { return x.id === v; });
      if (i >= 0) anim.startEmotion(i, now, D, true);
    }
    changed();
  }

  // ------------------------------------------------------------------ controls
  function buildControls() {
    document.querySelectorAll('#modeSeg button').forEach(function (b) {
      b.addEventListener('click', function () {
        S.mode = b.dataset.mode;
        if (S.mode !== 'face') lastEyesMode = S.mode;
        changed({ inspector: true });
        layoutStage();
      });
    });
    E.COLORS.forEach(function (c) { $('colorSel').appendChild(el('option', { value: c[0], text: c[0] === 'preset' ? 'As designed' : c[0] })); });
    $('colorSel').addEventListener('change', function () { S.color = this.value; changed(); });
    E.MOTIONS.forEach(function (m) { $('motionSel').appendChild(el('option', { value: m, text: m.replace(/_/g, ' ') })); });
    $('motionSel').addEventListener('change', function () { S.motion = this.value; changed(); });
    $('backdropSel').appendChild(el('option', { value: 'auto', text: 'Match style' }));
    Object.keys(E.BACKDROPS).forEach(function (k) { $('backdropSel').appendChild(el('option', { value: k, text: E.BACKDROPS[k].name })); });
    $('backdropSel').addEventListener('change', function () { S.backdrop = this.value; changed(); layoutStage(); });
    $('sizeRange').addEventListener('input', layoutStage);
    window.addEventListener('resize', layoutStage);

    [['rotL', 0], ['rotR', 1]].forEach(function (r) {
      ROTATIONS.forEach(function (label, i) {
        $(r[0]).appendChild(el('button', { class: 'chip', text: label, 'data-i': i, title: label.replace(' M', ' mirrored'),
          onclick: function () { S.hw.rot[r[1]] = i; changed(); } }));
      });
    });

    $('blinkBtn').addEventListener('click', function () { anim.blinking = true; anim.blinkStart = performance.now(); });
    $('centreBtn').addEventListener('click', function () { anim.tx = 0; anim.ty = 0; anim.nextSacc = performance.now() + 2500; });
    const toggle = function (id, fn) {
      $(id).addEventListener('click', function () { const on = this.getAttribute('aria-pressed') !== 'true'; this.setAttribute('aria-pressed', on); fn(on); });
    };
    toggle('tglBlink', function (on) { anim.autoBlink = on; });
    toggle('tglGaze', function (on) { anim.randomGaze = on; });
    toggle('tglBreath', function (on) { anim.breathing = on; });
    toggle('tglGhost', function (on) { setParam('ghostAnim', on ? 1 : 0); });

    const chips = $('emoChips');
    [['auto', 'Auto'], ['off', 'Off']].concat(E.EMOTIONS.map(function (x) { return [x.id, x.name]; })).forEach(function (e) {
      chips.appendChild(el('button', { class: 'chip', 'data-v': e[0], text: e[1], onclick: function () { setEmotion(e[0]); } }));
    });
  }
  function syncControls() {
    document.querySelectorAll('#modeSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.mode === S.mode); });
    $('modeHint').textContent = S.mode === 'dual' ? 'Two GC9A01 displays on one SPI bus; only CS differs.'
      : S.mode === 'face' ? 'A whole face (eyes and mouth) on one display.' : 'One eye on one display.';
    $('colorSel').value = S.color;
    $('motionSel').value = S.motion;
    $('backdropSel').value = S.backdrop;
    $('rotR').hidden = S.mode !== 'dual';
    $('rotL').querySelector('b').textContent = S.mode === 'dual' ? 'Left' : 'Display';
    [['rotL', 0], ['rotR', 1]].forEach(function (r) {
      $(r[0]).querySelectorAll('.chip').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.i === (S.hw.rot[r[1]] || 0)); });
    });
    document.querySelectorAll('#emoChips .chip').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === S.emotion); });
    const d = effectiveDesign(S);
    $('tglGhost').hidden = !(S.mode === 'face' && +d.ghostface === 1);
    $('tglGhost').setAttribute('aria-pressed', +d.ghostAnim === 1);
    Object.keys(cards).forEach(function (id) { cards[id].card.classList.toggle('active', id === S.preset); });
  }

  // ------------------------------------------------------------------ inspector
  let inputs = {};
  function setParam(k, v) {
    const base = baseDesign(S);
    if (sameValue(v, base[k])) delete S.overrides[k];
    else S.overrides[k] = v;
    changed();
  }
  function fmt(p, v) {
    if (p.t === 'select') return '';
    const n = Math.round(+v * 100) / 100;
    return n + (p.u ? ' ' + p.u : '');
  }
  function buildInspector() {
    const box = $('inspector');
    box.innerHTML = '';
    inputs = {};
    const scope = S.mode === 'face' ? 'face' : 'eyes';
    const d = effectiveDesign(S);
    E.SCHEMA.forEach(function (sec) {
      if (sec.scope === 'hidden' || (sec.scope !== 'all' && sec.scope !== scope)) return;
      if (sec.id === 'ghostface' && S.mode !== 'face') return;
      const body = [];
      sec.items.forEach(function (p) {
        let input;
        if (p.t === 'color') {
          input = el('input', { type: 'color', id: 'p_' + p.k });
          input.addEventListener('input', function () { setParam(p.k, this.value.toLowerCase()); });
        } else if (p.t === 'select') {
          input = el('select', { id: 'p_' + p.k });
          p.opts.forEach(function (o, i) { input.appendChild(el('option', { value: i, text: o })); });
          input.addEventListener('change', function () { setParam(p.k, +this.value); });
        } else {
          input = el('input', { type: 'range', id: 'p_' + p.k, min: p.min, max: p.max, step: p.step || 1 });
          input.addEventListener('input', function () { setParam(p.k, +this.value); });
        }
        const out = el('output', { for: 'p_' + p.k });
        const row = el('div', { class: 'param', title: p.hint || '' }, [el('label', { for: 'p_' + p.k, text: p.l }), input, out]);
        row.addEventListener('dblclick', function (ev) { if (ev.target.tagName === 'LABEL') { delete S.overrides[p.k]; changed(); } });
        body.push(row);
        inputs[p.k] = { p: p, input: input, out: out, row: row, sec: sec.id };
      });
      const det = el('details', { class: 'sec', 'data-sec': sec.id }, [
        el('summary', null, [el('span', { text: sec.name }), el('span', { class: 'dot' }),
          el('button', { class: 'chip', text: 'Reset', style: 'margin-left:auto;padding:2px 8px;font-size:12px', onclick: function (ev) {
            ev.preventDefault();
            sec.items.forEach(function (p) { delete S.overrides[p.k]; });
            changed();
          } })]),
      ].concat(body));
      if (sec.open) det.open = true;
      box.appendChild(det);
    });
    syncInspector(d);
  }
  function syncInspector(d) {
    d = d || effectiveDesign(S);
    const base = baseDesign(S), onlyMod = $('onlyMod').getAttribute('aria-pressed') === 'true';
    const modSecs = {};
    let count = 0;
    Object.keys(inputs).forEach(function (k) {
      const it = inputs[k], v = d[k];
      if (document.activeElement !== it.input) it.input.value = it.p.t === 'color' ? String(v).toLowerCase() : v;
      it.out.textContent = fmt(it.p, v);
      const mod = S.overrides[k] !== undefined && !sameValue(S.overrides[k], base[k]);
      it.row.classList.toggle('mod', mod);
      it.row.hidden = onlyMod && !mod;
      if (mod) { modSecs[it.sec] = true; count++; }
    });
    document.querySelectorAll('#inspector details.sec').forEach(function (det) {
      det.classList.toggle('modified', !!modSecs[det.dataset.sec]);
      det.hidden = onlyMod && !modSecs[det.dataset.sec];
    });
    $('modCount').textContent = count ? count + ' changed · double-click a label to reset it' : 'Everything as designed';
  }

  // ------------------------------------------------------------------ designs
  function renderDesigns() {
    const list = load(LS_DESIGNS, []), box = $('designList');
    box.innerHTML = '';
    if (!list.length) { box.appendChild(el('span', { class: 'hint', text: 'No saved designs yet.' })); return; }
    list.forEach(function (item, i) {
      box.appendChild(el('div', { class: 'design-item' }, [
        el('span', { text: item.name }),
        el('button', { text: 'Load', onclick: function () { loadData(item.data, item.name); } }),
        el('button', { text: '✕', title: 'Delete', onclick: function () {
          if (!confirm('Delete "' + item.name + '"?')) return;
          list.splice(i, 1); store(LS_DESIGNS, list); renderDesigns();
        } }),
      ]));
    });
  }
  function loadData(data, label) {
    try {
      const hw = S.hw;
      S = applyDesignData(S, data);
      S.hw = hw;
      if (S.mode !== 'face') lastEyesMode = S.mode;
      if (S.emotion !== 'auto' && S.emotion !== 'off') setEmotion(S.emotion); else anim.stopEmotion(performance.now());
      changed({ inspector: true });
      layoutStage();
      toast('Loaded ' + (label || 'design'));
    } catch (e) { alert('Could not load: ' + e.message); }
  }
  function buildDesigns() {
    $('saveDesign').addEventListener('click', function () {
      const name = $('designName').value.trim() || (E.PRESET_BY_ID[S.preset].name + ' custom');
      const list = load(LS_DESIGNS, []).filter(function (x) { return x.name !== name; });
      list.push({ name: name, data: designData(S), saved: new Date().toISOString() });
      store(LS_DESIGNS, list);
      renderDesigns();
      toast('Saved ' + name);
    });
    $('makeCode').addEventListener('click', function () { $('shareCode').value = encodeShare(S); });
    $('copyCode').addEventListener('click', function () {
      if (!$('shareCode').value) $('shareCode').value = encodeShare(S);
      copy($('shareCode').value, 'Share code copied');
    });
    $('loadCode').addEventListener('click', function () {
      let data;
      try { data = parseShare($('shareCode').value); applyDesignData(S, data); }
      catch (e) { alert('That is not a valid EYES1: share code.'); return; }
      loadData(data, 'share code');
    });
    renderDesigns();
  }

  // ------------------------------------------------------------------ hardware form + YAML
  function pinSelect(key, label, allowNone) {
    const sel = el('select', { id: 'hw_' + key });
    const lab = el('label', { 'data-role': label }, [el('span', { text: label }), sel]);
    sel.addEventListener('change', function () { S.hw[key] = +this.value; changed(); layoutStage(); });
    return { lab: lab, sel: sel, allowNone: allowNone, key: key };
  }
  let pinFields = [];
  function buildHardware() {
    const box = $('hw');
    const mk = function (label, node) { const l = el('label', null, [el('span', { text: label }), node]); box.appendChild(l); return l; };
    const board = el('select', { id: 'hw_board' });
    Object.keys(BOARDS).forEach(function (k) { board.appendChild(el('option', { value: k, text: BOARDS[k].name + (k === 'azdelivery' ? ' (default)' : '') })); });
    board.addEventListener('change', function () {
      S.hw.board = this.value;
      Object.assign(S.hw, BOARDS[this.value].pins);
      fillPins(); changed(); layoutStage();
    });
    mk('Board', board);
    const drv = el('select', { id: 'hw_driver' });
    Object.keys(DRIVERS).forEach(function (k) { drv.appendChild(el('option', { value: k, text: DRIVERS[k] })); });
    drv.addEventListener('change', function () { S.hw.driver = this.value; changed(); });
    mk('Display driver (GC9A01A)', drv);
    pinFields = [pinSelect('clk', 'SPI clock (SCL)'), pinSelect('mosi', 'SPI data (SDA/MOSI)'), pinSelect('cs', 'CS'),
      pinSelect('cs2', 'CS right'), pinSelect('dc', 'DC'), pinSelect('rst', 'Reset', true)];
    pinFields.forEach(function (f) { box.appendChild(f.lab); });
    const rate = el('select', { id: 'hw_rate' });
    DATA_RATES.forEach(function (r) { rate.appendChild(el('option', { value: r, text: r.replace('MHz', ' MHz') })); });
    rate.addEventListener('change', function () { S.hw.dataRate = this.value; changed(); });
    mk('SPI frequency', rate);
    const mode = el('select', { id: 'hw_mode' });
    SPI_MODES.forEach(function (r) { mode.appendChild(el('option', { value: r, text: r })); });
    mode.addEventListener('change', function () { S.hw.spiMode = this.value; changed(); });
    mk('SPI mode', mode);
    const order = el('select', { id: 'hw_order' });
    ['bgr', 'rgb'].forEach(function (r) { order.appendChild(el('option', { value: r, text: r.toUpperCase() })); });
    order.addEventListener('change', function () { S.hw.colorOrder = this.value; changed(); });
    mk('Colour order', order);
    const name = el('input', { type: 'text', id: 'hw_name', maxlength: 31 });
    name.addEventListener('input', function () { S.hw.name = this.value; changed(); });
    mk('Device name', name);
    const inv = el('input', { type: 'checkbox', id: 'hw_invert' });
    inv.addEventListener('change', function () { S.hw.invert = this.checked; changed(); });
    box.appendChild(el('label', { class: 'check' }, [inv, el('span', { text: 'Invert colours (needed by most GC9A01 panels)' })]));
    const web = el('input', { type: 'checkbox', id: 'hw_web' });
    web.addEventListener('change', function () { S.hw.web = this.checked; changed(); });
    box.appendChild(el('label', { class: 'check' }, [web, el('span', { text: 'Web control page at /eyes' })]));

    $('copyYaml').addEventListener('click', function () { copy($('yaml').textContent, 'YAML copied'); });
    $('downloadYaml').addEventListener('click', function () {
      const blob = new Blob([$('yaml').textContent], { type: 'text/yaml' });
      const a = el('a', { href: URL.createObjectURL(blob), download: (slug(S.hw.name) || 'eyes') + '.yaml' });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
    $('resetHw').addEventListener('click', function () { S.hw = defaultHardware(); fillPins(); changed(); layoutStage(); });
    fillPins();
  }
  function fillPins() {
    const b = BOARDS[S.hw.board];
    pinFields.forEach(function (f) {
      f.sel.innerHTML = '';
      if (f.allowNone) f.sel.appendChild(el('option', { value: -1, text: 'Not connected' }));
      b.gpios.forEach(function (g) { f.sel.appendChild(el('option', { value: g, text: 'GPIO' + g + (b.strapping.indexOf(g) >= 0 ? ' (strapping)' : '') })); });
    });
    $('hw_board').value = S.hw.board;
  }
  function syncHardware() {
    const hw = S.hw;
    pinFields.forEach(function (f) { f.sel.value = hw[f.key]; });
    pinFields[2].lab.firstChild.textContent = S.mode === 'dual' ? 'CS left' : 'CS';
    pinFields[3].lab.hidden = S.mode !== 'dual';
    $('hw_driver').value = hw.driver; $('hw_rate').value = hw.dataRate; $('hw_mode').value = hw.spiMode;
    $('hw_order').value = hw.colorOrder; $('hw_invert').checked = hw.invert; $('hw_web').checked = hw.web;
    if (document.activeElement !== $('hw_name')) $('hw_name').value = hw.name;
  }
  function renderYaml() {
    syncHardware();
    const issues = validate(S), ul = $('issues');
    ul.innerHTML = '';
    const bad = {};
    issues.forEach(function (i) {
      ul.appendChild(el('li', { class: i.level, text: (i.level === 'bad' ? 'Fix: ' : 'Note: ') + i.text }));
      if (i.level === 'bad') i.roles.forEach(function (r) { bad[r] = true; });
    });
    pinFields.forEach(function (f) { f.lab.classList.toggle('bad', !!bad[f.lab.firstChild.textContent]); });
    const b = BOARDS[S.hw.board];
    if (b.note && !issues.length) ul.appendChild(el('li', { class: 'warn', text: b.note + ' Defaults match a known-good wiring.' }));
    $('yaml').textContent = buildYaml(S);
    $('copyYaml').disabled = issues.some(function (i) { return i.level === 'bad'; });
  }
  function copy(text, msg) {
    const done = function () { toast(msg); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
    function fallback() {
      const t = el('textarea'); t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); done(); } catch (e) { alert('Copy failed – select the text manually.'); }
      t.remove();
    }
  }

  // ------------------------------------------------------------------ boot
  function boot() {
    buildGallery();
    buildControls();
    buildDesigns();
    buildHardware();
    $('resetAll').addEventListener('click', function () { S.overrides = {}; changed(); });
    $('onlyMod').addEventListener('click', function () { this.setAttribute('aria-pressed', this.getAttribute('aria-pressed') !== 'true'); syncInspector(); });
    if (S.emotion !== 'auto' && S.emotion !== 'off') setEmotion(S.emotion);
    changed({ inspector: true });
    layoutStage();
    renderYaml();
    const active = cards[S.preset];
    if (active) $('gallery').scrollTop = Math.max(0, active.card.offsetTop - $('gallery').offsetTop - 8);
    requestAnimationFrame(tick);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  return api;
});
