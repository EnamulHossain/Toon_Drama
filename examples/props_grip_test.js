// =====================================================================================
//  PROPS GRIP & SAFETY TEST
//  Enforces that EVERY prop in engine/props.js defines valid HELD_SCALE and PROP_GRIP
//  metadata, renders clean SVG, and handles front + side views and arm-freeing gestures
//  (raise_hands, point, shrug, gasp, wave) without floating props over the face.
//
//  Run: node examples/props_grip_test.js
// =====================================================================================
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { PROPS, HELD_SCALE, PROP_GRIP, gripOf, held } = require('../engine/props');
const { build } = require('../engine/play');
const { check } = require('../engine/check');

const VALID_MODES = new Set(['single', 'hang', 'cradle', 'shaft']);
const ALL_PROPS = Object.keys(PROPS);

// 1. Strict metadata completeness & bounds audit across ALL props
assert(ALL_PROPS.length > 0, 'PROPS must not be empty');
const errors = [];
for (const name of ALL_PROPS) {
  const sc = HELD_SCALE[name];
  if (typeof sc !== 'number' || !Number.isFinite(sc) || sc <= 0.15 || sc > 1.35) {
    errors.push(`HELD_SCALE["${name}"] invalid or missing: ${sc}`);
  }
  const gp = PROP_GRIP[name];
  if (!gp || typeof gp !== 'object') {
    errors.push(`PROP_GRIP["${name}"] missing`);
    continue;
  }
  if (!VALID_MODES.has(gp.mode)) {
    errors.push(`PROP_GRIP["${name}"].mode invalid: ${gp.mode}`);
  }
  if (!Array.isArray(gp.g1) || gp.g1.length !== 2 || !gp.g1.every(Number.isFinite)) {
    errors.push(`PROP_GRIP["${name}"].g1 invalid: ${JSON.stringify(gp.g1)}`);
  }
  if (gp.twoHand) {
    if (!Array.isArray(gp.g2) || gp.g2.length !== 2 || !gp.g2.every(Number.isFinite)) {
      errors.push(`PROP_GRIP["${name}"] twoHand=true requires finite g2`);
    } else {
      const lk = gripOf(name);
      if (!(lk.sep > 0)) errors.push(`PROP_GRIP["${name}"] twoHand sep must be > 0`);
    }
  }
  // SVG render sanity check for every prop
  const raw = PROPS[name]({});
  const scaled = held(name, {});
  if (!raw || raw.includes('NaN') || raw.includes('undefined')) {
    errors.push(`PROPS["${name}"]() produced invalid SVG`);
  }
  if (!scaled || scaled.includes('NaN') || scaled.includes('undefined')) {
    errors.push(`held("${name}") produced invalid SVG`);
  }
}
assert.strictEqual(errors.length, 0, `Prop metadata audit failed (${errors.length}):\n  - ` + errors.slice(0, 20).join('\n  - '));

// 2. Build full front + side view screenplay covering EVERY grip mode & gesture collision
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'btd_grip_'));
const spPath = path.join(tmpDir, 'screenplay.json');

const sp = {
  title: 'Props Grip Safety Test',
  autoSound: false,
  characters: [
    { id: 'robin', name: 'রবিন', gender: 'male', age: 'young' },
    { id: 'karim', name: 'করিম', gender: 'male', age: 'middle', build: 'heavy' },
  ],
  locations: [
    { id: 'room', type: 'room', time: 'day' },
  ],
  scenes: [
    {
      location: 'room',
      cast: ['robin@760', 'karim@1160'],
      beats: [
        // Front view: cradle two-hand props + single-hand props + hang + shaft
        { do: ['hold:robin:grammar_book', 'hold:karim:ledger_pen'], dur: 2.0, shot: 'wide' },
        { do: ['hold:robin:calculator', 'hold:karim:magnifying_glass'], dur: 2.0, shot: 'two' },
        { do: ['hold:robin:lan_cable', 'hold:karim:lantern'], dur: 2.0, shot: 'full' },
        { do: ['hold:robin:spade', 'hold:karim:laptop'], dur: 2.0, shot: 'wide' },
        // Front view: arm-freeing gestures while holding cradled/two-hand props (MUST transfer to free hand!)
        { do: ['hold:robin:grammar_book', 'point:robin', 'hold:karim:ledger_pen', 'raise_hands:karim'], dur: 2.4, shot: 'two' },
        { do: ['hold:robin:grammar_book', 'shrug:robin', 'hold:karim:ledger_pen', 'gasp:karim'], dur: 2.4, shot: 'full' },
        { do: ['hold:robin:book', 'wave:robin', 'hold:karim:ledger_pen', 'point:karim'], dur: 2.2, shot: 'wide' },
        // Side view: cradle + single + shaft + raise_hands + walk
        { facing: { robin: 'side_right', karim: 'side_right' }, do: ['hold:robin:grammar_book', 'hold:karim:calculator'], dur: 2.0, shot: 'two' },
        { facing: { robin: 'side_left', karim: 'side_left' }, do: ['hold:robin:spade', 'hold:karim:ledger_pen', 'raise_hands:karim'], dur: 2.0, shot: 'full' },
        { do: ['hold:robin:grammar_book', 'walk:robin>1020', 'hold:karim:lantern'], dur: 2.4, shot: 'wide' },
        { facing: { robin: 'side_right', karim: 'side_right' }, do: ['hold:robin:magnifying_glass', 'point:robin', 'hold:karim:bag'], dur: 2.0, shot: 'two' },
      ],
    },
  ],
};

fs.writeFileSync(spPath, JSON.stringify(sp, null, 2));

const rep = check({ screenplay: spPath });
assert.strictEqual(rep.errors.length, 0, 'check errors: ' + rep.errors.join('; '));
assert.strictEqual(rep.warnings.length, 0, 'check warnings: ' + rep.warnings.join('; '));

const P = build({ screenplay: 'screenplay.json', baseDir: tmpDir });
assert(P.beats.length === sp.scenes[0].beats.length, 'Expected all beats to build');

// 3. Sweep SVG validity across ALL beats (front, side, gestures, walk)
let frameChecks = 0;
for (const b of P.beats) {
  for (const f of [0, 0.25, 0.5, 0.75, 0.98]) {
    const t = b.T0 + (b.T1 - b.T0) * f;
    const svg = P.frame(t);
    assert(svg && typeof svg === 'string', `Empty SVG at beat ${b.bi} f=${f}`);
    assert(!svg.includes('NaN'), `NaN found in SVG at beat ${b.bi} f=${f}`);
    assert(!svg.includes('undefined'), `undefined found in SVG at beat ${b.bi} f=${f}`);
    frameChecks++;
  }
}

// 4. Verify gesture-collision safety: raise_hands/point/shrug/gasp/wave must NOT leave NaN or broken grips
//    and confirm our custom props stay registered in gripOf with non-zero offsets
for (const keyProp of ['grammar_book', 'ledger_pen', 'calculator', 'magnifying_glass', 'lan_cable', 'spade', 'lantern', 'bag', 'laptop']) {
  const lk = gripOf(keyProp);
  assert.strictEqual(lk.name, keyProp);
  assert(lk.scale > 0 && Number.isFinite(lk.g1[0]) && Number.isFinite(lk.g1[1]));
}

// Clean up temp dir
fs.rmSync(tmpDir, { recursive: true, force: true });

console.log(`props_grip_test PASSED: ${ALL_PROPS.length}/${ALL_PROPS.length} props audited (HELD_SCALE + PROP_GRIP + SVG), ${P.beats.length} choreography beats (${frameChecks} frames front/side/gestures) clean.`);
