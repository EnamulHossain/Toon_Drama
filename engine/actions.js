// =====================================================================================
//  ACTIONS — reads the `do` list of one beat and writes its timeline.
//   · Each character performs body actions IN THE ORDER LISTED (walk, then sit, then …).
//   · Gestures (wave, point, nod …) listed after a body action start when it ends; listed before it, they overlap it.
//   · "then" makes everybody wait for everybody; "wait:a:0.5" pauses one person.
//   · If the list needs more time than the beat has, everything is sped up evenly to fit.
// =====================================================================================
const M = require('./motion');
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const EXPRS = ['neutral', 'happy', 'sad', 'angry', 'talking', 'surprised', 'crying', 'smug', 'worried', 'sleepy', 'scared', 'laughing', 'shy', 'confused', 'sick', 'love', 'shocked', 'determined', 'relieved', 'annoyed', 'excited', 'cry', 'smile'];
const GESTURES = ['point', 'pointing', 'wave', 'pray', 'phone', 'scroll_phone', 'read', 'cook', 'sew', 'sip', 'pour', 'stir', 'laptop', 'write', 'present', 'think', 'rub_eyes', 'stretch', 'check_watch', 'take_medicine', 'nod', 'shake', 'shake_head', 'bow', 'shame', 'wipe', 'eat', 'fx', 'hand', 'clap', 'raise_hand', 'raise_hands', 'akimbo', 'shrug', 'salam'];
const STAGE = ['cam_zoom_in', 'cam_zoom_out', 'cam_pan_left', 'cam_pan_right', 'cam_shake', 'lamp_on', 'lamp_off', 'day_to_night', 'steam_rise', 'screen_glow', 'page_flip', 'door_open', 'curtain_sway'];
const POSTURE = { sit: 'sit', sit_down: 'sit', floor: 'floor', stand: 'stand', stand_up: 'stand', lie: 'lie', sleep: 'lie', wake: 'sit_up', sit_up: 'sit_up', kneel: 'kneel', kneel_one: 'kneel_one', kneel_sit: 'kneel_sit', squat: 'squat', sajda: 'sajda', ruku: 'ruku' };
const BODY = ['enter', 'enter_left', 'enter_right', 'exit', 'exit_left', 'exit_right', 'walk', 'run', 'run_left', 'run_right', 'pace', 'come', 'away', 'backstep', 'walk_with', 'walk_hand', 'climb', 'push', 'pull', 'jump', 'fall', 'pick', 'put', 'give', 'hug', 'open_door', 'face', 'headload', 'unload', 'hold', 'carry', 'drop', 'look', 'turn', 'prop', 'then', 'wait'];
const VERBS = new Set([...EXPRS, ...GESTURES, ...STAGE, ...Object.keys(POSTURE), ...BODY]);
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
const layerOf = (o) => ({ depth: o.depth, zScale: o.zScale, yOff: o.yOff });

function resolveActions({ b, state, k, D, chars, items, posX, depthOf, clone, err, PROPS }) {
  const s0 = clone(state), anim = [], stageFx = [], tl = {}, cur = {}, hugs = [];
  const where = `scene ${b.si} beat ${b.bi}`;
  let floorT = 0;                                              // nobody starts anything before this ("then")
  const unit = (id) => k.sc * (state[id].zScale ?? 1) * (chars[id].__scale ?? 1);
  const snap = (id) => clone(state[id]);
  const at = (id) => Math.max(cur[id] ?? 0, floorT);
  const need = (x, raw) => { if (!state[x]) err(`${where} "${raw}": "${x}" is not in the scene cast (add it to cast, use @off to enter later)`); return state[x]; };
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
      const B = BEDS[k.spec?.type];
      bed = s.bed ?? (post === 'lie' && place !== 'floor' && s.post === 'stand' && B ? { y: B.y, x: B.x + 129 * unit(id) } : null);
      if (place === 'bed' && !bed) warn(`${where}: this location has no bed, ${id} lies on the floor`);
    }
    const f = { post, bed, vset: null, fdir: bed ? 1 : to === 'left' ? -1 : to === 'right' ? 1 : state[to] ? Math.sign(state[to].x - s.x) || 1 : faceOf(id), sleep };
    if (first) { Object.assign(state[id], f, bed ? { x: bed.x } : {}); M.flags(state[id]); s0[id] = snap(id); return; }   // a scene opens with people already seated / asleep
    if (bed && !s.bed && Math.abs(bed.x - s.x) > 30) move(id, { x: bed.x });
    if (s.post === post) { push(id, { kind: 'set', d: 0.001 }, { sleep }); return; }
    const p = M.FRONT.has(s.post) && M.FRONT.has(post) ? { d: post === 'sit' || s.post === 'sit' ? 0.7 : 0.95 } : M.bodyPath(s.post, post);
    push(id, { kind: 'post', d: p.d * (chars[id].old ? 1.45 : 1), keys: p.keys, dir: f.fdir, turnIn: M.FRONT.has(s.post) && s.vset !== 'side', turnOut: M.FRONT.has(post) }, f);
  };
  const standUp = (id) => { if (state[id].post !== 'stand') posture(id, 'stand'); };
  /** locomotion to x and/or another depth layer */
  function move(id, { x, depth, style, run, back, hide, d, extra, elev }) {
    const s = state[id]; standUp(id);
    const u = unit(id), tx = x ?? s.x, dz = depth ? (depth.yOff - s.yOff) * k.sc * 3.2 : 0, dx = tx - s.x, dist = Math.hypot(dx, dz);
    if (dist < 8) return null;
    const G = M.GAITS[run ? 'run' : back ? 'back' : style ?? styleOf(id)], inDepth = Math.abs(dz) > Math.abs(dx) * 1.1;
    const sgn = Math.sign(dx) || 1, fdir = back ? -sgn : sgn, prev = (tl[id] ?? []).slice(-1)[0], offstage = s.x < -100 || s.x > k.bw + 100;
    const cont = !inDepth && prev && prev.kind === 'move' && prev.view === 'side' && prev.dir === fdir && Math.abs(prev.t1 - at(id)) < 0.01;
    if (cont) prev.turnOut = false;
    return push(id, { kind: 'move', view: inDepth ? (dz > 0 !== !!back ? 'front' : 'back') : 'side', d: d ?? Math.max(0.5, dist / (G.speed * u)), dist: dist / u, G, dir: fdir, back,
      turnIn: !offstage && !cont && !(s.vset === 'side' && s.fdir === fdir), turnOut: !hide, ...(extra ?? {}) },
      { x: tx, vset: null, fdir, ...(depth ?? {}), ...(elev !== undefined ? { elev } : {}), ...(hide ? { vis: false } : {}) });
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
  const sync = (a, c) => { const t = Math.max(at(a), at(c)); cur[a] = t; cur[c] = t; };
  /** walk up to someone, `gap` body units away, on the same layer */
  const approach = (id, bb, gap) => { const o = state[bb], dir = Math.sign(o.x - state[id].x) || 1; move(id, { x: o.x - dir * gap * (unit(id) + unit(bb)) / 2, depth: o.yOff !== state[id].yOff ? layerOf(o) : undefined, style: ['tired', 'sad'].includes(styleOf(id)) ? 'normal' : undefined }); sync(id, bb); };
  const openItem = (name) => items.filter(i => i.si === b.si && i.t1 === Infinity && i.name === name).slice(-1)[0];
  const addItem = (id, it) => { const o = { si: b.si, u: unit(id), yOff: state[id].yOff, zScale: state[id].zScale, t0: b.T0, t1: Infinity, ...it }; items.push(o); return o; };
  const setHold = (id, pr) => { if ((tl[id] ?? []).some(s => s.act)) push(id, { kind: 'set', d: 0.001 }, { prop: pr }); else setAll(id, { prop: pr }); };
  const knownProp = (name) => { if (!PROPS[name]) warn(`${where}: unknown prop "${name}"`); };

  for (const raw of [].concat(b.do ?? [])) {
    const [verb, ...rest] = raw.split(':');
    const spec = rest[0] ?? '', gt = spec.indexOf('>'), lhs = gt < 0 ? spec : spec.slice(0, gt), rhs = gt < 0 ? undefined : spec.slice(gt + 1);
    const parts = lhs.split(','), id = parts[0], a1 = rest[1], a2 = rest[2];
    if (!VERBS.has(verb)) { warn(`${where}: unknown action "${verb}" in "${raw}", ignored. Did you mean "${near(verb)}"?`); continue; }
    if (verb === 'then' || (verb === 'wait' && !state[id])) {
      const gest = anim.filter(g => g.open).map(g => g.t0 + 1.2);
      floorT = Math.max(floorT, ...Object.values(cur), ...gest) + (verb === 'wait' ? +(id || 0.5) : 0); continue;
    }
    if (STAGE.includes(verb)) { stageFx.push(verb); if (verb === 'cam_shake') b.shake = true; continue; }
    if (verb === 'prop') { stageFx.push(id || a1 || 'steam_rise'); continue; }
    const st = need(id, raw);
    if (POSTURE[verb]) { if (!chars[id].__animal) posture(id, POSTURE[verb], { sleep: verb === 'sleep', place: a1, to: rhs }); continue; }
    switch (verb) {
      case 'wait': cur[id] = at(id) + +(a1 ?? 0.5); break;
      case 'enter': case 'enter_left': case 'enter_right': {
        const opt = a1 ?? '', from = verb === 'enter_left' ? 'left' : verb === 'enter_right' ? 'right' : (rhs ?? (opt || 'left')).split('>')[0], to = opt.includes('>') ? opt.split('>')[1] : undefined;
        Object.assign(st, { x: from === 'right' ? k.bw + 220 : -220, vis: true, post: 'stand', vset: null, bed: null }); M.flags(st);
        if (!(tl[id] ?? []).length) s0[id] = snap(id);
        const t = to !== undefined ? target(to, id) : { x: st.home }; if (t.x < 0 || t.x > k.bw) t.x = st.home;
        const nat = Math.abs(t.x - st.x) / unit(id), style = styleOf(id, a2), slow = !a2 && nat / M.GAITS[style].speed > D;      // a long way in: no dawdling off screen
        move(id, { ...t, style: slow && M.GAITS[style].speed < 170 ? 'normal' : style, d: Math.max(0.5, Math.min(nat / M.GAITS[style].speed, Math.max(D - at(id), 1) * 0.85)) }); break;
      }
      case 'exit': case 'exit_left': case 'exit_right': {
        const dir = verb === 'exit_left' ? 'left' : verb === 'exit_right' ? 'right' : (a1 ?? 'right');
        move(id, { x: dir === 'left' ? -260 : k.bw + 260, hide: true, style: styleOf(id, a2) }); break;
      }
      case 'walk': move(id, { ...target(rhs, id), style: styleOf(id, a1) }); break;
      case 'backstep': move(id, { ...(rhs ? target(rhs, id) : { x: st.x - faceOf(id) * 110 * unit(id) }), back: true }); break;
      case 'come': move(id, { ...(rhs ? target(rhs, id) : {}), depth: depthOf(a1) ?? depthOf(st.zScale >= 1.08 ? 'd1.3' : 'front'), style: styleOf(id) }); break;
      case 'away': move(id, { ...(rhs ? target(rhs, id) : {}), depth: depthOf(a1) ?? depthOf(st.zScale <= 0.84 ? 'd0.65' : 'back'), style: styleOf(id) }); break;
      case 'run': move(id, { ...target(rhs, id), run: true }); break;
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
      case 'walk_with': case 'walk_hand': { // side by side, in step
        const c = parts[1]; need(c, raw); standUp(id); standUp(c); sync(id, c);
        const gap = (verb === 'walk_hand' ? 80 : 100) * (unit(id) + unit(c)) / 2, sd = Math.sign(state[c].x - st.x) || 1;
        if (Math.abs(Math.abs(state[c].x - st.x) - gap) > 20 || st.yOff !== state[c].yOff) { move(c, { x: st.x + sd * gap, depth: layerOf(st) }); sync(id, c); }
        const t = target(rhs, id), off = state[c].x - st.x, sp = Math.min(...[id, c].map(i => M.GAITS[styleOf(i, a1)].speed * unit(i)));
        const dz = t.depth ? (t.depth.yOff - st.yOff) * k.sc * 3.2 : 0, d = Math.max(0.5, Math.hypot((t.x ?? st.x) - st.x, dz) / sp), grp = raw + b.si + b.bi;
        const tx = t.x ?? st.x;
        for (const [i, o, other] of [[id, 0, c], [c, off, id]]) move(i, { x: tx + o, depth: t.depth, d, style: styleOf(i, a1), extra: { grp, ...(verb === 'walk_hand' ? { hand: other } : {}) } });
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
      case 'hug': {
        const bb = parts[1] ?? rhs; need(bb, raw); standUp(id); if (!['sit', 'floor', 'kneel', 'kneel_one', 'kneel_sit'].includes(state[bb].post)) standUp(bb); sync(id, bb); approach(id, bb, 74);
        if (state[bb].post !== 'stand' && state[bb].post !== 'sit' && (chars[id].__scale ?? 1) > 0.85) posture(id, 'kneel', { to: bb });   // go down to someone on the floor
        sync(id, bb);
        const dir = Math.sign(state[bb].x - st.x) || 1;
        for (const [i, other, dd] of [[id, bb, dir], [bb, id, -dir]]) hugs.push([i, push(i, { kind: 'act', act: 'hug', d: 2.2, dir: dd, other, lean: 9, turnIn: M.FRONT.has(state[i].post), turnOut: M.FRONT.has(state[i].post) }, { fdir: dd, ...(i === id ? { x: st.x - dir * 34 * unit(id) } : {}) })]);
        break;
      }
      case 'open_door': {
        standUp(id); const dir = a1 === 'left' ? -1 : a1 === 'right' ? 1 : faceOf(id);
        const seg = push(id, { kind: 'act', act: 'door', d: 1.3, dir, turnIn: true, turnOut: true }, { fdir: dir });
        addItem(id, { kind: 'door', x: st.x + dir * 112 * unit(id), dir, seg }); break;
      }
      case 'face': {
        const v = rhs ?? a1 ?? 'front';
        const f = v === 'back' ? { vset: 'back' } : v === 'front' ? { vset: null } : { vset: 'side', fdir: v === 'left' ? -1 : v === 'right' ? 1 : state[v] ? Math.sign(state[v].x - st.x) || 1 : 1 };
        push(id, { kind: 'act', act: 'turn', d: 0.3 }, f); break;
      }
      case 'headload': setAll(id, { headProp: { name: a1 ?? 'fruit_basket', value: a2 } }); for (const s of tl[id] ?? []) if (s.kind === 'move' && !s.G.run) s.G = M.GAITS.load; break;
      case 'unload': push(id, { kind: 'set', d: 0.01 }, { headProp: null }); break;
      case 'hold': case 'carry': knownProp(a1 ?? 'money'); setHold(id, { name: a1 ?? 'money', value: a2 }); break;
      case 'drop': push(id, { kind: 'set', d: 0.01 }, { prop: null }); break;
      case 'look': case 'turn': setAll(id, { look: rhs ? (state[rhs] ? rhs : rhs === 'left' ? -1 : rhs === 'right' ? 1 : null) : null }); break;
      default: { // gestures and expressions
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
  for (const g of anim) { const q = fit(g.id); if (g.t0 !== undefined) g.t0 *= q; if (g.t1 !== undefined) g.t1 *= q; }
  for (const [id, seg] of hugs) if (tl[id][tl[id].length - 1] === seg) seg.t1 = Math.max(seg.t1, D - 0.05);   // an embrace lasts as long as the beat
  // strides: whole half-cycles between two standing poses, so feet stay planted from the first step to the last
  const groups = {};
  for (const l of Object.values(tl)) for (const s of l) if (s.kind === 'move') {
    const v = s.dist / Math.max(0.2, s.t1 - s.t0);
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
    if (it.since) { it.t0 = T(it.since, it.kind === 'load' ? 1 : it.frac ?? 1); delete it.since; }
    if (it.until) { it.t1 = T(it.until, it.kind === 'load' ? 0 : it.frac ?? 0); delete it.until; }
    if (it.seg) { it.open = T(it.seg, 0.32); delete it.seg; }
  }
  b.s0 = s0; b.s1 = clone(state); b.anim = anim; b.stageFx = stageFx; b.tl = tl;
}
module.exports = { resolveActions, VERBS, BEDS };
