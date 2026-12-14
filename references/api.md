# API reference (engine/)

All coordinates are in a **1920×1080 scene** (the road scene is 3840 wide). Characters stand with their
**feet at (x, y)**; an adult at scale 1 is ~300 units tall, head radius 61. Typical scales: 1.3–1.6 for
full-body shots (feet at y≈960–1000), 2.2–2.5 with feet off-screen (y≈1200–1320) for close-ups.

## framework.js

```js
const F = require('<SKILL>/engine/framework');
const { L, S, K, C, g, rect, text, line, ell, circ, path, character, kf, cam, sm, eio, eout, ein, lin, back,
        clamp, pop, memoryFX, darkFX, tintFX, silhouette, panel, card, bub, wrap, validate } = F;
```

### project(opts) → PR
| opt | meaning |
|---|---|
| `baseDir` | folder that relative paths are resolved against (use `__dirname`) |
| `transcript` | JSON path/object (ElevenLabs dialogue, ElevenLabs STT, Whisper, or `[{speaker,start,end,text}]`) |
| `voice` | voice-over path |
| `gaps` | `[[voiceTime, seconds], …]` silences inserted into the voice. Keep `[0, 3]` for the title card |
| `audioEnd` | voice end (default = last word + 0.25) |
| `tail`, `card` | hold after the last word (1.4), end-card length (3.6) |
| `narrator` | speaker id that gets bottom subtitles (or `null`) |
| `dialogue` | sentence indexes of the narrator spoken on screen (bubbles instead of subtitles) |
| `fix` | `[[from, to], …]` display text replacements (English words → Bangla etc.) |

`PR` gives you:
- `PR.A(voiceTime)` → video time (adds all gaps before it). **Use it for every shot boundary.**
- `PR.gapStart(gapVoiceTime)` → video time where that inserted gap begins (`A(t)` = gap end).
- `PR.audioAt(T)` → `{ta, gap}` voice time at video time T.
- `PR.SENTS[i]` → `{spk, s, e, t, tag?}` sentences (voice time). `PR.WORDS` word list.
- `PR.TOTAL` → full video length. `PR.AUDIO_END`, `PR.TAIL`, `PR.CARD`.
- `PR.shot(start, end, draw, tin?, name?)` — add a shot. `draw(ctx)` returns an SVG string.
  `ctx = { T: video time, lt: time inside this shot, ta: voice time, gap: inside an inserted gap }`.
  `tin` = transition into this shot: `{type: 'fade'|'dip'|'white'|'wipe', d: seconds}`; omit for a cut.
  Shots must be contiguous: first starts at 0, each starts where the previous ends, last ends at `PR.TOTAL`.
- `PR.actor(preset, overrides, ctx, x, y, scale, seed)` — draws an acting character (blink, breathing,
  lip-sync when `overrides.spk` is set, talk head-bob, preset scale, auto-silhouette for STRANGER).
  Use a different `seed` per character so blinks don't sync.
- `PR.sbub(i, ctx, x, y, {lines, size=34, tail=0, hold=0.45, w, maxChars})` — speech bubble for sentence `i`,
  tail tip at (x, y) (put y ≈ 40–80 units above the head top). Auto-wraps long lines into 2; or pass `lines`.
- `PR.mood(t0, t1, mood, vol=1)` — music bed: `theme | sad | memory | sparse | swell | light | happy | tense | none`.
- `PR.sfx(type, t0, t1?, extra)` — `birds(t0,t1,{density,vol})`, `ticks(t0,t1,{rate,vol})`, `phone(t0,t1)`,
  `heartbeat(t0,t1)`, `rain(t0,t1)`, `stamp`, `pop`, `coins`, `click`, `stinger`, `slip`, `knock`, `whoosh`.
  A whoosh is added automatically on dip/white/wipe transitions and a stinger on the end card.
- `module.exports = PR;` at the end of the storyboard.

### Camera & timing
- `kf(t, [[t0, v0], [t1, v1], …], ease=eio)` — keyframes; values are numbers or objects `{x, y, z}`. Clamps outside the range.
- `cam(svg, {x, y, z}, shake=0, T=0, sceneW=1920, sceneH=1080)` — centres scene point (x, y) at zoom z, clamped
  so the frame never leaves the scene. Shake = pixels of jitter (shock moments).
- Easing: `sm` (smoothstep), `eio` (ease in-out cubic), `eout`, `ein`, `lin`, `back` (overshoot, for pops), `pop(t, t0, dur)`.
- Overlays (screen space, add after `cam(...)`): `memoryFX(k)` warm dreamy edges, `darkFX(k)` cool dim,
  `tintFX(color, k)`, `S.nightTint(strength, lampX, lampY)` (inside the scene, before `cam`).
- `silhouette(svg, rim=true)` — black figure with warm rim light. `panel(sceneSvg, {x,y,z}, 0|960)` — split-screen half.
- `card(lt, title, sub)` — title / end card.

## lib.character(o) — parameters

Body & head
| param | values |
|---|---|
| `skin` | hex. Presets: `C.skin #f0c38e`, `C.skinOld #e7b985`, darker `#e3ad78`, `#d9a06c` |
| `R` | head radius (61 adult, 56–58 child, 63–65 big man) |
| `headShape` | `round` (default) · `squircle` (rounded square) · `egg` |
| `torsoW`, `torsoBW` | shoulder / hip width (46 child … 64 heavy) |
| `old` | wrinkles |
| `blush` | pink cheeks |
| `stubble` | jaw shadow |
| `eyeSize` | 1 default, 1.08 child |
| `browColor`, `hairColor` | hex |

Hair & headwear
| `hair` | `sidePart`, `flat`, `short`, `curly`, `bald` (grey side tufts), `pigtails`, `braid` (long braid over chest) |
| `volume` | hair volume 0.95–1.15 |
| `headwear` | `tupi` (white prayer cap), `headband` (red-white gamchha), `keffiyeh`, `hijab`, `hijabOld` (+`bun`, `bunColor`), `cap` (`capColor`) |
| `hijabColor`, `frontHair`, `ribbon` | hex |
| `beard` | `grey` (long old-man beard), `black` (+`beardLen`) |
| `mustache` | `handlebar`, `thin`, `grey` |
| `glasses` | true |

Clothes
| `top` | shirt / panjabi colour · `sleeve` (hex or `'skin'` for sleeveless) |
| `topLen` | long garment length from the floor (66 panjabi, 40 kameez, 14 long dress, 48 thobe); `flare` widens the hem |
| `topDetail` | `collar` (+buttons), `placket`, `ganji`, `sash` (+`sash` colour), `buttons` |
| `tie`, `collar`, `vest` (open koti/blazer), `pocket`, `badge` | |
| `bottom` | `lungi` (+`lungi` colour, `lungiLen`), `shorts` (+`shorts`), `skirt` (+`skirt`, `border`), `pajama` (+`pajama` — trousers) |

Acting (change per shot)
| `expr` | `neutral happy sad angry talking surprised crying smug worried sleepy` |
| `exprOverride` | `{mouth, lid, brow:[inner, outer], tears, eye}` — mouth: `line smile frown tight wavy smirk o open mid cry` |
| `look`, `lookY` | pupils −1…1 (left/right), −1…1 (up/down) |
| `lidAdd` | extra eyelid closure (tired/sad 0.2–0.4) |
| `headDy`, `headDx`, `headTilt` | head offset (lower the head for shame), tilt in degrees |
| `poseL`, `poseR` | arm pose name or `[upperAngle, foreArmAngle]` in degrees from straight down (+ = outward). Names: `down hold point wave phone akimbo chin pray shrug fold` |
| `sit` | sitting (seat ≈ 64 units above feet; put feet at seatY + 64·scale) |
| `walk` | walk phase (radians) — animate with `ctx.T * 6…9` and swing arms with numeric poses |
| `prop` | `passport bag cloth baby phone stick` (held between hands) |
| `propSvg`, `propHand` | any SVG drawn at the hand: `'R'`, `'L'`, `'C'` (between hands). Use `S.fileFolder`, `S.phoneSmall`, `S.taka`… |
| `noShadow`, `noBlink`, `noSilhouette` | |

Other drawing: `L.characterBack(o)` (back view, for over-the-shoulder), `L.head(o, R, L.EXPR.sad)` (head only),
lying down = `g(character(o), 'translate(x y) rotate(-90) scale(s)')`.

## scenes.js (S.*) and lib scenes (L.*)

| call | scene |
|---|---|
| `S.village({time: 'morning'|'day'|'golden'|'dusk'})` | mud house, thatched roof, teal door, banana & coconut trees, haystack, goats. Ground line y≈642, feet y≈965 |
| `S.room({night, clock:[h,m], lantern, doorOpen, doorGlow, doorInside, beams, flick})` | bedroom: window, calendar, wall clock (1060,230), shelf, gamchha on rope, chouki bed (160–880, top y=700), table + lantern (1250,690), door (1500–1750, 330–800). Floor y=800. Add `S.nightTint(1, lampX, lampY)` for night |
| `S.road({dusk, sunX})` | 3840 wide village road at sunset/dusk, tea stall, electric poles. Feet y≈1010. Pass `bw=3840` to `cam` |
| `S.examHall(T)` | blackboard "নিয়োগ পরীক্ষা", ceiling fans (rotate with T). Use rows of `S.desk(x, y, w)` in front of seated candidates |
| `S.corridor({clock, doorOpen})` | office corridor, windows, door "ইন্টারভিউ কক্ষ" (1420–1720), bench top y=720, clock (1200,200) |
| `S.office()` + `S.deskFront(x, y, w)` | interview room: blinds, bookshelf, poster, plant; draw the desk after the person behind it |
| `S.alley(T)` | night alley, brick wall, flickering street-light cone at x≈1150 |
| `L.sceneField()`, `L.sceneDesert()`, `L.sceneCargo()`, `L.sceneMember()`, `L.sceneHospital()` | paddy field, Saudi desert camp, airport cargo, tin house with sign, maternity ward |
| `S.phoneFrame(inner, {bg})` + `S.feed(scroll, T)` / `S.incomingCall(T, {accepted})` | big phone in the middle of the screen (520×980 screen) |
| `S.titleCard(t, title, sub)` | title / end card |

Props: `S.wallClock(x,y,r,h,m)`, `S.chouki(x,y,w)`, `S.door(...)`, `S.taka(x,y,scale,'১০০','#8ea6c9')`
(20 taka `#e0a85c`), `S.fileFolder(x,y,s)`, `S.phoneSmall(x,y,s,lit,rot)`, `S.bike(x,y,s,color)`,
`S.lantern(x,y,s,lit)`, `L.goat(x,y,s,color,flip)`, `L.coconut(...)`, `L.banana(...)`, `L.haystack(...)`,
`L.mudHouse(cx, groundY, s, {tin, thatch, wall, door})`, `L.tinHouse(cx, groundY, s, sign)`.

Low-level SVG helpers: `g(inner, transform, {op, clip, mask, filter})`, `rect(x,y,w,h,fill,{rx,sw,stroke,op})`,
`circ`, `ell`, `line`, `path(d, fill, opts)`, `text(x, y, str, {size, fill, anchor, w})` — all colours hex,
outline default `#2b211b` 3 px.

## Story-driven modules (v2)

```js
const { loadStory } = require('<SKILL>/engine/story');      // story.json -> { chars, bySpeaker, locations, scenes, narrator, titleCard, endCard }
const ST = loadStory('story.json', __dirname);
ST.chars.mitu            // drawing params for PR.actor(ST.chars.mitu, {...acting}, c, x, y, scale)
const E = require('<SKILL>/engine/envs');
const k = E.kit({ type: 'kitchen', time: 'day', weather: 'rain', extras: ['cat'] });
k.draw(c)                // full scene SVG incl. time/weather overlay (put it inside cam())
k.floor, k.sc, k.slots   // actor feet y, actor scale, good x positions;  k.bw = scene width (3840 for road/city)
const { animal } = require('<SKILL>/engine/animals');
animal({ species: 'cow', color, spots, t: c.T, seed, flip: -1, expr: 'happy', mouth: true, walk: c.T * 6 })  // feet at 0,0
const { design } = require('<SKILL>/engine/designer');
design({ gender: 'female', age: 'elder', headwear: 'ghomta', outfit: { type: 'saree' } })  // spec -> params
require('<SKILL>/engine/auto').build({ story, voice, transcript, baseDir })   // full auto storyboard (returns PR)
```
New `lib.character` params: `lashes`, `lips`, `bindi`, `nosePin`, `earrings`, `freckles`, `niqab`, `orna` (scarf colour),
`coat` + `coatLen`, hair `long|bob|bun|lowbun|ponytail` (+`hairLen`, `fringe`), headwear `mathal|hat`.
