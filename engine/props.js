// Story props in the same flat style. Every prop is drawn centred at (0,0) unless noted; size ≈ 60-120 units.
// PROPS[name](o) -> svg.  Used by the screenplay director for hand-held props (hold/give) and inserts.
const L = require('./lib');
const S = require('./scenes');
const LT = require('./lighting');
const { C, g, rect, path, circ, ell, line, text, softGlow } = L;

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
  skull: () => g(
    path('M -32 -12 C -34 -44 34 -44 32 -12 C 32 4 22 14 18 20 L 18 32 L -18 32 L -18 20 C -22 14 -32 4 -32 -12 Z', '#e8e0d0', { sw: 2.6 }) +
    circ(-12, -8, 8, '#1b1817', { sw: 1.5 }) + circ(12, -8, 8, '#1b1817', { sw: 1.5 }) +
    path('M 0 2 L -5 12 L 5 12 Z', '#1b1817', { sw: 1.2 }) +
    line(-10, 22, -10, 32, { sw: 1.6 }) + line(0, 22, 0, 32, { sw: 1.6 }) + line(10, 22, 10, 32, { sw: 1.6 })
  ),
  bone: () => g(
    path('M -38 -8 C -46 -16 -52 -6 -44 0 C -52 6 -46 16 -38 8 L 38 8 C 46 16 52 6 44 0 C 52 -6 46 -16 38 -8 Z', '#eae2d3', { sw: 2.4 })
  ),
  tasbih: () => {
    let s = circ(0, 0, 28, 'none', { stroke: '#2b211b', sw: 2 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      s += circ(Math.cos(a) * 28, Math.sin(a) * 28, 4.5, '#1e1918', { sw: 1.4 });
    }
    return g(s + path('M 0 28 L -4 44 L 4 44 Z', '#4a2c2a', { sw: 1.6 }));
  },
  amulets_tabij: () => g(
    path('M -36 -18 Q 0 12 36 -18', 'none', { stroke: '#1a1a1a', sw: 2.5 }) +
    rect(-12, -4, 24, 12, '#8b6f47', { sw: 2.2, rx: 4 }) +
    rect(-5, -4, 10, 12, '#c8a96e', { sw: 1.4 })
  ),
  blood_stain: () => g(
    path('M -34 6 C -42 -14 -14 -28 8 -18 C 30 -24 44 -4 32 14 C 24 28 -18 26 -34 6 Z', '#7a0a0a', { sw: 0, op: 0.9 }) +
    circ(38, 18, 6, '#7a0a0a', { sw: 0, op: 0.85 }) + circ(-38, -12, 4, '#7a0a0a', { sw: 0, op: 0.8 })
  ),
  broken_mirror: () => g(
    rect(-34, -46, 68, 92, '#5a402c', { sw: 3, rx: 4 }) +
    rect(-26, -38, 52, 76, '#b8c8d4', { sw: 2 }) +
    line(-26, -12, 14, 16, { stroke: '#2b211b', sw: 2 }) +
    line(14, 16, 26, -24, { stroke: '#2b211b', sw: 1.8 }) +
    line(14, 16, -6, 38, { stroke: '#2b211b', sw: 1.8 })
  ),
  red_cloth_bundle: () => g(
    path('M -36 22 C -40 -10 -16 -22 0 -18 C 16 -22 40 -10 36 22 Z', '#8f1d1d', { sw: 2.6 }) +
    path('M -10 -18 L -18 -34 L 0 -26 L 18 -34 L 10 -18 Z', '#a82424', { sw: 2.2 }) +
    rect(-12, -20, 24, 6, '#d9b44a', { sw: 1.6, rx: 2 })
  ),
  incense_burner: () => g(
    path('M -24 6 L 24 6 L 16 26 L -16 26 Z', '#6b4b32', { sw: 2.4 }) +
    rect(-10, 26, 20, 10, '#4a3322', { sw: 2 }) +
    path('M -6 4 Q -14 -16 -4 -34', 'none', { stroke: '#cfcfcf', sw: 2.4, op: 0.7 }) +
    path('M 6 4 Q 14 -14 4 -32', 'none', { stroke: '#cfcfcf', sw: 2, op: 0.6 })
  ),
  black_cat: () => g(
    ell(0, 14, 24, 16, '#141418', { sw: 2.2 }) +
    circ(-14, -8, 14, '#141418', { sw: 2.2 }) +
    path('M -24 -16 L -20 -32 L -10 -20 Z', '#141418', { sw: 2 }) +
    path('M -8 -20 L -2 -32 L 0 -16 Z', '#141418', { sw: 2 }) +
    circ(-19, -9, 2.5, '#f2d03b', { sw: 0 }) + circ(-9, -9, 2.5, '#f2d03b', { sw: 0 }) +
    path('M 22 14 Q 42 4 36 -14', 'none', { stroke: '#141418', sw: 5 })
  ),
  hanging_noose: () => g(
    line(0, -56, 0, -4, { stroke: '#9c7a4c', sw: 5 }) +
    ell(0, 16, 16, 22, 'none', { stroke: '#9c7a4c', sw: 5 }) +
    rect(-5, -8, 10, 12, '#7d5e36', { sw: 1.6, rx: 2 })
  ),
  spider_web: () => g(
    line(-40, -40, 40, 40, { stroke: '#d8d8d8', sw: 1.4 }) +
    line(40, -40, -40, 40, { stroke: '#d8d8d8', sw: 1.4 }) +
    line(0, -48, 0, 48, { stroke: '#d8d8d8', sw: 1.4 }) +
    line(-48, 0, 48, 0, { stroke: '#d8d8d8', sw: 1.4 }) +
    circ(0, 0, 16, 'none', { stroke: '#d8d8d8', sw: 1.2 }) +
    circ(0, 0, 32, 'none', { stroke: '#d8d8d8', sw: 1.2 })
  ),
  grave_stone: () => g(
    path('M -28 32 L -28 -18 C -28 -42 28 -42 28 -18 L 28 32 Z', '#8a8984', { sw: 2.6 }) +
    rect(-36, 30, 72, 12, '#696864', { sw: 2.4, rx: 2 }) +
    line(-14, -10, 14, -10, { stroke: '#555450', sw: 2 }) +
    line(-10, 2, 10, 2, { stroke: '#555450', sw: 2 })
  ),

  // --- Village & Rural Life (12) ---
  plough: () => g(
    line(-42, 18, 42, -14, { stroke: '#7a5230', sw: 5 }) +
    path('M -10 8 L -22 32 L 4 24 Z', '#5c5e61', { sw: 2.2 }) +
    line(22, -6, 32, -28, { stroke: '#7a5230', sw: 4 })
  ),
  sickle: () => g(
    path('M -18 28 L -4 8', 'none', { stroke: '#7a4b2a', sw: 6 }) +
    path('M -4 8 C -16 -24 26 -34 32 -6 C 18 -18 -2 -10 -4 8 Z', '#b8bec4', { sw: 2.2 })
  ),
  fishing_net: () => g(
    path('M -32 28 L 0 -32 L 32 28 Q 0 38 -32 28 Z', '#c9b79c', { sw: 2.2, op: 0.85 }) +
    line(-16, 0, 16, 0, { stroke: '#8c7a60', sw: 1.2 }) +
    line(-24, 14, 24, 14, { stroke: '#8c7a60', sw: 1.2 })
  ),
  bamboo_basket: () => g(
    path('M -36 -14 L 36 -14 L 24 24 L -24 24 Z', '#c79c5e', { sw: 2.4 }) +
    ell(0, -14, 36, 8, '#dfc08d', { sw: 2.2 }) +
    line(-28, 4, 28, 4, { stroke: '#96703b', sw: 1.6 })
  ),
  winnowing_fan: () => g(
    path('M -32 -20 L 32 -20 L 26 24 Q 0 32 -26 24 Z', '#d4ad72', { sw: 2.4 }) +
    line(-20, -18, -16, 24, { stroke: '#a37e47', sw: 1.4 }) +
    line(0, -18, 0, 26, { stroke: '#a37e47', sw: 1.4 }) +
    line(20, -18, 16, 24, { stroke: '#a37e47', sw: 1.4 })
  ),
  clay_pitcher: () => g(
    ell(0, 10, 28, 26, '#a65738', { sw: 2.6 }) +
    rect(-12, -24, 24, 12, '#a65738', { sw: 2.4 }) +
    ell(0, -24, 16, 5, '#7a3c24', { sw: 2 })
  ),
  hand_fan: () => g(
    line(0, 14, 0, 42, { stroke: '#8c6239', sw: 4 }) +
    path('M 0 -32 C 28 -32 34 4 0 18 C -34 4 -28 -32 0 -32 Z', '#d9b578', { sw: 2.4 })
  ),
  hurricane_lamp_rusty: () => g(
    rect(-20, 18, 40, 16, '#5c4338', { sw: 2.4, rx: 4 }) +
    ell(0, 0, 14, 18, '#d9c59a', { sw: 2, op: 0.7 }) +
    path('M -18 18 L -18 -24 Q 0 -38 18 -24 L 18 18', 'none', { stroke: '#5c4338', sw: 2.4 })
  ),
  firewood_bundle: () => g(
    rect(-36, -12, 72, 12, '#7d5432', { sw: 2, rx: 4 }) +
    rect(-32, 0, 68, 12, '#694426', { sw: 2, rx: 4 }) +
    rect(-34, 12, 70, 12, '#8a5e39', { sw: 2, rx: 4 }) +
    rect(-6, -14, 12, 40, '#c4a46c', { sw: 1.8 })
  ),
  betel_leaf_box: () => g(
    ell(0, 8, 34, 18, '#b58d3d', { sw: 2.4 }) +
    ell(0, 0, 34, 14, '#cfa853', { sw: 2.2 }) +
    circ(-10, -2, 6, '#3d7a36', { sw: 1.4 }) + circ(8, -2, 6, '#3d7a36', { sw: 1.4 })
  ),
  hookah: () => g(
    path('M -18 32 L 18 32 L 10 4 L -10 4 Z', '#7a5230', { sw: 2.4 }) +
    line(0, 4, 0, -26, { stroke: '#5c3c22', sw: 4 }) +
    rect(-8, -34, 16, 10, '#8f4b32', { sw: 2 }) +
    path('M 6 -6 Q 32 -14 36 10', 'none', { stroke: '#4a3220', sw: 3 })
  ),
  bamboo_stick: () => g(
    line(-40, 28, 40, -28, { stroke: '#9c8a47', sw: 6 }) +
    line(-14, 10, -10, 14, { stroke: '#695c2d', sw: 2 }) +
    line(14, -10, 18, -6, { stroke: '#695c2d', sw: 2 })
  ),

  // --- Family & Domestic (12) ---
  sewing_machine: () => g(
    rect(-38, 18, 76, 14, '#6e472b', { sw: 2.4, rx: 3 }) +
    path('M 28 18 L 28 -18 L -22 -18 L -22 4', 'none', { stroke: '#1e2226', sw: 12 }) +
    line(-22, 4, -22, 16, { stroke: '#b8bec4', sw: 2.4 }) +
    circ(30, -10, 10, '#363b40', { sw: 2 })
  ),
  hanging_clothes: () => g(
    line(-46, -24, 46, -24, { stroke: '#4a3a2c', sw: 2 }) +
    rect(-32, -24, 24, 38, '#5c8ab5', { sw: 2, rx: 2 }) +
    rect(8, -24, 26, 44, '#c7697a', { sw: 2, rx: 2 })
  ),
  broom: () => g(
    line(0, -40, 0, 2, { stroke: '#8c6239', sw: 5 }) +
    path('M -6 2 L 6 2 L 18 38 L -18 38 Z', '#d4b26a', { sw: 2.2 })
  ),
  bucket_mug: () => g(
    path('M -24 -12 L 24 -12 L 18 30 L -18 30 Z', '#3e78a8', { sw: 2.4 }) +
    rect(26, 8, 16, 20, '#d9534f', { sw: 2, rx: 2 })
  ),
  plate_rice: () => g(
    ell(0, 6, 38, 16, '#e6e8eb', { sw: 2.4 }) +
    path('M -24 4 Q 0 -18 24 4 Z', '#f7f7f2', { sw: 1.8 }) +
    circ(12, 6, 7, '#c44d29', { sw: 1.4 })
  ),
  tea_kettle_tin: () => g(
    ell(0, 8, 24, 20, '#9aa1a8', { sw: 2.4 }) +
    path('M 22 4 L 38 -8', 'none', { stroke: '#9aa1a8', sw: 5 }) +
    path('M -18 -6 Q 0 -28 18 -6', 'none', { stroke: '#333', sw: 3 })
  ),
  framed_photo: () => g(
    rect(-28, -36, 56, 72, '#5c3c24', { sw: 3, rx: 3 }) +
    rect(-20, -28, 40, 56, '#d9ceb8', { sw: 1.8 }) +
    circ(0, -6, 10, '#7a6f62', { sw: 1.6 }) +
    path('M -14 24 C -14 10 14 10 14 24 Z', '#5c5349', { sw: 1.6 })
  ),
  wall_clock_vintage: () => g(
    circ(0, 0, 32, '#694426', { sw: 3 }) +
    circ(0, 0, 24, '#f2ead8', { sw: 2 }) +
    line(0, 0, 0, -14, { stroke: '#1b1817', sw: 2.4 }) +
    line(0, 0, 12, 4, { stroke: '#1b1817', sw: 2 })
  ),
  wooden_box: () => g(
    rect(-36, -16, 72, 44, '#6e472b', { sw: 2.6, rx: 3 }) +
    line(-36, -4, 36, -4, { stroke: '#3b2414', sw: 2.4 }) +
    rect(-6, -10, 12, 12, '#c8a96e', { sw: 1.8 })
  ),
  mosquito_coil: () => g(
    circ(0, 4, 24, 'none', { stroke: '#3e5c3a', sw: 3.5 }) +
    circ(0, 4, 14, 'none', { stroke: '#3e5c3a', sw: 3.5 }) +
    circ(24, 4, 3, '#e85d22', { sw: 0 })
  ),
  matchbox: () => g(
    rect(-24, -14, 48, 28, '#d9a441', { sw: 2.2, rx: 2 }) +
    rect(-16, -8, 32, 16, '#8f2424', { sw: 1.4 }) +
    line(26, 6, 44, -10, { stroke: '#d4b483', sw: 2.4 }) +
    circ(44, -10, 3.5, '#8f2424', { sw: 0 })
  ),
  newspaper: () => g(
    rect(-32, -24, 64, 48, '#e3dfd3', { sw: 2.2, rx: 2 }) +
    rect(-24, -16, 22, 16, '#8a857b', { sw: 1.2 }) +
    line(4, -14, 24, -14, { stroke: '#4a4742', sw: 2 }) +
    line(4, -6, 24, -6, { stroke: '#4a4742', sw: 2 }) +
    line(-24, 8, 24, 8, { stroke: '#4a4742', sw: 2 }) +
    line(-24, 16, 18, 16, { stroke: '#4a4742', sw: 2 })
  ),

  // --- Thriller, Crime & Action (12) ---
  crowbar: () => g(
    line(-36, 28, 28, -24, { stroke: '#4b5054', sw: 6 }) +
    path('M 28 -24 C 36 -32 44 -22 36 -14', 'none', { stroke: '#4b5054', sw: 5 })
  ),
  hammer: () => g(
    line(-24, 32, 12, -16, { stroke: '#7a5230', sw: 6 }) +
    rect(-4, -28, 36, 16, '#5c6066', { sw: 2.4, rx: 2 })
  ),
  axe: () => g(
    line(-26, 34, 16, -24, { stroke: '#7a5230', sw: 6 }) +
    path('M 8 -28 L 34 -34 L 28 -6 L 6 -12 Z', '#9aa1a8', { sw: 2.4 })
  ),
  rope_coil: () => g(
    ell(0, 12, 28, 12, 'none', { stroke: '#b5925b', sw: 5 }) +
    ell(0, 4, 26, 11, 'none', { stroke: '#a3804b', sw: 5 }) +
    ell(0, -4, 24, 10, 'none', { stroke: '#b5925b', sw: 5 })
  ),
  handcuffs: () => g(
    circ(-20, 4, 14, 'none', { stroke: '#7f868c', sw: 4.5 }) +
    circ(20, 4, 14, 'none', { stroke: '#7f868c', sw: 4.5 }) +
    line(-6, 4, 6, 4, { stroke: '#7f868c', sw: 3.5 })
  ),
  magnifying_glass: () => g(
    line(12, 12, 36, 36, { stroke: '#5c3c24', sw: 6 }) +
    circ(-6, -6, 22, '#cfe4f0', { stroke: '#4a4e54', sw: 4, op: 0.75 })
  ),
  cash_bundle: () => g(
    rect(-32, -14, 64, 28, '#538a4e', { sw: 2.2, rx: 2 }) +
    rect(-8, -14, 16, 28, '#e8dfc5', { sw: 1.6 })
  ),
  gold_ornaments: () => g(
    path('M -24 -12 Q 0 28 24 -12', 'none', { stroke: '#e6b835', sw: 5 }) +
    circ(0, 14, 6, '#d9483b', { sw: 1.4 })
  ),
  locked_padlock: () => g(
    path('M -14 -8 L -14 -24 C -14 -38 14 -38 14 -24 L 14 -8', 'none', { stroke: '#7f868c', sw: 5 }) +
    rect(-22, -8, 44, 34, '#c89d3c', { sw: 2.4, rx: 4 }) +
    circ(0, 8, 4, '#2b211b', { sw: 0 })
  ),
  broken_glass: () => g(
    path('M -24 18 L -8 -24 L 14 -6 Z', '#b8d8e8', { sw: 2, op: 0.85 }) +
    path('M 4 22 L 26 -14 L 34 16 Z', '#a2c8db', { sw: 2, op: 0.85 })
  ),
  tin_shard: () => g(
    path('M -32 16 L -12 -24 L 36 -8 L 12 22 Z', '#6b7278', { sw: 2.4 }) +
    path('M 12 22 L 36 -8 L 28 10 Z', '#8a1414', { sw: 0, op: 0.85 })
  ),
  police_whistle: () => g(
    ell(-6, 4, 18, 14, '#8c949c', { sw: 2.4 }) +
    rect(8, -6, 22, 10, '#8c949c', { sw: 2.2 }) +
    circ(-24, 4, 5, 'none', { stroke: '#555', sw: 2 })
  ),
};
/** framed portrait of a character head; deceased:true adds a flower garland and dark frame */
// Props are drawn at icon size (for inserts). In a character's hand they need human scale: adult = 261 units ≈ 160 cm,
// slightly enlarged so they stay readable. Anything not listed keeps its drawn size.
const HELD_SCALE = {tea_cup: 0.48, porcelain_cup: 0.48, clay_cup: 0.51, green_tea: 0.5, hot_chocolate: 0.51, iced_coffee: 0.53, iced_tea: 0.64, juice_glass: 0.59, milk_biscuit: 0.72, soup_bowl: 0.57, noodles: 0.57, money: 0.64, invoice: 0.68, flower: 0.85, popcorn: 0.72, headphones: 0.55, headset: 0.62, checklist: 0.64, smartphone: 0.43, smartphone_charging: 0.36, smartphone_call: 0.41, smartphone_camera: 0.41, smartphone_map: 0.41, pill_box: 0.41, button_phone: 0.43, sunglasses: 0.45, eyeglasses: 0.39, alarm_clock: 0.63, phone: 0.69, coins: 0.64, fountain_pen: 0.51, blister_pack: 0.6, wristwatch: 0.27, smartwatch: 0.3, inhaler: 0.38, dropper_bottle: 0.42, capsules: 0.39, keys: 0.52, earbuds: 0.5, perfume: 0.39, medicine_bottle: 0.47, highlighter: 0.4, mango: 0.47, glass: 0.64, crystal: 0.5, syrup_bottle: 0.52, wallet: 0.48, chocolate_bar: 0.5, butterfly: 0.52, needle: 0.47, sticky_notes: 0.59, book: 0.7, diary: 0.53, notebook: 0.62, water_bottle: 0.57, ice_cream: 0.49, pizza_slice: 0.7, candle: 0.43, coconut_drink: 0.57, honey_jar: 0.58, letter: 0.62, cleaning_spray: 0.72, water_jug: 0.64, open_book: 0.65, kids_book: 0.67, magic_book: 0.7, book_stack: 0.74, plate: 0.67, tea_pot: 0.55, brass_kettle: 0.61, pot: 0.77, biryani_pot: 0.63, breakfast_tea: 0.57, lantern: 0.65, fruit_basket: 0.91, egg_pan: 0.67, roti_tawa: 0.65, watermelon: 0.86, samosa_plate: 0.67, sweets: 0.7, cake: 0.67, pancakes: 0.74, file: 0.86, tablet_stylus: 0.78, kitchen_knife: 0.78, gift_box: 0.88, trophy: 0.92, magic_lantern: 0.82, globe: 0.81, roti_plate: 0.67, laptop: 0.62, laptop_code: 0.62, laptop_closed: 0.62, kantha_folded: 0.75, kantha: 0.73, mortar_pestle: 0.87, lab_flask: 0.81, potted_plant: 0.68, flower_vase: 0.68, paint_palette: 0.81, spade: 1.15};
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
