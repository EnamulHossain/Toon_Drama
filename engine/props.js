// Story props in the same flat style. Every prop is drawn centred at (0,0) unless noted; size ≈ 60-120 units.
// PROPS[name](o) -> svg.  Used by the screenplay director for hand-held props (hold/give) and inserts.
const L = require('./lib');
const S = require('./scenes');
const LT = require('./lighting');
const { C, g, rect, path, circ, ell, line, text, softGlow, shade } = L;

function kanthaPattern(w, h, base = '#c9352b', thread = '#f4e2b0') {
  let s = rect(-w / 2, -h / 2, w, h, base, { sw: 2.6, rx: 4 }) + rect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 'none', { stroke: thread, sw: 2, rx: 2 });
  for (let y = -h / 2 + 18; y < h / 2 - 10; y += 14) s += path(`M ${-w / 2 + 12} ${y} ` + [...Array(Math.floor((w - 24) / 12))].map((_, i) => `l 6 ${i % 2 ? 3 : -3} l 6 ${i % 2 ? -3 : 3}`).join(' '), 'none', { stroke: thread, sw: 1.4, op: 0.85 });
  s += circ(0, 0, Math.min(w, h) * 0.18, 'none', { stroke: '#e9c24c', sw: 2.4 }) + circ(0, 0, Math.min(w, h) * 0.08, '#e9c24c', { sw: 1.4 });
  return s;
}
function steamWisps(cx, cy, t = 0.5, count = 3) {
  let s = '';
  for (let i = 0; i < count; i++) {
    const x = cx + (i - (count - 1) / 2) * 12, dx = Math.sin(t * 6 + i * 2) * 4;
    s += path(`M ${x} ${cy} Q ${x + 6 + dx} ${cy - 10} ${x} ${cy - 20} Q ${x - 5 + dx} ${cy - 28} ${x + 2} ${cy - 36}`, 'none', { stroke: '#cbbca6', sw: 2.6, op: 0.85 });
  }
  return s;
}
function pillShape(cx, cy, len, rot, c1, c2) {
  return g(
    path(`M ${-len} -6 L 0 -6 L 0 6 L ${-len} 6 A 6 6 0 0 1 ${-len} -6 Z`, c1, { sw: 2 }) +
    path(`M 0 -6 L ${len} -6 A 6 6 0 0 1 ${len} 6 L 0 6 Z`, c2, { sw: 2 }),
    `translate(${cx} ${cy}) rotate(${rot})`
  );
}
// ---- Rich prop shading: same crisp 2-tone cel + rim as the characters (L.celShape), light from the upper left ----
const PROP_LIGHT = { dir: -1, rimDir: -1, col: '#fff6dc', rimOp: 0.5, shadeCol: '#3a2436', shadeOp: 0.36 };
/** closed path with a shaded right/bottom side, a lit left/top edge and clipped `inner` texture; the ink outline stays on top */
const cel = (d, fill, o = {}) => L.celShape(d, fill, { sw: 2.4, shDepth: 6, rimW: 2, light: PROP_LIGHT, box: boxOf(d), ...o });
/** bounds of an absolute-command path: keeps the shading masks as small as the shape, so auto-fitted sheets measure the real prop */
const boxOf = (d) => {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const add = (x, y, a = 0, b = 0) => { x0 = Math.min(x0, x - a); x1 = Math.max(x1, x + a); y0 = Math.min(y0, y - b); y1 = Math.max(y1, y + b); };
  let px = 0, py = 0;
  for (const [, c, args] of d.matchAll(/([A-DF-Za-df-z])([^A-DF-Za-df-z]*)/g)) {
    const n = (args.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
    if (c === 'Z') continue;
    if (!'MLHVCQA'.includes(c)) throw new Error(`boxOf: use absolute path commands, not "${c}"`);
    if (c === 'H') for (const x of n) add(px = x, py);
    else if (c === 'V') for (const y of n) add(px, py = y);
    else if (c === 'A') for (let i = 0; i < n.length; i += 7) add(px = n[i + 5], py = n[i + 6], 0, n[i + 1]);
    else for (let i = 0; i < n.length; i += 2) add(px = n[i], py = n[i + 1]);
  }
  return [x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2].map(v => Math.round(v * 10) / 10);
};
const dRect = (x, y, w, h, q = 0) => q ? `M ${x + q} ${y} H ${x + w - q} Q ${x + w} ${y} ${x + w} ${y + q} V ${y + h - q} Q ${x + w} ${y + h} ${x + w - q} ${y + h} H ${x + q} Q ${x} ${y + h} ${x} ${y + h - q} V ${y + q} Q ${x} ${y} ${x + q} ${y} Z` : `M ${x} ${y} H ${x + w} V ${y + h} H ${x} Z`;
const dEll = (cx, cy, rx, ry = rx) => `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx - rx} ${cy} Z`;
const ink = (d, sw = 1, op = 0.5, col = C.ink) => path(d, 'none', { stroke: col, sw, op });           // fine detail line
const tone = (d, col, op = 0.3) => path(d, col, { stroke: 'none', op });                              // flat patch (shadow, stain, glint)
const glint = (d, op = 0.55) => tone(d, '#ffffff', op);
const seeded = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** fixed random specks (pores, rust, grit) inside the box x,y,w,h */
const specks = (seed, n, [x, y, w, h], col, op = 0.35, size = 1.2) => { const R = seeded(seed); let s = ''; for (let i = 0; i < n; i++) s += ell(x + R() * w, y + R() * h, size * (0.4 + R()), size * (0.3 + R() * 0.7), col, { stroke: 'none', op }); return s; };
/** wood grain: long wavy lines and one knot, drawn along x */
const grain = (x, y, w, h, col = '#2e1a0e', op = 0.32, gap = 6) => {
  let s = '', i = 0;
  for (let gy = y + gap / 2; gy < y + h; gy += gap, i++) { const b = i % 2 ? 1.6 : -1.4; s += ink(`M ${x} ${gy.toFixed(1)} q ${w * 0.25} ${b} ${w * 0.5} 0 t ${w * 0.5} 0`, 0.9, op, col); }
  return s;
};
/** straight handle between two points: outlined, cel-shaded, with grain along it */
const shaft = (x1, y1, x2, y2, w, col, o = {}) => {
  const len = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI, h = w / 2, up = Math.abs(a) > 90 ? -1 : 1;
  let s = rect(0, -h, len, w, col, { stroke: 'none', rx: h * 0.6 }) + rect(0.5, up > 0 ? h * 0.15 : -h, len - 1, h * 0.85, '#2b1a20', { stroke: 'none', op: 0.32, rx: h * 0.4 }) + line(h, -h * 0.5 * up, len - h, -h * 0.5 * up, { stroke: '#fff2d0', sw: Math.max(0.7, w * 0.14), op: 0.5 });
  if (o.grain !== false) for (let gx = 5; gx < len - 9; gx += 13) s += line(gx, h * 0.12, gx + 7, h * 0.2, { stroke: '#2e1a0e', sw: 0.8, op: 0.4 });
  for (const n of o.nodes ?? []) s += rect(len * n - 1.4, -h - 0.7, 2.8, w + 1.4, col, { sw: 1.1, rx: 1 });     // bamboo joints
  return g(s + rect(0, -h, len, w, 'none', { sw: o.sw ?? 2, rx: h * 0.6 }), `translate(${x1} ${y1}) rotate(${a.toFixed(2)})`);
};
const strokeEl = (d, col, w, o = {}) => L.el('path', { d, fill: 'none', stroke: col, 'stroke-width': w, 'stroke-linecap': o.cap ?? 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': o.dash, opacity: o.op, transform: o.tf }, null);
/** bent metal rod / ring: ink edge, body, lower shade, upper shine */
const tube = (d, w, col, o = {}) => strokeEl(d, C.ink, w + (o.ow ?? 3)) + strokeEl(d, shade(col, -0.28), w) + strokeEl(d, col, w * 0.62, { tf: `translate(${-w * 0.14} ${-w * 0.16})` }) + strokeEl(d, '#ffffff', w * 0.2, { op: o.shine ?? 0.6, tf: `translate(${-w * 0.2} ${-w * 0.22})` });
/** twisted rope along any path */
const rope = (d, w, col = '#b5925b') => strokeEl(d, C.ink, w + 2.6) + strokeEl(d, col, w) + strokeEl(d, shade(col, -0.36), w * 0.92, { dash: `1.3 ${(w * 0.72).toFixed(1)}`, cap: 'butt', op: 0.75 }) + strokeEl(d, shade(col, 0.45), w * 0.2, { op: 0.6, tf: `translate(${-w * 0.2} ${-w * 0.2})` });
/** thin rising smoke, moves with t */
const smokeLine = (x, y, h, t = 0, w = 2.4, op = 0.6) => { const d = Math.sin(t * 3 + x) * 3; const p = `M ${x} ${y} C ${x - 9 + d} ${y - h * 0.3} ${x + 9 - d} ${y - h * 0.55} ${x + d} ${y - h * 0.78} S ${x + 5 - d} ${y - h * 0.95} ${x + 3 + d} ${y - h}`; return strokeEl(p, '#a9a6a2', w + 1.4, { op: op * 0.45 }) + strokeEl(p, '#e9e6e0', w * 0.7, { op }); };
const PROPS = {
  money: (o = {}) => S.taka(0, 0, o.scale ?? 0.45, o.value ?? '১০০', o.color ?? '#8ea6c9'),
  letter: () => g(rect(-34, -24, 68, 48, '#fbf8f0', { sw: 2.2 }) + path('M -34 -24 L 0 4 L 34 -24', 'none', { sw: 1.8 })),
  phone: () => S.phoneSmall(0, 0, 1, false),
  bag: () => g(rect(-30, -24, 60, 46, '#3e5f8f', { rx: 4, sw: 2.8 }) + path('M -10 -24 L -10 -32 L 10 -32 L 10 -24', 'none', { sw: 2.6 })),
  file: () => S.fileFolder(0, 0, 0.9),
  baby: (o = {}) => g(ell(0, 0, 30, 17, '#f2e6c8', { sw: 2.6 }) + circ(20, -5, 11, o.skin ?? '#f2c592', { sw: 2.2 }) + path('M 16 -6 q 2 2 4 0 M 22 -6 q 2 2 4 0', 'none', { sw: 1.4 })),
  kantha: (o = {}) => g(kanthaPattern(o.w ?? 120, o.h ?? 70, o.color ?? '#c9352b')),
  kantha_folded: (o = {}) => g(kanthaPattern(110, 26, o.color ?? '#c9352b') + g(kanthaPattern(110, 26, '#2f6b8a'), 'translate(4 -24)') + g(kanthaPattern(110, 26, '#3b7a5a'), 'translate(-3 -48)')),
  needle: () => g(line(-18, 10, 18, -10, { stroke: '#9aa3a8', sw: 3 }) + path('M 18 -10 Q 40 -30 30 10 Q 24 30 50 20', 'none', { stroke: '#d0342c', sw: 1.6 })),
  sweets: () => g(rect(-40, -26, 80, 52, '#f4efe3', { sw: 2.6, rx: 4 }) + rect(-40, -26, 80, 14, '#c9352b', { sw: 2.2 }) + text(0, 14, 'মিষ্টি', { size: 18, fill: '#c9352b' })),
  pot: (o = {}) => g(path('M -40 0 Q -44 -50 0 -54 Q 44 -50 40 0 Q 30 20 0 22 Q -30 20 -40 0 Z', '#3a3a3a', { sw: 3 }) + ell(0, -50, 40, 9, o.full === false ? '#2a2a2a' : '#f4f1e6', { sw: 2.4 })),
  plate: (o = {}) => g(ell(0, 0, 46, 12, '#d8dcdf', { sw: 2.4 }) + (o.empty ? '' : ell(0, -4, 26, 7, '#f4f1e6', { sw: 1.6 }))),
  umbrella: (o = {}) => {
    const t = o.t ?? 0;
    if (o.open === false) return g(path('M -7 -50 L 7 -50 L 3 40 L -3 40 Z', '#2c2c34', { sw: 2.2 }) + line(0, -60, 0, 50, { sw: 3 }) + path('M 0 50 q 0 10 -10 10', 'none', { sw: 3 }));
    const tilt = Math.sin(t * 3.1) * 3.5;
    let drops = '';
    if (o.rain) {
      for (let i = 0; i < 4; i++) {
        const ph = (t * 2.4 + i * 0.25) % 1;
        const dx = -42 + i * 28, dy = -48 + ph * 34;
        drops += line(dx, dy, dx - 3, dy + 10, { stroke: '#d8eefc', sw: 1.8, op: +(0.8 * (1 - ph)).toFixed(2) });
      }
    }
    const shaftBottom = o.held ? 105 : 54;
    return g(path('M -76 0 Q 0 -82 76 0 Z', o.color ?? '#2c2c34', { sw: 2.6 }) + path('M -76 0 Q -38 -10 0 0 Q 38 -10 76 0', 'none', { sw: 2.2 }) + line(0, -40, 0, shaftBottom, { sw: 3 }) + path(`M 0 ${shaftBottom} q 0 10 -10 10`, 'none', { sw: 3 }) + drops, `rotate(${tilt.toFixed(2)} 0 ${shaftBottom})`);
  },
  flower: () => g(line(0, 0, 0, 40, { stroke: '#3b7a5a', sw: 3 }) + [0, 72, 144, 216, 288].map(a => ell(Math.cos(a * Math.PI / 180) * 9, Math.sin(a * Math.PI / 180) * 9, 7, 5, '#e9708f', { sw: 1.4 })).join('') + circ(0, 0, 5, '#e9c24c', { sw: 1.2 })),
  book: () => g(rect(-30, -22, 60, 44, '#2f6b8a', { sw: 2.4, rx: 2 }) + line(0, -22, 0, 22, { sw: 1.6 })),
  glass: () => g(path('M -12 -24 L 12 -24 L 9 20 L -9 20 Z', '#e9f2f6', { sw: 2.2 }) + rect(-10, -4, 20, 22, '#c98a52', { sw: 0, stroke: 'none', op: 0.8 })),
  roti_plate: (o = {}) => {
    const cnt = o.count ?? (o.value ? parseInt(o.value, 10) || 1 : 5);
    let s = ell(0, 4, 52, 16, '#9c7128', { sw: 2.4 }) + ell(0, 0, 50, 14, '#d9ab50', { sw: 2.4 }) + ell(0, 0, 38, 9, '#c49236', { sw: 1.4 });
    const roti = (rx, ry) => ell(rx, ry, 20, 7, '#e8c688', { sw: 1.8 }) + circ(rx - 6, ry - 1, 2.2, '#8b5a2b', { stroke: 'none', op: 0.6 }) + circ(rx + 5, ry + 1, 2.8, '#8b5a2b', { stroke: 'none', op: 0.55 }) + circ(rx, ry - 2, 1.8, '#8b5a2b', { stroke: 'none', op: 0.5 });
    for (let i = 0; i < Math.min(cnt, 5); i++) s += roti((i % 2 ? 3 : -3), -3 - i * 4.5);
    return s;
  },
  claw_plate: (o = {}) => {
    const t = o.t ?? 1;
    const s1 = t > 0.2 ? path('M -22 -6 L 18 7', 'none', { stroke: '#2a0f0f', sw: 2.6 }) : '';
    const s2 = t > 0.42 ? path('M -14 -8 L 26 5', 'none', { stroke: '#2a0f0f', sw: 2.6 }) : '';
    const s3 = t > 0.64 ? path('M -26 -2 L 10 9', 'none', { stroke: '#2a0f0f', sw: 2.6 }) : '';
    return g(ell(0, 4, 52, 16, '#9c7128', { sw: 2.4 }) + ell(0, 0, 50, 14, '#d9ab50', { sw: 2.4 }) + ell(0, 0, 38, 9, '#c49236', { sw: 1.4 }) + s1 + s2 + s3);
  },
  floating_roti: (o = {}) => {
    const t = o.t ?? 0.5;
    const lift = t < 0.28 ? (t / 0.28) : 1;
    const easeLift = 1 - Math.pow(1 - lift, 3);
    const ry = 10 - easeLift * 54 + Math.sin(t * 28) * 1.4;
    const rx = Math.sin(t * 17) * 1.2;
    const eat = t < 0.28 ? 0 : Math.min(1, (t - 0.28) / 0.62);
    const remScale = Math.max(0, 1 - eat);
    const op = t > 0.88 ? Math.max(0, 1 - (t - 0.88) / 0.12) : 1;
    let s = ell(0, 16, 52, 16, '#9c7128', { sw: 2.4 }) + ell(0, 12, 50, 14, '#d9ab50', { sw: 2.4 }) + ell(0, 12, 38, 9, '#c49236', { sw: 1.4 });
    // eerie shadow on the empty plate as roti rises
    s += ell(0, 12, 18 * (1 - 0.5 * easeLift), 5 * (1 - 0.5 * easeLift), '#1a1410', { stroke: 'none', op: 0.35 * (1 - eat) });
    if (remScale > 0.02 && op > 0.02) {
      const w = 22 * (0.35 + 0.65 * remScale), h = 8 * (0.4 + 0.6 * remScale);
      s += g(
        ell(rx, ry, w, h, '#e8c688', { sw: 1.8 }) +
        circ(rx - w * 0.3, ry - 1, 2.0 * remScale, '#8b5a2b', { stroke: 'none', op: 0.6 }) +
        circ(rx + w * 0.25, ry + 1, 2.4 * remScale, '#8b5a2b', { stroke: 'none', op: 0.55 }),
        null, { op }
      );
      // torn crumbs falling & vanishing while being eaten
      if (eat > 0.05 && eat < 0.95) {
        for (let i = 0; i < 4; i++) {
          const ct = ((eat * 5 + i * 0.27) % 1);
          const cx = rx + (i - 1.5) * 9 + Math.sin(ct * 12 + i) * 3;
          const cy = ry + ct * 28;
          s += circ(cx, cy, 2.2 * (1 - ct), '#e8c688', { stroke: '#8b5a2b', sw: 0.8, op: (1 - ct) * 0.85 });
        }
      }
    }
    return s;
  },
  lantern: (o = {}) => {
    const lit = o.lit !== false, t = o.t ?? 0, fl = 1 + Math.sin(t * 12.56) * 0.08;
    return g(
      (lit ? softGlow(0, -14, 108 * fl, '#ffaa38', +(0.58 + Math.sin(t * 12.56) * 0.08).toFixed(2), { core: '#fff6c8', mid: '#df621a' }) : '') +
      rect(-16, 12, 32, 10, '#4a3525', { sw: 2.2, rx: 3 }) +
      path('M -12 12 L -16 -24 L 16 -24 L 12 12 Z', lit ? '#ffd97a' : '#4a5260', { sw: 2.2, op: lit ? 0.9 : 0.6 }) +
      (lit ? ell(0, -6, 6 * fl, 11 * fl, '#fff3b0', { stroke: 'none' }) + ell(0, -4, 3.5 * fl, 6 * fl, '#ff8811', { stroke: 'none' }) : '') +
      rect(-18, -30, 36, 8, '#4a3525', { sw: 2.2, rx: 2 }) +
      path('M -14 -28 Q 0 -52 14 -28', 'none', { stroke: '#3a2a20', sw: 2.6 })
    );
  },
  // Handheld flashlight / torch with grip centered at (0,0) and volumetric beam anchored directly at the lens (+20, 0).
  // Because the beam lives inside the prop's own SVG group, it ALWAYS stays 100% locked to the character's hand, flip, scale, and angle.
  flashlight: (o = {}) => {
    const lit = o.lit !== false && o.beam !== false;
    const dir = o.dir === -1 ? -1 : 1;
    const bLen = o.beamLen ?? 340;
    const bOp = o.beamOp ?? 0.28;
    const bAngle = o.beamAngle ?? 0;
    const bodyCol = o.color ?? '#2f3946';
    const trimCol = o.trim ?? '#5c6b7a';
    const beam = lit
      ? LT.volumetricCone(20, 0, {
          kind: 'torch',
          angle: -90 + bAngle,
          topW: 16,
          botW: o.beamWidth ?? Math.round(bLen * 0.56),
          len: bLen,
          color: o.beamColor ?? '#ffe6a3',
          op: bOp,
          dust: o.dust !== false,
          dustCount: o.dustCount ?? 6,
          T: o.t ?? 0,
          uid: L.uid,
        })
      : '';
    const inner =
      beam +
      // Rubber grip barrel centered on palm origin (0,0)
      rect(-16, -6, 26, 12, bodyCol, { sw: 2.2, rx: 3 }) +
      rect(-11, -5, 4, 10, '#1e252e', { stroke: 'none', op: 0.55 }) +
      rect(-4, -5, 4, 10, '#1e252e', { stroke: 'none', op: 0.55 }) +
      // Power switch on top
      rect(-5, -9, 8, 3.5, '#d6513c', { sw: 1.3, rx: 1.2 }) +
      // Flared bezel head extending to lens at x = +20
      path('M 10 -6 L 20 -11 L 20 11 L 10 6 Z', trimCol, { sw: 2.2 }) +
      // Curved glass lens cap
      ell(20, 0, 3.2, 9.5, lit ? '#fff8d4' : '#7b8794', { sw: 1.8 });
    return dir < 0 ? g(inner, 'scale(-1 1)') : g(inner);
  },
  torch: (o = {}) => PROPS.flashlight(o),

  // ---------- 1. Tea Cups & Beverages ----------
  tea_cup: (o = {}) => g(
    ell(0, 22, 42, 10, '#ebe4d2', { sw: 2.4 }) +
    path('M 24 -8 Q 42 -8 42 4 Q 42 16 20 16', 'none', { sw: 4.5 }) +
    path('M 24 -8 Q 42 -8 42 4 Q 42 16 20 16', 'none', { stroke: o.color ?? '#f4efe3', sw: 2.2 }) +
    path('M -28 -16 L 28 -16 Q 26 20 0 22 Q -26 20 -28 -16 Z', o.color ?? '#f4efe3', { sw: 2.6 }) +
    ell(0, -16, 28, 7, o.liquid ?? '#c9884c', { sw: 2 }) +
    steamWisps(0, -28, o.t ?? 0.5)
  ),
  tea_pot: (o = {}) => g(
    path('M -28 24 Q -42 22 -42 0 Q -42 -22 -20 -26 L 20 -26 Q 42 -22 42 0 Q 42 22 28 24 Z', '#dff0f6', { sw: 2.6, op: 0.9 }) +
    path('M -38 4 Q 0 10 38 4 Q 36 22 26 23 L -26 23 Q -36 22 -38 4 Z', '#c97c38', { sw: 0, stroke: 'none', op: 0.85 }) +
    path('M -24 14 Q -10 18 4 14 M -12 20 Q 6 22 20 17', 'none', { stroke: '#4a5a28', sw: 3 }) +
    path('M -40 -2 Q -58 -10 -56 -22 L -46 -22 Q -46 -12 -36 -10', 'none', { sw: 4.5 }) +
    path('M 40 -14 Q 56 -14 56 2 Q 56 16 38 16', 'none', { sw: 4.5 }) +
    ell(0, -26, 20, 6, '#e6f4f8', { sw: 2.2 }) +
    circ(0, -34, 6, '#7b4d2f', { sw: 2 }) +
    steamWisps(-48, -30, o.t ?? 0.5, 2)
  ),
  clay_cup: (o = {}) => g(
    path('M -24 -18 L 24 -18 L 18 24 Q 0 28 -18 24 Z', '#b86a42', { sw: 2.6 }) +
    path('M -22 -4 Q 0 0 22 -4 M -20 8 Q 0 12 20 8', 'none', { stroke: '#8f4c2a', sw: 1.8 }) +
    ell(0, -18, 24, 6.5, '#c9884c', { sw: 2 }) +
    steamWisps(0, -28, o.t ?? 0.5)
  ),
  porcelain_cup: (o = {}) => {
    const t = o.t ?? 0.5, stir = Math.sin(t * 6.28) * 5;
    return g(
      ell(0, 22, 44, 10, '#f8f5ec', { sw: 2.4 }) +
      ell(0, 22, 32, 6, 'none', { stroke: '#4f7fb5', sw: 1.4 }) +
      path('M 24 -8 Q 42 -10 40 2 Q 38 14 20 14', 'none', { sw: 4 }) +
      path('M -28 -16 L 28 -16 Q 24 20 0 22 Q -24 20 -28 -16 Z', '#fbf9f2', { sw: 2.6 }) +
      path('M -26 -6 Q 0 -1 26 -6', 'none', { stroke: '#4f7fb5', sw: 2 }) +
      ell(0, -16, 28, 7, '#d99640', { sw: 2 }) +
      line(6 + stir * 0.4, -15, 24 + stir, -40, { stroke: '#9aa3a8', sw: 3.4 }) +
      ell(26 + stir, -42, 5, 3, '#c8d0d4', { sw: 1.6 }) +
      steamWisps(0, -28, t, 2)
    );
  },
  brass_kettle: (o = {}) => g(
    path('M -32 24 L -36 -10 Q -34 -24 0 -24 Q 34 -24 36 -10 L 32 24 Z', '#d9a43c', { sw: 2.8 }) +
    path('M -32 -4 L 32 -4', 'none', { stroke: '#9e701e', sw: 2 }) +
    path('M 34 0 Q 54 -12 58 -28 L 50 -30 Q 46 -18 32 -12', '#d9a43c', { sw: 2.4 }) +
    path('M -28 -16 Q -30 -44 0 -44 Q 30 -44 28 -16', 'none', { stroke: '#5a3a20', sw: 4.2 }) +
    ell(0, -24, 18, 5, '#e8be5a', { sw: 2 }) +
    circ(0, -31, 5, '#9e701e', { sw: 1.8 }) +
    steamWisps(55, -34, o.t ?? 0.5, 2)
  ),
  iced_coffee: (o = {}) => {
    const t = o.t ?? 0, dy1 = Math.sin(t * 6.28) * 1.8, dy2 = Math.cos(t * 6.28) * 1.8;
    const b1 = (t * 1.3) % 1, b2 = (t * 1.3 + 0.5) % 1;
    return g(
      line(8, -24, 22, -52, { stroke: '#d0342c', sw: 4 }) +
      path('M -22 -24 L 22 -24 L 16 32 Q 0 36 -16 32 Z', '#f4efe3', { sw: 2.6 }) +
      path('M -20 -6 L 20 -6 L 16 30 Q 0 34 -16 30 Z', '#8c5a3c', { sw: 0, stroke: 'none' }) +
      path('M -20 -6 Q 0 2 20 -6 L 21 -16 Q 0 -10 -21 -16 Z', '#efe5d2', { sw: 0, stroke: 'none' }) +
      rect(-12, -16 + dy1, 12, 12, '#dff2f8', { sw: 1.6, rx: 2, tf: `rotate(${(-10 + dy1).toFixed(1)})` }) +
      rect(2, -14 + dy2, 11, 11, '#dff2f8', { sw: 1.6, rx: 2, tf: `rotate(${(14 - dy2).toFixed(1)})` }) +
      circ(-6, 20 - b1 * 28, 1.8, '#ffffff', { stroke: 'none', op: 0.7 * (1 - b1) }) +
      circ(7, 22 - b2 * 28, 1.5, '#ffffff', { stroke: 'none', op: 0.7 * (1 - b2) }) +
      path('M -22 -24 L 22 -24 L 16 32 Q 0 36 -16 32 Z', 'none', { sw: 2.6 })
    );
  },
  green_tea: (o = {}) => g(
    path('M -24 -18 L 24 -18 L 19 24 Q 0 28 -19 24 Z', '#e4f2ee', { sw: 2.4, op: 0.92 }) +
    path('M -21 -8 L 21 -8 L 18 22 Q 0 26 -18 22 Z', '#8cb85c', { sw: 0, stroke: 'none', op: 0.78 }) +
    ell(0, -18, 24, 6, '#9ec96e', { sw: 2 }) +
    path('M 6 -16 Q 18 -30 28 -26 Q 22 -14 6 -16 Z', '#3b7a4a', { sw: 1.8 }) +
    path('M 6 -16 Q -4 -30 -12 -24 Q -6 -14 6 -16 Z', '#4c945c', { sw: 1.8 }) +
    steamWisps(0, -30, o.t ?? 0.5, 2)
  ),
  iced_tea: (o = {}) => {
    const t = o.t ?? 0, dy1 = Math.sin(t * 6.28) * 1.6, dy2 = Math.cos(t * 6.28) * 1.6;
    const b1 = (t * 1.4) % 1, b2 = (t * 1.4 + 0.5) % 1;
    return g(
      circ(20, -24, 14, '#f4c842', { sw: 2.2 }) +
      circ(20, -24, 10, '#fbe68a', { sw: 1.2 }) +
      path('M -22 -24 L 22 -24 L 17 32 Q 0 36 -17 32 Z', '#e8f4f8', { sw: 2.6 }) +
      path('M -20 -10 L 20 -10 L 16 30 Q 0 34 -16 30 Z', '#c96828', { sw: 0, stroke: 'none', op: 0.85 }) +
      rect(-12, -14 + dy1, 12, 12, '#dff2f8', { sw: 1.6, rx: 2, tf: `rotate(${(-8 + dy1).toFixed(1)})` }) +
      rect(2, -10 + dy2, 11, 11, '#dff2f8', { sw: 1.6, rx: 2, tf: `rotate(${(12 - dy2).toFixed(1)})` }) +
      circ(-7, 22 - b1 * 28, 1.8, '#fff8dc', { stroke: 'none', op: 0.8 * (1 - b1) }) +
      circ(8, 24 - b2 * 28, 1.5, '#fff8dc', { stroke: 'none', op: 0.8 * (1 - b2) }) +
      path('M -22 -24 L 22 -24 L 17 32 Q 0 36 -17 32 Z', 'none', { sw: 2.6 })
    );
  },
  breakfast_tea: (o = {}) => g(
    ell(-16, 16, 40, 12, '#f4efe3', { sw: 2.4 }) +
    path('M -38 14 L -32 -12 Q -16 -22 2 -12 L 8 14 Z', '#d49a5a', { sw: 2.2 }) +
    path('M -32 12 L -28 -8 Q -16 -16 -4 -8 L 0 12 Z', '#e8c488', { sw: 1.6 }) +
    rect(-20, -4, 12, 8, '#f6d44c', { sw: 1.4, rx: 2 }) +
    path('M 14 -6 L 44 -6 Q 42 18 29 20 Q 16 18 14 -6 Z', '#f4efe3', { sw: 2.4 }) +
    path('M 42 -2 Q 52 -2 52 6 Q 52 14 40 14', 'none', { sw: 3 }) +
    ell(29, -6, 15, 4.5, '#c9884c', { sw: 1.8 }) +
    steamWisps(29, -16, o.t ?? 0.5, 2)
  ),
  tea_leaf: () => g(
    path('M -4 34 Q -2 0 4 -24', 'none', { stroke: '#4c7a34', sw: 3 }) +
    path('M 0 10 Q -32 2 -36 -16 Q -14 -20 0 10 Z', '#5f9a3e', { sw: 2.2 }) +
    path('M 1 -2 Q 34 -10 38 -28 Q 14 -30 1 -2 Z', '#4c8832', { sw: 2.2 }) +
    path('M 4 -24 Q 0 -40 8 -46 Q 14 -36 4 -24 Z', '#7eb852', { sw: 2 })
  ),

  // ---------- 2. Mobile & Smartphones ----------
  smartphone: (o = {}) => {
    const t = o.t ?? 0, pulse = Math.sin(t * 6.28);
    return g(
      (o.lit ? softGlow(0, 0, 98 + pulse * 4, '#7fe0d0', +(0.46 + pulse * 0.06).toFixed(2), { core: '#e6fffb', mid: '#2fa8a0' }) : '') +
      rect(-22, -42, 44, 84, '#242933', { rx: 8, sw: 2.8 }) +
      rect(-18, -34, 36, 68, o.screen ?? '#9fe0d0', { rx: 4, sw: 1.6 }) +
      rect(-8, -39, 16, 3, '#11141a', { rx: 1.5, stroke: 'none' }) +
      rect(-14, -22 + pulse * 1.2, 28, 12, '#ffffff', { rx: 3, sw: 1.4 }) +
      circ(-9, -16 + pulse * 1.2, 3 + pulse * 0.6, '#d0342c', { stroke: 'none' }) +
      line(-3, -16 + pulse * 1.2, 10, -16 + pulse * 1.2, { sw: 1.8 })
    );
  },
  smartphone_ear: (o = {}) => g(
    rect(-8, -38, 16, 76, '#242933', { rx: 6, sw: 2.8 }) +
    rect(-6.5, -32, 4, 64, '#7fe0d0', { rx: 2, stroke: 'none', op: 0.8 }) +
    rect(0.5, -30, 5.5, 18, '#11141a', { rx: 2, stroke: 'none' })
  ),
  smartphone_back: (o = {}) => {
    const t = o.t ?? 0, pulse = Math.sin(t * 6.28);
    return g(
      softGlow(0, -14, 68 + pulse * 4, '#7fe0d0', 0.42, { core: '#e6fffb', mid: '#2fa8a0' }) +
      rect(-22, -40, 44, 80, '#242933', { rx: 8, sw: 3 }) +
      rect(-10, -35, 20, 14, '#141820', { rx: 4, sw: 1.6 }) +
      circ(-4, -28, 3.0, '#3a6b9a', { sw: 1.2 }) +
      circ(4, -28, 3.0, '#5a4a9a', { sw: 1.2 }) +
      circ(0, -6, 3.2, '#4a5568', { stroke: 'none' })
    );
  },
  smartphone_charging: (o = {}) => {
    const t = o.t ?? 0, ch = (t * 1.2) % 1, h = 6 + ch * 19;
    return g(
      rect(-22, -48, 44, 78, '#242933', { rx: 8, sw: 2.8 }) +
      rect(-18, -40, 36, 62, '#1e2c3a', { rx: 4, sw: 1.6 }) +
      rect(-10, -22, 20, 30, 'none', { stroke: '#7ae082', sw: 2.2, rx: 3 }) +
      rect(-8, 6 - h, 16, h, '#58c964', { stroke: 'none', rx: 1 }) +
      path('M 2 -18 L -4 -8 L 1 -8 L -2 2 L 5 -10 L 0 -10 Z', '#ffe066', { stroke: 'none', op: 0.65 + 0.35 * Math.abs(Math.sin(t * 9.42)) }) +
      rect(-5, 30, 10, 9, '#d8dce0', { sw: 2 }) +
      path('M 0 39 Q 0 50 18 52', 'none', { stroke: '#4a5260', sw: 3 })
    );
  },
  smartphone_call: (o = {}) => {
    const t = o.t ?? 0, ring = (t * 1.5) % 1, nod = Math.sin(t * 6.28) * 1.2;
    return g(
      rect(-24, -44, 48, 88, '#242933', { rx: 8, sw: 2.8 }) +
      rect(-20, -36, 40, 72, '#cfe4f2', { rx: 4, sw: 1.6 }) +
      circ(0, -10 + nod, 12, '#f0c38e', { sw: 2 }) +
      path('M -14 14 Q 0 2 14 14 L 14 20 L -14 20 Z', '#4f7fb5', { sw: 2 }) +
      circ(-4, -12 + nod, 1.8, C.ink, { stroke: 'none' }) + circ(4, -12 + nod, 1.8, C.ink, { stroke: 'none' }) +
      path(`M -4 ${(-5 + nod).toFixed(1)} Q 0 ${(-1 + nod).toFixed(1)} 4 ${(-5 + nod).toFixed(1)}`, 'none', { sw: 1.6 }) +
      circ(0, 28, 5 + ring * 7, 'none', { stroke: '#3b9a5a', sw: 1.4, op: 0.85 * (1 - ring) }) +
      circ(0, 28, 5, '#3b9a5a', { sw: 1.4 })
    );
  },
  smartphone_camera: (o = {}) => {
    const t = o.t ?? 0, glint = 0.25 + 0.6 * Math.abs(Math.sin(t * 6.28));
    return g(
      rect(-24, -44, 48, 88, '#303846', { rx: 8, sw: 2.8 }) +
      rect(-18, -38, 22, 26, '#1b2028', { rx: 5, sw: 2 }) +
      circ(-11, -31, 4.5, '#3a6b9a', { sw: 1.6 }) +
      circ(-11, -19, 4.5, '#5a4a9a', { sw: 1.6 }) +
      circ(-1, -25, 4.5, '#3a6b9a', { sw: 1.6 }) +
      circ(-12, -32, 1.8, '#a6e8ff', { stroke: 'none', op: glint }) +
      circ(-12, -20, 1.6, '#d8b4ff', { stroke: 'none', op: glint }) +
      circ(-1, -33, 2.2, '#f4e8b0', { stroke: 'none', op: 0.6 + glint * 0.4 })
    );
  },
  smartphone_map: (o = {}) => {
    const t = o.t ?? 0, ring = (t * 1.5) % 1;
    return g(
      rect(-24, -44, 48, 88, '#242933', { rx: 8, sw: 2.8 }) +
      rect(-20, -36, 40, 72, '#e8efe2', { rx: 4, sw: 1.6 }) +
      path('M -18 -10 L 18 -10 M -6 -34 L -6 34 M 10 -34 L 10 34', 'none', { stroke: '#cbd6c4', sw: 4 }) +
      path('M -10 24 L -10 0 L 10 0 L 10 -20', 'none', { stroke: '#2d82d6', sw: 4.5 }) +
      circ(10, -22, 5 + ring * 8, 'none', { stroke: '#d0342c', sw: 1.4, op: 0.85 * (1 - ring) }) +
      circ(10, -22, 5, '#d0342c', { sw: 1.6 })
    );
  },
  button_phone: () => g(
    rect(-18, -42, 36, 84, '#363c48', { rx: 7, sw: 2.6 }) +
    rect(-13, -34, 26, 26, '#9cb89c', { rx: 3, sw: 1.8 }) +
    rect(-12, -2, 24, 38, '#4a5262', { rx: 3, sw: 1.6 }) +
    [0, 1, 2, 3].map(r => [0, 1, 2].map(c => rect(-9 + c * 7, 2 + r * 8, 5, 5, '#e8ecf0', { sw: 1, rx: 1 })).join('')).join('')
  ),
  onion: () => g(
    path('M -18 4 C -22 -12 -6 -22 0 -28 C 6 -22 22 -12 18 4 C 15 18 6 22 0 22 C -6 22 -15 18 -18 4 Z', '#9b2c5c', { sw: 2.4 }) +
    path('M -9 -14 Q -4 0 -6 18 M 6 -16 Q 9 0 5 18', 'none', { stroke: '#6b183d', sw: 1.6, op: 0.6 }) +
    path('M -5 -28 L 0 -36 L 5 -28', 'none', { stroke: '#5d7a3a', sw: 2.2 }) +
    ell(-7, -4, 4, 8, '#d46a92', { stroke: 'none', op: 0.45 })
  ),
  earbuds: () => g(
    rect(-28, -14, 56, 40, '#f4efe3', { rx: 14, sw: 2.6 }) +
    path('M -28 2 Q 0 8 28 2', 'none', { sw: 2 }) +
    rect(-22, -26, 44, 16, '#e6dfd0', { rx: 8, sw: 2.2 }) +
    circ(-11, -18, 6, '#ffffff', { sw: 2 }) + line(-11, -12, -11, -2, { sw: 3.5 }) +
    circ(11, -18, 6, '#ffffff', { sw: 2 }) + line(11, -12, 11, -2, { sw: 3.5 }) +
    circ(0, 16, 2.5, '#58c964', { stroke: 'none' })
  ),

  // ---------- 3. Laptops & Workspace ----------
  laptop: (o = {}) => {
    const t = o.t ?? 0, sx = -32 + ((t * 1.2) % 1) * 58;
    return g(
      rect(-46, -40, 92, 56, '#3a4250', { rx: 5, sw: 2.8 }) +
      rect(-40, -34, 80, 44, o.screen ?? '#bfe0ee', { rx: 2, sw: 1.8 }) +
      line(sx, -32, sx - 8, 8, { stroke: '#ffffff', sw: 6, op: 0.25 }) +
      path('M -46 16 L 46 16 L 56 32 L -56 32 Z', '#8f98a6', { sw: 2.6 }) +
      rect(-36, 19, 72, 6, '#4a5260', { sw: 1.2, rx: 1 }) +
      rect(-10, 27, 20, 4, '#6a7280', { sw: 1, rx: 1 })
    );
  },
  laptop_code: (o = {}) => {
    const t = o.t ?? 0, type = Math.sin(t * 9.42) * 8, cur = Math.sin(t * 12.56) >= 0 ? 1 : 0.15;
    return g(
      rect(-46, -40, 92, 56, '#2a303c', { rx: 5, sw: 2.8 }) +
      rect(-40, -34, 80, 44, '#1b222c', { rx: 2, sw: 1.8 }) +
      line(-34, -26, -12, -26, { stroke: '#58d4e8', sw: 2.8 }) +
      line(-30, -18, 8, -18, { stroke: '#e8b658', sw: 2.8 }) +
      line(-30, -10, -4, -10, { stroke: '#7ae082', sw: 2.8 }) +
      line(-34, -2, 6 + type, -2, { stroke: '#e86f68', sw: 2.8 }) +
      rect(10 + type, -5, 3, 6, '#ffffff', { stroke: 'none', op: cur }) +
      rect(16, -28, 18, 30, '#263242', { sw: 1.2, rx: 2 }) +
      path('M -46 16 L 46 16 L 56 32 L -56 32 Z', '#8f98a6', { sw: 2.6 })
    );
  },
  laptop_closed: () => g(
    path('M -48 6 L 48 6 L 56 18 L -56 18 Z', '#b4bcc8', { sw: 2.6 }) +
    rect(-56, 18, 112, 8, '#7a8290', { sw: 2.4, rx: 3 }) +
    line(-14, 22, 14, 22, { stroke: '#3a4250', sw: 2.2 })
  ),
  monitor: (o = {}) => {
    const t = o.t ?? 0, p = Math.sin(t * 6.28);
    return g(
      rect(-52, -42, 104, 62, '#2c323e', { rx: 5, sw: 2.8 }) +
      (o.off ? rect(-46, -36, 92, 50, '#0b0d12', { rx: 2, sw: 1.8 }) + rect(-44, -34, 88, 6, '#ffffff', { stroke: 'none', rx: 2, op: 0.06 }) + circ(38, 10, 2, '#d33', { stroke: 'none' }) :
        rect(-46, -36, 92, 50, '#d8ebf6', { rx: 2, sw: 1.8 }) +
        rect(-38, -28, 34 + p * 6, 8, '#6fa8d6', { stroke: 'none', rx: 2, op: 0.65 }) +
        rect(-38, -14, 48 - p * 5, 6, '#8ac49e', { stroke: 'none', rx: 2, op: 0.65 })) +
      rect(-8, 20, 16, 14, '#6a7280', { sw: 2.4 }) +
      ell(0, 36, 26, 6, '#505864', { sw: 2.4 })
    );
  },
  headphones: () => g(
    path('M -32 8 C -36 -38 36 -38 32 8', 'none', { sw: 7 }) +
    path('M -32 8 C -36 -38 36 -38 32 8', 'none', { stroke: '#4a5260', sw: 3.4 }) +
    ell(-32, 14, 10, 16, '#2c323e', { sw: 2.6 }) +
    ell(32, 14, 10, 16, '#2c323e', { sw: 2.6 }) +
    ell(-27, 14, 4, 11, '#7b8494', { sw: 1.4 }) +
    ell(27, 14, 4, 11, '#7b8494', { sw: 1.4 })
  ),
  desk_lamp: (o = {}) => {
    const t = o.t ?? 0, gp = 0.34 + Math.sin(t * 6.28) * 0.06;
    return g(
      (o.lit !== false ? path('M 10 -14 L -26 42 L 48 42 Z', '#ffe699', { stroke: 'none', op: gp }) : '') +
      ell(-16, 36, 24, 7, '#7b4d2f', { sw: 2.6 }) +
      path('M -16 34 L -26 -8 L 6 -28', 'none', { sw: 5.5 }) +
      path('M -16 34 L -26 -8 L 6 -28', 'none', { stroke: '#c9883c', sw: 2.4 }) +
      path('M -4 -30 L 22 -30 L 32 -12 L -12 -12 Z', '#3b7a5a', { sw: 2.6 }) +
      circ(10, -11, 5, '#fff3b0', { sw: 1.6 })
    );
  },

  // ---------- 4. Books, Notebooks & Reading ----------
  open_book: () => g(
    path('M -44 -22 L 0 -16 L 44 -22 L 48 22 L 0 28 L -48 22 Z', '#7b4d2f', { sw: 2.6 }) +
    path('M -40 -26 Q -20 -30 0 -20 L 0 22 Q -20 14 -44 18 Z', '#fbf8f0', { sw: 2.2 }) +
    path('M 40 -26 Q 20 -30 0 -20 L 0 22 Q 20 14 44 18 Z', '#f4efe3', { sw: 2.2 }) +
    line(-32, -12, -8, -10, { sw: 1.5, op: 0.55 }) + line(-32, -2, -8, 0, { sw: 1.5, op: 0.55 }) + line(-32, 8, -12, 9, { sw: 1.5, op: 0.55 }) +
    line(8, -10, 32, -12, { sw: 1.5, op: 0.55 }) + line(8, 0, 32, -2, { sw: 1.5, op: 0.55 }) +
    path('M 14 -22 L 14 34 L 18 28 L 22 34 L 22 -22 Z', '#c9352b', { sw: 1.6 })
  ),
  book_stack: () => g(
    rect(-42, 12, 84, 16, '#2f6b8a', { sw: 2.4, rx: 3 }) + rect(-36, 15, 72, 10, '#f4efe3', { sw: 1.2 }) +
    rect(-38, -6, 76, 16, '#c9352b', { sw: 2.4, rx: 3 }) + rect(-32, -3, 64, 10, '#f4efe3', { sw: 1.2 }) +
    rect(-34, -24, 68, 16, '#3b7a5a', { sw: 2.4, rx: 3 }) + rect(-28, -21, 56, 10, '#f4efe3', { sw: 1.2 })
  ),
  notebook: () => g(
    rect(-28, -34, 56, 68, '#d9b35c', { sw: 2.6, rx: 4 }) +
    rect(-22, -30, 44, 60, '#fbf8f0', { sw: 1.8, rx: 2 }) +
    [-22, -10, 2, 14, 24].map(y => line(-14, y, 16, y, { stroke: '#9ab6d4', sw: 1.4 })).join('') +
    [-24, -12, 0, 12, 24].map(y => circ(-28, y, 3, '#3a4250', { sw: 1.4 })).join('') +
    line(18, 22, 34, -26, { stroke: '#2c3e66', sw: 5 })
  ),
  fountain_pen: () => g(
    path('M -32 24 L -18 14 L 28 -26 L 34 -20 L -12 20 Z', '#1f232c', { sw: 2.4 }) +
    path('M -36 28 L -32 24 L -20 18 L -28 28 Z', '#e3b23c', { sw: 1.8 }) +
    line(6, -6, 12, 0, { stroke: '#e3b23c', sw: 3 })
  ),
  highlighter: () => g(
    rect(-34, -10, 48, 20, '#f6d83c', { sw: 2.4, rx: 4 }) +
    rect(12, -8, 10, 16, '#2b211b', { sw: 1.8, rx: 2 }) +
    path('M 22 -6 L 34 -4 L 30 6 L 22 6 Z', '#ffe84d', { sw: 2 }),
    'rotate(-25)'
  ),
  diary: () => g(
    rect(-26, -34, 52, 68, '#6e3b28', { sw: 2.8, rx: 5 }) +
    rect(-20, -28, 40, 56, 'none', { stroke: '#d9a448', sw: 1.8, rx: 3 }) +
    rect(16, -6, 14, 12, '#d9a448', { sw: 2, rx: 3 }) +
    path('M 4 34 L 4 46 L 8 42 L 12 46 L 12 34 Z', '#c9352b', { sw: 1.4 })
  ),
  kids_book: () => g(
    path('M -44 -20 L 0 -14 L 44 -20 L 46 24 L 0 30 L -46 24 Z', '#e0703a', { sw: 2.6 }) +
    path('M -40 -22 L 0 -16 L 0 24 L -42 20 Z', '#fff8e8', { sw: 2 }) +
    path('M 40 -22 L 0 -16 L 0 24 L 42 20 Z', '#fff8e8', { sw: 2 }) +
    circ(-20, -4, 9, '#f6c94c', { sw: 1.6 }) +
    path('M 10 14 L 22 -6 L 34 14 Z', '#5f9a4e', { sw: 1.6 }) +
    circ(28, -10, 5, '#e9708f', { sw: 1.4 })
  ),

  // ---------- 5. Medicine Bottles, Pills & Health ----------
  medicine_bottle: (o = {}) => g(
    rect(-20, -16, 40, 50, o.color ?? '#c86a24', { sw: 2.6, rx: 6 }) +
    rect(-16, -26, 32, 12, '#f4efe3', { sw: 2.4, rx: 2 }) +
    rect(-18, -2, 36, 26, '#fbf8f0', { sw: 1.8, rx: 2 }) +
    path('M 0 3 L 0 19 M -8 11 L 8 11', 'none', { stroke: '#c9352b', sw: 4 })
  ),
  capsules: () => g(
    pillShape(-18, -6, 14, -25, '#d0342c', '#f4efe3') +
    pillShape(12, -10, 14, 30, '#2f6b8a', '#f6c94c') +
    circ(-4, 16, 8, '#fbf8f0', { sw: 2.2 }) + line(-10, 16, 2, 16, { sw: 1.4 }) +
    circ(18, 16, 7, '#f2a33a', { sw: 2 })
  ),
  pill_box: () => g(
    rect(-44, -18, 88, 36, '#e8f0f4', { sw: 2.6, rx: 5 }) +
    [-22, 0, 22].map(x => line(x, -18, x, 18, { sw: 2 })).join('') +
    circ(-33, 0, 5.5, '#d0342c', { sw: 1.5 }) +
    circ(-11, 0, 5.5, '#f6c94c', { sw: 1.5 }) +
    circ(11, 0, 5.5, '#3b7a5a', { sw: 1.5 }) +
    circ(33, 0, 5.5, '#4f7fb5', { sw: 1.5 })
  ),
  dropper_bottle: (o = {}) => {
    const ph = ((o.t ?? 0) * 1.4) % 1, dy = ph * 18, dop = ph < 0.85 ? 1 : (1 - ph) / 0.15;
    return g(
      rect(-16, -4, 32, 38, '#7a441e', { sw: 2.6, rx: 5 }) +
      rect(-14, 6, 28, 20, '#f4efe3', { sw: 1.6 }) +
      rect(-9, -14, 18, 10, '#2c2c34', { sw: 2, rx: 2 }) +
      path('M -7 -14 Q -7 -32 0 -32 Q 7 -32 7 -14 Z', '#2c2c34', { sw: 2.2 }) +
      path(`M 22 ${(-14 + dy).toFixed(1)} Q 28 ${(-4 + dy).toFixed(1)} 22 ${dy.toFixed(1)} Q 16 ${(-4 + dy).toFixed(1)} 22 ${(-14 + dy).toFixed(1)} Z`, '#9fe0f0', { sw: 1.8, op: dop })
    );
  },
  syrup_bottle: () => g(
    rect(-28, -14, 36, 50, '#8a4a24', { sw: 2.6, rx: 6 }) +
    rect(-22, -26, 24, 12, '#f4efe3', { sw: 2.2, rx: 2 }) +
    rect(-25, 0, 30, 24, '#fbf8f0', { sw: 1.8 }) +
    path('M 14 14 L 34 14 L 31 36 L 17 36 Z', '#e4f2f8', { sw: 2.2 }) +
    path('M 16 24 L 32 24 L 30 35 L 18 35 Z', '#e0703a', { sw: 0, stroke: 'none' })
  ),
  first_aid_kit: () => g(
    path('M -14 -26 L -14 -36 L 14 -36 L 14 -26', 'none', { sw: 4 }) +
    rect(-36, -26, 72, 54, '#f8f6f0', { sw: 2.8, rx: 6 }) +
    path('M 0 -14 L 0 16 M -15 1 L 15 1', 'none', { stroke: '#d0342c', sw: 7 })
  ),
  inhaler: (o = {}) => {
    const ph = ((o.t ?? 0) * 1.3) % 1, mx = 32 + ph * 14, mop = 0.75 * (1 - ph);
    return g(
      path('M -16 -30 L 6 -30 L 6 12 L 26 12 L 26 30 L -16 30 Z', '#4f86c6', { sw: 2.6 }) +
      rect(-12, -44, 14, 16, '#d8dee4', { sw: 2.2, rx: 2 }) +
      rect(22, 13, 6, 16, '#2c3e66', { sw: 1.8 }) +
      circ(mx, 21 - ph * 5, 3 + ph * 4, '#dff2f8', { stroke: 'none', op: mop }) +
      circ(mx + 3, 24 + ph * 3, 2.5 + ph * 3, '#dff2f8', { stroke: 'none', op: mop * 0.8 })
    );
  },
  blister_pack: () => g(
    rect(-30, -22, 60, 44, '#cfd6dc', { sw: 2.6, rx: 4 }) +
    [-16, 0, 16].map(x => [-9, 9].map(y => circ(x, y, 6, '#f8f6f0', { sw: 1.8 })).join('')).join('')
  ),

  // ---------- 6. Everyday Objects & Lifestyle ----------
  keys: () => g(
    circ(-10, -16, 12, 'none', { stroke: '#9aa3a8', sw: 3.5 }) +
    path('M -4 -8 L 16 20 L 22 14 L 16 8 L 22 4 L 2 -12', '#d9a448', { sw: 2.2 }) +
    path('M -14 -6 L -22 24 L -14 26 L -14 18 L -8 18 L -8 -6', '#b8c0c8', { sw: 2.2 })
  ),
  eyeglasses: () => g(
    circ(-20, 4, 15, 'rgba(255,255,255,0.28)', { stroke: '#3a2c22', sw: 3 }) +
    circ(20, 4, 15, 'rgba(255,255,255,0.28)', { stroke: '#3a2c22', sw: 3 }) +
    path('M -5 2 Q 0 -4 5 2', 'none', { stroke: '#3a2c22', sw: 3 }) +
    path('M -35 2 L -46 -18 L -38 -22 M 35 2 L 46 -18 L 38 -22', 'none', { stroke: '#3a2c22', sw: 2.6 })
  ),
  sunglasses: () => g(
    path('M -40 -6 L -4 -6 Q -6 16 -22 16 Q -38 16 -40 -6 Z', '#1f232c', { sw: 2.8 }) +
    path('M 4 -6 L 40 -6 Q 38 16 22 16 Q 6 16 4 -6 Z', '#1f232c', { sw: 2.8 }) +
    line(-4, -4, 4, -4, { sw: 3 }) +
    line(-32, -2, -22, 10, { stroke: '#6c7a8e', sw: 2.2 }) +
    line(12, -2, 22, 10, { stroke: '#6c7a8e', sw: 2.2 })
  ),
  wristwatch: (o = {}) => {
    const a = ((o.t ?? 0) * Math.PI * 2);
    return g(
      rect(-10, -44, 20, 88, '#6e3f24', { sw: 2.6, rx: 4 }) +
      circ(0, 0, 22, '#d8dde2', { sw: 2.8 }) +
      circ(0, 0, 17, '#fbf8f0', { sw: 1.8 }) +
      line(0, 0, 0, -10, { sw: 2.6 }) +
      line(0, 0, 9, 4, { sw: 2 }) +
      line(0, 0, Math.sin(a) * 13, -Math.cos(a) * 13, { stroke: '#d0342c', sw: 1.4 })
    );
  },
  candle: (o = {}) => {
    const fl = 1 + Math.sin((o.t ?? 0) * 14) * 0.08;
    return g(
      softGlow(0, -24, 78 * fl, '#ffae42', 0.62, { core: '#fff5c2', mid: '#d9621a' }) +
      rect(-14, -8, 28, 44, '#f6efe0', { sw: 2.4, rx: 3 }) +
      path('M -14 -8 Q -6 2 0 -4 Q 6 4 14 -8', '#fffaf0', { sw: 1.6 }) +
      line(0, -8, 0, -15, { sw: 2 }) +
      path(`M 0 ${-14} Q -8 ${-24 * fl} 0 ${-36 * fl} Q 8 ${-24 * fl} 0 -14 Z`, '#ff9922', { sw: 1.6 }) +
      ell(0, -22, 2.8, 6, '#fff4a8', { stroke: 'none' })
    );
  },
  water_bottle: () => g(
    rect(-14, -22, 28, 56, '#4f86b8', { sw: 2.6, rx: 6 }) +
    rect(-12, -4, 24, 18, '#9fd0ee', { sw: 1.6 }) +
    rect(-8, -32, 16, 10, '#2c3e66', { sw: 2.4, rx: 2 }) +
    path('M -5 -32 Q -5 -40 0 -40 Q 5 -40 5 -32', 'none', { sw: 2.4 })
  ),
  backpack: () => g(
    path('M -10 -34 Q 0 -46 10 -34', 'none', { sw: 4 }) +
    rect(-26, -32, 52, 66, '#3b6a5a', { sw: 2.8, rx: 14 }) +
    rect(-18, -2, 36, 26, '#2d5246', { sw: 2.2, rx: 6 }) +
    line(-14, 6, 14, 6, { stroke: '#d9a448', sw: 2.6 })
  ),
  spice_pot: () => g(
    path('M -32 0 Q -36 -30 0 -32 Q 36 -30 32 0 Q 24 22 0 24 Q -24 22 -32 0 Z', '#c97a38', { sw: 2.8 }) +
    ell(0, -28, 30, 8, '#8a4c1c', { sw: 2.2 }) +
    circ(-10, -28, 5, '#d0342c', { sw: 1.4 }) +
    circ(2, -29, 5, '#e9c24c', { sw: 1.4 }) +
    circ(12, -27, 5, '#5f8a3e', { sw: 1.4 })
  ),
  flower_vase: () => g(
    line(0, -6, -12, -32, { stroke: '#3b7a5a', sw: 3 }) +
    line(0, -6, 0, -38, { stroke: '#3b7a5a', sw: 3 }) +
    line(0, -6, 14, -30, { stroke: '#3b7a5a', sw: 3 }) +
    circ(-12, -34, 8, '#e9708f', { sw: 1.8 }) + circ(-12, -34, 3, '#f6c94c', { stroke: 'none' }) +
    circ(0, -40, 9, '#f2a33a', { sw: 1.8 }) + circ(0, -40, 3.5, '#7b4d2f', { stroke: 'none' }) +
    circ(14, -32, 8, '#c0396b', { sw: 1.8 }) + circ(14, -32, 3, '#f6c94c', { stroke: 'none' }) +
    path('M -12 -6 L 12 -6 L 22 24 Q 0 32 -22 24 Z', '#4f7fb5', { sw: 2.6 })
  ),
  wallet: () => g(
    rect(-22, -24, 34, 20, '#58a85c', { sw: 2, rx: 2, tf: 'rotate(-10)' }) +
    rect(-32, -16, 64, 42, '#6b3e24', { sw: 2.8, rx: 6 }) +
    rect(10, -2, 24, 14, '#542e18', { sw: 2.2, rx: 3 }) +
    circ(18, 5, 3, '#e9c24c', { stroke: 'none' })
  ),
  sneakers: () => g(
    path('M -38 14 L 38 14 L 38 22 L -38 22 Z', '#f4efe3', { sw: 2.4 }) +
    path('M -34 14 L -32 -12 L -14 -14 L 6 0 L 34 4 Q 40 8 38 14 Z', '#d0342c', { sw: 2.6 }) +
    path('M 14 14 Q 30 4 38 14 Z', '#f4efe3', { sw: 2 }) +
    line(-12, -6, -4, -2, { stroke: '#f4efe3', sw: 2.2 }) +
    line(-6, -1, 2, 3, { stroke: '#f4efe3', sw: 2.2 })
  ),
  perfume: (o = {}) => {
    const ph = ((o.t ?? 0) * 1.4) % 1, sop = 0.7 * (1 - ph);
    return g(
      rect(-8, -36, 16, 14, '#d9a448', { sw: 2.2, rx: 2 }) +
      rect(-5, -22, 10, 6, '#b8862e', { sw: 1.8 }) +
      rect(-24, -16, 48, 48, '#f6dce4', { sw: 2.6, rx: 8 }) +
      rect(-16, -4, 32, 24, '#fbf8f0', { sw: 1.6, rx: 2 }) +
      line(-8, 8, 8, 8, { stroke: '#7b4d2f', sw: 1.8 }) +
      circ(12 + ph * 16, -32 - ph * 8, 2.5 + ph * 3, '#fff0f6', { stroke: 'none', op: sop }) +
      circ(14 + ph * 12, -26 - ph * 2, 2 + ph * 2, '#fff0f6', { stroke: 'none', op: sop * 0.8 })
    );
  },

  // ---------- 7. Nature, Weather & Atmosphere (Inserts) ----------
  sunrise_card: (o = {}) => {
    const t = o.t ?? 0, gp = Math.sin(t * 6.28);
    return g(
      circ(0, 0, 38, '#f6dca5', { sw: 2.8 }) +
      softGlow(0, 2, 56 + gp * 5, '#ffbe55', +(0.56 + gp * 0.08).toFixed(2), { core: '#fff5c8', mid: '#e07a24' }) +
      path('M -36 8 A 36 36 0 0 0 36 8 Z', '#6f9fb8', { sw: 2 }) +
      path('M -18 8 A 18 18 0 0 1 18 8 Z', '#f28c38', { sw: 2 }) +
      line(-30, 8, 30, 8, { sw: 2 }) +
      line(-12 + gp * 3, 18, 12 + gp * 3, 18, { stroke: '#fff3d0', sw: 2 })
    );
  },
  rain_window: (o = {}) => {
    const t = o.t ?? 0;
    const drops = [[-18, -28, 0], [-12, -28, 0.45], [16, -28, 0.2], [20, -28, 0.65]].map(([x, y0, off]) => {
      const ph = (t * 1.5 + off) % 1, y = y0 + ph * 44, op = ph < 0.85 ? 0.9 : (1 - ph) / 0.15;
      return line(x, y, x - 3, y + 9, { stroke: '#e8f4fc', sw: 2.4, op });
    }).join('');
    return g(
      rect(-36, -36, 72, 72, '#6f8ea6', { sw: 2.8, rx: 3 }) +
      line(0, -36, 0, 36, { stroke: '#7b4d2f', sw: 4 }) +
      line(-36, 0, 36, 0, { stroke: '#7b4d2f', sw: 4 }) +
      drops
    );
  },
  dew_leaf: (o = {}) => {
    const t = o.t ?? 0, gl = 0.55 + 0.45 * Math.sin(t * 6.28);
    return g(
      path('M -32 24 Q -24 -24 32 -28 Q 22 22 -32 24 Z', '#4c8c42', { sw: 2.6 }) +
      path('M -28 20 Q 0 0 26 -24', 'none', { stroke: '#2c5a24', sw: 2 }) +
      circ(-4, -2, 6.5, '#d8f2fc', { sw: 1.8 }) +
      circ(-6, -4, 2, '#ffffff', { stroke: 'none', op: gl }) +
      circ(12, -12, 4.5, '#d8f2fc', { sw: 1.6 }) +
      circ(11, -13.5, 1.4, '#ffffff', { stroke: 'none', op: gl })
    );
  },
  night_sky: (o = {}) => {
    const t = o.t ?? 0, s1 = 0.55 + 0.45 * Math.sin(t * 6.28), s2 = 0.55 + 0.45 * Math.sin(t * 6.28 + 2.1), s3 = 0.55 + 0.45 * Math.sin(t * 6.28 + 4.2);
    return g(
      circ(0, 0, 38, '#1b2444', { sw: 2.8 }) +
      path('M -6 -20 A 18 18 0 1 0 18 6 A 14 14 0 1 1 -6 -20 Z', '#f6df88', { sw: 2 }) +
      circ(16, -16, 2.2 + s1 * 1.1, '#fff', { stroke: 'none', op: s1 }) +
      circ(-20, 14, 1.8 + s2, '#fff', { stroke: 'none', op: s2 }) +
      circ(8, 20, 1.8 + s3, '#fff', { stroke: 'none', op: s3 })
    );
  },

  // ---------- 8. Food, Fruits & Kitchen ----------
  mango: () => g(
    path('M 4 -24 Q 18 -36 28 -26 Q 16 -14 4 -24 Z', '#4c8832', { sw: 2 }) +
    path('M 0 -24 C 24 -26 32 4 14 24 C -4 36 -26 24 -22 2 C -18 -16 -10 -22 0 -24 Z', '#f6b82c', { sw: 2.6 }) +
    path('M -12 -6 Q -10 10 -2 18', 'none', { stroke: '#fbe288', sw: 2.4 })
  ),
  pizza_slice: () => g(
    path('M -28 -22 Q 0 -30 28 -22 L 0 32 Z', '#f4c852', { sw: 2.6 }) +
    path('M -30 -20 Q 0 -30 30 -20 L 26 -12 Q 0 -20 -26 -12 Z', '#d49048', { sw: 2.4 }) +
    circ(-8, -6, 6, '#c9352b', { sw: 1.8 }) +
    circ(9, -2, 5.5, '#c9352b', { sw: 1.8 }) +
    circ(0, 12, 5, '#c9352b', { sw: 1.8 })
  ),
  milk_biscuit: () => g(
    path('M -26 -24 L 4 -24 L 0 28 L -22 28 Z', '#e4f2f8', { sw: 2.4 }) +
    path('M -24 -10 L 2 -10 L 0 26 L -22 26 Z', '#fbf9f2', { sw: 0, stroke: 'none' }) +
    path('M -26 -24 L 4 -24 L 0 28 L -22 28 Z', 'none', { sw: 2.4 }) +
    circ(22, 12, 16, '#d99c58', { sw: 2.4 }) +
    circ(18, 8, 2.2, '#5a341c', { stroke: 'none' }) + circ(26, 12, 2.4, '#5a341c', { stroke: 'none' }) + circ(20, 18, 2, '#5a341c', { stroke: 'none' })
  ),
  roti_tawa: (o = {}) => {
    const t = o.t ?? 0.5, pf = 1 + Math.sin(t * 6.28) * 0.04;
    return g(
      line(28, 4, 52, 14, { stroke: '#2c2c34', sw: 6 }) +
      ell(-6, 4, 38, 16, '#3a3a44', { sw: 2.8 }) +
      ell(-6, 2, 22 * pf, 10 * pf, '#e8c688', { sw: 2 }) +
      circ(-12, 0, 2.5, '#9c6228', { stroke: 'none', op: 0.7 }) +
      circ(0, 4, 2.2, '#9c6228', { stroke: 'none', op: 0.7 }) +
      steamWisps(-6, -10, t, 2)
    );
  },
  biryani_pot: (o = {}) => g(
    path('M -32 -8 Q -42 22 0 28 Q 42 22 32 -8 Z', '#c96a38', { sw: 2.8 }) +
    ell(0, -10, 32, 8, '#f6e4b4', { sw: 2.2 }) +
    path('M -28 -18 Q 0 -30 28 -18 L 32 -12 Q 0 -18 -32 -12 Z', '#b05628', { sw: 2.4 }) +
    circ(0, -26, 5, '#8a3e1c', { sw: 2 }) +
    steamWisps(0, -34, o.t ?? 0.5, 2)
  ),
  ice_cream: () => g(
    path('M -18 -6 L 18 -6 L 0 42 Z', '#e2aa5c', { sw: 2.4 }) +
    line(-10, 6, 8, 16, { stroke: '#b87a32', sw: 1.6 }) +
    line(10, 6, -6, 18, { stroke: '#b87a32', sw: 1.6 }) +
    circ(-10, -12, 12, '#a8d878', { sw: 2.4 }) +
    circ(10, -12, 12, '#f28ca8', { sw: 2.4 }) +
    circ(0, -24, 13, '#fff4d8', { sw: 2.4 }) +
    circ(0, -38, 4.5, '#d0342c', { sw: 1.6 })
  ),
  honey_jar: (o = {}) => {
    const ph = ((o.t ?? 0) * 1.2) % 1, dy = ph * 20;
    return g(
      rect(-22, -14, 44, 46, '#f4a828', { sw: 2.6, rx: 10 }) +
      rect(-18, -24, 36, 10, '#8a5228', { sw: 2.4, rx: 3 }) +
      rect(-16, 0, 32, 20, '#fbf8f0', { sw: 1.6, rx: 2 }) +
      line(16, 4, 36, -34, { stroke: '#b87a38', sw: 3.5 }) +
      ell(36, -34, 7, 5, '#d49448', { sw: 2, tf: 'rotate(25 36 -34)' }) +
      circ(36, -26 + dy, 3.2, '#f4a828', { sw: 1.2, op: ph < 0.85 ? 1 : (1 - ph) / 0.15 })
    );
  },
  egg_pan: (o = {}) => {
    const t = o.t ?? 0.5, b = Math.abs(Math.sin(t * 9.42));
    return g(
      line(26, 2, 52, 10, { stroke: '#2c2c34', sw: 6 }) +
      circ(-6, 0, 34, '#3a3a44', { sw: 2.8 }) +
      circ(-6, 0, 28, '#4e4e58', { sw: 1.6 }) +
      path('M -22 -4 Q -10 -18 8 -10 Q 18 2 4 14 Q -12 20 -22 -4 Z', '#fbf9f2', { sw: 2 }) +
      circ(-4, 0, 9, '#f6b828', { sw: 1.8 }) +
      circ(-16, 6, 1.6 + b * 1.2, '#fff0c8', { stroke: 'none', op: 0.8 }) +
      steamWisps(-6, -18, t, 1)
    );
  },
  soup_bowl: (o = {}) => g(
    path('M -36 -4 L 36 -4 Q 32 24 0 26 Q -32 24 -36 -4 Z', '#d06a38', { sw: 2.6 }) +
    ell(0, -4, 36, 9, '#f2b840', { sw: 2.2 }) +
    circ(-10, -4, 3, '#4c8832', { stroke: 'none' }) + circ(8, -2, 3, '#4c8832', { stroke: 'none' }) +
    line(14, -4, 34, -26, { stroke: '#9aa3a8', sw: 3.4 }) +
    steamWisps(-4, -18, o.t ?? 0.5, 2)
  ),
  cake: (o = {}) => {
    const fl = 1 + Math.sin((o.t ?? 0) * 14) * 0.12;
    return g(
      circ(0, -28, 12 * fl, '#ffe070', { stroke: 'none', op: 0.35 }) +
      ell(0, 26, 42, 10, '#ebe4d2', { sw: 2.4 }) +
      rect(-30, -8, 60, 32, '#f4b8c8', { sw: 2.6, rx: 4 }) +
      path('M -30 -8 L 30 -8 L 30 4 Q 20 12 10 4 Q 0 12 -10 4 Q -20 12 -30 4 Z', '#fffaf4', { sw: 2.2 }) +
      line(0, -8, 0, -24, { stroke: '#f6d24c', sw: 4 }) +
      ell(0, -28, 3 * fl, 5.2 * fl, '#ff8811', { stroke: 'none' })
    );
  },
  watermelon: () => g(
    path('M -36 -6 A 36 36 0 0 0 36 -6 Z', '#3b7a3a', { sw: 2.8 }) +
    path('M -30 -6 A 30 30 0 0 0 30 -6 Z', '#e44248', { sw: 2 }) +
    circ(-12, 4, 2, '#1f1d22', { stroke: 'none' }) + circ(0, 10, 2, '#1f1d22', { stroke: 'none' }) + circ(12, 4, 2, '#1f1d22', { stroke: 'none' })
  ),
  noodles: (o = {}) => g(
    path('M -34 -2 L 34 -2 Q 28 24 0 26 Q -28 24 -34 -2 Z', '#c9352b', { sw: 2.6 }) +
    path('M -26 -2 Q -14 -16 0 -4 Q 14 -16 26 -2', '#f6d468', { sw: 2.2 }) +
    line(6, -6, 26, -34, { stroke: '#9aa3a8', sw: 3 }) +
    steamWisps(-6, -18, o.t ?? 0.5, 2)
  ),
  pancakes: () => g(
    ell(0, 22, 38, 10, '#ebe4d2', { sw: 2.4 }) +
    ell(0, 14, 28, 9, '#d9984c', { sw: 2.2 }) +
    ell(0, 4, 28, 9, '#e0a256', { sw: 2.2 }) +
    ell(0, -6, 28, 9, '#e6ae62', { sw: 2.2 }) +
    path('M -18 -8 Q 0 -14 18 -8 L 14 8 Q 8 2 2 10 L -6 4 Q -14 12 -18 -8 Z', '#a8561c', { sw: 1.6 }) +
    rect(-6, -16, 12, 7, '#f6d84c', { sw: 1.8, rx: 1 })
  ),
  juice_glass: (o = {}) => {
    const t = o.t ?? 0, b1 = (t * 1.4) % 1, b2 = (t * 1.4 + 0.5) % 1;
    return g(
      circ(18, -22, 12, '#f29828', { sw: 2 }) +
      line(-8, -22, -16, -46, { stroke: '#3b9a5a', sw: 3.8 }) +
      path('M -20 -22 L 20 -22 L 15 30 Q 0 34 -15 30 Z', '#e8f4f8', { sw: 2.6 }) +
      path('M -18 -8 L 18 -8 L 14 28 Q 0 32 -14 28 Z', '#f6a828', { sw: 0, stroke: 'none' }) +
      circ(-6, 22 - b1 * 26, 2, '#fff4b8', { stroke: 'none', op: 0.8 * (1 - b1) }) +
      circ(6, 24 - b2 * 26, 1.6, '#fff4b8', { stroke: 'none', op: 0.8 * (1 - b2) }) +
      path('M -20 -22 L 20 -22 L 15 30 Q 0 34 -15 30 Z', 'none', { sw: 2.6 })
    );
  },
  samosa_plate: () => g(
    ell(0, 14, 42, 12, '#d8dcdf', { sw: 2.4 }) +
    path('M -26 12 L -10 -14 L 4 12 Z', '#d9983c', { sw: 2.2 }) +
    path('M -4 14 L 14 -12 L 28 14 Z', '#e2a648', { sw: 2.2 })
  ),
  fruit_basket: () => g(
    circ(-14, -10, 14, '#d0342c', { sw: 2.2 }) +
    circ(14, -12, 13, '#f6b82c', { sw: 2.2 }) +
    path('M -12 -24 Q 4 -34 22 -16 Q 6 -16 -12 -24 Z', '#f6d84c', { sw: 2.2 }) +
    path('M -34 -2 L 34 -2 L 24 24 Q 0 30 -24 24 Z', '#b07a3c', { sw: 2.6 }) +
    line(-26, 8, 26, 8, { stroke: '#7a4e20', sw: 1.8 })
  ),
  chocolate_bar: () => g(
    rect(-22, -32, 44, 64, '#d0342c', { sw: 2.4, rx: 3 }) +
    rect(-20, -30, 40, 26, '#5c321c', { sw: 2.2, rx: 2 }) +
    line(0, -30, 0, -4, { stroke: '#3a1c0e', sw: 1.8 }) +
    line(-20, -17, 20, -17, { stroke: '#3a1c0e', sw: 1.8 })
  ),
  popcorn: () => g(
    circ(-14, -18, 9, '#fff6d8', { sw: 2 }) + circ(0, -22, 10, '#fff6d8', { sw: 2 }) + circ(14, -18, 9, '#fff6d8', { sw: 2 }) +
    path('M -24 -12 L 24 -12 L 18 32 L -18 32 Z', '#fbf8f0', { sw: 2.6 }) +
    path('M -14 -12 L -10 32 M 0 -12 L 0 32 M 14 -12 L 10 32', 'none', { stroke: '#d0342c', sw: 5 })
  ),
  mortar_pestle: () => g(
    line(8, -4, 24, -34, { stroke: '#8a8278', sw: 8 }) +
    path('M -30 -4 L 30 -4 Q 26 24 0 26 Q -26 24 -30 -4 Z', '#78726a', { sw: 2.6 }) +
    ell(0, -4, 30, 7, '#989088', { sw: 2.2 })
  ),
  coconut_drink: () => g(
    line(4, -22, 18, -46, { stroke: '#e0703a', sw: 3.8 }) +
    path('M -24 -10 Q -26 -30 0 -30 Q 26 -30 24 -10 Q 28 24 0 28 Q -28 24 -24 -10 Z', '#4c8c38', { sw: 2.6 }) +
    ell(0, -20, 12, 4, '#f4efe3', { sw: 1.8 })
  ),
  hot_chocolate: (o = {}) => g(
    path('M 22 -8 Q 36 -8 36 4 Q 36 16 20 16', 'none', { sw: 4.2 }) +
    rect(-24, -16, 48, 40, '#8c3a2c', { sw: 2.6, rx: 6 }) +
    ell(0, -16, 24, 6, '#5c321c', { sw: 2 }) +
    rect(-12, -22, 10, 7, '#fffaf4', { sw: 1.6, rx: 2 }) +
    rect(2, -21, 10, 7, '#fffaf4', { sw: 1.6, rx: 2 }) +
    steamWisps(0, -30, o.t ?? 0.5, 2)
  ),
  kitchen_knife: () => g(
    rect(-36, -12, 72, 44, '#c48a4c', { sw: 2.6, rx: 5 }) +
    path('M -24 6 L 8 -14 L 16 -6 L -14 14 Z', '#cfd6dc', { sw: 2.2 }) +
    line(12, -10, 28, -24, { stroke: '#3a2a20', sw: 6 }) +
    circ(-18, 20, 5, '#d0342c', { sw: 1.6 }) + circ(12, 18, 5, '#4c8c38', { sw: 1.6 })
  ),
  spice_jars: () => g(
    [[-24, '#e6a828'], [0, '#c9352b'], [24, '#4c8832']].map(([x, c]) =>
      rect(x - 10, -14, 20, 34, c, { sw: 2.2, rx: 4 }) +
      rect(x - 8, -22, 16, 8, '#7b4d2f', { sw: 2, rx: 2 }) +
      rect(x - 8, -2, 16, 12, '#fbf8f0', { sw: 1.2 })
    ).join('')
  ),

  // ---------- 9. Transport, City & Travel ----------
  suitcase: () => g(
    path('M -12 -32 L -12 -46 L 12 -46 L 12 -32', 'none', { stroke: '#4a5260', sw: 3.5 }) +
    rect(-26, -32, 52, 64, '#3a6a9a', { sw: 2.8, rx: 6 }) +
    line(-12, -32, -12, 32, { stroke: '#264a70', sw: 2.2 }) +
    line(12, -32, 12, 32, { stroke: '#264a70', sw: 2.2 }) +
    circ(-18, 36, 5, '#222', { sw: 1.8 }) + circ(18, 36, 5, '#222', { sw: 1.8 })
  ),
  traffic_light: () => g(
    line(0, 26, 0, 44, { stroke: '#4a5260', sw: 5 }) +
    rect(-16, -40, 32, 68, '#2c323e', { sw: 2.8, rx: 6 }) +
    circ(0, -24, 7.5, '#e03a32', { sw: 1.8 }) +
    circ(0, -6, 7.5, '#f2c230', { sw: 1.8 }) +
    circ(0, 12, 7.5, '#3aa858', { sw: 1.8 })
  ),
  street_sign: () => g(
    line(0, -32, 0, 40, { stroke: '#6a7280', sw: 5 }) +
    path('M -34 -26 L 20 -26 L 34 -16 L 20 -6 L -34 -6 Z', '#2f7a4a', { sw: 2.4 }) +
    path('M 34 0 L -20 0 L -34 10 L -20 20 L 34 20 Z', '#2f7a4a', { sw: 2.4 })
  ),
  boat_oar: () => g(
    path('M -40 4 L 40 4 L 28 24 L -28 24 Z', '#7b4d2f', { sw: 2.6 }) +
    path('M -22 4 Q 0 -18 22 4 Z', '#b08450', { sw: 2.2 }) +
    line(-6, 12, 32, -26, { stroke: '#5a381e', sw: 3.5 }) +
    ell(-10, 16, 10, 5, '#9c6838', { sw: 2, tf: 'rotate(-40 -10 16)' })
  ),
  motorcycle: () => g(
    circ(-24, 14, 14, '#2c323e', { sw: 2.6 }) + circ(-24, 14, 6, '#9aa3a8', { sw: 1.6 }) +
    circ(24, 14, 14, '#2c323e', { sw: 2.6 }) + circ(24, 14, 6, '#9aa3a8', { sw: 1.6 }) +
    path('M -24 14 L -6 -6 L 16 -6 L 24 14', 'none', { sw: 3.5 }) +
    path('M -16 -8 L 4 -12 L 16 -4 L -10 4 Z', '#d0342c', { sw: 2.4 }) +
    line(14, -6, 20, -22, { sw: 3 })
  ),
  airplane: () => g(
    path('M -38 2 Q 0 -10 38 0 Q 44 6 34 10 L -32 10 Z', '#f4f6f8', { sw: 2.6 }) +
    path('M -6 4 L -18 -24 L -4 -24 L 12 4 Z', '#3a6a9a', { sw: 2.2 }) +
    path('M -34 2 L -42 -14 L -32 -14 L -22 2 Z', '#d0342c', { sw: 2 })
  ),
  train_window: () => g(
    rect(-36, -32, 72, 64, '#5a6a7a', { sw: 2.8, rx: 10 }) +
    rect(-28, -24, 56, 48, '#bfe0ee', { sw: 2.2, rx: 6 }) +
    path('M -28 8 Q 0 -2 28 8 L 28 24 L -28 24 Z', '#5f9a4a', { sw: 1.8 }) +
    circ(14, -10, 7, '#f6d868', { stroke: 'none' })
  ),

  // ---------- 10. Business, Office & Tech ----------
  cardboard_box: () => g(
    rect(-30, -20, 60, 46, '#c89a64', { sw: 2.6, rx: 3 }) +
    path('M -30 -20 L -22 -32 L 22 -32 L 30 -20 Z', '#dfb47e', { sw: 2.4 }) +
    rect(-6, -32, 12, 24, '#e9d8b0', { sw: 1.6 })
  ),
  smartwatch: (o = {}) => {
    const t = o.t ?? 0, colon = Math.sin(t * 6.28) >= 0 ? ':' : ' ';
    return g(
      rect(-12, -40, 24, 80, '#2c323e', { sw: 2.4, rx: 4 }) +
      rect(-18, -20, 36, 40, '#1e242c', { sw: 2.6, rx: 8 }) +
      rect(-14, -15, 28, 30, '#2c4a66', { sw: 1.4, rx: 4 }) +
      text(0, 4, `10${colon}30`, { size: 11, fill: '#9fe0d0' })
    );
  },
  keyboard_mouse: () => g(
    rect(-44, -16, 62, 32, '#d8dee4', { sw: 2.4, rx: 4 }) +
    [0, 1, 2].map(r => [0, 1, 2, 3, 4].map(c => rect(-38 + c * 11, -10 + r * 8, 8, 5, '#fbf8f0', { sw: 1, rx: 1 })).join('')).join('') +
    ell(34, 2, 10, 16, '#f4f6f8', { sw: 2.4 }) +
    line(34, -14, 34, -2, { sw: 1.6 })
  ),
  invoice: () => g(
    rect(-26, -34, 52, 68, '#fbf8f0', { sw: 2.4, rx: 2 }) +
    line(-16, -20, 16, -20, { stroke: '#4f7fb5', sw: 3 }) +
    [-8, 2, 12].map(y => line(-16, y, 16, y, { sw: 1.6, op: 0.6 })).join('') +
    path('M -14 24 Q -4 18 4 24 Q 10 28 16 20', 'none', { stroke: '#2c3e66', sw: 2 })
  ),
  tablet_stylus: (o = {}) => {
    const t = o.t ?? 0, dx = Math.sin(t * 6.28) * 4, dy = Math.cos(t * 6.28) * 3;
    return g(
      rect(-36, -26, 72, 52, '#2c323e', { sw: 2.6, rx: 6 }) +
      rect(-30, -20, 60, 40, '#e8f2f8', { sw: 1.6, rx: 2 }) +
      path('M -18 8 Q -2 -14 14 4', 'none', { stroke: '#e0703a', sw: 3 }) +
      line(10 + dx, 18 + dy, 36 + dx, -18 + dy, { stroke: '#f4f6f8', sw: 4.5 })
    );
  },
  shopping_bag: () => g(
    path('M -10 -22 Q 0 -38 10 -22', 'none', { sw: 3 }) +
    path('M -24 -22 L 24 -22 L 28 28 L -28 28 Z', '#c89a64', { sw: 2.6 }) +
    circ(0, 4, 8, '#3b7a5a', { sw: 1.8 })
  ),
  gift_box: () => g(
    rect(-28, -14, 56, 44, '#d0342c', { sw: 2.6, rx: 3 }) +
    rect(-32, -24, 64, 14, '#e0423a', { sw: 2.6, rx: 3 }) +
    rect(-6, -24, 12, 54, '#f6d24c', { sw: 1.8 }) +
    path('M 0 -24 Q -18 -40 -14 -24 Z M 0 -24 Q 18 -40 14 -24 Z', '#f6d24c', { sw: 2 })
  ),
  desk_calendar: () => g(
    path('M -26 28 L -18 -24 L 18 -24 L 26 28 Z', '#fbf8f0', { sw: 2.4 }) +
    rect(-20, -24, 40, 14, '#c9352b', { sw: 2.2 }) +
    text(0, 14, '১৪', { size: 22, fill: C.ink })
  ),
  sticky_notes: () => g(
    rect(-24, -22, 48, 48, '#f6e058', { sw: 2.4, rx: 2, tf: 'rotate(-6)' }) +
    rect(-22, -20, 48, 48, '#a8e070', { sw: 2.4, rx: 2, tf: 'rotate(4)' }) +
    circ(2, -16, 4, '#d0342c', { sw: 1.6 })
  ),
  potted_plant: () => g(
    path('M -18 2 L 18 2 L 14 30 L -14 30 Z', '#c86a3a', { sw: 2.6 }) +
    rect(-21, -4, 42, 8, '#d47846', { sw: 2.2, rx: 2 }) +
    path('M 0 -4 Q -24 -28 -18 -40 Q -2 -26 0 -4 Z', '#4c8c42', { sw: 2.2 }) +
    path('M 0 -4 Q 24 -28 18 -40 Q 2 -26 0 -4 Z', '#5fa452', { sw: 2.2 }) +
    path('M 0 -4 Q -4 -36 0 -46 Q 6 -36 0 -4 Z', '#6cb85e', { sw: 2.2 })
  ),
  headset: () => g(
    path('M -28 6 C -30 -34 30 -34 28 6', 'none', { sw: 6 }) +
    ell(-28, 10, 9, 14, '#2c323e', { sw: 2.4 }) +
    ell(28, 10, 9, 14, '#2c323e', { sw: 2.4 }) +
    path('M -24 18 Q -12 30 4 28', 'none', { stroke: '#2c323e', sw: 3 }) +
    circ(6, 28, 4, '#4a5260', { sw: 1.6 })
  ),
  coffee_maker: (o = {}) => {
    const t = o.t ?? 0.5, ph = (t * 1.5) % 1;
    return g(
      rect(-28, -32, 56, 66, '#3a4250', { sw: 2.6, rx: 6 }) +
      rect(-20, -14, 40, 34, '#202630', { sw: 1.8 }) +
      path('M -10 -4 L 10 -4 L 8 18 L -8 18 Z', '#f4efe3', { sw: 2 }) +
      line(0, -14, 0, -4, { stroke: '#6b3e24', sw: 3 }) +
      circ(0, -12 + ph * 9, 2, '#6b3e24', { stroke: 'none' }) +
      steamWisps(0, -8, t, 1)
    );
  },
  coins: () => g(
    [16, 8, 0].map(y => ell(-10, y, 16, 6, '#e9b838', { sw: 2 })).join('') +
    [18, 10].map(y => ell(14, y, 16, 6, '#f6cc4c', { sw: 2 })).join('')
  ),

  // ---------- 11. Nature, Fantasy, Sci-Fi & 3D ----------
  butterfly: (o = {}) => {
    const t = o.t ?? 0, flap = (0.68 + 0.32 * Math.cos(t * 12.56)).toFixed(2), dy = (Math.sin(t * 6.28) * 3).toFixed(2);
    return g(
      g(
        path('M 0 -4 C -36 -36 -42 4 -12 10 C -34 20 -20 36 0 12 Z', '#f28c38', { sw: 2.4 }) +
        path('M 0 -4 C 36 -36 42 4 12 10 C 34 20 20 36 0 12 Z', '#f28c38', { sw: 2.4 }),
        `scale(${flap} 1)`
      ) +
      ell(0, 4, 3.5, 16, '#2b211b', { sw: 1.6 }) +
      path('M -2 -12 Q -10 -24 -16 -24 M 2 -12 Q 10 -24 16 -24', 'none', { sw: 1.8 }),
      `translate(0 ${dy})`
    );
  },
  water_lily: (o = {}) => {
    const t = o.t ?? 0, dy = Math.sin(t * 6.28) * 1.6, rip = (t * 1.2) % 1;
    return g(
      ell(0, 14, 36 + rip * 14, 12 + rip * 4, 'none', { stroke: '#a8d8f0', sw: 1.6, op: 0.7 * (1 - rip) }) +
      g(
        ell(0, 14, 36, 12, '#4c8c42', { sw: 2.4 }) +
        path('M -20 8 Q -24 -12 -6 -10 Q 0 -26 6 -10 Q 24 -12 20 8 Z', '#f49ab8', { sw: 2.4 }) +
        path('M -10 8 Q 0 -18 10 8 Z', '#f8c4d4', { sw: 1.8 }),
        `translate(0 ${dy.toFixed(2)})`
      )
    );
  },
  planet: (o = {}) => {
    const t = o.t ?? 0, mx = Math.cos(t * 6.28) * 38, my = Math.sin(t * 6.28) * 9, front = my >= 0;
    const moon = circ(mx, my - 4, 4.5, '#f4efe3', { sw: 1.4 });
    return g(
      (!front ? moon : '') +
      circ(0, 0, 24, '#4f86c6', { sw: 2.6 }) +
      ell(0, 0, 44, 10, 'none', { stroke: '#e9c24c', sw: 4.5, tf: 'rotate(-20)' }) +
      (front ? moon : '')
    );
  },
  prism: (o = {}) => {
    const t = o.t ?? 0, bp = 0.72 + 0.28 * Math.sin(t * 6.28);
    return g(
      line(-42, 4, -8, -4, { stroke: '#fff8d8', sw: 3.5, op: bp }) +
      path('M -26 24 L 0 -26 L 26 24 Z', '#d8f0f8', { sw: 2.6, op: 0.9 }) +
      line(12, -2, 42, -10 + Math.sin(t * 6.28) * 2, { stroke: '#e0423a', sw: 3, op: bp }) +
      line(14, 2, 42, Math.cos(t * 6.28) * 1.5, { stroke: '#f6d24c', sw: 3, op: bp }) +
      line(16, 6, 42, 10 - Math.sin(t * 6.28) * 2, { stroke: '#4f86c6', sw: 3, op: bp })
    );
  },
  crystal: (o = {}) => {
    const t = o.t ?? 0, dy = Math.sin(t * 6.28) * 2.5, gl = 0.5 + 0.5 * Math.sin(t * 9.42);
    return g(
      path('M -16 24 L -20 -6 L 0 -32 L 20 -6 L 16 24 Z', '#9be2f8', { sw: 2.6 }) +
      line(0, -32, 0, 24, { stroke: '#ffffff', sw: 2 }) +
      line(-20, -6, 20, -6, { stroke: '#62b8d8', sw: 1.8 }) +
      circ(-6, -14, 2.2, '#ffffff', { stroke: 'none', op: gl }),
      `translate(0 ${dy.toFixed(2)})`
    );
  },
  robot_hand: () => g(
    rect(-14, 4, 28, 28, '#9aa3a8', { sw: 2.4, rx: 4 }) +
    [-10, -2, 6, 14].map((x, i) => rect(x - 3, -24 + (i === 3 ? 8 : 0), 6, 28 - (i === 3 ? 8 : 0), '#cfd6dc', { sw: 2, rx: 2 })).join('')
  ),
  magic_lantern: (o = {}) => {
    const t = o.t ?? 0, fl = 1 + Math.sin(t * 9.42) * 0.1, dy = Math.sin(t * 6.28) * 4;
    return g(
      circ(0, 0, 34 * fl, '#ffcf66', { stroke: 'none', op: 0.32 + Math.sin(t * 9.42) * 0.08 }) +
      path('M -18 -14 L 18 -14 L 14 20 L -14 20 Z', '#f6b838', { sw: 2.4 }) +
      path('M -22 -14 L 0 -32 L 22 -14 Z', '#3a2a20', { sw: 2.4 }) +
      rect(-16, 20, 32, 8, '#3a2a20', { sw: 2.2 }) +
      circ(-26, -6 + dy, 2.2, '#fff4a8', { stroke: 'none', op: 0.85 }) +
      circ(26, 2 - dy, 2, '#fff4a8', { stroke: 'none', op: 0.85 })
    );
  },
  hologram: (o = {}) => {
    const t = o.t ?? 0, dy = Math.sin(t * 6.28) * 2.5, scan = 0.72 + 0.28 * Math.sin(t * 12.56);
    return g(
      ell(0, 26, 28, 8, '#3a4250', { sw: 2.4 }) +
      path('M -22 24 L -16 -24 L 16 -24 L 22 24 Z', '#7ae8f8', { stroke: 'none', op: 0.28 * scan }) +
      path(`M 0 ${(-32 + dy).toFixed(1)} L 16 ${(-20 + dy).toFixed(1)} L 16 ${dy.toFixed(1)} L 0 ${(12 + dy).toFixed(1)} L -16 ${dy.toFixed(1)} L -16 ${(-20 + dy).toFixed(1)} Z`, '#9ef4ff', { sw: 2, op: 0.85 * scan })
    );
  },
  magic_book: (o = {}) => {
    const t = o.t ?? 0, fl = 1 + Math.sin(t * 6.28) * 0.1, dy = Math.sin(t * 6.28) * 3;
    return g(
      circ(0, -10, 36 * fl, '#ffe070', { stroke: 'none', op: 0.34 }) +
      path('M -40 -14 L 0 -8 L 40 -14 L 44 24 L 0 30 L -44 24 Z', '#5a2e6a', { sw: 2.6 }) +
      path('M -36 -16 Q -18 -20 0 -10 L 0 24 Q -18 16 -40 20 Z', '#fff8e0', { sw: 2 }) +
      path('M 36 -16 Q 18 -20 0 -10 L 0 24 Q 18 16 40 20 Z', '#fff8e0', { sw: 2 }) +
      circ(0, -24 + dy, 5, '#ffd24c', { sw: 1.6 }) +
      circ(-16, -28 - dy * 0.8, 2, '#fff4a8', { stroke: 'none', op: 0.9 }) +
      circ(16, -22 + dy * 0.8, 2.2, '#fff4a8', { stroke: 'none', op: 0.9 })
    );
  },

  // ---------- 12. Education, Health, Home & Special ----------
  globe: (o = {}) => {
    const t = o.t ?? 0, dx = Math.sin(t * 6.28) * 5;
    return g(
      circ(0, -6, 24, '#4f86c6', { sw: 2.6 }) +
      path(`M ${(-14 + dx).toFixed(1)} -14 Q ${(-4 + dx).toFixed(1)} -22 ${(8 + dx).toFixed(1)} -10 Q ${(4 + dx).toFixed(1)} 2 ${(-10 + dx).toFixed(1)} 0 Z`, '#5f9a4a', { sw: 1.6 }) +
      path(`M ${(6 + dx * 0.6).toFixed(1)} 2 Q ${(18 + dx * 0.6).toFixed(1)} 0 ${(14 + dx * 0.6).toFixed(1)} 12 Q ${(4 + dx * 0.6).toFixed(1)} 14 ${(6 + dx * 0.6).toFixed(1)} 2 Z`, '#5f9a4a', { sw: 1.6 }) +
      path('M -28 -6 A 28 28 0 0 0 28 -6', 'none', { stroke: '#c99438', sw: 3.5 }) +
      line(0, 22, 0, 34, { stroke: '#c99438', sw: 4 }) +
      ell(0, 34, 18, 5, '#7b4d2f', { sw: 2.2 })
    );
  },
  microscope: () => g(
    rect(-22, 26, 44, 10, '#3a4250', { sw: 2.4, rx: 3 }) +
    path('M 12 26 Q 28 0 8 -22', 'none', { stroke: '#4a5260', sw: 6 }) +
    rect(-12, -32, 14, 34, '#d8dee4', { sw: 2.4, tf: 'rotate(20)' }) +
    rect(-20, 8, 26, 5, '#2c323e', { sw: 1.8 })
  ),
  lab_flask: (o = {}) => {
    const t = o.t ?? 0, b1 = (t * 1.4) % 1, b2 = (t * 1.4 + 0.5) % 1;
    return g(
      path('M -8 -32 L 8 -32 L 8 -14 L 26 24 Q 28 32 18 32 L -18 32 Q -28 32 -26 24 L -8 -14 Z', '#e4f2f8', { sw: 2.6 }) +
      path('M -22 14 L 22 14 L 24 26 Q 24 30 16 30 L -16 30 Q -24 30 -22 14 Z', '#4cc49c', { sw: 0, stroke: 'none' }) +
      circ(-6, 26 - b1 * 20, 2.4, '#b8f4e0', { stroke: 'none', op: 0.85 * (1 - b1) }) +
      circ(7, 26 - b2 * 20, 2, '#b8f4e0', { stroke: 'none', op: 0.85 * (1 - b2) }) +
      circ(0, -14 - b1 * 22, 2.5, '#9fe8d4', { stroke: 'none', op: 0.7 * (1 - b1) }) +
      path('M -8 -32 L 8 -32 L 8 -14 L 26 24 Q 28 32 18 32 L -18 32 Q -28 32 -26 24 L -8 -14 Z', 'none', { sw: 2.6 })
    );
  },
  cleaning_spray: () => g(
    path('M -18 -6 L 18 -6 L 22 34 L -22 34 Z', '#58b4e0', { sw: 2.6 }) +
    path('M -10 -6 L -10 -24 L 18 -24 L 18 -16 L 4 -16 L 4 -6', '#f4f6f8', { sw: 2.2 }) +
    line(6, -16, 12, -8, { stroke: '#d0342c', sw: 3 })
  ),
  checklist: () => g(
    rect(-26, -30, 52, 66, '#8a5a3a', { sw: 2.6, rx: 4 }) +
    rect(-20, -22, 40, 52, '#fbf8f0', { sw: 1.8 }) +
    rect(-10, -36, 20, 10, '#9aa3a8', { sw: 2, rx: 2 }) +
    [-10, 4, 18].map(y => path(`M -14 ${y} l 4 4 l 6 -8`, 'none', { stroke: '#3b9a5a', sw: 2.4 }) + line(-2, y, 14, y, { sw: 2 })).join('')
  ),
  paint_palette: () => g(
    path('M -30 -4 C -36 -28 18 -36 32 -12 C 40 14 14 32 -12 24 C -26 20 -26 8 -30 -4 Z', '#e2b878', { sw: 2.6 }) +
    circ(-14, -12, 5, '#d0342c', { sw: 1.4 }) +
    circ(2, -16, 5, '#f6c94c', { sw: 1.4 }) +
    circ(16, -8, 5, '#3b7a5a', { sw: 1.4 }) +
    circ(14, 10, 5, '#4f7fb5', { sw: 1.4 }) +
    line(-16, 24, 24, -26, { stroke: '#7b4d2f', sw: 3.5 })
  ),
  guitar: () => g(
    line(0, -10, 0, -42, { stroke: '#7b4d2f', sw: 6 }) +
    rect(-5, -46, 10, 10, '#5a341c', { sw: 1.8 }) +
    circ(0, 18, 22, '#d4863a', { sw: 2.6 }) +
    circ(0, -2, 16, '#d4863a', { sw: 2.6 }) +
    circ(0, 4, 7, '#3a2214', { sw: 1.8 })
  ),
  watering_can: () => g(
    rect(-18, -8, 36, 36, '#3b9a6a', { sw: 2.6, rx: 4 }) +
    path('M -18 14 L -40 -10 L -34 -16 L -18 4', '#3b9a6a', { sw: 2.4 }) +
    path('M -10 -8 Q 0 -30 18 -8', 'none', { stroke: '#2c724e', sw: 4 })
  ),
  water_jug: () => g(
    path('M -28 -24 L 8 -24 L 12 28 L -24 28 Z', '#d8f0f8', { sw: 2.6 }) +
    path('M 8 -18 Q 22 -18 22 0 Q 22 14 10 14', 'none', { sw: 4 }) +
    path('M -25 0 L 10 0 L 11 26 L -23 26 Z', '#8fd0ee', { sw: 0, stroke: 'none' }) +
    path('M 20 0 L 38 0 L 35 28 L 23 28 Z', '#d8f0f8', { sw: 2.2 })
  ),
  alarm_clock: (o = {}) => {
    const t = o.t ?? 0, a = t * Math.PI * 2, shake = o.ring ? Math.sin(t * 36) * 4 : 0;
    return g(
      circ(-18, -22, 9, '#d9a448', { sw: 2.2 }) +
      circ(18, -22, 9, '#d9a448', { sw: 2.2 }) +
      circ(0, 2, 24, '#d0342c', { sw: 2.6 }) +
      circ(0, 2, 18, '#fbf8f0', { sw: 1.8 }) +
      line(0, 2, 0, -10, { sw: 2.4 }) + line(0, 2, 10, 4, { sw: 2 }) +
      line(0, 2, Math.sin(a) * 13, 2 - Math.cos(a) * 13, { stroke: '#d0342c', sw: 1.4 }),
      shake ? `rotate(${shake.toFixed(1)} 0 2)` : null
    );
  },
  trophy: () => g(
    path('M -20 -26 L 20 -26 L 14 2 Q 0 12 -14 2 Z', '#f2b828', { sw: 2.6 }) +
    path('M -20 -20 Q -32 -20 -30 -8 Q -28 2 -16 0 M 20 -20 Q 32 -20 30 -8 Q 28 2 16 0', 'none', { stroke: '#d99a18', sw: 3 }) +
    line(0, 8, 0, 22, { stroke: '#d99a18', sw: 5 }) +
    rect(-16, 22, 32, 10, '#7b4d2f', { sw: 2.4, rx: 2 })
  ),
  toy_blocks: () => g(
    rect(-28, 2, 24, 24, '#e05a4c', { sw: 2.4, rx: 3 }) + text(-16, 20, 'A', { size: 16, fill: '#fff' }) +
    rect(2, 2, 24, 24, '#4f86c6', { sw: 2.4, rx: 3 }) + text(14, 20, 'B', { size: 16, fill: '#fff' }) +
    rect(-12, -24, 24, 24, '#f6c94c', { sw: 2.4, rx: 3 }) + text(0, -6, 'C', { size: 16, fill: C.ink })
  ),
  spade: () => g( // Bangladeshi kodal (কোদাল) — long wooden handle + curved iron digging blade
    line(-4, -56, -4, 34, { stroke: '#7b5230', sw: 8.5 }) +
    line(-6, -54, -6, 32, { stroke: '#9c6c42', sw: 2.5, op: 0.6 }) +
    path('M -22 24 L 18 24 L 22 50 Q 0 60 -24 50 Z', '#4c5259', { sw: 2.4 }) +
    path('M -18 28 L 14 28 L 15 36 L -19 36 Z', '#737b85', { stroke: 'none', op: 0.55 })
  ),
  pc_tower_old: (o = {}) => { // a 1990s beige tower: dusty, scratched, cobweb, floppy slot, tired
    const t = o.t ?? 0, w = Math.sin(t * 5) * 1.5;
    return g(
      rect(-50, -90, 100, 180, '#d9cfae', { sw: 3, rx: 6 }) + rect(-50, -90, 100, 14, '#cfc39d', { sw: 0, rx: 6, stroke: 'none' }) +
      rect(-38, -76, 76, 14, '#b9ae8a', { sw: 2, rx: 2 }) + line(-30, -69, 30, -69, { stroke: '#7d7458', sw: 2 }) +
      rect(-38, -52, 76, 12, '#b9ae8a', { sw: 2, rx: 2 }) + rect(-30, -47, 40, 3, '#3b382e', { stroke: 'none' }) + circ(26, -46, 3, '#c33', { sw: 1.2 }) +
      circ(-20, -6, 12, '#fff', { sw: 2.2 }) + circ(20, -6, 12, '#fff', { sw: 2.2 }) + circ(-19 + w * 0.3, -3, 4, '#222', { stroke: 'none' }) + circ(21 + w * 0.3, -3, 4, '#222', { stroke: 'none' }) +
      path('M -28 -17 Q -20 -24 -12 -17', '#d9cfae', { stroke: '#7d7458', sw: 2 }) + path('M 12 -17 Q 20 -24 28 -17', '#d9cfae', { stroke: '#7d7458', sw: 2 }) +
      path('M -16 28 Q 0 18 16 28', 'none', { stroke: '#5a5340', sw: 3 }) +
      path('M -50 -90 L -22 -90 Q -34 -74 -50 -62 Z', 'none', { stroke: '#ffffff', sw: 1.6, op: 0.85 }) + path('M -50 -90 L -30 -68 M -50 -90 L -40 -56 M -50 -90 L -24 -80', 'none', { stroke: '#ffffff', sw: 1.2, op: 0.8 }) +
      line(-44, 40, -30, 52, { stroke: '#a89c78', sw: 1.6 }) + line(30, 62, 44, 56, { stroke: '#a89c78', sw: 1.6 }) + circ(-30, 70, 3, '#b3a77f', { stroke: 'none' }) + circ(34, 20, 2.5, '#b3a77f', { stroke: 'none' }) +
      rect(-40, 78, 80, 6, '#a89c78', { sw: 1.4, rx: 2 })
    );
  },
  ram_stick: (o = {}) => { // an old RAM stick: green board, chips, gold pins, worried face and a sweat drop
    const t = o.t ?? 0, d = (Math.sin(t * 6) + 1) * 3;
    let pins = '';
    for (let x = -88; x <= 88; x += 8) pins += rect(x, 30, 5, 12, '#d4a017', { sw: 0.8, stroke: '#8a6a0c' });
    let groom = '';
    if (o.wedding) { // a Bengali groom: pointed white topor with a gold band + tassel, a marigold garland, a sandal-paste dot
      let mala = '';
      for (const sx of [-1, 1]) for (let i = 0; i <= 7; i++) { const u = i / 7, x = sx * (92 - 92 * u), y = -24 + 58 * u - 36 * u * (1 - u) * 0 + 14 * Math.sin(u * Math.PI) * 0; mala += circ(x, y, 5.2, i % 2 ? '#f6a21a' : '#f26b1d', { sw: 1.1 }); }
      groom =
        path('M -36 -30 Q -34 -66 0 -92 Q 34 -66 36 -30 Z', '#fbf6e6', { sw: 2.6 }) +
        rect(-37, -40, 74, 10, '#d4a017', { sw: 2, rx: 2 }) + circ(0, -35, 3.2, '#c0392b', { sw: 1 }) +
        circ(0, -92, 4.2, '#d4a017', { sw: 1.6 }) + line(0, -92, 12, -80, { stroke: '#d4a017', sw: 1.8 }) +
        mala + circ(0, 36, 6.2, '#f26b1d', { sw: 1.1 }) + circ(-8, 33, 5.2, '#f6a21a', { sw: 1.1 }) + circ(8, 33, 5.2, '#f6a21a', { sw: 1.1 }) +
        circ(-12, -22, 2.2, '#f2e6c0', { stroke: 'none' }) + circ(12, -22, 2.2, '#f2e6c0', { stroke: 'none' });
    }
    return g(
      rect(-100, -30, 200, 62, '#1f7a46', { sw: 3, rx: 4 }) + pins + rect(-6, 28, 12, 8, '#1f7a46', { stroke: 'none' }) +
      [-84, -62, 28, 50, 72].map(x => rect(x, -22, 18, 24, '#1b1f27', { sw: 1.8, rx: 2 }) + line(x + 3, -16, x + 15, -16, { stroke: '#4a5262', sw: 1.2 })).join('') +
      circ(-30, -8, 10, '#fff', { sw: 2 }) + circ(6, -8, 10, '#fff', { sw: 2 }) + circ(-28, -6, 3.6, '#222', { stroke: 'none' }) + circ(8, -6, 3.6, '#222', { stroke: 'none' }) +
      path('M -36 -20 Q -30 -26 -22 -20', 'none', { stroke: '#e8e0c0', sw: 2.4 }) + path('M 0 -20 Q 6 -26 14 -20', 'none', { stroke: '#e8e0c0', sw: 2.4 }) +
      path('M -24 14 Q -12 8 0 14', 'none', { stroke: '#10281a', sw: 2.6 }) +
      path(`M 22 ${-26 + d} q -5 9 0 13 q 5 -4 0 -13 z`, '#7fd0f0', { sw: 1.4 }) + groom
    );
  },
  futuristic_pc: (o = {}) => { // sleek glass tower with RGB light: the "future generation" machine
    const t = o.t ?? 0, h = (t * 360) % 360;
    return g(
      rect(-46, -90, 92, 180, '#121722', { sw: 3, rx: 10 }) + rect(-38, -82, 76, 164, '#0a2433', { sw: 1.6, rx: 6, op: 0.9 }) +
      circ(0, -48, 20, '#0b1019', { sw: 2, stroke: `hsl(${h} 90% 60%)` }) + circ(0, 0, 20, '#0b1019', { sw: 2, stroke: `hsl(${(h + 90) % 360} 90% 60%)` }) + circ(0, 48, 20, '#0b1019', { sw: 2, stroke: `hsl(${(h + 180) % 360} 90% 60%)` }) +
      line(-34, -78, -34, 78, { stroke: `hsl(${(h + 40) % 360} 95% 62%)`, sw: 3 }) + line(34, -78, 34, 78, { stroke: `hsl(${(h + 220) % 360} 95% 62%)`, sw: 3 }) +
      rect(-30, 82, 60, 6, '#2b3446', { sw: 1.4, rx: 2 })
    );
  },
  graphics_card: (o = {}) => { // Expressive GPU card with dual cooling fans, copper heatpipes, PCIe gold pins & mini suitcase
    const t = o.t ?? 0, sw = Math.sin(t * 7) * 4;
    let pciePins = '';
    for (let px = -56; px <= 28; px += 6) pciePins += line(px, 34, px, 43, { stroke: '#d4a017', sw: 2.4 });
    return g(
      // I/O bracket on left & copper heatpipes on top
      rect(-86, -42, 10, 86, '#9aa3ad', { sw: 2.2, rx: 2 }) +
      rect(-86, 40, 22, 6, '#9aa3ad', { sw: 1.8 }) +
      path('M -46 -32 Q -10 -44 36 -32', 'none', { stroke: '#d97b38', sw: 5 }) +
      // Green/dark PCB edge & PCIe gold connector tab along bottom
      rect(-72, -32, 146, 62, '#1f5e36', { sw: 2.4, rx: 4 }) +
      rect(-62, 30, 98, 15, '#194d2c', { sw: 2 }) + pciePins +
      // Main dark metallic GPU shroud & dual fans
      rect(-76, -28, 154, 58, '#232834', { sw: 2.8, rx: 7 }) +
      circ(-38, 1, 21, '#12151e', { sw: 2.2 }) + circ(-38, 1, 8, '#3a4254', { sw: 1.8 }) +
      circ(14, 1, 21, '#12151e', { sw: 2.2 }) + circ(14, 1, 8, '#3a4254', { sw: 1.8 }) +
      // Fan blades & tired cartoon eyes + GPU label on top-right
      line(-52, -9, -24, 11, { stroke: '#2c3342', sw: 2.4 }) + line(-24, -9, -52, 11, { stroke: '#2c3342', sw: 2.4 }) +
      line(0, -9, 28, 11, { stroke: '#2c3342', sw: 2.4 }) + line(28, -9, 0, 11, { stroke: '#2c3342', sw: 2.4 }) +
      rect(40, -18, 30, 14, '#11151d', { sw: 1.4, rx: 2 }) + text(55, -7, 'GPU', { size: 10, fill: '#00e5ff' }) +
      // Exhausted cartoon eyes above/on shroud + tiny legs & blue suitcase walking off!
      circ(46, 10, 5.5, '#ffffff', { sw: 1.6 }) + circ(62, 10, 5.5, '#ffffff', { sw: 1.6 }) +
      circ(47, 11, 2, '#111', { stroke: 'none' }) + circ(63, 11, 2, '#111', { stroke: 'none' }) +
      path('M 48 21 Q 55 17 62 21', 'none', { stroke: '#ffffff', sw: 2 }) +
      // Little cartoon legs walking right & tiny packed suitcase in hand
      line(-12, 44, -18 + sw, 64, { stroke: '#1c1f28', sw: 4.5 }) + line(12, 44, 18 - sw, 64, { stroke: '#1c1f28', sw: 4.5 }) +
      line(76, 4, 92, 16, { stroke: '#1c1f28', sw: 4 }) +
      rect(84, 16, 26, 22, '#3a86ff', { sw: 2.2, rx: 3 }) + rect(92, 10, 10, 6, 'none', { stroke: '#1d3557', sw: 2 })
    );
  },
  old_pc_tower: (o = {}) => { // Shaking 1990s beige dusty PC tower with cobweb, black smoke & sparks (object, no human)
    const t = o.t ?? 0, shk = Math.sin(t * 42) * 3.5, smk = (t * 28) % 24;
    return g(
      // Dusty beige 90s tower casing
      rect(-48, -68, 96, 136, '#dfd3b6', { sw: 3, rx: 6 }) +
      rect(-38, -56, 76, 112, '#ebe1c8', { sw: 1.8, rx: 3 }) +
      // CD-ROM, Floppy drive, vents & glowing red/amber power LED
      rect(-30, -44, 60, 14, '#b5a788', { sw: 1.8, rx: 2 }) +
      rect(-30, -22, 60, 10, '#9c8f73', { sw: 1.6 }) +
      rect(-28, 12, 56, 34, '#c4b799', { sw: 1.6 }) +
      circ(20, 2, 5, '#ff3b30', { sw: 1.4 }) +
      // Cobweb in top-left corner
      path('M -46 -66 Q -24 -52 -14 -66 M -46 -66 Q -32 -40 -46 -32 M -46 -66 L -22 -42', 'none', { stroke: '#a8a296', sw: 1.4, op: 0.75 }) +
      // Black smoke wisps & sparks coming out of vents!
      L.smokePlume(52, -14, t, { count: 3, height: 48, size: 11, spread: 8, drift: 18, speed: 0.65, col: '#3a3d42', op: 0.55 }) +
      L.smokePlume(-52, -8, t + 0.5, { count: 3, height: 44, size: 10, spread: 8, drift: -16, speed: 0.65, col: '#2b2d30', op: 0.50 }) +
      path('M 48 8 L 64 -2 L 56 12 Z', '#ff9f1c', { stroke: 'none' }) +
      path('M -50 18 L -66 10 L -56 26 Z', '#ffbf69', { stroke: 'none' }),
      `translate(${shk.toFixed(1)} 0)`
    );
  },
  old_ram_stick: (o = {}) => { // Green RAM stick in wedding pagri turban & garland, trembling with walking stick (object, no human)
    const t = o.t ?? 0, sh = Math.sin(t * 28) * 2.2;
    let pins = '';
    for (let px = -24; px <= 24; px += 6) pins += line(px, 44, px, 53, { stroke: '#d4a017', sw: 2.5 });
    return g(
      // Green RAM PCB body & black memory chips + gold pins
      rect(-30, -44, 60, 88, '#2b7a3d', { sw: 2.8, rx: 4 }) +
      rect(-22, -16, 16, 22, '#1c1f24', { sw: 1.6 }) + rect(6, -16, 16, 22, '#1c1f24', { sw: 1.6 }) +
      pins +
      // Traditional wedding pagri turban on top!
      path('M -34 -42 Q 0 -76 34 -42 L 28 -32 Q 0 -46 -28 -32 Z', '#e63946', { sw: 2.4 }) +
      path('M -24 -48 Q 0 -62 24 -48', 'none', { stroke: '#ffd166', sw: 2.5 }) +
      // Thick round glasses & worried eyes + sweat drop
      circ(-11, -24, 9, '#ffffff', { sw: 2 }) + circ(11, -24, 9, '#ffffff', { sw: 2 }) +
      line(-2, -24, 2, -24, { sw: 2 }) +
      circ(-11, -24, 2.5, '#111', { stroke: 'none' }) + circ(11, -24, 2.5, '#111', { stroke: 'none' }) +
      path('M -8 -6 Q 0 -10 8 -6', 'none', { stroke: '#ffffff', sw: 2 }) +
      // Marigold wedding garland around neck/middle
      path('M -26 10 Q 0 34 26 10', 'none', { stroke: '#f77f00', sw: 6 }) +
      path('M -22 10 Q 0 30 22 10', 'none', { stroke: '#fcbf49', sw: 3 }) +
      // Walking cane on right
      line(38, 12, 42, 58, { stroke: '#7b4d2f', sw: 4.5 }) + path('M 30 12 Q 38 4 44 12', 'none', { stroke: '#7b4d2f', sw: 4 }),
      `translate(${sh.toFixed(1)} 0)`
    );
  },
  pc_compare: (o = {}) => { // Futuristic RGB PC vs Cobweb-covered Old PC side by side
    return g(
      rect(-112, -96, 106, 192, '#081826', { sw: 2.5, rx: 8 }) +
      g(PROPS.futuristic_pc(o), 'translate(-59 0) scale(0.76)') +
      text(-59, 84, 'FUTURE PC', { size: 12, fill: '#00e5ff' }) +
      rect(6, -96, 106, 192, '#2b221a', { sw: 2.5, rx: 8 }) +
      g(PROPS.pc_tower_old(o), 'translate(59 0) scale(0.76)') +
      text(59, 84, 'বাপের আমলের', { size: 11, fill: '#dfd3b6' }) +
      circ(0, 0, 16, '#e63946', { sw: 2.2 }) + text(0, 5, 'VS', { size: 13, fill: '#fff' })
    );
  },
  empty_wallet_moth: (o = {}) => { // Upside-down empty wallet with a tiny moth fluttering out
    const t = o.t ?? 0, mx = Math.sin(t * 7) * 16, my = 32 - ((t * 18) % 28), w = Math.sin(t * 28) * 5;
    return g(
      path('M -52 -36 L 52 -36 L 44 14 L -44 14 Z', '#6b4226', { sw: 2.8 }) +
      path('M -44 14 L 44 14 L 34 26 L -34 26 Z', '#3b2213', { sw: 2 }) +
      text(0, -10, '৳ ০.০০', { size: 18, fill: '#f4d35e' }) +
      g(ell(-6, 0, 7, 3.5 + w * 0.3, '#d9d4c7', { sw: 1.2 }) + ell(6, 0, 7, 3.5 - w * 0.3, '#d9d4c7', { sw: 1.2 }) + circ(0, 0, 3, '#4a3b2c', { stroke: 'none' }), `translate(${mx.toFixed(1)} ${my.toFixed(1)})`)
    );
  },
  gta_trio_sunset: () => g( // Golden sunset sky with 3 dark silhouettes (Michael, Franklin, Trevor)
    rect(-115, -72, 230, 144, '#f77f00', { sw: 3, rx: 8 }) +
    rect(-115, -72, 230, 68, '#fcbf49', { stroke: 'none', op: 0.7 }) +
    circ(0, 8, 36, '#fff3b0', { stroke: 'none', op: 0.88 }) +
    rect(-115, 42, 230, 30, '#2b1b17', { stroke: 'none' }) +
    // 3 character silhouettes
    circ(-54, -8, 12, '#1a1210', { stroke: 'none' }) + path('M -74 44 L -68 6 Q -54 2 -40 6 L -34 44 Z', '#1a1210', { stroke: 'none' }) +
    circ(0, -14, 13, '#1a1210', { stroke: 'none' }) + path('M -22 44 L -16 2 Q 0 -3 16 2 L 22 44 Z', '#1a1210', { stroke: 'none' }) +
    circ(54, -6, 12, '#1a1210', { stroke: 'none' }) + path('M 35 44 L 40 8 Q 54 4 68 8 L 73 44 Z', '#1a1210', { stroke: 'none' }) +
    text(0, 61, 'Michael • Franklin • Trevor', { size: 13, fill: '#ffe8b0' })
  ),
  gta_gorib_cover: () => g( // White notebook paper with pencil stick-figure car & driver + "GTA 6: Gorib Edition"
    rect(-84, -104, 168, 208, '#fbf8f0', { sw: 3, rx: 6 }) +
    line(-70, -58, 70, -58, { stroke: '#d8e2dc', sw: 1.5 }) + line(-70, -24, 70, -24, { stroke: '#d8e2dc', sw: 1.5 }) +
    line(-70, 10, 70, 10, { stroke: '#d8e2dc', sw: 1.5 }) + line(-70, 44, 70, 44, { stroke: '#d8e2dc', sw: 1.5 }) +
    text(0, -76, 'GTA 6:', { size: 18, fill: '#222' }) + text(0, -54, 'Gorib Edition', { size: 17, fill: '#d62828' }) +
    // Stick-figure car in pencil
    path('M -54 34 L -48 12 L -20 12 L -8 -4 L 26 -4 L 38 12 L 54 12 L 54 34 Z', 'none', { stroke: '#333', sw: 3 }) +
    circ(-30, 36, 11, '#fbf8f0', { stroke: '#333', sw: 3 }) + circ(30, 36, 11, '#fbf8f0', { stroke: '#333', sw: 3 }) +
    // Stick-figure person waving beside car
    circ(-58, -14, 8, 'none', { stroke: '#333', sw: 2.5 }) + line(-58, -6, -58, 16, { stroke: '#333', sw: 2.5 }) +
    line(-58, 0, -44, -8, { stroke: '#333', sw: 2.2 }) + line(-58, 16, -66, 32, { stroke: '#333', sw: 2.2 }) +
    text(0, 76, '[ Pencil Edition ]', { size: 12, fill: '#555' })
  ),
  stick_car_monitor: (o = {}) => { // Black monitor screen with chalk-white stick-figure car driving + "Graphics: Imagination Only"
    const t = o.t ?? 0, cx = -50 + ((t * 65) % 100);
    return g(
      rect(-105, -72, 210, 128, '#141720', { sw: 3, rx: 8 }) +
      rect(-94, -61, 188, 106, '#050608', { sw: 1.5 }) +
      rect(-16, 56, 32, 20, '#222632', { sw: 2 }) + rect(-44, 76, 88, 8, '#1a1d28', { sw: 2 }) +
      line(-86, 14, 86, 14, { stroke: '#555', sw: 1.6 }) +
      g(path('M -24 10 L -18 -2 L -4 -2 L 4 -10 L 16 -10 L 22 -2 L 28 -2 L 28 10 Z', 'none', { stroke: '#f4f4f4', sw: 2.4 }) +
        circ(-14, 12, 5, '#050608', { stroke: '#f4f4f4', sw: 2.2 }) + circ(16, 12, 5, '#050608', { stroke: '#f4f4f4', sw: 2.2 }), `translate(${cx.toFixed(1)} 0)`) +
      text(0, 34, 'Graphics: Imagination Only', { size: 12, fill: '#e0e0e0' })
    );
  },

  // --- Horror & Occult (12) ---
  skull: () => {
    const bone = '#e9dfc8', dark = '#1b1412';
    const eye = (m) => g(tone('M -25 -8 C -24 -20 -5 -20 -3 -8 C -3 3 -9 6 -14 6 C -21 6 -26 0 -25 -8 Z', '#8a6a4c', 0.38) +
      path('M -22 -8 C -21 -17 -7 -16 -5 -8 C -5 0 -10 3 -14 3 C -20 3 -23 -2 -22 -8 Z', dark, { sw: 1.8 }) + tone('M -20 -3 C -17 2 -10 2 -7 -4 C -8 1 -11 2 -14 2 C -17 2 -19 0 -20 -3 Z', '#7a4b36', 0.75), m < 0 ? 'scale(-1 1)' : null);
    let teeth = '';
    for (let i = 0; i < 6; i++) { const x = -13.2 + i * 4.4; teeth += cel(dRect(x, 17, 4.2, 6.6 - Math.abs(i - 2.5) * 0.4, 1.4), i === 4 ? '#c9b283' : '#f3ead2', { sw: 0.9, shDepth: 1.2, rimW: 0.7 }); if (i !== 1) teeth += rect(x + 0.2, 25.4, 3.9, 5.2, '#ddcfac', { sw: 0.9, rx: 1.3 }); }
    return g(
      cel('M -21 8 C -23 24 -18 36 -9 38 Q 0 40 9 38 C 18 36 23 24 21 8 L 15 18 L -15 18 Z', '#cdbd9b', { shDepth: 5, inner: ink('M -8 34 Q 0 37 8 34', 1, 0.5) }) +
      rect(-14, 17, 28, 14, dark, { stroke: 'none', rx: 3 }) +
      cel('M -31 -11 C -35 -46 35 -46 31 -11 C 31 -3 28 0 26 5 C 26 13 20 15 17 16 C 14 22 -14 22 -17 16 C -20 15 -26 13 -26 5 C -28 0 -31 -3 -31 -11 Z', bone, {
        sw: 2.8, shDepth: 8, rimW: 2.4,
        inner: tone('M -26 5 C -20 12 -15 9 -13 17 L -24 18 Z', '#8a6a4c', 0.35) + tone('M 26 5 C 20 12 15 9 13 17 L 24 18 Z', '#8a6a4c', 0.45) + tone('M -31 -14 Q -24 -16 -25 -4 L -31 0 Z', '#a88b66', 0.4) +
          specks(3, 26, [-28, -36, 56, 24], '#8a6a4c', 0.4, 0.9) + glint('M -23 -24 C -20 -35 -8 -38 0 -37 C -9 -33 -16 -29 -19 -21 Z', 0.65)
      }) + teeth +
      eye(1) + eye(-1) +
      path('M 0 0 C -2 4 -6 9 -4.6 12 C -2.5 13.4 -1 11 0 9.6 C 1 11 2.5 13.4 4.6 12 C 6 9 2 4 0 0 Z', dark, { sw: 1.4 }) +
      ink('M -24 -13 Q -14 -20 -5 -13 M 24 -13 Q 14 -20 5 -13', 1.2, 0.55, '#5c4230') +
      ink('M 13 -36 L 10 -30 L 15 -26 L 11 -21 L 14 -17 M 15 -26 L 21 -24 M 10 -30 L 5 -29', 1.4, 0.9) +
      ink('M -28 -20 q 3 1 4 4 q 3 0 3 3', 0.9, 0.45)
    );
  },
  bone: () => g(
    cel('M -34 -6 C -36 -16 -50 -14 -47 -4 C -46 -1 -44 0 -44 0 C -44 0 -47 1 -47 5 C -48 14 -36 16 -33 7 Q 0 3 33 7 C 36 16 48 14 47 5 C 47 1 44 0 44 0 C 44 0 46 -1 47 -4 C 50 -14 36 -16 34 -6 Q 0 -3 -34 -6 Z', '#eae0c8', {
      shDepth: 4, rimW: 1.6, inner: specks(9, 22, [-44, -9, 88, 18], '#8a6a4c', 0.4, 0.9) + tone('M 30 -8 Q 26 0 31 9 L 36 6 L 36 -6 Z', '#8a6a4c', 0.3) + tone('M -30 -8 Q -27 0 -31 9 L -36 6 L -36 -6 Z', '#8a6a4c', 0.25) + glint('M -42 -9 q 3 -3 6 0 q -3 1 -4 4 Z', 0.7)
    }) + ink('M -22 -1 Q -4 -3 12 -1 M 2 2 Q 12 1 22 2', 0.9, 0.4) + ink('M 8 -4 L 11 -1 L 9 1', 1.1, 0.7)
  ),
  tasbih: () => {
    let s = circ(0, 0, 28, 'none', { stroke: '#6b4a2c', sw: 1.6 });
    for (let i = 0; i < 22; i++) {
      const a = Math.PI / 2 + ((i + 0.5) / 22) * Math.PI * 2, x = Math.cos(a) * 28, y = Math.sin(a) * 28, m = i === 7 || i === 14;
      s += circ(x, y, 4.1, m ? '#c89d3c' : '#5a2f22', { sw: 1.2 }) + tone(`M ${x - 1.8} ${y + 3.2} A 3.6 3.6 0 0 0 ${x + 3.4} ${y - 1.4} A 5 5 0 0 1 ${x - 1.8} ${y + 3.2} Z`, '#160a0a', 0.5) + circ(x - 1.3, y - 1.4, 1.05, '#fff', { stroke: 'none', op: 0.75 });
    }
    s += cel('M -3 26 Q 0 23 3 26 L 3.6 37 Q 0 39 -3.6 37 Z', '#c89d3c', { sw: 1.5, shDepth: 2, rimW: 1 }) + cel('M -3 37 L 3 37 L 7 54 Q 0 57 -7 54 Z', '#2f6b4a', { sw: 1.6, shDepth: 3, rimW: 1.2 }) + ink('M -1.5 40 L -3.6 54 M 0.4 40 L 0.4 55 M 2 40 L 4 54', 0.8, 0.6) + rect(-3.6, 37, 7.2, 3, '#e3c063', { sw: 1 });
    return g(s);
  },
  amulets_tabij: () => {
    const tab = (x, y, rot, k) => g(circ(0, -8, 2.6, 'none', { stroke: C.ink, sw: 3 }) + circ(0, -8, 2.6, 'none', { stroke: '#e3c063', sw: 1.4 }) +
      cel(dRect(-12, -5, 24, 11, 3), '#c49a48', { sw: 1.9, shDepth: 3.4, rimW: 1.3, inner: ink('M -5 -3 l 3 3 l -3 3 l -3 -3 Z M 5 -3 l 3 3 l -3 3 l -3 -3 Z M -1 -4 V 5 M 1 -4 V 5', 0.8, 0.7) + specks(5 + x, 8, [-10, -4, 20, 9], '#5d6b3a', 0.5, 0.9) }) +
      cel(dRect(-14.5, -6, 5, 13, 1.6), '#a57a30', { sw: 1.6, shDepth: 2, rimW: 1 }) + cel(dRect(9.5, -6, 5, 13, 1.6), '#a57a30', { sw: 1.6, shDepth: 2, rimW: 1 }) + glint('M -7 -4 H 3 L 2 -2.6 H -7 Z', 0.55), `translate(${x} ${y}) rotate(${rot}) scale(${k})`);
    return g(rope('M -38 -20 Q -26 2 0 5 Q 26 2 38 -20', 2.4, '#4a3a38') + circ(-31, -9, 3, '#b3322a', { sw: 1.2 }) + circ(31, -9, 3, '#b3322a', { sw: 1.2 }) + circ(-32, -10, 0.9, '#fff', { stroke: 'none', op: 0.8 }) + circ(30, -10, 0.9, '#fff', { stroke: 'none', op: 0.8 }) + tab(-20, 9, 16, 0.62) + tab(20, 9, -16, 0.62) + tab(0, 15, 0, 1));
  },
  blood_stain: () => {
    const d = 'M -34 6 C -44 -8 -26 -14 -20 -18 C -12 -28 -2 -20 8 -19 C 20 -27 30 -18 32 -11 C 44 -8 42 6 34 11 C 34 22 20 20 14 20 C 6 28 -4 21 -12 22 C -26 24 -26 12 -34 6 Z';
    return g(
      path(d, '#4a0607', { stroke: '#4a0607', sw: 2.4, op: 0.9 }) + tone('M -28 4 C -34 -6 -20 -10 -16 -14 C -8 -22 0 -15 9 -14 C 18 -20 26 -13 27 -7 C 36 -4 34 4 28 7 C 28 15 18 14 12 15 C 4 21 -4 16 -11 17 C -22 18 -21 9 -28 4 Z', '#7d0d0f', 0.95) +
      tone('M -18 2 C -20 -6 -6 -11 4 -8 C 14 -10 20 -2 16 4 C 8 11 -12 11 -18 2 Z', '#991518', 0.75) + glint('M -18 -8 Q -10 -15 -2 -12 Q -10 -10 -15 -4 Z', 0.38) + glint('M 18 -11 q 5 -1 7 3 q -4 -2 -7 -3 Z', 0.32) +
      [[41, 19, 5, 3.6], [-41, -13, 3.6, 3], [47, 24, 2, 1.4], [-36, 20, 2.6, 1.8], [24, -27, 2.4, 1.8], [-47, -17, 1.5, 1.2], [4, 30, 2, 1.4]].map(([x, y, a, b]) => ell(x, y, a, b, '#7a0a0c', { stroke: '#4a0607', sw: 1, op: 0.9 }) + (a > 2.5 ? ell(x - a * 0.3, y - b * 0.35, a * 0.3, b * 0.22, '#fff', { stroke: 'none', op: 0.4 }) : '')).join('')
    );
  },
  broken_mirror: () => {
    const I = [6, -8], P = (l) => 'M ' + l.map(p => p.join(' ')).join(' L ') + ' Z';
    const shards = [ // glass pieces around the impact point; each catches the light differently
      [[[-26, -16], [-26, -38], [-9, -38]], '#a9c0cf', 0, 0], [[[-9, -38], [13, -38]], '#c9dbe5', 0.4, -0.8], [[[13, -38], [26, -38], [26, -21]], '#93adbf', 0.9, -0.5],
      [[[26, -21], [26, 5]], '#bcd1dd', 0.8, 0.2], [[[26, 5], [26, 38], [13, 38]], '#8aa5b8', 0.6, 0.9], [[[-10, 38], [-26, 38], [-26, 13]], '#b3c9d6', -0.7, 0.8], [[[-26, 13], [-26, -16]], '#d3e2ea', -0.8, 0]];
    const cid = L.uid('bm');
    let glass = rect(-27, -39, 54, 78, '#2a201c', { stroke: 'none' }) + ink('M -4 20 L 2 34 M 4 14 L 8 30', 1, 0.6, '#5a463a');
    for (const [pts, col, dx, dy] of shards) glass += g(path(P([I, ...pts]), col, { sw: 1.5 }) + ink('M ' + I.join(' ') + ' L ' + pts[0].join(' '), 0.9, 0.85, '#f6fbff'), `translate(${dx} ${dy})`);
    glass += tone('M -26 -6 L 4 -38 L 11 -38 L -26 4 Z', '#ffffff', 0.42) + tone('M -26 9 L 17 -38 L 19.5 -38 L -26 13 Z', '#ffffff', 0.35) + tone('M 8 30 L 26 10 L 26 18 L 12 34 Z', '#ffffff', 0.26) +
      tone('M -26 -38 H 26 V -34 H -22 V 38 H -26 Z', '#1f2a38', 0.35) +                                      // shadow of the frame on the glass
      ink('M -4 -15 L 1 -20 L 9 -19 L 16 -13 L 16 -4 L 10 3 M -4 -15 L -6 -5 L -2 3', 1.1, 0.8) + ink('M -14 -20 L -4 -30 L 11 -29 L 21 -18 M -14 -20 L -16 -4 L -10 11 M 21 -18 L 20 1 L 15 14', 0.9, 0.6) +
      specks(21, 14, [0, -14, 13, 13], '#ffffff', 0.9, 0.8);
    const corner = (x, y, sx, sy) => g(cel('M -4 -4 H 9 Q 8 1 3 3 Q 1 8 -4 9 Z', '#c59a4a', { sw: 1.4, shDepth: 2, rimW: 1 }) + circ(0, 0, 1.3, '#5a3a1a', { stroke: 'none' }), `translate(${x} ${y}) scale(${sx} ${sy})`);
    return g(
      `<defs><clipPath id="${cid}"><rect x="-26" y="-38" width="52" height="76"/></clipPath></defs>` +
      cel(dRect(-35, -47, 70, 94, 4), '#6e4a2e', { sw: 3, shDepth: 4, rimW: 2, inner: g(grain(-47, -35, 94, 9, '#2e1a0e', 0.45, 3) + grain(-47, 26, 94, 9, '#2e1a0e', 0.45, 3), 'rotate(90)') + grain(-35, -47, 70, 9, '#2e1a0e', 0.4, 3) + grain(-35, 38, 70, 9, '#2e1a0e', 0.4, 3) }) +
      ink('M -35 -47 L -26 -38 M 35 -47 L 26 -38 M -35 47 L -26 38 M 35 47 L 26 38', 1.2, 0.6) + rect(-30.5, -42.5, 61, 85, 'none', { stroke: '#d0a765', sw: 1.1, op: 0.75, rx: 1 }) +
      g(glass, null, { clip: `url(#${cid})` }) + rect(-26, -38, 52, 76, 'none', { sw: 2.2 }) + circ(...I, 1.8, '#1a1412', { stroke: 'none' }) +
      corner(-30, -42, 1, 1) + corner(30, -42, -1, 1) + corner(-30, 42, 1, -1) + corner(30, 42, -1, -1) +
      g(path('M -8 -7 L 9 -3 L -3 8 Z', '#b9d0dd', { sw: 1.7 }) + glint('M -5 -5 L 2 -3.4 L -3 3 Z', 0.6), 'translate(-8 47) rotate(8)') + g(path('M -5 -4 L 6 0 L -2 5 Z', '#9fb9c9', { sw: 1.5 }) + glint('M -3 -2.5 L 1 -1 L -2 2 Z', 0.6), 'translate(13 51) rotate(-24)')
    );
  },
  red_cloth_bundle: () => {
    let border = '';
    for (let i = 0; i <= 14; i++) { const t = i / 14, x = -33 + 66 * t, y = 17.5 + Math.sin(t * Math.PI) * 3.4; border += circ(x, y, 1.25, '#f0cf70', { stroke: 'none', op: 0.9 }); }
    let buti = ''; for (const [x, y] of [[-24, 4], [-10, 9], [7, 10], [22, 5], [-15, -5], [15, -4], [-1, 0]]) buti += path(`M ${x} ${y - 2.8} L ${x + 2} ${y} L ${x} ${y + 2.8} L ${x - 2} ${y} Z`, '#e9b94c', { stroke: 'none', op: 0.8 });
    return g(
      cel('M -37 20 C -43 -4 -22 -15 -9 -19 C -3 -21 3 -21 9 -19 C 22 -15 43 -4 37 20 C 32 28 18 25 10 27 C 0 29 -10 25 -18 27 C -28 28 -35 26 -37 20 Z', '#a3201f', {
        sw: 2.8, shDepth: 9, rimW: 2.6,
        inner: buti + ink('M -36 15.5 Q 0 24 36 15.5', 1.1, 0.85, '#f0cf70') + ink('M -36 21 Q 0 28 36 21', 1.1, 0.85, '#f0cf70') + border +
          tone('M -6 -20 C -14 -6 -30 0 -31 18 C -23 4 -11 -4 -3 -18 Z', '#4c0a10', 0.55) + tone('M 3 -19 C 4 -4 -4 10 0 26 C 8 12 9 -4 7 -19 Z', '#4c0a10', 0.42) + tone('M 8 -19 C 14 -8 26 0 27 20 C 33 6 24 -8 11 -19 Z', '#4c0a10', 0.45) +
          tone('M -8 -17 C -17 -10 -29 -6 -33 6 C -31 -8 -20 -14 -10 -18 Z', '#ff8a70', 0.5) + tone('M 1 -18 C 0 -6 -9 4 -9 17 C -13 3 -5 -8 -2 -18 Z', '#ff8a70', 0.35)
      }) +
      ink('M -9 -16 C -15 -7 -25 -2 -29 9 M -4 -16 C -6 -6 -12 0 -13 10 M 5 -16 C 7 -6 6 0 9 9 M 9 -15 C 15 -7 23 -2 26 8', 1.2, 0.6) +
      cel('M -5 -21 C -12 -27 -25 -28 -27 -40 C -17 -43 -9 -36 -4 -30 C -5 -38 2 -44 7 -45 C 9 -38 6 -33 4 -29 C 10 -36 20 -39 28 -34 C 25 -25 13 -26 5 -21 Z', '#b92a26', { sw: 2.3, shDepth: 4, rimW: 1.7, inner: tone('M -4 -22 C -10 -30 -17 -35 -26 -39 L -20 -30 Z', '#4c0a10', 0.45) + tone('M 2 -22 C 8 -30 17 -33 28 -34 L 17 -26 Z', '#4c0a10', 0.35) }) +
      ink('M -4 -24 C -9 -31 -15 -35 -21 -37 M 0 -25 C 0 -32 2 -37 5 -41 M 4 -24 C 9 -30 15 -33 22 -33', 1.1, 0.65) + ink('M -26 -39 Q -17 -42 -10 -36 M 8 -44 Q 9 -38 6 -33 M 27 -33 Q 24 -27 16 -26', 1, 0.8, '#f0cf70') +
      rope('M -11 -18 Q 0 -14 11 -18', 3.4, '#d9b44a') + rope('M -11 -22 Q 0 -18 11 -22', 3.4, '#d9b44a') + rope('M 5 -17 Q 12 -11 10 -4', 2.2, '#d9b44a') + rope('M 3 -17 Q 5 -10 1 -5', 2.2, '#d9b44a') + circ(5, -18.5, 3.2, '#e3c063', { sw: 1.4 }) + circ(4, -19.6, 1, '#fff', { stroke: 'none', op: 0.7 })
    );
  },
  incense_burner: (o = {}) => g(
    smokeLine(-6, -4, 38, o.t ?? 0.5, 2.6, 0.65) + smokeLine(6, -4, 34, (o.t ?? 0.5) + 1, 2.2, 0.55) +
    cel('M -7 22 L 7 22 Q 6 29 15 32 L 17 37 L -17 37 L -15 32 Q -6 29 -7 22 Z', '#8d4c2e', { sw: 2.2, shDepth: 4, rimW: 1.6 }) + ink('M -14 33.5 H 14', 1, 0.5) +
    cel('M -27 3 C -26 16 -14 25 0 25 C 14 25 26 16 27 3 Z', '#a85a36', { sw: 2.5, inner: ink('M -26 9 Q 0 16 26 9', 1.1, 0.5) + [...Array(9)].map((_, i) => path(`M ${-20 + i * 5} ${12.5 + Math.sin(i / 8 * Math.PI) * 2.4} l 2 3 l 2 -3`, 'none', { stroke: '#f0d2a0', sw: 1.1, op: 0.75 })).join('') + tone('M -26 3 H 27 V 6 Q 0 11 -26 6 Z', '#2b1410', 0.35) }) +
    ell(0, 3, 28, 6.5, '#b8683f', { sw: 2.2 }) + ell(0, 3.4, 23, 4.4, '#2a1a16', { sw: 1.2 }) +
    [[-13, 3, 4], [-5, 1.6, 5], [4, 2.6, 4.6], [12, 2.4, 4]].map(([x, y, q], i) => ell(x, y, q, q * 0.62, '#4a3c38', { sw: 1 }) + ell(x + 0.6, y - 0.4, q * 0.55, q * 0.3, i % 2 ? '#ff9a3c' : '#ef5a24', { stroke: 'none' })).join('') + ink('M -26 1 Q -14 -3.4 0 -3.4', 1, 0.6, '#ffe2bf')
  ),
  black_cat: (o = {}) => {
    const fur = '#1d1d26', a = Math.sin((o.t ?? 0) * 2) * 3, tail = `M 21 22 C 40 22 44 6 ${36 + a} -4 C ${32 + a} -10 ${36 + a} -17 ${41 + a} -16`;
    const eye = (x) => path(`M ${x - 4} -9 Q ${x} -14 ${x + 4} -9.6 Q ${x} -5.4 ${x - 4} -9 Z`, '#f2d03b', { sw: 1 }) + ell(x, -9.4, 0.9, 2.9, '#0b0b0d', { stroke: 'none' }) + circ(x - 1.3, -10.8, 0.75, '#fff', { stroke: 'none' });
    return g(
      strokeEl(tail, C.ink, 9) + strokeEl(tail, fur, 6.4) + strokeEl(tail, '#6b74a0', 1.1, { op: 0.7, tf: 'translate(-2 -1)' }) +
      cel('M -22 30 C -26 10 -14 2 0 1 C 18 0 28 12 26 24 C 26 31 20 31 14 31 L -18 31 Q -22 32 -22 30 Z', fur, { sw: 2.3, shDepth: 6, light: { ...PROP_LIGHT, col: '#8f9ccf', shadeCol: '#000000' }, inner: ink('M -2 10 q 3 2 4 6 M 6 8 q 3 2 4 6 M 13 10 q 2 2 3 5', 1, 0.6, '#6b74a0') }) +
      ink('M 8 30 C 6 20 14 14 21 18', 1.3, 0.7, '#565e86') + ell(-15, 30, 6, 3.4, '#262631', { sw: 1.5 }) + ell(-3, 30.4, 6, 3.4, '#262631', { sw: 1.5 }) + ink('M -17 29 v 3 M -14 29 v 3 M -5 29.4 v 3 M -2 29.4 v 3', 0.8, 0.7, '#6b74a0') +
      cel('M -29 -9 C -30 -14 -28 -20 -27 -33 C -22 -31 -19 -26 -17 -23 Q -13 -24 -9 -23 C -7 -27 -4 -31 1 -33 C 2 -21 3 -14 2 -9 C 1 2 -7 6 -13.5 6 C -20 6 -28 2 -29 -9 Z', fur, { sw: 2.3, shDepth: 4.5, light: { ...PROP_LIGHT, col: '#8f9ccf', shadeCol: '#000000' }, inner: tone('M -25 -20 L -25.4 -28 L -20 -21 Z', '#8a4a58', 0.8) + tone('M -1 -20 L -1 -28 L -6.6 -21 Z', '#8a4a58', 0.7) }) +
      eye(-20) + eye(-7.4) + path('M -15.4 -3.6 H -11.8 L -13.6 -1.6 Z', '#c97a86', { sw: 0.8 }) + ink('M -13.6 -1.6 V 0.4 M -17 0.6 Q -15 2.4 -13.6 0.4 Q -12 2.4 -10 0.6', 0.9, 0.9, '#8f96ba') + ink('M -21 -2 L -34 -5 M -21 0 L -34 1 M -6 -2 L 7 -5 M -6 0 L 7 1', 0.8, 0.85, '#b9bed6')
    );
  },
  hanging_noose: () => g(
    rope('M 0 -4 C -20 2 -20 38 0 39 C 20 38 20 2 0 -4', 5, '#a98452') + rope('M 0 -56 V -10', 5, '#a98452') +
    [0, 1, 2, 3].map(i => cel(dRect(-6.4, -17 + i * 4.6, 12.8, 5, 2.2), '#957040', { sw: 1.3, shDepth: 2.4, rimW: 0.9 }) + ink(`M -3 ${-13.4 + i * 4.6} l 2 -2.6 M 2 ${-13.4 + i * 4.6} l 2 -2.6`, 0.8, 0.5)).join('') + ink('M 5 -17 l 4 -3 M 5 -16 l 5 0 M -3 -56 l -3 -3 M 2 -56 l 3 -4', 1, 0.7, '#7d5e36')
  ),
  spider_web: () => {
    const N = 10, ang = (i) => (i / N) * Math.PI * 2 + 0.16, R = [46, 41, 48, 43, 47, 42, 48, 41, 46, 44], pt = (i, q) => [Math.cos(ang(i)) * R[i % N] * q, Math.sin(ang(i)) * R[i % N] * q];
    const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    let d = '', dew = ''; for (let i = 0; i < N; i++) d += `M 0 0 L ${f(pt(i, 1))} `;
    for (const q of [0.14, 0.28, 0.44, 0.61, 0.8]) for (let i = 0; i < N; i++) { if (q === 0.8 && i === 6) continue; const a = pt(i, q), b = pt(i + 1, q), m = [(a[0] + b[0]) * 0.43, (a[1] + b[1]) * 0.43]; d += `M ${f(a)} Q ${f(m)} ${f(b)} `; if ((i * 3 + Math.round(q * 10)) % 5 === 0) dew += circ(a[0], a[1], 1.3, '#ffffff', { stroke: '#8fa3b8', sw: 0.6 }); }
    return g(ink(d, 2.2, 0.28, '#4a4a58') + ink(d, 1.1, 0.95, '#e9ecf2') + dew + line(14, 9, 14, 21, { stroke: '#e9ecf2', sw: 0.9 }) +
      g(ink('M -3 -1 Q -8 -6 -10 -1 M -3 1 Q -9 0 -10 5 M -3 2 Q -7 5 -7 10 M 3 -1 Q 8 -6 10 -1 M 3 1 Q 9 0 10 5 M 3 2 Q 7 5 7 10', 1.4, 1, '#1d1718') + ell(0, 5, 4.4, 5.6, '#2c2226', { sw: 1.2 }) + circ(0, -1.6, 2.8, '#2c2226', { sw: 1.1 }) + ell(-1.4, 3, 1.2, 1.8, '#fff', { stroke: 'none', op: 0.45 }) + path('M 0 4 l 1.4 2 l -1.4 2 l -1.4 -2 Z', '#b3322a', { stroke: 'none' }), 'translate(14 25)'));
  },
  grave_stone: () => g(
    cel('M -29 32 L -29 -17 C -29 -28 -16 -30 -10 -34 Q -4 -42 0 -44 Q 4 -42 10 -34 C 16 -30 29 -28 29 -17 L 29 32 Z', '#97968f', {
      sw: 2.8, shDepth: 7, rimW: 2.4,
      inner: specks(31, 46, [-28, -40, 56, 72], '#4c4b47', 0.35, 1.3) + specks(32, 20, [-28, -40, 56, 72], '#e6e3d6', 0.4, 1.1) +
        ink('M -22 28 L -22 -15 C -22 -22 -11 -24 -6 -29 Q -2 -34 0 -35 Q 2 -34 6 -29 C 11 -24 22 -22 22 -15 L 22 28', 1.3, 0.55) + ink('M -20.6 28 L -20.6 -14', 0.9, 0.5, '#ffffff') +
        tone('M -30 34 L -30 8 C -24 12 -27 18 -20 20 C -16 24 -10 23 -8 34 Z', '#5f7a3c', 0.8) + tone('M 30 -6 C 23 -3 27 4 22 8 C 26 12 24 18 30 20 Z', '#5f7a3c', 0.65) + specks(33, 16, [-29, 12, 18, 20], '#9db85e', 0.8, 1.4)
    }) +
    path('M 3.4 -24.6 A 5.6 5.6 0 1 0 3.4 -15.4 A 4.4 4.4 0 1 1 3.4 -24.6 Z', '#5b5a55', { sw: 0.9 }) +
    [[-15, -8, 15], [-12, 0, 12], [-15, 8, 14], [-8, 16, 9]].map(([a, y, b]) => line(a, y, b, y, { stroke: '#4a4945', sw: 2 }) + line(a, y + 1.4, b, y + 1.4, { stroke: '#d9d6c8', sw: 0.8, op: 0.8 })).join('') +
    ink('M 26 -22 L 18 -14 L 21 -7 L 14 0 M 18 -14 L 12 -15', 1.4, 0.9) +
    cel(dRect(-38, 30, 76, 13, 2), '#75746e', { sw: 2.5, shDepth: 4, rimW: 1.8, inner: specks(35, 22, [-37, 31, 74, 11], '#3c3b38', 0.4, 1.2) + tone('M -38 43 L -38 34 Q -28 32 -24 38 Q -16 36 -13 43 Z', '#5f7a3c', 0.8) }) +
    ink('M -40 43 q -2 -7 -5 -9 M -38 43 q 0 -8 -2 -12 M 36 43 q 1 -8 5 -11 M 39 43 q 3 -5 7 -6', 1.6, 1, '#5a7a34')
  ),

  // --- Village & Rural Life (12) ---
  plough: () => g(
    shaft(22, -4, 34, -31, 5.4, '#85592f') + shaft(28, -31, 41, -27, 5, '#85592f', { grain: false }) + shaft(-46, 20, 44, -14, 6.6, '#8f6236') +
    cel('M -14 4 L 4 -2 L 8 12 L -8 20 Z', '#74491f', { sw: 2.1, shDepth: 4, rimW: 1.5, inner: ink('M -10 7 L 6 2 M -9 12 L 7 7', 0.9, 0.45) }) +
    cel('M -9 10 L 8 9 L 4 24 Q -10 28 -25 36 Q -18 20 -9 10 Z', '#7d848a', { sw: 2.2, shDepth: 5, rimW: 1.8, inner: glint('M -19 30 Q -12 18 -6 12 L -3 12 Q -10 20 -15 29 Z', 0.55) + specks(41, 14, [-10, 10, 18, 16], '#9a5a30', 0.7, 1.3) + tone('M -25 37 L -17 26 Q -12 27 -10 31 Z', '#6b4a2c', 0.7) }) +
    rope('M -8 -1 L -3 13 M -4 -3 L 1 11', 2.2, '#c4a46c')
  ),
  sickle: () => g(
    cel('M -7 9 C -20 -26 24 -40 36 -5 C 18 -19 -1 -11 -1 7 Z', '#a9b1b8', { sw: 2.3, shDepth: 3.4, rimW: 1.8, inner: tone('M -2 8 C -3 -12 18 -20 36 -5 L 32 -9 C 16 -17 1 -10 1 8 Z', '#f4f8fa', 0.85) + specks(42, 12, [-10, -20, 22, 24], '#9a5a30', 0.6, 1.2) }) +
    ink('M 3 -4 l 2 1.6 M 6 -7.6 l 1.6 2 M 10 -10.4 l 1.2 2.4 M 15 -12.4 l 0.6 2.6 M 20 -13 l 0 2.6 M 25 -11.6 l -0.8 2.4', 0.9, 0.75) + ink('M -5 -4 C -6 -18 10 -27 24 -19', 0.9, 0.45) +
    shaft(-22, 34, -4, 7, 8.4, '#8a5530') + g(rect(-5.4, -2.4, 10.8, 5, '#c89d3c', { sw: 1.4, rx: 1 }), 'translate(-5 8.6) rotate(33)') + circ(-17.6, 27.4, 1.3, '#d8dde0', { sw: 0.8 }) + circ(-11.6, 18.4, 1.3, '#d8dde0', { sw: 0.8 })
  ),
  fishing_net: () => {
    const cid = L.uid('fn'), d = 'M -34 27 Q -14 8 -3 -31 L 3 -31 Q 14 8 34 27 Q 17 35 0 35 Q -17 35 -34 27 Z';
    let m = ''; for (let i = -9; i <= 9; i++) m += `M ${i * 1.1} -32 Q ${i * 3.4} 2 ${i * 6 + 9} 38 M ${i * 1.1} -32 Q ${i * 3.4} 2 ${i * 6 - 9} 38 `;
    let wt = ''; for (let i = 0; i <= 8; i++) { const t = i / 8, x = -34 + 68 * t, y = 27 + Math.sin(t * Math.PI) * 8; wt += ell(x, y + 1, 2.4, 3, '#6c7278', { sw: 1.2 }) + circ(x - 0.7, y, 0.7, '#fff', { stroke: 'none', op: 0.8 }); }
    return g(`<defs><clipPath id="${cid}"><path d="${d}"/></clipPath></defs>` + path(d, '#d9c8a4', { stroke: 'none', op: 0.5 }) +
      g(tone('M 4 -31 Q 6 8 12 36 L 36 30 L 34 26 Q 14 8 4 -31 Z', '#4a3a2c', 0.28) + tone('M -4 -30 Q -10 6 -22 32 L -12 35 Q -4 6 -1 -30 Z', '#4a3a2c', 0.2) + ink(m, 1, 0.8, '#7d6846') + ink('M -8 -14 Q 0 -11 8 -14 M -15 2 Q 0 8 15 2 M -23 16 Q 0 24 23 16', 1.1, 0.55, '#5d4b30'), null, { clip: `url(#${cid})` }) +
      path(d, 'none', { sw: 1.8 }) + wt + rope('M 0 -32 C 2 -42 16 -44 14 -34 C 13 -28 24 -30 26 -36', 2.4, '#b5925b') + rect(-4.6, -34, 9.2, 5, '#8c6239', { sw: 1.4, rx: 1.4 }));
  },
  bamboo_basket: () => {
    let w = '';
    for (let r = 0; r < 6; r++) for (let i = 0; i < 12; i++) { const y = -9 + r * 6, x = -37 + i * 6.4 + (r % 2) * 3.2; w += rect(x, y, 5.4, 4.8, (i + r) % 2 ? '#dcb878' : '#b98a4b', { stroke: '#7b5729', sw: 0.8, rx: 1.4 }); }
    return g(
      cel('M -36 -14 Q 0 -4 36 -14 L 25 22 Q 0 31 -25 22 Z', '#a87a40', { sw: 2.5, shDepth: 8, rimW: 2, inner: w + ink('M -24 -10 L -17 26 M -12 -8 L -9 28 M 0 -7 V 29 M 12 -8 L 9 28 M 24 -10 L 17 26', 1.4, 0.55, '#6e4c22') + tone('M -36 -14 Q 0 -2 36 -14 V -6 Q 0 5 -36 -6 Z', '#2b1a10', 0.3) }) +
      ell(0, -14, 36, 8.6, '#d8b272', { sw: 2.3 }) + ell(0, -13.2, 31, 6, '#7a5429', { sw: 1.3 }) + tone('M -30 -12 Q 0 -4 30 -12 Q 16 -8.6 0 -8.6 Q -16 -8.6 -30 -12 Z', '#c69a58', 0.9) + ink('M -22 -17 L -18 -9.6 M -10 -18.4 L -8 -8 M 4 -18.6 L 4 -7.6 M 16 -18 L 14 -8.4', 0.9, 0.4) +
      strokeEl('M -34 -11.6 Q 0 -1.6 34 -11.6', '#7b5729', 2.6, { dash: '1.2 5', cap: 'butt', op: 0.8 }) + ink('M -33 -17 Q -18 -22 0 -22', 1.2, 0.8, '#fff0cc')
    );
  },
  winnowing_fan: () => {
    let w = '', grainS = ''; const R = seeded(77);
    for (let r = 0; r < 9; r++) for (let i = 0; i < 12; i++) if ((i + r) % 2) w += rect(-33 + i * 5.6, -18 + r * 5.4, 5.6, 5.4, '#b98f52', { stroke: 'none', op: 0.55 });
    for (let i = 0; i < 26; i++) { const x = -13 + R() * 26, y = 6 + R() * 13; grainS += ell(x, y, 2, 1, i % 3 ? '#f3e2ae' : '#e0bf6a', { sw: 0.6, tf: `rotate(${(R() * 170).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})` }); }
    return g(cel('M -34 -20 L 34 -20 L 28 22 Q 0 34 -28 22 Z', '#dbb77c', { sw: 2.5, shDepth: 6, rimW: 2, inner: w + ink([...Array(12)].map((_, i) => `M ${-33 + i * 6} -20 L ${-28 + i * 5.1} 30`).join(' '), 0.8, 0.45, '#8a6430') + tone('M -34 -20 H 34 L 33 -13 H -33 Z', '#3a2412', 0.18) + tone('M -14 14 Q 0 1 15 14 Q 6 22 -8 21 Z', '#6b4a22', 0.35) }) + grainS +
      strokeEl('M -34 -20 L -28 22 Q 0 34 28 22 L 34 -20', C.ink, 5.6) + strokeEl('M -34 -20 L -28 22 Q 0 34 28 22 L 34 -20', '#a87a40', 3.4) + strokeEl('M -34 -20 L -28 22 Q 0 34 28 22 L 34 -20', '#5f3f1c', 3.4, { dash: '1.2 5.4', cap: 'butt' }) + ink('M -34.8 -18 L -29 21', 0.9, 0.7, '#ffe9bd'));
  },
  clay_pitcher: () => g(
    cel('M -11 -15 C -34 -10 -36 28 -12 36 Q 0 39 12 36 C 36 28 34 -10 11 -15 Z', '#b3603d', {
      sw: 2.7, shDepth: 9, rimW: 2.6,
      inner: ink('M -28 1 Q 0 9 28 1 M -29.4 5 Q 0 13 29.4 5', 1.2, 0.7, '#f3dcb4') + [...Array(9)].map((_, i) => { const x = -24 + i * 6, y = 9.4 + Math.sin((i / 8) * Math.PI) * 3.4; return path(`M ${x - 2.4} ${y} l 2.4 4 l 2.4 -4`, 'none', { stroke: '#f3dcb4', sw: 1.2, op: 0.8 }); }).join('') +
        ink('M -24 24 Q 0 31 24 24 M -28 -3 Q 0 4 28 -3', 0.8, 0.28) + specks(51, 24, [-28, -12, 56, 46], '#6b2f1c', 0.4, 1.2) + glint('M -21 -1 C -18 -9 -13 -11 -8 -12 C -15 -6 -18 2 -18 11 C -21 7 -22 3 -21 -1 Z', 0.42) + tone('M -13 -16 H 13 V -11 Q 0 -7 -13 -11 Z', '#3a1810', 0.35)
    }) +
    cel('M -11 -13 L -9 -23 L 9 -23 L 11 -13 Q 0 -10 -11 -13 Z', '#b3603d', { sw: 2.2, shDepth: 4, rimW: 1.6 }) + ink('M -10 -17 Q 0 -14.4 10 -17', 1, 0.5) +
    ell(0, -25, 17, 5.4, '#c4714b', { sw: 2.2 }) + ell(0, -24.6, 12, 3.2, '#3a1a12', { sw: 1.2 }) + ink('M -14.6 -26.6 Q -8 -29 0 -29', 1.2, 0.75, '#ffd9b8') + ink('M 13 28 l 3 -5 l -2 -3 l 4 -4', 1, 0.65)
  ),
  hand_fan: () => {
    const d = 'M 0 -34 C 30 -35 37 2 5 17 L -5 17 C -37 2 -30 -35 0 -34 Z'; let rays = '';
    for (let i = -7; i <= 7; i++) { const a = -Math.PI / 2 + i * 0.27; rays += `M 0 17 L ${(Math.cos(a) * (50 - Math.abs(i) * 2.6)).toFixed(1)} ${(17 + Math.sin(a) * (50 - Math.abs(i) * 2.6)).toFixed(1)} `; }
    return g(cel(d, '#e0be82', { sw: 2.4, shDepth: 6, rimW: 2, inner: ink(rays, 1, 0.6, '#96703b') + ink('M -16 -4 Q 0 -13 16 -4', 3, 0.8, '#b3322a') + ink('M -21 -13 Q 0 -25 21 -13', 1.8, 0.75, '#2f6b4a') }) +
      strokeEl(d, '#b3322a', 3.2, { op: 0.95 }) + strokeEl(d, '#f0cf70', 1.2, { dash: '1.6 3.4', cap: 'butt' }) + path(d, 'none', { sw: 1.3, tf: 'translate(0 -10) scale(1.06) translate(0 9.6)' }) +
      shaft(0, 8, 0, 46, 5, '#a8763f', { nodes: [0.45, 0.85] }) + rope('M -5 14 H 5 M -5 18 H 5', 2, '#b3322a'));
  },
  hurricane_lamp_rusty: (o = {}) => {
    const fl = Math.sin((o.t ?? 0) * 9) * 0.8, rust = '#7a5140';
    return g(
      tube('M -16 -22 C -18 -50 18 -50 16 -22', 1.6, '#8a8078', { ow: 2.4 }) + softGlow(0, -2, 34, '#ffc766', 0.5, { mid: '#ff9f40' }) +
      tube('M -17 20 C -23 6 -23 -12 -14 -24', 2.8, rust, { shine: 0.35 }) + tube('M 17 20 C 23 6 23 -12 14 -24', 2.8, rust, { shine: 0.3 }) +
      path('M -9 14 C -18 6 -16 -8 -8 -17 L 8 -17 C 16 -8 18 6 9 14 Z', '#f3dca0', { sw: 1.9, op: 0.72 }) + path(`M 0 ${-13 + fl} C 5 -4 6 2 3 8 Q 0 11 -3 8 C -6 2 -4 -5 0 ${-13 + fl} Z`, '#ff9a2e', { sw: 1.1, stroke: '#c0561c' }) + path(`M 0 ${-6 + fl} C 2.4 0 2.4 4 0 8 C -2.4 4 -2.4 0 0 ${-6 + fl} Z`, '#fff0a8', { stroke: 'none' }) +
      glint('M -11 6 C -14 -2 -12 -9 -7 -14 L -4.6 -14 C -9 -8 -10 -1 -8 7 Z', 0.6) + tone('M 3 -17 H 8 C 11 -14 12.6 -11 13 -8 Q 8 -14 3 -17 Z', '#3a2a22', 0.45) + ink('M -14.6 -3 Q 0 1 14.6 -3 M -14 6 Q 0 10 14 6', 1.1, 0.6) +
      cel('M -11 -17 L -14 -24 L -8 -31 L 8 -31 L 14 -24 L 11 -17 Z', rust, { sw: 2, shDepth: 4, rimW: 1.5, inner: specks(61, 14, [-13, -30, 26, 13], '#c8703a', 0.8, 1.4) }) + rect(-5, -36, 10, 6, '#5c4338', { sw: 1.7, rx: 1.6 }) + ink('M -6 -26 v 4 M -2 -26 v 4 M 2 -26 v 4 M 6 -26 v 4', 1.3, 0.8) +
      cel('M -13 14 H 13 L 21 21 V 33 Q 0 38 -21 33 V 21 Z', rust, { sw: 2.4, shDepth: 6, rimW: 2, inner: specks(62, 34, [-21, 15, 42, 20], '#c8703a', 0.75, 1.6) + specks(63, 14, [-21, 18, 42, 16], '#2b1a14', 0.45, 1.4) + ink('M -21 22 Q 0 27 21 22', 1.1, 0.6) }) + circ(13, 25, 3.2, '#a08a5c', { sw: 1.4 }) + shaft(-18, 17, -27, 17, 2, '#8a8078', { grain: false, sw: 1.2 })
    );
  },
  firewood_bundle: () => {
    const log = (x, y, w, h, col, seed) => cel(dRect(x, y, w, h, 4), col, { sw: 2, shDepth: 4, rimW: 1.5, inner: grain(x, y, w, h, '#2a160b', 0.55, 3.6) + specks(seed, 7, [x + 8, y, w - 12, h], '#2a160b', 0.4, 1.3) }) +
      ell(x + 3.6, y + h / 2, 5, h / 2, '#d9af76', { sw: 1.8 }) + ell(x + 3.8, y + h / 2, 3, h * 0.3, 'none', { stroke: '#8a5e30', sw: 1 }) + ell(x + 4, y + h / 2, 1.2, h * 0.12, '#8a5e30', { stroke: 'none' });
    return g(log(-26, -22, 56, 11, '#6f4826', 1) + log(-36, -12, 73, 12.6, '#85592f', 2) + shaft(20, -8, 31, -21, 3.4, '#6f4826', { grain: false, sw: 1.5 }) + log(-31, 0, 69, 12.6, '#6b4423', 3) + log(-36, 12, 71, 12.6, '#8f6236', 4) +
      rope('M -10 -23 Q -15 0 -10 25', 3.4, '#c4a46c') + rope('M 17 -23 Q 13 0 17 25', 3.4, '#c4a46c') + rope('M -12 0 Q -19 -4 -20 4', 2, '#c4a46c') + ink('M 26 -12 q 5 -2 6 -7', 1.2, 0.7, '#5a7a34') + path('M 31 -19 q 6 -4 9 1 q -5 3 -9 -1 Z', '#6b8a3c', { sw: 1.1 }));
  },
  betel_leaf_box: () => {
    const leaf = (x, y, rot, k, col) => g(cel('M 0 -10 C 4 -14 12 -10 11 -2 C 10 5 4 8 0 13 C -4 8 -10 5 -11 -2 C -12 -10 -4 -14 0 -10 Z', col, { sw: 1.4, shDepth: 3, rimW: 1.2 }) + ink('M 0 -10 V 11 M 0 -4 Q 5 -6 8 -7 M 0 -4 Q -5 -6 -8 -7 M 0 2 Q 5 0 8 -1 M 0 2 Q -5 0 -8 -1', 0.8, 0.75, '#cfe39a'), `translate(${x} ${y}) rotate(${rot}) scale(${k})`);
    return g(
      cel('M -35 0 L -33 14 Q 0 32 33 14 L 35 0 Z', '#bf9440', { sw: 2.5, shDepth: 7, rimW: 2, inner: [...Array(11)].map((_, i) => { const x = -30 + i * 6, y = 9 + Math.sin((i / 10) * Math.PI) * 7; return path(`M ${x - 2.4} ${y} Q ${x} ${y - 5} ${x + 2.4} ${y} Q ${x} ${y + 5} ${x - 2.4} ${y} Z`, 'none', { stroke: '#6b4a14', sw: 1, op: 0.75 }); }).join('') + ink('M -34 5 Q 0 20 34 5', 1, 0.5) + glint('M -30 5 Q -26 10 -20 12 L -20 16 Q -27 13 -30 9 Z', 0.55) }) +
      ell(0, -1, 35, 14, '#e0ba62', { sw: 2.3 }) + ell(0, 0, 30.5, 11, '#7a5a22', { sw: 1.3 }) + ink('M -32 -4 Q -22 -13.4 -2 -14', 1.3, 0.85, '#fff3c8') +
      leaf(-14, -4, -38, 0.86, '#4a8a3c') + leaf(-5, -5, -8, 0.92, '#5a9c46') + leaf(4, -4, 22, 0.86, '#3f7a36') +
      ell(18, -1, 7.4, 4.4, '#e9e4d6', { sw: 1.4 }) + ell(18, -2, 5, 2.6, '#ffffff', { stroke: 'none' }) + [[12, 6.4], [18, 6], [6, 8], [1, 7]].map(([x, y]) => circ(x, y, 2.4, '#9a5a34', { sw: 1 }) + circ(x - 0.6, y - 0.6, 0.8, '#f0cfa8', { stroke: 'none' })).join('')
    );
  },
  hookah: (o = {}) => g(
    smokeLine(0, -42, 20, o.t ?? 0.5, 2, 0.5) +
    strokeEl('M 4 -4 C 26 -20 42 -8 36 8 S 30 24 42 26', C.ink, 6) + strokeEl('M 4 -4 C 26 -20 42 -8 36 8 S 30 24 42 26', '#9c3a30', 3.6) + strokeEl('M 4 -4 C 26 -20 42 -8 36 8 S 30 24 42 26', '#e9c24c', 3.6, { dash: '1.6 4', cap: 'butt' }) + shaft(39, 25.6, 49, 28, 3.6, '#c89d3c', { grain: false, sw: 1.4 }) +
    cel('M -7 4 H 7 C 8 12 22 15 21 27 Q 20 35 12 36 H -12 Q -20 35 -21 27 C -22 15 -8 12 -7 4 Z', '#6e4423', { sw: 2.5, shDepth: 6, rimW: 2.2, inner: ink('M -20 24 Q 0 31 20 24 M -19 20 Q 0 26 19 20', 1.3, 0.85, '#e3c063') + specks(71, 16, [-18, 12, 36, 22], '#2a160b', 0.45, 1.2) + glint('M -14 22 C -14 17 -9 15 -6 11 L -4 12 C -7 17 -10 19 -10 24 Z', 0.4) }) +
    shaft(0, 6, 0, -28, 6, '#8a5a30', { grain: false }) + [-2, -10, -18].map(y => cel(dRect(-5.4, y - 2.4, 10.8, 5, 2), '#c89d3c', { sw: 1.3, shDepth: 2.4, rimW: 1 })).join('') +
    cel('M -11 -39 H 11 L 6 -27 H -6 Z', '#a85638', { sw: 2.1, shDepth: 4, rimW: 1.6, inner: ink('M -10 -35 H 10', 1, 0.5) }) + ell(0, -39, 11, 3.2, '#3a1f18', { sw: 1.6 }) + ell(-3, -39.6, 3, 1.6, '#ff8a3a', { sw: 0.7 }) + ell(3.4, -39.2, 3, 1.5, '#e8562a', { sw: 0.7 })
  ),
  bamboo_stick: () => g(shaft(-42, 29, 42, -29, 7, '#b5a052', { nodes: [0.16, 0.39, 0.62, 0.84] }) + ell(42, -29, 2, 3.2, '#e6d796', { sw: 1.3, tf: 'rotate(-35 42 -29)' }) + tone('M -20 17 l 8 -5.6 l 0.8 2 l -7 4.8 Z', '#6e7a34', 0.5) + tone('M 8 -2.6 l 9 -6.2 l 0.6 2 l -8 5.6 Z', '#6e7a34', 0.45)),

  // --- Family & Domestic (12) ---
  sewing_machine: () => {
    const M = '#23282e', gold = '#e3c063';
    return g(
      cel(dRect(-42, 18, 84, 15, 3), '#85592f', { sw: 2.4, shDepth: 4, rimW: 1.7, inner: grain(-42, 18, 84, 15, '#2a160b', 0.5, 4) }) + cel(dRect(-36, 13.5, 70, 6, 2), M, { sw: 1.7, shDepth: 2, rimW: 1 }) + ink('M -30 15.4 H 14', 1, 0.8, gold) +
      circ(33, -11, 13, M, { sw: 2.4 }) + circ(33, -11, 9.4, '#8b939a', { sw: 1.3 }) + ink('M 33 -20 V -2 M 24 -11 H 42 M 26.6 -17.4 L 39.4 -4.6 M 39.4 -17.4 L 26.6 -4.6', 1.8, 1, M) + circ(33, -11, 3.4, '#c9ced2', { sw: 1.2 }) + ink('M 23 -17 A 11.4 11.4 0 0 1 32 -22.4', 1.2, 0.8, '#ffffff') +
      cel('M -31 -22 Q -31 -27 -25 -27 H 22 Q 33 -27 33 -15 L 31 14 H 14 L 16 -4 Q 16 -9 10 -9 H -17 V 3 H -28 Z', M, { sw: 2.4, shDepth: 4, rimW: 2, inner: ink('M -26 -13 H 12 Q 20 -13 20 -5 L 19 12 M -26 -23 H 22 Q 29 -23 28.6 -14 L 27 12', 1.1, 0.9, gold) + ink('M -10 -18 q 5 -5 10 0 q 5 5 10 0 q -5 -5 -10 0 q -5 5 -10 0 M -13 -18 l 3 0 M 10 -18 l 3 0', 1.3, 1, gold) + glint('M -27 -25 H 10 V -23.8 H -27 Z', 0.55) }) +
      cel(dRect(-26, 2, 7, 6, 1), '#aeb5bb', { sw: 1.3, shDepth: 2, rimW: 0.8 }) + line(-22.4, 8, -22.4, 15, { stroke: C.ink, sw: 2.6 }) + line(-22.4, 8, -22.4, 15, { stroke: '#dfe5e9', sw: 1.2 }) + rect(-27, 12.6, 9, 2, '#aeb5bb', { sw: 1 }) +
      rect(3, -36, 7.6, 9, '#c9352b', { sw: 1.5, rx: 1 }) + ink('M 3.6 -33.6 L 10 -34.6 M 3.6 -31 L 10 -32 M 3.6 -28.6 L 10 -29.6', 0.8, 0.6) + ink('M 3 -32 Q -14 -36 -23 -27 L -22.4 10', 0.9, 0.95, '#c9352b') +
      cel('M -42 14 Q -30 11 -17 14.4 L -19 22 Q -23 28 -27 24 L -34 27 Q -40 24 -42 28 Z', '#4f8f8a', { sw: 1.7, shDepth: 4, rimW: 1.4, inner: specks(81, 12, [-42, 13, 25, 14], '#f7ecd0', 0.9, 1.1) })
    );
  },
  hanging_clothes: () => {
    const fold = (d) => tone(d, '#1d1a30', 0.24);
    const peg = (x, y) => cel(dRect(x - 1.7, y - 4.4, 3.4, 9, 1), '#d9a868', { sw: 1.1, shDepth: 1, rimW: 0.7 });
    let dots = ''; for (let r = 0; r < 5; r++) for (let i = 0; i < 4; i++) dots += circ(11 + i * 7 + (r % 2) * 3, -16 + r * 7.4, 1.1, '#ffe3c2', { stroke: 'none', op: 0.9 });
    return g(
      rope('M -50 -27 Q 0 -19 50 -27', 1.9, '#a88a5c') +
      cel('M -36 -23.4 L -28 -22.4 Q -22 -19 -16 -21.4 L -8 -21 L -2 -10 L -8 -6 L -10 -9 Q -8 4 -10 17 Q -16 20 -22 16.6 Q -28 20 -33 17 Q -34 4 -33 -10 L -36 -7 L -42 -12 Z', '#5c8ab5', { sw: 2.1, shDepth: 4, rimW: 1.7, inner: fold('M -26 -20 Q -30 0 -28 18 L -25 18 Q -26 0 -23 -19 Z') + fold('M -14 -18 Q -17 2 -15 18 L -12 18 Q -14 0 -11 -18 Z') + ink('M -21 -20 V 2', 1.1, 0.7) + ink('M -33 14 Q -21 17 -10 14', 0.9, 0.6, '#e6f0f8') }) + ink('M -28 -22.4 Q -22 -15 -16 -21.4', 1.4, 0.9) + circ(-21, -11, 0.9, '#fff', { sw: 0.5 }) + circ(-21, -4, 0.9, '#fff', { sw: 0.5 }) +
      cel('M 7 -20.8 Q 22 -21 37 -24 Q 35 0 38 21 Q 30 25 23 21.6 Q 15 25 8 21 Q 10 0 7 -20.8 Z', '#c9566c', { sw: 2.1, shDepth: 5, rimW: 1.7, inner: dots + fold('M 15 -21 Q 12 0 15 24 L 19 23 Q 17 0 19 -21 Z') + fold('M 28 -22 Q 25 0 28 24 L 32 23 Q 29 0 32 -23 Z') + ink('M 8 13.6 Q 22 17.6 37 13.4', 3, 0.95, '#e9c24c') + ink('M 8 17.6 Q 22 21 37 17.4', 1, 0.95, '#e9c24c') }) +
      peg(-32, -22.6) + peg(-11, -21) + peg(11, -21) + peg(33, -23.4) + path('M -24 21 q 2.4 4 0 5.4 q -2.4 -1.4 0 -5.4 Z', '#9fd0ea', { sw: 0.9 })
    );
  },
  broom: () => {
    let st = ''; for (let i = 0; i <= 14; i++) { const t = i / 14 - 0.5; st += `M ${(t * 11).toFixed(1)} 4 Q ${(t * 22).toFixed(1)} 20 ${(t * 42).toFixed(1)} ${(42 - Math.abs(t) * 7 + (i % 3)).toFixed(1)} `; }
    return g(cel('M -6 2 L 6 2 Q 11 20 22 37 L 17 38 L 15 41 L 10 39 L 7 43 L 2 40 L -2 43 L -6 40 L -10 42 L -14 38 L -22 37 Q -11 20 -6 2 Z', '#d9b56a', { sw: 2.2, shDepth: 6, rimW: 1.9, inner: ink(st, 1.1, 0.7, '#8a6228') + tone('M -8 1 H 8 V 9 H -8 Z', '#3a2412', 0.25) }) +
      shaft(0, 4, 0, -44, 6, '#96683a', { nodes: [0.5] }) + rope('M -7 4 Q 0 7 7 4 M -7.4 8 Q 0 11 7.4 8', 2.6, '#b3322a') + rope('M -9.4 15 Q 0 19 9.4 15', 1.8, '#b3322a') + tube('M 0 -44 C -5 -52 5 -52 0 -44', 1.2, '#b3322a', { ow: 1.6 }));
  },
  bucket_mug: () => g(
    tube('M -25 -12 C -24 -42 24 -42 25 -12', 2, '#b8bec4', { ow: 2.4 }) + rect(-6, -36.6, 12, 4.6, '#e8e4da', { sw: 1.4, rx: 2 }) +
    cel('M -26 -12 Q 0 -4 26 -12 L 19 30 Q 0 37 -19 30 Z', '#3e7fb5', { sw: 2.5, shDepth: 8, rimW: 2.4, inner: ink('M -24 0 Q 0 8 24 0 M -23.4 4 Q 0 12 23.4 4 M -20.4 23 Q 0 30 20.4 23', 1.1, 0.45) + glint('M -20 -5 L -15 -4 L -11 28 L -14.6 27 Z', 0.4) + glint('M -11 -3 L -9 -2.6 L -6.6 29 L -8 29 Z', 0.3) }) +
    ell(0, -12, 26, 7, '#5a9bd0', { sw: 2.2 }) + ell(0, -11.4, 22, 5, '#a8dcf0', { sw: 1.2 }) + ink('M -14 -12 Q -7 -14 0 -12 T 13 -12', 1.1, 0.95, '#ffffff') + ink('M -8 -9 Q 0 -10.4 8 -9', 0.9, 0.8, '#ffffff') + circ(-25, -11, 2, '#b8bec4', { sw: 1.1 }) + circ(25, -11, 2, '#b8bec4', { sw: 1.1 }) +
    tube('M 41 14 C 51 12 51 27 40 26', 2.6, '#d9534f', { ow: 2.6 }) + cel('M 24 9 H 43 L 41 32 Q 33 35 26 32 Z', '#d9534f', { sw: 2.1, shDepth: 5, rimW: 1.7, inner: glint('M 27.4 13 H 30.4 L 31 30 H 29 Z', 0.45) + ink('M 25 27 Q 33 30 42 27', 1, 0.5) }) + ell(33.5, 9, 9.6, 2.8, '#7c2422', { sw: 1.7 }) + path('M 20 34 q 6 -3 9 1 q -5 3 -9 -1 Z', '#a8dcf0', { sw: 1 })
  ),
  plate_rice: (o = {}) => {
    const R = seeded(91); let rice = '';
    for (let i = 0; i < 46; i++) { const a = R() * Math.PI, q = Math.sqrt(R()), x = -5 + Math.cos(a) * 19 * q, y = 5 - Math.sin(a) * 17 * q; rice += ell(x, y, 1.9, 0.8, i % 4 ? '#ffffff' : '#e2dcc6', { stroke: '#b5ab8e', sw: 0.45, tf: `rotate(${(R() * 180).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})` }); }
    return g(
      smokeLine(-10, -14, 18, o.t ?? 0.5, 1.7, 0.45) + smokeLine(0, -16, 18, (o.t ?? 0.5) + 2, 1.7, 0.45) +
      cel(dEll(0, 7, 40, 17), '#d3d8dc', { sw: 2.5, shDepth: 4, rimW: 1.9 }) + ell(0, 6, 33, 12.6, '#eef1f3', { sw: 1.2 }) + tone('M -32 9 Q 0 26 32 9 Q 20 17 0 17 Q -20 17 -32 9 Z', '#8d979f', 0.35) + ink('M -36 2 Q -26 -7 -8 -9', 1.4, 0.95, '#ffffff') +
      tone('M -28 8 Q -4 18 20 9 L 18 4 L -26 4 Z', '#6a6f74', 0.35) + cel('M -27 7 C -24 -10 -12 -15 -5 -15 C 4 -15 14 -8 17 7 Q -5 14 -27 7 Z', '#fbf9ef', { sw: 1.7, shDepth: 6, rimW: 1.4, inner: rice }) +
      cel('M 8 10 C 8 3 17 1 23 3 C 31 4 31 11 25 14 C 18 17 9 16 8 10 Z', '#b8481f', { sw: 1.4, shDepth: 3, rimW: 1.2, inner: specks(92, 10, [9, 3, 20, 11], '#f0b040', 0.8, 1.1) }) + ell(16, 8, 4.2, 3, '#e0a854', { sw: 1.1 }) + ell(23.6, 9.4, 3.4, 2.4, '#cf8a3c', { sw: 1.1 }) + ell(15, 7, 1.4, 0.8, '#fff', { stroke: 'none', op: 0.6 }) +
      cel('M -8 13 Q -3 6 9 16 Q 2 20 -8 13 Z', '#4c9a3c', { sw: 1.1, shDepth: 1.6, rimW: 0.8 }) + ink('M -7 13 Q 0 12 8 16', 0.8, 0.8, '#cfe8a8')
    );
  },
  tea_kettle_tin: () => g(
    cel('M 17 6 C 28 4 27 -8 38 -15 L 43 -10 C 37 -2 36 14 20 19 Z', '#9aa1a8', { sw: 2.3, shDepth: 4, rimW: 1.6 }) + ell(40.4, -12.4, 4, 2, '#3a3f44', { sw: 1.3, tf: 'rotate(45 40.4 -12.4)' }) +
    tube('M -17 -7 C -20 -38 20 -38 17 -7', 2.6, '#6b7278', { ow: 2.6 }) + cel('M -9 -31.6 Q 0 -34.6 9 -31.6 L 9 -26.6 Q 0 -29.6 -9 -26.6 Z', '#6e4423', { sw: 1.6, shDepth: 2, rimW: 1 }) +
    cel('M -15 -8 C -30 -4 -30 24 -18 28 H 18 C 30 24 30 -4 15 -8 Z', '#a9b0b7', { sw: 2.6, shDepth: 8, rimW: 2.4, inner: tone('M -30 30 C -24 16 -12 22 -2 18 C 10 15 18 23 30 15 V 32 H -30 Z', '#2b2422', 0.55) + specks(95, 22, [-26, 6, 52, 14], '#2b2422', 0.35, 1.3) + glint('M -20 6 C -20 -1 -15 -4 -11 -5 C -15 0 -16 6 -15 14 C -18 12 -20 10 -20 6 Z', 0.65) + ell(9, 5, 4.4, 3, '#6b7278', { stroke: 'none', op: 0.5 }) + ink('M 5 4 Q 9 1 13 4', 0.9, 0.6) + ink('M -25 2 Q 0 7 25 2', 0.9, 0.35) }) +
    cel('M -15 -8 Q -10 -15 0 -15 Q 10 -15 15 -8 Q 0 -4 -15 -8 Z', '#bcc3c9', { sw: 2, shDepth: 3, rimW: 1.4 }) + circ(0, -17.4, 3.2, '#33302e', { sw: 1.4 }) + circ(-1, -18.4, 0.9, '#fff', { stroke: 'none', op: 0.7 })
  ),
  framed_photo: () => {
    const cid = L.uid('fp'), vg = L.uid('fv'), hair = '#4a3a2c', skin = '#cfae82';
    const pic = rect(-17, -25, 34, 50, '#d8c49c', { stroke: 'none' }) + tone('M -17 -25 H 17 V 4 Q 0 -6 -17 8 Z', '#efe1bf', 0.7) +
      path('M -17 26 C -16 13 -8 11 -4 9 L 4 9 C 8 11 16 13 17 26 Z', '#ece0c4', { sw: 1.2 }) + tone('M 6 10 C 12 13 16 15 17 26 L 7 26 Z', '#5a4028', 0.3) + ink('M -4 9 L 0 14 L 4 9 M 0 14 V 25', 0.9, 0.75) + circ(0, 18, 0.6, C.ink, { stroke: 'none' }) + circ(0, 22, 0.6, C.ink, { stroke: 'none' }) +
      path('M -3.6 4 L -3.8 10 L 0 13 L 3.8 10 L 3.6 4 Z', shade(skin, -0.16), { sw: 0.9 }) + ell(-8.4, -5, 1.6, 2.4, skin, { sw: 0.8 }) + ell(8.4, -5, 1.6, 2.4, skin, { sw: 0.8 }) +
      path('M -8 -9 C -8 4 -4 7.6 0 7.6 C 4 7.6 8 4 8 -9 C 7 -16 -7 -16 -8 -9 Z', skin, { sw: 1.2 }) + tone('M 3 -12 C 5 -4 4 3 0 7.4 C 5 7 8 2 8 -9 Z', '#6b4a2c', 0.32) +
      path('M -8.6 -6 C -11 -17 -4 -20 1 -19 C 8 -19 10.6 -13 8.6 -6 C 7.6 -9 7 -11 5 -12 C 0 -11 -4 -12 -5 -13 C -7 -11 -8 -9 -8.6 -6 Z', hair, { sw: 1.1 }) + ink('M -5 -16 Q 0 -18 5 -16', 0.7, 0.6, '#a88b66') +
      ink('M -5.6 -7 Q -3.6 -8.4 -1.8 -7.2 M 1.8 -7.2 Q 3.6 -8.4 5.6 -7', 0.9, 0.9) + circ(-3.6, -4.6, 0.85, C.ink, { stroke: 'none' }) + circ(3.6, -4.6, 0.85, C.ink, { stroke: 'none' }) + ink('M 0 -4 L -0.9 -0.6 L 0.6 -0.4 M -2.4 3.2 Q 0 4.6 2.4 3.2', 0.8, 0.8);
    const corner = (x, y, sx, sy) => g(path('M -3.6 -3.6 H 6 Q 4 -1 2 -0.4 Q 1 0 -0.4 2 Q -1 4 -3.6 6 Z', '#d9b25c', { sw: 0.9 }) + circ(-0.8, -0.8, 0.9, '#6b4a14', { stroke: 'none' }), `translate(${x} ${y}) scale(${sx} ${sy})`);
    return g(
      `<defs><clipPath id="${cid}"><rect x="-17" y="-25" width="34" height="50"/></clipPath><radialGradient id="${vg}" cy=".45" r=".72"><stop offset=".5" stop-color="#4a2e18" stop-opacity="0"/><stop offset="1" stop-color="#4a2e18" stop-opacity=".62"/></radialGradient></defs>` +
      rope('M -16 -37 L 0 -49 L 16 -37', 1.4, '#b5925b') + circ(0, -49, 2, '#b8bec4', { sw: 1.1 }) +
      cel(dRect(-30, -38, 60, 76, 2.5), '#6b4326', { sw: 3, shDepth: 3.4, rimW: 1.9, inner: grain(-30, -38, 60, 8, '#2a160b', 0.5, 2.6) + grain(-30, 30, 60, 8, '#2a160b', 0.5, 2.6) + g(grain(-38, -30, 76, 8, '#2a160b', 0.5, 2.6) + grain(-38, 22, 76, 8, '#2a160b', 0.5, 2.6), 'rotate(90)') }) +
      ink('M -30 -38 L -22 -30 M 30 -38 L 22 -30 M -30 38 L -22 30 M 30 38 L 22 30', 1, 0.65) + rect(-26, -34, 52, 68, 'none', { stroke: '#d9b25c', sw: 1.2, op: 0.85 }) +
      rect(-22, -30, 44, 60, '#efe6d0', { sw: 1.8 }) + tone('M -22 -30 H 22 V -27.6 H -19.6 V 30 H -22 Z', '#3a2412', 0.35) +
      g(pic + `<rect x="-17" y="-25" width="34" height="50" fill="url(#${vg})"/>` + ink('M 10 -25 L 13 -19 L 17 -17 M -17 15 L -13 18', 0.7, 0.7, '#fff6e0'), null, { clip: `url(#${cid})` }) + rect(-17, -25, 34, 50, 'none', { sw: 1.3 }) +
      tone('M -22 -6 L 2 -30 L 10 -30 L -22 2 Z', '#ffffff', 0.3) + tone('M -22 6 L 14 -30 L 17 -30 L -22 9 Z', '#ffffff', 0.26) + tone('M 8 30 L 22 16 V 21 L 13 30 Z', '#ffffff', 0.24) +
      corner(-26, -34, 1, 1) + corner(26, -34, -1, 1) + corner(-26, 34, 1, -1) + corner(26, 34, -1, -1)
    );
  },
  wall_clock_vintage: () => {
    let m = ''; for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, q = i % 5 ? 21.6 : 20; m += line(Math.cos(a) * q, Math.sin(a) * q, Math.cos(a) * 22.8, Math.sin(a) * 22.8, { stroke: '#3a2a20', sw: i % 5 ? 0.5 : 1.3 }); }
    const num = ['১২', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯', '১০', '১১'].map((n, i) => { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; return text(+(Math.cos(a) * 16).toFixed(1), +(Math.sin(a) * 16 + 2.4).toFixed(1), n, { size: 6.6, fill: '#3a2a20' }); }).join('');
    return g(
      cel(dEll(0, 0, 34), '#7b4d2a', { sw: 3, shDepth: 5, rimW: 2.4, inner: [27, 30, 32.4].map(q => circ(0, 0, q, 'none', { stroke: '#2a160b', sw: 0.9, op: 0.4 })).join('') }) + circ(0, 0, 25.6, '#d9b25c', { sw: 1.5 }) + circ(0, 0, 24, '#f4ead2', { sw: 1.4 }) +
      specks(97, 16, [-16, -16, 32, 32], '#a88b56', 0.35, 1.4) + tone('M -23 -4 A 23.4 23.4 0 0 1 20 -12 A 26 26 0 0 0 -23 -4 Z', '#3a2412', 0.32) + m + num +
      path('M -1.6 3 L 0 -12.6 L 1.6 3 Z', '#1b1817', { sw: 0.8, tf: 'rotate(108)' }) + path('M -1.2 4 L 0 -19 L 1.2 4 Z', '#1b1817', { sw: 0.8 }) + line(3, -4, -9, 14, { stroke: '#b3322a', sw: 0.9 }) + circ(0, 0, 2.2, '#d9b25c', { sw: 1 }) +
      tone('M -18 9 L 6 -21 L 14 -18 L -12 16 Z', '#ffffff', 0.3) + tone('M -9 18 L 17 -15 L 19 -13 L -6 20 Z', '#ffffff', 0.24)
    );
  },
  wooden_box: () => {
    const strap = (x) => cel(dRect(x, -19, 7, 49, 1), '#8f7440', { sw: 1.6, shDepth: 2.6, rimW: 1.1 }) + [-14, 4, 14, 24].map(y => circ(x + 3.5, y, 1.3, '#e8cf8a', { sw: 0.8 })).join('');
    return g(
      cel(dRect(-38, -5, 76, 34, 2), '#7d5230', { sw: 2.6, shDepth: 7, rimW: 2, inner: grain(-38, -5, 76, 34, '#2a160b', 0.45, 4.4) + ink('M -38 6 H 38 M -38 17.6 H 38', 1.5, 0.65) + ell(19, 12, 4, 2, 'none', { stroke: '#2a160b', sw: 1, op: 0.6 }) + tone('M -38 -5 H 38 V -0.6 H -38 Z', '#1f0f08', 0.45) }) +
      cel('M -39 -5 V -13 Q -38 -20 -30 -20 H 30 Q 38 -20 39 -13 V -5 Z', '#8f6038', { sw: 2.6, shDepth: 5, rimW: 2.2, inner: grain(-39, -20, 78, 15, '#2a160b', 0.45, 4) }) + strap(-29) + strap(22) +
      cel('M -8 -11 H 8 V 4 Q 0 11 -8 4 Z', '#cfa853', { sw: 1.9, shDepth: 3.4, rimW: 1.4 }) + circ(0, -2, 2, '#2b1a12', { stroke: 'none' }) + path('M -1 -1 L -1.8 4 H 1.8 L 1 -1 Z', '#2b1a12', { stroke: 'none' }) + ink('M -5.6 -9 H 2', 1, 0.85, '#fff3c8')
    );
  },
  mosquito_coil: (o = {}) => {
    let d = ''; for (let i = 0; i <= 90; i++) { const a = (i / 90) * Math.PI * 5.4, q = 5 + (i / 90) * 21; d += `${i ? 'L' : 'M'} ${(Math.cos(a) * q).toFixed(1)} ${(4 + Math.sin(a) * q * 0.92).toFixed(1)} `; }
    const a = Math.PI * 5.4, ex = Math.cos(a) * 26, ey = 4 + Math.sin(a) * 26 * 0.92, k = 0.7 + 0.3 * Math.sin((o.t ?? 0) * 5);
    return g(ell(3, 32, 22, 4, '#b9b2a2', { sw: 1.4 }) + ell(3, 31, 16, 2.4, '#8a8478', { stroke: 'none', op: 0.6 }) + path('M -3 32 L 0 6 L 4 32 Z', '#aeb5bb', { sw: 1.5 }) +
      strokeEl(d, C.ink, 6.4) + strokeEl(d, '#33553a', 4.2) + strokeEl(d, '#4f7a4e', 2.4, { tf: 'translate(-0.6 -0.7)' }) + strokeEl(d, '#22392a', 4, { dash: '0.8 3', cap: 'butt', op: 0.45 }) + strokeEl(d, '#c4dca8', 0.7, { op: 0.6, tf: 'translate(-1.1 -1.2)' }) +
      smokeLine(ex, ey - 4, 34, o.t ?? 0.5, 2, 0.6) + softGlow(ex, ey, 11, '#ff8a3a', 0.6 * k) + circ(ex, ey, 3.4, '#cfc9bd', { sw: 1.1 }) + circ(ex + 0.4, ey + 0.4, 2.1, '#ff6a24', { stroke: 'none' }) + circ(ex, ey, 0.9, '#ffe08a', { stroke: 'none' }));
  },
  matchbox: () => {
    const stick = (x1, y1, x2, y2) => shaft(x1, y1, x2, y2, 2.4, '#e6c894', { grain: false, sw: 1.1 }) + ell(x2, y2, 3.5, 2.9, '#b3322a', { sw: 1.1 }) + circ(x2 - 1, y2 - 1, 0.9, '#fff', { stroke: 'none', op: 0.65 });
    return g(
      cel(dRect(8, -12, 26, 23, 1), '#ead9b4', { sw: 1.9, shDepth: 3, rimW: 1.3 }) + rect(11, -9, 21, 17, '#5a4428', { sw: 1 }) + [-6.4, -2.6, 1.2, 5].map(y => line(12, y, 26, y, { stroke: '#e6c894', sw: 2 }) + ell(28, y, 2.4, 1.6, '#b3322a', { sw: 0.8 })).join('') +
      cel('M -28 11 H 20 V 18 H -26 Z', '#5a3626', { sw: 1.8, shDepth: 2, rimW: 0.6, inner: specks(99, 34, [-28, 11, 48, 7], '#c9a08a', 0.5, 0.8) }) +
      cel(dRect(-28, -15, 48, 27, 1.5), '#e0a93e', { sw: 2.3, shDepth: 4, rimW: 1.8, inner: rect(-25, -12, 42, 21, 'none', { stroke: '#8f2424', sw: 1.2 }) + [...Array(12)].map((_, i) => { const a = i * Math.PI / 6; return line(-4 + Math.cos(a) * 7, -1.5 + Math.sin(a) * 7, -4 + Math.cos(a) * 26, -1.5 + Math.sin(a) * 26, { stroke: '#c9832a', sw: 2, op: 0.6 }); }).join('') + tone('M -28 -8 L -20 -15 H -16 L -28 -4 Z', '#ffffff', 0.35) }) +
      circ(-4, -1.5, 9, '#8f2424', { sw: 1.4 }) + path('M -4 -9 C 1 -4 2 1 -1 5 Q -4 7 -7 5 C -10 1 -7 -3 -4 -9 Z', '#ff9a2e', { sw: 1 }) + path('M -4 -3 C -2 0 -2 3 -4 5 C -6 3 -6 0 -4 -3 Z', '#fff0a8', { stroke: 'none' }) + stick(24, 21, 47, 8) + stick(20, 25, 45, 24)
    );
  },
  newspaper: () => g(
    path('M -31 -21 H 37 V 28 H -31 Z', '#c4beae', { sw: 1.8 }) + path('M -33 -23 H 35 V 26 H -33 Z', '#d6d1c2', { sw: 1.6 }) +
    cel('M -35 -26 L 32 -26 L 33 18 L 25 25 L -35 25 Z', '#ece7d9', { sw: 2.2, shDepth: 3.4, rimW: 1.5, inner: tone('M -35 -26 H 33 V -1 H -35 Z', '#ffffff', 0.3) + tone('M -35 -1 H 33 V 2.6 H -35 Z', '#5a4c3a', 0.16) + specks(101, 20, [-34, -24, 66, 48], '#a08a5c', 0.3, 1.3) }) +
    text(-1, -16.6, 'আজকের খবর', { size: 9.4, fill: '#221c18' }) + ink('M -31 -13.6 H 29 M -31 -12 H 29', 0.7, 0.9) + rect(-31, -9, 26, 17, '#8f897c', { sw: 1 }) + tone('M -31 8 V 0 L -24 -4 L -18 1 L -13 -2 L -5 4 V 8 Z', '#4a453d', 0.85) + circ(-11, -5, 2, '#e6e0cf', { stroke: 'none' }) +
    rect(-2, -9, 31, 4.6, '#3a332c', { stroke: 'none', rx: 0.8 }) + ink([-1.4, 1.2, 3.8, 6.4].map((y, i) => `M -2 ${y} H 12 M 15 ${y} H ${i === 3 ? 23 : 29}`).join(' ') + ' ' + [11.6, 14.2, 16.8, 19.4].map((y, i) => `M -31 ${y} H -14 M -11 ${y} H 6 M 9 ${y} H ${i === 3 ? 18 : 25}`).join(' '), 1, 0.65) +
    path('M 25 25 L 33 18 L 25.6 17.4 Z', '#cfc8b6', { sw: 1.5 })
  ),

  // --- Thriller, Crime & Action (12) ---
  crowbar: () => g(
    tube('M -36 27 L 25 -22 C 35 -31 46 -21 37 -11', 5.6, '#59636b', { shine: 0.55 }) + cel('M 33.4 -14 L 40.4 -8.6 L 33 0 L 29.8 -2.4 Z', '#7b868e', { sw: 1.9, shDepth: 2.6, rimW: 1.2 }) + ink('M 35 -8.6 L 31.6 -2', 1.2, 0.9) + cel('M -33 21 L -28.6 26.6 L -42 36 L -45 32.6 Z', '#7b868e', { sw: 1.9, shDepth: 2.4, rimW: 1.2 }) +
    [[-20, 14], [-6, 3], [6, -7], [17, -15.6]].map(([x, y], i) => tone(`M ${x - 4} ${y + 2.4} q 3 -5 7 -5 q 0 4 -4 6 Z`, i % 2 ? '#a3562c' : '#8a4522', 0.75)).join('')
  ),
  hammer: () => g(
    shaft(-26, 35, 13, -17, 7.4, '#a06a38') + g(rect(0, -4.4, 20, 8.8, '#3a2c28', { sw: 1.8, rx: 2.6 }) + ink('M 4 -4 V 4 M 8 -4 V 4 M 12 -4 V 4 M 16 -4 V 4', 1, 0.6, '#9a8478'), 'translate(-26 35) rotate(-53.1)') +
    cel('M 4 -30 C -4 -32 -12 -28 -17 -17 C -9 -20 -4 -17 4 -13 Z', '#7d858c', { sw: 2.2, shDepth: 3.4, rimW: 1.6 }) + ink('M -15 -18.6 C -9 -24 -4 -24 2 -23', 1.2, 0.8) +
    cel('M 3 -31 H 21 L 24 -28 H 28 V -14.6 H 24 L 21 -12 H 3 Z', '#6d757c', { sw: 2.4, shDepth: 4.4, rimW: 1.9, inner: specks(113, 10, [3, -30, 24, 17], '#2f3439', 0.45, 1.1) + glint('M 5 -29 H 20 V -26.6 H 5 Z', 0.55) }) + cel(dRect(27, -31.6, 7.4, 20.2, 1.8), '#a3abb1', { sw: 2.1, shDepth: 2.6, rimW: 1.5 }) + ell(12, -31, 5, 1.8, '#a06a38', { sw: 1.3 })
  ),
  axe: () => g(
    shaft(-28, 37, 18, -28, 7.6, '#96622f') + rope('M -24.4 25.6 L -18 30.4 M -22 22 L -15.6 26.8 M -19.6 18.6 L -13.2 23.4', 2.2, '#5a4030') +
    cel('M 3 -21 L 12 -33 C 22 -34 30 -40 38 -44 C 46 -28 42 -10 32 2 C 28 -6 24 -11 16 -13 Z', '#87909a', { sw: 2.5, shDepth: 4.4, rimW: 2, inner: tone('M 32 -41 C 38 -27 35 -12 27 -3 L 33 4 L 46 -10 L 44 -46 Z', '#dfe6ea', 0.95) + ink('M 32 -41 C 38 -27 35 -12 27.6 -4', 1, 0.6) + specks(115, 16, [6, -32, 24, 22], '#9a5a30', 0.6, 1.4) + glint('M 13 -30 C 20 -31 25 -34 29 -36.6 L 30 -34 C 25 -31 20 -28.6 14 -28 Z', 0.5) }) + ink('M 41.4 -30 l -2.6 1 M 42 -20 l -3 0', 1.1, 0.8) +
    cel('M 0 -20 L 9.6 -33 L 17 -27.6 L 7.6 -14.6 Z', '#6d757c', { sw: 2, shDepth: 3, rimW: 1.4 })
  ),
  rope_coil: () => g(
    rope('M 24 18 C 38 22 42 30 32 33 C 26 35 20 31 16 33', 5, '#b5925b') + [[13, 29, 12], [7, 28, 11.6], [1, 27, 11], [-5, 26, 10.6]].map(([y, a, b], i) => rope(dEll(0, y, a, b), 5.4, i % 2 ? '#a98450' : '#bd9a62')).join('') + ell(0, -4.4, 19, 5.4, '#2b1a10', { stroke: 'none', op: 0.22 }) +
    rope('M -20 -11 C -26 0 -26 10 -21 21', 4.4, '#a07a48') + rope('M -15 -13 C -21 0 -21 12 -15.4 23.6', 4.4, '#a07a48') + ink('M 16 33 l -5 -2 M 16 33 l -5 1 M 16 33 l -4 4', 1.3, 0.9, '#8a6a3c')
  ),
  handcuffs: () => {
    const M = '#aab2b9'; let teeth = ''; for (let i = 0; i < 7; i++) { const a = -2.5 + i * 0.22; teeth += line(-21 + Math.cos(a) * 15.6, 6 + Math.sin(a) * 15.6, -21 + Math.cos(a) * 18.4, 6 + Math.sin(a) * 18.4, { sw: 1.1 }); }
    const cuff = (s) => g(tube(dEll(-21, 6, 14), 5, M) + teeth + cel('M -13 -7 Q -4 -6 -3 6 Q -4 17 -13 18 L -9.6 11 Q -7 6 -9.6 0.6 Z', '#8f989f', { sw: 1.9, shDepth: 3, rimW: 1.4 }) + circ(-7, 2, 1.3, '#dfe5e9', { sw: 0.8 }) + circ(-6.4, 9, 1.8, '#1f1a18', { stroke: 'none' }) + ink('M -6.4 9 V 12.4', 1.3, 1, '#1f1a18'), s < 0 ? 'scale(-1 1)' : null);
    return g(tube(dEll(-1.8, 0, 3.6, 2.6), 1.6, M, { ow: 2.2 }) + tube(dEll(2.6, 1.6, 3.6, 2.6), 1.6, M, { ow: 2.2 }) + cuff(1) + cuff(-1));
  },
  magnifying_glass: () => {
    const cid = L.uid('mg');
    return g(
      `<defs><clipPath id="${cid}"><circle cx="-6" cy="-6" r="20"/></clipPath></defs>` + shaft(9, 9, 16, 16, 6, '#c89d3c', { grain: false, sw: 1.7 }) + shaft(14.6, 14.6, 39, 39, 8.6, '#6b3a22') + g(rect(-2, -4.8, 4, 9.6, '#d9b25c', { sw: 1.4, rx: 1 }), 'translate(17 17) rotate(45)') + g(rect(-2, -4.6, 4, 9.2, '#d9b25c', { sw: 1.4, rx: 1 }), 'translate(36 36) rotate(45)') +
      circ(-6, -6, 20, '#cfe6f2', { stroke: 'none', op: 0.72 }) + g(tone('M 14 -14 A 21 21 0 0 1 -18 11 A 26 26 0 0 0 14 -14 Z', '#5b87a3', 0.5) + tone('M -26 2 L 2 -28 L 9 -26 L -23 10 Z', '#ffffff', 0.55) + tone('M -19 14 L 13 -20 L 15 -17 L -16 16 Z', '#ffffff', 0.4), null, { clip: `url(#${cid})` }) +
      tube(dEll(-6, -6, 22), 4, '#c89d3c', { ow: 3.2 }) + ink('M -21 -14 A 17 17 0 0 1 -12 -21.6', 2, 0.95, '#ffffff')
    );
  },
  cash_bundle: () => {
    const note = '#5f9a5a'; let edge = '';
    for (let i = 0; i < 5; i++) edge += path(`M -34 ${14 + i * 2.6} L 26 ${14 + i * 2.6} L 36 ${7 + i * 2.6}`, 'none', { stroke: i % 2 ? '#8fb98a' : '#3d6e3c', sw: 1.2 });
    return g(
      cel('M -34 13 H 26 L 36 6 V 18 L 26 26 H -34 Z', '#dfe6cc', { sw: 2.1, shDepth: 3, rimW: 0.6, inner: edge }) + cel('M -34 13 L -24 -17 H 45 L 26 13 Z', note, {
        sw: 2.3, shDepth: 3.4, rimW: 1.8,
        inner: path('M -29.6 10 L -21.4 -14 H 40 L 24 10 Z', 'none', { stroke: '#d9e8c4', sw: 1.1, op: 0.9 }) + tone('M -34 13 L -24 -17 H -10 L -21 13 Z', '#ffffff', 0.12) + ell(27, -5, 9, 5.8, '#a9cc9c', { stroke: '#2f5a33', sw: 1 }) + ink('M 21 -5 q 3 -5 6 0 t 6 0 M 22 -2 q 3 -3 5 0 t 5 0', 0.8, 0.7, '#2f5a33') + ink('M -26 6 q 4 -4 8 0 M -24 1 q 4 -4 8 0 M -22 -4 q 4 -4 8 0 M -20 -9 q 4 -4 8 0', 0.9, 0.7, '#2f5a33')
      }) + g(text(0, 0, '৳', { size: 13, fill: '#23482a' }), 'translate(-17 3.4) skewX(-18)') + g(text(0, 0, '১০০০', { size: 6.4, fill: '#23482a' }), 'translate(25 9.4) skewX(-18) scale(0.72)') +
      cel('M -8 13 L 6 -17 H 18 L 4 13 V 26 H -8 Z', '#efe4c4', { sw: 1.8, shDepth: 2.6, rimW: 1.4, inner: tone('M -8 13 H 4 V 26 H -8 Z', '#5a4428', 0.28) }) + ink('M -5 13 L 9 -17 M 1 13 L 15 -17 M -5 13 V 26 M 1 13 V 26', 0.9, 0.7, '#b3322a')
    );
  },
  gold_ornaments: () => {
    const G = '#eebb35'; let beads = '', drops = '';
    for (let i = 0; i <= 16; i++) { const t = i / 16, x = -30 + 60 * t, y = -22 + Math.sin(t * Math.PI) * 34; beads += circ(x, y, 3, G, { sw: 1.1 }) + tone(`M ${x - 1} ${y + 2.4} A 2.6 2.6 0 0 0 ${x + 2.5} ${y - 0.8} A 3.6 3.6 0 0 1 ${x - 1} ${y + 2.4} Z`, '#8a4e10', 0.6) + circ(x - 0.9, y - 1, 0.8, '#fffbe0', { stroke: 'none' }); if (i > 2 && i < 14 && i !== 8) drops += cel(`M ${x} ${y + 2} C ${x + 3.4} ${y + 7} ${x + 2.4} ${y + 10.4} ${x} ${y + 10.4} C ${x - 2.4} ${y + 10.4} ${x - 3.4} ${y + 7} ${x} ${y + 2} Z`, i % 2 ? G : '#c9352b', { sw: 1, shDepth: 1.6, rimW: 0.8 }); }
    const ear = (x) => g(tube('M 0 -7 C -4 -13 4 -13 0 -7', 1, G, { ow: 1.6 }) + cel('M -6 3 C -6 -5 -3 -7 0 -7 C 3 -7 6 -5 6 3 Q 0 6 -6 3 Z', G, { sw: 1.4, shDepth: 2.6, rimW: 1.2 }) + ink('M -5.4 0 Q 0 2.6 5.4 0', 0.9, 0.75, '#8a4e10') + [-4.4, 0, 4.4].map(q => circ(q, 6.6 - Math.abs(q) * 0.2, 1.4, '#fff4d6', { sw: 0.8 })).join(''), `translate(${x} 26)`);
    const star = (x, y, q) => glint(`M ${x} ${y - q} L ${x + q * 0.22} ${y - q * 0.22} L ${x + q} ${y} L ${x + q * 0.22} ${y + q * 0.22} L ${x} ${y + q} L ${x - q * 0.22} ${y + q * 0.22} L ${x - q} ${y} L ${x - q * 0.22} ${y - q * 0.22} Z`, 0.98);
    return g(drops + beads + cel('M 0 10 C 10 12 11 22 0 32 C -11 22 -10 12 0 10 Z', G, { sw: 1.9, shDepth: 3.6, rimW: 1.6, inner: ink('M -6 16 q 2 8 6 12 M 6 16 q -2 8 -6 12', 0.9, 0.6, '#8a4e10') }) + cel(dEll(0, 19, 4.4, 5), '#d42f3c', { sw: 1.3, shDepth: 2, rimW: 0.9 }) + ell(-1.4, 17, 1.2, 1.6, '#fff', { stroke: 'none', op: 0.85 }) + ear(-24) + ear(24) + star(-21, -9, 6) + star(8, 13, 5) + star(28, 21, 4));
  },
  locked_padlock: () => g(
    tube('M -14 -4 V -20 C -14 -39 14 -39 14 -20 V -4', 6, '#a3abb1') + tone('M -17 -10 H -11 V -7 H -17 Z M 11 -10 H 17 V -7 H 11 Z', '#1f1a18', 0.45) +
    cel(dRect(-24, -8, 48, 37, 5), '#cf9f3a', { sw: 2.7, shDepth: 6.4, rimW: 2.4, inner: rect(-19.4, -3.6, 39, 28, 'none', { stroke: '#7a5410', sw: 1.1, op: 0.75, rx: 3 }) + rect(-18.4, -2.6, 39, 28, 'none', { stroke: '#fff0bd', sw: 0.8, op: 0.6, rx: 3 }) + glint('M -24 8 L -8 -8 H -1 L -24 15 Z', 0.34) + glint('M -24 19 L 3 -8 H 5.4 L -24 22 Z', 0.28) + ink('M 10 18 l 6 -3 M 8 21 l 5 -2 M -15 20 l 5 -5 M 13 1 l 4 3', 0.8, 0.45) + specks(121, 12, [-22, 12, 44, 16], '#6b4a14', 0.45, 1.3) }) +
    [[-19, -3], [19, -3], [-19, 24], [19, 24]].map(([x, y]) => circ(x, y, 1.7, '#f0d68c', { sw: 0.9 })).join('') + circ(0, 9, 7.4, '#a87a20', { sw: 1.5 }) + ink('M -5.4 6 A 6.4 6.4 0 0 1 1 2.8', 1, 0.8, '#fff0bd') + circ(0, 7.4, 2.8, '#1f1612', { stroke: 'none' }) + path('M -1.4 8 L -2.4 14 H 2.4 L 1.4 8 Z', '#1f1612', { stroke: 'none' })
  ),
  broken_glass: () => {
    const sh = (d, col, facet, gl) => path(d, col, { stroke: 'none', op: 0.74 }) + tone(facet, '#3f7a96', 0.42) + glint(gl, 0.75) + path(d, 'none', { sw: 1.9 }) + strokeEl(d, '#ffffff', 0.8, { op: 0.75, tf: 'translate(0.9 1.1)' });
    return g(
      sh('M -30 20 L -10 -28 L -2 -17 L 13 -8 L 4 2 Z', '#b8dcec', 'M -30 20 L 4 2 L 13 -8 L 4 -4 Z', 'M -19 0 L -10 -20 L -6 -14 L -16 6 Z') + ink('M -10 -28 L -8 -8 L 4 2 M -8 -8 L -18 6', 0.9, 0.6) +
      sh('M 6 23 L 17 3 L 27 -17 L 31 -2 L 38 15 L 22 18 Z', '#a5cfe2', 'M 6 23 L 22 18 L 38 15 L 27 11 Z', 'M 17 11 L 25 -7 L 27 -2 L 20 13 Z') + ink('M 27 -17 L 25 4 L 22 18 M 25 4 L 38 15', 0.9, 0.6) +
      sh('M -14 26 L -4 13 L 2 24 Z', '#c8e4ef', 'M -14 26 L 2 24 L -3 21 Z', 'M -9 23 L -4 16.6 L -3 19 Z') + sh('M 17 -26 L 24 -30 L 22 -21 Z', '#c8e4ef', 'M 17 -26 L 22 -21 L 21 -25 Z', 'M 19 -26 L 22 -28 L 21 -26 Z') +
      [[-22, 27], [9, 29], [-36, 14], [32, 24], [14, -14], [-20, -14]].map(([x, y], i) => path(`M ${x} ${y} l ${3 + (i % 2)} -2.6 l 1 4 Z`, '#d9eef6', { sw: 0.9 })).join('')
    );
  },
  tin_shard: () => g(
    cel('M -34 16 L -27 4 L -24 -2 L -14 -26 L 2 -19 L 9 -20 L 38 -9 L 30 0 L 27 8 L 13 24 L 1 19 L -6 21 Z', '#87919a', {
      sw: 2.5, shDepth: 4.4, rimW: 1.9,
      inner: [...Array(8)].map((_, i) => tone(`M ${-34 + i * 10} 30 L ${-22 + i * 10} -30 L ${-18 + i * 10} -30 L ${-30 + i * 10} 30 Z`, i % 2 ? '#c4ccd2' : '#4f575e', 0.55)).join('') + specks(131, 30, [-30, -2, 34, 20], '#a3562c', 0.75, 2) + specks(132, 12, [-10, -24, 40, 20], '#8a4522', 0.6, 1.5) +
        tone('M 40 -12 L 24 -13 C 22 -4 14 -2 16 6 C 12 10 8 14 6 22 L 14 27 L 30 10 Z', '#6e0c0e', 0.92) + tone('M 34 -8 C 26 -6 22 2 20 8 C 24 4 30 0 32 -4 Z', '#b3201f', 0.8) + glint('M 24 -4 q 3 -4 7 -4 q -4 3 -6 7 Z', 0.5)
    }) + ink('M -14 -26 L -8 -14 M 2 -19 L 4 -12 M -24 -2 L -17 0', 1.2, 0.8) + circ(-17, 6, 1.8, '#2b211b', { stroke: 'none' }) + path('M 14 26 q 3 5 0 7 q -3 -2 0 -7 Z', '#7d0d0f', { sw: 1 })
  ),
  police_whistle: () => {
    const M = '#b9c1c8';
    return g(
      rope('M -27 6 C -44 14 -42 28 -24 27 S 6 24 18 30', 2.4, '#2f4a7a') + tube(dEll(-25, 4, 4.6), 1.6, '#c89d3c', { ow: 2 }) +
      cel('M -6 -11 H 34 V 1 H 12 C 13 11 6 19 -6 19 C -16 19 -22 12 -22 4 C -22 -5 -15 -11 -6 -11 Z', M, { sw: 2.5, shDepth: 5, rimW: 2.2, inner: tone('M -22 12 C -14 18 2 18 12 4 L 14 20 H -22 Z', '#4a535b', 0.4) + ink('M 27 -11 V 1', 1.2, 0.65) + glint('M -12 -8 H 25 V -6 H -10 C -14 -4 -17 0 -17 4 C -20 -1 -17 -6 -12 -8 Z', 0.85) }) +
      path('M 6 -11 H 15 L 12 -4 H 8 Z', '#23201f', { sw: 1.4 }) + circ(-5, 5, 7, '#98a1a9', { sw: 1.3 }) + path('M -5 0 l 1.5 3.2 l 3.5 0.4 l -2.6 2.3 l 0.8 3.5 l -3.2 -1.8 l -3.2 1.8 l 0.8 -3.5 l -2.6 -2.3 l 3.5 -0.4 Z', '#e3c063', { sw: 0.9 }) + rect(29, -12, 6, 14, '#8f989f', { sw: 1.6, rx: 1.4 })
    );
  },
  // ------------------------------------------------------------ things that pass between people (duets.js)
  bouquet: () => g([[-16, 26], [-6, 30], [6, 30], [16, 26]].map(([x, y]) => line(0, 4, x * 0.5, y + 8, { stroke: '#3b7a4a', sw: 3 })).join('') +
    cel('M -30 -14 L 30 -14 L 9 24 L -9 24 Z', '#f3e3c8', { sw: 2.4, inner: path('M -16 -12 L -4 22 M 14 -12 L 4 22', 'none', { sw: 1.3, op: 0.45 }) }) + rect(-10, 12, 20, 6, '#c0392b', { sw: 1.8, rx: 2 }) +
    [[-24, -20, '#e9708f'], [24, -20, '#e9708f'], [-10, -36, '#f2b134'], [12, -37, '#d94f6a'], [0, -22, '#c0392b'], [-27, -36, '#4f8a4a'], [28, -37, '#4f8a4a']].map(([x, y, c]) => c === '#4f8a4a' ? ell(x, y, 5, 9, c, { sw: 1.6 }) : circ(x, y, 11.5, c, { sw: 2 }) + path(`M ${x - 5} ${y + 1} Q ${x} ${y - 7} ${x + 5} ${y} Q ${x + 1} ${y + 6} ${x - 2} ${y + 1}`, 'none', { sw: 1.5, op: 0.6 }) + circ(x - 4, y - 5, 2, '#fff', { stroke: 'none', op: 0.45 })).join('')),
  sword: () => g(cel('M -5 0 L -5 -92 L 0 -108 L 5 -92 L 5 0 Z', '#cfd6dc', { sw: 2.2, inner: line(0, -2, 0, -94, { stroke: '#7d8790', sw: 1.8 }) }) + rect(-15, -2, 30, 7, '#d9a93a', { rx: 3, sw: 2 }) + rect(-4, 5, 8, 22, '#6a3a24', { rx: 2, sw: 2 }) + path('M -4 11 L 4 14 M -4 17 L 4 20', 'none', { sw: 1.3, op: 0.6 }) + circ(0, 31, 5, '#d9a93a', { sw: 2 })),
  crown: () => g(cel('M -25 12 L -29 -16 L -13 -3 L 0 -25 L 13 -3 L 29 -16 L 25 12 Z', '#edbe45', { sw: 2.5 }) + rect(-25, 6, 50, 9, '#d39a2c', { rx: 3, sw: 2 }) + [[-29, -18], [0, -27], [29, -18]].map(([x, y]) => circ(x, y, 3.8, '#f7e3a0', { sw: 1.6 })).join('') + circ(0, 10, 3.2, '#c0392b', { sw: 1.3 }) + circ(-14, 10, 2.4, '#2f7f9a', { sw: 1.1 }) + circ(14, 10, 2.4, '#2f7f9a', { sw: 1.1 })),
  contract: () => g(rect(-20, -26, 40, 52, '#fbf6e6', { sw: 2.4, rx: 2 }) + line(-10, -19, 10, -19, { sw: 2.6 }) + [0, 1, 2, 3].map(i => line(-14, -11 + i * 7, i === 3 ? 2 : 14, -11 + i * 7, { sw: 1.4, op: 0.6 })).join('') + path('M -14 18 q 4 -7 8 0 t 7 -2', 'none', { stroke: '#2c4c86', sw: 1.7 }) + circ(12, 17, 5.4, '#c0392b', { sw: 1.5 })),
  log: () => g(cel('M -92 -15 Q 0 -19 118 -14 L 118 15 Q 0 19 -92 15 Z', '#8a5f3c', { sw: 2.9, inner: path('M -76 -5 Q -20 -9 30 -4 M -50 6 Q 10 3 70 7 M 52 -8 Q 80 -9 104 -5 M -14 0 q 9 -5 16 0 q -7 6 -16 0', 'none', { sw: 1.6, op: 0.55 }) }) + ell(118, 0, 7, 15, '#d9b482', { sw: 2.4 }) + ell(118, 0, 3.4, 8, 'none', { sw: 1.4, op: 0.6 }) + path('M 12 -17 L 20 -32 L 29 -30 L 26 -16', '#8a5f3c', { sw: 2.3 })),
  slingshot: () => g(path('M 0 32 L 0 4 M 0 6 Q -15 -4 -15 -24 M 0 6 Q 15 -4 15 -24', 'none', { sw: 10.5 }) + path('M 0 32 L 0 4 M 0 6 Q -15 -4 -15 -24 M 0 6 Q 15 -4 15 -24', 'none', { stroke: '#9a6a3f', sw: 6.4 }) + path('M -15 -21 Q -8 -8 0 -9 Q 8 -8 15 -21', 'none', { stroke: '#b5482f', sw: 2.8 }) + rect(-4.5, -12.5, 9, 6, '#5a3a26', { rx: 2, sw: 1.5 })),
  spoon: () => g(line(-24, 0, 4, 0, { sw: 6 }) + line(-24, 0, 4, 0, { stroke: '#c3cad0', sw: 3 }) + ell(11, 0.5, 9, 5, '#d7dde2', { sw: 2 }) + ell(11, -2, 6.4, 3.4, '#f6efe0', { sw: 1.2 })),
  // ------------------------------------------------------------ custom IT/grammar satire props
  grammar_book: () => g(
    cel('M -32 -40 L 28 -40 Q 34 -40 34 -34 L 34 34 Q 34 40 28 40 L -32 40 Z', '#e63946', { sw: 2.8, inner: rect(-32, -40, 11, 80, '#9d0208', { sw: 2 }) + rect(-14, -26, 40, 52, '#fffdf5', { rx: 3, sw: 1.8 }) })
    + line(-9, -15, 21, -15, { stroke: '#e63946', sw: 2.4 })
    + line(-9, -4, 18, -4, { stroke: '#2b211b', sw: 2 })
    + line(-9, 7, 20, 7, { stroke: '#e63946', sw: 2.2 })
    + line(-9, 17, 11, 17, { stroke: '#2b211b', sw: 2 })
    + path('M 14 26 L 28 14 L 28 28 Z', '#ffd166', { sw: 1.4 })
    + rect(30, -24, 12, 18, '#ffd166', { rx: 2, sw: 1.5 })
    + rect(30, 2, 12, 16, '#00f5d4', { rx: 2, sw: 1.5 })
  ),
  calculator: () => g(
    cel('M -22 -34 L 22 -34 Q 26 -34 26 -30 L 26 30 Q 26 34 22 34 L -22 34 Q -26 34 -26 30 L -26 -30 Q -26 -34 -22 -34 Z', '#2b3440', { sw: 2.6 })
    + rect(-19, -27, 38, 16, '#b7e4c7', { rx: 3, sw: 1.8 })
    + line(-12, -19, 12, -19, { stroke: '#1b4332', sw: 2.2 })
    + [0, 1, 2].map(r => [0, 1, 2].map(c => rect(-18 + c * 13, -5 + r * 12, 10, 9, (r === 2 && c === 2) ? '#e63946' : '#6c757d', { rx: 2, sw: 1.2 })).join('')).join('')
  ),
  lan_cable: () => g(
    path('M -32 28 C -22 2 -8 42 4 8 C 12 -16 24 0 18 -20', 'none', { stroke: '#2b211b', sw: 8.5 })
    + path('M -32 28 C -22 2 -8 42 4 8 C 12 -16 24 0 18 -20', 'none', { stroke: '#4ea8de', sw: 4.5 })
    + g(
      rect(-10, -24, 20, 20, '#d8f3dc', { rx: 3, sw: 2.2 })
      + rect(-8, -32, 16, 10, '#ffd166', { rx: 2, sw: 1.8 })
      + line(-4, -31, -4, -24, { stroke: '#2b211b', sw: 1.3 })
      + line(0, -31, 0, -24, { stroke: '#2b211b', sw: 1.3 })
      + line(4, -31, 4, -24, { stroke: '#2b211b', sw: 1.3 }),
      'translate(18 -20) rotate(-18)'
    )
    + path('M 22 -52 L 32 -60 M 10 -54 L 4 -64 M 30 -44 L 40 -42', 'none', { stroke: '#ffd166', sw: 2.8 })
  ),
  id_card: () => g(
    path('M -18 -46 L 0 -18 L 18 -46', 'none', { stroke: '#e63946', sw: 4.5 })
    + rect(-24, -18, 48, 34, '#fffdf5', { rx: 5, sw: 2.5 })
    + rect(-24, -18, 48, 10, '#4ea8de', { rx: 4, sw: 0 })
    + circ(-11, 2, 7, '#1d3557', { sw: 1.4 })
    + line(0, -1, 18, -1, { stroke: '#2b211b', sw: 2 })
    + line(0, 6, 14, 6, { stroke: '#e63946', sw: 2 })
  ),
  pencil: () => g(
    g(
      rect(-5, -36, 10, 56, '#ffd166', { sw: 2.2 })
      + rect(-5, -44, 10, 9, '#ff758f', { rx: 2, sw: 2 })
      + rect(-5, -38, 10, 5, '#ced4da', { sw: 1.6 })
      + path('M -5 20 L 5 20 L 0 34 Z', '#f4d3b0', { sw: 2 })
      + path('M -2 28 L 2 28 L 0 34 Z', '#2b211b', { sw: 1 }),
      'rotate(28)'
    )
  ),
  ledger_pen: () => g(
    rect(-26, -32, 52, 64, '#1d3557', { rx: 4, sw: 2.6 })
    + rect(-20, -26, 40, 52, '#fbf8f0', { rx: 2, sw: 1.6 })
    + [0, 1, 2, 3].map(i => line(-14, -16 + i * 10, 14, -16 + i * 10, { stroke: '#90a4ae', sw: 1.5 })).join('')
    + g(rect(-4, -22, 8, 44, '#d62828', { rx: 2, sw: 1.8 }) + path('M -4 22 L 4 22 L 0 30 Z', '#f4d3b0', { sw: 1.6 }), 'translate(14 -4) rotate(22)')
  ),

  // ---------- Custom Bangla Drama Economy & Tea-Stall Props ----------
  white_house_crash: (o = {}) => { // Cartoon White House + red economy graph crashing down ("ধপাস!")
    const t = o.t ?? 0.85;
    const drop = Math.min(1, Math.max(0, (t - 0.35) / 0.45));
    const endY = -12 + drop * 56;
    return g(
      // Tea-steam cloud backdrop
      ell(0, 6, 98, 66, '#f6f0e4', { sw: 2.2, op: 0.94 }) +
      ell(-64, 18, 44, 34, '#f6f0e4', { stroke: 'none', op: 0.92 }) +
      ell(66, 16, 46, 36, '#f6f0e4', { stroke: 'none', op: 0.92 }) +
      // White House silhouette on left
      rect(-82, -26, 78, 46, '#efeae0', { sw: 2.2, rx: 2 }) +
      path('M -72 -26 L -43 -46 L -14 -26 Z', '#e4ddd0', { sw: 2 }) +
      rect(-50, -56, 14, 10, '#efeae0', { sw: 1.8 }) +
      [-70, -56, -43, -30, -16].map(cx => rect(cx - 2, -22, 4, 38, '#dcd4c6', { sw: 1.2 })).join('') +
      rect(-49, 4, 12, 16, '#5c4636', { sw: 1.6 }) +
      text(-43, 34, 'হোয়াইট হাউস', { size: 11, fill: '#2b211b' }) +
      // Red economy graph box on right
      rect(10, -44, 76, 72, '#fbf7ef', { sw: 2.2, rx: 4 }) +
      line(18, -34, 18, 20, { stroke: '#6c635b', sw: 1.6 }) +
      line(18, 20, 80, 20, { stroke: '#6c635b', sw: 1.6 }) +
      path(`M 20 -20 L 38 -26 L 52 -16 L 76 ${endY.toFixed(1)}`, 'none', { stroke: '#c9382b', sw: 3.6, cap: 'round' }) +
      circ(76, endY, 4.5, '#c9382b', { sw: 1.4 }) +
      (drop > 0.55 ? g(rect(22, 24, 54, 18, '#c9382b', { sw: 1.6, rx: 4 }) + text(49, 37, 'ধপাস!', { size: 12, fill: '#fff8ee' })) : '')
    );
  },

  eu_bank_dollar: (o = {}) => { // Europe Central Bank + rising green dollar icons
    const t = o.t ?? 0.5;
    const rise = (i) => -18 - ((t * 44 + i * 16) % 38);
    return g(
      rect(-84, -46, 168, 98, '#233142', { sw: 2.4, rx: 8 }) +
      // Bank building
      rect(-58, -10, 84, 50, '#d8d2c5', { sw: 2.2, rx: 2 }) +
      path('M -64 -10 L -16 -34 L 32 -10 Z', '#b5ac9c', { sw: 2.2 }) +
      [-44, -26, -8, 10].map(cx => rect(cx, -6, 8, 42, '#ebe5d8', { sw: 1.4 })).join('') +
      text(-16, -15, 'EURO BANK', { size: 9, fill: '#2b211b' }) +
      // Rising green $ signs
      [0, 1, 2].map(i => g(
        circ(48 + (i % 2) * 16, rise(i), 11, '#3b8c52', { sw: 1.8 }) +
        text(48 + (i % 2) * 16, rise(i) + 4, '$', { size: 13, fill: '#f6f8f2' })
      )).join('') +
      text(0, 48, 'সুদ ও ডলার ঊর্ধ্বমুখী', { size: 11, fill: '#f4d35e' })
    );
  },

  frozen_globe_minister: (o = {}) => { // World globe turning icy blue + "অর্থমন্ত্রী" nameplate
    const t = o.t ?? 0.7;
    const ice = Math.min(1, t * 1.3);
    return g(
      // Globe stand & sphere
      path('M -24 38 H 24 M 0 24 V 38', 'none', { stroke: '#7a5c3c', sw: 4, cap: 'round' }) +
      circ(0, -14, 42, ice > 0.4 ? '#8ecae6' : '#5899b8', { sw: 2.6 }) +
      path('M -24 -28 Q -8 -36 4 -20 Q 18 -14 22 -28 Q 10 -4 2 8 Q -18 2 -24 -28 Z', ice > 0.4 ? '#d9f0fa' : '#6c9a54', { sw: 1.6, op: 0.9 }) +
      path('M -32 -6 Q -12 -14 14 -4 Q 28 2 34 -8', 'none', { stroke: '#ffffff', sw: 1.8, op: 0.55 }) +
      // Frost / "ঠান্ডা!" badge
      g(rect(24, -52, 48, 20, '#e0f4fc', { sw: 1.8, rx: 5 }) + text(48, -38, 'ঠান্ডা!', { size: 12, fill: '#1d4e6b' })) +
      // Finance minister nameplate
      rect(-64, 42, 128, 26, '#3a2c22', { sw: 2.2, rx: 4 }) +
      rect(-60, 46, 120, 18, '#e8c468', { sw: 1.2, rx: 2 }) +
      text(0, 59, 'অর্থমন্ত্রী', { size: 13, fill: '#2b211b' })
    );
  },

  oil_barrel_meter: (o = {}) => { // Oil barrel + price meter needle rocketing up
    const t = o.t ?? 0.8;
    const ang = -75 + Math.min(1, t * 1.15) * 150;
    return g(
      // Oil barrel on left
      rect(-74, -38, 60, 82, '#3d4d5c', { sw: 2.4, rx: 6 }) +
      line(-74, -14, -14, -14, { stroke: '#2b211b', sw: 3 }) +
      line(-74, 18, -14, 18, { stroke: '#2b211b', sw: 3 }) +
      text(-44, 6, 'তেল', { size: 16, fill: '#f4d35e' }) +
      // Price meter gauge on right
      circ(36, 4, 44, '#fbf6ea', { sw: 2.6 }) +
      path('M 4 4 A 32 32 0 0 1 68 4', 'none', { stroke: '#4d8c57', sw: 7 }) +
      path('M 36 -28 A 32 32 0 0 1 68 4', 'none', { stroke: '#c9382b', sw: 7 }) +
      g(line(0, 0, 0, -28, { stroke: '#c9382b', sw: 3.2, cap: 'round' }) + circ(0, 0, 5, '#2b211b', { sw: 1 }), `translate(36 4) rotate(${ang.toFixed(1)})`) +
      text(36, 26, 'দাম ↑↑', { size: 13, fill: '#c9382b' })
    );
  },

  baki_khata: (o = {}) => g( // Red-covered torn Bangla credit ledger ("বাকির খাতা")
    rect(-68, -46, 136, 92, '#a82c24', { sw: 2.8, rx: 4 }) +
    rect(-62, -40, 124, 80, '#fbf4e2', { sw: 1.8, rx: 2 }) +
    rect(-68, -46, 14, 92, '#7d1e18', { sw: 2.2, rx: 2 }) +
    rect(-40, -34, 92, 18, '#c9382b', { sw: 1.4, rx: 3 }) +
    text(6, -21, 'বাকির খাতা', { size: 13, fill: '#fff8ee' }) +
    text(6, -2, '৫ কাপ চা + ২ বনরুটি', { size: 10.5, fill: '#2b211b' }) +
    line(-42, 8, 52, 8, { stroke: '#8c7d6b', sw: 1.2 }) +
    text(6, 26, '= ৫০ টাকা বাকি!', { size: 13, fill: '#b8251e' })
  ),

  // ---------- Custom Kobiraj Horror Props ----------
  punthi_red: () => g( // Red-cloth wrapped ancient mantra manuscript
    rect(-48, -30, 96, 60, '#7d1818', { sw: 2.6, rx: 6 }) +
    rect(-42, -24, 84, 48, '#a02622', { sw: 1.6, rx: 4 }) +
    line(-18, -30, -18, 30, { stroke: '#d4a24c', sw: 4 }) +
    line(18, -30, 18, 30, { stroke: '#d4a24c', sw: 4 }) +
    text(0, 6, 'মহামন্ত্র', { size: 13, fill: '#f8e6b8' })
  ),

  widow_flashback: () => g( // Flashback vignette: crying widow handing ৳10,000 to Hekmat
    rect(-82, -46, 164, 92, '#2a2420', { sw: 2.4, rx: 6 }) +
    // Widow in white saree on left
    circ(-42, -16, 14, '#c89b78', { sw: 2 }) +
    path('M -58 28 Q -42 -2 -26 28 Z', '#ece8df', { sw: 2 }) +
    circ(-46, -15, 2, '#4cc9f0', { stroke: 'none' }) +
    // Money bundle in middle
    rect(-12, 2, 28, 16, '#6e9a62', { sw: 1.8, rx: 2 }) +
    text(2, 14, '১০,০০০৳', { size: 8, fill: '#fff' }) +
    // Hekmat silhouette on right
    circ(44, -16, 14, '#b8825a', { sw: 2 }) +
    path('M 26 28 Q 44 -2 62 28 Z', '#6a040f', { sw: 2 }) +
    text(0, 40, 'গত সপ্তাহ: বিধবার শেষ সম্বল', { size: 10, fill: '#f4d35e' })
  ),

  reversed_feet: () => g( // Dark robe hem + two backwards-turned feet with long black claws
    rect(-82, -46, 164, 92, '#0d1320', { sw: 2.4, rx: 6 }) +
    path('M -56 -44 L 56 -44 L 68 8 Q 0 18 -68 8 Z', '#14161e', { sw: 2.4 }) +
    // Reversed feet (toes pointing backward/away from viewer)
    path('M -34 10 L -34 26 Q -54 30 -52 20 Q -48 10 -34 10 Z', '#8a99a8', { sw: 2 }) +
    path('M 34 10 L 34 26 Q 54 30 52 20 Q 48 10 34 10 Z', '#8a99a8', { sw: 2 }) +
    // Long black claws
    path('M -52 22 L -62 26 M -50 26 L -60 30 M 52 22 L 62 26 M 50 26 L 60 30', 'none', { stroke: '#050507', sw: 2.4, cap: 'round' }) +
    text(0, 40, 'পা দুইটা উল্টানো!', { size: 12, fill: '#ff4d6d' })
  ),

  cash_to_ash: (o = {}) => { // ৳1,00,000 bundle crumbling into dry cremation leaves & ash
    const t = o.t ?? 0.65;
    return g(
      rect(-78, -44, 156, 88, '#1a1414', { sw: 2.2, rx: 6 }) +
      (t < 0.45 ? rect(-42, -24, 60, 32, '#6c9a5e', { sw: 2, rx: 3 }) + text(-12, -4, '১,০০,০০০৳', { size: 10, fill: '#fff' }) : '') +
      // Dry burnt leaves & falling ash
      path('M -24 -12 Q 0 -28 24 -8 Q 4 12 -24 -12 Z', '#5c4028', { sw: 2 }) +
      path('M 8 -4 Q 34 -18 48 6 Q 22 18 8 -4 Z', '#4a321e', { sw: 2 }) +
      [-28, -8, 14, 34].map((x, i) => circ(x, 14 + ((t * 32 + i * 9) % 18), 2.8, '#8c837a', { stroke: 'none' })).join('') +
      text(0, 38, 'শ্মশানের শুকনো পাতা ও ছাই!', { size: 11, fill: '#e07a5f' })
    );
  },

  // ---------- 12. Patra Dekha (Matchmaking Drawing Room Props) ----------
  tea_tray: (o = {}) => {
    const t = o.t ?? 0.5;
    const cupAt = (cx, cy, idx) => g(
      ell(0, 6, 13, 4.5, '#f8f9fa', { sw: 1.6 }) +
      path('M -9 -6 L 9 -6 L 6 5 Q 0 8 -6 5 Z', '#ffffff', { sw: 1.7 }) +
      ell(0, -6, 8.5, 2.6, '#b56e38', { sw: 1.3 }) +
      path('M 8 -4 Q 14 -1 8 3', 'none', { sw: 1.6 }) +
      steamWisps(0, -10, t + idx * 0.21, 1),
      `translate(${cx} ${cy})`
    );
    return g(
      // Ornate carved wooden/brass serving tray with side handles
      path('M -62 6 L -54 18 L 54 18 L 62 6 Z', '#5c3d24', { sw: 2.4 }) +
      ell(0, 6, 62, 16, '#8b5e3c', { sw: 2.5 }) +
      ell(0, 5, 52, 12, '#c89b6e', { sw: 1.8 }) +
      path('M -62 5 Q -70 0 -62 -5 M 62 5 Q 70 0 62 -5', 'none', { stroke: '#d4a348', sw: 2.8 }) +
      // 5 steaming porcelain teacups neatly arranged on tray
      cupAt(-34, -1, 0) + cupAt(-12, -5, 1) + cupAt(12, -5, 2) + cupAt(34, -1, 3) + cupAt(0, 4, 4)
    );
  },

  biodata: (o = {}) => g(
    rect(-46, -58, 92, 116, '#fdf9ef', { sw: 2.6, rx: 4 }) +
    rect(-46, -58, 92, 20, '#1d3557', { sw: 2.2, rx: 3 }) +
    text(-6, -44, 'BIODATA', { size: 11, fill: '#ffd166' }) +
    rect(16, -32, 22, 26, '#d9e2ec', { sw: 1.6, rx: 2 }) +
    circ(27, -22, 5, '#5c6b7a', { stroke: 'none' }) +
    path('M 19 -10 Q 27 -17 35 -10 Z', '#1d3557', { stroke: 'none' }) +
    line(-38, -26, 8, -26, { stroke: '#2b211b', sw: 2.4 }) +
    line(-38, -14, 8, -14, { stroke: '#5c6b7a', sw: 1.8 }) +
    rect(-39, -2, 76, 20, '#ffe8e8', { sw: 1.5, stroke: '#d62828', rx: 2 }) +
    text(-1, 6, 'Software Engineer', { size: 7.5, fill: '#b91c1c' }) +
    text(-1, 14, '& Freelancer', { size: 7.5, fill: '#1d3557' }) +
    [28, 37, 46].map(y => line(-38, y, 36, y, { stroke: '#8d99ae', sw: 1.6 })).join('')
  ),

  sweets_platter: () => g(
    ell(0, 8, 42, 12, '#f8f9fa', { sw: 2.4 }) +
    ell(0, 6, 32, 8, '#e2e8f0', { sw: 1.5 }) +
    // Rasmalai, gulab jamun & sandesh
    circ(-16, 1, 7, '#6f3219', { sw: 1.8 }) +
    circ(0, 2, 7.5, '#f2b84b', { sw: 1.8 }) +
    circ(16, 1, 7, '#d9534f', { sw: 1.8 }) +
    circ(-8, -6, 6.8, '#f7d060', { sw: 1.8 }) +
    circ(8, -6, 6.8, '#7f3c1e', { sw: 1.8 }) +
    rect(-4, -14, 12, 8, '#fff1d0', { sw: 1.5, rx: 2 })
  ),

  firni_bowl: () => g(
    path('M -24 -4 Q -22 14 0 16 Q 22 14 24 -4 Z', '#d8eef7', { sw: 2.2 }) +
    ell(0, 16, 12, 4, '#b8d8e8', { sw: 1.8 }) +
    ell(0, -4, 24, 7, '#fff6df', { sw: 2.0 }) +
    ell(0, -4, 19, 4.5, '#fde8b8', { stroke: 'none' }) +
    circ(-6, -4, 2.2, '#4c8c42', { stroke: 'none' }) +
    circ(5, -5, 2.0, '#d62828', { stroke: 'none' }) +
    circ(1, -2, 1.8, '#c87f32', { stroke: 'none' })
  ),

  // ---------- 13. Restaurant & Food Story Props ----------
  prawn_bbq: (o = {}) => {
    const t = o.t ?? 0.5;
    const prawn = (px, py, rot) => g(
      path('M -12 4 Q -10 -10 4 -10 Q 15 -10 15 0 Q 15 8 7 8 Q 10 2 3 0 Q -5 -2 -12 4 Z', '#e76f51', { sw: 2.0 }) +
      path('M -12 4 L -18 9 M -12 4 L -19 2', 'none', { stroke: '#d62828', sw: 2.2, cap: 'round' }) +
      path('M -3 -8 L -2 -1 M 4 -9 L 5 -1 M 10 -6 L 11 1', 'none', { stroke: '#4a1d10', sw: 1.5, op: 0.75 }),
      `translate(${px} ${py}) rotate(${rot})`
    );
    return g(
      ell(0, 7, 46, 14, '#3d281c', { sw: 2.5 }) +
      ell(0, 5, 38, 10, '#2a2d34', { sw: 2.0 }) +
      prawn(-14, 0, -18) + prawn(4, -3, 12) + prawn(18, 2, 34) +
      path('M -28 4 Q -24 -6 -16 2 Z', '#ffd166', { sw: 1.6 }) +
      circ(-6, 6, 3.2, '#2a9d8f', { sw: 1.2 }) +
      steamWisps(-10, -10, t, 1) + steamWisps(12, -12, t + 0.35, 1)
    );
  },

  coke_glass: () => g(
    path('M 5 -26 L 12 -46 L 22 -48', 'none', { stroke: '#e63946', sw: 4.2, cap: 'round', join: 'round' }) +
    path('M 7 -31 L 10 -40', 'none', { stroke: '#ffffff', sw: 2.2 }) +
    path('M -14 -26 L 14 -26 L 11 18 Q 0 21 -11 18 Z', '#e8f4f8', { sw: 2.3, op: 0.9 }) +
    path('M -12 -18 L 12 -18 L 10 16 Q 0 18 -10 16 Z', '#3c1e12', { stroke: 'none' }) +
    ell(0, -18, 12, 3.2, '#6f3e26', { sw: 1.2 }) +
    rect(-8, -16, 8, 8, '#dff2f8', { rx: 2, sw: 1.3, op: 0.85 }) +
    rect(2, -14, 7, 7, '#dff2f8', { rx: 2, sw: 1.3, op: 0.85 }) +
    circ(-4, 4, 1.5, '#f4d35e', { stroke: 'none', op: 0.7 }) +
    circ(4, -3, 1.3, '#f4d35e', { stroke: 'none', op: 0.7 })
  ),

  french_fries: () => g(
    rect(-12, -24, 5, 22, '#ffd166', { sw: 1.5, rx: 1 }) +
    rect(-6, -28, 5, 26, '#f4a261', { sw: 1.5, rx: 1 }) +
    rect(0, -26, 5, 24, '#ffd166', { sw: 1.5, rx: 1 }) +
    rect(6, -23, 5, 21, '#f4a261', { sw: 1.5, rx: 1 }) +
    path('M -16 -10 L 16 -10 L 13 14 Q 0 17 -13 14 Z', '#d62828', { sw: 2.2 }) +
    ell(0, -2, 6, 3.5, '#ffd166', { stroke: 'none' })
  ),

  order_pad: () => g(
    rect(-16, -22, 32, 44, '#2b2d42', { sw: 2.3, rx: 4 }) +
    rect(-12, -16, 24, 34, '#fffdf5', { sw: 1.5, rx: 2 }) +
    line(-8, -9, 8, -9, { stroke: '#8d99ae', sw: 1.5 }) +
    line(-8, -2, 8, -2, { stroke: '#8d99ae', sw: 1.5 }) +
    line(-8, 5, 6, 5, { stroke: '#8d99ae', sw: 1.5 }) +
    path('M 8 -18 L 16 -28', 'none', { stroke: '#e63946', sw: 3.2, cap: 'round' })
  ),

  beef_steak: (o = {}) => g(
    ell(0, 6, 38, 12, '#6b4226', { sw: 2.4 }) +
    path('M -22 -2 Q -10 -12 16 -8 Q 26 -2 22 6 Q 0 10 -22 4 Z', '#7f3c26', { sw: 2.2 }) +
    path('M -14 -4 L -8 4 M -4 -6 L 2 4 M 6 -5 L 11 4', 'none', { stroke: '#3d1910', sw: 2.0, cap: 'round' }) +
    circ(0, -2, 5, '#ffd166', { sw: 1.4 }) +
    circ(-24, 4, 4.5, '#2a9d8f', { sw: 1.4 }) +
    steamWisps(0, -10, o.t ?? 0.4, 1)
  ),

  chicken_pasta: (o = {}) => g(
    path('M -26 -2 Q -22 14 0 15 Q 22 14 26 -2 Z', '#f8f9fa', { sw: 2.2 }) +
    ell(0, -2, 26, 8, '#f4d35e', { sw: 2.0 }) +
    path('M -16 -3 Q -6 -8 4 -2 Q 12 -7 18 -1', 'none', { stroke: '#e09f3e', sw: 2.4 }) +
    circ(-6, -4, 4, '#c86d51', { sw: 1.4 }) +
    circ(7, -3, 3.8, '#c86d51', { sw: 1.4 }) +
    circ(1, -6, 2.5, '#2a9d8f', { stroke: 'none' }) +
    steamWisps(0, -10, o.t ?? 0.5, 1)
  ),
};
/** framed portrait of a character head; deceased:true adds a flower garland and dark frame */
// Props are drawn at icon size (for inserts). In a character's hand they need human scale: adult = 261 units ≈ 160 cm,
// slightly enlarged so they stay readable. Anything not listed keeps its drawn size.
const HELD_SCALE = {prawn_bbq: 0.75, coke_glass: 0.58, french_fries: 0.58, order_pad: 0.68, beef_steak: 0.72, chicken_pasta: 0.68, tea_tray: 1.05, biodata: 0.48, sweets_platter: 0.68, firni_bowl: 0.62, onion: 0.38, white_house_crash: 0.42, eu_bank_dollar: 0.42, frozen_globe_minister: 0.42, oil_barrel_meter: 0.42, widow_flashback: 0.42, reversed_feet: 0.42, punthi_red: 0.58, cash_to_ash: 0.45, baki_khata: 0.56, grammar_book: 0.56, calculator: 0.46, lan_cable: 0.78, id_card: 0.56, pencil: 0.62, ledger_pen: 0.56, magnifying_glass: 0.72, tea_cup: 0.48, porcelain_cup: 0.48, clay_cup: 0.51, green_tea: 0.5, hot_chocolate: 0.51, iced_coffee: 0.53, iced_tea: 0.64, juice_glass: 0.59, milk_biscuit: 0.72, soup_bowl: 0.57, noodles: 0.57, money: 0.64, invoice: 0.68, flower: 0.85, popcorn: 0.72, headphones: 0.55, headset: 0.62, checklist: 0.64, smartphone: 0.43, smartphone_ear: 0.34, smartphone_back: 0.40, smartphone_charging: 0.36, smartphone_call: 0.41, smartphone_camera: 0.41, smartphone_map: 0.41, pill_box: 0.41, button_phone: 0.43, sunglasses: 0.45, eyeglasses: 0.39, alarm_clock: 0.63, phone: 0.69, coins: 0.64, fountain_pen: 0.51, blister_pack: 0.6, wristwatch: 0.27, smartwatch: 0.3, inhaler: 0.38, dropper_bottle: 0.42, capsules: 0.39, keys: 0.52, earbuds: 0.5, perfume: 0.39, medicine_bottle: 0.47, highlighter: 0.4, mango: 0.47, glass: 0.64, crystal: 0.5, syrup_bottle: 0.52, wallet: 0.48, chocolate_bar: 0.5, butterfly: 0.52, needle: 0.47, sticky_notes: 0.59, book: 0.7, diary: 0.53, notebook: 0.62, water_bottle: 0.57, ice_cream: 0.49, pizza_slice: 0.7, candle: 0.43, coconut_drink: 0.57, honey_jar: 0.58, letter: 0.62, cleaning_spray: 0.72, water_jug: 0.64, open_book: 0.65, kids_book: 0.67, magic_book: 0.7, book_stack: 0.74, plate: 0.67, tea_pot: 0.55, brass_kettle: 0.61, pot: 0.77, biryani_pot: 0.63, breakfast_tea: 0.57, lantern: 0.65, fruit_basket: 0.91, egg_pan: 0.67, roti_tawa: 0.65, watermelon: 0.86, samosa_plate: 0.67, sweets: 0.7, cake: 0.67, pancakes: 0.74, file: 0.86, tablet_stylus: 0.78, kitchen_knife: 0.78, gift_box: 0.88, trophy: 0.92, magic_lantern: 0.82, globe: 0.81, roti_plate: 0.67, laptop: 0.62, laptop_code: 0.62, laptop_closed: 0.62, kantha_folded: 0.75, kantha: 0.73, mortar_pestle: 0.87, lab_flask: 0.81, potted_plant: 0.68, flower_vase: 0.68, paint_palette: 0.81, spade: 1.15, bag: 0.86, baby: 0.82, umbrella: 0.92, claw_plate: 0.95, floating_roti: 0.7, flashlight: 0.72, torch: 0.72, tea_leaf: 0.57, monitor: 0.74, desk_lamp: 0.78, first_aid_kit: 0.91, backpack: 0.68, spice_pot: 0.81, sneakers: 0.74, sunrise_card: 0.88, rain_window: 0.81, dew_leaf: 0.78, night_sky: 0.95, spice_jars: 0.95, suitcase: 0.72, traffic_light: 0.5, street_sign: 0.58, boat_oar: 0.88, motorcycle: 0.88, airplane: 0.49, train_window: 0.91, cardboard_box: 0.95, keyboard_mouse: 0.74, shopping_bag: 0.78, desk_calendar: 0.95, coffee_maker: 0.83, water_lily: 0.88, planet: 0.95, prism: 0.5, robot_hand: 0.75, hologram: 0.72, microscope: 0.85, guitar: 0.76, watering_can: 0.72, toy_blocks: 0.95, pc_tower_old: 0.44, ram_stick: 0.36, futuristic_pc: 0.44, graphics_card: 0.44, old_pc_tower: 0.46, old_ram_stick: 0.42, pc_compare: 0.36, empty_wallet_moth: 0.4, gta_trio_sunset: 0.38, gta_gorib_cover: 0.36, stick_car_monitor: 0.38, skull: 0.66, bone: 0.57, tasbih: 0.48, amulets_tabij: 0.61, blood_stain: 0.62, broken_mirror: 0.6, red_cloth_bundle: 0.66, incense_burner: 0.95, black_cat: 0.78, hanging_noose: 0.45, spider_web: 0.66, grave_stone: 0.65, plough: 0.62, sickle: 0.65, fishing_net: 0.74, bamboo_basket: 0.78, winnowing_fan: 0.83, clay_pitcher: 0.78, hand_fan: 0.64, hurricane_lamp_rusty: 0.47, firewood_bundle: 0.76, betel_leaf_box: 0.81, hookah: 0.68, bamboo_stick: 0.95, sewing_machine: 0.67, hanging_clothes: 0.47, broom: 0.85, bucket_mug: 0.53, plate_rice: 0.71, tea_kettle_tin: 0.56, framed_photo: 0.66, wall_clock_vintage: 0.83, wooden_box: 0.73, mosquito_coil: 0.65, matchbox: 0.55, newspaper: 0.83, crowbar: 0.68, hammer: 0.65, axe: 0.68, rope_coil: 0.87, handcuffs: 0.95, cash_bundle: 0.72, gold_ornaments: 0.92, locked_padlock: 0.61, broken_glass: 0.57, tin_shard: 0.48, police_whistle: 0.53, bouquet: 0.71, sword: 0.72, crown: 0.95, contract: 0.95, log: 0.56, slingshot: 0.68, spoon: 0.62};
/** a prop at the size it has in someone's hand */
const held = (name, o = {}) => { const s = PROPS[name](o), k = HELD_SCALE[name]; return k ? g(s, `scale(${k})`) : s; };
/** Grip anchor metadata in UN-SCALED prop SVG coordinates (multiplied by HELD_SCALE[name] in gripOf).
 *  g1 = upper/left grip, g2 = lower/right grip, mode = 'shaft' | 'cradle' | 'hang' | 'single' */
const PROP_GRIP = {
  // Shaft / long-handled two-hand tools
  spade:         { twoHand: true, mode: 'shaft', g1: [-4, -34], g2: [-4, -4],  restTilt: -10 },
  umbrella:      { twoHand: false, mode: 'shaft', g1: [0, 0] },
  // Wide two-hand cradled objects
  pot:           { twoHand: true, mode: 'cradle', g1: [-36, -18], g2: [36, -18] },
  biryani_pot:   { twoHand: true, mode: 'cradle', g1: [-38, -12], g2: [38, -12] },
  fruit_basket:  { twoHand: true, mode: 'cradle', g1: [-32, -8],  g2: [32, -8] },
  gift_box:      { twoHand: true, mode: 'cradle', g1: [-28, 0],   g2: [28, 0] },
  kantha_folded: { twoHand: true, mode: 'cradle', g1: [-30, 0],   g2: [30, 0] },
  kantha:        { twoHand: true, mode: 'cradle', g1: [-32, 0],   g2: [32, 0] },
  book_stack:    { twoHand: true, mode: 'cradle', g1: [-24, 0],   g2: [24, 0] },
  grammar_book:  { twoHand: true, mode: 'cradle', g1: [-28, 2],   g2: [28, 2] },
  ledger_pen:    { twoHand: true, mode: 'cradle', g1: [-23, 2],   g2: [23, 2] },
  calculator:    { twoHand: false, mode: 'single', g1: [14, 10] },
  tea_cup:       { twoHand: false, mode: 'single', g1: [0, 4], upright: true },
  tea_tray:      { twoHand: true,  mode: 'cradle', g1: [-38, 4], g2: [38, 4], upright: true },
  biodata:       { twoHand: false, mode: 'single', g1: [-18, 12], upright: true },
  porcelain_cup: { twoHand: false, mode: 'single', g1: [0, 4], upright: true },
  clay_cup:      { twoHand: false, mode: 'single', g1: [0, 4], upright: true },
  green_tea:     { twoHand: false, mode: 'single', g1: [0, 4], upright: true },
  hot_chocolate: { twoHand: false, mode: 'single', g1: [0, 4], upright: true },
  iced_coffee:   { twoHand: false, mode: 'single', g1: [0, 4], upright: true },
  iced_tea:      { twoHand: false, mode: 'single', g1: [0, 4], upright: true },
  juice_glass:   { twoHand: false, mode: 'single', g1: [0, 4], upright: true },
  smartphone:    { twoHand: false, mode: 'single', g1: [0, 4], upright: true },
  button_phone:  { twoHand: false, mode: 'single', g1: [0, 4], upright: true },
  smartphone_ear: { twoHand: false, mode: 'single', g1: [0, 4] },
  smartphone_back: { twoHand: true, mode: 'cradle', g1: [-20, 4], g2: [20, 4] },
  pencil:        { twoHand: false, mode: 'single', g1: [0, 4] },
  lan_cable:     { twoHand: false, mode: 'single', g1: [-6, 10] },
  magnifying_glass: { twoHand: false, mode: 'single', g1: [26, 26] },
  open_book:     { twoHand: true, mode: 'cradle', g1: [-26, 2],   g2: [26, 2] },
  kids_book:     { twoHand: true, mode: 'cradle', g1: [-24, 2],   g2: [24, 2] },
  magic_book:    { twoHand: true, mode: 'cradle', g1: [-26, 2],   g2: [26, 2] },
  laptop:        { twoHand: true, mode: 'cradle', g1: [-30, 8],   g2: [30, 8] },
  laptop_code:   { twoHand: true, mode: 'cradle', g1: [-30, 8],   g2: [30, 8] },
  laptop_closed: { twoHand: true, mode: 'cradle', g1: [-28, 0],   g2: [28, 0] },
  notebook:      { twoHand: true, mode: 'cradle', g1: [-20, 0],   g2: [20, 0] },
  plate:         { twoHand: true, mode: 'cradle', g1: [-28, 0],   g2: [28, 0] },
  roti_plate:    { twoHand: true, mode: 'cradle', g1: [-28, 0],   g2: [28, 0] },
  samosa_plate:  { twoHand: true, mode: 'cradle', g1: [-28, 0],   g2: [28, 0] },
  watermelon:    { twoHand: true, mode: 'cradle', g1: [-26, 0],   g2: [26, 0] },
  cake:          { twoHand: true, mode: 'cradle', g1: [-28, 2],   g2: [28, 2] },
  // Hanging / handle single-hand props
  bag:           { twoHand: false, mode: 'hang', g1: [0, -28] },
  shopping_bag:  { twoHand: false, mode: 'hang', g1: [0, -24] },
  lantern:       { twoHand: false, mode: 'hang', g1: [0, -30] },
  magic_lantern: { twoHand: false, mode: 'hang', g1: [0, -30] },
  flashlight:    { twoHand: false, mode: 'single', g1: [0, 0] },
  torch:         { twoHand: false, mode: 'single', g1: [0, 0] },
  // Auto-audited complete grip table (all remaining props)
  money: { twoHand: false, mode: 'single', g1: [-25, 9] },
  letter: { twoHand: false, mode: 'single', g1: [0, 6] },
  phone: { twoHand: false, mode: 'single', g1: [-3, 6] },
  file: { twoHand: true, mode: 'cradle', g1: [-32, 0], g2: [32, 0] },
  baby: { twoHand: true, mode: 'cradle', g1: [-1, -1], g2: [23, -1] },
  needle: { twoHand: false, mode: 'single', g1: [11, 7] },
  sweets: { twoHand: false, mode: 'single', g1: [-17, 6] },
  flower: { twoHand: false, mode: 'single', g1: [1, 22] },
  book: { twoHand: true, mode: 'cradle', g1: [-28, 0], g2: [2, 0] },
  glass: { twoHand: false, mode: 'single', g1: [0, 3] },
  claw_plate: { twoHand: true, mode: 'cradle', g1: [-23, 1], g2: [23, 1] },
  floating_roti: { twoHand: false, mode: 'single', g1: [0, -7] },
  tea_cup: { twoHand: false, mode: 'single', g1: [7, -8] },
  tea_pot: { twoHand: true, mode: 'cradle', g1: [-39, -17], g2: [37, -17] },
  clay_cup: { twoHand: false, mode: 'single', g1: [0, -4] },
  porcelain_cup: { twoHand: false, mode: 'single', g1: [7, -8] },
  brass_kettle: { twoHand: false, mode: 'hang', g1: [14, -45] },
  iced_coffee: { twoHand: false, mode: 'single', g1: [0, 3] },
  green_tea: { twoHand: false, mode: 'single', g1: [0, -5] },
  iced_tea: { twoHand: false, mode: 'single', g1: [0, 13] },
  breakfast_tea: { twoHand: false, mode: 'single', g1: [7, -6] },
  tea_leaf: { twoHand: false, mode: 'single', g1: [1, 6] },
  smartphone: { twoHand: false, mode: 'single', g1: [-6, 10] },
  smartphone_charging: { twoHand: false, mode: 'single', g1: [-6, 13] },
  smartphone_call: { twoHand: false, mode: 'single', g1: [-5, 11] },
  smartphone_camera: { twoHand: false, mode: 'single', g1: [-7, 11] },
  smartphone_map: { twoHand: false, mode: 'single', g1: [-3, 11] },
  button_phone: { twoHand: false, mode: 'single', g1: [-4, 10] },
  earbuds: { twoHand: false, mode: 'single', g1: [-6, 6] },
  monitor: { twoHand: true, mode: 'cradle', g1: [-48, -3], g2: [4, -3] },
  headphones: { twoHand: true, mode: 'cradle', g1: [-32, -12], g2: [28, -12] },
  desk_lamp: { twoHand: true, mode: 'cradle', g1: [-22, 6], g2: [44, 6] },
  fountain_pen: { twoHand: false, mode: 'single', g1: [-1, 7] },
  highlighter: { twoHand: false, mode: 'single', g1: [0, 2] },
  diary: { twoHand: true, mode: 'cradle', g1: [-23, 6], g2: [13, 6] },
  medicine_bottle: { twoHand: false, mode: 'single', g1: [-6, 11] },
  capsules: { twoHand: false, mode: 'single', g1: [2, 8] },
  pill_box: { twoHand: false, mode: 'single', g1: [-5, 4] },
  dropper_bottle: { twoHand: false, mode: 'single', g1: [6, 9] },
  syrup_bottle: { twoHand: false, mode: 'single', g1: [3, 12] },
  first_aid_kit: { twoHand: true, mode: 'cradle', g1: [-32, -4], g2: [12, -4] },
  inhaler: { twoHand: false, mode: 'single', g1: [10, 2] },
  blister_pack: { twoHand: false, mode: 'single', g1: [-7, 5] },
  keys: { twoHand: false, mode: 'single', g1: [0, 10] },
  eyeglasses: { twoHand: false, mode: 'single', g1: [0, -6] },
  sunglasses: { twoHand: false, mode: 'single', g1: [0, 8] },
  wristwatch: { twoHand: false, mode: 'single', g1: [0, 11] },
  candle: { twoHand: false, mode: 'single', g1: [-3, 13] },
  water_bottle: { twoHand: false, mode: 'single', g1: [-3, 6] },
  backpack: { twoHand: false, mode: 'hang', g1: [-5, -30] },
  spice_pot: { twoHand: true, mode: 'cradle', g1: [-32, -4], g2: [32, -4] },
  flower_vase: { twoHand: true, mode: 'cradle', g1: [-10, -4], g2: [20, -4] },
  wallet: { twoHand: false, mode: 'single', g1: [-7, 7] },
  sneakers: { twoHand: true, mode: 'cradle', g1: [-33, 4], g2: [35, 4] },
  perfume: { twoHand: false, mode: 'single', g1: [-5, 6] },
  sunrise_card: { twoHand: true, mode: 'cradle', g1: [-32, 9], g2: [26, 9] },
  rain_window: { twoHand: true, mode: 'cradle', g1: [-32, 0], g2: [32, 0] },
  dew_leaf: { twoHand: false, mode: 'single', g1: [-5, 6] },
  night_sky: { twoHand: true, mode: 'cradle', g1: [-18, 0], g2: [14, 0] },
  mango: { twoHand: false, mode: 'single', g1: [3, 9] },
  pizza_slice: { twoHand: false, mode: 'single', g1: [-2, 8] },
  milk_biscuit: { twoHand: false, mode: 'single', g1: [0, 8] },
  roti_tawa: { twoHand: true, mode: 'cradle', g1: [-12, -12], g2: [48, -12] },
  ice_cream: { twoHand: false, mode: 'single', g1: [0, 12] },
  honey_jar: { twoHand: false, mode: 'single', g1: [7, 7] },
  egg_pan: { twoHand: true, mode: 'cradle', g1: [-18, -13], g2: [48, -13] },
  soup_bowl: { twoHand: true, mode: 'cradle', g1: [-32, -11], g2: [32, -11] },
  noodles: { twoHand: true, mode: 'cradle', g1: [-30, -11], g2: [30, -11] },
  pancakes: { twoHand: true, mode: 'cradle', g1: [-16, 3], g2: [12, 3] },
  juice_glass: { twoHand: false, mode: 'single', g1: [0, 4] },
  chocolate_bar: { twoHand: false, mode: 'single', g1: [-1, 8] },
  popcorn: { twoHand: true, mode: 'cradle', g1: [-21, 5], g2: [21, 5] },
  mortar_pestle: { twoHand: true, mode: 'cradle', g1: [-26, -5], g2: [26, -5] },
  coconut_drink: { twoHand: false, mode: 'single', g1: [0, -3] },
  hot_chocolate: { twoHand: false, mode: 'single', g1: [6, -7] },
  kitchen_knife: { twoHand: false, mode: 'single', g1: [-4, 11] },
  spice_jars: { twoHand: true, mode: 'cradle', g1: [-31, -1], g2: [15, -1] },
  suitcase: { twoHand: false, mode: 'hang', g1: [-4, -30] },
  traffic_light: { twoHand: false, mode: 'single', g1: [-4, 12] },
  street_sign: { twoHand: false, mode: 'single', g1: [0, 13] },
  boat_oar: { twoHand: true, mode: 'shaft', g1: [0, -11], g2: [0, 10], restTilt: -10 },
  motorcycle: { twoHand: false, mode: 'single', g1: [0, 0] },
  airplane: { twoHand: false, mode: 'single', g1: [1, -3] },
  train_window: { twoHand: true, mode: 'cradle', g1: [-32, 0], g2: [24, 0] },
  cardboard_box: { twoHand: true, mode: 'cradle', g1: [-26, -3], g2: [26, -3] },
  smartwatch: { twoHand: false, mode: 'single', g1: [-4, 10] },
  keyboard_mouse: { twoHand: true, mode: 'cradle', g1: [-39, 0], g2: [29, 0] },
  invoice: { twoHand: true, mode: 'cradle', g1: [-23, 0], g2: [13, 0] },
  tablet_stylus: { twoHand: false, mode: 'single', g1: [0, 6] },
  desk_calendar: { twoHand: true, mode: 'cradle', g1: [-23, 2], g2: [23, 2] },
  sticky_notes: { twoHand: false, mode: 'single', g1: [-10, 9] },
  potted_plant: { twoHand: true, mode: 'cradle', g1: [-21, -3], g2: [21, -3] },
  headset: { twoHand: true, mode: 'cradle', g1: [-27, -2], g2: [25, -2] },
  coffee_maker: { twoHand: true, mode: 'cradle', g1: [-26, -1], g2: [8, -1] },
  coins: { twoHand: false, mode: 'single', g1: [2, 11] },
  butterfly: { twoHand: false, mode: 'single', g1: [0, -1] },
  water_lily: { twoHand: false, mode: 'single', g1: [0, -1] },
  planet: { twoHand: false, mode: 'single', g1: [19, 2] },
  prism: { twoHand: false, mode: 'single', g1: [0, 5] },
  crystal: { twoHand: false, mode: 'single', g1: [0, 3] },
  robot_hand: { twoHand: false, mode: 'single', g1: [-1, 11] },
  hologram: { twoHand: false, mode: 'single', g1: [0, 4] },
  globe: { twoHand: true, mode: 'cradle', g1: [-25, 6], g2: [15, 6] },
  microscope: { twoHand: true, mode: 'cradle', g1: [-19, 2], g2: [25, 2] },
  lab_flask: { twoHand: false, mode: 'single', g1: [0, 8] },
  cleaning_spray: { twoHand: false, mode: 'single', g1: [0, 12] },
  checklist: { twoHand: true, mode: 'cradle', g1: [-24, 0], g2: [12, 0] },
  paint_palette: { twoHand: false, mode: 'single', g1: [2, 4] },
  guitar: { twoHand: true, mode: 'shaft', g1: [0, -27], g2: [0, 0], restTilt: -10 },
  watering_can: { twoHand: false, mode: 'hang', g1: [-17, -18] },
  water_jug: { twoHand: true, mode: 'cradle', g1: [-24, 2], g2: [34, 2] },
  alarm_clock: { twoHand: false, mode: 'single', g1: [0, -6] },
  trophy: { twoHand: false, mode: 'single', g1: [0, 10] },
  toy_blocks: { twoHand: true, mode: 'cradle', g1: [-25, 1], g2: [11, 1] },
  pc_tower_old: { twoHand: true, mode: 'cradle', g1: [-41, 0], g2: [35, 0] },
  ram_stick: { twoHand: true, mode: 'cradle', g1: [-44, 6], g2: [32, 6] },
  futuristic_pc: { twoHand: true, mode: 'cradle', g1: [-41, 0], g2: [29, 0] },
  graphics_card: { twoHand: true, mode: 'cradle', g1: [-34, 10], g2: [42, 10] },
  old_pc_tower: { twoHand: true, mode: 'cradle', g1: [-40, 0], g2: [36, 0] },
  old_ram_stick: { twoHand: true, mode: 'cradle', g1: [-29, -9], g2: [37, -9] },
  pc_compare: { twoHand: true, mode: 'cradle', g1: [-64, 0], g2: [12, 0] },
  empty_wallet_moth: { twoHand: false, mode: 'single', g1: [0, 2] },
  gta_trio_sunset: { twoHand: true, mode: 'cradle', g1: [-59, 0], g2: [17, 0] },
  gta_gorib_cover: { twoHand: true, mode: 'cradle', g1: [-45, 0], g2: [31, 0] },
  stick_car_monitor: { twoHand: true, mode: 'cradle', g1: [-47, 6], g2: [29, 6] },
  skull: { twoHand: true, mode: 'cradle', g1: [-32, -3], g2: [32, -3] },
  bone: { twoHand: true, mode: 'cradle', g1: [-38, 0], g2: [38, 0] },
  tasbih: { twoHand: false, mode: 'hang', g1: [-1, -12] },
  amulets_tabij: { twoHand: false, mode: 'hang', g1: [-3, -14] },
  blood_stain: { twoHand: true, mode: 'cradle', g1: [-38, 1], g2: [38, 1] },
  broken_mirror: { twoHand: true, mode: 'cradle', g1: [-42, 0], g2: [32, 0] },
  red_cloth_bundle: { twoHand: true, mode: 'cradle', g1: [-38, -8], g2: [38, -8] },
  incense_burner: { twoHand: true, mode: 'cradle', g1: [-25, 11], g2: [25, 11] },
  black_cat: { twoHand: true, mode: 'cradle', g1: [-30, 0], g2: [36, 0] },
  hanging_noose: { twoHand: false, mode: 'hang', g1: [0, -38] },
  spider_web: { twoHand: true, mode: 'cradle', g1: [-36, 3], g2: [40, 3] },
  grave_stone: { twoHand: true, mode: 'cradle', g1: [-35, 0], g2: [35, 0] },
  plough: { twoHand: true, mode: 'shaft', g1: [33, 9], g2: [33, 26], restTilt: -10 },
  sickle: { twoHand: false, mode: 'single', g1: [8, 1] },
  fishing_net: { twoHand: true, mode: 'cradle', g1: [-30, -3], g2: [32, -3] },
  bamboo_basket: { twoHand: true, mode: 'cradle', g1: [-33, 5], g2: [33, 5] },
  winnowing_fan: { twoHand: true, mode: 'cradle', g1: [-31, 7], g2: [31, 7] },
  clay_pitcher: { twoHand: true, mode: 'cradle', g1: [-33, 6], g2: [33, 6] },
  hand_fan: { twoHand: false, mode: 'single', g1: [0, 3] },
  hurricane_lamp_rusty: { twoHand: false, mode: 'hang', g1: [0, -32] },
  firewood_bundle: { twoHand: true, mode: 'cradle', g1: [-32, 1], g2: [34, 1] },
  betel_leaf_box: { twoHand: true, mode: 'cradle', g1: [-32, 9], g2: [32, 9] },
  hookah: { twoHand: true, mode: 'cradle', g1: [-20, -5], g2: [28, -5] },
  bamboo_stick: { twoHand: true, mode: 'shaft', g1: [39, -15], g2: [39, 4], restTilt: -10 },
  sewing_machine: { twoHand: true, mode: 'cradle', g1: [-38, -1], g2: [38, -1] },
  hanging_clothes: { twoHand: false, mode: 'hang', g1: [-5, -18] },
  broom: { twoHand: true, mode: 'shaft', g1: [11, -23], g2: [11, 17], restTilt: -10 },
  bucket_mug: { twoHand: false, mode: 'hang', g1: [12, -26] },
  plate_rice: { twoHand: true, mode: 'cradle', g1: [-36, 2], g2: [36, 2] },
  tea_kettle_tin: { twoHand: false, mode: 'hang', g1: [7, -24] },
  framed_photo: { twoHand: true, mode: 'cradle', g1: [-33, -5], g2: [27, -5] },
  wall_clock_vintage: { twoHand: true, mode: 'cradle', g1: [-31, 0], g2: [31, 0] },
  wooden_box: { twoHand: true, mode: 'cradle', g1: [-35, 5], g2: [35, 5] },
  mosquito_coil: { twoHand: false, mode: 'single', g1: [-2, 7] },
  matchbox: { twoHand: false, mode: 'single', g1: [9, 5] },
  newspaper: { twoHand: true, mode: 'cradle', g1: [-32, 0], g2: [30, 0] },
  crowbar: { twoHand: true, mode: 'shaft', g1: [-2, -11], g2: [-2, 18], restTilt: -10 },
  hammer: { twoHand: false, mode: 'single', g1: [22, -10] },
  axe: { twoHand: true, mode: 'shaft', g1: [26, -23], g2: [26, 9], restTilt: -10 },
  rope_coil: { twoHand: true, mode: 'cradle', g1: [-24, 11], g2: [34, 11] },
  handcuffs: { twoHand: false, mode: 'hang', g1: [-18, -6] },
  cash_bundle: { twoHand: true, mode: 'cradle', g1: [-30, 5], g2: [42, 5] },
  gold_ornaments: { twoHand: true, mode: 'cradle', g1: [-27, 5], g2: [29, 5] },
  locked_padlock: { twoHand: false, mode: 'hang', g1: [0, -25] },
  broken_glass: { twoHand: false, mode: 'single', g1: [1, 7] },
  tin_shard: { twoHand: false, mode: 'single', g1: [9, 7] },
  police_whistle: { twoHand: false, mode: 'hang', g1: [-4, -6] },
  bouquet: { twoHand: true, mode: 'cradle', g1: [-27, -3], g2: [27, -3] },
  sword: { twoHand: false, mode: 'single', g1: [-4, -22] },
  crown: { twoHand: true, mode: 'cradle', g1: [-26, -6], g2: [26, -6] },
  contract: { twoHand: true, mode: 'cradle', g1: [-18, 0], g2: [12, 0] },
  log: { twoHand: true, mode: 'shaft', g1: [13, -16], g2: [13, 5], restTilt: -10 },
  slingshot: { twoHand: false, mode: 'single', g1: [0, 12] },
  spoon: { twoHand: false, mode: 'single', g1: [-6, 4] },
  id_card: { twoHand: false, mode: 'hang', g1: [-3, -34] },
  prawn_bbq: { twoHand: true, mode: 'cradle', g1: [-34, 4], g2: [34, 4], upright: true },
  coke_glass: { twoHand: false, mode: 'single', g1: [0, 4], upright: true },
  french_fries: { twoHand: false, mode: 'single', g1: [0, 4], upright: true },
  order_pad: { twoHand: false, mode: 'single', g1: [-4, 4], upright: true },
  beef_steak: { twoHand: true, mode: 'cradle', g1: [-30, 4], g2: [30, 4], upright: true },
  chicken_pasta: { twoHand: true, mode: 'cradle', g1: [-22, 4], g2: [22, 4], upright: true },
};
/** Scaled grip descriptor in figure-space coordinates for a held prop */
function gripOf(name) {
  const k = HELD_SCALE[name] ?? 1, meta = PROP_GRIP[name];
  if (!meta) return { name, twoHand: false, mode: 'single', scale: k, g1: [0, 0], g2: null };
  const g1 = [meta.g1[0] * k, meta.g1[1] * k];
  const g2 = meta.g2 ? [meta.g2[0] * k, meta.g2[1] * k] : null;
  const sep = g2 ? Math.hypot(g2[0] - g1[0], g2[1] - g1[1]) : 0;
  const axis = g2 ? Math.atan2(g2[1] - g1[1], g2[0] - g1[0]) : 0;
  return { name, twoHand: !!meta.twoHand, mode: meta.mode, scale: k, g1, g2, sep, axis, restTilt: meta.restTilt ?? 0 };
}

function portrait(L2, o, opts = {}) {
  const head = L2.head({ skin: C.skin, R: 30, ...o, __withHairBack: true }, o.R ?? 30, { ...L2.EXPR[opts.expr ?? 'neutral'] });
  let s = rect(-120, -150, 240, 300, opts.deceased ? '#3a2a20' : '#7b4d2f', { sw: 4, rx: 6 }) + rect(-100, -130, 200, 260, '#d9cdb4', { sw: 2.4 });
  s += `<defs><clipPath id="pf${opts.id ?? 'x'}"><rect x="-100" y="-130" width="200" height="260"/></clipPath></defs>` + g(g(head, 'translate(0 -15) scale(2.15)') + rect(-60, 70, 120, 80, o.top ?? '#f4efe3', { sw: 2.4 }), null, { clip: `url(#pf${opts.id ?? 'x'})` });
  if (opts.deceased) { // garland of marigolds draped over the frame
    let d = ''; for (let i = 0; i <= 16; i++) { const t = i / 16, x = -118 + t * 236, y = -150 + Math.sin(t * Math.PI) * 120; d += circ(x, y, 13, i % 2 ? '#f2a33a' : '#f6c94c', { sw: 1.6 }); }
    s += d + circ(0, -24, 15, '#f4efe3', { sw: 1.6 }) + circ(-22, -36, 12, '#f2a33a', { sw: 1.4 }) + circ(22, -36, 12, '#f6c94c', { sw: 1.4 });
  }
  return s;
}
module.exports = { PROPS, held, HELD_SCALE, PROP_GRIP, gripOf, portrait, kanthaPattern, list: Object.keys(PROPS) };
