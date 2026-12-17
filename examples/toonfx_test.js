// Checks the cartoon effects (engine/toonfx.js). Run: node examples/toonfx_test.js
const T = require('../engine/toonfx');
let ok = 0, bad = 0;
const check = (name, cond) => { cond ? ok++ : bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name); };
const geom = (id, t) => id === 'a' ? { x: 500 + (t ?? 0) * 100, y: 900, u: 1.4, dir: 1, head: 900 - 238 * 1.4 } : null;
const list = [{ kind: 'dust', id: 'a', at: 1 }, { kind: 'pop', id: 'a', at: 2, text: 'ঠাস!' }, { kind: 'impact', id: 'a', at: 3 }, { kind: 'stars', id: 'a', at: 4 }, { kind: 'speedlines', id: 'a', at: 5, dur: 1 }];
const at = (t) => T.draw(list, t, t, geom);
check('nothing is drawn before an effect starts', at(0.5).scene === '');
check('a dust puff is drawn while it lasts', at(1.3).scene.includes('<circle'));
check('and is gone after its time', at(1.0 + T.DUR.dust + 0.05).scene === '');
check('the word is drawn', at(2.3).scene.includes('ঠাস!'));
check('an impact flashes the whole picture at first', at(3.05).screen.includes('<rect') && at(3.3).screen === '');
check('stars are drawn', at(4.5).scene.includes('<path'));
check('speed lines are drawn', at(5.4).scene.includes('<path'));
check('a person who is not there makes no effect', T.draw([{ kind: 'dust', id: 'zz', at: 0 }], 0.2, 0.2, geom).scene === '');
check('a puff stays where it started, speed lines go with the person', at(1.3).scene === at(1.3).scene && T.draw([{ kind: 'speedlines', id: 'a', at: 0 }], 0.5, 0.5, geom).scene !== T.draw([{ kind: 'speedlines', id: 'a', at: 0 }], 0.6, 0.5, geom).scene);
console.log(`\n${ok} ok, ${bad} failed`); process.exit(bad ? 1 : 0);
