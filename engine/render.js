// Frame renderer (headless Chromium via Playwright -> JPEG frames -> ffmpeg x264)
//   node render.js <storyboard.js> <out.mp4> <startFrame> <endFrame>
//   node render.js --stills <storyboard.js> <t1,t2,...> <outDir>
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), { spawn } = require('child_process');
const { fileURLToPath, pathToFileURL } = require('url');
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

async function launch(forceCpu = false) { // set CHROMIUM_PATH to use a specific Chrome/Chromium binary
  let exe = process.env.CHROMIUM_PATH;
  if (!exe && !fs.existsSync(chromium.executablePath())) { // Playwright's own browser is not installed: use the system one
    exe = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].find(p => fs.existsSync(p));
    if (!exe) throw new Error('no browser found: run "npx playwright install chromium" in engine/, or set CHROMIUM_PATH');
  }
  const args = forceCpu ? ['--no-sandbox'] : chromiumLaunchArgs(HW, !!exe);
  try {
    return await chromium.launch({ ...(exe ? { executablePath: exe } : {}), ...(args.length ? { args } : {}) });
  } catch (e) {
    if (!forceCpu && HW.hasGpu) {
      console.warn('GPU browser launch failed, falling back to CPU:', e.message);
      return chromium.launch(exe ? { executablePath: exe, args: ['--no-sandbox'] } : {});
    }
    throw e;
  }
}
async function ensureGrain(page, GRAIN, gw, gh) {
  if (fs.existsSync(GRAIN)) return;
  const lock = GRAIN + '.lock';
  let lockFd = null;
  try {
    lockFd = fs.openSync(lock, 'wx');
  } catch {
    for (let w = 0; w < 150 && !fs.existsSync(GRAIN) && fs.existsSync(lock); w++) {
      await new Promise(r => setTimeout(r, 100));
    }
    if (fs.existsSync(GRAIN)) return;
    try { lockFd = fs.openSync(lock, 'wx'); } catch {}
  }
  try {
    if (!fs.existsSync(GRAIN)) {
      const tmpG = GRAIN + '.' + process.pid + '.tmp.png';
      await page.setContent(`<html><body style="margin:0;background:transparent"><svg width="${gw}" height="${gh}"><filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 .25  0 0 0 0 .18  0 0 0 0 .1  0 0 0 .5 0"/></filter><filter id="p" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .02" numOctaves="3" seed="9"/><feColorMatrix type="matrix" values="0 0 0 0 .45  0 0 0 0 .32  0 0 0 0 .18  0 0 0 .3 0"/></filter><rect width="${gw}" height="${gh}" filter="url(#p)" opacity=".5"/><rect width="${gw}" height="${gh}" filter="url(#g)" opacity=".42"/></svg></body></html>`);
      await page.screenshot({ path: tmpG, omitBackground: true });
      try { fs.renameSync(tmpG, GRAIN); } catch { if (fs.existsSync(tmpG)) fs.unlinkSync(tmpG); }
    }
  } finally {
    if (lockFd !== null) { try { fs.closeSync(lockFd); } catch {} try { fs.unlinkSync(lock); } catch {} }
  }
}
async function setup(cacheDir, outW = 1920, outH = 1080, forceCpu = false) {
  const FD = fontDir();
  const gw = outW + 200, gh = outH + 200;
  const GRAIN = path.join(cacheDir, `grain_${outW}x${outH}.png`);
  const browser = await launch(forceCpu);
  const page = await browser.newPage({ viewport: { width: gw, height: gh } });
  try {
    await ensureGrain(page, GRAIN, gw, gh);
    await page.setViewportSize({ width: outW, height: outH });
  } catch (e) {
    try { await browser.close(); } catch {}
    if (!forceCpu && HW.hasGpu) {
      console.warn('GPU setup screenshot failed, retrying browser on CPU:', e.message);
      return setup(cacheDir, outW, outH, true);
    }
    throw e;
  }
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
const svgPngCache = new Map();
/** Pre-rasterize static file://*.svg background <image> layers to cached PNG once per content hash. */
async function cacheSvgBgsInFrame(browser, svg, cacheDir) {
  if (!svg || !svg.includes('.svg')) return svg;
  const re = /href="(file:\/\/[^"]+\.svg)"/gi;
  const matches = [...new Set([...svg.matchAll(re)].map(m => m[1]))];
  if (!matches.length) return svg;
  const bgCacheDir = path.join(cacheDir, 'bgs');
  fs.mkdirSync(bgCacheDir, { recursive: true });
  let out = svg;
  for (const href of matches) {
    let pngHref = svgPngCache.get(href);
    if (!pngHref) {
      let localPath = null;
      try { localPath = fileURLToPath(href); } catch { continue; }
      if (!fs.existsSync(localPath)) continue;
      const hash = crypto.createHash('sha256').update(fs.readFileSync(localPath)).digest('hex').slice(0, 16);
      const pngPath = path.join(bgCacheDir, `${hash}.png`);
      if (!fs.existsSync(pngPath) || fs.statSync(pngPath).size < 128) {
        const tmp = `${pngPath}.${process.pid}.tmp.png`;
        const rawSvg = fs.readFileSync(localPath, 'utf8');
        const vb = rawSvg.match(/viewBox="\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)\s*"/i);
        const w = Math.max(64, Math.min(3840, Math.round(vb ? +vb[1] : 1920)));
        const h = Math.max(64, Math.min(2160, Math.round(vb ? +vb[2] : 1080)));
        const FD = fontDir();
        const fontsCss = [500, 600, 700].map(wt => ff(FD, 'hind-siliguri', `hind-siliguri-bengali-${wt}-normal.woff2`, 'Hind Siliguri', wt) + ff(FD, 'hind-siliguri', `hind-siliguri-latin-${wt}-normal.woff2`, 'Hind Siliguri', wt)).join('');
        const htmlFile = path.join(bgCacheDir, `_bg_${process.pid}.html`);
        const p2 = await browser.newPage({ viewport: { width: w, height: h } });
        try {
          fs.writeFileSync(htmlFile, `<!doctype html><html><head><meta charset="utf-8"><style>${fontsCss}html,body{margin:0;overflow:hidden;background:transparent}svg{display:block;width:${w}px;height:${h}px}</style></head><body>${rawSvg}</body></html>`, 'utf8');
          await p2.goto('file://' + htmlFile);
          await p2.evaluate(() => document.fonts.ready);
          await p2.waitForTimeout(80);
          await p2.screenshot({ path: tmp, omitBackground: true });
          fs.renameSync(tmp, pngPath);
        } catch {
          try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
        } finally {
          try { if (fs.existsSync(htmlFile)) fs.unlinkSync(htmlFile); } catch {}
          await p2.close();
        }
      }
      if (fs.existsSync(pngPath)) {
        pngHref = pathToFileURL(pngPath).href;
        svgPngCache.set(href, pngHref);
      }
    }
    if (pngHref) out = out.split(`href="${href}"`).join(`href="${pngHref}"`);
  }
  return out;
}
async function draw(page, P, T, k, ctx = null) {
  let svg = P.frame(T);
  if (ctx?.browser && ctx?.cacheDir) svg = await cacheSvgBgsInFrame(ctx.browser, svg, ctx.cacheDir);
  const sameDom = ctx && ctx.lastSvg === svg;
  if (ctx) ctx.lastSvg = svg;
  await page.evaluate(async ([s, jx, jy, skipDom]) => {
    if (!skipDom) document.getElementById('s').innerHTML = s;
    document.getElementById('gr').style.transform = `translate(${jx}px,${jy}px)`;
    if (!skipDom && window.__waitImgs) await window.__waitImgs();
  }, [svg, -((k * 37) % 200), -((k * 53) % 200), sameDom]);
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
  const drawCtx = { browser: opts.browser || page.context().browser(), cacheDir: opts.cacheDir || path.dirname(out), lastSvg: null };
  try {
    for (let k = f0; k < f1; k++) {
      if (encErr) { broken = true; break; }
      await draw(page, P, k / FPS, k, drawCtx);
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
  } catch (e) {
    if (!enc.stdin.destroyed) enc.stdin.end();
    try { await encDone; } catch {}
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
    throw e;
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
    const drawCtx = { browser, cacheDir: dir, lastSvg: null };
    for (const t of a[2].split(',').map(Number)) { await draw(page, P, t, Math.round(t * FPS), drawCtx); await page.screenshot({ path: path.join(dir, `still_${t.toFixed(2).padStart(7, '0')}.jpg`), type: 'jpeg', quality: 88 }); }
    await browser.close(); cleanup(); console.log('stills ->', dir); return;
  }
  if (a[0] === '--thumb') {
    const P = require(path.resolve(a[1])); const t = +a[2]; const outJpg = path.resolve(a[3]); const rawMeta = a[4] || '';
    let cfg = {};
    if (rawMeta.startsWith('{')) { try { cfg = JSON.parse(rawMeta); } catch { cfg = { title: rawMeta }; } }
    else if (rawMeta) cfg = { title: rawMeta };
    const [ow, oh] = dims(P);
    const vert = oh > ow;
    const { browser, page, cleanup } = await setup(path.dirname(outJpg), ow, oh);
    const svgBase = await cacheSvgBgsInFrame(browser, P.frame(t), path.dirname(outJpg));
    const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    let banner = '';
    if (cfg.banner !== false && (cfg.title || cfg.subtitle || cfg.badge)) {
      const pos = cfg.position ?? (vert ? 'bottom' : 'top');
      const sz = cfg.fontSize ?? (vert ? 72 : 84);
      const subSz = Math.round(sz * 0.46);
      const col = cfg.color ?? '#ffdf8e';
      const stroke = cfg.stroke ?? '#1a110b';
      const ty = Number.isFinite(+cfg.y) ? +cfg.y : (pos === 'top' ? (vert ? 160 : 120) : pos === 'center' ? Math.round(oh * 0.5) : (vert ? oh - 255 : oh - 125));
      if (cfg.backdrop !== false) {
        if (pos === 'bottom') {
          banner += `<defs><linearGradient id="thG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0806" stop-opacity="0"/><stop offset="0.45" stop-color="#0a0806" stop-opacity=".95"/><stop offset="1" stop-color="#0a0806" stop-opacity="1"/></linearGradient></defs><rect x="0" y="${Math.round(oh * 0.72)}" width="${ow}" height="${Math.round(oh * 0.28)}" fill="url(#thG)"/>`;
        } else if (pos === 'top') {
          banner += `<defs><linearGradient id="thG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0806" stop-opacity=".90"/><stop offset="1" stop-color="#0a0806" stop-opacity="0"/></linearGradient></defs><rect x="0" y="0" width="${ow}" height="${Math.round(oh * 0.30)}" fill="url(#thG)"/>`;
        } else {
          banner += `<rect x="0" y="${Math.round(ty - sz * 1.6)}" width="${ow}" height="${Math.round(sz * 3.0)}" fill="#0a0806" opacity=".68"/>`;
        }
      }
      if (cfg.badge) {
        const bSz = Math.round(sz * 0.36);
        const bw = Math.max(180, Math.round(String(cfg.badge).length * bSz * 0.68 + 48));
        const by = ty - sz - Math.round(bSz * 0.7);
        banner += `<rect x="${Math.round(ow / 2 - bw / 2)}" y="${by - Math.round(bSz * 0.85)}" width="${bw}" height="${Math.round(bSz * 1.55)}" rx="${Math.round(bSz * 0.7)}" fill="${cfg.badgeColor ?? '#e63946'}" stroke="#fffdf5" stroke-width="4"/><text x="${ow / 2}" y="${by + Math.round(bSz * 0.25)}" font-family="'Hind Siliguri'" font-weight="700" font-size="${bSz}" fill="#ffffff" text-anchor="middle">${esc(cfg.badge)}</text>`;
      }
      if (cfg.title) {
        banner += `<text x="${ow / 2}" y="${ty}" font-family="'Hind Siliguri'" font-weight="700" font-size="${sz}" fill="${col}" stroke="${stroke}" stroke-width="12" stroke-linejoin="round" paint-order="stroke fill" text-anchor="middle">${esc(cfg.title)}</text>`;
      }
      if (cfg.subtitle) {
        banner += `<text x="${ow / 2}" y="${ty + Math.round(subSz * 1.55)}" font-family="'Hind Siliguri'" font-weight="700" font-size="${subSz}" fill="${cfg.subtitleColor ?? '#ffffff'}" stroke="${stroke}" stroke-width="8" stroke-linejoin="round" paint-order="stroke fill" text-anchor="middle">${esc(cfg.subtitle)}</text>`;
      }
    }
    await page.evaluate(async ([s]) => { document.getElementById('s').innerHTML = s; if (window.__waitImgs) await window.__waitImgs(); }, [svgBase + banner]);
    await page.screenshot({ path: outJpg, type: 'jpeg', quality: 92 });
    await browser.close(); cleanup(); console.log('thumb ->', outJpg); return;
  }
  if (a[0] === '--batch') {
    const P = require(path.resolve(a[1]));
    const jobs = JSON.parse(fs.readFileSync(path.resolve(a[2]), 'utf8'));
    const [ow, oh] = dims(P);
    const cacheDir = jobs.length ? path.dirname(jobs[0].out) : os.tmpdir();
    let cpuMode = false;
    let ctx = await setup(cacheDir, ow, oh, cpuMode);
    for (const j of jobs) {
      try {
        await renderClip(ctx.page, P, j.out, +j.f0, +j.f1, j.label, { browser: ctx.browser, cacheDir });
      } catch (e) {
        if (!cpuMode && HW.hasGpu && /captureScreenshot|Target closed|crashed/i.test(String(e?.message || e))) {
          console.warn(`${j.label ?? path.basename(j.out)}: GPU browser error (${e.message}), switching batch worker to CPU`);
          try { await ctx.browser.close(); } catch {}
          ctx.cleanup();
          cpuMode = true;
          ctx = await setup(cacheDir, ow, oh, true);
          await renderClip(ctx.page, P, j.out, +j.f0, +j.f1, j.label, { browser: ctx.browser, cacheDir });
        } else {
          throw e;
        }
      }
    }
    await ctx.browser.close(); ctx.cleanup();
    return;
  }
  const P = require(path.resolve(a[0])); const out = path.resolve(a[1]); const f0 = +a[2], f1 = +a[3];
  const [ow, oh] = dims(P);
  const { browser, page, cleanup } = await setup(path.dirname(out), ow, oh);
  await renderClip(page, P, out, f0, f1);
  await browser.close(); cleanup();
})().catch(e => { console.error(e); process.exit(1); });
