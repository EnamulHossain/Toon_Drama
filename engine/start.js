// =====================================================================================
//  START — voice + transcript (+ optional visual.md) -> a smart-mapped draft screenplay
//          with every line in its place.
//
//    node make.js --start my_folder   [--voice v.mp3 --json t.json --srt s.srt --guide guide.md --visual visual.md --out dir]
//
//  Writes  screenplay.json  (lines, speakers, smart-mapped places, envState, actions, props,
//                            sfx/silenceDrop/voiceFx, emotions, camera moves; marks "_todo"
//                            where a person or an AI must review/decide)
//          lines.md         (all sentences with number, speaker and time)
//          TASK.md          (what to do next, step by step, with the user's own guideline)
//          visual_plan.json / visual_plan.md  (when visual.md/visual.text is present)
//  Nothing that exists is overwritten: a second run writes screenplay.draft.json.
// =====================================================================================
const fs = require('fs'), path = require('path');
const TR = require('./transcript');
const { KW, has, emotionOf, EXPR_OF, MOOD_OF } = require('./auto');
const VP = require('./visualplan');
const { inferProfile } = require('./body_profile');
const ENGINE = __dirname;
const AUDIO = /\.(mp3|wav|m4a|ogg|flac|aac|opus)$/i, OURS = /^(lines\.md|TASK\.md|README\.md|visual_plan\.md)$/i;

/** the voice, word times, subtitle, visual timeline and guideline files of a folder */
function findFiles(dir) {
  const out = { voice: null, json: null, srt: null, visual: null, guides: [], notes: [] }, all = fs.readdirSync(dir).filter(f => fs.statSync(path.join(dir, f)).isFile()).sort();
  const pick = (kind, l) => { if (l.length > 1) out.notes.push(`${l.length} ${kind} files in the folder, "${l[0]}" is used (choose another with --${kind === 'sound' ? 'voice' : kind})`); return l[0] ? path.join(dir, l[0]) : null; };
  out.voice = pick('sound', all.filter(f => AUDIO.test(f)).sort((a, b) => /voice|audio|vo/i.test(b) - /voice|audio|vo/i.test(a)));
  out.srt = pick('srt', all.filter(f => /\.(srt|vtt)$/i.test(f)));
  out.json = pick('json', all.filter(f => {
    if (!/\.json$/i.test(f) || /^(screenplay|story|visual_plan)/i.test(f)) return false;
    try { const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); return !j.scenes && !j.characters?.[0]?.id && TR.loadWords(j).length > 0; } catch { return false; }
  }));
  const visFiles = all.filter(f => /^visual\.(md|text|txt)$/i.test(f)).sort((a, b) => /\.md$/i.test(b) - /\.md$/i.test(a));
  out.visual = visFiles[0] ? path.join(dir, visFiles[0]) : null;
  out.guides = all.filter(f => /\.(md|txt|docx|pdf|rtf)$/i.test(f) && !OURS.test(f)).map(f => path.join(dir, f));
  return out;
}

const LOOKS = { // different enough that nobody is mixed up before the real design is made
  male: [['young', 'shirt_pants', 'blue', 'navy'], ['middle', 'panjabi_lungi', 'cream', 'green'], ['adult', 'suit', 'navy', 'black'], ['elder', 'panjabi_pajama', 'white', 'white'], ['adult', 'tshirt_pants', 'maroon', 'navy'], ['middle', 'lungi_shirt', 'orange', 'blue']],
  child: [['child', 'frock', 'pink', 'white'], ['child', 'boy_kid', 'blue', 'navy'], ['child', 'school_girl', 'white', 'navy']],
};
const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const TIME_RE = [
  [/মাঝরাত|মধ্যরাত|midnight/i, 'midnight'],
  [/ভোর|dawn/i, 'dawn'],
  [/সকাল|morning/i, 'morning'],
  [/দুপুর|noon/i, 'noon'],
  [/বিকেল|বিকাল|afternoon/i, 'afternoon'],
  [/গোধূলি|সন্ধ্যা|dusk|evening/i, 'dusk'],
  [/রাত|night/i, 'night'],
];
const MOOD_BY_EMO = { possessed: 'tense', scared: 'tense', worried: 'sparse', crying: 'sad', sad: 'sad', angry: 'tense', surprised: 'tense', happy: 'happy', excited: 'light', love: 'romantic', relieved: 'light' };

const isKnownProp = (name) => { try { return !!require('./props').PROPS?.[name]; } catch { return false; } };
const MULTI_ACTOR_VERBS = new Set(['snatch', 'grab_shoulder', 'hug', 'slap', 'shove']);

/** Safely bind unambiguous single-actor actions to `actor`; multi-actor / target verbs become `_idea`. */
function bindBeatActions(actionHints, { actor, other, objects, placeKey }) {
  const doList = [], ideas = [];
  const handProp = (objects ?? []).find(o => o.handProp && isKnownProp(o.prop))?.prop ?? (placeKey === 'ruined_mud_pit' ? 'spade' : null);
  for (const h of actionHints ?? []) {
    if (!actor) { ideas.push(h.suggest); continue; }
    if (MULTI_ACTOR_VERBS.has(h.verb)) {
      const bound = h.tpl.replace('{c}', actor).replace('{other}', other ?? 'OTHER').replace('{prop}', handProp ?? 'PROP');
      ideas.push(`multi-actor: "${bound}"`);
      continue;
    }
    if (h.verb === 'dig') doList.push(handProp ? `dig:${actor}:${handProp}` : `dig:${actor}`);
    else if (h.verb === 'descend') doList.push(placeKey === 'ruined_mud_pit' ? `descend:${actor}:pit` : `descend:${actor}`);
    else if (['walk', 'run', 'stagger', 'point'].includes(h.verb)) ideas.push(h.tpl.replace('{c}', actor).replace('…', 'TARGET'));
    else doList.push(h.tpl.replace('{c}', actor));
  }
  return { doList: [...new Set(doList)], ideas };
}

/** Find the visual_plan segment overlapping lines [a, z] (if any). */
function planSegFor(planData, a, z) {
  if (!planData?.segments?.length) return null;
  return planData.segments.find(s => Array.isArray(s.lines) && s.lines[1] >= a && s.lines[0] <= z) ?? null;
}

function draft({ voice, json, srt, outDir, title, planData = null, planFile = null }) {
  const { WORDS, SENTS, info } = TR.resolve({ transcript: json ?? srt, srt: json ? srt : undefined });
  if (!WORDS.length) throw new Error('no words found in ' + (json ?? srt));
  const spoken = SENTS.map((s, i) => ({ ...s, i })).filter(s => !s.tag && s.t);
  const letters = {}; for (const s of spoken) letters[s.spk] = (letters[s.spk] ?? 0) + s.t.length;
  const speakers = [...new Set(spoken.map(s => s.spk))], total = Object.values(letters).reduce((a, b) => a + b, 0);
  const top = +Object.entries(letters).sort((a, b) => b[1] - a[1])[0][0];
  // a narrator speaks first or speaks most, and tells in long runs
  const runs = {}; { let p = null; for (const s of spoken) { if (s.spk !== p) (runs[s.spk] = runs[s.spk] ?? []).push(0); runs[s.spk][runs[s.spk].length - 1]++; p = s.spk; } }
  const narrator = speakers.length === 1 || (letters[top] > total * 0.38 && Math.max(...runs[top]) >= 3) ? top : null;

  // ---- cast with inferred bodyProfile hints
  const used = { male: 0, child: 0 }, chars = [], idOf = {};
  for (const k of speakers) {
    const lines = spoken.filter(s => s.spk === k), all = VP.normBn(lines.map(s => s.t).join(' '));
    const pg = /ভাইয়া|আপু|আব্বু|আম্মু/.test(all) && /স্কুল|ক্লাস|খেল|চকলেট|পুতুল/.test(all) ? 'child' : 'male';
    const look = LOOKS[pg][used[pg]++ % LOOKS[pg].length];
    const self = lines.map(s => s.t.match(/(?:আমার নাম|আমি হলাম|আমি হচ্ছি)\s+([^\s।,!?]+)/)).find(Boolean)?.[1];
    const given = info.labels?.[k] && !/\d/.test(info.labels[k]) ? info.labels[k] : null;
    const id = k === narrator ? 'narrator_char' : 'spk' + k; idOf[k] = id;
    const female = pg === 'child' && look[1] !== 'boy_kid';
    const spec = { id, name: given ?? self ?? `বক্তা ${k}`, gender: female ? 'female' : 'male', age: look[0], description: all.slice(0, 120) };
    const inferredProf = inferProfile(spec);
    chars.push({
      id, name: spec.name, speaker: k, gender: spec.gender, age: spec.age,
      outfit: { type: look[1], colors: { top: look[2], bottom: look[3] } },
      ...(inferredProf && inferredProf !== 'default' ? { bodyProfile: inferredProf } : {}),
      _todo: [`WHO is speaker ${k}? Give a real id, name, age, gender, clothes, bodyProfile and a short "description". Man or woman, young or old: read it from the story, the draft does not know`],
      _says: lines.slice(0, 3).map(s => s.t),
    });
  }

  // ---- beats: what one speaker says in one breath (split on visual_plan section boundaries too)
  const beats = [];
  for (const s of spoken) {
    const b = beats[beats.length - 1];
    const curSeg = planData ? planSegFor(planData, s.i, s.i) : null;
    const prevSeg = b && planData ? planSegFor(planData, b.a, b.z) : null;
    const sameSeg = !planData || curSeg?.n === prevSeg?.n;
    if (b && sameSeg && b.spk === s.spk && s.e - b.s < 6.5 && s.s - b.e < 0.9) { b.z = s.i; b.e = s.e; b.t += ' ' + s.t; }
    else beats.push({ spk: s.spk, a: s.i, z: s.i, s: s.s, e: s.e, t: s.t, seg: curSeg });
  }
  beats.forEach((b, i) => { // short lines of the narrator between other voices are said in the scene, not told
    const p = beats[i - 1], n = beats[i + 1], other = (x) => x && x.spk !== narrator;
    b.told = b.spk === narrator && !((other(p) || other(n)) && b.e - b.s < 2.8 && (b.t.trim().endsWith('?') || (other(p) && other(n))));
  });

  // ---- places using full visualplan.inferLocation (+ visual_plan.json when available)
  let loc = null, time = 'day'; const scenes = [], locs = {};
  for (const b of beats) {
    const seg = b.seg;
    const tNorm = VP.normBn(b.t);
    const hitTime = seg?.time ?? (TIME_RE.find(([re]) => re.test(tNorm))?.[1] ?? null);
    if (hitTime) time = hitTime;
    const hitLoc = seg?.placeKey ?? ((b.told || !loc || VP.inferLocation(tNorm)) ? VP.inferLocation(tNorm) : null);
    const next = hitLoc ?? loc ?? 'village_home', sc = scenes[scenes.length - 1];
    const scMemory = !!seg?.memory;
    const scEmpty = !!seg?.noPeople;
    const scKey = `${next}|${time}|${scMemory}|${scEmpty}`;
    if (!sc || sc.key !== scKey) scenes.push({ key: scKey, location: next, time, memory: scMemory, empty: scEmpty, envState: seg?.envState ?? null, beats: [b] });
    else { sc.beats.push(b); if (seg?.envState && !sc.envState) sc.envState = seg.envState; }
    loc = next;
    locs[next] = locs[next] ?? { id: next, type: next, time, ...(seg?.envState ? { envState: seg.envState } : {}) };
  }
  for (let i = scenes.length - 1; i > 0; i--) {
    if (scenes[i].key === scenes[i - 1].key) { scenes[i - 1].beats.push(...scenes[i].beats); scenes.splice(i, 1); }
  }

  const SP = {
    title: title ?? planData?.title ?? path.basename(outDir),
    titleCard: null, endCard: null,
    autoSound: true, autoSplit: true,
    ...(planFile ? { plan: planFile } : {}),
    _todo: ['Draft made by --start (smart auto-mapping). Review places, characters, bodyProfile, envState, actions and framing against the story, then delete every "_todo". Fields that start with _ are notes, the engine ignores them.'],
    voice: { audio: rel(outDir, voice), ...(json ? { transcript: rel(outDir, json) } : {}), ...(srt ? { srt: rel(outDir, srt) } : {}) },
    narrator: narrator === null ? null : { speaker: narrator, character: idOf[narrator], onScreen: true },
    characters: chars,
    locations: Object.values(locs),
    scenes: scenes.map((sc, si) => {
      const cast = sc.empty ? [] : [...new Set([...(narrator !== null ? [idOf[narrator]] : []), ...sc.beats.map(b => idOf[b.spk])])];
      const gap = Math.min(300, 1000 / Math.max(1, cast.length - 1)), x0 = 960 - gap * (cast.length - 1) / 2, votes = {};
      const out = sc.beats.map((b, k) => {
        const seg = b.seg;
        const autoEmo = EXPR_OF[emotionOf(b.t)] ?? 'neutral';
        const vpEmo = VP.inferEmotion(b.t);
        const emo = seg?.emotion ?? (vpEmo.emotion ?? autoEmo);
        const talk = seg?.talk ?? (vpEmo.talk !== 'normal' ? vpEmo.talk : (['sad', 'crying', 'shy'].includes(emo) ? 'low' : ['scared', 'worried', 'possessed'].includes(emo) ? 'calm' : 'normal'));
        const mood = MOOD_BY_EMO[emo] ?? MOOD_OF[emotionOf(b.t)];
        if (mood) votes[mood] = (votes[mood] ?? 0) + (mood === 'theme' ? 0.4 : 1);

        const props = seg?.objects?.length ? seg.objects : VP.inferProps(b.t);
        const actInfo = seg?.actionHints?.length ? { actionHints: seg.actionHints, splitRecommended: seg.splitRecommended } : VP.inferActions(b.t);
        const snd = seg ? { sfx: seg.sfx ?? [], silenceDrop: !!seg.silenceDrop, voiceFx: seg.voiceFx ?? null } : VP.inferSound(b.t);
        const envState = seg?.envState ?? VP.inferEnvState(b.t, sc.location);
        const actor = sc.empty ? null : (b.told ? (narrator !== null ? idOf[narrator] : cast[0]) : idOf[b.spk]);
        const other = cast.find(id => id !== actor) ?? null;
        const { doList, ideas } = sc.empty ? { doList: [], ideas: [] } : bindBeatActions(actInfo.actionHints, { actor, other, objects: props, placeKey: sc.location });

        if (has(b.t, KW.phone)) ideas.push('phone: "do": ["phone:x"] or "split": ["a","b"], sound "phone"');
        if (has(b.t, KW.money)) ideas.push('money: "insert": {"type":"money","value":"…"} or "give:a>b:money"');
        if (actInfo.splitRecommended) ideas.push('multi-action beat: autoSplit will cut phases automatically, or split manually for custom framing');
        if (seg?.warnings?.length) ideas.push(...seg.warnings.map(w => `plan warning: ${w}`));
        if (seg?.substitutions?.length) ideas.push(...seg.substitutions.map(sub => `substitute "${sub.asked}" -> ${sub.used}`));

        const focalObj = props.find(o => o.insertable !== false && !o.handProp);
        const useInsert = !!focalObj && (seg?.shot === 'insert' || (seg && /ইনসার্ট|insert/i.test(`${seg.title} ${seg.text}`)));
        const by = b.told ? 'narrator' : idOf[b.spk];
        let shot = sc.empty ? 'wide' : useInsert ? 'insert' : (seg?.shot && seg.shot !== 'insert' ? seg.shot : (k === 0 ? 'wide' : emo === 'crying' ? 'close' : b.told ? ['full', 'medium', 'two'][k % 3] : k % 4 === 3 ? 'close' : 'medium'));
        if (shot === 'two' && cast.length < 2) shot = cast.length ? 'full' : 'wide';
        const on = (sc.empty || useInsert || ['wide', 'two'].includes(shot)) ? undefined : (b.told ? (shot === 'medium' ? idOf[narrator] : undefined) : k === 0 ? undefined : idOf[b.spk]);

        return {
          by, lines: [b.a, b.z], _text: b.t, _time: `${clock(b.s)}-${clock(b.e)}`,
          ...(seg ? { _planSection: seg.n + 1 } : {}),
          ...(emo !== 'neutral' && !sc.empty ? (b.told ? { face: { [idOf[narrator]]: emo } } : { emotion: emo }) : {}),
          ...(talk !== 'normal' && !sc.empty ? { talk } : {}),
          ...(emo === 'possessed' && actor ? { possessed: [actor] } : {}),
          shot,
          ...(on ? { on } : {}),
          ...(seg?.move ? { move: seg.move } : {}),
          ...(seg?.angle ? { angle: seg.angle } : {}),
          ...(seg?.grade ? { grade: seg.grade } : {}),
          ...(envState ? { envState } : {}),
          ...(useInsert ? { insert: focalObj.insert === 'money' ? { type: 'money', value: '…' } : focalObj.insert === 'letter' ? { type: 'letter' } : focalObj.insert === 'clock' ? { type: 'clock' } : { type: 'object', prop: focalObj.prop, ...(focalObj.opts ?? {}) } } : {}),
          ...(snd.sfx.length ? { sfx: snd.sfx } : {}),
          ...(snd.silenceDrop ? { silenceDrop: true } : {}),
          ...(snd.voiceFx ? { voiceFx: snd.voiceFx } : {}),
          do: useInsert ? [] : doList,
          ...(ideas.length ? { _idea: ideas } : {}),
        };
      });
      const mood = sc.memory ? 'memory' : (Object.entries(votes).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'theme');
      return {
        location: sc.location, time: sc.time, mood,
        ...(sc.memory ? { memory: true } : {}),
        ...(sc.envState ? { envState: sc.envState } : {}),
        cast: cast.map((id, i) => `${id}@${Math.round(x0 + gap * i)}`),
        _todo: [`place, time, cast, envState and mood of scene ${si} are smart-mapped: verify them against the story`],
        beats: out,
      };
    }),
  };
  return { SP, SENTS, info, beats, narrator, speakers };
}

const rel = (dir, f) => f ? path.relative(dir, f).split(path.sep).join('/') : undefined;

function start({ dir, voice, json, srt, guide, visual, out, title, vertical }) {
  const notes = []; let guides = guide ? [].concat(guide) : [];
  if (dir) {
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new Error('folder not found: ' + dir);
    const f = findFiles(dir); notes.push(...f.notes); voice = voice ?? f.voice; visual = visual ?? f.visual;
    if (!guides.length) guides = f.guides;
    if (!json && !srt) { json = f.json; srt = f.srt; } else { json = json ?? f.json; srt = srt ?? f.srt; }
  }
  for (const [n, f] of [['voice', voice], ['json', json], ['srt', srt], ['visual', visual], ...guides.map(g => ['guide', g])]) if (f && !fs.existsSync(f)) throw new Error(`--${n} file not found: ${f}`);
  if (!voice) throw new Error('no sound file found: give the folder that holds the mp3, or --voice voice.mp3');
  if (!json && !srt) throw new Error('no word times found: a .json (ElevenLabs / Whisper) or a .srt file is needed');
  const outDir = path.resolve(out ?? dir ?? path.join(process.cwd(), 'my_film')); fs.mkdirSync(outDir, { recursive: true });

  // If visual.md / visual.text exists, generate visual_plan.json and feed it into smart draft mapping
  let planData = null, planFile = null;
  if (visual) {
    try {
      const r = VP.plan({ file: visual, out: outDir });
      planData = r.data;
      planFile = 'visual_plan.json';
      notes.push(`visual timeline smart-mapped from ${path.basename(visual)} -> visual_plan.json`);
    } catch (e) {
      notes.push(`visual timeline skipped (${e.message})`);
    }
  }

  const d = draft({ voice, json, srt, outDir, title, planData, planFile });
  const exists = fs.existsSync(path.join(outDir, 'screenplay.json')), name = exists ? 'screenplay.draft.json' : 'screenplay.json', spPath = path.join(outDir, name);
  if (exists) notes.push('screenplay.json exists and is left alone, the new draft is screenplay.draft.json');
  // one beat per line of the file, so it stays easy to read and edit
  const { scenes, ...head } = d.SP;
  const body = JSON.stringify(head, null, 2).replace(/\n}$/, ',\n  "scenes": [\n' + scenes.map(({ beats, ...s }) => '    ' + JSON.stringify(s).slice(0, -1) + ', "beats": [\n' + beats.map(b => '      ' + JSON.stringify(b)).join(',\n') + '\n    ] }').join(',\n') + '\n  ]\n}\n');
  JSON.parse(body); fs.writeFileSync(spPath, body);

  const beatNo = {}; scenes.forEach((sc, si) => sc.beats.forEach((b, bi) => { for (let i = b.lines[0]; i <= b.lines[1]; i++) beatNo[i] = `${si}.${bi}`; }));
  const said = TR.describe(d.info);
  const linesMdPath = path.join(outDir, 'lines.md');
  const linesMdBody = `# সব বাক্য (${d.SENTS.length})\n\n\`"lines": [প্রথম, শেষ]\`-এ এই নম্বর বসে। ভয়েসের শব্দ-চিহ্নেরও ([…]) নম্বর আছে।\n${said ? `\n${said}\n` : ''}\n| # | speaker | শুরু | শেষ | কথা | scene.beat |\n|---|---|---|---|---|---|\n` +
    d.SENTS.map((s, i) => `| ${i} | ${s.spk} | ${s.s.toFixed(2)} | ${s.e.toFixed(2)} | ${s.tag ? `*${s.tag}*` : s.t.replace(/\|/g, '/')} | ${beatNo[i] ?? ''} |`).join('\n') + '\n';
  fs.writeFileSync(linesMdPath, linesMdBody);
  const kb = (p) => (p && fs.existsSync(p)) ? `${(fs.statSync(p).size / 1024).toFixed(1)} KB` : null;
  const rawSizes = [json && `JSON ${kb(json)}`, srt && `SRT ${kb(srt)}`].filter(Boolean).join(' + ');
  const linesKb = kb(linesMdPath);
  const rawBytes = (json && fs.existsSync(json) ? fs.statSync(json).size : 0) + (srt && fs.existsSync(srt) ? fs.statSync(srt).size : 0);
  const savedPct = rawBytes > 0 ? Math.max(0, Math.round((1 - Buffer.byteLength(linesMdBody, 'utf8') / rawBytes) * 100)) : 0;

  const text = guides.filter(g => /\.(md|txt|text)$/i.test(g)), other = guides.filter(g => !text.includes(g));
  const mk = `node "${path.join(ENGINE, 'make.js')}"`, q = (f) => `"${f}"`, v = vertical ? ' --vertical' : '', outp = path.join(outDir, 'output');
  const planHint = (!planFile && visual)
    ? `\n> **নোট:** \`${path.basename(visual)}\`-এ \`## 0:12–0:20 [place, time]\` হেডার না থাকায় \`visual_plan.json\` তৈরি হয়নি। এটি \`VISUAL.md\` ফরম্যাটে সাজিয়ে \`${mk} --plan ${q(visual)} --out ${q(outDir)}\` চালালে কোড নিজেই টাইমলাইন ম্যাপ করবে।\n`
    : '';
  fs.writeFileSync(path.join(outDir, 'TASK.md'), `# কাজ: ${name} সম্পূর্ণ করে ভিডিও বানাও

> **লো-টোকেন নিয়ম:** বড় কাঁচা \`words.json\` / \`.srt\`${rawSizes ? ` (${rawSizes})` : ''} বা পুরো \`engine/*.js\` সরাসরি পড়বে না। শুধু এই ছোট **\`lines.md\`** (${linesKb}${savedPct ? `, ~${savedPct}% ছোট` : ''})${planFile ? `, **\`${planFile}\`**` : ''} ও খসড়া **\`${name}\`** পড়ে কাজ করো—ইঞ্জিন রেন্ডারের সময় আসল অডিও ও ট্রান্সক্রিপ্ট থেকে নিখুঁত টাইমিং ও লিপ-সিঙ্ক নেবে।${planHint}

**আগে পড়ো:** \`${path.join(path.dirname(ENGINE), 'SKILL.md')}\`, \`references/directing-playbook.md\`, \`references/screenplay.md\`, \`references/character-design.md\`, \`references/environment-design.md\`
(শেষ চারটি একই ফোল্ডারে)। ক্রিয়া বাছার আগে ছবিতে দেখো: \`assets/motion_reference/actions/<নাম>.jpg\`।

ভয়েস ${d.SENTS.length ? clock(d.SENTS[d.SENTS.length - 1].e) : ''}, বাক্য ${d.SENTS.filter(s => !s.tag).length}টি, বক্তা ${d.speakers.length} জন${d.narrator === null ? '' : `, বর্ণনাকারী (অনুমান) speaker ${d.narrator}`}${planFile ? `, ভিজুয়াল প্ল্যান \`${planFile}\`` : ''}। সব বাক্য: \`lines.md\`।
${d.speakers.map(k => `- speaker ${k}: “${d.SENTS.find(s => s.spk === k && !s.tag).t}”`).join('\n')}

## ইঞ্জিনের নতুন স্মার্ট সুবিধা (এগুলো কাজে লাগাও)
- **মাল্টি-লেভেল zones:** \`descend\`, \`ascend\`, \`climb_out\`, \`step_up\` (গর্ত/বারান্দা/সিঁড়ি)।
- **Two-Hand IK প্রপ-লক ও ট্রান্সফার:** \`dig:actor:spade\`, \`snatch:actor>other:spade\`, \`give:a>b:prop\`।
- **শারীরিক অ্যাকশন:** \`faint\`, \`stagger\`, \`lie_down\`, \`kneel_dig\`, \`grab_shoulder\`, \`lean\`, \`peek\`।
- **বডি প্রোফাইল (\`bodyProfile\`):** \`elder\`, \`child\`, \`villain\`, \`possessed\`, \`timid\`, \`female_grace\`।
- **ইন্টারঅ্যাক্টিভ \`envState\`:** \`fog\`, \`lid\`, \`lantern\`, \`doorOpen\`, \`pcOff\`, \`inPit\`, \`darkness\`।
- **অটো-বিট স্প্লিট ও ডাইনামিক সাউন্ড:** \`autoSplit: true\`, \`autoSound: true\`, \`silenceDrop: true\`, \`voiceFx: "possessed" | "whisper" | "echo"\`।

## ধাপ
1. **পুরো গল্প পড়ো** (\`lines.md\`${planFile ? ' + `visual_plan.md`' : ''})। খসড়ার লোকেশন, সময়, \`envState\`, \`do\`, \`sfx\`, \`emotion\` স্মার্ট অটো-ম্যাপ করা হয়েছে; গল্পের সাথে মিলিয়ে যাচাই করো।
2. **চরিত্র ও লোকেশন**: \`characters\`-এ আসল id, নাম, বয়স, লিঙ্গ, পোশাক ও \`bodyProfile\` দাও; \`locations\` ঠিক করো। \`speaker\` নম্বর বদলাবে না। id বদলালে \`narrator\`, \`cast\`, \`by\`, \`on\`, \`face\`, \`do\`, \`possessed\`-এও বদলাও।
   \`${mk} --design --play ${q(spPath)} --out ${q(outp)}\` → \`output/design/\`-এর ছবি দেখে ঠিক করো।
3. **প্রতিটা বিটে অভিনয়**: \`_idea\`, \`_warn\`, \`_sub\` দেখে \`do\`, \`insert\`, \`emotion\`, \`face\`, \`shot\`, \`on\`, \`move\` চূড়ান্ত করো। কথা ছাড়া দৃশ্য: \`{"do": […], "dur": 2}\`।
4. শেষ হলে সব \`_todo\` মুছে **পরীক্ষা**: \`${mk} --check --play ${q(spPath)}${v}\`। ERROR একটাও থাকবে না, WARNING (বিশেষ করে ভয়েস-অ্যাকশন ভ্যালিডেটর) পড়ে ঠিক করো।
5. **স্থির ছবি ও রিভিউ**: \`${mk} --play ${q(spPath)} --out ${q(outp)} --stills${v}\`${planFile ? ` → \`${mk} --review --play ${q(spPath)} --out ${q(outp)}\`` : ''} → \`output/stills/\`-এর প্রতিটা ছবি দেখো, ভুল ঠিক করো।
6. **থামো ও অনুমতি নাও (রেন্ডার গেট):** এখানে থেমে ব্যবহারকারীকে \`--check\` (০ Error) এবং \`output/stills/\` দেখাও এবং লোকাল টার্মিনালে (Windows/Linux) চালানোর জন্য নিচের ফাইনাল রেন্ডার কমান্ডটি দাও:
   \`${mk} --play ${q(spPath)} --out ${q(outp)} --preview --qa --thumb${v}\`
   ব্যবহারকারী নিজেই টার্মিনালে রেন্ডার চালাবেন, অথবা স্পষ্টভাবে "এখন রেন্ডার শুরু করো" বললে তখনই চালাবে—এবং চালু থাকলে নিয়মিত প্রগ্রেস (%) ও আনুমানিক বাকি সময় (ETA) জানাবে।${planFile ? ` (রেন্ডারের আগে \`${mk} --approve --play ${q(spPath)} --out ${q(outp)}\`)` : ''}
   রেন্ডার শেষে \`_qa.jpg\` দেখো।
${guides.length ? `\n## ব্যবহারকারীর নির্দেশনা (এটাই শেষ কথা, উপরের অনুমানের চেয়ে বড়)\n${other.map(g => `- এই ফাইলটাও পড়ো: \`${g}\`\n`).join('')}${text.map(g => `\n### ${path.basename(g)}\n\n${fs.readFileSync(g, 'utf8').trim()}\n`).join('')}` : '\n(ব্যবহারকারী কোনো চরিত্র বা ভিজ্যুয়াল নির্দেশনা ফাইল দেননি: কথোপকথনে বলা নির্দেশনা মানো।)\n'}`);
  console.log(`voice      ${rel(process.cwd(), voice)}\ntimes      ${json ? rel(process.cwd(), json) : '(from the SRT)'}\nspelling   ${srt ? rel(process.cwd(), srt) : '(from the JSON)'}\nvisual     ${visual ? rel(process.cwd(), visual) : '(none)'}\nguideline  ${guides.length ? guides.map(g => rel(process.cwd(), g)).join(', ') : '(none)'}`);
  if (said) console.log(said); notes.forEach(n => console.log('NOTE: ' + n));
  console.log(`\n${d.SENTS.filter(s => !s.tag).length} lines, ${d.speakers.length} speakers -> ${scenes.length} scenes, ${d.beats.length} beats (smart auto-mapped; review _todo)\n  ${spPath}\n  ${path.join(outDir, 'lines.md')}\n  ${path.join(outDir, 'TASK.md')}   <- read this next`);
  return spPath;
}
module.exports = { start, draft, findFiles, bindBeatActions };
