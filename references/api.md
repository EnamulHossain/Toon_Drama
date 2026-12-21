# API reference (engine/)

For writing a film you need `screenplay.md`, not this file. Read this to hand-code a storyboard or to change the engine.

## Which file does what
| file | job |
|---|---|
| `make.js` | command line: `--start --check --design --play --auto --storyboard --editor --stills` |
| `transcript.js` | reads every transcript format, merges JSON + SRT, splits into numbered sentences |
| `start.js` · `check.js` | draft screenplay from a voice · mistakes before rendering |
| `play.js` | screenplay director: timing, staging, camera, bubbles, subtitles, sound |
| `actions.js` | the `do` words → a timeline per character; `VERBS` is the full list |
| `motion.js` · `physics.js` | poses, walking cycles, joint solving, vehicles' riding poses · deterministic 2D physics (anticipation, gravity/bounce, load tilt, spring lag, vehicle coupling, crowd push) |
| `lib.js` · `profile.js` | drawing people (front, 3/4, back) · side view |
| `designer.js` · `cast_presets.js` | character spec → drawing · ready characters |
| `envs.js` · `anim_props.js` · `scenes.js` | locations and their doors/seats · moving props · classic sets |
| `props.js` · `animals.js` · `vehicles.js` | things held · animals · cycle, rickshaw, boat |
| `framework.js` | project, shots, camera, lip-sync, bubbles |
| `render.js` · `audio.py` | frames → video · music, ambience, effects, mix |
| `catalog.js` | every action with a Bangla name and a demo (editor picker, `assets/motion_reference/actions/`) |
| `tools/` | `inspect` (sentence numbers) · `design` · `editor` · `poses` (reference pictures) · `analyze_voice` · `refdocs` (lists in these files) |

**Adding to the engine:** a new action → `actions.js` (and `motion.js`), `catalog.js`, the table in `screenplay.md`, then `node engine/tools/poses.js --actions --only <name>`.
A new location → `envs.js` (with its doors and seats). Then `node engine/tools/refdocs.js` and `node engine/tools/refdocs.js --check`.

All coordinates are in a **1920×1080 scene** (road/city/wide scenes are 3840 wide; `--vertical` renders a cropped **1080×1920** 9:16 portrait frame). Characters stand with their
**feet at (x, y)**; an adult at scale 1 is ~280 units tall, realistic oval head radius 30 (1:6 human proportion with visible neck, sloped shoulders, and human-shaped limbs). Typical scales: 1.3–1.6 for
full-body shots (feet at y≈960–1000), 2.2–2.5 with feet off-screen (y≈1200–1320) for close-ups.

## framework.js

```js
const F = require('<SKILL>/engine/framework');
const { L, S, K, C, g, rect, text, line, ell, circ, path, character, kf, cam, sm, eio, eout, ein, lin, back,
        cubicBezier, easeBy, clamp, pop, memoryFX, darkFX, tintFX, gradeFX, silhouette, panel, card,
        bub, wrap, subtitleBox, validate, W, H } = F;
```

### project(opts) → PR
| opt | meaning |
|---|---|
| `baseDir` | folder that relative paths are resolved against (use `__dirname`) |
| `transcript` | JSON or SRT/VTT path/object (ElevenLabs dialogue, speech-to-text or text-to-speech, Whisper, or `[{speaker,start,end,text}]`) |
| `srt` | second file: its spelling is put on the word times of `transcript` |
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
- `PR.TOTAL`, `PR.AUDIO_END`, `PR.TAIL`, `PR.CARD`, `PR.OUT_W`, `PR.OUT_H`, `PR.vertical` — full video length & output canvas dimensions (`1920×1080` or `1080×1920`).
- `PR.mouthOf(spk, ta, gap)` — active lip-sync viseme (`'line'|'mid'|'open'|'o'|null`), reading RMS/FFT + transcript phoneme `visemes.json` (via `BANGLA_TOON_VISEMES`) when available, or falling back to word-level sinusoidal estimation.
- `PR.shot(start, end, draw, tin?, name?)` — add a shot. `draw(ctx)` returns an SVG string.
  `ctx = { T: video time, lt: time inside this shot, ta: voice time, gap: inside an inserted gap }`.
  `tin` = transition into this shot: `{type: 'fade'|'dip'|'white'|'wipe', d: seconds}`; omit for a cut.
  Shots must be contiguous: first starts at 0, each starts where the previous ends, last ends at `PR.TOTAL`.
- `PR.actor(preset, overrides, ctx, x, y, scale, seed)` — draws an acting character (blink, breathing,
  lip-sync when `overrides.spk` is set, talk head-bob, preset scale, auto-silhouette for STRANGER).
  Use a different `seed` per character so blinks don't sync.
- `PR.subtitle(T)`, `PR.sentAlpha(i, T)` — the narrator's subtitle at T · how visible sentence i is (never runs into the next).
- `PR.sbub(i, ctx, x, y, {lines, size=34, tail=0, hold=0.45, w, maxChars})` — speech bubble for sentence `i`,
  tail tip at (x, y) (put y ≈ 40–80 units above the head top). Auto-wraps long lines into 2; or pass `lines`.
- `PR.mood(t0, t1, mood, vol=1)` — music bed: `theme | sad | memory | sparse | swell | light | happy | tense | none`.
- `PR.sfx(type, t0, t1?, extra)` — `birds(t0,t1,{density,vol})`, `ticks(t0,t1,{rate,vol})`, `phone(t0,t1)`,
  `heartbeat(t0,t1)`, `rain(t0,t1)`, `water`, `traffic`, `murmur`, `crickets`, `wind`, `steps`, `step_hit`, `stamp`, `pop`, `coins`, `click`, `stinger`, `slip`, `knock`, `whoosh`, plus 35+ animal calls (`moo`, `bleat`, `rooster`, `cluck`, `bark`, `caw`, `quack`, `meow`, `roar`, `howl`, `neigh`, `bray`, `trumpet`, `oink`, `chirp_song`, `squawk`, `cuckoo`, `hoot`, `coo`, `eagle_cry`, `peacock_call`, `honk`, `gobble`, `peep`, `croak`, `hiss`, `buzz`, `mosquito_buzz`, `scuttle`, `flutter`, `chatter`, `squeak`, `sonar_squeak`, `dolphin_click`, `whale_song`, `seal_bark`, `splash`). Supports stereo `pan` (−1…1) inside `extra`.
- `PR.audio.acoustics` — `[{ t0, t1, room: 'indoor'|'hall'|'street'|'outdoor' }]` room reflections & EQ applied by `audio.py`.
- `module.exports = PR;` at the end of the storyboard.

### Camera & timing
- `kf(t, [[t0, v0], [t1, v1], …], ease=eio)` — keyframes; values are numbers or objects `{x, y, z}`. Clamps outside the range.
- `cam(svg, {x, y, z}, shake=0, T=0, sceneW=1920, sceneH=1080, outW=W, outH=H)` — centres scene point (x, y) at zoom z, clamped so the frame never leaves the scene. Shake = pixels of jitter (shock moments).
- Easing: `sm` (smoothstep), `eio` (ease in-out cubic), `eout`, `ein`, `lin`, `back` (overshoot, for pops), `pop(t, t0, dur)`, **`cubicBezier(x1, y1, x2, y2)`**, and **`easeBy(spec)`** (supports preset names `sm`, `eio`, `eout`, `ein`, `lin`, `back`, `snappish`, `gentle`, `dramatic`, `overshoot` or 4-number `[x1, y1, x2, y2]` array).
- Overlays (screen space, add after `cam(...)`): `memoryFX(k, w, h)` warm dreamy edges + subtle screen lift, `darkFX(k, w, h, opts)` radial multiply vignette keeping the center readable, `tintFX(color, k, w, h)`, **`gradeFX(preset, w, h, opts)`** (`vintage_sepia`, `cool_thriller`, `golden_drama`, `noir_mono`, `vibrant_morning`, `cool`, `tense`, `warm`, `memory` — split-tone radial multiply + screen highlights preserving warm key-lights), `S.nightTint(strength, lampX, lampY)` (inside the scene, before `cam`).
- `engine/lighting.js` (`LT.*`) helpers: `LT.charLight(L, x)` (2-tone cel/rim descriptor for `lib.js`), `LT.gradeFX(preset, w, h, opts)`, `LT.darkFX(k, w, h, opts)`, `LT.volumetricCone(x, y, opts)` (directional `window` rays & handheld `torch` beams only — hurricane lanterns use radial `softGlow`), `LT.groundFogBand(w, h, T, opts)` (clipped strictly below `topY` so faces never turn grey).
- `silhouette(svg, rim=true)` — black figure with warm rim light. `panel(sceneSvg, {x,y,z}, x0, pw=960, y0=0, ph=1080)` — split-screen region (supports `0|960` side-by-side or vertical halves).
- `card(lt, title, sub, outW=W, outH=H)` and `subtitleBox(t, a, outW, outH)` — title/end cards and auto-wrapped (`wrap(t, max)`) 2-line captions.

## lib.character(o) — parameters

Body & head
| param | values |
|---|---|
| `skin` | hex. Presets: `C.skin #f0c38e`, `C.skinOld #e7b985`, darker `#e3ad78`, `#d9a06c` |
| `R` | head radius (30 adult, 26–28 child, 32–34 big man; `headShape: 'circle'` optional) |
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
| `expr` | `neutral happy sad angry talking surprised crying smug worried sleepy scared laughing shy confused sick love shocked determined relieved annoyed excited` |
| `exprOverride` | `{mouth, lid, brow:[inner, outer], tears, eye, eyeStyle, blush, sick, redNose, asymBrow}` — mouth: `line smile frown tight wavy smirk o open mid cry laugh jaw_drop wavy_open`; eyeStyle: `happy_arc calm_arc heart` |
| `fx` | face FX tags: `['blush_glow', 'sweat_drop', 'eye_sparkle', 'anger_vein', 'question_mark', 'bang_mark', 'heart_pop', 'zzz', 'sigh_wave']` |
| `look`, `lookY` | pupils −1…1 (left/right), −1…1 (up/down) |
| `facing`, `faceTurn` | `facing`: `'front'|'left'|'right'|'3/4L'|'3/4R'` (or `'back'` with `L.characterBack`); `faceTurn`: `−1…1` horizontal feature perspective |
| `rim` | `{ col, op, dir }` directional rim highlight on head crown & shoulder (`golden`, `dusk`, `night`, `morning`, `lamp_on`) |
| `lean`, `sqX`, `sqY`, `vel` | torso tilt (deg), horizontal/vertical squash-and-stretch scale, velocity inertia drag (swings `coat`, `orna`, `hijab`, `keffiyeh`, `tie`, `bag`, `braid`, `long` hair, `skirt`) |
| `lidAdd` | extra eyelid closure (tired/sad 0.2–0.4) |
| `headDy`, `headDx`, `headTilt` | head offset (lower the head for shame), tilt in degrees |
| `poseL`, `poseR`, `handL`, `handR` | arm pose name or `[upperAngle, foreArmAngle]` in degrees from straight down (+ = outward). Names: `down hold point pointing wave phone akimbo chin pray shrug fold crossed_arms stretch rub_eyes present watch write laptop`. Hand shapes (`handL`/`handR`): `open_palm stop fist pointing count1…count5 thumbs_up grip flat pinch rock pinky gun claw` |
| `sit` | sitting (seat ≈ 64 units above feet; put feet at seatY + 64·scale) |
| `walk` | walk/run stride phase (radians) — animate walk with `ctx.T * 7.2` or run with `ctx.T * 13.5` |
| `prop` | `passport bag cloth baby phone stick` (plus `PROPS` in `props.js` incl. `umbrella` held overhead in rain) |
| `propSvg`, `propHand` | any SVG drawn at the hand: `'R'`, `'L'`, `'C'` (between hands). Use `PROPS` from `props.js` or `S.fileFolder`, `S.phoneSmall`, `S.taka`… |
| `noShadow`, `noBlink`, `noSilhouette`, `noCel`, `noRim`, `light`, `wind` | `light` (from `LT.charLight`) drives crisp vector 2-tone cel-shading & rim light; `wind` drives secondary cloth/hair wave (`motionWave`) |

Other drawing: `L.characterBack(o)` (back turnaround, supports `walk`, `poseL`, `poseR`, `lean`), `L.head(o, R, L.EXPR.sad)` (head only), `L.resetUid()` (resets internal gradient/clipPath IDs per frame for deterministic shot caching), lying down = `g(character(o), 'translate(x y) rotate(-90) scale(s)')`.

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
`S.lantern(x,y,s,lit)`, `L.goat(x,y,s,color,flip)`, `L.coconut(...)`, `L.banana(...)`, `L.haystack(...)`, `L.tree(x, y, s, { variant: 'broad'|'banyan'|'jhau'|'forest', color, trunkColor, sway, seed, height, aerial, shadow })` (root-flared trunk + exposed forked branches + scalloped multi-tone leaf boughs), `L.smokePlume(x, y, T, opts)` (wispy curling smoke),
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
k.draw(c)                // full scene SVG incl. time/weather overlay + particles (dust/leaves/petals/smoke/embers/fireflies/snow/steam)
k.fg(c)                  // optional foreground layer (desks in office/cabin/clinic + soft blurred corner foliage)
k.floor, k.sc, k.slots   // actor feet y, actor scale, good x positions;  k.bw = scene width (3840 for road/city)
k.reflect                // { op, water } on water/rain/glossy indoor floors (clipped strictly below feet)
k.anchors()              // { doors, seats, zones, pillars, beds, windows, ledges } — used by enter/sit/lie_down/lean/peek/hold_railing (2-bone IK hand lock)
E.midParallax(svg, k, c, depth=0.22)  // parallax shift helper for mid-ground depth layers
E.shadowVec(time)        // { dx, sc, op } directional contact shadow vector by time of day
E.DYN_PROPS              // the dynamic animated scene props from anim_props.js (attached on E.props & stageFx)
const { animal } = require('<SKILL>/engine/animals');
animal({ species: 'cow', color, spots, t: c.T, seed, flip: -1, expr: 'happy', mouth: true, walk: c.T * 6 })  // every species, feet at 0,0
const { design } = require('<SKILL>/engine/designer');
design({ gender: 'female', age: 'elder', headwear: 'ghomta', outfit: { type: 'saree' } })  // spec -> params
require('<SKILL>/engine/auto').build({ story, voice, transcript, baseDir })   // auto storyboard (returns PR)
require('<SKILL>/engine/play').build({ screenplay, baseDir, vertical })       // screenplay director (recommended, returns PR: beats, story, actorPosAt(T), frame(T))
require('<SKILL>/engine/transcript').resolve({ transcript, srt, baseDir })  // { WORDS, SENTS, info }
require('<SKILL>/engine/check').check({ screenplay })                        // { errors, warnings, hints }
```
New `lib.character` params: `lashes`, `lips`, `bindi`, `nosePin`, `earrings`, `freckles`, `niqab`, `orna` (scarf colour),
`coat` + `coatLen`, hair `long|bob|bun|lowbun|ponytail` (+`hairLen`, `fringe`), headwear `mathal|hat`.
