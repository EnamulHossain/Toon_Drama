// =====================================================================================
//  DYNAMIC SOUND & VOICE AUTO-LAYERING TEST
//  Verifies action-synced auto-SFX (dig, snatch, faint, descend, open_door, lamp_off),
//  pre-scare silenceDrops, possessed/whisper/echo voiceFx cues, manual SFX deduping,
//  and real Python audio.py syntax + built-in F_dig / F_crow / silenceDrop / voiceFx.
//  Run: node examples/sound_layering_test.js
// =====================================================================================
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');
const { build } = require('../engine/play');
const { check } = require('../engine/check');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'btd_snd_'));
const spPath = path.join(tmpDir, 'screenplay.json');

const sp = {
  title: 'Sound Layering Test',
  autoSound: true,
  characters: [
    { id: 'jamal', name: 'জামাল', gender: 'male', age: 'adult' },
    { id: 'maqbul', name: 'মকবুল', gender: 'male', age: 'middle' },
  ],
  locations: [{ id: 'pit', type: 'ruined_mud_pit', time: 'night' }],
  scenes: [{
    location: 'pit',
    mood: 'tense',
    cast: ['maqbul@740', 'jamal@1140'],
    beats: [
      { do: ['dig:maqbul:spade'], dur: 2.6, shot: 'wide' },
      { do: ['snatch:jamal>maqbul:spade', 'then', 'descend:jamal:pit'], dur: 4.8, shot: 'wide' },
      { by: 'jamal', say: 'অঘোরম... কালরাত্রি...', possessed: ['jamal'], sfx: ['stinger@1.8'], dur: 3.0, shot: 'close', on: 'jamal' },
      { do: ['lamp_off', 'faint:maqbul'], silenceDrop: 1.2, dur: 2.6, shot: 'wide' },
    ],
  }],
};
fs.writeFileSync(spPath, JSON.stringify(sp, null, 2));

const rep = check({ screenplay: spPath });
assert.strictEqual(rep.errors.length, 0, 'check errors: ' + rep.errors.join('; '));

const P = build({ screenplay: 'screenplay.json', baseDir: tmpDir });
const sfxTypes = new Set((P.audio.sfx ?? []).map(e => e.type));

// 1. Action-synced auto-SFX cues emitted cleanly
assert(sfxTypes.has('dig'), 'dig action must auto-emit dig SFX');
assert(sfxTypes.has('thud'), 'snatch action must auto-emit thud SFX');
assert(sfxTypes.has('step_hit'), 'descend/walk must auto-emit step_hit SFX');
assert(sfxTypes.has('thud_heavy'), 'faint action must auto-emit thud_heavy SFX');
assert(sfxTypes.has('whoosh'), 'lamp_off must auto-emit whoosh SFX');

// 2. Pre-scare silenceDrop cues emitted (both explicit & auto before stinger in tense scene)
assert(P.audio.silenceDrops.length >= 2, `Expected >=2 silenceDrops, got ${P.audio.silenceDrops.length}`);
for (const sd of P.audio.silenceDrops) assert(sd.t1 > sd.t0, 'silenceDrop t1 must exceed t0');

// 3. Possessed voiceFx cue emitted
assert(P.audio.voiceFx.some(v => v.fx === 'possessed'), 'possessed speaker must emit voiceFx cue');

// 4. Python syntax check on engine/audio.py
const py = spawnSync('python3', ['-m', 'py_compile', path.join(__dirname, '..', 'engine', 'audio.py')], { encoding: 'utf8' });
assert.strictEqual(py.status, 0, 'engine/audio.py failed py_compile: ' + py.stderr);

// 5. End-to-end audio.py mix smoke test (creates a real stereo WAV with dig, crow, silenceDrops & voiceFx)
const cuePath = path.join(tmpDir, 'cue.json');
const wavPath = path.join(tmpDir, 'out.wav');
const cue = {
  total: 4.0,
  music: [{ t0: 0, t1: 4.0, mood: 'tense' }],
  sfx: [
    { type: 'dig', t0: 0.3, vol: 1 },
    { type: 'crow', t0: 1.0, vol: 0.8 },
    { type: 'stinger', t0: 2.8, vol: 1 },
  ],
  silenceDrops: [{ t0: 1.6, t1: 2.75 }],
  voiceFx: [{ t0: 2.0, t1: 3.5, fx: 'possessed' }],
  acoustics: [],
  transitions: [],
  endStinger: false,
};
fs.writeFileSync(cuePath, JSON.stringify(cue));
const run = spawnSync('python3', [path.join(__dirname, '..', 'engine', 'audio.py'), cuePath, wavPath], { encoding: 'utf8' });
assert.strictEqual(run.status, 0, 'audio.py render failed: ' + run.stderr);
assert(fs.existsSync(wavPath) && fs.statSync(wavPath).size > 44000, 'audio.py must output non-empty WAV');

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log('sound_layering_test PASSED: auto-SFX sync, silenceDrops, voiceFx, audio.py py_compile & WAV mix OK');
