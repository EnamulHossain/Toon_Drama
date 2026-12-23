// =====================================================================================
//  DUETS TEST — every two-person action of engine/duets.js
//   1. is registered (verb, catalogue)   2. plays without an error or NaN   3. hands really REACH what they touch
//   4. nobody jumps: position and pose run on from picture to picture     5. a scene ends in the state it promises
//  Run: node examples/duets_test.js [--report]
// =====================================================================================
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const M = require('../engine/motion'), DU = require('../engine/duets'), { VERBS } = require('../engine/actions'), { CATALOG } = require('../engine/catalog'), { build } = require('../engine/play');
const report = process.argv.includes('--report'), names = Object.keys(DU.DUETS), ids = new Set(CATALOG.flatMap(g => g.items.map(i => i.id)));
for (const n of [...names, 'chase_crowd', 'turn_away']) { assert(VERBS.has(n), `"${n}" is not a verb`); assert(ids.has(n), `"${n}" is not in catalog.js`); }

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'btd_duets_')), file = path.join(dir, 'screenplay.json');
const person = (id, gender, age) => ({ id, name: id, gender, age });
const sp = { title: 'duets', autoSound: false, reactions: false, characters: [person('a', 'male', 'adult'), person('b', 'female', 'young'), person('c', 'male', 'elder')], locations: [{ id: 'p', type: 'plain' }],
  scenes: names.flatMap(n => [0, 1].map(long => { const s = DU.DUETS[n]; return { location: 'p', transition: 'cut', cast: s.order ? ['a@760', 'b@1160', 'c@1500'] : ['a@800', 'b@1010'], beats: [{ do: [`${n}:${s.order ? 'c,a,b' : 'a,b'}`], dur: long ? 9 : 5, shot: 'wide', move: 'still' }, { dur: 1, shot: 'wide' }] }; })) };
fs.writeFileSync(file, JSON.stringify(sp));
const warnings = [], w0 = console.warn; console.warn = (m) => warnings.push(String(m));
const P = build({ screenplay: 'screenplay.json', baseDir: dir }); console.warn = w0;
assert.deepStrictEqual(warnings.filter(w => !/needs .* s but/.test(w)), [], 'warnings: ' + warnings.join('\n'));

const bad = [], beats = P.beats.filter(b => b.tl && Object.values(b.tl).some(l => l.some(s => s.act === 'duet')));
assert.strictEqual(beats.length, names.length * 2);
for (const b of beats) {
  const all = Object.values(b.tl).flat().filter(s => s.act === 'duet'), name = all[0].duet, spec = DU.DUETS[name], last = {}, worst = {};
  for (const s of all) assert(Math.abs(s.t0 - all[0].t0) < 1e-6 && Math.abs(s.t1 - all[0].t1) < 1e-6, `${name}: they do not share one clock`);
  const A = all.find(s => s.role === 'a'), k = b.kit, T = A.t1 - A.t0;
  for (let t = 0; t <= T; t += 1 / 30) {
    const pe = {}, states = {};
    for (const [r, i] of Object.entries(A.w0.ids)) { const s = M.sample(b.s0[i], b.tl[i], Math.min(A.t0 + t, A.t1 - 1e-4)); states[r] = s; pe[r] = { x: s.x, y: k.floor + (s.yOff ?? 0) * k.sc, u: A.unit, dir: s.dir, rig: s.rig ?? M.RIG.stand, view: s.view }; for (const f in s.rig ?? {}) assert(Number.isFinite(s.rig[f]), `${name}: ${r}.${f} is not a number`); }
    const env = { pe, x0: A.w0.x0, y0: pe.a.y, u: A.unit, fwd: A.fwd, glide: A.glide ? A.glide * M.travel(t, T) : 0 }; DU.propsAt(spec, env, t, T, A.base);
    for (const r in pe) {
      if (last[r]) { const v = Math.abs(pe[r].x - last[r].x) / A.unit; if (v > 24) bad.push(`${name}: ${r} jumps ${v.toFixed(0)} units at ${t.toFixed(2)} s`); if (last[r].view === 'side' && pe[r].view === 'side') for (const f of ['torso', 'drop', 'y']) if (Math.abs(pe[r].rig[f] - last[r].rig[f]) > 16) bad.push(`${name}: ${r}.${f} jumps at ${t.toFixed(2)} s`); }
      last[r] = pe[r]; if (pe[r].view !== 'side') continue;
      for (const f of ['N', 'F']) { const h = DU.hand(spec, r, f, env, t, T, A.base); if (!h) continue; assert(h.slice(0, 3).every(Number.isFinite), `${name}: hand ${r}.${f}`); if (h[2] < 0.97 || !h[4] || typeof h[4][0] !== 'string') continue;
        const q = M.toTorso(pe[r].rig, (h[0] - pe[r].x) / pe[r].u * pe[r].dir, (h[1] - pe[r].y) / pe[r].u - (pe[r].rig.y ?? 0)), d = Math.hypot(q[0], q[1] - M.SHY), miss = Math.max(0, d - 80); if (miss > (worst[r + f]?.[0] ?? 0)) worst[r + f] = [miss, DU.clock(spec, t, T, A.base)]; }
    }
  }
  for (const w in worst) if (worst[w][0] > 7) bad.push(`${name}: hand ${w} is ${worst[w][0].toFixed(0)} units short at second ${worst[w][1].toFixed(2)}`);
}
if (report || bad.length) console.log([...new Set(bad)].join('\n'));
assert.strictEqual(bad.length, 0, `${bad.length} contact / continuity errors`);
// pictures: a frame of every duet has no broken number
for (const b of beats) for (const q of [0.1, 0.35, 0.6, 0.9]) { const s = P.frame(b.T0 + (b.T1 - b.T0) * q); assert(!/NaN|undefined/.test(typeof s === 'string' ? s : JSON.stringify(s)), `${Object.values(b.tl).flat()[0].duet}: NaN in the picture`); }
// how they end
const end = (n) => beats.find(b => Object.values(b.tl).flat().some(s => s.duet === n)).s1;
assert.strictEqual(end('help_up').b.post, 'stand'); assert.strictEqual(end('drag_partner').b.post, 'lie'); assert.strictEqual(end('disarm').a.prop.name, 'bamboo_stick'); assert.strictEqual(end('disarm').b.prop, null); assert.strictEqual(end('handcuff').b.prop.name, 'handcuffs');
console.log(`PASS: ${names.length} duets, hands on target, one clock, no jumps`);
