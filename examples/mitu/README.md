# Example: story-bible driven (auto director)

`story.json` designs a completely different cast (young woman narrator, grandmother, little boy, bearded uncle,
woman officer, phone caller, a cow and a dog) and 8 locations, and maps them onto the episode-1 voice track
(it reuses `../episode1/data/voice.mp3` + `transcript.json` only to demonstrate the pipeline).

```bash
node ../../engine/make.js --design --story story.json --out output                       # character + location sheets
node ../../engine/make.js --auto --voice ../episode1/data/voice.mp3 --json ../episode1/data/transcript.json --story story.json --out output --preview
```
