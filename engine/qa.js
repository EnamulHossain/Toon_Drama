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

  // 4. panning / zoom exposes blank edge outside background bounds
  const outW = P.OUT_W ?? 1920, outH = P.OUT_H ?? 1080;
  for (const b of B) {
    if (b.shot === 'insert') continue;
    const bgW = b.kit?.bw ?? 1920, bgH = b.kit?.bh ?? 1080;
    const cams = [['start', b.camStart], ['end', b.camEnd]].filter(([, c]) => c && c.z > 0);
    for (const [phase, c] of cams) {
      const hw = (outW / 2) / c.z, hh = (outH / 2) / c.z;
      const edges = [];
      if (c.x - hw < -2) edges.push('left');
      if (c.x + hw > bgW + 2) edges.push('right');
      // In 9:16 vertical mode, play.js fills top/bottom extension bands for 16:9 locations
      if (outH <= outW) {
        if (c.y - hh < -2) edges.push('top');
        if (c.y + hh > bgH + 2) edges.push('bottom');
      }
      if (edges.length) {
        out.push(`${where(b)}: camera ${phase} exposes blank background edge (${edges.join('/')}). Zoom in slightly, clamp camera, or use a wider location`);
        break;
      }
    }
  }

  // 5. focused / speaking character cut off at screen edge or head clipped
  for (const b of B) {
    if (b.shot === 'insert' || !b.camStart) continue;
    const s = st(b, (b.T1 - b.T0) * 0.5); if (!s) continue;
    const c = b.camEnd ? { x: (b.camStart.x + b.camEnd.x) / 2, y: (b.camStart.y + b.camEnd.y) / 2, z: (b.camStart.z + b.camEnd.z) / 2 } : b.camStart;
    if (!(c?.z > 0)) continue;
    const k = b.kit?.sc ?? 1, floor = b.kit?.floor ?? 965;
    const targets = new Set([].concat(b.on ?? [], b.speaker ? [b.speaker] : []));
    for (const id of targets) {
      const p = s[id];
      if (!p || !p.vis || p.dist > 0) continue;
      const zs = p.zScale ?? 1;
      const sx = outW / 2 + (p.x - c.x) * c.z;
      const headY = floor - 195 * k * zs;
      const syHead = outH / 2 + (headY - c.y) * c.z;
      if (sx < 40 || sx > outW - 40) {
        out.push(`${where(b)}: "${id}" is cut off at the ${sx < 40 ? 'left' : 'right'} edge of the frame. Widen shot or shift position/camera`);
      } else if (b.shot !== 'extreme' && syHead < 24) {
        out.push(`${where(b)}: "${id}"'s head is cut off at the top edge of the frame. Widen shot or lower camera`);
      }
    }
  }

  // 6. speech bubble clamped too low and overlapping a visible character's face (skip when bubbles are disabled)
  const bubblesOn = P.story?.raw?.bubbles !== false && P.opts?.bubbles !== false;
  if (bubblesOn) for (const b of B) {
    if (!b.speaker || b.shot === 'insert' || !b.camStart) continue;
    const hasDialogue = !!(b.say || b.text || b.lines) && b.vo !== true && b.sub !== true && b.bubble !== false;
    if (!hasDialogue) continue;
    const s = st(b, (b.T1 - b.T0) * 0.5); if (!s || !s[b.speaker]?.vis) continue;
    const c = b.camStart;
    if (!(c?.z > 0)) continue;
    const k = b.kit?.sc ?? 1, floor = b.kit?.floor ?? 965;
    const sp = s[b.speaker], spZs = sp.zScale ?? 1;
    const bx = Math.max(210, Math.min(outW - 210, outW / 2 + (sp.x - c.x) * c.z));
    const headTopY = outH / 2 + ((floor - 220 * k * spZs) - c.y) * c.z;
    const bh = 90, bw = 360;
    // Bubble sits above speaker head, but is clamped inside the top margin (~26px)
    const bTop = Math.max(26, headTopY - bh - 26);
    const bBot = bTop + bh;
    const bLeft = bx - bw / 2, bRight = bx + bw / 2;
    for (const id of Object.keys(s)) {
      const o = s[id];
      if (!o || !o.vis || o.dist > 0) continue;
      const fx = outW / 2 + (o.x - c.x) * c.z;
      const fy = outH / 2 + ((floor - 185 * k * (o.zScale ?? 1)) - c.y) * c.z;
      const fr = 40 * k * (o.zScale ?? 1) * c.z;
      const overlapX = fx + fr > bLeft && fx - fr < bRight;
      const overlapY = fy + fr > bTop && fy - fr < bBot;
      if (overlapX && overlapY) {
        out.push(`${where(b)}: speech bubble for "${b.speaker}" may cover "${id}"'s face. Widen shot, add headroom, or move speaker`);
        break;
      }
    }
  }
  return out;
}
module.exports = { qa };
