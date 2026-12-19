// =====================================================================================
//  TRANSCRIPT — every way a voice-over's text can arrive, turned into one list of words and sentences.
//
//    resolve({ transcript: 'x.json', srt: 'x.srt', baseDir, fix }) -> { WORDS, SENTS, info }
//
//  With BOTH files: word times and speakers come from the JSON, the spelling comes from the SRT.
//  Every tool (play, auto, inspect, check, start, lip-sync) goes through here, so a sentence
//  number means the same sentence everywhere.
// =====================================================================================
const fs = require('fs'), path = require('path');

const BRACKET = /\[[^\]]*\]|\([^)]*\)/g;
/** words of a text; a whole [sound note] or (note) stays one item */
const tokens = (txt) => {
  const keep = [];
  const s = String(txt ?? '').replace(BRACKET, (m) => { keep.push(m); return ` \u0001${keep.length - 1}\u0001 `; });
  return s.split(/\s+/).filter(Boolean).map(w => { const m = w.match(/^\u0001(\d+)\u0001$/); return m ? keep[+m[1]] : w; });
};
const isTag = (t) => /^[[(]/.test(t);
const ENDS = /[।?!…\.]["'”’»)]*$/;
const PUNCT = /[\s।?!….,;:'"“”‘’«»()\[\]\-–—]+/g;

// ------------------------------------------------------------ readers ---
function parseSrt(str) {
  const clean = String(str ?? '').replace(/^﻿/, '').replace(/\r\n?/g, '\n').trim();
  if (!clean) return [];
  const toSec = (ts) => {
    const m = ts.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})[,.](\d{1,3})/);   // also WebVTT: 00:01.500 align:start
    if (!m) return 0;
    return (+(m[1] ?? 0)) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4].padEnd(3, '0')) / 1000;
  };
  const out = [];
  for (const blk of clean.split(/\n\s*\n/)) {
    const lines = blk.split('\n').map(l => l.trim()).filter(Boolean);
    const ti = lines.findIndex(l => l.includes('-->'));
    if (ti < 0) continue;
    const [a, b] = lines[ti].split('-->');
    let txt = lines.slice(ti + 1).join(' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (!txt) continue;
    let speaker = 0;
    const sm0 = txt.match(/^\[?(?:spk|speaker)[\s_-]*(\d+)\]?\s*[:\-]?\s*(.+)$/i);
    if (sm0) { speaker = +sm0[1]; txt = sm0[2].trim(); }
    out.push({ speaker, start: toSec(a), end: Math.max(toSec(a) + 0.25, toSec(b)), text: txt, ...(sm0 ? { labelled: true } : {}) });
  }
  out.forEach((c, i) => { const nx = out[i + 1]; if (nx && nx.start < c.end && nx.start > c.start + 0.2) c.end = nx.start; });   // cues held on screen into the next one
  // "আব্বা: কী রে?" in many cues = the SRT names its speakers
  if (!out.some(c => c.labelled)) {
    const lab = out.map(c => c.text.match(/^([^\s:।?!,]{1,18}(?:\s[^\s:।?!,]{1,18})?)\s*[:：]\s*(\S.*)$/));
    const n = {}; for (const m of lab) if (m) n[m[1]] = (n[m[1]] || 0) + 1;
    const hit = lab.filter(Boolean).length;
    if (hit >= 3 && hit >= out.length * 0.4 && Object.values(n).some(v => v >= 2)) {
      const ids = Object.keys(n); let cur = 0;
      out.forEach((c, i) => { if (lab[i]) { cur = ids.indexOf(lab[i][1]); c.text = lab[i][2].trim(); } c.speaker = cur; c.label = ids[cur]; c.labelled = true; });
    }
  }
  return out;
}

/** speaker ids as numbers: 3, "speaker_3", {id:"speaker_3"}; names ("A", "Rakib") are numbered in order of appearance */
function speakerReader() {
  const named = new Map(), labels = {};
  const num = (s) => {
    if (s === undefined || s === null) return 0;
    if (typeof s === 'number') return s;
    const str = String(typeof s === 'object' ? (s.id ?? s.name ?? '') : s).trim();
    const m = str.match(/(\d+)/);
    let k;
    if (m) k = +m[1]; else if (!str) k = 0; else { if (!named.has(str)) named.set(str, named.size); k = named.get(str); }
    const nm = typeof s === 'object' && s.name ? s.name : m ? null : str;
    if (nm) labels[k] = nm;
    return k;
  };
  return { num, labels };
}

/**
 * any transcript -> [{ spk, s, e, t }]
 *   ElevenLabs dialogue {segments:[{speaker:{id}, words:[{text,start_time,end_time}]}]}
 *   ElevenLabs speech-to-text {words:[{text,start,end,type,speaker_id}]}
 *   ElevenLabs text-to-speech {alignment:{characters, character_start_times_seconds, …}}
 *   Whisper {segments:[{words:[{word,start,end}], speaker?}]}, plain [{speaker,start,end,text}], SRT text
 */
function loadWords(tr, labels = {}) {
  if (typeof tr === 'string') tr = parseSrt(tr);
  const out = [], sp = speakerReader();
  const spread = (spk, s, e, text, extra) => {
    const ws = tokens(text); if (!ws.length) return;
    const d = (e - s) / ws.length;
    ws.forEach((w, i) => out.push({ spk, s: s + i * d, e: s + (i + 1) * d, t: w, ...(extra && i === ws.length - 1 ? { cueEnd: true } : {}) }));
  };
  const al = tr.alignment ?? tr.normalized_alignment ?? (tr.characters ? tr : null);
  if (Array.isArray(tr)) {
    for (const s of tr) { const k = sp.num(s.speaker); if (s.label) labels[k] = s.label; spread(k, +s.start, +s.end, s.text, true); }
  } else if (al && Array.isArray(al.characters) && Array.isArray(al.character_start_times_seconds)) {
    const a = al.character_start_times_seconds, b = al.character_end_times_seconds;
    let w = null;
    al.characters.forEach((ch, i) => { if (/\s/.test(ch)) { w = null; return; } if (!w) out.push(w = { spk: 0, s: a[i], e: b[i], t: '' }); w.t += ch; w.e = b[i]; });
  } else if (Array.isArray(tr.words)) {
    for (const w of tr.words) out.push({ spk: sp.num(w.speaker_id ?? w.speaker), s: w.start ?? w.start_time, e: w.end ?? w.end_time, t: w.type === 'audio_event' && !isTag(String(w.text)) ? `[${w.text}]` : (w.text ?? w.word) });
  } else if (Array.isArray(tr.segments)) {
    for (const sg of tr.segments) {
      const k = sp.num(sg.speaker ?? sg.speaker_id);
      if (Array.isArray(sg.words) && sg.words.length) {
        for (const w of sg.words) out.push({ spk: w.speaker !== undefined ? sp.num(w.speaker) : k, s: w.start_time ?? w.start, e: w.end_time ?? w.end, t: String(w.text ?? w.word ?? '').trim() });
      } else if (sg.text) spread(k, +(sg.start ?? sg.start_time), +(sg.end ?? sg.end_time), sg.text, true);
    }
  } else if (Array.isArray(tr.scenes)) {
    for (const sc of tr.scenes) {
      const k = sp.num(sc.speaker ?? sc.speaker_id);
      const txt = sc.narration_bn ?? sc.narration ?? sc.text ?? '';
      const s0 = +(sc.start_sec ?? sc.start ?? sc.start_time ?? 0);
      const e0 = +(sc.end_sec ?? sc.end ?? sc.end_time ?? (s0 + (sc.duration_sec ?? 2)));
      if (txt) spread(k, s0, Math.max(s0 + 0.25, e0), txt, true);
    }
  }
  Object.assign(labels, sp.labels);
  // words some aligners leave without a time take the place between their neighbours
  const ok = out.filter(w => w.t !== undefined && w.t !== null && String(w.t).trim());
  ok.forEach((w, i) => {
    w.t = String(w.t).trim();
    if (!Number.isFinite(w.s)) w.s = ok[i - 1]?.e ?? 0;
    if (!Number.isFinite(w.e)) w.e = Math.max(w.s + 0.05, Number.isFinite(ok[i + 1]?.s) ? Math.min(ok[i + 1].s, w.s + 0.6) : w.s + 0.3);
  });
  return ok;
}

// ------------------------------------------------------------ JSON + SRT ---
const norm = (t) => String(t).normalize('NFC').toLowerCase().replace(PUNCT, '').replace(/[ঁ়্‌‍]/g, '')
  .replace(/ী/g, 'ি').replace(/ূ/g, 'ু').replace(/[ষশ]/g, 'স').replace(/ণ/g, 'ন').replace(/য/g, 'জ').replace(/ঈ/g, 'ই').replace(/ঊ/g, 'উ').replace(/ঙ/g, 'ং').replace(/ৎ/g, 'ত');
function simNorm(a, b) {
  if (a === b) return a ? 1 : 0;
  if (!a || !b) return 0;
  const n = a.length, m = b.length;
  if (Math.min(n, m) / Math.max(n, m) < 0.4) return 0;
  let p = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const q = [i];
    for (let j = 1; j <= m; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = q;
  }
  return 1 - p[m] / Math.max(n, m);
}
const bangla = (t) => /[ঀ-৿]/.test(t);
/** the SRT's spelling; a sentence end only the JSON marks is kept */
const spelledAs = (srtT, jsonT) => {
  if (/[।?!….,;:—–-]["'”’»)]*$/.test(srtT)) return srtT;
  const m = String(jsonT).match(/([।?!…]|\.+)["'”’»)]*$/);
  return m ? srtT + (m[1] === '.' && bangla(srtT) ? '।' : m[1]) : srtT;
};

/** words of the JSON (times, speakers) respelled by the words of the SRT -> { words, info } ; words = null when the two are different recordings */
function mergeWords(jw, sw) {
  const tags = [], J = [];
  jw.forEach((w, k) => (isTag(w.t) || !norm(w.t) ? tags : J).push({ ...w, k }));
  const S = sw.filter(w => !isTag(w.t) && norm(w.t)).map(w => ({ ...w }));
  const n = J.length, m = S.length;
  const info = { source: 'json+srt', jsonWords: n, srtWords: m, matched: 0, corrected: [], jsonOnly: [], srtOnly: [] };
  if (!n || !m) return { words: null, info };
  const a = J.map(w => norm(w.t)), b = S.map(w => norm(w.t));
  // an SRT with its own । ? ! is trusted: the JSON then only adds a missing end at the end of a cue
  const own = S.filter(w => ENDS.test(w.t)).length >= m / 20;
  const spelled = (t, jsonT, w) => own && !w?.cueEnd ? t : spelledAs(t, jsonT);
  const latinJ = J.filter(w => !bangla(w.t)).length / n, latinS = S.filter(w => !bangla(w.t)).length / m;

  // global alignment; a small cost for being far apart in time keeps repeated phrases on the right copy
  const GAP = -0.45, W = m + 1, band = n * m > 9e6 ? 45 : Infinity;
  const dir = new Uint8Array((n + 1) * W);
  const memo = new Map();
  const sim = (i, j) => { const k = a[i] + '|' + b[j]; let v = memo.get(k); if (v === undefined) memo.set(k, v = simNorm(a[i], b[j])); return v; };
  let prev = new Float64Array(W), cur = new Float64Array(W);
  for (let j = 1; j <= m; j++) { prev[j] = j * GAP; dir[j] = 2; }
  for (let i = 1; i <= n; i++) {
    cur[0] = i * GAP; dir[i * W] = 1;
    for (let j = 1; j <= m; j++) {
      const dt = Math.abs(J[i - 1].s - S[j - 1].s);
      let d = -1e9;
      if (dt <= band) { const v = sim(i - 1, j - 1); d = prev[j - 1] + (v >= 0.5 ? 2 * v : -0.7) - Math.min(0.5, dt * 0.03); }
      const u = prev[j] + GAP, l = cur[j - 1] + GAP;
      if (d >= u && d >= l) { cur[j] = d; dir[i * W + j] = 0; } else if (u >= l) { cur[j] = u; dir[i * W + j] = 1; } else { cur[j] = l; dir[i * W + j] = 2; }
    }
    [prev, cur] = [cur, prev];
  }
  const pairs = [];
  for (let i = n, j = m; i > 0 && j > 0;) { const d = dir[i * W + j]; if (d === 0) { if (sim(i - 1, j - 1) >= 0.5) pairs.push([i - 1, j - 1]); i--; j--; } else if (d === 1) i--; else j--; }
  pairs.reverse();
  info.matched = pairs.length;
  info.ratio = pairs.length / Math.min(n, m);

  if (info.ratio < 0.5 || pairs.length < 0.35 * Math.max(n, m)) {
    const span = Math.min(J[n - 1].e, S[m - 1].e) - Math.max(J[0].s, S[0].s), whole = Math.max(J[n - 1].e, S[m - 1].e) - Math.min(J[0].s, S[0].s);
    if (Math.abs(latinJ - latinS) > 0.6 && span > 0.85 * whole) { // same voice, another alphabet: SRT text on SRT times, speakers of the JSON
      const at = (t) => J.reduce((best, w) => { const d = t < w.s ? w.s - t : t > w.e ? t - w.e : 0; return d < best.d ? { d, w } : best; }, { d: 1e9, w: J[0] }).w;
      info.byTime = true;
      for (let q = 0, from = 0; q < m; q++) if (q === m - 1 || S[q].cueEnd || ENDS.test(S[q].t)) { // one sentence, one speaker
        const vote = {}; for (let z = from; z <= q; z++) { const k = at((S[z].s + S[z].e) / 2).spk; vote[k] = (vote[k] || 0) + S[z].e - S[z].s; }
        const spk = +Object.entries(vote).sort((x, y) => y[1] - x[1])[0][0]; for (let z = from; z <= q; z++) S[z].spk = spk;
        from = q + 1;
      }
      const words = [...S, ...tags].sort((x, y) => x.s - y.s);
      return { words, info };
    }
    return { words: null, info };
  }

  const out = [];
  const put = (w, key) => out.push({ spk: w.spk, s: w.s, e: w.e, t: w.t, key, ...(w.cueEnd ? { cueEnd: true } : {}) });
  const block = (i0, i1, j0, j1) => { // the words between two matches
    const js = J.slice(i0, i1), ss = S.slice(j0, j1);
    if (!js.length && !ss.length) return;
    if (js.length && ss.length) {
      const total = ss.reduce((v, w) => v + w.t.length, 0), dur = js.reduce((v, w) => v + (w.e - w.s), 0);
      // walk through the spoken time only, so a pause between the old words stays a pause
      const place = (u) => { let r = u * dur; for (const w of js) { const d = w.e - w.s; if (r <= d + 1e-9) return { t: w.s + r, w }; r -= d; } return { t: js[js.length - 1].e, w: js[js.length - 1] }; };
      let c = 0;
      ss.forEach((w, q) => {
        const p0 = place(c / total + 1e-6); c += w.t.length; const p1 = place(c / total - 1e-6);
        const sameSpk = p1.w.spk === p0.w.spk;
        put({ spk: p0.w.spk, s: p0.t, e: Math.max(p0.t + 0.04, sameSpk ? p1.t : p0.w.e), t: q === ss.length - 1 && !ss.some(x => ENDS.test(x.t)) ? spelled(w.t, js[js.length - 1].t, w) : w.t, cueEnd: w.cueEnd }, p0.w.k + q * 1e-4);
      });
      info.corrected.push([js.map(w => w.t).join(' '), ss.map(w => w.t).join(' ')]);
      return;
    }
    const last = out[out.length - 1];
    if (js.length) {
      // "কি ছু" in the JSON, "কিছু" in the SRT: the match already holds these letters
      const ja = pairOf.j2s.get(i0 - 1), jb = pairOf.j2s.get(i1), extra = js.map(w => norm(w.t)).join('');
      if (last && ja !== undefined && js[0].spk === last.spk && simNorm(a[i0 - 1] + extra, b[ja]) > simNorm(a[i0 - 1], b[ja])) { last.t = spelled(last.t, js[js.length - 1].t, last); last.e = js[js.length - 1].e; return; }
      if (jb !== undefined && js[0].spk === J[i1].spk && simNorm(extra + a[i1], b[jb]) > simNorm(a[i1], b[jb])) { J[i1].s = js[0].s; J[i1].k = js[0].k; return; }
      for (const w of js) put(w, w.k);
      info.jsonOnly.push(js.map(w => w.t).join(' '));
      return;
    }
    // only in the SRT: split the neighbour it belongs to, else use the silence there, else say it with the previous word
    const s2 = (x) => x.map(w => w.t).join(' ');
    const extra = ss.map(w => norm(w.t)).join('');
    const pj = i0 - 1, nj = i1;
    if (last && pj >= 0 && pairOf.j2s.get(pj) === j0 - 1 && simNorm(a[pj], b[j0 - 1] + extra) > simNorm(a[pj], b[j0 - 1])) {
      const all = [{ t: last.t }, ...ss], tot = all.reduce((v, w) => v + w.t.length, 0), s = last.s, d = last.e - last.s, spk = last.spk, key = last.key;
      out.pop(); let c = 0;
      // the sentence end taken from the JSON belongs after the last piece
      const raw = S[j0 - 1].t;
      all.forEach((w, q) => { const x = s + d * c / tot; c += w.t.length; put({ spk, s: x, e: s + d * c / tot, t: q === 0 ? raw : q === all.length - 1 && !ENDS.test(raw) ? spelled(w.t, J[pj].t, w) : w.t, cueEnd: w.cueEnd }, key + q * 1e-4); });
      return;
    }
    if (nj < n && pairOf.j2s.get(nj) === j1 && simNorm(a[nj], extra + b[j1]) > simNorm(a[nj], b[j1])) {
      const d = J[nj].e - J[nj].s, len = ss.reduce((v, w) => v + w.t.length, 0), tot = len + S[j1].t.length, s = J[nj].s; let c = 0;
      ss.forEach((w, q) => { const x = s + d * c / tot; c += w.t.length; put({ spk: J[nj].spk, s: x, e: s + d * c / tot, t: w.t }, J[nj].k - 0.5 + q * 1e-4); });
      J[nj].s = s + d * len / tot;
      return;
    }
    info.srtOnly.push(s2(ss));
    const from = last ? last.e : Math.max(0, J[0].s - 1), to = nj < n ? J[nj].s : from + ss.length * 0.3, need = ss.length * 0.14;
    // after a finished sentence the words open the next one, so they go to its speaker
    const opens = nj < n && (!last || ENDS.test(S[j0 - 1]?.t ?? ''));
    if (to - from >= need) {
      const mid = opens ? to - need : from;
      const s = Math.max(from, Math.min(Math.max(mid, ss[0].s), to - need)), e = Math.min(to, Math.max(s + need, ss[ss.length - 1].e)), tot = ss.reduce((v, w) => v + w.t.length, 0); let c = 0;
      const spk = opens ? J[nj].spk : last.spk, key = opens ? J[nj].k - 0.5 : last.key;
      ss.forEach((w, q) => { const x = s + (e - s) * c / tot; c += w.t.length; put({ spk, s: x, e: s + (e - s) * c / tot, t: w.t, cueEnd: w.cueEnd }, key + (q + 1) * 1e-4); });
    } else if (opens) J[nj].lead = s2(ss);
    else {
      if (ENDS.test(last.t) && !ENDS.test(S[j0 - 1]?.t ?? '')) last.t = last.t.replace(/[।?!….]+$/, '');   // its sentence end had come from the JSON
      last.t = spelled(`${last.t} ${s2(ss)}`, pj >= 0 ? J[pj].t : '', ss[ss.length - 1]);
    }
  };
  const pairOf = { j2s: new Map(pairs) };
  let i = 0, j = 0;
  for (const [pi, pj] of pairs) {
    block(i, pi, j, pj);
    const w = J[pi], t = (w.lead ? w.lead + ' ' : '') + spelled(S[pj].t, w.t, S[pj]);
    if (a[pi] !== b[pj] || w.t.replace(PUNCT, '') !== S[pj].t.replace(PUNCT, '')) info.corrected.push([w.t, S[pj].t]);
    put({ ...w, t, cueEnd: S[pj].cueEnd }, w.k);
    i = pi + 1; j = pj + 1;
  }
  block(i, n, j, m);
  const words = [...out, ...tags.map(w => ({ ...w, key: w.k }))].sort((x, y) => x.key - y.key || x.s - y.s).map(({ key, k, ...w }) => w);
  return { words, info };
}

// ------------------------------------------------------------ sentences ---
function buildSentences(words, fix = []) {
  const WORDS = [], SENTS = [];
  const spoken = words.filter(w => !isTag(String(w.t).trim()) && String(w.t).trim());
  const ends = spoken.filter(w => ENDS.test(String(w.t).trim())).length;
  const bare = spoken.length >= 12 && ends < spoken.length / 30;   // a transcript without । ? ! : cut at pauses, cue ends and length
  let cur = [], st = null, spk = null, last = null;
  const flush = (e) => { if (cur.length) SENTS.push({ spk, s: st, e, t: cur.join(' ').replace(/\s+([,।?!])/g, '$1').trim() }); cur = []; st = null; };
  for (const w of words) {
    const t = String(w.t).trim();
    if (!t) continue;
    if (spk !== null && w.spk !== spk) flush(last);
    spk = w.spk;
    if (isTag(t)) { flush(w.s); SENTS.push({ spk, s: w.s, e: w.e, t: '', tag: t }); continue; }
    if (bare && cur.length && w.s - last >= (cur.length >= 3 ? 0.4 : 0.8)) flush(last);
    WORDS.push({ spk, s: w.s, e: w.e, t, n: t.length, rnd: /[োৌউূওoOuU]/.test(t) });
    if (st === null) st = w.s;
    cur.push(t); last = w.e;
    if (ENDS.test(t) || (bare && ((w.cueEnd && cur.length >= 3) || cur.length >= 14))) flush(w.e);
  }
  flush(last);
  for (const s of SENTS) for (const [a, b] of fix) s.t = s.t.split(a).join(b);
  return { WORDS, SENTS, bare };
}
const DEFAULT_FIX = [['interview', 'ইন্টারভিউ'], ['Interview', 'ইন্টারভিউ'], ['bike', 'বাইক'], ['call', 'কল'], ['Hello', 'হ্যালো'], ['Honors', 'অনার্স'], ['phone', 'ফোন'], ['job', 'জব'], ['office', 'অফিস']];

// ------------------------------------------------------------ everything together ---
/** a path, JSON/SRT text or an already parsed object */
function read(x, base) {
  if (typeof x !== 'string') return x;
  const p = path.resolve(base, x.length < 1000 ? x : '');
  const raw = (x.length < 1000 && fs.existsSync(p) && fs.statSync(p).isFile() ? fs.readFileSync(p, 'utf8') : x).replace(/^﻿/, '');
  const head = raw.trim()[0];
  return (head === '{' || head === '[') && !/^\s*\[[^{[]*\n?.*-->/.test(raw) ? JSON.parse(raw) : parseSrt(raw);
}
function resolve({ transcript, srt, baseDir, fix } = {}) {
  const base = baseDir ?? process.cwd(), labels = {}, srtLabels = {};
  if (srt && transcript && srt === transcript) srt = null;
  const main = transcript ?? srt;
  let words = loadWords(read(main, base), labels);
  let info = { source: transcript ? 'transcript' : 'srt', words: words.length };
  if (transcript && srt) {
    const r = mergeWords(words, loadWords(read(srt, base), srtLabels));
    info = r.info;
    if (r.words) words = r.words; else info.ignored = true;
  }
  const b = buildSentences(words, [...DEFAULT_FIX, ...(fix ?? [])]);
  return { WORDS: b.WORDS, SENTS: b.SENTS, info: { ...info, unpunctuated: b.bare, labels: Object.keys(labels).length ? labels : srtLabels } };
}
/** one line for the console about what happened to the two files ('' = nothing to say) */
function describe(info) {
  if (!info || info.source !== 'json+srt') return '';
  if (info.ignored) return `WARNING: the SRT does not match the JSON (${info.matched} of ${info.srtWords} words found): the SRT is ignored, is it from another recording?`;
  if (info.byTime) return 'JSON + SRT: the two use different alphabets, so the text and times are from the SRT and the speakers from the JSON';
  return `JSON + SRT: times and speakers from the JSON, spelling from the SRT (${info.matched}/${info.srtWords} words matched, ${info.corrected.length} spelling(s) corrected${info.jsonOnly.length ? `, ${info.jsonOnly.length} place(s) spoken but not in the SRT` : ''}${info.srtOnly.length ? `, ${info.srtOnly.length} place(s) only in the SRT` : ''})`;
}

module.exports = { resolve, describe, parseSrt, loadWords, mergeWords, buildSentences, DEFAULT_FIX, isTag, tokens, norm, simNorm };
