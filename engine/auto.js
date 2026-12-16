// =====================================================================================
//  AUTO DIRECTOR v2 — story bible (story.json) + voice + transcript  ->  complete storyboard
//  The story bible (written by the AI from the script) decides WHO is on screen, WHERE each scene
//  happens, WHAT everyone looks like. The director then plans shots per sentence: establishing
//  shots, two-shots that push onto the speaker, reaction close-ups, inserts, phone split-screens,
//  memories, walking scenes, lip-sync, bubbles/subtitles, music moods and ambience.
//  Without a story bible it falls back to keyword guessing with preset characters.
// =====================================================================================
const fs = require('fs'), path = require('path');
const F = require('./framework');
const { L, S, K, C, g, rect, text, line, ell, circ, kf, cam, sm, eout, clamp, pop, memoryFX, darkFX, panel, silhouette } = F;
const E = require('./envs');
const { animal } = require('./animals');
const { loadStory } = require('./story');
const M = require('./motion');

// ---------------------------------------------------------------- keyword tables
const KW = {
  night: ['রাত', 'অন্ধকার', 'night'], morning: ['সকাল', 'ভোর', 'morning'], dusk: ['সন্ধ্যা', 'বিকাল', 'বিকেল', 'দিনশেষে', 'দিন শেষে'],
  office: ['অফিস', 'ইন্টারভিউ', 'interview', 'বস', 'ম্যানেজার', 'কোম্পানি'], exam_hall: ['পরীক্ষা', 'exam'], road: ['রাস্তা', 'ফিরি', 'ফিরলাম', 'হাঁট', 'বের হই', 'পথে'],
  room: ['ঘরে', 'ঘরের', 'বিছানা', 'রুমে'], field: ['ক্ষেত', 'মাঠ', 'ধান'], desert: ['মরুভূমি', 'সৌদি', 'বিদেশ', 'দুবাই'], corridor: ['অপেক্ষা', 'লাইনে', 'সিরিয়াল'],
  hospital: ['হাসপাতাল', 'ডাক্তার', 'হসপিটাল'], village_home: ['উঠান', 'গ্রাম', 'বাড়ির সামনে'], kitchen: ['রান্না', 'চুলা', 'ভাত'], market: ['বাজার', 'দোকান'],
  tea_stall: ['চায়ের দোকান', 'টং'], river: ['নদী', 'নৌকা', 'ঘাট'], pond: ['পুকুর'], classroom: ['ক্লাস', 'স্যার পড়া', 'স্কুলে'], school: ['স্কুল'], mosque: ['মসজিদ', 'নামাজ'], city_street: ['শহর', 'ঢাকা'],
  phone: ['কল আই', 'কল আস', 'কল দিল', 'ফোন আই', 'ফোন আস', 'ফোন বাজ', 'ফোন দিল', 'call', 'অপরিচিত নম্বর', 'নম্বর থেকে', 'নম্বর থেইকা'], money: ['টাকা', 'বেতন', 'খরচ'],
  crying: ['কান্না', 'কাঁদ', 'চোখে পানি'], sad: ['কষ্ট', 'দুঃখ', 'খালি হাতে', 'বেকার', 'হারায়', 'হারাইয়া', 'দীর্ঘশ্বাস', 'পারি নাই', 'নিচু', 'একা', 'অসহায়', 'মারা'],
  angry: ['রাগ', 'লাভ কী', 'লাভ কি', 'বেকার নাকি', 'চুপ', 'অপদার্থ', 'বের হ', 'খবরদার'], happy: ['খুশি', 'হাসি', 'আলহামদুলিল্লাহ', 'ভালো', 'চিন্তা করিস না', 'দিমু', 'মজা'],
  surprised: ['হঠাৎ', 'অবাক', 'পড়েই যাচ্ছিল', 'কী!', 'কি!', 'সত্যি'], worried: ['চিন্তা', 'কী কথা', 'কি কথা', 'পারবা?', 'নিলি?', 'ভয়'], tense: ['অপরিচিত', 'রহস্য', 'লুকা', 'সামনে দাঁড়া', 'সাবধান', 'বিপদ'],
};
const has = (t, list) => list.some(k => t.includes(k));
const NUMW = [['একশ', '১০০'], ['একশো', '১০০'], ['পঞ্চাশ', '৫০'], ['বিশ', '২০'], ['দশ', '১০'], ['পাঁচশ', '৫০০'], ['হাজার', '১০০০']];
const takaValue = (t) => { const m = t.match(/[০-৯0-9]+/); if (m) return m[0]; for (const [w, v] of NUMW) if (t.includes(w)) return v; return '১০'; };
function emotionOf(t) {
  if (has(t, KW.crying)) return 'crying'; if (has(t, KW.tense)) return 'tense'; if (has(t, KW.surprised)) return 'surprised';
  if (has(t, KW.angry)) return 'angry'; if (has(t, KW.sad)) return 'sad'; if (has(t, KW.happy)) return 'happy'; if (has(t, KW.worried) || t.trim().endsWith('?')) return 'worried';
  return 'neutral';
}
const EXPR_OF = { crying: 'crying', tense: 'worried', surprised: 'surprised', angry: 'angry', sad: 'sad', happy: 'happy', worried: 'worried', neutral: 'neutral' };
const REACT = { angry: 'sad', crying: 'sad', sad: 'sad', happy: 'happy', surprised: 'surprised', tense: 'worried', worried: 'worried', neutral: 'neutral' };
const MOOD_OF = { crying: 'swell', tense: 'tense', surprised: 'tense', angry: 'sparse', sad: 'sad', happy: 'light', worried: 'sparse', neutral: 'theme' };
const AMBIENCE = { village_home: 'birds', courtyard: 'birds', field: 'birds', pond: 'birds', bamboo_grove: 'birds', school: 'birds', river: 'water', market: 'crowd', city_street: 'crowd', tea_stall: 'crowd', room: null, kitchen: null };

// ---------------------------------------------------------------- default story (no bible given)
function defaultStory(probe) {
  const counts = {}; for (const w of probe.WORDS) counts[w.spk] = (counts[w.spk] || 0) + 1;
  const speakers = Object.keys(counts).map(Number).sort((a, b) => a - b);
  const narrator = +Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  const pool = ['BABA', 'BON', 'CHACHA', 'BOSS', 'STRANGER', 'AMMA', 'DALAL', 'MEMBER', 'CARGO'];
  let pi = 0;
  return {
    narrator, characters: speakers.map(s => ({ id: 'spk' + s, preset: s === narrator ? 'RAKIB' : pool[pi++ % pool.length], speaker: s })),
    locations: ['village_home', 'room', 'office', 'exam_hall', 'corridor', 'road', 'field', 'kitchen', 'market', 'river', 'hospital', 'desert'].map(t => ({ id: t, type: t, time: 'day', extras: t === 'village_home' ? ['goat', 'hens'] : [] })),
  };
}

// ---------------------------------------------------------------- build
function build(cfg) {
  const base = cfg.baseDir ?? process.cwd();
  const probe = F.project({ transcript: cfg.transcript, srt: cfg.srt ?? undefined, baseDir: base, gaps: [[0, 0]] });
  let rawStory = cfg.story ? (typeof cfg.story === 'string' ? JSON.parse(fs.readFileSync(path.resolve(base, cfg.story), 'utf8')) : cfg.story) : null;
  if (!rawStory) rawStory = defaultStory(probe);
  if (cfg.title && rawStory.titleCard === undefined) rawStory.titleCard = { text: cfg.title, sub: cfg.episode ?? null };
  const ST = loadStory(rawStory, base);
  const chars = ST.chars;
  const narSpk = ST.narrator ? ST.narrator.speaker : null;
  const narId = ST.narrator ? (ST.narrator.character ?? null) : null;
  const charOf = (spk) => ST.bySpeaker[spk] ?? null;
  const locIds = Object.keys(ST.locations);
  if (!locIds.length) { ST.locations.home = { id: 'home', type: 'village_home', time: 'morning', extras: ['goat', 'hens'] }; locIds.push('home'); }

  // ---- sentences & beats
  const SENTS = probe.SENTS.map((s, i) => ({ ...s, i })).filter(s => !s.tag && s.t);
  const sceneOfSent = {};
  if (ST.scenes) ST.scenes.forEach((sc, k) => { for (let i = sc.from; i <= sc.to; i++) sceneOfSent[i] = k; });
  const beats = [];
  for (const s of SENTS) {
    const b = beats[beats.length - 1];
    const sk = sceneOfSent[s.i];
    const ndl = new Set(rawStory.narratorDialogue ?? []);
    if (b && b.spk === s.spk && b.sceneK === sk && ndl.has(s.i) === ndl.has(b.sents[b.sents.length - 1].i) && (s.e - b.s) < 8 && s.s - b.e < 1.2) { b.sents.push(s); b.e = s.e; b.t += ' ' + s.t; }
    else beats.push({ spk: s.spk, s: s.s, e: s.e, sents: [s], t: s.t, sceneK: sk });
  }
  // narrator lines inside a conversation = on-screen dialogue
  const dialogue = new Set(rawStory.narratorDialogue ?? []);
  beats.forEach((b, i) => {
    if (b.spk !== narSpk) return;
    const prev = beats[i - 1], next = beats[i + 1];
    if (b.sents.some(s => dialogue.has(s.i))) { b.dialogue = true; return; }
    if (rawStory.narratorDialogue) return;
    const short = b.e - b.s < 2.8;
    if ((prev && prev.spk !== narSpk && short) || (prev && next && prev.spk !== narSpk && next.spk !== narSpk && b.e - b.s < 4)) { b.dialogue = true; b.sents.forEach(s => dialogue.add(s.i)); }
  });
  // ---- scene assignment
  const locByType = (types) => { for (const t of types) { const id = locIds.find(id => ST.locations[id].type === t); if (id) return id; } return null; };
  let home = locIds[0], time = ST.locations[home].time ?? 'day', prevLoc = null;
  const VISIT = ['office', 'exam_hall', 'corridor', 'road', 'desert', 'field', 'hospital', 'market', 'tea_stall', 'river', 'pond', 'classroom', 'school', 'mosque', 'city_street'];
  for (const b of beats) {
    const t = b.t;
    if (b.sceneK !== undefined) {
      const sc = ST.scenes[b.sceneK];
      b.loc = sc.location; b.time = sc.time ?? ST.locations[sc.location]?.time ?? 'day'; b.memory = !!sc.memory; b.sceneMood = sc.mood; b.weather = sc.weather;
      b.onStage = sc.characters ?? null; b.sceneNote = sc;
    } else {
      if (has(t, KW.morning)) time = 'morning'; else if (has(t, KW.night)) time = 'night'; else if (has(t, KW.dusk)) time = 'dusk';
      let hitType = null, bi = 1e9;
      for (const ty of Object.keys(KW)) if (E.TYPES.includes(ty)) for (const k of KW[ty]) { const i = t.indexOf(k); if (i >= 0 && i < bi) { bi = i; hitType = ty; } }
      let loc = hitType ? locByType([hitType]) : null;
      if (!loc && prevLoc && VISIT.includes(ST.locations[prevLoc].type) && b.spk !== narSpk) loc = prevLoc;
      if (!loc) loc = home;
      if (!VISIT.includes(ST.locations[loc].type)) home = loc;
      if (time === 'night' && ['village_home', 'field', 'courtyard'].includes(ST.locations[loc].type)) loc = locByType(['room']) ?? loc;
      b.loc = loc; b.time = ['room', 'road', 'alley', 'city_street', 'village_home', 'courtyard'].includes(ST.locations[loc].type) ? time : (time === 'night' ? 'day' : time);
      b.memory = false;
    }
    prevLoc = b.loc;
    b.emo = emotionOf(t);
    b.insert = b.spk === narSpk && !b.dialogue ? (has(t, KW.phone) ? 'phone' : has(t, KW.money) && /[০-৯0-9]|বিশ|পঞ্চাশ|একশ|দশ|হাজার/.test(t) ? 'money' : null) : null;
    for (const ins of rawStory.inserts ?? []) if (b.sents.some(s => s.i === ins.at)) { b.insert = ins.type; b.insertValue = ins.value; }
  }
  // who is on stage per scene (explicit list, else everyone who speaks in this location run + narrator if on screen)
  let run = [];
  beats.forEach((b, i) => {
    if (i === 0 || beats[i - 1].loc !== b.loc || beats[i - 1].time !== b.time || beats[i - 1].memory !== b.memory) run = [];
    run.push(b); b.run = run;
  });
  for (const b of beats) {
    if (b.onStage) continue;
    const ids = [];
    if (narId && ST.narrator.onScreen !== false) ids.push(narId);
    for (const x of b.run) { const id = charOf(x.spk); if (id && !ids.includes(id) && !chars[id].__phone) ids.push(id); }
    b.onStage = ids;
  }
  // ---- gaps (silent beats): intro (if title card), scene changes into night/memory, before tense/crying lines
  const gaps = [...(rawStory.gaps ?? [])];
  if (ST.titleCard) gaps.push([0, 3]); else gaps.push([0, 0.4]);
  if (rawStory.autoGaps !== false) beats.forEach((b, i) => { const n = beats[i + 1]; if (n && (n.emo === 'tense' || n.emo === 'crying' || b.loc !== n.loc && n.time === 'night') && n.s - b.e < 1.0 && !gaps.some(g => Math.abs(g[0] - (b.e + n.s) / 2) < 3)) gaps.push([+(((b.e + n.s) / 2).toFixed(2)), 0.9]); });

  const P = F.project({ transcript: cfg.transcript, srt: cfg.srt ?? undefined, voice: cfg.voice, baseDir: base, vertical: !!cfg.vertical, gaps, narrator: narSpk, dialogue: [...dialogue], fix: rawStory.fix, tail: rawStory.tail ?? 1.4, card: ST.endCard ? 3.6 : 0.6 });
  const A = P.A;
  P.story = ST; P.beats = beats;
  // ---- shots
  if (ST.titleCard) { P.shot(0, A(0), (c) => F.card(c.lt, ST.titleCard.text, ST.titleCard.sub), undefined, 'title'); P.mood(0, A(0), 'theme'); }
  const kits = {}; const kitOf = (loc, b) => { const key = loc + b.time + (b.weather ?? ''); return kits[key] ?? (kits[key] = E.kit({ ...ST.locations[loc], time: b.time, weather: b.weather ?? ST.locations[loc].weather })); };
  let prev = null;
  beats.forEach((b, bi) => {
    const next = beats[bi + 1];
    const s0 = P.SH.length ? P.SH[P.SH.length - 1].e : 0;
    const e0 = next ? A((b.e + next.s) / 2) : A(P.AUDIO_END) + P.TAIL;
    const k = kitOf(b.loc, b);
    const newScene = !prev || prev.loc !== b.loc || prev.time !== b.time || prev.memory !== b.memory;
    const tin = !prev ? (ST.titleCard ? { type: 'fade', d: 0.8 } : { type: 'dip', d: 0.4 }) : b.memory !== prev.memory ? { type: 'white', d: 0.6 } : (b.time !== prev.time && (b.time === 'night' || prev.time === 'night')) ? { type: 'dip', d: 0.5 } : newScene ? { type: 'fade', d: 0.45 } : undefined;
    const sceneStart = newScene ? s0 : (b.run[0].__s0 ?? s0); if (newScene) b.__s0 = s0; else b.__s0 = b.run[0].__s0;
    prev = b;
    // music & ambience
    P.mood(s0, e0, b.memory ? 'memory' : (b.sceneMood ?? MOOD_OF[b.emo]));
    const amb = AMBIENCE[ST.locations[b.loc].type]; if (amb && b.time !== 'night') P.sfx(amb, s0, e0, { density: 1.4 });
    if ((b.weather ?? ST.locations[b.loc].weather) === 'rain') P.sfx('rain', s0, e0);
    if (b.time === 'night' && k.indoor) P.sfx('ticks', s0, e0, { rate: 1, vol: 0.08 });
    if (b.time === 'night' && !k.indoor) P.sfx('crickets', s0, e0);
    if (b.emo === 'tense') P.sfx('heartbeat', s0 + (e0 - s0) * 0.4, e0);
    const fx = (c) => (b.memory ? memoryFX() : '') + (b.emo === 'tense' ? `<rect width="1920" height="1080" fill="#5a0c0c" opacity="${0.16 * clamp(c.lt / 4)}" style="mix-blend-mode:multiply"/>` : '');
    const spkId = charOf(b.spk);
    // ---------------- phone call split-screen
    const callerId = spkId && chars[spkId].__phone ? spkId : (b.spk === narSpk && b.dialogue && beats[bi - 1] && charOf(beats[bi - 1].spk) && chars[charOf(beats[bi - 1].spk)].__phone ? charOf(beats[bi - 1].spk) : null);
    if (callerId) {
      const caller = chars[callerId];
      const localId = b.spk === narSpk ? narId : (beats[bi - 1] && charOf(beats[bi - 1].spk) !== callerId ? charOf(beats[bi - 1].spk) : narId);
      const local = localId ? chars[localId] : null;
      const callerKit = E.kit(caller.__phoneLocation ? ST.locations[caller.__phoneLocation] ?? { type: caller.__phoneLocation } : { type: caller.__silhouette ? 'alley' : 'room', time: b.time });
      P.shot(s0, e0, (c) => {
        let left = k.draw(c), right = callerKit.draw(c);
        if (local) left += P.actor(local, { spk: b.spk === narSpk || charOf(b.spk) === localId ? b.spk : null, expr: b.spk !== charOf(b.spk) ? EXPR_OF[b.emo] : 'worried', look: 0.4, poseR: 'phone', propHand: 'R', propSvg: S.phoneSmall(0, -6, 1.0, true) }, c, k.slots[0], k.floor, k.sc, 1);
        right += P.actor(caller, { spk: charOf(b.spk) === callerId ? b.spk : null, expr: charOf(b.spk) === callerId ? EXPR_OF[b.emo] : 'neutral', look: -0.4, poseR: 'phone', propHand: 'R', propSvg: S.phoneSmall(0, -6, 1.0, false), exprOverride: caller.__silhouette ? { mouth: 'line' } : {} }, caller.__silhouette ? { ...c, gap: true } : c, callerKit.slots[0], callerKit.floor, callerKit.sc, 6);
        const hy = (kk) => kk.floor - kk.sc * 230;
        let s = F.panel(left, { x: k.slots[0], y: hy(k), z: kf(c.lt, [[0, 1.3], [e0 - s0, 1.55]]) }, 0) + F.panel(right, { x: callerKit.slots[0], y: hy(callerKit), z: kf(c.lt, [[0, 1.2], [e0 - s0, 1.5]]) }, 960);
        s += rect(954, -5, 12, 1090, '#f3ead6', { sw: 3 });
        for (const st of b.sents) s += P.sbub(st.i, c, charOf(b.spk) === callerId ? 1440 : 480, 300, { size: 34, maxChars: 26 });
        return s + fx(c);
      }, tin, 'call');
      return;
    }
    // ---------------- stage layout for this scene
    const humans = b.onStage.filter(id => chars[id] && !chars[id].__animal);
    const beasts = b.onStage.filter(id => chars[id] && chars[id].__animal);
    const xs = {}; humans.forEach((id, i) => { xs[id] = k.slots[i % k.slots.length] + (i >= k.slots.length ? 120 : 0); });
    const ax = {}; beasts.forEach((id, i) => { const ext = [Math.min(...k.slots) - 300, Math.max(...k.slots) + 300]; ax[id] = ext[i % 2] + (i >= 2 ? (i % 2 ? 180 : -180) : 0); });
    const speakerId = (b.spk === narSpk && !b.dialogue) ? null : spkId;
    const prevSpkId = beats[bi - 1] ? charOf(beats[bi - 1].spk) : null;
    const listenerId = speakerId ? (prevSpkId && prevSpkId !== speakerId && xs[prevSpkId] !== undefined ? prevSpkId : humans.find(h => h !== speakerId) ?? null) : null;
    const focusId = speakerId && (xs[speakerId] !== undefined || ax[speakerId] !== undefined) ? speakerId : (narId && xs[narId] !== undefined ? narId : humans[0] ?? null);
    const groupMid = humans.length ? (Math.min(...humans.map(h => xs[h])) + Math.max(...humans.map(h => xs[h]))) / 2 : 960;
    const insertSplit = b.insert ? s0 + (e0 - s0) * 0.5 : e0;
    const D = insertSplit - s0;
    const establishing = newScene && D > 1.6;
    const closeEmo = ['crying', 'surprised', 'tense'].includes(b.emo);
    // one walk plan for as long as the same people stay in the same place
    const pr = beats[bi - 1], cast = humans.join(), same = !newScene && pr?.__walk?.cast === cast;
    if (same) b.__walk = pr.__walk;
    else {
      let j = bi; while (beats[j + 1] && b.run.includes(beats[j + 1]) && beats[j + 1].onStage.filter(id => chars[id] && !chars[id].__animal).join() === cast) j++;
      const end = beats[j + 1] ? A((beats[j].e + beats[j + 1].s) / 2) : A(P.AUDIO_END) + P.TAIL;
      b.__walk = { cast, t0: s0, plan: humans.length ? planWalks({ k, b, humans, xs, chars, dur: end - s0, shotD: D, prevCast: pr && pr.memory === b.memory && pr.loc === b.loc ? pr.onStage : [], speaker: speakerId }) : {} };
    }
    const walks = b.__walk.plan, walk0 = b.__walk.t0;
    const shotDraw = (c) => {
      const st = {}; for (const id of humans) if (walks[id]) st[id] = M.sample(walks[id].from, [walks[id]], c.T - walk0);
      const lead = k.walk && humans.length ? humans[0] : null, walkDx = lead ? st[lead].x - xs[lead] : 0, strolling = !!(lead && st[lead].walking);
      let body = k.draw(c);
      // classroom / exam: desks with extras
      if (k.classroom) body += classRows(P, c, humans.length ? chars[humans[0]] : K.RAKIB, EXPR_OF[b.emo]);
      // animals
      for (const id of beasts) { const a = chars[id], isSp = id === speakerId; body += g(animal({ species: a.species, color: a.color, spots: a.spots, t: c.T, seed: id.length, flip: ax[id] < 960 ? 1 : -1, expr: isSp ? (b.emo === 'angry' ? 'angry' : b.emo === 'sad' ? 'sad' : 'neutral') : 'neutral', mouth: isSp && !!P.mouthOf(b.spk, c.ta, c.gap) && P.mouthOf(b.spk, c.ta, c.gap) !== 'line', walk: strolling ? c.T * 6 : undefined }), `translate(${ax[id] + walkDx} ${k.floor + 6}) scale(${k.sc * 0.8 * (a.__scale ?? 1)})`); }
      // humans
      humans.forEach((id, i) => {
        const o = chars[id], w = st[id], x = w ? w.x : xs[id], isSp = id === speakerId, isFocus = id === focusId;
        const look = speakerId && !isSp ? Math.sign((xs[speakerId] ?? groupMid) - xs[id]) : (isSp && listenerId ? Math.sign(xs[listenerId] - xs[id]) : 0);
        const expr = isSp ? EXPR_OF[b.emo] : (id === narId && !speakerId ? EXPR_OF[b.emo] : REACT[b.emo]);
        const pose = {};
        if (w?.walking) { // the motion engine walks them; in the turn the front figure leads into the profile
          if (w.view === 'side') Object.assign(pose, { __draw: (oo) => L.characterSide(oo, w.dir < 0 ? 'left' : 'right'), rig: w.rig, head34: w.head34 });
          else Object.assign(pose, { faceTurn: w.dir * 0.9 * (w.faceK ?? 0), yaw: w.dir * 0.92 * (w.faceK ?? 0), sitLift: w.lift });
          pose.drag = w.vel * 0.8;
        }
        else if (isSp && b.emo === 'angry' && listenerId) pose[(xs[listenerId] < xs[id]) ? 'poseL' : 'poseR'] = 'point';
        else if (expr === 'crying') Object.assign(pose, { poseL: 'fold', poseR: 'fold' });
        else if (isSp && b.emo === 'happy') pose.poseR = [40, 70];
        if (!w?.walking && look) Object.assign(pose, { yaw: look * 0.42, faceTurn: look * 0.5 });      // in talk the body opens towards the other
        if (o.prop === 'stick' && !w?.walking) pose.poseR = pose.poseR ?? [14, 4];
        body += P.actor(o, { spk: isSp || (id === narId && b.spk === narSpk && b.dialogue) ? b.spk : undefined, expr, look, lookY: expr === 'sad' ? 0.5 : 0, lidAdd: expr === 'sad' ? 0.2 : undefined, ...pose }, c, x, k.floor, k.sc, i + 1);
      });
      if (k.desk && humans.length > 1) body += S.deskFront(xs[humans[1]] + walkDx, 760, 520);
      // bubbles
      if (speakerId) { const bx = (xs[speakerId] ?? ax[speakerId] ?? 960) + walkDx, sc = chars[speakerId].__scale ?? 1, top = chars[speakerId].__animal ? k.floor - k.sc * 0.8 * 170 : k.floor - k.sc * sc * 330; for (const st of b.sents) body += P.sbub(st.i, c, bx, top - 30, { size: 32, maxChars: 30 }); }
      // camera
      const fx0 = focusId ? ((xs[focusId] ?? ax[focusId]) + walkDx) : groupMid + walkDx;
      const fsc = focusId && chars[focusId] && !chars[focusId].__animal ? (chars[focusId].__scale ?? 1) : 0.8;
      const faceY = k.floor - k.sc * fsc * 238, midY = k.floor - k.sc * 200;
      let cm;
      if (establishing && c.lt < 1.8) cm = kf(c.lt, [[0, { x: groupMid + walkDx, y: 540, z: 1.0 }], [1.8, { x: groupMid + walkDx, y: midY, z: 1.15 }]]);
      else if (speakerId && listenerId) { const mx = ((xs[speakerId] + xs[listenerId]) / 2) + walkDx; const t0 = establishing ? 1.8 : 0; cm = kf(c.lt, [[t0, { x: mx, y: midY, z: 1.3 }], [t0 + Math.max(0.6, (D - t0) * 0.45), { x: mx, y: midY, z: 1.32 }], [D, { x: fx0, y: faceY + 40, z: closeEmo ? 2.1 : 1.75 }]]); }
      else if (closeEmo || (speakerId && !listenerId)) cm = kf(c.lt, [[establishing ? 1.8 : 0, { x: fx0, y: faceY + 70, z: 1.45 }], [D, { x: fx0, y: faceY + 30, z: closeEmo ? 2.3 : 1.8 }]]);
      else { const push = bi % 2 === 0; cm = kf(c.lt, [[establishing ? 1.8 : 0, { x: (fx0 + groupMid + walkDx) / 2, y: midY, z: push ? 1.15 : 1.5 }], [D, { x: fx0, y: midY - 10, z: push ? 1.5 : 1.2 }]]); }
      return cam(body, cm, 0, 0, k.bw) + fx(c);
    };
    P.shot(s0, insertSplit, shotDraw, tin, speakerId ? 'dialogue' : 'narration');
    // ---------------- inserts
    if (b.insert) {
      const ins = b.insert, val = b.insertValue ?? takaValue(b.t), skin = narId ? chars[narId].skin : C.skin;
      if (ins === 'phone') P.sfx('phone', insertSplit, e0 - 0.2);
      if (ins === 'money') P.sfx('coins', insertSplit + 0.6);
      P.shot(insertSplit, e0, (c) => {
        const z = kf(c.lt, [[0, 1.0], [e0 - insertSplit, 1.18]]);
        if (ins === 'phone') return `<rect width="1920" height="1080" fill="#14161c"/>` + cam(S.phoneFrame(S.incomingCall(c.T, {}), { bg: '#1c2a2e' }), { x: 960, y: 540, z: kf(c.lt, [[0, 1.08], [e0 - insertSplit, 1.0]]) });
        if (ins === 'money') return cam(wallet(c.lt, val, skin), { x: 960, y: 560, z });
        if (ins === 'clock') return cam(`<rect width="1920" height="1080" fill="#d9c6a0"/>` + S.wallClock(960, 540, 300, 9 + c.lt * 2, (c.lt * 120) % 60), { x: 960, y: 540, z });
        return cam(`<rect width="1920" height="1080" fill="#5c4434"/>` + g(rect(-360, -240, 720, 480, '#fbf8f0', { sw: 3, rx: 6 }) + F.wrap(String(val), 22).map((l, i) => text(0, -40 + i * 70, l, { size: 52 })).join(''), `translate(960 540) rotate(-2) scale(${pop(c.lt, 0, 0.35)})`), { x: 960, y: 540, z });
      }, undefined, 'insert-' + ins);
    }
  });
  const last = P.SH[P.SH.length - 1].e;
  if (ST.endCard) P.shot(last, P.TOTAL, (c) => F.card(c.lt, ST.endCard.text, ST.endCard.sub ?? null), { type: 'dip', d: 1.0 }, 'end');
  else P.shot(last, P.TOTAL, (c) => `<rect width="1920" height="1080" fill="#000"/>`, { type: 'dip', d: 0.6 }, 'end');
  return P;
}

// ---------------------------------------------------------------- walking
const GAIT_OF = { angry: 'angry', tense: 'sneak', happy: 'happy', sad: 'tired', crying: 'tired', worried: 'tired' };
const gaitOf = (o, emo) => M.GAITS[o.age === 'elder' || o.old || o.prop === 'stick' ? 'old' : ['child', 'toddler'].includes(o.age) ? 'child' : GAIT_OF[emo] ?? 'normal'];
/** one walk of the motion engine from x0 to x1 (T seconds), feet planted on the ground */
function walkSeg(o, G, x0, x1, t0, T, unit, stop) {
  const st = (x) => M.flags({ x, vis: true, post: 'stand', fdir: Math.sign(x1 - x0) || 1, yOff: 0, zScale: 1 });
  const dist = Math.abs(x1 - x0) / unit, g0 = { ...G, speed: dist / T }, cyc0 = Math.min(94 / G.duty, 2 * G.A / G.duty * Math.sqrt(Math.max(0.5, g0.speed / G.speed)));
  const n = Math.max(0.5, Math.round(dist / cyc0 * 2) / 2);
  return { kind: 'move', view: 'side', G: g0, dir: Math.sign(x1 - x0) || 1, turnIn: false, turnOut: stop, from: st(x0), to: st(x1), t0, t1: t0 + T, n, cyc: dist / n, ph0: G.duty / 2 };
}
/** who walks in this scene: everybody along a road (then they stop and talk), or somebody who has just arrived. `prevCast` = people of the scene before */
function planWalks({ k, b, humans, xs, chars, dur, shotD, prevCast, speaker }) {
  const plan = {}, uOf = (id) => k.sc * (chars[id].__scale ?? 1);
  if (k.walk) {
    const v = Math.min(...humans.map(id => gaitOf(chars[id], b.emo).speed * uOf(id))), lo = Math.min(...humans.map(id => xs[id])), hi = Math.max(...humans.map(id => xs[id]));
    const room = Math.max(300, 2 * Math.min(lo - 420, k.bw - 420 - hi)), full = v * (dur + 0.4), stop = full > room + v * 1.2, dist = stop ? room : full;
    for (const id of humans) plan[id] = walkSeg(chars[id], gaitOf(chars[id], b.emo), xs[id] + dist / 2, xs[id] - dist / 2, 0, dist / v, uOf(id), stop);
    return plan;
  }
  if (k.desk || k.classroom || shotD < 2.6) return plan;
  const lo = Math.min(...humans.map(id => xs[id])), hi = Math.max(...humans.map(id => xs[id]));
  const id = [...humans].reverse().find(i => i !== speaker && !prevCast.includes(i) && (xs[i] === lo || xs[i] === hi)); if (!id) return plan;
  const G = gaitOf(chars[id], b.emo), side = humans.length > 1 ? (xs[id] === hi ? 1 : -1) : (xs[id] < k.bw / 2 ? -1 : 1), T = Math.min(2.6, shotD * 0.7);
  plan[id] = walkSeg(chars[id], G, xs[id] + side * G.speed * uOf(id) * T, xs[id], 0, T, uOf(id), true); return plan;
}

// ---------------------------------------------------------------- helper visuals
function classRows(P, c, hero, expr) {
  let s = '';
  const row = (y, sc, xs) => xs.forEach((x, i) => { const base = K.CAND[i % K.CAND.length]; s += P.actor(base, { expr: base.expr, lookY: 0.6, poseR: [24, -64 + Math.sin(c.T * 14 + i) * 4], poseL: [14, -70] }, c, x, y, sc, i + 3) + S.desk(x, y - 128 * sc, 230 * sc); });
  row(730, 0.72, [470, 790, 1130, 1450]); row(870, 0.9, [340, 720, 1200, 1580]);
  return s;
}
function wallet(lt, val, sk) {
  const open = sm(lt / 0.6);
  let s = `<rect width="1920" height="1080" fill="#3e2c20"/><circle cx="960" cy="560" r="720" fill="#7a5a40" opacity=".55"/>`;
  for (const sd of [-1, 1]) s += ell(960 + sd * 360, 640, 90, 150, sk, { sw: 4 }) + ell(960 + sd * 300, 520, 40, 70, sk, { sw: 3.5 });
  const half = (sd, scl) => g(rect(0, -170, 330, 340, sd < 0 ? '#6e4428' : '#7a4c2e', { rx: 22, sw: 4 }) + rect(18, -150, 294, 300, 'none', { stroke: '#a77447', sw: 2.6, rx: 14 }) + (sd < 0 ? '' : rect(30, -120, 270, 120, '#5e3820', { rx: 10, sw: 3 })), `translate(960 600) scale(${sd * scl} 1)`);
  s += half(-1, 1) + S.taka(800, 540 + 30 * (1 - open), 1.4, val, '#e0a85c') + g(rect(30, -40, 270, 170, '#5e3820', { rx: 10, sw: 3 }), 'translate(960 600) scale(-1 1)') + half(1, 0.08 + 0.92 * open);
  for (const sd of [-1, 1]) s += ell(960 + sd * 318, 500, 34, 54, sk, { sw: 3.5 });
  return s;
}
module.exports = { KW, has, emotionOf, EXPR_OF, MOOD_OF, AMBIENCE, build, KW, emotionOf };
