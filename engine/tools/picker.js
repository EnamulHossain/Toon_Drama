// Action picker of the storyboard editor (runs in the browser): the actions of a beat as a list with pictures,
// and a window with moving pictures of every action. Data: META.catalog / META.fields from engine/catalog.js.
(() => {
  const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
  const items = () => META.catalog.flatMap(g => g.items);
  const thumb = (it, size, play) => `<span class="pk-img${play ? ' play' : ''}" style="width:${size}px;height:${size}px;${it && it.pic ? `background-image:url(/actions/${it.id}.jpg);background-size:${size * 6}px ${size}px;--w:${size * 6}px` : ''}">${it && it.pic ? '' : '•'}</span>`;
  /** catalogue entry of an action as written in the screenplay */
  function entryOf(raw) {
    const [v, ...r] = raw.split(':'), rest = r.join(':'), all = items(), by = (id) => all.find(i => i.id === id);
    if (v === 'react') return by('react_' + r[1]);
    if (v === 'ride') return />off/.test(rest) ? by('ride_off') : by('ride_' + ((r[1] || 'rickshaw').split('>')[0]));
    if ((v === 'enter' || v === 'exit') && /^door/.test(r[1] || '')) return by(v + '_door');
    if (v === 'sit' && /^sofa/.test(r[1] || '')) return by('sit_sofa');
    const alias = { cry: 'crying', smile: 'happy', sit_down: 'sit', stand_up: 'stand', wake: 'sit_up', enter_left: 'enter', enter_right: 'enter', exit_left: 'exit', exit_right: 'exit', run_left: 'run', run_right: 'run', turn: 'look', pointing: 'point', shake: 'shake_head', carry: 'hold' };
    return by(v) || by(alias[v]);
  }
  /** fill a template; a part in [ ] goes away when one of its fields is empty */
  const fill = (tpl, f) => tpl.replace(/\[([^\]]*)\]/g, (_, p) => /\{(\w+)\}/.test(p) && [...p.matchAll(/\{(\w+)\}/g)].some(m => !f[m[1]]) ? '' : p).replace(/\{(\w+)\}/g, (_, k) => f[k] ?? '');
  const castIds = () => { const on = (curScene().cast || []).map(c => c.split('@')[0]), all = (SP.characters || []).map(c => c.id); return [...new Set([...on, ...all])]; };
  const changed = () => { const b = curBeat(); if (!b.do || !b.do.length) delete b.do; renderSidebar(); renderInspector(); schedulePreview(); };

  // ---- list inside the inspector
  window.renderActions = (box) => {
    const b = curBeat(); box.innerHTML = '';
    (b.do || []).forEach((raw, i) => {
      const it = entryOf(raw), row = $(`<div class="pk-row">${thumb(it, 44)}<div class="pk-txt"><b>${esc(it ? it.bn : raw.split(':')[0])}</b><input value="${esc(raw)}" spellcheck="false" aria-label="ক্রিয়ার লেখা"></div><button title="আগে আনো">↑</button><button title="পরে নাও">↓</button><button title="মুছে দাও" class="pk-del">✕</button></div>`);
      const [up, dn, del] = row.querySelectorAll('button'), move = (d) => { const j = i + d; if (j < 0 || j >= b.do.length) return; [b.do[i], b.do[j]] = [b.do[j], b.do[i]]; changed(); };
      up.onclick = () => move(-1); dn.onclick = () => move(1); del.onclick = () => { b.do.splice(i, 1); changed(); };
      up.disabled = !i; dn.disabled = i === b.do.length - 1;
      row.querySelector('input').onchange = (e) => { const v = e.target.value.trim(); if (v) b.do[i] = v; else b.do.splice(i, 1); changed(); };
      box.appendChild(row);
    });
    const add = $('<button class="primary" id="btnPick" style="width:100%;margin-top:4px">+ ছবি দেখে ক্রিয়া যোগ করুন</button>'); add.onclick = open; box.appendChild(add);
  };

  // ---- window with the pictures
  let win, group = 0, chosen = null, values = {};
  function open() {
    if (!win) {
      win = $('<div class="modal" id="pickModal" role="dialog" aria-label="ক্রিয়া বাছাই"><div class="modal-card pk-card"><div class="pk-head"><strong>ক্রিয়া বাছাই</strong><input id="pkFind" placeholder="খুঁজুন: হাঁটা, কান্না, hug …"><button id="pkClose">বন্ধ</button></div><div class="pk-body"><nav id="pkTabs"></nav><div id="pkGrid"></div></div><div id="pkForm"></div></div></div>');
      document.body.appendChild(win); win.onclick = (e) => { if (e.target === win) close(); };
      win.querySelector('#pkClose').onclick = close; win.querySelector('#pkFind').oninput = grid;
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    }
    win.classList.add('open'); win.querySelector('#pkFind').value = ''; chosen = null; tabs(); grid(); form(); win.querySelector('#pkFind').focus();
  }
  const close = () => win.classList.remove('open');
  function tabs() {
    const t = win.querySelector('#pkTabs'); t.innerHTML = '';
    META.catalog.forEach((g, i) => { const b = $(`<button class="${i === group ? 'on' : ''}">${esc(g.bn)}</button>`); b.onclick = () => { group = i; win.querySelector('#pkFind').value = ''; tabs(); grid(); }; t.appendChild(b); });
  }
  function grid() {
    const q = win.querySelector('#pkFind').value.trim().toLowerCase(), box = win.querySelector('#pkGrid'), list = q ? items().filter(i => i.bn.toLowerCase().includes(q) || i.id.includes(q)) : META.catalog[group].items;
    box.innerHTML = list.length ? '' : '<div class="status">এই নামে কিছু পাওয়া যায়নি</div>';
    for (const it of list) { const c = $(`<button class="pk-cell${chosen === it ? ' on' : ''}" data-id="${it.id}">${thumb(it, 120)}<span>${esc(it.bn)}</span></button>`); c.onclick = () => { choose(it); grid(); }; c.ondblclick = () => { choose(it); commit(); }; box.appendChild(c); }
  }
  function choose(it) {
    const ids = castIds(), b = curBeat(), who = ids.includes(b.by) ? b.by : ids[0];
    chosen = it; values = { who, other: ids.find(i => i !== who) || '', to: 'center', prop: 'bag', at: '', ...it.def }; form();
  }
  function form() {
    const box = win.querySelector('#pkForm'); if (!chosen) { box.innerHTML = '<div class="status">একটা ছবিতে ক্লিক করুন। ছবির উপর মাউস রাখলে নড়াচড়া দেখা যাবে।</div>'; return; }
    const keys = [...new Set([...chosen.tpl.matchAll(/\{(\w+)\}/g)].map(m => m[1]))], ids = castIds(), opts = (a, v) => a.map(x => `<option value="${esc(x)}" ${x === v ? 'selected' : ''}>${esc(x || '(নিজে ঠিক করুক)')}</option>`).join('');
    box.innerHTML = `${thumb(chosen, 96, true)}<div class="pk-fields">${keys.map(k => { const f = META.fields[k], v = values[k] ?? ''; return `<div><label for="pk_${k}">${esc(f.bn)}</label>` + (f.type === 'char' ? `<select id="pk_${k}">${opts(ids, v)}</select>` : f.type === 'other' ? `<select id="pk_${k}">${opts(ids, v)}</select>` : f.type === 'pick' ? `<select id="pk_${k}">${opts(f.of, v)}</select>` : `<input id="pk_${k}" value="${esc(v)}" ${f.type === 'place' ? 'list="pkPlaces"' : f.type === 'prop' ? 'list="pkProps"' : ''}>`) + '</div>'; }).join('')}</div><div class="pk-do"><code id="pkText"></code><span class="status" id="pkNote"></span><button class="primary" id="pkAdd">যোগ করুন</button></div><datalist id="pkPlaces">${opts(['farleft', 'left', 'center', 'right', 'farright', ...ids], null)}</datalist><datalist id="pkProps">${opts(META.props, null)}</datalist>`;
    const show = () => { const s = fill(chosen.tpl, values), bad = keys.includes('other') && (!values.other || values.other === values.who); const add = missing(); win.querySelector('#pkText').textContent = bad ? 'দুজন আলাদা চরিত্র লাগবে' : s; win.querySelector('#pkNote').textContent = !bad && add.length ? add.join(', ') + ' এই দৃশ্যে যোগ হবে' : ''; win.querySelector('#pkAdd').disabled = bad; };
    for (const k of keys) { const el = box.querySelector('#pk_' + k); el.oninput = el.onchange = () => { values[k] = el.value.trim(); show(); }; }
    win.querySelector('#pkAdd').onclick = commit; show();
  }
  function commit() { if (win.querySelector('#pkAdd').disabled) return; const b = curBeat(), sc = curScene();
    for (const id of missing()) (sc.cast = sc.cast || []).push(id + (chosen.id.startsWith('enter') ? '@off' : ''));      // somebody new in this scene
    (b.do = b.do || []).push(fill(chosen.tpl, values)); close(); changed(); }
  const missing = () => { const on = (curScene().cast || []).map(c => c.split('@')[0]); return ['who', 'other'].filter(k => chosen.tpl.includes('{' + k + '}')).map(k => values[k]).filter((v, i, a) => v && !on.includes(v) && a.indexOf(v) === i); };
})();
