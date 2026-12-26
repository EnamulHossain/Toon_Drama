#!/usr/bin/env node
// One-command pipeline.
//   ALIGN (sync unaligned JSON/SRT with real audio): node make.js --align my_folder [--voice v.wav --json w.json --srt s.srt --target 65.743 --retime --method auto|silence|whisper --out dir]
//   START (voice + JSON / SRT -> draft screenplay):  node make.js --start my_folder   [--voice v.mp3 --json t.json --srt s.srt --guide guide.md --out dir]
//   CHECK (find mistakes before rendering):  node make.js --check --play screenplay.json
//   PLAY  (screenplay -> film, recommended):  node make.js --play screenplay.json --out dir [--stills]   (checks first; --force renders in spite of errors)
//   DESIGN (sheets for review):  node make.js --design --story story.json --out dir
//   AUTO  (voice + JSON [+ story bible]):  node make.js --auto --voice v.mp3 --json t.json [--story story.json] [--out dir]
//   DIRECTOR (custom storyboard): node make.js --storyboard my_story/storyboard.js [--out dir]
//   Options: --workers 4  --stills (render only one still per shot for review)  --preview (also write a small mp4)
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), { spawn, spawnSync } = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const ENGINE = __dirname;
const PYTHON = (() => {
  for (const cmd of process.platform === 'win32' ? ['python', 'python3', 'py'] : ['python3', 'python']) {
    const r = spawnSync(cmd, ['--version'], { stdio: 'ignore' });
    if (r.status === 0) return cmd;
  }
  return 'python3';
})();

function sh(cmd, args, opts = {}) { const r = spawnSync(cmd, args, { stdio: 'inherit', ...opts }); if (r.status !== 0) throw new Error(`${cmd} failed`); }
const run = (cmd, args, opts = {}) => new Promise((res, rej) => { const p = spawn(cmd, args, { stdio: 'inherit', ...opts }); p.on('close', c => c === 0 ? res() : rej(new Error(cmd + ' exited ' + c))); });

(async () => {
  let sb = arg('storyboard');
  const out = path.resolve(arg('out', 'output'));
  const asp = String(arg('aspect', arg('ratio', ''))).trim().toLowerCase();
  const vertical = !!arg('vertical') || ['9:16', 'vertical', 'portrait', 'shorts', 'reels'].includes(asp);
  const fast = !!arg('fast');
  const lossless = !!arg('lossless') || !!arg('png');
  // delivery profiles: youtube (default: 24 fps, -16/-18 LUFS) | broadcast (25 fps, -23 LUFS, true peak -1 dB, plus a ProRes 422 HQ .mov)
  const PROFILES = { youtube: {}, broadcast: { fps: 25, lufs: -23, tp: -1, prores: true } };
  const profName = typeof arg('profile') === 'string' ? String(arg('profile')).toLowerCase() : null;
  if (profName && !PROFILES[profName]) { console.error(`unknown --profile "${profName}": use ${Object.keys(PROFILES).join(' or ')}`); process.exit(1); }
  const prof = profName ? PROFILES[profName] : {};
  const fps = Math.max(10, Math.min(60, +arg('fps', prof.fps ?? 24)));
  // --json + --srt together: word times and speakers from the JSON, spelling from the SRT
  const trArg = arg('json') || arg('srt'), srtArg = arg('json') && arg('srt') ? path.resolve(String(arg('srt'))) : null;
  if (arg('plan')) { // visual.md -> visual_plan.json (+ optional --scaffold -> screenplay.draft.json)
    const vf = typeof arg('plan') === 'string' ? path.resolve(arg('plan')) : null;
    const outDir = arg('out') ? path.resolve(arg('out')) : null;
    try {
      const { plan } = require('./visualplan');
      const r = plan({ file: vf, out: outDir, scaffold: !!arg('scaffold') });
      console.log('visual_plan.json ->', r.dest);
      if (r.scaffoldPath) console.log('draft screenplay ->', r.scaffoldPath);
    }
    catch (e) { console.error('plan: ' + e.message); process.exit(1); }
    return;
  }
  if (arg('align')) { // sync unaligned JSON/SRT with real audio (Whisper if installed, else DP silence-snapping)
    const f = (k) => typeof arg(k) === 'string' ? path.resolve(arg(k)) : undefined;
    try {
      require('./align').align({
        dir: typeof arg('align') === 'string' ? path.resolve(arg('align')) : undefined,
        voice: f('voice'), json: f('json'), srt: f('srt'), out: f('out'),
        target: typeof arg('target') === 'string' ? Number(arg('target')) : undefined,
        retime: !!arg('retime'),
        method: typeof arg('method') === 'string' ? String(arg('method')) : 'auto',
        model: typeof arg('model') === 'string' ? String(arg('model')) : 'small',
        lang: typeof arg('lang') === 'string' ? String(arg('lang')) : 'bn',
        prefix: typeof arg('prefix') === 'string' ? String(arg('prefix')) : 'voice',
        minSilence: typeof arg('min-silence') === 'string' ? Number(arg('min-silence')) : 0.24,
      });
    } catch (e) { console.error('align: ' + e.message); process.exit(1); }
    return;
  }
  if (arg('start')) { // voice + JSON / SRT -> a draft screenplay with every line in its place
    const f = (k) => typeof arg(k) === 'string' ? path.resolve(arg(k)) : undefined;
    try { require('./start').start({ dir: f('start'), voice: f('voice'), json: f('json'), srt: f('srt'), guide: f('guide'), visual: f('visual'), out: f('out'), title: typeof arg('title') === 'string' ? arg('title') : undefined, vertical }); }
    catch (e) { console.error('start: ' + e.message); process.exit(1); }
    return;
  }
  if (!arg('check')) fs.mkdirSync(out, { recursive: true });
  if (arg('auto')) {
    const voice = path.resolve(arg('voice')), json = path.resolve(trArg);
    const story = arg('story') ? path.resolve(arg('story')) : null;
    sb = path.join(out, 'storyboard.auto.js');
    fs.writeFileSync(sb, `// generated by make.js --auto — edit freely or replace with a hand-directed storyboard\nmodule.exports = require(${JSON.stringify(path.join(ENGINE, 'auto.js'))}).build(${JSON.stringify({ voice, transcript: json, srt: srtArg, story, vertical, title: arg('title', null), episode: arg('episode', null) }, null, 2)});\n`);
    console.log('auto storyboard ->', sb);
  }
  if (arg('check')) { // look for mistakes without rendering
    const file = [arg('play'), arg('check')].find(x => typeof x === 'string'); if (!file) { console.log('usage: node make.js --check --play screenplay.json'); process.exit(1); }
    const { check, report } = require('./check');
    const r = check({ screenplay: path.resolve(file), vertical, voice: arg('voice') ? path.resolve(arg('voice')) : null, transcript: trArg ? path.resolve(trArg) : null, srt: srtArg });
    process.exit(report(r) ? 0 : 1);
  }
  if (arg('play')) { // screenplay mode (recommended): visual plan per line, voice optional
    const sp = path.resolve(arg('play'));
    sb = path.join(out, 'storyboard.play.js');
    fs.writeFileSync(sb, `// generated by make.js --play\nmodule.exports = require(${JSON.stringify(path.join(ENGINE, 'play.js'))}).build(${JSON.stringify({ screenplay: sp, baseDir: path.dirname(sp), vertical, voice: arg('voice') ? path.resolve(arg('voice')) : null, transcript: trArg ? path.resolve(trArg) : null, srt: srtArg })});\n`);
  }
  if (arg('play') && !arg('editor') && !arg('design')) { // a film takes long to render: look for mistakes first
    const { check, report } = require('./check');
    const sp = path.resolve(arg('play')), { needsReview, approved } = require('./visualplan');
    const r = check({ screenplay: sp, vertical, voice: arg('voice') ? path.resolve(arg('voice')) : null, transcript: trArg ? path.resolve(trArg) : null, srt: srtArg });
    if (r.errors.length || r.warnings.length) report(r, { quiet: true, max: 12 });
    if (r.errors.length && !arg('stills') && !arg('audio-only') && !arg('force')) { console.error('not rendered. Fix the errors above, or add --force to render anyway'); process.exit(1); }
    if (needsReview(sp) && !approved(sp, out) && !arg('stills') && !arg('force')) { console.error('the screenplay has a visual plan: run  node make.js --review --play screenplay.json --out dir --stills  then  node make.js --approve --play screenplay.json --out dir  before rendering'); process.exit(1); }
  }
    if (arg('review') || arg('approve')) {
    const sp = path.resolve(arg('play') ?? arg('storyboard'));
    const { reviewFiles, approve, approved } = require('./visualplan');
    const P = require(path.resolve(sb));
    const stillsDir = path.join(out, 'stills');
    if (!fs.existsSync(stillsDir)) { console.error('no stills/ folder: run with --stills first'); process.exit(1); }
    if (arg('review')) { const r = reviewFiles(P, sp, out, stillsDir, 'ffmpeg'); console.log('review ->', r.html); }
    if (arg('approve')) { const h = approve(sp, out); console.log('approved. hash:', h); }
    return;
  }

if (arg('design')) { // character + environment design sheets from the story bible
    await run('node', [path.join(ENGINE, 'tools/design.js'), path.resolve(arg('story') === true || !arg('story') ? arg('play') : arg('story')), path.join(out, 'design')]);
    return;
  }
  if (arg('editor')) { // launch interactive storyboard editor web UI
    const sp = path.resolve(String(arg('play') || arg('storyboard')));
    await run('node', [path.join(ENGINE, 'tools/editor.js'), sp, out, String(arg('port', 3456)), ...(vertical ? ['--vertical'] : [])]);
    return;
  }
  if (!sb) { console.log('usage: node make.js --auto --voice v.mp3 --json t.json [--cast cast.json]   |   node make.js --storyboard story.js'); process.exit(1); }
  sb = path.resolve(sb);
  const { validate } = require('./framework');
  let P = require(sb);
  const errs = validate(P); if (errs.length) { console.error('STORYBOARD ERRORS:\n - ' + errs.join('\n - ')); process.exit(1); }
  const total = P.TOTAL, NF = Math.ceil(total * fps);
  const isVert = vertical || !!P.vertical;
  console.log(`storyboard ok: ${P.SH.length} shots, ${total.toFixed(2)} s, ${NF} frames (${P.OUT_W ?? 1920}x${P.OUT_H ?? 1080} @ ${fps}fps${fast ? ' fast' : ''})`);

  if (arg('stills')) { // review mode
    const ts = P.SH.map(s => ((s.s + s.e) / 2).toFixed(2)).join(',');
    await run('node', [path.join(ENGINE, 'render.js'), '--stills', sb, ts, path.join(out, 'stills'), ...(isVert ? ['--vertical'] : [])]);
    return;
  }
  // 1) video via shot-level content-addressed render cache
  const { detectHardware, ffmpegVideoArgs } = require(path.join(ENGINE, 'gpu'));
  const hw = detectHardware(process.argv);
  const defaultWorkers = hw.hasGpu ? Math.max(2, Math.min(6, os.cpus().length)) : Math.max(1, Math.min(8, os.cpus().length));
  const workers = +arg('workers', defaultWorkers);
  console.log(`hardware -> ${hw.label} | workers=${workers}`);
  const build = path.join(out, 'build'); fs.mkdirSync(build, { recursive: true });
  const cacheDir = path.join(out, 'cache', 'shots'); fs.mkdirSync(cacheDir, { recursive: true });
  const noCache = !!arg('no-cache') || !!arg('fresh');
  const audioOnly = arg('audio-only') && fs.existsSync(path.join(build, 'video.mp4'));   // re-mix sound on an already rendered picture
  if (audioOnly) console.log('audio-only: reusing', path.join(build, 'video.mp4'));
  let renderEnv = { ...process.env, BANGLA_TOON_ENC: hw.encoder, BANGLA_TOON_GPU: hw.hasGpu ? '1' : '0', BANGLA_TOON_HW: hw.mode };
  if (!audioOnly && P.voice && fs.existsSync(P.voice) && fs.existsSync(path.join(ENGINE, 'tools/analyze_voice.py'))) {
    const visPath = path.join(build, 'visemes.json');
    // the words exactly as the film uses them (JSON, SRT or both), so the mouth shapes follow the same times
    const wordsPath = path.join(build, 'words.json');
    fs.writeFileSync(wordsPath, JSON.stringify({ segments: [{ words: (P.WORDS ?? []).map(w => ({ word: w.t ?? '', start: w.s, end: w.e })) }] }));
    const avArgs = [path.join(ENGINE, 'tools/analyze_voice.py'), P.voice, visPath, String(fps), wordsPath];
    if (fs.existsSync(visPath)) fs.unlinkSync(visPath);
    const vr = spawnSync(PYTHON, avArgs, { encoding: 'utf8' });
    if (vr.status === 0 && fs.existsSync(visPath)) {
      renderEnv = { ...renderEnv, BANGLA_TOON_VISEMES: visPath };
      process.env.BANGLA_TOON_VISEMES = visPath;
      delete require.cache[require.resolve(sb)];
      P = require(sb);
      console.log('audio visemes ->', visPath);
    } else console.warn('WARNING: the voice could not be analysed, mouths move by word timing only. ' + (vr.error?.message ?? String(vr.stderr ?? '').trim().split('\n').pop()));
  }
  const jobs = [];
  const rFlags = [...(isVert ? ['--vertical'] : []), ...(fast ? ['--fast'] : []), ...(lossless ? ['--lossless'] : []), ...(arg('cpu') ? ['--cpu'] : []), ...(arg('gpu') ? ['--gpu'] : []), '--fps', String(fps)];
  let shotsMeta = [];
  if (!audioOnly) {
    const ow = P.OUT_W ?? (isVert ? 1080 : 1920), oh = P.OUT_H ?? (isVert ? 1920 : 1080);
    // Smart engine-code hash: invalidates shot cache automatically when ANY core engine file changes
    const ENGINE_HASH_FILES = ['render.js', 'lib.js', 'play.js', 'props.js', 'framework.js', 'ui_overlays.js', 'envs.js', 'lighting.js', 'toonfx.js', 'motion.js', 'actions.js', 'gpu.js'];
    const engHash = crypto.createHash('sha256');
    for (const fn of ENGINE_HASH_FILES) {
      const fp = path.join(ENGINE, fn);
      if (fs.existsSync(fp)) engHash.update(fn + '\n').update(fs.readFileSync(fp));
    }
    const engineDigest = engHash.digest('hex').slice(0, 12);
    const header = `${engineDigest}|${ow}x${oh}|${fps}|${fast ? 1 : 0}|${lossless ? 1 : 0}`;
    console.log(`engine hash -> ${engineDigest}`);
    let fCur = 0;
    shotsMeta = P.SH.map((S, idx) => {
      const f0 = fCur;
      const f1 = idx === P.SH.length - 1 ? NF : Math.max(f0, Math.min(NF, Math.round(S.e * fps)));
      fCur = f1;
      return { idx, s: S.s, e: S.e, name: S.name || `shot_${idx + 1}`, f0, f1 };
    }).filter(m => m.f1 > m.f0);
    const uniqueMiss = new Map();
    for (const m of shotsMeta) {
      const h = crypto.createHash('sha256').update(`${header}|${m.f0 % 200}|${m.f1 - m.f0}`);
      for (let k = m.f0; k < m.f1; k++) h.update('\n').update(P.frame(k / fps));
      m.hash = h.digest('hex').slice(0, 20);
      m.file = path.join(cacheDir, `${m.hash}.mp4`);
      m.hit = !noCache && fs.existsSync(m.file) && fs.statSync(m.file).size > 128;
      if (!m.hit && !uniqueMiss.has(m.hash)) uniqueMiss.set(m.hash, { f0: m.f0, f1: m.f1, out: m.file, label: `shot_${m.idx + 1} (${m.f1 - m.f0}f)` });
    }
    const missList = [...uniqueMiss.values()];
    const hits = shotsMeta.filter(m => m.hit).length;
    console.log(`shot cache: ${hits}/${shotsMeta.length} hits, rendering ${missList.length} unique uncached shot${missList.length === 1 ? '' : 's'}`);
    if (missList.length) {
      const nw = Math.min(workers, missList.length);
      const buckets = Array.from({ length: nw }, () => ({ load: 0, items: [] }));
      for (const job of missList.sort((a, b) => (b.f1 - b.f0) - (a.f1 - a.f0))) {
        const b = buckets.reduce((best, cur) => (cur.load < best.load ? cur : best), buckets[0]);
        b.items.push(job); b.load += (job.f1 - job.f0);
      }
      buckets.forEach((b, w) => {
        if (!b.items.length) return;
        const bf = path.join(build, `batch_${w}.json`);
        fs.writeFileSync(bf, JSON.stringify(b.items));
        jobs.push(run('node', [path.join(ENGINE, 'render.js'), '--batch', sb, bf, ...rFlags], { env: renderEnv }));
      });
    }
  }
  // 2) audio cues (in parallel with video)
  const cues = { total, sr: 44100, voice: P.voice, voicePlacement: [], moods: P.audio.moods, sfx: P.audio.sfx, acoustics: P.audio.acoustics || [], ...(P.audio.levels ? { levels: P.audio.levels } : {}),
    noWhoosh: !!P.audio.noWhoosh, endStinger: P.audio.endStinger !== false, soundsDir: arg('sounds') ? path.resolve(arg('sounds')) : (arg('play') && fs.existsSync(path.join(path.dirname(path.resolve(String(arg('play')))), 'sounds')) ? path.join(path.dirname(path.resolve(String(arg('play')))), 'sounds') : fs.existsSync(path.join(path.dirname(sb), 'sounds')) ? path.join(path.dirname(sb), 'sounds') : fs.existsSync(path.join(__dirname, '..', 'sounds')) ? path.join(__dirname, '..', 'sounds') : null), transitions: P.SH.filter(s => s.tin && ['dip', 'white', 'wipe'].includes(s.tin.type)).map(s => s.s), card: P.A(P.AUDIO_END) + P.TAIL };
  const cuts = [0, ...P.GAPS.map(g => g[0]).filter(x => x > 0), P.AUDIO_END];
  for (let i = 0; i < cuts.length - 1; i++) cues.voicePlacement.push([cuts[i], cuts[i + 1], P.A(cuts[i])]);
  fs.writeFileSync(path.join(build, 'cues.json'), JSON.stringify(cues, null, 1));
  jobs.push(run(PYTHON, [path.join(ENGINE, 'audio.py'), path.join(build, 'cues.json'), path.join(build, 'soundtrack.wav')]));
  await Promise.all(jobs);
  // 3) concat + mux + loudness + review html
  if (!audioOnly) {
    fs.writeFileSync(path.join(build, 'list.txt'), shotsMeta.map(m => `file '${m.file.replace(/'/g, "'\\''")}'`).join('\n'));
    sh('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(build, 'list.txt'), '-c', 'copy', path.join(build, 'video.mp4')]);
    // Keep cache bounded cleanly (keep all active shots + most recent 150 entries)
    try {
      const active = new Set(shotsMeta.map(m => path.basename(m.file)));
      const extra = fs.readdirSync(cacheDir).filter(f => f.endsWith('.mp4') && !active.has(f))
        .map(f => ({ f, mt: fs.statSync(path.join(cacheDir, f)).mtimeMs })).sort((a, b) => b.mt - a.mt);
      for (const old of extra.slice(150)) fs.unlinkSync(path.join(cacheDir, old.f));
    } catch {}
  }
  const name = arg('name', arg('play') ? path.basename(String(arg('play')), '.json') : path.basename(path.dirname(sb)) === 'output' ? 'video' : path.basename(sb, '.js'));
  const final = path.join(out, `${name}.mp4`);
  sh('ffmpeg', ['-v', 'error', '-y', '-i', path.join(build, 'video.mp4'), '-i', path.join(build, 'soundtrack.wav'), '-filter_complex', `[1:a]loudnorm=I=${prof.lufs ?? P.audio.lufs ?? -16}:TP=${prof.tp ?? -1.5}:LRA=${prof.lufs ? 7 : 11}[a]`, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', final]);
  if (prof.prores) { const mov = path.join(out, `${name}_${profName}.mov`); sh('ffmpeg', ['-v', 'error', '-y', '-i', final, '-c:v', 'prores_ks', '-profile:v', '3', '-pix_fmt', 'yuv422p10le', '-c:a', 'pcm_s24le', '-ar', '48000', mov]); console.log('broadcast master ->', mov); }
  if (shotsMeta.length) {
    const revHtml = `<!doctype html><html><head><meta charset="utf-8"><title>${name} - Studio Review</title><style>body{margin:0;background:#11141a;color:#e8edf5;font-family:system-ui,sans-serif;display:grid;grid-template-columns:1fr 380px;height:100vh}main{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;background:#0a0c10}video{max-width:100%;max-height:84vh;border-radius:10px;box-shadow:0 12px 36px rgba(0,0,0,.6)}aside{overflow-y:auto;border-left:1px solid #262c38;padding:14px}h2{margin:0 0 10px;font-size:16px}.s{padding:10px;border:1px solid #262c38;border-radius:8px;margin-bottom:8px;cursor:pointer;background:#171c24}.s.on{border-color:#f0b060;background:#222834}.meta{display:flex;justify-content:space-between;font-size:12px;color:#99a3b5}.badge{padding:2px 6px;border-radius:4px;font-weight:600;font-size:11px}.hit{background:#183a28;color:#74e0a0}.miss{background:#3d2c12;color:#f5bc64}.lbl{margin-top:4px;font-size:13px;line-height:1.35}</style></head><body><main><video id="v" controls src="${path.basename(final)}"></video><div style="margin-top:10px;font-size:13px;color:#99a3b5">${total.toFixed(2)}s · ${NF} frames @ ${fps}fps · Cache: ${shotsMeta.filter(m => m.hit).length}/${shotsMeta.length} hits</div></main><aside><h2>Storyboard Shots (${shotsMeta.length})</h2><div id="list"></div></aside><script>const SH=${JSON.stringify(shotsMeta.map(m => ({ idx: m.idx + 1, s: +m.s.toFixed(2), e: +m.e.toFixed(2), f: m.f1 - m.f0, hit: m.hit, hash: m.hash, name: m.name })))};const v=document.getElementById('v'),list=document.getElementById('list');SH.forEach((s,i)=>{const d=document.createElement('div');d.className='s';d.innerHTML='<div class="meta"><span>#'+s.idx+' · '+s.s+'s–'+s.e+'s ('+s.f+'f)</span><span class="badge '+(s.hit?'hit':'miss')+'">'+(s.hit?'CACHED':'RENDERED')+'</span></div><div class="lbl">'+s.name.replace(/</g,'&lt;')+'</div>';d.onclick=()=>{v.currentTime=s.s;v.play();};list.appendChild(d);s.el=d;});v.ontimeupdate=()=>{const t=v.currentTime;SH.forEach(s=>s.el.classList.toggle('on',t>=s.s&&t<s.e));};</script></body></html>`;
    fs.writeFileSync(path.join(out, 'review.html'), revHtml);
    console.log('review UI ->', path.join(out, 'review.html'));
  }
  // Export SRT & VTT captions + YouTube chapters
  const caps = (P.captions && P.captions.length) ? P.captions : P.SENTS.filter(s => !s.tag && s.t).map(s => ({ s: P.A(s.s), e: P.A(s.e), text: s.t }));
  if (caps.length) {
    const fmtTs = (t, sep) => {
      const total = Math.round(t * 1000), sec = Math.floor(total / 1000);   // round once, so 1.9996 s becomes 2.000 and not 1.000
      const h = String(Math.floor(sec / 3600)).padStart(2, '0');
      const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
      const s = String(Math.floor(sec % 60)).padStart(2, '0');
      const ms = String(total % 1000).padStart(3, '0');
      return `${h}:${m}:${s}${sep}${ms}`;
    };
    fs.writeFileSync(final.replace(/\.mp4$/, '.srt'), caps.map((c, i) => `${i + 1}\n${fmtTs(c.s, ',')} --> ${fmtTs(c.e, ',')}\n${c.text}\n`).join('\n'));
    fs.writeFileSync(final.replace(/\.mp4$/, '.vtt'), 'WEBVTT\n\n' + caps.map((c, i) => `${i + 1}\n${fmtTs(c.s, '.')} --> ${fmtTs(c.e, '.')}\n${c.text}\n`).join('\n'));
    console.log('captions ->', final.replace(/\.mp4$/, '.{srt,vtt}'));
  }
  if (P.chapters && P.chapters.length) {
    const chTxt = P.chapters.map((ch, i) => {
      const t = Math.max(0, Math.round(ch.t)), mm = String(Math.floor(t / 60)).padStart(2, '0'), ss = String(t % 60).padStart(2, '0');
      return `${mm}:${ss} ${ch.title || ('Scene ' + (i + 1))}`;
    }).join('\n') + '\n';
    fs.writeFileSync(final.replace(/\.mp4$/, '_chapters.txt'), chTxt);
  }
  if (arg('thumb')) {
    const thArg = arg('thumb');
    const thCfg = (P.story?.raw?.thumb && typeof P.story.raw.thumb === 'object') ? { ...P.story.raw.thumb } : {};
    let tThumb = Number.isFinite(+thCfg.time) ? +thCfg.time : total * 0.45;
    if (thArg !== true && !isNaN(+thArg)) {
      tThumb = +thArg;
    } else if (!Number.isFinite(+thCfg.time)) {
      const { pickBestThumb } = require(path.join(ENGINE, 'thumb'));
      const pick = pickBestThumb(P);
      tThumb = pick.t;
      if (pick.beat) console.log(`thumb auto-pick: scene ${pick.beat.si} beat ${pick.beat.bi} (t=${tThumb.toFixed(2)}s, score=${pick.score}: ${pick.tags.join(' + ')})`);
    }
    if (!thCfg.title && thCfg.banner !== false) {
      thCfg.title = (P.story?.titleCard?.text || P.story?.raw?.title || '').trim();
    }
    const thOut = final.replace(/\.mp4$/, '_thumb.jpg');
    await run('node', [path.join(ENGINE, 'render.js'), '--thumb', sb, tThumb.toFixed(2), thOut, JSON.stringify(thCfg), ...(isVert ? ['--vertical'] : [])], { env: renderEnv });
  }
  if (arg('preview')) {
    const pvArgs = ffmpegVideoArgs(hw.encoder, { preview: true });
    try {
      sh('ffmpeg', ['-v', 'error', '-y', '-i', final, ...pvArgs, '-c:a', 'copy', '-movflags', '+faststart', final.replace(/\.mp4$/, '_preview.mp4')]);
    } catch {
      sh('ffmpeg', ['-v', 'error', '-y', '-i', final, ...ffmpegVideoArgs('libx264', { preview: true }), '-c:a', 'copy', '-movflags', '+faststart', final.replace(/\.mp4$/, '_preview.mp4')]);
    }
  }
  if (arg('qa')) {
    const qaStep = Math.max(0.5, +(total / 16).toFixed(2));
    const qaOut = final.replace(/\.mp4$/, '_qa.jpg');
    sh('ffmpeg', ['-v', 'error', '-y', '-i', final, '-vf', `fps=1/${qaStep},scale=480:-1,tile=4x4`, '-frames:v', '1', qaOut]);
    console.log('qa grid ->', qaOut);
  }
  console.log('\nDONE ->', final);
})().catch(e => { console.error(e); process.exit(1); });
