// =====================================================================================
//  ACTIONS — reads the `do` list of one beat and writes its timeline.
//   · Each character performs body actions IN THE ORDER LISTED (walk, then sit, then …).
//   · Gestures (wave, point, nod …) listed after a body action start when it ends; listed before it, they overlap it.
//   · "then" makes everybody wait for everybody; "wait:a:0.5" pauses one person.
//   · If the list needs more time than the beat has, everything is sped up evenly to fit.
// =====================================================================================
const M = require('./motion');
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const EXPRS = ['neutral', 'happy', 'sad', 'angry', 'talking', 'surprised', 'crying', 'smug', 'wink', 'worried', 'sleepy', 'scared', 'laughing', 'shy', 'confused', 'sick', 'love', 'shocked', 'determined', 'relieved', 'annoyed', 'excited', 'cry', 'smile', 'possessed'];
const GESTURES = ['point', 'pointing', 'wave', 'pray', 'phone', 'scroll_phone', 'read', 'cook', 'dig', 'lean', 'peek', 'hold_railing', 'sew', 'sip', 'pour', 'stir', 'laptop', 'gaming', 'write', 'present', 'think', 'rub_eyes', 'stretch', 'check_watch', 'take_medicine', 'nod', 'shake', 'shake_head', 'bow', 'shame', 'wipe', 'eat', 'fx', 'hand', 'clap', 'raise_hand', 'raise_hands', 'akimbo', 'shrug', 'salam', 'count', 'fist', 'thumbs_up', 'gasp', 'sigh', 'dance', 'react', 'door_hang', 'slap_bus', 'badur_hang', 'bus_hang', 'bat_wings', 'belly_laugh', 'cover_face', 'scratch_ear', 'fidget', 'hide_phone'];
const REACTIONS = ['startle', 'flinch', 'eyes_down', 'look_away', 'lean_in', 'gasp', 'sigh', 'freeze', 'recoil'];
const STAGE = ['cam_zoom_in', 'cam_zoom_out', 'cam_pan_left', 'cam_pan_right', 'cam_shake', 'lamp_on', 'lamp_off', 'day_to_night', 'steam_rise', 'screen_glow', 'page_flip', 'door_open', 'curtain_sway', 'brake', 'bus_depart'];
const POSTURE = { sit: 'sit', sit_down: 'sit', floor: 'floor', stand: 'stand', stand_up: 'stand', lie: 'lie', sleep: 'lie', wake: 'sit_up', sit_up: 'sit_up', kneel: 'kneel', kneel_one: 'kneel_one', kneel_sit: 'kneel_sit', squat: 'squat', sajda: 'sajda', ruku: 'ruku' };
const BODY = ['enter', 'enter_left', 'enter_right', 'exit', 'exit_left', 'exit_right', 'walk', 'run', 'run_left', 'run_right', 'stagger', 'pace', 'come', 'away', 'backstep', 'walk_with', 'walk_hand', 'climb', 'descend', 'ascend', 'climb_out', 'step_up', 'push', 'pull', 'jump', 'fall', 'faint', 'lie_down', 'kneel_dig', 'grab_shoulder', 'pick', 'put', 'give', 'snatch', 'throw', 'hug', 'open_door', 'face', 'headload', 'unload', 'hold', 'carry', 'drop', 'look', 'turn', 'prop', 'then', 'wait',
  'ride', 'get_off', 'hold_child', 'put_down', 'shove', 'slap', 'fight', 'console', 'support', 'close_door'];
const TOONFX = ['dust', 'speedlines', 'stars', 'impact', 'pop', 'taka_eyes', 'ear_steam', 'censored'];
const COMBO = ['bonk', 'crash', 'slip', 'chase', 'zip_out', 'chase_crowd', 'turn_away'];                                     // several verbs and effects in one word                                    // see toonfx.js
const { DUETS, realTime } = require('./duets');                                                     // what two people do together: engine/duets.js
const VERBS = new Set([...Object.keys(DUETS), ...EXPRS, ...GESTURES, ...STAGE, ...TOONFX, ...COMBO, ...Object.keys(POSTURE), ...BODY]);
/** sleeping surfaces drawn by the environments: pillow x and mattress y */
const BEDS = { room: { x: 215, y: 708 }, minimal_bedroom: { x: 345, y: 750 }, guest_room: { x: 265, y: 750 }, hospital_ward: { x: 385, y: 745 }, bedroom_village: { x: 290, y: 636 }, bedroom_city: { x: 295, y: 576 }, bedroom_90s: { x: 300, y: 608 } };
/** edit distance, to suggest the closest known verb */
const distance = (a, b) => {
  const t = [...Array(a.length + 1)].map((_, i) => [i]);
  for (let j = 0; j <= b.length; j++) t[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) t[i][j] = Math.min(t[i - 1][j] + 1, t[i][j - 1] + 1, t[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return t[a.length][b.length];
};
const letters = (w) => [...w].sort().join('');
const near = (w) => [...VERBS].map(v => [distance(w, v) - (letters(w) === letters(v) ? 1.5 : 0), v]).sort((a, b) => a[0] - b[0])[0][1];
const warned = new Set();
const warn = (m) => { if (!warned.has(m)) { warned.add(m); console.warn('screenplay warning: ' + m); } };
const { VEH } = M;
const layerOf = (o) => ({ depth: o.depth, zScale: o.zScale, yOff: o.yOff });

function resolveActions({ b, state, k, D, chars, items, posX, depthOf, clone, err, PROPS }) {
  const s0 = clone(state), anim = [], stageFx = [], tl = {}, cur = {}, hugs = [], duetsNow = [], groupHold = [];
  b.toonFx = [];
  const where = `scene ${b.si} beat ${b.bi}`;
  let floorT = 0;                                              // nobody starts anything before this ("then")
  const unit = (id) => k.sc * (state[id].zScale ?? 1) * (chars[id].__scale ?? 1);
  const snap = (id) => clone(state[id]);
  const at = (id) => Math.max(cur[id] ?? 0, floorT);
  const need = (x, raw) => { if (!state[x]) err(`${where} "${raw}": "${x}" is not in the scene cast (add it to cast, use @off to enter later)`); return state[x]; };
  const others = (id) => Object.keys(state).filter(i => i !== id && state[i].vis && !state[i].on);
  const doors = () => k.anchors?.().doors ?? [], seats = () => k.anchors?.().seats ?? [], zones = () => k.anchors?.().zones ?? [];
  const pillars = () => k.anchors?.().pillars ?? [], beds = () => k.anchors?.().beds ?? [], windows = () => k.anchors?.().windows ?? [], ledges = () => k.anchors?.().ledges ?? [];
  const nearest = (l, x) => [...l].sort((p, q) => Math.abs(p.x - x) - Math.abs(q.x - x))[0];
  /** resolve a bed anchor (k.anchors().beds first, BEDS fallback) */
  const findBed = (id, place) => {
    const s = state[id], bs = beds();
    if (bs.length) {
      const byId = place && !['bed', 'floor', 'sleep'].includes(place) ? bs.find(b0 => b0.id === place) : null;
      const b0 = byId ?? nearest(bs, s.x);
      if (b0) {
        const px = b0.pillowX ?? b0.x;
        const bx = clamp(px + 129 * unit(id), (b0.left ?? px) + 40, (b0.right ?? (px + 260)) - 40);
        return { y: b0.y, x: bx, id: b0.id };
      }
    }
    const B = BEDS[k.spec?.type];
    return B ? { y: B.y, x: B.x + 129 * unit(id) } : null;
  };
  /** resolve a vertical edge/post anchor for lean/peek: pillar, door frame, or window frame */
  const findEdgeAnchor = (x, arg, prefer = ['pillar', 'door', 'window'], maxDist = 560) => {
    const pools = { pillar: pillars(), door: doors(), window: windows(), ledge: ledges() };
    const wantDir = arg === 'left' ? -1 : arg === 'right' ? 1 : 0;
    const namedKind = prefer.includes(arg) ? arg : null;
    const explicit = !!(arg && !wantDir && arg !== 'here');
    const all = [];
    for (const kind of (namedKind ? [namedKind] : prefer)) {
      for (const a of pools[kind] ?? []) {
        if (explicit && !namedKind && a.id !== arg) continue;
        all.push({ ...a, _kind: kind });
      }
    }
    if (!all.length) return null;
    if (wantDir) {
      const onSide = all.filter(a => Math.sign(a.x - x) === wantDir && Math.abs(a.x - x) <= maxDist);
      return onSide.length ? nearest(onSide, x) : null;
    }
    const pool = explicit ? all : all.filter(a => Math.abs(a.x - x) <= maxDist);
    return pool.length ? nearest(pool, x) : null;
  };
  /** resolve an elevation zone by id, kind, or nearest zone matching direction ('down' | 'up') */
  const findZone = (name, x, dir) => {
    const zs = zones(); if (!zs.length) return null;
    if (name && isNaN(+name)) {
      const byId = zs.find(z => z.id === name); if (byId) return byId;
      const byKind = zs.filter(z => z.kind === name); if (byKind.length) return byKind.sort((a, c) => Math.abs((a.x + a.x2) / 2 - x) - Math.abs((c.x + c.x2) / 2 - x))[0];
      return null;
    }
    const pool = dir === 'down' ? zs.filter(z => z.elev < 0) : dir === 'up' ? zs.filter(z => z.elev > 0) : zs;
    if (!pool.length) return null;
    return pool.sort((a, c) => Math.abs((a.x + a.x2) / 2 - x) - Math.abs((c.x + c.x2) / 2 - x))[0];
  };
  /** nearest point on the edge of a zone (with optional inset) */
  const zoneRimX = (z, fromX, inset = 0) => {
    const mid = (z.x + z.x2) / 2, useLeft = fromX <= mid;
    return clamp(useLeft ? z.x + inset : z.x2 - inset, Math.min(z.x, z.x2) + Math.min(0, inset), Math.max(z.x, z.x2) - Math.min(0, inset));
  };
  /** where a person stands in the threshold of a door of the location, at the size that fits the door */
  const doorSpot = (d) => ({ depth: 0, zScale: clamp(d.h * 0.88 / (272 * k.sc), 0.4, 0.95), yOff: (d.y + 4 - k.floor) / k.sc });
  /** a free chair / sofa / bench / bed of the location: by name from anywhere, otherwise only one that is close */
  const findSeat = (id, place) => {
    const s = state[id], taken = (a) => Object.keys(state).some(i => i !== id && state[i].seatOn && Math.abs(state[i].seatOn - a.x) < 60);
    const named = place && place !== 'stool' && place !== 'floor', l = seats().filter(a => !taken(a) && (named ? place === 'seat' || a.type === place : place !== 'stool' && a.type !== 'bed' && Math.abs(a.x - s.x) < 190));
    const a = nearest(l, s.x); if (!a) { if (named) warn(`${where}: no free "${place}" in this location, ${id} sits on a stool`); return null; }
    const sc1 = chars[id].__scale ?? 1; let z = 1, y = 0;
    for (let i = 0; i < 4; i++) { y = (a.y - a.h + 64 * k.sc * z * sc1 - k.floor) / k.sc; z = clamp(1 + y / 420, 0.82, 1); }
    return { x: a.x, seatOn: a.x, ...(a.elev != null ? { elev: a.elev } : {}), ...(a.zone ? { zone: a.zone } : {}), layer: { depth: 0, zScale: z, yOff: y } };
  };
  /** nobody stops inside another person: the next free place beside them */
  const roomy = (id, x, yOff) => {
    const busy = (v) => others(id).find(i => !chars[i].__animal && Math.abs(state[i].yOff - yOff) < 30 && Math.abs(state[i].x - v) < 92 * (unit(i) + unit(id)) / 2);
    let o = busy(x); if (!o || x < 0 || x > k.bw) return x;
    const from = Math.sign(state[id].x - state[o].x) || 1;
    for (const d of [from, -from]) { let v = x, n = 0, q = o; while (q && n++ < 5) { v = state[q].x + d * 104 * (unit(q) + unit(id)) / 2; q = busy(v); } if (!q && v > 60 && v < k.bw - 60) return v; }
    return x;
  };
  const when = (v, d = 0) => { const n = +(v ?? d); return n <= 1 ? n * D : n; };                       // 0..1 = part of the beat, more = seconds
  /** state that is true for the whole beat (a prop carried in, a look) */
  const setAll = (id, f) => { for (const s of [state[id], s0[id], ...(tl[id] ?? []).flatMap(q => [q.from, q.to])]) Object.assign(s, clone(f)); };
  const push = (id, seg, change) => {
    seg.t0 = at(id); seg.t1 = seg.t0 + seg.d;
    seg.from = snap(id); Object.assign(state[id], change ?? {}); M.flags(state[id]); seg.to = snap(id);
    (tl[id] = tl[id] ?? []).push(seg); cur[id] = seg.t1; return seg;
  };
  const faceOf = (id) => {
    const s = state[id]; if (s.fdir) return s.fdir;
    const o = Object.keys(state).filter(i => i !== id && state[i].vis).sort((p, q) => Math.abs(state[p].x - s.x) - Math.abs(state[q].x - s.x))[0];
    return Math.sign(o ? state[o].x - s.x : k.bw / 2 - s.x) || 1;
  };
  /** the side with room to bend down: not into somebody standing there */
  const freeSide = (id) => { const d = faceOf(id), s = state[id], busy = (q) => Object.keys(state).some(i => i !== id && state[i].vis && (state[i].x - s.x) * q > 0 && Math.abs(state[i].x - s.x) < 170 * unit(id)); return busy(d) && !busy(-d) ? -d : d; };
  const styleOf = (id, arg) => {
    if (arg && M.GAITS[arg]) return arg;
    if (arg) warn(`${where}: unknown walking style "${arg}" (use ${Object.keys(M.GAITS).join(' ')})`);
    if (state[id].headProp) return 'load';
    const o = chars[id], e = b.face?.[id] ?? (b.by === id ? b.emotion : null);
    if (o.gait && M.GAITS[o.gait]) return o.gait;
    if (o.bodyProfile?.gait && M.GAITS[o.bodyProfile.gait] && o.bodyProfile.gait !== 'normal') return o.bodyProfile.gait;
    if (o.old || o.prop === 'stick') return 'old';
    if (e === 'angry') return 'angry';
    if (['sad', 'crying', 'sick', 'sleepy'].includes(e)) return 'tired';
    if (['happy', 'excited', 'laughing'].includes(e)) return 'happy';
    return ['child', 'baby', 'toddler'].includes(o.age) ? 'child' : 'normal';
  };
  const posture = (id, post, { sleep = false, place, to } = {}) => {
    const s = state[id], first = b.newScene && !(tl[id] ?? []).length && at(id) === 0;
    let bed = null;
    if (post === 'lie' || post === 'sit_up') {
      bed = s.bed ?? (post === 'lie' && place !== 'floor' && s.post === 'stand' ? findBed(id, place) : null);
      if (place === 'bed' && !bed) warn(`${where}: this location has no bed, ${id} lies on the floor`);
    }
    const f = { post, bed, vset: null, fdir: bed ? 1 : to === 'left' ? -1 : to === 'right' ? 1 : state[to] ? Math.sign(state[to].x - s.x) || 1 : faceOf(id), sleep };
    const seat = post === 'sit' && (s.post === 'stand' || first) && !s.ride && !chars[id].__animal ? findSeat(id, place) : null;
    if (seat && first) Object.assign(state[id], { x: seat.x, seatOn: seat.seatOn, ...(seat.elev != null ? { elev: seat.elev } : {}), ...(seat.zone ? { zone: seat.zone } : {}), back: layerOf(s) }, seat.layer);
    if (first) { Object.assign(state[id], f, bed ? { x: bed.x } : {}); M.flags(state[id]); s0[id] = snap(id); return; }   // a scene opens with people already seated / asleep
    if (bed && !s.bed && Math.abs(bed.x - s.x) > 30) move(id, { x: bed.x });
    if (seat) { const b0 = layerOf(s); move(id, { x: seat.x, depth: seat.layer, ...(seat.elev != null ? { elev: seat.elev } : {}), ...(seat.zone ? { zone: seat.zone } : {}) }); Object.assign(state[id], seat.layer, { x: seat.x, seatOn: seat.seatOn, ...(seat.elev != null ? { elev: seat.elev } : {}), ...(seat.zone ? { zone: seat.zone } : {}), back: b0 }); const l = tl[id] ?? []; if (l.length) l[l.length - 1].to = snap(id); else Object.assign(s0[id], snap(id)); }
    if (post !== 'sit' && s.seatOn) f.seatOn = null;
    if (s.post === post) { push(id, { kind: 'set', d: 0.001 }, { sleep }); return; }
    const p = M.FRONT.has(s.post) && M.FRONT.has(post) ? { d: post === 'sit' || s.post === 'sit' ? 0.85 : 1.1 } : M.bodyPath(s.post, post);
    push(id, { kind: 'post', d: p.d * (chars[id].old ? 1.45 : 1), keys: p.keys, dir: f.fdir, turnIn: M.FRONT.has(s.post) && s.vset !== 'side', turnOut: M.FRONT.has(post) }, f);
  };
  const standUp = (id) => { if (state[id].post !== 'stand') posture(id, 'stand'); };
  /** locomotion to x and/or another depth layer */
  function move(id, { x, depth, style, run, back, hide, d, extra, elev, zone }) {
    const s = state[id]; if (s.ride) getOff(id); standUp(id);
    if (!depth && s.back) depth = s.back; if (s.back) s.back = null;                                    // from the sofa or the door back to the own layer
    const u = depth ? (unit(id) + k.sc * depth.zScale * (chars[id].__scale ?? 1)) / 2 : unit(id), tx = x ?? s.x, dz = depth ? (depth.yOff - s.yOff) * k.sc * 3.2 : 0, dx = tx - s.x, dist = Math.hypot(dx, dz);
    if (dist < 8) return null;
    const G = M.GAITS[run ? 'run' : back ? 'back' : style ?? styleOf(id)], inDepth = Math.abs(dz) > Math.abs(dx) * 1.1;
    const sgn = Math.sign(dx) || 1, fdir = back ? -sgn : sgn, prev = (tl[id] ?? []).slice(-1)[0], offstage = s.x < -100 || s.x > k.bw + 100;
    const cont = !inDepth && prev && prev.kind === 'move' && prev.view === 'side' && prev.dir === fdir && Math.abs(prev.t1 - at(id)) < 0.01;
    if (cont) prev.turnOut = false;
    if (!inDepth && !(extra?.grp) && !extra?.stairs) { // people in the way: walk around them, nearer to the camera
      const yEnd = depth?.yOff ?? s.yOff, av = others(id).filter(i => !chars[i].__animal && (state[i].x - s.x) * sgn > 40 * u && (tx - state[i].x) * sgn > 40 * u && Math.abs(s.yOff + (yEnd - s.yOff) * (state[i].x - s.x) / (dx || 1) - state[i].yOff) < 20).map(i => ({ x: state[i].x, w: 150 * u }));
      if (av.length) extra = { ...(extra ?? {}), avoid: av };
    }
    const turnIn = !offstage && !cont && !(s.vset === 'side' && s.fdir === fdir), far = dist / (G.speed * u);
    // somebody who starts from standing gets ready first: a moment longer, not a faster walk
    const ant = !offstage && !cont && d === undefined && !back && !extra?.load && !extra?.stairs && far > 0.5 ? (G.run ? 0.34 : 0.28) : 0, dur = d ?? Math.max(0.5, far) + ant;
    return push(id, { kind: 'move', view: inDepth ? (dz > 0 !== !!back ? 'front' : 'back') : 'side', d: dur, dist: dist / u, G, dir: fdir, back,
      ...(ant ? { antF: ant / dur, antK: G.run ? 1.35 : G === M.GAITS.angry ? 1.2 : [M.GAITS.old, M.GAITS.tired, M.GAITS.load, M.GAITS.limp].includes(G) ? 0.55 : 1 } : {}),
      turnIn, turnOut: !hide, ...(extra ?? {}) },
      { x: tx, vset: null, fdir, ...(depth ?? {}), ...(elev !== undefined ? { elev } : {}), ...(zone !== undefined ? { zone } : {}), ...(hide ? { vis: false } : {}) });
  }
  /** "900", "b", "left", "900@back", "@front" -> { x, depth }. Next to a person = talking distance, on their layer */
  const target = (spec, id) => {
    if (spec === undefined || spec === '') return { x: state[id].home };
    const [p, dk] = String(spec).split('@'), depth = depthOf(dk) ?? depthOf(p);
    if (dk && !depthOf(dk)) warn(`${where}: unknown depth "@${dk}" (use back, mid, front or d0.8)`);
    if (depthOf(p) || p === '') return { depth };
    if (state[p]) { const o = state[p]; return { x: o.x - (Math.sign(o.x - state[id].x) || 1) * 190 * k.sc, depth: depth ?? (o.yOff !== state[id].yOff ? layerOf(o) : undefined) }; }
    if (isNaN(+p) && !/^(farleft|left|center|right|farright|slot\d)$/.test(p)) warn(`${where}: unknown position "${p}"`);
    return { x: !isNaN(+p) ? +p : posX(k, p, 0), depth };
  };
  /** target(), but never on top of somebody */
  const spot = (spec, id) => { const t = target(spec, id); return t.x === undefined ? t : { ...t, x: roomy(id, t.x, t.depth?.yOff ?? (state[id].back ?? state[id]).yOff) }; };
  const sync = (a, c) => { const t = Math.max(at(a), at(c)); cur[a] = t; cur[c] = t; };
  /** walk up to someone, `gap` body units away, on the same layer */
  const approach = (id, bb, gap) => { const o = state[bb], dir = Math.sign(o.x - state[id].x) || 1; move(id, { x: o.x - dir * gap * (unit(id) + unit(bb)) / 2, depth: o.yOff !== state[id].yOff ? layerOf(o) : undefined, style: ['tired', 'sad'].includes(styleOf(id)) ? 'normal' : undefined }); sync(id, bb); };
  /** the location's own door, opened and closed by the film */
  const useDoor = (id, d, o) => { if (!d.open) addItem(id, { kind: 'envdoor', door: d, ...o }); };
  const vehOf = (id) => items.filter(i => i.si === b.si && i.kind === 'veh' && i.t1 === Infinity && Object.values(i.riders).includes(id)).slice(-1)[0];
  function getOff(id) {
    const s = state[id], R0 = s.ride, it = vehOf(id); if (!R0) return;
    const seg = push(id, { kind: 'act', act: 'dismount', d: 0.8, dir: R0.dir, ride: R0, turnOut: true }, { ride: null, fdir: R0.dir, yOff: s.yOff + 16, zScale: s.zScale * 1.02 });
    if (it && R0.role === 'driver') { it.until = seg; it.frac = 0; addItem(id, { ...it, until: undefined, kind: 'veh', dir: R0.dir, dir0: R0.dir, x: seg.from.x, yOff: seg.from.yOff, zScale: seg.from.zScale, q: R0.q ?? 0, parked: true, since: seg, sinceFrac: 0, t1: Infinity }); }
  }
  const openItem = (name) => items.filter(i => i.si === b.si && i.t1 === Infinity && i.name === name).slice(-1)[0];
  const addItem = (id, it) => { const o = { si: b.si, u: unit(id), yOff: state[id].yOff, zScale: state[id].zScale, t0: b.T0, t1: Infinity, ...it }; items.push(o); return o; };
  const setHold = (id, pr) => { if ((tl[id] ?? []).some(s => s.act)) push(id, { kind: 'set', d: 0.001 }, { prop: pr }); else setAll(id, { prop: pr }); };
  const knownProp = (name) => { if (!PROPS[name]) warn(`${where}: unknown prop "${name}"`); };

  /** two or three people on one clock (see duets.js): "help_up:a,b"  "carry_log:a,b>900"  "give_weapon:a,b:axe" */
  function duet(name, parts, a1, a2, rhs, raw) {
    const sp = DUETS[name], order = sp.order ?? ['a', 'b'], who = {}, ids = [...parts];
    if (ids.length < order.length && rhs !== undefined) for (const x of rhs.split(',')) if (state[x] && !ids.includes(x)) { ids.push(x); rhs = undefined; }      // "help_up:a>b" is the same as "help_up:a,b"
    if (ids.length < order.length && state[a1]) { ids.push(a1); a1 = a2; a2 = undefined; }
    order.forEach((r, i) => { need(ids[i], raw); who[r] = ids[i]; });
    if (new Set(Object.values(who)).size < order.length) { warn(`${where}: "${raw}" needs ${order.length} different people`); return; }
    if (Object.values(who).some(i => chars[i].__animal)) { warn(`${where}: "${raw}" is for people, not animals`); return; }
    const { a, b: z, c } = who, all = Object.values(who), A = state[a], Z = state[z], uu = (unit(a) + unit(z)) / 2;
    for (const i of all) { if (!state[i].vis) warn(`${where}: "${raw}": ${i} is not in the picture yet (enter first)`); if (state[i].ride) getOff(i); }
    // which way a looks, and where a has to stand
    let dist = 0, fwd = Math.sign(Z.x - A.x) * (Math.sign(sp.gap) || 1) || 1;
    if (sp.travel) { const to = rhs !== undefined ? target(rhs, a).x : undefined; if (to !== undefined && Math.abs(to - A.x) > 40) { fwd = Math.sign(to - A.x) * sp.travel.dir; } dist = to !== undefined ? Math.abs(to - (Z.x - fwd * sp.gap * uu)) / uu : sp.travel.dist; }
    else if (sp.glide && rhs !== undefined) { const to = target(rhs, a).x; if (to !== undefined) fwd = Math.sign(to - A.x) || fwd; }
    if (sp.depth === 'water' && k.waterY) { const L0 = { yOff: (k.waterY - k.floor) / k.sc, zScale: 0.84, depth: 0 }; for (const i of all) { if (b.newScene && !(tl[i] ?? []).length) { Object.assign(state[i], L0); Object.assign(s0[i], L0); } else warn(`${where}: "${raw}": start the boat scene with it, so nobody walks on the water`); } }
    const post = (i, r) => sp.keep && ['sit', 'floor'].includes(state[i].post) ? state[i].post : sp.start?.[r] ?? 'stand', fresh = (i) => b.newScene && !(tl[i] ?? []).length && at(i) === 0;
    let xa = Z.x - fwd * sp.gap * uu; const lo = 70, hi = k.bw - 70;
    if (!sp.travel && !sp.glide && (xa < lo || xa > hi)) { const nx = clamp(xa, lo, hi) - xa; if (fresh(z)) { Z.x += nx; Object.assign(s0[z], { x: Z.x }); } else if (Math.abs(nx) > 8) move(z, { x: Z.x + nx }); xa += nx; }
    const low = (i) => ['lie', 'floor', 'sit_up'].includes(state[i].post);
    if (low(z) && post(z, 'b') === 'floor' && state[z].post !== 'floor') posture(z, 'floor', { to: a });
    if (sp.at0 && fresh(a) && fresh(z)) Object.assign(A, { x: xa, ...layerOf(Z) }), Object.assign(s0[a], snap(a));
    else {
      const near = Math.abs(xa - A.x), y = A.yOff !== Z.yOff;
      if (near > 10 * uu || y) { standUp(a); move(a, { x: xa, depth: y ? layerOf(Z) : undefined, back: near < 70 * uu && (xa - A.x) * fwd < 0 && !y, style: ['tired', 'sad'].includes(styleOf(a)) ? 'normal' : undefined }); }
    }
    if (c && Math.abs(state[c].x - (xa + Z.x) / 2) > 12) move(c, { x: (xa + Z.x) / 2, depth: state[c].yOff !== Z.yOff ? layerOf(Z) : undefined });
    if (!sp.at0) for (const r of order) { const i = who[r], w = post(i, r); if (state[i].post === w) continue; if (fresh(i) && w !== 'stand') { Object.assign(state[i], { post: w, bed: null, fdir: r === 'b' && !sp.same ? -fwd : fwd }); M.flags(state[i]); s0[i] = snap(i); } else if (!['kneel', 'squat'].includes(w)) posture(i, w); }
    else for (const r of order) if (fresh(who[r]) && sp.start?.[r]) { state[who[r]].post = sp.start[r]; M.flags(state[who[r]]); s0[who[r]] = snap(who[r]); }
    for (const i of all) sync(all[0], i); for (const i of all) sync(all[0], i);
    const pr = sp.prop ? { name: a1 && PROPS[a1] ? a1 : (sp.end?.b?.prop === null && Z.prop?.name) || (sp.end?.a?.prop === null && A.prop?.name) || sp.prop, value: a2 } : null;
    if (sp.prop && a1 && !PROPS[a1]) knownProp(a1);
    const need2 = dist && sp.travel ? dist / sp.travel.v : 0, base = sp.d + need2, segs = [], glide = sp.glide ? Math.min(sp.glide * Math.max(sp.d, D - at(a)), Math.max(60, ((fwd > 0 ? k.bw - 330 * uu : 330 * uu) - A.x) * fwd / uu)) : 0;
    const w0 = { x0: state[a].x, unit: (unit(a) + unit(z)) / 2, fwd, ids: who };
    for (const r of order) {
      const i = who[r], st = state[i], e = sp.end?.[r] ?? {}, dir = r === 'b' && !sp.same ? -fwd : fwd, ks = sp[r].keys, lastX = ks[ks.length - 1][2].x * (r === 'b' && !sp.same ? -1 : 1) + dist * (sp.travel?.dir ?? 0) + glide;
      const p1 = e.post ?? (sp.keep ? st.post : 'stand'), f = { post: p1, fdir: e.turn ? -dir : dir, vset: null, bed: null, sleep: !!e.sleep, x: st.x + fwd * lastX * uu, ...(e.vis === false ? { vis: false } : {}) };
      if (e.prop !== undefined) f.prop = e.prop === true ? pr : e.prop ? { name: e.prop } : null;
      segs.push(push(i, { kind: 'act', act: 'duet', duet: name, role: r, d: base, base, dir, fwd, unit: uu, w0, other: r === 'a' ? z : a, prop: pr, arg: a1, trav: dist ? { dist: dist * sp.travel.dir } : null, glide, front: sp.view === 'front', turnIn: M.FRONT.has(st.post) && st.vset !== 'side' && !low(i) && !sp.at0, turnOut: M.FRONT.has(p1) && e.vis !== false }, f));
    }
    const lead = segs[0], put = (art, x, y, o) => items.push({ si: b.si, kind: 'duetset', art, x, y, u: uu, dir: fwd, t0: b.T0, t1: Infinity, ...o });
    const wx = (tg) => tg[0] === 'm' ? [(w0.x0 + state0x(segs[1])) / 2 + fwd * tg[1] * uu, tg[2] * uu] : [w0.x0 + fwd * tg[1] * uu, tg[2] * uu];
    function state0x(s) { return s.from.x; }
    for (const [art, tg, ev] of sp.set ?? []) { const [x, y] = wx(tg); put(art, x, k.floor + (A.yOff ?? 0) * k.sc + y, { span: ['hole', 'trench', 'mound'].includes(art) ? 1 : 0, segSet: lead, evTau: ev }); }
    if (sp.leave) { const [art, tg, rot] = sp.leave, mv = dist * (sp.travel?.dir ?? 0) * fwd * uu, [x, y] = wx(tg); put(art, x + mv, k.floor + (A.yOff ?? 0) * k.sc + y, { rot, since: lead }); }
    duetsNow.push({ sp, segs, who, face: sp.face ?? {} });
    if (sp.loop || (sp.hold !== undefined && !sp.travel)) groupHold.push(segs);
  }
  const queue = [].concat(b.do ?? []);
  for (let qi = 0; qi < queue.length; qi++) {
    const raw = queue[qi];
    const [verb, ...rest] = raw.split(':');
    const spec = rest[0] ?? '', gt = spec.indexOf('>'), lhs = gt < 0 ? spec : spec.slice(0, gt);
    let rhs = gt < 0 ? undefined : spec.slice(gt + 1), a1 = rest[1], a2 = rest[2];
    if (rhs === undefined && !verb.startsWith('enter')) { if (a1?.includes('>')) [a1, rhs] = a1.split('>'); else if (a2?.includes('>')) [a2, rhs] = a2.split('>'); }      // "walk:a:sad>900" = "walk:a>900:sad"
    const parts = lhs.split(','), id = parts[0];
    if (!VERBS.has(verb)) { warn(`${where}: unknown action "${verb}" in "${raw}", ignored. Did you mean "${near(verb)}"?`); continue; }
    if (COMBO.includes(verb)) { // "~-0.5" below = seconds from where that person's own clock stands after the action
      const who = need(id, raw) && id, o = parts[1], L = [];
      if (verb === 'bonk') { need(o, raw); L.push(`shove:${id},${o}:fall`, `impact:${o}:~-1.1`, ...(a1 && isNaN(+a1) ? [`pop:${o}:${a1}:~-1.05`] : []), `stars:${o}:~-0.55`, `dust:${o}:~-0.25`); b.toon = b.toon ?? true; }
      else if (verb === 'crash') { L.push(`run:${id}${rhs !== undefined ? '>' + rhs : ''}`, 'fall:' + id, `impact:${id}:~-1.15`, ...(a1 ? [`pop:${id}:${a1}:~-1.1`] : []), `stars:${id}:~-0.5`, `dust:${id}:~-0.25`); b.toon = b.toon ?? true; }
      else if (verb === 'slip') L.push('fall:' + id + (a1 ? ':' + a1 : ''), ...(a2 ? [`pop:${id}:${a2}:~-0.35`] : []), `dust:${id}:~-0.28`, `stars:${id}:~-0.2`);
      else if (verb === 'chase') { // chase:a,b>x : b runs off to x, a runs after him
        need(o, raw); const x = rhs !== undefined ? spot(rhs, o).x : (Math.sign(state[o].x - state[id].x) >= 0 ? k.bw + 240 : -240), dr = Math.sign(x - state[id].x) || 1;
        L.push(`run:${o}>${Math.round(x)}`, `run:${id}>${Math.round(clamp(x - dr * 150 * (unit(id) + unit(o)) / 2, -240, k.bw + 240))}`); b.toon = b.toon ?? true;
      }
      else if (verb === 'chase_crowd') { // the same through a crowd: whoever stands in between jumps aside
        need(o, raw); const x = rhs !== undefined ? spot(rhs, o).x : (Math.sign(state[o].x - state[id].x) >= 0 ? k.bw + 240 : -240), x0 = state[id].x, sp = M.GAITS.run.speed * unit(id);
        for (const i of others(id)) if (i !== o && !chars[i].__animal && (state[i].x - x0) * (x - x0) > 0 && Math.abs(state[i].x - x0) < Math.abs(x - x0)) L.push(`react:${i}:recoil:${Math.min(D * 0.8, Math.max(1.01, Math.abs(state[i].x - x0) / sp)).toFixed(2)}`);
        L.push(`run:${o}>${Math.round(x)}`, `run:${id}>${Math.round(clamp(x - (Math.sign(x - x0) || 1) * 118 * (unit(id) + unit(o)) / 2, -240, k.bw + 240))}`); b.toon = b.toon ?? true;
        L.push(`speedlines:${o}:0.4:${Math.max(1, D - 1).toFixed(1)}`);
      }
      else if (verb === 'turn_away') { // a last look, then the back, and off with slow steps
        const from = o && state[o] ? state[o].x : k.bw / 2, dr = Math.sign(state[id].x - from) || -1; if (o) need(o, raw);
        L.push(`face:${id}>${o && state[o] ? o : dr > 0 ? 'left' : 'right'}`, `wait:${id}:0.7`, `walk:${id}:tired>${rhs ?? Math.round(clamp(state[id].x + dr * 420 * unit(id), 90, k.bw - 90))}`);
      }
      else if (verb === 'zip_out') { const dr = faceOf(id); L.push(`dust:${id}:~0.05`, `speedlines:${id}:~0.1:0.9`, dr > 0 ? `run_right:${id}` : `run_left:${id}`, ...(a1 ? [`pop:${id}:${a1}:~-0.5`] : [])); }
      queue.splice(qi + 1, 0, ...L); continue;
    }
    if (verb === 'then' || (verb === 'wait' && !state[id])) {
      const gest = anim.filter(g => g.open).map(g => g.t0 + 1.2);
      floorT = Math.max(floorT, ...Object.values(cur), ...gest) + (verb === 'wait' ? +(id || 0.5) : 0); continue;
    }
    if (STAGE.includes(verb)) {
      stageFx.push(verb);
      if (verb === 'cam_shake') b.shake = true;
      if (verb === 'brake') {
        const dir = id === 'left' ? -1 : 1;
        const tAt = a1 !== undefined ? when(a1, 0.25) : (id && id !== 'right' && id !== 'left' && !isNaN(+id) ? when(id, 0.25) : 0.25);
        b.brake = { dir, at: tAt }; b.shake = true;
      }
      if (verb === 'bus_depart') { b.busDepart = id !== undefined ? when(id, 0.42) : 0.42; }
      continue;
    }
    if (verb === 'prop') { stageFx.push(id || a1 || 'steam_rise'); continue; }
    const st = need(id, raw);
    if (TOONFX.includes(verb)) { // dust:a[:at]  speedlines:a[:at[:dur]]  stars:a[:at]  impact:a[:at]  pop:a:ঠাস![:at]
      const e = { kind: verb, id }; let k = 1;
      if (verb === 'pop') { e.text = a1 || 'ধুম!'; k = 2; }
      const atArg = [a1, a2][k - 1], durArg = [a1, a2][k];
      if (typeof atArg === 'string' && atArg[0] === '~') { e.at = Math.max(0, at(id) + +atArg.slice(1)); e.rel = true; } else e.at = when(atArg, verb === 'speedlines' ? 0 : 0.35); if (verb === 'speedlines' && durArg !== undefined && !isNaN(+durArg)) e.dur = +durArg;
      e.seed = (b.toonFx.length + 1) * 3 + id.length;
      b.toonFx.push(e); continue;
    }
    if (DUETS[verb]) { duet(verb, parts, a1, a2, rhs, raw); continue; }
    if (POSTURE[verb]) { if (!chars[id].__animal) posture(id, POSTURE[verb], { sleep: verb === 'sleep', place: a1, to: rhs }); continue; }
    switch (verb) {
      case 'wait': cur[id] = at(id) + +(a1 ?? 0.5); break;
      case 'enter': case 'enter_left': case 'enter_right': {
        if ((a1 ?? '').split('>')[0] === 'door' && doors().length) { // out of the door of the location
          const d = nearest(doors(), st.home), to = (a1.split('>')[1] ?? rhs), sp = doorSpot(d), own = st.layer ?? { depth: 1, zScale: 1, yOff: 0 };
          Object.assign(st, { x: d.x, vis: false, post: 'stand', vset: null, bed: null, back: null, ...sp }); M.flags(st); if (!(tl[id] ?? []).length) s0[id] = snap(id);
          const w = push(id, { kind: 'set', d: 0.4 }); const t = to !== undefined ? target(to, id) : { x: st.home }, dep = t.depth ?? own; st.vis = true; w.to = { ...snap(id), vis: false };
          move(id, { x: roomy(id, t.x ?? st.home, dep.yOff), depth: dep, style: styleOf(id, a2) });
          useDoor(id, d, { openAt: [w, 0], closeAt: [tl[id][tl[id].length - 1], 0.42] }); break;
        }
        const opt = a1 ?? '', from = verb === 'enter_left' ? 'left' : verb === 'enter_right' ? 'right' : (rhs ?? (opt || 'left')).split('>')[0], to = opt.includes('>') ? opt.split('>')[1] : undefined;
        Object.assign(st, { x: from === 'right' ? k.bw + 220 : -220, vis: true, post: 'stand', vset: null, bed: null }); M.flags(st);
        if (!(tl[id] ?? []).length) s0[id] = snap(id);
        const t = to !== undefined ? target(to, id) : { x: st.home }; if (t.x < 0 || t.x > k.bw) t.x = st.home;
        t.x = roomy(id, t.x, t.depth?.yOff ?? st.yOff);
        const nat = Math.abs(t.x - st.x) / unit(id), style = styleOf(id, a2), slow = !a2 && nat / M.GAITS[style].speed > D;      // a long way in: no dawdling off screen
        move(id, { ...t, style: slow && M.GAITS[style].speed < 170 ? 'normal' : style, d: Math.max(0.5, Math.min(nat / M.GAITS[style].speed, Math.max(D - at(id), 1) * 0.85)) }); break;
      }
      case 'exit': case 'exit_left': case 'exit_right': {
        if (verb === 'exit' && a1 === 'door' && doors().length) {
          const d = nearest(doors(), st.x), sp = doorSpot(d);
          move(id, { x: d.x, depth: { ...sp, yOff: sp.yOff + 26, zScale: sp.zScale * 1.05 }, style: styleOf(id, a2) });
          const seg = move(id, { x: d.x, depth: sp, hide: true, d: 0.75 }) ?? push(id, { kind: 'set', d: 0.3 }, { vis: false });
          const pv = tl[id][tl[id].length - 2]; useDoor(id, d, { openAt: [pv ?? seg, pv ? 0.8 : 0], closeAt: [seg, 0.95] }); break;
        }
        const dir = verb === 'exit_left' ? 'left' : verb === 'exit_right' ? 'right' : (a1 ?? 'right');
        move(id, { x: dir === 'left' ? -260 : k.bw + 260, hide: true, style: styleOf(id, a2) }); break;
      }
      case 'walk': move(id, { ...spot(rhs, id), style: styleOf(id, a1) }); break;
      case 'backstep': move(id, { ...(rhs ? target(rhs, id) : { x: st.x - faceOf(id) * 110 * unit(id) }), back: true }); break;
      case 'come': move(id, { ...(rhs ? target(rhs, id) : {}), depth: depthOf(a1) ?? depthOf(st.zScale >= 1.08 ? 'd1.3' : 'front'), style: styleOf(id) }); break;
      case 'away': move(id, { ...(rhs ? target(rhs, id) : {}), depth: depthOf(a1) ?? depthOf(st.zScale <= 0.84 ? 'd0.65' : 'back'), style: styleOf(id) }); break;
      case 'run': move(id, { ...spot(rhs, id), run: true }); break;
      case 'run_left': case 'run_right': move(id, { x: verb === 'run_left' ? -240 : k.bw + 240, run: true, hide: true }); break;
      case 'pace': { // up and down until the beat ends
        standUp(id);
        const u = unit(id), half = 50 * u, x0 = st.x, sp = M.GAITS[styleOf(id)].speed * u;
        let to = x0 + faceOf(id) * half;
        for (let i = 0; i < 60; i++) {
          const d = Math.max(0.6, Math.abs(to - st.x) / sp);
          if (at(id) + d > D - 0.1 || !move(id, { x: to, d })) break;
          cur[id] += 0.18; to = to > x0 ? x0 - half : x0 + half;
        }
        break;
      }
      case 'walk_with': case 'walk_hand': case 'support': { // side by side, in step; support = holding up someone weak
        const c = parts[1], sup = verb === 'support'; need(c, raw); standUp(id); standUp(c); sync(id, c);
        const gap = (sup ? 46 : verb === 'walk_hand' ? 80 : 100) * (unit(id) + unit(c)) / 2, sd = Math.sign(state[c].x - st.x) || 1;
        if (Math.abs(Math.abs(state[c].x - st.x) - gap) > 20 || st.yOff !== state[c].yOff) { move(c, { x: st.x + sd * gap, depth: layerOf(st) }); sync(id, c); }
        const t = target(rhs, id), off = state[c].x - st.x, gs = (i) => sup ? (i === c ? 'limp' : 'tired') : styleOf(i, a1), sp = Math.min(...[id, c].map(i => M.GAITS[gs(i)].speed * unit(i)));
        const dz = t.depth ? (t.depth.yOff - st.yOff) * k.sc * 3.2 : 0, d = Math.max(0.5, Math.hypot((t.x ?? st.x) - st.x, dz) / sp), grp = raw + b.si + b.bi;
        const tx = t.x ?? st.x;
        const both = [];
        for (const [i, o, other] of [[id, 0, c], [c, off, id]]) both.push(move(i, { x: tx + o, depth: t.depth, d, style: gs(i), extra: { grp, ...(verb === 'walk_hand' ? { hand: other } : {}), ...(sup ? { support: other, weak: i === c } : {}) } }));
        if (d > 1 && both.every(q => q?.turnIn)) for (const q of both) { q.antF = Math.min(0.2, 0.28 / d); q.antK = sup ? 0.4 : 0.8; }      // they set off together or not at all
        break;
      }
      case 'climb': { // "climb:a>1200" goes up a flight of steps, "climb:a:down" comes back to the ground
        standUp(id);
        const u = unit(id), old = items.find(i => i.si === b.si && i.kind === 'stairs' && i.t1 === Infinity);
        if (a1 === 'down' || st.elev > 0) {
          if (!old || !(st.elev > 0)) { warn(`${where}: "${raw}": ${id} is not on any stairs`); break; }
          const top = old.x0 + old.dir * old.half * old.n;
          if (Math.abs(top - st.x) > 8) move(id, { x: top });
          move(id, { x: old.x0, style: 'climb', elev: 0, extra: { stairs: { it: old, unit: u } } }); break;
        }
        const x1 = rhs === undefined ? st.x + faceOf(id) * 190 * u : target(rhs, id).x, dx = x1 - st.x, n = Math.max(2, Math.round(Math.abs(dx) / (31 * u)));
        const it = addItem(id, { kind: 'stairs', x0: st.x, dir: Math.sign(dx) || 1, half: Math.abs(dx) / n, n, rise: 17 * u });
        move(id, { x: x1, style: 'climb', elev: n * it.rise, extra: { stairs: { it, unit: u } } }); break;
      }
      case 'descend': { // "descend:a[:pit][>x]" or "descend:a:120" lowers into a pit zone or steps down from a raised platform
        standUp(id);
        const u = unit(id), curElev = st.elev ?? 0, curZ = st.zone ? findZone(st.zone, st.x) : null;
        const explicitNum = a1 !== undefined && !isNaN(+a1) ? Math.abs(+a1) : null;
        const wantsDownToGround = !a1 && curElev > 4;
        const z = wantsDownToGround ? null : (a1 && isNaN(+a1) ? findZone(a1, st.x, 'down') : (!explicitNum ? findZone(null, st.x, 'down') : null));
        if (a1 && isNaN(+a1) && !z) warn(`${where}: unknown zone "${a1}" in "${raw}" (known: ${zones().map(q => q.id).join(', ') || 'none'})`);
        if (z) {
          const targetElev = z.elev, targetYOff = z.yOff ?? st.yOff;
          const rimX = zoneRimX(z, st.x, -42 * u);
          const insideX = rhs !== undefined ? clamp(target(rhs, id).x, z.x + 28 * u, z.x2 - 28 * u) : clamp(zoneRimX(z, st.x, 82 * u), z.x + 28 * u, z.x2 - 28 * u);
          const dir = Math.sign(insideX - st.x) || faceOf(id);
          if (st.zone !== z.id && Math.abs(st.x - rimX) > 36 * u && (st.x < z.x - 10 || st.x > z.x2 + 10)) move(id, { x: rimX });
          const drop = Math.max(20, Math.abs(curElev - targetElev));
          push(id, { kind: 'act', act: 'descend', d: clamp(0.85 + drop / 260, 0.9, 1.85), dir, zone: z.id, turnIn: true, turnOut: true },
            { x: insideX, fdir: dir, elev: targetElev, yOff: targetYOff, zone: z.id, vset: null });
        } else {
          const targetElev = wantsDownToGround ? 0 : curElev - (explicitNum ?? 110);
          const targetX = rhs !== undefined ? target(rhs, id).x : (wantsDownToGround && curZ ? zoneRimX(curZ, st.x, -56 * u) : st.x + faceOf(id) * 44 * u);
          const dir = Math.sign(targetX - st.x) || faceOf(id);
          const drop = Math.max(20, Math.abs(curElev - targetElev));
          push(id, { kind: 'act', act: 'descend', d: clamp(0.85 + drop / 260, 0.9, 1.85), dir, turnIn: true, turnOut: true },
            { x: targetX, fdir: dir, elev: targetElev, yOff: wantsDownToGround ? 0 : st.yOff, zone: targetElev === 0 ? null : st.zone ?? null, vset: null });
        }
        break;
      }
      case 'climb_out': { // "climb_out:a[>x]" hoists up out of a pit or lowered zone back onto ground level (elev = 0)
        standUp(id);
        const u = unit(id), curElev = st.elev ?? 0;
        if (curElev >= -4 && !st.zone) { warn(`${where}: "${raw}": ${id} is not in a lowered zone or pit`); break; }
        const curZ = st.zone ? findZone(st.zone, st.x) : findZone(null, st.x, 'down');
        const dstX = rhs !== undefined ? target(rhs, id).x : (curZ ? zoneRimX(curZ, st.x, -76 * u) : st.x + faceOf(id) * 90 * u);
        if (curZ) {
          const exitSide = dstX <= (curZ.x + curZ.x2) / 2 ? curZ.x : curZ.x2;
          const insideEdge = exitSide + (dstX <= (curZ.x + curZ.x2) / 2 ? 54 * u : -54 * u);
          if (Math.abs(st.x - insideEdge) > 36 * u) move(id, { x: clamp(insideEdge, curZ.x + 24 * u, curZ.x2 - 24 * u) });
        }
        const dir = Math.sign(dstX - st.x) || faceOf(id);
        const rise = Math.max(24, Math.abs(curElev));
        push(id, { kind: 'act', act: 'climb_out', d: clamp(1.0 + rise / 210, 1.05, 2.0), dir, turnIn: true, turnOut: true },
          { x: dstX, fdir: dir, elev: 0, yOff: 0, zone: null, vset: null });
        break;
      }
      case 'step_up': case 'ascend': { // "step_up:a[:veranda][>x]" or "ascend:a[:zone|elev][>x]" raises onto a plinth/platform/stairs
        standUp(id);
        const u = unit(id), curElev = st.elev ?? 0, isStep = verb === 'step_up';
        const explicitNum = a1 !== undefined && !isNaN(+a1) ? Math.abs(+a1) : null;
        const wantsGround = !a1 && curElev < -4;
        const z = wantsGround ? null : (a1 && isNaN(+a1) ? findZone(a1, st.x, 'up') : (!explicitNum ? findZone(null, st.x, 'up') : null));
        if (a1 && isNaN(+a1) && !z) warn(`${where}: unknown zone "${a1}" in "${raw}" (known: ${zones().map(q => q.id).join(', ') || 'none'})`);
        if (z) {
          const targetElev = z.elev, targetYOff = z.yOff ?? st.yOff;
          const rimX = zoneRimX(z, st.x, -44 * u);
          const insideX = rhs !== undefined ? clamp(target(rhs, id).x, z.x + 28 * u, z.x2 - 28 * u) : clamp(zoneRimX(z, st.x, 86 * u), z.x + 28 * u, z.x2 - 28 * u);
          const dir = Math.sign(insideX - st.x) || faceOf(id);
          if (st.zone !== z.id && Math.abs(st.x - rimX) > 36 * u && (st.x < z.x - 10 || st.x > z.x2 + 10)) move(id, { x: rimX });
          const rise = Math.max(16, Math.abs(targetElev - curElev));
          push(id, { kind: 'act', act: isStep || rise < 52 ? 'step_up' : 'ascend', d: clamp((isStep ? 0.72 : 0.95) + rise / 240, 0.75, 1.9), dir, zone: z.id, turnIn: true, turnOut: true },
            { x: insideX, fdir: dir, elev: targetElev, yOff: targetYOff, zone: z.id, vset: null });
        } else {
          const targetElev = wantsGround ? 0 : curElev + (explicitNum ?? (isStep ? 36 : 84));
          const targetX = rhs !== undefined ? target(rhs, id).x : st.x + faceOf(id) * (isStep ? 46 : 74) * u;
          const dir = Math.sign(targetX - st.x) || faceOf(id);
          const rise = Math.max(16, Math.abs(targetElev - curElev));
          push(id, { kind: 'act', act: isStep || rise < 52 ? 'step_up' : 'ascend', d: clamp((isStep ? 0.72 : 0.95) + rise / 240, 0.75, 1.9), dir, turnIn: true, turnOut: true },
            { x: targetX, fdir: dir, elev: targetElev, yOff: wantsGround ? 0 : st.yOff, zone: targetElev === 0 ? null : st.zone ?? null, vset: null });
        }
        break;
      }
      case 'push': case 'pull': {
        standUp(id);
        const name = a1 ?? 'cardboard_box', u = unit(id), side = verb === 'pull' ? -1 : 1, t = target(rhs, id), it = openItem(name); knownProp(name);
        const dir = Math.sign(t.x - (it ? it.x : st.x)) || 1, reach = dir * side * 130 * u;
        if (it) move(id, { x: it.x - reach });
        const first = it ?? addItem(id, { kind: 'load', name, value: a2, x: st.x + reach });
        const seg = move(id, { x: t.x, style: verb, extra: { load: { name, pull: side < 0, value: a2 } } });
        if (seg) { first.until = seg; addItem(id, { kind: 'load', name, value: a2, x: t.x + reach, since: seg }); }
        break;
      }
      case 'jump': {
        standUp(id); const t = rhs ? target(rhs, id) : { x: st.x }, x = t.x ?? st.x, fdir = Math.sign(x - st.x) || faceOf(id);
        push(id, { kind: 'act', act: 'jump', d: 0.95, dir: fdir, h: a1 ? +a1 : undefined, turnIn: true, turnOut: true }, { x, fdir, ...(t.depth ?? {}) }); break;
      }
      case 'fall': { // backwards; "left" / "right" = the side the head lands on
        standUp(id); if (st.prop) { const dp = st.prop; addItem(id, { name: dp.name, value: dp.value, x: st.x + faceOf(id) * 60 * unit(id), dropOf: id }); }   // what was in the hand ends up on the ground
        const fdir = a1 === 'left' ? 1 : a1 === 'right' ? -1 : faceOf(id);
        push(id, { kind: 'act', act: 'fall', d: 1.15, dir: fdir, turnIn: true }, { post: 'lie', prop: null, bed: null, fdir, vset: null, sleep: false });
        const it = items[items.length - 1]; if (it?.dropOf === id) { delete it.dropOf; it.since = tl[id][tl[id].length - 1]; it.frac = 0.3; }
        break;
      }
      case 'faint': { // dizzy hand to forehead, knees buckle, slumps unconscious onto floor
        standUp(id); if (st.prop) { const dp = st.prop; addItem(id, { name: dp.name, value: dp.value, x: st.x + faceOf(id) * 48 * unit(id), dropOf: id }); }
        const fdir = a1 === 'left' ? 1 : a1 === 'right' ? -1 : faceOf(id);
        push(id, { kind: 'act', act: 'faint', d: 1.75, dir: fdir, turnIn: true }, { post: 'lie', prop: null, bed: null, fdir, vset: null, sleep: true });
        const it = items[items.length - 1]; if (it?.dropOf === id) { delete it.dropOf; it.since = tl[id][tl[id].length - 1]; it.frac = 0.45; }
        break;
      }
      case 'lean': { // anchor-locked lean onto real pillar / door frame / window edge (walks to it if far)
        const targetArg = a1 || rhs;
        const anc = findEdgeAnchor(st.x, targetArg, ['pillar', 'door', 'window']);
        if (anc) {
          const halfW = anc._kind === 'pillar' ? (anc.w ?? 48) / 2 : (anc.w ?? 160) / 2;
          const u = unit(id);
          const side = targetArg === 'left' ? 1 : targetArg === 'right' ? -1 : (st.x >= anc.x ? 1 : -1); // +1 = stand to right of post, lean left
          const standX = clamp(anc.x + side * (halfW + 52 * u), 70, k.bw - 70);
          const faceX = anc.x + side * Math.min(halfW, 22);
          const groundHere = k.floor + (st.yOff ?? 0) * k.sc - (st.elev ?? 0);
          const topBound = anc.top ?? 0, botBound = anc.bottom ?? anc.y ?? groundHere;
          const contactY = clamp(groundHere - 142 * u, topBound + 30, botBound - 24);
          if (Math.abs(st.x - standX) > 48 && targetArg !== 'here') {
            standUp(id);
            move(id, { x: standX });
          }
          const leanDir = faceX < state[id].x ? 'left' : 'right';
          const t0 = at(id);
          for (const q of anim) if (q.id === id && q.open && q.t0 < t0 - 0.01) { q.t1 = t0 + 0.25; q.open = false; }
          anim.push({
            type: 'lean', id, arg: leanDir,
            anchor: { kind: anc._kind, id: anc.id, x: faceX, y: contactY, rawX: anc.x, w: anc.w },
            t0, open: true,
          });
          Object.assign(state[id], { fdir: leanDir === 'left' ? -1 : 1 });
        } else {
          const t0 = at(id);
          for (const q of anim) if (q.id === id && q.open && q.t0 < t0 - 0.01) { q.t1 = t0 + 0.25; q.open = false; }
          anim.push({ type: 'lean', id, arg: targetArg ?? 'left', t0, open: true });
        }
        break;
      }
      case 'peek': { // anchor-locked peek around real window, door frame, or pillar edge
        const targetArg = a1 || rhs;
        const anc = findEdgeAnchor(st.x, targetArg, ['window', 'door', 'pillar']);
        if (anc) {
          const u = unit(id);
          const leftEdge = anc.left ?? (anc.x - (anc.w ?? 48) / 2);
          const rightEdge = anc.right ?? (anc.x + (anc.w ?? 48) / 2);
          const useLeft = targetArg === 'left' ? true : targetArg === 'right' ? false : (Math.abs(st.x - leftEdge) <= Math.abs(st.x - rightEdge));
          const edgeX = useLeft ? leftEdge : rightEdge;
          const peekDir = useLeft ? 'right' : 'left'; // stand beside frame and peek INWARD past edge
          const standX = clamp(edgeX + (useLeft ? -40 : 40) * u, 60, k.bw - 60);
          const groundHere = k.floor + (st.yOff ?? 0) * k.sc - (st.elev ?? 0);
          const topBound = anc.top ?? 0, botBound = anc.bottom ?? anc.y ?? groundHere;
          const contactY = clamp(anc._kind === 'window' ? (anc.y ?? groundHere - 140 * u) : (groundHere - 148 * u), topBound + 24, botBound - 20);
          if (Math.abs(st.x - standX) > 48 && targetArg !== 'here') {
            standUp(id);
            move(id, { x: standX });
          }
          const t0 = at(id);
          for (const q of anim) if (q.id === id && q.open && q.t0 < t0 - 0.01) { q.t1 = t0 + 0.25; q.open = false; }
          anim.push({
            type: 'peek', id, arg: peekDir,
            anchor: { kind: anc._kind, id: anc.id, x: edgeX, y: contactY, rawX: anc.x, w: anc.w },
            t0, open: true,
          });
          Object.assign(state[id], { fdir: peekDir === 'left' ? -1 : 1 });
        } else {
          const t0 = at(id);
          for (const q of anim) if (q.id === id && q.open && q.t0 < t0 - 0.01) { q.t1 = t0 + 0.25; q.open = false; }
          anim.push({ type: 'peek', id, arg: targetArg ?? 'right', t0, open: true });
        }
        break;
      }
      case 'hold_railing': { // anchor-locked hands gripping real balcony/terrace railing or window sill
        const targetArg = a1 || rhs;
        const ls = ledges(), ws = windows();
        const namedLedge = targetArg && !['left', 'right', 'here'].includes(targetArg) ? ls.find(l => l.id === targetArg || l.kind === targetArg) : null;
        const lg = namedLedge ?? (ls.length ? nearest(ls, st.x) : null);
        const wn = !lg && ws.length ? nearest(ws, st.x) : null;
        let anchor = null;
        if (lg) {
          const u = unit(id);
          const lx = clamp(st.x, lg.left + 64 * u, lg.right - 64 * u);
          if (Math.abs(st.x - lx) > 36 && targetArg !== 'here') {
            standUp(id);
            move(id, { x: lx });
          }
          anchor = { kind: 'ledge', id: lg.id, x: lx, y: lg.y, floorY: lg.floorY, left: lg.left, right: lg.right, railKind: lg.kind };
        } else if (wn) {
          const u = unit(id);
          const lx = clamp(wn.x, wn.left + 20, wn.right - 20);
          if (Math.abs(st.x - lx) > 54 && targetArg !== 'here') {
            standUp(id);
            move(id, { x: lx });
          }
          anchor = { kind: 'window', id: wn.id, x: lx, y: wn.bottom, left: wn.left, right: wn.right };
        }
        const t0 = at(id);
        for (const q of anim) if (q.id === id && q.open && q.t0 < t0 - 0.01) { q.t1 = t0 + 0.25; q.open = false; }
        anim.push({ type: 'hold_railing', id, arg: targetArg ?? 'railing', ...(anchor ? { anchor } : {}), t0, open: true });
        break;
      }
      case 'lie_down': { // smart lie down: uses bed anchor automatically if present (unless ":floor")
        posture(id, 'lie', { place: a1, sleep: a2 === 'sleep' || a1 === 'sleep' }); break;
      }
      case 'stagger': { // exhausted, injured, or uncanny possessed staggering walk
        const uncanny = a1 === 'uncanny' || a2 === 'uncanny';
        move(id, { ...spot(rhs, id), style: 'stagger', extra: uncanny ? { uncanny: true } : undefined }); break;
      }
      case 'kneel_dig': { // drop to knees and frantically dig/scratch earth with bare hands
        if (st.post !== 'kneel') posture(id, 'kneel', { to: rhs || a1 });
        anim.push({ type: 'kneel_dig', id, t0: at(id), arg: a1, open: true });
        break;
      }
      case 'grab_shoulder': { // approach and place hands firmly onto another character's shoulder (optional :shake)
        const c = (rhs ?? parts[1] ?? a1 ?? '').split(':')[0], doShake = a1 === 'shake' || a2 === 'shake';
        need(c, raw); standUp(id); sync(id, c); approach(id, c, 94); sync(id, c);
        const dir = Math.sign(state[c].x - st.x) || 1;
        const seg = push(id, { kind: 'act', act: 'grab_shoulder', d: doShake ? 2.2 : 1.7, dir, other: c, shake: doShake, lean: 7, turnIn: M.FRONT.has(st.post), turnOut: M.FRONT.has(st.post) }, { fdir: dir });
        if (doShake) push(c, { kind: 'act', act: 'shaken', d: 2.2, dir: -dir, other: id, turnIn: false, turnOut: false }, { fdir: -dir });
        hugs.push([id, seg]); break;
      }
      case 'pick': {
        standUp(id); const name = a1 ?? 'bag', u = unit(id); knownProp(name);
        let it = openItem(name), dir;
        if (it) { dir = Math.sign(it.x - st.x) || 1; move(id, { x: it.x - dir * 42 * u, depth: it.yOff !== st.yOff ? { yOff: it.yOff, zScale: it.zScale, depth: it.zScale < 0.95 ? 0 : it.zScale > 1.04 ? 2 : 1 } : undefined }); }
        else { dir = freeSide(id); it = addItem(id, { name, value: a2, x: st.x + dir * 42 * u }); }
        const pr = { name, value: a2 ?? it.value };
        it.until = push(id, { kind: 'act', act: 'pick', d: 1.25, dir, prop: pr, turnIn: true, turnOut: true }, { prop: pr, fdir: dir }); it.frac = 0.52; break;
      }
      case 'put': {
        standUp(id); const pr = st.prop ?? (a1 ? { name: a1, value: a2 } : null);
        if (!pr) { warn(`${where}: "${raw}": ${id} holds nothing to put down`); break; }
        if (rhs) move(id, target(rhs, id));
        const dir = freeSide(id), seg = push(id, { kind: 'act', act: 'put', d: 1.15, dir, prop: pr, turnIn: true, turnOut: true }, { prop: null, fdir: dir });
        addItem(id, { name: pr.name, value: pr.value, x: st.x + dir * 42 * unit(id), since: seg, frac: 0.52 }); break;
      }
      case 'give': {
        const bb = (rhs ?? '').split(':')[0]; need(bb, raw);
        const pr = { name: a1 ?? st.prop?.name ?? 'money', value: a2 ?? st.prop?.value };
        for (const i of [id, bb]) if (!['stand', 'sit', 'floor', 'kneel', 'kneel_one', 'squat'].includes(state[i].post)) posture(i, 'stand');
        sync(id, bb); const gap = Math.abs(state[bb].x - st.x) / ((unit(id) + unit(bb)) / 2);
        if (gap > 172 || (gap < 96 && M.FRONT.has(st.post)) || st.yOff !== state[bb].yOff) approach(id, bb, 140);
        const dir = Math.sign(state[bb].x - st.x) || 1; setHold(id, pr); sync(id, bb);
        push(id, { kind: 'act', act: 'give', d: 1.7, dir, other: bb, prop: pr, lean: 5, turnIn: M.FRONT.has(st.post), turnOut: M.FRONT.has(st.post) }, { prop: null });
        push(bb, { kind: 'act', act: 'take', d: 1.7, dir: -dir, other: id, prop: pr, lean: 3, turnIn: M.FRONT.has(state[bb].post), turnOut: M.FRONT.has(state[bb].post) }, { prop: pr });
        if (pr.name === 'money') b.autoSfx = (b.autoSfx || []).concat('coins'); break;
      }
      case 'snatch': {
        const bb = (rhs ?? '').split(':')[0]; need(bb, raw);
        const pr = { name: a1 ?? state[bb].prop?.name ?? 'spade', value: a2 ?? state[bb].prop?.value };
        for (const i of [id, bb]) if (!['stand', 'sit', 'floor', 'kneel', 'kneel_one', 'squat'].includes(state[i].post)) posture(i, 'stand');
        sync(id, bb); const gap = Math.abs(state[bb].x - st.x) / ((unit(id) + unit(bb)) / 2);
        if (gap > 136 || (gap < 76 && M.FRONT.has(st.post)) || st.yOff !== state[bb].yOff) approach(id, bb, 102);
        const dir = Math.sign(state[bb].x - st.x) || 1; setHold(bb, pr); sync(id, bb);
        push(id, { kind: 'act', act: 'snatch', d: 1.4, dir, other: bb, prop: pr, lean: 10, turnIn: M.FRONT.has(st.post), turnOut: M.FRONT.has(st.post) }, { prop: pr });
        push(bb, { kind: 'act', act: 'snatched', d: 1.4, dir: -dir, other: id, prop: pr, lean: -6, turnIn: M.FRONT.has(state[bb].post), turnOut: M.FRONT.has(state[bb].post) }, { prop: null });
        break;
      }
      case 'hug': {
        const bb = parts[1] ?? rhs; need(bb, raw); standUp(id); if (!['sit', 'floor', 'kneel', 'kneel_one', 'kneel_sit'].includes(state[bb].post)) standUp(bb); sync(id, bb); approach(id, bb, 74);
        if (state[bb].post !== 'stand' && state[bb].post !== 'sit' && (chars[id].__scale ?? 1) > 0.85) posture(id, 'kneel', { to: bb });   // go down to someone on the floor
        sync(id, bb);
        const dir = Math.sign(state[bb].x - st.x) || 1;
        for (const [i, other, dd] of [[id, bb, dir], [bb, id, -dir]]) hugs.push([i, push(i, { kind: 'act', act: 'hug', d: 2.2, dir: dd, other, lean: 9, turnIn: M.FRONT.has(state[i].post), turnOut: M.FRONT.has(state[i].post) }, { fdir: dd, ...(i === id ? { x: st.x - dir * 34 * unit(id) } : {}) })]);
        break;
      }
      case 'open_door': {
        standUp(id); const own = a1 ? null : nearest(doors(), st.x);
        if (own && !own.open) { // the door of the location itself
          const sp = doorSpot(own), side = Math.sign(st.x - own.x) || -1, u1 = k.sc * sp.zScale * (chars[id].__scale ?? 1), b0 = layerOf(st);
          move(id, { x: own.x + side * (own.w / 2 + 34 * u1), depth: { ...sp, yOff: sp.yOff + 12 } }); state[id].back = b0;
          const sg = push(id, { kind: 'act', act: 'door', d: 1.2, dir: -side, turnIn: true, turnOut: true }, { fdir: -side });
          useDoor(id, own, { openAt: [sg, 0.3] }); break;
        }
        const dir = a1 === 'left' ? -1 : a1 === 'right' ? 1 : faceOf(id);
        const seg = push(id, { kind: 'act', act: 'door', d: 1.3, dir, turnIn: true, turnOut: true }, { fdir: dir });
        addItem(id, { kind: 'door', x: st.x + dir * 112 * unit(id), dir, seg }); break;
      }
      case 'close_door': { const it = items.filter(i => i.si === b.si && i.kind === 'envdoor' && !i.closeAt && i.close === undefined).slice(-1)[0]; if (it) it.closeAt = [push(id, { kind: 'act', act: 'door', d: 1, dir: Math.sign(it.door.x - st.x) || 1, turnIn: true, turnOut: true }), 0.4]; else warn(`${where}: "${raw}": no open door here`); break; }
      case 'ride': { // "ride:driver,passenger:rickshaw>1400"; somebody off stage rides in, ">off" rides out
        const veh = VEH[a1] ? a1 : 'rickshaw', V = VEH[veh], who = parts.slice(0, veh === 'cycle' ? 1 : 3), roles = ['driver', 'passenger', 'passenger2'], u = unit(id); who.forEach(i => need(i, raw));
        if (a1 && !VEH[a1]) warn(`${where}: unknown vehicle "${a1}" (use ${Object.keys(VEH).join(', ')})`);
        const out = /^(off|exit)/.test(rhs ?? ''), far = [V.len[0] * u - 40, V.len[1] * u + 40];
        let it = vehOf(id);
        if (!st.ride) {
          const tx = out || rhs === undefined ? null : target(rhs, id).x, hidden = !st.vis || a2 === 'left' || a2 === 'right';
          const dir = hidden ? (a2 === 'right' || (!a2 && tx !== null && tx > k.bw / 2 && tx - k.bw / 2 > 400) ? -1 : 1) : tx !== null ? Math.sign(tx - st.x) || 1 : out && !st.fdir ? -faceOf(id) : faceOf(id);      // leaving: away from the others
          const parked = items.filter(i => i.si === b.si && i.kind === 'veh' && i.parked && i.veh === veh && i.t1 === Infinity)[0];
          const x0 = hidden ? (dir > 0 ? -far[1] : k.bw + far[1]) : parked ? parked.x : st.x + dir * 60 * u;
          if (parked) { parked.riders = {}; it = parked; it.parked = false; } else it = addItem(id, { kind: 'veh', veh, dir, dir0: dir, x: x0, t0: b.newScene || hidden ? b.T0 : b.sceneT0 ?? b.T0 });
          it.riders = {}; const face = it.dir;
          if (veh === 'boat' && k.waterY && !parked) { const z = 0.84; it.yOff = (k.waterY - k.floor) / k.sc; it.zScale = z; it.u = k.sc * z * (chars[id].__scale ?? 1); if (hidden) Object.assign(st, { yOff: it.yOff, zScale: z, depth: 0 }); }
          who.forEach((i, n) => {
            const s = state[i], R0 = { veh, role: roles[n], dir: face, q: 0 }, x = x0 + face * V.seats[roles[n]] * u; it.riders[roles[n]] = i;
            if (hidden) { Object.assign(s, { x, vis: true, post: 'stand', bed: null, vset: null, fdir: face, ride: R0, yOff: st.yOff, zScale: st.zScale, depth: st.depth }); M.flags(s); if (!(tl[i] ?? []).length) s0[i] = snap(i); return; }
            standUp(i); if (Math.abs(s.x - x) > 90 * u) move(i, { x: x + (Math.sign(s.x - x) || 1) * 70 * u });
            push(i, { kind: 'act', act: 'mount', d: 0.9, dir: face, ride: R0, turnIn: true }, { x, ride: R0, fdir: face, yOff: it.yOff, zScale: it.zScale, depth: st.depth });
          });
          who.forEach(i => sync(id, i));
          if (veh !== 'boat') b.autoSfx = (b.autoSfx || []).concat('rickshaw_bell');
        }
        if (rhs === undefined) break;
        const riders = Object.entries(it.riders), x1 = out ? (st.ride.dir > 0 ? k.bw + far[1] + 220 * u : -far[1] - 220 * u) : target(rhs, id).x, dx = x1 - st.x, dir = Math.sign(dx) || 1, d = Math.max(0.8, Math.abs(dx) / (V.speed * u)), turns = veh === 'boat' ? Math.max(1, Math.round(d / 2)) : Math.abs(dx) / u / (2 * Math.PI * V.wheel) * 0.62, q0 = st.ride.q ?? 0, g0 = raw + b.si + b.bi;
        riders.forEach(([, i]) => sync(id, i));
        for (const [role, i] of riders) { const R0 = { veh, role, dir, q: q0 + turns }; push(i, { kind: 'move', view: 'side', d, dist: Math.abs(dx) / u, G: M.GAITS.normal, dir, ride: R0, q0, turns, grp: g0 }, { x: x1 + dir * V.seats[role] * u, ride: R0, fdir: dir, ...(out ? { vis: false } : {}) }); }
        it.dir = dir; break;
      }
      case 'get_off': for (const i of parts) getOff(i); break;
      case 'hold_child': { // take a child up in the arms (or on the lap of someone seated)
        const c = parts[1] ?? a1 ?? rhs; need(c, raw); if (state[c].on) break;
        const sitting = st.post === 'sit' || st.post === 'floor'; standUp(c); sync(id, c); if (sitting) approach(c, id, 60); else { standUp(id); approach(id, c, 66); }
        const dir = Math.sign(state[c].x - st.x) || 1; sync(id, c);
        push(id, { kind: 'act', act: sitting ? 'reach' : 'lift', d: 1.2, dir, other: c, turnIn: !sitting, turnOut: !sitting }, { kid: c, fdir: dir }); push(c, { kind: 'act', act: 'lifted', d: 1.2, dir: -dir, other: id, turnIn: true }, { on: id, fdir: -dir }); break;
      }
      case 'put_down': {
        const c = st.kid; if (!c) { warn(`${where}: "${raw}": ${id} carries nobody`); break; }
        const dir = faceOf(id); sync(id, c); Object.assign(state[c], layerOf(st));
        const low = !['stand'].includes(st.post); push(id, { kind: 'act', act: low ? 'reach' : 'lift', d: 1.1, dir, other: c, turnIn: !low, turnOut: !low }, { kid: null }); push(c, { kind: 'act', act: 'setdown', d: 1.1, dir: -dir, other: id, turnOut: true }, { on: null, x: st.x + dir * 70 * unit(id), fdir: -dir }); break;
      }
      case 'shove': case 'slap': {
        const c = parts[1] ?? a1, down = [a1, a2].includes('fall'); need(c, raw); standUp(id); standUp(c); sync(id, c); approach(id, c, verb === 'slap' ? 72 : 80);
        const dir = Math.sign(state[c].x - st.x) || 1, uc = unit(c); sync(id, c);
        push(id, { kind: 'act', act: verb, d: 1.05, dir, other: c, turnIn: true, turnOut: true }, { fdir: dir });
        if (down) { push(c, { kind: 'act', act: 'shoved0', d: 0.3, dir: -dir, other: id, turnIn: true }, { fdir: -dir, vset: 'side' }); push(c, { kind: 'act', act: 'fall', d: 1.1, dir: -dir, other: id }, { x: clamp(state[c].x + dir * 74 * uc, 60, k.bw - 60), post: 'lie', prop: null, bed: null, fdir: -dir, vset: null, sleep: false }); }
        else push(c, { kind: 'act', act: 'shoved', d: 1.25, dir: -dir, other: id, soft: verb === 'slap', turnIn: true, turnOut: true }, { x: clamp(state[c].x + dir * (verb === 'slap' ? 16 : 64) * uc, 60, k.bw - 60), fdir: -dir });
        anim.push({ type: 'react', id: c, kind: verb === 'slap' ? 'slapped' : 'recoil', t0: at(id) - 0.8, t1: at(id) + 0.9, seg: true }); b.autoSfx = (b.autoSfx || []).concat('step_hit@' + (at(id) - 0.78).toFixed(2)); break;
      }
      case 'fight': {
        const c = parts[1] ?? a1; need(c, raw); standUp(id); standUp(c); sync(id, c); approach(id, c, 100); sync(id, c); const dir = Math.sign(state[c].x - st.x) || 1, d = Math.max(2, D - at(id) - 0.1);
        push(id, { kind: 'act', act: 'fight', d, dir, other: c, lead: true, turnIn: true, turnOut: true }, { fdir: dir }); push(c, { kind: 'act', act: 'fight', d, dir: -dir, other: id, turnIn: true, turnOut: true }, { fdir: -dir }); break;
      }
      case 'console': { // a hand on the shoulder, a few soft pats
        const c = parts[1] ?? a1; need(c, raw); if (st.post !== 'sit' && st.post !== 'floor') standUp(id); sync(id, c);
        const low = ['floor', 'kneel', 'kneel_sit', 'ground_sit', 'squat'].includes(state[c].post); if (st.post === 'stand') { approach(id, c, 90); if (low) posture(id, 'squat', { to: c }); } sync(id, c);
        const dir = Math.sign(state[c].x - st.x) || 1; hugs.push([id, push(id, { kind: 'act', act: 'console', d: 2.4, dir, other: c, lean: low ? 0 : 5, turnIn: M.FRONT.has(st.post), turnOut: M.FRONT.has(st.post) }, { fdir: dir })]); break;
      }
      case 'face': {
        const v = rhs ?? a1 ?? 'front';
        const f = v === 'back' ? { vset: 'back' } : v === 'front' ? { vset: null } : { vset: 'side', fdir: v === 'left' ? -1 : v === 'right' ? 1 : state[v] ? Math.sign(state[v].x - st.x) || 1 : 1 };
        push(id, { kind: 'act', act: 'turn', d: 0.3 }, f); break;
      }
      case 'headload': setAll(id, { headProp: { name: a1 ?? 'fruit_basket', value: a2 } }); for (const s of tl[id] ?? []) if (s.kind === 'move' && !s.G.run) s.G = M.GAITS.load; break;
      case 'unload': push(id, { kind: 'set', d: 0.01 }, { headProp: null }); break;
      case 'hold': case 'carry': if (a1 === 'none' || a1 === 'clear') { setHold(id, null); break; } knownProp(a1 ?? 'money'); setHold(id, { name: a1 ?? 'money', value: a2 }); break;
      case 'throw': {
        const dst = (rhs ?? '').split(':')[0], isActor = !!state[dst];
        const pr = { name: a1 ?? st.prop?.name ?? 'ball', value: a2 ?? st.prop?.value };
        const tx = isActor ? state[dst].x : posX(dst, k, st.x + 280);
        const dir = Math.sign(tx - st.x) || 1;
        setHold(id, pr);
        const sg = push(id, { kind: 'act', act: 'give', d: 0.75, dir, prop: pr, lean: 10, turnIn: M.FRONT.has(st.post), turnOut: M.FRONT.has(st.post) }, { prop: null });
        const dur = clamp(Math.abs(tx - st.x) / 560, 0.48, 1.25);
        items.push({ si: b.si, kind: 'throw', name: pr.name, value: pr.value, x0: st.x + dir * 24 * unit(id), y0: k.floor - 135 * unit(id), x1: tx, y1: isActor ? k.floor - 110 * unit(dst) : k.floor, u: unit(id), yOff: st.yOff, since: sg, frac: 0.55, dur, bounce: !isActor, t1: 1e9 });
        if (isActor) { sync(id, dst); push(dst, { kind: 'act', act: 'take', d: dur + 0.4, dir: -dir, prop: pr, lean: 4 }, { prop: pr }); }
        b.autoSfx = (b.autoSfx || []).concat('whoosh');
        break;
      }
      case 'drop': {
        const pr = st.prop ? { ...st.prop } : null;
        const sg = push(id, { kind: 'set', d: 0.01 }, { prop: null });
        if (pr) items.push({ si: b.si, kind: 'drop', name: pr.name, value: pr.value, x: st.x + faceOf(id) * 28 * unit(id), h0: 110 * unit(id), u: unit(id), yOff: st.yOff, since: sg, frac: 0.0, t1: 1e9 });
        break;
      }
      case 'look': case 'turn': if (a1 !== undefined) { anim.push({ type: 'lookat', id, look: rhs === undefined ? null : state[rhs.split(':')[0]] ? rhs.split(':')[0] : rhs.startsWith('left') ? -1 : rhs.startsWith('right') ? 1 : 0, at: when(a1) }); break; } setAll(id, { look: rhs ? (state[rhs] ? rhs : rhs === 'left' ? -1 : rhs === 'right' ? 1 : null) : null }); break;
      default: { // gestures and expressions
        if (verb === 'bat_wings') { anim.push({ type: 'bat_wings', id, at: when(a1, 0.2), dur: +(a2 ?? 2.0) }); break; }
        if (verb === 'slap_bus') { b.autoSfx = (b.autoSfx || []).concat('bus_slap'); }
        if (verb === 'react') { if (a1 && !REACTIONS.includes(a1)) warn(`${where}: unknown reaction "${a1}" (use ${REACTIONS.join(' ')})`); anim.push({ type: 'react', id, kind: a1 ?? 'startle', at: when(a2, 0.35) }); break; }
        if (EXPRS.includes(verb) && a1 !== undefined && !isNaN(+a1)) { anim.push({ type: 'expr', id, expr: verb === 'cry' ? 'crying' : verb === 'smile' ? 'happy' : verb, at: when(a1) }); break; }
        if (verb === 'dance') { standUp(id); const o = others(id).filter(i => !chars[i].__animal && i !== st.kid && Math.abs(state[i].yOff - st.yOff) < 30).sort((p, q) => Math.abs(state[p].x - st.x) - Math.abs(state[q].x - st.x))[0], gap = 170 * unit(id); if (o && Math.abs(state[o].x - st.x) < gap * 0.85) move(id, { x: clamp(state[o].x + (Math.sign(st.x - state[o].x) || 1) * gap, 80, k.bw - 80) }); }      // room for the arms
        const expr = EXPRS.includes(verb), t0 = expr ? undefined : at(id);
        if (!expr) for (const q of anim) if (q.id === id && q.open && q.t0 < t0 - 0.01) { q.t1 = t0 + 0.25; q.open = false; }
        anim.push({ type: verb, id, to: rhs, arg: a1, arg2: a2, ...(expr ? {} : { t0, open: true }) });
      }
    }
  }

  // fit the timeline into the beat
  const end = Math.max(0, ...Object.values(tl).flatMap(l => l.map(s => s.t1))), room = D - 0.06, f = end > room ? room / end : 1;
  if (f < 0.45) warn(`${where}: its actions need ${end.toFixed(1)} s but the beat lasts ${D.toFixed(1)} s: give it a longer "dur" or fewer actions`);
  // people who do something together keep one common clock; otherwise only the one who is short of time hurries
  const linked = floorT > 0 || Object.values(tl).some(l => l.some(s => s.other || s.grp));
  const fit = (id) => { if (linked) return f; const l = tl[id] ?? [], e = l.length ? l[l.length - 1].t1 : 0; return e > room ? room / e : 1; };
  for (const [id, l] of Object.entries(tl)) { const q = fit(id); for (const s of l) { s.t0 *= q; s.t1 *= q; } }
  for (const e of b.toonFx) if (e.rel) { e.at *= fit(e.id); delete e.rel; }
  for (const g of anim) { const q = fit(g.id); if (g.t0 !== undefined) g.t0 *= q; if (g.t1 !== undefined) g.t1 *= q; }
  for (const [id, seg] of hugs) if (tl[id][tl[id].length - 1] === seg) seg.t1 = Math.max(seg.t1, D - 0.05);   // an embrace lasts as long as the beat
  for (const segs of groupHold) if (segs.every((s) => Object.values(tl).some(l => l[l.length - 1] === s))) for (const s of segs) s.t1 = Math.max(s.t1, D - 0.05);
  // the faces of a duet, unless the screenplay chose one; and the moment its scenery changes
  for (const { sp, segs, who, face } of duetsNow) for (const r in face) if (!b.face?.[who[r]]) for (const [tau, e] of typeof face[r] === 'string' ? [[0, face[r]]] : face[r]) anim.push({ type: 'expr', id: who[r], expr: e, at: segs[0].t0 + realTime(sp, tau, segs[0].t1 - segs[0].t0, segs[0].base) });
  // strides: whole half-cycles between two standing poses, so feet stay planted from the first step to the last
  const groups = {};
  for (const l of Object.values(tl)) for (const s of l) if (s.kind === 'move' && !s.ride) {
    if (s.antF) s.ant = s.antF * (s.t1 - s.t0);
    const v = s.dist / Math.max(0.2, s.t1 - s.t0 - (s.ant ?? 0));
    if (!s.G.run && !s.stairs && !s.load && !s.back && v > 340) s.G = M.GAITS.run;
    const G = s.G, c0 = 2 * G.A / G.duty, cyc = Math.min(2 * (G.run ? 62 : 47) / G.duty, c0 * Math.sqrt(Math.max(0.6, v / G.speed)));
    s.n = Math.max(0.5, Math.round(s.dist / cyc * 2) / 2);
    if (s.grp) { const n0 = groups[s.grp]; if (n0) s.n = s.n > n0 * 1.5 ? n0 * 2 : n0; else groups[s.grp] = s.n; }
    if (s.stairs) {
      const { it, unit: un } = s.stairs, x0 = s.from.x, dr = Math.sign(s.to.x - x0) || 1, e0 = s.from.elev ?? 0, de = (s.to.elev ?? 0) - e0;
      s.n = it.n / 2;
      s.stairs = { unit: un, y: (wx) => { const q = clamp((wx - x0) * dr / it.half, 0, it.n), j = Math.floor(q), t = clamp((q - j - 0.3) / 0.4); return e0 + de * (j + t * t * (3 - 2 * t)) / it.n; } };
    }
    s.cyc = s.dist / s.n; s.ph0 = G.duty / 2;
    if (b.ease && l.length === 1) s.ease = require('./framework').easeBy(b.ease);
  }
  // when each thing on the stage appears, leaves or opens
  for (const it of items) {
    const T = (s, u) => b.T0 + s.t0 + (s.t1 - s.t0) * u;
    if (it.since) { it.t0 = T(it.since, it.kind === 'load' ? 1 : it.sinceFrac ?? it.frac ?? 1); delete it.since; delete it.sinceFrac; }
    if (it.openAt) { it.open = T(...it.openAt); delete it.openAt; }
    if (it.closeAt) { it.close = T(...it.closeAt); delete it.closeAt; }
    if (it.segSet) { const s = it.segSet, L0 = s.t1 - s.t0; if (it.span) { it.t1 = Infinity; it.dig0 = b.T0 + s.t0; it.span = L0; } if (it.evTau !== undefined) it.ev = b.T0 + s.t0 + realTime(DUETS[s.duet], it.evTau, L0, s.base); delete it.segSet; }
    if (it.until) { it.t1 = T(it.until, it.kind === 'load' ? 0 : it.frac ?? 0); delete it.until; }
    if (it.seg) { it.open = T(it.seg, 0.32); delete it.seg; }
  }
  b.s0 = s0; b.s1 = clone(state); b.anim = anim; b.stageFx = stageFx; b.tl = tl;
}
module.exports = { warn, REACTIONS, EXPRS, GESTURES, STAGE, POSTURE, BODY, resolveActions, VERBS, BEDS };
