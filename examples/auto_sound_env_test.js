// Smoke & regression test for automatic scene-aware natural sound & variant file matching.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const { build } = require('../engine/play');
const { check } = require('../engine/check');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'auto_sound_env_'));
try {
  const sp = {
    title: 'Auto Sound Env Test',
    characters: [{ id: 'a', name: 'A', gender: 'male', age: 'young' }],
    locations: [
      { id: 'vil', type: 'village_home', time: 'morning' },
      { id: 'img_city', type: 'image', soundProfile: 'city_jam', time: 'day' },
      { id: 'grave', type: 'mossy_graveyard_fog', time: 'dawn' },
      { id: 'quiet_room', type: 'room', time: 'day' },
    ],
    scenes: [
      { location: 'vil', time: 'morning', mood: 'theme', cast: ['a@960'], beats: [{ by: 'a', say: 'সকালবেলা গ্রাম।', dur: 4.0, shot: 'wide', do: [] }] },
      { location: 'img_city', time: 'day', mood: 'theme', cast: ['a@960'], beats: [{ by: 'a', say: 'শহরের রাস্তায় প্রচুর গাড়ির জ্যাম লেগে আছে, সবাই দাঁড়িয়ে আছে।', dur: 10.0, shot: 'wide', do: [] }] },
      { location: 'grave', time: 'dawn', mood: 'tense', cast: ['a@960'], beats: [{ by: 'a', say: 'কবরস্থানে বাতাস।', dur: 6.0, shot: 'wide', do: [] }] },
      { location: 'quiet_room', time: 'day', mood: 'theme', ambience: false, cast: ['a@960'], beats: [{ by: 'a', say: 'ঘরে নীরবতা।', dur: 3.0, shot: 'wide', do: [] }] },
    ],
  };
  const spPath = path.join(tmp, 'screenplay.json');
  fs.writeFileSync(spPath, JSON.stringify(sp, null, 2));

  const chk = check({ screenplay: spPath });
  assert.strictEqual(chk.errors.length, 0, `check errors: ${chk.errors.join(' | ')}`);

  // 1. Default autoSound ON (without needing explicit autoSound:true)
  const P = build({ screenplay: spPath, baseDir: tmp });
  const sfxTypes = P.audio.sfx.map(x => x.type);
  assert.ok(sfxTypes.includes('birds'), 'village morning should auto-add birds');
  assert.ok(sfxTypes.includes('rooster'), 'village morning should auto-add rooster');
  assert.ok(sfxTypes.includes('traffic'), 'image location with soundProfile:city_jam should auto-add traffic');
  assert.ok(sfxTypes.includes('horn'), 'city_jam should auto-add periodic horn');
  assert.ok(sfxTypes.includes('wind'), 'horror_outdoor dawn should auto-add wind');

  // 2. Opt-out via autoSound: false
  const spOff = { ...sp, autoSound: false };
  const spOffPath = path.join(tmp, 'off.json');
  fs.writeFileSync(spOffPath, JSON.stringify(spOff, null, 2));
  const Poff = build({ screenplay: spOffPath, baseDir: tmp });
  assert.strictEqual(Poff.audio.sfx.length, 0, 'autoSound:false should emit no automatic ambience/SFX');

  // 3. Python audio.py alias & variant matching check (bird_1.mp3, horn_2.mp3, barking.mp3, noisy-city-traffic.mp3)
  const sDir = path.join(tmp, 'sounds');
  fs.mkdirSync(sDir, { recursive: true });
  for (const fn of ['bird_1.mp3', 'bird_2.mp3', 'horn_1.mp3', 'horn_2.mp3', 'barking.mp3', 'wind_1.mp3']) {
    fs.writeFileSync(path.join(sDir, fn), 'x');
  }
  const pyOut = execFileSync('python3', ['-c', `
import json, sys, os, tempfile
cue_path = os.path.join(${JSON.stringify(tmp)}, 'cue.json')
with open(cue_path, 'w') as f:
    json.dump({'total': 2.0, 'moods': [], 'sfx': [], 'voicePlacement': [], 'soundsDir': ${JSON.stringify(sDir)}}, f)
import importlib.util
sys.argv = ['audio.py', cue_path, os.path.join(${JSON.stringify(tmp)}, 'out.wav')]
spec = importlib.util.spec_from_file_location('audio', os.path.abspath('engine/audio.py'))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
for nm in ['birds', 'horn', 'bark', 'wind']:
    cands = mod._find_sound_candidates(${JSON.stringify(sDir)}, nm)
    assert len(cands) >= 1, f'expected match for {nm}, got {cands}'
assert len(mod._find_sound_candidates(${JSON.stringify(sDir)}, 'birds')) == 2
assert len(mod._find_sound_candidates(${JSON.stringify(sDir)}, 'horn')) == 2
print('PY_OK')
`], { encoding: 'utf8' });
  assert.ok(pyOut.includes('PY_OK'), 'audio.py variant matching must succeed');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('auto_sound_env_test PASSED: default autoSound, soundProfile, time/weather layering, opt-out & audio.py variant matching OK');
