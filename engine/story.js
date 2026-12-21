// Story bible loader: story.json -> designed characters, locations, scenes.
const fs = require('fs'), path = require('path');
const K = require('./cast_presets');
const { design } = require('./designer');

// names people naturally write -> the five lighting presets of envs.js
const TIMES = { evening: 'dusk', sunset: 'golden', afternoon: 'golden', noon: 'day', dawn: 'morning', midnight: 'night' };
const withTime = (x) => (x && TIMES[x.time] ? { ...x, time: TIMES[x.time] } : x);

function loadStory(story, base = process.cwd()) {
  const raw = typeof story === 'string' ? JSON.parse(fs.readFileSync(path.resolve(base, story), 'utf8')) : (story || {});
  const chars = {}, bySpeaker = {};
  // a shared character library for a whole series: "library": "../library.json" ({ characters: [...] }). A character in the
  // screenplay with the same id overrides the library one (fields are merged); the rest of the library is available to every episode.
  let list = raw.characters || [];
  for (const lf of [].concat(raw.library ?? [])) {
    const lib = JSON.parse(fs.readFileSync(path.resolve(base, lf), 'utf8')), have = new Map(list.map(c => [c.id, c]));
    list = [...(lib.characters ?? []).filter(c => !have.has(c.id)), ...list.map(c => { const l = (lib.characters ?? []).find(x => x.id === c.id); return l ? { ...l, ...c } : c; })];
  }
  for (const c of list) {
    let o;
    if (c.preset && K[c.preset]) { o = { ...K[c.preset], ...(c.params || {}) }; o.__name = c.name ?? c.preset; o.__id = c.id; o.__desc = c.description ?? K[c.preset].__desc; }
    else o = design(c);
    if (c.onPhone) o.__phone = true;
    if (c.phoneLocation) o.__phoneLocation = c.phoneLocation;
    if (c.silhouette) o.__silhouette = true;
    chars[c.id] = o;
    for (const s of [].concat(c.speaker ?? [])) bySpeaker[s] = c.id;
  }
  const locations = {};
  // locations: [{ id, type, ... }]  or  { id: { type, ... } }
  const locList = Array.isArray(raw.locations) ? raw.locations : Object.entries(raw.locations || {}).map(([id, l]) => ({ id, ...l }));
  for (const l of locList) {
    const hasImg = !!(l?.bg || l?.bgImage || l?.layers?.bg);
    locations[l.id] = withTime({ time: 'day', ...(hasImg && !l.type ? { type: 'image' } : {}), ...l, __baseDir: base });
  }
  if (Array.isArray(raw.scenes)) raw.scenes = raw.scenes.map(withTime);
  const nar = raw.narrator === undefined ? null : raw.narrator;
  return {
    raw, chars, bySpeaker, locations,
    narrator: nar === null ? null : (typeof nar === 'object' ? nar : { speaker: nar, character: bySpeaker[nar] ?? null, onScreen: true }),
    titleCard: raw.titleCard ?? null, endCard: raw.endCard ?? null, scenes: raw.scenes ?? null,
  };
}
module.exports = { loadStory };
