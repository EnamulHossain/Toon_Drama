// Checks the automatic QA (engine/qa.js) with a made-up film. Run: node examples/qa_test.js
const { qa } = require('../engine/qa');
let ok = 0, bad = 0;
const check = (name, cond) => { cond ? ok++ : bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name); };
const beat = (bi, o = {}) => ({ si: 0, bi, shot: 'medium', on: ['a'], speaker: 'a', T0: bi * 2, T1: bi * 2 + 2, cut: true, kit: { sc: 1 }, ...o });
const mk = (beats, states) => ({ beats, stateAt: (b, t) => states[b.bi] ?? states.all });
const person = (x, z = 1) => ({ vis: true, x, zScale: z });

const same = mk([...Array(8)].map((_, i) => beat(i)), { all: { a: person(500) } });
check('eight identical tight shots are flagged', qa(same).some(m => m.includes('cuts in a row')));
const mixed = mk([...Array(8)].map((_, i) => beat(i, { shot: i % 2 ? 'close' : 'medium' })), { all: { a: person(500) } });
check('alternating sizes are fine', !qa(mixed).some(m => m.includes('cuts in a row')));

const swap = mk([beat(0, { on: ['a', 'b'], shot: 'two' }), beat(1, { speaker: 'b', on: ['a', 'b'], shot: 'two' })], { 0: { a: person(500), b: person(900) }, 1: { a: person(900), b: person(500) } });
check('two people swapping sides across a cut are flagged', qa(swap).some(m => m.includes('swap sides')));
const steady = mk([beat(0, { on: ['a', 'b'], shot: 'two' }), beat(1, { speaker: 'b', on: ['a', 'b'], shot: 'two' })], { all: { a: person(500), b: person(900) } });
check('people who stay on their sides are fine', !qa(steady).some(m => m.includes('swap sides')));

const covered = mk([beat(0, { speaker: 'a', on: ['a', 'b'] })], { all: { a: person(700, 0.9), b: person(720, 1.2) } });
check('a speaker with somebody in front is flagged', qa(covered).some(m => m.includes('covers the face')));
const apart = mk([beat(0, { speaker: 'a', on: ['a', 'b'] })], { all: { a: person(400, 0.9), b: person(1200, 1.2) } });
check('people far apart are fine', !qa(apart).some(m => m.includes('covers the face')));

// 4. blank background edge exposed during pan/zoom
const edgeGap = mk([beat(0, { kit: { sc: 1, bw: 1920, bh: 1080 }, camStart: { x: 960, y: 540, z: 1 }, camEnd: { x: 1200, y: 540, z: 1 } })], { all: { a: person(960) } });
check('pan exposing blank right edge is flagged', qa(edgeGap).some(m => m.includes('blank background edge')));
const edgeOk = mk([beat(0, { kit: { sc: 1, bw: 3840, bh: 1080 }, camStart: { x: 960, y: 540, z: 1 }, camEnd: { x: 1800, y: 540, z: 1 } })], { all: { a: person(1200) } });
check('wide panorama pan inside bounds is fine', !qa(edgeOk).some(m => m.includes('blank background edge')));

// 5. character cut off at screen edge / head clipped
const cutRight = mk([beat(0, { on: ['a'], camStart: { x: 960, y: 540, z: 1 } })], { all: { a: person(1910) } });
check('character cut off at right edge is flagged', qa(cutRight).some(m => m.includes('cut off at the right edge')));
const headClip = mk([beat(0, { shot: 'medium', on: ['a'], kit: { sc: 1.5, floor: 965 }, camStart: { x: 960, y: 1050, z: 1.45 } })], { all: { a: person(960) } });
check('head clipped at top edge is flagged', qa(headClip).some(m => m.includes('head is cut off')));

// 6. speech bubble overlapping face
const bubHit = mk([beat(0, { say: 'হ্যালো!', on: ['a'], kit: { sc: 1.5, floor: 965 }, camStart: { x: 960, y: 980, z: 1.45 } })], { all: { a: person(960) } });
check('speech bubble overlapping face is flagged', qa(bubHit).some(m => m.includes('speech bubble')));
const bubOk = mk([beat(0, { say: 'হ্যালো!', on: ['a'], kit: { sc: 1.0, floor: 965 }, camStart: { x: 960, y: 540, z: 1.0 } })], { all: { a: person(960) } });
check('well-framed speech bubble with headroom is fine', !qa(bubOk).some(m => m.includes('speech bubble')));

console.log(`\n${ok} ok, ${bad} failed`); process.exit(bad ? 1 : 0);
