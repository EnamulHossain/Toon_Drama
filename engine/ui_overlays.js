// =====================================================================================
//  UI OVERLAYS — Data-Driven JSON Sticker Engine + Auto-Safe Placement
//
//  Templates (JSON `type`):
//    badge      — status/comparison card with optional dual progress bars & tag
//    meter      — animated A -> B drag/toggle meter with optional error banner
//    stamp      — slamming comic rubber stamp
//    counter    — split calculator/readout + animated dot/icon counter
//    converter  — input -> spinning gear/smoke machine -> output box
//    radar      — route mini-map with moving packet/vehicle + bouncing pill
//    chat_popup — SMS / chat notification bubble
//    card       — header + title + subtitle + optional footer/rays/scanner/train/fullscreen
//    alert_btn  — trembling emergency button
//    avatar_box — cyber/neon skeleton hacker UI box (optional watch & badges)
//    symbol     — floating pop symbol badge (e.g. "?", "!")
//    siren      — pulsing edge siren strobe + beacon
//
//  Pure-vector SVG icons (cross-platform identical, no fragile OS emojis).
//  Auto-safe placement shifts overlays above speech bubbles & character heads and
//  stacks overlapping overlays vertically so nothing collides.
//  100% backwards compatible with named presets (`linux_badge`, `karok_drag`, etc.).
// =====================================================================================
const F = require('./framework');
const { PROPS } = require('./props');
const { g, rect, path, circ, ell, line, text, clamp, sm, eio, back } = F;
const INK = '#2b211b';
const MONO = `'DejaVu Sans Mono','Liberation Mono',monospace`;

function popScale(lt, at = 0, span = 0.28) {
  const t = (lt - at) / span;
  if (t <= 0) return 0;
  return clamp(back(clamp(t, 0, 1)), 0, 1.25);
}

function fadeWin(lt, at = 0, dur = 99) {
  if (lt < at) return 0;
  const fin = sm((lt - at) / 0.16);
  const fout = dur < 90 ? 1 - sm((lt - (at + dur - 0.22)) / 0.22) : 1;
  return clamp(Math.min(fin, fout), 0, 1);
}

/** Pure-vector flat-2D mini icons centered at (0, 0), approx 28x28 */
function iconSvg(name, opts = {}) {
  const col = opts.color ?? '#ffd166';
  const s = opts.scale ?? 1;
  let o = '';
  switch (name) {
    case 'warn':
      o = path('M 0 -13 L 14 11 L -14 11 Z', col, { stroke: INK, sw: 2.6 })
        + line(0, -5, 0, 4, { stroke: INK, sw: 3 })
        + circ(0, 8, 1.8, INK, { stroke: 'none' });
      break;
    case 'check':
      o = rect(-12, -12, 24, 24, opts.bg ?? '#00a896', { rx: 5, sw: 2.2, stroke: INK })
        + path('M -6 0 L -2 5 L 7 -5', 'none', { stroke: '#fff', sw: 3.4 });
      break;
    case 'cross':
      o = path('M -8 -8 L 8 8 M 8 -8 L -8 8', 'none', { stroke: opts.color ?? '#d62828', sw: 4.5 });
      break;
    case 'bell':
      o = path('M -9 7 L 9 7 L 7 -3 C 7 -10 -7 -10 -7 -3 Z', col, { stroke: INK, sw: 2.2 })
        + circ(0, 9, 3, INK, { stroke: 'none' });
      break;
    case 'spark':
      o = path('M 0 -13 L 3 -3 L 13 0 L 3 3 L 0 13 L -3 3 L -13 0 L -3 -3 Z', col, { stroke: INK, sw: 1.8 });
      break;
    case 'pin':
      o = circ(0, -5, 7, opts.color ?? '#e63946', { stroke: INK, sw: 2.2 })
        + path('M -3 1 L 0 13 L 3 1 Z', '#ced4da', { stroke: INK, sw: 1.6 });
      break;
    case 'flame':
      o = path('M 0 -13 C 8 -6 11 1 8 8 C 6 12 -6 12 -8 8 C -11 1 -6 -4 -2 -7 C -2 -4 1 -6 0 -13 Z', '#ff9f1c', { stroke: INK, sw: 2.2 })
        + path('M 0 -4 C 4 0 5 5 0 9 C -5 5 -3 0 0 -4 Z', '#ffd166', { stroke: 'none' });
      break;
    case 'server':
      o = rect(-9, -11, 18, 22, '#f1faee', { rx: 3, sw: 2.2, stroke: INK })
        + line(-5, -5, 5, -5, { stroke: '#1d3557', sw: 2.5 })
        + line(-5, 0, 5, 0, { stroke: '#1d3557', sw: 2.5 })
        + circ(-4, 6, 1.8, '#00a896', { stroke: 'none' })
        + circ(2, 6, 1.8, '#e63946', { stroke: 'none' });
      break;
    case 'skull':
      o = circ(0, -2, 8, '#fff', { stroke: 'none' })
        + rect(-5, 3, 10, 5, '#fff', { rx: 1, sw: 0 })
        + circ(-3, -2, 2, INK, { stroke: 'none' })
        + circ(3, -2, 2, INK, { stroke: 'none' });
      break;
    default: return '';
  }
  return s === 1 ? o : g(o, `scale(${s})`);
}

/** Shared hooded neon skeleton-cursor hacker avatar */
function hackerAvatar(x, y, s = 1, T = 0, opts = {}) {
  const bob = Math.sin(T * 3.8) * 5;
  const col = opts.color ?? '#00f5d4';
  const red = '#ff0054';
  const qPop = opts.question ? (0.85 + 0.18 * Math.sin(T * 9)) : 0;
  const bList = Array.isArray(opts.badges) ? opts.badges : ['SQL', 'DDoS'];
  let o = '';
  o += circ(0, 0, 96, col, { stroke: 'none', op: 0.11 + 0.04 * Math.sin(T * 5) });
  o += path('M -72 86 C -68 20 -58 -68 0 -80 C 58 -68 68 20 72 86 Z', '#0b0f17', { stroke: col, sw: 4.5 });
  o += path('M -46 80 C -44 10 -38 -52 0 -62 C 38 -52 44 10 46 80 Z', '#111827', { stroke: '#223047', sw: 2.5 });
  o += path('M -32 -14 C -34 -42 -18 -54 0 -54 C 18 -54 34 -42 32 -14 C 31 6 20 12 18 28 L -18 28 C -20 12 -31 6 -32 -14 Z', '#e8fff9', { stroke: col, sw: 3.4 });
  const scan = Math.sin(T * 6) * 2.5;
  o += ell(-13, -16, 9, 10, '#0b0f17', { stroke: col, sw: 1.8 }) + ell(13, -16, 9, 10, '#0b0f17', { stroke: col, sw: 1.8 });
  o += circ(-13 + scan, -16, 3.6, red, { stroke: 'none' }) + circ(13 + scan, -16, 3.6, red, { stroke: 'none' });
  o += path('M 0 -4 L -5 6 L 5 6 Z', '#0b0f17', { stroke: 'none' });
  for (let tx = -12; tx <= 12; tx += 6) o += line(tx, 14, tx, 27, { stroke: '#0b0f17', sw: 2.6 });
  o += g(path('M 0 0 L 0 30 L 8 23 L 15 36 L 20 33 L 13 20 L 24 20 Z', col, { stroke: INK, sw: 2.4 }), `translate(46 ${22 + Math.sin(T * 7) * 4}) rotate(-18)`);
  if (opts.showBadges !== false && bList.length) {
    if (bList[0]) o += g(rect(-38, -15, 76, 30, red, { rx: 8, sw: 2.8 }) + text(0, 7, String(bList[0]), { size: 17, fill: '#fff' }), `translate(-74 ${-42 + Math.sin(T * 4) * 5}) rotate(-10)`);
    if (bList[1]) o += g(rect(-44, -15, 88, 30, '#0b0f17', { stroke: col, rx: 8, sw: 2.6 }) + text(0, 7, String(bList[1]), { size: 17, fill: col }), `translate(76 ${-34 + Math.cos(T * 4.4) * 5}) rotate(9)`);
  }
  if (opts.question) {
    o += g(circ(0, 0, 26, '#ffd166', { stroke: INK, sw: 3.4 }) + text(0, 11, '?', { size: 34, fill: red }), `translate(0 -106) scale(${qPop.toFixed(2)})`);
  }
  return g(o, `translate(${x} ${(y + bob).toFixed(1)}) scale(${s})`);
}

/** Intrinsic unscaled [w, h] box per template type for auto-safe collision layout */
function baseSizeOf(t) {
  switch (t.type) {
    case 'badge': return [t.w ?? 570, t.h ?? (t.bars ? 216 : (t.right && t.left ? 220 : 120))];
    case 'meter': return [t.w ?? 690, t.h ?? 270];
    case 'stamp': return [t.w ?? 620, t.h ?? 164];
    case 'counter': return [t.w ?? 720, t.h ?? 340];
    case 'converter': return [t.w ?? 690, t.h ?? 250];
    case 'radar': return [t.w ?? 660, t.h ?? 270];
    case 'chat_popup': return [t.w ?? 472, t.h ?? 130];
    case 'alert_btn': return [t.w ?? 436, t.h ?? 128];
    case 'avatar_box': return t.watch ? [560, 330] : [290, 270];
    case 'symbol': return [104, 104];
    case 'card': return t.fullscreen ? [0, 0] : [t.w ?? 680, t.h ?? 240];
    case 'sticker': return [t.w ?? 400, t.h ?? 280];
    case 'flashback_bubble': return [t.w ?? 520, t.h ?? 360];
    case 'skill_pile': return [t.w ?? 640, t.h ?? 420];
    case 'parachute_money': return [t.w ?? 520, t.h ?? 340];
    case 'air_dinner': return [t.w ?? 660, t.h ?? 390];
    case 'family_hearts': return [0, 0];
    case 'robot_shutdown': return [t.w ?? 620, t.h ?? 420];
    case 'superman_stamp': return [t.w ?? 640, t.h ?? 340];
    case 'biodata_card': return [t.w ?? 560, t.h ?? 360];
    case 'globe_income_pop': return [t.w ?? 640, t.h ?? 220];
    case 'wifi_road_bubble': return [t.w ?? 640, t.h ?? 380];
    case 'bank_offline_pop': return [t.w ?? 620, t.h ?? 290];
    case 'makeup_fuchka_receipt': return [t.w ?? 580, t.h ?? 420];
    case 'extra_income_bribe': return [t.w ?? 540, t.h ?? 300];
    case 'salary_math_split': return [t.w ?? 720, t.h ?? 390];
    case 'lungi_recharge_bubble': return [t.w ?? 680, t.h ?? 400];
    case 'clock_taka_pop': return [t.w ?? 560, t.h ?? 240];
    case 'ear_hold_bubble': return [t.w ?? 460, t.h ?? 330];
    case 'seen_chat_pop': return [t.w ?? 490, t.h ?? 140];
    case 'fb_story_phone': return [t.w ?? 430, t.h ?? 590];
    case 'order_menu_pop': return [t.w ?? 560, t.h ?? 340];
    case 'missed_call_clock': return [t.w ?? 680, t.h ?? 310];
    case 'bill_math_pop': return [t.w ?? 680, t.h ?? 290];
    case 'fare_popup': return [t.w ?? 460, t.h ?? 150];
    case 'koy_ki_pop': return [t.w ?? 460, t.h ?? 140];
    case 'messi_gf_pop': return [t.w ?? 520, t.h ?? 330];
    case 'three_kids_pop': return [t.w ?? 540, t.h ?? 330];
    case 'diamond_glow': return [t.w ?? 360, t.h ?? 220];
    case 'midnight_office_bubble': return [t.w ?? 580, t.h ?? 370];
    case 'dream_bubble_pop': return [t.w ?? 540, t.h ?? 280];
    case 'market_downfall': return [t.w ?? 540, t.h ?? 310];
    case 'burger_700': return [t.w ?? 540, t.h ?? 280];
    case 'rent_vs_increment': return [t.w ?? 640, t.h ?? 310];
    case 'showroom_call': return [t.w ?? 560, t.h ?? 260];
    case 'luxury_suv_iphone': return [t.w ?? 680, t.h ?? 330];
    case 'siren': return [0, 0];
    default: return [0, 0];
  }
}

/**
 * Auto-safe placement solver:
 * Keeps overlays clear of active speech bubbles, visible character heads, viewport edges,
 * bottom subtitle zones, and previously placed overlays.
 */
function placeSafe(rectIn, safeCtx = {}, opts = {}) {
  const { W = 1080, H = 1920, bubbleRects = [], headTops = [], hasSubtitles = false, placed = [] } = safeCtx;
  if (opts.lockPos || rectIn.w <= 0 || rectIn.h <= 0) return { x: rectIn.x, y: rectIn.y, shifted: false };
  const marginX = 24, marginTop = 28;
  const subReserve = hasSubtitles ? (H > W ? 190 : 120) : 36;
  const maxY = H - subReserve - rectIn.h / 2;
  const minY = marginTop + rectIn.h / 2;

  let x = clamp(rectIn.x, marginX + rectIn.w / 2, W - marginX - rectIn.w / 2);
  let y = clamp(rectIn.y, minY, Math.max(minY, maxY));
  let shifted = false;

  const overlapsX = (ax, aw, bx0, bx1) => (ax + aw / 2 > bx0 - 10) && (ax - aw / 2 < bx1 + 10);

  // 1. Avoid all active speech bubbles (move cleanly above them)
  for (const br of bubbleRects) {
    if (!br) continue;
    const [bx0, by0, bx1, by1] = br;
    if (overlapsX(x, rectIn.w, bx0, bx1) && (y + rectIn.h / 2 > by0 - 14) && (y - rectIn.h / 2 < by1 + 14)) {
      const targetY = by0 - 18 - rectIn.h / 2;
      if (targetY >= marginTop + rectIn.h / 2) { y = targetY; shifted = true; }
      else { y = minY; shifted = true; }
    }
  }

  // 2. Avoid covering character heads when a head overlaps horizontally
  for (const ht of headTops) {
    if (!ht) continue;
    const [hx0, hyTop, hx1] = ht;
    if (overlapsX(x, rectIn.w, hx0, hx1) && (y + rectIn.h / 2 > hyTop - 16) && (y - rectIn.h / 2 < hyTop + 140)) {
      const targetY = hyTop - 22 - rectIn.h / 2;
      if (targetY < y) { y = Math.max(minY, targetY); shifted = true; }
    }
  }

  // 3. Avoid overlapping previously placed overlays (stack gently below or above)
  for (const pr of placed) {
    if (overlapsX(x, rectIn.w, pr.x - pr.w / 2, pr.x + pr.w / 2)) {
      const yDist = Math.abs(y - pr.y);
      const minDist = (rectIn.h + pr.h) / 2 + 14;
      if (yDist < minDist) {
        const below = pr.y + minDist;
        const above = pr.y - minDist;
        if (below <= maxY) { y = below; shifted = true; }
        else if (above >= minY) { y = above; shifted = true; }
      }
    }
  }

  y = clamp(y, minY, Math.max(minY, maxY));
  return { x: Math.round(x), y: Math.round(y), shifted };
}

/** Backwards-compatible named presets mapped directly onto JSON templates */
const PRESETS = {
  siren_strobe: { type: 'siren', color: '#e63946', lockPos: true },
  linux_badge: {
    type: 'badge', bg: '#1d232a', border: '#fffdf5', tag: 'IT READY!', tagColor: '#e63946', tilt: -4,
    bars: [
      { label: 'Linux', pct: 0, color: '#e63946', pctColor: '#ff4d6d' },
      { label: 'সমাস', pct: 100, color: '#00f5d4', pctColor: '#00f5d4', labelColor: '#ffd166' },
    ],
  },
  joining_card: {
    type: 'card', header: 'সন্ধি বিচ্ছেদ + ট্রেনের অঙ্ক', headerColor: '#4ea8de',
    title: 'অহরহ  =  অহঃ  +  অহ', bg: '#fef9ef', border: INK,
    ding: 'ডিং!', train: 'IP', h: 270, slideIn: true,
  },
  ip_block_btn: { type: 'alert_btn', text: 'IP BLOCK', icon: 'warn', color: '#e63946', shake: true },
  balance_chat: { type: 'chat_popup', sender: 'কাস্টমার SMS • এখনই', text: 'Balance: -৳৯৯,৯৯৯', textColor: '#d62828', tail: 'left' },
  train_radar: { type: 'radar', from: 'ঢাকা', to: 'চট্টগ্রাম', movingLabel: 'IP PACKET', pill: 'গতি কত?' },
  hacker_watch: { type: 'avatar_box', watch: true, watchLabel: 'টিক-টিক...', question: true, badges: ['SQL', 'DDoS'] },
  hacker_terminal: { type: 'avatar_box', watch: false, question: false, border: '#ff0054' },
  not_a_train: { type: 'stamp', text: 'NOT A TRAIN!', color: '#d62828', angle: -11 },
  somash_merge: {
    type: 'badge', bg: '#0b0f17', border: '#ffd166',
    left: { text: 'Firewall', icon: 'flame', color: '#e63946' },
    right: { text: 'Server', icon: 'server', color: '#4ea8de' },
    result: '= তৎপুরুষ সমাস!', resultIcon: 'spark', resultColor: '#ffd166',
  },
  karok_drag: {
    type: 'meter', title: 'কারক-মিটার টগল',
    from: 'কর্ম কারক', to: 'করণ কারক', chip: 'Request',
    error: 'SYNTAX ERROR!', errorAt: 1.45,
  },
  sadhu_converter: {
    type: 'converter', label: 'সাধু → চলিত কনভার্টার',
    input: 'সাধু ভাষা', outputTop: 'ERROR', output: '404', smoke: true,
  },
  calc_counter: {
    type: 'counter', display: '500×10K', displayFinal: '∞!!',
    rightTitle: 'হ্যাকার কাউন্টার', countTo: 500, countDur: 2.2,
    finalText: 'ব্যাংক খালি!',
  },
  board_slide: {
    type: 'card', header: 'বোর্ড মিটিং স্লাইড', headerColor: '#3c096c', headerTextColor: '#ffd166',
    title: '“কাজটি অসম্পূর্ণ রয়ে গেল”', subtitle: '— সাধু ভাষা: অনুমোদিত',
    subtitleIcon: 'check', tint: '#3c096c', mountPole: true, h: 220,
  },
  phishing_check: {
    type: 'card', bg: '#fffdf5', border: INK, alertBox: 'FREE-BONUS.ZIP',
    alertIcon: 'warn', subtitle: 'কারক যাচাই চলছে...', subtitleIcon: 'check',
    subtitleColor: '#007a6e', scanner: true, h: 216,
  },
  q_pop: { type: 'symbol', text: '?', bg: '#ffd166', color: '#e63946' },
  outro_punchline: {
    type: 'card', fullscreen: true, rays: true, header: 'আজকের শিক্ষা', headerIcon: 'pin',
    headerColor: '#e63946', title: 'IT Seat-এ কারক,', title2: 'Server-এ SQL!',
    footer: 'সমাস ≠ সাইবার সিকিউরিটি', bg: '#fef9ef', border: INK, lockPos: true,
  },
};

function resolveSpec(raw) {
  const item = typeof raw === 'string' ? { id: raw } : (raw || {});
  const preset = item.id && PRESETS[item.id] ? PRESETS[item.id] : null;
  if (preset) return { ...preset, ...item, type: item.type ?? preset.type };
  return item;
}

/** Render one resolved template spec in screen space (W x H) */
function renderTemplate(t, W, H, lt, T, dur, safeCtx) {
  const at = t.at ?? 0;
  const itemDur = t.dur ?? Math.max(0.4, dur - at);
  if (lt < at || lt > at + itemDur + 0.05) return { svg: '', box: null };
  const u = lt - at;
  const V = H > W;
  const op = fadeWin(lt, at, itemDur);
  const ps = popScale(lt, at, 0.28);
  const sc = (t.scale ?? 1) * (V ? 1.0 : 0.90);
  const [bw, bh] = baseSizeOf(t);
  const rawX = t.x ?? (t.type === 'chat_popup' ? (V ? W * 0.63 : W * 0.72) : t.type === 'avatar_box' && !t.watch ? (V ? W * 0.80 : W * 0.84) : W / 2);
  const rawY = t.y ?? (V ? H * 0.22 : H * 0.23);
  const safe = placeSafe({ x: rawX, y: rawY, w: bw * sc, h: bh * sc }, safeCtx, { lockPos: !!t.lockPos });
  const x = safe.x, y = safe.y;
  const box = bw > 0 && bh > 0 ? { x, y, w: bw * sc, h: bh * sc } : null;

  let svg = '';
  switch (t.type) {
    case 'siren': {
      const col = t.color ?? '#e63946';
      const pulse = 0.5 + 0.5 * Math.sin(T * 11);
      const a = (0.12 + 0.24 * pulse) * op;
      svg = `<rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="${col}" stroke-width="${V ? 42 : 34}" opacity="${a.toFixed(3)}"/>`
        + `<rect x="0" y="0" width="${W}" height="${H * 0.22}" fill="${col}" opacity="${(a * 0.45).toFixed(3)}" style="mix-blend-mode:screen"/>`
        + g(
          path('M -32 22 L -22 -16 C -18 -34 18 -34 22 -16 L 32 22 Z', pulse > 0.5 ? '#ff2a3c' : '#9c1420', { sw: 4, stroke: INK })
          + rect(-40, 20, 80, 16, '#2b2f3a', { rx: 5, sw: 3.5, stroke: INK })
          + (pulse > 0.45 ? circ(0, -4, 48, '#ff2a3c', { stroke: 'none', op: 0.35 * pulse }) : '')
          + path('M -8 -18 L -4 -2', 'none', { stroke: '#fff', sw: 4, op: 0.7 }),
          `translate(${W - (V ? 110 : 120)} ${V ? 140 : 110}) scale(${V ? 1.15 : 1.0})`
        );
      return { svg, box: null };
    }

    case 'badge': {
      const bg = t.bg ?? '#1d232a', border = t.border ?? '#fffdf5';
      const tilt = (t.tilt ?? 0) + (t.tilt ? Math.sin(T * 4) * 1.2 : 0);
      let o = '';
      if (Array.isArray(t.bars) && t.bars.length) {
        const H0 = 76 + t.bars.length * 70, hw = bw / 2, hh = H0 / 2;
        o += rect(-hw, -hh, bw, H0, border, { rx: 28, sw: 6, stroke: INK });
        o += rect(-hw + 14, -hh + 14, bw - 28, H0 - 28, bg, { rx: 20, sw: 0 });
        t.bars.forEach((b, i) => {
          const by = -hh + 68 + i * 74;
          const pct = clamp(Number(b.pct ?? 0), 0, 100);
          const fw = Math.max(12, Math.round(242 * (pct / 100) * eio(clamp(u / 0.55, 0, 1))));
          o += text(-240, by + 6, String(b.label ?? ''), { size: 34, fill: b.labelColor ?? '#f1faee', anchor: 'start' });
          o += rect(-90, by - 18, 250, 32, '#3a424d', { rx: 14, sw: 3, stroke: '#111' });
          o += rect(-86, by - 14, pct === 0 ? 14 : fw, 24, b.color ?? '#00f5d4', { rx: 10, sw: 0 });
          o += text(176, by + 6, `${pct}%`, { size: 34, fill: b.pctColor ?? b.color ?? '#00f5d4', anchor: 'start' });
        });
        if (t.tag) {
          o += g(rect(-58, -18, 116, 36, t.tagColor ?? '#e63946', { rx: 12, sw: 3.5, stroke: INK }) + text(0, 8, String(t.tag), { size: 20, fill: '#fff' }), `translate(${hw - 88} ${-hh}) rotate(11)`);
        }
      } else if (t.left && t.right) {
        const slideIn = Math.max(0, 1 - eio(clamp(u / 0.45, 0, 1))) * 90;
        o += rect(-340, -110, 680, 220, bg, { rx: 28, sw: 6, stroke: border });
        o += g(rect(-98, -52, 196, 64, t.left.color ?? '#e63946', { rx: 14, sw: 4, stroke: '#fff' })
          + (t.left.icon ? g(iconSvg(t.left.icon), 'translate(-66 -20) scale(0.85)') : '')
          + text(t.left.icon ? 12 : 0, -10, String(t.left.text ?? ''), { size: 27, fill: '#fff' }),
          `translate(${(-155 - slideIn).toFixed(1)} -18)`);
        o += text(0, -24, t.op ?? '+', { size: 46, fill: border });
        o += g(rect(-98, -52, 196, 64, t.right.color ?? '#4ea8de', { rx: 14, sw: 4, stroke: '#fff' })
          + (t.right.icon ? g(iconSvg(t.right.icon), 'translate(-66 -20) scale(0.85)') : '')
          + text(t.right.icon ? 12 : 0, -10, String(t.right.text ?? ''), { size: 27, fill: '#fff' }),
          `translate(${(155 + slideIn).toFixed(1)} -18)`);
        if (t.result) {
          o += g(rect(-218, 20, 436, 66, t.resultColor ?? '#ffd166', { rx: 33, sw: 4.5, stroke: INK })
            + text(t.resultIcon ? -14 : 0, 64, String(t.result), { size: 35, fill: INK })
            + (t.resultIcon ? g(iconSvg(t.resultIcon), 'translate(174 52) scale(0.85)') : ''),
            `scale(${popScale(lt, at + 0.35, 0.25).toFixed(2)})`);
        }
      } else {
        const hw = bw / 2, hh = bh / 2;
        o += rect(-hw, -hh, bw, bh, bg, { rx: 24, sw: 6, stroke: border });
        o += text(0, 12, String(t.text ?? t.title ?? ''), { size: 36, fill: t.textColor ?? '#fff' });
        if (t.tag) {
          o += g(rect(-68, -18, 136, 36, t.tagColor ?? '#e63946', { rx: 12, sw: 3.5, stroke: INK }) + text(0, 8, String(t.tag), { size: 20, fill: '#fff' }), `translate(${hw - 94} ${-hh}) rotate(9)`);
        }
      }
      svg = g(o, `translate(${x} ${y}) rotate(${tilt.toFixed(1)}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'meter': {
      const tDrag = clamp((u - 0.55) / 0.85, 0, 1);
      const errAt = t.errorAt ?? 1.45;
      const showErr = !!t.error && u > errAt;
      const pillX = -155 + 310 * eio(tDrag);
      let o = rect(-345, -135, 690, 270, t.bg ?? '#fef9ef', { rx: 28, sw: 6, stroke: t.border ?? INK });
      o += text(0, -86, String(t.title ?? 'মিটার'), { size: 32, fill: t.titleColor ?? '#1d3557' });
      o += rect(-295, -46, 235, 86, '#ffe5e8', { rx: 18, sw: 4, stroke: t.errColor ?? '#e63946', dash: '10 6' });
      o += text(-198, 8, String(t.from ?? 'A'), { size: 28, fill: '#d62828' }) + g(iconSvg('cross'), 'translate(-88 -2) scale(0.75)');
      o += rect(60, -46, 235, 86, '#e0fff9', { rx: 18, sw: 4, stroke: t.okColor ?? '#00a896' });
      o += text(158, 8, String(t.to ?? 'B'), { size: 28, fill: '#007a6e' }) + g(iconSvg('check'), 'translate(268 -2) scale(0.85)');
      o += g(rect(-92, -24, 184, 48, '#ffd166', { rx: 24, sw: 4, stroke: INK })
        + text(0, 9, String(t.chip ?? 'DATA'), { size: 25, fill: INK })
        + path('M 48 16 L 48 48 L 57 40 L 65 54 L 71 50 L 63 36 L 76 36 Z', '#fff', { stroke: INK, sw: 2.5 }),
        `translate(${pillX.toFixed(1)} ${(-4 + Math.sin(tDrag * Math.PI) * -28).toFixed(1)})`);
      if (showErr) {
        const flash = Math.sin(T * 18) > 0;
        o += g(rect(-235, 48, 470, 68, flash ? '#ff0054' : '#c1121f', { rx: 16, sw: 5, stroke: INK })
          + g(iconSvg('warn'), 'translate(-186 82) scale(0.82)')
          + text(16, 94, String(t.error), { size: 34, fill: '#fff' }),
          `scale(${popScale(lt, at + errAt, 0.22).toFixed(2)})`);
      } else {
        o += text(0, 90, String(t.loadingText ?? 'ড্র্যাগ হচ্ছে...'), { size: 26, fill: '#6c757d' });
      }
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'stamp': {
      const col = t.color ?? '#d62828', ang = t.angle ?? -11;
      const slam = clamp(u / 0.14, 0, 1);
      const s = 2.6 - 1.6 * eio(slam);
      const txtStr = String(t.text ?? 'STAMP!');
      const fz = t.fontSize ?? (txtStr.length > 12 ? 48 : 66);
      let o = rect(-310, -82, 620, 164, t.bg ?? 'rgba(214,40,40,0.14)', { rx: 18, sw: 11, stroke: col, dash: '26 10' });
      o += rect(-288, -62, 576, 124, 'none', { rx: 12, sw: 5, stroke: col });
      o += text(0, Math.round(fz * 0.34), txtStr, { size: fz, fill: col });
      svg = g(o, `translate(${x} ${y}) rotate(${ang}) scale(${(s * sc).toFixed(3)})`, { op: Math.min(op, slam * 1.4) });
      break;
    }

    case 'counter': {
      const maxVal = Number(t.countTo ?? 500), durC = Number(t.countDur ?? 2.2);
      const count = Math.round(clamp(u / durC, 0, 1) * maxVal);
      const done = u > durC + 0.1;
      let o = rect(-360, -170, 720, 340, t.bg ?? '#0b0f17', { rx: 28, sw: 6, stroke: t.border ?? '#ffd166' });
      o += line(0, -155, 0, 155, { stroke: '#3a424d', sw: 4 });
      // Left calculator/metric box
      o += rect(-320, -135, 275, 270, '#2b3440', { rx: 20, sw: 4.5, stroke: INK });
      o += rect(-298, -112, 231, 66, '#b7e4c7', { rx: 10, sw: 3.5, stroke: INK });
      const disp = done ? (t.displayFinal ?? 'MAX!!') : (t.display ?? String(count));
      o += `<text x="-82" y="-66" text-anchor="end" font-family="${MONO}" font-size="34" font-weight="bold" fill="${INK}">${disp}</text>`;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        o += rect(-296 + c * 78, -28 + r * 52, 66, 40, (r === 2 && c === 2) ? '#e63946' : '#4a5568', { rx: 8, sw: 2.5, stroke: INK });
        const lbl = ['7', '8', '9', '4', '5', '6', '1', '2', '='][r * 3 + c];
        o += text(-263 + c * 78, 1 + r * 52, lbl, { size: 22, fill: '#fff' });
      }
      // Right icon grid + total pill
      o += text(180, -112, String(t.rightTitle ?? 'কাউন্টার'), { size: 28, fill: '#00f5d4' });
      const dots = Math.min(40, Math.floor((count / Math.max(1, maxVal)) * 40));
      const dotCol = t.dotColor ?? '#ff0054';
      for (let i = 0; i < 40; i++) {
        const dx = 48 + (i % 8) * 38, dy = -72 + Math.floor(i / 8) * 34;
        const on = i < dots;
        o += circ(dx, dy, 12, on ? dotCol : '#1d2733', { stroke: on ? '#fff' : '#2e3c4f', sw: 1.8 });
        if (on) o += g(iconSvg('skull'), `translate(${dx} ${dy}) scale(0.62)`);
      }
      o += rect(40, 96, 280, 52, done ? '#e63946' : '#1d3557', { rx: 14, sw: 3.5, stroke: '#fff' });
      o += text(180, 132, done ? String(t.finalText ?? 'DONE!') : `${count} / ${maxVal}`, { size: 28, fill: done ? '#ffd166' : '#fff' });
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'converter': {
      const gearRot = (T * 95) % 360;
      let o = rect(-345, -125, 690, 250, t.bg ?? '#1d232a', { rx: 28, sw: 6, stroke: t.border ?? '#00f5d4' });
      o += rect(-308, -32, 182, 74, t.inputColor ?? '#4ea8de', { rx: 14, sw: 4, stroke: '#fff' }) + text(-217, 15, String(t.input ?? 'IN'), { size: 27, fill: '#fff' });
      o += rect(-95, -62, 190, 128, '#3a424d', { rx: 18, sw: 4.5, stroke: INK });
      o += g(circ(0, 0, 32, '#ffd166', { stroke: INK, sw: 4 }) + circ(0, 0, 12, '#3a424d', { stroke: INK, sw: 3 }), `translate(0 2) rotate(${gearRot.toFixed(1)})`);
      if (t.smoke !== false) {
        for (let i = 0; i < 4; i++) {
          const st = ((T * 1.4 + i * 0.25) % 1);
          o += circ(-24 + Math.sin(st * 6 + i) * 28, -68 - st * 62, 14 + st * 18, '#e5e5e5', { stroke: 'none', op: (1 - st) * 0.72 });
        }
      }
      o += path('M -126 5 L -98 5 M 98 5 L 128 5', 'none', { stroke: '#ffd166', sw: 6 });
      o += rect(126, -38, 184, 86, t.outputColor ?? '#ff0054', { rx: 16, sw: 4, stroke: '#fff' })
        + (t.outputTop ? text(218, -2, String(t.outputTop), { size: 25, fill: '#ffd166' }) : '')
        + text(218, t.outputTop ? 34 : 16, String(t.output ?? 'OUT'), { size: 36, fill: '#fff' });
      if (t.label) o += text(0, 96, String(t.label), { size: 26, fill: t.border ?? '#00f5d4' });
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'radar': {
      const p = (u * (t.speed ?? 0.55)) % 1;
      const rx = -210 + p * 420, ry = 20 - Math.sin(p * Math.PI) * 54;
      const accent = t.accent ?? '#00f5d4';
      let o = rect(-330, -135, 660, 270, t.bg ?? '#0b0f17', { rx: 28, sw: 6, stroke: accent });
      for (let gx = -260; gx <= 260; gx += 65) o += line(gx, -110, gx, 110, { stroke: '#1b3a4b', sw: 1.5 });
      for (let gy = -90; gy <= 90; gy += 45) o += line(-300, gy, 300, gy, { stroke: '#1b3a4b', sw: 1.5 });
      o += path('M -210 20 Q 0 -86 210 20', 'none', { stroke: t.routeColor ?? '#ffd166', sw: 6, dash: '14 10' });
      o += circ(-210, 20, 14, accent, { stroke: '#fff', sw: 3 }) + text(-210, 62, String(t.from ?? 'A'), { size: 29, fill: accent });
      o += circ(210, 20, 14, '#ff0054', { stroke: '#fff', sw: 3 }) + text(210, 62, String(t.to ?? 'B'), { size: 29, fill: '#ff758f' });
      o += g(rect(-50, -22, 100, 40, t.vehicleColor ?? '#e63946', { rx: 8, sw: 3.5, stroke: '#fff' })
        + text(0, 6, String(t.movingLabel ?? 'PACKET'), { size: 15, fill: '#fff' })
        + circ(-28, 22, 7, '#ffd166', { stroke: INK, sw: 2 }) + circ(28, 22, 7, '#ffd166', { stroke: INK, sw: 2 }),
        `translate(${rx.toFixed(1)} ${ry.toFixed(1)}) rotate(${((0.5 - p) * -28).toFixed(1)})`);
      if (t.pill) {
        const bY = -98 + Math.sin(T * 12) * 8;
        o += g(rect(-95, -24, 190, 48, '#ffd166', { rx: 24, sw: 4, stroke: INK }) + text(0, 11, String(t.pill), { size: 30, fill: INK }), `translate(0 ${bY.toFixed(1)})`);
      }
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'chat_popup': {
      const tailLeft = (t.tail ?? 'left') === 'left';
      const tailPath = tailLeft
        ? 'M -210 -56 L 210 -56 Q 236 -56 236 -30 L 236 30 Q 236 56 210 56 L -120 56 L -156 88 L -148 56 L -210 56 Q -236 56 -236 30 L -236 -30 Q -236 -56 -210 -56 Z'
        : 'M -210 -56 L 210 -56 Q 236 -56 236 -30 L 236 30 Q 236 56 210 56 L 148 56 L 156 88 L 120 56 L -210 56 Q -236 56 -236 30 L -236 -30 Q -236 -56 -210 -56 Z';
      let o = path(tailPath, t.bg ?? '#fff', { sw: 5, stroke: t.border ?? INK });
      if (t.sender) o += text(-205, -14, String(t.sender), { size: 22, fill: '#6c757d', anchor: 'start' });
      o += text(0, t.sender ? 32 : 12, String(t.text ?? ''), { size: 34, fill: t.textColor ?? '#d62828' });
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'alert_btn': {
      const jx = t.shake !== false ? Math.sin(T * 46) * 5 : 0;
      const jy = t.shake !== false ? Math.cos(T * 52) * 3 : 0;
      const blink = Math.sin(T * 12) > 0;
      let o = rect(-218, -64, 436, 128, '#1d232a', { rx: 30, sw: 0, op: 0.35 });
      o += g(rect(-210, -58, 420, 116, blink ? (t.color ?? '#e63946') : '#c1121f', { rx: 26, sw: 6, stroke: INK })
        + rect(-194, -42, 388, 32, '#ff758f', { rx: 14, sw: 0, op: 0.38 })
        + (t.icon ? g(iconSvg(t.icon), 'translate(-150 2) scale(1.25)') : '')
        + text(t.icon ? 22 : 0, 16, String(t.text ?? 'ALERT'), { size: 48, fill: '#fff' }),
        `translate(${jx.toFixed(1)} ${(jy - 8).toFixed(1)})`);
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'avatar_box': {
      const border = t.border ?? '#00f5d4';
      if (t.watch) {
        const handAng = (T * 240) % 360;
        let o = rect(-280, -165, 560, 330, t.bg ?? '#0b0f17', { rx: 30, sw: 6, stroke: border });
        o += hackerAvatar(-90, 20, 1.18, T, { question: t.question !== false, badges: t.badges });
        o += g(circ(0, 0, 74, '#1d232a', { stroke: '#ffd166', sw: 6 })
          + circ(0, 0, 58, '#fffdf5', { stroke: INK, sw: 3 })
          + g(line(0, 0, 0, -42, { stroke: '#e63946', sw: 5 }), `rotate(${handAng.toFixed(1)})`)
          + g(line(0, 0, 28, 0, { stroke: INK, sw: 6 }), `rotate(${(handAng * 0.15).toFixed(1)})`)
          + circ(0, 0, 7, INK, { stroke: 'none' })
          + text(0, 108, String(t.watchLabel ?? 'টিক-টিক...'), { size: 28, fill: '#ffd166' }),
          `translate(145 -8) scale(${(0.95 + 0.06 * Math.sin(T * 10)).toFixed(2)})`);
        svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      } else {
        let o = rect(-145, -135, 290, 270, t.bg ?? '#0b0f17', { rx: 22, sw: 5, stroke: border });
        o += rect(-145, -135, 290, 34, '#1d232a', { rx: 18, sw: 0 });
        o += circ(-118, -118, 7, '#ff0054', { stroke: 'none' }) + circ(-96, -118, 7, '#ffd166', { stroke: 'none' }) + circ(-74, -118, 7, '#00f5d4', { stroke: 'none' });
        o += hackerAvatar(0, 18, 0.86, T, { question: !!t.question, showBadges: false });
        svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      }
      break;
    }

    case 'symbol': {
      const bob = Math.sin(T * 8) * 8;
      svg = g(circ(0, 0, 52, t.bg ?? '#ffd166', { stroke: INK, sw: 6 })
        + text(0, 20, String(t.text ?? '?'), { size: 68, fill: t.color ?? '#e63946' }),
        `translate(${x} ${(y + bob).toFixed(1)}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'card': {
      if (t.fullscreen) {
        const fadeOut = u > itemDur - 0.35 ? 1 - sm((u - (itemDur - 0.35)) / 0.35) : 1;
        let o = `<rect x="0" y="0" width="${W}" height="${H}" fill="${t.backdrop ?? '#0b0f17'}" opacity="${clamp(sm(u / 0.25), 0, 1).toFixed(3)}"/>`;
        if (t.rays) {
          for (let i = 0; i < 12; i++) {
            const a = i * 30 + T * 8;
            o += g(path('M 0 0 L -36 -1100 L 36 -1100 Z', '#1d3557', { stroke: 'none', op: 0.22 }), `translate(${W / 2} ${H / 2}) rotate(${a.toFixed(1)})`);
          }
        }
        const card = rect(-440, -250, 880, 500, t.bg ?? '#fef9ef', { rx: 38, sw: 9, stroke: t.border ?? INK })
          + rect(-440, -250, 880, 82, t.headerColor ?? '#e63946', { rx: 30, sw: 0 }) + rect(-440, -198, 880, 30, t.headerColor ?? '#e63946', { sw: 0 })
          + (t.headerIcon ? g(iconSvg(t.headerIcon, { color: '#ffd166' }), 'translate(-155 -208) scale(1.2)') : '')
          + text(t.headerIcon ? 18 : 0, -196, String(t.header ?? ''), { size: 42, fill: '#fff' })
          + text(0, t.title2 ? -52 : 0, String(t.title ?? ''), { size: 64, fill: t.titleColor ?? '#1d3557' })
          + (t.title2 ? text(0, 44, String(t.title2), { size: 68, fill: t.title2Color ?? '#e63946' }) : '')
          + (t.footer ? g(rect(-195, 108, 390, 68, '#0b0f17', { rx: 34, sw: 5, stroke: '#00f5d4' }) + text(0, 154, String(t.footer), { size: 30, fill: '#00f5d4' })) : '');
        svg = o + g(card, `translate(${W / 2} ${H / 2}) scale(${(ps * (V ? 1.02 : 1.08)).toFixed(3)})`, { op: fadeOut });
        return { svg, box: null };
      }
      const slide = t.slideIn ? (1 - eio(clamp(u / 0.35, 0, 1))) * -140 : 0;
      const hw = bw / 2, hh = bh / 2;
      let o = '';
      if (t.tint) o += `<rect x="${-W}" y="${-H}" width="${W * 3}" height="${H * 3}" fill="${t.tint}" opacity="${(0.16 * op).toFixed(3)}" pointer-events="none"/>`;
      if (t.mountPole) o += line(0, -hh - 35, 0, -hh, { stroke: '#6c757d', sw: 8 });
      o += rect(-hw, -hh, bw, bh, t.bg ?? '#fef9ef', { rx: 24, sw: 6, stroke: t.border ?? INK });
      if (t.header) {
        o += rect(-hw, -hh, bw, 60, t.headerColor ?? '#4ea8de', { rx: 20, sw: 0 }) + rect(-hw, -hh + 34, bw, 26, t.headerColor ?? '#4ea8de', { sw: 0 });
        o += text(0, -hh + 42, String(t.header), { size: 32, fill: t.headerTextColor ?? '#fff' });
      }
      if (t.alertBox) {
        o += rect(-hw + 32, -hh + 34, bw - 64, 76, '#ffccd5', { rx: 16, sw: 4, stroke: '#d62828' });
        if (t.alertIcon) o += g(iconSvg(t.alertIcon), `translate(${-hw + 115} ${-hh + 72}) scale(1.0)`);
        o += text(t.alertIcon ? 18 : 0, -hh + 84, String(t.alertBox), { size: 38, fill: '#c1121f' });
      }
      if (t.title) {
        o += text(0, t.header ? 12 : -10, String(t.title), { size: t.titleSize ?? 42, fill: t.titleColor ?? INK });
      }
      if (t.subtitle) {
        const sy = t.alertBox ? hh - 48 : hh - 38;
        o += text(t.subtitleIcon ? -18 : 0, sy, String(t.subtitle), { size: t.alertBox ? 32 : 26, fill: t.subtitleColor ?? '#6c757d' });
        if (t.subtitleIcon) o += g(iconSvg(t.subtitleIcon), `translate(${t.alertBox ? 166 : 148} ${sy - 10}) scale(0.95)`);
      }
      if (t.ding) {
        o += g(rect(-64, -22, 128, 44, '#ffd166', { rx: 22, sw: 4, stroke: INK })
          + g(iconSvg('bell'), 'translate(-40 0) scale(0.75)')
          + text(12, 10, String(t.ding), { size: 25, fill: INK }),
          `translate(${hw - 102} ${-hh + 16}) rotate(12) scale(${(0.9 + 0.12 * Math.sin(T * 10)).toFixed(2)})`);
      }
      if (t.train) {
        const trX = (-hw + 80) + ((u * 230) % (bw - 160));
        o += line(-hw + 50, hh - 38, hw - 50, hh - 38, { stroke: '#6c757d', sw: 6 });
        o += g(rect(-58, -36, 116, 36, '#e63946', { rx: 8, sw: 3.5, stroke: INK })
          + rect(-42, -28, 22, 16, '#caf0f8', { rx: 3, sw: 2, stroke: INK })
          + rect(-10, -28, 22, 16, '#caf0f8', { rx: 3, sw: 2, stroke: INK })
          + rect(22, -28, 22, 16, '#caf0f8', { rx: 3, sw: 2, stroke: INK })
          + rect(42, -52, 12, 18, '#2b211b', { rx: 2, sw: 0 })
          + circ(48, -62, 7, '#ddd', { stroke: 'none', op: 0.75 })
          + circ(-34, 4, 11, '#1d232a', { sw: 2.5, stroke: '#fff' })
          + circ(34, 4, 11, '#1d232a', { sw: 2.5, stroke: '#fff' })
          + text(-4, -12, String(t.train), { size: 14, fill: '#fff' }),
          `translate(${trX.toFixed(1)} ${hh - 44})`);
      }
      if (t.scanner) {
        const scanX = -130 + Math.sin(T * 3.8) * 115;
        o += g(line(28, 28, 52, 52, { stroke: '#7f4f24', sw: 11 })
          + circ(0, 0, 38, 'rgba(0,245,212,0.28)', { stroke: INK, sw: 7 })
          + path('M -18 -14 Q -9 -24 6 -22', 'none', { stroke: '#fff', sw: 4, op: 0.8 }),
          `translate(${scanX.toFixed(1)} ${-hh + 72})`);
      }
      svg = g(o, `translate(${(x + slide).toFixed(1)} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'sticker': {
      const hw = bw / 2, hh = bh / 2;
      const tilt = (t.tilt ?? 0) + Math.sin(T * 3.2) * 1.4;
      const pFn = PROPS[t.prop];
      let o = rect(-hw + 8, -hh + 10, bw, bh, 'rgba(43,33,27,0.22)', { rx: 28, stroke: 'none' });
      o += rect(-hw, -hh, bw, bh, t.bg ?? '#fbf6ea', { rx: 28, sw: 6, stroke: t.border ?? INK });
      if (pFn) o += g(pFn({ t: u, value: t.value, color: t.color }), `scale(${t.propScale ?? 2.0})`);
      svg = g(o, `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${tilt.toFixed(2)}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'flashback_bubble': {
      // Thought bubble: little school-uniform Siam wearing oversized blazer & tie with briefcase
      const hw = bw / 2, hh = bh / 2;
      const step = Math.sin(T * 11) * 10;
      let o = circ(-hw + 52, hh + 38, 13, '#fffdf5', { sw: 4, stroke: INK })
        + circ(-hw + 82, hh + 16, 20, '#fffdf5', { sw: 4.5, stroke: INK });
      o += rect(-hw, -hh, bw, bh, '#fffdf5', { rx: 48, sw: 6, stroke: INK });
      o += rect(-hw + 20, -hh + 16, bw - 40, 44, '#4ea8de', { rx: 20, sw: 3, stroke: INK })
        + text(0, -hh + 47, String(t.title ?? 'SSC-র আগেই অফিস?!'), { size: 26, fill: '#fff' });
      // Mini office building silhouette on right
      o += rect(86, -42, 92, 128, '#cbd5e1', { sw: 3, rx: 4 }) + rect(102, -24, 24, 22, '#4ea8de', { sw: 2 }) + rect(138, -24, 24, 22, '#4ea8de', { sw: 2 })
        + rect(102, 10, 24, 22, '#4ea8de', { sw: 2 }) + rect(138, 10, 24, 22, '#4ea8de', { sw: 2 })
        + rect(116, 52, 34, 34, '#1d3557', { sw: 2 });
      // Little school-uniform Siam in oversized suit coat + crooked tie + briefcase walking right
      const walkX = -110 + ((u * 55) % 130);
      o += g(
        path(`M -10 42 L ${-18 + step} 82 M 10 42 L ${18 - step} 82`, 'none', { stroke: '#1d232a', sw: 8 })
        + rect(-26, -6, 52, 54, '#1d3557', { rx: 10, sw: 3.5 }) // oversized blazer
        + path('M -8 -6 L 8 -6 L 0 18 Z', '#f1faee', { sw: 2 }) // white school shirt collar
        + path('M -4 4 L 4 4 L 7 34 L 0 42 L -7 34 Z', '#e63946', { sw: 2 }) // big red tie
        + circ(0, -32, 22, '#f0c38e', { sw: 3.2 }) // kid head
        + path('M -22 -36 Q 0 -62 22 -36 Q 10 -46 -22 -36 Z', '#1d232a', { sw: 2 }) // hair
        + circ(-8, -32, 3, INK, { stroke: 'none' }) + circ(8, -32, 3, INK, { stroke: 'none' })
        + rect(22, 26, 36, 26, '#7f4f24', { rx: 4, sw: 2.8 }) + path('M 33 26 L 33 19 L 47 19 L 47 26', 'none', { stroke: INK, sw: 2.5 }),
        `translate(${walkX.toFixed(1)} 10)`
      );
      o += text(-20, hh - 22, String(t.sub ?? 'বয়স: ১৬  •  অভিজ্ঞতা: ৫ বছর!'), { size: 22, fill: '#d62828' });
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'skill_pile': {
      // Sequential heavy skill icons piling up + office printer slamming down on top!
      const items = [
        { tag: 'Ps', label: 'Photoshop', col: '#001e36', fg: '#31a8ff', at: 0.1 },
        { tag: 'Pr', label: 'Premiere Pro', col: '#1b0030', fg: '#ea77ff', at: 1.3 },
        { tag: '</>', label: 'React / Web', col: '#0b192c', fg: '#00f5d4', at: 2.5 },
        { tag: 'AD', label: 'Marketing', col: '#e63946', fg: '#ffd166', at: 3.7 },
        { tag: 'FIX', label: 'Printer Repair', col: '#4a5568', fg: '#ffffff', at: 4.9 },
      ];
      let o = '';
      const baseY = 128;
      items.forEach((it, idx) => {
        if (u < it.at) return;
        const p = clamp((u - it.at) / 0.24, 0, 1);
        const dropY = (baseY - idx * 54) - (1 - eio(p)) * 180;
        const tilt = (idx % 2 ? -1 : 1) * (2.5 + idx * 0.6);
        o += g(
          rect(-145, -24, 290, 48, it.col, { rx: 12, sw: 4, stroke: INK })
          + rect(-134, -17, 56, 34, it.fg, { rx: 7, sw: 2, stroke: INK })
          + text(-106, 8, it.tag, { size: 20, fill: '#0e0b08' })
          + text(32, 9, it.label, { size: 24, fill: '#ffffff' }),
          `translate(0 ${dropY.toFixed(1)}) rotate(${tilt.toFixed(1)})`
        );
      });
      // Heavy Smoking Printer slams onto the top of the stack at t=5.3s
      const pAt = t.printerAt ?? 5.3;
      if (u >= pAt) {
        const pp = clamp((u - pAt) / 0.25, 0, 1);
        const py = (baseY - items.length * 54 - 16) - (1 - eio(pp)) * 220;
        const shk = pp >= 1 && (u - pAt) < 0.7 ? Math.sin(T * 45) * 6 : 0;
        o += g(
          rect(-110, -40, 220, 74, '#adb5bd', { rx: 10, sw: 5, stroke: INK })
          + rect(-78, -62, 156, 26, '#ced4da', { rx: 5, sw: 3.5, stroke: INK })
          + rect(-60, -24, 120, 22, '#1d232a', { rx: 4, sw: 2 })
          + text(0, -7, 'PAPER JAM!', { size: 15, fill: '#ff4d6d' })
          + circ(82, 14, 7, Math.sin(T * 12) > 0 ? '#e63946' : '#7a1c24', { stroke: 'none' }),
          `translate(${shk.toFixed(1)} ${py.toFixed(1)}) rotate(-3)`
        );
      }
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'parachute_money': {
      // Big ৳১২,০০০ banner + tiny ৳৫০০ note floating down on a parachute
      const sway = Math.sin(T * 3.2) * 18;
      const drop = clamp(u / 3.5, 0, 1) * 70 - 30;
      let o = rect(-220, -155, 440, 92, '#1d3557', { rx: 22, sw: 6, stroke: '#ffd166' })
        + text(0, -96, String(t.title ?? 'শুরুতে: ৳১২,০০০'), { size: 42, fill: '#ffd166' });
      // Parachute + ৳৫০০ note
      o += g(
        path('M -56 -20 C -56 -78 56 -78 56 -20 Z', '#e63946', { sw: 4, stroke: INK })
        + path('M -24 -20 C -24 -70 24 -70 24 -20 Z', '#fffdf5', { sw: 3, stroke: INK })
        + line(-48, -20, -14, 28, { stroke: INK, sw: 2.5 })
        + line(48, -20, 14, 28, { stroke: INK, sw: 2.5 })
        + line(0, -20, 0, 28, { stroke: INK, sw: 2.2 })
        + rect(-54, 28, 108, 48, '#2a9d8f', { rx: 8, sw: 4, stroke: INK })
        + text(0, 61, String(t.bonus ?? '+৳৫০০'), { size: 28, fill: '#ffd166' }),
        `translate(${sway.toFixed(1)} ${(45 + drop).toFixed(1)}) rotate(${(sway * 0.4).toFixed(1)})`
      );
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'air_dinner': {
      // Salary calculator breakdown + empty plate with spoon scooping invisible air
      const hw = bw / 2, hh = bh / 2;
      const scoop = Math.sin(T * 5.2) * 18;
      let o = rect(-hw, -hh, bw, bh, '#1d232a', { rx: 28, sw: 6, stroke: '#ffd166' })
        + rect(-hw + 22, -hh + 18, bw - 44, 118, '#0b0f17', { rx: 16, sw: 3, stroke: '#4ea8de' })
        + text(0, -hh + 58, 'স্যালারি: ৳১২,০০০  −  মেস: ৳১০,০০০', { size: 27, fill: '#f1faee' })
        + text(0, -hh + 112, '=  বাকি: মাত্র ৳২,০০০!', { size: 38, fill: '#ff4d6d' });
      // Empty plate + spoon
      o += g(
        ell(0, 48, 132, 34, '#e2e8f0', { sw: 5, stroke: INK })
        + ell(0, 44, 92, 22, '#f8fafc', { sw: 2.5, stroke: '#94a3b8' })
        + text(0, 50, 'বাতাস (AIR)', { size: 20, fill: '#94a3b8' })
        + g(
          line(-34, 0, 12, 0, { stroke: INK, sw: 8 }) + line(-34, 0, 12, 0, { stroke: '#cbd5e1', sw: 4 })
          + ell(24, 0, 18, 11, '#e2e8f0', { sw: 3, stroke: INK }),
          `translate(${(-45 + scoop).toFixed(1)} ${(8 - Math.abs(scoop) * 0.6).toFixed(1)}) rotate(${(-18 + scoop * 0.6).toFixed(1)})`
        )
        + text(0, 124, String(t.footer ?? '২,০০০ টাকায় কি বাতাস খাবো?!'), { size: 30, fill: '#ffd166' }),
        'translate(0 36)'
      );
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'family_hearts': {
      // Fake floating pink hearts OR broken hearts + flashing red siren strobes
      const isShatter = t.mode === 'shatter';
      let o = '';
      if (isShatter) {
        const pulse = 0.22 + 0.16 * Math.abs(Math.sin(T * 10));
        o += `<rect x="0" y="0" width="${W}" height="${H}" fill="#e63946" opacity="${pulse.toFixed(3)}" pointer-events="none"/>`;
      }
      const spots = [[170, 310], [890, 340], [210, 620], [870, 660], [540, 220]];
      spots.forEach(([hx, hy], idx) => {
        const dy = Math.sin(T * 2.8 + idx * 1.4) * 18;
        const rot = Math.sin(T * 2.2 + idx) * 10;
        if (!isShatter) {
          o += g(
            path('M 0 18 C -28 -2 -32 -28 -12 -32 C -2 -34 0 -18 0 -18 C 0 -18 2 -34 12 -32 C 32 -28 28 -2 0 18 Z', '#ff758f', { sw: 3.5, stroke: INK }),
            `translate(${hx} ${(hy + dy).toFixed(1)}) rotate(${rot.toFixed(1)}) scale(1.25)`
          );
        } else {
          // Broken heart half + spinning siren beacon
          const col = idx % 2 === 0 ? '#e63946' : '#ffd166';
          o += g(
            rect(-28, -22, 56, 44, col, { rx: 14, sw: 4, stroke: INK })
            + text(0, 9, '!', { size: 34, fill: INK }),
            `translate(${hx} ${(hy + dy).toFixed(1)}) scale(${(1 + 0.12 * Math.sin(T * 12 + idx)).toFixed(2)})`
          );
        }
      });
      if (isShatter) {
        o += g(
          rect(-290, -40, 580, 80, '#d62828', { rx: 20, sw: 5, stroke: '#fffdf5' })
          + text(0, 14, String(t.banner ?? 'শুক্রবারও অফিস! NO OVERTIME!'), { size: 32, fill: '#ffffff' }),
          `translate(${W / 2} 150)`
        );
      }
      return { svg: o, box: null };
    }

    case 'robot_shutdown': {
      // 2D Cartoon Robot receives ৳12,000 electricity bill, pulls its own plug & shuts down!
      const hw = bw / 2, hh = bh / 2;
      const pullAt = 1.6;
      const shut = u >= pullAt;
      const p = shut ? clamp((u - pullAt) / 0.5, 0, 1) : 0;
      const slump = p * 26, tilt = p * 14;
      let o = rect(-hw, -hh, bw, bh, '#0f172a', { rx: 30, sw: 6, stroke: shut ? '#e63946' : '#00f5d4' });
      // Wall socket on right + cable
      o += rect(hw - 76, -12, 46, 62, '#e2e8f0', { rx: 8, sw: 3, stroke: INK })
        + circ(hw - 53, 12, 5, INK, { stroke: 'none' }) + circ(hw - 53, 28, 5, INK, { stroke: 'none' });
      const plugX = shut ? hw - 135 : hw - 68;
      const plugY = shut ? 74 : 20;
      o += path(`M -40 42 Q 40 ${shut ? 105 : 75} ${plugX - 18} ${plugY}`, 'none', { stroke: '#64748b', sw: 7 })
        + rect(plugX - 18, plugY - 12, 26, 24, '#e63946', { rx: 4, sw: 3, stroke: INK })
        + line(plugX + 8, plugY - 6, plugX + 20, plugY - 6, { stroke: '#cbd5e1', sw: 4 })
        + line(plugX + 8, plugY + 6, plugX + 20, plugY + 6, { stroke: '#cbd5e1', sw: 4 });
      // Cartoon Robot
      o += g(
        line(0, -96, 0, -126, { stroke: '#94a3b8', sw: 5 })
        + circ(0, -132, 9, shut ? '#475569' : '#00f5d4', { sw: 2.5, stroke: INK })
        + rect(-54, -96, 108, 72, '#94a3b8', { rx: 14, sw: 4, stroke: INK })
        + rect(-40, -82, 80, 44, '#0b0f17', { rx: 8, sw: 2 })
        + (shut
          ? text(-18, -50, 'X', { size: 28, fill: '#e63946' }) + text(18, -50, 'X', { size: 28, fill: '#e63946' })
          : circ(-18, -60, 8, '#00f5d4', { stroke: 'none' }) + circ(18, -60, 8, '#00f5d4', { stroke: 'none' }))
        + rect(-64, -18, 128, 96, '#cbd5e1', { rx: 16, sw: 4, stroke: INK })
        + rect(-42, 4, 84, 48, '#1e293b', { rx: 8, sw: 2.5 })
        + text(0, 35, shut ? 'OFF' : '100%', { size: 22, fill: shut ? '#e63946' : '#00f5d4' }),
        `translate(-70 ${(18 + slump).toFixed(1)}) rotate(${tilt.toFixed(1)})`
      );
      // ৳12,000 Electricity Bill Card on top-left
      o += g(
        rect(-105, -42, 210, 84, '#fffdf5', { rx: 10, sw: 4, stroke: '#e63946' })
        + text(0, -8, 'কারেন্ট বিল', { size: 22, fill: '#1d232a' })
        + text(0, 26, '৳১২,০০০!', { size: 32, fill: '#d62828' }),
        'translate(-185 -112) rotate(-8)'
      );
      if (shut) {
        o += rect(-210, hh - 62, 420, 48, '#e63946', { rx: 24, sw: 4, stroke: '#fffdf5' })
          + text(0, hh - 28, 'SHUTTING DOWN...', { size: 28, fill: '#ffffff' });
      }
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'superman_stamp': {
      // Job circular with FRESHER crossed out in red and SUPERMAN stamped on top!
      const hw = bw / 2, hh = bh / 2;
      const slashP = clamp((u - 0.3) / 0.35, 0, 1);
      const stampP = clamp((u - 0.7) / 0.22, 0, 1);
      let o = rect(-hw, -hh, bw, bh, '#fffdf5', { rx: 24, sw: 6, stroke: INK })
        + rect(-hw, -hh, bw, 58, '#1d3557', { rx: 20, sw: 0 }) + rect(-hw, -hh + 34, bw, 24, '#1d3557', { sw: 0 })
        + text(0, -hh + 40, 'JOB CIRCULAR : NEXT TIME', { size: 26, fill: '#ffd166' })
        + text(0, -18, 'REQUIRED:  FRESHER', { size: 42, fill: '#64748b' });
      if (slashP > 0) {
        const x2 = 28 + 185 * slashP;
        o += line(26, -34, x2, -28, { stroke: '#d62828', sw: 9 });
      }
      if (stampP > 0) {
        const scS = 1.65 - 0.65 * back(stampP);
        o += g(
          rect(-195, -42, 390, 84, '#d62828', { rx: 14, sw: 5, stroke: '#ffd166' })
          + text(0, 18, 'SUPERMAN!', { size: 50, fill: '#ffd166' }),
          `translate(0 74) rotate(-5) scale(${scS.toFixed(3)})`
        );
      }
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'biodata_card': {
      // Formal biodata paper close-up highlighting "Software Engineer & Freelancer"
      const hw = bw / 2, hh = bh / 2;
      const hiPulse = 0.72 + 0.28 * Math.sin(T * 8);
      let o = rect(-hw + 10, -hh + 12, bw, bh, 'rgba(20,16,12,0.28)', { rx: 20, stroke: 'none' });
      o += rect(-hw, -hh, bw, bh, '#fdf9ef', { rx: 18, sw: 6, stroke: INK });
      o += rect(-hw, -hh, bw, 56, '#1d3557', { rx: 16, sw: 0 }) + rect(-hw, -hh + 34, bw, 22, '#1d3557', { sw: 0 });
      o += text(0, -hh + 38, 'পাত্রের বায়োডাটা (BIODATA)', { size: 24, fill: '#ffd166' });
      // Mini passport photo box
      o += rect(hw - 122, -hh + 74, 96, 114, '#e2e8f0', { rx: 8, sw: 3, stroke: INK });
      o += circ(hw - 74, -hh + 114, 20, '#ecb886', { sw: 2.2 }) + path(`M ${hw - 104} ${-hh + 182} Q ${hw - 74} ${-hh + 136} ${hw - 44} ${-hh + 182} Z`, '#1d3557', { sw: 2 });
      // Details
      o += text(-hw + 28, -hh + 102, 'নাম: সাজিদ হাসান (২৭)', { size: 24, fill: INK, anchor: 'start' });
      o += text(-hw + 28, -hh + 138, 'শিক্ষা: B.Sc in CSE', { size: 21, fill: '#475569', anchor: 'start' });
      // Highlighted profession row
      o += rect(-hw + 22, -hh + 162, bw - 160, 74, '#ffe5e8', { rx: 12, sw: 4, stroke: '#d62828', op: hiPulse });
      o += text(-hw + 36, -hh + 194, 'পেশা: Software Engineer', { size: 22, fill: '#b91c1c', anchor: 'start' });
      o += text(-hw + 36, -hh + 222, '& Freelancer', { size: 22, fill: '#1d3557', anchor: 'start' });
      o += line(-hw + 28, hh - 74, hw - 28, hh - 74, { stroke: '#cbd5e1', sw: 3 });
      o += text(0, hh - 34, 'সরকারি চাকরি:  নাই  ❌', { size: 25, fill: '#d62828' });
      // Question badge popping in corner
      o += g(circ(0, 0, 28, '#ffd166', { sw: 4, stroke: INK }) + text(0, 12, '?', { size: 38, fill: '#d62828' }), `translate(${hw - 20} ${-hh + 14}) rotate(10)`);
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'globe_income_pop': {
      // Spinning globe + $ sign + glowing ৳১,৫০,০০০ – ২,০০,০০০ pop-up
      const hw = bw / 2, hh = bh / 2;
      const bob = Math.sin(T * 4.2) * 5;
      let o = rect(-hw, -hh, bw, bh, '#0f2238', { rx: 28, sw: 6, stroke: '#2a9d8f' });
      // Vector Globe on left
      o += g(
        circ(0, 0, 46, '#1d84b5', { sw: 3.5, stroke: '#fffdf5' })
        + ell(0, 0, 22 + Math.sin(T * 2.5) * 6, 46, 'none', { sw: 2.2, stroke: '#a8dadc' })
        + line(-46, 0, 46, 0, { stroke: '#a8dadc', sw: 2.2 })
        + path('M -24 -18 Q -6 -28 8 -10 Q -8 6 -24 -18 Z', '#52b788', { sw: 1.5 })
        + path('M 10 4 Q 32 -4 26 22 Q 8 24 10 4 Z', '#52b788', { sw: 1.5 })
        + g(circ(0, 0, 20, '#ffd166', { sw: 3, stroke: INK }) + text(0, 9, '$', { size: 26, fill: '#1b4332' }), `translate(36 ${-28 + bob})`),
        `translate(${-hw + 78} -4)`
      );
      o += text(58, -42, 'রিমোট জব ও ফ্রিল্যান্সিং (USA/Global)', { size: 22, fill: '#a8dadc' });
      const glowW = 420 * eio(clamp(u / 0.45, 0, 1));
      o += rect(-152, -14, Math.max(40, glowW), 76, '#2a9d8f', { rx: 18, sw: 4, stroke: '#ffd166' });
      o += text(58, 36, '৳১,৫০,০০০ – ২,০০,০০০', { size: 32, fill: '#ffffff' });
      o += text(58, 86, 'প্রতি মাসে আলহামদুলিল্লাহ ইনকাম!', { size: 21, fill: '#ffd166' });
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'wifi_road_bubble': {
      // Baba's thought bubble: cracking Wi-Fi tower + cartoon Sajid sitting on roadside with laptop
      const hw = bw / 2, hh = bh / 2;
      const crackShake = Math.sin(T * 24) * 3;
      let o = circ(-hw + 56, hh + 38, 12, '#fffdf5', { sw: 4, stroke: INK })
        + circ(-hw + 92, hh + 14, 19, '#fffdf5', { sw: 4.5, stroke: INK });
      o += rect(-hw, -hh, bw, bh, '#fffdf5', { rx: 44, sw: 6, stroke: INK });
      o += rect(-hw + 24, -hh + 16, bw - 48, 46, '#d62828', { rx: 18, sw: 3, stroke: INK })
        + text(0, -hh + 48, 'ইন্টারনেট বন্ধ হলে রাস্তায় বসবা!', { size: 25, fill: '#ffffff' });
      // Broken Wi-Fi arcs on left
      o += g(
        path('M -52 -16 Q 0 -58 52 -16', 'none', { stroke: '#d62828', sw: 8, cap: 'round' })
        + path('M -34 2 Q 0 -26 34 2', 'none', { stroke: '#d62828', sw: 8, cap: 'round' })
        + circ(0, 22, 9, '#d62828', { sw: 2 })
        + path('M -12 -52 L 6 -12 L -8 0 L 14 34', 'none', { stroke: '#ffd166', sw: 6 }),
        `translate(${(-168 + crackShake).toFixed(1)} 10) scale(1.22)`
      );
      // Curb & little Sajid sitting glumly on the street with laptop
      o += rect(-30, 96, 310, 34, '#6c757d', { sw: 3, rx: 4 }) + rect(-30, 124, 310, 24, '#343a40', { sw: 2 });
      o += g(
        rect(-20, 22, 40, 44, '#1d3557', { rx: 8, sw: 3 }) // blue panjabi
        + circ(0, -2, 20, '#f0c38e', { sw: 3 }) // head
        + path('M -20 -6 Q 0 -28 20 -6 Q 8 -14 -20 -6 Z', '#1d232a', { sw: 2 })
        + path('M -14 66 L 26 76 L 34 92', 'none', { stroke: '#1d232a', sw: 11, cap: 'round' }) // seated legs
        + path('M 14 48 L 54 48 L 62 24 L 44 24 L 38 48 Z', '#475569', { sw: 2.8 }) // open laptop
        + text(-44, -18, 'হায় হায়!', { size: 17, fill: '#d62828' }),
        'translate(105 8) scale(1.22)'
      );
      o += text(-168, 108, 'NO WI-FI ❌', { size: 24, fill: '#d62828' });
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'bank_offline_pop': {
      // Bank & Office icons stamped OFFLINE + Sajid's Own Flat & Savings badge
      const hw = bw / 2, hh = bh / 2;
      let o = rect(-hw, -hh, bw, bh, '#0f172a', { rx: 26, sw: 6, stroke: '#ffd166' });
      const drawBldg = (bx, label) => {
        let b = rect(-78, -56, 156, 112, '#1e293b', { rx: 14, sw: 3, stroke: '#64748b' });
        b += path('M -46 -12 L 0 -38 L 46 -12 Z', '#cbd5e1', { sw: 2.4 })
          + rect(-40, -12, 80, 44, '#e2e8f0', { sw: 2.2 })
          + line(-20, -12, -20, 32, { sw: 3 }) + line(0, -12, 0, 32, { sw: 3 }) + line(20, -12, 20, 32, { sw: 3 });
        b += text(0, 48, label, { size: 17, fill: '#f1faee' });
        b += g(rect(-58, -14, 116, 28, '#d62828', { rx: 6, sw: 3, stroke: '#fff' }) + text(0, 7, 'OFFLINE', { size: 18, fill: '#fff' }), 'translate(0 -6) rotate(-10)');
        return g(b, `translate(${bx} -42)`);
      };
      o += drawBldg(-145, 'ব্যাংক (Bank)') + drawBldg(145, 'অফিস (Office)');
      o += text(0, -42, '+', { size: 38, fill: '#ffd166' });
      // Bottom Own Flat + Savings pill
      const pop2 = popScale(lt, at + 1.8, 0.25);
      if (u > 1.7) {
        o += g(
          rect(-270, 36, 540, 74, '#2a9d8f', { rx: 20, sw: 4.5, stroke: '#ffd166' })
          + g(iconSvg('check'), 'translate(-225 73) scale(1.0)')
          + text(16, 84, 'ঢাকায় নিজের ফ্ল্যাট + ব্যাংক সেভিংস!', { size: 27, fill: '#ffffff' }),
          `scale(${pop2.toFixed(2)})`
        );
      } else {
        o += text(0, 78, 'ইন্টারনেট বন্ধে পুরো দেশই থামবে!', { size: 25, fill: '#ffd166' });
      }
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'makeup_fuchka_receipt': {
      // Cartoon shopping bill receipt: Lipstick + Makeup Kit + Fuchka Plate > ৳16,000!
      const hw = bw / 2, hh = bh / 2;
      const roll = clamp(u / 0.35, 0, 1);
      let o = path(`M ${-hw} ${-hh} L ${hw} ${-hh} L ${hw} ${hh - 16} L ${hw - 28} ${hh} L ${hw - 56} ${hh - 16} L ${hw - 84} ${hh} L 0 ${hh - 14} L -56 ${hh} L -112 ${hh - 16} L ${-hw + 56} ${hh} L ${-hw} ${hh - 16} Z`, '#fffdf5', { sw: 6, stroke: INK });
      o += rect(-hw + 14, -hh + 14, bw - 28, 52, '#1d3557', { rx: 12, sw: 0 })
        + text(0, -hh + 49, 'মাসিক খরচ বিল (১৬,০০০৳ বাজেট!)', { size: 25, fill: '#ffd166' });
      // Lipstick + Makeup Compact vector icon on left row 1
      o += g(
        rect(-14, 0, 28, 34, '#2b2d42', { rx: 4, sw: 2.4 })
        + rect(-10, -18, 20, 20, '#d4a348', { rx: 2, sw: 2 })
        + path('M -8 -18 L -8 -34 L 8 -28 L 8 -18 Z', '#e63946', { sw: 2 }),
        `translate(${-hw + 64} -70)`
      );
      o += text(-hw + 106, -74, 'লিপস্টিক ও মেকআপ কিট', { size: 25, fill: INK, anchor: 'start' });
      o += text(hw - 32, -74, '৳১০,৫০০', { size: 27, fill: '#d62828', anchor: 'end' });
      // Fuchka plate + tamarind bowl vector icon on left row 2
      o += g(
        ell(0, 12, 34, 10, '#f1faee', { sw: 2.4 })
        + circ(-14, 4, 8, '#d49a48', { sw: 2 }) + circ(0, 2, 8.5, '#c88b3a', { sw: 2 }) + circ(14, 4, 8, '#d49a48', { sw: 2 }) + circ(-6, -6, 7.5, '#dfaa52', { sw: 2 }) + circ(8, -6, 7.5, '#c88b3a', { sw: 2 })
        + path('M 16 14 Q 24 22 34 14 Z', '#7f4f24', { sw: 1.8 }),
        `translate(${-hw + 64} 10)`
      );
      o += text(-hw + 106, 8, 'ফুচকা + টক (প্রতি সপ্তাহ)', { size: 25, fill: INK, anchor: 'start' });
      o += text(hw - 32, 8, '৳৬,২০০', { size: 27, fill: '#d62828', anchor: 'end' });
      o += line(-hw + 28, 56, hw - 28, 56, { stroke: INK, sw: 3, dash: '10 6' });
      o += text(-hw + 32, 96, 'মোট বিল =', { size: 28, fill: '#1d3557', anchor: 'start' });
      o += text(hw - 32, 96, '৳১৬,৭০০+ ❌', { size: 34, fill: '#d62828', anchor: 'end' });
      o += rect(-hw + 28, hh - 76, bw - 56, 46, '#ffd166', { rx: 14, sw: 3, stroke: INK })
        + text(0, hh - 44, 'বাকি মাস চলবে কীভাবে?!', { size: 25, fill: '#b91c1c' });
      svg = g(o, `translate(${x} ${(y - (1 - eio(roll)) * 90).toFixed(1)}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'extra_income_bribe': {
      // Cartoon table side-view with sneaky hand passing cash bundle underneath!
      const hw = bw / 2, hh = bh / 2;
      const slide = Math.sin(T * 4.5) * 16;
      let o = rect(-hw, -hh, bw, bh, '#fffdf5', { rx: 28, sw: 6, stroke: INK });
      o += rect(-hw + 20, -hh + 14, bw - 40, 44, '#5c4033', { rx: 14, sw: 3, stroke: INK })
        + text(0, -hh + 44, 'সরকারি চাকরির “ওপরি / এক্সট্রা ইনকাম” 😉', { size: 22, fill: '#ffd166' });
      // Table top + legs
      o += rect(-180, -34, 360, 20, '#8b5e3c', { rx: 4, sw: 3.5, stroke: INK });
      o += rect(-160, -14, 16, 120, '#6b4222', { sw: 2.8 }) + rect(144, -14, 16, 120, '#6b4222', { sw: 2.8 });
      // Sneaky hand sliding cash bundle under table
      o += g(
        rect(-92, 16, 68, 22, '#ecb886', { rx: 8, sw: 2.8 })
        + rect(-32, 6, 68, 36, '#2a9d8f', { rx: 6, sw: 3 })
        + rect(-10, 6, 22, 36, '#ffd166', { sw: 2 })
        + text(0, 31, '৳৳৳', { size: 20, fill: '#fff' }),
        `translate(${slide.toFixed(1)} 22)`
      );
      o += text(0, hh - 26, 'টেবিলের নিচ দিয়ে লেনদেন!', { size: 23, fill: '#d62828' });
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'salary_math_split': {
      // Split calculation graphic: Left (Govt 2 Lakh/yr) vs Right (Sajid 18 Lakh/yr) + Pension highlight
      const hw = bw / 2, hh = bh / 2;
      let o = rect(-hw, -hh, bw, bh, '#0f172a', { rx: 28, sw: 6, stroke: '#ffd166' });
      o += rect(-hw + 16, -hh + 14, bw - 32, 48, '#1d3557', { rx: 14, sw: 2, stroke: '#4ea8de' })
        + text(0, -hh + 47, 'সাজিদের ছোট্ট অঙ্ক: কে কত আয় করে?', { size: 26, fill: '#ffd166' });
      // Left Panel (Govt Peon)
      o += rect(-hw + 20, -hh + 74, hw - 30, 198, '#3b151e', { rx: 18, sw: 4, stroke: '#e63946' });
      o += text(-hw / 2 + 4, -hh + 108, 'সরকারি পিয়ন', { size: 24, fill: '#ff8fa3' });
      o += text(-hw / 2 + 4, -hh + 148, '৳১৬,০০০ × ১২', { size: 26, fill: '#ffffff' });
      o += text(-hw / 2 + 4, -hh + 202, '= ৳২ লাখ/বছর', { size: 33, fill: '#ff4d6d' });
      o += text(-hw / 2 + 4, -hh + 244, 'সারা জীবনে পেনশন...', { size: 20, fill: '#fca5a5' });
      // Right Panel (Sajid)
      o += rect(10, -hh + 74, hw - 30, 198, '#0b3632', { rx: 18, sw: 4, stroke: '#00f5d4' });
      o += text(hw / 2 - 4, -hh + 108, 'ফ্রিল্যান্সার সাজিদ', { size: 24, fill: '#99f6e4' });
      o += text(hw / 2 - 4, -hh + 148, '৳১.৫ লাখ × ১২', { size: 26, fill: '#ffffff' });
      o += text(hw / 2 - 4, -hh + 202, '= ৳১৮ লাখ/বছর', { size: 33, fill: '#00f5d4' });
      o += text(hw / 2 - 4, -hh + 244, 'হালাল & ঘরে বসে ✅', { size: 20, fill: '#a7f3d0' });
      // VS circle
      o += circ(0, -hh + 172, 26, '#ffd166', { sw: 4, stroke: INK }) + text(0, -hh + 181, 'VS', { size: 22, fill: '#d62828' });
      // Bottom Pension Punchline Banner
      const p2 = popScale(lt, at + 2.5, 0.25);
      o += g(
        rect(-hw + 22, hh - 94, bw - 44, 70, '#ffd166', { rx: 18, sw: 4.5, stroke: INK })
        + text(0, hh - 50, 'সারা জীবনের পেনশন = মাত্র ২ বছরেই জমা! 🔥', { size: 27, fill: '#0f172a' }),
        `scale(${u > 2.4 ? p2.toFixed(2) : '1'})`
      );
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'lungi_recharge_bubble': {
      // Hilarious cartoon insert: Jamai in Lungi & Genji on laptop + Aunties giving money for flexiload!
      const hw = bw / 2, hh = bh / 2;
      const tap = Math.sin(T * 16) * 4;
      const handWave = Math.sin(T * 5) * 6;
      let o = circ(-hw + 58, hh + 38, 12, '#fffdf5', { sw: 4, stroke: INK })
        + circ(-hw + 96, hh + 14, 19, '#fffdf5', { sw: 4.5, stroke: INK });
      o += rect(-hw, -hh, bw, bh, '#fffdf5', { rx: 44, sw: 6, stroke: INK });
      o += rect(-hw + 24, -hh + 14, bw - 48, 46, '#2a9d8f', { rx: 18, sw: 3, stroke: INK })
        + text(0, -hh + 45, '“লুঙ্গি পরে ল্যাপটপ” vs “রিচার্জের দোকান!”', { size: 24, fill: '#ffffff' });
      // Left: Jamai sitting cross-legged in checked lungi + sleeveless white genji typing on laptop
      o += g(
        ell(0, 82, 84, 16, '#e09f3e', { sw: 2.5 }) // mat
        + path('M -52 76 Q 0 38 52 76 Z', '#3b7a5a', { sw: 3 }) // green checked lungi legs
        + line(-28, 60, 28, 60, { stroke: '#22543d', sw: 2 }) + line(0, 48, 0, 76, { stroke: '#22543d', sw: 2 })
        + rect(-24, 2, 48, 48, '#f8f9fa', { rx: 10, sw: 3 }) // white sleeveless genji
        + circ(0, -24, 22, '#ecb886', { sw: 3 }) // head
        + path('M -22 -28 Q 0 -52 22 -28 Q 8 -36 -22 -28 Z', '#1d232a', { sw: 2 })
        + rect(12, 34 + tap * 0.3, 56, 8, '#334155', { sw: 2.2 }) // laptop base
        + path(`M 64 34 L 78 0 L 84 0 L 70 36 Z`, '#475569', { sw: 2.2 }) // laptop screen
        + text(-4, -56, 'তুমুল কোডিং!', { size: 16, fill: '#1d3557' }),
        'translate(-162 42) scale(1.25)'
      );
      // Divider arrow
      o += text(-20, 36, '➜', { size: 46, fill: '#d62828' });
      // Right: Neighborhood Aunty holding out 50-taka note for Mobile Recharge!
      o += g(
        rect(-92, -62, 232, 36, '#ffe5e8', { rx: 12, sw: 2.5, stroke: '#d62828' })
        + text(24, -37, 'ফ্লেক্সিলোড দোকানদার?!', { size: 19, fill: '#d62828' })
        // Aunty in bright saree + ghomta holding ৳50 note
        + path('M -18 86 L -28 12 Q 0 -2 28 12 L 18 86 Z', '#c0396b', { sw: 3 }) // magenta saree
        + circ(0, -14, 20, '#e3ad78', { sw: 3 })
        + path('M -22 -8 Q 0 -40 22 -8 Q 16 -24 -22 -8 Z', '#f4d35e', { sw: 2.4 }) // ghomta pallu
        + circ(10, -14, 3, INK, { stroke: 'none' })
        + g(rect(-58, -10, 44, 22, '#4ea8de', { rx: 3, sw: 2.2 }) + text(-36, 7, '৳৫০', { size: 14, fill: '#fff' }), `translate(-22 ${(24 + handWave).toFixed(1)}) rotate(-12)`)
        + rect(52, 10, 82, 56, '#fef3c7', { rx: 10, sw: 2.8, stroke: INK })
        + text(93, 34, 'বাবা ২০৳', { size: 16, fill: INK }) + text(93, 54, 'রিচার্জ দাও!', { size: 15, fill: '#d62828' }),
        'translate(128 52) scale(1.25)'
      );
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'clock_taka_pop': {
      const hw = bw / 2, hh = bh / 2;
      const tick = Math.sin(T * 12) * 3;
      const pulse = 1 + 0.05 * Math.sin(T * 6);
      let o = rect(-hw, -hh, bw, bh, '#0f172a', { rx: 28, sw: 6, stroke: '#ffd166', op: 0.94 });
      // Clock icon on left
      o += g(
        circ(0, 0, 56, '#fffdf5', { sw: 5, stroke: '#e76f51' }) +
        line(0, 0, 0, -34, { stroke: INK, sw: 5 }) +
        line(0, 0, 28, -10, { stroke: '#d62828', sw: 4 }) +
        circ(0, 0, 5, INK, { stroke: 'none' }) +
        text(0, 82, String(t.timeText ?? '10:00 AM'), { size: 28, fill: '#ffd166' }),
        `translate(${-hw + 115} ${-14 + tick * 0.4})`
      );
      // Sparkling Taka badge on right
      o += g(
        rect(-135, -52, 270, 104, '#2a9d8f', { rx: 24, sw: 5, stroke: '#fffdf5' }) +
        text(0, 14, String(t.amount ?? '৳৫,০০০'), { size: 54, fill: '#ffd166' }) +
        text(0, -68, String(t.sub ?? 'সকাল ১০টায় bKash!'), { size: 24, fill: '#a8dadc' }),
        `translate(${hw - 165} 10) scale(${pulse.toFixed(3)})`
      );
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'ear_hold_bubble': {
      const hw = bw / 2, hh = bh / 2;
      const sway = Math.sin(T * 6) * 4;
      let o = circ(-hw + 44, hh + 34, 11, '#fffdf5', { sw: 4, stroke: INK }) +
        circ(-hw + 78, hh + 12, 18, '#fffdf5', { sw: 4.5, stroke: INK }) +
        rect(-hw, -hh, bw, bh, '#fffdf5', { rx: 40, sw: 6, stroke: INK });
      o += rect(-hw + 24, -hh + 14, bw - 48, 42, '#e76f51', { rx: 16, sw: 3, stroke: INK }) +
        text(0, -hh + 42, String(t.title ?? 'শপথ! টাকা না দিলে—'), { size: 23, fill: '#ffffff' });
      // Mini cartoon Sajib standing by road holding both ears!
      o += g(
        rect(-116, 56, 232, 18, '#6c757d', { sw: 2, rx: 4 }) +
        rect(-18, 16, 14, 40, '#264653', { sw: 2.2 }) + rect(4, 16, 14, 40, '#264653', { sw: 2.2 }) +
        rect(-22, -26, 44, 44, '#e9c46a', { sw: 2.4, rx: 6 }) +
        circ(0, -48, 22, '#f0c38e', { sw: 2.4 }) +
        path('M -22 -52 Q 0 -76 22 -52 Z', '#2b211b', { sw: 1.5 }) +
        // Hands up holding ears!
        path('M -22 -18 L -34 -42 L -20 -48 M 22 -18 L 34 -42 L 20 -48', 'none', { stroke: '#f0c38e', sw: 7, cap: 'round', join: 'round' }) +
        path('M -10 -44 Q -6 -40 -2 -44 M 2 -44 Q 6 -40 10 -44', 'none', { stroke: INK, sw: 2 }) +
        path('M -7 -34 Q 0 -38 7 -34', 'none', { stroke: INK, sw: 2 }),
        `translate(0 ${(12 + sway * 0.4).toFixed(1)}) scale(1.16)`
      );
      o += text(0, hh - 22, String(t.caption ?? 'কান ধরে রাস্তায় দাঁড়ায় রাখিস!'), { size: 23, fill: '#d62828' });
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'seen_chat_pop': {
      const hw = bw / 2, hh = bh / 2;
      let o = rect(-hw, -hh, bw, bh, '#ffffff', { rx: 26, sw: 5, stroke: '#1d3557' });
      o += rect(-hw + 16, -hh + 14, bw - 32, 42, '#e9ecef', { rx: 14, sw: 2, stroke: '#ced4da' }) +
        text(-hw + 34, -hh + 42, String(t.msg ?? 'দোস্ত, টাকাটা কবে দিবি?'), { size: 22, fill: '#2b211b', anchor: 'start' });
      // Double checkmarks + Seen 2 weeks ago
      o += path(`M ${-hw + 36} ${hh - 32} L ${-hw + 44} ${hh - 24} L ${-hw + 58} ${hh - 40}`, 'none', { stroke: '#3b82f6', sw: 4, cap: 'round' }) +
        path(`M ${-hw + 46} ${hh - 32} L ${-hw + 54} ${hh - 24} L ${-hw + 68} ${hh - 40}`, 'none', { stroke: '#3b82f6', sw: 4, cap: 'round' }) +
        text(-hw + 82, hh - 24, String(t.seen ?? 'Seen 2 weeks ago'), { size: 25, fill: '#d62828', anchor: 'start' });
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'fb_story_phone': {
      const hw = bw / 2, hh = bh / 2;
      let o = rect(-hw, -hh, bw, bh, '#111827', { rx: 36, sw: 7, stroke: '#2b211b' }) +
        rect(-hw + 16, -hh + 20, bw - 32, bh - 40, '#1e293b', { rx: 26, sw: 2 });
      // Story progress bar
      o += rect(-hw + 32, -hh + 36, bw - 64, 6, '#475569', { rx: 3, sw: 0 }) +
        rect(-hw + 32, -hh + 36, (bw - 64) * clamp(u / Math.max(0.8, itemDur), 0.15, 1), 6, '#ffffff', { rx: 3, sw: 0 });
      // Story author header
      o += circ(-hw + 58, -hh + 74, 20, '#e9c46a', { sw: 2.5, stroke: '#ffffff' }) +
        text(-hw + 90, -hh + 72, 'Sajib', { size: 22, fill: '#ffffff', anchor: 'start' }) +
        text(-hw + 90, -hh + 94, '12m ago · Public', { size: 15, fill: '#94a3b8', anchor: 'start' });
      // Photo frame inside story showing Prawn BBQ & Coke
      o += rect(-hw + 28, -hh + 118, bw - 56, 260, '#5c2c22', { rx: 16, sw: 3, stroke: '#e9c46a' });
      o += g(PROPS.prawn_bbq({ t: T }), 'translate(-35 20) scale(2.4)') +
        g(PROPS.coke_glass(), 'translate(95 5) scale(2.1)');
      // Story caption banner
      o += rect(-hw + 28, hh - 190, bw - 56, 130, '#0f172a', { rx: 16, sw: 2.5, stroke: '#ffd166', op: 0.92 }) +
        text(0, hh - 135, 'Chilling at Restaurant', { size: 26, fill: '#ffd166' }) +
        text(0, hh - 95, 'with Boys 😎🍤', { size: 28, fill: '#ffffff' });
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'order_menu_pop': {
      const hw = bw / 2, hh = bh / 2;
      let o = rect(-hw, -hh, bw, bh, '#fffdf5', { rx: 28, sw: 6, stroke: '#2b211b' }) +
        rect(-hw + 14, -hh + 14, bw - 28, 54, '#1d3557', { rx: 16, sw: 2.5 }) +
        text(0, -hh + 50, String(t.title ?? 'ROYAL ORDER'), { size: 26, fill: '#ffd166' });
      const items = [
        { name: 'Beef Steak', price: '৳১,২০০', prop: PROPS.beef_steak({ t: T }), atT: 0.0 },
        { name: '2x Chicken Pasta', price: '৳১,৩০০', prop: PROPS.chicken_pasta({ t: T }), atT: 0.9 },
        { name: 'Cold Coffee', price: '৳৫০০', prop: PROPS.iced_coffee(), atT: 1.8 },
      ];
      items.forEach((it, idx) => {
        const scRow = popScale(lt, at + it.atT, 0.25);
        if (scRow <= 0.02) return;
        const ry = -hh + 104 + idx * 74;
        o += g(
          rect(-hw + 24, -28, bw - 48, 60, '#f1f5f9', { rx: 14, sw: 2, stroke: '#cbd5e1' }) +
          g(it.prop, `translate(${-hw + 72} 2) scale(0.72)`) +
          text(-hw + 124, 9, it.name, { size: 24, fill: '#1e293b', anchor: 'start' }) +
          text(hw - 40, 9, it.price, { size: 25, fill: '#d62828', anchor: 'end' }),
          `translate(0 ${ry}) scale(${scRow.toFixed(3)})`
        );
      });
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'bill_math_pop': {
      const hw = bw / 2, hh = bh / 2;
      const pSum = popScale(lt, at + 0.6, 0.28);
      let o = rect(-hw, -hh, bw, bh, '#0f172a', { rx: 28, sw: 6, stroke: '#ffd166' });
      o += rect(-hw + 24, -hh + 24, 270, 96, '#1e293b', { rx: 16, sw: 3, stroke: '#38bdf8' }) +
        text(-hw + 159, -hh + 62, 'বাকি ধার', { size: 22, fill: '#94a3b8' }) +
        text(-hw + 159, -hh + 102, '৳২,০০০', { size: 36, fill: '#38bdf8' });
      o += text(0, -hh + 86, '+', { size: 48, fill: '#ffd166' });
      o += rect(hw - 294, -hh + 24, 270, 96, '#1e293b', { rx: 16, sw: 3, stroke: '#f87171' }) +
        text(hw - 159, -hh + 62, 'রেস্টুরেন্ট বিল', { size: 22, fill: '#94a3b8' }) +
        text(hw - 159, -hh + 102, '৳৩,০০০', { size: 36, fill: '#f87171' });
      o += g(
        rect(-hw + 24, hh - 118, bw - 48, 92, '#ffd166', { rx: 20, sw: 4.5, stroke: '#2b211b' }) +
        text(0, hh - 60, '= ৳৫,০০০ এখনই ক্যাশ!', { size: 38, fill: '#b91c1c' }),
        `scale(${pSum.toFixed(3)})`
      );
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'fare_popup': {
      const hw = bw / 2, hh = bh / 2;
      const sh = lt - at < 0.45 ? Math.sin((lt - at) * 42) * 3 : 0;
      let o = rect(-hw + 6, -hh + 8, bw, bh, '#0f172a', { rx: 24, sw: 0, op: 0.36 });
      o += rect(-hw, -hh, bw, bh, '#ffd166', { rx: 24, sw: 6, stroke: '#2b211b' });
      o += rect(-hw + 12, -hh + 12, bw - 24, 38, '#e63946', { rx: 12, sw: 2.5, stroke: '#2b211b' }) +
        text(0, -hh + 39, String(t.top ?? 'VIP DIRECT SITTING'), { size: 20, fill: '#ffffff' });
      o += text(0, 26, String(t.text ?? 'ফার্মগেট: ৳৩৫'), { size: 42, fill: '#1d232a' });
      svg = g(o, `translate(${x + sh} ${y}) scale(${(ps * sc).toFixed(3)}) rotate(${sh * 0.4})`, { op });
      break;
    }

    case 'missed_call_clock': {
      const hw = bw / 2, hh = bh / 2;
      const vib = Math.sin(T * 48) * 4.5;
      const vibRot = Math.sin(T * 52) * 3.2;
      const pulse = 1 + 0.08 * Math.sin(T * 10);
      // Drop shadow + dark comic card frame
      let o = rect(-hw + 8, -hh + 10, bw, bh, '#090d16', { rx: 28, sw: 0, op: 0.42 });
      o += rect(-hw, -hh, bw, bh, '#111827', { rx: 28, sw: 6, stroke: '#ffd166' });
      // Left panel: Analog + Digital Clock showing 11:55 PM
      const cxL = -hw + 160;
      o += rect(-hw + 20, -hh + 20, 280, bh - 40, '#1e293b', { rx: 20, sw: 3, stroke: '#38bdf8' });
      o += circ(cxL, -34, 62, '#fffdf5', { sw: 4.5, stroke: '#2b211b' });
      o += circ(cxL, -34, 52, 'none', { sw: 1.5, stroke: '#cbd5e1' });
      // Clock ticks + hands pointing to 11:55
      for (let ti = 0; ti < 12; ti++) {
        const ang = (ti * 30 - 90) * Math.PI / 180;
        o += line(cxL + Math.cos(ang) * 44, -34 + Math.sin(ang) * 44, cxL + Math.cos(ang) * 52, -34 + Math.sin(ang) * 52, { stroke: '#334155', sw: ti % 3 === 0 ? 3 : 1.5 });
      }
      o += line(cxL, -34, cxL - 4, -64, { stroke: '#2b211b', sw: 5 }); // hour near 12
      o += line(cxL, -34, cxL - 22, -74, { stroke: '#e63946', sw: 3.5 }); // minute at 11 (55)
      o += circ(cxL, -34, 5, '#e63946', { sw: 1.5 });
      o += rect(cxL - 108, 46, 216, 62, '#0f172a', { rx: 14, sw: 3, stroke: '#38bdf8' });
      o += `<text x="${cxL}" y="90" text-anchor="middle" font-family="${MONO}" font-weight="900" font-size="38" fill="#38bdf8">${String(t.clock ?? '11:55 PM')}</text>`;

      // Right panel: Vibrating Smartphone with "1 Missed Call" + vector phone + heart
      const cxR = hw - 175;
      o += rect(cxR - 145, -hh + 20, 290, bh - 40, '#27121b', { rx: 20, sw: 3, stroke: '#ff4d6d' });
      // Vibration soundwave arcs around phone
      const wOp = (0.45 + 0.5 * Math.abs(Math.sin(T * 14))).toFixed(2);
      const phoneG = rect(-58, -94, 116, 188, '#1b2230', { rx: 18, sw: 4.5, stroke: '#f8fafc' })
        + rect(-48, -76, 96, 150, '#fff1f2', { rx: 10, sw: 2, stroke: '#2b211b' })
        + rect(-16, -85, 32, 5, '#64748b', { rx: 2.5, sw: 0 })
        // Missed call red badge inside screen
        + rect(-40, -66, 80, 52, '#e63946', { rx: 8, sw: 2, stroke: '#2b211b' })
        // Vector phone handset icon
        + path('M -24 -44 C -26 -52 -16 -54 -12 -48 L -9 -43 C -12 -39 -8 -34 -3 -32 L 2 -36 C 7 -34 8 -24 0 -22 C -12 -21 -23 -32 -24 -44 Z', '#ffffff', { sw: 1.5, stroke: '#2b211b' })
        // Vector heart icon
        + path('M 16 -48 C 12 -54 4 -50 6 -42 C 8 -36 16 -30 16 -30 C 16 -30 24 -36 26 -42 C 28 -50 20 -54 16 -48 Z', '#ffccd5', { sw: 1.5, stroke: '#2b211b' })
        + `<text x="0" y="10" text-anchor="middle" font-family="'Hind Siliguri',sans-serif" font-weight="900" font-size="18" fill="#be123c">${String(t.callTitle ?? '1 Missed')}</text>`
        + `<text x="0" y="34" text-anchor="middle" font-family="'Hind Siliguri',sans-serif" font-weight="900" font-size="20" fill="#be123c">${String(t.callSub ?? 'Call!')}</text>`
        // Pulsing red call-ring icon at bottom of screen
        + g(circ(0, 56, 11, '#e63946', { sw: 1.8, stroke: '#2b211b' }) + path('M -5 56 L 5 56 M 0 51 L 0 61', 'none', { stroke: '#fff', sw: 2.5 }), `scale(${pulse.toFixed(3)})`)
        // Vibration arcs
        + path('M -66 -46 Q -78 -20 -66 6 M -76 -56 Q -92 -20 -76 16', 'none', { stroke: '#ffd166', sw: 3.5, op: wOp })
        + path('M 66 -46 Q 78 -20 66 6 M 76 -56 Q 92 -20 76 16', 'none', { stroke: '#ffd166', sw: 3.5, op: wOp });
      o += g(phoneG, `translate(${(cxR + vib).toFixed(1)} 0) rotate(${vibRot.toFixed(2)})`);
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'koy_ki_pop': {
      const hw = bw / 2, hh = bh / 2;
      const jit = lt - at < 0.45 ? Math.sin((lt - at) * 44) * 3.5 : Math.sin(T * 12) * 1.2;
      // Energetic comic starburst backdrop
      let pts = '';
      for (let i = 0; i < 16; i++) {
        const ang = (i * Math.PI) / 8;
        const rx = i % 2 === 0 ? hw + 14 : hw - 14;
        const ry = i % 2 === 0 ? hh + 12 : hh - 10;
        pts += `${i === 0 ? 'M' : 'L'} ${(Math.cos(ang) * rx).toFixed(1)} ${(Math.sin(ang) * ry).toFixed(1)} `;
      }
      let o = path(pts + 'Z', '#ffd166', { sw: 5, stroke: INK });
      o += rect(-hw + 18, -hh + 18, bw - 36, bh - 36, '#fffdf5', { rx: 24, sw: 3.5, stroke: INK });
      // Pure-vector shocked face icon on left
      const fx = -hw + 82;
      o += circ(fx, 0, 38, '#ffb703', { sw: 3.5, stroke: INK });
      o += circ(fx - 13, -8, 8, '#ffffff', { sw: 2.2, stroke: INK }) + circ(fx + 13, -8, 8, '#ffffff', { sw: 2.2, stroke: INK });
      o += circ(fx - 13, -8, 3.2, INK, { stroke: 'none' }) + circ(fx + 13, -8, 3.2, INK, { stroke: 'none' });
      o += path(`M ${fx - 20} -22 Q ${fx - 13} -28 ${fx - 6} -22 M ${fx + 6} -22 Q ${fx + 13} -28 ${fx + 20} -22`, 'none', { stroke: INK, sw: 2.6, cap: 'round' });
      o += ell(fx, 14, 9, 13, '#7f1d1d', { sw: 2.4, stroke: INK });
      // Sweat drop
      o += path(`M ${fx + 28} -24 Q ${fx + 36} -12 ${fx + 28} -6 Q ${fx + 20} -12 ${fx + 28} -24 Z`, '#38bdf8', { sw: 2, stroke: INK });
      // Bold Bangla meme text
      o += text(36, 16, String(t.text ?? 'কয় কী?!'), { size: 54, fill: '#d62828', stroke: INK, sw: 2.5 });
      svg = g(o, `translate(${(x + jit).toFixed(1)} ${y}) scale(${(ps * sc).toFixed(3)}) rotate(${(jit * 0.6).toFixed(2)})`, { op });
      break;
    }

    case 'messi_gf_pop': {
      const hw = bw / 2, hh = bh / 2;
      const sway = Math.sin(T * 4.5) * 4;
      const heartBob = Math.sin(T * 6) * 6;
      let o = rect(-hw + 8, -hh + 10, bw, bh, '#0f172a', { rx: 32, sw: 0, op: 0.32 });
      o += rect(-hw, -hh, bw, bh, '#fffdf7', { rx: 32, sw: 6, stroke: INK });
      // Thought bubble circles at bottom-left
      o += circ(-hw + 42, hh + 18, 12, '#fffdf7', { sw: 4, stroke: INK });
      o += circ(-hw + 16, hh + 40, 7, '#fffdf7', { sw: 3.5, stroke: INK });
      // Top pill header
      o += rect(-hw + 22, -hh + 16, bw - 44, 44, '#023e8a', { rx: 16, sw: 3, stroke: INK });
      o += text(0, -hh + 46, String(t.title ?? 'গার্লফ্রেন্ড নিয়ে ঘোরাঘুরি!'), { size: 24, fill: '#ffd166' });
      // Cartoon scene inside card: park/street ground + Messi (#10) + Girlfriend holding hands
      o += rect(-hw + 22, -hh + 70, bw - 44, bh - 92, '#e0f2fe', { rx: 18, sw: 3, stroke: INK });
      o += rect(-hw + 22, hh - 74, bw - 44, 52, '#bbf7d0', { rx: 10, sw: 2, stroke: INK });
      // Cartoon Footballer (Messi #10 with sunglasses)
      const mx = -72, my = 48;
      o += path(`M ${mx - 16} ${my} L ${mx - 18} ${my + 42} M ${mx + 14} ${my} L ${mx + 16} ${my + 42}`, 'none', { stroke: '#1e293b', sw: 11, cap: 'round' });
      o += rect(mx - 24, my - 64, 48, 68, '#ffffff', { rx: 10, sw: 3.2, stroke: INK });
      o += rect(mx - 18, my - 62, 10, 64, '#74acdf', { stroke: 'none' }) + rect(mx + 8, my - 62, 10, 64, '#74acdf', { stroke: 'none' });
      o += rect(mx - 24, my - 64, 48, 68, 'none', { rx: 10, sw: 3.2, stroke: INK });
      o += text(mx, my - 22, '10', { size: 24, fill: '#111827' });
      // Messi head + beard + cool sunglasses
      o += circ(mx, my - 90, 24, '#f0c38e', { sw: 3, stroke: INK });
      o += path(`M ${mx - 22} ${my - 98} Q ${mx} ${my - 124} ${mx + 22} ${my - 98} Z`, '#3d2a1e', { sw: 2.5, stroke: INK });
      o += path(`M ${mx - 18} ${my - 76} Q ${mx} ${my - 60} ${mx + 18} ${my - 76}`, 'none', { stroke: '#3d2a1e', sw: 6, cap: 'round' });
      o += rect(mx - 19, my - 96, 16, 11, '#111827', { rx: 3, sw: 2 }) + rect(mx + 3, my - 96, 16, 11, '#111827', { rx: 3, sw: 2 }) + line(mx - 3, my - 92, mx + 3, my - 92, { stroke: '#111827', sw: 2.5 });
      o += path(`M ${mx - 7} ${my - 78} Q ${mx} ${my - 72} ${mx + 8} ${my - 78}`, 'none', { stroke: '#ffffff', sw: 2.5, cap: 'round' });
      // Cartoon Girlfriend holding hand
      const gx = 68, gy = 48;
      o += path(`M ${gx - 12} ${gy + 6} L ${gx - 12} ${gy + 42} M ${gx + 12} ${gy + 6} L ${gx + 12} ${gy + 42}`, 'none', { stroke: '#f0c38e', sw: 8, cap: 'round' });
      o += path(`M ${gx - 20} ${gy - 58} L ${gx + 20} ${gy - 58} L ${gx + 34} ${gy + 12} L ${gx - 34} ${gy + 12} Z`, '#e63946', { sw: 3.2, stroke: INK });
      o += circ(gx, gy - 84, 22, '#f4caa0', { sw: 3, stroke: INK });
      o += path(`M ${gx - 24} ${gy - 78} Q ${gx - 26} ${gy - 114} ${gx} ${gy - 112} Q ${gx + 26} ${gy - 114} ${gx + 28} ${gy - 52} Q ${gx + 20} ${gy - 78} ${gx + 12} ${gy - 94} Q ${gx} ${gy - 98} ${gx - 24} ${gy - 78} Z`, '#2b1f18', { sw: 2.6, stroke: INK });
      o += circ(gx - 7, gy - 84, 2.5, INK, { stroke: 'none' }) + circ(gx + 7, gy - 84, 2.5, INK, { stroke: 'none' });
      o += path(`M ${gx - 6} ${gy - 74} Q ${gx} ${gy - 69} ${gx + 6} ${gy - 74}`, 'none', { stroke: '#b91c1c', sw: 2.5, cap: 'round' });
      // Joined hands between Messi & Girlfriend + football at feet
      o += path(`M ${mx + 24} ${my - 48} Q ${(mx + gx) / 2} ${my - 18 + sway} ${gx - 20} ${gy - 46}`, 'none', { stroke: '#f0c38e', sw: 9, cap: 'round' });
      o += path(`M ${mx + 24} ${my - 48} Q ${(mx + gx) / 2} ${my - 18 + sway} ${gx - 20} ${gy - 46}`, 'none', { stroke: INK, sw: 2.4, cap: 'round' });
      o += circ(mx - 58, my + 32, 16, '#ffffff', { sw: 2.6, stroke: INK }) + circ(mx - 58, my + 32, 6, INK, { stroke: 'none' });
      // Floating vector hearts
      const heart = (hx, hy, scH) => g(path('M 0 6 C -14 -6 -16 -20 -6 -20 C 0 -20 0 -13 0 -13 C 0 -13 0 -20 6 -20 C 16 -20 14 -6 0 6 Z', '#ff4d6d', { sw: 2.2, stroke: INK }), `translate(${hx} ${hy}) scale(${scH})`);
      o += heart(0, -56 + heartBob, 1.0) + heart(-130, -54 - heartBob * 0.7, 0.75) + heart(142, -52 + heartBob * 0.8, 0.8);
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'three_kids_pop': {
      const hw = bw / 2, hh = bh / 2;
      let o = rect(-hw + 8, -hh + 10, bw, bh, '#0f172a', { rx: 32, sw: 0, op: 0.32 });
      o += rect(-hw, -hh, bw, bh, '#fffdf5', { rx: 32, sw: 6, stroke: INK });
      o += circ(-hw + 42, hh + 18, 12, '#fffdf5', { sw: 4, stroke: INK });
      o += circ(-hw + 16, hh + 40, 7, '#fffdf5', { sw: 3.5, stroke: INK });
      o += rect(-hw + 22, -hh + 16, bw - 44, 44, '#d62828', { rx: 16, sw: 3, stroke: INK });
      o += text(0, -hh + 46, String(t.title ?? 'তিনডা ইচিং-কিচিং পাকা চিঁ-চিঁ!'), { size: 24, fill: '#ffd166' });
      o += rect(-hw + 22, -hh + 70, bw - 44, bh - 92, '#fef9c3', { rx: 18, sw: 3, stroke: INK });
      // 3 bouncing cartoon kids
      const kids = [
        { kx: -128, col: '#74acdf', ph: 0, tag: 'চিঁ!' },
        { kx: 0, col: '#fb7185', ph: 2.1, tag: 'চিঁ-চিঁ!' },
        { kx: 128, col: '#34d399', ph: 4.2, tag: 'চিঁ!' },
      ];
      for (const k of kids) {
        const jump = Math.abs(Math.sin(T * 8.5 + k.ph)) * 24;
        const ky = 68 - jump;
        const armWave = Math.sin(T * 11 + k.ph) * 14;
        let kd = '';
        kd += ell(0, 42 + jump * 0.6, 26, 7, '#ca8a04', { stroke: 'none', op: 0.25 });
        // Legs + bouncing toddler body
        kd += path(`M -10 10 L -14 34 M 10 10 L 14 34`, 'none', { stroke: '#1e293b', sw: 8, cap: 'round' });
        kd += rect(-20, -34, 40, 46, k.col, { rx: 12, sw: 3, stroke: INK });
        kd += text(0, -4, '10', { size: 16, fill: '#ffffff' });
        // Raised playful arms
        kd += path(`M -20 -22 Q -34 ${-38 + armWave} -28 ${-48 + armWave}`, 'none', { stroke: '#f4caa0', sw: 7, cap: 'round' });
        kd += path(`M 20 -22 Q 34 ${-38 - armWave} 28 ${-48 - armWave}`, 'none', { stroke: '#f4caa0', sw: 7, cap: 'round' });
        // Cute round kid head + tuft of hair + laughing mouth
        kd += circ(0, -56, 22, '#f4caa0', { sw: 3, stroke: INK });
        kd += path('M -8 -77 Q 0 -92 10 -78 Q 16 -84 14 -72', 'none', { stroke: '#2b1f18', sw: 4, cap: 'round' });
        kd += circ(-7, -58, 2.5, INK, { stroke: 'none' }) + circ(7, -58, 2.5, INK, { stroke: 'none' });
        kd += circ(-12, -51, 4, '#ff758f', { stroke: 'none', op: 0.45 }) + circ(12, -51, 4, '#ff758f', { stroke: 'none', op: 0.45 });
        kd += path('M -7 -47 Q 0 -38 7 -47 Z', '#7f1d1d', { sw: 1.8, stroke: INK });
        // Floating "চিঁ-চিঁ!" comic burst above head
        kd += rect(-38, -124, 76, 30, '#ffffff', { rx: 14, sw: 2.5, stroke: '#d62828' });
        kd += text(0, -102, k.tag, { size: 20, fill: '#d62828' });
        o += g(kd, `translate(${k.kx} ${ky.toFixed(1)})`);
      }
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'diamond_glow': {
      const hw = bw / 2, hh = bh / 2;
      const pulse = 1 + 0.08 * Math.sin(T * 7);
      let o = rect(-hw + 6, -hh + 8, bw, bh, '#0f172a', { rx: 28, sw: 0, op: 0.28 });
      o += rect(-hw, -hh, bw, bh, '#0b132b', { rx: 28, sw: 5, stroke: '#4ea8de' });
      // Sparkle rays around faceted cyan diamond
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + T * 1.4;
        const r1 = 56, r2 = 76 + (i % 2) * 12;
        o += line(Math.cos(a) * r1, -24 + Math.sin(a) * r1, Math.cos(a) * r2, -24 + Math.sin(a) * r2, { stroke: '#ffd166', sw: 3.5, cap: 'round' });
      }
      o += g(
        path('M -38 -16 L -22 -42 L 22 -42 L 38 -16 L 0 32 Z', '#4ea8de', { sw: 3.5, stroke: '#0f172a' })
        + path('M -22 -42 L -10 -16 L 10 -16 L 22 -42 Z', '#90e0ef', { sw: 2, stroke: '#0f172a' })
        + path('M -38 -16 L -10 -16 L 0 32 Z', '#00b4d8', { sw: 1.8, stroke: '#0f172a' })
        + path('M 38 -16 L 10 -16 L 0 32 Z', '#0077b6', { sw: 1.8, stroke: '#0f172a' })
        + line(-38, -16, 38, -16, { stroke: '#caf0f8', sw: 2.2 }),
        `translate(0 -20) scale(${pulse.toFixed(3)})`
      );
      o += rect(-142, hh - 56, 284, 42, '#ffd166', { rx: 20, sw: 3, stroke: INK });
      o += text(0, hh - 28, String(t.title ?? 'কোম্পানির ডায়মন্ড!'), { size: 23, fill: '#0b132b' });
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'midnight_office_bubble': {
      const hw = bw / 2, hh = bh / 2;
      let o = rect(-hw + 8, -hh + 10, bw, bh, '#0f172a', { rx: 32, sw: 0, op: 0.34 });
      o += rect(-hw, -hh, bw, bh, '#111827', { rx: 32, sw: 5, stroke: '#4ea8de' });
      o += circ(hw - 42, hh + 18, 12, '#111827', { sw: 4, stroke: '#4ea8de' });
      o += circ(hw - 16, hh + 40, 7, '#111827', { sw: 3.5, stroke: '#4ea8de' });
      o += rect(-hw + 22, -hh + 16, bw - 44, 42, '#1d3557', { rx: 16, sw: 2.8, stroke: '#4ea8de' });
      o += text(0, -hh + 44, String(t.title ?? 'শুক্রবার-শনিবার · রাত ১২:০০'), { size: 23, fill: '#ffd166' });
      // Dark empty office scene inside bubble
      o += rect(-hw + 24, -hh + 68, bw - 48, bh - 92, '#1e293b', { rx: 18, sw: 2.5, stroke: '#334155' });
      // Window showing night moon + stars
      o += rect(-hw + 44, -hh + 86, 130, 120, '#0f172a', { rx: 8, sw: 2.5, stroke: '#475569' });
      o += circ(-hw + 82, -hh + 116, 16, '#fef08a', { stroke: 'none' });
      o += circ(-hw + 145, -hh + 104, 2.5, '#fff', { stroke: 'none' }) + circ(-hw + 125, -hh + 132, 2, '#fff', { stroke: 'none' });
      // Wall clock showing exact 12:00 AM
      o += circ(160, -28, 38, '#f8fafc', { sw: 3.5, stroke: INK });
      o += line(160, -28, 160, -54, { stroke: '#d62828', sw: 3.5, cap: 'round' });
      o += line(160, -28, 160, -46, { stroke: INK, sw: 4.5, cap: 'round' });
      o += rect(114, 18, 92, 28, '#0f172a', { rx: 6, sw: 2, stroke: '#4ea8de' });
      o += text(160, 38, '12:00 AM', { size: 17, fill: '#00f5d4' });
      // Tired employee silhouette at desk with glowing laptop & coffee mug
      o += rect(-60, 74, 220, 48, '#5a3824', { rx: 6, sw: 2.6, stroke: INK });
      o += circ(10, 16, 22, '#f0c38e', { sw: 2.6, stroke: INK });
      o += path('M -12 8 Q 10 -14 32 8 Z', '#1e242b', { stroke: INK, sw: 2 });
      o += rect(-18, 38, 56, 36, '#4ea8de', { rx: 8, sw: 2.6, stroke: INK });
      // Glowing laptop
      o += path('M 48 74 L 96 74 L 114 36 L 66 36 Z', '#38bdf8', { sw: 2.6, stroke: INK });
      o += ell(22, 46, 86, 48, '#38bdf8', { stroke: 'none', op: 0.14 });
      // Steaming coffee mug
      o += rect(-42, 48, 20, 26, '#f8fafc', { rx: 3, sw: 2.2, stroke: INK });
      const syM = (T * 18) % 14;
      o += path(`M -32 ${44 - syM} q 4 -8 0 -14`, 'none', { stroke: '#e2e8f0', sw: 2.2, op: 0.7 });
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'dream_bubble_pop': {
      const hw = bw / 2, hh = bh / 2;
      const popAt = t.popAt ?? 99;
      const popped = lt >= popAt;
      let o = '';
      if (!popped) {
        const floatY = Math.sin(T * 3.5) * 6;
        o += rect(-hw + 8, -hh + 10 + floatY, bw, bh, '#0f172a', { rx: 36, sw: 0, op: 0.25 });
        o += rect(-hw, -hh + floatY, bw, bh, '#fffdf7', { rx: 36, sw: 5, stroke: '#1d3557' });
        o += circ(hw - 48, hh + 18 + floatY, 12, '#fffdf7', { sw: 3.8, stroke: '#1d3557' });
        o += circ(hw - 20, hh + 38 + floatY, 7, '#fffdf7', { sw: 3.2, stroke: '#1d3557' });
        o += rect(-hw + 22, -hh + 16 + floatY, bw - 44, 40, '#2a9d8f', { rx: 14, sw: 2.6, stroke: INK });
        o += text(0, -hh + 44 + floatY, String(t.header ?? 'রাফির স্বপ্ন ✨'), { size: 22, fill: '#ffffff' });
        o += text(-58, 24 + floatY, String(t.amount ?? '+৳১০,০০০'), { size: 46, fill: '#15803d' });
        // New smartphone dream icon on right
        o += rect(108, -28 + floatY, 64, 108, '#1e293b', { rx: 12, sw: 3.5, stroke: INK });
        o += rect(115, -16 + floatY, 50, 84, '#38bdf8', { rx: 6, sw: 1.8, stroke: INK });
        o += circ(128, -4 + floatY, 6, '#0f172a', { stroke: 'none' }) + circ(142, -4 + floatY, 6, '#0f172a', { stroke: 'none' });
        o += text(140, 48 + floatY, 'NEW', { size: 15, fill: '#ffffff' });
      } else {
        const dt = lt - popAt;
        const burst = clamp(dt / 0.45, 0, 1);
        const fade = clamp(1 - (dt - 0.35) / 0.4, 0, 1);
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI * 2) / 10;
          const r1 = 30 + burst * 90, r2 = r1 + 36;
          o += line(Math.cos(a) * r1, Math.sin(a) * r1, Math.cos(a) * r2, Math.sin(a) * r2, { stroke: '#e63946', sw: 6, cap: 'round', op: fade });
        }
        o += g(path('M -120 -34 L -30 -54 L 0 -86 L 36 -50 L 122 -36 L 78 12 L 116 58 L 24 44 L -12 80 L -44 42 L -116 56 L -74 8 Z', '#ffd166', { sw: 4.5, stroke: '#d62828' })
          + text(0, 16, String(t.popText ?? 'পট! ৳৭০০?!'), { size: 36, fill: '#d62828' }), `scale(${(0.85 + 0.25 * (1 - burst)).toFixed(3)})`, { op: fade });
      }
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'market_downfall': {
      const hw = bw / 2, hh = bh / 2;
      let o = rect(-hw + 8, -hh + 10, bw, bh, '#0f172a', { rx: 28, sw: 0, op: 0.32 });
      o += rect(-hw, -hh, bw, bh, '#fff8f6', { rx: 28, sw: 5, stroke: '#991b1b' });
      o += rect(-hw + 20, -hh + 16, bw - 40, 44, '#991b1b', { rx: 14, sw: 2.5, stroke: INK });
      o += text(0, -hh + 46, String(t.title ?? 'মার্কেটে ডাউনফল!'), { size: 25, fill: '#ffd166' });
      // Chart grid + animated crashing red line
      o += rect(-hw + 26, -hh + 72, bw - 52, bh - 98, '#ffffff', { rx: 14, sw: 2.5, stroke: '#cbd5e1' });
      for (let gy = -40; gy <= 80; gy += 40) o += line(-hw + 40, gy, hw - 40, gy, { stroke: '#e2e8f0', sw: 2 });
      const prog = clamp(lt / 1.4, 0.15, 1);
      const pts = [[-190, -44], [-115, -24], [-65, -48], [0, 8], [72, -10], [156, 78]];
      const nPts = Math.max(2, Math.round(pts.length * prog));
      const dStr = 'M ' + pts.slice(0, nPts).map(p => p.join(' ')).join(' L ');
      o += path(dStr, 'none', { stroke: '#dc2626', sw: 8, cap: 'round', join: 'round' });
      const last = pts[nPts - 1];
      o += path(`M ${last[0] - 18} ${last[1] - 4} L ${last[0] + 6} ${last[1] + 8} L ${last[0] - 6} ${last[1] - 18} Z`, '#dc2626', { stroke: INK, sw: 2 });
      if (t.amount) {
        o += g(rect(-88, -28, 176, 56, '#ffd166', { rx: 12, sw: 3.5, stroke: '#991b1b' }) + text(0, 12, String(t.amount), { size: 34, fill: '#991b1b' }), 'translate(104 68) rotate(-8)');
      }
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'burger_700': {
      const hw = bw / 2, hh = bh / 2;
      let o = rect(-hw + 8, -hh + 10, bw, bh, '#0f172a', { rx: 28, sw: 0, op: 0.30 });
      o += rect(-hw, -hh, bw, bh, '#fffbeb', { rx: 28, sw: 5, stroke: INK });
      o += rect(-hw + 20, -hh + 16, bw - 40, 44, '#d97706', { rx: 14, sw: 2.5, stroke: INK });
      o += text(0, -hh + 46, String(t.title ?? 'মাসে দুইটা বার্গার আরামসে!'), { size: 24, fill: '#ffffff' });
      const drawBurger = (bx, by) => {
        let b = path('M -46 -8 C -46 -38 46 -38 46 -8 Z', '#f59e0b', { sw: 3, stroke: INK });
        for (const sx of [-20, 0, 22]) b += ell(sx, -22, 3, 1.8, '#fef3c7', { stroke: 'none' });
        b += path('M -50 -6 Q -25 4 0 -6 Q 25 4 50 -6 L 48 4 L -48 4 Z', '#22c55e', { sw: 2.4, stroke: INK });
        b += rect(-46, 3, 92, 14, '#78350f', { rx: 6, sw: 2.6, stroke: INK });
        b += path('M -32 3 L -14 14 L 4 3 L 24 14 L 40 3 Z', '#facc15', { sw: 1.8, stroke: INK });
        b += rect(-44, 17, 88, 16, '#fbbf24', { rx: 7, sw: 2.8, stroke: INK });
        return g(b, `translate(${bx} ${by})`);
      };
      o += drawBurger(-150, 28) + drawBurger(-22, 28);
      o += text(58, 40, '=', { size: 44, fill: INK });
      o += rect(88, -4, 148, 66, '#dc2626', { rx: 16, sw: 3.5, stroke: INK });
      o += text(162, 41, '৳৭০০', { size: 36, fill: '#ffd166' });
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'rent_vs_increment': {
      const hw = bw / 2, hh = bh / 2;
      let o = rect(-hw + 8, -hh + 10, bw, bh, '#0f172a', { rx: 28, sw: 0, op: 0.34 });
      o += rect(-hw, -hh, bw, bh, '#0f172a', { rx: 28, sw: 5, stroke: '#ffd166' });
      o += text(0, -hh + 44, String(t.title ?? 'বাস্তব হিসাব বনাম ইনক্রিমেন্ট'), { size: 24, fill: '#ffd166' });
      // Left card: House Rent +2000
      o += rect(-hw + 22, -hh + 66, bw / 2 - 34, bh - 88, '#7f1d1d', { rx: 18, sw: 3, stroke: '#ef4444' });
      o += text(-hw / 2 - 4, -14, 'বাসা ভাড়া', { size: 26, fill: '#fecaca' });
      o += text(-hw / 2 - 4, 42, '+৳২,০০০', { size: 40, fill: '#ffffff' });
      o += path('M -150 66 L -150 96 M -162 78 L -150 64 L -138 78', 'none', { stroke: '#ef4444', sw: 5, cap: 'round' });
      // VS badge
      o += circ(0, 26, 26, '#ffd166', { sw: 3.5, stroke: INK }) + text(0, 35, 'VS', { size: 22, fill: '#0f172a' });
      // Right card: Increment +700
      o += rect(12, -hh + 66, bw / 2 - 34, bh - 88, '#1e293b', { rx: 18, sw: 3, stroke: '#64748b' });
      o += text(hw / 2 + 4, -14, 'ইনক্রিমেন্ট', { size: 26, fill: '#cbd5e1' });
      o += text(hw / 2 + 4, 42, '+৳৭০০', { size: 40, fill: '#94a3b8' });
      o += text(hw / 2 + 4, 86, '(৩ জনের কাজ একা!)', { size: 19, fill: '#fca5a5' });
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'showroom_call': {
      const hw = bw / 2, hh = bh / 2;
      const vib = Math.sin(T * 42) * 4;
      let o = rect(-hw + 8, -hh + 10, bw, bh, '#0f172a', { rx: 30, sw: 0, op: 0.35 });
      o += rect(-hw, -hh, bw, bh, '#0f172a', { rx: 30, sw: 5, stroke: '#22c55e' });
      o += rect(-hw + 22, -hh + 18, bw - 44, 38, '#14532d', { rx: 14, stroke: '#22c55e', sw: 2 });
      o += text(0, -hh + 44, 'INCOMING CALL...', { size: 21, fill: '#4ade80' });
      // Pulsing green phone button on left
      const pR = 38 + 5 * Math.sin(T * 10);
      o += circ(-170, 24, pR + 10, '#22c55e', { stroke: 'none', op: 0.25 });
      o += circ(-170, 24, pR, '#16a34a', { sw: 3.5, stroke: '#ffffff' });
      o += path('M -184 12 C -186 24 -176 38 -160 40 L -154 32 L -162 24 L -168 28 C -172 24 -174 20 -170 16 L -176 8 Z', '#ffffff', { stroke: 'none' });
      o += text(48, 12, String(t.caller ?? 'Luxury Car Showroom'), { size: 30, fill: '#ffffff' });
      o += text(48, 52, String(t.sub ?? 'বসের আর্জেন্ট কল!'), { size: 22, fill: '#ffd166' });
      svg = g(o, `translate(${(x + vib).toFixed(1)} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    case 'luxury_suv_iphone': {
      const hw = bw / 2, hh = bh / 2;
      const shine = (T * 60) % 120;
      let o = rect(-hw + 8, -hh + 10, bw, bh, '#0f172a', { rx: 30, sw: 0, op: 0.36 });
      o += rect(-hw, -hh, bw, bh, '#0f172a', { rx: 30, sw: 5, stroke: '#ffd166' });
      o += rect(-hw + 20, -hh + 16, bw - 40, 44, '#1e293b', { rx: 14, sw: 2.4, stroke: '#d4af37' });
      o += text(0, -hh + 46, String(t.title ?? 'বসের শোরুম শপিং!'), { size: 24, fill: '#ffd166' });
      // Left: White Luxury SUV
      o += rect(-hw + 22, -hh + 70, 390, bh - 92, '#1e293b', { rx: 18, sw: 2.5, stroke: '#334155' });
      o += g(
        path('M -125 22 L -110 -22 L -38 -42 L 64 -42 L 116 -12 L 136 22 Z', '#f8fafc', { sw: 3.5, stroke: INK })
        + path('M -88 -14 L -34 -34 L 18 -34 L 18 -14 Z', '#38bdf8', { sw: 2, stroke: INK })
        + path('M 28 -34 L 62 -34 L 96 -14 L 28 -14 Z', '#38bdf8', { sw: 2, stroke: INK })
        + rect(-132, 16, 264, 14, '#cbd5e1', { rx: 5, sw: 2.5, stroke: INK })
        + circ(-78, 30, 22, '#1e242b', { sw: 3, stroke: INK }) + circ(-78, 30, 10, '#cbd5e1', { sw: 2 })
        + circ(82, 30, 22, '#1e242b', { sw: 3, stroke: INK }) + circ(82, 30, 10, '#cbd5e1', { sw: 2 })
        + rect(120, -2, 16, 10, '#fef08a', { rx: 3, sw: 1.8 }),
        'translate(-124 -8)'
      );
      o += rect(-292, 62, 336, 42, '#16a34a', { rx: 12, sw: 2.8, stroke: '#ffffff' });
      o += text(-124, 91, '৳৬৫,০০,০০০ CASH', { size: 25, fill: '#ffffff' });
      // Right: New iPhone Booked
      o += rect(88, -hh + 70, 230, bh - 92, '#1e293b', { rx: 18, sw: 2.5, stroke: '#334155' });
      o += rect(166, -74, 74, 126, '#0f172a', { rx: 12, sw: 3.5, stroke: '#e2e8f0' });
      o += rect(173, -64, 60, 106, '#38bdf8', { rx: 6, stroke: 'none' });
      o += rect(174, -62, 24, 30, '#1e293b', { rx: 5, stroke: '#94a3b8', sw: 1.5 });
      o += circ(181, -54, 4, '#0f172a', { stroke: '#e2e8f0', sw: 1.2 }) + circ(191, -42, 4, '#0f172a', { stroke: '#e2e8f0', sw: 1.2 });
      o += rect(116, 62, 174, 42, '#2563eb', { rx: 12, sw: 2.8, stroke: '#ffffff' });
      o += text(203, 91, 'iPHONE BOOKED', { size: 19, fill: '#ffd166' });
      // Subtle sparkle star
      o += g(iconSvg('spark', { color: '#ffd166', scale: 1.1 }), `translate(${-270 + shine * 0.2} -56)`);
      svg = g(o, `translate(${x} ${y}) scale(${(ps * sc).toFixed(3)})`, { op });
      break;
    }

    default: return { svg: '', box: null };
  }
  return { svg, box };
}

function drawOverlays(specs, W, H, lt, T, dur, safeCtx = {}) {
  if (!specs) return '';
  const list = Array.isArray(specs) ? specs : [specs];
  const ctx = { W, H, bubbleRects: [], headTops: [], hasSubtitles: false, ...safeCtx, placed: [] };
  let out = '';
  for (const raw of list) {
    const resolved = resolveSpec(raw);
    const { svg, box } = renderTemplate(resolved, W, H, lt, T, dur, ctx);
    out += svg;
    if (box) ctx.placed.push(box);
  }
  return out;
}

const TEMPLATES = ['badge', 'meter', 'stamp', 'counter', 'converter', 'radar', 'chat_popup', 'card', 'sticker', 'alert_btn', 'avatar_box', 'symbol', 'siren', 'flashback_bubble', 'skill_pile', 'parachute_money', 'air_dinner', 'family_hearts', 'robot_shutdown', 'superman_stamp', 'biodata_card', 'globe_income_pop', 'wifi_road_bubble', 'bank_offline_pop', 'makeup_fuchka_receipt', 'extra_income_bribe', 'salary_math_split', 'lungi_recharge_bubble', 'clock_taka_pop', 'ear_hold_bubble', 'seen_chat_pop', 'fb_story_phone', 'order_menu_pop', 'bill_math_pop', 'fare_popup', 'missed_call_clock', 'koy_ki_pop', 'messi_gf_pop', 'three_kids_pop', 'diamond_glow', 'midnight_office_bubble', 'dream_bubble_pop', 'market_downfall', 'burger_700', 'rent_vs_increment', 'showroom_call', 'luxury_suv_iphone'];

module.exports = { drawOverlays, renderTemplate, resolveSpec, placeSafe, hackerAvatar, iconSvg, PRESETS, TEMPLATES };
