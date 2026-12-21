// Checks rich 2D character rendering: 2-tone cel-shading, directional rim light,
// contact/cast ground shadow, variable stroke weights, and secondary motion (hair, gamchha, saree aanchol, panjabi hem).
// Run: node examples/rich_render_test.js
const L = require('../engine/lib');
const LT = require('../engine/lighting');
const { design } = require('../engine/designer');

let ok = 0, bad = 0;
const check = (name, cond, detail = '') => {
  if (cond) { ok++; console.log('ok   ' + name); }
  else { bad++; console.log('FAIL ' + name + (detail ? ' :: ' + detail : '')); }
};
const clean = (svg) => !/\bNaN\b|\bundefined\b/.test(svg);

// 1. Variable stroke weight hierarchy
check('SW hierarchy outer > mid > feature > detail', L.SW.outer > L.SW.mid && L.SW.mid > L.SW.feature && L.SW.feature > L.SW.detail);

// 2. Character fixtures
const farmer = design({ id: 'farmer', gender: 'male', age: 'adult', headwear: 'gamchha', outfit: { type: 'panjabi_lungi', colors: { top: '#f4efe3', bottom: '#56698a' } } });
const woman = design({ id: 'saree_w', gender: 'female', age: 'adult', hair: { style: 'long' }, outfit: { type: 'saree', colors: { top: '#c9352b', accent: '#e9c24c' } } });
const girl = design({ id: 'girl', gender: 'female', age: 'child', hair: { style: 'pigtails' }, outfit: { type: 'salwar_kameez', colors: { top: '#2f8a8a', scarf: '#f4d35e' } } });
const braided = design({ id: 'braid_w', gender: 'female', age: 'young', hair: { style: 'braid' }, outfit: { type: 'salwar_kameez' } });

// 3. Cel-shading + rim light + ground shadow (moonlight & hurricane)
const moonL = LT.charLight(LT.sceneLight('night', false, 'clear', []), 500);
const lampL = LT.charLight(LT.sceneLight('night', true, 'clear', [{ x: 1100, y: 400, r: 420, col: '#ffcf7a', op: 0.8 }]), 860);

const sMoon = L.character({ ...woman, light: moonL, t: 0.4 });
check('front moonlight character has cel mask & cool rim', sMoon.includes('mask id="sm') && sMoon.includes('mask id="rm') && sMoon.includes('#8eaee6') && clean(sMoon));

const sLamp = L.character({ ...farmer, light: lampL, t: 0.4 });
check('front hurricane-lit character has warm rim & cel mask', sLamp.includes('mask id="rm') && sLamp.includes('#ffcf7a') && clean(sLamp));

const sSideL = L.characterSide({ ...woman, light: moonL, t: 0.4 }, 'left');
const sSideR = L.characterSide({ ...woman, light: moonL, t: 0.4 }, 'right');
check('side views (left & right) render cleanly with cel & rim', sSideL.includes('mask id="rm') && sSideR.includes('mask id="rm') && clean(sSideL) && clean(sSideR));

const sBack = L.characterBack({ ...farmer, light: lampL, t: 0.4 });
check('back view renders cleanly with cel & rim', sBack.includes('mask id="rm') && clean(sBack));

const sBackBraid = L.characterBack({ ...braided, light: moonL, wind: 0.6, t: 0.2 });
const sBackBraid2 = L.characterBack({ ...braided, light: moonL, wind: 0.6, t: 1.0 });
check('back-view braid sways dynamically over time', sBackBraid !== sBackBraid2 && clean(sBackBraid));

const sNoCel = L.character({ ...farmer, noCel: true, noRim: true });
check('noCel+noRim disables cel-shade and rim masks', !sNoCel.includes('mask id="sm') && !sNoCel.includes('mask id="rm') && clean(sNoCel));

// 4. Two-layer contact + cast ground shadow
const sh = L.groundShadowSvg({ light: lampL }, 46, 7.5, 0);
check('ground shadow emits two layered ellipses (cast + contact AO)', (sh.match(/<ellipse/g) || []).length === 2 && clean(sh));

// 5. Variable stroke weights inside actual rendered head/body SVG
const swMatches = [...sMoon.matchAll(/stroke-width="([\d.]+)"/g)].map(m => parseFloat(m[1]));
const distinctSW = new Set(swMatches.map(v => v.toFixed(1)));
check('character SVG uses multiple distinct stroke weights', distinctSW.size >= 5, `found ${distinctSW.size}: ${[...distinctSW].join(', ')}`);

// 6. Secondary motion / wind sway
const mwStill = L.motionWave({ t: 0.5, wind: 0 }, 'aanchol');
const mwWind = L.motionWave({ t: 0.5, wind: 0.8 }, 'aanchol');
check('motionWave responds strongly to wind', Math.abs(mwWind.tip - mwStill.tip) > 10);
const mwDrag = L.motionWave({ t: 0.5, drag: 1.0 }, 'gamchha');
check('motionWave applies trailing velocity drag', mwDrag.tip < mwStill.tip - 5);

const wCalm = L.character({ ...woman, wind: 0, t: 0.5 });
const wGust = L.character({ ...woman, wind: 0.9, t: 0.5 });
check('saree aanchol & hair respond to wind', wCalm !== wGust && clean(wGust));

const fCalm = L.character({ ...farmer, wind: 0, t: 0.5 });
const fGust = L.character({ ...farmer, wind: 0.9, t: 0.5 });
check('gamchha tails & panjabi hem respond to wind', fCalm !== fGust && clean(fGust));

const gT0 = L.character({ ...girl, wind: 0.5, t: 0.1 });
const gT1 = L.character({ ...girl, wind: 0.5, t: 0.9 });
check('pigtails & orna animate over time', gT0 !== gT1 && clean(gT0) && clean(gT1));

console.log(`\n${ok} ok, ${bad} failed`);
process.exit(bad ? 1 : 0);
