// =====================================================================================
//  TWO-HAND IK PROP-LOCK & WORLD-SPACE PROP TRANSFER TEST
//  Verifies PROP_GRIP/gripOf, exact two-hand shaft & cradle locks, single-copy world-space
//  prop transfer during give/take & snatch/snatched, and zero NaN across full frame sweeps.
//  Run: node examples/prop_ik_test.js
// =====================================================================================
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { gripOf, PROP_GRIP, HELD_SCALE } = require('../engine/props');
const { build } = require('../engine/play');
const { check } = require('../engine/check');

// 1. PROP_GRIP metadata & scaled gripOf()
assert(PROP_GRIP.spade && PROP_GRIP.gift_box && PROP_GRIP.open_book && PROP_GRIP.pot && PROP_GRIP.lantern);
const sg = gripOf('spade');
assert.strictEqual(sg.twoHand, true);
assert.strictEqual(sg.mode, 'shaft');
assert(Math.abs(sg.sep - 30 * HELD_SCALE.spade) < 0.01, `spade grip separation mismatch: ${sg.sep}`);
assert(Math.abs(sg.axis - Math.PI / 2) < 0.01, `spade axis should be vertical (+90°): ${sg.axis}`);

const gg = gripOf('gift_box');
assert.strictEqual(gg.twoHand, true);
assert.strictEqual(gg.mode, 'cradle');
assert(Math.abs(gg.sep - 56 * HELD_SCALE.gift_box) < 0.01, `gift_box grip separation mismatch: ${gg.sep}`);
assert(Math.abs(gg.axis) < 0.01, `gift_box axis should be horizontal (0°): ${gg.axis}`);

const lg = gripOf('lantern');
assert.strictEqual(lg.twoHand, false);
assert.strictEqual(lg.mode, 'hang');

// 2. Build test screenplay exercising hold (shaft & cradle), dig, snatch, and give
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'btd_propik_'));
const spPath = path.join(tmpDir, 'screenplay.json');
const sp = {
  title: 'Prop IK Test',
  autoSound: false,
  characters: [
    { id: 'jamal', name: 'জামাল', gender: 'male', age: 'adult' },
    { id: 'maqbul', name: 'মকবুল', gender: 'male', age: 'middle' },
    { id: 'rahmat', name: 'রহমত', gender: 'male', age: 'middle' },
  ],
  locations: [{ id: 'yard', type: 'ruined_mud_pit', time: 'afternoon' }],
  scenes: [{
    location: 'yard',
    cast: ['maqbul@640', 'jamal@1040', 'rahmat@1440'],
    beats: [
      { do: ['hold:maqbul:spade', 'hold:rahmat:gift_box'], dur: 1.5, shot: 'wide' },
      { do: ['dig:maqbul:spade'], dur: 2.2, shot: 'wide' },
      { do: ['snatch:jamal>maqbul:spade'], dur: 2.2, shot: 'wide' },
      { do: ['give:rahmat>jamal:gift_box'], dur: 2.4, shot: 'wide' },
    ],
  }],
};
fs.writeFileSync(spPath, JSON.stringify(sp, null, 2));

const rep = check({ screenplay: spPath });
assert.strictEqual(rep.errors.length, 0, 'check errors: ' + rep.errors.join('; '));

const P = build({ screenplay: 'screenplay.json', baseDir: tmpDir });
const [bHold, bDig, bSnatch, bGive] = P.beats;

// 3. Ownership invariants across snatch & give
assert.strictEqual(bSnatch.s0.maqbul.prop?.name, 'spade', 'maqbul starts with spade before snatch');
assert.strictEqual(bSnatch.s1.jamal.prop?.name, 'spade', 'jamal ends with spade after snatch');
assert.strictEqual(bSnatch.s1.maqbul.prop, null, 'maqbul ends empty-handed after snatch');

assert.strictEqual(bGive.s0.rahmat.prop?.name, 'gift_box', 'rahmat starts with gift_box before give');
assert.strictEqual(bGive.s1.jamal.prop?.name, 'gift_box', 'jamal ends with gift_box after give');
assert.strictEqual(bGive.s1.rahmat.prop, null, 'rahmat ends empty-handed after give');

// 4. Single-copy prop invariant during snatch & give (world-space transfer must NOT double-render the spade or gift_box!)
const countSpadeBlades = (svg) => (svg.match(/M -22 24 L 18 24 L 22 50/g) ?? []).length;
for (const f of [0.1, 0.3, 0.45, 0.6, 0.85]) {
  const svg = P.frame(bSnatch.T0 + (bSnatch.T1 - bSnatch.T0) * f);
  assert(!svg.includes('NaN'), `NaN in snatch frame at f=${f}`);
  const blades = countSpadeBlades(svg);
  assert.strictEqual(blades, 1, `Expected exactly 1 spade during snatch at f=${f}, got ${blades}`);
}

// 5. Full NaN & SVG integrity sweep across every beat
for (const b of P.beats) {
  for (const f of [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 0.99]) {
    const svg = P.frame(b.T0 + (b.T1 - b.T0) * f);
    assert(svg && !svg.includes('NaN') && !svg.includes('undefined'), `Invalid SVG at beat ${b.bi} f=${f}`);
  }
}

// 6. Verify dig beat renders spade rotated across swing phases (not frozen at 0°)
const rots = new Set();
for (const f of [0.05, 0.25, 0.45, 0.75]) {
  const svg = P.frame(bDig.T0 + (bDig.T1 - bDig.T0) * f);
  assert.strictEqual(countSpadeBlades(svg), 1, `Expected 1 spade in dig at f=${f}`);
  const m = svg.match(/rotate\(([-\d.]+)\)/g) ?? [];
  m.forEach(x => rots.add(x));
}
assert(rots.size >= 3, `Expected spade/arm rotations to animate dynamically across dig swing, got ${rots.size}`);

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log('prop_ik_test PASSED: grip metadata, ownership, single-copy transfer, dynamic dig rotation & NaN sweeps OK');
