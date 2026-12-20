// ============================================================================
//  42 Dynamic Scene-Prop Animations (Flat-2D #2b211b vector style)
//  Usable directly in envs.js scenes OR via beat stageFx / do: ["prop:<name>"]
// ============================================================================
const L = require('./lib');
const { C, path, circ, ell, rect, line, g, text, softGlow } = L;

const DYN = {
  // 1-8: Home, Kitchen & Indoor Life
  candle_flicker: (x, y, s = 1, T = 0) => {
    const fl = 0.85 + 0.15 * Math.sin(T * 14) * Math.cos(T * 7);
    const sway = Math.sin(T * 9) * 2.5;
    return g(
      softGlow(0, -48, 86 * fl, '#ffaa44', 0.62, { core: '#fff6c2', mid: '#e06018' }) +
      rect(-12, -8, 24, 10, '#c89b3c', { sw: 2.2, rx: 3 }) +
      rect(-7, -38, 14, 30, '#fbf6ea', { sw: 2.2, rx: 2 }) +
      path(`M 0 -38 Q ${-8 + sway} -50 0 ${-64 * fl} Q ${8 + sway} -50 0 -38 Z`, '#ff9c2a', { sw: 1.6, stroke: '#c94a18' }) +
      ell(sway * 0.4, -49, 3, 6 * fl, '#fff6b0', { stroke: 'none' }),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  pot_boil: (x, y, s = 1, T = 0) => {
    const rattle = Math.abs(Math.sin(T * 18)) * 3.5;
    let st = '';
    for (let i = 0; i < 3; i++) {
      const ph = (T * 0.8 + i * 0.33) % 1;
      st += path(`M ${-16 + i * 16} ${-48 - ph * 40} q 7 -10 0 -20`, 'none', { stroke: '#f4f1ea', sw: 2.4, op: +(0.65 * (1 - ph)).toFixed(2) });
    }
    return g(
      path('M -32 0 L -28 -36 Q 0 -42 28 -36 L 32 0 Q 0 10 -32 0 Z', '#464a52', { sw: 2.6 }) +
      g(ell(0, -37, 30, 7, '#7a828c', { sw: 2.2 }) + circ(0, -44, 5, '#2b211b', { sw: 1.8 }), `translate(0 ${-rattle.toFixed(1)}) rotate(${(Math.sin(T * 22) * 2).toFixed(2)})`) +
      st,
      `translate(${x} ${y}) scale(${s})`
    );
  },
  tap_drip: (x, y, s = 1, T = 0) => {
    const ph = (T * 1.6) % 1;
    const dropY = 8 + ph * 64;
    const splash = ph > 0.82 ? (ph - 0.82) / 0.18 : 0;
    return g(
      rect(-8, -32, 16, 20, '#8e9ba6', { sw: 2.2, rx: 3 }) +
      path('M 0 -16 Q 22 -18 22 4 L 14 4 Q 14 -8 0 -8 Z', '#b0bcc6', { sw: 2.2 }) +
      (ph < 0.85 ? path(`M 18 ${dropY.toFixed(1)} q 5 9 0 13 q -5 -4 0 -13 Z`, '#7cc6f6', { sw: 1.6, stroke: '#356a94' }) : '') +
      (splash > 0 ? ell(18, 76, 6 + splash * 18, 2 + splash * 4, 'none', { stroke: '#a8dff8', sw: 1.8, op: +(1 - splash).toFixed(2) }) : ''),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  tv_flicker: (x, y, s = 1, T = 0) => {
    const flick = 0.72 + 0.28 * Math.sin(T * 13);
    const barY = -66 + ((T * 38) % 86);
    const col = Math.sin(T * 2.3) > 0 ? '#5ea2d6' : '#8ec4ea';
    return g(
      rect(-84, -84, 168, 98, '#1e222a', { sw: 3, rx: 6 }) +
      rect(-74, -74, 148, 78, col, { sw: 1.8, op: flick }) +
      rect(-74, barY, 148, 7, '#ffffff', { stroke: 'none', op: 0.22 }) +
      rect(-14, 14, 28, 18, '#2b303a', { sw: 2 }) +
      rect(-38, 30, 76, 8, '#2b303a', { sw: 2, rx: 3 }),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  wall_clock_tick: (x, y, s = 1, T = 0) => {
    const secA = (Math.floor(T * 2) * 12) % 360;
    const minA = (T * 6) % 360;
    const pend = Math.sin(T * 4.2) * 14;
    return g(
      rect(-28, 36, 56, 64, '#6a4428', { sw: 2.6, rx: 4 }) +
      rect(-18, 42, 36, 48, '#241810', { sw: 1.8 }) +
      g(line(0, 44, 0, 78, { stroke: '#d9b24c', sw: 2.4 }) + circ(0, 80, 7, '#e6c86a', { sw: 1.8 }), `rotate(${pend.toFixed(1)} 0 42)`) +
      circ(0, 0, 36, '#7b4d2f', { sw: 3 }) +
      circ(0, 0, 28, '#fbf6ea', { sw: 2.2 }) +
      line(0, 0, Math.sin(minA * Math.PI / 180) * 18, -Math.cos(minA * Math.PI / 180) * 18, { sw: 2.6 }) +
      line(0, 0, Math.sin(secA * Math.PI / 180) * 22, -Math.cos(secA * Math.PI / 180) * 22, { stroke: '#c9352b', sw: 1.6 }),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  ac_breeze: (x, y, s = 1, T = 0) => {
    let air = '';
    for (let i = 0; i < 3; i++) {
      const ph = (T * 0.9 + i * 0.33) % 1;
      const ay = 18 + ph * 48;
      air += path(`M ${-48 + i * 44} ${ay} Q ${-34 + i * 44} ${ay + 12} ${-20 + i * 44} ${ay + 24}`, 'none', { stroke: '#bfe6f8', sw: 2.2, op: +(0.75 * (1 - ph)).toFixed(2) });
    }
    return g(
      rect(-78, -22, 156, 38, '#f1f3f5', { sw: 2.6, rx: 6 }) +
      line(-62, 6, 62, 6, { stroke: '#6c7680', sw: 3 }) +
      circ(58, -10, 3.2, '#4ce07a', { stroke: 'none' }) +
      air,
      `translate(${x} ${y}) scale(${s})`
    );
  },
  washing_spin: (x, y, s = 1, T = 0) => {
    const rot = (T * 320) % 360;
    return g(
      rect(-44, -88, 88, 88, '#e8ecf0', { sw: 2.8, rx: 6 }) +
      rect(-44, -88, 88, 20, '#cfd6de', { sw: 2.4, rx: 4 }) +
      circ(24, -78, 4, '#3ab568', { stroke: 'none' }) +
      circ(0, -36, 25, '#8eb8d0', { sw: 3 }) +
      g(path('M -16 -36 Q -6 -50 8 -40 Q 18 -28 2 -20 Q -14 -24 -16 -36 Z', '#d04a3e', { sw: 1.6 }) + ell(8, -42, 8, 5, '#e9c24c', { sw: 1.4 }), `rotate(${rot.toFixed(0)} 0 -36)`),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  fridge_hum: (x, y, s = 1, T = 0) => {
    const pulse = 0.25 + 0.1 * Math.sin(T * 5);
    return g(
      rect(-42, -160, 84, 160, '#dce4ea', { sw: 2.8, rx: 8 }) +
      line(-42, -102, 42, -102, { sw: 2.4 }) +
      rect(-30, -142, 8, 28, '#8a94a0', { sw: 1.8, rx: 2 }) +
      rect(-30, -84, 8, 44, '#8a94a0', { sw: 1.8, rx: 2 }) +
      path('M 42 -152 L 105 -168 L 105 -4 L 42 -10 Z', '#aee8ff', { stroke: 'none', op: pulse }),
      `translate(${x} ${y}) scale(${s})`
    );
  },

  // 9-15: Tech, Office & Commercial
  printer_paper: (x, y, s = 1, T = 0) => {
    const feed = ((T * 0.7) % 1) * 26;
    return g(
      rect(-44, -36, 88, 36, '#484f58', { sw: 2.6, rx: 5 }) +
      rect(-26, -54, 52, 20, '#6a727c', { sw: 2.2, rx: 2 }) +
      rect(-22, -6 + feed * 0.8, 44, 24, '#fbf9f4', { sw: 2 }) +
      line(-14, 2 + feed * 0.8, 14, 2 + feed * 0.8, { stroke: '#6c7680', sw: 1.6 }) +
      circ(30, -24, 3.5, '#52e078', { stroke: 'none' }),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  server_blink: (x, y, s = 1, T = 0) => {
    let bays = '';
    for (let i = 0; i < 6; i++) {
      const y0 = -170 + i * 27;
      const on1 = Math.sin(T * (5 + i * 1.7) + i) > 0;
      const on2 = Math.cos(T * (4 + i * 2.1)) > 0.2;
      bays += rect(-34, y0, 68, 22, '#222832', { sw: 2, rx: 2 }) +
        circ(-20, y0 + 11, 3.2, on1 ? '#44f088' : '#184228', { stroke: 'none' }) +
        circ(-8, y0 + 11, 3.2, on2 ? '#44b8ff' : '#18364a', { stroke: 'none' }) +
        line(6, y0 + 11, 26, y0 + 11, { stroke: '#444c58', sw: 2 });
    }
    return g(rect(-42, -180, 84, 180, '#141820', { sw: 3, rx: 5 }) + bays, `translate(${x} ${y}) scale(${s})`);
  },
  coffee_brew: (x, y, s = 1, T = 0) => {
    const ph = (T * 0.7) % 1;
    const dropY = -36 + ph * 22;
    return g(
      rect(-44, -108, 88, 108, '#3a3e46', { sw: 2.8, rx: 8 }) +
      rect(-32, -88, 64, 24, '#6a727c', { sw: 2 }) +
      rect(-32, -52, 64, 42, '#20242a', { sw: 2 }) +
      line(0, -52, 0, -40, { stroke: '#a0a8b0', sw: 5 }) +
      line(0, -40, 0, dropY, { stroke: '#4a2612', sw: 2.6 }) +
      path('M -16 -22 L 16 -22 L 12 0 L -12 0 Z', '#f4efe3', { sw: 2.2 }) +
      path(`M -4 ${-26 - ph * 16} q 5 -8 0 -16`, 'none', { stroke: '#fbf9f4', sw: 2, op: +(0.65 * (1 - ph)).toFixed(2) }),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  neon_open: (x, y, s = 1, T = 0) => {
    const pulse = (Math.sin(T * 7) > -0.85) ? (0.82 + 0.18 * Math.sin(T * 11)) : 0.35;
    return g(
      rect(-64, -28, 128, 56, '#141822', { sw: 3, rx: 8 }) +
      rect(-58, -22, 116, 44, 'none', { stroke: '#ff5278', sw: 3, rx: 5, op: pulse }) +
      text(0, 8, 'OPEN', { size: 28, fill: '#66f4ff', font: 'sans-serif', op: pulse }),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  elevator_arrow: (x, y, s = 1, T = 0) => {
    const fl = 1 + (Math.floor(T * 0.7) % 5);
    const up = Math.sin(T * 2) >= 0;
    return g(
      rect(-32, -24, 64, 48, '#262b34', { sw: 2.6, rx: 5 }) +
      path(up ? 'M -14 4 L -6 -10 L 2 4 Z' : 'M -14 -8 L -6 6 L 2 -8 Z', '#ffaa32', { stroke: 'none' }) +
      text(16, 8, String(fl), { size: 24, fill: '#ffaa32', font: 'sans-serif' }),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  cctv_pan: (x, y, s = 1, T = 0) => {
    const pan = Math.sin(T * 1.4) * 18;
    const led = Math.sin(T * 5) > 0;
    return g(
      line(0, -34, 0, 0, { stroke: '#4a5058', sw: 5 }) +
      g(rect(-28, -10, 48, 20, '#e8ecf0', { sw: 2.4, rx: 4 }) + rect(18, -8, 10, 16, '#262b34', { sw: 2 }) + circ(-16, -2, 3, led ? '#ff3a30' : '#4a1814', { stroke: 'none' }), `rotate(${pan.toFixed(1)})`),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  monitor_code: (x, y, s = 1, T = 0) => {
    let lines = '';
    for (let i = 0; i < 6; i++) {
      const w = 22 + ((i * 29 + Math.floor(T * 3) * 17) % 66);
      lines += line(-54, -56 + i * 10, -54 + w, -56 + i * 10, { stroke: i % 2 ? '#58e6d9' : '#f2c94c', sw: 3.2 });
    }
    return g(
      rect(-68, -70, 136, 82, '#222832', { sw: 2.8, rx: 5 }) +
      rect(-62, -64, 124, 70, '#121822', { sw: 1.6 }) +
      lines +
      rect(-10, 12, 20, 16, '#484f58', { sw: 2 }) +
      rect(-28, 28, 56, 7, '#484f58', { sw: 2, rx: 2 }),
      `translate(${x} ${y}) scale(${s})`
    );
  },

  // 16-22: Streets, Transport & Night City
  traffic_signal: (x, y, s = 1, T = 0) => {
    const ph = Math.floor(T * 0.5) % 3;
    return g(
      rect(-6, 0, 12, 160, '#3a3e46', { sw: 2.4 }) +
      rect(-24, -104, 48, 106, '#262a30', { sw: 2.8, rx: 8 }) +
      circ(0, -82, 11, ph === 0 ? '#ff443a' : '#4a1816', { sw: 2 }) +
      circ(0, -52, 11, ph === 1 ? '#ffd038' : '#4a3d14', { sw: 2 }) +
      circ(0, -22, 11, ph === 2 ? '#3ce06e' : '#144424', { sw: 2 }),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  headlight_sweep: (x, y, s = 1, T = 0, bw = 1920) => {
    const cx = ((T * 340) % (bw + 600)) - 300;
    return g(
      path(`M ${cx - 40} ${y - 40} L ${cx + 240} ${y - 95} L ${cx + 240} ${y + 20} Z`, '#fff0a8', { stroke: 'none', op: 0.24 }),
      `scale(${s})`
    );
  },
  neon_billboard: (x, y, s = 1, T = 0) => {
    const shift = Math.floor(T * 3) % 3;
    return g(
      rect(-110, -70, 220, 90, '#1b202c', { sw: 3, rx: 6 }) +
      rect(-100, -60, 200, 70, '#242c40', { stroke: ['#ff6699', '#5eead4', '#facc15'][shift], sw: 3, rx: 4 }) +
      text(0, -18, 'ঢাকা প্লাজা', { size: 30, fill: '#fff8d6' }),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  train_pass: (x, y, s = 1, T = 0, bw = 1920) => {
    const tx = ((T * 260) % (bw + 1100)) - 900;
    let cars = '';
    for (let i = 0; i < 3; i++) {
      const cx = tx + i * 260;
      cars += rect(cx, -54, 246, 54, '#2f5f8a', { sw: 2.6, rx: 6 }) + rect(cx, -32, 246, 10, '#e9c24c', { stroke: 'none' });
      for (let w = 0; w < 5; w++) cars += rect(cx + 20 + w * 44, -46, 28, 16, '#dff2fa', { sw: 1.6, rx: 2 });
    }
    return g(cars, `translate(0 ${y}) scale(${s})`);
  },
  street_lamp_moths: (x, y, s = 1, T = 0) => {
    let m = '';
    for (let i = 0; i < 4; i++) {
      const ang = T * (2.6 + i * 0.5) + i * 1.6;
      const mx = Math.cos(ang) * (24 + i * 6), my = Math.sin(ang * 1.3) * 14;
      m += circ(mx, my, 2.2, '#f8e6a0', { stroke: 'none', op: 0.85 });
    }
    return g(softGlow(0, 0, 118, '#ffd478', 0.52, { core: '#fff8cc', mid: '#e89638' }) + circ(0, 0, 11, '#fff8c8', { sw: 1.6 }) + m, `translate(${x} ${y}) scale(${s})`);
  },
  train_signal: (x, y, s = 1, T = 0) => {
    const alt = Math.sin(T * 6) > 0;
    const arm = Math.sin(T * 0.6) > 0 ? -10 : -72;
    return g(
      rect(-6, -120, 12, 120, '#3e424a', { sw: 2.4 }) +
      g(rect(-6, -6, 140, 10, '#f4efe3', { sw: 2 }) + [0, 2, 4].map(k => rect(12 + k * 24, -6, 12, 10, '#c9352b', { stroke: 'none' })).join(''), `translate(0 -46) rotate(${arm})`) +
      rect(-26, -120, 52, 24, '#1b1e24', { sw: 2.2, rx: 4 }) +
      circ(-12, -108, 7, alt ? '#ff3a30' : '#4a1816', { stroke: 'none' }) +
      circ(12, -108, 7, !alt ? '#ff3a30' : '#4a1816', { stroke: 'none' }),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  fountain_spray: (x, y, s = 1, T = 0) => {
    let sp = '';
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const ph = (T * 1.4 + i * 0.33) % 1;
        const px = dir * ph * 58, py = -54 - Math.sin(ph * Math.PI) * 56 + ph * 46;
        sp += circ(px, py, 3.5, '#dff6ff', { stroke: 'none', op: +(0.85 * (1 - ph * 0.6)).toFixed(2) });
      }
    }
    return g(
      ell(0, 0, 74, 16, '#6da8c4', { sw: 2.6 }) +
      rect(-14, -48, 28, 46, '#c8c0b0', { sw: 2.4 }) +
      sp,
      `translate(${x} ${y}) scale(${s})`
    );
  },

  // 23-32: Village, Farming & 90s Rural Bangladesh
  flag_wave: (x, y, s = 1, T = 0) => {
    const w1 = Math.sin(T * 5) * 6, w2 = Math.cos(T * 5) * 7;
    return g(
      line(0, 0, 0, -210, { stroke: '#5a3a22', sw: 5 }) +
      path(`M 2 -206 Q 48 ${-214 + w1} 96 ${-206 + w2} L 96 ${-150 + w2} Q 48 ${-158 + w1} 2 -150 Z`, '#006a4e', { sw: 2.2 }) +
      circ(46, -178 + w1 * 0.5, 17, '#f42a41', { stroke: 'none' }),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  lantern_swing: (x, y, s = 1, T = 0) => {
    const sw = Math.sin(T * 2.4) * 7;
    const glow = 0.8 + 0.2 * Math.sin(T * 11);
    return g(
      line(0, -70, 0, -34, { sw: 2 }) +
      g(
        softGlow(0, 0, 96 * glow, '#ffaf4a', 0.58, { core: '#fff5c2', mid: '#e06c20' }) +
        L.lantern(0, 14, 0.72),
        `rotate(${sw.toFixed(1)} 0 -34)`
      ),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  wind_chime: (x, y, s = 1, T = 0) => {
    let tubes = '';
    for (let i = 0; i < 4; i++) {
      const sw = Math.sin(T * 3.8 + i * 0.9) * 5;
      tubes += g(rect(-2, 0, 4, 24 + (i % 2) * 10, '#d8b458', { sw: 1.4 }), `translate(${-12 + i * 8} 0) rotate(${sw.toFixed(1)})`);
    }
    return g(rect(-18, -6, 36, 6, '#7b4d2f', { sw: 2, rx: 2 }) + tubes, `translate(${x} ${y}) scale(${s})`);
  },
  kite_fly: (x, y, s = 1, T = 0) => {
    const kx = Math.sin(T * 1.9) * 34, ky = Math.cos(T * 2.5) * 16;
    const tw = Math.sin(T * 7) * 10;
    return g(
      path(`M 0 120 Q ${kx * 0.4} 60 ${kx} ${ky}`, 'none', { stroke: '#fbf8f0', sw: 1.6, op: 0.8 }) +
      g(path('M 0 -24 L 20 0 L 0 24 L -20 0 Z', '#e84a5f', { sw: 2.2 }) + path(`M 0 24 q ${tw} 14 0 28`, 'none', { stroke: '#f2c94c', sw: 2.8 }), `translate(${kx.toFixed(1)} ${ky.toFixed(1)}) rotate(${(kx * 0.25).toFixed(1)})`),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  water_wheel: (x, y, s = 1, T = 0) => {
    const rot = (T * 55) % 360;
    const spokes = [0, 45, 90, 135].map(a => line(-48, 0, 48, 0, { stroke: '#6a4428', sw: 5 }).replace('<line', `<line transform="rotate(${a})"`)).join('');
    return g(
      g(circ(0, 0, 48, 'none', { stroke: '#7b4d2f', sw: 6 }) + spokes + circ(0, 0, 10, '#4a2e18', { sw: 2.4 }), `rotate(${rot.toFixed(1)})`),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  dhiki_pound: (x, y, s = 1, T = 0) => {
    const tilt = Math.sin(T * 3.4) * 9;
    return g(
      rect(-8, -34, 16, 34, '#6a4428', { sw: 2.4 }) +
      g(rect(-70, -10, 140, 14, '#8a5a3a', { sw: 2.6, rx: 3 }) + rect(50, 4, 12, 22, '#6a4428', { sw: 2.2 }), `translate(0 -32) rotate(${tilt.toFixed(1)})`),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  paper_boat: (x, y, s = 1, T = 0) => {
    const dx = Math.sin(T * 0.9) * 28, bob = Math.sin(T * 2.8) * 3, rot = Math.cos(T * 2.8) * 4;
    return g(
      g(path('M -28 0 L 28 0 L 18 14 L -18 14 Z', '#fbf8f0', { sw: 2 }) + path('M -12 0 L 0 -20 L 12 0 Z', '#f4efe3', { sw: 2 }), `translate(${dx.toFixed(1)} ${bob.toFixed(1)}) rotate(${rot.toFixed(1)})`),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  scarecrow_sway: (x, y, s = 1, T = 0) => {
    const sw = Math.sin(T * 1.8) * 3.5;
    return g(
      line(0, 0, 0, -135, { stroke: '#6a4428', sw: 6 }) +
      g(line(-44, -95, 44, -95, { stroke: '#6a4428', sw: 5 }) + rect(-16, -98, 32, 46, '#c86a3a', { sw: 2.4 }) + circ(0, -118, 16, '#d9b35c', { sw: 2.4 }), `rotate(${sw.toFixed(1)})`),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  well_pulley: (x, y, s = 1, T = 0) => {
    const ropeY = 44 + Math.sin(T * 2.1) * 18;
    return g(
      line(-34, 0, -34, -96, { stroke: '#6a4428', sw: 6 }) +
      line(34, 0, 34, -96, { stroke: '#6a4428', sw: 6 }) +
      line(-42, -96, 42, -96, { stroke: '#5a3a22', sw: 7 }) +
      circ(0, -82, 12, '#7a828c', { sw: 2.2 }) +
      line(0, -70, 0, -70 + ropeY, { stroke: '#a88a54', sw: 2.4 }) +
      path(`M -12 ${-70 + ropeY} L 12 ${-70 + ropeY} L 9 ${-50 + ropeY} L -9 ${-50 + ropeY} Z`, '#6a727c', { sw: 2.2 }),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  fire_crackers: (x, y, s = 1, T = 0) => {
    let sp = '';
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + T * 3;
      const rr = ((T * 3 + i * 0.15) % 1) * 36;
      sp += circ(Math.cos(ang) * rr, -28 + Math.sin(ang) * rr, 3, i % 2 ? '#ffe45e' : '#ff683b', { stroke: 'none', op: +(1 - rr / 40).toFixed(2) });
    }
    return g(rect(-8, -24, 16, 24, '#c9352b', { sw: 2.2 }) + sp, `translate(${x} ${y}) scale(${s})`);
  },

  // 33-42: Nature, Magic, Weather & Medical
  lightning_flash: (x, y, s = 1, T = 0) => {
    const ph = T % 3.2;
    if (ph > 0.24) return '';
    return g(
      `<rect x="-1000" y="-200" width="3800" height="1400" fill="#eef6ff" opacity="${ph < 0.12 ? 0.36 : 0.16}"/>` +
      path('M 0 -220 L -36 -110 L 14 -105 L -28 20 L 42 -90 L -6 -95 Z', '#fff8c8', { sw: 2, stroke: '#9ad8ff' }),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  butterfly_orbit: (x, y, s = 1, T = 0) => {
    const bx = Math.sin(T * 2.2) * 44, by = Math.sin(T * 4.4) * 18, fl = 0.4 + 0.6 * Math.abs(Math.sin(T * 14));
    return g(
      g(ell(-7, 0, 8 * fl, 11, '#f48fa8', { sw: 1.6 }) + ell(7, 0, 8 * fl, 11, '#f48fa8', { sw: 1.6 }), `translate(${bx.toFixed(1)} ${by.toFixed(1)})`),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  floating_lotus: (x, y, s = 1, T = 0) => {
    const bob = Math.sin(T * 1.9) * 3;
    return g(
      g(ell(0, 6, 32, 8, '#4e8a42', { sw: 2 }) + path('M -16 2 Q -8 -22 0 -6 Q 8 -22 16 2 Z', '#f69eb4', { sw: 1.8 }) + path('M -9 4 Q 0 -24 9 4 Z', '#ffbfd0', { sw: 1.8 }), `translate(0 ${bob.toFixed(1)})`),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  falling_star: (x, y, s = 1, T = 0) => {
    const ph = (T * 0.45) % 1;
    if (ph > 0.4) return '';
    const u = ph / 0.4;
    const sx = u * 260, sy = u * 110;
    return g(line(sx - 64, sy - 27, sx, sy, { stroke: '#fff7d0', sw: 3, op: +(1 - u).toFixed(2) }) + circ(sx, sy, 3.5, '#ffffff', { stroke: 'none' }), `translate(${x} ${y}) scale(${s})`);
  },
  rainbow_arc: (x, y, s = 1, T = 0) => {
    const op = 0.25 + 0.08 * Math.sin(T * 1.2);
    const cols = ['#ef4444', '#f97316', '#facc15', '#4ade80', '#60a5fa'];
    return g(cols.map((c, i) => path(`M ${-220 + i * 10} 0 A ${220 - i * 10} ${140 - i * 8} 0 0 1 ${220 - i * 10} 0`, 'none', { stroke: c, sw: 9, op })).join(''), `translate(${x} ${y}) scale(${s})`);
  },
  fire_flies_jar: (x, y, s = 1, T = 0) => {
    let ff = '';
    for (let i = 0; i < 4; i++) {
      const fx = Math.sin(T * 2.5 + i * 1.7) * 9, fy = -22 + Math.cos(T * 3.1 + i) * 12;
      ff += circ(fx, fy, 4, '#fff4a0', { stroke: 'none', op: 0.45 + 0.55 * Math.abs(Math.sin(T * 4 + i)) });
    }
    return g(rect(-16, -44, 32, 44, '#cfe6f2', { sw: 2.2, rx: 6, op: 0.48 }) + rect(-13, -50, 26, 7, '#7b4d2f', { sw: 2, rx: 2 }) + ff, `translate(${x} ${y}) scale(${s})`);
  },
  iv_drip: (x, y, s = 1, T = 0) => {
    const ph = (T * 1.5) % 1;
    return g(
      line(0, 0, 0, -170, { stroke: '#8e9ba6', sw: 4 }) +
      line(-20, -170, 20, -170, { stroke: '#8e9ba6', sw: 4 }) +
      rect(6, -158, 22, 38, '#dff4ff', { sw: 2, rx: 6 }) +
      line(17, -120, 17, -64, { stroke: '#aee0f8', sw: 2 }) +
      circ(17, -112 + ph * 34, 3, '#7cc6f6', { stroke: 'none' }),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  ecg_monitor: (x, y, s = 1, T = 0) => {
    const sweep = -42 + ((T * 65) % 84);
    return g(
      rect(-52, -48, 104, 68, '#222832', { sw: 2.8, rx: 6 }) +
      rect(-44, -40, 88, 52, '#0b1812', { sw: 1.6 }) +
      path('M -40 -12 L -20 -12 L -12 -26 L -4 6 L 4 -34 L 12 -12 L 40 -12', 'none', { stroke: '#44f088', sw: 2.2 }) +
      circ(sweep, -12, 3, '#b8ffd0', { stroke: 'none' }),
      `translate(${x} ${y}) scale(${s})`
    );
  },
  magic_sparkles: (x, y, s = 1, T = 0) => {
    let sp = '';
    for (let i = 0; i < 6; i++) {
      const ang = T * 1.8 + i * 1.05, rr = 28 + (i % 2) * 18;
      const sx = Math.cos(ang) * rr, sy = -36 + Math.sin(ang * 1.4) * 24;
      sp += circ(sx, sy, 3 + (i % 2) * 1.5, i % 2 ? '#8cf8ff' : '#ffe666', { stroke: 'none', op: 0.4 + 0.6 * Math.abs(Math.sin(T * 4 + i)) });
    }
    return g(sp, `translate(${x} ${y}) scale(${s})`);
  },
  hourglass_sand: (x, y, s = 1, T = 0) => {
    const ph = (T * 0.4) % 1;
    const hTop = 18 * (1 - ph), hBot = 18 * ph;
    return g(
      rect(-22, -48, 44, 6, '#7b4d2f', { sw: 2 }) +
      rect(-22, 42, 44, 6, '#7b4d2f', { sw: 2 }) +
      path('M -18 -42 L 18 -42 L 3 0 L 18 42 L -18 42 L -3 0 Z', '#e4f2f8', { sw: 2.2, op: 0.72 }) +
      (hTop > 1 ? path(`M ${-hTop * 0.75} ${-hTop - 4} L ${hTop * 0.75} ${-hTop - 4} L 2 -2 Z`, '#e6b84c', { stroke: 'none' }) : '') +
      line(0, 0, 0, 40, { stroke: '#e6b84c', sw: 2 }) +
      (hBot > 1 ? path(`M ${-hBot * 0.85} 40 L ${hBot * 0.85} 40 L 0 ${40 - hBot} Z`, '#e6b84c', { stroke: 'none' }) : ''),
      `translate(${x} ${y}) scale(${s})`
    );
  },
};

module.exports = { DYN, DYN_NAMES: Object.keys(DYN) };
