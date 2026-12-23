// Frame renderer (headless Chromium via Playwright -> JPEG frames -> ffmpeg x264)
//   node render.js <storyboard.js> <out.mp4> <startFrame> <endFrame>
//   node render.js --stills <storyboard.js> <t1,t2,...> <outDir>
const fs = require('fs'), path = require('path'), os = require('os'), { spawn } = require('child_process');
const { chromium } = require('playwright');
const { detectHardware, ffmpegVideoArgs, chromiumLaunchArgs } = require('./gpu');
const HW = detectHardware(process.argv);
const fpsArg = (() => { const i = process.argv.indexOf('--fps'); return i >= 0 && process.argv[i + 1] ? +process.argv[i + 1] : null; })();
const fastFlag = process.argv.includes('--fast');
const losslessFlag = process.argv.includes('--lossless') || process.argv.includes('--png');
const FPS = Math.max(10, Math.min(60, fpsArg ?? 24));

function fontDir() { // Hind Siliguri (OFL) is bundled in engine/fonts
  const d = path.join(__dirname, 'fonts');
  if (!fs.existsSync(path.join(d, 'hind-siliguri-bengali-700-normal.woff2'))) throw new Error('engine/fonts/*.woff2 missing');
  return d;
}
const ff = (FD, pkg, file, fam, wt) => `@font-face{font-family:'${fam}';font-weight:${wt};src:url('file://${FD}/${file}') format('woff2');}`;

async function launch() { // set CHROMIUM_PATH to use a specific Chrome/Chromium binary
  let exe = process.env.CHROMIUM_PATH;
  if (!exe && !fs.existsSync(chromium.executablePath())) { // Playwright's own browser is not installed: use the system one
    exe = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find(p => fs.existsSync(p));
    if (!exe) throw new Error('no browser found: run "npx playwright install chromium" in engine/, or set CHROMIUM_PATH');
  }
  const args = chromiumLaunchArgs(HW, !!exe);
  try {
    return await chromium.launch({ ...(exe ? { executablePath: exe } : {}), ...(args.length ? { args } : {}) });
  } catch (e) {
    if (HW.hasGpu) {
      console.warn('GPU browser launch failed, falling back to CPU:', e.message);
      return chromium.launch(exe ? { executablePath: exe, args: ['--no-sandbox'] } : {});
    }
    throw e;
  }
}
async function setup(cacheDir, outW = 1920, outH = 1080) {
  const FD = fontDir();
  const gw = outW + 200, gh = outH + 200;
  const GRAIN = path.join(cacheDir, `grain_${outW}x${outH}.png`);
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: gw, height: gh } });
  if (!fs.existsSync(GRAIN)) {
    const tmpG = GRAIN + '.' + process.pid + '.tmp.png';
    await page.setContent(`<html><body style="margin:0;background:transparent"><svg width="${gw}" height="${gh}"><filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 .25  0 0 0 0 .18  0 0 0 0 .1  0 0 0 .5 0"/></filter><filter id="p" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .02" numOctaves="3" seed="9"/><feColorMatrix type="matrix" values="0 0 0 0 .45  0 0 0 0 .32  0 0 0 0 .18  0 0 0 .3 0"/></filter><rect width="${gw}" height="${gh}" filter="url(#p)" opacity=".5"/><rect width="${gw}" height="${gh}" filter="url(#g)" opacity=".42"/></svg></body></html>`);
    await page.screenshot({ path: tmpG, omitBackground: true });
    try { fs.renameSync(tmpG, GRAIN); } catch { if (fs.existsSync(tmpG)) fs.unlinkSync(tmpG); }
  }
  await page.setViewportSize({ width: outW, height: outH });
  const fonts = [500, 600, 700].map(w => ff(FD, 'hind-siliguri', `hind-siliguri-bengali-${w}-normal.woff2`, 'Hind Siliguri', w) + ff(FD, 'hind-siliguri', `hind-siliguri-latin-${w}-normal.woff2`, 'Hind Siliguri', w)).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${fonts}
  html,body{margin:0;overflow:hidden;background:#000}#w{position:relative;width:${outW}px;height:${outH}px;overflow:hidden}svg{display:block}#gr{position:absolute;left:0;top:0;mix-blend-mode:multiply;opacity:.45;pointer-events:none}</style></head>
  <body><div id="w"><svg id="s" xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="0 0 ${outW} ${outH}"></svg><img id="gr" src="file://${GRAIN}"></div>
  ${[500, 600, 700].map(w => `<span style="font-family:'Hind Siliguri';font-weight:${w};position:absolute;left:-999px">অআ abc</span>`).join('')}
  <script>window.__imgCache=new Set();window.__waitImgs=function(){const els=[...document.querySelectorAll('#s image')];const need=els.map(e=>e.getAttribute('href')||e.getAttributeNS('http://www.w3.org/1999/xlink','href')).filter(u=>u&&!window.__imgCache.has(u));if(!need.length)return Promise.resolve();return Promise.all([...new Set(need)].map(u=>new Promise(r=>{const i=new Image();i.onload=()=>{window.__imgCache.add(u);(i.decode?i.decode().catch(()=>{}):Promise.resolve()).then(r);};i.onerror=r;i.src=u;setTimeout(r,1500);})));};</script></body></html>`;
  const f = path.join(cacheDir, `_page_${process.pid}.html`); fs.writeFileSync(f, html);
  await page.goto('file://' + f); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300);
  const cleanup = () => { try { fs.unlinkSync(f); } catch {} };
  return { browser, page, cleanup };
}
async function draw(page, P, T, k) {
  const svg = P.frame(T);
  await page.evaluate(async ([s, jx, jy]) => { document.getElementById('s').innerHTML = s; document.getElementById('gr').style.transform = `translate(${jx}px,${jy}px)`; if (window.__waitImgs) await window.__waitImgs(); }, [svg, -((k * 37) % 200), -((k * 53) % 200)]);
}
async function renderClip(page, P, out, f0, f1, label, opts = {}) {
  const tmp = `${out}.${process.pid}.tmp.mp4`;
  const encName = opts.forceCpu ? 'libx264' : HW.encoder;
  const vArgs = ffmpegVideoArgs(encName, { fast: fastFlag, lossless: losslessFlag });
  const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', losslessFlag ? 'png' : 'mjpeg', '-i', '-', ...vArgs, '-r', String(FPS), tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
  enc.stdin.on('error', () => {});
  let encErr = null;
  const encDone = new Promise((res, rej) => enc.on('close', c => c === 0 ? res() : rej(encErr = new Error(`ffmpeg (${encName}) failed on ${out} (${c})`))));
  const t0 = Date.now();
  const totalF = f1 - f0;
  const logEvery = totalF > 600 ? 150 : 50;
  let broken = false;
  for (let k = f0; k < f1; k++) {
    if (encErr) { broken = true; break; }
    await draw(page, P, k / FPS, k);
    const buf = await page.screenshot(losslessFlag ? { type: 'png' } : { type: 'jpeg', quality: fastFlag ? 78 : 93 });
    if (enc.stdin.destroyed || encErr) { broken = true; break; }
    if (!enc.stdin.write(buf)) await new Promise(r => enc.stdin.once('drain', r));
    const done = k - f0;
    if (done % logEvery === 0) {
      const el = (Date.now() - t0) / 1000;
      const pct = totalF ? Math.round((done / totalF) * 100) : 0;
      const eta = done > 0 ? Math.max(0, Math.round((el / done) * (totalF - done))) : null;
      const etaStr = eta !== null ? `  ETA ~${eta >= 60 ? `${Math.floor(eta / 60)}m ${eta % 60}s` : `${eta}s`}` : '';
      console.log(`[${label ?? path.basename(out)}] ${done}/${totalF} frames (${pct}%)  ${el.toFixed(0)}s${etaStr}`);
    }
  }
  if (!enc.stdin.destroyed) enc.stdin.end();
  try {
    await encDone;
  } catch (e) {
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
    if (!opts.forceCpu && encName !== 'libx264') {
      console.warn(`${label ?? path.basename(out)}: ${encName} unavailable/busy, retrying on CPU libx264`);
      return renderClip(page, P, out, f0, f1, label, { forceCpu: true });
    }
    throw e;
  }
  if (broken && !opts.forceCpu && encName !== 'libx264') {
    return renderClip(page, P, out, f0, f1, label, { forceCpu: true });
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.renameSync(tmp, out);
  console.log('done', label ?? path.basename(out), `(${encName})`);
}
(async () => {
  const a = process.argv.slice(2);
  const vertFlag = a.includes('--vertical');
  const dims = (P) => {
    const vert = vertFlag || (P && P.OUT_H > P.OUT_W);
    return [P?.OUT_W ?? (vert ? 1080 : 1920), P?.OUT_H ?? (vert ? 1920 : 1080)];
  };
  if (a[0] === '--stills') {
    const P = require(path.resolve(a[1])); const dir = path.resolve(a[3]); fs.mkdirSync(dir, { recursive: true });
    const [ow, oh] = dims(P);
    const { browser, page, cleanup } = await setup(dir, ow, oh);
    for (const t of a[2].split(',').map(Number)) { await draw(page, P, t, Math.round(t * FPS)); await page.screenshot({ path: path.join(dir, `still_${t.toFixed(2).padStart(7, '0')}.jpg`), type: 'jpeg', quality: 88 }); }
    await browser.close(); cleanup(); console.log('stills ->', dir); return;
  }
  if (a[0] === '--thumb') {
    const P = require(path.resolve(a[1])); const t = +a[2]; const outJpg = path.resolve(a[3]); const title = a[4] || '';
    const [ow, oh] = dims(P);
    const { browser, page, cleanup } = await setup(path.dirname(outJpg), ow, oh);
    const svgBase = P.frame(t);
    const banner = title ? `<defs><linearGradient id="thG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0906" stop-opacity=".86"/><stop offset="1" stop-color="#0d0906" stop-opacity="0"/></linearGradient></defs><rect x="0" y="0" width="${ow}" height="${oh * 0.28}" fill="url(#thG)"/><text x="${ow / 2}" y="${oh > ow ? 155 : 112}" font-family="'Hind Siliguri'" font-weight="700" font-size="${oh > ow ? 74 : 88}" fill="#ffdf8e" stroke="#24160e" stroke-width="11" paint-order="stroke" text-anchor="middle">${title.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>` : '';
    await page.evaluate(async ([s]) => { document.getElementById('s').innerHTML = s; if (window.__waitImgs) await window.__waitImgs(); }, [svgBase + banner]);
    await page.screenshot({ path: outJpg, type: 'jpeg', quality: 92 });
    await browser.close(); cleanup(); console.log('thumb ->', outJpg); return;
  }
  if (a[0] === '--batch') {
    const P = require(path.resolve(a[1]));
    const jobs = JSON.parse(fs.readFileSync(path.resolve(a[2]), 'utf8'));
    const [ow, oh] = dims(P);
    const cacheDir = jobs.length ? path.dirname(jobs[0].out) : os.tmpdir();
    const { browser, page, cleanup } = await setup(cacheDir, ow, oh);
    for (const j of jobs) await renderClip(page, P, j.out, +j.f0, +j.f1, j.label);
    await browser.close(); cleanup();
    return;
  }
  const P = require(path.resolve(a[0])); const out = path.resolve(a[1]); const f0 = +a[2], f1 = +a[3];
  const [ow, oh] = dims(P);
  const { browser, page, cleanup } = await setup(path.dirname(out), ow, oh);
  await renderClip(page, P, out, f0, f1);
  await browser.close(); cleanup();
})().catch(e => { console.error(e); process.exit(1); });
