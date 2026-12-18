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

/** wrap one drawn figure so it stands in the light. x = its place in the scene, d = edge width in scene units */
function wrap(inner, L, x, d, uid) {
  if (!L) return inner;
  const key = { ...L.key };
  let warm = null, side = key.side, shade = key.shade, sh = key.sh, hlC = key.col, hl = key.hl;
  let best = 0;                                                                                          // the nearest lamp lights the figure from its side, in its colour
  for (const l of L.lamps) { const g = Math.max(0, 1 - Math.abs(l.x - x) / (l.r * 1.05)) * Math.min(1, l.op + 0.15); if (g > best) { best = g; warm = l; } }
  if (warm && best > 0.08) {
    const k = Math.min(1, best * 1.3);
    side = Math.abs(warm.x - x) < 40 ? side : Math.sign(warm.x - x);
    hlC = warm.col; hl = Math.max(hl, 0.4 * k); sh = Math.min(0.5, sh + 0.12 * k);
    shade = mix(shade, '#1a0c08', 0.4 * k);
  } else warm = null;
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
  let warm = null, best = 0;
  for (const l of L.lamps) { const g = Math.max(0, 1 - Math.abs(l.x - x) / (l.r * 1.05)) * Math.min(1, l.op + 0.15); if (g > best) { best = g; warm = l; } }
  if (!warm || best <= 0.12) return base;
  const k = Math.min(1, best * 1.2), dir = Math.abs(warm.x - x) < 25 ? 0 : -Math.sign(warm.x - x);
  return { dx: base.dx + dir * 14 * k, sc: base.sc + 0.08 * k, op: Math.min(0.32, base.op + 0.08 * k) };
}

module.exports = { lamp, reset, lampsNow, sceneLight, wrap, groundShadow, TIMES };
