/*
 * ESPHome Eyes Engine - design schema, presets and emotions.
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
      {k: 'faceColor', t: 'color', l: 'Face colour', d: '#f6e6cd'},
      {k: 'faceEdge', t: 'range', l: 'Edge width', min: 0, max: 60, u: 'px', d: 14},
      {k: 'faceEdgeColor', t: 'color', l: 'Edge colour', d: '#deba8b'},
      {k: 'faceMarking', t: 'select', l: 'Markings', opts: ['None', 'Whisker lines', 'Stitches', 'Cracks'], d: 0},
      {k: 'faceMarkingColor', t: 'color', l: 'Marking colour', d: '#5a4431'},
      {k: 'faceCheek', t: 'range', l: 'Cheeks', min: 0, max: 26, u: 'px', d: 0},
      {k: 'faceCheekColor', t: 'color', l: 'Cheek colour', d: '#ff9dac'},
    ] },
    { id: 'faceEyes', name: 'Face eyes', scope: 'face', open: true, items: [
      {k: 'faceEyeShape', t: 'select', l: 'Eye shape', opts: ['Oval', 'Teardrop', 'Triangle', 'Square', 'Half moon'], d: 0},
      {k: 'faceEyeWidth', t: 'range', l: 'Eye width', min: 4, max: 56, u: 'px', d: 20},
      {k: 'faceEyeHeight', t: 'range', l: 'Eye height', min: 4, max: 70, u: 'px', d: 26},
      {k: 'faceEyeSpacing', t: 'range', l: 'Eye spacing', min: 14, max: 80, u: 'px', d: 42},
      {k: 'faceEyeY', t: 'range', l: 'Eye position up/down', min: -60, max: 50, u: 'px', d: -14},
      {k: 'faceEyeTilt', t: 'range', l: 'Eye tilt', min: -60, max: 60, u: '°', d: 0},
      {k: 'faceEyeColor', t: 'color', l: 'Eye colour', d: '#201008'},
      {k: 'faceGlow', t: 'range', l: 'Eye glow', min: 0, max: 30, u: 'px', d: 0},
      {k: 'faceGlowColor', t: 'color', l: 'Glow colour', d: '#4adaff'},
      {sub: 'Pupil'},
      {k: 'facePupil', t: 'range', l: 'Pupil size', min: 0, max: 40, u: 'px', hint: '0 = off', d: 0},
      {k: 'facePupilColor', t: 'color', l: 'Pupil colour', d: '#080808'},
      {k: 'faceGlint', t: 'range', l: 'Highlight size', min: 0, max: 16, u: 'px', d: 7},
      {k: 'faceGlintColor', t: 'color', l: 'Highlight colour', d: '#ffffff'},
      {sub: 'Brows'},
      {k: 'faceBrow', t: 'range', l: 'Brow thickness', min: 0, max: 16, u: 'px', hint: '0 = off', d: 0},
      {k: 'faceBrowGap', t: 'range', l: 'Brow gap', min: 0, max: 40, u: 'px', d: 12},
      {k: 'faceBrowTilt', t: 'range', l: 'Brow tilt', min: -24, max: 24, u: 'px', hint: '− sad · + cross', d: 0},
      {k: 'faceBrowColor', t: 'color', l: 'Brow colour', d: '#392410'},
    ] },
    { id: 'faceMouth', name: 'Nose & mouth', scope: 'face', open: true, items: [
      {k: 'faceNose', t: 'select', l: 'Nose', opts: ['None', 'Triangle down', 'Triangle up', 'Carrot', 'Oval', 'Beak', 'Button'], d: 0},
      {k: 'faceNoseSize', t: 'range', l: 'Nose size', min: 3, max: 30, u: 'px', d: 9},
      {k: 'faceNoseY', t: 'range', l: 'Nose position up/down', min: -40, max: 60, u: 'px', d: 20},
      {k: 'faceNoseColor', t: 'color', l: 'Nose colour', d: '#392410'},
      {sub: 'Mouth'},
      {k: 'faceMouth', t: 'select', l: 'Mouth', opts: ['None', 'Line', 'Open', 'Zigzag', 'Stitched', 'Grin', 'Dots', 'Cat W', 'Pixel', 'Grille'], d: 1},
      {k: 'faceMouthWidth', t: 'range', l: 'Mouth width', min: 4, max: 80, u: 'px', d: 26},
      {k: 'faceMouthHeight', t: 'range', l: 'Mouth height', min: 2, max: 50, u: 'px', d: 16},
      {k: 'faceMouthY', t: 'range', l: 'Mouth position', min: 0, max: 95, u: 'px', d: 46},
      {k: 'faceMouthCurve', t: 'range', l: 'Smile', min: -40, max: 40, u: 'px', d: 10},
      {k: 'faceMouthThickness', t: 'range', l: 'Line thickness', min: 2, max: 16, u: 'px', d: 5},
      {k: 'faceTeeth', t: 'range', l: 'Teeth / grille bars', min: 0, max: 8, d: 0},
      {k: 'faceMouthColor', t: 'color', l: 'Mouth colour', d: '#392410'},
    ] },
    { id: 'faceExtras', name: 'Ears, hair & extras', scope: 'face', open: false, items: [
      {k: 'faceEars', t: 'select', l: 'Ears', opts: ['None', 'Pointed', 'Round', 'Tall', 'Floppy', 'Horns', 'Tufts'], d: 0},
      {k: 'faceEarSize', t: 'range', l: 'Ear size', min: 10, max: 60, u: 'px', d: 30},
      {k: 'faceEarColor', t: 'color', l: 'Ear colour', d: '#bd7929'},
      {k: 'faceEarInner', t: 'color', l: 'Inner ear colour', d: '#ffb29c'},
      {k: 'faceHair', t: 'select', l: 'Hair', opts: ['None', 'Widow\'s peak', 'Fringe'], d: 0},
      {k: 'faceHairDepth', t: 'range', l: 'Hair depth', min: 10, max: 80, u: 'px', d: 34},
      {k: 'faceHairColor', t: 'color', l: 'Hair colour', d: '#211c18'},
      {sub: 'Patches & muzzle'},
      {k: 'facePatch', t: 'range', l: 'Eye patches', min: 0, max: 50, u: 'px', hint: '0 = off', d: 0},
      {k: 'facePatchColor', t: 'color', l: 'Patch colour', d: '#202020'},
      {k: 'faceMuzzle', t: 'range', l: 'Muzzle', min: 0, max: 70, u: 'px', hint: '0 = off', d: 0},
      {k: 'faceMuzzleColor', t: 'color', l: 'Muzzle colour', d: '#fff3e6'},
      {k: 'faceSpots', t: 'range', l: 'Spots / freckles', min: 0, max: 12, d: 0},
      {k: 'faceSpotColor', t: 'color', l: 'Spot colour', d: '#398a29'},
      {sub: 'Teeth & tongue'},
      {k: 'faceFangs', t: 'select', l: 'Fangs', opts: ['None', 'Fangs', 'Buck teeth', 'Tusks'], d: 0},
      {k: 'faceFangSize', t: 'range', l: 'Fang size', min: 3, max: 20, u: 'px', d: 8},
      {k: 'faceFangColor', t: 'color', l: 'Fang colour', d: '#ffffff'},
      {k: 'faceTongue', t: 'range', l: 'Tongue', min: 0, max: 30, u: 'px', hint: '0 = off', d: 0},
      {k: 'faceTongueColor', t: 'color', l: 'Tongue colour', d: '#ff6d8c'},
      {sub: 'Creature & tech'},
      {k: 'faceGills', t: 'range', l: 'Gills', min: 0, max: 40, u: 'px', hint: '0 = off', d: 0},
      {k: 'faceGillColor', t: 'color', l: 'Gill colour', d: '#ff7da5'},
      {k: 'faceVisor', t: 'range', l: 'Visor band', min: 0, max: 80, u: 'px', hint: '0 = off', d: 0},
      {k: 'faceVisorColor', t: 'color', l: 'Visor colour', d: '#101421'},
      {k: 'faceRivets', t: 'range', l: 'Rivets', min: 0, max: 16, d: 0},
      {k: 'faceRivetColor', t: 'color', l: 'Rivet colour', d: '#deb263'},
      {k: 'faceScanlines', t: 'range', l: 'Scanlines', min: 0, max: 6, u: 'px', hint: 'gap, 0 = off', d: 0},
      {k: 'faceScanColor', t: 'color', l: 'Scanline colour', d: '#003000'},
    ] },
    { id: 'mask', name: 'Hood mask', scope: 'face', open: false, items: [
      {k: 'maskStyle', t: 'select', l: 'Face type', opts: ['Built face', 'Hood mask'], d: 0},
      {k: 'maskAnim', t: 'select', l: 'Mask animation', opts: ['Off', 'On'], d: 1},
      {k: 'maskMouth', t: 'select', l: 'Mouth animation', opts: ['Off', 'Pulse (4 s)', 'Silent scream'], d: 2},
      {k: 'maskOffsetY', t: 'range', l: 'Mask offset up/down', min: -40, max: 40, u: 'px', d: -10},
    ] },
    { id: 'eyeball', name: 'Eyeball', scope: 'eyes', open: false, items: [
      {k: 'scleraColor', t: 'color', l: 'Sclera colour', d: '#f6f2ee'},
      {k: 'scleraShadow', t: 'range', l: 'Edge shadow', min: 0, max: 40, u: 'px', d: 14},
      {k: 'eyeRim', t: 'range', l: 'Eye rim', min: 0, max: 30, u: 'px', hint: 'drawn in lid colour', d: 0},
      {k: 'bloodshot', t: 'range', l: 'Redness', min: 0, max: 100, u: '%', d: 0},
      {k: 'lidColor', t: 'color', l: 'Lid / surround colour', d: '#080808'},
      {sub: 'Veins'},
      {k: 'veinCount', t: 'range', l: 'Vein count', min: 0, max: 40, d: 0},
      {k: 'veinColor', t: 'color', l: 'Vein colour', d: '#b41018'},
      {k: 'veinLength', t: 'range', l: 'Vein length', min: 10, max: 100, u: '%', d: 60},
      {k: 'veinBranching', t: 'range', l: 'Branching', min: 0, max: 100, u: '%', d: 40},
      {k: 'veinThickness', t: 'range', l: 'Vein width', min: 1, max: 2, u: 'px', d: 1},
      {k: 'veinPattern', t: 'range', l: 'Vein pattern seed', min: 1, max: 99, d: 7},
    ] },
    { id: 'iris', name: 'Iris', scope: 'eyes', open: true, items: [
      {k: 'irisSize', t: 'range', l: 'Iris size', min: 20, max: 118, u: 'px', d: 80},
      {k: 'irisGradient', t: 'select', l: 'Gradient', opts: ['Radial (outer → inner)', 'Vertical (top → bottom)'], d: 0},
      {k: 'irisFixed', t: 'select', l: 'Iris movement', opts: ['Moves with gaze', 'Fixed, only pupil moves'], d: 0},
      {k: 'irisOutline', t: 'select', l: 'Iris shape', opts: ['Circle', 'Rounded triangle', 'Oval (upright)', 'Heart'], d: 0},
      {k: 'irisFill', t: 'select', l: 'Iris pattern', opts: ['Normal', 'Swirl (candy cane)'], d: 0},
      {k: 'irisOvalWidth', t: 'range', l: 'Oval width', min: 30, max: 100, u: '%', d: 65},
      {k: 'irisTriangleRotate', t: 'range', l: 'Triangle rotation', min: -60, max: 60, u: '°', d: 0},
      {k: 'irisOffsetX', t: 'range', l: 'Offset towards nose', min: -60, max: 60, u: 'px', d: 0},
      {k: 'irisOffsetY', t: 'range', l: 'Offset up/down', min: -60, max: 60, u: 'px', d: 0},
      {k: 'irisOuterColor', t: 'color', l: 'Outer / top colour', d: '#392010'},
      {k: 'irisInnerColor', t: 'color', l: 'Inner / bottom colour', d: '#8b5929'},
      {k: 'limbusWidth', t: 'range', l: 'Limbus ring', min: 0, max: 14, u: 'px', d: 4},
      {k: 'limbusColor', t: 'color', l: 'Limbus colour', d: '#181008'},
      {k: 'strandCount', t: 'range', l: 'Radial strands', min: 0, max: 60, d: 20},
      {k: 'strandColor', t: 'color', l: 'Strand colour', d: '#ac7139'},
      {k: 'strandLength', t: 'range', l: 'Strand length', min: 10, max: 100, u: '%', d: 70},
    ] },
    { id: 'pupil', name: 'Pupil', scope: 'eyes', open: true, items: [
      {k: 'pupilForm', t: 'select', l: 'Pupil shape', opts: ['Round', 'Cat slit', 'Heart', 'Ring', 'Goat (horizontal)', 'Snowflake', 'Star'], d: 0},
      {k: 'pupilSize', t: 'range', l: 'Pupil size', min: 4, max: 120, u: 'px', d: 44},
      {k: 'pupilSlitWidth', t: 'range', l: 'Slit width', min: 10, max: 100, u: '%', d: 60},
      {k: 'pupilSlitTilt', t: 'range', l: 'Slit tilt', min: -60, max: 60, u: '°', d: 0},
      {k: 'pupilSpin', t: 'range', l: 'Spin', min: -90, max: 90, u: '°/s', hint: 'fillFlake, star, swirl', d: 0},
      {k: 'pupilOffsetX', t: 'range', l: 'Pupil towards nose', min: -60, max: 60, u: 'px', d: 0},
      {k: 'pupilOffsetY', t: 'range', l: 'Pupil up/down', min: -60, max: 60, u: 'px', d: 0},
      {k: 'pupilColor', t: 'color', l: 'Pupil colour', d: '#080800'},
      {k: 'pupilGlow', t: 'range', l: 'Pupil glow', min: 0, max: 40, u: 'px', d: 0},
      {k: 'pupilGlowColor', t: 'color', l: 'Glow colour', d: '#ff3020'},
    ] },
    { id: 'accents', name: 'Accents', scope: 'eyes', open: false, items: [
      {k: 'irisSquash', t: 'range', l: 'Iris height', min: 40, max: 130, u: '%', d: 100},
      {k: 'irisHalo', t: 'range', l: 'Iris halo', min: 0, max: 20, u: 'px', hint: '0 = off', d: 0},
      {k: 'irisHaloColor', t: 'color', l: 'Halo colour', d: '#204063'},
      {k: 'irisHueSpeed', t: 'range', l: 'Colour cycle', min: 0, max: 180, u: '°/s', hint: '0 = off', d: 0},
      {k: 'centreDot', t: 'range', l: 'Centre dot', min: 0, max: 30, u: 'px', hint: '0 = off', d: 0},
      {k: 'centreDotColor', t: 'color', l: 'Dot colour', d: '#ffffff'},
      {sub: 'Rings'},
      {k: 'ringAnchor', t: 'select', l: 'Rings centred on', opts: ['Iris', 'Whole eye'], d: 0},
      {k: 'ringOneSize', t: 'range', l: 'Ring 1 size', min: 0, max: 200, u: '%', hint: '0 = off', d: 0},
      {k: 'ringOneWidth', t: 'range', l: 'Ring 1 width', min: 1, max: 10, u: 'px', d: 2},
      {k: 'ringOneColor', t: 'color', l: 'Ring 1 colour', d: '#00ffff'},
      {k: 'ringTwoSize', t: 'range', l: 'Ring 2 size', min: 0, max: 200, u: '%', hint: '0 = off', d: 0},
      {k: 'ringTwoWidth', t: 'range', l: 'Ring 2 width', min: 1, max: 10, u: 'px', d: 2},
      {k: 'ringTwoColor', t: 'color', l: 'Ring 2 colour', d: '#0082ff'},
      {sub: 'Orbiting dots'},
      {k: 'orbitCount', t: 'range', l: 'Dots', min: 0, max: 16, hint: '0 = off', d: 0},
      {k: 'orbitSize', t: 'range', l: 'Dot size', min: 1, max: 10, u: 'px', d: 3},
      {k: 'orbitDistance', t: 'range', l: 'Distance', min: 60, max: 170, u: '%', d: 110},
      {k: 'orbitSpin', t: 'range', l: 'Spin', min: -180, max: 180, u: '°/s', d: 40},
      {k: 'orbitColor', t: 'color', l: 'Dot colour', d: '#ff7d00'},
      {sub: 'Spiral & scanner'},
      {k: 'spiralDashes', t: 'range', l: 'Spiral dashes', min: 0, max: 24, hint: '0 = off', d: 0},
      {k: 'spiralSpin', t: 'range', l: 'Spiral spin', min: -180, max: 180, u: '°/s', d: 60},
      {k: 'spiralColor', t: 'color', l: 'Spiral colour', d: '#ffffff'},
      {k: 'scanWidth', t: 'range', l: 'Scanner bar', min: 0, max: 6, u: 'px', hint: '0 = off', d: 0},
      {k: 'scanPeriod', t: 'range', l: 'Scanner sweep', min: 400, max: 4000, step: 100, u: 'ms', d: 1400},
      {k: 'scanColor', t: 'color', l: 'Scanner colour', d: '#00ffff'},
    ] },
    { id: 'highlights', name: 'Highlights', scope: 'eyes', open: false, items: [
      {k: 'glintLarge', t: 'range', l: 'Large highlight', min: 0, max: 40, u: 'px', d: 17},
      {k: 'glintMedium', t: 'range', l: 'Medium highlight', min: 0, max: 24, u: 'px', d: 8},
      {k: 'glintSmall', t: 'range', l: 'Small highlight', min: 0, max: 12, u: 'px', d: 4},
      {k: 'glintX', t: 'range', l: 'Highlight X', min: -60, max: 60, u: 'px', d: -24},
      {k: 'glintY', t: 'range', l: 'Highlight Y', min: -60, max: 60, u: 'px', d: -28},
      {k: 'glintColor', t: 'color', l: 'Highlight colour', d: '#ffffff'},
      {k: 'glintMirror', t: 'select', l: 'Mirror', opts: ['Same on both eyes', 'Mirrored left/right'], d: 0},
      {sub: 'Shine arc'},
      {k: 'glintArcWidth', t: 'range', l: 'Shine arc width', min: 0, max: 30, u: 'px', hint: '0 = off', d: 0},
      {k: 'glintArcRadius', t: 'range', l: 'Arc distance', min: 10, max: 110, u: 'px', d: 60},
      {k: 'glintArcStart', t: 'range', l: 'Arc start', min: 0, max: 359, u: '°', d: 200},
      {k: 'glintArcSpan', t: 'range', l: 'Arc length', min: 10, max: 180, u: '°', d: 70},
      {k: 'glintArcColor', t: 'color', l: 'Arc colour', d: '#d5e2ee'},
    ] },
    { id: 'flake', name: 'Snow', scope: 'all', open: false, items: [
      {k: 'flakeCount', t: 'range', l: 'Snowflakes', min: 0, max: 60, d: 0},
      {k: 'flakeColor', t: 'color', l: 'Snow colour', d: '#ffffff'},
      {k: 'flakeSize', t: 'range', l: 'Flake size', min: 1, max: 8, u: 'px', d: 3},
      {k: 'flakeSpeed', t: 'range', l: 'Fall speed', min: 5, max: 120, u: 'px/s', d: 30},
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
      {k: 'weightKnockout', t: 'range', l: 'Knockout', min: 0, max: 10, d: 0},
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
      {k: 'symbolBackground', t: 'color', l: 'Symbol background', d: '#080c18'},
      {k: 'symbolJoyColor', t: 'color', l: 'Joy > < colour', d: '#ffa118'},
      {k: 'symbolHeartColor', t: 'color', l: 'Heart colour', d: '#ff4c8b'},
      {k: 'symbolStarColor', t: 'color', l: 'Star colour', d: '#ffd239'},
      {k: 'symbolKnockoutColor', t: 'color', l: 'K.O. X colour', d: '#f6f2f6'},
      {k: 'symbolDizzyColor', t: 'color', l: 'Spiral colour', d: '#bda5ff'},
      {k: 'tearColor', t: 'color', l: 'Tear colour', d: '#6ac2ff'},
      {k: 'blushColor', t: 'color', l: 'Blush colour', d: '#ff8dac'},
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
    { id: 'critters', name: 'Critters & Cute', kind: 'eyes', presets: [
      {id: 'bamboo_bear', name: 'Bamboo Bear', values: {}},
      {id: 'paddock_pony', name: 'Paddock Pony', values: {lidColor: '#000408', scleraColor: '#000408', scleraShadow: 0, irisSize: 119, irisGradient: 1, irisFixed: 1, irisOuterColor: '#391c08', irisInnerColor: '#c57931', limbusWidth: 3, limbusColor: '#101408', strandCount: 0, pupilForm: 0, pupilSize: 66, pupilColor: '#000408', breathing: 3, glintLarge: 8, glintMedium: 0, glintSmall: 0, glintX: 22, glintY: -24, glintArcWidth: 11, glintArcRadius: 48, glintArcStart: 282, glintArcSpan: 66, glintArcColor: '#c5cee6', lidUpperArch: 30, lidLowerArch: 30, gazeRangeX: 34, gazeRangeY: 26, emotionMode: 1, weightJoy: 5, weightCheerful: 3, weightCurious: 2, weightLove: 1, symbolJoyColor: '#ffb241'}},
      {id: 'shaggy_coo', name: 'Shaggy Coo', values: {lidColor: '#000408', scleraColor: '#000408', scleraShadow: 0, irisSize: 119, irisGradient: 1, irisFixed: 1, irisOuterColor: '#d5f200', irisInnerColor: '#ff8910', limbusWidth: 3, limbusColor: '#101408', strandCount: 0, pupilForm: 0, pupilSize: 66, pupilColor: '#000408', breathing: 3, glintLarge: 8, glintMedium: 0, glintSmall: 0, glintX: 22, glintY: -24, glintArcWidth: 11, glintArcRadius: 48, glintArcStart: 282, glintArcSpan: 66, glintArcColor: '#c5cee6', lidUpperArch: 30, lidLowerArch: 30, gazeRangeX: 34, gazeRangeY: 26, emotionMode: 1, weightJoy: 5, weightCheerful: 3, weightCurious: 2, weightLove: 1}},
      {id: 'lemon_drop', name: 'Lemon Drop', values: {lidColor: '#000408', scleraColor: '#000408', scleraShadow: 0, irisSize: 119, irisGradient: 1, irisFixed: 1, irisOuterColor: '#d5f200', irisInnerColor: '#ff8910', limbusWidth: 3, limbusColor: '#101408', strandCount: 0, pupilForm: 0, pupilSize: 66, pupilColor: '#000408', breathing: 3, glintLarge: 8, glintMedium: 0, glintSmall: 0, glintX: 22, glintY: -24, glintArcWidth: 11, glintArcRadius: 48, glintArcStart: 282, glintArcSpan: 66, glintArcColor: '#c5cee6', lidUpperArch: 30, lidLowerArch: 30, gazeRangeX: 34, gazeRangeY: 26, emotionMode: 1, weightJoy: 5, weightCheerful: 3, weightCurious: 2, weightLove: 1}},
      {id: 'bubblegum', name: 'Bubblegum', values: {lidColor: '#000408', scleraColor: '#000408', scleraShadow: 0, irisSize: 119, irisGradient: 1, irisFixed: 1, irisOuterColor: '#ff79de', irisInnerColor: '#8b5dff', limbusWidth: 3, limbusColor: '#101408', strandCount: 0, pupilForm: 0, pupilSize: 66, pupilColor: '#000408', breathing: 3, glintLarge: 8, glintMedium: 0, glintSmall: 0, glintX: 22, glintY: -24, glintArcWidth: 11, glintArcRadius: 48, glintArcStart: 282, glintArcSpan: 66, glintArcColor: '#c5cee6', lidUpperArch: 30, lidLowerArch: 30, gazeRangeX: 34, gazeRangeY: 26, emotionMode: 1, weightJoy: 5, weightCheerful: 3, weightCurious: 2, weightLove: 1, symbolJoyColor: '#ff79de'}},
      {id: 'lagoon', name: 'Lagoon', values: {lidColor: '#000408', scleraColor: '#000408', scleraShadow: 0, irisSize: 119, irisGradient: 1, irisFixed: 1, irisOuterColor: '#39f2ff', irisInnerColor: '#2979ff', limbusWidth: 3, limbusColor: '#101408', strandCount: 0, pupilForm: 0, pupilSize: 66, pupilColor: '#000408', breathing: 3, glintLarge: 8, glintMedium: 0, glintSmall: 0, glintX: 22, glintY: -24, glintArcWidth: 11, glintArcRadius: 48, glintArcStart: 282, glintArcSpan: 66, glintArcColor: '#c5cee6', lidUpperArch: 30, lidLowerArch: 30, gazeRangeX: 34, gazeRangeY: 26, emotionMode: 1, weightJoy: 5, weightCheerful: 3, weightCurious: 2, weightLove: 1, symbolJoyColor: '#39f2ff'}},
      {id: 'googly', name: 'Googly', values: {lidColor: '#080808', scleraColor: '#ffffff', scleraShadow: 0, irisSize: 60, irisOuterColor: '#ffffff', irisInnerColor: '#ffffff', limbusWidth: 0, strandCount: 0, pupilForm: 0, pupilSize: 48, pupilColor: '#000000', breathing: 5, glintLarge: 14, glintMedium: 0, glintSmall: 0, glintX: -17, glintY: -19, glintArcWidth: 0, lidUpper: 0, lidLower: 0, lidUpperArch: 30, lidLowerArch: 30, lidTilt: 0, lashWidth: 0, lidFollowGaze: 20, gazeRangeX: 38, gazeRangeY: 26, gazeSpeed: 45, emotionMode: 1, weightCheerful: 2, weightWink: 2, weightSuspicious: 2, weightAngry: 2, weightCurious: 2}},
      {id: 'sweetheart', name: 'Sweetheart', values: {irisSize: 86, irisOuterColor: '#5a1c4a', irisInnerColor: '#ee659c', limbusWidth: 4, limbusColor: '#290820', strandCount: 0, pupilForm: 2, pupilSize: 42, pupilColor: '#290820', glintLarge: 20, glintMedium: 10, glintSmall: 5, glintX: -30, glintY: -34}},
      {id: 'manga_blue', name: 'Manga Blue', values: {irisSize: 104, irisOuterColor: '#08285a', irisInnerColor: '#4ab2ff', limbusWidth: 3, limbusColor: '#001429', strandCount: 0, pupilForm: 1, pupilSlitWidth: 72, pupilSize: 50, pupilColor: '#001020', glintLarge: 30, glintMedium: 14, glintSmall: 6, glintX: -34, glintY: -38, lidUpperArch: 90}},
      {id: 'tabby', name: 'Tabby', values: {lidColor: '#bd6d29', irisSize: 96, irisOuterColor: '#396918', irisInnerColor: '#c5da4a', limbusWidth: 5, limbusColor: '#182c08', strandCount: 34, strandColor: '#e6ee8b', strandLength: 80, pupilForm: 1, pupilSlitWidth: 22, pupilSize: 66, breathing: 14, glintLarge: 12, glintMedium: 6, glintSmall: 0, glintX: -30, glintY: -36}},
      {id: 'night_owl', name: 'Night Owl', values: {lidColor: '#5a4029', scleraColor: '#291c10', scleraShadow: 0, irisSize: 112, irisOuterColor: '#8b3c00', irisInnerColor: '#ffbe29', limbusWidth: 6, limbusColor: '#291400', strandCount: 40, strandColor: '#ffd67b', strandLength: 85, pupilSize: 46, glintLarge: 14, glintMedium: 6, glintSmall: 3, glintX: -26, glintY: -30, gazeRangeX: 20, gazeRangeY: 14, gazeSpeed: 60, saccadePauseMin: 1200, saccadePauseMax: 5000, blinkDuration: 320, lidUpperArch: 40, lidLowerArch: 40}},
      {id: 'dozy', name: 'Dozy', values: {lidUpper: 48, lidLower: 12, lidTilt: -12, blinkDuration: 420, gazeRangeX: 16, gazeRangeY: 10, gazeSpeed: 10, saccadePauseMin: 1500, saccadePauseMax: 6000, centreChance: 50, lashWidth: 3}},
      {id: 'pleading_pup', name: 'Pleading Pup', values: {lidColor: '#6a4429', irisSize: 98, irisOuterColor: '#291400', irisInnerColor: '#7b4818', strandCount: 26, strandColor: '#9c6939', pupilSize: 54, glintLarge: 26, glintMedium: 12, glintSmall: 6, glintX: -30, glintY: -34, lidTilt: -24, lidUpper: 6, lidLowerArch: 40, breathing: 8}},
      {id: 'pond_frog', name: 'Pond Frog', values: {lidColor: '#4a8d29', scleraColor: '#deea6a', scleraShadow: 18, irisSize: 100, irisOuterColor: '#6a5000', irisInnerColor: '#f6ca4a', strandCount: 30, strandColor: '#ffe68b', pupilForm: 4, pupilSlitWidth: 45, pupilSize: 58, glintLarge: 14, glintMedium: 6, glintSmall: 0, gazeRangeX: 18, gazeRangeY: 10, blinkDuration: 300, lidUpperArch: 40, lidLowerArch: 30}},
      {id: 'servo_bot', name: 'Servo Bot', values: {lidColor: '#293031', scleraColor: '#081420', scleraShadow: 0, irisSize: 70, irisOuterColor: '#00384a', irisInnerColor: '#00e6ff', limbusWidth: 4, limbusColor: '#001418', strandCount: 24, strandColor: '#7bf6ff', strandLength: 100, pupilForm: 3, pupilSize: 30, pupilColor: '#001418', pupilGlow: 8, pupilGlowColor: '#9cffff', breathing: 10, breathingPeriod: 1200, glintLarge: 6, glintMedium: 0, glintSmall: 0, lidUpperArch: 0, lidLowerArch: 0, gazeSpeed: 80, saccadePauseMin: 600, saccadePauseMax: 2500, blinkDuration: 120, doubleBlinkChance: 40}},
      {id: 'little_green', name: 'Little Green', values: {lidColor: '#101010', scleraColor: '#000400', scleraShadow: 0, irisSize: 116, irisOuterColor: '#000400', irisInnerColor: '#182818', limbusWidth: 0, strandCount: 0, pupilSize: 40, pupilColor: '#000000', glintLarge: 22, glintMedium: 10, glintSmall: 5, glintX: -40, glintY: -46, lidUpperArch: 20, gazeSpeed: 90, gazeRangeX: 30, blinkDuration: 160}},
      {id: 'ruby_friend', name: 'Ruby Friend', values: {lidColor: '#101010', eyeRim: 7, scleraColor: '#fffaff', scleraShadow: 0, irisOutline: 0, irisSize: 79, irisOffsetX: 0, irisOffsetY: 4, irisGradient: 0, irisOuterColor: '#e6384a', irisInnerColor: '#ff6973', limbusWidth: 5, limbusColor: '#7b1020', strandCount: 0, pupilForm: 0, pupilSize: 4, pupilColor: '#ff6973', glintLarge: 23, glintMedium: 11, glintSmall: 0, glintX: -23, glintY: -25, glintMirror: 1, glintColor: '#ffffff', breathing: 0, lidUpper: 0, lidLower: 0, lidUpperArch: 40, lidLowerArch: 40, lidTilt: 0, lashWidth: 0, lidFollowGaze: 30, gazeRangeX: 20, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightLove: 2, weightCurious: 2, weightJoy: 2}},
      {id: 'ruby_rascal', name: 'Ruby Rascal', values: {lidColor: '#6abeac', scleraColor: '#fffaff', scleraShadow: 10, irisOutline: 1, irisSize: 72, irisTriangleRotate: -12, irisOffsetX: 30, irisOffsetY: -30, irisOuterColor: '#c51829', irisInnerColor: '#f6384a', limbusWidth: 6, limbusColor: '#290000', strandCount: 0, pupilForm: 1, pupilSlitWidth: 42, pupilSize: 24, pupilColor: '#ffffff', breathing: 0, glintLarge: 0, glintMedium: 0, glintSmall: 0, lidUpper: 60, lidLower: 22, lidUpperArch: 24, lidLowerArch: 50, lidTilt: 55, lashWidth: 6, lashColor: '#101410', lidFollowGaze: 20, gazeRangeX: 10, gazeRangeY: 6, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightAngry: 2, weightCurious: 2, weightTired: 1}},
    ] },
    { id: 'festive', name: 'Festive & Frosty', kind: 'eyes', presets: [
      {id: 'northern_lights', name: 'Northern Lights', values: {lidColor: '#000408', eyeRim: 0, glintSmall: 0, glintMirror: 0, pupilForm: 0, lidUpper: 0, lidLower: 0, lidUpperArch: 30, lidLowerArch: 30, lidTilt: 0, lashWidth: 0, lidFollowGaze: 20, gazeRangeX: 30, gazeRangeY: 18, gazeSpeed: 45, emotionMode: 1, weightSuspicious: 3, weightWink: 2, weightAngry: 2, weightCurious: 2, weightCheerful: 1, scleraColor: '#000408', scleraShadow: 0, irisSize: 119, irisGradient: 1, irisFixed: 1, irisOuterColor: '#18e2cd', irisInnerColor: '#8b34e6', limbusWidth: 4, limbusColor: '#080c20', strandCount: 0, pupilSize: 50, pupilColor: '#000410', breathing: 6, glintLarge: 10, glintMedium: 5, glintX: -20, glintY: -22, glintArcWidth: 10, glintArcRadius: 80, glintArcStart: 205, glintArcSpan: 60, glintArcColor: '#defff6'}},
      {id: 'spiced_plum', name: 'Spiced Plum', values: {lidColor: '#000408', eyeRim: 0, glintSmall: 0, glintMirror: 1, pupilForm: 0, lidUpper: 0, lidLower: 0, lidUpperArch: 30, lidLowerArch: 30, lidTilt: 0, lashWidth: 0, lidFollowGaze: 20, gazeRangeX: 30, gazeRangeY: 18, gazeSpeed: 45, emotionMode: 1, weightSuspicious: 3, weightWink: 2, weightAngry: 2, weightCurious: 2, weightCheerful: 1, scleraColor: '#180410', scleraShadow: 0, irisSize: 106, irisOuterColor: '#4a0c39', irisInnerColor: '#c5387b', limbusWidth: 6, limbusColor: '#200418', strandCount: 32, strandColor: '#e689bd', strandLength: 60, pupilSize: 36, pupilColor: '#100008', pupilGlow: 14, pupilGlowColor: '#ffc68b', breathing: 10, breathingPeriod: 2600, glintLarge: 18, glintMedium: 9, glintX: -30, glintY: -32}},
      {id: 'silent_night', name: 'Silent Night', values: {lidColor: '#000408', eyeRim: 0, glintSmall: 0, glintMirror: 1, pupilForm: 0, lidUpper: 0, lidLower: 0, lidUpperArch: 30, lidLowerArch: 30, lidTilt: 0, lashWidth: 0, lidFollowGaze: 20, gazeRangeX: 30, gazeRangeY: 18, gazeSpeed: 45, emotionMode: 1, weightSuspicious: 3, weightWink: 2, weightAngry: 2, weightCurious: 2, weightCheerful: 1, scleraColor: '#081031', scleraShadow: 0, irisSize: 100, irisOuterColor: '#10205a', irisInnerColor: '#4a61bd', limbusWidth: 4, limbusColor: '#c5cade', strandCount: 56, strandColor: '#dee6f6', strandLength: 80, pupilSize: 38, pupilColor: '#000408', breathing: 6, glintLarge: 15, glintMedium: 7, glintX: -27, glintY: -29, flakeCount: 22, flakeColor: '#ffffff', flakeSize: 2, flakeSpeed: 18}},
      {id: 'glacier', name: 'Glacier', values: {lidColor: '#f6f2ee', eyeRim: 0, strandCount: 0, glintSmall: 0, glintMirror: 1, breathing: 6, lidFollowGaze: 30, gazeRangeX: 22, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightLove: 2, weightStarstruck: 2, weightCurious: 2, weightWink: 1, scleraColor: '#081831', scleraShadow: 0, irisSize: 84, irisOuterColor: '#2979d5', irisInnerColor: '#9cdeff', limbusWidth: 4, limbusColor: '#001029', pupilForm: 0, pupilSize: 38, pupilColor: '#001029', glintLarge: 18, glintMedium: 8, glintX: -26, glintY: -28}},
      {id: 'ornament', name: 'Ornament', values: {lidColor: '#f6f2ee', eyeRim: 0, strandCount: 0, glintSmall: 0, glintMirror: 1, breathing: 6, lidFollowGaze: 30, gazeRangeX: 22, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightLove: 2, weightStarstruck: 2, weightCurious: 2, weightWink: 1, scleraColor: '#100400', scleraShadow: 0, irisSize: 92, irisOuterColor: '#a40c18', irisInnerColor: '#ff485a', limbusWidth: 8, limbusColor: '#e6b239', pupilForm: 0, pupilSize: 36, pupilColor: '#290000', glintLarge: 20, glintMedium: 9, glintX: -30, glintY: -32, symbolHeartColor: '#ff485a', symbolStarColor: '#e6b239'}},
      {id: 'evergreen', name: 'Evergreen', values: {lidColor: '#f6f2ee', eyeRim: 0, strandCount: 24, glintSmall: 0, glintMirror: 1, breathing: 6, lidFollowGaze: 30, gazeRangeX: 22, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightLove: 2, weightStarstruck: 2, weightCurious: 2, weightWink: 1, scleraColor: '#fffaff', scleraShadow: 10, irisSize: 78, irisOuterColor: '#187939', irisInnerColor: '#eec652', limbusWidth: 5, limbusColor: '#083818', strandColor: '#f6d67b', strandLength: 70, pupilForm: 0, pupilSize: 34, pupilColor: '#081c10', glintLarge: 16, glintMedium: 7, glintX: -24, glintY: -26, symbolStarColor: '#eec652'}},
      {id: 'frost_flake', name: 'Frost Flake', values: {lidColor: '#f6f2ee', eyeRim: 0, strandCount: 0, glintSmall: 0, glintMirror: 1, breathing: 4, lidFollowGaze: 30, gazeRangeX: 22, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightLove: 2, weightStarstruck: 2, weightCurious: 2, weightWink: 1, scleraColor: '#081831', scleraShadow: 0, irisSize: 80, irisOuterColor: '#186dbd', irisInnerColor: '#acdeff', limbusWidth: 4, limbusColor: '#001029', pupilForm: 5, pupilSize: 46, pupilColor: '#ffffff', pupilSpin: 20, glintLarge: 8, glintMedium: 0, glintX: -30, glintY: -28, symbolStarColor: '#bde6ff'}},
      {id: 'star_topper', name: 'Star Topper', values: {lidColor: '#f6f2ee', eyeRim: 0, strandCount: 0, glintSmall: 0, glintMirror: 1, breathing: 10, lidFollowGaze: 30, gazeRangeX: 22, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightLove: 2, weightStarstruck: 2, weightCurious: 2, weightWink: 1, scleraColor: '#100800', scleraShadow: 0, irisSize: 82, irisOuterColor: '#8b5908', irisInnerColor: '#ffce4a', limbusWidth: 4, limbusColor: '#392000', pupilForm: 6, pupilSize: 50, pupilColor: '#fff6cd', pupilSpin: 12, glintLarge: 9, glintMedium: 0, glintX: -32, glintY: -32, breathingPeriod: 1600, symbolStarColor: '#ffd239'}},
      {id: 'peppermint', name: 'Peppermint', values: {lidColor: '#f6f2ee', eyeRim: 0, strandCount: 0, glintSmall: 0, glintMirror: 1, breathing: 0, lidFollowGaze: 30, gazeRangeX: 22, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightLove: 2, weightStarstruck: 2, weightCurious: 2, weightWink: 1, scleraColor: '#fffaff', scleraShadow: 8, irisSize: 82, irisFill: 1, irisOuterColor: '#de1c31', irisInnerColor: '#ffffff', limbusWidth: 6, limbusColor: '#7b0810', pupilForm: 0, pupilSize: 22, pupilColor: '#7b0810', pupilSpin: 40, glintLarge: 9, glintMedium: 4, glintX: -26, glintY: -26, symbolHeartColor: '#e62439'}},
      {id: 'flurry_globe', name: 'Flurry Globe', values: {lidColor: '#f6f2ee', eyeRim: 0, strandCount: 0, glintSmall: 0, glintMirror: 1, breathing: 4, lidFollowGaze: 30, gazeRangeX: 22, gazeRangeY: 14, gazeSpeed: 40, emotionMode: 1, weightCheerful: 3, weightLove: 2, weightStarstruck: 2, weightCurious: 2, weightWink: 1, scleraColor: '#296db4', scleraShadow: 40, irisSize: 58, irisOuterColor: '#184c8b', irisInnerColor: '#2969ac', limbusWidth: 8, limbusColor: '#081c39', pupilForm: 0, pupilSize: 30, pupilColor: '#001029', glintLarge: 10, glintMedium: 4, glintX: -16, glintY: -18, flakeCount: 34, flakeColor: '#ffffff', flakeSize: 3, flakeSpeed: 30}},
    ] },
    { id: 'fright', name: 'Fright Night', kind: 'eyes', presets: [
      {id: 'venom', name: 'Venom', values: {lidColor: '#080c08', scleraColor: '#298d5a', scleraShadow: 40, veinCount: 26, veinColor: '#002008', veinLength: 62, veinBranching: 75, veinThickness: 2, veinPattern: 37, irisSize: 78, irisOuterColor: '#083829', irisInnerColor: '#8bffb4', limbusWidth: 7, limbusColor: '#001408', strandCount: 54, strandColor: '#cdffde', strandLength: 85, pupilForm: 1, pupilSlitWidth: 34, pupilSize: 46, pupilColor: '#000800', pupilGlow: 9, pupilGlowColor: '#deff5a', breathing: 16, breathingPeriod: 2200, glintLarge: 9, glintMedium: 4, glintSmall: 0, glintX: -26, glintY: -32, glintMirror: 1, lidUpper: 8, lidLower: 4, lidUpperArch: 40, lidLowerArch: 40, lidTilt: 14, lashWidth: 3, lashColor: '#000000', gazeRangeX: 26, gazeRangeY: 14, gazeSpeed: 45, emotionMode: 1, weightAngry: 3, weightSuspicious: 3, weightCurious: 2, weightWink: 1}},
      {id: 'grouch', name: 'Grouch', values: {lidColor: '#080808', scleraColor: '#f6e2bd', scleraShadow: 22, irisSize: 60, irisOuterColor: '#6a2c08', irisInnerColor: '#f69539', limbusWidth: 5, limbusColor: '#291000', strandCount: 30, strandColor: '#ffc67b', strandLength: 75, pupilForm: 0, pupilSize: 24, pupilColor: '#100400', breathing: 6, glintLarge: 9, glintMedium: 4, glintSmall: 0, glintX: -16, glintY: -18, glintMirror: 1, lidUpper: 60, lidLower: 32, lidUpperArch: 16, lidLowerArch: 46, lidTilt: 38, lashWidth: 9, lashColor: '#291810', gazeRangeX: 30, gazeRangeY: 10, gazeSpeed: 30, saccadePauseMin: 700, saccadePauseMax: 3500, blinkDuration: 280, emotionMode: 1, weightAngry: 3, weightSuspicious: 3, weightTired: 2, weightCheerful: 1}},
      {id: 'green_meanie', name: 'Green Meanie', screens: 2, values: {lidColor: '#000000', scleraColor: '#bdda10', scleraShadow: 0, irisSize: 112, irisOuterColor: '#bdda10', irisInnerColor: '#bdda10', limbusWidth: 0, strandCount: 0, pupilForm: 0, pupilSize: 40, pupilColor: '#000400', pupilOffsetY: -18, glintLarge: 12, glintMedium: 0, glintSmall: 0, glintX: -24, glintY: -25, glintMirror: 0, glintColor: '#ffffff', lidUpper: 65, lidLower: 2, lidUpperArch: 32, lidLowerArch: 32, lidTilt: 50, lashWidth: 0, lashColor: '#080800', gazeRangeX: 54, gazeRangeY: 31, gazeSpeed: 24, saccadePauseMin: 800, saccadePauseMax: 3000, centreChance: 24, blinkDuration: 260, blinkIntervalMin: 2500, blinkIntervalMax: 6500, doubleBlinkChance: 10, breathing: 0, breathingPeriod: 400, emotionMode: 1, weightAngry: 4, weightSuspicious: 3, weightCurious: 1, weightWink: 1}},
      {id: 'inferno', name: 'Inferno', values: {scleraColor: '#fff2e6', scleraShadow: 24, lidColor: '#101010', irisSize: 70, irisOuterColor: '#8b1800', irisInnerColor: '#ff9918', limbusWidth: 6, limbusColor: '#390800', strandCount: 44, strandColor: '#ffd262', strandLength: 88, pupilSize: 24, breathing: 12, glintLarge: 9, glintMedium: 0, glintSmall: 0, glintX: -18, glintY: -24, veinCount: 10, veinLength: 40}},
      {id: 'all_nighter', name: 'All-Nighter', values: {scleraColor: '#f6ded5', scleraShadow: 26, bloodshot: 65, veinCount: 30, veinColor: '#ac1018', veinLength: 72, veinBranching: 70, veinThickness: 2, veinPattern: 23, irisSize: 62, irisOuterColor: '#203018', irisInnerColor: '#6a8d5a', strandCount: 22, strandColor: '#acc68b', pupilSize: 22, glintLarge: 7, glintMedium: 3, glintSmall: 0, lidUpper: 20, lidLower: 12, lashWidth: 2, lashColor: '#4a0400', lidColor: '#290c08', gazeSpeed: 70, saccadePauseMin: 250, saccadePauseMax: 1400, centreChance: 10, breathing: 18, breathingPeriod: 1200}},
      {id: 'bog_beast', name: 'Bog Beast', values: {lidColor: '#395d29', scleraColor: '#eede6a', scleraShadow: 30, bloodshot: 20, veinCount: 12, veinColor: '#7b6910', veinLength: 45, irisSize: 92, irisOuterColor: '#083808', irisInnerColor: '#7bff39', limbusWidth: 8, limbusColor: '#002000', strandCount: 50, strandColor: '#cdff73', strandLength: 90, pupilForm: 1, pupilSlitWidth: 16, pupilSize: 72, glintLarge: 8, glintMedium: 4, glintSmall: 0, glintX: -30, glintY: -40, lidTilt: 20, lidUpper: 12, lashWidth: 3, lashColor: '#181c10'}},
      {id: 'bone_socket', name: 'Bone Socket', values: {lidColor: '#000000', scleraColor: '#000000', scleraShadow: 0, irisSize: 46, irisOuterColor: '#000000', irisInnerColor: '#290000', limbusWidth: 0, strandCount: 0, pupilForm: 0, pupilSize: 13, pupilColor: '#ff3818', pupilGlow: 30, pupilGlowColor: '#ff1c08', breathing: 35, breathingPeriod: 1600, glintLarge: 3, glintMedium: 0, glintSmall: 0, glintX: -6, glintY: -6, gazeRangeX: 40, gazeRangeY: 26, gazeSpeed: 45, blinkIntervalMin: 4000, blinkIntervalMax: 12000, doubleBlinkChance: 0, lidUpperArch: 30, lidLowerArch: 30}},
      {id: 'walker', name: 'Walker', values: {lidColor: '#293820', scleraColor: '#dedec5', scleraShadow: 30, bloodshot: 35, veinCount: 18, veinColor: '#7b2c20', veinLength: 55, veinBranching: 60, veinPattern: 41, irisSize: 70, irisOuterColor: '#52656a', irisInnerColor: '#cdd2d5', limbusWidth: 2, limbusColor: '#394441', strandCount: 14, strandColor: '#e6eaee', strandLength: 60, pupilSize: 10, pupilColor: '#6a797b', breathing: 0, glintLarge: 0, glintMedium: 0, glintSmall: 0, lidUpper: 32, lidLower: 16, lidTilt: -8, gazeSpeed: 7, saccadePauseMin: 1800, saccadePauseMax: 7000, centreChance: 5, blinkDuration: 600, blinkIntervalMin: 6000, blinkIntervalMax: 14000, doubleBlinkChance: 0}},
      {id: 'hellfire', name: 'Hellfire', values: {lidColor: '#100000', scleraColor: '#100000', scleraShadow: 0, irisSize: 98, irisOuterColor: '#5a0000', irisInnerColor: '#ffb200', limbusWidth: 5, limbusColor: '#200000', strandCount: 60, strandColor: '#ffde52', strandLength: 92, pupilForm: 1, pupilSlitWidth: 14, pupilSize: 76, pupilGlow: 10, pupilGlowColor: '#ff5900', glintLarge: 5, glintMedium: 0, glintSmall: 0, glintX: -28, glintY: -40, lidTilt: 42, lidUpper: 22, lashWidth: 4, lashColor: '#000000'}},
      {id: 'gourd_glow', name: 'Gourd Glow', values: {lidColor: '#290c00', scleraColor: '#100400', scleraShadow: 0, irisSize: 100, irisOuterColor: '#390800', irisInnerColor: '#ffce41', limbusWidth: 0, strandCount: 48, strandColor: '#ff8900', strandLength: 95, pupilSize: 18, pupilColor: '#100400', pupilGlow: 18, pupilGlowColor: '#ff4800', breathing: 22, breathingPeriod: 900, glintLarge: 0, glintMedium: 0, glintSmall: 0, lidUpperArch: 40}},
      {id: 'old_billy', name: 'Old Billy', values: {scleraColor: '#decaa4', scleraShadow: 22, irisSize: 104, irisOuterColor: '#6a4800', irisInnerColor: '#f6c241', limbusWidth: 6, limbusColor: '#291c00', strandCount: 36, strandColor: '#ffe28b', strandLength: 80, pupilForm: 4, pupilSlitWidth: 28, pupilSize: 64, glintLarge: 8, glintMedium: 0, glintSmall: 0, glintX: -36, glintY: -36, lidColor: '#392818', gazeSpeed: 20, centreChance: 60}},
      {id: 'reaper', name: 'Reaper', values: {lidUpper: 26, lidTilt: 38, lidLowerArch: 30, lidLower: 14, pupilSize: 30, gazeRangeX: 28, gazeSpeed: 55, lashWidth: 4}},
      {id: 'nosferatu', name: 'Nosferatu', values: {lidColor: '#392841', scleraColor: '#f6eaee', scleraShadow: 26, bloodshot: 30, veinCount: 14, veinColor: '#9c0c18', veinLength: 50, irisSize: 74, irisOuterColor: '#4a0000', irisInnerColor: '#e61029', limbusWidth: 6, limbusColor: '#200000', strandCount: 36, strandColor: '#ff6173', pupilForm: 1, pupilSlitWidth: 40, pupilSize: 30, pupilGlow: 6, pupilGlowColor: '#ff2041', glintLarge: 7, glintMedium: 0, glintSmall: 0, lidTilt: 26, lidUpper: 16, lashWidth: 4, lashColor: '#101018'}},
      {id: 'wisp', name: 'Wisp', values: {lidColor: '#181c29', scleraColor: '#081020', scleraShadow: 0, irisSize: 64, irisOuterColor: '#081020', irisInnerColor: '#5a79ff', limbusWidth: 0, strandCount: 0, pupilForm: 3, pupilSize: 30, pupilColor: '#cde2ff', pupilGlow: 30, pupilGlowColor: '#cde2ff', breathing: 30, breathingPeriod: 2600, glintLarge: 0, glintMedium: 0, glintSmall: 0, gazeSpeed: 12, gazeRangeX: 26, gazeRangeY: 14, blinkDuration: 500}},
      {id: 'hex', name: 'Hex', values: {lidColor: '#5a8d41', scleraColor: '#f6f2de', scleraShadow: 22, irisSize: 78, irisOuterColor: '#184808', irisInnerColor: '#9cff39', strandCount: 30, strandColor: '#e6ff9c', pupilForm: 1, pupilSlitWidth: 30, pupilSize: 42, glintLarge: 8, glintMedium: 4, glintSmall: 0, lidTilt: 20, lidUpper: 14, lashWidth: 3}},
      {id: 'full_moon', name: 'Full Moon', values: {lidColor: '#292018', scleraColor: '#eedeac', scleraShadow: 26, irisSize: 96, irisOuterColor: '#7b3800', irisInnerColor: '#ffce39', limbusWidth: 8, limbusColor: '#291000', strandCount: 50, strandColor: '#ffe68b', pupilSize: 18, glintLarge: 6, glintMedium: 0, glintSmall: 0, lidTilt: 44, lidUpper: 24, lashWidth: 5, gazeSpeed: 75, saccadePauseMin: 200, saccadePauseMax: 1200, centreChance: 10}},
      {id: 'wyrm', name: 'Wyrm', values: {lidColor: '#391810', scleraColor: '#290800', scleraShadow: 0, irisSize: 116, irisOuterColor: '#6a0c00', irisInnerColor: '#ffb220', strandCount: 60, strandColor: '#ffe273', strandLength: 100, pupilForm: 1, pupilSlitWidth: 12, pupilSize: 80, pupilGlow: 6, pupilGlowColor: '#ff4800', glintLarge: 6, glintMedium: 0, glintSmall: 0, lidTilt: 30, lidUpper: 14, lidLowerArch: 20}},
      {id: 'chrome_optic', name: 'Chrome Optic', values: {lidColor: '#293031', scleraColor: '#100000', scleraShadow: 0, irisSize: 58, irisOuterColor: '#200000', irisInnerColor: '#ff1818', limbusWidth: 0, strandCount: 0, pupilForm: 3, pupilSize: 24, pupilColor: '#310000', pupilGlow: 26, pupilGlowColor: '#ff5939', breathing: 15, breathingPeriod: 700, glintLarge: 4, glintMedium: 0, glintSmall: 0, lidUpperArch: 0, lidLowerArch: 0, lidUpper: 30, lidTilt: 10, gazeSpeed: 95, saccadePauseMin: 300, saccadePauseMax: 1500, blinkDuration: 90}},
      {id: 'hollow_gaze', name: 'Hollow Gaze', values: {lidColor: '#181c29', scleraColor: '#eeeeee', scleraShadow: 30, bloodshot: 25, veinCount: 20, veinColor: '#9c2020', veinPattern: 63, irisSize: 60, irisOuterColor: '#ded6d5', irisInnerColor: '#f6f2ee', limbusWidth: 2, limbusColor: '#bdbab4', strandCount: 0, pupilSize: 6, pupilColor: '#cdc6bd', breathing: 0, glintLarge: 0, glintMedium: 0, glintSmall: 0, gazeSpeed: 6, saccadePauseMin: 2500, saccadePauseMax: 8000, centreChance: 0, blinkIntervalMin: 8000, blinkIntervalMax: 15000, doubleBlinkChance: 0}},
    ] },
    { id: 'faces_cute', name: 'Cute Faces', kind: 'face', presets: [
      {id: 'honey_bear', name: 'Honey Bear', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#b4794a', faceEdge: 18, faceEdgeColor: '#835029', faceEyeWidth: 16, faceEyeHeight: 18, faceEyeSpacing: 46, faceEyeY: -16, faceEyeColor: '#181008', faceGlint: 6, faceCheek: 14, faceCheekColor: '#e68d7b', faceNose: 4, faceNoseSize: 15, faceNoseY: 16, faceNoseColor: '#291808', faceMouth: 1, faceMouthWidth: 22, faceMouthY: 46, faceMouthCurve: 12, faceMouthThickness: 5, faceMouthColor: '#291808', faceBrow: 5, faceBrowGap: 12, faceBrowColor: '#6a4020'}},
      {id: 'marmalade', name: 'Marmalade', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#f6ca8b', faceEdge: 18, faceEdgeColor: '#d59952', faceMarking: 1, faceMarkingColor: '#7b4c20', faceEyeWidth: 23, faceEyeHeight: 29, faceEyeSpacing: 46, faceEyeY: -12, faceEyeColor: '#fffff6', facePupil: 16, facePupilColor: '#183829', faceGlint: 6, faceNose: 1, faceNoseSize: 9, faceNoseY: 24, faceNoseColor: '#e6798b', faceMouth: 1, faceMouthWidth: 18, faceMouthY: 42, faceMouthCurve: 10, faceMouthThickness: 4, faceMouthColor: '#7b4c20'}},
      {id: 'kit_fox', name: 'Kit Fox', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#f68931', faceEdge: 16, faceEdgeColor: '#b45518', faceEars: 1, faceEarSize: 40, faceEarColor: '#e67129', faceEarInner: '#fff2e6', faceMuzzle: 44, faceMuzzleColor: '#fff2e6', faceCheek: 12, faceCheekColor: '#ff8da4', faceMarking: 1, faceMarkingColor: '#8b4818', faceEyeWidth: 18, faceEyeHeight: 22, faceEyeSpacing: 44, faceEyeY: -14, faceEyeTilt: 10, faceEyeColor: '#291408', faceGlint: 6, faceNose: 4, faceNoseSize: 8, faceNoseY: 18, faceNoseColor: '#291408', faceMouth: 7, faceMouthWidth: 18, faceMouthHeight: 6, faceMouthY: 36, faceMouthCurve: 4, faceMouthThickness: 4, faceMouthColor: '#291408'}},
      {id: 'happy_shiba', name: 'Happy Shiba', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 4, weightWink: 2, weightCurious: 2, weightLove: 2, weightExcited: 2, faceColor: '#ee994a', faceEdge: 14, faceEdgeColor: '#b46929', faceEars: 1, faceEarSize: 34, faceEarColor: '#d58539', faceEarInner: '#fff2de', faceCheek: 18, faceCheekColor: '#fff6ee', faceMuzzle: 50, faceMuzzleColor: '#fff6ee', faceEyeWidth: 14, faceEyeHeight: 17, faceEyeSpacing: 46, faceEyeY: -18, faceEyeColor: '#180c00', faceGlint: 5, faceBrow: 6, faceBrowGap: 10, faceBrowColor: '#fff6ee', faceNose: 6, faceNoseSize: 11, faceNoseY: 12, faceNoseColor: '#180c00', faceMouth: 7, faceMouthWidth: 20, faceMouthHeight: 7, faceMouthY: 34, faceMouthCurve: 4, faceMouthThickness: 4, faceMouthColor: '#180c00', faceTongue: 16}},
      {id: 'bunny', name: 'Bunny', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#fff6f6', faceEdge: 14, faceEdgeColor: '#eedade', faceEars: 3, faceEarSize: 44, faceEarColor: '#f6eeee', faceEarInner: '#ffb6cd', faceCheek: 14, faceCheekColor: '#ffb6cd', faceEyeWidth: 15, faceEyeHeight: 18, faceEyeSpacing: 44, faceEyeY: -10, faceEyeColor: '#291818', faceGlint: 6, faceNose: 1, faceNoseSize: 7, faceNoseY: 18, faceNoseColor: '#ff89ac', faceMouth: 7, faceMouthWidth: 14, faceMouthHeight: 6, faceMouthY: 30, faceMouthCurve: 2, faceMouthThickness: 3, faceMouthColor: '#7b5962', faceFangs: 2, faceFangSize: 6, faceFangColor: '#ffffff'}},
      {id: 'wise_owl', name: 'Wise Owl', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, gazeSpeed: 25, faceColor: '#8b5931', faceEdge: 18, faceEdgeColor: '#5a3818', faceEars: 6, faceEarSize: 40, faceEarColor: '#6a4020', faceEarInner: '#ac794a', facePatch: 18, facePatchColor: '#f6e2c5', faceEyeWidth: 24, faceEyeHeight: 24, faceEyeSpacing: 46, faceEyeY: -10, faceEyeColor: '#ffc218', facePupil: 12, facePupilColor: '#100800', faceGlint: 5, faceBrow: 6, faceBrowGap: 14, faceBrowTilt: 6, faceBrowColor: '#392410', faceNose: 5, faceNoseSize: 12, faceNoseY: 14, faceNoseColor: '#f6a120', faceMouth: 0}},
      {id: 'axolotl', name: 'Axolotl', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#ffb6cd', faceEdge: 12, faceEdgeColor: '#f689b4', faceGills: 34, faceGillColor: '#ef5189', faceSpots: 6, faceSpotColor: '#ffd2e6', faceCheek: 12, faceCheekColor: '#ff89bd', faceEyeWidth: 12, faceEyeHeight: 12, faceEyeSpacing: 60, faceEyeY: -6, faceEyeColor: '#180810', faceGlint: 5, faceMouth: 1, faceMouthWidth: 34, faceMouthY: 34, faceMouthCurve: 12, faceMouthThickness: 4, faceMouthColor: '#9c386a'}},
      {id: 'frog_prince', name: 'Frog Prince', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#5ac639', faceEdge: 14, faceEdgeColor: '#398920', facePatch: 9, facePatchColor: '#4aaa29', faceSpots: 4, faceSpotColor: '#398920', faceCheek: 14, faceCheekColor: '#ff999c', faceEyeWidth: 24, faceEyeHeight: 24, faceEyeSpacing: 50, faceEyeY: -40, faceEyeColor: '#fffae6', facePupil: 13, facePupilColor: '#101808', faceGlint: 6, faceMouth: 1, faceMouthWidth: 70, faceMouthY: 30, faceMouthCurve: 20, faceMouthThickness: 5, faceMouthColor: '#184810'}},
      {id: 'grumpy_cat', name: 'Grumpy Cat', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 0, weightWink: 0, weightCurious: 1, weightAngry: 3, weightSuspicious: 3, weightSad: 1, lidUpper: 30, faceColor: '#7b6d5a', faceEdge: 16, faceEdgeColor: '#4a3c31', faceEars: 1, faceEarSize: 38, faceEarColor: '#5a4c41', faceEarInner: '#eeaaa4', faceMuzzle: 36, faceMuzzleColor: '#eee6de', faceMarking: 1, faceMarkingColor: '#292018', faceEyeWidth: 22, faceEyeHeight: 22, faceEyeSpacing: 46, faceEyeY: -12, faceEyeColor: '#cdda4a', facePupil: 10, facePupilColor: '#100c08', faceGlint: 4, faceBrow: 6, faceBrowGap: 6, faceBrowTilt: 14, faceBrowColor: '#292018', faceNose: 1, faceNoseSize: 8, faceNoseY: 18, faceNoseColor: '#cd7983', faceMouth: 1, faceMouthWidth: 22, faceMouthY: 40, faceMouthCurve: -14, faceMouthThickness: 4, faceMouthColor: '#292018'}},
      {id: 'sunny', name: 'Sunny', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#ffe28b', faceEdge: 16, faceEdgeColor: '#f6b639', faceEyeWidth: 17, faceEyeHeight: 24, faceEyeSpacing: 40, faceEyeY: -18, faceEyeColor: '#392410', faceGlint: 7, faceCheek: 15, faceCheekColor: '#ffaa8b', faceMouth: 5, faceMouthWidth: 44, faceMouthHeight: 24, faceMouthY: 32, faceMouthCurve: 18, faceTeeth: 0, faceMouthColor: '#7b2c20'}},
      {id: 'frosty_pal', name: 'Frosty Pal', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#f6f6ff', faceEdge: 26, faceEdgeColor: '#b4cae6', faceEyeWidth: 12, faceEyeHeight: 13, faceEyeSpacing: 36, faceEyeY: -26, faceEyeColor: '#181c20', faceGlint: 4, faceCheek: 12, faceCheekColor: '#ffbac5', faceNose: 3, faceNoseSize: 13, faceNoseY: 4, faceNoseColor: '#f68920', faceMouth: 6, faceMouthWidth: 42, faceMouthY: 42, faceMouthCurve: 22, faceMouthThickness: 10, faceMouthColor: '#181c20', flakeCount: 18, flakeColor: '#9cc6e6', flakeSize: 3, flakeSpeed: 26}},
    ] },
    { id: 'faces_spooky', name: 'Spooky Faces', kind: 'face', presets: [
      {id: 'night_wraith', name: 'Night Wraith', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 28, breathing: 26, emotionMode: 1, weightCheerful: 0, weightWink: 1, weightCurious: 2, weightLove: 0, weightScared: 0, weightAngry: 3, weightSuspicious: 3, faceColor: '#080c18', faceEdge: 46, faceEdgeColor: '#292c62', faceEyeShape: 4, faceEyeWidth: 30, faceEyeHeight: 26, faceEyeSpacing: 46, faceEyeY: -16, faceEyeTilt: 14, faceEyeColor: '#def6ff', faceGlow: 14, faceGlowColor: '#39b6ff', facePupil: 7, facePupilColor: '#001029', faceGlint: 0, faceMouth: 3, faceMouthWidth: 50, faceMouthHeight: 16, faceMouthY: 48, faceMouthCurve: 18, faceMouthThickness: 5, faceMouthColor: '#7bdeff', breathingPeriod: 2400, symbolBackground: '#080c18'}},
      {id: 'phantom_scream', name: 'Phantom Scream', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 50, gazeRangeY: 15, gazeSpeed: 28, breathing: 0, emotionMode: 0, weightCheerful: 0, weightWink: 1, weightCurious: 2, weightLove: 0, weightScared: 0, weightAngry: 3, weightSuspicious: 3, faceColor: '#f6f6f6', faceEyeColor: '#000000', faceNoseColor: '#000000', faceMouthColor: '#000000', centreChance: 24, blinkIntervalMin: 4500, blinkIntervalMax: 9000, blinkDuration: 280, doubleBlinkChance: 4, saccadePauseMin: 900, saccadePauseMax: 2300, maskStyle: 1}},
      {id: 'bonehead', name: 'Bonehead', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 22, emotionMode: 1, weightCheerful: 0, weightWink: 1, weightCurious: 2, weightLove: 0, weightScared: 0, weightAngry: 3, weightSuspicious: 3, faceColor: '#eee2cd', faceEdge: 26, faceEdgeColor: '#8b816a', faceMarking: 3, faceMarkingColor: '#8b816a', faceEyeShape: 0, faceEyeWidth: 29, faceEyeHeight: 29, faceEyeSpacing: 44, faceEyeY: -18, faceEyeColor: '#100c08', facePupil: 7, facePupilColor: '#ff5929', faceGlint: 0, faceNose: 2, faceNoseSize: 12, faceNoseY: 26, faceNoseColor: '#100c08', faceMouth: 4, faceMouthWidth: 50, faceMouthHeight: 20, faceMouthY: 62, faceMouthCurve: 6, faceMouthThickness: 4, faceMouthColor: '#292018', breathingPeriod: 1700}},
      {id: 'pumpkin_head', name: 'Pumpkin Head', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 24, emotionMode: 1, weightCheerful: 3, weightWink: 1, weightCurious: 2, weightLove: 0, weightScared: 0, weightAngry: 3, weightSuspicious: 3, faceColor: '#de6108', faceEdge: 44, faceEdgeColor: '#7b2c00', faceEyeShape: 2, faceEyeWidth: 32, faceEyeHeight: 32, faceEyeSpacing: 46, faceEyeY: -20, faceEyeTilt: 10, faceEyeColor: '#ffe27b', faceGlow: 8, faceGlowColor: '#ffb229', faceGlint: 0, faceNose: 2, faceNoseSize: 10, faceNoseY: 16, faceNoseColor: '#ffd65a', faceMouth: 5, faceMouthWidth: 62, faceMouthHeight: 30, faceMouthY: 44, faceMouthCurve: 22, faceTeeth: 4, faceMouthColor: '#ffd65a', breathingPeriod: 900}},
      {id: 'patchwork', name: 'Patchwork', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 12, breathing: 4, emotionMode: 1, weightCheerful: 1, weightWink: 1, weightCurious: 2, weightLove: 0, weightScared: 0, weightAngry: 3, weightSuspicious: 3, faceColor: '#8bba8b', faceEdge: 26, faceEdgeColor: '#4a6d4a', faceMarking: 2, faceMarkingColor: '#293c29', faceEyeShape: 0, faceEyeWidth: 26, faceEyeHeight: 26, faceEyeSpacing: 46, faceEyeY: -10, faceEyeColor: '#f6f2de', facePupil: 7, facePupilColor: '#5a1c39', faceGlint: 2, faceNose: 2, faceNoseSize: 6, faceNoseY: 24, faceNoseColor: '#4a6d4a', faceMouth: 4, faceMouthWidth: 38, faceMouthHeight: 14, faceMouthY: 54, faceMouthCurve: -6, faceMouthThickness: 4, faceMouthColor: '#293c29', weightTired: 3}},
      {id: 'oni_mask', name: 'Oni Mask', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 0, weightWink: 0, weightCurious: 1, weightAngry: 4, weightSuspicious: 2, gazeSpeed: 55, breathing: 16, breathingPeriod: 1100, faceColor: '#b41820', faceEdge: 20, faceEdgeColor: '#390408', faceEars: 5, faceEarSize: 40, faceEarColor: '#f6e6d5', faceEarInner: '#cdba9c', faceEyeShape: 4, faceEyeWidth: 26, faceEyeHeight: 20, faceEyeSpacing: 46, faceEyeY: -14, faceEyeTilt: 24, faceEyeColor: '#ffd218', faceGlow: 10, faceGlowColor: '#ff8900', facePupil: 6, facePupilColor: '#200000', faceGlint: 0, faceBrow: 10, faceBrowGap: 6, faceBrowTilt: 16, faceBrowColor: '#180000', faceNose: 2, faceNoseSize: 9, faceNoseY: 16, faceNoseColor: '#6a0810', faceMouth: 5, faceMouthWidth: 50, faceMouthHeight: 22, faceMouthY: 44, faceMouthCurve: 6, faceTeeth: 0, faceMouthColor: '#180000', faceFangs: 3, faceFangSize: 12, faceFangColor: '#fff6e6', symbolBackground: '#390408'}},
      {id: 'count_nocturne', name: 'Count Nocturne', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 1, weightWink: 1, weightCurious: 1, weightSuspicious: 3, weightAngry: 1, faceColor: '#e6e2ee', faceEdge: 16, faceEdgeColor: '#8b799c', faceHair: 1, faceHairDepth: 40, faceHairColor: '#101018', faceEyeWidth: 18, faceEyeHeight: 16, faceEyeSpacing: 44, faceEyeY: -12, faceEyeTilt: 10, faceEyeColor: '#cd1029', faceGlow: 6, faceGlowColor: '#ff2041', facePupil: 6, facePupilColor: '#200000', faceGlint: 3, faceBrow: 6, faceBrowGap: 8, faceBrowTilt: 10, faceBrowColor: '#101018', faceNose: 2, faceNoseSize: 6, faceNoseY: 16, faceNoseColor: '#b4aabd', faceMouth: 1, faceMouthWidth: 26, faceMouthY: 42, faceMouthCurve: 6, faceMouthThickness: 4, faceMouthColor: '#5a0818', faceFangs: 1, faceFangSize: 9, faceFangColor: '#ffffff'}},
    ] },
    { id: 'faces_tech', name: 'Robot & Space Faces', kind: 'face', presets: [
      {id: 'tin_pal', name: 'Tin Pal', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 80, breathing: 14, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#39444a', faceEdge: 12, faceEdgeColor: '#8ba1ac', faceEyeShape: 3, faceEyeWidth: 24, faceEyeHeight: 20, faceEyeSpacing: 42, faceEyeY: -16, faceEyeColor: '#7bffcd', faceGlow: 9, faceGlowColor: '#18aa83', facePupil: 0, faceGlint: 0, faceMouth: 3, faceMouthWidth: 40, faceMouthHeight: 12, faceMouthY: 44, faceMouthCurve: 0, faceMouthThickness: 5, faceMouthColor: '#7bffcd', breathingPeriod: 1300, blinkDuration: 120}},
      {id: 'brass_bot', name: 'Brass Bot', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, gazeSpeed: 60, blinkDuration: 140, faceColor: '#b48141', faceEdge: 22, faceEdgeColor: '#6a4418', faceRivets: 12, faceRivetColor: '#f6ca7b', facePatch: 8, facePatchColor: '#4a3010', faceEyeWidth: 22, faceEyeHeight: 22, faceEyeSpacing: 46, faceEyeY: -14, faceEyeColor: '#ffb229', faceGlow: 8, faceGlowColor: '#ff7900', facePupil: 9, facePupilColor: '#391800', faceGlint: 4, faceMouth: 9, faceMouthWidth: 34, faceMouthHeight: 18, faceMouthY: 46, faceTeeth: 6, faceMouthColor: '#4a3010'}},
      {id: 'neon_visor', name: 'Neon Visor', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 2, weightWink: 1, weightCurious: 3, weightSuspicious: 2, gazeSpeed: 70, blinkDuration: 120, faceColor: '#101418', faceEdge: 10, faceEdgeColor: '#ff2cd5', faceVisor: 54, faceVisorColor: '#000408', faceEyeShape: 3, faceEyeWidth: 30, faceEyeHeight: 7, faceEyeSpacing: 44, faceEyeY: -14, faceEyeColor: '#7bffff', faceGlow: 12, faceGlowColor: '#00caff', faceGlint: 0, faceMouth: 8, faceMouthWidth: 40, faceMouthY: 50, faceMouthCurve: 8, faceMouthColor: '#ff4cde', faceScanlines: 3, faceScanColor: '#080c10', symbolBackground: '#101418'}},
      {id: 'retro_crt', name: 'Retro CRT', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, gazeSpeed: 60, blinkDuration: 100, faceColor: '#001808', faceEdge: 26, faceEdgeColor: '#292c29', faceEyeShape: 3, faceEyeWidth: 16, faceEyeHeight: 16, faceEyeSpacing: 44, faceEyeY: -16, faceEyeColor: '#39ff6a', faceGlow: 6, faceGlowColor: '#10a131', faceGlint: 0, faceMouth: 8, faceMouthWidth: 42, faceMouthY: 46, faceMouthCurve: 10, faceMouthColor: '#39ff6a', faceScanlines: 2, faceScanColor: '#001000', symbolBackground: '#001808'}},
      {id: 'spaceling', name: 'Spaceling', screens: 1, values: {layout: 1, lidColor: '#000000', gazeRangeX: 36, gazeRangeY: 22, gazeSpeed: 40, breathing: 4, emotionMode: 1, weightCheerful: 3, weightWink: 2, weightCurious: 2, weightLove: 1, weightScared: 1, faceColor: '#7bd26a', faceEdge: 22, faceEdgeColor: '#398939', faceEyeShape: 0, faceEyeWidth: 22, faceEyeHeight: 36, faceEyeSpacing: 46, faceEyeY: -14, faceEyeTilt: -24, faceEyeColor: '#101029', faceGlint: 8, faceNose: 0, faceMouth: 1, faceMouthWidth: 18, faceMouthY: 52, faceMouthCurve: 8, faceMouthThickness: 4, faceMouthColor: '#296929'}},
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
    holdBlink: 0, blinkIntervalScale: 1,
  };
  const EMOTIONS = [
    { id: 'joy', name: 'Joy > <', symbol: 1 },
    { id: 'love', name: 'In love', symbol: 2 },
    { id: 'starstruck', name: 'Starstruck', symbol: 3 },
    { id: 'knockout', name: 'Knockout', symbol: 4 },
    { id: 'dizzy', name: 'Dizzy', symbol: 5 },
    { id: 'cheerful', name: 'Cheerful', mood: 0.9, lidLower: 0.62, lidLowerArch: -85, lidUpper: 0.04, pupilScale: 1.12, gazeY: -6 },
    { id: 'wink', name: 'Wink', mood: 0.7, lidLower: 0.55, lidLowerArch: -80, wink: 1 },
    { id: 'sad', name: 'Sad', mood: -1, lidTilt: -40, lidUpper: 0.6, lidLower: 0.2, pupilScale: 1.2, gazeY: 14, speedScale: 0.4, pauseScale: 2.2, rangeScale: 0.5 },
    { id: 'crying', name: 'Crying', mood: -1, mouthOpen: 0.35, lidTilt: -44, lidUpper: 0.64, lidLower: 0.3, pupilScale: 1.25, gazeY: 16, speedScale: 0.35, pauseScale: 2.5, rangeScale: 0.4, tears: 1 },
    { id: 'angry', name: 'Angry', mood: -0.8, lidTilt: 50, lidUpper: 0.66, lidLower: 0.3, pupilScale: 0.7, speedScale: 1.6, pauseScale: 0.5 },
    { id: 'scared', name: 'Scared', mouthOpen: 1, lidUpper: 0, lidLower: 0, pupilScale: 0.45, irisScale: 0.82, jitter: 1.5, holdBlink: 1, speedScale: 2, pauseScale: 0.3 },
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
  const DARK = '#000408';
  const SLIT = (w, size) => ({ pupilForm: 1, pupilSlitWidth: w, pupilSize: size });
  const CLASSIC = [
    ['defaultEye', 'Default', {}],
    ['animeEye', 'Anime', { iris: '#52a1de', irisSize: 94, pupilSize: 40, glintLarge: 22, glintMedium: 10 }],
    ['catEye', 'Cat', { iris: '#cd8d39', ...SLIT(28, 62) }],
    ['doeEye', 'Doe', { iris: '#b47952', irisSize: 86, glintLarge: 20, lidLowerArch: 50 }],
    ['doomEye', 'Doom', { iris: '#b41410', pupilColor: '#ffca00' }],
    ['doomSpiral', 'Doom Spiral', { iris: '#a428b4', irisFill: 1, pupilSpin: 60, pupilSize: 20, spiralDashes: 12, spiralSpin: 120, spiralColor: '#ffffff' }],
    ['dragonEye', 'Dragon', { iris: '#29b639', irisSize: 88, strandCount: 30, ...SLIT(22, 70) }],
    ['goatEye', 'Goat', { iris: '#cdb639', pupilForm: 4, pupilSlitWidth: 40, pupilSize: 50 }],
    ['snakeEye', 'Snake', { iris: '#29a129', irisSize: 64, ...SLIT(18, 52) }],
    ['robotEye', 'Robot', { iris: '#00caff', scleraColor: '#081420', scleraShadow: 0, lidColor: '#293031', pupilForm: 3, pupilSize: 30, pupilColor: '#001418', pupilGlow: 8, pupilGlowColor: '#9cffff', strandCount: 24, ringOneSize: 92, ringOneWidth: 3, ringOneColor: '#00ffff', ringTwoSize: 50, ringTwoWidth: 2, ringTwoColor: '#00a2ff', centreDot: 7, centreDotColor: '#ffffff' }],
    ['scannerEye', 'Scanner', { iris: '#00b6ff', scleraColor: '#081420', scleraShadow: 0, lidColor: '#293031', pupilForm: 3, pupilSize: 26, pupilGlow: 10, pupilGlowColor: '#9cffff', lidUpper: 40, lidLower: 40, lidUpperArch: 0, lidLowerArch: 0, emotionMode: 1, weightSuspicious: 10, emotionPauseMin: 3, emotionPauseMax: 8, ringOneSize: 92, ringOneWidth: 3, ringOneColor: '#00ffff', scanWidth: 2, scanPeriod: 1800, scanColor: '#00ffff' }],
    ['flamingEye', 'Flaming', { iris: '#ff5000', scleraColor: '#180400', scleraShadow: 0, pupilGlow: 18, pupilGlowColor: '#ffd200', veinCount: 12, veinColor: '#ff8100', orbitCount: 10, orbitSize: 3, orbitDistance: 110, orbitSpin: 90, orbitColor: '#ff7900', irisHalo: 5, irisHaloColor: '#ff2000' }],
    ['skullEye', 'Skull', { iris: '#cdcacd', scleraColor: '#181c18', scleraShadow: 0, pupilColor: '#000000' }],
    ['terminatorEye', 'Terminator', { iris: '#cd1410', scleraColor: '#202020', pupilColor: '#ff0000', pupilGlow: 10, pupilGlowColor: '#ff3020' }],
    ['minionEye', 'Minion', { iris: '#2928cd', irisSize: 100, eyeRim: 14, lidColor: '#8b8994' }],
    ['cyberEye', 'Cyber', { iris: '#00b6ff', scleraColor: DARK, scleraShadow: 0, pupilGlow: 14, pupilGlowColor: '#00e6ff', strandCount: 30, irisHalo: 6, irisHaloColor: '#00a2ff' }],
    ['pumpkinEye', 'Pumpkin', { iris: '#de6510', scleraColor: '#291400', scleraShadow: 0, pupilGlow: 6, pupilGlowColor: '#ffb200' }],
    ['spiralEye', 'Spiral', { iris: '#a428b4', irisFill: 1, pupilSpin: 90, pupilSize: 16, spiralDashes: 12, spiralSpin: 120, spiralColor: '#ffffff' }],
    ['heartEye', 'Heart', { iris: '#de2852', pupilForm: 2, pupilSize: 52, pupilColor: '#5a0010', irisOutline: 3 }],
    ['noScleraEye', 'No Sclera', { iris: '#101410', scleraColor: DARK, scleraShadow: 0, irisSize: 110 }],
    ['flatEye', 'Flat', { iris: '#181c18', scleraColor: DARK, scleraShadow: 0, irisSize: 96, strandCount: 0, limbusWidth: 0, glintSmall: 0 }],
    ['glossyEye', 'Glossy', { iris: '#2979cd', irisGradient: 1, glintLarge: 24, glintMedium: 11, glintSmall: 6, pupilGlow: 6, irisHalo: 6, irisHaloColor: '#ffffff' }],
    ['frogEye', 'Frog', { iris: '#29b629', irisSize: 100, pupilForm: 4, pupilSlitWidth: 55 }],
    ['owlEye', 'Owl', { iris: '#cda129', irisSize: 92, pupilSize: 52, limbusWidth: 8 }],
    ['hypnoEye', 'Hypno', { iris: '#a428b4', irisFill: 1, pupilSpin: -120, pupilSize: 10, spiralDashes: 12, spiralSpin: 120, spiralColor: '#ffffff' }],
    ['pulseEye', 'Pulse', { iris: '#b43ccd', breathing: 30, breathingPeriod: 1200 }],
    ['angryEye', 'Angry', { iris: '#cd2829', lidTilt: 50, lidUpper: 38, ...SLIT(30, 44), irisSquash: 62 }],
    ['annoyedEye', 'Annoyed', { iris: '#b45029', lidUpper: 30, lidLower: 10, irisSquash: 70 }],
    ['happyEye', 'Happy', { iris: '#52ca62', lidLower: 25, lidLowerArch: 0, irisSquash: 88 }],
    ['loveEye', 'Love', { iris: '#de2852', pupilForm: 2, pupilSize: 56, irisOutline: 3 }],
    ['sadEye', 'Sad', { iris: '#5265b4', lidTilt: -40, lidUpper: 28, irisSquash: 72 }],
    ['sleepyEye', 'Sleepy', { iris: '#7b798b', lidUpper: 52, lidLower: 10, irisSquash: 48 }],
    ['winkEye', 'Wink', { emotionMode: 1, weightWink: 10, emotionPauseMin: 2, emotionPauseMax: 5 }],
    ['aweEye', 'Awe', { irisSize: 100, glintLarge: 22, glintSmall: 8, irisSquash: 110 }],
    ['dazedEye', 'Dazed', { iris: '#8b65b4', irisFill: 1, pupilSpin: 40, lidUpper: 10, spiralDashes: 12, spiralSpin: 120, spiralColor: '#ffffff' }],
    ['furiousEye', 'Furious', { iris: '#de1c18', lidTilt: 60, lidUpper: 48, bloodshot: 30, veinCount: 8, ...SLIT(26, 44), irisSquash: 52 }],
    ['gleeEye', 'Glee', { iris: '#ffb629', lidLower: 20, glintSmall: 8, irisSquash: 92 }],
    ['scaredEye', 'Scared', { irisSize: 104, pupilSize: 22, irisSquash: 115 }],
    ['squintEye', 'Squint', { iris: '#a47939', lidUpper: 45, lidLower: 30, irisSquash: 42 }],
    ['starstruckEye', 'Starstruck', { iris: '#decaff', irisSize: 92, pupilForm: 6, pupilColor: '#ffd239' }],
    ['surprisedEye', 'Surprised', { irisSize: 102, pupilSize: 24, irisSquash: 112 }],
    ['suspiciousEye', 'Suspicious', { iris: '#62508b', lidUpper: 40, lidLower: 20, lidTilt: 12, irisSquash: 58 }],
    ['worriedEye', 'Worried', { iris: '#628db4', lidTilt: -30, lidUpper: 26, irisSquash: 68 }],
    ['homerEye', 'Homer', { iris: '#101410', scleraColor: '#ffde62', irisSize: 44, pupilSize: 20, strandCount: 0 }],
    ['kennyEye', 'Kenny', { iris: '#181c18', scleraColor: DARK, scleraShadow: 0, irisSize: 60, lidColor: '#f68920', ringAnchor: 1, ringOneSize: 98, ringOneWidth: 4, ringOneColor: '#ff7d00', ringTwoSize: 93, ringTwoWidth: 2, ringTwoColor: '#bd5500' }],
    ['vaderEye', 'Vader', { iris: '#290000', scleraColor: DARK, scleraShadow: 0, pupilColor: '#ff0000', pupilGlow: 10, pupilGlowColor: '#ff2000', ringAnchor: 1, ringOneSize: 99, ringOneWidth: 5, ringOneColor: '#292829' }],
    ['shrekEye', 'Shrek', { iris: '#528d29', scleraColor: '#b4de52', irisSize: 88 }],
    ['wallEEye', 'Wall-E', { iris: '#3965b4', scleraColor: '#393c41', scleraShadow: 0, irisSize: 96, eyeRim: 18, lidColor: '#8b898b', glintLarge: 20, ringOneSize: 96, ringOneWidth: 3, ringOneColor: '#5a5d5a', ringTwoSize: 62, ringTwoWidth: 2, ringTwoColor: '#9c9e9c', centreDot: 5, centreDotColor: '#ffffff' }],
    ['grinchEye', 'Grinch', { iris: '#29b629', scleraColor: '#103c10', lidUpper: 45, lidTilt: 40, irisSquash: 55 }],
    ['lanternEye', 'Lantern', { iris: '#ff8d10', scleraColor: DARK, scleraShadow: 0, pupilGlow: 20, pupilGlowColor: '#ffd241', orbitCount: 6, orbitSize: 3, orbitDistance: 115, orbitSpin: 40, orbitColor: '#7bff52', irisHalo: 6, irisHaloColor: '#18a210' }],
    ['fishEye', 'Fish', { iris: '#52a1cd', irisSize: 72, lidUpper: 25, irisSquash: 75 }],
    ['fuzzEye', 'Fuzz', { iris: '#a4a1a4', glintSmall: 8, strandCount: 40 }],
    ['naugaEye', 'Nauga', { iris: '#cd5029', irisSize: 56 }],
    ['newtEye', 'Newt', { iris: '#39b652', irisSize: 68, ...SLIT(24, 48) }],
    ['reflectEye', 'Reflect', { iris: '#b4cade', glintArcWidth: 10, pupilGlow: 6, glintSmall: 8, irisHalo: 6, irisHaloColor: '#c5c6c5' }],
    ['spikeEye', 'Spike', { iris: '#cd2829', scleraColor: DARK, scleraShadow: 0, pupilForm: 6, pupilSpin: 30, orbitCount: 8, orbitSize: 4, orbitDistance: 112, orbitSpin: 60, orbitColor: '#ff3c10' }],
    ['toonEye', 'Toon', { iris: '#2950cd', irisSize: 88, limbusWidth: 10, limbusColor: '#000000', strandCount: 0, ringOneSize: 102, ringOneWidth: 3, ringOneColor: '#000000', ringTwoSize: 107, ringTwoWidth: 2, ringTwoColor: '#ffffff' }],
    ['bigBlue', 'Big Blue', { iris: '#2950de', irisSize: 112 }],
    ['m4Hazel', 'M4 Hazel', { iris: '#b48d39', irisSize: 84, glintSmall: 6 }],
    ['rainbowEye', 'Rainbow', { irisFill: 1, irisOuterColor: '#ff40c5', irisInnerColor: '#41c2ff', pupilSpin: 45, irisHueSpeed: 90 }],
  ];

  // Colour select (legacy "color:" option). "preset" keeps the design's colours.
  const COLORS = [
    ['preset', null], ['brown', '#946529'], ['blue', '#2950b4'], ['green', '#29a139'], ['hazel', '#b48d39'],
    ['red', '#cd2829'], ['yellow', '#deca29'], ['purple', '#a428b4'], ['cyan', '#00b6cd'], ['white', '#dedede'],
    ['black', '#181c18'], ['orange', '#de6510'],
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
    return { id, name, classic: true, values };
  });

  // ---------------------------------------------------------------------------
  // Derived tables and helpers
  // ---------------------------------------------------------------------------
  const PARAMS = [];
  SCHEMA.forEach((sec) => sec.items.forEach((it) => { if (it.k) PARAMS.push(Object.assign({ section: sec.id }, it)); }));
  const PARAM_BY_KEY = {};
  PARAMS.forEach((p) => { PARAM_BY_KEY[p.k] = p; });
  const DEFAULTS = {};
  PARAMS.forEach((p) => { DEFAULTS[p.k] = p.d; });

  const GROUPS = RICH_GROUPS.concat([{ id: 'originals', name: 'Original / Classic', kind: 'eyes', presets: classicPresets }]);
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
    COLORS, MOTIONS, tintValues, hexToRgb, rgbToHex, design, snake,
  };
});
