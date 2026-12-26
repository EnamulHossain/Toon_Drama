// =====================================================================================
//  PROFILE — the head seen exactly from the side: one eye, nose, lips, chin, ear, and every
//  hair style / head cover / beard of the engine drawn for that view.
//  Drawn at the design size (R = 56) facing RIGHT; lib.js mirrors and scales it.
//  The mouth is numeric, so it opens, closes and changes mood without jumps.
// =====================================================================================
module.exports = ({ path, circ, ell, line, rect, g, uid, r, clamp, mixHex, celShape, resolveLight, motionWave, C }) => {
  const mix = (a, b, u) => a + (b - a) * u;
  // mouth: [how far open 0..1.3, corner x, corner y, lips pushed forward]
  const MOUTH = {
    line: [0, 38, 36, 0], smile: [0, 33, 30.5, 0], frown: [0, 35, 41, 0.5], tight: [0, 36, 36.5, -1], wavy: [0, 35, 38, 0], smirk: [0, 33, 32, 0],
    mid: [0.34, 38, 35, 0], u: [0.22, 41, 36, 2.5], fv: [0.12, 37, 35.5, 0.5], dent: [0.3, 38, 35, 0], wide: [0.3, 32.5, 34.6, -1], o: [0.5, 43, 37, 3], open: [0.78, 35, 35, 0], laugh: [1.0, 30, 29, -0.5], jaw_drop: [1.05, 38, 38, 0], wavy_open: [0.42, 35, 40, 0], cry: [0.52, 34, 41, 0], possessed_grin: [0.38, 30, 33, -1],
  };
  const mouthOf = (ex) => {
    const b = MOUTH[ex.mouth] ?? MOUTH.line, a = MOUTH[ex.mouthFrom];
    return a && ex.mouthW < 1 ? b.map((v, i) => mix(a[i], v, ex.mouthW)) : b;
  };
  /** outline of the face; op = jaw opening, out = lips forward, young = softer nose and chin */
  const outline = (op, out, young) => {
    const j = op * 7, n = young ? -3.5 : 0, ch = young ? -2 : 0;
    return `M -6 -58 C 22 -61 43 -46 45.5 -23 C 46.5 -13 45.5 -8 44 -3 C 46 3 ${r(52 + n)} 10 ${r(57.5 + n)} 16.5 Q ${r(60.5 + n)} 22.5 ${r(53.5 + n * 0.6)} 25 Q 48 25.6 47.2 28.4 Q ${r(51.6 + out)} 30.4 ${r(50.2 + out)} 34 L ${r(46.6 + out * 0.6)} 35.6 ` +
      `L ${r(45.4 + out * 0.6 - op * 1.5)} ${r(36.2 + j)} Q ${r(50.4 + out - op * 2)} ${r(37.6 + j)} ${r(47.6 + out * 0.5 - op * 2)} ${r(41.8 + j)} Q ${r(44.4 - op * 2)} ${r(43.6 + j)} ${r(45.4 + ch - op * 2)} ${r(47 + j)} C ${r(46 + ch - op * 2)} ${r(55 + j)} ${r(37 - op)} ${r(59.5 + j)} ${r(27 - op)} ${r(57.5 + j)} ` +
      `C 12 ${r(54 + j * 0.8)} 0 ${r(46 + j * 0.4)} -9 34 L -32 34 C -50 24 -57.5 2 -55 -18 C -52 -44 -32 -57 -6 -58 Z`;
  };

  function eye(o, ex, look, lookY) {
    const es = (ex.eye ?? 1) * (o.eyeSize ?? 1), cy = o.eyeY ?? 2, X = (v) => r(32 + (v - 32) * es), Y = (v) => r(cy + v * es);
    if (ex.eyeStyle === 'happy_arc') return path(`M 23 ${cy + 4} Q 32 ${cy - 10} 41 ${cy + 3}`, 'none', { sw: 3.1 });
    if (ex.eyeStyle === 'calm_arc') return path(`M 23 ${cy - 1} Q 32 ${cy + 8} 41 ${cy - 1}`, 'none', { sw: 2.5 });
    if (ex.eyeStyle === 'heart') return path(`M 33 ${cy + 8} C 23 ${cy - 1} 25 ${cy - 12} 33 ${cy - 4} C 40 ${cy - 12} 43 ${cy - 1} 33 ${cy + 8} Z`, '#e03a5a', { sw: 1.7 });
    if (ex.eyeStyle === 'white_rolled') {
      const shp = `M ${X(40.5)} ${Y(-8)} Q ${X(43.8)} ${Y(1)} ${X(39)} ${Y(8.6)} Q ${X(28)} ${Y(9.2)} ${X(22)} ${Y(1.5)} Q ${X(29)} ${Y(-8.8)} ${X(40.5)} ${Y(-8)} Z`;
      const wp = uid('pwe');
      return ell(33, cy + 3, 12 * es, 10 * es, '#2d262b', { stroke: 'none', op: 0.32 }) +
        `<clipPath id="${wp}"><path d="${shp}"/></clipPath>` +
        path(shp, '#eef3f0', { stroke: 'none' }) +
        g(ell(34, cy - 6.5 * es, 3.2 * es, 3.6 * es, '#b9c4c0', { stroke: 'none', op: 0.5 }), null, { clip: `url(#${wp})` }) +
        path(shp, 'none', { sw: 1.8 });
    }
    const lid = Math.max(0, ex.lid * (o.lidMul ?? 1) + (o.lidAdd ?? 0));
    const lash = o.lashes && o.gender !== 'male' && !['child', 'baby', 'toddler'].includes(o.age);
    if (lid >= 0.9) return path(`M 23 ${cy + 2} Q 33 ${cy + 8.5} 41 ${cy + 3}`, 'none', { sw: 2.4 }) + (lash ? path(`M 40 ${cy + 4} l 5 2.5 M 36 ${cy + 6} l 4 4`, 'none', { sw: 1.8 }) : '');
    const shape = `M ${X(40.5)} ${Y(-8)} Q ${X(43.8)} ${Y(1)} ${X(39)} ${Y(8.6)} Q ${X(28)} ${Y(9.2)} ${X(22)} ${Y(1.5)} Q ${X(29)} ${Y(-8.8)} ${X(40.5)} ${Y(-8)} Z`;
    const a = uid('pe'), b = uid('pl'), ly = cy + (-9 + 18 * lid) * es, tilt = lid > 0.02 ? clamp((ex.brow[0] ?? 0) / 6, -1, 1) * 2.4 : 0;
    let s = `<clipPath id="${a}"><path d="${shape}"/></clipPath><clipPath id="${b}"><path d="M 14 ${r(ly + tilt)} L 50 ${r(ly - tilt)} L 50 ${cy + 16} L 14 ${cy + 16} Z"/></clipPath>`;
    const px = 37.4 + clamp(look, -1, 1) * 2.4, py = cy + 1 + lookY * 3;
    const upperShade = ell(33, cy - 6 * es, 12 * es, 5 * es, '#6a5b73', { stroke: 'none', op: 0.14 });
    const upperArc = path(`M ${X(22.5)} ${Y(0.5)} Q ${X(30)} ${Y(-9.6)} ${X(41)} ${Y(-7.6)}`, 'none', { sw: 2.75 });
    const ball = path(shape, '#fbf8f1', { stroke: 'none' }) + g(upperShade + ell(px, py, 3.6 * es, 5.1 * es, C.ink, { stroke: 'none' }) + circ(px + 0.85, py - 1.85, 1.3, '#fff', { stroke: 'none' }), null, { clip: `url(#${a})` }) + path(shape, 'none', { sw: 1.45 }) + upperArc;
    s += lid > 0.02 ? g(ball, null, { clip: `url(#${b})` }) + g(line(16, ly + tilt, 48, ly - tilt, { sw: 3.4 }), null, { clip: `url(#${a})` }) : ball;
    if (lash) { const y = Math.max(ly, cy - 8 * es); s += path(`M ${X(40.5)} ${r(y - tilt * 0.6)} l 5.5 -3 M ${X(37.5)} ${r(y - tilt * 0.4 - 0.5)} l 4 -5`, 'none', { sw: 1.85 }); }
    return s;
  }

  function beard(o, j) {
    const L = resolveLight(o);
    if (o.beard === 'grey') {
      const d = `M -8 -2 C -10 18 -14 34 -8 46 C -2 70 22 ${r(92 + j)} 38 ${r(90 + j)} C 50 ${r(80 + j)} 54 60 49 ${r(44 + j)} Q 44 ${r(44 + j)} 43 ${r(40 + j)} L 37 ${r(38 + j)} Q 24 26 46 28 L 47 25 Q 26 18 14 22 C 6 18 2 8 2 -2 Z`;
      return celShape(d, C.grey, { sw: 3.1, light: L, shDepth: 9, rimW: 2.6, inner: path(`M 10 56 Q 18 72 28 ${r(78 + j)} M 24 52 Q 30 66 38 ${r(72 + j)}`, 'none', { stroke: C.greyDark, sw: 1.25 }) });
    }
    const e = (o.beardLen ?? 24) - 6;
    const d = `M -8 -6 C -10 18 -14 32 -9 42 C 2 ${56 + e * 0.6} 18 ${r(62 + e + j)} 32 ${r(61 + e + j)} C 46 ${r(60 + e * 0.8 + j)} 49 ${r(52 + j)} 47.5 ${r(43 + j)} L 41 ${r(42 + j)} Q 28 38 28 26 Q 36 27 46.5 29 L 47 25.6 Q 30 20 16 24 C 6 22 1 8 1 -6 Z`;
    return celShape(d, C.hair, { sw: 3.1, light: L, shDepth: 9, rimW: 2.6, rimMul: 0.72 });
  }
  const mustache = (o) => {
    if (o.mustache === 'handlebar') return path('M 51 27 Q 40 22 30 29 Q 24 33 21 26 Q 20 38 32 36 Q 42 35 50 32 Z', C.hair, { sw: 1.4 });
    if (o.mustache) return path('M 50.5 27.4 Q 42 23 31 33 Q 42 33 49.5 31.6 Z', o.mustache === 'grey' ? C.grey : C.hair, { sw: 1.55 });
    return '';
  };

  const WOMEN = ['long', 'bob', 'bun', 'lowbun', 'ponytail', 'braid', 'wavy', 'halfup'], COVER = ['hijab', 'hijabOld', 'keffiyeh'];
  /** hair that hangs behind the shoulders. mw = motionWave (sideways swing at mid/tip) */
  function back(o, sw, sway, mw) {
    if (COVER.includes(o.headwear)) return '';
    const L = resolveLight(o);
    const h = o.hair, hc = o.hairColor ?? C.hair, R = 56;
    const mid = mw ? mw.mid : sw * 0.5, tip = mw ? mw.tip : sw;
    const hSheen = mixHex(typeof hc === 'string' && hc.startsWith('#') ? hc : C.hair, '#ffffff', 0.22);
    if (h === 'long' || h === 'halfup' || h === 'wavy') {
      const Lh = R * (h === 'wavy' ? 0.92 : (o.hairLen ?? 1.75));
      const d = `M 6 -48 C -50 -70 -72 -24 -66 20 C -64 ${r(Lh * 0.6)} ${r(-68 + mid * 0.75)} ${r(Lh * 0.8)} ${r(-64 + tip)} ${r(Lh)} Q ${r(-52 + tip)} ${r(Lh + 12)} ${r(-38 + tip)} ${r(Lh + 2)} Q ${r(-24 + tip)} ${r(Lh + 8)} ${r(-14 + tip * 0.9)} ${r(Lh - 6)} C ${r(-10 + mid * 0.4)} ${r(Lh * 0.6)} -6 40 -4 16 Z`;
      const str = path(`M -46 10 Q ${r(-50 + mid * 0.5)} ${r(Lh * 0.5)} ${r(-46 + tip * 0.82)} ${r(Lh - 6)} M -28 20 Q ${r(-30 + mid * 0.5)} ${r(Lh * 0.6)} ${r(-28 + tip * 0.82)} ${r(Lh - 8)}`, 'none', { stroke: hSheen, sw: 1.35, op: 0.36 });
      return celShape(d, hc, { sw: 3.55, light: L, shDepth: 11, rimW: 3.0, rimMul: 0.76, inner: str });
    }
    if (h === 'ponytail') {
      const d = `M -44 -40 C -78 -52 ${r(-88 + mid * 0.75)} 0 ${r(-72 + tip * 1.1)} 52 C ${r(-62 + tip * 0.95)} 58 ${r(-58 + mid * 0.6)} 20 -48 -18 Z`;
      return celShape(d, hc, { sw: 3.4, light: L, shDepth: 9, rimW: 2.8, rimMul: 0.76 }) + circ(-51, -30, 7, o.ribbon ?? '#d0342c', { sw: 1.85 });
    }
    if (h === 'braid') {
      let s = '';
      for (let i = 0; i < 7; i++) {
        const u = i / 6;
        s += ell(-52 - u * 4 + mid * u * 0.5 + tip * u * u * 1.15, 22 + i * 15, 11 - i * 0.7, 10.5, hc, { sw: 2.5 });
      }
      const x = -56 + mid * 0.5 + tip * 1.15;
      return s + path(`M ${r(x - 5)} 118 L ${r(x + 5)} 118 L ${r(x + 7 + sway)} 136 L ${r(x - 7 + sway)} 136 Z`, o.ribbon ?? '#c9352b', { sw: 1.8 });
    }
    return '';
  }
  function hairOver(o, sw, mw) {
    const h = o.hair, hw = o.headwear, hc = o.hairColor ?? C.hair; let s = '';
    if (COVER.includes(hw)) return '';
    const L = resolveLight(o);
    const mid = mw ? mw.mid : sw * 0.5, tip = mw ? mw.tip : sw;
    const hSheen = mixHex(typeof hc === 'string' && hc.startsWith('#') ? hc : C.hair, '#ffffff', 0.28);
    const sheen = () => o.noRim ? '' : path('M -22 -46 Q 4 -54 26 -42', 'none', { stroke: hSheen, sw: 4.0, op: (L?.specOp ?? 0.2) * 1.2 });
    const hCel = (d, extra = '') => celShape(d, hc, { sw: 3.7, light: L, shDepth: 9, rimW: 3.0, rimMul: 0.72, inner: sheen() + extra });
    if (['short', 'sidePart', 'flat', 'pigtails', 'tuft', 'messy'].includes(h)) {
      const v = h === 'short' ? 1 : (o.volume ?? 1.08), top = r(-60 * v), q = h === 'sidePart' ? -24 : -30;
      if (h === 'pigtails') s += celShape(`M -30 -8 C ${r(-74 + mid * 0.5)} -18 ${r(-78 + tip)} 30 ${r(-58 + tip)} 42 C ${r(-44 + mid * 0.55)} 30 -34 16 -26 4 Z`, hc, { sw: 3.4, light: L, shDepth: 8, rimW: 2.6, rimMul: 0.72 });
      s += hCel(`M 44 ${q} C 48 -50 ${h === 'sidePart' ? 34 : 24} ${r(top - 3)} -8 ${top} C -44 ${r(top + 2)} -62 -36 -59 0 C -57 17 -50 28 -38 33 L -27 24 C -27 12 -26 2 -20 -8 L -4 -8 L 0 8 L 7 4 C 6 -10 12 -22 24 -27 C 32 -29 38 -28 44 ${q} Z`, h === 'sidePart' ? path('M 40 -34 Q 14 -48 -22 -44', 'none', { stroke: hSheen, sw: 1.3, op: 0.42 }) : '');
      if (h === 'pigtails') s += ell(-30, -8, 7, 9, o.ribbon ?? '#d0342c', { sw: 1.85 });
    }
    if (o.topknot && !o.headwear) s += celShape('M -29 -66 A 17 17 0 1 0 5 -66 A 17 17 0 1 0 -29 -66 Z', hc, { sw: 3.4, light: L, shDepth: 7, rimW: 2.6, rimMul: 0.72 });
    if (WOMEN.includes(h)) {
      const fr = o.fringe ?? (h === 'bob');
      if (h === 'bun') s += celShape('M -53 -62 A 19 19 0 1 0 -15 -62 A 19 19 0 1 0 -53 -62 Z', hc, { sw: 3.4, light: L, shDepth: 8, rimW: 2.6, rimMul: 0.72 });
      if (h === 'halfup') s += celShape('M -49 -56 A 15 15 0 1 0 -19 -56 A 15 15 0 1 0 -49 -56 Z', hc, { sw: 3.2, light: L, shDepth: 7, rimW: 2.5, rimMul: 0.72 });
      if (h === 'lowbun') s += celShape('M -77 4 A 17 16 0 1 0 -43 4 A 17 16 0 1 0 -77 4 Z', hc, { sw: 3.4, light: L, shDepth: 8, rimW: 2.6, rimMul: 0.72, inner: path('M -68 -4 Q -58 2 -54 14', 'none', { stroke: hSheen, sw: 1.25, op: 0.42 }) });
      const end = h === 'bob' ? `C -64 22 -62 36 -50 38 Q -30 42 -8 36 C -2 20 0 4 ` : `C -60 16 -54 28 -44 32 C -30 30 -18 24 -12 16 C -8 6 -2 -4 `;
      s += hCel(`M 43 -29 C 42 -56 16 -66 -8 -65 C -46 -63 -64 -34 -60 2 ${end}${fr ? '6 -14 C 16 -22 32 -20 43 -29 Z' : '8 -12 C 18 -22 32 -26 43 -29 Z'}`, path('M 30 -36 Q 2 -42 -24 -14 M 22 -48 Q -14 -54 -44 -22', 'none', { stroke: hSheen, sw: 1.3, op: 0.34 }));
    }
    if (h === 'curly') {
      s += path('M 42 -30 C 40 -58 10 -64 -10 -62 C -46 -60 -60 -30 -56 6 L -38 30 L -26 18 L -20 -8 L -2 -8 L 4 4 C 8 -18 24 -28 42 -30 Z', hc, { stroke: 'none' });
      for (const [x, y, q] of [[38, -38, 12], [22, -52, 14], [2, -60, 14], [-18, -60, 14], [-38, -50, 14], [-52, -34, 14], [-58, -14, 13], [-55, 6, 13], [-44, 22, 12], [-32, 10, 11], [28, -30, 11], [10, -24, 11], [0, -6, 9], [-20, -20, 12]]) s += circ(x, y, q, hc, { sw: 2.8 });
    }
    if (h === 'bald') s += celShape('M -4 -10 C -18 -18 -44 -22 -56 -14 C -62 4 -54 24 -40 33 L -27 24 C -26 14 -26 4 -20 -6 L -6 -6 L 0 8 L 4 0 Z', o.hairColor ?? C.grey, { sw: 3.1, light: L, shDepth: 7, rimW: 2.4, inner: path('M -48 -6 Q -50 8 -42 20 M -36 -10 Q -40 4 -34 14', 'none', { stroke: C.greyDark, sw: 1.25 }) });
    return s;
  }
  function wear(o, sw, sway, mwG, mwH) {
    const hw = o.headwear; let s = '';
    const L = resolveLight(o);
    if (hw === 'mathal') {
      let weave = ''; for (let i = -3; i <= 3; i++) weave += line(i * 6, -62 + Math.abs(i), i * 24, -38, { stroke: '#a98336', sw: 1.2 });
      s += celShape('M -90 -30 Q -4 -100 88 -32 Q 0 -42 -90 -30 Z', '#d9b35c', { sw: 3.6, light: L, shDepth: 12, rimW: 3.4, inner: weave });
    }
    if (hw === 'hat') s += celShape('M -76 -30 Q 0 -40 78 -32 L 42 -35 Q 42 -76 -6 -76 Q -50 -76 -50 -33 Z', o.hatColor ?? '#8a6a45', { sw: 3.6, light: L, shDepth: 11, rimW: 3.2, inner: path('M -50 -42 Q -4 -52 42 -44', 'none', { stroke: '#5a3a20', sw: 5 }) });
    if (hw === 'cap') {
      const c = o.capColor ?? '#2d3340';
      s += celShape('M 45 -22 C 46 -70 -58 -78 -58 -16 Q -8 -30 45 -22 Z', c, { sw: 3.6, light: L, shDepth: 11, rimW: 3.2 }) + celShape('M 40 -29 Q 72 -28 84 -15 Q 62 -13 40 -19 Z', c, { sw: 3.2, light: L, shDepth: 6, rimW: 2.2 });
    }
    if (hw === 'tupi') s += celShape('M 40 -33 Q 42 -68 -8 -69 Q -55 -68 -57 -25 Q -8 -42 40 -33 Z', C.white, { sw: 3.6, light: L, shDepth: 10, rimW: 3.0, inner: path('M 39 -41 Q -8 -51 -55 -34', 'none', { sw: 1.3, op: 0.48 }) });
    if (hw === 'pagri') {
      const pc = o.pagriColor ?? '#f8f5ea', pt = o.pagriTrim ?? '#d4af37';
      s += celShape('M -46 -26 Q -56 12 -52 50 L -32 46 Q -34 10 -28 -26 Z', pc, { sw: 2.8, light: L, shDepth: 6, rimW: 1.8 });
      s += celShape('M 48 -28 C 56 -72 -6 -94 -64 -58 C -72 -32 -66 -18 -58 -16 Q -6 -36 48 -28 Z', pc, { sw: 3.6, light: L, shDepth: 12, rimW: 3.0, inner: path('M 44 -42 Q -6 -58 -58 -32', 'none', { stroke: pt, sw: 3.2, op: 0.88 }) + path('M 32 -62 Q -10 -78 -54 -48', 'none', { sw: 2.0, op: 0.48 }) });
    }
    if (hw === 'headband') {
      const p = uid('pc'), f = `url(#${p})`;
      const gm = mwG ? mwG.mid : sw * 0.5, gt = mwG ? mwG.tip : sw;
      s += `<defs><pattern id="${p}" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#c9352b"/><rect width="3" height="9" fill="#f4efe3" opacity=".85"/><rect y="5" width="9" height="1.6" fill="#7e1d18" opacity=".6"/></pattern></defs>`;
      const t1 = `M -54 -30 Q ${r(-68 + gm * 0.6)} ${r(-24 + sway * 0.4)} ${r(-82 + gt)} ${r(-12 + sway)} L ${r(-70 + gt * 0.94)} ${r(-2 + sway)} Q ${r(-62 + gm * 0.45)} ${r(-14)} -52 -24 Z`;
      const t2 = `M -54 -26 Q ${r(-64 + gm * 0.7)} ${r(-6 + sway * 0.4)} ${r(-74 + gt * 1.15)} ${r(12 + sway)} L ${r(-60 + gt)} ${r(15 + sway)} Q ${r(-56 + gm * 0.5)} ${r(-2)} -50 -22 Z`;
      s += celShape(t1, f, { sw: 2.8, light: L, shDepth: 5, rimW: 2.0 }) + celShape(t2, f, { sw: 2.8, light: L, shDepth: 5, rimW: 2.0 });
      s += path('M 46 -38 Q -4 -54 -58 -36 L -59 -20 Q -4 -36 47 -22 Z', f, { sw: 3.3 });
    }
    if (COVER.includes(hw)) {
      const col = hw === 'keffiyeh' ? C.white : (o.hijabColor ?? C.white), k = hw === 'keffiyeh';
      const hm = mwH ? mwH.mid : sw * 0.5, ht = mwH ? mwH.tip : sw;
      if (!k && o.frontHair) s += path('M 44 -24 C 42 -44 24 -54 8 -50 L 2 -20 C 14 -26 30 -30 44 -24 Z', o.frontHair, { sw: 1.9 });
      const bun = o.bun && !k ? 'C -62 -50 -78 -28 -72 -8 C -70 4 -66 8 -66 16' : 'C -66 -40 -66 -8 -66 16';
      const hd = `M 42 ${k ? -34 : -38} C 34 -70 -14 -78 -42 -60 ${bun} C -70 40 ${r(-74 + hm * 0.7)} 62 ${r(-70 + ht)} ${k ? 92 : 78} Q ${r(-42 + ht * 0.6)} ${k ? 98 : 88} -8 ${k ? 90 : 80} Q 22 76 ${k ? 12 : 36} ${k ? 60 : 62} C ${k ? '-2 52 -6 34 -4 10' : '16 58 2 42 2 14'} C 2 -14 20 -30 42 ${k ? -34 : -38} Z`;
      const folds = path(`M 14 -50 C -14 -44 -24 -10 -22 20 Q ${r(-24 + hm * 0.45)} 52 ${r(-32 + ht * 0.65)} 74 M -20 -60 C -46 -44 -48 -8 -46 20`, 'none', { stroke: '#6b5c50', sw: 1.3, op: 0.36 }) +
        (k ? path('M 41 -42 Q -6 -62 -58 -44 M 42 -35 Q -6 -55 -60 -36', 'none', { stroke: '#241f1c', sw: 4 }) : '');
      s += celShape(hd, col, { sw: 3.7, light: L, shDepth: 12, rimW: 3.5, inner: folds });
    }
    if (o.niqab) s += celShape('M 4 9 L 47 7 Q 62 14 60 24 C 54 44 52 62 46 74 Q 26 82 8 70 C 2 50 2 30 4 9 Z', o.niqab === true ? '#1f1d22' : o.niqab, { sw: 3.3, light: L, shDepth: 10, rimW: 2.8 });
    return s;
  }

  /** the whole head. mode 'back' = only the hair behind the shoulders */
  function head(o, ex, mode) {
    const drag = o.__drag ?? 0, t = o.t ?? 0, sd = o.__sd ?? 1;
    const oWind = typeof o.wind === 'number' ? o.wind * sd : (o.wind ? { ...o.wind, dir: (o.wind.dir ?? 1) * sd } : 0);
    const oFlow = { ...o, t, drag: -drag / 15, wind: oWind };
    const mwHair = motionWave(oFlow, 'hair');
    const mwG = motionWave(oFlow, 'gamchha');
    const mwH = motionWave(oFlow, 'hijab');
    const sw = Math.sin(t * 2.1) * 2.4 + drag, sway = Math.sin(t * 3.1) * 2;
    if (mode === 'back') return back(o, sw, sway, mwHair);
    const L = resolveLight(o);
    const kid = ['child', 'baby', 'toddler'].includes(o.age) || ['boy', 'kid', 'child'].includes(o.role), woman = o.gender === 'female';
    const [op, cx, cy, out] = mouthOf(ex), j = op * 7, cover = COVER.includes(o.headwear), skin = o.skin;
    let s = '', face = outline(op, out, kid || woman);
    let inn = ell(0, 54, 40, 15, C.ink, { stroke: 'none', op: 0.1 });
    if (ex.sick) inn += ell(34, -20, 24, 12, '#8cb88a', { stroke: 'none', op: 0.32 });
    const bl = o.blush || ex.blush ? (ex.blushW ?? 1) : 0; if (bl > 0) inn += ell(22, 20, 12, 7, C.blush, { stroke: 'none', op: r(0.55 * (o.blush ? 1 : bl)) });
    if (ex.redNose) inn += ell(54, 19, 8, 7, '#e07a6e', { stroke: 'none', op: 0.5 });
    if (o.stubble) inn += path('M -8 4 C -8 24 -10 40 0 50 L 40 70 L 52 44 L 46 27 Q 26 22 14 26 C 4 24 0 12 -8 4 Z', '#3a2a20', { stroke: 'none', op: 0.16 });
    s += celShape(face, skin, { sw: 3.9, light: L, shDepth: 16, shY: 6.5, shMul: 1.30, rimW: L?.hasLamp || L?.time === 'night' ? 5.2 : 3.5, inner: inn });
    s += path('M -27 22 L -4 22 L -2 42 L -27 44 Z', skin, { stroke: 'none' });
    if (o.old) s += path('M 20 -34 Q 32 -36 42 -30 M 22 -27 Q 32 -29 43 -24 M 18 2 L 12 0 M 18 6 L 12 8 M 24 13 Q 30 17 37 14 M 46 25 Q 38 28 36 37', 'none', { sw: 1.2, op: 0.5 });
    // nose wing, mouth (refined inner stroke weight)
    s += path('M 50.5 24.6 Q 45.6 23.6 46.8 18.6', 'none', { sw: 1.55 });
    if (o.nosePin) s += circ(47.5, 19, 2.4, '#e3b23c', { sw: 0.9 });
    if (o.beard) s += beard(o, j);
    const lip = woman && !kid && o.lips ? o.lips : C.ink, ux = 46.6 + out * 0.6, lx = 45.4 + out * 0.6 - op * 1.5;
    if (op > 0.06) {
      const d = `M ${r(cx)} ${r(cy + j * 0.25)} Q ${r((cx + ux) / 2)} ${r(34.4)} ${r(ux)} 35.4 L ${r(lx)} ${r(36.4 + j)} Q ${r((cx + lx) / 2)} ${r(cy + 2 + j * 1.15)} ${r(cx)} ${r(cy + j * 0.25)} Z`, m = uid('pm');
      const darkM = ['wavy_open', 'cry', 'jaw_drop', 'possessed_grin'].includes(ex.mouth);
      s += path(d, darkM ? '#241416' : C.mouth, { sw: 1.9 }) + `<clipPath id="${m}"><path d="${d}"/></clipPath>` + g((op > 0.35 ? rect(cx, 32, 20, 5.0, '#f2efe6', { stroke: 'none' }) : '') + (darkM ? '' : ell(lx - 5, 39 + j, 7, 3.4, C.tongue, { stroke: 'none' })), null, { clip: `url(#${m})` });
    } else s += path(`M ${r(ux + 0.6)} 35.6 Q ${r((cx + ux) / 2)} ${r(35.6 + (36 - cy) * 0.75)} ${r(cx)} ${r(cy)}`, 'none', { sw: 2.1, stroke: lip });
    if (woman && !kid && o.lips && !o.beard) s += path(`M 47.6 29 Q ${r(51.4 + out)} 30.8 ${r(50 + out)} 33.8 L ${r(ux)} 35 Q 45.6 32 47.6 29 Z M ${r(lx)} ${r(36.8 + j)} Q ${r(50 + out - op * 2)} ${r(38 + j)} ${r(47.4 + out * 0.5 - op * 2)} ${r(41.2 + j)} Q ${r(45 - op * 2)} ${r(40 + j)} ${r(lx)} ${r(36.8 + j)} Z`, o.lips, { stroke: 'none', op: 0.85 });
    s += mustache(o);
    // ear (cel-shaded with delicate inner curve)
    if (!cover) {
      s += celShape('M -20 6 A 8 11.5 0 1 0 -4 6 A 8 11.5 0 1 0 -20 6 Z', skin, { sw: 3.0, light: L, shDepth: 5, rimW: 2.2, inner: path('M -15 0 Q -7 2 -10 11', 'none', { sw: 1.2, op: 0.65 }) });
    }
    s += hairOver(o, sw, mwHair);
    if (o.earrings && !cover) s += circ(-12, 21, 3.4, '#e3b23c', { sw: 1.2 });
    // eye, brow
    s += eye(o, ex, (o.look ?? 0) + (o.eyeDx ?? 0), (o.lookY ?? 0) + (o.eyeDy ?? 0));
    if (o.darkCircles) s += path(`M 24 ${(o.eyeY ?? 2) + 11} Q 33 ${(o.eyeY ?? 2) + 14.5} 41 ${(o.eyeY ?? 2) + 11}`, 'none', { stroke: '#5d4a66', sw: 2.6, op: 0.30 });
    const by = (o.eyeY ?? 2) - 17 - ((ex.eye ?? 1) - 1) * 8, bm = o.browMicro ?? [0, 0], bi = (ex.asymBrow ? [ex.brow[0] * 0.6, ex.brow[1]] : ex.brow).map((v, i) => v + bm[i]);
    if (!o.noBrows) s += path(`M 43 ${r(by + 2 - bi[0])} Q 33 ${r(by - 4 - Math.max(bi[0], bi[1]) * 0.8)} 21 ${r(by + 2 - bi[1])}`, 'none', { stroke: o.browColor ?? (o.old ? C.greyDark : C.hair), sw: o.browW ?? 4.4 });
    if (o.bindi) s += ell(45.4, -24, 2, 3.6, o.bindi === true ? '#c0262d' : o.bindi, { stroke: 'none' });
    if (o.freckles) for (let k = 0; k < 3; k++) s += circ(28 + k * 5, 17 + (k % 2) * 4, 1.4, '#b77a52', { stroke: 'none', op: 0.8 });
    if (ex.tears) s += path('M 35 11 Q 40 23 35 31 Q 30 23 35 11 Z', C.tear, { sw: 1.35, stroke: '#4d86b5' });
    if (o.glasses === 'frameless') s += rect(29, (o.eyeY ?? 2) - 9, 15, 18, 'rgba(225,242,255,0.20)', { rx: 3, stroke: o.glassesColor ?? '#9ca3af', sw: 1.2 }) + path(`M 29 ${(o.eyeY ?? 2) - 2} L ${cover ? 4 : -8} -3`, 'none', { stroke: o.glassesColor ?? '#9ca3af', sw: 1.5 });
    else if (o.glasses) s += ell(37, o.eyeY ?? 2, 8.5, 13, 'rgba(255,255,255,0.14)', { stroke: '#3a2c22', sw: 1.9 }) + path(`M 28.5 0 L ${cover ? 4 : -8} -3 M 44 -2 Q 48 -4 47 2`, 'none', { stroke: '#3a2c22', sw: 1.7 });
    return s + wear(o, sw, sway, mwG, mwH);
  }
  return { head, MOUTH };
};
