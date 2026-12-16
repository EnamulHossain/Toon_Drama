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
  for (const c of raw.characters || []) {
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
  for (const l of locList) locations[l.id] = withTime({ time: 'day', ...l });
  if (Array.isArray(raw.scenes)) raw.scenes = raw.scenes.map(withTime);
  const nar = raw.narrator === undefined ? null : raw.narrator;
  return {
    raw, chars, bySpeaker, locations,
    narrator: nar === null ? null : (typeof nar === 'object' ? nar : { speaker: nar, character: bySpeaker[nar] ?? null, onScreen: true }),
    titleCard: raw.titleCard ?? null, endCard: raw.endCard ?? null, scenes: raw.scenes ?? null,
  };
}
module.exports = { loadStory };
