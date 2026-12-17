# Style guide — Bangla Toon Drama

## Proportions (adult, scale 1)
- Total height ≈ 300 units for an adult: feet 0, hips −96, sloped shoulders −186, visible neck, realistic oval head radius 30.
- Head : body about 1 : 5 to 1 : 6 (adults). Legs are outlined limbs (9.5 wide, trousers 11.5) with shoes; hips → knees → ankles bend like real legs.
- Arms: two segments (42 + 38), about 9 units thick with outline; hands have separate fingers (`open_palm fist pointing count1-5 thumbs_up grip flat`).
- Head radius: adults 30, `child`/`teen` 29, `baby` 32, `middle` 31; children look small because the whole figure is scaled (table in `character-design.md`). Heads and faces are drawn at a design size of 56 and scaled down, so face sizes below are in that design size.

## Line & colour
- Outline `#2b211b`, 3 px (2–2.6 for small details). Flat fills, no gradients on characters.
- Skin: `#f0c38e` (default), `#ecb886`, `#e3ad78`, `#d9a06c` (darker), `#e7b985` (elders).
- Hair `#2a2320`, grey hair `#cfc9bd`/`#cfcac0`, grey dark `#a29b8f`.
- Clothes palette: off-white `#f1ece0`, white `#f4efe3`, shirt blue `#6a90b8`, school navy `#30508a`,
  maroon `#7d3a2c`, orange `#e0703a`, red `#b5202f`/`#c9352b`, lungi blue `#56698a`, lungi green `#5d7d4c`.
- Environment: sky `#aebbbd→#d8d9cc`, ground `#cdb07a→#dcc394`, field `#6f9a4d`, mud wall `#c98a52` with
  darker blotches, thatch `#d9b35c` with `#a98336` strokes, door teal `#3f8ea2`, window `#4a2d1f` with bars.
- Grade: warm base tint `#d8b478` at 9% + paper texture & animated grain overlay (multiply), soft vignette `#2a1a0c` at edges. Plus 5 optional cinematic `grade` presets (`vintage_sepia`, `cool_thriller`, `golden_drama`, `noir_mono`, `vibrant_morning`).
- Lighting & Depth: directional `rim` highlights (`#ffd27a` golden hour, `#f2a47a` dusk, `#8eaee6` outdoor night, `#ffcf7a` lamp), `shadowVec` time-of-day ground shadows, DoF background blur (`dof1` / `dof2` / `fgSoft` on close/ots/medium shots), multi-plane `midParallax`, and water/glossy-floor `<clipPath>` reflections below character feet.
- Night: multiply `#1b2140` ~52–58% + warm lantern radial glow (`screen`). Memory: multiply `#f2cf8a` 28% + white edges.

## Faces & expressions
- Eyes (design size 56): white ovals 21×19 at ±20 from centre (foreshortened cleanly during `3/4` turns), pupil r 4.3 with tiny white highlight + subtle eye-dart & irregular procedural blinks; eyelids cover the top (`0` wide, `0.25` neutral, `0.42` sad/angry, `0.8` sleepy, `0.95` blink/sleep). Special styles: `happy_arc`, `calm_arc`, `heart`.
- Brows: thick 4.6 strokes; `[inner, outer]` lift. Angry `[-7, 5]`, sad `[7, -4]`, surprised `[8, 8]`, confused asymmetric.
- Mouth & lip-sync: tiny `line` at rest; speech shapes `line` (lips closed: প ফ ব ভ ম) · `mid` · `open` (আ) · `o` (উ ও) · `wide` (ই এ, স শ চ জ; shows teeth), chosen from the letters of each word (`visemes.js`, works with and without a voice) and blended over ~55 ms; `smile`, `frown`, `tight`, `wavy`, `smirk`, `laugh`, `jaw_drop`, `wavy_open`, `cry`. With a voice, `analyze_voice.py` writes the loudness of every frame into `visemes.json`: silence closes the mouth, a quiet voice opens it less.
- Face FX tags: `blush_glow`, `sweat_drop`, `eye_sparkle`, `anger_vein`, `question_mark`, `bang_mark`, `heart_pop`, `zzz`, `sigh_wave`.

## Motion & Staging
- Follow-through & secondary physics: damped spring recoil on stop (`vel`), velocity/wind sway on `coat`, `orna`, `hijab`, `keffiyeh`, `tie`, `bag`, `braid`, `long` hair, and `skirt`, plus torso `lean` and walk/run `sqX`/`sqY` squash-and-stretch.
- Smooth Pose-Blending State Machine interpolates arm angles and `headTilt` over `0.28s` across continuous beats, while listeners give subtle natural micro-nods.
- `run` mode runs at ~1.9× walk cadence (`13.5` rad/s) with forward lean and pumped bent arms; `2.5D` cast tags (`@back`, `@mid`, `@front`) scale perspective depth.

## Typography
- Hind Siliguri `700` for bubbles and cards, `600` for subtitles; 30–36 px in bubbles (auto-styled `normal`, `thought`, `angry`, `phone`, `whisper`), `40 px` 16:9 subtitles (auto-wrapped cleanly via `wrap()`, 30–38 px for 2+ lines / 9:16 vertical).
- Bubble: `#fbf9f3` fill, 3.2 px outline, 16 px corner radius, tail toward the speaker's head.
- Subtitle: centred at bottom (`y 1010` / `y 1042` wrapped, or lower portrait safe zone in `9:16`) on a 55% dark rounded pill, plus companion `.srt` and `.vtt` caption files exported automatically.

## Body views
Front, 3/4 (in talk), exact side (walking, sitting, working; `engine/profile.js`), back. A person turns through these smoothly. Pictures: `assets/motion_reference/sheets/`.

## Camera
- Calm: zoom 1.0–1.3, slow `eio`/Bezier pushes (`snappish`, `gentle`, `dramatic`, `overshoot` or custom `[x1, y1, x2, y2]`). Emotion: 1.9–3.6 close-ups with DoF separation. Shock: snap zoom + `cam_shake` jitter.
- Side-by-side (`16:9`) or top/bottom (`9:16`) split-screen (`split`) for phone calls across locations.
- Keep a character's side (left/right) within a scene; speakers/listeners turn (`3/4L`/`3/4R`/`back`) naturally.

## Sound
- Fixed multi-bus gain staging in `audio.py` (with voice): voice **−20 dBFS**, music bed **−32 dBFS** (ducked under voice), ambience **−57 dBFS**, effects **−48 dBFS** (or −25 / −50 / −41 dBFS without voice).
- Voice-over: the mouth shapes are made from the real sound and the words of the transcript.
- Stereo spatiality: positional SFX panning (`pan`), stereo widening on music/ambience, frame-synced `step_hit` footstep SFX matching walk/run cadence, and scene-level `acoustics` room reverb/EQ (`indoor`, `hall`, `street`, `outdoor`).
- Final loudness −16 LUFS (with voice; −18 silent), true peak −1.5 dB, AAC 192 kbps, 48 kHz (custom files in `sounds/` replace built-in synths).


### Mouth shapes (lip-sync)
Eight shapes follow the Bangla sounds: `line` (প ব ম, lips together) · `fv` (ফ ভ, upper teeth on the lower lip) · `dent` (ত থ দ ধ ন ল র, tongue tip behind the teeth) · `mid` (other consonants, অ) · `open` (আ) · `u` (small pucker: উ ূ) · `o` (ও ো) · `wide` (ই এ and স শ চ জ). The feeling reshapes the same sound: angry is wide and clenched with teeth, sad is small and low, crying is tall and trembles, surprised is tall and narrow, happy is wide.
