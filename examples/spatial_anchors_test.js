// =====================================================================================
//  SPATIAL ANCHOR LOCK TEST
//  Verifies k.anchors() exposes pillars, beds, windows, ledges and that lean, lie_down,
//  peek, and hold_railing lock directly onto the real environment anchor coordinates.
//  Run: node examples/spatial_anchors_test.js
// =====================================================================================
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const E = require('../engine/envs');
const { build } = require('../engine/play');
const { check } = require('../engine/check');

// 1. Verify anchor extraction on key environments
const mirrorA = E.kit({ type: 'old_partition_room_mirror', time: 'night' }).anchors();
assert(mirrorA.beds.length >= 1, 'old_partition_room_mirror must expose bed anchor');
assert.strictEqual(mirrorA.beds[0].y, 650, 'old_partition_room_mirror bed mattress y should be 650');
assert(mirrorA.pillars.some(p => Math.abs(p.x - 1209) <= 2), 'old_partition_room_mirror must expose partition post pillar at x~1209');

const banyanA = E.kit({ type: 'bamboo_banyan_veranda', time: 'night' }).anchors();
assert(banyanA.pillars.some(p => Math.abs(p.x - 608) <= 2), 'bamboo_banyan_veranda must expose veranda pillar at x=608');

const veranda90A = E.kit({ type: 'veranda_90s', time: 'evening' }).anchors();
assert(veranda90A.pillars.some(p => Math.abs(p.x - 1394) <= 2), 'veranda_90s must expose bamboo pillar');
assert(veranda90A.windows.length >= 1, 'veranda_90s must expose window anchor');

const balcA = E.kit({ type: 'balcony', time: 'night' }).anchors();
assert(balcA.ledges.some(l => l.kind === 'railing' && l.y === 500), 'balcony must expose railing ledge at y=500');

const roofA = E.kit({ type: 'rooftop_terrace', time: 'night' }).anchors();
assert(roofA.ledges.some(l => l.kind === 'parapet' && l.y === 550), 'rooftop_terrace must expose parapet ledge at y=550');

const bedRoomA = E.kit({ type: 'minimal_bedroom', time: 'night' }).anchors();
assert(bedRoomA.beds.length >= 1 && bedRoomA.windows.length >= 1, 'minimal_bedroom must expose bed & window anchors');

// 2. End-to-end screenplay testing lie_down, lean, peek, hold_railing & custom inline anchors
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'btd_anchors_'));
const spPath = path.join(tmpDir, 'screenplay.json');
const sp = {
  title: 'Spatial Anchors Test',
  autoSound: false,
  characters: [
    { id: 'dadu', name: 'দাদু', gender: 'male', age: 'elder' },
    { id: 'dadi', name: 'দাদিমা', gender: 'female', age: 'elder', headwear: 'ghomta', outfit: { type: 'saree', colors: { top: '#f4efe3', accent: '#4f7fb5' } } },
    { id: 'rita', name: 'রীতা', gender: 'female', age: 'young' },
  ],
  locations: [
    { id: 'mirror_room', type: 'old_partition_room_mirror', time: 'night' },
    { id: 'veranda', type: 'bamboo_banyan_veranda', time: 'night' },
    { id: 'balc', type: 'balcony', time: 'night' },
    { id: 'v90', type: 'veranda_90s', time: 'day' },
    {
      id: 'custom_anc',
      type: 'plain',
      anchors: {
        pillars: [{ id: 'my_post', x: 700, w: 30, top: 200, bottom: 960 }],
        beds: [{ id: 'cot', pillowX: 250, left: 180, right: 640, y: 720 }],
        windows: [{ id: 'win1', left: 1100, right: 1320, top: 280, bottom: 480 }],
        ledges: [{ id: 'rail1', left: 400, right: 1500, y: 740, floorY: 960, kind: 'railing' }],
      },
    },
  ],
  scenes: [
    // Scene 0: old_partition_room_mirror — Dadu lies down on REAL bed, Dadi leans on partition post
    {
      location: 'mirror_room',
      cast: ['dadu@920', 'dadi@1420'],
      beats: [
        { do: ['lie_down:dadu', 'lean:dadi:left'], dur: 3.5, shot: 'wide' },
      ],
    },
    // Scene 1: bamboo_banyan_veranda — Dadi leans on REAL pillar at x=608
    {
      location: 'veranda',
      cast: ['dadi@960'],
      beats: [
        { do: ['lean:dadi:left'], dur: 2.8, shot: 'wide' },
      ],
    },
    // Scene 2: balcony — Rita holds REAL railing ledge
    {
      location: 'balc',
      cast: ['rita@960'],
      beats: [
        { do: ['hold_railing:rita'], dur: 2.2, shot: 'wide' },
      ],
    },
    // Scene 3: veranda_90s — Rita peeks at REAL window frame
    {
      location: 'v90',
      cast: ['rita@1080'],
      beats: [
        { do: ['peek:rita:window'], dur: 2.8, shot: 'wide' },
      ],
    },
    // Scene 4: custom inline anchors
    {
      location: 'custom_anc',
      cast: ['dadu@900', 'dadi@1020', 'rita@1480'],
      beats: [
        { do: ['lean:dadi:my_post', 'peek:rita:win1', 'hold_railing:dadu:rail1'], dur: 3.2, shot: 'wide' },
      ],
    },
  ],
};
fs.writeFileSync(spPath, JSON.stringify(sp, null, 2));

const rep = check({ screenplay: spPath });
assert.strictEqual(rep.errors.length, 0, 'check errors: ' + rep.errors.join('; '));

const P = build({ screenplay: 'screenplay.json', baseDir: tmpDir });
const [bMirror, bVeranda, bBalc, bV90, bCustom] = P.beats;

// Dadu MUST actually lie on old_partition_room_mirror bed (y=650, inside mattress 132..628)
assert.strictEqual(bMirror.s1.dadu.post, 'lie', 'dadu must be lying down');
assert(bMirror.s1.dadu.bed && bMirror.s1.dadu.bed.y === 650, `dadu must lock onto bed y=650, got ${JSON.stringify(bMirror.s1.dadu.bed)}`);
assert(bMirror.s1.dadu.x >= 132 && bMirror.s1.dadu.x <= 628, `dadu x=${bMirror.s1.dadu.x} must lie within mattress [132..628]`);

// Dadi in mirror_room MUST lock lean anchor onto partition post (x ~ 1209)
const dadiMirrorLean = bMirror.anim.find(a => a.type === 'lean' && a.id === 'dadi');
assert(dadiMirrorLean && dadiMirrorLean.anchor && Math.abs(dadiMirrorLean.anchor.rawX - 1209) <= 2, 'dadi must lock lean to partition post x=1209');
assert(Math.abs(bMirror.s1.dadi.x - 1209) < 120, `dadi should stand next to post 1209, got x=${bMirror.s1.dadi.x}`);

// Dadi in bamboo_banyan_veranda MUST lock lean anchor onto veranda pillar (x = 608)
const dadiVerandaLean = bVeranda.anim.find(a => a.type === 'lean' && a.id === 'dadi');
assert(dadiVerandaLean && dadiVerandaLean.anchor && Math.abs(dadiVerandaLean.anchor.rawX - 608) <= 2, 'dadi must lock lean to veranda pillar x=608');
assert(Math.abs(bVeranda.s1.dadi.x - 608) < 140, `dadi should walk close to pillar 608, got x=${bVeranda.s1.dadi.x}`);

// Rita on balcony MUST lock hold_railing anchor onto railing ledge (y = 500)
const ritaRail = bBalc.anim.find(a => a.type === 'hold_railing' && a.id === 'rita');
assert(ritaRail && ritaRail.anchor && ritaRail.anchor.kind === 'ledge' && ritaRail.anchor.y === 500, 'rita must lock hold_railing to balcony railing y=500');

// Rita in veranda_90s MUST lock peek anchor onto real window frame
const ritaPeek = bV90.anim.find(a => a.type === 'peek' && a.id === 'rita');
assert(ritaPeek && ritaPeek.anchor && ritaPeek.anchor.kind === 'window', 'rita must lock peek to veranda_90s window anchor');

// Custom inline anchors resolve cleanly by id
const cLean = bCustom.anim.find(a => a.type === 'lean' && a.id === 'dadi');
const cPeek = bCustom.anim.find(a => a.type === 'peek' && a.id === 'rita');
const cRail = bCustom.anim.find(a => a.type === 'hold_railing' && a.id === 'dadu');
assert(cLean?.anchor?.id === 'my_post' && cPeek?.anchor?.id === 'win1' && cRail?.anchor?.id === 'rail1', 'custom inline anchors must resolve by id');

// Full SVG integrity / zero NaN sweep
for (const b of P.beats) {
  for (const f of [0, 0.25, 0.5, 0.75, 0.99]) {
    const svg = P.frame(b.T0 + (b.T1 - b.T0) * f);
    assert(svg && !/\bNaN\b|\bundefined\b/.test(svg), `Invalid SVG at beat ${b.si}.${b.bi} f=${f}`);
  }
}

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log('spatial_anchors_test PASSED: pillars, beds, windows, ledges, IK locks, custom anchors & NaN sweeps OK');
