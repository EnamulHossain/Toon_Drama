// =====================================================================================
//  UI OVERLAYS TEST — Data-Driven JSON Sticker Templates & Auto-Safe Placement
//  Run: node examples/ui_overlays_test.js
// =====================================================================================
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const UI = require('../engine/ui_overlays');
const { build } = require('../engine/play');

// 1. All 8 required core JSON templates render clean SVG (zero hardcoding, custom Bangla text/colors)
const CUSTOM_SPECS = [
  { type: 'badge', bars: [{ label: 'চা', pct: 80, color: '#f4a261' }, { label: 'ঘুম', pct: 10, color: '#e63946' }], tag: 'লাইভ' },
  { type: 'badge', left: { text: 'বৃষ্টি', icon: 'warn', color: '#457b9d' }, right: { text: 'চা', icon: 'flame', color: '#e76f51' }, result: '= আড্ডা!' },
  { type: 'meter', title: 'মুড মিটার', from: 'রাগী', to: 'খুশি', chip: 'টাকা', error: 'ERROR!', errorAt: 0.5 },
  { type: 'stamp', text: 'APPROVED!', color: '#00a896', angle: -8 },
  { type: 'counter', display: '99×2', displayFinal: 'BOOM!', rightTitle: 'স্কোর', countTo: 100, countDur: 1.0, finalText: 'জয়!' },
  { type: 'converter', label: 'ভাত → ঘুম', input: 'বিরিয়ানি', outputTop: 'STATUS', output: 'ঘুম', smoke: true },
  { type: 'radar', from: 'মিরপুর', to: 'মতিঝিল', movingLabel: 'বাস', pill: 'জ্যাম!' },
  { type: 'chat_popup', sender: 'বস • এখনই', text: 'অফিসে আসো!', tail: 'right' },
  { type: 'card', header: 'ব্রেকিং নিউজ', title: 'আগামীকাল ছুটি!', subtitle: 'সবাই খুশি', subtitleIcon: 'check' },
  { type: 'card', fullscreen: true, rays: true, header: 'সমাপ্ত', headerIcon: 'pin', title: 'গল্প শেষ', footer: 'ধন্যবাদ' },
  { type: 'alert_btn', text: 'DANGER', icon: 'warn', shake: true },
  { type: 'avatar_box', watch: true, watchLabel: 'সময় শেষ', question: true, badges: ['SQL', 'XSS'] },
  { type: 'symbol', text: '!', bg: '#ffd166', color: '#d62828' },
  { type: 'siren', color: '#e63946' },
];

for (const spec of CUSTOM_SPECS) {
  for (const [W, H] of [[1080, 1920], [1920, 1080]]) {
    const svg = UI.drawOverlays(spec, W, H, 1.8, 1.8, 4.0, {});
    assert(svg && typeof svg === 'string', `Template ${spec.type} produced empty SVG (${W}x${H})`);
    assert(!svg.includes('NaN') && !svg.includes('undefined'), `Template ${spec.type} produced NaN/undefined (${W}x${H})`);
  }
}

// 2. All 17 backwards-compatible presets render cleanly
const presetNames = Object.keys(UI.PRESETS);
assert(presetNames.length >= 17, `Expected >=17 presets, got ${presetNames.length}`);
for (const name of presetNames) {
  const svg = UI.drawOverlays(name, 1080, 1920, 2.0, 2.0, 5.0, {});
  assert(svg && !svg.includes('NaN') && !svg.includes('undefined'), `Preset "${name}" produced invalid SVG`);
}

// 3. Auto-safe placement solver tests
{
  // 3a. Must shift UP above an overlapping speech bubble (9:16)
  const resBub = UI.placeSafe(
    { x: 540, y: 500, w: 600, h: 200 },
    { W: 1080, H: 1920, bubbleRects: [[240, 440, 840, 580]], headTops: [], placed: [] }
  );
  assert(resBub.shifted === true, 'Must shift away from speech bubble');
  assert(resBub.y + 100 <= 440, `Overlay bottom (${resBub.y + 100}) must stay above bubble top (440)`);

  // 3b. Must shift UP above an overlapping character head
  const resHead = UI.placeSafe(
    { x: 540, y: 560, w: 500, h: 200 },
    { W: 1080, H: 1920, bubbleRects: [], headTops: [[400, 500, 680]], placed: [] }
  );
  assert(resHead.shifted === true, 'Must shift away from character head');
  assert(resHead.y + 100 <= 500, `Overlay bottom (${resHead.y + 100}) must stay above head top (500)`);

  // 3c. Multiple simultaneous overlays must NOT collide vertically
  const p1 = UI.placeSafe({ x: 540, y: 260, w: 500, h: 160 }, { W: 1080, H: 1920, placed: [] });
  const p2 = UI.placeSafe({ x: 540, y: 260, w: 500, h: 160 }, { W: 1080, H: 1920, placed: [{ x: p1.x, y: p1.y, w: 500, h: 160 }] });
  assert(Math.abs(p2.y - p1.y) >= 170, `Stacked overlays must separate (p1.y=${p1.y}, p2.y=${p2.y})`);

  // 3d. Must respect bottom subtitle reserve when hasSubtitles=true
  const resSub = UI.placeSafe(
    { x: 540, y: 1850, w: 500, h: 160 },
    { W: 1080, H: 1920, hasSubtitles: true, placed: [] }
  );
  assert(resSub.y + 80 <= 1920 - 190 + 1, `Overlay bottom (${resSub.y + 80}) must respect subtitle safe zone`);
}

// 4. Full engine/play.js integration with custom JSON template overlays + bubbles ON
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'btd_ui_'));
const sp = {
  title: 'UI Overlay Integration Test',
  autoSound: false,
  bubbles: true,
  characters: [{ id: 'a', name: 'রাফি', gender: 'male', age: 'young' }],
  locations: [{ id: 'r', type: 'room', time: 'day' }],
  scenes: [{
    location: 'r',
    cast: ['a@960'],
    beats: [
      {
        by: 'a', say: 'দেখো কী দারুণ স্টিকার!', shot: 'medium', on: 'a', dur: 2.5,
        overlay: [
          { type: 'badge', bars: [{ label: 'কোড', pct: 20, color: '#e63946' }, { label: 'কমেডি', pct: 100, color: '#00f5d4' }], y: 420 },
          { type: 'stamp', text: 'TEST OK!', color: '#00a896', y: 420 },
        ],
      },
    ],
  }],
};
fs.writeFileSync(path.join(tmpDir, 'screenplay.json'), JSON.stringify(sp, null, 2));
const P = build({ screenplay: 'screenplay.json', baseDir: tmpDir, vertical: true });
const svgFrame = P.frame(1.2);
assert(svgFrame && !svgFrame.includes('NaN') && !svgFrame.includes('undefined'), 'Play integration frame invalid');
assert(svgFrame.includes('TEST OK!') && svgFrame.includes('কমেডি'), 'Custom JSON overlay text must appear in rendered frame');
fs.rmSync(tmpDir, { recursive: true, force: true });

console.log(`ui_overlays_test PASSED: ${CUSTOM_SPECS.length} JSON template tests (9:16 + 16:9), ${presetNames.length} presets, auto-safe placement & play.js integration OK.`);
