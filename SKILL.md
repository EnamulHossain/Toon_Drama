---
name: bangla-toon-drama
description: Turn ANY Bangla story script into a finished animated video in a Bangladeshi realistic-proportion flat-vector 2D cartoon-drama style (oval/chin heads, visible necks, sloped shoulders, clean outlines, warm paper grain, speech bubbles) — with or without a voice-over. The agent reads the script, designs the cast (any age/gender — elders, women, widows, girls, boys, babies — and animals) and the locations, renders character & environment sheets for consistency, writes a screenplay with a visual plan for every line (who, framing, actions like walking/giving/hugging/sewing, close-up inserts), then renders the MP4 with lip-sync, cinematic camera, transitions, music and ambience — all drawn by code. Use when the user gives a story/script (optionally a voice-over + word-timestamp JSON from ElevenLabs/Whisper) and wants an animated story video ("বাংলা কার্টুন", "গল্পের ভিডিও", "cartoon drama", "animated story").
---

# Bangla Toon Drama — script → cast & locations → screenplay → finished video

Everything is drawn by code (SVG → headless Chromium → ffmpeg): the look is identical every time and
characters never drift. Works with any coding agent (Claude Code, OpenCode, Gemini CLI, Codex, Cursor…).
`<SKILL>` = this folder. Reference pictures: see `assets/README.md` (what each picture shows and when to look at it). Rebuild them all from the engine with `node engine/tools/assets.js`.

## 0. Output
1920×1080 (16:9 YouTube) or 1080×1920 (9:16 Shorts/Reels with `--vertical` / `--aspect 9:16`) / 24 fps MP4. Flat 2D characters (with 2-tone cel-shading, directional rim light, variable stroke weights & secondary cloth/hair sway), Bangladeshi locations (courtyard, room, kitchen, market, tea stall,
river ghat, pond, school, classroom, mosque, office, hospital, city street, road, field, bamboo grove, desert,
alley…), time of day, rain/fog, animals, lip-sync & blinking, expressions, walking/sitting/giving/hugging/sewing…,
speech bubbles (dialogue) + subtitles (narration), cinematic cuts (wide → two-shot → singles → close-up),
inserts (framed photo with garland, money, letter, clock, objects), memories, split-screen phone calls,
continuous music per scene + soft ambience. Title/end cards only if wanted.

## 1. Inputs
- **Script** (required) — the story in any form.
- **Voice-over + timestamps** (optional) — audio (`.mp3/.wav`) + ElevenLabs/Whisper `.json` and/or `.srt`. Give **both** when you have them (`--json t.json --srt s.srt` or `voice: { audio, transcript, srt }`): word times and speakers come from the JSON, spelling from the SRT. Without a voice, timing is driven from text.
- **Real sounds** (optional) — put `.wav/.mp3` files in a `sounds/` folder next to the screenplay: names = sfx
  names (`birds.mp3`, `rain.wav`, `coins.wav`, `knock.wav`, `steps.wav`, `crowd.mp3`, `water.mp3`…) or music beds
  `music_sad.mp3`, `music_happy.mp3`, `music_theme.mp3`… They replace the built-in synthesized sounds.
  The built-in sounds are stereo-mixed with mood crossfades & positional SFX panning, and real files in `sounds/` elevate them further.

## 2. Setup (once)
```bash
bash <SKILL>/setup.sh        # needs node 18+, python3, ffmpeg (installs playwright+chromium, numpy/scipy/soundfile)
```

## 3. Workflow
**Step 1 — Understand the story.** Read the whole script. List the characters (age, gender, relationship, class,
religion, temperament), places, time of day, the emotional arc, the key objects. If there is a voice `.json` or `.srt` run
`node <SKILL>/engine/tools/inspect.js voice.json` (or `voice.srt`, or both) to see numbered sentences and speakers.

**With a voice-over, start here:** `node <SKILL>/engine/make.js --start <folder>` (folder holds the mp3, json and/or srt, and optionally `visual.md` / `guide.md`;
or `--voice v.mp3 --json t.json --srt s.srt --guide g.md --visual visual.md --out dir`). It writes a smart-mapped draft `screenplay.json` (every line, speaker, `envState`, `sfx` and safe `do` hints in place), `lines.md`, `TASK.md` (and `visual_plan.json` if `visual.md` is present). Or run `node <SKILL>/engine/make.js --plan visual.md --out dir --scaffold` directly.
Places, feelings, framing, age and gender in the draft are guesses: decide them from the story, then remove every `_todo`. Then continue with Step 2.

**Step 2 — Design the cast & locations** in `screenplay.json` (`characters`, `locations`) —
see `references/character-design.md`, `references/environment-design.md`. Make every character instantly
recognisable and different (silhouette + dominant colour). Derive details from the script: a widow wears white
without jewellery, a grandmother has a ghomta + glasses, a child is small, a villain has a squarish head and dark
colours, a farmer wears a mathal…

**Step 3 — Check the design sheets** and fix until right:
```bash
node <SKILL>/engine/make.js --design --play screenplay.json --out output     # output/design/*.jpg
```

**Step 4 — Direct & write the screenplay** (`scenes` → `beats`) — read **`references/directing-playbook.md`** (shot recipes, OTS framing, emotion bubbles, pauses, Shorts pacing) + `references/screenplay.md` (format, all actions, shots, inserts) and `examples/salma/screenplay.json` (complete example). For EVERY line decide:
who says it, what we see (stage, action, insert), framing (`wide/two/ots/medium/close`), emotion/bubble style, pause.
*The visual must show what the line says.*

**Step 5 — Check, then review stills or open Interactive Storyboard Editor UI:**
```bash
node <SKILL>/engine/make.js --check --play screenplay.json                    # fix every ERROR, read every WARNING
node <SKILL>/engine/make.js --play screenplay.json --out output --stills       # output/stills/*.jpg
node <SKILL>/engine/make.js --editor --play screenplay.json --out output      # http://127.0.0.1:3456 live editor UI
```
Check: bubble over the right speaker, nobody cut off or overlapping, actions read clearly, right people in each place.

**Step 6 — Render & QA**
```bash
node <SKILL>/engine/make.js --play screenplay.json --out output --preview --qa --thumb  # + --profile broadcast (25 fps, -23 LUFS, true peak -1 dB, plus a ProRes 422 HQ .mov; default youtube = 24 fps)
#   # + --vertical (9:16), --fast / --fps 30, --no-cache, --voice v.mp3 --json v.json (or --srt v.srt)
```
Auto-outputs alongside `<name>.mp4`: `<name>.srt`, `<name>.vtt`, `<name>_chapters.txt`, `<out>/review.html` (plus `<name>_thumb.jpg` with `--thumb`). Unchanged shots reuse `<out>/cache/shots/*.mp4` automatically. Inspect `<name>_qa.jpg` before delivering.

Other modes: `--auto --story story.json --voice --json` (fast, keyword-based, lower quality) and
`--storyboard file.js` (hand-coded shots, see `examples/episode1/storyboard.js`, `references/api.md`).

## 4. Directing rules (taste)
1. **Show what is said** — every noun/action/feeling in a line gets a visual: prop, action, insert, expression.
2. **Framing rhythm** — open each scene wide → two-shot for the first exchange → alternate medium singles on the
   speakers (shot/reverse-shot) → close-up only at emotional peaks → full shot when someone enters/leaves.
3. **Clean cuts, gentle motion** — change framing with a cut; inside a shot the camera only drifts slowly; use `pan`
   rarely; follow walkers. No zoom-in on every line.
4. **Life on stage** — entrances, exits, walking to someone, giving, hugging, sitting on the floor, working
   (sewing, cooking), listeners reacting.
5. **Breathing room** — pauses after heavy lines, silent reaction beats, a black "কয়েকদিন পর…" card for time jumps.
6. **Transitions** — fade between places, dip for night/time jumps, white for memories; never decorate every cut.
7. **Sound is optional** — default is music only. Add ambience/effects only where they clearly help the scene
   (village morning: birds + one rooster; city: faint traffic + one distant horn; night fear: crickets + heartbeat;
   a knock, a phone, money changing hands). Indoors, emotional talk and memories: no effects. None at all is fine.
   Sounds are mixed far under the music. See `references/screenplay.md` → Sound.
8. **Consistency** — one design per character for the whole film (outfit change = new character id).
9. **Cards are optional** — `titleCard`/`endCard` only when the content wants them.

## 5. Files
```
SKILL.md · README.md (Bangla) · AGENTS.md / GEMINI.md · setup.sh
engine/make.js        --start | --check | --design | --play | --auto | --storyboard | --editor  [--stills] [--preview] [--qa] [--thumb] [--fast] [--fps N] [--no-cache] [--vertical|--aspect 9:16] [--audio-only] [--voice --json|--srt] [--sounds dir]
engine/lighting.js    light on the people: 2-tone cel-shading, rim light, contrast-safe gradeFX/darkFX, directional volumetric cones (window/torch), groundFogBand (scene/beat `lighting`: false = off)
engine/thumb.js       screen-space thumbnail scorer for --thumb (emotion, lighting contrast, framing bbox, clarity penalties)
engine/qa.js          automatic QA in --check: same shot repeated, 180-degree swap, face covered. Test: node examples/qa_test.js
engine/toonfx.js      cartoon effects: dust, speed lines, stars, impact burst + flash, pop-up words (do: dust/speedlines/stars/impact/pop, "toon": true)
engine/depth.js       surface texture + a foreground layer that moves faster than the set (parallax) for every location
engine/topics.js      what a line is about (death, good news, insult, thanks…) -> how the listener reacts. Test: node examples/topics_test.js
engine/visemes.js     lip-sync: the letters of each Bangla word -> mouth shapes in time (line · mid · open · o · wide); with a voice the recording's loudness opens and closes them
engine/transcript.js  every transcript format, JSON + SRT together, sentence numbers
engine/start.js · check.js  voice -> draft screenplay · mistakes before rendering (run by --play too; --force renders anyway)
engine/play.js        screenplay director (staging, actions, camera grammar, bubbles, inserts, sound cues)
engine/actions.js     `do` list -> timeline per character     engine/motion.js  poses, walking styles, joint solving
engine/designer.js    character spec -> drawing     engine/envs.js  locations (214 + `type: "image"` hybrid backgrounds)  engine/animals.js  animals (114 + motion/calls)
engine/body_profile.js  per-character body-language profiles (`elder`, `child`, `villain`, `possessed`, `timid`, `female_grace`)
engine/action_validator.js  voice-aware Bangla action validator (runs inside `--check`)
engine/visualplan.js  `--plan visual.md [--scaffold]`, `--review`, `--approve` (smart auto-mapping + plan verification)
engine/props.js       props (152, incl. hand-locked flashlight/torch) + portraits      engine/story.js  bible loader   engine/auto.js     keyword auto-director
engine/catalog.js     list of all actions with Bangla names and demo scenes (editor picker + actions/ pictures): add new actions here too
engine/profile.js · vehicles.js · motion.js · actions.js   side-view heads · cycle, rickshaw, boat · movement · the `do` language
engine/framework.js · lib.js · scenes.js · render.js · audio.py · cast_presets.js · tools/{inspect,design,sheet,editor,picker,refdocs}.js + analyze_voice.py
engine/tools/refdocs.js  rewrites the AUTO lists in references/ from the code (run after adding a location, preset or action; --check = out of date?)
references/README.md (reading order)  screenplay.md  character-design.md  environment-design.md  story-bible.md  api.md  directing-playbook.md  style-guide.md
assets/motion_reference/  sheets/ (faces, expressions, hands, body angles, cloth, walks) · actions/ (every action in 6 steps) · poses/ (SVG). Rebuild: node engine/tools/poses.js [--actions|--sheets|--only walk,hug]
examples/voice_episode/  complete film WITH a voice (mp3 + json + srt, phone split-screen, rickshaw, doors)
examples/salma/       widow story — screenplay mode, no voice (recommended reference)
examples/acting_test/  film of all acting, two-person, vehicle and door actions     examples/motion_test/  walks and poses
examples/episode1/    hand-coded storyboard with a voice-over       examples/mitu/  auto mode with a story bible
assets/               pictures of the engine (see assets/README.md), templates (screenplay/voice_srt/modern/thriller/health)
```

## 6. Troubleshooting
- Chromium missing → `cd <SKILL>/engine && npx playwright install chromium`, or set `CHROMIUM_PATH`.
- `screenplay: unknown character/location` → ids must match `characters[].id` / `locations[].id`.
- `"x" is not in the scene cast` → add it to the scene `cast` (use `@off` if it enters later).
- Characters overlap → give explicit cast positions (`id@600`) and walk targets.
- Bubble cut/misplaced → bubbles are placed in screen space automatically; if a speaker is off-frame use `shot: "two"`.
- Render ≈ 1–2 min per minute of video on 4 cores (`--workers N`).
