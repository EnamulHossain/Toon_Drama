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
console.log(`\n${ok} ok, ${bad} failed`); process.exit(bad ? 1 : 0);
