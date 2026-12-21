// =====================================================================================
//  VOICE-AWARE ACTION VALIDATOR TEST
//  Verifies Bangla verb detection, negation/prohibition guards, missing-action warnings,
//  multi-action split hints, duration feasibility checks, and integration with check.js.
//  Run: node examples/action_validator_test.js
// =====================================================================================
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { detectActions, validateActions } = require('../engine/action_validator');
const { check } = require('../engine/check');

// 1. Direct Bangla phrase detection & negation guards
const h1 = detectActions('কিন্তু জামাল চাচা রেগে গিয়ে মকবুল মিয়ার হাত থেকে শাবলটা কেড়ে নিয়ে নিজেই গর্তে নেমে পড়লেন।');
assert.deepStrictEqual(h1.map(h => h.rule.id).sort(), ['descend_pit', 'snatch'], 'must detect both snatch and descend_pit');

const hNeg1 = detectActions('কিন্তু পশ্চিমের ওই পুরোনো মাটির ঘরটার মেঝেতে কখনো কোদাল চালাবি না রে ভাই।');
assert.strictEqual(hNeg1.length, 0, 'prohibition "কখনো কোদাল চালাবি না" must NOT trigger dig warning');

const hNeg2 = detectActions('তারা আর এক কোপও মারবে না।');
assert.strictEqual(hNeg2.length, 0, 'negated sentence must NOT trigger warning');

const hFaint = detectActions('ভয় পেয়ে দাদিমা হঠাৎ অজ্ঞান হয়ে গেলেন।');
assert(hFaint.some(h => h.rule.id === 'faint'), 'must detect faint');

const hDig = detectActions('মালিহা হাঁটু গেড়ে বসে খালি নখে মাটি খুঁড়তে লাগল।');
assert(hDig.some(h => h.rule.id === 'dig'), 'must detect dig / kneel_dig');

const hGrab = detectActions('তানভীর ছুটে গিয়ে মালিহার কাঁধ ধরে ঝাঁকালো।');
assert(hGrab.some(h => h.rule.id === 'grab_shoulder') && hGrab.some(h => h.rule.id === 'run'), 'must detect grab_shoulder and run');

// 2. Integration with check(): flags missing descend_pit & multi-action hint
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'btd_aval_'));
const spPath = path.join(tmpDir, 'screenplay.json');
const sp = {
  title: 'Validator Test',
  autoSound: false,
  characters: [
    { id: 'jamal', name: 'জামাল', gender: 'male', age: 'adult' },
    { id: 'maqbul', name: 'মকবুল', gender: 'male', age: 'middle' },
  ],
  locations: [{ id: 'pit', type: 'ruined_mud_pit', time: 'dusk' }],
  scenes: [{
    location: 'pit',
    cast: ['maqbul@760', 'jamal@1120'],
    beats: [
      // Missing descend! Only has snatch.
      { by: 'jamal', vo: true, say: 'জামাল শাবলটা কেড়ে নিয়ে গর্তে নেমে পড়লেন।', do: ['snatch:jamal>maqbul:spade'], dur: 3.5, shot: 'wide' },
      // Complete & valid! Both snatch and descend present.
      { by: 'jamal', vo: true, say: 'জামাল শাবলটা কেড়ে নিয়ে গর্তে নেমে পড়লেন।', do: ['snatch:jamal>maqbul:spade', 'then', 'descend:jamal:pit'], dur: 4.5, shot: 'wide' },
      // Too short for faint!
      { by: 'maqbul', vo: true, say: 'মকবুল হঠাৎ অজ্ঞান হয়ে গেলেন।', do: ['faint:maqbul'], dur: 1.0, shot: 'wide' },
    ],
  }],
};
fs.writeFileSync(spPath, JSON.stringify(sp, null, 2));

const rep = check({ screenplay: spPath });
assert.strictEqual(rep.errors.length, 0, 'validator emits warnings/hints, never hard errors');
assert(rep.warnings.some(w => w.includes('scene 0 beat 0') && w.includes('descend:actor:pit')), 'must warn about missing descend in beat 0: ' + rep.warnings.join(' | '));
assert(!rep.warnings.some(w => w.includes('scene 0 beat 1') && w.includes('but "do" has no matching action')), 'beat 1 has both snatch & descend so must NOT warn missing action');
assert(rep.hints.some(h => h.includes('scene 0 beat 0') && h.includes('distinct actions')), 'must hint about multi-action split on beat 0');
// Direct duration feasibility check (1.0s beat for 1.75s faint)
const rushedWarns = [];
validateActions({ beats: [{ si: 0, bi: 2, T0: 0, T1: 1.0, say: 'মকবুল হঠাৎ অজ্ঞান হয়ে গেলেন।', s0: { maqbul: { vis: true } }, do: ['faint:maqbul'] }] }, {}, { W: (m) => rushedWarns.push(m) });
assert(rushedWarns.some(w => w.includes('scene 0 beat 2') && w.includes('need ~')), 'must warn when faint beat is too short: ' + rushedWarns.join(' | '));

// 3. Opt-out flag validateActions: false
const optOut = validateActions({ beats: [{ si: 0, bi: 0, T0: 0, T1: 1, say: 'অজ্ঞান', s0: { a: { vis: true } }, do: [] }] }, { validateActions: false });
assert.strictEqual(optOut.missing, 0);

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log('action_validator_test PASSED: Bangla detection, negation guards, missing-action, multi-action hints & duration checks OK');
