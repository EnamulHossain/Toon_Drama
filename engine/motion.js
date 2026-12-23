// =====================================================================================
//  MOTION — how bodies move. Pure numbers, no SVG.
//   · RIG: full side-view poses (every field is a number, so any two poses can be blended)
//   · gait(): planted-foot walk / run cycle driven by DISTANCE, never by the clock
//   · compile(): turns the ordered action list of a beat into a timeline per character
//   · sample(): the state of one character at any moment of that timeline
//  Units: figure space (adult ≈ 290 high, ground y = 0, forward = +x). Angles: degrees.
// =====================================================================================
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sm = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const mix = (a, b, u) => a + (b - a) * u;
const RAD = Math.PI / 180;
const JY = -101, L1 = 44, L2 = 43, ANK = -16;      // hip joint height, thigh, shin, ankle above ground
const SHY = -171, A1 = 42, A2 = 38;                // shoulder pivot height, upper arm, forearm

/** two-bone arm: angles [upper, fore] (0 = down, + = outward/forward) that put the hand at (dx, dy) from the shoulder */
function ikArm(side, dx, dy, k = 1, bend = -1) {
  const l1 = A1 * k, l2 = A2 * k, d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 4, l1 + l2 - 0.5);
  const base = Math.atan2(side * dx, dy), al = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const a1 = base + bend * al, ex = Math.sin(a1) * l1, ey = Math.cos(a1) * l1;
  return [a1 / RAD, Math.atan2(Math.sin(base) * d - ex, Math.cos(base) * d - ey) / RAD];
}
/** knee of a leg from the hip joint to the ankle, bending forward; a leg that cannot reach stays straight */
function knee(jx, jy, ax, ay) {
  const dx = ax - jx, dy = ay - jy, d0 = Math.hypot(dx, dy) || 1, d = clamp(d0, 6, L1 + L2 - 0.01);
  if (d0 >= L1 + L2) return [jx + dx * L1 / (L1 + L2), jy + dy * L1 / (L1 + L2)];
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), ux = dx / d0, uy = dy / d0;
  return [jx + ux * a + uy * h, Math.min(-6, jy + uy * a - ux * h)];
}
/** a point given in ground space -> the un-leaned torso space of a rig */
const toTorso = (r, x, y) => { const a = -r.torso * RAD, dx = x - r.jx, dy = y - (JY + r.drop); return [dx * Math.cos(a) - dy * Math.sin(a), JY + dx * Math.sin(a) + dy * Math.cos(a)]; };
const fromTorso = (r, x, y) => { const a = r.torso * RAD, dx = x, dy = y - JY; return [r.jx + dx * Math.cos(a) - dy * Math.sin(a), JY + r.drop + dx * Math.sin(a) + dy * Math.cos(a)]; };
const reach = (r, x, y, bend = -1) => { const p = toTorso(r, x, y); return ikArm(1, p[0], p[1] - SHY, 1, bend); };

// ---------------------------------------------------------------- poses (n = near side, f = far side)
const base = { jx: 0, drop: 0, torso: 0, head: 0, nx: 5, ny: ANK, na: 0, fx: -5, fy: ANK, fa: 0, n1: 8, n2: 12, f1: 2, f2: 8, y: 0 };
const R = (o) => ({ ...base, ...o });
const hands = (r, n, f = n) => { const a = reach(r, ...n), b = reach(r, ...f); return { ...r, n1: a[0], n2: a[1], f1: b[0], f2: b[1] }; };
const RIG = {
  stand: R({}),
  crouch: R({ jx: -9, drop: 20, torso: 20, head: -8, n1: -18, n2: 22, f1: -10, f2: 30 }),
  sit: R({ jx: 0, drop: 30, nx: 37, fx: 31, torso: 2, n1: 18, n2: 62, f1: 22, f2: 66 }),
  squat: hands(R({ jx: -17, drop: 57, torso: 30, head: -18, nx: 6, fx: -4 }), [32, -48], [26, -46]),
  kneel: hands(R({ jx: 0, drop: 47, nx: -42, ny: -14, na: 72, fx: -46, fy: -14, fa: 72 }), [20, -72], [16, -70]),
  kneel_one: hands(R({ jx: 0, drop: 45, torso: 6, nx: 38, ny: ANK, fx: -43, fy: -14, fa: 72 }), [36, -66], [14, -62]),
  kneel_sit: hands(R({ jx: -32, drop: 72, torso: 4, nx: -40, ny: -14, na: 76, fx: -44, fy: -14, fa: 76 }), [4, -40], [0, -40]),
  sajda: hands(R({ jx: -20, drop: 46, torso: 92, head: 24, nx: -60, ny: -14, na: 66, fx: -64, fy: -14, fa: 66 }), [50, -8], [46, -8]),
  ruku: hands(R({ jx: -16, drop: 3, torso: 82, head: -6, nx: 3, fx: -3 }), [8, -62], [2, -62]),
  ground_sit: hands(R({ jx: -20, drop: 80, torso: -6, nx: 42, fx: 36 }), [18, -50], [-42, -8]),
  lie: R({ jx: 0, drop: 81, torso: -87, head: 4, nx: 85, ny: -19, na: -62, fx: 83, fy: -22, fa: -66, n1: 6, n2: 14, f1: 4, f2: 8 }),
  bend: hands(R({ jx: -18, drop: 34, torso: 58, head: -4, nx: 8, fx: -6 }), [40, -10], [30, -24]),
  sway: R({ jx: -4, drop: 4, torso: -24, head: -8, nx: 26, ny: -34, na: -24, n1: 120, n2: 150, f1: -70, f2: -40 }),
  tumble: R({ jx: -8, drop: 52, torso: -58, head: 14, nx: 58, ny: -52, na: -30, fx: 48, fy: -34, fa: -20, n1: 80, n2: 130, f1: -60, f2: -30 }),
  air: R({ jx: 0, drop: -2, torso: 4, head: -4, nx: 10, ny: -30, na: 26, fx: -14, fy: -26, fa: 34, n1: 128, n2: 154, f1: 110, f2: 140 }),
};
/** riders. role: driver | passenger. q = turns of the pedals / strokes of the oar */
const VEH = { // figure units, facing right, origin = the driver's x on the ground. back = how far the thing reaches behind / ahead of the driver
  cycle: { seats: { driver: 0 }, len: [-95, 95], wheel: 34, speed: 330, crank: [2, -35], hip: [-20, 4], bar: [38, -112] },
  rickshaw: { seats: { driver: 0, passenger: -112, passenger2: -84 }, len: [-190, 120], wheel: 34, speed: 300, crank: [8, -35], hip: [-14, 2], bar: [46, -114] },
  boat: { seats: { driver: 0, passenger: 120, passenger2: 190 }, len: [-70, 290], speed: 120 },
};
function rideRig(veh, role, q, k = 1) {
  const V = VEH[veh] ?? VEH.cycle;
  if (role !== 'driver') return veh === 'boat' ? { ...RIG.ground_sit, y: -20 + Math.sin(q * 6.28) * 1.5 } : { ...RIG.sit, torso: -3 + Math.sin(q * 12.57) * 0.6 * k, y: -27 + Math.sin(q * 12.57) * 0.7 * k };
  if (veh === 'boat') { // a long stroke with the pole / oar: lean forward, pull back
    const a = q * 2 * Math.PI, w = Math.sin(a) * k; let r = R({ jx: 3 * w, drop: 5 + 3 * Math.cos(a), torso: 10 + 13 * w, head: -6 - 6 * w, nx: 15, fx: -17 });
    return { ...hands(r, [46 + 17 * w, -128 + 9 * Math.cos(a)], [38 + 15 * w, -96 + 9 * Math.cos(a)]), y: -16 + Math.sin(a) * 1.5 };
  }
  const a = q * 2 * Math.PI, foot = (p) => [V.crank[0] + 12 * Math.cos(p), V.crank[1] + 12 * Math.sin(p) - 13], n = foot(a), f = foot(a + Math.PI);
  return hands(R({ jx: V.hip[0], drop: V.hip[1], torso: 17 + 1.2 * Math.sin(2 * a) * k, head: -14, nx: n[0], ny: n[1], na: 8 + 8 * Math.sin(a), fx: f[0], fy: f[1], fa: 8 - 8 * Math.sin(a) }), V.bar, [V.bar[0] - 4, V.bar[1]]);
}
const rigMix = (a, b, u) => { const o = {}; for (const k in a) o[k] = typeof a[k] === 'number' ? mix(a[k], b[k] ?? a[k], u) : a[k]; return o; };
/** one number through keyframes ks = [[time, value], …]: a monotone cubic. It starts and ends at rest, holds where two keys are equal,
 *  but runs THROUGH the keys in between with its speed instead of stopping at each one, and never overshoots them (feet stay on the ground) */
function curve(ks, u) {
  const n = ks.length; if (u <= ks[0][0]) return ks[0][1]; if (u >= ks[n - 1][0]) return ks[n - 1][1];
  let i = 0; while (u > ks[i + 1][0]) i++;
  const dl = (j) => (ks[j + 1][1] - ks[j][1]) / ((ks[j + 1][0] - ks[j][0]) || 1e-6);
  const slope = (j) => { if (j === 0 || j === n - 1) return 0; const a = dl(j - 1), z = dl(j); if (a * z <= 0) return 0; const h0 = ks[j][0] - ks[j - 1][0], h1 = ks[j + 1][0] - ks[j][0], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; return (w1 + w2) / (w1 / a + w2 / z); };
  const h = ks[i + 1][0] - ks[i][0] || 1e-6, t = (u - ks[i][0]) / h, t2 = t * t, t3 = t2 * t;
  return ks[i][1] * (2 * t3 - 3 * t2 + 1) + ks[i + 1][1] * (3 * t2 - 2 * t3) + h * (slope(i) * (t3 - 2 * t2 + t) + slope(i + 1) * (t3 - t2));
}
/** what moves late in a body in motion: head and arms are carried by the trunk (overlapping action) */
const LATE = { head: 0.022, n1: 0.03, f1: 0.036, n2: 0.05, f2: 0.056 };
/** keyframed poses: keys = [[time 0..1, rig], …] */
const rigKeys = (u, keys) => { const o = {}, w = Math.sin(Math.PI * clamp(u)); for (const k in keys[0][1]) { const v = keys[0][1][k]; o[k] = typeof v === 'number' ? curve(keys.map(q => [q[0], q[1][k] ?? v]), u - (LATE[k] ?? 0) * w) : v; } return o; };
/** a limb that swings to a new pose: a small move the other way, past the target, then it settles (0 -> 1, starts and ends at rest) */
const spring = (t) => t <= 0 ? 0 : 1 - Math.exp(-9 * t) * (Math.cos(10 * t) + 0.9 * Math.sin(10 * t));
const swingTo = (t) => spring(t - 0.06) - 0.07 * Math.sin(Math.PI * clamp(t / 0.16));
/** height of the head centre above the ground and its forward offset, for camera and bubbles */
const headOf = (r) => { const p = fromTorso(r, 4, -230); return { hu: -p[1] - r.y, hx: p[0] }; };

// ---------------------------------------------------------------- gaits
const GAITS = {
  normal: { speed: 170, A: 36, duty: 0.58, lift: 9, torso: 3, head: 0, arm: 24 },
  old: { speed: 92, A: 22, duty: 0.64, lift: 4, torso: 17, head: -12, arm: 9 },
  child: { speed: 185, A: 35, duty: 0.55, lift: 14, torso: 4, head: 0, arm: 33, bob: 1.5 },
  tired: { speed: 98, A: 25, duty: 0.64, lift: 4, torso: 13, head: 13, arm: 9 },
  angry: { speed: 215, A: 40, duty: 0.55, lift: 11, torso: 10, head: -2, arm: 36, fist: true },
  happy: { speed: 190, A: 36, duty: 0.55, lift: 14, torso: -1, head: -3, arm: 32, bob: 1.5 },
  limp: { speed: 92, A: 24, duty: 0.6, lift: 6, torso: 8, head: 0, arm: 12, limp: 1 },
  stagger: { speed: 78, A: 22, duty: 0.64, lift: 8, torso: 14, head: 8, arm: 16, limp: 1.4, stagger: 1, crouch: 6 },
  sneak: { speed: 80, A: 31, duty: 0.62, lift: 20, torso: 20, head: -14, arm: 8, crouch: 12 },
  load: { speed: 130, A: 29, duty: 0.6, lift: 7, torso: 2, head: 0, arm: 12 },
  push: { speed: 95, A: 33, duty: 0.64, lift: 6, torso: 26, head: -14, arm: 0, crouch: 8 },
  pull: { speed: 95, A: 33, duty: 0.64, lift: 6, torso: 24, head: -10, arm: 0, crouch: 8 },
  back: { speed: 110, A: 25, duty: 0.62, lift: 7, torso: -4, head: 2, arm: 12 },
  climb: { speed: 70, A: 25, duty: 0.62, lift: 10, torso: 12, head: -4, arm: 16 },
  run: { speed: 430, A: 46, duty: 0.34, lift: 26, torso: 15, head: -6, arm: 46, run: true },
};
/** one foot: x forward of the hip, y (ankle), a (foot angle, + = toe down) at phase p (0 = heel strike) */
function footAt(p, A, G) {
  p -= Math.floor(p);
  if (p < G.duty) {
    const s = p / G.duty, off = sm((s - 0.62) / 0.38), strike = 1 - sm(s / 0.16);
    return { x: A - 2 * A * s + 3 * off, y: ANK - 10 * off, a: 36 * off - 17 * strike };
  }
  const s = (p - G.duty) / (1 - G.duty), kick = G.run ? Math.sin(Math.PI * clamp(s * 1.25)) : 0;
  return { x: mix(-A + 3, A, sm(s)) - kick * 12, y: ANK - 10 * (1 - sm(s * 2)) - G.lift * Math.sin(Math.PI * s) - kick * 10, a: mix(36, -17, sm(s)) + kick * 24 };
}
/** side-view walking rig. phase in cycles; k = 0..1 how much of the stride is on (starts and stops) */
function gait(phase, cyc, G, k = 1) {
  const A = cyc * G.duty / 2, n = footAt(phase, A, G), f = footAt(phase + 0.5, A, G), c = Math.cos(4 * Math.PI * phase);
  const A2c = Math.min(A, 60) * 0.95, low = 85 - Math.sqrt(Math.max(400, 87 * 87 - A2c * A2c));
  let drop = G.run ? 7 + 7 * Math.cos(4 * Math.PI * (phase - G.duty / 2)) : mix(1.2, Math.max(low, 4), 0.5 + 0.5 * c) * (G.bob ?? 1);
  drop += G.crouch ?? 0;
  let torso = G.torso + (G.run ? 2 * c : 1.2 * c);
  if (G.limp) { const st = Math.max(0, Math.sin(2 * Math.PI * (phase + 0.02))); drop += 7 * st * G.limp; torso += 9 * st * G.limp; }
  const stagSway = G.stagger ? Math.sin(2 * Math.PI * phase * 0.5) : 0;
  if (G.stagger) { torso += stagSway * 10; drop += Math.abs(stagSway) * 5; }
  const sw = Math.cos(2 * Math.PI * phase), el = G.run ? 78 : G.stagger ? 24 : 14, wt = G.weight ?? (G.run ? 1.5 : 1);
  const sw2 = Math.cos(2 * Math.PI * (phase - 0.045));                                          // the forearm follows the upper arm
  // weight: the hips fall onto the front leg after the heel strikes, then vault over it; the trunk gives a little, the head stays level
  const load = Math.exp(-(((phase * 2) % 1 + 1) % 1) * 9), jx = 2.1 * wt * Math.sin(4 * Math.PI * (phase - 0.03));
  drop += 1.5 * wt * load; torso += 1.1 * wt * load;
  const g = R({ jx, drop, torso, head: G.head - 0.75 * (torso - G.torso) * (G.stagger || G.limp ? 0.3 : 1) + (G.stagger ? stagSway * 6 : 0), nx: n.x, ny: n.y, na: n.a, fx: f.x, fy: f.y, fa: f.a,
    n1: -G.arm * sw + (G.stagger ? 12 : 0), n2: -G.arm * 0.8 * sw2 + el + (G.run ? 0 : 6), f1: G.arm * sw + (G.stagger ? 10 : 0), f2: G.arm * 0.8 * sw2 + el + (G.run ? 0 : 6) });
  return k >= 1 ? g : rigMix(RIG.stand, g, k);
}
/** accelerate – cruise – brake: position 0..1 at time lt of a move lasting T seconds */
function travel(lt, T) {
  const a = Math.min(0.32, T * 0.3), v = 1 / (T - a); lt = clamp(lt, 0, T);
  if (lt < a) return v * lt * lt / (2 * a);
  if (lt > T - a) return 1 - v * (T - lt) ** 2 / (2 * a);
  return v * (lt - a / 2);
}

/** getting ready to move: the weight sinks onto the back foot and the body leans away from where it will go */
const READY = { jx: -5, drop: 5, torso: -8, head: 4, n1: -9, f1: 9 };
const ready = (rig, e) => { if (Math.abs(e) < 0.01) return rig; const o = { ...rig }; for (const k in READY) o[k] += READY[k] * e; return o; };
// ---------------------------------------------------------------- timeline
/** side-view rig that corresponds to a resting posture */
const POST = { stand: 'stand', sit: 'sit', floor: 'ground_sit', kneel: 'kneel', kneel_one: 'kneel_one', kneel_sit: 'kneel_sit', squat: 'squat', sit_up: 'ground_sit', sajda: 'sajda', ruku: 'ruku', lie: 'lie' };
const FRONT = new Set(['stand', 'sit', 'floor']);            // postures that rest facing the audience
const LIFT = { stand: 0, sit: 30, floor: 58 };
const HU = { stand: 238, sit: 200, floor: 138 };
const TURN = 0.26;
const flags = (s) => { s.sit = s.post === 'sit'; s.floor = s.post === 'floor'; s.lie = s.post === 'lie'; return s; };
/** poses passed through when the body changes posture, as [time, rig] keys, and how long it takes */
function bodyPath(from, to) {
  const a = RIG[POST[from]], z = RIG[POST[to]], low = (p) => ['kneel', 'kneel_sit', 'sajda'].includes(p);
  const down = (q) => q === 'floor' || q === 'sit_up';
  if (to === 'lie') return { d: down(from) ? 0.9 : 1.6, keys: down(from) ? [[0, a], [1, z]] : [[0, a], [0.3, RIG.squat], [0.58, RIG.ground_sit], [1, z]] };
  if (from === 'lie') return down(to) ? { d: 0.9, keys: [[0, a], [1, z]] } : { d: 1.5, keys: [[0, a], [0.42, RIG.ground_sit], [0.7, RIG.squat], [1, z]] };
  if (low(from) && low(to)) return { d: 0.75, keys: [[0, a], [1, z]] };
  if (low(to)) { const p = to === 'kneel' ? [] : [[0.7, RIG.kneel]]; return { d: to === 'kneel' ? 0.8 : 1.25, keys: [[0, a], [0.4, RIG.kneel_one], ...p, [1, z]] }; }
  if (low(from)) { const p = from === 'kneel' ? [] : [[0.3, RIG.kneel]]; return { d: from === 'kneel' ? 0.8 : 1.2, keys: [[0, a], ...p, [0.62, RIG.kneel_one], [1, z]] }; }
  return { d: to === 'squat' || from === 'squat' ? 0.6 : 0.75, keys: [[0, a], [1, z]] };
}
const JUMP = [[0, RIG.stand], [0.26, RIG.crouch], [0.4, RIG.air], [0.66, RIG.air], [0.78, RIG.crouch], [1, RIG.stand]];
const FALL = [[0, RIG.stand], [0.24, RIG.sway], [0.6, RIG.tumble], [0.82, RIG.lie], [1, RIG.lie]];
const FAINT_DIZZY = R({ jx: -5, drop: 14, torso: -10, head: 10, nx: 8, fx: -8, n1: 30, n2: 148, f1: 12, f2: 24 });
const FAINT_BUCKLE = R({ jx: -10, drop: 44, torso: 18, head: 18, nx: 12, fx: -12, n1: 16, n2: 40, f1: -10, f2: 18 });
const FAINT = [[0, RIG.stand], [0.22, FAINT_DIZZY], [0.46, FAINT_BUCKLE], [0.72, RIG.ground_sit], [0.9, RIG.lie], [1, RIG.lie]];
const SHOVED = [[0, RIG.stand], [0.2, RIG.stand], [0.42, RIG.sway], [0.72, RIG.crouch], [1, RIG.stand]];
const LUNGE = R({ jx: 8, drop: 8, torso: 16, head: -8, nx: 34, fx: -28, fy: ANK - 4, fa: 20 });
const PICK = [[0, RIG.stand], [0.42, RIG.bend], [0.58, RIG.bend], [1, RIG.stand]];
// Vertical movement rigs: lowering into pits, hoisting out onto rims, stepping onto plinths, climbing elevations
const DESCEND_STEP = R({ jx: 2, drop: 18, torso: 14, head: 10, nx: 22, ny: ANK + 18, na: 8, fx: -14, fy: ANK - 10, fa: 6, n1: 36, n2: 46, f1: -18, f2: 12 });
const DESCEND_LAND = R({ jx: -4, drop: 26, torso: 16, head: -4, nx: 12, ny: ANK, fx: -10, fy: ANK, n1: 22, n2: 28, f1: -14, f2: 16 });
const DESCEND = [[0, RIG.stand], [0.18, RIG.crouch], [0.48, DESCEND_STEP], [0.76, DESCEND_LAND], [0.9, RIG.crouch], [1, RIG.stand]];
const CLIMB_BRACE = hands(R({ jx: -6, drop: 38, torso: 36, head: -18, nx: 8, ny: ANK, fx: -10, fy: ANK }), [42, -92], [32, -88]);
const CLIMB_HOIST = R({ jx: 4, drop: 22, torso: 26, head: -12, nx: 30, ny: ANK - 24, na: 16, fx: -14, fy: ANK + 8, n1: 52, n2: 18, f1: 34, f2: -10 });
const CLIMB_OUT = [[0, RIG.stand], [0.16, RIG.crouch], [0.34, CLIMB_BRACE], [0.62, CLIMB_HOIST], [0.84, RIG.crouch], [1, RIG.stand]];
const STEP_UP_MID = R({ jx: 4, drop: 14, torso: 12, head: -6, nx: 24, ny: ANK - 22, na: 12, fx: -12, fy: ANK + 6, n1: 24, n2: 34, f1: -16, f2: 10 });
const STEP_UP = [[0, RIG.stand], [0.22, RIG.crouch], [0.54, STEP_UP_MID], [0.82, R({ ...RIG.stand, torso: 6, drop: 8 })], [1, RIG.stand]];
const ASCEND_A = R({ jx: 3, drop: 12, torso: 14, head: -8, nx: 26, ny: ANK - 20, na: 14, fx: -14, fy: ANK + 4, n1: 30, n2: 40, f1: -20, f2: 8 });
const ASCEND_B = R({ jx: 3, drop: 10, torso: 12, head: -6, nx: -12, ny: ANK + 4, fx: 24, fy: ANK - 18, fa: 14, n1: -18, n2: 10, f1: 28, f2: 36 });
const ASCEND = [[0, RIG.stand], [0.16, RIG.crouch], [0.38, ASCEND_A], [0.64, ASCEND_B], [0.86, R({ ...RIG.stand, torso: 6, drop: 8 })], [1, RIG.stand]];

/** state of a character at time lt of its timeline. start = state at the beginning of the beat, segs = ordered segments */
function sample(start, segs, lt) {
  let seg = null, st = start;
  for (const s of segs) { if (lt >= s.t0 && lt < s.t1) { seg = s; break; } if (lt >= s.t1) st = s.to; else break; }
  const rest = (s0) => {
    const s = { ...s0, bedK: s0.bed ? 1 : 0, walking: false, running: false, vel: 0, dir: s0.fdir ?? 1, squash: 1, faceK: 0 };
    if (s0.ride) { s.view = 'side'; s.dir = s0.ride.dir; s.rig = rideRig(s0.ride.veh, s0.ride.role, s0.ride.q ?? 0, 0); Object.assign(s, headOf(s.rig)); s.hx *= s.dir; return s; }
    s.view = FRONT.has(s.post) ? 'front' : 'side';
    if (s.view === 'front' && s0.vset === 'back') s.view = 'back'; else if (s.view === 'front' && s0.vset === 'side') s.view = 'side';
    if (s.view === 'side') { s.rig = RIG[POST[s.post]]; Object.assign(s, headOf(s.rig)); s.hx *= s.dir; } else { s.lift = LIFT[s.post]; s.hu = HU[s.post]; s.hx = 0; }
    return s;
  };
  if (!seg) return rest(st);
  const t = lt - seg.t0, T = seg.t1 - seg.t0, u = clamp(t / T), s = { ...rest(seg.from), dir: seg.dir ?? seg.from.fdir ?? 1, seg };
  // turning towards / away from the profile: front -> 3/4 -> side
  const side = (rig, turnIn = seg.turnIn, turnOut = seg.turnOut) => {
    const tn = Math.min(TURN, T * 0.25), k = Math.min(1, turnIn ? t / tn : 1, turnOut ? (T - t) / tn : 1);
    s.rig = rig;
    if (k < 0.5 && (rig.drop < 70)) { s.view = 'front'; s.faceK = k * 2; s.squash = 1 - 0.04 * k * 2; s.lift = clamp(rig.drop, 0, 58); s.hu = 238 - s.lift; s.hx = 0; }
    else { s.view = 'side'; s.squash = k < 1 ? 0.96 + 0.04 * (k * 2 - 1) : 1; if (k < 0.74) s.head34 = 0.95; Object.assign(s, headOf(rig)); s.hx *= s.dir; }
    return s;
  };
  if (seg.kind === 'move') {
    const A = seg.ant ?? 0, tm = Math.max(0, t - A), Tm = T - A;                       // A seconds of getting ready, then the walk itself
    const e0 = A ? (seg.antK ?? 1) * sm(t / (A * 0.72)) * (1 - sm((t - A) / 0.24)) : 0;
    const p = seg.ease ? seg.ease(clamp(tm / Tm)) : travel(tm, Tm), a = seg.from, z = seg.to, trav = Math.sign(z.x - a.x) || 1;
    s.vset = null; s.x = mix(a.x, z.x, p); s.zScale = mix(a.zScale, z.zScale, p); s.yOff = mix(a.yOff, z.yOff, p); s.depth = p < 0.5 ? a.depth : z.depth; s.zone = p < 0.5 ? (a.zone ?? null) : (z.zone ?? null);
    if (seg.avoid) for (const o of seg.avoid) { const q = clamp(1 - Math.abs(s.x - o.x) / o.w), v = q * q * (3 - 2 * q); s.yOff += 26 * v; s.zScale *= 1 + 0.05 * v; }   // pass in front of people, not through them
    s.walking = true; s.running = !!seg.G.run; s.vis = true;
    // Optional 12 FPS stepped uncanny cadence for horror / possessed staggering
    const phRaw = seg.ph0 + seg.n * p * (seg.back ? -1 : 1);
    s.phase = seg.uncanny ? Math.floor(phRaw * 12) / 12 : phRaw;
    s.G = seg.G;
    if (seg.uncanny) s.uncanny = true;
    s.vel = clamp((seg.G.run ? 1.3 : 0.75) * Math.min(1, tm / 0.3, (T - t) / 0.25), 0, 1.4) * trav;
    if (seg.ride) { // the vehicle rolls, the legs turn the pedals
      const q = (seg.q0 ?? 0) + seg.turns * p; s.ride = { ...seg.ride, q, p }; s.walking = false; s.vel *= 0.8; s.rig = rideRig(seg.ride.veh, seg.ride.role, q, 1); s.view = 'side'; s.dir = seg.ride.dir; Object.assign(s, headOf(s.rig)); s.hx *= s.dir; return s;
    }
    const on = sm(Math.min(1, tm / 0.16, (T - t) / 0.16));
    s.elev = mix(a.elev ?? 0, z.elev ?? 0, p);
    if (seg.view === 'side') {
      const rig = ready(gait(s.phase, seg.cyc, seg.G, on), e0);
      if (A) rig.torso += 5 * (seg.antK ?? 1) * Math.sin(Math.PI * clamp((tm - 0.12) / 0.5));   // and then falls forward into the first step
      if (seg.stairs) { // feet stand on the steps, not on the slope
        const S = seg.stairs, u1 = S.unit, hAt = (wx) => S.y(wx);
        for (const f of ['n', 'f']) {
          const wx = s.x + s.dir * rig[f + 'x'] * u1, g0 = (s.elev - hAt(wx)) / u1;   // + = the step is below the body line
          rig[f + 'y'] += g0;
        }
        rig.drop += 4 + 7 * Math.abs(Math.sin(2 * Math.PI * s.phase));
      }
      return side(rig);
    }
    s.view = seg.view; s.fg = { p: s.phase, k: on, s: seg.view === 'back' ? -1 : 1, G: seg.G, A: seg.cyc * seg.G.duty / 2 }; s.lift = 6 * e0; s.hu = 238; s.hx = 0;
    if (seg.view === 'back') { const tn = Math.min(TURN, T * 0.25), k = Math.min(1, seg.turnIn ? t / tn : 1, seg.turnOut ? (T - t) / tn : 1); if (k < 0.5) { s.view = 'front'; s.fg.s = 1; s.faceK = k * 2; s.squash = 1 - 0.06 * k * 2; } else s.squash = 0.94 + 0.06 * (k * 2 - 1); }
    return s;
  }
  if (seg.kind === 'post') {
    const f = seg.from.post, z = seg.to.post;
    if (!seg.from.bed !== !seg.to.bed) { s.bed = seg.to.bed ?? seg.from.bed; s.bedK = seg.to.bed ? sm((u - 0.2) / 0.36) : 1 - sm((u - 0.45) / 0.35); }
    if (FRONT.has(f) && FRONT.has(z)) { // facing the audience: lean, fold the knees, settle
      const e = sm((u - 0.22) / 0.68), down = LIFT[z] > LIFT[f], pre = Math.sin(Math.PI * clamp(u / 0.34)) * (T > 0.3 ? 1 : 0);   // pre: a small move the other way first
      s.view = 'front'; s.lift = mix(LIFT[f], LIFT[z], e) + (down ? 5 : -3) * Math.sin(Math.PI * clamp((u - 0.6) / 0.4)) * (T > 0.3 ? 1 : 0);
      s.lift += pre * (down ? -4 : 5);
      s.nod = Math.sin(Math.PI * clamp((u - (down ? 0.2 : 0)) / 0.7)) * 10 - (down ? 6 * pre : 0); s.hu = mix(HU[f], HU[z], e); s.hx = 0; s.knees = Math.sin(Math.PI * u);
      s.post = e < 0.5 && f !== 'stand' ? f : z !== 'stand' && e > 0.72 ? z : 'stand';
      if (f !== 'stand' && z !== 'stand') s.post = e < 0.5 ? f : z;
      s.seat = z === 'sit' || f === 'sit'; s.mat = f === 'floor' ? 1 - sm(u * 2) : z === 'floor' ? sm(u * 2) : 0;
      return flags(s);
    }
    s.mat = f === 'floor' ? 1 - sm(u * 2) : 0; s.post = 'stand'; flags(s);
    return side(ready(rigKeys(u, seg.keys), f === 'stand' && T > 0.4 ? 0.9 * Math.sin(Math.PI * clamp(u / 0.36)) : 0));
  }
  if (seg.kind === 'act') {
    let rig;
    if (seg.act === 'jump') {
      rig = { ...rigKeys(u, JUMP) }; const a = clamp((u - 0.32) / 0.42); rig.y = -(seg.h ?? 46) * 4 * a * (1 - a);
      s.x = mix(seg.from.x, seg.to.x, a); s.yOff = mix(seg.from.yOff, seg.to.yOff, a); s.zScale = mix(seg.from.zScale, seg.to.zScale, a);
    } else if (seg.act === 'shoved') { rig = rigKeys(u, SHOVED); s.x = mix(seg.from.x, seg.to.x, sm((u - 0.2) / 0.42)); }
    else if (seg.act === 'mount' || seg.act === 'dismount') { const on = seg.act === 'mount' ? u : 1 - u, R0 = seg.ride; rig = { ...rigMix(RIG.stand, rideRig(R0.veh, R0.role, R0.q ?? 0, 0), sm((on - 0.15) / 0.75)) }; const boat = R0.veh === 'boat', uy = boat ? (seg.act === 'mount' ? clamp(u / 0.5) : clamp((u - 0.5) / 0.5)) : u; rig.y -= (boat ? 28 : 16) * Math.sin(Math.PI * clamp((on - 0.1) / 0.8)); s.ride = null; s.mounting = R0; s.x = mix(seg.from.x, seg.to.x, sm(u)); s.yOff = mix(seg.from.yOff, seg.to.yOff, sm(uy)); s.zScale = mix(seg.from.zScale, seg.to.zScale, sm(u)); }
    else if (seg.act === 'shove' || seg.act === 'slap') rig = rigMix(RIG.stand, LUNGE, sm(u / 0.24) * (1 - sm((u - 0.5) / 0.35)) * (seg.act === 'slap' ? 0.55 : 1));
    else if (seg.act === 'fight') { const a = t * 5.2 + (seg.lead ? 0 : Math.PI), k = sm(Math.min(t / 0.35, (T - t) / 0.35)); rig = rigMix(RIG.stand, { ...LUNGE, torso: 15 + 6 * Math.sin(a), drop: 10 + 4 * Math.cos(a * 2), nx: 26 + 7 * Math.sin(a * 0.5), fx: -24 + 5 * Math.cos(a * 0.5) }, k); s.x += Math.sin(t * 2.6) * 16 * k; }
    else if (seg.act === 'lift') { const z = Math.sin(Math.PI * clamp(u * 1.1)); rig = rigMix(RIG.stand, RIG.bend, 0.75 * sm(u < 0.4 ? u / 0.4 : (0.95 - u) / 0.45)); s.lifting = z; }
    else if (seg.act === 'fall') { rig = rigKeys(u, FALL); if (seg.to.x !== seg.from.x) s.x = mix(seg.from.x, seg.to.x, sm(u / 0.8)); }
    else if (seg.act === 'faint') { rig = rigKeys(u, FAINT); s.lidAdd = sm((u - 0.14) / 0.25); if (seg.to.x !== seg.from.x) s.x = mix(seg.from.x, seg.to.x, sm(u / 0.85)); }
    else if (seg.act === 'descend') {
      rig = rigKeys(u, DESCEND);
      const pv = sm((u - 0.14) / 0.62);
      s.x = mix(seg.from.x, seg.to.x, pv);
      s.yOff = mix(seg.from.yOff, seg.to.yOff, pv);
      s.zScale = mix(seg.from.zScale, seg.to.zScale, pv);
      s.elev = mix(seg.from.elev ?? 0, seg.to.elev ?? 0, pv);
      s.zone = pv > 0.35 ? (seg.to.zone ?? null) : (seg.from.zone ?? null);
    } else if (seg.act === 'climb_out') {
      rig = rigKeys(u, CLIMB_OUT);
      const pv = sm((u - 0.2) / 0.6), px = sm((u - 0.36) / 0.52);
      s.x = mix(seg.from.x, seg.to.x, px);
      s.yOff = mix(seg.from.yOff, seg.to.yOff, pv);
      s.zScale = mix(seg.from.zScale, seg.to.zScale, pv);
      s.elev = mix(seg.from.elev ?? 0, seg.to.elev ?? 0, pv);
      s.zone = pv > 0.65 ? (seg.to.zone ?? null) : (seg.from.zone ?? null);
    } else if (seg.act === 'step_up') {
      rig = rigKeys(u, STEP_UP);
      const pv = sm((u - 0.14) / 0.58);
      s.x = mix(seg.from.x, seg.to.x, pv);
      s.yOff = mix(seg.from.yOff, seg.to.yOff, pv);
      s.zScale = mix(seg.from.zScale, seg.to.zScale, pv);
      s.elev = mix(seg.from.elev ?? 0, seg.to.elev ?? 0, pv);
      s.zone = pv > 0.5 ? (seg.to.zone ?? null) : (seg.from.zone ?? null);
    } else if (seg.act === 'ascend') {
      rig = rigKeys(u, ASCEND);
      const pv = sm((u - 0.12) / 0.72), ripple = Math.sin(pv * Math.PI * 4) * 2.5 * Math.sin(pv * Math.PI);
      s.x = mix(seg.from.x, seg.to.x, pv);
      s.yOff = mix(seg.from.yOff, seg.to.yOff, pv);
      s.zScale = mix(seg.from.zScale, seg.to.zScale, pv);
      s.elev = mix(seg.from.elev ?? 0, seg.to.elev ?? 0, pv) + ripple;
      s.zone = pv > 0.45 ? (seg.to.zone ?? null) : (seg.from.zone ?? null);
    }
    else if (seg.act === 'pick' || seg.act === 'put') rig = rigKeys(u, PICK);
    else if (seg.act === 'duet') { const q = require('./duets').body(seg, t, T); rig = q.rig; s.x = seg.from.x + q.x * seg.fwd * seg.unit; s.tau = q.tau; s.hold = u; s.ht = t; s.hT = T;
      if (q.face) s.duetFace = q.face;
      if (seg.front) return s;                                                    // side by side, facing the audience
      s.post = u < 0.5 ? (seg.from.post === 'floor' ? 'sit_up' : seg.from.post) : seg.to.post; flags(s); s.lie = false; }
    else if (seg.act === 'turn') { // change of view in place: gentle turn without squashing the body flat
      const w = rest(u < 0.5 ? seg.from : seg.to); return { ...w, seg, squash: 1 - 0.06 * Math.sin(Math.PI * u) };
    } else { // give / take / hug / door: the arms are solved by the director
      rig = RIG[POST[seg.from.post]]; if (seg.lean) rig = { ...rig, torso: rig.torso + seg.lean * sm(Math.min(1, t / 0.45, (T - t) / 0.35)) };
    }
    if (seg.act === 'hug') s.x = mix(seg.from.x, seg.to.x, sm((t - (T - 0.4)) / 0.4));   // they part again
    s.hold = u; s.ht = t; s.hT = T; return side(rig);
  }
  return s;
}

module.exports = { curve, spring, swingTo, VEH, rideRig, footAt, ANK, RIG, GAITS, POST, FRONT, LIFT, HU, TURN, JY, SHY, ikArm, knee, toTorso, fromTorso, reach, rigMix, rigKeys, gait, travel, sample, bodyPath, headOf, flags, mix };
