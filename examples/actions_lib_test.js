// =====================================================================================
//  PHYSICAL ACTIONS LIBRARY TEST
//  Verifies lie_down, lean, peek, kneel_dig, grab_shoulder (:shake), stagger (:uncanny),
//  and faint (drops prop, transitions to lie + sleep).
//  Run: node examples/actions_lib_test.js
// =====================================================================================
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { build } = require('../engine/play');
const { check } = require('../engine/check');
const { CATALOG } = require('../engine/catalog');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'btd_acts_'));
const spPath = path.join(tmpDir, 'screenplay.json');

const sp = {
  title: 'Actions Library Test',
  autoSound: false,
  characters: [
    { id: 'tanvir', name: 'তানভীর', gender: 'male', age: 'young' },
    { id: 'maliha', name: 'মালিহা', gender: 'female', age: 'teen' },
    { id: 'jamal', name: 'জামাল', gender: 'male', age: 'adult' },
    { id: 'dadima', name: 'দাদিমা', gender: 'female', age: 'elder', headwear: 'ghomta' },
  ],
  locations: [
    { id: 'room', type: 'room', time: 'night' },
    { id: 'yard', type: 'mossy_graveyard_fog', time: 'night' },
  ],
  scenes: [
    {
      location: 'room',
      cast: ['tanvir@600', 'dadima@1080', 'jamal@1420'],
      beats: [
        { do: ['lean:dadima:left', 'peek:tanvir:right'], dur: 2.0, shot: 'wide' },
        { do: ['lie_down:tanvir:bed'], dur: 2.8, shot: 'wide' },
        { do: ['hold:jamal:lantern', 'faint:jamal:right'], dur: 2.4, shot: 'wide' },
      ],
    },
    {
      location: 'yard',
      cast: ['maliha@560', 'tanvir@1280'],
      beats: [
        { do: ['stagger:maliha>920:uncanny'], dur: 4.5, shot: 'wide' },
        { do: ['kneel_dig:maliha'], dur: 2.6, shot: 'wide' },
        { do: ['grab_shoulder:tanvir>maliha:shake'], dur: 3.0, shot: 'wide' },
      ],
    },
  ],
};

fs.writeFileSync(spPath, JSON.stringify(sp, null, 2));

// 1. All 7 new actions are registered in CATALOG for editor picker & docs
const ids = new Set(CATALOG.flatMap(g => g.items.map(i => i.id)));
for (const act of ['lie_down', 'lean', 'peek', 'kneel_dig', 'grab_shoulder', 'stagger', 'faint']) {
  assert(ids.has(act), `Action "${act}" must be registered in engine/catalog.js`);
}

// 2. check() passes with zero errors and zero warnings
const rep = check({ screenplay: spPath });
assert.strictEqual(rep.errors.length, 0, 'check errors: ' + rep.errors.join('; '));
assert.strictEqual(rep.warnings.length, 0, 'check warnings: ' + rep.warnings.join('; '));

// 3. Build & assert state invariants
const P = build({ screenplay: 'screenplay.json', baseDir: tmpDir });
const [bLeanPeek, bLie, bFaint, bStagger, bKneelDig, bGrab] = P.beats;

assert.strictEqual(bLie.s1.tanvir.post, 'lie', 'lie_down:bed must end in lie posture');
assert(bLie.s1.tanvir.bed !== null, 'lie_down:bed in room must attach to bed');

assert.strictEqual(bFaint.s1.jamal.post, 'lie', 'faint must end in lie posture');
assert.strictEqual(bFaint.s1.jamal.sleep, true, 'faint must end unconscious (sleep: true)');
assert.strictEqual(bFaint.s1.jamal.prop, null, 'faint must drop held prop');

assert(bStagger.s1.maliha.x > bStagger.s0.maliha.x + 250, 'stagger must move maliha forward');
assert(bStagger.tl.maliha.some(s => s.uncanny === true), 'stagger:uncanny must set uncanny stepped flag');

assert.strictEqual(bKneelDig.s1.maliha.post, 'kneel', 'kneel_dig must transition maliha to kneel');
assert(bKneelDig.anim.some(a => a.type === 'kneel_dig' && a.id === 'maliha'), 'kneel_dig anim must be scheduled');

assert(bGrab.tl.tanvir.some(s => s.act === 'grab_shoulder'), 'grab_shoulder segment must exist on tanvir');
assert(bGrab.tl.maliha.some(s => s.act === 'shaken'), 'shaken segment must exist on maliha with :shake');

// 4. Full SVG integrity & NaN sweep across all beats
for (const b of P.beats) {
  for (const f of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) {
    const svg = P.frame(b.T0 + (b.T1 - b.T0) * f);
    assert(svg && !svg.includes('NaN') && !svg.includes('undefined'), `Invalid SVG at scene ${b.si} beat ${b.bi} f=${f}`);
  }
}

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log('actions_lib_test PASSED: all 7 physical actions, catalog entries, states & NaN sweeps OK');
