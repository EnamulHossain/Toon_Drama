// =====================================================================================
//  AUTO SUB-BEAT SPLIT TEST
//  Verifies multi-action beats automatically compile into crisp subCuts camera phases
//  (e.g. two-shot snatch -> wide pit descent), respect opt-out flags, keep duration
//  & framing invariants, and render cleanly with zero NaN.
//  Run: node examples/auto_split_test.js
// =====================================================================================
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { build } = require('../engine/play');
const { check } = require('../engine/check');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'btd_split_'));
const spPath = path.join(tmpDir, 'screenplay.json');

const sp = {
  title: 'Auto Split Test',
  autoSound: false,
  characters: [
    { id: 'jamal', name: 'জামাল', gender: 'male', age: 'adult' },
    { id: 'maqbul', name: 'মকবুল', gender: 'male', age: 'middle' },
  ],
  locations: [{ id: 'pit', type: 'ruined_mud_pit', time: 'dusk' }],
  scenes: [{
    location: 'pit',
    cast: ['maqbul@760', 'jamal@1140'],
    beats: [
      // Beat 0: snatch -> descend (auto-splits into TWO camera phases: two-shot -> wide!)
      { by: 'jamal', vo: true, say: 'জামাল শাবলটা কেড়ে নিয়ে গর্তে নেমে পড়লেন।', do: ['snatch:jamal>maqbul:spade', 'then', 'descend:jamal:pit'], dur: 4.8, shot: 'wide' },
      // Beat 1: same actions, but opted out with autoSplit: false
      { by: 'jamal', vo: true, say: 'মকবুল উঠে এলেন।', do: ['climb_out:jamal>1280', 'then', 'grab_shoulder:maqbul>jamal'], autoSplit: false, dur: 4.8, shot: 'wide' },
      // Beat 2: single action (should NOT split)
      { by: 'maqbul', vo: true, say: 'মকবুল দাঁড়িয়ে রইলেন।', do: ['dig:maqbul:spade'], dur: 3.0, shot: 'wide' },
      // Beat 3: continuous camera sweep (drone_pan / pan) should NOT be interrupted by auto-split
      { do: ['snatch:jamal>maqbul:spade', 'then', 'descend:jamal:pit'], move: 'drone_pan', dur: 4.5, shot: 'wide' },
    ],
  }],
};
fs.writeFileSync(spPath, JSON.stringify(sp, null, 2));

const rep = check({ screenplay: spPath });
assert.strictEqual(rep.errors.length, 0, 'check errors: ' + rep.errors.join('; '));
// Because Beat 0 is auto-split into 2 camera cuts, validator should NOT complain about missing sub-beat split on Beat 0!
assert(!rep.hints.some(h => h.includes('scene 0 beat 0') && h.includes('distinct actions')), 'auto-split beat should suppress redundant multi-action split hint');

const P = build({ screenplay: 'screenplay.json', baseDir: tmpDir });
const [bSplit, bOptOut, bSingle, bSweep] = P.beats;

// 1. Beat 0 auto-split into two-shot (snatch) -> wide (descend)
assert(Array.isArray(bSplit.subCuts) && bSplit.subCuts.length === 2, `Expected 2 subCuts on beat 0, got ${bSplit.subCuts?.length}`);
assert.strictEqual(bSplit.subCuts[0].act, 'snatch');
assert.strictEqual(bSplit.subCuts[0].shot, 'two');
assert.strictEqual(bSplit.subCuts[1].act, 'descend');
assert.strictEqual(bSplit.subCuts[1].shot, 'wide');
assert(bSplit.subCuts[0].t1 - bSplit.subCuts[0].t0 >= 1.15, 'first sub-cut must last >= 1.15s');
assert(bSplit.subCuts[1].t1 - bSplit.subCuts[1].t0 >= 1.15, 'second sub-cut must last >= 1.15s');
assert(Math.abs(bSplit.subCuts[0].t1 - bSplit.subCuts[1].t0) < 0.01, 'sub-cuts must be contiguous');

// 2. Opt-out, single-action, and continuous camera sweep beats stay unsplit
assert.strictEqual(bOptOut.subCuts, null, 'autoSplit: false must disable splitting');
assert.strictEqual(bSingle.subCuts, null, 'single-action beat must not split');
assert.strictEqual(bSweep.subCuts, null, 'continuous drone_pan/pan beat must not split');

// 3. Camera zoom/frame genuinely cuts between phase 0 (tight two-shot) and phase 1 (wide pit shot)
const f0 = P.frame(bSplit.T0 + 0.4);
const f1 = P.frame(bSplit.T1 - 0.4);
assert(f0 && f1 && !f0.includes('NaN') && !f1.includes('NaN'), 'both sub-cut frames must render cleanly');
assert(f0 !== f1, 'camera cut must produce distinct framing across sub-cut phases');

// 4. Full NaN sweep across boundary frames
for (const frac of [0, 0.25, 0.49, 0.5, 0.51, 0.75, 0.99]) {
  const svg = P.frame(bSplit.T0 + (bSplit.T1 - bSplit.T0) * frac);
  assert(svg && !svg.includes('NaN') && !svg.includes('undefined'), `invalid SVG at f=${frac}`);
}

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log('auto_split_test PASSED: phase detection, shot pairing, opt-out, duration guards & camera cut sweeps OK');
