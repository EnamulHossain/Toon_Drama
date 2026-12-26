// ============================================================================
//  Bangla flat-2D drama style engine  —  characters, environments, post FX
//  Everything is pure SVG generated from code.
// ============================================================================
let UID = 0;
/** while a location is drawn once with `list` on, its doors and seats write down where they stand (world coordinates) */
const ANCHOR = { list: null, add(kind, o) { if (this.list) this.list.push({ kind, ...o }); } };
const M = require('./motion');
const uid = (p = 'u') => `${p}${++UID}`;
const r = (n) => Math.round(n * 100) / 100;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

const C = {
  ink: '#2b211b',
  skin: '#f0c38e', skinOld: '#e7b985', skinDark: '#d9a46f', skinShade: '#d39c68',
  blush: '#ee8f7c',
  hair: '#2a2320', grey: '#cfcac0', greyDark: '#a29b8f',
  white: '#f4efe3', offWhite: '#ece4d2',
  leg: '#2b211b', shoe: '#1f1915',
  mouth: '#7a2a24', tongue: '#d8675b',
  tear: '#7fb6e0',
};

// ---------------------------------------------------------------- helpers ---
// Ink line weight hierarchy. Characters use LW < 1 with semantic weights: bold outer silhouette, refined inner features, delicate details.
let LW = 1;
const CHAR_LW = 0.62;
const SW = {
  outer: 3.55,    // outer silhouette (head, hair mass, torso, skirt/lungi, coat, hijab, beard, hats)
  mid: 2.35,      // secondary forms (neck, collar, placket, sash, orna, hands, feet, glasses, belt)
  feature: 1.80,  // inner facial features (eye contour, nose, mouth, tears)
  detail: 1.25,   // delicate lines (cloth folds, wrinkles, hair strands, ear curve, creases)
};
const withLW = (w, fn) => { const p = LW; LW = w; try { return fn(); } finally { LW = p; } };
const inkW = (o) => (o.stroke === undefined ? r((o.sw ?? 3) * LW) : (o.sw ?? 3));
const el = (tag, attrs, inner = '') => {
  const a = Object.entries(attrs).filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${k}="${v}"`).join(' ');
  return inner === null ? `<${tag} ${a}/>` : `<${tag} ${a}>${inner}</${tag}>`;
};
const path = (d, fill, o = {}) => el('path', { d, fill, stroke: o.stroke ?? C.ink, 'stroke-width': inkW(o), 'stroke-linejoin': 'round', 'stroke-linecap': 'round', opacity: o.op, transform: o.tf, 'fill-rule': o.rule, mask: o.mask, 'clip-path': o.clip }, null);
const circ = (cx, cy, rr, fill, o = {}) => el('circle', { cx: r(cx), cy: r(cy), r: r(rr), fill, stroke: o.stroke ?? C.ink, 'stroke-width': inkW(o), opacity: o.op }, null);
const ell = (cx, cy, rx, ry, fill, o = {}) => el('ellipse', { cx: r(cx), cy: r(cy), rx: r(rx), ry: r(ry), fill, stroke: o.stroke ?? C.ink, 'stroke-width': inkW(o), opacity: o.op, transform: o.tf }, null);
const rect = (x, y, w, h, fill, o = {}) => el('rect', { x: r(x), y: r(y), width: r(w), height: r(h), rx: o.rx, fill, stroke: o.stroke ?? C.ink, 'stroke-width': inkW(o), opacity: o.op, transform: o.tf }, null);
const line = (x1, y1, x2, y2, o = {}) => el('line', { x1: r(x1), y1: r(y1), x2: r(x2), y2: r(y2), stroke: o.stroke ?? C.ink, 'stroke-width': inkW(o), 'stroke-linecap': 'round', opacity: o.op }, null);
const g = (inner, tf, o = {}) => el('g', { transform: tf, opacity: o.op, 'clip-path': o.clip, mask: o.mask, filter: o.filter }, inner);
const text = (x, y, s, o = {}) => el('text', { x, y, 'font-family': o.font ?? "'Hind Siliguri'", 'font-weight': o.w ?? 700, 'font-size': o.size ?? 28, fill: o.fill ?? C.ink, 'text-anchor': o.anchor ?? 'middle', 'letter-spacing': o.ls, opacity: o.op, 'dominant-baseline': o.base }, s);
// limb drawn as outlined thick stroke
const seg = (pts) => 'M' + pts.map(p => `${r(p[0])} ${r(p[1])}`).join(' L');
const rawStroke = (d, stroke, w, cap = 'round') => el('path', { d, fill: 'none', stroke, 'stroke-width': r(w), 'stroke-linecap': cap, 'stroke-linejoin': 'round' }, null);
const limb = (pts, color, w, o = {}) => {
  const d = seg(pts), ink = o.ink ?? C.ink, ow = w + (o.ow ?? 5.6) * LW;
  let out = rawStroke(d, ink, ow) + rawStroke(d, color, w);
  if (o.light && typeof color === 'string' && color.startsWith('#') && w >= 6 && o.light.shadeOp > 0.03) {
    const dir = o.light.dir ?? -1, sx = -dir * w * 0.22;
    const cid = uid('lc');
    out += `<clipPath id="${cid}">${rawStroke(d, '#fff', w)}</clipPath>`;
    out += g(el('path', { d, fill: 'none', stroke: mixHex(color, o.light.shadeCol ?? '#3d2c42', 0.48), 'stroke-width': r(w * 0.55), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: r(clamp(o.light.shadeOp * 1.1, 0.14, 0.45)), transform: `translate(${r(sx)} 1.2)` }, null), null, { clip: `url(#${cid})` });
  }
  return out;
};
/** several limb segments that belong together: parts = [[pts, color, width], ...]; one shared outline, no joint lines */
const limbs = (parts) => parts.map(([p, , w]) => rawStroke(seg(p), C.ink, w + 5.6 * LW)).join('') + parts.map(([p, c, w]) => rawStroke(seg(p), c, w)).join('');
const shade = (hex, amt) => { // amt -1..1
  const n = parseInt(hex.slice(1), 16); let R = n >> 16, G = (n >> 8) & 255, B = n & 255;
  const f = (c) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  return '#' + [f(R), f(G), f(B)].map(c => c.toString(16).padStart(2, '0')).join('');
};
const mixHex = (a, b, k) => {
  if (typeof a !== 'string' || !a.startsWith('#') || typeof b !== 'string' || !b.startsWith('#')) return a;
  const p = (h) => h.length === 4 ? [h[1], h[2], h[3]].map(c => parseInt(c + c, 16)) : [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.max(0, Math.min(255, Math.round(v + (y[i] - v) * k))).toString(16).padStart(2, '0')).join('');
};

// ---------------------------------------------- cel-shading, rim light & secondary motion ---
const DEFAULT_LIGHT = { dir: -1, rimDir: -1, col: '#fff7e0', hl: 0.14, rimOp: 0.28, shadeCol: '#4a3552', shadeOp: 0.16, specOp: 0.20, hasLamp: false, lampK: 0 };
function resolveLight(o) {
  if (o.noCel && o.noRim) return null;
  const base = o.light ? { ...DEFAULT_LIGHT, ...o.light } : { ...DEFAULT_LIGHT };
  if (o.rim && o.rim.col) {
    base.col = o.rim.col;
    base.rimDir = o.rim.dir ?? base.dir;
    base.rimOp = o.rim.op ?? 0.65;
  }
  if (o.noRim) base.rimOp = 0;
  if (o.noCel) base.shadeOp = 0;
  return base;
}
/**
 * Crisp vector 2-tone cel-shading + directional rim light on any closed SVG path `d`.
 * Uses SVG clipPath + shifted mask knockouts (zero blur, pure flat-2D vector aesthetic).
 */
function celShape(d, fill, o = {}) {
  const sw = o.sw ?? SW.outer;
  const strokeCol = o.stroke ?? C.ink;
  const L = o.light;
  const doShade = L && (L.shadeOp ?? 0) > 0.03 && !o.noShade;
  const doRim = L && (L.rimOp ?? 0) > 0.06 && !o.noRim;
  const inner = o.inner ?? '';
  if (!doShade && !doRim && !inner) return path(d, fill, { sw, stroke: strokeCol, op: o.op, mask: o.mask, clip: o.clip, rule: o.rule });
  const cid = uid('cs');
  const box = o.box ?? [-220, -260, 440, 480];
  let defs = `<clipPath id="${cid}"><path d="${d}"/></clipPath>`;
  let layers = '';
  if (inner) layers += inner;
  if (doShade) {
    const mid = uid('sm');
    const dir = L.dir ?? -1;
    const shD = o.shDepth ?? 11;
    const sx = r(dir * shD), sy = r(-(o.shY ?? shD * 0.42));
    const sCol = (typeof fill === 'string' && fill.startsWith('#')) ? mixHex(fill, L.shadeCol ?? '#4a3552', 0.48) : (L.shadeCol ?? '#2b211b');
    const sOp = r(clamp((L.shadeOp ?? 0.20) * (o.shMul ?? 1.4), 0.10, 0.56));
    defs += `<mask id="${mid}" maskUnits="userSpaceOnUse" x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}"><rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="#fff"/><path d="${d}" fill="#000" transform="translate(${sx} ${sy})"/></mask>`;
    layers += el('rect', { x: box[0], y: box[1], width: box[2], height: box[3], fill: sCol, opacity: sOp, mask: `url(#${mid})` }, null);
  }
  if (doRim) {
    const rid = uid('rm');
    const rDir = L.rimDir ?? L.dir ?? -1;
    const rW = o.rimW ?? (L.hasLamp || L.time === 'night' ? 5.2 : 3.4);
    const rx = r(-rDir * rW), ry = r(o.rimY ?? rW * 0.36);
    const rOp = r(clamp((L.rimOp ?? 0.3) * (o.rimMul ?? 1), 0.08, 0.92));
    defs += `<mask id="${rid}" maskUnits="userSpaceOnUse" x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}"><rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="#fff"/><path d="${d}" fill="#000" transform="translate(${rx} ${ry})"/></mask>`;
    layers += el('rect', { x: box[0], y: box[1], width: box[2], height: box[3], fill: L.col ?? '#fff7e0', opacity: rOp, mask: `url(#${rid})` }, null);
  }
  const body = path(d, fill, { stroke: 'none', rule: o.rule }) + `<defs>${defs}</defs>` + g(layers, null, { clip: `url(#${cid})` }) + (strokeCol === 'none' || sw === 0 ? '' : path(d, 'none', { sw, stroke: strokeCol }));
  return o.mask || o.clip || o.op !== undefined ? g(body, null, { mask: o.mask, clip: o.clip, op: o.op }) : body;
}
/** Two-layer contact + directional cast ground shadow anchored under the feet */
function groundShadowSvg(o, rx, ry = 7.5, cx = 0) {
  if (o.noShadow) return '';
  const L = resolveLight(o);
  const baseOp = o.shOp ?? 0.20;
  const shCol = o.shCol ?? (L?.time === 'night' ? '#0e1429' : L?.time === 'golden' ? '#3d1e28' : '#2b211b');
  const dx = o.shDx ?? (L ? -L.dir * 12 : 4);
  const sc = o.shSc ?? 1;
  const cast = ell(cx + dx, -2.0, rx * sc * 1.14, ry * 0.94, shCol, { stroke: 'none', op: r(clamp(baseOp * 0.58, 0.08, 0.24)) });
  const core = ell(cx + dx * 0.14, -2.6, rx * 0.72, ry * 0.50, shCol, { stroke: 'none', op: r(clamp(baseOp * 1.28, 0.18, 0.36)) });
  return cast + core;
}
/**
 * Secondary motion / follow-through wave for hair, gamchha, saree aanchol, orna, panjabi hem, tie, braid.
 * Combines multi-harmonic wind sway (with delayed tip phase), walking bounce lag, and velocity drag.
 */
function motionWave(o, kind = 'cloth') {
  const t = o.t ?? 0;
  const drag = o.drag ?? o.vel ?? 0;
  const walking = o.walk !== undefined && !o.sit;
  const walk = o.walk ?? 0;
  const seed = o.seed ?? (typeof o.__id === 'string' ? o.__id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0) * 0.37 : 0);
  const wSpec = o.wind;
  const wStr = typeof wSpec === 'number' ? wSpec : (wSpec?.strength ?? 0);
  const wDir = typeof wSpec === 'object' && wSpec?.dir != null ? wSpec.dir : 1;
  const wind = wStr * wDir;
  const CFG = {
    hair:    { f: 2.25, amp: 3.6, lag: 1.55, drag: 8.5,  wind: 15, walk: 4.0 },
    gamchha: { f: 3.05, amp: 4.4, lag: 1.85, drag: 11.0, wind: 21, walk: 4.8 },
    aanchol: { f: 1.85, amp: 4.8, lag: 1.72, drag: 25.0, wind: 27, walk: 5.4 },
    orna:    { f: 2.15, amp: 4.0, lag: 1.65, drag: 10.5, wind: 18, walk: 4.2 },
    hem:     { f: 2.05, amp: 2.7, lag: 1.45, drag: 8.0,  wind: 11, walk: 3.6 },
    tie:     { f: 2.80, amp: 2.4, lag: 1.60, drag: 8.0,  wind: 11, walk: 2.8 },
    braid:   { f: 2.35, amp: 3.4, lag: 1.75, drag: 9.0,  wind: 13, walk: 3.2 },
    coat:    { f: 1.95, amp: 2.2, lag: 1.45, drag: 6.5,  wind: 9,  walk: 3.0 },
    hijab:   { f: 2.10, amp: 3.5, lag: 1.52, drag: 8.5,  wind: 14, walk: 3.6 },
  };
  const c = CFG[kind] ?? { f: 2.15, amp: 3.5, lag: 1.55, drag: 8.5, wind: 14, walk: 3.8 };
  const boost = 1 + Math.abs(wStr) * 0.85;
  const pMid = t * c.f + seed;
  const pTip = pMid - 1.15;
  const flutter = Math.sin(t * (c.f * 2.15) + seed * 1.7) * (0.8 + Math.abs(wStr) * 2.5);
  const wSwing = walking ? -Math.sin(walk) * c.walk : 0;
  const wTip = walking ? -Math.sin(walk - 0.85) * c.walk * 1.25 : 0;
  const mid = Math.sin(pMid) * c.amp * 0.55 * boost + wind * c.wind * 0.48 - drag * c.drag * 0.55 + wSwing * 0.55;
  const tip = Math.sin(pTip) * c.amp * c.lag * 0.72 * boost + wind * c.wind - drag * c.drag + wTip + flutter;
  const lift = Math.abs(wind) * 4.2 + Math.abs(drag) * 2.2;
  return { mid, tip, flutter, lift, wind, walkSwing: wSwing };
}

// ------------------------------------------------------------ expressions ---
// brow: [innerLift, outerLift]  lid: 0..1 eyelid closure  mouth type
const EXPR = {
  neutral:    { brow: [0, 0],   lid: 0.18, mouth: 'line' },
  happy:      { brow: [4, 2],   lid: 0.1,  mouth: 'smile', blush: 1 },
  sad:        { brow: [7, -4],  lid: 0.42, mouth: 'frown' },
  angry:      { brow: [-7, 5],  lid: 0.38, mouth: 'tight' },
  talking:    { brow: [3, 1],   lid: 0.15, mouth: 'open' },
  surprised:  { brow: [8, 8],   lid: 0,    mouth: 'o', eye: 1.18 },
  crying:     { brow: [8, -5],  lid: 0.45, mouth: 'cry', tears: 1, redNose: 1 },
  smug:       { brow: [-3, 4],  lid: 0.5,  mouth: 'smirk' },
  worried:    { brow: [6, -2],  lid: 0.2,  mouth: 'wavy' },
  sleepy:     { brow: [0, -1],  lid: 0.8,  mouth: 'line', fx: ['zzz'] },
  scared:     { brow: [8, -4],  lid: 0,    mouth: 'wavy_open', eye: 1.18, fx: ['sweat_drop'] },
  laughing:   { brow: [6, 4],   lid: 0,    mouth: 'laugh', eyeStyle: 'happy_arc', blush: 1 },
  shy:        { brow: [4, 0],   lid: 0.22, mouth: 'smile', blush: 1, fx: ['blush_glow'] },
  confused:   { brow: [6, -4],  lid: 0.2,  mouth: 'wavy', asymBrow: true, fx: ['question_mark'] },
  sick:       { brow: [5, -3],  lid: 0.55, mouth: 'wavy', sick: 1, fx: ['sweat_drop'] },
  love:       { brow: [5, 3],   lid: 0,    mouth: 'smile', eyeStyle: 'heart', blush: 1, fx: ['heart_pop'] },
  shocked:    { brow: [10, 10], lid: 0,    mouth: 'jaw_drop', eye: 1.24, fx: ['bang_mark'] },
  determined: { brow: [-5, 4],  lid: 0.22, mouth: 'tight', fx: ['eye_sparkle'] },
  relieved:   { brow: [3, 1],   lid: 0,    mouth: 'smile', eyeStyle: 'calm_arc', fx: ['sigh_wave'] },
  annoyed:    { brow: [-5, 2],  lid: 0.42, mouth: 'tight', fx: ['anger_vein'] },
  excited:    { brow: [6, 5],   lid: 0,    mouth: 'laugh', eye: 1.14, blush: 1, fx: ['eye_sparkle'] },
  wink:       { brow: [4, -2],  lid: 0.14, mouth: 'smirk', eyeStyleR: 'wink', blush: 1 },
  possessed:  { brow: [-8, 6],  lid: 0.14, mouth: 'possessed_grin', eyeStyle: 'white_rolled', eye: 1.12 },
};

/** an expression on its way to another one (w = 0..1): brows, lids and eyes are numbers, the mouth morphs, eyes close before they turn into arcs or hearts */
function mixExpr(from, to, w) {
  const a = EXPR[from], z = EXPR[to] ?? EXPR.neutral;
  if (!a || w >= 1 || from === to) return { ...z };
  const n = (p, q, u = w) => p + (q - p) * u, o = { ...(w < 0.5 ? a : z) }, shut = (x) => (x.eyeStyle ? 0.95 : x.lid);
  o.brow = [n(a.brow[0], z.brow[0]), n(a.brow[1], z.brow[1])]; o.eye = n(a.eye ?? 1, z.eye ?? 1);
  o.lid = n(shut(a), shut(z)); if (a.eyeStyle !== z.eyeStyle) o.eyeStyle = w < 0.25 ? a.eyeStyle : w > 0.75 ? z.eyeStyle : undefined;
  if (o.eyeStyle) o.lid = 0;
  o.blush = a.blush || z.blush; o.blushW = n(a.blush ? 1 : 0, z.blush ? 1 : 0); o.asymBrow = z.asymBrow;
  o.fx = w > 0.7 ? z.fx : w < 0.3 ? a.fx : []; o.tears = w > 0.6 ? z.tears : w < 0.3 ? a.tears : 0;
  o.mouth = z.mouth; o.mouthFrom = a.mouth; o.mouthW = w;
  return o;
}
const exprOf = (o) => { const ex = o.exprFrom && o.exprW < 1 ? mixExpr(o.exprFrom, o.expr, o.exprW) : { ...(EXPR[o.expr] ?? EXPR.neutral) }; if (o.exprOverride) { Object.assign(ex, o.exprOverride); if (o.exprOverride.mouth) ex.mouthW = o.exprOverride.mouthW ?? 1; } return ex; };
// every mouth as [half width, left corner, upper curve, lower curve, right corner]: only used while one mouth turns into another
const MOUTHS = { line: [7, 0, 0, 0, 0], smile: [11, -3, 9, 9, -3], frown: [10, 3, -5, -5, 3], tight: [10, 2, -2, -2, 3], wavy: [10, 0, -1, 1, 0], smirk: [9, 1, 2, 2, -4], mid: [8, -2, -3, 10, -2], o: [5.5, 2, -11, 15, 2], u: [3.8, 1, -8, 12, 1], fv: [7, 0, -1, 4, 0], dent: [8, -1, -3, 7, -1], open: [11, -3, -5, 24, -3], wide: [12, -1, -3, 11, -1], laugh: [14, -4, -1, 30, -4], jaw_drop: [7.5, 4, -14, 22, 4], wavy_open: [10, 4, -6, 9, 4], cry: [11, 5, -6, 4, 5], possessed_grin: [14, -2, -3, 10, -2] };
function mouthMorph(ex, my, ink) {
  const a = MOUTHS[ex.mouthFrom] ?? MOUTHS.line, z = MOUTHS[ex.mouth] ?? MOUTHS.line, m = z.map((v, i) => a[i] + (v - a[i]) * ex.mouthW), [w, l, u, d, q] = m;
  if (d - u < 3) return path(`M ${r(-w)} ${r(my + l)} Q 0 ${r(my + (u + d) / 2)} ${r(w)} ${r(my + q)}`, 'none', { sw: 2.6, stroke: ink });
  return path(`M ${r(-w)} ${r(my + l)} Q 0 ${r(my + u)} ${r(w)} ${r(my + q)} C ${r(w * 0.8)} ${r(my + d * 0.62)} ${r(w * 0.45)} ${r(my + d * 0.7)} 0 ${r(my + d * 0.7)} C ${r(-w * 0.45)} ${r(my + d * 0.7)} ${r(-w * 0.8)} ${r(my + d * 0.62)} ${r(-w)} ${r(my + l)} Z`, C.mouth, { sw: 2.4 });
}

// -------------------------------------------------------------- the head ---
function headShape(R, shape) {
  if (shape === 'squircle') { // rounded-square head (member / dalal / cargo guy)
    const n = 3.2, pts = [];
    for (let i = 0; i < 72; i++) {
      const t = (i / 72) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * R * 1.02;
      const y = Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * R * 0.96;
      pts.push(`${r(x)} ${r(y + (s > 0 ? s * 3 : 0))}`);
    }
    return 'M' + pts.join(' L') + 'Z';
  }
  if (shape === 'egg') return `M0 ${-R} C ${R * 0.62} ${-R} ${R} ${-R * 0.55} ${R} ${R * 0.05} C ${R} ${R * 0.68} ${R * 0.55} ${R * 1.02} 0 ${R * 1.02} C ${-R * 0.55} ${R * 1.02} ${-R} ${R * 0.68} ${-R} ${R * 0.05} C ${-R} ${-R * 0.55} ${-R * 0.62} ${-R} 0 ${-R}Z`;
  if (shape === 'chubby') return `M 0 ${-R * 1.02} C ${R * 0.64} ${-R * 1.02} ${R * 0.96} ${-R * 0.52} ${R * 0.96} ${R * 0.04} C ${R * 1.04} ${R * 0.62} ${R * 0.62} ${R * 1.02} 0 ${R * 1.03} C ${-R * 0.62} ${R * 1.02} ${-R * 1.04} ${R * 0.62} ${-R * 0.96} ${R * 0.04} C ${-R * 0.96} ${-R * 0.52} ${-R * 0.64} ${-R * 1.02} 0 ${-R * 1.02} Z`;
  if (shape === 'jaw') return `M 0 ${-R * 1.05} C ${R * 0.65} ${-R * 1.05} ${R * 0.94} ${-R * 0.55} ${R * 0.92} ${R * 0.05} L ${R * 0.86} ${R * 0.58} Q ${R * 0.55} ${R * 0.98} 0 ${R * 1.02} Q ${-R * 0.55} ${R * 0.98} ${-R * 0.86} ${R * 0.58} L ${-R * 0.92} ${R * 0.05} C ${-R * 0.94} ${-R * 0.55} ${-R * 0.65} ${-R * 1.05} 0 ${-R * 1.05} Z`;
  if (shape === 'heart') return `M 0 ${-R * 1.03} C ${R * 0.66} ${-R * 1.03} ${R * 0.95} ${-R * 0.54} ${R * 0.91} ${-R * 0.04} C ${R * 0.84} ${R * 0.48} ${R * 0.42} ${R * 0.95} 0 ${R * 1.01} C ${-R * 0.42} ${R * 0.95} ${-R * 0.84} ${R * 0.48} ${-R * 0.91} ${-R * 0.04} C ${-R * 0.95} ${-R * 0.54} ${-R * 0.66} ${-R * 1.03} 0 ${-R * 1.03} Z`;
  if (shape === 'circle') return `M ${-R} 0 A ${R} ${R} 0 1 1 ${R} 0 A ${R} ${R} 0 1 1 ${-R} 0 Z`;
  // Realistic flat-vector oval/chin head shape (default)
  return `M 0 ${-R * 1.04} C ${R * 0.62} ${-R * 1.04} ${R * 0.92} ${-R * 0.55} ${R * 0.90} ${-R * 0.02} C ${R * 0.88} ${R * 0.56} ${R * 0.45} ${R * 0.98} 0 ${R * 1.02} C ${-R * 0.45} ${R * 0.98} ${-R * 0.88} ${R * 0.56} ${-R * 0.90} ${-R * 0.02} C ${-R * 0.92} ${-R * 0.55} ${-R * 0.62} ${-R * 1.04} 0 ${-R * 1.04} Z`;
}

/** how hard the brows are drawn together, 0..1: anger most, worry and grief a little */
const browKnit = (ex, o) => { const [a, z] = ex.brow, m = (o.browMicro ?? [0, 0])[0]; return clamp(a < 0 ? (-a - m - 2) / 5 : a > 4.5 && z < 0 ? 0.45 + m * 0.1 : -m * 0.22); };
const headTurnOf = (o) => clamp(o.faceTurn ?? (o.facing === 'right' ? 0.85 : o.facing === 'left' ? -0.85 : o.facing === '3/4R' ? 0.60 : o.facing === '3/4L' ? -0.60 : 0), -1, 1);
const hairCapW = (o) => o.headShape === 'squircle' ? 1.05 : o.headShape === 'chubby' ? 1.01 : (o.headShape === 'egg' || o.headShape === 'circle') ? 1.02 : 0.96;
const hairRimLight = (L, col, maxRim = 0.16) => (!L || (L.rimOp ?? 0) <= 0.04) ? L : { ...L, col: mixHex(typeof col === 'string' && col.startsWith('#') ? col : C.hair, L.col ?? '#fff7e0', 0.26), rimOp: Math.min(L.rimOp ?? 0.24, maxRim) };

function face(o, R, ex) {
  if (R !== 56) return g(face(o, 56, ex), `scale(${(R / 56).toFixed(3)})`);
  const look = o.look ?? 0;           // -1 left … 1 right (viewer space)
  const turn = headTurnOf(o);
  const fx = turn * R * 0.22;
  const browCol = o.browColor ?? (o.old ? C.greyDark : C.hair);
  const skin = o.skin;
  let s = '';
  const eyeY = o.eyeY ?? 2, ex0 = (o.eyeGap ?? 20) * (R / 56), es = (ex.eye ?? 1) * (o.eyeSize ?? 1);
  // blush & sick/crying tints
  if (ex.sick) s += ell(fx, -18, 28, 12, '#8cb88a', { stroke: 'none', op: 0.32 });
  if (o.blush || ex.blush) for (const sd of [-1, 1]) s += ell(fx + sd * 33 * (R / 56) * (sd * turn < 0 ? 0.85 : 1), 20, 11, 6.5, C.blush, { stroke: 'none', op: r(0.55 * (o.blush ? 1 : ex.blushW ?? 1)) });
  if (ex.redNose) s += ell(fx + look * 2, 18, 7, 5, '#e07a6e', { stroke: 'none', op: 0.55 });
  // old age wrinkles (delicate thin lines)
  if (o.old) {
    for (let i = 0; i < 3; i++) s += path(`M ${fx - 18 + i * 3} ${-30 - i * 6} Q ${fx} ${-35 - i * 6} ${fx + 18 - i * 3} ${-30 - i * 6}`, 'none', { sw: 1.25, op: 0.55 });
    for (const sd of [-1, 1]) {
      s += path(`M ${fx + sd * (ex0 - 9)} ${eyeY + 13} Q ${fx + sd * ex0} ${eyeY + 18} ${fx + sd * (ex0 + 9)} ${eyeY + 12}`, 'none', { sw: 1.15, op: 0.5 });
      s += path(`M ${fx + sd * 12} ${eyeY + 22} Q ${fx + sd * 17} ${eyeY + 30} ${fx + sd * 15} ${eyeY + 38}`, 'none', { sw: 1.15, op: 0.48 });
      s += path(`M ${fx + sd * (ex0 + 12)} ${eyeY - 3} L ${fx + sd * (ex0 + 17)} ${eyeY - 6} M ${fx + sd * (ex0 + 12)} ${eyeY + 2} L ${fx + sd * (ex0 + 17)} ${eyeY + 2}`, 'none', { sw: 1.05, op: 0.45 });
    }
  }
  // eyes (variable stroke weight: refined lower/outer rim + confident upper lash arc)
  for (const sd of [-1, 1]) {
    const foreshorten = sd * turn > 0 ? 1 - Math.abs(turn) * 0.24 : 1 - Math.abs(turn) * 0.08;
    const cx = fx + sd * ex0 * (sd * turn > 0 ? 0.82 : 0.96);
    const eRx = o.eyeShape === 'round' ? 11.4 : o.eyeShape === 'almond' ? 11.2 : 10.5;
    const eRy = o.eyeShape === 'round' ? 11.2 : o.eyeShape === 'almond' ? 8.0 : 9.5;
    const rx = eRx * es * foreshorten, ry = eRy * es;
    const winkSide = turn < -0.1 ? -1 : 1;
    const esty = (ex.eyeStyleR === 'wink' && sd === winkSide) ? 'wink' : ((sd > 0 ? ex.eyeStyleR : ex.eyeStyleL) ?? ex.eyeStyle);
    if (esty === 'wink') {
      s += path(`M ${r(cx - rx * 0.9)} ${eyeY + 2} Q ${r(cx)} ${eyeY - ry * 0.72} ${r(cx + rx * 0.9)} ${eyeY + 2}`, 'none', { sw: 3.1 });
      s += path(`M ${r(cx + sd * rx * 0.85)} ${eyeY} l ${sd * 4} -3 M ${r(cx + sd * rx * 0.85)} ${eyeY + 3} l ${sd * 4} 2`, 'none', { sw: 1.4, op: 0.65 });
    } else if (esty === 'happy_arc') {
      s += path(`M ${r(cx - rx)} ${eyeY + 3} Q ${r(cx)} ${eyeY - ry * 1.1} ${r(cx + rx)} ${eyeY + 3}`, 'none', { sw: 3.1 });
    } else if (esty === 'calm_arc') {
      s += path(`M ${r(cx - rx)} ${eyeY - 1} Q ${r(cx)} ${eyeY + ry * 0.9} ${r(cx + rx)} ${eyeY - 1}`, 'none', { sw: 2.5 });
    } else if (esty === 'heart') {
      s += path(`M ${r(cx)} ${eyeY + 8} C ${r(cx - 13)} ${eyeY - 1} ${r(cx - 10)} ${eyeY - 12} ${r(cx)} ${eyeY - 4} C ${r(cx + 10)} ${eyeY - 12} ${r(cx + 13)} ${eyeY - 1} ${r(cx)} ${eyeY + 8} Z`, '#e03a5a', { sw: 1.7 });
    } else if (esty === 'white_rolled') {
      // Horror possessed eye: dark under-eye ring, eerie white sclera, faint rolled iris tucked under top lid
      const wpId = uid('wpe');
      s += ell(cx, eyeY + 3, rx * 1.15, ry * 1.12, '#2d262b', { stroke: 'none', op: 0.32 });
      s += `<clipPath id="${wpId}"><ellipse cx="${r(cx)}" cy="${eyeY}" rx="${r(rx)}" ry="${r(ry)}"/></clipPath>`;
      s += ell(cx, eyeY, rx, ry, '#eef3f0', { stroke: 'none' }) +
        g(circ(cx, eyeY - ry * 0.9, 3.6 * es, '#b9c4c0', { stroke: 'none', op: 0.5 }), null, { clip: `url(#${wpId})` }) +
        ell(cx, eyeY, rx, ry, 'none', { sw: 1.8 });
    } else {
      const lid = Math.max(0, ex.lid * (o.lidMul ?? 1) + (o.lidAdd ?? 0));
      if (lid >= 0.9) { // closed: one soft downward lash line
        s += path(`M ${r(cx - rx)} ${r(eyeY + 1)} Q ${r(cx)} ${r(eyeY + ry * 0.95)} ${r(cx + rx)} ${r(eyeY + 1)}`, 'none', { sw: 2.4 });
      } else {
        const clipId = uid('eye'), openId = uid('eyo');
        // lid edge; tilt: angry -> inner side lower, sad -> outer side lower
        const ly = eyeY - ry + 2 * ry * lid;
        const tilt = lid > 0.02 ? (ex.brow[0] < -2 ? -1 : ex.brow[0] > 5 ? 1 : 0) * 3 * sd : 0;
        const yL = ly - tilt, yR = ly + tilt, x0 = cx - rx - 4, x1 = cx + rx + 4;
        s += `<clipPath id="${clipId}"><ellipse cx="${r(cx)}" cy="${eyeY}" rx="${r(rx)}" ry="${r(ry)}"/></clipPath>`;
        s += `<clipPath id="${openId}"><path d="M ${r(x0)} ${r(yL)} L ${r(x1)} ${r(yR)} L ${r(x1)} ${r(eyeY + ry + 4)} L ${r(x0)} ${r(eyeY + ry + 4)} Z"/></clipPath>`;
        const px = cx + clamp(look + (o.eyeDx ?? 0), -1.05, 1.05) * 4.5 * es, py = eyeY + 1.5 + ((o.lookY ?? 0) + (o.eyeDy ?? 0)) * 3;
        const upperShade = ell(cx, eyeY - ry * 0.55, rx * 1.1, ry * 0.55, '#6a5b73', { stroke: 'none', op: 0.14 });
        const upperArc = path(`M ${r(cx - rx * 0.95)} ${r(eyeY - ry * 0.15)} Q ${r(cx)} ${r(eyeY - ry * 1.18)} ${r(cx + rx * 0.95)} ${r(eyeY - ry * 0.15)}`, 'none', { sw: 2.8 });
        const ball = ell(cx, eyeY, rx, ry, '#fbf8f1', { stroke: 'none' }) + g(upperShade + circ(px, py, 4.4 * es, C.ink, { stroke: 'none' }) + circ(px + 1.35, py - 1.45, 1.35, '#fff', { stroke: 'none' }), null, { clip: `url(#${clipId})` }) + ell(cx, eyeY, rx, ry, 'none', { sw: 1.45 }) + upperArc;
        if (o.darkCircles) s += path(`M ${r(cx - rx * 0.85)} ${r(eyeY + ry + 2.5)} Q ${r(cx)} ${r(eyeY + ry + 6.5)} ${r(cx + rx * 0.85)} ${r(eyeY + ry + 2.5)}`, 'none', { stroke: '#5d4a66', sw: 2.8, op: 0.32 });
        if (lid > 0.02) s += g(ball, null, { clip: `url(#${openId})` }) + g(line(x0, yL, x1, yR, { sw: 3.4 }), null, { clip: `url(#${clipId})` });
        else s += ball;
      }
    }
    // brows
    const by = eyeY - 17 - (es - 1) * 8;
    const ix = fx + sd * (ex0 - 10) * (sd * turn > 0 ? 0.82 : 0.96), ox = fx + sd * (ex0 + 11) * (sd * turn > 0 ? 0.82 : 0.96);
    const bLift = ex.asymBrow && sd > 0 ? [-ex.brow[0] * 0.5, ex.brow[1] * 0.4] : ex.brow;
    const bm = o.browMicro ?? [0, 0], iy = by - bLift[0] - bm[0], oy = by - bLift[1] - bm[1];
    const bSw = o.browW ?? (o.browShape === 'bushy' ? 6.0 : o.browShape === 'thin' ? 3.0 : 4.4);
    const bArch = o.browShape === 'arched' ? 6 : 3;
    if (!o.noBrows) s += path(`M ${r(ox)} ${r(oy)} Q ${r((ix + ox) / 2)} ${r(Math.min(iy, oy) - bArch)} ${r(ix)} ${r(iy)}`, 'none', { stroke: browCol, sw: bSw });
    // tears
    if (ex.tears) {
      s += path(`M ${cx + sd * 3} ${eyeY + 9} Q ${cx + sd * 6} ${eyeY + 20} ${cx + sd * 3} ${eyeY + 28} Q ${cx - sd * 1} ${eyeY + 20} ${cx + sd * 3} ${eyeY + 9}Z`, C.tear, { sw: 1.35, stroke: '#4d86b5' });
    }
  }
  const knit = browKnit(ex, o);          // knitted brows: two short lines above the nose
  if (knit > 0.05 && !o.noBrows) s += path(`M ${r(fx - 3.4)} ${r(eyeY - 18)} Q ${r(fx - 2)} ${r(eyeY - 14)} ${r(fx - 3)} ${r(eyeY - 10)} M ${r(fx + 3.4)} ${r(eyeY - 18)} Q ${r(fx + 2)} ${r(eyeY - 14)} ${r(fx + 3)} ${r(eyeY - 10)}`, 'none', { sw: 1.5, op: r(0.62 * knit) });
  // glasses
  if (o.glasses) {
    const gc = o.glassesColor ?? '#3a2c22';
    const lxL = fx - ex0 * (turn < 0 ? 0.84 : 0.96), lxR = fx + ex0 * (turn > 0 ? 0.84 : 0.96);
    const tLim = (R * hairCapW(o) - 3);
    if (o.glasses === 'frameless') {
      const gw = 26 * es, gh = 18 * es;
      const gwL = gw * (turn < 0 ? 1 - Math.abs(turn) * 0.16 : 1), gwR = gw * (turn > 0 ? 1 - Math.abs(turn) * 0.16 : 1);
      const fc = o.glassesColor ?? '#9ca3af';
      s += rect(lxL - gwL / 2, eyeY - gh / 2, gwL, gh, 'rgba(225,242,255,0.20)', { rx: 4, stroke: fc, sw: 1.1 });
      s += rect(lxR - gwR / 2, eyeY - gh / 2, gwR, gh, 'rgba(225,242,255,0.20)', { rx: 4, stroke: fc, sw: 1.1 });
      s += line(lxL - gwL * 0.25, eyeY - gh * 0.3, lxL + gwL * 0.15, eyeY + gh * 0.2, { stroke: '#ffffff', sw: 1.2, op: 0.45 });
      s += line(lxR - gwR * 0.25, eyeY - gh * 0.3, lxR + gwR * 0.15, eyeY + gh * 0.2, { stroke: '#ffffff', sw: 1.2, op: 0.45 });
      s += line(lxL + gwL / 2, eyeY - 2, lxR - gwR / 2, eyeY - 2, { stroke: fc, sw: 1.7 });
      if (turn >= -0.62) s += line(lxL - gwL / 2, eyeY - 3, -tLim, eyeY - 6, { stroke: fc, sw: 1.5 });
      if (turn <= 0.62) s += line(lxR + gwR / 2, eyeY - 3, tLim, eyeY - 6, { stroke: fc, sw: 1.5 });
    } else if (o.glasses === 'square') {
      const gw = 26 * es, gh = 19 * es;
      const gwL = gw * (turn < 0 ? 1 - Math.abs(turn) * 0.16 : 1), gwR = gw * (turn > 0 ? 1 - Math.abs(turn) * 0.16 : 1);
      s += rect(lxL - gwL / 2, eyeY - gh / 2, gwL, gh, 'rgba(255,255,255,0.12)', { rx: 5, stroke: gc, sw: 2.0 });
      s += rect(lxR - gwR / 2, eyeY - gh / 2, gwR, gh, 'rgba(255,255,255,0.12)', { rx: 5, stroke: gc, sw: 2.0 });
      s += line(lxL + gwL / 2, eyeY - 2, lxR - gwR / 2, eyeY - 2, { stroke: gc, sw: 1.9 });
      if (turn >= -0.55) s += line(lxL - gwL / 2, eyeY - 3, -tLim, eyeY - 6, { stroke: gc, sw: 1.6 });
      if (turn <= 0.55) s += line(lxR + gwR / 2, eyeY - 3, tLim, eyeY - 6, { stroke: gc, sw: 1.6 });
    } else {
      const gy = o.glasses === 'half' ? eyeY + 4 : eyeY, gr = (o.glasses === 'half' ? 12 : 13.5) * es;
      const grL = gr * (turn < 0 ? 1 - Math.abs(turn) * 0.14 : 1), grR = gr * (turn > 0 ? 1 - Math.abs(turn) * 0.14 : 1);
      s += ell(lxL, gy, grL, gr, 'rgba(255,255,255,0.12)', { stroke: gc, sw: 1.95 });
      s += ell(lxR, gy, grR, gr, 'rgba(255,255,255,0.12)', { stroke: gc, sw: 1.95 });
      s += path(`M ${r(lxL + grL)} ${gy - 2} Q ${fx} ${gy - 7} ${r(lxR - grR)} ${gy - 2}`, 'none', { stroke: gc, sw: 1.9 });
      if (turn >= -0.55) s += line(lxL - grL, gy - 2, -tLim, gy - 6, { stroke: gc, sw: 1.6 });
      if (turn <= 0.55) s += line(lxR + grR, gy - 2, tLim, gy - 6, { stroke: gc, sw: 1.6 });
    }
  }
  // lashes (women/girls only; never on male or child characters)
  const isChild = o.age === 'child' || o.age === 'toddler' || ['boy', 'kid', 'child'].includes(o.role);
  const isMaleOrChild = o.gender === 'male' || isChild;
  if (isChild) o = { ...o, beard: false, mustache: false };
  if (o.lashes && !isMaleOrChild && !ex.eyeStyle) for (const sd of [-1, 1]) {
    const cx = fx + sd * ex0 * (sd * turn > 0 ? 0.82 : 0.96), rx = 10.5 * es * (sd * turn > 0 ? 1 - Math.abs(turn) * 0.24 : 1 - Math.abs(turn) * 0.08), ry = 9.5 * es;
    const lid = clamp(ex.lid * (o.lidMul ?? 1) + (o.lidAdd ?? 0), 0.12, 0.95), shut = lid >= 0.9;
    const ly = shut ? eyeY + 2 : eyeY - ry + 2 * ry * lid, hw = shut ? rx : rx * Math.sqrt(Math.max(0.1, 1 - (1 - 2 * lid) ** 2));
    s += path(`M ${r(cx + sd * hw * 0.8)} ${r(ly - (shut ? -1 : 1))} l ${sd * 5} ${shut ? 4 : -4.5} M ${r(cx + sd * hw)} ${r(ly)} l ${sd * 5.5} ${shut ? 1.5 : -2}`, 'none', { sw: 1.9 });
  }
  if (o.bindi) s += circ(fx, eyeY - 26, 3.6, o.bindi === true ? '#c0262d' : o.bindi, { stroke: 'none' });
  if (o.tilak) s += path(`M ${fx} ${eyeY - 38} L ${fx - 4.2} ${eyeY - 19} L ${fx + 4.2} ${eyeY - 19} Z`, o.tilak === true ? '#8a1414' : o.tilak, { stroke: 'none', op: 0.94 });
  if (o.eyeGlow) for (const sd of [-1, 1]) {
    const gx = fx + sd * ex0 * (sd * turn > 0 ? 0.84 : 0.96);
    s += softGlow(gx, eyeY, 24 * es, o.eyeGlow === true ? '#ff1e1e' : o.eyeGlow, 0.92, { core: '#ffbbbb', mid: '#c40808' }) + ell(gx, eyeY, 6.2 * es, 4.2 * es, '#ff2626', { stroke: 'none' }) + circ(gx, eyeY, 2.5 * es, '#fff0c2', { stroke: 'none' });
  }
  if (o.mala) { // rudraksha / bone bead necklace drawn prominently below chin
    const mc = o.mala === 'bone' ? '#dfd8c8' : '#6b331c';
    const mSc = o.mala === 'rudraksha' ? 4.4 : 3.6;
    for (let k = -5; k <= 5; k++) s += circ(fx + k * 7.2, R * 0.96 + (25 - k * k) * 0.22, mSc, mc, { sw: 1.4, stroke: '#2b160d' });
  }
  if (o.freckles) for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) s += circ(fx + sd * (26 + k * 5), 18 + (k % 2) * 4, 1.4, '#b77a52', { stroke: 'none', op: 0.8 });
  // nose (directional 3/4 turn profile when rotated; delicate inner line weight + subtle under-shadow)
  const nDir = Math.abs(turn) > 0.25 ? Math.sign(turn) : -1;
  const nx = fx + turn * 4 + look * 2;
  if (o.nosePin) s += circ(nx + 7, 18, 2.2, '#e3b23c', { sw: 0.9 });
  if (o.nose === 'button') s += path(`M ${r(nx - 2.5)} 17 Q ${r(nx + nDir * 2)} 20.5 ${r(nx + 3)} 17`, 'none', { sw: 1.7 });
  else if (o.nose === 'broad') s += path(`M ${r(nx)} 7 Q ${r(nx + nDir * (7 + Math.abs(turn) * 4))} 18 ${r(nx - nDir * 3)} 20.5`, 'none', { sw: 1.9 });
  else if (o.nose === 'long') s += path(`M ${r(nx)} 4 L ${r(nx + nDir * (4 + Math.abs(turn) * 3))} 19 Q ${r(nx)} 22 ${r(nx - nDir * 2.5)} 20`, 'none', { sw: 1.75 });
  else s += path(`M ${r(nx)} 9 Q ${r(nx + nDir * (5 + Math.abs(turn) * 4))} 19 ${r(nx - nDir * 2)} 20`, 'none', { sw: 1.75 });
  if (o.stubble) s += path(`M ${-R * 0.86} 8 C ${-R * 0.8} ${R * 0.75} ${-R * 0.4} ${R * 0.98} 0 ${R * 0.99} C ${R * 0.4} ${R * 0.98} ${R * 0.8} ${R * 0.75} ${R * 0.86} 8 C ${R * 0.6} 30 ${R * 0.3} 24 ${fx} 24 C ${-R * 0.3} 24 ${-R * 0.6} 30 ${-R * 0.86} 8 Z`, '#3a2a20', { stroke: 'none', op: 0.16 });
  // beard (under mouth)
  if (o.beard) s += beard(o, R);
  // mustache & mouth shifted horizontally by fx * 0.75 for 3/4 head perspective
  const mx = fx * 0.75;
  if (o.mustache === 'handlebar') s += path(`M ${mx - 19} 30 Q ${mx - 14} 22 ${mx} 25 Q ${mx + 14} 22 ${mx + 19} 30 Q ${mx + 22} 35 ${mx + 26} 31 Q ${mx + 22} 40 ${mx + 12} 33 Q ${mx + 4} 30 ${mx} 32 Q ${mx - 4} 30 ${mx - 12} 33 Q ${mx - 22} 40 ${mx - 26} 31 Q ${mx - 22} 35 ${mx - 19} 30 Z`, C.hair, { sw: 1.4 });
  if (o.mustache === 'thin') s += path(`M ${mx - 15} 29 Q ${mx} 22 ${mx + 15} 29 Q ${mx} 27 ${mx - 15} 29Z`, C.hair, { sw: 1.8 });
  if (o.mustache === 'grey') s += path(`M ${mx - 17} 30 Q ${mx} 21 ${mx + 17} 30 Q ${mx + 11} 34 ${mx} 30 Q ${mx - 11} 34 ${mx - 17} 30Z`, C.grey, { sw: 1.4 });
  // mouth (refined inner stroke weight)
  const my = o.mouthY ?? (o.mustache ? 37 : 33);
  const m = ex.mouth;
  const ms = { sw: 2.05, stroke: isMaleOrChild ? C.ink : (o.lips ?? C.ink) };
  let mouthSvg = '';
  if (ex.mouthFrom && ex.mouthFrom !== m && ex.mouthW < 1) { mouthSvg = mouthMorph(ex, my, ms.stroke); return s + (mx ? g(mouthSvg, `translate(${r(mx)} 0)`) : mouthSvg); }
  if (m === 'mid') mouthSvg += path(`M -8 ${my - 2} Q 0 ${my - 3} 8 ${my - 2} Q 6 ${my + 5} 0 ${my + 5} Q -6 ${my + 5} -8 ${my - 2} Z`, C.mouth, { sw: 2.2 });
  if (m === 'line') mouthSvg += path(`M -7 ${my} L 7 ${my}`, 'none', ms);
  if (m === 'u') mouthSvg += ell(0, my + 1.5, 3.8, 4.8, C.mouth, { sw: 2.4 });                                                    // small pucker: উ
  if (m === 'fv') mouthSvg += path(`M -8 ${my - 1} Q 0 ${my - 2.5} 8 ${my - 1} Q 5 ${my + 4} 0 ${my + 4} Q -5 ${my + 4} -8 ${my - 1} Z`, C.mouth, { sw: 2.2 }) +
    path(`M -6 ${my - 1.5} Q 0 ${my - 2.6} 6 ${my - 1.5} L 5.5 ${my + 1.8} Q 0 ${my + 2.3} -5.5 ${my + 1.8} Z`, '#fffaf4', { stroke: 'none' }) + path(`M -6 ${my + 2.8} Q 0 ${my + 4.6} 6 ${my + 2.8}`, 'none', ms);   // upper teeth on the lower lip: ফ ভ
  if (m === 'dent') mouthSvg += path(`M -8 ${my - 2} Q 0 ${my - 3} 8 ${my - 2} Q 6 ${my + 5} 0 ${my + 5} Q -6 ${my + 5} -8 ${my - 2} Z`, C.mouth, { sw: 2.2 }) +
    path(`M -6.5 ${my - 2} Q 0 ${my - 3.2} 6.5 ${my - 2} L 6 ${my + 1} Q 0 ${my + 0.4} -6 ${my + 1} Z`, '#fffaf4', { stroke: 'none' }) + ell(0, my + 3.2, 3.6, 2, C.tongue, { stroke: 'none' });   // tongue tip behind the teeth: ত দ ন ল র
  if (m === 'smile') mouthSvg += path(`M -11 ${my - 3} Q 0 ${my + 9} 11 ${my - 3}`, 'none', ms);
  if (m === 'frown') mouthSvg += path(`M -10 ${my + 3} Q 0 ${my - 5} 10 ${my + 3}`, 'none', ms);
  if (m === 'tight') mouthSvg += path(`M -10 ${my + 2} Q -3 ${my - 2} 0 ${my} Q 4 ${my - 2} 10 ${my + 3}`, 'none', ms);
  if (m === 'wavy') mouthSvg += path(`M -10 ${my} Q -5 ${my - 4} 0 ${my} Q 5 ${my + 4} 10 ${my}`, 'none', ms);
  if (m === 'smirk') mouthSvg += path(`M -8 ${my + 1} Q 3 ${my + 2} 11 ${my - 4}`, 'none', ms);
  if (m === 'o') mouthSvg += ell(0, my + 2, 5.5, 7, C.mouth, { sw: 2.4 });
  if (m === 'open') mouthSvg += path(`M -11 ${my - 3} Q 0 ${my - 5} 11 ${my - 3} Q 9 ${my + 12} 0 ${my + 12} Q -9 ${my + 12} -11 ${my - 3} Z`, C.mouth, { sw: 2.4 }) +
    path(`M -6 ${my + 8} Q 0 ${my + 3} 6 ${my + 8} Q 3 ${my + 11} 0 ${my + 11} Q -3 ${my + 11} -6 ${my + 8}Z`, C.tongue, { stroke: 'none' });
  if (m === 'wide') mouthSvg += path(`M -12 ${my - 1} Q 0 ${my - 3} 12 ${my - 1} Q 10 ${my + 7} 0 ${my + 8} Q -10 ${my + 7} -12 ${my - 1} Z`, C.mouth, { sw: 2.4 }) +
    path(`M -9.5 ${my - 1.5} Q 0 ${my - 3} 9.5 ${my - 1.5} L 9 ${my + 2} Q 0 ${my + 1} -9 ${my + 2} Z`, '#fffaf4', { stroke: 'none' });
  if (m === 'laugh') mouthSvg += path(`M -14 ${my - 4} Q 0 ${my - 1} 14 ${my - 4} Q 12 ${my + 15} 0 ${my + 15} Q -12 ${my + 15} -14 ${my - 4} Z`, C.mouth, { sw: 2.4 }) +
    path(`M -11 ${my - 3} Q 0 ${my - 1} 11 ${my - 3} L 10 ${my + 2} Q 0 ${my + 4} -10 ${my + 2} Z`, '#fffaf4', { stroke: 'none' }) +
    path(`M -7 ${my + 10} Q 0 ${my + 5} 7 ${my + 10} Q 3 ${my + 13} 0 ${my + 13} Q -3 ${my + 13} -7 ${my + 10} Z`, C.tongue, { stroke: 'none' });
  if (m === 'jaw_drop') mouthSvg += ell(0, my + 4, 7.5, 10.5, '#2c1414', { sw: 2.3 }) +
    path(`M -5 ${my - 4} Q 0 ${my - 6.5} 5 ${my - 4} L 4.6 ${my - 1.4} Q 0 ${my - 2.6} -4.6 ${my - 1.4} Z`, '#fffaf4', { stroke: 'none' }) +
    ell(0, my + 9.5, 4.2, 3.2, '#7d3a3a', { stroke: 'none' });
  if (m === 'wavy_open') mouthSvg += path(`M -10 ${my + 4} Q 0 ${my - 6} 10 ${my + 4} Q 5 ${my + 9} 0 ${my + 7} Q -5 ${my + 9} -10 ${my + 4} Z`, '#2c1414', { sw: 2.2 }) +
    path(`M -6.5 ${my + 1.5} Q 0 ${my - 2.5} 6.5 ${my + 1.5} L 5.5 ${my + 3} Q 0 ${my + 0.5} -5.5 ${my + 3} Z`, '#fffaf4', { stroke: 'none' });
  if (m === 'cry') mouthSvg += path(`M -11 ${my + 6} Q 0 ${my - 6} 11 ${my + 6} Q 6 ${my + 4} 0 ${my + 3.5} Q -6 ${my + 4} -11 ${my + 6} Z`, '#2c1414', { sw: 2.3 }) +
    path(`M -6 ${my + 1.2} Q 0 ${my - 2.5} 6 ${my + 1.2} L 5.2 ${my + 2.8} Q 0 ${my + 0.4} -5.2 ${my + 2.8} Z`, '#fffaf4', { stroke: 'none' });
  if (m === 'possessed_grin') mouthSvg += path(`M -14 ${my + 1} Q 0 ${my + 9} 14 ${my + 1} Q 10 ${my + 11} 0 ${my + 12} Q -10 ${my + 11} -14 ${my + 1} Z`, '#1b1416', { sw: 2.2 }) +
    path(`M -10 ${my + 3} Q 0 ${my + 8} 10 ${my + 3} L 9 ${my + 6.4} Q 0 ${my + 10} -9 ${my + 6.4} Z`, '#dcd7cc', { stroke: 'none' });
  // the same sound is shaped by the feeling: an angry 'আ' is wide and clenched with teeth, a crying one is gentle and downturned
  const EM = SPEECH_SHAPES.has(m) ? EMO_MOUTH[o.expr] : null;
  if (EM && mouthSvg) {
    const wob = EM.tremble ? 1 + EM.tremble * Math.sin((o.t ?? 0) * 10) : 1;
    mouthSvg = g(mouthSvg + (EM.teeth && ['mid', 'open', 'wide'].includes(m) ? path(`M ${-7 * EM.sx} ${my - 1.5} Q 0 ${my - 3} ${7 * EM.sx} ${my - 1.5} L ${6 * EM.sx} ${my + 1.2} Q 0 ${my + 0.6} ${-6 * EM.sx} ${my + 1.2} Z`, '#fffaf4', { stroke: 'none' }) : ''), `translate(0 ${r(my + (EM.dy ?? 0))}) scale(${EM.sx} ${(EM.sy * wob).toFixed(3)}) translate(0 ${r(-my)})`);
  }
  s += mx ? g(mouthSvg, `translate(${r(mx)} 0)`) : mouthSvg;
  return s;
}
const SPEECH_SHAPES = new Set(['mid', 'open', 'o', 'u', 'wide', 'fv', 'dent']);
// how a feeling reshapes a speaking mouth: sx/sy width and height, dy down-shift, teeth = clenched teeth show, tremble = shaking
const EMO_MOUTH = {
  angry: { sx: 1.12, sy: 0.8, teeth: true }, annoyed: { sx: 1.06, sy: 0.85, teeth: true }, determined: { sx: 1.04, sy: 0.88 },
  sad: { sx: 0.9, sy: 0.78, dy: 1.4 }, crying: { sx: 0.92, sy: 0.92, dy: 1.5, tremble: 0.035 }, worried: { sx: 0.92, sy: 0.86, dy: 0.8, tremble: 0.025 },
  surprised: { sx: 0.86, sy: 1.16 }, shocked: { sx: 0.84, sy: 1.22 }, scared: { sx: 0.94, sy: 1.04, tremble: 0.04 },
  possessed: { sx: 1.16, sy: 0.92, dy: 1.0 },
  happy: { sx: 1.12, sy: 0.95 }, laughing: { sx: 1.15, sy: 1.08 }, excited: { sx: 1.12, sy: 1.1 }, shy: { sx: 0.88, sy: 0.82 }, smug: { sx: 1.06, sy: 0.85 }, sleepy: { sx: 0.9, sy: 0.8 },
};

function drawFaceFX(fxList, R) {
  let s = '';
  const has = (k) => fxList.includes(k);
  if (has('blush_glow')) {
    for (const sd of [-1, 1]) s += ell(sd * R * 0.58, 19, 14, 8, '#f07878', { stroke: 'none', op: 0.45 }) +
      line(sd * R * 0.5, 16, sd * R * 0.56, 22, { stroke: '#d84858', sw: 1.5, op: 0.65 }) +
      line(sd * R * 0.6, 16, sd * R * 0.66, 22, { stroke: '#d84858', sw: 1.5, op: 0.65 });
  }
  if (has('sweat_drop')) s += path(`M ${R * 0.72} ${-R * 0.42} Q ${R * 0.9} ${-R * 0.14} ${R * 0.72} ${-R * 0.04} Q ${R * 0.54} ${-R * 0.14} ${R * 0.72} ${-R * 0.42} Z`, '#7cc6f6', { sw: 2, stroke: '#2c5a8a' });
  if (has('eye_sparkle')) {
    for (const [sx, sy, sz] of [[-R * 0.48, -R * 0.32, 7], [R * 0.56, -R * 0.42, 9]]) {
      s += path(`M ${sx} ${sy - sz} L ${sx + sz * 0.28} ${sy - sz * 0.28} L ${sx + sz} ${sy} L ${sx + sz * 0.28} ${sy + sz * 0.28} L ${sx} ${sy + sz} L ${sx - sz * 0.28} ${sy + sz * 0.28} L ${sx - sz} ${sy} L ${sx - sz * 0.28} ${sy - sz * 0.28} Z`, '#ffe666', { sw: 1.4 });
    }
  }
  if (has('anger_vein')) {
    const ax = R * 0.52, ay = -R * 0.52;
    s += path(`M ${ax - 8} ${ay - 2} Q ${ax - 2} ${ay - 2} ${ax - 2} ${ay - 8} M ${ax + 8} ${ay - 2} Q ${ax + 2} ${ay - 2} ${ax + 2} ${ay - 8} M ${ax - 8} ${ay + 4} Q ${ax - 2} ${ay + 4} ${ax - 2} ${ay + 10} M ${ax + 8} ${ay + 4} Q ${ax + 2} ${ay + 4} ${ax + 2} ${ay + 10}`, 'none', { stroke: '#d0342c', sw: 2.8 });
  }
  if (has('question_mark')) s += circ(R * 0.96, -R * 0.78, 15, '#fff6d8', { sw: 2.2 }) + text(R * 0.96, -R * 0.78 + 7, '?', { size: 22, fill: '#2c3e66' });
  if (has('bang_mark')) s += circ(R * 0.96, -R * 0.78, 15, '#ffe066', { sw: 2.2 }) + text(R * 0.96, -R * 0.78 + 7, '!', { size: 22, fill: '#c9352b' });
  if (has('heart_pop')) {
    for (const [hx, hy, sc] of [[-R * 0.88, -R * 0.65, 0.9], [R * 0.92, -R * 0.78, 1.1]]) {
      s += g(path('M 0 6 C -11 -2 -9 -11 0 -4 C 9 -11 11 -2 0 6 Z', '#e84266', { sw: 1.8 }), `translate(${hx} ${hy}) scale(${sc})`);
    }
  }
  if (has('zzz')) s += rect(R * 0.82, -R * 1.02, 46, 26, '#e8eef8', { rx: 8, sw: 1.8 }) + text(R * 1.05, -R * 0.83, 'Zzz', { size: 17, fill: '#2c3e66' });
  if (has('sigh_wave')) s += path(`M ${R * 0.42} 34 Q ${R * 0.68} 26 ${R * 0.86} 36 Q ${R * 1.02} 44 ${R * 1.15} 34`, 'none', { stroke: '#9ab8d4', sw: 2.4, op: 0.85 });
  return s;
}

function beard(o, R) {
  const L = resolveLight(o);
  const col = o.beard === 'grey' ? C.grey : C.hair;
  const bMx = headTurnOf(o) * R * 0.22 * 0.75;
  if (o.beard === 'grey') {
    const d = `M ${-R * 0.86} 12 C ${-R * 0.88} ${R * 0.7} ${-R * 0.5} ${R + 30} 0 ${R + 34} C ${R * 0.5} ${R + 30} ${R * 0.88} ${R * 0.7} ${R * 0.86} 12 C ${R * 0.7} 18 ${R * 0.55} 26 ${R * 0.42} 36 C ${R * 0.2} 30 ${R * 0.1} 26 0 27 C ${-R * 0.1} 26 ${-R * 0.2} 30 ${-R * 0.42} 36 C ${-R * 0.55} 26 ${-R * 0.7} 18 ${-R * 0.86} 12 Z`;
    return celShape(d, col, { sw: 3.1, light: L, shDepth: 9, rimW: 2.6, inner: path(`M -16 ${R + 6} Q -12 ${R + 18} -6 ${R + 22} M 12 ${R + 4} Q 10 ${R + 16} 6 ${R + 24} M 0 ${R + 2} L 0 ${R + 16}`, 'none', { stroke: C.greyDark, sw: 1.25 }) }) +
      ell(bMx, 37, 11, 6, o.skin, { stroke: 'none' });
  }
  const len = o.beardLen ?? 24;
  const d = `M ${-R * 0.97} -8 C ${-R * 1.0} ${R * 0.55} ${-R * 0.62} ${R + len - 6} 0 ${R + len} C ${R * 0.62} ${R + len - 6} ${R * 1.0} ${R * 0.55} ${R * 0.97} -8 L ${R * 0.84} -6 C ${R * 0.82} 14 ${R * 0.6} 26 ${R * 0.38} 27 C ${R * 0.2} 22 ${R * 0.1} 21 0 22 C ${-R * 0.1} 21 ${-R * 0.2} 22 ${-R * 0.38} 27 C ${-R * 0.6} 26 ${-R * 0.82} 14 ${-R * 0.84} -6 Z`;
  return celShape(d, col, { sw: 3.1, light: L, shDepth: 9, rimW: 2.8, rimMul: 0.75 }) +
    ell(bMx, 36, 10, 5.5, o.skin, { stroke: 'none' });
}

// hair & head-wear ------------------------------------------------------------
function hairBack(o, R) {
  if (R !== 56) return g(withLW(1, () => hairBack(o, 56)), `scale(${(R / 56).toFixed(4)})`);
  let s = '';
  const h = o.hair, hw = o.headwear;
  const L = resolveLight(o);
  const turn = headTurnOf(o), ay = Math.abs(turn), fx = turn * R * 0.22, bx = -fx * 0.45;
  if (o.__hairOnly) { return hairBack({ ...o, __hairOnly: false, headwear: null, __onlyHair: true }, R); }
  const mwCloth = motionWave(o, 'hijab');
  if (o.__onlyHair) { /* skip cloth */ } else {
    if (hw === 'keffiyeh') {
      const kd = `M ${-R * 1.18} ${-R * 0.2} Q ${r(-R * 1.25 + bx * 0.25)} ${-R * 1.34} ${r(bx * 0.2)} ${-R * 1.34} Q ${r(R * 1.25 + bx * 0.25)} ${-R * 1.34} ${R * 1.18} ${-R * 0.2} C ${r(R * 1.15 + bx * 0.4 + mwCloth.mid * 0.5)} ${R * 0.65} ${r(R * 1.12 + bx * 0.5 + mwCloth.tip)} ${R * 1.15} ${r(R * 1.12 + bx * 0.5 + mwCloth.tip)} ${R * 1.45} Q ${r(bx * 0.5 + mwCloth.mid * 0.8)} ${R * 1.62 + mwCloth.flutter * 0.4} ${r(-R * 1.12 + bx * 0.5 + mwCloth.tip)} ${R * 1.45} C ${r(-R * 1.12 + bx * 0.5 + mwCloth.tip)} ${R * 1.15} ${r(-R * 1.15 + bx * 0.4 + mwCloth.mid * 0.5)} ${R * 0.65} ${-R * 1.18} ${-R * 0.2} Z`;
      s += celShape(kd, C.white, { sw: 3.7, light: L, shDepth: 12, rimW: 3.6 });
    }
    if (hw === 'hijab' || hw === 'hijabOld') {
      const col = o.hijabColor ?? C.white;
      const bCx = turn < -0.15 ? R * 0.5 : -R * 0.5 + bx * 0.5;
      if (o.bun) s += celShape(`M ${r(bCx - R * 0.26)} ${-R * 0.92} A ${R * 0.26} ${R * 0.26} 0 1 0 ${r(bCx + R * 0.26)} ${-R * 0.92} A ${R * 0.26} ${R * 0.26} 0 1 0 ${r(bCx - R * 0.26)} ${-R * 0.92} Z`, o.hijabColor ?? o.bunColor ?? '#6b5444', { sw: 3.2, light: L, shDepth: 8, rimW: 2.6 });
      const hd = `M ${-R * 1.14} ${R * 0.1} Q ${r(-R * 1.22 + bx * 0.2)} ${-R * 1.22} ${r(bx * 0.2)} ${-R * 1.24} Q ${r(R * 1.22 + bx * 0.2)} ${-R * 1.22} ${R * 1.14} ${R * 0.1} C ${r(R * 1.18 + bx * 0.4 + mwCloth.mid * 0.55)} ${R * 0.55} ${r(R * 1.2 + bx * 0.55 + mwCloth.tip * 0.95)} ${R * 0.85} ${r(R * 1.2 + bx * 0.55 + mwCloth.tip * 0.95)} ${R * 1.1} Q ${r(R * 0.6 + bx * 0.5 + mwCloth.tip * 0.45)} ${R * 1.25} ${r(R * 0.55 + bx * 0.4)} ${R * 0.85} L ${r(-R * 0.55 + bx * 0.4)} ${R * 0.85} Q ${r(-R * 0.6 + bx * 0.5 + mwCloth.tip * 0.45)} ${R * 1.25} ${r(-R * 1.2 + bx * 0.55 + mwCloth.tip * 0.95)} ${R * 1.1} C ${r(-R * 1.2 + bx * 0.55 + mwCloth.tip * 0.95)} ${R * 0.85} ${r(-R * 1.18 + bx * 0.4 + mwCloth.mid * 0.55)} ${R * 0.55} ${-R * 1.14} ${R * 0.1} Z`;
      s += celShape(hd, col, { sw: 3.7, light: L, shDepth: 12, rimW: 3.6 });
    }
  }
  if (o.__clothOnly) return s;
  const hcB = o.hairColor ?? C.hair;
  const Lh = hairRimLight(L, hcB);
  const covered = ['hijab', 'hijabOld', 'keffiyeh', 'burqa'].includes(hw);
  const mw = motionWave(o, 'hair');
  const hBox = [-140, -140, 280, 320];
  const cw = hairCapW(o) + 0.06;
  if (!covered) {
    if (h === 'long' || h === 'halfup') {
      const hLen = R * (o.hairLen ?? 1.75);
      const ld = `M ${r(-R * cw)} ${-R * 0.3} C ${-R * 1.2} ${-R * 1.25} ${R * 1.2} ${-R * 1.25} ${r(R * cw)} ${-R * 0.3} C ${r(R * 1.16 + bx * 0.3 + mw.mid * 0.65)} ${r(hLen * 0.48)} ${r(R * 1.20 + bx * 0.5 + mw.tip * 1.05)} ${r(hLen * 0.82)} ${r(R * 1.14 + bx * 0.6 + mw.tip)} ${r(hLen)} Q ${r(bx * 0.6 + mw.tip * 0.55)} ${r(hLen + R * 0.14 + mw.flutter * 0.5)} ${r(-R * 1.14 + bx * 0.6 + mw.tip)} ${r(hLen)} C ${r(-R * 1.20 + bx * 0.5 + mw.tip * 1.05)} ${r(hLen * 0.82)} ${r(-R * 1.16 + bx * 0.3 + mw.mid * 0.65)} ${r(hLen * 0.48)} ${r(-R * cw)} ${-R * 0.3} Z`;
      const strand = path(`M ${r(-R * 0.62 + bx * 0.4)} ${r(R * 0.25)} Q ${r(-R * 0.66 + bx * 0.5 + mw.mid * 0.5)} ${r(hLen * 0.6)} ${r(-R * 0.58 + bx * 0.6 + mw.tip * 0.85)} ${r(hLen - 10)} M ${r(R * 0.58 + bx * 0.4)} ${r(R * 0.28)} Q ${r(R * 0.64 + bx * 0.5 + mw.mid * 0.5)} ${r(hLen * 0.62)} ${r(R * 0.56 + bx * 0.6 + mw.tip * 0.85)} ${r(hLen - 12)}`, 'none', { stroke: mixHex(hcB, '#ffffff', 0.16), sw: 1.4, op: 0.45 });
      s += celShape(ld, hcB, { sw: 3.6, light: Lh, shDepth: 11, rimW: 2.2, rimMul: 0.7, box: hBox, inner: strand });
    }
    if (h === 'halfup') s += celShape(`M ${r(bx * 0.85 - R * 0.26)} ${-R * 1.04} A ${R * 0.26} ${R * 0.26} 0 1 0 ${r(bx * 0.85 + R * 0.26)} ${-R * 1.04} A ${R * 0.26} ${R * 0.26} 0 1 0 ${r(bx * 0.85 - R * 0.26)} ${-R * 1.04} Z`, hcB, { sw: 3.3, light: Lh, shDepth: 7, rimW: 2.0, rimMul: 0.65 });
    if (h === 'wavy') {
      const wd = `M ${r(-R * (cw + 0.04))} ${-R * 0.3} C ${-R * 1.24} ${-R * 1.25} ${R * 1.24} ${-R * 1.25} ${r(R * (cw + 0.04))} ${-R * 0.3} Q ${r(R * 1.34 + bx * 0.35 + mw.mid * 0.65)} ${R * 0.35} ${r(R * 1.18 + bx * 0.5 + mw.tip * 0.9)} ${R * 0.88} Q ${r(R * 0.95 + bx * 0.5 + mw.tip * 0.55)} ${R * 1.02} ${r(R * 0.68 + bx * 0.4 + mw.tip * 0.4)} ${R * 0.82} L ${r(-R * 0.68 + bx * 0.4 + mw.tip * 0.4)} ${R * 0.82} Q ${r(-R * 0.95 + bx * 0.5 + mw.tip * 0.55)} ${R * 1.02} ${r(-R * 1.18 + bx * 0.5 + mw.tip * 0.9)} ${R * 0.88} Q ${r(-R * 1.34 + bx * 0.35 + mw.mid * 0.65)} ${R * 0.35} ${r(-R * (cw + 0.04))} ${-R * 0.3} Z`;
      s += celShape(wd, hcB, { sw: 3.6, light: Lh, shDepth: 11, rimW: 2.2, rimMul: 0.7, box: hBox });
    }
    if (h === 'bob') {
      const bd = `M ${r(-R * (cw + 0.02))} ${-R * 0.3} C ${-R * 1.22} ${-R * 1.25} ${R * 1.22} ${-R * 1.25} ${r(R * (cw + 0.02))} ${-R * 0.3} Q ${r(R * 1.16 + bx * 0.3 + mw.mid * 0.45)} ${R * 0.25} ${r(R * 1.14 + bx * 0.4 + mw.tip * 0.5)} ${R * 0.62} Q ${r(R * 0.9 + bx * 0.4 + mw.tip * 0.35)} ${R * 0.76} ${r(R * 0.7 + bx * 0.3 + mw.tip * 0.25)} ${R * 0.6} L ${r(-R * 0.7 + bx * 0.3 + mw.tip * 0.25)} ${R * 0.6} Q ${r(-R * 0.9 + bx * 0.4 + mw.tip * 0.35)} ${R * 0.76} ${r(-R * 1.14 + bx * 0.4 + mw.tip * 0.5)} ${R * 0.62} Q ${r(-R * 1.16 + bx * 0.3 + mw.mid * 0.45)} ${R * 0.25} ${r(-R * (cw + 0.02))} ${-R * 0.3} Z`;
      s += celShape(bd, hcB, { sw: 3.6, light: Lh, shDepth: 10, rimW: 2.2, rimMul: 0.7, box: hBox });
    }
    if (h === 'bun') {
      const bc = bx * 0.9;
      const bd = `M ${r(bc - R * 0.34)} ${-R * 1.08} A ${R * 0.34} ${R * 0.34} 0 1 0 ${r(bc + R * 0.34)} ${-R * 1.08} A ${R * 0.34} ${R * 0.34} 0 1 0 ${r(bc - R * 0.34)} ${-R * 1.08} Z`;
      s += celShape(bd, hcB, { sw: 3.5, light: Lh, shDepth: 8, rimW: 2.0, rimMul: 0.65, inner: path(`M ${r(bc - R * 0.2)} ${-R * 0.86} Q ${r(bc)} ${-R * 0.8} ${r(bc + R * 0.2)} ${-R * 0.86}`, 'none', { sw: 1.3, stroke: mixHex(hcB, '#ffffff', 0.22), op: 0.5 }) });
    }
    if (h === 'lowbun') {
      const lc = turn < -0.15 ? R * 0.78 + bx * 0.2 : -R * 0.78 + bx * 0.4;
      s += celShape(`M ${r(lc - R * 0.3)} ${-R * 0.62} A ${R * 0.3} ${R * 0.26} 0 1 0 ${r(lc + R * 0.3)} ${-R * 0.62} A ${R * 0.3} ${R * 0.26} 0 1 0 ${r(lc - R * 0.3)} ${-R * 0.62} Z`, hcB, { sw: 3.4, light: Lh, shDepth: 8, rimW: 2.0, rimMul: 0.65 });
    }
    if (o.topknot && !hw) {
      const tkc = R * 0.05 + bx * 0.85;
      const kd = `M ${r(tkc - R * 0.3)} ${-R * 1.12} A ${R * 0.3} ${R * 0.3} 0 1 0 ${r(tkc + R * 0.3)} ${-R * 1.12} A ${R * 0.3} ${R * 0.3} 0 1 0 ${r(tkc - R * 0.3)} ${-R * 1.12} Z`;
      s += celShape(kd, hcB, { sw: 3.4, light: Lh, shDepth: 7, rimW: 2.0, rimMul: 0.65, inner: path(`M ${r(tkc - R * 0.17)} ${-R * 0.9} Q ${r(tkc)} ${-R * 0.84} ${r(tkc + R * 0.17)} ${-R * 0.9}`, 'none', { stroke: '#8a7a70', sw: 1.3, op: 0.5 }) });
    }
    if (h === 'ponytail') {
      const psd = turn > 0.15 ? -1 : 1;
      const pd = `M ${r(psd * R * 0.55)} ${-R * 0.85} C ${r(psd * R * 1.4)} ${-R * 0.95} ${r(psd * R * 1.54 + mw.mid * 0.8)} ${R * 0.2} ${r(psd * R * 1.18 + mw.tip * 1.3)} ${r(R * 1.0 - mw.lift * 0.3)} C ${r(psd * R * 1.12 + mw.mid * 0.75)} ${R * 0.5} ${r(psd * R * 0.95)} ${-R * 0.2} ${r(psd * R * 0.7)} ${-R * 0.45} Z`;
      s += celShape(pd, hcB, { sw: 3.4, light: Lh, shDepth: 9, rimW: 2.0, rimMul: 0.65, box: hBox }) + circ(psd * R * 0.78, -R * 0.72, R * 0.1, o.ribbon ?? '#d0342c', { sw: 1.9 });
    }
  }
  return s;
}

function hairFront(o, R) {
  let s = '';
  const h = o.hair, hw = o.headwear, hc = o.hairColor ?? C.hair;
  const L = resolveLight(o);
  const turn = headTurnOf(o), ay = Math.abs(turn), fx = turn * R * 0.22;
  const hCx = clamp(fx * 0.92, -R * 0.44, R * 0.44);
  const cw = hairCapW(o);
  const xL = -R * cw * (turn < 0 ? 1 - 0.04 * ay : 1), xR = R * cw * (turn > 0 ? 1 - 0.04 * ay : 1);
  const iL = xL * 0.90, iR = xR * 0.90;
  const mw = motionWave(o, 'hair');
  const hSheen = (col) => mixHex(typeof col === 'string' && col.startsWith('#') ? col : C.hair, '#ffffff', 0.28);
  const shineArc = (w = 0.6) => (o.noRim || h === 'bald') ? '' : path(`M ${r(-R * w * 0.72 + fx * 0.55)} ${r(-R * 0.80)} Q ${r(-R * w * 0.12 + fx * 0.55)} ${r(-R * 0.92)} ${r(R * w * 0.35 + fx * 0.55)} ${r(-R * 0.82)}`, 'none', { stroke: hSheen(hc), sw: 4.2, op: (L?.specOp ?? 0.2) * 1.15 });
  const hCel = (d, col = hc, extra = '') => celShape(d, col, { sw: 3.75, light: hairRimLight(L, col), shDepth: 9, rimW: 2.2, rimMul: 0.75, inner: extra });
  if (h === 'sidePart' || h === 'flat') {
    const v = o.volume ?? 1.08;
    const pn = clamp(hCx - R * 0.25 * (1 - 0.25 * ay), iL + R * 0.16, iR - R * 0.20);
    const pHi = clamp(hCx + R * 0.25, pn + R * 0.12, iR * 0.82), pLo = clamp(hCx - R * 0.52, iL * 0.88, pn - R * 0.08);
    const fMid = clamp(hCx * 0.85, iL * 0.4, iR * 0.4);
    const d = `M ${r(xL)} 4 C ${r(xL * 1.04)} ${-R * 0.8} ${r(-R * 0.58 + fx * 0.2)} ${-R * v * 1.06} ${r(fx * 0.25)} ${-R * v * 1.04} C ${r(R * 0.62 + fx * 0.2)} ${-R * v * 1.06} ${r(xR * 1.04)} ${-R * 0.82} ${r(xR)} 4 L ${r(iR)} 2 C ${r(iR)} ${-R * 0.25} ${r(iR * 0.91)} ${-R * 0.42} ${r(iR * 0.78)} ${-R * 0.5} ` +
      (h === 'sidePart' ? `C ${r(pHi)} ${-R * 0.62} ${r((pHi + pn) * 0.48)} ${-R * 0.66} ${r(pn)} ${-R * 0.5} C ${r((pn + pLo) * 0.5)} ${-R * 0.6} ${r(pLo)} ${-R * 0.52} ${r(iL * 0.88)} ${-R * 0.4} ` : `C ${r(fMid + R * 0.3)} ${-R * 0.58} ${r(fMid - R * 0.3)} ${-R * 0.58} ${r(iL * 0.78)} ${-R * 0.5} `) +
      `C ${r(iL * 0.98)} ${-R * 0.3} ${r(iL)} ${-R * 0.1} ${r(iL)} 2 Z`;
    s += hCel(d, hc, shineArc(0.65));
  }
  if (['long', 'bob', 'bun', 'lowbun', 'ponytail', 'braid', 'wavy', 'halfup'].includes(h) && !['hijab', 'hijabOld', 'burqa'].includes(hw)) {
    const fr = o.fringe ?? (h === 'bob');
    const cL = clamp(hCx - R * 0.35, iL * 0.72, iR * 0.35), cR = clamp(hCx + R * 0.35, iL * 0.35, iR * 0.72);
    const d = `M ${r(xL)} ${R * 0.15} C ${r(xL * 1.05)} ${-R * 0.9} ${r(-R * 0.58 + fx * 0.2)} ${-R * 1.12} ${r(fx * 0.25)} ${-R * 1.1} C ${r(R * 0.58 + fx * 0.2)} ${-R * 1.12} ${r(xR * 1.05)} ${-R * 0.9} ${r(xR)} ${R * 0.15} L ${r(iR)} ${R * 0.1} C ${r(iR)} ${-R * 0.3} ${r(iR * 0.83)} ${-R * 0.5} ` +
      (fr ? `${r(iR * 0.66)} ${-R * 0.42} L ${r(iL * 0.66)} ${-R * 0.42} C ${r(iL * 0.83)} ${-R * 0.5} ` : `${r(cR)} ${-R * 0.62} C ${r(hCx + R * 0.15)} ${-R * 0.7} ${r(hCx + R * 0.04)} ${-R * 0.72} ${r(hCx)} ${-R * 0.7} C ${r(hCx - R * 0.04)} ${-R * 0.72} ${r(hCx - R * 0.15)} ${-R * 0.7} ${r(cL)} ${-R * 0.62} C ${r(iL * 0.83)} ${-R * 0.5} `) +
      `${r(iL)} ${-R * 0.3} ${r(iL)} ${R * 0.1} Z`;
    const partLine = !fr ? path(`M ${r(hCx * 0.55)} ${-R * 1.08} Q ${r(hCx * 0.82)} ${-R * 0.9} ${r(hCx)} ${-R * 0.72}`, 'none', { sw: 1.25, stroke: hSheen(hc), op: 0.45 }) : '';
    s += hCel(d, hc, shineArc(0.75) + partLine);
  }
  if (hw === 'mathal') { // farmer's wide bamboo/straw hat
    const md = `M ${-R * 1.55} ${-R * 0.55} Q 0 ${-R * 1.75} ${R * 1.55} ${-R * 0.55} Q 0 ${-R * 0.75} ${-R * 1.55} ${-R * 0.55} Z`;
    let weave = ''; for (let i = -3; i <= 3; i++) weave += line(i * R * 0.1, -R * (1.1 - Math.abs(i) * 0.015), i * R * 0.42, -R * 0.68, { stroke: '#a98336', sw: 1.2 });
    s += celShape(md, '#d9b35c', { sw: 3.6, light: L, shDepth: 12, rimW: 3.4, inner: weave });
  }
  if (hw === 'hat') {
    const hd = `M ${-R * 1.3} ${-R * 0.55} Q 0 ${-R * 0.7} ${R * 1.3} ${-R * 0.55} L ${R * 0.7} ${-R * 0.62} Q ${R * 0.7} ${-R * 1.35} 0 ${-R * 1.35} Q ${-R * 0.7} ${-R * 1.35} ${-R * 0.7} ${-R * 0.62} Z`;
    s += celShape(hd, o.hatColor ?? '#8a6a45', { sw: 3.6, light: L, shDepth: 11, rimW: 3.2, inner: path(`M ${-R * 0.7} ${-R * 0.8} Q 0 ${-R * 0.9} ${R * 0.7} ${-R * 0.8}`, 'none', { stroke: '#5a3a20', sw: 5 }) });
  }
  if (h === 'short') {
    s += hCel(`M ${r(xL * 0.98)} 0 C ${r(xL * 1.02)} ${-R * 0.85} ${r(-R * 0.55 + fx * 0.2)} ${-R * 1.05} ${r(fx * 0.25)} ${-R * 1.03} C ${r(R * 0.55 + fx * 0.2)} ${-R * 1.05} ${r(xR * 1.02)} ${-R * 0.85} ${r(xR * 0.98)} 0 L ${r(iR)} -2 C ${r(iR * 0.94)} ${-R * 0.42} ${r(hCx + R * 0.45)} ${-R * 0.58} ${r(hCx)} ${-R * 0.6} C ${r(hCx - R * 0.45)} ${-R * 0.58} ${r(iL * 0.94)} ${-R * 0.42} ${r(iL)} -2 Z`, hc, shineArc(0.6));
  }
  if (h === 'tuft') {
    const tC = clamp(hCx * 0.9, -R * 0.36, R * 0.36);
    s += hCel(`M ${r(xL)} 2 C ${r(xL * 1.04)} ${-R * 0.88} ${r(-R * 0.58 + fx * 0.2)} ${-R * 1.12} ${r(fx * 0.25)} ${-R * 1.12} C ${r(R * 0.58 + fx * 0.2)} ${-R * 1.12} ${r(xR * 1.04)} ${-R * 0.88} ${r(xR)} 2 L ${r(iR)} -2 C ${r(iR * 0.93)} ${-R * 0.42} ${r(tC + R * 0.52)} ${-R * 0.58} ${r(tC + R * 0.14)} ${-R * 0.52} Q ${r(tC + R * 0.04)} ${-R * 0.34} ${r(tC - R * 0.14)} ${-R * 0.42} Q ${r(tC - R * 0.28)} ${-R * 0.56} ${r(tC - R * 0.45)} ${-R * 0.52} C ${r(tC - R * 0.72)} ${-R * 0.48} ${r(iL * 0.95)} ${-R * 0.35} ${r(iL)} -2 Z`, hc, shineArc(0.65));
  }
  if (h === 'messy') {
    const mC = clamp(hCx * 0.8, -R * 0.34, R * 0.34);
    s += hCel(`M ${r(xL)} 4 C ${r(xL * 1.06)} ${-R * 0.7} ${r(-R * 0.78 + fx * 0.2)} ${-R * 1.15} ${r(-R * 0.35 + fx * 0.3)} ${-R * 1.06} L ${r(-R * 0.15 + fx * 0.35)} ${-R * 1.24} L ${r(R * 0.08 + fx * 0.35)} ${-R * 1.08} L ${r(R * 0.32 + fx * 0.3)} ${-R * 1.22} C ${r(R * 0.75 + fx * 0.2)} ${-R * 1.1} ${r(xR * 1.06)} ${-R * 0.7} ${r(xR)} 4 L ${r(iR)} 0 C ${r(iR * 0.9)} ${-R * 0.4} ${r(mC + R * 0.55)} ${-R * 0.55} ${r(mC + R * 0.25)} ${-R * 0.44} L ${r(mC + R * 0.05)} ${-R * 0.62} L ${r(mC - R * 0.15)} ${-R * 0.42} L ${r(mC - R * 0.4)} ${-R * 0.58} C ${r(mC - R * 0.68)} ${-R * 0.48} ${r(iL * 0.93)} ${-R * 0.34} ${r(iL)} 0 Z`, hc, shineArc(0.6));
  }
  if (h === 'curly') {
    const n = 15, cr = R * 0.24;
    let base = '';
    base += path(`M ${r(xL)} 6 C ${r(xL * 1.03)} ${-R * 0.95} ${r(xR * 1.03)} ${-R * 0.95} ${r(xR)} 6 L ${r(iR)} 0 C ${r(R * 0.7 + fx * 0.3)} ${-R * 0.5} ${r(-R * 0.7 + fx * 0.3)} ${-R * 0.5} ${r(iL)} 0 Z`, hc, { sw: 0, stroke: 'none' });
    for (let i = 0; i <= n; i++) {
      const t = Math.PI * (1.0 + (i / n) * 1.0);
      const rr = R * 0.92 * (cw / 1.0);
      base += circ(Math.cos(t) * rr, Math.sin(t) * rr * 0.95 - 4, cr * (i % 2 ? 0.95 : 1.1), hc, { sw: 3.1 });
    }
    for (let i = 0; i < 6; i++) base += circ(clamp(-R * 0.55 + i * R * 0.22 + fx * 0.7, iL * 0.85, iR * 0.85), -R * 0.55 - (i % 2) * 3, cr * 0.95, hc, { sw: 2.2 });
    if (turn >= -0.58) base += circ(xL * 0.98, -R * 0.05, cr * 0.85, hc, { sw: 2.8 });
    if (turn <= 0.58) base += circ(xR * 0.98, -R * 0.05, cr * 0.85, hc, { sw: 2.8 });
    s += base;
  }
  if (h === 'bald') {
    const bc = o.hairColor ?? C.grey;
    const Lbald = hairRimLight(L, bc);
    for (const sd of [-1, 1]) {
      if (sd * turn > 0.58) continue;
      const sxB = sd < 0 ? Math.abs(xL) : Math.abs(xR);
      const bd = `M ${r(sd * sxB * 0.93)} ${R * 0.25} C ${r(sd * sxB * 1.12)} ${R * 0.05} ${r(sd * sxB * 1.12)} ${-R * 0.35} ${r(sd * sxB * 0.95)} ${-R * 0.5} C ${r(sd * sxB * 1.02)} ${-R * 0.62} ${r(sd * sxB * 0.88)} ${-R * 0.78} ${r(sd * sxB * 0.72)} ${-R * 0.72} C ${r(sd * sxB * 0.82)} ${-R * 0.5} ${r(sd * sxB * 0.86)} ${-R * 0.1} ${r(sd * sxB * 0.8)} ${R * 0.2} Z`;
      s += celShape(bd, bc, { sw: 3.0, light: Lbald, shDepth: 6, rimW: 1.8, inner: path(`M ${r(sd * sxB * 0.98)} ${-R * 0.3} L ${r(sd * sxB * 0.88)} ${-R * 0.2} M ${r(sd * sxB * 1.0)} ${-R * 0.02} L ${r(sd * sxB * 0.9)} ${R * 0.05}`, 'none', { stroke: C.greyDark, sw: 1.25 }) });
    }
  }
  // ---- headwear front pieces
  if (h === 'pigtails') {
    const Lpg = hairRimLight(L, hc);
    for (const sd of [-1, 1]) {
      const pxS = sd < 0 ? Math.abs(xL) : Math.abs(xR);
      const pd = `M ${r(sd * pxS * 0.9)} ${-R * 0.35} C ${r(sd * pxS * 1.44 + mw.mid * 0.55)} ${-R * 0.5} ${r(sd * pxS * 1.5 + mw.tip * 0.8)} ${R * 0.32} ${r(sd * pxS * 1.2 + mw.tip)} ${r(R * 0.55 - mw.lift * 0.25)} C ${r(sd * pxS * 1.08 + mw.mid * 0.45)} ${R * 0.25} ${r(sd * pxS * 1.02)} 0 ${r(sd * pxS * 0.96)} ${-R * 0.1} Z`;
      s += celShape(pd, hc, { sw: 3.4, light: Lpg, shDepth: 7, rimW: 2.0, rimMul: 0.7 });
      s += ell(sd * pxS * 1.02, -R * 0.34, 7, 9, o.ribbon ?? '#d0342c', { sw: 1.9 });
    }
    s += hCel(`M ${r(xL)} 4 C ${r(xL * 1.04)} ${-R * 0.85} ${r(-R * 0.55 + fx * 0.2)} ${-R * 1.1} ${r(fx * 0.25)} ${-R * 1.08} C ${r(R * 0.55 + fx * 0.2)} ${-R * 1.1} ${r(xR * 1.04)} ${-R * 0.85} ${r(xR)} 4 L ${r(iR)} 2 C ${r(iR * 0.95)} ${-R * 0.4} ${r(hCx + R * 0.55)} ${-R * 0.58} ${r(hCx + R * 0.05)} ${-R * 0.55} L ${r(hCx)} ${-R * 0.72} L ${r(hCx - R * 0.05)} ${-R * 0.55} C ${r(hCx - R * 0.55)} ${-R * 0.58} ${r(iL * 0.95)} ${-R * 0.4} ${r(iL)} 2 Z`, hc, shineArc(0.65));
  }
  if (hw === 'cap') {
    const cc = o.capColor ?? '#2d3340';
    const cDir = turn < -0.15 ? -1 : 1;
    s += celShape(`M ${r(xL * 0.98)} ${-R * 0.3} C ${r(xL)} ${-R * 1.2} ${r(xR)} ${-R * 1.2} ${r(xR * 0.98)} ${-R * 0.3} Z`, cc, { sw: 3.6, light: L, shDepth: 11, rimW: 3.2 });
    s += celShape(`M ${r(-cDir * R * 0.98)} ${-R * 0.34} Q 0 ${-R * 0.2} ${r(cDir * R * 1.3)} ${-R * 0.26} Q ${r(cDir * R * 1.2)} ${-R * 0.12} ${r(cDir * R * 0.6)} ${-R * 0.12} Q 0 ${-R * 0.18} ${r(-cDir * R * 0.98)} ${-R * 0.24} Z`, cc, { sw: 3.2, light: L, shDepth: 6, rimW: 2.2 });
  }
  if (hw === 'tupi') {
    const tAp = hCx * 0.35;
    const td = `M ${r(xL * 0.8)} ${-R * 0.52} Q ${r(xL * 0.82)} ${-R * 1.16} ${r(tAp)} ${-R * 1.18} Q ${r(xR * 0.82)} ${-R * 1.16} ${r(xR * 0.8)} ${-R * 0.52} Q ${r(tAp)} ${-R * 0.66} ${r(xL * 0.8)} ${-R * 0.52} Z`;
    s += celShape(td, C.white, { sw: 3.6, light: L, shDepth: 10, rimW: 3.0, inner: path(`M ${r(xL * 0.76)} ${-R * 0.66} Q ${r(tAp)} ${-R * 0.8} ${r(xR * 0.76)} ${-R * 0.66}`, 'none', { sw: 1.3, op: 0.48 }) });
  }
  if (hw === 'pagri') {
    const pc = o.pagriColor ?? '#f8f5ea', pt = o.pagriTrim ?? '#d4af37';
    const tAp = hCx * 0.28;
    // Main voluminous wrapped turban crown (cleanly above ears, no sideburn bleed)
    const pd = `M ${r(xL * 1.04)} ${-R * 0.38} C ${r(xL * 1.24)} ${-R * 0.94} ${r(xL * 0.74)} ${-R * 1.48} ${r(tAp)} ${-R * 1.44} C ${r(xR * 0.74)} ${-R * 1.48} ${r(xR * 1.24)} ${-R * 0.94} ${r(xR * 1.04)} ${-R * 0.38} Q ${r(tAp)} ${-R * 0.62} ${r(xL * 1.04)} ${-R * 0.38} Z`;
    const folds = path(`M ${r(xL * 0.96)} ${-R * 0.58} Q ${r(tAp)} ${-R * 0.88} ${r(xR * 0.96)} ${-R * 0.58}`, 'none', { stroke: pt, sw: 3.4, op: 0.9 })
      + path(`M ${r(xL * 0.92)} ${-R * 0.82} Q ${r(tAp - R * 0.12)} ${-R * 1.18} ${r(xR * 0.76)} ${-R * 1.02} M ${r(xL * 0.78)} ${-R * 1.04} Q ${r(tAp + R * 0.14)} ${-R * 1.32} ${r(xR * 0.94)} ${-R * 0.78}`, 'none', { sw: 2.1, op: 0.52 });
    s += celShape(pd, pc, { sw: 3.6, light: L, shDepth: 12, rimW: 3.2, inner: folds });
    // Inner tupi dome peek at top
    s += celShape(`M ${r(xL * 0.44)} ${-R * 1.26} Q ${r(tAp)} ${-R * 1.56} ${r(xR * 0.44)} ${-R * 1.26} Q ${r(tAp)} ${-R * 1.36} ${r(xL * 0.44)} ${-R * 1.26} Z`, '#ffffff', { sw: 2.8, light: L, shDepth: 7, rimW: 2.2 });
  }
  if (hw === 'headband') {
    const cid = uid('hb');
    const pid = uid('chk');
    const mwG = motionWave(o, 'gamchha');
    s += `<defs><pattern id="${pid}" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#c9352b"/><rect x="0" y="0" width="3" height="9" fill="#f4efe3" opacity=".85"/><rect x="0" y="5" width="9" height="1.6" fill="#7e1d18" opacity=".6"/></pattern><clipPath id="${cid}"><circle cx="0" cy="0" r="${R + 2}"/></clipPath></defs>`;
    s += g(path(`M ${-R - 4} ${-R * 0.66} Q 0 ${-R * 0.78} ${R + 4} ${-R * 0.66} L ${R + 4} ${-R * 0.38} Q 0 ${-R * 0.5} ${-R - 4} ${-R * 0.38} Z`, `url(#${pid})`, { sw: 3.4 }), null, { clip: `url(#${cid})` });
    s += path(`M ${-R - 1} ${-R * 0.66} Q 0 ${-R * 0.78} ${R + 1} ${-R * 0.66} M ${R + 1} ${-R * 0.38} Q 0 ${-R * 0.5} ${-R - 1} ${-R * 0.38}`, 'none', { sw: 3.0 });
    // curved S-wave gamchha knot tails anchored with a clean knot ellipse
    const t1 = `M ${R * 0.90} ${-R * 0.56} Q ${r(R * 1.15 + mwG.mid * 0.6)} ${r(-R * 0.54 + mwG.flutter * 0.6)} ${r(R * 1.38 + mwG.tip)} ${r(-R * 0.38 - mwG.lift * 0.25)} L ${r(R * 1.26 + mwG.tip * 0.95)} ${r(-R * 0.22 - mwG.lift * 0.15)} Q ${r(R * 1.08 + mwG.mid * 0.45)} ${r(-R * 0.38)} ${R * 0.88} ${-R * 0.44} Z`;
    const t2 = `M ${R * 0.88} ${-R * 0.48} Q ${r(R * 1.08 + mwG.mid * 0.75)} ${r(-R * 0.26)} ${r(R * 1.22 + mwG.tip * 1.2)} ${r(-R * 0.02 - mwG.lift * 0.15)} L ${r(R * 1.06 + mwG.tip * 1.12)} ${r(R * 0.04)} Q ${r(R * 0.96 + mwG.mid * 0.6)} ${r(-R * 0.20)} ${R * 0.84} ${-R * 0.42} Z`;
    s += celShape(t1, `url(#${pid})`, { sw: 2.8, light: L, shDepth: 5, rimW: 2.0 }) + celShape(t2, `url(#${pid})`, { sw: 2.8, light: L, shDepth: 5, rimW: 2.0 }) + ell(R * 0.92, -R * 0.49, 6.2, 5.2, '#c9352b', { sw: 2.4 });
  }
  if (hw === 'keffiyeh') {
    const mid = uid('kf');
    const oCx = clamp(fx * 0.85, -R * 0.36, R * 0.36), oRx = R * (0.84 - 0.06 * ay);
    const kd = `M ${-R * 1.08} ${R * 0.55} L ${-R * 1.08} ${-R * 0.1} A ${R * 1.08} ${R * 1.12} 0 0 1 ${R * 1.08} ${-R * 0.1} L ${R * 1.08} ${R * 0.55} Z`;
    s += `<defs><mask id="${mid}"><rect x="${-R * 2}" y="${-R * 2}" width="${R * 4}" height="${R * 4}" fill="#fff"/><ellipse cx="${r(oCx)}" cy="${R * 0.18}" rx="${r(oRx)}" ry="${R * 0.98}" fill="#000"/></mask></defs>`;
    s += celShape(kd, C.white, { sw: 3.7, light: L, shDepth: 11, rimW: 3.4, mask: `url(#${mid})` });
    s += path(`M ${r(oCx - oRx)} ${R * 0.3} C ${r(oCx - oRx * 1.02)} ${-R * 0.95} ${r(oCx + oRx * 1.02)} ${-R * 0.95} ${r(oCx + oRx)} ${R * 0.3}`, 'none', { sw: 2.6 });
    s += path(`M ${r(oCx * 0.4 - R * 0.5)} ${-R * 0.98} Q ${r(oCx * 0.4)} ${-R * 1.08} ${r(oCx * 0.4 + R * 0.5)} ${-R * 0.98}`, 'none', { sw: 1.3, op: 0.45 });
  }
  if (hw === 'hijab' || hw === 'hijabOld') {
    const col = o.hijabColor ?? C.white;
    const mid = uid('hj');
    const oCx = clamp(fx * 0.85, -R * 0.36, R * 0.36), oRx = R * (0.83 - 0.06 * ay);
    const hd = `M ${-R * 1.1} ${R * 0.75} L ${-R * 1.1} ${-R * 0.05} A ${R * 1.1} ${R * 1.15} 0 0 1 ${R * 1.1} ${-R * 0.05} L ${R * 1.1} ${R * 0.75} Z`;
    s += `<defs><mask id="${mid}"><rect x="${-R * 2}" y="${-R * 2}" width="${R * 4}" height="${R * 4}" fill="#fff"/><ellipse cx="${r(oCx)}" cy="${R * 0.2}" rx="${r(oRx)}" ry="${R * 0.95}" fill="#000"/></mask></defs>`;
    s += celShape(hd, col, { sw: 3.7, light: L, shDepth: 11, rimW: 3.4, mask: `url(#${mid})`, inner: path(`M ${r(oCx - oRx * 1.14)} ${-R * 0.35} Q ${r(oCx - oRx * 1.08)} ${R * 0.2} ${r(oCx - oRx * 1.16)} ${R * 0.6} M ${r(oCx + oRx * 1.1)} ${-R * 0.3} Q ${r(oCx + oRx * 1.06)} ${R * 0.22} ${r(oCx + oRx * 1.14)} ${R * 0.58}`, 'none', { sw: 1.25, op: 0.32 }) });
    s += path(`M ${r(oCx - oRx)} ${R * 0.55} C ${r(oCx - oRx * 1.03)} ${-R * 0.95} ${r(oCx + oRx * 1.03)} ${-R * 0.95} ${r(oCx + oRx)} ${R * 0.55}`, 'none', { sw: 2.5 });
    if (o.frontHair) s += path(`M ${r(oCx - oRx * 0.84)} ${-R * 0.42} Q ${r(oCx)} ${-R * 0.9} ${r(oCx + oRx * 0.84)} ${-R * 0.42} Q ${r(oCx)} ${-R * 0.66} ${r(oCx - oRx * 0.84)} ${-R * 0.42} Z`, o.frontHair, { sw: 2.0 });
  }
  return s;
}

const PF = require('./profile')({ path, circ, ell, line, rect, g, uid, r, clamp, mixHex, celShape, resolveLight, motionWave, C });
/** the head exactly from the side; dir -1 | 1. Mirrored, except for the marks that must stay readable */
function headProfile(o, R, ex, sd, mode) {
  return g(withLW(1, () => {
    const L0 = resolveLight(o);
    const L = L0 ? { ...L0, dir: (L0.dir ?? -1) * sd, rimDir: (L0.rimDir ?? L0.dir ?? -1) * sd } : null;
    const art = g(PF.head({ ...o, light: L, __sd: sd, __drag: -(o.drag ?? o.vel ?? 0) * 15 * sd }, ex, mode), `scale(${sd} 1)`);
    if (mode === 'back') return art;
    const fx = [...new Set([...(ex.fx ?? []), ...[].concat(o.fx ?? [])])].filter(x => x !== 'blush_glow');
    return art + (fx.length ? drawFaceFX(fx, 56) : '');
  }), `scale(${(R / 56).toFixed(4)})`);
}
function head(o, R, ex) {
  if (R !== 56) return g(withLW(1, () => head(o, 56, ex)), `scale(${(R / 56).toFixed(4)})`);
  let s = '';
  const L = resolveLight(o);
  const turn = headTurnOf(o);
  s += hairBack({ ...o, __clothOnly: !o.__withHairBack }, R);
  // ears (foreshorten/hide far ear on strong turn; cel-shaded with thinner inner line)
  if (!['hijab', 'hijabOld', 'keffiyeh'].includes(o.headwear)) {
    for (const sd of [-1, 1]) {
      if (sd * turn > 0.55) continue;
      const exE = sd * R * (Math.abs(turn) > 0.25 ? 0.93 : 0.98);
      const ed = `M ${r(exE - 8.5)} 6 A 8.5 11 0 1 0 ${r(exE + 8.5)} 6 A 8.5 11 0 1 0 ${r(exE - 8.5)} 6 Z`;
      s += celShape(ed, o.skin, { sw: 3.1, light: L, shDepth: 5, rimW: 2.2, inner: path(`M ${r(exE)} 1 Q ${r(exE + sd * 4)} 6 ${r(exE)} 11`, 'none', { sw: 1.2, op: 0.65 }) });
    }
  }
  const hdPath = headShape(R, o.headShape);
  const specHi = (L && !o.noRim && !o.hair) ? ell(r((L.dir ?? -1) * R * 0.28), r(-R * 0.58), 11, 5, '#fffaf0', { stroke: 'none', op: r(clamp(L.specOp * 1.1, 0.12, 0.35)) }) : '';
  // crisp 2-tone cel-shaded head with rim light & heavier outer silhouette contour
  s += celShape(hdPath, o.skin, {
    sw: 3.9,
    light: L,
    shDepth: 16,
    shY: 7.0,
    shMul: 1.32,
    rimW: L?.hasLamp || L?.time === 'night' ? 5.2 : 3.5,
    inner: path(`M ${-R * 0.54} ${R * 0.78} Q 0 ${R * 1.02} ${R * 0.54} ${R * 0.78}`, 'none', { stroke: C.ink, sw: 3.0, op: 0.08 }) + specHi,
  });
  s += hairFront(o, R);
  s += face(o, R, ex);
  if (o.earrings && !['hijab', 'hijabOld', 'keffiyeh', 'burqa'].includes(o.headwear)) for (const sd of [-1, 1]) if (sd * turn <= 0.55) s += circ(sd * R * 0.98, 20, 3.4, '#e3b23c', { sw: 1.25 });
  if (o.niqab) s += celShape(`M ${-R * 0.86} ${R * 0.05} L ${R * 0.86} ${R * 0.05} C ${R * 0.84} ${R * 0.8} ${R * 0.4} ${R * 1.05} 0 ${R * 1.06} C ${-R * 0.4} ${R * 1.05} ${-R * 0.84} ${R * 0.8} ${-R * 0.86} ${R * 0.05} Z`, o.niqab === true ? '#1f1d22' : o.niqab, { sw: 3.4, light: L, shDepth: 11, rimW: 3.0 });
  const fxList = [...new Set([...(ex.fx ?? []), ...[].concat(o.fx ?? [])])];
  if (fxList.length) s += drawFaceFX(fxList, R);
  return s;
}

// -------------------------------------------------------------- the body ---
const POSES = {
  down: [8, 4], hold: [14, -70], point: [78, 88], pointing: [78, 88], wave: [140, 168], phone: [108, -134],
  akimbo: [40, -45], chin: [14, -150], pray: [18, -60], shrug: [55, 140], fold: [10, -80],
  crossed_arms: [16, -78], stretch: [152, 168], rub_eyes: [20, -155], present: [68, 74],
  watch: [26, -110], write: [24, -68], laptop: [18, -78],
};

/** a hand at the end of the forearm: the wrist is at (0,0), the fingers run towards +y. Every finger is its own rounded limb. */
const FINGERS = { count1: [0, 1, 0, 0, 0], count2: [0, 1, 1, 0, 0], count3: [0, 1, 1, 1, 0], count4: [0, 1, 1, 1, 1], count5: [1, 1, 1, 1, 1], open_palm: [1, 1, 1, 1, 1], stop: [1, 1, 1, 1, 1], pointing: [0, 1, 0, 0, 0], thumbs_up: [1, 0, 0, 0, 0], rock: [0, 1, 0, 0, 1], pinky: [0, 0, 0, 0, 1], gun: [1, 1, 0, 0, 0], claw: [1, 1, 1, 1, 1] };
function drawHand(hx, hy, side, shape, skin, ang = 0) {
  const t = -side, at = (i) => `translate(${r(hx)} ${r(hy)}) rotate(${r(i)})`;             // t: the thumb sits on the inner side
  const F = FINGERS[shape], crease = (d, op = 0.55) => path(d, 'none', { sw: 1.3, op });
  let h = '';
  if (F) {
    const flat = shape === 'open_palm' || shape === 'stop' || shape === 'count5', parts = [[[[0, 0.5], [0, 5.6]], skin, 7.6]];
    const L = [0, 9.6, 10.8, 9.8, 7.6], X = [0, 3.5, 1.2, -1.15, -3.4], A = [0, 10, 3, -4, -12];
    parts[0] = [[[0, 1], [0, 5]], skin, 9];
    for (let i = 4; i >= 1; i--) if (F[i]) { const a = (flat ? A[i] * 1.5 : A[i]) * Math.PI / 180 * t, x = X[i] * t; parts.push([[[x, 7], [x + Math.sin(a) * L[i], 7 + Math.cos(a) * L[i]]], skin, 2.6]); }
    if (F[0]) parts.push(shape === 'thumbs_up' ? [[[side * 2, 3], [side * 6, 2], [side * 12, 2.6]], skin, 3.2] : [[[t * 3, 3], [t * 7.4, 6.4], [t * 9.6, 10.4]], skin, 2.8]);
    h = limbs(parts);
    const folded = [1, 2, 3, 4].filter(i => !F[i]);
    if (folded.length) h += path(folded.map(i => `M ${r(X[i] * t - 1)} 8.2 Q ${r(X[i] * t)} 9.2 ${r(X[i] * t + 1)} 8.2`).join(' '), 'none', { sw: 1.2, op: 0.7 });   // knuckles of the folded fingers
    if (!F[0]) h += crease(`M ${r(t * 4.2)} 3.6 Q ${r(t * 1.4)} 4 ${r(t * -0.4)} 6`, 0.7);                                                                              // thumb folded over the palm
    if (shape === 'thumbs_up') h += crease(`M ${-3 * side} 8.6 L ${0.5 * side} 8.6 M ${-3 * side} 6 L ${1 * side} 6`);
  } else if (shape === 'fist') {
    h = path(`M -4.4 0.6 Q -5.8 4 -5 8.2 Q -2.4 11.4 0.4 10.8 Q 4.4 11.2 5.2 7.4 Q 5.8 3.4 4.4 0.6 Z`, skin, { sw: 1.8 }) + crease('M -2.5 10.4 L -2.3 7.6 M 0 10.8 L 0.1 7.6 M 2.5 10.4 L 2.5 7.6') + limbs([[[[t * 4.4, 4], [t * -1.2, 6.2]], skin, 2.6]]);
  } else if (shape === 'grip') {
    h = path('M -4.6 0 Q -5.6 4 -4.8 8.4 L 4.8 8.4 Q 5.6 4 4.6 0 Z', skin, { sw: 1.8 }) + [-3.3, -1.1, 1.1, 3.3].map(x => ell(x, 8.2, 1.5, 2.5, skin, { sw: 1.4 })).join('') + limbs([[[[t * 4.2, 2.6], [t * 6, 6.4]], skin, 2.6]]);
  } else if (shape === 'pinch') {
    h = limbs([[[[0, 0.5], [0, 5]], skin, 7], [[[t * -2.6, 6], [t * -3, 11]], skin, 2.4], [[[t * -0.8, 6], [t * -0.6, 11.6]], skin, 2.4], [[[t * 1.6, 6], [t * 4.6, 10], [t * 4.2, 13]], skin, 2.5], [[[t * 3.2, 3], [t * 6.4, 8], [t * 4.8, 12.6]], skin, 2.6]]);
  } else if (shape === 'flat') {
    h = limbs([[[[0, 0.5], [0, 6]], skin, 6.4], [[[-1.5, 6], [-1.2, 13.5]], skin, 2.8], [[[1.5, 6], [1.2, 14]], skin, 2.8], [[[t * 2.6, 3], [t * 3.8, 8.4]], skin, 2.4]]) + crease('M 0 6 L 0 13');
  } else {
    h = path(`M -3.2 0 L 3.2 0 L ${3.8 * -t} 4 Q ${4.2 * -t} 9 ${1.5 * -t} 12.5 Q 0 13.5 ${2.4 * t} 11.5 L ${3.2 * t} 7 Q ${5.4 * t} 7.5 ${5.2 * t} 4.5 Q ${4.2 * t} 2 ${3.2 * t} 0 Z`, skin, { sw: 1.7 }) +
        crease(`M ${0.4 * -t} 7 Q ${0.8 * -t} 10 ${0.2 * -t} 12.2 M ${2.2 * -t} 7.4 Q ${2.4 * -t} 9.4 ${1.8 * -t} 11`, 0.42);
  }
  return g(F || shape === 'fist' || shape === 'grip' || shape === 'flat' || shape === 'pinch' ? g(h, `scale(${F ? 1.28 : 1.16})`) : h, at(ang));
}
/** thumb and fingertips that close over a thing held in one hand */
const gripOver = (hand, side, skin, ang) => g(limbs([[[[side * -5.2, 1.5], [side * -1.4, 5.2]], skin, 3.0]]) + [0, 1, 2].map(i => ell(side * 5.2, 1.8 + i * 3.1, 2.7, 1.75, skin, { sw: 1.55 })).join(''), `translate(${r(hand[0])} ${r(hand[1])}) rotate(${r(ang)})`);
/** visible curled fingers wrapping INWARD onto the left/right edges of a two-hand cradled prop */
const edgeGripOver = (hand, side, skin) => {
  // side = -1 for LEFT edge (fingers curl RIGHTWARD +x onto front), +1 for RIGHT edge (fingers curl LEFTWARD -x)
  const dir = -side;
  return g(
    ell(dir * 3.4, -4.4, 3.1, 2.0, skin, { sw: 1.65 }) +
    ell(dir * 4.0,  0.0, 3.3, 2.0, skin, { sw: 1.65 }) +
    ell(dir * 3.4,  4.4, 3.0, 1.9, skin, { sw: 1.65 }) +
    ell(dir * 0.6, -7.8, 2.4, 3.0, skin, { sw: 1.55 }),
    `translate(${r(hand[0])} ${r(hand[1])})`
  );
};

function arm(side, pose, sx, sy, o) {
  const [b1, b2] = Array.isArray(pose) ? pose : (POSES[pose] ?? POSES.down), rs = pose === 'down' ? (o.restSpread ?? [0, 0]) : [0, 0];
  const a1 = b1 + rs[0], a2 = b2 + rs[1];
  const L1 = 42 * (o.armScale ?? 1), L2 = 38 * (o.armScale ?? 1);
  const rad = (a) => (a * Math.PI) / 180;
  const ex = sx + side * Math.sin(rad(a1)) * L1, ey = sy + Math.cos(rad(a1)) * L1;
  const hx = ex + side * Math.sin(rad(a2)) * L2, hy = ey + Math.cos(rad(a2)) * L2;
  const wx = ex + (hx - ex) * 0.80, wy = ey + (hy - ey) * 0.80; // sleeve ends cleanly at wrist
  const sleeve = o.sleeve === 'skin' ? o.skin : (o.sleeve ?? o.top);
  const handShape = side < 0 ? o.handL : o.handR;
  const Lt = o.__light ?? resolveLight(o);
  let s = drawHand(hx, hy, side, handShape, o.skin, -side * a2); // the wrist covers the top of the hand: no seam
  if (o.handScale && o.handScale !== 1) s = g(s, `translate(${r(hx)} ${r(hy)}) scale(${o.handScale}) translate(${r(-hx)} ${r(-hy)})`);
  if (o.sleeveShort) {
    const mx = sx + (ex - sx) * 0.55, my = sy + (ey - sy) * 0.55;
    s += limbs([[[[sx, sy], [ex, ey]], o.skin, 8.6], [[[ex, ey], [hx, hy]], o.skin, 7]]) + limb([[sx, sy], [mx, my]], sleeve, 12, { light: Lt });
  } else if (o.rolledSleeves) {
    const cxR = ex + (hx - ex) * 0.22, cyR = ey + (hy - ey) * 0.22;
    const dx = cxR - ex, dy = cyR - ey, angC = (Math.atan2(dy, dx) * 180) / Math.PI;
    s += limb([[ex, ey], [hx, hy]], o.skin, 6.6, { light: Lt }) + limbs([[[[sx, sy], [ex, ey]], sleeve, 10.5], [[[ex, ey], [cxR, cyR]], sleeve, 9.6]]);
    s += g(rect(-4.2, -5.8, 8.4, 11.6, shade(sleeve, 0.16), { rx: 2, sw: 1.7 }), `translate(${r(cxR)} ${r(cyR)}) rotate(${r(angC)})`);
  } else if (o.sleeve === 'skin') {
    s += limbs([[[[sx, sy], [ex, ey]], o.skin, 9], [[[ex, ey], [hx, hy]], o.skin, 7]]);
  } else {
    s += limb([[ex, ey], [hx, hy]], o.skin, 6.4, { light: Lt }) + limbs([[[[sx, sy], [ex, ey]], sleeve, 10.5], [[[ex, ey], [wx, wy]], sleeve, 9]]);
    if (Lt && typeof sleeve === 'string' && sleeve.startsWith('#') && (Lt.shadeOp ?? 0) > 0.04) {
      const sd = seg([[sx, sy], [ex, ey], [wx, wy]]), cid = uid('as');
      const sxOff = r(-(Lt.dir ?? -1) * 2.5);
      s += `<clipPath id="${cid}">${rawStroke(sd, '#fff', 9.8)}</clipPath>` + g(el('path', { d: sd, fill: 'none', stroke: mixHex(sleeve, Lt.shadeCol ?? '#3d2c42', 0.48), 'stroke-width': 5.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: r(clamp(Lt.shadeOp * 1.1, 0.14, 0.42)), transform: `translate(${sxOff} 1.3)` }, null), null, { clip: `url(#${cid})` });
    }
  }
  if (o.kori) { // white cowrie-shell wrist mala (সাদা কড়ির মালা)
    const bx = ex + (hx - ex) * 0.84, by = ey + (hy - ey) * 0.84, nx = -(hy - ey) / (Math.hypot(hx - ex, hy - ey) || 1), ny = (hx - ex) / (Math.hypot(hx - ex, hy - ey) || 1);
    for (const u of [-4.2, -1.4, 1.4, 4.2]) s += ell(bx + nx * u, by + ny * u, 2.7, 2.0, '#f4efe6', { sw: 1.2, stroke: '#5a4d3f' });
  }
  if (o.wristWatch && side > 0) { // sleek wristwatch on right wrist
    const bx = ex + (hx - ex) * 0.83, by = ey + (hy - ey) * 0.83;
    const dx = hx - ex, dy = hy - ey, ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    s += g(rect(-3.2, -5.8, 6.4, 11.6, '#264653', { rx: 1.5, sw: 1.2 }) + circ(0, 0, 4.0, '#e9c46a', { sw: 1.3 }) + circ(0, 0, 2.6, '#f8f9fa', { stroke: 'none' }), `translate(${r(bx)} ${r(by)}) rotate(${r(ang)})`);
  }
  return { svg: s, hand: [hx, hy], ang: -side * a2 };
}

/** soft lower edge of a garment from (x1,y1) to (x2,y2): shallow scallops, one per fold */
const hem = (x1, y1, x2, y2, n = 4, amp = 2.6) => { let d = ''; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n, b = (i + 1) / n; d += ` Q ${r(x1 + (x2 - x1) * a)} ${r(y1 + (y2 - y1) * a + amp * (i % 2 ? 1.5 : 2.2))} ${r(x1 + (x2 - x1) * b)} ${r(y1 + (y2 - y1) * b)}`; } return d; };
const tone = (c, a) => (typeof c === 'string' && c[0] === '#' ? shade(c, a) : C.ink);
/** a skirt / saree / lungi seen from the front: hips, hanging sides, waved hem, folds, border, cel-shading & rim light */
function frontCloth({ w, top, wb, bot, lag, midLag, fill, color, border, amp = 2.6, folds = 3, light }) {
  const ml = midLag ?? lag * 0.45, xL = -wb + lag, xR = wb + lag, m = (top + bot) / 2;
  const d = `M ${r(-w)} ${r(top)} L ${r(w)} ${r(top)} C ${r(w + 4)} ${r(top + 14)} ${r(xR * 0.96 + 1 - ml * 0.35 + ml)} ${r(m)} ${r(xR)} ${r(bot)}` + hem(xR, bot, xL, bot, 5, amp) + ` C ${r(xL * 0.96 - 1 - ml * 0.35 + ml)} ${r(m)} ${r(-w - 4)} ${r(top + 14)} ${r(-w)} ${r(top)} Z`;
  let inn = '';
  if (border) inn += path(`M ${r(xR)} ${r(bot)}` + hem(xR, bot, xL, bot, 5, amp), 'none', { stroke: border, sw: 18 });
  for (let i = 0; i < folds; i++) {
    const u = (i + 1) / (folds + 1), x0 = -w + 2 * w * (0.5 + (u - 0.5) * 0.6), x1 = xL + (xR - xL) * (Math.round(u * 5) / 5);
    inn += path(`M ${r(x0)} ${r(top + 10 + (i % 2) * 8)} Q ${r((x0 + x1) / 2 + (ml - lag * 0.4))} ${r(m)} ${r(x1)} ${r(bot - (border ? 6 : 0))}`, 'none', { stroke: tone(color, -0.32), sw: SW.detail, op: 0.5 });
  }
  return celShape(d, fill, { sw: SW.outer, light, shDepth: 11, rimW: 3.0, inner: inn, box: [-160, top - 20, 320, Math.max(120, bot - top + 60)] });
}
/** cloth over two legs in any pose, seen from the side: the convex outline with soft corners, a waved hem, swing, cel-shading & rim */
function sideCloth(pts, fill, { color, border, lag = 0, sw = SW.outer, folds = 2, waistY = -100, plain, soft = 13, light } = {}) {
  let H = hull(pts); const yB = Math.max(...H.map(p => p[1])), yT = Math.min(...H.map(p => p[1]), waistY), n = () => H.length;
  H = H.map(([x, y]) => [x + lag * clamp((y - yT) / Math.max(20, yB - yT)) ** 1.6, y]);
  const isHem = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 16 && Math.abs(b[1] - a[1]) < Math.abs(b[0] - a[0]) * 0.75 && (a[1] + b[1]) / 2 > yT + (yB - yT) * 0.72 && yB - yT > 45;
  const cut = (a, b, q) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = Math.min(q / d, 0.45); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  let d = '', hd = '';
  for (let i = 0; i < n(); i++) {
    const p = H[(i + n() - 1) % n()], c = H[i], q = H[(i + 1) % n()], top = c[1] < yT + 16, k = top ? 3 : soft, a = cut(c, p, k), b = cut(c, q, k);
    d += (i ? ' L ' : 'M ') + `${r(a[0])} ${r(a[1])} Q ${r(c[0])} ${r(c[1])} ${r(b[0])} ${r(b[1])}`;
    if (isHem(c, q)) { const e = cut(q, c, q[1] < yT + 16 ? 3 : soft), L0 = Math.hypot(e[0] - b[0], e[1] - b[1]), w = L0 < 14 ? ` L ${r(e[0])} ${r(e[1])}` : hem(b[0], b[1], e[0], e[1], Math.max(1, Math.round(L0 / 14)), 1.5); d += w; hd += `M ${r(a[0])} ${r(a[1])} Q ${r(c[0])} ${r(c[1])} ${r(b[0])} ${r(b[1])}${w} Q ${r(q[0])} ${r(q[1])} ${r(cut(q, H[(i + 2) % n()], soft)[0])} ${r(cut(q, H[(i + 2) % n()], soft)[1])} `; }
  }
  d += ' Z';
  if (plain) return sw ? celShape(d, fill, { sw, light, shDepth: 10, rimW: 2.8, box: [-180, yT - 30, 360, Math.max(140, yB - yT + 70)] }) : path(d, fill, { stroke: 'none' });
  let inn = '';
  if (border && hd) inn += path(hd, 'none', { stroke: border, sw: 17 });
  const T = H.filter(p => p[1] < yT + 20), xT = T.length ? T.reduce((s, p) => s + p[0], 0) / T.length : H[0][0], low = H.filter(p => p[1] > yB - 30), x1 = Math.min(...low.map(p => p[0])), x2 = Math.max(...low.map(p => p[0]));
  if (yB - yT > 45) for (let i = 0; i < folds; i++) { const u = (i + 1) / (folds + 1), xe = x1 + (x2 - x1) * u; inn += path(`M ${r(xT + (u - 0.5) * 14)} ${r(yT + 14)} Q ${r((xT + xe) / 2 - lag * 0.4)} ${r((yT + yB) / 2)} ${r(xe)} ${r(yB - 3)}`, 'none', { stroke: tone(color, -0.32), sw: SW.detail, op: 0.48 }); }
  return celShape(d, fill, { sw, light, shDepth: 10, rimW: 2.8, inner: inn, box: [-180, yT - 30, 360, Math.max(140, yB - yT + 70)] });
}
/** loose end of a saree aanchol / orna: 2-harmonic flowing bend with tip lag, border stripe, fringe tassels, cel-shade & rim */
function tail(x, y, len, w, swing, col, border, t = 0, opts = {}) {
  const midS = opts.mid ?? swing * 0.46;
  const flutter = opts.flutter ?? Math.sin(t * 2.6) * 1.8;
  const L = opts.light ?? null;
  const X = (u) => x + midS * Math.sin(u * Math.PI * 0.65) + swing * u * u + flutter * Math.sin(u * 4.2) * u;
  const Y = (u) => y + len * u - Math.abs(swing) * 0.20 * u * u;
  const e = r(X(1)), f = r(Y(1));
  const d = `M ${r(x - w * 0.35)} ${r(y)} C ${r(X(0.38) - w * 0.50)} ${r(Y(0.35))} ${r(X(0.74) - w * 0.58)} ${r(Y(0.70))} ${r(X(1) - w * 0.62)} ${f}` + hem(X(1) - w * 0.62, Y(1), X(1) + w * 0.62, Y(1) - 2, 3, 1.7) + ` C ${r(X(0.74) + w * 0.58)} ${r(Y(0.68))} ${r(X(0.38) + w * 0.46)} ${r(Y(0.35))} ${r(x + w * 0.35)} ${r(y)} Z`;
  let inn = path(`M ${r(x - w * 0.08)} ${r(y + 6)} Q ${r(X(0.5) - 2)} ${r(Y(0.5))} ${r(X(1) - w * 0.18)} ${f - 2}`, 'none', { stroke: tone(col, -0.32), sw: SW.detail, op: 0.5 });
  inn += path(`M ${r(x + w * 0.16)} ${r(y + 8)} Q ${r(X(0.52) + w * 0.14)} ${r(Y(0.52))} ${r(X(1) + w * 0.2)} ${f - 3}`, 'none', { stroke: tone(col, -0.26), sw: SW.detail * 0.85, op: 0.4 });
  if (border) {
    inn += path(`M ${r(X(1) - w)} ${r(Y(1) - 4)} L ${r(X(1) + w)} ${r(Y(1) - 6)}`, 'none', { stroke: border, sw: 12 });
    inn += path(`M ${r(X(1) - w)} ${r(Y(1) - 12)} L ${r(X(1) + w)} ${r(Y(1) - 14)}`, 'none', { stroke: mixHex(border, '#fff4d0', 0.42), sw: 2.0, op: 0.72 });
  }
  const fringe = opts.fringe === false ? '' : [-0.46, -0.16, 0.16, 0.46].map(u => line(X(1) + w * u, f - 1, X(1) + w * u + swing * 0.08 + flutter * 0.4, f + 6.5, { sw: 1.15, stroke: border ?? tone(col, -0.35), op: 0.72 })).join('');
  return celShape(d, col, { sw: 2.8, light: L, shDepth: 8, rimW: 2.5, inner: inn, box: [Math.min(x, e) - w - 50, y - 20, Math.abs(e - x) + w * 2 + 100, len + 60] }) + fringe;
}
const isSaree = (o) => o.bottom === 'skirt' && o.topDetail === 'sash';

function lungiPattern(o) {
  const id = uid('lg'); const b = o.lungi, d = shade(b, -0.35), l = shade(b, 0.35);
  return { id, def: `<defs><pattern id="${id}" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="${b}"/><rect x="0" width="5" height="14" fill="${d}" opacity=".55"/><rect y="0" width="14" height="5" fill="${d}" opacity=".55"/><rect x="9" width="1.4" height="14" fill="${l}" opacity=".7"/><rect y="9" width="14" height="1.4" fill="${l}" opacity=".7"/></pattern></defs>` };
}

function drawFoot(fx, fy, sd, o) {
  const skin = o.skin ?? C.skin;
  // Clean skin ankle emerging from trouser/salwar hem
  let s = limb([[fx, fy - 9], [fx, fy]], skin, 6.2);
  if (o.barefoot || o.shoes === false) {
    // Realistic flat-vector bare foot (rounded heel, sloping instep, flat sole, subtle toes)
    s += path(`M ${fx - 4.5 * sd} ${fy - 2} Q ${fx - 5.8 * sd} ${fy + 3.5} ${fx - 3 * sd} ${fy + 4.5} L ${fx + 14.5 * sd} ${fy + 4.5} Q ${fx + 16.5 * sd} ${fy + 2.5} ${fx + 12 * sd} ${fy} Q ${fx + 5 * sd} ${fy - 2} ${fx + 2.5 * sd} ${fy - 4} Z`, skin, { sw: 1.7 });
    s += line(fx + 11.5 * sd, fy + 2.5, fx + 14.5 * sd, fy + 3.5, { sw: 1.1, op: 0.45 });
  } else {
    // Sleek flat-vector shoe (sloped vamp, heel, clean sole edge)
    const sc = o.shoeColor ?? C.shoe;
    s += path(`M ${fx - 5 * sd} ${fy - 2.5} Q ${fx - 6 * sd} ${fy + 3.5} ${fx - 3 * sd} ${fy + 4.5} L ${fx + 15 * sd} ${fy + 4.5} Q ${fx + 17 * sd} ${fy + 1.5} ${fx + 11 * sd} ${fy - 1} Q ${fx + 5 * sd} ${fy - 2.5} ${fx + 2 * sd} ${fy - 4.5} Z`, sc, { sw: 1.8 });
    s += line(fx - 3.5 * sd, fy + 4.2, fx + 15 * sd, fy + 4.2, { stroke: '#e8e0d2', sw: 1.2, op: 0.55 });
  }
  return s;
}

/** Leg colour: trousers, or bare skin under lungi / shorts / skirt (never black sticks). */
const legColorOf = (o) => o.legColor ?? (o.bottom === 'pajama' ? (o.pajama ?? C.white) : (o.skin ?? C.skin));
/** trouser leg / bare leg: foot first, then the leg over the ankle, trousers end in a flat hem */
function legWithFoot(pts, col, w, sd, o, isCloth) {
  const [ex, ey] = pts[pts.length - 1];
  const foot = drawFoot(ex, ey + 11, sd, o);
  if (!isCloth) return foot + limb(pts, col, w);
  const down = [...pts.slice(0, -1), [ex, ey + 4.5]], ink = [...pts.slice(0, -1), [ex, ey + 4.5 + 1.6]];
  return foot + rawStroke(seg(ink), C.ink, w + 5 * LW, 'butt') + rawStroke(seg(down), col, w, 'butt');
}
/** sitting on a chair / bed: lap in the cloth of the lower garment + shins. Supports 3/4 yaw angle. Returns { svg, kneeY } */
function seatedLower(o, hipY, tbw, legX, yaw = 0, hx = 0) {
  const kneeY = Math.min(-44, hipY + 8), long = !o.bottom;
  const ay = Math.abs(yaw), qy = yaw < 0 ? -1 : 1;
  const cloth = o.bottom === 'pajama', col = legColorOf(o);
  const kShift = hx + yaw * 24, fShift = hx + yaw * 20;
  const legGap = legX * (1 - 0.22 * ay);
  const toeDir = (sd) => ay > 0.25 ? (yaw > 0 ? 0.85 : -0.85) : sd;
  let svg = '';
  for (const sd of (yaw >= 0 ? [1, -1] : [-1, 1])) {
    const farLift = (ay > 0.2 && sd === qy) ? -3.5 * ay : 0;
    svg += legWithFoot([[sd * legGap * 1.4 + kShift, kneeY + farLift], [sd * legGap * 1.45 + fShift, -16]], col, cloth ? 12.5 : 9.5, toeDir(sd), o, cloth);
  }
  const bot = o.bottom === 'skirt' ? -13 : o.bottom === 'lungi' ? Math.max(kneeY + 12, -30) : long ? Math.max(kneeY + 12, -(o.topLen ?? 14)) : kneeY + 10;
  let fill = long ? o.top : o.bottom === 'skirt' ? (o.skirt ?? C.white) : o.bottom === 'shorts' ? (o.shorts ?? '#3b322d') : col;
  if (o.bottom === 'lungi') { const p = lungiPattern(o); svg += p.def; fill = `url(#${p.id})`; }
  const a = tbw / 2 - 1, b = Math.max(25, (tbw / 2 + 2) * (1 - 0.08 * ay)), k = kneeY - 2;
  const cX0 = hx + yaw * 6, midK = hx + (kShift - hx) * 0.52;
  svg += path(`M ${r(hx - a)} ${hipY - 10} L ${r(hx + a)} ${hipY - 10} Q ${r(midK + (a + b) * 0.5 + 1)} ${hipY - 8} ${r(kShift + b + 1)} ${k + 4} L ${r(fShift + (kShift - fShift) * 0.4 + b)} ${bot - 3} Q ${r(fShift + (kShift - fShift) * 0.4 + b)} ${bot} ${r(fShift + (kShift - fShift) * 0.4 + b - 4)} ${bot} L ${r(fShift + (kShift - fShift) * 0.4 - b + 4)} ${bot} Q ${r(fShift + (kShift - fShift) * 0.4 - b)} ${bot} ${r(fShift + (kShift - fShift) * 0.4 - b)} ${bot - 3} L ${r(kShift - b - 1)} ${k + 4} Q ${r(midK - (a + b) * 0.5 - 1)} ${hipY - 8} ${r(hx - a)} ${hipY - 10} Z`, fill, { sw: 2.6 });
  svg += path(`M ${r(cX0 * 0.4 + kShift * 0.6)} ${k + 2} L ${r(fShift * 0.35 + kShift * 0.65)} ${bot - 1}`, 'none', { sw: 1.6, op: 0.45 });
  if (o.bottom === 'skirt' && o.border) svg += path(`M ${r(fShift + (kShift - fShift) * 0.4 - b + 0.6)} ${bot - 6} L ${r(fShift + (kShift - fShift) * 0.4 + b - 0.6)} ${bot - 6} L ${r(fShift + (kShift - fShift) * 0.4 + b - 1)} ${bot - 1} L ${r(fShift + (kShift - fShift) * 0.4 - b + 1)} ${bot - 1} Z`, o.border, { stroke: 'none' });
  return { svg, kneeY };
}

/** crossed legs of someone sitting on the floor (figure space; the ground is at y = -34) */
function lap({ color, border, skin, light }) {
  return withLW(CHAR_LW, () => {
    const dk = shade(color, -0.16);
    const L = light ?? null;
    let s = '';
    for (const sd of [-1, 1]) s += path(`M ${sd * 30} -31 Q ${sd * 14} -36 ${sd * 6} -30 Q ${sd * 8} -24 ${sd * 30} -24 Z`, skin ?? C.skin, { sw: SW.mid });
    const d = 'M -22 -66 C -50 -64 -76 -52 -78 -40 C -79 -28 -58 -24 -34 -27 Q 0 -38 34 -27 C 58 -24 79 -28 78 -40 C 76 -52 50 -64 22 -66 Z';
    let inn = path('M -58 -34 Q -20 -42 16 -56 M 58 -34 Q 34 -38 20 -44', 'none', { stroke: dk, sw: SW.detail + 0.3, op: 0.65 });
    if (border) inn += path('M -70 -30 C -58 -25 -46 -26 -34 -28.5 Q 0 -39.5 34 -28.5 C 46 -26 58 -25 70 -30', 'none', { stroke: border, sw: 3.6 });
    s += celShape(d, color, { sw: SW.outer, light: L, shDepth: 11, rimW: 3.2, inner: inn, box: [-100, -90, 200, 90] });
    return s;
  });
}
/** a kantha being sewn: soft cloth draped over the lap */
function drapedKantha(color = '#c9352b', thread = '#f4e2b0') {
  return withLW(CHAR_LW, () => {
    const id = uid('dk'), d = 'M -46 -68 Q 0 -76 46 -68 Q 66 -56 72 -38 Q 60 -28 46 -32 Q 34 -24 20 -30 Q 4 -22 -14 -30 Q -30 -23 -44 -32 Q -60 -27 -72 -38 Q -66 -56 -46 -68 Z';
    let in1 = '';
    for (let k = 0; k < 4; k++) { const y = -62 + k * 9; in1 += path(`M -74 ${y + 6} Q 0 ${y - 6} 74 ${y + 6}`, 'none', { stroke: thread, sw: 1.3, op: 0.85 }).replace('/>', ' stroke-dasharray="5 4"/>'); }
    in1 += circ(0, -50, 7, 'none', { stroke: '#e9c24c', sw: 1.8 }) + circ(0, -50, 2.6, '#e9c24c', { stroke: 'none' });
    for (const x of [-38, 38]) in1 += circ(x, -46, 4.5, 'none', { stroke: '#e9c24c', sw: 1.5 });
    return `<clipPath id="${id}"><path d="${d}"/></clipPath>` + path(d, color, { sw: 2.8 }) + g(in1, null, { clip: `url(#${id})` }) + path('M -44 -32 Q -40 -44 -44 -54 M 20 -30 Q 24 -42 18 -54 M 46 -32 Q 52 -44 48 -56', 'none', { stroke: shade(color, -0.28), sw: 1.6 });
  });
}

/**
 * character(o) – returns SVG group with the character's feet centered at (0,0).
 * Height ≈ 300 units for an adult.
 */
function character(o) { return withLW(CHAR_LW, () => characterSvg(o)); }
function characterSvg(o) {
  o = { skin: C.skin, top: '#d06c3b', expr: 'neutral', poseL: 'down', poseR: 'down', R: 30, ...o };
  if (o.gender === 'male' && (o.orna || o.bottom === 'skirt')) o = { ...o, orna: false, bottom: o.bottom === 'skirt' ? 'pajama' : o.bottom };
  if (o.gender === 'female' && o.bottom === 'lungi') o = { ...o, bottom: 'skirt' };
  const Lt = resolveLight(o);
  o = { ...o, __light: Lt };
  const ex = exprOf(o);
  const R = o.R;
  const sit = !!o.sit;
  const isWalk = o.walk !== undefined && !sit;
  const lift = o.sitLift ?? (sit ? 58 : 0);
  const fg = !sit && o.fg ? o.fg : null;
  const fgN = fg ? 2 * Math.PI * fg.p : 0, fgSway = fg ? Math.cos(fgN - 1.8) * -3.2 * fg.k : 0;
  const bounce = isWalk ? -Math.abs(Math.sin(o.walk)) * 6.5 : fg ? (2 + (fg.G.run ? 7 : 2.4) * Math.cos(2 * fgN)) * fg.k + (fg.G.crouch ?? 0) : 0;
  const yaw = clamp(o.yaw ?? 0, -1, 1), ay = Math.abs(yaw), qy = yaw < 0 ? -1 : 1;
  const cx = yaw * 11, hx = yaw * 6;
  const tw = (o.torsoW ?? 58) * (1 - 0.22 * ay), tbw = (o.torsoBW ?? (o.torsoW ?? 58) - 4) * (1 - 0.20 * ay);
  const mx = cx + yaw * tw * 0.25;
  const shoulderY = -186 + lift + bounce, hipY = -96 + lift + bounce;
  const xSL = cx - tw * (0.50 - (yaw < 0 ? 0.08 * ay : 0.02 * ay)), xSR = cx + tw * (0.50 - (yaw > 0 ? 0.08 * ay : 0.02 * ay));
  const syL = shoulderY + (yaw < 0 ? 2.5 * ay : -1.0 * ay), syR = shoulderY + (yaw > 0 ? 2.5 * ay : -1.0 * ay);
  const sxTop = cx, syTop = shoulderY;
  const mwHem = motionWave(o, 'hem');
  const mwAanchol = motionWave(o, 'aanchol');
  const mwOrna = motionWave(o, 'orna');
  const mwBraid = motionWave(o, 'braid');
  const mwTie = motionWave(o, 'tie');
  const mwCoat = motionWave(o, 'coat');
  let back = '', legs = '', lower = '', torso = '', arms = '', hd = '', front = '';

  // legs + lower garment
  const isCloth = o.bottom === 'pajama', legCol = legColorOf(o), legW = isCloth ? 11.5 : (o.legW ?? 9.5);
  const legX = (o.legGap ?? 12) * (1 - 0.3 * ay);
  const toe = (sd) => { const v = sd + (qy - sd) * clamp(ay / 0.5); return Math.abs(v) < 0.5 ? (v < 0 ? -0.5 : 0.5) : v; };
  const ft = (sd) => { if (!isWalk) return [0, 0]; const ph = o.walk + (sd > 0 ? Math.PI : 0); return [12 * Math.sin(ph), -8 * Math.max(0, Math.cos(ph))]; };
  let kneeY = 0;
  if (o.floorSit) { /* cross-legged on the floor: the lap (o.lapSvg) replaces legs and lower garment */ }
  else if (sit) { const sl = seatedLower(o, hipY, tbw, legX, yaw, hx); lower += sl.svg; kneeY = sl.kneeY; }
  else {
    for (const sd of qy > 0 ? [1, -1] : [-1, 1]) {
      let [fx, fy] = ft(sd); if (sd === qy) fy -= 4 * ay;
      const ph = (o.walk ?? 0) + (sd > 0 ? Math.PI : 0);
      let kneeLift = isWalk ? 4 * Math.max(0, Math.cos(ph)) : 0;
      if (fg) {
        const f = M.footAt(fg.p + (sd > 0 ? 0.5 : 0), fg.A, fg.G), up = M.ANK - f.y;
        fy = (f.x * 0.17 * fg.s - up * 0.95) * fg.k; fx = -sd * 4 * fg.k; kneeLift = up * 0.35 * fg.k;
      } else if (o.oneLegUp && sd === (o.oneLegUp < 0 ? -1 : 1)) {
        fy = -26; fx = sd * 14; kneeLift = 22;
      }
      const splay = isWalk ? 0 : lift * 0.36;
      const hipPx = hx * 0.7 + sd * legX, footPx = hx * 0.35 + sd * legX + fx;
      const kx = hx * 0.5 + sd * (legX + splay) + fx * 0.52 + fgSway * 0.5, ky = (hipY + 6 - 16 + fy) * 0.5 - kneeLift;
      legs += legWithFoot([[hipPx + fgSway, hipY - 5], [kx, ky], [footPx, -16 + fy]], legCol, legW, ay > 0.02 ? toe(sd) : sd, o, isCloth);
    }
    if (isCloth) {
      const ix = legX - legW / 2 + 1.5;
      legs += path(`M ${r(hx * 0.7 - ix)} ${hipY - 3} L ${r(hx * 0.7 + ix)} ${hipY - 3} L ${r(hx * 0.7 + ix)} ${hipY + 13} Q ${r(hx * 0.7)} ${hipY + 4} ${r(hx * 0.7 - ix)} ${hipY + 13} Z`, legCol, { stroke: 'none' }) + path(`M ${r(hx * 0.7 - ix)} ${hipY + 13} Q ${r(hx * 0.7)} ${hipY + 4} ${r(hx * 0.7 + ix)} ${hipY + 13}`, 'none', { sw: SW.mid });
    }
    const wTop = tbw / 2 - (o.topLen ? 3 : 1), top = hipY - 6;
    if (o.bottom === 'lungi') {
      const p = lungiPattern(o); lower += p.def;
      const bot = (o.lungiLen ? -o.lungiLen : -36) + bounce, wb = tbw / 2 + 5;
      lower += g(frontCloth({ w: wTop, top, wb, bot, lag: mwHem.tip * 0.8 + yaw * 3, midLag: mwHem.mid * 0.7, fill: `url(#${p.id})`, color: o.lungi, amp: 1.8, folds: o.folds ?? 2, light: Lt }), hx ? `translate(${r(hx * 0.65)} 0)` : null);
    }
    if (o.bottom === 'shorts') lower += celShape(`M ${r(hx - wTop)} ${top} L ${r(hx + wTop)} ${top} L ${r(hx * 0.7 + tbw / 2 - 2)} ${hipY + 26} L ${r(hx * 0.7 + 3)} ${hipY + 26} L ${r(hx * 0.7)} ${hipY + 14} L ${r(hx * 0.7 - 3)} ${hipY + 26} L ${r(hx * 0.7 - tbw / 2 + 2)} ${hipY + 26} Z`, o.shorts ?? '#3b322d', { sw: SW.outer, light: Lt, shDepth: 9, rimW: 2.5 });
    if (o.bottom === 'skirt') {
      const bot = -12 + bounce * 0.5, skLag = mwAanchol.tip * 0.45 + fgSway * 0.8 + yaw * 3;
      lower += g(frontCloth({ w: wTop, top, wb: tbw / 2 + 9, bot, lag: skLag, midLag: mwAanchol.mid * 0.45, fill: o.skirt ?? C.white, color: o.skirt ?? C.white, border: o.border, folds: o.folds ?? 4, light: Lt }), hx ? `translate(${r(hx * 0.65)} 0)` : null);
    }
  }

  // torso / top
  const tBottom = o.topLen ? (-o.topLen + bounce) : hipY;
  const tb = sit && o.topLen ? Math.min(o.floorSit ? hipY + 8 : kneeY + 2, tBottom + lift) : o.topLen && lift ? Math.min(-6, tBottom + lift) : tBottom;
  const tw2 = o.flare ? tbw + o.flare : tbw;
  const xHL = hx - tw2 / 2, xHR = hx + tw2 / 2;
  const hemFactor = o.topLen ? clamp((-hipY + tb) / 56, 0.25, 1.45) : 0;
  const topMid = mwHem.mid * hemFactor * 0.7;
  const topLag = mwHem.tip * hemFactor;
  if (isSaree(o) && !o.__back && !o.floorSit) {
    back += tail(xSL + 13, syL + 14, Math.min(sit ? 56 : 104, -18 - syL), 24, -14 + mwAanchol.tip * 0.95, o.sash ?? o.top, o.border, o.t ?? 0, { mid: -7 + mwAanchol.mid * 0.8, flutter: mwAanchol.flutter, light: Lt });
  }
  // Neck (cel-shaded with chin contact shadow)
  const neckTop = shoulderY - 30 + Math.min(0, (o.neck ?? 0) + (o.headDy ?? 0));
  const headXShift = (o.headDx ?? 0) + yaw * 10;
  const neckBotX = cx * 0.82;
  const neckD = `M ${r(headXShift - 8.5)} ${r(neckTop)} L ${r(headXShift + 8.5)} ${r(neckTop)} L ${r(neckBotX + 10)} ${syTop + 6} Q ${r(neckBotX)} ${syTop + 12} ${r(neckBotX - 10)} ${syTop + 6} Z`;
  torso += celShape(neckD, o.skin, { sw: SW.mid, light: Lt, shDepth: 5.5, rimW: 2.0, inner: ell(r(headXShift * 0.55 + neckBotX * 0.45), syTop - 9 + Math.min(0, (o.headDy ?? 0) * 0.5), 9.5, 5.2, C.ink, { stroke: 'none', op: 0.16 }) });
  // Torso / Panjabi / Kameez / Shirt with crisp 2-tone cel-shading, directional rim light & flowing hem ripple
  const neckColW = 11 * (1 - 0.1 * ay);
  const torsoD = `M ${r(cx - neckColW)} ${syTop + 2} Q ${r((cx + xSL) * 0.5 - 3)} ${syL + 2} ${r(xSL)} ${r(syL + 12)} ` +
    (o.topLen && !sit
      ? `C ${r(xSL)} ${hipY - 30} ${r(xHL + topMid)} ${r((hipY + tb) / 2)} ${r(xHL + topLag)} ${tb}${hem(xHL + topLag, tb, xHR + topLag, tb, 4, 2.1 + Math.abs(mwHem.flutter) * 0.35)} C ${r(xHR + topMid)} ${r((hipY + tb) / 2)} ${r(xSR)} ${hipY - 30} ${r(xSR)} ${r(syR + 12)}`
      : `L ${r(xHL)} ${tb} L ${r(xHR)} ${tb} L ${r(xSR)} ${r(syR + 12)}`) +
    ` Q ${r((cx + xSR) * 0.5 + 3)} ${syR + 2} ${r(cx + neckColW)} ${syTop + 2} Q ${r(cx)} ${syTop + 9} ${r(cx - neckColW)} ${syTop + 2} Z`;
  let torsoInn = '';
  if (o.topLen && !sit && tb - hipY > 20) {
    for (const u of [-0.3, 0.28]) {
      const tx0 = lerpX(xSL, xSR, 0.5 + u), tx1 = lerpX(xHL, xHR, 0.5 + u * 1.18);
      torsoInn += path(`M ${r(tx0)} ${hipY + 6} Q ${r((tx0 + tx1) * 0.5 + topMid * 0.8)} ${r((hipY + tb) / 2 + 4)} ${r(tx1 + topLag)} ${tb - 2}`, 'none', { stroke: tone(o.top, -0.32), sw: SW.detail, op: 0.48 });
    }
    torsoInn += path(`M ${r(xHL + 2 + topLag * 0.85)} ${tb - 18} Q ${r(xHL + 1 + topLag)} ${tb - 8} ${r(xHL + topLag)} ${tb}`, 'none', { stroke: C.ink, sw: SW.detail, op: 0.52 });
    torsoInn += path(`M ${r(xHR - 2 + topLag * 0.85)} ${tb - 18} Q ${r(xHR - 1 + topLag)} ${tb - 8} ${r(xHR + topLag)} ${tb}`, 'none', { stroke: C.ink, sw: SW.detail, op: 0.52 });
  }
  function lerpX(a, b, u) { return a + (b - a) * u; }
  torso += celShape(torsoD, o.top, { sw: SW.outer, light: Lt, shDepth: 14, shY: 4.5, shMul: 1.35, rimW: Lt?.hasLamp || Lt?.time === 'night' ? 5.2 : 3.4, inner: torsoInn, box: [-150, syTop - 30, 300, Math.max(160, tb - syTop + 70)] });
  if (o.topDetail === 'argentina_jersey') {
    const jid = uid('argj');
    const jNum = String(o.jerseyNum ?? '10');
    const jTop = syTop + 2, jH = Math.max(60, tb - syTop + 12);
    let stripes = '';
    for (const sx of [-28, -9, 10, 29]) {
      stripes += rect(mx + sx, jTop - 4, 11, jH + 10, '#74acdf', { stroke: 'none' });
    }
    // V-neck navy trim + golden AFA crest + jersey number
    const vNeck = path(`M ${r(cx - 12)} ${syTop + 2} L ${r(cx)} ${syTop + 19} L ${r(cx + 12)} ${syTop + 2}`, 'none', { stroke: '#111827', sw: 4.2, cap: 'round' });
    const crest = o.__back ? '' : rect(mx + 10, syTop + 18, 10, 12, '#d4af37', { rx: 3, sw: 1.2, stroke: '#1e3a8a' }) + circ(mx + 15, syTop + 24, 2.5, '#74acdf', { stroke: 'none' });
    const numY = syTop + (o.__back ? 48 : 50);
    const numSz = o.__back ? 24 : 18;
    const numTxt = `<text x="${r(mx)}" y="${r(numY)}" text-anchor="middle" font-family="'Arial Black',Impact,sans-serif" font-weight="900" font-size="${numSz}" fill="#111827" stroke="#ffffff" stroke-width="2.6" style="paint-order:stroke fill">${jNum}</text>`;
    torso += `<defs><clipPath id="${jid}"><path d="${torsoD}"/></clipPath></defs>`
      + g(stripes + vNeck, null, { clip: `url(#${jid})` })
      + path(torsoD, 'none', { sw: SW.outer })
      + crest + numTxt;
  }
  if (o.belly) {
    const bw = o.belly * 0.35;
    const bCol = o.vest ?? o.top;
    const bellyD = `M ${r(xSL)} ${r(syL + 12)} Q ${r(xHL - bw * (yaw < 0 ? 1.1 : 0.7))} ${hipY - 32} ${r(xHL)} ${tb} L ${r(xHR)} ${tb} Q ${r(xHR + bw * (yaw > 0 ? 1.1 : 0.7))} ${hipY - 32} ${r(xSR)} ${r(syR + 12)} Z`;
    torso += celShape(bellyD, bCol, { sw: SW.outer, light: Lt, shDepth: 11, rimW: 2.8, inner: path(`M ${r(hx - tw2 * 0.32)} ${hipY - 6} Q ${r(hx + yaw * 8)} ${hipY + 8} ${r(hx + tw2 * 0.32)} ${hipY - 6}`, 'none', { stroke: '#000', sw: SW.detail, op: 0.22 }) });
  }
  const torso0 = torso; torso = '';
  if (o.topDetail === 'buttons') for (let i = 0; i < 3; i++) torso += circ(0, syTop + 18 + i * 18, 1.8, C.ink, { stroke: 'none', op: 0.68 });
  if (o.topDetail === 'placket') torso += line(0, syTop + 6, 0, syTop + 44, { sw: SW.detail * 1.15, op: 0.68 }) + circ(0, syTop + 18, 1.8, C.ink, { stroke: 'none' }) + circ(0, syTop + 32, 1.8, C.ink, { stroke: 'none' });
  if (o.topDetail === 'collar' || o.tie) {
    const cL = 13 * (1 - (yaw < 0 ? 0.35 : 0.1) * ay), cR = 13 * (1 - (yaw > 0 ? 0.35 : 0.1) * ay);
    torso += path(`M ${r(-cL)} ${syTop} L 0 ${syTop + 14} L -4 ${syTop + 20} L ${r(-cL - 3)} ${syTop + 8} Z M ${r(cR)} ${syTop} L 0 ${syTop + 14} L 4 ${syTop + 20} L ${r(cR + 3)} ${syTop + 8} Z`, o.collar ?? shade(o.top, 0.25), { sw: SW.mid * 0.85 });
  }
  if (o.topDetail === 'collar' && !o.tie) torso += circ(0, syTop + 28, 1.8, C.ink, { stroke: 'none' }) + circ(0, syTop + 46, 1.8, C.ink, { stroke: 'none' }) + circ(0, syTop + 64, 1.8, C.ink, { stroke: 'none' });
  if (o.tie) {
    const tieD = `M -4 ${syTop + 13} L 4 ${syTop + 13} L 6 ${syTop + 20} Q ${r(6 + mwTie.mid * 0.6)} ${syTop + 40} ${r(7 + mwTie.tip * 0.72)} ${syTop + 62} L ${r(mwTie.tip)} ${syTop + 72} L ${r(-7 + mwTie.tip * 0.72)} ${syTop + 62} Q ${r(-6 + mwTie.mid * 0.6)} ${syTop + 40} -6 ${syTop + 20} Z`;
    torso += celShape(tieD, o.tie, { sw: SW.mid * 0.85, light: Lt, shDepth: 4, rimW: 1.8 });
  }
  if (o.pocket && yaw >= -0.58) torso += path(`M ${r(tw * 0.12)} ${syTop + 26} L ${r(tw * 0.34)} ${syTop + 26} L ${r(tw * 0.34)} ${syTop + 40} L ${r(tw * 0.12)} ${syTop + 40} Z`, 'none', { sw: SW.detail, op: 0.58 });
  if (o.collarSunglasses && !o.__back) { // sunglasses tucked onto polo/shirt collar
    torso += g(rect(-11, -3, 9, 6.5, '#1a1d24', { rx: 2, sw: 1.5, stroke: '#2b211b' }) + rect(2, -3, 9, 6.5, '#1a1d24', { rx: 2, sw: 1.5, stroke: '#2b211b' }) + line(-2, -1, 2, -1, { stroke: '#d4a348', sw: 1.8 }) + line(-8, -1.5, -5, 1.5, { stroke: '#ffffff', sw: 0.9, op: 0.55 }) + line(5, -1.5, 8, 1.5, { stroke: '#ffffff', sw: 0.9, op: 0.55 }), `translate(0 ${syTop + 17})`);
  }
  if (o.apron) { // crisp waiter apron from waist down over pants
    const aCol = typeof o.apron === 'string' ? o.apron : '#1a1a1a';
    const aBot = sit ? hipY + 28 : -32 + bounce * 0.5;
    torso += path(`M ${r(-tw * 0.48)} ${hipY - 8} L ${r(tw * 0.48)} ${hipY - 8} L ${r(tw * 0.52)} ${aBot} L ${r(-tw * 0.52)} ${aBot} Z`, aCol, { sw: SW.mid });
    torso += rect(-tw * 0.5, hipY - 12, tw, 8, shade(aCol, 0.18), { sw: SW.detail, rx: 2 });
    torso += rect(-12, hipY + 4, 24, 15, shade(aCol, 0.12), { sw: SW.detail, rx: 2 });
  }
  torso = torso0 + (mx ? g(torso, `translate(${r(mx)} 0)`) : torso);
  if (o.topDetail === 'ganji') torso += path(`M ${r(mx - 11 * (1 - 0.2 * ay))} ${syTop + 1} Q ${r(mx)} ${syTop + 20} ${r(mx + 11 * (1 - 0.2 * ay))} ${syTop + 1}`, 'none', { sw: SW.mid * 0.85 });
  if (o.topDetail === 'sash') {
    const sashD = `M ${r(xSL + 9)} ${r(syL + 6)} L ${r(xSR - 1)} ${r(syR + 58)} L ${r(xSR - 1.5)} ${r(syR + 76)} L ${r(xSL + 1)} ${r(syL + 22)} L ${r(xSL + 1)} ${r(syL + 11)} Z`;
    torso += celShape(sashD, o.sash ?? C.white, { sw: SW.mid, light: Lt, shDepth: 6, rimW: 2.2, inner: path(`M ${r(xSL + 4)} ${r(syL + 16)} Q ${r(mx)} ${r(syTop + 44)} ${r(xSR - 2)} ${r(syR + 67)}`, 'none', { stroke: tone(o.sash ?? C.white, -0.28), sw: SW.detail, op: 0.45 }) });
  }
  if (o.coat) {
    const cBot = Math.min(sit ? -24 : 0, -(o.coatLen ?? 70) + lift + bounce);
    for (const sd of [-1, 1]) {
      const shEdge = sd < 0 ? xSL : xSR, hipEdge = sd < 0 ? xHL : xHR;
      const cd = `M ${r(shEdge + sd)} ${r((sd < 0 ? syL : syR) + 6)} Q ${r(shEdge)} ${r((sd < 0 ? syL : syR) - 1)} ${r(shEdge - sd * 9)} ${r(sd < 0 ? syL : syR)} L ${r(mx + sd * 8)} ${syTop} Q ${r(mx + sd * 7 + mwCoat.mid * 0.5)} ${r((syTop + cBot) / 2)} ${r(mx + sd * 6 + mwCoat.tip * 0.7)} ${cBot} L ${r(hipEdge + sd * 5 + mwCoat.tip)} ${cBot} Q ${r(hipEdge + sd * 3 + mwCoat.mid * 0.5)} ${r((syTop + cBot) / 2)} ${r(shEdge + sd)} ${r((sd < 0 ? syL : syR) + 6)} Z`;
      torso += celShape(cd, o.coat, { sw: SW.outer * 0.9, light: Lt, shDepth: 8, rimW: 2.6 });
    }
  }
  if (o.orna && o.__back) { // seen from behind: both ends drape and ripple smoothly with wind & walk
    for (const sd of [-1, 1]) {
      const x0 = sd < 0 ? xSL + 10 : xSR - 10;
      torso += tail(x0, syTop + 4, 96, 17, mwOrna.tip * 0.9, o.orna, null, o.t ?? 0, { mid: mwOrna.mid * 0.75, flutter: mwOrna.flutter, light: Lt, fringe: false });
    }
  } else if (o.orna) { // scarf: U-drape across chest + curved swaying hanging end
    const drapeD = `M ${r(xSL + 12)} ${r(syL + 4)} Q ${r(mx)} ${syTop + 54} ${r(xSR - 12)} ${r(syR + 4)} L ${r(xSR - 1)} ${r(syR + 11)} L ${r(xSR - 1)} ${r(syR + 24)} Q ${r(mx)} ${syTop + 78} ${r(xSL + 1)} ${r(syL + 24)} L ${r(xSL + 1)} ${r(syL + 11)} Z`;
    torso += celShape(drapeD, o.orna, { sw: SW.mid, light: Lt, shDepth: 7, rimW: 2.4 });
    torso += tail(xSL + 7, syL + 16, 86, 16, mwOrna.tip, o.orna, o.border ?? shade(o.orna, -0.22), o.t ?? 0, { mid: mwOrna.mid * 0.7, flutter: mwOrna.flutter, light: Lt });
  }
  if (o.vest) for (const sd of [-1, 1]) {
    const shEdge = sd < 0 ? xSL : xSR, sY = sd < 0 ? syL : syR;
    const vBot = sit ? Math.min(tb, syTop + 88) : tb;
    const vd = `M ${r(shEdge - sd)} ${r(sY + 6)} Q ${r(shEdge - sd * 2)} ${r(sY - 1)} ${r(shEdge - sd * 9)} ${r(sY)} L ${r(mx + sd * 9)} ${syTop} L ${r(mx + sd * 6)} ${vBot} L ${r(shEdge - sd)} ${vBot} Z`;
    torso += celShape(vd, o.vest, { sw: SW.outer * 0.9, light: Lt, shDepth: 8, rimW: 2.5 });
  }
  if (o.shawl && !o.__back) {
    const sc0 = o.shawl, sb0 = o.shawlBorder ?? '#e09f3e';
    const shD = `M ${r(xSL + 1)} ${r(syL + 2)} Q ${r(xSL - 4)} ${r(syL + 14)} ${r(xSL + 4)} ${r(syL + 68)} Q ${r(mx - 6)} ${syTop + 56} ${r(xSR - 5)} ${r(syR + 22)} L ${r(xSR - 9)} ${r(syR + 4)} Q ${r(mx - 4)} ${syTop + 34} ${r(xSL + 15)} ${r(syL + 2)} Z`;
    torso += celShape(shD, sc0, { sw: SW.mid, light: Lt, shDepth: 7, rimW: 2.3, inner: path(`M ${r(xSL + 5)} ${r(syL + 58)} Q ${r(mx - 6)} ${syTop + 47} ${r(xSR - 6)} ${r(syR + 18)}`, 'none', { stroke: sb0, sw: 3.0 }) });
    torso += tail(xSL + 6, syL + 14, 78, 17, mwOrna.tip * 0.55, sc0, sb0, o.t ?? 0, { mid: mwOrna.mid * 0.45, flutter: mwOrna.flutter * 0.6, light: Lt });
  } else if (o.shawl && o.__back) {
    const sc0 = o.shawl, sb0 = o.shawlBorder ?? '#e09f3e';
    torso += celShape(`M ${r(xSL + 2)} ${r(syL + 2)} Q ${r(cx)} ${syTop + 26} ${r(xSR - 2)} ${r(syR + 2)} L ${r(xSR - 2)} ${r(syR + 34)} Q ${r(cx)} ${syTop + 48} ${r(xSL + 2)} ${r(syL + 34)} Z`, sc0, { sw: SW.mid, light: Lt, shDepth: 6, rimW: 2.2 });
    torso += tail(xSL + 8, syL + 14, 76, 17, mwOrna.tip * 0.5, sc0, sb0, o.t ?? 0, { mid: mwOrna.mid * 0.4, flutter: mwOrna.flutter * 0.6, light: Lt });
  }
  if (o.belt) torso += line(xHL + 2, hipY - 4, xHR - 2, hipY - 4, { sw: SW.mid * 0.9, op: 0.65 });
  if (o.sweatStains && !o.__back) { // subtle damp underarm sweat stains on formal shirt
    const stCol = shade(typeof o.top === 'string' && o.top.startsWith('#') ? o.top : '#4EA8DE', -0.28);
    torso += ell(r(xSL + 7), r(syL + 26), 8.5, 11.5, stCol, { stroke: 'none', op: 0.55 })
      + ell(r(xSR - 7), r(syR + 26), 8.5, 11.5, stCol, { stroke: 'none', op: 0.55 });
  }
  if (o.backpack) {
    const bpCol = typeof o.backpack === 'string' ? o.backpack : '#121212';
    const bpEdge = shade(bpCol, 0.22);
    if (o.__back) { // full laptop backpack pack on back
      torso += celShape(`M ${r(mx - 23)} ${syTop + 10} Q ${r(mx)} ${syTop + 3} ${r(mx + 23)} ${syTop + 10} L ${r(mx + 26)} ${hipY - 4} Q ${r(mx)} ${hipY + 5} ${r(mx - 26)} ${hipY - 4} Z`, bpCol, { sw: SW.outer, light: Lt, shDepth: 9, rimW: 2.2 })
        + rect(mx - 19, syTop + 34, 38, 28, bpEdge, { rx: 6, sw: 1.8 })
        + line(mx - 14, syTop + 26, mx + 14, syTop + 26, { stroke: '#64748b', sw: 2 });
    } else { // laptop backpack straps across chest + peeking pack behind shoulders
      back += rect(mx - 25, syTop + 10, 50, 58, bpCol, { rx: 10, sw: SW.mid });
      for (const sd of [-1, 1]) {
        const sx0 = sd < 0 ? xSL + 10 : xSR - 10;
        torso += path(`M ${r(sx0)} ${r((sd < 0 ? syL : syR) + 4)} Q ${r(mx + sd * 15)} ${syTop + 34} ${r(mx + sd * 18)} ${hipY - 8}`, 'none', { stroke: bpCol, sw: 7.5 })
          + path(`M ${r(sx0)} ${r((sd < 0 ? syL : syR) + 4)} Q ${r(mx + sd * 15)} ${syTop + 34} ${r(mx + sd * 18)} ${hipY - 8}`, 'none', { stroke: bpEdge, sw: 2.2, op: 0.55 });
      }
      torso += line(mx - 15, syTop + 40, mx + 15, syTop + 40, { stroke: '#2d333b', sw: 3 }) + rect(-5, syTop + 37, 10, 6, '#94a3b8', { rx: 1.5, sw: 1.2 });
    }
  }
  if (o.shoulderGamchha) { // red-white checkered gamcha draped over shoulder with swaying tail
    const gcId = uid('sgc'), gcCol = typeof o.shoulderGamchha === 'string' ? o.shoulderGamchha : '#c9352b';
    const mwG = motionWave(o, 'gamchha');
    torso += `<defs><pattern id="${gcId}" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="${gcCol}"/><rect x="0" y="0" width="3" height="9" fill="#f4efe3" opacity=".88"/><rect x="0" y="5" width="9" height="1.8" fill="#7e1d18" opacity=".6"/></pattern></defs>`;
    const gx = xSL + 11;
    torso += celShape(`M ${r(gx - 7)} ${r(syL + 2)} Q ${r(gx + 8)} ${r(syL + 4)} ${r(gx + 11)} ${r(syL + 18)} Q ${r(gx + 11 + mwG.mid * 0.4)} ${r(syL + 46)} ${r(gx + 9 + mwG.tip * 0.8)} ${r(syL + 74)} L ${r(gx - 7 + mwG.tip * 0.8)} ${r(syL + 72)} Q ${r(gx - 7 + mwG.mid * 0.3)} ${r(syL + 42)} ${r(gx - 7)} ${r(syL + 2)} Z`, `url(#${gcId})`, { sw: SW.mid, light: Lt, shDepth: 6, rimW: 1.8 });
  }
  if (o.waistPouch && !o.__back) { // leather money/coin pouch clipped on waist belt
    const wpCol = typeof o.waistPouch === 'string' ? o.waistPouch : '#6f4529';
    torso += line(xHL + 2, hipY - 5, xHR - 2, hipY - 5, { stroke: '#2b1f18', sw: 3.4 });
    torso += rect(mx + 6, hipY - 8, 20, 17, wpCol, { rx: 3.5, sw: SW.mid * 0.85 })
      + path(`M ${mx + 6} ${hipY - 8} L ${mx + 26} ${hipY - 8} L ${mx + 16} ${hipY} Z`, shade(wpCol, -0.2), { sw: 1.4 })
      + circ(mx + 16, hipY + 1, 1.8, '#e9c46a', { stroke: 'none' });
  }
  if (o.batWings) { // funny cartoon bat wings behind shoulders
    const kW = typeof o.batWings === 'number' ? o.batWings : 1;
    const flap = Math.sin((o.t ?? 0) * 14) * 14 * kW;
    for (const sd of [-1, 1]) {
      const wd = `M ${sd * 14} ${syTop + 18} Q ${sd * 54} ${syTop - 22 - flap} ${sd * 86} ${syTop - 4 - flap} Q ${sd * 72} ${syTop + 26 - flap * 0.4} ${sd * 64} ${syTop + 42} Q ${sd * 48} ${syTop + 24} ${sd * 38} ${syTop + 46} Q ${sd * 24} ${syTop + 28} ${sd * 14} ${syTop + 42} Z`;
      back += celShape(wd, '#2d283e', { sw: 3.0, light: Lt, shDepth: 6, rimW: 1.8, inner: path(`M ${sd * 14} ${syTop + 18} Q ${sd * 50} ${syTop - 8 - flap * 0.6} ${sd * 82} ${syTop - 3 - flap} M ${sd * 44} ${syTop + 6 - flap * 0.3} L ${sd * 64} ${syTop + 40} M ${sd * 34} ${syTop + 14 - flap * 0.15} L ${sd * 38} ${syTop + 44}`, 'none', { stroke: '#15121f', sw: 2 }) });
    }
  }
  if (o.badge) torso += rect(mx - 9, syTop + 22, 18, 22, '#2f7a4a', { sw: SW.mid * 0.8 }) + circ(mx, syTop + 33, 5, 'none', { stroke: '#e6d27a', sw: 1.6 });
  if (o.idCard && !o.__back) {
    const lanCol = typeof o.idCard === 'string' ? o.idCard : '#1d3557';
    torso += path(`M ${r(mx - 8)} ${syTop + 2} Q ${r(mx - 3)} ${syTop + 24} ${r(mx)} ${syTop + 38} Q ${r(mx + 3)} ${syTop + 24} ${r(mx + 8)} ${syTop + 2}`, 'none', { stroke: lanCol, sw: 3.2 });
    torso += rect(mx - 9.5, syTop + 38, 19, 24, '#f8fafc', { rx: 2.5, sw: 1.8 })
      + rect(mx - 9.5, syTop + 38, 19, 6.5, lanCol, { rx: 1.5, stroke: 'none' })
      + rect(mx - 5.5, syTop + 47, 11, 6.5, '#93c5fd', { rx: 1.2, sw: 1 })
      + line(mx - 6, syTop + 57, mx + 6, syTop + 57, { stroke: '#475569', sw: 1.4 });
  }
  if (o.mala === 'rudraksha' && !o.__back) {
    for (let k = -6; k <= 6; k++) torso += circ(mx + k * 5.0, syTop + 56 - k * k * 1.15, 4.8, '#8a4220', { sw: 1.35, stroke: '#2b160d' });
  }

  // arms (auto-swing naturally if walking and pose is 'down')
  const pL = isWalk && o.poseL === 'down' ? [6 + 18 * Math.sin(o.walk), 8 + 24 * Math.sin(o.walk)] : o.poseL;
  const pR = isWalk && o.poseR === 'down' ? [6 - 18 * Math.sin(o.walk), 8 - 24 * Math.sin(o.walk)] : o.poseR;
  const sxL = xSL + 3.5 + ay * 5.2, sxR = xSR - 3.5 - ay * 5.2;
  const syArmL = syL + 17.5, syArmR = syR + 17.5;
  const solve = (sd, pose, sx, syA, to) => {
    if (!to) return pose;
    const a = M.ikArm(sd, to[0] - sx, to[1] - syA, o.armScale ?? 1, to[3] ?? -1), p0 = Array.isArray(pose) ? pose : (POSES[pose] ?? POSES.down), w = to[2] ?? 1;
    return [p0[0] + (a[0] - p0[0]) * w, p0[1] + (a[1] - p0[1]) * w];
  };
  const aL = arm(-1, solve(-1, pL, sxL, syArmL, o.handToL), sxL, syArmL, o), aR = arm(1, solve(1, pR, sxR, syArmR, o.handToR), sxR, syArmR, o);
  const armsBehind = o.poseL === 'down' && o.poseR === 'down';
  const farP = Array.isArray(qy > 0 ? pR : pL) ? (qy > 0 ? pR : pL) : (POSES[qy > 0 ? pR : pL] ?? POSES.down);
  const farBack = ay > 0.28 && !(qy > 0 ? o.handToR : o.handToL) && Math.abs(farP[1]) < 45 && Math.abs(farP[0]) < 48;
  const shCol = o.coat ?? o.vest ?? o.top;
  const shBlend = (sd, sx, syA) => (!o.shawl && !o.sash && !isSaree(o) && !o.sleeveShort && o.sleeve !== 'skin' && (o.sleeve ?? o.top) === shCol) ? ell(sx - sd * 2.4, syA + 2.5, 4.0, 4.6, shCol, { stroke: 'none' }) : '';
  const aLsvg = aL.svg + (farBack && qy < 0 ? '' : shBlend(-1, sxL, syArmL)), aRsvg = aR.svg + (farBack && qy > 0 ? '' : shBlend(1, sxR, syArmR));
  arms = farBack ? (qy > 0 ? aLsvg : aRsvg) : aLsvg + aRsvg; if (farBack) back += (qy > 0 ? aR.svg : aL.svg);

  // braid hanging in front (multi-segment follow-through sway)
  if (o.hair === 'braid') {
    const by = syTop + 4, bx0 = cx + 12 * (1 - 0.55 * ay) - yaw * 14;
    for (let i = 0; i < 6; i++) {
      const u = i / 5;
      const bx = bx0 + mwBraid.mid * u * 0.45 + mwBraid.tip * u * u;
      front += ell(bx, by + i * 13, 7.5 - i * 0.4, 8, o.hairColor ?? C.hair, { sw: 2.0 });
    }
    const tx = bx0 + mwBraid.mid * 0.45 + mwBraid.tip;
    front += path(`M ${r(tx - 4)} ${by + 70} L ${r(tx + 4)} ${by + 70} L ${r(tx + 2 + mwBraid.flutter * 0.4)} ${by + 82} L ${r(tx - 2 + mwBraid.flutter * 0.4)} ${by + 82} Z`, o.ribbon ?? '#c9352b', { sw: 1.7 });
  }

  // head
  const headY = shoulderY - R * 1.48 + (o.neck ?? 0);
  const hTilt = (o.headTilt ?? 0) + (isWalk ? Math.cos(o.walk) * 1.4 : Math.sin((o.t ?? 0) * 1.1) * 0.65);
  hd = g(head(o, R, ex), `translate(${r(headXShift)} ${headY + (o.headDy ?? 0)}) rotate(${r(hTilt)} 0 ${R * 0.9})`);

  // props in hand
  let props = '';
  const hc = [(aL.hand[0] + aR.hand[0]) / 2, (aL.hand[1] + aR.hand[1]) / 2];
  if (o.prop === 'passport') props += g(rect(-12, -16, 24, 32, '#2f6b45', { rx: 2, sw: 2.4 }) + circ(0, -2, 6, 'none', { stroke: '#e3cf73', sw: 1.8 }) + line(-6, 9, 6, 9, { stroke: '#e3cf73', sw: 1.4 }), `translate(${hc[0]} ${hc[1] + 6})`);
  if (o.prop === 'bag') {
    const bSw = clamp(-(o.drag ?? o.vel ?? 0) * 14 - Math.sin(o.walk ?? 0) * 5, -20, 20);
    props += g(rect(-30, -24, 60, 46, '#3e5f8f', { rx: 4, sw: 2.8 }) + path('M -10 -24 L -10 -32 L 10 -32 L 10 -24', 'none', { sw: 2.6 }) + line(-30, -6, 30, -6, { sw: 1.6, op: 0.5 }), `translate(${hc[0]} ${hc[1] + 12}) rotate(${r(bSw)} 0 -24)`);
  }
  if (o.prop === 'cloth') props += g(path('M -24 -8 Q 0 -14 24 -8 L 22 10 Q 0 4 -22 10 Z', C.white, { sw: 2.4 }), `translate(${hc[0]} ${hc[1] + 2})`);
  if (o.prop === 'baby') props += g(ell(0, 0, 26, 15, C.white, { sw: 2.6 }) + circ(18, -4, 9, o.skin, { sw: 2.2 }) + path('M 15 -4 q 2 2 4 0 M 21 -4 q 2 2 4 0', 'none', { sw: 1.4 }), `translate(${hc[0]} ${hc[1] - 2})`);
  if (o.prop === 'phone') props += g(rect(-6, -11, 12, 22, '#222', { rx: 2, sw: 2 }), `translate(${o.poseR === 'phone' ? aR.hand[0] : aL.hand[0]} ${o.poseR === 'phone' ? aR.hand[1] : aL.hand[1]})`);
  if (o.prop === 'stick') props += line(aR.hand[0] + 2, aR.hand[1] - 30, aR.hand[0] + 6, -4, { stroke: '#7a5232', sw: 5 });

  if (o.propSvg) {
    if (o.propLock?.twoHand && o.propLock.g2 && o.propHand === 'C') {
      const p1 = aL.hand, p2 = aR.hand, lk = o.propLock;
      const gMidX = (lk.g1[0] + lk.g2[0]) / 2, gMidY = (lk.g1[1] + lk.g2[1]) / 2;
      const handAng = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
      const rot = (o.propAngle !== undefined && lk.mode !== 'shaft') ? (o.propAngle * Math.PI / 180) : (handAng - lk.axis);
      const cs = Math.cos(rot), sn = Math.sin(rot);
      const ox = hc[0] - (gMidX * cs - gMidY * sn), oy = hc[1] - (gMidX * sn + gMidY * cs);
      props += g(o.propSvg, `translate(${r(ox)} ${r(oy)}) rotate(${r(rot * 180 / Math.PI)})`);
      if (!o.noGrip) {
        if (lk.mode === 'cradle') props += edgeGripOver(aL.hand, -1, o.skin) + edgeGripOver(aR.hand, 1, o.skin);
        else props += gripOver(aL.hand, -1, o.skin, aL.ang) + gripOver(aR.hand, 1, o.skin, aR.ang);
      }
    } else {
      const A1 = o.propHand === 'L' ? aL : aR, hp = o.propHand === 'C' ? hc : A1.hand;
      const pRot = o.propAngle ? ` rotate(${r(o.propAngle)})` : '';
      const gOff = (!o.propLock?.twoHand && o.propLock?.g1 && o.propHand !== 'C') ? ` translate(${r(-o.propLock.g1[0])} ${r(-o.propLock.g1[1])})` : '';
      props += g(o.propSvg, `translate(${r(hp[0])} ${r(hp[1])})${pRot}${gOff}`);
      if (o.propHand !== 'C' && !o.noGrip) props += gripOver(A1.hand, o.propHand === 'L' ? -1 : 1, o.skin, A1.ang);
    }
  }
  if (o.headProp) props += g(o.headProp, `translate(${r(headXShift)} ${headY + (o.headDy ?? 0) - R * 1.02})`);
  const shadowRx = isWalk ? 46 - Math.abs(Math.sin(o.walk)) * 5 : 46;
  const shadow = groundShadowSvg(o, shadowRx, 7.5, 0);
  const hairBehind = (['hijab', 'hijabOld', 'keffiyeh'].includes(o.headwear)) ? '' : g(hairBack({ ...o, __hairOnly: true }, R), `translate(${r(headXShift)} ${headY + (o.headDy ?? 0)}) rotate(${r(hTilt)} 0 ${R * 0.9})`);
  const lean = o.lean ?? (isWalk ? (o.drag ?? o.vel ?? 0) * 4.5 : 0);
  const sqX = o.sqX ?? (isWalk ? (Math.abs(Math.sin(o.walk)) < 0.25 ? 1.025 : 0.988) : 1);
  const sqY = o.sqY ?? (2 - sqX);
  let upper = hairBehind + back + torso + (o.lapSvg ?? '') + (armsBehind ? arms + hd : hd + arms) + front + props;
  if (Math.abs(lean) > 0.1 || Math.abs(sqX - 1) > 0.002) upper = g(upper, `translate(0 -92) rotate(${r(lean)}) scale(${sqX.toFixed(3)} ${sqY.toFixed(3)}) translate(0 92)`);
  const body = shadow + legs + lower + upper;
  return g(body, o.tf);
}

// Back view (turnaround)
function characterBack(o) { return withLW(CHAR_LW, () => characterBackSvg(o)); }
function characterBackSvg(o) {
  const o2 = { ...o, expr: 'neutral' };
  const R0 = o.R ?? 30, R = 56;
  const Lt = resolveLight(o);
  const isWalk = o.walk !== undefined && !o.sit;
  const bounce = isWalk ? -Math.abs(Math.sin(o.walk)) * 6.5 : 0;
  const wornTop = o.vest ?? null;
  let s = character({ ...o2, yaw: 0, __back: true, topDetail: ['sash'].includes(o.topDetail) ? o.topDetail : null, pocket: false, badge: false, tie: null, vest: null, ...(wornTop ? { top: wornTop } : {}), poseL: 'down', poseR: 'down', ...(o.poseL ? { poseL: o.poseL } : {}), ...(o.poseR ? { poseR: o.poseR } : {}), prop: null, beard: null, mustache: null, glasses: false, blush: false, hair: o.hair === 'braid' ? null : o.hair });
  const shoulderY = -186 + (o.sitLift ?? (o.sit ? 58 : 0)) + bounce, headY = shoulderY - R0 * 1.48 + (o.neck ?? 0);
  const lw0 = LW; LW = 1;
  let b = '';
  const hc = o.hairColor ?? C.hair;
  const mwB = motionWave(o, 'braid');
  const mwG = motionWave(o, 'gamchha');
  const mwH = motionWave(o, 'hijab');
  if (o.headwear === 'keffiyeh' || o.headwear === 'hijab' || o.headwear === 'hijabOld') {
    const col = o.headwear === 'keffiyeh' ? C.white : (o.hijabColor ?? C.white);
    const d = `M ${-R * 1.12} ${R * 0.6} L ${-R * 1.12} ${-R * 0.05} A ${R * 1.12} ${R * 1.2} 0 0 1 ${R * 1.12} ${-R * 0.05} Q ${r(R * 1.16 + mwH.mid * 0.4)} ${R * 0.3} ${r(R * 1.12 + mwH.tip * 0.6)} ${R * 0.6} Q ${r(mwH.tip * 0.35)} ${R * 1.2} ${r(-R * 1.12 + mwH.tip * 0.6)} ${R * 0.6} Z`;
    let inn = path(`M 0 ${-R * 0.9} L 0 ${R * 0.8}`, 'none', { sw: 1.25, op: 0.28 });
    if (o.bun) inn += path(`M ${-R * 0.34} ${R * 0.1} Q ${-R * 0.42} ${-R * 0.42} 0 ${-R * 0.44} Q ${R * 0.42} ${-R * 0.42} ${R * 0.34} ${R * 0.1}`, 'none', { sw: 1.8, op: 0.45 });
    b += celShape(d, col, { sw: 3.7, light: Lt, shDepth: 11, rimW: 3.4, inner: inn });
  } else {
    for (const sd of [-1, 1]) {
      const exE = sd * R * 0.92;
      b += celShape(`M ${r(exE - R * 0.16)} 4 A ${r(R * 0.16)} ${r(R * 0.25)} 0 1 0 ${r(exE + R * 0.16)} 4 A ${r(R * 0.16)} ${r(R * 0.25)} 0 1 0 ${r(exE - R * 0.16)} 4 Z`, o.skin ?? C.skin, { sw: 2.8, light: Lt, shDepth: 5, rimW: 2.0 });
    }
    b += celShape(headShape(R, o.headShape), o.skin ?? C.skin, { sw: 3.8, light: Lt, shDepth: 12, rimW: 3.2 });
    if (['long', 'bob', 'ponytail', 'braid', 'bun', 'lowbun', 'wavy', 'halfup'].includes(o.hair)) {
      b += hairBack({ ...o, __hairOnly: true }, R);
      const flowsDown = ['long', 'wavy', 'halfup'].includes(o.hair);
      b += celShape(`M ${-R * 0.96} ${R * 0.65} C ${-R * 1.38} ${-R * 1.72} ${R * 1.38} ${-R * 1.72} ${R * 0.96} ${R * 0.65} Q 0 ${R * 0.98} ${-R * 0.96} ${R * 0.65} Z`, hc, { sw: flowsDown ? 0 : 3.6, stroke: flowsDown ? 'none' : C.ink, light: Lt, shDepth: 11, rimW: 3.4, rimMul: 0.88, noShade: flowsDown });
      if (flowsDown) b += path(`M ${-R * 0.96} ${R * 0.65} C ${-R * 1.38} ${-R * 1.72} ${R * 1.38} ${-R * 1.72} ${R * 0.96} ${R * 0.65}`, 'none', { sw: 3.6 });
      if (o.hair === 'bun' || o.hair === 'halfup') b += celShape(`M ${-R * (o.hair === 'halfup' ? 0.28 : 0.36)} ${-R * 0.72} A ${R * (o.hair === 'halfup' ? 0.28 : 0.36)} ${R * (o.hair === 'halfup' ? 0.28 : 0.36)} 0 1 0 ${R * (o.hair === 'halfup' ? 0.28 : 0.36)} ${-R * 0.72} A ${R * (o.hair === 'halfup' ? 0.28 : 0.36)} ${R * (o.hair === 'halfup' ? 0.28 : 0.36)} 0 1 0 ${-R * (o.hair === 'halfup' ? 0.28 : 0.36)} ${-R * 0.72} Z`, hc, { sw: 3.4, light: Lt, shDepth: 8, rimW: 2.6, rimMul: 0.75 });
      if (o.hair === 'lowbun') b += celShape(`M ${-R * 0.34} ${R * 0.75} A ${R * 0.34} ${R * 0.34} 0 1 0 ${R * 0.34} ${R * 0.75} A ${R * 0.34} ${R * 0.34} 0 1 0 ${-R * 0.34} ${R * 0.75} Z`, hc, { sw: 3.4, light: Lt, shDepth: 8, rimW: 2.6, rimMul: 0.75 });
    } else if (o.hair === 'bald') {
      b += celShape(`M ${-R * 0.90} ${-R * 0.15} Q 0 ${R * 0.10} ${R * 0.90} ${-R * 0.15} Q ${R * 0.85} ${R * 0.68} 0 ${R * 0.82} Q ${-R * 0.85} ${R * 0.68} ${-R * 0.90} ${-R * 0.15} Z`, o.hairColor ?? C.grey, { sw: 3.0, light: Lt, shDepth: 9, rimW: 2.6 });
    } else if (o.hair) {
      b += celShape(`M ${-R * 0.93} ${R * 0.16} C ${-R * 1.06} ${-R * 1.52} ${R * 1.06} ${-R * 1.52} ${R * 0.93} ${R * 0.16} L ${R * 0.46} ${R * 0.74} Q 0 ${R * 0.66} ${-R * 0.46} ${R * 0.74} Z`, hc, { sw: 3.6, light: Lt, shDepth: 11, rimW: 3.0, rimMul: 0.78 });
      if (o.topknot && !o.headwear) b += celShape(`M ${-R * 0.3} ${-R * 0.72} A ${R * 0.3} ${R * 0.3} 0 1 0 ${R * 0.3} ${-R * 0.72} A ${R * 0.3} ${R * 0.3} 0 1 0 ${-R * 0.3} ${-R * 0.72} Z`, hc, { sw: 3.4, light: Lt, shDepth: 7, rimW: 2.5 });
      if (o.hair === 'curly') for (let i = 0; i < 7; i++) b += circ(-R * 0.6 + i * R * 0.2, R * 0.48 + Math.sin(i) * 2.5, R * 0.16, hc, { sw: 2.4 });
    }
    if (o.headwear === 'tupi') b += celShape(`M ${-R * 0.84} ${-R * 0.50} Q ${-R * 0.86} ${-R * 1.24} 0 ${-R * 1.26} Q ${R * 0.86} ${-R * 1.24} ${R * 0.84} ${-R * 0.50} Q 0 ${-R * 0.66} ${-R * 0.84} ${-R * 0.50} Z`, C.white, { sw: 3.5, light: Lt, shDepth: 9, rimW: 2.8 });
    if (o.headwear === 'pagri') {
      const pc = o.pagriColor ?? '#f8f5ea', pt = o.pagriTrim ?? '#d4af37';
      b += celShape(`M ${-R * 1.05} ${-R * 0.14} C ${-R * 1.22} ${-R * 0.92} ${-R * 0.72} ${-R * 1.48} 0 ${-R * 1.44} C ${R * 0.72} ${-R * 1.48} ${R * 1.22} ${-R * 0.92} ${R * 1.05} ${-R * 0.14} Q 0 ${-R * 0.34} ${-R * 1.05} ${-R * 0.14} Z`, pc, { sw: 3.6, light: Lt, shDepth: 11, rimW: 3.0, inner: path(`M ${-R * 0.96} ${-R * 0.48} Q 0 ${-R * 0.70} ${R * 0.96} ${-R * 0.48}`, 'none', { stroke: pt, sw: 3.2, op: 0.88 }) + path(`M ${-R * 0.86} ${-R * 0.88} Q 0 ${-R * 1.16} ${R * 0.86} ${-R * 0.88}`, 'none', { sw: 2.0, op: 0.45 }) });
      b += celShape(`M ${R * 0.14} ${-R * 0.28} Q ${R * 0.42} ${R * 0.18} ${R * 0.36} ${R * 0.62} L ${R * 0.08} ${R * 0.58} Q ${R * 0.12} ${R * 0.14} ${-R * 0.02} ${-R * 0.28} Z`, pc, { sw: 2.8, light: Lt, shDepth: 6, rimW: 1.8 });
    }
    if (o.headwear === 'headband') {
      const pid = uid('bchk');
      b += `<defs><pattern id="${pid}" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#c9352b"/><rect x="0" y="0" width="3" height="9" fill="#f4efe3" opacity=".85"/><rect x="0" y="5" width="9" height="1.6" fill="#7e1d18" opacity=".6"/></pattern></defs>`;
      b += path(`M ${-R - 1} ${-R * 0.62} Q 0 ${-R * 0.74} ${R + 1} ${-R * 0.62} L ${R} ${-R * 0.36} Q 0 ${-R * 0.48} ${-R} ${-R * 0.36} Z`, `url(#${pid})`, { sw: 3.2 });
      const bt1 = `M -6 ${-R * 0.5} Q ${r(-12 + mwG.mid * 0.5)} ${-R * 0.26} ${r(-18 + mwG.tip)} ${r(-R * 0.02)} L ${r(-5 + mwG.tip * 0.9)} ${r(-R * 0.01)} Q ${r(-3 + mwG.mid * 0.35)} ${-R * 0.26} 0 ${-R * 0.46} Z`;
      const bt2 = `M 6 ${-R * 0.5} Q ${r(12 + mwG.mid * 0.6)} ${-R * 0.26} ${r(19 + mwG.tip * 1.1)} ${r(-R * 0.08)} L ${r(6 + mwG.tip * 0.95)} ${r(0)} Q ${r(3 + mwG.mid * 0.4)} ${-R * 0.26} 0 ${-R * 0.46} Z`;
      b += celShape(bt1, `url(#${pid})`, { sw: 2.6, light: Lt, shDepth: 5, rimW: 2.0 }) + celShape(bt2, `url(#${pid})`, { sw: 2.6, light: Lt, shDepth: 5, rimW: 2.0 });
    }
  }
  if (o.hair === 'braid') {
    let br = '';
    for (let i = 0; i < 6; i++) {
      const u = i / 5, bx = mwB.mid * u * 0.5 + mwB.tip * u * u;
      br += ell(bx, R * 0.9 + i * 9, 5.5 - i * 0.35, 5.5, hc, { sw: 1.9 });
    }
    const tx = mwB.mid * 0.5 + mwB.tip;
    b += br + path(`M ${r(tx - 3)} ${R * 0.9 + 52} L ${r(tx + 3)} ${R * 0.9 + 52} L ${r(tx + 2 + mwB.flutter * 0.4)} ${R * 0.9 + 60} L ${r(tx - 2 + mwB.flutter * 0.4)} ${R * 0.9 + 60} Z`, o.ribbon ?? '#c9352b', { sw: 1.6 });
  }
  if (['mathal', 'hat', 'cap'].includes(o.headwear)) b += hairFront({ headwear: o.headwear, hatColor: o.hatColor, capColor: o.capColor, light: Lt }, R);
  LW = lw0;
  s += g(b, `translate(0 ${headY}) scale(${(R0 / 56).toFixed(4)})`);
  return s;
}

/** Side-profile view (dir: 'left' | 'right') for character turnarounds & side shots */
function characterSide(o, dir = 'right') { return withLW(CHAR_LW, () => characterSideSvg(o, dir)); }
/** convex hull (Andrew) — cloth hanging over a pair of legs in any pose */
function hull(pts) {
  const P = pts.map(p => [p[0], p[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (A) => { const h = []; for (const p of A) { while (h.length > 1 && x(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(P), ...half(P.reverse())];
}
/** points along a hip-knee-ankle chain up to `len`, widened on both sides (w0 at the hip -> w1 at the end) */
function along(chain, len, w0, w1) {
  const out = []; let left = len, done = 0;
  for (let i = 0; i < chain.length - 1 && left > 0; i++) {
    const [a, b] = [chain[i], chain[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = Math.min(1, left / d), nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d;
    for (const u of [0, t]) { const w = w0 + (w1 - w0) * Math.min(1, (done + u * d) / len), px = a[0] + (b[0] - a[0]) * u, py = a[1] + (b[1] - a[1]) * u; out.push([px + nx * w, py + ny * w], [px - nx * w, py - ny * w]); }
    left -= d * t; done += d * t;
  }
  return out;
}
function characterSideSvg(o, dir) {
  const sd = dir === 'left' ? -1 : 1;
  o = { skin: C.skin, top: '#d06c3b', expr: 'neutral', poseL: 'down', poseR: 'down', R: 30, ...o };
  if (o.gender === 'male' && (o.orna || o.bottom === 'skirt')) o = { ...o, orna: false, bottom: o.bottom === 'skirt' ? 'pajama' : o.bottom };
  if (o.gender === 'female' && o.bottom === 'lungi') o = { ...o, bottom: 'skirt' };
  const Lt = resolveLight(o);
  o = { ...o, __light: Lt };
  const ex = exprOf(o);
  const rig = o.rig ?? (o.sit ? M.RIG.sit : o.walk !== undefined ? M.gait(o.walk / (2 * Math.PI) + 0.25, 110, M.GAITS.normal) : M.RIG.stand);
  const R = o.R;
  const mwHem = motionWave(o, 'hem');
  const mwAanchol = motionWave(o, 'aanchol');
  const mwOrna = motionWave(o, 'orna');
  const mwTie = motionWave(o, 'tie');
  const tw = Math.round((o.torsoW ?? 54) * 0.60), tbw = Math.round((o.torsoBW ?? o.torsoW ?? 54) * 0.62);
  const shoulderY = -186, hipY = -96, JY = M.JY;
  const J = [rig.jx * sd, JY + rig.drop];
  const tf = `translate(${r(J[0])} ${r(rig.drop)}) rotate(${r(rig.torso * sd)} 0 ${JY})`;
  const isCloth = o.bottom === 'pajama', legCol = legColorOf(o), legW = isCloth ? 12.5 : (o.legW ?? 9.5);
  const leg = (f) => { const ax = rig[f + 'x'], ay = rig[f + 'y'], k = M.knee(rig.jx, J[1], ax, ay); return [[J[0], J[1]], [k[0] * sd, k[1]], [ax * sd, ay]]; };
  const chains = { f: leg('f'), n: leg('n') };
  const drawLeg = (f) => {
    const c = chains[f], [ax, ay] = c[2], ang = rig[f + 'a'] * sd, dx = ax - c[1][0], dy = ay - c[1][1], d = Math.hypot(dx, dy) || 1;
    const foot = g(drawFoot(0, 11, sd, o), `translate(${r(ax)} ${r(ay)}) rotate(${r(ang)})`);
    if (!isCloth) return foot + limb(c, legCol, legW, { light: Lt });
    const e = (k) => [ax + dx / d * k, ay + dy / d * k];
    return foot + rawStroke(seg([c[0], c[1], e(6.1)]), C.ink, legW + 5.6 * LW, 'butt') + rawStroke(seg([c[0], c[1], e(4.5)]), legCol, legW, 'butt');
  };
  const lowest = Math.max(chains.n[2][1], chains.f[2][1]);
  const lying = Math.abs(rig.torso) > 60 && rig.drop > 60;
  const shadow = lying ? groundShadowSvg({ ...o, shDx: -20 * sd + (o.shDx ?? 0) }, 120, 7, 0) : groundShadowSvg(o, 36 + Math.abs(rig.nx - rig.fx) * 0.12, 7, rig.jx * 0.5 * sd);
  let s = '';
  // ---- arms
  const poseN = sd > 0 ? (o.poseR !== 'down' ? o.poseR : (o.poseN ?? o.poseR)) : (o.poseL !== 'down' ? o.poseL : (o.poseN ?? o.poseL));
  const poseF = sd > 0 ? o.poseL : o.poseR, wN = o.rigArms ? 0 : 1;
  const angles = (pose, a1, a2) => {
    if (pose === 'down' || pose === undefined || !wN) return [a1, a2];
    if (pose === 'phone') return [44, -158];
    const p = Array.isArray(pose) ? pose : (POSES[pose] ?? POSES.down);
    return [Math.abs(p[0]), Math.abs(p[1])];
  };
  const toward = (a, to) => { if (!to) return a; const p = M.toTorso(rig, to[0] * sd, to[1] - (rig.y ?? 0)), k = M.ikArm(1, p[0], p[1] - M.SHY, o.armScale ?? 1, to[3] ?? -1), w = to[2] ?? 1; return [a[0] + (k[0] - a[0]) * w, a[1] + (k[1] - a[1]) * w]; };
  const handN = (sd > 0 ? o.handR : o.handL) ?? o.handN, handF = (sd > 0 ? o.handL : o.handR) ?? o.handN;
  const aN = arm(sd, toward(angles(poseN, rig.n1, rig.n2), o.handToN), -sd * 2, shoulderY + 15, { ...o, handL: handN, handR: handN });
  const aF = arm(sd, toward(angles(poseF, rig.f1, rig.f2), o.handToF), sd * 3, shoulderY + 15, { ...o, handL: handF, handR: handF });
  // ---- upper body
  const headY = shoulderY - R * 1.48 + (o.neck ?? 0) + (o.headDy ?? 0), hx = sd * 4 + (o.headDx ?? 0);
  const hRot = `rotate(${r(rig.head * sd + (o.headTilt ?? 0))} 0 ${R * 0.9})`;
  const prof = !o.head34, hairB = prof ? g(headProfile(o, R, ex, sd, 'back'), `translate(${r(hx)} ${r(headY)}) ${hRot}`) : ['hijab', 'hijabOld', 'keffiyeh'].includes(o.headwear) ? '' : g(hairBack({ ...o, __hairOnly: true, facing: dir, faceTurn: sd * 0.86 }, R), `translate(${r(hx - sd * 10)} ${r(headY)}) ${hRot}`);
  s += g(hairB + aF.svg, tf);
  // ---- legs & lower garment
  s += drawLeg('f') + drawLeg('n');
  const both = (len, w0, w1) => [...along(chains.f, len, w0, w1), ...along(chains.n, len, w0, w1)];
  const waist = [[-tbw / 2 + 1, hipY - 6], [tbw / 2 - 1, hipY - 6]].map(([x, y]) => { const a = rig.torso * sd * Math.PI / 180, dy = y - JY; return [J[0] + x * Math.cos(a) - dy * Math.sin(a), JY + rig.drop + x * Math.sin(a) + dy * Math.cos(a)]; });
  const flat = (pts) => pts.map(p => [p[0], Math.min(p[1], Math.max(lowest + 13, -4))]);
  const lag = mwHem.tip * 1.05;
  const fall = (pts) => { if (rig.drop > 34 || Math.abs(rig.torso) > 40) return pts; const yb = Math.max(...pts.map(p => p[1])), xs = pts.filter(p => p[1] > yb - 60).map(p => p[0]), a = Math.min(...xs), b = Math.max(...xs); return [...pts, [a + 2, yb - 1], [b - 2, yb - 1]]; };
  const cloth = (pts, fill, opt) => sideCloth(flat(opt?.soft === 5 ? pts : fall(pts)), fill, { waistY: waist[0][1], lag, light: Lt, ...opt });
  if (o.bottom === 'skirt') {
    s += cloth([...waist, ...both(89, tbw / 2 - 1, 14)], o.skirt ?? C.white, { color: o.skirt ?? C.white, border: o.border, folds: 3, soft: 8 });
  } else if (o.bottom === 'lungi') {
    const p = lungiPattern(o); s += p.def;
    s += cloth([...waist, ...both(101 - (o.lungiLen ?? 36), tbw / 2 - 1, 12)], `url(#${p.id})`, { color: o.lungi, lag: lag * 0.65 });
  } else if (o.bottom === 'shorts') {
    for (const f of ['f', 'n']) s += cloth([...waist, ...along(chains[f], 32, tbw / 2 - 3, 9)], o.shorts ?? '#3b322d', { sw: SW.outer * 0.9, plain: true, lag: 0, soft: 5 });
  }
  // ---- torso & flowing panjabi/kurta/saree
  const skirts = (len, w0, w1, fill, opt) => cloth([...waist, ...both(len, w0, w1)], fill, { color: fill, ...opt });
  const bExt = o.belly ? o.belly * 0.52 : 0;
  const frontCurve = sd > 0 ? `Q ${r(tbw / 2 + bExt)} ${shoulderY + 62} ${r(tbw / 2 + bExt * 0.25)} ${hipY}` : `L ${tbw / 2} ${hipY}`;
  const backCurve = sd < 0 ? `Q ${r(-tbw / 2 - bExt)} ${shoulderY + 62} ${r(-tbw / 2 - bExt * 0.25)} ${hipY}` : `L ${-tbw / 2} ${hipY}`;
  const body = `M ${-tw / 2 + 4} ${shoulderY + 2} Q ${-tw / 2} ${shoulderY + 4} ${-tw / 2} ${shoulderY + 12} ${backCurve} L ${r(sd > 0 ? tbw / 2 + bExt * 0.25 : tbw / 2)} ${hipY} ${sd > 0 ? `Q ${r(tbw / 2 + bExt)} ${shoulderY + 62} ${tw / 2} ${shoulderY + 12}` : `L ${tw / 2} ${shoulderY + 12}`} Q ${tw / 2} ${shoulderY + 4} ${tw / 2 - 4} ${shoulderY + 2} Z`;
  const sNeckDy = Math.min(0, (o.neck ?? 0) + (o.headDy ?? 0));
  const neckD = `M ${r(-11 * sd)} ${r(shoulderY - 34 + sNeckDy)} L ${r(8 * sd)} ${r(shoulderY - 24 + sNeckDy)} Q ${6 * sd} ${shoulderY - 8} ${9 * sd} ${shoulderY + 5} L ${-9 * sd} ${shoulderY + 5} Q ${-7 * sd} ${shoulderY - 12} ${r(-11 * sd)} ${r(shoulderY - 34 + sNeckDy)} Z`;
  const neck = celShape(neckD, o.skin, { sw: SW.mid, light: Lt, shDepth: 5.5, rimW: 2.0 });
  const wing = (col, border, len, w, back, kind) => {
    const mwW = motionWave(o, kind);
    const p = M.fromTorso(rig, back, shoulderY + 12), n = Math.min(len, -6 - p[1]); if (n < 26 || Math.abs(rig.torso) > 70) return '';
    const away = -sd * (6 + Math.max(0, rig.torso) * 0.25) + mwW.tip * 1.15;
    return tail(p[0] * sd, p[1], n, w, away, col, border, o.t ?? 0, { mid: -sd * 3 + mwW.mid * 0.75, flutter: mwW.flutter, light: Lt });
  };
  if (isSaree(o)) s += wing(o.sash ?? o.top, o.border, 114, 26, -tw / 2 + 3, 'aanchol');
  if (o.topLen) {
    const L0 = [Math.max(8, JY * -1 - o.topLen), tbw / 2 + 1, tbw / 2 - 3 + (o.flare ?? 0) * 0.35, o.top];
    s += g(neck, tf) + skirts(...L0, { plain: true }) + g(celShape(body, o.top, { sw: SW.outer, light: Lt, shDepth: 11, rimW: Lt?.hasLamp || Lt?.time === 'night' ? 4.0 : 2.8 }), tf) + skirts(...L0, { plain: true, sw: 0 }) + g(path(body, o.top, { stroke: 'none', sw: 0 }), tf);
    if (rig.drop < 40) { const e = L0[0], mid = (c, u) => { const p = along(c, e * u, 0, 0); return p[p.length - 1]; }; for (const c of [chains.n, chains.f]) { const p = mid(c, 0.35), q = mid(c, 0.95); if (e > 30) s += path(`M ${r(p[0] + lag * 0.12)} ${r(p[1])} Q ${r((p[0] + q[0]) / 2 + mwHem.mid * 0.45)} ${r((p[1] + q[1]) / 2)} ${r(q[0] + lag * 0.8)} ${r(q[1])}`, 'none', { stroke: tone(o.top, -0.32), sw: SW.detail, op: 0.46 }); } }
  } else s += g(neck + celShape(body, o.top, { sw: SW.outer, light: Lt, shDepth: 11, rimW: Lt?.hasLamp || Lt?.time === 'night' ? 4.0 : 2.8 }), tf);
  let up = '';
  if (o.topDetail === 'sash') up += celShape(`M ${-sd * (tw / 2 - 2)} ${shoulderY + 4} Q ${sd * 2} ${shoulderY + 30} ${sd * (tw / 2 - 1)} ${shoulderY + 56} L ${sd * (tw / 2 - 1)} ${shoulderY + 76} Q ${-sd * 2} ${shoulderY + 46} ${-sd * (tw / 2 - 1)} ${shoulderY + 24} Z`, o.sash ?? C.white, { sw: SW.mid, light: Lt, shDepth: 6, rimW: 2.2 });
  if (o.vest) up += celShape(`M ${-tw / 2 + 2} ${shoulderY + 2} L ${tw / 2 - 2} ${shoulderY + 2} L ${tw / 2 - 1} ${shoulderY + 82} L ${-tw / 2 + 2} ${shoulderY + 82} Z`, o.vest, { sw: SW.outer * 0.9, light: Lt, shDepth: 9, rimW: 2.5 });
  if (o.coat) {
    const L0 = [Math.max(8, 101 - (o.coatLen ?? 70)), tbw / 2 + 2, tbw / 2 + 1, o.coat], cb = `M ${-tw / 2 - 1} ${shoulderY + 4} L ${tw / 2 + 1} ${shoulderY + 4} L ${tbw / 2 + 2} ${hipY} L ${-tbw / 2 - 2} ${hipY} Z`;
    s += skirts(...L0, { plain: true, sw: SW.outer * 0.9 }) + g(celShape(cb, o.coat, { sw: SW.outer * 0.9, light: Lt, shDepth: 9, rimW: 2.5 }), tf) + skirts(...L0, { plain: true, sw: 0 }) + g(path(cb, o.coat, { stroke: 'none', sw: 0 }), tf);
  }
  if (o.orna) s += wing(o.orna, o.border ?? shade(o.orna, -0.22), 98, 17, -tw / 2 + 2, 'orna');
  if (o.orna) up += celShape(`M ${-tw / 2 + 1} ${shoulderY + 9} Q ${sd * 5} ${shoulderY + 46} ${tw / 2 - 1} ${shoulderY + 9} L ${tw / 2 - 1} ${shoulderY + 26} Q ${sd * 5} ${shoulderY + 66} ${-tw / 2 + 1} ${shoulderY + 26} Z`, o.orna, { sw: SW.mid, light: Lt, shDepth: 6, rimW: 2.2 });
  if (o.shawl) {
    const sc0 = o.shawl, sb0 = o.shawlBorder ?? '#e09f3e';
    s += wing(sc0, sb0, 82, 18, -tw / 2 + 2, 'orna');
    up += celShape(`M ${-tw / 2 + 1} ${shoulderY + 3} Q ${sd * 5} ${shoulderY + 36} ${tw / 2 - 1} ${shoulderY + 12} L ${tw / 2 - 1} ${shoulderY + 30} Q ${sd * 5} ${shoulderY + 56} ${-tw / 2 + 1} ${shoulderY + 34} Z`, sc0, { sw: SW.mid, light: Lt, shDepth: 6, rimW: 2.2, inner: path(`M ${-tw / 2 + 3} ${shoulderY + 26} Q ${sd * 5} ${shoulderY + 48} ${tw / 2 - 2} ${shoulderY + 24}`, 'none', { stroke: sb0, sw: 2.8 }) });
  }
  if (o.tie) up += celShape(`M ${sd * (tw / 2 - 2)} ${shoulderY + 14} Q ${sd * (tw / 2 + 2) + mwTie.mid * 0.5} ${shoulderY + 38} ${sd * (tw / 2 + 5) + mwTie.tip * 0.72} ${shoulderY + 62} L ${sd * (tw / 2) + mwTie.tip * 0.85} ${shoulderY + 70} L ${sd * (tw / 2 - 5) + mwTie.tip * 0.65} ${shoulderY + 58} Z`, o.tie, { sw: SW.mid * 0.8, light: Lt, shDepth: 4, rimW: 1.8 });
  if (o.sweatStains) {
    const stCol = shade(typeof o.top === 'string' && o.top.startsWith('#') ? o.top : '#4EA8DE', -0.28);
    up += ell(0, shoulderY + 30, 8, 11, stCol, { stroke: 'none', op: 0.52 });
  }
  if (o.backpack) {
    const bpCol = typeof o.backpack === 'string' ? o.backpack : '#121212';
    const bpEdge = shade(bpCol, 0.24), bx0 = -sd * (tw / 2 + 1);
    const bpD = `M ${bx0} ${shoulderY + 8} Q ${bx0 - sd * 28} ${shoulderY + 10} ${bx0 - sd * 30} ${shoulderY + 46} Q ${bx0 - sd * 31} ${hipY - 4} ${bx0 - sd * 6} ${hipY} L ${bx0} ${hipY - 4} Z`;
    s += g(celShape(bpD, bpCol, { sw: SW.outer, light: Lt, shDepth: 8, rimW: 2.0 }) + rect(sd > 0 ? bx0 - 27 : bx0 + 13, shoulderY + 34, 14, 28, bpEdge, { rx: 4, sw: 1.6 }), tf);
    up += path(`M ${-sd * 4} ${shoulderY + 6} Q ${sd * 4} ${shoulderY + 26} ${-sd * 2} ${hipY - 12}`, 'none', { stroke: bpCol, sw: 6.5 });
  }
  if (o.shoulderGamchha) {
    const gcId = uid('sgcs'), gcCol = typeof o.shoulderGamchha === 'string' ? o.shoulderGamchha : '#c9352b';
    const mwG = motionWave(o, 'gamchha');
    up += `<defs><pattern id="${gcId}" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="${gcCol}"/><rect x="0" y="0" width="3" height="9" fill="#f4efe3" opacity=".88"/><rect x="0" y="5" width="9" height="1.8" fill="#7e1d18" opacity=".6"/></pattern></defs>`;
    up += celShape(`M ${-sd * 7} ${shoulderY + 3} Q ${sd * 6} ${shoulderY + 4} ${sd * 9} ${shoulderY + 20} Q ${sd * 8 + mwG.mid * 0.4} ${shoulderY + 44} ${sd * 6 + mwG.tip * 0.7} ${shoulderY + 68} L ${-sd * 6 + mwG.tip * 0.7} ${shoulderY + 66} Q ${-sd * 7 + mwG.mid * 0.3} ${shoulderY + 36} ${-sd * 7} ${shoulderY + 3} Z`, `url(#${gcId})`, { sw: SW.mid, light: Lt, shDepth: 5, rimW: 1.6 });
  }
  if (o.waistPouch) {
    const wpCol = typeof o.waistPouch === 'string' ? o.waistPouch : '#6f4529';
    up += line(-tbw / 2, hipY - 5, tbw / 2, hipY - 5, { stroke: '#2b1f18', sw: 3.2 })
      + rect(sd * 4 - 9, hipY - 8, 18, 16, wpCol, { rx: 3, sw: SW.mid * 0.8 })
      + circ(sd * 4, hipY, 1.8, '#e9c46a', { stroke: 'none' });
  }
  if (o.batWings) { // funny cartoon bat wings behind shoulders in side view
    const kW = typeof o.batWings === 'number' ? o.batWings : 1;
    const flap = Math.sin((o.t ?? 0) * 14) * 14 * kW;
    const wd = `M ${-sd * 10} ${shoulderY + 14} Q ${-sd * 46} ${shoulderY - 26 - flap} ${-sd * 78} ${shoulderY - 6 - flap} Q ${-sd * 62} ${shoulderY + 22 - flap * 0.4} ${-sd * 54} ${shoulderY + 38} Q ${-sd * 36} ${shoulderY + 20} ${-sd * 28} ${shoulderY + 40} Z`;
    s += g(celShape(wd, '#2d283e', { sw: 3.0, light: Lt, shDepth: 6, rimW: 1.8 }), tf);
  }
  if (o.idCard) {
    const lanCol = typeof o.idCard === 'string' ? o.idCard : '#1d3557';
    up += path(`M ${sd * 2} ${shoulderY + 3} L ${sd * (tw / 2 + 1)} ${shoulderY + 34}`, 'none', { stroke: lanCol, sw: 3.0 })
      + rect(sd * (tw / 2 + 1) - 3.5, shoulderY + 34, 7, 18, '#f8fafc', { rx: 2, sw: 1.6 })
      + rect(sd * (tw / 2 + 1) - 3.5, shoulderY + 34, 7, 5, lanCol, { rx: 1, stroke: 'none' });
  }
  // ---- head
  up += g(prof ? headProfile({ ...o, look: (o.look ?? 0) * sd }, R, ex, sd) : head({ ...o, facing: dir, faceTurn: sd * o.head34, look: o.look ?? sd * 0.35 }, R, ex), `translate(${r(hx)} ${r(headY)}) ${hRot}`);
  if (o.headProp) up += g(o.headProp, `translate(${r(hx)} ${r(headY - R * 1.02)}) rotate(${r(-rig.torso * sd * 0.7)})`);
  const C2 = [(aN.hand[0] + aF.hand[0]) / 2, (aN.hand[1] + aF.hand[1]) / 2], level = `rotate(${r(-rig.torso * sd)})`;
  const held = (svg, at) => g(svg, `translate(${r(at[0])} ${r(at[1])}) ${level}`);
  if (o.prop === 'stick') {
    const p = M.fromTorso(rig, aN.hand[0] * sd, aN.hand[1]), tip = M.toTorso(rig, p[0] + 6, -3);
    if (rig.drop < 40) up += line(p[0] * 0 + aN.hand[0], aN.hand[1] - 20, tip[0] * sd, tip[1], { stroke: '#7a5232', sw: 5 });
  }
  if (o.prop === 'bag') up += held(rect(-30, -8, 60, 46, '#3e5f8f', { rx: 4, sw: 2.8 }) + path('M -10 -8 L -10 -16 L 10 -16 L 10 -8', 'none', { sw: 2.6 }), aN.hand);
  const two = o.propHand === 'C';
  if (o.propSvg && two) {
    if (o.propLock?.twoHand && o.propLock.g2) {
      const p1 = aF.hand, p2 = aN.hand, lk = o.propLock;
      const gMidX = (lk.g1[0] + lk.g2[0]) / 2, gMidY = (lk.g1[1] + lk.g2[1]) / 2;
      const handAng = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
      const rot = (o.propAngle !== undefined && lk.mode !== 'shaft') ? (o.propAngle * Math.PI / 180 - rig.torso * sd * Math.PI / 180) : (handAng - lk.axis);
      const cs = Math.cos(rot), sn = Math.sin(rot);
      const ox = C2[0] - (gMidX * cs - gMidY * sn), oy = C2[1] - (gMidX * sn + gMidY * cs);
      up += g(o.propSvg, `translate(${r(ox)} ${r(oy)}) rotate(${r(rot * 180 / Math.PI)})`);
      if (!o.noGrip) up += gripOver(aF.hand, sd, o.skin, aF.ang);
    } else up += held(o.propSvg, C2);
  }
  up += aN.svg;
  if (o.propSvg && two && o.propLock?.twoHand && !o.noGrip) up += gripOver(aN.hand, sd, o.skin, aN.ang);
  if (o.propSvg && !two) {
    const far = o.handToN && o.propHand !== 'N' && !o.handToF && ['L', 'R'].includes(o.propHand) && (o.propHand === 'R') !== (sd > 0), q = far ? aF : aN;
    const pRot = o.propAngle ? ` rotate(${r(o.propAngle)})` : '';
    const gOff = (!o.propLock?.twoHand && o.propLock?.g1) ? ` translate(${r(-o.propLock.g1[0])} ${r(-o.propLock.g1[1])})` : '';
    up += g(o.propSvg, `translate(${r(q.hand[0])} ${r(q.hand[1])}) rotate(${r(-rig.torso * sd)})${pRot}${gOff}`) + (far || o.noGrip ? '' : gripOver(q.hand, sd, o.skin, q.ang));
  }
  s += g(up, tf);
  if (o.only === 'armN') return g(g(aN.svg, tf), rig.y ? `translate(0 ${r(rig.y)})` : null);      // the near arm once more, to lie over another person
  if (rig.y) s = g(s, `translate(0 ${r(rig.y)})`);
  return g(shadow + s, o.tf);
}

// =========================================================== ENVIRONMENT ===
const E = {
  sky1: '#aebbbd', sky2: '#d8d9cc', ground1: '#dcc394', ground2: '#cdb07a', field: '#6f9a4d', fieldDark: '#557d3a',
  wall: '#c98a52', wallSpot: '#b37143', thatch: '#d9b35c', thatchLine: '#a98336', door: '#3f8ea2', win: '#4a2d1f',
  post: '#a46c3c', plinth: '#8f5d3c', leaf: '#6e9a45', leafDark: '#4e7a30', trunk: '#7e8a4a', palmTrunk: '#8a6a45',
};

function coconut(x, y, h, sc = 1, lean = 0) {
  let s = path(`M ${x} ${y} Q ${x + lean * 0.5} ${y - h * 0.5} ${x + lean} ${y - h}`, 'none', { stroke: E.palmTrunk, sw: 9 * sc }) +
    path(`M ${x} ${y} Q ${x + lean * 0.5} ${y - h * 0.5} ${x + lean} ${y - h}`, 'none', { stroke: C.ink, sw: 1.5, op: 0.4 });
  const tx = x + lean, ty = y - h;
  const fr = [[-1, 0.35], [-0.8, -0.25], [-0.25, -0.6], [0.3, -0.6], [0.85, -0.2], [1, 0.4]];
  for (const [dx, dy] of fr) {
    const L = 85 * sc, ex = tx + dx * L, ey = ty + dy * L * 0.8 + 18 * sc;
    s += path(`M ${tx} ${ty} Q ${tx + dx * L * 0.5} ${ty + dy * L * 0.8 - 18 * sc} ${ex} ${ey} Q ${tx + dx * L * 0.55} ${ty + dy * L * 0.6 - 4 * sc} ${tx} ${ty}`, E.leaf, { sw: 2.2 });
    s += path(`M ${tx} ${ty} Q ${tx + dx * L * 0.5} ${ty + dy * L * 0.75 - 12 * sc} ${ex} ${ey}`, 'none', { stroke: E.leafDark, sw: 1.6 });
  }
  return s;
}
function banana(x, y, h, sc = 1, flip = 1) {
  let s = rect(x - 9 * sc, y - h, 18 * sc, h, E.trunk, { sw: 2.6, rx: 4 }) + line(x - 2, y - h + 10, x - 2, y - 6, { sw: 1.4, op: 0.35 });
  const tx = x, ty = y - h;
  const leaves = [[-1, -0.9, 150], [1, -1, 160], [-1, 0.1, 170], [1, 0.15, 165], [-0.25, -1.4, 140], [0.45, -1.3, 150]];
  for (const [dx, dy, L0] of leaves) {
    const L = L0 * sc, ex = tx + dx * L * 0.9 * flip, ey = ty + dy * L * 0.7;
    const nx = -(ey - ty), ny = (ex - tx); const nl = Math.hypot(nx, ny) || 1; const w = 36 * sc;
    const mx = (tx + ex) / 2, my = (ty + ey) / 2;
    s += path(`M ${tx} ${ty} Q ${mx + nx / nl * w} ${my + ny / nl * w} ${ex} ${ey} Q ${mx - nx / nl * w} ${my - ny / nl * w} ${tx} ${ty} Z`, E.leaf, { sw: 2.4 });
    s += path(`M ${tx} ${ty} L ${ex} ${ey}`, 'none', { stroke: E.leafDark, sw: 2 });
    for (let k = 1; k < 5; k++) { const px = tx + (ex - tx) * k / 5, py = ty + (ey - ty) * k / 5; s += line(px, py, px + nx / nl * w * 0.55, py + ny / nl * w * 0.55, { stroke: E.leafDark, sw: 1.2, op: 0.7 }); }
  }
  return s;
}
function haystack(x, y, w, h) {
  let s = line(x, y - h - 30, x, y - h + 20, { stroke: '#6b4a2c', sw: 4 });
  s += path(`M ${x - w / 2} ${y} C ${x - w / 2} ${y - h * 0.9} ${x - w * 0.18} ${y - h} ${x} ${y - h} C ${x + w * 0.18} ${y - h} ${x + w / 2} ${y - h * 0.9} ${x + w / 2} ${y} Z`, E.thatch, { sw: 2.8 });
  for (let i = -4; i <= 4; i++) s += path(`M ${x + i * w * 0.05} ${y - h + 6} Q ${x + i * w * 0.09} ${y - h * 0.5} ${x + i * w * 0.1} ${y - 3}`, 'none', { stroke: E.thatchLine, sw: 1.4, op: 0.8 });
  return s;
}
function goat(x, y, sc = 1, col = '#f2efe6', flip = 1) {
  const s = ell(0, -38, 34, 17, col, { sw: 2.6 }) + [-22, -12, 14, 24].map(lx => line(lx, -26, lx, 0, { sw: 3.4 })).join('') +
    ell(36, -54, 12, 9, col, { sw: 2.4, tf: 'rotate(-20 36 -54)' }) + path('M 30 -62 Q 28 -72 22 -74 M 38 -63 Q 40 -73 34 -77', 'none', { sw: 2 }) +
    circ(40, -56, 2.6, '#fff', { sw: 1.2 }) + circ(40.5, -56, 1.2, C.ink, { stroke: 'none' }) + path('M -34 -42 Q -42 -46 -40 -36', 'none', { sw: 2.2 });
  return g(s, `translate(${x} ${y}) scale(${flip * sc} ${sc})`);
}
function fencePen(x, y, w, h) {
  let s = '';
  for (let i = 0; i <= w; i += 16) s += line(x + i, y - h, x + i, y + 4, { stroke: '#a7834f', sw: 3 });
  for (const yy of [y - h + 10, y - h * 0.45, y - 8]) s += line(x - 4, yy, x + w + 4, yy, { stroke: '#a7834f', sw: 3 });
  return g(s, null, { op: 0.9 });
}
/**
 * Natural 2D vector tree with root-flared organic trunk, exposed forked branches,
 * separate scalloped leaf-cluster boughs (leaving sky gaps so branches read cleanly),
 * outer leaf sprigs, and 3-tone foliage shading.
 * opts: { variant: 'broad'|'banyan'|'jhau'|'forest', color, trunkColor, sway, seed, height, aerial, shadow }
 */
function tree(x, y, sc = 1, opts = {}) {
  const variant = opts.variant ?? 'broad';
  const c = opts.color ?? (variant === 'jhau' ? '#2e5434' : variant === 'banyan' ? '#3d7232' : '#4d8236');
  const tc = opts.trunkColor ?? (variant === 'banyan' ? '#5c3d28' : '#6a472c');
  const sway = opts.sway ?? 0;
  const seed = Math.abs(Math.round((opts.seed ?? x * 0.37) * 13)) + 1;
  const deep = shade(c, -0.26), midD = shade(c, -0.10), hi = shade(c, 0.18), barkD = shade(tc, -0.26), barkH = shade(tc, 0.14);
  const sh = opts.shadow !== false ? `<ellipse cx="0" cy="6" rx="${variant === 'banyan' ? 165 : variant === 'jhau' ? 68 : 110}" ry="${variant === 'banyan' ? 20 : 14}" fill="#1a120c" opacity="0.18"/>` : '';

  // Scalloped leafy bough (tight alternating leaf lobes + inner texture strokes — never a smooth pillow)
  const bough = (cx, cy, rx, ry, col, sd, withEdge = true, flatBot = false) => {
    const n = 20, pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const lobe = i % 2 === 0 ? 1.07 : 0.85;
      const j = lobe * (0.90 + Math.sin(i * 2.7 + sd * 1.9) * 0.11);
      const yy = Math.sin(a) * ry * j * (flatBot && Math.sin(a) > 0.2 ? 0.58 : 1);
      pts.push([cx + Math.cos(a) * rx * j, cy + yy]);
    }
    let d = `M ${((pts[0][0] + pts[n - 1][0]) / 2).toFixed(1)} ${((pts[0][1] + pts[n - 1][1]) / 2).toFixed(1)}`;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      d += ` Q ${p[0].toFixed(1)} ${p[1].toFixed(1)} ${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}`;
    }
    let out = path(d + ' Z', col, { stroke: withEdge ? '#231a13' : 'none', sw: withEdge ? 2.2 : 0 });
    if (withEdge) {
      out += path(`M ${(cx - rx * 0.48).toFixed(1)} ${(cy + ry * 0.12).toFixed(1)} Q ${cx.toFixed(1)} ${(cy + ry * 0.36).toFixed(1)} ${(cx + rx * 0.44).toFixed(1)} ${(cy + ry * 0.08).toFixed(1)}`, 'none', { stroke: deep, sw: 1.7, op: 0.42 });
      out += path(`M ${(cx - rx * 0.25).toFixed(1)} ${(cy - ry * 0.18).toFixed(1)} Q ${(cx + rx * 0.04).toFixed(1)} ${(cy - ry * 0.34).toFixed(1)} ${(cx + rx * 0.32).toFixed(1)} ${(cy - ry * 0.12).toFixed(1)}`, 'none', { stroke: hi, sw: 1.6, op: 0.32 });
    }
    return out;
  };

  if (variant === 'jhau') {
    const h = opts.height ?? 310;
    const trunk = path(`M -11 0 Q -5 ${-h * 0.45} -2 ${-h + 24} L 4 ${-h + 24} Q 7 ${-h * 0.45} 12 0 Z`, tc, { sw: 2.2 }) +
      path(`M -4 -8 Q -1 ${-h * 0.45} 0 ${-h + 36}`, 'none', { stroke: barkH, sw: 1.5, op: 0.45 });
    let tiers = '';
    const nT = 7;
    for (let i = 0; i < nT; i++) {
      const f = i / (nT - 1);
      const ty = -h * (0.34 + f * 0.64);
      const w = (1 - f * 0.72) * 58 + 14;
      const th = 42 - f * 14;
      let d = `M 0 ${(ty - th * 0.7).toFixed(1)}`;
      for (let k = 1; k <= 4; k++) {
        const u = k / 4;
        d += ` Q ${(w * u * 0.55).toFixed(1)} ${(ty - th * 0.4 + u * th * 0.9).toFixed(1)} ${(w * u).toFixed(1)} ${(ty + u * th * 0.52).toFixed(1)}`;
        d += ` L ${(w * u * 0.74).toFixed(1)} ${(ty + u * th * 0.36).toFixed(1)}`;
      }
      d += ` Q 0 ${(ty + th * 0.65).toFixed(1)} ${(-w * 0.74).toFixed(1)} ${(ty + th * 0.36).toFixed(1)}`;
      for (let k = 4; k >= 1; k--) {
        const u = k / 4;
        d += ` L ${(-w * u).toFixed(1)} ${(ty + u * th * 0.52).toFixed(1)} Q ${(-w * u * 0.55).toFixed(1)} ${(ty - th * 0.4 + u * th * 0.9).toFixed(1)} ${(-w * (u - 0.16) * 0.6).toFixed(1)} ${(ty - th * 0.25 + (u - 0.2) * th * 0.4).toFixed(1)}`;
      }
      const col = i % 2 ? c : (i === nT - 1 ? hi : midD);
      tiers += path(d + ' Z', col, { stroke: '#1f2b1d', sw: 1.8 });
    }
    return g(sh + g(trunk + tiers, sway ? `rotate(${sway.toFixed(2)} 0 0)` : null), `translate(${x} ${y}) scale(${sc})`);
  }

  if (variant === 'banyan') {
    const lean = ((seed % 5) - 2) * 3;
    const back = bough(-108, -220, 88, 52, deep, seed + 1, false, true) +
      bough(112, -218, 92, 52, deep, seed + 2, false, true) +
      bough(2, -278, 108, 60, deep, seed + 3, false, true);
    const trunk = path(
      `M -52 0 Q -32 -28 -28 -95 Q -26 -148 ${-36 + lean} -184 L -128 -226 L -116 -238 L -28 -206 ` +
      `L -6 -252 L 10 -250 L 32 -206 L 122 -236 L 132 -224 L ${38 + lean} -184 Q 30 -145 32 -95 Q 36 -28 54 0 Z`,
      tc, { sw: 2.8 }
    ) +
      path(`M -16 -6 Q -14 -92 -18 -182 M 12 -4 Q 14 -88 18 -178`, 'none', { stroke: barkD, sw: 2, op: 0.55 }) +
      path(`M -28 -10 Q -20 -82 -22 -165`, 'none', { stroke: barkH, sw: 2.2, op: 0.35 });
    let aerial = '';
    const roots = opts.aerial !== false ? [[-116, -210, 182], [-88, -196, 198], [-62, -184, 152], [68, -185, 160], [96, -198, 198], [122, -212, 178]] : [];
    for (let i = 0; i < roots.length; i++) {
      const [rx, ry, rl] = roots[i];
      const swx = Math.sin((seed + i) * 1.7 + sway * 0.25) * 9 + (i % 2 ? 5 : -5);
      aerial += path(`M ${rx} ${ry} C ${rx + swx} ${ry + rl * 0.34} ${rx - swx * 0.9} ${ry + rl * 0.68} ${rx + swx * 0.35} ${ry + rl}`, 'none', { stroke: barkD, sw: 2.8 + (i % 2) * 1.4, op: 0.86 });
    }
    const front = g(
      bough(-134, -242, 74, 42, midD, seed + 4, true, true) +
      bough(138, -240, 76, 42, midD, seed + 5, true, true) +
      bough(-64, -276, 84, 48, c, seed + 6, true, true) +
      bough(68, -274, 86, 48, c, seed + 7, true, true) +
      bough(0, -314, 92, 50, c, seed + 8, true, true) +
      bough(-28, -326, 56, 28, hi, seed + 9, false, false),
      sway ? `rotate(${sway.toFixed(2)} 0 -170)` : null
    );
    return g(sh + g(back, sway ? `rotate(${sway.toFixed(2)} 0 -170)` : null) + trunk + aerial + front, `translate(${x} ${y}) scale(${sc})`);
  }

  // 'broad' & 'forest': curved organic trunk with clean un-crossed V-forked limbs & separated asymmetric leaf-cluster boughs
  const h = opts.height ?? (variant === 'forest' ? 350 : 285);
  const k = h / 285;
  const flip = seed % 2 === 0 ? 1 : -1;
  const tx = ((seed % 5) - 2) * 1.4;
  const back = g(
    bough(-54, -194 * k, 58, 42, deep, seed + 1, false) +
    bough(58, -186 * k, 60, 42, deep, seed + 2, false) +
    bough(4, -248 * k, 64, 44, deep, seed + 3, false),
    sway ? `rotate(${(sway * 0.8 * flip).toFixed(2)} 0 ${(-150 * k).toFixed(1)})` : null
  );
  const trunk = path(
    `M ${(-24 * k).toFixed(1)} 0 Q ${(-14 * k).toFixed(1)} ${(-32 * k).toFixed(1)} ${((-13 + tx) * k).toFixed(1)} ${(-118 * k).toFixed(1)} ` +
    `L ${(-58 * k).toFixed(1)} ${(-178 * k).toFixed(1)} L ${(-46 * k).toFixed(1)} ${(-186 * k).toFixed(1)} ` +
    `L ${((-8 + tx) * k).toFixed(1)} ${(-138 * k).toFixed(1)} L ${((6 + tx * 0.5) * k).toFixed(1)} ${(-216 * k).toFixed(1)} ` +
    `L ${((19 + tx * 0.5) * k).toFixed(1)} ${(-212 * k).toFixed(1)} L ${((8 + tx) * k).toFixed(1)} ${(-140 * k).toFixed(1)} ` +
    `L ${(60 * k).toFixed(1)} ${(-174 * k).toFixed(1)} L ${(68 * k).toFixed(1)} ${(-164 * k).toFixed(1)} ` +
    `L ${((14 + tx) * k).toFixed(1)} ${(-118 * k).toFixed(1)} Q ${(15 * k).toFixed(1)} ${(-32 * k).toFixed(1)} ${(26 * k).toFixed(1)} 0 Z`,
    tc, { sw: 2.5 }
  ) +
    path(`M ${(-17 * k).toFixed(1)} ${(-6 * k).toFixed(1)} Q ${(-9 * k).toFixed(1)} ${(-68 * k).toFixed(1)} ${((-7 + tx) * k).toFixed(1)} ${(-122 * k).toFixed(1)}`, 'none', { stroke: barkH, sw: 2, op: 0.42 }) +
    path(`M ${(6 * k).toFixed(1)} ${(-4 * k).toFixed(1)} Q ${(6 * k).toFixed(1)} ${(-64 * k).toFixed(1)} ${((5 + tx) * k).toFixed(1)} ${(-116 * k).toFixed(1)}`, 'none', { stroke: barkD, sw: 1.8, op: 0.55 });
  const front = g(
    bough(-72, -196 * k, 52, 36, midD, seed + 4, true) +
    bough(74, -186 * k, 54, 38, midD, seed + 5, true) +
    bough(-32, -226 * k, 56, 40, c, seed + 6, true) +
    bough(36, -220 * k, 54, 38, c, seed + 7, true) +
    bough(2, -264 * k, 58, 38, c, seed + 8, true) +
    bough(-24, -276 * k, 38, 22, hi, seed + 9, false) +
    bough(-84, -206 * k, 28, 18, hi, seed + 10, false),
    sway ? `rotate(${(sway * flip).toFixed(2)} 0 ${(-155 * k).toFixed(1)})` : null
  );
  const body = flip < 0 ? g(back + trunk + front, 'scale(-1 1)') : (back + trunk + front);
  return g(sh + body, `translate(${x} ${y}) scale(${sc})`);
}
function lantern(x, y, sc = 1, lit = true) {
  let s = '';
  if (lit) s += `<circle cx="${x}" cy="${y - 30 * sc}" r="${140 * sc}" fill="url(#glow)"/>`;
  s += g(path('M -10 -58 Q 0 -72 10 -58', 'none', { sw: 2.4 }) + rect(-14, -60, 28, 8, '#7a2e22', { rx: 2, sw: 2.2 }) +
    path('M -11 -52 Q -16 -30 -11 -14 L 11 -14 Q 16 -30 11 -52 Z', lit ? '#ffe7a3' : '#dcd2b8', { sw: 2.4 }) + ell(0, -30, 4, 8, lit ? '#ffb84d' : '#aaa', { stroke: 'none' }) +
    rect(-16, -14, 32, 14, '#8a3324', { rx: 3, sw: 2.4 }), `translate(${x} ${y}) scale(${sc})`);
  return s;
}
function barWindow(x, y, w, h, bars = 4, bg = E.win, barCol = '#c58a57') {
  ANCHOR.add('window', { x: x + w / 2, y: y + h / 2, left: x, right: x + w, top: y, bottom: y + h, w, h });
  let s = rect(x, y, w, h, bg, { sw: 3 });
  for (let i = 1; i < bars; i++) s += rect(x + i * w / bars - 4, y, 8, h, barCol, { sw: 2 });
  return s;
}
function mudHouse(cx, gy, sc = 1, o = {}) {
  const W = 980 * sc, Hw = 400 * sc;
  const x0 = cx - W / 2, wallTop = gy - 70 * sc - Hw;
  let s = '';
  // posts (behind roof edge)
  // wall
  s += rect(x0 + 60 * sc, wallTop, W - 120 * sc, Hw, o.wall ?? E.wall, { sw: 3 });
  const rnd = mulberry(7);
  for (let i = 0; i < 26; i++) s += ell(x0 + 90 * sc + rnd() * (W - 180 * sc), wallTop + 20 * sc + rnd() * (Hw - 40 * sc), (18 + rnd() * 18) * sc, (6 + rnd() * 4) * sc, o.wallSpot ?? E.wallSpot, { stroke: 'none', op: 0.55 });
  // door
  const dw = 150 * sc, dh = 230 * sc; ANCHOR.add('door', { x: cx, y: gy - 70 * sc, w: dw, h: dh, col: o.door ?? E.door, leaves: 2 });
  s += rect(cx - dw / 2, gy - 70 * sc - dh, dw, dh, o.door ?? E.door, { sw: 3 }) + line(cx, gy - 70 * sc - dh, cx, gy - 70 * sc, { sw: 2.6 });
  // windows
  for (const sd of [-1, 1]) s += barWindow(cx + sd * 260 * sc - 62 * sc, wallTop + 70 * sc, 124 * sc, 105 * sc, 4);
  // plinth / veranda
  s += rect(x0 - 10 * sc, gy - 72 * sc, W + 20 * sc, 46 * sc, o.plinth ?? E.plinth, { sw: 3 });
  s += rect(cx - 110 * sc, gy - 30 * sc, 220 * sc, 16 * sc, '#9c6a46', { sw: 2.4 });
  // posts
  for (const sd of [-1, 1]) s += rect(cx + sd * (W / 2 - 4 * sc) - 10 * sc, wallTop - 60 * sc, 20 * sc, Hw + 20 * sc, E.post, { sw: 2.6 });
  // roof
  const rt = wallTop - 230 * sc, rb = wallTop + 20 * sc;
  if (o.tin) {
    s += path(`M ${x0 - 70 * sc} ${rb} L ${x0 + 120 * sc} ${rt} L ${x0 + W - 120 * sc} ${rt} L ${x0 + W + 70 * sc} ${rb} Z`, '#c9473b', { sw: 3 });
    for (let i = 0; i < 30; i++) { const t = i / 30; s += line(x0 + 120 * sc + t * (W - 240 * sc), rt + 2, x0 - 70 * sc + t * (W + 140 * sc), rb - 2, { stroke: '#9d2f26', sw: 1.4, op: 0.6 }); }
  } else {
    s += path(`M ${x0 - 70 * sc} ${rb} L ${x0 + 120 * sc} ${rt} L ${x0 + W - 120 * sc} ${rt} L ${x0 + W + 70 * sc} ${rb} Z`, o.thatch ?? E.thatch, { sw: 3 });
    for (let i = 0; i < 46; i++) { const t = i / 46; s += line(x0 + 120 * sc + t * (W - 240 * sc), rt + 4, x0 - 70 * sc + t * (W + 140 * sc), rb - 3, { stroke: E.thatchLine, sw: 1.4, op: 0.7 }); }
    s += line(x0 - 70 * sc, rb, x0 + W + 70 * sc, rb, { sw: 3 });
  }
  // gable
  s += path(`M ${cx - 170 * sc} ${rt + 160 * sc} L ${cx} ${rt + 10 * sc} L ${cx + 170 * sc} ${rt + 160 * sc} Z`, o.tin ? '#c9473b' : (o.thatch ?? E.thatch), { sw: 3 });
  s += path(`M ${cx - 120 * sc} ${rt + 140 * sc} L ${cx} ${rt + 40 * sc} L ${cx + 120 * sc} ${rt + 140 * sc} Z`, o.tin ? '#8fb2d6' : 'none', { sw: 3 });
  s += circ(cx, rt + 48 * sc, 16 * sc, '#3a2619', { sw: 2 });
  return s;
}
function tinHouse(cx, gy, sc = 1, sign) {
  const W = 900 * sc, Hw = 380 * sc, x0 = cx - W / 2, wallTop = gy - 60 * sc - Hw;
  const pid = uid('tin');
  let s = `<defs><pattern id="${pid}" width="${26 * sc}" height="10" patternUnits="userSpaceOnUse"><rect width="${26 * sc}" height="10" fill="#8fb0d8"/><rect width="${3 * sc}" height="10" fill="#6b8fbf"/><rect x="${13 * sc}" width="${1.5 * sc}" height="10" fill="#b5cdea"/></pattern></defs>`;
  s += rect(x0, wallTop, W, Hw, `url(#${pid})`, { sw: 3 });
  ANCHOR.add('door', { x: cx, y: gy - 60 * sc, w: 140 * sc, h: 250 * sc, col: '#7c4a30', leaves: 2 });
  s += rect(cx - 70 * sc, gy - 60 * sc - 250 * sc, 140 * sc, 250 * sc, '#7c4a30', { sw: 3 }) + line(cx, gy - 310 * sc, cx, gy - 60 * sc, { sw: 2.6 });
  for (const sd of [-1, 1]) s += barWindow(cx + sd * 240 * sc - 55 * sc, wallTop + 60 * sc, 110 * sc, 100 * sc, 4, E.win, '#f0ece0');
  s += rect(x0 - 10 * sc, gy - 62 * sc, W + 20 * sc, 40 * sc, E.plinth, { sw: 3 });
  for (const sd of [-1, 1]) s += rect(cx + sd * (W / 2 + 30 * sc) - 9 * sc, wallTop - 50 * sc, 18 * sc, Hw + 20 * sc, '#b78a5a', { sw: 2.6 });
  const rt = wallTop - 180 * sc, rb = wallTop + 10 * sc;
  s += path(`M ${x0 - 90 * sc} ${rb} L ${x0 + 100 * sc} ${rt} L ${x0 + W - 100 * sc} ${rt} L ${x0 + W + 90 * sc} ${rb} Z`, '#c9473b', { sw: 3 });
  for (let i = 0; i < 34; i++) { const t = i / 34; s += line(x0 + 100 * sc + t * (W - 200 * sc), rt + 2, x0 - 90 * sc + t * (W + 180 * sc), rb - 2, { stroke: '#9d2f26', sw: 1.4, op: 0.6 }); }
  s += path(`M ${cx - 160 * sc} ${rt + 140 * sc} L ${cx} ${rt + 8 * sc} L ${cx + 160 * sc} ${rt + 140 * sc} Z`, '#c9473b', { sw: 3 });
  s += path(`M ${cx - 110 * sc} ${rt + 122 * sc} L ${cx} ${rt + 36 * sc} L ${cx + 110 * sc} ${rt + 122 * sc} Z`, '#8fb2d6', { sw: 3 });
  s += circ(cx, rt + 30 * sc, 12 * sc, '#3a2619', { sw: 2 });
  if (sign) s += rect(cx - 130 * sc, wallTop + 30 * sc, 260 * sc, 52 * sc, '#3f8a4a', { sw: 2.6, rx: 4 }) + text(cx, wallTop + 66 * sc, sign, { fill: '#f4efe3', size: 30 * sc });
  return s;
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function skyGround(W, H, horizon, o = {}) {
  const sg = uid('sky'), gg = uid('gr');
  let s = `<defs><linearGradient id="${sg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.sky1 ?? E.sky1}"/><stop offset="1" stop-color="${o.sky2 ?? E.sky2}"/></linearGradient>
  <linearGradient id="${gg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.g1 ?? E.ground2}"/><stop offset="1" stop-color="${o.g2 ?? E.ground1}"/></linearGradient></defs>`;
  s += `<rect width="${W}" height="${H}" fill="url(#${sg})"/>`;
  s += `<rect y="${horizon}" width="${W}" height="${H - horizon}" fill="url(#${gg})"/>`;
  return s;
}

// --------------------------------------------------------------- scenes ---
const W = 1920, H = 1080;
function sceneVillage(o = {}) {
  let s = skyGround(W, H, 640, o.sky || {});
  s += rect(-5, 520, W + 10, 125, E.field, { sw: 3 }) + line(0, 560, W, 560, { stroke: E.fieldDark, sw: 2, op: 0.5 });
  s += coconut(150, 560, 360, 1.1, 20) + coconut(1780, 560, 380, 1.1, -25) + coconut(1580, 540, 300, 0.85, 10) + coconut(320, 540, 280, 0.85, -10);
  s += banana(90, 600, 320, 1.15, 1) + banana(1830, 600, 330, 1.2, -1);
  s += mudHouse(960, 650, 0.93, o.house);
  s += haystack(1640, 640, 260, 300);
  s += line(0, 642, W, 642, { sw: 3 });
  s += fencePen(1290, 760, 230, 110) + goat(1320, 742, 0.9, '#f2efe6') + goat(1460, 746, 0.92, '#2f2724', -1);
  // front fence poles over goats
  for (let i = 0; i <= 230; i += 32) s += line(1290 + i, 650, 1290 + i, 764, { stroke: '#a7834f', sw: 3.4 });
  // ground texture
  const rnd = mulberry(3);
  for (let i = 0; i < 40; i++) s += ell(rnd() * W, 700 + rnd() * 360, 20 + rnd() * 40, 3 + rnd() * 3, '#b99a62', { stroke: 'none', op: 0.25 });
  return s;
}
function sceneInteriorNight(o = {}) {
  let s = `<defs><linearGradient id="wallN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d4434"/><stop offset="1" stop-color="#7a5a43"/></linearGradient></defs>`;
  s += `<rect width="${W}" height="${H}" fill="url(#wallN)"/>`;
  const rnd = mulberry(11);
  for (let i = 0; i < 30; i++) s += ell(rnd() * W, 60 + rnd() * 700, 20 + rnd() * 30, 6 + rnd() * 4, '#4c372a', { stroke: 'none', op: 0.5 });
  s += barWindow(1500, 90, 150, 150, 4, '#1f1b22', '#4b3a2f');
  s += rect(-5, 820, W + 10, 270, '#4e3829', { sw: 3 });
  // chouki bed
  s += rect(1040, 700, 520, 34, '#7b4d2f', { sw: 3 }) + rect(1040, 734, 520, 40, '#6a3f25', { sw: 3 }) + rect(1060, 774, 22, 70, '#5b3520', { sw: 2.6 }) + rect(1518, 774, 22, 70, '#5b3520', { sw: 2.6 });
  s += ell(1140, 690, 70, 24, '#e9dfc8', { sw: 2.6 });
  // mat
  s += rect(380, 880, 420, 26, '#d9c38e', { sw: 2.6 }); for (let i = 0; i < 20; i++) s += line(390 + i * 21, 882, 390 + i * 21, 904, { stroke: '#a88f58', sw: 1.4 });
  s += lantern(1660, 840, 1.1, true);
  return s;
}
function sceneDesert(o = {}) {
  let s = skyGround(W, H, 560, { sky1: '#e9d6a6', sky2: '#f3e2b6', g1: '#d9b878', g2: '#e7cd94' });
  s += `<circle cx="1520" cy="120" r="320" fill="url(#sun)"/>`;
  s += path(`M 0 600 Q 300 540 620 590 Q 900 630 1200 570 Q 1550 510 1920 580 L 1920 700 L 0 700 Z`, '#e2c486', { stroke: 'none' });
  s += line(0, 560, W, 560, { sw: 2.6, op: 0.6 });
  // tin shack
  const pid = uid('cor');
  s += `<defs><pattern id="${pid}" width="22" height="10" patternUnits="userSpaceOnUse"><rect width="22" height="10" fill="#9d978b"/><rect width="3" height="10" fill="#7a7468"/></pattern></defs>`;
  s += rect(1060, 300, 560, 290, `url(#${pid})`, { sw: 3 }) + path('M 1040 300 L 1080 270 L 1640 270 L 1640 300 Z', '#857f73', { sw: 3 });
  // water tank
  s += rect(330, 380, 120, 120, '#3f5f86', { sw: 3, rx: 6 }) + line(345, 500, 335, 600, { sw: 4 }) + line(435, 500, 445, 600, { sw: 4 });
  // fence
  for (let i = 0; i < 12; i++) s += line(40 + i * 90, 560, 40 + i * 90, 640, { stroke: '#8b7354', sw: 4 });
  s += line(30, 585, 1050, 585, { stroke: '#8b7354', sw: 2 }) + line(30, 615, 1050, 615, { stroke: '#8b7354', sw: 2 });
  s += goat(640, 700, 0.95, '#f2efe6') + goat(1460, 690, 0.95, '#2f2724', -1) + goat(1680, 700, 0.85, '#c9a77a');
  return s;
}
function sceneCargo() {
  let s = skyGround(W, H, 620);
  s += rect(-5, 500, W + 10, 125, E.field, { sw: 3 });
  s += coconut(80, 520, 360, 1, 20) + coconut(1840, 520, 340, 1, -25);
  s += path('M 160 140 L 1760 140 L 1700 110 L 220 110 Z', '#8d9296', { sw: 3 });
  s += rect(180, 140, 1560, 480, '#a9adaf', { sw: 3 });
  s += rect(640, 160, 640, 66, '#3f6a9e', { sw: 3, rx: 4 }) + text(960, 206, 'কার্গো ভিলেজ  ·  CARGO', { fill: '#f4efe3', size: 38 });
  for (const x of [270, 760, 1250]) { s += rect(x, 250, 400, 370, '#888c8f', { sw: 3 }); for (let y = 270; y < 620; y += 18) s += line(x + 4, y, x + 396, y, { stroke: '#707477', sw: 1.6 }); }
  s += line(0, 622, W, 622, { sw: 3 });
  return s;
}
function sceneField() {
  let s = skyGround(W, H, 560, { g1: '#7fa857', g2: '#6f9a48' });
  for (let i = 0; i < 9; i++) s += coconut(90 + i * 230, 560, 240 + (i % 3) * 30, 0.8, (i % 2 ? 12 : -12));
  s += line(0, 560, W, 560, { sw: 3 });
  const rnd = mulberry(5);
  for (let y = 580; y < H; y += 22) for (let x = (y / 22 % 2) * 20; x < W; x += 40) s += path(`M ${x} ${y + 12} L ${x + 3} ${y} M ${x + 6} ${y + 12} L ${x + 10} ${y + 1} M ${x + 12} ${y + 12} L ${x + 9} ${y + 2}`, 'none', { stroke: '#4f7d35', sw: 1.6, op: 0.5 + rnd() * 0.3 });
  return s;
}
function sceneMember() {
  let s = skyGround(W, H, 640);
  s += rect(-5, 520, W + 10, 125, E.field, { sw: 3 });
  s += coconut(80, 560, 380, 1.05, 20) + coconut(1840, 560, 380, 1.05, -25) + coconut(300, 540, 280, 0.8, -12) + coconut(1640, 540, 300, 0.8, 12);
  s += tinHouse(960, 660, 1.0, 'মেম্বার কামাল');
  s += line(0, 642, W, 642, { sw: 3 });
  return s;
}
function sceneHospital() {
  let s = `<rect width="${W}" height="${H}" fill="#e7e3d6"/>` + rect(-5, 430, W + 10, 300, '#7aa67a', { sw: 0, stroke: 'none' }) + rect(-5, 720, W + 10, 400, '#d8d3c3', { sw: 3 });
  s += rect(160, 40, 300, 64, '#3f6a9e', { sw: 3, rx: 4 }) + text(310, 84, 'প্রসূতি বিভাগ', { fill: '#f4efe3', size: 34 });
  s += rect(1300, 80, 260, 560, '#9fb4c4', { sw: 3 }) + line(1300, 640, 1560, 640, { sw: 3 });
  return s;
}

// ------------------------------------------------------ UI / overlays ------
function bubble(x, y, txt, o = {}) {
  const size = o.size ?? 30, w = o.w ?? Math.max(160, txt.length * size * 0.52 + 40), h = o.h ?? size * 1.7;
  const tx = o.tail ?? 0;
  return g(path(`M ${-w / 2 + 14} ${-h} L ${w / 2 - 14} ${-h} Q ${w / 2} ${-h} ${w / 2} ${-h + 14} L ${w / 2} -14 Q ${w / 2} 0 ${w / 2 - 14} 0 L ${tx + 12} 0 L ${tx} 18 L ${tx - 8} 0 L ${-w / 2 + 14} 0 Q ${-w / 2} 0 ${-w / 2} -14 L ${-w / 2} ${-h + 14} Q ${-w / 2} ${-h} ${-w / 2 + 14} ${-h} Z`, '#fbf9f3', { sw: 3 }) +
    text(0, -h / 2 + size * 0.36, txt, { size, fill: C.ink }), `translate(${x} ${y})`);
}

function defsCommon() {
  return `<defs>
  <radialGradient id="glow"><stop offset="0" stop-color="#ffd98a" stop-opacity=".75"/><stop offset=".45" stop-color="#ffbf5a" stop-opacity=".25"/><stop offset="1" stop-color="#ffbf5a" stop-opacity="0"/></radialGradient>
  <radialGradient id="sun"><stop offset="0" stop-color="#fffbe6" stop-opacity="1"/><stop offset=".2" stop-color="#fff1c2" stop-opacity=".8"/><stop offset="1" stop-color="#fff1c2" stop-opacity="0"/></radialGradient>
  <radialGradient id="vig" cx=".5" cy=".46" r=".75"><stop offset=".45" stop-color="#2a1a0c" stop-opacity="0"/><stop offset="1" stop-color="#2a1a0c" stop-opacity=".62"/></radialGradient>
  <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 .25  0 0 0 0 .18  0 0 0 0 .1  0 0 0 .55 0"/></filter>
  <filter id="paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .02" numOctaves="3" seed="9"/><feColorMatrix type="matrix" values="0 0 0 0 .45  0 0 0 0 .32  0 0 0 0 .18  0 0 0 .35 0"/></filter>
  <filter id="soft"><feGaussianBlur stdDeviation=".35"/></filter>
  </defs>`;
}
// warm sepia grade + paper + grain + vignette (the look of the reference)
function postFX(w = W, h = H, o = {}) {
  return `<rect width="${w}" height="${h}" fill="#c9a36a" opacity="${o.warm ?? 0.16}" style="mix-blend-mode:multiply"/>
  <rect width="${w}" height="${h}" filter="url(#paper)" opacity="${o.paper ?? 0.55}" style="mix-blend-mode:multiply"/>
  <rect width="${w}" height="${h}" filter="url(#grain)" opacity="${o.grain ?? 0.4}" style="mix-blend-mode:multiply"/>
  ${o.sun ? `<circle cx="${o.sun[0]}" cy="${o.sun[1]}" r="${o.sun[2] ?? 360}" fill="url(#sun)" opacity=".55" style="mix-blend-mode:screen"/>` : ''}
  <rect width="${w}" height="${h}" fill="url(#vig)" opacity="${o.vig ?? 1}"/>`;
}

/** Smooth radial light halo fading seamlessly to opacity 0 (screen blend, no hard ring). */
function softGlow(cx, cy, r, color = '#ffbf5a', op = 0.65, opts = {}) {
  const id = uid('sg'), mid = opts.mid ?? color, core = opts.core ?? '#fff8d6', blend = opts.blend ?? 'screen';
  const a0 = +Math.max(0, Math.min(1, op)).toFixed(3), a1 = +(a0 * 0.62).toFixed(3), a2 = +(a0 * 0.24).toFixed(3);
  return `<defs><radialGradient id="${id}" cx="50%" cy="50%" r="50%">` +
    `<stop offset="0%" stop-color="${core}" stop-opacity="${a0}"/>` +
    `<stop offset="22%" stop-color="${color}" stop-opacity="${a1}"/>` +
    `<stop offset="56%" stop-color="${mid}" stop-opacity="${a2}"/>` +
    `<stop offset="100%" stop-color="${mid}" stop-opacity="0"/>` +
    `</radialGradient></defs>` +
    `<circle cx="${(+cx).toFixed(1)}" cy="${(+cy).toFixed(1)}" r="${(+r).toFixed(1)}" fill="url(#${id})" style="mix-blend-mode:${blend};pointer-events:none"/>`;
}
/** Smooth elliptical fog / smoke / vapor puff fading seamlessly to opacity 0. */
function softFog(cx, cy, rx, ry, color = '#dce6ea', op = 0.34) {
  const id = uid('sf'), a0 = +Math.max(0, Math.min(1, op)).toFixed(3), a1 = +(a0 * 0.55).toFixed(3);
  return `<defs><radialGradient id="${id}" cx="50%" cy="50%" r="50%">` +
    `<stop offset="0%" stop-color="${color}" stop-opacity="${a0}"/>` +
    `<stop offset="50%" stop-color="${color}" stop-opacity="${a1}"/>` +
    `<stop offset="100%" stop-color="${color}" stop-opacity="0"/>` +
    `</radialGradient></defs>` +
    `<ellipse cx="${(+cx).toFixed(1)}" cy="${(+cy).toFixed(1)}" rx="${(+rx).toFixed(1)}" ry="${(+ry).toFixed(1)}" fill="url(#${id})" style="pointer-events:none"/>`;
}
/**
 * Organic rising smoke plume: feathered stretched mist puffs + curling S-wave wisps (never round bubbles).
 */
function smokePlume(x, y, T = 0, opts = {}) {
  const count = opts.count ?? 6;
  const height = opts.height ?? 280;
  const size = opts.size ?? 24;
  const spread = opts.spread ?? 28;
  const drift = opts.drift ?? 44;
  const speed = opts.speed ?? 0.32;
  const col = opts.col ?? '#dad7d0';
  const opMax = opts.op ?? 0.32;
  let s = '';
  for (let i = 0; i < count; i++) {
    const ph = ((T * speed + i / count) % 1);
    const curl = Math.sin(T * 1.4 + i * 1.85 + ph * 4.2) * (spread * (0.45 + ph * 0.9));
    const sx = x + curl + ph * drift;
    const sy = y - ph * height;
    const env = Math.sin(Math.PI * Math.min(1, Math.max(0, ph)));
    const rx = size * (0.85 + ph * 1.55);
    const ry = size * (0.42 + ph * 0.72);
    const op = opMax * env;
    if (op > 0.015) {
      s += softFog(sx, sy, rx, ry, col, op);
      // Thin curling ribbon along the rising smoke column
      const wx = sx - curl * 0.18;
      const wy = sy + ry * 0.4;
      const wl = size * (1.2 + ph * 1.1);
      const sw = Math.max(1.2, size * 0.16 * (1 - ph * 0.55));
      const c1 = Math.sin(T * 1.9 + i * 2.1) * (size * 0.55);
      s += `<path d="M ${wx.toFixed(1)} ${wy.toFixed(1)} Q ${(wx + c1).toFixed(1)} ${(wy - wl * 0.5).toFixed(1)} ${(wx - c1 * 0.6).toFixed(1)} ${(wy - wl).toFixed(1)}" fill="none" stroke="${col}" stroke-width="${sw.toFixed(1)}" stroke-linecap="round" opacity="${(op * 0.44).toFixed(3)}" style="pointer-events:none"/>`;
    }
  }
  return s;
}
/** Smooth downward light cone for lamps, street lights, and bulbs. */
function lightCone(x, y, topW, botW, h, color = '#ffe494', op = 0.24) {
  const id = uid('lc'), a0 = +Math.max(0, Math.min(1, op)).toFixed(3);
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0%" stop-color="${color}" stop-opacity="${a0}"/>` +
    `<stop offset="45%" stop-color="${color}" stop-opacity="${(a0 * 0.45).toFixed(3)}"/>` +
    `<stop offset="100%" stop-color="${color}" stop-opacity="0"/>` +
    `</linearGradient></defs>` +
    `<path d="M ${x - topW / 2} ${y} L ${x + topW / 2} ${y} L ${x + botW / 2} ${y + h} L ${x - botW / 2} ${y + h} Z" fill="url(#${id})" style="mix-blend-mode:screen;pointer-events:none"/>`;
}

module.exports = { browKnit, withLW, ANCHOR, hull, lap, drapedKantha, limbPublic: (...a) => limb(...a), C, E, EXPR, POSES, SW, uid, resetUid: () => { UID = 0; }, el, path, circ, ell, rect, line, g, text, softGlow, softFog, smokePlume, lightCone, tree, character, characterBack, characterSide, head, shade, mixHex, celShape, resolveLight, motionWave, groundShadowSvg,
  sceneVillage, sceneInteriorNight, sceneDesert, sceneCargo, sceneField, sceneMember, sceneHospital, bubble, defsCommon, postFX,
  coconut, banana, haystack, goat, lantern, mudHouse, tinHouse, barWindow, W, H };
