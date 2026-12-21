// Smoke & regression test for Item #10: Plan-to-screenplay smart auto-mapping (visualplan.js + start.js).
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const VP = require('../engine/visualplan');
const ST = require('../engine/start');
const { check } = require('../engine/check');
const { PROPS } = require('../engine/props');
const envs = require('../engine/envs');

// 1. Bengali nukta normalization
assert.strictEqual(VP.normBn('কুয়াশাচ্ছন্ন মাটির বাড়ি'), VP.normBn('কুয়াশাচ্ছন্ন মাটির বাড়ি'));

// 2. Modern location mapping (horror, panoramic drone, gaming, bus, village + fallback)
const locCases = [
  ['শিমুলতলী গ্রাম ও বাঁশঝাড়, ভোর। বটগাছের ছায়ায় পুরোনো মাটির বাড়ি', 'dawn_banyan_mud_house'],
  ['পারিবারিক কবরস্থানে চারটি শ্যাওলা ধরা পাকা কবর', 'mossy_graveyard_fog'],
  ['পশ্চিম কোণের খননস্থল ও স্যাঁতসেঁতে গর্তের কিনারা', 'ruined_mud_pit'],
  ['কাঠের পার্টিশন দেওয়া ঘর, প্রাচীন আয়না ও মশারি', 'old_partition_room_mirror'],
  ['কাঠের আলমারি ভর্তি পুরোনো বই ও পুঁথি', 'old_archive_study'],
  ['মাটির ঘরে যন্ত্র-মণ্ডল, চার কোণে প্রদীপ ও রক্তের ছিটা', 'ritual_mud_chamber'],
  ['গেমিং রুম সাইড ভিউ', 'personal_gaming_room_side'],
  ['পার্সোনাল গেমিং রুমে বসে গেম খেলছে', 'personal_gaming_room'],
  ['পিসি সার্ভিস সেন্টারে মেরামত', 'pc_service_center'],
  ['হাসপাতালের স্ট্রেচারে পিসি আইসিইউ', 'pc_hospital_icu'],
  ['বাসের দরজায় ঝুলে ওঠা', 'dhaka_bus_door'],
  ['রাস্তায় ট্রাফিক জ্যাম ও চলন্ত বাসের বাইরে', 'dhaka_bus_traffic_outside'],
  ['চলন্ত বাসের ভেতর ধাক্কাধাক্কি', 'dhaka_bus_crowded'],
  ['দুই সাইডে ধানক্ষেত মাঝখানে মেঠো পথ', 'golden_paddy_path'],
  ['গ্রামের রান্নাঘরে মাটির চুলা', 'kitchen_village'],
  ['অফিসে বসের সাথে ইন্টারভিউ', 'office'],
];
for (const [txt, expected] of locCases) {
  const got = VP.inferLocation(txt);
  assert.strictEqual(got, expected, `inferLocation("${txt}") expected ${expected}, got ${got}`);
  assert.ok(envs.TYPES.includes(got), `mapped location ${got} must exist in envs.TYPES`);
}

// 3. Interactive envState inference
assert.deepStrictEqual(VP.inferEnvState('ঘন কুয়াশায় ঢাকা ভোর'), { fog: 'thick' });
assert.deepStrictEqual(VP.inferEnvState('পোড়ামাটির ঢাকনা সরাতেই বাষ্প বের হয়'), { lid: 'opening' });
assert.strictEqual(VP.inferEnvState('হারিকেন নিভে গেল').lantern, false);
assert.strictEqual(VP.inferEnvState('অর্ধেক খোলা জীর্ণ দরজা').doorOpen, true);
assert.strictEqual(VP.inferEnvState('গর্তে নেমে কোদাল চালাচ্ছে', 'ruined_mud_pit').inPit, true);
assert.strictEqual(VP.inferEnvState('মনিটর ব্ল্যাক স্ক্রিন হয়ে বন্ধ').pcOff, true);
assert.ok(VP.inferEnvState('ঘরের কোণের অন্ধকার আরও গাঢ় হয়ে আসে').darkness > 0.4);

// 4. Sound, silenceDrop, voiceFx inference
const snd1 = VP.inferSound('দরজায় খটখট শব্দ, ক্যাঁচক্যাঁচ করে দরজা খুলছে, বাইরে কাক ডাকছে আর হঠাৎ সব চুপ হয়ে গেল। ফিসফিস করে বলল');
assert.ok(snd1.sfx.includes('knock') && snd1.sfx.includes('door_creak') && snd1.sfx.includes('crow'));
assert.strictEqual(snd1.silenceDrop, true);
assert.strictEqual(snd1.voiceFx, 'whisper');
const snd2 = VP.inferSound('ভর করা অশুভ কণ্ঠে গর্তে কোদালের আঘাত');
assert.strictEqual(snd2.voiceFx, 'possessed');
assert.ok(snd2.sfx.includes('dig'));

// 5. Actions reuse action_validator.js with negation guard + split recommendation
const act1 = VP.inferActions('জামাল শাবলটি কেড়ে নিয়ে গর্তে নেমে মাটি খুঁড়তে শুরু করল');
const ids1 = act1.actionHints.map(h => h.id);
assert.ok(ids1.includes('snatch') && ids1.includes('descend_pit') && ids1.includes('dig'), `got ids: ${ids1}`);
assert.strictEqual(act1.splitRecommended, true);
const actNeg = VP.inferActions('কখনো এই কোদাল চালাবি না, গর্তে নামবে না');
assert.strictEqual(actNeg.actionHints.length, 0, `negated line must not emit actions, got ${JSON.stringify(actNeg.actionHints)}`);
const actGest = VP.inferActions('থমকে গিয়ে দুই পা পিছিয়ে আসে এবং আঙুল তুলে ইশারা করে');
assert.ok(actGest.actionHints.some(h => h.verb === 'backstep'));
assert.ok(actGest.actionHints.some(h => h.verb === 'point'));

// 6. Camera moves, angles, memory & grade
const cam1 = VP.inferCamera('স্লো ড্রোন প্যান (ডান থেকে বামে), লো-অ্যাঙ্গেল', 'ফ্ল্যাশব্যাক', 'হালকা সেপিয়া');
assert.strictEqual(cam1.move, 'drone_pan_left');
assert.strictEqual(cam1.angle, 'low');
assert.strictEqual(cam1.memory, true);
assert.strictEqual(cam1.grade, 'vintage_sepia');
assert.strictEqual(VP.inferCamera('ড্রোন প্যান (বাম থেকে ডানে)').move, 'drone_pan_right');

// 7. Prop metadata (handProp / insertable / opts)
const props1 = VP.inferProps('খুঁটিতে পুরোনো হারিকেন দুলছে, হাতে কোদাল, কালো মনিটর আর বরের সাজের র‍্যাম');
const byProp = Object.fromEntries(props1.map(o => [o.prop, o]));
assert.strictEqual(byProp.lantern.insertable, false);
assert.strictEqual(byProp.spade.handProp, true);
assert.strictEqual(byProp.spade.insertable, false);
assert.strictEqual(byProp.monitor.opts.off, true);
assert.strictEqual(byProp.ram_stick.opts.wedding, true);
for (const p of props1) assert.ok(PROPS[p.prop], `prop ${p.prop} must exist in props.js`);

// 8. End-to-end visualplan.plan(--scaffold) on real test/visual.md in temp dir
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp_smart_test_'));
try {
  const testDir = path.resolve(__dirname, '..', 'test');
  for (const fn of ['1.mp3', 'words.json', 'voice.srt', 'visual.md']) {
    fs.copyFileSync(path.join(testDir, fn), path.join(tmp, fn));
  }
  const res = VP.plan({ file: path.join(tmp, 'visual.md'), out: tmp, scaffold: true });
  assert.ok(res.data.segments.length >= 20, 'should parse all sections of test/visual.md');
  assert.strictEqual(res.data.segments[0].placeKey, 'dawn_banyan_mud_house');
  assert.strictEqual(res.data.segments[0].move, 'drone_pan_left');
  assert.strictEqual(res.data.segments[0].noPeople, true);
  assert.strictEqual(res.data.segments[2].placeKey, 'mossy_graveyard_fog');
  assert.strictEqual(res.data.segments[2].envState.fog, 'medium');
  assert.ok(res.scaffoldPath && fs.existsSync(res.scaffoldPath), 'scaffold screenplay must be written');

  const spCheck1 = check({ screenplay: res.scaffoldPath });
  const unk1 = spCheck1.warnings.filter(w => /unknown field/i.test(w));
  assert.strictEqual(spCheck1.errors.length, 0, `scaffold check errors: ${spCheck1.errors.join(' | ')}`);
  assert.strictEqual(unk1.length, 0, `scaffold unknown field warnings: ${unk1.join(' | ')}`);

  // 9. End-to-end start.start() WITH visual.md in a fresh temp dir
  const tmpStart = fs.mkdtempSync(path.join(os.tmpdir(), 'start_smart_test_'));
  for (const fn of ['1.mp3', 'words.json', 'voice.srt', 'visual.md']) {
    fs.copyFileSync(path.join(testDir, fn), path.join(tmpStart, fn));
  }
  const spPath = ST.start({ dir: tmpStart, out: tmpStart });
  assert.ok(fs.existsSync(spPath));
  assert.ok(fs.existsSync(path.join(tmpStart, 'visual_plan.json')));
  const drafted = JSON.parse(fs.readFileSync(spPath, 'utf8'));
  assert.strictEqual(drafted.plan, 'visual_plan.json');
  assert.strictEqual(drafted.autoSound, true);
  assert.strictEqual(drafted.autoSplit, true);
  const spCheck2 = check({ screenplay: spPath });
  const unk2 = spCheck2.warnings.filter(w => /unknown field/i.test(w));
  assert.strictEqual(spCheck2.errors.length, 0, `start(with visual) check errors: ${spCheck2.errors.join(' | ')}`);
  assert.strictEqual(unk2.length, 0, `start(with visual) unknown field warnings: ${unk2.join(' | ')}`);

  // 10. End-to-end start.start() WITHOUT visual.md (pure voice + transcript smart mapping)
  const tmpNoVis = fs.mkdtempSync(path.join(os.tmpdir(), 'start_novis_test_'));
  for (const fn of ['1.mp3', 'words.json', 'voice.srt']) {
    fs.copyFileSync(path.join(testDir, fn), path.join(tmpNoVis, fn));
  }
  const spPath2 = ST.start({ dir: tmpNoVis, out: tmpNoVis });
  const spCheck3 = check({ screenplay: spPath2 });
  const unk3 = spCheck3.warnings.filter(w => /unknown field/i.test(w));
  assert.strictEqual(spCheck3.errors.length, 0, `start(no visual) check errors: ${spCheck3.errors.join(' | ')}`);
  assert.strictEqual(unk3.length, 0, `start(no visual) unknown field warnings: ${unk3.join(' | ')}`);

  // 11. CLI --plan --scaffold test
  const tmpCli = fs.mkdtempSync(path.join(os.tmpdir(), 'cli_plan_test_'));
  for (const fn of ['1.mp3', 'words.json', 'voice.srt', 'visual.md']) {
    fs.copyFileSync(path.join(testDir, fn), path.join(tmpCli, fn));
  }
  execFileSync('node', [path.resolve(__dirname, '../engine/make.js'), '--plan', path.join(tmpCli, 'visual.md'), '--out', tmpCli, '--scaffold'], { stdio: 'pipe' });
  assert.ok(fs.existsSync(path.join(tmpCli, 'visual_plan.json')));
  assert.ok(fs.existsSync(path.join(tmpCli, 'screenplay.json')));

  for (const d of [tmpStart, tmpNoVis, tmpCli]) fs.rmSync(d, { recursive: true, force: true });
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('visualplan_mapping_test PASSED: normBn, locations, envState, sound/voiceFx/silenceDrop, negated-safe actions, camera, props, --scaffold & start.js checks OK');
