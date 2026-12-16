// =====================================================================================
//  VEHICLES that people ride: cycle, rickshaw, boat. Figure units, facing right, origin = the
//  driver's x on the ground. Each one is drawn in two halves with the riders between them.
//  vehicle(name, { q, t, empty }) -> { back, front }      q = turns of the pedals / strokes of the oar
// =====================================================================================
const L = require('./lib'), M = require('./motion');
const { path, circ, ell, line, rect, g, C } = L;
const INK = C.ink, f = (n) => Math.round(n * 10) / 10;

const wheel = (x, y, rad, a) => {
  let s = circ(x, y, rad, 'none', { stroke: '#2a2522', sw: 5 }) + circ(x, y, rad - 4, 'none', { stroke: '#b9bcc0', sw: 1.6 });
  for (let i = 0; i < 6; i++) { const t = a + i * Math.PI / 6; s += line(x - Math.cos(t) * (rad - 4), y - Math.sin(t) * (rad - 4), x + Math.cos(t) * (rad - 4), y + Math.sin(t) * (rad - 4), { stroke: '#8f9396', sw: 0.9, op: 0.8 }); }
  return s + circ(x, y, 4.5, '#5a5f64', { sw: 1.4 });
};
const tube = (d, col, w = 4) => path(d, 'none', { stroke: INK, sw: w + 2.4 }) + path(d, 'none', { stroke: col, sw: w });
const crank = (x, y, a, near) => { const px = x + Math.cos(a) * 12, py = y + Math.sin(a) * 12; return line(x, y, px, py, { stroke: '#5a5f64', sw: 3.4 }) + rect(px - 6, py - 2, 12, 4, near ? '#2a2522' : '#4a4440', { sw: 1.2, rx: 1.5 }); };

function cycle({ q = 0 }) {
  const roll = q / 0.62 * 2 * Math.PI, a = q * 2 * Math.PI, red = '#b5392e';
  return {
    back: wheel(-50, -34, 34, roll) + wheel(56, -34, 34, roll) + crank(2, -35, a + Math.PI) +
      tube('M -50 -34 L 2 -35 L -19 -80 Z M 2 -35 L 34 -84 L -16 -76', red) + tube('M 56 -34 L 36 -90 L 34 -106', '#8f9396', 3.4) + tube('M 26 -112 Q 36 -116 44 -108', '#3a3a3a', 3) +
      path('M -34 -86 Q -20 -92 -4 -85 Q -10 -79 -22 -79 Z', '#2a2522', { sw: 2 }) + path('M -84 -36 A 36 36 0 0 1 -44 -71', 'none', { stroke: '#6a6f74', sw: 3 }) + rect(-74, -78, 34, 4, '#6a6f74', { sw: 1.6 }),
    front: circ(2, -35, 8, 'none', { stroke: '#8f9396', sw: 2.6 }) + crank(2, -35, a, true),
  };
}

function rickshaw({ q = 0, t = 0 }) {
  const roll = q / 0.62 * 2 * Math.PI, a = q * 2 * Math.PI, red = '#b5392e', blue = '#2f6b8a';
  const hood = 'M -160 -86 C -182 -170 -182 -268 -150 -300 C -128 -318 -76 -314 -50 -290 L -58 -274 C -76 -262 -88 -240 -92 -206 L -126 -120 Z';
  let back = wheel(-104, -37, 36, roll) + wheel(80, -34, 34, roll) + crank(8, -35, a + Math.PI);
  back += tube('M -104 -37 L 8 -35 L -13 -80 Z M 8 -35 L 44 -86 L -10 -76', red) + tube('M 80 -34 L 48 -92 L 44 -108', '#8f9396', 3.6) + tube('M 34 -114 Q 46 -118 52 -110', '#3a3a3a', 3) + path('M -28 -84 Q -14 -90 2 -83 Q -4 -77 -16 -77 Z', '#2a2522', { sw: 2 });
  back += path(hood, blue, { sw: 2.8 });                                                                     // folded hood with its ribs
  back += path('M -160 -140 Q -120 -150 -104 -172 M -170 -196 Q -120 -204 -93 -212 M -168 -250 Q -120 -262 -78 -256', 'none', { stroke: '#e9c24c', sw: 2.6 }) + path('M -152 -100 C -170 -176 -168 -254 -142 -288', 'none', { stroke: L.shade(blue, -0.35), sw: 2, op: 0.7 });
  back += rect(-152, -96, 92, 16, '#c9352b', { sw: 2.4, rx: 5 }) + path('M -152 -92 L -158 -150 Q -154 -158 -146 -152 L -138 -94 Z', '#c9352b', { sw: 2.2 });              // seat and back rest
  back += path('M -76 -80 L -52 -40 L -34 -32', 'none', { stroke: '#5a3a26', sw: 5 }) + rect(-76, -36, 48, 6, '#7b4d2f', { sw: 2, rx: 2 });                                   // foot board
  let front = path('M -158 -84 L -70 -84 Q -66 -58 -84 -50 L -146 -50 Q -160 -60 -158 -84 Z', '#2f7a4a', { sw: 2.6 });
  front += path('M -152 -78 L -76 -78 M -146 -56 L -86 -56', 'none', { stroke: '#f3d36a', sw: 2 });                                                                             // painted side panel
  for (const x of [-136, -114, -92]) front += [0, 72, 144, 216, 288].map(d => circ(x + Math.cos(d * Math.PI / 180) * 4.4, -67 + Math.sin(d * Math.PI / 180) * 4.4, 2.9, x === -114 ? '#ef6f8f' : '#f4efe3', { stroke: 'none' })).join('') + circ(x, -67, 2.4, '#e9a13a', { stroke: 'none' });
  front += path('M -150 -300 C -128 -319 -76 -315 -50 -290 L -54 -280 C -80 -300 -124 -304 -146 -290 Z', L.shade(blue, 0.14), { sw: 2.4 });
  for (let i = 0; i < 6; i++) { const x = -142 + i * 16, sw = Math.sin(t * 6 + i) * 1.5 + (q % 1) * 0.2; front += line(x, -292 - Math.sin(i / 5 * Math.PI) * 8, x + sw, -280 - Math.sin(i / 5 * Math.PI) * 8, { stroke: i % 2 ? '#e9c24c' : '#ef6f8f', sw: 2.6 }); }
  front += wheel(-104, -37, 36, roll) + path('M -144 -46 A 42 42 0 0 1 -64 -50', 'none', { stroke: '#c9352b', sw: 4 }) + circ(8, -35, 8, 'none', { stroke: '#8f9396', sw: 2.6 }) + crank(8, -35, a, true);
  return { back, front };
}

function boat({ q = 0, t = 0, empty, still }) {
  const bob = Math.sin(t * 1.7) * 2, k = still ? 0 : 1, a = q * 2 * Math.PI, w = Math.sin(a) * k, wood = '#7b4d2f';
  const top = (x) => -34 - 26 * Math.pow(Math.abs((x - 105) / 215), 2.6);
  const rim = [...Array(13)].map((_, i) => { const x = -110 + i * 36; return `${x} ${f(top(x))}`; });
  let back = ell(105, 8, 225, 13, '#16323f', { stroke: 'none', op: 0.24 }) + path(`M ${rim.join(' L ')} L 280 -18 L -70 -18 Z`, L.shade(wood, -0.35), { sw: 2.4 });
  for (let i = 0; i < 4; i++) back += line(-30 + i * 78, -38, -26 + i * 78, -20, { stroke: '#4a2d1a', sw: 4 });
  if (empty) back += path('M 88 -36 C 92 -112 206 -112 210 -36 Z', '#b08d52', { sw: 2.6 }) + path('M 108 -38 C 112 -96 186 -96 190 -38 M 96 -62 L 202 -62 M 106 -82 L 192 -82', 'none', { stroke: '#7a5a2c', sw: 1.8 });
  let front = '';
  { // the pole goes through both hands down into the water
    const h1 = [46 + 17 * w, -144 + 9 * Math.cos(a) * 1], h2 = [38 + 15 * w, -112 + 9 * Math.cos(a) * 1], dx = (h2[0] - h1[0]) / (h2[1] - h1[1]), at = (y) => h1[0] + dx * (y - h1[1]);
    if (!still) front += path(`M ${f(at(-230))} -230 L ${f(at(6))} 6`, 'none', { stroke: INK, sw: 7 }) + path(`M ${f(at(-230))} -230 L ${f(at(6))} 6`, 'none', { stroke: '#b98a4a', sw: 4.4 }) + ell(at(6), 8, 14 + 4 * Math.cos(a), 3.4, 'none', { stroke: '#dff0f8', sw: 2.2, op: 0.8 });
  }
  front += path(`M ${rim.join(' L ')} Q 296 -12 250 4 Q 105 22 -40 4 Q -86 -12 -110 ${f(top(-110))} Z`, wood, { sw: 3 });
  front += path('M -92 -34 Q 105 -4 302 -34 M -70 -16 Q 105 10 280 -16', 'none', { stroke: '#4a2d1a', sw: 2, op: 0.6 }) + path(`M ${rim.join(' L ')}`, 'none', { stroke: '#a8723f', sw: 3.4 });
  front += path('M 284 -42 q 8 -4 12 -10 M 290 -30 q 8 -2 12 -8', 'none', { stroke: '#f3d36a', sw: 2.4 });
  for (let i = 0; i < 3; i++) { const x = (i * 130 + t * 26 * -1) % 390, X = (x + 390) % 390 - 90; front += path(`M ${f(X)} 12 q 12 -5 24 0 q 12 5 24 0`, 'none', { stroke: '#dff0f8', sw: 2.2, op: 0.65 }); }
  return { back: g(back, `translate(0 ${f(bob)})`), front: g(front, `translate(0 ${f(bob)})`) };
}
const ART = { cycle, rickshaw, boat };
module.exports = { vehicle: (name, o) => L.withLW(0.72, () => (ART[name] ?? cycle)(o)), NAMES: Object.keys(ART), VEH: M.VEH };
