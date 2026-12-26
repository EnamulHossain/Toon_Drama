// =====================================================================================
//  ENVIRONMENT DESIGNER — location spec -> scene.  Every scene is 1920x1080 (road/street 3840 wide).
//  spec = { id, type, time: 'morning'|'day'|'golden'|'dusk'|'night', weather: 'clear'|'rain'|'fog',
//           extras: ['cow','goat','hens','duck','dog','cat','crow','tube_well','clothesline','haystack','bicycle','rickshaw','boat','tree','banana'],
//           sign: 'text on a sign board', board: 'blackboard text', wall: '#hex', variant: 'poor'|'rich' }
//  kit(spec) -> { draw(ctx) -> svg, post(ctx) -> svg overlay (inside camera), floor, sc, slots:[x...], bw }
//  floor = y of the actors' feet, sc = actor scale, slots = good x positions for up to 4 actors.
// =====================================================================================
const fs = require('fs'), nodePath = require('path'), { pathToFileURL } = require('url');
const L = require('./lib');
const S = require('./scenes');
const LT = require('./lighting');
const DP = require('./depth');
const PH = require('./physics');
const { PROPS } = require('./props');
const { DYN, DYN_NAMES } = require('./anim_props');
const { animal, SPECIES: ALL_SPECIES } = require('./animals');
const { C, g, rect, text, line, path, ell, circ, shade, uid, softGlow, softFog, smokePlume, lightCone } = L;
const W = 1920, H = 1080;
let _drawCtx = null;
const ctxNow = (c) => c ?? _drawCtx ?? { T: 0 };
const rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const lg = (id, a, b) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`;
const shadowVec = (time) => {
  switch (time ?? 'day') {
    case 'morning': return { dx: -16, sc: 1.28, op: 0.19 };
    case 'golden': return { dx: 20, sc: 1.4, op: 0.21 };
    case 'dusk': return { dx: 14, sc: 1.22, op: 0.14 };
    case 'night': return { dx: 0, sc: 1.05, op: 0.24 };
    default: return { dx: 2, sc: 0.96, op: 0.2 };
  }
};
const shadowEll = (x, y, rx = 80, ry = 14, op = 0.16) => {
  const v = shadowVec(ctxNow().time);
  return ell(x + v.dx * 0.45, y, rx * (0.65 + v.sc * 0.35), ry, C.ink, { stroke: 'none', op: Math.min(0.28, op * (v.op / 0.19)) });
};
const SKY = { morning: ['#b9cbd2', '#efe3c4'], day: ['#aebbbd', '#d8d9cc'], golden: ['#e9b76f', '#f6dca5'], dusk: ['#6f7090', '#c99a7a'], night: ['#141a30', '#2a3150'] };
const cloud = (x, y, s, col, op = 0.65) => g(ell(0, 0, 56, 22, col, { stroke: 'none', op }) + ell(-36, 6, 38, 16, col, { stroke: 'none', op }) + ell(38, 6, 42, 16, col, { stroke: 'none', op }) + ell(6, -12, 34, 18, col, { stroke: 'none', op }), `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s})`);
const sky = (time, w = W, h = 700, c = null) => {
  const ctx = ctxNow(c), T = ctx.T ?? 0, tm = time ?? 'day';
  const [a, b] = SKY[tm] ?? SKY.day;
  const id = uid('sk'), hz = uid('hz'), sg = uid('sg');
  const px = (ctx.cx != null) ? Math.max(-220, Math.min(220, (ctx.cx - w / 2) * (w > W ? 0.22 : 0.14))) : 0;
  let out = `<defs>
    <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
    <linearGradient id="${hz}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b}" stop-opacity="0"/><stop offset="1" stop-color="${tm === 'night' ? '#3a4670' : '#fff5df'}" stop-opacity="${tm === 'night' ? '.22' : '.36'}"/></linearGradient>
    <radialGradient id="${sg}"><stop offset="0" stop-color="${tm === 'night' ? '#fffbe6' : tm === 'dusk' ? '#ffae6e' : '#fff3c4'}" stop-opacity="${tm === 'night' ? '.55' : '.68'}"/><stop offset=".45" stop-color="${tm === 'golden' ? '#ffbc5e' : '#ffe8a8'}" stop-opacity=".22"/><stop offset="1" stop-color="#fff1c2" stop-opacity="0"/></radialGradient>
  </defs>`;
  out += `<rect x="-300" y="-20" width="${w + 600}" height="${h + 40}" fill="url(#${id})"/>`;
  out += `<rect x="-300" y="${Math.max(0, h - 180)}" width="${w + 600}" height="185" fill="url(#${hz})"/>`;
  let far = '';
  if (tm === 'night') {
    far += `<circle cx="${(w * 0.8).toFixed(0)}" cy="120" r="135" fill="url(#${sg})"/>` + circ(w * 0.8, 120, 34, '#f3efd8', { stroke: 'none' });
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 197 + 43) % (w + 300)) - 150, sy = 28 + (i * 83) % Math.max(120, h - 220);
      const op = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(T * 1.9 + i * 1.7));
      far += circ(sx, sy, i % 5 === 0 ? 2.2 : 1.5, '#fff', { stroke: 'none', op: +op.toFixed(2) });
    }
  } else {
    const sx = w * (tm === 'golden' ? 0.28 : tm === 'dusk' ? 0.72 : 0.76);
    const sy = h * (tm === 'golden' ? 0.56 : tm === 'morning' ? 0.42 : tm === 'dusk' ? 0.68 : 0.26);
    far += `<circle cx="${sx.toFixed(0)}" cy="${sy.toFixed(0)}" r="${tm === 'golden' ? 280 : 210}" fill="url(#${sg})"/>`;
    if (tm === 'morning' || tm === 'golden' || tm === 'dusk') far += circ(sx, sy, tm === 'golden' ? 46 : 36, tm === 'dusk' ? '#ff9f68' : '#fff5cf', { stroke: 'none', op: 0.78 });
    const cc = tm === 'golden' ? '#ffe2b0' : tm === 'dusk' ? '#d4b2c4' : '#ffffff';
    const cn = w > W ? 9 : 5;
    for (let i = 0; i < cn; i++) {
      const sp = 9 + (i % 3) * 4;
      const cx = (((i * 470 + T * sp) % (w + 560)) - 280);
      const cy = 65 + (i % 4) * 52;
      far += cloud(cx, cy, 0.9 + (i % 3) * 0.32, cc, tm === 'dusk' ? 0.48 : 0.68);
    }
    if (tm === 'morning' || tm === 'golden') {
      for (let i = 0; i < 4; i++) {
        const bx = ((i * 390 + 180 + T * 24) % (w + 200)) - 100, by = 90 + (i % 3) * 34 + Math.sin(T * 3 + i) * 4;
        const fl = 4 * Math.sin(T * 6 + i * 1.4);
        far += `<path d="M ${(bx - 10).toFixed(1)} ${(by + fl).toFixed(1)} Q ${bx.toFixed(1)} ${(by - 5).toFixed(1)} ${(bx + 10).toFixed(1)} ${(by + fl).toFixed(1)}" fill="none" stroke="${tm === 'golden' ? '#7a523c' : '#5e6a78'}" stroke-width="2" opacity="0.55"/>`;
      }
    }
  }
  // hazy distant ridge / treeline along horizon for depth
  if (h >= 420) {
    const rc = tm === 'night' ? '#1e2744' : tm === 'golden' ? '#b88f64' : tm === 'dusk' ? '#585878' : '#8aa296';
    let rp = `M -300 ${h}`;
    for (let x = -300; x <= w + 420; x += 240) {
      const y = h - 28 - ((Math.abs(x * 13) % 5) * 9);
      rp += ` Q ${x + 120} ${y - 26} ${x + 240} ${y}`;
    }
    far += `<path d="${rp} L ${w + 420} ${h + 10} L -300 ${h + 10} Z" fill="${rc}" opacity="${tm === 'night' ? '.42' : '.24'}"/>`;
  }
  // a nearer tree line, drifting faster than the ridge: depth when the camera pans (not for city sets, which have their own skyline)
  let mid = '';
  if (h >= 420 && !/city|urban|metro|skyscraper|mall|airport|office|bridge|flyover|highway|station|hospital|market|bazar|shop|stall/.test(ctx.type ?? '')) {
    const tc = tm === 'night' ? '#101a22' : tm === 'golden' ? '#6b5a3a' : tm === 'dusk' ? '#3a3f58' : '#5f7d4e';
    let tl = `M -380 ${h + 12} L -380 ${h - 34}`;
    for (let x = -380, i = 0; x <= w + 460; i++) {
      const step = 46 + (i % 3) * 18;
      const nx = x + step;
      const crown = h - 38 - ((i * 37) % 5) * 13;
      const dip = h - 22 - ((i % 3) * 7);
      tl += ` Q ${(x + step * 0.45).toFixed(0)} ${(crown - 16).toFixed(0)} ${nx.toFixed(0)} ${dip.toFixed(0)}`;
      x = nx;
    }
    tl += ` L ${w + 480} ${h + 12} Z`;
    const px2 = (ctx.cx != null) ? Math.max(-420, Math.min(420, (ctx.cx - w / 2) * (w > W ? 0.4 : 0.26))) : 0;
    mid = `<path d="${tl}" fill="${tc}" opacity="${tm === 'night' ? 0.82 : 0.62}"/>`;
    if (px2) mid = g(mid, `translate(${px2.toFixed(1)} 0)`);
  }
  return out + (px ? g(far, `translate(${px.toFixed(1)} 0)`) : far) + mid;
};
const ground = (y, c1 = '#cdb07a', c2 = '#dcc394', w = W) => {
  const id = uid('gr');
  let s = lg(id, c1, c2) + `<rect x="-300" y="${y}" width="${w + 600}" height="${H - y + 40}" fill="url(#${id})"/>` + line(-300, y, w + 300, y, { sw: 3 });
  const r = rng(Math.round(y * 7 + w));
  const dark = shade(c2, -0.18), light = shade(c2, 0.14);
  for (let i = 0; i < Math.round(w / 75); i++) {
    const gx = r() * w, gy = y + 26 + r() * Math.max(80, H - y - 50);
    s += ell(gx, gy, 14 + r() * 20, 3.2, i % 3 ? dark : light, { stroke: 'none', op: 0.32 });
  }
  return s;
};

// ---------------------------------------------------------------- 2-tone shading for furniture and stage props
// Plain translucent patches (no masks or filters), because these are drawn many times in every frame. Light comes from the upper left.
const tone = (d, op = 0.16, col = '#2a1626') => path(d, col, { stroke: 'none', op });
const lit = (d, op = 0.3, col = '#fff4d8') => path(d, col, { stroke: 'none', op });
const crease = (d, op = 0.35, sw = 1.4, col = C.ink) => path(d, 'none', { stroke: col, sw, op });
/** rect with a shaded right + bottom side and a lit top + left edge; grain 'h' | 'v' = wood lines */
const box = (x, y, w, h, fill, o = {}) => {
  const e = (o.sw ?? 2.6) / 2, X = x + e, Y = y + e, X2 = x + w - e, Y2 = y + h - e, k = o.k ?? 1;
  const a = Math.min(w * 0.26, h * 0.5, 16) * k, b = Math.min(h * 0.24, w * 0.5, 16) * k, t = Math.min(3, w * 0.12, h * 0.16), q = Math.min(o.rx ?? 0, w / 2, h / 2) * 0.8;
  let s = rect(x, y, w, h, fill, { stroke: 'none', rx: o.rx });
  if (o.grain) {
    const v = o.grain === 'v', len = v ? h : w, across = v ? w : h, n = Math.min(7, Math.max(1, Math.floor(across / 9)));
    let d = '';
    for (let i = 1; i <= n; i++) {
      const c = (across * i) / (n + 1), l0 = len * (0.04 + (i * 0.17) % 0.2), l1 = len * (0.96 - (i * 0.23) % 0.26), bow = (i % 2 ? 1 : -1) * Math.min(2.4, across * 0.07), m = (l0 + l1) / 2;
      d += v ? `M ${x + c} ${y + l0} Q ${x + c + bow} ${y + m} ${x + c} ${y + l1} ` : `M ${x + l0} ${y + c} Q ${x + m} ${y + c + bow} ${x + l1} ${y + c} `;
    }
    s += crease(d, 0.24, 1.2);
  }
  s += tone(`M ${X2} ${Y + q} V ${Y2 - q} Q ${X2} ${Y2} ${X2 - q} ${Y2} H ${X + q} Q ${X} ${Y2} ${X} ${Y2 - q} V ${Y2 - Math.max(b, q)} Q ${X} ${Y2 - b} ${X + q} ${Y2 - b} H ${X2 - a} V ${Y + q} Q ${X2 - a} ${Y} ${X2 - Math.min(a, q)} ${Y} Q ${X2} ${Y} ${X2} ${Y + q} Z`, o.shade ?? 0.17);
  s += lit(`M ${X + q} ${Y} H ${X2 - q} V ${Y + t} H ${X + t + q} Q ${X + t} ${Y + t} ${X + t} ${Y + t + q} V ${Y2 - q} H ${X} V ${Y + q} Q ${X} ${Y} ${X + q} ${Y} Z`, o.lit ?? 0.26);
  return s + rect(x, y, w, h, 'none', { sw: o.sw ?? 2.6, rx: o.rx });
};
/** wheel: tyre, rim, hub and shine; spokes are passed in because they turn */
const wheel = (cx, cy, q, spokes) => circ(cx, cy, q, 'none', { sw: 5 }) + circ(cx, cy, q, 'none', { stroke: '#5a5450', sw: 1.2, op: 0.8 }) + circ(cx, cy, q - 4, 'none', { stroke: '#aeb5bb', sw: 1.8 }) + spokes + circ(cx, cy, 4.4, '#aeb5bb', { sw: 1.6 });
/** bent painted tube */
const pipe = (d, col, w) => path(d, 'none', { sw: w + 2.6 }) + path(d, 'none', { stroke: col, sw: w }) + g(path(d, 'none', { stroke: '#ffffff', sw: w * 0.24, op: 0.5 }), `translate(${-w * 0.16} ${-w * 0.2})`);

// ---------------------------------------------------------------- props
const P = {
  tube_well: (x, y, s = 1) => g(shadowEll(0, 10, 56, 11) + box(-46, 0, 92, 15, '#9a9a90', { sw: 2.4 }) + crease('M -30 3 l 5 5 l -3 4 M 20 4 l 8 4', 0.4) + tone('M -44 13 q 8 -8 20 -3 q 8 5 14 3 Z', 0.6, '#5f7a3c') +
    pipe('M 4 -138 Q 40 -152 74 -146', '#3f5d40', 9) + circ(74, -146, 6, '#56795a', { sw: 2 }) +
    path('M -8 -112 Q -36 -112 -43 -94 L -43 -84 L -29 -84 Q -28 -95 -8 -95 Z', '#4a6b4a', { sw: 2.4 }) + tone('M -8 -101 Q -30 -101 -33 -85 L -29 -85 Q -28 -95 -8 -95 Z', 0.28) + lit('M -10 -110 Q -32 -109 -40 -94 L -38 -92 Q -30 -105 -10 -106 Z') +
    box(-11, -118, 22, 118, '#4a6b4a', { shade: 0.26 }) + box(-16, -150, 32, 36, '#56795a', { rx: 5, shade: 0.24 }) + box(-16, -10, 32, 10, '#3f5d40', { sw: 2.2 }) + crease('M -11 -58 H 11 M -11 -54 H 11', 0.5) + circ(0, -132, 3.6, '#8a9a80', { sw: 1.6 }) +
    tone('M -9 -44 q 6 4 4 14 q 5 6 2 16 l -6 0 Z M 3 -92 q 5 4 3 12 l -4 -2 Z', 0.55, '#a3562c') + path('M -37 -82 q 5 7 0 11 q -5 -4 0 -11 Z', '#9fd0ea', { sw: 1.2 }), `translate(${x} ${y}) scale(${s})`),
  clothesline: (x, y, s = 1) => {
    const cloth = (d, col, folds, hem) => path(d, col, { stroke: 'none' }) + folds.map(f => tone(f, 0.18)).join('') + (hem ?? '') + path(d, 'none', { sw: 2 });
    const pegs = [[-114, -148], [-66, -144], [-24, -141], [34, -141], [76, -145], [124, -150]].map(([a, b]) => rect(a - 2, b - 5, 4, 11, '#d9a868', { sw: 1.1, rx: 1 })).join('');
    return g(shadowEll(0, 2, 190, 10, 0.12) + pipe('M -200 -172 V 0', '#8f6236', 5) + pipe('M 200 -172 V 0', '#8f6236', 5) + crease('M -203 -120 h 6 M -203 -62 h 6 M 197 -120 h 6 M 197 -62 h 6', 0.7) + path('M -200 -160 Q 0 -130 200 -160', 'none', { sw: 2.4 }) +
      cloth('M -120 -148 L -60 -143 L -64 -70 Q -78 -66 -90 -72 Q -104 -67 -116 -74 Z', '#c9352b', ['M -106 -146 Q -108 -110 -104 -71 L -96 -71 Q -101 -110 -98 -146 Z', 'M -76 -144 Q -80 -108 -76 -69 L -64 -70 L -60 -143 Z'], crease('M -116 -84 Q -90 -79 -64 -81 M -116 -80 Q -90 -75 -64 -77', 0.9, 1.6, '#f0cf70')) +
      cloth('M -30 -140 L 40 -140 L 38 -60 Q 22 -55 6 -61 Q -12 -55 -28 -60 Z', '#3f6a9e', ['M -14 -140 Q -17 -100 -13 -59 L -4 -59 Q -8 -100 -5 -140 Z', 'M 22 -140 Q 18 -100 22 -58 L 38 -60 L 40 -140 Z'], crease('M -29 -118 H 39 M -29 -96 H 39 M -28 -76 H 38', 0.5, 2, '#d6e4f2')) +
      cloth('M 70 -144 L 130 -150 L 132 -96 Q 112 -91 100 -96 Q 86 -90 72 -92 Z', '#e9c24c', ['M 84 -145 Q 82 -118 86 -92 L 94 -93 Q 90 -118 93 -146 Z', 'M 114 -148 Q 111 -120 115 -93 L 132 -96 L 130 -150 Z'], crease('M 72 -101 Q 102 -98 132 -105', 0.8, 2, '#b3322a')) + pegs, `translate(${x} ${y}) scale(${s})`);
  },
  haystack: (x, y, s = 1) => g(shadowEll(0, 6, 120, 16) + L.haystack(0, 0, 220, 250), `translate(${x} ${y}) scale(${s})`),
  tree: (x, y, s = 1, c = '#4d8236', opts = {}) => {
    const sw = Math.sin((ctxNow().T ?? 0) * 1.6 + x * 0.01) * 1.4;
    return L.tree(x, y, s, { color: c, sway: sw, seed: x, ...opts });
  },
  banana: (x, y, s = 1) => L.banana(x, y, 300 * s, s, 1),
  coconut: (x, y, s = 1) => L.coconut(x, y, 340 * s, s, 10),
  bicycle: (x, y, s = 1, roll = 0) => {
    const sp = (cx, r0) => [0, 60, 120].map(a => { const th = (a * Math.PI / 180) + roll; return line(cx - Math.cos(th) * r0, -30 - Math.sin(th) * r0, cx + Math.cos(th) * r0, -30 + Math.sin(th) * r0, { stroke: '#4a4a4a', sw: 1.5, op: 0.55 }); }).join('');
    return g(shadowEll(0, 4, 78, 10) + wheel(-46, -30, 30, sp(-46, 25)) + wheel(46, -30, 30, sp(46, 25)) + crease('M -46 -34 L -10 -37 M -46 -26 L -10 -23', 0.8, 1.2) + pipe('M -46 -30 L -10 -30 L 20 -70 L -24 -70 Z M -24 -70 L -10 -30 M 20 -70 L 46 -30 M -24 -70 L -26 -76', '#c0392b', 3.4) + pipe('M 20 -70 L 16 -84 L 30 -86', '#aeb5bb', 2.6) + circ(-10, -30, 7, '#8b939a', { sw: 1.8 }) + circ(-10, -30, 2.4, '#33302e', { sw: 1 }) + line(-10, -30, -4, -20, { sw: 2.4 }) + line(-8, -19, 1, -19, { sw: 3 }) + path('M -40 -79 Q -26 -83 -11 -78 Q -20 -72 -34 -72 Q -41 -73 -40 -79 Z', '#3a2a22', { sw: 1.8 }) + lit('M -37 -78.6 Q -26 -81 -17 -78.6 L -18 -77.4 Q -28 -79 -37 -77 Z', 0.4) + rect(27, -89, 9, 5, '#2b211b', { sw: 1.2, rx: 2 }) + rect(-74, -46, 5, 7, '#d8352b', { sw: 1.2, rx: 1 }), `translate(${x} ${y}) scale(${s})`);
  },
  rickshaw: (x, y, s = 1) => {
    const roll = (ctxNow().T ?? 0) * 2.2;
    const sp = (cx, cy, r0) => [0, 60, 120].map(a => { const th = (a * Math.PI / 180) + roll; return line(cx - Math.cos(th) * r0, cy - Math.sin(th) * r0, cx + Math.cos(th) * r0, cy + Math.sin(th) * r0, { stroke: '#555', sw: 1.6, op: 0.6 }); }).join('');
    return g(shadowEll(-45, 4, 150, 14) + wheel(-80, -36, 34, sp(-80, -36, 29)) + wheel(60, -36, 34, sp(60, -36, 29)) + wheel(-160, -24, 24, sp(-160, -24, 19)) + path('M 0 -150 Q 30 -170 90 -150 L 100 -60 L -10 -60 Z', '#2f6b8a', { sw: 3 }) + tone('M 70 -157 Q 84 -154 89 -149 L 98 -62 L 76 -62 Z', 0.24) + lit('M 3 -148 Q 30 -165 62 -158 Q 30 -160 6 -146 Z', 0.45) + path('M 5 -146 L 85 -146 L 92 -110 L 0 -110 Z', '#e9c24c', { sw: 2 }) + tone('M 72 -146 L 85 -146 L 92 -110 L 76 -110 Z', 0.16) + crease('M 24 -146 L 21 -110 M 45 -146 V -110 M 66 -146 L 69 -110', 0.4) + [12, 33, 57, 80].map(q => circ(q, -128, 5, '#c0392b', { sw: 1.2 }) + circ(q, -128, 1.8, '#fff4d8', { stroke: 'none' })).join('') + path('M 0 -110 ' + 'q 5.75 9 11.5 0 '.repeat(8), 'none', { stroke: '#f4efe3', sw: 2.4 }) + box(-10, -80, 110, 26, '#c0392b', { shade: 0.22 }) + [8, 30, 52, 74].map(q => path(`M ${q} -67 l 6 -6 l 6 6 l -6 6 Z`, '#e9c24c', { sw: 1.2 })).join('') + pipe('M -10 -66 L -160 -40', '#4f8a5a', 4) + pipe('M -120 -46 L -120 -90 L -100 -92', '#aeb5bb', 3) + path('M -92 -84 Q -80 -90 -64 -85 Q -72 -77 -86 -77 Z', '#3a2a22', { sw: 1.8 }) + line(-78, -78, -80, -56, { sw: 3 }), `translate(${x} ${y}) scale(${s})`);
  },
  boat: (x, y, s = 1) => g(ell(0, 6, 195, 16, '#1a3848', { stroke: 'none', op: 0.22 }) + path('M -100 -50 Q 0 -120 100 -50 Z', '#a8875a', { sw: 3 }) + tone('M 30 -80 Q 68 -72 97 -51 L 34 -51 Q 46 -66 30 -80 Z', 0.2) + lit('M -84 -54 Q -40 -84 6 -83 Q -36 -78 -70 -53 Z', 0.35) + crease('M -72 -52 Q -56 -68 -48 -72 M -44 -52 Q -34 -72 -26 -80 M -14 -52 Q -10 -72 -4 -84 M 18 -52 Q 18 -72 16 -83 M 48 -52 Q 44 -68 36 -77 M 74 -52 Q 68 -62 58 -68 M -80 -62 Q 0 -78 80 -62', 0.5, 1.5, '#5d4320') + path('M -200 -20 Q 0 40 200 -20 L 170 -50 L -170 -50 Z', '#7b4d2f', { sw: 3 }) + tone('M -198 -20 Q 0 38 198 -20 L 188 -30 Q 0 18 -188 -30 Z', 0.28) + crease('M -186 -36 Q 0 -4 186 -36 M -192 -27 Q 0 12 192 -27', 0.45, 1.6) + path('M -171 -50 H 171 L 176 -44 H -176 Z', '#96683f', { sw: 1.8 }) + lit('M -168 -48.6 H 120 V -47 H -170 Z', 0.4) + [-150, -110, -70, -30, 10, 50, 90, 130].map(q => circ(q, -36 + 16 * (1 - (q / 190) ** 2), 1.8, '#d8b070', { sw: 0.8 })).join(''), `translate(${x} ${y}) scale(${s})`),
  bench: (x, y, s = 1) => (L.ANCHOR.add('seat', { type: 'bench', x: x - 62 * s, y, h: 60 * s }), L.ANCHOR.add('seat', { type: 'bench', x: x + 62 * s, y, h: 60 * s }), 1) && g(shadowEll(0, 4, 146, 12) + box(-120, -46, 14, 46, '#6a4428', { sw: 2, grain: 'v' }) + box(106, -46, 14, 46, '#6a4428', { sw: 2, grain: 'v' }) + box(-106, -26, 212, 7, '#6a4428', { sw: 1.8 }) + box(-140, -60, 280, 16, '#8a5a3a', { grain: 'h' }) + tone('M -138 -43 H 138 V -38 H -138 Z', 0.16) + [-113, 113].map(q => circ(q, -52, 1.8, '#c9b08a', { sw: 0.9 })).join(''), `translate(${x} ${y}) scale(${s})`),
  lamp_post: (x, y, s = 1) => g(shadowEll(0, 4, 34, 8) + box(-6, -420, 12, 420, '#3b4052', { sw: 2, shade: 0.34 }) + box(-14, -22, 28, 22, '#343849', { sw: 2.2, rx: 2 }) + box(-10, -34, 20, 12, '#3b4052', { sw: 2 }) + crease('M -6 -300 h 12 M -6 -294 h 12 M -6 -150 h 12', 0.6) + path('M -34 -414 H 34 L 26 -404 H -26 Z', '#f6e7b0', { sw: 1.8 }) + box(-40, -432, 80, 18, '#3b4052', { sw: 2, rx: 4, shade: 0.3 }) + rect(-7, -440, 14, 8, '#343849', { sw: 1.8, rx: 2 }), `translate(${x} ${y}) scale(${s})`),
  ceiling_fan: (x, y, s = 1, speed = 460) => {
    const T = ctxNow().T ?? 0;
    const blades = [0, 120, 240].map(a => path('M 0 0 L 116 -10 L 116 10 Z', '#d8d2c0', { sw: 2.2, tf: `rotate(${(a + T * speed).toFixed(1)})` })).join('');
    return g(line(0, -y, 0, 0, { sw: 4 }) + g(blades + circ(0, 0, 15, '#8a8a8a', { sw: 2.2 }), 'scale(1 0.30)'), `translate(${x} ${y}) scale(${s})`);
  },
  car: (x, y, s = 1, col = '#3f6a9e', roll = 0, night = false) => {
    const sp = (cx, r0) => [0, 60, 120].map(a => { const th = (a * Math.PI / 180) + roll; return line(cx - Math.cos(th) * r0, -18 - Math.sin(th) * r0, cx + Math.cos(th) * r0, -18 + Math.sin(th) * r0, { stroke: '#666', sw: 1.5 }); }).join('');
    const beam = night ? path('M 118 -34 L 280 -75 L 280 5 Z', '#ffe896', { stroke: 'none', op: 0.24 }) : '';
    return g(shadowEll(0, 2, 130, 12) + beam + path('M -120 -20 L -110 -58 L -64 -92 L 32 -92 L 76 -58 L 118 -46 L 122 -20 Z', col, { sw: 2.8 }) + tone('M -118 -21 L -115 -36 H 119 L 121 -21 Z', 0.26) + lit('M -106 -57 L -62 -90 H 30 L 33 -88 H -60 L -98 -57 Z', 0.4) + lit('M -112 -50 H 104 L 112 -47 H -113 Z', 0.28) + path('M -78 -59 L -56 -84 H -16 V -59 Z', '#c2dce8', { sw: 2 }) + path('M -6 -84 H 28 L 58 -59 H -6 Z', '#c2dce8', { sw: 2 }) + lit('M -60 -61 L -40 -83 H -32 L -52 -61 Z M 6 -61 L 20 -83 H 26 L 13 -61 Z', 0.6, '#ffffff') + crease('M -11 -58 V -24 M -84 -58 L -80 -40 M 60 -57 L 56 -24', 0.55) + rect(-34, -50, 13, 4, '#d6dade', { sw: 1.3, rx: 1.6 }) + rect(12, -50, 13, 4, '#d6dade', { sw: 1.3, rx: 1.6 }) + path('M 104 -47 L 119 -44 L 120 -34 L 106 -36 Z', '#fff0b8', { sw: 1.7 }) + path('M -114 -47 L -106 -46 L -108 -34 L -118 -35 Z', '#d8352b', { sw: 1.7 }) + box(-126, -26, 34, 8, '#8b939a', { sw: 1.8, rx: 3 }) + box(92, -26, 36, 8, '#8b939a', { sw: 1.8, rx: 3 }) + circ(-68, -18, 22, '#222', { sw: 2.4 }) + circ(68, -18, 22, '#222', { sw: 2.4 }) + circ(-68, -18, 12, '#ccc', { sw: 1.8 }) + circ(68, -18, 12, '#ccc', { sw: 1.8 }) + sp(-68, 11) + sp(68, 11), `translate(${x} ${y}) scale(${s})`);
  },
};
for (const [k, fn] of Object.entries(DYN)) P[k] = (x, y, s = 1) => fn(x, y, s, ctxNow().T ?? 0, W);
const SCALE_MAP = {
  cow: 1.2, buffalo: 1.2, ox: 1.2, elephant: 1.3, giraffe: 1.25, whale: 1.25, rhino: 1.2, hippo: 1.15, horse: 1.1, camel: 1.15, ostrich: 1.15,
  bee: 0.85, butterfly: 0.9, dragonfly: 0.9, hummingbird: 0.85, mouse: 0.85, sparrow: 0.9, chick: 0.85, frog: 0.9,
  mosquito: 0.9, fly: 0.9, cockroach: 0.9, ant: 0.9, spider: 0.95,
};
const ANIMALS = Object.fromEntries(ALL_SPECIES.map(sp => [sp, [sp, SCALE_MAP[sp] ?? 1.05]]));
ANIMALS.hens = ['hen', 1.1];
ANIMALS.ducks = ['duck', 1.1];
const PECK_BIRDS = new Set(['hen', 'rooster', 'sparrow', 'pigeon', 'dove', 'myna', 'woodpecker', 'chick', 'turkey']);
function extras(list, c, zone) { // zone = {y, xs:[...]} background band behind the actors
  let s = ''; (list || []).forEach((e, i) => {
    const x = zone.xs[i % zone.xs.length], y = zone.y;
    if (ANIMALS[e]) { const [sp, sc] = ANIMALS[e]; const n = e === 'hens' || e === 'ducks' ? 2 : 1;
      for (let k = 0; k < n; k++) s += g(animal({ species: sp, t: c.T, seed: i * 3 + k, flip: (i + k) % 2 ? -1 : 1, peck: PECK_BIRDS.has(sp) }), `translate(${x + k * 70} ${y + k * 8}) scale(${sc * zone.s})`); }
    else if (P[e]) s += P[e](x, y, zone.s);
  });
  return s;
}

const FIREFLY_TYPES = new Set(['village_home', 'tin_house', 'courtyard', 'courtyard_bloom', 'pond_ghat_home', 'village_veranda_cozy', 'modern_duplex_garden', 'golden_paddy_path', 'river', 'pond', 'field', 'bamboo_grove', 'rooftop_terrace', 'village_yard', 'garden_villa', 'tea_garden', 'village_paddy_path', 'kashful_riverbank', 'deep_forest', 'city_park', 'lakeside_walkway', 'pond_ghat', 'waterfall', 'camping_site', 'flower_nursery', 'bamboo_bridge', 'banyan_square', 'veranda_90s', 'ferry_ghat', 'cattle_shed', 'rail_crossing_village', 'mango_orchard', 'khejur_ras_dawn', 'potter_yard', 'palm_tree_path', 'tulsi_courtyard', 'rainy_pond_lotus', 'paddy_harvest_field', 'village_graveyard_edge', 'jute_drying_yard', 'mustard_field', 'metho_path', 'fish_farming_ghat', 'gher_embankment', 'kids_play_afternoon']);

const LEAF_TYPES = new Set(['bamboo_grove', 'mango_orchard', 'deep_forest', 'city_park', 'banyan_square', 'metho_path', 'palm_tree_path', 'village_paddy_path', 'village_home', 'kashful_riverbank', 'lakeside_walkway']);
const PETAL_TYPES = new Set(['flower_nursery', 'university_campus', 'garden_villa', 'eid_gah_field']);
const SMOKE_TYPES = new Set(['kitchen', 'cattle_shed', 'blacksmith_forge', 'winter_pitha_hearth', 'mud_stove_veranda', 'brick_kiln_rural']);
const SNOW_TYPES = new Set(['snow_cabin']);

function drawParticles(spec, c, w) {
  const override = c?.particles ?? spec.particles;
  if (override === false) return '';
  const T = c?.T ?? 0, t = spec.time ?? 'day', tp = spec.type ?? '';
  let list = Array.isArray(override) ? override : null;
  if (!list) {
    list = [];
    if ((t === 'morning' || t === 'golden') && spec.weather !== 'rain') list.push('dust');
    if (!spec.indoor && LEAF_TYPES.has(tp) && (t === 'golden' || t === 'dusk' || t === 'day')) list.push('leaves');
    if (!spec.indoor && PETAL_TYPES.has(tp)) list.push('petals');
    if (SMOKE_TYPES.has(tp)) list.push('smoke');
    if (!spec.indoor && SNOW_TYPES.has(tp)) list.push('snow');
    if ((tp === 'blacksmith_forge' || tp === 'winter_pitha_hearth' || tp === 'cattle_shed') && (t === 'night' || t === 'dusk')) list.push('embers');
    if (t === 'night' && !spec.indoor && FIREFLY_TYPES.has(tp)) list.push('fireflies');
  }
  let s = '';
  if (list.includes('dust')) {
    const cnt = w > W ? 22 : 13;
    for (let i = 0; i < cnt; i++) {
      const dx = ((i * 223 + T * (14 + (i % 4) * 5)) % (w + 100)) - 50;
      const dy = 180 + (i * 79) % 720 + Math.sin(T * 1.4 + i) * 22;
      s += `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="${2 + (i % 3) * 0.9}" fill="#fff6d0" opacity="${(0.25 + 0.28 * Math.abs(Math.sin(T + i))).toFixed(2)}"/>`;
    }
  }
  if (list.includes('leaves')) {
    const cnt = w > W ? 12 : 7;
    const cols = t === 'golden' ? ['#d89c3a', '#7da442', '#c86e34'] : ['#5d8e3c', '#74a84c', '#4a7a30'];
    for (let i = 0; i < cnt; i++) {
      const lx = ((i * 317 + T * (38 + (i % 3) * 14)) % (w + 120)) - 60;
      const ly = ((90 + i * 110 + T * (24 + (i % 2) * 10) + Math.sin(T * 2.2 + i) * 26) % 940);
      const rot = (T * 65 + i * 47) % 360;
      s += `<ellipse cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" rx="7" ry="3.2" fill="${cols[i % cols.length]}" opacity="0.72" transform="rotate(${rot.toFixed(0)} ${lx.toFixed(1)} ${ly.toFixed(1)})"/>`;
    }
  }
  if (list.includes('petals')) {
    const cnt = w > W ? 14 : 8;
    for (let i = 0; i < cnt; i++) {
      const px = ((i * 271 + T * (28 + (i % 3) * 10)) % (w + 100)) - 50;
      const py = ((60 + i * 95 + T * 22 + Math.cos(T * 2 + i) * 20) % 960);
      s += `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="6" ry="3.5" fill="${i % 2 ? '#f48fa8' : '#ffa65c'}" opacity="0.78" transform="rotate(${((T * 50 + i * 33) % 360).toFixed(0)} ${px.toFixed(1)} ${py.toFixed(1)})"/>`;
    }
  }
  if (list.includes('smoke') && (tp !== 'brick_kiln_rural' || Array.isArray(c?.smokePos))) {
    const SMOKE_ANCHORS = { mud_stove_veranda: [[700, 535]] };
    const anchors = Array.isArray(c?.smokePos) && c.smokePos.length ? c.smokePos : (SMOKE_ANCHORS[tp] ?? [[w * 0.45, 620]]);
    for (const [ax, ay] of anchors) s += smokePlume(ax, ay, T, { count: 6, height: 280, size: 26, spread: 24, drift: 42, col: '#dcd8cf', op: 0.46 });
  }
  if (list.includes('embers')) {
    for (let i = 0; i < 10; i++) {
      const ph = (T * 0.65 + i * 0.19) % 1;
      const ex = (w > W ? w * 0.48 : 880) + (i - 5) * 42 + Math.sin(T * 4 + i) * 16;
      const ey = 760 - ph * 380;
      s += `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="2.8" fill="${i % 2 ? '#ffaa38' : '#ffe878'}" opacity="${(0.85 * (1 - ph)).toFixed(2)}"/>`;
    }
  }
  if (list.includes('fireflies')) {
    for (let i = 0; i < (w > W ? 18 : 11); i++) {
      const fx = ((i * 217 + 90) % (w - 160)) + 80 + Math.sin(T * 1.4 + i * 2.1) * 28;
      const fy = 520 + (i * 47) % 340 + Math.cos(T * 1.8 + i * 1.3) * 18;
      const glow = 0.35 + 0.65 * Math.max(0, Math.sin(T * 2.6 + i * 1.9));
      s += `<circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="12" fill="#ffe985" opacity="${(0.28 * glow).toFixed(2)}" style="mix-blend-mode:screen"/>` +
           `<circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="3.2" fill="#fff8c8" opacity="${(0.88 * glow).toFixed(2)}"/>`;
    }
  }
  if (list.includes('snow')) {
    const cnt = w > W ? 36 : 22;
    for (let i = 0; i < cnt; i++) {
      const sx = ((i * 263 + T * (18 + (i % 4) * 7) + Math.sin(T * 1.8 + i) * 24) % (w + 100)) - 50;
      const sy = ((i * 89 + T * (62 + (i % 3) * 18)) % (H + 60)) - 30;
      s += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${(2.2 + (i % 3) * 1.4).toFixed(1)}" fill="#ffffff" opacity="${(0.55 + (i % 3) * 0.14).toFixed(2)}"/>`;
    }
  }
  if (list.includes('steam') || ['tea_stall', 'roadside_tea_stall', 'tong_tea_stall', 'modern_cafe', 'winter_pitha_hearth', 'mud_stove_veranda'].includes(tp)) {
    const anchors = Array.isArray(c?.steamPos) && c.steamPos.length ? c.steamPos : (tp === 'tong_tea_stall' ? [[1170, 498]] : [[w * 0.5, 620]]);
    for (const [ax, ay] of anchors) {
      for (let i = 0; i < 4; i++) {
        const ph = (T * 0.55 + i * 0.25) % 1;
        const sx = ax + Math.sin(T * 3 + i * 1.7) * 9;
        const sy = ay - ph * 82;
        s += `<path d="M ${sx.toFixed(1)} ${sy.toFixed(1)} q 7 -14 0 -28" stroke="#fbf9f4" stroke-width="${(3.2 - ph * 1.4).toFixed(1)}" fill="none" stroke-linecap="round" opacity="${(0.45 * (1 - ph)).toFixed(2)}"/>`;
      }
    }
  }
  return s;
}
function midParallax(svg, k, c, depth = 0.22) {
  if (!c || c.cx == null) return svg;
  const bw = k?.bw ?? W;
  const dx = Math.max(-240, Math.min(240, -(c.cx - bw / 2) * depth));
  return g(svg, `translate(${dx.toFixed(1)} 0)`);
}
const REFLECT_TYPES = {
  river: { op: 0.22, water: true }, pond: { op: 0.22, water: true }, ferry_ghat: { op: 0.2, water: true },
  rainy_pond_lotus: { op: 0.24, water: true }, fish_farming_ghat: { op: 0.22, water: true }, gher_embankment: { op: 0.2, water: true },
  pond_ghat: { op: 0.22, water: true }, lakeside_walkway: { op: 0.2, water: true }, sea_beach: { op: 0.24, water: true },
  rainy_city_street: { op: 0.18, water: true },
  modern_living_room: { op: 0.12, water: false }, patra_dekha_drawing_room: { op: 0.11, water: false }, office_lobby: { op: 0.14, water: false },
  modern_cafe: { op: 0.11, water: false }, fine_dining: { op: 0.13, water: false },
  modern_pharmacy: { op: 0.12, water: false }, airport_terminal: { op: 0.15, water: false },
};

// ---------------------------------------------------------------- weather / time overlays (inside camera)
function overlay(spec, c, w = W) {
  const ctx = ctxNow(c), T = ctx.T ?? 0;
  let s = '';
  const t = spec.time ?? 'day';
  if (t === 'dusk') s += `<rect width="${w}" height="${H}" fill="#3a3560" opacity=".18" style="mix-blend-mode:multiply"/><rect width="${w}" height="${H}" fill="#f2a47a" opacity=".06" style="mix-blend-mode:screen"/>`;
  if (t === 'night' && !spec.indoor) s += LT.darkFX(0.62, w, H, { tint: '#16244a', uid }) + `<rect width="${w}" height="${H}" fill="#6aa6e8" opacity=".05" style="mix-blend-mode:screen"/>`;
  if (t === 'golden') s += `<rect width="${w}" height="${H}" fill="#e69e48" opacity=".12" style="mix-blend-mode:multiply"/><rect width="${w}" height="${H}" fill="#ffe49a" opacity=".09" style="mix-blend-mode:screen"/>`;
  s += drawParticles(spec, ctx, w);
  if (spec.weather === 'rain') {
    s += `<rect width="${w}" height="${H}" fill="#2b3f54" opacity=".20" style="mix-blend-mode:multiply"/>`;
    const r = rng(5); let d = '';
    for (let i = 0; i < 160; i++) { const x = (r() * (w + 200) + T * 900 * (0.8 + r() * 0.4)) % (w + 200) - 100, y = (r() * H + T * 1400) % H; d += `M ${x.toFixed(0)} ${y.toFixed(0)} l -10 34 `; }
    s += `<path d="${d}" stroke="#dfe8f0" stroke-width="2" opacity=".55" fill="none"/>`;
    if (!spec.indoor) {
      for (let i = 0; i < 16; i++) {
        const ph = (T * 2.8 + i * 0.37) % 1, rx = (i * 239 + 110) % (w - 140) + 70, ry = 830 + (i * 53) % 210;
        s += ell(rx, ry, 6 + ph * 22, 2 + ph * 5, 'none', { stroke: '#e8f4fa', sw: 1.8, op: +(0.5 * (1 - ph)).toFixed(2) });
      }
    }
  }
  if (spec.weather === 'fog') {
    // Ground-band feathered fog ONLY (keeps sky, eyes, and faces crisp — never a flat grey wash!)
    s += LT.groundFogBand(w, H, T, { nt: isNight(spec), topY: Math.round(H * 0.72), op: isNight(spec) ? 0.30 : 0.40, uid });
  }
  // gentle edge framing vignette (contrast-safe, lighter on top of gradeFX/darkFX)
  const vg = uid('vg');
  const vOp = t === 'night' || t === 'dusk' ? 0.24 : 0.14;
  s += `<defs><radialGradient id="${vg}" cx=".5" cy=".48" r=".72"><stop offset=".58" stop-color="#1d140e" stop-opacity="0"/><stop offset="1" stop-color="#1d140e" stop-opacity="${vOp}"/></radialGradient></defs>`;
  s += `<rect width="${w}" height="${H}" fill="url(#${vg})"/>`;
  return s;
}

// ---------------------------------------------------------------- location builders
const B = {};
B.village_home = (sp) => ({ draw: (c) => {
  const T = c?.T ?? c?.t ?? 0, nt = isNight(sp), sw = Math.sin(T * 1.9) * 5;
  let s = sky(sp.time, W, 640, c) + ground(640, '#cfa96e', '#b68c52');
  // Distant lush tree belt (parallax depth)
  let mid = rect(-120, 520, W + 240, 125, nt ? '#253d24' : '#659445', { stroke: 'none', op: 0.92 });
  mid += L.coconut(180, 560, 320, 0.95, 16 + sw * 0.6) + L.coconut(1740, 560, 340, 1.0, -18 + sw * 0.6);
  s += midParallax(mid, { bw: W }, c, 0.16);
  // Detailed mud & thatch/tin home + shaded veranda + bamboo fence + haystack + courtyard greenery
  s += L.mudHouse(920, 650, 0.95, sp.house);
  s += rect(1480, 600, 360, 12, '#9a753e', { sw: 1.8 }) + rect(1480, 635, 360, 12, '#9a753e', { sw: 1.8 });
  for (let x = 1490; x <= 1830; x += 48) s += rect(x, 565, 11, 105, '#b68e54', { sw: 1.6 });
  s += P.haystack(1660, 660, 0.95) + P.banana(120, 645, 0.95) + P.tree(1840, 660, 0.85, nt ? '#244225' : '#4d8236');
  s += g(P.tree(-80, 710, 0.72, '#517a36') + P.tree(2000, 710, 0.74, '#517a36'), `translate(${(sw * 0.5).toFixed(1)} 0)`);
  if (nt) s += circ(920, 520, 14, '#ffe280', { stroke: 'none', op: 0.85 });
  return s + extras(sp.extras, c, { y: 760, xs: [1300, 260, 1600, 480], s: 0.9 });
}, floor: 965, sc: 1.5, slots: [820, 1080, 600, 1300] });
B.tin_house = (sp) => ({ draw: (c) => {
  const T = c?.T ?? c?.t ?? 0, nt = isNight(sp), sw = Math.sin(T * 1.8) * 5;
  let s = sky(sp.time, W, 640, c) + ground(640, '#cbb082', '#ae8f5e');
  let mid = rect(-120, 525, W + 240, 120, nt ? '#243c24' : '#5e8c42', { stroke: 'none' });
  mid += L.coconut(110, 565, 350, 1.0, 18 + sw * 0.5) + L.coconut(1810, 565, 350, 1.0, -20 + sw * 0.5);
  s += midParallax(mid, { bw: W }, c, 0.16);
  s += L.tinHouse(960, 660, 1.0, sp.sign ?? '');
  s += P.banana(210, 660, 0.95) + P.banana(1710, 660, 0.95);
  if (nt) s += circ(960, 470, 15, '#ffe280', { stroke: 'none', op: 0.85 });
  return s + extras(sp.extras, c, { y: 760, xs: [1500, 300, 1700, 520], s: 0.9 });
}, floor: 965, sc: 1.5, slots: [820, 1080, 600, 1300] });
B.courtyard = (sp) => ({ draw: (c) => {
  const T = c?.T ?? c?.t ?? 0, nt = isNight(sp), sw = Math.sin(T * 2.2) * 6;
  let s = sky(sp.time, W, 640, c) + lg('cyW', nt ? '#61432d' : '#d49a62', nt ? '#493120' : '#b87a45');
  s += rect(-5, 165, W + 10, 475, 'url(#cyW)', { sw: 2 });
  // Roof overhang & shaded eaves + wooden pillars + mud plinth
  s += path('M -20 120 L 1940 120 L 1940 175 L -20 175 Z', '#c9a148', { sw: 2.2 }) + rect(-5, 175, W + 10, 18, '#2b211b', { stroke: 'none', op: 0.18 });
  for (const px of [180, 640, 1280, 1740]) s += rect(px, 175, 22, 465, '#7a4d2c', { sw: 1.8 });
  s += door(860, 260, 200, 380, '#3f8ea2') + rect(120, 600, 1680, 40, '#9e6d43', { sw: 2 });
  s += ground(640, '#cfb280', '#b59460');
  s += P.tube_well(1520, 860, 1) + g(P.clothesline(420, 720, 1), `rotate(${(sw * 0.2).toFixed(2)} 420 580)`);
  // Courtyard detail (background only: door, floor and character slots are unchanged)
  s += rect(1330, 470, 200, 14, '#6d4a2a', { sw: 1.6 }) + rect(1338, 484, 184, 110, '#5b3b22', { stroke: 'none', op: 0.25 });   // low bamboo fence rail behind the right side
  for (let x = 1340; x <= 1510; x += 22) s += rect(x, 484, 8, 110, '#8ea55a', { sw: 1.2 });
  s += rect(250, 690, 170, 62, '#c3714d', { sw: 2 }) + rect(246, 684, 178, 12, '#a85a3a', { sw: 1.6 });    // tulsi mancha (brick plinth)
  s += path('M 335 684 Q 312 600 335 548 Q 358 600 335 684 Z', '#3f8a4d', { sw: 1.6 }) + path('M 335 626 Q 292 596 282 556 Q 322 580 335 626 Z', '#4f9a58', { sw: 1.4 }) + path('M 335 626 Q 378 596 388 556 Q 348 580 335 626 Z', '#4f9a58', { sw: 1.4 });
  for (let i = 0; i < 10; i++) { const x = (i * 197 + T * 22) % (W + 60) - 30, y = 180 + ((i * 73) % 520); s += circ(x, y, 1.8 + (i % 3), '#fff6dc', { stroke: 'none', op: nt ? 0.25 : 0.55 }); }   // drifting dust, moves with time
  if (nt) s += indoorNight(W, [[960, 260, 460, '#ffd480', 0.45]]);
  return s + extras(sp.extras, c, { y: 790, xs: [1250, 300, 1650, 650], s: 0.9 });
}, floor: 970, sc: 1.55, slots: [800, 1100, 560, 1340] });
// drifting dust in the air of an indoor scene (moves with time, a few motes only)
const dustMotes = (c, day) => { const T = c?.T ?? c?.t ?? 0; let s = ''; for (let i = 0; i < 14; i++) { const x = 1150 + ((i * 131 + T * 18) % 520), y = 230 + ((i * 97) % 560); s += circ(x, y, 2 + (i % 3) * 0.6, '#fff8e0', { stroke: 'none', op: day ? 0.6 : 0.3 }); } return s; };
B.room = (sp) => ({ draw: (c) => S.room({ night: sp.time === 'night', clock: sp.clock ?? (sp.time === 'night' ? [23, 0] : [9, 15]), doorOpen: sp.doorOpen ?? 1, lantern: sp.lantern ?? true }) + dustMotes(c, sp.time !== 'night') + extras(sp.extras, c, { y: 860, xs: [1000, 1400], s: 0.9 }), post: () => sp.time === 'night' ? (sp.lantern === false ? `<rect width="1920" height="1080" fill="#070a14" opacity="0.72" style="mix-blend-mode:multiply"/>` : S.nightTint(sp.darkness ?? 1, sp.lx ?? 1250, sp.ly ?? 640)) : '', floor: 1000, sc: 1.6, slots: [700, 1050, 1350, 420], indoor: true });
B.north_room = (sp) => ({
  draw: (c) => {
    const lit = sp.lantern !== false;
    const flick = lit ? (0.85 + 0.15 * Math.sin(c.T * 11)) : 0;
    let s = `<defs><linearGradient id="nrWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4e463e"/><stop offset="1" stop-color="#332c26"/></linearGradient>
    <linearGradient id="nrFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c322b"/><stop offset="1" stop-color="#241e1a"/></linearGradient></defs>`;
    s += `<rect width="1920" height="1080" fill="url(#nrWall)"/>`;
    // damp wall patches & cracks
    s += `<ellipse cx="420" cy="240" rx="90" ry="45" fill="#2a241f" opacity="0.5"/>
    <ellipse cx="1360" cy="520" rx="110" ry="50" fill="#2a241f" opacity="0.45"/>
    <path d="M 880 120 l 16 45 l -12 35 l 20 55 M 1480 180 l -14 40 l 10 30" fill="none" stroke="#1e1915" stroke-width="2.2" opacity="0.6"/>`;
    // barred night window with eerie moonlight
    s += `<rect x="800" y="150" width="250" height="220" fill="#13192e" stroke="#2a1d15" stroke-width="3.2"/>
    <circle cx="980" cy="215" r="24" fill="#d8e2ff" opacity="0.75"/>
    <path d="M 800 150 L 1050 150 L 1300 1080 L 720 1080 Z" fill="#8ea8e6" opacity="0.09"/>`;
    for (let i = 1; i < 4; i++) s += `<rect x="${800 + i * 62 - 4}" y="150" width="8" height="220" fill="#3a281c" stroke="#1b1410" stroke-width="1.6"/>`;
    // wall clock (11:30 or 12:00)
    const clk = sp.clock ?? [12, 0];
    s += S.wallClock(1250, 220, 58, clk[0], clk[1]);
    // floor
    s += `<rect x="-5" y="800" width="1930" height="290" fill="url(#nrFloor)" stroke="#1b1410" stroke-width="3"/>`;
    // old wooden almirah on the left (for Khoka to hide behind)
    s += `<g>
      <rect x="240" y="340" width="270" height="490" rx="6" fill="#4f3320" stroke="#1b1410" stroke-width="3.2"/>
      <rect x="260" y="365" width="110" height="415" fill="#5e3e27" stroke="#1b1410" stroke-width="2"/>
      <rect x="380" y="365" width="110" height="415" fill="#5e3e27" stroke="#1b1410" stroke-width="2"/>
      <circle cx="360" cy="570" r="6" fill="#9c7128" stroke="#1b1410" stroke-width="1.6"/>
      <circle cx="390" cy="570" r="6" fill="#9c7128" stroke="#1b1410" stroke-width="1.6"/>
    </g>`;
    // door on the right
    s += S.door(1560, 330, 240, 470, { open: sp.doorOpen ?? 0.15, inside: '#0b0908' });
    // wooden table in center-right + brass plate & lantern
    s += `<rect x="1080" y="690" width="280" height="20" fill="#593a24" stroke="#1b1410" stroke-width="2.8"/>
    <rect x="1100" y="710" width="18" height="105" fill="#422a19" stroke="#1b1410" stroke-width="2.2"/>
    <rect x="1320" y="710" width="18" height="105" fill="#422a19" stroke="#1b1410" stroke-width="2.2"/>`;
    if (lit) s += S.lantern(1290, 690, 1.15, true, flick);
    if (sp.plate !== false) {
      s += `<ellipse cx="1165" cy="688" rx="46" ry="12" fill="#d9ab50" stroke="#1b1410" stroke-width="2.4"/>`;
      if (sp.roti !== false) s += `<ellipse cx="1165" cy="684" rx="24" ry="7" fill="#e8c688" stroke="#1b1410" stroke-width="1.8"/>`;
      if (sp.scratch) s += `<path d="M 1142 683 L 1185 693 M 1150 680 L 1192 690 M 1138 687 L 1178 695" stroke="#2a0f0f" stroke-width="2.4"/>`;
    }
    return s;
  },
  post: () => sp.time === 'morning' ? '' : (sp.lantern === false ? `<rect width="1920" height="1080" fill="#090d1c" opacity="0.65" style="mix-blend-mode:multiply"/>` : S.nightTint(1.15, 1290, 650)),
  floor: 1000, sc: 1.6, slots: [680, 1020, 1380, 420], indoor: true
});
B.kitchen = (sp) => ({ draw: (c) => {
  const T = c?.T ?? c?.t ?? 0, nt = isNight(sp);
  let s = roomShell(W, sp.wall ?? '#c69362', '#9e6b3f', '#926b48', '#6f4e32', 810);
  // Woven bamboo upper gable & wooden ceiling rafters
  s += rect(-10, 0, W + 20, 125, '#8c6138', { sw: 2 });
  for (let x = 20; x < W; x += 44) s += line(x, 0, x + 22, 125, { stroke: '#634124', sw: 2, op: 0.45 });
  for (const rx of [220, 680, 1140, 1600]) s += rect(rx, 0, 26, 132, '#5c3b20', { sw: 2 });
  // Bamboo-barred window looking out to green banana leaves + daylight shaft
  s += rect(110, 165, 290, 220, nt ? '#141c30' : '#9ad4f5', { sw: 3, rx: 4 });
  if (!nt) s += path('M 110 385 Q 190 295 290 340 L 290 385 Z', '#4d8a3a', { stroke: 'none' }) + path('M 230 385 Q 320 265 400 325 L 400 385 Z', '#63a348', { stroke: 'none' });
  for (let i = 1; i < 4; i++) s += rect(110 + i * 72 - 4, 165, 8, 220, '#6e4526', { sw: 1.4 });
  if (!nt) s += `<polygon points="110,165 400,165 760,860 180,860" fill="#fff6d6" opacity="0.10" style="mix-blend-mode:screen"/>`;
  // Hanging hand-fan (hatpakha) & shika rope basket on left wall
  s += circ(510, 275, 42, '#e3be68', { sw: 2 }) + line(510, 275, 510, 355, { stroke: '#6e4526', sw: 5 });
  s += line(590, 125, 570, 250, { stroke: '#8c6e4a', sw: 2 }) + line(590, 125, 610, 250, { stroke: '#8c6e4a', sw: 2 }) + ell(590, 262, 34, 18, '#b55635', { sw: 2 });
  // Right wall bamboo & wooden racks with earthen jars, spice tins & brass plates (kansa)
  s += rect(1220, 210, 560, 16, '#6a4428', { sw: 2 }) + rect(1220, 390, 560, 16, '#6a4428', { sw: 2 });
  s += [[1270, 210], [1370, 210], [1485, 210], [1600, 210], [1705, 210], [1285, 390], [1425, 390], [1560, 390], [1690, 390]].map(([x, y], i) =>
    i % 3 === 0 ? path(`M ${x - 28} ${y} Q ${x - 32} ${y - 54} ${x} ${y - 58} Q ${x + 32} ${y - 54} ${x + 28} ${y} Z`, '#b3663a', { sw: 2 })
    : i % 3 === 1 ? rect(x - 24, y - 46, 48, 46, ['#c89b3c', '#8fa3ad', '#d47448'][i % 3], { sw: 2, rx: 5 })
    : ell(x, y - 10, 32, 10, '#d9ab50', { sw: 1.8 })
  ).join('');
  // Earthen water pitcher (matir kolosh) + brass lota on floor right
  s += ell(1650, 775, 48, 56, '#a85634', { sw: 2.2 }) + ell(1650, 720, 24, 9, '#8c4224', { sw: 2 }) + ell(1735, 800, 24, 24, '#d4a348', { sw: 2 });
  // Double clay stove (matir chula) with glowing fire, firewood & steaming earthen hari
  const fl = 0.85 + 0.15 * Math.sin(T * 17) * Math.sin(T * 5);
  s += `<circle cx="780" cy="825" r="${240 * fl}" fill="url(#glow)" opacity=".88"/>`;
  s += path('M 610 865 L 625 755 Q 780 715 945 755 L 960 865 Z', '#b57f52', { sw: 2.4 });
  s += path('M 710 865 Q 755 800 800 865 Z', '#2a1408', { sw: 2 }) + path(`M 726 860 Q ${740 + 6 * fl} ${812 - 12 * fl} 755 830 Q ${770 - 4 * fl} ${804 - 14 * fl} 784 860 Z`, '#ff8826', { stroke: 'none' });
  s += line(755, 855, 845, 875, { stroke: '#6e4526', sw: 7 }) + line(745, 862, 825, 882, { stroke: '#54331a', sw: 6 });
  s += path('M 675 755 Q 675 675 755 670 Q 835 675 835 755 Z', '#383432', { sw: 2.4 }) + ell(755, 675, 72, 12, '#4f4a48', { sw: 2 });
  s += path('M 845 755 Q 848 705 895 702 Q 942 705 945 755 Z', '#b85c38', { sw: 2.2 }) + ell(895, 704, 42, 8, '#9c4828', { sw: 1.8 });
  s += [0, 1, 2].map(k => path(`M ${735 + k * 20} 655 q 10 -22 0 -44`, 'none', { stroke: '#f4f0e8', sw: 2.6, op: (0.45 + 0.25 * Math.sin(T * 3 + k)).toFixed(2) })).join('');
  // Woven sitting mat (piri), shil-pata (grinding stone), bamboo vegetable basket & stacked firewood
  s += rect(455, 845, 130, 18, '#c79b52', { sw: 1.8, rx: 3 }) + ell(1060, 865, 58, 18, '#7c7e80', { sw: 2 }) + ell(1060, 852, 26, 11, '#5d6062', { sw: 1.8 });
  s += path('M 230 855 L 250 785 L 365 785 L 385 855 Z', '#c49652', { sw: 2 }) + circ(285, 782, 22, '#e08632', { sw: 1.8 }) + ell(330, 784, 24, 14, '#4e8c3a', { sw: 1.8 });
  s += [0, 1, 2, 3, 4].map(k => rect(1170 + k * 9, 832 - k * 14, 155, 13, '#8a5a32', { sw: 1.8, rx: 5 })).join('');
  if (nt) s += indoorNight(W, [[755, 820, 480, '#ff9838', 0.58], [250, 260, 320, '#6280b5', 0.22]]);
  return s + extras(sp.extras, c, { y: 900, xs: [1500, 300], s: 0.9 });
}, floor: 1010, sc: 1.6, slots: [480, 1300, 1600, 250], indoor: true });
B.classroom = (sp) => ({ draw: (c) => { let s = S.examHall(c.T).replace('নিয়োগ পরীক্ষা', sp.board ?? 'বাংলা').replace('সময়: ২ ঘণ্টা  ·  পূর্ণমান: ১০০', sp.board2 ?? 'আজকের পড়া'); return s; }, floor: 1060, sc: 1.3, slots: [960, 1300, 620, 1560], indoor: true, classroom: true });
B.exam_hall = (sp) => ({ draw: (c) => S.examHall(c.T), floor: 1060, sc: 1.12, slots: [960, 560, 1360], indoor: true, classroom: true });
B.office = (sp) => ({ draw: (c) => S.office() + P.ceiling_fan(960, 62, 1.05) + P.wall_clock_tick(1830, 200, 0.85) + P.monitor_code(1320, 650, 0.82), floor: 1000, sc: 1.6, slots: [700, 1150, 1450], indoor: true, desk: true });
B.corridor = (sp) => ({ draw: () => S.corridor({ clock: [11, 0] }).replace('ইন্টারভিউ কক্ষ', sp.sign ?? 'অফিস'), floor: 960, sc: 1.4, slots: [700, 1050, 400, 1300], indoor: true });
B.hospital = (sp) => ({ draw: () => L.sceneHospital().replace('প্রসূতি বিভাগ', sp.sign ?? 'হাসপাতাল'), floor: 960, sc: 1.4, slots: [820, 1100, 560, 1350], indoor: true });
B.field = (sp) => ({ draw: (c) => L.sceneField() + extras(sp.extras, c, { y: 820, xs: [1400, 300, 1650], s: 0.9 }), floor: 960, sc: 1.4, slots: [820, 1100, 560, 1350] });
B.desert = (sp) => ({ draw: () => L.sceneDesert(), floor: 960, sc: 1.4, slots: [800, 1120, 560, 1380] });
B.alley = (sp) => ({ draw: (c) => S.alley(c.T), floor: 1000, sc: 1.5, slots: [1180, 900, 700] });
B.road = (sp) => ({ draw: (c) => S.road({ dusk: ['dusk', 'night'].includes(sp.time) }) + extras(sp.extras, c, { y: 820, xs: [2600, 1300, 3200], s: 0.9 }), floor: 1010, sc: 1.3, slots: [1900, 2150, 1650, 2400], bw: 3840, walk: true });
B.market = (sp) => ({ draw: (c) => { let s = sky(sp.time) + ground(700, '#b59a74', '#c9b08a'); const cols = [['#c0392b', '#f4efe3'], ['#2f6b8a', '#f4efe3'], ['#3b7a5a', '#e9c24c'], ['#e0703a', '#f4efe3']];
  for (let i = 0; i < 4; i++) { const x = 40 + i * 470; s += rect(x, 380, 420, 320, '#8a6a4a', { sw: 3 }) + rect(x + 20, 520, 380, 180, '#6a4a30', { sw: 2.6 });
    for (let k = 0; k < 7; k++) s += path(`M ${x - 20 + k * 66} 380 L ${x + 46 + k * 66} 380 L ${x + 40 + k * 66} 330 L ${x - 14 + k * 66} 330 Z`, cols[i][k % 2], { sw: 2.2 });
    const vc = [['#d0342c', '#e0703a', '#3b7a5a'], ['#e9c24c', '#7a4c8a', '#3b7a5a'], ['#e0703a', '#c0392b', '#f4efe3'], ['#3b7a5a', '#e9c24c', '#d0342c']][i];
    for (let k = 0; k < 14; k++) s += circ(x + 50 + (k % 7) * 52, 500 - Math.floor(k / 7) * 26, 16, vc[k % 3], { sw: 2 });
    s += rect(x + 140, 400, 140, 40, '#fbf8f0', { sw: 2, rx: 4 }) + text(x + 210, 430, ['সবজি', 'মুদি', 'ফল', 'মাছ'][i], { size: 26 }); }
  return s + extras(sp.extras, c, { y: 800, xs: [300, 1650], s: 0.9 }); }, floor: 990, sc: 1.45, slots: [820, 1100, 560, 1360] });
B.tea_stall = (sp) => ({ draw: (c) => { let s = sky(sp.time) + ground(680) + P.tree(200, 690, 1.1) + P.tree(1780, 690, 1.0);
  s += rect(560, 300, 800, 380, '#8a6a4a', { sw: 3 }) + path('M 520 300 L 1400 300 L 1360 240 L 560 240 Z', '#7e8fa8', { sw: 3 }) + rect(600, 420, 720, 160, '#4a3424', { sw: 2.6 }) + rect(560, 580, 800, 100, '#a07850', { sw: 3 });
  s += rect(800, 254, 320, 44, '#f4efe3', { sw: 2.4, rx: 4 }) + text(960, 288, sp.sign ?? 'চায়ের দোকান', { size: 30 });
  for (let k = 0; k < 6; k++) s += rect(640 + k * 46, 470, 36, 52, '#f4e2b0', { sw: 2, rx: 6, op: 0.95 }) + circ(658 + k * 46, 500, 10, ['#d0342c', '#e9c24c', '#3b7a5a'][k % 3], { stroke: 'none' });
  s += path('M 1110 560 L 1120 500 Q 1160 480 1200 500 L 1210 560 Z', '#9aa3a8', { sw: 2.6 }) + path('M 1200 510 L 1240 490', 'none', { sw: 4 }) + [0, 1].map(k => path(`M ${1150 + k * 20} 470 q 10 -20 0 -40`, 'none', { stroke: '#f4f4f4', sw: 3, op: 0.6 })).join('');
  s += P.bench(960, 860, 1.4) + g(line(0, -140, 0, -90, { sw: 2 }) + circ(0, -84, 11, isNight(sp) || sp.time === 'dusk' ? '#ffe280' : '#f4efe3', { sw: 2 }), `translate(960 440) rotate(${(Math.sin(c.T * 2.1) * 4).toFixed(2)} 0 -140)`) + extras(sp.extras, c, { y: 780, xs: [1600, 300], s: 0.9 }); return s; }, floor: 990, sc: 1.45, slots: [700, 1220, 960, 450] });
B.river = (sp) => ({ draw: (c) => { let s = sky(sp.time, W, 560);
  let bank = path('M -220 520 Q 300 480 600 510 Q 1000 470 1400 505 Q 1700 480 2140 500 L 2140 560 L -220 560 Z', '#5f8a3e', { sw: 2.6 });
  for (let i = 0; i < 7; i++) bank += L.coconut(150 + i * 280, 520, 160, 0.55, i % 2 ? 8 : -8);
  s += midParallax(bank, { bw: W }, c, 0.16);
  s += rect(-5, 556, W + 10, 230, sp.time === 'night' ? '#1e2c44' : '#6f9fb8', { sw: 2.6 });
  for (let i = 0; i < 26; i++) { const x = (i * 157 + c.T * 30) % (W + 100) - 50, y = 590 + (i * 37) % 180; s += path(`M ${x} ${y} q 20 -6 40 0`, 'none', { stroke: '#d9eef6', sw: 2.4, op: 0.7 }); }
  s += g(P.boat(0, 0, 1), `translate(${1300 + Math.sin(c.T * 0.5) * 20} ${700 + Math.sin(c.T * 1.6) * 4}) rotate(${(Math.sin(c.T * 1.4) * 1.5).toFixed(2)})`);
  s += path('M -5 780 L 1925 760 L 1925 1085 L -5 1085 Z', '#c9b08a', { sw: 3 }) + [0, 1, 2].map(k => rect(300 + k * 30, 760 + k * 22, 360 - k * 60, 22, '#a8a090', { sw: 2 })).join('');
  return s + extras(sp.extras, c, { y: 860, xs: [1650, 150], s: 0.85 }); }, floor: 1000, sc: 1.45, slots: [820, 1100, 560, 1360] });
B.pond = (sp) => ({ draw: (c) => { let s = sky(sp.time) + ground(600, '#6f9a4d', '#7faa5a');
  let palms = ''; for (let i = 0; i < 6; i++) palms += L.coconut(120 + i * 340, 610, 230, 0.7, i % 2 ? 10 : -10);
  s += midParallax(palms, { bw: W }, c, 0.18);
  s += ell(960, 760, 700, 140, sp.time === 'night' ? '#1e2c44' : '#5f93ad', { sw: 3 }); for (let i = 0; i < 14; i++) s += path(`M ${500 + (i * 71) % 900} ${700 + (i * 23) % 110} q 18 -5 36 0`, 'none', { stroke: '#d9eef6', sw: 2.2, op: 0.7 });
  s += P.floating_lotus(720, 745, 1.0) + P.floating_lotus(1180, 785, 0.88) + P.butterfly_orbit(420, 620, 0.95);
  s += [0, 1, 2].map(k => rect(860 + k * 10, 880 - k * 20, 200 - k * 20, 22, '#a8a090', { sw: 2 })).join('') + rect(-5, 900, W + 10, 190, '#6f9a4d', { sw: 3 });
  return s + extras(sp.extras, c, { y: 760, xs: [700, 1200], s: 0.8 }); }, floor: 1010, sc: 1.45, slots: [560, 1360, 820, 1100] });
B.city_street = (sp) => ({ draw: (c) => { const w = 3840; let s = sky(sp.time, w);
  let skyline = ''; for (let x = -120; x < w + 200; x += 210) { const bh = 300 + ((x * 17) % 240); skyline += rect(x, 760 - bh, 180, bh, sp.time === 'night' ? '#242b3d' : '#8a99a8', { sw: 0, stroke: 'none', op: 0.48 }); }
  s += midParallax(skyline, { bw: w }, c, 0.28) + ground(760, '#8a8a86', '#9a9a94', w);
  const r = rng(12); for (let i = 0; i < 14; i++) { const x = i * 280, h = 360 + r() * 260, col = ['#c9b79c', '#b8a48a', '#a7b4bf', '#cfa98a', '#9aa98a'][i % 5]; s += rect(x, 760 - h, 260, h, col, { sw: 3 }); for (let yy = 760 - h + 30; yy < 700; yy += 70) for (let xx = x + 24; xx < x + 230; xx += 60) s += rect(xx, yy, 34, 40, sp.time === 'night' ? (r() > 0.5 ? '#f3d27a' : '#2a3040') : '#5f7f99', { sw: 2 }); s += rect(x + 30, 700, 200, 40, ['#c0392b', '#2f6b8a', '#3b7a5a', '#e0703a'][i % 4], { sw: 2 }); }
  s += rect(-5, 820, w + 10, 140, '#5a5a5a', { sw: 2.6 }); for (let x = 0; x < w; x += 220) s += rect(x + 40, 884, 120, 8, '#f4efe3', { sw: 0, stroke: 'none' });
  const carX = ((c.T * 240 + 400) % (w + 600)) - 300;
  const mothFX = (sp.time === 'night' || sp.time === 'dusk') ? P.street_lamp_moths(1500, 390, 1) + P.street_lamp_moths(2700, 390, 1) : '';
  s += P.car(carX, 865, 0.95, '#3b7a5a', c.T * 5, sp.time === 'night' || sp.time === 'dusk') + P.rickshaw(900 + (c.T * 40) % 800, 905, 1) + P.traffic_signal(1340, 680, 0.9) + P.lamp_post(1500, 820) + P.lamp_post(2700, 820) + mothFX;
  return s; }, floor: 1040, sc: 1.4, slots: [1900, 2150, 1650, 2400], bw: 3840, walk: true });
B.mosque = (sp) => ({ draw: (c) => { let s = sky(sp.time) + ground(680) + rect(-5, 560, W + 10, 120, '#6f9a4d', { sw: 3 });
  s += rect(560, 330, 800, 350, '#f1f0ea', { sw: 3 }) + path('M 760 330 Q 760 160 960 140 Q 1160 160 1160 330 Z', '#f6f6f2', { sw: 3 }) + circ(960, 130, 10, '#e3b23c', { sw: 2 }) + path('M 600 330 Q 600 250 680 240 Q 760 250 760 330 Z M 1160 330 Q 1160 250 1240 240 Q 1320 250 1320 330 Z', '#f6f6f2', { sw: 3 });
  for (let i = 0; i < 5; i++) s += path(`M ${620 + i * 150} 680 L ${620 + i * 150} 520 Q ${670 + i * 150} 440 ${720 + i * 150} 520 L ${720 + i * 150} 680 Z`, '#3b7a5a', { sw: 2.6 });
  s += rect(1440, 180, 50, 500, '#f1f0ea', { sw: 3 }) + path('M 1430 180 Q 1465 100 1500 180 Z', '#3b7a5a', { sw: 2.6 });
  return s + extras(sp.extras, c, { y: 780, xs: [300, 1700], s: 0.9 }); }, floor: 980, sc: 1.45, slots: [820, 1100, 560, 1360] });
B.school = (sp) => ({ draw: (c) => { let s = sky(sp.time) + ground(700, '#7faa5a', '#8cb866'); s += rect(360, 280, 1200, 420, '#b5543c', { sw: 3 }) + rect(340, 250, 1240, 40, '#8a3a2a', { sw: 3 });
  for (let i = 0; i < 6; i++) s += rect(420 + i * 190, 360, 110, 130, '#3a4a5a', { sw: 2.6 }) + rect(420 + i * 190, 540, 110, 160, i === 3 ? '#3f8ea2' : '#3a4a5a', { sw: 2.6 });
  s += rect(760, 290, 400, 54, '#f4efe3', { sw: 2.4, rx: 4 }) + text(960, 328, sp.sign ?? 'সরকারি প্রাথমিক বিদ্যালয়', { size: 28 });
  s += P.flag_wave(1720, 700, 1.0);
  return s + extras(sp.extras, c, { y: 800, xs: [200, 1800], s: 0.9 }); }, floor: 990, sc: 1.45, slots: [820, 1100, 560, 1360] });
B.bamboo_grove = (sp) => ({ draw: (c) => { let s = sky(sp.time) + ground(720, '#7a8a4a', '#8a9a55'); const r = rng(4);
  for (let i = 0; i < 26; i++) { const x = r() * W, sw = 14 + r() * 8, cl = ['#7a9a45', '#6a8a3a', '#8aaa55'][i % 3]; s += rect(x, -10, sw, 740, cl, { sw: 2 }); for (let y = 60; y < 720; y += 90) s += line(x, y, x + sw, y, { sw: 2 }); }
  for (let i = 0; i < 40; i++) s += ell((i * 137) % W, 40 + (i * 53) % 220, 90, 34, ['#6f9a45', '#5f8a3a', '#82aa55'][i % 3], { sw: 2, tf: `rotate(${(i * 29) % 40 - 20} ${(i * 137) % W} ${40 + (i * 53) % 220})` });
  return s + extras(sp.extras, c, { y: 820, xs: [300, 1650], s: 0.9 }); }, floor: 990, sc: 1.45, slots: [820, 1100, 560, 1360] });
B.plain = (sp) => ({ draw: () => `<rect width="${W}" height="${H}" fill="${sp.wall ?? '#eadfc6'}"/><rect y="800" width="${W}" height="280" fill="${sp.floor ?? '#d8c7a4'}"/><path d="M 0 800 H ${W}" stroke="#2b211b" stroke-width="2.4" opacity=".55"/>`, floor: 900, sc: 1.5, slots: [960, 700, 1220, 500, 1420], indoor: true });
B.blank = (sp) => ({ draw: () => `<rect width="${W}" height="${H}" fill="${sp.wall ?? '#5c4434'}"/><circle cx="960" cy="560" r="760" fill="#8a6a4e" opacity=".55"/>`, floor: 1260, sc: 2.3, slots: [960, 700, 1220], indoor: true });
function door(x, y, w, h, c) {
  L.ANCHOR.add('door', { x: x + w / 2, y: y + h, w, h, col: c, leaves: 2 });
  let s = box(x - 12, y - 12, w + 24, h + 12, '#7b4d2f', { sw: 3, k: 0.5 }) + rect(x, y, w, h, c, { sw: 2.6 });
  const lw = w / 2, m = lw * 0.16, ph = h * 0.38;
  if (lw > 26) for (const lx of [x, x + lw]) for (const py of [y + h * 0.08, y + h * 0.54]) { // two sunk panels on each leaf
    const a = lx + m, b = lx + lw - m, d = py + ph;
    s += tone(`M ${a} ${py} H ${b} V ${d} H ${a} Z`, 0.1) + tone(`M ${a} ${py} H ${b} L ${b - 4} ${py + 4} H ${a + 4} V ${d - 4} L ${a} ${d} Z`, 0.24) + lit(`M ${b} ${py} V ${d} H ${a} L ${a + 4} ${d - 4} H ${b - 4} V ${py + 4} Z`, 0.2) + crease(`M ${a} ${py} H ${b} V ${d} H ${a} Z`, 0.45);
  }
  s += tone(`M ${x + 1} ${y + 1} H ${x + w - 1} V ${y + 8} H ${x + 1} Z`, 0.24) + line(x + w / 2, y, x + w / 2, y + h, { sw: 2.4 });
  return lw > 26 ? s + [-7, 7].map(q => circ(x + w / 2 + q, y + h * 0.5, 3.4, '#d9b25c', { sw: 1.4 })).join('') : s;
}
// ---------------------------------------------------------------- custom environments (100 scenes)
const isNight = (sp) => sp.time === 'night';
const isWarmDay = (sp) => ['morning', 'golden'].includes(sp.time);

// ---------------------------------------------------------------------------
//  Shared visual primitives
// ---------------------------------------------------------------------------
function roomShell(w, wallTop, wallBot, floorTop, floorBot, floorY = 780) {
  const idW = uid('rw'), idF = uid('rf'), idS = uid('rs');
  let s = `<defs>
    <linearGradient id="${idW}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${wallTop}"/><stop offset="1" stop-color="${wallBot}"/></linearGradient>
    <linearGradient id="${idF}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${floorTop}"/><stop offset="1" stop-color="${floorBot}"/></linearGradient>
    <linearGradient id="${idS}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2b211b" stop-opacity=".14"/><stop offset=".1" stop-color="#2b211b" stop-opacity="0"/><stop offset=".9" stop-color="#2b211b" stop-opacity="0"/><stop offset="1" stop-color="#2b211b" stop-opacity=".14"/></linearGradient>
  </defs>
  <rect x="-200" y="-20" width="${w + 400}" height="${floorY + 20}" fill="url(#${idW})"/>
  <rect x="0" y="0" width="${w}" height="${floorY}" fill="url(#${idS})"/>
  <rect x="-200" y="${floorY - 22}" width="${w + 400}" height="22" fill="${shade(wallBot, -0.2)}" stroke="${C.ink}" stroke-width="2"/>
  <rect x="-200" y="${floorY}" width="${w + 400}" height="${H - floorY + 20}" fill="url(#${idF})" stroke="${C.ink}" stroke-width="3"/>`;
  const fc = shade(floorBot, -0.2);
  for (let x = 220; x < w; x += 320) s += line(x, floorY, x + (x - w / 2) * 0.25, H, { stroke: fc, sw: 1.5, op: 0.18 });
  s += line(-200, floorY + 8, w + 200, floorY + 8, { stroke: C.ink, sw: 6, op: 0.08 });
  return s + line(-200, floorY, w + 200, floorY, { sw: 3 });
}

function indoorNight(w, lamps = [], opts = {}) {
  let s = `<rect width="${w}" height="${H}" fill="${opts.tint ?? '#141a34'}" opacity="${opts.op ?? 0.56}" style="mix-blend-mode:multiply"/>`;
  for (const [x, y, r = 380, col = '#ffcf7a', op = 0.65] of lamps) {
    LT.lamp(x, y, r, col, op);
    const gid = uid('lg');
    s += `<defs><radialGradient id="${gid}"><stop offset="0" stop-color="${col}" stop-opacity="${op}"/><stop offset=".55" stop-color="${col}" stop-opacity="${(op * 0.3).toFixed(2)}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient></defs>`;
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${gid})" style="mix-blend-mode:screen"/>`;
  }
  return s;
}

function winBox(x, y, w, h, sp, opts = {}) {
  L.ANCHOR.add('window', { x: x + w / 2, y: y + h / 2, left: x, right: x + w, top: y, bottom: y + h, w, h });
  const nt = isNight(sp), T = ctxNow().T ?? 0;
  const skyCol = nt ? '#182242' : sp.time === 'golden' ? '#f5cf8f' : sp.time === 'dusk' ? '#9088a8' : '#bfe2f2';
  let s = box(x - 10, y - 10, w + 20, h + 20, opts.frame ?? '#6a462c', { sw: 3, rx: 4, k: 0.5 });
  s += rect(x, y, w, h, skyCol, { sw: 2.6 });
  if (nt) {
    s += softGlow(x + w * 0.72, y + h * 0.28, 86, '#c8daf0', 0.42, { core: '#fffdf2', mid: '#9eb6d4' });
    s += circ(x + w * 0.72, y + h * 0.28, 22, '#f6efd2', { stroke: 'none', op: 0.9 });
    if (opts.city) for (let i = 0; i < 6; i++) s += rect(x + i * (w / 6), y + h * 0.55 + (i % 2) * 18, w / 6 - 4, h * 0.45 - (i % 2) * 18, '#26304a', { sw: 1.5 });
  } else {
    s += ell(x + w * 0.35 + Math.sin(T * 0.2) * 8, y + h * 0.3, 44, 16, '#ffffff', { stroke: 'none', op: 0.7 });
    if (opts.trees) s += path(`M ${x} ${y + h} Q ${x + w * 0.3} ${y + h * 0.65} ${x + w * 0.55} ${y + h * 0.82} Q ${x + w * 0.8} ${y + h * 0.6} ${x + w} ${y + h * 0.85} L ${x + w} ${y + h} Z`, '#5f8a48', { sw: 1.6 });
  }
  s += lit(`M ${x + w * 0.08} ${y + h * 0.62} L ${x + w * 0.4} ${y + 3} H ${x + w * 0.5} L ${x + w * 0.08} ${y + h * 0.8} Z`, nt ? 0.07 : 0.24, '#ffffff') + tone(`M ${x + 1} ${y + 1} H ${x + w - 1} V ${y + 7} H ${x + 7} V ${y + h - 1} H ${x + 1} Z`, 0.26);
  const cols = opts.panes ?? 2;
  for (let i = 1; i < cols; i++) s += line(x + (w / cols) * i, y, x + (w / cols) * i, y + h, { stroke: opts.frame ?? '#6a462c', sw: 3 });
  if (opts.grill) for (let i = 1; i < 5; i++) s += line(x + (w / 5) * i, y, x + (w / 5) * i, y + h, { stroke: '#3a322e', sw: 2.4 });
  if (opts.curtain) {
    const cc = opts.curtain === true ? '#d9c6a4' : opts.curtain, sw = Math.sin(T * 1.9 + x * 0.01) * 4.5;
    s += path(`M ${x - 8} ${y - 6} L ${x + 48} ${y - 6} Q ${x + 34 + sw} ${y + h * 0.5} ${x + 56 + sw * 1.2} ${y + h + 40} L ${x - 8} ${y + h + 40} Z`, cc, { sw: 2.4 });
    s += path(`M ${x + w + 8} ${y - 6} L ${x + w - 48} ${y - 6} Q ${x + w - 34 + sw} ${y + h * 0.5} ${x + w - 56 + sw * 1.2} ${y + h + 40} L ${x + w + 8} ${y + h + 40} Z`, cc, { sw: 2.4 });
    const top = y - 4, mid = y + h * 0.5, bot = y + h + 38; // folds follow the sway
    for (const [m, x0] of [[1, x - 8], [-1, x + w + 8]]) for (const u of [14, 32]) s += tone(`M ${x0 + m * u} ${top} Q ${x0 + m * (u - 4) + sw} ${mid} ${x0 + m * (u + 2) + sw} ${bot} L ${x0 + m * (u + 10) + sw} ${bot} Q ${x0 + m * (u + 3) + sw} ${mid} ${x0 + m * (u + 7)} ${top} Z`, 0.16);
    s += pipe(`M ${x - 22} ${y - 9} H ${x + w + 22}`, '#8a6238', 4) + circ(x - 24, y - 9, 5, '#c79a4a', { sw: 1.6 }) + circ(x + w + 24, y - 9, 5, '#c79a4a', { sw: 1.6 });
  }
  if (opts.sunbeam !== false) {
    // Volumetric screen-blended window light cone (warm sunbeam by day/golden, cool moonlight ray by night!)
    const rayCol = nt ? '#a8d0ff' : sp.time === 'golden' ? '#ffd985' : '#fff5d6';
    const rayOp = nt ? 0.28 : isWarmDay(sp) ? 0.28 : 0.20;
    const wCid = uid('wc');
    s += `<defs><clipPath id="${wCid}"><rect x="0" y="${y + 4}" width="${W}" height="${Math.max(200, H - y)}"/></clipPath></defs>` +
      `<g clip-path="url(#${wCid})">` +
      LT.volumetricCone(x + w / 2, y + 4, { kind: 'window', topW: w * 0.94, botW: w * 1.95, len: Math.max(420, H - y), angle: -10, color: rayCol, op: rayOp, dust: true, dustCount: nt ? 5 : 7, T, uid }) +
      `</g>`;
  }
  return s;
}

function curtainDoor(x, y, w, h, col = '#5a3a26') {
  L.ANCHOR.add('door', { x: x + w / 2, y: y + h, w, h, col, leaves: 1 });
  const a = x + w * 0.14, b = x + w * 0.86;
  const panel = (p, q) => tone(`M ${a} ${p} H ${b} V ${q} H ${a} Z`, 0.1) + tone(`M ${a} ${p} H ${b} L ${b - 5} ${p + 5} H ${a + 5} V ${q - 5} L ${a} ${q} Z`, 0.26) + lit(`M ${b} ${p} V ${q} H ${a} L ${a + 5} ${q - 5} H ${b - 5} V ${p + 5} Z`, 0.18) + crease(`M ${a} ${p} H ${b} V ${q} H ${a} Z`, 0.45);
  return box(x - 10, y - 10, w + 20, h + 10, '#6a4428', { sw: 3, k: 0.5 }) + rect(x, y, w, h, col, { sw: 2.6 }) + panel(y + h * 0.07, y + h * 0.44) + panel(y + h * 0.58, y + h * 0.93) + tone(`M ${x + 1} ${y + 1} H ${x + w - 1} V ${y + 9} H ${x + 1} Z`, 0.24) +
    circ(x + w - 28, y + h * 0.52, 9, '#a87a20', { sw: 1.4 }) + circ(x + w - 28, y + h * 0.52, 6, '#e3b23c', { sw: 1.8 }) + circ(x + w - 30, y + h * 0.52 - 2, 1.8, '#fff', { stroke: 'none', op: 0.8 });
}

function sofa(x, y, w = 420, col = '#4f7a8a') {
  for (const u of w > 340 ? [0.28, 0.72] : [0.5]) L.ANCHOR.add('seat', { type: 'sofa', x: x + w * u, y, h: 68 });
  const n = w > 340 ? 2 : 1, cw = (w - 28) / n;
  let seats = '', tufts = '';
  for (let i = 0; i < n; i++) {
    const a = 14 + i * cw;
    seats += box(a, -68, cw, 52, shade(col, 0.12), { sw: 2.4, rx: 8, k: 1.1 }) + crease(`M ${a + 10} -26 H ${a + cw - 10}`, 0.3) + crease(`M ${a + cw * 0.4} -60 q 14 6 30 2`, 0.22);
    for (const u of [0.3, 0.7]) tufts += crease(`M ${a + cw * u - 13} -112 q 13 8 26 0 M ${a + cw * u} -106 v -12`, 0.28) + circ(a + cw * u, -106, 3, shade(col, -0.2), { sw: 1.2 });
  }
  return g(
    shadowEll(w / 2, 10, w * 0.52, 14) + box(22, -16, 18, 22, '#4a3220', { sw: 2 }) + box(w - 40, -16, 18, 22, '#4a3220', { sw: 2 }) +
    box(0, -140, w, 90, col, { sw: 2.8, rx: 14 }) + tufts + tone(`M 16 -80 H ${w - 16} V -67 H 16 Z`, 0.22) + box(10, -20, w - 20, 10, shade(col, -0.2), { sw: 2 }) + seats +
    box(-22, -90, 38, 90, shade(col, -0.15), { rx: 10 }) + box(w - 16, -90, 38, 90, shade(col, -0.15), { rx: 10 }) + crease(`M -14 -72 Q -3 -80 8 -72 M ${w - 8} -72 Q ${w + 3} -80 ${w + 14} -72`, 0.35),
    `translate(${x} ${y})`
  );
}

function bed(x, y, w = 480, col = '#6a82a6') {
  L.ANCHOR.add('seat', { type: 'bed', x: x + w * 0.66, y, h: 78 });
  L.ANCHOR.add('bed', { id: 'bed', x: x + w * 0.42, pillowX: x + 85, left: x + 22, right: x + w - 22, y: y - 74, floorY: y, w: w - 44, h: 74 });
  return g(
    shadowEll(w / 2, 8, w * 0.52, 15) +
    box(18, -30, w - 34, 16, '#7b5030', { sw: 2.4, grain: 'h' }) + tone(`M 24 -14 H ${w - 20} V -4 H 24 Z`, 0.12) +
    box(22, -74, w - 40, 48, '#f4efe3', { sw: 2.4, rx: 6 }) + crease('M 30 -44 H 158', 0.2) +
    box(160, -78, w - 178, 54, col, { sw: 2.4, rx: 8 }) + lit(`M 162 -76 H 186 V -27 H 162 Z`, 0.3) + crease(`M 186 -77 V -26 M 190 -77 V -26`, 0.35) +
    crease(`M ${160 + (w - 178) * 0.36} -74 q 10 22 -4 46 M ${160 + (w - 178) * 0.62} -76 q -12 24 4 48 M ${160 + (w - 178) * 0.84} -70 q 6 20 -2 40`, 0.28, 1.8) +
    ell(85, -82, 52, 16, '#ffffff', { sw: 2.2 }) + tone('M 36 -78 Q 85 -62 134 -78 Q 126 -67 85 -67 Q 46 -67 36 -78 Z', 0.14) + crease('M 62 -84 q 12 6 26 2 M 104 -90 q 6 6 2 12', 0.25) +
    box(0, -160, 26, 160, '#6a4428', { sw: 2.8, rx: 4, grain: 'v' }) + box(w - 22, -90, 22, 90, '#6a4428', { rx: 4, grain: 'v' }),
    `translate(${x} ${y})`
  );
}

function table(x, y, w = 220, h = 110, col = '#8a5a3a') {
  return shadowEll(x + w / 2, y + 6, w * 0.52, 12) +
    box(x + 16, y - h + 18, 16, h - 18, shade(col, -0.2), { sw: 2.2, grain: 'v' }) +
    box(x + w - 32, y - h + 18, 16, h - 18, shade(col, -0.2), { sw: 2.2, grain: 'v' }) +
    (h > 60 ? box(x + 32, y - h + 18, w - 64, 12, shade(col, -0.12), { sw: 2, lit: 0 }) + tone(`M ${x + 17} ${y - h + 19} H ${x + w - 17} V ${y - h + 25} H ${x + 17} Z`, 0.26) : '') +
    box(x, y - h, w, 18, col, { rx: 3, grain: 'h' });
}

function chair(x, y, col = '#6a4428', flip = 1) {
  L.ANCHOR.add('seat', { type: 'chair', x: x + 5 * flip, y, h: 66, flip });
  return g(
    shadowEll(2, 6, 44, 10) +
    box(-12, -30, 36, 6, shade(col, -0.12), { sw: 1.8 }) + box(-24, -120, 14, 120, col, { sw: 2.4, grain: 'v' }) +
    box(22, -62, 12, 62, col, { sw: 2.4, grain: 'v' }) + tone('M -10 -52 H 22 V -46 H -10 Z', 0.14) +
    box(-26, -66, 62, 14, shade(col, 0.15), { sw: 2.4, rx: 3, grain: 'h' }),
    `translate(${x} ${y}) scale(${flip} 1)`
  );
}

function plantPot(x, y, sc = 1) {
  return g(
    shadowEll(0, 6, 38, 10) +
    path('M -28 -56 L 28 -56 L 20 0 L -20 0 Z', '#c86a3a', { sw: 2.6 }) + tone('M 12 -55 H 27 L 19 -1 H 7 Z M -26 -54 H 26 V -48 H -25 Z', 0.2) + lit('M -22 -46 L -16 -46 L -12 -4 L -16 -4 Z') + crease('M -24 -28 Q 0 -22 24 -28', 0.4) +
    path('M 0 -66 Q -40 -120 -26 -150 Q 0 -120 0 -66 Z', '#4c8c42', { sw: 2.4 }) + tone('M 0 -67 Q -10 -112 -25 -146 Q -1 -118 0 -67 Z', 0.16) + crease('M -2 -72 Q -20 -112 -25 -142', 0.5, 1.3, '#d8ecb0') +
    path('M 0 -66 Q 40 -120 26 -150 Q 0 -120 0 -66 Z', '#5fa452', { sw: 2.4 }) + tone('M 1 -68 Q 38 -118 26 -147 Q 26 -112 1 -68 Z', 0.2) + crease('M 2 -72 Q 20 -112 25 -142', 0.5, 1.3, '#d8ecb0') +
    path('M 0 -66 Q -8 -145 0 -170 Q 10 -145 0 -66 Z', '#6cb85e', { sw: 2.4 }) + crease('M 0 -76 V -158', 0.6, 1.2, '#e4f4c0') + box(-32, -66, 64, 12, '#d47a4a', { sw: 2.2, rx: 3 }),
    `translate(${x} ${y}) scale(${sc})`
  );
}

function shelf(x, y, w = 260, h = 380, rows = 4, col = '#7b4d2f') {
  let s = shadowEll(x + w / 2, y + 6, w * 0.52, 12) + box(x, y - h, w, h, shade(col, -0.15), { sw: 2.8, rx: 4, k: 0.4, grain: 'v' });
  const cols = ['#c9352b', '#2f6b8a', '#e9c24c', '#3b7a5a', '#e0703a'];
  for (let r = 0; r < rows; r++) {
    const sy = y - h + (r + 1) * (h / rows);
    s += tone(`M ${x + 8} ${sy - h / rows + 1} H ${x + w - 8} V ${sy - 10} H ${x + w - 16} V ${sy - h / rows + 12} H ${x + 8} Z`, 0.26) + box(x + 8, sy - 10, w - 16, 10, col, { sw: 2 });
    for (let bx = x + 18; bx < x + w - 34; bx += 22) {
      const bh = 36 + ((bx + r * 13) % 24);
      s += rect(bx, sy - 10 - bh, 18, bh, cols[(bx + r) % cols.length], { sw: 1.6 }) + tone(`M ${bx + 12} ${sy - 10 - bh + 1} h 5 v ${bh - 2} h -5 Z`, 0.24) + lit(`M ${bx + 2} ${sy - 10 - bh + 2} h 2 v ${bh - 4} h -2 Z`, 0.4) + crease(`M ${bx + 1} ${sy - 10 - bh + 8} h 16 M ${bx + 1} ${sy - 18} h 16`, 0.75, 1.4, '#f3dfa8');
    }
  }
  return s;
}

function pendantLamp(x, y = 0, len = 180, on = true, col = '#d9a448') {
  return line(x, y, x, y + len, { stroke: '#2c2420', sw: 3 }) +
    path(`M ${x - 44} ${y + len + 34} Q ${x} ${y + len - 6} ${x + 44} ${y + len + 34} Z`, col, { sw: 2.6 }) + tone(`M ${x + 8} ${y + len + 15} Q ${x + 28} ${y + len + 18} ${x + 42} ${y + len + 33} H ${x + 20} Q ${x + 20} ${y + len + 22} ${x + 8} ${y + len + 15} Z`, 0.24) + lit(`M ${x - 36} ${y + len + 30} Q ${x - 18} ${y + len + 17} ${x - 4} ${y + len + 16} Q ${x - 18} ${y + len + 22} ${x - 28} ${y + len + 31} Z`, 0.5) + rect(x - 6, y + len + 4, 12, 9, '#2c2420', { sw: 1.4, rx: 2 }) +
    (on ? circ(x, y + len + 36, 12, '#fff4b0', { sw: 1.6 }) + softGlow(x, y + len + 36, 110, '#ffd478', 0.45, { mid: '#ff9f40' }) + lightCone(x, y + len + 36, 48, 360, H - (y + len + 36), '#ffe494', 0.22) : '');
}

function floorLamp(x, y, on = true) {
  return shadowEll(x, y + 4, 34, 8) +
    box(x - 26, y - 12, 52, 12, '#4a3525', { sw: 2.4, rx: 4 }) +
    pipe(`M ${x} ${y - 14} V ${y - 262}`, '#6b4d36', 4) +
    path(`M ${x - 36} ${y - 250} L ${x + 36} ${y - 250} L ${x + 24} ${y - 310} L ${x - 24} ${y - 310} Z`, on ? '#ffe6a8' : '#e4d8be', { sw: 2.6 }) +
    tone(`M ${x + 12} ${y - 309} H ${x + 23} L ${x + 34} ${y - 251} H ${x + 18} Z`, 0.12) + crease(`M ${x - 12} ${y - 309} L ${x - 18} ${y - 251} M ${x} ${y - 309} V ${y - 251} M ${x + 12} ${y - 309} L ${x + 18} ${y - 251}`, 0.25) + crease(`M ${x - 34} ${y - 256} H ${x + 34}`, 0.6, 2, '#b8843c');
}

function fairyLights(x1, x2, y, dip = 36, lit = true, step = 46) {
  let s = path(`M ${x1} ${y} Q ${(x1 + x2) / 2} ${y + dip} ${x2} ${y}`, 'none', { stroke: '#3a2e28', sw: 2 });
  const n = Math.max(2, Math.floor((x2 - x1) / step));
  for (let i = 1; i < n; i++) {
    const t = i / n, x = x1 + (x2 - x1) * t, yy = y + Math.sin(t * Math.PI) * dip * 0.55;
    if (lit) s += softGlow(x, yy + 6, 36, '#ffd97a', 0.65, { mid: '#ff9b38' });
    s += circ(x, yy + 6, 5.5, lit ? '#fff2a0' : '#d8d4c8', { sw: 1.4 });
  }
  return s;
}

function skyline(w, yBase, nt, seed = 7) {
  let s = '';
  for (let x = -300; x < w + 300; x += 150) {
    const h = 180 + (Math.abs(x * seed + 97) % 240);
    const col = nt ? '#1e2640' : ['#9aa8b8', '#b0b8c2', '#8e9eb0'][Math.abs(Math.floor(x / 150)) % 3];
    s += rect(x, yBase - h, 142, h, col, { sw: 2.4 });
    for (let yy = yBase - h + 24; yy < yBase - 24; yy += 44) {
      for (let xx = x + 18; xx < x + 120; xx += 34) {
        const lit = nt && ((Math.abs(xx + yy)) % 3 !== 0);
        s += rect(xx, yy, 20, 26, lit ? '#ffd97a' : nt ? '#2b3450' : '#bfd4e4', { sw: 1.4 });
      }
    }
  }
  return midParallax(s, { bw: w }, ctxNow(), 0.20);
}

function neonSign(x, y, label, col = '#ff4d88', nt = false) {
  return rect(x - 120, y - 28, 240, 56, '#1a1e2c', { rx: 10, sw: 2.8 }) +
    rect(x - 114, y - 22, 228, 44, 'none', { stroke: col, sw: nt ? 3.5 : 2.2, rx: 8 }) +
    text(x, y + 9, label, { size: 24, fill: nt ? '#ffffff' : col });
}

const outScene = (w, floorY, sc, slots, drawFn, opts = {}) => (sp) => ({
  draw: (c) => drawFn(sp, c, w),
  floor: floorY, sc, slots, bw: w, walk: w > W || !!opts.walk,
});

const inScene = (w, floorY, sc, slots, drawFn, nightSpotsFn, opts = {}) => (sp) => ({
  draw: (c) => drawFn(sp, c, w),
  post: () => isNight(sp) ? indoorNight(w, nightSpotsFn ? nightSpotsFn(sp, w) : [[w * 0.5, 360, 520]], opts.night) : '',
  floor: floorY, sc, slots, bw: w, indoor: true, walk: w > W,
});


// ===========================================================================
// 1. ঘরবাড়ি ও আবাসিক এলাকা (Home & Residential) — 1 to 15
// ===========================================================================
B.modern_living_room = inScene(W, 990, 1.55, [760, 1120, 480, 1440], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#e8dcc8', '#d6c4a8', '#b58d64', '#9a724a', 790);
  s += winBox(160, 140, 420, 320, sp, { curtain: '#c9b496', trees: true });
  s += rect(1260, 260, 440, 240, '#222834', { sw: 3, rx: 8 }) + rect(1278, 278, 404, 204, nt ? '#3a6a9a' : '#4a5260', { sw: 1.8 });
  s += rect(1220, 620, 520, 170, '#7b4d2f', { sw: 2.8, rx: 6 }) + plantPot(1800, 800, 1.1);
  s += ell(920, 930, 340, 66, '#b8946e', { sw: 2.4 });
  s += sofa(560, 810, 520, '#4f7a8a') + table(680, 870, 260, 68, '#6a4428') + floorLamp(1140, 800, nt) + P.ceiling_fan(920, 56, 1.05);
  return s;
}, () => [[1140, 510, 460, '#ffd478', 0.72], [1480, 380, 340, '#7ab8ff', 0.42]]);

B.minimal_bedroom = inScene(W, 995, 1.55, [740, 1140, 460, 1450], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#e6dcd0', '#d4c6b6', '#b08a64', '#946e4c', 795);
  s += winBox(160, 150, 300, 270, sp, { curtain: '#f4efe3' });
  s += rect(1380, 240, 360, 555, '#7b5234', { sw: 3, rx: 6 }) + line(1560, 240, 1560, 795, { sw: 2.6 });
  s += bed(260, 825, 520, '#6a82a6') + table(800, 820, 110, 110, '#7b4d2f');
  s += rect(835, 670, 40, 40, nt ? '#ffe294' : '#e6d8be', { sw: 2.2, rx: 4 });
  s += table(1020, 810, 280, 140, '#8a5a3a') + chair(1160, 820, '#6a4428') + P.ceiling_fan(960, 56, 1.05, 410);
  return s;
}, () => [[855, 675, 420, '#ffcb6b', 0.75]]);

B.modern_kitchen = inScene(W, 1000, 1.55, [700, 1120, 420, 1460], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#ece8e0', '#d8d2c6', '#c6c0b6', '#afa89c', 795);
  s += winBox(780, 150, 340, 220, sp, { curtain: '#9ab6c8', trees: true });
  s += rect(120, 140, 560, 150, '#d8ccb8', { sw: 2.6, rx: 4 }) + rect(1220, 140, 520, 150, '#d8ccb8', { sw: 2.6, rx: 4 });
  if (nt) s += rect(130, 292, 540, 8, '#fff2b0', { stroke: 'none' }) + rect(1230, 292, 500, 8, '#fff2b0', { stroke: 'none' });
  s += rect(120, 550, 1340, 245, '#8a6242', { sw: 2.8 }) + rect(110, 535, 1360, 24, '#e8e2d8', { sw: 2.4 });
  s += rect(300, 515, 220, 20, '#3a3e46', { sw: 2.2 }) + P.pot_boil(410, 515, 0.95) + rect(840, 515, 200, 20, '#b8c4cc', { sw: 2.2 }) + P.tap_drip(922, 468, 0.88);
  s += rect(1500, 240, 240, 555, '#e2e8ec', { sw: 3, rx: 8 }) + line(1500, 440, 1740, 440, { sw: 2.6 });
  return s;
}, () => [[400, 340, 420, '#fff2b0', 0.65], [1480, 340, 420, '#fff2b0', 0.65]]);

B.dining_room = inScene(W, 1000, 1.55, [620, 1300, 960, 360], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#e4d4be', '#d0bca0', '#a67c52', '#8c643c', 795);
  s += curtainDoor(160, 260, 220, 535, '#4f7f8a') + winBox(1420, 160, 320, 260, sp, { curtain: '#d9c6a4' });
  s += shelf(1100, 795, 260, 420, 4, '#6a4428');
  s += pendantLamp(860, 0, 210, nt, '#e8c47a');
  for (const cx of [640, 780, 940, 1080]) s += chair(cx, 830, '#5e3820');
  s += table(580, 845, 560, 130, '#7b4d2f') + rect(842, 650, 36, 65, '#4f7fb5', { sw: 2.2, rx: 6 }) + circ(860, 640, 16, '#e9708f', { sw: 2 });
  return s;
}, () => [[860, 280, 560, '#ffd478', 0.78]]);

B.balcony = outScene(W, 980, 1.55, [760, 1140, 520, 1400], (sp) => {
  const nt = isNight(sp);
  L.ANCHOR.add('ledge', { id: 'railing', x: 960, left: 20, right: W - 20, x2: W - 20, y: 500, floorY: 680, h: 180, railKind: 'railing' });
  let s = sky(sp.time, W, 740) + skyline(W, 740, nt, 5);
  s += rect(-5, 680, W + 10, 405, '#c9b498', { sw: 3 }) + rect(-5, 500, W + 10, 22, '#4a3c34', { sw: 2.6 });
  for (let x = 60; x < W; x += 90) s += rect(x, 522, 10, 160, '#4a3c34', { sw: 2 });
  s += fairyLights(40, W - 40, 515, 20, nt, 55);
  s += plantPot(200, 710, 1.1) + plantPot(1720, 710, 1.1) + chair(640, 740, '#a87842', -1) + chair(1140, 740, '#a87842', 1) + table(810, 750, 160, 88, '#8a5a3a');
  s += path('M 1460 0 L 1460 440 M 1620 0 L 1620 440', 'none', { stroke: '#5a3a20', sw: 3 }) + rect(1420, 440, 240, 36, '#b8844c', { sw: 2.6, rx: 8 });
  return s;
});

B.rooftop_terrace = outScene(3840, 990, 1.48, [1900, 2220, 1580, 2540], (sp) => {
  const nt = isNight(sp);
  L.ANCHOR.add('ledge', { id: 'parapet', x: 1920, left: 20, right: 3820, x2: 3820, y: 550, floorY: 660, h: 110, railKind: 'parapet' });
  let s = sky(sp.time, 3840, 680) + skyline(3840, 680, nt, 9);
  s += rect(-5, 660, 3850, 430, '#b8b2a6', { sw: 3 }) + rect(-5, 550, 3850, 110, '#d2cbbd', { sw: 3 });
  s += rect(320, 320, 260, 230, '#2a3444', { sw: 3, rx: 14 }) + rect(310, 300, 280, 24, '#3a4658', { sw: 2.4 });
  for (let x = 900; x < 3400; x += 480) s += plantPot(x, 680, 0.9) + P.bench(x + 240, 690, 1.1);
  s += fairyLights(700, 3400, 240, 50, nt, 90);
  return s;
});

B.study_room = inScene(W, 995, 1.55, [760, 1140, 480, 1460], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#dfd3be', '#cbbba2', '#9e744e', '#825c3a', 795);
  s += winBox(220, 160, 340, 260, sp, { curtain: '#98a8b8' });
  s += shelf(1360, 795, 360, 480, 5, '#6a4428') + S.wallClock(1060, 220, 58, nt ? 23 : 10, 20);
  s += table(720, 815, 420, 140, '#7b4d2f') + chair(930, 830, '#4a3220');
  s += rect(860, 610, 130, 66, '#3a4250', { sw: 2.4, rx: 4 }) + rect(870, 618, 110, 50, nt ? '#bfe0ee' : '#8fb8d0', { sw: 1.4 });
  s += rect(1040, 625, 22, 50, '#3b7a5a', { sw: 2 }) + line(770, 675, 760, 595, { stroke: '#c9883c', sw: 5 }) + path('M 744 590 L 796 590 L 806 614 L 734 614 Z', '#3b7a5a', { sw: 2.4 });
  return s;
}, () => [[770, 620, 440, '#ffe494', 0.78]]);

B.bathroom = inScene(W, 1000, 1.55, [760, 1120, 480, 1440], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#dfeaee', '#c6d6dc', '#9ab0b8', '#8098a0', 795);
  s += winBox(200, 160, 240, 200, sp, { sunbeam: false });
  s += rect(740, 180, 320, 260, '#cfe8f2', { sw: 3, rx: 12 });
  if (nt) s += rect(730, 170, 340, 280, 'none', { stroke: '#ffffff', sw: 5, rx: 14 });
  s += rect(720, 560, 360, 235, '#f4f6f8', { sw: 2.8 }) + path('M 820 560 Q 900 610 980 560 Z', '#e0e8ec', { sw: 2.4 });
  s += rect(1260, 160, 420, 635, 'rgba(190,226,238,0.45)', { sw: 3, rx: 6 }) + line(1580, 180, 1580, 240, { stroke: '#8a949c', sw: 6 });
  s += line(460, 520, 640, 520, { stroke: '#8a949c', sw: 5 }) + rect(490, 522, 110, 140, '#e0705a', { sw: 2.2, rx: 4 });
  return s;
}, () => [[900, 310, 460, '#e8f6ff', 0.72]]);

B.home_hallway = inScene(3840, 1000, 1.55, [1900, 2220, 1580, 2540], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(3840, '#e2d2ba', '#cbb89c', '#a8825a', '#8c6640', 800);
  for (const dx of [420, 1340, 2260, 3180]) {
    s += curtainDoor(dx, 260, 220, 540, '#5a3a26');
    s += rect(dx + 460, 220, 140, 180, '#fbf8f0', { sw: 2.8 }) + rect(dx + 476, 236, 108, 148, '#d4b484', { sw: 1.8 });
    if (nt) s += circ(dx + 110, 40, 14, '#fff4b0', { sw: 2 });
  }
  s += table(1680, 800, 260, 130, '#7b4d2f') + rect(2600, 670, 220, 130, '#6a4428', { sw: 2.6 });
  return s;
}, () => [[530, 80, 420], [1450, 80, 420], [2370, 80, 420], [3290, 80, 420]]);

B.guest_room = inScene(W, 995, 1.55, [760, 1140, 480, 1460], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#e6dac6', '#d4c4ac', '#a67e58', '#8a6440', 795);
  s += winBox(800, 160, 320, 250, sp, { curtain: '#8fa89a' });
  s += bed(180, 825, 420, '#3b7a5a') + shelf(1460, 795, 280, 380, 4, '#6a4428') + sofa(1120, 805, 280, '#8a684e');
  s += circ(620, 320, 24, nt ? '#ffe6a0' : '#e6d8be', { sw: 2.2 });
  return s;
}, () => [[620, 320, 460, '#ffd478', 0.72]]);

B.village_yard = outScene(3840, 975, 1.48, [1900, 2220, 1580, 2540], (sp, c) => {
  const T = c?.T ?? c?.t ?? 0, nt = isNight(sp), sw = Math.sin(T * 1.9) * 5;
  let s = sky(sp.time, 3840, 660, c) + ground(660, '#cda96f', '#b28d57', 3840);
  let mid = rect(-120, 540, 4080, 125, nt ? '#223821' : '#5e8c40', { stroke: 'none', op: 0.9 });
  for (let px = 200; px < 3700; px += 620) mid += L.coconut(px, 580, 280, 0.85, (px % 2 ? 12 : -12) + sw * 0.4);
  s += midParallax(mid, { bw: 3840 }, c, 0.16);
  s += L.mudHouse(420, 680) + L.tinHouse(2300, 680);
  for (let x = 1100; x < 2100; x += 60) s += rect(x, 560, 14, 120, '#b8945a', { sw: 1.8 });
  s += rect(1100, 585, 1000, 12, '#9a763e', { sw: 1.8 }) + rect(1100, 635, 1000, 12, '#9a763e', { sw: 1.8 });
  s += P.haystack(1620, 700, 1) + P.banana(3200, 700, 1) + P.tree(3560, 700, 1.1);
  if (nt) for (let i = 0; i < 16; i++) s += circ(400 + i * 210, 480 + (i % 3) * 60 + Math.sin(T * 2 + i) * 10, 4.5, '#e8ff7a', { stroke: 'none', op: 0.85 });
  return s + extras(sp.extras, c, { y: 780, xs: [1900, 2900, 900], s: 0.9 });
});

B.apartment_gate = outScene(3840, 995, 1.48, [1900, 2220, 1580, 2540], (sp) => {
  const nt = isNight(sp);
  let s = sky(sp.time, 3840, 680) + ground(680, '#8e9298', '#787c82', 3840);
  s += rect(200, 320, 3440, 360, '#c8b69c', { sw: 3 }) + rect(1540, 240, 760, 440, '#2a303c', { sw: 3 });
  for (let x = 1580; x < 2280; x += 48) s += rect(x, 260, 12, 420, '#4a5260', { sw: 2 });
  s += rect(1080, 360, 340, 320, '#d8d0c0', { sw: 3 }) + rect(1140, 410, 220, 140, nt ? '#fff0a0' : '#9ac0d8', { sw: 2.4 });
  s += rect(1740, 170, 360, 56, '#f4efe3', { sw: 2.6, rx: 6 }) + text(1920, 208, sp.sign ?? 'শান্তিনিবাস অ্যাপার্টমেন্ট', { size: 24 });
  if (nt) s += circ(1920, 140, 28, '#fff6c0', { stroke: 'none', op: 0.9 });
  return s;
});

B.kids_playroom = inScene(W, 995, 1.55, [760, 1140, 480, 1460], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#f4e6c8', '#e8d4ac', '#e0c08a', '#c8a66e', 795);
  s += rect(360, 820, 1180, 140, '#58b4e0', { sw: 2.6, rx: 16 }) + rect(560, 820, 780, 140, '#f6c94c', { sw: 2.2 }) + rect(760, 820, 380, 140, '#e9708f', { sw: 2.2 });
  s += rect(220, 200, 420, 260, '#2c5a3a', { sw: 4 }) + shelf(1380, 795, 340, 360, 3, '#d98a3c');
  s += table(760, 800, 240, 90, '#e0703a') + chair(690, 810, '#4f86c6') + chair(1070, 810, '#e9708f');
  if (nt) s += circ(1220, 240, 34, '#ffe88a', { stroke: 'none', op: 0.85 });
  return s;
}, () => [[1220, 240, 460, '#ffd97a', 0.68]]);

B.staircase = inScene(W, 995, 1.55, [760, 1140, 480, 1460], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#dcd6ca', '#c8c0b2', '#9a968c', '#827e74', 795);
  s += winBox(1280, 150, 320, 420, sp, { grill: true });
  for (let i = 0; i < 8; i++) s += rect(160 + i * 110, 755 - i * 48, 220, 48, '#b6ae9e', { sw: 2.6 });
  s += line(160, 620, 960, 240, { stroke: '#4a3220', sw: 8 });
  s += rect(1060, 280, 110, 70, '#2c3e66', { sw: 2.4, rx: 6 }) + text(1115, 326, sp.sign ?? '৩য় তলা', { size: 24, fill: '#fff' });
  if (nt) s += rect(740, 40, 260, 18, '#f4fcff', { sw: 2, rx: 4 });
  return s;
}, () => [[870, 60, 520, '#e8f6ff', 0.72]]);

B.garden_villa = outScene(3840, 985, 1.48, [1900, 2220, 1580, 2540], (sp) => {
  const nt = isNight(sp);
  let s = sky(sp.time, 3840, 640) + ground(640, '#6fa04a', '#5b8a38', 3840);
  s += rect(1200, 260, 1440, 380, '#f2e4cc', { sw: 3 }) + path('M 1140 260 L 1920 120 L 2700 260 Z', '#a84232', { sw: 3 });
  for (const px of [1300, 1620, 2220, 2540]) s += rect(px, 260, 26, 380, '#7b4d2f', { sw: 2.6 });
  s += curtainDoor(1820, 360, 200, 280, '#4f7f8a') + path('M 1780 640 L 1600 1080 L 2240 1080 L 2060 640 Z', '#c8bea8', { sw: 2.6 });
  for (let x = 200; x < 3640; x += 380) s += P.tree(x, 660, 0.95) + (nt ? circ(x + 140, 740, 12, '#ffe890', { sw: 1.6 }) : circ(x + 140, 740, 10, '#e9708f', { sw: 1.6 }));
  return s;
});

// ===========================================================================
// 2. ক্যাফে, রেস্তোরাঁ ও খাবারের দোকান (Cafe, Restaurant & Food) — 16 to 30
// ===========================================================================
B.modern_cafe = inScene(3840, 995, 1.52, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(3840, '#d8c2a4', '#bfa482', '#8a5a3a', '#704428', 795);
  s += winBox(220, 160, 560, 380, sp, { panes: 3, trees: true }) + winBox(2980, 160, 560, 380, sp, { panes: 3, trees: true });
  s += rect(1380, 520, 960, 275, '#5a3a24', { sw: 3 }) + rect(1540, 160, 620, 210, '#2a322e', { sw: 3 }) + text(1850, 270, sp.sign ?? 'কফি ও চায়ের মেনু', { size: 32, fill: '#f6efe0' });
  s += rect(1540, 410, 110, 110, '#4a5260', { sw: 2.6, rx: 6 });
  for (const px of [960, 1850, 2720]) s += pendantLamp(px, 0, 170, nt);
  for (const tx of [900, 2660]) s += chair(tx - 60, 820, '#5e3820', -1) + table(tx, 820, 180, 115, '#7b4d2f') + chair(tx + 240, 820, '#5e3820', 1);
  return s;
}, () => [[960, 210, 480], [1850, 210, 520], [2720, 210, 480]]);

B.roadside_tea_stall = outScene(W, 990, 1.48, [720, 1220, 960, 460], (sp) => {
  const nt = isNight(sp);
  let s = sky(sp.time, W, 680) + ground(680, '#b89a6c', '#a28456', W) + P.tree(180, 690, 1.05);
  s += rect(540, 290, 840, 390, '#7b5a3c', { sw: 3 }) + path('M 480 290 L 1440 290 L 1380 230 L 540 230 Z', '#4f7fb5', { sw: 3 });
  s += rect(580, 410, 760, 160, '#3a281c', { sw: 2.6 }) + rect(540, 570, 840, 110, '#9a6e44', { sw: 3 });
  for (let k = 0; k < 5; k++) s += rect(620 + k * 52, 460, 38, 56, '#f4e2b0', { sw: 2, rx: 6 });
  s += path('M 1140 550 L 1154 486 Q 1190 468 1226 486 L 1240 550 Z', '#9aa3a8', { sw: 2.6 }) + P.bench(960, 860, 1.35);
  if (nt) s += circ(960, 350, 14, '#fff8c8', { sw: 1.6 }) + softGlow(960, 350, 260, '#ffd478', 0.62, { mid: '#ff9638' });
  return s;
});

B.tong_tea_stall = (sp) => {
  const counterFront = (c) => {
    const nt = isNight(sp), dk = sp.time === 'dusk', T = ctxNow(c).T ?? 0;
    let f = '';
    // Glass biscuit & chanachur jars on counter left
    for (let k = 0; k < 3; k++) {
      const jx = 704 + k * 58;
      f += rect(jx, 534, 44, 58, '#efe3c6', { sw: 2, rx: 8, op: 0.92 }) + rect(jx + 4, 526, 36, 10, '#a04b38', { sw: 1.8, rx: 2 });
      for (let m = 0; m < 6; m++) f += circ(jx + 13 + (m % 3) * 9, 574 - Math.floor(m / 3) * 16, 6, ['#c98842', '#d9a448', '#b96e34'][k], { sw: 1.1 });
    }
    // Stove with warm ember & aluminum kettle on counter right + animated rising steam
    f += box(1108, 562, 120, 30, '#5a5e62', { sw: 2.2 }) + rect(1124, 578, 88, 8, nt || dk ? '#ff9d3b' : '#d96b27', { stroke: 'none', rx: 3, op: 0.85 });
    f += path('M 1126 562 L 1138 514 Q 1168 498 1198 514 L 1210 562 Z', '#aeb7bd', { sw: 2.5 }) + path('M 1198 526 L 1230 508', 'none', { sw: 4.5, cap: 'round' }) + ell(1168, 509, 17, 5.5, '#cfd6da', { sw: 1.8 });
    for (let i = 0; i < 3; i++) {
      const ph = (T * 0.55 + i * 0.33) % 1;
      const sx = 1170 + Math.sin(T * 2.8 + i * 1.9) * 8, sy = 496 - ph * 64;
      f += path(`M ${sx.toFixed(1)} ${sy.toFixed(1)} q 6 -12 0 -24`, 'none', { stroke: '#f8f5ee', sw: 2.8 - ph * 1.2, op: 0.55 * (1 - ph), cap: 'round' });
    }
    // Glass teacups stacked by the kettle
    for (const cx of [1028, 1058]) f += path(`M ${cx} 590 L ${cx + 4} 565 L ${cx + 21} 565 L ${cx + 25} 590 Z`, '#e9efe8', { sw: 1.8, op: 0.88 }) + rect(cx + 5, 575, 15, 13, '#c07a3c', { stroke: 'none', op: 0.82 });
    // Lower plank counter front & overhanging top slab (drawn in pitFg so shopkeeper sits behind it!)
    f += box(628, 606, 692, 219, '#8a6242', { sw: 3, grain: 'v' });
    for (let x = 672; x < 1312; x += 48) f += line(x, 608, x, 822, { stroke: C.ink, sw: 1.2, op: 0.22 });
    f += box(606, 592, 736, 20, '#a67b50', { sw: 2.6, grain: 'h' });
    // Bamboo support posts on the stall front corners
    for (const px of [622, 1308]) f += box(px, 336, 18, 489, '#b59254', { sw: 2.2, grain: 'v' }) + crease(`M ${px} 420 H ${px + 18} M ${px} 510 H ${px + 18} M ${px} 610 H ${px + 18} M ${px} 720 H ${px + 18}`, 0.45, 1.5);
    return f;
  };
  return {
    floor: 995, sc: 1.48, slots: [605, 1315, 455, 1465, 945],
    pitFg: (c) => counterFront(c),
    draw: (c) => {
      const nt = isNight(sp), dk = sp.time === 'dusk', T = ctxNow(c).T ?? 0;
      // Shopkeeper seat inside the stall behind the counter
      L.ANCHOR.add('zone', { id: 'stall_counter', x: 740, x2: 1120, y: 700, elev: -20, occlude: true });
      L.ANCHOR.add('seat', { type: 'counter', x: 945, y: 700, h: 70, elev: -20, zone: 'stall_counter' });
      // Two taller angled wooden benches cleanly in front of the stall (y > 825), sheltered under the front canopy
      L.ANCHOR.add('seat', { type: 'bench', x: 605, y: 930, h: 88 });
      L.ANCHOR.add('seat', { type: 'bench', x: 455, y: 995, h: 95 });
      L.ANCHOR.add('seat', { type: 'bench', x: 1315, y: 930, h: 88 });
      L.ANCHOR.add('seat', { type: 'bench', x: 1465, y: 995, h: 95 });
      let s = sky(sp.time, W, 680);
      // Distant treeline & village road edge
      let trees = '';
      for (let i = 0; i < 20; i++) trees += circ(i * 110 + 30, 678 - (i % 3) * 14, 52 + (i % 2) * 14, nt ? '#1e2c24' : '#5e7850', { stroke: 'none', op: 0.72 });
      s += midParallax(trees, { bw: W }, c, 0.16);
      s += ground(680, nt ? '#564a3a' : '#b89f76', nt ? '#40362a' : '#9c835c', W);
      // Roadside dusty path on the left curving behind the stall + foreground brick edge patches
      s += path('M -5 708 L 620 682 L 580 745 L -5 785 Z', nt ? '#4a4742' : '#afa696', { stroke: 'none', op: 0.55 });
      for (const [bx, by, bw0] of [[210, 965, 118], [340, 992, 92], [1500, 976, 120], [1640, 948, 95], [910, 976, 86]]) {
        s += rect(bx, by, bw0, 18, nt ? '#5c4234' : '#9e6b4f', { sw: 1.4, op: 0.45, rx: 2 });
        s += line(bx + bw0 * 0.5, by, bx + bw0 * 0.5, by + 18, { stroke: C.ink, sw: 1.1, op: 0.35 });
      }
      // Flanking trees & electric utility pole framing the compact stall
      s += P.tree(145, 720, 1.2) + P.tree(1815, 706, 0.96);
      s += box(1675, 170, 18, 540, '#5b534c', { sw: 2.2, grain: 'v' }) + box(1628, 220, 112, 10, '#4d4640', { sw: 2 }) +
        circ(1642, 216, 4, '#cfd6da', { sw: 1.4 }) + circ(1726, 216, 4, '#cfd6da', { sw: 1.4 }) +
        path('M 1642 216 Q 1780 258 1925 228 M 1726 216 Q 1825 278 1925 252', 'none', { stroke: '#3a342e', sw: 1.6, op: 0.72 });
      // Ground shadow anchoring the stall & canopy seating area
      s += shadowEll(1030, 824, 490, 32, 0.24);
      s += path('M 330 936 L 620 822 L 1340 822 L 1630 936 L 1540 1005 L 420 1005 Z', C.ink, { stroke: 'none', op: nt ? 0.2 : 0.1 });
      // Parked old bicycle leaning beside the stall right side wall
      s += P.bicycle(1545, 775, 0.92);
      // Stall right side wall (compact perspective depth) + propped-open side shutter window
      s += path('M 1320 336 L 1468 358 L 1468 784 L 1320 825 Z', '#4d6a72', { sw: 2.8 });
      for (let i = 1; i < 4; i++) {
        const t = i / 4, lx = 1320 + t * 148, ty = 336 + t * 22, by = 825 - t * 41;
        s += line(lx, ty, lx, by, { stroke: C.ink, sw: 1.2, op: 0.24 });
      }
      // Propped side window & wooden shutter flap
      s += path('M 1356 462 L 1438 472 L 1438 564 L 1356 556 Z', '#2e2118', { sw: 2.2 });
      s += path('M 1356 462 L 1438 472 L 1478 492 L 1396 482 Z', '#7b5838', { sw: 2.2 });
      s += line(1396, 482, 1396, 558, { stroke: '#b59254', sw: 3 }) + line(1478, 492, 1438, 562, { stroke: '#b59254', sw: 3 });
      // Stall front weathered plank body & dark interior opening
      s += box(628, 336, 692, 489, '#5f7f87', { sw: 3, grain: 'v' });
      for (let x = 672; x < 1312; x += 48) s += line(x, 338, x, 822, { stroke: C.ink, sw: 1.2, op: 0.22 });
      s += rect(668, 396, 612, 200, '#35251b', { sw: 2.6 });
      // Inside stall: back wooden shelf, milk tins, glass jars & stacked cups
      s += box(992, 480, 272, 10, '#7c5636', { sw: 2 }) + box(992, 430, 272, 10, '#7c5636', { sw: 2 });
      for (let k = 0; k < 4; k++) s += rect(1006 + k * 38, 446, 26, 34, k % 2 ? '#e6dec8' : '#b7c7cc', { sw: 1.8, rx: 4 });
      for (let k = 0; k < 3; k++) s += rect(1162 + k * 30, 456, 24, 24, '#cbd2d6', { sw: 1.6, rx: 2 });
      // Hanging biscuit/snack packets on the left
      const pktCols = ['#c24d36', '#d8a642', '#4c7c56', '#c24d36'];
      for (let k = 0; k < 3; k++) {
        const px = 702 + k * 36;
        s += line(px + 12, 396, px + 12, 412, { stroke: C.ink, sw: 1.6 });
        for (let j = 0; j < 3; j++) s += rect(px, 412 + j * 27, 24, 23, pktCols[(k + j) % pktCols.length], { sw: 1.6, rx: 3 });
      }
      // Hanging bunch of yellow bananas
      s += g(
        line(0, -34, 0, -14, { sw: 2.6 }) +
        path('M -18 -14 Q -28 10 -20 34 Q -12 36 -10 14 Q -8 -4 -4 -14 Z', '#d9a938', { sw: 2 }) +
        path('M -8 -14 Q -14 14 -6 40 Q 2 42 4 14 Q 6 -4 8 -14 Z', '#e2b846', { sw: 2 }) +
        path('M 4 -14 Q 4 14 12 38 Q 20 36 18 10 Q 16 -6 12 -14 Z', '#d4a234', { sw: 2 }) +
        path('M -20 -15 Q 0 -22 18 -14 L 16 -8 Q 0 -13 -18 -8 Z', '#6b5228', { sw: 1.8 }),
        'translate(1118 430)'
      );
      // Outer bamboo support poles for the extended front canopy (framing both benches!)
      for (const px of [340, 1602]) {
        s += shadowEll(px + 9, 982, 24, 8, 0.2) +
          box(px, 396, 18, 586, '#b59254', { sw: 2.2, grain: 'v' }) +
          crease(`M ${px} 490 H ${px + 18} M ${px} 590 H ${px + 18} M ${px} 690 H ${px + 18} M ${px} 790 H ${px + 18} M ${px} 890 H ${px + 18}`, 0.45, 1.4);
      }
      // Sloped bamboo canopy side rafters connecting stall corners to front canopy poles
      s += path('M 626 350 L 348 404 M 1318 350 L 1610 404', 'none', { stroke: '#9f7c44', sw: 8, cap: 'round' }) +
        path('M 626 350 L 348 404 M 1318 350 L 1610 404', 'none', { stroke: C.ink, sw: 1.8, op: 0.55, cap: 'round' });
      // Sloped corrugated tin roof (main roof + side gable eave) with subtle rust patches
      s += path('M 1324 224 L 1430 250 L 1492 358 L 1384 338 Z', nt ? '#323c48' : '#65737d', { sw: 2.8 });
      s += path('M 548 338 L 1384 338 L 1324 224 L 616 224 Z', nt ? '#3c4854' : '#7b8a94', { sw: 3 });
      for (let i = 0; i <= 20; i++) {
        const t = i / 20, tx = 616 + t * 708, bx = 548 + t * 836;
        s += line(tx, 226, bx, 336, { stroke: C.ink, sw: 1.4, op: 0.28 });
      }
      s += path('M 710 242 L 780 242 L 760 296 L 690 296 Z M 1120 264 L 1210 264 L 1236 322 L 1138 322 Z', '#96583b', { stroke: 'none', op: 0.35 });
      s += line(616, 224, 1324, 224, { sw: 3.4 }) + line(548, 338, 1384, 338, { sw: 3.2 });
      // Attached extended front tin canopy (সামনের ছাউনি) overhanging the two benches
      s += path('M 548 338 L 1384 338 L 1624 398 L 336 398 Z', nt ? '#35404b' : '#6f7e89', { sw: 2.8 });
      for (let i = 0; i <= 24; i++) {
        const t = i / 24, tx = 548 + t * 836, bx = 336 + t * 1288;
        s += line(tx, 340, bx, 396, { stroke: C.ink, sw: 1.4, op: 0.26 });
      }
      s += path('M 336 398 L 1624 398 L 1624 410 L 336 410 Z', nt ? '#2b333c' : '#5b6872', { sw: 2.4 });
      // Signboard (above the front canopy seam, fully visible!)
      s += box(792, 274, 376, 48, '#f4efe3', { sw: 2.4, rx: 4 }) + text(980, 309, sp.sign ?? 'চায়ের টং দোকান', { size: 30 });
      // Hanging swinging bulb suspended under the front canopy center + dusk/night glow
      const swg = (Math.sin(T * 2.0) * 3.5).toFixed(2);
      s += g(line(0, 0, 0, 48, { sw: 2 }) + circ(0, 54, 11, nt || dk ? '#fff0a6' : '#f4efe3', { sw: 2 }), `translate(980 410) rotate(${swg} 0 0)`);
      if (nt || dk) s += softGlow(980, 464, 340, '#ffd478', nt ? 0.65 : 0.42, { mid: '#ff9638' });
      // Two taller angled wooden benches cleanly in front of the stall (never intersecting the stall wall)
      const drawBenchLeft = () => (
        shadowEll(525, 982, 210, 26, 0.22) +
        box(588, 846, 15, 90, '#5a3820', { sw: 2 }) + box(642, 858, 15, 90, '#5a3820', { sw: 2 }) +
        box(366, 932, 17, 94, '#6a4428', { sw: 2.2 }) + box(430, 950, 17, 94, '#6a4428', { sw: 2.2 }) +
        line(438, 1002, 648, 914, { stroke: '#5a3820', sw: 7.5 }) + line(438, 1002, 648, 914, { stroke: C.ink, sw: 1.6, op: 0.42 }) +
        line(374, 990, 438, 1010, { stroke: '#6a4428', sw: 6.5 }) + line(596, 904, 648, 916, { stroke: '#5a3820', sw: 6 }) +
        path('M 580 830 L 660 844 L 444 940 L 352 920 Z', '#8a5a3a', { sw: 2.6 }) +
        path('M 352 920 L 444 940 L 444 960 L 352 940 Z', '#633e24', { sw: 2.4 }) +
        path('M 444 940 L 660 844 L 660 862 L 444 960 Z', '#70472a', { sw: 2.4 }) +
        line(398, 930, 620, 837, { stroke: C.ink, sw: 1.2, op: 0.3 })
      );
      const drawBenchRight = () => (
        shadowEll(1395, 982, 210, 26, 0.22) +
        box(1317, 846, 15, 90, '#5a3820', { sw: 2 }) + box(1263, 858, 15, 90, '#5a3820', { sw: 2 }) +
        box(1537, 932, 17, 94, '#6a4428', { sw: 2.2 }) + box(1473, 950, 17, 94, '#6a4428', { sw: 2.2 }) +
        line(1482, 1002, 1272, 914, { stroke: '#5a3820', sw: 7.5 }) + line(1482, 1002, 1272, 914, { stroke: C.ink, sw: 1.6, op: 0.42 }) +
        line(1546, 990, 1482, 1010, { stroke: '#6a4428', sw: 6.5 }) + line(1324, 904, 1272, 916, { stroke: '#5a3820', sw: 6 }) +
        path('M 1340 830 L 1260 844 L 1476 940 L 1568 920 Z', '#8a5a3a', { sw: 2.6 }) +
        path('M 1568 920 L 1476 940 L 1476 960 L 1568 940 Z', '#633e24', { sw: 2.4 }) +
        path('M 1476 940 L 1260 844 L 1260 862 L 1476 960 Z', '#70472a', { sw: 2.4 }) +
        line(1522, 930, 1300, 837, { stroke: C.ink, sw: 1.2, op: 0.3 })
      );
      s += drawBenchLeft() + drawBenchRight();
      // Subtle dry leaves & grass tufts on ground
      for (const [gx, gy] of [[220, 880], [290, 945], [855, 940], [1110, 948], [1680, 912], [1740, 962]]) {
        s += path(`M ${gx} ${gy} q -4 -14 -8 -18 M ${gx} ${gy} q 1 -16 2 -22 M ${gx} ${gy} q 6 -12 10 -15`, 'none', { stroke: nt ? '#364430' : '#6f854d', sw: 2, cap: 'round', op: 0.65 });
      }
      return s + extras(sp.extras, c, { y: 780, xs: [1620, 260], s: 0.9 });
    }
  };
};

B.kobiraj_hut = (sp) => {
  const slots = [720, 1180, 950, 520];
  return {
    floor: 985, sc: 1.5, slots, indoor: true,
    draw: (c) => {
      const T = ctxNow(c).T ?? 0;
      const es = c?.envState ?? {};
      const eerie = !!(es.eerie || sp.eerie);
      const flicker = !!(es.flicker || sp.flicker);
      const lampOff = !!(es.lampOff || sp.lampOff);
      const doorShut = es.doorOpen === false || sp.doorOpen === false;
      // Floor mat seat anchors for Hekmat (left) and Stranger/Jinn (right)
      L.ANCHOR.add('seat', { type: 'mat', x: 720, y: 985, h: 12 });
      L.ANCHOR.add('seat', { type: 'mat', x: 1180, y: 985, h: 12 });
      // Mud & bamboo-woven hut walls + dark earth floor
      const wallCol = eerie ? '#1a2230' : '#4a3528', wallDark = eerie ? '#101620' : '#2f2017';
      const floorCol = eerie ? '#181c24' : '#523c2c', floorDark = eerie ? '#0e1118' : '#3a291d';
      let s = roomShell(W, wallCol, wallDark, floorCol, floorDark, 825);
      // Bamboo-mat wall texture lines & tin roof rafters
      for (let x = 80; x < W; x += 120) s += line(x, 60, x, 825, { stroke: C.ink, sw: 1.4, op: 0.22 });
      s += box(0, 0, W, 86, eerie ? '#141a24' : '#2e2118', { sw: 3 }) +
        box(0, 72, W, 22, eerie ? '#263042' : '#5e422e', { sw: 2.4, grain: 'h' });
      // Left wooden door (slightly ajar with moonlight bamboo outside, or slammed shut!)
      L.ANCHOR.add('door', { x: 290, y: 825, w: 220, h: 520, open: !doorShut });
      s += rect(170, 295, 240, 530, '#141824', { sw: 3 });
      if (!doorShut) {
        s += rect(174, 299, 232, 522, eerie ? '#1b2d44' : '#243044', { stroke: 'none' });
        for (const bx of [210, 255, 315]) s += line(bx, 305, bx + 12, 820, { stroke: '#101a16', sw: 10, op: 0.7 });
        s += path('M 170 295 L 330 315 L 330 805 L 170 825 Z', '#4d3524', { sw: 2.8, grain: 'v' });
      } else {
        s += box(170, 295, 240, 530, '#4a3222', { sw: 3, grain: 'v' }) +
          box(366, 540, 14, 42, '#8c7a62', { sw: 1.8 });
      }
      // Back wall wooden shelf with red-cloth wrapped punthi & brass ghoti
      s += box(620, 420, 680, 18, '#5c3f2b', { sw: 2.4, grain: 'h' });
      s += rect(665, 358, 120, 62, '#7d1818', { sw: 2.4, rx: 6 }) +
        line(700, 358, 700, 420, { stroke: '#d4a24c', sw: 3 }) +
        line(750, 358, 750, 420, { stroke: '#d4a24c', sw: 3 });
      s += path('M 840 420 Q 828 386 846 370 L 866 370 Q 884 386 872 420 Z', '#b88b3a', { sw: 2.2 }) +
        rect(846, 358, 20, 12, '#cfa14a', { sw: 1.8, rx: 2 });
      for (let k = 0; k < 4; k++) s += rect(930 + k * 54, 376, 32, 44, ['#4b5e4d', '#6e3a32', '#3a4b63', '#5c4e38'][k], { sw: 1.8, rx: 5 });
      // Hanging fake amulets, black threads & dried roots on back wall
      s += line(580, 220, 1340, 220, { stroke: '#231b16', sw: 3 });
      for (let i = 0; i < 9; i++) {
        const ax = 610 + i * 86;
        const sway = Math.sin(T * (eerie ? 4.2 : 1.6) + i * 0.9) * (eerie ? 6 : 2);
        s += g(
          line(0, 0, 0, 48 + (i % 3) * 14, { stroke: '#1c1816', sw: 2 }) +
          (i % 2 === 0
            ? rect(-6, 48 + (i % 3) * 14, 12, 24, '#b88a38', { sw: 1.6, rx: 3 })
            : path(`M 0 ${48 + (i % 3) * 14} q -8 18 -4 34 m 4 -34 q 8 16 6 30`, 'none', { stroke: '#6b4e34', sw: 3.5, cap: 'round' })),
          `translate(${ax} 220) rotate(${sway.toFixed(2)})`
        );
      }
      // Woven shitalpati floor mat
      s += shadowEll(950, 992, 460, 28, 0.28) +
        path('M 520 936 L 1380 936 L 1430 1012 L 470 1012 Z', eerie ? '#4c524a' : '#b89a64', { sw: 2.6 });
      for (let x = 540; x < 1380; x += 44) s += line(x, 938, x + (x - 950) * 0.08, 1010, { stroke: C.ink, sw: 1.1, op: 0.22 });
      s += line(498, 974, 1402, 974, { stroke: '#7a3428', sw: 3.5, op: 0.65 });
      // Center clay oil lamp + incense burner
      s += path('M 922 968 Q 950 982 978 968 L 968 954 L 932 954 Z', '#8c4e32', { sw: 2.2 });
      if (!lampOff) {
        const flH = (flicker ? 26 + Math.sin(T * 19) * 9 : 20 + Math.sin(T * 7) * 3);
        const flX = flicker ? Math.sin(T * 14) * 5 : Math.sin(T * 5) * 1.5;
        s += path(`M 944 954 Q ${(940 + flX).toFixed(1)} ${(954 - flH * 0.6).toFixed(1)} ${(950 + flX).toFixed(1)} ${(954 - flH).toFixed(1)} Q ${(960 + flX).toFixed(1)} ${(954 - flH * 0.6).toFixed(1)} 956 954 Z`, '#ff9e2c', { sw: 1.4 }) +
          circ(950 + flX * 0.5, 948, 5, '#fff3b0', { stroke: 'none' });
      }
      s += box(1002, 956, 28, 14, '#705848', { sw: 1.8, rx: 3 });
      for (let i = 0; i < 3; i++) {
        const ph = (T * 0.5 + i * 0.33) % 1;
        const drift = (eerie || flicker) ? ph * 48 : Math.sin(T * 2.5 + i) * 8;
        const sx = 1016 + drift, sy = 950 - ph * 76;
        s += path(`M ${sx.toFixed(1)} ${sy.toFixed(1)} q 6 -12 0 -22`, 'none', { stroke: eerie ? '#8ecae6' : '#e6dfd3', sw: 2.4 - ph, op: 0.45 * (1 - ph), cap: 'round' });
      }
      return s;
    },
    post: (c) => {
      const es = c?.envState ?? {};
      const eerie = !!(es.eerie || sp.eerie);
      const flicker = !!(es.flicker || sp.flicker);
      const lampOff = !!(es.lampOff || sp.lampOff);
      if (lampOff) return `<rect width="${W}" height="${H}" fill="#05060a" opacity="0.88"/>`;
      if (eerie) {
        return `<rect width="${W}" height="${H}" fill="#091628" opacity="0.34" style="mix-blend-mode:multiply"/>` +
          softGlow(1180, 620, 460, '#4cc9f0', 0.24, { mid: '#235a8c' }) +
          softGlow(1180, 520, 140, '#ff003c', 0.18, { mid: '#8b0020' });
      }
      const pulse = flicker ? 0.36 + 0.14 * Math.sin((c?.T ?? 0) * 16) : 0.48;
      return softGlow(950, 910, 480, '#ffae42', pulse, { mid: '#d96b27' });
    }
  };
};

B.fine_dining = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(3840, '#4a322e', '#34221e', '#5a3a2c', '#442a1e', 795);
  s += winBox(320, 150, 460, 380, sp, { curtain: '#8c2e38', city: true }) + winBox(3060, 150, 460, 380, sp, { curtain: '#8c2e38', city: true });
  for (const tx of [1020, 1820, 2620]) {
    s += chair(tx - 60, 825, '#6a2e2e', -1) + table(tx, 825, 220, 120, '#f4efe3') + chair(tx + 280, 825, '#6a2e2e', 1);
    s += rect(tx + 104, 665, 12, 40, '#fff4e0', { sw: 1.8 }) + (nt ? circ(tx + 110, 658, 6, '#ff9922', { stroke: 'none' }) : '');
  }
  return s;
}, () => [[1130, 660, 340], [1930, 660, 360], [2730, 660, 340]]);

B.fast_food = inScene(W, 995, 1.55, [760, 1140, 480, 1460], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#f6e8cc', '#e8d4ae', '#d4c6b2', '#beb09c', 795);
  s += rect(460, 150, 980, 160, '#222834', { sw: 3, rx: 6 }) + rect(500, 180, 260, 100, '#e0423a', { sw: 2 }) + rect(800, 180, 260, 100, '#f6b828', { sw: 2 }) + rect(1100, 180, 300, 100, '#3b9a5a', { sw: 2 });
  s += rect(460, 520, 980, 275, '#d0342c', { sw: 3 }) + rect(450, 505, 1000, 24, '#f6d24c', { sw: 2.4 });
  s += neonSign(240, 240, sp.sign ?? 'BURGER', '#ff4d66', nt);
  s += sofa(1520, 800, 300, '#d0342c') + table(1540, 830, 180, 90, '#f4efe3');
  return s;
}, () => [[950, 240, 600, '#ffd478', 0.72]]);

B.bakery = inScene(W, 995, 1.55, [760, 1140, 480, 1460], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#f6dce4', '#ebd0d8', '#d8c4ae', '#c0ac96', 795);
  s += shelf(140, 795, 380, 420, 4, '#b8844c') + rect(580, 480, 760, 315, '#f4efe3', { sw: 3 }) + rect(600, 495, 720, 150, '#d8f0f8', { sw: 2.4 });
  for (let cx = 660; cx < 1260; cx += 160) s += rect(cx, 560, 84, 52, '#f49ab8', { sw: 2, rx: 4 });
  s += rect(1460, 540, 320, 255, '#c89a64', { sw: 2.8 }) + rect(1540, 460, 120, 80, '#4a5260', { sw: 2.4 });
  return s;
}, () => [[960, 540, 520, '#ffe8b8', 0.72]]);

B.ice_cream_parlor = inScene(W, 995, 1.55, [760, 1140, 480, 1460], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#dff2f8', '#c8e4ee', '#f2e8dc', '#ded2c4', 795);
  s += neonSign(960, 210, sp.sign ?? 'ICE CREAM', '#ff5ea8', nt);
  s += rect(520, 510, 880, 285, '#f8b4cc', { sw: 3, rx: 10 }) + rect(560, 530, 800, 110, '#e8f6fc', { sw: 2.4 });
  for (let i = 0; i < 5; i++) s += rect(590 + i * 150, 560, 110, 60, ['#a8d878', '#f28ca8', '#fff4d8', '#f6c94c', '#8fd0ee'][i], { sw: 2, rx: 6 });
  s += table(160, 820, 200, 110, '#f4efe3') + chair(120, 820, '#ff88b0', -1) + chair(400, 820, '#88d0e8', 1);
  return s;
}, () => [[960, 230, 580, '#ff98d4', 0.65]]);

B.food_court = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], (sp) => {
  let s = roomShell(3840, '#e8e4dc', '#d4d0c6', '#c6c0b4', '#afa89c', 795);
  for (let i = 0; i < 4; i++) {
    const x = 180 + i * 900;
    s += rect(x, 260, 740, 460, ['#d0342c', '#3b7a5a', '#e0703a', '#2f6b8a'][i], { sw: 3 }) + rect(x + 60, 320, 620, 110, '#222834', { sw: 2.4 });
    s += rect(x + 40, 560, 660, 160, '#f4efe3', { sw: 2.6 });
  }
  for (const tx of [600, 1500, 2400, 3300]) s += table(tx, 840, 220, 115, '#e0d4be') + chair(tx - 50, 845, '#e0703a', -1) + chair(tx + 270, 845, '#2f6b8a', 1);
  return s;
}, () => [[600, 200, 520], [1500, 200, 520], [2400, 200, 520], [3300, 200, 520]]);

B.food_cart = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = sky(sp.time, 3840, 690) + ground(690, '#7e828a', '#686c74', 3840) + skyline(3840, 690, nt, 3);
  s += rect(1440, 360, 960, 360, '#e0703a', { sw: 3, rx: 14 }) + rect(1520, 400, 540, 180, '#2c2420', { sw: 2.6 }) + rect(1440, 580, 960, 140, '#f6c94c', { sw: 3 });
  s += circ(1620, 740, 54, '#2c323e', { sw: 3 }) + circ(2220, 740, 54, '#2c323e', { sw: 3 });
  s += P.lamp_post(900, 690) + P.lamp_post(2900, 690);
  return s;
});

B.rooftop_restaurant = outScene(3840, 990, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = sky(sp.time, 3840, 680) + skyline(3840, 680, nt, 11);
  s += rect(-5, 680, 3850, 405, '#7e6652', { sw: 3 }) + rect(-5, 580, 3850, 100, '#4a3c34', { sw: 2.8 });
  s += fairyLights(200, 3640, 220, 60, nt, 100);
  for (const tx of [800, 1800, 2800]) s += table(tx, 810, 220, 115, '#f4efe3') + chair(tx - 50, 815, '#5a3a26', -1) + chair(tx + 270, 815, '#5a3a26', 1) + plantPot(tx + 400, 760, 0.9);
  return s;
});

B.local_hotel = inScene(W, 995, 1.55, [760, 1140, 480, 1460], (sp) => {
  let s = roomShell(W, '#d6e4e6', '#c0d2d4', '#a8a298', '#908a80', 795);
  s += rect(140, 520, 520, 275, '#7b4d2f', { sw: 3 });
  for (let x = 220; x < 600; x += 140) s += ell(x, 510, 54, 24, '#b8c4cc', { sw: 2.6 });
  s += table(860, 820, 320, 120, '#b8c4cc') + chair(800, 825, '#4f86c6', -1) + chair(1240, 825, '#4f86c6', 1);
  s += rect(1480, 520, 220, 275, '#f4f6f8', { sw: 2.6 }) + rect(1510, 300, 180, 140, '#e8f4fc', { sw: 2.4 });
  return s;
}, () => [[960, 140, 620, '#e8f6ff', 0.78]]);

B.juice_bar = outScene(W, 990, 1.5, [760, 1160, 500, 1420], (sp) => {
  let s = sky(sp.time, W, 680) + ground(680, '#c8b288', '#b09a70', W);
  s += rect(460, 300, 1000, 380, '#d98a3c', { sw: 3 }) + path('M 420 300 L 1500 300 L 1440 230 L 480 230 Z', '#3b9a5a', { sw: 3 });
  s += rect(480, 520, 960, 160, '#b06424', { sw: 3 });
  for (let i = 0; i < 4; i++) s += circ(620 + i * 110, 495, 22, ['#f6b82c', '#d0342c', '#4c8c38', '#e0703a'][i], { sw: 2 });
  s += rect(1160, 440, 54, 80, '#d8f0f8', { sw: 2.2, rx: 6 });
  return s;
});

B.sweet_shop = inScene(W, 995, 1.55, [760, 1140, 480, 1460], (sp) => {
  let s = roomShell(W, '#f6e4be', '#e8d09e', '#d6c2a2', '#bfa888', 795);
  s += rect(340, 440, 1240, 355, '#c9352b', { sw: 3 }) + rect(380, 460, 1160, 190, '#e8f6fc', { sw: 2.6 });
  for (let x = 440; x < 1460; x += 180) s += rect(x, 540, 130, 56, '#f6d24c', { sw: 2, rx: 4 });
  s += rect(680, 150, 560, 80, '#7b4d2f', { sw: 3, rx: 6 }) + text(960, 202, sp.sign ?? 'মাতৃ ভাণ্ডার মিষ্টান্ন', { size: 32, fill: '#f6d24c' });
  return s;
}, () => [[960, 500, 620, '#ffd478', 0.78]]);

B.vegetable_market = outScene(3840, 990, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  let s = sky(sp.time, 3840, 680) + ground(680, '#b09874', '#9a8260', 3840);
  for (let i = 0; i < 6; i++) {
    const x = 140 + i * 620;
    s += rect(x, 420, 480, 260, '#8a623c', { sw: 3 }) + path(`M ${x - 30} 420 L ${x + 510} 420 L ${x + 470} 350 L ${x + 10} 350 Z`, i % 2 ? '#3b7a5a' : '#e0703a', { sw: 2.6 });
    for (let k = 0; k < 8; k++) s += circ(x + 55 + k * 52, 520, 22, ['#d0342c', '#4c8c38', '#f6b82c'][k % 3], { sw: 2 });
  }
  return s;
});

B.supermarket = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], () => {
  let s = roomShell(3840, '#eef2f6', '#dce2e8', '#cfd6dc', '#b8c0c8', 795);
  for (let i = 0; i < 4; i++) s += shelf(260 + i * 860, 795, 580, 440, 4, '#3a5a8a');
  s += rect(2960, 560, 640, 235, '#2f6b8a', { sw: 3 }) + rect(3160, 470, 120, 90, '#222834', { sw: 2.4 });
  return s;
}, () => [[600, 120, 620, '#ffffff', 0.65], [1800, 120, 620, '#ffffff', 0.65], [3000, 120, 620, '#ffffff', 0.65]]);

B.sidewalk_cafe = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = sky(sp.time, 3840, 680) + ground(680, '#a69e92', '#8e867a', 3840);
  s += rect(200, 220, 3440, 460, '#d8c2a4', { sw: 3 });
  for (let x = 420; x < 3420; x += 680) {
    s += winBox(x, 280, 320, 280, sp, { sunbeam: false }) + table(x + 360, 780, 180, 100, '#7b4d2f') + chair(x + 310, 785, '#4a3220', -1) + chair(x + 590, 785, '#4a3220', 1);
    s += path(`M ${x + 340} 540 Q ${x + 450} 460 ${x + 560} 540 Z`, '#c9352b', { sw: 2.6 }) + line(x + 450, 540, x + 450, 680, { sw: 4 });
  }
  if (nt) s += P.lamp_post(1100, 680) + P.lamp_post(2700, 680);
  return s;
});

// ===========================================================================
// 3. অফিস, কর্মক্ষেত্র ও বাণিজ্যিক স্থান (Office, Workspace & Commercial) — 31 to 45
// ===========================================================================
B.open_office = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(3840, '#e8eef2', '#d4dce2', '#b8c0c8', '#a0a8b0', 795);
  s += winBox(180, 120, 780, 420, sp, { panes: 4, city: true }) + winBox(2880, 120, 780, 420, sp, { panes: 4, city: true });
  for (const dx of [1080, 1860, 2400]) {
    s += table(dx, 800, 420, 130, '#e8e2d6') + rect(dx + 140, 560, 140, 88, '#2c323e', { sw: 2.6, rx: 4 }) + rect(dx + 148, 568, 124, 72, nt ? '#7ac8f8' : '#cfe4f2', { sw: 1.4 });
  }
  s += plantPot(1680, 800, 1);
  return s;
}, () => [[1280, 500, 480, '#bfe6ff', 0.65], [2060, 500, 480, '#bfe6ff', 0.65], [2600, 500, 480, '#bfe6ff', 0.65]]);

B.conference_room = inScene(W, 1000, 1.55, [760, 1140, 480, 1460], (sp) => {
  let s = roomShell(W, '#e4e8ec', '#cfd6dc', '#9ca4ae', '#848c96', 795);
  s += rect(520, 160, 880, 320, '#fbf8f0', { sw: 3.5, rx: 4 }) + rect(560, 200, 260, 240, '#e8f0f6', { sw: 1.8 });
  s += table(480, 835, 960, 130, '#6a4428');
  for (const cx of [580, 780, 960, 1140, 1340]) s += chair(cx, 835, '#2c323e');
  return s;
}, () => [[960, 140, 640, '#e8f6ff', 0.72]]);

B.boss_cabin = inScene(W, 1000, 1.55, [760, 1180, 500, 1440], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#dfd4c2', '#cbbca6', '#8a5a3a', '#704428', 795);
  s += winBox(160, 120, 520, 420, sp, { city: true, panes: 3 }) + shelf(1380, 795, 380, 480, 5, '#5a3820');
  s += rect(740, 670, 520, 140, '#5a3820', { sw: 3, rx: 6 }) + chair(1000, 740, '#2c2420');
  s += rect(820, 575, 130, 70, '#2c323e', { sw: 2.4 }) + (nt ? circ(1180, 610, 18, '#ffe690', { sw: 2 }) : '');
  return s;
}, () => [[1180, 610, 460, '#ffd478', 0.75]]);

// Luxury Gulshan/Banani Corporate Boss Cabin (3-layer bg/mid/fg, full y=-680..1720 for 9:16 Podcast Two-Shot)
B.boss_cabin_podcast = (sp) => {
  const fl = 1000, sc = 1.48;
  return {
    floor: fl, sc, bw: W, indoor: true,
    slots: { left: 755, mid: 960, right: 1165, door: 1350 },
    draw: (c) => {
      const T = c?.T ?? c?.t ?? 0;
      const es = c?.envState ?? {};
      const nt = isNight(sp);
      const posterGlow = !!es.posterGlow;
      const doorOpen = es.doorOpen === true || sp.doorOpen === true;
      // Register seats & glass door anchors cleanly
      L.ANCHOR.add('seat', { type: 'chair', x: 755, y: fl, h: 98 });
      L.ANCHOR.add('seat', { type: 'chair', x: 1165, y: fl, h: 90 });
      L.ANCHOR.add('door', { x: 1345, y: 860, w: 175, h: 460, open: doorOpen });

      const gid = uid('bcp');
      let s = `<defs>
        <linearGradient id="${gid}_wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3340"/><stop offset="0.35" stop-color="#dcd5c9"/><stop offset="1" stop-color="#c4baaa"/></linearGradient>
        <linearGradient id="${gid}_sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${nt ? '#0f172a' : '#8ecae6'}"/><stop offset="0.55" stop-color="${nt ? '#1e293b' : '#fde2b8'}"/><stop offset="1" stop-color="${nt ? '#334155' : '#f4a261'}"/></linearGradient>
        <linearGradient id="${gid}_flr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfd7ca"/><stop offset="0.45" stop-color="#cbbba4"/><stop offset="1" stop-color="#9e8b74"/></linearGradient>
        <linearGradient id="${gid}_glz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.24"/><stop offset="0.5" stop-color="#e0f2fe" stop-opacity="0.06"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.18"/></linearGradient>
        <radialGradient id="${gid}_spot" cx="0.5" cy="0" r="0.85"><stop offset="0" stop-color="#fff3c4" stop-opacity="0.45"/><stop offset="0.6" stop-color="#ffe8a3" stop-opacity="0.12"/><stop offset="1" stop-color="#ffe8a3" stop-opacity="0"/></radialGradient>
      </defs>`;

      // Full vertical wall + glossy marble/tile floor (covers y=-680..1720 for 9:16)
      s += rect(-240, -680, W + 480, 1540, `url(#${gid}_wall)`, { stroke: 'none' });
      s += rect(-240, 860, W + 480, 880, `url(#${gid}_flr)`, { sw: 3 });
      // Subtle floor tile grid perspective
      for (let fx = 280; fx <= 1640; fx += 220) {
        s += line(fx, 860, fx + (fx - 960) * 0.45, 1720, { stroke: '#8d7a64', sw: 1.6, op: 0.28 });
      }
      s += line(-240, 960, W + 240, 960, { stroke: '#8d7a64', sw: 1.5, op: 0.22 });
      s += line(-240, 1120, W + 240, 1120, { stroke: '#8d7a64', sw: 1.5, op: 0.18 });
      // Baseboard trim
      s += rect(-240, 842, W + 480, 18, '#4a3525', { sw: 2.2 });

      // Architectural ceiling soffit & warm-white LED recessed spotlights (y=-680..220)
      s += rect(-240, -680, W + 480, 840, '#242a34', { sw: 2.5 });
      s += rect(360, 132, 1200, 34, '#363f4d', { rx: 4, sw: 2.4 });
      // Linear LED strip
      s += rect(460, 158, 1000, 8, '#fff7dc', { rx: 4, stroke: 'none' });
      for (const lx of [580, 780, 960, 1140, 1340]) {
        s += ell(lx, 150, 24, 6, '#fff3c4', { sw: 1.6, stroke: '#1e242b' });
        s += path(`M ${lx - 22} 156 L ${lx + 22} 156 L ${lx + 115} 860 L ${lx - 115} 860 Z`, `url(#${gid}_spot)`, { stroke: 'none' });
      }

      // 1. Background: Floor-to-ceiling Glass Wall + Dhaka Gulshan/Banani Skyline (x=470..1240, y=172..842)
      s += rect(470, 172, 770, 670, `url(#${gid}_sky)`, { sw: 3.5, stroke: '#1e242b' });
      if (!nt) {
        s += circ(1040, 295, 48, '#fff3b0', { stroke: 'none', op: 0.85 });
        s += circ(1040, 295, 86, '#ffd166', { stroke: 'none', op: 0.25 });
      }
      // Dhaka high-rise towers in skyline
      const towers = [
        [490, 390, 68, 452, '#5c6b7a'], [550, 320, 78, 522, '#495867'], [622, 430, 60, 412, '#6c7a89'],
        [676, 275, 86, 567, '#3d4d5c'], [758, 355, 74, 487, '#526373'], [826, 300, 92, 542, '#415161'],
        [914, 380, 68, 462, '#5c6c7c'], [978, 258, 84, 584, '#364654'], [1058, 345, 76, 497, '#4c5d6d'],
        [1130, 410, 96, 432, '#5e6f80'],
      ];
      for (const [tx, ty, tw, th, tc] of towers) {
        s += rect(tx, ty, tw, th, tc, { sw: 1.8, stroke: '#2c3844', op: 0.88 });
        // Glass window grid lines on towers
        for (let wy = ty + 18; wy < 832; wy += 24) {
          s += line(tx + 8, wy, tx + tw - 8, wy, { stroke: nt ? '#ffd166' : '#dbeafe', sw: 2.2, op: nt ? 0.45 : 0.32 });
        }
      }
      // Diagonal glass glare & sleek dark-bronze window mullions
      s += path('M 520 172 L 660 172 L 540 842 L 470 842 Z', `url(#${gid}_glz)`, { stroke: 'none' });
      s += path('M 900 172 L 1010 172 L 870 842 L 770 842 Z', `url(#${gid}_glz)`, { stroke: 'none' });
      for (const mx of [470, 725, 980, 1240]) {
        s += rect(mx - 6, 172, 12, 670, '#1e242b', { sw: 1.5 });
      }
      s += rect(470, 172, 770, 14, '#1e242b', { stroke: 'none' });

      // 2. Frosted Glass Partition & Cabin Glass Door on Right (x=1240..1680)
      s += rect(1240, 172, 440, 670, '#cfd8e3', { sw: 3, stroke: '#1e242b' });
      // Blurred silhouettes of outside office employees at desks
      for (const sx of [1480, 1605]) {
        s += rect(sx - 34, 595, 68, 42, '#94a3b8', { rx: 4, stroke: 'none', op: 0.42 });
        s += circ(sx, 535, 22, '#94a3b8', { stroke: 'none', op: 0.42 });
        s += rect(sx - 26, 560, 52, 58, '#94a3b8', { rx: 12, stroke: 'none', op: 0.42 });
      }
      // Frosted horizontal privacy band
      s += rect(1242, 430, 436, 150, '#e2e8f0', { stroke: 'none', op: 0.45 });
      // Cabin Glass Door (x=1260..1430, y=380..860)
      s += rect(1260, 380, 170, 480, doorOpen ? '#bfe0f2' : '#dbe7f0', { sw: 4, stroke: '#1e242b', op: doorOpen ? 0.55 : 0.85 });
      if (doorOpen) {
        s += path('M 1260 380 L 1375 405 L 1375 835 L 1260 860 Z', '#e2eff7', { sw: 3.5, stroke: '#1e242b', op: 0.72 });
        s += rect(1354, 600, 8, 52, '#d4af37', { rx: 3, sw: 1.8 });
      } else {
        s += rect(1276, 595, 8, 62, '#d4af37', { rx: 3, sw: 1.8 });
      }

      // 3. Midground: Walnut Accent Pillar + "WE ARE A FAMILY" Poster + Bookshelf + Awards + Monstera Plant
      // Left walnut wall panel & modern bookshelf (x=470..715)
      s += rect(470, 172, 245, 670, '#5a3824', { sw: 3 });
      // Shelf tiers
      for (const sy of [330, 470, 610, 750]) {
        s += rect(484, sy, 215, 14, '#3d2415', { sw: 2.2 });
      }
      // Business books on top & third shelves
      const bkCols = ['#1d3557', '#6a040f', '#2a9d8f', '#d4af37', '#334155', '#8a5a3a'];
      for (let i = 0; i < 6; i++) {
        s += rect(496 + i * 24, 266 + (i % 2) * 8, 20, 64 - (i % 2) * 8, bkCols[i], { rx: 2, sw: 1.8 });
      }
      for (let i = 0; i < 5; i++) {
        s += rect(545 + i * 24, 548 + (i % 2) * 6, 20, 62 - (i % 2) * 6, bkCols[(i + 2) % 6], { rx: 2, sw: 1.8 });
      }
      // Golden/Crystal "Best Corporate Leader" trophies on middle shelf (y=470)
      for (const tx of [520, 595]) {
        s += rect(tx - 16, 456, 32, 14, '#1e242b', { rx: 2, sw: 1.8 });
        s += path(`M ${tx - 12} 418 L ${tx + 12} 418 L ${tx + 6} 444 L ${tx - 6} 444 Z`, '#d4af37', { sw: 2 });
        s += rect(tx - 4, 444, 8, 12, '#d4af37', { sw: 1.6 });
        s += circ(tx, 418, 8, '#ffd166', { sw: 1.8 });
      }
      // Framed Certificate on shelf
      s += rect(630, 396, 56, 72, '#fbf8f0', { rx: 2, sw: 3, stroke: '#d4af37' })
        + line(642, 416, 674, 416, { stroke: '#1e242b', sw: 2 })
        + line(642, 428, 674, 428, { stroke: '#64748b', sw: 1.5 })
        + circ(658, 448, 7, '#d4af37', { sw: 1.5 });

      // Center accent wood panel & satirical "WE ARE A FAMILY" framed poster (x=865..1055, y=240..390)
      s += rect(846, 172, 228, 320, '#6a422b', { sw: 3, op: 0.95 });
      if (posterGlow) {
        s += rect(862, 218, 196, 168, '#ffd166', { rx: 10, stroke: 'none', op: 0.48 + 0.16 * Math.sin(T * 6) });
      }
      s += rect(872, 228, 176, 148, '#fbf8ef', { rx: 4, sw: 5, stroke: posterGlow ? '#d4af37' : '#2b211b' });
      s += rect(882, 238, 156, 128, 'none', { rx: 2, sw: 1.8, stroke: '#d4af37' });
      s += path('M 960 278 C 948 264 938 274 948 286 L 960 296 L 972 286 C 982 274 972 264 960 278 Z', '#6a040f', { sw: 1.8 });
      s += text(960, 322, 'WE ARE', { size: 22, fill: '#1e242b' });
      s += text(960, 350, 'A FAMILY', { size: 25, fill: '#6a040f' });

      // Large Ceramic Pot with Monstera Plant in corner (x=1180..1265, y=580..875)
      const swP = Math.sin(T * 1.4) * 2.5;
      s += ell(1222, 878, 42, 10, '#2b211b', { stroke: 'none', op: 0.22 });
      s += path(`M 1192 786 L 1252 786 L 1244 872 L 1200 872 Z`, '#f3ede2', { sw: 2.8 });
      s += rect(1188, 774, 68, 14, '#e5dccb', { rx: 4, sw: 2.6 });
      const leaves = [[1205, 725, -28], [1238, 718, 26], [1222, 680, 4], [1192, 665, -36], [1248, 662, 38]];
      for (const [lx, ly, rot] of leaves) {
        s += path(`M 1222 774 Q ${(1222 + lx) / 2} ${(774 + ly) / 2} ${lx + swP} ${ly}`, 'none', { stroke: '#2d6a4f', sw: 4 });
        s += g(path('M 0 0 C -26 -14 -28 -52 0 -64 C 28 -52 26 -14 0 0 Z', '#40916c', { sw: 2.4 })
          + line(0, -6, 0, -56, { stroke: '#2d6a4f', sw: 1.8 })
          + line(-16, -28, -5, -24, { stroke: '#fbf8f0', sw: 3 })
          + line(16, -34, 5, -30, { stroke: '#fbf8f0', sw: 3 }), `translate(${lx + swP} ${ly}) rotate(${rot})`);
      }

      // 4. Podcast Chairs (Power Dynamic: Plush High-Back Leather Boss Chair vs Simple Visitor Chair)
      // Boss's Plush High-Back Black Leather Executive Chair (x=755, y=1000)
      s += ell(755, 1004, 72, 14, '#2b211b', { stroke: 'none', op: 0.25 });
      s += rect(746, 916, 18, 72, '#9ca3af', { sw: 2.2 })
        + path('M 704 994 L 806 994 M 720 986 L 790 986', 'none', { stroke: '#64748b', sw: 7, cap: 'round' })
        + circ(704, 998, 7, '#1e242b', { sw: 1.6 }) + circ(755, 998, 7, '#1e242b', { sw: 1.6 }) + circ(806, 998, 7, '#1e242b', { sw: 1.6 });
      // High tufted leather backrest behind Boss
      s += rect(692, 622, 118, 290, '#1a1e24', { rx: 24, sw: 3.4 });
      s += rect(704, 636, 94, 240, '#262b33', { rx: 16, sw: 2 });
      s += line(714, 700, 788, 700, { stroke: '#111418', sw: 2.2 }) + line(714, 765, 788, 765, { stroke: '#111418', sw: 2.2 });
      // Leather seat cushion & armrest
      s += rect(696, 892, 118, 30, '#1e242b', { rx: 10, sw: 3 });

      // Rafi's Simpler Metal-Frame Grey Visitor Chair (x=1165, y=1000)
      s += ell(1165, 1004, 56, 12, '#2b211b', { stroke: 'none', op: 0.2 });
      s += line(1128, 914, 1124, 996, { stroke: '#64748b', sw: 6.5 }) + line(1204, 914, 1208, 996, { stroke: '#64748b', sw: 6.5 });
      s += line(1142, 860, 1142, 898, { stroke: '#64748b', sw: 7 }) + line(1196, 860, 1196, 898, { stroke: '#64748b', sw: 7 });
      s += rect(1126, 735, 86, 130, '#6c757d', { rx: 12, sw: 3 });
      s += rect(1116, 896, 96, 22, '#495057', { rx: 7, sw: 2.8 });

      // Ambient indoor floor reflection tint
      if (nt) s += rect(-240, -680, W + 480, 2400, '#091326', { stroke: 'none', op: 0.35 });
      return s;
    },
    fg: (c) => {
      const T = c?.T ?? c?.t ?? 0;
      const es = c?.envState ?? {};
      const st = c?.st ?? {};
      // Glossy Dark Walnut Executive Podcast Desk between Boss (755) and Rafi (1165)
      // Covers seated laps/legs cleanly like a podcast table while upper torsos & faces remain fully visible
      const dx = 716, dw = 488, topY = 848, botY = 1010;
      let f = '';
      f += ell(960, 1014, 260, 16, '#2b211b', { stroke: 'none', op: 0.28 });
      // Desk front panel + walnut grain + base plinth
      f += rect(dx + 14, topY + 20, dw - 28, botY - topY - 20, '#432515', { sw: 3 });
      f += rect(dx + 34, topY + 42, dw - 68, botY - topY - 56, '#58311d', { rx: 4, sw: 2.2, stroke: '#2c170b' });
      f += rect(dx + 14, botY - 14, dw - 28, 14, '#2c170b', { sw: 2.2 });
      // Glossy Dark Walnut Tabletop with specular highlight
      f += rect(dx - 8, topY, dw + 16, 24, '#6b3e26', { rx: 5, sw: 3.2 });
      f += rect(dx + 6, topY + 3, dw - 12, 6, '#9c6644', { rx: 3, stroke: 'none', op: 0.55 });

      // Desk Items on top (y = topY = 848):
      // 1. Silver MacBook (Boss's side, left)
      f += path('M 762 848 L 814 848 L 802 804 L 752 804 Z', '#cbd5e1', { sw: 2.2 });
      f += rect(762, 844, 66, 6, '#94a3b8', { rx: 2, sw: 1.8 });
      f += circ(783, 826, 4, '#f8fafc', { stroke: 'none', op: 0.7 });

      // 2. Pen Holder & Crystal Paperweight
      f += rect(846, 820, 22, 28, '#1e242b', { rx: 3, sw: 2 })
        + line(852, 806, 854, 820, { stroke: '#d4af37', sw: 2.5 })
        + line(860, 808, 859, 820, { stroke: '#4ea8de', sw: 2.5 });
      f += path('M 884 848 L 896 830 L 908 848 Z', '#bae6fd', { sw: 2, op: 0.85 });

      // 3. Golden "MANAGING DIRECTOR" Nameplate (wide plaque with clean padding)
      f += rect(872, topY + 46, 176, 36, '#1e242b', { rx: 4, sw: 2.4, stroke: '#d4af37' });
      f += rect(878, topY + 51, 164, 26, '#d4af37', { rx: 2, sw: 1.4 });
      f += text(960, topY + 68, 'MANAGING DIRECTOR', { size: 11, fill: '#1e242b' });

      // 4. Boss's Smartphone on Desk (vibrates & glows during incoming showroom call!)
      const ring = !!es.phoneRing;
      const vibX = ring ? Math.sin(T * 52) * 3 : 0;
      const vibY = ring ? Math.cos(T * 46) * 2 : 0;
      if (ring) {
        const pulse = 0.55 + 0.35 * Math.sin(T * 12);
        f += ell(948 + vibX, 838 + vibY, 34, 16, '#22c55e', { stroke: '#16a34a', sw: 2.2, op: pulse });
        f += path(`M 924 820 Q 914 810 924 800 M 972 820 Q 982 810 972 800`, 'none', { stroke: '#22c55e', sw: 3, cap: 'round', op: pulse });
      }
      f += rect(932 + vibX, 840 + vibY, 32, 9, ring ? '#4ade80' : '#1e293b', { rx: 3, sw: 2 });

      // 5. Rafi's Performance Report File on desk
      const rafiHolding = !!(st.rafi?.prop?.name === 'file');
      if (es.reportOnDesk && !rafiHolding) {
        f += path('M 984 848 L 1046 848 L 1036 836 L 978 836 Z', '#f8fafc', { sw: 2 });
        f += path('M 982 843 L 1044 843 L 1034 833 L 976 833 Z', '#3b82f6', { sw: 2.2 });
      }

      // 6. Rafi's Office ID Card placed beside MANAGING DIRECTOR nameplate (at 2:20!)
      if (es.idCardOnDesk) {
        f += path('M 1054 846 Q 1084 858 1110 846', 'none', { stroke: '#1d3557', sw: 3.5 });
        f += rect(1058, 834, 34, 22, '#f8fafc', { rx: 3, sw: 2 });
        f += rect(1058, 834, 34, 6, '#4ea8de', { stroke: 'none' });
      }

      // 7. Premium Coffee Mug (right side of desk)
      f += rect(1134, 818, 24, 30, '#1e242b', { rx: 4, sw: 2.2 })
        + path('M 1158 824 Q 1168 824 1168 833 Q 1168 842 1158 842', 'none', { stroke: '#1e242b', sw: 3 });
      // Subtle coffee steam
      const stY = (T * 18) % 14;
      f += path(`M 1144 ${812 - stY} q 4 -8 0 -14`, 'none', { stroke: '#f8fafc', sw: 2, op: 0.45 });

      return f;
    },
  };
};

B.office_lobby = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], (sp) => {
  let s = roomShell(3840, '#dce2e8', '#c6ced6', '#b8c0c8', '#9ea6ae', 795);
  s += rect(1440, 540, 960, 255, '#3a4a5a', { sw: 3 }) + rect(1580, 220, 680, 140, '#222834', { sw: 2.8, rx: 8 }) + text(1920, 304, sp.sign ?? 'COMPANY LOBBY', { size: 34, fill: '#f6d24c' });
  s += sofa(420, 810, 420, '#3b7a5a') + rect(3040, 260, 320, 535, '#8a949c', { sw: 3 }) + line(3200, 260, 3200, 795, { sw: 3 });
  return s;
}, () => [[1920, 280, 620, '#ffe694', 0.72]]);

B.coworking_space = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], (sp) => {
  let s = roomShell(3840, '#f0e8d8', '#ded4c2', '#b89464', '#9e7a4c', 795);
  s += winBox(220, 140, 480, 340, sp, { trees: true }) + table(1160, 815, 1120, 125, '#c89a64');
  for (const cx of [1260, 1560, 1860, 2160]) s += chair(cx, 825, '#e0703a');
  s += circ(620, 760, 64, '#3b7a5a', { sw: 2.6 }) + rect(2960, 480, 440, 315, '#4a5260', { sw: 2.8 });
  return s;
}, () => [[1400, 200, 500], [2100, 200, 500], [3100, 200, 500]]);

B.bank_interior = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], (sp) => {
  let s = roomShell(3840, '#e6ecee', '#d2dade', '#b8c4c8', '#9eaab0', 795);
  s += rect(820, 520, 1800, 275, '#2f5a8a', { sw: 3 }) + rect(820, 280, 1800, 240, 'rgba(200,234,248,0.55)', { sw: 2.8 });
  for (const x of [1120, 1720, 2320]) s += line(x, 280, x, 520, { sw: 4 });
  s += rect(3040, 320, 280, 475, '#2c323e', { sw: 3 }) + rect(3080, 380, 200, 120, '#7ae0f8', { sw: 2 });
  return s;
}, () => [[1720, 240, 680, '#d8f0ff', 0.65]]);

B.atm_booth = inScene(W, 1000, 1.58, [760, 1160, 500, 1420], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#d8e2ea', '#c2ced8', '#8a949c', '#707a82', 795);
  s += rect(700, 220, 520, 575, '#2c3e66', { sw: 3, rx: 10 }) + rect(760, 290, 400, 220, nt ? '#70d8ff' : '#9be0f8', { sw: 2.6, rx: 6 });
  s += rect(780, 540, 220, 80, '#cfd6dc', { sw: 2 }) + rect(1040, 560, 100, 24, '#111', { sw: 2 });
  s += curtainDoor(160, 240, 260, 555, '#a8d0e4');
  return s;
}, () => [[960, 400, 520, '#88e0ff', 0.78]]);

B.design_studio = inScene(W, 1000, 1.55, [760, 1140, 480, 1460], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#e4e0dc', '#d0ccc6', '#8a7a6a', '#706050', 795);
  s += rect(160, 160, 480, 320, '#c8b08a', { sw: 3 }) + rect(200, 190, 120, 140, '#e9708f', { sw: 2 }) + rect(350, 210, 140, 100, '#4f86c6', { sw: 2 });
  s += table(760, 815, 460, 130, '#3a4250') + rect(840, 540, 280, 160, '#222834', { sw: 2.8, rx: 6 }) + rect(856, 554, 248, 132, '#f6c94c', { sw: 1.6 });
  if (nt) s += neonSign(1540, 240, 'STUDIO', '#58d4e8', true);
  return s;
}, () => [[980, 600, 440, '#58d4e8', 0.65], [1540, 240, 380, '#ff5ea8', 0.5]]);

B.garment_factory = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], () => {
  let s = roomShell(3840, '#dfe2e4', '#c8ccd0', '#969a9e', '#7e8286', 795);
  for (let x = 280; x < 3500; x += 640) {
    s += table(x, 800, 420, 120, '#c8b294') + rect(x + 140, 610, 120, 70, '#f4f6f8', { sw: 2.4, rx: 4 });
    s += pendantLamp(x + 210, 0, 220, true, '#b8c4cc');
  }
  return s;
}, () => [[490, 260, 440], [1130, 260, 440], [1770, 260, 440], [2410, 260, 440], [3050, 260, 440]]);

B.warehouse = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], () => {
  let s = roomShell(3840, '#cfd4d8', '#b8bec4', '#8a8e92', '#72767a', 795);
  for (let x = 220; x < 3400; x += 920) {
    s += rect(x, 180, 520, 615, 'none', { stroke: '#4a5260', sw: 5 });
    for (const ry of [380, 580]) s += rect(x, ry, 520, 14, '#e0703a', { sw: 2 }) + rect(x + 40, ry - 90, 160, 90, '#c89a64', { sw: 2.4 }) + rect(x + 240, ry - 90, 180, 90, '#b8844c', { sw: 2.4 });
  }
  return s;
}, () => [[900, 160, 620], [2200, 160, 620], [3200, 160, 620]]);

B.server_room = inScene(W, 1000, 1.55, [760, 1140, 480, 1460], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#1e2430', '#141822', '#2c3240', '#1e2430', 795);
  for (const rx of [260, 660, 1060, 1460]) {
    s += rect(rx, 180, 240, 615, '#161a24', { sw: 3, rx: 4 });
    for (let y = 220; y < 740; y += 52) {
      s += rect(rx + 22, y, 196, 34, '#242c3c', { sw: 1.6 }) + circ(rx + 42, y + 17, 4, nt ? '#58e888' : '#3a9a5a', { stroke: 'none' }) + circ(rx + 60, y + 17, 4, '#58c8f8', { stroke: 'none' });
    }
  }
  return s;
}, () => [[780, 420, 520, '#48a8f8', 0.55], [1180, 420, 520, '#58e888', 0.45]]);

B.tailor_shop = inScene(W, 995, 1.55, [760, 1140, 480, 1460], () => {
  let s = roomShell(W, '#ebdcc2', '#d8c4a4', '#a8845a', '#8e6a42', 795);
  s += shelf(180, 795, 360, 420, 4, '#7b4d2f') + table(680, 800, 440, 130, '#8a5a3a') + rect(820, 600, 140, 70, '#222834', { sw: 2.4 });
  s += rect(1480, 460, 64, 150, '#d0342c', { sw: 2.6, rx: 14 }) + line(1512, 610, 1512, 795, { sw: 5 });
  return s;
}, () => [[900, 320, 520, '#ffd478', 0.78]]);

B.salon = inScene(W, 995, 1.55, [760, 1140, 480, 1460], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#f2e4ea', '#e0ced6', '#c6bec4', '#aea6ac', 795);
  for (const mx of [360, 960, 1460]) {
    s += rect(mx - 120, 180, 240, 320, '#d8eef8', { sw: 3, rx: 10 });
    if (nt) s += rect(mx - 126, 174, 252, 332, 'none', { stroke: '#fff4b0', sw: 4, rx: 12 });
    s += rect(mx - 140, 540, 280, 255, '#5a3a2c', { sw: 2.6 }) + chair(mx, 810, '#2c323e');
  }
  return s;
}, () => [[960, 320, 680, '#ffe8b0', 0.72]]);

B.gadget_shop = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], () => {
  let s = roomShell(3840, '#e6eef6', '#d0dce8', '#b8c4d0', '#9eaab6', 795);
  for (let x = 280; x < 3300; x += 780) s += rect(x, 500, 520, 295, '#f4f8fc', { sw: 2.8 }) + rect(x + 40, 520, 440, 110, '#cfe8f8', { sw: 2.2 });
  return s;
}, () => [[800, 420, 520, '#7ac8ff', 0.68], [1900, 420, 520, '#7ac8ff', 0.68], [3000, 420, 520, '#7ac8ff', 0.68]]);

B.clothing_boutique = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], () => {
  let s = roomShell(3840, '#f4eae0', '#e2d4c6', '#c6a888', '#ac8e6e', 795);
  for (let x = 320; x < 3300; x += 820) {
    s += line(x, 380, x + 440, 380, { stroke: '#3a322e', sw: 5 });
    for (let i = 0; i < 5; i++) s += rect(x + 40 + i * 76, 390, 54, 150, ['#c9352b', '#4f7fb5', '#3b7a5a', '#e9c24c', '#d06b8f'][i], { sw: 2.2, rx: 6 });
  }
  return s;
}, () => [[700, 260, 520], [1900, 260, 520], [3100, 260, 520]]);

// ===========================================================================
// 4. স্বাস্থ্য, শিক্ষা ও পাবলিক প্রতিষ্ঠান (Health, Education & Public) — 46 to 60
// ===========================================================================
B.modern_pharmacy = inScene(W, 995, 1.55, [760, 1140, 480, 1460], () => {
  let s = roomShell(W, '#eef6f4', '#d8e8e4', '#c4d2d0', '#acb8b6', 795);
  s += shelf(160, 795, 560, 480, 5, '#e8eef0') + rect(780, 520, 720, 275, '#f8fafb', { sw: 2.8 }) + rect(1580, 280, 220, 515, '#dff0f6', { sw: 2.8 });
  s += path('M 1140 210 L 1140 290 M 1100 250 L 1180 250', 'none', { stroke: '#3b9a5a', sw: 18 });
  return s;
}, () => [[960, 220, 680, '#e8fff4', 0.72]]);

B.doctor_chamber = inScene(W, 995, 1.55, [760, 1140, 480, 1460], (sp) => {
  let s = roomShell(W, '#eaf0f4', '#d6e0e6', '#b8c4cc', '#9eaab2', 795);
  s += winBox(160, 150, 280, 240, sp) + table(680, 810, 420, 130, '#7b4d2f') + chair(890, 820, '#2c3e66') + chair(580, 820, '#4f7fb5');
  s += rect(1320, 680, 460, 115, '#f4f8fc', { sw: 2.8, rx: 8 }) + ell(1700, 670, 54, 16, '#ffffff', { sw: 2 });
  return s;
}, () => [[960, 160, 680, '#f0f8ff', 0.75]]);

B.hospital_corridor = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], () => {
  let s = roomShell(3840, '#e6f0ee', '#d2e0de', '#c0ccca', '#a8b4b2', 795);
  for (const dx of [380, 1380, 2380, 3380]) s += curtainDoor(dx, 260, 220, 535, '#82b4c8') + rect(dx + 40, 190, 140, 46, '#2f7a4a', { sw: 2, rx: 4 });
  s += P.bench(980, 800, 1.2) + P.bench(2860, 800, 1.2);
  return s;
}, () => [[800, 140, 560, '#e8f6ff', 0.55], [2000, 140, 560, '#e8f6ff', 0.55], [3200, 140, 560, '#e8f6ff', 0.55]]);

B.hospital_ward = inScene(W, 995, 1.55, [760, 1140, 480, 1460], (sp) => {
  let s = roomShell(W, '#e6f2f0', '#d0e2de', '#b8c6c4', '#a0aeac', 795);
  s += winBox(1320, 150, 340, 260, sp) + bed(300, 820, 480, '#88b4cc') + line(860, 360, 860, 795, { stroke: '#9aa3a8', sw: 5 });
  s += rect(920, 520, 140, 90, '#2c323e', { sw: 2.4 }) + path('M 940 565 L 970 565 L 985 540 L 1000 585 L 1015 565 L 1040 565', 'none', { stroke: '#58e888', sw: 2.6 });
  return s;
}, () => [[540, 520, 460, '#ffe8b0', 0.65]]);

B.public_library = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], (sp) => {
  let s = roomShell(3840, '#e6d6bc', '#d0be9e', '#8e6440', '#745030', 795);
  for (let x = 220; x < 3400; x += 860) s += shelf(x, 795, 420, 520, 5, '#6a4428') + table(x + 480, 820, 320, 120, '#7b4d2f');
  s += winBox(1760, 120, 340, 360, sp);
  return s;
}, () => [[760, 620, 440], [1920, 620, 440], [3080, 620, 440]]);

B.modern_classroom = inScene(W, 1000, 1.55, [760, 1140, 480, 1460], (sp) => {
  let s = roomShell(W, '#f0eadc', '#dcd4c2', '#b8a890', '#9e8e76', 795);
  s += winBox(120, 140, 300, 260, sp) + rect(560, 160, 820, 320, '#2c5a3a', { sw: 5 }) + text(970, 320, sp.board ?? 'আজকের পাঠ', { size: 36, fill: '#f4efe3' });
  s += table(1480, 800, 260, 130, '#7b4d2f');
  for (const dx of [340, 740, 1140]) s += table(dx, 860, 240, 96, '#c89a64');
  return s;
}, () => [[960, 160, 640, '#dceeff', 0.55]]);

B.university_campus = outScene(3840, 990, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = sky(sp.time, 3840, 660) + ground(660, '#7aa050', '#64883e', 3840);
  s += rect(1160, 220, 1520, 440, '#b5543c', { sw: 3 }) + rect(1620, 320, 600, 340, '#c8725a', { sw: 3 });
  s += rect(0, 760, 3840, 140, '#c8b698', { sw: 2.6 });
  for (const tx of [360, 960, 2880, 3480]) s += P.tree(tx, 680, 1.15, '#c9352b') + P.lamp_post(tx + 240, 760);
  return s;
});

B.science_lab = inScene(W, 1000, 1.55, [760, 1140, 480, 1460], () => {
  let s = roomShell(W, '#e8eef2', '#d2dce2', '#b8c2c8', '#9ea8ae', 795);
  s += rect(260, 560, 1400, 235, '#3a4250', { sw: 3 }) + rect(250, 544, 1420, 22, '#222834', { sw: 2.4 });
  s += rect(460, 450, 40, 94, '#d8f0f8', { sw: 2.2 }) + path('M 760 544 L 780 460 L 820 544 Z', '#4cc49c', { sw: 2.2 }) + rect(1260, 440, 64, 104, '#cfd6dc', { sw: 2.4 });
  return s;
}, () => [[960, 160, 680, '#e8f6ff', 0.72]]);

B.bookstore = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], () => {
  let s = roomShell(3840, '#ebd8bc', '#d4be9c', '#9a6e46', '#805834', 795);
  for (let x = 220; x < 3300; x += 640) s += shelf(x, 795, 380, 460, 5, '#7b4d2f');
  s += table(1640, 820, 420, 120, '#8a5a3a');
  return s;
}, () => [[800, 220, 520], [1920, 220, 520], [3040, 220, 520]]);

B.post_office = inScene(W, 995, 1.55, [760, 1140, 480, 1460], () => {
  let s = roomShell(W, '#e6dec8', '#d2c8ae', '#a89a84', '#90826c', 795);
  s += rect(520, 520, 880, 275, '#7b4d2f', { sw: 3 }) + rect(160, 420, 160, 375, '#c9352b', { sw: 3, rx: 14 });
  s += rect(1520, 260, 260, 200, '#c89a64', { sw: 2.4 });
  return s;
}, () => [[960, 160, 640, '#fff2b0', 0.72]]);

B.police_station = inScene(W, 995, 1.55, [760, 1140, 480, 1460], () => {
  let s = roomShell(W, '#dce2e8', '#c6ced6', '#9ea6ae', '#848c94', 795);
  s += table(640, 800, 480, 130, '#5a3a24') + rect(1380, 240, 320, 555, '#4a5260', { sw: 3 });
  s += rect(220, 200, 280, 180, '#2c3e66', { sw: 2.6 }) + text(360, 298, 'থানা / পুলিশ', { size: 28, fill: '#f6d24c' });
  return s;
}, () => [[960, 160, 680, '#e8f4ff', 0.75]]);

B.auditorium = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(3840, '#3a2428', '#241418', '#6a242c', '#4e181e', 795);
  s += rect(1100, 620, 1640, 175, '#7b4d2f', { sw: 3 }) + rect(1160, 140, 180, 480, '#a82834', { sw: 2.6 }) + rect(2500, 140, 180, 480, '#a82834', { sw: 2.6 });
  s += line(1920, 620, 1920, 480, { stroke: '#2c323e', sw: 5 });
  if (nt) s += path('M 1920 0 L 1480 620 L 2360 620 Z', '#ffe890', { stroke: 'none', op: 0.2 });
  return s;
}, () => [[1920, 360, 720, '#ffd478', 0.72]]);

B.gym = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], (sp) => {
  let s = roomShell(3840, '#d8e0e6', '#c2ccd4', '#3a4048', '#2a3038', 795);
  s += rect(460, 160, 1200, 420, '#cfe8f4', { sw: 3 }) + rect(2180, 160, 1200, 420, '#cfe8f4', { sw: 3 });
  for (const tx of [600, 1100, 2600, 3100]) s += rect(tx, 710, 260, 85, '#2c323e', { sw: 2.6 }) + line(tx + 220, 710, tx + 240, 560, { sw: 6 });
  return s;
}, () => [[1000, 220, 620, '#88d0ff', 0.65], [2800, 220, 620, '#88d0ff', 0.65]]);

B.art_gallery = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], () => {
  let s = roomShell(3840, '#f4f2ec', '#e4e0d8', '#c8b8a0', '#b2a28a', 795);
  for (let i = 0; i < 4; i++) {
    const x = 420 + i * 860;
    s += rect(x, 220, 320, 240, '#7b4d2f', { sw: 4 }) + rect(x + 20, 240, 280, 200, ['#e0703a', '#4f86c6', '#e9c24c', '#3b7a5a'][i], { sw: 2 });
  }
  s += P.bench(1920, 810, 1.3);
  return s;
}, () => [[580, 260, 420], [1440, 260, 420], [2300, 260, 420], [3160, 260, 420]]);

B.mosque_courtyard = outScene(3840, 990, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  let s = sky(sp.time, 3840, 680) + ground(680, '#e8e4da', '#d4d0c4', 3840);
  s += rect(1020, 260, 1800, 420, '#f6f4ee', { sw: 3 }) + path('M 1620 260 Q 1920 60 2220 260 Z', '#f6f6f2', { sw: 3 });
  for (let i = 0; i < 6; i++) s += path(`M ${1120 + i * 280} 680 L ${1120 + i * 280} 480 Q ${1210 + i * 280} 380 ${1300 + i * 280} 480 L ${1300 + i * 280} 680 Z`, '#3b7a5a', { sw: 2.6 });
  s += rect(3020, 120, 70, 560, '#f6f4ee', { sw: 3 });
  return s;
});

// ===========================================================================
// 5. শহর, রাস্তাঘাট ও পরিবহন (City, Streets & Transport) — 61 to 80
// ===========================================================================
B.main_city_road = outScene(3840, 1020, 1.44, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = sky(sp.time, 3840, 700) + skyline(3840, 700, nt, 13) + ground(700, '#5a5e66', '#484c54', 3840);
  for (let x = 100; x < 3840; x += 260) s += rect(x, 860, 140, 12, '#f4efe3', { stroke: 'none' });
  s += P.lamp_post(700, 700) + P.lamp_post(1900, 700) + P.lamp_post(3100, 700);
  return s;
});

B.train_platform = outScene(3840, 990, 1.48, [1900, 2240, 1560, 2580], () => {
  let s = sky('day', 3840, 660) + rect(-5, 660, 3850, 420, '#b8b2a8', { sw: 3 });
  s += rect(300, 160, 3240, 44, '#3b7a5a', { sw: 3 }) + rect(640, 220, 2400, 380, '#2f6b8a', { sw: 3, rx: 12 });
  for (let x = 760; x < 2900; x += 260) s += rect(x, 270, 160, 110, '#bfe0ee', { sw: 2.4, rx: 8 });
  s += P.bench(1400, 780, 1.2) + P.bench(2400, 780, 1.2);
  return s;
});

B.bus_stop = outScene(W, 995, 1.5, [760, 1160, 500, 1420], (sp) => {
  let s = sky(sp.time, W, 680) + ground(680, '#72767e', '#5a5e66', W);
  s += rect(520, 340, 880, 340, 'rgba(200,230,244,0.45)', { sw: 3 }) + rect(480, 310, 960, 36, '#3a4a66', { sw: 3 }) + P.bench(960, 690, 1.3);
  return s;
});

B.metro_station = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], () => {
  let s = roomShell(3840, '#e8eef2', '#d2dade', '#c4ccd2', '#aeb6bc', 795);
  s += rect(200, 380, 3440, 415, '#cfd8de', { sw: 3 });
  for (let x = 420; x < 3420; x += 520) s += rect(x, 420, 260, 375, '#9fc8dc', { sw: 2.6 });
  return s;
}, () => [[900, 120, 620, '#ffffff', 0.7], [2100, 120, 620, '#ffffff', 0.7], [3200, 120, 620, '#ffffff', 0.7]]);

B.train_cabin = inScene(W, 1000, 1.55, [760, 1140, 480, 1460], (sp) => {
  let s = roomShell(W, '#dce2e6', '#c6ced4', '#7a828a', '#646c74', 795);
  s += winBox(460, 160, 1000, 360, sp, { panes: 3, trees: true });
  s += rect(220, 580, 360, 215, '#2f6b8a', { sw: 3, rx: 12 }) + rect(1340, 580, 360, 215, '#2f6b8a', { sw: 3, rx: 12 });
  return s;
}, () => [[960, 140, 640, '#e8f6ff', 0.72]]);

B.bus_interior = inScene(W, 1000, 1.55, [760, 1140, 480, 1460], (sp) => {
  let s = roomShell(W, '#d8e0e6', '#c2ccd4', '#5a6068', '#464c54', 795);
  s += winBox(200, 140, 1520, 340, sp, { panes: 4, trees: true });
  for (const x of [360, 760, 1160, 1560]) s += rect(x - 100, 520, 200, 275, '#3b5a8a', { sw: 2.8, rx: 14 });
  return s;
}, () => [[960, 140, 680, '#bfe0ff', 0.65]]);

B.narrow_alley = outScene(3840, 1000, 1.5, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = sky(sp.time, 3840, 680) + ground(680, '#827c74', '#6a645c', 3840);
  s += rect(0, 120, 3840, 560, '#9a684a', { sw: 3 });
  for (let x = 320; x < 3500; x += 640) s += curtainDoor(x, 340, 180, 340, '#4a6a7a') + (nt ? circ(x + 320, 220, 14, '#ffe890', { sw: 1.6 }) : '');
  return s;
});

B.foot_overbridge = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = sky(sp.time, 3840, 740) + skyline(3840, 740, nt, 7) + rect(-5, 740, 3850, 340, '#8a8e94', { sw: 3 });
  for (let x = 0; x < 3840; x += 140) s += line(x, 540, x, 740, { stroke: '#3a4250', sw: 5 });
  s += rect(-5, 540, 3850, 16, '#3a4250', { sw: 2.4 });
  return s;
});

B.launch_ghat = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  let s = sky(sp.time, 3840, 620) + rect(-5, 620, 3850, 240, '#5a8ea8', { sw: 2.6 }) + rect(-5, 840, 3850, 240, '#b8a280', { sw: 3 });
  s += rect(1200, 420, 920, 240, '#f4efe3', { sw: 3 }) + rect(1240, 480, 840, 80, '#2f6b8a', { sw: 2.4 }) + P.boat(3100, 740, 1);
  return s;
});

B.airport_terminal = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], (sp) => {
  let s = roomShell(3840, '#dce8f0', '#c6d6e2', '#b8c4cc', '#9eaab2', 795);
  s += winBox(200, 100, 3440, 440, sp, { panes: 6 });
  s += rect(1320, 580, 1200, 215, '#2f5a8a', { sw: 3 }) + rect(1520, 220, 800, 120, '#1e2430', { sw: 2.6 });
  return s;
}, () => [[1000, 160, 680, '#e8f4ff', 0.7], [2800, 160, 680, '#e8f4ff', 0.7]]);

B.city_park = outScene(3840, 990, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  let s = sky(sp.time, 3840, 660) + ground(660, '#6a9a48', '#568436', 3840) + rect(-5, 800, 3850, 160, '#c8b694', { sw: 2.6 });
  for (let x = 320; x < 3600; x += 680) s += P.tree(x, 680, 1.2) + P.bench(x + 320, 820, 1.2) + P.lamp_post(x + 520, 800);
  return s;
});

B.under_flyover = outScene(3840, 1000, 1.48, [1900, 2240, 1560, 2580], () => {
  let s = sky('day', 3840, 680) + ground(680, '#6e7278', '#565a60', 3840) + rect(-5, 0, 3850, 220, '#8a8e94', { sw: 3 });
  for (let x = 480; x < 3400; x += 960) s += rect(x - 60, 220, 120, 480, '#787c82', { sw: 3 });
  return s;
});

B.petrol_pump = outScene(W, 995, 1.5, [760, 1160, 500, 1420], (sp) => {
  let s = sky(sp.time, W, 680) + ground(680, '#767a82', '#5e626a', W);
  s += rect(280, 200, 1360, 110, '#c9352b', { sw: 3 }) + rect(440, 310, 44, 370, '#e8eef2', { sw: 2.6 }) + rect(1440, 310, 44, 370, '#e8eef2', { sw: 2.6 });
  s += rect(880, 480, 160, 200, '#f6c94c', { sw: 2.8, rx: 6 });
  return s;
});

B.auto_garage = inScene(W, 1000, 1.55, [760, 1140, 480, 1460], () => {
  let s = roomShell(W, '#aeb4ba', '#949aa0', '#5a5e64', '#464a50', 795);
  s += rect(160, 360, 220, 435, '#c9352b', { sw: 2.8 }) + circ(1580, 680, 74, '#242830', { sw: 3 }) + rect(640, 560, 640, 220, '#3a6a9a', { sw: 3, rx: 24 });
  return s;
}, () => [[960, 220, 640, '#ffe898', 0.75]]);

B.lakeside_walkway = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = sky(sp.time, 3840, 580) + skyline(3840, 580, nt, 5) + rect(-5, 580, 3850, 200, nt ? '#1e2c44' : '#5890ac', { sw: 2.6 });
  s += rect(-5, 780, 3850, 300, '#b8aa94', { sw: 3 }) + rect(-5, 700, 3850, 16, '#4a3c34', { sw: 2.4 });
  return s;
});

B.old_town_street = outScene(3840, 1000, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  let s = sky(sp.time, 3840, 680) + ground(680, '#9a8e7c', '#827664', 3840);
  for (let i = 0; i < 6; i++) s += rect(120 + i * 620, 260, 540, 420, i % 2 ? '#c88a68' : '#d4aa7e', { sw: 3 }) + winBox(240 + i * 620, 340, 120, 180, sp, { sunbeam: false });
  return s;
});

B.mall_corridor = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], () => {
  let s = roomShell(3840, '#eef2f6', '#d8e0e6', '#d4dce2', '#bcc4ca', 795);
  for (let x = 260; x < 3400; x += 860) s += rect(x, 220, 640, 575, '#d8eef8', { sw: 3 }) + rect(x + 120, 240, 400, 70, '#222834', { sw: 2.4 });
  return s;
}, () => [[900, 140, 620, '#ffffff', 0.7], [2100, 140, 620, '#ffffff', 0.7], [3200, 140, 620, '#ffffff', 0.7]]);

B.cinema_lobby = inScene(3840, 1000, 1.52, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = roomShell(3840, '#2c2234', '#1e1624', '#a82834', '#821c26', 795);
  for (let x = 420; x < 3400; x += 680) s += rect(x, 220, 220, 320, '#f6d24c', { sw: 4 }) + rect(x + 18, 238, 184, 284, '#3a4a7a', { sw: 2 });
  if (nt) s += neonSign(1920, 180, 'CINEMA', '#ff4d88', true);
  return s;
}, () => [[1920, 240, 680, '#ff88c0', 0.65]]);

B.car_interior = inScene(W, 1000, 1.55, [760, 1140, 480, 1460], (sp) => {
  let s = roomShell(W, '#2c323c', '#1c2028', '#3a404a', '#282e36', 795);
  s += winBox(260, 140, 1400, 380, sp, { panes: 1, trees: true }) + rect(180, 540, 1560, 260, '#22262e', { sw: 3, rx: 14 });
  s += circ(580, 640, 110, 'none', { stroke: '#111418', sw: 18 });
  return s;
}, () => [[1160, 620, 440, '#58c8ff', 0.58]]);

B.night_market = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  let s = sky('night', 3840, 680) + ground(680, '#6a5e54', '#54483e', 3840);
  for (let i = 0; i < 5; i++) s += rect(220 + i * 720, 380, 540, 300, '#7b4d2f', { sw: 3 }) + path(`M ${180 + i * 720} 380 L ${800 + i * 720} 380 L ${760 + i * 720} 320 L ${220 + i * 720} 320 Z`, ['#c9352b', '#2f6b8a', '#e0703a', '#3b7a5a', '#c0396b'][i], { sw: 2.6 });
  s += fairyLights(120, 3720, 240, 40, true, 90);
  return s;
});

// ===========================================================================
// 6. প্রকৃতি, গ্রাম ও বিশেষ পরিবেশ (Nature, Village & Special) — 81 to 100
// ===========================================================================
B.sea_beach = outScene(3840, 990, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  let s = sky(sp.time, 3840, 560) + rect(-5, 560, 3850, 160, '#4f92b8', { sw: 2.6 }) + ground(720, '#edd49c', '#dec286', 3840);
  for (const x of [420, 1600, 2900]) s += path(`M ${x - 80} 580 Q ${x} 490 ${x + 80} 580 Z`, '#e05a4c', { sw: 2.6 }) + line(x, 580, x, 760, { sw: 4 });
  return s;
});

B.mountain_road = outScene(3840, 1000, 1.46, [1900, 2240, 1560, 2580], (sp, c) => {
  let s = sky(sp.time, 3840, 680);
  const hills = path('M -300 680 Q 640 300 1280 560 Q 1920 260 2560 540 Q 3200 280 4140 680 Z', '#527c4e', { sw: 3 });
  s += midParallax(hills, { bw: 3840 }, c, 0.22);
  s += ground(720, '#6a7078', '#565c64', 3840) + rect(-5, 700, 3850, 22, '#cfd6dc', { sw: 2 });
  return s;
});

B.tea_garden = outScene(3840, 990, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  let s = sky(sp.time, 3840, 640) + ground(640, '#5a943c', '#4a8030', 3840);
  for (let y = 660; y < 860; y += 70) s += path(`M 0 ${y} Q 960 ${y - 50} 1920 ${y} Q 2880 ${y - 50} 3840 ${y}`, 'none', { stroke: '#3c6a24', sw: 14 });
  let trees = ''; for (const tx of [600, 1920, 3200]) trees += P.tree(tx, 660, 1.2);
  return s + midParallax(trees, { bw: 3840 }, c, 0.16);
});

B.village_paddy_path = outScene(3840, 990, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  let s = sky(sp.time, 3840, 640) + ground(640, '#88b448', '#74a038', 3840) + rect(-5, 800, 3850, 160, '#c8aa78', { sw: 2.6 });
  let trees = ''; for (const tx of [360, 1480, 2760, 3480]) trees += L.coconut(tx, 660, 260, 0.9, 10);
  return s + midParallax(trees, { bw: 3840 }, c, 0.16);
});

B.kashful_riverbank = outScene(3840, 990, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  let s = sky(sp.time, 3840, 580) + rect(-5, 580, 3850, 180, '#6f9fb8', { sw: 2.6 }) + ground(760, '#d2c09a', '#bfa882', 3840);
  for (let x = 120; x < 3700; x += 120) s += line(x, 780, x + 8, 660, { stroke: '#5f8a3e', sw: 3 }) + ell(x + 10, 650, 10, 26, '#fbf8f0', { sw: 1.6 });
  return s;
});

B.deep_forest = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  const nt = isNight(sp), T = c?.T ?? 0;
  let s = sky(sp.time, 3840, 680) + ground(680, '#3e5c2c', '#2e4620', 3840);
  let trunks = '';
  for (let x = 160, i = 0; x < 3700; x += 380, i++) {
    trunks += L.tree(x, 700, 1.45 + (i % 3) * 0.16, { variant: 'forest', color: nt ? '#1b3320' : ['#2e5828', '#386830', '#264a22'][i % 3], sway: Math.sin(T * 1.1 + i) * 1.2, seed: x });
  }
  return s + midParallax(trunks, { bw: 3840 }, c, 0.18);
});

B.pond_ghat = outScene(W, 1000, 1.5, [760, 1160, 500, 1420], (sp) => {
  let s = sky(sp.time, W, 620) + ground(620, '#6f9a4d', '#5f8a3d', W) + ell(960, 770, 680, 140, '#5f93ad', { sw: 3 });
  for (let k = 0; k < 4; k++) s += rect(820 + k * 14, 880 - k * 24, 280 - k * 28, 24, '#a89a88', { sw: 2.2 });
  return s;
});

B.waterfall = outScene(W, 995, 1.5, [760, 1160, 500, 1420], (sp) => {
  const nt = isNight(sp);
  let s = sky(sp.time, W, 640);
  s += path('M 360 720 L 480 180 L 760 120 L 1160 120 L 1440 180 L 1560 720 Z', '#5a646e', { sw: 3 });
  s += path('M 420 720 L 540 280 L 720 340 L 660 720 Z', '#485058', { sw: 2.4 }) + path('M 1260 720 L 1200 340 L 1380 280 L 1500 720 Z', '#485058', { sw: 2.4 });
  s += rect(790, 120, 340, 620, nt ? '#5a8ca8' : '#bce8f8', { sw: 2.6 });
  for (let x = 830; x < 1100; x += 48) s += line(x, 160, x, 700, { stroke: '#ffffff', sw: 3, op: 0.65 });
  s += ground(700, '#4f7a34', '#3e6428', W) + ell(960, 760, 460, 88, nt ? '#3a6684' : '#6ab4d4', { sw: 2.6 });
  for (let i = 0; i < 6; i++) s += circ(780 + i * 72, 730 + (i % 2) * 14, 24, '#e8f8ff', { sw: 1.8, op: 0.85 });
  s += P.tree(220, 710, 1.15, '#3b6a2c') + P.tree(1700, 710, 1.15, '#3b6a2c');
  return s;
});

B.camping_site = outScene(W, 995, 1.5, [760, 1160, 500, 1420], (sp) => {
  const nt = isNight(sp);
  let s = sky(sp.time, W, 680) + ground(680, '#4c6a38', '#3c562c', W);
  s += path('M 360 720 L 580 420 L 820 720 Z', '#e0703a', { sw: 3 }) + path('M 540 720 L 580 500 L 620 720 Z', '#2c2420', { sw: 2.4 });
  s += P.tree(1560, 690, 1.2, '#2e5828') + circ(1040, 760, 44, nt ? '#ff8811' : '#7b4d2f', { sw: 2.2 });
  return s;
});

B.village_haat = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  let s = sky(sp.time, 3840, 680) + ground(680, '#b89a70', '#a0845c', 3840) + P.tree(1920, 690, 1.6);
  for (let i = 0; i < 4; i++) s += rect(280 + i * 880, 480, 380, 200, '#9a7046', { sw: 2.8 });
  return s;
});

B.rainy_city_street = outScene(3840, 1005, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  let s = sky('dusk', 3840, 700) + skyline(3840, 700, true, 15) + ground(700, '#4a525e', '#383e48', 3840);
  for (let x = 400; x < 3400; x += 620) s += ell(x, 860, 140, 26, '#6a94b8', { sw: 1.8, op: 0.65 });
  return s;
});

B.foggy_morning = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  let s = sky('morning', 3840, 680) + ground(680, '#a8b4a0', '#929e8a', 3840);
  for (const tx of [480, 1420, 2460, 3380]) s += P.tree(tx, 690, 1.1, '#7a9470');
  s += rect(-5, 0, 3850, H, '#eef2f4', { stroke: 'none', op: 0.34 });
  return s;
});

B.desert_dunes = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  let s = sky(sp.time, 3840, 680);
  const backDune = path('M -300 680 Q 960 480 1920 660 Q 2880 460 4140 680 L 4140 1080 L -300 1080 Z', '#e2b878', { sw: 3 });
  s += midParallax(backDune, { bw: 3840 }, c, 0.18);
  for (const cx of [700, 2900]) s += rect(cx, 540, 26, 140, '#3b7a4a', { sw: 2.6, rx: 12 });
  return s;
});

B.snow_cabin = outScene(W, 995, 1.5, [760, 1160, 500, 1420], (sp) => {
  const nt = isNight(sp);
  let s = sky(sp.time, W, 680) + ground(680, '#eef4f8', '#dce6ee', W);
  s += rect(660, 340, 600, 340, '#7b4d2f', { sw: 3 }) + path('M 600 340 L 960 160 L 1320 340 Z', '#ffffff', { sw: 3 });
  s += rect(800, 440, 140, 120, nt ? '#ffe680' : '#9ac0d8', { sw: 2.4 });
  return s;
});

B.flower_nursery = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  let s = sky(sp.time, 3840, 680) + ground(680, '#6a9a48', '#568436', 3840);
  for (let x = 280; x < 3500; x += 380) s += plantPot(x, 760, 0.9) + circ(x, 610, 22, ['#e9708f', '#f6c94c', '#c0396b'][x % 3], { sw: 2 });
  return s;
});

B.old_zamindar_ruin = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  let s = sky(sp.time, 3840, 680) + ground(680, '#8a9268', '#727a52', 3840);
  s += rect(920, 220, 2000, 460, '#b88868', { sw: 3 });
  for (const ax of [1220, 1820, 2420]) s += path(`M ${ax} 680 L ${ax} 400 Q ${ax + 120} 260 ${ax + 240} 400 L ${ax + 240} 680 Z`, '#3a2c24', { sw: 2.8 });
  return s;
});

B.playground = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  let s = sky(sp.time, 3840, 680) + ground(680, '#72aa4a', '#5e9638', 3840);
  s += path('M 900 680 L 1020 320 L 1140 680', 'none', { stroke: '#d0342c', sw: 8 }) + rect(970, 560, 100, 18, '#f6c94c', { sw: 2 });
  s += path('M 2300 680 L 2300 380 L 2660 680', 'none', { stroke: '#4f86c6', sw: 10 });
  return s;
});

B.stadium = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = sky(sp.time, 3840, 640);
  s += rect(-5, 360, 3850, 280, '#545c66', { sw: 3 });
  for (let y = 400; y < 620; y += 36) s += line(0, y, 3840, y, { stroke: '#7a828c', sw: 4 });
  s += ground(640, '#4ca044', '#3c8c36', 3840);
  for (let x = 200; x < 3840; x += 320) s += rect(x, 640, 160, 440, '#44943c', { sw: 0, stroke: 'none', op: 0.5 });
  s += rect(1680, 480, 480, 180, 'none', { stroke: '#ffffff', sw: 6 }) + circ(1920, 820, 110, 'none', { stroke: '#ffffff', sw: 4 });
  for (const fx of [720, 1920, 3120]) {
    s += rect(fx - 12, 120, 24, 240, '#4a5260', { sw: 2.4 }) + rect(fx - 80, 80, 160, 56, '#d8e0e6', { sw: 2.6, rx: 6 });
    if (nt) s += path(`M ${fx - 60} 136 L ${fx + 60} 136 L ${fx + 420} 1080 L ${fx - 420} 1080 Z`, '#fff8d0', { stroke: 'none', op: 0.16 });
  }
  return s;
});

B.scifi_city = outScene(3840, 1000, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = sky(nt ? 'night' : sp.time, 3840, 700) + skyline(3840, 700, true, 17) + ground(700, '#222a40', '#161c2e', 3840);
  s += line(0, 780, 3840, 780, { stroke: '#48e8ff', sw: 5 }) + line(0, 920, 3840, 920, { stroke: '#ff48b8', sw: 4 });
  for (let x = 240; x < 3600; x += 680) {
    s += path(`M ${x} 700 L ${x + 120} 380 L ${x + 240} 700`, 'none', { stroke: '#48e8ff', sw: 4 });
    s += line(x - 160, 260 + (x % 3) * 40, x + 220, 260 + (x % 3) * 40, { stroke: '#ff48b8', sw: 5, op: 0.85 });
  }
  s += neonSign(1920, 220, 'NEO DHAKA 2099', '#48e8ff', true);
  return s;
});

B.magic_forest = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp) => {
  const nt = isNight(sp);
  let s = sky(nt ? 'night' : sp.time, 3840, 680) + ground(680, '#2c5848', '#1e4034', 3840);
  for (let x = 280; x < 3500; x += 640) {
    s += P.tree(x, 690, 1.25, nt ? '#3a6ea8' : '#4ca888');
    s += rect(x + 170, 660, 18, 42, '#e8dcc8', { sw: 2 }) + path(`M ${x + 145} 664 Q ${x + 179} 620 ${x + 213} 664 Z`, nt ? '#68f0ff' : '#e07088', { sw: 2.2 });
  }
  s += path('M 1640 740 Q 1920 620 2200 740', 'none', { stroke: '#8a8278', sw: 16 });
  for (let i = 0; i < 28; i++) s += circ(140 + i * 135, 300 + (i % 5) * 75, 12, '#9ef8ff', { stroke: 'none', op: 0.25 }) + circ(140 + i * 135, 300 + (i % 5) * 75, 4.5, '#e8ffff', { stroke: 'none', op: 0.9 });
  return s;
});



// ===========================================================================
// 7. ৯০ দশকের গ্রামীণ বাংলা (1990s Rural Nostalgia) — 101 to 112
// ===========================================================================
B.bamboo_bridge = outScene(3840, 960, 1.45, [1900, 2240, 1560, 2580], (sp, c) => {
  const T = c?.T ?? 0, nt = isNight(sp);
  let s = sky(sp.time, 3840, 620) + ground(620, nt ? '#1e3044' : '#588ea8', nt ? '#162436' : '#427690', 3840);
  // far bank treeline
  for (let x = 220; x < 3700; x += 480) s += P.tree(x, 635, 0.9, '#4c7a38') + L.coconut(x + 210, 635, 220, 0.65, 8);
  // water hyacinth & animated ripples + water lilies
  for (let i = 0; i < 24; i++) {
    const wx = ((i * 187 + T * 20) % 3800), wy = 665 + (i % 5) * 44;
    s += path(`M ${wx} ${wy} q 22 -6 44 0`, 'none', { stroke: '#d9eef6', sw: 2.2, op: 0.55 });
  }
  for (let x = 240; x < 3600; x += 620) s += ell(x, 780 + (x % 3) * 30, 56, 16, '#4f8c3a', { sw: 2 }) + circ(x + 12, 774 + (x % 3) * 30, 9, '#f29ab8', { sw: 1.6 });
  // bamboo bridge walkway & cross-poles across stage
  s += rect(-20, 915, 3880, 48, '#b8964e', { sw: 3 });
  for (let x = 140; x < 3800; x += 220) {
    s += line(x, 780, x - 34, 1080, { stroke: '#8a6c30', sw: 10 }) + line(x, 780, x + 34, 1080, { stroke: '#745a24', sw: 10 });
    s += line(x - 10, 810, x + 10, 810, { stroke: '#4a321a', sw: 4 });
  }
  s += path('M -20 795 Q 1920 775 3860 795', 'none', { stroke: '#9c7c3a', sw: 10 }) + path('M -20 795 Q 1920 775 3860 795', 'none', { stroke: C.ink, sw: 2 });
  return s + extras(sp.extras, c, { y: 660, xs: [900, 2900], s: 0.85 });
});

B.banyan_square = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  const nt = isNight(sp);
  let s = sky(sp.time, 3840, 680) + ground(680, '#b89d72', '#9e845c', 3840);
  // giant ancient banyan tree at center with hanging aerial roots + brick/cement chatal platform
  s += L.tree(1920, 680, 1.85, { variant: 'banyan', color: nt ? '#1f3b22' : '#437632', trunkColor: nt ? '#38261a' : '#65442b', sway: Math.sin((c?.T ?? 0) * 1.1) * 0.9, seed: 77, shadow: false });
  // brick circular pedestal around trunk (বটতলার বেদি)
  s += rect(1480, 650, 880, 82, '#c06a4a', { sw: 3, rx: 6 }) + rect(1465, 638, 910, 22, '#d8c8b0', { sw: 2.6, rx: 4 });
  if (nt) s += softGlow(1920, 440, 210, '#ffe082', 0.48, { mid: '#ff9d3b' }) + rect(1908, 390, 24, 34, '#ffda6a', { sw: 2, rx: 4 });
  s += P.bench(980, 740, 1.2) + P.bench(2860, 740, 1.2);
  return s + extras(sp.extras, c, { y: 780, xs: [600, 3200], s: 0.9 });
});

B.veranda_90s = inScene(W, 995, 1.55, [760, 1140, 480, 1460], (sp, c) => {
  const nt = isNight(sp), T = c?.T ?? 0;
  let s = sky(sp.time, W, 620) + ground(620, '#8ba85c', '#6e8c42', W) + P.banana(1650, 660, 0.85);
  // 90s mud-and-tin veranda wall, slanted corrugated tin awning, wooden posts
  s += rect(80, 180, 1340, 620, sp.wall ?? '#c9945c', { sw: 3 }) + rect(40, 80, 1440, 115, '#7e8fa6', { sw: 3 });
  for (let x = 100; x < 1440; x += 60) s += line(x, 82, x - 20, 194, { stroke: '#5c6b80', sw: 2 });
  s += door(320, 260, 210, 540, '#3f8ea2') + winBox(720, 260, 240, 200, sp, { grill: true, sunbeam: false });
  // bamboo pillar + veranda mud floor raised lip
  L.ANCHOR.add('pillar', { id: 'bamboo_pillar', x: 1394, w: 28, top: 190, bottom: 800, y: 800 });
  s += rect(1380, 190, 28, 610, '#6a4428', { sw: 2.6 }) + rect(-5, 795, W + 10, 290, '#b58d60', { sw: 3 });
  // 90s table with transistor radio & hurricane lantern
  s += table(980, 805, 220, 110, '#7b4d2f') + rect(1020, 650, 84, 46, '#38363a', { sw: 2.2, rx: 4 }) + circ(1044, 673, 12, '#d8cfb8', { sw: 1.6 }) + line(1090, 650, 1126, 595, { stroke: '#aeb4b8', sw: 3 });
  s += S.lantern(1150, 695, 0.9, nt, nt ? 0.85 + 0.15 * Math.sin(T * 11) : 0.2);
  return s;
}, () => [[1150, 640, 480, '#ffcb6b', 0.78]]);

B.village_tv_adda = inScene(W, 1000, 1.55, [680, 1180, 420, 1480], (sp, c) => {
  const nt = isNight(sp), T = c?.T ?? 0;
  let s = roomShell(W, '#d6b68a', '#b89262', '#9c784c', '#826038', 795);
  s += winBox(200, 160, 260, 220, sp, { grill: true, curtain: '#8fa888' });
  // 90s wooden table with CRT shutter-door Black & White TV + antenna + 12V battery underneath!
  s += table(760, 810, 380, 130, '#6a4428');
  s += rect(840, 520, 220, 160, '#4a3020', { sw: 3, rx: 8 }) + rect(858, 538, 152, 120, nt ? '#cde6f8' : '#707c86', { sw: 2.4, rx: 10 });
  if (nt) s += rect(872, 555, 124, 86, '#a6cbe4', { stroke: 'none', op: 0.35 + 0.15 * Math.sin(T * 9) });
  s += circ(1034, 570, 9, '#d4c8b0', { sw: 1.6 }) + circ(1034, 606, 9, '#d4c8b0', { sw: 1.6 });
  s += line(930, 520, 890, 430, { stroke: '#3a3a40', sw: 4 }) + line(960, 520, 1000, 430, { stroke: '#3a3a40', sw: 4 });
  s += rect(890, 745, 110, 65, '#282c34', { sw: 2.4, rx: 4 }) + rect(904, 735, 18, 10, '#c0392b', { sw: 1.4 }) + rect(968, 735, 18, 10, '#2c3e66', { sw: 1.4 });
  // wall calendar & patishital mat on floor
  s += rect(1440, 200, 180, 220, '#fbf8f0', { sw: 2.6 }) + rect(1440, 200, 180, 48, '#b5323a', { sw: 2.4 }) + text(1530, 234, '১৯৯৫', { size: 28, fill: '#fff' });
  s += ell(960, 925, 420, 58, '#d4bc84', { sw: 2.4 });
  return s;
}, () => [[934, 598, 540, '#9cd8ff', 0.72], [1500, 260, 380, '#ffd478', 0.5]]);

B.ferry_ghat = outScene(3840, 985, 1.45, [1900, 2240, 1560, 2580], (sp, c) => {
  const T = c?.T ?? 0, nt = isNight(sp);
  let s = sky(sp.time, 3840, 540) + path('M 0 510 Q 960 475 1920 510 Q 2880 480 3840 510 L 3840 545 L 0 545 Z', '#4c7a38', { sw: 2.4 });
  for (let x = 260; x < 3600; x += 480) s += L.coconut(x, 515, 175, 0.55, x % 960 ? 8 : -8);
  s += rect(-20, 540, 3880, 260, nt ? '#1e2c44' : '#5e96b4', { sw: 2.6 });
  for (let i = 0; i < 30; i++) { const x = ((i * 173 + T * 28) % 3800), y = 570 + (i % 5) * 42; s += path(`M ${x} ${y} q 22 -6 44 0`, 'none', { stroke: '#d9eef6', sw: 2.2, op: 0.65 }); }
  // waiting wooden sampan / country boats moored at ghat
  s += g(P.boat(0, 0, 1.05), `translate(1320 ${685 + Math.sin(T * 1.5) * 4})`);
  s += g(P.boat(0, 0, 0.85), `translate(2740 ${655 + Math.cos(T * 1.3) * 4})`);
  s += ground(790, '#c2a67a', '#a88c60', 3840);
  // wooden pier pole + moored rope + sign
  s += rect(1780, 680, 24, 140, '#6a4428', { sw: 2.6 }) + path('M 1792 710 Q 1600 760 1500 680', 'none', { stroke: '#8a6c44', sw: 3.5 });
  s += rect(2160, 560, 220, 48, '#f4efe3', { sw: 2.4, rx: 4 }) + line(2270, 608, 2270, 795, { sw: 6 }) + text(2270, 594, sp.sign ?? 'খেয়াঘাট', { size: 28 });
  return s + extras(sp.extras, c, { y: 840, xs: [880, 2960], s: 0.9 });
});

B.rice_mill_husking = outScene(W, 995, 1.5, [760, 1180, 480, 1460], (sp, c) => {
  const T = c?.T ?? 0;
  let s = sky(sp.time, W, 640) + ground(640, '#c6aa7e', '#b09264', W) + P.tree(200, 650, 1.15);
  // thatched open shed
  s += rect(340, 260, 18, 400, '#6a4428', { sw: 2.6 }) + rect(1540, 260, 18, 400, '#6a4428', { sw: 2.6 });
  s += path('M 260 270 L 960 140 L 1660 270 Z', '#d9b35c', { sw: 3 });
  // traditional wooden dheki (ঢেঁকি) seesaw beam animated slowly
  const tilt = Math.sin(T * 3.4) * 5;
  s += rect(890, 595, 22, 70, '#5a3820', { sw: 2.4 }) + g(rect(-220, -14, 440, 24, '#8a5a3a', { sw: 2.8, rx: 4 }) + rect(160, 10, 24, 48, '#6a4428', { sw: 2.4 }), `translate(900 595) rotate(${tilt.toFixed(1)})`);
  // jute rice sacks + kula winnowing tray
  for (const sx of [460, 530]) s += ell(sx, 640, 36, 54, '#b8945a', { sw: 2.6 }) + line(sx - 18, 602, sx + 18, 602, { sw: 2 });
  s += ell(1320, 665, 58, 20, '#d8b86a', { sw: 2.6 });
  return s + extras(sp.extras, c, { y: 780, xs: [1580, 320], s: 0.9 });
});

B.cattle_shed = outScene(W, 995, 1.5, [760, 1180, 480, 1460], (sp, c) => {
  const nt = isNight(sp), T = c?.T ?? 0;
  let s = sky(sp.time, W, 650) + ground(650, '#9e885c', '#867046', W) + P.tree(1740, 660, 1.2);
  // thatched bamboo goyalghor
  s += rect(280, 300, 1060, 350, '#b58a54', { sw: 3 });
  for (let x = 320; x < 1320; x += 48) s += line(x, 300, x, 650, { stroke: '#8c6238', sw: 2.2 });
  s += path('M 220 310 L 810 150 L 1400 310 Z', '#d9b35c', { sw: 3 });
  // cattle feed trough + smoky mosquito smudge fire pot (ধুঁয়োনি)
  s += rect(460, 590, 260, 60, '#7b5230', { sw: 2.8, rx: 6 }) + P.haystack(1140, 660, 0.85);
  s += ell(1480, 670, 34, 14, '#5a3a28', { sw: 2.4 });
  if (nt) s += softGlow(1480, 664, 58, '#ff9038', 0.68, { core: '#fff2b2', mid: '#e85d1a' });
  for (let k = 0; k < 3; k++) s += path(`M ${1468 + k * 12} 650 q 14 -24 0 -48`, 'none', { stroke: '#d8d8d4', sw: 4, op: 0.45 + 0.25 * Math.sin(T * 2.5 + k) });
  return s + extras(sp.extras, c, { y: 760, xs: [740, 1280, 380], s: 1.0 });
});

B.rail_crossing_village = outScene(3840, 990, 1.45, [1900, 2240, 1560, 2580], (sp, c) => {
  const nt = isNight(sp);
  let s = sky(sp.time, 3840, 660) + ground(660, '#789e48', '#5e8436', 3840);
  for (let x = 240; x < 3600; x += 640) s += P.tree(x, 670, 1.15);
  // raised ballast embankment & meter-gauge steel rails + wooden sleepers
  s += rect(-20, 740, 3880, 90, '#7a7268', { sw: 2.6 });
  for (let x = 20; x < 3840; x += 68) s += rect(x, 748, 22, 68, '#5a3c28', { sw: 2 });
  s += line(-20, 760, 3860, 760, { stroke: '#c8d0d8', sw: 7 }) + line(-20, 804, 3860, 804, { stroke: '#c8d0d8', sw: 7 });
  // crossing bamboo barrier gate + gateman cabin
  s += rect(1080, 440, 240, 220, '#f0e6d0', { sw: 2.8 }) + path('M 1050 440 L 1200 360 L 1350 440 Z', '#b5323a', { sw: 2.8 });
  s += rect(1480, 560, 18, 180, '#4a4e58', { sw: 2.4 }) + rect(1485, 575, 420, 14, '#f4efe3', { sw: 2.2 });
  for (let x = 1510; x < 1880; x += 65) s += rect(x, 575, 30, 14, '#1f1d22', { stroke: 'none' });
  // tall railway semaphore signal
  s += rect(2720, 260, 14, 480, '#e8e8e4', { sw: 2.4 }) + rect(2728, 290, 90, 18, '#d0342c', { sw: 2 }) + circ(2727, 324, 10, nt ? '#ff4444' : '#782828', { sw: 1.8 });
  return s + extras(sp.extras, c, { y: 690, xs: [640, 2340, 3260], s: 0.9 });
});

B.mela_fair_90s = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  const nt = isNight(sp), T = c?.T ?? 0;
  let s = sky(sp.time, 3840, 680) + ground(680, '#bfa274', '#a88a5c', 3840);
  // wooden hand-cranked Nagordola (নাগরদোলা) ferris wheel rotating slowly!
  const fx = 2860, fy = 400;
  s += path(`M ${fx - 120} 690 L ${fx} ${fy} L ${fx + 120} 690`, 'none', { stroke: '#6a4428', sw: 10 });
  let wheel = circ(0, 0, 195, 'none', { stroke: '#c9352b', sw: 8 }) + circ(0, 0, 130, 'none', { stroke: '#e9c24c', sw: 5 });
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, x1 = Math.cos(a) * 195, y1 = Math.sin(a) * 195;
    wheel += line(0, 0, x1, y1, { stroke: '#6a4428', sw: 4 }) + rect(x1 - 22, y1 - 8, 44, 28, ['#2f6b8a', '#c9352b', '#e9c24c', '#3b7a5a'][i % 4], { sw: 2.2, rx: 4 });
  }
  s += g(wheel, `translate(${fx} ${fy}) rotate(${((T * 18) % 360).toFixed(1)})`);
  // colorful mela stalls with bunting flags
  for (let i = 0; i < 4; i++) {
    const sx = 280 + i * 620;
    s += rect(sx, 410, 380, 270, '#9a6e44', { sw: 2.8 }) + path(`M ${sx - 20} 410 L ${sx + 190} 330 L ${sx + 400} 410 Z`, ['#c0392b', '#2f6b8a', '#e0703a', '#3b7a5a'][i], { sw: 2.8 });
    s += rect(sx + 20, 540, 340, 140, '#704828', { sw: 2.4 });
    if (nt) s += circ(sx + 190, 440, 18, '#ffec98', { stroke: 'none', op: 0.75 });
  }
  s += fairyLights(200, 3600, 260, 42, nt, 95);
  return s + extras(sp.extras, c, { y: 780, xs: [1520, 3400], s: 0.9 });
});

B.union_office_90s = outScene(W, 995, 1.5, [760, 1140, 480, 1460], (sp, c) => {
  let s = sky(sp.time, W, 690) + ground(690, '#8ba85c', '#749048', W) + P.tree(220, 700, 1.2);
  // 90s single-storey brick union parishad / post office with veranda arches + red letter box
  s += rect(380, 310, 1140, 380, '#e8dcc4', { sw: 3 }) + rect(360, 280, 1180, 38, '#a0422e', { sw: 3 });
  for (const dx of [520, 860, 1200]) s += path(`M ${dx} 690 L ${dx} 460 Q ${dx + 90} 370 ${dx + 180} 460 L ${dx + 180} 690 Z`, '#3f6a9e', { sw: 2.8 });
  s += rect(700, 318, 520, 52, '#fbf8f0', { sw: 2.4, rx: 4 }) + text(960, 354, sp.sign ?? 'ইউনিয়ন পরিষদ ও ডাকঘর', { size: 28 });
  // classic red cylindrical post box (ডাকবাক্স)
  s += rect(1610, 480, 76, 175, '#c9352b', { sw: 2.8, rx: 10 }) + rect(1598, 462, 100, 26, '#a0261e', { sw: 2.4, rx: 14 }) + rect(1624, 522, 48, 10, '#1f1d22', { sw: 1.4 });
  s += rect(1622, 655, 52, 35, '#5a5a60', { sw: 2.2 });
  return s + P.bicycle(1770, 710, 0.95) + extras(sp.extras, c, { y: 790, xs: [340, 1520], s: 0.9 });
});

B.mango_orchard = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  let s = sky(sp.time, 3840, 680) + ground(680, '#6a9644', '#568034', 3840);
  for (let x = 260; x < 3600; x += 480) {
    s += P.tree(x, 695, 1.28 + (x % 3) * 0.08, '#467a32');
    for (const mx of [-48, 8, 52]) s += ell(x + mx, 430 + (Math.abs(mx) % 24), 9, 13, '#f2b830', { sw: 1.6 });
  }
  // bamboo resting macha (মাচা) in the shade
  s += rect(1680, 610, 440, 18, '#9a7a42', { sw: 2.6 }) + rect(1700, 628, 16, 72, '#7a5c2a', { sw: 2.2 }) + rect(2084, 628, 16, 72, '#7a5c2a', { sw: 2.2 });
  return s + extras(sp.extras, c, { y: 780, xs: [980, 2840], s: 0.9 });
});

B.khejur_ras_dawn = outScene(W, 995, 1.5, [760, 1140, 480, 1460], (sp, c) => {
  let s = sky('morning', W, 670) + ground(670, '#8ba66e', '#76925a', W);
  // date palm trees with earthen sap pots (খেজুর রসের হাঁড়ি) hanging near top + bamboo ladder
  for (const [px, h, tlt] of [[340, 370, 6], [780, 410, -4], [1340, 390, 5], [1680, 350, -7]]) {
    s += L.coconut(px, 680, h, 0.9, tlt);
    s += circ(px + tlt * 2 + 22, 680 - h + 66, 17, '#c26c3c', { sw: 2.4 });
  }
  // bamboo ladder leaning against main date palm
  s += line(825, 680, 785, 340, { stroke: '#9c7c3a', sw: 6 }) + line(855, 680, 815, 340, { stroke: '#9c7c3a', sw: 6 });
  for (let y = 370; y < 660; y += 44) s += line(805 + (y - 340) * 0.12, y, 835 + (y - 340) * 0.12, y, { stroke: '#7a5c28', sw: 4 });
  // morning winter mist bands
  s += rect(-5, 0, W + 10, H, '#eef2f4', { stroke: 'none', op: 0.24 });
  return s + extras(sp.extras, c, { y: 790, xs: [1100, 540], s: 0.9 });
});

// ===========================================================================
// 8. আরও ২৪টি ৯০ দশকের গ্রামীণ ও মফস্বল দৃশ্য (Extended 90s Rural Pack) — 113 to 136
// ===========================================================================
B.potter_yard = outScene(W, 995, 1.5, [760, 1180, 480, 1460], (sp, c) => {
  const T = c?.T ?? 0;
  let s = sky(sp.time, W, 650) + ground(650, '#c9aa7e', '#b09062', W) + P.tree(220, 660, 1.15);
  s += rect(360, 290, 640, 360, '#b58854', { sw: 3 }) + path('M 300 300 L 680 150 L 1060 300 Z', '#d9b35c', { sw: 3 });
  // spinning potter wheel + clay pot being shaped
  s += rect(740, 610, 120, 46, '#7a5230', { sw: 2.4 }) + ell(800, 610, 62, 14, '#5a3a24', { sw: 2.4 }) + path(`M ${782 + Math.sin(T * 10) * 1.5} 610 Q 775 566 800 562 Q 825 566 ${818 - Math.sin(T * 10) * 1.5} 610 Z`, '#c26c3c', { sw: 2.2 });
  // drying earthen pitchers (কলস/হাঁড়ি) in rows
  for (let i = 0; i < 6; i++) {
    const px = 1140 + i * 96, py = 650 + (i % 2) * 18;
    s += circ(px, py - 24, 24, '#c86e3c', { sw: 2.4 }) + rect(px - 10, py - 54, 20, 12, '#a8542a', { sw: 2 });
  }
  return s + extras(sp.extras, c, { y: 780, xs: [1520, 320], s: 0.9 });
});

B.blacksmith_forge = outScene(W, 995, 1.5, [760, 1180, 480, 1460], (sp, c) => {
  const nt = isNight(sp), T = c?.T ?? 0, fl = 0.8 + 0.2 * Math.sin(T * 15);
  let s = sky(sp.time, W, 640) + ground(640, '#8a745c', '#6e5c48', W);
  s += rect(320, 260, 1140, 380, '#6a584a', { sw: 3 }) + path('M 250 270 L 890 130 L 1530 270 Z', '#4a403a', { sw: 3 });
  // glowing charcoal hearth + bellows + anvil
  s += rect(460, 500, 260, 140, '#443832', { sw: 2.8 }) + ell(590, 500, 74, 18, '#281612', { sw: 2 });
  s += softGlow(590, 488, 95 * fl, '#ff7828', nt ? 0.8 : 0.48, { core: '#fff2a6', mid: '#d94814' }) + circ(590, 486, 16 * fl, '#ffe468', { stroke: 'none' });
  // anvil (নেহাই)
  s += path('M 940 640 L 960 560 L 920 535 L 1060 535 L 1030 560 L 1045 640 Z', '#383c44', { sw: 2.8 });
  return s + extras(sp.extras, c, { y: 780, xs: [1580, 300], s: 0.9 });
});

B.weaver_loom = inScene(W, 1000, 1.55, [760, 1160, 480, 1460], (sp, c) => {
  const T = c?.T ?? 0;
  let s = roomShell(W, '#d8c29e', '#c0a278', '#8a6846', '#725236', 795);
  s += winBox(160, 150, 320, 260, sp, { grill: true, trees: true });
  // wooden handloom frame + colorful thread warp + swinging shuttle
  s += rect(1080, 320, 620, 475, 'none', { stroke: '#6a4428', sw: 14 });
  s += rect(1110, 450, 560, 110, '#c9352b', { sw: 2.4 });
  for (let x = 1130; x < 1660; x += 24) s += line(x, 330, x, 450, { stroke: '#f2c94c', sw: 2.4 });
  const shX = 1380 + Math.sin(T * 5) * 140;
  s += ell(shX, 468, 32, 9, '#4a2e1a', { sw: 2 });
  // colorful yarn spools on rack
  for (let i = 0; i < 4; i++) s += rect(620 + i * 70, 680, 36, 56, ['#c9352b', '#2f6b8a', '#e9c24c', '#3b7a5a'][i], { sw: 2, rx: 4 });
  return s;
}, () => [[600, 360, 560, '#ffcf7a', 0.72]]);

B.brick_kiln_rural = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  const T = c?.T ?? 0;
  let s = sky(sp.time, 3840, 680) + ground(680, '#b5946e', '#9c7c56', 3840);
  // tall brick kiln chimney with curling smoke plume
  s += path('M 1840 680 L 1885 170 L 1955 170 L 2000 680 Z', '#9e442c', { sw: 3 });
  s += smokePlume(1920, 165, T, { count: 8, height: 230, size: 38, spread: 26, drift: 120, speed: 0.28, col: '#78736c', op: 0.72 });
  // neatly stacked red/raw brick piles
  for (const bx of [540, 1200, 2480, 3160]) {
    s += rect(bx, 540, 340, 140, '#b85038', { sw: 2.8 });
    for (let y = 560; y < 680; y += 28) s += line(bx, y, bx + 340, y, { stroke: '#7a2e1e', sw: 1.8 });
  }
  return s + extras(sp.extras, c, { y: 780, xs: [980, 2900], s: 0.9 });
});

B.country_fair_bioscope = outScene(W, 995, 1.5, [760, 1140, 480, 1460], (sp, c) => {
  let s = sky(sp.time, W, 670) + ground(670, '#baa074', '#a2885c', W) + P.tree(280, 680, 1.25);
  // colorful painted 90s wooden bioscope chest on tripod stand + viewing lenses + posters
  s += line(880, 680, 920, 540, { stroke: '#6a4428', sw: 8 }) + line(1040, 680, 1000, 540, { stroke: '#6a4428', sw: 8 });
  s += rect(840, 360, 240, 190, '#d0342c', { sw: 3, rx: 8 }) + path('M 825 360 L 960 300 L 1095 360 Z', '#e9c24c', { sw: 2.8 });
  for (const vx of [895, 960, 1025]) s += circ(vx, 455, 22, '#222834', { sw: 2.4 }) + circ(vx, 455, 12, '#8fb8de', { sw: 1.6 });
  s += P.bench(1420, 740, 1.0);
  return s + extras(sp.extras, c, { y: 780, xs: [580, 1650], s: 0.9 });
});

B.jatra_pandal = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  const nt = isNight(sp);
  let s = sky(nt ? 'night' : sp.time, 3840, 660) + ground(660, '#6e5c44', '#584834', 3840);
  // bamboo pandal stage with red/green draped curtains & bright stage bulbs
  s += rect(1120, 200, 1600, 460, '#221c18', { sw: 3 }) + rect(1080, 150, 1680, 60, '#b5323a', { sw: 3 });
  s += path('M 1140 210 L 1460 210 Q 1340 420 1240 660 L 1140 660 Z', '#c9352b', { sw: 2.8 });
  s += path('M 2700 210 L 2380 210 Q 2500 420 2600 660 L 2700 660 Z', '#2f7a4a', { sw: 2.8 });
  s += rect(1060, 640, 1720, 60, '#8a5a3a', { sw: 3 });
  s += fairyLights(1120, 2720, 210, 20, nt || sp.time === 'dusk', 85);
  return s + extras(sp.extras, c, { y: 800, xs: [640, 3180], s: 0.9 });
});

B.palm_tree_path = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  let s = sky(sp.time, 3840, 660) + ground(660, '#729c46', '#5c8634', 3840);
  s += path('M 0 820 Q 1920 750 3840 820 L 3840 1080 L 0 1080 Z', '#c9ae7e', { sw: 3 });
  // tall Taal (তাল) palm trees with hanging weaver bird (বাবুই) nests!
  for (let x = 420; x < 3500; x += 640) {
    s += L.coconut(x, 680, 420, 0.95, (x % 1280) ? 4 : -4);
    s += path(`M ${x + 48} 340 Q ${x + 36} 375 ${x + 48} 392 Q ${x + 60} 375 ${x + 48} 340 Z`, '#c9a65a', { sw: 2 });
  }
  return s + extras(sp.extras, c, { y: 780, xs: [1100, 2760], s: 0.9 });
});

B.tulsi_courtyard = outScene(W, 995, 1.5, [760, 1160, 480, 1460], (sp, c) => {
  const nt = isNight(sp), T = c?.T ?? 0;
  let s = sky(sp.time, W, 650) + ground(650, '#c6a878', '#b09262', W);
  s += rect(180, 280, 560, 370, '#d2a268', { sw: 3 }) + path('M 140 290 L 460 170 L 780 290 Z', '#d9b35c', { sw: 3 }) + door(360, 380, 170, 270, '#3f8ea2');
  // traditional raised earthen Tulsi Mancha (তুলসীমঞ্চ) with evening diya lamp
  s += rect(1180, 520, 180, 160, '#c9784c', { sw: 3, rx: 4 }) + rect(1165, 500, 210, 26, '#e09668', { sw: 2.6 });
  s += path('M 1270 500 Q 1245 450 1255 430 M 1270 500 Q 1295 450 1285 430 M 1270 500 L 1270 420', 'none', { stroke: '#3b8238', sw: 4 });
  if (nt || sp.time === 'dusk') {
    const fl = 0.8 + 0.2 * Math.sin(T * 14);
    s += ell(1270, 576, 18, 8, '#a0422e', { sw: 1.8 }) + circ(1270, 564, 8 * fl, '#ffcf58', { stroke: 'none' }) + softGlow(1270, 564, 88 * fl, '#ffb84d', 0.58, { mid: '#e66c22' });
  }
  return s + P.tree(1680, 660, 1.15) + extras(sp.extras, c, { y: 780, xs: [940, 1520], s: 0.9 });
});

B.tubewell_bathing = outScene(W, 995, 1.5, [760, 1160, 480, 1460], (sp, c) => {
  let s = sky(sp.time, W, 650) + ground(650, '#82a654', '#6c9042', W) + P.banana(260, 670, 0.95);
  // bamboo privacy fence screen (দরমা বেড়া) + cemented tubewell floor + bucket & gamchha
  s += rect(640, 290, 680, 360, '#b58d54', { sw: 3 });
  for (let x = 670; x < 1300; x += 42) s += line(x, 290, x, 650, { stroke: '#846032', sw: 2.2 });
  s += rect(580, 640, 800, 44, '#aeb4b8', { sw: 2.8, rx: 4 }) + P.tube_well(960, 640, 1.15);
  s += path('M 1100 605 L 1110 645 L 1165 645 L 1175 605 Z', '#2f7a9e', { sw: 2.4 }); // plastic bucket
  return s + P.clothesline(1560, 690, 0.85) + extras(sp.extras, c, { y: 780, xs: [420, 1640], s: 0.9 });
});

B.rainy_pond_lotus = outScene(3840, 985, 1.45, [1900, 2240, 1560, 2580], (sp, c) => {
  const T = c?.T ?? 0, nt = isNight(sp);
  let s = sky(sp.time, 3840, 580) + ground(580, nt ? '#1e3244' : '#4e8ca6', nt ? '#162434' : '#3a748e', 3840);
  for (let x = 220; x < 3600; x += 520) s += P.banana(x, 595, 0.8);
  // water ripples + bright pink/white shapla (শাপলা) flowers + palm dugout canoe (ডোঙ্গা)
  for (let i = 0; i < 24; i++) s += path(`M ${((i * 190 + T * 24) % 3800)} ${620 + (i % 5) * 54} q 20 -6 40 0`, 'none', { stroke: '#d9eef6', sw: 2, op: 0.6 });
  for (let x = 340; x < 3500; x += 340) {
    const sy = 690 + (x % 3) * 44;
    s += ell(x, sy, 34, 11, '#3b7a38', { sw: 2 }) + path(`M ${x - 10} ${sy - 2} L ${x} ${sy - 24} L ${x + 10} ${sy - 2} Z`, (x % 680) ? '#f06292' : '#fbf8f4', { sw: 2 });
  }
  s += g(path('M -140 0 Q 0 28 140 0 L 110 -20 L -110 -20 Z', '#5a3820', { sw: 2.8 }), `translate(1920 ${745 + Math.sin(T * 1.8) * 3})`);
  return s + ground(880, '#6a9644', '#568034', 3840);
});

B.paddy_harvest_field = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  const T = c?.T ?? 0;
  let s = sky(sp.time, 3840, 660) + ground(660, '#dfb84c', '#c69a32', 3840);
  // swaying golden paddy stalks + bound harvest bundles
  for (let x = 80; x < 3800; x += 95) {
    const sw = Math.sin(T * 2.5 + x * 0.02) * 8;
    s += path(`M ${x} 690 Q ${x + sw} 620 ${x + 14 + sw} 585`, 'none', { stroke: '#c69422', sw: 5 });
  }
  for (const bx of [860, 1920, 2980]) s += ell(bx, 740, 54, 24, '#e6bd4e', { sw: 2.6 }) + line(bx - 12, 718, bx - 12, 762, { stroke: '#6a4428', sw: 4 });
  return s + extras(sp.extras, c, { y: 800, xs: [600, 2500], s: 0.9 });
});

B.winter_pitha_hearth = outScene(W, 995, 1.5, [760, 1140, 480, 1460], (sp, c) => {
  const T = c?.T ?? 0;
  let s = sky('morning', W, 660) + ground(660, '#b59a72', '#9e825a', W) + P.tree(240, 670, 1.15);
  // clay pithe stove (মাটির চুলা) + steaming earthenware bhapa pitha pot + cane mora stools
  const fl = 0.85 + 0.15 * Math.sin(T * 15);
  s += path('M 760 720 L 780 610 Q 860 580 940 610 L 960 720 Z', '#b0784e', { sw: 3 });
  s += path(`M 830 715 Q ${845 + 5 * fl} 670 860 685 Q 875 660 890 715 Z`, '#f29028', { sw: 1.6 });
  s += circ(860, 590, 46, '#9c5634', { sw: 2.6 }) + ell(860, 550, 48, 12, '#e8dcc8', { sw: 2.2 }); // steam cloth lid
  for (let k = 0; k < 3; k++) s += path(`M ${842 + k * 18} 532 q 10 -22 0 -44`, 'none', { stroke: '#ffffff', sw: 3.5, op: 0.65 });
  // bamboo cane stools (বেতের মোড়া)
  for (const mx of [620, 1120]) s += rect(mx, 670, 74, 62, '#c89b4e', { sw: 2.4, rx: 12 });
  return s + rect(-5, 0, W + 10, H, '#eef2f4', { stroke: 'none', op: 0.2 });
});

B.cycle_repair_stall = outScene(W, 995, 1.5, [760, 1160, 480, 1460], (sp, c) => {
  let s = sky(sp.time, W, 670) + ground(670, '#c0a278', '#a6885c', W) + P.tree(1720, 680, 1.15);
  s += rect(380, 310, 720, 360, '#8a684a', { sw: 3 }) + path('M 340 310 L 1140 310 L 1100 250 L 380 250 Z', '#7e8fa8', { sw: 3 });
  s += rect(560, 260, 360, 44, '#fbf8f0', { sw: 2.2, rx: 4 }) + text(740, 292, sp.sign ?? 'সাইকেল সারাই', { size: 28 });
  // spare hanging bicycle tires + air pump
  for (let i = 0; i < 3; i++) s += circ(460 + i * 54, 420, 38, 'none', { stroke: '#222428', sw: 8 });
  s += rect(1220, 540, 16, 140, '#c0392b', { sw: 2 }) + line(1196, 540, 1260, 540, { stroke: '#222', sw: 6 });
  return s + P.bicycle(1380, 700, 1.1) + extras(sp.extras, c, { y: 780, xs: [260, 1600], s: 0.9 });
});

B.primary_school_field = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  let s = sky(sp.time, 3840, 670) + ground(670, '#6fa048', '#5b8a36', 3840);
  // 90s rural single-storey tin-roof brick school + flagpole + hanging iron bell
  s += rect(1160, 330, 1520, 340, '#e8dcc4', { sw: 3 }) + path('M 1120 330 L 1920 210 L 2720 330 Z', '#9e442c', { sw: 3 });
  for (let x = 1280; x < 2600; x += 260) s += rect(x, 420, 120, 120, '#3f6a9e', { sw: 2.6 });
  s += rect(1700, 340, 440, 52, '#fbf8f0', { sw: 2.4, rx: 4 }) + text(1920, 376, sp.sign ?? 'সরকারি প্রাথমিক বিদ্যালয়', { size: 26 });
  s += line(2960, 670, 2960, 290, { sw: 6 }) + rect(2963, 290, 130, 82, '#006a4e', { sw: 2 }) + circ(3020, 331, 24, '#f42a41', { stroke: 'none' });
  // hanging school bell
  s += line(1110, 420, 1110, 490, { stroke: '#4a3525', sw: 5 }) + circ(1110, 505, 18, '#c89b38', { sw: 2.4 });
  return s + extras(sp.extras, c, { y: 790, xs: [740, 3260], s: 0.9 });
});

B.mahajan_gaddi = inScene(W, 1000, 1.55, [760, 1140, 480, 1460], (sp, c) => {
  let s = roomShell(W, '#dfd0b8', '#c8b496', '#9a7852', '#82603c', 795);
  s += winBox(160, 150, 260, 240, sp, { grill: true });
  // 90s white gaddi mattress + red bolster cushions + iron locker safe + red accounting halkhata book
  s += rect(520, 710, 840, 95, '#fbf8f2', { sw: 3, rx: 10 }) + rect(520, 745, 840, 60, '#e8e2d4', { stroke: 'none' });
  for (const bx of [580, 1260]) s += ell(bx, 695, 58, 28, '#c9352b', { sw: 2.6 });
  s += table(820, 780, 260, 64, '#6a4428') + rect(880, 692, 130, 26, '#c0392b', { sw: 2.4, rx: 3 }); // halkhata
  s += rect(1500, 360, 240, 435, '#3a4a4e', { sw: 3, rx: 6 }) + circ(1620, 560, 22, '#d8b048', { sw: 2.4 }); // iron safe
  return s;
}, () => [[960, 340, 560, '#ffd478', 0.72]]);

B.boat_race_river = outScene(3840, 985, 1.45, [1900, 2240, 1560, 2580], (sp, c) => {
  const T = c?.T ?? 0;
  let s = sky(sp.time, 3840, 540) + ground(540, '#5a94b0', '#427a96', 3840);
  for (let x = 220; x < 3600; x += 480) s += P.tree(x, 550, 0.9);
  // long colorful Nouka Baich racing boats gliding smoothly
  for (const [bx, by, col, spx] of [[900, 650, '#c9352b', 45], [2200, 730, '#e9c24c', 55]]) {
    const rx = ((bx + T * spx) % 3600);
    s += path(`M ${rx - 280} ${by} Q ${rx} ${by + 36} ${rx + 280} ${by} L ${rx + 240} ${by - 26} L ${rx - 240} ${by - 26} Z`, col, { sw: 3 });
    for (let k = -180; k <= 180; k += 48) s += circ(rx + k, by - 40, 12, '#f4caa0', { sw: 2 });
  }
  s += ground(810, '#80a650', '#6a903e', 3840);
  // festive triangle flags on riverbank
  for (let x = 160; x < 3680; x += 260) s += line(x, 815, x, 680, { stroke: '#6a4428', sw: 4 }) + path(`M ${x} 680 L ${x + 56} 700 L ${x} 720 Z`, ['#c0392b', '#e9c24c', '#2f6b8a'][x % 3], { sw: 2 });
  return s;
});

B.jute_drying_yard = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  let s = sky(sp.time, 3840, 650) + ground(650, '#b89c72', '#9e825a', 3840);
  for (const tx of [360, 1580, 2940]) s += P.tree(tx, 660, 1.15);
  // bamboo drying racks draped with golden jute fibers (পাট শুকানো) + conical jute-stick stacks (পাটখড়ি)
  for (const rx of [680, 2280]) {
    s += line(rx, 660, rx, 440, { stroke: '#7a5c28', sw: 8 }) + line(rx + 620, 660, rx + 620, 440, { stroke: '#7a5c28', sw: 8 }) + line(rx - 20, 450, rx + 640, 450, { stroke: '#8c6e38', sw: 8 });
    for (let k = rx + 20; k < rx + 600; k += 44) s += path(`M ${k} 454 Q ${k + 12} 540 ${k + 4} 615`, 'none', { stroke: '#e8cb68', sw: 14 });
  }
  s += path('M 1640 670 L 1760 440 L 1880 670 Z', '#d2b478', { sw: 2.8 });
  return s + extras(sp.extras, c, { y: 780, xs: [1200, 3260], s: 0.9 });
});

B.village_graveyard_edge = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  const nt = isNight(sp);
  let s = sky(sp.time, 3840, 670) + ground(670, nt ? '#3c4c34' : '#668848', nt ? '#2a3624' : '#527238', 3840);
  for (let x = 220; x < 3600; x += 480) s += P.tree(x, 680, 1.25, '#3b5c2c');
  // low bamboo fence & quiet earthen mounds
  for (const gx of [960, 1520, 2120, 2720]) {
    s += ell(gx, 695, 110, 34, '#7a6850', { sw: 2.4 });
  }
  s += rect(740, 560, 2280, 14, '#8a6c40', { sw: 2 });
  for (let x = 760; x <= 3000; x += 140) s += rect(x, 540, 14, 140, '#72562e', { sw: 2 });
  return s + extras(sp.extras, c, { y: 780, xs: [540, 3300], s: 0.9 });
});

B.cassette_tape_shop = inScene(W, 1000, 1.55, [760, 1140, 480, 1460], (sp, c) => {
  const nt = isNight(sp);
  let s = roomShell(W, '#e2d6bc', '#cbb898', '#8a6846', '#725236', 795);
  s += shelf(180, 620, 440, 380, 4, '#5a3820') + shelf(1280, 620, 440, 380, 4, '#5a3820');
  // 90s shop counter with dual-deck cassette tape recorder + speaker boxes + signboard
  s += rect(560, 610, 780, 185, '#7b4d2f', { sw: 3 }) + rect(550, 595, 800, 22, '#9c6844', { sw: 2.6 });
  s += rect(800, 495, 320, 100, '#2a2e36', { sw: 2.8, rx: 6 }) + rect(840, 520, 88, 52, '#4a5260', { sw: 2 }) + rect(990, 520, 88, 52, '#4a5260', { sw: 2 });
  s += rect(700, 160, 520, 68, '#fbf8f0', { sw: 2.4, rx: 6 }) + text(960, 206, sp.sign ?? 'গান ও ক্যাসেট রেকর্ডিং', { size: 28 });
  if (nt) s += circ(960, 380, 24, '#ffe694', { sw: 2 });
  return s;
}, () => [[960, 380, 580, '#ffd478', 0.78]]);

B.open_field_football = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  let s = sky(sp.time, 3840, 660) + ground(660, '#5a943c', '#487e2e', 3840);
  for (let x = 220; x < 3600; x += 680) s += P.tree(x, 670, 1.15);
  // authentic crooked bamboo football goalposts + muddy patch & football
  for (const gx of [780, 2860]) {
    s += line(gx, 680, gx, 450, { stroke: '#b8944a', sw: 12 }) + line(gx + 220, 680, gx + 220, 450, { stroke: '#b8944a', sw: 12 }) + line(gx - 8, 454, gx + 228, 454, { stroke: '#b8944a', sw: 12 });
  }
  s += ell(1920, 830, 160, 28, '#8a6c44', { stroke: 'none', op: 0.45 }) + circ(1920, 816, 18, '#fbf8f0', { sw: 2.6 });
  return s + extras(sp.extras, c, { y: 780, xs: [1300, 2460], s: 0.9 });
});

B.eid_gah_field = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  let s = sky(sp.time, 3840, 670) + ground(670, '#5ea246', '#4c8e36', 3840);
  // white & green rural Eidgah mimbar & arched domes
  s += rect(1380, 360, 1080, 310, '#f4f4ee', { sw: 3 }) + path('M 1740 360 Q 1740 210 1920 190 Q 2100 210 2100 360 Z', '#f8f8f4', { sw: 3 });
  for (let i = 0; i < 5; i++) s += path(`M ${1460 + i * 200} 670 L ${1460 + i * 200} 490 Q ${1510 + i * 200} 420 ${1560 + i * 200} 490 L ${1560 + i * 200} 670 Z`, '#3b7a5a', { sw: 2.6 });
  for (let x = 220; x < 3600; x += 680) if (x < 1200 || x > 2600) s += P.tree(x, 680, 1.1);
  return s + extras(sp.extras, c, { y: 780, xs: [980, 2860], s: 0.9 });
});

B.mud_stove_veranda = outScene(W, 995, 1.5, [760, 1140, 480, 1460], (sp, c) => {
  const T = c?.T ?? 0;
  let s = sky(sp.time, W, 640) + ground(640, '#8ba85c', '#749048', W);
  s += rect(220, 220, 1480, 460, '#c8925a', { sw: 3 }) + rect(180, 130, 1560, 105, '#d9b35c', { sw: 3 });
  s += rect(160, 670, 1600, 110, '#b58a58', { sw: 3 }); // raised earthen dawa platform
  const fl = 0.8 + 0.2 * Math.sin(T * 16);
  s += path('M 620 675 L 635 585 Q 700 560 765 585 L 780 675 Z', '#a86e42', { sw: 2.8 }) + path(`M 680 670 Q 700 620 720 670`, '#f29028', { sw: 1.6 });
  s += ell(700, 575, 42, 20, '#3a3a3a', { sw: 2.4 });
  for (let k = 0; k < 2; k++) s += path(`M ${688 + k * 24} 550 q 10 -20 0 -40`, 'none', { stroke: '#fff', sw: 3, op: 0.55 * fl });
  return s + extras(sp.extras, c, { y: 790, xs: [1300, 360], s: 0.9 });
});

B.mustard_field = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  const T = c?.T ?? 0;
  let s = sky(sp.time, 3840, 660) + ground(660, '#eed23c', '#d8b624', 3840);
  // swaying yellow mustard blossoms + narrow mud path
  for (let x = 60; x < 3800; x += 72) {
    const sw = Math.sin(T * 2.2 + x * 0.03) * 6;
    s += circ(x + sw, 645 - (x % 3) * 14, 12, '#f6de48', { sw: 1.8 });
  }
  s += path('M 0 850 Q 1920 770 3840 850 L 3840 1080 L 0 1080 Z', '#c4a672', { sw: 2.8 });
  let trees = ''; for (const tx of [480, 1920, 3360]) trees += P.tree(tx, 665, 1.05);
  return s + midParallax(trees, { bw: 3840 }, c, 0.16) + extras(sp.extras, c, { y: 790, xs: [1100, 2740], s: 0.9 });
});

B.launch_pontoon_rural = outScene(3840, 985, 1.45, [1900, 2240, 1560, 2580], (sp, c) => {
  const T = c?.T ?? 0, nt = isNight(sp);
  let s = sky(sp.time, 3840, 540) + rect(-20, 540, 3880, 260, nt ? '#1e2c44' : '#5e96b4', { sw: 2.6 });
  for (let i = 0; i < 28; i++) s += path(`M ${((i * 181 + T * 26) % 3800)} ${575 + (i % 5) * 40} q 22 -6 44 0`, 'none', { stroke: '#d9eef6', sw: 2.2, op: 0.65 });
  // classic 90s two-deck rural steel/wood river launch docked at pontoon!
  s += rect(1080, 410, 740, 240, '#e8e4da', { sw: 3, rx: 12 }) + rect(1060, 370, 780, 46, '#2f6b8a', { sw: 2.8 });
  for (let x = 1140; x < 1760; x += 110) s += rect(x, 450, 68, 72, nt ? '#ffe082' : '#4a6882', { sw: 2.2, rx: 4 });
  // iron pontoon barge + gangplank + signboard
  s += rect(1480, 690, 960, 90, '#6a727a', { sw: 3 }) + ground(780, '#baa074', '#a08458', 3840);
  s += rect(2160, 560, 260, 52, '#fbf8f0', { sw: 2.4, rx: 4 }) + line(2290, 612, 2290, 780, { sw: 6 }) + text(2290, 596, sp.sign ?? 'লঞ্চ ঘাট', { size: 28 });
  return s + extras(sp.extras, c, { y: 840, xs: [740, 2980], s: 0.9 });
});

B.village_mela_day = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  const T = c?.T ?? 0, nt = isNight(sp);
  let s = sky(sp.time, 3840, 680) + ground(680, '#c8ac7c', '#b09464', 3840) + P.tree(280, 690, 1.3) + P.tree(3560, 690, 1.25);
  // decorative bamboo archway entrance with sign
  s += rect(1540, 310, 26, 370, '#7a5c28', { sw: 2.6 }) + rect(2274, 310, 26, 370, '#7a5c28', { sw: 2.6 });
  s += rect(1500, 250, 840, 74, '#d0342c', { sw: 3, rx: 8 }) + text(1920, 298, sp.sign ?? 'গ্রামের মেলা', { size: 36, fill: '#fff8e2' });
  // festive clay-toy, sweets & balloon stalls
  for (let i = 0; i < 4; i++) {
    const sx = i < 2 ? 360 + i * 520 : 1480 + i * 520;
    s += rect(sx, 430, 340, 250, '#a67a4e', { sw: 2.8 }) + path(`M ${sx - 20} 430 L ${sx + 170} 350 L ${sx + 360} 430 Z`, ['#e0703a', '#2f6b8a', '#3b7a5a', '#c0392b'][i], { sw: 2.6 });
    s += rect(sx + 20, 560, 300, 120, '#7a5230', { sw: 2.2 });
  }
  // floating clusters of colorful balloons gently swaying
  for (const bx of [840, 1480, 2360, 3040]) {
    const sw = Math.sin(T * 2 + bx * 0.01) * 10;
    s += line(bx, 680, bx + sw, 470, { stroke: '#4a3525', sw: 2 });
    for (const [dx, dy, col] of [[-16, -12, '#e84a5f'], [16, -8, '#f2c94c'], [0, -28, '#3f8ea2'], [-8, 10, '#6bc96c']]) s += circ(bx + sw + dx, 470 + dy, 16, col, { sw: 2 });
  }
  // triangular paper buntings overhead
  for (let x = 180; x < 3660; x += 90) s += path(`M ${x} 230 L ${x + 36} 230 L ${x + 18} 270 Z`, ['#c9352b', '#e9c24c', '#2f6b8a', '#3b7a5a'][(x / 90) % 4], { sw: 1.6 });
  if (nt) s += fairyLights(200, 3640, 230, 32, true, 110);
  return s + extras(sp.extras, c, { y: 780, xs: [1150, 2700], s: 0.9 });
});

B.metho_path = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  let s = sky(sp.time, 3840, 640) + ground(640, '#749f46', '#5e8836', 3840);
  // winding earthy village trail (মেঠো পথ) narrowing slightly into distance
  s += path('M 0 880 Q 960 760 1920 800 Q 2880 840 3840 770 L 3840 1080 L 0 1080 Z', '#cfb07a', { sw: 3 });
  let bg = '';
  for (let x = 220; x < 3600; x += 480) {
    bg += (x % 960 === 220 ? L.coconut(x, 650, 360, 0.85, 7) : P.tree(x, 660, 1.15));
    bg += ell(x + 140, 740, 26, 8, '#4a7a32', { sw: 1.6 }) + circ(x + 132, 725, 5, '#f6de48', { sw: 1 }) + circ(x + 148, 728, 5, '#fff', { sw: 1 });
  }
  bg += rect(2760, 510, 280, 140, '#c8925a', { sw: 2.6 }) + path('M 2720 515 L 2900 430 L 3080 515 Z', '#d9b35c', { sw: 2.8 });
  bg += P.banana(3140, 660, 0.8);
  return s + midParallax(bg, { bw: 3840 }, c, 0.15) + extras(sp.extras, c, { y: 790, xs: [1050, 2450], s: 0.9 });
});

B.fish_farming_ghat = outScene(3840, 985, 1.45, [1900, 2240, 1560, 2580], (sp, c) => {
  const T = c?.T ?? 0, nt = isNight(sp);
  let s = sky(sp.time, 3840, 540) + ground(540, '#6a9644', '#568034', 3840);
  for (let x = 240; x < 3600; x += 560) s += L.coconut(x, 550, 260, 0.72, (x % 1120) ? 7 : -7);
  // wide aquaculture fish pond + ripples + jumping/swimming fish arcs
  s += rect(-20, 580, 3880, 230, nt ? '#1c3246' : '#4a8ea8', { sw: 2.8 });
  for (let i = 0; i < 20; i++) {
    const rx = (i * 210 + 140) % 3680 + 80, ry = 630 + (i % 4) * 40;
    const ph = (T * 1.4 + i * 0.4) % 1;
    s += ell(rx, ry, 10 + ph * 28, 3 + ph * 8, 'none', { stroke: '#d9eef6', sw: 2, op: +(0.65 * (1 - ph)).toFixed(2) });
  }
  // bamboo feeding platform (মাচা) + hanging dip net + fish feed sacks & signboard
  s += ground(805, '#c0a274', '#a6885c', 3840);
  s += rect(1540, 745, 360, 18, '#8a6834', { sw: 2.6 }) + line(1580, 763, 1580, 845, { stroke: '#6a4c24', sw: 7 }) + line(1860, 763, 1860, 845, { stroke: '#6a4c24', sw: 7 });
  for (const sx of [2120, 2195]) s += ell(sx, 775, 34, 46, '#c8a664', { sw: 2.4 });
  s += rect(1160, 560, 240, 50, '#fbf8f0', { sw: 2.4, rx: 4 }) + line(1280, 610, 1280, 810, { sw: 6 }) + text(1280, 594, sp.sign ?? 'মৎস্য খামার', { size: 28 });
  return s + extras(sp.extras, c, { y: 840, xs: [800, 2860], s: 0.9 });
});

B.gher_embankment = outScene(3840, 985, 1.45, [1900, 2240, 1560, 2580], (sp, c) => {
  const T = c?.T ?? 0, nt = isNight(sp);
  let s = sky(sp.time, 3840, 520) + rect(-20, 520, 3880, 270, nt ? '#1d3246' : '#5290a8', { sw: 2.6 });
  for (let i = 0; i < 24; i++) s += path(`M ${((i * 195 + T * 24) % 3800)} ${560 + (i % 5) * 40} q 22 -6 44 0`, 'none', { stroke: '#d9eef6', sw: 2, op: 0.6 });
  // bamboo fish-trap fencing (বান্না / বেড়া) sticking out of gher water
  for (let x = 200; x < 3600; x += 900) {
    s += rect(x, 610, 420, 95, '#a88446', { sw: 2.2, op: 0.92 });
    for (let px = x + 20; px < x + 410; px += 28) s += line(px, 600, px, 715, { stroke: '#6a4c24', sw: 2.4 });
  }
  // raised mud embankment berm (ঘেরের বেড়িবাঁধ) + watchman stilt hut (পাহারা টং ঘর)
  s += ground(770, '#b59a6e', '#9c8256', 3840);
  s += rect(1080, 480, 260, 210, '#b58852', { sw: 2.8 }) + path('M 1040 485 L 1210 385 L 1380 485 Z', '#d9b35c', { sw: 3 });
  s += line(1110, 690, 1110, 775, { stroke: '#6a4428', sw: 8 }) + line(1310, 690, 1310, 775, { stroke: '#6a4428', sw: 8 });
  s += g(P.boat(0, 0, 0.85), `translate(2740 ${690 + Math.sin(T * 1.5) * 3})`);
  return s + extras(sp.extras, c, { y: 830, xs: [640, 2940], s: 0.9 });
});

B.kids_play_afternoon = outScene(3840, 995, 1.48, [1900, 2240, 1560, 2580], (sp, c) => {
  const T = c?.T ?? 0;
  let s = sky('golden', 3840, 650) + ground(650, '#6ca444', '#588c34', 3840);
  for (const tx of [340, 1460, 2480, 3480]) s += P.tree(tx, 660, 1.2);
  // distant mud huts in warm golden afternoon light
  s += rect(760, 500, 320, 150, '#c8925a', { sw: 2.6 }) + path('M 720 505 L 920 415 L 1120 505 Z', '#d9b35c', { sw: 2.8 });
  // animated kite flying high in the golden afternoon sky!
  const kx = 1960 + Math.sin(T * 1.8) * 65, ky = 220 + Math.cos(T * 2.4) * 24;
  s += path(`M 1760 560 Q ${1860 + Math.sin(T * 2) * 20} 400 ${kx} ${ky}`, 'none', { stroke: '#fbf8f0', sw: 1.8, op: 0.75 });
  s += path(`M ${kx} ${ky - 26} L ${kx + 22} ${ky} L ${kx} ${ky + 26} L ${kx - 22} ${ky} Z`, '#e84a5f', { sw: 2.2 });
  s += path(`M ${kx} ${ky + 26} q ${Math.sin(T * 6) * 14} 18 0 36`, 'none', { stroke: '#f2c94c', sw: 3 });
  // animated background village kids running, chasing & playing in the meadow!
  const kid = (colorTop, colorBot, x, y, dir, ph, pose) => g(L.character({
    skin: '#e8b47c', hair: 'short', top: colorTop, skirt: colorBot, walk: ph, poseL: pose, poseR: 'wave',
    expr: 'happy', R: 54, torsoW: 42, scale: 1
  }), `translate(${x.toFixed(1)} ${y}) scale(${(dir * 0.62).toFixed(2)} 0.62)`);
  const run1 = 1080 + ((T * 110) % 720), run2 = 1220 + ((T * 110) % 720);
  const run3 = 2760 - ((T * 95) % 620);
  s += kid('#e9c24c', '#2c3e66', run1, 745, 1, T * 10, 'run');
  s += kid('#e0703a', '#3b7a5a', run2, 735, 1, T * 10 + 1.4, 'present');
  s += kid('#3f8ea2', '#b5323a', run3, 755, -1, T * 9 + 0.8, 'wave');
  // rolling football on the field
  const bx = 2280 + Math.sin(T * 2.6) * 140;
  s += circ(bx, 760 - Math.abs(Math.sin(T * 5)) * 18, 15, '#fbf8f0', { sw: 2.2 });
  return s + extras(sp.extras, c, { y: 800, xs: [600, 3100], s: 0.9 });
});

const FG_LEAF_TYPES = new Set(['village_home', 'tin_house', 'courtyard', 'courtyard_bloom', 'pond_ghat_home', 'village_veranda_cozy', 'modern_duplex_garden', 'golden_paddy_path', 'river', 'pond', 'field', 'bamboo_grove', 'road', 'tea_garden', 'village_paddy_path', 'kashful_riverbank', 'deep_forest', 'city_park', 'lakeside_walkway', 'pond_ghat', 'waterfall', 'camping_site', 'flower_nursery', 'garden_villa', 'village_yard', 'university_campus', 'magic_forest', 'bamboo_bridge', 'banyan_square', 'ferry_ghat', 'mango_orchard', 'khejur_ras_dawn', 'potter_yard', 'palm_tree_path', 'tulsi_courtyard', 'rainy_pond_lotus', 'paddy_harvest_field', 'jute_drying_yard', 'village_graveyard_edge', 'open_field_football', 'eid_gah_field', 'mustard_field', 'village_mela_day', 'metho_path', 'fish_farming_ghat', 'gher_embankment', 'kids_play_afternoon']);
const DESK_FG = {
  boss_cabin: [740, 520, '#5a3820'],
  doctor_chamber: [680, 420, '#7b4d2f'],
  conference_room: [480, 960, '#6a4428'],
};

function fgFrame(spec, k, c) {
  let out = '';
  const st = c?.st;
  const anySit = !st || Object.values(st).some(s => s.vis && s.sit && !s.floor);
  if (k.desk && anySit) {
    out += S.deskFront(1200, k.floor - 135, 440, 145);
  } else if (DESK_FG[spec.type] && st && anySit) {
    const [dx, dw, col] = DESK_FG[spec.type];
    const dy = k.floor - 135, dh = 145;
    const behind = Object.values(st).some(s => s.vis && s.sit && !s.floor && s.x >= dx - 60 && s.x <= dx + dw + 60);
    if (behind) {
      out += shadowEll(dx + dw / 2, k.floor + 8, dw * 0.52, 12) +
        rect(dx, dy, dw, 22, col, { sw: 2.6, rx: 4 }) +
        rect(dx + 14, dy + 22, dw - 28, dh - 22, shade(col, -0.14), { sw: 2.4 }) +
        rect(dx + 38, dy + 42, dw - 76, dh - 62, 'none', { stroke: shade(col, -0.28), sw: 2 });
    }
  }
  if (spec.depthFg !== false && spec.foreground !== false) out += DP.foreground(spec, k, c);
  if (k.indoor || !FG_LEAF_TYPES.has(spec.type)) return out;
  const T = c?.T ?? 0;
  const px = (k.bw > W && c?.cx != null) ? Math.max(-160, Math.min(160, -(c.cx - k.bw / 2) * 0.14)) : 0;
  const sw = Math.sin(T * 1.4) * 4;
  const col = spec.type === 'magic_forest' ? '#17383a' : spec.time === 'night' ? '#16221b' : '#2d4424';
  const leftEdge = k.bw > W ? Math.max(0, (c?.cx ?? k.bw / 2) - W / 2) : 0;
  const rightEdge = leftEdge + W;
  const sprig = (x, dir) => g(
    path(`M 0 0 Q ${dir * 90} ${34 + sw} ${dir * 165} ${90 + sw}`, 'none', { stroke: col, sw: 5, op: 0.28 }) +
    ell(dir * 70, 32 + sw * 0.4, 34, 13, col, { stroke: 'none', op: 0.24, tf: `rotate(${dir * 18} ${dir * 70} ${32})` }) +
    ell(dir * 130, 68 + sw * 0.8, 38, 14, col, { stroke: 'none', op: 0.22, tf: `rotate(${dir * 26} ${dir * 130} ${68})` }),
    `translate(${(x + px).toFixed(1)} -4)`
  );
  return out + sprig(leftEdge, 1) + sprig(rightEdge, -1);
}

// ---- Era & Setting Variants: Village / Modern City / 90s Retro (Real 2D Vector) ----
Object.assign(B, {
  kitchen_village: (spec) => {
    const fl = 840, sc = 1.55;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 480, mid: 960, right: 1440 },
      draw: (c) => {
        const ng = spec.time === 'night';
        let s = roomShell(W, '#e2ceb0', '#cbb08a', '#b39068', '#8d6b47', fl);
        for (let x = 90; x < W; x += 150) s += line(x, 0, x, fl - 22, { stroke: '#7a593a', sw: 3, op: 0.16 });
        // Bamboo window + matir chula (clay stove) + earthen pot + glowing embers
        s += rect(1260, 170, 280, 230, ng ? '#192238' : '#b8e0f6', { sw: 3, rx: 4 }) + line(1400, 170, 1400, 400, { sw: 2 }) + line(1260, 285, 1540, 285, { sw: 2 });
        s += rect(170, fl - 145, 310, 145, '#926c4c', { sw: 2.2, rx: 14 }) + ell(325, fl - 145, 92, 18, '#4a3324', { sw: 1.8 });
        s += ell(325, fl - 165, 58, 34, '#b55233', { sw: 2 }) + ell(325, fl - 42, 36, 16, '#ff7b29', { stroke: 'none', op: 0.88 });
        if (ng) s += indoorNight(W, [[325, fl - 42, 420, '#ff923b', 0.55], [1400, 285, 360, '#809ec7', 0.25]]);
        return s;
      },
    };
  },
  kitchen_city: (spec) => {
    const fl = 840, sc = 1.55;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 480, mid: 960, right: 1440 },
      draw: (c) => {
        const ng = spec.time === 'night';
        let s = roomShell(W, '#f3f6f9', '#dce4ec', '#d5dde6', '#b8c4d0', fl);
        // Tile backsplash + modular cabinets + marble counter + double-door fridge
        for (let y = 350; y < fl - 270; y += 45) s += line(120, y, 1140, y, { stroke: '#9aa8b8', sw: 1, op: 0.28 });
        s += rect(120, 110, 780, 210, '#3e5873', { sw: 2, rx: 6 }) + line(380, 110, 380, 320, { sw: 1.6 }) + line(640, 110, 640, 320, { sw: 1.6 });
        s += rect(120, fl - 260, 1020, 260, '#506f8f', { sw: 2 }) + rect(110, fl - 276, 1040, 22, '#fbfcfd', { sw: 1.8, rx: 4 });
        s += rect(1350, fl - 560, 320, 560, '#dce4ec', { sw: 2.2, rx: 10 }) + line(1350, fl - 335, 1670, fl - 335, { sw: 2 });
        if (ng) s += indoorNight(W, [[520, 340, 520, '#fff2d6', 0.45]]);
        return s;
      },
    };
  },
  kitchen_90s: (spec) => {
    const fl = 840, sc = 1.55;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 480, mid: 960, right: 1440 },
      draw: (c) => {
        const ng = spec.time === 'night';
        let s = roomShell(W, '#ebe3cc', '#d4c8a8', '#b8a686', '#948262', fl);
        // 90s wooden meat-safe (mitsef), brass pots, kerosene stove
        s += rect(160, fl - 440, 280, 440, '#855836', { sw: 2.2, rx: 5 }) + rect(185, fl - 405, 230, 150, '#bfc9bd', { sw: 1.8 });
        s += rect(630, fl - 220, 480, 220, '#a37b56', { sw: 2.2 }) + rect(760, fl - 285, 115, 65, '#4b6b5c', { sw: 2, rx: 5 });
        s += ell(980, fl - 242, 34, 22, '#c89b3c', { sw: 1.8 });
        if (ng) s += indoorNight(W, [[960, 220, 560, '#ffdf9e', 0.52]]);
        return s;
      },
    };
  },
  bedroom_village: (spec) => {
    const fl = 840, sc = 1.55;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 480, mid: 960, right: 1440 },
      draw: (c) => {
        const ng = spec.time === 'night';
        let s = roomShell(W, '#dfd0b8', '#c6b090', '#a68662', '#826444', fl);
        s += rect(210, fl - 180, 600, 120, '#7a4e2d', { sw: 2.2, rx: 6 }) + rect(225, fl - 208, 570, 38, '#e8b4a8', { sw: 1.8, rx: 8 });
        s += rect(235, fl - 235, 110, 32, '#fff8ef', { sw: 1.6, rx: 10 });
        s += rect(1220, 160, 260, 240, ng ? '#162033' : '#a8d5ef', { sw: 3, rx: 4 }) + line(1350, 160, 1350, 400, { sw: 2 });
        if (ng) s += indoorNight(W, [[920, 320, 480, '#ffd480', 0.48]]);
        return s;
      },
    };
  },
  bedroom_city: (spec) => {
    const fl = 840, sc = 1.55;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 480, mid: 960, right: 1440 },
      draw: (c) => {
        const ng = spec.time === 'night';
        let s = roomShell(W, '#f5f1e8', '#e2d9cb', '#cfbfa8', '#b09e84', fl);
        s += rect(200, fl - 240, 640, 180, '#46586e', { sw: 2.2, rx: 10 }) + rect(215, fl - 268, 610, 52, '#ffffff', { sw: 1.8, rx: 10 });
        s += rect(230, fl - 295, 130, 34, '#e2e8f0', { sw: 1.6, rx: 10 });
        s += rect(1280, fl - 560, 380, 560, '#735843', { sw: 2.2, rx: 6 }) + line(1470, fl - 560, 1470, fl, { sw: 1.8 });
        if (ng) s += indoorNight(W, [[900, 520, 420, '#ffe09e', 0.55]]);
        return s;
      },
    };
  },
  bachelor_bedroom: (spec) => {
    const fl = 840, sc = 1.55;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 540, mid: 960, right: 1420 },
      draw: (c) => {
        const ng = spec.time === 'night';
        let s = roomShell(W, '#efe6d5', '#dcd0ba', '#c4b296', '#9e8b6e', fl);
        // Window with night sky & curtains
        s += rect(1160, 180, 320, 300, ng ? '#162238' : '#9ed0f0', { sw: 3, rx: 6 });
        s += line(1320, 180, 1320, 480, { sw: 3 }) + line(1160, 330, 1480, 330, { sw: 3 });
        if (ng) s += circ(1240, 250, 24, '#fff2b8', { stroke: 'none', op: 0.9 }) + circ(1252, 244, 20, '#162238', { stroke: 'none' });
        s += rect(1140, 175, 56, 325, '#2a9d8f', { sw: 2.2, rx: 4 }) + rect(1444, 175, 56, 325, '#2a9d8f', { sw: 2.2, rx: 4 });
        // Cozy bachelor bed + headboard + fluffy pillows
        s += rect(340, fl - 310, 40, 310, '#6b482e', { sw: 2.4, rx: 6 });
        s += rect(360, fl - 210, 680, 160, '#264653', { sw: 2.4, rx: 10 });
        s += rect(375, fl - 245, 650, 56, '#f4f1de', { sw: 2, rx: 10 });
        s += rect(395, fl - 282, 155, 46, '#ffffff', { sw: 2, rx: 14 }) + rect(510, fl - 268, 120, 36, '#e0e7ef', { sw: 1.8, rx: 12 });
        // Side table with warm glowing table lamp + steaming tea mug
        s += rect(1060, fl - 190, 210, 190, '#785032', { sw: 2.2, rx: 6 }) + rect(1050, fl - 204, 230, 20, '#8f613e', { sw: 2.2, rx: 4 });
        // Lamp
        s += rect(1100, fl - 220, 48, 16, '#3a2c22', { sw: 2, rx: 3 }) + rect(1118, fl - 280, 12, 60, '#d4a373', { sw: 2 });
        s += path('M 1084 -280 L 1164 -280 L 1146 -340 L 1102 -340 Z'.replace(/-(\d+)/g, (_, n) => String(fl - +n)), '#ffd166', { sw: 2.2 });
        // Tea mug on side table
        s += rect(1195, fl - 244, 34, 40, '#e9f5f3', { sw: 2, rx: 5 }) + path(`M 1229 ${fl - 236} C 1244 ${fl - 236} 1244 ${fl - 214} 1229 ${fl - 214}`, 'none', { sw: 2.2 });
        s += path(`M 1206 ${fl - 252} Q 1200 ${fl - 268} 1210 ${fl - 282} M 1218 ${fl - 250} Q 1224 ${fl - 266} 1215 ${fl - 280}`, 'none', { stroke: '#ffffff', sw: 2.2, op: 0.7 });
        if (ng) s += indoorNight(W, [[1124, fl - 310, 480, '#ffd884', 0.62]]);
        return s;
      },
    };
  },
  scammer_den: (spec) => {
    const fl = 840, sc = 1.55;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 540, mid: 960, right: 1420 },
      draw: (c) => {
        const ng = spec.time === 'night';
        let s = roomShell(W, '#4a453f', '#38342f', '#2e2a26', '#211e1b', fl);
        // Cramped dark walls + ceiling fan shadow on back wall
        const ang = (c.T ?? 0) * 4.5;
        s += g(
          ell(0, 0, 140, 28, '#1d1b18', { stroke: 'none', op: 0.25 }) +
          ell(0, 0, 28, 140, '#1d1b18', { stroke: 'none', op: 0.25 }),
          `translate(520 260) rotate(${((ang * 57.3) % 360).toFixed(1)})`
        );
        // Grimy wall poster / sticky notes
        s += rect(1280, 240, 180, 130, '#d8cfb8', { sw: 2, rx: 3 }) + line(1300, 275, 1430, 275, { sw: 2 }) + line(1300, 305, 1400, 305, { sw: 2 });
        s += rect(1220, 220, 46, 46, '#ffd166', { sw: 1.6, rx: 2 }) + rect(1480, 270, 46, 46, '#ff8b8b', { sw: 1.6, rx: 2 });
        // Cluttered desk/table with phones, SIM packs, tangled chargers, notebook
        s += rect(740, fl - 210, 560, 24, '#5a3d28', { sw: 2.4, rx: 4 });
        s += rect(770, fl - 186, 24, 186, '#452e1e', { sw: 2.2 }) + rect(1245, fl - 186, 24, 186, '#452e1e', { sw: 2.2 });
        // Wooden chair
        s += rect(900, fl - 160, 130, 20, '#6a4830', { sw: 2.2, rx: 4 }) + rect(912, fl - 140, 18, 140, '#543824', { sw: 2 }) + rect(1000, fl - 140, 18, 140, '#543824', { sw: 2 });
        // Phones, SIM packets, notebook & tangled charger wires on desk
        s += rect(780, fl - 224, 62, 14, '#242933', { sw: 1.8, rx: 3 }) + rect(855, fl - 226, 56, 16, '#1f2937', { sw: 1.8, rx: 3 });
        s += rect(1060, fl - 222, 84, 12, '#f5efe0', { sw: 1.8, rx: 2 }); // notebook
        s += rect(1165, fl - 228, 42, 18, '#e63946', { sw: 1.8, rx: 2 }) + rect(1215, fl - 226, 42, 16, '#f4a261', { sw: 1.8, rx: 2 }); // SIM packs
        s += path(`M 810 ${fl - 210} C 830 ${fl - 150} 890 ${fl - 170} 875 ${fl - 120}`, 'none', { stroke: '#11141a', sw: 3 });
        // Dim hanging bulb
        s += line(960, 0, 960, 140, { stroke: '#1a1a1a', sw: 3 }) + circ(960, 152, 14, '#ffe599', { sw: 2 });
        if (ng) s += indoorNight(W, [[960, 170, 520, '#ffcf70', 0.55]]);
        return s;
      },
    };
  },
  bedroom_90s: (spec) => {
    const fl = 840, sc = 1.55;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 480, mid: 960, right: 1440 },
      draw: (c) => {
        const ng = spec.time === 'night';
        let s = roomShell(W, '#e6dec6', '#ccc0a0', '#ad9a7a', '#8c795b', fl);
        s += rect(220, fl - 210, 580, 150, '#6b4428', { sw: 2.2, rx: 6 }) + rect(235, fl - 236, 550, 34, '#d9e2cc', { sw: 1.8, rx: 6 });
        s += rect(1260, fl - 520, 320, 520, '#5e3c23', { sw: 2.2, rx: 6 }) + rect(960, 180, 120, 170, '#fff8eb', { sw: 1.8 });
        if (ng) s += indoorNight(W, [[940, 260, 520, '#ffe099', 0.5]]);
        return s;
      },
    };
  },
  living_village: (spec) => {
    const fl = 840, sc = 1.55;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 480, mid: 960, right: 1440 },
      draw: (c) => {
        const ng = spec.time === 'night';
        let s = roomShell(W, '#e5d7c0', '#cbb99a', '#a88864', '#866949', fl);
        s += rect(340, fl - 26, 780, 26, '#c79f56', { sw: 1.8, rx: 4 }) + rect(1180, fl - 180, 420, 180, '#7a5234', { sw: 2.2, rx: 8 });
        if (ng) s += indoorNight(W, [[960, 240, 560, '#ffd98a', 0.52]]);
        return s;
      },
    };
  },
  living_city: (spec) => {
    const fl = 840, sc = 1.55;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 480, mid: 960, right: 1440 },
      draw: (c) => {
        const ng = spec.time === 'night';
        let s = roomShell(W, '#f6f3ec', '#e3dcd0', '#d8cdbe', '#baa994', fl);
        s += rect(220, fl - 210, 620, 150, '#3a6b7c', { sw: 2.2, rx: 16 }) + rect(240, fl - 240, 160, 40, '#528a9e', { sw: 1.6, rx: 10 });
        s += rect(1220, 250, 440, 250, '#182026', { sw: 3, rx: 8 }) + rect(1236, 266, 408, 218, '#263542', { stroke: 'none' });
        if (ng) s += indoorNight(W, [[1440, 375, 480, '#8ad4ff', 0.35], [520, 200, 520, '#ffebb8', 0.42]]);
        return s;
      },
    };
  },
  living_90s: (spec) => {
    const fl = 840, sc = 1.55;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 480, mid: 960, right: 1440 },
      draw: (c) => {
        const ng = spec.time === 'night';
        let s = roomShell(W, '#ede4cd', '#d5c7a7', '#b5a282', '#917d5f', fl);
        s += rect(220, fl - 200, 580, 140, '#a67c46', { sw: 2.2, rx: 10 }) + rect(1280, fl - 220, 280, 220, '#6b4428', { sw: 2.2 });
        s += rect(1310, fl - 400, 220, 180, '#3b3b3b', { sw: 2.2, rx: 12 }) + rect(1330, fl - 380, 150, 130, '#4e5d66', { sw: 1.6, rx: 8 });
        if (ng) s += indoorNight(W, [[960, 220, 560, '#ffdf9e', 0.5]]);
        return s;
      },
    };
  },
});

// ---- Cinematic Drone-View & Animated Nature Environments (Real 2D Vector) ----
Object.assign(B, {
  drone_village_panorama: (spec) => {
    const fl = 920, sc = 1.15;
    return {
      floor: fl, sc, bw: W, indoor: false,
      slots: { left: 420, mid: 960, right: 1500 },
      draw: (c) => {
        const t = (c?.T ?? c?.t ?? 0), ng = spec.time === 'night';
        let s = sky(spec.time ?? 'day', W, 440, c) + lg('dvg', ng ? '#1a2e22' : '#7ac258', ng ? '#122118' : '#53943c');
        s += `<rect y="410" width="${W}" height="${H - 410}" fill="url(#dvg)"/>`;
        s += path('M 0 680 Q 480 560 960 660 T 1920 620 L 1920 710 Q 1440 740 960 730 T 0 760 Z', '#d4b483', { stroke: 'none', op: 0.88 });
        s += ell(1450, 540, 210, 70, ng ? '#193549' : '#4fa3d1', { stroke: '#3b6e4c', sw: 2.5 });
        for (const [hx, hy] of [[320, 480], [620, 440], [1080, 490]]) {
          s += rect(hx, hy, 130, 75, '#d9c2a3', { sw: 1.8 }) + path(`M ${hx - 12} ${hy} L ${hx + 65} ${hy - 42} L ${hx + 142} ${hy} Z`, '#b35c44', { sw: 1.8 });
        }
        return s;
      },
    };
  },
  drone_golden_paddy: (spec) => {
    const fl = 900, sc = 1.45;
    return {
      floor: fl, sc, bw: W, indoor: false,
      slots: { left: 460, mid: 960, right: 1460 },
      draw: (c) => {
        const T = (c?.T ?? c?.t ?? 0), nt = spec.time === 'night';
        let s = sky(spec.time ?? 'golden', W, 410, c) + lg('dpg', nt ? '#262b14' : '#c89b24', nt ? '#181c0c' : '#966d14');
        s += path('M 0 390 Q 480 340 960 375 T 1920 360 L 1920 430 L 0 430 Z', nt ? '#1c2b1e' : '#6c9442', { stroke: 'none' });
        s += `<rect y="390" width="${W}" height="${H - 390}" fill="url(#dpg)"/>`;
        s += paddyField(395, H - 395, T, nt);
        return s;
      },
    };
  },
  tree_avenue_breeze: (spec) => {
    const fl = 900, sc = 1.55;
    return {
      floor: fl, sc, bw: W, indoor: false,
      slots: { left: 460, mid: 960, right: 1460 },
      draw: (c) => {
        const t = (c?.T ?? c?.t ?? 0), ng = spec.time === 'night';
        let s = sky(spec.time ?? 'day', W, fl, c) + lg('tav', ng ? '#262830' : '#aeb7bc', ng ? '#1a1c22' : '#859096');
        s += `<rect y="${fl}" width="${W}" height="${H - fl}" fill="url(#tav)"/>`;
        for (const [tx, scale] of [[180, 1.1], [480, 0.85], [1440, 0.85], [1740, 1.1]]) {
          const sway = Math.sin(t * 2.1 + tx * 0.01) * 2.2;
          s += L.tree(tx, fl, scale * 1.38, { variant: 'broad', color: ng ? '#1e4028' : '#4a8c4a', sway, seed: tx });
        }
        return s;
      },
    };
  },
  banyan_tree_field: (spec) => {
    const fl = 900, sc = 1.55;
    return {
      floor: fl, sc, bw: W, indoor: false,
      slots: { left: 440, mid: 960, right: 1480 },
      draw: (c) => {
        const t = (c?.T ?? c?.t ?? 0), ng = spec.time === 'night';
        let s = sky(spec.time ?? 'day', W, fl, c) + lg('btf', ng ? '#1b3320' : '#73b35e', ng ? '#122416' : '#518a3f');
        s += `<rect y="${fl}" width="${W}" height="${H - fl}" fill="url(#btf)"/>`;
        const sway = Math.sin(t * 1.9) * 1.6;
        s += L.tree(960, fl, 1.95, { variant: 'banyan', color: ng ? '#1c3d24' : '#3d8242', trunkColor: '#6b4423', sway, seed: 91 });
        return s;
      },
    };
  },
  drone_playground_field: (spec) => {
    const fl = 910, sc = 1.25;
    return {
      floor: fl, sc, bw: W, indoor: false,
      slots: { left: 420, mid: 960, right: 1500 },
      draw: (c) => {
        const ng = spec.time === 'night';
        let s = sky(spec.time ?? 'day', W, 360, c) + lg('dpf', ng ? '#1c3b24' : '#65bf73', ng ? '#142919' : '#4a9956');
        s += `<rect y="320" width="${W}" height="${H - 320}" fill="url(#dpf)"/>`;
        s += rect(260, 440, 1400, 460, 'none', { stroke: '#fff', sw: 4.5, rx: 18, op: 0.5 }) + circ(960, 670, 95, 'none', { stroke: '#fff', sw: 4.5, op: 0.5 });
        return s;
      },
    };
  },
  drone_river_delta: (spec) => {
    const fl = 910, sc = 1.3;
    return {
      floor: fl, sc, bw: W, indoor: false,
      slots: { left: 420, mid: 960, right: 1500 },
      draw: (c) => {
        const t = (c?.T ?? c?.t ?? 0), ng = spec.time === 'night';
        let s = sky(spec.time ?? 'day', W, 370, c) + lg('drd', ng ? '#183024' : '#69b560', ng ? '#112219' : '#4b8c43');
        s += `<rect y="340" width="${W}" height="${H - 340}" fill="url(#drd)"/>`;
        s += path('M 0 540 Q 480 450 960 560 T 1920 510 L 1920 790 Q 1440 830 960 760 T 0 800 Z', ng ? '#18344a' : '#3a9ad9', { stroke: 'none' });
        const bx = ((t * 42) % (W + 200)) - 100;
        s += path(`M ${bx} 640 Q ${bx + 60} 670 ${bx + 120} 640 Z`, '#6e472b', { sw: 2 });
        return s;
      },
    };
  },
});

/** y of the water line where a boat floats */
const WATER_Y = { river: 735, pond: 820, ferry_ghat: 755, boat_race_river: 775, rainy_pond_lotus: 790, launch_ghat: 770, fish_farming_ghat: 775, gher_embankment: 745, kashful_riverbank: 735, lakeside_walkway: 760, launch_pontoon_rural: 755, pond_ghat: 790 };
/** doors and seats that a location draws by hand: [x, y (foot), width, height, colour] and [type, x, y (foot), seat height] */
const EXTRA = {
  corridor: { doors: [[1570, 806, 272, 570, '#47505e']], seats: [['bench', 420, 808, 86], ['bench', 700, 808, 86], ['bench', 980, 808, 86]] },
  school: { doors: [[1046, 700, 108, 160, '#3f8ea2']] }, hospital: { doors: [[1430, 640, 260, 560, '#8fa3b8']] }, police_station: { doors: [[1540, 795, 320, 552, '#454b57']] },
  room: { seats: [['bed', 620, 800, 98]] }, rice_mill_husking: { seats: [['bench', 790, 660, 78], ['bench', 1010, 660, 78]] }, mahajan_gaddi: { seats: [['bed', 660, 800, 90], ['bed', 1220, 800, 90]] },
  train_cabin: { seats: [['sofa', 400, 795, 84], ['sofa', 1520, 795, 84]] }, bus_interior: { seats: [['chair', 360, 795, 84], ['chair', 760, 795, 84], ['chair', 1160, 795, 84], ['chair', 1560, 795, 84]] },
  winter_pitha_hearth: { seats: [['chair', 657, 732, 62], ['chair', 1157, 732, 62]] }, living_city: { seats: [['sofa', 400, 790, 104], ['sofa', 680, 790, 104]] }, living_90s: { seats: [['sofa', 380, 790, 104], ['sofa', 660, 790, 104]] },
  bedroom_village: { seats: [['bed', 640, 790, 126]] }, bedroom_city: { seats: [['bed', 640, 800, 134]] }, bedroom_90s: { seats: [['bed', 620, 790, 130]] },
  bachelor_bedroom: { seats: [['bed', 700, 740, 120]] },
  scammer_den: { seats: [['chair', 965, 840, 126]] },
  personal_gaming_room: { seats: [['chair', 960, 955, 118]] },
  personal_gaming_room_side: { seats: [['chair', 1290, 955, 118]] },
  // Multi-level elevation zones: { id, x, x2, elev (+ = up, - = down), yOff, kind, occlude, rimY, clipBottom }
  ruined_mud_pit: { zones: [{ id: 'pit', x: 675, x2: 1205, elev: -70, yOff: 0, kind: 'pit', occlude: true, rimY: 858, clipBottom: true, wallColor: '#634c38', lipColor: '#402e20' }] },
  mossy_graveyard_fog: { zones: [{ id: 'pit', x: 185, x2: 525, elev: -95, yOff: 0, kind: 'pit', occlude: true, rimY: 865, clipBottom: true, wallColor: '#3f362d', lipColor: '#2a231c' }] },
  dawn_banyan_mud_house: { zones: [{ id: 'veranda', x: 2080, x2: 3060, elev: 36, yOff: -12, kind: 'platform' }] },
  bamboo_banyan_veranda: { zones: [{ id: 'veranda', x: 420, x2: 1500, elev: 34, yOff: -10, kind: 'platform' }] },
  pond_ghat_home: { zones: [{ id: 'steps', x: 760, x2: 1280, elev: -44, yOff: 0, kind: 'stairs' }, { id: 'water', x: 680, x2: 1360, elev: -95, yOff: 0, kind: 'pit', occlude: false, clipBottom: true }] },
  pond_ghat: { zones: [{ id: 'steps', x: 760, x2: 1280, elev: -44, yOff: 0, kind: 'stairs' }, { id: 'water', x: 680, x2: 1360, elev: -95, yOff: 0, kind: 'pit', occlude: false, clipBottom: true }] },
  ferry_ghat: { zones: [{ id: 'steps', x: 680, x2: 1240, elev: -42, yOff: 0, kind: 'stairs' }, { id: 'water', x: 620, x2: 1320, elev: -90, yOff: 0, kind: 'pit', occlude: false, clipBottom: true }] },
  rooftop_terrace: { zones: [{ id: 'ledge', x: 180, x2: 1740, elev: 28, yOff: 0, kind: 'platform' }] },
  balcony: { zones: [{ id: 'ledge', x: 220, x2: 1700, elev: 24, yOff: 0, kind: 'platform' }] },
  waj_mahfil: { zones: [{ id: 'stage', x: 240, x2: 1680, elev: 277, yOff: 0, kind: 'platform' }] },
};
// ---- 4 Rich Dynamic Home & Courtyard Environments (Real 2D Vector) ----
Object.assign(B, {
  courtyard_bloom: (spec) => {
    const fl = 960, sc = 1.5;
    return {
      floor: fl, sc, bw: W, indoor: false,
      slots: { left: 520, mid: 960, right: 1400 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec), sw = Math.sin(T * 2.1) * 6;
        let s = sky(spec.time ?? 'morning', W, 640, c) + ground(640, '#cfb282', '#b3905c');
        s += L.mudHouse(980, 648, 0.92, spec.house);
        // Flower garden beds + terracotta pots + swaying clothesline + butterflies
        for (const fx of [220, 340, 1540, 1680]) {
          s += rect(fx - 36, 610, 72, 34, '#8d5d3c', { sw: 1.8, rx: 4 }) + ell(fx, 598, 42, 20, nt ? '#244a28' : '#4f8c43', { sw: 1.6 });
          for (let k = -1; k <= 1; k++) s += circ(fx + k * 18, 592 + Math.abs(k) * 4, 6, k === 0 ? '#e65142' : '#f5b82e', { sw: 1 });
        }
        s += g(P.clothesline(380, 710, 0.95), `rotate(${(sw * 0.25).toFixed(2)} 380 570)`);
        if (!nt) s += P.butterfly_orbit(1520, 560, 0.9);
        return s + extras(spec.extras, c, { y: 780, xs: [1300, 260], s: 0.9 });
      },
    };
  },
  pond_ghat_home: (spec) => {
    const fl = 975, sc = 1.48;
    return {
      floor: fl, sc, bw: W, indoor: false,
      slots: { left: 500, mid: 960, right: 1420 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec), sw = Math.sin(T * 1.9) * 5;
        let s = sky(spec.time ?? 'day', W, 600, c) + ground(600, '#729e52', '#5f8a42');
        let mid = L.coconut(180, 600, 260, 0.82, 12 + sw * 0.5) + L.coconut(1740, 600, 260, 0.82, -12 + sw * 0.5);
        s += midParallax(mid, { bw: W }, c, 0.16);
        s += L.tinHouse(420, 620, 0.75, spec.sign ?? '');
        s += ell(1320, 770, 560, 145, nt ? '#1b2c44' : '#4f8fad', { sw: 2 });
        for (let i = 0; i < 10; i++) {
          const rx = 920 + ((i * 77 + T * 24) % 760), ry = 710 + (i % 4) * 32;
          s += path(`M ${rx} ${ry} q 18 -5 36 0`, 'none', { stroke: '#d8eef7', sw: 2, op: 0.65 });
        }
        s += P.floating_lotus(1220, 755, 0.9) + P.floating_lotus(1480, 795, 0.85);
        for (let k = 0; k < 4; k++) s += rect(740 + k * 24, 680 + k * 26, 200 - k * 24, 24, '#a69888', { sw: 1.8 });
        s += rect(-5, 890, W + 10, 195, '#c9ab78', { sw: 2 });
        return s;
      },
    };
  },
  village_veranda_cozy: (spec) => {
    const fl = 940, sc = 1.55;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 480, mid: 960, right: 1440 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec), sw = Math.sin(T * 2.0) * 4;
        let s = sky(spec.time ?? 'golden', W, 560, c) + roomShell(W, '#e2ceb0', '#c7ae88', '#b89468', '#92704a', fl - 120);
        // Open scenic courtyard archway + wooden veranda pillars + hanging vines & lantern
        s += rect(1080, 160, 520, 440, nt ? '#141e30' : '#a8dbf7', { sw: 3, rx: 6 });
        s += L.coconut(1460, 560, 220, 0.65, 10 + sw * 0.4);
        for (const px of [180, 980, 1700]) {
          L.ANCHOR.add('pillar', { id: `pillar_${px}`, x: px + 14, w: 28, top: 0, bottom: fl - 120, y: fl - 120 });
          s += rect(px, 0, 28, fl - 120, '#784b2a', { sw: 2 });
        }
        s += rect(260, fl - 150, 460, 30, '#8d5e3a', { sw: 2, rx: 4 }) + ell(1320, fl - 145, 32, 38, '#b55635', { sw: 2 });
        if (nt) s += indoorNight(W, [[1000, 280, 520, '#ffd47a', 0.58]]);
        return s;
      },
    };
  },
  modern_duplex_garden: (spec) => {
    const fl = 965, sc = 1.48;
    return {
      floor: fl, sc, bw: W, indoor: false,
      slots: { left: 480, mid: 960, right: 1440 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec), sw = Math.sin(T * 1.8) * 5;
        let s = sky(spec.time ?? 'day', W, 660, c) + ground(660, '#71b35d', '#589647');
        // Contemporary two-story duplex house + glass balcony + stone walkway + garden lamps
        s += rect(360, 210, 1180, 450, '#f3efe6', { sw: 2.2 }) + rect(330, 190, 1240, 32, '#3d4a5a', { sw: 2 });
        s += rect(460, 260, 340, 160, nt ? '#ffe699' : '#8ac4e6', { sw: 2 }) + rect(1040, 260, 400, 160, nt ? '#ffe699' : '#8ac4e6', { sw: 2 });
        s += rect(780, 440, 240, 220, '#5c402c', { sw: 2.2 }) + rect(1020, 390, 440, 52, '#5a6e82', { sw: 2, op: 0.7 });
        s += path('M 760 660 L 1040 660 L 1240 1080 L 580 1080 Z', '#cbbba2', { stroke: 'none' });
        s += g(P.tree(190, 680, 0.9, nt ? '#224024' : '#4a8c44') + P.tree(1740, 680, 0.9, nt ? '#224024' : '#4a8c44'), `translate(${(sw * 0.4).toFixed(1)} 0)`);
        if (nt) s += circ(480, 620, 16, '#ffe699', { stroke: 'none' }) + circ(1440, 620, 16, '#ffe699', { stroke: 'none' });
        return s;
      },
    };
  },
});

function paddyField(yTop, height, T, nt, pathFn = null) {
  let s = '';
  const bandCols = nt ? ['#282d16', '#33381b', '#3e4220', '#484a24'] : ['#9c8622', '#b99928', '#d4ad30', '#e3be3c'];
  const leafC = nt ? '#2f3d1d' : '#6e8c30', grainC = nt ? ['#524f24', '#635d2b'] : ['#e4b632', '#f3cf56'];
  const rows = 7;
  for (let row = 0; row < rows; row++) {
    const u = row / (rows - 1), y0 = yTop + u * height * 0.88;
    const waveOff = Math.sin(T * 1.9 + row) * 6;
    // Continuous soft undulating ridge of dense rice crop (eliminates bare empty dirt look)
    let ridge = `M -20 ${y0 + 18}`;
    for (let wx = 0; wx <= W + 160; wx += 160) {
      const wy = y0 + Math.sin(wx * 0.008 + row * 1.3 + T * 1.2) * (6 + u * 5);
      ridge += ` Q ${wx - 80} ${wy - 10} ${wx} ${wy}`;
    }
    ridge += ` L ${W + 160} ${y0 + 140} L -20 ${y0 + 140} Z`;
    s += path(ridge, bandCols[row % bandCols.length], { stroke: 'none', op: 0.92 });
    // Travelling golden wind highlight across the field
    s += path(`M 0 ${y0 + 24} Q 480 ${y0 + 10 + waveOff} 960 ${y0 + 24} T 1920 ${y0 + 20}`, 'none', { stroke: nt ? '#565c28' : '#f7db72', sw: 3 + u * 3, op: 0.22 });
    // Natural arching rice leaf tufts & drooping segmented panicles (ধানের পাতা ও ছড়া)
    const step = 30 - Math.round(u * 6), sc = 0.65 + u * 0.65;
    const [pL, pR] = pathFn ? pathFn(u) : [0, 0];
    for (let x = 10 + (row % 2) * 14; x < W; x += step) {
      if (pathFn && x > pL - 8 && x < pR + 8) continue;
      const sway = Math.sin(T * 2.2 - x * 0.009 + row * 0.7) * (8 * sc);
      const h = (38 + ((x * 7 + row * 13) % 14)) * sc;
      const tipX = x + sway + 8 * sc, tipY = y0 - h;
      // 2 slender arching leaves + curved golden panicle stem
      s += path(`M ${x} ${y0 + 18 * sc} Q ${x - 10 * sc} ${y0 - h * 0.4} ${x - 16 * sc + sway * 0.6} ${y0 - h * 0.65}`, 'none', { stroke: leafC, sw: 1.6 * sc, op: 0.85 });
      s += path(`M ${x + 2} ${y0 + 18 * sc} Q ${x + 12 * sc} ${y0 - h * 0.45} ${x + 18 * sc + sway * 0.6} ${y0 - h * 0.6}`, 'none', { stroke: leafC, sw: 1.5 * sc, op: 0.8 });
      s += path(`M ${x} ${y0 + 18 * sc} Q ${x + sway * 0.4} ${y0 - h * 0.55} ${tipX} ${tipY} Q ${tipX + 9 * sc} ${tipY + 5 * sc} ${tipX + 11 * sc} ${tipY + 14 * sc}`, 'none', { stroke: nt ? '#495222' : '#96a632', sw: 1.7 * sc });
      // Drooping cluster of tiny rice grains along the curved panicle tip (no heavy outline!)
      const gc = grainC[(x + row) % 2];
      for (let g0 = 0; g0 < 3; g0++) {
        const gx = tipX + (4 + g0 * 3.2) * sc, gy = tipY + (3 + g0 * 4.2) * sc;
        s += `<ellipse cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" rx="${(2.1 * sc).toFixed(1)}" ry="${(4.3 * sc).toFixed(1)}" transform="rotate(${(24 + g0 * 10 + sway * 0.5).toFixed(1)} ${gx.toFixed(1)} ${gy.toFixed(1)})" fill="${gc}"/>`;
      }
    }
  }
  return s;
}

Object.assign(B, {
  golden_paddy_path: (spec) => {
    const fl = 965, sc = 1.48;
    return {
      floor: fl, sc, bw: W, indoor: false,
      slots: { left: 720, mid: 960, right: 1200 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, tm = spec.time ?? 'golden', nt = tm === 'night';
        let s = sky(tm, W, 560, c) + lg('gppF', nt ? '#242914' : '#b89426', nt ? '#181c0d' : '#947018');
        // Distant village horizon: tree belt, swaying palms, small rural houses
        let mid = path('M -120 555 Q 320 490 760 535 Q 1240 480 1680 530 Q 1860 510 2040 540 L 2040 570 L -120 570 Z', nt ? '#1c2b1e' : '#5f8744', { stroke: 'none' });
        for (const [hx, hy, scH, roof] of [[240, 548, 0.42, '#b35c44'], [430, 544, 0.36, '#8a99a8'], [780, 542, 0.32, '#c99b44'], [1380, 544, 0.38, '#b35c44'], [1580, 548, 0.44, '#8c9aa8']]) {
          const hw = 110 * scH, hh = 56 * scH;
          mid += rect(hx, hy - hh, hw, hh, '#e3ceb0', { sw: 1.2 }) + path(`M ${hx - 10 * scH} ${hy - hh} L ${hx + hw / 2} ${hy - hh - 32 * scH} L ${hx + hw + 10 * scH} ${hy - hh} Z`, roof, { sw: 1.2 });
        }
        const pSw = Math.sin(T * 1.7) * 5;
        for (const [px, ph] of [[150, 190], [640, 150], [1220, 165], [1750, 200]]) mid += L.coconut(px, 556, ph, 0.55, 8 + pSw * 0.5);
        s += midParallax(mid, { bw: W }, c, 0.16);
        // Natural dense swaying golden paddy fields on BOTH sides + central winding metho path
        s += `<rect y="552" width="${W}" height="${H - 552}" fill="url(#gppF)"/>`;
        s += paddyField(560, H - 560, T, nt, (u) => [905 - u * 315, 1005 + u * 355]);
        s += path('M 915 552 Q 875 680 760 820 Q 670 940 560 1080 L 1380 1080 Q 1240 930 1135 810 Q 1030 675 995 552 Z', nt ? '#3d3326' : '#cfa872', { sw: 1.8 });
        s += path('M 935 552 Q 910 720 820 1080 L 1120 1080 Q 1020 720 975 552 Z', nt ? '#4d4132' : '#dfc08e', { stroke: 'none', op: 0.45 });
        return s + extras(spec.extras, c, { y: 840, xs: [840, 1080], s: 0.9 });
      },
    };
  },
  dhaka_bus_crowded: (spec) => {
    const fl = 1010, sc = 1.48;
    const rodY = 500;
    const drawMan = (p, T) => p.view === 'front' ? L.character({ ...p, handR: 'fist', handL: 'fist', noShadow: true, t: T }) : L.characterSide({ ...p, handR: 'fist', handL: 'fist', noShadow: true, t: T }, p.view === 'left' ? 'left' : 'right');
    const handPos = (p, jostle, leanDeg = 0) => {
      const side = p.view === 'front' ? 0 : (p.view === 'left' ? -1 : 1);
      const hx = p.x + jostle + (side === 0 ? 51 * p.sc : side * 24 * p.sc) + Math.sin(leanDeg * Math.PI / 180) * 145 * p.sc;
      const hy = p.y - 242 * p.sc + Math.abs(leanDeg) * 0.7;
      return [hx, hy];
    };
    const drawStrap = (hx, hy, rodTop) => {
      const strapTopX = hx - (hx - hx) * 0;
      const strapBot = Math.max(rodTop + 20, hy - 10);
      return line(strapTopX, rodTop, hx, strapBot, { stroke: '#262b32', sw: 4.2 }) +
        path(`M ${hx - 12} ${strapBot} L ${hx + 12} ${strapBot} L ${hx + 9} ${hy + 12} L ${hx - 9} ${hy + 12} Z`, '#e07a24', { sw: 2 });
    };
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 745, mid: 825, right: 905 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec), jolt = Math.sin(T * 13) * 2.2;
        const winId = uid('bw');
        // 1. Moving Dhaka City Traffic & Metro Viaduct scrolling outside bus windows
        let city = sky(spec.time ?? 'day', W, 470, c);
        const scroll = -((T * 240) % 1920);
        let strip = rect(-100, 155, 4200, 26, nt ? '#333b48' : '#96a0ab', { stroke: 'none' });
        for (let px = 0; px < 4000; px += 460) strip += rect(px, 181, 34, 280, nt ? '#282f3a' : '#808a96', { stroke: 'none' });
        for (let i = 0; i < 16; i++) {
          const bx = i * 240, bh = 140 + ((i * 67) % 150);
          strip += rect(bx, 455 - bh, 210, bh, nt ? '#1e283b' : ['#d6b796', '#9ab4c9', '#cca892', '#b8c6b4', '#dfc79b'][i % 5], { sw: 1.4 });
          for (let wy = 472 - bh; wy < 435; wy += 40) for (let wx = bx + 20; wx < bx + 185; wx += 42) strip += rect(wx, wy, 20, 20, nt ? ((wx + wy) % 3 ? '#f4d378' : '#263042') : '#6e8ea6', { stroke: 'none' });
          if (i % 3 === 1) strip += P.car(bx + 60, 445, 0.55, ['#c9483b', '#2e7d5e', '#3a6ea5'][i % 3], T * 4, nt);
        }
        city += `<g transform="translate(${scroll.toFixed(1)} 0)">${strip}</g><rect y="445" width="${W}" height="80" fill="${nt ? '#262830' : '#6e747c'}"/>`;
        // 2. Bus Ceiling Perspective, Window Frames, Rubber Seals & Glass Sheen
        let bus = `<defs><clipPath id="${winId}">${[90, 535, 980, 1425].map(wx => `<rect x="${wx}" y="128" width="405" height="310" rx="22"/>`).join('')}</clipPath></defs>`;
        bus += g(city, null, { clip: `url(#${winId})` });
        let wall = `<path d="M 0 0 H ${W} V 825 H 0 Z ${[90, 535, 980, 1425].map(wx => `M ${wx + 22} 128 H ${wx + 383} A 22 22 0 0 1 ${wx + 405} 150 V 416 A 22 22 0 0 1 ${wx + 383} 438 H ${wx + 22} A 22 22 0 0 1 ${wx} 416 V 150 A 22 22 0 0 1 ${wx + 22} 128 Z`).join(' ')}" fill="${nt ? '#2d3742' : '#cfdbe3'}" fill-rule="evenodd"/>`;
        // Curved ceiling + AC duct strip + fluorescent tube lights
        wall += path(`M 0 0 H ${W} V 104 Q 960 76 0 104 Z`, nt ? '#222a33' : '#9fb2bf', { sw: 2 });
        for (const lx of [280, 740, 1180, 1640]) wall += rect(lx - 90, 32, 180, 22, nt ? '#eef8ff' : '#f7fafc', { sw: 1.8, rx: 8 });
        // Ribbed anti-slip bus floor with perspective aisle lines
        wall += rect(-5, 815, W + 10, 270, nt ? '#2a2e34' : '#434a52', { sw: 2.2 });
        for (let y = 845; y < 1070; y += 34) wall += line(0, y, W, y, { stroke: '#272c32', sw: 1.5, op: 0.45 });
        for (const wx of [90, 535, 980, 1425]) {
          wall += rect(wx, 128, 405, 310, 'none', { stroke: '#2b3138', sw: 7, rx: 22 }) + rect(wx + 6, 134, 393, 298, 'none', { stroke: '#8c99a6', sw: 2.5, rx: 18 });
          wall += line(wx, 232, wx + 405, 232, { stroke: '#4a545e', sw: 4 }) + line(wx + 202, 232, wx + 202, 438, { stroke: '#4a545e', sw: 3.5 });
          wall += `<polygon points="${wx + 30},138 ${wx + 95},138 ${wx + 45},428 ${wx + 12},428" fill="#ffffff" opacity="0.14"/>`;
        }
        // Authentic Dhaka Bus Signboards
        wall += rect(70, 56, 300, 36, '#d94436', { sw: 1.8, rx: 5 }) + text(220, 80, 'সংরক্ষিত আসন: মহিলা ও প্রতিবন্ধী', { size: 15, fill: '#fff' });
        wall += rect(1510, 56, 340, 36, '#fff8eb', { sw: 1.8, rx: 5 }) + text(1680, 80, 'মিরপুর ১০ ↔ ফার্মগেট ↔ মতিঝিল', { size: 15, fill: '#1e2838' });
        // 3. Full Row of High-Back Bus Seats + Seated Passengers facing travel direction (side view)
        const seatedSpecs = [
          { x: 170, view: 'right', gender: 'female', top: '#7c3aed', bottom: 'skirt', hair: 'bun', headwear: 'hijab', hijabColor: '#5b3c7a', expr: 'worried', poseL: 'hold', poseR: 'hold' },
          { x: 425, view: 'right', gender: 'male', top: '#3b82f6', bottom: 'pajama', hair: 'short', glasses: true, mustache: 'thin', expr: 'sad', poseL: 'fold', poseR: 'fold' },
          { x: 685, view: 'front', gender: 'female', age: 'elder', top: '#e2e8f0', bottom: 'skirt', hair: 'lowbun', headwear: 'hijabOld', hijabColor: '#d8d4ca', glasses: true, old: true, expr: 'neutral', poseL: 'hold', poseR: 'hold' },
          { x: 960, view: 'right', gender: 'male', top: '#e0703a', bottom: 'pajama', hair: 'sidePart', stubble: true, expr: 'annoyed', poseL: 'fold', poseR: 'phone' },
          { x: 1235, view: 'right', gender: 'female', top: '#c0396b', bottom: 'pajama', orna: '#f59e0b', hair: 'braid', lashes: true, expr: 'talking', poseL: 'hold', poseR: 'hold' },
          { x: 1495, view: 'right', gender: 'male', top: '#2f8a8a', bottom: 'pajama', hair: 'curly', expr: 'worried', poseL: 'hold', poseR: 'hold' },
          { x: 1750, view: 'left', gender: 'male', age: 'elder', top: '#f1ece0', bottom: 'pajama', headwear: 'tupi', beard: 'grey', old: true, expr: 'sad', poseL: 'fold', poseR: 'fold' },
        ];
        for (const p of seatedSpecs) {
          const sx = p.x;
          wall += rect(sx - 96, 468, 192, 342, '#245882', { sw: 2.2, rx: 18 }) + rect(sx - 82, 474, 164, 52, '#d8e0e8', { sw: 1.6, rx: 12 });
          wall += rect(sx - 88, 456, 176, 14, '#c0cad4', { sw: 1.6, rx: 6 });
          wall += g(drawMan({ ...p, sit: true }, T), `translate(${sx} 825) scale(1.16)`);
          wall += rect(sx - 98, 725, 196, 88, '#1e4a6e', { sw: 2, rx: 10 });
        }
        // 4. Overhead Stainless Grab Bar at Reachable Height (y=472) & Vertical Poles
        wall += rect(20, rodY, W - 40, 11, '#e2e8f0', { sw: 2, rx: 5 });
        for (const px of [210, 620, 1140, 1630]) wall += rect(px - 6, 98, 12, 725, '#dfe6ec', { sw: 1.8 }) + line(px - 2, 100, px - 2, 820, { stroke: '#fff', sw: 2, op: 0.6 });
        // 5. Ultra-Cramped Shoulder-to-Shoulder & Foot-Overlapping Standing Crowd (mostly true SIDE PROFILE facing travel dir!)
        const backCrowd = [
          { x: 95, y: 924, sc: 1.30, view: 'right', gender: 'male', top: '#475569', bottom: 'pajama', hair: 'short', beard: 'short', expr: 'worried', poseL: 'down', poseR: 'stretch' },
          { x: 162, y: 932, sc: 1.32, view: 'right', gender: 'male', top: '#0284c7', bottom: 'pajama', hair: 'sidePart', stubble: true, expr: 'annoyed', poseL: 'hold', poseR: 'stretch' },
          { x: 230, y: 920, sc: 1.29, view: 'right', gender: 'male', top: '#64748b', bottom: 'pajama', hair: 'short', expr: 'sad', poseL: 'down', poseR: 'stretch' },
          { x: 298, y: 934, sc: 1.33, view: 'right', gender: 'male', top: '#f8fafc', bottom: 'pajama', tie: '#b91c1c', hair: 'sidePart', glasses: true, expr: 'worried', poseL: 'hold', poseR: 'stretch', prop: 'bag' },
          { x: 368, y: 924, sc: 1.30, view: 'right', gender: 'male', top: '#4d7c0f', bottom: 'pajama', hair: 'short', mustache: 'thin', expr: 'confused', poseL: 'down', poseR: 'stretch' },
          { x: 438, y: 932, sc: 1.32, view: 'right', gender: 'male', top: '#b45309', bottom: 'pajama', hair: 'short', mustache: 'handlebar', expr: 'angry', poseL: 'down', poseR: 'stretch' },
          { x: 510, y: 926, sc: 1.30, view: 'right', gender: 'male', top: '#0f766e', bottom: 'pajama', hair: 'short', stubble: true, expr: 'annoyed', poseL: 'down', poseR: 'stretch' },
          { x: 582, y: 934, sc: 1.32, view: 'front', gender: 'male', top: '#65a30d', bottom: 'pajama', hair: 'curly', expr: 'worried', poseL: 'down', poseR: 'stretch' },
          { x: 655, y: 926, sc: 1.30, view: 'right', gender: 'male', top: '#9a3412', bottom: 'pajama', hair: 'flat', glasses: true, expr: 'sad', poseL: 'down', poseR: 'stretch' },
          { x: 1055, y: 928, sc: 1.31, view: 'right', gender: 'male', top: '#dc2626', bottom: 'pajama', hair: 'curly', expr: 'shocked', poseL: 'hold', poseR: 'stretch' },
          { x: 1125, y: 934, sc: 1.33, view: 'right', gender: 'male', top: '#334155', bottom: 'pajama', hair: 'flat', glasses: true, expr: 'worried', poseL: 'down', poseR: 'stretch' },
          { x: 1195, y: 924, sc: 1.30, view: 'left', gender: 'male', top: '#6d28d9', bottom: 'pajama', hair: 'short', expr: 'annoyed', poseL: 'stretch', poseR: 'down' },
          { x: 1265, y: 932, sc: 1.32, view: 'right', gender: 'male', top: '#0e7490', bottom: 'pajama', hair: 'short', beard: 'short', expr: 'sad', poseL: 'down', poseR: 'stretch' },
          { x: 1338, y: 924, sc: 1.30, view: 'right', gender: 'male', top: '#78716c', bottom: 'pajama', hair: 'sidePart', expr: 'sleepy', poseL: 'down', poseR: 'stretch' },
          { x: 1410, y: 934, sc: 1.33, view: 'right', gender: 'male', top: '#1d4ed8', bottom: 'pajama', hair: 'short', glasses: true, expr: 'worried', poseL: 'hold', poseR: 'stretch' },
          { x: 1482, y: 926, sc: 1.30, view: 'front', gender: 'male', top: '#a16207', bottom: 'pajama', hair: 'curly', mustache: 'thin', expr: 'annoyed', poseL: 'down', poseR: 'stretch' },
          { x: 1554, y: 932, sc: 1.32, view: 'right', gender: 'male', top: '#047857', bottom: 'pajama', hair: 'short', expr: 'worried', poseL: 'down', poseR: 'stretch' },
          { x: 1628, y: 926, sc: 1.30, view: 'right', gender: 'male', top: '#4338ca', bottom: 'pajama', hair: 'flat', expr: 'sad', poseL: 'down', poseR: 'stretch' },
          { x: 1702, y: 934, sc: 1.32, view: 'left', gender: 'male', top: '#b91c1c', bottom: 'pajama', hair: 'short', expr: 'angry', poseL: 'stretch', poseR: 'hold' },
          { x: 1776, y: 926, sc: 1.30, view: 'left', gender: 'male', top: '#0369a1', bottom: 'pajama', hair: 'curly', expr: 'worried', poseL: 'stretch', poseR: 'down' },
        ];
        // Second front-aisle overlapping crowd packed tight beside each other and overlapping feet (y=982..998)
        const frontCrowd = [
          { x: 135, y: 984, sc: 1.38, view: 'right', gender: 'male', top: '#52525b', bottom: 'pajama', hair: 'short', expr: 'annoyed', poseL: 'fold', poseR: 'stretch' },
          { x: 208, y: 992, sc: 1.40, view: 'right', gender: 'male', top: '#7f1d1d', bottom: 'pajama', hair: 'sidePart', glasses: true, expr: 'worried', poseL: 'hold', poseR: 'stretch' },
          { x: 282, y: 986, sc: 1.38, view: 'right', gender: 'male', top: '#1e3a8a', bottom: 'pajama', hair: 'short', stubble: true, expr: 'angry', poseL: 'down', poseR: 'stretch' },
          { x: 356, y: 994, sc: 1.40, view: 'right', gender: 'male', top: '#9a3412', bottom: 'pajama', hair: 'curly', expr: 'worried', poseL: 'hold', poseR: 'stretch' },
          { x: 432, y: 986, sc: 1.38, view: 'right', gender: 'male', top: '#365314', bottom: 'pajama', hair: 'short', expr: 'sad', poseL: 'down', poseR: 'stretch' },
          { x: 508, y: 994, sc: 1.40, view: 'front', gender: 'male', top: '#4b5563', bottom: 'pajama', hair: 'flat', mustache: 'thin', expr: 'annoyed', poseL: 'down', poseR: 'stretch' },
          { x: 584, y: 988, sc: 1.38, view: 'right', gender: 'male', top: '#065f46', bottom: 'pajama', hair: 'short', expr: 'worried', poseL: 'hold', poseR: 'stretch' },
          { x: 1320, y: 986, sc: 1.39, view: 'right', gender: 'male', top: '#4c1d95', bottom: 'pajama', hair: 'sidePart', expr: 'annoyed', poseL: 'hold', poseR: 'stretch' },
          { x: 1396, y: 994, sc: 1.40, view: 'right', gender: 'male', top: '#0f766e', bottom: 'pajama', hair: 'short', mustache: 'thin', expr: 'worried', poseL: 'down', poseR: 'stretch' },
          { x: 1472, y: 988, sc: 1.38, view: 'right', gender: 'male', top: '#991b1b', bottom: 'pajama', hair: 'flat', glasses: true, expr: 'angry', poseL: 'hold', poseR: 'stretch' },
          { x: 1548, y: 994, sc: 1.40, view: 'front', gender: 'male', top: '#3f3f46', bottom: 'pajama', hair: 'short', expr: 'sad', poseL: 'stretch', poseR: 'hold' },
          { x: 1624, y: 986, sc: 1.38, view: 'left', gender: 'male', top: '#1d4ed8', bottom: 'pajama', hair: 'curly', expr: 'worried', poseL: 'stretch', poseR: 'down' },
          { x: 1700, y: 994, sc: 1.40, view: 'left', gender: 'male', top: '#7c2d12', bottom: 'pajama', hair: 'short', expr: 'annoyed', poseL: 'stretch', poseR: 'hold' },
        ];
        const bk = c?.brake ?? null, bWhip = bk?.whip ?? 0, bDir = bk?.dir ?? 1;
        [...backCrowd, ...frontCrowd].forEach((p, i) => {
          const jostle = Math.sin(T * 4.6 + i * 1.15) * 7 + 22 * bDir * bWhip;
          const baseLean = Math.sin(T * 4.6 + i * 1.15) * 2.8;
          const brkLean = 20 * bWhip;
          const pActive = Math.abs(bWhip) > 0.2 ? { ...p, view: bDir < 0 ? 'left' : 'right', expr: bWhip > 0.25 ? 'shocked' : p.expr } : p;
          if (pActive.poseR === 'stretch' || pActive.poseL === 'stretch') {
            const [hx, hy] = handPos(pActive, jostle, (baseLean + brkLean) * (pActive.view === 'left' ? -1 : 1));
            const topX = hx - bDir * 28 * bWhip;
            const strapBot = Math.max(rodY + 24, hy - 10);
            wall += line(topX, rodY + 4, hx, strapBot, { stroke: '#262b32', sw: 4.2 }) +
              path(`M ${hx - 12} ${strapBot} L ${hx + 12} ${strapBot} L ${hx + 9} ${hy + 12} L ${hx - 9} ${hy + 12} Z`, '#e07a24', { sw: 2 });
          }
          wall += g(drawMan({ ...pActive, lean: baseLean + brkLean }, T), `translate(${(p.x + jostle).toFixed(1)} ${p.y}) scale(${p.sc})`);
        });
        bus += g(wall, `translate(${(bDir * -10 * bWhip).toFixed(1)} ${jolt.toFixed(2)}) rotate(${((c?.vehicle?.noseDive ?? 0) * 0.18).toFixed(2)} 960 720)`);
        if (nt) bus += indoorNight(W, [[280, 60, 460, '#dff0ff', 0.45], [960, 60, 460, '#dff0ff', 0.45], [1640, 60, 460, '#dff0ff', 0.45]]);
        return bus;
      },
      fg: (c) => {
        const T = c?.T ?? c?.t ?? 0, jolt = Math.sin(T * 13) * 2.2;
        const bk = c?.brake ?? null, bWhip = bk?.whip ?? 0, bDir = bk?.dir ?? 1;
        const doList = [].concat(c?.beat?.do ?? []);
        const raised = new Set(doList.filter(x => /^(raise_hand|raise_hands|stretch):/.test(x)).map(x => x.split(':')[1]));
        const st = c?.st ?? {}, facingMap = c?.beat?.facing ?? {};
        let f = rect(600, rodY - 2, 720, 11, '#eef3f7', { sw: 2, rx: 5 });
        const slots = new Set([680, 775.5, 855.5, 940.5, 1020, 1105]);
        const strapDraw = (hx, hy) => {
          const topX = hx - bDir * 30 * bWhip, strapBot = Math.max(rodY + 25, hy - 10);
          return line(topX, rodY + 5, hx, strapBot, { stroke: '#262b32', sw: 4.5 }) +
            path(`M ${hx - 12} ${strapBot} L ${hx + 12} ${strapBot} L ${hx + 9} ${hy + 12} L ${hx - 9} ${hy + 12} Z`, '#e07a24', { sw: 2 });
        };
        for (const id of raised) {
          const s = st[id]; if (!s || !s.vis) continue;
          const fc = bk && bWhip > 0.2 ? (bDir < 0 ? 'side_left' : 'side_right') : (facingMap[id] ?? s.view);
          const side = (fc === 'side_left' || fc === 'left' || s.dir < 0) ? -1 : (fc === 'side_right' || fc === 'right' || s.view === 'side') ? 1 : 0;
          const hx = s.x + 24 * bDir * bWhip + (side !== 0 ? side * 24 * sc : 51 * sc) + bDir * 44 * bWhip;
          f += strapDraw(hx, fl - 242 * sc + Math.abs(bWhip) * 14);
          for (const sx of [...slots]) if (Math.abs(sx - (s.x + (side !== 0 ? side * 24 * sc : 0))) < 42) slots.delete(sx);
        }
        for (const rx of slots) f += strapDraw(rx + bDir * 34 * bWhip, rodY + 62);
        return g(f, `translate(0 ${jolt.toFixed(2)})`);
      },
    };
  },
  dhaka_bus_door: (spec) => {
    const fl = 980, sc = 1.44;
    const busPos = (c) => {
      const T = c?.T ?? c?.t ?? 0, lt = c?.lt ?? T, dep = c?.busDepart;
      const v = c?.vehicle ?? PH.vehicleState({ T, lt, cruiseV: 220, wheelR: 68, departAt: dep ?? null, brakeAt: c?.brake?.at ?? null });
      return { bx: v.bx, scroll: v.scroll, moving: v.moving, wheelRad: v.wheelRad, noseDive: v.noseDive, windDrag: v.windDrag, bump: v.bump };
    };
    return {
      floor: fl, sc, bw: W, indoor: false,
      slots: { left: 760, mid: 920, right: 1320 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec);
        const { bx: busX, scroll, moving, wheelRad, noseDive, windDrag, bump } = busPos(c);
        let s = sky(spec.time ?? 'day', W, 620, c);
        // Dhaka street & buildings (scroll gently while coasting, stay planted as solid ground once jumper lands & bus speeds away!)
        let strip = rect(-400, 190, 4800, 28, nt ? '#2b323d' : '#96a0ab', { stroke: 'none' });
        for (let px = -200; px < 4400; px += 440) strip += rect(px, 218, 38, 380, nt ? '#222832' : '#808a96', { stroke: 'none' });
        for (let i = -1; i < 18; i++) {
          const bx0 = i * 245, bh = 190 + ((Math.abs(i) * 59) % 170);
          strip += rect(bx0, 600 - bh, 220, bh, nt ? '#1e2738' : ['#d6b896', '#9bb5c9', '#cca792', '#b6c4b0', '#dfd0a8'][Math.abs(i) % 5], { sw: 1.8 });
          for (let wy = 620 - bh; wy < 575; wy += 42) for (let wx = bx0 + 22; wx < bx0 + 195; wx += 44) strip += rect(wx, wy, 20, 22, nt ? ((wx + wy) % 3 ? '#f4d378' : '#263042') : '#6e8ea6', { stroke: 'none' });
        }
        strip += rect(-400, 600, 4800, 340, nt ? '#2b2f36' : '#585e66', { stroke: 'none' });
        for (let dx = -200; dx < 4400; dx += 200) strip += rect(dx, 760, 110, 11, '#f2eee4', { stroke: 'none', op: 0.78 });
        s += `<g transform="translate(${scroll.toFixed(1)} 0)">${strip}</g>`;
        s += rect(-10, 915, W + 20, 170, nt ? '#3c3832' : '#b8a892', { sw: 2.5 });
        if (busX > 2400) return s; // Bus has already sped completely off-screen to the right!
        // Life-sized Dhaka Local Bus Exterior + Open Folding Gate translated cleanly by busX
        const by = 185 + bump;
        const winClip = uid('bdw'), drvClip = uid('bdd');
        let bus = ell(busX + 560, 985, 580, 22, 'rgba(20,18,16,0.3)', { stroke: 'none' });
        bus += `<defs>
          <clipPath id="${winClip}">${[0, 1].map(w => `<rect x="${30 + w * 315}" y="${by + 135}" width="290" height="290" rx="14"/>`).join('')}</clipPath>
          <clipPath id="${drvClip}"><path d="M 965 ${by + 125} L 1100 ${by + 132} Q 1122 ${by + 185} 1122 ${by + 420} L 965 ${by + 420} Z"/></clipPath>
        </defs>`;
        // Bus body with cutout for OPEN doorway at x = 670..940
        bus += path(`M -10 ${by + 20} L 1060 ${by + 20} Q 1110 ${by + 26} 1120 ${by + 110} L 1125 ${by + 740} Q 1125 ${by + 785} 1085 ${by + 785} L 940 ${by + 785} L 940 ${by + 125} L 670 ${by + 125} L 670 ${by + 785} L -10 ${by + 785} Z`, '#2d7a4f', { sw: 3 });
        bus += rect(-10, by + 485, 680, 62, '#d94436', { sw: 2 }) + rect(940, by + 485, 184, 62, '#d94436', { sw: 2 });
        bus += rect(360, by + 42, 460, 44, '#fff8eb', { sw: 2, rx: 6 }) + text(590, by + 72, 'মিরপুর ১০ ↔ মতিঝিল • সিটিং সার্ভিস', { size: 22, fill: '#1e2838' });
        for (let w = 0; w < 2; w++) bus += rect(30 + w * 315, by + 135, 290, 290, nt ? '#324860' : '#a8d4ed', { sw: 2, rx: 14 });
        const winSpecs = [
          { top: '#475569', hair: 'short', mustache: 'thin', expr: 'worried', poseR: 'down' },
          { top: '#b45309', hair: 'sidePart', glasses: true, expr: 'annoyed', poseR: 'stretch' },
          { top: '#0f766e', hair: 'flat', expr: 'sad', poseR: 'down' },
          { top: '#1d4ed8', hair: 'short', headwear: 'tupi', expr: 'worried', poseR: 'stretch' },
          { top: '#dc2626', hair: 'sidePart', expr: 'shocked', poseR: 'down' },
          { top: '#6d28d9', hair: 'curly', glasses: true, expr: 'annoyed', poseR: 'stretch' },
          { top: '#047857', hair: 'short', beard: 'short', expr: 'sad', poseR: 'down' },
          { top: '#9a3412', hair: 'flat', expr: 'worried', poseR: 'stretch' },
        ];
        let winPax = '';
        for (let w = 0; w < 2; w++) {
          const wx = 30 + w * 315;
          for (let k = 0; k < 4; k++) {
            const px = wx + 44 + k * 66, sp0 = winSpecs[w * 4 + k];
            winPax += g(L.characterSide({ gender: 'male', ...sp0, poseL: 'down', noShadow: true, t: T }, 'right'), `translate(${px} ${by + 530}) scale(1.02)`);
          }
        }
        bus += g(winPax, null, { clip: `url(#${winClip})` });
        for (let w = 0; w < 2; w++) {
          const wx = 30 + w * 315;
          bus += rect(wx, by + 135, 290, 290, 'none', { stroke: '#1e2838', sw: 5, rx: 14 });
          bus += line(wx, by + 245, wx + 290, by + 245, { stroke: '#3a424c', sw: 5 });
        }
        // Dark interior behind open doorway + steps + hanging passenger + helper during departure
        bus += rect(670, by + 125, 270, 660, '#1e2730', { sw: 2.5 });
        bus += g(L.characterSide({ gender: 'male', top: '#4f6d8c', hair: 'short', mustache: 'thin', expr: 'worried', poseL: 'down', poseR: 'stretch', noShadow: true, t: T }, 'right'), `translate(715 ${by + 740}) scale(1.24)`);
        if (c?.busDepart != null) bus += g(L.characterSide({ gender: 'male', top: '#d97736', bottom: 'pajama', pajama: '#3b4252', hair: 'short', mustache: 'thin', expr: 'smug', poseL: 'down', poseR: 'stretch', noShadow: true, t: T }, 'right'), `translate(765 ${by + 775}) scale(1.36)`);
        bus += rect(670, by + 695, 270, 42, '#475569', { sw: 2.4 }) + rect(670, by + 737, 270, 48, '#334155', { sw: 2.6 });
        // Front windshield + side-profile driver
        bus += path(`M 965 ${by + 125} L 1100 ${by + 132} Q 1122 ${by + 185} 1122 ${by + 420} L 965 ${by + 420} Z`, nt ? '#3b526b' : '#b8e0f6', { sw: 3 });
        bus += g(g(L.characterSide({ gender: 'male', top: '#546373', hair: 'flat', glasses: true, mustache: 'handlebar', expr: 'determined', noShadow: true, sit: true }, 'right'), `translate(1038 ${by + 510}) scale(1.18)`), null, { clip: `url(#${drvClip})` });
        bus += path(`M 965 ${by + 125} L 1100 ${by + 132} Q 1122 ${by + 185} 1122 ${by + 420} L 965 ${by + 420} Z`, 'none', { stroke: '#1e2838', sw: 4 });
        // Bumper, headlight, wheels spinning at exact displacement RPM
        bus += rect(-10, by + 768, 1142, 28, '#262a30', { sw: 2.2, rx: 5 });
        bus += rect(1082, by + 650, 38, 42, nt ? '#fff5a0' : '#f7e588', { sw: 2, rx: 6 });
        const spkDeg = ((wheelRad * 180) / Math.PI) % 360;
        for (const wx of [250, 1020]) {
          bus += circ(wx, by + 792, 68, '#20242a', { sw: 3 }) + circ(wx, by + 792, 34, '#9aa3ad', { sw: 2.2 });
          bus += g(line(-28, 0, 28, 0, { stroke: '#4a5562', sw: 5 }) + line(0, -28, 0, 28, { stroke: '#4a5562', sw: 5 }), `translate(${wx} ${by + 792}) rotate(${spkDeg.toFixed(1)})`);
        }
        if (moving) {
          // Speed lines scaled by windDrag + exhaust puffs while bus rockets rightward off screen
          const tLoc = c?.lt ?? T, swing = Math.min(1, 0.22 + tLoc * 1.25), leafW = Math.round(135 * (1 - swing * 0.72));
          bus += rect(670, by + 125, leafW, 650, '#1f5e3b', { sw: 2.8, rx: 4 }) + rect(940 - leafW, by + 125, leafW, 650, '#1f5e3b', { sw: 2.8, rx: 4 });
          bus += rect(666, by + 230, 12, 495, '#e2e8f0', { sw: 2, rx: 5 }) + rect(932, by + 230, 12, 495, '#e2e8f0', { sw: 2, rx: 5 });
          for (let k = 0; k < 4; k++) bus += line(-80 - k * 75, by + 240 + k * 145, -18 - k * 45, by + 240 + k * 145, { stroke: '#ffffff', sw: 4, op: +(0.25 + 0.35 * windDrag).toFixed(2) });
        }
        const pitch = noseDive ? ` rotate(${(noseDive * 0.45).toFixed(2)} 620 820)` : '';
        return s + ((busX || noseDive) ? g(bus, `translate(${busX.toFixed(1)} 0)${pitch}`) : bus);
      },
      fg: (c) => {
        const T = c?.T ?? c?.t ?? 0, bump = Math.sin(T * 11) * 1.8, by = 185 + bump;
        const { bx: busX, moving } = busPos(c);
        if (moving || busX > 2400) return ''; // While bus accelerates past jumper on sidewalk, draw bus behind Rakib!
        const tLoc = c?.lt ?? c?.T ?? 1;
        const swing = Math.min(1, 0.22 + tLoc * 1.25);
        const leafW = Math.round(135 * (1 - swing * 0.72));
        let fgOut = '';
        fgOut += rect(670, by + 125, leafW, 650, '#1f5e3b', { sw: 2.8, rx: 4 }) + rect(676, by + 160, Math.max(8, leafW - 12), 210, '#8cc4e0', { sw: 2, rx: 4, op: 0.75 });
        fgOut += rect(940 - leafW, by + 125, leafW, 650, '#1f5e3b', { sw: 2.8, rx: 4 }) + rect(946 - leafW, by + 160, Math.max(8, leafW - 12), 210, '#8cc4e0', { sw: 2, rx: 4, op: 0.75 });
        fgOut += rect(666, by + 230, 12, 495, '#e2e8f0', { sw: 2, rx: 5 }) + rect(932, by + 230, 12, 495, '#e2e8f0', { sw: 2, rx: 5 });
        fgOut += rect(670, by + 115, 270, 16, '#1e4e32', { sw: 2 });
        return fgOut;
      },
    };
  },
  dhaka_bus_traffic_outside: (spec) => {
    const fl = 985, sc = 1.32;
    return {
      floor: fl, sc, bw: W, indoor: false,
      slots: { left: 420, mid: 1460, right: 960 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec);
        let s = sky(spec.time ?? 'day', W, 540, c);
        // Elevated Dhaka Metro Rail Viaduct + City Buildings
        let mid = rect(-100, 220, W + 200, 32, nt ? '#2b323d' : '#96a0ab', { sw: 2 });
        for (let px = 140; px < W; px += 420) mid += rect(px, 252, 46, 300, nt ? '#222832' : '#808a96', { sw: 2 });
        for (let i = 0; i < 9; i++) {
          const bx = i * 225, bh = 210 + ((i * 53) % 150);
          mid += rect(bx, 540 - bh, 205, bh, nt ? '#1e2738' : ['#d6b896', '#9bb5c9', '#cca792', '#b6c4b0', '#dfd0a8'][i % 5], { sw: 2 });
          for (let wy = 560 - bh; wy < 515; wy += 40) for (let wx = bx + 20; wx < bx + 180; wx += 42) mid += rect(wx, wy, 20, 22, nt ? ((wx + wy) % 3 ? '#f4d378' : '#263042') : '#6e8ea6', { sw: 1 });
        }
        s += midParallax(mid, { bw: W }, c, 0.14);
        // Multi-lane Dhaka Asphalt Road + Divider + Footpath Curb
        s += rect(-20, 540, W + 40, 350, nt ? '#2b2f36' : '#585e66', { sw: 2 });
        for (let x = 30; x < W; x += 180) s += rect(x, 700, 100, 10, '#f2eee4', { stroke: 'none', op: 0.75 });
        s += rect(-20, 880, W + 40, 200, nt ? '#3c3832' : '#b8a892', { sw: 2.5 });
        // Realistic Flat-Vector Dhaka Local Bus (helper) with visible passengers inside windows!
        const drawDhakaBus = (bx, by, bodyCol, stripeCol, routeTxt, bob = 0) => {
          let b = '';
          b += ell(bx + 290, by + 235, 290, 16, 'rgba(20,18,16,0.28)', { stroke: 'none' });
          // Main bus body + curved front windshield + roof dome
          b += path(`M ${bx} ${by + 20} Q ${bx} ${by} ${bx + 28} ${by} L ${bx + 540} ${by} Q ${bx + 585} ${by + 5} ${bx + 595} ${by + 65} L ${bx + 600} ${by + 205} Q ${bx + 600} ${by + 225} ${bx + 575} ${by + 225} L ${bx + 20} ${by + 225} Q ${bx} ${by + 225} ${bx} ${by + 200} Z`, bodyCol, { sw: 2.4 });
          b += rect(bx, by + 135, 598, 28, stripeCol, { stroke: 'none' });
          b += rect(bx + 180, by + 10, 250, 26, '#fff8eb', { sw: 1.4, rx: 4 }) + text(bx + 305, by + 29, routeTxt, { size: 15, fill: '#1e2838' });
          // Side windows filled with detailed flat-vector Dhaka passenger faces looking out!
          for (let w = 0; w < 4; w++) {
            const wx = bx + 28 + w * 112;
            b += rect(wx, by + 44, 98, 78, nt ? '#324860' : '#a8d4ed', { sw: 2, rx: 8 });
            const p1 = { gender: w % 2 ? 'female' : 'male', hair: w % 2 ? 'bun' : 'short', headwear: w === 1 ? 'hijab' : undefined, hijabColor: '#6b3e82', top: ['#3b6ea5', '#b54444', '#4e8a64', '#d48238'][w], expr: w % 2 ? 'worried' : 'neutral', facing: '3/4R' };
            const p2 = { gender: 'male', hair: 'sidePart', top: ['#475569', '#0f766e', '#7c2d12', '#1d4ed8'][w], glasses: w === 2, expr: 'annoyed', facing: '3/4L' };
            b += g(L.head({ skin: '#f0c38e', R: 22, ...p1 }, 22, L.EXPR[p1.expr]), `translate(${wx + 28} ${by + 88}) scale(0.75)`) + path(`M ${wx + 12} ${by + 120} Q ${wx + 28} ${by + 100} ${wx + 44} ${by + 120} Z`, p1.top, { stroke: 'none' });
            b += g(L.head({ skin: '#e3ad78', R: 22, ...p2 }, 22, L.EXPR[p2.expr]), `translate(${wx + 70} ${by + 90}) scale(0.72)`) + path(`M ${wx + 54} ${by + 120} Q ${wx + 70} ${by + 102} ${wx + 86} ${by + 120} Z`, p2.top, { stroke: 'none' });
          }
          // Front windshield + driver + bumper + grille + door fold
          b += path(`M ${bx + 484} ${by + 36} L ${bx + 566} ${by + 40} Q ${bx + 585} ${by + 68} ${bx + 585} ${by + 124} L ${bx + 484} ${by + 124} Z`, nt ? '#3b526b' : '#b8e0f6', { sw: 2 });
          b += g(L.head({ skin: '#e3ad78', R: 22, hair: 'short', mustache: 'thin' }, 22, L.EXPR.neutral), `translate(${bx + 532} ${by + 92}) scale(0.74)`);
          b += rect(bx + 482, by + 132, 34, 88, L.shade(bodyCol, -0.15), { sw: 1.8, rx: 3 }); // passenger door
          b += rect(bx + 565, by + 178, 28, 20, nt ? '#fff5a0' : '#f7e588', { sw: 1.6, rx: 4 });
          b += rect(bx - 4, by + 206, 608, 18, '#2b3038', { sw: 1.6, rx: 4 }); // heavy bus bumper
          b += rect(bx + 2, by + 174, 16, 26, '#e63946', { sw: 1.4, rx: 3 });
          for (const wx of [bx + 120, bx + 455]) b += circ(wx, by + 225, 36, '#262a30', { sw: 2.4 }) + circ(wx, by + 225, 18, '#9aa3ad', { sw: 1.8 });
          return g(b, `translate(0 ${bob.toFixed(2)})`);
        };
        // Realistic Green Dhaka CNG Auto-Rickshaw
        const drawCNG = (cx, cy) => {
          let g0 = ell(cx + 85, cy + 122, 90, 11, 'rgba(20,18,16,0.24)', { stroke: 'none' });
          g0 += path(`M ${cx + 12} ${cy + 45} Q ${cx + 35} ${cy} ${cx + 100} ${cy} L ${cx + 145} ${cy + 25} L ${cx + 162} ${cy + 105} L ${cx + 10} ${cy + 105} Z`, '#2a854e', { sw: 2 });
          g0 += path(`M ${cx + 18} ${cy + 36} Q ${cx + 80} ${cy - 4} ${cx + 142} ${cy + 24} L ${cx + 132} ${cy + 44} L ${cx + 16} ${cy + 44} Z`, '#e6b830', { sw: 1.8 });
          g0 += rect(cx + 26, cy + 48, 56, 48, '#263038', { sw: 1.6, rx: 4 }) + circ(cx + 54, cy + 68, 12, '#e3ad78', { stroke: 'none' });
          g0 += circ(cx + 32, cy + 112, 20, '#262a30', { sw: 2 }) + circ(cx + 138, cy + 112, 20, '#262a30', { sw: 2 });
          return g0;
        };
        // Lane 1 (Back lane, moving left): Bus + Car + CNG bumper-to-bumper jam
        const creep1 = Math.sin(T * 1.4) * 14 + (T * 22) % 160;
        s += drawDhakaBus(920 - creep1, 385, '#c93b3b', '#f2c94c', 'সদরঘাট ↔ গাজীপুর', Math.sin(T * 10) * 1.4);
        s += P.car(340 - creep1 * 0.8, 540, 0.88, '#4a7096', T * 2, nt);
        s += drawCNG(1580 - creep1, 470);
        // Lane 2 (Front lane, creeping right in heavy Dhaka traffic jam!)
        const creep2 = Math.sin(T * 1.8) * 12 + (T * 28) % 180;
        s += P.rickshaw(80 + creep2 * 0.9, 775, 0.95);
        s += drawCNG(340 + creep2, 650);
        s += drawDhakaBus(620 + creep2, 575, '#2d7a4f', '#d94436', 'মিরপুর ১০ ↔ মতিঝিল', Math.sin(T * 12) * 1.8);
        s += P.car(1340 + creep2, 745, 0.98, '#d9d4c8', T * 2, nt);
        s += drawCNG(1680 + creep2, 655);
        // Sidewalk pedestrians & tree along curb
        s += P.tree(140, 895, 0.85, nt ? '#1e3820' : '#4a8540') + P.tree(1810, 895, 0.85, nt ? '#1e3820' : '#4a8540');
        s += P.lamp_post(520, 890) + P.lamp_post(1480, 890);
        return s + extras(spec.extras, c, { y: 950, xs: [420, 1460], s: 0.9 });
      },
    };
  },

  // Realistic Mirpur-10 Heavy Traffic Jam + Authentic Dark Navy Dhaka VIP Local Bus Door & Footpath (9:16 & 16:9 safe)
  mirpur10_bus_jam_door: (spec) => {
    const fl = 980, sc = 1.44, bw = 2800;
    return {
      floor: fl, sc, bw, indoor: false, urban: true, walk: true,
      slots: { left: 740, mid: 920, right: 1240 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec);
        const bk = c?.brake ?? null, bWhip = bk?.whip ?? 0, bDir = bk?.dir ?? 1;
        const jolt = Math.sin(T * 12) * 1.9;
        const noseDive = (c?.vehicle?.noseDive ?? 0) + bWhip * bDir * 1.2;
        const jamCreep = Math.sin(T * 0.85) * 4;
        // 1. Tall Dhaka Sky + Warm Dusty Haze (covers y=-650..620 for 9:16 wide shots)
        const skId = uid('m10sk');
        let s = `<defs><linearGradient id="${skId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${nt ? '#141a30' : '#9bb0b8'}"/><stop offset="0.55" stop-color="${nt ? '#222b46' : '#d2d7cd'}"/><stop offset="1" stop-color="${nt ? '#2f3854' : '#ebe0c6'}"/></linearGradient></defs>`;
        s += `<rect x="-350" y="-680" width="${bw + 700}" height="1320" fill="url(#${skId})"/>`;
        for (let ci = 0; ci < 7; ci++) s += cloud((ci * 460 + T * 8) % (bw + 400) - 200, -120 + (ci % 3) * 95, 1.0 + (ci % 2) * 0.35, nt ? '#3c4560' : '#f7f4ec', 0.55);

        // 2. Dhaka Skyline, Billboards & Tangled Utility Wires (Midground Parallax)
        let mid = '';
        const bCols = ['#cbb094', '#9cb2c4', '#c59d88', '#b0bda8', '#d4c39a', '#a8b3be'];
        for (let i = -1; i < 16; i++) {
          const bx0 = i * 215, bh = 250 + ((Math.abs(i) * 71) % 210);
          mid += rect(bx0, 560 - bh, 198, bh, nt ? '#1c2436' : bCols[Math.abs(i) % bCols.length], { sw: 2 });
          mid += rect(bx0 + 30, 560 - bh - 26, 48, 26, nt ? '#2b3448' : '#7a8490', { sw: 1.6 }); // roof water tank
          for (let wy = 582 - bh; wy < 515; wy += 44) {
            for (let wx = bx0 + 18; wx < bx0 + 174; wx += 40) {
              mid += rect(wx, wy, 22, 24, nt ? ((wx + wy) % 3 ? '#f4d378' : '#263042') : '#6888a0', { sw: 1.2 });
            }
          }
          // Ground floor shop shutters
          mid += rect(bx0 + 8, 505, 182, 55, nt ? '#28303e' : '#747d87', { sw: 1.8 });
        }
        // Urban Dhaka Billboards (placed cleanly clear of Mirpur-10 circle gantry)
        mid += rect(320, 225, 230, 86, '#0f766e', { sw: 2.5, rx: 4 }) + text(435, 264, 'ঢাকা মেট্রো স্পেশাল', { size: 20, fill: '#ffd166' }) + text(435, 292, 'মিরপুর ১০', { size: 17, fill: '#ffffff' });
        mid += rect(1780, 210, 270, 92, '#1d3557', { sw: 2.5, rx: 4 }) + text(1915, 250, 'আধুনিক কোচিং সেন্টার', { size: 20, fill: '#ffffff' }) + text(1915, 282, 'ভর্তি চলছে • মিরপুর ১০', { size: 16, fill: '#ffd166' });
        s += midParallax(mid, { bw }, c, 0.16);

        // 3. Elevated Dhaka Metro Rail (MRT-6) Viaduct, T-Piers & Animated Metro Rail Train
        for (let px = 180; px < bw + 300; px += 480) {
          s += rect(px - 28, 128, 56, 445, nt ? '#272e3a' : '#858f9b', { sw: 2.4 });
          s += path(`M ${px - 68} 122 L ${px + 68} 122 L ${px + 42} 165 L ${px - 42} 165 Z`, nt ? '#2e3644' : '#96a0ac', { sw: 2.4 });
          s += rect(px - 36, 540, 72, 34, nt ? '#1f2530' : '#727c88', { sw: 2 });
        }
        // Viaduct girder + safety parapet
        s += rect(-200, 80, bw + 400, 44, nt ? '#323b48' : '#a0aab5', { sw: 2.6 });
        s += rect(-200, 62, bw + 400, 20, nt ? '#3d4756' : '#b8c2cc', { sw: 2 });
        // Animated Sleek Dhaka Metro Rail Train speeding overhead!
        const mTrainX = ((T * 480 + 400) % (bw + 1600)) - 1100;
        let metro = '';
        for (let car = 0; car < 3; car++) {
          const cx0 = car * 320;
          metro += rect(cx0, 12, 312, 54, '#f8fafc', { sw: 2.4, rx: car === 2 ? 16 : 6 });
          metro += rect(cx0 + 4, 48, 304, 12, '#15803d', { stroke: 'none' });
          metro += rect(cx0 + 4, 22, 304, 6, '#e63946', { stroke: 'none' });
          for (let wx = cx0 + 22; wx < cx0 + 280; wx += 48) metro += rect(wx, 24, 34, 20, '#38bdf8', { sw: 1.5, rx: 4 });
        }
        s += g(metro, `translate(${mTrainX.toFixed(1)} 0)`);

        // 4. Tangled Overhead Electric Cables + "মিরপুর ১০ গোলচত্বর" Gantry Signboard
        for (let px = 140; px < bw; px += 520) {
          s += rect(px, 285, 16, 285, '#525a65', { sw: 2 });
          s += path(`M ${px + 8} 302 Q ${px + 268} 348 ${px + 528} 302`, 'none', { stroke: '#1d232a', sw: 2.2 });
          s += path(`M ${px + 8} 314 Q ${px + 268} 366 ${px + 528} 314`, 'none', { stroke: '#1d232a', sw: 1.8 });
        }
        // Prominent "মিরপুর ১০ গোলচত্বর" Signboard + Glowing Red Traffic Signal Housing
        s += rect(1250, 232, 16, 338, '#475569', { sw: 2 }) + rect(1540, 232, 16, 338, '#475569', { sw: 2 });
        s += rect(1210, 178, 390, 96, '#15803d', { sw: 3.4, rx: 10 }) + rect(1220, 188, 370, 76, 'none', { stroke: '#f8fafc', sw: 2.2, rx: 6 });
        s += text(1405, 224, 'মিরপুর ১০ গোলচত্বর', { size: 30, fill: '#ffffff' }) + text(1405, 254, 'MIRPUR-10 CIRCLE • ফার্মগেট ↓', { size: 17, fill: '#ffd166' });
        s += rect(1532, 286, 32, 82, '#1e293b', { sw: 2.2, rx: 6 })
          + circ(1548, 304, 9, '#ef4444', { sw: 1.5 }) + circ(1548, 304, 15, '#ef4444', { stroke: 'none', op: 0.28 })
          + circ(1548, 327, 8, '#713f12', { sw: 1.4 }) + circ(1548, 350, 8, '#14532d', { sw: 1.4 });

        // 5. Multi-Lane Dhaka Asphalt Road + Jammed Vehicles (extends down to y=1008 so bus tires sit solidly ON asphalt!)
        s += rect(-250, 560, bw + 500, 448, nt ? '#262a31' : '#50565f', { sw: 2.4 });
        for (let dx = -100; dx < bw + 200; dx += 180) {
          s += rect(dx, 708, 100, 10, '#f1ece0', { stroke: 'none', op: 0.72 });
          s += rect(dx, 892, 92, 8, '#e2ddd0', { stroke: 'none', op: 0.48 });
        }
        s += rect(-250, 992, bw + 500, 5, '#e8c547', { stroke: 'none', op: 0.58 });

        const drawMiniBus = (bx, by, bodyCol, stripeCol, routeTxt, bob = 0, showDoorHelper = false) => {
          let b = ell(bx + 250, by + 205, 248, 14, 'rgba(15,15,18,0.28)', { stroke: 'none' });
          b += rect(bx + 55, by - 14, 330, 14, '#475569', { rx: 4, sw: 2 });
          b += path(`M ${bx} ${by + 16} Q ${bx} ${by} ${bx + 24} ${by} L ${bx + 455} ${by} Q ${bx + 495} ${by + 6} ${bx + 505} ${by + 58} L ${bx + 508} ${by + 178} Q ${bx + 508} ${by + 195} ${bx + 485} ${by + 195} L ${bx + 18} ${by + 195} Q ${bx} ${by + 195} ${bx} ${by + 174} Z`, bodyCol, { sw: 2.4 });
          b += rect(bx, by + 112, 506, 8, '#f8fafc', { stroke: 'none' }) + rect(bx, by + 120, 506, 22, stripeCol, { sw: 1.5 });
          b += rect(bx + 120, by + 8, 240, 22, '#fff8eb', { sw: 1.5, rx: 4 }) + text(bx + 240, by + 24, routeTxt, { size: 13, fill: '#1e2838' });
          for (let w = 0; w < 4; w++) {
            const wx = bx + 22 + w * 96;
            b += rect(wx, by + 36, 84, 68, '#a8d4ed', { sw: 1.8, rx: 7 });
            const p1 = { gender: w % 2 ? 'female' : 'male', hair: w % 2 ? 'bun' : 'short', headwear: w === 1 ? 'hijab' : undefined, hijabColor: '#6b3e82', expr: 'worried', facing: '3/4R' };
            const p2 = { gender: 'male', hair: 'sidePart', glasses: w === 2, expr: 'neutral', facing: '3/4L' };
            b += g(L.head({ skin: '#f0c38e', R: 22, ...p1 }, 22, L.EXPR[p1.expr]), `translate(${wx + 24} ${by + 74}) scale(0.66)`)
              + g(L.head({ skin: '#e3ad78', R: 22, ...p2 }, 22, L.EXPR[p2.expr]), `translate(${wx + 60} ${by + 76}) scale(0.64)`);
            b += path(`M ${wx + 10} ${by + 36} L ${wx + 34} ${by + 36} L ${wx + 18} ${by + 104} L ${wx + 6} ${by + 104} Z`, '#e0f2fe', { stroke: 'none', op: 0.35 });
          }
          if (showDoorHelper) {
            b += rect(bx + 324, by + 36, 70, 152, '#16202a', { sw: 2, rx: 5 });
            b += g(L.characterSide({ gender: 'male', top: '#e63946', pajama: '#1e293b', hair: 'short', shoulderGamchha: '#f1f5f9', poseL: [148, 170], noShadow: true, t: T }, 'right'), `translate(${bx + 356} ${by + 190}) scale(0.56)`);
          }
          b += path(`M ${bx + 412} ${by + 30} L ${bx + 480} ${by + 34} Q ${bx + 496} ${by + 58} ${bx + 496} ${by + 106} L ${bx + 412} ${by + 106} Z`, '#b8e0f6', { sw: 1.8 });
          b += g(L.head({ skin: '#d89b66', R: 22, hair: 'short', mustache: 'thin' }, 22, L.EXPR.neutral), `translate(${bx + 452} ${by + 78}) scale(0.66)`);
          b += rect(bx - 6, by + 178, 520, 16, '#1f2328', { sw: 2, rx: 4 }) + rect(bx + 482, by + 148, 22, 20, nt ? '#fff5a0' : '#fde047', { sw: 1.6, rx: 4 });
          b += rect(bx + 462, by + 152, 16, 16, '#334155', { sw: 1.4, rx: 2 });
          b += circ(bx + 105, by + 195, 31, '#20242a', { sw: 2.2 }) + circ(bx + 105, by + 195, 15, '#9aa3ad', { sw: 1.6 });
          b += circ(bx + 390, by + 195, 31, '#20242a', { sw: 2.2 }) + circ(bx + 390, by + 195, 15, '#9aa3ad', { sw: 1.6 });
          return g(b, `translate(0 ${bob.toFixed(2)})`);
        };
        const drawCNG = (cx, cy, scC = 1, bob = 0) => {
          let g0 = ell(124, 174, 124, 14, 'rgba(15,15,18,0.28)', { stroke: 'none' });
          // Iconic Dhaka Green Body + Yellow Rexine Hood + Wheel Fenders
          g0 += path('M 14 78 Q 20 20 72 6 L 172 6 Q 214 14 236 56 L 240 148 L 12 148 Z', '#1e7a46', { sw: 2.8 });
          g0 += path('M 24 58 Q 62 2 146 4 Q 198 6 220 42 L 204 68 L 20 68 Z', '#e8b923', { sw: 2.4 });
          g0 += path('M 58 6 Q 74 36 70 68 M 118 4 Q 124 36 120 68 M 176 8 Q 170 38 164 68', 'none', { stroke: '#9a7b12', sw: 2, op: 0.7 });
          // Sloped Front Glass Windshield + Wiper + Side Mirror
          g0 += path('M 164 16 L 210 24 L 228 66 L 166 66 Z', '#bae6fd', { sw: 2.2 });
          g0 += path('M 172 18 L 196 20 L 184 66 L 168 66 Z', '#e0f2fe', { stroke: 'none', op: 0.48 });
          g0 += line(188, 22, 206, 56, { stroke: '#1e293b', sw: 2.8 });
          g0 += path('M 206 60 L 222 48', 'none', { stroke: '#1e293b', sw: 2.4 }) + rect(218, 40, 10, 14, '#334155', { rx: 2, sw: 1.5 });
          // Rear Passenger Compartment + Black Iron Security Grille Cage (খাঁচা!) + Driver & Passenger
          g0 += rect(42, 70, 94, 62, '#1e293b', { sw: 2.4, rx: 5 });
          g0 += g(L.head({ skin: '#ecb886', R: 22, hair: 'sidePart', glasses: true }, 22, L.EXPR.annoyed), 'translate(88 94) scale(0.72)');
          g0 += line(65, 70, 65, 132, { stroke: '#cbd5e1', sw: 2.6 }) + line(89, 70, 89, 132, { stroke: '#cbd5e1', sw: 2.6 }) + line(113, 70, 113, 132, { stroke: '#cbd5e1', sw: 2.6 })
            + line(42, 100, 136, 100, { stroke: '#cbd5e1', sw: 2.4 });
          g0 += rect(150, 72, 46, 56, '#1e293b', { sw: 2, rx: 4 }) + g(L.head({ skin: '#d89b66', R: 22, hair: 'short', mustache: 'thin', facing: '3/4R' }, 22, L.EXPR.worried), 'translate(174 96) scale(0.68)');
          // Green Number-Plate / Headlight / Turn Indicator / Wheel Arches + Wheels
          g0 += rect(18, 92, 18, 28, '#14532d', { rx: 2, sw: 1.4 });
          g0 += path('M 24 148 Q 52 108 82 148 Z', '#14532d', { sw: 2.2 }) + path('M 168 148 Q 196 108 226 148 Z', '#14532d', { sw: 2.2 });
          g0 += rect(144, 136, 20, 9, '#15803d', { rx: 2, sw: 1.4 }) + circ(236, 98, 11, nt ? '#fff5a0' : '#fde047', { sw: 2.2 }) + rect(224, 78, 10, 10, '#f97316', { rx: 2, sw: 1.4 });
          g0 += circ(52, 152, 27, '#1b1f24', { sw: 2.6 }) + circ(52, 152, 13, '#94a3b8', { sw: 1.8 });
          g0 += circ(198, 152, 27, '#1b1f24', { sw: 2.6 }) + circ(198, 152, 13, '#94a3b8', { sw: 1.8 });
          return g(g0, `translate(${cx} ${(cy + bob).toFixed(2)}) scale(${scC})`);
        };
        const drawMoto = (mx, my, scM = 1, col = '#c9352b', bob = 0) => {
          let m0 = ell(90, 108, 88, 11, 'rgba(15,15,18,0.28)', { stroke: 'none' });
          // Spoked Alloy Wheels + Brake Discs
          for (const wx of [30, 148]) {
            m0 += circ(wx, 76, 29, '#1b1f24', { sw: 2.8 }) + circ(wx, 76, 18, '#64748b', { sw: 2 }) + circ(wx, 76, 12, '#334155', { sw: 1.5 });
            for (let a = 0; a < 5; a++) m0 += line(wx, 76, wx + Math.cos(a * 1.256) * 18, 76 + Math.sin(a * 1.256) * 18, { stroke: '#cbd5e1', sw: 2 });
            m0 += circ(wx, 76, 6, '#e2e8f0', { sw: 1.5 });
          }
          // Suspension Forks, Swingarm, Engine Fins & Chrome Exhaust Muffler
          m0 += path(`M 20 50 Q 44 42 54 58`, 'none', { stroke: col, sw: 5 }) + path(`M 122 22 L 148 76`, 'none', { stroke: '#cbd5e1', sw: 5.5 });
          m0 += path('M 128 52 Q 148 44 166 56', 'none', { stroke: col, sw: 5.5 });
          m0 += line(30, 76, 78, 58, { stroke: '#334155', sw: 5.5 }) + line(54, 42, 34, 72, { stroke: '#475569', sw: 4 });
          m0 += rect(62, 46, 44, 28, '#475569', { sw: 2.2, rx: 5 }) + line(68, 54, 100, 54, { stroke: '#94a3b8', sw: 1.6 }) + line(68, 62, 100, 62, { stroke: '#94a3b8', sw: 1.6 });
          m0 += path('M 12 80 L 82 68 L 86 77 L 12 88 Z', '#e2e8f0', { sw: 2.2 }) + line(82, 72, 104, 58, { stroke: '#94a3b8', sw: 4.5 });
          // Sporty Frame, Sculpted Tank, Two-Up Seat & Front Headlight Fairing
          m0 += path('M 22 42 L 42 36 Q 74 36 88 44 L 120 40 L 114 54 L 30 50 Z', '#1f2937', { sw: 2.2 });
          m0 += path('M 34 36 Q 64 29 88 39 L 82 46 L 34 44 Z', '#111827', { sw: 2 });
          m0 += path(`M 84 26 Q 108 16 128 30 L 118 46 L 82 44 Z`, col, { sw: 2.4 }) + line(90, 29, 118, 33, { stroke: '#f8fafc', sw: 2.2, op: 0.72 });
          m0 += path('M 124 20 L 152 26 L 144 46 L 124 44 Z', '#1e293b', { sw: 2.2 }) + circ(150, 34, 8, nt ? '#fff5a0' : '#fde047', { sw: 1.6 }) + rect(16, 40, 10, 7, '#ef4444', { sw: 1.2, rx: 2 });
          m0 += line(116, 20, 128, 12, { stroke: '#1e293b', sw: 3 }) + rect(126, 6, 10, 8, '#334155', { sw: 1.4, rx: 2 });
          // Realistic Rider Seated on Saddle + Backpack + Jeans + Visor Helmet
          m0 += path('M 42 -6 Q 36 8 42 26 L 56 26 L 54 -6 Z', '#334155', { sw: 2, rx: 4 }); // backpack on rider's back
          m0 += path('M 54 24 L 68 -14 L 94 -12 L 84 28 Z', '#1d3557', { sw: 2.4 });
          m0 += path('M 64 26 L 88 42 L 80 72 L 66 72 L 72 48 L 54 38 Z', '#1e3a5f', { sw: 2.2 }) + rect(64, 71, 20, 9, '#111827', { sw: 1.8, rx: 3 });
          m0 += path('M 86 -4 L 118 14 L 114 22 L 82 8 Z', '#254a78', { sw: 2.2 }) + circ(117, 17, 5, '#111827', { sw: 1.4 });
          m0 += circ(82, -26, 17, '#1e293b', { sw: 2.4 }) + path('M 84 -32 L 101 -28 L 99 -18 L 82 -20 Z', '#38bdf8', { sw: 1.8 });
          return g(m0, `translate(${mx} ${(my + bob).toFixed(2)}) scale(${scM})`);
        };
        const drawDhakaRickshaw = (rx, ry, scR = 1, hoodCol = '#b91c1c', bob = 0) => {
          let r0 = ell(135, 172, 138, 13, 'rgba(15,15,18,0.28)', { stroke: 'none' });
          const drawWheel = (wx, wy, rad) => {
            let w0 = circ(wx, wy, rad, 'none', { stroke: '#1f2328', sw: 5 });
            for (let a = 0; a < 8; a++) w0 += line(wx, wy, wx + Math.cos(a * Math.PI / 4) * (rad - 2), wy + Math.sin(a * Math.PI / 4) * (rad - 2), { stroke: '#94a3b8', sw: 1.4 });
            w0 += circ(wx, wy, rad - 3, 'none', { stroke: '#cbd5e1', sw: 1.4 }) + circ(wx, wy, 5, '#475569', { sw: 1.6 });
            return w0;
          };
          // Wire-spoked Wheels (Rear Big + Front Wheel) + Mudguards
          r0 += drawWheel(58, 132, 34) + drawWheel(218, 134, 32);
          r0 += path('M 28 112 Q 58 88 88 112', 'none', { stroke: '#1e293b', sw: 5 }) + path('M 190 116 Q 218 92 244 116', 'none', { stroke: '#1e293b', sw: 4.5 });
          // Colorful Passenger Cabin + Floral Rickshaw Art + Passenger + Scalloped Dome Hood
          r0 += path('M 24 88 L 116 88 L 114 134 L 28 134 Z', '#14532d', { sw: 2.4 });
          r0 += rect(28, 92, 82, 36, '#facc15', { sw: 1.8, rx: 4 }) + circ(52, 110, 11, '#e11d48', { sw: 1.4 }) + circ(86, 110, 11, '#0284c7', { sw: 1.4 }) + rect(108, 108, 16, 26, '#e2e8f0', { sw: 1.4 });
          r0 += rect(34, 62, 62, 28, '#15803d', { sw: 2, rx: 4 });
          r0 += g(L.head({ skin: '#f0c38e', R: 22, hair: 'bun', headwear: 'hijab', hijabColor: '#6d28d9' }, 22, L.EXPR.worried), 'translate(68 58) scale(0.70)');
          r0 += path(`M 14 86 Q 10 12 66 2 Q 112 2 118 46 L 106 86 Z`, hoodCol, { sw: 2.8 });
          r0 += path('M 66 2 Q 86 38 78 86 M 38 14 Q 54 48 52 86', 'none', { stroke: '#facc15', sw: 2.2, op: 0.85 });
          r0 += path('M 106 46 Q 116 54 106 62 Q 116 70 106 78 Q 114 84 104 88', 'none', { stroke: '#fde047', sw: 3 });
          // Bicycle Frame, Chain Wheel, Handlebar + Rickshaw Puller (রিকশাওয়ালা with Gamchha & Lungi!)
          r0 += path('M 114 114 L 156 124 L 194 74 L 138 74 L 114 114 M 188 58 L 218 134', 'none', { stroke: '#1e293b', sw: 4.2 });
          r0 += circ(156, 124, 11, '#94a3b8', { sw: 2 });
          r0 += line(184, 52, 202, 50, { stroke: '#cbd5e1', sw: 3.5 }) + circ(195, 48, 4, '#facc15', { sw: 1.2 });
          r0 += g(L.characterSide({ gender: 'male', top: '#e2e8f0', bottom: 'lungi', lungi: '#1d4ed8', hair: 'short', shoulderGamchha: '#c9352b', expr: 'worried', sit: true, noShadow: true, t: T }, 'right'), 'translate(148 130) scale(0.54)');
          return g(r0, `translate(${rx} ${(ry + bob).toFixed(2)}) scale(${scR})`);
        };
        const drawLeguna = (lx, ly, bob = 0) => {
          let l0 = ell(124, 136, 122, 12, 'rgba(15,15,18,0.25)', { stroke: 'none' });
          l0 += path('M 10 18 L 194 18 L 234 52 L 238 118 L 10 118 Z', '#2563eb', { sw: 2.4 });
          l0 += path('M 8 18 L 164 18 L 158 6 L 14 6 Z', '#dc2626', { sw: 2 });
          l0 += rect(14, 24, 136, 46, '#1e293b', { sw: 2, rx: 5 });
          l0 += g(L.head({ skin: '#d89b66', R: 22, hair: 'short' }, 22, L.EXPR.worried), 'translate(48 48) scale(0.54)')
            + g(L.head({ skin: '#ecb886', R: 22, hair: 'sidePart' }, 22, L.EXPR.neutral), 'translate(84 48) scale(0.54)')
            + g(L.head({ skin: '#f0c38e', R: 22, headwear: 'hijab', hijabColor: '#db2777' }, 22, L.EXPR.sad), 'translate(120 48) scale(0.54)');
          l0 += rect(166, 26, 54, 44, '#93c5fd', { sw: 2, rx: 4 }) + g(L.head({ skin: '#d89b66', R: 22, hair: 'flat' }, 22, L.EXPR.neutral), 'translate(194 50) scale(0.56)');
          // Leguna helper standing on rear footboard gripping vertical rail!
          l0 += line(12, 22, 12, 120, { stroke: '#e2e8f0', sw: 4 });
          l0 += g(L.characterSide({ gender: 'male', top: '#f59e0b', pajama: '#1e293b', hair: 'messy', poseR: [130, 155], noShadow: true, t: T }, 'right'), 'translate(0 132) scale(0.52)');
          l0 += circ(50, 122, 22, '#20242a', { sw: 2.2 }) + circ(50, 122, 10, '#94a3b8', { sw: 1.5 });
          l0 += circ(192, 122, 22, '#20242a', { sw: 2.2 }) + circ(192, 122, 10, '#94a3b8', { sw: 1.5 });
          return g(l0, `translate(${lx} ${(ly + bob).toFixed(2)})`);
        };
        const drawCoveredPickup = (px, py, bob = 0) => {
          let p0 = ell(135, 134, 134, 12, 'rgba(15,15,18,0.24)', { stroke: 'none' });
          p0 += rect(10, 6, 178, 96, '#e2e8f0', { sw: 2.4, rx: 5 }) + rect(16, 44, 166, 16, '#0f766e', { stroke: 'none' }) + text(99, 56, 'পিকআপ সার্ভিস', { size: 13, fill: '#ffffff' });
          p0 += path('M 190 28 L 238 28 L 264 62 L 268 118 L 190 118 Z', '#1d4ed8', { sw: 2.4 });
          p0 += rect(198, 36, 46, 36, '#bae6fd', { sw: 1.8, rx: 4 }) + rect(256, 86, 12, 14, '#fde047', { sw: 1.4, rx: 2 });
          p0 += circ(56, 120, 23, '#20242a', { sw: 2.2 }) + circ(56, 120, 10, '#94a3b8', { sw: 1.5 }) + circ(226, 120, 23, '#20242a', { sw: 2.2 }) + circ(226, 120, 10, '#94a3b8', { sw: 1.5 });
          return g(p0, `translate(${px} ${(py + bob).toFixed(2)})`);
        };

        // Background Lane Jam (bumper-to-bumper realistic Dhaka traffic!)
        s += drawMiniBus(1140 + jamCreep, 422, '#c93b3b', '#f2c94c', 'সদরঘাট ↔ গাজীপুর', Math.sin(T * 10) * 1.2);
        s += drawLeguna(1700 + jamCreep, 492, Math.sin(T * 12) * 1.3);
        s += drawCoveredPickup(1985 + jamCreep, 490, Math.sin(T * 11) * 1.2);
        s += P.car(2290 + jamCreep, 608, 0.88, '#4a7096', T * 0.3, nt);
        s += drawCNG(2550 + jamCreep, 494, 0.86, Math.sin(T * 14) * 1.5);
        // Front/Middle Lane Jam right ahead of & beside our VIP Bus (upgraded proportional Dhaka vehicles!)
        s += drawCNG(1178 + jamCreep * 0.6, 678, 1.12, Math.sin(T * 15) * 1.6);
        s += drawMoto(1432 + jamCreep * 0.8, 766, 1.06, '#e63946', Math.sin(T * 18) * 1.4);
        s += drawDhakaRickshaw(1612 + jamCreep * 0.5, 742, 1.12, '#b91c1c', Math.sin(T * 8) * 1.1);
        s += drawMiniBus(1925 + jamCreep * 0.4, 622, '#2d7a4f', '#d94436', 'মিরপুর ১০ ↔ মতিঝিল', Math.sin(T * 11) * 1.5, true);
        s += drawMoto(2480 + jamCreep * 0.7, 770, 1.06, '#1d3557', Math.sin(T * 16) * 1.3);
        s += P.car(2635 + jamCreep * 0.4, 835, 1.0, '#d9d4c8', T * 0.2, nt);

        // 6. Raised Dhaka Concrete Footpath + Continuous Red-White Curb + Tong Tea Stall (y=1004..1680 — right below bus tires!)
        s += rect(-250, 1004, bw + 500, 676, nt ? '#36332f' : '#a8a196', { sw: 2.5 });
        s += rect(-250, 1026, bw + 500, 10, nt ? '#1e1c1a' : '#7a7369', { stroke: 'none', op: 0.48 });
        for (let tx = -200; tx < bw + 200; tx += 150) s += line(tx, 1026, tx - 35, 1680, { stroke: nt ? '#262422' : '#7f786e', sw: 1.8, op: 0.5 });
        for (let cy0 = 1130; cy0 < 1520; cy0 += 120) s += line(-250, cy0, bw + 250, cy0, { stroke: nt ? '#262422' : '#7f786e', sw: 1.5, op: 0.36 });
        for (let cx0 = -200; cx0 < bw + 300; cx0 += 120) {
          s += rect(cx0, 1004, 60, 22, '#d94436', { sw: 1.6 }) + rect(cx0 + 60, 1004, 60, 22, '#f1ece0', { sw: 1.6 });
        }
        // Roadside Tong Tea/Cigarette Stall on footpath at x=2040
        s += rect(1940, 843, 220, 165, '#6b4a2e', { sw: 2.5 }) + rect(1924, 820, 252, 28, '#1d3557', { sw: 2.4, rx: 4 });
        s += rect(1965, 868, 170, 32, '#ffd166', { sw: 1.8, rx: 4 }) + text(2050, 891, 'মামা চা স্টল', { size: 19, fill: '#1d232a' });
        for (let hi = 0; hi < 5; hi++) s += rect(1955 + hi * 34, 852, 20, 14, ['#e63946', '#2a9d8f', '#f4a261', '#38bdf8', '#e9c46a'][hi], { sw: 1.4 });
        s += P.tree(2280, 1008, 0.88, nt ? '#1e3820' : '#4a8540') + P.lamp_post(1680, 1006);

        // 7. HERO BUS: Dark Navy Blue & White-Red Striped Old Dhaka "VIP DIRECT SITTING" Local Bus (x=-10..1132, tires at y=1001 on road!)
        const by = 175 + jolt;
        const winClip = uid('mbw'), drvClip = uid('mbd');
        let bus = ell(560, 1004, 585, 18, 'rgba(15,15,18,0.34)', { stroke: 'none' });
        // Diesel black-grey smoke puffs from rear exhaust pipe!
        bus += smokePlume(18, by + 762, T, { count: 5, height: 150, size: 18, spread: 18, drift: -55, speed: 0.55, col: '#525862', op: 0.42 });
        bus += rect(-18, by + 748, 36, 16, '#334155', { sw: 2, rx: 3 });
        bus += `<defs>
          <clipPath id="${winClip}">${[0, 1].map(w => `<rect x="${30 + w * 315}" y="${by + 135}" width="290" height="290" rx="14"/>`).join('')}</clipPath>
          <clipPath id="${drvClip}"><path d="M 965 ${by + 125} L 1100 ${by + 132} Q 1122 ${by + 185} 1122 ${by + 420} L 965 ${by + 420} Z"/></clipPath>
        </defs>`;
        // Main Dark Navy Blue Body (#1D3557) with doorway cutout at x=670..940
        bus += path(`M -10 ${by + 20} L 1060 ${by + 20} Q 1110 ${by + 26} 1120 ${by + 110} L 1125 ${by + 740} Q 1125 ${by + 785} 1085 ${by + 785} L 940 ${by + 785} L 940 ${by + 125} L 670 ${by + 125} L 670 ${by + 785} L -10 ${by + 785} Z`, '#1D3557', { sw: 3.2 });
        // White & Red Racing Stripes + Realistic Scuff / Dust Marks
        bus += rect(-10, by + 465, 680, 22, '#f8fafc', { stroke: 'none' }) + rect(940, by + 465, 185, 22, '#f8fafc', { stroke: 'none' });
        bus += rect(-10, by + 487, 680, 56, '#E63946', { sw: 2 }) + rect(940, by + 487, 185, 56, '#E63946', { sw: 2 });
        bus += path(`M 80 ${by + 610} L 190 ${by + 595} M 420 ${by + 560} L 540 ${by + 572} M 965 ${by + 620} L 1065 ${by + 605}`, 'none', { stroke: '#64748b', sw: 5, op: 0.45 });
        bus += ell(510, by + 710, 90, 24, '#8c7a62', { stroke: 'none', op: 0.25 });
        // Big Glossy Red-Yellow Sticker: "VIP DIRECT SITTING SERVICE — মিরপুর ১০ ↔ ফার্মগেট" with Peeling Corner showing "LOCAL"!
        bus += rect(520, by + 30, 145, 62, '#cbd5e1', { sw: 2, rx: 6 }) + text(600, by + 70, 'LOCAL', { size: 22, fill: '#334155' });
        bus += path(`M 340 ${by + 28} L 620 ${by + 28} L 664 ${by + 66} L 664 ${by + 96} L 340 ${by + 96} Z`, '#ffd166', { sw: 2.4 });
        bus += rect(348, by + 34, 272, 28, '#E63946', { sw: 1.4, rx: 4 }) + text(484, by + 54, 'VIP DIRECT SITTING SERVICE', { size: 14, fill: '#ffffff' });
        bus += text(502, by + 84, 'মিরপুর ১০ ↔ ফার্মগেট', { size: 19, fill: '#1d232a' });
        bus += path(`M 620 ${by + 28} Q 628 ${by + 60} 664 ${by + 66} L 620 ${by + 28} Z`, '#f4a261', { sw: 2 });
        // Doorway header VIP board & Side sticker (visible even in tight 9:16 doorway shots!)
        bus += rect(674, by + 32, 266, 54, '#ffd166', { sw: 2.2, rx: 6 }) + rect(680, by + 38, 254, 22, '#E63946', { sw: 1.2, rx: 3 })
          + text(807, by + 54, 'VIP DIRECT SITTING', { size: 14, fill: '#ffffff' })
          + text(807, by + 78, 'মিরপুর ১০ ↔ ফার্মগেট', { size: 16, fill: '#1d232a' });
        bus += rect(360, by + 496, 300, 38, '#ffd166', { sw: 2, rx: 6 }) + text(510, by + 522, 'VIP SITTING • মিরপুর ১০', { size: 18, fill: '#b91c1c' });

        // Side Windows + Visible Packed Crowd Inside
        for (let w = 0; w < 2; w++) bus += rect(30 + w * 315, by + 135, 290, 290, nt ? '#324860' : '#a8d4ed', { sw: 2, rx: 14 });
        const winPaxList = [
          { top: '#475569', hair: 'short', mustache: 'thin', expr: 'worried', poseR: 'down' },
          { top: '#b45309', hair: 'sidePart', glasses: true, expr: 'annoyed', poseR: 'stretch' },
          { top: '#0f766e', hair: 'flat', expr: 'sad', poseR: 'down' },
          { top: '#4EA8DE', hair: 'short', headwear: 'tupi', expr: 'worried', poseR: 'stretch' },
          { top: '#dc2626', hair: 'sidePart', expr: 'shocked', poseR: 'down' },
          { top: '#6d28d9', hair: 'curly', glasses: true, expr: 'annoyed', poseR: 'stretch' },
          { top: '#047857', hair: 'short', beard: 'short', expr: 'sad', poseR: 'down' },
          { top: '#9a3412', hair: 'flat', expr: 'worried', poseR: 'stretch' },
        ];
        let winPax = '';
        for (let w = 0; w < 2; w++) {
          const wx = 30 + w * 315;
          for (let k0 = 0; k0 < 4; k0++) {
            const px = wx + 44 + k0 * 66, sp0 = winPaxList[w * 4 + k0];
            winPax += g(L.characterSide({ gender: 'male', ...sp0, poseL: 'down', noShadow: true, t: T }, 'right'), `translate(${px} ${by + 530}) scale(1.02)`);
          }
        }
        bus += g(winPax, null, { clip: `url(#${winClip})` });
        for (let w = 0; w < 2; w++) {
          const wx = 30 + w * 315;
          bus += rect(wx, by + 135, 290, 290, 'none', { stroke: '#121822', sw: 5, rx: 14 });
          bus += line(wx, by + 245, wx + 290, by + 245, { stroke: '#3a424c', sw: 5 });
        }
        // Open Doorway + Packed Inside Crowd Visible Behind Steps
        bus += rect(670, by + 125, 270, 678, '#161e28', { sw: 2.5 });
        bus += g(L.characterSide({ gender: 'male', top: '#64748b', bottom: 'pajama', pajama: '#1e293b', hair: 'short', mustache: 'thin', expr: 'worried', poseL: 'down', poseR: 'stretch', noShadow: true, t: T }, 'right'), `translate(705 ${by + 740}) scale(1.24)`);
        bus += rect(670, by + 695, 270, 42, '#475569', { sw: 2.4 }) + rect(670, by + 737, 270, 66, '#334155', { sw: 2.6 });
        // Front Windshield + Driver with Towel & Steering Wheel + Crooked Side Mirror
        bus += path(`M 965 ${by + 125} L 1100 ${by + 132} Q 1122 ${by + 185} 1122 ${by + 420} L 965 ${by + 420} Z`, nt ? '#3b526b' : '#b8e0f6', { sw: 3 });
        bus += g(g(L.characterSide({ gender: 'male', top: '#546373', bottom: 'pajama', pajama: '#1e293b', hair: 'flat', glasses: true, mustache: 'handlebar', shoulderGamchha: '#f1f5f9', expr: 'neutral', noShadow: true, sit: true }, 'right'), `translate(1038 ${by + 510}) scale(1.18)`), null, { clip: `url(#${drvClip})` });
        bus += path(`M 965 ${by + 125} L 1100 ${by + 132} Q 1122 ${by + 185} 1122 ${by + 420} L 965 ${by + 420} Z`, 'none', { stroke: '#121822', sw: 4 });
        // Crooked Side Mirror sticking out front!
        bus += path(`M 1112 ${by + 205} L 1152 ${by + 190} L 1158 ${by + 260}`, 'none', { stroke: '#1f2328', sw: 5 });
        bus += rect(1144, by + 235, 24, 62, '#1e293b', { sw: 2.4, rx: 5, tf: `rotate(12 1156 ${by + 266})` });
        // Bumper, Headlight & Wheel Arches + Wheels (tire bottoms sit at y=1001 on road right above the red-white curb!)
        bus += rect(-10, by + 762, 1142, 26, '#1f2328', { sw: 2.2, rx: 5 });
        bus += rect(1082, by + 650, 38, 42, nt ? '#fff5a0' : '#f7e588', { sw: 2, rx: 6 });
        for (const wx of [250, 1020]) {
          bus += path(`M ${wx - 76} ${by + 785} A 76 76 0 0 1 ${wx + 76} ${by + 785} Z`, '#11151b', { sw: 2.4 });
          bus += circ(wx, by + 762, 64, '#1b1f24', { sw: 3 }) + circ(wx, by + 762, 32, '#9aa3ad', { sw: 2.2 });
        }
        const pitch = noseDive ? ` rotate(${(noseDive * 0.45).toFixed(2)} 620 820)` : '';
        return s + (noseDive ? g(bus, pitch) : bus);
      },
      fg: (c) => {
        const T = c?.T ?? c?.t ?? 0, jolt = Math.sin(T * 12) * 1.9, by = 175 + jolt;
        let fgOut = '';
        // Folded open doorway leaves + steel grab poles (actors at x=740..920 appear gripped onto these poles!)
        fgOut += rect(670, by + 125, 42, 672, '#162945', { sw: 2.8, rx: 4 }) + rect(676, by + 160, 28, 210, '#8cc4e0', { sw: 2, rx: 4, op: 0.72 });
        fgOut += rect(898, by + 125, 42, 672, '#162945', { sw: 2.8, rx: 4 }) + rect(904, by + 160, 28, 210, '#8cc4e0', { sw: 2, rx: 4, op: 0.72 });
        fgOut += rect(666, by + 230, 12, 495, '#e2e8f0', { sw: 2, rx: 5 }) + rect(932, by + 230, 12, 495, '#e2e8f0', { sw: 2, rx: 5 });
        fgOut += rect(670, by + 115, 270, 16, '#13243d', { sw: 2 });
        return fgOut;
      },
    };
  },

  // Realistic Bangladeshi Dhaka Bus Corridor Interior (1-point aisle perspective: arched ceiling, dual grab rods, rows of blue mini-fans, perspective blue seats, red aisle runner, packed crowd & outside Mirpur-10 jam + Metro Rail)
  mirpur10_bus_interior: (spec) => {
    const fl = 1010, sc = 1.48, rodY = 486;
    const drawMan = (p, T) => p.view === 'front' ? L.character({ ...p, handR: 'fist', handL: 'fist', noShadow: true, t: T }) : L.characterSide({ ...p, handR: 'fist', handL: 'fist', noShadow: true, t: T }, p.view === 'left' ? 'left' : 'right');
    const drawFan = (fx, fy, scF, side, T) => {
      const osc = Math.sin(T * 1.9 + fx * 0.02) * 8;
      const rot = ((T * 720 + fx) % 360);
      let fn = line(0, -24, side * 8, 0, { stroke: '#334155', sw: 5 });
      let head = circ(0, 0, 26, '#1d4ed8', { sw: 2.2, op: 0.28 }) + circ(0, 0, 26, 'none', { stroke: '#1e3a8a', sw: 2.6 }) + circ(0, 0, 17, 'none', { stroke: '#3b82f6', sw: 1.6 });
      for (let bi = 0; bi < 3; bi++) head += g(ell(0, -10, 4.5, 11, '#38bdf8', { sw: 1.2, op: 0.78 }), `rotate(${(rot + bi * 120).toFixed(0)})`);
      head += circ(0, 0, 6, '#1e3a8a', { sw: 1.6 });
      return g(fn + g(head, `translate(${(side * 8).toFixed(1)} 4) rotate(${osc.toFixed(1)})`), `translate(${fx} ${fy}) scale(${scF})`);
    };
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 790, mid: 915, right: 1040 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec), jolt = Math.sin(T * 13) * 2.1;
        const bk = c?.brake ?? null, bWhip = bk?.whip ?? 0, bDir = bk?.dir ?? 1;
        const winL = uid('m10wl'), winR = uid('m10wr'), winB = uid('m10wb');

        // 1. Outside Windows Background: Mirpur-10 Jam + Metro Rail Viaduct + Passing Train
        let outside = `<rect x="-250" y="-120" width="${W + 500}" height="740" fill="${nt ? '#1a2234' : '#b8cad0'}"/>`;
        outside += rect(-200, 182, W + 400, 28, nt ? '#2b323d' : '#94a3b8', { sw: 1.8 });
        for (let px = 120; px < W; px += 460) outside += rect(px, 210, 36, 360, nt ? '#222832' : '#7a8490', { sw: 1.6 });
        const mTrainX = ((T * 430 + 180) % (W + 1200)) - 750;
        let mTr = '';
        for (let car = 0; car < 2; car++) {
          mTr += rect(car * 300, 136, 294, 44, '#f8fafc', { sw: 2, rx: 10 }) + rect(car * 300 + 4, 168, 286, 10, '#15803d', { stroke: 'none' });
          for (let wx = car * 300 + 18; wx < car * 300 + 266; wx += 44) mTr += rect(wx, 146, 30, 16, '#38bdf8', { sw: 1.2, rx: 3 });
        }
        outside += g(mTr, `translate(${mTrainX.toFixed(1)} 0)`);
        for (let i = 0; i < 11; i++) {
          const bx0 = i * 190, bh = 160 + ((i * 53) % 150);
          outside += rect(bx0, 560 - bh, 174, bh, nt ? '#1e283b' : ['#cbb294', '#9cb2c6', '#c9a48d', '#b6c5b3'][i % 4], { sw: 1.4 });
          for (let wy = 576 - bh; wy < 535; wy += 36) for (let wx = bx0 + 16; wx < bx0 + 152; wx += 38) outside += rect(wx, wy, 18, 18, nt ? '#f4d378' : '#6c8ca4', { stroke: 'none' });
        }
        // Outside traffic + Mirpur-10 Circle sign visible on side windows
        const creep = Math.sin(T * 1.1) * 4;
        outside += rect(-100, 540, W + 200, 140, nt ? '#262a31' : '#585e66', { stroke: 'none' });
        outside += rect(150 + creep, 420, 290, 120, '#c93b3b', { sw: 2, rx: 10 }) + rect(150 + creep, 492, 290, 14, '#f2c94c', { stroke: 'none' }) + rect(166 + creep, 442, 240, 38, '#a8d4ed', { sw: 1.5, rx: 5 });
        outside += rect(350, 355, 225, 48, '#15803d', { sw: 2, rx: 6 }) + text(462, 386, 'মিরপুর ১০ গোলচত্বর', { size: 18, fill: '#ffffff' });
        outside += path(`M ${1472 + creep} 510 Q ${1485 + creep} 458 ${1538 + creep} 452 L ${1618 + creep} 452 L ${1644 + creep} 490 L ${1646 + creep} 546 L ${1470 + creep} 546 Z`, '#1e7a46', { sw: 2 })
          + path(`M ${1484 + creep} 488 Q ${1540 + creep} 448 ${1620 + creep} 472 L ${1610 + creep} 492 L ${1482 + creep} 492 Z`, '#e8b923', { sw: 1.6 })
          + rect(1502 + creep, 496, 56, 36, '#1e293b', { rx: 4, sw: 1.6 }) + line(1522 + creep, 496, 1522 + creep, 532, { stroke: '#cbd5e1', sw: 2 }) + line(1540 + creep, 496, 1540 + creep, 532, { stroke: '#cbd5e1', sw: 2 });
        outside += rect(1680 + creep, 430, 240, 115, '#2d7a4f', { sw: 2, rx: 10 }) + rect(1680 + creep, 502, 240, 12, '#d94436', { stroke: 'none' });

        // 2. Clipped Perspective Windows (Left wall, Right wall & Far Back Windshield)
        const wLP = 'M 40 245 L 740 318 L 740 535 L 40 585 Z';
        const wRP = 'M 1880 245 L 1180 318 L 1180 535 L 1880 585 Z';
        const wBP = 'M 815 268 L 1105 268 L 1105 422 L 815 422 Z';
        let bus = `<defs>
          <clipPath id="${winL}"><path d="${wLP}"/></clipPath>
          <clipPath id="${winR}"><path d="${wRP}"/></clipPath>
          <clipPath id="${winB}"><path d="${wBP}"/></clipPath>
        </defs>`;
        bus += g(outside, null, { clip: `url(#${winL})` }) + g(outside, null, { clip: `url(#${winR})` }) + g(outside, null, { clip: `url(#${winB})` });

        // 3. 1-Point Perspective Bus Cabin Shell (Covers y=-640..1660 cleanly for 9:16 vertical!)
        const wallCol = nt ? '#242e3b' : '#c6d1d9';
        const ceilCol = nt ? '#2b323b' : '#ebe0c4';
        const ceilShade = nt ? '#1e242c' : '#d6c8a4';
        let wall = '';
        // Full vertical roof fill + arched cabin ceiling
        wall += rect(-250, -650, W + 500, 920, ceilShade, { stroke: 'none' });
        wall += path(`M -200 -650 L ${W + 200} -650 L ${W + 200} 210 Q 960 60 -200 210 Z`, ceilCol, { sw: 2.2 });
        // Perspective Left & Right Side Walls (below ceiling, around window cutouts!)
        wall += path(`M -200 185 L 765 280 L 765 700 L -200 1080 Z`, wallCol, { sw: 2.4 });
        wall += path(`M ${W + 200} 185 L 1155 280 L 1155 700 L ${W + 200} 1080 Z`, wallCol, { sw: 2.4 });
        // Re-overlay windows cleanly over side walls + add perspective frames, sashes & glass reflections
        wall += g(outside, null, { clip: `url(#${winL})` }) + g(outside, null, { clip: `url(#${winR})` });
        wall += path(wLP, 'none', { stroke: '#1e2630', sw: 6 }) + path(wRP, 'none', { stroke: '#1e2630', sw: 6 });
        // Window vertical pillars & sliding glass sash dividers
        for (const [x1, x2, y1, y2] of [[240, 240, 265, 570], [490, 490, 292, 552], [1680, 1680, 265, 570], [1430, 1430, 292, 552]]) {
          wall += line(x1, y1, x2, y2, { stroke: '#2b3440', sw: 9 });
        }
        wall += line(40, 390, 740, 405, { stroke: '#475569', sw: 5 }) + line(1880, 390, 1180, 405, { stroke: '#475569', sw: 5 });
        wall += path('M 40 390 L 360 397 L 360 562 L 40 585 Z', '#dbeafe', { stroke: 'none', op: 0.2 })
          + path('M 1880 390 L 1560 397 L 1560 562 L 1880 585 Z', '#dbeafe', { stroke: 'none', op: 0.2 });

        // Overhead curved ceiling coves + structural ribs + central fluorescent strip lights
        wall += path(`M -200 -60 Q 960 -280 ${W + 200} -60 L ${W + 200} 185 L 1155 280 L 765 280 L -200 185 Z`, ceilCol, { sw: 2.4 });
        wall += path(`M -200 135 L 765 245 L 1155 245 L ${W + 200} 135`, 'none', { stroke: '#9aa6b2', sw: 3 });
        for (const ribY of [-160, -40, 75, 170]) {
          wall += path(`M -100 ${ribY} Q 960 ${ribY - 120} ${W + 100} ${ribY}`, 'none', { stroke: '#c5b794', sw: 3, op: 0.7 });
        }
        // Central ceiling fluorescent lights receding in perspective
        for (const [ly, lw, lh] of [[-120, 140, 26], [30, 110, 20], [150, 82, 15]]) {
          wall += rect(960 - lw / 2, ly, lw, lh, '#ffffff', { sw: 2, rx: 6 });
        }
        // Perspective ceiling ads & warning signs (authentic Dhaka bus!)
        wall += path('M 160 110 L 520 170 L 520 225 L 160 175 Z', '#d94436', { sw: 2 })
          + text(340, 172, 'সংরক্ষিত আসন', { size: 22, fill: '#ffffff', tf: 'rotate(8 340 172)' });
        wall += path('M 1760 110 L 1400 170 L 1400 225 L 1760 175 Z', '#1d3557', { sw: 2 })
          + text(1580, 172, 'VIP: মিরপুর ১০ ↔ ফার্মগেট', { size: 20, fill: '#ffd166', tf: 'rotate(-8 1580 172)' });

        // 4. Far End Bulkhead, Rear/Front Glass, Yellow Vertical Poles & Authentic Dhaka Signs
        wall += rect(765, 240, 390, 445, nt ? '#1e2733' : '#aebcc7', { sw: 2.6 });
        wall += g(outside, null, { clip: `url(#${winB})` }) + path(wBP, 'none', { stroke: '#1e2630', sw: 6 });
        // Yellow vertical bus grab poles at back bulkhead (just like reference photo!)
        wall += rect(825, 238, 10, 445, '#eab308', { sw: 1.8 }) + rect(1085, 238, 10, 445, '#eab308', { sw: 1.8 });
        // Authentic signs centered above rear window (clear of ceiling grab rails!)
        wall += rect(804, 192, 152, 32, '#ffd166', { sw: 1.8, rx: 4 }) + text(880, 214, '⚠️ পকেটমার সাবধান', { size: 13.5, fill: '#b91c1c' });
        wall += rect(964, 192, 152, 32, '#fff8eb', { sw: 1.8, rx: 4 }) + text(1040, 214, 'ভাড়া আগে দিন', { size: 13.5, fill: '#1d3557' });

        // 5. Perspective Bus Floor + Red/Maroon Central Aisle Carpet Runner (covers y=680..1660!)
        wall += rect(-250, 680, W + 500, 980, nt ? '#1e2228' : '#353c45', { sw: 2.2 });
        wall += path(`M 845 680 L 1075 680 L 1390 1660 L 530 1660 Z`, nt ? '#4c1616' : '#8b2626', { sw: 2.2 });
        for (let fy = 720; fy < 1620; fy += 48) wall += line(520, fy, 1400, fy, { stroke: '#4a1212', sw: 1.4, op: 0.45 });

        // 6. Iconic Rows of Blue Mini Wall Fans along BOTH upper window beams!
        for (const [fx, fy, fsc, side] of [[155, 240, 1.35, 1], [345, 260, 1.12, 1], [525, 278, 0.90, 1], [675, 294, 0.72, 1],
          [1765, 240, 1.35, -1], [1575, 260, 1.12, -1], [1395, 278, 0.90, -1], [1245, 294, 0.72, -1]]) {
          wall += drawFan(fx, fy, fsc, side, T);
        }

        // 7. Perspective Rows of Bright Blue Dhaka-Bus Seats + Seated Passengers (5 rows receding on Left & Right!)
        const drawSeatBench = (cx, cy, s0, side, torn = false) => {
          const w = 220 * s0, h = 158 * s0, x0 = cx - w / 2, y0 = cy - h;
          let stS = rect(x0, y0, w, h, '#1d5bbf', { rx: 22 * s0, sw: 2.6 * s0 });
          stS += rect(x0 + 8 * s0, y0 + 6 * s0, w - 16 * s0, 26 * s0, '#3b82f6', { rx: 12 * s0, stroke: 'none', op: 0.65 });
          if (torn) stS += path(`M ${cx + side * 24 * s0} ${y0 + 18 * s0} L ${cx + side * 52 * s0} ${y0 + 36 * s0} L ${cx + side * 34 * s0} ${y0 + 44 * s0} Z`, '#facc15', { sw: 1.4 });
          stS += rect(x0 - 6 * s0, cy - 34 * s0, w + 12 * s0, 46 * s0, '#164694', { rx: 10 * s0, sw: 2.4 * s0 });
          return stS;
        };
        const seatedRows = [
          // Farthest -> Nearest so closer seats naturally overlap farther rows!
          { y: 740, sc: 0.64, lx: 785, rx: 1135, lp: { gender: 'female', top: '#a855f7', headwear: 'hijab', hijabColor: '#f472b6', expr: 'worried' }, rp: { gender: 'male', top: '#0ea5e9', hair: 'short', expr: 'neutral' } },
          { y: 795, sc: 0.78, lx: 715, rx: 1205, lp: { gender: 'male', top: '#f97316', hair: 'sidePart', glasses: true, expr: 'sad' }, rp: { gender: 'female', top: '#be185d', headwear: 'hijab', hijabColor: '#1e293b', expr: 'worried' } },
          { y: 860, sc: 0.94, lx: 635, rx: 1285, lp: { gender: 'female', top: '#10b981', headwear: 'hijab', hijabColor: '#d48c9e', frontHair: '#1e1b18', expr: 'neutral' }, rp: { gender: 'male', top: '#3b82f6', hair: 'curly', expr: 'tired', poseR: 'phone' }, tornR: true },
          { y: 940, sc: 1.12, lx: 535, rx: 1385, lp: { gender: 'male', age: 'elder', top: '#f1ece0', headwear: 'tupi', beard: 'grey', old: true, expr: 'worried' }, rp: { gender: 'female', top: '#db2777', headwear: 'hijab', hijabColor: '#f9a8d4', glasses: true, expr: 'sad' }, tornL: true },
          { y: 1045, sc: 1.34, lx: 410, rx: 1510, lp: { gender: 'female', top: '#7c3aed', headwear: 'hijab', hijabColor: '#a16207', expr: 'worried' }, rp: { gender: 'male', top: '#0f766e', hair: 'sidePart', stubble: true, expr: 'sad' } },
        ];
        for (const row of seatedRows) {
          wall += drawSeatBench(row.lx, row.y, row.sc, -1, row.tornL);
          wall += drawSeatBench(row.rx, row.y, row.sc, 1, row.tornR);
          wall += g(drawMan({ ...row.lp, view: 'front', sit: true, bottom: 'pajama', pajama: '#1e293b', poseL: 'hold', poseR: 'hold' }, T), `translate(${row.lx} ${row.y + 4}) scale(${row.sc * 0.96})`);
          wall += g(drawMan({ ...row.rp, view: 'front', sit: true, bottom: 'pajama', pajama: '#1e293b', poseL: 'hold', poseR: row.rp.poseR ?? 'hold' }, T), `translate(${row.rx} ${row.y + 4}) scale(${row.sc * 0.96})`);
        }

        // 8. Perspective Ceiling Cove Rails + Perspective Aisle Grab Bars + Straps Attached Directly to EVERY Standing Commuter's Raised Fist!
        // Ceiling cove grab rails positioned cleanly OUTSIDE signage so text stays 100% readable
        wall += line(420, -40, 788, 240, { stroke: '#e2e8f0', sw: 11 }) + line(420, -40, 788, 240, { stroke: '#475569', sw: 2, op: 0.45 });
        wall += line(1500, -40, 1132, 240, { stroke: '#e2e8f0', sw: 11 }) + line(1500, -40, 1132, 240, { stroke: '#475569', sw: 2, op: 0.45 });
        // Vertical stanchions + twin 1-point perspective aisle grab rails down to cross-bar rodY
        wall += rect(555, 160, 11, 560, '#cbd5e1', { sw: 1.8 }) + rect(1354, 160, 11, 560, '#cbd5e1', { sw: 1.8 });
        wall += line(695, 145, 695, rodY, { stroke: '#cbd5e1', sw: 8 }) + line(1225, 145, 1225, rodY, { stroke: '#cbd5e1', sw: 8 });
        wall += line(855, 434, 560, rodY, { stroke: '#e2e8f0', sw: 9 }) + line(855, 434, 560, rodY, { stroke: '#475569', sw: 1.8, op: 0.45 });
        wall += line(1065, 434, 1360, rodY, { stroke: '#e2e8f0', sw: 9 }) + line(1065, 434, 1360, rodY, { stroke: '#475569', sw: 1.8, op: 0.45 });
        wall += rect(855, 429, 210, 9, '#dce4ec', { sw: 1.8, rx: 4 });
        wall += rect(555, rodY, 810, 11, '#e2e8f0', { sw: 2, rx: 5 });

        const aisleStandees = [
          { x: 920, y: 745, sc: 0.82, view: 'front', gender: 'male', top: '#64748b', pajama: '#1e293b', hair: 'short', expr: 'worried', poseL: 'stretch', poseR: 'down' },
          { x: 995, y: 760, sc: 0.86, view: 'front', gender: 'male', top: '#b45309', pajama: '#27272a', hair: 'curly', expr: 'sad', poseL: 'down', poseR: 'stretch' },
          { x: 875, y: 790, sc: 0.94, view: 'front', gender: 'male', top: '#0284c7', pajama: '#1e3a5f', hair: 'sidePart', glasses: true, expr: 'worried', poseL: 'stretch', poseR: 'down' },
          { x: 1020, y: 805, sc: 0.98, view: 'front', gender: 'male', top: '#4d7c0f', pajama: '#334155', hair: 'flat', beard: 'short', expr: 'neutral', poseL: 'down', poseR: 'stretch' },
          { x: 895, y: 845, sc: 1.08, view: 'right', gender: 'male', top: '#dc2626', pajama: '#1e293b', hair: 'messy', expr: 'worried', poseL: 'down', poseR: 'stretch' },
          { x: 985, y: 860, sc: 1.12, view: 'left', gender: 'male', top: '#0f766e', pajama: '#292524', hair: 'short', headwear: 'tupi', beard: 'black', expr: 'sad', poseL: 'stretch', poseR: 'down' },
          { x: 750, y: 925, sc: 1.24, view: 'right', gender: 'male', top: '#475569', pajama: '#1e293b', hair: 'short', stubble: true, backpack: '#0f172a', expr: 'worried', poseL: 'down', poseR: 'stretch' },
          { x: 1135, y: 930, sc: 1.25, view: 'left', gender: 'male', top: '#7c2d12', pajama: '#27272a', hair: 'sidePart', glasses: true, expr: 'sad', poseL: 'stretch', poseR: 'down' },
        ];
        aisleStandees.forEach((p, i) => {
          const jostle = Math.sin(T * 4.4 + i * 1.1) * 5 + 18 * bDir * bWhip;
          const lean = Math.sin(T * 4.4 + i * 1.1) * 2.2 + 19 * bWhip;
          const pActive = Math.abs(bWhip) > 0.2 ? { ...p, view: bDir < 0 ? 'left' : 'right', expr: bWhip > 0.25 ? 'shocked' : p.expr } : p;
          // Compute exact raised fist world coordinate for this commuter & connect a hanging strap straight up to the perspective grab bar!
          const curView = pActive.view, px0 = p.x + jostle, rad = Math.PI / 180;
          let lx, ly;
          if (curView === 'front') {
            const side = p.poseR === 'stretch' ? 1 : -1;
            const hx0 = side * 56.62, hy0 = -260.25;
            const rl = lean * rad, dy = hy0 + 92;
            lx = hx0 * Math.cos(rl) - dy * Math.sin(rl);
            ly = -92 + hx0 * Math.sin(rl) + dy * Math.cos(rl);
          } else {
            const sd = curView === 'left' ? -1 : 1;
            lx = sd * (27.62 - 2);
            ly = -245.25;
          }
          const hx = px0 + lx * p.sc, hy = p.y + ly * p.sc;
          const railX = hx < 560 ? 560 : hx > 1360 ? 1360 : hx;
          const railY = railX < 855 ? 434 + ((855 - railX) / (855 - 560)) * (rodY - 434) : railX > 1065 ? 434 + ((railX - 1065) / (1360 - 1065)) * (rodY - 434) : 434;
          const hW = 9.5 * p.sc, hH = 12 * p.sc;
          wall += g(drawMan({ ...pActive, bottom: 'pajama', handL: pActive.poseL === 'stretch' ? 'grip' : 'down', handR: pActive.poseR === 'stretch' ? 'grip' : 'down', lean }, T), `translate(${px0.toFixed(1)} ${p.y}) scale(${p.sc})`);
          wall += rect(railX - 3.5 * p.sc, railY - 4, 7 * p.sc, 9, '#94a3b8', { sw: 1.4, rx: 1.5 });
          wall += line(railX, railY + 4, hx, hy - hH * 1.15, { stroke: '#262b32', sw: 3.6 * p.sc });
          wall += path(`M ${hx - hW * 0.68} ${hy - hH * 1.18} L ${hx + hW * 0.68} ${hy - hH * 1.18} L ${hx + hW * 0.96} ${hy - hH * 0.12} L ${hx - hW * 0.96} ${hy - hH * 0.12} Z`, '#d97706', { sw: 1.6 * p.sc });
          wall += path(`M ${hx - hW * 0.38} ${hy - hH * 0.88} L ${hx + hW * 0.38} ${hy - hH * 0.88} L ${hx + hW * 0.52} ${hy - hH * 0.42} L ${hx - hW * 0.52} ${hy - hH * 0.42} Z`, '#78350f', { stroke: 'none', op: 0.45 });
        });

        bus += g(wall, `translate(${(bDir * -10 * bWhip).toFixed(1)} ${jolt.toFixed(2)}) rotate(${((c?.vehicle?.noseDive ?? 0) * 0.18).toFixed(2)} 960 720)`);
        if (nt) bus += indoorNight(W, [[960, 40, 460, '#dff0ff', 0.45], [560, 180, 380, '#dff0ff', 0.35], [1360, 180, 380, '#dff0ff', 0.35]]);
        return bus;
      },
      fg: (c) => {
        const T = c?.T ?? c?.t ?? 0, jolt = Math.sin(T * 13) * 2.1;
        const bk = c?.brake ?? null, bWhip = bk?.whip ?? 0, bDir = bk?.dir ?? 1;
        const gripPts = c?.gripPts ?? [], avoidPts = c?.avoidPts ?? [];
        let f = rect(560, rodY - 2, 800, 11, '#eef3f7', { sw: 2, rx: 5 });
        const strapDraw = (hx, hy, scH = sc) => {
          const topX = hx - bDir * 24 * bWhip;
          const hW = 10 * scH, hH = 12 * scH;
          const topStrapY = Math.max(rodY + 12, hy - hH * 0.55);
          return rect(topX - 6, rodY - 3, 12, 13, '#64748b', { sw: 1.6, rx: 2 }) +
            line(topX, rodY + 9, hx, topStrapY, { stroke: '#262b32', sw: 5 }) +
            path(`M ${hx - hW * 0.65} ${hy - hH * 0.58} L ${hx + hW * 0.65} ${hy - hH * 0.58} L ${hx + hW} ${hy + hH * 0.48} L ${hx - hW} ${hy + hH * 0.48} Z`, '#e07a24', { sw: 2.2 }) +
            path(`M ${hx - hW * 0.38} ${hy - hH * 0.25} L ${hx + hW * 0.38} ${hy - hH * 0.25} L ${hx + hW * 0.52} ${hy + hH * 0.14} L ${hx - hW * 0.52} ${hy + hH * 0.14} Z`, '#9a3412', { stroke: 'none', op: 0.45 });
        };
        // Snap strap handles 100% accurately to EVERY live raised gripping hand from drawChar!
        for (const gp of gripPts) {
          f += strapDraw(gp.x, gp.y, gp.sc || sc);
        }
        // Subtle idle outer aisle straps that never collide with raised palms or character faces
        for (const rx of [605, 675, 1145, 1235]) {
          const ax = rx + bDir * 26 * bWhip;
          const nearGrip = gripPts.some(g0 => Math.abs(g0.x - ax) < 72);
          const nearAvoid = avoidPts.some(a0 => Math.abs(a0.x - ax) < 72);
          if (!nearGrip && !nearAvoid) f += strapDraw(ax, rodY + 86, 1.28);
        }
        // Foreground blue seat shoulders peeking from bottom-left & bottom-right corners (framing the narrow bus aisle!)
        f += rect(-60, 960, 480, 680, '#1d5bbf', { rx: 46, sw: 4 }) + rect(1500, 960, 480, 680, '#1d5bbf', { rx: 46, sw: 4 });
        f += rect(-40, 976, 440, 56, '#3b82f6', { rx: 24, stroke: 'none', op: 0.65 }) + rect(1520, 976, 440, 56, '#3b82f6', { rx: 24, stroke: 'none', op: 0.65 });
        return g(f, `translate(0 ${jolt.toFixed(2)})`);
      },
    };
  },

  // 1. ঘন বাঁশঝাড়, শতবর্ষী বটগাছের ঝুরি, কুয়াশাচ্ছন্ন ধূসর-নীল আকাশ + ফোরগ্রাউন্ডে শুকনো বাঁশপাতা ও দুলতে থাকা হারিকেন
  bamboo_banyan_veranda: (spec) => {
    const fl = 990, sc = 1.44;
    return {
      floor: fl, sc, bw: W, indoor: false, noClouds: true,
      slots: { left: 640, mid: 960, right: 1280 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec), gid = uid('bbv');
        let s = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${nt ? '#1c2633' : '#7f93a3'}"/><stop offset="0.55" stop-color="${nt ? '#2b3949' : '#aebcc7'}"/><stop offset="1" stop-color="${nt ? '#394857' : '#d2dbe0'}"/></linearGradient></defs>`;
        s += rect(-10, -10, W + 20, 740, `url(#${gid})`, { stroke: 'none' });
        // Distant misty hill & bamboo silhouette haze
        s += path(`M 0 560 Q 420 480 920 545 T 1920 510 L 1920 760 L 0 760 Z`, nt ? '#223036' : '#6f8580', { stroke: 'none', op: 0.55 });
        // Dense multi-layered Bamboo Grove (বাঁশঝাড়)
        const r = rng(41);
        for (let i = 0; i < 34; i++) {
          const bx = r() * W, bw = 10 + r() * 11, sway = Math.sin(T * 1.1 + i * 0.7) * 5;
          const cl = nt ? ['#1e2f24', '#263a2c', '#18261e'][i % 3] : ['#4c6648', '#3c543b', '#5d7854'][i % 3];
          s += path(`M ${bx} 750 Q ${bx + sway * 0.4} 380 ${bx + sway} -10 L ${bx + bw + sway} -10 Q ${bx + bw + sway * 0.4} 380 ${bx + bw} 750 Z`, cl, { sw: 1.5, op: i % 3 === 0 ? 0.65 : 0.92 });
          for (let y = 70; y < 720; y += 85) s += line(bx + sway * (1 - y / 750), y, bx + bw + sway * (1 - y / 750), y, { stroke: '#232e22', sw: 1.4, op: 0.5 });
        }
        // Misty atmospheric veil separating bamboo grove from giant banyan tree (feathered, no hard horizontal seam)
        const mvId = uid('bbmv'), mvCol = nt ? '#3c4c5c' : '#d6dfe4';
        s += `<defs><linearGradient id="${mvId}" x1="0" y1="0" x2="0" y2="1">` +
          `<stop offset="0%" stop-color="${mvCol}" stop-opacity="0"/>` +
          `<stop offset="52%" stop-color="${mvCol}" stop-opacity="${nt ? '0.18' : '0.24'}"/>` +
          `<stop offset="100%" stop-color="${mvCol}" stop-opacity="${nt ? '0.06' : '0.12'}"/>` +
          `</linearGradient></defs>` +
          rect(-10, 360, W + 20, 380, `url(#${mvId})`, { stroke: 'none' });
        // Giant Centuries-Old Banyan Tree (শতবর্ষী বিশাল বটগাছ) & hanging aerial roots (ঝুরি)
        const trCol = nt ? '#1e1916' : '#3d332c', lfCol = nt ? '#1b2b20' : '#2f4a32';
        s += path(`M 1180 760 Q 1240 520 1210 260 Q 1190 120 1050 40 L 1660 40 Q 1540 160 1520 340 Q 1500 540 1590 760 Z`, trCol, { sw: 2.8 });
        s += path(`M 1220 260 Q 940 240 620 210 Q 880 180 1210 150 Z`, trCol, { sw: 2.2 });
        // Lush organic scalloped multi-tone banyan canopy overhanging top
        const canopy = (cx, cy, rx, ry, col, sw = 0, op = 0.96, seed = 1) => {
          const pts = []; const n = 14;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2, j = 0.88 + ((Math.sin(i * 3.7 + seed * 2.1) * 0.5 + 0.5) * 0.22);
            pts.push([cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j]);
          }
          let d = `M ${((pts[0][0] + pts[n - 1][0]) / 2).toFixed(1)} ${((pts[0][1] + pts[n - 1][1]) / 2).toFixed(1)}`;
          for (let i = 0; i < n; i++) {
            const p = pts[i], q = pts[(i + 1) % n];
            d += ` Q ${p[0].toFixed(1)} ${p[1].toFixed(1)} ${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`;
          }
          return path(d + ' Z', col, { stroke: sw ? '#1b281d' : 'none', sw, op });
        };
        const lfHi = nt ? '#243a2b' : '#406241', lfDeep = nt ? '#142118' : '#233926';
        for (const [cx, cy, rx, ry, sd] of [[560, 148, 250, 92, 1], [860, 118, 305, 112, 2], [1180, 86, 355, 128, 3], [1500, 112, 375, 134, 4], [1770, 168, 275, 102, 5]]) {
          s += canopy(cx, cy + 12, rx, ry, lfDeep, 0, 0.96, sd);
          s += canopy(cx, cy, rx * 0.94, ry * 0.9, lfCol, 0, 0.95, sd + 7);
          s += canopy(cx - 18, cy - 18, rx * 0.72, ry * 0.56, lfHi, 0, 0.55, sd + 13);
        }
        // Hanging aerial banyan roots (ঝুরি) gently swaying in mist
        for (let i = 0; i < 20; i++) {
          const rx = 590 + i * 58 + (i % 3) * 14, len = 260 + ((i * 73) % 250), sw = Math.sin(T * 1.4 + i * 0.9) * 8;
          s += path(`M ${rx} 145 Q ${rx + sw * 0.5} ${145 + len * 0.5} ${rx + sw} ${145 + len}`, 'none', { stroke: nt ? '#2b241f' : '#4a3d33', sw: 2.2 + (i % 3), op: 0.82 });
        }
        // Midground wooden veranda pillar at x:608 so characters standing near slot left (720-740) can truly lean/hold it
        L.ANCHOR.add('pillar', { id: 'veranda_pillar', x: 608, w: 44, top: 0, bottom: 960, y: 960 });
        s += rect(586, 0, 44, 960, nt ? '#231812' : '#4b3424', { sw: 2.6 });
        s += rect(592, 0, 10, 960, nt ? '#32231a' : '#634532', { stroke: 'none', op: 0.6 });
        // Ground: damp soil + mossy courtyard + veranda ledge
        s += rect(-10, 720, W + 20, 370, nt ? '#232622' : '#5e6150', { sw: 2.4 });
        s += path(`M 0 740 Q 520 710 1120 745 T 1920 730 L 1920 820 L 0 820 Z`, nt ? '#1e241d' : '#4b5241', { stroke: 'none', op: 0.6 });
        // Low drifting fog bands (soft radial mist — dynamically scaled by envState.fog)
        const fRaw = c?.envState?.fog ?? spec.fog;
        const fogMul = fRaw === false || fRaw === 'none' || fRaw === 0 ? 0 : fRaw === 'light' || fRaw === 'low' ? 0.55 : fRaw === 'heavy' || fRaw === 'thick' ? 1.65 : typeof fRaw === 'number' ? Math.max(0, Math.min(2.2, fRaw)) : 1;
        if (fogMul > 0) for (let i = 0; i < 3; i++) {
          const fx = ((T * (18 + i * 8) + i * 620) % (W + 700)) - 350;
          s += softFog(fx, 690 + i * 44, 420, 48 + i * 10, nt ? '#647686' : '#e4ebee', +Math.min(0.85, (nt ? 0.22 : 0.36) * fogMul).toFixed(2));
        }
        return s + extras(spec.extras, c, { y: 860, xs: [460, 1440], s: 0.9 });
      },
      fg: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec);
        let f = '';
        // Veranda wooden pillar (left foreground) + swaying vintage hurricane lantern (দুলতে থাকা হারিকেন)
        f += rect(110, -10, 68, 1100, nt ? '#261a14' : '#4a3324', { sw: 3 });
        f += rect(118, -10, 16, 1100, nt ? '#33231b' : '#5c4130', { stroke: 'none', op: 0.65 });
        f += rect(170, 210, 78, 14, nt ? '#261a14' : '#4a3324', { sw: 2.2, rx: 3 });
        const sw = Math.sin(T * 1.9) * 7.5, flick = 0.86 + 0.14 * Math.sin(T * 14);
        const lanternOn = (c?.envState?.lantern ?? spec.lantern ?? true) !== false;
        const lx = 236, ly = 224;
        const lan = line(0, 0, 0, 34, { stroke: '#1e1b18', sw: 4 }) +
          path('M -22 34 L 22 34 L 16 52 L -16 52 Z', '#3a3028', { sw: 2.2 }) +
          (lanternOn
            ? rect(-18, 52, 36, 48, '#ffd47e', { sw: 2.4, rx: 10, op: flick }) +
              ell(0, 76, 8, 14, '#fff4bf', { stroke: 'none', op: flick }) +
              path('M -24 100 L 24 100 L 20 124 L -20 124 Z', '#2e251e', { sw: 2.4 }) +
              softGlow(0, 76, 220, '#ffaa44', +(0.58 * flick).toFixed(2), { core: '#fff5c2', mid: '#e86a1f' })
            : rect(-18, 52, 36, 48, '#4a4f52', { sw: 2.4, rx: 10, op: 0.48 }) +
              path('M -24 100 L 24 100 L 20 124 L -20 124 Z', '#2e251e', { sw: 2.4 }) +
              softFog(Math.sin(T * 1.8) * 6, 38 - ((T * 16) % 28), 18, 10, '#cfd4d8', 0.28));
        f += g(lan, `translate(${lx} ${ly}) rotate(${sw.toFixed(1)})`);
        if (lanternOn) LT.lamp(lx, ly + 74, 340, '#ffba52', 0.48 * flick);
        // Dry fallen bamboo leaves (শুকনো বাঁশপাতা) along foreground bottom edge
        const r = rng(73);
        for (let i = 0; i < 24; i++) {
          const x = 60 + r() * (W - 120), y = 995 + r() * 75, ang = (r() - 0.5) * 55;
          f += g(path('M -24 0 Q 0 -7 24 0 Q 0 7 -24 0 Z', i % 2 ? '#8f7748' : '#735e37', { sw: 1.4 }), `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)})`);
        }
        return f;
      },
    };
  },

  // 2. চারটি শ্যাওলা ধরা পাকা কবর + পশ্চিম কোণে ঘাসহীন কালচে পোড়া ছাইয়ের ফাঁকা জায়গা + নিচু কুয়াশা (Ground Fog)
  mossy_graveyard_fog: (spec) => {
    const fl = 985, sc = 1.42;
    return {
      floor: fl, sc, bw: W, indoor: false, noClouds: true,
      slots: { left: 420, mid: 1020, right: 1520 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec), gid = uid('mgf');
        let s = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${nt ? '#111822' : '#4f5e6a'}"/><stop offset="0.52" stop-color="${nt ? '#1e2835' : '#7f919c'}"/><stop offset="1" stop-color="${nt ? '#2c3745' : '#b7c5cb'}"/></linearGradient></defs>`;
        s += rect(-10, -10, W + 20, 620, `url(#${gid})`, { stroke: 'none' });
        // Soft misty sky cloud bands (no hard oval pills)
        for (let i = 0; i < 4; i++) s += softFog(280 + i * 480 + Math.sin(T * 0.25 + i) * 30, 140 + (i % 2) * 75, 290 + (i % 2) * 90, 42, nt ? '#3c4c60' : '#cdd8de', nt ? 0.22 : 0.28);
        if (nt) s += softGlow(1540, 140, 210, '#a8c2e0', 0.44, { core: '#f2f6ff', mid: '#5f7da6' }) + circ(1540, 140, 46, '#e8e4d4', { stroke: 'none', op: 0.92 });
        // Distant misty bamboo/tree silhouette behind the graveyard
        s += path('M 0 560 Q 320 485 680 545 T 1340 505 T 1920 530 L 1920 620 L 0 620 Z', nt ? '#18211d' : '#46564b', { stroke: 'none', op: 0.8 });
        // Gnarled bare silhouette tree behind the west (5th grave) corner
        const btCol = nt ? '#161414' : '#312b28';
        s += path('M 140 580 Q 158 430 142 290 Q 126 190 78 120 L 96 112 Q 142 180 162 248 Q 204 178 272 132 L 284 146 Q 214 202 182 280 Q 225 268 292 272 L 290 288 Q 222 290 182 325 Q 190 460 202 580 Z', btCol, { stroke: 'none', op: 0.88 });
        s += path('M 164 195 Q 186 142 172 82 M 234 158 Q 274 114 318 98 M 106 176 Q 62 152 28 148', 'none', { stroke: btCol, sw: 4.5, op: 0.78 });
        // Distant bamboo culms with organic varied spacing & delicate leaves (reaching past top edge)
        const gr = rng(83);
        for (let i = 0; i < 12; i++) {
          const bx = 1580 + gr() * 320, sw = Math.sin(T * 1.1 + i * 0.9) * 5, lean = (gr() - 0.5) * 44;
          const bCol = nt ? '#19261e' : ['#3d4f3c', '#4c5f48', '#334433'][i % 3];
          s += path(`M ${bx.toFixed(1)} 585 Q ${(bx + lean * 0.4 + sw).toFixed(1)} 280 ${(bx + lean + sw * 1.3).toFixed(1)} -20`, 'none', { stroke: bCol, sw: 6 + (i % 3) * 3, op: 0.58 + (i % 2) * 0.12 });
          if (i % 2 === 0) {
            const lx = bx + lean * 0.6 + sw, ly = 120 + (i * 53) % 240;
            s += path(`M ${lx} ${ly} Q ${lx - 34} ${ly + 10} ${lx - 54} ${ly + 32} Q ${lx - 20} ${ly + 24} ${lx} ${ly} Z`, bCol, { stroke: 'none', op: 0.68 });
            s += path(`M ${lx} ${ly + 18} Q ${lx + 30} ${ly + 26} ${lx + 48} ${ly + 48} Q ${lx + 16} ${ly + 38} ${lx} ${ly + 18} Z`, bCol, { stroke: 'none', op: 0.62 });
          }
        }
        // Weathered low brick boundary wall with coping cap & cracks
        s += rect(-10, 560, W + 20, 88, nt ? '#262928' : '#666962', { sw: 2 });
        s += rect(-10, 554, W + 20, 12, nt ? '#343836' : '#7c8077', { sw: 1.8 });
        for (let wx = 40; wx < W; wx += 140) s += line(wx, 578, wx + 44, 578, { stroke: '#323632', sw: 1.4, op: 0.45 }) + line(wx + 72, 608, wx + 114, 608, { stroke: '#323632', sw: 1.4, op: 0.4 });
        // Ground grass & damp soil gradient
        const gg = uid('mgg');
        s += `<defs><linearGradient id="${gg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${nt ? '#1c261e' : '#4a5a42'}"/><stop offset="1" stop-color="${nt ? '#121814' : '#323d2d'}"/></linearGradient></defs>`;
        s += rect(-10, 645, W + 20, 445, `url(#${gg})`, { sw: 2.2 });
        // West (left) corner: organic rectangular human-sized charred-ash bare earth patch (NO grass inside!)
        s += path('M 142 820 Q 152 778 232 768 Q 345 758 438 776 Q 488 796 476 838 Q 446 868 320 874 Q 186 870 142 820 Z', nt ? '#151312' : '#322b27', { sw: 2.2, op: 0.94 });
        s += path('M 168 820 Q 188 788 265 782 Q 375 776 438 796 Q 458 818 432 842 Q 368 858 250 854 Q 182 844 168 820 Z', nt ? '#0c0b0a' : '#1f1a18', { stroke: 'none', op: 0.88 });
        s += path('M 218 812 L 262 802 L 288 818 M 342 805 L 385 822 L 368 836', 'none', { stroke: '#3c3430', sw: 1.8, op: 0.5 });
        for (let k = 0; k < 12; k++) {
          const lx = 185 + ((k * 37) % 245), ly = 790 + ((k * 19) % 52);
          s += g(path('M -11 0 Q 0 -3.5 11 0 Q 0 3.5 -11 0 Z', k % 2 ? '#615035' : '#4a433d', { stroke: 'none', op: 0.72 }), `translate(${lx} ${ly}) rotate(${(k * 29) % 180})`);
        }
        // Marker grass tufts surrounding the bare patch (none inside!)
        for (const [gx, gy] of [[116, 816], [492, 812], [560, 720], [790, 930], [1080, 940], [1360, 920], [1690, 890], [1760, 740], [640, 880], [280, 902], [430, 742]]) {
          s += path(`M ${gx} ${gy} L ${gx - 8} ${gy - 22} M ${gx} ${gy} L ${gx + 2} ${gy - 28} M ${gx} ${gy} L ${gx + 10} ${gy - 19}`, 'none', { stroke: nt ? '#2b3d2b' : '#3a4f34', sw: 2.4 });
        }
        // Four weathered moss-covered brick/plaster graves with individual heights, aging & soil mound on the 4th
        const graves = [[660, 0, -1], [940, 6, 1], [1220, -4, 0], [1500, 10, 0]];
        graves.forEach(([gx, dy, tilt], idx) => {
          const fresh = idx === 3;
          const baseCol = nt ? (fresh ? '#4c4640' : '#404542') : (fresh ? '#9a8e7f' : '#8d9086');
          const shadeCol = nt ? '#2c302e' : '#6a6e66';
          const darkCol = nt ? '#242826' : '#575b53';
          const moss = nt ? '#213624' : '#48683f';
          s += ell(gx, 812 + dy, 112, 20, 'rgba(10,12,10,0.4)', { stroke: 'none' });
          // Stepped masonry grave base + subtle brick lines
          s += rect(gx - 98, 760 + dy, 196, 48, darkCol, { sw: 2.2, rx: 3 });
          s += rect(gx - 98, 760 + dy, 196, 14, shadeCol, { stroke: 'none', op: 0.7 });
          for (let bx = gx - 78; bx < gx + 80; bx += 40) s += line(bx, 774 + dy, bx, 808 + dy, { stroke: '#2c2f2c', sw: 1.2, op: 0.45 });
          // Weathered plastered vault with subtle right-side shading
          s += path(`M ${gx - 80} ${760 + dy} L ${gx - 78} ${692 + dy} Q ${gx} ${636 + dy} ${gx + 78} ${692 + dy} L ${gx + 80} ${760 + dy} Z`, baseCol, { sw: 2.3 });
          s += path(`M ${gx + 10} ${665 + dy} Q ${gx + 54} ${682 + dy} ${gx + 78} ${692 + dy} L ${gx + 80} ${760 + dy} L ${gx + 18} ${760 + dy} Z`, shadeCol, { stroke: 'none', op: 0.42 });
          // Slight tilt headstone tablet
          s += g(path('M -26 60 L -26 -16 Q 0 -46 26 -16 L 26 60 Z', baseCol, { sw: 2.1 }) + line(-14, -4, 14, -4, { stroke: '#3a3e38', sw: 1.4, op: 0.45 }) + line(-10, 12, 10, 12, { stroke: '#3a3e38', sw: 1.2, op: 0.4 }), `translate(${gx} ${622 + dy}) rotate(${tilt * 2.5})`);
          // Natural irregular moss patches (instead of uniform ellipses)
          if (!fresh) {
            s += path(`M ${gx - 74} ${748 + dy} Q ${gx - 52} ${724 + dy} ${gx - 18} ${738 + dy} Q ${gx - 8} ${756 + dy} ${gx - 42} ${758 + dy} Z`, moss, { stroke: 'none', op: 0.72 });
            s += path(`M ${gx + 18} ${718 + dy} Q ${gx + 44} ${702 + dy} ${gx + 68} ${718 + dy} Q ${gx + 62} ${734 + dy} ${gx + 34} ${730 + dy} Z`, moss, { stroke: 'none', op: 0.68 });
            s += path(`M ${gx - 18} ${602 + dy} Q ${gx - 4} ${590 + dy} ${gx + 16} ${602 + dy} Q ${gx + 6} ${614 + dy} ${gx - 12} ${612 + dy} Z`, moss, { stroke: 'none', op: 0.6 });
          } else {
            // Fresh fourth grave: damp darker earth scattered around its base
            s += ell(gx, 808 + dy, 92, 14, nt ? '#2b221b' : '#574332', { stroke: 'none', op: 0.55 });
          }
          s += path(`M ${gx + 12} ${696 + dy} L ${gx + 24} ${728 + dy} L ${gx + 18} ${748 + dy}`, 'none', { stroke: '#292926', sw: 1.5, op: 0.6 });
        });
        // Drifting layered low Ground Fog (strictly confined below grave/knee band — never over faces)
        const fRaw = c?.envState?.fog ?? spec.fog;
        const fogMul = fRaw === false || fRaw === 'none' || fRaw === 0 ? 0 : fRaw === 'light' || fRaw === 'low' ? 0.55 : fRaw === 'heavy' || fRaw === 'thick' ? 1.65 : typeof fRaw === 'number' ? Math.max(0, Math.min(2.2, fRaw)) : 1;
        if (fogMul > 0) s += LT.groundFogBand(W, H, T, { nt, topY: 790, op: Math.min(0.62, (nt ? 0.28 : 0.40) * fogMul), uid });
        return s + extras(spec.extras, c, { y: 900, xs: [600, 1400], s: 0.85 });
      },
      fg: (c) => {
        const T = c?.T ?? c?.t ?? 0;
        let f = '';
        for (let i = 0; i < 3; i++) {
          const fx = ((T * (24 + i * 9) + i * 710) % (W + 800)) - 400;
          f += softFog(fx, 1015 + (i % 2) * 28, 440, 60, isNight(spec) ? '#708496' : '#dce6ea', isNight(spec) ? 0.24 : 0.34);
        }
        return f;
      },
    };
  },

  // 3. ভাঙা মাটির দেয়ালের ধ্বংসস্তূপ + ৫ ফুট গভীর অন্ধকার গর্ত + পোড়ামাটির ঢাকনা ও সবুজ-ধূসর পচা বাষ্প
  ruined_mud_pit: (spec) => {
    const fl = 965, sc = 1.42;
    return {
      floor: fl, sc, bw: W, indoor: false, hasPitFg: true, noClouds: true,
      slots: { left: 460, mid: 1380, right: 1580 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec), gid = uid('rmp');
        let s = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${nt ? '#141a20' : '#5f6a6c'}"/><stop offset="0.65" stop-color="${nt ? '#252c2b' : '#96a09c'}"/><stop offset="1" stop-color="${nt ? '#303431' : '#b7bdb6'}"/></linearGradient></defs>`;
        s += rect(-10, -10, W + 20, 680, `url(#${gid})`, { stroke: 'none' });
        // Distant misty bamboo grove silhouettes & soft treeline (eliminates flat cream gap)
        s += path('M 0 590 Q 420 520 920 570 T 1920 535 L 1920 680 L 0 680 Z', nt ? '#1a231e' : '#526253', { stroke: 'none', op: 0.78 });
        const pr = rng(97);
        for (let i = 0; i < 16; i++) {
          const bx = 610 + pr() * 710, sw = Math.sin(T * 1.15 + i * 0.7) * 5, lean = (pr() - 0.5) * 65;
          const bCol = nt ? '#1b281f' : ['#40543e', '#50644c', '#354834'][i % 3];
          s += path(`M ${bx.toFixed(1)} 660 Q ${(bx + lean * 0.4 + sw).toFixed(1)} 320 ${(bx + lean + sw * 1.3).toFixed(1)} -20`, 'none', { stroke: bCol, sw: 6 + (i % 3) * 3, op: 0.42 + (i % 3) * 0.1 });
          if (i % 2 === 0) {
            const lx = bx + lean * 0.65 + sw, ly = 90 + (i * 47) % 280;
            s += path(`M ${lx} ${ly} Q ${lx - 36} ${ly + 12} ${lx - 58} ${ly + 36} Q ${lx - 22} ${ly + 26} ${lx} ${ly} Z`, bCol, { stroke: 'none', op: 0.55 });
            s += path(`M ${lx} ${ly + 20} Q ${lx + 32} ${ly + 28} ${lx + 52} ${ly + 50} Q ${lx + 18} ${ly + 40} ${lx} ${ly + 20} Z`, bCol, { stroke: 'none', op: 0.48 });
          }
        }
        // Misty ground veil behind the pit ruins
        s += softFog(960, 560, 720, 90, nt ? '#42525c' : '#ced6d4', nt ? 0.25 : 0.34);
        // Low crumbling back foundation wall connecting left and right ruined walls
        const wallCol = nt ? '#3c3027' : '#7c624d', wallSh = nt ? '#2b221b' : '#634d3c', darkWall = nt ? '#29201a' : '#523e2f';
        s += path('M 640 660 L 660 612 L 820 622 L 950 598 L 1110 618 L 1280 596 L 1280 660 Z', wallSh, { sw: 2.2 });
        // Damp ruined mud walls (ভাঙা মাটির দেয়ালের ধ্বংসস্তূপ) with shaded base & exposed roof beams
        s += path(`M 0 680 L 0 280 L 140 285 L 220 355 L 310 340 L 420 430 L 540 420 L 660 540 L 740 680 Z`, wallCol, { sw: 2.8 });
        s += path(`M 0 680 L 0 540 L 680 580 L 740 680 Z`, wallSh, { stroke: 'none', op: 0.45 });
        s += path(`M 1220 680 L 1280 510 L 1410 470 L 1540 350 L 1660 365 L 1760 265 L 1920 275 L 1920 680 Z`, wallCol, { sw: 2.8 });
        s += path(`M 1220 680 L 1280 570 L 1920 530 L 1920 680 Z`, wallSh, { stroke: 'none', op: 0.45 });
        // Exposed broken dark wooden beams protruding from ruined mud walls
        s += path('M 118 332 L 245 316 L 248 330 L 120 348 Z M 1760 326 L 1640 308 L 1636 322 L 1758 342 Z', nt ? '#1f1611' : '#3d2a1e', { sw: 2 });
        // Horizontal weathering stripes & cracks on mud walls
        s += path('M 180 390 L 210 465 L 185 520 M 355 470 L 385 545 M 1560 410 L 1595 490 L 1575 560 M 1405 510 L 1385 590', 'none', { stroke: '#231b15', sw: 2, op: 0.65 });
        s += rect(-10, 650, W + 20, 440, nt ? '#26211d' : '#655444', { sw: 2.2 });
        // Scattered mud rubble bricks around the pit
        for (const [rx, ry, rw, rh] of [[320, 725, 48, 22], [385, 745, 38, 18], [1340, 735, 54, 24], [1425, 710, 40, 20], [1265, 760, 42, 18]]) {
          s += rect(rx, ry, rw, rh, darkWall, { sw: 2, rx: 4 });
        }
        // Dug-up damp earth mounds piled beside the pit (মেঝে খুঁড়ে পাশে রাখা মাটির স্তূপ)
        const soilBase = nt ? '#36291e' : '#634934', soilTop = nt ? '#473628' : '#7b5b42', soilDeep = nt ? '#241a12' : '#423022';
        // Left big mound of excavated soil
        s += ell(520, 885, 195, 32, 'rgba(10,8,6,0.28)', { stroke: 'none' });
        s += path('M 335 882 Q 395 790 475 765 Q 535 745 595 775 Q 660 812 700 882 Q 520 904 335 882 Z', soilBase, { sw: 2.6 });
        s += path('M 390 855 Q 460 772 545 776 Q 620 792 668 860 Q 530 840 390 855 Z', soilTop, { stroke: 'none', op: 0.72 });
        s += path('M 425 815 Q 490 795 555 812 M 455 842 Q 535 826 615 848', 'none', { stroke: soilDeep, sw: 2.2, op: 0.65 });
        // Right smaller mound of excavated soil
        s += ell(1395, 862, 150, 26, 'rgba(10,8,6,0.25)', { stroke: 'none' });
        s += path('M 1255 860 Q 1305 795 1375 782 Q 1445 778 1525 858 Q 1390 878 1255 860 Z', soilBase, { sw: 2.5 });
        s += path('M 1295 838 Q 1365 788 1445 802 Q 1485 818 1505 846 Q 1395 830 1295 838 Z', soilTop, { stroke: 'none', op: 0.68 });
        // Loose dirt clods around the mounds
        for (const [cx, cy, crx, cry] of [[318, 886, 15, 8], [352, 898, 12, 7], [685, 894, 16, 8], [722, 885, 11, 6], [1238, 868, 14, 7], [1518, 865, 15, 8]]) {
          s += ell(cx, cy, crx, cry, soilDeep, { sw: 1.8 });
        }
        // Deep hand-dug earthen excavation pit (মাটি খুঁড়ে করা কাঁচা গর্ত — rough dug rim & stepped earth walls)
        const showLid = !!(c?.envState?.lid ?? spec.lid);
        const rimOuter = nt ? '#2b2118' : '#57412f', wallMid = nt ? '#1e1711' : '#3d2d20';
        // Outer crumbly dug-earth rim
        s += path('M 642 830 Q 675 762 795 742 Q 940 726 1085 744 Q 1198 765 1236 828 Q 1205 896 1075 916 Q 940 932 790 914 Q 672 894 642 830 Z', rimOuter, { sw: 3 });
        // Stepped earthen inner wall & deep dark pit bottom
        s += path('M 672 832 Q 705 776 815 760 Q 940 746 1070 762 Q 1175 778 1208 832 Q 1175 888 1065 902 Q 940 916 808 900 Q 702 885 672 832 Z', wallMid, { sw: 2.2 });
        s += path('M 706 842 Q 742 794 835 782 Q 940 770 1052 784 Q 1142 796 1174 842 Q 1140 888 1045 896 Q 940 906 828 894 Q 738 884 706 842 Z', '#121513', { stroke: 'none' });
        s += ell(940, 868, 195, 36, '#090b0a', { stroke: 'none' });
        // Subtle dug-soil texture lines on inner pit slope
        s += path('M 725 812 Q 830 788 940 792 Q 1055 796 1155 815', 'none', { stroke: '#231b15', sw: 2, op: 0.7 });
        if (showLid) {
          // Thick terracotta/clay lid slid aside (পুরু পোড়ামাটির ঢাকনা — only after uncovering)
          const lidShift = 215 + Math.sin(T * 0.5) * 2;
          s += ell(940 + lidShift, 875, 162, 46, 'rgba(10,8,6,0.35)', { stroke: 'none' });
          s += path(`M ${940 + lidShift - 160} 852 A 160 44 0 0 1 ${940 + lidShift + 160} 852 L ${940 + lidShift + 160} 878 A 160 44 0 0 1 ${940 + lidShift - 160} 878 Z`, '#7a4228', { sw: 2.6 });
          s += ell(940 + lidShift, 852, 160, 44, '#9a5838', { sw: 2.6 });
          s += ell(940 + lidShift, 852, 108, 26, 'none', { stroke: '#63331e', sw: 2 });
          // Rising greenish-grey rotten vapor / smoke curling out of the pit (সবুজ-ধূসর বাষ্প)
          for (let i = 0; i < 8; i++) {
            const ph = ((T * 0.35 + i * 0.125) % 1);
            const vx = 830 + (i % 4) * 72 + Math.sin(T * 1.4 + i * 1.7) * 38;
            const vy = 840 - ph * 340;
            const rad = 36 + ph * 68;
            const op = Math.sin(Math.PI * ph) * (nt ? 0.34 : 0.40);
            s += softFog(vx, vy, rad * 1.25, rad * 0.72, i % 2 ? '#7b8f74' : '#9aa694', +op.toFixed(2));
          }
        }
        return s;
      },
      pitFg: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec);
        const st = c?.st ?? {};
        const pitBusy = !!(c?.envState?.inPit ?? spec.inPit) || Object.values(st).some(s => s?.vis && (s.zone === 'pit' || ((s.elev ?? 0) < -12 && s.x >= 635 && s.x <= 1245)));
        if (!pitBusy) return '';
        const rimFront = nt ? '#26201b' : '#655140', soilEdge = nt ? '#1e1711' : '#402e20';
        // Organic curved earthen pit bank blended smoothly into ground, occluding lower legs/waist inside the pit
        let f = path('M 520 1090 Q 590 875 685 846 Q 805 882 940 896 Q 1075 882 1195 846 Q 1290 875 1360 1090 Z', rimFront, { stroke: 'none' });
        f += path('M 642 832 Q 675 876 790 902 Q 940 924 1090 902 Q 1205 876 1236 832', 'none', { stroke: soilEdge, sw: 3.2, op: 0.78 });
        f += path('M 678 848 Q 810 882 940 896 Q 1070 882 1202 848', 'none', { stroke: nt ? '#3b2e23' : '#7b6149', sw: 2.2, op: 0.65 });
        // Flying dirt clods & dust puffs only when digging or explicit inPit
        if (spec.inPit || Object.values(st).some(s => s?.vis && s.zone === 'pit' && c?.beat?.do?.some(x => /^dig:/.test(x)))) {
          for (let i = 0; i < 6; i++) {
            const ph = ((T * 1.15 + i * 0.16) % 1);
            const dx = 820 + (i % 3) * 110 + (ph - 0.3) * (i % 2 ? 48 : -48);
            const dy = 855 - Math.sin(ph * Math.PI) * (35 + (i % 2) * 20);
            f += ell(dx, dy, 6 + (i % 3) * 2, 4, soilEdge, { stroke: 'none', op: +(Math.sin(ph * Math.PI) * 0.78).toFixed(2) });
          }
        }
        return f;
      },
    };
  },

  // 4. কাঠের পুরোনো পার্টিশন দেওয়া ঘর, খাটের ওপর মশারি, কোণে ঘন অন্ধকার + প্রাচীন কাঠের ফ্রেমের আয়না (কোণে দাগ ও ময়লা)
  old_partition_room_mirror: (spec) => {
    const fl = 995, sc = 1.46;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 740, mid: 1080, right: 1460 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec);
        let s = roomShell(W, nt ? '#2b2019' : '#6f5542', nt ? '#1e1611' : '#523d2e', nt ? '#211813' : '#4d3828', nt ? '#16100c' : '#38281c', 785);
        // Old wooden plank partition wall seams (কাঠের পুরোনো পার্টিশন)
        for (let x = 80; x < W; x += 84) {
          s += line(x, 0, x, 785, { stroke: '#231710', sw: 2.2, op: 0.6 });
          if ((x / 84) % 3 === 0) s += rect(x + 12, 120, 60, 420, '#3a291e', { stroke: 'none', op: 0.14 });
        }
        s += rect(1200, 0, 18, 785, nt ? '#1f1510' : '#3d2a1e', { sw: 2.2 }); // thick partition post
        L.ANCHOR.add('pillar', { id: 'partition_post', x: 1209, w: 18, top: 0, bottom: 785, y: 785 });
        // Wooden bed (খাট) on left with draped translucent mosquito net (মশারি)
        L.ANCHOR.add('bed', { id: 'bed', x: 380, pillowX: 210, left: 132, right: 628, y: 650, floorY: 795, w: 496, h: 62 });
        L.ANCHOR.add('seat', { type: 'bed', x: 460, y: 795, h: 110 });
        s += rect(120, 560, 520, 235, '#4c3222', { sw: 2.8, rx: 4 });
        s += rect(108, 495, 24, 305, '#3b2619', { sw: 2.6 }) + rect(628, 495, 24, 305, '#3b2619', { sw: 2.6 });
        s += rect(132, 650, 496, 62, '#c8c2b4', { sw: 2, rx: 8 }); // mattress
        s += rect(150, 616, 120, 42, '#ded9ce', { sw: 1.8, rx: 12 }); // pillow
        // Mosquito net draped from ceiling hooks
        s += line(126, 110, 126, 260, { stroke: '#8c7e70', sw: 2 }) + line(634, 110, 634, 260, { stroke: '#8c7e70', sw: 2 });
        s += path(`M 120 260 L 640 260 L 656 715 L 106 715 Z`, '#eef1f0', { sw: 1.8, op: nt ? 0.24 : 0.38 });
        s += path(`M 120 260 Q 380 282 640 260`, 'none', { stroke: '#d6dbd9', sw: 3, op: 0.5 });
        for (let mx = 190; mx < 620; mx += 75) s += line(mx, 265, mx + (mx > 380 ? 8 : -8), 710, { stroke: '#d4dad8', sw: 1.4, op: 0.32 });
        // Ancient wooden-framed mirror on right veranda/partition wall (twist prop!)
        const mx = 1480, my = 215, mw = 240, mh = 370;
        s += rect(mx - 24, my - 24, mw + 48, mh + 48, '#3d281b', { sw: 3.4, rx: 10 });
        s += rect(mx - 10, my - 10, mw + 20, mh + 20, '#5a3c28', { sw: 2, rx: 6 });
        s += rect(mx, my, mw, mh, nt ? '#3c4a4c' : '#8ea2a4', { sw: 2.2, rx: 4 });
        // Diagonal subtle mirror sheen
        s += `<polygon points="${mx + 22},${my} ${mx + 78},${my} ${mx + 24},${my + mh} ${mx},${my + mh}" fill="#e6f0ee" opacity="0.16"/>`;
        // Aged stains & dirt smudges at mirror corners (কোণে হালকা দাগ ও ময়লা)
        s += ell(mx + 28, my + 32, 34, 28, '#2b241c', { stroke: 'none', op: 0.38 });
        s += ell(mx + mw - 24, my + mh - 30, 42, 34, '#241e18', { stroke: 'none', op: 0.42 });
        s += ell(mx + 34, my + mh - 24, 30, 22, '#2d261e', { stroke: 'none', op: 0.34 });
        s += path(`M ${mx + mw - 55} ${my + 18} L ${mx + mw - 24} ${my + 68} L ${mx + mw - 38} ${my + 92}`, 'none', { stroke: '#1d1c1b', sw: 1.5, op: 0.4 });
        // Smooth feathered corner vignettes (no hard rectangular side strips)
        const shId = uid('ops');
        s += `<defs><radialGradient id="${shId}L" cx="50%" cy="46%" r="68%"><stop offset="0.45" stop-color="#050404" stop-opacity="0"/><stop offset="1" stop-color="#050404" stop-opacity="${nt ? 0.68 : 0.42}"/></radialGradient></defs>`;
        s += rect(0, 0, W, H, `url(#${shId}L)`, { stroke: 'none' });
        // Subtle dim bulb / flicker overhead
        const flk = 0.88 + 0.12 * Math.sin(T * 7.3);
        s += line(960, 0, 960, 120, { stroke: '#221c18', sw: 3 }) + softGlow(960, 134, 150, '#ffd478', +(0.48 * flk).toFixed(2), { core: '#fff7cc', mid: '#e89038' }) + circ(960, 134, 12, '#f8e3a0', { sw: 1.8, op: flk });
        if (nt) LT.lamp(960, 134, 480, '#ffd485', 0.42 * flk);
        return s;
      },
    };
  },

  // 5. কাঠের আলমারি ভর্তি পুরোনো বই ও কাগজের স্তূপ, সকালের তির্যক আলোয় ধুলোকণা ভাসছে, পুরোনো কাঠের টেবিল
  old_archive_study: (spec) => {
    const fl = 995, sc = 1.46;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 740, mid: 1080, right: 1460 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec);
        let s = roomShell(W, nt ? '#2b241d' : '#c9b796', nt ? '#1e1914' : '#aa9470', nt ? '#2e2219' : '#6e5238', nt ? '#1e1510' : '#523c28', 785);
        // Wooden almirah/bookshelf packed with old books & paper stacks (কাঠের আলমারি ভর্তি পুরোনো বই)
        s += rect(110, 140, 480, 645, '#4a3121', { sw: 3.2, rx: 6 });
        const bkCols = ['#7c352d', '#3e5440', '#584433', '#2e4359', '#9c7d48', '#6b3b4e'];
        const r = rng(19);
        for (let sh = 0; sh < 5; sh++) {
          const sy = 245 + sh * 104;
          s += rect(130, sy, 440, 14, '#362216', { sw: 2 });
          let bx = 138;
          while (bx < 548) {
            const bw = 18 + Math.floor(r() * 14), bh = 62 + Math.floor(r() * 24);
            if (r() < 0.16 && bx + 64 < 556) {
              // Stacked yellowed papers
              s += rect(bx, sy - 22, 58, 22, '#e3d3ae', { sw: 1.4 }) + rect(bx + 4, sy - 38, 52, 16, '#d8c59b', { sw: 1.4 });
              bx += 66;
            } else {
              s += rect(bx, sy - bh, bw, bh, bkCols[Math.floor(r() * bkCols.length)], { sw: 1.5, rx: 2 });
              bx += bw + 3;
            }
          }
        }
        // Grilled window letting in slanted morning sunbeams (জানালার গ্রিল দিয়ে সকালের তির্যক আলো)
        s += rect(1290, 130, 380, 320, nt ? '#1e283b' : '#f4e6b8', { sw: 4 });
        for (let gx = 1340; gx < 1660; gx += 58) s += line(gx, 130, gx, 450, { stroke: '#2c2824', sw: 6 });
        for (let gy = 210; gy < 430; gy += 80) s += line(1290, gy, 1670, gy, { stroke: '#2c2824', sw: 5 });
        s += rect(1278, 446, 404, 24, '#5a3d2a', { sw: 2.6 });
        // Old wooden study table with scattered papers & stack of dusty books
        s += rect(760, 625, 520, 26, '#5c3c28', { sw: 2.8, rx: 4 });
        s += rect(790, 651, 28, 138, '#462d1e', { sw: 2.4 }) + rect(1222, 651, 28, 138, '#462d1e', { sw: 2.4 });
        s += rect(810, 608, 76, 17, '#e2d2ad', { sw: 1.6 }) + rect(816, 594, 68, 14, '#d3bf94', { sw: 1.6 });
        s += rect(1090, 578, 92, 47, '#6b352d', { sw: 1.8 }) + rect(1098, 558, 78, 20, '#3a5440', { sw: 1.8 });
        // Slanted golden sunbeam shafts from window across room
        if (!nt) {
          s += `<polygon points="1290,130 1670,130 1080,1080 560,1080" fill="#fff1bd" opacity="0.20"/>`;
          s += `<polygon points="1360,130 1560,130 980,1080 720,1080" fill="#ffe694" opacity="0.14"/>`;
          // Floating dust motes animated inside the sunbeam
          for (let i = 0; i < 22; i++) {
            const dx = 760 + ((i * 83 + Math.sin(T * 0.7 + i) * 28) % 820);
            const dy = 180 + ((i * 61 + T * (12 + (i % 5) * 4)) % 720);
            const rad = 2 + (i % 3) * 1.3;
            s += circ(dx, dy, rad, '#fff8d6', { stroke: 'none', op: +(0.32 + 0.25 * Math.sin(T * 2 + i)).toFixed(2) });
          }
        }
        return s;
      },
    };
  },

  // 6. সম্পূর্ণ সেপিয়া ও গাঢ় লালচে টোন, মাটিতে আঁকা রহস্যময় যন্ত্র-মণ্ডল, চার কোণে মাটির প্রদীপের শিখা, ধোঁয়া ও রক্তের ছিটা
  ritual_mud_chamber: (spec) => {
    const fl = 995, sc = 1.46;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: { left: 540, mid: 960, right: 1380 },
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, gid = uid('rmc');
        let s = `<defs><radialGradient id="${gid}" cx="50%" cy="62%" r="65%"><stop offset="0" stop-color="#6e3627"/><stop offset="0.58" stop-color="#3c1b16"/><stop offset="1" stop-color="#1a0907"/></radialGradient></defs>`;
        // Deep sepia & crimson mud chamber shell
        s += rect(-10, -10, W + 20, 725, `url(#${gid})`, { stroke: 'none' });
        s += rect(-10, 715, W + 20, 380, '#2e1612', { sw: 2.6 });
        // Mud wall cracks & dark hand-drawn scratches
        s += path('M 240 160 L 265 260 L 245 340 M 1620 200 L 1595 310 L 1630 410 M 820 120 L 840 200', 'none', { stroke: '#1b0907', sw: 2.5, op: 0.72 });
        // Mysterious geometric Yantra / Mandala drawn on mud floor (রহস্যময় যন্ত্র-মণ্ডল)
        const mx = 960, my = 865;
        s += ell(mx, my, 360, 108, 'none', { stroke: '#d89b6e', sw: 3.6, op: 0.72 });
        s += ell(mx, my, 295, 88, 'none', { stroke: '#b83c2e', sw: 2.6, op: 0.75 });
        s += ell(mx, my, 175, 52, 'none', { stroke: '#e2b587', sw: 2.2, op: 0.72 });
        // Interlocking sacred triangles inside ellipse perspective
        s += path(`M ${mx} ${my - 86} L ${mx - 245} ${my + 52} L ${mx + 245} ${my + 52} Z`, 'none', { stroke: '#e6b888', sw: 2.8, op: 0.8 });
        s += path(`M ${mx} ${my + 86} L ${mx - 245} ${my - 52} L ${mx + 245} ${my - 52} Z`, 'none', { stroke: '#c94a38', sw: 2.8, op: 0.8 });
        s += circ(mx, my, 16, '#c23026', { stroke: '#e6b888', sw: 2 });
        // Subtle crimson blood splatters (রক্তের ছিটা) near ritual circle & corners
        for (const [bx, by, rx, ry] of [[680, 915, 28, 9], [1220, 895, 34, 11], [760, 845, 14, 5], [1145, 938, 22, 8], [520, 870, 18, 6], [1390, 920, 24, 7], [910, 965, 16, 5]]) {
          s += ell(bx, by, rx, ry, '#7a1111', { stroke: 'none', op: 0.72 });
        }
        // Four corner clay oil lamps (মাটির প্রদীপ) with flickering warm flames
        const lamps = [[360, 775], [1560, 775], [460, 965], [1460, 965]];
        lamps.forEach(([lx, ly], i) => {
          const flk = 0.84 + 0.16 * Math.sin(T * (12 + i * 2.1) + i);
          const fh = 26 + 8 * Math.sin(T * 15 + i * 1.4);
          s += path(`M ${lx - 26} ${ly} Q ${lx} ${ly + 24} ${lx + 26} ${ly} L ${lx + 18} ${ly - 4} L ${lx - 18} ${ly - 4} Z`, '#8a4a2d', { sw: 2 });
          s += path(`M ${lx} ${ly - 4} Q ${lx - 12} ${ly - fh * 0.55} ${lx} ${ly - fh} Q ${lx + 12} ${ly - fh * 0.55} ${lx} ${ly - 4} Z`, '#ffaa44', { stroke: 'none', op: flk });
          s += ell(lx, ly - fh * 0.35, 5, 9, '#fff0b3', { stroke: 'none', op: flk });
          s += softGlow(lx, ly - 14, 175, '#ff8e38', +(0.54 * flk).toFixed(2), { core: '#fff2b3', mid: '#c43a18' });
          LT.lamp(lx, ly - 20, 260, '#ff8e47', 0.42 * flk);
        });
        // Drifting eerie incense / ritual smoke (soft radial wisps)
        for (let i = 0; i < 7; i++) {
          const ph = ((T * 0.28 + i * 0.14) % 1);
          const sx = mx + (i - 3) * 145 + Math.sin(T * 1.1 + i * 1.9) * 44;
          const sy = 920 - ph * 560;
          s += softFog(sx, sy, 92 + ph * 115, 38 + ph * 46, '#9c7868', +(Math.sin(Math.PI * ph) * 0.28).toFixed(2));
        }
        return s;
      },
    };
  },

  // 7. কুয়াশাচ্ছন্ন ভোরে বাঁশঝাড় ও শতবর্ষী বটগাছের ছায়ায় পুরোনো মাটির বাড়ি (3840px প্রশস্ত ড্রোন-প্যান প্যানোরামা)
  dawn_banyan_mud_house: (spec) => {
    const bw = 3840, fl = 985, sc = 1.44;
    return {
      floor: fl, sc, bw, indoor: false, walk: true, noClouds: true,
      slots: [1900, 2240, 1560, 2580],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec), gid = uid('dbm');
        let s = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${nt ? '#141d29' : '#5e748a'}"/><stop offset="0.52" stop-color="${nt ? '#233142' : '#9eb3c2'}"/><stop offset="1" stop-color="${nt ? '#324254' : '#e6cfc0'}"/></linearGradient></defs>`;
        s += rect(-10, -10, bw + 20, 740, `url(#${gid})`, { stroke: 'none' });
        // Soft dawn sun glow peeking through morning mist on the left horizon
        if (!nt) s += softGlow(540, 470, 380, '#ffdfb3', 0.48, { core: '#fff5de', mid: '#e8b98a' });
        // Distant misty treeline silhouette with gentle parallax
        const farHills = path('M -60 590 Q 420 500 940 565 T 1980 520 T 3020 560 T 3900 515 L 3900 760 L -60 760 Z', nt ? '#1b262c' : '#6f8580', { stroke: 'none', op: 0.52 });
        s += midParallax(farHills, { bw }, c, 0.14);
        // Dense multi-layered Bamboo Grove (left x: 40..1380 & right edge x: 3220..3810)
        const r = rng(107);
        const drawBamboo = (x0, x1, count) => {
          for (let i = 0; i < count; i++) {
            const bx = x0 + r() * (x1 - x0), w = 10 + r() * 11, sway = Math.sin(T * 1.05 + i * 0.65) * 5;
            const cl = nt ? ['#1b2c21', '#223628', '#16241b'][i % 3] : ['#4c6748', '#3c543b', '#5d7a55'][i % 3];
            s += path(`M ${bx} 755 Q ${bx + sway * 0.4} 380 ${bx + sway} -10 L ${bx + w + sway} -10 Q ${bx + w + sway * 0.4} 380 ${bx + w} 755 Z`, cl, { sw: 1.4, op: i % 3 === 0 ? 0.62 : 0.9 });
            for (let y = 75; y < 720; y += 88) s += line(bx + sway * (1 - y / 755), y, bx + w + sway * (1 - y / 755), y, { stroke: '#232e22', sw: 1.3, op: 0.45 });
            if (i % 2 === 0) {
              const lx = bx + sway * 0.7, ly = 140 + (i * 67) % 340;
              s += path(`M ${lx} ${ly} Q ${lx - 32} ${ly + 12} ${lx - 50} ${ly + 32} Q ${lx - 20} ${ly + 24} ${lx} ${ly} Z`, cl, { stroke: 'none', op: 0.78 });
            }
          }
        };
        drawBamboo(30, 1360, 28);
        drawBamboo(3240, 3810, 14);
        // Atmospheric dawn mist veil
        s += rect(-10, 410, bw + 20, 330, nt ? '#344454' : '#dce4e8', { stroke: 'none', op: 0.22 });
        // Damp earthen courtyard & winding morning path
        s += rect(-10, 720, bw + 20, 370, nt ? '#222620' : '#656c54', { sw: 2.2 });
        s += path('M -20 905 Q 920 820 1920 875 Q 2820 925 3860 855 L 3860 1090 L -20 1090 Z', nt ? '#2e2923' : '#9c8666', { sw: 2, op: 0.88 });
        // Giant Centuries-Old Banyan Tree (x: 1520..2550) casting shade over the old mud house
        const trCol = nt ? '#1e1915' : '#40342b', lfCol = nt ? '#18281d' : '#2f4c32';
        s += path('M 1640 745 Q 1690 520 1670 280 Q 1650 130 1520 30 L 2040 30 Q 1940 160 1920 340 Q 1900 540 1980 745 Z', trCol, { sw: 2.8 });
        s += path('M 1890 270 Q 2220 230 2580 190 Q 2280 160 1890 150 Z', trCol, { sw: 2.2 });
        s += path('M 1680 260 Q 1400 225 1120 195 Q 1380 160 1690 155 Z', trCol, { sw: 2.2 });
        const canopy2 = (cx, cy, rx, ry, col, op = 0.96, seed = 1) => {
          const pts = []; const n = 14;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2, j = 0.88 + ((Math.sin(i * 3.7 + seed * 2.1) * 0.5 + 0.5) * 0.22);
            pts.push([cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j]);
          }
          let d = `M ${((pts[0][0] + pts[n - 1][0]) / 2).toFixed(1)} ${((pts[0][1] + pts[n - 1][1]) / 2).toFixed(1)}`;
          for (let i = 0; i < n; i++) {
            const p = pts[i], q = pts[(i + 1) % n];
            d += ` Q ${p[0].toFixed(1)} ${p[1].toFixed(1)} ${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`;
          }
          return path(d + ' Z', col, { stroke: 'none', op });
        };
        const lfHi2 = nt ? '#243a2b' : '#436443', lfDeep2 = nt ? '#142118' : '#233b27';
        for (const [cx, cy, rx, ry, sd] of [[1260, 140, 285, 102, 2], [1560, 95, 355, 128, 5], [1880, 75, 385, 138, 8], [2240, 105, 365, 132, 11], [2560, 150, 295, 108, 14]]) {
          s += canopy2(cx, cy + 12, rx, ry, lfDeep2, 0.96, sd);
          s += canopy2(cx, cy, rx * 0.94, ry * 0.9, lfCol, 0.95, sd + 4);
          s += canopy2(cx - 22, cy - 18, rx * 0.72, ry * 0.56, lfHi2, 0.52, sd + 9);
        }
        // Swaying aerial banyan roots (ঝুরি)
        for (let i = 0; i < 16; i++) {
          const rx = 1240 + i * 86 + (i % 3) * 12, len = 240 + ((i * 71) % 230), sw = Math.sin(T * 1.35 + i * 0.85) * 7.5;
          s += path(`M ${rx} 145 Q ${rx + sw * 0.5} ${145 + len * 0.5} ${rx + sw} ${145 + len}`, 'none', { stroke: nt ? '#2b231d' : '#4c3e33', sw: 2.4 + (i % 3), op: 0.84 });
        }
        // Old Traditional Mud House (পুরোনো মাটির বাড়ি) nestled under banyan shade (x: 2080..3080)
        const hx = 2120, hy = 740;
        // Mud plinth (উঁচু মাটির দাওয়া)
        s += rect(hx - 40, hy - 36, 980, 44, nt ? '#362c24' : '#856b52', { sw: 2.4, rx: 3 });
        // Weathered mud walls & shaded veranda recess
        s += rect(hx, hy - 310, 900, 274, nt ? '#473a2f' : '#b89a74', { sw: 2.8 });
        s += rect(hx + 30, hy - 290, 280, 254, nt ? '#2d241d' : '#8c7051', { sw: 2.2 });
        // Subtle wall cracks & damp base weathering
        s += path(`M ${hx + 460} ${hy - 220} L ${hx + 478} ${hy - 170} L ${hx + 466} ${hy - 125}`, 'none', { stroke: nt ? '#261e18' : '#735a40', sw: 1.8, op: 0.7 });
        s += rect(hx, hy - 80, 900, 44, nt ? '#322921' : '#786248', { stroke: 'none', op: 0.48 });
        // Pitched thatched chala roof (খড়ের চাল)
        s += path(`M ${hx - 80} ${hy - 300} L ${hx + 160} ${hy - 470} L ${hx + 760} ${hy - 470} L ${hx + 980} ${hy - 300} Z`, nt ? '#382f22' : '#967c4e', { sw: 3 });
        s += path(`M ${hx + 160} ${hy - 470} L ${hx + 760} ${hy - 470}`, 'none', { stroke: nt ? '#241e15' : '#634f2e', sw: 5 });
        for (let tx = hx - 20; tx <= hx + 900; tx += 55) s += line(tx, hy - 305, tx + 20, hy - 445, { stroke: nt ? '#2a2319' : '#705a35', sw: 1.5, op: 0.42 });
        // Wooden veranda pillars, old carved wooden door & small shuttered window
        for (const px of [hx + 12, hx + 295, hx + 595, hx + 876]) {
          L.ANCHOR.add('pillar', { id: `veranda_pillar_${px}`, x: px + 9, w: 18, top: hy - 304, bottom: hy - 36, y: hy - 36 });
          s += rect(px, hy - 304, 18, 268, nt ? '#261b14' : '#573d2b', { sw: 2 });
        }
        const doorOpen = !!(c?.envState?.doorOpen ?? spec.doorOpen);
        L.ANCHOR.add('door', { x: hx + 439, y: hy - 36, w: 118, h: 199, col: '#63442e', leaves: 1 });
        s += rect(hx + 380, hy - 235, 118, 199, nt ? '#2b1e16' : '#63442e', { sw: 2.6 });
        if (doorOpen) {
          // Open dark doorway revealing pitch-black interior + ajar wooden door leaf
          s += rect(hx + 394, hy - 218, 90, 174, '#0c0908', { sw: 1.8 });
          s += path(`M ${hx + 394} ${hy - 218} L ${hx + 362} ${hy - 208} L ${hx + 362} ${hy - 36} L ${hx + 394} ${hy - 44} Z`, nt ? '#221711' : '#573a27', { sw: 2.2 });
        } else {
          s += rect(hx + 394, hy - 218, 90, 174, nt ? '#201610' : '#4d3423', { sw: 1.8 });
          s += circ(hx + 476, hy - 132, 4.5, '#c4a86b', { stroke: 'none' });
        }
        L.ANCHOR.add('window', { x: hx + 721, y: hy - 169, left: hx + 665, right: hx + 777, top: hy - 215, bottom: hy - 123, w: 112, h: 92 });
        s += rect(hx + 665, hy - 215, 112, 92, nt ? '#1e1612' : '#4a3324', { sw: 2.4 });
        s += line(hx + 702, hy - 215, hx + 702, hy - 123, { stroke: '#2c1e15', sw: 2.2 }) + line(hx + 740, hy - 215, hx + 740, hy - 123, { stroke: '#2c1e15', sw: 2.2 });
        // Clay water pitcher (কলসি) on the mud plinth
        s += ell(hx + 56, hy - 54, 18, 22, nt ? '#4d2b1e' : '#a85b3a', { sw: 2 }) + ell(hx + 56, hy - 76, 9, 4, nt ? '#381e15' : '#804128', { sw: 1.8 });
        // Swaying warm hurricane lantern on the veranda pillar (toggleable via envState.lantern / lamp_off)
        const sw = Math.sin(T * 1.7) * 6.5, flick = 0.86 + 0.14 * Math.sin(T * 13);
        const lanternOn = (c?.envState?.lantern ?? spec.lantern ?? true) !== false;
        const lx = hx + 324, ly = hy - 245;
        const lan = line(0, 0, 0, 26, { stroke: '#1e1b18', sw: 3 }) +
          (lanternOn
            ? rect(-12, 26, 24, 34, '#ffd47e', { sw: 2, rx: 7, op: flick }) +
              ell(0, 43, 6, 10, '#fff4bf', { stroke: 'none', op: flick }) +
              softGlow(0, 43, 190, '#ffaa44', +(0.54 * flick).toFixed(2), { core: '#fff5c2', mid: '#e86a1f' })
            : rect(-12, 26, 24, 34, '#4a4f52', { sw: 2, rx: 7, op: 0.45 }));
        s += g(lan, `translate(${lx} ${ly}) rotate(${sw.toFixed(1)})`);
        if (lanternOn) LT.lamp(lx, ly + 43, 300, '#ffba52', 0.44 * flick);
        // Drifting low morning fog across the 3840px panorama (dynamically scaled by envState.fog)
        const fRaw = c?.envState?.fog ?? spec.fog;
        const fogMul = fRaw === false || fRaw === 'none' || fRaw === 0 ? 0 : fRaw === 'light' || fRaw === 'low' ? 0.55 : fRaw === 'heavy' || fRaw === 'thick' ? 1.65 : typeof fRaw === 'number' ? Math.max(0, Math.min(2.2, fRaw)) : 1;
        if (fogMul > 0) for (let i = 0; i < 6; i++) {
          const fx = ((T * (16 + i * 6) + i * 640) % (bw + 800)) - 400;
          s += softFog(fx, 685 + (i % 3) * 46, 480, 52 + (i % 2) * 14, nt ? '#647686' : '#e6ecee', +Math.min(0.85, (nt ? 0.2 : 0.34) * fogMul).toFixed(2));
        }
        return s + extras(spec.extras, c, { y: 865, xs: [1520, 2480], s: 0.9 });
      },
      fg: (c) => {
        let f = '';
        const r = rng(131);
        for (let i = 0; i < 36; i++) {
          const x = 80 + r() * (bw - 160), y = 995 + r() * 75, ang = (r() - 0.5) * 55;
          f += g(path('M -22 0 Q 0 -6 22 0 Q 0 6 -22 0 Z', i % 2 ? '#8c7548' : '#705c36', { sw: 1.3 }), `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)})`);
        }
        return f;
      },
    };
  },

  // 8. পরিত্যক্ত জমিদারবাড়ি (3840px প্যানোরামা)
  abandoned_zamindar_palace_pan: (spec) => {
    const bw = 3840, fl = 985, sc = 1.44;
    return {
      floor: fl, sc, bw, indoor: false, walk: true,
      slots: [1900, 2240, 1560, 2580],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec);
        let s = sky(nt ? 'night' : (spec.time || 'dusk'), bw, 680);
        if (nt) s += softGlow(620, 150, 210, '#b5cce6', 0.42, { core: '#f4f8ff', mid: '#637ea3' }) + circ(620, 150, 44, '#e8e4d4', { stroke: 'none', op: 0.9 });
        s += path('M -40 620 Q 640 530 1440 590 T 2880 560 T 3900 600 L 3900 740 L -40 740 Z', nt ? '#1a241e' : '#4a5a48', { stroke: 'none', op: 0.72 });
        s += ground(690, nt ? '#222820' : '#586248', nt ? '#171c16' : '#424a36', bw);
        // Left: Broken mossy lion-gate & jungle
        const wallCol = nt ? '#3c3934' : '#8a8274', moss = nt ? '#213522' : '#476640';
        s += rect(120, 460, 110, 280, wallCol, { sw: 2.6 }) + rect(480, 460, 110, 280, wallCol, { sw: 2.6 });
        s += path('M 110 460 L 240 460 L 220 420 L 130 420 Z M 470 460 L 600 460 L 580 420 L 490 420 Z', nt ? '#2d2b27' : '#6e6659', { sw: 2.2 });
        s += rect(590, 560, 560, 180, wallCol, { sw: 2.4 }) + ell(350, 600, 180, 18, '#282522', { stroke: 'none', op: 0.4 });
        for (const [mx, my, rx, ry] of [[165, 580, 35, 16], [520, 520, 30, 18], [740, 640, 75, 22], [960, 610, 65, 20]]) s += ell(mx, my, rx, ry, moss, { stroke: 'none', op: 0.72 });
        // Center: Crumbling Zamindar Mansion with colonnade arches & banyan roots
        const mx = 1320, my = 740, palCol = nt ? '#494037' : '#a8967c', darkArch = nt ? '#1b1815' : '#3a322a';
        s += rect(mx, my - 390, 1180, 390, palCol, { sw: 3 });
        s += rect(mx - 30, my - 420, 1240, 36, nt ? '#332d26' : '#7d6e58', { sw: 2.6 });
        s += path(`M ${mx + 390} ${my - 420} L ${mx + 590} ${my - 535} L ${mx + 790} ${my - 420} Z`, nt ? '#3a332b' : '#8f7d64', { sw: 2.8 });
        for (let i = 0; i < 6; i++) {
          const ax = mx + 70 + i * 185;
          s += path(`M ${ax} ${my} L ${ax} ${my - 230} Q ${ax + 65} ${my - 295} ${ax + 130} ${my - 230} L ${ax + 130} ${my} Z`, darkArch, { sw: 2.4 });
          s += rect(ax + 15, my - 365, 100, 65, darkArch, { sw: 2 });
        }
        // Overgrown banyan foliage & roots creeping down mansion wall (natural scalloped clusters)
        s += L.tree(mx + 220, my - 350, 1.15, { variant: 'banyan', color: nt ? '#18261c' : '#2f4830', shadow: false, aerial: false, seed: 44 });
        for (let i = 0; i < 8; i++) {
          const rx = mx + 90 + i * 52, sw = Math.sin(T * 1.2 + i) * 5;
          s += path(`M ${rx} ${my - 410} Q ${rx + sw} ${my - 230} ${rx + sw * 0.5} ${my - 40}`, 'none', { stroke: nt ? '#2b241d' : '#4a3d31', sw: 3, op: 0.85 });
        }
        // Right: Dark misty pond ghat & cracked stone steps
        s += path('M 2780 730 L 3860 730 L 3860 1000 L 2700 1000 Z', nt ? '#141e26' : '#3a5566', { sw: 2.2 });
        for (let st = 0; st < 5; st++) s += rect(2780 + st * 28, 725 + st * 26, 260 - st * 18, 22, wallCol, { sw: 2 });
        for (let i = 0; i < 5; i++) {
          const fx = ((T * (14 + i * 5) + i * 740) % (bw + 800)) - 400;
          s += softFog(fx, 705 + (i % 3) * 48, 460, 50, nt ? '#5e7080' : '#dce4e8', nt ? 0.2 : 0.32);
        }
        return s + extras(spec.extras, c, { y: 870, xs: [1580, 2420], s: 0.9 });
      },
    };
  },

  // 9. মাঝরাতের কুয়াশাচ্ছন্ন নদী, নিঃসঙ্গ নৌকা, কাশবন ও পোড়ো খেয়াঘাট (3840px প্যানোরামা)
  midnight_river_fog_ghat: (spec) => {
    const bw = 3840, fl = 985, sc = 1.44;
    return {
      floor: fl, sc, bw, indoor: false, walk: true,
      slots: [2540, 2860, 2220, 3180],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0;
        let s = sky('night', bw, 560);
        s += softGlow(880, 145, 220, '#a8c2e0', 0.44, { core: '#f2f6ff', mid: '#5f7da6' }) + circ(880, 145, 45, '#e8e4d4', { stroke: 'none', op: 0.92 });
        // Left & Center: Wide misty night river
        s += rect(-20, 550, bw + 40, 310, '#182534', { stroke: 'none' });
        for (let i = 0; i < 16; i++) s += line(120 + i * 220 + Math.sin(T * 1.4 + i) * 18, 600 + (i % 4) * 45, 240 + i * 220, 600 + (i % 4) * 45, { stroke: '#4c6882', sw: 2, op: 0.4 });
        // Lone boat with flickering hurricane lantern on left-center river
        const bx = 760 + Math.sin(T * 0.7) * 18, by = 675 + Math.sin(T * 1.6) * 5, flk = 0.85 + 0.15 * Math.sin(T * 14);
        s += g(path('M -120 0 Q 0 38 120 0 L 90 22 L -90 22 Z', '#3b281d', { sw: 2.4 }) + rect(-35, -36, 70, 36, '#523828', { sw: 2, rx: 8 }) + line(45, 0, 45, -42, { stroke: '#261b14', sw: 3 }) + rect(39, -32, 12, 16, '#ffd275', { sw: 1.5, op: flk }) + softGlow(45, -24, 150, '#ffaa44', +(0.52 * flk).toFixed(2), { core: '#fff5c2', mid: '#e86a1f' }), `translate(${bx.toFixed(1)} ${by.toFixed(1)})`);
        LT.lamp(bx + 45, by - 24, 240, '#ffba52', 0.4 * flk);
        // Center: Swaying white-grey kashful reeds & rickety bamboo footbridge
        s += path('M 1400 840 Q 2500 760 3860 790 L 3860 1090 L 1300 1090 Z', '#222a24', { sw: 2.4 });
        for (let i = 0; i < 28; i++) {
          const kx = 1480 + i * 42, sw = Math.sin(T * 1.8 + i * 0.5) * 9;
          s += path(`M ${kx} 830 Q ${kx + sw * 0.5} 740 ${kx + sw} 670`, 'none', { stroke: '#3a4a3a', sw: 2.5 });
          s += ell(kx + sw, 665, 6, 18, '#b8c0c8', { stroke: 'none', op: 0.72 });
        }
        // Bamboo bridge & weathered ferry ghat on the right
        for (let i = 0; i < 7; i++) s += rect(1820 + i * 110, 740, 14, 150, '#4f3a28', { sw: 2 });
        s += rect(1780, 745, 720, 14, '#6b5038', { sw: 2.2 }) + rect(1780, 795, 720, 12, '#5c432e', { sw: 2 });
        // Right: Banyan tree & wooden ghat shed
        s += rect(3080, 580, 360, 190, '#30261e', { sw: 2.6 }) + path('M 3040 580 L 3260 480 L 3480 580 Z', '#261e17', { sw: 2.8 });
        s += ell(3520, 290, 260, 110, '#18241c', { sw: 2 }) + rect(3480, 360, 70, 410, '#261d17', { sw: 2.4 });
        for (let i = 0; i < 6; i++) {
          const fx = ((T * (18 + i * 5) + i * 640) % (bw + 800)) - 400;
          s += softFog(fx, 690 + (i % 3) * 52, 490, 54, '#6a7c8c', 0.28);
        }
        return s + extras(spec.extras, c, { y: 885, xs: [2520, 2960], s: 0.9 });
      },
    };
  },

  // 10. কুয়াশাঢাকা চা বাগান ও পুরোনো কাঠের ডাকবাংলো (3840px প্যানোরামা)
  haunted_tea_estate_bungalow: (spec) => {
    const bw = 3840, fl = 985, sc = 1.44;
    return {
      floor: fl, sc, bw, indoor: false, walk: true,
      slots: [1900, 2240, 1560, 2580],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec);
        let s = sky(nt ? 'night' : (spec.time || 'dawn'), bw, 640);
        // Layered tea-garden hills across left & center
        s += path('M -20 620 Q 520 380 1120 520 T 2260 460 T 3300 540 L 3880 480 L 3880 760 L -20 760 Z', nt ? '#1b2c20' : '#4a7042', { sw: 2.2 });
        s += path('M -20 700 Q 480 510 1040 620 T 2120 580 T 3200 660 L 3880 620 L 3880 860 L -20 860 Z', nt ? '#15241a' : '#3a5c34', { sw: 2.4 });
        // Tea bush rows
        for (let row = 0; row < 4; row++) {
          for (let bx = 40; bx < 2200; bx += 130) {
            s += ell(bx + row * 35, 620 + row * 48, 62, 26, nt ? '#1d3322' : '#4d7a3f', { sw: 1.6 });
          }
        }
        s += ground(740, nt ? '#222a20' : '#526b3c', nt ? '#192017' : '#40562e', bw);
        s += path('M -20 900 Q 1200 820 2400 870 T 3880 840 L 3880 1090 L -20 1090 Z', nt ? '#2c2620' : '#968060', { sw: 2.2 });
        // Center shade trees
        for (const tx of [1460, 1840, 2220]) s += L.tree(tx, 760, 1.25, { variant: 'broad', color: nt ? '#19291d' : '#355436', trunkColor: nt ? '#261e17' : '#4d3a2c', sway: Math.sin(T * 1.3 + tx * 0.01) * 1.3, seed: tx });
        // Right: Old wooden colonial dak-bungalow
        const hx = 2660, hy = 760;
        s += rect(hx - 40, hy - 35, 960, 42, nt ? '#332922' : '#7a624c', { sw: 2.4 });
        s += rect(hx, hy - 295, 880, 260, nt ? '#3d3026' : '#8c694a', { sw: 2.8 });
        s += path(`M ${hx - 85} ${hy - 290} L ${hx + 170} ${hy - 470} L ${hx + 710} ${hy - 470} L ${hx + 965} ${hy - 290} Z`, nt ? '#2f1c18' : '#75382c', { sw: 3 });
        for (const px of [hx + 18, hx + 290, hx + 590, hx + 852]) {
          L.ANCHOR.add('pillar', { id: `bungalow_pillar_${px}`, x: px + 9, w: 18, top: hy - 290, bottom: hy - 35, y: hy - 35 });
          s += rect(px, hy - 290, 18, 255, nt ? '#261c15' : '#573d2a', { sw: 2 });
        }
        L.ANCHOR.add('door', { x: hx + 440, y: hy - 35, w: 120, h: 195, col: '#4f3624', leaves: 1 });
        L.ANCHOR.add('window', { x: hx + 170, y: hy - 162, left: hx + 110, right: hx + 230, top: hy - 210, bottom: hy - 115, w: 120, h: 95 });
        s += rect(hx + 380, hy - 230, 120, 195, nt ? '#241a13' : '#4f3624', { sw: 2.4 });
        s += rect(hx + 110, hy - 210, 120, 95, nt ? '#ffd680' : '#96b4c4', { sw: 2.4, op: nt ? 0.78 : 0.9 });
        if (nt) s += softGlow(hx + 170, hy - 165, 190, '#ffaa44', 0.48, { core: '#fff5c2', mid: '#e86a1f' });
        for (let i = 0; i < 6; i++) {
          const fx = ((T * (16 + i * 5) + i * 640) % (bw + 800)) - 400;
          s += softFog(fx, 630 + (i % 3) * 65, 480, 56, nt ? '#647686' : '#e6ecee', nt ? 0.22 : 0.35);
        }
        return s + extras(spec.extras, c, { y: 880, xs: [1680, 2540], s: 0.9 });
      },
    };
  },

  // 11. পড়ন্ত বিকেলে সোনালি কাশফুলের চর, পালতোলা নৌকা ও দূরের গ্রাম (3840px প্যানোরামা)
  sunset_kashful_char_pan: (spec) => {
    const bw = 3840, fl = 985, sc = 1.44;
    return {
      floor: fl, sc, bw, indoor: false, walk: true,
      slots: [1900, 2240, 1560, 2580],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0;
        let s = sky('golden', bw, 600);
        s += softGlow(780, 380, 260, '#ffd478', 0.55, { core: '#fff8db', mid: '#f29b4b' }) + circ(780, 380, 64, '#ffe9a3', { stroke: 'none', op: 0.9 });
        // Distant river & far char huts on the right
        s += rect(-20, 580, bw + 40, 160, '#6a96ad', { stroke: 'none' });
        for (const hx of [3020, 3260, 3480]) {
          s += rect(hx, 540, 130, 58, '#b89468', { sw: 2 }) + path(`M ${hx - 14} 540 L ${hx + 65} 492 L ${hx + 144} 540 Z`, '#8a6c40', { sw: 2.2 });
        }
        // Moored sailboat at center-right
        const bx = 2420 + Math.sin(T * 0.9) * 12, by = 660 + Math.sin(T * 1.5) * 4;
        s += g(path('M -110 0 Q 0 34 110 0 L 82 20 L -82 20 Z', '#5c3c24', { sw: 2.4 }) + line(0, 0, 0, -145, { stroke: '#3b2616', sw: 4 }) + path('M 2 -140 L 88 -42 L 2 -25 Z', '#f5ebd6', { sw: 2 }), `translate(${bx.toFixed(1)} ${by.toFixed(1)})`);
        // Sandy char bank & dense swaying kashful meadow on left & center
        s += path('M -20 715 Q 960 660 1920 725 Q 2880 785 3860 720 L 3860 1090 L -20 1090 Z', '#c8b07e', { sw: 2.4 });
        for (let i = 0; i < 64; i++) {
          const kx = 40 + i * 38 + (i % 3) * 12, ky = 740 + (i % 4) * 55, sw = Math.sin(T * 2.1 + i * 0.4) * 11;
          s += path(`M ${kx} ${ky} Q ${kx + sw * 0.5} ${ky - 65} ${kx + sw} ${ky - 130}`, 'none', { stroke: '#5a7842', sw: 2.2 });
          s += ell(kx + sw, ky - 135, 8, 22, '#f8f5ec', { stroke: 'none', op: 0.92 });
        }
        return s + extras(spec.extras, c, { y: 880, xs: [1640, 2320], s: 0.9 });
      },
    };
  },

  // 12. শীতের ঘন কুয়াশায় খেজুর গাছ, সরিষা ক্ষেত ও গ্রামীণ উঠান (3840px প্যানোরামা)
  winter_date_palm_fog_pan: (spec) => {
    const bw = 3840, fl = 985, sc = 1.44;
    return {
      floor: fl, sc, bw, indoor: false, walk: true,
      slots: [1900, 2240, 1560, 2580],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0;
        let s = sky('dawn', bw, 650);
        s += ground(640, '#e3c73c', '#c9aa24', bw);
        // Left: Date palm trees with earthen sap pots (খেজুর গাছ ও রসের হাঁড়ি)
        for (const [px, py, lean] of [[240, 720, -25], [560, 710, 30], [880, 730, -18], [1220, 715, 22]]) {
          s += path(`M ${px - 14} ${py} Q ${px + lean * 0.5} ${py - 200} ${px + lean} ${py - 380} L ${px + lean + 18} ${py - 380} Q ${px + lean * 0.5 + 14} ${py - 200} ${px + 14} ${py} Z`, '#6b533b', { sw: 2.2 });
          s += circ(px + lean - 10, py - 325, 16, '#b85c38', { sw: 2 });
          for (let a = -65; a <= 65; a += 26) s += path(`M ${px + lean + 8} ${py - 380} Q ${px + lean + a * 1.4} ${py - 430} ${px + lean + a * 2.1} ${py - 365}`, 'none', { stroke: '#3f6e34', sw: 5 });
        }
        // Winding dewy path
        s += path('M -20 900 Q 960 800 1920 860 Q 2880 920 3860 840 L 3860 1090 L -20 1090 Z', '#bca272', { sw: 2.4 });
        // Right: Haystack & rural cottage with morning stove smoke
        s += path('M 2720 740 Q 2840 530 2960 740 Z', '#d4b254', { sw: 2.4 });
        s += rect(3120, 520, 440, 210, '#c4a678', { sw: 2.6 }) + path('M 3070 520 L 3340 400 L 3610 520 Z', '#8f7242', { sw: 2.8 });
        for (let i = 0; i < 6; i++) {
          const fx = ((T * (15 + i * 5) + i * 640) % (bw + 800)) - 400;
          s += softFog(fx, 650 + (i % 3) * 55, 480, 56, '#eaf0f2', 0.36);
        }
        return s + extras(spec.extras, c, { y: 885, xs: [1680, 2480], s: 0.9 });
      },
    };
  },

  // 13. বর্ষায় জলমগ্ন গ্রাম, বাঁশের সাঁকো ও কলাগাছের ভেলা (3840px প্যানোরামা)
  monsoon_flooded_village_pan: (spec) => {
    const bw = 3840, fl = 985, sc = 1.44;
    return {
      floor: fl, sc, bw, indoor: false, walk: true,
      slots: [1900, 2240, 1560, 2580],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0;
        let s = sky('dusk', bw, 560);
        // Flooded water sheet
        s += rect(-20, 550, bw + 40, 540, '#4d788a', { stroke: 'none' });
        for (let i = 0; i < 20; i++) s += line(80 + i * 190 + Math.sin(T * 1.6 + i) * 14, 620 + (i % 5) * 70, 200 + i * 190, 620 + (i % 5) * 70, { stroke: '#7ca8ba', sw: 2, op: 0.45 });
        // Left: Long bamboo footbridge over flooded paddy
        for (let i = 0; i < 12; i++) s += rect(120 + i * 120, 690, 12, 160, '#6e5236', { sw: 2 });
        s += rect(80, 710, 1460, 12, '#8c6b46', { sw: 2.2 }) + rect(80, 760, 1460, 10, '#785a3a', { sw: 2 });
        // Center: Raised earthen mound with tin-roofed village house
        s += path('M 1580 860 Q 1780 730 2280 730 Q 2680 730 2860 860 L 2860 1090 L 1580 1090 Z', '#8f7958', { sw: 2.6 });
        s += rect(1840, 520, 560, 210, '#d8c8a8', { sw: 2.6 }) + path('M 1790 520 L 2120 400 L 2450 520 Z', '#5e707d', { sw: 2.8 });
        s += rect(2060, 585, 110, 145, '#593b25', { sw: 2.4 });
        // Right: Banana-trunk raft tied to post
        const rx = 3180, ry = 830 + Math.sin(T * 1.8) * 4;
        s += g(rect(-110, -14, 220, 28, '#7a9644', { sw: 2.2, rx: 8 }) + rect(-110, 4, 220, 14, '#5e7832', { sw: 2, rx: 6 }), `translate(${rx} ${ry.toFixed(1)})`);
        return s + extras(spec.extras, c, { y: 855, xs: [1920, 2420], s: 0.9 });
      },
    };
  },

  // 14. ৯০-এর দশকের গ্রামীণ রেলগেট ও ছোট মফস্বল স্টেশন (3840px প্যানোরামা)
  village_rail_crossing_90s: (spec) => {
    const bw = 3840, fl = 985, sc = 1.44;
    return {
      floor: fl, sc, bw, indoor: false, walk: true,
      slots: [1900, 2240, 1560, 2580],
      draw: (c) => {
        let s = sky(spec.time || 'day', bw, 640);
        s += ground(640, '#729c46', '#5c8634', bw);
        // Railway track running across horizon
        s += rect(-20, 740, bw + 40, 34, '#6e665c', { stroke: 'none' });
        for (let tx = 0; tx < bw; tx += 46) s += rect(tx, 738, 18, 36, '#4d3a2c', { sw: 1.4 });
        s += line(-20, 744, bw + 20, 744, { stroke: '#3a3d42', sw: 4 }) + line(-20, 766, bw + 20, 766, { stroke: '#3a3d42', sw: 4 });
        // Left: Telegraph poles
        for (const px of [240, 760, 1280]) s += rect(px, 380, 12, 340, '#5a4636', { sw: 2 }) + rect(px - 36, 405, 84, 8, '#4a382a', { sw: 1.6 });
        // Center: Crossing gate & gateman's small brick hut
        s += rect(1540, 560, 200, 165, '#c99e76', { sw: 2.4 }) + path('M 1520 560 L 1640 500 L 1760 560 Z', '#8f4438', { sw: 2.4 });
        s += rect(1820, 770, 520, 12, '#f0f0f0', { sw: 2 });
        for (let bx = 1840; bx < 2320; bx += 60) s += rect(bx, 770, 30, 12, '#c93832', { stroke: 'none' });
        // Right: Mofussil railway station & tea stall
        s += rect(2720, 490, 760, 235, '#e8d8b8', { sw: 2.8 }) + rect(2690, 470, 820, 26, '#8f4438', { sw: 2.6 });
        s += rect(2960, 515, 280, 56, '#f2c94c', { sw: 2.4 });
        s += rect(2800, 565, 110, 160, '#573d2b', { sw: 2.2 }) + rect(3260, 565, 110, 160, '#573d2b', { sw: 2.2 });
        return s + extras(spec.extras, c, { y: 880, xs: [1880, 2360], s: 0.9 });
      },
    };
  },

  // 15. পুরান ঢাকার সরু গলি, রিকশার জট ও ঐতিহাসিক গেট (3840px প্যানোরামা)
  old_dhaka_alley_pan: (spec) => {
    const bw = 3840, fl = 995, sc = 1.48;
    return {
      floor: fl, sc, bw, indoor: false, walk: true,
      slots: [1900, 2240, 1560, 2580],
      draw: (c) => {
        const nt = isNight(spec);
        let s = sky(nt ? 'night' : (spec.time || 'day'), bw, 620);
        // Old brick buildings lining the lane
        const cols = ['#b86b52', '#c99468', '#a85a46', '#c2a67a', '#9e5444', '#b8825e'];
        for (let i = 0; i < 6; i++) {
          const bx = 40 + i * 540, bh = 460 + (i % 2) * 80;
          s += rect(bx, 740 - bh, 510, bh, cols[i], { sw: 2.6 });
          for (let wy = 740 - bh + 60; wy < 620; wy += 130) {
            s += rect(bx + 60, wy, 90, 95, nt ? '#ffd67a' : '#4a3c34', { sw: 2.2, op: nt ? 0.8 : 0.95 });
            s += rect(bx + 210, wy, 90, 95, nt ? '#ffd67a' : '#4a3c34', { sw: 2.2, op: nt ? 0.75 : 0.95 });
            s += rect(bx + 360, wy, 90, 95, '#4a3c34', { sw: 2.2 });
          }
        }
        // Overhead tangled utility wires
        for (let w = 0; w < 4; w++) s += path(`M 0 ${260 + w * 24} Q 960 ${320 + w * 18} 1920 ${270 + w * 22} T 3840 ${280 + w * 16}`, 'none', { stroke: '#1e1e22', sw: 2.2, op: 0.75 });
        // Right: Historic Mughal-style arched gate
        s += rect(3280, 320, 480, 420, '#b5563c', { sw: 3 }) + path('M 3400 740 L 3400 500 Q 3520 390 3640 500 L 3640 740 Z', '#2a221e', { sw: 2.8 });
        s += ground(740, '#6a6c72', '#54565c', bw);
        return s + extras(spec.extras, c, { y: 890, xs: [1680, 2480], s: 0.9 });
      },
    };
  },

  // 16. রাতের বৃষ্টিস্নাত ঢাকার ফ্লাইওভার ও জলমগ্ন রাস্তা (3840px প্যানোরামা)
  dhaka_flyover_rain_night: (spec) => {
    const bw = 3840, fl = 995, sc = 1.48;
    return {
      floor: fl, sc, bw, indoor: false, walk: true,
      slots: [1900, 2240, 1560, 2580],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0;
        let s = sky('night', bw, 660) + skyline(bw, 660, true, 12);
        // Elevated flyover deck across left & center
        s += rect(-20, 390, 2900, 72, '#4a5058', { sw: 2.6 });
        for (const px of [240, 880, 1520, 2160]) s += rect(px, 462, 76, 300, '#3a4048', { sw: 2.6 });
        for (let lx = 180; lx < 2800; lx += 320) {
          s += line(lx, 390, lx, 315, { stroke: '#222', sw: 4 }) + softGlow(lx, 315, 130, '#ffd47e', 0.48, { core: '#fff5c2', mid: '#e88b2e' });
          LT.lamp(lx, 315, 210, '#ffd47e', 0.36);
        }
        // Waterlogged asphalt road below
        s += ground(760, '#2a343e', '#1e262e', bw);
        for (let i = 0; i < 18; i++) s += ell(180 + i * 210, 860 + (i % 3) * 45, 70 + (i % 2) * 35, 10, '#465c70', { stroke: 'none', op: 0.45 });
        // Right: Lit-up city shops & apartments
        s += rect(2960, 420, 760, 340, '#2c3440', { sw: 2.6 });
        for (let sx = 3010; sx < 3660; sx += 220) s += rect(sx, 600, 180, 160, '#ffd478', { sw: 2.4, op: 0.78 });
        // Rain streaks
        for (let i = 0; i < 48; i++) {
          const rx = ((i * 197 + T * 240) % bw), ry = ((i * 131 + T * 620) % 980);
          s += line(rx, ry, rx - 14, ry + 42, { stroke: '#a8c6e0', sw: 1.4, op: 0.38 });
        }
        return s + extras(spec.extras, c, { y: 895, xs: [1680, 2480], s: 0.9 });
      },
    };
  },

  // 17. সন্ধ্যায় ছুটির সময়ে গার্মেন্টস কারখানা ও চায়ের টং মোড় (3840px প্যানোরামা)
  garment_shift_evening_pan: (spec) => {
    const bw = 3840, fl = 995, sc = 1.48;
    return {
      floor: fl, sc, bw, indoor: false, walk: true,
      slots: [1900, 2240, 1560, 2580],
      draw: (c) => {
        let s = sky('dusk', bw, 680);
        // Left: Multi-story Garment Factory building & main gate
        s += rect(120, 220, 1280, 520, '#9aa4ae', { sw: 3 });
        for (let wy = 270; wy < 620; wy += 95) {
          for (let wx = 180; wx < 1320; wx += 145) s += rect(wx, wy, 105, 58, '#ffd47a', { sw: 2, op: 0.82 });
        }
        s += rect(620, 590, 260, 150, '#3a424c', { sw: 2.6 });
        // Center: Row of evening tea stalls & street food carts
        for (const cx of [1720, 2180]) {
          s += rect(cx, 590, 240, 150, '#6e4e34', { sw: 2.4 }) + rect(cx - 18, 565, 276, 30, '#2e6e8e', { sw: 2.2 });
          s += softGlow(cx + 120, 625, 130, '#ffba52', 0.45, { core: '#fff5c2', mid: '#e87d2e' });
        }
        // Right: Urban intersection & streetlights
        s += skyline(1200, 680, true, 6);
        s += ground(740, '#666b72', '#52565c', bw);
        for (const lx of [2820, 3360]) s += line(lx, 740, lx, 440, { stroke: '#2c3038', sw: 6 }) + softGlow(lx, 440, 140, '#ffd47e', 0.45);
        return s + extras(spec.extras, c, { y: 895, xs: [1660, 2480], s: 0.9 });
      },
    };
  },

  // 18. পাহাড়ি উপত্যকা, ভাসমান মেঘ ও কাঠের মাচাং পাড়া (3840px প্যানোরামা)
  hill_tracts_cloud_valley_pan: (spec) => {
    const bw = 3840, fl = 985, sc = 1.44;
    return {
      floor: fl, sc, bw, indoor: false, walk: true,
      slots: [1900, 2240, 1560, 2580],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0;
        let s = sky(spec.time || 'morning', bw, 680);
        // Layered green mountain ridges
        s += path('M -20 620 Q 640 300 1280 540 T 2560 440 T 3860 560 L 3860 800 L -20 800 Z', '#4d7c64', { sw: 2 });
        s += path('M -20 720 Q 520 480 1160 660 T 2420 560 T 3860 680 L 3860 860 L -20 860 Z', '#386346', { sw: 2.2 });
        // Floating valley clouds on left-center
        for (let i = 0; i < 6; i++) {
          const cx = ((T * (16 + i * 4) + i * 480) % (bw + 600)) - 300;
          s += softFog(cx, 540 + (i % 3) * 48, 360, 48, '#ffffff', 0.45);
        }
        s += ground(750, '#5a8240', '#486c32', bw);
        // Winding hill road across center
        s += path('M -20 920 Q 1200 810 2200 880 T 3860 850 L 3860 1090 L -20 1090 Z', '#b59a6e', { sw: 2.4 });
        // Right: Bamboo/wooden machang stilt houses
        for (const [mx, my] of [[2740, 740], [3220, 750]]) {
          for (let p = 0; p < 4; p++) s += rect(mx + p * 84, my - 70, 12, 80, '#5a3d28', { sw: 2 });
          s += rect(mx - 10, my - 210, 290, 140, '#8c6b48', { sw: 2.4 }) + path(`M ${mx - 35} ${my - 210} L ${mx + 135} ${my - 310} L ${mx + 305} ${my - 210} Z`, '#6b5432', { sw: 2.6 });
        }
        return s + extras(spec.extras, c, { y: 880, xs: [1680, 2480], s: 0.9 });
      },
    };
  },

  // 19. উপকূলীয় বেড়িবাঁধ, উত্তাল ঢেউ ও ঘূর্ণিঝড় আশ্রয়কেন্দ্র (3840px প্যানোরামা)
  coastal_cyclone_shore_pan: (spec) => {
    const bw = 3840, fl = 985, sc = 1.44;
    return {
      floor: fl, sc, bw, indoor: false, walk: true,
      slots: [1900, 2240, 1560, 2580],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0;
        let s = sky('dusk', bw, 560);
        // Left: Rough sea/river waves
        s += rect(-20, 550, 1800, 380, '#2a4a5e', { stroke: 'none' });
        for (let i = 0; i < 12; i++) {
          const wy = 590 + (i % 4) * 58, wx = 120 + i * 130 + Math.sin(T * 2.5 + i) * 20;
          s += path(`M ${wx} ${wy} Q ${wx + 45} ${wy - 18} ${wx + 90} ${wy}`, 'none', { stroke: '#8fb4c8', sw: 2.8, op: 0.65 });
        }
        // Center: Coastal embankment & swaying jhau trees
        s += path('M 1420 1090 L 1760 710 L 3880 710 L 3880 1090 Z', '#8c7a5c', { sw: 2.6 });
        for (const tx of [1860, 2120, 2380]) {
          const sw = Math.sin(T * 2.8 + tx) * 3.2;
          s += L.tree(tx, 720, 1.12, { variant: 'jhau', color: '#2b4a2e', trunkColor: '#4d3a2c', sway: sw, seed: tx });
        }
        // Right: Concrete cyclone shelter & coastal fishing huts
        s += rect(2780, 410, 480, 300, '#c8ccd0', { sw: 2.8 });
        for (let p = 0; p < 4; p++) s += rect(2810 + p * 125, 610, 24, 100, '#8a9096', { sw: 2 });
        s += rect(3380, 560, 280, 150, '#b59468', { sw: 2.4 }) + path('M 3350 560 L 3520 475 L 3690 560 Z', '#785a38', { sw: 2.6 });
        return s + extras(spec.extras, c, { y: 860, xs: [1880, 2480], s: 0.9 });
      },
    };
  },

  // 20. পার্সোনাল গেমিং রুম (Image 1 & 2 স্টাইল: সায়ান + ম্যাজেন্টা নিওন ওয়াল, গ্লোয়িং অর্ব ল্যাম্প, ডুয়াল/ট্রিপল মনিটর ও RGB পিসি)
  personal_gaming_room: (spec) => {
    const fl = 995, sc = 1.54;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: [960, 1420, 520, 1200],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, gid = uid('pgr'), off = !!c?.pcOff;
        let s = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${off ? '#0a0c14' : '#0d2240'}"/><stop offset="0.48" stop-color="${off ? '#10121c' : '#191b2e'}"/><stop offset="1" stop-color="${off ? '#0f0c18' : '#3d1236'}"/></linearGradient></defs>`;
        s += rect(-10, -10, W + 20, 805, `url(#${gid})`, { stroke: 'none' });
        s += rect(-10, 795, W + 20, 295, off ? '#0d0c14' : '#171522', { sw: 2.4 });
        // Strong Cyan (left) & Magenta/Pink (right) neon wall glows (OFF during blackout!)
        if (!off) {
          s += softGlow(360, 380, 460, '#00d8ff', 0.48, { core: '#8cf2ff', mid: '#00689e' });
          s += softGlow(1540, 360, 460, '#ff2a9d', 0.48, { core: '#ff8fd0', mid: '#9e0059' });
        }
        // Backlit curtains on left & right edges
        for (const [cx, col] of [[20, off ? '#0f1624' : '#143b66'], [140, off ? '#141d2e' : '#1b4778'], [1690, off ? '#1c1220' : '#4f1848'], [1800, off ? '#160e1a' : '#3e1238']]) {
          s += rect(cx, -10, 105, 805, col, { sw: 1.8, op: 0.88 });
        }
        // Glowing round orb lamps on left (cyan) & right (pink/magenta)
        s += line(490, 260, 490, 650, { stroke: '#222838', sw: 5 });
        s += off ? circ(490, 230, 36, '#1f2636', { sw: 2 }) : (softGlow(490, 230, 180, '#00e5ff', 0.65, { core: '#e0fbff', mid: '#0096c7' }) + circ(490, 230, 36, '#e6fcff', { stroke: 'none' }));
        s += line(1470, 240, 1470, 650, { stroke: '#2c1e2e', sw: 5 });
        s += off ? circ(1470, 210, 38, '#261c2a', { sw: 2 }) : (softGlow(1470, 210, 185, '#ff33a8', 0.65, { core: '#ffe0f4', mid: '#c9184a' }) + circ(1470, 210, 38, '#ffe6f7', { stroke: 'none' }));
        // Center framed poster & warm pendant lamp above monitors
        s += rect(715, 115, 220, 265, '#0f121d', { sw: 3 }) + rect(729, 129, 192, 237, '#192a45', { sw: 1.5 }) + circ(825, 220, 42, '#4cc9f0', { stroke: 'none', op: off ? 0.25 : 0.72 });
        s += line(1080, 0, 1080, 120, { stroke: '#1b1d28', sw: 4 }) + path('M 1030 120 L 1130 120 L 1145 175 L 1015 175 Z', off ? '#2c2724' : '#ff9f43', { sw: 2.2 });
        if (!off) s += softGlow(1080, 175, 160, '#ff9f43', 0.42, { core: '#fff3d6', mid: '#e85d04' });
        // Wide gaming desk (x: 340..1580, y: 745) aligned to seated elbows/hands
        s += rect(340, 745, 1240, 24, '#1a1d2b', { sw: 2.8, rx: 4 }) + line(344, 756, 1576, 756, { stroke: off ? '#232838' : '#00e5ff', sw: 3, op: off ? 0.5 : 0.85 });
        s += rect(370, 769, 34, 175, '#121520', { sw: 2.4 }) + rect(1516, 769, 34, 175, '#121520', { sw: 2.4 });
        // Tall RGB PC Tower on left (cyan) & studio speaker + RGB tower on right (OFF = dark unlit fans)
        s += rect(210, 495, 155, 250, '#111624', { sw: 2.8, rx: 6 }) + rect(224, 509, 127, 222, '#09101c', { sw: 1.8 });
        for (const fy of [550, 610, 670]) s += circ(288, fy, 22, off ? '#1a202c' : '#00e5ff', { sw: 3, op: off ? 0.6 : 0.9 });
        s += rect(1590, 465, 175, 280, '#14111c', { sw: 2.8, rx: 6 }) + rect(1605, 480, 145, 250, '#0c0912', { sw: 1.8 });
        for (const [fy, col] of [[530, '#00e5ff'], [600, '#ff2a9d'], [670, '#ff6b35']]) s += circ(1678, fy, 24, off ? '#1c1b24' : col, { sw: 3, op: off ? 0.6 : 0.9 });
        // Large Triple/Dual Monitors in center (ALL BLACK when off === true!)
        const pulse = 0.78 + 0.22 * Math.sin(T * 4.5);
        // Left side monitor
        s += rect(495, 480, 235, 195, '#0f121b', { sw: 3, rx: 6 }) + rect(507, 492, 211, 171, off ? '#050608' : '#e87a3d', { sw: 1.4 });
        if (!off) s += path('M 507 620 L 585 555 L 658 595 L 718 545 L 718 663 L 507 663 Z', '#2b1b2e', { stroke: 'none', op: 0.85 });
        // Main center ultrawide monitor
        s += rect(748, 445, 424, 230, '#0f121b', { sw: 3.2, rx: 6 }) + rect(762, 459, 396, 202, off ? '#050608' : '#112a4a', { sw: 1.5 });
        if (!off) {
          s += path('M 762 610 L 860 535 L 970 580 L 1075 510 L 1158 570 L 1158 661 L 762 661 Z', '#00b4d8', { stroke: 'none', op: 0.52 });
          s += circ(960, 555, 26, '#00e5ff', { sw: 2.5, op: pulse });
        }
        // Right side monitor
        s += rect(1190, 480, 235, 195, '#0f121b', { sw: 3, rx: 6 }) + rect(1202, 492, 211, 171, off ? '#050608' : '#0c3b5e', { sw: 1.4 });
        if (!off) s += rect(1220, 515, 120, 12, '#00e5ff', { stroke: 'none', op: 0.85 }) + rect(1220, 542, 155, 12, '#ff2a9d', { stroke: 'none', op: 0.78 });
        // Studio speaker & mousepad/mouse on desk right
        s += rect(1450, 595, 78, 150, '#171923', { sw: 2.4, rx: 4 }) + circ(1489, 655, 22, off ? '#232630' : '#ff4d9e', { sw: 2, op: 0.75 });
        s += rect(1260, 736, 175, 10, '#232638', { sw: 1.5, rx: 2 }) + ell(1345, 732, 20, 8, '#141720', { sw: 1.8 });
        // Ergonomic chair base & wheels behind seated character at x: 960
        s += line(960, 855, 960, 922, { stroke: '#1f232e', sw: 12 }) + path('M 902 930 Q 960 916 1018 930 L 1010 936 L 910 936 Z', '#1b1e2a', { sw: 2.4 });
        for (const wx of [908, 960, 1012]) s += circ(wx, 938, 8, '#141720', { sw: 2 });
        // Potted indoor plant on far left
        s += rect(85, 685, 68, 65, '#3a2d26', { sw: 2.2 }) + path('M 119 685 Q 75 575 95 505 Q 130 575 119 685 Z M 119 685 Q 160 585 150 520 Q 115 585 119 685 Z', '#2d6a4f', { sw: 2 });
        if (!off) {
          LT.lamp(960, 555, 340, '#48cae4', 0.36);
          LT.lamp(1470, 210, 260, '#ff4d9e', 0.34);
        }
        return s + extras(spec.extras, c, { y: 950, xs: [460, 1460], s: 0.9 });
      },
      fg: (c) => {
        // Ergonomic chair backrest wrapping behind seated back-facing gamer at x: 960
        const cx = 960;
        let f = path(`M ${cx - 64} 885 L ${cx - 52} 765 Q ${cx} 738 ${cx + 52} 765 L ${cx + 64} 885 Z`, '#161822', { sw: 3 });
        f += path(`M ${cx - 38} 875 L ${cx - 30} 785 Q ${cx} 766 ${cx + 30} 785 L ${cx + 38} 875 Z`, '#c1121f', { sw: 2, op: 0.88 });
        f += rect(cx - 88, 795, 22, 65, '#222634', { sw: 2, rx: 4 }) + rect(cx + 66, 795, 22, 65, '#222634', { sw: 2, rx: 4 });
        return f;
      },
    };
  },

  // 21. পার্সোনাল গেমিং রুম - সাইড ভিউ (প্রকৃত সাইড-অ্যাঙ্গেল পার্সপেক্টিভ: বামে জানালা, ডানমুখী সাইড-প্রোফাইল মনিটর, ডানে গেমার)
  personal_gaming_room_side: (spec) => {
    const fl = 995, sc = 1.56;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: [1290, 760, 520, 1620],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, gid = uid('pgrs'), off = !!c?.pcOff;
        let s = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${off ? '#070a10' : '#0b2e52'}"/><stop offset="0.38" stop-color="${off ? '#0a0e16' : '#112238'}"/><stop offset="1" stop-color="${off ? '#080b12' : '#0d1321'}"/></linearGradient><linearGradient id="${gid}beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#48cae4" stop-opacity="0.34"/><stop offset="0.65" stop-color="#00b4d8" stop-opacity="0.10"/><stop offset="1" stop-color="#00b4d8" stop-opacity="0"/></linearGradient></defs>`;
        s += rect(-10, -10, W + 20, 815, `url(#${gid})`, { stroke: 'none' });
        s += rect(-10, 805, W + 20, 285, off ? '#0d0c12' : '#171520', { sw: 2.4 });
        // Left side: Backlit window with vertical draped curtains (x: 0..760) behind the desk wall edge
        s += rect(-10, -10, 770, 815, off ? '#0a1524' : '#0e355c', { stroke: 'none' });
        for (const cx of [40, 190, 340, 490, 635]) s += rect(cx, -10, 118, 815, off ? '#0d1b2e' : '#144678', { sw: 1.6, op: 0.65 });
        s += line(760, -10, 760, 805, { stroke: '#0b1524', sw: 4 });
        if (!off) s += softGlow(560, 420, 440, '#00b4d8', 0.46, { core: '#90e0ef', mid: '#0077b6' });
        // Side wall subtle RGB acoustic panels & warm amber backlight behind PC tower (ALL OFF when pcOff!)
        for (let col = 0; col < 5; col++) s += rect(920 + col * 115, 290, 92, 74, '#111624', { sw: 1.8, rx: 6, op: 0.72 });
        s += line(880, 255, 1520, 255, { stroke: off ? '#1b202c' : '#00e5ff', sw: 3.5, op: off ? 0.45 : 0.65 });
        if (!off) s += softGlow(1050, 560, 310, '#ff7b00', 0.42, { core: '#ffd166', mid: '#d90429' });
        // Floor contact shadow under desk & chair
        s += ell(1290, 932, 95, 16, 'rgba(0,0,0,0.45)', { stroke: 'none' });
        // Side-view Tempered-Glass RGB Gaming PC Tower (CPU/GPU lights go COMPLETELY DEAD when off === true!)
        s += path('M 935 525 L 1110 525 L 1138 540 L 1138 786 L 935 786 Z', '#10131c', { sw: 2.8 });
        s += rect(948, 540, 152, 232, '#080b12', { sw: 1.8 });
        if (off) {
          s += line(1124, 545, 1124, 778, { stroke: '#1b2028', sw: 3.5 });
          s += circ(1018, 608, 26, '#1a1d24', { sw: 4.5 }) + circ(1018, 608, 11, '#12151c', { sw: 2.5 });
          s += rect(966, 672, 118, 16, '#1a1d24', { sw: 1.8, rx: 3 });
        } else {
          s += line(1124, 545, 1124, 778, { stroke: '#00e5ff', sw: 3.5, op: 0.85 });
          s += circ(1018, 608, 26, '#ff4d00', { sw: 4.5, op: 0.92 }) + circ(1018, 608, 11, '#00e5ff', { sw: 2.5, op: 0.9 });
          s += rect(966, 672, 118, 16, '#ff7b00', { sw: 1.8, rx: 3 }) + line(972, 680, 1078, 680, { stroke: '#00e5ff', sw: 2.5 });
        }
        // Side-profile Desk (pushed against left curtain wall x: 745..1255, y: 786..812)
        s += rect(745, 786, 510, 24, '#2d2320', { sw: 2.8, rx: 4 }) + line(749, 796, 1251, 796, { stroke: off ? '#1e222c' : '#00e5ff', sw: 2.6, op: off ? 0.4 : 0.78 });
        s += rect(765, 810, 32, 124, '#141720', { sw: 2.4 }) + rect(1206, 810, 26, 124, '#141720', { sw: 2.2 });
        // Side-profile Gaming Monitor (BLACK SCREEN when off === true!)
        const pulse = 0.8 + 0.2 * Math.sin(T * 5);
        if (!off) s += path('M 868 485 L 1310 565 L 1310 790 L 850 725 Z', `url(#${gid}beam)`, { stroke: 'none' });
        s += path('M 795 605 L 782 780 L 814 780 L 822 615 Z', '#222734', { sw: 2.2 }) + rect(766, 777, 94, 9, '#191d28', { sw: 2 });
        s += path('M 798 486 L 830 478 L 806 720 L 776 708 Q 782 595 798 486 Z', '#161a24', { sw: 2.8 });
        if (!off) s += line(784, 530, 776, 665, { stroke: '#00e5ff', sw: 2.5, op: 0.75 });
        s += path('M 830 478 L 876 492 L 852 728 L 806 720 Z', '#0f121b', { sw: 2.8 });
        s += path('M 835 492 L 870 503 L 849 715 L 814 708 Z', off ? '#050608' : '#0c2e4d', { sw: 1.5 });
        if (!off) {
          s += path('M 837 518 L 866 525 L 864 538 L 835 531 Z', '#00e5ff', { stroke: 'none', op: pulse });
          s += path('M 830 572 L 858 578 L 854 636 L 826 630 Z', '#ffbe0b', { stroke: 'none', op: 0.75 });
          s += path('M 822 652 L 851 657 L 849 692 L 820 686 Z', '#1982c4', { stroke: 'none', op: 0.8 });
        }
        // Side-profile Studio Speaker on desk beside monitor, facing RIGHT toward gamer
        s += path('M 896 688 L 946 684 L 946 786 L 896 786 Z', '#181b24', { sw: 2.4 }) + line(942, 692, 942, 780, { stroke: off ? '#1f232c' : '#00e5ff', sw: 2.5, op: 0.75 });
        // Side-profile Keyboard & Mouse (unlit when off === true)
        s += rect(1080, 779, 154, 7, '#1b1f2e', { sw: 1.4, rx: 2 });
        s += path('M 1095 771 L 1168 779 L 1095 782 Z', '#12151e', { sw: 1.8 }) + line(1100, 774, 1164, 779, { stroke: off ? '#1e222b' : '#00e5ff', sw: 2.4 });
        s += path('M 1185 781 Q 1205 768 1224 781 Z', '#12151e', { sw: 1.8 }) + line(1194, 776, 1216, 777, { stroke: off ? '#1e222b' : '#ff2a9d', sw: 2 });
        // Spare wired headphones resting on desk
        s += path('M 980 775 Q 1008 746 1036 775', 'none', { stroke: '#2b3040', sw: 6 }) + ell(982, 780, 15, 10, '#141720', { sw: 2 }) + ell(1034, 780, 15, 10, '#141720', { sw: 2 });
        // Full Ergonomic Side-Profile Gaming Chair drawn BEHIND the seated character (seat ~834, floor ~932)
        const cx = 1290;
        s += line(cx + 8, 862, cx + 8, 922, { stroke: '#1f232e', sw: 12 });
        s += path(`M ${cx - 48} 930 Q ${cx + 8} 916 ${cx + 64} 930 L ${cx + 58} 936 L ${cx - 42} 936 Z`, '#1b1f2a', { sw: 2.4 });
        for (const wx of [cx - 44, cx + 8, cx + 60]) s += circ(wx, 938, 8, '#141720', { sw: 2 });
        s += rect(cx - 64, 834, 146, 28, '#181b26', { sw: 2.6, rx: 9 }) + line(cx - 54, 846, cx + 70, 846, { stroke: '#06d6a0', sw: 3 });
        s += path(`M ${cx + 38} 852 L ${cx + 58} 635 Q ${cx + 76} 610 ${cx + 98} 632 L ${cx + 82} 856 Z`, '#141722', { sw: 2.8 });
        s += line(cx + 66, 646, cx + 52, 838, { stroke: '#06d6a0', sw: 3.5, op: 0.88 });
        s += rect(cx + 36, 642, 34, 42, '#1f2332', { sw: 2.2, rx: 8 });
        if (!off) {
          LT.lamp(855, 600, 320, '#00b4d8', 0.38);
          LT.lamp(1030, 615, 250, '#ff7b00', 0.32);
        }
        return s + extras(spec.extras, c, { y: 950, xs: [560, 1520], s: 0.9 });
      },
      fg: (c) => {
        const cx = 1290;
        let f = rect(cx - 8, 796, 54, 14, '#242938', { sw: 2.2, rx: 5 });
        f += rect(cx + 12, 810, 14, 40, '#181b24', { sw: 2 });
        return f;
      },
    };
  },

  // 22. পিসি হাসপাতাল ICU (হলদেটে-সাদা ৯০-এর দশকের পিসি কেসিং স্ট্রেচারে শুয়ে আছে, IV ড্রিপ যুক্ত ও পাশে লাল ফ্ল্যাটলাইন ECG মনিটর)
  pc_hospital_icu: (spec) => {
    const fl = 995, sc = 1.54;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: [1120, 1460, 820],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0;
        let s = roomShell(W, '#e2efed', '#cde0dc', '#b4c5c3', '#9cafad', 795);
        // Hospital tiled floor lines & frosted window on right
        for (let x = 160; x < W; x += 220) s += line(x, 795, x - 60, 1080, { stroke: '#9ab0ae', sw: 1.5, op: 0.45 });
        s += winBox(1340, 145, 360, 260, spec, { curtain: '#9bc4be' });
        // Medical divider curtain rail + subtle wall cross sign
        s += rect(780, 185, 90, 90, '#f4faf8', { sw: 2, rx: 10 }) + rect(816, 200, 18, 60, '#d64545', { stroke: 'none' }) + rect(795, 221, 60, 18, '#d64545', { stroke: 'none' });
        // Wheeled Hospital Stretcher (x: 310..860, y: 690..925)
        const bx = 320, bw1 = 530, by = 710;
        s += ell(bx + bw1 / 2, 928, 250, 18, 'rgba(20,30,30,0.22)', { stroke: 'none' });
        // Chrome stretcher frame & rolling caster wheels
        s += rect(bx + 26, by + 65, 16, 138, '#7f8c96', { sw: 2 }) + rect(bx + bw1 - 42, by + 65, 16, 138, '#7f8c96', { sw: 2 });
        s += line(bx + 42, by + 165, bx + bw1 - 42, by + 165, { stroke: '#6c7a84', sw: 8 });
        s += circ(bx + 34, 922, 16, '#2b3238', { sw: 2 }) + circ(bx + bw1 - 34, 922, 16, '#2b3238', { sw: 2 });
        // Mattress, hospital sheet & plump white pillow
        s += rect(bx, by + 20, bw1, 56, '#dce9ec', { sw: 2.6, rx: 8 });
        s += rect(bx - 10, by + 56, bw1 + 20, 22, '#627380', { sw: 2.4, rx: 5 });
        s += rect(bx + 240, by + 22, 290, 52, '#7ba9c4', { sw: 2.2, rx: 6 });
        s += ell(bx + 68, by + 16, 56, 22, '#ffffff', { sw: 2.2 });
        // 1990s Beige/Off-White Old PC Tower lying horizontally on the stretcher (x: 410..735)
        const px = bx + 95, py = by - 96;
        s += rect(px, py, 325, 128, '#dfd3b6', { sw: 3, rx: 8 });
        s += rect(px + 12, py + 12, 301, 104, '#ebe1c8', { sw: 1.8, rx: 4 });
        // Floppy drive, CD-ROM bezel, vents, dirt smudges & cracks
        s += rect(px + 225, py + 24, 72, 20, '#b5a788', { sw: 1.8, rx: 2 }) + line(px + 235, py + 34, px + 286, py + 34, { stroke: '#4d4637', sw: 3 });
        s += rect(px + 225, py + 56, 72, 12, '#9c8f73', { sw: 1.6 }) + circ(px + 282, py + 94, 7, '#a84438', { sw: 1.5 });
        for (let vx = 0; vx < 5; vx++) s += line(px + 185 + vx * 9, py + 84, px + 185 + vx * 9, py + 106, { stroke: '#8f8266', sw: 2.2 });
        s += path(`M ${px + 18} ${py + 12} L ${px + 42} ${py + 38} M ${px + 26} ${py + 12} L ${px + 18} ${py + 28}`, 'none', { stroke: '#7a705c', sw: 1.4, op: 0.55 });
        // Expressive fainted cartoon face on the PC tower (X-eyes, sad wavy mouth, sweat drop & bandage!)
        // Left & right dizzy/fainted X-eyes
        for (const [ex, ey] of [[px + 72, py + 48], [px + 124, py + 48]]) {
          s += line(ex - 9, ey - 8, ex + 9, ey + 8, { stroke: '#231f20', sw: 3.2 }) + line(ex + 9, ey - 8, ex - 9, ey + 8, { stroke: '#231f20', sw: 3.2 });
        }
        s += path(`M ${px + 74} ${py + 90} Q ${px + 98} ${py + 78} ${px + 122} ${py + 90}`, 'none', { stroke: '#231f20', sw: 3 });
        s += path(`M ${px + 148} ${py + 28} Q ${px + 154} ${py + 42} ${px + 148} ${py + 48} Q ${px + 142} ${py + 42} ${px + 148} ${py + 28} Z`, '#7cc6f6', { sw: 1.5 });
        s += g(rect(-18, -7, 36, 14, '#f5d0a9', { sw: 1.5, rx: 3 }) + rect(-6, -6, 12, 12, '#e8b98a', { stroke: 'none' }), `translate(${px + 46} ${py + 24}) rotate(-22)`);
        // IV Drip Stand directly beside stretcher head (x: 268) with tube plugged into the PC tower!
        s += line(268, 460, 268, 922, { stroke: '#7f8c96', sw: 5 }) + line(240, 922, 296, 922, { stroke: '#6c7a84', sw: 6 });
        s += line(244, 460, 292, 460, { stroke: '#7f8c96', sw: 4 });
        s += rect(274, 474, 28, 52, '#dff4ff', { sw: 2.2, rx: 8 });
        s += path(`M 288 526 Q 305 630 ${px + 14} ${py + 64}`, 'none', { stroke: '#8fd3f4', sw: 2.4 });
        // Medical ECG Monitor Stand beside the stretcher (x: 910) showing dramatic RED FLATLINE (টি...ই...ই...)
        const mx = 910, my = 490, swp = 842 + ((T * 75) % 136);
        s += line(mx, my + 80, mx, 922, { stroke: '#6c7a84', sw: 6 }) + line(mx - 42, 922, mx + 42, 922, { stroke: '#5a6670', sw: 6 });
        s += rect(mx - 86, my - 60, 172, 118, '#232832', { sw: 3, rx: 8 }) + rect(mx - 74, my - 48, 148, 94, '#0c1412', { sw: 1.8 });
        s += line(mx - 68, my + 4, mx + 68, my + 4, { stroke: '#ff3b30', sw: 3.4 });
        s += softGlow(swp, my + 4, 22, '#ff3b30', 0.65, { core: '#ffd0cc', mid: '#d90429' }) + circ(swp, my + 4, 4.5, '#ff857d', { stroke: 'none' });
        s += text(mx - 40, my - 26, 'FLATLINE', { size: 15, fill: '#ff5252' }) + text(mx + 44, my - 26, '00', { size: 22, fill: '#ff5252' });
        return s + extras(spec.extras, c, { y: 950, xs: [980, 1460], s: 0.9 });
      },
    };
  },

  // 23. পিসি সার্ভিস সেন্টার (রিপেয়ার ওয়ার্কবেঞ্চে পুরোনো পিসি, সোল্ডারিং টুলস ও ডায়াগনস্টিক ফ্ল্যাটলাইন মনিটর)
  pc_service_center: (spec) => {
    const fl = 995, sc = 1.54;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: [1080, 1460, 820],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0;
        let s = roomShell(W, '#e8e4da', '#d4cfc4', '#9c9689', '#827c70', 795);
        // Service Center signboard on back wall & pegboard with repair tools
        s += rect(460, 145, 520, 88, '#1d3557', { sw: 3, rx: 8 }) + text(720, 202, 'PC SERVICE CENTER', { size: 36, fill: '#ffd166' });
        s += rect(1260, 165, 480, 240, '#4a4e58', { sw: 2.6, rx: 6 });
        // Screwdrivers, pliers & spare parts hanging on pegboard
        for (let i = 0; i < 6; i++) s += line(1310 + i * 52, 205, 1310 + i * 52, 285, { stroke: '#bfc5cc', sw: 5 }) + rect(1302 + i * 52, 195, 16, 26, i % 2 ? '#e63946' : '#f4a261', { sw: 1.6, rx: 3 });
        // Wall shelf with spare PC boxes & multimeter
        s += rect(1250, 445, 500, 18, '#6b4d34', { sw: 2.4 }) + rect(1280, 385, 95, 60, '#3a86ff', { sw: 2, rx: 3 }) + rect(1410, 395, 110, 50, '#2a9d8f', { sw: 2, rx: 3 }) + rect(1560, 375, 140, 70, '#e9c46a', { sw: 2, rx: 3 });
        // Heavy Repair Workbench (x: 240..880, y: 715..925)
        const bx = 250, bw1 = 610, by = 715;
        s += ell(bx + bw1 / 2, 928, 290, 18, 'rgba(20,24,28,0.22)', { stroke: 'none' });
        s += rect(bx + 20, by + 28, 24, 178, '#3a404a', { sw: 2.4 }) + rect(bx + bw1 - 44, by + 28, 24, 178, '#3a404a', { sw: 2.4 });
        s += rect(bx, by, bw1, 30, '#6e5038', { sw: 2.8, rx: 4 });
        // Anti-static blue repair mat on workbench
        s += rect(bx + 70, by - 4, 420, 10, '#2b6cb0', { sw: 1.8, rx: 2 });
        // 1990s Beige Old PC Tower lying open on the service workbench!
        const px = bx + 125, py = by - 128;
        s += rect(px, py, 325, 128, '#dfd3b6', { sw: 3, rx: 8 }) + rect(px + 12, py + 12, 301, 104, '#ebe1c8', { sw: 1.8, rx: 4 });
        s += rect(px + 225, py + 24, 72, 20, '#b5a788', { sw: 1.8, rx: 2 }) + line(px + 235, py + 34, px + 286, py + 34, { stroke: '#4d4637', sw: 3 });
        s += rect(px + 225, py + 56, 72, 12, '#9c8f73', { sw: 1.6 }) + circ(px + 282, py + 94, 7, '#a84438', { sw: 1.5 });
        for (const [ex, ey] of [[px + 72, py + 48], [px + 124, py + 48]]) s += line(ex - 9, ey - 8, ex + 9, ey + 8, { stroke: '#231f20', sw: 3.2 }) + line(ex + 9, ey - 8, ex - 9, ey + 8, { stroke: '#231f20', sw: 3.2 });
        s += path(`M ${px + 74} ${py + 90} Q ${px + 98} ${py + 78} ${px + 122} ${py + 90}`, 'none', { stroke: '#231f20', sw: 3 });
        s += g(rect(-18, -7, 36, 14, '#f5d0a9', { sw: 1.5, rx: 3 }) + rect(-6, -6, 12, 12, '#e8b98a', { stroke: 'none' }), `translate(${px + 46} ${py + 24}) rotate(-22)`);
        // Soldering iron / multimeter cables & Diagnostic Monitor showing DEAD FLATLINE (00)
        s += path(`M ${bx + 36} ${by} Q ${bx + 60} ${py + 70} ${px + 14} ${py + 64}`, 'none', { stroke: '#e63946', sw: 2.6 });
        const mx = 895, my = 495, swp = 827 + ((T * 75) % 136);
        s += line(mx, my + 80, mx, 922, { stroke: '#5a626a', sw: 6 }) + line(mx - 40, 922, mx + 40, 922, { stroke: '#464d54', sw: 6 });
        s += rect(mx - 86, my - 60, 172, 118, '#232832', { sw: 3, rx: 8 }) + rect(mx - 74, my - 48, 148, 94, '#0c1412', { sw: 1.8 });
        s += line(mx - 68, my + 4, mx + 68, my + 4, { stroke: '#ff3b30', sw: 3.4 });
        s += softGlow(swp, my + 4, 22, '#ff3b30', 0.65, { core: '#ffd0cc', mid: '#d90429' }) + circ(swp, my + 4, 4.5, '#ff857d', { stroke: 'none' });
        s += text(mx - 36, my - 26, 'DEAD  PC', { size: 15, fill: '#ff5252' }) + text(mx + 46, my - 26, '00', { size: 22, fill: '#ff5252' });
        return s + extras(spec.extras, c, { y: 950, xs: [980, 1460], s: 0.9 });
      },
    };
  },
  // 22. কর্পোরেট ইন্টারভিউ বোর্ড রুম (৯:১৬ রিলস-অপ্টিমাইজড: ২-৩ জনের বোর্ড টেবিল, কাঁচের পার্টিশন, পলায়নরত/ক্লান্ত এমপ্লয়ি, "WE ARE A FAMILY" পোস্টার, ৯টার ঘড়ি ও ধোঁয়া ওঠা প্রিন্টার)
  interview_board_room: (spec) => {
    const fl = 990, sc = 1.52;
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: [1280, 520, 1020, 1540],
      draw: (c) => {
        const T = c?.T ?? 0, lt = c?.lt ?? 0;
        const es = c?.envState ?? {};
        const panicRun = !!es.panicRun;
        const familyGlow = !!es.familyGlow;
        const familyBroken = !!es.familyBroken;
        // Seats: Siam on left (520), 3-seat Interview Board behind long desk on right (1020, 1280, 1540)
        L.ANCHOR.add('seat', { type: 'chair', x: 520, y: fl, h: 108 });
        L.ANCHOR.add('seat', { type: 'chair', x: 1020, y: fl, h: 112 });
        L.ANCHOR.add('seat', { type: 'chair', x: 1280, y: fl, h: 114 });
        L.ANCHOR.add('seat', { type: 'chair', x: 1540, y: fl, h: 112 });
        L.ANCHOR.add('door', { x: 175, y: fl, w: 165, h: 390, col: '#4a5568', leaves: 1 });

        let s = roomShell(W, '#e2e6ec', '#ccd3dc', '#c9b394', '#a89070', 790);
        // Overscan walls & floor so camera drift/shake never reveals blank edge
        s = rect(-320, -40, W + 640, 830, '#e2e6ec', { stroke: 'none' })
          + rect(-320, 790, W + 640, 320, '#c9b394', { stroke: 'none' })
          + s;
        // Subtle dado rail & corporate slate lower wall
        s += rect(-320, 575, W + 640, 215, '#cfd6df', { stroke: 'none' }) + rect(-320, 568, W + 640, 12, '#8d99ae', { sw: 2 });

        // Visual office chairs behind Siam & Board members (drawn behind actors)
        const drawOfficeChair = (cx, col) => g(
          shadowEll(0, 8, 56, 12)
          + line(0, -108, 0, -16, { stroke: '#2b2d42', sw: 11 })
          + path('M -44 2 L 0 -18 L 44 2', 'none', { stroke: '#2b2d42', sw: 7 })
          + circ(-44, 5, 6, '#1d232a', { sw: 2 }) + circ(44, 5, 6, '#1d232a', { sw: 2 }) + circ(0, 7, 6, '#1d232a', { sw: 2 })
          + rect(-48, -225, 96, 122, col, { rx: 18, sw: 3, stroke: '#2b211b' })
          + rect(-54, -122, 108, 22, '#2b2d42', { rx: 6, sw: 2.6, stroke: '#2b211b' }),
          `translate(${cx} ${fl})`
        );
        s += drawOfficeChair(520, '#3a4a5e');
        s += drawOfficeChair(1020, '#2b2d42');
        s += drawOfficeChair(1280, '#1d3557');
        s += drawOfficeChair(1540, '#2b2d42');

        // Left Office Door (for Siam's exit)
        s += rect(86, 588, 178, 402, '#2b2d42', { sw: 3 })
          + rect(96, 600, 158, 390, '#4a5568', { sw: 2.6 })
          + rect(118, 632, 114, 156, '#b8d8e8', { sw: 2.2 })
          + line(130, 646, 200, 770, { stroke: '#ffffff', sw: 4, op: 0.35 })
          + circ(232, 795, 7, '#ffd166', { sw: 2 })
          + rect(132, 538, 86, 30, '#1d3557', { sw: 2, rx: 4 }) + text(175, 559, 'EXIT', { size: 17, fill: '#f1faee' });

        // Helper: Frosted Glass Partition Bays (left behind Siam: 340..845, right: 1465..1875)
        const drawGlassBay = (gx, gw, idx) => {
          let b = rect(gx, 120, gw, 420, '#cbe2ee', { sw: 3.5, stroke: '#2b2d42' });
          // Blurred office desks & monitors behind glass
          const desks = idx === 0 ? [gx + 95, gx + 295] : [gx + 90, gx + 260];
          for (const dx of desks) {
            b += rect(dx - 55, 430, 110, 108, '#95a7b8', { sw: 1.5, op: 0.55 })
              + rect(dx - 28, 365, 58, 42, '#5c6b7a', { sw: 1.5, rx: 3, op: 0.65 })
              + rect(dx - 22, 371, 46, 30, '#a8dadc', { stroke: 'none', op: 0.55 });
            if (!panicRun) {
              // Tired slumped employee holding head in frustration
              const bob = Math.sin(T * 1.8 + dx) * 2.5;
              b += path(`M ${dx - 22} 430 Q ${dx} 388 ${dx + 22} 430 Z`, '#6c757d', { stroke: 'none', op: 0.55 })
                + circ(dx, 376 + bob, 16, '#8d99ae', { stroke: 'none', op: 0.62 })
                + path(`M ${dx - 16} 395 L ${dx - 14} 372 M ${dx + 16} 395 L ${dx + 14} 372`, 'none', { stroke: '#6c757d', sw: 4, op: 0.55 });
            }
          }
          if (panicRun && idx === 0) {
            // 3 panicked cartoon employees sprinting left toward the exit behind the glass!
            for (let e = 0; e < 3; e++) {
              const rx = gx + gw - 55 - ((lt * 210 + e * 145) % (gw - 40));
              const ry = 430 + Math.abs(Math.sin(T * 14 + e * 1.7)) * -14;
              const col = ['#e63946', '#1d3557', '#457b9d'][e];
              b += g(
                path('M -12 0 L -22 34 M 12 0 L 24 30', 'none', { stroke: '#2b2d42', sw: 5 })
                + rect(-14, -44, 28, 46, col, { rx: 6, sw: 2, op: 0.82 })
                + circ(0, -60, 14, '#f0c38e', { sw: 2, op: 0.88 })
                + path('M -12 -32 L -28 -52 M 12 -32 L 28 -48', 'none', { stroke: '#2b2d42', sw: 4 })
                + text(0, -82, '!', { size: 22, fill: '#e63946' }),
                `translate(${rx.toFixed(1)} ${ry.toFixed(1)})`
              );
            }
          }
          // Glass frosting veil + vertical aluminum mullions + diagonal reflections
          b += rect(gx, 120, gw, 420, '#e8f4f8', { stroke: 'none', op: 0.28 });
          for (let mx = gx + Math.round(gw / 3); mx < gx + gw - 30; mx += Math.round(gw / 3)) {
            b += line(mx, 120, mx, 540, { stroke: '#4a5568', sw: 4 });
          }
          b += line(gx + 30, 150, gx + 120, 490, { stroke: '#ffffff', sw: 10, op: 0.22 })
            + line(gx + 65, 150, gx + 155, 490, { stroke: '#ffffff', sw: 5, op: 0.16 })
            + rect(gx, 120, gw, 420, 'none', { sw: 5, stroke: '#2b2d42' });
          return b;
        };
        s += drawGlassBay(340, 505, 0);
        s += drawGlassBay(1465, 410, 1);

        // Center Accent Wall Behind Interview Board (x: 865..1445)
        s += rect(865, 95, 580, 465, '#d5dce4', { sw: 3, stroke: '#8d99ae' });

        // Wall Clock stuck at 9:00 PM (x: 965, y: 210)
        s += circ(965, 210, 52, '#2b2d42', { sw: 3 }) + circ(965, 210, 44, '#fffdf7', { sw: 2 })
          + line(965, 210, 940, 210, { stroke: '#1d3557', sw: 5 })   // hour hand -> 9
          + line(965, 210, 965, 174, { stroke: '#e63946', sw: 3.2 }) // minute hand -> 12
          + circ(965, 210, 4, '#2b2d42', { stroke: 'none' })
          + text(965, 240, '9:00 PM', { size: 13, fill: '#e63946' });

        // Framed Hypocritical Poster: "WE ARE A FAMILY ❤️" (No Overtime) at x: 1085..1410, y: 125..335
        if (familyGlow) {
          const gl = 0.55 + 0.35 * Math.sin(T * 7);
          s += rect(1073, 113, 349, 234, '#ffd166', { rx: 12, stroke: 'none', op: gl * 0.45 });
        }
        if (familyBroken) {
          const st = Math.sin(T * 18) > 0 ? '#e63946' : '#1d3557';
          s += rect(1073, 113, 349, 234, st, { rx: 12, stroke: 'none', op: 0.45 });
        }
        s += rect(1085, 125, 325, 210, '#5a3820', { sw: 4, rx: 6 })
          + rect(1099, 139, 297, 182, familyBroken ? '#ffe3e3' : '#fffdf5', { sw: 2 })
          + text(1248, 186, 'WE ARE A', { size: 30, fill: '#1d3557' })
          + text(1248, 234, 'FAMILY', { size: 42, fill: '#e63946' })
          + path('M 1248 270 C 1248 260 1234 252 1226 260 C 1218 268 1234 282 1248 292 C 1262 282 1278 268 1270 260 C 1262 252 1248 260 1248 270 Z', familyBroken ? '#5c6b7a' : '#e63946', { sw: 2 })
          + text(1248, 312, '* No Overtime *', { size: 15, fill: '#6c757d' });
        if (familyBroken) {
          s += path('M 1230 142 L 1252 195 L 1222 238 L 1258 318', 'none', { stroke: '#2b211b', sw: 4 });
        }

        // Tall Office Plant on far right
        s += rect(1785, 710, 62, 82, '#8d5b3e', { sw: 2.5 })
          + path('M 1816 710 Q 1775 615 1795 550 Q 1825 615 1816 710 Z M 1816 710 Q 1858 625 1848 560 Q 1818 625 1816 710 Z', '#2d6a4f', { sw: 2 });

        return s + extras(spec.extras, c, { y: 950, xs: [360, 1730], s: 0.9 });
      },
      fg: (c) => {
        const T = c?.T ?? 0;
        const st = c?.st ?? {};
        const anyBoardSit = !st || ['hr', 'co1', 'co2'].some(id => st[id]?.vis && st[id]?.sit) || Object.values(st).some(s => s.vis && s.sit && s.x >= 860);
        if (!anyBoardSit) return '';
        const dy = fl - 150, dh = 158;
        let f = shadowEll(1290, fl + 8, 435, 14)
          + rect(845, dy, 890, 24, '#5a3820', { sw: 2.8, rx: 4 })
          + rect(860, dy + 24, 860, dh - 24, '#3e2718', { sw: 2.6 })
          + rect(885, dy + 42, 810, dh - 58, 'none', { stroke: '#2b1a10', sw: 2 });

        // Old Smoking Printer on left corner of board desk ("ERROR: PAPER JAM")
        const px = 865, py = dy - 66;
        f += rect(px, py + 16, 104, 50, '#adb5bd', { sw: 2.4, rx: 4 })
          + rect(px + 12, py, 80, 18, '#ced4da', { sw: 2, rx: 3 })
          + path(`M ${px + 24} ${py + 16} L ${px + 28} ${py - 14} L ${px + 74} ${py - 8} L ${px + 72} ${py + 16} Z`, '#fffdf7', { sw: 2 }) // crooked jammed paper
          + rect(px + 14, py + 28, 76, 14, '#1d232a', { sw: 1.5, rx: 2 })
          + circ(px + 86, py + 52, 4.5, Math.sin(T * 8) > 0 ? '#e63946' : '#7a1c24', { stroke: 'none' })
          + text(px + 52, py + 39, 'PAPER JAM', { size: 9, fill: '#ff595e' });
        for (let i = 0; i < 3; i++) {
          const smY = py - 18 - ((T * 28 + i * 16) % 44);
          const smX = px + 52 + Math.sin(T * 3 + i * 2) * 8;
          f += circ(smX, smY, 7 + i * 2, '#9ca3af', { stroke: 'none', op: 0.48 });
        }

        // Co-interviewer notepads & folders
        f += rect(990, dy - 8, 64, 10, '#f1faee', { sw: 1.8 })
          + rect(1505, dy - 8, 68, 10, '#4ea8de', { sw: 1.8 });

        // HR Manager Coffee Mug with gentle steam
        f += rect(1135, dy - 30, 26, 30, '#e63946', { sw: 2.2, rx: 4 })
          + path(`M 1161 ${dy - 24} Q 1172 ${dy - 15} 1161 ${dy - 6}`, 'none', { stroke: '#e63946', sw: 3 })
          + path(`M 1144 ${dy - 36} q 4 -9 0 -18 M 1152 ${dy - 38} q -4 -9 0 -18`, 'none', { stroke: '#f8f9fa', sw: 2.2, op: 0.65 });

        // "HR MANAGER" Nameplate directly in front of HR (x: 1215..1345)
        f += path(`M 1212 ${dy} L 1222 ${dy - 32} L 1338 ${dy - 32} L 1348 ${dy} Z`, '#1d3557', { sw: 2.4 })
          + rect(1224, dy - 26, 112, 20, '#ffd166', { sw: 1.2, rx: 2 })
          + text(1280, dy - 11, 'HR MANAGER', { size: 13, fill: '#1d232a' });

        // Siam's CV folder on desk in front of HR
        f += rect(1375, dy - 10, 88, 12, '#4ea8de', { sw: 2, rx: 2 }) + rect(1382, dy - 14, 74, 5, '#ffffff', { sw: 1.4 });
        return f;
      },
    };
  },
  // 23. পাত্র দেখার সাজানো ড্রয়িং রুম (৯:১৬ ভার্টিক্যাল অপ্টিমাইজড: মুখোমুখি কাঠের সোফা ও ফুলের কুশন, কাঁচের টি-টেবিল, খাবার ও চা-ট্রে, ফ্যামিলি ফটো, দেয়াল ঘড়ি, ভারী পর্দার জানালা ও ২টি দরজা)
  patra_dekha_drawing_room: (spec) => {
    const fl = 985, sc = 1.34;
    const tblX = 875, tblW = 180, tblTopY = fl - 74; // glass tea table in center (x: 875..1055, top: 911)
    const drawCarvedSofa = (sx, sw, facingRight) => {
      // 2.5D 45-degree angled carved teak 2-seater sofa facing inward toward the center tea table
      const dir = facingRight ? 1 : -1;
      const xL = sx, xR = sx + sw;
      // Outer end sits slightly higher/further back (fl-90), inner end slightly lower/closer (fl-68)
      const ySeatL = facingRight ? fl - 90 : fl - 68;
      const ySeatR = facingRight ? fl - 68 : fl - 90;
      const yBackL = ySeatL - 156, yBackR = ySeatR - 156;
      const legBotL = facingRight ? fl - 8 : fl + 12;
      const legBotR = facingRight ? fl + 12 : fl - 8;
      const sideW = 28; // visible outer wooden side panel showing 45° rotation!

      let o = g(shadowEll(0, 0, sw * 0.56, 15), `translate(${sx + sw / 2} ${fl + 10}) rotate(${facingRight ? 5 : -5})`);
      // 4 turned wooden legs (outer-back slightly higher, inner-front slightly lower)
      o += box(xL + 14, ySeatL + 26, 15, legBotL - (ySeatL + 26), '#4a2e18', { sw: 2.2 })
        + box(xR - 29, ySeatR + 26, 15, legBotR - (ySeatR + 26), '#4a2e18', { sw: 2.2 });

      // Visible outer wooden side-frame panel (creates unmistakable 45-degree 3D angle!)
      if (facingRight) {
        o += path(`M ${xL - sideW} ${yBackL - 12} L ${xL + 8} ${yBackL + 4} L ${xL + 8} ${ySeatL + 38} L ${xL - sideW} ${ySeatL + 22} Z`, '#4d2e16', { sw: 2.6 });
        o += path(`M ${xL - sideW + 6} ${yBackL + 8} L ${xL + 2} ${yBackL + 20} L ${xL + 2} ${ySeatL + 18} L ${xL - sideW + 6} ${ySeatL + 6} Z`, '#6b4222', { sw: 1.8 });
      } else {
        o += path(`M ${xR - 8} ${yBackR + 4} L ${xR + sideW} ${yBackR - 12} L ${xR + sideW} ${ySeatR + 22} L ${xR - 8} ${ySeatR + 38} Z`, '#4d2e16', { sw: 2.6 });
        o += path(`M ${xR - 2} ${yBackR + 20} L ${xR + sideW - 6} ${yBackR + 8} L ${xR + sideW - 6} ${ySeatR + 6} L ${xR - 2} ${ySeatR + 18} Z`, '#6b4222', { sw: 1.8 });
      }

      // Angled carved wooden backrest frame
      o += path(`M ${xL} ${yBackL} L ${xR} ${yBackR} L ${xR} ${ySeatR + 12} L ${xL} ${ySeatL + 12} Z`, '#5c381c', { sw: 2.8 });
      o += path(`M ${xL + 10} ${yBackL + 10} L ${xR - 10} ${yBackR + 10} L ${xR - 10} ${yBackR + 24} L ${xL + 10} ${yBackL + 24} Z`, '#7a4d28', { sw: 2 });

      // Two angled upholstered tufted back cushions
      for (let i = 0; i < 2; i++) {
        const t0 = 0.06 + i * 0.45, t1 = t0 + 0.43;
        const px0 = xL + sw * t0, px1 = xL + sw * t1;
        const py0 = yBackL + (yBackR - yBackL) * t0 + 28, py1 = yBackL + (yBackR - yBackL) * t1 + 28;
        const by0 = ySeatL + (ySeatR - ySeatL) * t0 - 2, by1 = ySeatL + (ySeatR - ySeatL) * t1 - 2;
        o += path(`M ${px0} ${py0} L ${px1} ${py1} L ${px1} ${by1} L ${px0} ${by0} Z`, '#a69378', { sw: 2.4 });
        const mx = (px0 + px1) / 2, my = (py0 + by0 + py1 + by1) / 4;
        o += line(px0 + 16, my - 4, px1 - 16, my + dir * 2, { stroke: '#7a6850', sw: 1.6, op: 0.55 });
        o += circ(mx, my, 3.2, '#6b4222', { sw: 1.4 });
      }

      // Angled plush seat cushion deck & carved wooden front apron
      o += path(`M ${xL + 6} ${ySeatL} L ${xR - 6} ${ySeatR} L ${xR - 6} ${ySeatR + 34} L ${xL + 6} ${ySeatL + 34} Z`, '#8c795e', { sw: 2.5 });
      o += line((xL + xR) / 2, (ySeatL + ySeatR) / 2, (xL + xR) / 2, (ySeatL + ySeatR) / 2 + 34, { stroke: '#5c4b37', sw: 2, op: 0.7 });
      o += path(`M ${xL + 4} ${ySeatL + 30} L ${xR - 4} ${ySeatR + 30} L ${xR - 4} ${ySeatR + 48} L ${xL + 4} ${ySeatL + 48} Z`, '#5c381c', { sw: 2.6 });

      // Embroidered floral throw cushions angled along the sofa corners
      const drawFloralPillow = (px, py, rot, baseCol, petCol) => {
        let p = rect(-21, -21, 42, 42, baseCol, { sw: 2.2, rx: 10 });
        for (let a = 0; a < 6; a++) {
          const th = (a * Math.PI) / 3;
          p += ell(Math.cos(th) * 8, Math.sin(th) * 8, 5.8, 3.2, petCol, { sw: 1.2, tf: `rotate(${(a * 60).toFixed(0)} ${(Math.cos(th) * 8).toFixed(1)} ${(Math.sin(th) * 8).toFixed(1)})` });
        }
        p += circ(0, 0, 3.8, '#f4d35e', { sw: 1.3 });
        return g(p, `translate(${px} ${py}) rotate(${rot})`);
      };
      o += drawFloralPillow(xL + 42, ySeatL - 22, facingRight ? -12 : 8, '#8b2635', '#f2cc8f');
      o += drawFloralPillow(xR - 42, ySeatR - 22, facingRight ? -8 : 12, '#2a6f68', '#f4d35e');

      // Angled carved armrests (outer back-arm taller, inner front-arm sleek)
      o += path(`M ${xL - 12} ${ySeatL - 44} L ${xL + 16} ${ySeatL - 36} L ${xL + 16} ${ySeatL + 44} L ${xL - 12} ${ySeatL + 34} Z`, '#6b4222', { sw: 2.6 });
      o += path(`M ${xR - 16} ${ySeatR - 36} L ${xR + 12} ${ySeatR - 44} L ${xR + 12} ${ySeatR + 34} L ${xR - 16} ${ySeatR + 44} Z`, '#6b4222', { sw: 2.6 });
      return o;
    };
    return {
      floor: fl, sc, bw: W, indoor: true,
      slots: [1220, 700, 560, 1360, 385],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0, nt = isNight(spec), es = c?.envState ?? {};
        // Register 4 diagonal sofa seats (Left sofa angled 45° inward: ma @ 560 [back-left], baba @ 700 [front-right] | Right sofa: sajid @ 1220 [front-left], sajid_ma @ 1360 [back-right])
        L.ANCHOR.add('seat', { type: 'sofa', x: 568, y: fl, h: 88 });
        L.ANCHOR.add('seat', { type: 'sofa', x: 700, y: fl, h: 68 });
        L.ANCHOR.add('seat', { type: 'sofa', x: 1220, y: fl, h: 68 });
        L.ANCHOR.add('seat', { type: 'sofa', x: 1352, y: fl, h: 88 });
        // Register 2 doors: Inner hallway door (left: 385) for bride, Main door (right: 1535) for Sajid
        L.ANCHOR.add('door', { x: 385, y: fl, w: 132, h: 350, col: '#6d4428', leaves: 1 });
        L.ANCHOR.add('door', { x: 1535, y: fl, w: 142, h: 365, col: '#5a3821', leaves: 1 });

        const wallId = uid('pdrw'), flrId = uid('pdrf'), rugId = uid('pdrr');
        let s = `<defs>
          <linearGradient id="${wallId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f1e3"/><stop offset="1" stop-color="#e8dcc4"/></linearGradient>
          <linearGradient id="${flrId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9a87c"/><stop offset="1" stop-color="#a88458"/></linearGradient>
          <linearGradient id="${rugId}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7c222e"/><stop offset="0.5" stop-color="#942b39"/><stop offset="1" stop-color="#7c222e"/></linearGradient>
        </defs>`;
        // Generous overscan walls & floor so 9:16 vertical wide/low/high shots never expose blank bars
        s += rect(-500, -520, W + 1000, 1360, `url(#${wallId})`, { stroke: 'none' });
        // Subtle architectural wall panel frames for upscale Dhaka apartment depth
        for (const px of [240, 520, 1180, 1460]) {
          s += rect(px, 120, 210, 445, 'none', { stroke: '#d6c7ac', sw: 2.5, rx: 6 });
          s += rect(px + 12, 132, 186, 421, 'none', { stroke: '#e2d6be', sw: 1.4, rx: 4 });
        }
        // Subtle dado wood wainscoting along lower wall
        s += rect(-500, 620, W + 1000, 215, '#dfd3bc', { stroke: 'none' });
        s += rect(-500, 608, W + 1000, 14, '#7b4d2f', { sw: 2.2 });
        s += rect(-500, 816, W + 1000, 20, '#623c22', { sw: 2.2 });
        // Warm ceiling & cornice molding
        s += rect(-500, -520, W + 1000, 540, '#efe6d5', { stroke: 'none' });
        s += rect(-500, 14, W + 1000, 16, '#cbbba0', { sw: 2 });
        // Polished warm parquet/tile floor extending deep below
        s += rect(-500, 835, W + 1000, 820, `url(#${flrId})`, { stroke: '#2b211b', sw: 3 });
        for (let fx = -200; fx < W + 240; fx += 240) {
          s += line(fx, 835, fx + (fx - W / 2) * 0.35, 1620, { stroke: '#7a5938', sw: 1.5, op: 0.2 });
        }

        // Ceiling fan + warm glowing decorative chandelier/pendant lamps
        s += P.ceiling_fan(960, 74, 0.94, 390);
        s += pendantLamp(640, 28, 155, true, '#e8c47a') + pendantLamp(1280, 28, 155, true, '#e8c47a');
        LT.lamp(640, 225, 380, '#ffd88a', 0.42);
        LT.lamp(1280, 225, 380, '#ffd88a', 0.42);

        // Center-back tall Dhaka apartment window (805..1115, y: 245..535) positioned right in 9:16 sweet spot
        s += winBox(805, 245, 310, 290, spec, { curtain: '#7c222e', trees: true, frame: '#5c381c' });
        // Heavy draped maroon-gold valance & side tie-backs over window
        s += rect(782, 222, 356, 12, '#4a2e18', { sw: 2.2, rx: 5 });
        s += circ(782, 228, 9, '#d4a348', { sw: 2 }) + circ(1138, 228, 9, '#d4a348', { sw: 2 });
        s += path('M 792 234 Q 875 285 960 248 Q 1045 285 1128 234 L 1128 268 Q 1045 310 960 272 Q 875 310 792 268 Z', '#6b1d27', { sw: 2.2 });
        s += path('M 794 244 L 845 244 Q 828 390 842 548 L 788 548 Q 778 400 794 244 Z', '#7c222e', { sw: 2.4 });
        s += path('M 1126 244 L 1075 244 Q 1092 390 1078 548 L 1132 548 Q 1142 400 1126 244 Z', '#7c222e', { sw: 2.4 });
        s += rect(786, 410, 56, 12, '#d4a348', { sw: 1.8, rx: 4 }) + rect(1078, 410, 56, 12, '#d4a348', { sw: 1.8, rx: 4 });

        // Left-center: Old Family Photo Frame (562..708, y: 275..441)
        s += rect(562, 275, 146, 166, '#5c381c', { sw: 3, rx: 5 })
          + rect(576, 289, 118, 138, '#f5ecd7', { sw: 2 })
          + rect(584, 297, 102, 122, '#e2d1b3', { sw: 1.4 });
        // Warm vintage family portrait silhouettes inside frame
        s += circ(618, 339, 14, '#8d6b4f', { sw: 1.5 }) + path('M 596 401 Q 618 357 640 401 Z', '#6d4c33', { sw: 1.5 });
        s += circ(654, 347, 12, '#a37e5e', { sw: 1.5 }) + path('M 636 401 Q 654 363 672 401 Z', '#8c3b3b', { sw: 1.5 });
        s += circ(636, 375, 9, '#b58d6a', { sw: 1.3 }) + path('M 622 415 Q 636 387 650 415 Z', '#4f7a8a', { sw: 1.3 });

        // Right-center: Antique Round Wall Clock with animated ticking hands (1235, 340)
        s += circ(1235, 340, 52, '#5c381c', { sw: 3 }) + circ(1235, 340, 42, '#fbf7ec', { sw: 2.2 });
        for (let k = 0; k < 12; k++) {
          const a = (k * Math.PI) / 6;
          s += line(1235 + Math.sin(a) * 32, 340 - Math.cos(a) * 32, 1235 + Math.sin(a) * 38, 340 - Math.cos(a) * 38, { stroke: '#2b211b', sw: k % 3 === 0 ? 2.6 : 1.4 });
        }
        const minA = (T * 0.25) % (Math.PI * 2), secA = (T * Math.PI * 2) / 60;
        s += line(1235, 340, 1235 + Math.sin(minA) * 26, 340 - Math.cos(minA) * 26, { stroke: '#2b211b', sw: 3 });
        s += line(1235, 340, 1235 + Math.sin(secA) * 32, 340 - Math.cos(secA) * 32, { stroke: '#c9352b', sw: 1.6 });
        s += circ(1235, 340, 4, '#d4a348', { sw: 1.5 });

        // Crisp solid wooden doors + architrave frames (Left inner door @ 400, Right exit door @ 1520)
        const drawStaticDoorFrame = (dx, dw, dh, leafCol) => {
          const x0 = dx - dw / 2, y0 = fl - dh;
          let o = box(x0 - 12, y0 - 12, dw + 24, dh + 12, '#4a2e18', { sw: 2.6, rx: 4, k: 0.4 });
          o += rect(x0, y0, dw, dh, leafCol, { sw: 2.4 });
          const m = dw * 0.16, ph = dh * 0.36;
          o += rect(x0 + m, y0 + dh * 0.09, dw - m * 2, ph, shade(leafCol, 0.12), { sw: 1.8, rx: 3 });
          o += rect(x0 + m, y0 + dh * 0.54, dw - m * 2, ph, shade(leafCol, 0.12), { sw: 1.8, rx: 3 });
          o += circ(x0 + dw * 0.84, y0 + dh * 0.5, 4.5, '#d4a348', { sw: 1.5 });
          return o;
        };
        s += drawStaticDoorFrame(385, 132, 350, '#6d4428');
        s += drawStaticDoorFrame(1535, 142, 365, '#5a3821');
        // Brass indoor planter pots flanking the sofas cleanly (zero door overlap)
        s += plantPot(456, fl - 14, 0.72) + plantPot(1462, fl - 14, 0.72);

        // Woven ornate Bangladeshi center carpet under sofas & tea table
        s += ell(960, fl + 12, 425, 58, `url(#${rugId})`, { sw: 2.8 });
        s += ell(960, fl + 12, 375, 44, 'none', { stroke: '#e09f3e', sw: 2.4 });
        s += ell(960, fl + 12, 295, 30, '#f4d35e', { sw: 1.6, op: 0.22 });

        // Golden Pride Aura behind Baba (when envState.prideAura === true at 0:51-1:10)
        if (es.prideAura) {
          const ax = 700, ay = fl - 180;
          s += softGlow(ax, ay, 290, '#ffd166', 0.65, { core: '#fff3b0', mid: '#f4a261' });
          for (let r0 = 0; r0 < 12; r0++) {
            const ang = r0 * 30 + Math.sin(T * 2.4) * 5;
            s += g(path('M 0 0 L -22 -260 L 22 -260 Z', '#ffd166', { stroke: 'none', op: 0.24 }), `translate(${ax} ${ay}) rotate(${ang.toFixed(1)})`);
          }
        }

        // Two heavy carved wooden sofas angled 45° inward (left: 492..768, right: 1152..1428)
        s += drawCarvedSofa(474, 294, true);
        s += drawCarvedSofa(1152, 294, false);

        // Back legs & lower shelf of center glass tea table (tabletop + food rendered in fg)
        s += shadowEll(960, fl + 12, 132, 14);
        s += box(tblX + 18, tblTopY + 12, 12, fl - tblTopY - 4, '#4a2e18', { sw: 2 })
          + box(tblX + tblW - 30, tblTopY + 12, 12, fl - tblTopY - 4, '#4a2e18', { sw: 2 });
        s += rect(tblX + 20, fl - 28, tblW - 40, 8, '#a6cedb', { sw: 1.6, op: 0.55 });

        if (nt) s += indoorNight(W, [[640, 210, 420, '#ffd88a', 0.55], [1280, 210, 420, '#ffd88a', 0.55]]);
        return s + extras(spec.extras, c, { y: fl, xs: [460, 1460], s: 0.88 });
      },
      fg: (c) => {
        const T = c?.T ?? c?.t ?? 0, es = c?.envState ?? {};
        // Front legs + translucent tinted glass tea table top (x: 845..1075, top: tblTopY = fl - 78)
        let f = box(tblX + 10, tblTopY + 14, 14, fl - tblTopY + 2, '#5c381c', { sw: 2.2 })
          + box(tblX + tblW - 24, tblTopY + 14, 14, fl - tblTopY + 2, '#5c381c', { sw: 2.2 });
        // Rim & tinted glass tabletop surface
        f += rect(tblX - 4, tblTopY, tblW + 8, 15, '#5c381c', { sw: 2.4, rx: 4 });
        f += rect(tblX + 2, tblTopY - 6, tblW - 4, 10, '#cce6f0', { sw: 2, rx: 3, op: 0.82 });
        f += path(`M ${tblX + 22} ${tblTopY - 4} L ${tblX + 78} ${tblTopY - 4} L ${tblX + 58} ${tblTopY + 3} L ${tblX + 8} ${tblTopY + 3} Z`, '#ffffff', { stroke: 'none', op: 0.55 });
        // Food already on table: Sweets platter (left), Firni bowl (right), Water glasses
        f += g(PROPS.sweets_platter(), `translate(${tblX + 34} ${tblTopY - 12}) scale(0.70)`);
        f += g(PROPS.firni_bowl(), `translate(${tblX + tblW - 34} ${tblTopY - 10}) scale(0.70)`);
        f += g(PROPS.glass({}), `translate(${tblX + 68} ${tblTopY - 18}) scale(0.50)`);
        f += g(PROPS.glass({}), `translate(${tblX + tblW - 68} ${tblTopY - 18}) scale(0.50)`);
        // When Bride puts tea tray onto the table (envState.teaOnTable), render 5-cup steaming tea tray in center!
        if (es.teaOnTable) {
          f += g(PROPS.tea_tray({ t: T }), `translate(${tblX + tblW / 2} ${tblTopY - 14}) scale(0.80)`);
        }
        return f;
      },
    };
  },
  bachelor_mess_room: (spec) => {
    const fl = 995, sc = 1.55;
    return {
      floor: fl, sc, bw: W, indoor: true, slots: [740, 1180, 480, 1440],
      draw: (c) => {
        const nt = isNight(spec), T = c?.T ?? c?.t ?? 0;
        let s = roomShell(W, '#dfd8c8', '#c8bfa9', '#9b7b56', '#7e603f', 795);
        // Right wooden mess door
        s += box(1690, 290, 130, 505, '#5a3a22', { sw: 2.6, rx: 4 }) + rect(1706, 308, 98, 485, '#764d2d', { sw: 2.2 }) + circ(1786, 560, 5, '#d4a348', { sw: 1.4 });
        L.ANCHOR.add('door', { x: 1755, y: 795, w: 120, h: 500 });
        // Center-left Dhaka grilled window with soft natural daylight beam
        s += winBox(520, 150, 320, 270, spec, { grill: true, trees: true, curtain: '#8fa9b8' });
        if (!nt) {
          s += path('M 520 420 L 840 420 L 1060 995 L 380 995 Z', '#fff8d6', { stroke: 'none', op: 0.14 });
        }
        // Old Bangladeshi hanging wall calendar on center-right wall
        s += rect(960, 200, 140, 190, '#fbf8ef', { sw: 2.4, rx: 4 }) + rect(960, 200, 140, 48, '#c9352b', { sw: 2.2, rx: 4 })
          + text(1030, 232, '২০২৬', { size: 22, fill: '#fffdf5' });
        for (let r = 0; r < 4; r++) for (let col = 0; col < 5; col++) {
          s += rect(976 + col * 23, 268 + r * 26, 16, 16, col === 4 ? '#f4b8b8' : '#e6dfd0', { sw: 1, rx: 2 });
        }
        s += circ(1030, 192, 4, '#2b211b', { stroke: 'none' });
        // Wall hooks with hanging towel & shirt
        s += rect(1160, 290, 120, 16, '#5c3d24', { sw: 2, rx: 3 });
        s += path('M 1185 306 L 1222 306 L 1218 415 L 1189 415 Z', '#2a9d8f', { sw: 2 });
        // Left: Wooden bachelor single bed + messy pillow & blanket
        s += bed(110, 845, 420, '#4f6d8a');
        // Center seats for sitting conversation (left stool & right chair)
        s += chair(720, 840, '#6a4428', 1);
        s += chair(1235, 840, '#6a4428', -1);
        // Right study/mess table with water jug, book stack, and animated spinning table fan (tabletop at y = 700)
        s += table(1285, 830, 350, 130, '#7b5234');
        s += g(PROPS.water_jug(), 'translate(1355 676) scale(0.68)');
        s += g(PROPS.book_stack(), 'translate(1455 684) scale(0.72)');
        // Animated spinning table fan on right edge of tabletop
        const fanSpin = (T * 720) % 360;
        const fanOsc = Math.sin(T * 1.4) * 8;
        s += g(
          rect(-24, 34, 48, 10, '#264653', { sw: 2, rx: 4 }) +
          rect(-6, 8, 12, 28, '#3a5a6a', { sw: 2 }) +
          g(
            circ(0, -14, 30, '#d8eef2', { sw: 2.2, op: 0.45 }) +
            g(
              ell(0, -14, 24, 6, '#2a9d8f', { sw: 1.4 }) +
              ell(0, -14, 6, 24, '#2a9d8f', { sw: 1.4 }),
              `translate(0 -14) rotate(${fanSpin.toFixed(1)}) translate(0 14)`
            ) +
            circ(0, -14, 7, '#264653', { sw: 1.8 }),
            `translate(${fanOsc.toFixed(1)} 0)`
          ),
          'translate(1570 656)'
        );
        if (nt) s += indoorNight(W, [[680, 260, 420, '#ffd478', 0.6]]);
        return s + extras(spec.extras, c, { y: fl, xs: [460, 1440], s: 0.9 });
      },
    };
  },

  lively_restaurant: (spec) => {
    const fl = 995, sc = 1.48;
    const drawBgWaiter = (wx, wy, T) => {
      const walk = Math.sin(T * 3.4) * 5;
      return g(
        rect(-9, 10, 8, 28, '#1a1a1a', { sw: 1.6 }) + rect(1, 10, 8, 28, '#1a1a1a', { sw: 1.6 }) +
        rect(-12, -16, 24, 28, '#ffffff', { sw: 1.8, rx: 4 }) +
        rect(-12, -4, 24, 20, '#1a1a1a', { sw: 1.6, rx: 2 }) +
        circ(0, -28, 11, '#e3ad78', { sw: 1.8 }) +
        path('M -11 -31 Q 0 -43 11 -31 Z', '#1a1a1a', { sw: 1.4 }) +
        ell(18, -14 + walk * 0.2, 16, 4, '#5a3a24', { sw: 1.6 }) +
        rect(12, -23 + walk * 0.2, 10, 8, '#e9c46a', { sw: 1.2, rx: 2 }),
        `translate(${(wx + Math.sin(T * 0.55) * 42).toFixed(1)} ${wy})`
      );
    };
    return {
      floor: fl, sc, bw: W, indoor: true, slots: [600, 1340, 880, 1080],
      draw: (c) => {
        const T = c?.T ?? c?.t ?? 0;
        const nt = spec.time !== 'day' && spec.time !== 'morning';
        let s = `<defs><filter id="restMidBlur" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.6"/></filter></defs>`;
        // Layer 1 (Background): Exposed Brick Wall + Dark Restaurant Floor
        s += roomShell(W, '#5c2c22', '#441f18', '#5c3c2a', '#442b1d', 795);
        for (let r = 0; r < 14; r++) {
          const y = 30 + r * 54, off = (r % 2) * 58;
          for (let x = -40 + off; x < W; x += 116) {
            if ((x + r * 37) % 3 === 0) s += rect(x, y, 106, 44, '#6d3629', { sw: 1.1, stroke: '#3a1b14', op: 0.42, rx: 3 });
          }
        }
        // Large glass windows (left & right) showing Dhaka evening traffic bokeh lights outside
        const drawBokehWindow = (wx, wy, ww, wh, seedOff) => {
          let w = rect(wx, wy, ww, wh, '#121829', { sw: 4, stroke: '#2b211b', rx: 6 });
          for (let i = 0; i < 12; i++) {
            const bx = wx + 28 + ((i * 67 + T * (18 + (i % 3) * 11) + seedOff) % (ww - 56));
            const by = wy + wh * 0.45 + ((i * 29) % (wh * 0.45));
            const bc = ['#ff4d6d', '#ffd166', '#ff9f1c', '#f8f9fa', '#00f5d4'][i % 5];
            const br = 8 + (i % 4) * 5 + Math.sin(T * 2.5 + i) * 2;
            w += circ(bx, by, Math.max(4, br), bc, { stroke: 'none', op: 0.45 });
          }
          w += line(wx + ww / 2, wy, wx + ww / 2, wy + wh, { stroke: '#2b211b', sw: 5 });
          w += line(wx, wy + wh * 0.55, wx + ww, wy + wh * 0.55, { stroke: '#2b211b', sw: 4 });
          w += path(`M ${wx + 14} ${wy + 14} L ${wx + 80} ${wy + 14} L ${wx + 32} ${wy + wh - 14} L ${wx + 14} ${wy + wh - 14} Z`, '#ffffff', { stroke: 'none', op: 0.08 });
          return w;
        };
        s += drawBokehWindow(70, 145, 360, 360, 10) + drawBokehWindow(1490, 145, 360, 360, 90);
        // Warm Neon Sign: GOOD FOOD, GOOD MOOD (right-center wall)
        const pulse = 0.85 + 0.15 * Math.sin(T * 3.5);
        s += g(
          rect(-195, -42, 390, 84, '#241418', { rx: 14, sw: 3, stroke: '#2b211b' }) +
          rect(-187, -34, 374, 68, 'none', { rx: 10, sw: 3.2, stroke: '#ff758f', op: pulse }) +
          text(0, 10, 'GOOD FOOD, GOOD MOOD', { size: 22, fill: '#ffd166' }),
          'translate(1220 205)'
        );
        // Center-Back: Modern Cash & Coffee Counter + Chalkboard Menu (BBQ | STEAK | PASTA | COFFEE)
        s += rect(560, 120, 440, 165, '#1e2824', { sw: 5, stroke: '#5a3a22', rx: 6 }) +
          text(780, 168, 'MENU', { size: 22, fill: '#ffd166' }) +
          line(610, 184, 950, 184, { stroke: '#e9c46a', sw: 1.8, op: 0.65 }) +
          text(780, 224, 'BBQ | STEAK | PASTA | COFFEE', { size: 22, fill: '#f8f9fa' }) +
          text(780, 258, 'Freshly Grilled & Brewed Daily', { size: 15, fill: '#a8dadc' });
        // Background Cashier & Barista working behind counter
        const barBob = Math.sin(T * 3.2) * 3;
        s += g(rect(-14, -20, 28, 36, '#264653', { sw: 2, rx: 4 }) + circ(0, -34, 13, '#ecb886', { sw: 2 }) + path('M -13 -37 Q 0 -52 13 -37 Z', '#1a1a1a', { sw: 1.4 }), `translate(660 ${(500 + barBob).toFixed(1)})`);
        s += g(rect(-14, -20, 28, 36, '#2a9d8f', { sw: 2, rx: 4 }) + circ(0, -34, 13, '#e3ad78', { sw: 2 }) + path('M -13 -37 Q 0 -52 13 -37 Z', '#2b211b', { sw: 1.4 }), `translate(1060 ${(502 - barBob).toFixed(1)})`);
        // Counter base, Espresso Machine, Glass Pastry Display & Cash Register
        s += rect(520, 520, 760, 275, '#4a2e1d', { sw: 3 }) + rect(505, 505, 790, 22, '#7b4d2f', { sw: 2.6, rx: 3 });
        // Espresso machine
        s += rect(605, 420, 96, 85, '#6c757d', { sw: 2.4, rx: 5 }) + rect(622, 444, 62, 34, '#343a40', { sw: 1.8 }) + circ(653, 434, 6, '#e63946', { sw: 1.4 });
        // Glass pastry/cake display case
        s += rect(770, 405, 210, 100, '#d8eff6', { sw: 2.4, rx: 5, op: 0.72 }) +
          line(772, 456, 978, 456, { stroke: '#8fa9b8', sw: 2 }) +
          rect(795, 474, 42, 24, '#f4a261', { sw: 1.6, rx: 3 }) + rect(856, 474, 42, 24, '#e76f51', { sw: 1.6, rx: 3 }) + rect(916, 474, 42, 24, '#e9c46a', { sw: 1.6, rx: 3 }) +
          rect(805, 426, 44, 24, '#ff758f', { sw: 1.6, rx: 3 }) + rect(876, 426, 44, 24, '#ffd166', { sw: 1.6, rx: 3 });
        // Cash register
        s += rect(1035, 448, 72, 57, '#2b2d42', { sw: 2.2, rx: 4 }) + rect(1048, 422, 46, 26, '#4cc9f0', { sw: 2, rx: 3 });
        // Hanging warm amber pendant lights
        for (const px of [310, 720, 1140, 1590]) s += pendantLamp(px, 0, 155, true, '#e9c46a');

        // Layer 2 (Midground, softly blurred): Couple talking, Friends eating pizza/burger, Mid Waiter, Partitions & Plants
        let mid = '';
        // Mid-left table: Couple chatting
        mid += rect(180, 745, 220, 16, '#5c3820', { sw: 2.2, rx: 4 }) + rect(282, 761, 16, 74, '#3d2414', { sw: 2 });
        const nodA = Math.sin(T * 2.6) * 3, nodB = Math.cos(T * 2.4) * 3;
        mid += g(rect(-14, -22, 28, 36, '#457b9d', { sw: 2, rx: 5 }) + circ(0, -34, 13, '#e3ad78', { sw: 2 }), `translate(215 ${(755 + nodA).toFixed(1)})`);
        mid += g(rect(-14, -22, 28, 36, '#e76f51', { sw: 2, rx: 5 }) + circ(0, -34, 13, '#f0c38e', { sw: 2 }), `translate(365 ${(755 + nodB).toFixed(1)})`);
        mid += rect(255, 724, 18, 22, '#e63946', { sw: 1.5, rx: 3 }) + rect(308, 724, 18, 22, '#2a9d8f', { sw: 1.5, rx: 3 });
        // Mid-center-right table: Friends eating pizza/burgers
        mid += rect(860, 745, 260, 16, '#5c3820', { sw: 2.2, rx: 4 }) + rect(982, 761, 16, 74, '#3d2414', { sw: 2 });
        mid += g(rect(-14, -22, 28, 36, '#e9c46a', { sw: 2, rx: 5 }) + circ(0, -34, 13, '#ecb886', { sw: 2 }), `translate(895 ${(755 + nodB).toFixed(1)})`);
        mid += g(rect(-14, -22, 28, 36, '#264653', { sw: 2, rx: 5 }) + circ(0, -34, 13, '#d39c68', { sw: 2 }), `translate(990 ${(755 + nodA).toFixed(1)})`);
        mid += g(rect(-14, -22, 28, 36, '#2a9d8f', { sw: 2, rx: 5 }) + circ(0, -34, 13, '#f0c38e', { sw: 2 }), `translate(1085 ${(755 - nodA).toFixed(1)})`);
        mid += ell(990, 738, 36, 8, '#f4d35e', { sw: 1.8 }); // pizza platter
        // Background waiter serving with tray
        mid += drawBgWaiter(1290, 795, T);
        // Wooden partitions & indoor snake/money plants
        mid += rect(435, 700, 16, 135, '#5a3a22', { sw: 2 }) + plantPot(452, 835, 0.85);
        mid += rect(1425, 700, 16, 135, '#5a3a22', { sw: 2 }) + plantPot(1442, 835, 0.85);
        s += g(mid, null, { filter: 'url(#restMidBlur)', op: 0.88 });

        // Seat anchors for Sajib (left table: 600), Nabil opposite Sajib (880), and Nabil corner table (1340)
        L.ANCHOR.add('seat', { type: 'chair', x: 600, y: fl, h: 86 });
        L.ANCHOR.add('seat', { type: 'chair', x: 880, y: fl, h: 86 });
        L.ANCHOR.add('seat', { type: 'chair', x: 1340, y: fl, h: 86 });
        if (nt) s += indoorNight(W, [[310, 195, 420, '#ffd478', 0.55], [720, 195, 460, '#ffd478', 0.65], [1140, 195, 460, '#ffd478', 0.65], [1590, 195, 420, '#ffd478', 0.55]], { tint: '#1b110d', op: 0.34 });
        return s;
      },
      fg: (c) => {
        const T = c?.T ?? c?.t ?? 0, es = c?.envState ?? {};
        const tblTopY = fl - 102;
        const rusticTable = (tx, tw) => {
          let t = box(tx + 18, tblTopY + 14, 16, fl - tblTopY - 12, '#3d2414', { sw: 2.2 })
            + box(tx + tw - 34, tblTopY + 14, 16, fl - tblTopY - 12, '#3d2414', { sw: 2.2 });
          t += box(tx, tblTopY, tw, 18, '#6a4024', { sw: 2.6, rx: 4, grain: 'h' });
          t += rect(tx + 4, tblTopY + 2, tw - 8, 5, '#8a5836', { stroke: 'none', op: 0.45 });
          return t;
        };
        let f = '';
        // Left Foreground Table (Sajib's Table: x = 440..840)
        f += rusticTable(440, 400);
        // Tissue box, sauce bottle, fork & plate
        f += rect(462, tblTopY - 24, 34, 24, '#f8f9fa', { sw: 2, rx: 3 }) + path('M 472 -24 Q 479 -34 486 -24', '#ffffff', { sw: 1.4 });
        f += g(rect(-5, -24, 10, 24, '#d62828', { sw: 1.8, rx: 3 }) + path('M -2 -24 L 0 -32 L 2 -24 Z', '#d62828', { sw: 1.4 }), `translate(514 ${tblTopY})`);
        f += g(PROPS.smartphone(), `translate(548 ${tblTopY - 6}) rotate(78) scale(0.45)`);
        // Steaming Prawn BBQ Platter + Iced Coke Glass with straw + French Fries
        f += g(PROPS.prawn_bbq({ t: T }), `translate(640 ${tblTopY - 8}) scale(1.05)`);
        f += g(PROPS.coke_glass(), `translate(734 ${tblTopY - 18}) scale(0.95)`);
        f += g(PROPS.french_fries(), `translate(792 ${tblTopY - 14}) scale(0.85)`);
        // If Nabil's royal order is placed/served on table
        if (es.orderServed) {
          f += g(PROPS.beef_steak({ t: T }), `translate(822 ${tblTopY - 10}) scale(0.85)`);
          f += g(PROPS.chicken_pasta({ t: T }), `translate(760 ${tblTopY - 6}) scale(0.82)`);
          f += g(PROPS.iced_coffee(), `translate(705 ${tblTopY - 16}) scale(0.75)`);
        }

        // Right Foreground Corner Table (Nabil's Table: x = 1210..1490)
        f += rusticTable(1210, 280);
        f += g(PROPS.porcelain_cup({ t: T }), `translate(1310 ${tblTopY - 10}) scale(0.9)`);
        f += rect(1385, tblTopY - 22, 32, 22, '#f8f9fa', { sw: 2, rx: 3 });
        f += g(rect(-5, -22, 10, 22, '#e76f51', { sw: 1.8, rx: 3 }), `translate(1438 ${tblTopY})`);
        return f;
      },
    };
  },

  // Bangladeshi Waj Mahfil Night Field + Raised Stage (3840px wide: Stage 240..1680, Field Crowd 1780..3660)
  waj_mahfil: (sp) => {
    const fl = 995, bw = 3840, stY = 785;
    const PANJABI = ['#e63946', '#2a9d8f', '#1d3557', '#f4a261', '#f8f9fa', '#6d4c41', '#457b9d', '#e9c46a', '#52b788', '#9b2226', '#3d5a80', '#bc6c25'];
    const PAJAMA = ['#f8fafc', '#e2e8f0', '#f1ece0', '#d8e2dc', '#cbd5e1'];
    const KOTI = ['#1b263b', '#581845', '#1b4332', '#7f1d1d', '#3f3f46'];
    const TUPI = ['#ffffff', '#f8f9fa', '#e9d8a6', '#d8f3dc', '#caf0f8', '#fde4cf', '#334155', '#7f1d1d'];
    const SKIN = ['#c88e64', '#b87c52', '#d49e74', '#a86e48', '#e3ad78'];
    const HAIR = ['#1f1a17', '#2c221e', '#4a3728', '#8d867e', '#cfc9bd'];
    const drawCrowdPerson = (x, y, s, idx, reactMode, T, focusX = 2700, dim = false, o = {}) => {
      const pCol = o.panjabi ?? PANJABI[idx % PANJABI.length];
      const pjCol = o.pajama ?? PAJAMA[(idx * 5) % PAJAMA.length];
      const tCol = o.tupi ?? TUPI[(idx * 3) % TUPI.length];
      const sk = o.skin ?? SKIN[(idx * 7) % SKIN.length];
      const hCol = HAIR[(idx * 11) % HAIR.length];
      const ph = idx * 0.73;
      const isLaugh = reactMode === 'laugh';
      const isHands = reactMode === 'hands_up' || reactMode === 'cheer_high';
      const isHigh = reactMode === 'cheer_high';
      const bounce = isHigh ? Math.abs(Math.sin(T * 10 + ph)) * 8 : isLaugh ? Math.abs(Math.sin(T * 12 + ph)) * 6 : Math.sin(T * 2 + ph) * 1.2;
      const tilt = isLaugh ? Math.sin(T * 11 + ph) * 5 : 0;
      const lookDir = reactMode === 'look_youth' ? Math.sign(focusX - x) : (o.lookDir ?? -1);
      const faceKind = idx % 4; // 0: round, 1: oval, 2: chubby, 3: jaw
      const beardKind = o.beard ?? (idx % 5); // 0: none, 1: short black, 2: full black, 3: grey elder, 4: stubble
      const hasGlasses = o.glasses ?? (idx % 7 === 2);
      const hasKoti = o.koti ?? (idx % 6 === 1);
      const hatKind = o.hatKind ?? (idx % 9 === 0 ? 'bare' : idx % 9 === 4 ? 'kufi' : idx % 9 === 7 ? 'cap' : 'tupi');

      let out = ell(0, 4, 24, 7, '#141a10', { stroke: 'none', op: 0.35 });
      // Folded pajama/lungi knees at bottom
      out += ell(-12, 0, 14, 7, pjCol, { sw: 1.8 }) + ell(12, 0, 14, 7, pjCol, { sw: 1.8 });
      // Seated shoulders & panjabi torso (with placket & optional koti/waistcoat)
      out += path('M -21 -2 Q -25 -30 -15 -42 L 15 -42 Q 25 -30 21 -2 Z', pCol, { sw: 2.2 });
      out += path('M 0 -40 L 0 -16', 'none', { stroke: '#2b211b', sw: 1.5, op: 0.55 });
      if (hasKoti) {
        const kc = KOTI[idx % KOTI.length];
        out += path('M -15 -41 L -5 -41 L -3 -6 L -19 -6 Z M 15 -41 L 5 -41 L 3 -6 L 19 -6 Z', kc, { sw: 1.8 });
      }
      // Arms: resting on knees, chin-listening pose, or raised laughing/cheering
      if (isHands) {
        const wave = Math.sin(T * 13 + ph) * 4;
        out += path(`M -16 -34 Q -26 -58 ${-18 + wave} -76`, 'none', { stroke: pCol, sw: 8.5, cap: 'round' })
          + path(`M -16 -34 Q -26 -58 ${-18 + wave} -76`, 'none', { stroke: '#2b211b', sw: 2 })
          + circ(-18 + wave, -78, 5, sk, { sw: 1.8 });
        if (isHigh || idx % 2 === 0) {
          out += path(`M 16 -34 Q 26 -58 ${18 - wave} -76`, 'none', { stroke: pCol, sw: 8.5, cap: 'round' })
            + path(`M 16 -34 Q 26 -58 ${18 - wave} -76`, 'none', { stroke: '#2b211b', sw: 2 })
            + circ(18 - wave, -78, 5, sk, { sw: 1.8 });
        }
      } else if (idx % 5 === 3 && !isLaugh) {
        // Thoughtful listener hand near chin/lap
        out += path('M -16 -32 Q -22 -14 -8 -6', 'none', { stroke: pCol, sw: 7, cap: 'round' })
          + path('M 16 -32 Q 20 -18 10 -34', 'none', { stroke: pCol, sw: 7, cap: 'round' })
          + circ(8, -36, 4.2, sk, { sw: 1.5 });
      } else {
        out += path('M -17 -32 Q -20 -14 -10 -4 M 17 -32 Q 20 -14 10 -4', 'none', { stroke: pCol, sw: 6.5, cap: 'round' });
      }
      // Varied Face Geometry
      const hx = lookDir * 2.5;
      if (faceKind === 1) out += ell(hx, -54, 12, 15, sk, { sw: 2.1 });
      else if (faceKind === 2) out += ell(hx, -53, 15, 13.5, sk, { sw: 2.1 });
      else if (faceKind === 3) out += path(`M ${hx - 12} -64 Q ${hx} -69 ${hx + 12} -64 L ${hx + 11} -44 Q ${hx} -38 ${hx - 11} -44 Z`, sk, { sw: 2.1 });
      else out += circ(hx, -53, 13.5, sk, { sw: 2.1 });

      // Beards & Mustaches
      if (beardKind === 1) out += path(`M ${hx - 10} -48 Q ${hx} -37 ${hx + 10} -48 Q ${hx} -42 ${hx - 10} -48 Z`, '#1f1a17', { sw: 1.4 });
      else if (beardKind === 2) out += path(`M ${hx - 11} -49 Q ${hx} -31 ${hx + 11} -49 Q ${hx} -42 ${hx - 11} -49 Z`, '#1f1a17', { sw: 1.6 });
      else if (beardKind === 3) out += path(`M ${hx - 11} -49 Q ${hx} -29 ${hx + 11} -49 Q ${hx} -42 ${hx - 11} -49 Z`, '#d6d3cd', { sw: 1.6 });
      else if (beardKind === 4) out += path(`M ${hx - 9} -47 Q ${hx} -40 ${hx + 9} -47`, 'none', { stroke: '#4a3728', sw: 2.6, op: 0.45, cap: 'round' });

      // Headwear (tupi, kufi, cap, or natural bare hair)
      if (hatKind === 'bare') {
        out += path(`M ${hx - 12} -58 Q ${hx} -74 ${hx + 12} -58 Q ${hx} -64 ${hx - 12} -58 Z`, hCol, { sw: 1.8 });
      } else if (hatKind === 'kufi') {
        out += path(`M ${hx - 13} -58 L ${hx - 11} -71 Q ${hx} -75 ${hx + 11} -71 L ${hx + 13} -58 Z`, tCol, { sw: 2 })
          + line(hx - 11, -61, hx + 11, -61, { stroke: '#d4af37', sw: 2 });
      } else if (hatKind === 'cap') {
        out += path(`M ${hx - 13} -58 Q ${hx} -73 ${hx + 13} -58 Z`, tCol, { sw: 2 })
          + path(`M ${hx + lookDir * 4} -58 L ${hx + lookDir * 19} -55`, 'none', { stroke: tCol, sw: 3.5, cap: 'round' });
      } else {
        out += path(`M ${hx - 12.5} -58 Q ${hx} -75 ${hx + 12.5} -58 Q ${hx} -62 ${hx - 12.5} -58 Z`, tCol, { sw: 2 });
      }

      // Expressive Eyes, Brows, Glasses & Laughing/Smiling Mouth
      const ex = hx + lookDir * 3;
      if (isLaugh) {
        out += path(`M ${ex - 6} -54 Q ${ex - 3.5} -57 ${ex - 1} -54 M ${ex + 1} -54 Q ${ex + 3.5} -57 ${ex + 6} -54`, 'none', { stroke: '#2b211b', sw: 2, cap: 'round' });
      } else {
        out += circ(ex - 3.5, -54, 1.6, '#2b211b', { stroke: 'none' }) + circ(ex + 3.5, -54, 1.6, '#2b211b', { stroke: 'none' });
      }
      if (hasGlasses) {
        out += circ(ex - 3.5, -54, 4.2, 'none', { stroke: '#2b211b', sw: 1.4 })
          + circ(ex + 3.5, -54, 4.2, 'none', { stroke: '#2b211b', sw: 1.4 })
          + line(ex - 0.5, -54, ex + 0.5, -54, { stroke: '#2b211b', sw: 1.2 });
      }
      if (isLaugh || isHands) out += ell(ex, -46, 4.6, 3.6, '#4a1818', { sw: 1.2 });
      else if (idx % 3 === 0) out += path(`M ${ex - 3} -46 Q ${ex} -44 ${ex + 3} -46`, 'none', { stroke: '#2b211b', sw: 1.4, cap: 'round' });
      return g(out, `translate(${x.toFixed(1)} ${(y - bounce).toFixed(1)}) scale(${s}) rotate(${tilt.toFixed(1)} 0 -30)`, dim ? { op: 0.78 } : undefined);
    };
    const micHorn = (x, y, dir = 1) => g(
      rect(-4, 0, 8, 92, '#7b5536', { sw: 2 })
      + path(`M 0 18 L ${dir * 26} 6 L ${dir * 62} -14 L ${dir * 62} 32 L ${dir * 26} 18 Z`, '#e5e7eb', { sw: 2.4 })
      + ell(dir * 62, 9, 7, 23, '#94a3b8', { sw: 2.2 })
      + circ(dir * 60, 9, 4, '#334155', { stroke: 'none' }),
      `translate(${x} ${y})`
    );
    const flowerGarland = (x1, x2, y, dip = 44) => {
      let f = path(`M ${x1} ${y} Q ${(x1 + x2) / 2} ${y + dip} ${x2} ${y}`, 'none', { stroke: '#2d6a4f', sw: 5.5 });
      const cols = ['#ff9f1c', '#e63946', '#ffd166', '#ff4d6d'];
      for (let i = 1; i < 18; i++) {
        const t = i / 18, fx = x1 + (x2 - x1) * t, fy = y + Math.sin(t * Math.PI) * dip * 0.52;
        f += circ(fx, fy, 8, cols[i % cols.length], { sw: 1.6 });
      }
      return f;
    };
    // DSLR/Video Camera on Tripod + Shotgun Mic + LED Light (placed on stage side)
    const videoCameraRig = (x, y, dir = 1, T = 0) => {
      const recPulse = (0.45 + 0.55 * Math.abs(Math.sin(T * 5))).toFixed(2);
      let cam = '';
      // 3 Tripod Legs
      cam += line(0, -108, -32, 0, { stroke: '#1e293b', sw: 5.5 })
        + line(0, -108, 32, 0, { stroke: '#1e293b', sw: 5.5 })
        + line(0, -108, 0, 6, { stroke: '#334155', sw: 5 })
        + rect(-16, -116, 32, 12, '#475569', { rx: 3, sw: 2 });
      // Camera Body + Telephoto Lens + Flip-out Screen + Shotgun Mic
      const head = rect(-24, -152, 48, 34, '#111827', { rx: 5, sw: 2.5 })
        + rect(dir > 0 ? 22 : -44, -147, 22, 22, '#334155', { rx: 3, sw: 2.2 })
        + ell(dir > 0 ? 45 : -45, -136, 4, 11, '#38bdf8', { sw: 1.8 })
        + rect(dir > 0 ? -42 : 20, -146, 18, 14, '#0ea5e9', { rx: 2, sw: 1.8 }) // flip LCD
        + circ(-10, -143, 4, '#ef4444', { stroke: '#7f1d1d', sw: 1.2, op: recPulse }) // blinking REC light
        + rect(-14, -166, 28, 10, '#334155', { rx: 4, sw: 1.8 }) // shotgun mic
        + rect(dir > 0 ? 12 : -22, -167, 10, 12, '#475569', { rx: 3, sw: 1.5 });
      return g(cam + head, `translate(${x} ${y})`);
    };
    // Tall Condenser / Boom Microphone Stand on Stage
    const micStand = (x, y, dir = -1) => g(
      ell(0, 0, 22, 6, '#1e293b', { sw: 2 })
      + line(0, 0, 0, -148, { stroke: '#334155', sw: 4.5 })
      + line(0, -145, dir * 34, -165, { stroke: '#475569', sw: 3.5 })
      + ell(dir * 38, -167, 8, 5, '#dc2626', { sw: 1.8 }),
      `translate(${x} ${y})`
    );
    return {
      floor: fl, sc: 1.48, bw, walk: true, noFloorMat: true,
      slots: [960, 2660, 520, 1210],
      zones: [{ id: 'stage', x: 240, x2: 1680, elev: 238, yOff: 0, kind: 'platform' }],
      draw: (c) => {
        const T = c?.T ?? 0, es = c?.envState ?? {}, cr = es.crowdReact ?? 'listen';
        // Register Hujur's ornate chair anchor on the elevated stage
        L.ANCHOR.add('seat', { type: 'chair', x: 960, y: fl, h: 74, elev: 222, zone: 'stage' });
        let s = sky('night', bw, 650, c);
        // Extended night sky + full 3840px colorful Pandal / Shamiyana overhead (y = -420..240 for 9:16 framing)
        s += rect(-200, -480, bw + 400, 680, '#101830', { stroke: 'none' });
        // Shamiyana striped drapes (red, royal blue, cream)
        const stripes = ['#b52b2b', '#f4efe3', '#1d4e89', '#f4efe3'];
        for (let x = -120, i = 0; x < bw + 120; x += 160, i++) {
          s += rect(x, -440, 160, 640, stripes[i % stripes.length], { stroke: '#2b211b', sw: 2.2, op: 0.92 });
        }
        // Dark night ambiance over ceiling folds + horizontal pandal beams & glowing tube lights
        s += rect(-200, -440, bw + 400, 570, '#0a1022', { stroke: 'none', op: 0.36 });
        s += rect(-100, 155, bw + 200, 34, '#6b4628', { sw: 2.8 });
        // Scalloped colorful pandal valance border at y=189..238
        let val = '';
        for (let x = -60, i = 0; x < bw + 60; x += 120, i++) {
          const vc = i % 3 === 0 ? '#d62828' : i % 3 === 1 ? '#1d4e89' : '#f4efe3';
          val += path(`M ${x} 189 Q ${x + 60} 252 ${x + 120} 189 Z`, vc, { sw: 2.4 });
        }
        s += val;
        // Glowing Tube Lights along pandal beam
        for (let lx = 260; lx < bw - 160; lx += 520) {
          s += softGlow(lx + 70, 178, 165, '#eef7ff', 0.5, { mid: '#93c5fd' });
          s += rect(lx, 170, 140, 12, '#ffffff', { rx: 6, sw: 2 });
        }
        // Twinkling Fairy Lights (মরিচবাতি) in multi-tier swags across pandal
        for (let x = 0; x < bw; x += 480) {
          s += fairyLights(x, x + 480, 198, 54, true, 48);
          s += fairyLights(x, x + 480, 54, 46, true, 64);
          if (x >= 1680) s += fairyLights(x, x + 480, 385, 42, true, 54);
        }

        // Grassy open field ground + distant treeline silhouettes
        s += ground(640, '#2a4a24', '#1d3618', bw);
        for (const tx of [90, 1730, 3720]) s += P.tree(tx, 660, 1.15, '#1e3c1e');

        // Bamboo Pandal Poles + White-Silver Mic Horns (মাইকের হর্ন)
        for (const [px, hd] of [[240, 1], [1680, -1], [2080, 1], [2660, 1], [3260, -1]]) {
          s += rect(px - 11, 180, 22, 540, '#7c5532', { sw: 2.6 });
          s += micHorn(px, 248, hd);
        }
        // Warm illuminated distant mahfil backdrop drape behind the field crowd so 9:16 sky isn't empty
        s += rect(1740, 440, 1960, 210, '#13283c', { stroke: '#2b211b', sw: 2.2, op: 0.72 });
        for (let lx = 1880; lx < 3600; lx += 340) {
          s += softGlow(lx, 495, 115, '#ffd97a', 0.44, { mid: '#ff9b38' });
          s += rect(lx - 48, 456, 96, 10, '#fff7d6', { rx: 5, sw: 1.6 });
        }

        // ---------------- STAGE SIDE (x = 240..1680) ----------------
        // Back Islamic Calligraphy & Floral Stage Banner
        s += rect(340, 195, 1240, 445, '#093429', { sw: 3.4, rx: 12 });
        s += rect(356, 210, 1208, 414, 'none', { stroke: '#d4af37', sw: 3.2, rx: 8 });
        // Rich Velvet Stage Curtain Wings + Golden Ties on left & right of banner
        for (const [cx0, d] of [[340, 1], [1580, -1]]) {
          s += path(`M ${cx0} 195 L ${cx0 + d * 88} 195 Q ${cx0 + d * 64} 420 ${cx0 + d * 94} 640 L ${cx0} 640 Z`, '#7f1d1d', { sw: 2.8 });
          s += path(`M ${cx0 + d * 24} 210 Q ${cx0 + d * 50} 410 ${cx0 + d * 34} 635`, 'none', { stroke: '#450a0a', sw: 3, op: 0.5 });
        }
        // Central Mughal Arch + Golden Filigree Pillars + Crescent & Star Emblem
        for (const px of [726, 1194]) {
          s += rect(px - 10, 340, 20, 270, '#b45309', { sw: 2.2, stroke: '#ffd166' });
          s += circ(px, 336, 13, '#d4af37', { sw: 2.2 });
        }
        s += path('M 738 614 L 738 354 Q 738 242 960 218 Q 1182 242 1182 354 L 1182 614 Z', '#134e4a', { sw: 3.2, stroke: '#ffd166' });
        s += path('M 754 606 L 754 360 Q 754 260 960 236 Q 1166 260 1166 360 L 1166 606 Z', 'none', { sw: 1.8, stroke: '#d4af37', op: 0.7 });
        s += path('M 946 254 A 22 22 0 1 0 974 282 A 17 17 0 1 1 946 254 Z', '#ffd166', { sw: 1.8 });
        s += circ(972, 258, 4.5, '#ffd166', { stroke: 'none' });
        // Warm Golden Stage Spotlights & Hanging Chandeliers
        for (const lx of [530, 960, 1390]) {
          s += softGlow(lx, 250, 140, '#ffe8a3', 0.42, { mid: '#fbbf24' });
          s += line(lx, 195, lx, 224, { stroke: '#d4af37', sw: 2.8 });
          s += path(`M ${lx - 18} 238 L ${lx + 18} 238 L ${lx + 10} 222 L ${lx - 10} 222 Z`, '#ffd166', { sw: 2 });
        }
        // Decorative Arabic calligraphy-style ornamental strokes + Bangla Mahfil Title
        s += path('M 840 314 Q 900 288 960 314 Q 1020 288 1080 314', 'none', { stroke: '#ffd166', sw: 4.0, cap: 'round' });
        s += rect(650, 332, 620, 56, '#7f1d1d', { rx: 28, sw: 3, stroke: '#ffd166' });
        s += text(960, 370, 'বার্ষিক ওয়াজ মাহফিল', { size: 32, fill: '#ffd166' });
        // Side ornamental arches & layered floral garlands
        for (const ax of [520, 1400]) {
          s += path(`M ${ax - 105} 614 L ${ax - 105} 410 Q ${ax} 330 ${ax + 105} 410 L ${ax + 105} 614 Z`, '#0f4c3a', { sw: 2.4, stroke: '#d4af37' });
        }
        s += flowerGarland(350, 960, 212, 34) + flowerGarland(960, 1570, 212, 34);
        s += flowerGarland(415, 725, 390, 26) + flowerGarland(1195, 1505, 390, 26);

        // Raised Stage Platform (floor surface at y = stY = 785)
        s += rect(220, stY - 22, 1480, 46, '#b91c1c', { sw: 3 }); // red carpet top deck
        s += rect(220, stY - 22, 1480, 10, '#ffd166', { stroke: 'none', op: 0.78 });
        s += rect(232, stY + 24, 1456, 195, '#7f1d1d', { sw: 3 }); // stage front pleated fascia
        for (let fx = 280; fx < 1660; fx += 90) s += line(fx, stY + 26, fx, stY + 216, { stroke: '#450a0a', sw: 2.4, op: 0.5 });
        // Warm Stage Front Uplights along the fascia
        for (const ux of [520, 740, 960, 1180, 1400]) {
          s += softGlow(ux, stY + 26, 60, '#fde68a', 0.35, { mid: '#f59e0b' });
        }
        // White Chador / Gaddi on left & right of Hujur's chair + maroon bolster pillows (তাকিয়া)
        s += rect(415, stY - 32, 415, 38, '#f8fafc', { rx: 12, sw: 2.8 });
        s += rect(1090, stY - 32, 415, 38, '#f8fafc', { rx: 12, sw: 2.8 });
        s += ell(445, stY - 38, 42, 18, '#991b1b', { sw: 2.4 }) + ell(1475, stY - 38, 42, 18, '#991b1b', { sw: 2.4 });

        // Seated Guests/Organizers Behind & Beside Hujur on the Stage Gaddi (leaving x=960 chair & x=1295 reax clear!)
        const stageSitters = [
          { x: 640, y: stY - 22, s: 2.28, idx: 4, panjabi: '#f8f9fa', tupi: '#ffffff', beard: 3, glasses: true, hatKind: 'tupi', lookDir: 1 },
          { x: 765, y: stY - 22, s: 2.24, idx: 9, panjabi: '#e9d8a6', tupi: '#d4af37', beard: 2, glasses: false, hatKind: 'kufi', lookDir: 1 },
          { x: 1410, y: stY - 22, s: 2.24, idx: 14, panjabi: '#457b9d', tupi: '#ffffff', beard: 1, glasses: false, hatKind: 'tupi', lookDir: -1 },
          { x: 1525, y: stY - 22, s: 2.28, idx: 21, panjabi: '#6d4c41', tupi: '#f8f9fa', beard: 3, glasses: true, hatKind: 'tupi', lookDir: -1 },
        ];
        for (const stp of stageSitters) {
          s += drawCrowdPerson(stp.x, stp.y, stp.s, stp.idx, cr, T, 960, false, stp);
        }

        // Video Camera on Tripod (left side of stage beside dais, x=798) + Boom Mic Stand (right side, x=1385) — 100% visible in 9:16 stage shots!
        s += g(videoCameraRig(0, 0, 1, T), `translate(798 ${stY + 24}) scale(1.08)`);
        s += g(micStand(0, 0, -1), `translate(1385 ${stY - 6}) scale(1.12)`);

        // Hujur's Ornate Carved Wooden Chair at x = 960, sitting on stage (y = stY = 785)
        s += shadowEll(960, stY + 4, 82, 13, 0.3);
        s += rect(904, stY - 68, 14, 70, '#5c3317', { sw: 2.4 }) + rect(1002, stY - 68, 14, 70, '#5c3317', { sw: 2.4 });
        // Tall carved royal backrest rising behind Hujur
        s += path('M 894 718 L 894 506 Q 960 434 1026 506 L 1026 718 Z', '#6d3b1a', { sw: 3.2 });
        s += path('M 908 710 L 908 518 Q 960 456 1012 518 L 1012 710 Z', '#991b1b', { sw: 2.4, stroke: '#ffd166' });
        s += circ(960, 482, 12, '#ffd166', { sw: 2.2 });
        // Armrests & seat cushion
        s += rect(886, stY - 102, 24, 34, '#7c441e', { rx: 6, sw: 2.4 }) + rect(1010, stY - 102, 24, 34, '#7c441e', { rx: 6, sw: 2.4 });
        s += rect(898, stY - 76, 124, 22, '#b91c1c', { rx: 6, sw: 2.6 });

        // ---------------- FIELD & CROWD SIDE (x = 1760..3680) ----------------
        // Striped Shotoronji Mats across the field
        s += path('M 1760 725 L 3680 725 L 3720 1085 L 1720 1085 Z', '#1e3a5f', { sw: 2.6 });
        for (let my = 765; my < 1070; my += 48) {
          s += line(1745, my, 3695, my, { stroke: my % 96 === 0 ? '#b91c1c' : '#e9c46a', sw: 4.5, op: 0.52 });
        }
        // Distant horizon audience silhouette band (gives depth of hundreds of people)
        for (let dx = 1810, di = 0; dx < 3620; dx += 44, di++) {
          s += drawCrowdPerson(dx + (di % 2) * 8, 725 + (di % 3) * 8, 0.58, di + 3, cr, T, 2700, true);
        }
        // Mid-back row
        for (let dx = 1835, di = 0; dx < 3600; dx += 58, di++) {
          s += drawCrowdPerson(dx + (di % 2) * 10, 792 + (di % 2) * 10, 0.72, di + 11, cr, T, 2700, true);
        }
        // Mid row
        for (let dx = 1860, di = 0; dx < 3580; dx += 72, di++) {
          s += drawCrowdPerson(dx, 868 + (di % 2) * 10, 0.86, di + 19, cr, T, 2700, false);
        }
        // Main audience row around Youth (leave open pocket for dorshok@2420 & jubok@2700!)
        for (let dx = 1880, di = 0; dx < 3560; dx += 88, di++) {
          if (dx > 2310 && dx < 2820) continue;
          s += drawCrowdPerson(dx, 954 + (di % 2) * 8, 1.0, di + 27, cr, T, 2700, false);
        }
        return s;
      },
      fg: (c) => {
        const T = c?.T ?? 0, es = c?.envState ?? {}, cr = es.crowdReact ?? 'listen';
        let f = '';
        // 1. Stage Foreground: Carved Wooden Dais + 7 Microphones + Sound Box + Water Jug & Glass in front of Hujur (x = 960)
        const dTop = stY - 72; // y = 713 (waist height of seated Hujur — leaves face & raised arms clean!)
        f += rect(842, dTop + 14, 236, 98, '#5c3317', { sw: 2.8, rx: 5 });
        f += rect(830, dTop, 260, 18, '#7c441e', { sw: 2.8, rx: 4 });
        f += path(`M 906 ${dTop + 2} L 1014 ${dTop + 2} L 1005 ${dTop + 82} L 960 ${dTop + 98} L 915 ${dTop + 82} Z`, '#1b4332', { sw: 2.2, stroke: '#ffd166' });
        // 7 Gooseneck & Stand Microphones (varied heights, angles, foam colors)
        const mics = [
          [872, -22, '#1e293b', 56],
          [894, -14, '#dc2626', 64],
          [918, -6, '#1e293b', 70],
          [944, -2, '#0284c7', 60],
          [978, 3, '#1e293b', 62],
          [1004, 10, '#dc2626', 68],
          [1030, 18, '#1e293b', 58],
        ];
        for (const [mx, tiltX, foam, hM] of mics) {
          f += rect(mx - 7, dTop - 6, 14, 7, '#334155', { rx: 2, sw: 1.5 });
          f += path(`M ${mx} ${dTop - 6} Q ${mx + tiltX * 0.4} ${dTop - hM * 0.56} ${mx + tiltX} ${dTop - hM}`, 'none', { stroke: '#1f2937', sw: 3.2 });
          f += ell(mx + tiltX, dTop - hM - 5, 6.5, 9.5, foam, { sw: 1.8 });
        }
        // Water Jug & Glass on the dais edges
        f += g(PROPS.water_jug(), `translate(852 ${dTop - 4}) scale(0.70)`);
        f += g(PROPS.glass(), `translate(1062 ${dTop - 4}) scale(0.74)`);

        // 2. 4 Well-Lit Seated Listeners Directly in Front of Hujur's Chair/Stage (above bottom subtitle zone)
        f += rect(180, 1004, 1560, 440, '#162c48', { stroke: 'none' });
        for (let my = 1045; my < 1420; my += 56) {
          f += line(180, my, 1740, my, { stroke: my % 112 === 0 ? '#b91c1c' : '#e9c46a', sw: 4, op: 0.4 });
        }
        const frontFour = [
          { x: 805, y: 1072, s: 1.88, idx: 2, panjabi: '#2a9d8f', tupi: '#ffffff', beard: 1, hatKind: 'tupi', lookDir: 1 },
          { x: 940, y: 1082, s: 1.90, idx: 6, panjabi: '#e9c46a', tupi: '#d8f3dc', beard: 0, glasses: true, hatKind: 'kufi', lookDir: 1 },
          { x: 1100, y: 1082, s: 1.90, idx: 12, panjabi: '#457b9d', tupi: '#ffffff', beard: 3, hatKind: 'tupi', lookDir: -1 },
          { x: 1240, y: 1072, s: 1.88, idx: 17, panjabi: '#e63946', tupi: '#e9d8a6', beard: 2, hatKind: 'tupi', lookDir: -1 },
        ];
        for (const fp of frontFour) {
          f += drawCrowdPerson(fp.x, fp.y, fp.s, fp.idx, cr, T, 960, false, fp);
        }
        // Lower foreground crowd beneath the front 4 for deep 9:16 vertical shots
        for (let sx = 240, si = 0; sx < 1660; sx += 175, si++) {
          f += drawCrowdPerson(sx, 1365 + (si % 2) * 28, 2.25, si + 31, cr, T, 960, true);
        }

        // 3. Field Foreground Audience Rows (y = 1130..1420, safely below Youth's feet at y = 995)
        f += rect(1700, 1070, 2040, 420, '#162c48', { stroke: 'none' });
        for (let fx = 1860, fi = 0; fx < 3580; fx += 108, fi++) {
          f += drawCrowdPerson(fx + (fi % 2) * 14, 1145 + (fi % 2) * 18, 1.18, fi + 41, cr, T, 2700, false);
        }
        for (let fx = 1830, fi = 0; fx < 3620; fx += 126, fi++) {
          f += drawCrowdPerson(fx, 1300 + (fi % 2) * 20, 1.32, fi + 53, cr, T, 2700, true);
        }
        return f;
      },
    };
  },

  // Pure / hybrid raster image background location (supports PNG/JPG/WebP layers: bg, mid, fg, pitFg)
  image: (spec) => {
    const bw = Number(spec.width ?? spec.bw ?? W);
    const fl = Number(spec.floor ?? 985);
    const sc = Number(spec.sc ?? spec.scale ?? 1.44);
    const slots = Array.isArray(spec.slots) ? spec.slots : [Math.round(bw * 0.25), Math.round(bw * 0.5), Math.round(bw * 0.75)];
    return {
      floor: fl, sc, bw, indoor: !!spec.indoor,
      walk: spec.walk !== undefined ? !!spec.walk : bw > W,
      noClouds: spec.clouds === true ? false : true,
      slots, zones: Array.isArray(spec.zones) ? spec.zones : undefined,
      draw: () => rect(-10, -10, bw + 20, H + 20, '#14181e', { stroke: 'none' }),
    };
  },
});
B.custom = B.image;

const _imgWarned = new Set();
const escXml = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
/** Resolve local path (relative to baseDir/cwd/repo root) or URL into a browser-loadable href. */
function resolveImage(src, baseDir = process.cwd()) {
  if (!src || typeof src !== 'string') return { href: null, absPath: null, missing: false };
  if (/^(data:|https?:|file:)/i.test(src)) return { href: src, absPath: null, missing: false };
  const roots = [baseDir, process.cwd(), nodePath.resolve(__dirname, '..')].filter(Boolean);
  for (const r of roots) {
    const cand = nodePath.resolve(r, src);
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) return { href: pathToFileURL(cand).href, absPath: cand, missing: false };
  }
  const miss = nodePath.resolve(baseDir || process.cwd(), src);
  if (!_imgWarned.has(miss)) { _imgWarned.add(miss); console.warn('envs image warning: file not found -> ' + src); }
  return { href: null, absPath: miss, missing: true };
}
const imgTag = (href, x, y, w, h, fit = 'xMidYMid slice', op = 1) =>
  href ? `<image href="${escXml(href)}" x="${Number(x).toFixed(1)}" y="${Number(y).toFixed(1)}" width="${Number(w).toFixed(1)}" height="${Number(h).toFixed(1)}" preserveAspectRatio="${fit}"${op < 1 ? ` opacity="${op}"` : ''}/>` : '';
function hybridFogBands(spec, c, bw) {
  const fRaw = c?.envState?.fog ?? spec.fog;
  if (!fRaw || fRaw === 'none' || fRaw === 0) return '';
  const T = c?.T ?? c?.t ?? 0, nt = isNight(spec);
  const fogMul = fRaw === 'light' || fRaw === 'low' ? 0.55 : fRaw === 'heavy' || fRaw === 'thick' ? 1.65 : typeof fRaw === 'number' ? Math.max(0, Math.min(2.2, fRaw)) : 1;
  return LT.groundFogBand(bw, H, T, { nt, topY: 790, op: Math.min(0.62, (nt ? 0.26 : 0.36) * fogMul), uid });
}

/** kit(spec) -> {draw(c) (scene incl. weather/time overlay), fg(c), floor, sc, slots, bw, indoor, walk, desk} */
// Extra set dressing for a first batch of locations. Drawn on top of the existing scene, only in the wall / background area
// so the characters' floor and slots are not touched.
const DECOR = {
  classroom: (c) => rect(560, 110, 210, 160, '#fbf7ec', { sw: 3 }) + rect(600, 140, 130, 16, '#c9574a', { sw: 1.5 }) + rect(600, 166, 110, 10, '#7aa6c9', { sw: 1 }) + rect(600, 186, 90, 10, '#7aa6c9', { sw: 1 }) + rect(1420, 120, 150, 180, '#f6efe0', { sw: 3 }) + circ(1495, 180, 28, '#e3a56d', { sw: 2 }) + path('M 1460 260 Q 1495 230 1530 260 L 1530 290 L 1460 290 Z', '#3f8a4d', { sw: 2 }),
  exam_hall: (c) => rect(140, 130, 180, 120, '#fbf7ec', { sw: 3 }) + rect(170, 160, 120, 10, '#8a8f99', { sw: 1 }) + rect(170, 180, 90, 10, '#8a8f99', { sw: 1 }) + rect(1600, 120, 170, 150, '#fbf7ec', { sw: 3 }) + ell(1685, 195, 40, 40, '#e3a56d', { sw: 2 }),
  hospital: (c) => rect(260, 220, 180, 240, '#fbfdfd', { sw: 3 }) + rect(290, 250, 120, 12, '#c9574a', { sw: 1 }) + rect(290, 275, 120, 8, '#8fbcd4', { sw: 1 }) + rect(290, 295, 100, 8, '#8fbcd4', { sw: 1 }) + rect(1560, 240, 210, 160, '#dbeff5', { sw: 3 }) + rect(1640, 260, 50, 120, '#c9574a', { sw: 2 }) + rect(1600, 310, 130, 30, '#c9574a', { sw: 2 }) + rect(1800, 330, 8, 640, '#9aa3ab', { sw: 2 }) + rect(1780, 330, 48, 10, '#9aa3ab', { sw: 1.5 }) + rect(1770, 420, 66, 110, '#ffffff', { sw: 2 }) + rect(1783, 440, 40, 10, '#3f7fc4', { sw: 1 }) + rect(1783, 458, 30, 10, '#3f7fc4', { sw: 1 }) + path('M 1800 230 Q 1800 210 1822 210', '#9aa3ab', { sw: 2 }) + path('M 1800 230 Q 1800 210 1778 210', '#9aa3ab', { sw: 2 }) + circ(1800, 250, 8, '#7fbf9f', { sw: 2 }) + rect(1758, 252, 84, 4, '#8a8f99', { sw: 1 }),
  office: (c) => rect(230, 760, 130, 240, '#8fa3b8', { sw: 3 }) + rect(240, 780, 110, 40, '#6f8294', { sw: 1.5 }) + rect(240, 830, 110, 40, '#6f8294', { sw: 1.5 }) + rect(240, 880, 110, 40, '#6f8294', { sw: 1.5 }) + rect(248, 800, 14, 6, '#f2d16b', { sw: 1 }) + rect(248, 850, 14, 6, '#f2d16b', { sw: 1 }) + rect(248, 900, 14, 6, '#f2d16b', { sw: 1 }) + rect(560, 330, 150, 96, '#9fd0e0', { sw: 3 }) + rect(560, 330, 150, 14, '#c9574a', { sw: 1 }),
  corridor: (c) => rect(330, 180, 160, 200, '#fff7e4', { sw: 3 }) + rect(350, 205, 120, 12, '#3f7fc4', { sw: 1 }) + rect(350, 230, 90, 8, '#8a8f99', { sw: 1 }) + rect(360, 250, 100, 8, '#8a8f99', { sw: 1 }) + rect(1100, 260, 140, 100, '#d9e5ea', { sw: 2 }) + rect(1100, 360, 140, 12, '#8c6a3d', { sw: 1.5 }) + rect(640, 600, 54, 14, '#2e7d4f', { sw: 2 }) + rect(610, 640, 24, 80, '#c9574a', { sw: 2 }) + rect(616, 626, 12, 14, '#3b3f47', { sw: 1.5 }) + rect(1500, 170, 150, 46, '#2e7d4f', { sw: 3 }) + rect(1514, 184, 122, 18, '#e8f8ec', { sw: 1 }) + rect(1700, 140, 70, 14, '#9aa3ab', { sw: 1.5 }) + circ(1740, 160, 26, '#fbf7ec', { sw: 2.5 }) + line(1740, 160, 1740, 146, { sw: 2.5, stroke: '#3b3f47' }) + line(1740, 160, 1752, 166, { sw: 2.5, stroke: '#3b3f47' }),
  field: (c) => [[260, 900], [420, 930], [700, 960], [1100, 940], [1420, 900], [1700, 930]].map(([x, y], i) => circ(x, y, 9, i % 2 ? '#fff3a3' : '#f7a8c4', { sw: 1, stroke: 'none' }) + line(x, y, x, y + 40, { sw: 2, stroke: '#4f8a3a' })).join('') + path('M 0 1000 Q 600 960 960 1000 T 1920 980 L 1920 1080 L 0 1080 Z', '#d7b27a', { sw: 0, op: 0.7 }),
  mosque: (c) => [[150, 780], [1770, 780]].map(([x, y]) => rect(x - 4, y - 150, 8, 150, '#7a4d2c', { sw: 1.5 }) + rect(x - 22, y - 170, 44, 30, '#f2c94c', { sw: 2 }) + softGlow(x, y - 155, 62, '#ffd27a', 0.55, { mid: '#ff9638' })).join(''),
  bathroom: (c) => [0, 1, 2, 3, 4].map(i => rect(120 + i * 110, 230, 100, 130, '#e8f4f7', { sw: 2 })).join('') + rect(1500, 280, 260, 12, '#9aa3ab', { sw: 2 }) + rect(1530, 292, 10, 60, '#9aa3ab', { sw: 1 }) + rect(1740, 292, 10, 60, '#9aa3ab', { sw: 1 }),
  home_hallway: (c) => rect(260, 190, 150, 110, '#f2e6c8', { sw: 4 }) + rect(280, 210, 110, 70, '#8fbcd4', { sw: 1.5 }) + rect(1500, 210, 130, 90, '#f2e6c8', { sw: 4 }) + rect(1520, 228, 90, 54, '#c9574a', { sw: 1.5 }),
  doctor_chamber: (c) => rect(260, 200, 170, 180, '#fbfdfd', { sw: 3 }) + rect(280, 225, 130, 10, '#3f7fc4', { sw: 1 }) + rect(280, 250, 130, 10, '#3f7fc4', { sw: 1 }) + rect(280, 275, 130, 10, '#3f7fc4', { sw: 1 }) + rect(1580, 200, 220, 110, '#f6efe0', { sw: 3 }),
  dhaka_bus_crowded: () => '',
  mirpur10_bus_jam_door: () => '',
  mirpur10_bus_interior: () => '',
  old_partition_room_mirror: () => '',
  old_archive_study: () => '',
  ritual_mud_chamber: () => '',
  personal_gaming_room: () => '',
  personal_gaming_room_side: () => '',
  patra_dekha_drawing_room: () => '',
  hospital_ward: () => '',
  pc_hospital_icu: () => '',
  pc_service_center: () => '',
  interview_board_room: () => '',
  bachelor_mess_room: () => '',
  lively_restaurant: () => '',
  boss_cabin_podcast: () => '',
};
// Generic set dressing for every other indoor location: one framed picture on the back wall and a potted plant on the floor at the edge.
// Shared set dressing for plain indoor rooms: a framed picture, a potted plant, a woven rug on the floor and a small wall shelf with jars. Drawn behind characters.
const GENERIC_INDOOR = (c) => rect(1150, 170, 130, 96, '#f6efe0', { sw: 3 }) + rect(1162, 182, 106, 72, '#9fd0e0', { sw: 1.5 }) + rect(40, 780, 60, 60, '#c3714d', { sw: 2.5 }) + path('M 70 780 Q 40 700 60 640 Q 90 700 70 780 Z', '#3f8a4d', { sw: 2 }) + path('M 70 740 Q 30 720 20 680 Q 56 700 70 740 Z', '#4f9a58', { sw: 1.6 })
  + ell(680, 1010, 150, 26, '#b5523b', { sw: 2.5 }) + ell(680, 1010, 118, 16, '#e0a24a', { sw: 1.5 }) + ell(680, 1010, 70, 9, '#7a3b2a', { sw: 1 })
  + rect(230, 330, 190, 12, '#8a5a3c', { sw: 2.5 }) + rect(250, 262, 22, 58, '#d9c9a3', { sw: 2 }) + rect(290, 276, 26, 44, '#c9824f', { sw: 2 }) + rect(330, 266, 20, 54, '#8fb3c9', { sw: 2 }) + rect(366, 282, 30, 38, '#e8d7b0', { sw: 2 });
function decorate(spec, c) {
  const f = DECOR[spec.type];
  if (f) return f(c);
  const k = E_INDOOR.has(spec.type) ? GENERIC_INDOOR(c) : '';
  return k;
}
const E_INDOOR = new Set();
// Living air for outdoor locations: gentle falling leaves (clouds stay strictly in sky() behind buildings).
function ambientOutdoor(spec, c, bw, noClouds = false) {
  const T = c?.T ?? c?.t ?? 0, night = spec.time === 'night' || spec.time === 'dusk';
  let s = '';
  for (let i = 0; i < 6; i++) {
    const fall = ((T * 40 + i * 170) % 620), x = 200 + ((i * 331 + Math.sin(T * 1.3 + i) * 40) % (bw - 400)), y = 260 + fall;
    s += g(ell(0, 0, 6, 3, i % 2 ? '#7fae4e' : '#c98a3c', { stroke: 'none', op: night ? 0.35 : 0.8 }), `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(Math.sin(T * 2 + i) * 40).toFixed(1)})`);
  }
  return s;
}
function kit(spec) {
  const b = (B[spec.type] ?? B.image ?? B.village_home)(spec);
  if (b.indoor) E_INDOOR.add(spec.type);
  const Lspec = spec.layers && typeof spec.layers === 'object' ? spec.layers : {};
  const bgDay = Lspec.bg ?? spec.bgImage ?? spec.bg ?? null;
  const bgNight = Lspec.bgNight ?? spec.bgNight ?? null;
  const midDay = Lspec.mid ?? spec.mid ?? null;
  const midNight = Lspec.midNight ?? spec.midNight ?? null;
  const fgDay = Lspec.fg ?? spec.fg ?? null;
  const fgNight = Lspec.fgNight ?? spec.fgNight ?? null;
  const pitFgSrc = Lspec.pitFg ?? spec.pitFg ?? null;
  const hasLayers = !!(bgDay || bgNight || midDay || midNight || fgDay || fgNight || pitFgSrc);
  const baseDir = spec.__baseDir ?? spec.baseDir ?? process.cwd();
  const nt = isNight(spec);
  const [bgSrc, usedNightBg] = nt && bgNight ? [bgNight, true] : [bgDay, false];
  const [midSrc] = nt && midNight ? [midNight, true] : [midDay, false];
  const [fgSrc] = nt && fgNight ? [fgNight, true] : [fgDay, false];
  const bgHref = bgSrc ? resolveImage(bgSrc, baseDir).href : null;
  const midHref = midSrc ? resolveImage(midSrc, baseDir).href : null;
  const fgHref = fgSrc ? resolveImage(fgSrc, baseDir).href : null;
  const pitFgHref = pitFgSrc ? resolveImage(pitFgSrc, baseDir).href : null;
  const replaceBg = !!(bgHref && (spec.type === 'image' || spec.type === 'custom' || (spec.hybridMode !== 'underlay' && spec.replaceBg !== false)));
  const fit = spec.imageFit ?? Lspec.fit ?? 'xMidYMid slice';
  const pxBg = Number(spec.parallax?.bg ?? 0);
  const pxMid = Number(spec.parallax?.mid ?? (b.bw > W ? 0.28 : 0.14));
  const pxFg = Number(spec.parallax?.fg ?? 0);

  const refl = spec.weather === 'rain' && !b.indoor ? { op: 0.18, water: true } : (REFLECT_TYPES[spec.type] ?? null);
  const k = { ...b, bw: Number(spec.width ?? spec.bw ?? b.bw ?? W), floor: Number(spec.floor ?? b.floor ?? 985), sc: Number(spec.sc ?? spec.scale ?? b.sc ?? 1.44), spec, reflect: refl, waterY: WATER_Y[spec.type] };
  if (Array.isArray(spec.slots)) k.slots = spec.slots;
  const post = b.post ?? (() => '');
  const layerEl = (href, c, px, op = 1) => {
    if (!href) return '';
    const pad = px ? Math.round(Math.abs(px) * 420 + 60) : 10;
    const raw = imgTag(href, -pad, -10, k.bw + pad * 2, H + 20, fit, op);
    return px ? midParallax(raw, { bw: k.bw }, c, px) : raw;
  };
  k.draw = (c) => {
    _drawCtx = { ...(c || {}), time: spec.time ?? 'day', type: spec.type }; LT.reset();
    try {
      let out = '';
      if (hasLayers && bgHref) {
        const bgEl = layerEl(bgHref, c, pxBg);
        const midEl = layerEl(midHref, c, pxMid);
        if (replaceBg) {
          out = bgEl + midEl;
          if ((nt || spec.time === 'dusk') && !usedNightBg && spec.autoNightTint !== false) {
            out += rect(-40, -20, k.bw + 80, H + 40, nt ? '#091326' : '#5c2c18', { stroke: 'none', op: nt ? 0.50 : 0.20 });
          }
          if (!b.indoor && spec.hybridAir !== false) out += ambientOutdoor(spec, c, k.bw, true);
          if (spec.hybridDecor === true) out += decorate(spec, c);
        } else {
          out = bgEl + b.draw(c) + midEl + (b.indoor ? '' : ambientOutdoor(spec, c, k.bw, !!b.noClouds)) + decorate(spec, c);
        }
        if (spec.texture === true) out += DP.texture(spec, k, k.bw);
        if (replaceBg) out += hybridFogBands(spec, c, k.bw);
        out += post(c) + overlay({ ...spec, indoor: b.indoor }, _drawCtx, k.bw);
      } else {
        out = b.draw(c) + (midHref ? layerEl(midHref, c, pxMid) : '') + (b.indoor ? '' : ambientOutdoor(spec, c, k.bw, !!b.noClouds)) + decorate(spec, c) + (spec.texture === false ? '' : DP.texture(spec, k, k.bw)) + post(c) + overlay({ ...spec, indoor: b.indoor }, _drawCtx, k.bw);
      }
      k.lamps = LT.lampsNow();
      return out;
    }
    finally { _drawCtx = null; }
  };
  if (pitFgHref) {
    const basePitFg = b.pitFg;
    k.pitFg = (c) => {
      const st = c?.st ?? {}, zones = k.anchors().zones ?? [];
      const busy = !!(c?.envState?.inPit ?? spec.inPit) || Object.values(st).some(s => s?.vis && (s.zone === 'pit' || zones.some(z => z.occlude && z.elev < 0 && s.x >= z.x - 40 && s.x <= z.x2 + 40 && (s.elev ?? 0) < -12)));
      if (!busy) return '';
      return imgTag(pitFgHref, -10, -10, k.bw + 20, H + 20, fit, 1) + (basePitFg ? '' : '');
    };
  }
  k.fg = (c) => (!replaceBg && b.fg ? b.fg(c) : '') + (fgHref ? layerEl(fgHref, c, pxFg) : '') + fgFrame(spec, k, c);
  /** doors [{x, y (threshold), w, h, col}], seats [{type, x, y (feet), h}], zones, pillars, beds, windows, ledges */
  let anchors = null;
  k.anchors = () => {
    if (anchors) return anchors;
    const list = L.ANCHOR.list = [];
    try { k.draw({ T: 0, lt: 0 }); } catch { /* a location that cannot be drawn alone has no anchors */ } finally { L.ANCHOR.list = null; }
    const E1 = EXTRA[spec.type] ?? {}, SA = spec.anchors ?? {};
    for (const [x, y, w, h, col] of E1.doors ?? []) list.push({ kind: 'door', x, y, w, h, col, leaves: w > 200 ? 2 : 1 });
    for (const d of SA.doors ?? []) list.push(Array.isArray(d) ? { kind: 'door', x: d[0], y: d[1], w: d[2] ?? 120, h: d[3] ?? 260, col: d[4] ?? '#5c3c24', leaves: (d[2] ?? 120) > 200 ? 2 : 1 } : { kind: 'door', leaves: (d.w ?? 120) > 200 ? 2 : 1, ...d });
    for (const [type, x, y, h] of E1.seats ?? []) list.push({ kind: 'seat', type, x, y, h });
    for (const st of SA.seats ?? []) list.push(Array.isArray(st) ? { kind: 'seat', type: st[0] ?? 'chair', x: st[1], y: st[2] ?? k.floor, h: st[3] ?? 65 } : { kind: 'seat', type: 'chair', y: k.floor, h: 65, ...st });
    // Merge elevation zones: EXTRA defaults -> builder b.zones -> spec.zones -> spec.anchors.zones (override by id)
    const zoneMap = new Map();
    for (const z of [...(E1.zones ?? []), ...(b.zones ?? []), ...(Array.isArray(spec.zones) ? spec.zones : []), ...(Array.isArray(SA.zones) ? SA.zones : [])]) {
      if (!z || !z.id) continue;
      const x1 = Number(z.x ?? 0), x2 = Number(z.x2 ?? (x1 + 300));
      zoneMap.set(z.id, { ...z, x: Math.min(x1, x2), x2: Math.max(x1, x2), elev: Number(z.elev ?? 0), yOff: z.yOff !== undefined ? Number(z.yOff) : undefined, kind: z.kind ?? (Number(z.elev ?? 0) < 0 ? 'pit' : 'platform') });
    }
    const normPillar = (p) => {
      if (typeof p === 'number') return { kind: 'pillar', x: p, w: 48, top: 0, bottom: k.floor, y: k.floor };
      const w = Number(p.w ?? 48), bottom = Number(p.bottom ?? p.y ?? k.floor);
      return { kind: 'pillar', top: 0, ...p, x: Number(p.x ?? 0), w, bottom, y: Number(p.y ?? bottom) };
    };
    const normBed = (bd) => {
      if (Array.isArray(bd)) {
        const [x, y, w = 480, h = 74] = bd;
        return { kind: 'bed', id: 'bed', x: x + w * 0.42, pillowX: x + 85, left: x, right: x + w, y, floorY: k.floor, w, h };
      }
      const w = Number(bd.w ?? 480), x = Number(bd.x ?? 0), left = Number(bd.left ?? x - w * 0.42), right = Number(bd.right ?? left + w);
      return { kind: 'bed', id: 'bed', h: 74, floorY: k.floor, ...bd, x, pillowX: Number(bd.pillowX ?? left + 85), left, right, y: Number(bd.y ?? k.floor - 74), w };
    };
    const normWindow = (wn) => {
      if (Array.isArray(wn)) {
        const [x, y, w = 240, h = 200] = wn;
        return { kind: 'window', x: x + w / 2, y: y + h / 2, left: x, right: x + w, top: y, bottom: y + h, w, h };
      }
      const w = Number(wn.w ?? 240), h = Number(wn.h ?? 200);
      const x = Number(wn.x ?? ((wn.left ?? 0) + w / 2)), y = Number(wn.y ?? ((wn.top ?? 0) + h / 2));
      return { kind: 'window', ...wn, x, y, left: Number(wn.left ?? x - w / 2), right: Number(wn.right ?? x + w / 2), top: Number(wn.top ?? y - h / 2), bottom: Number(wn.bottom ?? y + h / 2), w, h };
    };
    const normLedge = (lg) => {
      if (Array.isArray(lg)) {
        const [left, right, y, floorY = k.floor, kind = 'railing'] = lg;
        return { kind, id: kind, left, right, x: (left + right) / 2, x2: right, y, floorY, h: Math.max(0, floorY - y) };
      }
      const left = Number(lg.left ?? lg.x ?? 0), right = Number(lg.right ?? lg.x2 ?? left + 400);
      const floorY = Number(lg.floorY ?? k.floor), y = Number(lg.y ?? floorY - Number(lg.h ?? 140));
      const rKind = lg.railKind ?? (lg.kind && lg.kind !== 'ledge' ? lg.kind : 'railing');
      return { id: rKind, ...lg, kind: rKind, left: Math.min(left, right), right: Math.max(left, right), x: (left + right) / 2, x2: Math.max(left, right), y, floorY, h: Math.max(0, floorY - y) };
    };
    const dedupe = (arr, tol = 20) => {
      const out = [];
      for (const a of arr) { if (!out.some(b => (a.id && b.id && a.id === b.id) || (Math.abs(a.x - b.x) < tol && Math.abs((a.y ?? 0) - (b.y ?? 0)) < tol))) out.push(a); }
      return out;
    };
    const pillars = dedupe([...list.filter(a => a.kind === 'pillar'), ...(E1.pillars ?? []), ...(SA.pillars ?? spec.pillars ?? [])].map(normPillar), 24);
    const beds = dedupe([...list.filter(a => a.kind === 'bed'), ...(E1.beds ?? []), ...(SA.beds ?? spec.beds ?? [])].map(normBed), 36);
    const windows = dedupe([...list.filter(a => a.kind === 'window'), ...(E1.windows ?? []), ...(SA.windows ?? spec.windows ?? [])].map(normWindow), 36);
    const ledges = dedupe([...list.filter(a => a.kind === 'ledge'), ...(E1.ledges ?? []), ...(SA.ledges ?? spec.ledges ?? [])].map(normLedge), 48);
    const at = (a) => a.x > 40 && a.x < k.bw - 40 && a.y > k.floor - 460 && a.y < 1090;
    const atPillar = (a) => a.x > 20 && a.x < k.bw - 20;
    const atWin = (a) => a.x > 20 && a.x < k.bw - 20 && a.top < k.floor && a.bottom > 0;
    const atBed = (a) => a.right > 20 && a.left < k.bw - 20 && a.y > 100 && a.y < 1090;
    return anchors = {
      doors: list.filter(a => a.kind === 'door' && at(a) && a.h > 150),
      seats: list.filter(a => a.kind === 'seat' && at(a)),
      zones: [...zoneMap.values()],
      pillars: pillars.filter(atPillar),
      beds: beds.filter(atBed),
      windows: windows.filter(atWin),
      ledges: ledges.filter(lg => lg.right > 20 && lg.left < k.bw - 20),
    };
  };
  return k;
}
module.exports = { kit, shadowVec, midParallax, resolveImage, TYPES: Object.keys(B), PROPS: Object.keys(P), DYN_PROPS: DYN_NAMES, ANIMAL_EXTRAS: Object.keys(ANIMALS), props: P };
