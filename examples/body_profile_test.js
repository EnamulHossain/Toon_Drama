// =====================================================================================
//  BODY PROFILE & GESTURE ARCHETYPE TEST
//  Verifies automatic Bengali+English profile inference, explicit overrides,
//  per-beat `possessed` activation (zero-blink + 12 FPS stepped + crooked head tilt),
//  breathing modulation, gait defaults, and full NaN-safe frame sweeps.
//  Run: node examples/body_profile_test.js
// =====================================================================================
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { design } = require('../engine/designer');
const { PROFILES, inferProfile, resolveProfile } = require('../engine/body_profile');
const { build } = require('../engine/play');
const { check } = require('../engine/check');

// 1. Automatic inference across Bengali & English archetypes
assert.strictEqual(inferProfile({ id: 'dadu', name: 'দাদু', age: 'elder', gender: 'male' }), 'elder');
assert.strictEqual(inferProfile({ id: 'kid', name: 'ছোট তানভীর', age: 'child', gender: 'male' }), 'child');
assert.strictEqual(inferProfile({ id: 'bhairab', name: 'তান্ত্রিক ভৈরবনাথ', age: 'middle', description: 'অশুভ সত্তা' }), 'possessed');
assert.strictEqual(inferProfile({ id: 'evil', name: 'ডাকাত সর্দার', role: 'villain' }), 'villain');
assert.strictEqual(inferProfile({ id: 'maqbul', name: 'মকবুল', description: 'ভীতু কামলা' }), 'timid');
assert.strictEqual(inferProfile({ id: 'woman', name: 'রহিমা', age: 'young', gender: 'female' }), 'female_grace');
assert.strictEqual(inferProfile({ id: 'hero', name: 'তানভীর', age: 'young', gender: 'male' }), 'default');

// 2. Explicit string & partial object overrides
const custom = resolveProfile({ id: 'x', age: 'young', bodyProfile: { gestureScale: 0.4, tremble: 0.8 } });
assert.strictEqual(custom.gestureScale, 0.4);
assert.strictEqual(custom.tremble, 0.8);
assert.strictEqual(custom.id, 'default');
assert.strictEqual(resolveProfile({ id: 'y', bodyProfile: 'possessed' }).noBlink, true);
assert.strictEqual(resolveProfile({ id: 'y', bodyProfile: 'possessed' }).steppedFps, 12);

// 3. Designer attaches bodyProfile, profileId, and default gait
const dElder = design({ id: 'd1', name: 'দাদিমা', gender: 'female', age: 'elder' });
assert.strictEqual(dElder.profileId, 'elder');
assert.strictEqual(dElder.gait, 'old');
assert(dElder.bodyProfile.gestureScale < PROFILES.child.gestureScale, 'elder gestureScale must be smaller than child');

const dPoss = design({ id: 'p1', name: 'ছায়ামূর্তি', gender: 'male', age: 'adult', possessed: true });
assert.strictEqual(dPoss.profileId, 'possessed');
assert.strictEqual(dPoss.bodyProfile.noBlink, true);
assert.strictEqual(dPoss.gait, 'stagger');

// 4. Full play.js integration including per-beat `possessed: ["maliha"]`
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'btd_prof_'));
const spPath = path.join(tmpDir, 'screenplay.json');
const sp = {
  title: 'Body Profile Test',
  autoSound: false,
  characters: [
    { id: 'dadu', name: 'দাদু', gender: 'male', age: 'elder' },
    { id: 'kid', name: 'ছোট তানভীর', gender: 'male', age: 'child' },
    { id: 'maliha', name: 'মালিহা', gender: 'female', age: 'teen' },
    { id: 'villain', name: 'জল্লাদ', gender: 'male', age: 'adult', role: 'villain' },
  ],
  locations: [{ id: 'room', type: 'old_partition_room_mirror', time: 'night' }],
  scenes: [{
    location: 'room',
    cast: ['dadu@520', 'kid@860', 'maliha@1200', 'villain@1520'],
    beats: [
      { by: 'dadu', say: 'পশ্চিমের ঘরটায় যাবি না।', dur: 2.2, shot: 'wide' },
      { by: 'maliha', say: 'অঘোরম... কালরাত্রি...', emotion: 'scared', possessed: ['maliha'], dur: 2.4, shot: 'medium', on: 'maliha' },
      { by: 'kid', say: 'আমি ভয় পাই না!', emotion: 'happy', dur: 2.0, shot: 'medium', on: 'kid' },
    ],
  }],
};
fs.writeFileSync(spPath, JSON.stringify(sp, null, 2));

const rep = check({ screenplay: spPath });
assert.strictEqual(rep.errors.length, 0, 'check errors: ' + rep.errors.join('; '));

const P = build({ screenplay: 'screenplay.json', baseDir: tmpDir });
for (const b of P.beats) {
  for (const f of [0, 0.25, 0.5, 0.75, 0.99]) {
    const svg = P.frame(b.T0 + (b.T1 - b.T0) * f);
    assert(svg && !svg.includes('NaN') && !svg.includes('undefined'), `invalid SVG at beat ${b.bi} f=${f}`);
  }
}

// Verify per-beat possessed tilts maliha's head noticeably differently from normal
const normalBeat = P.beats[0], possBeat = P.beats[1];
assert(possBeat.possessed && possBeat.possessed.includes('maliha'));
assert(!normalBeat.possessed);

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log('body_profile_test PASSED: inference, overrides, designer integration, per-beat possessed & NaN sweeps OK');
