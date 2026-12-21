'use strict';
// =====================================================================================
//  SCREEN-SPACE THUMBNAIL SCORER
//  Picks the strongest dramatic frame for a video thumbnail by combining:
//   · Emotion intensity (shocked / possessed / scared / crying / angry / surprised…)
//   · Dramatic lighting & contrast (night + lamp rim, golden hour, dusk vs flat/dark)
//   · Clear subject framing (screen-space coverage, center/rule-of-thirds clearance, zoom)
//   · Dramatic action bonus (snatch / slap / hug / grab_shoulder / fall / faint)
//   · Clarity penalties (black cards, empty frames, heavy shake blur, closed eyes, transitions)
// =====================================================================================
const LT = require('./lighting');

const EMO_SCORE = {
  shocked: 40, possessed: 38, scared: 36, crying: 35, angry: 34, surprised: 33,
  excited: 28, determined: 26, laughing: 25, worried: 24, sad: 22, happy: 20,
  love: 20, annoyed: 18, confused: 16, smug: 16, relieved: 14, shy: 12,
  sick: 10, talking: 8, neutral: 4, sleepy: 2,
};

const DRAMA_ACTS = new Set(['snatch', 'slap', 'shove', 'fight', 'grab_shoulder', 'hug', 'fall', 'faint', 'console', 'give']);

const SHOT_SCORE = {
  extreme: 22, close: 26, ots: 22, medium: 22, two: 18, full: 12, wide: 6, insert: 2,
};

/** Compute light contrast score for a beat based on time of day, weather, and nearby lamps. */
function contrastScore(b, actors) {
  const time = b.sc?.time ?? b.kit?.spec?.time ?? 'day';
  const weather = b.sc?.weather ?? b.kit?.spec?.weather;
  const lamps = b.kit?.lamps ?? [];
  const nearLamp = actors.length && lamps.length
    ? actors.some(a => lamps.some(l => Math.abs(l.x - a.worldX) < (l.r ?? 400) * 1.1 && (l.op ?? 0) > 0.18))
    : lamps.some(l => (l.op ?? 0) > 0.25);

  let s = 0;
  let tag = time;
  if (time === 'night') {
    if (nearLamp) { s = 22; tag = 'lamp_rim'; }
    else { s = 12; tag = 'moon_rim'; } // crisp moonlight rim still contrasts nicely, lower than lamp
  } else if (time === 'golden') { s = 19; tag = 'golden_rim'; }
  else if (time === 'dusk') { s = 16; tag = 'dusk_rim'; }
  else if (time === 'morning') { s = 12; }
  else { s = 10; }

  if (weather === 'rain' || weather === 'storm') s = Math.min(22, s + 3);
  if (weather === 'fog') s = Math.max(0, s - 6);
  if (b.sc?.memory) s = Math.max(0, s - 4);
  // Check lighting.js TIMES sanity
  if (!LT.TIMES[time] && time !== 'dawn' && time !== 'evening' && time !== 'afternoon') s = Math.max(s, 8);
  return { score: s, tag };
}

/** Find the best emotion label & score active on a beat. */
function emotionScore(b) {
  let best = EMO_SCORE[b.emotion] ?? 0;
  let label = b.emotion ?? 'neutral';
  for (const v of Object.values(b.face ?? {})) {
    const e = String(v).split('>').pop();
    const sc = EMO_SCORE[e] ?? 0;
    if (sc > best) { best = sc; label = e; }
  }
  return { score: best, label };
}

/** Score a single candidate timestamp inside beat `b`. */
function scoreCandidate(P, b, t) {
  const d = Math.max(0.1, b.T1 - b.T0);
  const lt = Math.max(0, Math.min(d - 0.05, t - b.T0));
  const [ow, oh] = P.outSize ?? [1920, 1080];
  const breakdown = { emotion: 0, contrast: 0, framing: 0, action: 0, penalty: 0 };
  const tags = [];

  // Hard reject cards / black frames
  if (b.insert?.type === 'card' || b.insert?.type === 'text' || b.insert?.type === 'letter') {
    return { t, beat: b, score: -100, breakdown: { ...breakdown, penalty: -100 }, tags: ['card'] };
  }
  if (b.insert) {
    return { t, beat: b, score: 12, breakdown: { ...breakdown, framing: 12 }, tags: ['insert'] };
  }

  // Emotion
  const emo = emotionScore(b);
  breakdown.emotion = emo.score;
  if (emo.score >= 20) tags.push(emo.label);

  // Screen-space actor visibility & framing (check vertical body bbox [headY..footY] so close-ups with off-screen feet still count!)
  const rawActors = typeof P.actorPosAt === 'function' ? P.actorPosAt(t) : [];
  const inFrame = rawActors.filter(a => {
    const h = a.h ?? 240;
    const topY = a.sy - h * 0.92;
    return a.sx > ow * 0.04 && a.sx < ow * 0.96 && a.sy > oh * 0.08 && topY < oh * 0.92;
  });
  const st = typeof P.stateAt === 'function' ? P.stateAt(b, lt) : {};

  // Dramatic lighting & contrast
  const ct = contrastScore(b, inFrame);
  breakdown.contrast = ct.score;
  if (ct.score >= 16) tags.push(ct.tag);

  // Subject framing score
  if (!inFrame.length) {
    breakdown.penalty -= 32; // empty frame penalty
    tags.push('empty');
  } else {
    const activeSub = b.subCuts?.find(q => lt >= q.t0 && lt < q.t1) ?? null;
    const effShot = activeSub?.shot ?? b.shot ?? 'full';
    let fScore = SHOT_SCORE[effShot] ?? 10;
    if (activeSub?.punchZoom >= 1.35 || b.punchZoom >= 1.35) fScore = Math.max(fScore, 24);
    // Size bonus: clearly visible subject (close-up face shots have body height > 1.0x frame height)
    const maxH = Math.max(...inFrame.map(a => (a.h ?? 0) / oh));
    if (maxH >= 0.42) fScore += 6;
    else if (maxH < 0.25) fScore -= 8; // tiny distant dots
    // Rule-of-thirds / centered balance bonus
    const wellPlaced = inFrame.some(a => a.sx > ow * 0.18 && a.sx < ow * 0.82);
    if (wellPlaced) fScore += 4; else fScore -= 4;
    if (inFrame.length >= 2) { fScore += 5; tags.push('multi'); }
    if (activeSub?.shot || b.shot) tags.push(activeSub?.focus === 'hands_prop' ? 'punch_in' : effShot);
    breakdown.framing = fScore;
  }

  // Dramatic action bonus
  const acts = Object.values(b.tl ?? {}).flatMap(l => (l ?? []).filter(sg => sg.act && sg.t0 <= lt + 0.35 && sg.t1 >= lt - 0.35).map(sg => sg.act));
  const hotAct = acts.find(a => DRAMA_ACTS.has(a));
  if (hotAct) { breakdown.action = 10; tags.push(hotAct); }

  // Clarity penalties: heavy shake blur, sleeping closed eyes, very edge of transition/fade
  if (b.shake && lt < 0.45) { breakdown.penalty -= 18; tags.push('blur_shake'); }
  if (b.estMode === 'wide_establish' || b.estMode === 'reverse_wide') breakdown.penalty -= 5;
  if (lt < 0.22 || d - lt < 0.22) { breakdown.penalty -= 12; tags.push('edge_cut'); }
  const allSleeping = inFrame.length > 0 && inFrame.every(a => st[a.id]?.sleep);
  if (allSleeping) { breakdown.penalty -= 16; tags.push('sleeping'); }
  // Slight bonus if all visible faces are awake & turned near camera (not back-only)
  const allBack = inFrame.length > 0 && inFrame.every(a => st[a.id]?.view === 'back');
  if (allBack) { breakdown.penalty -= 14; tags.push('back_only'); }

  const score = breakdown.emotion + breakdown.contrast + breakdown.framing + breakdown.action + breakdown.penalty;
  return { t: +t.toFixed(2), beat: b, score, breakdown, tags: [...new Set(tags)] };
}

/** Pick the highest-scoring thumbnail frame across the entire built film `P`. */
function pickBestThumb(P) {
  const beats = P?.beats ?? [];
  if (!beats.length) return { t: 0, beat: null, score: 0, breakdown: {}, tags: ['fallback'] };

  let best = null;
  for (const b of beats) {
    const d = Math.max(0.1, b.T1 - b.T0);
    // Sample 2 settled timestamps inside the beat (skipping transition edges)
    const fracs = b.subCuts?.length ? [0.28, 0.72] : d >= 2.2 ? [0.42, 0.68] : [0.55];
    for (const f of fracs) {
      const cand = scoreCandidate(P, b, b.T0 + d * f);
      if (!best || cand.score > best.score) best = cand;
    }
  }
  return best ?? { t: beats[0].T0, beat: beats[0], score: 0, breakdown: {}, tags: ['fallback'] };
}

module.exports = { EMO_SCORE, SHOT_SCORE, scoreCandidate, pickBestThumb };
