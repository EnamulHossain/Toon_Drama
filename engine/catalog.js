// =====================================================================================
//  ACTION CATALOGUE — every action of the screenplay with a Bangla name, the text it writes
//  into "do", and a small demo scene. Used by the editor (picture picker) and by
//  tools/poses.js (moving pictures in assets/motion_reference/actions/).
//  Template: {who} {other} {to} {prop} … are filled in by the user; a part in [ ] is left out
//  when its field is empty.   "walk:{who}>{to}[:{style}]"  ->  "walk:rafi>900:sad"
// =====================================================================================
const M = require('./motion'), { POSTURE } = require('./actions'), { DUETS } = require('./duets');
const FIELDS = {
  who: { bn: 'কে', type: 'char' }, other: { bn: 'কার সাথে / কার দিকে', type: 'other' }, to: { bn: 'কোথায় (x, left, right বা চরিত্রের id)', type: 'place' },
  third: { bn: 'আরেকজন', type: 'other' }, side: { bn: 'দিক', type: 'pick', of: ['', 'left', 'right'] }, dir: { bn: 'কোন দিকে', type: 'pick', of: ['left', 'right', 'back', 'front'] },
  style: { bn: 'হাঁটার ধরন', type: 'pick', of: ['', ...Object.keys(M.GAITS).filter(k => !['push', 'pull', 'back', 'climb', 'run'].includes(k))] },
  prop: { bn: 'জিনিস', type: 'prop' }, seat: { bn: 'কোথায় বসবে', type: 'pick', of: ['', 'sofa', 'chair', 'bench', 'bed', 'stool'] },
  veh: { bn: 'বাহন', type: 'pick', of: Object.keys(M.VEH) }, at: { bn: 'কখন (0–1 = লাইনের কত ভাগে)', type: 'time' },
  fall: { bn: 'পড়ে যাবে?', type: 'pick', of: ['', 'fall'] }, n: { bn: 'কয় আঙুল', type: 'pick', of: ['1', '2', '3', '4', '5'] },
};
// [name, Bangla, template, demo]. demo: do, cast, dur, loc (studio when missing), w = width of the picture in world units, x = its middle, d = defaults of the fields
const D = (doo, o = {}) => ({ do: [].concat(doo), ...o });
const g1 = (v, bn, o) => [v, bn, `${v}:{who}`, D(`${v}:a`, o)];
const react = (k, bn) => [`react_${k}`, bn, `react:{who}:${k}[:{at}]`, D(`react:a:${k}:0.3`, { dur: 2.4, w: 420, y: 560, cast: ['a@960'] })];
const face = (k, bn) => [k, bn, `${k}:{who}[:{at}]`, D(`${k}:a:0.25`, { dur: 2.2, w: 300, y: 530, cast: ['a@960'] })];
const two = ['a@800', 'b@1120'];
const DUET_GROUPS = [
  ['একসাথে খোঁড়া', ['dig_together', 'dig_out', 'dig_up_box', 'dig_trench', 'tug_of_war']], ['হাতে তুলে দেওয়া', ['give_secret', 'help_up', 'give_bouquet', 'give_water', 'give_weapon']],
  ['ছিনিয়ে নেওয়া', ['snatch_behind', 'snatch_letter', 'disarm', 'snatch_hat', 'snatch_falling']], ['আলিঙ্গন', ['hug_behind', 'hug_reunion', 'hug_comfort', 'bear_hug', 'hug_awkward']],
  ['ভাঙা ও থামানো', ['break_lock', 'break_up', 'tear_contract', 'break_door', 'break_fall']], ['লড়াই ও প্রতিরোধ', ['block_punch', 'grapple', 'parry', 'push_clear', 'hold_back']],
  ['ধরা ও পালানো', ['chase_crowd', 'grab_collar', 'handcuff', 'trip', 'drag_partner']], ['সাহায্য ও উদ্ধার', ['cliff_pull', 'carry_back', 'bandage', 'boost_wall', 'shield']],
  ['যৌথ কাজ', ['carry_log', 'row_sync', 'whisper', 'fix_collar', 'teach_aim']], ['স্নেহ ও যত্ন', ['wipe_tears', 'pat_back', 'rest_head', 'feed_spoon']], ['তর্ক ও নাটকীয়তা', ['argue', 'beg', 'turn_away', 'stare']],
];
const duetItem = (n) => {
  if (n === 'chase_crowd') return [n, 'ভিড়ের মধ্যে তাড়া করা', 'chase_crowd:{who},{other}[>{to}]', D('chase_crowd:a,b>1500', { cast: ['a@420', 'b@620', 'w@900', 's@1160'], dur: 3.4, w: 1300 })];
  if (n === 'turn_away') return [n, 'মুখ ফিরিয়ে চলে যাওয়া', 'turn_away:{who},{other}[>{to}]', D('turn_away:a,b', { cast: ['a@820', 'b@1000'], dur: 5, w: 900, x: 760 })];
  const s = DUETS[n], w = s.order ? 'c' : 'a', trip = s.travel || s.glide;
  return [n, s.bn, `${n}:${s.order ? '{who},{other},{third}' : '{who},{other}'}${trip ? '[>{to}]' : ''}${s.prop ? '[:{prop}]' : ''}`,
    D(s.order ? `${n}:w,a,b` : `${n}:a,b`, { cast: s.order ? ['a@860', 'b@1060', 'w@1300'] : ['a@880', `b@${880 + Math.round(Math.abs(s.gap) * 1.2)}`], dur: s.d + (s.travel ? s.travel.dist / s.travel.v : 0) + 0.1, w: trip || n === 'trip' || n === 'hug_reunion' ? 1150 : 760, ...(s.glide ? { loc: 'river' } : {}) })];
};
const GROUPS = [
  ['হাঁটাচলা', [
    ['walk', 'হেঁটে যাওয়া', 'walk:{who}>{to}[:{style}]', D('walk:a>1200', { cast: ['a@720'], w: 760 })],
    ['run', 'দৌড়', 'run:{who}>{to}', D('run:a>1340', { cast: ['a@580'], dur: 2, w: 1060 })],
    ['enter', 'ফ্রেমে ঢোকা', 'enter:{who}:{side}>{to}', D('enter:a:left>960', { cast: ['a@off'], w: 1500, dur: 4 }), { side: 'left' }],
    ['exit', 'বেরিয়ে যাওয়া', 'exit:{who}:{side}', D('exit:a:right', { w: 1500, dur: 4 }), { side: 'right' }],
    ['enter_door', 'দরজা দিয়ে ঢোকা', 'enter:{who}:door>{to}', D('enter:a:door>640', { loc: 'courtyard', cast: ['a@off'], x: 860, w: 760, y: 600, dur: 4 })],
    ['exit_door', 'দরজা দিয়ে বেরোনো', 'exit:{who}:door', D('exit:a:door', { loc: 'courtyard', cast: ['a@700'], x: 860, w: 760, y: 600, dur: 4.4 })],
    ['come', 'ক্যামেরার দিকে আসা', 'come:{who}', D('come:a', { w: 900 })], ['away', 'দূরে সরে যাওয়া', 'away:{who}', D('away:a', { w: 900 })],
    ['backstep', 'পিছু হটা', 'backstep:{who}[>{to}]', D('backstep:a')], ['pace', 'পায়চারি', 'pace:{who}', D('pace:a', { dur: 6, w: 1000 })],
    ['walk_with', 'পাশাপাশি হাঁটা', 'walk_with:{who},{other}>{to}', D('walk_with:a,b>1240', { cast: ['a@620', 'b@760'], w: 1000 })], ['walk_hand', 'হাত ধরে হাঁটা', 'walk_hand:{who},{other}>{to}', D('walk_hand:a,c>1240', { cast: ['a@620', 'c@740'], w: 1000 })],
    ['support', 'ধরে ধরে হাঁটানো', 'support:{who},{other}>{to}', D('support:b,o>1160', { cast: ['b@820', 'o@720'], dur: 4, w: 900 })], ['climb', 'সিঁড়ি বেয়ে ওঠা', 'climb:{who}>{to}', D('climb:a>1240', { cast: ['a@720'], dur: 4, w: 900 })],
    ['descend', 'গর্তে/নিচে নামা', 'descend:{who}[:{zone}][>{to}]', D('descend:a:pit', { loc: 'ruined_mud_pit', cast: ['a@560'], dur: 3.4, w: 1200 })],
    ['climb_out', 'গর্ত থেকে উঠে আসা', 'climb_out:{who}[>{to}]', D('climb_out:a>1320', { loc: 'ruined_mud_pit', cast: ['a@940@pit'], dur: 3.4, w: 1200 })],
    ['step_up', 'বারান্দা/উঁচুতে ওঠা', 'step_up:{who}[:{zone}][>{to}]', D('step_up:a:40', { cast: ['a@760'], dur: 2.2, w: 900 })],
    ['ascend', 'উপরে ওঠা', 'ascend:{who}[:{zone}][>{to}]', D('ascend:a:90', { cast: ['a@760'], dur: 2.8, w: 900 })],
    ['jump', 'লাফ', 'jump:{who}[>{to}]', D('jump:a', { dur: 1.6 })], ['fall', 'পড়ে যাওয়া', 'fall:{who}[:{side}]', D('fall:a', { dur: 2 })],
    ['faint', 'অজ্ঞান হয়ে পড়া', 'faint:{who}[:{side}]', D('faint:a', { dur: 2.2 })],
    ['stagger', 'খুঁড়িয়ে / টলতে টলতে হাঁটা', 'stagger:{who}>{to}[:uncanny]', D('stagger:a>1200', { cast: ['a@680'], dur: 4, w: 960 })],
    ['face', 'ঘুরে দাঁড়ানো', 'face:{who}>{dir}', D('face:a>left', { dur: 1.4 }), { dir: 'left' }],
  ]],
  ['বসা, শোয়া, ভঙ্গি', [
    ['sit', 'বসা', 'sit:{who}[:{seat}]', D('sit:a', { dur: 2 })], ['sit_sofa', 'সোফায় বসা', 'sit:{who}:sofa', D('sit:a:sofa', { loc: 'modern_living_room', cast: ['a@1000'], x: 860, y: 800, dur: 4, w: 760 })], ['floor', 'মাটিতে বসা', 'floor:{who}', D('floor:a', { dur: 2.2 })],
    ['squat', 'উবু হয়ে বসা', 'squat:{who}', D('squat:a', { dur: 2 })], ['stand', 'উঠে দাঁড়ানো', 'stand:{who}', D('stand:a', { pre: ['floor:a'], dur: 2.2 })], ['lie', 'শুয়ে পড়া', 'lie:{who}', D('lie:a', { dur: 3 })], ['sleep', 'ঘুমানো', 'sleep:{who}', D('sleep:a', { dur: 3.2 })],
    ['kneel', 'হাঁটু গেড়ে বসা', 'kneel:{who}', D('kneel:a', { dur: 2 })], ['kneel_dig', 'হাঁটু গেড়ে মাটি খোঁড়া', 'kneel_dig:{who}', D('kneel_dig:a', { dur: 2.6 })], ['kneel_one', 'এক হাঁটুতে বসা', 'kneel_one:{who}', D('kneel_one:a', { dur: 2 })], ['ruku', 'রুকু', 'ruku:{who}', D('ruku:a', { dur: 2 })], ['sajda', 'সেজদা', 'sajda:{who}', D('sajda:a', { dur: 2.6 })], ['kneel_sit', 'হাঁটু মুড়ে বসা', 'kneel_sit:{who}', D('kneel_sit:a', { dur: 2.2 })], ['sit_up', 'শোয়া থেকে উঠে বসা', 'sit_up:{who}', D('sit_up:a', { pre: ['lie:a'], dur: 2.2 })], ['lie_down', 'বিছানা/মেঝেতে শুয়ে পড়া', 'lie_down:{who}[:bed|floor]', D('lie_down:a:floor', { dur: 2.4 })],
  ]],
  ['দুজনের মধ্যে', [
    ['hug', 'জড়িয়ে ধরা', 'hug:{who},{other}', D('hug:a,b', { cast: two, dur: 3.4 })], ['console', 'কাঁধে হাত রেখে সান্ত্বনা', 'console:{who}:{other}', D('console:a:b', { cast: two, dur: 3.4, face: { b: 'crying' } })], ['grab_shoulder', 'কাঁধ ধরা / ঝাঁকানো', 'grab_shoulder:{who}>{other}[:shake]', D('grab_shoulder:a>b:shake', { cast: two, dur: 2.8 })],
    ['give', 'জিনিস দেওয়া', 'give:{who}>{other}:{prop}', D('give:a>b:gift_box', { cast: two, dur: 2.8 }), { prop: 'money' }], ['hold_child', 'শিশুকে কোলে নেওয়া', 'hold_child:{who}:{other}', D('hold_child:b:c', { cast: ['b@860', 'c@1060'], dur: 3 })],
    ['put_down', 'কোল থেকে নামানো', 'put_down:{who}', D('put_down:b', { pre: ['hold_child:b:c'], cast: ['b@860', 'c@1060'], dur: 2.4 })], ['shove', 'ধাক্কা দেওয়া', 'shove:{who}:{other}[:{fall}]', D('shove:a:w', { cast: ['a@820', 'w@1080'], dur: 2.4 })],
    ['slap', 'চড় মারা', 'slap:{who}:{other}', D('slap:b:w', { cast: ['b@820', 'w@1080'], dur: 2.4 })], ['fight', 'ধস্তাধস্তি', 'fight:{who}:{other}', D('fight:a:w', { cast: ['a@820', 'w@1080'], dur: 3 })],
    ['point', 'আঙুল তুলে দেখানো', 'point:{who}>{other}', D('point:a>b', { cast: two, dur: 2 })], ['look', 'কারও দিকে তাকানো', 'look:{who}>{other}', D('look:a>b', { cast: two, dur: 2 })],
  ]],
  ['জিনিস ধরা, দরজা', [
    ['hold', 'হাতে ধরা', 'hold:{who}:{prop}', D('hold:a:book', { dur: 1.6 }), { prop: 'book' }], ['pick', 'মাটি থেকে তোলা', 'pick:{who}:{prop}', D('pick:a:bag', { dur: 2 }), { prop: 'bag' }], ['put', 'নামিয়ে রাখা', 'put:{who}[>{to}]', D('put:a', { pre: ['hold:a:bag'], dur: 2 })], ['drop', 'হাত থেকে ছেড়ে দেওয়া', 'drop:{who}', D('drop:a', { pre: ['hold:a:bag'], dur: 1.6 })],
    ['headload', 'মাথায় বোঝা', 'headload:{who}:{prop}', D(['headload:s:fruit_basket', 'walk:s>1240'], { cast: ['s@680'], w: 800 }), { prop: 'fruit_basket' }], ['push', 'ঠেলা', 'push:{who}>{to}[:{prop}]', D('push:a>1160', { cast: ['a@600'], dur: 4, w: 1080 })], ['pull', 'টানা', 'pull:{who}>{to}[:{prop}]', D('pull:a>760', { cast: ['a@1060'], dur: 4, w: 1000 })],
    ['open_door', 'দরজা খোলা', 'open_door:{who}', D('open_door:a', { loc: 'courtyard', cast: ['a@700'], x: 860, w: 760, y: 600, dur: 4 })], ['close_door', 'দরজা লাগানো', 'close_door:{who}', D('close_door:a', { pre: ['open_door:a'], preDur: 4, loc: 'courtyard', cast: ['a@700'], x: 860, w: 760, y: 600, dur: 2 })],
  ]],
  // the two-person choreography of duets.js: names, templates and demos come from there
  ...DUET_GROUPS.map(([bn, names]) => [bn, names.map((n) => duetItem(n))]),
  ['যানবাহন', [
    ['ride_rickshaw', 'রিকশা', 'ride:{who},{other}:rickshaw>{to}', D('ride:w,b:rickshaw>1340', { cast: ['w@600', 'b@420'], w: 1280, dur: 5 })], ['ride_cycle', 'সাইকেল', 'ride:{who}:cycle>{to}', D('ride:a:cycle>1300', { cast: ['a@600'], dur: 4, w: 1150 })],
    ['ride_boat', 'নৌকা', 'ride:{who},{other}:boat>{to}', D('ride:w,b:boat>1000', { loc: 'river', cast: ['w@500', 'b@300'], x: 800, y: 620, w: 1100, dur: 7 })], ['ride_off', 'চড়ে চলে যাওয়া', 'ride:{who}:{veh}>off', D('ride:a:cycle>off', { cast: ['a@700'], dur: 5, w: 1500 }), { veh: 'cycle' }], ['get_off', 'নেমে পড়া', 'get_off:{who}', D('get_off:a', { pre: ['ride:a:cycle'], cast: ['a@900'], dur: 1.8 })],
  ]],
  ['হাতের ইশারা', [
    ['count', 'আঙুলে গোনা', 'count:{who}[:{n}]', D('count:a', { w: 420, y: 620, dur: 3 })], ['fist', 'মুঠি পাকানো', 'fist:{who}', D('fist:a', { w: 420, y: 620 })], ['thumbs_up', 'বুড়ো আঙুল', 'thumbs_up:{who}', D('thumbs_up:a', { w: 420, y: 620 })],
    g1('present', 'খোলা হাতে বোঝানো'), g1('wave', 'হাত নাড়া'), g1('clap', 'হাততালি'), g1('salam', 'সালাম'), g1('pray', 'মোনাজাত'), g1('raise_hand', 'হাত তোলা'), g1('raise_hands', 'দুই হাত তোলা'), g1('akimbo', 'কোমরে হাত'), g1('shrug', 'কাঁধ ঝাঁকানো'), g1('nod', 'মাথা নেড়ে হ্যাঁ', { w: 300, y: 530, dur: 1.5 }), g1('shake_head', 'মাথা নেড়ে না', { w: 300, y: 530, dur: 1.5 }), g1('bow', 'মাথা নোয়ানো'), g1('belly_laugh', 'পেটে হাত দিয়ে হাসা'), g1('cover_face', 'দুহাতে মুখ ঢাকা'), g1('scratch_ear', 'লজ্জায় কান চুলকানো'), g1('fidget', 'উসখুস করা'), g1('hide_phone', 'ফোন লুকানো'), g1('dance', 'নাচ', { dur: 4 }),
  ]],
  ['রোজকার কাজ', [
    g1('phone', 'ফোনে কথা'), g1('scroll_phone', 'ফোন দেখা'), g1('read', 'পড়া'), g1('write', 'লেখা'), g1('laptop', 'ল্যাপটপে কাজ'), g1('sip', 'চা খাওয়া'), g1('pour', 'ঢালা'), g1('stir', 'নাড়া'), g1('cook', 'রান্না'), g1('eat', 'খাওয়া'), g1('sew', 'সেলাই'),
    g1('take_medicine', 'ওষুধ খাওয়া'), g1('think', 'ভাবা'), g1('lean', 'খুঁটি/দেয়ালে হেলান'), g1('peek', 'উঁকি দিয়ে দেখা'), g1('hold_railing', 'রেলিং/কার্নিশ ধরা'), g1('wipe', 'চোখ মোছা'), g1('rub_eyes', 'চোখ ডলা'), g1('stretch', 'আড়মোড়া'), g1('check_watch', 'ঘড়ি দেখা'),
    g1('door_hang', 'বাসের দরজায় ঝোলা'), g1('slap_bus', 'বাসের গায়ে চাপড়'), g1('badur_hang', 'রড ধরে বাদুড়-ঝোলা'), ['bat_wings', 'কার্টুন বাদুড়ের ডানা', 'bat_wings:{who}[:{at}:2.0]', D('bat_wings:a:0.2:2.0', { dur: 2.4, cast: ['a@960'] })],
  ]],
  ['হঠাৎ প্রতিক্রিয়া', [react('startle', 'চমকে ওঠা'), react('flinch', 'কুঁকড়ে যাওয়া'), react('eyes_down', 'চোখ নামানো'), react('look_away', 'মুখ ফেরানো'), react('lean_in', 'ঝুঁকে শোনা'), react('gasp', 'হাঁ হয়ে যাওয়া'), react('sigh', 'দীর্ঘশ্বাস'), react('freeze', 'জমে যাওয়া'), react('recoil', 'পিছিয়ে যাওয়া')]],
  ['মুখের ভাব', [face('happy', 'খুশি'), face('sad', 'দুঃখ'), face('angry', 'রাগ'), face('crying', 'কান্না'), face('surprised', 'অবাক'), face('shocked', 'স্তব্ধ'), face('worried', 'চিন্তা'), face('scared', 'ভয়'), face('laughing', 'হাসি'), face('shy', 'লজ্জা'), face('confused', 'বিভ্রান্ত'), face('smug', 'দেমাগ'), face('love', 'ভালোবাসা'), face('sick', 'অসুস্থ'), face('determined', 'দৃঢ়'), face('relieved', 'স্বস্তি'), face('annoyed', 'বিরক্ত'), face('excited', 'উত্তেজিত'), face('sleepy', 'ঘুম ঘুম')]],
  ['ক্যামেরা ও আলো', [['cam_zoom_in', 'কাছে যাওয়া', 'cam_zoom_in', null], ['cam_zoom_out', 'দূরে সরা', 'cam_zoom_out', null], ['cam_pan_left', 'বাঁয়ে ঘোরা', 'cam_pan_left', null], ['cam_pan_right', 'ডানে ঘোরা', 'cam_pan_right', null], ['cam_shake', 'কাঁপুনি', 'cam_shake', null], ['lamp_on', 'বাতি জ্বালানো', 'lamp_on', null], ['lamp_off', 'বাতি নেভানো', 'lamp_off', null], ['day_to_night', 'দিন থেকে রাত', 'day_to_night', null]]],
  ['ধাপ', [['then', 'এরপর (আগের সব শেষ হলে)', 'then', null], ['wait', 'থামা (সেকেন্ড)', 'wait:{at}', null, { at: '0.5' }]]],
];
const CATALOG = GROUPS.map(([bn, list]) => ({ bn, items: list.map(([id, name, tpl, demo, def]) => ({ id, bn: name, tpl, demo, def: def ?? {} })) }));
const CAST = [
  { id: 'a', name: 'a', gender: 'male', age: 'adult' }, { id: 'b', name: 'b', gender: 'female', age: 'young' }, { id: 'o', name: 'o', gender: 'male', age: 'elder' }, { id: 'c', name: 'c', gender: 'female', age: 'child' },
  { id: 's', name: 's', gender: 'female', age: 'adult', headwear: 'ghomta', outfit: { type: 'saree', colors: { top: '#e9c24c', accent: 'maroon' } } }, { id: 'w', name: 'w', gender: 'male', age: 'adult', headwear: 'gamchha', outfit: { type: 'lungi_ganji' } },
];
/** one silent scene per action, for the pictures */
function demoFilm() {
  const items = CATALOG.flatMap(g => g.items).filter(i => i.demo), locs = [...new Set(items.map(i => i.demo.loc ?? 'plain'))];
  return { items, screenplay: { title: 'actions', autoSound: false, reactions: false, characters: CAST, locations: locs.map(t => ({ id: t, type: t })), scenes: items.map(({ demo: m }) => ({ location: m.loc ?? 'plain', transition: 'cut', particles: false, cast: m.cast ?? ['a@960'],
    beats: [...(m.pre || POSTURE[m.do[0].split(':')[0]] ? [{ do: m.pre ?? [], dur: m.pre ? m.preDur ?? 2.4 : 0.8, shot: 'wide', move: 'still', vignette: false }] : []), { do: m.do, dur: m.dur ?? 2.4, shot: 'wide', move: 'still', vignette: false, ...(m.face ? { face: m.face } : {}) }] })).concat({ location: 'plain', transition: 'cut', cast: [], beats: [{ dur: 2, shot: 'wide' }] }) } };
}
module.exports = { CATALOG, FIELDS, demoFilm };
