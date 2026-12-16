# Story bible — `story.json` (`--auto`) vs `screenplay.json` (`--play`)

The story bible is written by the agent after reading the script. It is the single source of truth for who looks like
what, where scenes happen, and who is on screen. Sentence numbers come from `engine/tools/inspect.js` (`.json` or `.srt`).
*(With a voice-over the usual way is `node engine/make.js --start <folder>`, which drafts a `screenplay.json`; see `references/screenplay.md`.)*
*(Note: For full shot-by-shot directing, prefer `screenplay.json` via `--play` — see `references/screenplay.md`. `story.json` alone works with `--auto`.)*

```jsonc
{
  "title": "মিতুর গল্প",
  "titleCard": null,                                   // or { "text": "মিতুর গল্প", "sub": "পর্ব ১" }  (adds a 3 s intro)
  "endCard":   { "text": "চলবে…", "sub": "পর্ব ২ — শীঘ্রই" },   // or null (fades to black)
  "narrator":  { "speaker": 0, "character": "mitu", "onScreen": true },  // character:null = off-screen storyteller; whole field null = no narrator
  "narratorDialogue": [22, 23],                         // narrator sentences spoken ON SCREEN (bubbles, not subtitles). Optional: auto-detected
  "characters": [
    { "id": "mitu", "name": "মিতু", "speaker": 0, "gender": "female", "age": "young", "skin": "wheat",
      "hair": { "style": "braid" }, "outfit": { "type": "salwar_kameez", "colors": { "top": "teal", "scarf": "yellow" } },
      "face": { "earrings": true }, "description": "২৪ বছরের শিক্ষিত বেকার মেয়ে" },
    { "id": "dadi", "name": "দাদি", "speaker": 1, "gender": "female", "age": "elder", "hair": { "style": "lowbun", "color": "white" },
      "headwear": "ghomta", "outfit": { "type": "saree", "colors": { "top": "white", "accent": "green" } }, "face": { "glasses": true }, "props": ["stick"] },
    { "id": "caller", "speaker": 5, "gender": "male", "age": "adult", "headwear": "cap", "silhouette": true, "onPhone": true, "phoneLocation": "alley" },
    { "id": "lali", "name": "লালী", "kind": "animal", "species": "cow", "color": "#c9784a", "spots": "#f2efe6" },
    { "id": "baba", "preset": "BABA", "speaker": 3 }        // or reuse a ready-made preset from engine/cast_presets.js
  ],
  "locations": [
    { "id": "uthon", "name": "বাড়ির উঠান", "type": "courtyard", "time": "morning", "extras": ["hens", "goat", "tube_well"] },
    { "id": "ghor",  "type": "room", "time": "day" },
    { "id": "nodi",  "type": "river", "time": "golden", "weather": "clear", "extras": ["duck"] }
  ],
  "scenes": [
    { "from": 0,  "to": 5,  "location": "uthon", "time": "morning", "characters": ["mitu", "lali"], "mood": "theme" },
    { "from": 13, "to": 13, "location": "nodi",  "characters": ["mitu", "dadi"], "memory": true },
    { "from": 40, "to": 51, "location": "ghor",  "time": "night", "characters": ["mitu"], "mood": "tense", "weather": "rain" }
  ],
  "inserts": [ { "at": 24, "type": "money", "value": "২০" }, { "at": 30, "type": "text", "value": "চাকরির চিঠি" } ],
  "gaps": [ [60.24, 1.5] ],                              // silent beats in VOICE time (seconds)
  "autoGaps": true,                                      // small pauses before crying/tense lines and night scene changes
  "fix": [ ["interview", "ইন্টারভিউ"] ]                   // display-only text replacements
}
```

## Fields
- `characters[].speaker` — speaker id(s) in the transcript (number or array). Non-speaking characters omit it.
- `characters[]` human fields → see `character-design.md`. `preset` picks a ready character from `engine/cast_presets.js`; `params: {…}` overrides raw drawing params; `kind: "animal", species` picks an animal species.
- `onPhone: true` — heard over the phone → split-screen (`split` in `screenplay.json` or automatic in `auto.js`); `phoneLocation` = location id or type for their half.
- `silhouette: true` — always drawn as a black silhouette with warm rim light (mystery callers/villains).
- `scenes[]` — inclusive sentence ranges (`from`..`to`); cover all sentences in order. `characters` = everyone physically present (stage order = left→right slots). `mood`: `theme sad memory sparse swell light happy tense none`.
  `memory: true` = flashback look. `time`/`weather`/`grade`/`acoustics`/`particles` override the location's defaults (`grade`: `vintage_sepia|cool_thriller|golden_drama|noir_mono|vibrant_morning`; `acoustics`: `indoor|hall|street|outdoor`).
- `autoSound: true` / `endMusic` — enables situational ambience + frame-synced footsteps + animal calls (`autoSound`), and music mood under the end card (`endMusic`).
- `inserts[].type`: `money` (wallet with `value` taka), `phone` (incoming call screen), `text` (paper card with
  `value` text — letters, signs, SMS), `clock` (racing wall clock), `object` (`prop`, `scale`). `at` = sentence number; the insert takes the second half of that beat.

## Checklist before rendering
- Every speaker id in `inspect.js` maps to a character (or is the narrator).
- Every sentence is covered by exactly one scene; scene `characters` include the speakers of that scene (except phone callers).
- Distinct designs: no two characters share both hair style and main colour; children/animals small; elders old.
- Locations exist for every scene; times make sense (night after evening…).
