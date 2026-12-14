// Character presets — every character is just a parameter object for lib.character().
// Keep a character's object IDENTICAL across all shots (consistency). Vary only acting
// params per shot: expr, look, lookY, poseL/poseR, sit, walk, prop..., headTilt, lidAdd.
const { C } = require('./lib');

const P = {};
const def = (key, desc, o) => { P[key] = o; P[key].__desc = desc; };

// ---------- modern village family / job drama (episode 1 cast) ----------
def('RAKIB', 'young man 20s, unemployed hero, side-part hair, light stubble, blue collar shirt, dark trousers',
  { skin: '#ecb886', hair: 'sidePart', volume: 1.04, stubble: true, top: '#6a90b8', topDetail: 'collar', pocket: true, sleeve: '#6a90b8', bottom: 'pajama', pajama: '#454a57', torsoW: 52, lidAdd: 0.12, expr: 'neutral' });
def('RAKIB_FORMAL', 'same young man in white shirt + maroon tie (interview day)',
  { ...P.RAKIB, top: '#eef0f2', sleeve: '#eef0f2', tie: '#7a2b2b', collar: '#ffffff' });
def('BABA', 'father 55-65, grey side-part hair, grey mustache, wrinkles, white panjabi + blue checked lungi',
  { skin: C.skinOld, old: true, hair: 'sidePart', hairColor: '#cfc9bd', volume: 0.98, mustache: 'grey', browColor: '#a69f92', top: '#f1ece0', topLen: 66, sleeve: '#f1ece0', topDetail: 'placket', bottom: 'lungi', lungi: '#56698a', lungiLen: 40, torsoW: 52, lidAdd: 0.2, expr: 'neutral' });
def('AMMA', 'mother 50-65, white saree with blue border, white head cover, round glasses, hair bun',
  { skin: C.skinOld, old: true, glasses: true, headwear: 'hijabOld', hijabColor: C.white, bun: true, bunColor: '#7a6655', frontHair: '#8d7c6c', top: C.white, topDetail: 'sash', sash: '#ebe5d6', sleeve: C.white, bottom: 'skirt', skirt: C.white, border: '#4f7fb5', torsoW: 50, browColor: C.greyDark, expr: 'neutral' });
def('BON', 'little sister 10-14, pigtails with red ribbons, white school uniform with navy sash  (render at scale x0.82)',
  { skin: '#f2c592', hair: 'pigtails', ribbon: '#d0342c', top: '#f6f3ec', sleeve: '#f6f3ec', topLen: 40, flare: 10, topDetail: 'sash', sash: '#30508a', bottom: 'pajama', pajama: '#f6f3ec', torsoW: 46, R: 58, eyeSize: 1.08, expr: 'neutral', __scale: 0.82 });
def('CHACHA', 'judgmental relative / uncle 45-50, squircle head, big handlebar mustache, maroon panjabi, pot belly',
  { skin: '#e6ad76', headShape: 'squircle', hair: 'sidePart', volume: 1.1, mustache: 'handlebar', top: '#7d3a2c', sleeve: '#7d3a2c', topLen: 70, topDetail: 'placket', bottom: 'pajama', pajama: C.white, torsoW: 64, torsoBW: 66, R: 63, lidAdd: 0.15, expr: 'smug' });
def('BOSS', 'office interviewer / manager 40s, glasses, dark blazer, navy tie',
  { skin: '#efc08d', headShape: 'squircle', hair: 'short', glasses: true, top: '#f4f4f0', sleeve: '#3b404c', tie: '#2c3e66', collar: '#ffffff', vest: '#3b404c', bottom: 'pajama', pajama: '#3b404c', torsoW: 58, lidAdd: 0.1, expr: 'neutral' });
def('STRANGER', 'mysterious man (ALWAYS drawn as silhouette), cap, dark jacket',
  { skin: '#c99a6a', hair: 'short', headwear: 'cap', capColor: '#22252c', top: '#262a33', sleeve: '#262a33', bottom: 'pajama', pajama: '#1d2027', torsoW: 56, expr: 'neutral', lidAdd: 0.35, __silhouette: true });
def('FRIEND_JOB', 'young office worker, white shirt green tie, happy',
  { skin: '#eebd8a', hair: 'sidePart', top: '#ffffff', sleeve: '#ffffff', tie: '#2f6b45', collar: '#ffffff', bottom: 'pajama', pajama: '#2f333c', expr: 'happy' });
def('GROOM', 'groom, cream sherwani', { skin: '#efbf8c', hair: 'sidePart', top: '#e9d9b0', sleeve: '#e9d9b0', topLen: 40, topDetail: 'placket', bottom: 'pajama', pajama: '#f4efe3', expr: 'happy' });
def('BRIDE', 'bride, red orna + red dress', { skin: '#f2c592', headwear: 'hijab', hijabColor: '#c8283a', frontHair: C.hair, top: '#b5202f', sleeve: '#b5202f', topLen: 14, flare: 18, torsoW: 48, expr: 'happy' });
def('FRIEND_BIKE', 'young man black shirt blue jeans', { skin: '#dfa877', hair: 'short', top: '#2d2f36', sleeve: '#2d2f36', topDetail: 'collar', bottom: 'pajama', pajama: '#3d5e8c', expr: 'happy', look: 0.6 });

// ---------- migrant / village drama cast (character sheets) ----------
def('ABBA_OLD', 'very old father 65+, bald with grey side tufts, long grey beard, sleeveless ganji, green checked lungi',
  { skin: C.skinOld, old: true, hair: 'bald', beard: 'grey', mustache: 'grey', browColor: C.greyDark, lidAdd: 0.15, top: C.offWhite, topDetail: 'ganji', sleeve: 'skin', bottom: 'lungi', lungi: '#5d7d4c', torsoW: 50, expr: 'sad' });
def('SUJON', 'migrant worker 25-30, red-white gamchha headband, full black beard, grey-brown kameez, blue checked lungi',
  { skin: '#e3ad78', hair: 'short', headwear: 'headband', beard: 'black', beardLen: 26, top: '#8a7f6a', topDetail: 'placket', bottom: 'lungi', lungi: '#4f6475', torsoW: 54, expr: 'neutral', lidAdd: 0.1 });
def('RINA', 'young wife 20-25, red orna/hijab, long black braid, red kameez',
  { skin: C.skin, headwear: 'hijab', hijabColor: '#b93a4b', hair: 'braid', top: '#a52f3c', sleeve: '#a52f3c', topLen: 14, flare: 18, torsoW: 48, expr: 'sad', frontHair: C.hair });
def('RAJU', 'boy 10-12, curly hair, blue shirt, dark shorts  (render at scale x0.9)',
  { skin: C.skin, hair: 'curly', top: '#4d7fb8', sleeve: '#4d7fb8', bottom: 'shorts', shorts: '#3a3330', torsoW: 46, R: 57, expr: 'sad', lidAdd: 0.05, __scale: 0.9 });
def('DALAL', 'visa broker / trickster 35, squircle head, orange shirt, smug side-eye',
  { skin: '#e8b47e', hair: 'short', headShape: 'squircle', top: '#e0703a', sleeve: '#e0703a', bottom: 'shorts', shorts: '#3b322d', torsoW: 54, expr: 'smug', look: 0.8 });
def('MEMBER', 'union member / village politician 50, big hair, handlebar mustache, blush, white panjabi + red koti',
  { skin: '#f2c391', hair: 'sidePart', volume: 1.12, headShape: 'squircle', R: 65, mustache: 'handlebar', blush: true, top: C.white, topLen: 74, vest: '#b83a32', sleeve: C.white, bottom: 'pajama', pajama: C.white, torsoW: 64, torsoBW: 62, expr: 'smug', lidAdd: 0.1 });
def('KAFEEL', 'Arab sponsor / employer 45, white keffiyeh + thobe, black beard, angry',
  { skin: '#e9b986', headwear: 'keffiyeh', beard: 'black', beardLen: 30, mustache: 'thin', top: C.white, topLen: 48, sleeve: C.white, torsoW: 56, flare: 8, expr: 'angry' });
def('CARGO', 'airport / office clerk 40, white tupi cap, thin mustache, grey-blue shirt',
  { skin: '#eebc88', hair: 'short', headwear: 'tupi', headShape: 'squircle', mustache: 'thin', top: '#6e8193', sleeve: '#6e8193', bottom: 'shorts', shorts: '#2f2a27', torsoW: 54, expr: 'neutral', look: -0.6 });

// ---------- modern, professional & community presets ----------
def('DOCTOR', 'female doctor 32, white coat over skyblue shirt, bun hair, glasses, calm',
  { skin: '#f4caa0', hair: 'bun', glasses: true, lashes: true, lips: '#9e3b43', top: '#cfe0f0', sleeve: '#fbfbfb', topDetail: 'collar', coat: '#fbfbfb', coatLen: 40, bottom: 'pajama', pajama: '#2c3e66', torsoW: 50, expr: 'neutral' });
def('NURSE', 'female nurse 26, white hijab, teal salwar kameez, gentle smile',
  { skin: '#f0c38e', headwear: 'hijab', hijabColor: '#f4efe3', frontHair: C.hair, lashes: true, lips: '#9e3b43', top: '#2f8a8a', sleeve: '#2f8a8a', topLen: 40, flare: 12, bottom: 'pajama', pajama: '#f4efe3', torsoW: 48, expr: 'happy' });
def('POLICE', 'police inspector 40, navy uniform, cap, badge, handlebar mustache, squircle head',
  { skin: '#ecb886', headShape: 'squircle', hair: 'short', headwear: 'cap', capColor: '#2c3e66', mustache: 'handlebar', top: '#3d4a6b', sleeve: '#3d4a6b', topDetail: 'collar', pocket: true, badge: true, belt: true, bottom: 'pajama', pajama: '#2f3a55', torsoW: 58, expr: 'neutral' });
def('IMAM', 'mosque imam 60, white tupi, long grey beard, white long panjabi',
  { skin: C.skinOld, old: true, hair: 'short', hairColor: '#cfc9bd', headwear: 'tupi', beard: 'grey', mustache: 'thin', browColor: '#a69f92', top: '#f4efe3', sleeve: '#f4efe3', topLen: 20, flare: 8, topDetail: 'placket', torsoW: 52, expr: 'neutral' });
def('TEACHER', 'school teacher 48, side-part hair, glasses, cream panjabi + brown pajama',
  { skin: '#e8b882', hair: 'sidePart', glasses: true, mustache: 'thin', top: '#e9d9b0', sleeve: '#e9d9b0', topLen: 68, topDetail: 'placket', bottom: 'pajama', pajama: '#5a3d28', torsoW: 54, expr: 'neutral' });
def('FREELANCER', 'urban young man 26, side-part hair, glasses, light stubble, teal t-shirt + navy jeans',
  { skin: '#f0c38e', hair: 'sidePart', glasses: true, stubble: true, top: '#2f8a8a', sleeve: '#2f8a8a', sleeveShort: true, bottom: 'pajama', pajama: '#2c3e66', torsoW: 52, expr: 'happy' });
def('CORPORATE_WOMAN', 'office woman 28, ponytail, glasses, maroon kameez + cream orna',
  { skin: '#f4caa0', hair: 'ponytail', glasses: true, lashes: true, lips: '#9e3b43', earrings: true, top: '#7d3a2c', sleeve: '#7d3a2c', topLen: 40, flare: 12, bottom: 'pajama', pajama: '#2c3e66', orna: '#e9d9b0', torsoW: 48, expr: 'neutral' });
def('FARMER', 'village farmer 38, bamboo mathal hat, sleeveless ganji, purple checked lungi',
  { skin: '#d9a46f', hair: 'short', headwear: 'mathal', top: '#f1ece0', sleeve: 'skin', topDetail: 'ganji', bottom: 'lungi', lungi: '#7a4c8a', lungiLen: 60, torsoW: 56, expr: 'neutral' });
def('SHOPKEEPER', 'tea-stall / shop owner 42, gamchha headband, skyblue shirt, lungi, friendly smile',
  { skin: '#e3ad78', hair: 'short', headwear: 'headband', mustache: 'thin', top: '#6a90b8', sleeve: '#6a90b8', topDetail: 'collar', bottom: 'lungi', lungi: '#3b7a5a', torsoW: 56, expr: 'happy' });
def('BABY', 'toddler / baby girl, bob hair, blush, pink baby wrap (render at scale x0.52)',
  { skin: '#f4caa0', hair: 'bob', blush: true, eyeSize: 1.15, top: '#e98aa8', sleeve: '#e98aa8', topLen: 20, flare: 10, torsoW: 40, R: 64, expr: 'happy', __scale: 0.52 });

// generic extras (crowds, candidates, villagers)
P.CAND = [
  { skin: '#e3ab78', hair: 'short', top: '#d9d4c4', sleeve: '#d9d4c4', topDetail: 'collar', bottom: 'pajama', pajama: '#3a3f4a', expr: 'worried' },
  { skin: '#f0c08c', hair: 'sidePart', glasses: true, top: '#9bb38a', sleeve: '#9bb38a', topDetail: 'collar', bottom: 'pajama', pajama: '#3a3f4a', expr: 'neutral', look: -0.5 },
  { skin: '#d9a06c', hair: 'curly', top: '#c58b5a', sleeve: '#c58b5a', topDetail: 'collar', bottom: 'pajama', pajama: '#2f333c', expr: 'sad' },
  { skin: '#ecb886', hair: 'short', headwear: 'tupi', top: '#ffffff', sleeve: '#ffffff', topLen: 60, bottom: 'pajama', pajama: '#ffffff', expr: 'neutral', look: 0.5 },
];
// strip meta keys before drawing
P.clean = (o) => { const c = { ...o }; for (const k of Object.keys(c)) if (k.startsWith('__')) delete c[k]; return c; };
P.list = () => Object.keys(P).filter(k => P[k] && P[k].__desc).map(k => ({ key: k, desc: P[k].__desc }));
module.exports = P;
