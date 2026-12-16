// =====================================================================================
//  Bangla Toon Drama — storyboard framework
//  A storyboard = project({...}) + a list of shots added with P.shot(start, end, draw, transitionIn)
//  Everything is timed from the voice-over transcript (word timestamps + speakers).
// =====================================================================================
const fs = require('fs'), path = require('path');
const L = require('./lib');
const S = require('./scenes');
const K = require('./cast_presets');
const { C, g, rect, text, line, path: P_, ell, circ, character } = L;
const W = 1920, H = 1080;

// ------------------------------------------------------------ math / easing ---
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sm = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const eio = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const eout = (t) => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
const ein = (t) => clamp(t) ** 2;
const lin = (t) => clamp(t);
const back = (t) => { t = clamp(t); const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
function cubicBezier(x1, y1, x2, y2) {
  return (t) => {
    t = clamp(t);
    if (t <= 0 || t >= 1) return t;
    let u = t;
    for (let i = 0; i < 6; i++) {
      const m = 1 - u;
      const x = 3 * m * m * u * x1 + 3 * m * u * u * x2 + u * u * u;
      const dx = 3 * m * m * x1 + 6 * m * u * (x2 - x1) + 3 * u * u * (1 - x2);
      if (Math.abs(dx) < 1e-6) break;
      u = clamp(u - (x - t) / dx);
    }
    const m = 1 - u;
    return 3 * m * m * u * y1 + 3 * m * u * u * y2 + u * u * u;
  };
}
const EASE_MAP = { sm, eio, eout, ein, lin, back, snappish: cubicBezier(0.22, 1, 0.36, 1), gentle: cubicBezier(0.45, 0, 0.55, 1), dramatic: cubicBezier(0.7, 0, 0.3, 1), overshoot: cubicBezier(0.34, 1.56, 0.64, 1) };
function easeBy(spec) {
  if (typeof spec === 'function') return spec;
  if (Array.isArray(spec) && spec.length === 4) return cubicBezier(+spec[0], +spec[1], +spec[2], +spec[3]);
  return EASE_MAP[spec] || sm;
}
/** keyframes: kf(t, [[t0, value], [t1, value], ...], ease) — value = number or {x,y,z,...} */
function kf(t, keys, ease = eio) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (t <= t1) { const u = ease((t - t0) / (t1 - t0)); if (typeof v0 === 'number') return v0 + (v1 - v0) * u; const o = {}; for (const k in v0) o[k] = v0[k] + (v1[k] - v0[k]) * u; return o; }
  }
  return keys[keys.length - 1][1];
}
/** camera: c = {x, y, z} = point of the 1920x1080 scene to centre, zoom. bw/bh = scene size (road scene is 3840 wide) */
const cam = (inner, c, shake = 0, T = 0, bw = 1920, bh = 1080, outW = 1920, outH = 1080) => {
  let x = c.x, y = c.y;
  const hw = outW / 2, hh = outH / 2;
  if (c.z >= 1) {
    x = clamp(x, hw / c.z, Math.max(hw / c.z, bw - hw / c.z));
    if (outH <= outW) y = clamp(y, hh / c.z, bh - hh / c.z);
  }
  return g(inner, `translate(${hw + shake * Math.sin(T * 53)} ${hh + shake * Math.cos(T * 47)}) scale(${c.z}) translate(${-x} ${-y})`);
};

// ------------------------------------------------------------ transcript loading ---
// Supports: ElevenLabs dialogue export {segments:[{speaker:{id}, words:[{text,start_time,end_time}]}]}
//           ElevenLabs speech-to-text {words:[{text,start,end,type,speaker_id}]}
//           Whisper {segments:[{words:[{word,start,end}], speaker?}]}  or plain [{speaker,start,end,text}]
function parseSrt(str) {
  const clean = String(str ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!clean) return [];
  const toSec = (ts) => {
    const m = ts.trim().match(/^(\d+):(\d{2}):(\d{2})[,.](\d{1,3})$/);
    if (!m) return 0;
    return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4].padEnd(3, '0')) / 1000;
  };
  const out = [];
  for (const blk of clean.split(/\n{2,}/)) {
    const lines = blk.split('\n').map(l => l.trim()).filter(Boolean);
    const ti = lines.findIndex(l => l.includes('-->'));
    if (ti < 0) continue;
    const [a, b] = lines[ti].split('-->');
    let txt = lines.slice(ti + 1).join(' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (!txt) continue;
    let speaker = 0;
    const sm0 = txt.match(/^\[?(?:spk|speaker)[\s_-]*(\d+)\]?\s*[:\-]?\s*(.+)$/i);
    if (sm0) { speaker = +sm0[1]; txt = sm0[2].trim(); }
    out.push({ speaker, start: toSec(a), end: Math.max(toSec(a) + 0.25, toSec(b)), text: txt });
  }
  return out;
}

function loadWords(tr) {
  if (typeof tr === 'string') tr = parseSrt(tr);
  const out = [];
  const spkNum = (s) => { if (s === undefined || s === null) return 0; if (typeof s === 'number') return s; const m = String(s.id ?? s).match(/(\d+)/); return m ? +m[1] : 0; };
  if (Array.isArray(tr)) { // plain sentence list
    for (const s of tr) { const ws = String(s.text).split(/\s+/).filter(Boolean); const d = (s.end - s.start) / Math.max(1, ws.length); ws.forEach((w, i) => out.push({ spk: spkNum(s.speaker), s: s.start + i * d, e: s.start + (i + 1) * d, t: w })); }
  } else if (tr.segments && tr.segments[0] && tr.segments[0].words && tr.segments[0].words[0] && 'start_time' in tr.segments[0].words[0]) {
    for (const sg of tr.segments) for (const w of sg.words) out.push({ spk: spkNum(sg.speaker), s: w.start_time, e: w.end_time, t: w.text });
  } else if (tr.words) {
    for (const w of tr.words) out.push({ spk: spkNum(w.speaker_id ?? w.speaker), s: w.start ?? w.start_time, e: w.end ?? w.end_time, t: w.type === 'audio_event' ? `[${w.text}]` : w.text });
  } else if (tr.segments) {
    for (const sg of tr.segments) { if (sg.words) for (const w of sg.words) out.push({ spk: spkNum(sg.speaker), s: w.start, e: w.end, t: (w.word ?? w.text).trim() }); else out.push({ spk: spkNum(sg.speaker), s: sg.start, e: sg.end, t: sg.text }); }
  }
  return out.filter(w => w.t !== undefined);
}
function buildSentences(words, fix) {
  const WORDS = [], SENTS = [];
  let cur = [], st = null, spk = null, last = null;
  const flush = (e) => { if (cur.length) SENTS.push({ spk, s: st, e, t: cur.join(' ').replace(/\s+([,।?!])/g, '$1').trim() }); cur = []; st = null; };
  for (const w of words) {
    const t = String(w.t).trim();
    if (!t) continue;
    if (spk !== null && w.spk !== spk) flush(last);
    spk = w.spk;
    if (t.startsWith('[') || t.startsWith('(')) { flush(w.s); SENTS.push({ spk, s: w.s, e: w.e, t: '', tag: t }); continue; }
    WORDS.push({ spk, s: w.s, e: w.e, n: t.length, rnd: /[োৌউূওoOuU]/.test(t) });
    if (st === null) st = w.s;
    cur.push(t); last = w.e;
    if (/[।?!…\.]$/.test(t)) flush(w.e);
  }
  flush(last);
  for (const s of SENTS) for (const [a, b] of fix) s.t = s.t.split(a).join(b);
  return { WORDS, SENTS };
}
const DEFAULT_FIX = [['interview', 'ইন্টারভিউ'], ['Interview', 'ইন্টারভিউ'], ['bike', 'বাইক'], ['call', 'কল'], ['Hello', 'হ্যালো'], ['Honors', 'অনার্স'], ['phone', 'ফোন'], ['job', 'জব'], ['office', 'অফিস']];

// ------------------------------------------------------------ project ---
/**
 * project(opts)
 *  transcript : path or object (see loadWords)
 *  voice      : path to voice mp3/wav
 *  gaps       : [[audioTime, seconds], ...]  silence inserted INTO the voice at audioTime (use [0, 3] for an intro title)
 *  tail, card : seconds held after the last word, seconds of the end card
 *  narrator   : speaker id whose non-dialogue sentences get bottom subtitles (null = none)
 *  dialogue   : array of sentence indexes spoken ON SCREEN by the narrator (bubbles instead of subtitles)
 *  fix        : extra [from, to] text replacements for display
 */
function project(opts) {
  const base = opts.baseDir ?? process.cwd();
  let WORDS, SENTS;
  if (opts.sentences) { // pre-timed lines (screenplay mode without a voice): [{spk, s, e, t}]
    SENTS = opts.sentences.map(x => ({ ...x })); WORDS = [];
    for (const x of SENTS) { if (x.tag || !x.t) continue; const ws = x.t.split(/\s+/).filter(Boolean); const d = (x.e - x.s) / Math.max(1, ws.length); ws.forEach((w, i) => WORDS.push({ spk: x.spk, s: x.s + i * d, e: x.s + (i + 0.85) * d, n: w.length, rnd: /[োৌউূওoOuU]/.test(w) })); }
  } else {
    let trObj = opts.srt ?? opts.transcript;
    if (typeof trObj === 'string') {
      const p = path.resolve(base, trObj);
      const raw = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : trObj;
      trObj = raw.trim().startsWith('{') || raw.trim().startsWith('[') ? JSON.parse(raw) : parseSrt(raw);
    }
    ({ WORDS, SENTS } = buildSentences(loadWords(trObj), [...DEFAULT_FIX, ...(opts.fix ?? [])]));
  }
  const GAPS = [...(opts.gaps ?? [[0, 3]])].sort((a, b) => a[0] - b[0]);
  const AUDIO_END = opts.audioEnd ?? (Math.max(...WORDS.map(w => w.e)) + 0.25);
  const TAIL = opts.tail ?? 1.4, CARD = opts.card ?? 3.6;
  const A = (ta) => { let o = ta; for (const [at, d] of GAPS) if (ta >= at) o += d; return o; };
  const gapStart = (at) => A(at) - GAPS.find(x => x[0] === at)[1];
  function audioAt(T) { let off = 0; for (const [at, d] of GAPS) { const gs = at + off; if (T < gs) return { ta: T - off }; if (T < gs + d) return { ta: at, gap: true }; off += d; } return { ta: T - off, gap: T - off > AUDIO_END }; }
  const dialogue = new Set(opts.dialogue ?? []);

  let _visemes = null;
  if (typeof process !== 'undefined' && process.env && process.env.BANGLA_TOON_VISEMES) {
    try { _visemes = JSON.parse(require('fs').readFileSync(process.env.BANGLA_TOON_VISEMES, 'utf8')); } catch {}
  }
  function mouthOf(spk, ta, gap) {
    if (gap) return null;
    for (const w of WORDS) if (w.spk === spk && ta >= w.s && ta < w.e) {
      if (_visemes && Array.isArray(_visemes.frames)) {
        const idx = Math.floor(ta * (_visemes.fps || 30));
        if (idx >= 0 && idx < _visemes.frames.length) return _visemes.frames[idx];
      }
      const u = (ta - w.s) / (w.e - w.s);
      const n = Math.max(1, Math.round(w.n / 2.3)), f = (u * n) % 1, v = Math.sin(Math.PI * f);
      if (v > 0.65) return (w.rnd && u > 0.45 && u < 0.82) ? 'o' : 'open';
      return v > 0.22 ? 'mid' : 'line';
    }
    return null;
  }
  /** an acting character with auto-blink, eye dart, breathing, audio lip-sync (pass spk), talk head-bob */
  function actor(base, o, ctx, x, y, sc, seed = 0) {
    const oo = { t: ctx.T, ...K.clean(base), ...o };
    const ex = { ...(oo.exprOverride || {}) };
    const bt = (ctx.T + seed * 1.37) % (3.4 + seed * 0.3);
    if ((bt < 0.13 || (seed % 3 === 0 && bt > 0.25 && bt < 0.36)) && !oo.noBlink) ex.lid = 0.95;
    // subtle natural eye micro-dart when attentive
    if (!oo.noEyeDart && !oo.exprOverride?.eyeStyle) oo.look = clamp((oo.look ?? 0) + Math.sin(ctx.T * 0.85 + seed * 1.9) * 0.06, -1, 1);
    let headDy = oo.headDy ?? 0;
    if (oo.spk !== undefined && oo.spk !== null) {
      const m = mouthOf(oo.spk, ctx.ta, ctx.gap);
      if (m) {
        ex.mouth = m;
        headDy += Math.sin(ctx.T * 8.5 + seed) * 1.3;
        if (m === 'open' || m === 'o') oo.headTilt = (oo.headTilt ?? 0) + Math.sin(ctx.T * 5.2 + seed) * 1.3;
      }
    }
    oo.exprOverride = ex; oo.headDy = headDy;
    const br = 1 + 0.007 * Math.sin(ctx.T * 2.3 + seed * 2);
    const s2 = sc * (base.__scale ?? 1);
    const draw = oo.__draw ?? character; delete oo.__draw;
    const svg = g(draw(oo), `translate(${x} ${y}) scale(${s2} ${s2 * br})`);
    return (base.__silhouette && !o.noSilhouette) ? silhouette(svg) : svg;
  }
  /** speech bubble for sentence i; appears while spoken (+hold), pops in. o: {lines:[..], size, tail, hold, w} */
  function sbub(i, ctx, x, y, o = {}) {
    const s = SENTS[i]; if (!s || s.tag) return '';
    if (ctx.ta < s.s - 0.05 || ctx.ta > s.e + (o.hold ?? 0.45)) return '';
    const p = back((ctx.ta - s.s + 0.05) / 0.2), out = clamp((s.e + (o.hold ?? 0.45) - ctx.ta) / 0.12);
    return g(bub(0, 0, o.lines ?? wrap(s.t, o.maxChars ?? 34), o), `translate(${x} ${y}) scale(${(0.6 + 0.4 * p) * (0.85 + 0.15 * out)})`, { op: Math.min(clamp(p * 2), out) });
  }
  const OUT_W = opts.vertical ? 1080 : (opts.outW ?? 1920);
  const OUT_H = opts.vertical ? 1920 : (opts.outH ?? 1080);
  function subtitle(T) {
    if (opts.narrator === null || opts.narrator === undefined) return '';
    const { ta, gap } = audioAt(T);
    for (let i = 0; i < SENTS.length; i++) {
      const s = SENTS[i];
      if (s.spk !== opts.narrator || dialogue.has(i) || s.tag) continue;
      if (ta >= s.s - 0.05 && ta <= s.e + 0.2 && !(gap && ta > s.e)) {
        const a = Math.min(clamp((ta - s.s + 0.05) / 0.12), clamp((s.e + 0.2 - ta) / 0.12));
        return subtitleBox(s.t, a, OUT_W, OUT_H);
      }
    }
    return '';
  }

  const SH = [];
  /** add a shot. draw(ctx) returns SVG; ctx = {T (video time), lt (time in shot), ta (voice time), gap (true while inside an inserted gap)}
   *  tin = transition INTO this shot: {type:'fade'|'dip'|'white'|'wipe', d:seconds} or undefined for a hard cut */
  const shot = (s, e, draw, tin, name) => SH.push({ s, e, draw, tin, name });
  const P = { opts, W, H, OUT_W, OUT_H, vertical: OUT_H > OUT_W, WORDS, SENTS, GAPS, A, gapStart, audioAt, AUDIO_END, TAIL, CARD, SH, shot, actor, sbub, subtitle, mouthOf,
    get TOTAL() { return A(AUDIO_END) + TAIL + CARD; }, audio: { moods: [], sfx: [] }, voice: opts.voice ? path.resolve(base, opts.voice) : null, baseDir: base };
  P.frame = (T) => frame(P, T);
  /** music mood for a time range (video time). mood: theme | sad | memory | sparse | swell | light | tense | none */
  P.mood = (t0, t1, mood, vol = 1) => P.audio.moods.push({ t0, t1, mood, vol });
  /** sound effect. type: birds(t0,t1) ticks(t0,t1,rate) stamp pop coins phone(t0,t1) click heartbeat(t0,t1) stinger slip whoosh rain(t0,t1) door knock */
  P.sfx = (type, t0, t1, extra = {}) => P.audio.sfx.push({ type, t0, t1, ...extra });
  return P;
}

// ------------------------------------------------------------ drawing helpers ---
function subtitleBox(t, a = 1, outW = 1920, outH = 1080) {
  const vert = outH > outW;
  const maxC = vert ? 34 : 66, maxW = vert ? outW - 96 : 1760;
  const lines = wrap(t, maxC);
  if (lines.length === 1) {
    const size = vert ? 36 : 40;
    const w = Math.min(maxW, lines[0].length * (size * 0.53) + 68);
    const cy = vert ? outH - 140 : 1010;
    return g(rect(-w / 2, -40, w, 64, '#140e0a', { rx: 14, sw: 0, stroke: 'none', op: 0.55 }) + text(0, 4, lines[0], { size, fill: '#f8f1e2', w: 600 }), `translate(${outW / 2} ${cy})`, { op: a });
  }
  const size = vert ? (lines.length > 2 ? 30 : 34) : (lines.length > 2 ? 34 : 38), lh = size * 1.28, padY = 14;
  const h = Math.round(lines.length * lh + padY * 2);
  const w = Math.min(maxW, Math.round(Math.max(...lines.map(l => l.length)) * (size * 0.53) + 76));
  const body = lines.map((l, idx) => text(0, -h + padY + lh * (idx + 0.78), l, { size, fill: '#f8f1e2', w: 600 })).join('');
  const by = vert ? outH - 110 : 1042;
  return g(rect(-w / 2, -h, w, h, '#140e0a', { rx: 14, sw: 0, stroke: 'none', op: 0.55 }) + body, `translate(${outW / 2} ${by})`, { op: a });
}
function wrap(t, max) { // split long lines cleanly (supports explicit \n, balanced 2-line split, or greedy multi-line)
  const str = String(t ?? '').trim();
  if (!str) return [''];
  if (str.includes('\n')) return str.split(/\n+/).flatMap(part => wrap(part, max));
  if (str.length <= max) return [str];
  if (str.length <= max * 2) {
    const mid = str.length / 2; let best = -1;
    for (let i = 0; i < str.length; i++) if (str[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    if (best > 0 && best <= max && str.length - best - 1 <= max) return [str.slice(0, best), str.slice(best + 1)];
  }
  const lines = []; let cur = '';
  for (const w of str.split(/\s+/)) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= max) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [str];
}
function bub(x, y, lines, o = {}) {
  if (!Array.isArray(lines)) lines = [lines];
  const style = o.style ?? 'normal';
  const size = o.size ?? 34, lh = size * 1.32;
  const w = o.w ?? Math.max(...lines.map(l => l.length)) * size * 0.5 + 56, h = lines.length * lh + size * 0.62;
  const tx = o.tail ?? 0;
  let s = '';
  if (style === 'thought') {
    const bg = o.bg ?? '#fcfaf5';
    s += P_(`M ${-w / 2 + 24} ${-h} Q 0 ${-h - 14} ${w / 2 - 24} ${-h} Q ${w / 2 + 12} ${-h * 0.5} ${w / 2 - 18} 0 Q 0 ${12} ${-w / 2 + 18} 0 Q ${-w / 2 - 12} ${-h * 0.5} ${-w / 2 + 24} ${-h} Z`, bg, { sw: 2.8, stroke: '#5a4a3f' });
    s += circ(tx * 0.6, 16, 8, bg, { sw: 2.4, stroke: '#5a4a3f' }) + circ(tx * 0.9, 32, 4.5, bg, { sw: 2.2, stroke: '#5a4a3f' });
  } else if (style === 'angry') {
    const pts = [
      `${-w / 2},${-h}`, `${-w * 0.25},${-h - 10}`, `0,${-h + 2}`, `${w * 0.25},${-h - 10}`, `${w / 2},${-h}`,
      `${w / 2 + 10},${-h * 0.5}`, `${w / 2},0`, `${tx + 16},0`, `${tx},24`, `${tx - 12},0`,
      `${-w / 2},0`, `${-w / 2 - 10},${-h * 0.5}`
    ];
    s += P_(`M ${pts.join(' L ')} Z`, o.bg ?? '#fff4ef', { sw: 3.4, stroke: '#7a1f18' });
  } else if (style === 'phone') {
    const bg = o.bg ?? '#eef6ff', st = '#2b5d94';
    s += P_(`M ${-w / 2 + 14} ${-h} L ${w / 2 - 14} ${-h} Q ${w / 2} ${-h} ${w / 2} ${-h + 14} L ${w / 2} -14 Q ${w / 2} 0 ${w / 2 - 14} 0 L ${tx + 12} 0 L ${tx} 20 L ${tx - 10} 0 L ${-w / 2 + 14} 0 Q ${-w / 2} 0 ${-w / 2} -14 L ${-w / 2} ${-h + 14} Q ${-w / 2} ${-h} ${-w / 2 + 14} ${-h} Z`, bg, { sw: 3, stroke: st });
    s += `<rect x="${-w / 2 + 7}" y="${-h + 7}" width="${w - 14}" height="${h - 14}" rx="10" fill="none" stroke="${st}" stroke-width="1.6" stroke-dasharray="8 6" opacity="0.55"/>`;
  } else if (style === 'whisper') {
    s += `<path d="M ${-w / 2 + 16} ${-h} L ${w / 2 - 16} ${-h} Q ${w / 2} ${-h} ${w / 2} ${-h + 16} L ${w / 2} -16 Q ${w / 2} 0 ${w / 2 - 16} 0 L ${tx + 14} 0 L ${tx} 22 L ${tx - 10} 0 L ${-w / 2 + 16} 0 Q ${-w / 2} 0 ${-w / 2} -16 L ${-w / 2} ${-h + 16} Q ${-w / 2} ${-h} ${-w / 2 + 16} ${-h} Z" fill="${o.bg ?? '#f8f5ee'}" stroke="#6a5c52" stroke-width="2.6" stroke-dasharray="9 6" opacity="0.94"/>`;
  } else {
    s += P_(`M ${-w / 2 + 16} ${-h} L ${w / 2 - 16} ${-h} Q ${w / 2} ${-h} ${w / 2} ${-h + 16} L ${w / 2} -16 Q ${w / 2} 0 ${w / 2 - 16} 0 L ${tx + 14} 0 L ${tx} 22 L ${tx - 10} 0 L ${-w / 2 + 16} 0 Q ${-w / 2} 0 ${-w / 2} -16 L ${-w / 2} ${-h + 16} Q ${-w / 2} ${-h} ${-w / 2 + 16} ${-h} Z`, o.bg ?? '#fbf9f3', { sw: 3.2 });
  }
  const col = style === 'angry' ? '#5e1410' : style === 'phone' ? '#1c3b5e' : (o.fill ?? C.ink);
  lines.forEach((l, i) => { s += text(0, -h + size * 0.3 + lh * (i + 0.72), l, { size, fill: col }); });
  return g(s, `translate(${x} ${y}) scale(${o.sc ?? 1})`);
}
const pop = (t, t0, dur = 0.25) => back((t - t0) / dur);
const memoryFX = (k = 1, w = W, h = H) => `<rect width="${w}" height="${h}" fill="#f2cf8a" opacity="${0.28 * k}" style="mix-blend-mode:multiply"/><rect width="${w}" height="${h}" fill="url(#memEdge)" opacity="${k}"/>`;
const darkFX = (k, w = W, h = H) => `<rect width="${w}" height="${h}" fill="#121a2e" opacity="${0.45 * k}" style="mix-blend-mode:multiply"/>`;
const tintFX = (color, k, w = W, h = H) => `<rect width="${w}" height="${h}" fill="${color}" opacity="${k}" style="mix-blend-mode:multiply"/>`;
function gradeFX(preset, w = W, h = H) {
  switch (preset) {
    case 'vintage_sepia': return `<rect width="${w}" height="${h}" fill="#b88642" opacity=".22" style="mix-blend-mode:multiply"/><rect width="${w}" height="${h}" fill="#fff0cf" opacity=".08" style="mix-blend-mode:screen"/>`;
    case 'cool_thriller': return `<rect width="${w}" height="${h}" fill="#244c6e" opacity=".30" style="mix-blend-mode:multiply"/><rect width="${w}" height="${h}" fill="#8ad0ff" opacity=".06" style="mix-blend-mode:screen"/>`;
    case 'golden_drama':  return `<rect width="${w}" height="${h}" fill="#e69b3a" opacity=".18" style="mix-blend-mode:multiply"/><rect width="${w}" height="${h}" fill="#ffe29a" opacity=".10" style="mix-blend-mode:screen"/>`;
    case 'noir_mono':     return `<rect width="${w}" height="${h}" fill="#1a1d24" opacity=".52" style="mix-blend-mode:color"/><rect width="${w}" height="${h}" fill="#121620" opacity=".22" style="mix-blend-mode:multiply"/>`;
    case 'vibrant_morning': return `<rect width="${w}" height="${h}" fill="#fff4d4" opacity=".12" style="mix-blend-mode:screen"/><rect width="${w}" height="${h}" fill="#5cc8d8" opacity=".07" style="mix-blend-mode:multiply"/>`;
    // subtle grades that automatic mood selection uses
    case 'cool': return `<rect width="${w}" height="${h}" fill="#7fa3c4" opacity=".16" style="mix-blend-mode:multiply"/>`;
    case 'tense': return `<rect width="${w}" height="${h}" fill="#56708c" opacity=".20" style="mix-blend-mode:multiply"/>`;
    case 'warm': return `<rect width="${w}" height="${h}" fill="#ffd79a" opacity=".16" style="mix-blend-mode:multiply"/>`;
    case 'memory': return `<rect width="${w}" height="${h}" fill="#d8b27a" opacity=".16" style="mix-blend-mode:multiply"/>`;
    default: return '';
  }
}
function silhouette(inner, rim = true) { return (rim ? g(inner, 'translate(-4 -2)', { filter: 'url(#rim)' }) : '') + g(inner, null, { filter: 'url(#sil)' }); }
/** split-screen panel: draw a full scene, camera cm, into a sub-rectangle */
const panel = (inner, cm, x0, pw = 960, y0 = 0, ph = 1080) => `<defs><clipPath id="pc${x0}_${y0}"><rect x="${x0}" y="${y0}" width="${pw}" height="${ph}"/></clipPath></defs>` + g(g(inner, `translate(${x0 + pw / 2} ${y0 + ph / 2}) scale(${cm.z}) translate(${-cm.x} ${-cm.y})`), null, { clip: `url(#pc${x0}_${y0})` });
const card = (t, title, sub, outW = W, outH = H) => S.titleCard(t, title, sub, outW, outH);

const DEFS = `<defs>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd98a" stop-opacity=".75"/><stop offset=".45" stop-color="#ffbf5a" stop-opacity=".25"/><stop offset="1" stop-color="#ffbf5a" stop-opacity="0"/></radialGradient>
<radialGradient id="lampWarm"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".7"/><stop offset=".5" stop-color="#ff9e3d" stop-opacity=".2"/><stop offset="1" stop-color="#ff9e3d" stop-opacity="0"/></radialGradient>
<radialGradient id="sun"><stop offset="0" stop-color="#fffbe6" stop-opacity="1"/><stop offset=".2" stop-color="#fff1c2" stop-opacity=".8"/><stop offset="1" stop-color="#fff1c2" stop-opacity="0"/></radialGradient>
<radialGradient id="vig" cx=".5" cy=".46" r=".76"><stop offset=".55" stop-color="#2a1a0c" stop-opacity="0"/><stop offset="1" stop-color="#2a1a0c" stop-opacity=".36"/></radialGradient>
<radialGradient id="memEdge" cx=".5" cy=".5" r=".72"><stop offset=".55" stop-color="#fff6e0" stop-opacity="0"/><stop offset="1" stop-color="#fff6e0" stop-opacity=".85"/></radialGradient>
<radialGradient id="cardGlow" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#5a4030"/><stop offset="1" stop-color="#1a110b"/></radialGradient>
<filter id="sil"><feFlood flood-color="#06070b"/><feComposite in2="SourceAlpha" operator="in"/></filter>
<filter id="rim"><feFlood flood-color="#ffcf8a" flood-opacity=".8"/><feComposite in2="SourceAlpha" operator="in"/><feGaussianBlur stdDeviation="1.5"/></filter>
<filter id="dof1"><feGaussianBlur stdDeviation="1.6"/></filter>
<filter id="dof2"><feGaussianBlur stdDeviation="3.0"/></filter>
<filter id="fgSoft"><feGaussianBlur stdDeviation="1.5"/></filter>
</defs>`;

function drawShot(P, i, T) { const sh = P.SH[i]; const { ta, gap } = P.audioAt(T); return sh.draw({ T, lt: T - sh.s, ta, gap }); }
function frame(P, T) {
  if (L.resetUid) L.resetUid();
  const SH = P.SH, OW = P.OUT_W ?? W, OH = P.OUT_H ?? H;
  let i = SH.findIndex(sh => T >= sh.s && T < sh.e); if (i < 0) i = SH.length - 1;
  const sh = SH[i];
  let s = drawShot(P, i, T);
  const tin = sh.tin, lt = T - sh.s;
  if (tin && i > 0 && lt < tin.d) {
    const u = eio(lt / tin.d);
    if (tin.type === 'fade') s = drawShot(P, i - 1, T) + g(s, null, { op: u });
    if (tin.type === 'dip') s += `<rect width="${OW}" height="${OH}" fill="#000" opacity="${1 - u}"/>`;
    if (tin.type === 'white') s += `<rect width="${OW}" height="${OH}" fill="#fff8e8" opacity="${1 - u}"/>`;
    if (tin.type === 'wipe') s = drawShot(P, i - 1, T) + `<defs><clipPath id="wp"><rect x="${OW * (1 - u)}" y="0" width="${OW}" height="${OH}"/></clipPath></defs>` + g(s, null, { clip: 'url(#wp)' });
  }
  const nx = SH[i + 1];
  if (nx && nx.tin && (nx.tin.type === 'dip' || nx.tin.type === 'white') && T > sh.e - nx.tin.d) {
    const u = eio((T - (sh.e - nx.tin.d)) / nx.tin.d);
    s += `<rect width="${OW}" height="${OH}" fill="${nx.tin.type === 'dip' ? '#000' : '#fff8e8'}" opacity="${u}"/>`;
  }
  s += P.subtitle(T);
  s += `<rect width="${OW}" height="${OH}" fill="#d8b478" opacity=".09" style="mix-blend-mode:multiply"/><rect width="${OW}" height="${OH}" fill="url(#vig)"/>`;
  return DEFS + s;
}
/** sanity checks: gaps/overlaps in shot coverage */
function validate(P) {
  const errs = [];
  const sh = [...P.SH];
  if (!sh.length) errs.push('no shots');
  sh.forEach((s, i) => { if (!(s.e > s.s)) errs.push(`shot ${i} has end<=start`); if (i && Math.abs(s.s - sh[i - 1].e) > 1e-6) errs.push(`shot ${i} starts at ${s.s.toFixed(2)} but previous ends at ${sh[i - 1].e.toFixed(2)}`); });
  if (sh.length && sh[0].s > 1e-6) errs.push('first shot must start at 0');
  if (sh.length && Math.abs(sh[sh.length - 1].e - P.TOTAL) > 0.05) errs.push(`last shot ends ${sh[sh.length - 1].e.toFixed(2)} but TOTAL is ${P.TOTAL.toFixed(2)}`);
  return errs;
}

module.exports = { DEFS, project, parseSrt, L, S, K, C, g, rect, text, line, path: P_, ell, circ, character, clamp, sm, eio, eout, ein, lin, back, cubicBezier, easeBy, kf, cam, bub, pop, wrap, subtitleBox,
  memoryFX, darkFX, tintFX, gradeFX, silhouette, panel, card, validate, W, H };
