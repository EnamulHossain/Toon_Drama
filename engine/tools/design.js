#!/usr/bin/env node
// DESIGN SHEETS from a story bible:  node design.js story.json outDir
//   char_<id>.jpg   — human: main pose, turnaround, 8 expressions, palette | animal: views + moods
//   lineup.jpg      — the whole cast together (height / colour comparison) in the first location
//   loc_<id>.jpg    — each location plate (its time of day + extras), with a day/night alt
// Review these BEFORE rendering the video; fix the bible until every character is distinct and right.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const F = require('../framework'); const { L, C, g, rect, text, circ, ell } = F;
const { loadStory } = require('../story');
const E = require('../envs');
const { animal } = require('../animals');
const [storyPath, outArg] = process.argv.slice(2);
const out = path.resolve(outArg || 'design'); fs.mkdirSync(out, { recursive: true });
const ST = loadStory(path.resolve(storyPath), path.dirname(path.resolve(storyPath)));
const INK = C.ink, CARD = '#f3ead6', FONT = "'Hind Siliguri'";
const EXPR = [
  ['neutral', 'স্বাভাবিক'], ['happy', 'খুশি'], ['sad', 'দুঃখ'], ['angry', 'রাগ'],
  ['talking', 'কথা বলা'], ['surprised', 'অবাক'], ['crying', 'কান্না'], ['worried', 'চিন্তিত'],
  ['shocked', 'হতভম্ব'], ['determined', 'দৃঢ়'], ['relieved', 'স্বস্তি'], ['excited', 'উত্তেজিত'],
];
const box = (x, y, w, h, label) => rect(x, y, w, h, CARD, { sw: 2.5, rx: 14 }) + (label ? rect(x + 18, y - 16, label.length * 11 + 34, 32, INK, { rx: 8, sw: 0, stroke: 'none' }) + text(x + 18 + (label.length * 11 + 34) / 2, y + 7, label, { w: 600, size: 17, fill: '#f3ead6' }) : '');
const header = (kind, name, desc) => `<rect width="1920" height="1080" fill="#e9dcc0"/>` + rect(0, 0, 1920, 108, INK, { sw: 0, stroke: 'none' }) + text(40, 44, kind, { anchor: 'start', w: 600, size: 20, fill: '#e3b66b' }) + text(40, 92, name, { anchor: 'start', size: 46, fill: '#f6efe0' }) + text(1880, 70, (desc || '').slice(0, 90), { anchor: 'end', size: 22, fill: '#cdbb98', w: 500 });

function humanSheet(id, o) {
  const sc = o.__scale ?? 1, clean = F.K.clean(o), fit = Math.min(1, 1 / sc) * sc;
  let s = header('CHARACTER SHEET', `${o.__name ?? id}  ·  ${id}`, o.__desc);
  s += box(36, 140, 600, 905, "MAIN POSE") + g(L.character(clean), `translate(336 990) scale(${2.25 * Math.max(sc, 0.75)})`);
  s += box(664, 140, 840, 470, 'TURNAROUND (5 VIEWS)');
  [
    ['সামনে', L.character(clean)],
    ['বাম পাশ', L.characterSide(clean, 'left')],
    ['ডান পাশ', L.characterSide(clean, 'right')],
    ['৩/৪ ডান', L.character({ ...clean, facing: '3/4R', look: 0.4 })],
    ['পিছনে', L.characterBack(clean)],
  ].forEach(([n, svg], i) => { const x = 758 + i * 164, tSc = sc * (clean.headwear === 'mathal' ? 0.80 : 0.92); s += g(svg, `translate(${x} 580) scale(${tSc.toFixed(2)})`) + text(x, 190, n, { size: 20 }); });
  s += box(664, 640, 840, 405, 'EXPRESSIONS');
  EXPR.forEach(([ex, bn], i) => {
    const x = 770 + (i % 4) * 210, y = 720 + Math.floor(i / 4) * 124;
    s += circ(x, y, 42, '#e9dcbf', { stroke: 'none' }) + g(L.head({ skin: C.skin, R: 30, ...clean, __withHairBack: true }, clean.R ?? 30, { ...L.EXPR[ex] }), `translate(${x} ${y - 3}) scale(1.12)`) + rect(x - 52, y + 36, 104, 24, CARD, { rx: 6, sw: 1.5 }) + text(x, y + 54, bn, { size: 16 });
  });
  s += box(1532, 140, 352, 905, 'PALETTE · DESIGN');
  const pal = [['skin', clean.skin], ['top', clean.top], ['bottom', clean.lungi ?? clean.pajama ?? clean.skirt ?? clean.shorts], ['accent', clean.border ?? clean.sash ?? clean.vest ?? clean.tie ?? clean.orna ?? clean.coat], ['hair', clean.hairColor ?? (clean.hair ? C.hair : null)], ['headwear', clean.hijabColor ?? clean.capColor]].filter(p => p[1] && String(p[1]).startsWith('#'));
  pal.forEach(([n, h], i) => { const y = 180 + i * 50; s += rect(1556, y, 64, 36, h, { rx: 6, sw: 2 }) + text(1636, y + 26, n, { anchor: 'start', w: 600, size: 20 }) + text(1862, y + 26, h.toUpperCase(), { anchor: 'end', w: 500, size: 17, fill: '#7a6a55' }); });
  const facts = [`age: ${o.__age ?? '-'}`, `scale: ${sc.toFixed(2)}`, ...Object.entries(clean).filter(([k, v]) => ['hair', 'headwear', 'beard', 'mustache', 'glasses', 'topDetail', 'bottom', 'prop', 'headShape'].includes(k) && v).map(([k, v]) => `${k}: ${v}`)];
  facts.forEach((p, i) => { s += text(1556, 200 + pal.length * 50 + 30 + i * 30, p, { anchor: 'start', w: 500, size: 19, fill: '#4a3a2a' }); });
  return s;
}
function animalSheet(id, o) {
  let s = header('ANIMAL SHEET', `${o.__name ?? id}  ·  ${o.species}`, o.__desc);
  const a = (extra) => animal({ species: o.species, color: o.color, spots: o.spots, t: 0.5, noBlink: true, ...extra });
  s += box(36, 140, 900, 905, 'MAIN') + g(a({}), `translate(486 900) scale(${3.0 * (o.__scale ?? 1)})`);
  s += box(964, 140, 920, 430, 'VIEWS') + g(a({ flip: 1 }), 'translate(1200 520) scale(1.5)') + g(a({ flip: -1 }), 'translate(1640 520) scale(1.5)');
  s += box(964, 610, 920, 435, 'MOODS');
  [['neutral', 'স্বাভাবিক'], ['happy', 'খুশি'], ['sad', 'দুঃখ'], ['angry', 'রাগ'], ['surprised', 'অবাক'], ['sleepy', 'ঘুমন্ত'], ['worried', 'চিন্তিত'], ['crying', 'কান্না']].forEach(([ex, bn], i) => {
    const x = 1080 + (i % 4) * 225, y = 790 + Math.floor(i / 4) * 195;
    s += g(a({ expr: ex, mouth: ex === 'happy' || ex === 'surprised' }), `translate(${x} ${y}) scale(0.82)`) + text(x, y + 36, bn, { size: 18 });
  });
  return s;
}
function lineup(ids, loc) {
  const k = E.kit({ ...loc, time: loc.time ?? 'day' });
  const vx = k.bw > 1920 ? (k.bw - 1920) / 2 : 0;
  let s = `<svg x="0" y="0" width="1920" height="1080" viewBox="${vx} 0 1920 1080">${k.draw({ T: 1, lt: 1, ta: 1, cx: k.bw / 2 })}</svg>`;
  const n = ids.length, gap = Math.min(220, 1760 / Math.max(1, n));
  ids.forEach((id, i) => { const o = ST.chars[id], x = 960 + (i - (n - 1) / 2) * gap;
    s += o.__animal ? g(animal({ species: o.species, color: o.color, spots: o.spots, t: 1 }), `translate(${x} 1000) scale(${1.0 * (o.__scale ?? 1)})`) : g(L.character(F.K.clean(o)), `translate(${x} 990) scale(${1.15 * (o.__scale ?? 1)})`);
    s += rect(x - gap / 2 + 6, 1010, gap - 12, 56, '#f6efe0', { rx: 10, sw: 2.2 }) + text(x, 1048, o.__name ?? id, { size: Math.min(26, gap / 6) }); });
  return s + rect(0, 0, 1920, 84, INK, { stroke: 'none', sw: 0, op: 0.9 }) + text(40, 56, 'CAST LINE-UP · চরিত্র পরিচিতি', { anchor: 'start', size: 36, fill: '#f6efe0' });
}
function locSheet(id, loc) {
  const alt = loc.time === 'night' ? 'day' : 'night';
  let s = header('ENVIRONMENT', `${loc.name ?? id}  ·  ${loc.type}`, `${loc.time ?? 'day'}${loc.weather ? ' · ' + loc.weather : ''} · extras: ${(loc.extras || []).join(', ') || '—'}`);
  const plate = (spec, x, y, w) => {
    const k = E.kit(spec), vx = k.bw > 1920 ? (k.bw - 1920) / 2 : 0, h = w * 9 / 16;
    const c0 = { T: 1.2, lt: 1, ta: 1, cx: k.bw / 2 };
    const p = k.draw(c0) + (k.fg ? k.fg(c0) : '');
    return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${vx} 0 1920 1080">${p}</svg>` + rect(x, y, w, h, 'none', { sw: 3 });
  };
  s += plate({ ...loc }, 40, 140, 1240) + text(660, 870, `${loc.time ?? 'day'} (main)`, { size: 26 });
  s += plate({ ...loc, time: alt }, 1320, 140, 560) + text(1600, 480, alt, { size: 24 });
  const k = E.kit(loc);
  s += box(1320, 530, 560, 510, 'STAGING') + text(1340, 590, `actor feet y = ${k.floor}`, { anchor: 'start', size: 22, w: 500 }) + text(1340, 630, `actor scale = ${k.sc}`, { anchor: 'start', size: 22, w: 500 }) + text(1340, 670, `slots x = ${Object.values(k.slots ?? {}).join(', ')}`, { anchor: 'start', size: 22, w: 500 }) + text(1340, 710, `scene width = ${k.bw}${k.walk ? ' (walking scene)' : ''}`, { anchor: 'start', size: 22, w: 500 });
  return s;
}
const jobs = [];
for (const [id, o] of Object.entries(ST.chars)) jobs.push([`char_${id}`, o.__animal ? animalSheet(id, o) : humanSheet(id, o)]);
const firstLoc = Object.values(ST.locations)[0] ?? { type: 'village_home', time: 'day' };
jobs.push(['lineup', lineup(Object.keys(ST.chars), firstLoc)]);
for (const [id, l] of Object.entries(ST.locations)) jobs.push([`loc_${id}`, locSheet(id, l)]);
const tmp = path.join(out, '_design_frames.js');
fs.writeFileSync(tmp, `const S=${JSON.stringify(jobs.map(j => j[1]))};const F=require(${JSON.stringify(path.join(__dirname, '../framework'))});module.exports={frame:(T)=>F.L.defsCommon()+F.DEFS+S[Math.round(T)]};`);
const rr = spawnSync('node', [path.join(__dirname, '../render.js'), '--stills', tmp, jobs.map((_, i) => i).join(','), out], { stdio: 'inherit', env: process.env });
jobs.forEach(([name], i) => { const f = path.join(out, `still_${i.toFixed(2).padStart(7, '0')}.jpg`); if (fs.existsSync(f)) fs.renameSync(f, path.join(out, `${name}.jpg`)); });
if (rr.status !== 0) { fs.unlinkSync(tmp); console.error('rendering the sheets failed'); process.exit(1); }
fs.unlinkSync(tmp); for (const f of fs.readdirSync(out)) if (/^(grain.*\.png|_page.*\.html)$/.test(f)) fs.unlinkSync(path.join(out, f));
console.log(`design sheets -> ${out}  (${jobs.length} images)`);
