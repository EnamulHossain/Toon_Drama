// Checks the light on the people (engine/lighting.js). Run: node examples/lighting_test.js
const L = require('../engine/lighting');
const uid = (p) => p + Math.random().toString(36).slice(2, 7);
let ok = 0, bad = 0;
const check = (name, cond) => { cond ? ok++ : bad++; console.log((cond ? 'ok   ' : 'FAIL ') + name); };

const night = L.sceneLight('night', false, 'clear', []);
check('outdoor night has a blue ambient', night.amb && night.amb[0] === '#283675');
check('indoor night uses the indoor ambient', L.sceneLight('night', true, 'clear', []).amb[0] === '#1c2548');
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

const cLamp = L.charLight(lamped, 850);
check('charLight points toward nearby lamp on the right', cLamp.hasLamp && cLamp.dir === 1 && cLamp.col === '#ffcf7a');
check('charLight raises rim opacity near a hurricane lamp', cLamp.rimOp >= 0.7);
const cMoon = L.charLight(night, 500);
check('charLight gives cool moonlight rim at night', !cMoon.hasLamp && cMoon.col === '#8eaee6' && cMoon.rimOp >= 0.65);
const cDay = L.charLight(L.sceneLight('day', false, 'clear', []), 500);
check('skipCel wrap returns figure directly when no ambient or lamp', L.wrap('<g/>', L.sceneLight('day', false, 'clear', []), 500, 6, uid, { skipCel: true }) === '<g/>');
const wSkip = L.wrap('<g/>', lamped, 1000, 6, uid, { skipCel: true });
check('skipCel wrap preserves ambient & lamp wash without feOffset edge blur', wSkip.includes('#ffcf7a') && !wSkip.includes('feOffset'));
check('charLight returns null when light is off', L.charLight(null, 500) === null);
check('day charLight has subtle shade and rim', cDay.shadeOp > 0 && cDay.rimOp > 0);

// Contrast-safe color grading (screen + radial multiply, never flat opaque wash)
const gCool = L.gradeFX('cool_thriller', 1920, 1080, { uid });
check('cool_thriller uses radialGradient multiply + screen highlights', gCool.includes('radialGradient') && gCool.includes('mix-blend-mode:multiply') && gCool.includes('mix-blend-mode:screen'));
check('cool_thriller preserves warm key-light highlight', gCool.includes('#ffd59a'));
const gGold = L.gradeFX('golden_drama', 1920, 1080, { uid });
check('golden_drama uses split-tone multiply + screen', gGold.includes('multiply') && gGold.includes('screen'));
const gNoir = L.gradeFX('noir_mono', 1920, 1080, { uid });
check('noir_mono keeps color desaturation + contrast screen lift', gNoir.includes('mix-blend-mode:color') && gNoir.includes('mix-blend-mode:screen'));

// Contrast-safe darkness vignette
const dk = L.darkFX(0.8, 1920, 1080, { uid });
check('darkFX uses radial multiply gradient instead of flat sheet', dk.includes('radialGradient') && dk.includes('mix-blend-mode:multiply'));

// Volumetric light cones (torch, window, lamp)
const vcTorch = L.volumetricCone(400, 300, { kind: 'torch', angle: 24, T: 1.2, uid });
check('volumetricCone torch emits screen-blended dual cone + dust', vcTorch.includes('mix-blend-mode:screen') && vcTorch.includes('rotate(24.0)') && vcTorch.includes('<circle'));
const vcWin = L.volumetricCone(500, 160, { kind: 'window', angle: -12, uid });
check('volumetricCone window emits screen-blended ray', vcWin.includes('mix-blend-mode:screen') && vcWin.includes('rotate(-12.0)'));

// Ground-band fog strictly clipped below knee/ground level (never over faces)
const gf = L.groundFogBand(1920, 1080, 1.5, { nt: true, topY: 790, uid });
check('groundFogBand clips fog strictly to y >= 790 ground band', gf.includes('clipPath') && gf.includes('y="790"') && gf.includes('stop-opacity="0"'));

// Env overlay integration check: weather='fog' emits NO flat grey full-screen rect
const E = require('../engine/envs');
const fogKit = E.kit({ type: 'mossy_graveyard_fog', time: 'night', weather: 'fog' });
const fogSvg = fogKit.draw({ T: 0.5, lt: 0.5 });
check('foggy graveyard overlay uses ground-band fog, never flat #e8ecef rect', !fogSvg.includes('fill="#e8ecef" opacity=".24"') && fogSvg.includes('gfc'));
const winKit = E.kit({ type: 'minimal_bedroom', time: 'morning' });
const winSvg = winKit.draw({ T: 0.5, lt: 0.5 });
check('window bedroom emits volumetric screen-blended sunbeam cone', winSvg.includes('vcO') && winSvg.includes('mix-blend-mode:screen'));

const PR = require('../engine/props');
const fs = require('fs');
const flR = PR.held('flashlight', { lit: true, t: 0.5 });
const flL = PR.held('torch', { lit: true, dir: -1, t: 0.5 });
const flOff = PR.held('flashlight', { lit: false });
const gF = PR.gripOf('flashlight');
check('flashlight prop embeds beam locked to lens (+20,0) with center grip (0,0)', flR.includes('translate(20.0 0.0)') && flR.includes('vcO') && flR.includes('vcS') && gF.g1[0] === 0 && gF.g1[1] === 0);
check('torch alias mirrors cleanly when dir=-1 and disables beam when lit=false', flL.includes('scale(-1 1)') && flL.includes('vcO') && !flOff.includes('vcO'));
const playSrc = fs.readFileSync(require.resolve('../engine/play'), 'utf8');
check('play.js does not slap downward volumetricCone onto scene hurricane lamps', !playSrc.includes("LT.volumetricCone(l.x, l.y"));

console.log(`\n${ok} ok, ${bad} failed`);
process.exit(bad ? 1 : 0);
