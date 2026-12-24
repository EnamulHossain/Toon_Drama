'use strict';
// =====================================================================================
//  TOON FX — the effects of a cartoon comedy, each one lasting a moment:
//    dust (a puff at the feet) · speedlines (behind somebody fast) · stars (circling the head after a bonk)
//    impact (a burst + a flash of the whole picture) · pop (a word that jumps out: "ঠাস!")
//  Written in the `do` list:  dust:a[:at]  speedlines:a[:at[:dur]]  stars:a[:at]  impact:a[:at]  pop:a:ঠাস![:at]
//  `at` is seconds into the beat (or 0..1 of the beat). With "toon": true (screenplay or scene) running also makes
//  speed lines and dust by itself.
//  draw() gets the effect list of a beat and the time and returns { scene, screen }: scene is drawn inside the
//  camera (with the people), screen is drawn over the whole picture (the flash).
// =====================================================================================
const L = require('./lib');
const { g, ell, circ, path } = L;
const INK = '#2b211b';
const KINDS = ['dust', 'speedlines', 'stars', 'impact', 'pop', 'taka_eyes', 'ear_steam', 'censored'];
const DUR = { dust: 0.75, speedlines: 1.0, stars: 1.5, impact: 0.45, pop: 1.1, taka_eyes: 3.5, ear_steam: 4.0, censored: 1.8 };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const back = (t) => { const c = 1.9, k = clamp(t); return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };       // overshoots a little, then settles
const rnd = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const r1 = (v) => (+v).toFixed(1);

/** a five-pointed star centred at 0,0 */
const star = (R, r = R * 0.45) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; d += `${i ? 'L' : 'M'} ${r1(Math.cos(a) * q)} ${r1(Math.sin(a) * q)} `; } return d + 'Z'; };

/** a spiky burst: n points, outer radius R, inner radius r, jagged by seed */
const burst = (R, r, n, seed) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, q = i % 2 ? r * (0.85 + rnd(seed + i) * 0.3) : R * (0.82 + rnd(seed + i * 3) * 0.36); d += `${i ? 'L' : 'M'} ${r1(Math.cos(a) * q)} ${r1(Math.sin(a) * q)} `; } return d + 'Z'; };

/** one effect at age a (0..1) of its life. p = { x, y (feet), u (size of one figure unit), dir, head: y of the head centre } */
const ONE = {
  dust(e, a, p) {                                              // a few round clouds that swell, drift away from the way the person goes and fade
    let s = '';
    for (let i = 0; i < 4; i++) {
      const o = (i - 1.5) * 16 * p.u, rise = (6 + i * 5) * a * p.u, rad = (12 + 9 * Math.sqrt(a) + i * 2.5) * p.u;
      s += circ(p.x - p.dir * (a * (34 + i * 12) * p.u) + o * 0.5, p.y - 8 * p.u - rise - rad * 0.4, rad, '#efe1c0', { stroke: '#a28d62', sw: 2.6, op: +(0.95 * (1 - a * a)).toFixed(2) });
    }
    return s;
  },
  speedlines(e, a, p, T) {                                     // subtle thin wind lines behind a running person
    let s = ''; const fr = Math.floor(T * 14), k = Math.sin(Math.PI * clamp(a));
    for (let i = 0; i < 4; i++) {
      const y = p.y - (50 + i * 50 + rnd(fr * 7 + i) * 14) * p.u, len = (65 + rnd(fr + i * 5) * 75) * p.u * (0.5 + 0.5 * k), x0 = p.x - p.dir * (48 + rnd(fr * 3 + i) * 42) * p.u;
      s += path(`M ${r1(x0)} ${r1(y)} L ${r1(x0 - p.dir * len)} ${r1(y + (rnd(i) - 0.5) * 4)}`, 'none', { stroke: '#ffffff', sw: 2.0 * p.u + 0.8, op: +(0.24 * k).toFixed(2) });
    }
    return s;
  },
  stars(e, a, p, T) {                                          // yellow stars circling above the head
    let s = ''; const n = 5, fade = 1 - clamp((a - 0.75) / 0.25), pop = clamp(a / 0.12);
    for (let i = 0; i < n; i++) {
      const ang = T * 6.5 + i * (Math.PI * 2 / n), sz = (13 + (i % 2) * 4) * p.u * pop, x = p.x + Math.cos(ang) * 46 * p.u, y = p.head - 66 * p.u + Math.sin(ang) * 11 * p.u, back_ = Math.sin(ang) < 0;
      s += g(path(star(sz), '#ffd23f', { stroke: INK, sw: 2.8 }), `translate(${r1(x)} ${r1(y)}) rotate(${r1(T * 120 + i * 40)})`, { op: +(fade * (back_ ? 0.75 : 1)).toFixed(2) });
    }
    return s;
  },
  impact(e, a, p) {                                            // a spiky burst that jumps out and goes
    const k = back(clamp(a / 0.28)), fade = 1 - clamp((a - 0.55) / 0.45), R = 118 * p.u * k, cx = p.x, cy = p.head + 70 * p.u;
    return g(path(burst(R, R * 0.55, 11, e.seed ?? 1), '#fff3a0', { stroke: INK, sw: 5 }) + path(burst(R * 0.55, R * 0.3, 9, (e.seed ?? 1) + 40), '#ffc23d', { stroke: 'none' }), `translate(${r1(cx)} ${r1(cy)}) rotate(${r1((e.seed ?? 1) * 7 % 20 - 10)})`, { op: +fade.toFixed(2) });
  },
  pop(e, a, p) {                                               // a word jumps out of nowhere, a little crooked, and drops away
    const k = back(clamp(a / 0.16)), fade = 1 - clamp((a - 0.78) / 0.22), sz = (e.size ?? 74) * p.u * k, tilt = ((e.seed ?? 1) % 2 ? -9 : 8);
    const x = p.x + p.dir * 90 * p.u, y = p.head - 52 * p.u - 22 * p.u * clamp(a * 2);
    return g(`<text text-anchor="middle" font-family="'Hind Siliguri'" font-weight="800" font-size="${r1(sz)}" fill="#ffe14a" stroke="${INK}" stroke-width="${r1(Math.max(5, sz * 0.12))}" stroke-linejoin="round" paint-order="stroke">${e.text ?? 'ধুম!'}</text>`, `translate(${r1(x)} ${r1(y)}) rotate(${tilt})`, { op: +fade.toFixed(2) });
  },
  taka_eyes(e, a, p, T) {                                      // glowing ৳ (Taka) signs in front of the eyes
    const fade = Math.min(clamp(a / 0.15), 1 - clamp((a - 0.85) / 0.15)), pulse = 1 + 0.14 * Math.sin(T * 10);
    const sz = 26 * p.u * pulse, xOff = p.dir * 6 * p.u, y = p.head - 3 * p.u;
    return g(
      `<text x="${r1(-11 * p.u)}" y="${r1(sz * 0.35)}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="900" font-size="${r1(sz)}" fill="#38d364" stroke="${INK}" stroke-width="${r1(3 * p.u)}" paint-order="stroke">৳</text>` +
      `<text x="${r1(11 * p.u)}" y="${r1(sz * 0.35)}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="900" font-size="${r1(sz)}" fill="#38d364" stroke="${INK}" stroke-width="${r1(3 * p.u)}" paint-order="stroke">৳</text>`,
      `translate(${r1(p.x + xOff)} ${r1(y)})`, { op: +fade.toFixed(2) }
    );
  },
  ear_steam(e, a, p, T) {                                      // red angry face flush + cartoon steam puffs from both ears
    const fade = Math.min(clamp(a / 0.12), 1 - clamp((a - 0.88) / 0.12));
    let s = circ(p.x, p.head, 34 * p.u, '#e63946', { stroke: 'none', op: +(0.32 * fade).toFixed(2) });
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const ph = (T * 2.2 + i * 0.33) % 1;
        const px = p.x + side * (38 + ph * 56) * p.u;
        const py = p.head - (2 + ph * 22 + Math.sin(ph * 6) * 4) * p.u;
        const rad = (8 + ph * 12) * p.u;
        s += circ(px, py, rad, '#f1f5f9', { stroke: INK, sw: 2.2 * p.u, op: +(fade * (1 - ph) * 0.92).toFixed(2) });
      }
    }
    return s;
  },
  censored(e, a, p, T) {                                       // shaking red [BEEP!] / CENSORED sticker over the mouth
    const k = back(clamp(a / 0.14)), fade = 1 - clamp((a - 0.84) / 0.16);
    const jx = Math.sin(T * 48) * 3 * p.u, jy = Math.cos(T * 41) * 2 * p.u;
    const x = p.x + p.dir * 6 * p.u + jx, y = p.head + 18 * p.u + jy;
    const w = 82 * p.u * k, h = 28 * p.u * k, sz = 14 * p.u * k;
    return g(
      `<rect x="${r1(-w / 2)}" y="${r1(-h / 2)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(7 * p.u)}" fill="#d62828" stroke="${INK}" stroke-width="${r1(3 * p.u)}"/>` +
      `<text x="0" y="${r1(sz * 0.35)}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="900" font-size="${r1(sz)}" fill="#ffffff">🤬 [BEEP!]</text>`,
      `translate(${r1(x)} ${r1(y)}) rotate(${r1(Math.sin(T * 32) * 5)})`, { op: +fade.toFixed(2) }
    );
  },
};

/** effects of one beat at time lt (seconds into the beat). geom(id, t) -> { x, y (feet), u, dir, head } at beat time t, or null */
function draw(list, lt, T, geom) {
  let scene = '', screen = '';
  for (const e of list) {
    const dur = e.dur ?? DUR[e.kind], age = lt - e.at;
    if (age < 0 || age > dur) continue;
    const here = geom(e.id, lt); if (!here) continue;
    const follow = e.kind === 'speedlines' || e.kind === 'stars' || e.kind === 'taka_eyes' || e.kind === 'ear_steam' || e.kind === 'censored';
    const p = follow ? here : (geom(e.id, e.at) ?? here);     // a puff, a burst and a word stay where they began; lines, stars, eyes, steam & censored follow the person
    scene += ONE[e.kind](e, age / dur, p, T);
    if (e.kind === 'impact' && age < 0.14) screen += `<rect width="100%" height="100%" fill="#ffffff" opacity="${(0.85 * (1 - age / 0.14)).toFixed(2)}"/>`;
  }
  return { scene, screen };
}

/** when "toon" is on, running makes speed lines and a puff of dust at every other step: read off the timeline of the beat */
function autoFx(b, M, ids, D) {
  const out = [];
  for (const id of ids) {
    const tl = b.tl[id] ?? []; if (!tl.some(sg => sg.kind === 'move')) continue;
    let from = null, last = -9;
    for (let t = 0; t <= D + 1e-6; t += 0.04) {
      const q = M.sample(b.s0[id], tl, Math.min(t, D - 0.001)), run = !!q.running;
      if (run && from === null) { from = t; out.push({ kind: 'dust', id, at: t, dur: 0.75 }); last = t; }
      if (run && t - last >= 0.2) { out.push({ kind: 'dust', id, at: t, dur: 0.6 }); last = t; }
      if (!run && from !== null) { out.push({ kind: 'speedlines', id, at: from + 0.1, dur: Math.max(0.3, t - from) }); out.push({ kind: 'dust', id, at: t, dur: 0.8 }); from = null; }
    }
    if (from !== null) out.push({ kind: 'speedlines', id, at: from + 0.1, dur: Math.max(0.3, D - from) });
  }
  return out;
}
module.exports = { KINDS, DUR, draw, autoFx };
