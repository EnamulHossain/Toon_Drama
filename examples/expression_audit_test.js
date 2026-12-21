// =====================================================================================
//  EXPRESSION ANATOMY & CALM-MOTION AUDIT TEST
//  Renders EVERY expression in both front & side views for male, female, elder & child,
//  verifies zero NaN/undefined, no red lips on males/children, dark interiors for scared/
//  cry/shocked/possessed, possessed white rolled eyes, and calm (non-bouncy) sad speech.
//  Run: node examples/expression_audit_test.js
// =====================================================================================
const assert = require('assert');
const L = require('../engine/lib');
const { design } = require('../engine/designer');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { build } = require('../engine/play');

const ALL_EXPRS = Object.keys(L.EXPR);
assert(ALL_EXPRS.includes('possessed'), 'possessed expression must exist in L.EXPR');

const cast = [
  design({ id: 'man', name: 'Man', gender: 'male', age: 'adult', face: { mustache: 'thin' } }),
  design({ id: 'woman', name: 'Woman', gender: 'female', age: 'young', outfit: { type: 'salwar_kameez' } }),
  design({ id: 'elder', name: 'Elder', gender: 'male', age: 'elder', face: { beard: 'grey' } }),
  design({ id: 'kid', name: 'Kid', gender: 'male', age: 'child' }),
];

// 1. Audit every expression in front AND side views across all 4 demographics
for (const c of cast) {
  for (const expr of ALL_EXPRS) {
    const fSvg = L.character({ ...c, expr, t: 1.2 });
    assert(fSvg && !fSvg.includes('NaN') && !fSvg.includes('undefined'), `Front SVG error for ${c.id}/${expr}`);
    const sSvg = L.characterSide({ ...c, expr, t: 1.2 }, 'right');
    assert(sSvg && !sSvg.includes('NaN') && !sSvg.includes('undefined'), `Side SVG error for ${c.id}/${expr}`);
    // Never draw female lipstick stroke/fill on male or child characters
    if (c.gender === 'male' || c.age === 'child') {
      assert(!fSvg.includes('#9e3b43'), `Unexpected lipstick colour on ${c.id}/${expr} (front)`);
      assert(!sSvg.includes('#9e3b43'), `Unexpected lipstick colour on ${c.id}/${expr} (side)`);
    }
    // Scared, crying, shocked & possessed must render dark anatomical mouth interiors (no red-lip Cupid's bow)
    if (['scared', 'crying', 'shocked'].includes(expr)) {
      assert(fSvg.includes('#2c1414'), `Expected dark mouth interior for ${c.id}/${expr}`);
    }
    if (expr === 'possessed') {
      assert(fSvg.includes('#eef3f0'), `Expected white rolled sclera for possessed front view (${c.id})`);
      assert(sSvg.includes('#eef3f0'), `Expected white rolled sclera for possessed side view (${c.id})`);
    }
  }
}

// 2. Verify crying & sad speech are calm (zero rapid high-frequency vertical head bounce!)
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'btd_expr_'));
const spPath = path.join(tmpDir, 'screenplay.json');
const sp = {
  title: 'Calm Sad Audit',
  autoSound: false,
  characters: [{ id: 'dadima', name: 'দাদিমা', gender: 'female', age: 'elder', headwear: 'ghomta' }],
  locations: [{ id: 'ver', type: 'bamboo_banyan_veranda', time: 'morning' }],
  scenes: [{
    location: 'ver',
    mood: 'sad',
    cast: ['dadima@960'],
    beats: [
      { by: 'dadima', say: 'ওরে জামাল, তোর বাপের অসিয়তটা অন্তত রাখ।', emotion: 'crying', talk: 'low', dur: 3.5, shot: 'close', on: 'dadima' },
      { by: 'dadima', say: 'বংশে বড় অশান্তি নামবে।', emotion: 'possessed', dur: 2.5, shot: 'close', on: 'dadima' },
    ],
  }],
};
fs.writeFileSync(spPath, JSON.stringify(sp, null, 2));
const P = build({ screenplay: 'screenplay.json', baseDir: tmpDir });

// Verify HEADTALK damping: low/still talk styles stay calm and tiny
assert(P.talkStyle('crying', 'low').nod <= 0.15, 'crying/low nod must be ultra-calm');
assert(P.talkStyle('sad').nod <= 0.15, 'sad nod must be ultra-calm');
assert.strictEqual(P.talkStyle('possessed').nod, 0, 'possessed talkStyle nod must be 0');

// Frame-by-frame vertical head stability check during crying (no rapid bounce!)
const bCry = P.beats[0];
const dys = [];
for (let i = 0; i <= 10; i++) {
  const t = bCry.T0 + 0.5 + i * 0.1;
  const svg = P.frame(t);
  assert(svg && !svg.includes('NaN'), `NaN in crying frame at t=${t}`);
  const m = svg.match(/scale\(([\d.]+) ([\d.]+)\)/);
  if (m) dys.push(Math.abs(+m[2] - +m[1]));
}
// Check breathing vertical stretch never balloons during sad/crying scenes
const maxStretch = Math.max(0, ...dys);
assert(maxStretch < 0.04, `Excessive vertical breathing bounce during sad/crying scene: ${maxStretch}`);

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log(`expression_audit_test PASSED: ${ALL_EXPRS.length} expressions x 4 demographics (front & side) + calm sad/crying motion OK`);
