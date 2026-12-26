'use strict';
// Depth for every location: a surface texture (walls, floors, ground) and a foreground layer in front of the people that
// moves faster than the set when the camera pans (parallax). Generic, so it works for every location type.
const L = require('./lib');
const { g, rect, ell, path, line, uid } = L;
const W = 1920, H = 1080;
const rng = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const seedOf = (s) => { let h = 7; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };

/** surface texture over the whole set (inside the camera): fine specks everywhere, floor boards indoors, pebbles and grass outdoors */
function texture(spec, k, w = W) {
  const R = rng(seedOf(spec.type)), id = uid('tx'), night = spec.time === 'night';
  let tile = '';
  for (let i = 0; i < 70; i++) {
    const x = R() * 280, y = R() * 280, big = R() < 0.18, light = R() < 0.3;
    tile += ell(x, y, big ? 3 + R() * 4 : 1 + R() * 1.6, big ? 1.4 + R() * 2 : 0.8 + R() * 1.2, light ? '#fff6e0' : '#2b211b', { stroke: 'none', op: light ? 0.1 : 0.075 + R() * 0.05 });
  }
  let s = `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="280" height="280">${tile}</pattern></defs><rect x="-300" width="${w + 600}" height="${H}" fill="url(#${id})" style="mix-blend-mode:multiply" opacity="${night ? 0.5 : 0.85}"/>`;
  const fl = k.floor ?? 1000, top = Math.max(fl - 150, 540);
  if (k.indoor) {                                                                   // floor boards running to the back
    for (let i = 0; i < 7; i++) { const y = top + 10 + i * ((H - top) / 7) * 0.95; s += line(-300, y, w + 300, y, { stroke: '#2b211b', sw: 1.6, op: 0.05 + i * 0.008 }); }
    for (let x = -200; x < w + 200; x += 260) s += line(x, top, x + (x - w / 2) * 0.35, H, { stroke: '#2b211b', sw: 1.2, op: 0.045 });
  } else if (k.urban) {                                                             // paved city street & footpath: subtle asphalt/concrete grit only (no rural grass on tires)
    for (let i = 0; i < Math.round(w / 44); i++) {
      const x = R() * (w + 400) - 200, y = top + R() * (H - top - 20), u = 0.5 + (y - top) / (H - top);
      s += ell(x, y, (2 + R() * 3) * u, (1.1 + R() * 1.3) * u, night ? '#1c2028' : '#6c6860', { stroke: 'none', op: 0.32 });
    }
  } else {                                                                          // pebbles and grass tufts on the ground
    for (let i = 0; i < Math.round(w / 38); i++) {
      const x = R() * (w + 400) - 200, y = top + R() * (H - top - 20), u = 0.5 + (y - top) / (H - top), tuft = R() < 0.55;
      s += tuft ? path(`M ${x} ${y} q ${-3 * u} ${-10 * u} ${-5 * u} ${-13 * u} M ${x} ${y} q ${1 * u} ${-12 * u} ${2 * u} ${-17 * u} M ${x} ${y} q ${4 * u} ${-9 * u} ${7 * u} ${-12 * u}`, 'none', { stroke: night ? '#1c2a22' : '#5d7a3a', sw: 2, op: 0.5 })
        : ell(x, y, (3 + R() * 4) * u, (1.6 + R() * 1.6) * u, night ? '#2a2c34' : '#8a7a62', { stroke: 'none', op: 0.45 });
    }
  }
  return s;
}

/** foreground in front of the people, blurred, drifting faster than the set when the camera moves */
function foreground(spec, k, c) {
  if (k.urban) return '';                                                           // paved Dhaka road/footpath has no rural grass blades at bottom edge
  const bw = k.bw ?? W, cx = c?.cx ?? bw / 2, cz = Math.max(0.6, c?.cz ?? 1), T = c?.T ?? 0, R = rng(seedOf(spec.type) + 11), night = spec.time === 'night';
  const vis = W / cz, left = cx - vis / 2, right = cx + vis / 2, fl = k.floor ?? 1000, f = k.indoor ? 0.5 : 0.38;
  let s = '';
  const step = k.indoor ? 1100 : 560;
  for (let X = -900; X < bw + 900; X += step) {
    const jit = (R() - 0.5) * step * 0.5, xs = X + jit - (cx - bw / 2) * f;
    if (xs < left - 260 || xs > right + 260) continue;
    const sw = Math.sin(T * 1.3 + X * 0.01) * 5;
    if (k.indoor) {                                                                 // dark soft shapes only near outer room edges (never blocking beds/chairs/actors in center)
      if (xs > 160 && xs < bw - 160) continue;
      const kind = Math.floor(R() * 3), col = night ? '#05060c' : '#2b211b';
      s += kind === 0 ? rect(xs - 40, fl + 40, 80, 190, col, { stroke: 'none', rx: 12, op: 0.4 })
        : kind === 1 ? path(`M ${xs} ${fl + 230} q ${-70} ${-130 + sw} ${-110} ${-250} q ${60} ${70} ${110} ${250} q ${30} ${-130 + sw} ${120} ${-270} q ${-10} ${150} ${-120} ${270} Z`, col, { stroke: 'none', op: 0.38 })
        : rect(xs - 28, fl - 120, 56, 360, col, { stroke: 'none', rx: 10, op: 0.34 });
    } else {                                                                        // big blades of grass at the bottom edge
      const col = night ? '#0e1914' : '#2f4a22';
      for (let b = 0; b < 7; b++) { const bx = xs + (b - 3) * 22, h = 150 + R() * 120, lean = (R() - 0.5) * 90 + sw * (0.6 + b * 0.05); s += path(`M ${bx - 9} ${fl + 190} Q ${bx + lean * 0.4} ${fl + 190 - h * 0.6} ${bx + lean} ${fl + 190 - h} Q ${bx + lean * 0.4 + 6} ${fl + 190 - h * 0.55} ${bx + 9} ${fl + 190} Z`, col, { stroke: 'none', op: 0.4 }); }
    }
  }
  return s ? g(s, null, { filter: 'url(#fgSoft)' }) : '';
}
module.exports = { texture, foreground };
