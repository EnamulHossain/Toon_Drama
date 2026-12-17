// Checks the light on the people (engine/lighting.js). Run: node examples/lighting_test.js
const L = require('../engine/lighting');
const uid = (p) => p + Math.random().toString(36).slice(2, 7);
let ok = 0, bad = 0;
const check = (name, cond) => { cond ? ok++ : bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name); };

const night = L.sceneLight('night', false, 'clear', []);
check('outdoor night has a blue ambient', night.amb && night.amb[0] === '#222d66');
check('indoor night uses the indoor ambient', L.sceneLight('night', true, 'clear', []).amb[0] === '#141a34');
check('day has no ambient colour', L.sceneLight('day', false, 'clear', []).amb === null);
check('rain adds an ambient', L.sceneLight('day', false, 'rain', []).amb !== null);
check('unknown time falls back to day', L.sceneLight('nonsense', false, 'clear', []).time === 'nonsense');

const lamped = L.sceneLight('night', true, 'clear', [{ x: 1000, y: 300, r: 400, col: '#ffcf7a', op: 0.7 }]);
const w = L.wrap('<g/>', lamped, 1000, 6, uid);
check('figure next to a lamp gets a warm light', w.includes('#ffcf7a'));
const far = L.wrap('<g/>', lamped, 100, 6, uid);
check('figure far from the lamp gets no warm light', !far.includes('#ffcf7a'));
check('no light means the figure is returned unchanged', L.wrap('<g/>', null, 0, 6, uid) === '<g/>');
check('filter ids are unique per call', L.wrap('<g/>', lamped, 1000, 6, uid) !== w);

console.log(`\n${ok} ok, ${bad} failed`);
process.exit(bad ? 1 : 0);
