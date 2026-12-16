#!/usr/bin/env node
// Movement reference: draws every pose, walking style and hand gesture of the engine as pictures.
//   node tools/poses.js [--out ../assets/motion_reference]
// poses/*.svg = one transparent picture per pose and body type; sheets/*.jpg = labelled contact sheets.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const F = require('../framework'), { L, K, g, rect, text, line } = F, M = require('../motion'), { design } = require('../designer');
const oi = process.argv.indexOf('--out'), out = path.resolve(oi > 0 ? process.argv[oi + 1] : path.join(__dirname, '../../assets/motion_reference'));
const CAST = {
  man: design({ gender: 'male', age: 'adult' }), woman: design({ gender: 'female', age: 'young' }),
  saree: design({ gender: 'female', age: 'adult', headwear: 'ghomta', outfit: { type: 'saree', colors: { top: '#e9c24c', accent: 'maroon' } } }),
  elder: design({ gender: 'male', age: 'elder' }), child: design({ gender: 'female', age: 'child' }),
};
const cl = (k) => K.clean(CAST[k]);
const POSES = [['stand', 'দাঁড়ানো'], ['crouch', 'ঝোঁকা'], ['sit', 'বসা (পাশ)'], ['squat', 'উবু হয়ে বসা'], ['kneel', 'হাঁটু গেড়ে'], ['kneel_one', 'এক হাঁটুতে'], ['kneel_sit', 'হাঁটু মুড়ে বসা'], ['sajda', 'সেজদা'], ['ruku', 'রুকু'], ['ground_sit', 'মাটিতে হেলান'], ['lie', 'শোয়া'], ['bend', 'নিচু হওয়া'], ['sway', 'টাল খাওয়া'], ['tumble', 'পড়ে যাওয়া'], ['air', 'লাফ']];
const GAITS = [['normal', 'স্বাভাবিক', 'man'], ['happy', 'খুশি', 'woman'], ['angry', 'রাগী', 'man'], ['tired', 'ক্লান্ত', 'woman'], ['old', 'বৃদ্ধ', 'elder'], ['child', 'শিশু', 'child'], ['limp', 'খোঁড়ানো', 'man'], ['sneak', 'চুপিচুপি', 'man'], ['load', 'বোঝা নিয়ে', 'saree'], ['run', 'দৌড়', 'man']];
const ARMS = [['down', 'নামানো'], ['hold', 'ধরা'], ['point', 'দেখানো'], ['wave', 'হাত নাড়া'], ['phone', 'ফোন'], ['akimbo', 'কোমরে হাত'], ['chin', 'ভাবা'], ['pray', 'মোনাজাত'], ['shrug', 'কাঁধ ঝাঁকানো'], ['crossed_arms', 'হাত বাঁধা'], ['stretch', 'আড়মোড়া'], ['present', 'খোলা হাত']];
const one = ['wave', 'phone', 'chin', 'point', 'present'];
const sheet = (title, cells, cols, w, h, sc) => {
  let s = `<rect width="1920" height="1080" fill="#e9dcc0"/>` + rect(0, 0, 1920, 64, '#2b211b', { sw: 0, stroke: 'none' }) + text(40, 44, title, { anchor: 'start', size: 30, fill: '#f6efe0' });
  cells.forEach(([label, svg], i) => { const x = (i % cols + 0.5) * w, y = 64 + (Math.floor(i / cols) + 1) * h - 16; s += line(x - w * 0.44, y, x + w * 0.44, y, { sw: 1.2, op: 0.5 }) + g(svg, `translate(${x} ${y}) scale(${sc})`) + text(x, y - h + 40, label, { size: 17 }); });
  return F.DEFS + s;
};
const pages = {
  ...Object.fromEntries(['man', 'woman', 'saree'].map(c => [`poses_${c}`, sheet('শরীরের ভঙ্গি', POSES.map(([n, bn]) => [`${bn} · ${n}`, L.characterSide({ ...cl(c), rig: M.RIG[n] }, 'right')]), 5, 384, 334, 0.94)])),
  ...Object.fromEntries([0, 1].map(p => [`walk_cycles_${p + 1}`, sheet('হাঁটার ধরন (এক চক্রে ৮ ধাপ)', GAITS.slice(p * 5, p * 5 + 5).flatMap(([k, bn, c]) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i ? `${i + 1}/8` : `${bn} · ${k}`, L.characterSide({ ...cl(c), rig: M.gait(i / 8, 2 * M.GAITS[k].A / M.GAITS[k].duty, M.GAITS[k]) }, 'right')])), 8, 240, 200, 0.58)])),
  walk_front_back: sheet('ক্যামেরার দিকে আসা ও দূরে যাওয়া', [1, -1].flatMap(d => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [d > 0 ? `আসা ${i + 1}/8` : `যাওয়া ${i + 1}/8`, (d > 0 ? L.character : L.characterBack)({ ...cl('man'), fg: { p: i / 8, k: 1, s: d, G: M.GAITS.normal, A: 36 } })])), 8, 240, 500, 1.4),
  hand_gestures: sheet('হাতের ভঙ্গি', ARMS.map(([n, bn]) => [`${bn} · ${n}`, L.character({ ...cl('woman'), poseL: one.includes(n) ? 'down' : n, poseR: n })]), 6, 320, 500, 1.25),
};
fs.mkdirSync(path.join(out, 'sheets'), { recursive: true }); fs.mkdirSync(path.join(out, 'poses'), { recursive: true });
// labelled sheets
const os = require('os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'poses-')), sb = path.join(tmp, 'sheets.js'), names = Object.keys(pages);
fs.writeFileSync(sb, `const S=${JSON.stringify(Object.values(pages))};module.exports={frame:(T)=>S[Math.round(T)]};`);
const r = spawnSync('node', [path.join(__dirname, '../render.js'), '--stills', sb, names.map((_, i) => i).join(','), tmp], { stdio: 'inherit' });
if (r.status !== 0) { console.error('rendering the sheets failed'); process.exit(1); }
names.forEach((n, i) => fs.copyFileSync(path.join(tmp, `still_${i.toFixed(2).padStart(7, '0')}.jpg`), path.join(out, 'sheets', n + '.jpg')));
// single transparent pictures, as vector files that any editor opens
let count = 0;
for (const c of Object.keys(CAST)) for (const [n] of POSES) {
  L.resetUid();
  const svg = L.characterSide({ ...cl(c), rig: M.RIG[n], noShadow: true }, 'right');
  fs.writeFileSync(path.join(out, 'poses', `${c}_${n}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-190 -300 380 320" width="760" height="640">${svg}</svg>\n`); count++;
}
console.log(`${names.length} sheets, ${count} single poses -> ${out}`);
