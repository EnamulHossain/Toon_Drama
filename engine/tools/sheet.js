#!/usr/bin/env node
// Character sheet (main pose, 5-angle turnaround incl. side views, 12 expressions, palette)
//   node sheet.js RAKIB BABA BON ... --out sheets/       (or --all)
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const F = require('../framework'); const { L, K, C, g, rect, text, line, ell, circ } = F;
const { animal } = require('../animals');
const args = process.argv.slice(2); const oi = args.indexOf('--out'); const out = path.resolve(oi >= 0 ? args[oi + 1] : 'sheets');
let keys = args.filter((a, i) => !a.startsWith('--') && i !== oi + 1); if (args.includes('--all') || !keys.length) keys = K.list().map(x => x.key);
const INK = C.ink, CARD = '#f3ead6', ACC = '#b8452f', EN = "'Hind Siliguri'";
const EXPR = [
  ['neutral', 'স্বাভাবিক'], ['happy', 'খুশি'], ['sad', 'দুঃখ'], ['angry', 'রাগ'],
  ['talking', 'কথা বলা'], ['surprised', 'অবাক'], ['crying', 'কান্না'], ['smug', 'চালাকি'],
  ['shocked', 'হতভম্ব'], ['determined', 'দৃঢ়'], ['relieved', 'স্বস্তি'], ['excited', 'উত্তেজিত'],
];
const cardBox = (x, y, w, h, label) => rect(x, y, w, h, CARD, { sw: 2.5, rx: 14 }) + (label ? rect(x + 18, y - 16, label.length * 11 + 34, 32, INK, { rx: 8, sw: 0, stroke: 'none' }) + text(x + 18 + (label.length * 11 + 34) / 2, y + 7, label, { font: EN, w: 600, size: 17, fill: '#f3ead6' }) : '');
function sheet(key) {
  const raw = K[key], o = K.clean(raw), sc = raw.__scale ?? 1, desc = raw.__desc;
  let s = `<rect width="1920" height="1080" fill="#e9dcc0"/>` + rect(0, 0, 1920, 108, INK, { sw: 0, stroke: 'none' });
  s += text(40, 44, raw.__animal ? 'ANIMAL PRESET SHEET · BANGLA TOON DRAMA' : 'CHARACTER SHEET · BANGLA TOON DRAMA', { anchor: 'start', font: EN, w: 600, size: 20, fill: '#e3b66b' }) + text(40, 92, key, { anchor: 'start', size: 46, fill: '#f6efe0' }) + text(1880, 70, desc, { anchor: 'end', size: 24, fill: '#cdbb98', w: 500 });
  if (raw.__animal) {
    const a = (extra) => animal({ species: raw.species, color: raw.color, spots: raw.spots, t: 0.5, noBlink: true, ...extra });
    s += cardBox(36, 140, 900, 905, 'MAIN') + g(a({}), `translate(486 900) scale(${3.0 * sc})`);
    s += cardBox(964, 140, 920, 430, 'VIEWS') + g(a({ flip: 1 }), 'translate(1200 520) scale(1.5)') + g(a({ flip: -1 }), 'translate(1640 520) scale(1.5)');
    s += cardBox(964, 610, 920, 435, 'MOODS');
    [['neutral', 'স্বাভাবিক'], ['happy', 'খুশি'], ['sad', 'দুঃখ'], ['angry', 'রাগ'], ['surprised', 'অবাক'], ['sleepy', 'ঘুমন্ত'], ['worried', 'চিন্তিত'], ['crying', 'কান্না']].forEach(([ex, bn], i) => {
      const x = 1080 + (i % 4) * 225, y = 790 + Math.floor(i / 4) * 195;
      s += g(a({ expr: ex, mouth: ex === 'happy' || ex === 'surprised' }), `translate(${x} ${y}) scale(0.82)`) + text(x, y + 36, bn, { size: 18 });
    });
    return s;
  }
  s += cardBox(36, 140, 600, 905, 'MAIN POSE') + g(L.character(o), `translate(336 990) scale(${2.25 * sc})`);
  s += cardBox(664, 140, 840, 470, 'TURNAROUND (5 VIEWS)');
  [
    ['সামনে', L.character({ ...o })],
    ['বাম পাশ', L.characterSide({ ...o }, 'left')],
    ['ডান পাশ', L.characterSide({ ...o }, 'right')],
    ['৩/৪ ডান', L.character({ ...o, facing: '3/4R', look: 0.4 })],
    ['পিছনে', L.characterBack(o)],
  ].forEach(([n, svg], i) => { const x = 758 + i * 164, tSc = sc * (o.headwear === 'mathal' ? 0.80 : 0.92); s += g(svg, `translate(${x} 580) scale(${tSc.toFixed(2)})`) + text(x, 190, n, { size: 20 }); });
  s += cardBox(664, 640, 840, 405, 'EXPRESSIONS (12)');
  EXPR.forEach(([ex, bn], i) => {
    const x = 770 + (i % 4) * 210, y = 720 + Math.floor(i / 4) * 124;
    s += circ(x, y, 42, '#e9dcbf', { stroke: 'none' }) + g(L.head({ skin: C.skin, R: 30, ...o, __withHairBack: true }, o.R ?? 30, { ...L.EXPR[ex] }), `translate(${x} ${y - 3}) scale(1.12)`) + rect(x - 52, y + 36, 104, 24, CARD, { rx: 6, sw: 1.5 }) + text(x, y + 54, bn, { size: 16 });
  });
  s += cardBox(1532, 140, 352, 905, 'PALETTE · PARAMS');
  const pal = [['skin', o.skin], ['top', o.top], ['sleeve', o.sleeve], ['lungi', o.lungi], ['pajama', o.pajama], ['hair', o.hairColor ?? (o.hair ? C.hair : null)], ['hijab', o.hijabColor], ['vest', o.vest], ['tie', o.tie]].filter(p => p[1] && p[1].startsWith && p[1].startsWith('#'));
  pal.forEach(([n, h], i) => { const y = 180 + i * 50; s += rect(1556, y, 64, 36, h, { rx: 6, sw: 2 }) + text(1636, y + 26, n, { anchor: 'start', font: EN, w: 600, size: 20 }) + text(1862, y + 26, h.toUpperCase(), { anchor: 'end', font: EN, w: 500, size: 17, fill: '#7a6a55' }); });
  const params = Object.entries(o).filter(([k, v]) => typeof v !== 'object' && !String(v).startsWith('#')).map(([k, v]) => `${k}: ${v}`);
  params.forEach((p, i) => { s += text(1556, 180 + pal.length * 50 + 30 + i * 28, p, { anchor: 'start', font: 'monospace', w: 500, size: 17, fill: '#4a3a2a' }); });
  return s;
}
fs.mkdirSync(out, { recursive: true });
const tmp = path.join(out, '_sheets.js');
const svgs = keys.map(sheet);
fs.writeFileSync(tmp, `const S=${JSON.stringify(svgs)};module.exports={frame:(T)=>S[Math.round(T)]};`);
const rr = spawnSync('node', [path.join(__dirname, '../render.js'), '--stills', tmp, keys.map((_, i) => i).join(','), out], { stdio: 'inherit', env: process.env });
keys.forEach((k, i) => { const f = path.join(out, `still_${i.toFixed(2).padStart(7, '0')}.jpg`); if (fs.existsSync(f)) fs.renameSync(f, path.join(out, `sheet_${k}.jpg`)); });
if (rr.status !== 0) { fs.unlinkSync(tmp); console.error('rendering the sheets failed'); process.exit(1); }
fs.unlinkSync(tmp); const gp = path.join(out, 'grain_1920x1080.png'); if (fs.existsSync(gp)) fs.unlinkSync(gp);
console.log('sheets ->', out);
