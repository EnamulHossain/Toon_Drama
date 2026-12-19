'use strict';
// =====================================================================================
//  PHYSICS — deterministic 2D cartoon physics helpers (pure math, seek-safe for cache)
//   1. Anticipation, Momentum & Follow-Through (overshoot/settle, accel lean)
//   2. Gravity, Projectile Arc & Material-Based Bounce (restitution & drag)
//   3. Weight & Center-of-Mass (prop mass -> spine bend, knee drop, arm droop)
//   4. Analytical Spring-Damper Secondary Dynamics (hair, tie, orna, bag, straps)
//   5. Vehicle Physics Coupling (velocity, accel, wheel RPM, nose-dive, wind drag)
//   6. Soft Solid-Body Crowd Collision Impulse (elastic push-apart for crowding/elbows)
// =====================================================================================
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sm = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ 1. ANTICIPATION & FOLLOW-THROUGH
/** Counter-squat / dip right before an impulsive move (jump, throw, push, run start). q in [0..dur]. */
function anticipationDip(q, dur = 0.18) {
  if (q < 0 || q >= dur) return { drop: 0, lean: 0, sqX: 1, sqY: 1 };
  const w = Math.sin(Math.PI * (q / dur));
  return { drop: 8 * w, lean: -6 * w, sqX: 1 + 0.05 * w, sqY: 1 - 0.06 * w };
}

/** Closed-form damped harmonic step response (overshoots slightly then settles). */
function settleImpulse(q, freq = 10.5, damp = 4.2) {
  if (q <= 0) return 0;
  return 1 - Math.exp(-damp * q) * (Math.cos(freq * q) + (damp / freq) * Math.sin(freq * q));
}

/** Closed-form damped ring from an impulse at t = 0 (starts at 0, whips, decays to 0). */
function springImpulse(q, freq = 9.0, damp = 2.6) {
  if (q <= 0) return 0;
  return Math.exp(-damp * q) * Math.sin(freq * q);
}

/** Natural torso pitch (deg) driven by horizontal velocity & acceleration. */
function momentumLean(vel = 0, accel = 0) {
  const vLean = clamp(vel * 0.022, -7, 7);
  const aLean = clamp(accel * 0.012, -12, 12);
  return vLean + aLean;
}

// ------------------------------------------------------------------ 2. MASS, GRAVITY & BOUNCE
const GRAVITY = 980; // figure px/s^2 (visually tuned for 1080p cartoon framing)

const PROP_PHYSICS = {
  // Light paper/flutter
  money:         { mass: 0.05, restitution: 0.15, drag: 3.4, spin: 90, radius: 14 },
  letter:        { mass: 0.08, restitution: 0.18, drag: 3.0, spin: 110, radius: 16 },
  sticky_notes:  { mass: 0.04, restitution: 0.12, drag: 3.8, spin: 140, radius: 12 },
  // Coins / small metal
  coins:         { mass: 0.25, restitution: 0.48, drag: 0.4, spin: 420, radius: 10 },
  keys:          { mass: 0.30, restitution: 0.38, drag: 0.5, spin: 340, radius: 12 },
  smartphone:    { mass: 0.35, restitution: 0.22, drag: 0.4, spin: 220, radius: 14 },
  phone:         { mass: 0.35, restitution: 0.22, drag: 0.4, spin: 220, radius: 14 },
  tea_cup:       { mass: 0.40, restitution: 0.18, drag: 0.5, spin: 180, radius: 14 },
  glass:         { mass: 0.40, restitution: 0.20, drag: 0.5, spin: 180, radius: 14 },
  apple:         { mass: 0.30, restitution: 0.52, drag: 0.4, spin: 240, radius: 12 },
  mango:         { mass: 0.45, restitution: 0.44, drag: 0.45, spin: 200, radius: 14 },
  // Medium props
  book:          { mass: 1.2,  restitution: 0.14, drag: 0.6, spin: 120, radius: 22 },
  open_book:     { mass: 1.0,  restitution: 0.14, drag: 1.1, spin: 140, radius: 24 },
  file:          { mass: 0.9,  restitution: 0.16, drag: 1.2, spin: 150, radius: 22 },
  umbrella:      { mass: 1.1,  restitution: 0.20, drag: 1.5, spin: 120, radius: 26 },
  flower:        { mass: 0.2,  restitution: 0.15, drag: 2.2, spin: 100, radius: 14 },
  gift_box:      { mass: 1.8,  restitution: 0.26, drag: 0.6, spin: 110, radius: 26 },
  // Heavy loads (noticeable posture load & dull thud on drop)
  bag:           { mass: 3.8,  restitution: 0.22, drag: 0.5, spin: 65,  radius: 28 },
  backpack:      { mass: 4.2,  restitution: 0.20, drag: 0.5, spin: 60,  radius: 30 },
  suitcase:      { mass: 6.5,  restitution: 0.16, drag: 0.4, spin: 35,  radius: 34 },
  cardboard_box: { mass: 5.0,  restitution: 0.18, drag: 0.6, spin: 45,  radius: 34 },
  book_stack:    { mass: 4.0,  restitution: 0.12, drag: 0.5, spin: 50,  radius: 28 },
  pot:           { mass: 3.5,  restitution: 0.24, drag: 0.5, spin: 55,  radius: 26 },
  biryani_pot:   { mass: 4.8,  restitution: 0.18, drag: 0.5, spin: 40,  radius: 30 },
  water_jug:     { mass: 3.2,  restitution: 0.22, drag: 0.5, spin: 50,  radius: 24 },
  kantha_folded: { mass: 2.2,  restitution: 0.10, drag: 1.0, spin: 40,  radius: 24 },
  default:       { mass: 1.0,  restitution: 0.30, drag: 0.7, spin: 160, radius: 18 },
};

const propPhys = (name) => PROP_PHYSICS[name] ?? PROP_PHYSICS.default;

/** Parabolic projectile arc from (x0,y0) to (x1,y1) over duration `dur` seconds at elapsed `t`. */
function projectile(x0, y0, x1, y1, t, dur, propName = 'default') {
  const pp = propPhys(propName);
  const u = clamp(t / Math.max(0.15, dur));
  const dx = x1 - x0;
  // Slightly higher arc for lighter props or longer throws
  const arcH = Math.min(240, Math.max(65, Math.abs(dx) * 0.28 + 30 / Math.max(0.5, pp.mass)));
  const x = x0 + dx * u;
  const baseY = y0 + (y1 - y0) * u;
  const y = baseY - 4 * arcH * u * (1 - u);
  const dir = Math.sign(dx) || 1;
  const rot = dir * pp.spin * u * Math.max(0.5, dur);
  return { x, y, rot, u, hit: t >= dur };
}

/** Analytical damped bounce height above ground (y >= 0 upward) after release from height `h0`. */
function dropBounce(q, h0 = 90, propName = 'default') {
  if (q <= 0) return { h: h0, rot: 0, rollX: 0, sq: 1, impacts: 0 };
  const pp = propPhys(propName);
  const g = GRAVITY / (1 + pp.drag * 0.35);
  const e = clamp(pp.restitution, 0.08, 0.75);
  const t0 = Math.sqrt(2 * Math.max(1, h0) / g); // first impact time
  if (q < t0) {
    const h = h0 - 0.5 * g * q * q;
    return { h: Math.max(0, h), rot: pp.spin * q * 0.35, rollX: q * 22, sq: 1, impacts: 0 };
  }
  // Successive rebounds with restitution e
  let tRem = q - t0, v0 = g * t0 * e, impacts = 1;
  while (impacts <= 4 && v0 > 35) {
    const tAir = (2 * v0) / g;
    if (tRem < tAir) {
      const h = Math.max(0, v0 * tRem - 0.5 * g * tRem * tRem);
      const sq = tRem < 0.09 ? 1 - 0.16 * (1 - tRem / 0.09) * e : 1;
      return { h, rot: pp.spin * t0 * 0.35 + pp.spin * (q - t0) * 0.25 * e, rollX: Math.min(48, q * 18), sq, impacts };
    }
    tRem -= tAir;
    v0 *= e;
    impacts++;
  }
  return { h: 0, rot: pp.spin * t0 * 0.35 * (pp.mass > 2 ? 0.4 : 1), rollX: Math.min(54, q * 14), sq: 1, impacts };
}

// ------------------------------------------------------------------ 3. WEIGHT & CENTER OF MASS
/** Subtle posture adjustment when carrying heavy vs light props. */
function loadPose(propName) {
  const m = propPhys(propName).mass;
  if (m < 1.8) return { lean: 0, headDy: 0, speedMul: 1, armDroop: 0 };
  const w = clamp((m - 1.5) / 6.0);
  return {
    lean: +(3.5 + 5.5 * w).toFixed(2),
    headDy: +(1.2 + 2.8 * w).toFixed(2),
    speedMul: +(1 - 0.22 * w).toFixed(2),
    armDroop: +(6 + 10 * w).toFixed(2),
  };
}

// ------------------------------------------------------------------ 4. SECONDARY SPRING-DAMPER
const SPRING_SPEC = {
  hair:  { freq: 7.5, damp: 2.8, gain: 1.0 },
  tie:   { freq: 9.2, damp: 2.1, gain: 1.25 },
  orna:  { freq: 5.8, damp: 1.9, gain: 1.4 },
  strap: { freq: 6.4, damp: 1.6, gain: 1.6 },
  bag:   { freq: 5.2, damp: 2.4, gain: 1.1 },
  hem:   { freq: 6.8, damp: 2.5, gain: 1.15 },
};

/** Continuous spring-damped secondary lag combining velocity drag + impulse ringing. */
function secondaryLag(T, vel = 0, impulseDt = -1, kind = 'hair') {
  const sp = SPRING_SPEC[kind] ?? SPRING_SPEC.hair;
  const ambient = Math.sin(T * (sp.freq * 0.34)) * 0.06 * sp.gain;
  const vLag = clamp(-vel * 0.008 * sp.gain, -1.6, 1.6);
  const ring = impulseDt >= 0 ? springImpulse(impulseDt, sp.freq, sp.damp) * 1.45 * sp.gain : 0;
  return vLag + ring + ambient;
}

// ------------------------------------------------------------------ 5. VEHICLE PHYSICS COUPLING
/** Unified wheel rotation, nose-dive / squat-back, displacement & wind drag for vehicles. */
function vehicleState({ T = 0, lt = 0, cruiseV = 220, wheelR = 68, departAt = null, brakeAt = null, brakeDur = 1.4, accel = 980 }) {
  // Departing bus/car (accelerates away from 0 -> fast forward)
  if (departAt != null) {
    const dt = Math.max(0, lt - departAt);
    if (dt <= 0) {
      const coastV = Math.max(40, 120 - lt * 22);
      const x0 = -(Math.min(240, lt * 90));
      return { bx: 0, scroll: x0, v: coastV, a: -22, wheelRad: (lt * coastV) / Math.max(10, wheelR), noseDive: 0, bump: Math.sin(T * 11) * 1.6, windDrag: clamp(coastV / 420), moving: false };
    }
    const v = Math.min(1650, 460 + accel * dt);
    const bx = Math.min(2600, 0.5 * accel * dt * dt + 460 * dt);
    const noseDive = -clamp(3.2 * Math.exp(-dt * 1.8), 0, 4); // squats back under acceleration
    return { bx, scroll: -Math.min(240, departAt * 90), v, a: accel, wheelRad: bx / Math.max(10, wheelR), noseDive, bump: Math.sin(T * 15) * 2.1, windDrag: clamp(v / 700), moving: dt > 0.05 };
  }
  // Braking vehicle (nose dives down sharply, wheels decelerate)
  if (brakeAt != null && lt >= brakeAt) {
    const q = lt - brakeAt;
    const w = springImpulse(q, 5.2, 2.5);
    const v = Math.max(0, cruiseV * (1 - sm(q / brakeDur)));
    return { bx: 0, scroll: -((T * v) % 1920), v, a: -cruiseV / brakeDur, wheelRad: (T * v) / Math.max(10, wheelR), noseDive: 6.5 * w, bump: Math.sin(T * 16) * 2.5 * Math.exp(-q * 0.8), windDrag: clamp(v / 500), moving: v > 10 };
  }
  // Steady cruise
  return { bx: 0, scroll: -((T * cruiseV) % 1920), v: cruiseV, a: 0, wheelRad: (T * cruiseV) / Math.max(10, wheelR), noseDive: 0, bump: Math.sin(T * 11) * 1.8, windDrag: clamp(cruiseV / 500), moving: false };
}

// ------------------------------------------------------------------ 6. SOFT SOLID-BODY CROWD COLLISION
/** Computes subtle elastic horizontal & tilt nudge when standing people crowd or poke elbows (`akimbo`/`shove`). */
function resolveCrowdPush(list) {
  // list: [{ id, x, yOff, sc, radius, elbow }]
  const out = {};
  for (const a of list) out[a.id] = { dx: 0, lean: 0 };
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (Math.abs((a.yOff ?? 0) - (b.yOff ?? 0)) > 26) continue;
      const ra = (a.elbow ? 52 : 34) * (a.sc ?? 1.4), rb = (b.elbow ? 52 : 34) * (b.sc ?? 1.4);
      const minD = (ra + rb) * 0.72;
      const sep = b.x - a.x;
      const d = Math.abs(sep);
      if (d < minD && d > 1) {
        const push = (minD - d) * 0.34, dir = sep >= 0 ? 1 : -1;
        out[a.id].dx -= dir * push * (b.elbow ? 1.2 : 0.85);
        out[b.id].dx += dir * push * (a.elbow ? 1.2 : 0.85);
        out[a.id].lean -= dir * clamp(push * 0.25, 0, 5.5);
        out[b.id].lean += dir * clamp(push * 0.25, 0, 5.5);
      }
    }
  }
  return out;
}

module.exports = {
  GRAVITY, PROP_PHYSICS, propPhys,
  anticipationDip, settleImpulse, springImpulse, momentumLean,
  projectile, dropBounce, loadPose, secondaryLag,
  vehicleState, resolveCrowdPush,
};
