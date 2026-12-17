// node examples/topics_test.js : sentences the listener must understand (engine/topics.js)
const { cues } = require('../engine/topics');
const T = [
  ['বাবা মারা গেছে।', 'death'], ['বাবা মারা যায়নি!', 'comfort'], ['চাকরিটা হয়ে গেছে।', 'good'], ['চাকরিটা হয়নি।', 'bad'], ['আমার চাকরিটা চলে গেছে।', 'bad'],
  ['এই অপয়া! বেলা হইল, এখনো চুলায় আগুন দেস নাই?', 'insult question'], ['আমার পোলাটারে খাইলি, এখন আমারেও খাবি!', 'insult'], ['আমি চোর না।', ''],
  ['চিন্তা করবেন না চাচা, সব ঠিক হয়ে যাবে।', 'comfort comfort'], ['কাঁদিস না মা।', 'comfort'], ['আমারে মাফ কইরা দিস মা।', 'sorry'], ['ক্ষমা করব না!', 'refuse'],
  ['ধন্যবাদ ভাই, অনেক উপকার করলেন!', 'thanks thanks'], ['এত সুন্দর কাজ!', 'praise'], ['এত সুন্দর কাজ!', '', 'angry'], ['আম্মা, খিদা লাগছে।', 'need'], ['আমার খিদা নাই রে।', ''],
  ['আব্বা… অনেক দূরে গেছে মা।', 'parting'], ['আমাদের জমিটা আর নেই।', 'bad'], ['একেকটা দেড় হাজার টাকা।', 'money'], ['এইসব চলব না।', 'refuse'], ['আব্বা কবে আসবে?', 'question'],
  ['আমি বৃত্তি পেয়েছি!', 'good'], ['তুমি কি পাস করেছ?', 'question'], ['সাবধান তারিক!', 'threat'], ['দাঁড়ান আপা!', 'listen'], ['আমি তোমাকে ভালোবাসি।', 'love'], ['আমি তোমাকে ভালোবাসি না।', ''],
  ['কাল বাজারে যাব।', ''], ['পাসপোর্টটা কোথায় রেখেছ?', 'question'], ['চোরাবালির গল্প বলি।', ''], ['মরিচের দাম কত?', 'question'], ['নৌকার পাল তুলে দাও।', ''],
];
let bad = 0;
for (const [s, want, emo] of T) { const got = cues(s.split(' '), emo).map((c) => c.kind).join(' '); if (got !== want) { bad++; console.log(`WRONG  "${s}" -> "${got}", expected "${want}"`); } }
console.log(`${T.length - bad}/${T.length} sentences understood`); process.exit(bad ? 1 : 0);
