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
/** camera: c = {x, y, z, tilt?} = point of the 1920x1080 scene to centre, zoom, optional tilt (deg). bw/bh = scene size (road scene is 3840 wide) */
const cam = (inner, c, shake = 0, T = 0, bw = 1920, bh = 1080, outW = 1920, outH = 1080) => {
  let x = c.x, y = c.y;
  const hw = outW / 2, hh = outH / 2;
  if (c.z >= 1) {
    x = clamp(x, hw / c.z, Math.max(hw / c.z, bw - hw / c.z));
    if (outH <= outW) y = clamp(y, hh / c.z, bh - hh / c.z);
  }
  const rot = (c.tilt ?? c.rot ?? 0) + (shake ? Math.sin(T * 41) * shake * 0.08 : 0);
  const rotTf = Math.abs(rot) > 0.01 ? ` rotate(${rot.toFixed(2)})` : '';
  return g(inner, `translate(${hw + shake * Math.sin(T * 53)} ${hh + shake * Math.cos(T * 47)})${rotTf} scale(${c.z}) translate(${-x} ${-y})`);
};

// ------------------------------------------------------------ transcript loading ---
// every transcript format, JSON + SRT together, sentence splitting: see transcript.js
const V = require('./visemes');
const TR = require('./transcript');
const { parseSrt } = TR;

// ------------------------------------------------------------ project ---
/**
 * project(opts)
 *  transcript : path or object (see transcript.js)
 *  srt        : path; alone = the transcript, together with `transcript` = its spelling is used on the JSON's word times
 *  voice      : path to voice mp3/wav
 *  gaps       : [[audioTime, seconds], ...]  silence inserted INTO the voice at audioTime (use [0, 3] for an intro title)
 *  tail, card : seconds held after the last word, seconds of the end card
 *  narrator   : speaker id whose non-dialogue sentences get bottom subtitles (null = none)
 *  dialogue   : array of sentence indexes spoken ON SCREEN by the narrator (bubbles instead of subtitles)
 *  fix        : extra [from, to] text replacements for display
 */
function project(opts) {
  const base = opts.baseDir ?? process.cwd();
  let WORDS, SENTS, trInfo = null;
  if (opts.sentences) { // pre-timed lines (screenplay mode without a voice): [{spk, s, e, t}]
    SENTS = opts.sentences.map(x => ({ ...x })); WORDS = [];
    for (const x of SENTS) { if (x.tag || !x.t) continue; const ws = x.t.split(/\s+/).filter(Boolean); const d = (x.e - x.s) / Math.max(1, ws.length); ws.forEach((w, i) => WORDS.push({ spk: x.spk, s: x.s + i * d, e: x.s + (i + 0.85) * d, t: w, n: w.length, rnd: /[োৌউূওoOuU]/.test(w) })); }
  } else {
    ({ WORDS, SENTS, info: trInfo } = TR.resolve({ transcript: opts.transcript, srt: opts.srt, baseDir: base, fix: opts.fix }));
    if (!WORDS.length) throw new Error('the transcript has no words: ' + (typeof opts.transcript === 'string' ? opts.transcript : typeof opts.srt === 'string' ? opts.srt : 'unknown format'));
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
  /** how loud the recording is at audio time ta (0 = silent, 1 = normal speech), when the voice has been analysed */
  const energyAt = (ta) => {
    if (!_visemes) return undefined;
    const idx = Math.floor(ta * (_visemes.fps || 30));
    if (Array.isArray(_visemes.energy)) return idx >= 0 && idx < _visemes.energy.length ? _visemes.energy[idx] : undefined;
    const f = Array.isArray(_visemes.frames) && idx >= 0 ? _visemes.frames[idx] : undefined;   // older files: only the four shapes
    return f === undefined ? undefined : f === 'line' ? 0 : f === 'mid' ? 0.25 : 1;
  };
  /** the mouth of speaker spk at audio time ta: { m: shape, from: shape it comes from or null, w: 0..1 }. Shapes follow the letters of the word. */
  function mouthShape(spk, ta, gap) {
    if (gap) return null;
    for (const w of WORDS) if (w.spk === spk && ta >= w.s && ta < w.e) return V.shapeAt(w, ta, energyAt(ta));
    return null;
  }
  function mouthOf(spk, ta, gap) { const r = mouthShape(spk, ta, gap); return r ? r.m : null; }
  /** an acting character with auto-blink, eye dart, breathing, audio lip-sync (pass spk), talk head-bob */
  function actor(base, o, ctx, x, y, sc, seed = 0) {
    const oo = { t: ctx.T, ...K.clean(base), ...o };
    const ex = { ...(oo.exprOverride || {}) };
    const bt = (ctx.T + seed * 1.37) % (3.4 + seed * 0.3);
    if ((bt < 0.13 || (seed % 3 === 0 && bt > 0.25 && bt < 0.36) || oo.blink) && !oo.noBlink) ex.lid = 0.95;
    // subtle natural eye micro-dart when attentive
    if (!oo.noEyeDart && !oo.exprOverride?.eyeStyle) oo.look = clamp((oo.look ?? 0) + Math.sin(ctx.T * 0.85 + seed * 1.9) * 0.06, -1, 1);
    let headDy = oo.headDy ?? 0;
    if (oo.spk !== undefined && oo.spk !== null) {
      const ms = mouthShape(oo.spk, ctx.ta, ctx.gap), m = ms && ms.m;
      if (m) {
        ex.mouth = m; if (ms.from) { ex.mouthFrom = ms.from; ex.mouthW = ms.w; }
        if (!oo.stress && !oo.calmMotion) {                        // older storyboards: subtle bob only on lively speech, never during sad/slow scenes
          headDy += Math.sin(ctx.T * 6.0 + seed) * 0.75;
          if (m === 'open' || m === 'o') oo.headTilt = (oo.headTilt ?? 0) + Math.sin(ctx.T * 3.8 + seed) * 0.8;
        }
        // subtle conversational hand gesture when standing/sitting idle while speaking (disabled in calm/sad mode)
        const idleL = !oo.poseL || oo.poseL === 'down', idleR = !oo.poseR || oo.poseR === 'down';
        if (m !== 'line' && !oo.noTalkGesture && !oo.calmMotion && oo.walk === undefined && !oo.rig && !oo.rigArms && !oo.prop && !oo.propSvg && !oo.handToL && !oo.handToR && idleL && idleR) {
          const en = energyAt(ctx.ta) ?? 0.6;
          const gAmt = clamp(en * 0.55, 0.15, 0.55);
          const gPose = [10 + gAmt * (8 + 3 * Math.sin(ctx.T * 3.0 + seed)), 12 + gAmt * (18 + 8 * Math.sin(ctx.T * 4.0 + seed * 1.7))];
          if (seed % 2 === 0) oo.poseR = gPose; else oo.poseL = gPose;
        }
      }
    }
    if (oo.walk === undefined && !oo.rig) oo.headTilt = (oo.headTilt ?? 0) + Math.sin(ctx.T * (oo.calmMotion ? 0.85 : 1.2) + seed * 2.1) * (oo.calmMotion ? 0.18 : 0.35);
    oo.exprOverride = ex; oo.headDy = headDy;
    const br = 1 + 0.007 * (oo.breathAmp ?? 1) * Math.sin(ctx.T * 2.3 * (oo.breathRate ?? 1) + seed * 2);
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
  /** how visible the text of sentence i is at video time T: never into a pause that follows it, gone when the next sentence starts */
  function sentAlpha(i, T, after = 0.2) {
    const s = SENTS[i], n = SENTS.slice(i + 1).find(x => !x.tag), from = A(s.s) - 0.05;
    const to = Math.min(A(Math.max(s.s, s.e - 0.002)) + after, n ? Math.max(A(n.s) - 0.02, from + 0.3) : Infinity);
    return T < from || T > to ? 0 : Math.min(clamp((T - from) / 0.12), clamp((to - T) / 0.12));
  }
  function subtitle(T) {
    if (opts.narrator === null || opts.narrator === undefined) return '';
    const talk = new Set(opts.dialogue ?? []);
    for (let i = 0; i < SENTS.length; i++) {
      const s = SENTS[i];
      if (s.spk !== opts.narrator || talk.has(i) || s.tag) continue;
      const a = sentAlpha(i, T); if (a > 0) return subtitleBox(s.t, a, OUT_W, OUT_H);
    }
    return '';
  }

  const SH = [];
  /** add a shot. draw(ctx) returns SVG; ctx = {T (video time), lt (time in shot), ta (voice time), gap (true while inside an inserted gap)}
   *  tin = transition INTO this shot: {type:'fade'|'dip'|'white'|'wipe', d:seconds} or undefined for a hard cut */
  const shot = (s, e, draw, tin, name) => SH.push({ s, e, draw, tin, name });
  const P = { mouthShape, opts, trInfo, W, H, OUT_W, OUT_H, vertical: OUT_H > OUT_W, WORDS, SENTS, GAPS, A, gapStart, audioAt, AUDIO_END, TAIL, CARD, SH, shot, actor, sbub, subtitle, sentAlpha, mouthOf,
    get TOTAL() { return A(AUDIO_END) + TAIL + CARD; }, audio: { moods: [], sfx: [] }, voice: opts.voice ? path.resolve(base, opts.voice) : null, baseDir: base };
  P.frame = (T) => frame(P, T);
  /** music mood for a time range (video time). mood: theme | sad | memory | sparse | swell | light | tense | none */
  P.mood = (t0, t1, mood, vol = 1) => P.audio.moods.push({ t0, t1, mood, vol });
  /** sound effect. type: birds(t0,t1) ticks(t0,t1,rate) stamp pop coins phone(t0,t1) click heartbeat(t0,t1) stinger slip whoosh rain(t0,t1) door knock */
  P.sfx = (type, t0, t1, extra = {}) => P.audio.sfx.push({ type, t0, t1, ...extra });
  return P;
}

// ------------------------------------------------------------ drawing helpers ---
const _graphemeSeg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('bn', { granularity: 'grapheme' }) : null;
/** visual column count for Bangla/Latin text (conjuncts & combining marks count as 1 unit instead of 2-4 UTF-16 code units) */
function visualLen(s) {
  const str = String(s ?? '');
  if (!str) return 0;
  if (_graphemeSeg) { let n = 0; for (const _ of _graphemeSeg.segment(str)) n++; return n; }
  return str.replace(/[\u09BC\u09CD\u0981-\u0983\u09BE-\u09CC\u09D7\u200C\u200D]/g, '').length;
}
/** width estimate in character units that accounts for wide Bangla conjuncts & vowel signs */
function textWidthUnits(s) {
  const str = String(s ?? '');
  const gLen = visualLen(str);
  const extra = (str.match(/\u09CD/g) || []).length * 0.45 + (str.match(/[\u09BE\u09C0\u09C7\u09C8\u09CB\u09CC]/g) || []).length * 0.25;
  return gLen + extra;
}
const SPEAKER_PALETTE = ['#ffd166', '#00f5d4', '#ff758f', '#a8dadc', '#f4a261', '#c77dff'];
function escapeXml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function subtitleBox(t, a = 1, outW = 1920, outH = 1080, opts = {}) {
  const vert = outH > outW;
  const o = typeof opts === 'string' ? { mode: opts } : (opts || {});
  const isReels = o.mode === 'reels' || o.mode === 'karaoke' || !!o.wordHighlight;
  const noBox = o.box === false || o.mode === 'outline' || isReels;
  const maxC = o.maxC ?? (vert ? 28 : 54), maxW = vert ? outW - 80 : 1760;
  const lines = wrap(t, maxC);
  const bubbleSize = vert ? 34 : 36;
  const baseSize = o.size ?? (noBox ? bubbleSize : (lines.length === 1 ? (vert ? 36 : 40) : (vert ? (lines.length > 2 ? 30 : 34) : (lines.length > 2 ? 34 : 38))));
  const maxUnits = Math.max(1, ...lines.map(textWidthUnits));
  const innerMax = maxW - (noBox ? 24 : 84);
  const estW = maxUnits * (baseSize * 0.68);
  const size = estW > innerMax ? Math.max(22, Math.floor(baseSize * innerMax / estW)) : baseSize;
  const w = Math.min(maxW, Math.round(maxUnits * (size * 0.68) + 84));

  // Per-speaker style lookup (by character id, numeric speaker index, or speaker name)
  const spkMap = o.speakers && typeof o.speakers === 'object' ? o.speakers : {};
  const spkStyle = spkMap[o.speakerId] ?? spkMap[String(o.speakerIdx ?? '')] ?? spkMap[o.speakerName] ?? {};
  const spkIdxNum = Number.isFinite(Number(o.speakerIdx)) ? Math.abs(Math.floor(Number(o.speakerIdx))) : 0;
  const fill = spkStyle.fill ?? o.fill ?? '#ffffff';
  const stroke = spkStyle.stroke ?? o.stroke ?? '#0e0b08';
  const hiColor = spkStyle.highlight ?? o.highlight ?? (o.speakerColors === false ? '#ffd166' : SPEAKER_PALETTE[spkIdxNum % SPEAKER_PALETTE.length]);
  const upcomingOpacity = o.upcomingOpacity ?? 0.90;

  // Map wrapped line words to real timed word entries for word-by-word highlight
  const timedWords = Array.isArray(o.words) ? o.words : [];
  const T = Number.isFinite(o.T) ? o.T : null;
  let activeWordIdx = -1;
  if (isReels && timedWords.length && T !== null) {
    for (let i = 0; i < timedWords.length; i++) {
      const wd = timedWords[i];
      if (T >= wd.s - 0.02 && T <= wd.e + 0.04) { activeWordIdx = i; break; }
    }
    if (activeWordIdx < 0) {
      // During tiny inter-word pauses, keep the most recently spoken word glowing
      for (let i = timedWords.length - 1; i >= 0; i--) {
        if (T >= timedWords[i].s) { activeWordIdx = i; break; }
      }
      if (activeWordIdx < 0) activeWordIdx = 0;
    }
  }

  let globalWordPtr = 0;
  const drawOutlinedLine = (x, y, lineStr) => {
    const sw = Math.max(5, Math.round(size * 0.24));
    const fontAttr = `text-anchor="middle" font-family="Noto Sans Bengali, Hind Siliguri, sans-serif" font-size="${size}" font-weight="700" stroke-linejoin="round" stroke-linecap="round"`;
    const plainSafe = escapeXml(lineStr);

    if (!isReels || !timedWords.length || T === null) {
      return `<text x="${x}" y="${y + 3}" ${fontAttr} fill="#000" opacity="0.65" stroke="#000" stroke-width="${sw + 2}">${plainSafe}</text>`
        + `<text x="${x}" y="${y}" ${fontAttr} fill="${fill}" stroke="${stroke}" stroke-width="${sw}" style="paint-order:stroke fill">${plainSafe}</text>`;
    }

    const toks = String(lineStr).split(/\s+/).filter(Boolean);
    const tspansFill = toks.map((tok, ti) => {
      const wi = globalWordPtr++;
      const isActive = wi === activeWordIdx;
      const isPast = wi < activeWordIdx;
      const col = isActive ? hiColor : fill;
      const op = isActive || isPast ? '1' : String(upcomingOpacity);
      const sep = ti > 0 ? ' ' : '';
      return `${sep}<tspan fill="${col}" fill-opacity="${op}">${escapeXml(tok)}</tspan>`;
    }).join('');
    // Dual-pass: thick dark shadow + crisp dark stroke behind, then color-highlighted tspans on top
    return `<text x="${x}" y="${y + 3}" ${fontAttr} fill="#000" opacity="0.68" stroke="#000" stroke-width="${sw + 2}">${plainSafe}</text>`
      + `<text x="${x}" y="${y}" ${fontAttr} fill="${stroke}" stroke="${stroke}" stroke-width="${sw}" style="paint-order:stroke fill">${plainSafe}</text>`
      + `<text x="${x}" y="${y}" ${fontAttr} stroke="none">${tspansFill}</text>`;
  };

  if (noBox) {
    const lh = size * 1.34;
    const by = o.y ?? (vert ? outH - 135 : 1020);
    let body = lines.map((l, idx) => drawOutlinedLine(0, Math.round(-(lines.length - 1 - idx) * lh), l)).join('');
    if (o.showSpeaker && o.speakerName) {
      const tagY = Math.round(-(lines.length - 1) * lh - size * 1.35);
      const tagSz = Math.round(size * 0.62);
      const tagW = Math.max(88, Math.round(visualLen(o.speakerName) * tagSz * 0.72 + 30));
      body = g(rect(-tagW / 2, -tagSz * 0.95, tagW, tagSz * 1.35, hiColor, { rx: tagSz * 0.5, sw: 3, stroke: '#0e0b08' })
        + text(0, tagSz * 0.02, o.speakerName, { size: tagSz, fill: '#0e0b08' }), `translate(0 ${tagY})`) + body;
    }
    return g(body, `translate(${outW / 2} ${by})`, { op: a });
  }
  if (lines.length === 1) {
    const h = Math.round(size * 1.6), cy = vert ? outH - 140 : 1010;
    return g(rect(-w / 2, -h * 0.62, w, h, '#140e0a', { rx: 14, sw: 0, stroke: 'none', op: 0.55 }) + text(0, Math.round(size * 0.1), lines[0], { size, fill: '#f8f1e2', w: 600 }), `translate(${outW / 2} ${cy})`, { op: a });
  }
  const lh = size * 1.28, padY = 14, h = Math.round(lines.length * lh + padY * 2);
  const body = lines.map((l, idx) => text(0, -h + padY + lh * (idx + 0.78), l, { size, fill: '#f8f1e2', w: 600 })).join('');
  const by = vert ? outH - 110 : 1042;
  return g(rect(-w / 2, -h, w, h, '#140e0a', { rx: 14, sw: 0, stroke: 'none', op: 0.55 }) + body, `translate(${outW / 2} ${by})`, { op: a });
}
function wrap(t, max) { // split long lines cleanly (supports explicit \n, balanced 2-line split, or greedy multi-line)
  const str = String(t ?? '').trim();
  if (!str) return [''];
  if (str.includes('\n')) return str.split(/\n+/).flatMap(part => wrap(part, max));
  if (visualLen(str) <= max) return [str];
  if (visualLen(str) <= max * 2) {
    let best = -1, bestScore = Infinity;
    for (let i = 0; i < str.length; i++) if (str[i] === ' ') {
      const l1 = visualLen(str.slice(0, i)), l2 = visualLen(str.slice(i + 1));
      if (l1 <= max && l2 <= max) {
        const punctBonus = /[।,;?!—]$/.test(str.slice(0, i)) ? 3.5 : 0;
        const score = Math.abs(l1 - l2) - punctBonus;
        if (score < bestScore) { bestScore = score; best = i; }
      }
    }
    if (best > 0) return [str.slice(0, best), str.slice(best + 1)];
  }
  const lines = []; let cur = '';
  for (const w of str.split(/\s+/)) {
    if (!cur) cur = w;
    else if (visualLen(cur) + 1 + visualLen(w) <= max) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  // even lines instead of one last short word
  if (lines.length > 1 && visualLen(lines[lines.length - 1]) < max * 0.5) for (let m = Math.ceil(visualLen(str) / lines.length); m < max; m++) { const l = []; let c = ''; for (const w of str.split(/\s+/)) { if (!c) c = w; else if (visualLen(c) + 1 + visualLen(w) <= m) c += ' ' + w; else { l.push(c); c = w; } } if (c) l.push(c); if (l.length === lines.length) return l; }
  return lines.length ? lines : [str];
}
function bub(x, y, lines, o = {}) {
  if (!Array.isArray(lines)) lines = [lines];
  const style = o.style ?? 'normal';
  const size = o.size ?? 34, lh = size * 1.32;
  const w = o.w ?? Math.max(...lines.map(visualLen)) * size * 0.58 + 60, h = lines.length * lh + size * 0.62;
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
    s += P_(`M ${pts.join(' L ')} Z`, o.bg ?? '#fff4ef', { sw: 3.0, stroke: '#7a1f18' });
  } else if (style === 'phone') {
    const bg = o.bg ?? '#eef6ff', st = '#2b5d94';
    s += P_(`M ${-w / 2 + 14} ${-h} L ${w / 2 - 14} ${-h} Q ${w / 2} ${-h} ${w / 2} ${-h + 14} L ${w / 2} -14 Q ${w / 2} 0 ${w / 2 - 14} 0 L ${tx + 12} 0 L ${tx} 20 L ${tx - 10} 0 L ${-w / 2 + 14} 0 Q ${-w / 2} 0 ${-w / 2} -14 L ${-w / 2} ${-h + 14} Q ${-w / 2} ${-h} ${-w / 2 + 14} ${-h} Z`, bg, { sw: 2.8, stroke: st });
    s += `<rect x="${-w / 2 + 7}" y="${-h + 7}" width="${w - 14}" height="${h - 14}" rx="10" fill="none" stroke="${st}" stroke-width="1.6" stroke-dasharray="8 6" opacity="0.55"/>`;
  } else if (style === 'whisper') {
    s += `<path d="M ${-w / 2 + 16} ${-h} L ${w / 2 - 16} ${-h} Q ${w / 2} ${-h} ${w / 2} ${-h + 16} L ${w / 2} -16 Q ${w / 2} 0 ${w / 2 - 16} 0 L ${tx + 14} 0 L ${tx} 22 L ${tx - 10} 0 L ${-w / 2 + 16} 0 Q ${-w / 2} 0 ${-w / 2} -16 L ${-w / 2} ${-h + 16} Q ${-w / 2} ${-h} ${-w / 2 + 16} ${-h} Z" fill="${o.bg ?? '#f8f5ee'}" stroke="#6a5c52" stroke-width="2.6" stroke-dasharray="9 6" opacity="0.94"/>`;
  } else {
    const fillCol = o.bg ?? '#fbf9f3';
    s += P_(`M ${-w / 2 + 16} ${-h} L ${w / 2 - 16} ${-h} Q ${w / 2} ${-h} ${w / 2} ${-h + 16} L ${w / 2} -16 Q ${w / 2} 0 ${w / 2 - 16} 0 L ${tx + 14} 0 L ${tx} 22 L ${tx - 10} 0 L ${-w / 2 + 16} 0 Q ${-w / 2} 0 ${-w / 2} -16 L ${-w / 2} ${-h + 16} Q ${-w / 2} ${-h} ${-w / 2 + 16} ${-h} Z`, fillCol, { sw: 2.6 });
  }
  const col = style === 'angry' ? '#5e1410' : style === 'phone' ? '#1c3b5e' : (o.fill ?? C.ink);
  lines.forEach((l, i) => {
    const ty = -h + size * 0.3 + lh * (i + 0.72);
    s += text(0, ty, l, { size, fill: col });
  });
  return g(s, `translate(${x} ${y}) scale(${o.sc ?? 1})`);
}
const pop = (t, t0, dur = 0.25) => back((t - t0) / dur);
const LT = require('./lighting');
const memoryFX = (k = 1, w = W, h = H) => `<rect width="${w}" height="${h}" fill="#c99c62" opacity="${(0.10 * k).toFixed(3)}" style="mix-blend-mode:multiply;pointer-events:none"/><rect width="${w}" height="${h}" fill="url(#memEdge)" opacity="${k}" style="pointer-events:none"/>`;
const darkFX = (k, w = W, h = H) => LT.darkFX(k, w, h, { uid: L.uid });
const tintFX = (color, k, w = W, h = H) => `<rect width="${w}" height="${h}" fill="${color}" opacity="${k}" style="mix-blend-mode:multiply"/>`;
const gradeFX = (preset, w = W, h = H) => LT.gradeFX(preset, w, h, { uid: L.uid });
function silhouette(inner, rim = true) { return (rim ? g(inner, 'translate(-4 -2)', { filter: 'url(#rim)' }) : '') + g(inner, null, { filter: 'url(#sil)' }); }
/** split-screen panel: draw a full scene, camera cm, into a sub-rectangle */
const panel = (inner, cm, x0, pw = 960, y0 = 0, ph = 1080) => `<defs><clipPath id="pc${x0}_${y0}"><rect x="${x0}" y="${y0}" width="${pw}" height="${ph}"/></clipPath></defs>` + g(g(inner, `translate(${x0 + pw / 2} ${y0 + ph / 2}) scale(${cm.z}) translate(${-cm.x} ${-cm.y})`), null, { clip: `url(#pc${x0}_${y0})` });
const card = (t, title, sub, outW = W, outH = H) => S.titleCard(t, title, sub, outW, outH);

const DEFS = `<defs>
<radialGradient id="glow"><stop offset="0" stop-color="#ffd98a" stop-opacity=".75"/><stop offset=".45" stop-color="#ffbf5a" stop-opacity=".25"/><stop offset="1" stop-color="#ffbf5a" stop-opacity="0"/></radialGradient>
<radialGradient id="lampWarm"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".42"/><stop offset=".55" stop-color="#ff9e3d" stop-opacity=".12"/><stop offset="1" stop-color="#ff9e3d" stop-opacity="0"/></radialGradient>
<radialGradient id="screenGlow"><stop offset="0" stop-color="#7fe0ff" stop-opacity=".38"/><stop offset=".55" stop-color="#7fe0ff" stop-opacity=".10"/><stop offset="1" stop-color="#7fe0ff" stop-opacity="0"/></radialGradient>
<radialGradient id="insGlow"><stop offset="0" stop-color="#8a6a4e" stop-opacity=".48"/><stop offset=".7" stop-color="#8a6a4e" stop-opacity=".20"/><stop offset="1" stop-color="#8a6a4e" stop-opacity="0"/></radialGradient>
<radialGradient id="sun"><stop offset="0" stop-color="#fffbe6" stop-opacity="1"/><stop offset=".2" stop-color="#fff1c2" stop-opacity=".8"/><stop offset="1" stop-color="#fff1c2" stop-opacity="0"/></radialGradient>
<radialGradient id="vig" cx=".5" cy=".48" r=".78"><stop offset=".68" stop-color="#1a120a" stop-opacity="0"/><stop offset="1" stop-color="#1a120a" stop-opacity=".22"/></radialGradient>
<radialGradient id="memEdge" cx=".5" cy=".48" r=".80"><stop offset=".74" stop-color="#22160d" stop-opacity="0"/><stop offset="1" stop-color="#22160d" stop-opacity=".24"/></radialGradient>
<radialGradient id="cardGlow" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#5a4030"/><stop offset="1" stop-color="#1a110b"/></radialGradient>
<filter id="sil"><feFlood flood-color="#06070b"/><feComposite in2="SourceAlpha" operator="in"/></filter>
<filter id="rim"><feFlood flood-color="#ffcf8a" flood-opacity=".8"/><feComposite in2="SourceAlpha" operator="in"/><feGaussianBlur stdDeviation="1.2"/></filter>
<filter id="dof1"><feGaussianBlur stdDeviation="0.8"/></filter>
<filter id="dof2"><feGaussianBlur stdDeviation="1.4"/></filter>
<filter id="fgSoft"><feGaussianBlur stdDeviation="0.7"/></filter>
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
    if (tin.type === 'zoom' || tin.type === 'match') s = g(drawShot(P, i - 1, T), `translate(${OW / 2} ${OH / 2}) scale(${(1 + 0.3 * u).toFixed(3)}) translate(${-OW / 2} ${-OH / 2})`) + g(s, `translate(${OW / 2} ${OH / 2}) scale(${(1.3 - 0.3 * u).toFixed(3)}) translate(${-OW / 2} ${-OH / 2})`, { op: u });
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

module.exports = { DEFS, project, parseSrt, L, S, K, C, g, rect, text, line, path: P_, ell, circ, character, clamp, sm, eio, eout, ein, lin, back, cubicBezier, easeBy, kf, cam, bub, pop, wrap, visualLen, subtitleBox,
  memoryFX, darkFX, tintFX, gradeFX, silhouette, panel, card, validate, W, H };
