# Screenplay format (`screenplay.json`) — the recommended way to make a video

A screenplay = story bible (characters, locations, cards) + **scenes made of beats**. Each beat is one line
of the script (or a silent action) **plus its visual plan**. The engine (`engine/play.js`) animates exactly
what the plan says, so *what is said always matches what is seen*.
Full examples: `examples/salma/screenplay.json` (widow story, no voice-over) and `examples/voice_episode/screenplay.json` (with a voice).

**Check before rendering:** `node <SKILL>/engine/make.js --check --play screenplay.json` reports skipped or repeated voice lines, a wrong speaker, unknown names, people on the same spot and dull framing. `--play` runs it too and stops on errors (`--force` renders anyway).
A key starting with `_` is a note and is ignored.

**Voice:** with both `transcript` (JSON) and `srt`, times and speakers come from the JSON and spelling from the SRT. A beat without words (`do` + `dur`) pauses the voice while it plays; `pause` holds the voice after the line. A line with no visible speaker is shown as a subtitle.

```jsonc
{
  "title": "সালমার কাঁথা",
  "titleCard": { "text": "সালমার কাঁথা", "sub": "একটি গ্রামের গল্প" },   // or null
  "endCard": { "text": "সমাপ্ত" },                                    // or null  ("চলবে…" for series)
  "endMusic": "happy",                                                // music under the end card
  "characters": [ ...same as the story bible (character-design.md)... ],
  "locations":  [ ...same as the story bible (environment-design.md)... ],
  "voice": { "audio": "voice.mp3", "transcript": "voice.json", "srt": "voice.srt" },  // OPTIONAL; json and/or srt
  "skipLines": [6],                                                   // only with voice: lines deliberately shown by no beat (no text either)
  "narrator": { "speaker": 0 },                                       // only with voice: transcript speaker id of the narrator
  "scenes": [
    { "location": "ghor", "time": "night", "weather": "rain", "mood": "sparse", "memory": false, "transition": "dip",
      "cast": ["salma@700", "mim@1080", "rokeya@off"],
      "beats": [
        { "do": ["floor:salma", "sit:mim"], "dur": 1.6, "shot": "wide" },
        { "by": "mim", "say": "আম্মা, আব্বা কবে আসবে?", "emotion": "worried", "shot": "two", "on": ["salma", "mim"] },
        { "by": "salma", "say": "আব্বা… অনেক দূরে গেছে মা।", "emotion": "sad", "shot": "medium", "pause": 0.6 },
        { "do": ["stand:mim", "hug:mim,salma"], "face": { "salma": "crying" }, "dur": 3, "shot": "close", "on": "salma" },
        { "by": "narrator", "say": "সেই রাতে সালমা ঘুমাতে পারেনি।", "insert": { "type": "clock", "from": 12, "speed": 2.5 } }
      ] }
  ]
}
```

<!-- AUTO:counts -->
225 location types · 235 props · 42 moving stage props · 114 animal species · 60 ready characters · 24 outfits
<!-- /AUTO:counts -->

## Scene fields
| field | meaning |
|---|---|
| `location` | a location id; `time`, `weather` override it for this scene |
| `cast` | who is in the scene, left→right: `"id"`, `"id@left|center|right|farleft|farright"`, `"id@860"`, `"id@off"`, plus optional 2.5D depth layer `@back` / `@mid` / `@front` (e.g. `"extra@450@back"`) |
| `variety` (character) | `false` to keep the exact design; default: each designed person differs a little from the others (body frame, hair fullness, fringe for some women, height ±4%, arm length ±5%, resting arms and hands a little bigger or smaller, men's hair: short crop, slick-back or side part (fuller, some with a quiff), a few with a top-knot or neck-length hair; explaining hands are sometimes a pinch or one raised finger, an egg-shaped head for about a third of adults, 2–4 folds in saree/skirt/lungi), always the same for the same name. Presets are not changed. |
| `lightTo` | (beat) the light changes during this beat to another time of day: `golden` · `dusk` · `night` (e.g. `"lightTo": "dusk"` for a slow sunset). |
| `lowerThird` | (beat) a name strip slides in at the bottom left for about 3 s: `"রিনা | শিক্ষিকা"` (name | role, the role is optional). |
| `library` | (top level) a series character library: `"library": "../library.json"` with `{ "characters": [...] }`. Every episode can use those people by id; a character with the same id in the screenplay overrides fields. |
| `jcut` / `lcut` | (beat, seconds) J-cut: the picture of this beat appears that long BEFORE its sound; L-cut: the picture of the previous beat stays that long AFTER this beat's sound begins. The sound never moves. Not in a new scene or an insert. |
| `cuts` | (top level) `"tv"`: every reply to another person gets a short J-cut (0.3 s); a beat's own `jcut`/`lcut` wins. |
| `texture` / `foreground` | (location) `false` switches off the surface texture (specks, floor boards, pebbles and grass) or the blurred foreground layer (grass blades outdoors, dark chair/plant/curtain shapes indoors) that drifts faster than the set when the camera pans. Default on, every location (`engine/depth.js`). |
| `intro` / `recap` | (top level) the opening of an episode, before the title card: `"intro": {"text": "সালমার গল্প", "sub": "মৌসুম ১"}` (a card, 2.6 s) and `"recap": {"title": "আগের পর্বে", "lines": ["…", "…"], "each": 2.2}` (one card per line). They make the lead-in before the first line longer. |
| `transition: "zoom"` | (scene or beat) a cross-zoom: the old picture zooms in while the new one settles out of a zoom, 0.6 s. Alias `match`. Works as a match cut when both shots have a person in the same place. |
| `angle` | (beat) `low`: the camera looks up (the person towers, sits lower in the frame, a little taller); `high`: it looks down (the person is smaller, higher in the frame). Needs a zoomed shot (`medium`, `close`, `extreme`, `ots`) to move the picture; the person's stretch works in every shot. |
| cartoon effects | `do` verbs: `dust:a[:at]` (a puff at the feet) · `speedlines:a[:at[:dur]]` (lines behind a fast person) · `stars:a[:at]` (stars circling the head) · `impact:a[:at]` (a burst + a one-frame white flash) · `pop:a:ঠাস![:at]` (a word jumps out) · `taka_eyes:a[:at]` (glowing `৳` signs over eyes) · `ear_steam:a[:at]` (red flush + cartoon steam puffs from both ears) · `censored:a[:at]` (shaking `🤬 [BEEP!]` sticker over the mouth). `at`: 0..1 = part of the beat, more = seconds into it. With `"autoSound": true` the explicit effects make sound too: `impact` = `bonk`, `stars` = `twinkle`, `speedlines` = `zip` (synthesised; a file with the same name in `sounds/` replaces it). Also usable in `sfx`: `bonk thud zip twinkle boing`. Combined verbs: `bonk:a,b[:text]` (a knocks b down: impact, stars, dust; a word only if you give one) · `crash:a>x[:text]` (runs, hits, falls) · `slip:a[:side[:text]]` · `chase:a,b>x` (b runs off, a runs after) · `zip_out:a[:text]` (dashes off the screen with dust and lines). `at` can also be `~-0.5` = seconds from the end of that person's last action. `"toon": true` (screenplay or scene) also makes running produce speed lines and dust by itself (`engine/toonfx.js`). |
| `lighting` | (beat or scene, `false` to switch off) crisp vector 2-tone cel-shading, directional rim light, variable stroke weights (`SW`), secondary cloth/hair sway, contrast-safe `gradeFX`/`darkFX` split-tone grading, volumetric window/torch cones, and ground-band fog (`engine/lighting.js`). Omni-directional hurricane lanterns keep soft radial `softGlow` (no downward spotlight cone). Default on. |
| `cinematography` | (top level, scene, or beat; `false` to switch off) automatic director rules in `engine/play.js`: `snatch`/`grab_shoulder`/`give` punch in (`hands_prop`, 1.45×), `slap`/`shove`/`fight` clash punch (1.28× + impact shake), `descend`/`fall`/`faint` high-angle, `climb_out`/`step_up`/`ascend` low-angle, and 2+ consecutive empty/VO descriptive beats cycle `wide_establish → detail_pan → close_corner → reverse_wide`. `--thumb` uses `engine/thumb.js` to pick the highest-scoring frame (emotion + lighting contrast + framing bbox + clarity). Default on. |
| `physics` | (top level, scene, or beat; `false` to switch off) deterministic 2D physics (`engine/physics.js`): anticipation dip before moves, momentum/settle follow-through, gravity/bounce on `drop`, parabolic arc on `throw`, weight-based posture tilt for heavy props, spring-damper secondary lag (hair/tie/orna/straps), vehicle coupling (wheel RPM, nose-dive, wind drag), and soft solid-body crowd collision push. Default on. |
| `grade` | scene or global color grade LUT preset: `vintage_sepia` · `cool_thriller` · `golden_drama` · `noir_mono` · `vibrant_morning` |
| `mood` / `music` | music bed: `theme sad memory sparse swell light happy tense none` (continuous for the whole scene) |
| `memory` | flashback look (warm white edges) + white-flash transition |
| `transition` | into this scene: `fade` (default) `dip` (to black: time jump/night) `white` (memory) `cut` `wipe` |
| `ambience` | omit = automatic by place/time (see Sound); `false` = silence (music only); or an explicit list e.g. `["birds", "moo"]` |
| `acoustics` | room acoustics reverb/EQ profile: `indoor` · `hall` · `street` · `outdoor` (auto-selected by location if omitted) |
| `envState` | interactive environment state (location, scene, or beat): `{ fog: "none"\|"low"\|"medium"\|"thick", lid: "closed"\|"opening"\|"open", lantern: true\|false, doorOpen: true\|false, inPit: true\|false, pcOff: true\|false, darkness: 0..1 }` |
| `autoSplit` | (top level, scene, or beat; default `true`) automatically cuts multi-action beats (`snatch` + `descend`, etc.) into distinct camera sub-cuts without splitting audio/subtitles |
| `silenceDrop` | (beat: `true` or seconds) smoothly mutes music + ambience right before a horror stinger/scare |
| `voiceFx` | (beat) `"possessed"` (-5 semitone doubled layer + reverb tail) · `"whisper"` · `"echo"` (auto-applied for `possessed` speakers) |
| `drone_pan` | (`move` on wide panoramic sets) `"drone_pan"` · `"drone_pan_left"` · `"drone_pan_right"` |

## Beat fields
| field | meaning |
|---|---|
| `by` | speaker id, or `"narrator"` (off-screen voice → subtitle) |
| `say` | the line (Bangla). Character lines → speech bubble over the speaker; narrator → bottom subtitle |
| `vo` | `true` = this character speaks as voice-over (subtitle, no lip-sync) |
| `emotion` | speaker's expression: `neutral happy sad angry talking surprised crying smug wink worried sleepy scared laughing shy confused sick love shocked determined relieved annoyed excited` (listeners react automatically) |
| `face` | per-character expression override `{ "salma": "crying", "mim": "sad" }` |
| `facing` | per-character head/body turn `{ "salma": "3/4L", "rafi": "side_right" }` — `front` · `left` · `right` · `3/4L` · `3/4R` · `side_left` · `side_right` · `back` (auto-inferred from walking/looking if omitted) |
| `split` | split-screen phone call `[idA, idB]` (with optional `splitLoc: [locA, locB]` or `character.phoneLocation`) |
| `fx` | extra face FX tags per character `{ "salma": ["sweat_drop", "blush_glow"] }` — tags: `sweat_drop eye_sparkle anger_vein question_mark heart_pop blush_glow bang_mark zzz sigh_wave` |
| `shot` | (`med` = `medium`, `cu` = `close`, `ecu` = `extreme`) `wide` (whole set) · `full` / `two` (the `on` group) · `ots` (over-the-shoulder using `ots: "listenerId"`, blurred background, the listener's head and shoulder big at the edge; without `ots` the listener or nearest person is used) · `medium` (waist-up, soft background separation; stays full-figure when that person walks, gives, hugs, sits down… in the same beat) · `close` (head and shoulders, DoF blur; when that person does hand or body work in the same beat — `sew`, `hug`, `give`, `sip`, `hold`… — it stays waist-up so the hands are seen) · `extreme` (the face fills the picture, the bubble goes beside it; only for the strongest moments) |
| `dof` | Depth-of-field blur override on beat/scene: `"off"` · `"soft"` · `"strong"` (automatic by `shot` if omitted) |
| `particles` | Atmospheric particle override on beat/scene/location: `["dust", "leaves", "petals", "smoke", "embers", "fireflies", "snow", "steam"]` or `false` |
| `ease` | Motion/camera easing curve: `"sm"` · `"eio"` · `"eout"` · `"ein"` · `"lin"` · `"back"` · `"snappish"` · `"gentle"` · `"dramatic"` · `"overshoot"` or `[x1, y1, x2, y2]` cubic Bezier |
| `ots` | optional listener id for over-the-shoulder foreground framing when `shot: "ots"` |
| `style` | bubble shape override (`normal`, `thought`, `angry`, `phone`, `whisper`) — auto-picked from emotion/action if omitted |
| `gesture` | `false` = no automatic hand gestures while this line is spoken (`"gestures": false` at the top level switches them off for the film) |
| `talk` | how much the head moves while this line is spoken: `still` (none), `low` (head down, eyes lowered: sad/ashamed/guilty), `calm`, `normal`, `lively` (angry/excited/laughing). Default follows the `emotion`: sad/crying/shy → head down and almost still; worried/scared/relieved/love → calm; angry/excited/laughing/surprised → lively; everything else normal. A small nod lands only on stressed words, never a constant bob |
| `on` | focus character id, or list for `two`/`full` |
| `move` | `push` (default slow push-in) · `pull` · `still` · `pan` · `follow` · `cam_zoom_in` · `cam_zoom_out` · `cam_pan_left` · `cam_pan_right` · `cam_shake` |
| `do` | list of actions (below) — animated during the beat |
| `insert` | full-frame cut-away instead of the stage (below); the line becomes a subtitle |
| `sfx` | one-shot sounds at this beat: `"knock"`, `"coins@0.3"` (offset seconds). Scene/UI: `knock coins phone horn bell heartbeat stinger slip click pop stamp steps step_hit`; Animals: `moo bleat rooster cluck bark caw quack meow roar howl neigh bray trumpet oink chirp_song squawk cuckoo hoot coo eagle_cry peacock_call honk gobble peep croak hiss buzz mosquito_buzz scuttle flutter chatter squeak sonar_squeak dolphin_click whale_song seal_bark splash` |
| `dur` | length of a silent beat (no `say`), seconds |
| `pause` | extra hold after the line (silent reaction, breathing room) |
| `voice` | `{ "audio": "voice.mp3", "transcript": "voice.json" }` or `{ "audio": "voice.mp3", "srt": "voice.srt" }` (optional — omit for bubble+subtitle silent timing) |
| `lines` | with a voice-over (`.json` or `.srt`): `[firstSentence, lastSentence]` from `inspect.js` — timing & FFT/RMS phoneme lip-sync (`visemes.json` via `make.js`) come from the voice |
| `transition` | `cut`/`fade`/`dip` inside a scene (rarely needed) |

## Actions (`do`)
Every word the engine knows (from the code):

<!-- AUTO:verbs -->
- **Movement, posture and two people:** `enter` `enter_left` `enter_right` `exit` `exit_left` `exit_right` `walk` `run` `run_left` `run_right` `stagger` `pace` `come` `away` `backstep` `walk_with` `walk_hand` `climb` `descend` `ascend` `climb_out` `step_up` `push` `pull` `jump` `fall` `faint` `lie_down` `kneel_dig` `grab_shoulder` `pick` `put` `give` `snatch` `throw` `hug` `open_door` `face` `headload` `unload` `hold` `carry` `drop` `look` `turn` `prop` `then` `wait` `ride` `get_off` `hold_child` `put_down` `shove` `slap` `fight` `console` `support` `close_door` `sit` `sit_down` `floor` `stand` `stand_up` `lie` `sleep` `wake` `sit_up` `kneel` `kneel_one` `kneel_sit` `squat` `sajda` `ruku`
- **Gestures and small acting:** `point` `pointing` `wave` `pray` `phone` `scroll_phone` `read` `cook` `dig` `lean` `peek` `hold_railing` `sew` `sip` `pour` `stir` `laptop` `gaming` `write` `present` `think` `rub_eyes` `stretch` `check_watch` `take_medicine` `nod` `shake` `shake_head` `bow` `shame` `wipe` `eat` `fx` `hand` `clap` `raise_hand` `raise_hands` `akimbo` `shrug` `salam` `count` `fist` `thumbs_up` `gasp` `sigh` `dance` `react` `door_hang` `slap_bus` `badur_hang` `bus_hang` `bat_wings` `belly_laugh` `cover_face` `scratch_ear` `fidget` `hide_phone`
- **Reactions (`react:a:<name>`):** `startle` `flinch` `eyes_down` `look_away` `lean_in` `gasp` `sigh` `freeze` `recoil`
- **Expressions:** `neutral` `happy` `sad` `angry` `talking` `surprised` `crying` `smug` `wink` `worried` `sleepy` `scared` `laughing` `shy` `confused` `sick` `love` `shocked` `determined` `relieved` `annoyed` `excited` `cry` `smile` `possessed`
- **Camera and light:** `cam_zoom_in` `cam_zoom_out` `cam_pan_left` `cam_pan_right` `cam_shake` `lamp_on` `lamp_off` `day_to_night` `steam_rise` `screen_glow` `page_flip` `door_open` `curtain_sway` `brake` `bus_depart`
- **Walking styles:** `normal` `old` `child` `tired` `angry` `happy` `limp` `stagger` `sneak`
- **Vehicles:** `cycle` `rickshaw` `boat`
<!-- /AUTO:verbs -->

`a`, `b` = character ids. Positions can be ids (stop beside them), numbers, or `left/center/right…`,
each with an optional depth: `walk:a>900@back` (`@back` `@mid` `@front` `@d0.7`…`@d1.3`).

**Order matters.** Each character does their body actions in the order listed: `["walk:a>700", "sit:a", "wave:a"]` = walks there,
sits down, then waves. A gesture listed *before* a walk overlaps it (waving while walking). Different characters act at the same time.
- `"then"` = everybody waits until everything listed so far is finished. `"wait:a:0.5"` = one person waits, `"wait:0.5"` = all wait.
- Not enough time in the beat → all actions speed up evenly, with a warning when it gets unnatural. Give the beat a longer `dur` / `pause`.
- In the **first beat of a scene**, a posture that is a character's first action (`floor:a`, `sleep:a` …) is already true when the scene
  opens. Put `wait:a:0.2` before it to show the movement.
- Misspelled actions are ignored with a "Did you mean …?" warning in the terminal. Read the warnings.

Pictures of every pose, face, hand shape and walking style: `assets/motion_reference/sheets/`; **every action in 6 steps**: `assets/motion_reference/actions/<name>.jpg` (look there before choosing an action). Film of the acting, vehicles and two-person actions: `examples/acting_test/screenplay.json`. Film that shows all of them: `examples/motion_test/screenplay.json`.
| action | effect |
|---|---|
| `enter:a:left>700` / `enter_left:a` / `enter_right:a` | walks in from left/right to x (or to cast position) |
| `exit:a:left` / `exit_left:a` / `exit_right:a` | walks out of frame |
| `enter:a:door>700` / `exit:a:door` | comes out of / leaves through the door that is drawn in the location; it opens and closes by itself (locations without a door: from the side) |
| `walk:a>b` / `walk:a>900[@back][:style]` | walks in profile with planted feet, turns back to the audience on arrival |
| walking styles | `normal happy angry tired old child limp sneak`. Chosen automatically from age, stick and the emotion/`face` of the beat; force one with `walk:a>900:limp`, or for the whole film with `"gait": "limp"` on the character |
| `come:a` / `away:a` (`come:a:d1.3`) | walks towards the camera / away from it, growing / shrinking |
| `walk_with:a,b>900` / `walk_hand:a,b>900` | side by side in step / holding hands |
| `backstep:a[>x]` | walks backwards |
| `run:a>900` / `run_left:a` / `run_right:a` / `pace:a` | runs to x or off screen / walks up and down until the beat ends |
| `climb:a>900` / `climb:a:down` | climbs a flight of steps (drawn for you) to x / comes back down |
| `sit:a` (`sit_down`) / `floor:a` / `squat:a` / `stand:a` (`stand_up`) | stool · cross-legged on a mat · on the heels · stand up |
| `sit:a:sofa` (`chair` `bench` `bed` `seat` `stool`) | walks to that seat of the location and sits on it. Plain `sit:a` uses a seat that is close by, otherwise a stool; `stool` forces the stool |
| `kneel:a` / `kneel_one:a` / `kneel_sit:a` / `ruku:a` / `sajda:a` | on both knees · one knee · sitting on folded legs · prayer positions. Direction: `kneel_one:a>b`, `sajda:a>left` |
| `lie:a[:floor]` / `lie_down:a[:floor]` / `sleep:a[:floor]` / `wake:a` (`sit_up`) | lies down (locks onto a `bed` anchor if the room has one, otherwise on the ground) · asleep · sits up |
| `dig:a` / `kneel_dig:a` / `stagger:a` / `possessed:a` / `gaming:a` | spade digging (standing or kneeling) · staggering · horror/possessed 12 fps stepped tilt · playing/gaming pose |
| `jump:a[>x]` / `fall:a[:left]` | jumps (to x) · falls backwards and stays down; what was in the hand drops. `stand:a` gets up |
| `face:a>left` (`right` `back` `front` `b`) | turns the whole body and stays so |
| `hold:a:prop[:value]` / `drop:a` | hold any prop from `PROPS` (`umbrella` lifts overhead in rain; `flashlight`/`torch` aims forward with a hand-locked volumetric beam radiating directly from the lens, mirrored cleanly when facing left) |
| `lean:a[:left\|right]` / `peek:a` / `hold_railing:a` | spatially locked to real `pillars`, `doors`, `windows`, and `ledges` from `k.anchors()` via 2-bone IK (`lie:a` / `sleep:a` / `lie_down:a` also lock to `beds` anchors) |
| `descend:a:pit` / `climb_out:a` / `step_up:a` / `ascend:a` | multi-level zone transitions (e.g. descending into `ruined_mud_pit` `pit` zone, climbing out, stepping up stairs/verandas) |
| `dig:a:spade` / `kneel_dig:a` / `snatch:a>b:spade` | Two-Hand IK digging, kneeling dig, and world-space prop snatch/transfer |
| `grab_shoulder:a>b` / `faint:a` / `stagger:a>x` | shoulder grab/shake, collapse/faint, and limping/possessed stagger |
| `pick:a:prop` / `put:a[>x]` | bends down and picks a thing up from the ground / puts down what is in the hands; it stays there for the rest of the scene |
| `headload:a:prop` / `unload:a` | carries something on the head, one hand up |
| `push:a>900[:prop]` / `pull:a>500[:prop]` | pushes / drags a big object (default `cardboard_box`); it stays where it was left |
| `open_door:a` / `close_door:a` | goes to the location's own door and opens / closes it. No door in the location, or `open_door:a:right`: a door stands beside a |
| `give:a>b:prop[:value]` | a walks close enough, both reach, the hands meet, b keeps the prop. Works sitting too. Needs about 2 s |
| `throw:a>b:prop[:value]` | throws a prop in a parabolic gravity arc to character `b` (or to an x position, where it lands and bounces by material restitution) |
| `drop:a` | drops the held prop with gravity, spin, and material-based bounce (`coins` bounce, heavy `bag`/`suitcase` settle quickly) |
| `brake[:right\|left[:at]]` | vehicle hard-brake physics: standing passengers snap into side-profile facing travel direction and lurch forward (~20°) in unison with hanging straps and vehicle nose-dive |
| `bus_depart[:at]` | in `dhaka_bus_door`: after a character jumps out onto the road, the bus (with driver/helper) accelerates rapidly off-screen with RPM-coupled wheels and speed lines while the jumper stays grounded and walks on |
| `hug:a,b` | a goes to b (kneels if b sits on the floor) and they embrace until the beat ends |
| `console:a:b` / `support:a,b>900` | a hand on b's shoulder with soft pats / a holds up b (sick, old) and they walk slowly together |
| `hold_child:a:c` / `put_down:a` | a lifts the child c into the arms (on the lap when a sits); the child goes everywhere with a until put down |
| `shove:a:b[:fall]` `slap:a:b` `fight:a:b` | b staggers back (or falls and stays down) / a slap / they grapple until the beat ends |
| `ride:a,b:rickshaw>1400` `ride:a:cycle>off` `ride:a,b:boat>1000` | first name = driver, then up to two passengers (cycle: one rider). They get on if they stand there, ride in if they are `@off`; `>off` rides out of the picture. Boat: use a location with water (`river`) |
| `get_off:a[,b]` | gets off; the parked vehicle stays in the scene and can be taken again |
| `point:a>b` `present:a` `look:a>b` `turn:a>left` | point at / present open-palm / look at / face |
| `count:a:3` `fist:a` `thumbs_up:a` `dance:a` `sigh:a` `gasp:a` | counts on the fingers (1–5), clenched fist, thumb up, dance until the beat ends (steps aside for room) |
| `shame:a` | lowers the head in shame |
| `belly_laugh:a` `cover_face:a` `scratch_ear:a` `fidget:a` `hide_phone:a` | belly laugh / cover face in shame / scratch ear sheepishly / nervous fidget / hide phone |
| `clap:a` `raise_hand:a` `raise_hands:a` `akimbo:a` `shrug:a` `salam:a` | gestures |
| `wave:a` `pray:a` `nod:a` `shake:a` (`shake_head:a`) `bow:a` `wipe:a` `eat:a` | gestures |
| `think:a` `rub_eyes:a` `stretch:a` `check_watch:a` `take_medicine:a` | everyday & emotional actions |
| `sip:a[:prop]` `pour:a[:prop]` `stir:a[:prop]` `scroll_phone:a` | cafe & drink actions (`tea_cup`, `brass_kettle`, `porcelain_cup`, `smartphone`) |
| `laptop:a` `write:a` `read:a[:prop]` `phone:a` `cook:a` `sew:a` | work, study & domestic actions (`laptop_code`, `notebook`, `open_book`, `needle`) |
| `hand:a:pose` | hand pose: `open_palm fist pointing holding_cup holding_phone holding_book crossed_arms` |
| `fx:a:tag1,tag2` | attach face FX: `sweat_drop eye_sparkle anger_vein question_mark heart_pop blush_glow bang_mark zzz sigh_wave` |
| `prop:steam_rise` `screen_glow` `page_flip` `door_open` `curtain_sway` (+42 `prop:<name>`) | stage & 42 animated scene props: `candle_flicker`, `pot_boil`, `tap_drip`, `tv_flicker`, `wall_clock_tick`, `ac_breeze`, `washing_spin`, `fridge_hum`, `printer_paper`, `server_blink`, `coffee_brew`, `neon_open`, `elevator_arrow`, `cctv_pan`, `monitor_code`, `traffic_signal`, `headlight_sweep`, `neon_billboard`, `train_pass`, `street_lamp_moths`, `train_signal`, `fountain_spray`, `flag_wave`, `lantern_swing`, `wind_chime`, `kite_fly`, `water_wheel`, `dhiki_pound`, `paper_boat`, `scarecrow_sway`, `well_pulley`, `fire_crackers`, `lightning_flash`, `butterfly_orbit`, `floating_lotus`, `falling_star`, `rainbow_arc`, `fire_flies_jar`, `iv_drip`, `ecg_monitor`, `magic_sparkles`, `hourglass_sand` |
| `cam_zoom_in` `cam_zoom_out` `cam_pan_left` `cam_pan_right` `cam_shake` `lamp_on` `lamp_off` `day_to_night` `brake` `bus_depart` | camera, lighting & vehicle physics controls inside a beat |
| `door_hang:a` `slap_bus:a` `badur_hang:a` (`bus_hang:a`) `bat_wings:a[:at[:dur]]` | Dhaka bus acting: hang one-legged on door grab-rod (`door_hang`), slap bus body (`slap_bus`), hang from overhead rod with one foot dangling (`badur_hang`/`bus_hang`), 2s comic cartoon bat wings (`bat_wings`) |
| `cry:a` `smile:a` `angry:a` `sad:a` `surprised:a` `worried:a` `scared:a` `laughing:a` `shy:a` `confused:a` `sick:a` `love:a` `shocked:a` `determined:a` `relieved:a` `annoyed:a` `excited:a` | expression for the whole beat |
| `shocked:b:0.5` / `"face": {"b": "happy>sad@0.5"}` | the expression **changes** in the middle of the beat (0–1 = part of the beat, more than 1 = seconds) and blends smoothly |
| `react:b:startle[:0.4]` | a short reaction while somebody else speaks: `startle flinch eyes_down look_away lean_in gasp sigh freeze recoil` |
| `look:b>a:0.5` | turns the head towards a at that moment |

### Two people, one action (`engine/duets.js`)

Both run on ONE clock and their hands are aimed at each other or at the shared thing on every picture, so a push, a grip or a handover always meets. The first person acts, the second one answers. Write **one** verb, not two. `a` walks up by himself; the prop, the faces, the sound and the end state (who holds the thing now, who lies on the ground) come with it. A `face` of the beat wins over the built-in one. A longer beat repeats the middle (pats, blows, strokes) or holds the pose; give a beat at least the time shown. The thing can be swapped: `snatch_behind:a,b:suitcase`, `give_weapon:a,b:spade`.

| Write | Meaning | Natural length, default thing |
| --- | --- | --- |
| `dig_together:a,b` | দুজনে মিলে গর্ত খোঁড়া | 2.8 s |
| `dig_out:a,b` | মাটিচাপা মানুষকে খুঁড়ে বের করা | 5 s |
| `dig_up_box:a,b` | পোঁতা বাক্স খুঁড়ে তোলা | 5.2 s |
| `dig_trench:a,b` | পাশাপাশি পরিখা খোঁড়া | 2.8 s |
| `tug_of_war:a,b` | দড়ি টানাটানি (গোড়ালি গেঁথে) | 4.4 s |
| `give_secret:a,b[:prop]` | গোপন চিঠি গুঁজে দেওয়া | 3.2 s, letter |
| `help_up:a,b` | হাত ধরে টেনে তোলা | 3.4 s |
| `give_bouquet:a,b[:prop]` | ফুলের তোড়া দেওয়া | 3.8 s, bouquet |
| `give_water:a,b[:prop]` | ক্লান্ত মানুষকে পানি খাওয়ানো | 4.2 s, glass |
| `give_weapon:a,b[:prop]` | ভারী জিনিস/হাতিয়ার তুলে দেওয়া | 3.4 s, axe |
| `snatch_behind:a,b[:prop]` | পেছন থেকে ব্যাগ ছিনতাই | 2.7 s, bag |
| `snatch_letter:a,b[:prop]` | হাত থেকে চিঠি কেড়ে নেওয়া | 2.5 s, letter |
| `disarm:a,b[:prop]` | হাতের অস্ত্র কেড়ে নেওয়া | 3 s, bamboo_stick |
| `snatch_hat:a,b[:prop]` | মাথা থেকে মুকুট/টুপি ছিনিয়ে নেওয়া | 2.8 s, crown |
| `snatch_falling:a,b[:prop]` | পড়ন্ত জিনিস অন্যজনের আগে ধরা | 2.5 s, crystal |
| `hug_behind:a,b` | পেছন থেকে জড়িয়ে ধরা | 3.2 s |
| `hug_reunion:a,b` | বহুদিন পর দেখা: ছুটে এসে আলিঙ্গন | 4 s |
| `hug_comfort:a,b` | কাঁদতে থাকা মানুষকে বুকে নেওয়া | 3.6 s |
| `bear_hug:a,b` | জাপটে ধরে শূন্যে তোলা | 3.8 s |
| `hug_awkward:a,b` | অনিচ্ছায় এক হাতে জড়ানো | 3.2 s |
| `break_lock:a,b` | মিলে তালা/শিকল ভাঙা | 4.2 s |
| `break_up:c,a,b` (c = the one who steps in) | মারামারি থামিয়ে দুজনকে আলাদা করা | 3.8 s |
| `tear_contract:a,b[:prop]` | সামনে দাঁড়িয়ে চুক্তিপত্র ছেঁড়া | 3.6 s, contract |
| `break_door:a,b` | দুজনে মিলে বন্ধ দরজা ভাঙা | 4.2 s |
| `break_fall:a,b` | পড়ে যাওয়া মানুষকে ধরে ফেলা | 3.6 s |
| `block_punch:a,b` | ঘুষি ঠেকানো | 2.6 s |
| `grapple:a,b` | মাটিতে ধস্তাধস্তি | 4 s |
| `parry:a,b[:prop]` | তলোয়ারের কোপ ঠেকানো | 3.2 s, sword |
| `push_clear:a,b` | বিপদ থেকে ধাক্কা দিয়ে সরানো | 3 s |
| `hold_back:a,b` | আক্রমণ করতে যাওয়া মানুষকে আটকে রাখা | 3.6 s |
| `chase_crowd:a,b[>x]` | ভিড়ের মধ্যে তাড়া করা | the distance |
| `grab_collar:a,b` | কলার চেপে ধরা | 3.2 s |
| `handcuff:a,b` | হাতকড়া পরানো | 3.4 s |
| `trip:a,b` | দৌড়ানো মানুষকে ল্যাং মারা | 3.2 s |
| `drag_partner:a,b[>x]` | আহত সঙ্গীকে টেনে সরানো | 2.6 s |
| `cliff_pull:a,b` | খাদের কিনারা থেকে টেনে তোলা | 4.8 s |
| `carry_back:a,b[>x]` | অচেতন মানুষকে পিঠে তুলে নেওয়া | 4.4 s |
| `bandage:a,b` | ক্ষতে ব্যান্ডেজ বাঁধা | 4 s |
| `boost_wall:a,b` | উঁচু দেয়াল পার করিয়ে দেওয়া | 4.6 s |
| `shield:a,b` | বৃষ্টি/গুলি থেকে শরীর দিয়ে আড়াল করা | 3.8 s |
| `carry_log:a,b[>x]` | দুজনে কাঁধে ভারী গুঁড়ি বওয়া | 3.4 s |
| `row_sync:a,b[>x]` | তালে তালে নৌকা বাওয়া | 3 s |
| `whisper:a,b` | কানে কানে গোপন পরিকল্পনা | 3.4 s |
| `fix_collar:a,b` | টাই/কলার ঠিক করে দেওয়া | 3.6 s |
| `teach_aim:a,b[:prop]` | নিশানা করা শেখানো (গুলতি) | 4 s, slingshot |
| `wipe_tears:a,b` | গালের চোখের পানি মুছে দেওয়া | 3.6 s |
| `pat_back:a,b` | পিঠ চাপড়ে সাহস দেওয়া | 3 s |
| `rest_head:a,b` | কাঁধে মাথা রাখা | 3.6 s |
| `feed_spoon:a,b` | চামচে তুলে খাওয়ানো | 3.8 s |
| `argue:a,b` | আঙুল তুলে তর্ক | 4.2 s |
| `beg:a,b` | হাঁটু গেড়ে ক্ষমা চাওয়া | 4 s |
| `turn_away:a,b[>x]` | মুখ ফিরিয়ে চলে যাওয়া | the distance |
| `stare:a,b` | চোখে চোখ রেখে তাকানো | 3.4 s |

`shield:a,b:bullets` shows hits instead of rain. `row_sync` must open a scene at a `river`. `cliff_pull`, `boost_wall`, `break_door`, `break_lock` bring their own cliff, wall, door and chest, which stay until the scene ends. For `carry_log`, `carry_back` and `drag_partner`, `>x` says where they go. Holding hands while walking is `walk_hand:a,b>x`, a slap is `slap:a,b`.

Small life of faces (eye jumps, brows that lift or knit) is automatic; `"micro": false` (film or beat) switches it off.

Props (`engine/props.js` — usable in `hold`, `give`, and `insert: { type: "object", prop }`):
- **Core:** `money kantha kantha_folded needle letter phone bag file baby sweets pot plate umbrella flower book glass roti_plate claw_plate floating_roti lantern spade`
- **Tea & Beverages:** `tea_cup tea_pot clay_cup porcelain_cup brass_kettle iced_coffee green_tea iced_tea breakfast_tea tea_leaf`
- **Mobile & Tech:** `smartphone smartphone_charging smartphone_call smartphone_camera smartphone_map button_phone earbuds laptop laptop_code laptop_closed monitor headphones desk_lamp smartwatch keyboard_mouse tablet_stylus headset coffee_maker`
- **Books & Study:** `open_book book_stack notebook fountain_pen highlighter diary kids_book desk_calendar sticky_notes invoice checklist globe microscope lab_flask`
- **Health & Medicine:** `medicine_bottle capsules pill_box dropper_bottle syrup_bottle first_aid_kit inhaler blister_pack`
- **Food & Kitchen:** `mango pizza_slice milk_biscuit roti_tawa biryani_pot ice_cream honey_jar egg_pan soup_bowl cake watermelon noodles pancakes juice_glass samosa_plate fruit_basket chocolate_bar popcorn mortar_pestle coconut_drink hot_chocolate kitchen_knife spice_jars water_jug`
- **Everyday, Travel & Business:** `keys eyeglasses sunglasses wristwatch candle water_bottle backpack spice_pot flower_vase wallet sneakers perfume suitcase traffic_light street_sign boat_oar motorcycle airplane train_window cardboard_box shopping_bag gift_box potted_plant coins cleaning_spray paint_palette guitar watering_can alarm_clock trophy toy_blocks flashlight torch`
- **Nature & Sci-Fi Inserts:** `sunrise_card rain_window dew_leaf night_sky butterfly water_lily planet prism crystal robot_hand magic_lantern hologram magic_book`

## Voice-over: how to work
1. `node <SKILL>/engine/make.js --start <folder>` (mp3 + json/srt + optional guideline) writes the draft `screenplay.json`, `lines.md`, `TASK.md`.
2. Sentence numbers: `lines.md`, or `node <SKILL>/engine/tools/inspect.js voice.json voice.srt`. Sound tags like `[দীর্ঘশ্বাস]` have their own number and need no beat.
3. Every spoken sentence belongs to exactly one beat, in order, with `by` = whoever's voice it is (`narrator` for narration). Lines deliberately left out: `"skipLines": [6, [10, 12]]`.
4. An SRT can name speakers (`আব্বা: …` or `[speaker 1] …`). A transcript without punctuation is cut at pauses.

Without a voice each `say` line lasts by its length (about 1.8–8.5 s); `pause` and `dur` add time.

## Inserts
| type | fields |
|---|---|
| `photo` | `of` (character id), `deceased: true` → marigold garland on a dark frame |
| `money` | `value` ("১৫০০"), `color` |
| `text` / `letter` | `value` (letter, SMS, sign, newspaper headline) |
| `object` | `prop` (any prop name), `scale`, `value`, `full:false` (empty pot) |
| `clock` | `from` hour, `speed` (hours per second) — time passing |
| `card` | black card with `value` text ("কয়েকদিন পর…") |

### What the engine does by itself
- Listeners react on their own to what is said, at the word where they understand it: a death, bad or good news, an insult, a threat, an apology, thanks, praise, comfort, hunger or pain, money, a question (`engine/topics.js`: keyword rules with negation; add words there and a sentence in `examples/topics_test.js`). The person addressed reacts most, the others less. Lines without a known topic are answered by the `emotion` of the line. A `face` you write for a listener always wins.
- People get ready before they walk, run or sit down (the weight goes back first); this adds about 0.3 s to a walk.
- Give your own with `react:`; switch it off with `"reactions": false` in the screenplay or in one beat.
- People walk around each other and do not stop on top of somebody: an occupied place becomes the free place beside it.
- In talk the bodies open towards each other (3/4 view); hair, anchal, orna and hems follow the movement with a delay.

## Directing checklist (do this for every line)
1. **What does the line say? Show it.** A noun → insert or prop; an action → `do`; a feeling → `emotion`/`face` + `close`.
2. **Framing rhythm**: scene opens `wide` → `two` for the first exchange → `medium` singles alternating between
   speakers (shot / reverse-shot) → `close` only for the emotional peak → back to `full` when someone enters.
3. **Movement**: entrances/exits/walks make scenes alive; `give`, `hug`, `sew`, `cook` show the story.
4. **Breathing room**: `pause` 0.5–1.2 after heavy lines; silent beats (`dur`) for reactions.
5. **Scene changes**: `fade`; time jumps & nights: `dip`; memories: `memory: true`.
6. **Music** per scene by its emotional colour; ambience is automatic per location.
7. **Cards** only when the content wants them.

## Sound — OPTIONAL, chosen by you per scene
**Default = music only.** The engine adds no ambience or effects unless the screenplay asks. Add sounds only where
they genuinely help the scene; it is perfectly fine to add none. Keep them few and subtle.

How to ask:
- Scene ambience (soft continuous bed): `"ambience": ["birds"]` — one of `birds murmur traffic water rain crickets wind`.
- One-shots at a beat: `"sfx": ["rooster@0.4", "coins@1.0"]` (`@` = seconds into the beat). Names:
  `rooster moo bleat cluck bark caw quack` (village animals) · `horn bell` (city: car horn, rickshaw bell) ·
  `steps knock coins phone click pop stamp slip` · `heartbeat stinger` (suspense).
- `"autoSound": true` at the top level = let the engine choose automatically (birds/animals in villages,
  traffic + occasional horn in cities, crickets at night, murmur in markets, footsteps, coins…).

Good taste (examples):
| scene | good choice |
|---|---|
| village morning | `ambience: ["birds"]` + one `rooster` at the start |
| a cow/goat is on screen and the line mentions it | one `moo` / `bleat` |
| city street | `ambience: ["traffic"]` + one distant `horn` or `bell` |
| market / tea stall | `ambience: ["murmur"]` |
| night outdoors / fear | `ambience: ["crickets"]`, `heartbeat` on the scary line, `stinger` on a shock |
| rain | `ambience: ["rain"]` |
| someone knocks / phone rings / money given | `knock` / `phone` / `coins` on that beat |
| indoors, emotional talk, memories, crying | **nothing** — let the music carry it |

Levels are fixed and low (audio.py): voice −20 dBFS, music −32 (−25 without voice), ambience ~25 dB under the music,
effects ~16 dB under the music — sounds stay in the background. Fine-tune globally with
`"levels": {"music": -25, "ambience": -50, "effects": -41}` in the cues if ever needed.
Real recordings in `sounds/` (same names, `.wav/.mp3`) replace the synths. After changing only sounds, re-mix
without re-rendering the picture: `node <SKILL>/engine/make.js --play screenplay.json --out output --audio-only`.

## Studio Rendering, Cache & Outputs (`engine/make.js`)
- **Shot-Level Cache (`cache/shots/*.mp4`):** Every shot hashes its exact per-frame SVG strings + audio `visemes.json` + settings; re-rendering after editing 1–2 beats reuses all unchanged shots instantly (`--no-cache` or `--fresh` forces a full re-render).
- **Auto Studio Outputs:** Builds `<name>.mp4`, `<name>.srt`, `<name>.vtt`, `<name>_chapters.txt`, `<out>/review.html` (click-to-seek shot timeline + cache status), plus `--thumb` (`<name>_thumb.jpg`), `--qa` (`<name>_qa.jpg`), `--preview` (`_preview.mp4`), and `--vertical` / `--aspect 9:16`.
- **Interactive Storyboard Editor UI:** `node <SKILL>/engine/make.js --editor --play screenplay.json --out output` opens a live browser studio to pick actions from moving pictures (**+ ছবি দেখে ক্রিয়া যোগ করুন**), drag characters on canvas, scrub the audio waveform, edit beats/scenes/grades, save JSON, and trigger cached renders.
