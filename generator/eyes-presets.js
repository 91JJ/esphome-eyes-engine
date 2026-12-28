/*
 * ESPHome Eyes Engine - design schema, presets, emotions and backdrops.
 *
 * Single source of truth for every design parameter and preset.
 * tools/sync_design.mjs turns it into components/eyes_engine/eye_design.h and the
 * option lists in components/eyes_engine/__init__.py, so the firmware, the YAML
 * builder and the /eyes page always agree.
 *
 * Works as a browser global (window.EyesPresets) and as a CommonJS module.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EyesPresets = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Parameter schema. t: range | color | select. scope: eyes | face | all | hidden.
  // ---------------------------------------------------------------------------
  const SCHEMA = [
    { id: 'face', name: 'Face', scope: 'face', open: true, items: [
      {k: 'faceColor', t: 'color', l: 'Face colour', d: '#f7e6c8'},
      {k: 'faceEdge', t: 'range', l: 'Edge width', min: 0, max: 60, u: 'px', d: 14},
      {k: 'faceEdgeColor', t: 'color', l: 'Edge colour', d: '#d8b98c'},
      {k: 'faceMarking', t: 'select', l: 'Markings', opts: ['None', 'Whiskers', 'Stitches', 'Cracks'], d: 0},
      {k: 'faceMarkingColor', t: 'color', l: 'Marking colour', d: '#5a4632'},
      {k: 'faceCheek', t: 'range', l: 'Cheeks', min: 0, max: 26, u: 'px', d: 0},
      {k: 'faceCheekColor', t: 'color', l: 'Cheek colour', d: '#ff9fa8'},
    ] },
    { id: 'faceEyes', name: 'Face eyes', scope: 'face', open: true, items: [
      {k: 'faceEyeShape', t: 'select', l: 'Eye shape', opts: ['Oval', 'Teardrop', 'Triangle', 'Square', 'Half moon'], d: 0},
      {k: 'faceEyeWidth', t: 'range', l: 'Eye width', min: 4, max: 56, u: 'px', d: 20},
      {k: 'faceEyeHeight', t: 'range', l: 'Eye height', min: 4, max: 70, u: 'px', d: 26},
      {k: 'faceEyeSpacing', t: 'range', l: 'Eye spacing', min: 14, max: 80, u: 'px', d: 42},
      {k: 'faceEyeY', t: 'range', l: 'Eye position up/down', min: -60, max: 50, u: 'px', d: -14},
      {k: 'faceEyeTilt', t: 'range', l: 'Eye tilt', min: -60, max: 60, u: '°', d: 0},
      {k: 'faceEyeColor', t: 'color', l: 'Eye colour', d: '#20130c'},
      {k: 'faceGlow', t: 'range', l: 'Eye glow', min: 0, max: 30, u: 'px', d: 0},
      {k: 'faceGlowColor', t: 'color', l: 'Glow colour', d: '#4fd8ff'},
      {sub: 'Pupil'},
      {k: 'facePupil', t: 'range', l: 'Pupil size', min: 0, max: 40, u: 'px', hint: '0 = off', d: 0},
      {k: 'facePupilColor', t: 'color', l: 'Pupil colour', d: '#0a0a0a'},
      {k: 'faceShine', t: 'range', l: 'Highlight size', min: 0, max: 16, u: 'px', d: 7},
      {k: 'faceShineColor', t: 'color', l: 'Highlight colour', d: '#ffffff'},
      {sub: 'Brows'},
      {k: 'faceBrow', t: 'range', l: 'Brow thickness', min: 0, max: 16, u: 'px', hint: '0 = off', d: 0},
      {k: 'faceBrowGap', t: 'range', l: 'Brow gap', min: 0, max: 40, u: 'px', d: 12},
      {k: 'faceBrowTilt', t: 'range', l: 'Brow tilt', min: -24, max: 24, u: 'px', hint: '− sad · + cross', d: 0},
      {k: 'faceBrowColor', t: 'color', l: 'Brow colour', d: '#3a2616'},
    ] },
    { id: 'faceMouth', name: 'Nose & mouth', scope: 'face', open: true, items: [
      {k: 'faceNose', t: 'select', l: 'Nose', opts: ['None', 'Triangle down', 'Triangle up', 'Carrot', 'Oval'], d: 0},
      {k: 'faceNoseSize', t: 'range', l: 'Nose size', min: 3, max: 30, u: 'px', d: 9},
      {k: 'faceNoseY', t: 'range', l: 'Nose position up/down', min: -40, max: 60, u: 'px', d: 20},
      {k: 'faceNoseColor', t: 'color', l: 'Nose colour', d: '#3a2616'},
      {sub: 'Mouth'},
      {k: 'faceMouth', t: 'select', l: 'Mouth', opts: ['None', 'Line', 'Open', 'Zigzag', 'Stitched', 'Grin', 'Dots'], d: 1},
      {k: 'faceMouthWidth', t: 'range', l: 'Mouth width', min: 4, max: 80, u: 'px', d: 26},
      {k: 'faceMouthHeight', t: 'range', l: 'Mouth height', min: 2, max: 50, u: 'px', d: 16},
      {k: 'faceMouthY', t: 'range', l: 'Mouth position', min: 0, max: 95, u: 'px', d: 46},
      {k: 'faceMouthCurve', t: 'range', l: 'Smile', min: -40, max: 40, u: 'px', d: 10},
      {k: 'faceMouthThickness', t: 'range', l: 'Line thickness', min: 2, max: 16, u: 'px', d: 5},
      {k: 'faceTeeth', t: 'range', l: 'Teeth', min: 0, max: 8, d: 0},
      {k: 'faceMouthColor', t: 'color', l: 'Mouth colour', d: '#3a2616'},
    ] },
    { id: 'ghostface', name: 'Ghostface', scope: 'face', open: true, items: [
      {k: 'ghostface', t: 'select', l: 'Face type', opts: ['Parametric face', 'Ghostface mask'], d: 0},
      {k: 'ghostAnim', t: 'select', l: 'Ghostface animation', opts: ['Off', 'On'], d: 1},
      {k: 'ghostMouth', t: 'select', l: 'Mouth animation', opts: ['Off', 'Pulse (4 s)', 'Silent scream'], d: 2},
      {k: 'ghostOffsetY', t: 'range', l: 'Mask offset up/down', min: -40, max: 40, u: 'px', d: -10},
    ] },
    { id: 'eyeball', name: 'Eyeball', scope: 'eyes', open: false, items: [
      {k: 'scleraColor', t: 'color', l: 'Sclera colour', d: '#f5f3ee'},
      {k: 'scleraShadow', t: 'range', l: 'Edge shadow', min: 0, max: 40, u: 'px', d: 14},
      {k: 'rim', t: 'range', l: 'Eye rim', min: 0, max: 30, u: 'px', hint: 'drawn in lid colour', d: 0},
      {k: 'redness', t: 'range', l: 'Redness', min: 0, max: 100, u: '%', d: 0},
      {k: 'lidColor', t: 'color', l: 'Lid / surround colour', d: '#0a0a0a'},
      {sub: 'Veins'},
      {k: 'veinCount', t: 'range', l: 'Vein count', min: 0, max: 40, d: 0},
      {k: 'veinColor', t: 'color', l: 'Vein colour', d: '#b3121b'},
      {k: 'veinLength', t: 'range', l: 'Vein length', min: 10, max: 100, u: '%', d: 60},
      {k: 'veinBranching', t: 'range', l: 'Branching', min: 0, max: 100, u: '%', d: 40},
      {k: 'veinWidth', t: 'range', l: 'Vein width', min: 1, max: 2, u: 'px', d: 1},
      {k: 'veinSeed', t: 'range', l: 'Vein pattern seed', min: 1, max: 99, d: 7},
    ] },
    { id: 'iris', name: 'Iris', scope: 'eyes', open: true, items: [
      {k: 'irisSize', t: 'range', l: 'Iris size', min: 20, max: 118, u: 'px', d: 80},
      {k: 'irisGradient', t: 'select', l: 'Gradient', opts: ['Radial (outer → inner)', 'Vertical (top → bottom)'], d: 0},
      {k: 'irisFixed', t: 'select', l: 'Iris movement', opts: ['Moves with gaze', 'Fixed, only pupil moves'], d: 0},
      {k: 'irisShape', t: 'select', l: 'Iris shape', opts: ['Circle', 'Rounded triangle', 'Oval (upright)'], d: 0},
      {k: 'irisPattern', t: 'select', l: 'Iris pattern', opts: ['Normal', 'Swirl (candy cane)'], d: 0},
      {k: 'irisOvalWidth', t: 'range', l: 'Oval width', min: 30, max: 100, u: '%', d: 65},
      {k: 'irisTriangleRotate', t: 'range', l: 'Triangle rotation', min: -60, max: 60, u: '°', d: 0},
      {k: 'irisOffsetX', t: 'range', l: 'Offset towards nose', min: -60, max: 60, u: 'px', d: 0},
      {k: 'irisOffsetY', t: 'range', l: 'Offset up/down', min: -60, max: 60, u: 'px', d: 0},
      {k: 'irisOuterColor', t: 'color', l: 'Outer / top colour', d: '#3c2312'},
      {k: 'irisInnerColor', t: 'color', l: 'Inner / bottom colour', d: '#8a5a2c'},
      {k: 'limbusWidth', t: 'range', l: 'Limbus ring', min: 0, max: 14, u: 'px', d: 4},
      {k: 'limbusColor', t: 'color', l: 'Limbus colour', d: '#1e120a'},
      {k: 'strandCount', t: 'range', l: 'Radial strands', min: 0, max: 60, d: 20},
      {k: 'strandColor', t: 'color', l: 'Strand colour', d: '#a8733f'},
      {k: 'strandLength', t: 'range', l: 'Strand length', min: 10, max: 100, u: '%', d: 70},
    ] },
    { id: 'pupil', name: 'Pupil', scope: 'eyes', open: true, items: [
      {k: 'pupilShape', t: 'select', l: 'Pupil shape', opts: ['Round', 'Cat slit', 'Heart', 'Ring', 'Goat (horizontal)', 'Snowflake', 'Star'], d: 0},
      {k: 'pupilSize', t: 'range', l: 'Pupil size', min: 4, max: 120, u: 'px', d: 44},
      {k: 'pupilSlitWidth', t: 'range', l: 'Slit width', min: 10, max: 100, u: '%', d: 60},
      {k: 'pupilSlitTilt', t: 'range', l: 'Slit tilt', min: -60, max: 60, u: '°', d: 0},
      {k: 'pupilSpin', t: 'range', l: 'Spin', min: -90, max: 90, u: '°/s', hint: 'snowflake, star, swirl', d: 0},
      {k: 'pupilOffsetX', t: 'range', l: 'Pupil towards nose', min: -60, max: 60, u: 'px', d: 0},
      {k: 'pupilOffsetY', t: 'range', l: 'Pupil up/down', min: -60, max: 60, u: 'px', d: 0},
      {k: 'pupilColor', t: 'color', l: 'Pupil colour', d: '#0f0805'},
      {k: 'pupilGlow', t: 'range', l: 'Pupil glow', min: 0, max: 40, u: 'px', d: 0},
      {k: 'pupilGlowColor', t: 'color', l: 'Glow colour', d: '#ff3020'},
    ] },
    { id: 'highlights', name: 'Highlights', scope: 'eyes', open: false, items: [
      {k: 'shineLarge', t: 'range', l: 'Large highlight', min: 0, max: 40, u: 'px', d: 17},
      {k: 'shineMedium', t: 'range', l: 'Medium highlight', min: 0, max: 24, u: 'px', d: 8},
      {k: 'shineSmall', t: 'range', l: 'Small highlight', min: 0, max: 12, u: 'px', d: 4},
      {k: 'shineX', t: 'range', l: 'Highlight X', min: -60, max: 60, u: 'px', d: -24},
      {k: 'shineY', t: 'range', l: 'Highlight Y', min: -60, max: 60, u: 'px', d: -28},
      {k: 'shineColor', t: 'color', l: 'Highlight colour', d: '#ffffff'},
      {k: 'shineMirror', t: 'select', l: 'Mirror', opts: ['Same on both eyes', 'Mirrored left/right'], d: 0},
      {sub: 'Shine arc'},
      {k: 'shineArcWidth', t: 'range', l: 'Shine arc width', min: 0, max: 30, u: 'px', hint: '0 = off', d: 0},
      {k: 'shineArcRadius', t: 'range', l: 'Arc distance', min: 10, max: 110, u: 'px', d: 60},
      {k: 'shineArcStart', t: 'range', l: 'Arc start', min: 0, max: 359, u: '°', d: 200},
      {k: 'shineArcSpan', t: 'range', l: 'Arc length', min: 10, max: 180, u: '°', d: 70},
      {k: 'shineArcColor', t: 'color', l: 'Arc colour', d: '#d6e0ee'},
    ] },
    { id: 'snow', name: 'Snow', scope: 'all', open: false, items: [
      {k: 'snowCount', t: 'range', l: 'Snowflakes', min: 0, max: 60, d: 0},
      {k: 'snowColor', t: 'color', l: 'Snow colour', d: '#ffffff'},
      {k: 'snowSize', t: 'range', l: 'Flake size', min: 1, max: 8, u: 'px', d: 3},
      {k: 'snowSpeed', t: 'range', l: 'Fall speed', min: 5, max: 120, u: 'px/s', d: 30},
    ] },
    { id: 'lids', name: 'Lids & expression', scope: 'eyes', open: true, items: [
      {k: 'lidUpper', t: 'range', l: 'Upper lid closed', min: 0, max: 90, u: '%', d: 0},
      {k: 'lidLower', t: 'range', l: 'Lower lid closed', min: 0, max: 80, u: '%', d: 0},
      {k: 'lidUpperArch', t: 'range', l: 'Upper lid arch', min: 0, max: 140, u: 'px', d: 70},
      {k: 'lidLowerArch', t: 'range', l: 'Lower lid arch', min: 0, max: 140, u: 'px', d: 60},
      {k: 'lidTilt', t: 'range', l: 'Lid tilt', min: -60, max: 60, u: 'px', hint: '− sad · + cross', d: 0},
      {k: 'lashWidth', t: 'range', l: 'Lash line', min: 0, max: 10, u: 'px', d: 0},
      {k: 'lashColor', t: 'color', l: 'Lash colour', d: '#000000'},
      {k: 'lidFollowGaze', t: 'range', l: 'Lids follow gaze', min: 0, max: 100, u: '%', d: 40},
    ] },
    { id: 'emotions', name: 'Emotions', scope: 'all', open: true, items: [
      {k: 'emotionMode', t: 'select', l: 'Auto emotions', opts: ['Off', 'Random', 'Sequential'], d: 0},
      {k: 'emotionPauseMin', t: 'range', l: 'Pause from', min: 1, max: 60, u: 's', d: 6},
      {k: 'emotionPauseMax', t: 'range', l: 'Pause to', min: 2, max: 120, u: 's', d: 15},
      {k: 'emotionDurationMin', t: 'range', l: 'Duration from', min: 0.5, max: 20, step: 0.5, u: 's', d: 2},
      {k: 'emotionDurationMax', t: 'range', l: 'Duration to', min: 0.5, max: 30, step: 0.5, u: 's', d: 4},
      {k: 'emotionTransition', t: 'range', l: 'Transition', min: 100, max: 1500, step: 10, u: 'ms', d: 350},
      {sub: 'Weight per emotion (0 = off)'},
      {k: 'weightJoy', t: 'range', l: 'Joy > <', min: 0, max: 10, d: 0},
      {k: 'weightLove', t: 'range', l: 'In love', min: 0, max: 10, d: 0},
      {k: 'weightStarstruck', t: 'range', l: 'Starstruck', min: 0, max: 10, d: 0},
      {k: 'weightKo', t: 'range', l: 'K.O.', min: 0, max: 10, d: 0},
      {k: 'weightDizzy', t: 'range', l: 'Dizzy', min: 0, max: 10, d: 0},
      {k: 'weightCheerful', t: 'range', l: 'Cheerful', min: 0, max: 10, d: 0},
      {k: 'weightWink', t: 'range', l: 'Wink', min: 0, max: 10, d: 0},
      {k: 'weightSad', t: 'range', l: 'Sad', min: 0, max: 10, d: 0},
      {k: 'weightCrying', t: 'range', l: 'Crying', min: 0, max: 10, d: 0},
      {k: 'weightAngry', t: 'range', l: 'Angry', min: 0, max: 10, d: 0},
      {k: 'weightScared', t: 'range', l: 'Scared', min: 0, max: 10, d: 0},
      {k: 'weightExcited', t: 'range', l: 'Excited', min: 0, max: 10, d: 0},
      {k: 'weightTired', t: 'range', l: 'Tired', min: 0, max: 10, d: 0},
      {k: 'weightSuspicious', t: 'range', l: 'Suspicious', min: 0, max: 10, d: 0},
      {k: 'weightCurious', t: 'range', l: 'Curious', min: 0, max: 10, d: 0},
      {k: 'weightShy', t: 'range', l: 'Shy', min: 0, max: 10, d: 0},
    ] },
    { id: 'symbols', name: 'Symbols & effects', scope: 'all', open: false, items: [
      {k: 'symbolBackground', t: 'color', l: 'Symbol background', d: '#0b0f1a'},
      {k: 'symbolJoyColor', t: 'color', l: 'Joy > < colour', d: '#ffa31a'},
      {k: 'symbolHeartColor', t: 'color', l: 'Heart colour', d: '#ff4f8b'},
      {k: 'symbolStarColor', t: 'color', l: 'Star colour', d: '#ffd23a'},
      {k: 'symbolKoColor', t: 'color', l: 'K.O. X colour', d: '#f2f2f2'},
      {k: 'symbolDizzyColor', t: 'color', l: 'Spiral colour', d: '#b9a6ff'},
      {k: 'tearColor', t: 'color', l: 'Tear colour', d: '#6fc3ff'},
      {k: 'blushColor', t: 'color', l: 'Blush colour', d: '#ff8fa8'},
      {k: 'symbolSize', t: 'range', l: 'Symbol size', min: 20, max: 110, u: 'px', d: 78},
      {k: 'symbolThickness', t: 'range', l: 'Stroke width', min: 3, max: 24, u: 'px', d: 11},
      {k: 'symbolJoyOpening', t: 'range', l: '> < opening', min: 12, max: 70, u: '°', hint: 'small = sharper', d: 26},
      {k: 'symbolRock', t: 'range', l: 'Rock', min: 0, max: 30, u: '°', d: 10},
      {k: 'symbolRockPeriod', t: 'range', l: 'Rock period', min: 150, max: 1500, step: 10, u: 'ms', d: 520},
      {k: 'symbolPulse', t: 'range', l: 'Pulse', min: 0, max: 30, u: '%', d: 10},
      {k: 'symbolPulsePeriod', t: 'range', l: 'Pulse period', min: 150, max: 1500, step: 10, u: 'ms', d: 380},
      {k: 'symbolWiggle', t: 'range', l: 'Wiggle', min: 0, max: 15, u: 'px', d: 1},
      {k: 'symbolWigglePeriod', t: 'range', l: 'Wiggle period', min: 60, max: 600, step: 10, u: 'ms', d: 180},
    ] },
    { id: 'movement', name: 'Movement & timing', scope: 'all', open: false, items: [
      {k: 'gazeRangeX', t: 'range', l: 'Gaze range sideways', min: 0, max: 70, u: 'px', d: 35},
      {k: 'gazeRangeY', t: 'range', l: 'Gaze range up/down', min: 0, max: 60, u: 'px', d: 25},
      {k: 'breathing', t: 'range', l: 'Pupil breathing', min: 0, max: 40, u: '%', d: 6},
      {k: 'breathingPeriod', t: 'range', l: 'Breathing period', min: 400, max: 8000, step: 100, u: 'ms', d: 3500},
      {k: 'gazeSpeed', t: 'range', l: 'Eye speed', min: 5, max: 100, u: '%', d: 30},
      {k: 'saccadePauseMin', t: 'range', l: 'Pause min', min: 100, max: 4000, step: 50, u: 'ms', d: 400},
      {k: 'saccadePauseMax', t: 'range', l: 'Pause max', min: 300, max: 9000, step: 50, u: 'ms', d: 3000},
      {k: 'centreChance', t: 'range', l: 'Look ahead chance', min: 0, max: 100, u: '%', d: 25},
      {k: 'blinkDuration', t: 'range', l: 'Blink duration', min: 80, max: 700, step: 10, u: 'ms', d: 200},
      {k: 'blinkIntervalMin', t: 'range', l: 'Blink every (min)', min: 500, max: 10000, step: 100, u: 'ms', d: 2000},
      {k: 'blinkIntervalMax', t: 'range', l: 'Blink every (max)', min: 1000, max: 15000, step: 100, u: 'ms', d: 6000},
      {k: 'doubleBlinkChance', t: 'range', l: 'Double blink chance', min: 0, max: 100, u: '%', d: 15},
    ] },
    { id: 'layout', name: 'Layout', scope: 'hidden', open: false, items: [
      {k: 'layout', t: 'select', l: 'Layout', opts: ['Eyes', 'Face'], d: 0},
    ] },
  ];

  // ---------------------------------------------------------------------------
  // Rich presets. Only values that differ from the schema defaults are listed.
  // screens: preferred number of displays (1 = single eye or full face).
  // ---------------------------------------------------------------------------
  const RICH_GROUPS = [
    { id: 'cute', name: 'Cute', presets: [
      {id: 'panda', name: 'Panda', backdrop: 'panda', values: {}},
      {id: 'pony', name: 'Pony', backdrop: 'pony', values: {lidColor: '#05070c', scleraColor: '#05070c', scleraShadow: 0, irisSize: 119, irisGradient: 1, irisFixed: 1, irisOuterColor: '#3a1c08', irisInnerColor: '#c07a30', limbusWidth: 3, limbusColor: '#10140c', strandCount: 0, pupilShape: 0, pupilSize: 66, pupilColor: '#040508', breathing: 3, shineLarge: 8, shineMedium: 0, shineSmall: 0, shineX: 22, shineY: -24, shineArcWidth: 11, shineArcRadius: 48, shineArcStart: 282, shineArcSpan: 66, shineArcColor: '#c4cfe0', lidUpperArch: 30, lidLowerArch: 30, gazeRangeX: 34, gazeRangeY: 26, emotionMode: 1, weightJoy: 5, weightCheerful: 3, weightCurious: 2, weightLove: 1, symbolJoyColor: '#ffb347'}},
      {id: 'highland_cow', name: 'Highland Cow', backdrop: 'highland_cow', values: {lidColor: '#05070c', scleraColor: '#05070c', scleraShadow: 0, irisSize: 119, irisGradient: 1, irisFixed: 1, irisOuterColor: '#d6f000', irisInnerColor: '#ff8a10', limbusWidth: 3, limbusColor: '#10140c', strandCount: 0, pupilShape: 0, pupilSize: 66, pupilColor: '#040508', breathing: 3, shineLarge: 8, shineMedium: 0, shineSmall: 0, shineX: 22, shineY: -24, shineArcWidth: 11, shineArcRadius: 48, shineArcStart: 282, shineArcSpan: 66, shineArcColor: '#c4cfe0', lidUpperArch: 30, lidLowerArch: 30, gazeRangeX: 34, gazeRangeY: 26, emotionMode: 1, weightJoy: 5, weightCheerful: 3, weightCurious: 2, weightLove: 1}},
      {id: 'gloss_yellow', name: 'Gloss Yellow', backdrop: 'none', values: {lidColor: '#05070c', scleraColor: '#05070c', scleraShadow: 0, irisSize: 119, irisGradient: 1, irisFixed: 1, irisOuterColor: '#d6f000', irisInnerColor: '#ff8a10', limbusWidth: 3, limbusColor: '#10140c', strandCount: 0, pupilShape: 0, pupilSize: 66, pupilColor: '#040508', breathing: 3, shineLarge: 8, shineMedium: 0, shineSmall: 0, shineX: 22, shineY: -24, shineArcWidth: 11, shineArcRadius: 48, shineArcStart: 282, shineArcSpan: 66, shineArcColor: '#c4cfe0', lidUpperArch: 30, lidLowerArch: 30, gazeRangeX: 34, gazeRangeY: 26, emotionMode: 1, weightJoy: 5, weightCheerful: 3, weightCurious: 2, weightLove: 1}},
      {id: 'gloss_pink', name: 'Gloss Pink', backdrop: 'none', values: {lidColor: '#05070c', scleraColor: '#05070c', scleraShadow: 0, irisSize: 119, irisGradient: 1, irisFixed: 1, irisOuterColor: '#ff7ad9', irisInnerColor: '#8a5cff', limbusWidth: 3, limbusColor: '#10140c', strandCount: 0, pupilShape: 0, pupilSize: 66, pupilColor: '#040508', breathing: 3, shineLarge: 8, shineMedium: 0, shineSmall: 0, shineX: 22, shineY: -24, shineArcWidth: 11, shineArcRadius: 48, shineArcStart: 282, shineArcSpan: 66, shineArcColor: '#c4cfe0', lidUpperArch: 30, lidLowerArch: 30, gazeRangeX: 34, gazeRangeY: 26, emotionMode: 1, weightJoy: 5, weightCheerful: 3, weightCurious: 2, weightLove: 1, symbolJoyColor: '#ff7ad9'}},
      {id: 'gloss_turquoise', name: 'Gloss Turquoise', backdrop: 'none', values: {lidColor: '#05070c', scleraColor: '#05070c', scleraShadow: 0, irisSize: 119, irisGradient: 1, irisFixed: 1, irisOuterColor: '#3ef0ff', irisInnerColor: '#2a7bff', limbusWidth: 3, limbusColor: '#10140c', strandCount: 0, pupilShape: 0, pupilSize: 66, pupilColor: '#040508', breathing: 3, shineLarge: 8, shineMedium: 0, shineSmall: 0, shineX: 22, shineY: -24, shineArcWidth: 11, shineArcRadius: 48, shineArcStart: 282, shineArcSpan: 66, shineArcColor: '#c4cfe0', lidUpperArch: 30, lidLowerArch: 30, gazeRangeX: 34, gazeRangeY: 26, emotionMode: 1, weightJoy: 5, weightCheerful: 3, weightCurious: 2, weightLove: 1, symbolJoyColor: '#3ef0ff'}},
      {id: 'googly_white', name: 'Googly White', backdrop: 'none', values: {lidColor: '#0a0a0a', scleraColor: '#ffffff', scleraShadow: 0, irisSize: 60, irisOuterColor: '#ffffff', irisInnerColor: '#ffffff', limbusWidth: 0, strandCount: 0, pupilShape: 0, pupilSize: 48, pupilColor: '#000000', breathing: 5, shineLarge: 14, shineMedium: 0, shineSmall: 0, shineX: -17, shineY: -19, shineArcWidth: 0, lidUpper: 0, lidLower: 0, lidUpperArch: 30, lidLowerArch: 30, lidTilt: 0, lashWidth: 0, lidFollowGaze: 20, gazeRangeX: 38, gazeRangeY: 26, gazeSpeed: 45, emotionMode: 1, weightCheerful: 2, weightWink: 2, weightSuspicious: 2, weightAngry: 2, weightCurious: 2}},
      {id: 'little_hearts', name: 'Little Hearts', backdrop: 'none', values: {irisSize: 86, irisOuterColor: '#5a1e4a', irisInnerColor: '#e8649f', limbusWidth: 4, limbusColor: '#2c0a22', strandCount: 0, pupilShape: 2, pupilSize: 42, pupilColor: '#2a0a20', shineLarge: 20, shineMedium: 10, shineSmall: 5, shineX: -30, shineY: -34}},
      {id: 'anime_blue', name: 'Anime Blue', backdrop: 'none', values: {irisSize: 104, irisOuterColor: '#0c2a5a', irisInnerColor: '#4fb3ff', limbusWidth: 3, limbusColor: '#06142c', strandCount: 0, pupilShape: 1, pupilSlitWidth: 72, pupilSize: 50, pupilColor: '#051024', shineLarge: 30, shineMedium: 14, shineSmall: 6, shineX: -34, shineY: -38, lidUpperArch: 90}},
      {id: 'cat', name: 'Cat', backdrop: 'cat', values: {lidColor: '#b86e2a', irisSize: 96, irisOuterColor: '#3e6b1a', irisInnerColor: '#c7d94a', limbusWidth: 5, limbusColor: '#1a2e0a', strandCount: 34, strandColor: '#e6ee8a', strandLength: 80, pupilShape: 1, pupilSlitWidth: 22, pupilSize: 66, breathing: 14, shineLarge: 12, shineMedium: 6, shineSmall: 0, shineX: -30, shineY: -36}},
      {id: 'owl', name: 'Owl', backdrop: 'owl', values: {lidColor: '#5e412a', scleraColor: '#2a1c10', scleraShadow: 0, irisSize: 112, irisOuterColor: '#8a3c00', irisInnerColor: '#ffbf2e', limbusWidth: 6, limbusColor: '#2a1404', strandCount: 40, strandColor: '#ffd77a', strandLength: 85, pupilSize: 46, shineLarge: 14, shineMedium: 6, shineSmall: 3, shineX: -26, shineY: -30, gazeRangeX: 20, gazeRangeY: 14, gazeSpeed: 60, saccadePauseMin: 1200, saccadePauseMax: 5000, blinkDuration: 320, lidUpperArch: 40, lidLowerArch: 40}},
      {id: 'sleepy', name: 'Sleepy', backdrop: 'none', values: {lidUpper: 48, lidLower: 12, lidTilt: -12, blinkDuration: 420, gazeRangeX: 16, gazeRangeY: 10, gazeSpeed: 10, saccadePauseMin: 1500, saccadePauseMax: 6000, centreChance: 50, lashWidth: 3}},
      {id: 'puppy_eyes', name: 'Puppy Eyes', backdrop: 'teddy', values: {lidColor: '#6e4628', irisSize: 98, irisOuterColor: '#2a1606', irisInnerColor: '#7a4a1e', strandCount: 26, strandColor: '#9a6a3a', pupilSize: 54, shineLarge: 26, shineMedium: 12, shineSmall: 6, shineX: -30, shineY: -34, lidTilt: -24, lidUpper: 6, lidLowerArch: 40, breathing: 8}},
      {id: 'frog', name: 'Frog', backdrop: 'frog', values: {lidColor: '#4a8f2e', scleraColor: '#d8e86a', scleraShadow: 18, irisSize: 100, irisOuterColor: '#6a5200', irisInnerColor: '#f2c94c', strandCount: 30, strandColor: '#ffe48a', pupilShape: 4, pupilSlitWidth: 45, pupilSize: 58, shineLarge: 14, shineMedium: 6, shineSmall: 0, gazeRangeX: 18, gazeRangeY: 10, blinkDuration: 300, lidUpperArch: 40, lidLowerArch: 30}},
      {id: 'robot', name: 'Robot', backdrop: 'robot', values: {lidColor: '#2a3036', scleraColor: '#0b1622', scleraShadow: 0, irisSize: 70, irisOuterColor: '#003a4a', irisInnerColor: '#00e5ff', limbusWidth: 4, limbusColor: '#00141c', strandCount: 24, strandColor: '#7ff6ff', strandLength: 100, pupilShape: 3, pupilSize: 30, pupilColor: '#00141c', pupilGlow: 8, pupilGlowColor: '#9ffcff', breathing: 10, breathingPeriod: 1200, shineLarge: 6, shineMedium: 0, shineSmall: 0, lidUpperArch: 0, lidLowerArch: 0, gazeSpeed: 80, saccadePauseMin: 600, saccadePauseMax: 2500, blinkDuration: 120, doubleBlinkChance: 40}},
      {id: 'alien', name: 'Alien', backdrop: 'alien', values: {lidColor: '#111111', scleraColor: '#060606', scleraShadow: 0, irisSize: 116, irisOuterColor: '#050505', irisInnerColor: '#1a2a1a', limbusWidth: 0, strandCount: 0, pupilSize: 40, pupilColor: '#000000', shineLarge: 22, shineMedium: 10, shineSmall: 5, shineX: -40, shineY: -46, lidUpperArch: 20, gazeSpeed: 90, gazeRangeX: 30, blinkDuration: 160}},
      {id: 'red_eye_friendly', name: 'Red Eye Friendly', backdrop: 'none', values: {lidColor: '#111111', rim: 7, scleraColor: '#fbfbf8', scleraShadow: 0, irisShape: 0, irisSize: 79, irisOffsetX: 0, irisOffsetY: 4, irisGradient: 0, irisOuterColor: '#e2384a', irisInnerColor: '#ff6b74', limbusWidth: 5, limbusColor: '#7a1020', strandCount: 0, pupilShape: 0, pupilSize: 4, pupilColor: '#ff6b74', shineLarge: 23, shineMedium: 11, shineSmall: 0, shineX: -23, shineY: -25, shineMirror: 1, shineColor: '#ffffff', breathing: 0, lidUpper: 0, lidLower: 0, lidUpperArch: 40, lidLowerArch: 40, lidTilt: 0, lashWidth: 0, lidFollowGaze: 30, gazeRangeX: 20, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightLove: 2, weightCurious: 2, weightJoy: 2}},
      {id: 'red_eye_cheeky', name: 'Red Eye Cheeky', backdrop: 'none', values: {lidColor: '#6fbfae', scleraColor: '#fbfbf8', scleraShadow: 10, irisShape: 1, irisSize: 72, irisTriangleRotate: -12, irisOffsetX: 30, irisOffsetY: -30, irisOuterColor: '#c4182c', irisInnerColor: '#f0394c', limbusWidth: 6, limbusColor: '#2a0006', strandCount: 0, pupilShape: 1, pupilSlitWidth: 42, pupilSize: 24, pupilColor: '#fdfdfd', breathing: 0, shineLarge: 0, shineMedium: 0, shineSmall: 0, lidUpper: 60, lidLower: 22, lidUpperArch: 24, lidLowerArch: 50, lidTilt: 55, lashWidth: 6, lashColor: '#151515', lidFollowGaze: 20, gazeRangeX: 10, gazeRangeY: 6, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightAngry: 2, weightCurious: 2, weightTired: 1}},
    ] },
    { id: 'seasonal', name: 'Seasonal', presets: [
      {id: 'aurora', name: 'Aurora', backdrop: 'none', values: {lidColor: '#05070c', rim: 0, shineSmall: 0, shineMirror: 0, pupilShape: 0, lidUpper: 0, lidLower: 0, lidUpperArch: 30, lidLowerArch: 30, lidTilt: 0, lashWidth: 0, lidFollowGaze: 20, gazeRangeX: 30, gazeRangeY: 18, gazeSpeed: 45, emotionMode: 1, weightSuspicious: 3, weightWink: 2, weightAngry: 2, weightCurious: 2, weightCheerful: 1, scleraColor: '#05070c', scleraShadow: 0, irisSize: 119, irisGradient: 1, irisFixed: 1, irisOuterColor: '#1fe0c8', irisInnerColor: '#8a35e0', limbusWidth: 4, limbusColor: '#0a0c22', strandCount: 0, pupilSize: 50, pupilColor: '#050614', breathing: 6, shineLarge: 10, shineMedium: 5, shineX: -20, shineY: -22, shineArcWidth: 10, shineArcRadius: 80, shineArcStart: 205, shineArcSpan: 60, shineArcColor: '#d8fff6'}},
      {id: 'mulled_wine', name: 'Mulled Wine', backdrop: 'none', values: {lidColor: '#05070c', rim: 0, shineSmall: 0, shineMirror: 1, pupilShape: 0, lidUpper: 0, lidLower: 0, lidUpperArch: 30, lidLowerArch: 30, lidTilt: 0, lashWidth: 0, lidFollowGaze: 20, gazeRangeX: 30, gazeRangeY: 18, gazeSpeed: 45, emotionMode: 1, weightSuspicious: 3, weightWink: 2, weightAngry: 2, weightCurious: 2, weightCheerful: 1, scleraColor: '#1c0616', scleraShadow: 0, irisSize: 106, irisOuterColor: '#4a0d3c', irisInnerColor: '#c2387e', limbusWidth: 6, limbusColor: '#25051d', strandCount: 32, strandColor: '#e58ab8', strandLength: 60, pupilSize: 36, pupilColor: '#14020f', pupilGlow: 14, pupilGlowColor: '#ffc58a', breathing: 10, breathingPeriod: 2600, shineLarge: 18, shineMedium: 9, shineX: -30, shineY: -32}},
      {id: 'midnight', name: 'Midnight', backdrop: 'none', values: {lidColor: '#05070c', rim: 0, shineSmall: 0, shineMirror: 1, pupilShape: 0, lidUpper: 0, lidLower: 0, lidUpperArch: 30, lidLowerArch: 30, lidTilt: 0, lashWidth: 0, lidFollowGaze: 20, gazeRangeX: 30, gazeRangeY: 18, gazeSpeed: 45, emotionMode: 1, weightSuspicious: 3, weightWink: 2, weightAngry: 2, weightCurious: 2, weightCheerful: 1, scleraColor: '#0a1230', scleraShadow: 0, irisSize: 100, irisOuterColor: '#15225c', irisInnerColor: '#4a63b8', limbusWidth: 4, limbusColor: '#c3cbdc', strandCount: 56, strandColor: '#dfe6f5', strandLength: 80, pupilSize: 38, pupilColor: '#03050f', breathing: 6, shineLarge: 15, shineMedium: 7, shineX: -27, shineY: -29, snowCount: 22, snowColor: '#ffffff', snowSize: 2, snowSpeed: 18}},
      {id: 'ice_blue', name: 'Ice Blue', backdrop: 'none', values: {lidColor: '#f4f1ea', rim: 0, strandCount: 0, shineSmall: 0, shineMirror: 1, breathing: 6, lidFollowGaze: 30, gazeRangeX: 22, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightLove: 2, weightStarstruck: 2, weightCurious: 2, weightWink: 1, scleraColor: '#0b1a33', scleraShadow: 0, irisSize: 84, irisOuterColor: '#2a7bd6', irisInnerColor: '#9fdcff', limbusWidth: 4, limbusColor: '#06122a', pupilShape: 0, pupilSize: 38, pupilColor: '#06122a', shineLarge: 18, shineMedium: 8, shineX: -26, shineY: -28}},
      {id: 'bauble', name: 'Bauble', backdrop: 'none', values: {lidColor: '#f4f1ea', rim: 0, strandCount: 0, shineSmall: 0, shineMirror: 1, breathing: 6, lidFollowGaze: 30, gazeRangeX: 22, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightLove: 2, weightStarstruck: 2, weightCurious: 2, weightWink: 1, scleraColor: '#120406', scleraShadow: 0, irisSize: 92, irisOuterColor: '#a50f1e', irisInnerColor: '#ff4a5a', limbusWidth: 8, limbusColor: '#e2b13c', pupilShape: 0, pupilSize: 36, pupilColor: '#2a0206', shineLarge: 20, shineMedium: 9, shineX: -30, shineY: -32, symbolHeartColor: '#ff4a5a', symbolStarColor: '#e2b13c'}},
      {id: 'fir_green_and_gold', name: 'Fir Green & Gold', backdrop: 'none', values: {lidColor: '#f4f1ea', rim: 0, strandCount: 24, shineSmall: 0, shineMirror: 1, breathing: 6, lidFollowGaze: 30, gazeRangeX: 22, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightLove: 2, weightStarstruck: 2, weightCurious: 2, weightWink: 1, scleraColor: '#fbfbf8', scleraShadow: 10, irisSize: 78, irisOuterColor: '#1f7a3a', irisInnerColor: '#e8c454', limbusWidth: 5, limbusColor: '#0d3b1e', strandColor: '#f2d77a', strandLength: 70, pupilShape: 0, pupilSize: 34, pupilColor: '#0a1f10', shineLarge: 16, shineMedium: 7, shineX: -24, shineY: -26, symbolStarColor: '#e8c454'}},
      {id: 'snowflake_pupil', name: 'Snowflake Pupil', backdrop: 'none', values: {lidColor: '#f4f1ea', rim: 0, strandCount: 0, shineSmall: 0, shineMirror: 1, breathing: 4, lidFollowGaze: 30, gazeRangeX: 22, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightLove: 2, weightStarstruck: 2, weightCurious: 2, weightWink: 1, scleraColor: '#0b1a33', scleraShadow: 0, irisSize: 80, irisOuterColor: '#1b6fb8', irisInnerColor: '#a8dcff', limbusWidth: 4, limbusColor: '#06122a', pupilShape: 5, pupilSize: 46, pupilColor: '#ffffff', pupilSpin: 20, shineLarge: 8, shineMedium: 0, shineX: -30, shineY: -28, symbolStarColor: '#bfe6ff'}},
      {id: 'gold_star_eyes', name: 'Gold Star Eyes', backdrop: 'none', values: {lidColor: '#f4f1ea', rim: 0, strandCount: 0, shineSmall: 0, shineMirror: 1, breathing: 10, lidFollowGaze: 30, gazeRangeX: 22, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightLove: 2, weightStarstruck: 2, weightCurious: 2, weightWink: 1, scleraColor: '#140a02', scleraShadow: 0, irisSize: 82, irisOuterColor: '#8a5a0a', irisInnerColor: '#ffcf4a', limbusWidth: 4, limbusColor: '#3a2005', pupilShape: 6, pupilSize: 50, pupilColor: '#fff6c8', pupilSpin: 12, shineLarge: 9, shineMedium: 0, shineX: -32, shineY: -32, breathingPeriod: 1600, symbolStarColor: '#ffd23a'}},
      {id: 'candy_cane', name: 'Candy Cane', backdrop: 'none', values: {lidColor: '#f4f1ea', rim: 0, strandCount: 0, shineSmall: 0, shineMirror: 1, breathing: 0, lidFollowGaze: 30, gazeRangeX: 22, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightLove: 2, weightStarstruck: 2, weightCurious: 2, weightWink: 1, scleraColor: '#fbfbf8', scleraShadow: 8, irisSize: 82, irisPattern: 1, irisOuterColor: '#d81e33', irisInnerColor: '#ffffff', limbusWidth: 6, limbusColor: '#7a0a14', pupilShape: 0, pupilSize: 22, pupilColor: '#7a0a14', pupilSpin: 40, shineLarge: 9, shineMedium: 4, shineX: -26, shineY: -26, symbolHeartColor: '#e0243a'}},
      {id: 'snow_globe', name: 'Snow Globe', backdrop: 'none', values: {lidColor: '#f4f1ea', rim: 0, strandCount: 0, shineSmall: 0, shineMirror: 1, breathing: 4, lidFollowGaze: 30, gazeRangeX: 22, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightLove: 2, weightStarstruck: 2, weightCurious: 2, weightWink: 1, scleraColor: '#2d6db0', scleraShadow: 40, irisSize: 58, irisOuterColor: '#1d4f8a', irisInnerColor: '#2d68ad', limbusWidth: 8, limbusColor: '#0a1e38', pupilShape: 0, pupilSize: 30, pupilColor: '#06122a', shineLarge: 10, shineMedium: 4, shineX: -16, shineY: -18, snowCount: 34, snowColor: '#ffffff', snowSize: 3, snowSpeed: 30}},
    ] },
    { id: 'spooky', name: 'Spooky', presets: [
      {id: 'poison_eye', name: 'Poison Eye', backdrop: 'none', values: {lidColor: '#0b0f0a', scleraColor: '#2f8f5a', scleraShadow: 40, veinCount: 26, veinColor: '#06210f', veinLength: 62, veinBranching: 75, veinWidth: 2, veinSeed: 37, irisSize: 78, irisOuterColor: '#0c3b2a', irisInnerColor: '#8dffb0', limbusWidth: 7, limbusColor: '#04150d', strandCount: 54, strandColor: '#c9ffd9', strandLength: 85, pupilShape: 1, pupilSlitWidth: 34, pupilSize: 46, pupilColor: '#020806', pupilGlow: 9, pupilGlowColor: '#d8ff5a', breathing: 16, breathingPeriod: 2200, shineLarge: 9, shineMedium: 4, shineSmall: 0, shineX: -26, shineY: -32, shineMirror: 1, lidUpper: 8, lidLower: 4, lidUpperArch: 40, lidLowerArch: 40, lidTilt: 14, lashWidth: 3, lashColor: '#000000', gazeRangeX: 26, gazeRangeY: 14, gazeSpeed: 45, emotionMode: 1, weightAngry: 3, weightSuspicious: 3, weightCurious: 2, weightWink: 1}},
      {id: 'grump', name: 'Grump', backdrop: 'none', values: {lidColor: '#0b0b0b', scleraColor: '#f3e3bd', scleraShadow: 22, irisSize: 60, irisOuterColor: '#6b2f0c', irisInnerColor: '#f0953a', limbusWidth: 5, limbusColor: '#2a1003', strandCount: 30, strandColor: '#ffc47a', strandLength: 75, pupilShape: 0, pupilSize: 24, pupilColor: '#120602', breathing: 6, shineLarge: 9, shineMedium: 4, shineSmall: 0, shineX: -16, shineY: -18, shineMirror: 1, lidUpper: 60, lidLower: 32, lidUpperArch: 16, lidLowerArch: 46, lidTilt: 38, lashWidth: 9, lashColor: '#2b1a10', gazeRangeX: 30, gazeRangeY: 10, gazeSpeed: 30, saccadePauseMin: 700, saccadePauseMax: 3500, blinkDuration: 280, emotionMode: 1, weightAngry: 3, weightSuspicious: 3, weightTired: 2, weightCheerful: 1}},
      {id: 'grinch_eyes', name: 'Grinch Eyes', backdrop: 'none', screens: 2, values: {lidColor: '#020300', scleraColor: '#bada16', scleraShadow: 0, irisSize: 112, irisOuterColor: '#bada16', irisInnerColor: '#bada16', limbusWidth: 0, strandCount: 0, pupilShape: 0, pupilSize: 40, pupilColor: '#030400', pupilOffsetY: -18, shineLarge: 12, shineMedium: 0, shineSmall: 0, shineX: -24, shineY: -25, shineMirror: 0, shineColor: '#ffffff', lidUpper: 65, lidLower: 2, lidUpperArch: 32, lidLowerArch: 32, lidTilt: 50, lashWidth: 0, lashColor: '#080900', gazeRangeX: 54, gazeRangeY: 31, gazeSpeed: 24, saccadePauseMin: 800, saccadePauseMax: 3000, centreChance: 24, blinkDuration: 260, blinkIntervalMin: 2500, blinkIntervalMax: 6500, doubleBlinkChance: 10, breathing: 0, breathingPeriod: 400, emotionMode: 1, weightAngry: 4, weightSuspicious: 3, weightCurious: 1, weightWink: 1}},
      {id: 'fire_eye', name: 'Fire Eye', backdrop: 'none', values: {scleraColor: '#fbf3e6', scleraShadow: 24, lidColor: '#121212', irisSize: 70, irisOuterColor: '#8c1a06', irisInnerColor: '#ff9a1f', limbusWidth: 6, limbusColor: '#3a0a02', strandCount: 44, strandColor: '#ffd166', strandLength: 88, pupilSize: 24, breathing: 12, shineLarge: 9, shineMedium: 0, shineSmall: 0, shineX: -18, shineY: -24, veinCount: 10, veinLength: 40}},
      {id: 'bloodshot', name: 'Bloodshot', backdrop: 'none', values: {scleraColor: '#f2ddd3', scleraShadow: 26, redness: 65, veinCount: 30, veinColor: '#a8101a', veinLength: 72, veinBranching: 70, veinWidth: 2, veinSeed: 23, irisSize: 62, irisOuterColor: '#24331f', irisInnerColor: '#6f8f58', strandCount: 22, strandColor: '#a9c48f', pupilSize: 22, shineLarge: 7, shineMedium: 3, shineSmall: 0, lidUpper: 20, lidLower: 12, lashWidth: 2, lashColor: '#4a0606', lidColor: '#2a0d0d', gazeSpeed: 70, saccadePauseMin: 250, saccadePauseMax: 1400, centreChance: 10, breathing: 18, breathingPeriod: 1200}},
      {id: 'monster', name: 'Monster', backdrop: 'monster', values: {lidColor: '#3f5e2c', scleraColor: '#e8df6a', scleraShadow: 30, redness: 20, veinCount: 12, veinColor: '#7a6a10', veinLength: 45, irisSize: 92, irisOuterColor: '#0d3a0a', irisInnerColor: '#7cff3a', limbusWidth: 8, limbusColor: '#062006', strandCount: 50, strandColor: '#c8ff70', strandLength: 90, pupilShape: 1, pupilSlitWidth: 16, pupilSize: 72, shineLarge: 8, shineMedium: 4, shineSmall: 0, shineX: -30, shineY: -40, lidTilt: 20, lidUpper: 12, lashWidth: 3, lashColor: '#1b1f17'}},
      {id: 'skeleton', name: 'Skeleton', backdrop: 'skeleton', values: {lidColor: '#000000', scleraColor: '#000000', scleraShadow: 0, irisSize: 46, irisOuterColor: '#000000', irisInnerColor: '#2a0000', limbusWidth: 0, strandCount: 0, pupilShape: 0, pupilSize: 13, pupilColor: '#ff3a1e', pupilGlow: 30, pupilGlowColor: '#ff1e0a', breathing: 35, breathingPeriod: 1600, shineLarge: 3, shineMedium: 0, shineSmall: 0, shineX: -6, shineY: -6, gazeRangeX: 40, gazeRangeY: 26, gazeSpeed: 45, blinkIntervalMin: 4000, blinkIntervalMax: 12000, doubleBlinkChance: 0, lidUpperArch: 30, lidLowerArch: 30}},
      {id: 'zombie', name: 'Zombie', backdrop: 'monster', values: {lidColor: '#2f3b26', scleraColor: '#d8dcc0', scleraShadow: 30, redness: 35, veinCount: 18, veinColor: '#7a2f22', veinLength: 55, veinBranching: 60, veinSeed: 41, irisSize: 70, irisOuterColor: '#56676a', irisInnerColor: '#c8d2d2', limbusWidth: 2, limbusColor: '#3a4646', strandCount: 14, strandColor: '#e4eaea', strandLength: 60, pupilSize: 10, pupilColor: '#6f7a7a', breathing: 0, shineLarge: 0, shineMedium: 0, shineSmall: 0, lidUpper: 32, lidLower: 16, lidTilt: -8, gazeSpeed: 7, saccadePauseMin: 1800, saccadePauseMax: 7000, centreChance: 5, blinkDuration: 600, blinkIntervalMin: 6000, blinkIntervalMax: 14000, doubleBlinkChance: 0}},
      {id: 'demon', name: 'Demon', backdrop: 'none', values: {lidColor: '#120202', scleraColor: '#140202', scleraShadow: 0, irisSize: 98, irisOuterColor: '#5a0000', irisInnerColor: '#ffb000', limbusWidth: 5, limbusColor: '#200000', strandCount: 60, strandColor: '#ffdd55', strandLength: 92, pupilShape: 1, pupilSlitWidth: 14, pupilSize: 76, pupilGlow: 10, pupilGlowColor: '#ff5a00', shineLarge: 5, shineMedium: 0, shineSmall: 0, shineX: -28, shineY: -40, lidTilt: 42, lidUpper: 22, lashWidth: 4, lashColor: '#000000'}},
      {id: 'pumpkin_glow', name: 'Pumpkin Glow', backdrop: 'pumpkin', values: {lidColor: '#2a0e02', scleraColor: '#140600', scleraShadow: 0, irisSize: 100, irisOuterColor: '#3a0800', irisInnerColor: '#ffcf40', limbusWidth: 0, strandCount: 48, strandColor: '#ff8a00', strandLength: 95, pupilSize: 18, pupilColor: '#120400', pupilGlow: 18, pupilGlowColor: '#ff4a00', breathing: 22, breathingPeriod: 900, shineLarge: 0, shineMedium: 0, shineSmall: 0, lidUpperArch: 40}},
      {id: 'goat', name: 'Goat', backdrop: 'none', values: {scleraColor: '#d9c9a0', scleraShadow: 22, irisSize: 104, irisOuterColor: '#6a4a00', irisInnerColor: '#f0c040', limbusWidth: 6, limbusColor: '#2a1c00', strandCount: 36, strandColor: '#ffe08a', strandLength: 80, pupilShape: 4, pupilSlitWidth: 28, pupilSize: 64, shineLarge: 8, shineMedium: 0, shineSmall: 0, shineX: -36, shineY: -36, lidColor: '#3b2a18', gazeSpeed: 20, centreChance: 60}},
      {id: 'grim', name: 'Grim', backdrop: 'none', values: {lidUpper: 26, lidTilt: 38, lidLowerArch: 30, lidLower: 14, pupilSize: 30, gazeRangeX: 28, gazeSpeed: 55, lashWidth: 4}},
      {id: 'vampire', name: 'Vampire', backdrop: 'vampire', values: {lidColor: '#3a2a40', scleraColor: '#f4e8ea', scleraShadow: 26, redness: 30, veinCount: 14, veinColor: '#9a0d1a', veinLength: 50, irisSize: 74, irisOuterColor: '#4a0006', irisInnerColor: '#e0102a', limbusWidth: 6, limbusColor: '#200003', strandCount: 36, strandColor: '#ff6070', pupilShape: 1, pupilSlitWidth: 40, pupilSize: 30, pupilGlow: 6, pupilGlowColor: '#ff2040', shineLarge: 7, shineMedium: 0, shineSmall: 0, lidTilt: 26, lidUpper: 16, lashWidth: 4, lashColor: '#14101a'}},
      {id: 'ghost', name: 'Ghost', backdrop: 'ghost', values: {lidColor: '#1a1c28', scleraColor: '#0d1020', scleraShadow: 0, irisSize: 64, irisOuterColor: '#0d1020', irisInnerColor: '#5a7aff', limbusWidth: 0, strandCount: 0, pupilShape: 3, pupilSize: 30, pupilColor: '#cfe0ff', pupilGlow: 30, pupilGlowColor: '#cfe0ff', breathing: 30, breathingPeriod: 2600, shineLarge: 0, shineMedium: 0, shineSmall: 0, gazeSpeed: 12, gazeRangeX: 26, gazeRangeY: 14, blinkDuration: 500}},
      {id: 'witch', name: 'Witch', backdrop: 'witch', values: {lidColor: '#5f8f40', scleraColor: '#f0f2d8', scleraShadow: 22, irisSize: 78, irisOuterColor: '#1e4a0a', irisInnerColor: '#9cff3a', strandCount: 30, strandColor: '#e0ff9a', pupilShape: 1, pupilSlitWidth: 30, pupilSize: 42, shineLarge: 8, shineMedium: 4, shineSmall: 0, lidTilt: 20, lidUpper: 14, lashWidth: 3}},
      {id: 'werewolf', name: 'Werewolf', backdrop: 'none', values: {lidColor: '#2b2118', scleraColor: '#e9dcae', scleraShadow: 26, irisSize: 96, irisOuterColor: '#7a3a00', irisInnerColor: '#ffcf3a', limbusWidth: 8, limbusColor: '#2a1000', strandCount: 50, strandColor: '#ffe48a', pupilSize: 18, shineLarge: 6, shineMedium: 0, shineSmall: 0, lidTilt: 44, lidUpper: 24, lashWidth: 5, gazeSpeed: 75, saccadePauseMin: 200, saccadePauseMax: 1200, centreChance: 10}},
      {id: 'dragon', name: 'Dragon', backdrop: 'none', values: {lidColor: '#3a1a10', scleraColor: '#2a0800', scleraShadow: 0, irisSize: 116, irisOuterColor: '#6a0e00', irisInnerColor: '#ffb020', strandCount: 60, strandColor: '#ffe070', strandLength: 100, pupilShape: 1, pupilSlitWidth: 12, pupilSize: 80, pupilGlow: 6, pupilGlowColor: '#ff4a00', shineLarge: 6, shineMedium: 0, shineSmall: 0, lidTilt: 30, lidUpper: 14, lidLowerArch: 20}},
      {id: 'cyborg', name: 'Cyborg', backdrop: 'robot', values: {lidColor: '#2a3036', scleraColor: '#120000', scleraShadow: 0, irisSize: 58, irisOuterColor: '#200000', irisInnerColor: '#ff1a1a', limbusWidth: 0, strandCount: 0, pupilShape: 3, pupilSize: 24, pupilColor: '#300000', pupilGlow: 26, pupilGlowColor: '#ff5a3a', breathing: 15, breathingPeriod: 700, shineLarge: 4, shineMedium: 0, shineSmall: 0, lidUpperArch: 0, lidLowerArch: 0, lidUpper: 30, lidTilt: 10, gazeSpeed: 95, saccadePauseMin: 300, saccadePauseMax: 1500, blinkDuration: 90}},
      {id: 'possessed', name: 'Possessed', backdrop: 'ghost', values: {lidColor: '#1a1c28', scleraColor: '#efeee8', scleraShadow: 30, redness: 25, veinCount: 20, veinColor: '#9a2020', veinSeed: 63, irisSize: 60, irisOuterColor: '#d8d6d0', irisInnerColor: '#f2f1ec', limbusWidth: 2, limbusColor: '#bdbab2', strandCount: 0, pupilSize: 6, pupilColor: '#c8c5bd', breathing: 0, shineLarge: 0, shineMedium: 0, shineSmall: 0, gazeSpeed: 6, saccadePauseMin: 2500, saccadePauseMax: 8000, centreChance: 0, blinkIntervalMin: 8000, blinkIntervalMax: 15000, doubleBlinkChance: 0}},
    ] },
    { id: 'faces', name: '1-Display Faces', presets: [
      {id: 'shadow_spirit', name: 'Shadow Spirit', backdrop: 'none', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 28, breathing: 26, emotionMode: 1, weightCheerful: 0, weightWink: 1, weightCurious: 2, weightLove: 0, weightScared: 0, weightAngry: 3, weightSuspicious: 3, faceColor: '#0a0c1c', faceEdge: 46, faceEdgeColor: '#2a2f63', faceEyeShape: 4, faceEyeWidth: 30, faceEyeHeight: 26, faceEyeSpacing: 46, faceEyeY: -16, faceEyeTilt: 14, faceEyeColor: '#d9f6ff', faceGlow: 14, faceGlowColor: '#3fb4ff', facePupil: 7, facePupilColor: '#07122c', faceShine: 0, faceMouth: 3, faceMouthWidth: 50, faceMouthHeight: 16, faceMouthY: 48, faceMouthCurve: 18, faceMouthThickness: 5, faceMouthColor: '#7fdcff', breathingPeriod: 2400, symbolBackground: '#0a0c1c'}},
      {id: 'ghost_face', name: 'Ghost Face', backdrop: 'ghostface', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 50, gazeRangeY: 15, gazeSpeed: 28, breathing: 0, emotionMode: 0, weightCheerful: 0, weightWink: 1, weightCurious: 2, weightLove: 0, weightScared: 0, weightAngry: 3, weightSuspicious: 3, faceColor: '#f4f4f2', faceEyeColor: '#020204', faceNoseColor: '#020204', faceMouthColor: '#020204', centreChance: 24, blinkIntervalMin: 4500, blinkIntervalMax: 9000, blinkDuration: 280, doubleBlinkChance: 4, saccadePauseMin: 900, saccadePauseMax: 2300, ghostface: 1}},
      {id: 'skull', name: 'Skull', backdrop: 'none', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 22, emotionMode: 1, weightCheerful: 0, weightWink: 1, weightCurious: 2, weightLove: 0, weightScared: 0, weightAngry: 3, weightSuspicious: 3, faceColor: '#e8e1cd', faceEdge: 26, faceEdgeColor: '#8d8369', faceMarking: 3, faceMarkingColor: '#8d8369', faceEyeShape: 0, faceEyeWidth: 29, faceEyeHeight: 29, faceEyeSpacing: 44, faceEyeY: -18, faceEyeColor: '#120d0a', facePupil: 7, facePupilColor: '#ff5a2a', faceShine: 0, faceNose: 2, faceNoseSize: 12, faceNoseY: 26, faceNoseColor: '#120d0a', faceMouth: 4, faceMouthWidth: 50, faceMouthHeight: 20, faceMouthY: 62, faceMouthCurve: 6, faceMouthThickness: 4, faceMouthColor: '#2a2018', breathingPeriod: 1700}},
      {id: 'jack_o_lantern', name: 'Jack-o\'-Lantern', backdrop: 'none', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 24, emotionMode: 1, weightCheerful: 3, weightWink: 1, weightCurious: 2, weightLove: 0, weightScared: 0, weightAngry: 3, weightSuspicious: 3, faceColor: '#d9620f', faceEdge: 44, faceEdgeColor: '#7a2c04', faceEyeShape: 2, faceEyeWidth: 32, faceEyeHeight: 32, faceEyeSpacing: 46, faceEyeY: -20, faceEyeTilt: 10, faceEyeColor: '#ffe27a', faceGlow: 8, faceGlowColor: '#ffb02e', faceShine: 0, faceNose: 2, faceNoseSize: 10, faceNoseY: 16, faceNoseColor: '#ffd45a', faceMouth: 5, faceMouthWidth: 62, faceMouthHeight: 30, faceMouthY: 44, faceMouthCurve: 22, faceTeeth: 4, faceMouthColor: '#ffd45a', breathingPeriod: 900}},
      {id: 'stitched_zombie', name: 'Stitched Zombie', backdrop: 'none', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 12, breathing: 4, emotionMode: 1, weightCheerful: 1, weightWink: 1, weightCurious: 2, weightLove: 0, weightScared: 0, weightAngry: 3, weightSuspicious: 3, faceColor: '#8fb98a', faceEdge: 26, faceEdgeColor: '#4c6f4b', faceMarking: 2, faceMarkingColor: '#2b3d2a', faceEyeShape: 0, faceEyeWidth: 26, faceEyeHeight: 26, faceEyeSpacing: 46, faceEyeY: -10, faceEyeColor: '#f6f3d8', facePupil: 7, facePupilColor: '#5a1f3a', faceShine: 2, faceNose: 2, faceNoseSize: 6, faceNoseY: 24, faceNoseColor: '#4c6f4b', faceMouth: 4, faceMouthWidth: 38, faceMouthHeight: 14, faceMouthY: 54, faceMouthCurve: -6, faceMouthThickness: 4, faceMouthColor: '#2b3d2a', weightTired: 3}},
      {id: 'tin_robot', name: 'Tin Robot', backdrop: 'none', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 80, breathing: 14, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#39454f', faceEdge: 12, faceEdgeColor: '#8fa0ad', faceEyeShape: 3, faceEyeWidth: 24, faceEyeHeight: 20, faceEyeSpacing: 42, faceEyeY: -16, faceEyeColor: '#7dffcf', faceGlow: 9, faceGlowColor: '#1fa883', facePupil: 0, faceShine: 0, faceMouth: 3, faceMouthWidth: 40, faceMouthHeight: 12, faceMouthY: 44, faceMouthCurve: 0, faceMouthThickness: 5, faceMouthColor: '#7dffcf', breathingPeriod: 1300, blinkDuration: 120}},
      {id: 'martian', name: 'Martian', backdrop: 'none', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#7ed36b', faceEdge: 22, faceEdgeColor: '#3f8a3a', faceEyeShape: 0, faceEyeWidth: 22, faceEyeHeight: 36, faceEyeSpacing: 46, faceEyeY: -14, faceEyeTilt: -24, faceEyeColor: '#17102e', faceShine: 8, faceNose: 0, faceMouth: 1, faceMouthWidth: 18, faceMouthY: 52, faceMouthCurve: 8, faceMouthThickness: 4, faceMouthColor: '#2f6a2c'}},
      {id: 'kitten', name: 'Kitten', backdrop: 'none', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#f3c98b', faceEdge: 18, faceEdgeColor: '#d59a55', faceMarking: 1, faceMarkingColor: '#7a4d22', faceEyeWidth: 23, faceEyeHeight: 29, faceEyeSpacing: 46, faceEyeY: -12, faceEyeColor: '#fffdf4', facePupil: 16, facePupilColor: '#1c3a2a', faceShine: 6, faceNose: 1, faceNoseSize: 9, faceNoseY: 24, faceNoseColor: '#e2788a', faceMouth: 1, faceMouthWidth: 18, faceMouthY: 42, faceMouthCurve: 10, faceMouthThickness: 4, faceMouthColor: '#7a4d22'}},
      {id: 'little_bear', name: 'Little Bear', backdrop: 'none', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#b77b4b', faceEdge: 18, faceEdgeColor: '#85532d', faceEyeWidth: 16, faceEyeHeight: 18, faceEyeSpacing: 46, faceEyeY: -16, faceEyeColor: '#1d110a', faceShine: 6, faceCheek: 14, faceCheekColor: '#e08f78', faceNose: 4, faceNoseSize: 15, faceNoseY: 16, faceNoseColor: '#2a180d', faceMouth: 1, faceMouthWidth: 22, faceMouthY: 46, faceMouthCurve: 12, faceMouthThickness: 5, faceMouthColor: '#2a180d', faceBrow: 5, faceBrowGap: 12, faceBrowColor: '#6b4122'}},
      {id: 'beaming_face', name: 'Beaming Face', backdrop: 'none', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#ffe08a', faceEdge: 16, faceEdgeColor: '#f2b63c', faceEyeWidth: 17, faceEyeHeight: 24, faceEyeSpacing: 40, faceEyeY: -18, faceEyeColor: '#3a2412', faceShine: 7, faceCheek: 15, faceCheekColor: '#ffab8a', faceMouth: 5, faceMouthWidth: 44, faceMouthHeight: 24, faceMouthY: 32, faceMouthCurve: 18, faceTeeth: 0, faceMouthColor: '#7a2c22'}},
      {id: 'snowman', name: 'Snowman', backdrop: 'none', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#f2f7fc', faceEdge: 26, faceEdgeColor: '#b4cbe0', faceEyeWidth: 12, faceEyeHeight: 13, faceEyeSpacing: 36, faceEyeY: -26, faceEyeColor: '#191c22', faceShine: 4, faceCheek: 12, faceCheekColor: '#ffb9c0', faceNose: 3, faceNoseSize: 13, faceNoseY: 4, faceNoseColor: '#f08a24', faceMouth: 6, faceMouthWidth: 42, faceMouthY: 42, faceMouthCurve: 22, faceMouthThickness: 10, faceMouthColor: '#191c22', snowCount: 18, snowColor: '#9fc4e6', snowSize: 3, snowSpeed: 26}},
    ] },
  ];

  // ---------------------------------------------------------------------------
  // Emotions. symbol: 1 "><", 2 heart, 3 star, 4 X, 5 spiral (replaces the eye).
  // Expression emotions blend lid/pupil/gaze targets; null = keep design value.
  // ---------------------------------------------------------------------------
  const EMOTION_DEFAULTS = {
    symbol: 0, lidUpper: null, lidLower: null, lidTilt: null, lidUpperArch: null, lidLowerArch: null,
    pupilScale: 1, irisScale: 1, gazeX: 0, gazeY: 0, speedScale: 1, pauseScale: 1, rangeScale: 1,
    jitter: 0, droop: 0, asymmetry: 0, mood: 0, mouthOpen: 0, scan: 0, tears: 0, blush: 0, wink: 0,
    noBlink: 0, blinkIntervalScale: 1,
  };
  const EMOTIONS = [
    { id: 'joy', name: 'Joy > <', symbol: 1 },
    { id: 'love', name: 'In love', symbol: 2 },
    { id: 'starstruck', name: 'Starstruck', symbol: 3 },
    { id: 'ko', name: 'K.O.', symbol: 4 },
    { id: 'dizzy', name: 'Dizzy', symbol: 5 },
    { id: 'cheerful', name: 'Cheerful', mood: 0.9, lidLower: 0.62, lidLowerArch: -85, lidUpper: 0.04, pupilScale: 1.12, gazeY: -6 },
    { id: 'wink', name: 'Wink', mood: 0.7, lidLower: 0.55, lidLowerArch: -80, wink: 1 },
    { id: 'sad', name: 'Sad', mood: -1, lidTilt: -40, lidUpper: 0.6, lidLower: 0.2, pupilScale: 1.2, gazeY: 14, speedScale: 0.4, pauseScale: 2.2, rangeScale: 0.5 },
    { id: 'crying', name: 'Crying', mood: -1, mouthOpen: 0.35, lidTilt: -44, lidUpper: 0.64, lidLower: 0.3, pupilScale: 1.25, gazeY: 16, speedScale: 0.35, pauseScale: 2.5, rangeScale: 0.4, tears: 1 },
    { id: 'angry', name: 'Angry', mood: -0.8, lidTilt: 50, lidUpper: 0.66, lidLower: 0.3, pupilScale: 0.7, speedScale: 1.6, pauseScale: 0.5 },
    { id: 'scared', name: 'Scared', mouthOpen: 1, lidUpper: 0, lidLower: 0, pupilScale: 0.45, irisScale: 0.82, jitter: 1.5, noBlink: 1, speedScale: 2, pauseScale: 0.3 },
    { id: 'excited', name: 'Excited', mood: 0.6, mouthOpen: 0.6, pupilScale: 1.35, speedScale: 2.6, pauseScale: 0.22, rangeScale: 1.2, jitter: 1.2, blinkIntervalScale: 0.35 },
    { id: 'tired', name: 'Tired', mood: -0.2, lidUpper: 0.68, lidLower: 0.25, gazeY: 10, speedScale: 0.3, pauseScale: 2.5, rangeScale: 0.4, droop: 0.3 },
    { id: 'suspicious', name: 'Suspicious', mood: -0.4, lidUpper: 0.66, lidLower: 0.62, lidTilt: 12, pupilScale: 0.85, scan: 1 },
    { id: 'curious', name: 'Curious', mood: 0.3, lidUpper: 0, asymmetry: 0.62, pupilScale: 1.2, gazeY: -12, speedScale: 1.3 },
    { id: 'shy', name: 'Shy', mood: 0.3, lidUpper: 0.45, pupilScale: 1.15, gazeX: -24, gazeY: 18, speedScale: 0.6, pauseScale: 1.6, rangeScale: 0.3, blush: 1 },
  ].map((e) => Object.assign({}, EMOTION_DEFAULTS, e));

  // ---------------------------------------------------------------------------
  // Classic styles (the original 60 ESPHome Eyes Engine styles). Each one is a
  // small set of overrides on top of the defaults; "iris" is expanded into the
  // matching iris / strand / limbus colours by tintValues().
  // ---------------------------------------------------------------------------
  const DARK = '#05070c';
  const SLIT = (w, size) => ({ pupilShape: 1, pupilSlitWidth: w, pupilSize: size });
  const CLASSIC = [
    ['defaultEye', 'Default', {}],
    ['animeEye', 'Anime', { iris: '#50a0dc', irisSize: 94, pupilSize: 40, shineLarge: 22, shineMedium: 10 }],
    ['catEye', 'Cat', { iris: '#c88c3c', ...SLIT(28, 62) }],
    ['doeEye', 'Doe', { iris: '#b47850', irisSize: 86, shineLarge: 20, lidLowerArch: 50 }],
    ['doomEye', 'Doom', { iris: '#b41414', pupilColor: '#ffc800' }],
    ['doomSpiral', 'Doom Spiral', { iris: '#a028b4', irisPattern: 1, pupilSpin: 60, pupilSize: 20 }],
    ['dragonEye', 'Dragon', { iris: '#28b43c', irisSize: 88, strandCount: 30, ...SLIT(22, 70) }],
    ['goatEye', 'Goat', { iris: '#c8b43c', pupilShape: 4, pupilSlitWidth: 40, pupilSize: 50 }],
    ['snakeEye', 'Snake', { iris: '#28a028', irisSize: 64, ...SLIT(18, 52) }],
    ['robotEye', 'Robot', { iris: '#00c8ff', scleraColor: '#0b1622', scleraShadow: 0, lidColor: '#2a3036', pupilShape: 3, pupilSize: 30, pupilColor: '#00141c', pupilGlow: 8, pupilGlowColor: '#9ffcff', strandCount: 24 }],
    ['scannerEye', 'Scanner', { iris: '#00b4ff', scleraColor: '#0b1622', scleraShadow: 0, lidColor: '#2a3036', pupilShape: 3, pupilSize: 26, pupilGlow: 10, pupilGlowColor: '#9ffcff', lidUpper: 40, lidLower: 40, lidUpperArch: 0, lidLowerArch: 0, emotionMode: 1, weightSuspicious: 10, emotionPauseMin: 3, emotionPauseMax: 8 }],
    ['flamingEye', 'Flaming', { iris: '#ff5000', scleraColor: '#1a0500', scleraShadow: 0, pupilGlow: 18, pupilGlowColor: '#ffd000', veinCount: 12, veinColor: '#ff8000' }],
    ['skullEye', 'Skull', { iris: '#c8c8c8', scleraColor: '#1c1c1e', scleraShadow: 0, pupilColor: '#000000' }],
    ['terminatorEye', 'Terminator', { iris: '#c81414', scleraColor: '#202020', pupilColor: '#ff0000', pupilGlow: 10, pupilGlowColor: '#ff3020' }],
    ['minionEye', 'Minion', { iris: '#2828c8', irisSize: 100, rim: 14, lidColor: '#8a8a90' }],
    ['cyberEye', 'Cyber', { iris: '#00b4ff', scleraColor: DARK, scleraShadow: 0, pupilGlow: 14, pupilGlowColor: '#00e5ff', strandCount: 30 }],
    ['pumpkinEye', 'Pumpkin', { iris: '#dc6414', scleraColor: '#281400', scleraShadow: 0, pupilGlow: 6, pupilGlowColor: '#ffb000' }],
    ['spiralEye', 'Spiral', { iris: '#a028b4', irisPattern: 1, pupilSpin: 90, pupilSize: 16 }],
    ['heartEye', 'Heart', { iris: '#dc2850', pupilShape: 2, pupilSize: 52, pupilColor: '#5a0010' }],
    ['noScleraEye', 'No Sclera', { iris: '#141414', scleraColor: DARK, scleraShadow: 0, irisSize: 110 }],
    ['flatEye', 'Flat', { iris: '#1e1e1e', scleraColor: DARK, scleraShadow: 0, irisSize: 96, strandCount: 0, limbusWidth: 0, shineSmall: 0 }],
    ['glossyEye', 'Glossy', { iris: '#2878c8', irisGradient: 1, shineLarge: 24, shineMedium: 11, shineSmall: 6, pupilGlow: 6 }],
    ['frogEye', 'Frog', { iris: '#28b428', irisSize: 100, pupilShape: 4, pupilSlitWidth: 55 }],
    ['owlEye', 'Owl', { iris: '#c8a028', irisSize: 92, pupilSize: 52, limbusWidth: 8 }],
    ['hypnoEye', 'Hypno', { iris: '#a028b4', irisPattern: 1, pupilSpin: -120, pupilSize: 10 }],
    ['pulseEye', 'Pulse', { iris: '#b43cc8', breathing: 30, breathingPeriod: 1200 }],
    ['angryEye', 'Angry', { iris: '#c82828', lidTilt: 50, lidUpper: 38, ...SLIT(30, 44) }],
    ['annoyedEye', 'Annoyed', { iris: '#b45028', lidUpper: 30, lidLower: 10 }],
    ['happyEye', 'Happy', { iris: '#50c864', lidLower: 25, lidLowerArch: 0 }],
    ['loveEye', 'Love', { iris: '#dc2850', pupilShape: 2, pupilSize: 56 }],
    ['sadEye', 'Sad', { iris: '#5064b4', lidTilt: -40, lidUpper: 28 }],
    ['sleepyEye', 'Sleepy', { iris: '#78788c', lidUpper: 52, lidLower: 10 }],
    ['winkEye', 'Wink', { emotionMode: 1, weightWink: 10, emotionPauseMin: 2, emotionPauseMax: 5 }],
    ['aweEye', 'Awe', { irisSize: 100, shineLarge: 22, shineSmall: 8 }],
    ['dazedEye', 'Dazed', { iris: '#8c64b4', irisPattern: 1, pupilSpin: 40, lidUpper: 10 }],
    ['furiousEye', 'Furious', { iris: '#dc1e1e', lidTilt: 60, lidUpper: 48, redness: 30, veinCount: 8, ...SLIT(26, 44) }],
    ['gleeEye', 'Glee', { iris: '#ffb428', lidLower: 20, shineSmall: 8 }],
    ['scaredEye', 'Scared', { irisSize: 104, pupilSize: 22 }],
    ['squintEye', 'Squint', { iris: '#a0783c', lidUpper: 45, lidLower: 30 }],
    ['starstruckEye', 'Starstruck', { iris: '#dcc8ff', irisSize: 92, pupilShape: 6, pupilColor: '#ffd23a' }],
    ['surprisedEye', 'Surprised', { irisSize: 102, pupilSize: 24 }],
    ['suspiciousEye', 'Suspicious', { iris: '#645088', lidUpper: 40, lidLower: 20, lidTilt: 12 }],
    ['worriedEye', 'Worried', { iris: '#648cb4', lidTilt: -30, lidUpper: 26 }],
    ['homerEye', 'Homer', { iris: '#141414', scleraColor: '#ffdc64', irisSize: 44, pupilSize: 20, strandCount: 0 }],
    ['kennyEye', 'Kenny', { iris: '#1e1e1e', scleraColor: DARK, scleraShadow: 0, irisSize: 60, lidColor: '#f08a24' }],
    ['vaderEye', 'Vader', { iris: '#280000', scleraColor: DARK, scleraShadow: 0, pupilColor: '#ff0000', pupilGlow: 10, pupilGlowColor: '#ff2000' }],
    ['shrekEye', 'Shrek', { iris: '#508c28', scleraColor: '#b4dc50', irisSize: 88 }],
    ['wallEEye', 'Wall-E', { iris: '#3c64b4', scleraColor: '#3a3f46', scleraShadow: 0, irisSize: 96, rim: 18, lidColor: '#8a8a8a', shineLarge: 20 }],
    ['grinchEye', 'Grinch', { iris: '#28b428', scleraColor: '#143c14', lidUpper: 45, lidTilt: 40 }],
    ['lanternEye', 'Lantern', { iris: '#ff8c14', scleraColor: DARK, scleraShadow: 0, pupilGlow: 20, pupilGlowColor: '#ffd040' }],
    ['fishEye', 'Fish', { iris: '#50a0c8', irisSize: 72, lidUpper: 25 }],
    ['fuzzEye', 'Fuzz', { iris: '#a0a0a0', shineSmall: 8, strandCount: 40 }],
    ['naugaEye', 'Nauga', { iris: '#c85028', irisSize: 56 }],
    ['newtEye', 'Newt', { iris: '#3cb450', irisSize: 68, ...SLIT(24, 48) }],
    ['reflectEye', 'Reflect', { iris: '#b4c8dc', shineArcWidth: 10, pupilGlow: 6, shineSmall: 8 }],
    ['spikeEye', 'Spike', { iris: '#c82828', scleraColor: DARK, scleraShadow: 0, pupilShape: 6, pupilSpin: 30 }],
    ['toonEye', 'Toon', { iris: '#2850c8', irisSize: 88, limbusWidth: 10, limbusColor: '#000000', strandCount: 0 }],
    ['bigBlue', 'Big Blue', { iris: '#2850dc', irisSize: 112 }],
    ['m4Hazel', 'M4 Hazel', { iris: '#b48c3c', irisSize: 84, shineSmall: 6 }],
    ['rainbowEye', 'Rainbow', { irisPattern: 1, irisOuterColor: '#ff40c0', irisInnerColor: '#40c0ff', pupilSpin: 45 }],
  ];

  // Colour select (legacy "color:" option). "preset" keeps the design's colours.
  const COLORS = [
    ['preset', null], ['brown', '#966428'], ['blue', '#2850b4'], ['green', '#28a03c'], ['hazel', '#b48c3c'],
    ['red', '#c82828'], ['yellow', '#dcc828'], ['purple', '#a028b4'], ['cyan', '#00b4c8'], ['white', '#dcdcdc'],
    ['black', '#1e1e1e'], ['orange', '#dc6414'],
  ];
  const MOTIONS = ['wander', 'static', 'blink_only', 'look_left', 'look_right', 'look_up', 'look_down',
    'crazy', 'slow_drift', 'orbit', 'pulse', 'manual'];

  const hexToRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const rgbToHex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  // Derives a full iris colour set from one base colour (shared with C++ EyeDesign::tint).
  function tintValues(hex) {
    const c = hexToRgb(hex);
    const lift = (t) => c.map((v) => v + (255 - v) * t);
    return {
      irisOuterColor: rgbToHex(c.map((v) => v * 0.45)),
      irisInnerColor: rgbToHex(lift(0.15)),
      strandColor: rgbToHex(lift(0.45)),
      limbusColor: rgbToHex(c.map((v) => v * 0.2)),
    };
  }
  const classicPresets = CLASSIC.map(([id, name, o]) => {
    const { iris, ...rest } = o;
    const values = Object.assign(iris ? tintValues(iris) : {}, rest);
    return { id, name, backdrop: 'none', classic: true, values };
  });

  // ---------------------------------------------------------------------------
  // Stage backdrops for the builder preview (viewBox 0 0 600 440). The two
  // round displays sit at (195,200) and (405,200).
  // ---------------------------------------------------------------------------
  const BACKDROPS = {
    none: { name: 'Eyes only', svg: '' },
    panda: { name: 'Panda', svg: '<circle cx="110" cy="80" r="66" fill="#1b1b1b"/><circle cx="490" cy="80" r="66" fill="#1b1b1b"/><ellipse cx="300" cy="240" rx="270" ry="196" fill="#f4f2ec"/><ellipse cx="190" cy="210" rx="118" ry="126" fill="#1b1b1b"/><ellipse cx="410" cy="210" rx="118" ry="126" fill="#1b1b1b"/><ellipse cx="300" cy="340" rx="36" ry="22" fill="#1b1b1b"/>' },
    pony: { name: 'Pony', svg: '<path d="M120 60 L170 150 L90 150Z M480 60 L430 150 L510 150Z" fill="#c98b52"/><ellipse cx="300" cy="230" rx="250" ry="190" fill="#d9a066"/><path d="M230 30 Q300 -10 370 30 Q340 110 300 120 Q260 110 230 30Z" fill="#6b3b1e"/><ellipse cx="300" cy="370" rx="120" ry="60" fill="#e8c09a"/><ellipse cx="260" cy="370" rx="12" ry="8" fill="#5a3a22"/><ellipse cx="340" cy="370" rx="12" ry="8" fill="#5a3a22"/>' },
    highland_cow: { name: 'Highland Cow', svg: '<path d="M40 110 Q10 40 90 70 L150 120Z M560 110 Q590 40 510 70 L450 120Z" fill="#e8dcc0"/><ellipse cx="300" cy="235" rx="255" ry="195" fill="#b8642c"/><path d="M150 90 Q300 0 450 90 Q420 170 300 150 Q180 170 150 90Z" fill="#d08040"/><ellipse cx="300" cy="370" rx="130" ry="62" fill="#e0a878"/><ellipse cx="255" cy="370" rx="14" ry="9" fill="#5a2a14"/><ellipse cx="345" cy="370" rx="14" ry="9" fill="#5a2a14"/>' },
    cat: { name: 'Cat', svg: '<path d="M70 40 L190 120 L80 190Z M530 40 L410 120 L520 190Z" fill="#7a7f86"/><ellipse cx="300" cy="240" rx="265" ry="190" fill="#8c9198"/><path d="M285 330 L315 330 L300 348Z" fill="#f2a0aa"/><path d="M200 350 L60 330 M200 362 L60 372 M400 350 L540 330 M400 362 L540 372" stroke="#e8e8e8" stroke-width="4"/>' },
    owl: { name: 'Owl', svg: '<path d="M80 50 L170 110 L100 140Z M520 50 L430 110 L500 140Z" fill="#6e4a2a"/><ellipse cx="300" cy="235" rx="260" ry="195" fill="#8a603a"/><circle cx="195" cy="200" r="122" fill="#d8bf98"/><circle cx="405" cy="200" r="122" fill="#d8bf98"/><path d="M285 300 L315 300 L300 345Z" fill="#e0a020"/>' },
    teddy: { name: 'Teddy', svg: '<circle cx="105" cy="85" r="70" fill="#9a6a40"/><circle cx="105" cy="85" r="38" fill="#c89a70"/><circle cx="495" cy="85" r="70" fill="#9a6a40"/><circle cx="495" cy="85" r="38" fill="#c89a70"/><ellipse cx="300" cy="240" rx="262" ry="192" fill="#a87448"/><ellipse cx="300" cy="350" rx="95" ry="62" fill="#d4aa80"/><ellipse cx="300" cy="328" rx="30" ry="20" fill="#3a2414"/>' },
    frog: { name: 'Frog', svg: '<ellipse cx="300" cy="270" rx="280" ry="160" fill="#4c9a3a"/><circle cx="195" cy="185" r="122" fill="#5cb048"/><circle cx="405" cy="185" r="122" fill="#5cb048"/><path d="M160 360 Q300 420 440 360" stroke="#24501c" stroke-width="8" fill="none"/>' },
    robot: { name: 'Robot', svg: '<rect x="290" y="0" width="20" height="40" fill="#7a828c"/><circle cx="300" cy="10" r="14" fill="#ff4040"/><rect x="40" y="40" width="520" height="380" rx="40" fill="#8a929c"/><rect x="70" y="80" width="460" height="250" rx="26" fill="#2a3036"/><rect x="200" y="350" width="200" height="40" rx="8" fill="#2a3036"/><path d="M230 350 V390 M270 350 V390 M310 350 V390 M350 350 V390" stroke="#8a929c" stroke-width="6"/>' },
    alien: { name: 'Alien', svg: '<path d="M300 20 C520 20 580 150 540 250 C500 350 380 430 300 430 C220 430 100 350 60 250 C20 150 80 20 300 20Z" fill="#7fc86a"/><path d="M270 380 Q300 392 330 380" stroke="#2c5a22" stroke-width="6" fill="none"/>' },
    monster: { name: 'Monster', svg: '<path d="M90 60 L130 0 L170 70Z M430 70 L470 0 L510 60Z" fill="#e8e0c0"/><rect x="30" y="40" width="540" height="390" rx="90" fill="#6a4ca0"/><path d="M150 340 Q300 410 450 340 L430 370 L400 345 L370 380 L340 350 L300 385 L260 350 L230 380 L200 345 L170 370Z" fill="#2a1840"/>' },
    skeleton: { name: 'Skeleton', svg: '<path d="M300 10 C500 10 570 130 560 230 C550 310 480 340 460 380 L140 380 C120 340 50 310 40 230 C30 130 100 10 300 10Z" fill="#ece8dc"/><path d="M280 300 L300 270 L320 300Z" fill="#1a1a1a"/><rect x="200" y="380" width="200" height="50" rx="10" fill="#ece8dc"/><path d="M240 380 V430 M280 380 V430 M320 380 V430 M360 380 V430" stroke="#1a1a1a" stroke-width="5"/>' },
    pumpkin: { name: 'Pumpkin', svg: '<path d="M285 10 Q300 0 320 10 L315 60 L290 60Z" fill="#4a7a2a"/><ellipse cx="300" cy="245" rx="285" ry="190" fill="#e8761c"/><path d="M300 60 Q240 245 300 430 M300 60 Q360 245 300 430 M300 60 Q130 245 180 420 M300 60 Q470 245 420 420" stroke="#c45a10" stroke-width="6" fill="none"/><path d="M180 340 L220 360 L250 340 L300 370 L350 340 L380 360 L420 340 Q300 430 180 340Z" fill="#3a1a04"/>' },
    vampire: { name: 'Vampire', svg: '<path d="M0 0 L600 0 L600 440 L520 440 Q560 200 300 40 Q40 200 80 440 L0 440Z" fill="#3a0a1a"/><ellipse cx="300" cy="245" rx="230" ry="190" fill="#dcd6e6"/><path d="M200 40 Q300 110 400 40 Q300 0 200 40Z" fill="#14141c"/><path d="M240 360 Q300 385 360 360 L350 375 L340 395 L330 372 L270 372 L260 395 L250 375Z" fill="#7a1020"/>' },
    ghost: { name: 'Ghost', svg: '<path d="M300 10 C480 10 560 130 560 250 L560 430 L510 390 L460 430 L410 390 L360 430 L300 390 L240 430 L190 390 L140 430 L90 390 L40 430 L40 250 C40 130 120 10 300 10Z" fill="#f2f4f8"/><ellipse cx="300" cy="350" rx="34" ry="44" fill="#1a1c22"/>' },
    witch: { name: 'Witch', svg: '<path d="M300 -40 L420 110 L180 110Z" fill="#1c1c24"/><rect x="60" y="100" width="480" height="26" rx="13" fill="#1c1c24"/><ellipse cx="300" cy="270" rx="245" ry="170" fill="#7aa05a"/><path d="M300 240 L345 330 L300 320Z" fill="#5a8040"/><path d="M230 370 Q300 350 370 370" stroke="#2a3a1a" stroke-width="7" fill="none"/>' },
    ghostface: { name: 'Ghost Face hood', svg: '<path d="M300 0 C520 0 600 160 600 440 L0 440 C0 160 80 0 300 0Z" fill="#141416"/><ellipse cx="300" cy="230" rx="170" ry="210" fill="#060607"/>' },
  };

  // ---------------------------------------------------------------------------
  // Derived tables and helpers
  // ---------------------------------------------------------------------------
  const PARAMS = [];
  SCHEMA.forEach((sec) => sec.items.forEach((it) => { if (it.k) PARAMS.push(Object.assign({ section: sec.id }, it)); }));
  const PARAM_BY_KEY = {};
  PARAMS.forEach((p) => { PARAM_BY_KEY[p.k] = p; });
  const DEFAULTS = {};
  PARAMS.forEach((p) => { DEFAULTS[p.k] = p.d; });

  const GROUPS = RICH_GROUPS.concat([{ id: 'classic', name: 'Classic styles', presets: classicPresets }]);
  const PRESETS = [];
  GROUPS.forEach((g) => g.presets.forEach((p) => PRESETS.push(Object.assign({ group: g.id }, p))));
  const PRESET_BY_ID = {};
  PRESETS.forEach((p) => { PRESET_BY_ID[p.id] = p; });

  // camelCase parameter key -> snake_case name used in YAML and C++.
  const snake = (k) => k.replace(/[A-Z]/g, (m) => '_' + m.toLowerCase());

  /** Full design (every parameter) for a preset id, optionally with overrides. */
  function design(id, overrides) {
    const p = PRESET_BY_ID[id] || PRESET_BY_ID.defaultEye;
    return Object.assign({}, DEFAULTS, p.values, overrides || {});
  }

  return {
    SCHEMA, PARAMS, PARAM_BY_KEY, DEFAULTS, EMOTIONS, EMOTION_DEFAULTS, GROUPS, PRESETS, PRESET_BY_ID,
    COLORS, MOTIONS, BACKDROPS, tintValues, hexToRgb, rgbToHex, design, snake,
  };
});
