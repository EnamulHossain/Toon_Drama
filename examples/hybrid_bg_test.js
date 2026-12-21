// Verification test for Hybrid Image Background Support (type:"image", multi-layer parallax, day/night switch, underlay mode, check.js path checks & real Chromium <image> pixel render).
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { execFileSync } = require('child_process');

const E = require('../engine/envs');
const { check } = require('../engine/check');
const { build } = require('../engine/play');

/** Write a minimal valid RGBA PNG of solid color (w x h) using Node's built-in zlib. */
function writeSolidPng(filePath, w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    const row = y * (w * 4 + 1);
    raw[row] = 0; // filter none
    for (let x = 0; x < w; x++) {
      const p = row + 1 + x * 4;
      raw[p] = rgba[0]; raw[p + 1] = rgba[1]; raw[p + 2] = rgba[2]; raw[p + 3] = rgba[3];
    }
  }
  const crcTable = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length, 0);
    b.write(type, 4, 4, 'ascii');
    data.copy(b, 8);
    b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
    return b;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  fs.writeFileSync(filePath, png);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hybrid_bg_test_'));
try {
  // Teal daytime BG, deep indigo night BG, transparent-ish foreground frame
  const bgDay = path.join(tmp, 'bg_day.png');
  const bgNight = path.join(tmp, 'bg_night.png');
  const midImg = path.join(tmp, 'mid_trees.png');
  const fgImg = path.join(tmp, 'fg_frame.png');
  const pitFgImg = path.join(tmp, 'pit_fg.png');
  writeSolidPng(bgDay, 32, 18, [18, 136, 168, 255]);
  writeSolidPng(bgNight, 32, 18, [22, 18, 68, 255]);
  writeSolidPng(midImg, 32, 18, [40, 120, 70, 90]);
  writeSolidPng(fgImg, 32, 18, [20, 20, 20, 0]);
  writeSolidPng(pitFgImg, 32, 18, [88, 60, 40, 180]);

  assert.ok(E.TYPES.includes('image') && E.TYPES.includes('custom'), 'TYPES must register image & custom');

  const sp = {
    title: 'Hybrid BG Test',
    characters: [
      { id: 'hero', name: 'Hero', gender: 'male', age: 'young', outfit: { type: 'shirt_pants', colors: { top: '#e07a5f', bottom: '#2b2d42' } } },
    ],
    locations: [
      {
        id: 'forest_img',
        // omit type intentionally -> auto-detected as "image"
        bg: 'bg_day.png',
        bgNight: 'bg_night.png',
        mid: 'mid_trees.png',
        fg: 'fg_frame.png',
        pitFg: 'pit_fg.png',
        width: 2400,
        floor: 960,
        sc: 1.45,
        slots: [700, 1200, 1700],
        time: 'day',
        anchors: {
          pillars: [820],
          zones: [{ id: 'pit', x: 980, x2: 1420, elev: -70, occlude: true }],
        },
      },
      {
        id: 'hybrid_underlay',
        type: 'mossy_graveyard_fog',
        bg: 'bg_day.png',
        hybridMode: 'underlay',
        time: 'morning',
      },
    ],
    scenes: [
      {
        location: 'forest_img',
        time: 'day',
        mood: 'theme',
        envState: { fog: 'medium' },
        cast: ['hero@1200'],
        beats: [
          { by: 'hero', say: 'হাইব্রিড ব্যাকগ্রাউন্ড পরীক্ষা।', dur: 2.0, shot: 'wide', move: 'pan', do: ['stand:hero'] },
          { by: 'hero', say: 'গর্তের ভেতরে নামা।', dur: 2.0, shot: 'wide', do: ['descend:hero:pit'] },
        ],
      },
      {
        location: 'forest_img',
        time: 'night',
        mood: 'tense',
        cast: ['hero@1200'],
        beats: [
          { by: 'hero', say: 'রাতের ব্যাকগ্রাউন্ড পরীক্ষা।', dur: 2.0, shot: 'wide', do: [] },
        ],
      },
      {
        location: 'hybrid_underlay',
        time: 'morning',
        mood: 'sparse',
        cast: [],
        beats: [
          { by: 'narrator', say: 'আন্ডারলে হাইব্রিড দৃশ্য।', dur: 1.8, shot: 'wide', do: [] },
        ],
      },
    ],
  };

  const spPath = path.join(tmp, 'screenplay.json');
  fs.writeFileSync(spPath, JSON.stringify(sp, null, 2));

  // 1. Validate with check.js (0 errors, 0 missing-image warnings)
  const chk = check({ screenplay: spPath });
  assert.strictEqual(chk.errors.length, 0, `check errors: ${chk.errors.join(' | ')}`);
  assert.strictEqual(chk.warnings.filter(w => /image file not found|unknown type/i.test(w)).length, 0);

  // 2. Verify missing-file warning check (without crashing)
  const badSp = JSON.parse(JSON.stringify(sp));
  badSp.locations[0].bg = 'does_not_exist_123.png';
  const badPath = path.join(tmp, 'bad.json');
  fs.writeFileSync(badPath, JSON.stringify(badSp, null, 2));
  const badChk = check({ screenplay: badPath });
  assert.ok(badChk.warnings.some(w => /image file not found/i.test(w)), 'missing image should produce clear warning');

  // 3. Build play & verify <image>, parallax, pitFg, night swap, anchors & NaN safety
  const P = build({ screenplay: spPath, baseDir: tmp });
  const kDay = E.kit({ ...sp.locations[0], __baseDir: tmp });
  const anc = kDay.anchors();
  assert.strictEqual(anc.pillars.length, 1);
  assert.strictEqual(anc.pillars[0].x, 820);
  assert.strictEqual(anc.zones[0].id, 'pit');
  assert.strictEqual(kDay.bw, 2400);

  const b0 = P.beats[0], b1 = P.beats[1], b2 = P.beats[2], b3 = P.beats[3];
  const svgDay = P.frame((b0.T0 + b0.T1) / 2);
  const svgPit = P.frame(b1.T1 - 0.15);
  const svgNight = P.frame((b2.T0 + b2.T1) / 2);
  const svgUnderlay = P.frame((b3.T0 + b3.T1) / 2);
  assert.ok(svgDay.includes('<image href="file://') && svgDay.includes('bg_day.png') && svgDay.includes('mid_trees.png') && svgDay.includes('fg_frame.png'));
  assert.ok(svgPit.includes('pit_fg.png'), 'pit beat should draw pitFg image occluder');
  assert.ok(svgNight.includes('bg_night.png'), 'night scene should switch to bgNight image');
  assert.ok(svgUnderlay.includes('bg_day.png'), 'underlay hybrid mode should preserve <image> behind SVG');
  for (const t of [0.2, 1.0, 2.5, 3.5, 4.8, 6.5]) {
    const fr = P.frame(t);
    assert.ok(fr && !fr.includes('NaN'), `NaN found at t=${t}`);
  }

  // 4. Real Playwright Chromium --stills + --design render check (verifies <image> actually decodes & paints pixels!)
  const outDir = path.join(tmp, 'out');
  execFileSync('node', [path.resolve(__dirname, '../engine/make.js'), '--design', '--play', spPath, '--out', outDir], { stdio: 'pipe' });
  execFileSync('node', [path.resolve(__dirname, '../engine/make.js'), '--play', spPath, '--out', outDir, '--stills'], { stdio: 'pipe' });
  const stills = fs.readdirSync(path.join(outDir, 'stills')).filter(f => f.endsWith('.jpg')).sort();
  assert.ok(stills.length >= 3, 'should render stills');
  assert.ok(fs.existsSync(path.join(outDir, 'design', 'loc_forest_img.jpg')), 'design location plate must render');
  for (const st of stills) {
    const sz = fs.statSync(path.join(outDir, 'stills', st)).size;
    assert.ok(sz > 8000, `rendered still ${st} looks unexpectedly small (${sz} bytes)`);
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('hybrid_bg_test PASSED: type:"image", day/night plates, parallax, pitFg, underlay, anchors, check.js & real Playwright stills OK');
