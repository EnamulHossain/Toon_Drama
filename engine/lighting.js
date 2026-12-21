'use strict';
// Light on the characters. The background paints its own time of day (sky, overlays, lamp glows); this file makes the
// figures stand in that same light: ambient colour, a shaded side away from the key light, a lit edge, and warm light
// from lamps near them. Lamps are registered by the scene while it draws (`lamp`), read by play.js when it draws actors.
let lamps = [];
const lamp = (x, y, r = 380, col = '#ffcf7a', op = 0.65) => { lamps.push({ x, y, r, col, op }); };
const reset = () => { lamps = []; };
const lampsNow = () => lamps.slice();

// ambient = what the scene lays over the background at this time (same colours as envs.js overlay), key = the main light
const TIMES = {
  morning: { amb: null,                  key: { side: 1,  col: '#fff1c0', hl: 0.20, shade: '#5a4a6a', sh: 0.20 } },
  day:     { amb: null,                  key: { side: -1, col: '#fffaf0', hl: 0.10, shade: '#4a3a5a', sh: 0.22 } },
  golden:  { amb: ['#f0b060', 0.15],     key: { side: -1, col: '#ffd27a', hl: 0.34, shade: '#6a2f3c', sh: 0.30 } },
  dusk:    { amb: ['#3a3560', 0.22],     key: { side: -1, col: '#f2a47a', hl: 0.28, shade: '#2a2450', sh: 0.34 } },
  night:   { amb: ['#283675', 0.36],     key: { side: 1,  col: '#8eaee6', hl: 0.30, shade: '#0a1026', sh: 0.34 } },
};
const INDOOR_NIGHT = ['#1c2548', 0.38];

/** the light of one scene: ambient colour, key light, lamps. weather: rain/fog dim and flatten it */
function sceneLight(time, indoor, weather, lampList) {
  const base = TIMES[time] ?? TIMES.day;
  let amb = base.amb, key = { ...base.key };
  if (time === 'night' && indoor) amb = INDOOR_NIGHT;
  if (indoor && time !== 'night') { key = { ...key, hl: key.hl * 0.5, sh: key.sh * 0.9 }; }            // indoors by day the light is soft and comes from the window
  if (weather === 'rain' || weather === 'fog') { key = { ...key, hl: key.hl * 0.4, sh: key.sh * 0.55 }; amb = amb ? [amb[0], Math.min(0.7, amb[1] + 0.1)] : ['#3b4a5a', 0.16]; }
  return { time, indoor, amb, key, lamps: (lampList ?? []).filter(l => l.op > 0.15) };
}

const mix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

/** find the strongest lamp affecting figure at horizontal coordinate x */
function nearestLamp(L, x) {
  if (!L || !L.lamps || !L.lamps.length) return { warm: null, best: 0 };
  let warm = null, best = 0;
  for (const l of L.lamps) {
    const g = Math.max(0, 1 - Math.abs(l.x - x) / (l.r * 1.05)) * Math.min(1, l.op + 0.15);
    if (g > best) { best = g; warm = l; }
  }
  return { warm, best };
}

/** crisp vector cel-shading & rim-light descriptor for lib.js characters at position x */
function charLight(L, x) {
  if (!L) return null;
  const key = L.key ?? TIMES.day.key;
  const { warm, best } = nearestLamp(L, x);
  const time = L.time ?? 'day';
  let dir = key.side ?? -1;
  let col = key.col ?? '#fffaf0';
  let shadeCol = key.shade ?? '#4a3a5a';
  let shadeOp = clamp01(key.sh ?? 0.22);
  let hl = clamp01(key.hl ?? 0.16);
  const rimOp = time === 'night' ? 0.80 : time === 'golden' ? 0.72 : time === 'dusk' ? 0.64 : time === 'morning' ? 0.46 : 0.34;
  let rimOp2 = rimOp;
  let rimDir = dir;
  let hasLamp = false, lampK = 0;
  if (warm && best > 0.08) {
    hasLamp = true;
    lampK = Math.min(1, best * 1.3);
    dir = Math.abs(warm.x - x) < 40 ? dir : Math.sign(warm.x - x);
    rimDir = dir;
    col = warm.col ?? '#ffcf7a';
    hl = Math.max(hl, 0.48 * lampK);
    rimOp2 = Math.max(rimOp2, 0.60 + 0.34 * lampK);
    shadeOp = Math.min(0.48, shadeOp + 0.14 * lampK);
    shadeCol = mix(shadeCol, '#1a0c08', 0.48 * lampK);
  }
  if (L.indoor && time !== 'night' && !hasLamp) {
    rimOp2 *= 0.65;
    shadeOp *= 0.88;
  }
  return {
    time,
    dir,
    rimDir,
    col,
    hl: +hl.toFixed(2),
    rimOp: +clamp01(rimOp2).toFixed(2),
    shadeCol,
    shadeOp: +shadeOp.toFixed(2),
    specOp: +(time === 'night' ? (hasLamp ? 0.30 : 0.24) : time === 'golden' ? 0.34 : 0.24).toFixed(2),
    hasLamp,
    lampK: +lampK.toFixed(2),
  };
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** wrap one drawn figure so it stands in the light. x = its place in the scene, d = edge width in scene units.
 *  opts.skipCel: when lib.js already painted crisp vector 2-tone cel-shading & rim light, only apply ambient/lamp colour wash. */
function wrap(inner, L, x, d, uid, opts = {}) {
  if (!L) return inner;
  const key = { ...L.key };
  let { warm, best } = nearestLamp(L, x);
  let side = key.side, shade = key.shade, sh = key.sh, hlC = key.col, hl = key.hl;
  if (warm && best > 0.08) {
    const k = Math.min(1, best * 1.3);
    side = Math.abs(warm.x - x) < 40 ? side : Math.sign(warm.x - x);
    hlC = warm.col; hl = Math.max(hl, 0.4 * k); sh = Math.min(0.5, sh + 0.12 * k);
    shade = mix(shade, '#1a0c08', 0.4 * k);
  } else warm = null;
  if (opts.skipCel) {
    if (!L.amb && !warm) return inner;
    const id = uid('litw');
    let f = `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">`;
    let last = 'SourceGraphic';
    if (L.amb) {
      f += `<feFlood flood-color="${L.amb[0]}" flood-opacity="${(L.amb[1] * 0.85).toFixed(2)}"/><feBlend in2="${last}" mode="multiply" result="a1"/><feComposite in="a1" in2="SourceAlpha" operator="in" result="a2"/>`;
      last = 'a2';
    }
    if (warm) {
      f += `<feFlood flood-color="${warm.col}" flood-opacity="${(0.62 * Math.min(1, best * 1.25)).toFixed(2)}"/><feBlend in2="${last}" mode="soft-light" result="w1"/><feComposite in="w1" in2="SourceAlpha" operator="in" result="w2"/>`;
      last = 'w2';
    }
    f += `<feMerge><feMergeNode in="${last}"/></feMerge></filter>`;
    return `<defs>${f}</defs><g filter="url(#${id})">${inner}</g>`;
  }
  const id = uid('lit');
  const dx = (side * d).toFixed(1), dy = (-d * 0.55).toFixed(1), n = (side * -d * 0.8).toFixed(1);
  let f = `<filter id="${id}" x="-18%" y="-12%" width="136%" height="124%" color-interpolation-filters="sRGB">` +
    `<feOffset in="SourceAlpha" dx="${dx}" dy="${dy}" result="o"/><feComposite in="SourceAlpha" in2="o" operator="out" result="e"/><feGaussianBlur in="e" stdDeviation="${(d * 0.2).toFixed(1)}" result="eb"/>` +
    `<feFlood flood-color="${shade}" flood-opacity="${sh.toFixed(2)}"/><feComposite in2="eb" operator="in"/><feComposite in2="SourceAlpha" operator="in" result="sd"/>` +
    `<feOffset in="SourceAlpha" dx="${n}" dy="${(d * 0.2).toFixed(1)}" result="o2"/><feComposite in="SourceAlpha" in2="o2" operator="out" result="e2"/><feGaussianBlur in="e2" stdDeviation="${(d * 0.15).toFixed(1)}" result="eb2"/>` +
    `<feFlood flood-color="${hlC}" flood-opacity="${hl.toFixed(2)}"/><feComposite in2="eb2" operator="in"/><feComposite in2="SourceAlpha" operator="in" result="hi"/>` +
    `<feMerge result="m"><feMergeNode in="SourceGraphic"/><feMergeNode in="sd"/><feMergeNode in="hi"/></feMerge>`;
  let last = 'm';
  if (L.amb) { f += `<feFlood flood-color="${L.amb[0]}" flood-opacity="${L.amb[1]}"/><feBlend in2="m" mode="multiply" result="a1"/><feComposite in="a1" in2="SourceAlpha" operator="in" result="a2"/>`; last = 'a2'; }
  if (warm) { f += `<feFlood flood-color="${warm.col}" flood-opacity="${(0.85 * Math.min(1, best * 1.25)).toFixed(2)}"/><feBlend in2="${last}" mode="soft-light" result="w1"/><feComposite in="w1" in2="SourceAlpha" operator="in" result="w2"/>`; last = 'w2'; }
  f += `<feMerge><feMergeNode in="${last}"/></feMerge></filter>`;
  return `<defs>${f}</defs><g filter="url(#${id})">${inner}</g>`;
}

/** adjust ground contact shadow away from nearby lamps */
function groundShadow(base, L, x) {
  if (!L || !L.lamps || !L.lamps.length) return base;
  const { warm, best } = nearestLamp(L, x);
  if (!warm || best <= 0.12) return base;
  const k = Math.min(1, best * 1.2), dir = Math.abs(warm.x - x) < 25 ? 0 : -Math.sign(warm.x - x);
  return { dx: base.dx + dir * 14 * k, sc: base.sc + 0.08 * k, op: Math.min(0.32, base.op + 0.08 * k) };
}

let _ltUid = 0;
const nextId = (p, u) => (typeof u === 'function' ? u(p) : `${p}_${++_ltUid}`);

/**
 * Contrast-safe split-tone color grading (screen highlights + radial multiply shadows).
 * Avoids flat opaque grey-black washes so faces, eyes, and colors stay crisp & readable.
 */
function gradeFX(preset, w = 1920, h = 1080, opts = {}) {
  const u = opts.uid;
  switch (preset) {
    case 'cool_thriller': {
      // Deep teal-navy shadows pushed to edges (center stays clear!), crisp cyan highlight lift,
      // and subtle warm center key-light preservation so skin & hurricane light pop instead of turning grey.
      const shId = nextId('ctSh', u), hiId = nextId('ctHi', u), keyId = nextId('ctKey', u);
      return `<defs>` +
        `<radialGradient id="${shId}" cx="50%" cy="46%" r="76%">` +
          `<stop offset="0%" stop-color="#143252" stop-opacity="0.06"/>` +
          `<stop offset="56%" stop-color="#0f2844" stop-opacity="0.22"/>` +
          `<stop offset="100%" stop-color="#061224" stop-opacity="0.58"/>` +
        `</radialGradient>` +
        `<linearGradient id="${hiId}" x1="0" y1="0" x2="0" y2="1">` +
          `<stop offset="0%" stop-color="#7cd4ff" stop-opacity="0.14"/>` +
          `<stop offset="48%" stop-color="#5ab4e6" stop-opacity="0.04"/>` +
          `<stop offset="100%" stop-color="#12304d" stop-opacity="0"/>` +
        `</linearGradient>` +
        `<radialGradient id="${keyId}" cx="50%" cy="48%" r="48%">` +
          `<stop offset="0%" stop-color="#ffd59a" stop-opacity="0.13"/>` +
          `<stop offset="100%" stop-color="#ffd59a" stop-opacity="0"/>` +
        `</radialGradient>` +
        `</defs>` +
        `<rect width="${w}" height="${h}" fill="url(#${shId})" style="mix-blend-mode:multiply;pointer-events:none"/>` +
        `<rect width="${w}" height="${h}" fill="url(#${hiId})" style="mix-blend-mode:screen;pointer-events:none"/>` +
        `<rect width="${w}" height="${h}" fill="url(#${keyId})" style="mix-blend-mode:screen;pointer-events:none"/>`;
    }
    case 'golden_drama': {
      const shId = nextId('gdSh', u), hiId = nextId('gdHi', u);
      return `<defs>` +
        `<radialGradient id="${shId}" cx="50%" cy="48%" r="76%">` +
          `<stop offset="0%" stop-color="#7c3e20" stop-opacity="0.04"/>` +
          `<stop offset="68%" stop-color="#6b3218" stop-opacity="0.18"/>` +
          `<stop offset="100%" stop-color="#33140b" stop-opacity="0.38"/>` +
        `</radialGradient>` +
        `<linearGradient id="${hiId}" x1="0" y1="0" x2="1" y2="1">` +
          `<stop offset="0%" stop-color="#ffe49a" stop-opacity="0.20"/>` +
          `<stop offset="55%" stop-color="#ffc066" stop-opacity="0.06"/>` +
          `<stop offset="100%" stop-color="#ffaa44" stop-opacity="0"/>` +
        `</linearGradient>` +
        `</defs>` +
        `<rect width="${w}" height="${h}" fill="url(#${shId})" style="mix-blend-mode:multiply;pointer-events:none"/>` +
        `<rect width="${w}" height="${h}" fill="url(#${hiId})" style="mix-blend-mode:screen;pointer-events:none"/>`;
    }
    case 'vintage_sepia': {
      const shId = nextId('vsSh', u);
      return `<defs><radialGradient id="${shId}" cx="50%" cy="48%" r="75%">` +
        `<stop offset="0%" stop-color="#8c5f2e" stop-opacity="0.08"/>` +
        `<stop offset="65%" stop-color="#724822" stop-opacity="0.22"/>` +
        `<stop offset="100%" stop-color="#2e1a0c" stop-opacity="0.46"/>` +
        `</radialGradient></defs>` +
        `<rect width="${w}" height="${h}" fill="url(#${shId})" style="mix-blend-mode:multiply;pointer-events:none"/>` +
        `<rect width="${w}" height="${h}" fill="#fff1d1" opacity="0.09" style="mix-blend-mode:screen;pointer-events:none"/>`;
    }
    case 'noir_mono': {
      const shId = nextId('nmSh', u);
      return `<defs><radialGradient id="${shId}" cx="50%" cy="46%" r="74%">` +
        `<stop offset="0%" stop-color="#0b101c" stop-opacity="0.04"/>` +
        `<stop offset="60%" stop-color="#0a0e18" stop-opacity="0.24"/>` +
        `<stop offset="100%" stop-color="#04060c" stop-opacity="0.56"/>` +
        `</radialGradient></defs>` +
        `<rect width="${w}" height="${h}" fill="#1a1d24" opacity="0.52" style="mix-blend-mode:color;pointer-events:none"/>` +
        `<rect width="${w}" height="${h}" fill="url(#${shId})" style="mix-blend-mode:multiply;pointer-events:none"/>` +
        `<rect width="${w}" height="${h}" fill="#dce6f5" opacity="0.08" style="mix-blend-mode:screen;pointer-events:none"/>`;
    }
    case 'vibrant_morning': {
      return `<rect width="${w}" height="${h}" fill="#fff4d4" opacity="0.14" style="mix-blend-mode:screen;pointer-events:none"/>` +
        `<rect width="${w}" height="${h}" fill="#3daac4" opacity="0.06" style="mix-blend-mode:multiply;pointer-events:none"/>`;
    }
    case 'cool':
      return `<rect width="${w}" height="${h}" fill="#5b88b5" opacity="0.12" style="mix-blend-mode:multiply;pointer-events:none"/>` +
        `<rect width="${w}" height="${h}" fill="#a8d8ff" opacity="0.06" style="mix-blend-mode:screen;pointer-events:none"/>`;
    case 'tense': {
      const shId = nextId('tnSh', u);
      return `<defs><radialGradient id="${shId}" cx="50%" cy="48%" r="74%">` +
        `<stop offset="0%" stop-color="#3a526e" stop-opacity="0.05"/>` +
        `<stop offset="65%" stop-color="#2c415c" stop-opacity="0.22"/>` +
        `<stop offset="100%" stop-color="#0d1829" stop-opacity="0.46"/>` +
        `</radialGradient></defs>` +
        `<rect width="${w}" height="${h}" fill="url(#${shId})" style="mix-blend-mode:multiply;pointer-events:none"/>` +
        `<rect width="${w}" height="${h}" fill="#90c8f0" opacity="0.05" style="mix-blend-mode:screen;pointer-events:none"/>`;
    }
    case 'warm':
      return `<rect width="${w}" height="${h}" fill="#f0b668" opacity="0.12" style="mix-blend-mode:multiply;pointer-events:none"/>` +
        `<rect width="${w}" height="${h}" fill="#ffe8b0" opacity="0.08" style="mix-blend-mode:screen;pointer-events:none"/>`;
    case 'memory':
      return `<rect width="${w}" height="${h}" fill="#c89e64" opacity="0.14" style="mix-blend-mode:multiply;pointer-events:none"/>` +
        `<rect width="${w}" height="${h}" fill="#fff0cc" opacity="0.08" style="mix-blend-mode:screen;pointer-events:none"/>`;
    default:
      return '';
  }
}

/** Contrast-safe darkness vignette: deepens edges richly without washing out the central subject. */
function darkFX(k = 1, w = 1920, h = 1080, opts = {}) {
  const op = Math.max(0, Math.min(1, k));
  if (op <= 0.01) return '';
  const id = nextId('dkr', opts.uid);
  const tint = opts.tint ?? '#0d152b';
  return `<defs><radialGradient id="${id}" cx="50%" cy="46%" r="74%">` +
    `<stop offset="0%" stop-color="${tint}" stop-opacity="${(0.14 * op).toFixed(2)}"/>` +
    `<stop offset="58%" stop-color="${tint}" stop-opacity="${(0.32 * op).toFixed(2)}"/>` +
    `<stop offset="100%" stop-color="#050812" stop-opacity="${(0.62 * op).toFixed(2)}"/>` +
    `</radialGradient></defs>` +
    `<rect width="${w}" height="${h}" fill="url(#${id})" style="mix-blend-mode:multiply;pointer-events:none"/>`;
}

/**
 * Volumetric screen-blended light cone for DIRECTIONAL light sources (handheld torches/flashlights and window rays).
 * Do NOT apply downward cones to omni-directional hurricane lanterns — those should use soft radial softGlow.
 * opts: { kind: 'torch'|'window'|'lamp', topW, botW, len, angle (deg), color, op, dust, T, uid }
 */
function volumetricCone(x, y, opts = {}) {
  const kind = opts.kind ?? 'window';
  const color = opts.color ?? (kind === 'window' ? '#fff3cc' : kind === 'torch' ? '#ffe6a3' : '#ffd985');
  const op = Math.max(0, Math.min(1, opts.op ?? (kind === 'window' ? 0.24 : kind === 'torch' ? 0.28 : 0.18)));
  const topW = opts.topW ?? (kind === 'window' ? 180 : kind === 'torch' ? 18 : 42);
  const botW = opts.botW ?? (kind === 'window' ? 460 : kind === 'torch' ? 240 : 380);
  const len = opts.len ?? (kind === 'window' ? 680 : kind === 'torch' ? 360 : 480);
  const angle = opts.angle ?? 0;
  const idOut = nextId('vcO', opts.uid);
  const idIn = nextId('vcI', opts.uid);
  const T = opts.T ?? 0;
  let body = `<defs>` +
    `<linearGradient id="${idOut}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0%" stop-color="${color}" stop-opacity="${op.toFixed(3)}"/>` +
      `<stop offset="34%" stop-color="${color}" stop-opacity="${(op * 0.50).toFixed(3)}"/>` +
      `<stop offset="72%" stop-color="${color}" stop-opacity="${(op * 0.16).toFixed(3)}"/>` +
      `<stop offset="100%" stop-color="${color}" stop-opacity="0"/>` +
    `</linearGradient>` +
    `<linearGradient id="${idIn}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0%" stop-color="#fffdf0" stop-opacity="${(op * 0.85).toFixed(3)}"/>` +
      `<stop offset="48%" stop-color="${color}" stop-opacity="${(op * 0.26).toFixed(3)}"/>` +
      `<stop offset="100%" stop-color="${color}" stop-opacity="0"/>` +
    `</linearGradient>` +
    `</defs>`;
  if (kind === 'torch') {
    const idSoft = nextId('vcS', opts.uid);
    const idG = nextId('vcG', opts.uid);
    // Feathered 3-layer beam starting with a rounded lens arc (no sharp flat cut edge or harsh triangle)
    body = `<defs>` +
      `<linearGradient id="${idSoft}" x1="0" y1="0" x2="0" y2="1">` +
        `<stop offset="0%" stop-color="${color}" stop-opacity="${(op * 0.42).toFixed(3)}"/>` +
        `<stop offset="42%" stop-color="${color}" stop-opacity="${(op * 0.22).toFixed(3)}"/>` +
        `<stop offset="82%" stop-color="${color}" stop-opacity="${(op * 0.06).toFixed(3)}"/>` +
        `<stop offset="100%" stop-color="${color}" stop-opacity="0"/>` +
      `</linearGradient>` +
      `<radialGradient id="${idG}" cx="50%" cy="50%" r="50%">` +
        `<stop offset="0%" stop-color="#fffef5" stop-opacity="${Math.min(0.88, op * 1.9).toFixed(2)}"/>` +
        `<stop offset="42%" stop-color="${color}" stop-opacity="${Math.min(0.55, op * 0.85).toFixed(2)}"/>` +
        `<stop offset="100%" stop-color="${color}" stop-opacity="0"/>` +
      `</radialGradient>` +
      `</defs>` + body +
      `<path d="M ${(-topW * 0.62).toFixed(1)} 0 Q 0 ${(-topW * 0.35).toFixed(1)} ${(topW * 0.62).toFixed(1)} 0 Q ${(botW * 0.56).toFixed(1)} ${(len * 0.86).toFixed(1)} ${(botW * 0.64).toFixed(1)} ${len.toFixed(1)} Q 0 ${(len * 1.04).toFixed(1)} ${(-botW * 0.64).toFixed(1)} ${len.toFixed(1)} Q ${(-botW * 0.56).toFixed(1)} ${(len * 0.86).toFixed(1)} ${(-topW * 0.62).toFixed(1)} 0 Z" fill="url(#${idSoft})" style="mix-blend-mode:screen;pointer-events:none"/>` +
      `<path d="M ${(-topW * 0.48).toFixed(1)} 0 Q 0 ${(-topW * 0.25).toFixed(1)} ${(topW * 0.48).toFixed(1)} 0 L ${(botW * 0.46).toFixed(1)} ${(len * 0.96).toFixed(1)} Q 0 ${(len * 1.02).toFixed(1)} ${(-botW * 0.46).toFixed(1)} ${(len * 0.96).toFixed(1)} Z" fill="url(#${idOut})" style="mix-blend-mode:screen;pointer-events:none"/>` +
      `<path d="M ${(-topW * 0.26).toFixed(1)} 0 Q 0 ${(-topW * 0.14).toFixed(1)} ${(topW * 0.26).toFixed(1)} 0 L ${(botW * 0.24).toFixed(1)} ${(len * 0.82).toFixed(1)} Q 0 ${(len * 0.88).toFixed(1)} ${(-botW * 0.24).toFixed(1)} ${(len * 0.82).toFixed(1)} Z" fill="url(#${idIn})" style="mix-blend-mode:screen;pointer-events:none"/>` +
      `<circle cx="0" cy="0" r="${Math.max(18, topW * 1.45).toFixed(1)}" fill="url(#${idG})" style="mix-blend-mode:screen;pointer-events:none"/>`;
  } else {
    body += `<path d="M ${(-topW / 2).toFixed(1)} 0 L ${(topW / 2).toFixed(1)} 0 L ${(botW / 2).toFixed(1)} ${len.toFixed(1)} L ${(-botW / 2).toFixed(1)} ${len.toFixed(1)} Z" fill="url(#${idOut})" style="mix-blend-mode:screen;pointer-events:none"/>` +
      `<path d="M ${(-topW * 0.28).toFixed(1)} 0 L ${(topW * 0.28).toFixed(1)} 0 L ${(botW * 0.26).toFixed(1)} ${(len * 0.88).toFixed(1)} L ${(-botW * 0.26).toFixed(1)} ${(len * 0.88).toFixed(1)} Z" fill="url(#${idIn})" style="mix-blend-mode:screen;pointer-events:none"/>`;
  }
  if (opts.dust !== false) {
    const n = opts.dustCount ?? 6;
    for (let i = 0; i < n; i++) {
      const f = ((i * 0.37 + T * (0.04 + (i % 3) * 0.015)) % 1);
      const spread = (topW + (botW - topW) * f) * 0.38;
      const mx = Math.sin(i * 4.7 + T * 0.6) * spread;
      const my = f * len * 0.80 + 18;
      const mr = 1.5 + (i % 3) * 0.85;
      body += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${mr.toFixed(1)}" fill="#fff8de" opacity="${((1 - f * 0.7) * 0.42).toFixed(2)}" style="mix-blend-mode:screen;pointer-events:none"/>`;
    }
  }
  const tf = angle ? `translate(${(+x).toFixed(1)} ${(+y).toFixed(1)}) rotate(${(+angle).toFixed(1)})` : `translate(${(+x).toFixed(1)} ${(+y).toFixed(1)})`;
  return `<g transform="${tf}" style="pointer-events:none">${body}</g>`;
}

/**
 * Ground-hugging feathered fog band: strictly confined below `topY` (knee/ground level)
 * so characters' faces, eyes, and upper bodies are NEVER covered by a flat grey sheet.
 */
function groundFogBand(w = 1920, h = 1080, T = 0, opts = {}) {
  const topY = opts.topY ?? Math.round(h * 0.71); // ~767 on 1080p: strictly ground / lower legs
  const bandH = Math.max(80, h - topY);
  const nt = !!opts.nt;
  const col = opts.col ?? (nt ? '#6d8299' : '#e4edf0');
  const op = Math.max(0, Math.min(1, opts.op ?? (nt ? 0.34 : 0.42)));
  const gid = nextId('gfg', opts.uid);
  const cid = nextId('gfc', opts.uid);
  let s = `<defs>` +
    `<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0%" stop-color="${col}" stop-opacity="0"/>` +
      `<stop offset="42%" stop-color="${col}" stop-opacity="${(op * 0.55).toFixed(3)}"/>` +
      `<stop offset="100%" stop-color="${col}" stop-opacity="${op.toFixed(3)}"/>` +
    `</linearGradient>` +
    `<clipPath id="${cid}"><rect x="0" y="${topY}" width="${w}" height="${bandH}"/></clipPath>` +
    `</defs>`;
  s += `<g clip-path="url(#${cid})" style="pointer-events:none">`;
  s += `<rect x="0" y="${topY}" width="${w}" height="${bandH}" fill="url(#${gid})"/>`;
  const puffs = Math.max(4, Math.round(w / 420));
  for (let i = 0; i < puffs; i++) {
    const pid = nextId('gfp', opts.uid);
    const fx = (((i * 440 + T * (14 + (i % 3) * 6)) % (w + 900)) - 450) + 320;
    const fy = topY + bandH * (0.48 + (i % 2) * 0.24) + Math.sin(T * 0.65 + i) * 10;
    const rx = 340 + (i % 3) * 90, ry = Math.min(72, bandH * 0.28);
    s += `<defs><radialGradient id="${pid}" cx="50%" cy="50%" r="50%">` +
      `<stop offset="0%" stop-color="${col}" stop-opacity="${(op * 0.72).toFixed(3)}"/>` +
      `<stop offset="55%" stop-color="${col}" stop-opacity="${(op * 0.30).toFixed(3)}"/>` +
      `<stop offset="100%" stop-color="${col}" stop-opacity="0"/>` +
      `</radialGradient></defs>` +
      `<ellipse cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" rx="${rx}" ry="${ry.toFixed(1)}" fill="url(#${pid})"/>`;
  }
  s += `</g>`;
  return s;
}

module.exports = { lamp, reset, lampsNow, sceneLight, charLight, wrap, groundShadow, gradeFX, darkFX, volumetricCone, groundFogBand, TIMES };
