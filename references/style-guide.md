# Style guide — Bangla Toon Drama

## Proportions (adult, scale 1)
- Total height ≈ 300 units: feet 0, hips −96, shoulders −186, head centre ≈ −238, head radius 61.
- Head : body ≈ 0.4. Legs are 5.5-unit sticks (dark `#2b211b`) with 21×11 oval shoes.
- Arms: two segments (38 + 34), 9 units thick with outline, round 6.5-unit hands.
- Children: head radius 56–58 and the whole character scaled 0.82–0.9. Big men: R 63–65, torso 64–66.

## Line & colour
- Outline `#2b211b`, 3 px (2–2.6 for small details). Flat fills, no gradients on characters.
- Skin: `#f0c38e` (default), `#ecb886`, `#e3ad78`, `#d9a06c` (darker), `#e7b985` (elders).
- Hair `#2a2320`, grey hair `#cfc9bd`/`#cfcac0`, grey dark `#a29b8f`.
- Clothes palette: off-white `#f1ece0`, white `#f4efe3`, shirt blue `#6a90b8`, school navy `#30508a`,
  maroon `#7d3a2c`, orange `#e0703a`, red `#b5202f`/`#c9352b`, lungi blue `#56698a`, lungi green `#5d7d4c`.
- Environment: sky `#aebbbd→#d8d9cc`, ground `#cdb07a→#dcc394`, field `#6f9a4d`, mud wall `#c98a52` with
  darker blotches, thatch `#d9b35c` with `#a98336` strokes, door teal `#3f8ea2`, window `#4a2d1f` with bars.
- Grade: multiply `#c9a36a` at 14%, paper texture + grain overlay (multiply), vignette `#2a1a0c` 60% at edges.
- Night: multiply `#1b2140` ~58% + warm lantern radial glow (screen). Memory: multiply `#f2cf8a` 28% + white edges.

## Faces & expressions
- Eyes: white ovals 21×19 at ±20 from centre, pupil r 4.3 with a tiny white highlight; eyelids cover the
  top (0 = wide, 0.25 neutral, 0.4 sad/angry, 0.8 sleepy), with a lid line.
- Brows: thick 4.6 strokes; `[inner, outer]` lift. Angry `[-7, 5]`, sad `[7, -4]`, surprised `[8, 8]`.
- Mouth: tiny line by default; `open` (dark red with tongue) for talking peaks, `mid` for half-open.

## Typography
- Hind Siliguri 700 for bubbles and cards, 600 for subtitles; 30–36 px in bubbles, 40 px subtitles.
- Bubble: `#fbf9f3` fill, 3.2 px outline, 16 px corner radius, tail toward the speaker's head.
- Subtitle: centred at y 1010 on a 55% dark rounded pill.

## Camera
- Calm: zoom 1.0–1.3, slow 3–6 s moves. Emotion: 1.6–2.4 close-ups. Shock: snap zoom 0.3 s + shake.
- Keep a character's side (left/right) within a scene; the listener looks at the speaker.

## Sound
- Voice peaks at −1 dB; music bed ≈ 14 dB under the voice and ducked further while speaking; SFX ≈ 9 dB under.
- Final loudness −16 LUFS, true peak −1.5 dB, AAC 192 kbps, 48 kHz.
