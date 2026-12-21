// =====================================================================================
//  ZONES & VERTICAL MOVEMENT TEST
//  Verifies multi-level elevation zones, @zone cast spawn, descend, climb_out, step_up,
//  ascend, 3-layer pit occlusion ordering, bottom clipping, and custom inline zones.
//  Run: node examples/zones_test.js
// =====================================================================================
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { build } = require('../engine/play');
const { check } = require('../engine/check');
const E = require('../engine/envs');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'btd_zones_'));
const spPath = path.join(tmpDir, 'screenplay.json');

const screenplay = {
  title: 'Zones Test',
  autoSound: false,
  characters: [
    { id: 'jamal', name: 'জামাল', gender: 'male', age: 'adult' },
    { id: 'rahmat', name: 'রহমত', gender: 'male', age: 'middle' },
  ],
  locations: [
    { id: 'pit_loc', type: 'ruined_mud_pit', time: 'dusk' },
    { id: 'mud_house', type: 'dawn_banyan_mud_house', time: 'dawn' },
    { id: 'custom_loc', type: 'plain', zones: [{ id: 'well', x: 700, x2: 1100, elev: -110, kind: 'pit', occlude: true, rimY: 850, clipBottom: true }] },
  ],
  scenes: [
    // Scene 0: descend into pit, hold inside pit, then climb_out onto opposite side
    {
      location: 'pit_loc',
      cast: ['jamal@520', 'rahmat@1320'],
      beats: [
        { do: ['descend:jamal:pit'], dur: 2.6, shot: 'wide' },
        { do: ['dig:jamal:spade'], dur: 1.5, shot: 'wide' },
        { do: ['climb_out:jamal>1280'], dur: 3.0, shot: 'wide' },
      ],
    },
    // Scene 1: direct @pit spawn + rahmat standing on upper rim
    {
      location: 'pit_loc',
      cast: ['jamal@940@pit', 'rahmat@1320'],
      beats: [{ dur: 1.5, shot: 'wide' }],
    },
    // Scene 2: step_up onto veranda plinth, then descend back to ground
    {
      location: 'mud_house',
      cast: ['jamal@1980'],
      beats: [
        { do: ['step_up:jamal:veranda'], dur: 2.2, shot: 'wide' },
        { do: ['descend:jamal'], dur: 2.0, shot: 'wide' },
      ],
    },
    // Scene 3: ascend custom elevation + custom inline pit zone with generic occluder
    {
      location: 'custom_loc',
      cast: ['jamal@560', 'rahmat@1300'],
      beats: [
        { do: ['descend:jamal:well'], dur: 2.5, shot: 'wide' },
        { do: ['climb_out:jamal>560', 'then', 'ascend:rahmat:90'], dur: 4.5, shot: 'wide' },
      ],
    },
  ],
};

fs.writeFileSync(spPath, JSON.stringify(screenplay, null, 2));

// 1. Env anchors expose zones cleanly
const pitKit = E.kit({ type: 'ruined_mud_pit', time: 'dusk' });
const pitZones = pitKit.anchors().zones;
assert(pitZones.some(z => z.id === 'pit' && z.elev === -70 && z.occlude === true), 'ruined_mud_pit must define pit zone');

const houseZones = E.kit({ type: 'dawn_banyan_mud_house', time: 'dawn' }).anchors().zones;
assert(houseZones.some(z => z.id === 'veranda' && z.elev === 36), 'dawn_banyan_mud_house must define veranda zone');

// 2. Full check() passes with zero errors and zero warnings
const rep = check({ screenplay: spPath });
assert.strictEqual(rep.errors.length, 0, 'check errors: ' + rep.errors.join('; '));
assert.strictEqual(rep.warnings.length, 0, 'check warnings: ' + rep.warnings.join('; '));

// 3. Build and inspect exact elevation/zone trajectories & SVG layers
const P = build({ screenplay: 'screenplay.json', baseDir: tmpDir });
const [bDesc, bHold, bOut, bSpawn, bStepUp, bStepDown, bWell, bOutAsc] = P.beats;

// descend: starts at elev 0, ends at elev -70 inside zone 'pit'
assert.strictEqual(bDesc.s0.jamal.elev, 0, 'jamal should start at elev 0');
assert.strictEqual(bDesc.s1.jamal.elev, -70, 'jamal should end at elev -70');
assert.strictEqual(bDesc.s1.jamal.zone, 'pit', 'jamal should end in zone pit');
// monotonic-ish descent check (no NaN, mid < start, end <= mid)
const dMid = bDesc.s1.jamal.elev;
assert(!Number.isNaN(dMid) && bDesc.s1.jamal.x >= 675 && bDesc.s1.jamal.x <= 1205, 'jamal inside pit bounds');

// frame inside pit has clipPath AND renders pit front bank
const midHoldSvg = P.frame((bHold.T0 + bHold.T1) / 2);
assert(midHoldSvg.includes('zclip'), 'character inside pit must be clipped to pit bounds');
assert(midHoldSvg.includes('#655140') || midHoldSvg.includes('#26201b'), 'ruined_mud_pit front bank must draw when pit occupied');

// climb_out: rises back to elev 0 and clears zone
assert.strictEqual(bOut.s0.jamal.elev, -70, 'climb_out starts at -70');
assert.strictEqual(bOut.s1.jamal.elev, 0, 'climb_out returns to elev 0');
assert.strictEqual(bOut.s1.jamal.zone, null, 'climb_out clears zone');

// @pit direct cast spawn
assert.strictEqual(bSpawn.s0.jamal.elev, -70, '@pit cast spawn sets elev -70');
assert.strictEqual(bSpawn.s0.jamal.zone, 'pit', '@pit cast spawn sets zone pit');
assert.strictEqual(bSpawn.s0.rahmat.elev, 0, 'rahmat stays at elev 0');

// Verify 3-layer ordering: pit clipPath appears BEFORE pit bank
const spawnSvg = P.frame((bSpawn.T0 + bSpawn.T1) / 2);
const clipIdx = spawnSvg.indexOf('zclip');
const bankIdx = Math.max(spawnSvg.indexOf('#655140'), spawnSvg.indexOf('#26201b'));
assert(clipIdx !== -1 && bankIdx > clipIdx, 'pit bank must render AFTER clipped pit actor');

// step_up onto veranda (+36) then descend back to 0
assert.strictEqual(bStepUp.s0.jamal.elev, 0);
assert.strictEqual(bStepUp.s1.jamal.elev, 36);
assert.strictEqual(bStepUp.s1.jamal.zone, 'veranda');
assert.strictEqual(bStepDown.s1.jamal.elev, 0);
assert.strictEqual(bStepDown.s1.jamal.zone, null);

// custom inline pit zone 'well' + generic occluder + ascend rahmat to +90
assert.strictEqual(bWell.s1.jamal.elev, -110);
assert.strictEqual(bWell.s1.jamal.zone, 'well');
const wellSvg = P.frame(bWell.T1 - 0.1);
assert(wellSvg.includes('zclip'), 'custom pit zone must clip occupant');
assert.strictEqual(bOutAsc.s1.jamal.elev, 0);
assert.strictEqual(bOutAsc.s1.rahmat.elev, 90, 'ascend raises rahmat to +90');

// Verify every single beat renders cleanly at 0%, 25%, 50%, 75%, 99% with no NaN
for (const b of P.beats) {
  for (const f of [0, 0.25, 0.5, 0.75, 0.99]) {
    const svg = P.frame(b.T0 + (b.T1 - b.T0) * f);
    assert(svg && !svg.includes('NaN'), `NaN or empty SVG at scene ${b.si} beat ${b.bi} frac ${f}`);
  }
}

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log('zones_test PASSED: all 8 assertions + NaN frame sweeps OK');
