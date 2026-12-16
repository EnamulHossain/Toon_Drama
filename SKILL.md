---
name: bangla-toon-drama
description: Turn ANY Bangla story script into a finished animated video in a Bangladeshi realistic-proportion flat-vector 2D cartoon-drama style (oval/chin heads, visible necks, sloped shoulders, clean outlines, warm paper grain, speech bubbles) — with or without a voice-over. The agent reads the script, designs the cast (any age/gender — elders, women, widows, girls, boys, babies — and animals) and the locations, renders character & environment sheets for consistency, writes a screenplay with a visual plan for every line (who, framing, actions like walking/giving/hugging/sewing, close-up inserts), then renders the MP4 with lip-sync, cinematic camera, transitions, music and ambience — all drawn by code. Use when the user gives a story/script (optionally a voice-over + word-timestamp JSON from ElevenLabs/Whisper) and wants an animated story video ("বাংলা কার্টুন", "গল্পের ভিডিও", "cartoon drama", "animated story").
---

# Bangla Toon Drama — script → cast & locations → screenplay → finished video

Everything is drawn by code (SVG → headless Chromium → ffmpeg): the look is identical every time and
characters never drift. Works with any coding agent (Claude Code, OpenCode, Gemini CLI, Codex, Cursor…).
`<SKILL>` = this folder. Reference images: `assets/style_frames.jpg`, `assets/style_frames_extended.jpg`, `assets/design_examples/`, `assets/environments_overview.jpg`, `assets/environments_overview_modern.jpg`, `assets/environments_overview_work_transit.jpg`, `assets/environments_overview_nature.jpg`, `assets/environments_overview_rural90s.jpg`, `assets/environments_overview_rural90s_2.jpg`, `assets/environments_overview_rural90s_extra.jpg`, `assets/characters_animals_overview.jpg`, `assets/characters_animals_overview_extended.jpg`, `assets/animals_100_overview.jpg`, `assets/expressions_overview.jpg`, `assets/props_overview_1..5.jpg`, `assets/anim_props_overview.jpg`.

## 0. Output
1920×1080 (16:9 YouTube) or 1080×1920 (9:16 Shorts/Reels with `--vertical` / `--aspect 9:16`) / 30 fps MP4. Flat 2D characters, Bangladeshi locations (courtyard, room, kitchen, market, tea stall,
river ghat, pond, school, classroom, mosque, office, hospital, city street, road, field, bamboo grove, desert,
alley…), time of day, rain/fog, animals, lip-sync & blinking, expressions, walking/sitting/giving/hugging/sewing…,
speech bubbles (dialogue) + subtitles (narration), cinematic cuts (wide → two-shot → singles → close-up),
inserts (framed photo with garland, money, letter, clock, objects), memories, split-screen phone calls,
continuous music per scene + soft ambience. Title/end cards only if wanted.

## 1. Inputs
- **Script** (required) — the story in any form.
- **Voice-over + timestamps** (optional) — audio (`.mp3/.wav`) + ElevenLabs/Whisper `.json` OR SubRip **`.srt`** subtitle file (`--srt voice.srt` or `voice: { audio, srt }`). Without a voice, timing is driven from text.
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
`node <SKILL>/engine/tools/inspect.js voice.json` (or `voice.srt`) to see numbered sentences and speakers.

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

**Step 5 — Review stills or open Interactive Storyboard Editor UI:**
```bash
node <SKILL>/engine/make.js --play screenplay.json --out output --stills       # output/stills/*.jpg
node <SKILL>/engine/make.js --editor --play screenplay.json --out output      # http://127.0.0.1:3456 live editor UI
```
Check: bubble over the right speaker, nobody cut off or overlapping, actions read clearly, right people in each place.

**Step 6 — Render & QA**
```bash
node <SKILL>/engine/make.js --play screenplay.json --out output --preview --qa --thumb  # + --vertical (9:16), --fast / --fps 24, --no-cache, --voice v.mp3 --json v.json (or --srt v.srt)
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
engine/make.js        --design | --play | --auto | --storyboard | --editor  [--stills] [--preview] [--qa] [--thumb] [--fast] [--fps N] [--no-cache] [--vertical|--aspect 9:16] [--audio-only] [--voice --json|--srt] [--sounds dir]
engine/play.js        screenplay director (staging, actions, camera grammar, bubbles, inserts, sound cues)
engine/actions.js     `do` list -> timeline per character     engine/motion.js  poses, walking styles, joint solving
engine/designer.js    character spec -> drawing     engine/envs.js  locations (165)  engine/animals.js  animals (114 + motion/calls)
engine/props.js       props (138) + portraits      engine/story.js  bible loader   engine/auto.js     keyword auto-director
engine/framework.js · lib.js · scenes.js · render.js · audio.py · cast_presets.js · tools/{inspect,design,sheet,editor,analyze_voice}.js
references/screenplay.md  character-design.md  environment-design.md  story-bible.md  api.md  directing-playbook.md  style-guide.md
assets/motion_reference/  pictures of every pose, walk and gesture (rebuild: node engine/tools/poses.js)
examples/salma/       widow story — screenplay mode, no voice (recommended reference)
examples/episode1/    hand-coded storyboard with a voice-over       examples/mitu/  auto mode with a story bible
assets/               style frames, design sheets, overviews (envs/chars/114 animals/138 props/42 anim_props), templates (screenplay/voice_srt/modern/thriller/health)
```

## 6. Troubleshooting
- Chromium missing → `cd <SKILL>/engine && npx playwright install chromium`, or set `CHROMIUM_PATH`.
- `screenplay: unknown character/location` → ids must match `characters[].id` / `locations[].id`.
- `"x" is not in the scene cast` → add it to the scene `cast` (use `@off` if it enters later).
- Characters overlap → give explicit cast positions (`id@600`) and walk targets.
- Bubble cut/misplaced → bubbles are placed in screen space automatically; if a speaker is off-frame use `shot: "two"`.
- Render ≈ 1–2 min per minute of video on 4 cores (`--workers N`).
