// =====================================================================================
//  VISUALPLAN — the user's visual.md (a timeline of what to SEE) -> a plan the engine can check.
//
//    node make.js --plan visual.md            reads visual.md + the voice files of its folder, writes
//                                              visual_plan.json (machine) and visual_plan.md (to read)
//    node make.js --review --play screenplay.json --out dir   stills of every beat + review.html + contact sheets
//    node make.js --approve --play screenplay.json --out dir  the USER's okay; a full render needs it (when screenplay has "plan")
//
//  What the engine does so the AI cannot get it wrong:
//   - times in visual.md -> the engine's own sentence numbers (never counted by hand),
//   - things (PC, RAM, GPU, phone, money ...) -> an `insert` prop, never a new character,
//   - people who are only MENTIONED in the words (বাপের আমলের PC) -> not shown,
//   - implausible pictures (the whole room goes dark when a PC stops) -> a warning and a better picture,
//   - a wish the engine cannot draw -> the nearest thing it can, said in the report,
//   - check.js compares the screenplay with the plan: lines covered, things shown, no thing turned into a character.
// =====================================================================================
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const BN = '০১২৩৪৫৬৭৮৯';
const ascii = (s) => String(s ?? '').replace(/[০-৯]/g, d => BN.indexOf(d));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const secOf = (s) => { const m = ascii(s).trim().match(/^(?:(\d+):)?(\d+)(?::(\d+))?(?:[.,](\d+))?$/); if (!m) return null; const parts = ascii(s).trim().split(':').map(Number); return parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts.length === 2 ? parts[0] * 60 + parts[1] : parts[0]; };

// ------------------------------------------------------------------ vocabulary ---
/** a thing in the words -> a prop of the engine (never a character). `when` picks a variant. */
const THINGS = [
  { re: /(পুরনো|পুরাতন|সেকেলে|বাপের\s*আমলের|old)[^।\n]{0,14}(পিসি|PC|কম্পিউটার|টাওয়ার)|(পিসি|PC|কম্পিউটার|টাওয়ার)[^।\n]{0,10}(পুরনো|পুরাতন|সেকেলে|old)/i, prop: 'pc_tower_old', name: 'পুরনো পিসি' },
  { re: /(ফিউচার|ভবিষ্যৎ|আধুনিক|নতুন|শক্তিশালী|RGB|পাওয়ারফুল|powerful|future)[^।\n]{0,14}(পিসি|PC|কম্পিউটার|জেনারেশন)|(পিসি|PC)[^।\n]{0,10}(RGB|আধুনিক|শক্তিশালী|powerful|future)/i, prop: 'futuristic_pc', name: 'আধুনিক পিসি' },
  { re: /র[্‍]?যাম|র‍্যাম|\bRAM\b/i, prop: 'ram_stick', name: 'র‍্যাম', opts: (t) => (/বিয়ে|বিবাহ|বর\b|বরের|টোপর|সাজ|wedding|groom/i.test(t) ? { wedding: true } : {}) },
  { re: /গ্রাফিক্স\s*কার্ড|জিপিইউ|\bGPU\b|graphics\s*card/i, prop: 'graphics_card', name: 'গ্রাফিক্স কার্ড' },
  { re: /মনিটর|পর্দা|স্ক্রিন|\bmonitor\b|\bscreen\b/i, prop: 'monitor', name: 'মনিটর', opts: (t) => (/কালো|ব্ল্যাক|বন্ধ|অফ|black|\boff\b|নিভ/i.test(t) ? { off: true } : {}) },
  { re: /স্মার্টফোন|মোবাইল|ফোন\b|smartphone|\bphone\b/i, prop: 'smartphone', name: 'ফোন' },
  { re: /ল্যাপটপ|laptop/i, prop: 'laptop', name: 'ল্যাপটপ' },
  { re: /ব্যাংক\s*ব্যালেন্স|টাকা|নোট|\bmoney\b|cash/i, prop: 'money', name: 'টাকা', insert: 'money' },
  { re: /চিঠি|রিকোয়েস্ট|আবেদন|letter|request/i, prop: 'letter', name: 'চিঠি', insert: 'letter' },
  { re: /ঘড়ি|clock|watch/i, prop: 'alarm_clock', name: 'ঘড়ি', insert: 'clock' },
  { re: /কেক|cake/i, prop: 'cake', name: 'কেক' }, { re: /ফুলদানি|ফুলের\s*তোড়া|\bফুল\b|flower/i, prop: 'flower', name: 'ফুল' },
  { re: /চা\b|চায়ের\s*কাপ|tea/i, prop: 'tea_cup', name: 'চা' }, { re: /ছাতা|umbrella/i, prop: 'umbrella', name: 'ছাতা' },
  { re: /চাবি|\bkeys?\b/i, prop: 'keys', name: 'চাবি' }, { re: /ওষুধ|medicine/i, prop: 'medicine_bottle', name: 'ওষুধ' },
  { re: /গিটার|guitar/i, prop: 'guitar', name: 'গিটার' }, { re: /উপহার|গিফট|gift/i, prop: 'gift_box', name: 'উপহার' },
  { re: /ট্রফি|trophy/i, prop: 'trophy', name: 'ট্রফি' }, { re: /রোবট|robot/i, prop: 'robot_hand', name: 'রোবট' },
  { re: /হলোগ্রাম|hologram/i, prop: 'hologram', name: 'হলোগ্রাম' }, { re: /বই\b|book/i, prop: 'book', name: 'বই' },
  { re: /হেডফোন|headphone/i, prop: 'headphones', name: 'হেডফোন' }, { re: /কিবোর্ড|কীবোর্ড|keyboard/i, prop: 'keyboard_mouse', name: 'কিবোর্ড' },
];
/** a word that names a person: shown only when the visual text says so */
const KIN = /বাপ(?:ের|কে|)|বাবা(?:র|কে|)|আব্বু|আব্বা|মা\b|আম্মু|দাদা|দাদী|নানা|নানী|বন্ধু(?:রা|দের|)|ভাই\b|বোন|স্ত্রী|বউ|বর\b|father|mother|dad\b|mom\b/g;
const KIN_NOT = (w) => new RegExp(`${w}[^।\\n]{0,16}(নয়|না\\s*দেখ|দেখাবে\\s*না|দেখানো\\s*হবে\\s*না|থাকবে\\s*না|লাগবে\\s*না|not\\s*shown)`);
/** pictures that do not feel real, with the better picture */
const REALISM = [
  { re: /(লাইট|আলো|বাতি)\s*(সব\s*)?(অফ|নিভ|বন্ধ)|ব্ল্যাক\s*আউট|blackout|ঘর\s*(পুরো\s*)?অন্ধকার|সব\s*অন্ধকার|অন্ধকার\s*হয়ে/i, why: 'পিসি বা মনিটর বন্ধ হলে ঘরের আলো নিভে যায় না; ঘর অন্ধকার করলে অবাস্তব লাগে', use: 'মনিটরের কালো পর্দার ক্লোজ-আপ (insert monitor, off)। ঘরের আলো যেমন ছিল তেমনই থাকে' },
  { re: /(পিসি|PC|কম্পিউটার)[^।\n]{0,12}(বন্ধ|অফ|নিভ)[^।\n]{0,10}(ঘর|রুম|সব)/i, why: 'পিসি বন্ধ মানে ঘর নয়, শুধু পর্দা কালো', use: 'মনিটর off ক্লোজ-আপ' },
  { re: /(মাথা|শরীর)[^।\n]{0,6}(ঘুরছে|ঘুরে\s*যায়)[^।\n]{0,20}(পর্দা|স্ক্রিন)/i, why: 'বাস্তব নয়', use: 'চোখ ডলা/মাথা ধরা (rub_eyes)' },
];
/** a wish the engine cannot draw -> the nearest thing it can */
const CANNOT = [
  { re: /উড়ে|উড়ছে|উড়তে|উড়াল|\bfly(ing)?\b/i, what: 'উড়ে যাওয়া', use: 'দ্রুত বেরিয়ে যাওয়া: `zip_out` (বা `run`) + speedlines' },
  { re: /সাঁতার|\bswim/i, what: 'সাঁতার', use: 'নদীর ঘাটে দাঁড়ানো/পাড়ে হাঁটা; ঝাঁপ হলে `jump`' },
  { re: /গাড়ি\s*চালা|ড্রাইভ|\bdrive\b|বাস\s*চালা/i, what: 'গাড়ি/বাস চালানো', use: '`ride` (রিকশা/সাইকেল/নৌকা) বা বাসের ভেতরের লোকেশন' },
  { re: /আগুন\s*(ধরে|লাগে|জ্ব)|বিস্ফোরণ|ব্লাস্ট|explo(de|sion)/i, what: 'আগুন/বিস্ফোরণ', use: 'কার্টুন `impact` + `cam_shake` + শব্দ; আগুনের ছবি নেই' },
  { re: /মহাকাশ|স্পেস|গ্যালাক্সি|space/i, what: 'মহাকাশ', use: 'ইনসার্ট `night_sky` বা `planet`' },
  { re: /বৃষ্টিতে\s*ভিজ/i, what: 'বৃষ্টিতে ভেজা', use: 'দৃশ্যে `weather: rain` + ছাতা ছাড়া হাঁটা' },
  { re: /রূপান্তর|বদলে\s*যায়\s*(একটি|অন্য)|morph/i, what: 'আকার বদলানো', use: 'দ্রুত কাট বা `dip`/`white` ট্রানজিশন' },
];
/** words -> an action of the `do` language (a hint for the AI, checked later by check.js) */
const ACTS = [
  [/বসে|বসল|বসছে|\bsits?\b/i, 'sit:{c}'], [/দাঁড়ায়|দাঁড়াল|উঠে\s*দাঁড়ায়|\bstands?\b/i, 'stand:{c}'], [/হেঁটে|হাঁটে|হাঁটছে|walks?/i, 'walk:{c}>…'],
  [/দৌড়|ছুটে|runs?/i, 'run:{c}>…'], [/হাত\s*তোল|হাত\s*উঁচু|raise/i, 'raise_hands:{c}'], [/হাত\s*নাড়|ইশারা|wave/i, 'wave:{c}'], [/আঙুল\s*দেখায়|ইঙ্গিত|points?/i, 'point:{c}>…'],
  [/কাঁধ\s*ঝাঁক|shrug/i, 'shrug:{c}'], [/দীর্ঘশ্বাস|নিঃশ্বাস\s*ফেল|sigh/i, 'sigh:{c}'], [/ভাবে|ভাবছে|চিন্তা\s*করে|think/i, 'think:{c}'], [/চমকে|চমকায়|startle/i, 'react:{c}:startle'],
  [/দোয়া|প্রার্থনা|হাত\s*জোড়|মোনাজাত|pray/i, 'pray:{c}'], [/জড়িয়ে|আলিঙ্গন|hug/i, 'hug:{c},…'], [/ফোনে\s*কথা|ফোন\s*করে|calls?/i, 'phone:{c}'], [/চা\s*খায়|চুমুক|sip/i, 'sip:{c}'],
  [/লিখে|লিখছে|writes?/i, 'write:{c}'], [/পড়ছে|পড়ে\s*(বই|চিঠি)|reads?/i, 'read:{c}'], [/মাথা\s*নাড়ে\s*(হ্যাঁ|সম্মতি)|nods?/i, 'nod:{c}'], [/মাথা\s*নাড়ে\s*(না|অস্বীকার)|shakes?\s*head/i, 'shake:{c}'],
  [/চোখ\s*ডলে|চোখ\s*কচলায়|rub/i, 'rub_eyes:{c}'], [/তালি|clap/i, 'clap:{c}'], [/লজ্জা\s*পায়|মাথা\s*নিচু|shame/i, 'shame:{c}'], [/হাসে|হাসছে|হেসে|laughs?/i, 'laughing:{c}'], [/কাঁদে|কাঁদছে|কান্না|cries|cry/i, 'cry:{c}'],
];
const EMOS = [
  [/কান্না|কাঁদ|ফুঁপিয়ে|কেঁদে|cry/i, 'crying', 'low'], [/দুঃখ|মন\s*খারাপ|বিষণ্ণ|হতাশ|কষ্ট|একা|sad/i, 'sad', 'low'], [/লজ্জা|শরম|shy|ashamed/i, 'shy', 'low'],
  [/রাগ|ক্ষিপ্ত|চিৎকার|ক্রোধ|angry/i, 'angry', 'lively'], [/ভয়|আতঙ্ক|কাঁপ|scared/i, 'scared', 'calm'], [/চিন্তিত|দুশ্চিন্তা|উদ্বিগ্ন|চিন্তা|worried/i, 'worried', 'calm'],
  [/অবাক|বিস্মিত|হতবাক|surpris|shock/i, 'surprised', 'lively'], [/উত্তেজ|উচ্ছ্বসিত|excited/i, 'excited', 'lively'], [/হাসি|খুশি|আনন্দ|মজা|happy|joy/i, 'happy', 'normal'],
  [/স্বপ্ন|ভালোবাসা|প্রেম|love/i, 'love', 'calm'], [/স্বস্তি|relie/i, 'relieved', 'calm'],
];
const SHOT_WORDS = [[/এক্সট্রিম|extreme/i, 'extreme'], [/ক্লোজ|close|কাছ\s*থেকে|ঢুকে/i, 'close'], [/ওয়াইড|wide|লং\s*শট|long\s*shot|পুরো\s*ঘর|পুরো\s*দৃশ্য/i, 'wide'], [/মিডিয়াম|medium|কোমর/i, 'medium'], [/টু[-\s]?শট|two[-\s]?shot|দুজন/i, 'two'], [/ওভার[-\s]?দ্য|OTS|over[-\s]?the/i, 'ots'], [/ফুল\s*শট|full\s*shot|পুরো\s*শরীর/i, 'full']];
const MOVE_WORDS = [[/জুম\s*ইন|ধীরে\s*ক্লোজ|এগিয়ে|push/i, 'push'], [/জুম\s*আউট|পিছিয়ে|pull/i, 'pull'], [/প্যান\s*(বাম|left)|বামে/i, 'cam_pan_left'], [/প্যান\s*(ডান|right)|ডানে/i, 'cam_pan_right'], [/ঝাঁকুনি|shake/i, 'cam_shake'], [/স্থির|still/i, 'still'], [/অনুসরণ|follow/i, 'follow']];
const TIME_WORDS = [[/ভোর|dawn/i, 'dawn'], [/সকাল|morning/i, 'morning'], [/দুপুর|noon/i, 'noon'], [/বিকেল|afternoon/i, 'afternoon'], [/সন্ধ্যা|dusk|evening/i, 'dusk'], [/রাত|night/i, 'night'], [/দিন|day/i, 'day']];

// ------------------------------------------------------------------ parse ---
function parse(md) {
  const rows = ascii(md).replace(/\r\n?/g, '\n').split('\n'), segs = []; let cur = null, title = null;
  const hasH2 = rows.some(l => /^#{2,6}\s/.test(l));
  for (const raw of rows) {
    const h = raw.match(/^(#{1,6})\s*(.*)$/);
    if (h && !(hasH2 && h[1].length === 1)) {
      let rest = h[2].trim(), t0 = null, t1 = null;
      const tm = rest.match(/^(\d+(?::\d+){0,2}(?:[.,]\d+)?)\s*(?:[-–—~]+|থেকে|to)\s*(\d+(?::\d+){0,2}(?:[.,]\d+)?)\s*/);
      if (tm) { t0 = secOf(tm[1].replace(',', '.')); t1 = secOf(tm[2].replace(',', '.')); rest = rest.slice(tm[0].length).trim(); }
      const bm = rest.match(/\[([^\]]*)\]/); const place = bm ? bm[1] : ''; rest = rest.replace(/\[[^\]]*\]/, '').trim();
      cur = { n: segs.length, t0, t1, place, title: rest, body: [], heading: raw.trim() }; segs.push(cur); continue;
    }
    if (h && hasH2 && h[1].length === 1) { title = h[2].trim(); continue; }
    if (cur) cur.body.push(raw); else if (raw.trim()) (parse.intro = parse.intro ?? []).push(raw);
  }
  for (const s of segs) {
    const f = { camera: '', lines: '', avoid: '', sound: '', mood: '', talk: '' }, desc = [];
    for (const l of s.body) {
      const m = l.match(/^\s*[-*]?\s*(ক্যামেরা|camera|লাইন|lines?|না\s*দেখাও|দেখাবে\s*না|avoid|শব্দ|সাউন্ড|sound|মুড|mood|কথা\s*বলার\s*ধরন|talk)\s*[:：]\s*(.*)$/i);
      if (m) { const k = m[1].toLowerCase(); (k.startsWith('ক্যামেরা') || k === 'camera') ? f.camera += ' ' + m[2] : /^lines?$|^লাইন$/.test(k) ? f.lines = m[2] : /avoid|দেখাও|দেখাবে/.test(k) ? f.avoid += ' ' + m[2] : /sound|শব্দ|সাউন্ড/.test(k) ? f.sound += ' ' + m[2] : /talk|কথা/.test(k) ? f.talk = m[2] : f.mood = m[2]; } else desc.push(l);
    }
    s.text = desc.join(' ').replace(/\s+/g, ' ').trim(); s.f = f; delete s.body;
  }
  return { segs, title, intro: (parse.intro ?? []).join('\n') };
}

// ------------------------------------------------------------------ voice ---
function loadVoice(dir) {
  const TR = require('./transcript'), start = require('./start');
  let json, srt, audio, from = '';
  const spFile = path.join(dir, 'screenplay.json');
  if (fs.existsSync(spFile)) { try { const v = JSON.parse(fs.readFileSync(spFile, 'utf8')).voice; if (v) { const r = (f) => f && path.resolve(dir, f); audio = r(v.audio); json = r(v.transcript); srt = r(v.srt); from = 'screenplay.json'; if (!json && srt) { json = srt; srt = undefined; } } } catch { /* the folder files are used */ } }
  if (!json) { const f = start.findFiles(dir); audio = f.voice; json = f.json ?? f.srt; srt = f.json ? f.srt : undefined; from = 'folder'; }
  if (!json) throw new Error(`no voice text found next to visual.md (a .srt or .json is needed): ${dir}`);
  const { SENTS, info } = TR.resolve({ transcript: json, srt, baseDir: dir });
  return { SENTS, info, audio, json, srt, from };
}

// ------------------------------------------------------------------ plan ---
function plan({ file, out }) {
  const md = fs.readFileSync(file, 'utf8'), dir = path.dirname(path.resolve(file));
  parse.intro = [];
  const { segs, title, intro } = parse(md);
  if (!segs.length) throw new Error('visual.md has no sections: start each part with a heading like  ## 0:12–0:20 [place, time]');
  const V = loadVoice(dir), SENTS = V.SENTS, spoken = SENTS.map((s, i) => ({ ...s, i })).filter(s => !s.tag && s.t);
  const total = SENTS.length ? SENTS[SENTS.length - 1].e : 0, notes = [];
  const mid = (s) => (s.s + s.e) / 2;
  const timed = segs.filter(s => s.t0 !== null).length;
  // ---- times -> sentence numbers
  segs.forEach((s) => {
    const ex = s.f.lines && ascii(s.f.lines).match(/(\d+)\s*[-–—]?\s*(\d+)?/);
    if (ex) s.lines = [+ex[1], +(ex[2] ?? ex[1])];
  });
  if (timed === 0) {
    notes.push('কোনো অংশে সময় নেই: বাক্যগুলো অংশের সংখ্যা ধরে সমান ভাগ করা হয়েছে। নির্ভুল মিলের জন্য `## 0:12–0:20` লিখুন');
    const per = spoken.length / segs.length; segs.forEach((s, k) => { if (!s.lines) { const a = Math.round(k * per), z = Math.max(a, Math.round((k + 1) * per) - 1); s.lines = [spoken[a]?.i, spoken[z]?.i]; s.auto = true; } });
  } else {
    segs.forEach((s) => { if (s.t0 === null && !s.lines) notes.push(`অংশ ${s.n + 1} ("${s.title || s.heading}") সময় নেই: কোনো লাইন পেল না। সময় বা \`লাইন: ৩-৫\` দিন`); });
    const T = segs.filter(s => s.t0 !== null).sort((a, b) => a.t0 - b.t0);
    for (let k = 0; k < T.length; k++) {
      const s = T[k], a = T[k].t0, z = T[k + 1] ? T[k + 1].t0 : Infinity;
      if (s.t1 !== null && s.t1 <= s.t0) notes.push(`অংশ ${s.n + 1}: শেষ সময় শুরুর আগে`);
      if (T[k + 1] && s.t1 !== null && s.t1 - T[k + 1].t0 > 0.5) notes.push(`অংশ ${s.n + 1} ও ${T[k + 1].n + 1} সময়ে মিলে যাচ্ছে (${clock(s.t1)} > ${clock(T[k + 1].t0)})`);
      if (T[k + 1] && s.t1 !== null && T[k + 1].t0 - s.t1 > 1.5) notes.push(`অংশ ${s.n + 1} আর ${T[k + 1].n + 1}-এর মাঝে ${(T[k + 1].t0 - s.t1).toFixed(1)} সেকেন্ডের ফাঁক: এই সময়ের কথাগুলো আগের অংশে ধরা হয়েছে`);
      const first = k === 0 ? -Infinity : a;                                          // what is said before the first section belongs to it
      if (!s.lines) { const L = spoken.filter(x => mid(x) >= first && mid(x) < z); s.lines = L.length ? [L[0].i, L[L.length - 1].i] : null; }
      if (k === 0 && a - (spoken[0]?.s ?? 0) > 1.5) notes.push(`প্রথম অংশ ${clock(a)}-এ শুরু, কিন্তু কথা শুরু ${clock(spoken[0].s)}-এ: আগের কথা প্রথম অংশে ধরা হয়েছে`);
    }
  }
  if (spoken.length && total && segs.some(s => s.t0 !== null && s.t0 > total + 0.5)) notes.push(`কিছু অংশের সময় ভয়েসের শেষের (${clock(total)}) পরে`);

  // ---- every section
  const spokenOf = (s) => s.lines ? spoken.filter(x => x.i >= s.lines[0] && x.i <= s.lines[1]) : [];
  for (const s of segs) {
    const words = spokenOf(s).map(x => x.t).join(' '), vis = `${s.title} ${s.text}`, all = `${vis} ${s.f.camera}`;
    s.words = words; s.warnings = []; s.substitutions = [];
    // things: from the visual text. Things only heard in the words are listed apart.
    s.objects = []; const seen = new Set();
    for (const th of THINGS) {
      const hit = vis.match(th.re); if (!hit) continue;
      if (seen.has(th.prop) || (th.prop === 'monitor' && seen.has('pc_tower_old') && !/মনিটর|পর্দা|কালো/.test(vis)) || (th.prop === 'smartphone' && /ফোনে\s*কথা|ফোন\s*করে/.test(vis) && !/ফোন(?!ে)\s*(দেখ|ক্লোজ|ইনসার্ট)/.test(vis))) continue;
      seen.add(th.prop); s.objects.push({ word: hit[0], prop: th.prop, name: th.name, opts: th.opts ? th.opts(vis) : {}, insert: th.insert });
    }
    // two PCs in one text: the specific one wins over the plain one
    if (s.objects.some(o => o.prop === 'pc_tower_old') && s.objects.some(o => o.prop === 'futuristic_pc')) s.warnings.push('একই অংশে পুরনো আর আধুনিক পিসি দুটোই আছে: দুটো ইনসার্ট আলাদা বিটে দেখানো হবে');
    s.heardOnly = []; for (const th of THINGS) { if (!seen.has(th.prop) && th.re.test(words)) s.heardOnly.push(th.name); }
    // people: only the visual text decides who is on screen
    const said = [...new Set((words.match(KIN) ?? []))], written = new Set((vis.match(KIN) ?? []));
    s.notShown = []; s.people = [];
    for (const w of said) { const base = w.replace(/(ের|কে|র|রা|দের)$/, ''); if (![...written].some(x => x.startsWith(base)) || KIN_NOT(base).test(vis + ' ' + s.f.avoid)) s.notShown.push(w); }
    for (const w of written) if (!KIN_NOT(w.replace(/(ের|কে|র|রা|দের)$/, '')).test(vis)) s.people.push(w);
    for (const w of (s.f.avoid.match(KIN) ?? [])) if (!s.notShown.includes(w)) s.notShown.push(w);
    // realism and the engine's limits
    for (const r of REALISM) if (r.re.test(vis)) { s.warnings.push(`অবাস্তব: ${r.why}`); s.substitutions.push({ asked: (vis.match(r.re) ?? [''])[0], used: r.use, why: r.why }); }
    for (const c of CANNOT) if (c.re.test(vis)) s.substitutions.push({ asked: c.what, used: c.use, why: 'ইঞ্জিন এটা আঁকতে পারে না' });
    // camera, feeling, place, actions
    const cam = `${s.f.camera} ${s.title}`; s.shot = (SHOT_WORDS.find(([r]) => r.test(cam)) ?? [])[1] ?? null; s.move = (MOVE_WORDS.find(([r]) => r.test(s.f.camera)) ?? [])[1] ?? null;
    const emoText = `${vis} ${s.f.mood}`; const em = EMOS.find(([r]) => r.test(emoText)); s.emotion = em ? em[1] : (s.f.mood.trim() || null); s.talk = s.f.talk.trim() || (em ? em[2] : 'normal');
    s.time = (TIME_WORDS.find(([r]) => r.test(s.place + ' ' + vis)) ?? [])[1] ?? null;
    s.actions = ACTS.filter(([r]) => r.test(vis)).map(([, v]) => v);
    s.placeKey = null;
    try { const { KW, has } = require('./auto'), { TYPES } = require('./envs'); for (const ty of Object.keys(KW)) if (TYPES.includes(ty) && has(`${s.place} ${vis}`, KW[ty])) { s.placeKey = ty; break; } } catch { /* optional */ }
    if (!s.placeKey && /ঘর|রুম|room|বেডরুম|ডেস্ক/i.test(s.place + vis)) s.placeKey = 'room';
    if (s.objects.length && !s.shot) s.shot = 'insert';
    s.sound = s.f.sound.trim();
    if (!s.lines) s.warnings.push('এই অংশে কোনো কথা পড়েনি (লাইন নেই): কথাহীন দৃশ্য হলে বিটে `dur` দিতে হবে');
  }
  const covered = new Set(); segs.forEach(s => { if (s.lines) for (let i = s.lines[0]; i <= s.lines[1]; i++) covered.add(i); });
  const missing = spoken.filter(x => !covered.has(x.i)).map(x => x.i);
  if (missing.length) notes.push(`কোনো অংশে পড়েনি এমন কথা: ${missing.join(', ')}`);

  const data = {
    source: path.basename(file), hash: sha(md), title: title ?? null, voice: { audio: V.audio ? path.basename(V.audio) : null, transcript: path.basename(V.json), srt: V.srt ? path.basename(V.srt) : null, from: V.from },
    total: +total.toFixed(2), sentences: SENTS.map((s, i) => ({ i, s: +s.s.toFixed(2), e: +s.e.toFixed(2), t: s.tag ? `[${s.tag}]` : s.t, tag: !!s.tag })),
    notes, segments: segs.map(s => ({ n: s.n, title: s.title, t: s.t0 === null ? null : [s.t0, s.t1], lines: s.lines, place: s.place, placeKey: s.placeKey, time: s.time, shot: s.shot, move: s.move, emotion: s.emotion, talk: s.talk, objects: s.objects, people: s.people, notShown: s.notShown, heardOnly: s.heardOnly, actions: s.actions, sound: s.sound, text: s.text, words: s.words, warnings: s.warnings, substitutions: s.substitutions, autoLines: !!s.auto })),
  };
  const dest = path.resolve(out ?? dir);
  fs.writeFileSync(path.join(dest, 'visual_plan.json'), JSON.stringify(data, null, 1));
  fs.writeFileSync(path.join(dest, 'visual_plan.md'), report(data));
  return { data, dest };
}

function report(d) {
  const L = [`# ভিজুয়াল প্ল্যান${d.title ? ' — ' + d.title : ''}`, '', `উৎস: \`${d.source}\` · ভয়েস ${clock(d.total)} · ${d.segments.length}টি অংশ`, '', '> সময় = ভয়েস-ফাইলের সময়। লাইন-নম্বর ইঞ্জিনের নিজের গণনা (`screenplay.json`-এর `lines`-এ এটাই বসে)।', ''];
  if (d.notes.length) L.push('## নোট', ...d.notes.map(n => `- ⚠ ${n}`), '');
  for (const s of d.segments) {
    L.push(`## অংশ ${s.n + 1}${s.t ? ` · ${clock(s.t[0])}–${s.t[1] === null ? '' : clock(s.t[1])}` : ''}${s.title ? ' · ' + s.title : ''}`, '',
      `- **লাইন:** ${s.lines ? (s.lines[0] === s.lines[1] ? s.lines[0] : `${s.lines[0]}–${s.lines[1]}`) : '—'}${s.autoLines ? ' (অনুমানে ভাগ করা)' : ''}`,
      ...(s.words ? [`- **কথা:** “${s.words.length > 160 ? s.words.slice(0, 160) + '…' : s.words}”`] : []),
      `- **চাওয়া ছবি:** ${s.text || '—'}`,
      `- **জায়গা/সময়:** ${s.place || '—'}${s.placeKey ? ` → লোকেশন ধরন \`${s.placeKey}\`` : ''}${s.time ? `, \`${s.time}\`` : ''}`,
      `- **ক্যামেরা:** ${s.shot ? '`' + s.shot + '`' : 'ইঞ্জিন/AI ঠিক করবে'}${s.move ? `, \`${s.move}\`` : ''}`,
      `- **আবেগ/কথার ধরন:** ${s.emotion ? '`' + s.emotion + '`' : 'neutral'}, \`talk: ${s.talk}\``);
    if (s.objects.length) L.push(`- **বস্তু (ইনসার্ট প্রপ, চরিত্র নয়):** ${s.objects.map(o => `${o.name} → \`${o.prop}\`${Object.keys(o.opts).length ? ' ' + JSON.stringify(o.opts) : ''}`).join('; ')}`);
    if (s.people.length) L.push(`- **পর্দায় থাকবে:** ${s.people.join(', ')}`);
    if (s.notShown.length) L.push(`- **কথায় আছে, কিন্তু দেখানো হবে না:** ${s.notShown.join(', ')}`);
    if (s.heardOnly.length) L.push(`- কথায় এসেছে, ভিজুয়ালে লেখেননি (ঐচ্ছিক): ${s.heardOnly.join(', ')}`);
    if (s.actions.length) L.push(`- **ক্রিয়ার ইঙ্গিত:** ${s.actions.map(a => '`' + a + '`').join(' ')}`);
    for (const x of s.substitutions) L.push(`- 🔁 **বদলি:** চেয়েছেন “${x.asked}” → করা হবে: ${x.used} _(কারণ: ${x.why})_`);
    for (const w of s.warnings) L.push(`- ⚠ ${w}`);
    L.push('');
  }
  return L.join('\n');
}

// ------------------------------------------------------------------ check.js: screenplay vs plan ---
/** compare the screenplay with visual_plan.json; E/W/H are check.js's reporters */
function planCheck(SP, base, E, W, H) {
  const pf = path.resolve(base, String(SP.plan)); if (!fs.existsSync(pf)) { E(`"plan": file not found: ${pf} (make it with: node make.js --plan visual.md)`); return; }
  let D; try { D = JSON.parse(fs.readFileSync(pf, 'utf8')); } catch (e) { E(`"plan": ${pf} cannot be read: ${e.message}`); return; }
  const src = path.join(path.dirname(pf), D.source ?? 'visual.md');
  if (fs.existsSync(src) && sha(fs.readFileSync(src, 'utf8')) !== D.hash) W('visual.md changed after visual_plan.json was made: run  node make.js --plan visual.md  again and check the screenplay against the new plan');
  const beats = []; (SP.scenes ?? []).forEach((sc, si) => (sc.beats ?? []).forEach((b, bi) => beats.push({ b, sc, si, bi })));
  const covers = (x, i) => Array.isArray(x.b.lines) && i >= x.b.lines[0] && i <= x.b.lines[1];
  for (const s of D.segments) {
    const label = `visual.md section ${s.n + 1}${s.t ? ` (${clock(s.t[0])})` : ''}${s.title ? ` "${s.title}"` : ''}`;
    if (!s.lines) continue;
    const mine = beats.filter(x => Array.isArray(x.b.lines) && x.b.lines[1] >= s.lines[0] && x.b.lines[0] <= s.lines[1]);
    for (let i = s.lines[0]; i <= s.lines[1]; i++) { const sn = D.sentences[i]; if (sn && !sn.tag && !beats.some(x => covers(x, i))) { E(`${label}: line ${i} (“${String(sn.t).slice(0, 30)}…”) is in no beat`); break; } }
    for (const x of mine) if (x.b.lines[0] < s.lines[0] || x.b.lines[1] > s.lines[1]) W(`scene ${x.si} beat ${x.bi}: lines [${x.b.lines}] run across the border of ${label} (lines ${s.lines[0]}-${s.lines[1]}): split the beat so each picture belongs to one section`);
    for (const o of s.objects ?? []) {
      const shown = mine.some(x => { const ins = x.b.insert; if (ins && (ins.prop === o.prop || ins.type === o.insert)) return true; return JSON.stringify(x.b.do ?? []).includes(o.prop); });
      if (!shown) W(`${label} asks to see ${o.name} (\`${o.prop}\`): no beat of this part has it as an insert or in the hands`);
      else if (o.opts && Object.keys(o.opts).length) { const ok = mine.some(x => x.b.insert?.prop === o.prop && Object.entries(o.opts).every(([k, v]) => x.b.insert[k] === v)); if (!ok && mine.some(x => x.b.insert?.prop === o.prop)) W(`${label}: ${o.name} should be drawn with ${JSON.stringify(o.opts)} (insert option), it is not`); }
    }
    for (const w of s.notShown ?? []) {
      const base = w.replace(/(ের|কে|র|রা|দের)$/, '');
      for (const ch of SP.characters ?? []) {
        const id = `${ch.id} ${ch.name ?? ''} ${ch.description ?? ''}`; if (!new RegExp(base, 'i').test(id) && !KIN_EN(base).test(id)) continue;
        if (mine.some(x => x.b.by === ch.id || (x.sc.cast ?? []).some(c => String(c).split('@')[0] === ch.id))) E(`${label}: "${w}" is only spoken about, not to be shown, but the character "${ch.id}" is on screen in this part`);
      }
    }
  }
  // a thing made into a person
  const things = D.segments.flatMap(s => s.objects ?? []);
  const WORDS = /\b(pc|ram|gpu|monitor|computer|laptop|keyboard|card|phone)\b|পিসি|র‍্যাম|র্যাম|কম্পিউটার|মনিটর|গ্রাফিক্স/i;
  for (const ch of SP.characters ?? []) { const nm = `${ch.id} ${(ch.name ?? '').replace(/[_-]/g, ' ')}`.replace(/_/g, ' '); if (things.length && WORDS.test(nm) && !/friend|user|owner|gamer/i.test(nm)) E(`character "${ch.id}" is a THING (${nm.trim()}): show things as an \`insert\` prop (ram_stick, pc_tower_old, monitor …), not as a person`); }
  H('plan: ' + D.segments.length + ' sections, checked against ' + path.basename(pf));
}
const KIN_EN = (b) => ({ 'বাপ': /father|dad|baap|abbu/i, 'বাবা': /father|dad|baba|abbu/i, 'মা': /mother|mom|\bma\b|ammu/i, 'আব্বু': /father|abbu/i, 'আম্মু': /mother|ammu/i, 'বন্ধু': /friend|bondhu/i, 'ভাই': /brother|bhai/i, 'বোন': /sister/i }[b] ?? /^$^/);

// ------------------------------------------------------------------ review + approval ---
const approvalFile = (out) => path.join(out, 'review', 'approved.json');
const hashOf = (spFile) => { const SP = JSON.parse(fs.readFileSync(spFile, 'utf8')); const parts = [fs.readFileSync(spFile, 'utf8')]; if (SP.plan) { const pf = path.resolve(path.dirname(spFile), SP.plan); if (fs.existsSync(pf)) parts.push(fs.readFileSync(pf, 'utf8')); } return sha(parts.join('\n--\n')); };
const needsReview = (spFile) => { try { return !!JSON.parse(fs.readFileSync(spFile, 'utf8')).plan; } catch { return false; } };
function approve(spFile, out) { fs.mkdirSync(path.join(out, 'review'), { recursive: true }); const h = hashOf(spFile); fs.writeFileSync(approvalFile(out), JSON.stringify({ hash: h, at: new Date().toISOString(), screenplay: path.basename(spFile) }, null, 1)); return h; }
function approved(spFile, out) { try { return JSON.parse(fs.readFileSync(approvalFile(out), 'utf8')).hash === hashOf(spFile); } catch { return false; } }

/** html + contact sheets for the stills of every beat */
function reviewFiles(P, spFile, out, stillsDir, ffmpeg) {
  const { spawnSync } = require('child_process'); const dir = path.join(out, 'review'); fs.mkdirSync(dir, { recursive: true });
  let D = null; try { const SP = JSON.parse(fs.readFileSync(spFile, 'utf8')); if (SP.plan) D = JSON.parse(fs.readFileSync(path.resolve(path.dirname(spFile), SP.plan), 'utf8')); } catch { /* no plan */ }
  const esc = (s) => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const items = P.beats.map((b, k) => {
    const t = (b.T0 + b.T1) / 2, img = path.join(stillsDir, `still_${t.toFixed(2).padStart(7, '0')}.jpg`);
    const a = b.sent?.[0], z = b.sent?.[1], text = a === undefined ? '' : P.SENTS.slice(a, z + 1).filter(s => !s.tag).map(s => s.t).join(' ');
    const seg = D && a !== undefined ? D.segments.find(s => s.lines && a >= s.lines[0] && a <= s.lines[1]) : null;
    return { k, t, img, text, seg, label: `scene ${b.si} beat ${b.bi}`, shot: b.shot, by: b.by ?? b.speaker };
  });
  const html = `<!doctype html><meta charset="utf-8"><title>Review</title><style>body{font:15px sans-serif;background:#161616;color:#eee;margin:20px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}.c{background:#242424;padding:10px;border-radius:8px}img{width:100%;border-radius:4px}small{color:#9ab}.w{color:#fc6}</style><h1>Review (${items.length} beats)</h1><p>If everything is right, tell the AI "approved" and it runs <code>--approve</code>.</p><div class="g">` +
    items.map(i => `<div class="c"><img src="../${path.relative(out, i.img).split(path.sep).join('/')}"><div><b>${i.label}</b> · ${clock(i.t)} · ${esc(i.shot ?? '')}</div><div>${esc(i.text)}</div>${i.seg ? `<small>visual.md section ${i.seg.n + 1}: ${esc(i.seg.text).slice(0, 160)}</small>` : ''}${i.seg?.warnings?.length ? `<div class="w">${esc(i.seg.warnings.join(' · '))}</div>` : ''}</div>`).join('') + '</div>';
  fs.writeFileSync(path.join(dir, 'review.html'), html);
  const sheets = [], vert = P.OUT_H > P.OUT_W, per = vert ? 6 : 6, cols = vert ? 6 : 3, w = vert ? 300 : 480;
  const have = items.filter(i => fs.existsSync(i.img));
  for (let s = 0; s * per < have.length; s++) {
    const part = have.slice(s * per, s * per + per), list = path.join(dir, `list_${s}.txt`), outJ = path.join(dir, `sheet_${s + 1}.jpg`);
    fs.writeFileSync(list, part.map(i => `file '${i.img.replace(/'/g, "'\\''")}'\nduration 1`).join('\n') + `\nfile '${part[part.length - 1].img.replace(/'/g, "'\\''")}'\n`);
    const r = spawnSync(ffmpeg ?? 'ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', `scale=${w}:-1,tile=${Math.min(cols, part.length)}x${Math.ceil(part.length / cols)}`, '-frames:v', '1', outJ]);
    fs.unlinkSync(list); if (r.status === 0) sheets.push({ file: outJ, beats: part.map(i => i.label) });
  }
  const md = ['# Review', '', ...items.map(i => `- ${i.label} · ${clock(i.t)} · ${i.shot ?? ''} · “${i.text.slice(0, 60)}”${i.seg ? ` ← visual.md ${i.seg.n + 1}` : ''}`)];
  fs.writeFileSync(path.join(dir, 'review.md'), md.join('\n') + '\n');
  return { html: path.join(dir, 'review.html'), sheets };
}

module.exports = { plan, parse, planCheck, approve, approved, needsReview, reviewFiles, report, hashOf };
