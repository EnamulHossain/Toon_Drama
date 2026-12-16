#!/usr/bin/env node
// Interactive local Storyboard Editor UI for screenplay.json
// Usage: node engine/tools/editor.js <screenplay.json> [outDir] [port] [--vertical]
const fs = require('fs'), path = require('path'), http = require('http'), { spawn, spawnSync } = require('child_process');
const ENGINE = path.resolve(__dirname, '..');
const { build } = require(path.join(ENGINE, 'play'));
const { validate } = require(path.join(ENGINE, 'framework'));
const E = require(path.join(ENGINE, 'envs'));
const { CATALOG, FIELDS } = require(path.join(ENGINE, 'catalog'));
const PROP_NAMES = Object.keys(require(path.join(ENGINE, 'props')).PROPS).sort();
const ACTION_PICS = path.resolve(ENGINE, '../assets/motion_reference/actions');

const argv = process.argv.slice(2).filter(a => !a.startsWith('--'));
const spPath = path.resolve(argv[0] || 'screenplay.json');
const outDir = path.resolve(argv[1] || path.join(path.dirname(spPath), 'output'));
const startPort = +(argv[2] || 3456);
const initVertical = process.argv.includes('--vertical');

if (!fs.existsSync(spPath)) {
  console.error('Missing screenplay file:', spPath);
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });
const baseDir = path.dirname(spPath);
const videoName = path.basename(spPath, '.json');

function evalScreenplay(spObj, vertical = false) {
  const P = build({ screenplay: spObj, baseDir, vertical });
  const errs = validate(P);
  return { P, errs };
}

function readBody(req) {
  return new Promise((res, rej) => {
    const chunks = []; let len = 0;
    req.on('data', c => { len += c.length; if (len > 8 * 1024 * 1024) return rej(new Error('Payload too large')); chunks.push(c); });
    req.on('end', () => { try { res(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { rej(e); } });
    req.on('error', rej);
  });
}

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function renderEditorHtml() {
  const FD = path.join(ENGINE, 'fonts');
  const fontsCss = [500, 600, 700].map(w =>
    `@font-face{font-family:'Hind Siliguri';font-weight:${w};src:url('/fonts/hind-siliguri-bengali-${w}-normal.woff2') format('woff2');}` +
    `@font-face{font-family:'Hind Siliguri';font-weight:${w};src:url('/fonts/hind-siliguri-latin-${w}-normal.woff2') format('woff2');}`
  ).join('');
  return `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8">
<title>Bangla Toon Drama — Storyboard Editor</title>
<style>
${fontsCss}
*{box-sizing:border-box}
body{margin:0;background:#0e1117;color:#e6edf3;font-family:system-ui,-apple-system,sans-serif;height:100vh;display:grid;grid-template-rows:52px 1fr;overflow:hidden}
header{display:flex;align-items:center;justify-content:space-between;padding:0 16px;background:#161b22;border-bottom:1px solid #30363d}
.brand{font-weight:700;font-size:15px;display:flex;gap:10px;align-items:center}
.tag{font-size:11px;padding:2px 8px;border-radius:99px;background:#23863633;color:#7ee787;border:1px solid #23863666}
.actions{display:flex;gap:8px;align-items:center}
button{background:#21262d;color:#e6edf3;border:1px solid #30363d;padding:6px 12px;border-radius:6px;cursor:pointer;font-size:13px;font-weight:600}
button:hover{background:#30363d}
button.primary{background:#238636;border-color:#2ea043}
button.primary:hover{background:#2ea043}
button.warn{background:#9e6a03;border-color:#bb8009}
button:disabled{opacity:.5;cursor:not-allowed}
main{display:grid;grid-template-columns:300px 1fr 370px;height:100%;overflow:hidden}
aside{border-right:1px solid #30363d;overflow-y:auto;padding:10px;background:#12161c}
.right{border-left:1px solid #30363d;border-right:none;overflow-y:auto;padding:12px;background:#12161c}
.stage-wrap{display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:14px;background:#090b0f;overflow:hidden}
.canvas-box{flex:1;width:100%;display:flex;align-items:center;justify-content:center;min-height:0}
#svgHost{position:relative;max-width:100%;max-height:100%;box-shadow:0 12px 36px rgba(0,0,0,.65);border-radius:8px;overflow:hidden;background:#000}
#svgHost svg{display:block;width:100%;height:auto;max-height:70vh}
#dragLayer{position:absolute;inset:0;pointer-events:none}
.actor-pin{position:absolute;transform:translate(-50%,-100%);pointer-events:auto;cursor:ew-resize;border:1px dashed rgba(240,176,96,.55);background:rgba(14,17,23,.42);color:#f0b060;font-size:10px;padding:1px 5px;border-radius:4px;user-select:none;opacity:.65;transition:opacity .15s}
.actor-pin:hover{opacity:1;border-color:#ffdf8e;background:rgba(14,17,23,.82)}
#waveCanvas{width:100%;height:26px;display:block;margin-bottom:6px;border-radius:4px;background:#0d1117}
.scrubber{width:100%;max-width:860px;background:#161b22;border:1px solid #30363d;border-radius:8px;padding:10px 14px;margin-top:10px}
.row{display:flex;gap:10px;align-items:center;font-size:12px;color:#8b949e}
input[type=range]{flex:1;accent-color:#f0b060}
.scene-hdr{font-size:12px;font-weight:700;color:#f0b060;margin:10px 0 6px;display:flex;justify-content:space-between;align-items:center;padding:4px 6px;background:#1b2029;border-radius:5px;cursor:pointer}
.beat-card{padding:8px 10px;border:1px solid #282e37;border-radius:6px;margin-bottom:6px;cursor:pointer;background:#161b22;font-size:12px}
.beat-card.on{border-color:#f0b060;background:#212733}
.beat-top{display:flex;justify-content:space-between;color:#8b949e;margin-bottom:3px;font-size:11px}
.beat-say{color:#e6edf3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
label{display:block;font-size:11px;color:#8b949e;margin:8px 0 3px;font-weight:600}
input,select,textarea{width:100%;background:#0d1117;color:#e6edf3;border:1px solid #30363d;border-radius:5px;padding:6px 8px;font-size:12px;font-family:inherit}
textarea{min-height:58px;resize:vertical}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.status{font-size:12px;color:#8b949e}
.err{color:#ff7b72;font-size:12px;margin-top:6px}
.modal{position:fixed;inset:0;background:rgba(0,0,0,.78);display:none;align-items:center;justify-content:center;z-index:20}
.modal.open{display:flex}
.modal-card{width:min(920px,92vw);background:#161b22;border:1px solid #30363d;border-radius:10px;padding:16px}
video{width:100%;max-height:70vh;border-radius:8px;background:#000}
.pk-row{display:flex;gap:6px;align-items:center;padding:5px;border:1px solid #282e37;border-radius:6px;background:#161b22;margin-bottom:5px}
.pk-row button{padding:3px 7px}.pk-row .pk-del{color:#ff7b72}
.pk-txt{flex:1;min-width:0;font-size:12px}.pk-txt b{font-family:'Hind Siliguri',system-ui}.pk-txt input{margin-top:2px;padding:3px 6px;font-size:11px;font-family:ui-monospace,monospace}
.pk-img{display:inline-flex;flex:none;align-items:center;justify-content:center;border-radius:5px;background-color:#eadfc6;background-repeat:no-repeat;background-position:calc(var(--w,0px) / -3) 0;color:#8b6f4a}
.pk-card{width:min(1080px,95vw);height:min(760px,92vh);display:flex;flex-direction:column;gap:10px;font-family:'Hind Siliguri',system-ui}
.pk-head{display:flex;gap:12px;align-items:center}.pk-head input{flex:1}
.pk-body{flex:1;min-height:0;display:grid;grid-template-columns:170px 1fr;gap:12px}
.pk-card button{font-family:inherit}
#pkTabs{overflow-y:auto;display:flex;flex-direction:column;gap:4px}#pkTabs button{text-align:left}#pkTabs button.on{border-color:#f0b060;color:#f0b060}
#pkGrid{overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(136px,1fr));gap:8px;align-content:start}
.pk-cell{display:flex;flex-direction:column;align-items:center;gap:6px;padding:7px}.pk-cell.on{border-color:#f0b060;background:#212733}
.pk-cell:hover .pk-img,.pk-cell:focus-visible .pk-img,.pk-img.play{animation:pkrun 1.8s steps(6) infinite}
@keyframes pkrun{from{background-position:0 0}to{background-position:calc(var(--w,0px) * -1) 0}}
#pkForm{display:flex;gap:14px;align-items:center;border-top:1px solid #30363d;padding-top:10px;min-height:108px}
.pk-fields{flex:1;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.pk-do{display:flex;flex-direction:column;gap:8px;align-items:flex-end;max-width:260px}.pk-do code{color:#7ee787;font-size:12px;word-break:break-all}
pre{background:#0d1117;padding:8px;border-radius:6px;font-size:11px;max-height:130px;overflow:auto;color:#7ee787;margin:8px 0 0}
</style>
</head>
<body>
<header>
  <div class="brand">
    <span>Bangla Toon Drama Studio</span>
    <span class="tag" id="statTag">Ready</span>
  </div>
  <div class="actions">
    <button id="btnRatio" title="Toggle 16:9 / 9:16">${initVertical ? '9:16 Vertical' : '16:9 Wide'}</button>
    <button id="btnAddBeat">+ Add Beat</button>
    <button id="btnSave" class="primary">Save JSON</button>
    <button id="btnRenderFast" class="warn">Quick Render (Cache)</button>
    <button id="btnVideo">Open Video</button>
  </div>
</header>
<main>
  <aside id="beatList"></aside>
  <section class="stage-wrap">
    <div class="canvas-box"><div id="svgHost"></div></div>
    <div class="scrubber">
      <canvas id="waveCanvas" width="760" height="26"></canvas>
      <div class="row">
        <button id="btnPlayPause" style="padding:3px 10px">▶ Play</button>
        <input id="scrub" type="range" min="0" max="100" value="35">
        <span id="timeLbl">0.00s</span>
      </div>
      <div id="errBox" class="err"></div>
    </div>
  </section>
  <aside class="right" id="inspector"></aside>
</main>
<div class="modal" id="vidModal">
  <div class="modal-card">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <strong id="vidTitle">Rendered Preview</strong>
      <button onclick="document.getElementById('vidModal').classList.remove('open')">Close</button>
    </div>
    <video id="vidPlayer" controls></video>
    <pre id="renderLog"></pre>
  </div>
</div>
<script src="/picker.js"></script>
<script>
let SP = null, META = null, curSi = 0, curBi = 0, relU = 0.35, vertical = ${initVertical ? 'true' : 'false'};
let playing = false, playTimer = null, previewTimer = null;

function esc(s){ return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

async function loadState() {
  const r = await fetch('/api/state?vertical=' + (vertical ? '1' : '0'));
  const d = await r.json();
  SP = d.screenplay; META = d.meta;
  document.getElementById('statTag').textContent = META.envCount + ' envs · Cache-ready';
  renderSidebar();
  renderInspector();
  schedulePreview();
  loadWaveform();
}
async function loadWaveform() {
  try {
    const d = await (await fetch('/api/waveform')).json();
    const cv = document.getElementById('waveCanvas'), cx = cv.getContext('2d');
    cx.clearRect(0, 0, cv.width, cv.height);
    if (!d.peaks || !d.peaks.length) { cv.style.display = 'none'; return; }
    cv.style.display = 'block';
    const bw = cv.width / d.peaks.length;
    cx.fillStyle = '#388bfd';
    d.peaks.forEach((p, i) => {
      const h = Math.max(2, p * (cv.height - 4));
      cx.fillRect(i * bw, (cv.height - h) / 2, Math.max(1, bw - 1), h);
    });
  } catch {}
}

function renderSidebar() {
  const el = document.getElementById('beatList');
  el.innerHTML = '';
  (SP.scenes || []).forEach((sc, si) => {
    const hdr = document.createElement('div');
    hdr.className = 'scene-hdr';
    hdr.innerHTML = '<span>Scene ' + (si+1) + ': ' + esc(sc.location) + '</span><span>' + (sc.time || 'day') + '</span>';
    hdr.onclick = () => { curSi = si; curBi = 0; renderSidebar(); renderInspector(); schedulePreview(); };
    el.appendChild(hdr);
    (sc.beats || []).forEach((b, bi) => {
      const card = document.createElement('div');
      card.className = 'beat-card' + (si === curSi && bi === curBi ? ' on' : '');
      const lbl = b.say ? (b.by ? b.by + ': ' + b.say : b.say) : (b.do || []).join(', ') || '(silent)';
      card.innerHTML = '<div class="beat-top"><span>Beat ' + (bi+1) + ' · ' + esc(b.shot || 'auto') + '</span><span>' + esc(b.emotion || '') + '</span></div><div class="beat-say">' + esc(lbl) + '</div>';
      card.onclick = () => { curSi = si; curBi = bi; relU = 0.35; document.getElementById('scrub').value = 35; renderSidebar(); renderInspector(); schedulePreview(); };
      el.appendChild(card);
    });
  });
}

function curScene(){ return (SP.scenes || [])[curSi]; }
function curBeat(){ const sc = curScene(); return sc && sc.beats ? sc.beats[curBi] : null; }

function renderInspector() {
  const sc = curScene(), b = curBeat(), box = document.getElementById('inspector');
  if (!sc || !b) { box.innerHTML = '<div class="status">Select a beat</div>'; return; }
  const charIds = (SP.characters || []).map(c => c.id);
  const locIds = (SP.locations || []).map(l => l.id);
  const exprs = META.exprs, shots = META.shots, eases = META.eases, acs = META.acoustics;
  box.innerHTML = \`
    <div style="font-size:12px;font-weight:700;color:#f0b060;margin-bottom:4px">Scene \${curSi+1} Settings</div>
    <div class="grid2">
      <div><label>Location</label><select id="scLoc">\${locIds.map(x=>'<option '+(sc.location===x?'selected':'')+'>'+esc(x)+'</option>').join('')}</select></div>
      <div><label>Time</label><select id="scTime">\${['','morning','day','golden','dusk','night'].map(x=>'<option value="'+x+'" '+((sc.time||'')===x?'selected':'')+'>'+(x||'(loc default)')+'</option>').join('')}</select></div>
      <div><label>Weather</label><select id="scWeather">\${['','clear','rain','fog'].map(x=>'<option value="'+x+'" '+((sc.weather||'')===x?'selected':'')+'>'+(x||'clear')+'</option>').join('')}</select></div>
      <div><label>Acoustics</label><select id="scAc">\${['', ...acs].map(x=>'<option value="'+x+'" '+((sc.acoustics||'')===x?'selected':'')+'>'+(x||'auto')+'</option>').join('')}</select></div>
      <div><label>Color Grade</label><select id="scGrade">\${['', ...META.grades].map(x=>'<option value="'+x+'" '+((sc.grade||'')===x?'selected':'')+'>'+(x||'none')+'</option>').join('')}</select></div>
    </div>
    <label>Particles (comma-sep: snow,steam,dust,leaves,petals,fireflies)</label>
    <input id="scPart" value="\${esc(Array.isArray(sc.particles) ? sc.particles.join(',') : (sc.particles === false ? 'false' : ''))}">
    <hr style="border-color:#282e37;margin:12px 0">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <strong style="font-size:12px;color:#f0b060">Beat \${curBi+1}</strong>
      <div style="display:flex;gap:4px">
        <button id="btnUp" style="padding:2px 7px">↑</button>
        <button id="btnDn" style="padding:2px 7px">↓</button>
        <button id="btnDel" style="padding:2px 7px;color:#ff7b72">✕</button>
      </div>
    </div>
    <div class="grid2">
      <div><label>Speaker (by)</label><select id="bBy">\${['','narrator',...charIds].map(x=>'<option value="'+x+'" '+((b.by||'')===x?'selected':'')+'>'+(x||'(none)')+'</option>').join('')}</select></div>
      <div><label>Emotion</label><select id="bEmo">\${['',...exprs].map(x=>'<option value="'+x+'" '+((b.emotion||'')===x?'selected':'')+'>'+(x||'neutral')+'</option>').join('')}</select></div>
      <div><label>Shot</label><select id="bShot">\${['',...shots].map(x=>'<option value="'+x+'" '+((b.shot||'')===x?'selected':'')+'>'+(x||'auto')+'</option>').join('')}</select></div>
      <div><label>Move</label><select id="bMove">\${['','push','pull','still','pan','follow','cam_zoom_in','cam_zoom_out','cam_pan_left','cam_pan_right','cam_shake'].map(x=>'<option value="'+x+'" '+((b.move||'')===x?'selected':'')+'>'+(x||'auto')+'</option>').join('')}</select></div>
      <div><label>Ease</label><select id="bEase">\${['',...eases].map(x=>'<option value="'+x+'" '+((b.ease||'')===x?'selected':'')+'>'+(x||'eio')+'</option>').join('')}</select></div>
      <div><label>Dur / Pause (s)</label><div class="grid2"><input id="bDur" type="number" step="0.2" placeholder="dur" value="\${b.dur??''}"><input id="bPause" type="number" step="0.1" placeholder="pause" value="\${b.pause??''}"></div></div>
    </div>
    <label>Dialogue / Subtitle (say)</label>
    <textarea id="bSay">\${esc(b.say ?? '')}</textarea>
    <label>Actions (উপর থেকে নিচে, একজনের কাজ পরপর হয়)</label>
    <div id="bActs"></div>
    <div class="grid2">
      <div><label>Facing Override ({"rafi":"3/4R"|"back"})</label><input id="bFace" value="\${esc(b.facing ? JSON.stringify(b.facing) : '')}"></div>
      <div><label>Split Call (comma IDs)</label><input id="bSplit" value="\${esc(Array.isArray(b.split) ? b.split.join(',') : '')}"></div>
    </div>
  \`;
  const bind = (id, fn) => { const node = document.getElementById(id); if (node) node.onchange = () => { fn(node.value); renderSidebar(); schedulePreview(); }; };
  bind('scLoc', v => sc.location = v);
  bind('scTime', v => { if (v) sc.time = v; else delete sc.time; });
  bind('scWeather', v => { if (v) sc.weather = v; else delete sc.weather; });
  bind('scAc', v => { if (v) sc.acoustics = v; else delete sc.acoustics; });
  bind('scGrade', v => { if (v) sc.grade = v; else delete sc.grade; });
  bind('scPart', v => { const t=v.trim(); if (!t) delete sc.particles; else if (t==='false') sc.particles=false; else sc.particles=t.split(',').map(s=>s.trim()).filter(Boolean); });
  bind('bBy', v => { if (v) b.by = v; else delete b.by; });
  bind('bEmo', v => { if (v) b.emotion = v; else delete b.emotion; });
  bind('bShot', v => { if (v) b.shot = v; else delete b.shot; });
  bind('bMove', v => { if (v) b.move = v; else delete b.move; });
  bind('bEase', v => { if (v) b.ease = v; else delete b.ease; });
  bind('bDur', v => { if (v !== '') b.dur = +v; else delete b.dur; });
  bind('bPause', v => { if (v !== '') b.pause = +v; else delete b.pause; });
  document.getElementById('bSay').oninput = e => { if (e.target.value) b.say = e.target.value; else delete b.say; schedulePreview(); };
  renderActions(document.getElementById('bActs'));
  bind('bFace', v => { try { if (v.trim()) b.facing = JSON.parse(v); else delete b.facing; document.getElementById('errBox').textContent=''; } catch { document.getElementById('errBox').textContent='Invalid JSON in facing'; } });
  bind('bSplit', v => { const a=v.split(',').map(s=>s.trim()).filter(Boolean); if (a.length>=2) b.split=a; else delete b.split; });
  document.getElementById('btnUp').onclick = () => { if (curBi > 0) { const a=sc.beats; [a[curBi-1], a[curBi]]=[a[curBi], a[curBi-1]]; curBi--; renderSidebar(); renderInspector(); schedulePreview(); } };
  document.getElementById('btnDn').onclick = () => { if (curBi < sc.beats.length - 1) { const a=sc.beats; [a[curBi+1], a[curBi]]=[a[curBi], a[curBi+1]]; curBi++; renderSidebar(); renderInspector(); schedulePreview(); } };
  document.getElementById('btnDel').onclick = () => { if (sc.beats.length > 1) { sc.beats.splice(curBi, 1); curBi = Math.min(curBi, sc.beats.length - 1); renderSidebar(); renderInspector(); schedulePreview(); } };
}

function schedulePreview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(fetchPreview, 70);
}

async function fetchPreview() {
  try {
    const r = await fetch('/api/preview', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ screenplay: SP, si: curSi, bi: curBi, u: relU, vertical }) });
    const d = await r.json();
    if (!d.ok) { document.getElementById('errBox').textContent = d.error; return; }
    document.getElementById('errBox').textContent = d.errs?.length ? d.errs.join(' · ') : '';
    const host = document.getElementById('svgHost');
    host.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + d.width + ' ' + d.height + '">' + d.svg + '</svg><div id="dragLayer"></div>';
    host.style.width = 'min(100%, calc(70vh * ' + d.width + ' / ' + d.height + '))';
    renderActorPins(d);
    document.getElementById('timeLbl').textContent = d.t.toFixed(2) + 's / ' + d.total.toFixed(2) + 's';
  } catch (e) {
    document.getElementById('errBox').textContent = e.message;
  }
}
function renderActorPins(d) {
  const layer = document.getElementById('dragLayer'), host = document.getElementById('svgHost');
  if (!layer || !d.actors) return;
  const sc = curScene(), b = curBeat();
  d.actors.forEach(a => {
    const pin = document.createElement('div');
    pin.className = 'actor-pin';
    pin.textContent = a.id + ' (' + a.worldX + ')';
    pin.style.left = (a.sx / d.width * 100) + '%';
    pin.style.top = Math.max(8, (a.sy - a.h * 0.92) / d.height * 100) + '%';
    pin.onpointerdown = ev => {
      ev.preventDefault();
      const x0 = ev.clientX, rect = host.getBoundingClientRect(), origX = a.worldX;
      let lastX = origX;
      const mv = e2 => {
        const dx = (e2.clientX - x0) * (d.width / Math.max(1, rect.width));
        lastX = Math.max(80, Math.round(origX + dx));
        pin.textContent = a.id + ' → ' + lastX;
        pin.style.left = ((a.sx + (lastX - origX)) / d.width * 100) + '%';
      };
      const up = () => {
        window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
        if (lastX !== origX && sc) {
          const mvIdx = (b.do || []).findIndex(s => /^(walk|run):/.test(s) && s.split(':')[1].split('>')[0] === a.id);
          if (mvIdx >= 0) { const verb = b.do[mvIdx].split(':')[0]; const old = b.do[mvIdx], tail = (old.split('>')[1] || '').replace(/^[^@:]*/, ''); b.do[mvIdx] = verb + ':' + a.id + '>' + lastX + tail; }
          else {
            const idx = (sc.cast || []).findIndex(c => c.split('@')[0] === a.id);
            if (idx >= 0) { const toks = sc.cast[idx].split('@'); sc.cast[idx] = [a.id, lastX, ...toks.slice(2)].join('@'); }
          }
          renderInspector(); schedulePreview();
        }
      };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
    };
    layer.appendChild(pin);
  });
}

document.getElementById('scrub').oninput = e => { relU = e.target.value / 100; schedulePreview(); };
document.getElementById('btnPlayPause').onclick = () => {
  playing = !playing;
  document.getElementById('btnPlayPause').textContent = playing ? '⏸ Pause' : '▶ Play';
  clearInterval(playTimer);
  if (playing) playTimer = setInterval(() => { relU = (relU + 0.08) % 1; document.getElementById('scrub').value = Math.round(relU * 100); fetchPreview(); }, 180);
};
document.getElementById('btnRatio').onclick = () => { vertical = !vertical; document.getElementById('btnRatio').textContent = vertical ? '9:16 Vertical' : '16:9 Wide'; schedulePreview(); };
document.getElementById('btnAddBeat').onclick = () => {
  const sc = curScene(); if (!sc) return;
  const charId = (SP.characters || [])[0]?.id || 'narrator';
  sc.beats.splice(curBi + 1, 0, { by: charId, say: 'নতুন সংলাপ…', emotion: 'neutral', shot: 'medium' });
  curBi++; renderSidebar(); renderInspector(); schedulePreview();
};
document.getElementById('btnSave').onclick = async () => {
  const r = await fetch('/api/save', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ screenplay: SP, vertical }) });
  const d = await r.json();
  document.getElementById('statTag').textContent = d.ok ? 'Saved (' + d.shots + ' shots)' : 'Error!';
  if (!d.ok) document.getElementById('errBox').textContent = d.error;
};
document.getElementById('btnRenderFast').onclick = async () => {
  const btn = document.getElementById('btnRenderFast');
  btn.disabled = true; btn.textContent = 'Rendering…';
  await fetch('/api/save', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ screenplay: SP, vertical }) });
  const r = await fetch('/api/render', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ vertical, fast: true }) });
  const d = await r.json();
  btn.disabled = false; btn.textContent = 'Quick Render (Cache)';
  document.getElementById('vidModal').classList.add('open');
  document.getElementById('renderLog').textContent = d.log || d.error || '';
  if (d.ok && d.videoUrl) { const vp = document.getElementById('vidPlayer'); vp.src = d.videoUrl + '?t=' + Date.now(); vp.play(); }
};
document.getElementById('btnVideo').onclick = () => {
  document.getElementById('vidModal').classList.add('open');
  const vp = document.getElementById('vidPlayer');
  vp.src = '/media/' + encodeURIComponent('${videoName}.mp4') + '?t=' + Date.now();
};
loadState();
</script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (req.method === 'GET' && u.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(renderEditorHtml());
    }
    if (req.method === 'GET' && u.pathname === '/picker.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' });
      return fs.createReadStream(path.join(__dirname, 'picker.js')).pipe(res);
    }
    if (req.method === 'GET' && u.pathname.startsWith('/actions/')) {
      const f = path.join(ACTION_PICS, path.basename(u.pathname));
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=3600' });
      return fs.createReadStream(f).pipe(res);
    }
    if (req.method === 'GET' && u.pathname.startsWith('/fonts/')) {
      const f = path.join(ENGINE, 'fonts', path.basename(u.pathname));
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'font/woff2' });
      return fs.createReadStream(f).pipe(res);
    }
    if (req.method === 'GET' && u.pathname.startsWith('/media/')) {
      const f = path.join(outDir, path.basename(u.pathname));
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
      const stat = fs.statSync(f), range = req.headers.range;
      if (range) {
        const [a, b] = range.replace(/bytes=/, '').split('-');
        const start = parseInt(a, 10), end = b ? parseInt(b, 10) : stat.size - 1;
        res.writeHead(206, { 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1, 'Content-Type': 'video/mp4' });
        return fs.createReadStream(f, { start, end }).pipe(res);
      }
      res.writeHead(200, { 'Content-Length': stat.size, 'Content-Type': 'video/mp4' });
      return fs.createReadStream(f).pipe(res);
    }
    if (req.method === 'GET' && u.pathname === '/api/state') {
      const screenplay = JSON.parse(fs.readFileSync(spPath, 'utf8'));
      return json(res, 200, {
        screenplay,
        meta: {
          envCount: E.TYPES.length,
          catalog: CATALOG.map(g => ({ bn: g.bn, items: g.items.map(({ id, bn, tpl, def }) => ({ id, bn, tpl, def, pic: fs.existsSync(path.join(ACTION_PICS, id + '.jpg')) })) })), fields: FIELDS, props: PROP_NAMES,
          dynProps: E.DYN_PROPS || [],
          exprs: ['neutral', 'happy', 'sad', 'angry', 'talking', 'surprised', 'crying', 'smug', 'worried', 'sleepy', 'scared', 'laughing', 'shy', 'confused', 'sick', 'love', 'shocked', 'determined', 'relieved', 'annoyed', 'excited'],
          shots: ['wide', 'full', 'two', 'ots', 'medium', 'close', 'extreme'],
          eases: ['sm', 'eio', 'eout', 'ein', 'lin', 'back', 'snappish', 'gentle', 'dramatic', 'overshoot'],
          acoustics: ['indoor', 'hall', 'street', 'outdoor'],
          grades: ['vintage_sepia', 'cool_thriller', 'golden_drama', 'noir_mono', 'vibrant_morning'],
        },
      });
    }
    if (req.method === 'GET' && u.pathname === '/api/waveform') {
      const spObj = JSON.parse(fs.readFileSync(spPath, 'utf8'));
      const aud = spObj.voice?.audio ? path.resolve(baseDir, spObj.voice.audio) : null;
      if (!aud || !fs.existsSync(aud)) return json(res, 200, { peaks: [] });
      const ff = spawnSync('ffmpeg', ['-v', 'error', '-i', aud, '-ac', '1', '-ar', '800', '-f', 'f32le', '-'], { maxBuffer: 24 * 1024 * 1024 });
      if (ff.status !== 0 || !ff.stdout?.length) return json(res, 200, { peaks: [] });
      const buf = new Float32Array(ff.stdout.buffer, ff.stdout.byteOffset, Math.floor(ff.stdout.byteLength / 4));
      const bars = 200, step = Math.max(1, Math.floor(buf.length / bars)), peaks = [];
      let mx = 1e-5;
      for (let i = 0; i < bars && i * step < buf.length; i++) {
        let p = 0; for (let j = i * step; j < Math.min(buf.length, (i + 1) * step); j++) p = Math.max(p, Math.abs(buf[j]));
        peaks.push(p); if (p > mx) mx = p;
      }
      return json(res, 200, { peaks: peaks.map(x => +(x / mx).toFixed(3)) });
    }
    if (req.method === 'POST' && u.pathname === '/api/preview') {
      const body = await readBody(req);
      const { P, errs } = evalScreenplay(body.screenplay, !!body.vertical);
      const b = P.beats.find(x => x.si === (body.si ?? 0) && x.bi === (body.bi ?? 0)) || P.beats[0];
      const t = b ? b.T0 + Math.max(0, Math.min(0.999, +(body.u ?? 0.35))) * Math.max(0.05, b.T1 - b.T0) : 0;
      const svg = P.frame(t);
      const actors = (!b?.insert && P.actorPosAt) ? P.actorPosAt(t) : [];
      return json(res, 200, { ok: true, svg, width: P.OUT_W, height: P.OUT_H, t, total: P.TOTAL, errs, actors });
    }
    if (req.method === 'POST' && u.pathname === '/api/save') {
      const body = await readBody(req);
      const { P, errs } = evalScreenplay(body.screenplay, !!body.vertical);
      if (errs.length) return json(res, 400, { ok: false, error: errs.join('; ') });
      fs.writeFileSync(spPath, JSON.stringify(body.screenplay, null, 2) + '\n');
      return json(res, 200, { ok: true, shots: P.SH.length, total: P.TOTAL });
    }
    if (req.method === 'POST' && u.pathname === '/api/render') {
      const body = await readBody(req);
      const args = [path.join(ENGINE, 'make.js'), '--play', spPath, '--out', outDir, ...(body.fast ? ['--fast'] : []), ...(body.vertical ? ['--vertical'] : [])];
      const child = spawn('node', args, { stdio: ['ignore', 'pipe', 'pipe'] });
      let log = '';
      child.stdout.on('data', d => { log += d.toString(); });
      child.stderr.on('data', d => { log += d.toString(); });
      child.on('close', code => json(res, code === 0 ? 200 : 500, { ok: code === 0, log, videoUrl: `/media/${encodeURIComponent(videoName + '.mp4')}` }));
      return;
    }
    res.writeHead(404); res.end('Not found');
  } catch (e) {
    json(res, 400, { ok: false, error: e.message });
  }
});

function tryListen(port) {
  server.once('error', err => {
    if (err.code === 'EADDRINUSE' && port < startPort + 10) tryListen(port + 1);
    else { console.error(err); process.exit(1); }
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`Storyboard Editor UI -> http://127.0.0.1:${port}`);
    console.log(`  screenplay: ${spPath}`);
    console.log(`  output dir: ${outDir}`);
  });
}
tryListen(startPort);
