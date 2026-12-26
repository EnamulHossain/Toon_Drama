// =====================================================================================
//  CHECK — reads a screenplay the way the film would be made and says what is wrong BEFORE rendering.
//    node make.js --check --play screenplay.json [--voice v.mp3 --json t.json --srt t.srt] [--vertical]
//  error   = the film would be wrong or would not render (exit code 1)
//  warning = probably not what was meant        hint = could be directed better
// =====================================================================================
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const EMO = () => require('./actions').EXPRS;
const TIME_NAMES = ['morning', 'day', 'golden', 'dusk', 'night', 'evening', 'sunset', 'afternoon', 'noon', 'dawn', 'midnight'];
const KNOWN = {
  top: 'title bubbles subtitleStyle thumb endHold exactDuration titleCard endCard endMusic endStinger characters locations voice narrator scenes fix gaps gestures cuts library intro recap toon grade lighting reactions tail autoSound skipLines levels physics description soundNotes notes vertical aspect episode language plan autoSplit validateActions micro smooth',
  scene: 'location time weather toon cast mood music memory transition ambience acoustics grade lighting particles dof physics tint title name beats note notes autoSplit envState soundProfile facing',
  beat: 'by say lines vo emotion face facing fx shot on ots move ease dof particles style bubbleStyle gesture do insert overlay sfx dur pause transition split splitLoc grade lighting physics jcut lcut lowerThird angle toon talk vignette reactions shake note notes autoSplit possessed envState silenceDrop voiceFx autoSound micro',
  voice: 'audio transcript srt',
};
const LIST = {
  mood: ['theme', 'sad', 'memory', 'sparse', 'swell', 'light', 'happy', 'comedy', 'satire', 'action', 'tense', 'romantic', 'none'],
  weather: ['clear', 'rain', 'fog', 'none'], transition: ['fade', 'dip', 'white', 'cut', 'wipe', 'zoom', 'match'], angle: ['low', 'high', 'eye'],
  move: ['push', 'pull', 'still', 'pan', 'follow', 'cam_zoom_in', 'cam_zoom_out', 'cam_pan_left', 'cam_pan_right', 'cam_shake', 'drone_pan', 'drone_pan_left', 'drone_pan_right'],
  ease: ['sm', 'eio', 'eout', 'ein', 'lin', 'back', 'snappish', 'gentle', 'dramatic', 'overshoot'],
  style: ['normal', 'thought', 'angry', 'shout', 'phone', 'whisper'], facing: ['front', 'left', 'right', '3/4L', '3/4R', 'side_left', 'side_right', 'back'],
  insert: ['photo', 'money', 'text', 'letter', 'object', 'clock', 'card', 'image', 'sms_scam', 'sms_edit', 'sms_trap', 'punchline_card', 'warning_outro', 'vip_sticker', 'window_mirpur10', 'window_metro'], acoustics: ['indoor', 'hall', 'street', 'outdoor'], dof: ['off', 'soft', 'strong'],
  grade: ['vintage_sepia', 'cool_thriller', 'golden_drama', 'noir_mono', 'vibrant_morning', 'cool', 'tense', 'warm', 'memory', 'none'],
};
const distance = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; };
const near = (w, list) => { const l = list.map(v => [distance(String(w).toLowerCase(), v.toLowerCase()), v]).sort((a, b) => a[0] - b[0])[0]; return l && l[0] <= Math.max(2, String(w).length * 0.4) ? `, did you mean "${l[1]}"?` : ''; };
const short = (t, n = 46) => { t = String(t ?? ''); return t.length > n ? t.slice(0, n) + '…' : t; };
/** sound names audio.py really knows (plus files in root sounds/ and screenplay sounds/) */
const soundNames = (extraDir) => {
  const src = fs.readFileSync(path.join(__dirname, 'audio.py'), 'utf8'), out = new Set();
  for (const m of src.matchAll(/^(?:FX|AMB)\s*=\s*\{([\s\S]*?)\n?\}/gm)) for (const k of m[1].matchAll(/'([a-z_]+)'\s*:/g)) out.add(k[1]);
  for (const dir of [extraDir, path.join(__dirname, '..', 'sounds'), path.join(__dirname, 'sounds')]) {
    if (!dir || !fs.existsSync(dir)) continue;
    for (const fn of fs.readdirSync(dir)) {
      if (!/\.(wav|mp3|ogg|m4a|flac)$/i.test(fn)) continue;
      const raw = fn.replace(/\.[^.]+$/, ''), norm = raw.toLowerCase().replace(/[-\s]+/g, '_');
      out.add(raw); out.add(norm);
      for (const tok of norm.split('_')) if (tok.length >= 3) out.add(tok);
    }
  }
  return [...out];
};

/** check({screenplay, baseDir, voice, transcript, srt, vertical}) -> { errors, warnings, hints, stats, P } */
function check(cfg) {
  const errors = [], warnings = [], hints = [];
  const E = (m) => { if (!errors.includes(m)) errors.push(m); }, W = (m) => { if (!warnings.includes(m)) warnings.push(m); }, H = (m) => { if (!hints.includes(m)) hints.push(m); };
  const file = path.resolve(cfg.baseDir ?? '.', cfg.screenplay), base = path.dirname(file);
  const done = (P, stats) => ({ errors, warnings, hints, stats: stats ?? null, P: P ?? null });
  let SP;
  try { SP = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { E(`the screenplay cannot be read as JSON: ${e.message}`); return done(); }
  const keysOf = (o, kind, where) => { const ok = KNOWN[kind].split(' '); for (const k of Object.keys(o)) if (!k.startsWith('_') && !k.startsWith('$') && !ok.includes(k)) W(`${where}: unknown field "${k}" is ignored${near(k, ok)}`); };
  const oneOf = (v, kind, where, list = LIST[kind]) => { if (v !== undefined && v !== null && v !== false && !(typeof v !== 'string') && !list.includes(v)) W(`${where}: unknown ${kind} "${v}"${near(v, list) || ` (known: ${list.join(' ')})`}`); };
  const envs = require('./envs'), { PROPS } = require('./props'), sounds = soundNames(path.join(base, 'sounds'));

  // ---------------------------------------------------------------- what is written
  keysOf(SP, 'top', 'top level');
  if (SP.voice) keysOf(SP.voice, 'voice', 'voice');
  oneOf(SP.endMusic, 'mood', 'endMusic'); oneOf(SP.grade, 'grade', 'top level');
  const chars = SP.characters ?? [], ids = chars.map(c => c.id);
  if (!chars.length) E('no "characters"');
  ids.forEach((id, i) => { if (!id) E(`character ${i} has no "id"`); else if (ids.indexOf(id) !== i) E(`two characters have the id "${id}"`); });
  const { OUTFIT, AGES } = require('./designer'), K = require('./cast_presets'), { SPECIES } = require('./animals');
  for (const c of chars) {
    if (c.preset && !K[c.preset]) W(`character "${c.id}": unknown preset "${c.preset}"${near(c.preset, Object.keys(K))}`);
    if (c.outfit?.type && !OUTFIT.includes(c.outfit.type)) W(`character "${c.id}": unknown outfit "${c.outfit.type}", a shirt with trousers is drawn${near(c.outfit.type, OUTFIT)}`);
    if (c.kind === 'animal' && c.species && !SPECIES.includes(c.species)) W(`character "${c.id}": unknown animal "${c.species}", a goat is drawn${near(c.species, SPECIES)}`);
    if (c.kind !== 'animal' && !c.preset) {
      if (c.gender && !['male', 'female'].includes(c.gender)) W(`character "${c.id}": gender "${c.gender}" must be male or female`);
      if (c.age && !AGES.includes(c.age)) W(`character "${c.id}": unknown age "${c.age}" (baby toddler child teen young adult middle elder)`);
    }
  }
  const locList = Array.isArray(SP.locations) ? SP.locations : Object.entries(SP.locations ?? {}).map(([id, l]) => ({ id, ...l }));
  if (!locList.length) E('no "locations"');
  for (const l of locList) {
    const effType = l.type ?? ((l.bg || l.bgImage || l.layers?.bg) ? 'image' : '');
    if (!envs.TYPES.includes(effType)) E(`location "${l.id}": unknown type "${l.type}", a village home would be drawn${near(l.type ?? '', envs.TYPES)}`);
    oneOf(l.time, 'time', `location "${l.id}"`, TIME_NAMES); oneOf(l.weather, 'weather', `location "${l.id}"`);
    const imgFields = [l.bg, l.bgImage, l.bgNight, l.mid, l.midNight, l.fg, l.fgNight, l.pitFg,
      l.layers?.bg, l.layers?.bgNight, l.layers?.mid, l.layers?.midNight, l.layers?.fg, l.layers?.fgNight, l.layers?.pitFg].filter(Boolean);
    for (const src of imgFields) {
      if (typeof src === 'string' && !/^(data:|https?:|file:)/.test(src)) {
        const res = envs.resolveImage ? envs.resolveImage(src, base) : null;
        if (res?.missing) W(`location "${l.id}": image file not found: "${src}"`);
      }
    }
  }
  const todo = (o, where) => { for (const [k, v] of Object.entries(o ?? {})) if (k === '_todo' || (typeof v === 'string' && /^TODO\b/i.test(v))) W(`${where}: still to be decided: ${short(k === '_todo' ? [].concat(v).join(' / ') : v, 90)}`); };
  todo(SP, 'top level'); chars.forEach(c => todo(c, `character "${c.id}"`)); locList.forEach(l => todo(l, `location "${l.id}"`));

  const hasVoice = !!(SP.voice || cfg.voice), flat = [];
  (SP.scenes ?? []).forEach((sc, si) => {
    const ws = `scene ${si}`;
    keysOf(sc, 'scene', ws); todo(sc, ws);
    oneOf(sc.time, 'time', ws, TIME_NAMES); for (const k of ['weather', 'mood', 'transition', 'grade', 'acoustics', 'dof']) oneOf(sc[k], k, ws);
    oneOf(sc.music, 'mood', ws);
    if (Array.isArray(sc.ambience)) for (const a of sc.ambience) oneOf(a, 'sound', `${ws} ambience`, sounds);
    if (!sc.beats?.length) W(`${ws} has no beats, it will not be seen`);
    (sc.beats ?? []).forEach((b, bi) => {
      const w = `scene ${si} beat ${bi}`;
      flat.push({ b, si, bi, w, sc });
      keysOf(b, 'beat', w); todo(b, w);
      oneOf(b.emotion, 'emotion', w, EMO()); oneOf(b.transition, 'transition', w); oneOf(b.move, 'move', w); oneOf(b.grade, 'grade', w); oneOf(b.dof, 'dof', w); oneOf(b.angle, 'angle', w); oneOf(b.talk, 'talk', w, ['still', 'low', 'calm', 'normal', 'lively']);
      oneOf(b.style ?? b.bubbleStyle, 'style', w); if (typeof b.ease === 'string') oneOf(b.ease, 'ease', w);
      for (const [id, f] of Object.entries(b.face ?? {})) { if (!ids.includes(id)) W(`${w}: "face" names "${id}", who is not a character`); for (const x of String(f).split('>')) oneOf(x.split('@')[0].trim(), 'face', w, EMO()); }
      for (const [id, f] of Object.entries(b.facing ?? {})) { if (!ids.includes(id)) W(`${w}: "facing" names "${id}", who is not a character`); oneOf(f, 'facing', w); }
      for (const s of [].concat(b.sfx ?? [])) oneOf(String(s).split('@')[0], 'sound', w, sounds);
      if (b.insert) {
        oneOf(b.insert.type, 'insert', w);
        if (!b.insert.type) W(`${w}: the insert has no "type"`);
        if (b.insert.type === 'photo' && !ids.includes(b.insert.of)) E(`${w}: photo insert of "${b.insert.of}", who is not a character`);
        if (b.insert.type === 'object') oneOf(b.insert.prop ?? '(none)', 'prop', w, Object.keys(PROPS));
        if (b.do?.length) H(`${w}: an insert fills the whole picture, its "do" actions happen unseen (put them in the beat before or after to show them)`);
      }
      if (b.do !== undefined && !Array.isArray(b.do)) E(`${w}: "do" must be a list`);
      if (!hasVoice && b.lines) W(`${w} has "lines" but the screenplay has no "voice"`);
      if (hasVoice && b.say && !b.lines) E(`${w}: with a voice "say" is not used, give the sentence numbers instead: "lines": [first, last]  ("${short(b.say)}")`);
    });
  });

  // ---------------------------------------------------------------- what the engine makes of it
  let P = null;
  const oldWarn = console.warn; const fromEngine = [];
  console.warn = (...a) => fromEngine.push(a.join(' ').replace(/^screenplay warning: /, ''));
  try {
    const { build } = require('./play');
    P = build({ screenplay: file, baseDir: base, vertical: !!cfg.vertical, voice: cfg.voice, transcript: cfg.transcript, srt: cfg.srt });
    for (const m of require('./framework').validate(P)) E(m);
    for (const b of P.beats) try { P.frame((b.T0 + b.T1) / 2); } catch (e) { E(`scene ${b.si} beat ${b.bi} cannot be drawn: ${e.message}`); }
  } catch (e) { E(e.message.replace(/^screenplay: /, '')); }
  finally { console.warn = oldWarn; }
  fromEngine.forEach(W);
  if (!P) return done();
  try { for (const m of require('./qa').qa(P)) W(m); } catch (e) { H('automatic QA could not run: ' + e.message); }
  try { require('./action_validator').validateActions(P, SP, { E, W, H }); } catch (e) { H('action validator could not run: ' + e.message); }
  if (SP.plan) try { require('./visualplan').planCheck(SP, base, E, W, H); } catch (e) { W('plan check failed: ' + e.message); }

  const ST = P.story, S = P.SENTS, stats = { length: +P.TOTAL.toFixed(1), scenes: (SP.scenes ?? []).length, beats: P.beats.length };
  const name = (id) => id ?? 'nobody', spots = new Set();
  if (P.hasVoice) {
    // ---- every spoken sentence once, in order
    const voice = SP.voice ?? { audio: cfg.voice };
    const TR = require('./transcript'), said = TR.describe(P.trInfo);
    if (said) (P.trInfo.ignored ? W : (m) => { stats.files = m; })(said.replace(/^WARNING: /, ''));
    const spoken = S.map((s, i) => i).filter(i => !S[i].tag);
    stats.lines = spoken.length;
    const used = {}; let last = -1;
    for (const { b, w } of flat) {
      if (!b.lines) continue;
      const [a, z] = [].concat(b.lines, b.lines).slice(0, 2);
      if (z < a) E(`${w}: lines [${a}, ${z}] run backwards`);
      if (a <= last) E(`${w}: lines [${a}, ${z}] come after line ${last}. The voice plays from start to end, so beats must follow the order of the lines`);
      last = Math.max(last, z);
      for (let i = a; i <= z; i++) (used[i] = used[i] ?? []).push(w);
    }
    for (const i of spoken) if (used[i]?.length > 1) W(`line ${i} is used in ${used[i].length} beats (${used[i].join(', ')}): "${short(S[i].t)}"`);
    const missing = spoken.filter(i => !used[i] && !P.skipLines.has(i));
    for (let k = 0; k < missing.length;) { let e = k; while (missing[e + 1] !== undefined && !spoken.some(x => x > missing[e] && x < missing[e + 1])) e++; const a = missing[k], z = missing[e]; E(`line${a === z ? ` ${a} is` : `s ${a}-${z} are`} heard but belong${a === z ? 's' : ''} to no beat: "${short(S[a].t)}"${a === z ? '' : ` … "${short(S[z].t, 30)}"`}. Add a beat with "lines": [${a}, ${z}] (or list them in "skipLines")`); k = e + 1; }

    // ---- who says it
    const speakers = [...new Set(spoken.map(i => S[i].spk))], label = (k) => P.trInfo?.labels?.[k] && !/\d/.test(P.trInfo.labels[k]) ? `${k} (${P.trInfo.labels[k]})` : k;
    const narSpk = P.narratorSpeaker, narChar = ST.narrator?.character ?? (narSpk !== null ? ST.bySpeaker[narSpk] : null) ?? null;
    const speakerChars = {}; for (const c of chars) for (const sk of [].concat(c.speaker ?? [])) (speakerChars[sk] ??= new Set()).add(c.id);
    stats.speakers = speakers.length;
    if (speakers.length > 1) for (const k of speakers) if (ST.bySpeaker[k] === undefined && k !== narSpk) { const i = spoken.find(x => S[x].spk === k); E(`speaker ${label(k)} of the transcript has no character: give one "speaker": ${k}  (first says line ${i}: "${short(S[i].t)}")`); }
    for (const c of chars) for (const k of [].concat(c.speaker ?? [])) if (!speakers.includes(k)) W(`character "${c.id}" has speaker ${k}, who says nothing in the transcript`);
    if (speakers.length > 1) for (const { b, w } of flat) {
      if (!b.lines) continue;
      const [a, z] = [].concat(b.lines, b.lines).slice(0, 2), ks = [...new Set(spoken.filter(i => i >= a && i <= z).map(i => S[i].spk))];
      if (ks.length > 1) W(`${w}: lines [${a}, ${z}] are spoken by ${ks.length} people (${ks.map(k => ST.bySpeaker[k] ?? k).join(', ')}), but a beat has one speaker: split it`);
      const k = ks[0], who = ST.bySpeaker[k] ?? null; if (k === undefined) continue;
      const allowed = speakerChars[k];
      if (k === narSpk) { if (b.by && b.by !== 'narrator' && b.by !== narChar && !allowed?.has(b.by)) W(`${w}: "${short(S[a].t)}" is the narrator's voice, but "${b.by}" moves the mouth`); }
      else if (!b.by) W(`${w}: no "by". Line ${a} is the voice of "${name(who)}"`);
      else if (b.by !== who && !allowed?.has(b.by) && !(b.by === 'narrator' && !who)) E(`${w}: line ${a} "${short(S[a].t)}" is the voice of "${name(who)}", but "by" is "${b.by}"`);
    }
    // ---- is it the right sound file
    const audio = voice.audio && path.resolve(base, voice.audio);
    if (audio && fs.existsSync(audio)) {
      const d = +String(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', audio], { encoding: 'utf8' }).stdout).trim(), end = S.length ? S[S.length - 1].e : 0;
      if (!d) W('the voice file could not be measured with ffprobe, is it a sound file?');
      else { stats.voice = +d.toFixed(1); if (end > d + 1.5) E(`the transcript runs to ${end.toFixed(1)} s but the sound is only ${d.toFixed(1)} s long: do the two belong together?`); else if (d > end + 6) W(`the sound is ${d.toFixed(1)} s long but the transcript ends at ${end.toFixed(1)} s: the last ${(d - end).toFixed(1)} s are not used`); }
    }
  }

  // ---------------------------------------------------------------- picture
  const visible = (T) => P.actorPosAt(T), human = (id) => !ST.chars[id]?.__animal;
  let run = 0, prevKey = null, still = 0, stillFrom = null, runFrom = null;
  P.beats.forEach((b, k) => {
    const w = `scene ${b.si} beat ${b.bi}`, d = b.T1 - b.T0, raw = flat[k].b, split = Array.isArray(b.split);
    if (d > 11) H(`${w} is one picture for ${d.toFixed(1)} s: split it into two beats with another shot${b.sent && b.sent[1] > b.sent[0] ? ` (it holds lines ${b.sent[0]}-${b.sent[1]})` : ''}`);
    if (b.newScene && !b.insert && !['wide', 'full', 'two'].includes(b.shot)) H(`scene ${b.si} opens with "${b.shot}": a wide first picture shows where we are`);
    const key = b.si + '|' + b.shot + '|' + [].concat(b.on ?? []).join();
    if (key === prevKey && !b.insert && !split) { if (++run === 4) H(`from ${runFrom} on, ${run} beats in a row have the same picture (${b.shot} of ${[].concat(b.on ?? ['all']).join(', ')}): change the shot or add an insert`); } else { run = 1; runFrom = w; }
    prevKey = split ? null : key;
    const acts = (raw.do ?? []).length || b.insert || split; if (acts) still = 0; else { if (!still) stillFrom = w; still += d; if (still > 18 && still - d <= 18) H(`from ${stillFrom} on, nobody does anything for ${still.toFixed(0)} s: give somebody an action ("do")`); }
    if (b.insert || split) return;
    const T = b.T0 + d * 0.5, at = visible(T), sp = b.speaker, me = at.find(a => a.id === sp);
    if (sp && !b.vo) {
      if (!me) { if (!ST.chars[sp]?.__phone) W(`${w}: "${sp}" speaks but is not in the picture (the line becomes a subtitle). Add them to the scene's cast, let them enter, or use "split" for a phone call`); }
      else if ((me.sx < -10 || me.sx > P.OUT_W + 10) && (b.T1 - b.T0) > 1) W(`${w}: "${sp}" speaks outside the ${b.shot} picture${b.on ? ` (it looks at ${[].concat(b.on).join(', ')})` : ''}`);
    }
    const list = at.filter(a => human(a.id) && a.sx > 0 && a.sx < P.OUT_W);
    const held = (id) => { const x = P.beats[k].s1?.[id]; return x && (x.on || x.ride); };
    const close = (raw.do ?? []).some(x => /^(hug|fight|console|support|hold_child|put_down|slap|shove|give|ride|get_off|walk_hand|walk_with)/.test(x));
    if (!close) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], c = list[j], apart = Math.abs(a.sx - c.sx) / Math.min(a.h, c.h);
      if (apart < 0.16 && Math.abs(a.sy - c.sy) < 0.12 * a.h && !held(a.id) && !held(c.id) && !spots.has(b.si + a.id + c.id) && spots.add(b.si + a.id + c.id)) W(`from ${w} on, "${a.id}" and "${c.id}" stand on the same spot (x ${a.worldX} and ${c.worldX})`);
    }
    for (const i of b.sent ? Array.from({ length: b.sent[1] - b.sent[0] + 1 }, (_, n) => b.sent[0] + n) : []) if (S[i] && !S[i].tag && sp && S[i].t.length > 130) H(`line ${i} is ${S[i].t.length} letters long, the speech bubble gets very big`);
  });
  // ---- people who cannot be told apart
  const look = (c) => { const o = ST.chars[c.id]; return o && !o.__animal ? [o.gender, o.age, o.hair, o.headwear, o.top, o.skirt ?? o.lungi ?? o.pajama, o.beard, o.mustache, o.glasses, o.hijabColor].join('|') : null; };
  const seen = {}; for (const c of chars) { const l = look(c); if (!l) continue; if (seen[l]) W(`"${seen[l]}" and "${c.id}" look the same: change the colour of the clothes, the hair or the headwear`); else seen[l] = c.id; }
  const inFilm = new Set(P.beats.flatMap(b => [...Object.keys(b.s0 ?? {}), ...(b.split ?? []), b.insert?.of, b.by].filter(Boolean)));
  for (const c of chars) if (!inFilm.has(c.id)) H(`character "${c.id}" never appears`);
  return done(P, stats);
}

/** prints a report, returns true when there is no error */
function report(r, { quiet = false, max = 40 } = {}) {
  const part = (title, l) => { if (!l.length) return; console.log(`\n${title} (${l.length})`); l.slice(0, max).forEach(m => console.log('  - ' + m)); if (l.length > max) console.log(`  … and ${l.length - max} more`); };
  const s = r.stats;
  if (s) console.log(`film: ${s.length} s, ${s.scenes} scenes, ${s.beats} beats${s.lines ? `, ${s.lines} spoken lines by ${s.speakers} speaker(s)` : ''}`);
  if (s?.files) console.log(s.files);
  part('ERRORS, must be fixed', r.errors); part('WARNINGS, probably not meant', r.warnings); if (!quiet) part('HINTS for better directing', r.hints);
  console.log(r.errors.length ? '\nCHECK FAILED: fix the errors, then run the check again' : r.warnings.length ? '\ncheck passed, read the warnings' : '\ncheck passed');
  return !r.errors.length;
}
module.exports = { check, report };
