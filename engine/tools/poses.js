#!/usr/bin/env node
// Movement reference: draws every pose, walking style and hand gesture of the engine as pictures.
//   node tools/poses.js [--out ../assets/motion_reference]
// poses/*.svg = one transparent picture per pose and body type; sheets/*.jpg = labelled contact sheets;
// actions/*.jpg = every action of the screenplay in 6 steps side by side (also the pictures of the editor's action picker).
//   --actions / --sheets = only that part; --only walk,hug = only these actions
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
// close-ups: [label, figure, size, middle of the window above the ground], every cell cut off at its own edge
const closeUps = (title, cells, cols, rows) => {
  const w = 1920 / cols, h = 1016 / rows; let s = `<rect width="1920" height="1080" fill="#e9dcc0"/>` + rect(0, 0, 1920, 64, '#2b211b', { sw: 0, stroke: 'none' }) + text(40, 44, title, { anchor: 'start', size: 30, fill: '#f6efe0' });
  cells.forEach(([label, svg, view, mid], i) => { const x = (i % cols) * w, y = 64 + Math.floor(i / cols) * h, vh = view * (h - 34) / w; s += `<svg x="${x + 4}" y="${y + 32}" width="${w - 8}" height="${h - 34}" viewBox="${-view / 2} ${-mid - vh / 2} ${view} ${vh}">${svg}</svg>` + text(x + w / 2, y + 25, label, { size: 18 }); });
  return F.DEFS + s;
};
const d = (o) => K.clean(design(o)), she = (style, o = {}) => d({ gender: 'female', age: 'young', hair: { style }, ...o }), he = (style, o = {}) => d({ gender: 'male', age: 'adult', hair: { style }, ...o });
const FACES = [['লম্বা চুল', she('long')], ['খোঁপা', she('bun', { age: 'adult', face: { bindi: true, earrings: true, nosePin: true } })], ['পনিটেল', she('ponytail')], ['বেণি', she('braid')], ['বব', she('bob')], ['দুই ঝুঁটি', she('pigtails', { age: 'child' })], ['ঘোমটা', cl('saree')], ['হিজাব', she('long', { headwear: 'hijab' })], ['নিকাব', she('long', { headwear: 'niqab', outfit: { type: 'burqa' } })],
  ['ছোট চুল', he('short')], ['সিঁথি, পাতলা গোঁফ', he('sidePart', { face: { mustache: 'thin' } })], ['কোঁকড়া', he('curly')], ['টাক, পাকা দাড়ি', he('bald', { age: 'elder', face: { beard: 'grey', glasses: true } })], ['টুপি, দাড়ি', he('short', { age: 'middle', headwear: 'tupi', face: { beard: 'black' } })], ['ক্যাপ', he('short', { headwear: 'cap', face: { mustache: 'handlebar' } })], ['গামছা', he('short', { headwear: 'gamchha' })], ['মাথাল', he('short', { headwear: 'mathal' })], ['কেফিয়াহ', he('short', { headwear: 'keffiyeh', outfit: { type: 'thobe' } })]];
const EXPR = [['neutral', 'স্বাভাবিক'], ['happy', 'খুশি'], ['sad', 'দুঃখ'], ['angry', 'রাগ'], ['talking', 'কথা'], ['surprised', 'অবাক'], ['crying', 'কান্না'], ['smug', 'দেমাগ'], ['worried', 'চিন্তা'], ['sleepy', 'ঘুম'], ['scared', 'ভয়'], ['laughing', 'হাসি'], ['shy', 'লজ্জা'], ['confused', 'বিভ্রান্ত'], ['sick', 'অসুস্থ'], ['love', 'ভালোবাসা'], ['shocked', 'স্তব্ধ'], ['determined', 'দৃঢ়'], ['relieved', 'স্বস্তি'], ['annoyed', 'বিরক্ত'], ['excited', 'উত্তেজিত']];
const BLEND = [['neutral', 'happy', 'স্বাভাবিক → খুশি'], ['happy', 'sad', 'খুশি → দুঃখ'], ['neutral', 'angry', 'স্বাভাবিক → রাগ'], ['worried', 'shocked', 'চিন্তা → স্তব্ধ']];
const HANDS = [['down', 'আলগা'], ['fist', 'মুঠি'], ['pointing', 'দেখানো'], ['open_palm', 'খোলা হাত'], ['count1', 'এক'], ['count2', 'দুই'], ['count3', 'তিন'], ['count4', 'চার'], ['count5', 'পাঁচ'], ['thumbs_up', 'বুড়ো আঙুল'], ['grip', 'ধরা'], ['flat', 'চ্যাপ্টা'], ['pinch', 'চিমটি']];
const YAW = [[-1, 'বাঁ পাশ'], [-0.7, '৩/৪ বাঁ'], [-0.4, 'একটু বাঁয়ে'], [0, 'সামনে'], [0.4, 'একটু ডানে'], [0.7, '৩/৪ ডান'], [1, 'ডান পাশ']], NG = M.GAITS.normal;
const DRESS = [['শাড়ি', cl('saree')], ['কামিজ', she('long')], ['লুঙ্গি', he('short', { outfit: { type: 'panjabi_lungi' } })], ['বোরকা', she('long', { headwear: 'niqab', outfit: { type: 'burqa' } })]];
const pages = {
  profile_faces: closeUps('পাশ থেকে মুখ', FACES.map(([n, c]) => [n, L.characterSide({ ...c, prop: null, rig: M.RIG.stand }, 'right'), 130, 235 * (c.age === 'child' ? 1 : 1)]), 6, 3),
  expressions_profile: closeUps('মুখের ভাব: পাশ থেকে', EXPR.map(([e, bn]) => [`${bn} · ${e}`, L.characterSide({ ...cl('woman'), expr: e, rig: M.RIG.stand }, 'right'), 130, 238]), 7, 3),
  expressions_front: closeUps('মুখের ভাব: সামনে থেকে', EXPR.map(([e, bn]) => [`${bn} · ${e}`, L.character({ ...cl('man'), expr: e }), 130, 238]), 7, 3),
  expression_change: closeUps('ভাব বদলানোর ধাপ', BLEND.flatMap(([a, b, bn]) => [0, 0.2, 0.4, 0.6, 0.8, 1].map(w => [w ? `${Math.round(w * 100)}%` : bn, L.character({ ...cl('woman'), expr: b, exprFrom: a, exprW: w }), 140, 238])), 6, 4),
  hand_shapes: closeUps('হাত ও আঙুল', HANDS.map(([h, bn]) => [`${bn} · ${h}`, g(L.character({ ...cl('man'), handR: h, poseR: h === 'down' ? 'down' : h === 'thumbs_up' ? [40, 110] : [30, 160] }), h === 'down' ? 'translate(-30 0)' : h === 'thumbs_up' ? 'translate(-78 0)' : 'translate(-52 0)'), h === 'down' ? 80 : 90, h === 'down' ? 92 : h === 'thumbs_up' ? 160 : 186]), 5, 3),
  body_angles: sheet('শরীরের কোণ: পাশ, ৩/৪, সামনে', ['man', 'saree'].flatMap(c => YAW.map(([y, bn]) => [bn, L.character({ ...cl(c), yaw: y, faceTurn: y * 0.85 })])), 7, 274, 500, 1.4),
  cloth_walk: sheet('কাপড়ের চলন (আঁচল, ওড়না, কুঁচি)', DRESS.flatMap(([bn, c]) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i ? `${i + 1}/8` : bn, L.characterSide({ ...c, prop: null, rig: M.gait(i / 8, 2 * NG.A / NG.duty, NG), drag: 0.8, t: i / 8 }, 'right')])), 8, 240, 250, 0.74),
  ...Object.fromEntries(['man', 'woman', 'saree'].map(c => [`poses_${c}`, sheet('শরীরের ভঙ্গি', POSES.map(([n, bn]) => [`${bn} · ${n}`, L.characterSide({ ...cl(c), rig: M.RIG[n] }, 'right')]), 5, 384, 334, 0.94)])),
  ...Object.fromEntries([0, 1].map(p => [`walk_cycles_${p + 1}`, sheet('হাঁটার ধরন (এক চক্রে ৮ ধাপ)', GAITS.slice(p * 5, p * 5 + 5).flatMap(([k, bn, c]) => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i ? `${i + 1}/8` : `${bn} · ${k}`, L.characterSide({ ...cl(c), rig: M.gait(i / 8, 2 * M.GAITS[k].A / M.GAITS[k].duty, M.GAITS[k]) }, 'right')])), 8, 240, 200, 0.58)])),
  walk_front_back: sheet('ক্যামেরার দিকে আসা ও দূরে যাওয়া', [1, -1].flatMap(d => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [d > 0 ? `আসা ${i + 1}/8` : `যাওয়া ${i + 1}/8`, (d > 0 ? L.character : L.characterBack)({ ...cl('man'), fg: { p: i / 8, k: 1, s: d, G: M.GAITS.normal, A: 36 } })])), 8, 240, 500, 1.4),
  hand_gestures: sheet('হাতের ভঙ্গি', ARMS.map(([n, bn]) => [`${bn} · ${n}`, L.character({ ...cl('woman'), poseL: one.includes(n) ? 'down' : n, poseR: n })]), 6, 320, 500, 1.25),
};
const has = (f) => process.argv.includes(f), oy = process.argv.indexOf('--only'), only = oy > 0 ? process.argv[oy + 1].split(',') : null;
const os = require('os');
if (!has('--actions') && !only) sheets(); if (!has('--sheets')) actions();
function sheets() {
fs.mkdirSync(path.join(out, 'sheets'), { recursive: true }); fs.mkdirSync(path.join(out, 'poses'), { recursive: true });
// labelled sheets
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'poses-')), sb = path.join(tmp, 'sheets.js'), names = Object.keys(pages);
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
}
// every action in 6 steps, filmed by the real engine on a plain stage
function actions() {
  const { demoFilm } = require('../catalog'), film = demoFilm(), N = 6, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'actions-')), sb = path.join(tmp, 'film.js'), dir = path.join(out, 'actions');
  fs.writeFileSync(path.join(tmp, 'film.json'), JSON.stringify(film.screenplay));
  fs.writeFileSync(sb, `module.exports=require(${JSON.stringify(path.join(__dirname, '../play.js'))}).build({screenplay:${JSON.stringify(path.join(tmp, 'film.json'))},baseDir:${JSON.stringify(tmp)}});`);
  const P = require(sb), jobs = film.items.map((it, si) => { const bs = P.beats.filter(b => b.si === si), b = bs[bs.length - 1], a = b.T0 + 0.06, z = b.T1 - 0.12; return { it, ts: [...Array(N)].map((_, i) => +(a + (z - a) * i / (N - 1)).toFixed(2)) }; }).filter(j => !only || only.includes(j.it.id));
  const r = spawnSync('node', [path.join(__dirname, '../render.js'), '--stills', sb, jobs.flatMap(j => j.ts).join(','), tmp], { stdio: 'inherit' });
  if (r.status !== 0) { console.error('filming the actions failed'); process.exit(1); }
  fs.mkdirSync(dir, { recursive: true });
  for (const { it, ts } of jobs) {
    const w = it.demo.w ?? 640, h = Math.min(1080, w), x = Math.max(0, Math.min(1920 - w, (it.demo.x ?? 960) - w / 2)), y = Math.max(0, Math.min(1080 - h, (it.demo.y ?? 690) - h / 2)), inp = ts.flatMap(t => ['-i', path.join(tmp, `still_${t.toFixed(2).padStart(7, '0')}.jpg`)]);
    const f = spawnSync('ffmpeg', ['-v', 'error', '-y', ...inp, '-filter_complex', ts.map((_, i) => `[${i}]crop=${w}:${h}:${x}:${y},scale=240:240:force_original_aspect_ratio=decrease,pad=240:240:(ow-iw)/2:(oh-ih)/2:0xeadfc6[v${i}]`).join(';') + ';' + ts.map((_, i) => `[v${i}]`).join('') + `hstack=inputs=${N}`, '-frames:v', '1', '-q:v', '4', path.join(dir, it.id + '.jpg')]);
    if (f.status !== 0) { console.error(it.id, String(f.stderr)); process.exit(1); }
  }
  console.log(`${jobs.length} actions -> ${dir}`);
}
