// =====================================================================================
//  VISUALPLAN — the user's visual.md (a timeline of what to SEE) -> a plan the engine can check
//               and smartly auto-map into a draft screenplay.
//
//    node make.js --plan visual.md [--out dir] [--scaffold]
//                                      reads visual.md + the voice files of its folder, writes
//                                      visual_plan.json (machine) and visual_plan.md (to read);
//                                      --scaffold also writes screenplay.draft.json (never overwrites screenplay.json)
//    node make.js --review --play screenplay.json --out dir   stills of every beat + review.html + contact sheets
//    node make.js --approve --play screenplay.json --out dir  the USER's okay; a full render needs it (when screenplay has "plan")
//
//  Shared smart mappers exported for start.js:
//    normBn, inferLocation, inferEnvState, inferSound, inferActions, inferEmotion,
//    inferCamera, inferProps, toDraftScreenplay
// =====================================================================================
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const BN = '০১২৩৪৫৬৭৮৯';
const ascii = (s) => String(s ?? '').replace(/[০-৯]/g, d => BN.indexOf(d));
/** Normalize Bengali nukta variants (য়/ড়/ঢ় <-> য+়/ড+়/ঢ+়) so regexes match consistently. */
const normBn = (s) => String(s ?? '').normalize('NFC').replace(/\u09DF/g, '\u09AF\u09BC').replace(/\u09DC/g, '\u09A1\u09BC').replace(/\u09DD/g, '\u09A2\u09BC');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const secOf = (s) => {
  const clean = ascii(s).trim();
  const m = clean.match(/^(?:(\d+):)?(\d+)(?::(\d+))?(?:[.,](\d+))?$/);
  if (!m) return null;
  const parts = clean.replace(',', '.').split(':').map(Number);
  return parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts.length === 2 ? parts[0] * 60 + parts[1] : parts[0];
};

// ------------------------------------------------------------------ vocabulary ---
/** A thing in the words -> a prop of the engine (never a character).
 *  `insertable: false` means it is usually ambient/scene dressing (like a pillar lantern);
 *  `handProp: true` means it is typically held in `do` rather than forcing an insert cut. */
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
  { re: /কোদাল|শাবল|\bspade\b|\bshovel\b/i, prop: 'spade', name: 'কোদাল/শাবল', handProp: true, insertable: false },
  { re: /হারিকেন|লণ্ঠন|\blantern\b/i, prop: 'lantern', name: 'হারিকেন', insertable: false },
  { re: /মোমবাতি|প্রদীপ|\bcandle\b/i, prop: 'candle', name: 'মোমবাতি/প্রদীপ', insertable: false },
  { re: /পুঁথি|পুরোনো\s*বই|পুরনো\s*বই|open\s*book/i, prop: 'open_book', name: 'পুঁথি/পুরনো বই', handProp: true },
  { re: /চশমা|eyeglasses|\bglasses\b/i, prop: 'eyeglasses', name: 'চশমা', insertable: false },
  { re: /কেক|cake/i, prop: 'cake', name: 'কেক' },
  { re: /ফুলদানি|ফুলের\s*তোড়া|\bফুল\b|flower/i, prop: 'flower', name: 'ফুল' },
  { re: /চা\b|চায়ের\s*কাপ|tea/i, prop: 'tea_cup', name: 'চা', handProp: true },
  { re: /ছাতা|umbrella/i, prop: 'umbrella', name: 'ছাতা', handProp: true, insertable: false },
  { re: /চাবি|\bkeys?\b/i, prop: 'keys', name: 'চাবি' },
  { re: /ওষুধ|medicine/i, prop: 'medicine_bottle', name: 'ওষুধ' },
  { re: /গিটার|guitar/i, prop: 'guitar', name: 'গিটার', handProp: true },
  { re: /উপহার|গিফট|gift/i, prop: 'gift_box', name: 'উপহার', handProp: true },
  { re: /ট্রফি|trophy/i, prop: 'trophy', name: 'ট্রফি' },
  { re: /রোবট|robot/i, prop: 'robot_hand', name: 'রোবট' },
  { re: /হলোগ্রাম|hologram/i, prop: 'hologram', name: 'হলোগ্রাম' },
  { re: /বই\b|book/i, prop: 'book', name: 'বই', handProp: true },
  { re: /কলস|পাতিল|হাঁড়ি|\bpot\b/i, prop: 'pot', name: 'কলস/পাতিল', handProp: true, insertable: false },
  { re: /ব্যাগ|স্যুটকেস|suitcase|\bbag\b/i, prop: 'bag', name: 'ব্যাগ', handProp: true, insertable: false },
  { re: /হেডফোন|headphone/i, prop: 'headphones', name: 'হেডফোন' },
  { re: /কিবোর্ড|কীবোর্ড|keyboard/i, prop: 'keyboard_mouse', name: 'কিবোর্ড' },
];

/** Ordered high-specificity location rules covering newer horror, panoramic, gaming, bus & rural sets. */
const LOCATION_RULES = [
  // Horror / folklore & panoramic ancestral sets
  [/যন্ত্র[-\s]*মণ্ডল|তান্ত্রিক.*ঘর|মাটির.*প্রদীপ|রক্তের\s*ছিটা|ritual/i, 'ritual_mud_chamber'],
  [/পুঁথি|আলমারি.*বই|আর্কাইভ|archive|study\s*room/i, 'old_archive_study'],
  [/পার্টিশন.*ঘর|প্রাচীন.*আয়না|আয়না.*দাগ|মশারি.*ঘর|mirror\s*room/i, 'old_partition_room_mirror'],
  [/খননস্থল|খনন\s*গর্ত|মাটির\s*মেঝে.*(কোদাল|শাবল|গর্ত)|গর্তের\s*(কিনারা|ভিতর|ভেতর)|ধ্বংসস্তূপ|পোড়ামাটির\s*ঢাকনা|সাঁতসেঁতে\s*গর্ত|স্যাঁতসেঁতে\s*গর্ত|mud\s*pit/i, 'ruined_mud_pit'],
  [/কবরস্থান|পাকা\s*কবর|পঞ্চম\s*কবর|চারটি\s*কবর|graveyard/i, 'mossy_graveyard_fog'],
  [/(বাঁশঝাড়|বটগাছ).*(মাটির\s*বাড়ি|শিমুলতলী)|(মাটির\s*বাড়ি|শিমুলতলী).*(ভোর|বাঁশঝাড়|বটগাছ|ড্রোন)/i, 'dawn_banyan_mud_house'],
  [/বাঁশঝাড়.*(বারান্দা|হারিকেন)|বটগাছ.*ঝুরি|bamboo.*veranda/i, 'bamboo_banyan_veranda'],
  [/জমিদার\s*বাড়ি|zamindar.*palace/i, 'abandoned_zamindar_palace_pan'],
  [/চা\s*বাগান.*বাংলো|tea\s*estate.*bungalow/i, 'haunted_tea_estate_bungalow'],
  [/কাশফুল.*চর|kashful.*char/i, 'sunset_kashful_char_pan'],
  [/খেজুর\s*গাছ.*কুয়াশা|date\s*palm.*fog/i, 'winter_date_palm_fog_pan'],
  [/বন্যার\s*গ্রাম|প্লাবিত\s*গ্রাম|flooded\s*village/i, 'monsoon_flooded_village_pan'],
  [/রেল\s*ক্রসিং|rail\s*crossing/i, 'village_rail_crossing_90s'],
  [/পুরান\s*ঢাকা|old\s*dhaka/i, 'old_dhaka_alley_pan'],
  [/ফ্লাইওভার.*বৃষ্টি|flyover.*rain/i, 'dhaka_flyover_rain_night'],
  [/গার্মেন্টস.*সন্ধ্যা|garment.*evening/i, 'garment_shift_evening_pan'],
  [/পাহাড়ি\s*মেঘ|উপত্যকা|hill\s*tracts/i, 'hill_tracts_cloud_valley_pan'],
  [/ঘূর্ণিঝড়|উপকূল|cyclone\s*shore/i, 'coastal_cyclone_shore_pan'],
  [/মাঝরাত.*নদী.*ঘাট|midnight.*river.*fog/i, 'midnight_river_fog_ghat'],
  [/ড্রোন.*ধান|drone.*paddy/i, 'drone_golden_paddy'],
  [/ড্রোন.*গ্রাম|village\s*panorama/i, 'drone_village_panorama'],
  // Gaming / PC drama sets
  [/গেমিং\s*রুম.*সাইড|সাইড.*গেমিং|gaming\s*room.*side/i, 'personal_gaming_room_side'],
  [/গেমিং\s*রুম|গেম\s*খেল|gaming\s*room/i, 'personal_gaming_room'],
  [/সার্ভিস\s*সেন্টার|service\s*center|pc\s*repair/i, 'pc_service_center'],
  [/স্ট্রেচারে\s*পিসি|পিসি.*আইসিইউ|pc.*icu/i, 'pc_hospital_icu'],
  // Dhaka bus sets
  [/বাসের\s*দরজা|দরজায়\s*ঝুলে|bus\s*door/i, 'dhaka_bus_door'],
  [/ট্রাফিক\s*জ্যাম|বাস.*(বাইরে|রাস্তায়)|traffic.*outside/i, 'dhaka_bus_traffic_outside'],
  [/বাসের\s*ভিতর|বাসের\s*ভেতর|চলন্ত\s*বাস|ধাক্কাধাক্কি|bus.*crowd/i, 'dhaka_bus_crowded'],
  // Upgraded rural/home sets
  [/ধানক্ষেত.*মেঠো\s*পথ|মেঠো\s*পথ.*ধান|golden\s*paddy/i, 'golden_paddy_path'],
  [/পুকুর\s*ঘাট.*বাড়ি|pond\s*ghat\s*home/i, 'pond_ghat_home'],
  [/গ্রামের\s*রান্নাঘর|মাটির\s*চুলা|village\s*kitchen/i, 'kitchen_village'],
  [/বারান্দা|veranda/i, 'bamboo_banyan_veranda'],
  [/বাঁশঝাড়|bamboo/i, 'bamboo_grove'],
  [/উঠান|আঙিনা|courtyard/i, 'village_home'],
  [/মাটির\s*বাড়ি|পুরোনো\s*ঘর|পশ্চিমের\s*(মাটির\s*)?ঘর/i, 'dawn_banyan_mud_house'],
  [/পুকুর\s*ঘাট|pond\s*ghat/i, 'pond_ghat'],
  [/ফেরি\s*ঘাট|ferry\s*ghat/i, 'ferry_ghat'],
  [/ছাদ|rooftop/i, 'rooftop_terrace'],
  [/ব্যালকনি|balcony/i, 'balcony'],
];

/** a word that names a person: shown only when the visual text says so */
const KIN = /বাপ(?:ের|কে|)|বাবা(?:র|কে|)|আব্বু|আব্বা|মা\b|আম্মু|দাদা|দাদী|দাদিমা|নানা|নানী|বন্ধু(?:রা|দের|)|ভাই\b|বোন|স্ত্রী|বউ|বর\b|father|mother|dad\b|mom\b/g;
const KIN_NOT = (w) => new RegExp(`${w}[^।\\n]{0,16}(নয়|না\\s*দেখ|দেখাবে\\s*না|দেখানো\\s*হবে\\s*না|থাকবে\\s*না|লাগবে\\s*না|not\\s*shown)`);
const NO_PEOPLE_RE = /কোনো\s*মানুষ\s*(?:নয়|না)|মানুষ\s*নেই|কেউ\s*নেই|\bno\s*(?:people|characters)\b/i;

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

/** Extra expressive gestures beyond action_validator.js's core physical-action rules. */
const EXTRA_ACTS = [
  { id: 'sit', re: /বসে|বসল|বসছে|\bsits?\b/i, verb: 'sit', tpl: 'sit:{c}' },
  { id: 'stand', re: /দাঁড়ায়|দাঁড়াল|উঠে\s*দাঁড়ায়|\bstands?\b/i, verb: 'stand', tpl: 'stand:{c}' },
  { id: 'walk', re: /হেঁটে|হাঁটে|হাঁটছে|\bwalks?\b/i, verb: 'walk', tpl: 'walk:{c}>…' },
  { id: 'raise_hands', re: /হাত\s*তোল|হাত\s*উঁচু|raise\s*hands?/i, verb: 'raise_hands', tpl: 'raise_hands:{c}' },
  { id: 'wave', re: /হাত\s*নাড়|ইশারা|wave/i, verb: 'wave', tpl: 'wave:{c}' },
  { id: 'point', re: /আঙুল\s*দেখায়|আঙুল\s*তুলে|ইঙ্গিত|\bpoints?\b/i, verb: 'point', tpl: 'point:{c}>…' },
  { id: 'shrug', re: /কাঁধ\s*ঝাঁক|shrug/i, verb: 'shrug', tpl: 'shrug:{c}' },
  { id: 'sigh', re: /দীর্ঘশ্বাস|নিঃশ্বাস\s*ফেল|sigh/i, verb: 'sigh', tpl: 'sigh:{c}' },
  { id: 'think', re: /ভাবে|ভাবছে|চিন্তা\s*করে|\bthink/i, verb: 'think', tpl: 'think:{c}' },
  { id: 'startle', re: /চমকে|চমকায়|থমকে|startle/i, verb: 'react', tpl: 'react:{c}:startle' },
  { id: 'backstep', re: /পিছিয়ে\s*(আসে|যায়|গেল)|দুই\s*পা\s*পিছিয়ে|step\s*back/i, verb: 'backstep', tpl: 'backstep:{c}' },
  { id: 'pray', re: /দোয়া|প্রার্থনা|হাত\s*জোড়|মোনাজাত|\bpray/i, verb: 'pray', tpl: 'pray:{c}' },
  { id: 'phone', re: /ফোনে\s*কথা|ফোন\s*করে|\bcalls?\b/i, verb: 'phone', tpl: 'phone:{c}' },
  { id: 'sip', re: /চা\s*খায়|চুমুক|\bsip/i, verb: 'sip', tpl: 'sip:{c}' },
  { id: 'write', re: /লিখে|লিখছে|\bwrites?\b/i, verb: 'write', tpl: 'write:{c}' },
  { id: 'read', re: /পড়ছে|পড়ে\s*(বই|চিঠি|পুঁথি)|\breads?\b/i, verb: 'read', tpl: 'read:{c}' },
  { id: 'nod', re: /মাথা\s*নাড়ে\s*(হ্যাঁ|সম্মতি)|\bnods?\b/i, verb: 'nod', tpl: 'nod:{c}' },
  { id: 'shake', re: /মাথা\s*নাড়ে\s*(না|অস্বীকার)|shakes?\s*head/i, verb: 'shake', tpl: 'shake:{c}' },
  { id: 'rub_eyes', re: /চোখ\s*ডলে|চোখ\s*কচলায়|rub\s*eyes/i, verb: 'rub_eyes', tpl: 'rub_eyes:{c}' },
  { id: 'clap', re: /তালি|\bclap/i, verb: 'clap', tpl: 'clap:{c}' },
  { id: 'shame', re: /লজ্জা\s*পায়|মাথা\s*নিচু|\bshame/i, verb: 'shame', tpl: 'shame:{c}' },
  { id: 'laughing', re: /হাসে|হাসছে|হেসে|\blaughs?\b/i, verb: 'laughing', tpl: 'laughing:{c}' },
];

const EMOS = [
  [/ভর\s*করা|অশুভ\s*সত্তা|জ্বলন্ত\s*লাল\s*চোখ|possessed/i, 'possessed', 'calm'],
  [/কান্না|কাঁদ|ফুঁপিয়ে|কেঁদে|অশ্রুসজল|cry/i, 'crying', 'low'],
  [/দুঃখ|মন\s*খারাপ|বিষণ্ণ|হতাশ|কষ্ট|একা|অসহায়|sad/i, 'sad', 'low'],
  [/লজ্জা|শরম|shy|ashamed/i, 'shy', 'low'],
  [/রাগ|ক্ষিপ্ত|চিৎকার|ক্রোধ|অহংকারী|একরোখা|angry/i, 'angry', 'lively'],
  [/ভয়|আতঙ্ক|ভীত|বিস্ফারিত|কাঁপ|scared/i, 'scared', 'calm'],
  [/চিন্তিত|দুশ্চিন্তা|উদ্বিগ্ন|চিন্তা|গম্ভীর|worried/i, 'worried', 'calm'],
  [/অবাক|বিস্মিত|হতবাক|surpris|shock/i, 'surprised', 'lively'],
  [/উত্তেজ|উচ্ছ্বসিত|লোভ|excited/i, 'excited', 'lively'],
  [/হাসি|খুশি|আনন্দ|মজা|happy|joy/i, 'happy', 'normal'],
  [/স্বপ্ন|ভালোবাসা|প্রেম|love/i, 'love', 'calm'],
  [/স্বস্তি|relie/i, 'relieved', 'calm'],
];

const SHOT_WORDS = [
  [/এক্সট্রিম|extreme/i, 'extreme'],
  [/ইনসার্ট|insert/i, 'insert'],
  [/ক্লোজ|close|কাছ\s*থেকে|ঢুকে|টাইট/i, 'close'],
  [/ওয়াইড|wide|লং\s*শট|long\s*shot|পুরো\s*ঘর|পুরো\s*দৃশ্য/i, 'wide'],
  [/মিডিয়াম|medium|কোমর/i, 'medium'],
  [/টু[-\s]?শট|two[-\s]?shot|দুজন/i, 'two'],
  [/ওভার[-\s]?দ্য|OTS|over[-\s]?the/i, 'ots'],
  [/ফুল\s*শট|full\s*shot|পুরো\s*শরীর/i, 'full'],
];
const MOVE_WORDS = [
  [/ড্রোন\s*প্যান.*(ডান\s*থেকে\s*বাম|বাম\s*দিকে)|drone[\s_-]*pan[\s_-]*left/i, 'drone_pan_left'],
  [/ড্রোন\s*প্যান.*(বাম\s*থেকে\s*ডান|ডান\s*দিকে)|drone[\s_-]*pan[\s_-]*right/i, 'drone_pan_right'],
  [/ড্রোন\s*প্যান|drone[\s_-]*pan/i, 'drone_pan'],
  [/স্ন্যাপ\s*জুম|জুম\s*ইন|ধীরে\s*ক্লোজ|পুশ[-\s]*ইন|এগিয়ে|\bpush\b/i, 'push'],
  [/জুম\s*আউট|পিছিয়ে|\bpull\b/i, 'pull'],
  [/প্যান.*(বাম|left)|বামে/i, 'cam_pan_left'],
  [/প্যান.*(ডান|right)|ডানে/i, 'cam_pan_right'],
  [/স্লো\s*প্যান|হালকা\s*প্যান|ট্র্যাকিং|\bpan\b/i, 'pan'],
  [/ঝাঁকুনি|ক্যামেরা\s*শেক|\bshake\b/i, 'cam_shake'],
  [/স্থির|\bstill\b/i, 'still'],
  [/অনুসরণ|\bfollow\b/i, 'follow'],
];
const ANGLE_WORDS = [
  [/লো[-\s]*অ্যাঙ্গেল|low[-\s]*angle|নিচ\s*থেকে/i, 'low'],
  [/হাই[-\s]*অ্যাঙ্গেল|high[-\s]*angle|উপর\s*থেকে|ওপর\s*থেকে/i, 'high'],
];
const TIME_WORDS = [
  [/মাঝরাত|মধ্যরাত|midnight/i, 'midnight'],
  [/ভোর|dawn/i, 'dawn'],
  [/সকাল|morning/i, 'morning'],
  [/দুপুর|noon/i, 'noon'],
  [/বিকেল|বিকাল|afternoon/i, 'afternoon'],
  [/গোধূলি|সন্ধ্যা|dusk|evening/i, 'dusk'],
  [/রাত|night/i, 'night'],
  [/দিন|day/i, 'day'],
];

/** Sound keywords strictly mapped to audio.py FX/AMB names. */
const SOUND_RULES = [
  [/খটখট|টোক|কড়া\s*নাড়|\bknock\b/i, 'knock'],
  [/ক্যাঁচক্যাঁচ|ক্যাঁচ|দরজা.*(খুল|দুল)|\bcreak\b/i, 'door_creak'],
  [/কাক|কা[-\s]*কা|\bcrow\b|\bcaw\b/i, 'crow'],
  [/মাটি\s*(খোঁড়|খুঁড়|কাট)|কোদাল.*(আঘাত|মার|কোপ)|শাবল.*আঘাত|\bdig\b/i, 'dig'],
  [/ঘণ্টা|ঘন্টা|\bbell\b/i, 'bell'],
  [/বাতাস|শীতল\s*বাতাস|দমকা\s*হাওয়া|\bwind\b/i, 'wind'],
  [/ঝিঁঝিঁ|ঝিঝি|cricket/i, 'crickets'],
  [/বৃষ্টি|\brain\b/i, 'rain'],
  [/পাখি|\bbird/i, 'birds'],
  [/নদীর\s*স্রোত|ঢেউ|পানির\s*শব্দ|\bwater\b/i, 'water'],
  [/ট্রাফিক\s*জ্যাম|\btraffic\b/i, 'traffic'],
  [/হর্ন|\bhorn\b/i, 'horn'],
  [/ব্রেক|স্ক্রিচ|\bbrake\b/i, 'brake_screech'],
  [/হৃৎস্পন্দন|বুক\s*ধড়ফড়|heartbeat/i, 'heartbeat'],
  [/হঠাৎ.*(শব্দ|ভয়ানক)|আতঙ্কজনক.*শব্দ|\bstinger\b/i, 'stinger'],
  [/ফোন\s*বাজ|রিং\s*হয়|\bring\b/i, 'phone'],
  [/কয়েন|টাকা\s*ঝন|\bcoins\b/i, 'coins'],
];

// ------------------------------------------------------------------ smart mappers ---
function inferLocation(text, placeHint = '') {
  const hay = normBn(`${placeHint} ${text}`);
  for (const [re, key] of LOCATION_RULES) if (re.test(hay)) return key;
  try {
    const { KW, has } = require('./auto'), { TYPES } = require('./envs');
    for (const ty of Object.keys(KW)) if (TYPES.includes(ty) && has(hay, KW[ty])) return ty;
  } catch { /* optional */ }
  if (/ঘর|রুম|room|বেডরুম|ডেস্ক/i.test(hay)) return 'room';
  return null;
}

function inferProps(text) {
  const hay = normBn(text), objects = [], seen = new Set();
  for (const th of THINGS) {
    const hit = hay.match(th.re); if (!hit) continue;
    if (seen.has(th.prop)) continue;
    if (th.prop === 'monitor' && seen.has('pc_tower_old') && !/মনিটর|পর্দা|কালো/.test(hay)) continue;
    if (th.prop === 'smartphone' && /ফোনে\s*কথা|ফোন\s*করে/.test(hay) && !/ফোন(?!ে)\s*(দেখ|ক্লোজ|ইনসার্ট)/.test(hay)) continue;
    if (th.prop === 'book' && seen.has('open_book')) continue;
    seen.add(th.prop);
    objects.push({
      word: hit[0], prop: th.prop, name: th.name,
      opts: th.opts ? th.opts(hay) : {},
      insert: th.insert,
      ...(th.handProp ? { handProp: true } : {}),
      ...(th.insertable === false ? { insertable: false } : {}),
    });
  }
  return objects;
}

function inferEnvState(text, placeKey = null) {
  const hay = normBn(text), st = {};
  if (/ঘন\s*কুয়াশা|thick\s*fog/i.test(hay)) st.fog = 'thick';
  else if (/নিচু\s*কুয়াশা|কুয়াশাচ্ছন্ন|ground\s*fog/i.test(hay)) st.fog = 'medium';
  else if (/পাতলা\s*কুয়াশা|হালকা\s*কুয়াশা|light\s*fog/i.test(hay)) st.fog = 'low';

  if (/ঢাকনা\s*(সরা|খুল)|পোড়ামাটির\s*ঢাকনা.*সরা/i.test(hay)) st.lid = 'opening';
  else if (/ঢাকনা\s*খোলা|lid\s*open/i.test(hay)) st.lid = 'open';
  else if (/ঢাকনা\s*(বন্ধ|ঢাকা)|lid\s*closed/i.test(hay)) st.lid = 'closed';

  if (/(হারিকেন|লণ্ঠন)\s*(নিভ|বন্ধ)|lamp[\s_-]*off/i.test(hay)) st.lantern = false;
  else if (/(হারিকেন|লণ্ঠন)\s*(জ্বল|দুল)/i.test(hay) && !/নিভ/.test(hay)) st.lantern = true;

  if (/অর্ধেক\s*খোলা.*দরজা|দরজা\s*(খুলে|খোলা)|ভাঙা\s*দরজা|door[\s_-]*open/i.test(hay)) st.doorOpen = true;
  if (/গর্তে\s*(নেমে|কোদাল)|গর্তের\s*(ভিতর|ভেতর)/i.test(hay) && (!placeKey || placeKey === 'ruined_mud_pit')) st.inPit = true;
  if (/মনিটর.*(কালো|ব্ল্যাক|বন্ধ)|সিপিইউ\s*বন্ধ|\bpc[\s_-]*off\b/i.test(hay)) st.pcOff = true;
  if (/অন্ধকার\s*আরও\s*গাঢ়|দিন\s*থেকে\s*রাত|সন্ধ্যা\s*নেমে\s*রাত|day[\s_-]*to[\s_-]*night/i.test(hay)) st.darkness = 0.55;
  return Object.keys(st).length ? st : null;
}

function inferSound(text, soundNote = '') {
  const hay = normBn(`${text} ${soundNote}`), sfx = [];
  for (const [re, name] of SOUND_RULES) if (re.test(hay) && !sfx.includes(name)) sfx.push(name);
  const silenceDrop = /হঠাৎ.*(চুপ|নীরব|থাম|স্তব্ধ)|সব\s*শব্দ\s*বন্ধ|silence[\s_-]*drop/i.test(hay);
  let voiceFx = null;
  if (/ভর\s*করা|অশুভ\s*কণ্ঠ|গভীর.*ভুতুড়ে|\bpossessed\b/i.test(hay)) voiceFx = 'possessed';
  else if (/ফিসফিস|\bwhisper\b/i.test(hay)) voiceFx = 'whisper';
  else if (/প্রতিধ্বনি|ইকো|\becho\b/i.test(hay)) voiceFx = 'echo';
  return { sfx, silenceDrop, voiceFx };
}

function inferEmotion(text, moodHint = '') {
  const hay = normBn(`${text} ${moodHint}`);
  const em = EMOS.find(([r]) => r.test(hay));
  return em ? { emotion: em[1], talk: em[2] } : { emotion: moodHint.trim() || null, talk: 'normal' };
}

function inferCamera(cameraText = '', titleText = '', visText = '') {
  const cam = normBn(`${cameraText} ${titleText}`), full = normBn(`${cameraText} ${titleText} ${visText}`);
  return {
    shot: (SHOT_WORDS.find(([r]) => r.test(cam)) ?? [])[1] ?? null,
    move: (MOVE_WORDS.find(([r]) => r.test(normBn(cameraText))) ?? MOVE_WORDS.find(([r]) => r.test(cam)) ?? [])[1] ?? null,
    angle: (ANGLE_WORDS.find(([r]) => r.test(full)) ?? [])[1] ?? null,
    memory: /ফ্ল্যাশব্যাক|স্মৃতি|flashback|memory/i.test(full),
    grade: /সেপিয়া|sepia/i.test(full) ? 'vintage_sepia' : /কুল\s*থ্রিলার|শীতল\s*ধূসর/i.test(full) ? 'cool_thriller' : null,
  };
}

/** Reuses action_validator.js (Unicode-safe Bangla rules + negation guard) plus extra gesture verbs. */
function inferActions(text) {
  const hay = normBn(text);
  const { detectActions, isNegated } = require('./action_validator');
  const hints = [], seen = new Set();
  for (const h of detectActions(hay)) {
    seen.add(h.rule.id);
    const tpl = h.rule.suggest.replace(/\bactor\b/g, '{c}').replace(/\bother\b/g, '{other}').replace(/\bprop\b/g, '{prop}').replace(/\(.*\)/g, '').trim();
    hints.push({ id: h.rule.id, verb: h.rule.accept[0], tpl, suggest: h.rule.suggest, minDur: h.rule.minDur, source: 'validator' });
  }
  for (const g of EXTRA_ACTS) {
    if (seen.has(g.id)) continue;
    const m = g.re.exec(hay); if (!m) continue;
    if (isNegated(hay, m.index, m[0].length)) continue;
    // Skip redundant generic walk/stand/sit if a more specific movement already matched
    if (g.id === 'walk' && (seen.has('run') || seen.has('stagger') || seen.has('descend_pit') || seen.has('climb_out'))) continue;
    seen.add(g.id);
    hints.push({ id: g.id, verb: g.verb, tpl: g.tpl, suggest: g.tpl, minDur: 0.9, source: 'gesture' });
  }
  return { actions: hints.map(h => h.tpl), actionHints: hints, splitRecommended: hints.length >= 2 };
}

/** Check whether a prop name exists in engine/props.js. */
function isKnownProp(name) {
  try { return !!require('./props').PROPS?.[name]; } catch { return false; }
}

/** Safely bind unambiguous single-actor actions to `actorId`; keep multi-actor templates as `_idea`. */
const MULTI_ACTOR_VERBS = new Set(['snatch', 'grab_shoulder', 'hug', 'slap', 'shove']);
function bindActionHints(actionHints, { actor, other, objects, placeKey }) {
  const doList = [], ideas = [];
  const handProp = (objects ?? []).find(o => o.handProp && isKnownProp(o.prop))?.prop ?? (placeKey === 'ruined_mud_pit' ? 'spade' : null);
  for (const h of actionHints ?? []) {
    if (!actor) { ideas.push(h.suggest); continue; }
    if (MULTI_ACTOR_VERBS.has(h.verb)) {
      const bound = h.tpl.replace('{c}', actor).replace('{other}', other ?? 'OTHER').replace('{prop}', handProp ?? 'PROP');
      ideas.push(`multi-actor: "${bound}"`);
      continue;
    }
    if (h.verb === 'dig') {
      doList.push(handProp ? `dig:${actor}:${handProp}` : `dig:${actor}`);
    } else if (h.verb === 'descend') {
      doList.push(placeKey === 'ruined_mud_pit' ? `descend:${actor}:pit` : `descend:${actor}`);
    } else if (['walk', 'run', 'stagger', 'point'].includes(h.verb)) {
      ideas.push(h.tpl.replace('{c}', actor).replace('…', 'TARGET'));
    } else {
      doList.push(h.tpl.replace('{c}', actor));
    }
  }
  return { doList, ideas };
}

// ------------------------------------------------------------------ parse ---
function parse(md) {
  const rows = ascii(md).replace(/\r\n?/g, '\n').split('\n'), segs = [], intro = [];
  let cur = null, title = null;
  const hasH2 = rows.some(l => /^#{2,6}\s/.test(l));
  for (const raw of rows) {
    const rawUnesc = raw.replace(/^((?:\\#)+)/, m => m.replace(/\\#/g, '#'));
    const h = rawUnesc.match(/^(#{1,6})\s*(.*)$/);
    if (h && !(hasH2 && h[1].length === 1)) {
      let rest = h[2].trim().replace(/\\([\-–—|.`\[\]])/g, '$1'), t0 = null, t1 = null;
      // Strip optional surrounding backticks around timestamp range (e.g. ### `00:00–00:03` | Title)
      const restClean = rest.replace(/^`\s*/, '');
      const tm = restClean.match(/^(\d+(?::\d+){0,2}(?:[.,]\d+)?)\s*(?:[-–—~]+|থেকে|to)\s*(\d+(?::\d+){0,2}(?:[.,]\d+)?)\s*`?\s*(?:\||—|-)?\s*/);
      if (tm) { t0 = secOf(tm[1]); t1 = secOf(tm[2]); rest = restClean.slice(tm[0].length).trim(); }
      const bm = rest.match(/\[([^\]]*)\]/); const place = bm ? bm[1] : ''; rest = rest.replace(/\[[^\]]*\]/, '').trim();
      cur = { n: segs.length, t0, t1, place, title: rest, body: [], heading: raw.trim() }; segs.push(cur); continue;
    }
    if (h && hasH2 && h[1].length === 1) { title = h[2].trim(); continue; }
    if (cur) cur.body.push(raw); else if (raw.trim()) intro.push(raw);
  }
  for (const s of segs) {
    const f = { camera: '', lines: '', avoid: '', sound: '', mood: '', talk: '' }, desc = [];
    for (const l of s.body) {
      const m = l.match(/^\s*[-*]?\s*(ক্যামেরা|camera|লাইন|lines?|না\s*দেখাও|দেখাবে\s*না|avoid|শব্দ|সাউন্ড|sound|মুড|mood|কথা\s*বলার\s*ধরন|talk)\s*[:：]\s*(.*)$/i);
      if (m) {
        const k = m[1].toLowerCase();
        if (k.startsWith('ক্যামেরা') || k === 'camera') f.camera += ' ' + m[2];
        else if (/^lines?$|^লাইন$/.test(k)) f.lines = m[2];
        else if (/avoid|দেখাও|দেখাবে/.test(k)) f.avoid += ' ' + m[2];
        else if (/sound|শব্দ|সাউন্ড/.test(k)) f.sound += ' ' + m[2];
        else if (/talk|কথা/.test(k)) f.talk = m[2];
        else f.mood = m[2];
      } else desc.push(l);
    }
    s.text = desc.join(' ').replace(/\s+/g, ' ').trim(); s.f = f; delete s.body;
  }
  return { segs, title, intro: intro.join('\n') };
}

// ------------------------------------------------------------------ voice ---
function loadVoice(dir) {
  const TR = require('./transcript'), start = require('./start');
  let json, srt, audio, from = '';
  const spFile = path.join(dir, 'screenplay.json');
  if (fs.existsSync(spFile)) {
    try {
      const v = JSON.parse(fs.readFileSync(spFile, 'utf8')).voice;
      if (v) {
        const r = (f) => f && path.resolve(dir, f);
        audio = r(v.audio); json = r(v.transcript); srt = r(v.srt); from = 'screenplay.json';
        if (!json && srt) { json = srt; srt = undefined; }
      }
    } catch { /* the folder files are used */ }
  }
  if (!json) { const f = start.findFiles(dir); audio = f.voice; json = f.json ?? f.srt; srt = f.json ? f.srt : undefined; from = 'folder'; }
  if (!json) throw new Error(`no voice text found next to visual.md (a .srt or .json is needed): ${dir}`);
  const { SENTS, info } = TR.resolve({ transcript: json, srt, baseDir: dir });
  return { SENTS, info, audio, json, srt, from };
}

// ------------------------------------------------------------------ draft scaffold ---
/** Infer gender/age/outfit/bodyProfile hints from a speaker label or sample text. */
function guessCharSpec(spk, label, sample = '', idx = 0) {
  const txt = normBn(`${label ?? ''} ${sample}`);
  const isFemale = /দাদি|নানি|মা\b|আম্মু|বোন|মেয়ে|আপু|স্ত্রী|বউ|মহিলা|নারী|female|woman|girl|mother|sister/i.test(txt);
  const isElder = /দাদু|দাদি|নানা|নানি|বৃদ্ধ|পুঁথি|বিশারদ|চাচা|elder|old/i.test(normBn(label ?? ''));
  const isChild = /শিশু|বাচ্চা|কিশোর|ছোট\s*ছেলে|ছোট\s*মেয়ে|child|kid/i.test(normBn(label ?? ''));
  const age = isElder ? 'elder' : isChild ? 'child' : (idx % 2 === 0 ? 'adult' : 'middle');
  const outfitsM = [['panjabi_lungi', 'cream', 'green'], ['panjabi_pajama', 'white', 'white'], ['shirt_pants', 'blue', 'navy'], ['lungi_shirt', 'maroon', 'navy'], ['tshirt_pants', 'brown', 'black']];
  const outfitsF = [['sharee', 'white', 'white'], ['salwar_kameez', 'maroon', 'cream'], ['frock', 'pink', 'white']];
  const pick = isFemale ? outfitsF[idx % outfitsF.length] : outfitsM[idx % outfitsM.length];
  const id = spk === 0 ? 'narrator_char' : `spk${spk}`;
  const spec = {
    id, name: label ?? `বক্তা ${spk}`, speaker: spk,
    gender: isFemale ? 'female' : 'male', age,
    outfit: { type: pick[0], colors: { top: pick[1], bottom: pick[2] } },
    description: `${label ?? ''} ${sample.slice(0, 60)}`.trim(),
  };
  let prof = 'default';
  try { prof = require('./body_profile').inferProfile(spec); } catch { /* optional */ }
  return {
    id: spec.id, name: spec.name, speaker: spk, gender: spec.gender, age: spec.age,
    outfit: spec.outfit,
    ...(prof && prof !== 'default' ? { bodyProfile: prof } : {}),
    _todo: [`Review speaker ${spk} (${spec.name}): confirm id, name, age, gender, outfit, bodyProfile and description`],
  };
}

/** Build a check-safe screenplay.draft.json object from visual_plan.json data. */
function toDraftScreenplay(data, opts = {}) {
  const title = opts.title ?? data.title ?? path.basename(data.source ?? 'film', path.extname(data.source ?? ''));
  const hasVoice = !!(data.voice?.transcript || data.voice?.srt);
  const locMap = new Map();
  const scenes = [];
  const spkRows = Array.isArray(data.speakers) && data.speakers.length
    ? data.speakers
    : [...new Set((data.sentences ?? []).filter(s => !s.tag && s.spk !== undefined).map(s => s.spk))].sort((a, b) => a - b).map(spk => ({ spk, label: null }));
  const characters = opts.characters ?? (spkRows.length
    ? spkRows.map((row, idx) => {
      const sample = (data.sentences ?? []).filter(s => !s.tag && s.spk === row.spk).slice(0, 2).map(s => s.t).join(' ');
      return guessCharSpec(row.spk, row.label, sample, idx);
    })
    : [guessCharSpec(0, 'বক্তা ০', '', 0)]);
  const idBySpk = new Map(characters.filter(c => c.speaker !== undefined).map(c => [c.speaker, c.id]));
  const castId0 = characters[0]?.id ?? 'spk0';
  const MOOD_BY_EMO = { possessed: 'tense', scared: 'tense', worried: 'sparse', crying: 'sad', sad: 'sad', angry: 'tense', surprised: 'tense', happy: 'happy', excited: 'light', love: 'romantic', relieved: 'light' };

  for (const s of data.segments ?? []) {
    const locType = s.placeKey ?? 'village_home';
    const time = s.time ?? 'day';
    const locId = locType;
    if (!locMap.has(locId)) locMap.set(locId, { id: locId, type: locType, time, ...(s.envState ? { envState: s.envState } : {}) });
    const empty = !!s.noPeople;
    const segSpks = s.lines ? [...new Set((data.sentences ?? []).filter(x => !x.tag && x.i >= s.lines[0] && x.i <= s.lines[1] && x.spk !== undefined).map(x => x.spk))] : [];
    const activeIds = empty ? [] : [...new Set(segSpks.map(k => idBySpk.get(k)).filter(Boolean))];
    if (!empty && !activeIds.length) activeIds.push(castId0);
    const gap = Math.min(280, 960 / Math.max(1, activeIds.length - 1)), x0 = 960 - gap * (activeIds.length - 1) / 2;
    const cast = empty ? [] : activeIds.map((id, i) => `${id}@${Math.round(x0 + gap * i)}`);
    const primaryActor = activeIds[0] ?? null;
    const otherActor = activeIds[1] ?? null;
    const focalObj = (s.objects ?? []).find(o => o.insertable !== false && !o.handProp);
    const useInsert = focalObj && (s.shot === 'insert' || /ইনসার্ট|insert/i.test(`${s.title} ${s.text}`));
    const { doList, ideas } = empty ? { doList: [], ideas: [] } : bindActionHints(s.actionHints, { actor: primaryActor, other: otherActor, objects: s.objects, placeKey: locType });
    const beat = {
      ...(hasVoice && s.lines ? { lines: s.lines } : { dur: s.t && s.t[1] > s.t[0] ? +(s.t[1] - s.t[0]).toFixed(1) : 4 }),
      shot: empty ? 'wide' : useInsert ? 'insert' : (s.shot && s.shot !== 'insert' ? (s.shot === 'two' && activeIds.length < 2 ? 'full' : s.shot) : 'wide'),
      ...(s.move ? { move: s.move } : {}),
      ...(s.angle ? { angle: s.angle } : {}),
      ...(s.grade ? { grade: s.grade } : {}),
      ...(s.emotion && !empty ? { emotion: s.emotion } : {}),
      ...(s.talk && s.talk !== 'normal' && !empty ? { talk: s.talk } : {}),
      ...(s.emotion === 'possessed' && primaryActor ? { possessed: [primaryActor] } : {}),
      ...(s.envState ? { envState: s.envState } : {}),
      ...(useInsert ? { insert: focalObj.insert === 'money' ? { type: 'money', value: '…' } : focalObj.insert === 'letter' ? { type: 'letter' } : focalObj.insert === 'clock' ? { type: 'clock' } : { type: 'object', prop: focalObj.prop, ...(focalObj.opts ?? {}) } } : {}),
      ...(s.sfx?.length ? { sfx: s.sfx } : {}),
      ...(s.silenceDrop ? { silenceDrop: true } : {}),
      ...(s.voiceFx ? { voiceFx: s.voiceFx } : {}),
      do: useInsert ? [] : doList,
      ...(ideas.length ? { _idea: ideas } : {}),
      ...(s.warnings?.length ? { _warn: s.warnings } : {}),
      ...(s.substitutions?.length ? { _sub: s.substitutions } : {}),
      ...(s.notShown?.length ? { _notShown: s.notShown } : {}),
      _planSection: s.n + 1,
    };
    const mood = MOOD_BY_EMO[s.emotion] ?? (s.memory ? 'memory' : 'theme');
    const prev = scenes[scenes.length - 1];
    const sameCast = prev && JSON.stringify(prev.cast) === JSON.stringify(cast);
    if (prev && prev.location === locId && prev.time === time && !!prev.memory === !!s.memory && sameCast && !s.envState) {
      prev.beats.push(beat);
    } else {
      scenes.push({
        location: locId, time, mood,
        ...(s.memory ? { memory: true } : {}),
        ...(s.envState ? { envState: s.envState } : {}),
        cast,
        _todo: [`Review scene location/cast/acting for visual.md section ${s.n + 1}`],
        beats: [beat],
      });
    }
  }

  return {
    title,
    plan: opts.planFile ?? 'visual_plan.json',
    autoSound: true,
    autoSplit: true,
    _todo: ['Auto-scaffolded from visual_plan.json. Verify characters, speakers, every _idea and _warn, then remove all _todo before rendering.'],
    ...(hasVoice ? { voice: { ...(data.voice.audio ? { audio: data.voice.audio } : {}), ...(data.voice.transcript ? { transcript: data.voice.transcript } : {}), ...(data.voice.srt ? { srt: data.voice.srt } : {}) } } : {}),
    characters,
    locations: [...locMap.values()],
    scenes,
  };
}

// ------------------------------------------------------------------ plan ---
function plan({ file, out, scaffold = false }) {
  const md = fs.readFileSync(file, 'utf8'), dir = path.dirname(path.resolve(file));
  const { segs, title } = parse(md);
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
    const per = spoken.length / segs.length;
    segs.forEach((s, k) => { if (!s.lines) { const a = Math.round(k * per), z = Math.max(a, Math.round((k + 1) * per) - 1); s.lines = [spoken[a]?.i, spoken[z]?.i]; s.auto = true; } });
  } else {
    segs.forEach((s) => { if (s.t0 === null && !s.lines) notes.push(`অংশ ${s.n + 1} ("${s.title || s.heading}") সময় নেই: কোনো লাইন পেল না। সময় বা \`লাইন: ৩-৫\` দিন`); });
    const T = segs.filter(s => s.t0 !== null).sort((a, b) => a.t0 - b.t0);
    for (let k = 0; k < T.length; k++) {
      const s = T[k], a = T[k].t0, z = T[k + 1] ? T[k + 1].t0 : Infinity;
      if (s.t1 !== null && s.t1 <= s.t0) notes.push(`অংশ ${s.n + 1}: শেষ সময় শুরুর আগে`);
      if (T[k + 1] && s.t1 !== null && s.t1 - T[k + 1].t0 > 0.5) notes.push(`অংশ ${s.n + 1} ও ${T[k + 1].n + 1} সময়ে মিলে যাচ্ছে (${clock(s.t1)} > ${clock(T[k + 1].t0)})`);
      if (T[k + 1] && s.t1 !== null && T[k + 1].t0 - s.t1 > 1.5) notes.push(`অংশ ${s.n + 1} আর ${T[k + 1].n + 1}-এর মাঝে ${(T[k + 1].t0 - s.t1).toFixed(1)} সেকেন্ডের ফাঁক: এই সময়ের কথাগুলো আগের অংশে ধরা হয়েছে`);
      const first = k === 0 ? -Infinity : a;
      if (!s.lines) { const L = spoken.filter(x => mid(x) >= first && mid(x) < z); s.lines = L.length ? [L[0].i, L[L.length - 1].i] : null; }
      if (k === 0 && a - (spoken[0]?.s ?? 0) > 1.5) notes.push(`প্রথম অংশ ${clock(a)}-এ শুরু, কিন্তু কথা শুরু ${clock(spoken[0].s)}-এ: আগের কথা প্রথম অংশে ধরা হয়েছে`);
    }
  }
  if (spoken.length && total && segs.some(s => s.t0 !== null && s.t0 > total + 0.5)) notes.push(`কিছু অংশের সময় ভয়েসের শেষের (${clock(total)}) পরে`);

  // ---- smart-map every section
  const spokenOf = (s) => s.lines ? spoken.filter(x => x.i >= s.lines[0] && x.i <= s.lines[1]) : [];
  for (const s of segs) {
    const words = spokenOf(s).map(x => x.t).join(' ');
    const vis = normBn(`${s.title} ${s.text}`);
    s.words = words; s.warnings = []; s.substitutions = [];
    s.noPeople = NO_PEOPLE_RE.test(vis) || NO_PEOPLE_RE.test(normBn(s.f.avoid));

    // things / props
    s.objects = inferProps(vis);
    const seen = new Set(s.objects.map(o => o.prop));
    if (seen.has('pc_tower_old') && seen.has('futuristic_pc')) s.warnings.push('একই অংশে পুরনো আর আধুনিক পিসি দুটোই আছে: দুটো ইনসার্ট আলাদা বিটে দেখানো হবে');
    s.heardOnly = [];
    for (const th of THINGS) if (!seen.has(th.prop) && th.re.test(normBn(words))) s.heardOnly.push(th.name);

    // people: only the visual text decides who is on screen
    const wordsN = normBn(words), avoidN = normBn(s.f.avoid);
    const said = [...new Set((wordsN.match(KIN) ?? []))], written = new Set((vis.match(KIN) ?? []));
    s.notShown = []; s.people = [];
    for (const w of said) { const base = w.replace(/(ের|কে|র|রা|দের)$/, ''); if (s.noPeople || ![...written].some(x => x.startsWith(base)) || KIN_NOT(base).test(vis + ' ' + avoidN)) s.notShown.push(w); }
    if (!s.noPeople) for (const w of written) if (!KIN_NOT(w.replace(/(ের|কে|র|রা|দের)$/, '')).test(vis)) s.people.push(w);
    for (const w of (avoidN.match(KIN) ?? [])) if (!s.notShown.includes(w)) s.notShown.push(w);

    // realism and engine limits
    for (const r of REALISM) if (r.re.test(vis)) { s.warnings.push(`অবাস্তব: ${r.why}`); s.substitutions.push({ asked: (vis.match(r.re) ?? [''])[0], used: r.use, why: r.why }); }
    for (const c of CANNOT) if (c.re.test(vis)) s.substitutions.push({ asked: c.what, used: c.use, why: 'ইঞ্জিন এটা আঁকতে পারে না' });

    // camera, feeling, place, envState, actions, sound
    const cam = inferCamera(s.f.camera, s.title, vis);
    s.shot = cam.shot; s.move = cam.move; s.angle = cam.angle; s.memory = cam.memory; s.grade = cam.grade;
    const em = inferEmotion(vis, s.f.mood);
    s.emotion = em.emotion; s.talk = s.f.talk.trim() || em.talk;
    s.time = (TIME_WORDS.find(([r]) => r.test(normBn(`${s.place} ${s.title} ${vis}`))) ?? [])[1] ?? null;
    s.placeKey = inferLocation(vis, `${s.place} ${s.title}`);
    s.envState = inferEnvState(vis, s.placeKey);
    const act = inferActions(vis);
    s.actions = act.actions; s.actionHints = act.actionHints; s.splitRecommended = act.splitRecommended;
    const snd = inferSound(vis, s.f.sound);
    s.sound = s.f.sound.trim(); s.sfx = snd.sfx; s.silenceDrop = snd.silenceDrop; s.voiceFx = snd.voiceFx;
    if (s.objects.some(o => o.insertable !== false && !o.handProp) && !s.shot) s.shot = 'insert';
    if (s.noPeople && !s.shot) s.shot = 'wide';
    if (!s.lines) s.warnings.push('এই অংশে কোনো কথা পড়েনি (লাইন নেই): কথাহীন দৃশ্য হলে বিটে `dur` দিতে হবে');
  }
  const covered = new Set(); segs.forEach(s => { if (s.lines) for (let i = s.lines[0]; i <= s.lines[1]; i++) covered.add(i); });
  const missing = spoken.filter(x => !covered.has(x.i)).map(x => x.i);
  if (missing.length) notes.push(`কোনো অংশে পড়েনি এমন কথা: ${missing.join(', ')}`);

  const spkIds = [...new Set(spoken.map(s => s.spk))].sort((a, b) => a - b);
  const speakers = spkIds.map(spk => ({ spk, label: V.info?.labels?.[spk] ?? null }));
  const data = {
    source: path.basename(file), hash: sha(md), title: title ?? null,
    voice: { audio: V.audio ? path.basename(V.audio) : null, transcript: path.basename(V.json), srt: V.srt ? path.basename(V.srt) : null, from: V.from },
    total: +total.toFixed(2),
    speakers,
    sentences: SENTS.map((s, i) => ({ i, spk: s.spk, s: +s.s.toFixed(2), e: +s.e.toFixed(2), t: s.tag ? `[${s.tag}]` : s.t, tag: !!s.tag })),
    notes,
    segments: segs.map(s => ({
      n: s.n, title: s.title, t: s.t0 === null ? null : [s.t0, s.t1], lines: s.lines,
      place: s.place, placeKey: s.placeKey, time: s.time,
      shot: s.shot, move: s.move, angle: s.angle, memory: s.memory, grade: s.grade, noPeople: s.noPeople,
      emotion: s.emotion, talk: s.talk, envState: s.envState,
      objects: s.objects, people: s.people, notShown: s.notShown, heardOnly: s.heardOnly,
      actions: s.actions, actionHints: s.actionHints, splitRecommended: s.splitRecommended,
      sound: s.sound, sfx: s.sfx, silenceDrop: s.silenceDrop, voiceFx: s.voiceFx,
      text: s.text, words: s.words, warnings: s.warnings, substitutions: s.substitutions, autoLines: !!s.auto,
    })),
  };
  const dest = path.resolve(out ?? dir); fs.mkdirSync(dest, { recursive: true });
  fs.writeFileSync(path.join(dest, 'visual_plan.json'), JSON.stringify(data, null, 1));
  fs.writeFileSync(path.join(dest, 'visual_plan.md'), report(data));
  let scaffoldPath = null;
  if (scaffold) {
    const sp = toDraftScreenplay(data, { planFile: 'visual_plan.json' });
    const target = fs.existsSync(path.join(dest, 'screenplay.json')) ? 'screenplay.draft.json' : 'screenplay.json';
    scaffoldPath = path.join(dest, target);
    fs.writeFileSync(scaffoldPath, JSON.stringify(sp, null, 2));
  }
  return { data, dest, scaffoldPath };
}

function report(d) {
  const L = [`# ভিজুয়াল প্ল্যান${d.title ? ' — ' + d.title : ''}`, '', `উৎস: \`${d.source}\` · ভয়েস ${clock(d.total)} · ${d.segments.length}টি অংশ`, '', '> সময় = ভয়েস-ফাইলের সময়। লাইন-নম্বর ইঞ্জিনের নিজের গণনা (`screenplay.json`-এর `lines`-এ এটাই বসে)।', ''];
  if (d.notes.length) L.push('## নোট', ...d.notes.map(n => `- ⚠ ${n}`), '');
  for (const s of d.segments) {
    L.push(`## অংশ ${s.n + 1}${s.t ? ` · ${clock(s.t[0])}–${s.t[1] === null ? '' : clock(s.t[1])}` : ''}${s.title ? ' · ' + s.title : ''}`, '',
      `- **লাইন:** ${s.lines ? (s.lines[0] === s.lines[1] ? s.lines[0] : `${s.lines[0]}–${s.lines[1]}`) : '—'}${s.autoLines ? ' (অনুমানে ভাগ করা)' : ''}`,
      ...(s.words ? [`- **কথা:** “${s.words.length > 160 ? s.words.slice(0, 160) + '…' : s.words}”`] : []),
      `- **চাওয়া ছবি:** ${s.text || '—'}`,
      `- **জায়গা/সময়:** ${s.place || '—'}${s.placeKey ? ` → লোকেশন ধরন \`${s.placeKey}\`` : ''}${s.time ? `, \`${s.time}\`` : ''}${s.memory ? ', `memory`' : ''}${s.noPeople ? ', `noPeople`' : ''}`,
      `- **ক্যামেরা:** ${s.shot ? '`' + s.shot + '`' : 'ইঞ্জিন/AI ঠিক করবে'}${s.move ? `, \`${s.move}\`` : ''}${s.angle ? `, \`angle: ${s.angle}\`` : ''}${s.grade ? `, \`grade: ${s.grade}\`` : ''}`,
      `- **আবেগ/কথার ধরন:** ${s.emotion ? '`' + s.emotion + '`' : 'neutral'}, \`talk: ${s.talk}\``);
    if (s.envState) L.push(`- **envState:** \`${JSON.stringify(s.envState)}\``);
    if (s.objects.length) L.push(`- **বস্তু (প্রপ, চরিত্র নয়):** ${s.objects.map(o => `${o.name} → \`${o.prop}\`${o.handProp ? ' (হাতে)' : o.insertable === false ? ' (দৃশ্যে)' : ''}${Object.keys(o.opts).length ? ' ' + JSON.stringify(o.opts) : ''}`).join('; ')}`);
    if (s.people.length) L.push(`- **পর্দায় থাকবে:** ${s.people.join(', ')}`);
    if (s.notShown.length) L.push(`- **কথায় আছে, কিন্তু দেখানো হবে না:** ${s.notShown.join(', ')}`);
    if (s.heardOnly.length) L.push(`- কথায় এসেছে, ভিজুয়ালে লেখেননি (ঐচ্ছিক): ${s.heardOnly.join(', ')}`);
    if (s.actions.length) L.push(`- **ক্রিয়ার ইঙ্গিত:** ${s.actions.map(a => '`' + a + '`').join(' ')}${s.splitRecommended ? ' _(সাব-বিট স্প্লিট বাঞ্ছনীয়)_' : ''}`);
    if (s.sfx?.length || s.silenceDrop || s.voiceFx) L.push(`- **সাউন্ড/ভয়েস FX:** ${[s.sfx?.length ? `sfx=[${s.sfx.join(', ')}]` : '', s.silenceDrop ? 'silenceDrop' : '', s.voiceFx ? `voiceFx=${s.voiceFx}` : ''].filter(Boolean).join(' · ')}`);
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
      if (!shown && o.insertable !== false) W(`${label} asks to see ${o.name} (\`${o.prop}\`): no beat of this part has it as an insert or in the hands`);
      else if (shown && o.opts && Object.keys(o.opts).length) { const ok = mine.some(x => x.b.insert?.prop === o.prop && Object.entries(o.opts).every(([k, v]) => x.b.insert[k] === v)); if (!ok && mine.some(x => x.b.insert?.prop === o.prop)) W(`${label}: ${o.name} should be drawn with ${JSON.stringify(o.opts)} (insert option), it is not`); }
    }
    if (s.move && s.move.startsWith('drone_pan') && !mine.some(x => String(x.b.move ?? '').startsWith('drone_pan'))) {
      H(`${label} asks for "${s.move}": consider adding "move": "${s.move}" on its establishing beat`);
    }
    if (s.envState && Object.keys(s.envState).length) {
      const hasEs = mine.some(x => x.b.envState || x.sc.envState);
      if (!hasEs) H(`${label} implies envState ${JSON.stringify(s.envState)}: consider adding it on the scene/beat`);
    }
    if (s.silenceDrop && !mine.some(x => x.b.silenceDrop || [].concat(x.b.sfx ?? []).some(k => String(k).startsWith('silence_drop')))) {
      H(`${label} describes a sudden silence: consider adding "silenceDrop": true`);
    }
    if (s.voiceFx && !mine.some(x => x.b.voiceFx === s.voiceFx)) {
      H(`${label} describes "${s.voiceFx}" voice delivery: consider adding "voiceFx": "${s.voiceFx}"`);
    }
    for (const w of s.notShown ?? []) {
      const base = w.replace(/(ের|কে|র|রা|দের)$/, '');
      for (const ch of SP.characters ?? []) {
        const id = `${ch.id} ${ch.name ?? ''} ${ch.description ?? ''}`; if (!new RegExp(base, 'i').test(id) && !KIN_EN(base).test(id)) continue;
        if (mine.some(x => x.b.by === ch.id || (x.sc.cast ?? []).some(c => String(c).split('@')[0] === ch.id))) E(`${label}: "${w}" is only spoken about, not to be shown, but the character "${ch.id}" is on screen in this part`);
      }
    }
  }
  const things = D.segments.flatMap(s => s.objects ?? []);
  const WORDS = /\b(pc|ram|gpu|monitor|computer|laptop|keyboard|card|phone)\b|পিসি|র‍্যাম|র্যাম|কম্পিউটার|মনিটর|গ্রাফিক্স/i;
  for (const ch of SP.characters ?? []) { const nm = `${ch.id} ${(ch.name ?? '').replace(/[_-]/g, ' ')}`.replace(/_/g, ' '); if (things.length && WORDS.test(nm) && !/friend|user|owner|gamer/i.test(nm)) E(`character "${ch.id}" is a THING (${nm.trim()}): show things as an \`insert\` prop (ram_stick, pc_tower_old, monitor …), not as a person`); }
  H('plan: ' + D.segments.length + ' sections, checked against ' + path.basename(pf));
}
const KIN_EN = (b) => ({ 'বাপ': /\b(?:father|dad|baap|abbu)\b/i, 'বাবা': /\b(?:father|dad|baba|abbu)\b/i, 'মা': /\b(?:mother|mom|ma|ammu)\b/i, 'আব্বু': /\b(?:father|abbu)\b/i, 'আম্মু': /\b(?:mother|ammu)\b/i, 'বন্ধু': /\b(?:friend|bondhu)\b/i, 'ভাই': /\b(?:brother|bhai)\b/i, 'বোন': /\bsister\b/i }[b] ?? /^$^/);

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
  const sheets = [], vert = P.OUT_H > P.OUT_W, per = 6, cols = vert ? 6 : 3, w = vert ? 300 : 480;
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

module.exports = {
  plan, parse, planCheck, approve, approved, needsReview, reviewFiles, report, hashOf,
  normBn, inferLocation, inferEnvState, inferSound, inferActions, inferEmotion, inferCamera, inferProps,
  bindActionHints, toDraftScreenplay,
};
