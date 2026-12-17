'use strict';
// Automatic QA of a built film (no rendering): things a viewer notices but a screenplay check does not.
//   - the same shot again and again
//   - two people swapping sides between cuts (the 180-degree rule)
//   - a speaker whose face is covered by somebody standing in front of them
// qa(P) -> [warning text]
const TIGHT = ['close', 'extreme', 'medium'];

function qa(P) {
  const out = [], B = P.beats, st = (b, t) => { try { return P.stateAt(b, t); } catch { return null; } };
  const where = (b) => `scene ${b.si} beat ${b.bi}`;
  const who = (b) => [].concat(b.on ?? b.speaker ?? []).join('+');

  // 1. the same shot repeated
  let run = 0, prevKey = null, start = null;
  const flush = (b) => { const lim = TIGHT.includes(start?.shot) ? 6 : 9; if (run >= lim) out.push(`${where(start)} to ${where(b)}: ${run} cuts in a row show the same "${start.shot}" shot of ${who(start)}. Vary it (a different size, a reaction shot, an insert)`); };
  B.forEach((b, i) => {
    const key = b.shot === 'insert' ? null : `${b.si}|${b.shot}|${who(b)}`;
    if (key && key === prevKey) run++; else { if (start && run) flush(B[i - 1]); run = key ? 1 : 0; start = key ? b : null; }
    prevKey = key;
  });
  if (start && run) flush(B[B.length - 1]);

  // 2. the 180-degree rule: the same two people swap sides across a cut
  for (let i = 1; i < B.length; i++) {
    const a = B[i - 1], b = B[i];
    if (a.si !== b.si || !b.cut || a.shot === 'insert' || b.shot === 'insert') continue;
    const sa = st(a, (a.T1 - a.T0) * 0.9), sb = st(b, 0.05); if (!sa || !sb) continue;
    const ids = Object.keys(sb).filter(id => sa[id]?.vis && sb[id]?.vis && !(sb[id].dist > 0));
    for (let p = 0; p < ids.length; p++) for (let q = p + 1; q < ids.length; q++) {
      const x = ids[p], y = ids[q];
      const d0 = sa[x].x - sa[y].x, d1 = sb[x].x - sb[y].x;
      if (d0 * d1 < 0 && Math.min(Math.abs(d0), Math.abs(d1)) > 60 && [a.speaker, b.speaker].some(s => s === x || s === y) && !(a.tl && [x, y].some(id => (a.tl[id] ?? []).some(sg => sg.kind === 'move'))))
        out.push(`${where(a)} to ${where(b)}: ${x} and ${y} swap sides across the cut. The audience loses where they are (180-degree rule). Keep them on the same sides, or show the move`);
    }
  }

  // 3. the speaker's face is covered by someone in front
  for (const b of B) {
    if (!b.speaker || b.shot === 'ots' || b.shot === 'insert' || b.shot === 'wide') continue;
    const s = st(b, (b.T1 - b.T0) * 0.5); if (!s || !s[b.speaker]?.vis) continue;
    const me = s[b.speaker], k = b.kit?.sc ?? 1;
    for (const id of Object.keys(s)) {
      if (id === b.speaker || !s[id].vis || s[id].seg?.kind === 'move') continue;
      const o = s[id];
      if ((o.zScale ?? 1) > (me.zScale ?? 1) + 0.02 && Math.abs(o.x - me.x) < 62 * k * (o.zScale ?? 1)) out.push(`${where(b)}: "${b.speaker}" speaks but ${id} stands in front and covers the face. Move one of them`);
    }
  }
  return out;
}
module.exports = { qa };
