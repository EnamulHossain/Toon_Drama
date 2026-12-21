# Directing playbook — shot recipes & pacing

Two directing modes are supported:
1. **Part A — Modern `screenplay.json` recipes (`--play`, recommended)** — works with text-only scripts, **`.srt` subtitles**, or **ElevenLabs/Whisper `.json`** timestamps (`lines: [first, last]`).
2. **Part B — Classic `storyboard.js` recipes (`--storyboard`)** — hand-coded frame-accurate recipes from `examples/episode1/storyboard.js`.

---

## Part A: Screenplay directing recipes (`--play` / `screenplay.json`)

### A1. Opening establisher → hero introduction (with voice/SRT `lines`)
Open every scene `wide` so the audience feels the place, then cut/push to `medium` on the main speaker or show an `insert` card:
```jsonc
{
  "location": "bari",
  "time": "morning",
  "mood": "theme",
  "cast": ["rakib@center"],
  "beats": [
    { "by": "narrator", "lines": [0, 1], "shot": "wide", "move": "push" },
    { "by": "rakib", "lines": [2, 2], "shot": "medium", "emotion": "worried", "do": ["think:rakib"] }
  ]
}
```

### A2. Cinematic dialogue rhythm (Two-shot → OTS → Shot / Reverse-Shot → Close-up)
Avoid keeping the whole conversation in one static `wide` frame. Start `two`, alternate `medium` or **`ots` (over-the-shoulder)** between speakers, and land on `close` at emotional peaks:
```jsonc
"beats": [
  { "by": "boss", "say": "আপনার ফাইলটা দেখলাম।", "shot": "two", "emotion": "neutral", "do": ["sit:boss", "sit:rakib"] },
  { "by": "rakib", "say": "স্যার, আমি কাজটার জন্য প্রস্তুত।", "shot": "ots", "ots": "boss", "emotion": "determined" },
  { "by": "boss", "say": "কিন্তু অভিজ্ঞতা তো কম।", "shot": "medium", "emotion": "annoyed", "do": ["shake_head:boss"] },
  { "by": "rakib", "say": "একবার সুযোগ দিন স্যার…", "shot": "close", "emotion": "worried", "pause": 0.7 }
]
```
*(In `office`, `boss_cabin`, `doctor_chamber`, and `conference_room`, seated characters (`sit:id`) automatically sit behind foreground desks/tables.)*

### A3. Inner thoughts, anger bursts, whispers & phone bubbles (`style` / auto-bubble)
Bubbles adapt automatically from emotion & action, or can be set manually via `"style"`:
- `"do": ["think:salma"]` or `"style": "thought"` → soft scalloped **thought cloud**.
- `"emotion": "angry"` / `"shocked"` or `"style": "angry"` → **spiky high-energy outline**.
- `"do": ["phone:id"]` / `"do": ["scroll_phone:id"]` or `"style": "phone"` → **blue tech/dashed border**.
- `"emotion": "shy"` / `"scared"` or `"style": "whisper"` → **soft dashed whisper bubble**.

### A4. Silent breathing room (`pause` & reaction beats)
Great Bangla drama lives in pauses! After bad news, heartbreak, or a harsh taunt, add `"pause": 0.7..1.2` on the line OR a dedicated silent reaction beat (`"dur": 1.6..2.2`, `"face": { "hero": "sad" }`, `"fx": { "hero": ["sweat_drop"] }`).

### A5. Memory / flashback (`memory: true`)
Use warm gold flash transitions + `memory` music bed:
```jsonc
{ "location": "nodighat", "time": "golden", "mood": "memory", "memory": true, "transition": "white",
  "cast": ["rakib@820", "ma@1080"],
  "beats": [
    { "by": "ma", "say": "মন খারাপ করিস না বাবা।", "shot": "two", "emotion": "love", "do": ["hug:ma,rakib"] }
  ]
}
```

### A6. Walking / commute montage (`3840px` stages + `follow`)
```jsonc
{ "location": "main_road", "time": "dusk", "weather": "rain", "mood": "sad",
  "cast": ["rakib@1300"],
  "beats": [
    { "by": "narrator", "lines": [8, 9], "shot": "wide", "move": "follow", "do": ["walk:rakib>2450"] }
  ]
}
```

### A7. Midnight suspense & lighting twist (`lamp_on`, `lamp_off`, `cam_shake`)
```jsonc
{ "location": "room", "time": "night", "mood": "tense", "transition": "dip",
  "cast": ["hero@760", "stranger@off"],
  "beats": [
    { "do": ["lie:hero", "sleep:hero"], "dur": 1.5, "shot": "wide", "sfx": ["phone@0.4"] },
    { "by": "hero", "say": "কে ওখানে?!", "shot": "close", "emotion": "shocked", "move": "cam_shake",
      "do": ["wake:hero", "lamp_on", "prop:door_open", "enter_right:stranger>1280"], "sfx": ["stinger@0.1"] }
  ]
}
```

### A8. YouTube (`16:9`) vs Shorts / Reels (`9:16` `--vertical`) pacing
- **`16:9`:** Longer meditative pauses (`0.6–1.2s`), rich `wide` establishers, split `two` shots (`~350–500px` apart). Use `--thumb` to auto-generate a `1920×1080` YouTube thumbnail JPG and auto-exported `.srt`, `.vtt`, and `_chapters.txt`.
- **`9:16` Shorts/Reels (`--vertical`):** Faster cut rhythm (`1.5–3.5s` beats), keep dialogue partners close (`~280–420px`), favor `medium`, `ots`, and `close` shots, and use `"shot": "wide"` sparingly for quick location context.

### A9. Fast Action Chase (`run`, `facing: "back"`, custom `ease`)
```jsonc
{
  "location": "village_paddy_path",
  "time": "golden",
  "grade": "golden_drama",
  "cast": ["rafi@360", "salma@1160", "extra@1480@back"],
  "beats": [
    { "by": "rafi", "say": "দাঁড়াও সালমা, আমি আসছি!", "do": ["run:rafi>940"], "facing": { "salma": "back" }, "ease": "snappish", "shot": "wide" },
    { "by": "salma", "say": "তাড়াতাড়ি এসো!", "do": ["turn:salma>rafi"], "facing": { "salma": "3/4L" }, "ease": "overshoot", "shot": "two" }
  ]
}
```
*(Notice `"extra@1480@back"` places background bystanders in 2.5D perspective at `0.84x` scale behind the main actors; use `@front` for closer foreground staging.)*

### A10. Split-screen phone call (`split` + `splitLoc`)
```jsonc
{
  "location": "city_street",
  "time": "night",
  "grade": "cool_thriller",
  "cast": ["rafi@600", "salma@1300"],
  "beats": [
    { "by": "salma", "say": "হ্যালো রাফি, তুমি কি রাস্তায় আছো?", "split": ["rafi", "salma"], "splitLoc": ["city_street", "modern_living_room"], "emotion": "worried" }
  ]
}
```
*(Automatically splits 16:9 side-by-side or 9:16 top-and-bottom, dims the quiet caller, and anchors the speech bubble over the speaking caller.)*

### A11. Atmospheric Particles, Color Grades & Dynamic Props (`--editor`)
- **Weather/Atmosphere & Contrast-Safe Grading:** Override scene/beat `particles` (`["snow"]`, `["steam"]`, `["fireflies", "dust"]`, or `false`). Use `grade: "cool_thriller"` for foggy night mysteries (split-tone multiply shadows + screen highlights keep faces clear while `groundFogBand` stays below knee level), and `"golden_drama"` for warm dramatic payoffs. Use `hold:id:flashlight` / `hold:id:torch` for hand-locked directional beams; let hurricane lanterns glow naturally with radial `softGlow`.
- **Auto Cinematography & Thumbnails:** Physical confrontations (`snatch`, `grab_shoulder`, `give`) auto-cut to 1.45× `hands_prop` punch-ins; `descend`/`fall`/`faint` use high-angle cuts and `climb_out`/`step_up`/`ascend` use low-angle cuts; 2+ consecutive empty/VO descriptive beats automatically cycle `wide_establish → detail_pan → close_corner → reverse_wide` (opt out with `cinematography: false`). Pass `--thumb` to auto-select the highest-scoring thumbnail via `engine/thumb.js`.
- **Animated Stage Props (`42` built-in):** Add `"do": ["prop:ecg_monitor", "prop:iv_drip"]` (hospital), `"prop:pot_boil"` (kitchen), `"prop:kite_fly"` / `"prop:rainbow_arc"` (outdoors), `"prop:lightning_flash"` (storm), or `"hold:id:umbrella"` in `weather: "rain"`.
- **Interactive Tuning:** Run `node <SKILL>/engine/make.js --editor --play screenplay.json --out output` to drag character positions on canvas, scrub the audio waveform, tweak `grade`/`shot`/`emotion`, and re-render only edited shots via the shot-level cache (default **24 fps**).

---

### A12. Coming home through the door, sitting on a seat
```jsonc
{ "location": "uthan", "time": "dusk", "cast": ["baba@1300", "rakib@off"],          // uthan: type "courtyard" (has a door)
  "beats": [
    { "do": ["sit:baba:stool", "enter:rakib:door>760:tired"], "dur": 4, "shot": "wide" },
    { "by": "baba", "say": "কী হলো বাবা?", "emotion": "worried", "do": ["stand:baba"], "face": { "rakib": "sad" }, "shot": "two", "on": ["rakib", "baba"] }
  ] }
```

### A13. Consoling, a change of feeling inside one line, listeners' reactions
```jsonc
{ "by": "baba", "say": "চিন্তা করিস না, সব ঠিক হয়ে যাবে।", "emotion": "worried",
  "do": ["console:baba:rakib"], "face": { "rakib": "sad>happy@0.6" }, "shot": "two", "on": ["rakib", "baba"], "pause": 0.6 },
{ "by": "chacha", "say": "ছেলে এখনো বেকার?", "emotion": "smug",
  "do": ["point:chacha>baba", "react:baba:flinch:0.4", "react:rakib:eyes_down:0.6"], "shot": "medium", "on": "chacha" }
```

### A14. Travel by vehicle (use a `3840` location; `>off` leaves the picture)
```jsonc
{ "location": "rasta", "time": "day", "cast": ["majhi@off", "rakib@1500"],          // rasta: type "road"
  "beats": [
    { "do": ["walk:rakib>1900"], "dur": 2, "shot": "full", "on": "rakib" },
    { "do": ["ride:majhi,rakib:rickshaw>3200"], "dur": 6, "shot": "full", "on": ["majhi", "rakib"], "sfx": ["bell@0.5"] }
  ] }
```

### A15. Money, a gift, shame: show the noun of the line
```jsonc
{ "by": "baba", "lines": [19, 19], "do": ["give:baba>rakib:money", "react:rakib:eyes_down:0.7"], "shot": "two", "on": ["baba", "rakib"] },
{ "by": "narrator", "lines": [24, 24], "insert": { "type": "money", "value": "২০" } }
```

### A16. What goes wrong most often
- Too many actions in a short line: a walk or a sit needs 1.5–3 s. Put the movement in a silent beat before (`dur`), or `pause` after.
- A speaker who is not in the picture: add them to `cast` (`@off` + `enter`) or use `split`.
- Two people on one spot: give different `cast` positions, at least 250 apart.
- `enter:a:door` / `sit:a:sofa` in a place without one: check `environment-design.md` §9.
- Always finish with `node <SKILL>/engine/make.js --check --play screenplay.json`, then look at the stills.

---

## Part B: Classic `storyboard.js` recipes (`--storyboard`)

Copy-paste recipes from `examples/episode1/storyboard.js`. `PR` = project, `A` = `PR.A`, `actor` = `PR.actor`, `sbub` = `PR.sbub`, `shot` = `PR.shot`. Times inside `kf` can be `c.lt` (shot-local) or `c.ta` (voice time).

### 1. Opening / introducing the hero
```js
shot(A(0), A(5.4), (c) => {
  const cm = kf(c.lt, [[0, { x: 960, y: 540, z: 1.0 }], [5.4, { x: 1090, y: 660, z: 1.42 }]]);
  let s = S.village({ time: 'morning' });
  s += actor(K.RAKIB, { expr: c.ta > 4.6 ? 'sad' : 'neutral' }, c, 1100, 965, 1.45);
  if (c.ta > 1.5) s += g(rect(-120, -40, 240, 80, '#fbf9f3', { rx: 10, sw: 3 }) + text(0, -2, 'রাকিব', { size: 34 }) + text(0, 28, '২৬ বছর', { size: 22, fill: '#b8452f' }), `translate(870 610) scale(${pop(c.ta, 1.5)})`);
  return cam(s, cm);
}, { type: 'fade', d: 0.8 });
PR.sfx('pop', A(1.5)); PR.sfx('birds', A(0) - 2.5, A(5.4));
```

### 2. Two-person dialogue
```js
shot(A(11.46), A(16.74), (c) => {
  const cm = kf(c.ta, [[11.46, { x: 1050, y: 560, z: 1.18 }], [14.7, { x: 1060, y: 560, z: 1.2 }], [15.3, { x: 1460, y: 520, z: 1.62 }]]);
  let s = S.room({ clock: [8, 7], doorOpen: 1 });
  s += actor(K.RAKIB, { sit: true, noShadow: true, expr: 'worried', look: 1 }, c, 600, 810, 1.5, 1);
  s += actor(K.BABA, { spk: 1, expr: 'worried', look: -1, poseL: c.ta < 12.6 ? 'chin' : [45, 75] }, c, 1610, 960, 1.5, 2);
  s += sbub(7, c, 1580, 440, { tail: 30 }) + sbub(8, c, 1550, 470, { tail: 50, size: 30 });
  return cam(s, cm);
});
```

### 3. Montage & walking shots
```js
const x = kf(c.lt, [[0, 980], [1.8, 1340]], (t) => t), ph = c.T * 9;
s += actor(K.RAKIB, { walk: ph, poseL: [12 + 14 * Math.sin(ph), 6 + 14 * Math.sin(ph)], poseR: 'hold', propHand: 'R', propSvg: S.fileFolder(-10, 4, 0.9) }, c, x, 960, 1.35);
return cam(s, { x: x - 60, y: 640, z: 1.3 });
```

### 4. Memory / phone / interview / split-screen notes
- **Flashback:** `shot(..., (c) => { … return cam(s, cm) + memoryFX(); }, { type: 'white', d: 0.7 })` + `PR.mood(..., 'memory')`.
- **Silent sadness / sigh:** `const sigh = clamp((c.ta - 34.7) / 1.0);` -> drive `lookY`, `lidAdd`, `headDy`.
- **Phone scroll insert:** `S.phoneFrame(S.feed(scroll, c.T))` or `S.incomingCall`.
- **Split-screen phone call:** `panel(left, cam, 0) + panel(right, cam, 960)`.
- **Twist & shock:** slow push `1.2 -> 1.95` + `tintFX('#5a0c0c', 0.25 * k)` + `heartbeat`, then `0.3s` snap zoom + `cam` shake + `surprised` + `noBlink` + `stinger`/`slip` SFX.

### Music map used in episode 1
`theme` (intro) → `memory` (flashback) → `sad` → `sparse` (night, taunt) → `swell` (tears) → `light` (interview) → `sad` (rejection) → `tense` (phone call to end) → theme reprise on end card.
