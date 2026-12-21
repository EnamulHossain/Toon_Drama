// =====================================================================================
//  CINEMATOGRAPHY DIRECTOR TEST
//  Verifies:
//   1. Reverse-action shot rule: snatch / grab_shoulder / give get auto 1.45× hands_prop
//      punch-in, while descend / fall get high angle and climb_out / step_up get low angle.
//   2. Establishing motion rule: 4 consecutive descriptive/wide beats in the graveyard
//      automatically progress wide_establish -> detail_pan -> close_corner -> reverse_wide
//      with genuinely distinct camera zooms & pan centers (Ken Burns choreography).
//   3. Screen-space thumbnail scorer: rejects cards/empty/sleeping frames, prefers
//      high emotion + dramatic lighting contrast + clear close/punch-in framing.
//  Run: node examples/cinematography_test.js
// =====================================================================================
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { build } = require('../engine/play');
const { check } = require('../engine/check');
const { pickBestThumb, scoreCandidate } = require('../engine/thumb');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'btd_cine_'));
const spPath = path.join(tmpDir, 'screenplay.json');

const sp = {
  title: 'Cinematography Test',
  autoSound: false,
  characters: [
    { id: 'jamal', name: 'জামাল', gender: 'male', age: 'adult' },
    { id: 'maqbul', name: 'মকবুল', gender: 'male', age: 'middle' },
  ],
  locations: [
    { id: 'grave', type: 'mossy_graveyard_fog', time: 'night' },
    { id: 'pit', type: 'ruined_mud_pit', time: 'dusk' },
    { id: 'room', type: 'room', time: 'night' },
  ],
  scenes: [
    // Scene 0: 4 consecutive descriptive/VO wide beats in graveyard (must NOT stay stuck on 4 identical wides!)
    {
      location: 'grave',
      cast: ['maqbul@680'],
      beats: [
        { by: 'narrator', vo: true, say: 'রাতের নিস্তব্ধ কবরস্থান।', shot: 'wide', dur: 2.2 },
        { by: 'narrator', vo: true, say: 'চারদিকে ঘন কুয়াশা জমেছে।', shot: 'wide', dur: 2.2 },
        { by: 'narrator', vo: true, say: 'পুরোনো কবরের গায়ে শ্যাওলা।', shot: 'wide', dur: 2.2 },
        { by: 'narrator', vo: true, say: 'দূর থেকে বাঁশঝাড়ের শব্দ।', shot: 'wide', dur: 2.2 },
      ],
    },
    // Scene 1: Reverse-action subCuts (snatch -> descend, grab_shoulder -> climb_out) + climax shocked close-up
    {
      location: 'pit',
      cast: ['maqbul@760', 'jamal@1140'],
      beats: [
        { do: ['snatch:jamal>maqbul:spade', 'then', 'descend:jamal:pit'], dur: 5.0, shot: 'wide' },
        { do: ['climb_out:jamal>1280', 'then', 'grab_shoulder:maqbul>jamal'], dur: 5.2, shot: 'wide' },
        { by: 'maqbul', say: 'থামো! ওখানে কিছু আছে!', emotion: 'shocked', shot: 'close', dur: 2.5 },
      ],
    },
    // Scene 2: Bad thumb candidates (empty card + sleeping wide)
    {
      location: 'room',
      cast: ['jamal@620'],
      beats: [
        { insert: { type: 'card', value: 'কয়েকদিন পর' }, dur: 1.5 },
        { do: ['sleep:jamal'], shot: 'wide', dur: 2.2 },
        { by: 'jamal', say: 'সব ঠিক আছে।', emotion: 'neutral', shot: 'wide', dur: 2.0 },
      ],
    },
  ],
};
fs.writeFileSync(spPath, JSON.stringify(sp, null, 2));

const rep = check({ screenplay: spPath });
assert.strictEqual(rep.errors.length, 0, 'check errors: ' + rep.errors.join('; '));

const P = build({ screenplay: 'screenplay.json', baseDir: tmpDir });
const [g0, g1, g2, g3, bSnatchDesc, bClimbGrab, bShocked, bCard, bSleep, bNeutral] = P.beats;

// 1. Establishing motion rule: graveyard's 4 consecutive wide beats become distinct Ken Burns shots
assert.strictEqual(g0.estMode, 'wide_establish', 'beat 0 should be wide_establish');
assert.strictEqual(g1.estMode, 'detail_pan', 'beat 1 should auto-switch to detail_pan');
assert.strictEqual(g2.estMode, 'close_corner', 'beat 2 should auto-switch to close_corner');
assert.strictEqual(g3.estMode, 'reverse_wide', 'beat 3 should auto-switch to reverse_wide');

const c0 = P.camAt(g0, 1.0), c1 = P.camAt(g1, 1.0), c2 = P.camAt(g2, 1.0), c3 = P.camAt(g3, 1.0);
assert(c1.z > 1.2 && c2.z > c1.z, `establishing zooms must escalate (wide ${c0.z.toFixed(2)} -> detail ${c1.z.toFixed(2)} -> close ${c2.z.toFixed(2)})`);
assert(Math.abs(P.camAt(g1, 0.1).x - P.camAt(g1, 2.0).x) > 40, 'detail_pan must actually pan horizontally');
assert(P.camAt(g3, 0.1).z > P.camAt(g3, 2.0).z, 'reverse_wide must gently pull back');

// 2. Reverse-action shot rule: snatch = 1.45x hands_prop punch-in, descend = high angle, climb_out = low angle
assert(bSnatchDesc.subCuts && bSnatchDesc.subCuts.length === 2, 'snatch+descend must split into 2 subCuts');
assert.strictEqual(bSnatchDesc.subCuts[0].focus, 'hands_prop');
assert.strictEqual(bSnatchDesc.subCuts[0].punchZoom, 1.45);
assert.strictEqual(bSnatchDesc.subCuts[1].angle, 'high');

const camSnatch = P.camAt(bSnatchDesc, 0.4);
const camDesc = P.camAt(bSnatchDesc, bSnatchDesc.subCuts[1].t0 + 0.4);
assert(camSnatch.z >= 1.45, `snatch subCut must punch in >= 1.45x, got ${camSnatch.z.toFixed(2)}`);
assert(camDesc.tilt < 0, 'descend high angle must tilt downward');

assert.strictEqual(bClimbGrab.subCuts[0].angle, 'low');
assert.strictEqual(bClimbGrab.subCuts[1].focus, 'hands_prop');
assert.strictEqual(bClimbGrab.subCuts[1].punchZoom, 1.45);

const camClimb = P.camAt(bClimbGrab, 0.4);
assert(camClimb.tilt > 0, 'climb_out low angle must tilt upward');

// 3. Screen-space thumbnail scorer picks the shocked close-up over cards, sleepy, neutral, empty, and graveyard fog
const best = pickBestThumb(P);
assert.strictEqual(best.beat, bShocked, `expected shocked close-up beat as best thumb, got scene ${best.beat?.si} beat ${best.beat?.bi} (${best.tags.join(', ')})`);
const sCard = scoreCandidate(P, bCard, bCard.T0 + 0.7);
const sSleep = scoreCandidate(P, bSleep, bSleep.T0 + 1.1);
const sNeutral = scoreCandidate(P, bNeutral, bNeutral.T0 + 1.0);
assert(sCard.score < 0, 'text/black card must get negative thumb score');
assert(best.score > sSleep.score && best.score > sNeutral.score, 'best thumb must outscore sleeping and neutral wide shots');

// 4. Full SVG integrity / zero NaN sweep across all beats
for (const b of P.beats) {
  for (const f of [0, 0.25, 0.5, 0.75, 0.99]) {
    const svg = P.frame(b.T0 + (b.T1 - b.T0) * f);
    assert(svg && !/\bNaN\b|\bundefined\b/.test(svg), `Invalid SVG at scene ${b.si} beat ${b.bi} f=${f}`);
  }
}

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log(`cinematography_test PASSED: reverse-action punch-in/angles, establishing Ken Burns cycle, thumb scorer (best=${best.score}: ${best.tags.join('+')}) & NaN sweeps OK`);
