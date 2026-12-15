// =====================================================================================
//  SCREENPLAY DIRECTOR — the recommended mode.
//  The agent reads the script and writes screenplay.json: characters + locations (story bible) and
//  scenes made of BEATS. Each beat = one line (or a silent action) + its visual plan:
//    { by, say, vo, emotion, shot, on, move, do:[actions], face:{id:expr}, insert:{...}, sfx:[...], pause, dur, lines:[a,b] }
//  Works WITH a voice-over (beats map to transcript sentence numbers via `lines`) or WITHOUT one
//  (timing comes from text length; dialogue = speech bubbles, narration = subtitles).
//  Camera grammar: each scene opens wide; a change of framing = clean CUT; same framing = continuous
//  gentle drift; `move: "pan"` = smooth move; walkers are followed. Scene changes = fade / dip / white.
// =====================================================================================
const fs = require('fs'), path = require('path');
const F = require('./framework');
const { L, S, K, C, g, rect, text, line, ell, circ, kf, clamp, sm, eio, eout, back, memoryFX, darkFX, silhouette } = F;
const E = require('./envs');
const { animal } = require('./animals');
const { loadStory } = require('./story');
const { PROPS, portrait } = require('./props');
const { DYN } = require('./anim_props');
const W = 1920, H = 1080;

const REACT = {
  angry: 'sad', crying: 'sad', sad: 'sad', happy: 'happy', surprised: 'surprised',
  tense: 'worried', worried: 'worried', neutral: 'neutral', smug: 'worried', talking: 'neutral',
  scared: 'worried', laughing: 'happy', shy: 'happy', confused: 'confused', sick: 'worried',
  love: 'happy', shocked: 'surprised', determined: 'neutral', relieved: 'happy', annoyed: 'worried', excited: 'happy',
};
const EXPRS = [
  'neutral', 'happy', 'sad', 'angry', 'talking', 'surprised', 'crying', 'smug', 'worried', 'sleepy',
  'scared', 'laughing', 'shy', 'confused', 'sick', 'love', 'shocked', 'determined', 'relieved', 'annoyed', 'excited',
];

function build(cfg) {
  const base = cfg.baseDir ?? process.cwd();
  const SPraw = typeof cfg.screenplay === 'string' ? JSON.parse(fs.readFileSync(path.resolve(base, cfg.screenplay), 'utf8')) : cfg.screenplay;
  const ST = loadStory(SPraw, base);
  const chars = ST.chars, locs = ST.locations;
  const ids = Object.keys(chars);
  const err = (m) => { throw new Error('screenplay: ' + m); };
  // ---------------------------------------------------------------- voice / timing
  const voice = SPraw.voice ?? (cfg.voice ? { audio: cfg.voice, transcript: cfg.transcript ?? cfg.srt } : null);
  if (voice && !voice.transcript && voice.srt) voice.transcript = voice.srt;
  const charNum = {}; ids.forEach((id, i) => { charNum[id] = i + 1; });
  const beats = [];
  SPraw.scenes.forEach((sc, si) => {
    if (!locs[sc.location]) err(`scene ${si}: unknown location "${sc.location}"`);
    (sc.beats || []).forEach((b, bi) => {
      for (const id of [].concat(b.by && b.by !== 'narrator' ? b.by : [], b.on ?? [])) if (!chars[id]) err(`scene ${si} beat ${bi}: unknown character "${id}"`);
      beats.push({ ...b, si, bi, sc });
    });
  });
  let sentences = null, gaps = [...(SPraw.gaps ?? [])], probe = null;
  const lead = ST.titleCard ? 3 : 0.5;
  if (voice) {
    probe = F.project({ transcript: voice.transcript, baseDir: base, gaps: [[0, 0]] });
    let cursor = 0;
    beats.forEach((b, k) => {
      if (b.lines) { const [a, z] = [].concat(b.lines, b.lines).slice(0, 2); b.vs = probe.SENTS[a].s; b.ve = probe.SENTS[z].e; b.sent = [a, z]; }
      else { b.vs = cursor; b.ve = cursor + (b.dur ?? 2); gaps.push([+cursor.toFixed(3), b.dur ?? 2]); b.silentGap = true; }
      cursor = b.ve;
      if (b.pause) gaps.push([+(b.ve + 0.05).toFixed(3), b.pause]);
    });
    gaps.push([0, lead]);
  } else {
    sentences = []; let t = 0;
    beats.forEach((b) => {
      const txt = (b.say ?? '').trim();
      const speak = txt ? clamp(1.0 + txt.length * 0.072, 1.8, 8.5) : (b.dur ?? 2.0);
      b.vs = t; b.ve = t + speak;
      if (txt) { b.sentIdx = sentences.length; sentences.push({ spk: b.vo || !b.by || b.by === 'narrator' ? 0 : charNum[b.by], s: t + 0.2, e: t + speak - 0.15, t: txt }); }
      t += speak + (b.pause ?? 0.3);
      b.ve2 = t;
    });
    gaps.push([0, lead]);
  }
  const P = F.project({ baseDir: base, vertical: !!cfg.vertical, sentences: sentences ?? undefined, transcript: voice ? voice.transcript : undefined, voice: voice ? voice.audio : undefined,
    gaps, narrator: 0, dialogue: [], tail: SPraw.tail ?? 1.2, card: ST.endCard ? 3.6 : 0.8, fix: SPraw.fix });
  const OUT_W = P.OUT_W, OUT_H = P.OUT_H, VERT = P.vertical;
  const A = P.A;
  if (voice) {
    // narrator subtitles only for narrator speaker; character lines spoken by the narrator voice = bubbles
    const narSpk = ST.narrator ? ST.narrator.speaker : null;
    P.opts.narrator = narSpk;
    const dl = new Set(); beats.forEach(b => { if (b.sent && b.by && b.by !== 'narrator' && !b.vo) for (let i = b.sent[0]; i <= b.sent[1]; i++) if (P.SENTS[i] && P.SENTS[i].spk === narSpk) dl.add(i); });
    P.opts.dialogue = [...dl];
  }
  const spkOf = (id) => voice ? [].concat(SPraw.characters.find(c => c.id === id)?.speaker ?? -1)[0] : charNum[id];
  // beat video times: start = end of previous beat, end = midpoint to the next line
  beats.forEach((b, k) => {
    const nx = beats[k + 1];
    b.T0 = k === 0 ? A(0) : beats[k - 1].T1;
    if (voice) b.T1 = nx ? A((b.ve + nx.vs) / 2) : A(P.AUDIO_END) + P.TAIL;
    else b.T1 = nx ? A(b.ve2) : A(P.AUDIO_END) + P.TAIL;
    if (b.T1 <= b.T0 + 0.3) b.T1 = b.T0 + 0.3;
  });
  const lastEnd = beats[beats.length - 1].T1;

  // ---------------------------------------------------------------- stage & state per scene
  const POS = { farleft: 0.2, left: 0.36, center: 0.5, right: 0.64, farright: 0.8 };
  const kits = {};
  const kitFor = (sc) => { const key = sc.location + (sc.time ?? '') + (sc.weather ?? ''); return kits[key] ?? (kits[key] = E.kit({ ...locs[sc.location], ...(sc.time ? { time: sc.time } : {}), ...(sc.weather ? { weather: sc.weather } : {}) })); };
  const posX = (k, p, i) => {
    if (typeof p === 'number') return p;
    const off = k.bw > W ? (k.bw - W) / 2 : 0;
    if (p && POS[p] !== undefined) return off + POS[p] * W;
    if (p && /^slot\d$/.test(p)) return k.slots[+p.slice(4)];
    return k.slots[i % k.slots.length];
  };
  let state = null, curScene = -1, kitCur = null;
  const parseCast = (sc, k) => {
    const st = {};
    (sc.cast || []).forEach((c, i) => {
      const toks = c.split('@'), id = toks[0];
      if (!chars[id]) err(`scene ${sc.location}: unknown cast "${id}"`);
      let p, depth = 1, zScale = 1, yOff = 0;
      for (const tk of toks.slice(1)) {
        if (tk === 'back') { depth = 0; zScale = 0.84; yOff = -48; }
        else if (tk === 'front') { depth = 2; zScale = 1.08; yOff = 22; }
        else if (tk === 'mid') { depth = 1; zScale = 1; yOff = 0; }
        else if (/^d\d/.test(tk)) { zScale = clamp(+tk.slice(1), 0.5, 1.5); yOff = (zScale - 1) * 160; depth = zScale < 0.95 ? 0 : zScale > 1.04 ? 2 : 1; }
        else p = tk;
      }
      const pos = p === undefined ? undefined : isNaN(+p) ? p : +p;
      st[id] = { x: pos === 'off' ? -400 : posX(k, pos, i), vis: pos !== 'off', sit: false, floor: false, lie: false, prop: null, look: null, depth, zScale, yOff, home: posX(k, pos === 'off' ? undefined : pos, i) };
    });
    return st;
  };
  const clone = (st) => JSON.parse(JSON.stringify(st));
  const sideOf = (st, a, b) => Math.sign((st[b]?.x ?? W / 2) - (st[a]?.x ?? W / 2)) || 1;
  beats.forEach((b) => {
    if (b.si !== curScene) { curScene = b.si; kitCur = kitFor(b.sc); state = parseCast(b.sc, kitCur); b.newScene = true; }
    b.kit = kitCur;
    const s0 = clone(state), anim = [], stageFx = [];
    const k = kitCur, sc = k.sc;
    for (const raw of [].concat(b.do ?? [])) {
      const [verb, ...rest] = raw.split(':');
      const [lhs, rhs] = (rest[0] ?? '').split('>'); const parts = (lhs ?? '').split(','); const id = parts[0];
      const need = (x) => { if (!state[x]) err(`beat "${b.say ?? raw}": "${x}" is not in the scene cast (add it to cast, use @off to enter later)`); return state[x]; };
      const target = (spec, who) => { if (spec === undefined) return state[who].home; if (state[spec]) return state[spec].x - sideOf(state, who, spec) * 0 - Math.sign(state[spec].x - state[who].x || 1) * 190 * sc; if (!isNaN(+spec)) return +spec; return posX(k, spec, 0); };
      switch (verb) {
        case 'enter': case 'enter_left': case 'enter_right': {
          const st = need(id);
          const from = verb === 'enter_left' ? 'left' : verb === 'enter_right' ? 'right' : (rhs ?? rest[1] ?? 'left').split('>')[0];
          const startX = from === 'right' ? k.bw + 220 : -220;
          s0[id].x = startX; s0[id].vis = true; st.vis = true;
          st.x = (rest[1] && rest[1].includes('>')) ? target(rest[1].split('>')[1], id) : st.home;
          if (st.x < 0 || st.x > k.bw) st.x = st.home;
          anim.push({ type: 'move', id }); break;
        }
        case 'exit': case 'exit_left': case 'exit_right': {
          const st = need(id);
          const dir = verb === 'exit_left' ? 'left' : verb === 'exit_right' ? 'right' : (rest[1] ?? 'right');
          st.x = dir === 'left' ? -260 : k.bw + 260;
          anim.push({ type: 'move', id, hideAfter: true }); break;
        }
        case 'walk': { const st = need(id); st.x = target(rhs, id); anim.push({ type: 'move', id }); break; }
        case 'run': case 'run_left': case 'run_right': {
          const st = need(id);
          if (verb === 'run_left') st.x = -240;
          else if (verb === 'run_right') st.x = k.bw + 240;
          else st.x = target(rhs, id);
          anim.push({ type: 'move', id, run: true, hideAfter: verb !== 'run' }); break;
        }
        case 'sit': case 'sit_down': need(id).sit = true; need(id).floor = false; break;
        case 'floor': need(id).floor = true; need(id).sit = false; break;
        case 'stand': case 'stand_up': Object.assign(need(id), { sit: false, floor: false, lie: false }); break;
        case 'lie': case 'sleep': Object.assign(need(id), { lie: true, sit: false, floor: false, sleep: verb === 'sleep' }); break;
        case 'wake': Object.assign(need(id), { lie: false, sleep: false, sit: true }); break;
        case 'hold': case 'carry': need(id).prop = { name: rest[1] ?? 'money', value: rest[2] }; break;
        case 'drop': need(id).prop = null; break;
        case 'give': { const a = id, bb = (rhs ?? '').split(':')[0]; need(a); need(bb); const pr = { name: rest[1] ?? state[a].prop?.name ?? 'money', value: rest[2] ?? state[a].prop?.value }; anim.push({ type: 'give', a, b: bb, prop: pr }); state[a].prop = null; state[bb].prop = pr; if (pr.name === 'money') b.autoSfx = (b.autoSfx || []).concat('coins'); break; }
        case 'hug': { const [a, bb] = parts; need(a); need(bb); const dir = Math.sign(state[bb].x - state[a].x) || 1; state[a].x = state[bb].x - dir * 88 * sc; anim.push({ type: 'move', id: a }); anim.push({ type: 'hug', a, b: bb }); break; }
        case 'look': case 'turn': { const st = need(id); st.look = rhs ? (state[rhs] ? rhs : rhs === 'left' ? -1 : rhs === 'right' ? 1 : null) : null; break; }
        case 'cam_zoom_in': case 'cam_zoom_out': case 'cam_pan_left': case 'cam_pan_right': case 'cam_shake': case 'lamp_on': case 'lamp_off': case 'day_to_night':
          stageFx.push(verb); if (verb === 'cam_shake') b.shake = true; break;
        case 'prop':
          stageFx.push(id || rest[1] || 'steam_rise'); break;
        case 'steam_rise': case 'screen_glow': case 'page_flip': case 'door_open': case 'curtain_sway':
          stageFx.push(verb); break;
        default: anim.push({ type: verb, id, to: rhs, arg: rest[1], arg2: rest[2] });
      }
    }
    b.s0 = s0; b.s1 = clone(state); b.anim = anim; b.stageFx = stageFx;
    for (const a of anim) if (a.hideAfter) b.s1[a.id].vis = false;
    if (b.s1) for (const a of anim) if (a.hideAfter) state[a.id].vis = false;
  });

  // ---------------------------------------------------------------- per-frame character state
  const D = (b) => b.T1 - b.T0;
  const moveDur = (b, id) => {
    const mv = b.anim.find(x => x.type === 'move' && x.id === id);
    const spd = mv?.run ? 440 : 230;
    return clamp(Math.abs(b.s1[id].x - b.s0[id].x) / (spd * b.kit.sc), mv?.run ? 0.35 : 0.6, Math.min(3.2, D(b) * 0.85));
  };
  const stateAt = (b, lt) => {
    const out = {};
    const easeFn = b.ease ? F.easeBy(b.ease) : eio;
    for (const id of Object.keys(b.s1)) {
      const a0 = b.s0[id] ?? b.s1[id], a1 = b.s1[id];
      const mv = b.anim.find(x => x.type === 'move' && x.id === id);
      const moving = !!mv;
      const isRun = !!mv?.run;
      const md = moving ? moveDur(b, id) : 0;
      const u = moving ? clamp(lt / md) : 1;
      const x = a0.x + (a1.x - a0.x) * easeFn(u);
      const settleDt = moving ? (lt - md) : -1;
      const stopSpring = (moving && u >= 1 && settleDt >= 0 && settleDt < 0.55)
        ? Math.sign(a1.x - a0.x) * (isRun ? 0.72 : 0.48) * Math.exp(-settleDt * 7.5) * Math.sin(settleDt * 18)
        : 0;
      const vel = (moving && u < 1)
        ? clamp((a1.x - a0.x) / Math.max(220, Math.abs(a1.x - a0.x) + 120) * Math.sin(Math.PI * u) * (isRun ? 1.45 : 1), -1.4, 1.4)
        : stopSpring;
      const paceAnim = b.anim.find(x => x.type === 'pace' && x.id === id);
      if (paceAnim) {
        const span = 90 * b.kit.sc, ph = lt * 2.1;
        out[id] = { ...a1, x: a1.x + Math.sin(ph) * span, walking: true, running: false, dir: Math.cos(ph) >= 0 ? 1 : -1, vel: Math.cos(ph) * 0.85, vis: true };
      } else {
        out[id] = { ...a1, x, walking: moving && u < 1, running: moving && u < 1 && isRun, dir: Math.sign(a1.x - a0.x), vel, vis: a1.vis || (moving && u < 1) || (a0.vis && moving) };
      }
      if (moving && mv.hideAfter && u >= 1) out[id].vis = false;
    }
    return out;
  };
  // ---------------------------------------------------------------- framing
  const headY = (k, id, st) => { const o = chars[id]; const s = k.sc * (o.__scale ?? 1); if (o.__animal) return k.floor - s * 0.8 * 90; return st.floor ? k.floor - 116 * s : st.sit ? k.floor - 180 * s : k.floor - 238 * s; };
  const frame = (b, st, shot, on) => {
    const k = b.kit; const visIds = Object.keys(st).filter(i => st[i].vis);
    const list = (on ? [].concat(on) : []).filter(i => st[i]);
    const grp = list.length ? list : visIds;
    const xs = grp.map(i => st[i].x);
    const mid = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : k.bw / 2;
    const span = xs.length ? Math.max(...xs) - Math.min(...xs) : 0;
    const one = grp[0], sN = one ? (chars[one].__animal ? 0.8 : (chars[one].__scale ?? 1)) : 1;
    if (VERT) {
      switch (shot) {
        case 'wide': { const z = clamp(1020 / (span + 340), 1.24, 1.78); return { x: mid, y: 560, z }; }
        case 'full': case 'two': { const z = clamp(980 / (span + 320 * k.sc / 1.5), 1.22, 1.88); return { x: mid, y: k.floor - 430 / z, z }; }
        case 'medium': { const z = clamp(1.75 / sN * (1.5 / k.sc), 1.45, 2.7); const lk = b.listener && st[b.listener] ? Math.sign(st[b.listener].x - st[one].x) * 80 / z : 0; return { x: st[one].x + lk, y: headY(k, one, st[one]) + 180 / z, z }; }
        case 'close': { const z = clamp(2.25 / sN * (1.5 / k.sc), 1.85, 3.4); return { x: st[one].x, y: headY(k, one, st[one]) + 100 / z, z }; }
        case 'extreme': { const z = clamp(3.0 / sN * (1.5 / k.sc), 2.5, 4.4); return { x: st[one].x, y: headY(k, one, st[one]) + 50 / z, z }; }
        default: return { x: mid, y: 560, z: 1.35 };
      }
    }
    switch (shot) {
      case 'wide': return { x: k.bw > W ? mid : W / 2, y: 540, z: 1.0 };
      case 'full': case 'two': { const z = clamp(1650 / (span + 640 * k.sc / 1.5), 1.02, 1.9); return { x: mid, y: k.floor - 470 / z, z }; }
      case 'medium': { const z = clamp(1.6 / sN * (1.5 / k.sc), 1.3, 2.9); const lk = b.listener && st[b.listener] ? Math.sign(st[b.listener].x - st[one].x) * 110 / z : 0; return { x: st[one].x + lk, y: headY(k, one, st[one]) + 200 / z, z }; }
      case 'ots': { const z = clamp(1.75 / sN * (1.5 / k.sc), 1.4, 2.8); const otsId = b.ots ?? b.listener; const lk = otsId && st[otsId] ? Math.sign(st[otsId].x - st[one].x) * 145 / z : 0; return { x: st[one].x + lk, y: headY(k, one, st[one]) + 185 / z, z }; }
      case 'close': { const z = clamp(2.25 / sN * (1.5 / k.sc), 1.9, 3.6); return { x: st[one].x, y: headY(k, one, st[one]) + 120 / z, z }; }
      case 'extreme': { const z = clamp(3.2 / sN * (1.5 / k.sc), 2.6, 4.6); return { x: st[one].x, y: headY(k, one, st[one]) + 60 / z, z }; }
      default: return { x: mid, y: 540, z: 1.0 };
    }
  };
  // default shot choice + continuity plan
  let prev = null;
  beats.forEach((b, k) => {
    const st = stateAt(b, 0);
    const speaker = b.by && b.by !== 'narrator' && !b.vo ? b.by : null;
    const others = Object.keys(st).filter(i => st[i].vis && i !== speaker && !chars[i].__animal);
    b.speaker = speaker;
    b.listener = speaker ? (prev && prev.speaker && prev.speaker !== speaker && st[prev.speaker]?.vis ? prev.speaker : others[0] ?? null) : null;
    if (!b.shot) {
      const emo = b.emotion;
      if (b.insert) b.shot = 'insert';
      else if (b.newScene) b.shot = 'wide';
      else if (['crying', 'surprised'].includes(emo) && (speaker || b.on)) b.shot = 'close';
      else if (speaker && b.listener && prev && prev.speaker && prev.speaker !== speaker) b.shot = 'medium';
      else if (speaker && b.listener && (!prev || prev.shot === 'wide')) b.shot = 'two';
      else if (speaker && !b.listener) b.shot = 'medium';
      else if (prev && prev.si === b.si && prev.shot !== 'insert') { b.shot = prev.shot; b.on = b.on ?? prev.on; }
      else b.shot = 'full';
    }
    if (!b.on && b.shot !== 'insert') b.on = ['two', 'full'].includes(b.shot) ? (speaker && b.listener ? [speaker, b.listener] : null) : (speaker ?? (b.anim.find(a => a.id)?.id) ?? Object.keys(st).find(i => st[i].vis));
    b.key = b.shot + ':' + [].concat(b.on ?? []).join(',');
    b.cut = !prev || prev.si !== b.si || prev.key !== b.key || prev.shot === 'insert' || b.shot === 'insert';
    b.move = b.move ?? (b.shot === 'wide' ? 'push' : b.cut ? (k % 3 === 2 ? 'pull' : 'push') : 'push');
    b.camStart = frame(b, st, b.shot, b.on);
    if (!b.cut && prev && prev.camEnd) b.camStart = prev.camEnd;
    if (b.move === 'pan' && prev && prev.camEnd && prev.si === b.si) { b.panFrom = prev.camEnd; b.cut = false; }
    if (b.move === 'cam_zoom_in' || b.stageFx?.includes('cam_zoom_in')) b.camEnd = { ...b.camStart, z: b.camStart.z * 1.18 };
    else if (b.move === 'cam_zoom_out' || b.stageFx?.includes('cam_zoom_out')) { b.camStart = { ...b.camStart, z: b.camStart.z * 1.18 }; b.camEnd = { ...b.camStart, z: Math.max(1, b.camStart.z / 1.18) }; }
    else if (b.move === 'cam_pan_left' || b.stageFx?.includes('cam_pan_left')) b.camEnd = { ...b.camStart, x: b.camStart.x - 240 };
    else if (b.move === 'cam_pan_right' || b.stageFx?.includes('cam_pan_right')) b.camEnd = { ...b.camStart, x: b.camStart.x + 240 };
    else {
      if (b.move === 'pull' && b.cut) b.camStart = { ...b.camStart, z: b.camStart.z * 1.06 };
      const zEnd = b.move === 'still' ? b.camStart.z : b.move === 'pull' ? Math.max(1, b.camStart.z / 1.06) : b.camStart.z * 1.06;
      b.camEnd = { ...b.camStart, z: zEnd };
    }
    b.prevBeat = prev;
    if (b.move === 'cam_shake') b.shake = true;
    prev = b;
  });
  const camAt = (b, lt, st) => {
    const d = D(b);
    const camEase = b.ease ? F.easeBy(b.ease) : eio;
    let target = b.camStart;
    const follow = Object.keys(st).filter(i => st[i].walking && [].concat(b.on ?? []).includes(i));
    if (follow.length || b.move === 'follow') { const f = frame(b, st, b.shot, b.on); target = { ...f, z: b.camStart.z }; }
    const u = camEase(lt / Math.max(1, d));
    let c = {
      x: target.x + (b.camEnd.x - b.camStart.x) * u,
      y: target.y + (b.camEnd.y - b.camStart.y) * u,
      z: target.z + (b.camEnd.z - b.camStart.z) * u,
    };
    if ((b.shake || b.emotion === 'shocked' || b.bubbleStyle === 'shout') && lt < 0.45) {
      c.z *= 1 + Math.sin((lt / 0.45) * Math.PI) * 0.065;
    }
    if (b.panFrom) { const up = camEase(lt / Math.min(1.6, d * 0.6)); c = { x: b.panFrom.x + (c.x - b.panFrom.x) * up, y: b.panFrom.y + (c.y - b.panFrom.y) * up, z: b.panFrom.z + (c.z - b.panFrom.z) * up }; }
    const k = b.kit;
    const hw = OUT_W / 2, hh = OUT_H / 2;
    c.z = Math.max(1, c.z);
    if (c.z >= 1) {
      c.x = clamp(c.x, hw / c.z, Math.max(hw / c.z, k.bw - hw / c.z));
      if (!VERT) c.y = clamp(c.y, hh / c.z, H - hh / c.z);
      else if (c.z >= OUT_H / H) c.y = clamp(c.y, hh / c.z, H - hh / c.z);
    }
    return c;
  };

  // ---------------------------------------------------------------- drawing one beat
  const angOf = (p) => Array.isArray(p) ? p : (L.POSES[p ?? 'down'] ?? L.POSES.down);
  function computePose(b, id, st, c, lt) {
    const o = chars[id], s = st[id], a = b.anim, d = D(b), isSp = id === b.speaker;
    let expr = (b.face && b.face[id]) ?? (a.find(x => x.id === id && EXPRS.includes(x.type === 'cry' ? 'crying' : x.type === 'smile' ? 'happy' : x.type))?.type) ?? null;
    if (expr === 'cry') expr = 'crying'; if (expr === 'smile') expr = 'happy';
    if (!expr) expr = isSp ? (b.emotion ?? 'neutral') : (b.sc.mood === 'sad' && !b.emotion ? 'sad' : REACT[b.emotion ?? 'neutral'] ?? 'neutral');
    const ov = { expr };
    const lookTo = s.look ?? (b.speaker && !isSp && st[b.speaker]?.vis ? b.speaker : isSp && b.listener ? b.listener : null);
    ov.look = typeof lookTo === 'number' ? lookTo : lookTo && st[lookTo] ? Math.sign(st[lookTo].x - s.x) * 0.9 : (s.walking ? s.dir : 0);
    if (b.facing && b.facing[id]) ov.facing = b.facing[id];
    else ov.faceTurn = s.walking ? clamp(s.dir * 0.52, -0.55, 0.55) : clamp(ov.look * 0.42, -0.5, 0.5);
    const tm = b.sc.time ?? locs[b.sc.location].time ?? 'day';
    const fxS = b.stageFx ?? [];
    if (fxS.includes('lamp_on')) ov.rim = { col: '#ffcf7a', op: 0.68, dir: 1 };
    else if (tm === 'golden') ov.rim = { col: '#ffd27a', op: 0.62, dir: -1 };
    else if (tm === 'dusk') ov.rim = { col: '#f2a47a', op: 0.45, dir: -1 };
    else if (tm === 'night' && !b.kit.indoor) ov.rim = { col: '#8eaee6', op: 0.48, dir: 1 };
    else if (tm === 'morning') ov.rim = { col: '#fff1b8', op: 0.35, dir: -1 };
    if (expr === 'sad' || expr === 'crying') { ov.lookY = 0.5; ov.lidAdd = 0.15; }
    if (expr === 'annoyed') { ov.look = ov.look || 0.7; }
    if (expr === 'shy') { ov.headTilt = -5; ov.lookY = 0.35; }
    if (expr === 'smug') { ov.headTilt = 4; }
    if (expr === 'laughing') { ov.headDy = -Math.abs(Math.sin(c.T * 14)) * 4; ov.sqX = 1 + Math.sin(c.T * 14) * 0.025; }
    if (expr === 'crying') { ov.headDx = Math.sin(c.T * 22) * 1.4; ov.headDy = Math.abs(Math.sin(c.T * 9)) * 2.5; }
    if (expr === 'sleepy') { ov.headTilt = Math.sin(c.T * 1.6) * 7; ov.headDy = Math.max(0, Math.sin(c.T * 1.6)) * 5; }
    if (expr === 'angry') { ov.lean = (ov.look || 1) * 3.5; }
    if (expr === 'excited') { ov.headDy = -Math.abs(Math.sin(c.T * 8)) * 5; ov.sqX = 1 + Math.sin(c.T * 12) * 0.025; }
    if (expr === 'shocked' || expr === 'scared') { ov.headDx = -4; ov.headDy = -3; if (lt < 0.35) { ov.lean = -4; ov.sqX = 0.96; ov.sqY = 1.05; } }
    if (s.sleep) ov.exprOverride = { lid: 0.95, mouth: 'line' };
    if (b.fx && b.fx[id]) ov.fx = [...(ov.fx ?? []), ...[].concat(b.fx[id])];
    if (s.running) {
      const ph = c.T * 13.5;
      Object.assign(ov, { walk: ph, poseL: [32 + 34 * Math.sin(ph), -78 + 22 * Math.sin(ph)], poseR: [32 - 34 * Math.sin(ph), -78 - 22 * Math.sin(ph)], lean: (s.dir || 1) * 10, sqX: 1 + Math.sin(ph * 2) * 0.035 });
    } else if (s.walking) {
      const ph = c.T * 7.2;
      Object.assign(ov, { walk: ph, poseL: [6 + 18 * Math.sin(ph), 8 + 24 * Math.sin(ph)], poseR: [6 - 18 * Math.sin(ph), 8 - 24 * Math.sin(ph)] });
    }
    if (s.vel) ov.vel = s.vel;
    if (s.sit || s.floor) ov.sit = true;
    const wth = b.sc.weather ?? locs[b.sc.location].weather;
    const propOpts = (name, val) => ({ value: val, skin: o.skin, t: c.T, lit: true, rain: wth === 'rain', held: name === 'umbrella' });
    if (s.prop) {
      if (s.prop.name === 'umbrella') {
        ov.poseR = [24, 152]; ov.poseL = 'down'; ov.propHand = 'R';
        ov.propSvg = g((PROPS.umbrella)(propOpts('umbrella', s.prop.value)), 'translate(4 -152) scale(1.22)');
      } else {
        ov.poseL = 'hold'; ov.poseR = 'hold'; ov.propHand = 'C';
        ov.propSvg = (PROPS[s.prop.name] ?? PROPS.money)(propOpts(s.prop.name, s.prop.value));
      }
    }
    for (const x of a) {
      if (x.id !== id && x.a !== id && x.b !== id) continue;
      const toward = x.to && st[x.to] ? Math.sign(st[x.to].x - s.x) : 1;
      const arm = toward < 0 ? 'poseL' : 'poseR';
      if (x.type === 'point' || x.type === 'pointing') { ov[arm] = 'point'; ov[arm === 'poseL' ? 'handL' : 'handR'] = 'pointing'; }
      if (x.type === 'wave') { ov.poseR = [140 + 15 * Math.sin(c.T * 9), 168]; ov.handR = 'open_palm'; }
      if (x.type === 'pray') { ov.poseL = 'pray'; ov.poseR = 'pray'; ov.lookY = -0.6; }
      if (x.type === 'phone') { ov.poseR = 'phone'; ov.propHand = 'R'; ov.propSvg = PROPS.phone(); }
      if (x.type === 'scroll_phone') { ov.poseL = 'hold'; ov.poseR = [20, -90 + 6 * Math.sin(c.T * 6)]; ov.propHand = 'C'; ov.propSvg = PROPS.smartphone({ lit: true }); ov.lookY = 0.55; }
      if (x.type === 'read') { const pr = x.arg && PROPS[x.arg] ? x.arg : 'open_book'; ov.poseL = [20, -120]; ov.poseR = [20, -120]; ov.propHand = 'C'; ov.propSvg = PROPS[pr](propOpts(pr)); ov.lookY = 0.35; }
      if (x.type === 'cook') { ov.poseR = [55, -20 + 25 * Math.sin(c.T * 5)]; ov.look = toward; }
      if (x.type === 'sew') { ov.poseL = [10, -75]; ov.poseR = [14, -70 + 14 * Math.sin(c.T * 6)]; ov.lookY = 0.9; ov.propHand = 'R'; ov.propSvg = PROPS.needle(); }
      if (x.type === 'sip') { const pr = x.arg && PROPS[x.arg] ? x.arg : 'tea_cup'; ov.poseR = [18, -148 + 10 * Math.sin(c.T * 3.5)]; ov.propHand = 'R'; ov.propSvg = PROPS[pr](propOpts(pr)); ov.headTilt = -4; }
      if (x.type === 'pour') { const pr = x.arg && PROPS[x.arg] ? x.arg : 'brass_kettle'; ov.poseR = [44, -40 + 14 * Math.sin(c.T * 4)]; ov.propHand = 'R'; ov.propSvg = g(PROPS[pr](propOpts(pr)), 'rotate(-24)'); }
      if (x.type === 'stir') { const pr = x.arg && PROPS[x.arg] ? x.arg : 'porcelain_cup'; ov.poseL = 'hold'; ov.poseR = [18 + 8 * Math.sin(c.T * 7), -78 + 8 * Math.cos(c.T * 7)]; ov.propHand = 'C'; ov.propSvg = PROPS[pr](propOpts(pr)); ov.lookY = 0.5; }
      if (x.type === 'laptop') { ov.poseR = [18, -78 + 6 * Math.sin(c.T * 11)]; ov.poseL = [18, -78 - 6 * Math.sin(c.T * 11)]; ov.propHand = 'C'; ov.propSvg = PROPS.laptop_code(); ov.lookY = 0.45; }
      if (x.type === 'write') { ov.poseL = 'hold'; ov.poseR = [24 + 5 * Math.sin(c.T * 9), -68]; ov.propHand = 'C'; ov.propSvg = PROPS.notebook(); ov.lookY = 0.55; }
      if (x.type === 'present') { ov[arm] = 'present'; ov[arm === 'poseL' ? 'handL' : 'handR'] = 'open_palm'; }
      if (x.type === 'think') { ov.poseR = 'chin'; ov.headTilt = -5; ov.lookY = -0.35; }
      if (x.type === 'rub_eyes') { ov.poseR = [20, -155 + 6 * Math.sin(c.T * 8)]; ov.lidAdd = 0.5; }
      if (x.type === 'stretch') { ov.poseL = 'stretch'; ov.poseR = 'stretch'; ov.headDy = -4; ov.lidAdd = 0.35; }
      if (x.type === 'check_watch') { ov.poseL = 'watch'; ov.propHand = 'L'; ov.propSvg = PROPS.wristwatch({ t: c.T }); ov.look = -0.7; ov.lookY = 0.5; }
      if (x.type === 'take_medicine') { const pr = x.arg && PROPS[x.arg] ? x.arg : 'medicine_bottle'; ov.poseL = 'hold'; ov.poseR = [20, -145]; ov.propHand = 'R'; ov.propSvg = PROPS[pr](propOpts(pr)); }
      if (x.type === 'nod') ov.headDy = Math.abs(Math.sin(c.T * 6)) * 4;
      if (x.type === 'shake' || x.type === 'shake_head') ov.headDx = Math.sin(c.T * 10) * 4;
      if (x.type === 'bow' || x.type === 'shame') { ov.headDy = 7; ov.lookY = 1; ov.lidAdd = 0.35; }
      if (x.type === 'wipe') { ov.poseR = [20, -150]; }
      if (x.type === 'eat') { ov.poseR = [20, -150 + 20 * Math.max(0, Math.sin(c.T * 4))]; }
      if (x.type === 'fx' && x.arg) ov.fx = [...(ov.fx ?? []), ...x.arg.split(',').filter(Boolean)];
      if (x.type === 'hand' && x.arg) {
        const hp = x.arg;
        if (hp === 'crossed_arms') { ov.poseL = 'crossed_arms'; ov.poseR = 'crossed_arms'; }
        else if (hp === 'pointing') { ov[arm] = 'point'; ov[arm === 'poseL' ? 'handL' : 'handR'] = 'pointing'; }
        else if (hp === 'holding_cup') { ov.poseL = 'hold'; ov.poseR = 'hold'; ov.propHand = 'C'; ov.propSvg = ov.propSvg ?? PROPS.tea_cup(propOpts('tea_cup')); }
        else if (hp === 'holding_phone') { ov.poseR = 'hold'; ov.propHand = 'R'; ov.propSvg = ov.propSvg ?? PROPS.smartphone({ lit: true }); }
        else if (hp === 'holding_book') { ov.poseL = 'hold'; ov.poseR = 'hold'; ov.propHand = 'C'; ov.propSvg = ov.propSvg ?? PROPS.open_book(); }
        else { ov.handL = hp; ov.handR = hp; if (hp === 'open_palm') ov.poseR = 'present'; if (hp === 'fist') ov.poseR = [28, -50]; }
      }
      if (x.type === 'hug') { const u = sm((lt - 0.4) / 0.6); ov.poseL = [10 + 50 * u, -10 - 60 * u]; ov.poseR = [10 + 50 * u, -10 - 60 * u]; ov.lidAdd = 0.4 * u; }
      if (x.type === 'give') {
        const u1 = sm(lt / (d * 0.35)), u2 = sm((lt - d * 0.25) / (d * 0.3)), dirG = Math.sign((st[x.b]?.x ?? 0) - (st[x.a]?.x ?? 0)) || 1;
        if (id === x.a) { const armA = dirG < 0 ? 'poseL' : 'poseR'; ov[armA] = [10 + 55 * (lt < d * 0.7 ? u1 : 1 - sm((lt - d * 0.7) / (d * 0.2))), 4 + 76 * u1]; if (lt < d * 0.55) { delete ov.propSvg; } }
        if (id === x.b) { const armB = dirG < 0 ? 'poseR' : 'poseL'; if (lt < d * 0.6) { ov[armB] = [10 + 55 * u2, 4 + 76 * u2]; delete ov.propSvg; ov.poseL = ov.poseL === 'hold' ? 'down' : ov.poseL; ov.poseR = ov.poseR === 'hold' ? 'down' : ov.poseR; ov[armB] = [10 + 55 * u2, 4 + 76 * u2]; } }
      }
    }
    if (o.prop === 'stick' && !ov.poseR && !s.walking) ov.poseR = [14, 4];
    if (!isSp && b.speaker && st[b.speaker]?.vis && !s.sleep && !s.walking && !['angry', 'shocked', 'sad', 'crying'].includes(expr) && ov.headDy == null) {
      const phN = (c.T + id.length * 0.7) % 3.4;
      if (phN < 0.65) ov.headDy = Math.sin(phN * Math.PI / 0.65) * 3.0;
    }
    if (!s.walking && !s.running && !s.lie && ov.sqX == null) {
      const br = Math.sin(c.T * 2.2 + id.length) * 0.014;
      ov.sqX = +(1 + br).toFixed(4);
      ov.sqY = +(1 - br * 0.7).toFixed(4);
    }
    return ov;
  }
  function drawChar(b, id, st, c, lt) {
    const o = chars[id], k = b.kit, s = st[id];
    if (!s.vis) return '';
    const a = b.anim, isSp = id === b.speaker;
    const ov = computePose(b, id, st, c, lt);
    const expr = ov.expr;
    const lookTo = s.look ?? (b.speaker && !isSp && st[b.speaker]?.vis ? b.speaker : isSp && b.listener ? b.listener : null);
    let floorBlend = s.floor ? 1 : 0;
    if (!b.newScene && !s.walking && b.prevBeat && lt < 0.40) {
      const prevLt = Math.max(0, D(b.prevBeat) - 0.02);
      const prevSt = stateAt(b.prevBeat, prevLt);
      if (prevSt[id]?.vis && !prevSt[id]?.lie) {
        const tSit = sm(lt / 0.40);
        const l0s = prevSt[id].sit || prevSt[id].floor ? 58 : 0, l1s = s.sit || s.floor ? 58 : 0;
        if (l0s !== l1s) {
          const over = Math.sin(tSit * Math.PI) * (l1s > l0s ? 5.5 : -4.5);
          ov.sitLift = Math.max(0, l0s + (l1s - l0s) * tSit + over);
        }
        const f0 = prevSt[id].floor ? 1 : 0, f1 = s.floor ? 1 : 0;
        floorBlend = f0 + (f1 - f0) * tSit;
        if (lt < 0.28) {
          const pOv = computePose(b.prevBeat, id, prevSt, { ...c, T: b.prevBeat.T1 - 0.02 }, prevLt);
          const tB = sm(lt / 0.28);
          const l0 = angOf(pOv.poseL), l1 = angOf(ov.poseL);
          const r0 = angOf(pOv.poseR), r1 = angOf(ov.poseR);
          ov.poseL = [l0[0] + (l1[0] - l0[0]) * tB, l0[1] + (l1[1] - l0[1]) * tB];
          ov.poseR = [r0[0] + (r1[0] - r0[0]) * tB, r0[1] + (r1[1] - r0[1]) * tB];
          ov.headTilt = (pOv.headTilt ?? 0) + ((ov.headTilt ?? 0) - (pOv.headTilt ?? 0)) * tB;
        }
      }
    }
    // draw
    const ageScale = o.__scale ?? (o.age === 'toddler' ? 0.58 : (o.age === 'child' || ['boy', 'kid', 'child'].includes(o.role)) ? 0.76 : 1);
    const sc = k.sc * (s.zScale ?? 1) * ageScale;
    const baseFloor = k.floor + (s.yOff ?? 0) * k.sc;
    if (o.__animal) {
      const mouth = isSp && P.mouthOf(spkOf(id), c.ta, c.gap); const fl = s.walking ? s.dir : (lookTo && st[lookTo] ? Math.sign(st[lookTo].x - s.x) : (s.x < k.bw / 2 ? 1 : -1));
      return g(animal({ species: o.species, color: o.color, spots: o.spots, t: c.T, seed: id.length, flip: fl || 1, expr: ['happy', 'sad', 'angry', 'surprised', 'sleepy', 'worried', 'scared', 'crying'].includes(expr) ? expr : 'neutral', mouth: !!mouth && mouth !== 'line', walk: s.walking ? c.T * (s.running ? 13.5 : 7) : undefined }), `translate(${s.x} ${baseFloor + 6}) scale(${sc * 0.8 * (o.__scale ?? 1)})`);
    }
    if (isSp) {
      ov.spk = spkOf(id);
      if (ov.mouth && ov.mouth !== 'line') ov.headTilt = (ov.headTilt ?? 0) + Math.sin(c.T * 11.5) * 1.6;
    }
    const rackDim = !isSp && b.say && (b.shot === 'cu' || b.shot === 'close') ? ' opacity="0.86"' : '';
    if (s.lie) { // lying on the bed (room) or mat
      const bedY = baseFloor - 300;
      return g(F.character({ ...F.K.clean(o), ...ov, noShadow: true, exprOverride: s.sleep ? { lid: 0.95 } : ov.exprOverride }), `translate(${s.x + 150 * sc * (o.__scale ?? 1)} ${bedY}) rotate(-90) scale(${sc * (o.__scale ?? 1)})`);
    }
    let y = baseFloor + floorBlend * 64 * sc * (o.__scale ?? 1);
    if (ov.facing === 'back') {
      const bSvg = L.characterBack({ ...F.K.clean(o), ...ov, noShadow: s.floor || s.sit });
      return g(bSvg, `translate(${s.x} ${y}) scale(${sc * (o.__scale ?? 1)})`);
    }
    if (ov.facing === 'side_left' || ov.facing === 'side_right') {
      const sSvg = L.characterSide({ ...F.K.clean(o), ...ov, noShadow: s.floor || s.sit }, ov.facing === 'side_left' ? 'left' : 'right');
      return g(sSvg, `translate(${s.x} ${y}) scale(${sc * (o.__scale ?? 1)})`, rackDim);
    }
    let svg = '';
    if (k.reflect && !s.floor) {
      const shx = k.reflect.water ? ` skewX(${(Math.sin(c.T * 4.2 + s.x * 0.04) * 2.4).toFixed(2)})` : '';
      const rcId = L.uid('rc');
      svg += `<clipPath id="${rcId}"><rect x="-300" y="${y - 2}" width="${k.bw + 600}" height="${H - y + 40}"/></clipPath>`;
      if (k.reflect.water) svg += ell(s.x, y + 8, 62 * sc, 10 * sc, '#dff0f8', { stroke: 'none', op: 0.15 });
      svg += g(g(F.character({ ...F.K.clean(o), ...ov, noShadow: true, exprOverride: ov.exprOverride }), `translate(${s.x} ${y + 2}) scale(${sc * (o.__scale ?? 1)} ${(-sc * 0.42 * (o.__scale ?? 1)).toFixed(3)})${shx}`, { op: k.reflect.op }), null, { clip: `url(#${rcId})` });
    }
    if (s.walking && !k.indoor) {
      const stepPh = (c.T * (s.running ? 13.5 : 7.2)) % Math.PI;
      if (stepPh < 0.55) {
        const dp = stepPh / 0.55;
        const dx = s.x - (s.dir || 1) * (14 + dp * 16) * sc;
        svg += ell(dx, baseFloor - 4 - dp * 9, (6 + dp * 7) * sc, (3.2 + dp * 3) * sc, '#d8c5a0', { stroke: 'none', op: +(0.32 * (1 - dp)).toFixed(2) });
      }
    }
    if (s.floor) svg += g(ell(0, 14, 134, 16, '#2b211b', { stroke: 'none', op: 0.16 }) + rect(-120, -24, 240, 40, '#d9c38e', { sw: 2.6, rx: 4 }) + [...Array(10)].map((_, i) => line(-110 + i * 24, -22, -110 + i * 24, 14, { stroke: '#a88f58', sw: 1.4 })).join(''), `translate(${s.x} ${baseFloor + 4}) scale(${sc * (o.__scale ?? 1)})`);
    if (s.sit && !s.floor) svg += g(ell(0, 2, 62, 12, '#2b211b', { stroke: 'none', op: 0.18 }) + rect(-48, -78, 96, 14, '#8a5634', { rx: 3 }) + line(-40, -64, -40, -4, { stroke: '#5e3820', sw: 6 }) + line(40, -64, 40, -4, { stroke: '#5e3820', sw: 6 }), `translate(${s.x} ${baseFloor}) scale(${sc * (o.__scale ?? 1)})`);
    const shV = E.shadowVec(b.sc.time ?? locs[b.sc.location].time ?? 'day');
    svg += P.actor(o, { ...ov, shDx: shV.dx, shSc: shV.sc, shOp: shV.op, noShadow: s.floor || s.sit }, c, s.x, y, sc, (id.length * 7) % 11);
    if (s.floor) { // lap cloth hides crossed legs (kantha if sewing)
      const sewing = a.some(x => x.type === 'sew' && x.id === id);
      const cloth = o.lungi ? o.lungi : (o.skirt ?? o.pajama ?? o.top ?? '#c9352b'); const lap = F.path('M -78 6 Q -84 -30 -40 -34 L 40 -34 Q 84 -30 78 6 Q 60 18 0 16 Q -60 18 -78 6 Z', String(cloth).startsWith('#') ? cloth : '#c9352b', { sw: 2.6 }) + (o.border ? F.path('M -76 2 Q 0 14 76 2', 'none', { stroke: o.border, sw: 5 }) : '') + ell(-62, 10, 13, 7, o.skin, { sw: 2 }) + ell(62, 10, 13, 7, o.skin, { sw: 2 });
      svg += g(lap + (sewing ? g(PROPS.kantha({ w: 150, h: 46 }), 'translate(0 -22)') : ''), `translate(${s.x} ${baseFloor - 4}) scale(${sc * (o.__scale ?? 1)})`);
    }
    return svg;
  }
  function bubbleScreen(b, st, cm, c) {
    // speech bubble in SCREEN space above the speaker's head, never cut off
    if (!b.speaker) return '';
    const si = voice ? null : b.sentIdx;
    const k = b.kit, o = chars[b.speaker], s = st[b.speaker];
    if (!s || !s.vis) return '';
    const sents = voice ? (b.sent ? [...Array(b.sent[1] - b.sent[0] + 1)].map((_, i) => b.sent[0] + i) : []) : (si !== undefined ? [si] : []);
    let out = '';
    for (const i of sents) {
      const S1 = P.SENTS[i]; if (!S1 || S1.tag || c.ta < S1.s - 0.05 || c.ta > S1.e + 0.5) continue;
      const lines = F.wrap(S1.t, VERT ? 24 : 30), size = VERT ? 34 : 36, w = Math.max(...lines.map(l => l.length)) * size * 0.5 + 60, h = lines.length * size * 1.32 + size * 0.62;
      const top = o.__animal ? k.floor - k.sc * 0.8 * 140 : (s.floor ? k.floor - 160 * k.sc * (o.__scale ?? 1) : s.sit ? k.floor - 240 * k.sc * (o.__scale ?? 1) : k.floor - 305 * k.sc * (o.__scale ?? 1));
      const hx = (s.x - cm.x) * cm.z + OUT_W / 2, hy = (top - cm.y) * cm.z + OUT_H / 2;
      let bx = clamp(hx, w / 2 + 24, OUT_W - w / 2 - 24), by = clamp(hy - 24, h + 30, OUT_H - (VERT ? 220 : 80)), tail = clamp(hx - bx, -w / 2 + 30, w / 2 - 30);
      if (by - h < 20) { by = h + 30; tail = clamp(hx - bx, -w / 2 + 30, w / 2 - 30); }
      if (hx < -80 || hx > OUT_W + 80) { by = h + 40; tail = 0; }
      const p = back((c.ta - S1.s + 0.05) / 0.22), outA = clamp((S1.e + 0.5 - c.ta) / 0.15);
      const emo = (b.face && b.face[b.speaker]) ?? b.emotion ?? 'neutral';
      const style = b.bubbleStyle ?? b.style ?? (['angry', 'shocked'].includes(emo) ? 'angry' : b.anim.some(x => x.type === 'think') ? 'thought' : b.anim.some(x => ['phone', 'scroll_phone'].includes(x.type)) ? 'phone' : ['shy', 'scared'].includes(emo) ? 'whisper' : 'normal');
      out += g(F.bub(0, 0, lines, { size, w, tail, style }), `translate(${bx} ${by}) scale(${0.6 + 0.4 * p})`, { op: Math.min(clamp(p * 2), outA) });
    }
    return out;
  }
  const subtitleText = (t, a = 1) => F.subtitleBox(t, a, OUT_W, OUT_H);
  function drawInsert(b, c) {
    const ins = b.insert, lt = c.T - b.T0, z = 1 + 0.08 * eio(lt / D(b));
    const cx = OUT_W / 2, cy = OUT_H / 2, scF = VERT ? 0.9 : 1;
    let s = `<rect width="${OUT_W}" height="${OUT_H}" fill="${ins.bg ?? '#4a3426'}"/><circle cx="${cx}" cy="${cy + 20}" r="${VERT ? 680 : 760}" fill="#8a6a4e" opacity=".5"/>`;
    if (ins.type === 'photo') s += g(portrait(L, F.K.clean(chars[ins.of]), { deceased: !!ins.deceased, id: b.si + '_' + b.bi }), `translate(${cx} ${cy}) scale(${1.7 * scF})`);
    else if (ins.type === 'money') s += S.taka(cx, cy + 20, 2.4 * scF, ins.value ?? '১০০', ins.color ?? '#8ea6c9');
    else if (ins.type === 'text' || ins.type === 'letter') s += g(rect(-420, -260, 840, 520, '#fbf8f0', { sw: 3, rx: 6 }) + F.wrap(String(ins.value ?? ''), 24).map((l, i, arr) => text(0, -20 * arr.length + i * 74 + 20, l, { size: 54 })).join(''), `translate(${cx} ${cy}) scale(${scF}) rotate(-1.5)`);
    else if (ins.type === 'clock') s = `<rect width="${OUT_W}" height="${OUT_H}" fill="#d9c6a0"/>` + S.wallClock(cx, cy, 320 * scF, (ins.from ?? 9) + lt * (ins.speed ?? 1.5), (lt * (ins.speed ?? 1.5) * 60) % 60);
    else if (ins.type === 'object') s += g((PROPS[ins.prop] ?? PROPS.money)({ value: ins.value, color: ins.color, full: ins.full, empty: ins.empty, t: clamp(lt / Math.max(0.1, D(b))) }), `translate(${cx} ${cy + 40}) scale(${(ins.scale ?? 4) * scF})`);
    else if (ins.type === 'card') s = `<rect width="${OUT_W}" height="${OUT_H}" fill="#0f0b08"/>` + g(text(cx, cy + 20, ins.value ?? '', { size: VERT ? 52 : 64, fill: '#e9dcc0' }), null, { op: Math.min(sm(lt / 0.4), sm((D(b) - lt) / 0.35)) });
    if (ins.type !== 'card') s = g(s, `translate(${cx} ${cy}) scale(${z}) translate(${-cx} ${-cy})`);
    return s;
  }
  function drawBeat(b, c) {
    const lt = c.T - b.T0;
    if (b.insert) {
      let s = drawInsert(b, c);
      // the line spoken over an insert becomes a subtitle
      const i = voice ? (b.sent ? b.sent[0] : null) : b.sentIdx;
      if (i !== null && i !== undefined && P.SENTS[i] && b.speaker) { const S1 = P.SENTS[i]; if (c.ta >= S1.s - 0.05 && c.ta <= S1.e + 0.3) s += subtitleText(S1.t, Math.min(clamp((c.ta - S1.s + 0.05) / 0.12), clamp((S1.e + 0.3 - c.ta) / 0.12))); }
      return s + (b.sc.memory ? memoryFX(1, OUT_W, OUT_H) : '');
    }
    const st = stateAt(b, lt), k = b.kit;
    if (Array.isArray(b.split) && b.split.length >= 2) {
      const [idA, idB] = b.split;
      const drawHalf = (id, locName, sideIdx) => {
        const lk = locName && locs[locName] ? kitFor({ location: locName, time: b.sc.time }) : k;
        const charObj = { ...(st[id] || {}), x: lk.bw / 2, vis: true };
        const fakeSt = { [id]: charObj };
        const cmH = { x: lk.bw / 2, y: headY(lk, id, charObj) + 120, z: (VERT ? 1.55 : 1.75) * (1.5 / lk.sc) };
        const halfSvg = lk.draw({ ...c, cx: cmH.x, cz: cmH.z }) + drawChar({ ...b, kit: lk, speaker: id, listener: null }, id, fakeSt, c, lt);
        const pw = VERT ? OUT_W : OUT_W / 2, ph = VERT ? OUT_H / 2 : OUT_H;
        const x0 = VERT ? 0 : sideIdx * pw, y0 = VERT ? sideIdx * ph : 0;
        const active = b.speaker === id;
        const dim = b.speaker && !active ? `<rect x="${x0}" y="${y0}" width="${pw}" height="${ph}" fill="#0a0e16" opacity=".28"/>` : '';
        return { svg: F.panel(halfSvg, cmH, x0, pw, y0, ph) + dim, lk, charObj, cmH, x0, y0, pw, ph };
      };
      const locA = chars[idA]?.__phoneLocation ?? (b.splitLoc && b.splitLoc[0]);
      const locB = chars[idB]?.__phoneLocation ?? (b.splitLoc && b.splitLoc[1]);
      const hA = drawHalf(idA, locA, 0), hB = drawHalf(idB, locB, 1);
      let spOut = hA.svg + hB.svg;
      spOut += VERT ? line(0, OUT_H / 2, OUT_W, OUT_H / 2, { stroke: '#2b211b', sw: 12 }) : line(OUT_W / 2, 0, OUT_W / 2, OUT_H, { stroke: '#2b211b', sw: 12 });
      if (b.speaker) {
        const ah = b.speaker === idB ? hB : hA;
        const cmBub = { x: ah.cmH.x - ((ah.x0 + ah.pw / 2) - OUT_W / 2) / ah.cmH.z, y: ah.cmH.y - ((ah.y0 + ah.ph / 2) - OUT_H / 2) / ah.cmH.z, z: ah.cmH.z };
        spOut += bubbleScreen({ ...b, kit: ah.lk }, { [b.speaker]: ah.charObj }, cmBub, c);
      }
      const gr = F.gradeFX(b.sc.grade ?? SPraw.grade, OUT_W, OUT_H);
      return spOut + (gr || '');
    }
    const cm = camAt(b, lt, st);
    let scene = '';
    if (VERT) {
      const tm = b.sc.time ?? locs[b.sc.location].time ?? 'day';
      const topC = k.indoor ? (tm === 'night' ? '#181e30' : '#d6c8b2') : (tm === 'night' ? '#141a30' : tm === 'golden' ? '#e9b76f' : tm === 'dusk' ? '#6f7090' : '#aebbbd');
      const botC = k.indoor ? (tm === 'night' ? '#1e1814' : '#785a3e') : (tm === 'night' ? '#242228' : '#a88a5e');
      scene += rect(-400, -1200, k.bw + 800, 1210, topC, { stroke: 'none' }) + rect(-400, 1074, k.bw + 800, 1200, botC, { stroke: 'none' });
    }
    const dofOpt = b.dof ?? b.sc.dof;
    const dofId = dofOpt === false || dofOpt === 'off' ? null : dofOpt === 1 || dofOpt === 'soft' ? 'dof1' : dofOpt === 2 || dofOpt === 'strong' ? 'dof2' : (['close', 'extreme', 'ots'].includes(b.shot) ? 'dof2' : b.shot === 'medium' ? 'dof1' : null);
    const bgSvg = k.draw({ ...c, cx: cm.x, cz: cm.z, particles: b.particles ?? b.sc.particles });
    scene += dofId ? g(bgSvg, null, { filter: `url(#${dofId})` }) : bgSvg;
    const otsId = (b.shot === 'ots' || b.ots) ? (b.ots ?? b.listener) : null;
    const order = Object.keys(st).sort((p, q) => (st[p].depth ?? 1) - (st[q].depth ?? 1) || (chars[p].__animal ? 0 : 1) - (chars[q].__animal ? 0 : 1) || (st[p].lie ? -1 : 0));
    for (const id of order) if (id !== otsId || id === b.speaker) scene += drawChar(b, id, st, c, lt);
    if (k.fg) {
      const fgSvg = k.fg({ ...c, cx: cm.x, cz: cm.z, st });
      scene += (dofId === 'dof2' && !k.indoor && fgSvg) ? g(fgSvg, null, { filter: 'url(#fgSoft)' }) : fgSvg;
    }
    if (otsId && otsId !== b.speaker && st[otsId]?.vis && !chars[otsId].__animal) {
      const spX = st[b.speaker]?.x ?? cm.x;
      const side = st[otsId].x >= spX ? 1 : -1;
      const ox = cm.x + side * (OUT_W / (2 * cm.z)) * 0.68;
      const oy = cm.y + (OUT_H / (2 * cm.z)) * 1.15;
      const osc = (k.sc * 1.85 * (chars[otsId].__scale ?? 1)) / cm.z;
      scene += g(L.characterBack({ ...F.K.clean(chars[otsId]), sit: st[otsId].sit, t: c.T }), `translate(${ox.toFixed(1)} ${oy.toFixed(1)}) scale(${osc.toFixed(3)})`, { op: 0.96, filter: 'url(#fgSoft)' });
    }
    // stage & prop micro-animations (steam_rise, screen_glow, page_flip, door_open, curtain_sway)
    const fx = b.stageFx ?? [];
    if (fx.includes('steam_rise')) {
      for (let i = 0; i < 3; i++) { const x = k.bw * 0.5 + (i - 1) * 18, dy = ((c.T * 24 + i * 12) % 36); scene += F.path(`M ${x} ${k.floor - 180 - dy} q 8 -14 0 -28`, 'none', { stroke: '#f8f5ec', sw: 3, op: 0.6 }); }
    }
    if (fx.includes('screen_glow')) {
      const scId = b.anim.find(x => ['laptop', 'scroll_phone'].includes(x.type))?.id ?? b.speaker ?? Object.keys(st).find(i => st[i].vis);
      if (scId && st[scId]) scene += `<circle cx="${st[scId].x}" cy="${k.floor - 170}" r="180" fill="#7fe0ff" opacity="${0.22 + 0.06 * Math.sin(c.T * 6)}" style="mix-blend-mode:screen"/>`;
    }
    if (fx.includes('light_shaft') || fx.includes('god_rays')) {
      for (let i = 0; i < 3; i++) {
        const sx = k.bw * (0.18 + i * 0.28);
        scene += `<polygon points="${sx},0 ${sx + 130},0 ${sx + 340},${k.floor + 20} ${sx + 150},${k.floor + 20}" fill="#fff6d6" opacity="${(0.08 + 0.02 * Math.sin(c.T * 1.4 + i)).toFixed(3)}" style="mix-blend-mode:screen"/>`;
      }
    }
    if (fx.includes('rain') || b.sc.weather === 'rain') {
      for (let i = 0; i < 8; i++) {
        const rx = ((i * 257 + Math.floor(c.T * 12) * 89) % (k.bw - 80)) + 40;
        const ry = k.floor + 4 + (i % 3) * 10;
        const rp = (c.T * 5 + i * 0.37) % 1;
        scene += `<ellipse cx="${rx}" cy="${ry}" rx="${(3 + rp * 14).toFixed(1)}" ry="${(1.5 + rp * 4).toFixed(1)}" fill="none" stroke="#d8ecff" stroke-width="1.6" opacity="${((1 - rp) * 0.45).toFixed(2)}"/>`;
      }
    }
    if (fx.includes('lamp_on')) {
      scene += `<circle cx="${(k.bw * 0.72).toFixed(0)}" cy="${(k.floor - 280).toFixed(0)}" r="220" fill="#ffd98e" opacity="${(0.16 + 0.03 * Math.sin(c.T * 4)).toFixed(3)}" style="mix-blend-mode:screen"/>`;
    }
    if (fx.includes('page_flip')) {
      const spId = b.speaker ?? Object.keys(st).find(i => st[i].vis);
      if (spId && st[spId]) { const px = st[spId].x + Math.sin(c.T * 9) * 10, py = k.floor - 170; scene += F.path(`M ${px - 14} ${py} Q ${px} ${py - 22} ${px + 14} ${py}`, '#fffaf0', { sw: 2 }); }
    }
    if (fx.includes('door_open')) scene += `<rect x="${k.bw * 0.72}" y="${k.floor - 460}" width="220" height="460" fill="#ffe6a8" opacity="${0.22 + 0.08 * Math.sin(lt * 2)}"/>`;
    if (fx.includes('curtain_sway')) {
      const sw = Math.sin(c.T * 3) * 14;
      scene += F.path(`M 140 140 Q ${160 + sw} 300 ${150 + sw * 1.4} 460 L 200 460 Q ${195 + sw} 300 200 140 Z`, '#e8dcc8', { sw: 2, op: 0.6 });
    }
    // 42 dynamic scene-prop micro-animations (usable via do: ["prop:<name>"] or stageFx)
    const TOP_PROPS = new Set(['ac_breeze', 'cctv_pan', 'wall_clock_tick', 'elevator_arrow', 'neon_open', 'neon_billboard', 'street_lamp_moths', 'kite_fly', 'falling_star', 'lightning_flash', 'rainbow_arc', 'lantern_swing', 'wind_chime']);
    const LOW_PROPS = new Set(['paper_boat', 'floating_lotus', 'water_wheel', 'dhiki_pound', 'fountain_spray', 'scarecrow_sway', 'well_pulley', 'fire_crackers', 'washing_spin', 'fridge_hum', 'train_pass', 'traffic_signal', 'train_signal', 'headlight_sweep', 'iv_drip', 'flag_wave']);
    let dynIdx = 0;
    for (const fxName of fx) {
      if (!DYN[fxName]) continue;
      const px = (k.bw * (0.28 + ((dynIdx * 0.23) % 0.56)));
      const py = TOP_PROPS.has(fxName) ? 210 : LOW_PROPS.has(fxName) ? (k.floor - 40) : (k.floor - 135 * k.sc);
      scene += DYN[fxName](px, py, k.sc * 0.72, c.T, k.bw);
      dynIdx++;
    }
    if (fx.includes('fly_bird') || (!k.indoor && b.shot === 'wide' && (b.sc.weather ?? locs[b.sc.location].weather) !== 'rain' && (b.sc.time ?? locs[b.sc.location].time) !== 'night')) {
      for (let i = 0; i < 3; i++) {
        const bx = ((c.T * (38 + i * 7) + i * 290) % (k.bw + 240)) - 120;
        const by = 110 + i * 36 + Math.sin(c.T * 3 + i) * 8, fl = Math.sin(c.T * 8 + i * 1.3) * 5;
        scene += F.path(`M ${(bx - 12).toFixed(1)} ${(by + fl).toFixed(1)} Q ${bx.toFixed(1)} ${(by - 6).toFixed(1)} ${(bx + 12).toFixed(1)} ${(by + fl).toFixed(1)}`, 'none', { stroke: '#3a322c', sw: 2.2, op: 0.48 });
      }
    }
    // moving give-prop (smooth parabolic arc)
    for (const x of b.anim.filter(x => x.type === 'give')) {
      const d = D(b), u = sm((lt - d * 0.3) / (d * 0.3));
      if (lt > d * 0.3 && lt < d * 0.62) { const xa = st[x.a].x, xb = st[x.b].x, dir = Math.sign(xb - xa) || 1, sa = k.sc * (chars[x.a].__scale ?? 1), sb = k.sc * (chars[x.b].__scale ?? 1); const px = (xa + dir * 75 * sa) + ((xb - dir * 75 * sb) - (xa + dir * 75 * sa)) * u, py = k.floor - 160 * (sa + (sb - sa) * u) - Math.sin(u * Math.PI) * 55 * k.sc; scene += g((PROPS[x.prop.name] ?? PROPS.money)({ value: x.prop.value, t: c.T }), `translate(${px.toFixed(1)} ${py.toFixed(1)}) scale(${k.sc})`); }
    }
    let s = F.cam(scene, cm, b.shake ? 6 * Math.max(0, 1 - lt / 0.8) : 0, c.T, k.bw, H, OUT_W, OUT_H);
    s += bubbleScreen(b, st, cm, c);
    if (fx.includes('lamp_on')) s += `<circle cx="${OUT_W / 2}" cy="${OUT_H * 0.45}" r="${OUT_W * 0.6}" fill="url(#lampWarm)" style="mix-blend-mode:screen" opacity="${(0.75 * sm(lt / 0.45)).toFixed(2)}"/>`;
    if (fx.includes('lamp_off')) s += `<rect width="${OUT_W}" height="${OUT_H}" fill="#0d1224" opacity="${(0.62 * sm(lt / 0.45)).toFixed(2)}" style="mix-blend-mode:multiply"/>`;
    if (fx.includes('day_to_night')) {
      const u = sm(lt / Math.max(0.5, D(b)));
      if (u < 0.5) s += `<rect width="${OUT_W}" height="${OUT_H}" fill="#e8944a" opacity="${(0.28 * Math.sin(u * 2 * Math.PI)).toFixed(2)}" style="mix-blend-mode:multiply"/>`;
      s += `<rect width="${OUT_W}" height="${OUT_H}" fill="#141c3a" opacity="${(0.62 * u).toFixed(2)}" style="mix-blend-mode:multiply"/>`;
    }
    if (b.sc.memory) s += memoryFX(1, OUT_W, OUT_H);
    if (b.sc.tint) s += F.tintFX(b.sc.tint, 0.25, OUT_W, OUT_H);
    const autoMoodGrade = { sad: 'cool', tense: 'tense', romantic: 'warm', happy: 'warm' }[b.sc.mood];
    const gradeName = b.grade ?? b.sc.grade ?? SPraw.grade ?? (b.sc.memory ? 'memory' : autoMoodGrade);
    if (gradeName) s += F.gradeFX(gradeName, OUT_W, OUT_H);
    if (b.vignette !== false) {
      const vigId = L.uid('vig');
      s += `<defs><radialGradient id="${vigId}" cx="50%" cy="50%" r="72%"><stop offset="62%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.28"/></radialGradient></defs><rect width="${OUT_W}" height="${OUT_H}" fill="url(#${vigId})" pointer-events="none"/>`;
    }
    return s;
  }

  // ---------------------------------------------------------------- shots, transitions, sound
  if (ST.titleCard) { P.shot(0, A(0), (c) => F.card(c.lt, ST.titleCard.text, ST.titleCard.sub, OUT_W, OUT_H), undefined, 'title'); }
  else P.shot(0, A(0), () => `<rect width="${OUT_W}" height="${OUT_H}" fill="#000"/>`, undefined, 'lead');
  beats.forEach((b, k) => {
    const pb = beats[k - 1];
    let tin;
    if (b.newScene) {
      const tt = b.sc.transition ?? (k === 0 ? 'dip' : b.sc.memory || pb?.sc.memory ? 'white' : ((b.sc.time ?? locs[b.sc.location].time) !== (pb?.sc.time ?? locs[pb?.sc.location]?.time) && [b.sc.time, pb?.sc.time].includes('night')) ? 'dip' : 'fade');
      tin = tt === 'cut' ? undefined : { type: tt, d: tt === 'fade' ? 0.7 : tt === 'white' ? 0.7 : 0.6 };
    } else if (b.transition) tin = b.transition === 'cut' ? undefined : { type: b.transition, d: 0.5 };
    P.shot(b.T0, b.T1, (c) => drawBeat(b, c), tin, (b.insert ? 'insert' : b.shot) + (b.say ? ': ' + b.say.slice(0, 24) : ''));
  });
  if (ST.endCard) P.shot(lastEnd, P.TOTAL, (c) => F.card(c.lt, ST.endCard.text, ST.endCard.sub ?? null, OUT_W, OUT_H), { type: 'dip', d: 1.0 }, 'end');
  else P.shot(lastEnd, P.TOTAL, () => `<rect width="${OUT_W}" height="${OUT_H}" fill="#000"/>`, { type: 'dip', d: 0.8 }, 'end');
  // music: one continuous bed per scene (merged when the mood repeats)
  let mood = null, m0 = 0;
  const scenesT = []; beats.forEach((b) => { if (b.newScene) scenesT.push({ t0: b.T0, mood: b.sc.music ?? b.sc.mood ?? 'theme' }); });
  scenesT.push({ t0: ST.endCard ? lastEnd : P.TOTAL, mood: null });
  scenesT.forEach((s, i) => { if (s.mood !== mood) { if (mood) P.mood(m0, s.t0 + 1.0, mood); mood = s.mood; m0 = Math.max(0, s.t0 - 0.6); } });
  if (ST.endCard && SPraw.endMusic !== 'none') P.mood(lastEnd, P.TOTAL, SPraw.endMusic ?? 'theme');
  // ---- situational sound design (sparse; ambience is mixed ~17 dB under the music by audio.py)
  //  village/outdoor day: occasional birds, a rooster in the morning, the animals that are actually there call once in a while
  //  city/road: faint traffic hum + a distant horn / rickshaw bell every 7-12 s;  market/tea stall: faint murmur + bell
  //  river/pond: water;  outdoor night: crickets;  rain: rain;  indoor & memories: nothing;  tense scenes: heartbeat
  //  scene.ambience = false (silence) or ["birds","moo",...] (explicit list) overrides the automatic choice
  const RURAL = ['village_home', 'courtyard', 'field', 'pond', 'bamboo_grove', 'school', 'tin_house', 'mosque', 'village_yard', 'garden_villa', 'university_campus', 'mosque_courtyard', 'city_park', 'tea_garden', 'village_paddy_path', 'deep_forest', 'camping_site', 'foggy_morning', 'flower_nursery', 'old_zamindar_ruin', 'playground', 'magic_forest', 'banyan_square', 'veranda_90s', 'rice_mill_husking', 'cattle_shed', 'rail_crossing_village', 'union_office_90s', 'mango_orchard', 'khejur_ras_dawn', 'potter_yard', 'blacksmith_forge', 'brick_kiln_rural', 'country_fair_bioscope', 'palm_tree_path', 'tulsi_courtyard', 'tubewell_bathing', 'paddy_harvest_field', 'winter_pitha_hearth', 'cycle_repair_stall', 'primary_school_field', 'jute_drying_yard', 'village_graveyard_edge', 'open_field_football', 'eid_gah_field', 'mud_stove_veranda', 'mustard_field', 'metho_path', 'kids_play_afternoon'];
  const CITY = ['city_street', 'road', 'main_city_road', 'bus_stop', 'foot_overbridge', 'under_flyover', 'petrol_pump', 'old_town_street', 'rainy_city_street', 'apartment_gate', 'mountain_road', 'scifi_city', 'alley', 'narrow_alley', 'balcony', 'rooftop_terrace'];
  const MARKET = ['market', 'tea_stall', 'roadside_tea_stall', 'food_cart', 'juice_bar', 'vegetable_market', 'sidewalk_cafe', 'night_market', 'village_haat', 'train_platform', 'stadium', 'mela_fair_90s', 'jatra_pandal', 'cassette_tape_shop', 'village_mela_day', 'rooftop_restaurant'];
  const WATER = ['river', 'pond', 'launch_ghat', 'lakeside_walkway', 'sea_beach', 'kashful_riverbank', 'pond_ghat', 'waterfall', 'bamboo_bridge', 'ferry_ghat', 'rainy_pond_lotus', 'boat_race_river', 'launch_pontoon_rural', 'fish_farming_ghat', 'gher_embankment'];
  const WIND_ENVS = ['desert', 'desert_dunes', 'snow_cabin', 'mountain_road'];
  const HALL_TYPES = new Set(['mosque', 'hospital', 'airport_terminal', 'train_platform', 'classroom', 'exam_hall', 'office_lobby', 'public_library', 'auditorium', 'courtroom']);
  P.audio.acoustics = [];
  const CALL = {
    cow: 'moo', buffalo: 'moo', ox: 'moo', calf: 'moo',
    goat: 'bleat', sheep: 'bleat', lamb: 'bleat', deer: 'bleat', stag: 'bleat', fawn: 'bleat', antelope: 'bleat', giraffe: 'bleat', camel: 'bray',
    hen: 'cluck', hens: 'cluck', rooster: 'rooster', chick: 'peep', turkey: 'gobble',
    duck: 'quack', ducks: 'quack', goose: 'honk', swan: 'honk',
    dog: 'bark', puppy: 'bark', seal: 'seal_bark',
    cat: 'meow', lynx: 'meow',
    lion: 'roar', lioness: 'roar', tiger: 'roar', white_tiger: 'roar', leopard: 'roar', cheetah: 'roar', jaguar: 'roar', panther: 'roar', bear: 'roar', polar_bear: 'roar', rhino: 'roar', hippo: 'roar',
    wolf: 'howl', fox: 'howl', jackal: 'howl', hyena: 'howl',
    horse: 'neigh', pony: 'neigh', zebra: 'neigh', donkey: 'bray', mule: 'bray',
    elephant: 'trumpet', baby_elephant: 'trumpet',
    pig: 'oink', boar: 'oink',
    crow: 'caw', vulture: 'caw',
    magpie: 'chirp_song', kingfisher: 'chirp_song', myna: 'chirp_song', bulbul: 'chirp_song', sparrow: 'chirp_song', woodpecker: 'chirp_song', hummingbird: 'peep',
    parrot: 'squawk', macaw: 'squawk',
    cuckoo: 'cuckoo', owl: 'hoot', pigeon: 'coo', dove: 'coo',
    eagle: 'eagle_cry', hawk: 'eagle_cry',
    peacock: 'peacock_call', flamingo: 'peacock_call', crane: 'peacock_call', heron: 'peacock_call', ostrich: 'peacock_call', penguin: 'honk',
    frog: 'croak', toad: 'croak',
    cobra: 'hiss', python: 'hiss', snake: 'hiss', crocodile: 'hiss', lizard: 'hiss', chameleon: 'hiss', turtle: 'splash', tortoise: 'hiss',
    monkey: 'chatter', chimpanzee: 'chatter', gorilla: 'roar', raccoon: 'chatter',
    mouse: 'squeak', rat: 'squeak', hamster: 'squeak', squirrel: 'squeak', rabbit: 'squeak', hedgehog: 'squeak', porcupine: 'squeak', otter: 'squeak', koala: 'squeak', kangaroo: 'squeak', sloth: 'squeak', panda: 'bleat',
    bat: 'sonar_squeak',
    bee: 'buzz', dragonfly: 'buzz', butterfly: 'flutter', mosquito: 'mosquito_buzz', fly: 'buzz', cockroach: 'scuttle', ant: 'scuttle', spider: 'scuttle',
    dolphin: 'dolphin_click', whale: 'whale_song', hilsa: 'splash', goldfish: 'splash', shark: 'splash', octopus: 'splash', crab: 'click',
  };
  const rnd = (() => { let a = 99; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
  const periodic = (name, t0, t1, every, opts = {}) => { let t = t0 + 1.5 + rnd() * Math.min(4, every * 0.4); while (t < t1 - 1.5) { P.sfx(name, t, t + 2, opts); t += every * (0.8 + rnd() * 0.6); } };
  // Sounds are OPTIONAL: by default only what the screenplay asks for (scene.ambience lists, beat.sfx).
  // "autoSound": true turns on the automatic situational choice below.
  const AUTO = SPraw.autoSound === true;
  beats.forEach((b, k) => {
    if (b.newScene) {
      const end = beats.slice(k + 1).find(x => x.newScene)?.T0 ?? lastEnd; const loc = locs[b.sc.location]; const time = b.sc.time ?? loc.time;
      const weather = b.sc.weather ?? loc.weather, indoor = b.kit.indoor, type = loc.type;
      const roomType = b.sc.acoustics ?? (HALL_TYPES.has(type) ? 'hall' : indoor ? 'indoor' : CITY.includes(type) || MARKET.includes(type) ? 'street' : 'outdoor');
      if (roomType !== 'outdoor') P.audio.acoustics.push({ t0: b.T0, t1: end, room: roomType });
      const explicit = b.sc.ambience;
      if (explicit === false || b.sc.memory || (!Array.isArray(explicit) && !AUTO)) { /* no ambience: music only (default unless the screenplay asks) */ }
      else if (Array.isArray(explicit)) { for (const nm of explicit) { if (['birds', 'murmur', 'traffic', 'water', 'rain', 'crickets', 'wind'].includes(nm)) P.sfx(nm, b.T0, end, { vol: 1 }); else periodic(nm, b.T0, end, 9); } }
      else {
        if (time === 'night') { if (!indoor) P.sfx('crickets', b.T0, end, { vol: 1 }); }
        else if (RURAL.includes(type) && !indoor) {
          if (weather !== 'rain') P.sfx('birds', b.T0, end, { density: 0.35, vol: 1 });
          if (time === 'morning') P.sfx('rooster', b.T0 + 1.2, b.T0 + 3, { vol: 0.7 });
        }
        else if (CITY.includes(type)) { P.sfx('traffic', b.T0, end, { vol: 1 }); periodic('horn', b.T0, end, 9, { vol: 0.5 }); periodic('bell', b.T0 + 4, end, 13, { vol: 0.5 }); }
        else if (MARKET.includes(type)) { P.sfx('murmur', b.T0, end, { vol: 1 }); periodic('bell', b.T0 + 3, end, 14, { vol: 0.4 }); }
        else if (WATER.includes(type)) { P.sfx('water', b.T0, end, { vol: 1 }); P.sfx('birds', b.T0, end, { density: 0.25, vol: 0.7 }); }
        if (!indoor && WIND_ENVS.includes(type)) P.sfx('wind', b.T0, end, { vol: 0.75 });
        if (!indoor) {
          const animalsHere = [...(loc.extras || []), ...(b.sc.cast || []).map(c => chars[c.split('@')[0]]).filter(o => o && o.__animal).map(o => o.species)];
          const calls = [...new Set(animalsHere.map(a => CALL[a]).filter(Boolean))];
          calls.forEach((c, i) => periodic(c, b.T0 + i * 2.5, end, 12, { vol: 0.65 }));
        }
        if (weather === 'rain') P.sfx('rain', b.T0, end, { vol: 1.4 });
      }
      if (AUTO && (b.sc.mood ?? b.sc.music) === 'tense') P.sfx('heartbeat', b.T0 + (end - b.T0) * 0.5, end, { vol: 0.8 });
    }
    // frame-synced footsteps at exact leg walk/run phase (k * PI / freq) with stereo pan
    if (AUTO) for (const x of b.anim) if (x.type === 'move' || x.type === 'pace') {
      const md = x.type === 'pace' ? D(b) : moveDur(b, x.id);
      const freq = x.run ? 13.5 : 7.2;
      if (md > (x.run ? 0.45 : 0.7)) {
        const stepPeriod = Math.PI / freq;
        const k0 = Math.ceil((b.T0 * freq) / Math.PI);
        let si = 0;
        while (true) {
          const ts = (k0 + si) * stepPeriod;
          if (ts >= b.T0 + md - 0.08) break;
          if (ts >= b.T0 + 0.05) {
            const stAt = stateAt(b, ts - b.T0)[x.id];
            const spanX = stAt ? stAt.x : b.kit.bw / 2;
            const stPan = clamp((spanX - b.kit.bw / 2) / (b.kit.bw * 0.45), -0.7, 0.7);
            P.sfx('step_hit', ts, ts + 0.1, { vol: (x.run ? 0.65 : 0.5) + 0.15 * (si % 2), pan: +stPan.toFixed(2) });
          }
          si++;
        }
      }
    }
    const sfxSt = stateAt(b, 0);
    const spX = b.speaker && sfxSt[b.speaker] ? sfxSt[b.speaker].x : (b.kit.bw / 2);
    const pan = Math.max(-0.7, Math.min(0.7, (spX - b.kit.bw / 2) / (b.kit.bw * 0.45)));
    for (const n of [...(AUTO ? (b.autoSfx || []) : []), ...[].concat(b.sfx ?? [])]) { const [nm, at] = n.split('@'); P.sfx(nm, b.T0 + (at ? +at : D(b) * 0.45), b.T0 + D(b), { vol: 1, pan: +pan.toFixed(2) }); }
  });
  P.audio.noWhoosh = true; P.audio.endStinger = SPraw.endStinger ?? false; P.audio.lufs = voice ? -16 : -18;
  P.beats = beats; P.story = ST;
  P.captions = P.SENTS.filter(s => !s.tag && s.t).map(s => ({ s: +A(s.s).toFixed(3), e: +A(s.e).toFixed(3), text: s.t }));
  P.chapters = beats.filter(b => b.newScene).map((b, i) => ({ t: +b.T0.toFixed(2), title: b.sc.title || `${b.sc.location} (${locs[b.sc.location]?.type ?? ''})` }));
  P.actorPosAt = (T) => {
    const b = beats.find(x => T >= x.T0 && T < x.T1) || beats[beats.length - 1];
    if (!b) return [];
    const lt = T - b.T0, st = stateAt(b, lt), cm = camAt(b, lt, st);
    return Object.keys(st).filter(id => st[id].vis).map(id => {
      const s = st[id];
      const footY = b.kit.floor + (s.yOff ?? 0) * b.kit.sc;
      const sx = (s.x - cm.x) * cm.z + OUT_W / 2;
      const sy = (footY - cm.y) * cm.z + OUT_H / 2;
      return { id, worldX: Math.round(s.x), sx: +sx.toFixed(1), sy: +sy.toFixed(1), h: +(290 * b.kit.sc * (s.zScale ?? 1) * cm.z).toFixed(1) };
    });
  };
  return P;
}
module.exports = { build };
