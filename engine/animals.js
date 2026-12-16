// Animals in the same flat style (side view, feet at 0,0, facing right; flip:-1 faces left).
// Supports 114 species (9 classic + 105 extended) with expressions, lip-sync mouth, idle & walk motion.
const L = require('./lib');
const { C, g, path, circ, ell, rect, line } = L;

function eye(x, y, r, o) {
  const r0 = Math.max(2.2, r * 0.74);
  if (o.blink) return path(`M ${x - r0} ${y} Q ${x} ${y + r0 * 0.9} ${x + r0} ${y}`, 'none', { sw: 1.6 }); // closed eye: just the lash line
  let s = circ(x, y, r0, '#fbf8f1', { sw: 1.5 });
  const ex = o.expr;
  const lid = ex === 'sad' || ex === 'crying' ? 0.45 : ex === 'angry' ? 0.4 : ex === 'sleepy' ? 0.75 : ex === 'worried' ? 0.28 : ex === 'scared' ? 0 : 0.06;
  s += circ(x + r0 * 0.22 + (o.look ?? 0) * r0 * 0.28, y + r0 * 0.08, r0 * 0.48, C.ink, { stroke: 'none' }) + circ(x + r0 * 0.36, y - r0 * 0.14, r0 * 0.16, '#fff', { stroke: 'none' });
  if (lid > 0.1) s += path(`M ${x - r0 - 1} ${y - r0 - 1} L ${x + r0 + 1} ${y - r0 - 1} L ${x + r0 + 1} ${y - r0 + 2 * r0 * lid} L ${x - r0 - 1} ${y - r0 + 2 * r0 * lid} Z`, o.lidColor ?? o.color ?? '#d8c8a8', { sw: 0, stroke: 'none' }) + line(x - r0, y - r0 + 2 * r0 * lid, x + r0, y - r0 + 2 * r0 * lid, { sw: 1.6 });
  if (ex === 'angry') s += line(x - r0, y - r0 - 3, x + r0, y - r0 + 2, { sw: 2.2 });
  if (ex === 'sad' || ex === 'worried' || ex === 'crying') s += line(x - r0, y - r0 + 1, x + r0, y - r0 - 4, { sw: 2.2 });
  if (ex === 'surprised' || ex === 'scared') s = circ(x, y, r0 * 1.15, '#fbf8f1', { sw: 1.5 }) + circ(x + r0 * 0.18, y, r0 * (ex === 'scared' ? 0.34 : 0.4), C.ink, { stroke: 'none' });
  if (o.tears || ex === 'crying') s += path(`M ${x} ${y + r0 + 2} q 3 8 0 13 q -3 -5 0 -13 Z`, C.tear, { sw: 1.2, stroke: '#4d86b5' });
  return s;
}

/**
 * Legs that grow OUT of the body instead of being stuck underneath it.
 *   xs = [far hind, near hind, far front, near front]   root = y inside the body where the thigh starts   belly = y of the belly line
 * Draw `far` BEFORE the torso (darker, tucked behind it) and `near` AFTER it: the near thigh has the body colour and its
 * outline only starts at the belly, so there is never a seam or a gap between leg and body.
 */
function legs(xs, root, belly, col, o, w = 7, amp = 7) {
  const out = { far: '', near: '' }, lw = o.legLine ?? 1.5, f = (n) => +n.toFixed(2);
  xs.forEach((x, i) => {
    const near = i % 2 === 1, hind = i < xs.length / 2;
    const ph = (o.walk ?? 0) + (i === 1 || i === 2 ? Math.PI : 0);               // diagonal pairs move together (trot)
    const sw = o.walk === undefined ? 0 : Math.sin(ph) * amp;
    const lift = o.walk === undefined ? 0 : Math.max(0, Math.cos(ph)) * amp * 0.5; // the foot is in the air while it swings forward
    const c = near ? col : L.shade(col, -0.2);
    const tw = w * (hind ? 1.5 : 1.2), mw = w * 0.66, bw = w * 0.56;
    const fx = x + sw, fy = -3 - lift, len = fy - belly;
    const kx = x + sw * 0.45 + (hind ? -w * 0.45 : w * 0.12), ky = belly + len * 0.52 - lift * 0.5;   // hock / knee
    // back edge and front edge, from the belly down to the ankle
    const bk = `C ${f(x - tw)} ${f(belly + len * 0.22)} ${f(kx - mw * 1.15)} ${f(ky - len * 0.16)} ${f(kx - mw)} ${f(ky)} Q ${f(kx - mw * 0.9)} ${f(ky + len * 0.2)} ${f(fx - bw)} ${f(fy)}`;
    const fr = `C ${f(x + tw)} ${f(belly + len * 0.22)} ${f(kx + mw * 1.35)} ${f(ky - len * 0.16)} ${f(kx + mw)} ${f(ky)} Q ${f(kx + mw * 1.05)} ${f(ky + len * 0.2)} ${f(fx + bw)} ${f(fy)}`;
    let s = '';
    const foot = o.paw
      ? path(`M ${f(fx - bw)} ${f(fy - 1)} L ${f(fx + bw)} ${f(fy - 1)} Q ${f(fx + bw * 2.3)} ${f(fy - 0.4)} ${f(fx + bw * 2.2)} ${f(fy + 3)} L ${f(fx - bw)} ${f(fy + 3)} Z`, c, lw ? { sw: lw } : { stroke: 'none' })
      : path(`M ${f(fx - bw)} ${f(fy - 1.5)} L ${f(fx + bw)} ${f(fy - 1.5)} L ${f(fx + bw * 1.5)} ${f(fy + 3)} L ${f(fx - bw * 1.1)} ${f(fy + 3)} Z`, o.hoof ?? '#3a3430', { sw: lw || 1 });
    s += foot;
    s += path(`M ${f(x - tw * 0.8)} ${f(root)} Q ${f(x)} ${f(root - w * 0.6)} ${f(x + tw * 0.8)} ${f(root)} L ${f(x + tw)} ${f(belly)} ${fr} L ${f(fx - bw)} ${f(fy)} Q ${f(kx - mw * 0.9)} ${f(ky + len * 0.2)} ${f(kx - mw)} ${f(ky)} C ${f(kx - mw * 1.15)} ${f(ky - len * 0.16)} ${f(x - tw)} ${f(belly + len * 0.22)} ${f(x - tw)} ${f(belly)} Z`, c, { stroke: 'none' });
    if (lw) s += path(`M ${f(x - tw)} ${f(belly)} ${bk} M ${f(x + tw)} ${f(belly)} ${fr}`, 'none', { sw: lw });
    out[near ? 'near' : 'far'] += s;
  });
  return out;
}

// outlined tube (tails, necks, snakes): ink stroke underneath, colour on top
const tubeInk = (d, w) => path(d, 'none', { sw: w + 3 });
const tube = (d, col, w) => tubeInk(d, w) + path(d, 'none', { stroke: col, sw: w });

function drawMarkings(kind, rx, ry, by, sp) {
  let s = '';
  if (kind === 'stripes') {
    for (let x = -rx * 0.65; x <= rx * 0.55; x += rx * 0.28) s += path(`M ${x} ${by - ry * 0.92} Q ${x + 5} ${by} ${x - 2} ${by + ry * 0.45}`, 'none', { stroke: sp, sw: Math.max(3, rx * 0.09) });
  } else if (kind === 'spots' || kind === 'rosettes') {
    for (const [dx, dy, sr] of [[-0.4, -0.3, 0.16], [0.1, -0.4, 0.19], [0.42, -0.1, 0.14], [-0.12, 0.15, 0.17]]) {
      if (kind === 'rosettes') s += circ(dx * rx, by + dy * ry, rx * sr * 0.95, 'none', { stroke: sp, sw: 3 }) + circ(dx * rx, by + dy * ry, rx * sr * 0.35, sp, { stroke: 'none' });
      else s += circ(dx * rx, by + dy * ry, rx * sr, sp, { stroke: 'none' });
    }
  } else if (kind === 'fleece') {
    for (let a = -0.8; a <= 0.8; a += 0.35) s += circ(a * rx, by - ry * 0.72, ry * 0.42, sp, { sw: 2 }) + circ(a * rx, by + ry * 0.55, ry * 0.36, sp, { sw: 2 });
  } else if (kind === 'quills') {
    for (let i = -3; i <= 3; i++) s += line(i * (rx * 0.2), by - ry * 0.5, i * (rx * 0.25) - 14, by - ry * 1.45, { stroke: sp, sw: 3.2 });
  }
  return s;
}

// Generic expressive quadruped builder (covers farm, big cats, wild herbivores, primates, rodents)
function quad(o, cfg) {
  const c = o.color ?? cfg.c, sp = o.spots ?? cfg.sp ?? L.shade(c, -0.35);
  const T = o.t ?? 0;
  _shadow = (cfg.rx ?? 44) * 1.05;
  const rx = cfg.rx ?? 44, ry = cfg.ry ?? 20, legLen = cfg.leg ?? 36, lw = cfg.lw ?? 7;
  const by = -(legLen + ry * 0.55), neckH = cfg.neckH ?? 16, neckX = rx * 0.75;
  const hx0 = -(rx * 0.84 - lw * 1.5), fx0 = rx * 0.8 - lw * 1.2;   // near legs stay inside the body silhouette
  const xs = cfg.legs ?? [hx0 + rx * 0.24, hx0, fx0 - rx * 0.24, fx0];
  const hop = cfg.hop ? Math.abs(Math.sin(o.walk ?? T * 3.5)) * (cfg.hopAmp ?? 16) : 0;
  const wag = Math.sin(T * (cfg.wagSpd ?? 6) + (o.seed ?? 0)) * (cfg.wagAmp ?? 10);

  let inner = '';
  // tail
  if (cfg.tail === 'tuft') inner += tube(`M ${-rx + 3} ${by - 4} Q ${-rx - 18} ${by - 16 + wag} ${-rx - 22} ${by + 16}`, c, 3.4) + ell(-rx - 22, by + 18, 5, 8, sp, { sw: 1.6 });
  else if (cfg.tail === 'bushy' || cfg.tail === 'ringed') {
    inner += tube(`M ${-rx + 6} ${by - 4} Q ${-rx - 24} ${by - 28 + wag * 0.7} ${-rx - 14} ${by - 44 + wag}`, c, cfg.tail === 'bushy' ? 13 : 10);
    if (cfg.tail === 'ringed') inner += circ(-rx - 16, by - 36 + wag, 5, sp, { stroke: 'none' });
  } else if (cfg.tail === 'curly') inner += tube(`M ${-rx + 2} ${by - 4} Q ${-rx - 14} ${by - 18 + wag * 0.4} ${-rx - 6} ${by - 22} Q ${-rx} ${by - 12} ${-rx - 12} ${by - 8}`, c, 3.5);
  else if (cfg.tail === 'bob' || cfg.tail === 'cotton') inner += circ(-rx - 4, by - 4 + wag * 0.2, cfg.tail === 'cotton' ? 8 : 5, cfg.tail === 'cotton' ? '#ffffff' : c, { sw: 2 });
  else if (cfg.tail === 'thin') inner += tube(`M ${-rx + 2} ${by} Q ${-rx - 24} ${by + 6 + wag * 0.4} ${-rx - 34} ${by - 8 + wag * 0.6}`, '#e8a8a8', 2.8);
  else if (cfg.tail !== 'none') inner += tube(`M ${-rx + 2} ${by - 2} Q ${-rx - 22} ${by - 10 + wag * 0.5} ${-rx - 26} ${by + 12}`, c, 6);

  // legs (auto-detect paw vs hoof unless specified)
  const isUngulate = !!(cfg.horns || cfg.hump || cfg.hoof || (cfg.tail === 'tuft' && cfg.earType !== 'round') || cfg.mark === 'fleece' || cfg.tusks || cfg.bigEars);
  const lg = legs(xs, by + ry * 0.4, by + ry * 0.74, c, { ...o, paw: o.paw ?? !isUngulate }, lw, cfg.hop ? 11 : 7);
  inner += lg.far;

  // torso + hump + seamless anatomical neck + flat-vector shading
  inner += path(`M ${-rx} ${by} C ${-rx} ${by - ry * 1.08} ${-rx * 0.2} ${by - ry * 1.0} ${rx * 0.25} ${by - ry * 0.92} C ${rx * 0.78} ${by - ry * 1.08} ${rx * 1.04} ${by - ry * 0.55} ${rx} ${by + ry * 0.1} C ${rx * 0.95} ${by + ry * 0.88} ${rx * 0.45} ${by + ry * 0.98} 0 ${by + ry * 0.94} C ${-rx * 0.55} ${by + ry * 0.98} ${-rx} ${by + ry * 0.72} ${-rx} ${by} Z`, c, { sw: 1.5 });
  inner += path(`M ${-rx * 0.65} ${by + ry * 0.42} Q 0 ${by + ry * 0.92} ${rx * 0.65} ${by + ry * 0.35} Q 0 ${by + ry * 1.02} ${-rx * 0.65} ${by + ry * 0.42} Z`, cfg.belly ?? L.shade(c, 0.16), { stroke: 'none', op: 0.78 });
  inner += lg.near;
  inner += path(`M ${-rx * 0.4} ${by - ry * 0.88} Q ${rx * 0.1} ${by - ry * 0.98} ${rx * 0.5} ${by - ry * 0.82}`, 'none', { stroke: L.shade(c, 0.28), sw: 2.2, op: 0.55 });
  if (cfg.hump) inner += path(`M ${-rx * 0.42} ${by - ry * 0.6} Q 0 ${by - ry * 2.0} ${rx * 0.38} ${by - ry * 0.55} Z`, c, { sw: 1.5 });
  if (neckH > ry + 3) { // a real neck: merges into the back and the chest
    const bk = by - ry * 0.93, fr = Math.min(neckX + 10, rx * 0.99), top = by - neckH;
    const back = `Q ${neckX - 5} ${bk - (neckH - ry) * 0.35} ${neckX - 4} ${top}`, front = `Q ${Math.min(neckX + 12, rx + 2)} ${by - neckH * 0.5} ${fr} ${by}`;
    inner += path(`M ${neckX - 14} ${bk + 3} L ${neckX - 14} ${bk} ${back} L ${neckX + 10} ${top} ${front} Z`, c, { stroke: 'none' }) +
      path(`M ${neckX - 14} ${bk} ${back} M ${neckX + 10} ${top} ${front}`, 'none', { sw: 1.5 });
  }
  if (cfg.mark) inner += drawMarkings(cfg.mark, rx, ry, by, sp);
  if (cfg.mark === 'stripes' && cfg.neckH > 18) inner += line(neckX - 6, by - neckH * 0.4, neckX + 10, by - neckH * 0.4, { stroke: sp, sw: 3 });

  // head group (seamless flat-vector proportions)
  const hx = cfg.hx ?? (neckX + 5), hy = (cfg.hy ?? (by - neckH - 5)) + (o.headBob ?? 0);
  const hr = (cfg.hr ?? 18) * 0.84, hry = (cfg.hry ?? (cfg.hr ?? 18) * 0.85) * 0.82;
  let hd = '';
  if (cfg.mane) hd += circ(-2, 0, hr * 1.45, sp, { sw: 1.6 });
  if (cfg.backEar) hd += ell(-8, -hry * 0.7, cfg.earW ?? 6, cfg.earH ?? 16, cfg.earCol ?? c, { sw: 1.6, tf: `rotate(-18 -8 ${-hry * 0.7})` });
  if (cfg.bigEars) {
    const fl = Math.sin(T * 2.5 + (o.seed ?? 0)) * 5;
    hd += ell(-16, 4 + fl * 0.3, 18, 24, L.shade(c, -0.08), { sw: 1.6 });
  }
  hd += ell(0, 0, hr, hry, c, { sw: 1.6 });
  if (cfg.mask === 'panda') hd += ell(6, -2, 6, 8, '#1f1d22', { stroke: 'none' }) + circ(-10, -hry * 0.9, 6, '#1f1d22', { sw: 2 }) + circ(6, -hry * 0.9, 6, '#1f1d22', { sw: 2 });
  else if (cfg.mask === 'bandit') hd += ell(4, -2, 9, 5, '#2b2520', { stroke: 'none' });
  else if (cfg.mask === 'face') hd += ell(4, 2, hr * 0.65, hry * 0.68, '#f0caa0', { sw: 1.8 });

  if (cfg.snout) hd += ell(hr * 0.85, 4, cfg.snoutW ?? 11, cfg.snoutH ?? 7, cfg.snoutCol ?? L.shade(c, 0.12), { sw: 1.6 });
  if (cfg.trunk) {
    const sw = Math.sin(T * 2.6 + (o.seed ?? 0)) * 8;
    hd += path(`M ${hr * 0.6} 2 Q ${hr + 18 + sw * 0.4} 16 ${hr + 10 + sw} 40 Q ${hr + 2 + sw} 46 ${hr + 2 + sw * 0.7} 34 Q ${hr + 8 + sw * 0.4} 16 ${hr * 0.45} 12 Z`, c, { sw: 1.6 });
  }
  if (cfg.tusks) hd += path(`M ${hr * 0.7} 8 Q ${hr + 20} 14 ${hr + 16} -2`, 'none', { sw: 6.5 }) + path(`M ${hr * 0.7} 8 Q ${hr + 20} 14 ${hr + 16} -2`, 'none', { stroke: '#faf5e4', sw: 4 });
  if (cfg.horns === 'antlers') hd += path(`M 0 ${-hry} L -6 ${-hry - 24} M -3 ${-hry - 12} L -16 ${-hry - 20} M -5 ${-hry - 18} L 6 ${-hry - 26}`, 'none', { stroke: '#6a4a2e', sw: 3.5 });
  else if (cfg.horns === 'spiral') hd += path(`M -2 ${-hry} Q -12 ${-hry - 24} -4 ${-hry - 34} M 6 ${-hry} Q 14 ${-hry - 24} 8 ${-hry - 34}`, 'none', { stroke: '#4a3828', sw: 3.8 });
  else if (cfg.horns === 'rhino') hd += path(`M ${hr * 0.7} -2 Q ${hr + 18} -24 ${hr + 6} -28 Q ${hr * 0.4} -12 ${hr * 0.35} -2 Z`, '#d8d0bc', { sw: 1.6 });
  else if (cfg.horns === 'curved') hd += tube(`M -2 ${-hry + 2} Q -16 ${-hry - 16} 2 ${-hry - 18}`, '#d8cfb8', 4);

  if (cfg.frontEar !== false && !cfg.bigEars && cfg.mask !== 'panda') {
    const eh = cfg.earH ?? 11, ew = cfg.earW ?? 5;
    if (cfg.earType === 'round') hd += circ(-6, -hry * 0.85, eh * 0.65, c, { sw: 1.6 });
    else if (cfg.earType === 'flop') hd += ell(-8, 4, ew + 2, eh + 2, sp, { sw: 1.6, tf: 'rotate(16 -8 4)' });
    else hd += path(`M -10 ${-hry * 0.6} L -14 ${-hry - eh} L -2 ${-hry * 0.85} Z M 0 ${-hry * 0.75} L 4 ${-hry - eh} L 9 ${-hry * 0.65} Z`, c, { sw: 1.6 });
  }
  const ex = cfg.eyeX ?? hr * 0.3, ey = cfg.eyeY ?? -hry * 0.2;
  hd += eye(ex, ey, Math.max(3, hr * 0.25), { ...o, color: c, lidColor: cfg.mask === 'panda' ? '#1f1d22' : c });
  hd += circ(cfg.snout ? hr + (cfg.snoutW ?? 11) * 0.55 : hr * 0.88, cfg.snout ? 2 : 3, 2.8, '#1f1d22', { stroke: 'none' });
  if (o.mouth) hd += ell(hr * 0.68, 9, 4.5, 3.2, C.mouth, { sw: 1.5 });
  if (cfg.noseRing) hd += circ(hr * 0.9, 9, 4.5, 'none', { stroke: '#d9b248', sw: 2.2 });
  if (cfg.whiskers) hd += line(hr * 0.6, 5, hr + 16, 2, { sw: 1.2 }) + line(hr * 0.6, 7, hr + 16, 9, { sw: 1.2 });

  inner += g(hd, `translate(${hx} ${hy})`);
  return g(inner, `translate(0 ${(-hop).toFixed(1)})`);
}

// Generic expressive bird builder (covers songbirds, raptors, waterfowl, exotic plumage)
function bird(o, cfg) {
  const c = o.color ?? cfg.c, sp = o.spots ?? cfg.sp ?? L.shade(c, -0.25), T = o.t ?? 0;
  _shadow = (cfg.rx ?? 22) * 1.05;
  const rx = cfg.rx ?? 22, ry = cfg.ry ?? 14, legH = cfg.legH ?? 14;
  const waddle = cfg.waddle ? Math.sin((o.walk ?? T * 3)) * 5 : 0;
  const peck = o.peck ? Math.max(0, Math.sin(T * 5)) * 12 : 0;
  const flap = (o.walk !== undefined || cfg.fly) ? Math.sin(T * (cfg.fly ? 18 : 11)) * 18 : Math.sin(T * 2.2 + (o.seed ?? 0)) * 2.5;
  const by = -(legH + ry);
  let s = '';
  // legs (wading vs perched vs waddling)
  const lc = cfg.legCol ?? '#e7a53a';
  const stepL = o.walk !== undefined ? Math.sin(o.walk) * 5 : 0;
  s += line(-4, by + ry * 0.7, -5 + stepL, 0, { stroke: lc, sw: cfg.legW ?? 3 }) + line(5, by + ry * 0.7, 5 - stepL, 0, { stroke: lc, sw: cfg.legW ?? 3 });

  // tail
  if (cfg.tail === 'fan') {
    for (let a = -50; a <= 15; a += 13) s += g(ell(-rx * 1.4, 0, rx * 1.2, 7, sp, { sw: 1.8 }) + (cfg.peacockEyes ? circ(-rx * 2.1, 0, 4.5, '#f2c94c', { sw: 1.2 }) + circ(-rx * 2.1, 0, 2.2, '#244c9c', { stroke: 'none' }) : ''), `translate(${-rx * 0.6} ${by}) rotate(${a})`);
  } else if (cfg.tail === 'sickle') {
    s += path(`M ${-rx} ${by} Q ${-rx - 26} ${by - 32} ${-rx - 32} ${by - 6} M ${-rx} ${by + 3} Q ${-rx - 22} ${by - 20} ${-rx - 26} ${by + 4}`, 'none', { sw: 7.5 }) + path(`M ${-rx} ${by} Q ${-rx - 26} ${by - 32} ${-rx - 32} ${by - 6} M ${-rx} ${by + 3} Q ${-rx - 22} ${by - 20} ${-rx - 26} ${by + 4}`, 'none', { stroke: sp, sw: 5 });
  } else {
    s += path(`M ${-rx + 2} ${by + 2} L ${-rx - (cfg.tailLen ?? 18)} ${by - 10} L ${-rx - (cfg.tailLen ?? 14)} ${by + 6} Z`, sp, { sw: 2 });
  }

  const nx = cfg.neckH ? rx * 0.55 : rx * 0.72;
  const ny = (cfg.neckH ? by - cfg.neckH : by - ry * 0.7) + peck + (o.headBob ?? 0);
  const neckD = cfg.neckH ? `M ${rx * 0.5} ${by} Q ${rx * 0.9} ${by - cfg.neckH * 0.5} ${nx} ${ny}` : '';
  if (neckD) s += tubeInk(neckD, cfg.neckW ?? 7);
  // body + breast patch (clean flat-vector outline)
  s += cfg.waddle
    ? ell(0, by, ry * 0.9, rx * 1.15, c, { sw: 1.6 }) + ell(5, by + 2, ry * 0.55, rx * 0.85, cfg.breast ?? '#fbf8f0', { stroke: 'none' })
    : ell(0, by, rx, ry, c, { sw: 1.6 }) + (cfg.breast ? ell(rx * 0.25, by + 3, rx * 0.55, ry * 0.65, cfg.breast, { stroke: 'none' }) : '');
  // animated wing
  s += g(ell(-2, 0, rx * 0.68, ry * 0.5, cfg.wing ?? sp, { sw: 1.4 }), `translate(0 ${by - 2}) rotate(${flap.toFixed(1)})`);

  // curved neck for flamingo / swan / crane / heron / ostrich / peacock
  if (neckD) s += path(neckD, 'none', { stroke: cfg.neckCol ?? c, sw: cfg.neckW ?? 7 });

  // head (sleeker realistic bird head)
  const hr = (cfg.hr ?? 11) * 0.86;
  let hd = '';
  if (cfg.baldNeck) hd += circ(0, 0, hr * 0.95, '#e8a898', { sw: 1.8 });
  else hd += ell(0, 0, hr * 1.06, hr * 0.92, cfg.headCol ?? c, { sw: 2 });
  if (cfg.crest === 'comb') hd += path(`M -5 ${-hr} Q -2 ${-hr - 9} 2 ${-hr - 2} Q 6 ${-hr - 9} 9 ${-hr}`, '#d0342c', { sw: 1.6 });
  else if (cfg.crest === 'tuft') hd += path(`M -2 ${-hr + 1} L -7 ${-hr - 10} L 2 ${-hr - 2} L 7 ${-hr - 9} L 6 ${-hr + 1} Z`, cfg.crestCol ?? sp, { sw: 1.6 });
  else if (cfg.crest === 'crown') hd += line(0, -hr, -4, -hr - 9, { sw: 2 }) + circ(-4, -hr - 9, 2.4, '#3ab0a8', { stroke: 'none' }) + line(3, -hr, 5, -hr - 8, { sw: 2 }) + circ(5, -hr - 8, 2.4, '#3ab0a8', { stroke: 'none' });

  // beak
  const bc = cfg.beakCol ?? '#e7a53a';
  if (cfg.beak === 'hook') hd += path(`M ${hr - 2} -3 Q ${hr + 14} -2 ${hr + 10} 7 Q ${hr + 4} 5 ${hr - 2} 3 Z`, bc, { sw: 1.8 });
  else if (cfg.beak === 'dagger') hd += path(`M ${hr - 2} -3 L ${hr + 24} 1 L ${hr - 2} 5 Z`, bc, { sw: 1.8 });
  else if (cfg.beak === 'flat') hd += path(`M ${hr - 3} -2 Q ${hr + 15} -3 ${hr + 15} 3 Q ${hr + 7} 5 ${hr - 3} 3 Z`, bc, { sw: 1.6 });
  else if (cfg.beak === 'needle') hd += line(hr - 1, 0, hr + 20, 0, { stroke: '#2c2420', sw: 2.4 });
  else hd += path(`M ${hr - 2} -3 L ${hr + 10} 1 L ${hr - 2} 5 Z`, bc, { sw: 1.6 });
  if (o.mouth) hd += path(`M ${hr - 1} 1 L ${hr + 9} 5 L ${hr - 1} 4 Z`, C.mouth, { sw: 1.2 });

  if (cfg.owlFace) hd += circ(1, 0, hr * 0.88, '#e8dcc4', { sw: 1.6 }) + eye(-3, -1, 4.2, { ...o, color: c }) + eye(6, -1, 4.2, { ...o, color: c });
  else hd += eye(hr * 0.32, -2, Math.max(2.6, hr * 0.26), { ...o, color: cfg.headCol ?? c });

  s += g(hd, `translate(${nx} ${ny}) rotate(${peck})`);
  return g(s, `rotate(${waddle.toFixed(1)})`);
}

// Aquatic swimmers & crustaceans
function aquatic(o, cfg) {
  const c = o.color ?? cfg.c, sp = o.spots ?? L.shade(c, -0.25), T = o.t ?? 0;
  const swimY = Math.sin(T * 3.8 + (o.seed ?? 0)) * 5;
  const tailSw = Math.sin(T * 6.5 + (o.seed ?? 0)) * 10;
  if (cfg.crab) {
    const pinch = Math.abs(Math.sin(T * 5)) * 7;
    const sc = Math.sin((o.walk ?? T * 4)) * 6;
    let s = '';
    for (const sx of [-24, -18, -12, 12, 18, 24]) s += path(`M ${sx} -16 L ${sx * 1.35} ${-4 - sc * 0.2}`, 'none', { stroke: c, sw: 3.5 });
    s += ell(0, -18, 26, 16, c, { sw: 2.6 });
    s += path(`M -20 -26 L -34 ${-42 - pinch} L -26 -46`, 'none', { stroke: c, sw: 5 }) + circ(-32, -44 - pinch, 7, c, { sw: 2 });
    s += path(`M 20 -26 L 34 ${-42 - pinch} L 26 -46`, 'none', { stroke: c, sw: 5 }) + circ(32, -44 - pinch, 7, c, { sw: 2 });
    return s + eye(-8, -32, 4, { ...o, color: c }) + eye(8, -32, 4, { ...o, color: c });
  }
  if (cfg.octo) {
    let s = '';
    for (let i = -2; i <= 2; i++) {
      const wv = Math.sin(T * 4.5 + i) * 7;
      s += tube(`M ${i * 10} -24 Q ${i * 14 + wv} -10 ${i * 18 - wv} -2`, c, 6);
    }
    return g(s + circ(0, -40, 24, c, { sw: 2.8 }) + eye(-8, -40, 4.5, { ...o, color: c }) + eye(9, -40, 4.5, { ...o, color: c }) + (o.mouth ? ell(0, -28, 4, 3, C.mouth, { sw: 1.4 }) : ''), `translate(0 ${swimY.toFixed(1)})`);
  }
  const rx = cfg.rx ?? 38, ry = cfg.ry ?? 16;
  let s = path(`M ${-rx + 2} -36 L ${-rx - 20} ${-50 + tailSw} L ${-rx - 14} -36 L ${-rx - 20} ${-22 + tailSw} Z`, sp, { sw: 2.2 });
  if (cfg.dorsal) s += path(`M -6 ${-36 - ry + 2} Q 6 ${-36 - ry - 22} 16 ${-36 - ry + 2} Z`, sp, { sw: 2.2 });
  s += ell(0, -36, rx, ry, c, { sw: 2.6 });
  if (cfg.belly) s += ell(2, -36 + ry * 0.4, rx * 0.78, ry * 0.42, cfg.belly, { stroke: 'none' });
  if (cfg.spout && Math.sin(T * 2) > 0.3) s += path(`M 8 ${-36 - ry} Q 4 ${-60 - ry} -4 ${-66 - ry} M 8 ${-36 - ry} Q 14 ${-60 - ry} 22 ${-66 - ry}`, 'none', { stroke: '#b8e8ff', sw: 2.6 });
  s += eye(rx * 0.48, -39, 4.2, { ...o, color: c });
  if (o.mouth) s += ell(rx * 0.72, -29, 5, 3, C.mouth, { sw: 1.4 });
  return g(s, `translate(0 ${swimY.toFixed(1)})`);
}

// Reptiles & amphibians
function penguin(o) {
  const c = o.color ?? '#242834', ph = o.walk ?? 0, wad = o.walk !== undefined ? Math.sin(ph) * 5 : 0;
  _shadow = 22;
  let feet = '';
  for (const [x, k] of [[-5, 0], [8, Math.PI]]) feet += ell(x + 3, -2 - (o.walk !== undefined ? Math.max(0, Math.sin(ph + k)) * 4 : 0), 8, 3, '#e8a832', { sw: 1.6 });
  const body = path('M -14 -10 L -25 -3 L -10 -4 Z', c, { sw: 2 }) +
    path('M -1 -62 C -19 -60 -22 -34 -20 -18 C -18 -3 18 -3 20 -18 C 22 -36 17 -60 -1 -62 Z', c, { sw: 2.4 }) +
    path('M 7 -46 C -5 -40 -7 -12 5 -6 C 15 -7 18 -14 18 -22 C 18 -34 15 -44 7 -46 Z', '#fbfaf6', { stroke: 'none' }) +
    path('M -6 -42 C -15 -34 -17 -22 -13 -13 C -6 -18 -2 -30 -6 -42 Z', L.shade(c, 0.1), { sw: 1.8 }) +
    path(o.mouth ? 'M 12 -65 L 27 -62 L 13 -60 Z M 12 -59 L 23 -56 L 11 -55 Z' : 'M 12 -65 L 27 -60 L 12 -57 Z', '#e8a832', { sw: 1.6 }) +
    circ(2, -62, 14, c, { sw: 2.4 }) + ell(8, -58, 6, 6, '#fbfaf6', { stroke: 'none' }) + eye(7, -64, 3, { ...o, color: c });
  return feet + g(body, `rotate(${wad.toFixed(1)})`);
}

function reptile(o, cfg) {
  const c = o.color ?? cfg.c, sp = o.spots ?? L.shade(c, -0.3), T = o.t ?? 0;
  if (cfg.snake) {
    const sw = Math.sin(T * 4.5 + (o.seed ?? 0)) * 7;
    let s = tube(`M -36 -6 Q -20 -18 -4 -6 Q 12 6 24 -8 L 28 ${cfg.cobra ? -44 : -22}`, c, cfg.thick ?? 9);
    const hy = cfg.cobra ? -50 : -28;
    if (cfg.cobra) s += ell(28 + sw * 0.25, hy + 10, 15, 20, sp, { sw: 2.4 });
    return s + g(ell(0, 0, 11, 7, c, { sw: 2.2 }) + eye(4, -2, 2.8, { ...o, color: c }) + path('M 11 1 L 20 -1 M 16 0 L 21 3', 'none', { stroke: '#d0342c', sw: 1.6 }), `translate(${(28 + sw * 0.25).toFixed(1)} ${hy})`);
  }
  if (cfg.frog) {
    const hop = Math.abs(Math.sin(o.walk ?? T * 2.5)) * 18;
    return g(
      path('M -24 -4 Q -30 -26 -12 -24 Q 0 -16 -6 -4 L -2 0 L -24 0 Z', L.shade(c, -0.14), { sw: 1.6 }) + tube('M 11 -12 L 13 -2 L 18 -2', c, 4) +
      ell(0, -18, 22, 13, c, { sw: 2.4 }) + ell(4, -13, 14, 7, '#e8f0b8', { stroke: 'none' }) +
      circ(8, -30, 6, c, { sw: 2 }) + eye(9, -30, 4.2, { ...o, color: c }) +
      (o.mouth ? ell(14, -18, 5, 3, C.mouth, { sw: 1.4 }) : path('M 8 -18 Q 16 -15 20 -19', 'none', { sw: 1.8 })),
      `translate(0 ${(-hop).toFixed(1)})`
    );
  }
  if (cfg.shell) {
    const lg = legs([-18, -11, 13, 20], -20, -14, L.shade(c, 0.15), { ...o, paw: true }, 5, 4);
    let s = lg.far + lg.near;
    s += path('M -28 -14 A 28 24 0 0 1 28 -14 Z', sp, { sw: 2.8 }) + path('M -12 -32 L 0 -14 L 12 -32', 'none', { stroke: c, sw: 2 });
    return s + g(ell(0, 0, 11, 8, c, { sw: 2.2 }) + eye(4, -2, 3, { ...o, color: c }), `translate(32 -16)`);
  }
  // croc / lizard / chameleon
  const sw = Math.sin(T * 4) * 5;
  let s = tube(`M -34 -14 Q -58 ${-16 + sw} -68 ${-6 + sw}`, c, cfg.chameleon ? 5 : 8);
  if (cfg.chameleon) s += circ(-54, -22, 10, 'none', { stroke: c, sw: 5 });
  const lg = legs([-24, -14, 14, 24], -18, -10, c, { ...o, paw: true }, 5, 5);
  s += lg.far + ell(0, -18, 38, 12, c, { sw: 2.6 }) + lg.near;
  if (cfg.jaw) {
    s += rect(34, -24, 34, 14, c, { sw: 2.4, rx: 4 }) + line(40, -10, 64, -10, { stroke: '#fff', sw: 3 });
  } else s += ell(36, -24, 13, 9, c, { sw: 2.4 });
  return s + eye(38, -26, 3.6, { ...o, color: c });
}

// Insects & night flyers
function flyer(o, cfg) {
  const c = o.color ?? cfg.c, sp = o.spots ?? cfg.sp ?? '#222', T = o.t ?? 0;
  const hover = Math.sin(T * 5 + (o.seed ?? 0)) * 7;
  const beat = Math.sin(T * (cfg.bat ? 14 : 26)) * (cfg.bat ? 24 : 32);
  let s = '';
  if (cfg.bat) {
    s += path(`M 0 -46 Q -34 ${-76 + beat} -52 ${-44 + beat} Q -28 -36 0 -40`, c, { sw: 2.2 });
    s += path(`M 0 -46 Q 34 ${-76 + beat} 52 ${-44 + beat} Q 28 -36 0 -40`, c, { sw: 2.2 });
    s += ell(0, -44, 12, 16, c, { sw: 2.4 }) + path('M -8 -56 L -10 -68 L -2 -58 M 2 -58 L 10 -68 L 8 -56', c, { sw: 2 });
    return g(s + eye(-4, -48, 3, { ...o, color: c }) + eye(4, -48, 3, { ...o, color: c }), `translate(0 ${hover.toFixed(1)})`);
  }
  const wc = cfg.wingCol ?? '#e8f4fa';
  const spb = cfg.mosquito ? 36 : cfg.fly ? 32 : 26;
  const beat2 = Math.sin(T * spb) * 34;
  if (cfg.mosquito) {
    let ms = '';
    for (const lx of [-10, 0, 10]) ms += path(`M ${lx} -40 L ${lx - 10} -22 L ${lx - 4} -8`, 'none', { stroke: '#3a2c24', sw: 2 });
    ms += g(ell(-4, -14, 15, 7, wc, { sw: 1.8, op: 0.72 }), `translate(0 -48) rotate(${(-beat2 * 0.9 - 35).toFixed(1)})`);
    ms += g(ell(6, -12, 13, 6, wc, { sw: 1.8, op: 0.65 }), `translate(0 -48) rotate(${(beat2 * 0.7 - 20).toFixed(1)})`);
    ms += ell(-2, -44, 18, 5, c, { sw: 2.2 }) + circ(16, -46, 5.5, c, { sw: 2 });
    ms += line(-6, -49, -6, -39, { stroke: '#e6dcc8', sw: 2.4 }) + line(-12, -48, -12, -40, { stroke: '#e6dcc8', sw: 2.4 });
    ms += line(21, -46, 36, -41, { stroke: '#2c201a', sw: 2.2 }); // proboscis
    return g(ms + eye(17, -47, 2.8, { ...o, color: c }), `translate(0 ${hover.toFixed(1)})`);
  }
  s += g(ell(-4, -14, cfg.fly ? 13 : 14, cfg.fly ? 18 : 22, wc, { sw: 2, op: cfg.butterfly ? 0.92 : 0.72 }), `translate(0 -48) rotate(${(-beat * 0.8).toFixed(1)})`);
  s += g(ell(6, -12, cfg.fly ? 11 : 12, cfg.fly ? 16 : 19, sp, { sw: 2, op: cfg.butterfly ? 0.88 : 0.65 }), `translate(0 -48) rotate(${(beat * 0.6).toFixed(1)})`);
  s += ell(0, -44, cfg.long ? 24 : cfg.fly ? 13 : 15, cfg.long ? 5 : cfg.fly ? 9 : 10, c, { sw: 2.2 });
  if (cfg.stripes) s += line(-4, -52, -4, -36, { stroke: sp, sw: 4 }) + line(4, -52, 4, -36, { stroke: sp, sw: 4 });
  if (cfg.fly) return g(s + circ(10, -46, 5.5, '#b8322c', { sw: 1.8 }) + eye(11, -47, 3.2, { ...o, color: '#b8322c' }), `translate(0 ${hover.toFixed(1)})`);
  return g(s + eye(8, -46, 3.2, { ...o, color: c }), `translate(0 ${hover.toFixed(1)})`);
}

// Crawling insects & arachnids (cockroach, ant, spider)
function crawler(o, cfg) {
  const c = o.color ?? cfg.c, sp = o.spots ?? cfg.sp ?? L.shade(c, -0.3), T = o.t ?? 0;
  const sc = o.walk !== undefined ? Math.sin(o.walk * 2.2) : Math.sin(T * 7) * 0.35;
  const ant = Math.sin(T * 6) * 4;
  if (cfg.spider) {
    let s = line(0, -18, 0, -90, { stroke: '#d8d4c8', sw: 1.5, op: 0.55 });
    for (let i = 0; i < 4; i++) {
      const lx = -14 + i * 9, sw = (i % 2 ? 1 : -1) * sc * 5;
      s += path(`M ${lx} -14 L ${lx - 18} ${-26 + sw} L ${lx - 22} ${-2 - sw * 0.3}`, 'none', { stroke: c, sw: 3.4 });
      s += path(`M ${lx + 6} -14 L ${lx + 24} ${-26 - sw} L ${lx + 28} ${-2 + sw * 0.3}`, 'none', { stroke: c, sw: 3.4 });
    }
    s += circ(-8, -20, 15, c, { sw: 2.6 }) + circ(12, -16, 10, c, { sw: 2.4 });
    return s + eye(11, -18, 3.2, { ...o, color: c }) + eye(17, -18, 2.8, { ...o, color: c });
  }
  if (cfg.ant) {
    let s = '';
    for (const [k, x] of [-10, 0, 10].entries()) {
      const sw = (k % 2 ? 1 : -1) * sc * 5;
      s += path(`M ${x} -12 L ${x + sw} -2`, 'none', { stroke: c, sw: 2.6 });
    }
    s += ell(-18, -16, 12, 9, c, { sw: 2.2 }) + ell(0, -14, 9, 6, c, { sw: 2.2 }) + circ(16, -18, 9, c, { sw: 2.2 });
    s += path(`M 20 -24 Q 30 ${-36 + ant} 36 ${-32 + ant} M 18 -25 Q 24 ${-38 - ant} 30 ${-35 - ant}`, 'none', { stroke: c, sw: 2 });
    return s + eye(18, -19, 3, { ...o, color: c });
  }
  // cockroach
  let s = '';
  for (const [k, x] of [-16, 0, 16].entries()) {
    const sw = (k % 2 ? 1 : -1) * sc * 6;
    s += path(`M ${x} -12 L ${x - 6 + sw} -2`, 'none', { stroke: '#4a2614', sw: 2.8 });
  }
  s += ell(0, -16, 28, 12, c, { sw: 2.6 }) + ell(-4, -18, 18, 6, sp, { stroke: 'none', op: 0.45 });
  s += path(`M 24 -20 Q 44 ${-34 + ant} 54 ${-26 + ant} M 22 -16 Q 42 ${-22 - ant} 52 ${-14 - ant}`, 'none', { stroke: '#4a2614', sw: 1.8 });
  return s + eye(22, -18, 3.2, { ...o, color: c });
}

const SPECIES = {
  // ---- 9 classic species
  cow(o) {
    const c = o.color ?? '#9e683a', sp = o.spots ?? L.shade(c, -0.25), hl = L.shade(c, 0.24), tw = Math.sin((o.t ?? 0) * 4 + (o.seed ?? 0)) * 7;
    const lg = legs([-36, -48, 28, 41], -70, -51, c, { ...o, hoof: '#3b3734' }, 8);
    let s = lg.far;
    // Seamless muscular cow torso with shoulder hump, deep dewlap chest & flat-vector highlight/shade
    s += path('M -68 -74 C -70 -114 -42 -120 -6 -116 C 22 -126 52 -126 66 -92 C 70 -62 52 -46 8 -46 C -38 -46 -64 -52 -68 -74 Z', c, { sw: 1.6 });
    s += path('M -56 -72 Q -10 -50 48 -56 Q 10 -44 -52 -58 Z', L.shade(c, -0.18), { stroke: 'none', op: 0.7 }) + lg.near;
    s += path('M -32 -112 Q 20 -118 46 -108', 'none', { stroke: hl, sw: 2.4, op: 0.65 });
    if (o.spots) s += path('M -30 -116 Q -10 -94 -26 -76 Q -48 -80 -46 -102 Z', sp, { stroke: 'none' }) + path('M 18 -108 Q 40 -98 32 -72 Q 14 -78 12 -94 Z', sp, { stroke: 'none' });
    s += path(`M -68 -96 Q ${(-82 + tw * 0.5).toFixed(1)} -88 ${(-80 + tw).toFixed(1)} -58`, 'none', { stroke: c, sw: 2.8 }) + ell(-80 + tw, -52, 4, 8, sp, { sw: 1.2 });
    const hy = -126 + (o.headBob ?? 0);
    s += path(`M 36 -96 Q 52 -118 62 ${hy + 10} L 76 ${hy + 14} Q 68 -78 52 -62 Z`, c, { stroke: 'none' });
    s += g(path('M -12 -18 C -16 4 -2 22 18 24 L 36 22 C 48 16 48 -6 38 -22 C 26 -34 -2 -32 -12 -18 Z', c, { sw: 1.6 }) +
      ell(30, 14, 18, 11, '#f0948c', { sw: 1.4 }) + circ(24, 13, 2, '#6b2e2a', { stroke: 'none' }) + circ(36, 13, 2, '#6b2e2a', { stroke: 'none' }) +
      path('M 4 -28 Q -2 -44 6 -46 M 32 -28 Q 40 -44 30 -48', 'none', { stroke: '#6c6864', sw: 4 }) +
      ell(-12, -16, 13, 6.5, c, { sw: 1.4, tf: 'rotate(-22 -12 -16)' }) + ell(34, -18, 13, 6.5, c, { sw: 1.4, tf: 'rotate(18 34 -18)' }) +
      eye(20, -10, 5.5, { ...o, color: c }) +
      (o.mouth ? path('M 20 20 Q 30 28 38 20 Z', '#fffaf4', { sw: 1.2 }) : path('M 22 22 Q 30 25 37 21', 'none', { sw: 1.5 })), `translate(56 ${hy})`);
    return s;
  },
  goat(o) {
    const c = o.color ?? '#f2efe6', tw = Math.sin((o.t ?? 0) * 6 + (o.seed ?? 0)) * 4;
    const lg = legs([-16, -25, 13, 23], -38, -29, c, o, 4.4);
    let s = lg.far + path('M -37 -44 C -36 -57 -10 -58 18 -56 C 34 -54 39 -43 35 -34 C 30 -26 -6 -24 -22 -26 C -33 -28 -38 -35 -37 -44 Z', c, { sw: 1.5 });
    s += path('M -28 -31 Q 2 -24 28 -33 Q 4 -30 -28 -31 Z', L.shade(c, -0.14), { stroke: 'none' }) + lg.near + path(`M -34 -44 Q -44 ${(-50 + tw).toFixed(1)} -42 ${(-38 + tw).toFixed(1)}`, 'none', { sw: 2 });
    s += path('M 12 -53 L 13 -57 Q 25 -58 30 -66 L 46 -54 Q 42 -42 33 -33 Z', c, { stroke: 'none' }) + path('M 12 -56.6 Q 25 -58 30 -66 M 45 -51 Q 41 -42 35.5 -35', 'none', { sw: 1.5 });
    s += g(ell(0, 0, 12, 9, c, { sw: 1.5, tf: 'rotate(-18)' }) + path('M -5 -7 Q -7 -19 -13 -21 M 2 -8 Q 4 -19 -2 -23', 'none', { sw: 2 }) + eye(4, -2, 3.2, { ...o, color: c }) + (o.mouth ? ell(9, 6, 2.8, 2.2, C.mouth, { sw: 1.2 }) : '') + path('M 7 7 L 5 15 L 9 13', 'none', { sw: 1.4 }), `translate(38 ${-56 + (o.headBob ?? 0)})`);
    return s;
  },
  dog(o) {
    const c = o.color ?? '#e0924c', light = o.spots ?? L.shade(c, 0.28), ear = L.shade(c, -0.22), wag = Math.sin((o.t ?? 0) * 14) * 10;
    // Ultra-clean flat-vector Golden Retriever silhouette (minimal outlines, furry chest ruff, tapered paws)
    let s = path(`M -38 -42 Q -58 ${-30 + wag * 0.4} -64 ${-12 + wag} Q -54 ${-6 + wag} -46 ${-18 + wag * 0.5} Q -38 -28 -32 -36 Z`, c, { stroke: 'none' });
    const lg = legs([-19, -30, 19, 30], -42, -32, c, { ...o, paw: true, legLine: 0 }, 6.2);
    s += lg.far + path('M -41 -46 C -40 -61 -10 -62 22 -61 C 42 -60 47 -46 40 -32 C 30 -24 8 -30 -10 -30 C -26 -26 -41 -30 -41 -46 Z', c, { stroke: 'none' });
    // Fluffy lighter chest ruff & belly fur
    s += path('M 20 -66 Q 36 -72 45 -57 Q 47 -42 40 -33 Q 37 -38 33 -34 Q 31 -41 26 -38 Q 25 -46 19 -46 Q 22 -56 20 -66 Z', light, { stroke: 'none' });
    s += path('M -14 -31 Q 6 -33 24 -29 Q 10 -27 -14 -31 Z', light, { stroke: 'none' }) + lg.near;
    s += g(path('M -10 -12 C -14 -2 -10 12 6 12 L 26 9 Q 30 5 25 1 L 8 -4 Q 4 -14 -10 -12 Z', c, { stroke: 'none' }) +
      circ(27, 2, 2.8, C.ink, { stroke: 'none' }) + path('M 6 10 Q 18 11 25 8', 'none', { sw: 1.5 }) +
      path('M -8 -10 Q -18 -2 -12 13 Q -4 8 -1 -7 Z', ear, { stroke: 'none' }) +
      eye(3, -5, 3.4, { ...o, color: c }) + (o.mouth ? path('M 13 9 Q 18 17 22 9 Z', '#e87888', { stroke: 'none' }) : ''), `translate(36 ${-72 + (o.headBob ?? 0)})`);
    return s;
  },
  cat(o) {
    const c = o.color ?? '#8a8a8a', light = o.spots ?? L.shade(c, 0.25), tail = Math.sin((o.t ?? 0) * 3) * 10;
    let s = path(`M -30 -30 Q -58 -40 ${-54 + tail} -82`, 'none', { stroke: c, sw: 5 });
    const lg = legs([-15, -23, 14, 22], -32, -25, c, { ...o, paw: true, legLine: 0 }, 4.6);
    s += lg.far + path('M -32 -35 C -32 -47 -10 -49 18 -47 C 32 -46 34 -34 28 -25 C 16 -20 -4 -23 -18 -22 C -28 -22 -32 -27 -32 -35 Z', c, { stroke: 'none' });
    s += path('M 20 -46 Q 30 -50 36 -42 Q 34 -32 27 -28 Q 21 -34 20 -46 Z', light, { stroke: 'none' }) + lg.near;
    return s + g(ell(0, 0, 12, 11, c, { stroke: 'none' }) + path('M -9 -6 L -8 -20 L -1 -10 Z M 3 -10 L 10 -20 L 11 -6 Z', c, { stroke: 'none' }) + eye(-4, -2, 3.4, { ...o, color: c }) + eye(6, -2, 3.4, { ...o, color: c }) + path('M 0 4 l 2 2.2 l 2 -2.2 Z', '#e8a0a0', { stroke: 'none' }) + line(5, 7, 18, 5, { sw: 0.9, op: 0.6 }) + line(5, 9, 18, 11, { sw: 0.9, op: 0.6 }) + (o.mouth ? ell(2, 10, 2.4, 2.4, C.mouth, { sw: 1 }) : ''), `translate(32 ${-49 + (o.headBob ?? 0)})`);
  },
  hen(o) { return bird(o, { c: '#b5652e', rx: 24, ry: 15, legH: 13, tail: 'short', crest: 'comb' }); },
  duck(o) { return bird(o, { c: '#f4f1e6', rx: 26, ry: 14, legH: 12, beak: 'flat' }); },
  crow(o) { return bird(o, { c: '#26262c', sp: '#16161a', rx: 20, ry: 12, legH: 10, legCol: '#222', beakCol: '#3a3a40' }); },
  buffalo(o) { return SPECIES.cow({ ...o, color: o.color ?? '#3d3a3a', spots: o.spots ?? '#2c2a2a' }); },
  horse(o) {
    const c = o.color ?? '#8a5a35', m = o.spots ?? '#3a2618', tw = Math.sin((o.t ?? 0) * 4.5 + (o.seed ?? 0)) * 9;
    const lg = legs([-38, -50, 34, 47], -78, -61, c, { ...o, hoof: '#28221e' }, 7.5);
    let s = lg.far + path('M -70 -84 C -72 -130 -30 -136 10 -132 C 50 -134 70 -120 70 -90 C 70 -62 50 -56 0 -56 C -50 -56 -68 -62 -70 -84 Z', c, { sw: 1.6 }) + lg.near + path(`M -70 -110 Q ${(-96 + tw * 0.5).toFixed(1)} -96 ${(-90 + tw).toFixed(1)} -60`, 'none', { stroke: m, sw: 9 });
    // neck flows out of the shoulder (no outline at its base), mane on the crest, long tapered head
    const hb = o.headBob ?? 0;
    s += path(`M 22 -126 Q 46 -136 54 ${-176 + hb} L 88 ${-158 + hb} Q 76 -124 66 -92 Z`, c, { stroke: 'none' }) +
      path(`M 18 -131.5 Q 46 -138 54 ${-176 + hb} M 84 ${-150 + hb} Q 76 -124 68.5 -100`, 'none', { sw: 1.6 }) +
      path(`M 24 -134 Q 34 -164 54 ${-186 + hb} L 66 ${-184 + hb} Q 56 -156 46 -138 Q 36 -130 24 -134 Z`, m, { stroke: 'none' });
    return s + g(path('M -14 -24 L -10 -42 L -2 -27 Z', c, { sw: 1.5 }) + path('M -18 -10 C -18 -28 2 -32 14 -20 L 44 10 C 52 20 46 30 36 28 C 24 27 16 20 8 20 C -8 20 -18 8 -18 -10 Z', c, { sw: 1.6 }) +
      path('M -16 -22 Q -2 -38 12 -22 Q 4 -20 0 -8 Q -4 -20 -16 -22 Z', m, { stroke: 'none' }) + path('M 34 4 L 44 10 C 52 20 46 30 36 28 Q 30 27 26 25 Q 36 18 34 4 Z', L.shade(c, 0.2), { stroke: 'none', op: 0.8 }) +
      eye(10, -7, 4.5, { ...o, color: c }) + ell(43, 17, 1.8, 2.4, C.ink, { stroke: 'none' }) + (o.mouth ? path('M 28 22 Q 38 32 44 25 Z', C.mouth, { sw: 1.2 }) : path('M 30 23 Q 37 25 43 24', 'none', { sw: 1.3 })), `translate(72 ${(-164 + hb).toFixed(1)})`);
  },

  // ---- 1. Domestic, Farm & Livestock (10)
  ox: (o) => quad(o, { c: '#b87644', rx: 56, ry: 27, leg: 44, lw: 9, horns: 'curved', noseRing: true, tail: 'tuft' }),
  calf: (o) => quad(o, { c: '#f2eadc', sp: '#7a4d2f', mark: 'spots', rx: 32, ry: 16, leg: 26, lw: 5, earType: 'flop', tail: 'tuft' }),
  sheep: (o) => quad(o, { c: '#f7f4eb', sp: '#eae4d2', mark: 'fleece', rx: 38, ry: 21, leg: 28, lw: 5, tail: 'bob', hr: 15, hry: 12 }),
  lamb: (o) => quad(o, { c: '#fbf9f2', sp: '#dfd9c8', mark: 'fleece', rx: 28, ry: 16, leg: 22, lw: 4, tail: 'bob', hr: 13 }),
  donkey: (o) => quad(o, { c: '#92969c', sp: '#4c4f54', rx: 44, ry: 20, leg: 40, lw: 6, earH: 20, earW: 5, neckH: 22, tail: 'tuft' }),
  mule: (o) => quad(o, { c: '#866042', sp: '#4a3220', rx: 46, ry: 21, leg: 42, lw: 6, earH: 18, earW: 5, neckH: 24, tail: 'tuft' }),
  pony: (o) => quad(o, { hoof: true, c: '#c48f56', sp: '#5a361a', rx: 38, ry: 19, leg: 30, lw: 6, neckH: 18, mane: false, tail: 'bushy' }),
  rooster: (o) => bird(o, { c: '#c94c2c', sp: '#264a52', rx: 25, ry: 15, legH: 16, tail: 'sickle', crest: 'comb' }),
  chick: (o) => bird(o, { c: '#f7d858', sp: '#e6ba38', rx: 14, ry: 11, legH: 8, hr: 10 }),
  turkey: (o) => bird(o, { c: '#5a4434', sp: '#965e3c', rx: 30, ry: 20, legH: 18, tail: 'fan', crest: 'comb', headCol: '#d67878' }),

  // ---- 2. Big Cats & Predators (12)
  lion: (o) => quad(o, { c: '#dba44c', sp: '#7a441e', rx: 52, ry: 22, leg: 42, lw: 8, mane: true, earType: 'round', tail: 'tuft', hr: 20, wagAmp: 8 }),
  lioness: (o) => quad(o, { c: '#dfb062', sp: '#8a5c30', rx: 50, ry: 21, leg: 40, lw: 7, earType: 'round', tail: 'tuft', hr: 18 }),
  tiger: (o) => quad(o, { c: '#ea8630', sp: '#1e1b18', mark: 'stripes', rx: 52, ry: 22, leg: 40, lw: 8, earType: 'round', tail: 'long', hr: 20, snout: true }),
  white_tiger: (o) => quad(o, { c: '#f4f0e8', sp: '#3b3c42', mark: 'stripes', rx: 52, ry: 22, leg: 40, lw: 8, earType: 'round', tail: 'long', hr: 20, snout: true }),
  leopard: (o) => quad(o, { c: '#e3b24e', sp: '#3c2a1a', mark: 'rosettes', rx: 48, ry: 19, leg: 38, lw: 7, earType: 'round', tail: 'long', hr: 18 }),
  cheetah: (o) => quad(o, { c: '#ecc264', sp: '#2b2218', mark: 'spots', rx: 48, ry: 16, leg: 44, lw: 6, earType: 'round', tail: 'long', hr: 17 }),
  jaguar: (o) => quad(o, { c: '#d89b42', sp: '#2b1e14', mark: 'rosettes', rx: 50, ry: 21, leg: 36, lw: 8, earType: 'round', tail: 'long', hr: 19 }),
  panther: (o) => quad(o, { c: '#23242b', sp: '#101014', rx: 50, ry: 19, leg: 38, lw: 7, earType: 'round', tail: 'long', hr: 18 }),
  lynx: (o) => quad(o, { c: '#b89674', sp: '#5e4a38', mark: 'spots', rx: 36, ry: 16, leg: 32, lw: 6, earH: 15, tail: 'bob', whiskers: true }),
  wolf: (o) => quad(o, { c: '#7a808a', sp: '#40454c', belly: '#d8dce0', rx: 46, ry: 18, leg: 40, lw: 7, snout: true, tail: 'bushy', wagSpd: 4 }),
  fox: (o) => quad(o, { c: '#d95e2b', sp: '#ffffff', belly: '#f4ead8', rx: 36, ry: 15, leg: 30, lw: 5, snout: true, tail: 'bushy', wagSpd: 7 }),
  jackal: (o) => quad(o, { c: '#b88446', sp: '#523b20', belly: '#e2ccaa', rx: 38, ry: 16, leg: 34, lw: 5.5, snout: true, tail: 'bushy' }),

  // ---- 3. Wild Herbivores, Jungle & Safari Giants (16)
  elephant: (o) => quad(o, { c: '#869099', rx: 64, ry: 36, leg: 52, lw: 14, bigEars: true, trunk: true, tusks: true, hr: 28, hry: 24, neckH: 4, hx: 58, hy: -102, tail: 'long' }),
  baby_elephant: (o) => quad(o, { c: '#9aa4ad', rx: 42, ry: 24, leg: 32, lw: 10, bigEars: true, trunk: true, hr: 22, hry: 19, neckH: 2, hx: 40, hy: -68, tail: 'long' }),
  giraffe: (o) => quad(o, { c: '#ecc060', sp: '#8f4f28', mark: 'spots', rx: 44, ry: 22, leg: 74, lw: 7, neckH: 82, hr: 16, hry: 12, snout: true, tail: 'tuft' }),
  zebra: (o) => quad(o, { c: '#f5f4f0', sp: '#1e1d22', mark: 'stripes', rx: 48, ry: 22, leg: 44, lw: 7, neckH: 26, snout: true, tail: 'tuft' }),
  deer: (o) => quad(o, { c: '#c47a3c', sp: '#f6ebd2', mark: 'spots', rx: 42, ry: 18, leg: 46, lw: 5, neckH: 26, antlers: true, horns: 'antlers', tail: 'bob', hr: 15 }),
  stag: (o) => quad(o, { c: '#8f4f28', rx: 50, ry: 22, leg: 52, lw: 6, neckH: 30, horns: 'antlers', tail: 'bob', hr: 17 }),
  fawn: (o) => quad(o, { c: '#d89054', sp: '#f8efdc', mark: 'spots', rx: 28, ry: 13, leg: 30, lw: 4, neckH: 18, tail: 'bob', hr: 13 }),
  camel: (o) => quad(o, { c: '#d8ae6e', rx: 52, ry: 24, leg: 56, lw: 7, hump: true, neckH: 44, snout: true, earType: 'round', tail: 'tuft' }),
  rhino: (o) => quad(o, { c: '#7a7e86', rx: 60, ry: 30, leg: 38, lw: 13, horns: 'rhino', hr: 24, neckH: 6, hy: -74, earType: 'round', tail: 'long' }),
  hippo: (o) => quad(o, { c: '#7e6c78', rx: 58, ry: 30, leg: 28, lw: 13, snout: true, snoutW: 20, snoutH: 14, hr: 24, neckH: 4, hy: -64, earType: 'round', tail: 'bob' }),
  panda: (o) => quad(o, { c: '#f6f5f0', sp: '#1d1d22', belly: '#1d1d22', rx: 46, ry: 25, leg: 30, lw: 10, mask: 'panda', tail: 'bob', hr: 22, hry: 20 }),
  bear: (o) => quad(o, { c: '#6e4528', rx: 52, ry: 27, leg: 36, lw: 11, earType: 'round', snout: true, tail: 'bob', hr: 22 }),
  polar_bear: (o) => quad(o, { c: '#f2f5f7', rx: 54, ry: 27, leg: 38, lw: 11, earType: 'round', snout: true, tail: 'bob', hr: 22 }),
  kangaroo: (o) => quad(o, { c: '#c67d42', belly: '#ebd2b0', rx: 32, ry: 22, leg: 40, lw: 7, legs: [-18, -8, 10, 18], neckH: 22, earH: 18, hop: true, hopAmp: 22, tail: 'long' }),
  koala: (o) => quad(o, { c: '#969da4', belly: '#e6eaee', rx: 28, ry: 18, leg: 22, lw: 7, earType: 'round', earH: 15, hr: 19, tail: 'none' }),
  antelope: (o) => quad(o, { c: '#c88d4e', belly: '#f6f2e8', rx: 40, ry: 17, leg: 46, lw: 4.5, neckH: 24, horns: 'spiral', tail: 'bob', hr: 14 }),

  // ---- 4. Small Mammals, Primates & Woodland (16)
  monkey: (o) => quad(o, { c: '#8f5f3a', mask: 'face', rx: 28, ry: 16, leg: 26, lw: 5, earType: 'round', tail: 'curly', wagAmp: 14, hr: 16 }),
  gorilla: (o) => quad(o, { c: '#2e2c30', sp: '#90949c', belly: '#48454c', rx: 46, ry: 28, leg: 34, lw: 12, mask: 'face', earType: 'round', tail: 'none', hr: 24, neckH: 6 }),
  chimpanzee: (o) => quad(o, { c: '#3c322c', mask: 'face', rx: 32, ry: 19, leg: 28, lw: 7, earType: 'round', earH: 14, tail: 'none', hr: 18 }),
  rabbit: (o) => quad(o, { c: '#f2efe8', rx: 24, ry: 14, leg: 14, lw: 5, earH: 20, earW: 5, backEar: true, tail: 'cotton', hop: true, hopAmp: 15, hr: 14, whiskers: true }),
  squirrel: (o) => quad(o, { c: '#a66232', belly: '#e8d4b8', rx: 20, ry: 11, leg: 12, lw: 4, tail: 'bushy', wagAmp: 10, hr: 12, whiskers: true }),
  mouse: (o) => quad(o, { c: '#c8c6c2', rx: 16, ry: 9, leg: 7, lw: 3, earType: 'round', earH: 11, tail: 'thin', hr: 10, whiskers: true }),
  rat: (o) => quad(o, { c: '#7a726a', rx: 22, ry: 11, leg: 10, lw: 3.5, earType: 'round', earH: 9, tail: 'thin', hr: 12, whiskers: true }),
  hamster: (o) => quad(o, { c: '#e6a858', belly: '#fbf6ec', rx: 18, ry: 13, leg: 7, lw: 3.5, earType: 'round', tail: 'none', hr: 13, whiskers: true }),
  hedgehog: (o) => quad(o, { c: '#8a6e54', sp: '#3e2c20', mark: 'quills', rx: 24, ry: 15, leg: 9, lw: 4, snout: true, snoutW: 8, tail: 'none', hr: 13 }),
  porcupine: (o) => quad(o, { c: '#5c4c40', sp: '#e8e2d0', mark: 'quills', rx: 32, ry: 19, leg: 16, lw: 6, tail: 'none', hr: 15 }),
  pig: (o) => quad(o, { hoof: true, c: '#f2a6ac', rx: 40, ry: 22, leg: 20, lw: 6, snout: true, snoutCol: '#e47a86', tail: 'curly', hr: 18 }),
  boar: (o) => quad(o, { c: '#5a4232', sp: '#2a1d14', mark: 'quills', rx: 44, ry: 22, leg: 24, lw: 7, snout: true, tusks: true, tail: 'curly', hr: 19 }),
  hyena: (o) => quad(o, { c: '#b89464', sp: '#3d2a1c', mark: 'spots', rx: 44, ry: 20, leg: 38, lw: 6.5, snout: true, earType: 'round', tail: 'bushy' }),
  otter: (o) => quad(o, { c: '#6e4a32', belly: '#cbb092', rx: 38, ry: 13, leg: 16, lw: 6, earType: 'round', tail: 'long', hr: 15, whiskers: true }),
  raccoon: (o) => quad(o, { c: '#868a90', sp: '#222024', mask: 'bandit', rx: 30, ry: 16, leg: 20, lw: 5, tail: 'ringed', hr: 15 }),
  sloth: (o) => quad(o, { c: '#8c7862', mask: 'bandit', rx: 30, ry: 18, leg: 26, lw: 7, tail: 'none', hr: 16 }),

  // ---- 5. Birds (22)
  magpie: (o) => bird(o, { c: '#1f2228', sp: '#ffffff', wing: '#f4f6f8', breast: '#ffffff', rx: 19, ry: 12, legH: 12, tailLen: 26 }),
  kingfisher: (o) => bird(o, { c: '#1888c4', sp: '#105882', breast: '#e87828', rx: 18, ry: 11, legH: 9, beak: 'dagger', beakCol: '#24201c' }),
  myna: (o) => bird(o, { c: '#7a4f30', headCol: '#222024', wing: '#4a2e1a', rx: 19, ry: 12, legH: 12, beakCol: '#f2c94c' }),
  bulbul: (o) => bird(o, { c: '#5c4a3e', sp: '#2a221d', crest: 'tuft', crestCol: '#1f1a18', breast: '#d0342c', rx: 18, ry: 11, legH: 11 }),
  pigeon: (o) => bird(o, { c: '#8e9aa6', sp: '#5e6b78', headCol: '#6e7e8c', rx: 21, ry: 13, legH: 11, legCol: '#c95e68' }),
  dove: (o) => bird(o, { c: '#f4eee2', sp: '#d8cfb8', rx: 20, ry: 12, legH: 10, legCol: '#c9686e' }),
  sparrow: (o) => bird(o, { c: '#a07248', sp: '#6a4626', breast: '#e8dcc8', rx: 15, ry: 10, legH: 9, hr: 9 }),
  parrot: (o) => bird(o, { c: '#38a648', sp: '#267834', rx: 21, ry: 13, legH: 11, beak: 'hook', beakCol: '#e03e32', tailLen: 28 }),
  macaw: (o) => bird(o, { c: '#d83232', wing: '#2668b8', sp: '#f2c94c', rx: 24, ry: 14, legH: 13, beak: 'hook', beakCol: '#f4eee0', tailLen: 38 }),
  owl: (o) => bird(o, { c: '#8c6642', sp: '#5a3e24', rx: 20, ry: 18, legH: 10, hr: 15, crest: 'tuft', owlFace: true, beakCol: '#d9a43a' }),
  eagle: (o) => bird(o, { c: '#5c3c24', headCol: '#f6f2e8', sp: '#3a2414', rx: 28, ry: 17, legH: 18, beak: 'hook', beakCol: '#f2c230', hr: 14 }),
  hawk: (o) => bird(o, { c: '#7a5234', breast: '#e8dcc8', sp: '#4a2e1c', rx: 24, ry: 15, legH: 16, beak: 'hook', beakCol: '#d8a630', hr: 12 }),
  vulture: (o) => bird(o, { c: '#3a3430', sp: '#221e1c', rx: 30, ry: 19, legH: 18, baldNeck: true, neckH: 16, beak: 'hook', beakCol: '#8a8278' }),
  peacock: (o) => bird(o, { c: '#1a6b9e', sp: '#268858', rx: 24, ry: 15, legH: 20, neckH: 28, neckCol: '#1a6b9e', headCol: '#1a6b9e', crest: 'crown', tail: 'fan', peacockEyes: true }),
  flamingo: (o) => bird(o, { c: '#f2829e', sp: '#d85c7e', rx: 22, ry: 14, legH: 46, legCol: '#e07290', neckH: 38, beak: 'hook', beakCol: '#242024' }),
  swan: (o) => bird(o, { c: '#fbfaf6', sp: '#eae6dc', rx: 28, ry: 16, legH: 10, neckH: 34, beak: 'flat', beakCol: '#e87828' }),
  goose: (o) => bird(o, { c: '#c4c8ce', sp: '#8a909a', breast: '#f4f6f8', rx: 26, ry: 15, legH: 16, neckH: 22, beak: 'flat', beakCol: '#e87828' }),
  crane: (o) => bird(o, { c: '#f4f4f0', sp: '#383a40', rx: 24, ry: 14, legH: 48, legCol: '#2e2a28', neckH: 36, crest: 'comb', beak: 'dagger', beakCol: '#585c60' }),
  heron: (o) => bird(o, { c: '#f6f8fa', sp: '#dce4ea', rx: 22, ry: 13, legH: 44, legCol: '#3c403a', neckH: 32, crest: 'tuft', beak: 'dagger', beakCol: '#e8a832' }),
  penguin,
  ostrich: (o) => bird(o, { c: '#2c2826', sp: '#f2efe6', rx: 32, ry: 22, legH: 62, legW: 5, legCol: '#dfb09a', neckH: 54, neckCol: '#dfb09a', headCol: '#dfb09a', hr: 11 }),
  woodpecker: (o) => bird(o, { c: '#26282e', breast: '#f4f2ec', wing: '#4a4e58', rx: 19, ry: 11, legH: 10, crest: 'comb', beak: 'dagger', beakCol: '#707880' }),

  // ---- 6. Reptiles, Amphibians & Night Flyers (12)
  cuckoo: (o) => bird(o, { c: '#1c1e26', sp: '#0f1014', rx: 20, ry: 11, legH: 11, tailLen: 26, beakCol: '#5a5e66' }),
  bat: (o) => flyer(o, { c: '#3a343c', bat: true }),
  frog: (o) => reptile(o, { c: '#54a846', frog: true }),
  toad: (o) => reptile(o, { c: '#866e4a', frog: true }),
  cobra: (o) => reptile(o, { c: '#484038', sp: '#867252', snake: true, cobra: true, thick: 10 }),
  python: (o) => reptile(o, { c: '#9e7a48', sp: '#4a321a', snake: true, thick: 13 }),
  snake: (o) => reptile(o, { c: '#5a8e46', sp: '#365828', snake: true, thick: 8 }),
  crocodile: (o) => reptile(o, { c: '#4c7642', jaw: true }),
  turtle: (o) => reptile(o, { c: '#5c8c58', sp: '#486a3c', shell: true }),
  tortoise: (o) => reptile(o, { c: '#8a6c48', sp: '#5e442a', shell: true }),
  lizard: (o) => reptile(o, { c: '#66a24c' }),
  chameleon: (o) => reptile(o, { c: '#48b878', chameleon: true }),

  // ---- 7. Marine, Aquatic & Pollinators (12)
  hilsa: (o) => aquatic(o, { c: '#b8c8d4', sp: '#7a90a2', belly: '#f2f6f8', rx: 38, ry: 16, dorsal: true }),
  goldfish: (o) => aquatic(o, { c: '#f07828', sp: '#ffa640', belly: '#ffe0a8', rx: 26, ry: 14, dorsal: true }),
  shark: (o) => aquatic(o, { c: '#6e7e8c', sp: '#4c5a66', belly: '#eef2f4', rx: 52, ry: 18, dorsal: true }),
  dolphin: (o) => aquatic(o, { c: '#628aa6', sp: '#426a86', belly: '#e4eef4', rx: 46, ry: 16, dorsal: true }),
  whale: (o) => aquatic(o, { c: '#365678', sp: '#243c56', belly: '#c8dce8', rx: 64, ry: 26, spout: true }),
  octopus: (o) => aquatic(o, { c: '#d85c72', octo: true }),
  crab: (o) => aquatic(o, { c: '#d64234', crab: true }),
  seal: (o) => aquatic(o, { c: '#8c949c', sp: '#5e666e', rx: 42, ry: 16 }),
  bee: (o) => flyer(o, { c: '#f2c230', sp: '#1f1d1a', stripes: true, wingCol: '#e8f6ff' }),
  butterfly: (o) => flyer(o, { c: '#e87838', sp: '#f2c248', butterfly: true, wingCol: '#f05a38' }),
  dragonfly: (o) => flyer(o, { c: '#26a89c', sp: '#7ad8f4', long: true, wingCol: '#dff4ff' }),
  hummingbird: (o) => bird(o, { c: '#22a668', breast: '#e84878', rx: 14, ry: 9, legH: 4, fly: true, beak: 'needle' }),
  mosquito: (o) => flyer(o, { c: '#6e5c52', mosquito: true, wingCol: '#eef6fa' }),
  fly: (o) => flyer(o, { c: '#2e343c', sp: '#4c5664', fly: true, wingCol: '#e6f0f8' }),
  cockroach: (o) => crawler(o, { c: '#7a3b1e', sp: '#a0542c' }),
  ant: (o) => crawler(o, { c: '#8c2a1c', ant: true }),
  spider: (o) => crawler(o, { c: '#28262b', spider: true }),
};

// half-width of the ground shadow, so a cat does not stand on a cow's shadow
let _shadow = 0;
const SHADOW = { cow: 62, buffalo: 62, horse: 64, goat: 36, dog: 44, cat: 33 };

/** draw an animal. o.species required. Feet at (0,0) facing right. */
function animal(o) {
  const f = SPECIES[o.species] || SPECIES.goat;
  const blink = o.t !== undefined && !o.noBlink ? ((o.t + (o.seed ?? 0) * 1.3) % 3.8) < 0.14 : false;
  _shadow = SHADOW[o.species] ?? 44;
  const body = f({ ...o, blink, headBob: o.headBob ?? (o.t !== undefined ? Math.sin(o.t * 1.8 + (o.seed ?? 0)) * 1.5 : 0) });
  return g(ell(0, 0, _shadow, Math.max(2.5, _shadow * 0.1), 'rgba(60,40,20,0.16)', { stroke: 'none' }) + body, `scale(${o.flip ?? 1} 1)`);
}
module.exports = { animal, SPECIES: Object.keys(SPECIES) };
