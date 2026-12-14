// =====================================================================================
//  EXAMPLE — "বেকার ছেলের গল্প — পর্ব ১"  (hand-directed storyboard, 37 shots, 2:17)
//  This is the reference for DIRECTOR MODE. Copy this file for a new story and rewrite the shots.
//  Render:  node ../../engine/make.js --storyboard storyboard.js --out output --preview
// =====================================================================================
const path = require('path');
const F = require('../../engine/framework');
const { L, S, K, C, g, rect, text, line, ell, circ, character, clamp, sm, eio, eout, back, kf, cam, pop, memoryFX, darkFX, silhouette, panel } = F;
const P = F.path;

// voice + timestamps. GAPS = silences inserted INTO the voice (audio-time, seconds) for dramatic beats.
const PR = F.project({
  baseDir: __dirname,
  transcript: 'data/transcript.json',
  voice: 'data/voice.mp3',
  gaps: [[0, 3.0], [60.24, 1.6], [77.06, 1.4], [91.27, 1.2], [117.18, 1.0]],
  audioEnd: 124.45, tail: 1.4, card: 3.6,
  narrator: 0,                       // speaker 0 (Rakib) narrates -> bottom subtitles
  dialogue: [22, 23, 44, 47, 48],
  fix: [['থেকে উঠলেই', 'থেইকা উঠলেই'], ['হারাইয়া', 'হারায়া']],   // display-only spelling tweaks    // ...except these sentences, which he says on screen (bubbles)
  fix: [['থেকে উঠলেই', 'থেইকা উঠলেই'], ['হারাইয়া', 'হারায়া']],
});
const { A, gapStart, actor, sbub, SENTS } = PR;
const shot = PR.shot;
const W = 1920, H = 1080;
const AUDIO_END = PR.AUDIO_END, TAIL = PR.TAIL, TOTAL = PR.TOTAL;

// ---- episode cast (from the shared presets: identical in every shot = character consistency)
const C1 = { RAKIB: K.RAKIB, RAKIB_FORMAL: K.RAKIB_FORMAL, BABA: K.BABA, BON: K.BON, CHACHA: K.CHACHA, BOSS: K.BOSS, STRANGER: K.STRANGER, CAND: K.CAND };

// ---- small helpers used by this episode
function paper(x, y, rot, stampT, ta) {
  let s = rect(-80, -105, 160, 210, '#fbf8f0', { sw: 2.4 }) + text(0, -70, 'জীবনবৃত্তান্ত', { size: 22 });
  for (let i = 0; i < 6; i++) s += line(-58, -40 + i * 22, 58 - (i % 2) * 24, -40 + i * 22, { sw: 2, op: 0.35 });
  if (ta > stampT) { const k = eout((ta - stampT) / 0.15); s += g(rect(-62, -26, 124, 52, 'none', { stroke: '#d0342c', sw: 4, rx: 6 }) + text(0, 14, 'বাতিল', { size: 38, fill: '#d0342c' }), `rotate(-14) scale(${2 - k})`, { op: k }); }
  return g(s, `translate(${x} ${y}) rotate(${rot}) scale(${0.6 + 0.4 * pop(ta, stampT - 0.35)})`, { op: clamp((ta - stampT + 0.35) / 0.15) });
}
function mora(x, y, sc) { // rattan stool
  let s = ell(0, -70, 46, 14, '#c9a062', { sw: 2.6 }) + P('M -44 -70 L -36 0 L 36 0 L 44 -70', '#b88a4e', { sw: 2.6 }) + ell(0, 0, 36, 10, '#a77c45', { sw: 2.4 });
  for (let i = -3; i <= 3; i++) s += line(i * 11, -66, i * 9, -4, { stroke: '#8f6a3a', sw: 1.6 });
  return g(s, `translate(${x} ${y}) scale(${sc})`);
}

// ------------------------------------------------------------ shots ---
// each: { s, e, tin:{type,d}, draw(ctx) }  ctx = {T, lt, ta, gap}

// ============================== SHOTS ==============================

// 0 — title
shot(0, A(0), (c) => S.titleCard(c.lt, 'বেকার ছেলের গল্প', 'পর্ব ১'));

// 1 — "আমার নাম রাকিব। বয়স ছাব্বিশ। অনার্স শেষ…"
shot(A(0), A(5.40), (c) => {
  const cm = kf(c.lt, [[0, { x: 960, y: 540, z: 1.0 }], [5.4, { x: 1090, y: 660, z: 1.42 }]]);
  let s = S.village({ time: 'morning' });
  s += actor(K.RAKIB, { expr: c.ta > 4.6 ? 'sad' : 'neutral', look: c.ta > 3 ? -0.3 : 0 }, c, 1100, 965, 1.45);
  if (c.ta > 1.5) s += g(rect(-120, -40, 240, 80, '#fbf9f3', { rx: 10, sw: 3 }) + text(0, -2, 'রাকিব', { size: 34 }) + text(0, 28, '২৬ বছর', { size: 22, fill: '#b8452f' }), `translate(870 610) scale(${pop(c.ta, 1.5)})`);
  if (c.ta > 2.9) s += g(rect(-120, -80, 240, 160, '#f6ecd0', { rx: 6, sw: 3 }) + rect(-104, -64, 208, 128, 'none', { stroke: '#c9a24a', sw: 2 }) + text(0, -18, 'অনার্স সনদ', { size: 30 }) + line(-70, 14, 70, 14, { sw: 1.6, op: 0.4 }) + text(0, 50, '৩ বছর আগে', { size: 22, fill: '#b8452f' }) + circ(84, 52, 18, '#d0342c', { sw: 2 }), `translate(1330 560) rotate(${4 - 4 * pop(c.ta, 2.9)}) scale(${pop(c.ta, 2.9)})`);
  return cam(s, cm);
}, { type: 'fade', d: 0.8 });

// 2 — "কিন্তু এখনো একটা চাকরি জোটে নাই।" CVs get rejected
shot(A(5.40), A(8.39), (c) => {
  const cm = kf(c.lt, [[0, { x: 960, y: 560, z: 1.0 }], [3, { x: 960, y: 600, z: 1.12 }]]);
  let s = `<rect width="${W}" height="${H}" fill="#5c4434"/><circle cx="960" cy="560" r="760" fill="#8a6a4e" opacity=".55"/>`;
  s += paper(470, 420, -8, 6.3, c.ta) + paper(1450, 400, 7, 6.85, c.ta) + paper(380, 790, 5, 7.35, c.ta) + paper(1540, 780, -6, 7.8, c.ta);
  s += actor(K.RAKIB, { expr: 'sad', lookY: 0.5, poseL: 'hold', poseR: 'hold', propHand: 'C', propSvg: S.fileFolder(0, 6, 1.1) }, c, 960, 1260, 2.3);
  return cam(s, cm);
}, { type: 'dip', d: 0.4 });

// 3 — morning in the room: "সকালে ঘুম থেকে উঠলেই আব্বার একটা কথা শুনতে হয়"
const RK_BED = { sit: true, noShadow: true };
shot(A(8.39), A(11.46), (c) => {
  const cm = kf(c.ta, [[8.4, { x: 620, y: 560, z: 1.55 }], [10.3, { x: 640, y: 560, z: 1.45 }], [11.46, { x: 1050, y: 560, z: 1.18 }]]);
  const stretch = c.ta > 9.2 && c.ta < 10.1;
  let s = S.room({ clock: [8, 5], beams: true });
  s += actor(K.RAKIB, { ...RK_BED, expr: c.ta < 9.2 ? 'sleepy' : stretch ? 'surprised' : 'neutral', exprOverride: stretch ? { mouth: 'o', lid: 0.6 } : {}, poseL: stretch ? 'wave' : 'down', poseR: stretch ? 'wave' : 'down', look: c.ta > 10.3 ? 1 : 0 }, c, 600, 810, 1.5);
  return cam(s, cm);
}, { type: 'dip', d: 0.4 });

// 4 — father at the door
shot(A(11.46), A(16.74), (c) => {
  const cm = kf(c.ta, [[11.46, { x: 1050, y: 560, z: 1.18 }], [14.7, { x: 1060, y: 560, z: 1.2 }], [15.3, { x: 1460, y: 520, z: 1.62 }]]);
  let s = S.room({ clock: [8, 7], doorOpen: 1 });
  const fx = kf(c.ta, [[11.5, 1780], [12.4, 1610]], sm);
  const walking = c.ta < 12.4;
  s += actor(K.RAKIB, { ...RK_BED, expr: 'worried', look: 1, lookY: c.ta > 15 ? 0.6 : 0 }, c, 600, 810, 1.5, 1);
  s += actor(K.BABA, { spk: 1, expr: 'worried', look: -1, walk: walking ? c.T * 9 : undefined, poseL: c.ta > 11.6 && c.ta < 12.6 ? 'chin' : c.ta > 12.6 && c.ta < 14.6 ? [45, 75] : 'down', poseR: 'down', headTilt: c.ta > 15 ? -4 : 0 }, c, fx, 960, 1.5, 2);
  s += sbub(7, c, fx - 30, 440, { tail: 30 }) + sbub(8, c, fx - 60, 470, { tail: 50, size: 30 });
  return cam(s, cm);
});

// 5 — "আমি প্রতিদিনই বের হই।" walks out
shot(A(16.74), A(18.50), (c) => {
  const x = kf(c.lt, [[0, 980], [1.8, 1340]], (t) => t);
  const cm = { x: x - 60, y: 640, z: 1.3 };
  let s = S.village({ time: 'morning' });
  const ph = c.T * 9;
  s += actor(K.RAKIB, { expr: 'neutral', look: 1, walk: ph, poseL: [12 + 14 * Math.sin(ph), 6 + 14 * Math.sin(ph)], poseR: 'hold', propHand: 'R', propSvg: S.fileFolder(-10, 4, 0.9) }, c, x, 960, 1.35);
  return cam(s, cm);
}, { type: 'fade', d: 0.35 });

// 6 — exam hall
function candRow(c, y, sc, xs, rakibAt = -1) {
  let s = '';
  xs.forEach((x, i) => {
    const isR = i === rakibAt;
    const base = isR ? K.RAKIB : K.CAND[i % K.CAND.length];
    const wr = Math.sin(c.T * 14 + i) * 4;
    s += actor(base, { expr: isR ? 'worried' : base.expr, lookY: 0.9, poseR: [24, -64 + wr], poseL: [14, -70] }, c, x, y, sc, i + 3);
    s += S.desk(x, y - 128 * sc, 230 * sc) + rect(x - 50 * sc, y - 138 * sc, 100 * sc, 12 * sc, '#fbf8f0', { sw: 1.6 });
  });
  return s;
}
shot(A(18.50), A(20.20), (c) => {
  const cm = kf(c.lt, [[0, { x: 960, y: 600, z: 1.0 }], [1.7, { x: 960, y: 680, z: 1.22 }]]);
  let s = S.examHall(c.T);
  s += candRow(c, 730, 0.72, [470, 790, 1130, 1450]) + candRow(c, 870, 0.9, [340, 720, 1200, 1580]) + candRow(c, 1060, 1.12, [560, 960, 1360], 1);
  return cam(s, cm);
});

// 7 — interview queue
shot(A(20.20), A(21.62), (c) => {
  const cm = kf(c.lt, [[0, { x: 780, y: 560, z: 1.18 }], [1.4, { x: 980, y: 560, z: 1.18 }]]);
  let s = S.corridor({ clock: [11, 20] });
  [[420, 0], [640, 1], [1100, 2]].forEach(([x, k]) => { s += actor(K.CAND[k], { look: 1 }, c, x, 960, 1.4, k + 7); });
  s += actor(K.RAKIB, { expr: 'worried', look: 1, poseR: 'hold', poseL: 'down', propHand: 'R', propSvg: S.fileFolder(-8, 2, 0.9) }, c, 870, 960, 1.4, 11);
  return cam(s, cm);
});

// 8 — sunset road, empty-handed
function walkRoad(c, dusk, base, x0, x1) {
  const x = kf(c.lt, [[0, x0], [3.2, x1]], (t) => t);
  const ph = c.T * 6;
  let s = S.road({ dusk });
  s += P(`M ${x - 10} 1010 L ${x + 360} 1060 L ${x + 380} 1030 L ${x + 10} 1000 Z`, '#3a2414', { stroke: 'none', op: 0.22 });
  s += actor(base, { expr: 'sad', lookY: 0.7, lidAdd: 0.25, walk: ph, poseL: [8 + 8 * Math.sin(ph), 4], poseR: [8 - 8 * Math.sin(ph), 4], propHand: 'R', propSvg: S.fileFolder(4, 14, 0.8) }, c, x, 1010, 1.25);
  return { s, x };
}
shot(A(21.62), A(24.25), (c) => {
  const { s, x } = walkRoad(c, false, K.RAKIB, 2500, 2300);
  return cam(s, { x: x + 40, y: kf(c.lt, [[0, 600], [2.6, 650]]), z: kf(c.lt, [[0, 1.1], [2.6, 1.3]]) }, 0, 0, 3840);
}, { type: 'fade', d: 0.4 });

// 9 — memory: father used to give courage
shot(A(24.25), A(30.69), (c) => {
  const cm = kf(c.ta, [[24.25, { x: 960, y: 620, z: 1.15 }], [30.7, { x: 980, y: 640, z: 1.5 }]]);
  let s = S.village({ time: 'golden' });
  const reach = sm((c.ta - 24.9) / 0.8);
  s += actor(K.RAKIB, { expr: c.ta > 29.2 ? 'happy' : 'sad', lidAdd: c.ta > 29.2 ? 0.2 : 0.3, look: 1, lookY: c.ta > 29.2 ? 0 : 0.4 }, c, 860, 965, 1.5, 1);
  s += actor(K.BABA, { spk: 1, expr: 'happy', look: -1, poseL: [8 + 74 * reach, 4 + 96 * reach], poseR: 'down', headTilt: -4 }, c, 1070, 965, 1.5, 2);
  s += sbub(13, c, 1070, 470, { tail: 0, lines: ['চিন্তা করিস না বাবা,', 'একদিন তোরও ভালো একটা চাকরি হইবো।'] });
  return cam(s, cm) + memoryFX();
}, { type: 'white', d: 0.7 });

// 10 — now: father silent on the veranda, sighs
shot(A(30.69), A(35.90), (c) => {
  const cm = kf(c.ta, [[30.7, { x: 920, y: 600, z: 1.2 }], [35.9, { x: 790, y: 650, z: 1.7 }]]);
  let s = S.village({ time: 'dusk' });
  s += actor(K.RAKIB, { expr: 'sad', look: -1, lookY: 0.3 }, c, 1120, 700, 0.95, 4);
  const sigh = clamp((c.ta - 34.7) / 1.0);
  s += mora(780, 965, 1.4);
  s += actor(K.BABA, { sit: true, noShadow: true, expr: 'sad', look: -0.7, lookY: 0.3 + sigh * 0.3, lidAdd: 0.15 + sigh * 0.25, headDy: sigh * 5 }, c, 780, 1060, 1.5, 2);
  if (c.ta > 34.8 && c.ta < 36) { const k = (c.ta - 34.8) / 1.2; s += g([0, 1, 2].map(i => P(`M ${-10 + i * 10} 0 q 8 -10 0 -20`, 'none', { sw: 2.4, op: 0.6 })).join(''), `translate(${700 - k * 40} ${745 - k * 30})`, { op: 1 - k }); }
  return cam(s, cm) + darkFX(0.35);
}, { type: 'white', d: 0.7 });

// 11a — night: scrolling phone on the bed
shot(A(35.90), A(37.12), (c) => {
  const cm = kf(c.lt, [[0, { x: 640, y: 560, z: 1.45 }], [0.7, { x: 660, y: 580, z: 1.6 }], [1.22, { x: 690, y: 660, z: 3.4 }]], (t) => t * t);
  let s = S.room({ night: true, clock: [11, 40] });
  s += actor(K.RAKIB, { ...RK_BED, expr: 'sad', lookY: 0.9, poseL: 'hold', poseR: 'hold', propHand: 'C', propSvg: S.phoneSmall(0, -4, 1.1, true) }, c, 640, 810, 1.5);
  return cam(s + S.nightTint(1, 640, 600), cm);
}, { type: 'fade', d: 0.5 });

// 11b — the feed: job / wedding / bike
shot(A(37.12), A(42.08), (c) => {
  const scroll = kf(c.ta, [[37.1, 0], [39.25, 60], [39.7, 440], [40.45, 470], [40.9, 880], [42.1, 900]]);
  const cm = kf(c.lt, [[0, { x: 960, y: 540, z: 1.06 }], [5, { x: 960, y: 540, z: 1.0 }]]);
  let s = `<rect width="${W}" height="${H}" fill="#1a1a24"/><circle cx="960" cy="540" r="700" fill="#2e3448" opacity=".8"/>`;
  s += S.phoneFrame(S.feed(scroll, c.T));
  return cam(s, cm);
});

// 12 — pocket money from father, head bowed
shot(A(42.08), A(47.16), (c) => {
  const cm = kf(c.ta, [[42.1, { x: 990, y: 600, z: 1.3 }], [43.9, { x: 990, y: 620, z: 1.35 }], [44.6, { x: 990, y: 740, z: 1.95 }], [45.4, { x: 990, y: 740, z: 2.0 }], [46.3, { x: 860, y: 560, z: 2.05 }]]);
  let s = S.room({ clock: [9, 30] });
  const give = sm((c.ta - 42.6) / 0.7), take = sm((c.ta - 43.6) / 0.6);
  s += actor(K.RAKIB, { expr: 'sad', look: 0.6, lookY: 1, lidAdd: 0.4, headDy: 7, headTilt: 3, poseR: [10 + 50 * take, 6 + 74 * take], poseL: 'down' }, c, 820, 1000, 1.6, 1);
  s += actor(K.BABA, { expr: 'worried', look: -1, lookY: 0.3, poseL: [10 + 52 * give, 6 + 80 * give], poseR: 'down' }, c, 1160, 1000, 1.6, 2);
  s += S.taka(990 - 10 * take, 735 + 30 * (1 - give), 0.5, '১০০', '#8ea6c9');
  return cam(s, cm);
}, { type: 'dip', d: 0.5 });

// 13/14 — little sister asks for school fees; forced smile
function sisterScene(c, phase) {
  let s = S.village({ time: 'morning' });
  const pat = phase === 2 ? Math.sin(c.T * 10) * 8 : 0;
  s += actor(K.RAKIB, phase === 2
    ? { spk: 0, expr: 'happy', lidAdd: 0.25, look: 1, lookY: 0.5, poseR: [110 + pat, 150], poseL: 'down' }
    : { expr: c.ta > 50.4 ? 'worried' : 'neutral', look: 1, lookY: 0.5 }, c, 820, 965, 1.5, 1);
  s += actor(K.BON, phase === 2 ? { expr: 'happy', look: -1, lookY: -0.4 } : { spk: 2, expr: 'worried', look: -1, lookY: -0.5, poseL: 'hold', poseR: 'hold' }, c, 1040, 965, 1.5, 2);
  return s;
}
shot(A(47.16), A(53.03), (c) => {
  const cm = kf(c.ta, [[47.16, { x: 1040, y: 600, z: 1.75 }], [50.7, { x: 1040, y: 610, z: 1.8 }], [51.6, { x: 930, y: 640, z: 1.35 }]]);
  return cam(sisterScene(c, 1) + sbub(20, c, 1040, 560, { tail: 0, lines: ['ভাইয়া, আমার স্কুলের বেতনটা', 'কি এই মাসে দিতে পারবা?'], size: 30 }) + sbub(21, c, 1040, 560, { size: 30 }), cm);
}, { type: 'fade', d: 0.5 });
shot(A(53.03), A(55.32), (c) => {
  const cm = kf(c.lt, [[0, { x: 900, y: 610, z: 1.5 }], [2.3, { x: 880, y: 600, z: 1.62 }]]);
  return cam(sisterScene(c, 2) + sbub(22, c, 800, 470, { hold: 0.05 }) + sbub(23, c, 800, 470), cm);
});

// 15 — wallet: only 20 taka
shot(A(55.32), A(58.13), (c) => {
  const cm = kf(c.lt, [[0, { x: 960, y: 560, z: 1.0 }], [2.8, { x: 960, y: 560, z: 1.25 }]]);
  const open = sm(c.lt / 0.6);
  const sk = K.RAKIB.skin;
  let s = `<rect width="${W}" height="${H}" fill="#3e2c20"/><circle cx="960" cy="560" r="720" fill="#7a5a40" opacity=".55"/>`;
  for (const sd of [-1, 1]) s += ell(960 + sd * 360, 640, 90, 150, sk, { sw: 4 }) + ell(960 + sd * 300, 520, 40, 70, sk, { sw: 3.5 });
  const half = (sd, sc) => g(rect(0, -170, 330, 340, sd < 0 ? '#6e4428' : '#7a4c2e', { rx: 22, sw: 4 }) + rect(18, -150, 294, 300, 'none', { stroke: '#a77447', sw: 2.6, rx: 14 }) + (sd < 0 ? rect(30, -40, 270, 170, '#5e3820', { rx: 10, sw: 3 }) : rect(30, -120, 270, 120, '#5e3820', { rx: 10, sw: 3 })), `translate(960 600) scale(${sd * sc} 1)`);
  s += half(-1, 1);
  s += S.taka(800, 540 + 30 * (1 - open), 1.4, '২০', '#e0a85c');
  s += g(rect(30, -40, 270, 170, '#5e3820', { rx: 10, sw: 3 }), 'translate(960 600) scale(-1 1)');
  s += half(1, 0.08 + 0.92 * open);
  if (open > 0.9) s += circ(1120, 700, 24, '#c9c2a8', { sw: 3 }) + circ(1160, 690, 22, '#d8cfaf', { sw: 3 }) + text(1120, 708, '১', { size: 22 });
  for (const sd of [-1, 1]) s += ell(960 + sd * 318, 500, 34, 54, sk, { sw: 3.5 });
  return cam(s, cm);
});

// 16 — sleepless night, clock racing
shot(A(58.13), A(60.24), (c) => {
  const cm = kf(c.lt, [[0, { x: 760, y: 480, z: 1.0 }], [3.7, { x: 720, y: 520, z: 1.3 }]]);
  const k = clamp(c.lt / 3.7), hh = 12 + 3.5 * k;
  let s = S.room({ night: true, clock: [Math.floor(hh), (hh % 1) * 60], lantern: true });
  s += g(character({ ...K.RAKIB, expr: 'sad', lidAdd: 0, exprOverride: { lid: (c.T % 4.2) < 0.2 ? 0.95 : 0.15 }, look: 1, noShadow: true }), 'translate(640 700) rotate(-90) scale(1.32)');
  s += P('M 380 640 L 880 630 L 890 720 L 380 724 Z', '#b9524a', { sw: 2.6 });
  return cam(s + S.nightTint(1.1, 1250, 640), cm);
}, { type: 'dip', d: 0.6 });

// 17 — relative taunts
function relScene(c) {
  let s = S.village({ time: 'day' });
  s += actor(K.RAKIB, { expr: 'sad', look: 1, lookY: 0.2 }, c, 1240, 700, 0.95, 5);
  s += actor(K.BABA, { spk: 1, expr: 'sad', look: 1, lookY: c.ta > 66.1 && c.ta < 68.3 ? 0 : 0.6, lidAdd: 0.25 }, c, 780, 965, 1.5, 2);
  const angry = c.ta > 61.2;
  s += actor(K.CHACHA, { spk: 3, expr: angry ? 'angry' : 'smug', look: -1, poseL: c.ta > 61.2 && c.ta < 62.4 ? 'point' : c.ta > 62.4 && c.ta < 64.3 ? 'shrug' : 'akimbo', poseR: 'akimbo' }, c, 1090, 965, 1.5, 3);
  return s;
}
shot(A(60.24), A(64.30), (c) => {
  const cm = kf(c.ta, [[60.24, { x: 940, y: 660, z: 1.3 }], [62.0, { x: 960, y: 660, z: 1.35 }], [62.7, { x: 1090, y: 600, z: 1.75 }]]);
  return cam(relScene(c) + sbub(26, c, 1090, 470, { tail: 0 }) + sbub(27, c, 1090, 470, { tail: 0 }), cm);
}, { type: 'dip', d: 0.6 });
// 18 — father: "চেষ্টা তো করতেছে…"
shot(A(64.30), A(68.22), (c) => {
  const cm = kf(c.lt, [[0, { x: 780, y: 600, z: 1.95 }], [3.9, { x: 780, y: 590, z: 2.2 }]]);
  return cam(relScene(c) + sbub(28, c, 780, 470, { size: 30 }) + sbub(29, c, 780, 470, { size: 30 }), cm);
});

// 19 — Rakib overhears, tears
shot(A(68.22), A(70.92), (c) => {
  const cm = kf(c.lt, [[0, { x: 1380, y: 600, z: 1.5 }], [2.7, { x: 1380, y: 560, z: 2.3 }]]);
  let s = S.room({ clock: [10, 15], doorOpen: 1 });
  s += actor(K.RAKIB, { expr: c.ta > 69.8 ? 'crying' : 'sad', look: 1, lookY: 0.2, lidAdd: 0.1 }, c, 1380, 1000, 1.6, 1);
  return cam(s, cm) + darkFX(0.25);
});
// 20 — father's faith (memory insert)
shot(A(70.92), A(73.51), (c) => {
  const cm = kf(c.lt, [[0, { x: 960, y: 620, z: 2.0 }], [2.6, { x: 960, y: 600, z: 2.25 }]]);
  let s = S.village({ time: 'golden' }) + actor(K.BABA, { expr: 'happy', lidAdd: 0.3 }, c, 960, 1000, 1.6, 2);
  return cam(s, cm) + memoryFX(1.1);
}, { type: 'fade', d: 0.6 });
// 21 — alone, losing faith in himself (pull back)
shot(A(73.51), gapStart(77.06), (c) => {
  const cm = kf(c.lt, [[0, { x: 600, y: 600, z: 2.2 }], [3.6, { x: 820, y: 560, z: 1.05 }]], sm);
  let s = S.room({ clock: [18, 45], lantern: true });
  s += actor(K.RAKIB, { ...RK_BED, expr: 'crying', lookY: 0.9, lidAdd: 0.2, poseL: 'fold', poseR: 'fold', headDy: 6 }, c, 600, 810, 1.5, 1);
  return cam(s + S.nightTint(0.35 + 0.4 * clamp(c.lt / 3.5), 1250, 640), cm);
}, { type: 'fade', d: 0.6 });

// 22 — card: "কয়েকদিন পর…"
shot(gapStart(77.06), A(77.06), (c) => `<rect width="${W}" height="${H}" fill="#0f0b08"/>` + g(text(960, 560, 'কয়েকদিন পর…', { size: 64, fill: '#e9dcc0' }), null, { op: Math.min(sm(c.lt / 0.4), sm((1.4 - c.lt) / 0.35)) }), { type: 'dip', d: 0.4 });

// 23 — arrives for the interview
shot(A(77.06), A(79.72), (c) => {
  const x = kf(c.lt, [[0, 260], [2.2, 760]], sm), ph = c.T * 9, walking = c.lt < 2.2;
  const cm = { x: kf(c.lt, [[0, 640], [2.6, 860]]), y: 560, z: 1.2 };
  let s = S.corridor({ clock: [10, 0] });
  [[330, 0], [530, 1], [1020, 2]].forEach(([bx, k]) => { s += actor(K.CAND[k], { sit: true, noShadow: true, look: -0.5 }, c, bx, 806, 1.3, k + 3); });
  s += actor(C1.RAKIB_FORMAL, { expr: 'worried', look: walking ? 1 : 0.6, walk: walking ? ph : undefined, poseL: walking ? [10 + 12 * Math.sin(ph), 6] : 'down', poseR: 'hold', propHand: 'R', propSvg: S.fileFolder(-8, 2, 0.9) }, c, x, 960, 1.4, 1);
  return cam(s, cm);
}, { type: 'fade', d: 0.5 });

// 24 — waiting for hours; finally called
shot(A(79.72), A(82.48), (c) => {
  const cm = kf(c.ta, [[79.72, { x: 1200, y: 260, z: 1.8 }], [80.4, { x: 1150, y: 300, z: 1.7 }], [81.1, { x: 800, y: 560, z: 1.2 }]]);
  const hh = 10 + 3 * clamp((c.ta - 79.72) / 2.2);
  let s = S.corridor({ clock: [Math.floor(hh), (hh % 1) * 60], doorOpen: c.ta > 81.7 });
  [[330, 0, 80.4], [530, 1, 80.9], [1020, 2, 81.3]].forEach(([bx, k, gone]) => { const o = 1 - clamp((c.ta - gone) / 0.35); if (o > 0) s += g(actor(K.CAND[k], { sit: true, noShadow: true }, c, bx, 806, 1.3, k), null, { op: o }); });
  const up = c.ta > 82.05;
  s += actor(C1.RAKIB_FORMAL, { sit: !up, noShadow: !up, expr: c.ta > 81.7 ? 'surprised' : 'sleepy', look: c.ta > 81.7 ? 1 : 0, poseR: 'hold', propHand: 'R', propSvg: S.fileFolder(-8, 2, 0.9) }, c, 770, up ? 960 : 806, up ? 1.4 : 1.3, 1);
  if (c.ta > 81.7) s += `<rect x="1440" y="240" width="260" height="570" fill="#fff4d6" opacity="${0.35 * clamp((c.ta - 81.7) / 0.3)}"/>`;
  return cam(s, cm);
});

// 25 — answering questions (over-the-shoulder)
function officeScene(c, o = {}) {
  let s = S.office();
  s += actor(K.BOSS, { spk: 4, expr: o.bossExpr ?? 'neutral', look: o.bossLook ?? 0, lookY: 0.2, headDy: o.nod ? Math.sin(c.T * 4) * 2 : 0, poseL: 'hold', poseR: o.push ? [40 * o.push, -40] : 'hold' }, c, 1150, 1000, 1.6, 4);
  s += S.deskFront(1150, 760, 980) + rect(1300, 700, 150, 60, '#2c3036', { sw: 2.4 }) + rect(1000, 738, 120, 30, '#2f4a7a', { sw: 2 });
  s += S.fileFolder(o.fileX ?? 1150, 748, 1.2);
  s += g(rect(-60, -24, 120, 40, '#3f3a32', { sw: 2 }) + text(0, 4, 'এইচআর ম্যানেজার', { size: 16, fill: '#e9dcc0' }), 'translate(1500 745)');
  return s;
}
shot(A(82.48), A(84.72), (c) => {
  const cm = kf(c.lt, [[0, { x: 960, y: 560, z: 1.0 }], [2.3, { x: 1000, y: 560, z: 1.08 }]]);
  let s = officeScene(c, { nod: true, bossLook: -0.5 });
  s += g(L.characterBack({ ...C1.RAKIB_FORMAL, sit: true }), 'translate(560 1330) scale(2.3)');
  return cam(s, cm);
}, { type: 'fade', d: 0.4 });
// 26 — "আপনার যোগ্যতা ভালো… নিতে পারছি না"
shot(A(84.72), gapStart(91.27), (c) => {
  const cm = kf(c.ta, [[84.72, { x: 1150, y: 560, z: 1.7 }], [91.3, { x: 1150, y: 540, z: 2.05 }]]);
  const push = sm((c.ta - 88.95) / 0.6);
  let s = officeScene(c, { push, fileX: 1150 - 330 * push, bossExpr: c.ta > 86.2 ? 'worried' : 'neutral', bossLook: -0.6 });
  s += sbub(36, c, 1150, 470, { size: 30 }) + sbub(37, c, 1150, 470, { size: 30, lines: ['কিন্তু আমাদের এখানে একটু', 'অভিজ্ঞ লোক দরকার।'] }) + sbub(38, c, 1150, 470, { size: 30, lines: ['আপাতত আপনাকে আমরা', 'নিতে পারছি না।'] });
  return cam(s, cm);
});
// 27 — reaction (silent beat)
shot(gapStart(91.27), A(91.27), (c) => {
  const cm = kf(c.lt, [[0, { x: 960, y: 560, z: 1.0 }], [1.2, { x: 960, y: 540, z: 1.12 }]]);
  let s = S.office() + actor(C1.RAKIB_FORMAL, { expr: 'sad', lookY: 0.8, lidAdd: 0.35, exprOverride: { mouth: 'frown' } }, c, 960, 1200, 2.5, 1);
  return cam(s, cm) + darkFX(0.3);
});

// 28 — dusk walk home
shot(A(91.27), A(93.45), (c) => {
  const { s, x } = walkRoad(c, true, { ...C1.RAKIB_FORMAL, tieLoose: true }, 1700, 1520);
  return cam(s, { x: x + 30, y: 640, z: 1.25 }, 0, 0, 3840) + darkFX(0.3);
}, { type: 'fade', d: 0.5 });

// 29 — night; unknown number calls
shot(A(93.45), A(96.70), (c) => {
  const ring = c.ta > 95.12;
  const cm = kf(c.ta, [[93.45, { x: 720, y: 560, z: 1.3 }], [95.2, { x: 730, y: 570, z: 1.35 }], [96.2, { x: 900, y: 660, z: 2.3 }]]);
  let s = S.room({ night: true, clock: [22, 30] });
  s += actor(K.RAKIB, { ...RK_BED, expr: ring ? (c.ta > 95.5 ? 'surprised' : 'sad') : 'sad', look: ring ? 1 : 0, lookY: ring ? 0.6 : 0.9, lidAdd: ring ? 0 : 0.3 }, c, 640, 810, 1.5, 1);
  const shake = ring ? Math.sin(c.T * 70) * 3 : 0;
  s += S.phoneSmall(900 + shake, 688, 1.25, ring, 90 + shake);
  if (ring) for (let i = 0; i < 2; i++) s += P(`M ${940 + i * 14} 650 q 10 20 0 40`, 'none', { sw: 2.4, op: 0.5 + 0.5 * Math.sin(c.T * 30) });
  return cam(s + S.nightTint(1, 1250, 640), cm);
}, { type: 'dip', d: 0.5 });
// 30 — incoming call UI
shot(A(96.70), A(98.30), (c) => {
  let s = `<rect width="${W}" height="${H}" fill="#14161c"/>` + S.phoneFrame(S.incomingCall(c.T, { accepted: c.ta > 98.05 }), { bg: '#1c2a2e' });
  return cam(s, { x: 960, y: 540, z: kf(c.lt, [[0, 1.08], [1.6, 1.0]]) });
});

// 31 — split-screen call
function rakibCallScene(c, expr) {
  let s = S.room({ night: true, clock: [22, 35] });
  s += actor(K.RAKIB, { ...RK_BED, spk: 0, expr, look: 0.4, poseR: 'phone', propHand: 'R', propSvg: S.phoneSmall(0, -6, 1.0, true) }, c, 640, 810, 1.5, 1);
  return s + S.nightTint(1, 900, 600);
}
function strangerScene(c) {
  let s = S.alley(c.T);
  s += silhouette(actor(K.STRANGER, { noSilhouette: true, spk: 5, poseR: 'phone', poseL: 'down', propHand: 'R', propSvg: S.phoneSmall(0, -6, 1.0, false), exprOverride: { mouth: 'line' } }, { ...c, gap: true }, 1180, 1000, 1.55, 6));
  return s;
}
const panel_unused = (inner, cm, x0) => `<defs><clipPath id="pc${x0}"><rect x="${x0}" y="0" width="960" height="1080"/></clipPath></defs>` + g(g(inner, `translate(${x0 + 480} 540) scale(${cm.z}) translate(${-cm.x} ${-cm.y})`), null, { clip: `url(#pc${x0})` });
shot(A(98.30), A(111.10), (c) => {
  const rExpr = c.ta < 102.86 ? 'neutral' : c.ta < 104.1 ? 'happy' : 'worried';
  const zL = kf(c.ta, [[98.3, 1.3], [104, 1.45], [111.1, 1.7]]), zR = kf(c.ta, [[98.3, 1.15], [111.1, 1.5]]);
  let s = panel(rakibCallScene(c, rExpr), { x: 650, y: 560, z: zL }, 0) + panel(strangerScene(c), { x: 1180, y: 600, z: zR }, 960);
  s += rect(954, -5, 12, H + 10, '#f3ead6', { sw: 3 });
  const sb = (i, x, o = {}) => sbub(i, c, x, 300, { size: 36, ...o });
  s += sb(42, 1440) + sb(43, 1440, { lines: ['আপনার চাকরির ব্যাপারে', 'একটা কথা ছিল।'] }) + sb(44, 480) + sb(45, 1440, { lines: ['আপনার বাবার সাথে', 'আমাদের একটা কথা ছিল।'] }) + sb(46, 1440, { lines: ['উনি কি আপনাকে', 'কিছু বলেন নাই?'] }) + sb(47, 480, { hold: 0.2 }) + sb(48, 480, { lines: ['আমার আব্বা আপনাদের', 'কি বলছে?'] });
  return s;
}, { type: 'fade', d: 0.3 });
// 32 — the stranger's line, full frame
shot(A(111.10), gapStart(117.18), (c) => {
  const cm = kf(c.lt, [[0, { x: 1180, y: 620, z: 1.2 }], [6.1, { x: 1180, y: 520, z: 1.95 }]], (t) => t);
  let s = cam(strangerScene(c), cm) + sbub(49, c, 960, 250, { size: 36, hold: 1.2, lines: ['আপনার বাবা যে কাজটা করছেন, সেটা জানলে হয়তো…', 'আপনি আর কোনোদিন ওনার সামনে দাঁড়াইতে পারবেন না…'], w: 900 });
  return s + `<rect width="${W}" height="${H}" fill="#5a0c0c" opacity="${0.25 * clamp(c.lt / 6)}" style="mix-blend-mode:multiply"/>`;
}, { type: 'wipe', d: 0.45 });

// 33 — shock; phone slips
shot(gapStart(117.18), A(121.0), (c) => {
  const z = kf(c.lt, [[0, 1.0], [0.3, 1.32], [4.8, 1.45]], eout);
  const drop = sm((c.lt - 1.6) / 0.6);
  const ph = S.phoneSmall(0, -6 + drop * 40, 1.0, true, drop * 60);
  let s = S.room({ night: true, clock: [22, 50] });
  s += actor(K.RAKIB, { expr: 'surprised', noBlink: true, poseR: drop < 0.5 ? 'phone' : [20, 30], propHand: 'R', propSvg: ph, exprOverride: c.lt > 2.6 ? { mouth: 'o' } : {} }, c, 960, 1300, 2.4, 1);
  return cam(s + S.nightTint(1, 960, 500), { x: 960, y: 690, z }, c.lt < 0.9 ? 6 * (1 - c.lt / 0.9) : 0, c.T) + `<rect width="${W}" height="${H}" fill="#fff" opacity="${0.5 * (1 - clamp(c.lt / 0.25))}"/>`;
});

// 34 — what is father hiding? push into father's door
shot(A(121.0), A(AUDIO_END) + TAIL, (c) => {
  const cm = kf(c.ta + (c.gap ? c.T - A(AUDIO_END) : 0), [[121.0, { x: 700, y: 560, z: 1.3 }], [122.0, { x: 700, y: 560, z: 1.32 }], [123.4, { x: 1620, y: 560, z: 1.5 }], [125.8, { x: 1625, y: 600, z: 2.6 }]]);
  const fatherIn = `<defs><clipPath id="drc"><rect x="1500" y="330" width="250" height="470"/></clipPath></defs>` + g(silhouette(g(L.characterBack({ ...K.BABA, sit: true, noShadow: true }), 'translate(1670 870) scale(1.1)'), true), null, { clip: 'url(#drc)' });
  let s = S.room({ night: true, clock: [23, 0], doorOpen: 1, doorGlow: true, doorInside: fatherIn });
  s += actor(K.RAKIB, { ...RK_BED, expr: 'worried', look: c.ta > 121.6 ? 1 : 0.2, lookY: 0, lidAdd: 0 }, c, 640, 810, 1.5, 1);
  return cam(s + S.nightTint(1, 1620, 560), cm);
}, { type: 'fade', d: 0.5 });

// 35 — চলবে…
shot(A(AUDIO_END) + TAIL, TOTAL, (c) => S.titleCard(c.lt, 'চলবে…', 'পর্ব ২ — শীঘ্রই'), { type: 'dip', d: 1.0 });


// ---- music & sound design (video-time). moods: theme sad memory sparse swell light happy tense none
PR.mood(0, A(24.25), 'theme');
PR.mood(A(24.25), A(30.69) + 0.4, 'memory');
PR.mood(A(30.69), A(58.13), 'sad');
PR.mood(A(58.13), A(68.22), 'sparse');
PR.mood(A(68.22), gapStart(77.06) + 0.6, 'swell');
PR.mood(A(77.06), gapStart(91.27), 'light');
PR.mood(gapStart(91.27), A(95.12), 'sad');
PR.mood(A(95.12), A(AUDIO_END) + TAIL, 'tense');
PR.sfx('birds', A(0) - 2.5, A(5.4)); PR.sfx('birds', A(16.74), A(18.5)); PR.sfx('birds', A(47.16), A(55.32), { density: 1.6 }); PR.sfx('birds', A(24.25), A(30.69), { density: 1, vol: 0.03 });
for (const t of [6.3, 6.85, 7.35, 7.8]) PR.sfx('stamp', A(t));
PR.sfx('pop', A(1.5)); PR.sfx('pop', A(2.9));
PR.sfx('ticks', A(58.13), A(60.24) - 0.2, { rate: 1, vol: 0.18 }); PR.sfx('ticks', A(79.72), A(81.7), { rate: 6, vol: 0.12 });
PR.sfx('coins', A(55.32) + 0.6);
PR.sfx('phone', A(95.12), A(98.05)); PR.sfx('click', A(98.05));
PR.sfx('heartbeat', A(111.1), A(121));
PR.sfx('stinger', gapStart(117.18)); PR.sfx('slip', gapStart(117.18) + 1.9);

module.exports = PR;
