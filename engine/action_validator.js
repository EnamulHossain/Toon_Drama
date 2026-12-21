// =====================================================================================
//  VOICE-AWARE ACTION VALIDATOR
//  Reads spoken Bangla lines (or `say` text) of every beat and checks that:
//   1. Key physical actions described by the voice actually appear in `do` (ignoring
//      negations, prohibitions, and hypotheticals like "কখনো কোদাল চালাবি না").
//   2. Multi-action lines (e.g. snatch + descend in one beat) get a clear sub-beat hint.
//   3. The beat duration gives enough time for scheduled actions to play naturally.
// =====================================================================================

// Unicode-safe Bangla word/clause boundary helpers (JS \b only understands ASCII).
const BN_NEG_RE = /(?:^|[\s,।!?—–\-])(না|নয়|নয়|নি|পারেনি|পারিনি|যাবে\s*না|হবে\s*না|দিবি\s*না|করিস\s*না|চালাবি\s*না|মারবে\s*না|মারবেন\s*না|যাইতে\s*দিত\s*না|দিত\s*না|মনে\s*হইলো|মনে\s*হলো|যদি|হয়তো|হয়তো)(?:$|[\s,।!?—–\-])/;
const BN_PAST_QUOTE_RE = /(?:^|[\s,।!?—–\-])(বলল|বললেন|কথাগুলো|ভেবেছিল|বলেছে|বলেছিল|শুনলাম|শুনে)(?:$|[\s,।!?—–\-])/;

/** Rules mapping unambiguous Bangla physical-action phrases to valid engine verbs. */
const RULES = [
  { id: 'snatch',        label: 'snatching (কেড়ে/ছিনিয়ে নেওয়া)',       pattern: /কেড়ে\s*ন|কেড়ে\s*ন|ছিনিয়ে\s*ন|ছিনিয়ে\s*ন|হাত\s*থেকে\s*(?:কেড়ে|কেড়ে|ছিনিয়ে|ছিনিয়ে)/, accept: ['snatch'], minDur: 1.4, suggest: 'snatch:actor>other:prop' },
  { id: 'descend_pit',   label: 'descending into pit/down (গর্তে/নিচে নামা)', pattern: /গর্তে\s*(?:নাম|নেমে)|নিচে\s*(?:নাম|নেমে)/, accept: ['descend', 'climb', 'jump'], minDur: 1.2, suggest: 'descend:actor:pit' },
  { id: 'climb_out',     label: 'climbing out (গর্ত থেকে উঠে আসা)',   pattern: /গর্ত\s*থেকে\s*(?:উঠ|উঠে|বের)|উপরে\s*উঠে\s*আস/, accept: ['climb_out', 'ascend', 'climb'], minDur: 1.3, suggest: 'climb_out:actor' },
  { id: 'step_up',       label: 'climbing up / stairs (সিঁড়ি/উপরে ওঠা)', pattern: /সিঁড়ি\s*(?:বেয়ে|দিয়ে|দিয়ে)|সিঁড়ি\s*(?:বেয়ে|দিয়ে)|ছাদে\s*উঠ|বারান্দায়\s*উঠ|বারান্দায়\s*উঠ/, accept: ['step_up', 'ascend', 'climb'], minDur: 0.9, suggest: 'step_up:actor' },
  { id: 'dig',           label: 'digging (মাটি/মেঝে খোঁড়া)',          pattern: /মাটি\s*(?:খোঁড়|খোঁড়|খুঁড়|খুঁড়|কাট)|মেঝে\s*(?:খোঁড়|খোঁড়|খুঁড়|খুঁড়)|কোদাল\s*(?:চালা|মার|কোপ)|নখে?\s*(?:দিয়ে|দিয়ে)?\s*মাটি/, accept: ['dig', 'kneel_dig'], minDur: 1.2, suggest: 'dig:actor:spade (or kneel_dig:actor)' },
  { id: 'faint',         label: 'fainting (অজ্ঞান হয়ে যাওয়া)',         pattern: /অজ্ঞান|মূর্ছা|জ্ঞান\s*হার/, accept: ['faint', 'fall'], minDur: 1.75, suggest: 'faint:actor' },
  { id: 'fall',          label: 'falling down (পড়ে যাওয়া)',            pattern: /পড়ে\s*(?:গেল|গেলেন|যায়|যায়|যান)|পড়ে\s*(?:গেল|গেলেন|যায়|যায়|যান)|লুটিয়ে|লুটিয়ে/, accept: ['fall', 'faint'], minDur: 1.15, suggest: 'fall:actor' },
  { id: 'lie_down',      label: 'lying down (শুয়ে পড়া)',               pattern: /শুয়ে\s*(?:পড়|পড়|আছে|আছেন)|শুয়ে\s*(?:পড়|আছে|আছেন)|ঘুমিয়ে\s*(?:পড়|পড়)|ঘুমিয়ে\s*(?:পড়)/, accept: ['lie_down', 'lie', 'sleep'], minDur: 1.0, suggest: 'lie_down:actor' },
  { id: 'run',           label: 'running / fleeing (দৌড়ে যাওয়া)',      pattern: /দৌড়ে|দৌড়ে|দৌড়\s*দিল|দৌড়\s*দিল|ছুটে\s*(?:গেল|গেলেন|গিয়ে|গিয়ে|এল|এলেন|এসে)|পালিয়ে|পালিয়ে/, accept: ['run', 'run_left', 'run_right', 'chase', 'zip_out'], minDur: 1.0, suggest: 'run:actor>to' },
  { id: 'stagger',       label: 'staggering / limping (খুঁড়িয়ে/টলতে হাঁটা)', pattern: /খুঁড়িয়ে|খুঁড়িয়ে|টলতে\s*টলতে|ল্যাংচা/, accept: ['stagger'], minDur: 1.4, suggest: 'stagger:actor>to' },
  { id: 'lean',          label: 'leaning on pillar/wall (খুঁটি/দেয়ালে হেলান)', pattern: /খুঁটি\s*ধরে|দেয়ালে\s*হেলান|দেয়ালে\s*হেলান|হেলান\s*(?:দিয়ে|দিয়ে)/, accept: ['lean'], minDur: 1.0, suggest: 'lean:actor:left' },
  { id: 'peek',          label: 'peeking (উঁকি দেওয়া)',                pattern: /উঁকি\s*(?:দিল|দিয়ে|দিয়ে|মারে|মেরে)/, accept: ['peek'], minDur: 1.0, suggest: 'peek:actor:right' },
  { id: 'hold_railing',  label: 'holding railing/ledge (রেলিং/কার্নিশ ধরা)', pattern: /রেলিং\s*(?:ধর|ধরে|চেপে)|গ্রিল\s*(?:ধর|ধরে)|কার্নিশ\s*(?:ধর|ধরে)|জানালার\s*(?:গ্রিল|রেলিং|শিক)\s*(?:ধর|ধরে)/, accept: ['hold_railing'], minDur: 1.0, suggest: 'hold_railing:actor' },
  { id: 'grab_shoulder', label: 'grabbing/shaking shoulder (কাঁধ ধরা)', pattern: /কাঁধ\s*(?:ধর|চেপে|ঝাঁক)|কাঁধে\s*হাত/, accept: ['grab_shoulder', 'console'], minDur: 1.5, suggest: 'grab_shoulder:actor>other:shake' },
  { id: 'hug',           label: 'hugging (জড়িয়ে ধরা)',                 pattern: /জড়িয়ে\s*ধর|জড়িয়ে\s*ধর|আলিঙ্গন/, accept: ['hug'], minDur: 1.6, suggest: 'hug:a,b' },
  { id: 'slap',          label: 'slapping (চড় মারা)',                  pattern: /চড়\s*(?:মার|বস|দিল)|চড়\s*(?:মার|বস|দিল)/, accept: ['slap'], minDur: 1.0, suggest: 'slap:actor:other' },
  { id: 'shove',         label: 'shoving (ধাক্কা দেওয়া)',              pattern: /ধাক্কা\s*(?:দিল|মেরে|মারে|দিয়ে|দিয়ে)/, accept: ['shove'], minDur: 1.0, suggest: 'shove:actor:other' },
  { id: 'open_door',     label: 'opening door (দরজা খোলা)',            pattern: /দরজা\s*(?:খুল|খোলে|ঠেলে\s*খুল)/, accept: ['open_door', 'enter'], minDur: 1.0, suggest: 'open_door:actor' },
  { id: 'cry',           label: 'crying (কাঁদা)',                      pattern: /কাঁদতে\s*কাঁদতে|কেঁদে\s*(?:ফেল|উঠ)|অঝোরে\s*কাঁদ/, accept: ['cry', 'crying', 'wipe'], minDur: 0.8, suggest: 'cry:actor' },
  { id: 'drop',          label: 'dropping object (ফেলে দেওয়া)',        pattern: /(?:কোদাল|শাবল|লাঠি|গ্লাস|হাত\s*থেকে)\s*(?:ফেলে|পড়ে\s*গেল|পড়ে\s*গেল)/, accept: ['drop', 'put', 'fall', 'faint', 'backstep'], minDur: 0.6, suggest: 'drop:actor' },
];

/** Extracts the verb token from each entry in a beat's `do` list. */
function verbsOfBeat(b) {
  const verbs = new Set();
  for (const raw of [].concat(b.do ?? [])) {
    const v = String(raw).split(':')[0].trim();
    if (v) verbs.add(v);
  }
  return verbs;
}

/** Extracts the spoken text belonging to a beat (handles both voice-over and text-driven beats). */
function textOfBeat(b, P) {
  if (b.say) return String(b.say);
  if (Array.isArray(b.sent) && P.SENTS?.length) {
    const [a, z] = b.sent;
    return P.SENTS.slice(a, z + 1).filter(s => s && !s.tag).map(s => s.t).join(' ');
  }
  return '';
}

/** Detects whether a matched phrase is negated, prohibited, or purely hypothetical/quoted in its local clause. */
function isNegated(txt, idx, len) {
  const before = txt.slice(Math.max(0, idx - 22), idx);
  const after = txt.slice(idx + len, Math.min(txt.length, idx + len + 26));
  if (BN_NEG_RE.test(after) || /(?:^|[\s,।!?])(?:কখনো|না|নয়|নয়|যদি|হয়তো|হয়তো)(?:$|[\s,।!?])/.test(before)) return true;
  if (BN_PAST_QUOTE_RE.test(before) && idx > 0) return false;
  return false;
}

/** Returns all non-negated action rules matched in `txt`. */
function detectActions(txt) {
  if (!txt) return [];
  const hits = [];
  for (const rule of RULES) {
    const m = rule.pattern.exec(txt);
    if (!m) continue;
    if (isNegated(txt, m.index, m[0].length)) continue;
    hits.push({ rule, match: m[0], index: m.index });
  }
  return hits;
}

/**
 * Validates every beat of built play `P` against its spoken Bangla actions and duration budget.
 * Emits findings via `{ W, H }` callbacks (never crashes).
 */
function validateActions(P, SP, { W = () => {}, H = () => {} } = {}) {
  if (!P?.beats?.length || SP?.validateActions === false) return { missing: 0, rushed: 0, multi: 0 };
  let missing = 0, rushed = 0, multi = 0;

  for (const b of P.beats) {
    if (b.insert || Array.isArray(b.split)) continue;
    const where = `scene ${b.si} beat ${b.bi}`;
    const dur = Math.max(0, (b.T1 ?? 0) - (b.T0 ?? 0));
    const txt = textOfBeat(b, P);
    const verbs = verbsOfBeat(b);
    const hits = detectActions(txt);

    // 1. Check whether spoken actions are represented in `do`
    const hasCast = Object.values(b.s0 ?? {}).some(s => s?.vis) || Object.values(b.s1 ?? {}).some(s => s?.vis);
    if (hasCast && hits.length) {
      let minNeed = 0;
      for (const h of hits) {
        minNeed += h.rule.minDur;
        const ok = h.rule.accept.some(v => verbs.has(v));
        if (!ok) {
          // Special case: avoid noisy warning if the beat explicitly declares an establishing empty/wide mood shot? No, hasCast is true.
          W(`${where}: line says "${h.match.trim()}" (${h.rule.label}) but "do" has no matching action (add e.g. "${h.rule.suggest}")`);
          missing++;
        }
      }
      // 2. Multi-action beat split hint (skip if play.js already auto-split the beat into distinct camera cuts)
      if (hits.length >= 2 && !(b.subCuts?.length >= 2)) {
        const names = hits.map(h => h.rule.id).join(' + ');
        H(`${where} describes ${hits.length} distinct actions (${names}): consider splitting into sub-beats so each reads clearly`);
        multi++;
      }
      // 3. Time feasibility check for combined spoken actions
      if (dur > 0 && minNeed > dur * 1.15) {
        W(`${where}: spoken actions (${hits.map(h => h.rule.id).join(', ')}) need ~${minNeed.toFixed(1)} s to read naturally, but beat lasts ${dur.toFixed(1)} s`);
        rushed++;
      }
    }

    // 4. Compiled timeline sanity: flag if any character's scheduled body actions barely fit
    if (dur > 0 && b.tl) {
      let maxEnd = 0;
      for (const segs of Object.values(b.tl)) {
        for (const sg of segs ?? []) {
          if (sg.kind === 'set') continue;
          const d0 = sg.d ?? ((sg.t1 ?? 0) - (sg.t0 ?? 0));
          if (sg.t1 > maxEnd) maxEnd = sg.t1;
          if (d0 > 0 && (sg.t1 - sg.t0) < d0 * 0.55) {
            W(`${where}: action "${sg.act ?? sg.kind}" was sped up to ${(sg.t1 - sg.t0).toFixed(2)} s (needs ~${d0.toFixed(2)} s)`);
            rushed++;
          }
        }
      }
    }
  }
  return { missing, rushed, multi };
}

module.exports = { RULES, detectActions, isNegated, validateActions };
