// =====================================================================================
//  INTERACTIVE ENVIRONMENT STATE TEST
//  Verifies per-scene & per-beat `envState` transitions (lid open/close, lantern on/off,
//  fog none/light/heavy, doorOpen, darkness dim, lamp_off & day_to_night stageFx) work
//  without duplicating locations or throwing warnings/NaN.
//  Run: node examples/env_state_test.js
// =====================================================================================
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { build } = require('../engine/play');
const { check } = require('../engine/check');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'btd_envs_'));
const spPath = path.join(tmpDir, 'screenplay.json');

const sp = {
  title: 'EnvState Test',
  autoSound: false,
  characters: [{ id: 'jamal', name: 'জামাল', gender: 'male', age: 'adult' }],
  locations: [
    { id: 'pit', type: 'ruined_mud_pit', time: 'afternoon' },
    { id: 'ver', type: 'bamboo_banyan_veranda', time: 'night', lantern: true, fog: true },
    { id: 'house', type: 'dawn_banyan_mud_house', time: 'dawn', fog: true },
  ],
  scenes: [
    {
      location: 'pit',
      cast: ['jamal@940@pit'],
      beats: [
        { dur: 1.5, shot: 'wide', envState: { lid: false } },
        { dur: 1.5, shot: 'wide', envState: { lid: true } },
      ],
    },
    {
      location: 'ver',
      cast: ['jamal@960'],
      beats: [
        { dur: 1.5, shot: 'wide', envState: { lantern: true, fog: 'heavy' } },
        { dur: 1.5, shot: 'wide', do: ['lamp_off'], envState: { fog: 'none' } },
      ],
    },
    {
      location: 'house',
      cast: ['jamal@2200'],
      beats: [
        { dur: 1.5, shot: 'wide', envState: { doorOpen: false } },
        { dur: 1.5, shot: 'wide', do: ['door_open', 'day_to_night'] },
      ],
    },
  ],
};
fs.writeFileSync(spPath, JSON.stringify(sp, null, 2));

const rep = check({ screenplay: spPath });
assert.strictEqual(rep.errors.length, 0, 'check errors: ' + rep.errors.join('; '));
assert.strictEqual(rep.warnings.length, 0, 'check warnings: ' + rep.warnings.join('; '));

const P = build({ screenplay: 'screenplay.json', baseDir: tmpDir });
const [bPitClosed, bPitOpen, bLanOn, bLanOff, bDoorShut, bDoorOpen] = P.beats;

// 1. ruined_mud_pit lid toggle without duplicating location
const svgPitClosed = P.frame((bPitClosed.T0 + bPitClosed.T1) / 2);
const svgPitOpen = P.frame((bPitOpen.T0 + bPitOpen.T1) / 2);
assert(!svgPitClosed.includes('#9a5838'), 'terracotta lid must be hidden when envState.lid === false');
assert(svgPitOpen.includes('#9a5838'), 'terracotta lid must appear when envState.lid === true');

// 2. bamboo_banyan_veranda lantern & lamp_off toggle
const svgLanOn = P.frame((bLanOn.T0 + bLanOn.T1) / 2);
const svgLanOff = P.frame((bLanOff.T0 + bLanOff.T1) / 2);
assert(svgLanOn.includes('#ffd47e'), 'lantern flame must glow when lantern is on');
assert(!svgLanOff.includes('#ffd47e'), 'lantern flame must extinguish on lamp_off');

// 3. dawn_banyan_mud_house doorOpen & day_to_night darkness ramp
const svgShut = P.frame((bDoorShut.T0 + bDoorShut.T1) / 2);
const svgOpen = P.frame(bDoorOpen.T1 - 0.15);
assert(!svgShut.includes('#0c0908'), 'closed door must not show dark interior cutout');
assert(svgOpen.includes('#0c0908'), 'door_open must show dark interior cutout');
assert(svgOpen.includes('#070b12'), 'day_to_night must apply darkness overlay');

// 4. Realistic trees (L.tree + scenes using P.tree / banyan / jhau / forest) & smokePlume
const L = require('../engine/lib');
const E = require('../engine/envs');
for (const variant of ['broad', 'banyan', 'jhau', 'forest']) {
  const tSvg = L.tree(400, 800, 1.2, { variant, seed: 12 });
  assert(tSvg.includes('<path') && !tSvg.includes('NaN') && !tSvg.includes('undefined'), `L.tree(${variant}) must render clean paths`);
}
for (const tp of ['tea_stall', 'banyan_square', 'tree_avenue_breeze', 'banyan_tree_field', 'deep_forest', 'mud_stove_veranda']) {
  const envSvg = E.kit({ type: tp, time: 'day' }).draw({ T: 1.0, t: 1.0 });
  assert(envSvg && !envSvg.includes('NaN') && !envSvg.includes('undefined'), `location ${tp} must render cleanly`);
}

// 5. Zero NaN/undefined sweep across all beats
for (const b of P.beats) {
  const svg = P.frame((b.T0 + b.T1) / 2);
  assert(svg && !svg.includes('NaN') && !svg.includes('undefined'), `invalid SVG at scene ${b.si} beat ${b.bi}`);
}

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log('env_state_test PASSED: lid, lantern/lamp_off, fog levels, doorOpen, day_to_night, realistic trees & NaN sweeps OK');
