// Environments, props and phone UIs for episode 1 (same flat style as the sheets)
const L = require('./lib');
const { C, g, rect, text, line, path, ell, circ, character } = L;
const W = 1920, H = 1080;
const rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const lg = (id, stops, vert = true) => `<linearGradient id="${id}" x1="0" y1="0" x2="${vert ? 0 : 1}" y2="${vert ? 1 : 0}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a ?? 1}"/>`).join('')}</linearGradient>`;

// ------------------------------------------------------------ props ---
function wallClock(x, y, r, hh, mm) {
  let s = circ(x, y, r + 6, '#7b4d2f', { sw: 3 }) + circ(x, y, r, '#f6f1e4', { sw: 2.4 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; s += line(x + Math.sin(a) * r * 0.78, y - Math.cos(a) * r * 0.78, x + Math.sin(a) * r * 0.9, y - Math.cos(a) * r * 0.9, { sw: i % 3 ? 1.6 : 3 }); }
  const ha = ((hh % 12) + mm / 60) / 12 * Math.PI * 2, ma = mm / 60 * Math.PI * 2;
  s += line(x, y, x + Math.sin(ha) * r * 0.5, y - Math.cos(ha) * r * 0.5, { sw: 4.5 }) + line(x, y, x + Math.sin(ma) * r * 0.75, y - Math.cos(ma) * r * 0.75, { sw: 3 });
  return s + circ(x, y, 4, C.ink, { stroke: 'none' });
}
function chouki(x, y, w, o = {}) { // wooden bed, top surface at y
  let s = rect(x, y, w, 26, '#8a5634', { sw: 3 }) + rect(x, y + 26, w, 30, '#74462a', { sw: 3 });
  s += rect(x + 16, y + 56, 20, 60, '#5e3820', { sw: 2.6 }) + rect(x + w - 36, y + 56, 20, 60, '#5e3820', { sw: 2.6 });
  if (o.kantha !== false) { // patterned quilt
    s += path(`M ${x + w * 0.35} ${y - 4} L ${x + w - 6} ${y - 4} L ${x + w + 4} ${y + 40} L ${x + w * 0.33} ${y + 40} Z`, '#b9524a', { sw: 2.6 });
    for (let i = 0; i < 8; i++) s += line(x + w * 0.38 + i * w * 0.08, y + 2, x + w * 0.37 + i * w * 0.08 + 6, y + 36, { stroke: '#f0d9a8', sw: 2, op: 0.7 });
  }
  if (o.pillow !== false) s += ell(x + 80, y - 10, 62, 20, '#ebe3cf', { sw: 2.6 });
  return s;
}
function door(x, y, w, h, o = {}) {
  L.ANCHOR.add('door', { x: x + w / 2, y: y + h, w, h, col: o.color ?? '#3f8ea2', leaves: 1, open: o.open > 0.5, inside: o.inside });
  let s = rect(x - 12, y - 12, w + 24, h + 12, '#7b4d2f', { sw: 3 });
  if (o.open) {
    s += rect(x, y, w, h, o.inside ?? '#2a1c14', { sw: 2.6 });
    if (o.glow) s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#doorGlow)"/>`;
    if (o.insideSvg) s += o.insideSvg;
    s += path(`M ${x} ${y} L ${x + w * (o.open > 0.5 ? 0.25 : 0.6)} ${y + 16} L ${x + w * (o.open > 0.5 ? 0.25 : 0.6)} ${y + h - 6} L ${x} ${y + h} Z`, o.color ?? '#3f8ea2', { sw: 2.6 });
  } else {
    s += rect(x, y, w, h, o.color ?? '#3f8ea2', { sw: 2.6 }) + line(x + w / 2, y, x + w / 2, y + h, { sw: 2.4 });
  }
  return s;
}
function lantern(x, y, sc = 1, lit = true, flick = 1) { return L.lantern(x, y, sc, lit).replace('r="' + (140 * sc) + '"', 'r="' + (140 * sc * flick) + '"'); }
function taka(x, y, sc, val, col) {
  const c0 = col ?? (String(val) === '১০' ? '#d47494' : String(val) === '২০' ? '#6ca86c' : String(val) === '৫০' ? '#d48d56' : '#8ea6c9');
  return g(rect(-80, -38, 160, 76, c0, { rx: 4, sw: 2.4 }) + rect(-70, -28, 140, 56, 'none', { stroke: L.shade(c0, -0.35), sw: 1.6, rx: 3 }) +
    circ(-40, 0, 18, L.shade(c0, 0.3), { sw: 1.6 }) + text(30, 12, val, { size: 34, fill: L.shade(c0, -0.55) }), `translate(${x} ${y}) scale(${sc})`);
}
function fileFolder(x, y, sc = 1, col = '#d8b55a') {
  return g(path('M -36 -26 L -12 -26 L -6 -20 L 36 -20 L 36 26 L -36 26 Z', col, { sw: 2.4 }) + rect(-30, -16, 60, 38, '#f4efe3', { sw: 1.6 }) + line(-22, -4, 20, -4, { sw: 1.4, op: 0.5 }) + line(-22, 6, 14, 6, { sw: 1.4, op: 0.5 }), `translate(${x} ${y}) scale(${sc})`);
}
function phoneSmall(x, y, sc, lit, rot = 0) {
  return g((lit ? `<circle cx="0" cy="0" r="90" fill="url(#phoneGlow)"/>` : '') + rect(-14, -26, 28, 52, '#1e2328', { rx: 5, sw: 2.4 }) + rect(-10, -20, 20, 38, lit ? '#9fe0d0' : '#2f3a40', { rx: 2, sw: 0, stroke: 'none' }), `translate(${x} ${y}) rotate(${rot}) scale(${sc})`);
}
function bike(x, y, sc, col = '#c0392b') {
  return g(circ(-60, 0, 30, '#2b2b2b', { sw: 3 }) + circ(-60, 0, 12, '#9aa', { sw: 2 }) + circ(60, 0, 30, '#2b2b2b', { sw: 3 }) + circ(60, 0, 12, '#9aa', { sw: 2 }) +
    path('M -60 0 L -20 -36 L 30 -36 L 60 0', 'none', { sw: 5 }) + path('M -34 -40 Q -10 -70 30 -52 L 40 -36 L -30 -30 Z', col, { sw: 2.6 }) + path('M 40 -40 L 52 -66 L 68 -66', 'none', { sw: 4 }) + rect(-50, -54, 40, 10, '#222', { rx: 4, sw: 2 }), `translate(${x} ${y}) scale(${sc})`);
}

// ------------------------------------------------------------ rooms ---
// Rakib's room. o: { night, clock:[h,m], lantern, doorOpen, doorGlow, beams }
function room(o = {}) {
  let s = `<defs>${lg('rmWall', [[0, '#e0c191'], [1, '#cfa874']])}${lg('rmFloor', [[0, '#a37a55'], [1, '#8a6444']])}
  <radialGradient id="doorGlow" cx=".5" cy=".6" r=".7"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".9"/><stop offset="1" stop-color="#7a4a20" stop-opacity="0"/></radialGradient>
  <radialGradient id="phoneGlow"><stop offset="0" stop-color="#b8fff0" stop-opacity=".7"/><stop offset="1" stop-color="#b8fff0" stop-opacity="0"/></radialGradient></defs>`;
  s += `<rect width="${W}" height="${H}" fill="url(#rmWall)"/>`;
  const r = rng(21);
  for (let i = 0; i < 26; i++) s += ell(r() * W, 60 + r() * 700, 22 + r() * 30, 6 + r() * 4, '#b98d5a', { stroke: 'none', op: 0.4 });
  s += path('M 1180 120 l 18 40 l -10 30 l 22 50', 'none', { sw: 1.6, op: 0.35 });
  // window
  s += rect(250, 150, 260, 230, o.night ? '#1d2440' : '#bfe0ee', { sw: 3 });
  if (o.night) s += circ(440, 210, 26, '#f3efd8', { stroke: 'none', op: 0.9 });
  else s += ell(330, 240, 60, 22, '#ffffff', { stroke: 'none', op: 0.7 });
  for (let i = 1; i < 5; i++) s += rect(250 + i * 52 - 4, 150, 8, 230, '#7b4d2f', { sw: 1.6 });
  s += rect(236, 136, 288, 14, '#7b4d2f', { sw: 2.4 }) + rect(236, 380, 288, 14, '#7b4d2f', { sw: 2.4 });
  // calendar & clock & shelf
  s += rect(700, 170, 150, 170, '#f4efe3', { sw: 2.4 }) + rect(700, 170, 150, 40, '#c9372d', { sw: 2.4 }) + text(775, 198, '২০২৬', { size: 22, fill: '#fff' });
  for (let i = 0; i < 20; i++) s += circ(722 + (i % 5) * 26, 232 + Math.floor(i / 5) * 26, 3, C.ink, { stroke: 'none', op: 0.55 });
  s += wallClock(1060, 230, 62, ...(o.clock ?? [8, 10]));
  s += rect(1180, 330, 200, 14, '#7b4d2f', { sw: 2.4 }) + rect(1192, 290, 22, 40, '#3f6a9e', { sw: 2 }) + rect(1216, 296, 20, 34, '#b8452f', { sw: 2 }) + rect(1238, 286, 24, 44, '#e3c26a', { sw: 2 }) + fileFolder(1320, 312, 0.7);
  // rope with gamchha
  s += path('M 560 70 Q 880 110 1160 70', 'none', { sw: 2 }) + path('M 760 92 L 840 96 L 836 170 L 762 166 Z', '#c9352b', { sw: 2.2 }) + path('M 772 120 L 830 124 M 772 140 L 830 144', 'none', { stroke: '#f4efe3', sw: 3 });
  // floor
  s += `<rect x="-5" y="800" width="${W + 10}" height="290" fill="url(#rmFloor)" stroke="${C.ink}" stroke-width="3"/>`;
  // door (right)
  s += door(1500, 330, 250, 470, { open: o.doorOpen, glow: o.doorGlow, insideSvg: o.doorInside, inside: o.night ? '#140e0b' : '#3a2a20' });
  // bed
  s += chouki(160, 700, 720, { pillow: true });
  // small table + lantern
  s += rect(1150, 690, 200, 18, '#7b4d2f', { sw: 2.6 }) + rect(1162, 708, 16, 100, '#5e3820', { sw: 2.2 }) + rect(1322, 708, 16, 100, '#5e3820', { sw: 2.2 });
  if (o.lantern !== false) s += lantern(1250, 690, 1.15, !!o.night, o.flick ?? 1);
  if (!o.night && o.beams !== false) s += `<path d="M 260 160 L 500 160 L 1040 1080 L 560 1080 Z" fill="#fff6d8" opacity=".16"/>`;
  return s;
}
function nightTint(strength = 1, lx = 1250, ly = 640) {
  require('./lighting').lamp(lx, ly, 560, '#ffbf5a', Math.min(1, 0.75 * strength));
  return `<rect width="${W}" height="${H}" fill="#1b2140" opacity="${0.58 * strength}" style="mix-blend-mode:multiply"/>
  <circle cx="${lx}" cy="${ly}" r="560" fill="url(#lampWarm)" style="mix-blend-mode:screen" opacity="${0.75 * strength}"/>`;
}

function village(o = {}) { // morning / day / evening / dusk
  const skies = { morning: { sky1: '#b9cbd2', sky2: '#efe3c4' }, day: {}, golden: { sky1: '#e9b76f', sky2: '#f6dca5' }, dusk: { sky1: '#6f7090', sky2: '#c99a7a' } };
  return L.sceneVillage({ sky: skies[o.time ?? 'day'] });
}

function road(o = {}) { // 3840 wide, horizon 600
  const WW = 3840;
  let s = `<defs>${lg('rdSky', o.dusk ? [[0, '#4d4f72'], [0.6, '#b07c6a'], [1, '#e0a874']] : [[0, '#e7a86a'], [0.65, '#f5cf8f'], [1, '#fbe3b0']])}${lg('rdGr', [[0, '#c7a57a'], [1, '#b48f62']])}</defs>`;
  s += `<rect width="${WW}" height="${H}" fill="url(#rdSky)"/>`;
  s += `<circle cx="${o.sunX ?? 2600}" cy="${o.dusk ? 640 : 520}" r="${o.dusk ? 70 : 90}" fill="${o.dusk ? '#e98a5a' : '#ffe9b0'}" opacity="${o.dusk ? 0.7 : 0.95}"/>`;
  s += `<circle cx="${o.sunX ?? 2600}" cy="520" r="420" fill="url(#sun)" opacity="${o.dusk ? 0.3 : 0.8}"/>`;
  // distant tree line
  let tl = 'M 0 600 ';
  const r = rng(4);
  for (let x = 0; x <= WW; x += 60) tl += `Q ${x + 30} ${560 - r() * 50} ${x + 60} 600 `;
  s += path(tl + `L ${WW} 640 L 0 640 Z`, o.dusk ? '#4c5a48' : '#7f8c55', { sw: 2.4 });
  for (let i = 0; i < 9; i++) s += L.coconut(200 + i * 430, 610, 220 + (i % 3) * 40, 0.75, i % 2 ? 14 : -10).replace(/#6e9a45/g, o.dusk ? '#4d6a3c' : '#6e9a45');
  s += rect(-5, 600, WW + 10, 80, o.dusk ? '#56713f' : '#7aa050', { sw: 2.6 });
  // tea stall & tin shops
  for (const [x, c] of [[700, '#9a7a5a'], [1900, '#7e8fa8'], [3100, '#a0694c']]) {
    s += rect(x, 470, 260, 170, c, { sw: 3 }) + path(`M ${x - 20} 470 L ${x + 280} 470 L ${x + 250} 440 L ${x + 10} 440 Z`, '#8b8f94', { sw: 2.6 }) + rect(x + 30, 520, 200, 120, '#3a2a20', { sw: 2.4 });
  }
  s += text(830, 465, 'চায়ের দোকান', { size: 26, fill: '#3a2a20' });
  // poles + wires
  let wires = '';
  for (let x = 300; x < WW; x += 640) { s += rect(x - 6, 330, 12, 380, '#6b5a4a', { sw: 2 }) + rect(x - 40, 350, 80, 8, '#6b5a4a', { sw: 1.6 }); wires += `${x} 352 `; }
  const px = []; for (let x = 300; x < WW; x += 640) px.push(x);
  for (let i = 0; i < px.length - 1; i++) for (const dy of [0, 10]) s += path(`M ${px[i] - 34} ${352 + dy} Q ${(px[i] + px[i + 1]) / 2} ${400 + dy} ${px[i + 1] - 34} ${352 + dy}`, 'none', { sw: 1.4, op: 0.6 });
  // road
  s += `<rect x="-5" y="680" width="${WW + 10}" height="410" fill="url(#rdGr)" stroke="${C.ink}" stroke-width="3"/>`;
  s += rect(-5, 760, WW + 10, 150, o.dusk ? '#7c6c5c' : '#a8937a', { sw: 2.6 });
  for (let x = 0; x < WW; x += 200) s += rect(x + 40, 830, 100, 8, '#efe4c8', { stroke: 'none', sw: 0, op: 0.6 });
  return s;
}

function examHall(T = 0) {
  let s = rect(-5, -5, W + 10, 560, '#e6e2d4', { sw: 0, stroke: 'none' }) + rect(-5, 520, W + 10, 300, '#86a782', { sw: 0, stroke: 'none' }) + line(0, 520, W, 520, { sw: 3 });
  s += rect(560, 90, 800, 260, '#2f4a3c', { sw: 4, rx: 6 }) + rect(548, 80, 824, 280, 'none', { stroke: '#7b4d2f', sw: 12, rx: 8 });
  s += text(960, 190, 'নিয়োগ পরীক্ষা', { size: 56, fill: '#e8efe6' }) + text(960, 260, 'সময়: ২ ঘণ্টা  ·  পূর্ণমান: ১০০', { size: 32, fill: '#cfdccc', w: 600 });
  // ceiling fan
  s += line(300, 0, 300, 70, { sw: 4 }) + g([0, 1, 2].map(i => path(`M 0 0 L 120 -10 L 120 10 Z`, '#d8d2c0', { sw: 2.4, tf: `rotate(${i * 120 + T * 600})` })).join('') + circ(0, 0, 16, '#8a8a8a', { sw: 2.4 }), 'translate(300 80) scale(1 0.32)');
  s += line(1620, 0, 1620, 70, { sw: 4 }) + g([0, 1, 2].map(i => path(`M 0 0 L 120 -10 L 120 10 Z`, '#d8d2c0', { sw: 2.4, tf: `rotate(${i * 120 + T * 640 + 40})` })).join('') + circ(0, 0, 16, '#8a8a8a', { sw: 2.4 }), 'translate(1620 80) scale(1 0.32)');
  s += rect(-5, 800, W + 10, 290, '#c9c2ad', { sw: 3 });
  return s;
}
function desk(x, y, w) { return rect(x - w / 2, y, w, 26, '#9a6a44', { sw: 3 }) + rect(x - w / 2 + 10, y + 26, w - 20, 70, '#83583a', { sw: 3 }); }

function corridor(o = {}) {
  let s = rect(-5, -5, W + 10, 820, '#dde2e1', { sw: 0, stroke: 'none' });
  for (let i = 0; i < 5; i++) s += rect(80 + i * 260, 120, 220, 330, '#c9d4dc', { sw: 3 }) + line(190 + i * 260, 120, 190 + i * 260, 450, { sw: 2, op: 0.5 });
  s += rect(1420, 220, 300, 590, '#3b4148', { sw: 3 }) + rect(1440, 240, 260, 570, o.doorOpen ? '#fff4d6' : '#4a515a', { sw: 2.4 });
  if (o.doorOpen) s += path('M 1440 240 L 1540 260 L 1540 800 L 1440 810 Z', '#4a515a', { sw: 2.4 });
  s += rect(1460, 150, 220, 50, '#3f6a9e', { sw: 2.4, rx: 4 }) + text(1570, 185, 'ইন্টারভিউ কক্ষ', { size: 28, fill: '#fff' });
  s += wallClock(1200, 200, 50, ...(o.clock ?? [10, 0]));
  s += rect(-5, 810, W + 10, 280, '#a9adae', { sw: 3 });
  for (let x = 0; x < W; x += 160) s += line(x, 810, x - 120, 1080, { sw: 1.4, op: 0.3 });
  // bench
  s += rect(160, 720, 1100, 22, '#8a5a3a', { sw: 3 }) + rect(190, 742, 18, 70, '#6a4428', { sw: 2.4 }) + rect(1212, 742, 18, 70, '#6a4428', { sw: 2.4 });
  return s;
}

function office(o = {}) { // interview room, desk drawn separately (deskFront)
  let s = rect(-5, -5, W + 10, H + 10, '#d8d2c2', { sw: 0, stroke: 'none' });
  s += rect(1280, 120, 460, 380, '#bcd3df', { sw: 3 });
  for (let y = 135; y < 500; y += 22) s += line(1280, y, 1740, y, { stroke: '#e9eef0', sw: 9 }) + line(1280, y + 6, 1740, y + 6, { sw: 1, op: 0.3 });
  s += rect(160, 160, 340, 460, '#8a5a3a', { sw: 3 });
  for (let i = 0; i < 4; i++) { s += rect(160, 160 + i * 115, 340, 12, '#6a4428', { sw: 2 }); for (let k = 0; k < 9; k++) s += rect(178 + k * 34, 182 + i * 115, 26, 88 - (k % 3) * 10, ['#3f6a9e', '#b8452f', '#e3c26a', '#5f7f4e'][(k + i) % 4], { sw: 1.8 }); }
  s += rect(620, 140, 420, 120, '#f4efe3', { sw: 2.4 }) + text(830, 190, 'নিয়মানুবর্তিতাই', { size: 32 }) + text(830, 236, 'সাফল্যের চাবিকাঠি', { size: 32 });
  // plant
  s += path('M 1820 700 L 1800 820 L 1880 820 L 1860 700 Z', '#b0683c', { sw: 2.6 });
  for (const a of [-40, -15, 10, 35]) s += path(`M 1840 700 Q ${1840 + a * 2} ${600} ${1840 + a * 3} ${560}`, 'none', { stroke: '#4e7a30', sw: 10 });
  s += rect(-5, 820, W + 10, 270, '#9c9384', { sw: 3 });
  return s;
}
function deskFront(x, y, w, h = 200) {
  return rect(x - w / 2, y, w, 26, '#7b4d2f', { sw: 3 }) + rect(x - w / 2 + 10, y + 26, w - 20, h, '#6a4428', { sw: 3 }) + rect(x - w / 2 + 40, y + 60, w - 80, h - 70, 'none', { stroke: '#5a3820', sw: 2 });
}

function alley(T = 0) {
  let s = `<defs>${lg('alSky', [[0, '#0c1020'], [1, '#1c2440']])}<radialGradient id="cone" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".55"/><stop offset="1" stop-color="#ffe2a0" stop-opacity="0"/></radialGradient></defs>`;
  s += `<rect width="${W}" height="${H}" fill="url(#alSky)"/>`;
  for (let y = 80; y < 820; y += 36) for (let x = (y / 36 % 2) * 40; x < W; x += 80) s += rect(x, y, 76, 32, '#1f2436', { sw: 1.2, stroke: '#151827' });
  s += rect(-5, 820, W + 10, 270, '#141826', { sw: 2, stroke: '#0a0c14' });
  const fl = 0.85 + 0.15 * Math.sin(T * 23) * Math.sin(T * 7.3);
  s += rect(1236, 120, 12, 700, '#2c3142', { sw: 2 }) + path('M 1242 130 Q 1242 100 1200 100 L 1150 100', 'none', { stroke: '#2c3142', sw: 10 }) + rect(1110, 96, 80, 20, '#3b4052', { sw: 2, rx: 4 });
  s += `<path d="M 1120 116 L 1180 116 L 1500 1000 L 700 1000 Z" fill="url(#cone)" opacity="${fl}"/>`;
  s += ell(1100, 1000, 420, 50, '#ffe2a0', { stroke: 'none', op: 0.12 * fl });
  return s;
}

// ------------------------------------------------------------ phone UIs ---
function phoneFrame(inner, o = {}) { // big centered phone like the reference video
  const x = 960, y = 540, w = 520, h = 980;
  let s = rect(x - w / 2 - 14, y - h / 2 - 14, w + 28, h + 28, '#15181c', { rx: 46, sw: 3 }) + rect(x - w / 2, y - h / 2, w, h, o.bg ?? '#f2f2f2', { rx: 34, sw: 0, stroke: 'none' });
  s += `<defs><clipPath id="scr"><rect x="0" y="0" width="${w}" height="${h}" rx="34"/></clipPath></defs>`;
  s += g(g(inner, null, { clip: 'url(#scr)' }), `translate(${x - w / 2} ${y - h / 2})`);
  s += rect(x - 50, y - h / 2 + 12, 100, 22, '#15181c', { rx: 11, sw: 0, stroke: 'none' });
  return s;
}
function feed(scroll, T) { // social feed, width 520
  const post = (y, name, txt, pic) => rect(16, y, 488, 420, '#ffffff', { rx: 14, sw: 1.6, stroke: '#d6d6d6' }) + circ(52, y + 40, 22, '#cfd8e3', { sw: 1.6 }) +
    text(86, y + 36, name, { anchor: 'start', size: 22 }) + text(86, y + 60, '২ ঘণ্টা আগে', { anchor: 'start', size: 16, fill: '#888', w: 500 }) + text(32, y + 104, txt, { anchor: 'start', size: 22, w: 500 }) +
    g(pic, `translate(16 ${y + 124})`) + text(36, y + 404, '❤ ১২৫   মন্তব্য ৪৮', { anchor: 'start', size: 18, fill: '#7a7a7a', w: 500 });
  const picBg = (c1, c2, inner) => `<rect width="488" height="250" fill="${c1}"/><rect y="170" width="488" height="80" fill="${c2}"/>` + inner;
  const K = require('./cast_presets');
  const p1 = picBg('#dfe6ec', '#b9c2c8', rect(300, 60, 150, 110, '#2f3a48', { sw: 2.4, rx: 4 }) + g(character({ ...K.FRIEND_JOB, expr: 'happy', poseR: 'wave' }), 'translate(180 250) scale(0.72)') + rect(330, 30, 120, 36, '#2f6b45', { rx: 4, sw: 2 }) + text(390, 56, 'অফিস', { size: 20, fill: '#fff' }));
  const p2 = picBg('#f3d7d7', '#e0b8a8', g(character({ ...K.GROOM, expr: 'happy' }), 'translate(190 250) scale(0.7)') + g(character({ ...K.BRIDE, expr: 'happy' }), 'translate(300 250) scale(0.7)') + [...Array(9)].map((_, i) => circ(40 + i * 52, 30 + (i % 2) * 14, 8, ['#e74c3c', '#f1c40f', '#ffffff'][i % 3], { sw: 1.4 })).join(''));
  const p3 = picBg('#dbe8f2', '#a8a08f', bike(270, 205, 1.3, '#c0392b') + g(character({ ...K.FRIEND_BIKE, expr: 'happy', poseL: 'wave' }), 'translate(120 250) scale(0.7)'));
  let s = `<rect width="520" height="980" fill="#eef0f3"/>`;
  let inner = post(110, 'সজীব হাসান', 'আলহামদুলিল্লাহ! নতুন চাকরিতে জয়েন করলাম 🎉', p1) + post(550, 'তানভীর আহমেদ', 'জীবনের নতুন অধ্যায় শুরু 💍', p2) + post(990, 'রাশেদ খান', 'স্বপ্নের নতুন বাইক কিনলাম! 🏍', p3);
  s += g(inner, `translate(0 ${-scroll})`);
  s += rect(0, 0, 520, 96, '#3b5b8c', { sw: 0, stroke: 'none' }) + text(30, 72, 'নিউজফিড', { anchor: 'start', size: 30, fill: '#fff' });
  return s;
}
function incomingCall(T, o = {}) {
  let s = `<rect width="520" height="980" fill="#1c2a2e"/>`;
  s += text(260, 150, o.accepted ? 'কল চলছে…' : 'ইনকামিং কল', { size: 26, fill: '#a9c9c2', w: 500 });
  s += text(260, 330, '+৮৮০ ১৭৯১-৪৫২৯০৮', { size: 40, fill: '#ffffff' }) + text(260, 380, 'অপরিচিত নম্বর', { size: 26, fill: '#e07a6a', w: 600 });
  for (let i = 0; i < 3; i++) { const p = ((T * 0.8 + i / 3) % 1); s += circ(260, 560, 70 + p * 120, 'none', { stroke: '#9fe0d0', sw: 3, op: 1 - p }); }
  s += circ(260, 560, 64, '#2d4a50', { sw: 2 }) + text(260, 584, '?', { size: 70, fill: '#cfe' });
  if (!o.accepted) {
    const bob = Math.sin(T * 12) * 6;
    s += circ(130, 820 + bob, 46, '#e04b3c', { sw: 2 }) + circ(390, 820 - bob, 46, '#2fbf71', { sw: 2 }) + text(130, 832 + bob, '✕', { size: 40, fill: '#fff' }) + text(390, 834 - bob, '✆', { size: 44, fill: '#fff' });
  } else s += circ(260, 820, 46, '#e04b3c', { sw: 2 });
  return s;
}

// ------------------------------------------------------------ cards ---
function titleCard(t, title, sub, outW = W, outH = H) {
  const a = Math.min(1, t / 0.8), vert = outH > outW;
  const cx = outW / 2, cy = outH / 2;
  const em = String(title).replace(/\p{M}/gu, '').length * 0.58, full = outW - (vert ? 100 : 200), size = Math.min(vert ? 64 : 92, (full - 100) / em);      // a long title widens the plate, a very long one gets smaller letters
  const bw = Math.min(full, Math.max(vert ? Math.min(outW - 120, 740) : 660, em * size + 110)), bh = vert ? 150 : 170;
  let s = `<rect width="${outW}" height="${outH}" fill="#2a1d14"/>` + `<circle cx="${cx}" cy="${cy - 20}" r="${Math.max(outW, outH) * 0.55}" fill="url(#cardGlow)"/>`;
  s += g(rect(-bw / 2, -bh / 2, bw, bh, '#efe6d2', { rx: 6, sw: 0, stroke: 'none' }) + text(0, size * 0.33, title, { size: +size.toFixed(1), fill: '#2a1d14' }), `translate(${cx} ${cy - 70 - (1 - a) * 20})`, { op: a });
  if (sub) s += g(text(0, 0, sub, { size: vert ? 42 : 60, fill: '#d9b56e' }), `translate(${cx} ${cy + (vert ? 75 : 100)})`, { op: Math.max(0, Math.min(1, (t - 0.5) / 0.8)) });
  return s;
}
module.exports = { room, nightTint, village, road, examHall, desk, corridor, office, deskFront, alley, phoneFrame, feed, incomingCall, titleCard,
  wallClock, chouki, taka, fileFolder, phoneSmall, bike, lantern, door, W, H };
