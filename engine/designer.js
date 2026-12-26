// =====================================================================================
const { resolveProfile } = require('./body_profile');
//  CHARACTER DESIGNER — turns a plain-language design spec (written by the AI from the script)
//  into a lib.character() parameter object, so ANY cast can be built: elders, women, girls,
//  boys, babies, villagers, office people, doctors, police, imams… plus animals.
//
//  spec = {
//    id, name, kind: 'human'|'animal',
//    // human
//    gender: 'male'|'female', age: 'baby'|'child'|'teen'|'young'|'adult'|'middle'|'elder',
//    build: 'thin'|'normal'|'heavy', skin: 'fair'|'wheat'|'tan'|'brown'|'dark'|'#hex',
//    hair: { style, color },     // male: short sidePart flat curly bald | female: long bun lowbun ponytail braid bob pigtails
//    face: { beard: 'none'|'stubble'|'black'|'grey'|'short', mustache: 'none'|'thin'|'handlebar'|'grey', glasses, blush, freckles, lashes, lips, bindi, nosePin, earrings },
//    headwear: 'none'|'tupi'|'cap'|'gamchha'|'mathal'|'hat'|'hijab'|'ghomta'|'burqa'|'niqab'|'keffiyeh',
//    outfit: { type, colors: { top, bottom, accent, scarf } }, // types below
//    headShape: 'round'|'squircle'|'egg', props: ['stick'|'bag'|'phone'|'file'|'umbrella'...],
//    // animal
//    species: 'cow'|'goat'|'dog'|'cat'|'hen'|'duck'|'crow'|'buffalo'|'horse', color, spots
//  }
// =====================================================================================
const { C } = require('./lib');

const SKIN = { fair: '#f4caa0', wheat: '#f0c38e', tan: '#ecb886', brown: '#e3ad78', dark: '#d39c68', deep: '#c38a5a' };
const HAIRC = { black: C.hair, darkbrown: '#3d2a1e', brown: '#5a3d28', grey: '#cfc9bd', white: '#ebe7df', salt: '#8f8a82', henna: '#9a3d1e' };
const AGE = { // scale of the whole figure, realistic 1:6 head radius, torso width, eye size
  baby: { sc: 0.54, R: 32, tw: 44, eye: 1.12 }, child: { sc: 0.76, R: 29, tw: 48, eye: 1.06 }, teen: { sc: 0.92, R: 29, tw: 52, eye: 1.02 },
  young: { sc: 1, R: 30, tw: 56, eye: 1 }, adult: { sc: 1, R: 30, tw: 58, eye: 1 }, middle: { sc: 1, R: 31, tw: 62, eye: 1 }, elder: { sc: 0.97, R: 30, tw: 56, eye: 1 },
};
const AGE_ALIAS = { kid: 'child', teenager: 'teen', old: 'elder', aged: 'elder', 'middle-aged': 'middle', middle_aged: 'middle', infant: 'baby' };
const hex = (c, map, d) => !c ? d : c.startsWith('#') ? c : (map[c] ?? d);
const NAMED = { white: '#f4efe3', offwhite: '#f1ece0', cream: '#e9d9b0', black: '#1f1d22', navy: '#2c3e66', blue: '#5b86b5', skyblue: '#8fb8de', red: '#b5323a', maroon: '#7d3a2c', pink: '#d06b8f', magenta: '#c0396b', orange: '#e0703a', yellow: '#e9c24c', green: '#3b7a5a', olive: '#7a7a45', teal: '#2f8a8a', purple: '#7a4c8a', brown: '#7b4d2f', grey: '#8a8f96', khaki: '#b9a57a' };
const col = (c, d) => !c ? d : c.startsWith('#') ? c : (NAMED[c] ?? d);

// outfit types -> lib params. colors: top, bottom, accent (border/sash/tie/vest), scarf (orna/pallu)
const OUTFIT = {
  lungi_shirt:     (c) => ({ top: col(c.top, '#6a90b8'), sleeve: col(c.top, '#6a90b8'), topDetail: 'collar', bottom: 'lungi', lungi: col(c.bottom, '#56698a') }),
  lungi_ganji:     (c) => ({ top: col(c.top, '#f1ece0'), sleeve: 'skin', topDetail: 'ganji', bottom: 'lungi', lungi: col(c.bottom, '#5d7d4c') }),
  panjabi_lungi:   (c) => ({ top: col(c.top, '#f1ece0'), sleeve: col(c.top, '#f1ece0'), topLen: 66, topDetail: 'placket', bottom: 'lungi', lungi: col(c.bottom, '#56698a'), lungiLen: 40 }),
  panjabi_pajama:  (c) => ({ top: col(c.top, '#f4efe3'), sleeve: col(c.top, '#f4efe3'), topLen: 70, topDetail: 'placket', bottom: 'pajama', pajama: col(c.bottom, '#f4efe3'), ...(c.accent ? { vest: col(c.accent) } : {}) }),
  shirt_pants:     (c) => ({ top: col(c.top, '#6a90b8'), sleeve: col(c.top, '#6a90b8'), topDetail: 'collar', pocket: true, bottom: 'pajama', pajama: col(c.bottom, '#454a57'), ...(c.accent ? { tie: col(c.accent) } : {}) }),
  polo_pants:      (c) => ({ top: col(c.top, '#e9c46a'), sleeve: col(c.top, '#e9c46a'), sleeveShort: true, topDetail: 'collar', collar: col(c.accent, '#e76f51'), bottom: 'pajama', pajama: col(c.bottom, '#264653') }),
  waiter_apron:    (c) => ({ top: col(c.top, '#ffffff'), sleeve: col(c.top, '#ffffff'), topDetail: 'collar', apron: col(c.accent, '#1a1a1a'), bottom: 'pajama', pajama: col(c.bottom, '#1a1a1a') }),
  tshirt_pants:    (c) => ({ top: col(c.top, '#d0563a'), sleeve: col(c.top, '#d0563a'), sleeveShort: true, bottom: 'pajama', pajama: col(c.bottom, '#3d5e8c') }),
  argentina_jersey:(c) => ({ top: '#f8fafc', sleeve: '#74acdf', sleeveShort: true, topDetail: 'argentina_jersey', jerseyNum: c.number ?? '10', bottom: 'pajama', pajama: col(c.bottom, '#1e293b') }),
  suit:            (c) => ({ top: '#f4f4f0', sleeve: col(c.top, '#3b404c'), vest: col(c.top, '#3b404c'), tie: col(c.accent, '#2c3e66'), collar: '#ffffff', bottom: 'pajama', pajama: col(c.bottom ?? c.top, '#3b404c') }),
  school_boy:      (c) => ({ top: col(c.top, '#f4f4f0'), sleeve: col(c.top, '#f4f4f0'), sleeveShort: true, topDetail: 'collar', bottom: 'shorts', shorts: col(c.bottom, '#2c3e66') }),
  school_girl:     (c) => ({ top: col(c.top, '#f6f3ec'), sleeve: col(c.top, '#f6f3ec'), topLen: 40, flare: 10, topDetail: 'sash', sash: col(c.accent, '#30508a'), bottom: 'pajama', pajama: col(c.bottom, '#f6f3ec') }),
  frock:           (c) => ({ top: col(c.top, '#e9708f'), sleeve: col(c.top, '#e9708f'), sleeveShort: true, topLen: 30, flare: 26, bottom: 'pajama', pajama: 'skin' }),
  boy_kid:         (c) => ({ top: col(c.top, '#4d7fb8'), sleeve: col(c.top, '#4d7fb8'), sleeveShort: true, bottom: 'shorts', shorts: col(c.bottom, '#3a3330') }),
  saree:           (c) => ({ top: col(c.top, '#f4efe3'), sleeve: col(c.top, '#f4efe3'), topDetail: 'sash', sash: col(c.accent ?? c.top, '#f4efe3'), bottom: 'skirt', skirt: col(c.top, '#f4efe3'), border: col(c.accent, '#4f7fb5') }),
  salwar_kameez:   (c) => ({ top: col(c.top, '#c0396b'), sleeve: col(c.top, '#c0396b'), topLen: 40, flare: 12, bottom: 'pajama', pajama: col(c.bottom ?? c.top, '#c0396b'), orna: col(c.scarf, '#e9c24c') }),
  long_dress:      (c) => ({ top: col(c.top, '#a52f3c'), sleeve: col(c.top, '#a52f3c'), topLen: 14, flare: 18 }),
  burqa:           (c) => ({ top: col(c.top, '#1f1d22'), sleeve: col(c.top, '#1f1d22'), topLen: 6, flare: 20 }),
  thobe:           (c) => ({ top: col(c.top, '#f4efe3'), sleeve: col(c.top, '#f4efe3'), topLen: 48, flare: 8 }),
  doctor:          (c) => ({ top: col(c.top, '#cfe0f0'), sleeve: '#fbfbfb', topDetail: 'collar', coat: '#fbfbfb', coatLen: 40, bottom: 'pajama', pajama: col(c.bottom, '#3b404c') }),
  police:          (c) => ({ top: col(c.top, '#3d4a6b'), sleeve: col(c.top, '#3d4a6b'), topDetail: 'collar', pocket: true, badge: true, belt: true, bottom: 'pajama', pajama: col(c.bottom, '#2f3a55') }),
  farmer:          (c) => ({ top: col(c.top, '#f1ece0'), sleeve: 'skin', topDetail: 'ganji', bottom: 'lungi', lungi: col(c.bottom, '#7a4c8a'), lungiLen: 60 }),
  imam:            (c) => ({ top: col(c.top, '#f4efe3'), sleeve: col(c.top, '#f4efe3'), topLen: 20, flare: 8, topDetail: 'placket' }),
  baby_wrap:       (c) => ({ top: col(c.top, '#f2e6c8'), sleeve: col(c.top, '#f2e6c8'), topLen: 20, flare: 10 }),
};

/** a stable random number 0..1 from a name + a label: the same person always gets the same variation */
const vr = (id, k) => { let h = 2166136261; for (const ch of String(id) + '|' + k) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 10000; };
const pick = (id, k, arr) => arr[Math.floor(vr(id, k) * arr.length) % arr.length];

/** Infer fitting facial/body archetype from role, description, name, id & outfit (Bangla + English). */
function inferArchetype(spec, female, age) {
  const txt = `${spec.role ?? ''} ${spec.description ?? ''} ${spec.name ?? ''} ${spec.id ?? ''} ${spec.outfit?.type ?? ''}`.toLowerCase();
  const has = (re) => re.test(txt);
  if (has(/তান্ত্রিক|অশুভ|ভৈরব|ভূত|প্রেত|ডাকাত|গুণ্ডা|মাস্তান|ভিলেন|villain|tantrik|ghost|evil|thug|dacoit|killer|monster/)) {
    return { headShape: 'jaw', eyeShape: 'almond', browShape: 'bushy', nose: 'long', eyeSize: 0.96, frameAdd: 2 };
  }
  if (has(/নেতা|মেম্বার|দালাল|ধূর্ত|জমিদার|পুলিশ|politician|member|broker|dalal|smug|police|corrupt|landlord/)) {
    return { headShape: 'squircle', eyeShape: 'almond', browShape: 'arched', nose: 'broad', eyeSize: 0.98, frameAdd: 6 };
  }
  if (has(/পুঁথি|বিশারদ|শিক্ষক|অধ্যাপক|ডাক্তার|অফিসার|ম্যানেজার|scholar|teacher|professor|doctor|boss|manager|officer|clerk|judge|lawyer/)) {
    return { headShape: female ? 'oval' : 'egg', eyeShape: 'almond', browShape: 'thin', nose: 'long', eyeSize: 0.98, glasses: !female && age !== 'child' ? 'round' : undefined };
  }
  if (has(/কামলা|শ্রমিক|কৃষক|মাঝি|রিকশা|হেল্পার|জেলে|দিনমজুর|farmer|worker|laborer|kamla|rickshaw|boatman|fisherman|driver|helper/)) {
    return { headShape: 'egg', eyeShape: 'round', browShape: 'bushy', nose: 'broad', eyeSize: 1.0, skinPool: ['#b57a52', '#a86f49', '#c98e62', '#9e6847'] };
  }
  if (has(/মজার|হাস্যকর|পেটুক|দুষ্টু|হাবলু|বোকাসোকা|funny|comedy|goofy|chubby|joker|mischievous/)) {
    return { headShape: 'chubby', eyeShape: 'round', browShape: 'normal', nose: 'button', eyeSize: 1.08, frameAdd: 4 };
  }
  if (female && !['baby', 'child', 'elder'].includes(age)) {
    return { headShape: pick(spec.id, 'fhd', ['heart', 'oval', 'circle']), eyeShape: pick(spec.id, 'fey', ['almond', 'round']), browShape: pick(spec.id, 'fbr', ['arched', 'thin']), nose: pick(spec.id, 'fns', ['button', 'default']), eyeSize: +(0.98 + vr(spec.id, 'fesz') * 0.08).toFixed(2) };
  }
  if (age === 'child' || age === 'baby') {
    return { headShape: pick(spec.id, 'chd', ['chubby', 'circle', 'oval']), eyeShape: 'round', browShape: 'thin', nose: 'button', eyeSize: +(1.04 + vr(spec.id, 'cesz') * 0.08).toFixed(2) };
  }
  return null;
}

function design(spec) {
  if (spec.kind === 'animal') return { __animal: true, species: spec.species ?? 'goat', color: spec.color, spots: spec.spots, __scale: spec.scale ?? 1, __desc: spec.description ?? spec.species, __name: spec.name ?? spec.id, __id: spec.id };
  spec = { ...spec, age: AGE_ALIAS[spec.age] ?? spec.age };
  if (spec.age === 'toddler') { spec.age = 'child'; spec.scale = (spec.scale ?? 1) * 0.79; }
  const female = spec.gender === 'female';
  const age = AGE[spec.age] ? spec.age : 'adult', A = AGE[age];
  const old = age === 'elder';
  const o = { expr: 'neutral', gender: spec.gender, age };
  o.skin = hex(spec.skin, SKIN, old ? '#e7b985' : '#f0c38e');
  o.R = spec.headRadius ?? A.R;
  o.torsoW = A.tw + (spec.build === 'heavy' ? 12 : spec.build === 'thin' ? -4 : 0) + (female && age !== 'child' && age !== 'baby' ? -4 : 0);
  if (spec.build === 'heavy') o.torsoBW = o.torsoW + 4;
  if (A.eye !== 1) o.eyeSize = A.eye;
  if (old) { o.old = true; o.lidAdd = 0.18; }
  if (spec.headShape) o.headShape = spec.headShape;
  // hair
  const hair = spec.hair ?? {};
  let style = hair.style ?? (female ? (age === 'child' ? 'pigtails' : age === 'elder' ? 'lowbun' : 'long') : old ? 'bald' : age === 'baby' ? 'short' : 'sidePart');
  if (age === 'baby' && !hair.style) style = female ? 'bob' : 'short';
  if (!hair.style && spec.gender !== 'female' && !['baby', 'child', 'elder'].includes(age)) { // men: a short crop, a slick-back or a side part (fuller or with a quiff)
    const u = vr(spec.id, 'hairM'); style = u < 0.2 ? 'short' : u < 0.36 ? 'flat' : 'sidePart';
  }
  o.hair = style === 'none' ? null : style;
  if (spec.variety !== false && !spec.params && !hair.style && spec.gender !== 'female' && ['young', 'adult', 'middle'].includes(age) && style === 'sidePart' && vr(spec.id, 'longM') < 0.1) { o.hair = 'long'; o.hairLen = 1.1; o.fringe = false; }   // a few men wear their hair to the neck
  if (spec.variety !== false && !spec.params && !hair.style && spec.gender !== 'female' && age !== 'baby' && age !== 'child' && !old && style !== 'bald' && vr(spec.id, 'knot') < 0.12) o.topknot = true;   // a few men tie their hair in a top-knot
  const hc = hex(hair.color, HAIRC, old ? '#cfc9bd' : C.hair);
  if (hc !== C.hair) o.hairColor = hc;
  if (hair.volume) o.volume = hair.volume;
  // variety + story-role archetype: every character gets a distinct, role-appropriate face (explicit fields always win)
  const V = spec.variety !== false && !spec.params;
  const arch = V ? inferArchetype(spec, female, age) : null;
  if (V) {
    if (!hair.volume && !old) o.volume = +(0.98 + vr(spec.id, 'vol') * 0.26).toFixed(3);            // hair fuller or flatter; above 1.15 a quiff
    if (female && !hair.style && vr(spec.id, 'fringe') < 0.5) o.fringe = true;                       // some women have a fringe
    if (!spec.build && age !== 'baby' && age !== 'child') {                                          // body frame, a little wider or narrower + archetype offset
      const d = Math.round((vr(spec.id, 'frame') - 0.5) * 8) + (arch?.frameAdd ?? 0); o.torsoW = o.torsoW + d; if (o.torsoBW) o.torsoBW += d;
    }
    o.folds = 2 + Math.floor(vr(spec.id, 'folds') * 3);
    o.restSpread = [Math.round((vr(spec.id, 'restA') - 0.5) * 14), Math.round((vr(spec.id, 'restB') - 0.5) * 14)];  // the resting arms hang a little more in or out
    o.handScale = +(0.9 + vr(spec.id, 'hand') * 0.2).toFixed(3);                                             // hands a little bigger or smaller
    if (!spec.headShape) o.headShape = arch?.headShape ?? pick(spec.id, 'head2', ['oval', 'egg', 'squircle', 'jaw', 'chubby', 'heart']);
    if (!spec.skin && arch?.skinPool) o.skin = pick(spec.id, 'skn', arch.skinPool);
    else if (!spec.skin && !old) o.skin = pick(spec.id, 'skn', ['#f2c592', '#ecb886', '#e3ad78', '#d9a46f', '#f4caa0']);
    if (!spec.face?.eyeShape) o.eyeShape = arch?.eyeShape ?? pick(spec.id, 'eysh', ['normal', 'round', 'almond']);
    if (!spec.face?.browShape) o.browShape = arch?.browShape ?? pick(spec.id, 'brsh', female ? ['arched', 'thin', 'normal'] : ['normal', 'bushy', 'thin', 'arched']);
    if (!spec.face?.nose) o.nose = arch?.nose ?? pick(spec.id, 'nssh', female ? ['button', 'default'] : ['default', 'broad', 'long', 'button']);
    if (!o.eyeSize) o.eyeSize = arch?.eyeSize ?? +(0.94 + vr(spec.id, 'esz') * 0.14).toFixed(2);
    if (age !== 'baby' && age !== 'child') o.armScale = +(0.95 + vr(spec.id, 'arm') * 0.1).toFixed(3);                // arms a little longer or shorter
    if (!spec.scale && (age === 'adult' || age === 'middle' || age === 'young' || age === 'elder')) o.heightJit = +(0.96 + vr(spec.id, 'height') * 0.08).toFixed(3);   // height: 4% shorter .. 4% taller
  }
  if (old) o.browColor = '#a69f92';
  // face
  const f = spec.face ?? {};
  if (f.beard === 'stubble') o.stubble = true; else if (f.beard === 'grey' || (f.beard === 'long' && old)) o.beard = 'grey'; else if (f.beard === 'black' || f.beard === 'long') { o.beard = 'black'; o.beardLen = f.beardLen ?? 24; } else if (f.beard === 'short') { o.beard = 'black'; o.beardLen = 8; }
  if (f.beard && f.beardColor === 'grey') o.beard = 'grey';
  if (f.mustache && f.mustache !== 'none') o.mustache = f.mustache === 'grey' || (old && f.mustache === true) ? 'grey' : f.mustache === true ? 'thin' : f.mustache;
  for (const k of ['glasses', 'blush', 'freckles', 'nosePin', 'earrings', 'eyeShape', 'nose', 'browShape', 'tilak', 'eyeGlow', 'mala', 'kori', 'belly', 'darkCircles']) if (f[k] !== undefined && f[k] !== false) o[k] = f[k];
  if (spec.darkCircles !== undefined) o.darkCircles = spec.darkCircles;
  if (spec.belly && !o.belly) o.belly = spec.belly;
  if (female && f.lashes !== false) o.lashes = true;
  if (female && f.lips !== false && age !== 'baby' && age !== 'child') o.lips = typeof f.lips === 'string' ? f.lips : '#9e3b43';
  if (f.bindi) o.bindi = f.bindi;
  if (age === 'baby' || age === 'child') o.blush = f.blush ?? true;
  // outfit
  const ot = spec.outfit?.type ?? (female ? (age === 'child' ? 'frock' : age === 'baby' ? 'baby_wrap' : old ? 'saree' : 'salwar_kameez') : (age === 'child' ? 'boy_kid' : age === 'baby' ? 'baby_wrap' : old ? 'panjabi_lungi' : 'shirt_pants'));
  Object.assign(o, (OUTFIT[ot] ?? OUTFIT.shirt_pants)(spec.outfit?.colors ?? {}));
  if (spec.outfit?.shawl || spec.outfit?.colors?.shawl) {
    o.shawl = col(spec.outfit?.shawl ?? spec.outfit?.colors?.shawl, '#5C4033');
    if (spec.outfit?.shawlBorder ?? spec.outfit?.colors?.shawlBorder ?? spec.outfit?.colors?.accent) {
      o.shawlBorder = col(spec.outfit?.shawlBorder ?? spec.outfit?.colors?.shawlBorder ?? spec.outfit?.colors?.accent, '#E09F3E');
    }
  }
  if (o.pajama === 'skin') o.pajama = o.skin;
  // headwear
  const hw = spec.headwear ?? 'none';
  if (hw === 'tupi') o.headwear = 'tupi';
  if (hw === 'pagri') { o.headwear = 'pagri'; o.pagriColor = col(spec.headwearColor, '#f8f5ea'); o.pagriTrim = col(spec.headwearTrim, '#d4af37'); }
  if (hw === 'cap') { o.headwear = 'cap'; o.capColor = col(spec.headwearColor, '#2d3340'); }
  if (hw === 'gamchha') o.headwear = 'headband';
  if (hw === 'mathal') o.headwear = 'mathal';
  if (hw === 'hat') { o.headwear = 'hat'; o.hatColor = col(spec.headwearColor, '#8a6a45'); }
  if (hw === 'keffiyeh') o.headwear = 'keffiyeh';
  if (hw === 'hijab') { o.headwear = 'hijab'; o.hijabColor = col(spec.headwearColor, '#3b7a5a'); }
  if (hw === 'ghomta') { o.headwear = old ? 'hijabOld' : 'hijab'; o.hijabColor = col(spec.headwearColor, o.skirt ?? o.top); o.frontHair = hc; if (style === 'lowbun' || style === 'bun') { o.bun = true; o.bunColor = hc; } }
  if (hw === 'burqa' || hw === 'niqab') { o.headwear = 'hijab'; o.hijabColor = col(spec.headwearColor, '#1f1d22'); if (hw === 'niqab' || spec.niqab) o.niqab = o.hijabColor; }
  if (['hijab', 'hijabOld'].includes(o.headwear)) { o.frontHair = o.frontHair ?? hc; }
  // props & meta
  const props = spec.props ?? (old ? ['stick'] : []);
  if (props.includes('stick')) o.prop = 'stick';
  if (spec.wristWatch) o.wristWatch = true;
  if (spec.backpack) o.backpack = spec.backpack === true ? '#121212' : col(spec.backpack, '#121212');
  if (spec.shoulderGamchha) o.shoulderGamchha = spec.shoulderGamchha === true ? '#c9352b' : col(spec.shoulderGamchha, '#c9352b');
  if (spec.waistPouch) o.waistPouch = spec.waistPouch === true ? '#6f4529' : col(spec.waistPouch, '#6f4529');
  if (spec.sweatStains) o.sweatStains = true;
  if (spec.rolledSleeves || spec.outfit?.rolledSleeves) o.rolledSleeves = true;
  if (spec.idCard) o.idCard = spec.idCard;
  o.__scale = (spec.scale ?? 1) * A.sc * (o.heightJit ?? 1);
  o.__desc = spec.description ?? `${spec.name ?? spec.id}: ${age} ${spec.gender ?? ''} ${ot}`;
  o.__name = spec.name ?? spec.id; o.__id = spec.id; o.__female = female; o.__age = age;
  o.bodyProfile = resolveProfile(spec);
  o.profileId = o.bodyProfile.id;
  if (spec.gait) o.gait = spec.gait;                // explicit gait overrides body profile default
  else if (o.bodyProfile.gait && o.bodyProfile.gait !== 'normal') o.gait = o.bodyProfile.gait;
  if (spec.silhouette) o.__silhouette = true;
  if (spec.params) Object.assign(o, spec.params);   // raw lib params win (fine-tuning)
  return o;
}
module.exports = { design, OUTFIT: Object.keys(OUTFIT), SKIN, HAIRC, NAMED, AGE, AGES: [...Object.keys(AGE), 'toddler', ...Object.keys(AGE_ALIAS)] };
