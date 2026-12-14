// Story bible loader: story.json -> designed characters, locations, scenes.
const fs = require('fs'), path = require('path');
const K = require('./cast_presets');
const { design } = require('./designer');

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
  for (const l of raw.locations || []) locations[l.id] = { time: 'day', ...l };
  const nar = raw.narrator === undefined ? null : raw.narrator;
  return {
    raw, chars, bySpeaker, locations,
    narrator: nar === null ? null : (typeof nar === 'object' ? nar : { speaker: nar, character: bySpeaker[nar] ?? null, onScreen: true }),
    titleCard: raw.titleCard ?? null, endCard: raw.endCard ?? null, scenes: raw.scenes ?? null,
  };
}
module.exports = { loadStory };
