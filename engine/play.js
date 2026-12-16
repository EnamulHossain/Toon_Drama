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
const { PROPS, held, portrait } = require('./props');
const { DYN } = require('./anim_props');
const M = require('./motion');
const { resolveActions } = require('./actions');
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
  if (!Array.isArray(SPraw.scenes) || !SPraw.scenes.length) err('no "scenes" found: add at least one scene with beats');
  if (voice) for (const k of ['audio', 'transcript']) {
    if (typeof voice[k] === 'string' && !fs.existsSync(path.resolve(base, voice[k]))) err(`voice.${k} file not found: ${path.resolve(base, voice[k])}`);
    if (!voice[k]) err(`voice.${k} is missing`);
  }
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
      if (b.lines) { const [a, z] = [].concat(b.lines, b.lines).slice(0, 2);
        if (!probe.SENTS[a] || !probe.SENTS[z]) err(`scene ${b.si} beat ${b.bi}: lines [${a}, ${z}] do not exist, the transcript has lines 0-${probe.SENTS.length - 1}`);
        b.vs = probe.SENTS[a].s; b.ve = probe.SENTS[z].e; b.sent = [a, z]; }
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
  // a film may end on a silent beat: the picture then lasts as long as that beat, not only as long as the last line
  const lastB = beats[beats.length - 1], silentEnd = !voice && !(lastB.say ?? '').trim();
  const P = F.project({ ...(silentEnd ? { audioEnd: lastB.ve2 } : {}), baseDir: base, vertical: !!cfg.vertical, sentences: sentences ?? undefined, transcript: voice ? voice.transcript : undefined, voice: voice ? voice.audio : undefined,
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
    const off = k.bw > W ? (k.bw - W) / 2 : 0, slots = Array.isArray(k.slots) ? k.slots : Object.values(k.slots ?? { c: W / 2 });
    if (p && POS[p] !== undefined) return off + POS[p] * W;
    if (p && /^slot\d$/.test(p)) return slots[+p.slice(4) % slots.length];
    return slots[i % slots.length];
  };
  let state = null, curScene = -1, kitCur = null;
  const depthOf = (tk) => {
    if (tk === 'back') return { depth: 0, zScale: 0.84, yOff: -48 };
    if (tk === 'front') return { depth: 2, zScale: 1.08, yOff: 22 };
    if (tk === 'mid') return { depth: 1, zScale: 1, yOff: 0 };
    if (/^d\d/.test(tk ?? '')) { const z = clamp(+tk.slice(1), 0.5, 1.5); return { zScale: z, yOff: (z - 1) * 160, depth: z < 0.95 ? 0 : z > 1.04 ? 2 : 1 }; }
    return null;
  };
  const parseCast = (sc, k) => {
    const st = {};
    (sc.cast || []).forEach((c, i) => {
      const toks = c.split('@'), id = toks[0];
      if (!chars[id]) err(`scene ${sc.location}: unknown cast "${id}"`);
      let p, dl = {};
      for (const tk of toks.slice(1)) { const d = depthOf(tk); if (d) dl = d; else p = tk; }
      const { depth = 1, zScale = 1, yOff = 0 } = dl;
      const pos = p === undefined ? undefined : isNaN(+p) ? p : +p;
      st[id] = { x: pos === 'off' ? -400 : posX(k, pos, i), vis: pos !== 'off', post: 'stand', sit: false, floor: false, lie: false, fdir: null, vset: null, elev: 0, bed: null, headProp: null, prop: null, look: null, depth, zScale, yOff, home: posX(k, pos === 'off' ? undefined : pos, i) };
    });
    return st;
  };
  const clone = (st) => JSON.parse(JSON.stringify(st));
  const D = (b) => b.T1 - b.T0;
  const items = [];                                        // things standing on the stage: put down, pushed, stairs, doors
  beats.forEach((b) => {
    if (b.si !== curScene) { curScene = b.si; kitCur = kitFor(b.sc); state = parseCast(b.sc, kitCur); b.newScene = true; }
    b.kit = kitCur;
    resolveActions({ b, state, k: kitCur, D: D(b), chars, items, posX, depthOf, clone, err, PROPS });
  });
  // ---------------------------------------------------------------- per-frame character state
  const stateAt = (b, lt) => { const out = {}; for (const id of Object.keys(b.s1)) out[id] = M.sample(b.s0[id], b.tl[id] ?? [], lt); return out; };
  const unitOf = (k, id, s) => k.sc * (s.zScale ?? 1) * (chars[id].__scale ?? 1);
  /** y of the surface a character stands / lies on */
  const groundY = (k, s) => { const y = k.floor + (s.yOff ?? 0) * k.sc - (s.elev ?? 0); return s.bedK ? y + (s.bed.y - y) * s.bedK : y; };
  // ---------------------------------------------------------------- framing
  const headY = (k, id, st) => { const o = chars[id], u = unitOf(k, id, st); if (o.__animal) return k.floor - u * 0.8 * 90; return groundY(k, st) - (st.hu ?? 238) * u; };
  const headX = (k, id, st) => st.x + (st.hx ?? 0) * unitOf(k, id, st);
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
        case 'medium': { const z = clamp(1.75 / sN * (1.5 / k.sc), 1.45, 2.7); const lk = b.listener && st[b.listener] ? Math.sign(st[b.listener].x - st[one].x) * 80 / z : 0; return { x: headX(k, one, st[one]) + lk, y: headY(k, one, st[one]) + 180 / z, z }; }
        case 'close': { const z = clamp(2.25 / sN * (1.5 / k.sc), 1.85, 3.4); return { x: headX(k, one, st[one]), y: headY(k, one, st[one]) + 100 / z, z }; }
        case 'extreme': { const z = clamp(3.0 / sN * (1.5 / k.sc), 2.5, 4.4); return { x: headX(k, one, st[one]), y: headY(k, one, st[one]) + 50 / z, z }; }
        default: return { x: mid, y: 560, z: 1.35 };
      }
    }
    switch (shot) {
      case 'wide': return { x: k.bw > W ? mid : W / 2, y: 540, z: 1.0 };
      case 'full': case 'two': { const z = clamp(1650 / (span + 640 * k.sc / 1.5), 1.02, 1.9); return { x: mid, y: k.floor - 470 / z, z }; }
      case 'medium': { const z = clamp(1.6 / sN * (1.5 / k.sc), 1.3, 2.9); const lk = b.listener && st[b.listener] ? Math.sign(st[b.listener].x - st[one].x) * 110 / z : 0; return { x: headX(k, one, st[one]) + lk, y: headY(k, one, st[one]) + 200 / z, z }; }
      case 'ots': { const z = clamp(1.75 / sN * (1.5 / k.sc), 1.4, 2.8); const otsId = b.ots ?? b.listener; const lk = otsId && st[otsId] ? Math.sign(st[otsId].x - st[one].x) * 145 / z : 0; return { x: headX(k, one, st[one]) + lk, y: headY(k, one, st[one]) + 185 / z, z }; }
      case 'close': { const z = clamp(2.25 / sN * (1.5 / k.sc), 1.9, 3.6); return { x: headX(k, one, st[one]), y: headY(k, one, st[one]) + 120 / z, z }; }
      case 'extreme': { const z = clamp(3.2 / sN * (1.5 / k.sc), 2.6, 4.6); return { x: headX(k, one, st[one]), y: headY(k, one, st[one]) + 60 / z, z }; }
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
    if (!b.cut && prev && prev.camEnd) { b.camStart = prev.camEnd; b.heldFrom = prev; }
    if (b.move === 'pan' && prev && prev.camEnd && prev.si === b.si) { b.panFrom = prev.camEnd; b.cut = false; }
    if (b.move === 'cam_zoom_in' || b.stageFx?.includes('cam_zoom_in')) b.camEnd = { ...b.camStart, z: b.camStart.z * 1.18 };
    else if (b.move === 'cam_zoom_out' || b.stageFx?.includes('cam_zoom_out')) { b.camStart = { ...b.camStart, z: b.camStart.z * 1.18 }; b.camEnd = { ...b.camStart, z: Math.max(1, b.camStart.z / 1.18) }; }
    else if (b.move === 'cam_pan_left' || b.stageFx?.includes('cam_pan_left')) b.camEnd = { ...b.camStart, x: b.camStart.x - 240 };
    else if (b.move === 'cam_pan_right' || b.stageFx?.includes('cam_pan_right')) b.camEnd = { ...b.camStart, x: b.camStart.x + 240 };
    else {
      if (b.move === 'pull' && b.cut) b.camStart = { ...b.camStart, z: b.camStart.z * 1.06 };
      const zEnd = b.move === 'still' ? b.camStart.z : b.move === 'pull' ? Math.max(1, b.camStart.z / 1.06) : b.camStart.z * 1.06;
      const zMax = Math.max(frame(b, st, b.shot, b.on).z * 1.1, b.cut ? 0 : Math.min(b.camStart.z, frame(b, st, b.shot, b.on).z * 1.1));   // a framing held over many beats must not creep in for ever
      b.camEnd = { ...b.camStart, z: Math.min(zEnd, zMax) };
    }
    b.zK = b.camStart.z / frame(b, st, b.shot, b.on).z;
    b.prevBeat = prev;
    if (b.move === 'cam_shake') b.shake = true;
    prev = b;
  });
  const camAt = (b, lt, st) => {
    const d = D(b);
    const camEase = b.ease ? F.easeBy(b.ease) : eio;
    let target = b.camStart;
    const follow = Object.keys(st).filter(i => (b.tl[i] ?? []).length && ([].concat(b.on ?? []).includes(i) || !b.on));
    if (follow.length || b.move === 'follow') { const f = frame(b, st, b.shot, b.on); target = { ...f, z: f.z * b.zK }; }
    const u = camEase(lt / Math.max(1, d));
    let c = {
      x: target.x + (b.camEnd.x - b.camStart.x) * u,
      y: target.y + (b.camEnd.y - b.camStart.y) * u,
      z: target.z + (b.camEnd.z - b.camStart.z) * u,
    };
    if (b.heldFrom && b.heldFrom.kit === b.kit && lt < 0.8) { // same framing as the beat before: glide on from where its camera stopped
      const h = b.heldFrom, l = h.camLast ?? (h.camLast = camAt(h, D(h), stateAt(h, D(h) - 0.001), true)), v = sm(lt / 0.8);
      c = { x: l.x + (c.x - l.x) * v, y: l.y + (c.y - l.y) * v, z: l.z + (c.z - l.z) * v };
    }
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
  const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  /** hands of someone speaking: one soft stroke every ~1.5 s, its shape chosen by the emotion */
  const TALK = {
    neutral: [[[8, 4], [22, 58]], [[16, 42], [22, 58]]], happy: [[[26, 66], [26, 66]], [[8, 4], [34, 84]]], excited: [[[40, 110], [40, 110]], [[26, 70], [26, 70]]],
    angry: [[[8, 4], [58, 96]], [[30, -50], [30, -50]]], sad: [[[8, 4], [26, -112]], [[12, 14], [14, 22]]], crying: [[[8, 4], [26, -118]]], worried: [[[18, -62], [18, -62]], [[8, 4], [24, -100]]],
    surprised: [[[30, 84], [30, 84]]], confused: [[[30, 72], [30, 72]], [[8, 4], [18, -148]]], determined: [[[8, 4], [30, -60]], [[8, 4], [50, 84]]], love: [[[22, -100], [22, -100]]], shy: [[[16, -58], [16, -58]]],
  };
  TALK.laughing = TALK.happy; TALK.shocked = TALK.surprised; TALK.scared = TALK.worried; TALK.annoyed = TALK.angry; TALK.relieved = TALK.happy; TALK.talking = TALK.neutral; TALK.smug = TALK.determined; TALK.sick = TALK.sad;
  function talkGesture(b, id, s, c, ov, expr, on) {
    if (!on || b.gesture === false || SPraw.gestures === false || s.walking || s.seg || !['stand', 'sit', 'floor'].includes(s.post) || s.view === 'back') return;
    const idx = voice ? b.sent : [b.sentIdx, b.sentIdx]; if (!idx || idx[0] === undefined) return;
    const a0 = P.SENTS[idx[0]]?.s, a1 = P.SENTS[idx[1]]?.e; if (a0 === undefined || c.ta < a0 || c.ta > a1) return;
    const per = ['angry', 'excited'].includes(expr) ? 1.1 : ['sad', 'crying', 'shy'].includes(expr) ? 2.4 : 1.6, n = Math.floor((c.ta - a0) / per), u = ((c.ta - a0) / per) % 1;
    const set = TALK[expr] ?? TALK.neutral, h = hash(b.si * 31 + b.bi * 7 + n * 3 + id.length), [p, q] = set[Math.floor(h * set.length)], flip = hash(h * 91 + n) > 0.5;
    const w = sm(u / 0.28) * sm((1 - u) / 0.3) * sm((a1 - c.ta) / 0.3) * (0.7 + 0.3 * hash(n + 5)), beat = Math.sin(c.T * 7) * 4 * w;
    const go = (z) => [8 + (z[0] - 8) * w, 4 + (z[1] - 4) * w + (Math.abs(z[1]) > 20 ? beat : 0)];
    if (ov.poseL === undefined) ov.poseL = go(flip ? q : p);
    if (ov.poseR === undefined) ov.poseR = go(flip ? p : q);
  }
  /** hands that must meet something in the world: another hand, a box, a door handle, a friend's back */
  function armsToTargets(b, id, st, s, lt, ov) {
    const k = b.kit, u = unitOf(k, id, s), gy = groundY(k, s), sg = s.seg;
    const at = (wx, wy, w = 1, bend) => [(wx - s.x) / u, (wy - gy) / u, w, bend];
    if (sg?.act === 'give' || sg?.act === 'take') {
      const o2 = st[sg.other], u2 = unitOf(k, sg.other, o2), sh = (z, uu, gg) => gg - (171 - (M.RIG[M.POST[z.post]]?.drop ?? 0)) * uu * 0.74;
      const wy = (sh(s, u, gy) + sh(o2, u2, groundY(k, o2))) / 2, wx = (s.x * u2 + o2.x * u) / (u + u2), late = sg.act === 'take' ? 0.1 : 0;
      const w = sm((s.hold - 0.12 - late) / 0.26) * (1 - sm((s.hold - 0.66) / 0.26));
      ov.handToN = at(wx - s.dir * 5 * u, wy - 6, w); ov.propHand = 'N';
    }
    if (sg?.act === 'hug') {
      const o2 = st[sg.other], u2 = unitOf(k, sg.other, o2), w = sm(s.ht / 0.5) * sm((s.hT - s.ht) / 0.35), top = (z, uu) => (171 - (M.RIG[M.POST[z.post]]?.drop ?? 0)) * uu, h = Math.min(top(s, u), top(o2, u2)) / 171;
      ov.handToN = at(o2.x + s.dir * 12 * u2, gy - 142 * h, w); ov.handToF = at(o2.x + s.dir * 10 * u2, gy - 118 * h, w); ov.lidAdd = 0.45 * w;
    }
    if (sg?.act === 'door') { const w = sm(s.hold / 0.3) * (1 - sm((s.hold - 0.75) / 0.25)); ov.handToN = at(s.x + s.dir * (66 - 26 * sm((s.hold - 0.3) / 0.4)) * u, gy - 108 * u, w); }
    if (sg?.load && s.view === 'side') { const d = sg.load.pull ? -1 : 1, w = sm(Math.min(lt - sg.t0, sg.t1 - lt) / 0.3); ov.handToN = at(s.x + s.dir * d * 66 * u, gy - 92 * u, w, d > 0 ? -1 : 1); ov.handToF = at(s.x + s.dir * d * 66 * u, gy - 100 * u, w, d > 0 ? -1 : 1); }
    if (sg?.hand && st[sg.hand]?.vis) {
      const o2 = st[sg.hand], u2 = unitOf(k, sg.hand, o2), w = sm(Math.min(lt - sg.t0, sg.t1 - lt) / 0.35), wx = (s.x + o2.x) / 2, t = at(wx, gy - 104 * Math.min(u, u2) - 6, w, 1);
      if (ov.propHand === 'C') { ov.propHand = o2.x > s.x ? 'L' : 'R'; ov[o2.x > s.x ? 'poseR' : 'poseL'] = 'down'; }   // carry things in the free hand
      if (s.view === 'side') { if ((o2.x - s.x) * s.dir > 0) ov.handToN = t; else ov.handToF = t; } else ov[o2.x > s.x ? 'handToR' : 'handToL'] = [t[0], t[1], w, -1];
    }
  }
  function drawItem(it, k, T) {
    const u = it.u, y = k.floor + (it.yOff ?? 0) * k.sc;
    if (it.kind === 'stairs') {
      let s = '', d = `M ${it.x0 + it.dir * it.half * 0.5} ${y}`;
      for (let j = 1; j <= it.n; j++) { const yy = y - j * it.rise, xe = j === it.n ? it.x0 + it.dir * (it.half * it.n + 150 * u) : it.x0 + it.dir * it.half * (j + 0.5); d += ` L ${it.x0 + it.dir * it.half * (j - 0.5)} ${yy} L ${xe} ${yy}`; s += line(it.x0 + it.dir * it.half * (j - 0.5), yy + 6, xe, yy + 6, { stroke: '#8d7a64', sw: 2, op: 0.5 }); }
      return F.path(d + ` L ${it.x0 + it.dir * (it.half * it.n + 150 * u)} ${y} Z`, '#c4b196', { sw: 3 }) + s;
    }
    if (it.kind === 'door') {
      const op = sm((T - it.open) / 0.6), w = 92 * u, h = 250 * u, x = it.x - w / 2, pw = w * (1 - 0.72 * op);
      const hinge = it.dir > 0 ? x + w : x, sx = it.dir > 0 ? -1 : 1, sk = 26 * u * op;
      return rect(x - 10, y - h - 10, w + 20, h + 10, '#6a4428', { sw: 3 }) + rect(x, y - h, w, h, '#33261e', { sw: 2.4 }) +
        F.path(`M ${hinge} ${y - h} L ${hinge + sx * pw} ${y - h + sk * 0.4} L ${hinge + sx * pw} ${y + sk * 0.35} L ${hinge} ${y} Z`, '#3f8ea2', { sw: 2.8 }) + circ(hinge + sx * pw * 0.84, y - h * 0.43, 5 * u, '#e3c26a', { sw: 2 });
    }
    const big = it.kind === 'load', o = { value: it.value, t: T, lit: true };
    const art = big ? g((PROPS[it.name] ?? PROPS.cardboard_box)(o), `translate(0 ${-26 * 2.1}) scale(2.1)`) : g(held(PROPS[it.name] ? it.name : 'bag', o), 'translate(0 -15)');
    return g(ell(0, 0, big ? 72 : 24, big ? 8 : 4, '#2b211b', { stroke: 'none', op: 0.16 }) + art, `translate(${it.x.toFixed(1)} ${y.toFixed(1)}) scale(${u})`);
  }
  function computePose(b, id, st, c, lt) {
    const o = chars[id], s = st[id], a = b.anim, d = D(b), isSp = id === b.speaker;
    let expr = (b.face && b.face[id]) ?? (a.find(x => x.id === id && EXPRS.includes(x.type === 'cry' ? 'crying' : x.type === 'smile' ? 'happy' : x.type))?.type) ?? null;
    if (expr === 'cry') expr = 'crying'; if (expr === 'smile') expr = 'happy';
    if (!expr) expr = isSp ? (b.emotion ?? 'neutral') : (b.sc.mood === 'sad' && !b.emotion ? 'sad' : REACT[b.emotion ?? 'neutral'] ?? 'neutral');
    const ov = { expr };
    const lookTo = s.look ?? (b.speaker && !isSp && st[b.speaker]?.vis ? b.speaker : isSp && b.listener ? b.listener : null);
    ov.look = typeof lookTo === 'number' ? lookTo : lookTo && st[lookTo] ? Math.sign(st[lookTo].x - s.x) * 0.9 : (s.walking ? s.dir : 0);
    if (b.facing && b.facing[id]) ov.facing = b.facing[id];
    else ov.faceTurn = s.faceK ? s.dir * 0.85 * s.faceK : s.fg ? 0 : clamp(ov.look * 0.42, -0.5, 0.5);
    if (s.fg) ov.look = 0;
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
    if (s.fg) { // walking towards / away from the camera: arms swing in depth, so they mostly bend and shorten
      const q = Math.cos(2 * Math.PI * s.fg.p) * s.fg.k, e = s.fg.G.run ? 60 : 0;
      ov.fg = s.fg; ov.poseL = [11 - 3 * q + e * 0.2, 3 - 13 * Math.max(0, q) - e]; ov.poseR = [11 + 3 * q + e * 0.2, 3 - 13 * Math.max(0, -q) - e];
      ov.headTilt = (ov.headTilt ?? 0) + q * 1.3;
    }
    if (s.view === 'side') { ov.rig = s.rig; if (s.G?.fist) { ov.handL = 'fist'; ov.handR = 'fist'; } }
    if (s.post === 'sajda') ov.exprOverride = { lid: 0.95, mouth: 'line' };
    if (s.vel) ov.vel = s.vel;
    if (s.view !== 'side') { if (s.sit || s.floor) ov.sit = true; if (s.lift) ov.sitLift = s.lift; if (s.nod) { ov.headDy = s.nod * 0.8; ov.lookY = 0.3; } }
    const wth = b.sc.weather ?? locs[b.sc.location].weather;
    const propOpts = (name, val) => ({ value: val, skin: o.skin, t: c.T, lit: true, rain: wth === 'rain', held: name === 'umbrella' });
    const sg = s.seg, swap = sg?.kind === 'act' && s.hold > 0.52;      // a pick / put / give changes hands half-way
    const inHand = sg?.act === 'pick' || sg?.act === 'take' ? (swap ? sg.prop : s.prop) : (sg?.act === 'put' || sg?.act === 'give') ? (swap ? null : sg.prop) : s.prop;
    if (inHand && !s.lie && sg?.act !== 'hug' && sg?.act !== 'fall') {
      if (inHand.name === 'umbrella') {
        ov.poseR = [24, 152]; ov.poseL = 'down'; ov.propHand = 'R';
        ov.propSvg = g((PROPS.umbrella)(propOpts('umbrella', inHand.value)), 'translate(4 -152) scale(1.22)');
      } else {
        ov.poseL = 'hold'; ov.poseR = 'hold'; ov.propHand = 'C';
        ov.propSvg = held(PROPS[inHand.name] ? inHand.name : 'money', propOpts(inHand.name, inHand.value));
      }
    }
    if (s.headProp) { const n = s.headProp.name; ov.headProp = g((PROPS[n] ?? PROPS.cardboard_box)(propOpts(n, s.headProp.value)), 'translate(0 -22) scale(0.9)'); if (!inHand) ov.poseR = [158, 176]; }
    talkGesture(b, id, s, c, ov, expr, isSp && !inHand && !s.headProp);
    for (const x of a) {
      if (x.id !== id && x.a !== id && x.b !== id) continue;
      const gw = Math.min(sm((lt - (x.t0 ?? 0)) / 0.3), x.t1 === undefined ? 1 : sm((x.t1 - lt) / 0.25));      // gestures rise and settle, they never snap
      if (lt < (x.t0 ?? 0) || gw <= 0) continue;
      const bf = gw < 1 ? { ...ov } : null;
      const toward = x.to && st[x.to] ? Math.sign(st[x.to].x - s.x) : 1;
      const arm = toward < 0 ? 'poseL' : 'poseR';
      if (x.type === 'point' || x.type === 'pointing') { ov[arm] = 'point'; ov[arm === 'poseL' ? 'handL' : 'handR'] = 'pointing'; }
      if (x.type === 'wave') { ov.poseR = [140 + 15 * Math.sin(c.T * 9), 168]; ov.handR = 'open_palm'; }
      if (x.type === 'pray') { ov.poseL = 'pray'; ov.poseR = 'pray'; ov.lookY = -0.6; }
      if (x.type === 'phone') { ov.poseR = 'phone'; ov.propHand = 'R'; ov.propSvg = held('phone'); }
      if (x.type === 'scroll_phone') { ov.poseL = 'hold'; ov.poseR = [20, -90 + 6 * Math.sin(c.T * 6)]; ov.propHand = 'C'; ov.propSvg = held('smartphone', { lit: true }); ov.lookY = 0.55; }
      if (x.type === 'read') { const pr = x.arg && PROPS[x.arg] ? x.arg : 'open_book'; ov.poseL = [20, -120]; ov.poseR = [20, -120]; ov.propHand = 'C'; ov.propSvg = held(pr, propOpts(pr)); ov.lookY = 0.35; }
      if (x.type === 'cook') { ov.poseR = [55, -20 + 25 * Math.sin(c.T * 5)]; ov.look = toward; }
      if (x.type === 'sew') { ov.poseL = [10, -75]; ov.poseR = [14, -70 + 14 * Math.sin(c.T * 6)]; ov.lookY = 0.9; ov.propHand = 'R'; ov.propSvg = held('needle'); }
      if (x.type === 'sip') { const pr = x.arg && PROPS[x.arg] ? x.arg : 'tea_cup'; ov.poseR = [18, -148 + 10 * Math.sin(c.T * 3.5)]; ov.propHand = 'R'; ov.propSvg = held(pr, propOpts(pr)); ov.headTilt = -4; }
      if (x.type === 'pour') { const pr = x.arg && PROPS[x.arg] ? x.arg : 'brass_kettle'; ov.poseR = [44, -40 + 14 * Math.sin(c.T * 4)]; ov.propHand = 'R'; ov.propSvg = g(held(pr, propOpts(pr)), 'rotate(-24)'); }
      if (x.type === 'stir') { const pr = x.arg && PROPS[x.arg] ? x.arg : 'porcelain_cup'; ov.poseL = 'hold'; ov.poseR = [18 + 8 * Math.sin(c.T * 7), -78 + 8 * Math.cos(c.T * 7)]; ov.propHand = 'C'; ov.propSvg = held(pr, propOpts(pr)); ov.lookY = 0.5; }
      if (x.type === 'laptop') { ov.poseR = [18, -78 + 6 * Math.sin(c.T * 11)]; ov.poseL = [18, -78 - 6 * Math.sin(c.T * 11)]; ov.propHand = 'C'; ov.propSvg = held('laptop_code'); ov.lookY = 0.45; }
      if (x.type === 'write') { ov.poseL = 'hold'; ov.poseR = [24 + 5 * Math.sin(c.T * 9), -68]; ov.propHand = 'C'; ov.propSvg = held('notebook'); ov.lookY = 0.55; }
      if (x.type === 'present') { ov[arm] = 'present'; ov[arm === 'poseL' ? 'handL' : 'handR'] = 'open_palm'; }
      if (x.type === 'think') { ov.poseR = 'chin'; ov.headTilt = -5; ov.lookY = -0.35; }
      if (x.type === 'rub_eyes') { ov.poseR = [20, -155 + 6 * Math.sin(c.T * 8)]; ov.lidAdd = 0.5; }
      if (x.type === 'stretch') { ov.poseL = 'stretch'; ov.poseR = 'stretch'; ov.headDy = -4; ov.lidAdd = 0.35; }
      if (x.type === 'check_watch') { ov.poseL = 'watch'; ov.propHand = 'L'; ov.propSvg = held('wristwatch', { t: c.T }); ov.look = -0.7; ov.lookY = 0.5; }
      if (x.type === 'take_medicine') { const pr = x.arg && PROPS[x.arg] ? x.arg : 'medicine_bottle'; ov.poseL = 'hold'; ov.poseR = [20, -145]; ov.propHand = 'R'; ov.propSvg = held(pr, propOpts(pr)); }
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
        else if (hp === 'holding_cup') { ov.poseL = 'hold'; ov.poseR = 'hold'; ov.propHand = 'C'; ov.propSvg = ov.propSvg ?? held('tea_cup', propOpts('tea_cup')); }
        else if (hp === 'holding_phone') { ov.poseR = 'hold'; ov.propHand = 'R'; ov.propSvg = ov.propSvg ?? held('smartphone', { lit: true }); }
        else if (hp === 'holding_book') { ov.poseL = 'hold'; ov.poseR = 'hold'; ov.propHand = 'C'; ov.propSvg = ov.propSvg ?? held('open_book'); }
        else { ov.handL = hp; ov.handR = hp; if (hp === 'open_palm') ov.poseR = 'present'; if (hp === 'fist') ov.poseR = [28, -50]; }
      }
      if (x.type === 'clap') { const q = Math.abs(Math.sin(c.T * 11)); ov.poseL = [26 + 14 * q, -84 - 6 * q]; ov.poseR = [26 + 14 * q, -84 - 6 * q]; }
      if (x.type === 'raise_hand') { ov[arm] = [160, 174]; ov[arm === 'poseL' ? 'handL' : 'handR'] = 'open_palm'; }
      if (x.type === 'raise_hands') { ov.poseL = [150, 170]; ov.poseR = [150, 170]; }
      if (x.type === 'akimbo') { ov.poseL = 'akimbo'; ov.poseR = 'akimbo'; }
      if (x.type === 'shrug') { const q = Math.sin(Math.PI * clamp((lt - (x.t0 ?? 0)) / 1.3)); ov.poseL = [12 + 22 * q, 8 + 72 * q]; ov.poseR = [12 + 22 * q, 8 + 72 * q]; ov.headTilt = 6 * q; }
      if (x.type === 'salam') { ov.poseR = [34, -152]; ov.headDy = 3; }
      if (bf) { // blend with what the body was doing before
        for (const p of ['poseL', 'poseR']) if (ov[p] !== bf[p]) { const p0 = angOf(bf[p]), p1 = angOf(ov[p]); ov[p] = [p0[0] + (p1[0] - p0[0]) * gw, p0[1] + (p1[1] - p0[1]) * gw]; }
        for (const n of ['headDx', 'headDy', 'headTilt', 'lookY', 'lidAdd']) if (ov[n] !== undefined && ov[n] !== bf[n]) ov[n] = (bf[n] ?? 0) + (ov[n] - (bf[n] ?? 0)) * gw;
        if (gw < 0.45) for (const n of ['propSvg', 'propHand', 'handL', 'handR']) ov[n] = bf[n];
      }
    }
    if (inHand && ov.propHand === 'C' && (ov.poseL === 'hold') !== (ov.poseR === 'hold')) ov.propHand = ov.poseL === 'hold' ? 'L' : 'R';   // one hand gestures, the other keeps the thing
    armsToTargets(b, id, st, s, lt, ov);
    if (o.prop === 'stick' && !ov.poseR && !s.walking) ov.poseR = [14, 4];
    if (!isSp && b.speaker && st[b.speaker]?.vis && !s.sleep && !s.walking && !['angry', 'shocked', 'sad', 'crying'].includes(expr) && ov.headDy == null) {
      const phN = (c.T + id.length * 0.7) % 3.4;
      if (phN < 0.65) ov.headDy = Math.sin(phN * Math.PI / 0.65) * 3.0;
    }
    if (s.view !== 'side' && !s.walking && ov.sqX == null) {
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
    const floorBlend = s.mat ?? (s.floor ? 1 : 0);
    if (!b.newScene && b.prevBeat && b.prevBeat.s1[id]?.vis && lt < 0.3 && !s.seg && !s.walking) { // carry the pose over from the beat before
      const pb = b.prevBeat, prevLt = Math.max(0, D(pb) - 0.02), ps = stateAt(pb, prevLt);
      if (ps[id]?.vis && ps[id].view === s.view) {
        const pOv = computePose(pb, id, ps, { ...c, T: pb.T1 - 0.02, ta: -1 }, prevLt), tB = sm(lt / 0.3);
        for (const p of ['poseL', 'poseR']) { const l0 = angOf(pOv[p]), l1 = angOf(ov[p]); if (pOv[p] !== ov[p]) ov[p] = [l0[0] + (l1[0] - l0[0]) * tB, l0[1] + (l1[1] - l0[1]) * tB]; }
        for (const n of ['headTilt', 'headDx', 'headDy', 'lean', 'faceTurn', 'look', 'lookY', 'lidAdd']) if (typeof (pOv[n] ?? 0) === 'number' && typeof (ov[n] ?? 0) === 'number' && (pOv[n] ?? 0) !== (ov[n] ?? 0)) ov[n] = (pOv[n] ?? 0) + ((ov[n] ?? 0) - (pOv[n] ?? 0)) * tB;
      }
    }
    // draw
    const ageScale = o.__scale ?? (o.age === 'toddler' ? 0.58 : (o.age === 'child' || ['boy', 'kid', 'child'].includes(o.role)) ? 0.76 : 1);
    const sc = k.sc * (s.zScale ?? 1);   // the age scale is applied exactly once, below
    const baseFloor = groundY(k, s);
    if (o.__animal) {
      const mouth = isSp && P.mouthOf(spkOf(id), c.ta, c.gap); const fl = s.walking ? s.dir : (lookTo && st[lookTo] ? Math.sign(st[lookTo].x - s.x) : (s.x < k.bw / 2 ? 1 : -1));
      return g(animal({ species: o.species, color: o.color, spots: o.spots, t: c.T, seed: id.length, flip: fl || 1, expr: ['happy', 'sad', 'angry', 'surprised', 'sleepy', 'worried', 'scared', 'crying'].includes(expr) ? expr : 'neutral', mouth: !!mouth && mouth !== 'line', walk: s.walking ? s.phase * 2 * Math.PI : undefined }), `translate(${s.x} ${baseFloor + 6}) scale(${sc * 0.8 * ageScale})`);
    }
    if (isSp) {
      ov.spk = spkOf(id);
      const talk = P.mouthOf(ov.spk, c.ta, c.gap);
      if (talk && talk !== 'line') ov.headTilt = (ov.headTilt ?? 0) + Math.sin(c.T * 11.5) * 1.6;
    }
    if (s.sleep && s.lie) ov.exprOverride = { ...ov.exprOverride, lid: 0.95 };
    const y = baseFloor + floorBlend * 34 * sc * ageScale;
    let view = s.view, vdir = s.dir;
    if (view === 'front' && !s.seg) { // "facing" of the beat turns the whole body
      if (ov.facing === 'back') view = 'back';
      if (ov.facing === 'side_left' || ov.facing === 'side_right') { view = 'side'; vdir = ov.facing === 'side_left' ? -1 : 1; ov.rig = M.RIG[M.POST[s.post]]; }
    }
    if (view === 'side' || view === 'back') { delete ov.facing; delete ov.faceTurn; }
    if (view === 'side') { delete ov.look; delete ov.lean; }
    const drawFn = view === 'side' ? (oo) => L.characterSide(oo, vdir < 0 ? 'left' : 'right') : view === 'back' ? L.characterBack : F.character;
    const sq = (inner, px, py) => Math.abs((s.squash ?? 1) - 1) < 0.005 ? g(inner, `translate(${px.toFixed(2)} ${py.toFixed(2)})`) : g(inner, `translate(${px.toFixed(2)} ${py.toFixed(2)}) scale(${s.squash.toFixed(3)} 1)`);
    let svg = '';
    if (k.reflect && !s.floor && !s.bedK && !s.elev) {
      const shx = k.reflect.water ? ` skewX(${(Math.sin(c.T * 4.2 + s.x * 0.04) * 2.4).toFixed(2)})` : '';
      const rcId = L.uid('rc');
      svg += `<clipPath id="${rcId}"><rect x="-300" y="${y - 2}" width="${k.bw + 600}" height="${H - y + 40}"/></clipPath>`;
      if (k.reflect.water) svg += ell(s.x, y + 8, 62 * sc, 10 * sc, '#dff0f8', { stroke: 'none', op: 0.15 });
      svg += g(g(drawFn({ ...F.K.clean(o), ...ov, noShadow: true, t: c.T, exprOverride: ov.exprOverride }), `translate(${s.x} ${y + 2}) scale(${sc * ageScale} ${(-sc * 0.42 * ageScale).toFixed(3)})${shx}`, { op: k.reflect.op }), null, { clip: `url(#${rcId})` });
    }
    if (s.walking && !k.indoor && s.view === 'side' && !s.elev) {
      const stepPh = ((s.phase * 2) % 1 + 1) % 1 * Math.PI;                  // dust puffs at every heel strike
      if (stepPh < 0.55) {
        const dp = stepPh / 0.55;
        const dx = s.x + (s.dir || 1) * (26 - dp * 30) * sc;
        svg += ell(dx, baseFloor - 4 - dp * 9, (6 + dp * 7) * sc, (3.2 + dp * 3) * sc, '#d8c5a0', { stroke: 'none', op: +(0.32 * (1 - dp)).toFixed(2) });
      }
    }
    if (s.floor || s.mat > 0.02) svg += g(ell(0, 14, 134, 16, '#2b211b', { stroke: 'none', op: 0.16 }) + rect(-120, -24, 240, 40, '#d9c38e', { sw: 2.6, rx: 4 }) + [...Array(10)].map((_, i) => line(-110 + i * 24, -22, -110 + i * 24, 14, { stroke: '#a88f58', sw: 1.4 })).join(''), `translate(${s.x} ${baseFloor + 4}) scale(${sc * ageScale})`, { op: s.mat !== undefined && s.mat < 1 ? +s.mat.toFixed(2) : undefined });
    if ((s.sit || s.seat) && !s.floor) svg += g(ell(0, 2, 62, 12, '#2b211b', { stroke: 'none', op: 0.18 }) + rect(-48, -78, 96, 14, '#8a5634', { rx: 3 }) + line(-40, -64, -40, -4, { stroke: '#5e3820', sw: 6 }) + line(40, -64, 40, -4, { stroke: '#5e3820', sw: 6 }), `translate(${s.x} ${baseFloor}) scale(${sc * ageScale})`);
    const shV = E.shadowVec(b.sc.time ?? locs[b.sc.location].time ?? 'day');
    if (s.floor && view !== 'side') { // cross-legged on the mat: the lap is part of the figure, so hands and props rest ON it
      ov.floorSit = true;
      const sewing = a.some(x => x.type === 'sew' && x.id === id);
      const c0 = [o.lungi, o.skirt, o.pajama, o.bottom === 'shorts' ? o.skin : null, o.top].find(x => typeof x === 'string' && x.startsWith('#')) ?? '#c9352b';
      ov.lapSvg = L.lap({ color: c0, border: o.border, skin: o.skin }) + (sewing ? L.drapedKantha() : '');
    }
    svg += sq(P.actor(o, { ...ov, __draw: drawFn, shDx: shV.dx, shSc: shV.sc, shOp: shV.op, noShadow: s.floor || s.sit || s.seat || s.bedK > 0 }, c, 0, 0, sc * ageScale / (o.__scale ?? 1), (id.length * 7) % 11), s.x, y);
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
      const top = o.__animal ? k.floor - k.sc * 0.8 * 140 : headY(k, b.speaker, s) - 36 * unitOf(k, b.speaker, s);
      const hx = (headX(k, b.speaker, s) - cm.x) * cm.z + OUT_W / 2, hy = (top - cm.y) * cm.z + OUT_H / 2;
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
    const order = Object.keys(st).sort((p, q) => (st[p].zScale ?? 1) - (st[q].zScale ?? 1) || (chars[p].__animal ? 0 : 1) - (chars[q].__animal ? 0 : 1) || (st[p].lie ? -1 : 0));
    const here = items.filter(it => it.si === b.si && c.T >= it.t0 && c.T < it.t1);
    for (const it of here) if (it.kind === 'stairs' || it.kind === 'door' || (it.zScale ?? 1) < 1) scene += drawItem(it, k, c.T);
    for (const id of order) { const sg = st[id].seg; if (sg?.load) { const un = unitOf(k, id, st[id]); scene += drawItem({ ...sg.load, kind: 'load', u: un, yOff: st[id].yOff, x: st[id].x + st[id].dir * (sg.load.pull ? -1 : 1) * 130 * un }, k, c.T); } }
    for (const it of here) if (it.kind === 'load') scene += drawItem(it, k, c.T);
    for (const id of order) if (id !== otsId || id === b.speaker) scene += drawChar(b, id, st, c, lt);
    for (const it of here) if (!it.kind && (it.zScale ?? 1) >= 1) scene += drawItem(it, k, c.T);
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
    const fx = [...(b.stageFx ?? []), ...(locs[b.sc.location].fx ?? [])];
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
    // footsteps exactly when a heel touches the ground, with stereo pan
    if (AUTO) for (const id of Object.keys(b.tl)) for (const sg of b.tl[id]) if (sg.kind === 'move' && !chars[id].__animal) {
      let last = null, si = 0;
      for (let t = sg.t0; t < sg.t1; t += 1 / 60) {
        const q = M.sample(b.s0[id], b.tl[id], t), h = Math.floor(q.phase * 2);
        if (last !== null && h !== last) { const stPan = clamp((q.x - b.kit.bw / 2) / (b.kit.bw * 0.45), -0.7, 0.7); P.sfx('step_hit', b.T0 + t, b.T0 + t + 0.1, { vol: (q.running ? 0.65 : 0.5) + 0.15 * (si++ % 2), pan: +stPan.toFixed(2) }); }
        last = h;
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
      const footY = groundY(b.kit, s);
      const sx = (s.x - cm.x) * cm.z + OUT_W / 2;
      const sy = (footY - cm.y) * cm.z + OUT_H / 2;
      return { id, worldX: Math.round(s.x), sx: +sx.toFixed(1), sy: +sy.toFixed(1), h: +(290 * b.kit.sc * (s.zScale ?? 1) * cm.z).toFixed(1) };
    });
  };
  return P;
}
module.exports = { build };
