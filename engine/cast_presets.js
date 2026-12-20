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
  { skin: '#f2c592', hair: 'pigtails', ribbon: '#d0342c', top: '#f6f3ec', sleeve: '#f6f3ec', topLen: 40, flare: 10, topDetail: 'sash', sash: '#30508a', bottom: 'pajama', pajama: '#f6f3ec', torsoW: 46, R: 30, eyeSize: 1.08, expr: 'neutral', __scale: 0.82 });
def('CHACHA', 'judgmental relative / uncle 45-50, squircle head, big handlebar mustache, maroon panjabi, pot belly',
  { skin: '#e6ad76', headShape: 'squircle', hair: 'sidePart', volume: 1.1, mustache: 'handlebar', top: '#7d3a2c', sleeve: '#7d3a2c', topLen: 70, topDetail: 'placket', bottom: 'pajama', pajama: C.white, torsoW: 64, torsoBW: 66, R: 32, lidAdd: 0.15, expr: 'smug' });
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
  { skin: C.skin, hair: 'curly', top: '#4d7fb8', sleeve: '#4d7fb8', bottom: 'shorts', shorts: '#3a3330', torsoW: 46, R: 29, expr: 'sad', lidAdd: 0.05, __scale: 0.9 });
def('DALAL', 'visa broker / trickster 35, squircle head, orange shirt, smug side-eye',
  { skin: '#e8b47e', hair: 'short', headShape: 'squircle', top: '#e0703a', sleeve: '#e0703a', bottom: 'shorts', shorts: '#3b322d', torsoW: 54, expr: 'smug', look: 0.8 });
def('MEMBER', 'union member / village politician 50, big hair, handlebar mustache, blush, white panjabi + red koti',
  { skin: '#f2c391', hair: 'sidePart', volume: 1.12, headShape: 'squircle', R: 33, mustache: 'handlebar', blush: true, top: C.white, topLen: 74, vest: '#b83a32', sleeve: C.white, bottom: 'pajama', pajama: C.white, torsoW: 64, torsoBW: 62, expr: 'smug', lidAdd: 0.1 });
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
  { skin: '#f4caa0', hair: 'bob', blush: true, eyeSize: 1.15, top: '#e98aa8', sleeve: '#e98aa8', topLen: 20, flare: 10, torsoW: 40, R: 33, expr: 'happy', __scale: 0.52 });

// ---------- recurring family & comedy cast (distinct faces & color-coded outfits) ----------
def('HABLU', 'goofy funny boy, egg face, messy hair, big round eyes, broad nose, orange t-shirt + denim pants',
  { skin: '#ecb886', headShape: 'egg', hair: 'messy', eyeShape: 'round', eyeSize: 1.08, nose: 'broad', blush: true, top: '#e0703a', sleeve: '#e0703a', sleeveShort: true, bottom: 'pajama', pajama: '#3d5e8c', torsoW: 50, expr: 'happy' });
def('TUTUL', 'smart & curious inventor boy, tuft hair, almond eyes, square glasses, teal collared shirt + navy pants',
  { skin: '#f0c38e', hair: 'tuft', eyeShape: 'almond', glasses: 'square', browShape: 'thin', top: '#2f8a8a', sleeve: '#2f8a8a', topDetail: 'collar', pocket: true, bottom: 'pajama', pajama: '#2c3e66', torsoW: 48, expr: 'determined', __scale: 0.92 });
def('PINTU', 'clever mischievous boy, heart face, tuft hair, arched brows, red sweater + dark pants',
  { skin: '#e8b47e', headShape: 'heart', hair: 'tuft', browShape: 'arched', nose: 'button', top: '#c9352b', sleeve: '#c9352b', bottom: 'pajama', pajama: '#2f333c', torsoW: 48, expr: 'smug', __scale: 0.88 });
def('MOJLISH_DADU', 'storyteller grandfather, chubby warm face, bald white side tufts, round glasses, white mustache, brown sweater vest over white shirt',
  { skin: C.skinOld, old: true, headShape: 'chubby', hair: 'bald', hairColor: '#ebe7df', glasses: true, browColor: '#d4cfc4', browShape: 'bushy', nose: 'broad', mustache: 'grey', top: '#f4efe3', sleeve: '#f4efe3', topDetail: 'collar', vest: '#8c5a32', bottom: 'pajama', pajama: '#5a3d28', torsoW: 56, expr: 'happy' });
def('BODDA', 'grumpy-yet-kind grandfather, squircle face, bald grey tufts, bushy brows, long nose, handlebar mustache, olive panjabi + lungi',
  { skin: '#d9a46f', old: true, headShape: 'squircle', hair: 'bald', browShape: 'bushy', browColor: '#a69f92', nose: 'long', mustache: 'handlebar', top: '#7a7a45', sleeve: '#7a7a45', topLen: 68, topDetail: 'placket', bottom: 'lungi', lungi: '#4f6475', torsoW: 58, expr: 'annoyed' });
def('AKKEL_DADU', 'quirky problem-solver grandfather, egg face, half reading glasses, grey short hair, thin mustache, mustard panjabi + white pajama',
  { skin: '#e7b985', old: true, headShape: 'egg', hair: 'short', hairColor: '#cfc9bd', glasses: 'half', eyeShape: 'almond', mustache: 'grey', top: '#e9c24c', sleeve: '#e9c24c', topLen: 68, topDetail: 'placket', bottom: 'pajama', pajama: '#f4efe3', torsoW: 52, expr: 'smug' });
def('ADURI_DADI', 'affectionate grandmother, chubby face, white lowbun, round glasses, button nose, skyblue saree/cardigan with cream border',
  { skin: '#f0c38e', old: true, headShape: 'chubby', hair: 'lowbun', hairColor: '#ebe7df', glasses: true, nose: 'button', lashes: true, lips: '#b05a60', top: '#8fb8de', sleeve: '#8fb8de', topDetail: 'sash', sash: '#f4efe3', bottom: 'skirt', skirt: '#5b86b5', border: '#e9d9b0', torsoW: 52, expr: 'happy' });
def('GOLPU_DADI', 'fairy-tale & ghost-story grandmother, oval face, grey lowbun, ghomta, almond eyes, arched brows, maroon/lavender saree',
  { skin: C.skinOld, old: true, hair: 'lowbun', hairColor: '#cfc9bd', headwear: 'hijabOld', hijabColor: '#e8d8df', bun: true, bunColor: '#cfc9bd', frontHair: '#cfc9bd', eyeShape: 'almond', browShape: 'arched', glasses: true, lashes: true, top: '#7d3a2c', sleeve: '#7d3a2c', topDetail: 'sash', sash: '#e8d8df', bottom: 'skirt', skirt: '#7d3a2c', border: '#e9c24c', torsoW: 50, expr: 'talking' });
def('JHILMIL_MA', 'warm yet strict mother, heart face, halfup dark hair, almond eyes, red bindi, nosePin, green saree with red/gold border',
  { skin: '#ecb886', headShape: 'heart', hair: 'halfup', eyeShape: 'almond', lashes: true, lips: '#9e3b43', bindi: true, earrings: true, nosePin: true, top: '#3b7a5a', sleeve: '#3b7a5a', topDetail: 'sash', sash: '#c9352b', bottom: 'skirt', skirt: '#3b7a5a', border: '#e9c24c', torsoW: 48, expr: 'happy' });
def('KUHU_MA', 'modern smart mother, oval face, wavy dark-brown hair, almond eyes, square glasses, lavender kameez + purple scarf',
  { skin: '#f4caa0', hair: 'wavy', hairColor: '#3d2a1e', eyeShape: 'almond', glasses: 'square', lashes: true, lips: '#9e3b43', earrings: true, top: '#c8b6d6', sleeve: '#c8b6d6', topLen: 40, flare: 12, bottom: 'pajama', pajama: '#3b404c', orna: '#7a4c8a', torsoW: 48, expr: 'neutral' });
def('NIKHIL_BABA', 'calm & calculating father, jaw face, sidePart hair, square glasses, thin mustache, long nose, cream shirt + navy trousers',
  { skin: '#e8b882', headShape: 'jaw', hair: 'sidePart', glasses: 'square', mustache: 'thin', nose: 'long', top: '#f1ece0', sleeve: '#f1ece0', topDetail: 'collar', pocket: true, bottom: 'pajama', pajama: '#2c3e66', torsoW: 54, expr: 'neutral' });
def('BHULO_BABA', 'forgetful funny father, egg face, short hair, round glasses, full dark beard, skyblue shirt + khaki pants',
  { skin: '#ecb886', headShape: 'egg', hair: 'short', glasses: true, beard: 'black', beardLen: 12, mustache: 'thin', top: '#6a90b8', sleeve: '#6a90b8', topDetail: 'collar', bottom: 'pajama', pajama: '#b9a57a', torsoW: 54, expr: 'confused' });
def('TITLI', 'lively fashion-conscious sister, heart face, wavy hair, almond eyes, arched brows, earrings, magenta top + cream orna',
  { skin: '#f4caa0', headShape: 'heart', hair: 'wavy', eyeShape: 'almond', browShape: 'arched', lashes: true, lips: '#c0396b', earrings: true, top: '#c0396b', sleeve: '#c0396b', topLen: 38, flare: 12, bottom: 'pajama', pajama: '#2c3e66', orna: '#f4efe3', torsoW: 46, expr: 'excited' });
def('MISHTI', 'playful teasing elder sister, round face, ponytail with red ribbon, round eyes, button nose, blush, orange kameez + white salwar',
  { skin: '#f0c38e', hair: 'ponytail', ribbon: '#d0342c', eyeShape: 'round', nose: 'button', blush: true, lashes: true, lips: '#9e3b43', top: '#e0703a', sleeve: '#e0703a', topLen: 40, flare: 12, bottom: 'pajama', pajama: '#f4efe3', orna: '#e9c24c', torsoW: 46, expr: 'happy', __scale: 0.92 });
def('ROCKY_BHAI', 'wannabe-don elder brother, jaw face, messy hair, almond eyes, bushy brows, stubble, black jacket/shirt + blue jeans',
  { skin: '#e3ad78', headShape: 'jaw', hair: 'messy', eyeShape: 'almond', browShape: 'bushy', stubble: true, top: '#262a33', sleeve: '#262a33', topDetail: 'collar', bottom: 'pajama', pajama: '#3d5e8c', torsoW: 56, expr: 'smug' });
def('JONI', 'sleepy phone-addicted brother, oval face, flat hair, heavy eyelids, stubble, grey t-shirt + dark pants',
  { skin: '#ecb886', hair: 'flat', lidAdd: 0.35, eyeShape: 'almond', stubble: true, top: '#8a8f96', sleeve: '#8a8f96', sleeveShort: true, bottom: 'pajama', pajama: '#2f333c', torsoW: 52, expr: 'sleepy' });
def('GOLLA', 'chubby cute little kid, chubby face, short hair, big round eyes, button nose, blush, red sweater + dark shorts (render at scale x0.72)',
  { skin: '#f4caa0', headShape: 'chubby', hair: 'short', eyeShape: 'round', eyeSize: 1.14, nose: 'button', blush: true, top: '#c9352b', sleeve: '#c9352b', bottom: 'shorts', shorts: '#2f3a55', torsoW: 52, R: 31, expr: 'happy', __scale: 0.72 });
def('TIYA', 'cute outspoken little girl, chubby face, pigtails with red ribbons, big round eyes, button nose, blush, yellow frock (render at scale x0.70)',
  { skin: '#f4caa0', headShape: 'chubby', hair: 'pigtails', ribbon: '#d0342c', eyeShape: 'round', eyeSize: 1.14, nose: 'button', blush: true, top: '#e9c24c', sleeve: '#e9c24c', sleeveShort: true, topLen: 30, flare: 24, bottom: 'pajama', pajama: '#f4caa0', torsoW: 46, R: 30, expr: 'talking', __scale: 0.70 });
def('PUTU', 'serious-talking cute little boy, chubby face, tuft hair, round eyes, bushy brows, blush, blue t-shirt + dark shorts (render at scale x0.72)',
  { skin: '#f0c38e', headShape: 'chubby', hair: 'tuft', eyeShape: 'round', eyeSize: 1.1, browShape: 'bushy', nose: 'button', blush: true, top: '#4d7fb8', sleeve: '#4d7fb8', sleeveShort: true, bottom: 'shorts', shorts: '#3a3330', torsoW: 46, R: 30, expr: 'determined', __scale: 0.72 });
def('FHOTIK_CHACHA', 'nosy neighbor / uncle, squircle face, curly hair, broad nose, handlebar mustache, bushy brows, teal sweater over white collar',
  { skin: '#e3ad78', headShape: 'squircle', hair: 'curly', nose: 'broad', mustache: 'handlebar', browShape: 'bushy', top: '#2f8a8a', sleeve: '#2f8a8a', collar: '#ffffff', topDetail: 'collar', bottom: 'pajama', pajama: '#454a57', torsoW: 58, expr: 'smug' });
def('BHULU', 'pet orange tabby cat (animal preset, render at scale x0.75)',
  { __animal: true, species: 'cat', color: '#e69043', spots: '#b85a1c', __scale: 0.75 });
def('TOMMY', 'pet brown-spotted dog (animal preset, render at scale x0.85)',
  { __animal: true, species: 'dog', color: '#c88a4b', spots: '#5a381e', __scale: 0.85 });

// ---------- babies & toddlers by age (2m, 6m, 1y, 2y) ----------
def('BABY_2M', '2-month-old newborn baby, chubby cheeks, big round eyes, button nose, soft pink swaddle wrap (render at scale x0.42)',
  { skin: '#f4caa0', headShape: 'chubby', hair: null, eyeShape: 'round', eyeSize: 1.18, nose: 'button', blush: true, top: '#f6d5df', sleeve: '#f6d5df', topLen: 14, flare: 14, torsoW: 34, R: 35, expr: 'happy', __scale: 0.42 });
def('BABY_6M', '6-month-old baby, bald head (no hair), chubby cheeks, big round eyes, bare skin wearing only white Pampers diaper (render at scale x0.45)',
  { skin: '#f4caa0', headShape: 'chubby', hair: null, eyeShape: 'round', eyeSize: 1.18, nose: 'button', blush: true, top: '#f4caa0', sleeve: 'skin', bottom: 'shorts', shorts: '#fbf9f5', torsoW: 36, R: 35, expr: 'happy', __scale: 0.45 });
def('BABY_1Y', '1-year-old baby, chubby cheeks, bob hair, big round eyes, peach-yellow baby frock/tunic (render at scale x0.54)',
  { skin: '#f0c38e', headShape: 'chubby', hair: 'bob', eyeShape: 'round', eyeSize: 1.14, nose: 'button', blush: true, top: '#f6b868', sleeve: '#f6b868', sleeveShort: true, topLen: 28, flare: 14, bottom: 'shorts', shorts: '#d99643', torsoW: 42, R: 33, expr: 'excited', __scale: 0.54 });
def('BABY_2Y', '2-year-old toddler, chubby cheeks, curly hair, round eyes, skyblue t-shirt + denim shorts (render at scale x0.62)',
  { skin: '#f0c38e', headShape: 'chubby', hair: 'curly', eyeShape: 'round', eyeSize: 1.12, nose: 'button', blush: true, top: '#7aa6e0', sleeve: '#7aa6e0', sleeveShort: true, bottom: 'shorts', shorts: '#3d5e8c', torsoW: 45, R: 31, expr: 'happy', __scale: 0.62 });

// ---------- horror / mystery / rural thriller cast (distinct silhouettes & faces) ----------
def('MOKBUL', 'Mokbul Mia (kamla sardar / lead laborer) 50+, sun-baked coppery skin, lean muscular build, old faded red-white gamchha tied on head, dirty ganji, knotted earth-brown lungi (#7D5A44/#8E3B3B), stubble, worried pale stare, holds spade (kodal)',
  { skin: '#9e6847', headShape: 'egg', hair: 'short', hairColor: '#2a2420', headwear: 'headband', eyeShape: 'round', browShape: 'bushy', nose: 'broad', mustache: 'grey', stubble: true, lidAdd: 0.08, top: '#c9beab', topDetail: 'ganji', sleeve: 'skin', bottom: 'lungi', lungi: '#7D5A44', border: '#8E3B3B', lungiLen: 52, torsoW: 48, R: 29, expr: 'worried', prop: 'spade' });
def('HAKIM_CHACHA', 'Abdul Hakim Chacha (puthi scholar) 72-75, warm aged ivory skin, long white beard, white tupi, old round-framed glasses, loose warm-ivory panjabi (#E5DEC9), dark-wood shawl (#3B2F2F), grave wise anxious face',
  { skin: '#cfa277', old: true, headShape: 'oval', hair: 'short', hairColor: '#e2ddd2', headwear: 'tupi', glasses: true, glassesColor: '#4a3a2a', eyeShape: 'almond', browShape: 'bushy', browColor: '#c9c4b8', nose: 'long', beard: 'grey', beardLen: 36, mustache: 'grey', lidAdd: 0.22, top: '#E5DEC9', sleeve: '#E5DEC9', topLen: 68, topDetail: 'placket', orna: '#3B2F2F', bottom: 'pajama', pajama: '#d8cfb8', torsoW: 50, R: 30, expr: 'worried', prop: 'magic_book' });
def('BHAIRAB', 'Tantrik Bhairabnath (flashback very plump round-bellied occultist), heavy healthy build, wild messy hair, blood tilak on forehead, brown rudraksha neck mala, white cowrie wrist bracelets, coal-red eyes (#FF1E1E), pitch-black cloth (#08080A)',
  { skin: '#8c5e48', headShape: 'chubby', hair: 'messy', hairColor: '#171516', volume: 1.24, eyeShape: 'almond', eyeGlow: '#FF1E1E', browShape: 'bushy', browColor: '#1c181a', nose: 'broad', tilak: '#8a1414', mala: 'rudraksha', kori: true, beard: 'black', beardLen: 22, mustache: 'handlebar', top: '#08080A', sleeve: '#18181b', topLen: 64, topDetail: 'placket', orna: '#2B2D30', bottom: 'lungi', lungi: '#0d0d10', border: '#8a1414', torsoW: 68, torsoBW: 82, belly: 34, R: 33, expr: 'angry', __scale: 1.08 });
def('BHAIRAB_SHADOW', 'Tantrik Bhairabnath (present 9-ft dark smoke shadow entity), towering pitch-black silhouette (#08080A), ash-smoke edges (#2B2D30), blazing coal-red ember eyes (#FF1E1E), wide sinister jaw',
  { skin: '#08080A', headShape: 'jaw', hair: 'messy', hairColor: '#2B2D30', volume: 1.32, eyeGlow: '#FF1E1E', tilak: '#b81c1c', mala: 'bone', top: '#08080A', sleeve: '#141518', topLen: 72, orna: '#2B2D30', bottom: 'pajama', pajama: '#08080A', torsoW: 52, R: 31, expr: 'angry', __scale: 1.28 });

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
