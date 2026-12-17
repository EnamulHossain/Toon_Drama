// =====================================================================================
//  TOPICS — what a Bangla line is about, so that a listener reacts to the words and not only to the tone.
//   cues(words, emotion) -> [{ kind, i }]   i = index of the word at which it is understood
//  Keyword rules (standard + common spoken forms), one clause at a time, with negation:
//  "মারা গেছে" = death, "মারা যায়নি" = relief; "চাকরি হয়েছে" = good, "চাকরি হয়নি" = bad.
//  Add words here when a story needs them; examples/topics_test.js holds the sentences it must get right.
// =====================================================================================
const END = '(?=$|[\\s,।?!;:…—-])';
const any = (...l) => new RegExp('(?:^|\\s)(?:' + l.join('|').normalize('NFC') + ')', 'u');
const word = (...l) => new RegExp('(?:^|\\s)(?:' + l.join('|').normalize('NFC') + ')' + END, 'u');
const NOT = word('না', 'নাই', 'নেই', 'নয়', 'নি', 'নাকো', '\\S+নি', '\\S+নাই');

// order = importance. neg: what the sentence means when the clause is negated (missing = nothing)
const RULES = [
  { kind: 'comfort', re: any('চিন্তা (?:করো|কোরো|করবেন|করিস|কইরো|কইরেন) না', 'ভয় (?:পেয়ো|পাবেন|পেও|পাস|নেই|নাই)', 'কাঁদ(?:িস|বেন|বে|ো|বা) না', 'কেঁদো না', 'সব ঠিক (?:হয়ে|হইয়া|হইয়্যা)', 'আমি (?:তো )?আছি'), fixed: true },
  { kind: 'death', re: any('মারা (?:গে|যা|গি)', 'মৃত্যু', 'ইন্তেকাল', 'মইরা গে', 'মরে গে', 'আর বেঁচে নেই', 'আর বাঁইচা নাই', 'খুন (?:হ|কর)', 'লাশ'), neg: 'comfort', self: /বেঁচে নেই|বাঁইচা নাই/u },
  { kind: 'insult', re: any('অপয়া', 'অলক্ষ্মী', 'অলক্ষী', 'বেহায়া', 'বেয়াদব', 'হারাম', 'নির্লজ্জ', 'অকর্মা', 'অপদার্থ', 'চোর(?:টা|রা)?' + END, 'মিথ্যুক', 'মিথ্যাবাদী', 'মুখপুড়ি', 'গাধা', 'যাও যাও', 'যা যা' + END, 'দূর হ', 'বের হ(?:ও|য়ে যা)', 'বাইর হ', 'লজ্জা (?:করে|নেই|নাই)', 'পোলাটারে খাইলি', 'স্বামীরে খাইছ'), neg: null, self: /লজ্জা|যাও যাও/u },
  { kind: 'threat', re: any('মেরে ফেল', 'মাইরা ফেল', 'দেখে নেব', 'দেইখা নিমু', 'সাবধান', 'ছাড়ব না', 'ছাড়মু না', 'শেষ করে দেব', 'শেষ কইরা দিমু', 'পুলিশে দেব', 'পুলিশে দিমু'), fixed: true },
  { kind: 'sorry', re: any('মাফ ক', 'মাফ কইরা', 'ক্ষমা ক', 'ক্ষমা চা', 'দুঃখিত', 'ভুল হয়ে গে', 'ভুল হইয়া গে', 'আমার ভুল') },
  { kind: 'bad', re: any('দুর্ঘটনা', 'এক্সিডেন্ট', 'অ্যাক্সিডেন্ট', 'আগুন লা', 'চুরি (?:হ|গে)', 'হারিয়ে (?:গে|ফেল)', 'হারাইয়া', 'হাসপাতালে', 'ঋণ', 'সর্বনাশ', 'বিপদ', 'চাকরি\\S* (?:চলে|চইলা|হারা)', 'জমি\\S* আর নেই', 'জমি\\S* আর নাই', 'ফেল কর', 'ভেঙে গে', 'ভাইঙা গে', 'ক্যান্সার'), self: /আর নেই|আর নাই/u },
  { kind: 'good', re: any('চাকরি\\S* (?:হয়ে|হইয়া|হইছে|পেয়ে|পাইছ|পেলাম|হয়নি|হয় নি|হয় নাই|হয়)', 'সুখবর', 'খুশির খবর', 'পাস কর', 'পাশ কর', 'বৃত্তি পে', 'বৃত্তি পা', 'প্রথম হয়ে', 'প্রথম হইছ', 'জিতে গে', 'জিতছ', 'জিতেছ', 'আলহামদুলিল্লাহ', 'অভিনন্দন', 'সুস্থ হয়ে'), neg: 'bad' },
  { kind: 'thanks', re: any('ধন্যবাদ', 'উপকার কর', 'শুকরিয়া') },
  { kind: 'praise', re: any('শাবাশ', 'সাবাশ', 'চমৎকার', '(?:এত|অনেক|খুব|কী|কি) সুন্দর', 'গর্ব', 'মাশাল্লাহ', 'মাশাআল্লাহ', 'দারুণ') },
  { kind: 'love', re: any('ভালোবাসি', 'ভালবাসি', 'বিয়ে কর', 'বিয়া কর') },
  { kind: 'parting', re: any('অনেক দূরে', 'চলে যা(?:ব|চ্ছি)', 'চইলা যা(?:মু|ইতাছি)', 'বিদায়', 'আর ফির', 'ছেড়ে যা', 'ছাইড়া যা') , self: /আর ফির/u },
  { kind: 'need', re: any('খিদা', 'খিদে', 'ক্ষুধা', 'ব্যথা', 'ব্যাথা', 'অসুস্থ', 'অসুখ', 'জ্বর', 'কষ্ট হ', 'বাঁচাও', 'সাহায্য') },
  { kind: 'money', re: any('\\S*(?:হাজার|লাখ|কোটি) টাকা') },
  { kind: 'refuse', re: any('পারব না', 'পারমু না', 'হবে না', 'হইব না', 'চলব না', 'চলবে না', 'দেব না', 'দিমু না', 'করব না', 'করমু না'), fixed: true },
  { kind: 'listen', re: word('শোনো', 'শোন', 'শুনুন', 'শুনেন', 'শুনছ', 'দেখো', 'দেখেন', 'দাঁড়ান', 'দাঁড়াও') },
];
const WARM = new Set(['good', 'thanks', 'praise', 'love', 'comfort', 'sorry']);
const RANK = Object.fromEntries(RULES.map((r, i) => [r.kind, i]));

/** words: array of strings. Returns the cues in order of time, at most one per clause */
function cues(words, emotion = 'neutral') {
  const out = [], ws = words.map((w) => String(w ?? '').normalize('NFC')), harsh = ['angry', 'annoyed', 'smug'].includes(emotion);
  for (let a = 0; a < ws.length;) {
    let z = a; while (z < ws.length - 1 && !/[,।?!;:…]["'”’]*$/.test(ws[z])) z++;
    const text = ws.slice(a, z + 1).join(' '), ask = /\?["'”’]*$/.test(ws[z]); let hit = null;
    for (const r of RULES) {
      const m = r.re.exec(text); if (!m) continue;
      let kind = r.kind;
      if (!r.fixed && !(r.self && r.self.test(m[0])) && NOT.test(text)) kind = r.neg ?? null;
      if (ask && ['good', 'love', 'sorry', 'need'].includes(kind)) kind = null;                // asking about it is not telling it
      if (!kind || (harsh && WARM.has(kind))) continue;                                          // kind words in an angry mouth are not kind
      const last = text.slice(0, m.index + m[0].length).trim().split(' ').length - 1;
      hit = { kind, i: Math.min(z, a + (r.fixed || kind === r.kind ? last : z - a)) }; break;     // a negation is only understood at the end
    }
    if (hit) out.push(hit); else if (ask) out.push({ kind: 'question', i: z });
    a = z + 1;
  }
  return out;
}
module.exports = { cues, RANK, KINDS: [...RULES.map((r) => r.kind), 'question'] };
