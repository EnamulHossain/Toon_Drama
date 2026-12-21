#!/usr/bin/env node
// Redraws every reference picture in assets/ from the CURRENT engine, so an AI never learns from an old look.
//   node engine/tools/assets.js                    everything (takes a few minutes)
//   node engine/tools/assets.js --only props,shots some groups: motion presets design cast env wardrobe props animals shots frames templates
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const F = require('../framework'); const { L, K, C, g, rect, text } = F;
const E = require('../envs'), D = require('../designer'), { PROPS } = require('../props'), { DYN } = require('../anim_props'), { animal, SPECIES } = require('../animals');
const { locations } = require('./refdocs'), play = require('../play');
const { chromium } = require('playwright');
function launch() { // same browser lookup as render.js
  let exe = process.env.CHROMIUM_PATH;
  if (!exe && !fs.existsSync(chromium.executablePath())) exe = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find(p => fs.existsSync(p));
  return chromium.launch(exe ? { executablePath: exe, args: ['--no-sandbox'] } : {});
}
const ENGINE = path.resolve(__dirname, '..'), ROOT = path.dirname(ENGINE), A = path.join(ROOT, 'assets');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'assets-'));
const oi = process.argv.indexOf('--only'), only = oi > 0 ? process.argv[oi + 1].split(',') : null;
const INK = C.ink, PAPER = '#f6f2e8', CARD = '#f3ead6', W = 1920;
const node = (...a) => { const r = spawnSync('node', a, { cwd: ENGINE, stdio: ['ignore', 'inherit', 'inherit'] }); if (r.status) throw new Error('failed: ' + a.join(' ')); };

let browser, page;
/** write one picture. Groups with class "fit" are measured in the browser and scaled into their data-w × data-h box */
async function shoot(file, body, h = 1080) {
  const font = [500, 600, 700].flatMap(w => ['bengali', 'latin'].map(s => `@font-face{font-family:'Hind Siliguri';font-weight:${w};src:url('file://${ENGINE}/fonts/hind-siliguri-${s}-${w}-normal.woff2') format('woff2');}`)).join('');
  const html = path.join(TMP, 'page.html');
  fs.writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>${font}body{margin:0}text{font-family:'Hind Siliguri'}</style><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}">${L.defsCommon()}${F.DEFS}${body}</svg>`);
  await page.setViewportSize({ width: W, height: Math.round(h) });
  await page.goto('file://' + html);
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (const e of document.querySelectorAll('.fit')) {
      const b = e.getBBox(); if (!b.width) continue;
      const s = Math.min(e.dataset.w / b.width, e.dataset.h / b.height, +e.dataset.max || 9);
      e.setAttribute('transform', `scale(${s}) translate(${-(b.x + b.width / 2)} ${-(b.y + b.height / 2)})`);
    }
  });
  await page.screenshot({ path: path.join(A, file), type: 'jpeg', quality: 88 });
  console.log('  assets/' + file);
}
const fit = (svg, x, y, w, h, max) => `<g transform="translate(${x} ${y})"><g class="fit" data-w="${w}" data-h="${h}" data-max="${max ?? 9}">${svg}</g></g>`;
const title = (t, h, note = '') => rect(0, 0, W, h, PAPER, { sw: 0, stroke: 'none' }) + rect(0, 0, W, 84, INK, { sw: 0, stroke: 'none' }) + text(36, 56, t, { anchor: 'start', size: 36, fill: '#f6efe0' }) + text(W - 36, 54, note, { anchor: 'end', size: 22, fill: '#cdbb98', w: 500 });
/** items [{label, sub, svg, box}] in a grid of cards */
function grid(head, items, { cols, ch, note, max }) {
  const h = 100 + Math.ceil(items.length / cols) * ch + 10, cw = (W - 20) / cols;
  let s = title(head, h, note);
  items.forEach((it, i) => {
    const x = 10 + (i % cols) * cw, y = 100 + Math.floor(i / cols) * ch, lh = it.sub ? 58 : 36;
    s += rect(x + 4, y, cw - 8, ch - 10, CARD, { sw: 2, rx: 10 }) + fit(it.svg, x + cw / 2, y + (ch - 10 - lh) / 2, cw - 30, ch - lh - 26, it.max ?? max) +
      text(x + cw / 2, y + ch - 10 - lh + 24, it.label, { size: 19, w: 600 }) + (it.sub ? text(x + cw / 2, y + ch - 18, it.sub, { size: 16, w: 500, fill: '#7a6a55' }) : '');
  });
  return [s, h];
}
const chunk = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, (i + 1) * n));
const human = (spec) => { const o = D.design({ id: 'x', gender: 'male', age: 'young', ...spec }); return { o, sc: o.__scale, c: K.clean(o) }; };
const person = (spec) => { const h = human(spec); return g(L.character(h.c), `scale(${h.sc})`); };
const bust = (spec) => { const h = human(spec); return L.head({ skin: C.skin, R: 30, ...h.c, __withHairBack: true }, h.c.R, { ...L.EXPR.neutral }); };

/** stills of a screenplay at the middle (or `at`) of chosen beats -> file paths */
function stills(sp, baseDir, pick) {
  const d = fs.mkdtempSync(path.join(TMP, 's-')), json = path.join(d, 'sp.json'), mod = path.join(d, 'sb.js');
  fs.writeFileSync(json, JSON.stringify(sp));
  const opt = JSON.stringify({ screenplay: json, baseDir });
  fs.writeFileSync(mod, `module.exports=require(${JSON.stringify(path.join(ENGINE, 'play.js'))}).build(${opt});`);
  const times = pick(play.build(JSON.parse(opt)).beats).map(t => +t.toFixed(2));
  node('render.js', '--stills', mod, times.join(','), d);
  return times.map(t => path.join(d, `still_${t.toFixed(2).padStart(7, '0')}.jpg`));
}
const img = (file, x, y, w) => `<image x="${x}" y="${y}" width="${w}" height="${w * 9 / 16}" href="data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}"/>` + rect(x, y, w, w * 9 / 16, 'none', { sw: 3 });
async function frameGrid(file, head, shots, note) {   // shots [{file, label}], two per row
  const w = 940, ch = w * 9 / 16 + 56, h = 100 + Math.ceil(shots.length / 2) * ch;
  await shoot(file, title(head, h, note) + shots.map((s, i) => { const x = 14 + (i % 2) * (w + 12), y = 100 + Math.floor(i / 2) * ch; return img(s.file, x, y, w) + text(x + w / 2, y + w * 9 / 16 + 36, s.label, { size: 26 }); }).join(''), h);
}
const middle = (n) => (beats) => Array.from({ length: n }, (_, i) => { const b = beats[Math.floor((i + 0.5) * beats.length / n)]; return (b.T0 + b.T1) / 2; });
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

const JOBS = {
  async motion() { node('tools/poses.js'); console.log('  assets/motion_reference/'); },
  async presets() { node('tools/sheet.js', '--all', '--out', path.join(A, 'preset_sheets')); console.log('  assets/preset_sheets/'); },

  async design() {   // character sheets, two line-ups, location plates
    const cast = readJson('assets/templates/design_cast.json'), out = path.join(A, 'design_examples');
    const run = (bible, dir) => { const f = path.join(TMP, 'bible.json'); fs.writeFileSync(f, JSON.stringify(bible)); node('tools/design.js', f, dir); };
    const plates = {
      '90s_study_room': 'study_room',
      abandoned_zamindar_palace_pan: 'abandoned_zamindar_palace_pan',
      bamboo_banyan_veranda: 'bamboo_banyan_veranda',
      bazar: 'market',
      city_bus_stop_rain: 'bus_stop',
      city_rooftop_evening: 'rooftop_terrace',
      coastal_cyclone_shore_pan: 'coastal_cyclone_shore_pan',
      courtyard_bloom: 'courtyard_bloom',
      dawn_banyan_mud_house: 'dawn_banyan_mud_house',
      dhaka_bus_crowded: 'dhaka_bus_crowded',
      dhaka_bus_door: 'dhaka_bus_door',
      dhaka_bus_traffic_outside: 'dhaka_bus_traffic_outside',
      dhaka_flyover_rain_night: 'dhaka_flyover_rain_night',
      garment_shift_evening_pan: 'garment_shift_evening_pan',
      golden_paddy_path: 'golden_paddy_path',
      haunted_tea_estate_bungalow: 'haunted_tea_estate_bungalow',
      hill_tracts_cloud_valley_pan: 'hill_tracts_cloud_valley_pan',
      magic_forest: 'magic_forest',
      midnight_river_fog_ghat: 'midnight_river_fog_ghat',
      modern_apartment_balcony: 'balcony',
      modern_cafe: 'modern_cafe',
      modern_duplex_garden: 'modern_duplex_garden',
      modern_living: 'modern_living_room',
      monsoon_flooded_village_pan: 'monsoon_flooded_village_pan',
      mossy_graveyard_fog: 'mossy_graveyard_fog',
      nodi: 'river',
      old_archive_study: 'old_archive_study',
      old_dhaka_alley_pan: 'old_dhaka_alley_pan',
      old_partition_room_mirror: 'old_partition_room_mirror',
      pc_hospital_icu: 'pc_hospital_icu',
      pc_service_center: 'pc_service_center',
      personal_gaming_room: 'personal_gaming_room',
      personal_gaming_room_side: 'personal_gaming_room_side',
      pharmacy: 'modern_pharmacy',
      pond_ghat_home: 'pond_ghat_home',
      ritual_mud_chamber: 'ritual_mud_chamber',
      rooftop: 'rooftop_terrace',
      ruined_mud_pit: 'ruined_mud_pit',
      sunset_kashful_char_pan: 'sunset_kashful_char_pan',
      tea_stall_evening: 'tea_stall',
      village_bazaar_90s: 'village_haat',
      village_paddy_field: 'village_paddy_path',
      village_rail_crossing_90s: 'village_rail_crossing_90s',
      village_river_ghat: 'ferry_ghat',
      village_veranda_cozy: 'village_veranda_cozy',
      winter_date_palm_fog_pan: 'winter_date_palm_fog_pan',
    };
    const names = [...new Set([...fs.readdirSync(out).filter(f => f.startsWith('loc_')).map(f => f.slice(4, -4)), ...Object.keys(plates)])];
    const locs = names.map(n => ({ id: n, type: plates[n] ?? n, time: /evening/.test(n) ? 'dusk' : /golden_paddy_path/.test(n) ? 'golden' : 'day', ...(/rain/.test(n) ? { weather: 'rain' } : {}) })).filter(l => E.TYPES.includes(l.type));
    run({ ...cast, locations: [...cast.locations, ...locs] }, out);
    fs.unlinkSync(path.join(out, 'loc_village.jpg'));
    const modern = ['baby', 'tutul', 'mitu', 'freelancer', 'doctor', 'officer'];
    const d2 = fs.mkdtempSync(path.join(TMP, 'm-'));
    run({ ...cast, characters: cast.characters.filter(c => modern.includes(c.id)), locations: [{ id: 'm', type: 'modern_living_room' }] }, d2);
    fs.copyFileSync(path.join(d2, 'lineup.jpg'), path.join(out, 'lineup_modern.jpg'));
    console.log('  assets/design_examples/');
  },

  async cast() {
    const row = (l) => l.map(([label, spec]) => ({ label, svg: g(person(spec), 'scale(1)'), max: 1.05 }));
    let [s, h] = grid('চরিত্র: বয়স ও লিঙ্গ অনুযায়ী (একই মাপে আঁকা)', row([['baby', { age: 'baby' }], ['toddler', { age: 'toddler' }], ['child ♂', { age: 'child' }], ['child ♀', { age: 'child', gender: 'female' }], ['teen', { age: 'teen' }], ['young ♂', {}], ['young ♀', { gender: 'female' }], ['adult', { age: 'adult' }], ['middle', { age: 'middle' }], ['elder ♂', { age: 'elder' }], ['elder ♀', { age: 'elder', gender: 'female' }], ['heavy', { age: 'middle', build: 'heavy' }]]), { cols: 6, ch: 390 });
    await shoot('characters_animals_overview.jpg', s, h);
    [s, h] = grid('পেশা ও পোশাকে চরিত্র (ready presets)', K.list().map(p => { const v = K[p.key]; return { label: p.key, svg: v.__animal ? g(animal({ species: v.species, color: v.color, spots: v.spots, t: 1 }), `scale(${v.__scale ?? 1})`) : g(L.character(K.clean(v)), `scale(${v.__scale ?? 1})`), max: 1.05 }; }), { cols: 8, ch: 390, note: 'নাম = "preset"' });
    await shoot('characters_animals_overview_extended.jpg', s, h);
    const base = human({}).c;
    [s, h] = grid(`${Object.keys(L.EXPR).length}টি মুখভঙ্গি ("emotion" / "face")`, Object.keys(L.EXPR).map(e => ({ label: e, svg: L.head({ skin: C.skin, ...base, __withHairBack: true }, base.R, { ...L.EXPR[e] }), max: 3 })), { cols: 6, ch: 250 });
    await shoot('expressions_overview.jpg', s, h);
  },

  async wardrobe() {
    const female = ['salwar_kameez', 'saree', 'frock', 'school_girl', 'long_dress', 'burqa'];
    let [s, h] = grid('পোশাক ("outfit.type")', D.OUTFIT.map(t => ({ label: t, svg: person({ gender: female.includes(t) ? 'female' : 'male', age: t === 'baby_wrap' ? 'baby' : /school|frock|boy_kid/.test(t) ? 'child' : 'young', outfit: { type: t } }), max: 1 })), { cols: 7, ch: 390 });
    await shoot('wardrobe_1_outfits.jpg', s, h);
    const items = [
      ...['short', 'sidePart', 'flat', 'curly', 'tuft', 'messy', 'bald', 'none'].map(v => ({ label: v, sub: 'hair ♂', svg: bust({ hair: { style: v } }) })),
      ...['long', 'braid', 'bun', 'lowbun', 'ponytail', 'bob', 'wavy', 'halfup', 'pigtails'].map(v => ({ label: v, sub: 'hair ♀', svg: bust({ gender: 'female', hair: { style: v } }) })),
      ...['tupi', 'cap', 'gamchha', 'mathal', 'hat', 'keffiyeh'].map(v => ({ label: v, sub: 'headwear', svg: bust({ headwear: v }) })),
      ...['hijab', 'ghomta', 'burqa', 'niqab'].map(v => ({ label: v, sub: 'headwear', svg: bust({ gender: 'female', headwear: v }) })),
      ...['stubble', 'short', 'black', 'grey'].map(v => ({ label: v, sub: 'face.beard', svg: bust({ face: { beard: v } }) })),
      ...['thin', 'handlebar', 'grey'].map(v => ({ label: v, sub: 'face.mustache', svg: bust({ face: { mustache: v } }) })),
      ...['glasses', 'earrings', 'nosePin', 'bindi', 'freckles', 'blush'].map(v => ({ label: v, sub: 'face', svg: bust({ gender: 'female', face: { [v]: true } }) })),
      ...['fair', 'wheat', 'tan', 'brown', 'dark', 'deep'].map(v => ({ label: v, sub: 'skin', svg: bust({ skin: v }) })),
      ...['black', 'darkbrown', 'brown', 'grey', 'white', 'henna'].map(v => ({ label: v, sub: 'hair.color', svg: bust({ hair: { color: v } }) })),
    ];
    [s, h] = grid('চুল, মাথার কাপড়, দাড়ি-গোঁফ, মুখ ও রং', items, { cols: 8, ch: 250, max: 2.4 });
    await shoot('wardrobe_2_head.jpg', s, h);
  },

  async env() {
    const info = new Map(locations().map(x => [x.t, x]));
    const pages = chunk(E.TYPES, 36);
    for (const [i, types] of pages.entries()) {
      const h = 100 + Math.ceil(types.length / 5) * 275;
      let s = title(`লোকেশন ${i + 1}/${pages.length}`, h, '"type" · দরজা (door) · বসার জায়গা · 3840 = দুই পর্দা চওড়া');
      types.forEach((t, j) => {
        const x = 12 + (j % 5) * 381, y = 100 + Math.floor(j / 5) * 275, k = E.kit({ id: t, type: t, time: 'day' }), n = info.get(t);
        s += `<svg x="${x}" y="${y}" width="372" height="209" viewBox="0 0 ${k.bw} 1080" preserveAspectRatio="xMidYMid meet">${rect(0, 0, k.bw, 1080, INK, { sw: 0, stroke: 'none' })}${k.draw({ T: 1, lt: 1, ta: 1, cx: k.bw / 2, cz: 1 })}</svg>` + rect(x, y, 372, 209, 'none', { sw: 2 }) +
          text(x + 186, y + 232, t, { size: 19 }) + text(x + 186, y + 256, [n.door && 'door', ...n.seats, n.w > 1920 && '3840'].filter(Boolean).join(' · ') || '—', { size: 15, w: 500, fill: '#7a6a55' });
      });
      await shoot(`environments_overview_${i + 1}.jpg`, s, h);
    }
  },

  async props() {
    const draw = (fn) => { try { return fn(); } catch (e) { console.log('  could not draw:', e.message); return ''; } };
    const pages = chunk(Object.keys(PROPS), 28);
    for (const [i, names] of pages.entries()) { const [s, h] = grid(`Props ${i + 1}/${pages.length} (হাতে: do "hold:a:<name>")`, names.map(n => ({ label: n, svg: draw(() => PROPS[n]({ t: 1 })), max: 3 })), { cols: 7, ch: 230 }); await shoot(`props_overview_${i + 1}.jpg`, s, h); }
    const [s, h] = grid(`${Object.keys(DYN).length} moving stage props (do "prop:<name>")`, Object.keys(DYN).map(n => ({ label: n, svg: draw(() => DYN[n](0, 0, 1, 1.3, W)), max: 2.2 })), { cols: 7, ch: 230 });
    await shoot('anim_props_overview.jpg', s, h);
  },

  async animals() {
    const [s, h] = grid(`${SPECIES.length} প্রাণী ("kind":"animal" / location "extras")`, SPECIES.map(n => ({ label: n, svg: animal({ species: n, t: 1, noBlink: true }), max: 1.4 })), { cols: 10, ch: 190, note: 'ছবিতে সাইজের তুলনা নেই' });
    await shoot('animals_100_overview.jpg', s, h);
  },

  async shots() {
    const cast = [['a', 'রাকিব', 'male', 'young'], ['b', 'মা', 'female', 'middle']].map(([id, name, gender, age]) => ({ id, name, gender, age }));
    const list = ['wide', 'full', 'two', 'ots', 'medium', 'close', 'extreme', 'insert'];
    const sp = { title: 'shots', characters: cast, locations: [{ id: 'r', type: 'courtyard' }], scenes: [{ location: 'r', cast: ['a@760', 'b@1160'], beats: list.map(shot => ({ by: 'a', say: 'মা, চাকরিটা হয়ে গেছে।', shot, on: shot === 'two' || shot === 'full' ? ['a', 'b'] : 'a', dur: 2.5, ...(shot === 'insert' ? { insert: { type: 'money', value: '৫০০' } } : {}) })) }] };
    const files = stills(sp, TMP, (beats) => beats.map(b => b.T0 + (b.T1 - b.T0) * 0.75));
    await frameGrid('camera_shots.jpg', 'ক্যামেরা শট ("shot")', files.map((file, i) => ({ file, label: list[i] })), 'একই সংলাপ, আলাদা শট');
  },

  async frames() {
    const grab = (names) => names.map(p => {
      const sp = readJson(p), base = path.join(ROOT, path.dirname(p));
      if (sp.voice && !fs.existsSync(path.resolve(base, sp.voice.audio ?? ''))) {
        delete sp.voice;
        for (const s of sp.scenes) for (const b of s.beats) if (b.lines) { b.say = b.say || 'এখানে সংলাপ বসবে'; delete b.lines; }
      }
      return { file: stills(sp, base, middle(2))[0], label: path.basename(path.dirname(p)) === 'templates' ? path.basename(p, '.template.json') : path.basename(path.dirname(p)) };
    });
    await frameGrid('style_frames.jpg', 'স্টাইল: তৈরি ভিডিওর ফ্রেম', grab(['examples/salma/screenplay.json', 'examples/voice_episode/screenplay.json', 'examples/acting_test/screenplay.json', 'examples/motion_test/screenplay.json']), 'examples/');
    await frameGrid('style_frames_extended.jpg', 'স্টাইল: শহর ও গ্রাম', grab(['assets/templates/modern_cafe_drama.template.json', 'assets/templates/office_thriller.template.json', 'assets/templates/health_family.template.json', 'assets/templates/screenplay.template.json']), 'assets/templates/');
  },

  async templates() {
    const list = { modern_cafe_drama: 'modern_cafe_drama', office_thriller: 'office_thriller', health_family: 'health_family', realistic_environments: 'realistic_environments', screenplay_village: 'screenplay', voice_srt_drama: 'voice_srt_drama', realistic_environments: 'realistic_environments' };
    for (const [out, name] of Object.entries(list)) {
      const sp = readJson(`assets/templates/${name}.template.json`); if (!sp.scenes) continue; // location lists have no preview
      if (sp.voice && !fs.existsSync(path.join(A, 'templates', sp.voice.audio ?? ''))) { delete sp.voice; for (const s of sp.scenes) for (const b of s.beats) if (b.lines) { b.say = 'এখানে সংলাপ বসবে'; delete b.lines; } }
      fs.copyFileSync(stills(sp, path.join(A, 'templates'), middle(3))[1], path.join(A, 'templates', `preview_${out}.jpg`));
      console.log(`  assets/templates/preview_${out}.jpg`);
    }
  },
};

(async () => {
  const names = only ?? Object.keys(JOBS), bad = names.filter(n => !JOBS[n]);
  if (bad.length) { console.error('unknown group: ' + bad.join(' ') + '. Known: ' + Object.keys(JOBS).join(' ')); process.exit(1); }
  browser = await launch(); page = await browser.newPage({ viewport: { width: W, height: 1080 } });
  const failed = [];
  for (const n of names) { console.log(n); try { await JOBS[n](); } catch (e) { failed.push(n); console.error(n, e.stack); } }
  await browser.close();
  fs.rmSync(TMP, { recursive: true, force: true });
  if (failed.length) { console.error('FAILED: ' + failed.join(' ')); process.exit(1); }
})();
