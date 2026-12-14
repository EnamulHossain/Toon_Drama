// DIRECTOR MODE template — hand-direct shots using the characters & locations designed in story.json.
// Put next to story.json, data/voice.mp3, data/transcript.json. Replace <SKILL> with the skill folder path.
// Review: node <SKILL>/engine/make.js --storyboard storyboard.js --out output --stills   Final: ... --preview
const F = require('<SKILL>/engine/framework');
const { loadStory } = require('<SKILL>/engine/story');
const E = require('<SKILL>/engine/envs');
const { animal } = require('<SKILL>/engine/animals');
const { S, g, rect, text, kf, cam, memoryFX, darkFX } = F;

const ST = loadStory('story.json', __dirname);              // designed characters: ST.chars.<id>
const PR = F.project({ baseDir: __dirname, transcript: 'data/transcript.json', voice: 'data/voice.mp3',
  gaps: [[0, 0.4]],                                       // add [0, 3] + a title shot if you want a title card
  narrator: 0, dialogue: [] });
const { A, actor, sbub, shot } = PR;

// one location kit per place/time (k.draw(c), k.floor, k.sc, k.slots)
const home = E.kit({ ...ST.locations[Object.keys(ST.locations)[0]] });
const [c1, c2] = Object.keys(ST.chars);

shot(0, A(PR.AUDIO_END) + PR.TAIL, (c) => {               // replace with real shots, cut on sentence times!
  let s = home.draw(c);
  s += actor(ST.chars[c1], { spk: 0, expr: 'neutral', look: 1 }, c, home.slots[0], home.floor, home.sc, 1);
  if (ST.chars[c2] && !ST.chars[c2].__animal) s += actor(ST.chars[c2], { expr: 'neutral', look: -1 }, c, home.slots[1], home.floor, home.sc, 2);
  s += sbub(0, c, home.slots[0], home.floor - home.sc * 340);
  return cam(s, kf(c.lt, [[0, { x: 960, y: 560, z: 1.0 }], [8, { x: home.slots[0], y: home.floor - 300, z: 1.5 }]]));
}, { type: 'dip', d: 0.6 });
shot(A(PR.AUDIO_END) + PR.TAIL, PR.TOTAL, () => `<rect width="1920" height="1080" fill="#000"/>`, { type: 'dip', d: 0.6 });

PR.mood(0, PR.TOTAL, 'theme');
module.exports = PR;
