// =====================================================================================
//  VISEMES — Bangla text -> mouth shapes in time.
//   word text  ->  units [{v: viseme, w: weight}]  ->  spread over the real start/end of the word
//   shapes: line (lips closed: প ব ম) · fv (upper teeth on the lower lip: ফ ভ) · dent (tongue tip behind the teeth: ত থ দ ধ ন ল র)
//           mid (small opening: other consonants, অ) · open (আ) · u (small pucker: উ ূ) · o (rounded: ও ো) · wide (spread: ই এ and the hissing স শ চ জ)
//  The sound decides how far the mouth opens (energy 0..), the letters decide which shape it takes.
// =====================================================================================
const BILABIAL = new Set('পবম');                            // lips pressed together
const LABIODENTAL = new Set('ফভ');                          // upper teeth on the lower lip
const DENTAL = new Set('তথদধনলরড়ঢ়');                      // the tongue tip behind the teeth
const SPREAD = new Set('চছজঝশষসযয়য়ঞইঈএঐ');         // teeth showing, lips drawn back
const CONS = (c) => (c >= 'ক' && c <= 'হ') || c === 'ড়' || c === 'ঢ়' || c === 'য়' || c === 'ৎ';
const SIGN = { 'া': 'open', 'ি': 'wide', 'ী': 'wide', 'ু': 'u', 'ূ': 'u', 'ৃ': 'wide', 'ে': 'wide', 'ৈ': 'wide', 'ো': 'o', 'ৌ': 'o' };
const INDEP = { 'অ': 'mid', 'আ': 'open', 'ই': 'wide', 'ঈ': 'wide', 'উ': 'u', 'ঊ': 'u', 'ঋ': 'wide', 'এ': 'wide', 'ঐ': 'wide', 'ও': 'o', 'ঔ': 'o' };
const LATIN = { a: 'open', e: 'wide', i: 'wide', o: 'o', u: 'o', b: 'line', p: 'line', m: 'line', f: 'fv', v: 'fv', t: 'dent', d: 'dent', n: 'dent', l: 'dent', r: 'dent' };
const HASANTA = '্', NUKTA = '়';

/** the letters of one word as [{v, w}]: v = viseme, w = how long it takes compared with the others */
function unitsOf(word) {
  const ch = [...String(word).normalize('NFC')], u = [];
  const cv = (c) => BILABIAL.has(c) ? 'line' : LABIODENTAL.has(c) ? 'fv' : DENTAL.has(c) ? 'dent' : SPREAD.has(c) ? 'wide' : 'mid';
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i];
    if (CONS(c)) {
      if (ch[i - 1] === HASANTA && (c === 'ব' || c === 'ম')) {   // ব-ফলা and ম-ফলা are not pronounced as lips closing
        if (SIGN[ch[i + 1]]) { u.push({ v: SIGN[ch[i + 1]], w: 1 }); i++; }
        continue;
      }
      let j = i + 1; if (ch[j] === NUKTA) j++;
      const cluster = ch[j] === HASANTA;                       // conjunct: the consonants run together, no vowel between
      if (cluster && u.length && u[u.length - 1].c === c) continue;
      u.push({ v: cv(c), w: cluster ? 0.32 : 0.5, c });
      if (cluster) { i = j; continue; }
      if (SIGN[ch[j]]) { u.push({ v: SIGN[ch[j]], w: 1 }); i = j; continue; }
      i = j - 1;
      const last = !ch.slice(j).some((x) => CONS(x) || INDEP[x] || SIGN[x] || /[A-Za-z]/.test(x));
      if (!last) u.push({ v: 'mid', w: 0.7 });                 // the vowel that every consonant carries unless it ends the word
    } else if (INDEP[c]) u.push({ v: INDEP[c], w: 1 });
    else if (c === 'ং' || c === 'ঃ') u.push({ v: 'mid', w: 0.45 });
    else if (LATIN[c.toLowerCase()]) u.push({ v: LATIN[c.toLowerCase()], w: ['line', 'fv', 'dent'].includes(LATIN[c.toLowerCase()]) ? 0.5 : 0.9 });
    else if (/[A-Za-z]/.test(c)) u.push({ v: 'mid', w: 0.5 });
  }
  if (u.length) u[u.length - 1].w *= 1.35;                     // the last sound of a word is drawn out a little
  return u;
}

/** units placed on the time of the word; sounds shorter than min seconds are dropped when they are not needed to see */
function timeline(word, s, e, min = 0.04) {
  let u = unitsOf(word);
  if (!u.length) return [{ t0: s, t1: e, v: 'mid' }];
  const D = e - s;
  for (let k = 0; k < 6; k++) {                                 // fast speech: drop the quietest consonants first
    const tot = u.reduce((a, x) => a + x.w, 0), small = u.filter((x) => x.w / tot * D < min && x.v === 'mid' && x.c);
    if (!small.length || u.length <= 2) break;
    u.splice(u.indexOf(small[small.length - 1]), 1);
  }
  const tot = u.reduce((a, x) => a + x.w, 0), out = []; let t = s;
  for (const x of u) { const d = D * x.w / tot; const q = { t0: t, t1: t + d, v: x.v }; if (out.length && out[out.length - 1].v === q.v) out[out.length - 1].t1 = q.t1; else out.push(q); t += d; }
  return out;
}

const LEAD = 0.035;                                            // the lips move a moment before the sound
const BLEND = 0.055;                                           // seconds a shape takes to turn into the next
/** shape at audio time ta inside a word w {s,e,t}: { m, from, w } with w = 0..1 of the turn from `from` to `m` */
function shapeAt(w, ta, energy) {
  const tl = w._tl ?? (w._tl = timeline(w.t ?? '', w.s, w.e)), t = ta + LEAD;
  let i = 0; while (i + 1 < tl.length && t >= tl[i + 1].t0) i++;
  const cur = tl[Math.min(i, tl.length - 1)], prev = i > 0 ? tl[i - 1] : null;
  let m = cur.v, from = prev ? prev.v : null;
  const soft = (v, lvl) => lvl === 0 ? 'line' : (lvl === 1 && v === 'open') ? 'mid' : v;
  if (energy !== undefined) {                                   // the recording says how loud: silence closes the mouth, a quiet voice opens it less
    const lvl = energy < 0.14 ? 0 : energy < 0.36 ? 1 : 2;
    m = soft(m, lvl); if (from) from = soft(from, lvl);
  }
  const k = Math.min(1, Math.max(0, (t - cur.t0) / Math.min(BLEND, (cur.t1 - cur.t0) * 0.7 || BLEND)));
  return { m, from: from && from !== m && k < 1 ? from : null, w: k };
}

module.exports = { unitsOf, timeline, shapeAt };
