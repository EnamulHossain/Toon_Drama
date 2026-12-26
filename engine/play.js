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
const { PROPS, held, gripOf, portrait } = require('./props');
const { PROFILES: BODY_PROFILES } = require('./body_profile');
const { DYN } = require('./anim_props');
const TOPICS = require('./topics');
const LT = require('./lighting');
const TOONFX = require('./toonfx'), DUETS = require('./duets');
const M = require('./motion');
const PH = require('./physics');
const { resolveActions, warn } = require('./actions');
const { drawOverlays } = require('./ui_overlays');
const { vehicle } = require('./vehicles');
const W = 1920, H = 1080;

const REACT = {
  angry: 'sad', crying: 'sad', sad: 'sad', happy: 'happy', surprised: 'surprised',
  tense: 'worried', worried: 'worried', neutral: 'neutral', smug: 'worried', talking: 'neutral',
  scared: 'worried', laughing: 'happy', shy: 'happy', confused: 'confused', sick: 'worried',
  love: 'happy', shocked: 'surprised', determined: 'neutral', relieved: 'happy', annoyed: 'worried', excited: 'happy', wink: 'confused',
};
const SHOTS = ['wide', 'full', 'two', 'ots', 'medium', 'close', 'extreme', 'insert'];
// names people write for the same framing
const SHOT_ALIAS = { med: 'medium', mid: 'medium', mcu: 'medium', ms: 'medium', cu: 'close', closeup: 'close', 'close-up': 'close', close_up: 'close', ecu: 'extreme', xcu: 'extreme', extreme_close: 'extreme', ws: 'wide', long: 'wide', establishing: 'wide', fs: 'full', full_body: 'full', two_shot: 'two', twoshot: 'two', '2shot': 'two', over_shoulder: 'ots', over_the_shoulder: 'ots' };
const shotName = (s) => { const k = String(s).toLowerCase().trim(); return SHOTS.includes(k) ? k : SHOT_ALIAS[k] ?? null; };
const EXPRS = [
  'neutral', 'happy', 'sad', 'angry', 'talking', 'surprised', 'crying', 'smug', 'wink', 'worried', 'sleepy',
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
  const voice = SPraw.voice ? { ...SPraw.voice } : (cfg.voice ? { audio: cfg.voice, transcript: cfg.transcript, srt: cfg.srt } : null);
  // JSON + SRT together: times and speakers from the JSON, spelling from the SRT (transcript.js)
  if (voice && !voice.transcript && voice.srt) { voice.transcript = voice.srt; voice.srt = null; }
  if (!Array.isArray(SPraw.scenes) || !SPraw.scenes.length) err('no "scenes" found: add at least one scene with beats');
  if (voice) for (const k of ['audio', 'transcript', ...(voice.srt ? ['srt'] : [])]) {
    if (typeof voice[k] === 'string' && !fs.existsSync(path.resolve(base, voice[k]))) err(`voice.${k} file not found: ${path.resolve(base, voice[k])}`);
    if (!voice[k]) err(`voice.${k} is missing`);
  }
  const charNum = {}; ids.forEach((id, i) => { charNum[id] = i + 1; });
  const beats = [];
  SPraw.scenes.forEach((sc, si) => {
    if (!locs[sc.location]) err(`scene ${si}: unknown location "${sc.location}"`);
    (sc.beats || []).forEach((b, bi) => {
      for (const id of [].concat(b.by && b.by !== 'narrator' ? b.by : [], b.on ?? [])) if (!chars[id]) err(`scene ${si} beat ${bi}: unknown character "${id}"`);
      const bb = { ...b, si, bi, sc };
      if (b.shot) { bb.shot = shotName(b.shot) ?? undefined; if (!bb.shot) warn(`scene ${si} beat ${bi}: unknown shot "${b.shot}", the engine chooses one itself (known: ${SHOTS.join(' ')})`); }
      beats.push(bb);
    });
  });
  let sentences = null, gaps = [...(SPraw.gaps ?? [])], probe = null;
  // the opening of an episode: [series intro card] ["আগের পর্বে" recap lines] [title card]
  const introCard = SPraw.intro ? (typeof SPraw.intro === 'string' ? { text: SPraw.intro } : SPraw.intro) : null;
  const recapLines = SPraw.recap ? [].concat(SPraw.recap.lines ?? SPraw.recap) : [], recapEach = SPraw.recap?.each ?? 2.2, recapTitle = SPraw.recap?.title ?? 'আগের পর্বে';
  const introDur = introCard ? (introCard.dur ?? 2.6) : 0, recapDur = recapLines.length ? recapLines.length * recapEach + 0.4 : 0;
  const lead = (ST.titleCard ? (ST.titleCard.dur ?? 3) : 0.5) + introDur + recapDur;
  if (voice) {
    probe = F.project({ transcript: voice.transcript, srt: voice.srt ?? undefined, baseDir: base, gaps: [[0, 0]] });
    let cursor = 0;
    beats.forEach((b, k) => {
      if (b.lines) { const [a, z] = [].concat(b.lines, b.lines).slice(0, 2);
        if (!probe.SENTS[a] || !probe.SENTS[z]) err(`scene ${b.si} beat ${b.bi}: lines [${a}, ${z}] do not exist, the transcript has lines 0-${probe.SENTS.length - 1}`);
        b.vs = probe.SENTS[a].s; b.ve = probe.SENTS[z].e; b.sent = [a, z]; }
      else { b.vs = b.ve = cursor; b.silentGap = true; }                                  // the voice waits while this beat is seen
      cursor = b.ve;
    });
    // silence put INTO the voice: pauses and beats without words, all at one point between two lines (never inside a word)
    beats.forEach((b, k) => {
      if (b.silentGap && k && (beats[k - 1].silentGap || beats[k - 1].gapAt !== undefined)) { b.gapAt = beats[k - 1].gapAt; return; }
      if (!b.silentGap && !b.pause && !beats[k + 1]?.silentGap) return;
      const nl = beats.slice(k + 1).find(x => !x.silentGap);
      b.gapAt = b.silentGap ? 0 : +(nl ? Math.min(b.ve + 0.2, Math.max(b.ve, (b.ve + nl.vs) / 2)) : b.ve + 0.2).toFixed(3);
    });
    const sum = {}; for (const b of beats) if (b.gapAt !== undefined) sum[b.gapAt] = (sum[b.gapAt] ?? 0) + (b.silentGap ? (b.dur ?? 2) : 0) + (b.pause ?? 0);
    sum[0] = (sum[0] ?? 0) + lead;
    for (const [at, d] of Object.entries(sum)) gaps.push([+at, +d.toFixed(3)]);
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
  const lastB = beats[beats.length - 1], silentEnd = !voice && (!(lastB.say ?? '').trim() || (lastB.pause ?? 0) > (SPraw.tail ?? 1.2));
  const cardDur = ST.endCard ? (ST.endCard.dur ?? 3.6) : (SPraw.endHold !== undefined ? Math.max(0, Number(SPraw.endHold)) : 0.8);
  const P = F.project({ ...(silentEnd ? { audioEnd: lastB.ve2 } : {}), baseDir: base, vertical: !!(cfg.vertical ?? SPraw.vertical), sentences: sentences ?? undefined, transcript: voice ? voice.transcript : undefined, srt: voice?.srt ?? undefined, voice: voice ? voice.audio : undefined,
    gaps, narrator: 0, dialogue: [], tail: SPraw.tail ?? 1.2, card: cardDur, fix: SPraw.fix });
  if (Number.isFinite(Number(SPraw.exactDuration)) && Number(SPraw.exactDuration) > 0) {
    const exactDur = Number(SPraw.exactDuration);
    const delta = exactDur - (P.A(P.AUDIO_END) + P.TAIL);
    P.CARD = Math.max(0, delta);
    if (delta < 0) P.TAIL = Math.max(0, P.TAIL + delta);
  }
  const OUT_W = P.OUT_W, OUT_H = P.OUT_H, VERT = P.vertical;
  const A = P.A;
  if (voice) {
    // narrator subtitles only for narrator speaker; character lines spoken by the narrator voice = bubbles
    const narSpk = ST.narrator ? ST.narrator.speaker : null;
    P.opts.narrator = narSpk;
    const dl = new Set(); beats.forEach(b => { if (b.sent && b.by && b.by !== 'narrator' && !b.vo) for (let i = b.sent[0]; i <= b.sent[1]; i++) if (P.SENTS[i] && P.SENTS[i].spk === narSpk) dl.add(i); });
    P.opts.dialogue = SPraw.bubbles === false ? [] : [...dl];                         // "bubbles": false = the person's mouth moves, the words stay a bottom subtitle
  }
  const spkOf = (id, b) => {
    if (!voice) return charNum[id];
    // the mouth follows the voice that is really heard in this beat, also when one person reads every part
    if (b?.sent && b.speaker === id) for (let i = b.sent[0]; i <= b.sent[1]; i++) if (P.SENTS[i] && !P.SENTS[i].tag) return P.SENTS[i].spk;
    return [].concat(SPraw.characters.find(c => c.id === id)?.speaker ?? -1)[0];
  };
  const sumAt = {}; for (const b of beats) if (b.gapAt !== undefined) sumAt[b.gapAt] = (sumAt[b.gapAt] ?? 0) + (b.silentGap ? (b.dur ?? 2) : 0) + (b.pause ?? 0);
  const openSilence = voice ? sumAt[0] ?? 0 : 0;                                             // beats without words before the first line
  // beat video times: start = end of previous beat, end = midpoint to the next line
  beats.forEach((b, k) => {
    const nx = beats[k + 1];
    b.T0 = k === 0 ? A(0) - openSilence : beats[k - 1].T1;
    if (voice && nx && (b.silentGap || nx.silentGap)) b.T1 = b.silentGap ? b.T0 + (b.dur ?? 2) + (b.pause ?? 0) : A(b.gapAt) - (sumAt[b.gapAt] ?? 0) + (b.pause ?? 0);
    else if (voice) b.T1 = nx ? A(Math.max((b.ve + nx.vs) / 2, b.gapAt ?? 0)) : A(P.AUDIO_END) + P.TAIL;
    else b.T1 = nx ? A(b.ve2) : A(P.AUDIO_END) + P.TAIL;
    if (b.T1 <= b.T0 + 0.3) b.T1 = b.T0 + 0.3;
  });
  const lastEnd = beats[beats.length - 1].T1;

  // ---------------------------------------------------------------- stage & state per scene
  const POS = { farleft: 0.2, left: 0.36, center: 0.5, right: 0.64, farright: 0.8 };
  const kits = {};
  const kitFor = (sc) => { const key = sc.location + (sc.time ?? '') + (sc.weather ?? ''); return kits[key] ?? (kits[key] = E.kit({ ...locs[sc.location], ...(sc.time ? { time: sc.time } : {}), ...(sc.weather ? { weather: sc.weather } : {}) })); };
  const litOf = (b) => { const o = b.lighting ?? b.sc.lighting ?? SPraw.lighting; if (o === false || o === 'off') return null; return LT.sceneLight(b.sc.time ?? locs[b.sc.location].time ?? 'day', b.kit.indoor, b.sc.weather ?? locs[b.sc.location].weather, b.kit.lamps); };
  const WIND_LOC_RE = /river|ghat|shore|coast|cyclone|field|paddy|rooftop|char|valley|desert|hill|bridge|island|sea|beach|kashful|meadow|banyan|pond|lake|boat/i;
  const windOf = (b, T = 0) => {
    const exp = b.wind ?? b.sc.wind ?? SPraw.wind;
    if (exp !== undefined && exp !== null) return exp === false ? 0 : exp;
    const wth = b.sc.weather ?? locs[b.sc.location].weather;
    if (wth === 'rain' || wth === 'storm') return +(0.58 + Math.sin(T * 0.72) * 0.24).toFixed(3);
    if (b.kit.indoor) return 0.03;
    if (wth === 'fog') return +(0.12 + Math.sin(T * 0.35) * 0.05).toFixed(3);
    const lName = `${b.sc.location ?? ''} ${locs[b.sc.location]?.type ?? ''}`;
    if (WIND_LOC_RE.test(lName)) return +(0.26 + Math.sin(T * 0.55) * 0.14).toFixed(3);
    return +(0.14 + Math.sin(T * 0.45) * 0.08).toFixed(3);
  };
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
    const st = {}, zs = k.anchors?.().zones ?? [];
    (sc.cast || []).forEach((c, i) => {
      const toks = c.split('@'), id = toks[0];
      if (!chars[id]) err(`scene ${sc.location}: unknown cast "${id}"`);
      let p, dl = {}, zone = null, elev = 0, startSit = false;
      for (const tk of toks.slice(1)) {
        if (tk === 'sit') { startSit = true; continue; }
        const d = depthOf(tk);
        if (d) { dl = d; continue; }
        const zName = tk.startsWith('zone:') ? tk.slice(5) : tk;
        const zMatch = zs.find(z => z.id === zName);
        if (zMatch) { zone = zMatch.id; elev = zMatch.elev; if (zMatch.yOff !== undefined && dl.yOff === undefined) dl = { ...dl, yOff: zMatch.yOff }; continue; }
        if (tk.startsWith('zone:')) console.warn(`screenplay warning: scene ${sc.location}: unknown zone "${zName}" on cast "${id}"`);
        p = tk;
      }
      const { depth = 1, zScale = 1, yOff = 0 } = dl;
      const pos = p === undefined ? undefined : isNaN(+p) ? p : +p;
      const sx0 = pos === 'off' ? -400 : posX(k, pos, i);
      const seatMatch = startSit ? (k.anchors?.().seats ?? []).slice().sort((a, b) => Math.abs(a.x - sx0) - Math.abs(b.x - sx0))[0] : null;
      const sitX = seatMatch && Math.abs(seatMatch.x - sx0) < 120 ? seatMatch.x : sx0;
      st[id] = { x: sitX, vis: pos !== 'off', post: startSit ? 'sit' : 'stand', sit: startSit, floor: false, lie: false, fdir: null, vset: null, elev, zone, bed: null, headProp: null, prop: null, look: null, ride: null, on: null, kid: null, seatOn: seatMatch ? { type: seatMatch.type ?? 'chair', x: seatMatch.x, y: seatMatch.y ?? k.floor, h: seatMatch.h ?? 78 } : null, back: null, layer: { depth, zScale, yOff }, depth, zScale, yOff, home: posX(k, pos === 'off' ? undefined : pos, i) };
    });
    return st;
  };
  const clone = (st) => JSON.parse(JSON.stringify(st));
  const D = (b) => b.T1 - b.T0;
  let curT0 = 0;
  const items = [];                                        // things standing on the stage: put down, pushed, stairs, doors
  beats.forEach((b) => {
    if (b.si !== curScene) { curScene = b.si; kitCur = kitFor(b.sc); state = parseCast(b.sc, kitCur); b.newScene = true; }
    b.kit = kitCur; b.sceneT0 = b.newScene ? (curT0 = b.T0) : curT0;
    resolveActions({ b, state, k: kitCur, D: D(b), chars, items, posX, depthOf, clone, err, PROPS });
  });
  // ---------------------------------------------------------------- per-frame character state
  const stateAt = (b, lt) => { const out = {}; for (const id of Object.keys(b.s1)) out[id] = M.sample(b.s0[id], b.tl[id] ?? [], lt); for (const id in out) if (out[id].on || ['lifted', 'setdown'].includes(out[id].seg?.act)) inArms(b.kit, out, id); return out; };
  const unitOf = (k, id, s) => k.sc * (s.zScale ?? 1) * (chars[id].__scale ?? 1);
  /** a child in somebody's arms or on a lap goes wherever that person goes */
  function inArms(k, out, id) {
    const s = out[id], sg = s.seg, by = sg?.act === 'lifted' || sg?.act === 'setdown' ? sg.other : s.on, A = out[by]; if (!A) return;
    const K = sg?.act === 'lifted' ? sm((s.hold - 0.4) / 0.42) : sg?.act === 'setdown' ? 1 - sm((s.hold - 0.22) / 0.42) : 1, uA = unitOf(k, by, A);
    if (sg?.act === 'setdown') { s.x = sg.to.x; s.yOff = sg.to.yOff; s.zScale = sg.to.zScale; }      // set down where the carrier stands now, not where the child was picked up
    s.zScale += (A.zScale - s.zScale) * K; s.yOff += (A.yOff - s.yOff) * K; s.depth = A.depth;
    const uB = unitOf(k, id, s), front = A.view !== 'side', low = { sit: 78, floor: 46 }[A.post], bob = A.rig ? A.rig.drop * uA : 0;
    const tx = A.x + (low ? 6 * uA : front ? 25 * uA : A.dir * 21 * uA);
    s.x += (tx - s.x) * K; s.elev = ((low ?? 112) * uA - 71 * uB + (A.elev ?? 0) - (low ? 0 : bob)) * K;
    if (K > 0.02) { s.rig = M.rigMix(s.rig ?? M.RIG.stand, { ...M.RIG.sit, nx: 20, ny: -24, fx: 12, fy: -20, na: 24, fa: 24 }, K); s.view = 'side'; s.squash = 1; s.dir = front ? -1 : -(A.dir || 1); s.head34 = undefined; }
    s.carried = K; s.by = by; s.vis = A.vis; s.walking = false; Object.assign(s, M.headOf(s.rig ?? M.RIG.stand)); s.hx *= s.dir;
  }
  /** y of the surface a character stands / lies on */
  const groundY = (k, s) => { const y = k.floor + (s.yOff ?? 0) * k.sc - (s.elev ?? 0); return s.bedK ? y + (s.bed.y - y) * s.bedK : y; };
  // ---------------------------------------------------------------- framing
  const headY = (k, id, st) => { const o = chars[id], u = unitOf(k, id, st); if (o.__animal) return k.floor - u * 0.8 * 90; return groundY(k, st) - (st.hu ?? 238) * u; };
  const headX = (k, id, st) => st.x + (st.hx ?? 0) * unitOf(k, id, st);
  /** hands or body at work in this beat: a close-up then stays wide enough to show them */
  const CALM = new Set([...EXPRS, 'cry', 'smile', 'nod', 'shake', 'shake_head', 'bow', 'shame', 'sigh', 'gasp', 'think', 'wipe', 'rub_eyes', 'react', 'look', 'face', 'turn', 'fx', 'stand', 'stand_up', 'prop', 'wait', 'then']);
  const HANDS = new Set(['point', 'pointing', 'wave', 'pray', 'phone', 'scroll_phone', 'read', 'cook', 'sew', 'sip', 'pour', 'stir', 'laptop', 'gaming', 'write', 'present', 'stretch', 'check_watch', 'take_medicine', 'eat', 'hand', 'clap', 'raise_hand', 'raise_hands', 'akimbo', 'shrug', 'salam', 'count', 'fist', 'thumbs_up', 'hold', 'belly_laugh', 'cover_face', 'scratch_ear', 'fidget', 'hide_phone']);   // seen well enough from the waist up
  const busy = (b, id, whole = false) => [].concat(b.do ?? []).some(x => { const [v, who] = String(x).split(':'); return who && !CALM.has(v) && !(whole && HANDS.has(v)) && who.split(/[>,]/).includes(id); });
  /** whose shoulder an "ots" picture looks over: named, else the listener, else the nearest other person */
  const overOf = (b, st, one) => b.ots ?? b.listener ?? Object.keys(st).filter(i => i !== one && st[i].vis && !chars[i].__animal).sort((p, q) => Math.abs(st[p].x - st[one].x) - Math.abs(st[q].x - st[one].x))[0] ?? null;
  /** close-ups are measured on the person: px = picture pixels per figure unit (a head is ~67 units high, shoulders ~55 below its centre).
   *  lead = room left in front of the face, at = height of the head centre in the picture (0..1) */
  const tight = (b, st, one, px, at, lead) => {
    const k = b.kit, s = st[one], z = clamp(px / unitOf(k, one, s), 1.3, 16);
    b._lead = b._lead ?? {};                                                             // decided once per beat, so the camera never jumps when people move
    const room = b._lead[one + px] ?? (b._lead[one + px] = (() => {
      const s0 = stateAt(b, 0), me = s0[one] ?? s, o = b.shot === 'ots' ? overOf(b, s0, one) : b.ots ?? b.listener, dir = o && o !== one && s0[o]?.vis ? Math.sign(s0[o].x - me.x) : 0;
      if (b.shot === 'ots' || !dir) return dir * lead;
      const near = (d) => Object.keys(s0).some(i => i !== one && s0[i].vis && !chars[i].__animal && Math.sign(s0[i].x - me.x) === d && Math.abs(s0[i].x - me.x) * z - 45 * px < OUT_W * (0.5 + lead));
      return !near(dir) ? dir * lead : near(-dir) ? 0 : -dir * lead * 0.5;               // somebody close by: turn the picture away instead of cutting their face in half
    })());
    return { x: headX(k, one, s) + room * OUT_W / z, y: headY(k, one, s) + (0.5 - at) * OUT_H / z, z };
  };
  const tightOf = (b, st, shot, one) => {
    if (!one || chars[one].__animal) return null;
    const work = busy(b, one);
    if (shot === 'medium') return busy(b, one, true) ? null : tight(b, st, one, VERT ? 5.2 : 4.1, VERT ? 0.42 : 0.4, VERT ? 0.04 : 0.1);
    if (shot === 'ots') return tight(b, st, one, VERT ? 3.9 : 4.2, VERT ? 0.4 : 0.42, VERT ? 0.1 : 0.13);
    if (shot === 'close') return work ? tight(b, st, one, VERT ? 3.8 : 4, 0.36, 0.06) : tight(b, st, one, VERT ? 6.6 : 7, VERT ? 0.44 : 0.47, VERT ? 0 : 0.12);
    if (shot === 'extreme') return work ? tight(b, st, one, 7, 0.46, VERT ? 0 : 0.12) : tight(b, st, one, VERT ? 11.5 : 14, VERT ? 0.48 : 0.5, VERT ? 0 : 0.12);
    return null;
  };
  const frame = (b, st, shot, on) => {
    const k = b.kit; const visIds = Object.keys(st).filter(i => st[i].vis);
    const list = (on ? [].concat(on) : []).filter(i => st[i]);
    const grp = list.length ? list : visIds;
    const xs = grp.map(i => st[i].x);
    const mid = xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : k.bw / 2;
    const span = xs.length ? Math.max(...xs) - Math.min(...xs) : 0;
    const one = grp[0], sN = one ? (chars[one].__animal ? 0.8 : (chars[one].__scale ?? 1)) : 1;
    const t = tightOf(b, st, shot, one); if (t) return t;
    if (VERT) {
      switch (shot) {
        case 'wide': {
          const z = span < 60 ? 1.08 : clamp(1020 / (span + 280), 1.02, 1.58);
          const x0 = (span < 60 && k.bw > W && mid < k.bw - 650 && mid > 480) ? mid + 135 : mid;
          return { x: x0, y: 540, z };
        }
        case 'full': case 'two': { const z = clamp(980 / (span + 280 * k.sc / 1.5), 1.04, 1.88); return { x: mid, y: k.floor - 430 / z, z }; }
        case 'medium': { const z = clamp(1.75 / sN * (1.5 / k.sc), 1.45, 2.7); const lk = b.listener && st[b.listener] ? Math.sign(st[b.listener].x - st[one].x) * 80 / z : 0; return { x: headX(k, one, st[one]) + lk, y: headY(k, one, st[one]) + 180 / z, z }; }
        case 'close': { const z = clamp(2.25 / sN * (1.5 / k.sc), 1.85, 3.4); return { x: headX(k, one, st[one]), y: headY(k, one, st[one]) + 100 / z, z }; }
        case 'extreme': { const z = clamp(3.0 / sN * (1.5 / k.sc), 2.5, 4.4); return { x: headX(k, one, st[one]), y: headY(k, one, st[one]) + 50 / z, z }; }
        default: return { x: mid, y: 560, z: 1.35 };
      }
    }
    switch (shot) {
      case 'wide': return { x: k.bw > W ? mid : W / 2, y: 540, z: 1.0 };
      case 'full': case 'two': { // whole people; somebody who stands further back keeps the head in the picture
        const z = clamp(1650 / (span + 640 * k.sc / 1.5), 1.02, 1.9), top = grp.length ? Math.min(...grp.map(i => headY(k, i, st[i]) - 45 * unitOf(k, i, st[i]))) : 1e9; return { x: mid, y: Math.min(k.floor - 470 / z, top + 480 / z), z };
      }
      case 'medium': { const z = clamp(1.6 / sN * (1.5 / k.sc), 1.3, 2.9); const lk = b.listener && st[b.listener] ? Math.sign(st[b.listener].x - st[one].x) * 110 / z : 0; return { x: headX(k, one, st[one]) + lk, y: headY(k, one, st[one]) + 200 / z, z }; }
      case 'ots': { const z = clamp(1.75 / sN * (1.5 / k.sc), 1.4, 2.8); const otsId = b.ots ?? b.listener; const lk = otsId && st[otsId] ? Math.sign(st[otsId].x - st[one].x) * 145 / z : 0; return { x: headX(k, one, st[one]) + lk, y: headY(k, one, st[one]) + 185 / z, z }; }
      case 'close': { const z = clamp(2.25 / sN * (1.5 / k.sc), 1.9, 3.6); return { x: headX(k, one, st[one]), y: headY(k, one, st[one]) + 120 / z, z }; }
      case 'extreme': { const z = clamp(3.2 / sN * (1.5 / k.sc), 2.6, 4.6); return { x: headX(k, one, st[one]), y: headY(k, one, st[one]) + 60 / z, z }; }
      default: return { x: mid, y: 540, z: 1.0 };
    }
  };
  // default shot choice + continuity plan + cinematography director rules
  const PUNCH_ACTS = new Set(['snatch', 'grab_shoulder', 'give']);
  const CLASH_ACTS = new Set(['slap', 'shove', 'fight']);
  const HIGH_ANGLE_ACTS = new Set(['descend', 'fall', 'faint']);
  const LOW_ANGLE_ACTS = new Set(['climb_out', 'step_up', 'ascend']);
  const actListOf = (b) => Object.values(b.tl ?? {}).flatMap(l => (l ?? []).filter(sg => sg.act && sg.kind !== 'set').map(sg => sg.act));
  const estFocalOf = (b, st) => {
    const k = b.kit, anc = k.anchors?.() ?? {};
    const vis = Object.keys(st).filter(i => st[i]?.vis);
    const pts = [];
    for (const i of vis) pts.push({ x: st[i].x, y: groundY(k, st[i]) - 150 * unitOf(k, i, st[i]), kind: 'char' });
    for (const z of anc.zones ?? []) pts.push({ x: (z.x + z.x2) / 2, y: Math.min(H - 180, k.floor - 130), kind: 'zone' });
    for (const bd of anc.beds ?? []) pts.push({ x: bd.x, y: bd.y - 40, kind: 'bed' });
    for (const wn of anc.windows ?? []) pts.push({ x: wn.x, y: wn.y, kind: 'window' });
    for (const p of anc.pillars ?? []) pts.push({ x: p.x, y: clamp((p.top + p.bottom) / 2, 260, 740), kind: 'pillar' });
    for (const d of anc.doors ?? []) pts.push({ x: d.x, y: d.y - d.h * 0.5, kind: 'door' });
    return pts;
  };
  let prev = null, estRun = 0;
  beats.forEach((b, k) => {
    const st = stateAt(b, 0);
    const speaker = b.by && b.by !== 'narrator' && !b.vo ? b.by : null;
    const others = Object.keys(st).filter(i => st[i].vis && i !== speaker && !chars[i].__animal);
    b.speaker = speaker;
    let talkedWith = null;
    for (let q = prev; speaker && q && q.si === b.si && !talkedWith; q = q.prevBeat) if (q.speaker && q.speaker !== speaker && st[q.speaker]?.vis) talkedWith = q.speaker;
    b.listener = speaker ? talkedWith ?? others[0] ?? null : null;
    const acts = actListOf(b);
    const hasBodyAct = acts.length > 0 || Object.values(b.tl ?? {}).some(l => (l ?? []).some(sg => sg.kind === 'move' || sg.kind === 'post'));
    const cineOn = b.cinematography !== false && b.sc.cinematography !== false && SPraw.cinematography !== false;
    const userShot = b.shot;
    const userMove = b.move;
    if (!prev || prev.si !== b.si) estRun = 0;
    const isEstCandidate = cineOn && !b.insert && !Array.isArray(b.split) && !speaker && !hasBodyAct && !userMove && !b.pan && (!userShot || userShot === 'wide');
    if (isEstCandidate) estRun++; else estRun = 0;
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
    if (!b.on && b.shot !== 'insert') b.on = ['two', 'full'].includes(b.shot) ? (speaker && b.listener ? [speaker, b.listener] : null) : (speaker ?? (b.anim.find(a => a.id)?.id) ?? (b.kit.bw > W ? Object.keys(b.tl ?? {}).find(i => b.tl[i].some(q => q.kind !== 'set') && st[i]) : undefined) ?? Object.keys(st).find(i => st[i].vis));
    // Reverse-action shot rule on single-action beats (auto angle & hand/prop punch-in)
    if (cineOn && !b.insert && !Array.isArray(b.split)) {
      if (!b.angle) {
        if (acts.some(a => HIGH_ANGLE_ACTS.has(a))) b.angle = 'high';
        else if (acts.some(a => LOW_ANGLE_ACTS.has(a))) b.angle = 'low';
      }
      if (acts.some(a => PUNCH_ACTS.has(a)) && !userMove) {
        b.focus = b.focus ?? 'hands_prop';
        b.punchZoom = b.punchZoom ?? 1.45;
      }
    }
    b.key = b.shot + ':' + [].concat(b.on ?? []).join(',');
    b.cut = !prev || prev.si !== b.si || prev.key !== b.key || prev.shot === 'insert' || b.shot === 'insert';
    b.move = b.move ?? (b.shot === 'wide' ? 'push' : b.cut ? (k % 3 === 2 ? 'pull' : 'push') : 'push');
    b.camStart = frame(b, st, b.shot, b.on);
    if (!b.cut && prev && prev.camEnd) { b.camStart = Object.keys(prev.tl ?? {}).length ? { ...frame(b, st, b.shot, b.on), z: prev.camEnd.z } : prev.camEnd; b.heldFrom = prev; }
    if (b.move === 'pan' && prev && prev.camEnd && prev.si === b.si) { b.panFrom = prev.camEnd; b.cut = false; }
    if (b.move === 'cam_zoom_in' || b.stageFx?.includes('cam_zoom_in')) b.camEnd = { ...b.camStart, z: b.camStart.z * 1.18 };
    else if (b.move === 'cam_zoom_out' || b.stageFx?.includes('cam_zoom_out')) { b.camStart = { ...b.camStart, z: b.camStart.z * 1.18 }; b.camEnd = { ...b.camStart, z: Math.max(1, b.camStart.z / 1.18) }; }
    else if (b.move === 'cam_pan_left' || b.stageFx?.includes('cam_pan_left')) b.camEnd = { ...b.camStart, x: b.camStart.x - 240 };
    else if (b.move === 'cam_pan_right' || b.stageFx?.includes('cam_pan_right')) b.camEnd = { ...b.camStart, x: b.camStart.x + 240 };
    else if (b.move === 'drone_pan' || b.move === 'drone_pan_right' || b.move === 'drone_pan_left') {
      const wide = b.kit.bw > W + 200;
      const z0 = wide ? 1.12 : 1.18, z1 = wide ? 1.0 : 1.06;
      const xL = wide ? Math.max(960, OUT_W / (2 * z0)) : 820;
      const xR = wide ? Math.min(b.kit.bw - 960, b.kit.bw - OUT_W / (2 * z1)) : 1100;
      const rev = b.move === 'drone_pan_left';
      b.camStart = { x: rev ? xR : xL, y: 515, z: z0 };
      b.camEnd = { x: rev ? xL : xR, y: 545, z: z1 };
    }
    else {
      if (b.move === 'pull' && b.cut) b.camStart = { ...b.camStart, z: b.camStart.z * 1.06 };
      const zEnd = b.move === 'still' ? b.camStart.z : b.move === 'pull' ? Math.max(1, b.camStart.z / 1.06) : b.camStart.z * 1.06;
      const zMax = Math.max(frame(b, st, b.shot, b.on).z * 1.1, b.cut ? 0 : Math.min(b.camStart.z, frame(b, st, b.shot, b.on).z * 1.1));
      b.camEnd = { ...b.camStart, z: Math.min(zEnd, zMax) };
    }
    // Establishing motion rule: break up 2+ consecutive empty/descriptive wide beats
    // with Ken Burns choreography (wide -> detail_pan -> close_corner -> reverse_wide)
    if (isEstCandidate && estRun >= 2) {
      const phase = (estRun - 2) % 3; // 0: detail_pan, 1: close_corner, 2: reverse_wide
      const cycle = Math.floor((estRun - 2) / 3);
      const pts = estFocalOf(b, st);
      const bw = b.kit.bw ?? W;
      const dir = (cycle % 2 === 0 ? 1 : -1);
      b.cut = true;
      b.heldFrom = null;
      if (phase === 0) {
        // Detail pan across midground focal point
        const fp = pts.length ? pts[cycle % pts.length] : { x: bw * 0.5, y: 560 };
        const z0 = 1.28, z1 = 1.38;
        const span = Math.min(260, bw * 0.16);
        b.estMode = 'detail_pan';
        b.camStart = { x: clamp(fp.x - dir * span * 0.5, OUT_W / (2 * z0), bw - OUT_W / (2 * z0)), y: clamp(fp.y, OUT_H / (2 * z0), H - OUT_H / (2 * z0)), z: z0 };
        b.camEnd = { x: clamp(fp.x + dir * span * 0.5, OUT_W / (2 * z1), bw - OUT_W / (2 * z1)), y: clamp(fp.y - 24, OUT_H / (2 * z1), H - OUT_H / (2 * z1)), z: z1 };
      } else if (phase === 1) {
        // Close corner crop & slow drift (picks a corner anchor or atmospheric far corner)
        const cornerX = dir > 0 ? bw * 0.78 : bw * 0.22;
        const nearPt = pts.length ? [...pts].sort((a, c) => Math.abs(a.x - cornerX) - Math.abs(c.x - cornerX))[0] : { x: cornerX, y: 610 };
        const z0 = 1.54, z1 = 1.64;
        const tx = nearPt && Math.abs(nearPt.x - cornerX) < bw * 0.35 ? nearPt.x : cornerX;
        const ty = nearPt && Math.abs(nearPt.x - cornerX) < bw * 0.35 ? nearPt.y : 600;
        b.estMode = 'close_corner';
        b.camStart = { x: clamp(tx - dir * 55, OUT_W / (2 * z0), bw - OUT_W / (2 * z0)), y: clamp(ty + 18, OUT_H / (2 * z0), H - OUT_H / (2 * z0)), z: z0 };
        b.camEnd = { x: clamp(tx + dir * 40, OUT_W / (2 * z1), bw - OUT_W / (2 * z1)), y: clamp(ty - 16, OUT_H / (2 * z1), H - OUT_H / (2 * z1)), z: z1 };
      } else {
        // Reverse wide slow pull-out reveal
        const z0 = 1.18, z1 = 1.02;
        const cx0 = bw * (dir > 0 ? 0.56 : 0.44);
        b.estMode = 'reverse_wide';
        b.camStart = { x: clamp(cx0, OUT_W / (2 * z0), bw - OUT_W / (2 * z0)), y: 520, z: z0 };
        b.camEnd = { x: clamp(bw * 0.5, OUT_W / (2 * z1), bw - OUT_W / (2 * z1)), y: 540, z: z1 };
      }
      b.key = `est:${b.estMode}:${estRun}`;
    } else if (isEstCandidate && estRun === 1) {
      b.estMode = 'wide_establish';
      b.camEnd = { ...b.camStart, z: Math.min(1.08, b.camStart.z * 1.07) };
    }
    b.zK = b.camStart.z / frame(b, st, b.shot, b.on).z;
    b.prevBeat = prev;
    if (b.move === 'cam_shake') b.shake = true;
    // Auto sub-beat split: turn multi-action beats (e.g. snatch -> descend) into crisp cinematic camera cuts
    b.subCuts = buildSubCuts(b, D(b), st);
    prev = b;
  });
  function buildSubCuts(b, d, st0) {
    if (b.insert || Array.isArray(b.split) || b.autoSplit === false || b.sc.autoSplit === false || SPraw.autoSplit === false) return null;
    if (d < 2.6 || /^(drone_pan|pan|follow)/.test(String(b.move ?? ''))) return null;
    const TWO_ACTS = new Set(['snatch', 'give', 'hug', 'slap', 'shove', 'grab_shoulder', 'fight', 'console', 'duet']);
    const WIDE_ACTS = new Set(['descend', 'climb_out', 'step_up', 'ascend', 'fall', 'faint', 'lie_down', 'open_door']);
    const MED_ACTS = new Set(['pick', 'put']);
    const evs = [];
    for (const [id, segs] of Object.entries(b.tl ?? {})) {
      for (const sg of segs ?? []) {
        const act = sg.act;
        if (!act || sg.kind === 'set') continue;
        // Skip passive mirror partners when active partner already represents the same exchange
        if (act === 'duet' && (sg.role !== (DUETS.DUETS[sg.duet].order ?? ['a'])[0] || sg.trav || sg.glide || ['cliff_pull', 'boost_wall', 'hug_reunion', 'trip', 'push_clear', 'break_door'].includes(sg.duet))) continue;      // big moves stay in the picture of the beat
        if (act === 'take' || act === 'snatched' || act === 'shaken' || act === 'shoved') continue;
        let shot = null, on = id, focus = null, punchZoom = null, angle = null, yShift = 0, impactShake = false;
        if (TWO_ACTS.has(act)) {
          shot = 'two';
          on = sg.other ? [id, sg.other] : id;
          if (PUNCH_ACTS.has(act)) { focus = 'hands_prop'; punchZoom = 1.45; yShift = -0.04; }
          else if (CLASH_ACTS.has(act)) { focus = 'hands_prop'; punchZoom = 1.28; impactShake = true; }
        } else if (WIDE_ACTS.has(act)) {
          shot = 'wide';
          on = id;
          if (HIGH_ANGLE_ACTS.has(act)) { angle = 'high'; yShift = 0.08; }
          else if (LOW_ANGLE_ACTS.has(act)) { angle = 'low'; yShift = -0.08; }
        } else if (MED_ACTS.has(act)) {
          shot = 'medium';
          on = id;
        }
        if (shot) evs.push({ t0: sg.t0, t1: sg.t1, act, shot, on, focus, punchZoom, angle, yShift, impactShake });
      }
    }
    if (evs.length < 2) return null;
    evs.sort((a, c) => a.t0 - c.t0);
    // Merge overlapping/same-action events into distinct chronological action phases
    const phases = [];
    for (const e of evs) {
      const last = phases[phases.length - 1];
      if (!last) { phases.push({ ...e }); continue; }
      const overlap = Math.min(last.t1, e.t1) - Math.max(last.t0, e.t0);
      const minLen = Math.max(0.01, Math.min(last.t1 - last.t0, e.t1 - e.t0));
      if (overlap / minLen > 0.35 || (e.act === last.act && e.t0 - last.t1 < 0.6)) {
        last.t1 = Math.max(last.t1, e.t1);
      } else phases.push({ ...e });
    }
    if (phases.length < 2) return null;
    // Cap at 3 crisp sub-cuts and ensure every sub-cut lasts >= 1.15s so cuts never flicker
    const kept = phases.slice(0, 3);
    const cuts = [];
    for (let i = 0; i < kept.length; i++) {
      const t0 = i === 0 ? 0 : (kept[i - 1].t1 + kept[i].t0) / 2;
      const t1 = i === kept.length - 1 ? d : (kept[i].t1 + kept[i + 1].t0) / 2;
      if (t1 - t0 < 1.15) return null;
      const midSt = stateAt(b, clamp((t0 + t1) / 2, 0, d - 0.001));
      const f0 = frame(b, midSt, kept[i].shot, kept[i].on);
      const pz = kept[i].punchZoom ? clamp(Math.max(f0.z * kept[i].punchZoom, kept[i].punchZoom), 1.35, 2.35) : f0.z;
      const fy = f0.y + (kept[i].yShift ?? 0) * OUT_H / Math.max(1, pz);
      cuts.push({
        t0: +t0.toFixed(3), t1: +t1.toFixed(3),
        act: kept[i].act, shot: kept[i].shot, on: kept[i].on,
        ...(kept[i].focus ? { focus: kept[i].focus } : {}),
        ...(kept[i].punchZoom ? { punchZoom: kept[i].punchZoom } : {}),
        ...(kept[i].angle ? { angle: kept[i].angle } : {}),
        ...(kept[i].yShift ? { yShift: kept[i].yShift } : {}),
        ...(kept[i].impactShake ? { impactShake: true } : {}),
        camStart: { x: f0.x, y: fy, z: pz },
        camEnd: { x: f0.x, y: fy, z: Math.min(pz * 1.055, pz + 0.1) },
      });
    }
    const sigs = new Set(cuts.map(c => c.shot + '|' + (c.angle ?? '') + '|' + [].concat(c.on).sort().join(',')));
    return sigs.size >= 2 ? cuts : null;
  }
  const handsMidOf = (k, st, ids) => {
    const arr = [].concat(ids ?? []).filter(i => st[i]?.vis);
    if (!arr.length) return null;
    const xs = arr.map(i => st[i].x);
    const ys = arr.map(i => groundY(k, st[i]) - 135 * unitOf(k, i, st[i]));
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: ys.reduce((a, c) => a + c, 0) / ys.length };
  };
  const camAt = (b, lt, st) => {
    const d = D(b);
    const camEase = b.ease ? F.easeBy(b.ease) : eio;
    // Active auto sub-beat camera cut (reverse-action punch-in + low/high angle cuts)
    const sub = b.subCuts?.find(q => lt >= q.t0 && lt < q.t1) ?? (b.subCuts ? b.subCuts[b.subCuts.length - 1] : null);
    if (sub) {
      const sd = Math.max(0.1, sub.t1 - sub.t0), su = camEase(clamp((lt - sub.t0) / sd));
      const f = frame(b, st, sub.shot, sub.on);
      let z = sub.punchZoom ? clamp(Math.max(f.z * sub.punchZoom, sub.punchZoom), 1.35, 2.35) : f.z;
      let cx = f.x, cy = f.y;
      if (sub.focus === 'hands_prop') {
        const hm = handsMidOf(b.kit, st, sub.on);
        if (hm) { cx = hm.x; cy = hm.y - 24; }
      }
      z = z * (1 + 0.05 * su);
      if (sub.angle === 'high') { cy += 0.095 * OUT_H / Math.max(1, z); z *= 1.06; }
      else if (sub.angle === 'low') { cy -= 0.1 * OUT_H / Math.max(1, z); z *= 1.08; }
      else if (sub.yShift) cy += sub.yShift * OUT_H / Math.max(1, z);
      let c = { x: cx, y: cy, z };
      if (sub.angle === 'high') c.tilt = -1.2;
      else if (sub.angle === 'low') c.tilt = 1.2;
      const k = b.kit, hw = OUT_W / 2, hh = OUT_H / 2;
      c.z = Math.max(1, c.z);
      c.x = clamp(c.x, hw / c.z, Math.max(hw / c.z, k.bw - hw / c.z));
      if (!VERT || c.z >= OUT_H / H) c.y = clamp(c.y, hh / c.z, H - hh / c.z);
      if ((b.shake || sub.impactShake) && (lt - sub.t0) < 0.55) c.z *= 1 + Math.sin(((lt - sub.t0) / 0.55) * Math.PI) * 0.055 * Math.exp(-2.2 * (lt - sub.t0));
      return c;
    }
    // Establishing Ken Burns pan/crop beats bypass actor follow-lock
    if (b.estMode && b.estMode !== 'wide_establish') {
      const u = camEase(clamp(lt / Math.max(0.5, d)));
      const k = b.kit, hw = OUT_W / 2, hh = OUT_H / 2;
      let c = {
        x: b.camStart.x + (b.camEnd.x - b.camStart.x) * u,
        y: b.camStart.y + (b.camEnd.y - b.camStart.y) * u,
        z: Math.max(1, b.camStart.z + (b.camEnd.z - b.camStart.z) * u),
      };
      c.x = clamp(c.x, hw / c.z, Math.max(hw / c.z, k.bw - hw / c.z));
      if (!VERT || c.z >= OUT_H / H) c.y = clamp(c.y, hh / c.z, H - hh / c.z);
      return c;
    }
    let target = b.camStart;
    const follow = Object.keys(st).filter(i => (b.tl[i] ?? []).length && ([].concat(b.on ?? []).includes(i) || !b.on));
    if ((follow.length && !String(b.move).startsWith('drone_pan')) || b.move === 'follow') {
      let f = frame(b, st, b.shot, b.on);
      if (['medium', 'close', 'extreme', 'ots'].includes(b.shot)) {
        const l = [-0.36, -0.27, -0.18, -0.09, 0, 0.09, 0.18, 0.27, 0.36].map((o, i) => [frame(b, stateAt(b, clamp(lt + o, 0, d - 0.001)), b.shot, b.on), 5 - Math.abs(i - 4)]), avg = (q) => l.reduce((a, [c, w]) => a + c[q] * w, 0) / 25;
        f = { x: avg('x'), y: avg('y'), z: avg('z') };
      }
      target = { ...f, z: f.z * b.zK };
    }
    const u = camEase(lt / Math.max(1, d));
    let c = {
      x: target.x + (b.camEnd.x - b.camStart.x) * u,
      y: target.y + (b.camEnd.y - b.camStart.y) * u,
      z: target.z + (b.camEnd.z - b.camStart.z) * u,
    };
    if (b.punchZoom && b.focus === 'hands_prop') {
      const hm = handsMidOf(b.kit, st, b.on);
      const zP = clamp(Math.max(c.z * b.punchZoom, b.punchZoom), 1.35, 2.35);
      c.z = zP;
      if (hm) { c.x = hm.x; c.y = hm.y - 24; }
    }
    if (b.heldFrom && b.heldFrom.kit === b.kit && lt < 0.8) { // same framing as the beat before: glide on from where its camera stopped
      const h = b.heldFrom, l = h.camLast ?? (h.camLast = camAt(h, D(h), stateAt(h, D(h) - 0.001), true)), v = sm(lt / 0.8);
      c = { x: l.x + (c.x - l.x) * v, y: l.y + (c.y - l.y) * v, z: l.z + (c.z - l.z) * v };
    }
    if ((b.shake || b.emotion === 'shocked' || b.bubbleStyle === 'shout') && lt < 0.55) {
      c.z *= 1 + Math.sin((lt / 0.55) * Math.PI) * 0.055 * Math.exp(-2.2 * lt);
    }
    if (b.tilt !== undefined) c.tilt = b.tilt;
    else if (b.angle === 'dutch') c.tilt = (b.si % 2 ? -1 : 1) * 2.8;
    if (b.panFrom) { const up = camEase(lt / Math.min(1.6, d * 0.6)); c = { x: b.panFrom.x + (c.x - b.panFrom.x) * up, y: b.panFrom.y + (c.y - b.panFrom.y) * up, z: b.panFrom.z + (c.z - b.panFrom.z) * up }; }
    if (b.angle === 'low' || b.angle === 'high') { // low angle: the camera looks up, the person towers over the frame; high angle: it looks down and the person is smaller
      const dir = b.angle === 'low' ? -1 : 1;
      c.y += dir * 0.1 * OUT_H / Math.max(1, c.z); c.z *= b.angle === 'low' ? 1.06 : 0.95;
    }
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
    neutral: [[[8, 4], [14, 24]], [[10, 18], [14, 26]]], happy: [[[14, 28], [14, 28]], [[8, 4], [18, 36]]], excited: [[[20, 42], [20, 42]], [[14, 30], [14, 30]]],
    angry: [[[8, 4], [24, 44]], [[18, -28], [18, -28]]], sad: [[[8, 4], [14, -36]], [[10, 10], [12, 16]]], crying: [[[8, 4], [16, -42]]], worried: [[[12, -26], [12, -26]], [[8, 4], [14, -34]]],
    surprised: [[[18, 36], [18, 36]]], confused: [[[16, 32], [16, 32]], [[8, 4], [14, -44]]], determined: [[[8, 4], [18, -32]], [[8, 4], [22, 38]]], love: [[[14, -36], [14, -36]]], shy: [[[12, -28], [12, -28]]],
  };
  TALK.laughing = TALK.happy; TALK.shocked = TALK.surprised; TALK.scared = TALK.worried; TALK.annoyed = TALK.angry; TALK.relieved = TALK.happy; TALK.talking = TALK.neutral; TALK.smug = TALK.determined; TALK.wink = TALK.determined; TALK.sick = TALK.sad;
  // -------- expressions in time: what the face shows at any moment, and what it is changing from
  const faceList = (v) => String(v).split('>').map((x, i) => { const [e, at] = x.split('@'); return { e: e === 'cry' ? 'crying' : e === 'smile' ? 'happy' : e, at: at === undefined ? (i ? 0.5 : 0) : +at }; });
  function exprTrack(b, id) {
    b._ex = b._ex ?? {}; if (b._ex[id]) return b._ex[id];
    const d = D(b), isSp = id === b.speaker, pb = !b.newScene && b.prevBeat?.s1[id]?.vis ? b.prevBeat : null, prevT = pb ? exprTrack(pb, id) : null, from = prevT ? prevT[prevT.length - 1].e : null;
    let base = b.face?.[id] ?? b.anim.find(x => x.id === id && EXPRS.includes(x.type === 'cry' ? 'crying' : x.type === 'smile' ? 'happy' : x.type))?.type;
    const explicit = !!base, heard = explicit || isSp ? [] : heardBy(b, id); if (!base) base = isSp ? (b.emotion ?? 'neutral') : (b.sc.mood === 'sad' && !b.emotion ? 'sad' : REACT[b.emotion ?? 'neutral'] ?? 'neutral');
    const late = isSp || !b.speaker || !pb ? 0 : Math.min(d * 0.25, 0.28 + 0.25 * hash(b.si * 7 + b.bi + id.length)), ls = faceList(base).map((x) => ({ t: x.at ? (x.at <= 1 ? x.at * d : x.at) : explicit ? 0 : late, e: x.e }));
    for (const x of b.anim) if (x.id === id) {
      if (x.type === 'expr') ls.push({ t: x.at, e: x.expr });
      if (x.type === 'react' && ['startle', 'gasp', 'recoil', 'slapped'].includes(x.kind)) { const t = x.at ?? x.t0 ?? 0, rest = ls[ls.length - 1].e; ls.push({ t, e: x.kind === 'slapped' ? 'sad' : x.kind === 'gasp' ? 'shocked' : 'surprised' }); if (x.kind !== 'slapped') ls.push({ t: t + (x.kind === 'gasp' ? 1.9 : 1.2), e: rest }); }
    }
    for (const h of heard) if (h.face) for (const [dt, e] of h.face) if (h.t + dt < d - 0.15) ls.push({ t: h.t + dt, e });       // the face changes when the word is understood
    ls.sort((p, q) => p.t - q.t); if (from && ls[0].t > 0) ls.unshift({ t: -9, e: from }); ls.from = from;
    return b._ex[id] = ls;
  }
  function exprAt(b, id, lt) {
    const l = exprTrack(b, id); let i = 0; while (i + 1 < l.length && l[i + 1].t <= lt) i++;
    const prevE = i ? l[i - 1].e : l[0].t >= 0 ? l.from : null, w = prevE && prevE !== l[i].e ? sm((lt - l[i].t) / 0.3) : 1;
    return { expr: l[i].e, from: w < 1 ? prevE : null, w };
  }
  /** how an expression carries head and body */
  function moodOf(expr, c, lt, look) {
    const m = { lookY: 0, lidAdd: 0, headTilt: 0, headDx: 0, headDy: 0, lean: 0, sq: 0 };
    if (expr === 'sad' || expr === 'crying') { m.lookY = 0.52; m.lidAdd = 0.16; m.headDy = 2.4; }
    if (expr === 'shy') { m.headTilt = -4.2; m.lookY = 0.35; }
    if (expr === 'smug') m.headTilt = 3.5;
    if (expr === 'worried' || expr === 'confused') m.headTilt = (look || 1) * 2.2;
    if (expr === 'laughing') { m.headDy = -Math.abs(Math.sin(c.T * 8)) * 0.8; m.sq = Math.sin(c.T * 8) * 0.004; }
    if (expr === 'crying') { m.headDx = Math.sin(c.T * 2.0) * 0.45; m.headTilt = Math.sin(c.T * 1.1) * 0.9; m.headDy = 2.6 + Math.sin(c.T * 1.6) * 0.5; }
    if (expr === 'sleepy') { m.headTilt = Math.sin(c.T * 1.1) * 3.5; m.headDy = Math.max(0, Math.sin(c.T * 1.1)) * 2.2; }
    if (expr === 'angry') m.lean = (look || 1) * 3.0;
    if (expr === 'excited') { m.headDy = -Math.abs(Math.sin(c.T * 5.2)) * 0.85; m.sq = Math.sin(c.T * 6.0) * 0.004; }
    if (expr === 'shocked' || expr === 'scared') { m.headDx = -2.2 * (look || 1); m.headDy = -1.2; m.lean = -1.8 * (look || 1); }
    if (expr === 'possessed') { m.headTilt = (look || 1) * 6; m.lookY = -0.35; }
    return m;
  }
  const nums = (p, q, w) => p + (q - p) * w;
  const toPose = (ov, key, z, w) => { const a = angOf(ov[key]), t = angOf(z); ov[key] = [nums(a[0], t[0], w), nums(a[1], t[1], w)]; };
  /** one short reaction, q seconds after it starts */
  function react(kind, q, ov, dir, T, amt = 1) {
    const jolt = sm(q / 0.1) * Math.exp(-2.4 * Math.max(0, q - 0.1)), hold = (d, a = 0.3, z = 0.45) => sm(q / a) * sm((d - q) / z), add = (k, v) => { ov[k] = (ov[k] ?? 0) + v * amt; };
    if (kind === 'startle') { add('headDy', -7 * jolt); add('lean', -dir * 6 * jolt); add('headDx', -dir * 4 * jolt); ov.sqY = 1 + 0.05 * jolt; ov.sqX = 1 - 0.04 * jolt; for (const p of ['poseL', 'poseR']) toPose(ov, p, [30, 112], jolt); if (jolt > 0.4) { ov.handL = ov.handR = 'open_palm'; } ov.noBlink = true; }
    if (kind === 'recoil') { add('headDy', -4 * jolt); add('headTilt', -dir * 8 * jolt); }
    if (kind === 'flinch') { const w = hold(0.95, 0.12); add('lidAdd', 0.75 * hold(0.55, 0.08, 0.2)); add('headTilt', -dir * 6 * w); add('lean', -dir * 4.5 * w); add('headDy', 3 * w); if (amt >= 1) toPose(ov, dir > 0 ? 'poseR' : 'poseL', [34, -128], w); }
    if (kind === 'eyes_down') { const w = hold(2.8); add('lookY', 0.9 * w); add('lidAdd', 0.26 * w); add('headDy', 5 * w); add('headTilt', dir * 3 * w); }
    if (kind === 'look_away') { const w = hold(2.1) * amt; ov.look = nums(ov.look ?? 0, -dir * 0.9, w); if (ov.faceTurn !== undefined) ov.faceTurn = nums(ov.faceTurn, -dir * 0.5, w); add('headTilt', -dir * 2 * hold(2.1)); }
    if (kind === 'lean_in') { const w = hold(2.4); add('lean', dir * 5 * w); add('headDx', dir * 4 * w); add('headDy', 2 * w); }
    if (kind === 'gasp') { const w = hold(1.9, 0.16); add('headDy', -5 * jolt); add('lean', -dir * 4 * w); toPose(ov, 'poseR', [33, -146], w); if (w > 0.4) ov.handR = 'flat'; ov.noBlink = true; }
    if (kind === 'slapped') { const w = hold(1.8, 0.1); add('headTilt', -dir * 15 * w); add('headDx', -dir * 5 * jolt); add('lidAdd', 0.5 * jolt); add('lookY', 0.6 * w); toPose(ov, 'poseR', [30, -150], w * sm((q - 0.4) / 0.3)); }
    if (kind === 'sigh') { const up = hold(0.8, 0.5, 0.4), dn = sm((q - 0.7) / 0.5) * sm((2.4 - q) / 0.6); ov.sqY = 1 + 0.03 * up - 0.02 * dn; add('headDy', -3 * up + 6 * dn); add('lidAdd', 0.35 * dn); }
    if (kind === 'nod') add('headDy', 5 * Math.sin(Math.PI * clamp(q / 0.36)) + 3.2 * Math.sin(Math.PI * clamp((q - 0.42) / 0.34)));
    if (kind === 'tilt') { const w = hold(1.7); add('headTilt', dir * 6 * w); add('headDx', dir * 2 * w); }
    if (kind === 'perk') { const w = hold(1.5, 0.16); add('headDy', -4.5 * w); add('lean', dir * 3 * w); }
    if (kind === 'freeze') { ov.noBlink = true; ov.sqX = 1; ov.sqY = 1; }
  }
  /** what each topic does to the person it is said to: [face changes after s], body, and what the others in the room do */
  const HEARD = {
    death: { face: [[0, 'shocked'], [1.5, 'sad']], do: [['gasp', 0, 1], ['eyes_down', 2, 0.9]], others: { face: [[0, 'sad']], do: [['eyes_down', 0, 0.8]] } },
    bad: { face: [[0, 'surprised'], [0.9, 'worried']], do: [['lean_in', 0, 1]], others: { face: [[0, 'worried']], do: [] } },
    insult: { face: [[0, 'sad']], do: [['flinch', 0, 0.8], ['eyes_down', 0.9, 1]], others: null },
    threat: { face: [[0, 'scared']], do: [['recoil', 0, 1], ['flinch', 0.05, 0.6]], others: { face: [[0, 'worried']], do: [] } },
    sorry: { face: [[0.3, 'relieved']], do: [['tilt', 0.1, 0.8]], others: null },
    good: { face: [[0, 'excited'], [1.6, 'happy']], do: [['perk', 0, 1]], others: { face: [[0, 'happy']], do: [['perk', 0, 0.6]] } },
    thanks: { face: [[0, 'happy']], do: [['nod', 0.1, 0.9]], others: null },
    praise: { face: [[0, 'shy']], do: [['eyes_down', 0.15, 0.45]], others: { face: [[0, 'happy']], do: [] } },
    love: { face: [[0, 'shy']], do: [['tilt', 0, 0.9]], others: null },
    comfort: { face: [[0.3, 'relieved']], do: [['nod', 0.3, 0.8]], others: null },
    parting: { face: [[0, 'sad']], do: [['eyes_down', 0.1, 0.9]], others: { face: [[0, 'sad']], do: [] } },
    need: { face: [[0, 'worried']], do: [['lean_in', 0, 1]], others: { face: [[0, 'worried']], do: [] } },
    money: { face: [[0, 'surprised'], [1.3, 'neutral']], do: [['perk', 0, 0.8]], others: null },
    refuse: { face: [[0, 'worried']], do: [['eyes_down', 0.2, 0.6]], others: null },
    listen: { do: [['perk', 0, 1]], others: null },
    question: { do: [['tilt', 0, 0.8]], others: null },
  };
  const beatWords = (b) => { // the words of the line with the video time at which they are said
    const idx = voice ? b.sent : [b.sentIdx, b.sentIdx]; if (!b.speaker || !idx || idx[0] === undefined) return [];
    const spk = spkOf(b.speaker, b), a0 = P.SENTS[idx[0]]?.s, a1 = P.SENTS[idx[1]]?.e;
    return P.WORDS.filter((w) => w.spk === spk && w.s >= a0 - 0.01 && w.s < a1).map((w) => ({ t: w.t, T: P.A(w.s) + Math.min(0.3, w.e - w.s) }));
  };
  const cuesIn = (b) => b._cues ?? (b._cues = (() => { const ws = beatWords(b); return TOPICS.cues(ws.map((w) => w.t), b.emotion).map((q) => ({ kind: q.kind, t: ws[q.i].T - b.T0 })); })());
  /** who the line is said to: the person an action points at, a name that is spoken, for an insult the one who was insulted before, else the listener */
  function toldTo(b, kind) {
    const here = (i) => i && i !== b.speaker && b.s1[i]?.vis && !chars[i].__animal;
    for (const x of [].concat(b.do ?? [])) { const m = /^[a-z_]+:([^:>]+)>([^:@]+)/.exec(x); if (m && m[1] === b.speaker && here(m[2])) return m[2]; }
    const line = beatWords(b).map((w) => w.t).join(' ').normalize('NFC');
    for (const i of Object.keys(b.s1)) { const n = String(SPraw.characters.find((q) => q.id === i)?.name ?? '').normalize('NFC'); if (n.length > 2 && here(i) && line.includes(n)) return i; }
    if (kind === 'insult') for (let q = b.prevBeat; q && q.si === b.si; q = q.prevBeat) if (q.speaker && cuesIn(q).some((z) => z.kind === 'insult')) { const v = toldTo(q, 'insult'); if (here(v)) return v; }
    return b.listener;
  }
  /** what this listener understands in this beat: [{ kind, t, face, do }], never two within 1.6 s unless the second matters more */
  function heardBy(b, id) {
    b._heard = b._heard ?? {}; if (b._heard[id]) return b._heard[id];
    const out = [], off = SPraw.reactions === false || b.reactions === false;
    if (!off && b.speaker && b.speaker !== id && b.s1[b.speaker]?.vis && !chars[id].__animal) for (const q of cuesIn(b)) {
      const me = toldTo(b, q.kind) === id, r = me ? HEARD[q.kind] : HEARD[q.kind]?.others; if (!r) continue;
      const x = { kind: q.kind, t: q.t + (me ? 0.12 : 0.4) + 0.12 * hash(id.length * 3 + id.charCodeAt(0)), face: r.face, do: r.do }, l = out[out.length - 1];
      if (l && x.t - l.t < 1.6) { if (TOPICS.RANK[x.kind] < (TOPICS.RANK[l.kind] ?? 99)) out[out.length - 1] = x; } else out.push(x);
    }
    return b._heard[id] = out;
  }
  /** what a listener does by himself in the middle of a longer line: small, rare, never at the same time for two people */
  function listen(b, id, s, ov, lt, dir) {
    const d = D(b), em = b.emotion ?? 'neutral', h = hash(b.si * 17 + b.bi * 5 + id.length * 3 + id.charCodeAt(0)), h2 = hash(h * 77);
    const go = (kind, at, amt) => { if (lt >= at) react(kind, lt - at, ov, dir, 0, amt); };
    const heard = heardBy(b, id); for (const x of heard) for (const [kind, dt, amt] of x.do) go(kind, x.t + dt, amt);
    if (heard.some((x) => x.kind !== 'question' && x.kind !== 'listen') || d < 1.8) return;                // otherwise he answers to the tone of the line
    if (em === 'angry' || b.bubbleStyle === 'shout') { if (h < 0.75) go('flinch', 0.22 + h2 * 0.2, 0.6); if (d > 3 && h2 > 0.35) go('eyes_down', d * 0.48, 0.9); }
    else if (['sad', 'crying', 'worried', 'sick'].includes(em)) { if (d > 2.6 && h < 0.7) go('eyes_down', d * (0.3 + h2 * 0.2), 0.8); }
    else if (['shocked', 'surprised', 'scared', 'excited'].includes(em)) go('lean_in', 0.4 + h2 * 0.5, 0.9);
    else if (d > 3 && h < 0.4) go('look_away', d * (0.3 + 0.2 * h2), 0.5); else if (d > 2.4 && h < 0.75) go('lean_in', d * (0.25 + 0.25 * h2), 0.7);
  }
  // -------- cloth and hair: a damped spring that answers to where the body has been in the last second
  const SPRING = [...Array(15)].map((_, i) => { const t = (i + 0.5) * 0.075, z = 0.36, w0 = 8, wd = w0 * Math.sqrt(1 - z * z); return (w0 * w0 / wd) * Math.exp(-z * w0 * t) * Math.sin(wd * t) * 0.075; });
  function dragOf(b, id, lt) {
    const at = (t) => { let q = b, u = t; while (u < 0 && q && !q.newScene) { q = q.prevBeat; if (q) u += D(q); } if (!q || u < 0 || !q.s0[id]) return null; const s = M.sample(q.s0[id], q.tl[id] ?? [], u); return s.vis ? { x: s.x + (s.hx ?? 0) * 0.5 * unitOf(q.kit, id, s), u: unitOf(q.kit, id, s) } : null; };
    let sum = 0, a = at(lt); for (let i = 0; i < SPRING.length && a; i++) { const z = at(lt - (i + 1) * 0.075); if (!z) break; sum += SPRING[i] * clamp((a.x - z.x) / 0.075 / a.u / 227, -2.2, 2.2); a = z; }
    return clamp(sum, -1.7, 1.7);
  }
  /** where a speaker leans on a word: the start of a phrase, the end of a clause or question, long words. [{te, k}] k = 0..1 how hard */
  const EMPH = {};
  const emphasis = (spk) => EMPH[spk] ?? (EMPH[spk] = (() => {
    const ws = P.WORDS.filter((w) => w.spk === spk), raw = [];
    ws.forEach((w, i) => {
      const t = String(w.t ?? ''), prev = ws[i - 1], next = ws[i + 1], gapBefore = prev ? w.s - prev.e : 1, gapAfter = next ? next.s - w.e : 1;
      let k = 0;
      if (gapBefore >= 0.28) k = Math.max(k, 0.65);                                    // a new phrase begins
      if (/[,।?!;:…]$/.test(t) || gapAfter >= 0.28) k = Math.max(k, /[?!]$/.test(t) ? 0.95 : 0.8);   // the end of a clause carries the weight
      if ([...t].length >= 6) k = Math.max(k, 0.5);
      if (k) raw.push({ te: P.A(w.s) + Math.min(0.14, (w.e - w.s) * 0.3), k });
    });
    const out = [];                                                                   // never two strokes closer than 0.5 s: the stronger one stays
    for (const x of raw) { const l = out[out.length - 1]; if (l && x.te - l.te < 0.5) { if (x.k > l.k) out[out.length - 1] = x; } else out.push(x); }
    return out;
  })());
  /** the stroke that is active at VIDEO time ta (the sound stands still in a pause, the hands do not): { x, e } e = 0..1 how far the hand has come (rises before the word, falls after it) */
  function strokeAt(spk, ta, from = -Infinity, until = Infinity) {
    let best = null;
    for (const x of emphasis(spk)) {
      if (x.te < from || x.te > until || x.te - ta > 0.2 || ta - x.te > 0.7) continue;
      const rise = sm((ta - (x.te - 0.2)) / 0.2), fall = sm((x.te + 0.7 - ta) / 0.55), over = 1 + 0.14 * Math.sin(Math.PI * clamp((ta - x.te + 0.1) / 0.3));
      const e = rise * fall * x.k * (ta > x.te ? over : 1);
      if (!best || e > best.e) best = { x, e };
    }
    return best;
  }
  /** times where a speaker finishes a phrase: people blink there (the listener a moment later) */
  const STOPS = {};
  const stopsOf = (spk) => STOPS[spk] ?? (STOPS[spk] = P.WORDS.filter((w) => w.spk === spk).flatMap((w, i, ws) => /[,।?!;:…]$/.test(String(w.t ?? '')) || !ws[i + 1] || ws[i + 1].s - w.e >= 0.28 ? [P.A(Math.max(w.s, w.e - 0.002))] : []));
  const blinksAt = (spk, ta, delay) => stopsOf(spk).some((t) => ta - t - delay >= 0.04 && ta - t - delay <= 0.17);
  const flipOf = (id) => hash(id.length * 13 + id.charCodeAt(0)) > 0.5 ? 1 : -1;
  function talkGesture(b, id, s, c, ov, expr, on) {
    if (!on || b.gesture === false || SPraw.gestures === false || s.walking || s.seg || !['stand', 'sit', 'floor'].includes(s.post) || s.view === 'back') return;
    const idx = voice ? b.sent : [b.sentIdx, b.sentIdx]; if (!idx || idx[0] === undefined) return;
    if (!P.SENTS[idx[0]] || !P.SENTS[idx[1]]) return;
    const a0 = P.A(P.SENTS[idx[0]].s), a1 = P.A(P.SENTS[idx[1]].e - 0.002); if (c.T < a0 - 0.2 || c.T > a1 + 0.7) return;
    const spk = spkOf(id, b), st0 = strokeAt(spk, c.T, a0 - 0.1, a1); if (!st0) return;       // the hands move on the stressed words, and rest between them
    const calmer = ['sad', 'crying', 'shy'].includes(expr) ? 0.7 : ['angry', 'excited'].includes(expr) ? 1.15 : 1;
    const n = Math.round(st0.x.te * 10), set = TALK[expr] ?? TALK.neutral, h = hash(b.si * 31 + b.bi * 7 + n * 3 + id.length), [p, q] = set[Math.floor(h * set.length)], flip = hash(h * 91 + n) > 0.5;
    const prof = chars[id]?.bodyProfile ?? BODY_PROFILES.default;
    const isPoss = !!(b.possessed && [].concat(b.possessed).includes(id));
    const effProf = isPoss ? BODY_PROFILES.possessed : prof;
    const isCalmMood = ['sad', 'crying', 'cry', 'sick', 'shy', 'sleepy'].includes(expr) || ['low', 'still'].includes(b.talk) || ['sad', 'memory', 'sparse'].includes(b.sc.mood);
    const w = clamp(st0.e * calmer * (effProf.gestureScale ?? 1) * (isCalmMood ? 0.42 : 1), 0, isCalmMood ? 0.36 : 0.85);
    const go = (z) => [8 + (z[0] - 8) * w, 4 + (z[1] - 4) * w];
    if (ov.poseL === undefined) ov.poseL = go(flip ? q : p);
    if (ov.poseR === undefined) ov.poseR = go(flip ? p : q);
    const shape = (z) => Math.abs(z[1]) < 24 || w < 0.45 ? undefined : ['angry', 'determined', 'annoyed'].includes(expr) ? (z[1] > 0 ? 'pointing' : 'fist') : (v => v < 0.2 ? 'pinch' : v < 0.34 ? 'count1' : 'open_palm')(hash(h * 53 + id.length));   // explaining: mostly an open palm, sometimes a pinch or one finger
    ov.handL = ov.handL ?? shape(flip ? q : p); ov.handR = ov.handR ?? shape(flip ? p : q);
  }
  /** Single source of truth for world-space prop transfer (give/take and snatch/snatched).
   *  Returns exact prop world center (px, py), scale, rotation, and locked world grip points for giver & receiver. */
  function transferGeom(k, idG, sG, idR, sR, u1, isSnatch, propName, T) {
    const uG = unitOf(k, idG, sG), uR = unitOf(k, idR, sR);
    const gG = groundY(k, sG), gR = groundY(k, sR);
    const sh = (z, uu, gg) => gg - (171 - (M.RIG[M.POST[z.post]]?.drop ?? 0)) * uu * 0.72;
    const meetX = (sG.x * uR + sR.x * uG) / (uG + uR);
    const meetY = (sh(sG, uG, gG) + sh(sR, uR, gR)) / 2;
    const dir = Math.sign(sR.x - sG.x) || 1;
    const uAvg = (uG + uR) / 2;
    const lk = gripOf(propName);
    const carryG = [sG.x + dir * 24 * uG, gG - 114 * uG];
    const carryR = [sR.x - dir * 24 * uR, gR - 114 * uR];
    // Phase 1 (0..0.28): moves from holder to handoff/tug point; Phase 2 (0.28..0.62): both hands locked on prop; Phase 3 (0.62..1): carried by receiver
    let px, py, rotDeg = 0;
    if (u1 < 0.28) {
      const p = sm(u1 / 0.28);
      px = nums(carryG[0], meetX, p); py = nums(carryG[1], meetY, p);
      rotDeg = (isSnatch ? -6 : 4) * p;
    } else if (u1 < 0.62) {
      const p = (u1 - 0.28) / 0.34;
      const tug = isSnatch ? Math.sin(p * Math.PI * 3) * 4 * uAvg + p * dir * 16 * uAvg : 0;
      px = meetX + tug; py = meetY;
      rotDeg = isSnatch ? (-6 + p * 22 * dir + Math.sin(T * 28) * 2.5) : nums(4, -4, p);
    } else {
      const p = sm((u1 - 0.62) / 0.38);
      const startX = isSnatch ? meetX + dir * 16 * uAvg : meetX;
      px = nums(startX, carryR[0], p); py = nums(meetY, carryR[1], p);
      rotDeg = isSnatch ? nums(16 * dir, 0, p) : nums(-4, 0, p);
    }
    const rad = rotDeg * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
    const gPt = (dx, dy) => [px + (dx * cs - dy * sn) * uAvg, py + (dx * sn + dy * cs) * uAvg];
    let giverHand, recvHand;
    if (lk.mode === 'shaft' && lk.g2) {
      // Shaft prop (spade/kodal): giver holds lower handle, receiver grabs higher handle & pulls away
      giverHand = gPt(lk.g2[0], lk.g2[1]);
      recvHand = gPt(lk.g1[0], lk.g1[1]);
    } else if (lk.twoHand && lk.g2) {
      giverHand = gPt(lk.g1[0] * 0.5 * dir, lk.g1[1]);
      recvHand = gPt(lk.g2[0] * 0.5 * dir, lk.g2[1]);
    } else {
      giverHand = [px - dir * 5 * uAvg, py];
      recvHand = [px + dir * 5 * uAvg, py];
    }
    return { px, py, u: uAvg, rotDeg, dir, lk, giverHand, recvHand, u1 };
  }
  /** Locks BOTH hands of a character onto a prop's exact grip points in figure space (front or side view). */
  function lockTwoHandProp(ov, propName, s, cx, cy, angleDeg = 0) {
    const lk = gripOf(propName);
    if (!lk.twoHand || !lk.g2) return false;
    const gMidX = (lk.g1[0] + lk.g2[0]) / 2, gMidY = (lk.g1[1] + lk.g2[1]) / 2;
    const rad = angleDeg * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
    const toFig = (gx, gy) => {
      const dx = gx - gMidX, dy = gy - gMidY;
      return [cx + (dx * cs - dy * sn), cy + (dx * sn + dy * cs)];
    };
    const p1 = toFig(lk.g1[0], lk.g1[1]);
    const p2 = toFig(lk.g2[0], lk.g2[1]);
    if (s.view === 'side') {
      const sd = s.dir || 1;
      ov.handToF = [p1[0] * sd, p1[1], 1, -1];
      ov.handToN = [p2[0] * sd, p2[1], 1, -1];
    } else {
      // In front view, bend = +1 bends BOTH elbows OUTWARD from the torso (natural anatomy, zero X-crossing across chest!)
      ov.handToL = [p1[0], p1[1], 1, 1];
      ov.handToR = [p2[0], p2[1], 1, 1];
    }
    ov.handL = ov.handR = 'grip';
    ov.propHand = 'C';
    ov.propLock = lk;
    ov.propAngle = angleDeg;
    return true;
  }
  /** where everybody of a duet is, for the hands and the shared things (duets.js) */
  function duetEnv(b, st, sg, lt) {
    const k = b.kit, pe = {}; for (const [r, i] of Object.entries(sg.w0.ids)) { const s = st[i]; pe[r] = { x: s.x, y: groundY(k, s), u: unitOf(k, i, s), dir: s.dir || 1, rig: s.view === 'side' ? s.rig : { ...M.RIG.stand } }; }
    const sp = DUETS.DUETS[sg.duet], t = lt - sg.t0, T = sg.t1 - sg.t0, env = { pe, x0: sg.w0.x0, y0: pe.a.y, u: sg.unit, fwd: sg.fwd, glide: sg.glide ? sg.glide * M.travel(clamp(t, 0, T), T) : 0 };
    DUETS.propsAt(sp, env, t, T, sg.base); return { sp, env, t, T };
  }
  function duetArms(b, id, st, s, lt, ov) {
    const sg = s.seg, { sp, env, t, T } = duetEnv(b, st, sg, lt), p = env.pe[sg.role], hs = sp.hand?.[sg.role];
    delete ov.propSvg; delete ov.propLock; delete ov.propHand; delete ov.handToL; delete ov.handToR; ov.poseL = ov.poseR = 'down'; ov.handToN = ov.handToF = undefined;
    ov.touch = [];
    if (s.duetFace) { const q = s.duetFace; ov.headTilt = (ov.headTilt ?? 0) + (q.tilt ?? 0) * sg.fwd; ov.headDx = (ov.headDx ?? 0) + (q.hx ?? 0) * sg.fwd; ov.headDy = (ov.headDy ?? 0) + (q.hy ?? 0); ov.lean = (ov.lean ?? 0) + (q.lean ?? 0) * sg.fwd; ov.lidAdd = (ov.lidAdd ?? 0) + Math.abs(q.tilt ?? 0) * 0.02; }
    for (const f of ['N', 'F']) {
      const h = DUETS.hand(sp, sg.role, f, env, t, T, sg.base); if (!h) continue;
      if (s.view !== 'side') { const x = (h[0] - p.x) / p.u, key = x >= 0 ? 'handToR' : 'handToL'; if (!ov[key]) ov[key] = [x, (h[1] - p.y) / p.u, h[2], sg.front ? -1 : 1]; continue; }      // the arm on that side, never across the chest
      ov['handTo' + f] = [(h[0] - p.x) / p.u, (h[1] - p.y) / p.u, h[2], h[3]];
      const on = h[4], grip = on && typeof on[0] === 'string' && on[0][0] === 'p', shape = hs?.[f === 'N' ? 0 : 1] ?? (grip ? 'grip' : on && typeof on[0] === 'string' ? (on[0] === 'm' ? 'grip' : 'flat') : null);
      if (shape && h[2] > 0.35) ov[(f === 'N') === (s.dir > 0) ? 'handR' : 'handL'] = shape;
      if (grip && h[2] > 0.97) ov.touch.push({ x: h[0], y: h[1], rot: env.props[+on[0].slice(1) + (env.shift ?? 0)].rot * p.dir, f });
    }
    ov.rigArms = true;
  }
  /** the shared things and effects of the duets of this moment: half = 'back' | 'front' */
  function duetThings(b, st, sg, lt, T, half) {
    const { sp, env, t, T: L0 } = duetEnv(b, st, sg, lt), o = { duet: sg.duet, prop: sg.prop, arg: sg.arg, T, t, u: clamp(t / L0), dur: L0, base: sg.base };
    let s = env.props.filter(p => (p.sp.layer === 'back' || p.tau < (p.sp.behind ?? -1)) === (half === 'back')).map(p => DUETS.drawProp(p, env, o)).join('');
    if (half === 'front') {
      for (const [r, i] of Object.entries(sg.w0.ids)) if (st[i].vis && st[i].view === 'side') { const ov = {}; duetArms(b, i, st, st[i], lt, ov); for (const h of ov.touch) if (h.f === 'N') s += g([-3, 0, 3].map(y => ell(0, y, 4.4, 1.9, chars[i].skin ?? L.C.skin, { sw: 1.2 })).join(''), `translate(${h.x.toFixed(1)} ${h.y.toFixed(1)}) scale(${env.pe[r].u.toFixed(3)}) rotate(${h.rot.toFixed(1)})`); }      // fingers close over what is held
      s += DUETS.drawFx(sp, env, o);
    }
    return s;
  }
  /** hands that must meet something in the world: another hand, a box, a door handle, a friend's back */
  function armsToTargets(b, id, st, s, lt, ov, T = 0) {
    const k = b.kit, u = unitOf(k, id, s), gy = groundY(k, s), sg = s.seg;
    const at = (wx, wy, w = 1, bend) => [(wx - s.x) / u, (wy - gy) / u, w, bend];
    if (sg?.act === 'give' || sg?.act === 'take') {
      const o2 = st[sg.other];
      if (o2) {
        const isGiver = sg.act === 'give', idG = isGiver ? id : sg.other, idR = isGiver ? sg.other : id;
        const sG = isGiver ? s : o2, sR = isGiver ? o2 : s, u1 = s.hold ?? 0;
        const tr = transferGeom(k, idG, sG, idR, sR, u1, false, sg.prop?.name ?? 'money', T);
        const w = isGiver ? sm((u1 - 0.04) / 0.2) * (1 - sm((u1 - 0.64) / 0.24)) : sm((u1 - 0.14) / 0.2) * (1 - sm((u1 - 0.86) / 0.14));
        const tgt = isGiver ? tr.giverHand : tr.recvHand;
        ov.handToN = at(tgt[0], tgt[1], w);
        if (tr.lk.twoHand) ov.handToF = at(tgt[0] - (isGiver ? 1 : -1) * tr.dir * 8 * u, tgt[1] + 10 * u, w * 0.88);
        ov.propSvg = undefined; ov.propLock = undefined; // world-space transfer renders exactly one shared prop
        ov.handL = ov.handR = 'grip';
      }
    }
    if (sg?.act === 'snatch' || sg?.act === 'snatched') {
      const o2 = st[sg.other];
      if (o2) {
        const isSnatcher = sg.act === 'snatch', idG = isSnatcher ? sg.other : id, idR = isSnatcher ? id : sg.other;
        const sG = isSnatcher ? o2 : s, sR = isSnatcher ? s : o2, u1 = s.hold ?? 0;
        const tr = transferGeom(k, idG, sG, idR, sR, u1, true, sg.prop?.name ?? 'spade', T);
        if (isSnatcher) {
          const w = sm((u1 - 0.02) / 0.14) * (1 - sm((u1 - 0.92) / 0.08));
          ov.handToN = at(tr.recvHand[0], tr.recvHand[1], w);
          ov.handToF = at(tr.recvHand[0] - tr.dir * 6 * u, tr.recvHand[1] + 10 * u, w * 0.9);
          ov.lean = (ov.lean ?? 0) + (u1 < 0.56 ? 11 : -5) * w;
        } else {
          const w = sm((u1 - 0.02) / 0.16) * (1 - sm((u1 - 0.58) / 0.18));
          ov.handToN = at(tr.giverHand[0], tr.giverHand[1], w);
          ov.lean = (ov.lean ?? 0) - (u1 > 0.44 ? 12 : 0) * sm((u1 - 0.44) / 0.18);
        }
        ov.propSvg = undefined; ov.propLock = undefined; // world-space transfer renders exactly one shared prop
        ov.handL = ov.handR = 'grip';
      }
    }
    if (sg?.act === 'hug') {
      const o2 = st[sg.other], u2 = unitOf(k, sg.other, o2), w = sm(s.ht / 0.5) * sm((s.hT - s.ht) / 0.35), top = (z, uu) => (171 - (M.RIG[M.POST[z.post]]?.drop ?? 0)) * uu, h = Math.min(top(s, u), top(o2, u2)) / 171;
      ov.handToN = at(o2.x + s.dir * 12 * u2, gy - 142 * h, w); ov.handToF = at(o2.x + s.dir * 10 * u2, gy - 118 * h, w); ov.lidAdd = 0.45 * w;
    }
    if (sg?.act === 'climb_out') {
      const u1 = s.hold ?? 0, w = sm((u1 - 0.1) / 0.22) * (1 - sm((u1 - 0.72) / 0.22));
      const rimY = k.floor - 4;
      ov.handToN = at(s.x + s.dir * 42 * u, rimY - 12 * u, w);
      ov.handToF = at(s.x + s.dir * 26 * u, rimY - 6 * u, w * 0.85);
      ov.handL = ov.handR = 'grip';
    }
    const other = st[sg?.other ?? sg?.support]; if (other && sg) {
      const id2 = sg.other ?? sg.support, u2 = unitOf(k, id2, other), g2 = groundY(k, other), dr = (z) => z.rig?.drop ?? (z.lift || 0), sh2 = g2 - (171 - dr(other)) * u2, t = s.ht ?? 0, T = s.hT ?? 1, u1 = s.hold ?? 0, d = s.dir;
      if (sg.act === 'shove') { const w = sm((u1 - 0.06) / 0.14) * (1 - sm((u1 - 0.46) / 0.24)), px = Math.min((other.x - s.x) * d - 9 * u2, 88 * u); ov.handToN = at(s.x + d * px, sh2 + 26 * u2, w); ov.handToF = at(s.x + d * (px - 3 * u), sh2 + 12 * u2, w); if (w > 0.3) ov.handL = ov.handR = 'stop'; }
      if (sg.act === 'slap') { const w = sm(u1 / 0.12) * (1 - sm((u1 - 0.46) / 0.3)), v = sm((u1 - 0.2) / 0.14); ov.handToN = at(s.x + d * nums(-14 * u, Math.min(78 * u, (other.x - s.x) * d - 4 * u2), v), g2 - (228 - dr(other)) * u2 + 10 * u * Math.sin(v * 3.1), w); ov.handL = ov.handR = 'open_palm'; }
      if (sg.act === 'fight') { const w = sm(Math.min(t / 0.4, (T - t) / 0.4)), j = Math.sin(t * 6 + (sg.lead ? 0 : 2)) * 5 * u; ov.handToN = at(other.x - d * 12 * u2 + j, sh2 + (sg.lead ? 4 : 30) * u2, w, sg.lead ? -1 : 1); ov.handToF = at(other.x - d * 8 * u2 - j, sh2 + (sg.lead ? 34 : 8) * u2, w, sg.lead ? 1 : -1); ov.handL = ov.handR = 'grip'; }
      if (sg.act === 'console') { const w = sm(t / 0.5) * sm((T - t) / 0.35); ov.handToN = at(other.x - d * 17 * u2, sh2 - 7 * u2 - Math.max(0, Math.sin(t * 4.2)) * 7 * u * (t % 3 < 1.5 ? 1 : 0), w); if (w > 0.3) ov.handL = ov.handR = 'flat'; ov.headTilt = (ov.headTilt ?? 0) + d * 4 * w; ov.lookY = 0.3 * w; }
      if (sg.act === 'grab_shoulder') {
        const w = sm(t / 0.25) * sm((T - t) / 0.25);
        const shk = sg.shake ? Math.sin(t * 14) * 7 * u2 * w : 0;
        ov.handToN = at(other.x - d * 14 * u2 + shk, sh2 + 4 * u2, w);
        ov.handToF = at(other.x + d * 8 * u2 + shk, sh2 + 6 * u2, w * 0.9);
        ov.handL = ov.handR = 'grip';
      }
      if (sg.act === 'shaken') {
        const w = sm(t / 0.22) * sm((T - t) / 0.22);
        const shk = Math.sin(t * 14) * 9 * w;
        ov.headDx = (ov.headDx ?? 0) + shk * 0.5;
        ov.headTilt = (ov.headTilt ?? 0) + Math.sin(t * 14) * 7 * w;
        ov.lean = (ov.lean ?? 0) + Math.sin(t * 14) * 6 * w;
      }
      if (sg.act === 'lift' || sg.act === 'reach') { const w = sm((u1 - 0.12) / 0.2) * (s.kid || sg.to.kid ? 1 : 1 - sm((u1 - 0.7) / 0.2)), hc = g2 - 96 * u2; ov.handToN = at(other.x - d * 2 * u2, hc + 12 * u2, w); ov.handToF = at(other.x + d * 6 * u2, hc - 22 * u2, w); }
      if (sg.support) { const w = sm(Math.min(lt - sg.t0, sg.t1 - lt) / 0.35), ahead = (other.x - s.x) * d > 0, key = ahead ? 'handToN' : 'handToF';
        if (sg.weak) { ov[key] = at(other.x + (ahead ? 1 : -1) * d * 6 * u2, sh2 - 5 * u2, w, ahead ? -1 : 1); ov.headTilt = (ov.headTilt ?? 0) + (ahead ? 1 : -1) * d * 7; ov.headDy = (ov.headDy ?? 0) + 4; } else ov[key] = at(other.x + (ahead ? -1 : 1) * d * 8 * u2, sh2 + 58 * u2, w, ahead ? -1 : 1); }
    }
    if (s.kid && st[s.kid]?.carried && !['lift', 'reach'].includes(sg?.act)) { // one arm under the child, one around its back
      const c2 = st[s.kid], uc = unitOf(k, s.kid, c2), gc = groundY(k, c2);
      if (s.view === 'side') { ov.handToN = at(c2.x + s.dir * 2 * uc, gc - 62 * uc, 1); ov.handToF = at(c2.x + s.dir * 12 * uc, gc - 112 * uc, 1); }
      else { ov.handToR = [...at(c2.x - 4 * uc, gc - 60 * uc, 1, 1)]; ov.handToL = [...at(c2.x - 16 * uc, gc - 100 * uc, 1, 1)]; }
      if (ov.propHand === 'C') ov.propSvg = undefined;
    }
    if (s.carried > 0.5 && st[s.by]) { const A1 = st[s.by], uA = unitOf(k, s.by, A1), gA = groundY(k, A1), hi = ['sit', 'floor'].includes(A1.post) ? (A1.post === 'sit' ? 30 : 58) : 0; ov.handToN = at(A1.x + s.dir * 2 * uA, gA - (176 - hi) * uA, s.carried); ov.handToF = at(A1.x, gA - (160 - hi) * uA, s.carried); }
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
    if (it.kind === 'duetset') return DUETS.drawSet(it, T);
    if (it.kind === 'stairs') {
      let s = '', d = `M ${it.x0 + it.dir * it.half * 0.5} ${y}`;
      for (let j = 1; j <= it.n; j++) { const yy = y - j * it.rise, xe = j === it.n ? it.x0 + it.dir * (it.half * it.n + 150 * u) : it.x0 + it.dir * it.half * (j + 0.5); d += ` L ${it.x0 + it.dir * it.half * (j - 0.5)} ${yy} L ${xe} ${yy}`; s += line(it.x0 + it.dir * it.half * (j - 0.5), yy + 6, xe, yy + 6, { stroke: '#8d7a64', sw: 2, op: 0.5 }); }
      return F.path(d + ` L ${it.x0 + it.dir * (it.half * it.n + 150 * u)} ${y} Z`, '#c4b196', { sw: 3 }) + s;
    }
    if (it.kind === 'envdoor') { // the door of the location swings open on a dark room
      const op = sm((T - (it.open ?? 1e9)) / 0.45) * (1 - sm((T - (it.close ?? 1e9)) / 0.42)), d = it.door; if (op <= 0.01) return '';
      const x = d.x - d.w / 2, y0 = d.y - d.h, n = d.leaves === 2 ? 2 : 1, w = d.w / n, c0 = typeof d.col === 'string' && d.col[0] === '#' ? d.col : '#5a3a26';
      let s = rect(x, y0, d.w, d.h, '#2a1f18', { sw: 2.6 }) + rect(x, y0, d.w, d.h, k.indoor ? '#f3d9a0' : '#c98a45', { stroke: 'none', op: 0.14 });
      for (let i = 0; i < n; i++) { const hx = i ? x + d.w : x, q = i ? -1 : 1, e = hx + q * w * (1 - 0.8 * op), sk = d.h * 0.045 * op; s += F.path(`M ${hx} ${y0} L ${e} ${y0 + sk} L ${e} ${d.y + sk * 0.4} L ${hx} ${d.y} Z`, c0, { sw: 2.6 }) + F.path(`M ${hx + (e - hx) * 0.18} ${y0 + d.h * 0.1} L ${hx + (e - hx) * 0.82} ${y0 + d.h * 0.1 + sk * 0.7} L ${hx + (e - hx) * 0.82} ${y0 + d.h * 0.46} L ${hx + (e - hx) * 0.18} ${y0 + d.h * 0.46} Z`, 'none', { sw: 1.6, op: 0.5 }); }
      return s;
    }
    if (it.kind === 'door') {
      const op = sm((T - it.open) / 0.6), w = 92 * u, h = 250 * u, x = it.x - w / 2, pw = w * (1 - 0.72 * op);
      const hinge = it.dir > 0 ? x + w : x, sx = it.dir > 0 ? -1 : 1, sk = 26 * u * op;
      return rect(x - 10, y - h - 10, w + 20, h + 10, '#6a4428', { sw: 3 }) + rect(x, y - h, w, h, '#33261e', { sw: 2.4 }) +
        F.path(`M ${hinge} ${y - h} L ${hinge + sx * pw} ${y - h + sk * 0.4} L ${hinge + sx * pw} ${y + sk * 0.35} L ${hinge} ${y} Z`, '#3f8ea2', { sw: 2.8 }) + circ(hinge + sx * pw * 0.84, y - h * 0.43, 5 * u, '#e3c26a', { sw: 2 });
    }
    if (it.kind === 'throw') {
      const q = T - (it.t0 ?? 0); if (q < 0) return '';
      const arc = PH.projectile(it.x0, it.y0, it.x1, it.y1, q, it.dur ?? 0.7, it.name);
      if (arc.hit && !it.bounce) return '';
      const bnc = arc.hit ? PH.dropBounce(q - (it.dur ?? 0.7), 24 * it.u, it.name) : { h: 0, rot: arc.rot, rollX: 0, sq: 1 };
      const px = arc.hit ? it.x1 + bnc.rollX : arc.x, py = arc.hit ? (y - bnc.h) : arc.y;
      const art = g(held(PROPS[it.name] ? it.name : 'bag', { value: it.value, t: T, lit: true }), `rotate(${(arc.hit ? bnc.rot : arc.rot).toFixed(1)}) scale(1 ${bnc.sq.toFixed(2)})`);
      return ell(px, y, 18 * it.u, 4 * it.u, '#2b211b', { stroke: 'none', op: 0.14 }) + g(art, `translate(${px.toFixed(1)} ${py.toFixed(1)}) scale(${it.u})`);
    }
    if (it.kind === 'drop') {
      const q = T - (it.t0 ?? 0); if (q < 0) return '';
      const bnc = PH.dropBounce(q, it.h0 ?? 90 * it.u, it.name);
      const px = it.x + bnc.rollX, py = y - bnc.h - 14 * it.u;
      const shK = Math.max(0.45, 1 - bnc.h / 260);
      const art = g(held(PROPS[it.name] ? it.name : 'bag', { value: it.value, t: T, lit: true }), `rotate(${bnc.rot.toFixed(1)}) scale(1 ${bnc.sq.toFixed(2)})`);
      return ell(px, y, 22 * it.u * shK, 4 * it.u * shK, '#2b211b', { stroke: 'none', op: +(0.18 * shK).toFixed(2) }) + g(art, `translate(${px.toFixed(1)} ${py.toFixed(1)}) scale(${it.u})`);
    }
    const big = it.kind === 'load', o = { value: it.value, t: T, lit: true };
    const art = big ? g((PROPS[it.name] ?? PROPS.cardboard_box)(o), `translate(0 ${-26 * 2.1}) scale(2.1)`) : g(held(PROPS[it.name] ? it.name : 'bag', o), 'translate(0 -15)');
    return g(ell(0, 0, big ? 72 : 24, big ? 8 : 4, '#2b211b', { stroke: 'none', op: 0.16 }) + art, `translate(${it.x.toFixed(1)} ${y.toFixed(1)}) scale(${u})`);
  }
  const brakeAt = (b, lt) => {
    if (!b?.brake || lt < b.brake.at) return null;
    const q = lt - b.brake.at;
    const whip = sm(q / 0.14) * Math.exp(-1.45 * Math.max(0, q - 0.14)) - 0.28 * sm((q - 0.55) / 0.28) * Math.exp(-2.2 * Math.max(0, q - 0.7));
    return { dir: b.brake.dir, at: b.brake.at, lt, whip };
  };
  function computePose(b, id, st, c, lt) {
    const o = chars[id], s = st[id], a = b.anim, d = D(b), isSp = id === b.speaker;
    const ex0 = exprAt(b, id, lt), expr = ex0.expr;
    const ov = { expr, exprFrom: ex0.from ?? undefined, exprW: ex0.w };
    const lookTo = s.look ?? (b.speaker && !isSp && st[b.speaker]?.vis ? b.speaker : isSp && b.listener ? b.listener : null);
    ov.look = typeof lookTo === 'number' ? lookTo : lookTo && st[lookTo] ? Math.sign(st[lookTo].x - s.x) * 0.9 : (s.walking ? s.dir : 0);
    const fc = b.facing?.[id] ?? b.sc.facing?.[id];
    if (fc) ov.facing = fc;
    let turnArc = 0, headLook = ov.look;                                                           // the eyes get there first, the head follows a moment later
    for (const x of a) if (x.type === 'lookat' && x.id === id && lt >= x.at) { const z = x.look === null ? 0 : typeof x.look === 'number' ? x.look : st[x.look] ? Math.sign(st[x.look].x - s.x) * 0.9 : 0; ov.look = nums(ov.look, z, sm((lt - x.at) / 0.14)); const h0 = headLook, hu = clamp((lt - x.at - 0.09) / 0.42); headLook = nums(headLook, z, sm(hu)); if (Math.abs(z - h0) > 0.5) turnArc = Math.sin(Math.PI * hu); }
    const calm = s.fg ? 1 - s.fg.k : 1, seated = s.post !== 'stand' || s.lift > 8, yaw0 = clamp(headLook * (seated ? 0.3 : 0.46), -0.46, 0.46) * calm, turn0 = clamp(headLook * 0.56, -0.56, 0.56) * calm;   // in talk the whole body opens towards the other: a 3/4 view
    if (!ov.facing) { const fk = s.faceK ?? 0; ov.faceTurn = nums(turn0, s.dir * 0.9, fk); ov.yaw = nums(yaw0, s.dir * 0.65, fk); }
    else if (ov.facing === '3/4R' || ov.facing === '3/4L') {
      const fDir = ov.facing === '3/4R' ? 1 : -1;
      ov.yaw = fDir * 0.66;
      ov.faceTurn = fDir * 0.60;
      if (!lookTo && !a.some(x => x.type === 'lookat' && x.id === id)) ov.look = fDir * 0.65;
    }
    else if (ov.facing === 'front') { ov.yaw = 0; ov.faceTurn = 0; if (!s.look && !a.some(x => x.type === 'lookat' && x.id === id)) ov.look = 0; }
    if (s.fg) ov.look *= calm;
    if (turnArc > 0.01) { ov.headDy = 2.6 * turnArc; if (turnArc > 0.8) ov.blink = true; }      // a head turns through a shallow arc, and the eyes blink on the way
    if (s.head34) ov.head34 = s.head34;
    const tm = b.sc.time ?? locs[b.sc.location].time ?? 'day';
    const fxS = b.stageFx ?? [];
    if (fxS.includes('lamp_on')) ov.rim = { col: '#ffcf7a', op: 0.68, dir: 1 };
    else if (tm === 'golden') ov.rim = { col: '#ffd27a', op: 0.62, dir: -1 };
    else if (tm === 'dusk') ov.rim = { col: '#f2a47a', op: 0.45, dir: -1 };
    else if (tm === 'night' && !b.kit.indoor) ov.rim = { col: '#8eaee6', op: 0.48, dir: 1 };
    else if (tm === 'morning') ov.rim = { col: '#fff1b8', op: 0.35, dir: -1 };
    if (expr === 'annoyed') ov.look = ov.look || 0.7;
    { // posture of the mood, sliding from the last mood to the new one
      const lk = Math.sign(ov.look), m1 = moodOf(expr, c, lt, lk), m0 = ex0.from ? moodOf(ex0.from, c, lt, lk) : m1, m = {};
      for (const n in m1) m[n] = nums(m0[n], m1[n], ex0.from ? ex0.w : 1);
      for (const n of ['lookY', 'lidAdd', 'headTilt', 'headDx', 'headDy', 'lean']) if (Math.abs(m[n]) > 0.001) ov[n] = m[n];
      if (Math.abs(m.sq) > 0.001) ov.sqX = 1 + m.sq;
      if (b.angle === 'low') ov.sqY = (ov.sqY ?? 1) * 1.05; else if (b.angle === 'high') ov.sqY = (ov.sqY ?? 1) * 0.95;
    }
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
    const inTransfer = ['give', 'take', 'snatch', 'snatched'].includes(sg?.act);
    if (inHand && !inTransfer && !s.lie && sg?.act !== 'hug' && sg?.act !== 'fall') {
      if (inHand.name === 'umbrella') {
        ov.poseR = [24, 152]; ov.poseL = 'down'; ov.propHand = 'R';
        ov.propSvg = g((PROPS.umbrella)(propOpts('umbrella', inHand.value)), 'translate(4 -152) scale(1.22)');
      } else if (inHand.name === 'flashlight' || inHand.name === 'torch') {
        const dir = (ov.look ?? 0) < -0.15 ? -1 : 1;
        if (s.view === 'side') {
          ov.propHand = 'N'; ov.poseN = [74, 82]; ov.handN = 'grip';
          ov.propAngle = 6;
          ov.propSvg = held(inHand.name, { ...propOpts(inHand.name, inHand.value), dir: 1, beam: inHand.lit !== false });
        } else {
          if (dir < 0) { ov.poseL = [74, 82]; ov.propHand = 'L'; ov.handL = 'grip'; ov.propAngle = -6; }
          else { ov.poseR = [74, 82]; ov.propHand = 'R'; ov.handR = 'grip'; ov.propAngle = 6; }
          ov.propSvg = held(inHand.name, { ...propOpts(inHand.name, inHand.value), dir, beam: inHand.lit !== false });
        }
      } else {
        const pName = PROPS[inHand.name] ? inHand.name : 'money';
        const lk = gripOf(pName);
        ov.propSvg = held(pName, propOpts(pName, inHand.value));
        if (lk.twoHand && lk.g2) {
          const isShaft = lk.mode === 'shaft';
          const cx0 = isShaft ? (s.view === 'side' ? 20 : 2) : (s.view === 'side' ? 26 : 0);
          const cy0 = isShaft ? -102 : -106;
          const ang0 = isShaft ? (s.view === 'side' ? 16 : lk.restTilt) : 0;
          lockTwoHandProp(ov, pName, s, cx0, cy0, ang0);
        } else {
          // Single-hand prop: money/cash_bundle held comfortably out in front/side away from hip pouch; upright cups/phones stay chest/waist level
          if (pName === 'cash_bundle' || pName === 'money') {
            ov.poseR = [24, 96]; ov.propHand = 'R'; ov.handR = 'grip'; ov.propAngle = pName === 'cash_bundle' ? -16 : -22; ov.propLock = lk;
          } else if (lk?.upright) {
            ov.poseR = [16, -76]; ov.propHand = 'R'; ov.handR = 'grip'; ov.propAngle = 0; ov.propLock = lk;
          } else {
            ov.poseR = [28, -28]; ov.propHand = 'R'; ov.handR = 'grip'; ov.propAngle = -8; ov.propLock = lk;
          }
        }
      }
    }
    if (s.headProp) { const n = s.headProp.name; ov.headProp = g((PROPS[n] ?? PROPS.cardboard_box)(propOpts(n, s.headProp.value)), 'translate(0 -22) scale(0.9)'); if (!inHand) ov.poseR = [158, 176]; }
    talkGesture(b, id, s, c, ov, expr, isSp && !inHand && !s.headProp);
    for (const x of a) {
      if (x.id !== id && x.a !== id && x.b !== id) continue;
      if (['lookat', 'expr', 'react'].includes(x.type)) continue;
      const q = lt - (x.t0 ?? 0), gw = Math.min(sm((lt - (x.t0 ?? 0)) / 0.3), x.t1 === undefined ? 1 : sm((x.t1 - lt) / 0.25));      // gestures rise and settle, they never snap
      const ga = SPraw.smooth === false ? gw : M.swingTo(q) * (x.t1 === undefined ? 1 : sm((x.t1 - lt) / 0.25));                     // the arms: a small move back first, a little past the pose, then they settle
      if (lt < (x.t0 ?? 0) || gw <= 0) continue;
      const bf = gw < 1 || q < 0.75 ? { ...ov } : null;
      const toward = x.to && st[x.to] ? Math.sign(st[x.to].x - s.x) : 1;
      // Keep the prop-holding hand steady: route single-arm gestures to the free hand when holding a single-hand prop
      const freeSide = ov.propHand === 'R' ? 'L' : ov.propHand === 'L' ? 'R' : null;
      const gSide = freeSide ?? (toward < 0 ? 'L' : 'R');
      const gPose = gSide === 'L' ? 'poseL' : 'poseR', gHand = gSide === 'L' ? 'handL' : 'handR';
      if (x.type === 'point' || x.type === 'pointing') { ov[gPose] = 'point'; ov[gHand] = 'pointing'; }
      if (x.type === 'wave') { ov[gPose] = [140 + 15 * Math.sin(c.T * 9), 168]; ov[gHand] = 'open_palm'; }
      if (x.type === 'count') { const n = clamp(Math.round(+(x.arg ?? 3)) || 3, 1, 5); ov[gPose] = [34, 160 + 3 * Math.sin(q * 9)]; ov[gHand] = 'count' + Math.min(n, 1 + Math.floor(q / 0.65)); }
      if (x.type === 'fist') { ov[gPose] = [36, 150 + 9 * Math.sin(c.T * 15) * sm((1.4 - q) / 0.5)]; ov[gHand] = 'fist'; }
      if (x.type === 'thumbs_up') { ov[gPose] = [24, 104]; ov[gHand] = 'thumbs_up'; }
      if (x.type === 'gasp' || x.type === 'sigh') { react(x.type, q, ov, Math.sign(ov.look) || 1, c.T); continue; }
      if (x.type === 'dance' && s.view === 'front') { // eight-count: wave, sway, open, clap
        const w = 2 * Math.PI * 1.05, p = q * w, sw = Math.sin(p), up = Math.abs(Math.sin(p)), mv = Math.floor(q * 1.05 / 2) % 4, f1 = sm((q * 1.05 / 2 % 1) / 0.18), M4 = [[[132 + 14 * sw, 166], [132 - 14 * sw, 166]], [[40, -46], [148 + 16 * sw, 172]], [[78 + 10 * sw, 100 + 16 * sw], [78 - 10 * sw, 100 - 16 * sw]], [[24 + 12 * up, -86 - 5 * up], [24 + 12 * up, -86 - 5 * up]]], z = M4[mv], y = M4[(mv + 3) % 4], mixP = (i) => [nums(y[i][0], z[i][0], q > 1.9 ? f1 : 1), nums(y[i][1], z[i][1], q > 1.9 ? f1 : 1)];
        ov.poseL = mixP(0); ov.poseR = mixP(1); ov.handL = ov.handR = mv === 3 ? 'flat' : 'open_palm'; ov.sitLift = (s.lift || 0) + 7 * up * gw; ov.yaw = 0.34 * Math.sin(p / 2) * gw; ov.faceTurn = 0.3 * Math.sin(p / 2) * gw; ov.look = 0; ov.headTilt = 6 * sw; ov.lean = 4.5 * sw * gw; ov.swing = 0.9 * Math.cos(p) * gw;
      }
      if (x.type === 'pray') { ov.poseL = 'pray'; ov.poseR = 'pray'; ov.handL = ov.handR = 'flat'; ov.lookY = -0.6; }
      if (x.type === 'phone') {
        if (s.view === 'side') { ov.poseN = 'phone'; ov.handN = 'grip'; ov.propHand = 'N'; ov.propAngle = -10 * (s.dir || 1); }
        else if ((ov.yaw ?? 0) > 0.25) { ov.poseL = 'phone'; ov.handL = 'grip'; ov.propHand = 'L'; ov.propAngle = 14; }
        else { ov.poseR = 'phone'; ov.handR = 'grip'; ov.propHand = 'R'; ov.propAngle = -14; }
        ov.propLock = gripOf('smartphone_ear'); ov.propSvg = held('smartphone_ear');
      }
      if (x.type === 'scroll_phone') {
        const bob = Math.sin(c.T * 5) * 1.2;
        ov.propSvg = held('smartphone_back', { t: c.T });
        if (!lockTwoHandProp(ov, 'smartphone_back', s, s.view === 'side' ? 22 : 0, -112 + bob, 0)) {
          ov.poseL = 'hold'; ov.poseR = [20, -90]; ov.propHand = 'C';
        }
        ov.lookY = 0.78; ov.headDy = 4.5; ov.headTilt = 5 * (st[id]?.dir ?? 1);
      }
      if (x.type === 'read') {
        const pr = x.arg && PROPS[x.arg] ? x.arg : 'open_book';
        ov.propSvg = held(pr, propOpts(pr));
        if (!lockTwoHandProp(ov, pr, s, s.view === 'side' ? 26 : 0, -124, 0)) { ov.poseL = [20, -120]; ov.poseR = [20, -120]; ov.propHand = 'C'; }
        ov.lookY = 0.35;
      }
      if (x.type === 'cook') { ov.poseR = [55, -20 + 25 * Math.sin(c.T * 5)]; ov.look = toward; }
      if (x.type === 'lean') {
        const sd = x.arg === 'right' ? 1 : -1;
        ov.lean = (ov.lean ?? 0) + sd * 10;
        ov.headTilt = (ov.headTilt ?? 0) + sd * 4;
        if (x.anchor) {
          // Exact world-to-figure-space IK lock onto real pillar/door/window anchor
          const u = unitOf(b.kit, id, s);
          const gy = groundY(b.kit, s);
          const fx = clamp((x.anchor.x - s.x) / u, -82, 82);
          const fy = clamp((x.anchor.y - gy) / u, -205, -75);
          if (s.view === 'side') {
            ov.handToN = [fx * (s.dir || 1), fy, 1, -1];
            ov.handN = 'open_palm';
          } else {
            const pKey = sd < 0 ? 'handToL' : 'handToR';
            ov[pKey] = [fx, fy, 1, -1];
            ov[sd < 0 ? 'handL' : 'handR'] = 'open_palm';
            ov[sd < 0 ? 'poseR' : 'poseL'] = [16, -24];
          }
        } else {
          ov[sd < 0 ? 'poseL' : 'poseR'] = [62, 108];
          ov[sd < 0 ? 'handL' : 'handR'] = 'open_palm';
          ov[sd < 0 ? 'poseR' : 'poseL'] = [16, -24];
        }
      }
      if (x.type === 'peek') {
        const sd = x.arg === 'left' ? -1 : 1, sway = Math.sin(c.T * 1.8) * 2;
        ov.lean = (ov.lean ?? 0) + sd * (13 + sway);
        ov.headDx = (ov.headDx ?? 0) + sd * 9;
        ov.headTilt = (ov.headTilt ?? 0) + sd * 6;
        ov.look = sd * 0.85;
        if (x.anchor) {
          const u = unitOf(b.kit, id, s);
          const gy = groundY(b.kit, s);
          const fx = clamp((x.anchor.x - s.x) / u, -82, 82);
          const fy = clamp((x.anchor.y - gy) / u, -210, -85);
          if (s.view === 'side') {
            ov.handToN = [fx * (s.dir || 1), fy, 1, -1];
            ov.handN = 'open_palm';
          } else {
            const pKey = sd > 0 ? 'handToR' : 'handToL';
            ov[pKey] = [fx, fy, 1, -1];
            ov[sd > 0 ? 'handR' : 'handL'] = 'open_palm';
          }
        } else {
          ov[sd > 0 ? 'poseR' : 'poseL'] = [48, 92];
          ov[sd > 0 ? 'handR' : 'handL'] = 'open_palm';
        }
      }
      if (x.type === 'hold_railing') {
        ov.lean = (ov.lean ?? 0) + (s.view === 'side' ? (s.dir || 1) * 5 : 0);
        ov.headDy = (ov.headDy ?? 0) + 2;
        ov.handL = ov.handR = 'grip';
        if (x.anchor) {
          const u = unitOf(b.kit, id, s);
          const gy = groundY(b.kit, s);
          const samePlane = x.anchor.floorY == null || Math.abs(x.anchor.floorY - gy) < 80;
          const fy = samePlane
            ? clamp((x.anchor.y - gy) / u, -195, -80)
            : clamp(-((x.anchor.floorY - x.anchor.y) / u), -175, -108);
          if (s.view === 'side') {
            ov.handToN = [38, fy, 1, -1];
            ov.handToF = [28, fy, 1, -1];
          } else {
            const cxOff = clamp((x.anchor.x - s.x) / u, -24, 24);
            ov.handToL = [cxOff - 28, fy, 1, 1];
            ov.handToR = [cxOff + 28, fy, 1, 1];
          }
        } else {
          ov.poseL = [46, 18];
          ov.poseR = [46, 18];
        }
      }
      if (x.type === 'kneel_dig') {
        const p1 = Math.sin(c.T * 7.5), p2 = Math.cos(c.T * 7.5);
        ov.lean = (ov.lean ?? 0) + 18 + Math.abs(p1) * 6;
        ov.headDy = (ov.headDy ?? 0) + 10;
        ov.lookY = 0.85;
        ov.handL = ov.handR = 'claw';
        if (s.view === 'side') {
          const sd = s.dir || 1;
          ov.handToN = [sd * (34 + p1 * 12), -24 + Math.max(0, p2) * 14, 1, -1];
          ov.handToF = [sd * (26 - p1 * 12), -26 + Math.max(0, -p2) * 14, 1, -1];
        } else {
          ov.handToL = [-16 + p1 * 8, -32 + Math.max(0, p2) * 12, 1, 1];
          ov.handToR = [16 - p1 * 8, -32 + Math.max(0, -p2) * 12, 1, 1];
        }
      }
      if (x.type === 'dig') {
        const pr = x.arg && PROPS[x.arg] ? x.arg : 'spade';
        const ph = ((c.T * 1.15 + hash(id.length * 17 + id.charCodeAt(0))) % 1);
        const strike = ph < 0.45 ? ph / 0.45 : ph < 0.62 ? 1 - (ph - 0.45) / 0.17 : 0;
        // Two-Hand IK locked digging swing: both hands stay glued to the wooden spade handle through raise & chop
        const raise = Math.pow(strike, 1.3);
        ov.propSvg = ov.propSvg ?? held(pr, propOpts(pr));
        const sd0 = s.view === 'side' ? 1 : (id.length % 2 === 0 ? 1 : -1);
        const cxDig = s.view === 'side' ? (28 - raise * 8) : (sd0 * (6 + raise * 8));
        const cyDig = -96 - raise * 54;
        const angDig = s.view === 'side' ? (24 - raise * 68) : (sd0 > 0 ? (-16 - raise * 38) : (-16 - raise * 38));
        if (!lockTwoHandProp(ov, pr, s, cxDig, cyDig, angDig)) {
          ov.poseR = [28 + raise * 78, -58 + raise * 145];
          ov.poseL = [22 + raise * 62, -64 + raise * 130];
          ov.handL = ov.handR = 'grip'; ov.propHand = 'R';
        }
        ov.lean = (ov.lean ?? 0) + (1 - raise) * 16 - raise * 6;
        ov.headDy = (ov.headDy ?? 0) + (1 - raise) * 8;
        ov.lookY = 0.65;
      }
      if (x.type === 'sew') { ov.poseL = [10, -75]; ov.poseR = [14, -70 + 14 * Math.sin(c.T * 6)]; ov.lookY = 0.9; ov.propHand = 'R'; ov.propSvg = held('needle'); }
      if (x.type === 'sip') { const pr = x.arg && PROPS[x.arg] ? x.arg : 'tea_cup'; ov.poseR = [74, -146 + 8 * Math.sin(c.T * 3.5)]; ov.propHand = 'R'; ov.handR = 'grip'; ov.propAngle = 0; ov.propSvg = held(pr, propOpts(pr)); ov.headTilt = -4; }
      if (x.type === 'pour') { const pr = x.arg && PROPS[x.arg] ? x.arg : 'brass_kettle'; ov.poseR = [44, -40 + 14 * Math.sin(c.T * 4)]; ov.propHand = 'R'; ov.propSvg = g(held(pr, propOpts(pr)), 'rotate(-24)'); }
      if (x.type === 'stir') { const pr = x.arg && PROPS[x.arg] ? x.arg : 'porcelain_cup'; ov.poseL = 'hold'; ov.poseR = [18 + 8 * Math.sin(c.T * 7), -78 + 8 * Math.cos(c.T * 7)]; ov.propHand = 'C'; ov.propSvg = held(pr, propOpts(pr)); ov.lookY = 0.5; }
      if (x.type === 'laptop') { ov.poseR = [18, -78 + 6 * Math.sin(c.T * 11)]; ov.poseL = [18, -78 - 6 * Math.sin(c.T * 11)]; ov.propHand = 'C'; ov.propSvg = held('laptop_code'); ov.lookY = 0.45; }
      if (x.type === 'gaming') {
        if (s.view === 'side') {
          ov.rig = { ...M.RIG.sit, torso: 10, head: -6, n1: 30, n2: 80 + 4 * Math.sin(c.T * 12), f1: 34, f2: 84 + 4 * Math.cos(c.T * 15) };
          ov.handL = ov.handR = 'claw'; ov.lookY = 0.15;
        } else {
          ov.poseR = [18, -78 + 5 * Math.sin(c.T * 13)]; ov.poseL = [18, -78 - 5 * Math.cos(c.T * 11)];
          ov.handL = ov.handR = 'claw'; ov.lookY = 0.15;
        }
      }
      if (x.type === 'write') { ov.poseL = 'hold'; ov.poseR = [24 + 5 * Math.sin(c.T * 9), -68]; ov.propHand = 'C'; ov.propSvg = held('notebook'); ov.lookY = 0.55; }
      if (x.type === 'present') { ov[gPose] = 'present'; ov[gHand] = 'open_palm'; }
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
        else if (hp === 'pointing') { ov[gPose] = 'point'; ov[gHand] = 'pointing'; }
        else if (hp === 'holding_cup') { ov.poseL = 'hold'; ov.poseR = 'hold'; ov.propHand = 'C'; ov.propSvg = ov.propSvg ?? held('tea_cup', propOpts('tea_cup')); }
        else if (hp === 'holding_phone') { ov.poseR = 'hold'; ov.propHand = 'R'; ov.propSvg = ov.propSvg ?? held('smartphone', { lit: true }); }
        else if (hp === 'holding_book') { ov.poseL = 'hold'; ov.poseR = 'hold'; ov.propHand = 'C'; ov.propSvg = ov.propSvg ?? held('open_book'); }
        else { ov.handL = hp; ov.handR = hp; if (hp === 'open_palm') ov.poseR = 'present'; if (hp === 'fist') ov.poseR = [28, -50]; }
      }
      if (x.type === 'clap') {
        const q = Math.abs(Math.sin(c.T * 11));
        const yw = ov.yaw ?? 0;
        if (yw < -0.25) {
          ov.poseL = [18 + 10 * q, -76 - 6 * q];
          ov.poseR = [30 + 12 * q, -96 - 6 * q];
        } else if (yw > 0.25) {
          ov.poseL = [30 + 12 * q, -96 - 6 * q];
          ov.poseR = [18 + 10 * q, -76 - 6 * q];
        } else {
          ov.poseL = [26 + 14 * q, -84 - 6 * q];
          ov.poseR = [26 + 14 * q, -84 - 6 * q];
        }
        ov.handL = ov.handR = 'flat';
      }
      if (x.type === 'raise_hand') { ov[gPose] = [160, 174]; ov[gHand] = 'open_palm'; }
      if (x.type === 'raise_hands') { ov.poseL = [150, 170]; ov.poseR = [150, 170]; }
      if (x.type === 'door_hang') {
        ov.poseL = [150, 172]; ov.handL = 'grip'; ov.lean = -7; ov.oneLegUp = 1;
        if (s.view === 'side') {
          ov.rig = { ...(ov.rig ?? M.RIG.stand), torso: -10, head: 6, nx: 6, ny: M.ANK, fx: -18, fy: M.ANK - 28, fa: 20, n1: 146, n2: 166 };
        }
      }
      if (x.type === 'slap_bus') {
        const sl = Math.max(0, Math.sin(c.T * 11));
        ov.poseL = [150, 172]; ov.handL = 'grip'; ov.oneLegUp = 1;
        ov.poseR = [-38 - 22 * sl, -74 - 22 * sl]; ov.handR = 'open_palm';
        if (s.view === 'side') {
          ov.rig = { ...(ov.rig ?? M.RIG.stand), torso: -8, nx: 6, ny: M.ANK, fx: -16, fy: M.ANK - 24, fa: 18, n1: 146, n2: 166, f1: 44 + 26 * sl, f2: 78 + 30 * sl };
        }
      }
      if (x.type === 'badur_hang' || x.type === 'bus_hang') {
        ov.poseL = [154, 174]; ov.poseR = [154, 174]; ov.handL = 'grip'; ov.handR = 'grip'; ov.oneLegUp = 1;
        if (s.view === 'side') {
          ov.rig = { ...(ov.rig ?? M.RIG.stand), torso: -6, head: 4, nx: 6, ny: M.ANK, fx: -20, fy: M.ANK - 36, fa: 22, n1: 156, n2: 174, f1: 150, f2: 168 };
        }
      }
      if (x.type === 'akimbo') { ov.poseL = 'akimbo'; ov.poseR = 'akimbo'; }
      if (x.type === 'shrug') { const q = Math.sin(Math.PI * clamp((lt - (x.t0 ?? 0)) / 1.3)); ov.poseL = [12 + 22 * q, 8 + 72 * q]; ov.poseR = [12 + 22 * q, 8 + 72 * q]; ov.headTilt = 6 * q; }
      if (x.type === 'salam') { ov.poseR = [34, -152]; ov.handR = 'flat'; ov.headDy = 3; }
      if (x.type === 'belly_laugh') {
        const bnc = Math.abs(Math.sin(c.T * 11));
        ov.expr = 'laughing';
        ov.poseL = [38, -70 - 8 * bnc]; ov.poseR = [38, -70 - 8 * bnc];
        ov.handL = 'flat'; ov.handR = 'flat';
        ov.lean = -11 - 7 * bnc;
        ov.headTilt = -12 - 6 * bnc;
        ov.headDy = -4 + 5 * bnc;
      }
      if (x.type === 'cover_face') {
        ov.poseL = [122, -118]; ov.poseR = [122, -118];
        ov.handL = 'flat'; ov.handR = 'flat';
        ov.headDy = 6; ov.lookY = 1; ov.lidAdd = 0.7;
      }
      if (x.type === 'scratch_ear') {
        const scE = Math.sin(c.T * 12) * 7;
        ov.poseR = [128, -144 + scE]; ov.handR = 'open_palm';
        ov.poseL = [16, -24];
        ov.headTilt = 8; ov.headDy = 4; ov.lookY = 0.6;
      }
      if (x.type === 'fidget') {
        const sw = Math.sin(c.T * 6.5);
        ov.lean = sw * 5; ov.headDx = sw * 3.5; ov.look = Math.sin(c.T * 4.2) * 0.75;
        ov.poseL = [20, -34 + sw * 14]; ov.poseR = [20, -30 - sw * 14];
      }
      if (x.type === 'hide_phone') {
        ov.poseR = [22, 16]; ov.handR = 'grip';
        ov.propHand = 'R'; ov.propSvg = held('smartphone', { lit: false });
        ov.poseL = [18, -28]; ov.headDy = 4; ov.look = -0.5; ov.lookY = 0.5;
      }
      if (bf) { // blend with what the body was doing before
        for (const p of ['poseL', 'poseR']) if (ov[p] !== bf[p]) { const p0 = angOf(bf[p]), p1 = angOf(ov[p]); ov[p] = [p0[0] + (p1[0] - p0[0]) * ga, p0[1] + (p1[1] - p0[1]) * ga]; }
        for (const n of ['headDx', 'headDy', 'headTilt', 'lookY', 'lidAdd']) if (ov[n] !== undefined && ov[n] !== bf[n]) ov[n] = (bf[n] ?? 0) + (ov[n] - (bf[n] ?? 0)) * gw;
        if (gw < 0.45) for (const n of ['propSvg', 'propHand', 'handL', 'handR']) ov[n] = bf[n];
      }
    }
    if (ov.propSvg && ov.propHand && s.view !== 'back') { if (ov.propHand !== 'L' && !ov.handR) ov.handR = 'grip'; if (ov.propHand !== 'R' && !ov.handL) ov.handL = 'grip'; }
    { // 2-second cartoon bat wings behind actor when triggered by bat_wings:actor[:at[:dur]]
      const bw = a.find(x => x.type === 'bat_wings' && x.id === id);
      if (bw) {
        const t0 = bw.at ?? bw.t0 ?? 0.2, dW = bw.dur ?? 2.0;
        if (lt >= t0 && lt <= t0 + dW) ov.batWings = Math.min(1, (lt - t0) / 0.14) * Math.min(1, (t0 + dW - lt) / 0.18);
      }
    }
    { // reactions: the ones the screenplay asks for, otherwise small ones of a listener
      const mine = a.filter(x => x.type === 'react' && x.id === id), dir = Math.sign(ov.look) || s.dir || 1;
      for (const x of mine) { const t0 = x.at ?? x.t0 ?? 0; if (lt >= t0) react(x.kind, lt - t0, ov, dir, c.T); }
      if (!mine.length && !isSp && b.speaker && st[b.speaker]?.vis && SPraw.reactions !== false && b.reactions !== false && !s.seg && !s.ride && !s.carried && !s.sleep && !inHand && !a.some(x => x.id === id && !x.expr) && ['stand', 'sit', 'floor'].includes(s.post) && s.view === 'front') listen(b, id, s, ov, lt, dir);
    }
    if (inHand && ov.propHand === 'C') {
      // If a gesture moved one or both arms away from holding (e.g. raise_hands, point, wave, gasp, shrug),
      // NEVER leave a two-hand prop floating at the midpoint between raised hands (which lands on the face!).
      // Transfer cleanly to the free hand so it stays locked to a visible gripping hand.
      const actTypes = new Set(a.filter(x => (x.id === id || x.a === id || x.b === id) && lt >= (x.t0 ?? 0) && (x.t1 === undefined || lt <= x.t1)).map(x => x.type));
      const bothFree = ['raise_hands', 'shrug', 'gasp', 'sigh', 'clap', 'akimbo', 'dance', 'belly_laugh', 'cover_face'].some(t => actTypes.has(t));
      const poseLNum = Array.isArray(ov.poseL) ? ov.poseL[0] : 0;
      const poseRNum = Array.isArray(ov.poseR) ? ov.poseR[0] : 0;
      const armsRaised = poseLNum > 90 || poseRNum > 90;
      const rightGestures = ['point', 'pointing', 'wave', 'count', 'fist', 'thumbs_up', 'wipe', 'salam', 'phone', 'think', 'raise_hand', 'scratch_ear'].some(t => actTypes.has(t));
      if (bothFree || armsRaised) {
        delete ov.handToL; delete ov.handToR; delete ov.handToN; delete ov.handToF;
        ov.propLock = undefined;
        ov.propHand = 'L'; ov.handL = 'grip';
        ov.propAngle = s.view === 'side' ? -22 * (s.dir || 1) : (armsRaised ? -14 : -6);
        if (s.view === 'side' && armsRaised) { ov.poseL = [125, 160]; ov.poseR = [125, 160]; }
      } else if (rightGestures) {
        delete ov.handToL; delete ov.handToR; delete ov.handToN; delete ov.handToF;
        ov.propLock = undefined;
        ov.poseL = [18, -14];
        ov.propHand = 'L'; ov.handL = 'grip'; ov.propAngle = 6;
      } else if (!ov.propLock && (ov.poseL === 'hold') !== (ov.poseR === 'hold')) {
        ov.propHand = ov.poseL === 'hold' ? 'L' : 'R';
      }
    }
    armsToTargets(b, id, st, s, lt, ov, c.T);
    if (s.seg?.act === 'duet') duetArms(b, id, st, s, lt, ov);
    if (o.prop === 'stick' && !ov.poseR && !s.walking) ov.poseR = [14, 4];
    if (!isSp && b.speaker && st[b.speaker]?.vis && !s.sleep && !s.walking && !['angry', 'shocked', 'sad', 'crying'].includes(expr) && ov.headDy == null) {
      for (const t of stopsOf(spkOf(b.speaker, b))) { const q = c.T - t - 0.1; if (q > 0 && q < 0.6 && t > b.T0) ov.headDy = Math.sin(q * Math.PI / 0.6) * 3.2; }   // "mm": a small nod when the other finishes a phrase
    }
    if (s.view !== 'side' && !s.walking && ov.sqX == null) {
      // Single restrained chest breath only (eliminates double-breathing squash bounce during sad/slow scenes)
      const calm = ['sad', 'crying', 'cry', 'sick', 'worried', 'scared', 'shy', 'sleepy', 'possessed'].includes(expr) || ['low', 'still', 'calm'].includes(b.talk) || ['sad', 'memory', 'sparse'].includes(b.sc.mood);
      const amp = calm ? 0.0018 : 0.0035;
      const br = Math.sin(c.T * (calm ? 1.5 : 2.0) + id.length) * amp;
      ov.sqX = +(1 + br).toFixed(4);
      ov.sqY = +(1 - br * 0.5).toFixed(4);
    }
    const physOn = SPraw.physics !== false && b.physics !== false;
    if (physOn && s.prop?.name) {
      // Rule 3: Weight & center-of-mass posture load for heavy props
      const lp = PH.loadPose(s.prop.name);
      if (lp.lean) {
        ov.lean = (ov.lean ?? 0) + lp.lean * (Math.sign(ov.look) || s.dir || 1) * 0.6;
        ov.headDy = (ov.headDy ?? 0) + lp.headDy;
      }
    }
    if (physOn && s.seg?.kind === 'move' && !s.ride) {
      // Rule 1: Anticipation dip right as movement starts
      const ap = PH.anticipationDip(lt - s.seg.t0, 0.16);
      if (ap.drop > 0.01) { ov.headDy = (ov.headDy ?? 0) + ap.drop * 0.5; ov.sqX = (ov.sqX ?? 1) * ap.sqX; ov.sqY = (ov.sqY ?? 1) * ap.sqY; }
    }
    const bk = brakeAt(b, lt);
    if (bk && !s.sit && !s.sleep && !s.floor && id !== 'driver') {
      // Inertial forward lurch: standing passengers snap forward in unison toward travel dir
      ov.facing = bk.dir < 0 ? 'side_left' : 'side_right';
      ov.brakeLean = 19 * bk.whip;
      ov.headTilt = (ov.headTilt ?? 0) + 10 * bk.whip;
      ov.brakeDx = 24 * bk.dir * bk.whip;
      if (bk.whip > 0.25) ov.expr = 'shocked';
    }
    return ov;
  }
  /** the small life of a face: the eyes jump a little from point to point, now and then the brows lift or knit */
  const MICRO = { neutral: [0.13, 1], talking: [0.13, 1], happy: [0.12, 1], angry: [0.05, -1], determined: [0.05, -1], annoyed: [0.09, -1], sad: [0.07, 0.6], crying: [0.05, 0.6], worried: [0.24, -0.7], scared: [0.3, 0.8], confused: [0.22, -0.8], shy: [0.18, 0.6], sick: [0.05, -0.5], shocked: [0.05, 0], surprised: [0.08, 0.4], smug: [0.08, 0.8], wink: [0.05, 0.9] };
  function microFace(b, id, ov, expr, c, isSp) {
    const [amp, lift] = MICRO[expr] ?? [0.1, 0.8], sd = id.length * 7.1 + id.charCodeAt(0) + id.charCodeAt(id.length - 1) * 3.3, step = 0.92, q = c.T / step + hash(sd), k = Math.floor(q);
    const spot = (n, z) => hash(n * 12.9 + sd + z) < 0.35 ? 0 : (hash(n * 7.7 + sd * 1.3 + z) - 0.5) * 2, j = sm((q - k) * step / 0.06);      // a jump takes 2 frames, then the eyes rest
    ov.eyeDx = +(nums(spot(k - 1, 1), spot(k, 1), j) * amp).toFixed(3); ov.eyeDy = +(nums(spot(k - 1, 2), spot(k, 2), j) * amp * 0.8).toFixed(3);
    const per = 2.9, bq = c.T / per + hash(sd * 2.1), bk = Math.floor(bq), bt = (bq - bk) * per - hash(bk * 3.1 + sd) * 1.6, on = hash(bk * 5.3 + sd * 0.7) < 0.6 ? sm(bt / 0.14) * sm((1.05 - bt) / 0.4) : 0;
    let i = on * lift * 2.3, o = on * lift * (lift > 0 ? 1.5 : -0.5);
    if (isSp && ov.spk !== undefined) { const st0 = strokeAt(ov.spk, c.T, b.T0); if (st0) { i += st0.e * (lift < 0 ? -1.8 : 1.8); o += st0.e * (lift < 0 ? 0.6 : 1.7); } }    // the brows lean on the stressed word too
    if (i || o) ov.browMicro = [+i.toFixed(2), +o.toFixed(2)];
  }
  // Head movement while talking, by mood. nod = lean on a stressed word, sway = slow idle drift, tilt = head tilt on a stressed word,
  // low = head held down (px), lookY = eyes lowered. Beat "talk": still | low | calm | normal | lively overrides the mood.
  const HEADTALK = {
    still:  { nod: 0,    sway: 0,    tilt: 0,    low: 0,    lookY: 0 },
    low:    { nod: 0.12, sway: 0.05, tilt: 0.1,  low: 3.5,  lookY: 0.55 },
    calm:   { nod: 0.5,  sway: 0.12, tilt: 0.25, low: 0,    lookY: 0 },
    normal: { nod: 1.2,  sway: 0.28, tilt: 0.55, low: 0,    lookY: 0 },
    lively: { nod: 2.1,  sway: 0.55, tilt: 1.0,  low: -0.5, lookY: 0 },
  };
  const HEADTALK_BY_EXPR = { possessed: 'still', sad: 'low', crying: 'low', ashamed: 'low', guilty: 'low', shy: 'low', worried: 'calm', scared: 'calm', confused: 'calm', sleepy: 'calm', sick: 'low', cry: 'low', relieved: 'calm', love: 'calm', smile: 'normal', talking: 'normal', determined: 'normal', annoyed: 'normal', neutral: 'normal', happy: 'normal', smug: 'normal', wink: 'calm', angry: 'lively', excited: 'lively', laughing: 'lively', surprised: 'lively', shocked: 'lively' };
  P.talkStyle = (expr, over) => HEADTALK[over] || HEADTALK[HEADTALK_BY_EXPR[expr]] || HEADTALK.normal;
  function drawChar(b, id, st, c, lt) {
    const o = chars[id], k = b.kit, s = st[id];
    if (!s.vis) return '';
    const a = b.anim, isSp = id === b.speaker;
    const ov = computePose(b, id, st, c, lt);
    const expr = ov.expr;
    const lookTo = s.look ?? (b.speaker && !isSp && st[b.speaker]?.vis ? b.speaker : isSp && b.listener ? b.listener : null);
    const floorBlend = s.mat ?? (s.floor ? 1 : 0);
    if (!b.newScene && b.prevBeat && b.prevBeat.s1[id]?.vis && lt < 0.5 && !s.seg && !s.walking && !s.ride && !s.carried) { // carry the pose over from the beat before
      const pb = b.prevBeat, prevLt = Math.max(0, D(pb) - 0.02), ps = stateAt(pb, prevLt);
      if (ps[id]?.vis && ps[id].view === s.view) {
        const pOv = computePose(pb, id, ps, { ...c, T: pb.T1 - 0.02, ta: -1 }, prevLt), tB = sm(lt / 0.3);
        for (const p of ['poseL', 'poseR']) { const l0 = angOf(pOv[p]), l1 = angOf(ov[p]); if (pOv[p] !== ov[p]) ov[p] = [l0[0] + (l1[0] - l0[0]) * tB, l0[1] + (l1[1] - l0[1]) * tB]; }
        // a turn: the eyes go first, then the head, the body last
        const eyesW = sm(lt / 0.15), headW = sm((lt - 0.04) / 0.36), bodyW = sm((lt - 0.08) / 0.4), pace = { look: eyesW, lookY: eyesW, lidAdd: eyesW, faceTurn: headW, yaw: bodyW, lean: bodyW }, far = Math.abs((ov.faceTurn ?? 0) - (pOv.faceTurn ?? 0));
        for (const n of ['headTilt', 'headDx', 'headDy', 'lean', 'faceTurn', 'yaw', 'look', 'lookY', 'lidAdd']) if (typeof (pOv[n] ?? 0) === 'number' && typeof (ov[n] ?? 0) === 'number' && (pOv[n] ?? 0) !== (ov[n] ?? 0)) ov[n] = (pOv[n] ?? 0) + ((ov[n] ?? 0) - (pOv[n] ?? 0)) * (pace[n] ?? tB);
        if (far > 0.4) { const arc = Math.sin(Math.PI * clamp((lt - 0.04) / 0.36)); ov.headDy = (ov.headDy ?? 0) + 2.4 * arc; if (arc > 0.82) ov.blink = true; }
      }
    }
    const physOn = SPraw.physics !== false && b.physics !== false;
    const bkD = brakeAt(b, lt);
    ov.drag = dragOf(b, id, lt) + (ov.swing ?? 0) + (physOn ? PH.secondaryLag(c.T, s.vel ?? 0, bkD ? lt - bkD.at : -1, 'tie') : 0); delete ov.swing;
    // draw
    const ageScale = o.__scale ?? (o.age === 'toddler' ? 0.58 : (o.age === 'child' || ['boy', 'kid', 'child'].includes(o.role)) ? 0.76 : 1);
    const sc = k.sc * (s.zScale ?? 1);   // the age scale is applied exactly once, below
    const baseFloor = groundY(k, s);
    if (o.__animal) {
      const mouth = isSp && P.mouthOf(spkOf(id, b), c.ta, c.gap); const fl = s.walking ? s.dir : (lookTo && st[lookTo] ? Math.sign(st[lookTo].x - s.x) : (s.x < k.bw / 2 ? 1 : -1));
      return g(animal({ species: o.species, color: o.color, spots: o.spots, t: c.T, seed: id.length, flip: fl || 1, expr: ['happy', 'sad', 'angry', 'surprised', 'sleepy', 'worried', 'scared', 'crying'].includes(expr) ? expr : 'neutral', mouth: !!mouth && mouth !== 'line', walk: s.walking ? s.phase * 2 * Math.PI : undefined }), `translate(${s.x} ${baseFloor + 6}) scale(${sc * 0.8 * ageScale})`);
    }
    const prof0 = o.bodyProfile ?? BODY_PROFILES.default;
    const isPoss = !!(b.possessed && [].concat(b.possessed).includes(id));
    const prof = isPoss ? BODY_PROFILES.possessed : prof0;
    const tEff = prof.steppedFps > 0 ? Math.floor(c.T * prof.steppedFps) / prof.steppedFps : c.T;
    ov.calmMotion = ['sad', 'crying', 'cry', 'sick', 'worried', 'scared', 'shy', 'sleepy', 'possessed'].includes(expr) || ['low', 'still', 'calm'].includes(b.talk) || ['sad', 'memory', 'sparse'].includes(b.sc.mood);
    ov.breathRate = (prof.breathRate ?? 1) * (ov.calmMotion ? 0.72 : 1);
    ov.breathAmp = (prof.breathAmp ?? 1) * (ov.calmMotion ? 0.42 : 1);
    if (prof.noBlink || s.uncanny) { ov.blink = false; }
    else if (b.speaker && !s.sleep) {
      const sp = spkOf(b.speaker, b);
      if (blinksAt(sp, c.T, isSp ? 0 : 0.12) && (prof.blinkRate ?? 1) > 0 && hash(Math.floor(c.T * 0.7) + id.length * 13) <= clamp(prof.blinkRate ?? 1, 0, 1)) ov.blink = true;
    }
    if (prof.headDroop) ov.headDy = (ov.headDy ?? 0) + prof.headDroop;
    if (prof.headTiltBias) ov.headTilt = (ov.headTilt ?? 0) + prof.headTiltBias * flipOf(id);
    if (prof.tremble && (isPoss || ['scared', 'worried', 'crying', 'sick'].includes(expr))) {
      ov.headDx = (ov.headDx ?? 0) + Math.sin(tEff * 23 + id.length) * prof.tremble * 1.4;
      ov.headTilt = (ov.headTilt ?? 0) + Math.cos(tEff * 19 + id.length) * prof.tremble * 0.9;
    }
    if (isSp) {
      ov.spk = spkOf(id, b);
      ov.stress = 1;                                                                  // tells the drawing that the head follows the words, not a shake
      { // runs on between the words too, so the head never jumps
        const sk = strokeAt(ov.spk, c.T, b.T0), pulse = sk ? Math.sin(Math.PI * clamp((c.T - sk.x.te + 0.06) / 0.4)) * sk.x.k : 0;   // a small nod on the word that is leaned on
        const tk = P.talkStyle(expr, b.talk);                                       // how much the head moves while talking depends on the mood (or the beat's "talk")
        ov.headDy = (ov.headDy ?? 0) + tk.nod * pulse * (prof.headNodScale ?? 1) + tk.low;   // scaled by character archetype
        if (tk.lookY) ov.lookY = Math.max(ov.lookY ?? 0, tk.lookY);
        ov.headTilt = (ov.headTilt ?? 0) + Math.sin(tEff * 1.7 + id.length) * tk.sway * (prof.headSwayScale ?? 1) + (flipOf(id) * tk.tilt * pulse * (prof.headNodScale ?? 1));
      }
    }
    if (s.sleep && s.lie) ov.exprOverride = { ...ov.exprOverride, lid: 0.95 };
    if (SPraw.micro !== false && b.micro !== false && !s.sleep && !isPoss && !s.uncanny) microFace(b, id, ov, expr, c, isSp);
    const y = baseFloor + floorBlend * 34 * sc * ageScale;
    let view = s.view, vdir = s.dir;
    if (view === 'front' && !s.seg) { // "facing" of the beat turns the whole body
      if (ov.facing === 'back') view = 'back';
      if (ov.facing === 'side_left' || ov.facing === 'side_right') { view = 'side'; vdir = ov.facing === 'side_left' ? -1 : 1; ov.rig = M.RIG[M.POST[s.post]]; }
    }
    if (view === 'side' || view === 'back') { delete ov.facing; delete ov.faceTurn; delete ov.yaw; }
    const pushDx = c.pushMap?.[id]?.dx ?? 0, pushLn = c.pushMap?.[id]?.lean ?? 0;
    if (pushLn) ov.lean = (ov.lean ?? 0) + pushLn;
    if (view === 'side') { if ((ov.lean || ov.brakeLean) && ov.rig && !s.walking && Math.abs(ov.rig.torso) < 40) ov.rig = { ...ov.rig, torso: ov.rig.torso + clamp((ov.lean ?? 0) * vdir + (ov.brakeLean ?? 0), -26, 26) }; delete ov.look; delete ov.lean; }
    const cx = s.x + (ov.brakeDx ?? 0) + pushDx;
    const drawFn = view === 'side' ? (oo) => L.characterSide(oo, vdir < 0 ? 'left' : 'right') : view === 'back' ? L.characterBack : F.character;
    const sq = (inner, px, py) => Math.abs((s.squash ?? 1) - 1) < 0.005 ? g(inner, `translate(${px.toFixed(2)} ${py.toFixed(2)})`) : g(inner, `translate(${px.toFixed(2)} ${py.toFixed(2)}) scale(${s.squash.toFixed(3)} 1)`);
    let svg = '';
    if (k.reflect && !s.floor && !s.bedK && !s.elev && !s.ride && !s.mounting) {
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
    if ((s.floor || s.mat > 0.02) && !k.noFloorMat) svg += g(ell(0, 14, 134, 16, '#2b211b', { stroke: 'none', op: 0.16 }) + rect(-120, -24, 240, 40, '#d9c38e', { sw: 2.6, rx: 4 }) + [...Array(10)].map((_, i) => line(-110 + i * 24, -22, -110 + i * 24, 14, { stroke: '#a88f58', sw: 1.4 })).join(''), `translate(${s.x} ${baseFloor + 4}) scale(${sc * ageScale})`, { op: s.mat !== undefined && s.mat < 1 ? +s.mat.toFixed(2) : undefined });
    if ((s.sit || s.seat) && !s.floor && !s.seatOn && !(view === 'side' && s.carried)) svg += g(ell(0, 2, 62, 12, '#2b211b', { stroke: 'none', op: 0.18 }) + rect(-48, -78, 96, 14, '#8a5634', { rx: 3 }) + line(-40, -64, -40, -4, { stroke: '#5e3820', sw: 6 }) + line(40, -64, 40, -4, { stroke: '#5e3820', sw: 6 }), `translate(${s.x} ${baseFloor}) scale(${sc * ageScale})`);
    const lit = litOf(b), shV = LT.groundShadow(E.shadowVec(b.sc.time ?? locs[b.sc.location].time ?? 'day'), lit, s.x);
    const cLight = lit ? LT.charLight(lit, cx) : null;
    const cWind = windOf(b, c.T);
    if (s.floor && view !== 'side') { // cross-legged on the mat: the lap is part of the figure, so hands and props rest ON it
      ov.floorSit = true;
      const sewing = a.some(x => x.type === 'sew' && x.id === id);
      const c0 = [o.lungi, o.skirt, o.pajama, o.bottom === 'shorts' ? o.skin : null, o.top].find(x => typeof x === 'string' && x.startsWith('#')) ?? '#c9352b';
      ov.lapSvg = L.lap({ color: c0, border: o.border, skin: o.skin, light: cLight }) + (sewing ? L.drapedKantha() : '');
    }
    const activeZ = (k.anchors?.().zones ?? []).find(z => z.id === s.zone || ((s.elev ?? 0) < -12 && z.elev < 0 && s.x >= z.x - 24 && s.x <= z.x2 + 24));
    const pitClip = activeZ && activeZ.clipBottom && (s.elev ?? 0) < -8;
    if (b.envState?.idCardOnDesk) ov.idCard = false;
    const actorOpts = { ...ov, __draw: drawFn, light: cLight, wind: cWind, seed: (id.length * 7.3 + (id.charCodeAt(0) || 0) * 0.41), ...(lit ? {} : { noCel: true, noRim: true }), shDx: shV.dx, shSc: shV.sc, shOp: shV.op, noShadow: s.floor || s.sit || s.seat || s.bedK > 0 || !!s.ride || !!s.mounting || s.carried > 0.1 || !!activeZ?.occlude };
    if (c.only) actorOpts.only = c.only;
    const actorSvg = LT.wrap(sq(P.actor(o, actorOpts, c, 0, 0, sc * ageScale / (o.__scale ?? 1), (id.length * 7) % 11), cx, y), lit, cx, 9 * sc * ageScale, L.uid, { skipCel: !!cLight });
    if (!c.only && (c.gripPts || c.avoidPts) && view !== 'back') {
      const uTot = sc * ageScale, rad = Math.PI / 180;
      const P_STD = { stretch: [152, 168], wave: [140, 168], hold: [14, -70], point: [78, 88], present: [68, 74] };
      const handPt = (poseVal, sideSign) => {
        const [b1, b2] = Array.isArray(poseVal) ? poseVal : (P_STD[poseVal] ?? [8, 4]);
        const isSide = view === 'side', a1 = isSide ? Math.abs(b1) : b1, a2 = isSide ? Math.abs(b2) : b2;
        if (a1 < 115) return null;
        const armSc = o.armScale ?? 1, L1 = 42 * armSc, L2 = 38 * armSc;
        let lx, ly;
        if (isSide) {
          const rig = ov.rig ?? M.RIG.stand, sd = vdir < 0 ? -1 : 1;
          const isNear = sd > 0 ? (sideSign > 0) : (sideSign < 0);
          const sx = isNear ? -sd * 2 : sd * 3, sy = -186 + 15;
          const ex = sx + sd * Math.sin(a1 * rad) * L1, ey = sy + Math.cos(a1 * rad) * L1;
          const hx = ex + sd * Math.sin(a2 * rad) * L2, hy = ey + Math.cos(a2 * rad) * L2 + 2;
          const rotT = (rig.torso ?? 0) * sd * rad, dy = hy - M.JY;
          lx = (rig.jx ?? 0) * sd + hx * Math.cos(rotT) - dy * Math.sin(rotT);
          ly = M.JY + (rig.drop ?? 0) + hx * Math.sin(rotT) + dy * Math.cos(rotT) + (rig.y ?? 0);
        } else {
          const lift = ov.sitLift ?? (ov.sit ? 58 : 0);
          const fg = !ov.sit && ov.fg ? ov.fg : null;
          const fgN = fg ? 2 * Math.PI * fg.p : 0;
          const bounce = ov.walk !== undefined && !ov.sit ? -Math.abs(Math.sin(ov.walk)) * 6.5 : fg ? (2 + (fg.G.run ? 7 : 2.4) * Math.cos(2 * fgN)) * fg.k + (fg.G.crouch ?? 0) : 0;
          const yaw = clamp(ov.yaw ?? 0, -1, 1), ay = Math.abs(yaw), cx0 = yaw * 11, tw = (o.torsoW ?? 58) * (1 - 0.22 * ay);
          const shoulderY = -186 + lift + bounce;
          const sx = sideSign < 0 ? (cx0 - tw * (0.50 - (yaw < 0 ? 0.08 * ay : 0.02 * ay))) : (cx0 + tw * (0.50 - (yaw > 0 ? 0.08 * ay : 0.02 * ay)));
          const sy = shoulderY + (sideSign < 0 ? (yaw < 0 ? 2.5 * ay : -1.0 * ay) : (yaw > 0 ? 2.5 * ay : -1.0 * ay));
          const ex = sx + sideSign * Math.sin(a1 * rad) * L1, ey = sy + Math.cos(a1 * rad) * L1;
          let hx = ex + sideSign * Math.sin(a2 * rad) * L2, hy = ey + Math.cos(a2 * rad) * L2 + 2;
          const lean = ov.lean ?? 0;
          if (Math.abs(lean) > 0.1) {
            const rl = lean * rad, dy = hy + 92;
            const nx = hx * Math.cos(rl) - dy * Math.sin(rl), ny = -92 + hx * Math.sin(rl) + dy * Math.cos(rl);
            hx = nx; hy = ny;
          }
          lx = hx; ly = hy;
        }
        return { x: cx + lx * (s.squash ?? 1) * uTot, y: y + ly * uTot, sc: uTot };
      };
      for (const [sdn, pk, hk] of [[-1, 'poseL', 'handL'], [1, 'poseR', 'handR']]) {
        const pt = handPt(ov[pk], sdn);
        if (!pt) continue;
        if (ov[hk] === 'grip' && c.gripPts) c.gripPts.push({ id, side: sdn, ...pt });
        else if (c.avoidPts) c.avoidPts.push({ id, side: sdn, ...pt });
      }
    }
    if (c.only) return actorSvg;
    if (pitClip) {
      const cpId = L.uid('zclip'), clipTop = -400, clipBot = (activeZ.rimY ?? (k.floor - 90)) + 52;
      svg += `<clipPath id="${cpId}"><rect x="${Math.round(activeZ.x - 160)}" y="${clipTop}" width="${Math.round((activeZ.x2 - activeZ.x) + 320)}" height="${Math.round(clipBot - clipTop)}"/></clipPath>` + g(actorSvg, null, { clip: `url(#${cpId})` });
    } else {
      svg += actorSvg;
    }
    return svg;
  }
  function bubbleScreen(b, st, cm, c, rectOut = null) {
    // speech bubble in SCREEN space above the speaker's head, never cut off
    if (!b.speaker || SPraw.bubbles === false) return '';
    const si = voice ? null : b.sentIdx;
    const k = b.kit, o = chars[b.speaker], s = st[b.speaker];
    if (!s || !s.vis) return '';
    const sents = voice ? (b.sent ? [...Array(b.sent[1] - b.sent[0] + 1)].map((_, i) => b.sent[0] + i) : []) : (si !== undefined ? [si] : []);
    let out = '';
    for (const i of sents) {
      const S1 = P.SENTS[i]; const al = !S1 || S1.tag ? 0 : P.sentAlpha(i, c.T, 0.5); if (!(al > 0)) continue;
      const bubCfg = (typeof SPraw.bubbles === 'object' && SPraw.bubbles) ? SPraw.bubbles : (SPraw.bubble ?? {});
      const compact = !!bubCfg.compact, noBg = !!bubCfg.transparent;
      const lines = F.wrap(S1.t, compact ? (VERT ? 18 : 24) : (VERT ? 24 : 30));
      const size = compact ? (VERT ? 23 : 26) : (VERT ? 34 : 36);
      const w = Math.max(...lines.map(l => l.length)) * size * 0.52 + (compact ? 42 : 60), h = lines.length * size * 1.32 + size * 0.62;
      const top = o.__animal ? k.floor - k.sc * 0.8 * 140 : headY(k, b.speaker, s) - 36 * unitOf(k, b.speaker, s);
      const hx = (headX(k, b.speaker, s) - cm.x) * cm.z + OUT_W / 2, hy = (top - cm.y) * cm.z + OUT_H / 2;
      const sideBias = compact ? (hx < OUT_W * 0.45 ? -40 : hx > OUT_W * 0.55 ? 40 : 0) : 0;
      let bx = clamp(hx + sideBias, w / 2 + 20, OUT_W - w / 2 - 20), by = clamp(hy - 24, h + 30, OUT_H - (VERT ? 220 : 80)), tail = clamp(hx - bx, -w / 2 + 24, w / 2 - 24);
      if (by - h < 20) { by = h + 30; tail = clamp(hx - bx, -w / 2 + 30, w / 2 - 30); }
      if (hx < -80 || hx > OUT_W + 80) { by = h + 40; tail = 0; }
      if (!VERT && !o.__animal && ['close', 'extreme'].includes(b.shot)) { // no room above a big face: the bubble goes beside it, tail towards the mouth
        const px = unitOf(k, b.speaker, s) * cm.z, fy = (headY(k, b.speaker, s) - cm.y) * cm.z + OUT_H / 2, half = 36 * px;
        if (by > fy - 36 * px && bx + w / 2 > hx - half && bx - w / 2 < hx + half) {
          const sd = OUT_W - hx >= hx ? 1 : -1; bx = clamp(hx + sd * (half + 34 + w / 2), w / 2 + 24, OUT_W - w / 2 - 24);
          by = clamp(fy + 6 * px, h + 30, OUT_H - 80); tail = -sd * (w / 2 - 34);
        }
      }
      const p = back((c.T - A(S1.s) + 0.05) / 0.22), outA = al;
      const emo = (b.face && b.face[b.speaker]) ?? b.emotion ?? 'neutral';
      const style = b.bubbleStyle ?? b.style ?? (['angry', 'shocked'].includes(emo) ? 'angry' : b.anim.some(x => x.type === 'think') ? 'thought' : b.anim.some(x => ['phone', 'scroll_phone'].includes(x.type)) ? 'phone' : ['shy', 'scared'].includes(emo) ? 'whisper' : 'normal');
      out += g(F.bub(0, 0, lines, { size, w, tail, style, ...(noBg ? { bg: 'rgba(255,252,244,0.82)' } : {}) }), `translate(${bx} ${by}) scale(${0.6 + 0.4 * p})`, { op: Math.min(clamp(p * 2), outA) });
      if (rectOut) rectOut.push([bx - w / 2, by - h, bx + w / 2, by]);
    }
    return out;
  }
  function drawInsert(b, c) {
    const ins = b.insert, lt = c.T - b.T0, z = 1 + 0.08 * eio(lt / D(b));
    const cx = OUT_W / 2, cy = OUT_H / 2, scF = VERT ? 0.9 : 1;
    let s = `<rect width="${OUT_W}" height="${OUT_H}" fill="${ins.bg ?? '#4a3426'}"/><circle cx="${cx}" cy="${cy + 20}" r="${VERT ? 680 : 760}" fill="url(#insGlow)"/>`;
    if (ins.type === 'photo') s += g(portrait(L, F.K.clean(chars[ins.of]), { deceased: !!ins.deceased, id: b.si + '_' + b.bi }), `translate(${cx} ${cy}) scale(${1.7 * scF})`);
    else if (ins.type === 'money') s += S.taka(cx, cy + 20, 2.4 * scF, ins.value ?? '১০০', ins.color ?? '#8ea6c9');
    else if (ins.type === 'text' || ins.type === 'letter') s += g(rect(-420, -260, 840, 520, '#fbf8f0', { sw: 3, rx: 6 }) + F.wrap(String(ins.value ?? ''), 24).map((l, i, arr) => text(0, -20 * arr.length + i * 74 + 20, l, { size: 54 })).join(''), `translate(${cx} ${cy}) scale(${scF}) rotate(-1.5)`);
    else if (ins.type === 'clock') s = `<rect width="${OUT_W}" height="${OUT_H}" fill="#d9c6a0"/>` + S.wallClock(cx, cy, 320 * scF, (ins.from ?? 9) + lt * (ins.speed ?? 1.5), (lt * (ins.speed ?? 1.5) * 60) % 60);
    else if (ins.type === 'object') s += g((PROPS[ins.prop] ?? PROPS.money)({ value: ins.value, color: ins.color, full: ins.full, empty: ins.empty, off: ins.off, wedding: ins.wedding, t: clamp(lt / Math.max(0.1, D(b))) }), `translate(${cx} ${cy + 40}) scale(${(ins.scale ?? 4) * scF})`);
    else if (ins.type === 'image') {
      const href = E.resolveImage(ins.src ?? ins.image, base).href;
      s = `<rect width="${OUT_W}" height="${OUT_H}" fill="#0f0b08"/>` + (href ? `<image href="${href}" x="0" y="0" width="${OUT_W}" height="${OUT_H}" preserveAspectRatio="xMidYMid slice"/>` : '');
    }
    else if (ins.type === 'sms_scam' || ins.type === 'sms_edit' || ins.type === 'sms_trap') {
      const pW = VERT ? 640 : 480, pH = VERT ? 1040 : 780, pX = -pW / 2, pY = -pH / 2;
      const isEdit = ins.type === 'sms_edit', isTrap = ins.type === 'sms_trap';
      const sender = ins.from ?? (isTrap ? '017YY-YYYYYY' : '017XX-XXXXXX');
      const amt = ins.amount ?? (isTrap || isEdit ? 'Tk 1,00,000.00' : 'Tk 50,000.00');
      const flash = isEdit ? Math.max(0, Math.sin(lt * 8)) : 0;
      let ui = rect(pX - 10, pY - 10, pW + 20, pH + 20, '#181c24', { rx: 46, sw: 6 }) +
        rect(pX, pY, pW, pH, '#f8fafc', { rx: 36, sw: 3 }) +
        rect(pX, pY, pW, 110, isEdit ? '#1d3557' : '#e2136e', { rx: 28, sw: 0 }) +
        rect(-70, pY + 14, 140, 14, '#0f172a', { rx: 7, stroke: 'none' }) +
        `<text x="0" y="${pY + 76}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="800" font-size="36" fill="#ffffff">${isEdit ? '✏️ Edit &amp; Forward SMS' : '📩 Messages'}</text>`;
      // Sender pill + red highlight arrow
      ui += rect(pX + 36, pY + 145, pW - 72, 92, '#fee2e2', { rx: 16, stroke: '#d62828', sw: 3.5 });
      ui += `<text x="0" y="${pY + 185}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="700" font-size="24" fill="#991b1b">From (নরমাল নাম্বার!):</text>`;
      ui += `<text x="0" y="${pY + 222}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="900" font-size="32" fill="#d62828">${sender}</text>`;
      // Red arrow pointing to sender
      ui += L.path(`M ${pX - 55} ${pY + 190} L ${pX + 20} ${pY + 190}`, 'none', { stroke: '#d62828', sw: 10 }) +
        L.path(`M ${pX + 5} ${pY + 172} L ${pX + 30} ${pY + 190} L ${pX + 5} ${pY + 208} Z`, '#d62828', { stroke: 'none' });
      // Message bubble
      ui += rect(pX + 36, pY + 275, pW - 72, isEdit ? 340 : 320, '#ffffff', { rx: 20, stroke: '#cbd5e1', sw: 3 });
      if (isEdit) {
        ui += `<text x="0" y="${pY + 340}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="700" font-size="28" fill="#94a3b8" text-decoration="line-through">Tk 50,000.00</text>`;
        ui += `<text x="0" y="${pY + 415}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="900" font-size="44" fill="#2a9d8f">Tk 1,00,000.00</text>`;
        ui += `<text x="0" y="${pY + 475}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="600" font-size="26" fill="#334155">You have received ${amt}</text>`;
        ui += `<text x="0" y="${pY + 515}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="600" font-size="24" fill="#64748b">Ref: ভুল করে ১ লাখ!</text>`;
        // SEND button
        ui += rect(-130, pY + 670, 260, 88, flash > 0.4 ? '#38d364' : '#2a9d8f', { rx: 22, sw: 4 });
        ui += `<text x="0" y="${pY + 728}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="900" font-size="38" fill="#ffffff">SEND ➤</text>`;
      } else {
        ui += `<text x="0" y="${pY + 350}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="700" font-size="30" fill="#1e293b">You have received</text>`;
        ui += `<text x="0" y="${pY + 425}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="900" font-size="46" fill="${isTrap ? '#d62828' : '#15803d'}">${amt}</text>`;
        ui += `<text x="0" y="${pY + 485}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="600" font-size="26" fill="#475569">from ${sender}</text>`;
        ui += `<text x="0" y="${pY + 545}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="700" font-size="24" fill="#d62828">⚠️ bKash থেকে আসেনি!</text>`;
      }
      s = `<rect width="${OUT_W}" height="${OUT_H}" fill="${ins.bg ?? '#1d232a'}"/>` + g(ui, `translate(${cx} ${cy})`);
    }
    else if (ins.type === 'punchline_card' || ins.type === 'warning_outro') {
      const isWarn = ins.type === 'warning_outro';
      const lines = F.wrap(String(ins.value ?? ''), VERT ? 18 : 28), sz = VERT ? 56 : 62, lh = sz * 1.38;
      s = `<rect width="${OUT_W}" height="${OUT_H}" fill="${isWarn ? '#1d232a' : '#264653'}"/>` +
        rect(60, cy - 260, OUT_W - 120, 520, isWarn ? '#d62828' : '#f4f1de', { rx: 28, sw: 6 }) +
        lines.map((l, i) => `<text x="${cx}" y="${cy - ((lines.length - 1) * lh) / 2 + i * lh + 20}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="900" font-size="${sz}" fill="${isWarn ? '#ffffff' : '#2b211b'}">${l}</text>`).join('');
    }
    else if (ins.type === 'card') {
      const lines = F.wrap(String(ins.value ?? ''), VERT ? 20 : 34), sz = VERT ? 52 : 64, lh = sz * 1.35;
      s = `<rect width="${OUT_W}" height="${OUT_H}" fill="#0f0b08"/>` + g(lines.map((l, i) => text(cx, cy - ((lines.length - 1) * lh) / 2 + i * lh + 16, l, { size: sz, fill: '#e9dcc0' })).join(''), null, { op: Math.min(sm(lt / 0.4), sm((D(b) - lt) / 0.35)) });
    }
    else if (ins.type === 'vip_sticker') {
      const peel = 18 + Math.sin(lt * 5) * 4;
      s = `<rect width="${OUT_W}" height="${OUT_H}" fill="#172d52"/>` +
        `<rect x="0" y="${cy - 360}" width="${OUT_W}" height="120" fill="#e63946"/>` +
        `<rect x="0" y="${cy - 240}" width="${OUT_W}" height="28" fill="#f8fafc"/>` +
        `<path d="M 60 ${cy - 60} L 220 ${cy - 90} M 780 ${cy + 230} L 960 ${cy + 210}" stroke="#3e5678" stroke-width="6" opacity="0.55"/>` +
        g(
          rect(-420, -165, 840, 330, '#e2e8f0', { rx: 14, sw: 5, stroke: '#2b211b' }) +
          text(185, -70, 'LOCAL', { size: 78, fill: '#334155' }) +
          F.path(`M -420 -165 L 330 -165 L 420 ${-165 + 90 + peel} L 420 165 L -420 165 Z`, '#ffd166', { sw: 5, stroke: '#2b211b' }) +
          rect(-400, -145, 700, 118, '#d62828', { rx: 12, sw: 4, stroke: '#2b211b' }) +
          text(-50, -68, 'VIP DIRECT SITTING', { size: 52, fill: '#ffffff' }) +
          text(0, 42, 'SERVICE', { size: 54, fill: '#1d232a' }) +
          rect(-330, 82, 660, 58, '#1d3557', { rx: 12, sw: 3 }) +
          text(0, 122, 'মিরপুর ১০ ↔ ফার্মগেট', { size: 36, fill: '#ffd166' }) +
          F.path(`M 330 -165 Q 345 ${-100 + peel} 420 ${-75 + peel} L 330 -165 Z`, '#f4a261', { sw: 4, stroke: '#2b211b' }),
          `translate(${cx} ${cy + 10}) scale(${VERT ? 0.94 : 1.05}) rotate(-2)`
        );
    }
    else if (ins.type === 'window_mirpur10' || ins.type === 'window_metro') {
      const isMetro = ins.type === 'window_metro';
      const trainX = isMetro ? ((lt * 490 + 180) % 1900) - 700 : -999;
      let win = `<rect width="${OUT_W}" height="${OUT_H}" fill="#b8c9ce"/>`;
      // City buildings behind viaduct
      for (let i = 0; i < 5; i++) {
        const bx = 40 + i * 210, bh = 280 + ((i * 67) % 160);
        win += rect(bx, cy + 80 - bh, 188, bh, ['#cbb294', '#9cb2c6', '#c9a48d', '#b6c5b3', '#d4c39a'][i % 5], { sw: 2 });
        for (let wy = cy + 100 - bh; wy < cy + 45; wy += 48) for (let wx = bx + 22; wx < bx + 160; wx += 46) win += rect(wx, wy, 24, 26, '#6c8ca4', { stroke: 'none' });
      }
      // Elevated Dhaka Metro Rail Viaduct + T-Piers
      win += rect(0, cy - 460, OUT_W, 46, '#8d97a3', { sw: 3 });
      for (const px of [240, 810]) {
        win += F.path(`M ${px - 60} ${cy - 414} L ${px + 60} ${cy - 414} L ${px + 36} ${cy - 372} L ${px - 36} ${cy - 372} Z`, '#96a0ac', { sw: 2.4 });
        win += rect(px - 28, cy - 372, 56, 460, '#7a8490', { sw: 2.6 });
      }
      if (isMetro) {
        let metro = '';
        for (let car = 0; car < 2; car++) {
          const cx0 = car * 390;
          metro += rect(cx0, cy - 524, 382, 64, '#f8fafc', { rx: 16, sw: 3.5, stroke: '#1e293b' });
          metro += rect(cx0 + 6, cy - 478, 370, 13, '#15803d', { stroke: 'none' }) + rect(cx0 + 6, cy - 512, 370, 6, '#e63946', { stroke: 'none' });
          for (let wx = cx0 + 26; wx < cx0 + 340; wx += 56) metro += rect(wx, cy - 506, 40, 22, '#38bdf8', { rx: 5, sw: 1.8 });
        }
        win += g(metro, `translate(${trainX} 0)`);
      }
      // Asphalt road & Bumper-to-Bumper Stuck Mirpur-10 Vehicles!
      win += rect(0, cy + 70, OUT_W, 560, '#50565f', { sw: 3 });
      for (let dx = 40; dx < OUT_W; dx += 180) win += rect(dx, cy + 280, 100, 10, '#f1ece0', { stroke: 'none', op: 0.72 });
      // Prominent "মিরপুর ১০ গোলচত্বর" Signboard positioned cleanly ABOVE window divider bar (y = cy-235)
      win += rect(cx - 210, cy - 115, 14, 185, '#475569', { sw: 2 }) + rect(cx + 196, cy - 115, 14, 185, '#475569', { sw: 2 });
      win += rect(cx - 245, cy - 230, 490, 118, '#15803d', { rx: 12, sw: 4, stroke: '#f8fafc' });
      win += text(cx, cy - 178, 'মিরপুর ১০ গোলচত্বর', { size: 40, fill: '#ffffff' }) + text(cx, cy - 134, 'Mirpur-10 Circle • ০ কিমি/ঘণ্টা', { size: 22, fill: '#ffd166' });
      // Stuck Upgraded Dhaka Vehicles: Red-Yellow Bus on right, Detailed Green-Yellow CNG & Commuter Motorcycle on left
      win += g(
        rect(0, 8, 480, 188, '#c93b3b', { rx: 18, sw: 3.5 }) + rect(0, 118, 480, 24, '#f2c94c', { stroke: 'none' }) +
        rect(80, -8, 290, 14, '#475569', { rx: 4, sw: 2 }) +
        rect(115, 14, 240, 26, '#fff8eb', { rx: 5, sw: 1.8 }) + text(235, 32, 'সদরঘাট ↔ গাজীপুর', { size: 16, fill: '#1e2838' }) +
        [30, 145, 260, 375].map(wx => rect(wx, 48, 88, 62, '#a8d4ed', { rx: 8, sw: 2.2 }) + F.path(`M ${wx + 12} 48 L ${wx + 42} 48 L ${wx + 24} 110 L ${wx + 8} 110 Z`, '#e0f2fe', { stroke: 'none', op: 0.45 })).join('') +
        rect(-8, 174, 496, 18, '#1e293b', { rx: 4, sw: 2 }) + rect(12, 144, 24, 22, '#fde047', { rx: 4, sw: 1.8 }) +
        circ(110, 198, 32, '#1b1f24', { sw: 2.6 }) + circ(110, 198, 15, '#94a3b8', { sw: 1.8 }) +
        circ(370, 198, 32, '#1b1f24', { sw: 2.6 }) + circ(370, 198, 15, '#94a3b8', { sw: 1.8 }),
        `translate(${cx + 25} ${cy + 95})`
      );
      // Detailed Green-Yellow Dhaka CNG Auto-Rickshaw with Safety Grille Cage, Windshield, Wiper, Headlight & Driver
      win += g(
        ell(120, 174, 122, 13, '#11151b', { stroke: 'none', op: 0.34 }) +
        F.path('M 14 78 Q 22 22 72 6 L 170 6 Q 214 14 234 56 L 238 148 L 12 148 Z', '#1e7a46', { sw: 3.2 }) +
        F.path('M 24 58 Q 62 2 145 4 Q 198 6 220 42 L 204 68 L 20 68 Z', '#e8b923', { sw: 2.6 }) +
        F.path('M 164 16 L 210 24 L 228 66 L 166 66 Z', '#bae6fd', { sw: 2.4 }) +
        line(188, 22, 206, 56, { stroke: '#1e293b', sw: 3 }) +
        rect(44, 72, 92, 62, '#1e293b', { rx: 6, sw: 2.6 }) +
        line(68, 72, 68, 134, { stroke: '#cbd5e1', sw: 3 }) + line(92, 72, 92, 134, { stroke: '#cbd5e1', sw: 3 }) + line(116, 72, 116, 134, { stroke: '#cbd5e1', sw: 3 }) +
        line(44, 102, 136, 102, { stroke: '#cbd5e1', sw: 2.8 }) +
        F.path('M 24 148 Q 52 108 82 148 Z', '#14532d', { sw: 2.4 }) + F.path('M 168 148 Q 196 108 226 148 Z', '#14532d', { sw: 2.4 }) +
        circ(234, 96, 12, '#fde047', { sw: 2.4 }) + rect(154, 76, 16, 14, '#e63946', { rx: 3, sw: 1.6 }) +
        circ(52, 152, 28, '#1b1f24', { sw: 2.8 }) + circ(52, 152, 13, '#94a3b8', { sw: 1.8 }) +
        circ(198, 152, 28, '#1b1f24', { sw: 2.8 }) + circ(198, 152, 13, '#94a3b8', { sw: 1.8 }),
        `translate(${cx - 460} ${cy + 204})`
      );
      // Detailed Commuter Motorcycle & Rider with Fuel Tank, Exhaust, Alloy Rims, Fairing, Jacket & Helmet
      win += g(
        ell(88, 106, 86, 11, '#11151b', { stroke: 'none', op: 0.32 }) +
        circ(30, 74, 29, '#1b1f24', { sw: 3 }) + circ(30, 74, 17, '#64748b', { sw: 2 }) + circ(30, 74, 6, '#e2e8f0', { sw: 1.4 }) +
        circ(146, 74, 29, '#1b1f24', { sw: 3 }) + circ(146, 74, 17, '#64748b', { sw: 2 }) + circ(146, 74, 6, '#e2e8f0', { sw: 1.4 }) +
        line(118, 22, 146, 74, { stroke: '#94a3b8', sw: 5.5 }) + line(30, 74, 78, 56, { stroke: '#334155', sw: 5 }) +
        rect(62, 46, 44, 28, '#475569', { rx: 5, sw: 2.4 }) +
        F.path('M 14 78 L 82 68 L 86 76 L 14 86 Z', '#cbd5e1', { sw: 2 }) +
        F.path('M 28 38 Q 62 32 82 40 L 116 32 Q 134 22 142 36 L 122 50 L 34 46 Z', '#c9352b', { sw: 2.6 }) +
        F.path('M 84 26 Q 108 16 126 30 L 118 46 L 82 44 Z', '#e63946', { sw: 2.4 }) +
        F.path('M 124 22 L 150 28 L 142 46 L 124 44 Z', '#1e293b', { sw: 2.4 }) + circ(148, 36, 8, '#fde047', { sw: 1.6 }) +
        F.path('M 52 24 L 68 -14 L 94 -12 L 84 26 Z', '#1d3557', { sw: 2.6 }) +
        F.path('M 88 -4 L 118 14 L 114 22 L 82 8 Z', '#1e3a8a', { sw: 2.2 }) +
        F.path('M 64 26 L 86 42 L 78 72 L 66 72 L 72 46 L 54 36 Z', '#334155', { sw: 2.4 }) +
        circ(82, -26, 17, '#1e293b', { sw: 2.6 }) + F.path('M 84 -32 L 100 -28 L 98 -18 L 82 -20 Z', '#38bdf8', { sw: 1.8 }),
        `translate(${cx - 172} ${cy + 272})`
      );
      // Bus window rubber frame & upper/lower interior trim
      s = win + `<rect x="0" y="0" width="${OUT_W}" height="150" fill="#c7d4de"/><rect x="0" y="${OUT_H - 230}" width="${OUT_W}" height="230" fill="#c7d4de"/>` +
        `<rect x="38" y="146" width="${OUT_W - 76}" height="${OUT_H - 376}" rx="34" fill="none" stroke="#1e2838" stroke-width="26"/>` +
        `<line x1="38" y1="${cy - 40}" x2="${OUT_W - 38}" y2="${cy - 40}" stroke="#3a4450" stroke-width="14"/>`;
    }
    if (ins.type !== 'card') s = g(s, `translate(${cx} ${cy}) scale(${z}) translate(${-cx} ${-cy})`);
    return s;
  }
  function drawBeat(b, c) {
    const lt = c.T - b.T0;
    if (b.insert) {
      let s = drawInsert(b, c);
      // the line spoken over an insert becomes a subtitle: P.subtitle below
      return s + (b.sc.memory ? memoryFX(1, OUT_W, OUT_H) : '');
    }
    const st = stateAt(b, lt), k = b.kit;
    if (Array.isArray(b.split) && b.split.length >= 2) {
      const [idA, idB] = b.split;
      const drawHalf = (id, locName, sideIdx) => {
        const lk = locName && locs[locName] ? kitFor({ location: locName, time: b.sc.time }) : k;
        const sitting = ['sit', 'floor', 'lie', 'kneel', 'kneel_sit', 'ground_sit', 'squat', 'sit_up'].includes(st[id]?.post);   // on the phone the half picture shows the upper body, standing
        const charObj = { ...(st[id] || {}), x: lk.bw / 2 - (VERT && sideIdx === 1 && Array.isArray(b.overlay) && b.overlay.some(o => (o.x ?? 0) > 620) ? 175 : 0), vis: true, ...(sitting ? { post: 'stand', sit: false, floor: false, lie: false, seatOn: null, bed: null, bedK: 0, elev: 0, rig: undefined, seg: null, view: 'front', squash: 1, lift: 0, hu: 238, hx: 0 } : {}), yOff: 0, zScale: 1 };
        const fakeSt = { [id]: charObj };
        const cmH = { x: lk.bw / 2, y: headY(lk, id, charObj) + 120, z: (VERT ? 1.55 : 1.75) * (1.5 / lk.sc) };
        const active = !b.speaker || b.speaker === id;
        const halfSvg = lk.draw({ ...c, cx: cmH.x, cz: cmH.z }) + drawChar({ ...b, kit: lk, speaker: active ? id : null, listener: active ? null : (b.speaker ?? null) }, id, fakeSt, c, lt);
        const pw = VERT ? OUT_W : OUT_W / 2, ph = VERT ? OUT_H / 2 : OUT_H;
        const x0 = VERT ? 0 : sideIdx * pw, y0 = VERT ? sideIdx * ph : 0;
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
      if (b.overlay) {
        spOut += drawOverlays(b.overlay, OUT_W, OUT_H, lt, c.T, D(b), { bubbleRects: [], headTops: [], hasSubtitles: SPraw.bubbles === false });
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
    const physOn = SPraw.physics !== false && b.physics !== false;
    const bk = brakeAt(b, lt);
    const veh = physOn ? PH.vehicleState({ T: c.T, lt, departAt: b.busDepart ?? null, brakeAt: b.brake?.at ?? null }) : null;
    // Merged interactive environment state: location spec -> scene.envState -> beat.envState -> stageFx triggers
    const sfxList = b.stageFx ?? [];
    const envState = { ...(b.sc.envState ?? {}), ...(b.envState ?? {}) };
    if (sfxList.includes('lamp_off')) { envState.lantern = false; envState.pcOff = true; }
    if (sfxList.includes('lamp_on')) { envState.lantern = true; envState.pcOff = false; }
    if (sfxList.includes('door_open')) envState.doorOpen = true;
    if (sfxList.includes('day_to_night')) envState.darkness = Math.max(envState.darkness ?? 0, 0.58 * sm(lt / Math.max(1, D(b))));
    const bgSvg = k.draw({ ...c, lt, cx: cm.x, cz: cm.z, envState, particles: b.particles ?? b.sc.particles, brake: bk, busDepart: b.busDepart, vehicle: veh, pcOff: !!envState.pcOff });
    scene += dofId ? g(bgSvg, null, { filter: `url(#${dofId})` }) : bgSvg;
    if (dofId) { // subtle atmospheric veil separates foreground actors from blurred background
      const tmD = b.sc.time ?? locs[b.sc.location].time ?? 'day';
      const veilCol = tmD === 'night' ? '#182244' : (tmD === 'golden' || tmD === 'dusk') ? '#f2b878' : '#f4ead8';
      scene += rect(-400, -200, k.bw + 800, H + 400, veilCol, { stroke: 'none', op: dofId === 'dof2' ? 0.09 : 0.05 });
    }
    const otsMain = [].concat(b.on ?? b.speaker ?? [])[0], otsId = b.shot === 'ots' && st[otsMain] ? overOf(b, st, otsMain) : b.ots ?? null;
    const order = Object.keys(st).sort((p, q) => ((st[p].zScale ?? 1) + (st[p].carried > 0.3 ? 0.006 : 0)) - ((st[q].zScale ?? 1) + (st[q].carried > 0.3 ? 0.006 : 0)) || (chars[p].__animal ? 0 : 1) - (chars[q].__animal ? 0 : 1) || (st[p].lie ? -1 : 0));
    const here = items.filter(it => it.si === b.si && c.T >= it.t0 && c.T < it.t1);
    for (const it of here) if (it.kind === 'veh') continue; else if (it.kind === 'stairs' || it.kind === 'door' || it.kind === 'envdoor' || it.kind === 'duetset' || (it.zScale ?? 1) < 1) scene += drawItem(it, k, c.T);
    for (const id of order) { const sg = st[id].seg; if (sg?.load) { const un = unitOf(k, id, st[id]); scene += drawItem({ ...sg.load, kind: 'load', u: un, yOff: st[id].yOff, x: st[id].x + st[id].dir * (sg.load.pull ? -1 : 1) * 130 * un }, k, c.T); } }
    for (const it of here) if (it.kind === 'load') scene += drawItem(it, k, c.T);
    const cart = (it, half) => { // vehicles: one half behind the riders, one in front
      const dv = st[it.riders.driver], on = dv && (dv.ride || dv.mounting), R0 = on || {}; if (dv?.ride && !dv.vis) return '';
      const x = dv?.ride ? dv.x : it.x, dir = R0.dir ?? it.dir0 ?? it.dir, u = (it.zScale ?? 1) * k.sc * (chars[it.riders.driver]?.__scale ?? 1), y = k.floor + (it.yOff ?? 0) * k.sc;
      const art = vehicle(it.veh, { q: dv?.ride ? dv.ride.q ?? 0 : it.q ?? 0, t: c.T, still: !dv?.ride, empty: !it.riders.passenger });
      return g((half === 'back' && it.veh !== 'boat' ? ell(it.veh === 'rickshaw' ? -20 : 0, 0, it.veh === 'rickshaw' ? 130 : 88, 8, '#2b211b', { stroke: 'none', op: 0.17 }) : '') + art[half], `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(u * dir).toFixed(3)} ${u.toFixed(3)})`);
    };
    const drawn = new Set(), carts = here.filter(it => it.kind === 'veh').map(it => ({ it, on: Object.entries(it.riders).sort((p, q) => q[0].localeCompare(p[0])).map(e => e[1]).filter(i => st[i]?.ride || st[i]?.mounting) }));
    for (const v of carts) if (!v.on.length) scene += cart(v.it, 'back') + cart(v.it, 'front');
    const doStr = [].concat(b.do ?? []).join(' ');
    const intimate = /\b(hug|give|fight|console|support|hold_child|walk_hand|walk_with):/.test(doStr) || Object.values(st).some(s => s.seg?.act === 'duet');
    const duos = [...new Set(order.map(i => st[i]?.seg).filter(q => q?.act === 'duet').map(q => q.w0))].map(w0 => ({ w0, sg: st[w0.ids.a].seg?.act === 'duet' ? st[w0.ids.a].seg : null })).filter(q => q.sg);
    for (const { w0, sg } of duos) { const ids = Object.values(w0.ids), fr = w0.ids[DUETS.DUETS[sg.duet].front ?? 'b'], at = Math.max(...ids.map(i => order.indexOf(i))); for (const i of ids) order[order.indexOf(i)] = null; const rest = order.slice(0, at + 1).filter(Boolean), tail = order.slice(at + 1).filter(Boolean); order.length = 0; order.push(...rest, ...ids.filter(i => i !== fr), fr, ...tail); }
    const pushMap = (physOn && !intimate && !b.busDepart) ? PH.resolveCrowdPush(order.filter(id => st[id]?.vis && !chars[id].__animal && !st[id].sit && !st[id].floor).map(id => ({ id, x: st[id].x, yOff: st[id].yOff, sc: k.sc * (st[id].zScale ?? 1), elbow: doStr.includes(`akimbo:${id}`) }))) : {};
    const gripPts = [], avoidPts = [];
    const cPush = { ...c, pushMap, envState, gripPts, avoidPts };
    const envZones = k.anchors?.().zones ?? [];
    const inOccludedPit = (id) => {
      const s = st[id]; if (!s) return false;
      if ((s.elev ?? 0) < -8) return true;
      return envZones.some(z => z.occlude && z.elev < 0 && (s.zone === z.id || ((envState.inPit ?? k.spec?.inPit) && s.x >= z.x - 40 && s.x <= z.x2 + 40)));
    };
    // 3-layer vertical compositing: pit actors -> pit front bank -> upper/normal actors
    const pitIds = order.filter(id => inOccludedPit(id));
    const upperIds = order.filter(id => !inOccludedPit(id));
    const drawActors = (ids) => {
      for (const id of ids) if ((id !== otsId || id === b.speaker) && !drawn.has(id)) {
        const v = carts.find(w => w.on.includes(id));
        const du = duos.find(q => Object.values(q.w0.ids).includes(id));
        if (du) { // the shared things go between and over the people who hold them; an arm around somebody lies on top
          const ids = Object.values(du.w0.ids), l = ids.map(i => order.indexOf(i)), at = order.indexOf(id), sp = DUETS.DUETS[du.sg.duet];
          if (at === Math.min(...l)) scene += duetThings(b, st, du.sg, lt, c.T, 'back');
          scene += drawChar(b, id, st, cPush, lt);
          if (at === Math.max(...l)) { for (const r of sp.over ?? []) if (st[du.w0.ids[r]].view === 'side') scene += drawChar(b, du.w0.ids[r], st, { ...cPush, only: 'armN' }, lt); scene += duetThings(b, st, du.sg, lt, c.T, 'front'); }
          continue;
        }
        if (!v) { scene += drawChar(b, id, st, cPush, lt); const hg = st[id].seg; if (hg?.act === 'hug' && st[id].view === 'side' && st[hg.other]?.view === 'side' && order.indexOf(hg.other) < order.indexOf(id)) scene += drawChar(b, hg.other, st, { ...cPush, only: 'armN' }, lt); continue; }      // an arm around somebody lies on top of them
        scene += cart(v.it, 'back'); for (const r of v.on) { scene += drawChar(b, r, st, cPush, lt); drawn.add(r); } scene += cart(v.it, 'front');
      }
    };
    drawActors(pitIds);
    if (k.pitFg) {
      scene += k.pitFg({ ...c, lt, cx: cm.x, cz: cm.z, st, beat: b, envState, brake: bk, busDepart: b.busDepart, vehicle: veh });
    } else {
      for (const z of envZones) {
        if (!z.occlude || z.elev >= 0) continue;
        const busy = Object.values(st).some(s => s?.vis && (s.zone === z.id || ((s.elev ?? 0) < -10 && s.x >= z.x - 24 && s.x <= z.x2 + 24)));
        if (!busy) continue;
        const ry = z.rimY ?? Math.round(k.floor - 105), wc = z.wallColor ?? '#554131', lc = z.lipColor ?? '#382a1e', pad = 64, mx = (z.x + z.x2) / 2;
        scene += F.path(`M ${z.x - pad - 40} ${H + 20} Q ${z.x - 10} ${ry + 18} ${z.x + 12} ${ry} Q ${mx} ${ry + 38} ${z.x2 - 12} ${ry} Q ${z.x2 + 10} ${ry + 18} ${z.x2 + pad + 40} ${H + 20} Z`, wc, { stroke: 'none' });
        scene += F.path(`M ${z.x + 8} ${ry + 2} Q ${mx} ${ry + 42} ${z.x2 - 8} ${ry + 2}`, 'none', { stroke: lc, sw: 3, op: 0.72 });
      }
    }
    drawActors(upperIds);
    // World-space transferred props (give/take & snatch/snatched): exactly ONE prop rendered across both hands with zero pop
    for (const id of order) {
      const s = st[id], sg = s?.seg;
      if (!sg || !s.vis || (sg.act !== 'give' && sg.act !== 'snatch')) continue;
      const oId = sg.other, oS = st[oId]; if (!oS?.vis || !sg.prop) continue;
      const isSnatch = sg.act === 'snatch';
      const idG = isSnatch ? oId : id, sG = isSnatch ? oS : s;
      const idR = isSnatch ? id : oId, sR = isSnatch ? s : oS;
      const tr = transferGeom(k, idG, sG, idR, sR, s.hold ?? 0, isSnatch, sg.prop.name, c.T);
      const pName = PROPS[sg.prop.name] ? sg.prop.name : 'money';
      const pArt = held(pName, { value: sg.prop.value, skin: chars[idR]?.skin, t: c.T, lit: true });
      scene += g(pArt, `translate(${tr.px.toFixed(1)} ${tr.py.toFixed(1)}) rotate(${tr.rotDeg.toFixed(1)}) scale(${tr.u.toFixed(3)})`);
    }
    for (const it of here) if (!it.kind && (it.zScale ?? 1) >= 1) scene += drawItem(it, k, c.T);
    if (k.fg) {
      const fgSvg = k.fg({ ...c, lt, cx: cm.x, cz: cm.z, st, beat: b, envState, brake: bk, busDepart: b.busDepart, vehicle: veh, gripPts, avoidPts });
      scene += (dofId === 'dof2' && !k.indoor && fgSvg) ? g(fgSvg, null, { filter: 'url(#fgSoft)' }) : fgSvg;
    }
    if ((envState.darkness ?? 0) > 0.01) {
      scene += rect(-400, -200, k.bw + 800, H + 400, '#070b12', { stroke: 'none', op: +clamp(envState.darkness, 0, 0.92).toFixed(3) });
    }
    if (otsId && otsId !== b.speaker && st[otsId]?.vis && !chars[otsId].__animal) {
      // a big back of the head and shoulder at the edge of the picture, about twice the size of the person we look at
      const main = otsMain, ms = st[main] ?? null, side = st[otsId].x >= (ms?.x ?? cm.x) ? 1 : -1;
      const pxMain = (ms ? unitOf(k, main, ms) : k.sc) * cm.z / (chars[main]?.__scale ?? 1), own = chars[otsId].__scale ?? 1, osc = Math.min(8.4, pxMain * 1.95) * own / cm.z;
      const tall = (chars[main]?.__scale ?? 1) - own;                                       // a child's head stays lower, a taller person's higher
      const ox = cm.x + side * OUT_W * (VERT ? 0.36 : 0.35) / cm.z, oy = cm.y + OUT_H * (clamp(0.5 + tall * 0.45, 0.4, 0.72) - 0.5) / cm.z + 230 * osc;
      scene += g(L.characterBack({ ...F.K.clean(chars[otsId]), t: c.T }), `translate(${ox.toFixed(1)} ${oy.toFixed(1)}) scale(${osc.toFixed(3)})`, { filter: 'url(#fgSoft)' });
    }
    // cartoon effects: dust, speed lines, stars, impact bursts, pop-up words (toonfx.js)
    let toonScreen = '';
    {
      const on = b.toon ?? b.sc.toon ?? SPraw.toon;
      b._toon = b._toon ?? [...(b.toonFx ?? []), ...(on ? TOONFX.autoFx(b, M, Object.keys(b.tl).filter(i => !chars[i].__animal), D(b)) : [])];
      if (b._toon.length) {
        const geom = (id, t) => { const q = stateAt(b, clamp(t ?? lt, 0, D(b) - 0.001))[id]; if (!q?.vis) return null; const u = k.sc * (q.zScale ?? 1) * (chars[id]?.__scale ?? 1), y = groundY(k, q); return { x: q.x, y, u, dir: q.dir || 1, head: headY(k, id, q) }; };
        const fxo = TOONFX.draw(b._toon, lt, c.T, geom); scene += fxo.scene; toonScreen = fxo.screen;
      }
    }
    // stage & prop micro-animations (steam_rise, screen_glow, page_flip, door_open, curtain_sway)
    const fx = [...(b.stageFx ?? []), ...(locs[b.sc.location].fx ?? [])];
    if (fx.includes('steam_rise')) {
      for (let i = 0; i < 3; i++) { const x = k.bw * 0.5 + (i - 1) * 18, dy = ((c.T * 24 + i * 12) % 36); scene += F.path(`M ${x} ${k.floor - 180 - dy} q 8 -14 0 -28`, 'none', { stroke: '#f8f5ec', sw: 3, op: 0.6 }); }
    }
    if (fx.includes('screen_glow')) {
      const scId = b.anim.find(x => ['laptop', 'scroll_phone'].includes(x.type))?.id ?? b.speaker ?? Object.keys(st).find(i => st[i].vis);
      if (scId && st[scId]) scene += `<circle cx="${st[scId].x}" cy="${k.floor - 170}" r="220" fill="url(#screenGlow)" opacity="${(0.55 + 0.1 * Math.sin(c.T * 6)).toFixed(2)}" style="mix-blend-mode:screen"/>`;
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
      scene += `<circle cx="${(k.bw * 0.72).toFixed(0)}" cy="${(k.floor - 280).toFixed(0)}" r="320" fill="url(#lampWarm)" opacity="${(0.38 + 0.04 * Math.sin(c.T * 4)).toFixed(3)}" style="mix-blend-mode:screen"/>`;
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
    const shakeAmp = b.shake ? 8 * Math.exp(-3.2 * lt) : ((b.emotion === 'shocked' || b.bubbleStyle === 'shout') && lt < 0.5 ? 4.2 * Math.exp(-4.0 * lt) : 0);
    // Subtle handheld camera drift on active medium/close/action shots (off on static inserts & 'still')
    const driftAmp = (b.handheld === false || b.shot === 'insert' || b.move === 'still') ? 0 : (b.shot === 'close' || b.shot === 'extreme' ? 2.4 : b.shot === 'wide' ? 1.0 : 1.7);
    const drift = LT.handheldDrift ? LT.handheldDrift(c.T, driftAmp) : { dx: 0, dy: 0 };
    const cmLive = driftAmp ? { ...cm, x: cm.x + drift.dx, y: cm.y + drift.dy } : cm;
    // Directional motion blur ONLY on fast pans / camera shake / intense action
    const fastPan = ['cam_pan_left', 'cam_pan_right', 'drone_pan', 'drone_pan_left', 'drone_pan_right'].includes(b.move) || fx.includes('cam_pan_left') || fx.includes('cam_pan_right');
    const mbX = fastPan ? 1.8 : (shakeAmp > 3.5 ? Math.min(2.6, shakeAmp * 0.35) : 0);
    const mbY = shakeAmp > 4.0 ? Math.min(1.6, shakeAmp * 0.2) : 0;
    let sceneWrap = scene;
    if ((mbX >= 0.25 || mbY >= 0.25) && LT.motionBlurDef) {
      const mbId = L.uid('mb');
      sceneWrap = LT.motionBlurDef(mbId, mbX, mbY) + `<g filter="url(#${mbId})">${scene}</g>`;
    }
    let s = F.cam(sceneWrap, cmLive, shakeAmp, c.T, k.bw, H, OUT_W, OUT_H);
    const bubbleRects = [];
    s += bubbleScreen(b, st, cmLive, c, bubbleRects);
    if (fx.includes('lamp_on')) s += `<circle cx="${OUT_W / 2}" cy="${OUT_H * 0.45}" r="${OUT_W * 0.75}" fill="url(#lampWarm)" style="mix-blend-mode:screen" opacity="${(0.24 * sm(lt / 0.45)).toFixed(2)}"/>`;
    s += toonScreen;
    if (b.overlay) {
      const headTops = Object.keys(st).filter(id => st[id]?.vis && !chars[id]?.__animal).map(id => {
        const u1 = unitOf(k, id, st[id]) * cmLive.z;
        const hx = (headX(k, id, st[id]) - cmLive.x) * cmLive.z + OUT_W / 2;
        const hy = (headY(k, id, st[id]) - 36 * unitOf(k, id, st[id]) - cmLive.y) * cmLive.z + OUT_H / 2;
        return [hx - 36 * u1, hy, hx + 36 * u1];
      });
      s += drawOverlays(b.overlay, OUT_W, OUT_H, lt, c.T, D(b), { bubbleRects, headTops, hasSubtitles: SPraw.bubbles === false });
    }
    if (fx.includes('lamp_off')) s += `<rect width="${OUT_W}" height="${OUT_H}" fill="#141c38" opacity="${(0.42 * sm(lt / 0.45)).toFixed(2)}" style="mix-blend-mode:multiply"/>`;
    if (fx.includes('day_to_night')) {
      const u = sm(lt / Math.max(0.5, D(b)));
      if (u < 0.5) s += `<rect width="${OUT_W}" height="${OUT_H}" fill="#e8944a" opacity="${(0.20 * Math.sin(u * 2 * Math.PI)).toFixed(2)}" style="mix-blend-mode:multiply"/>`;
      s += `<rect width="${OUT_W}" height="${OUT_H}" fill="#1a2448" opacity="${(0.40 * u).toFixed(2)}" style="mix-blend-mode:multiply"/>`;
    }
    // Hurricane lanterns and hanging scene lamps use natural radial softGlow (no downward spotlight cone).
    // Directional volumetric cones are strictly reserved for windows (envs.js winBox) and handheld torches (props.js).
    if (b.lightTo && LT.TIMES[b.lightTo]) { // the light of the scene changes during the beat: 'lightTo: dusk' goes from the scene's time to that time
      const u = sm(lt / Math.max(0.5, D(b))), amb = LT.TIMES[b.lightTo].amb;
      if (amb) s += LT.darkFX(Math.min(1, amb[1] * u * 1.4), OUT_W, OUT_H, { tint: amb[0], uid: L.uid });
    }
    if (b.sc.memory) s += memoryFX(1, OUT_W, OUT_H);
    if (b.sc.tint) s += F.tintFX(b.sc.tint, 0.18, OUT_W, OUT_H);
    const autoMoodGrade = { sad: 'cool', tense: 'tense', romantic: 'warm', happy: 'warm' }[b.sc.mood];
    const explicitGrade = b.grade ?? b.sc.grade ?? SPraw.grade;
    // Avoid double-stacking gradeFX('memory') on top of memoryFX so flashbacks stay crisp, not washed out.
    const gradeName = explicitGrade ?? (b.sc.memory ? null : autoMoodGrade);
    if (gradeName) s += F.gradeFX(gradeName, OUT_W, OUT_H);
    if (b.vignette !== false) {
      const vigId = L.uid('vig');
      const vMax = ['cool_thriller', 'golden_drama', 'vintage_sepia', 'noir_mono', 'tense'].includes(gradeName) ? 0.10 : 0.15;
      s += `<defs><radialGradient id="${vigId}" cx="50%" cy="50%" r="76%"><stop offset="68%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="${vMax}"/></radialGradient></defs><rect width="${OUT_W}" height="${OUT_H}" fill="url(#${vigId})" pointer-events="none"/>`;
    }
    if (b.lowerThird) { // a name strip that slides in at the bottom left: "নাম | পরিচয়"
      const [nm, sub] = String(b.lowerThird).split('|').map(x => x.trim()), t0 = 0.35, t1 = Math.min(D(b) - 0.2, 3.6);
      const k = sm((lt - t0) / 0.35) * (1 - sm((lt - t1) / 0.3));
      if (k > 0.01) {
        const sz = OUT_H * 0.036, w = Math.max(nm.length * sz * 0.62, (sub ?? '').length * sz * 0.42) + sz * 1.6, x = OUT_W * 0.05 - (1 - k) * (w + OUT_W * 0.06), y = OUT_H * (VERT ? 0.74 : 0.8);
        s += F.g(F.rect(0, 0, w, sz * (sub ? 2.5 : 1.7), '#1d2a44', { rx: 6, sw: 0 }) + F.rect(0, 0, sz * 0.22, sz * (sub ? 2.5 : 1.7), '#e9b04a', { rx: 3, sw: 0 }) + F.text(sz * 0.7, sz * 1.15, nm, { size: sz, fill: '#ffffff', anchor: 'start' }) + (sub ? F.text(sz * 0.7, sz * 2.1, sub, { size: sz * 0.62, fill: '#e9d9b0', anchor: 'start' }) : ''), `translate(${x.toFixed(1)} ${y.toFixed(1)})`, { op: Math.min(1, k * 1.4) });
      }
    }
    return s;
  }

  // ---------------------------------------------------------------- shots, transitions, sound
  function drawCharCard(card, t, isEnd) {
    if (!card.chars || !card.chars.length) {
      if (!isEnd && !card.cta && !card.badge) return F.card(t, card.text, card.sub ?? null, OUT_W, OUT_H);
    }
    const idA = card.chars?.[0], idB = card.chars?.[1];
    const cA = idA ? chars[idA] : null, cB = idB ? chars[idB] : null;
    if (card.poster) {
      const pid = 'pst_' + (isEnd ? 'end' : 'tit');
      const bg0 = card.bg ?? (isEnd ? '#0a1220' : '#0b132b');
      const bg1 = card.bg2 ?? (isEnd ? '#162c3a' : '#261428');
      const acc = card.burst ?? (isEnd ? '#2a9d8f' : '#e63946');
      let s = `<defs>
        <linearGradient id="${pid}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg0}"/><stop offset="0.58" stop-color="${bg1}"/><stop offset="1" stop-color="#070a12"/></linearGradient>
        <radialGradient id="${pid}s" cx="0.5" cy="0.46" r="0.55"><stop offset="0" stop-color="#ffd166" stop-opacity="0.34"/><stop offset="0.5" stop-color="${acc}" stop-opacity="0.18"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
        <radialGradient id="${pid}v" cx="0.5" cy="0.5" r="0.72"><stop offset="0.52" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.62"/></radialGradient>
      </defs>`;
      s += `<rect width="${OUT_W}" height="${OUT_H}" fill="url(#${pid}g)"/>`;
      s += `<rect width="${OUT_W}" height="${OUT_H}" fill="url(#${pid}s)"/>`;
      // Subtle dramatic poster light rays & diagonal stage floor
      for (let i = 0; i < 12; i++) {
        const a = (i - 5.5) * 14;
        s += g(F.path('M 0 0 L -36 -1500 L 36 -1500 Z', '#ffd166', { stroke: 'none', op: 0.06 }), `translate(${OUT_W / 2} ${OUT_H * 0.52}) rotate(${a})`);
      }
      s += `<ellipse cx="${OUT_W / 2}" cy="${OUT_H * 0.90}" rx="${OUT_W * 0.48}" ry="110" fill="#1d2d44" stroke="#d4a348" stroke-width="3" opacity="0.55"/>`;
      // Framed poster inner border
      s += rect(26, 26, OUT_W - 52, OUT_H - 52, 'none', { rx: 22, sw: 3, stroke: '#d4a348', op: 0.52 });
      const uScale = VERT ? 3.25 : 2.35;
      const baseY = VERT ? OUT_H * 0.93 : OUT_H * 0.91;
      const charProp = (pn) => pn && PROPS[pn] ? { propSvg: held(pn, { t }), propLock: gripOf(pn), propHand: gripOf(pn).twoHand ? 'C' : 'R' } : { prop: pn };
      if (cA) {
        const pA = card.propA ?? (isEnd ? 'sweets_platter' : 'biodata');
        const eA = card.exprA ?? (isEnd ? 'shocked' : 'annoyed');
        const mA = card.mouthA ?? (isEnd ? 'jaw_drop' : 'tight');
        s += g(F.character({ ...F.K.clean(cA), t, dir: 1, faceTurn: 0.38, yaw: 0.35, look: 0.6, expr: eA, mouth: mA, poseR: 'hold', poseL: card.poseA ?? (isEnd ? 'raise' : 'down'), ...charProp(pA) }), `translate(${cB ? OUT_W * 0.27 : OUT_W * 0.5} ${baseY}) scale(${uScale})`);
      }
      if (cB) {
        const pB = card.propB ?? (isEnd ? 'smartwatch' : 'smartphone');
        const eB = card.exprB ?? (isEnd ? 'happy' : 'determined');
        const mB = card.mouthB ?? (isEnd ? 'smile' : 'smile');
        s += g(F.character({ ...F.K.clean(cB), ...(card.noIdCardB ? { idCard: false } : {}), t, dir: -1, faceTurn: -0.38, yaw: -0.35, look: -0.6, expr: eB, mouth: mB, poseL: 'hold', poseR: card.poseB ?? (isEnd ? 'wave' : 'down'), ...charProp(pB) }), `translate(${OUT_W * 0.73} ${baseY}) scale(${uScale})`);
      }
      if (card.vsText) {
        s += g(circ(0, 0, 56, '#d62828', { sw: 5, stroke: '#ffd166' }) + text(0, 18, String(card.vsText), { size: 46, fill: '#ffd166' }), `translate(${OUT_W / 2} ${VERT ? OUT_H * 0.66 : OUT_H * 0.58})`);
      }
      const lines = F.wrap(String(card.text ?? ''), VERT ? 15 : 26), sz = VERT ? 82 : 66, lh = sz * 1.24;
      const subLines = card.sub ? F.wrap(String(card.sub), VERT ? 30 : 46) : [], subSz = VERT ? 35 : 28, subLh = subSz * 1.32;
      const ty = VERT ? (isEnd ? 310 : 265) : 155;
      if (card.badge) {
        const bW = Math.min(OUT_W - 120, Math.max(340, F.visualLen(String(card.badge)) * 28 + 110));
        s += rect(OUT_W / 2 - bW / 2, ty - 165, bW, 56, card.badgeColor ?? '#d62828', { rx: 28, sw: 3.5, stroke: '#ffd166' });
        s += `<text x="${OUT_W / 2}" y="${ty - 127}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="900" font-size="28" fill="#ffd166">${String(card.badge)}</text>`;
      }
      s += line(120, ty - 88, OUT_W - 120, ty - 88, { stroke: '#ffd166', sw: 3, op: 0.75 });
      s += lines.map((l, i) => `<text x="${OUT_W / 2}" y="${ty + i * lh}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="900" font-size="${sz}" fill="#ffd166" stroke="#090b10" stroke-width="10" paint-order="stroke">${l}</text>`).join('');
      const afterTitle = ty + (lines.length - 1) * lh + 48;
      if (subLines.length) {
        s += rect(84, afterTitle - 30, OUT_W - 168, subLines.length * subLh + 26, 'rgba(12,18,32,0.82)', { rx: 16, sw: 2.5, stroke: '#d4a348' });
        s += subLines.map((l, i) => `<text x="${OUT_W / 2}" y="${afterTitle + 10 + i * subLh}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="700" font-size="${subSz}" fill="#f8f9fa">${l}</text>`).join('');
      }
      if (card.cta) {
        const cy = afterTitle + (subLines.length ? subLines.length * subLh + 36 : 16);
        const cw = Math.min(OUT_W - 96, Math.max(520, F.visualLen(String(card.cta)) * 28 + 150));
        s += rect(OUT_W / 2 - cw / 2, cy, cw, 78, card.ctaColor ?? '#e63946', { rx: 39, sw: 4, stroke: '#ffd166' });
        s += `<text x="${OUT_W / 2}" y="${cy + 51}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="900" font-size="35" fill="#ffffff">${String(card.cta)}</text>`;
      }
      s += `<rect width="${OUT_W}" height="${OUT_H}" fill="url(#${pid}v)" pointer-events="none"/>`;
      return s;
    }
    const bg = card.bg ?? (isEnd ? '#121822' : '#1d3557');
    const burst = card.burst ?? (isEnd ? '#2a9d8f' : '#e63946');
    let s = `<rect width="${OUT_W}" height="${OUT_H}" fill="${bg}"/>`;
    // Dynamic comic sunburst rays for thumbnail / card punch
    for (let i = 0; i < 16; i++) {
      const a = i * 22.5;
      s += g(F.path('M 0 0 L -48 -1400 L 48 -1400 Z', burst, { stroke: 'none', op: isEnd ? 0.14 : 0.22 }), `translate(${OUT_W / 2} ${OUT_H * 0.56}) rotate(${a})`);
    }
    s += `<circle cx="${OUT_W / 2}" cy="${OUT_H * 0.56}" r="${VERT ? 520 : 460}" fill="${burst}" opacity="0.24"/>`;
    s += `<circle cx="${OUT_W / 2}" cy="${OUT_H * 0.56}" r="${VERT ? 380 : 340}" fill="#ffd166" opacity="0.16"/>`;
    const uScale = VERT ? 2.95 : 2.15;
    const baseY = VERT ? OUT_H * 0.94 : OUT_H * 0.90;
    const xA = cB ? OUT_W * 0.27 : OUT_W * 0.5;
    if (cA) {
      const pA = card.propA ?? (isEnd ? 'file' : 'file');
      const eA = card.exprA ?? (isEnd ? 'happy' : 'smug');
      const mA = card.mouthA ?? (isEnd ? 'wide' : 'smile');
      s += g(F.character({ ...F.K.clean(cA), t, dir: 1, expr: eA, mouth: mA, handR: 'hold', prop: pA }), `translate(${xA} ${baseY}) scale(${uScale})`);
    }
    if (cB) {
      const pB = card.propB ?? 'money';
      const eB = card.exprB ?? 'angry';
      const mB = card.mouthB ?? 'open';
      s += g(F.character({ ...F.K.clean(cB), t, dir: -1, expr: eB, mouth: mB, handL: 'fist', handR: 'hold', prop: pB }), `translate(${OUT_W * 0.73} ${baseY}) scale(${uScale})`);
    }
    const lines = F.wrap(String(card.text ?? ''), VERT ? 13 : 24), sz = VERT ? 78 : 64, lh = sz * 1.24;
    const subLines = card.sub ? F.wrap(String(card.sub), VERT ? 28 : 44) : [], subSz = VERT ? 34 : 28, subLh = subSz * 1.32;
    const ty = VERT ? (isEnd ? 340 : 280) : 160;
    if (card.badge) {
      const bW = Math.min(OUT_W - 120, Math.max(300, String(card.badge).length * 24 + 90));
      s += rect(OUT_W / 2 - bW / 2, ty - 160, bW, 64, card.badgeColor ?? '#e63946', { rx: 32, sw: 5, stroke: '#fffdf5' });
      s += `<text x="${OUT_W / 2}" y="${ty - 117}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="900" font-size="32" fill="#ffffff">${String(card.badge)}</text>`;
    }
    const boxH = lines.length * lh + (subLines.length ? subLines.length * subLh + 38 : 20);
    s += rect(44, ty - 84, OUT_W - 88, boxH + 44, isEnd ? '#f8f9fa' : '#ffd166', { rx: 30, sw: 8, stroke: '#2b211b' });
    s += lines.map((l, i) => `<text x="${OUT_W / 2}" y="${ty + i * lh}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="900" font-size="${sz}" fill="${isEnd ? '#1d3557' : '#d62828'}" stroke="#2b211b" stroke-width="${isEnd ? 3 : 5}" paint-order="stroke">${l}</text>`).join('');
    if (subLines.length) s += subLines.map((l, i) => `<text x="${OUT_W / 2}" y="${ty + lines.length * lh + 18 + i * subLh}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="700" font-size="${subSz}" fill="#1d232a">${l}</text>`).join('');
    if (card.cta) {
      const cy = ty + boxH + 36;
      const cw = Math.min(OUT_W - 140, Math.max(460, String(card.cta).length * 26 + 110));
      s += rect(OUT_W / 2 - cw / 2, cy, cw, 86, card.ctaColor ?? '#e63946', { rx: 43, sw: 6, stroke: '#fffdf5' });
      s += `<text x="${OUT_W / 2}" y="${cy + 56}" text-anchor="middle" font-family="'Hind Siliguri'" font-weight="900" font-size="40" fill="#ffffff">${String(card.cta)}</text>`;
    }
    return s;
  }
  const openT = beats[0].T0;
  if (ST.titleCard || introDur || recapDur) {
    P.shot(0, openT, (c) => {
      const t = c.lt;
      if (t < introDur) return F.card(t, introCard.text, introCard.sub ?? null, OUT_W, OUT_H);
      const t2 = t - introDur;
      if (t2 < recapDur) { const i = Math.min(recapLines.length - 1, Math.floor(t2 / recapEach)); return F.card(t2 - i * recapEach, recapTitle, recapLines[i], OUT_W, OUT_H); }
      return ST.titleCard ? drawCharCard(ST.titleCard, t2 - recapDur, false) : `<rect width="${OUT_W}" height="${OUT_H}" fill="#000"/>`;
    }, undefined, 'title');
  }
  else P.shot(0, openT, () => `<rect width="${OUT_W}" height="${OUT_H}" fill="#000"/>`, undefined, 'lead');
  // J-cut / L-cut: the picture changes a little before (jcut) or after (lcut) the sound of the next beat. The sound stays where it is.
  // "cuts": "tv" (top level) gives every reply to another person a short J-cut. Never in a new scene or an insert.
  const cutAt = beats.map((b, k) => {
    const pb = beats[k - 1];
    if (!pb || b.newScene || b.insert || pb.insert || b.shot === 'insert' || pb.shot === 'insert') return b.T0;
    let j = +(b.jcut ?? 0), l = +(b.lcut ?? 0);
    if (b.jcut === undefined && b.lcut === undefined && SPraw.cuts === 'tv' && b.speaker && pb.speaker && b.speaker !== pb.speaker) j = 0.3;
    const room = 0.45 * Math.min(pb.T1 - pb.T0, b.T1 - b.T0);
    return b.T0 - Math.min(Math.max(0, j), room) + Math.min(Math.max(0, l), room);
  });
  beats.forEach((b, k) => {
    const pb = beats[k - 1];
    let tin;
    if (b.newScene) {
      const tt = b.sc.transition ?? (k === 0 ? 'dip' : b.sc.memory || pb?.sc.memory ? 'white' : ((b.sc.time ?? locs[b.sc.location].time) !== (pb?.sc.time ?? locs[pb?.sc.location]?.time) && [b.sc.time, pb?.sc.time].includes('night')) ? 'dip' : 'fade');
      tin = tt === 'cut' ? undefined : { type: tt, d: tt === 'fade' ? 0.7 : tt === 'white' ? 0.7 : 0.6 };
    } else if (b.transition) tin = b.transition === 'cut' ? undefined : { type: b.transition, d: 0.5 };
    P.shot(cutAt[k], k + 1 < beats.length ? cutAt[k + 1] : b.T1, (c) => drawBeat(b, c), tin, (b.insert ? 'insert' : b.shot) + (b.say ? ': ' + b.say.slice(0, 24) : ''));
  });
  if (ST.endCard) {
    const endTin = (ST.endCard.transition === 'cut' || (ST.endCard.dur !== undefined && ST.endCard.dur < 0.4)) ? undefined : { type: ST.endCard.transition ?? 'dip', d: 0.7 };
    P.shot(lastEnd, P.TOTAL, (c) => drawCharCard(ST.endCard, c.lt, true), endTin, 'end');
  }
  else if (P.TOTAL - lastEnd > 0.01) P.shot(lastEnd, P.TOTAL, () => `<rect width="${OUT_W}" height="${OUT_H}" fill="#000"/>`, { type: 'dip', d: Math.min(0.8, P.TOTAL - lastEnd) }, 'end');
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
  const RURAL = ['village_home', 'courtyard', 'field', 'pond', 'bamboo_grove', 'school', 'tin_house', 'mosque', 'village_yard', 'garden_villa', 'university_campus', 'mosque_courtyard', 'city_park', 'tea_garden', 'village_paddy_path', 'deep_forest', 'camping_site', 'foggy_morning', 'flower_nursery', 'old_zamindar_ruin', 'playground', 'magic_forest', 'banyan_square', 'veranda_90s', 'rice_mill_husking', 'cattle_shed', 'rail_crossing_village', 'union_office_90s', 'mango_orchard', 'khejur_ras_dawn', 'potter_yard', 'blacksmith_forge', 'brick_kiln_rural', 'country_fair_bioscope', 'palm_tree_path', 'tulsi_courtyard', 'tubewell_bathing', 'paddy_harvest_field', 'winter_pitha_hearth', 'cycle_repair_stall', 'primary_school_field', 'jute_drying_yard', 'village_graveyard_edge', 'open_field_football', 'eid_gah_field', 'mud_stove_veranda', 'mustard_field', 'metho_path', 'kids_play_afternoon', 'courtyard_bloom', 'village_veranda_cozy', 'golden_paddy_path', 'drone_village_panorama', 'drone_golden_paddy', 'tree_avenue_breeze', 'banyan_tree_field', 'drone_playground_field'];
  const CITY = ['city_street', 'road', 'main_city_road', 'bus_stop', 'foot_overbridge', 'under_flyover', 'petrol_pump', 'old_town_street', 'rainy_city_street', 'apartment_gate', 'mountain_road', 'scifi_city', 'alley', 'narrow_alley', 'balcony', 'rooftop_terrace', 'dhaka_bus_traffic_outside', 'dhaka_bus_crowded', 'dhaka_bus_door', 'mirpur10_bus_jam_door', 'mirpur10_bus_interior', 'old_dhaka_alley_pan', 'dhaka_flyover_rain_night', 'garment_shift_evening_pan'];
  const MARKET = ['market', 'tea_stall', 'roadside_tea_stall', 'tong_tea_stall', 'food_cart', 'juice_bar', 'vegetable_market', 'sidewalk_cafe', 'night_market', 'village_haat', 'train_platform', 'stadium', 'mela_fair_90s', 'jatra_pandal', 'cassette_tape_shop', 'village_mela_day', 'rooftop_restaurant'];
  const WATER = ['river', 'pond', 'launch_ghat', 'lakeside_walkway', 'sea_beach', 'kashful_riverbank', 'pond_ghat', 'pond_ghat_home', 'waterfall', 'bamboo_bridge', 'ferry_ghat', 'rainy_pond_lotus', 'boat_race_river', 'launch_pontoon_rural', 'fish_farming_ghat', 'gher_embankment', 'drone_river_delta', 'sunset_kashful_char_pan', 'coastal_cyclone_shore_pan'];
  const WIND_ENVS = ['desert', 'desert_dunes', 'snow_cabin', 'mountain_road', 'hill_tracts_cloud_valley_pan'];
  const HORROR_OUTDOOR = ['mossy_graveyard_fog', 'ruined_mud_pit', 'bamboo_banyan_veranda', 'dawn_banyan_mud_house', 'abandoned_zamindar_palace_pan', 'midnight_river_fog_ghat', 'haunted_tea_estate_bungalow', 'village_graveyard_edge'];
  const HALL_TYPES = new Set(['mosque', 'hospital', 'airport_terminal', 'train_platform', 'classroom', 'exam_hall', 'office_lobby', 'public_library', 'auditorium', 'courtroom']);
  P.audio.acoustics = [];
  P.audio.silenceDrops = [];
  P.audio.voiceFx = [];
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
  // Natural ambience & situational SFX default ON (disable via top-level "autoSound": false or scene "ambience": false)
  const AUTO = SPraw.autoSound !== false;
  if (SPraw.levels) P.audio.levels = SPraw.levels;
  beats.forEach((b, k) => {
    if (b.newScene) {
      const end = beats.slice(k + 1).find(x => x.newScene)?.T0 ?? lastEnd; const loc = locs[b.sc.location]; const time = b.sc.time ?? loc.time;
      const weather = b.sc.weather ?? loc.weather, indoor = b.kit.indoor, type = loc.type;
      const prof = b.sc.soundProfile ?? loc.soundProfile ?? null;
      const isCity = prof === 'city_jam' || prof === 'city_street' || prof === 'bus_inside' || CITY.includes(type);
      const isMarket = prof === 'market' || MARKET.includes(type);
      const isWater = prof === 'river_ghat' || WATER.includes(type);
      const isHorrorOut = prof === 'horror_outdoor' || prof === 'forest_night' || HORROR_OUTDOOR.includes(type);
      const isRural = prof === 'village_morning' || prof === 'village_day' || RURAL.includes(type);
      const roomType = b.sc.acoustics ?? (HALL_TYPES.has(type) ? 'hall' : indoor ? 'indoor' : isCity || isMarket ? 'street' : 'outdoor');
      if (roomType !== 'outdoor') P.audio.acoustics.push({ t0: b.T0, t1: end, room: roomType });
      const explicit = b.sc.ambience;
      if (explicit === false || prof === 'quiet' || b.sc.memory || (!Array.isArray(explicit) && !AUTO)) { /* silence / music only */ }
      else if (Array.isArray(explicit)) { for (const nm of explicit) { if (['birds', 'murmur', 'traffic', 'water', 'rain', 'crickets', 'wind'].includes(nm)) P.sfx(nm, b.T0, end, { vol: 1 }); else periodic(nm, b.T0, end, 9); } }
      else {
        if (time === 'night' || prof === 'forest_night') {
          if (!indoor) { P.sfx('crickets', b.T0, end, { vol: 1 }); if (isHorrorOut || WIND_ENVS.includes(type)) P.sfx('wind', b.T0, end, { vol: 0.65 }); }
        } else if (isCity) {
          const jam = prof === 'city_jam' || String(type).includes('dhaka_bus') || String(type).includes('mirpur10');
          P.sfx('traffic', b.T0, end, { vol: jam ? 1.15 : 0.95 });
          if (jam && end - b.T0 >= 2.5) P.sfx('horn', b.T0 + 1.1, b.T0 + 2.6, { vol: 0.65 });
          periodic('horn', b.T0 + (jam ? 2.5 : 0), end, jam ? 6.5 : 9.5, { vol: jam ? 0.65 : 0.48 });
          periodic('bell', b.T0 + 3.5, end, 12, { vol: 0.45 });
        } else if (isMarket) {
          P.sfx('murmur', b.T0, end, { vol: 1 }); periodic('bell', b.T0 + 3, end, 14, { vol: 0.4 });
        } else if (isWater) {
          P.sfx('water', b.T0, end, { vol: 1 });
          if (weather !== 'rain' && time !== 'dusk') P.sfx('birds', b.T0, end, { density: 0.3, vol: 0.75 });
        } else if (isHorrorOut && !indoor) {
          P.sfx('wind', b.T0, end, { vol: 0.75 });
          if (time === 'dusk') P.sfx('crickets', b.T0, end, { vol: 0.7 });
          if (time === 'dawn' || time === 'dusk') periodic('crow', b.T0 + 2, end, 14, { vol: 0.45 });
        } else if (isRural && !indoor) {
          if (weather !== 'rain' && time !== 'dusk') P.sfx('birds', b.T0, end, { density: (time === 'morning' || time === 'dawn' || prof === 'village_morning') ? 0.45 : 0.35, vol: 1 });
          if (time === 'morning' || time === 'dawn' || prof === 'village_morning') P.sfx('rooster', b.T0 + 1.2, b.T0 + 3, { vol: 0.7 });
          if (time === 'dusk') P.sfx('crickets', b.T0, end, { vol: 0.75 });
        }
        if (!indoor && WIND_ENVS.includes(type)) P.sfx('wind', b.T0, end, { vol: 0.75 });
        if (!indoor) {
          const animalsHere = [...(loc.extras || []), ...(b.sc.cast || []).map(c => chars[c.split('@')[0]]).filter(o => o && o.__animal).map(o => o.species)];
          const calls = [...new Set(animalsHere.map(a => CALL[a]).filter(Boolean))];
          calls.forEach((c, i) => periodic(c, b.T0 + i * 2.5, end, 12, { vol: 0.65 }));
        }
        if (weather === 'rain') P.sfx('rain', b.T0, end, { vol: 1.35 });
      }
      if (AUTO && (b.sc.mood ?? b.sc.music) === 'tense') P.sfx('heartbeat', b.T0 + (end - b.T0) * 0.5, end, { vol: 0.8 });
    }
    // footsteps exactly when a heel touches the ground, with stereo pan
    if (AUTO) for (const id of Object.keys(b.tl)) for (const sg of b.tl[id]) if (sg.kind === 'move' && !sg.ride && !chars[id].__animal) {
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
    if (AUTO) for (const e of b.toonFx ?? []) { const nm = { impact: 'bonk', stars: 'twinkle', speedlines: 'zip' }[e.kind]; if (nm) P.sfx(nm, b.T0 + e.at, b.T0 + e.at + 0.6, { vol: 1, pan: +pan.toFixed(2) }); }   // cartoon effects make their own sound (a file in sounds/ with the same name replaces it)
    // Dynamic action-synced SFX (avoids duplicating names already manually placed in b.sfx)
    const manualSfx = new Set([].concat(b.sfx ?? []).map(x => String(x).split('@')[0]));
    if (b.autoSound !== false && SPraw.autoSound !== false) {
      const addSync = (nm, dt, vol = 0.85) => { if (!manualSfx.has(nm) && dt >= 0 && dt < D(b)) P.sfx(nm, b.T0 + dt, b.T0 + Math.min(D(b), dt + 0.6), { vol, pan: +pan.toFixed(2) }); };
      for (const segs of Object.values(b.tl ?? {})) for (const sg of segs ?? []) {
        const sd = Math.max(0.1, (sg.t1 ?? 0) - (sg.t0 ?? 0));
        if (sg.act === 'snatch') addSync('thud', sg.t0 + sd * 0.42, 0.9);
        if (sg.act === 'duet' && sg.role === 'a') { const sp = DUETS.DUETS[sg.duet]; for (const [tau, nm, late = 0, vol = 0.85] of sp.sfx ?? []) for (const q of DUETS.times(sp, tau, sd, sg.base)) addSync(nm, sg.t0 + q + (late || 0), vol); }
        if (sg.act === 'faint' || sg.act === 'fall') addSync('thud_heavy', sg.t0 + sd * 0.78, 0.95);
        if (sg.act === 'descend') addSync('step_hit', sg.t0 + sd * 0.76, 0.65);
        if (sg.act === 'climb_out') addSync('step_hit', sg.t0 + sd * 0.65, 0.6);
        if (sg.act === 'door') addSync('door_creak', sg.t0 + sd * 0.25, 0.75);
        if (sg.act === 'grab_shoulder') addSync('thud', sg.t0 + sd * 0.28, 0.55);
      }
      for (const x of b.anim ?? []) {
        if (x.type === 'dig' || x.type === 'kneel_dig') {
          const every = x.type === 'dig' ? 0.87 : 0.75;
          for (let dt = 0.42; dt < D(b) - 0.1; dt += every) addSync('dig', dt, x.type === 'dig' ? 0.8 : 0.45);
        }
      }
      if ((b.stageFx ?? []).includes('lamp_off')) addSync('whoosh', 0.1, 0.7);
    }
    // Pre-scare silence drop: mutes music + ambience right before horror stingers or explicit silenceDrop
    if (b.silenceDrop) {
      const sdLen = typeof b.silenceDrop === 'number' ? b.silenceDrop : 1.4;
      P.audio.silenceDrops.push({ t0: b.T0, t1: Math.min(b.T1, b.T0 + sdLen) });
    }
    // Possessed / whisper / echo voice post-FX cues
    const hasPossSpk = b.speaker && ((b.possessed && [].concat(b.possessed).includes(b.speaker)) || chars[b.speaker]?.bodyProfile?.id === 'possessed' || b.emotion === 'possessed');
    if (b.voiceFx || hasPossSpk) {
      P.audio.voiceFx.push({ t0: b.T0, t1: b.T1, fx: b.voiceFx ?? 'possessed' });
    }
    for (const n of [...(AUTO ? (b.autoSfx || []) : []), ...[].concat(b.sfx ?? [])]) {
      const [nm, at] = n.split('@');
      if (nm === 'silence_drop') {
        const dAt = at ? +at : 0;
        P.audio.silenceDrops.push({ t0: Math.max(0, b.T0 + dAt - 1.3), t1: b.T0 + dAt });
        continue;
      }
      if (AUTO && nm === 'stinger' && (b.sc.mood ?? b.sc.music) === 'tense') {
        const tHit = b.T0 + (at ? +at : D(b) * 0.45);
        if (tHit - b.T0 > 0.6) P.audio.silenceDrops.push({ t0: Math.max(b.T0, tHit - 1.2), t1: tHit - 0.04 });
      }
      P.sfx(nm, b.T0 + (at ? +at : D(b) * 0.45), b.T0 + D(b), { vol: 1, pan: +pan.toFixed(2) });
    }
  });
  // every line must be readable: whatever has no bubble (speaker outside the picture, on the phone, voice-over, over an insert) becomes a subtitle
  const beatOfSent = {}; beats.forEach(b => { const [a, z] = voice ? (b.sent ?? [1, 0]) : b.sentIdx === undefined ? [1, 0] : [b.sentIdx, b.sentIdx]; for (let i = a; i <= z; i++) beatOfSent[i] = b; });
  const skipLines = new Set((SPraw.skipLines ?? []).flatMap(x => Array.isArray(x) ? [...Array(x[1] - x[0] + 1)].map((_, i) => x[0] + i) : [x]));
  const baseSubOpts = typeof SPraw.subtitleStyle === 'string' ? { mode: SPraw.subtitleStyle } : (SPraw.subtitleStyle && typeof SPraw.subtitleStyle === 'object' ? { ...SPraw.subtitleStyle } : {});
  const sentWordsCache = P.SENTS.map((q) => (P.WORDS || [])
    .filter(w => w.s >= q.s - 0.03 && w.e <= q.e + 0.05 && w.t)
    .map(w => ({ t: w.t, s: A(w.s), e: A(w.e), spk: w.spk })));
  const narratorSub = P.subtitle;
  P.subtitle = (T) => {
    if (T < openT || T >= lastEnd) return '';
    if (SPraw.bubbles !== false && !SPraw.subtitleStyle) { const s0 = narratorSub(T); if (s0) return s0; }
    for (let i = 0; i < P.SENTS.length; i++) {
      const q = P.SENTS[i], al = q.tag || skipLines.has(i) ? 0 : P.sentAlpha(i, T); if (!(al > 0)) continue;
      const b = beatOfSent[i];
      if (SPraw.bubbles !== false && b?.speaker && !b.insert && T >= b.T0 && T < b.T1 && (Array.isArray(b.split) ? b.split.includes(b.speaker) : stateAt(b, T - b.T0)[b.speaker]?.vis)) continue;
      if (SPraw.bubbles !== false && b?.speaker && !b.insert && (T < b.T0 || T >= b.T1)) continue;
      const speakerId = b?.speaker ?? null;
      const speakerName = speakerId && chars[speakerId]?.name ? chars[speakerId].name : null;
      return F.subtitleBox(q.t, al, OUT_W, OUT_H, {
        ...baseSubOpts,
        T,
        words: sentWordsCache[i],
        speakerId,
        speakerIdx: q.spk,
        speakerName,
      });
    }
    return '';
  };
  P.beatOfSent = beatOfSent; P.skipLines = skipLines; P.hasVoice = !!voice; P.narratorSpeaker = voice && ST.narrator ? ST.narrator.speaker : null;
  P.audio.noWhoosh = true; P.audio.endStinger = SPraw.endStinger ?? false; P.audio.lufs = voice ? -16 : -18;
  P.beats = beats; P.story = ST;
  P.captions = P.SENTS.filter(s => !s.tag && s.t).map(s => ({ s: +A(s.s).toFixed(3), e: +A(s.e).toFixed(3), text: s.t }));
  P.chapters = beats.filter(b => b.newScene).map((b, i) => ({ t: +b.T0.toFixed(2), title: b.sc.title || `${b.sc.location} (${locs[b.sc.location]?.type ?? ''})` }));
  P.emphasis = emphasis; P.strokeAt = strokeAt; P.heardBy = heardBy; P.toldTo = toldTo; P.exprAt = exprAt; P.stateAt = stateAt; P.camAt = (b, lt) => camAt(b, lt, stateAt(b, lt)); P.outSize = [OUT_W, OUT_H];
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
module.exports = { build, SHOTS, SHOT_ALIAS, shotName };
