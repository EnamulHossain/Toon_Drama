# Agent instructions
This folder is the **bangla-toon-drama** skill. Read `SKILL.md` first and follow it exactly.

**Workflow with visual guidance (recommended):**
1. User writes `visual.md` (a Bangla timeline of what to SEE at each time, with `## 0:12–0:20 [place, time]` headers)
2. Run: `node engine/make.js --plan visual.md --out dir` → generates `visual_plan.json` and `visual_plan.md`
3. AI reads `visual_plan.json` and writes `screenplay.json` using the engine's rules (line numbers, props, locations, etc.)
4. Run: `node engine/make.js --check --play screenplay.json` (checks screenplay against plan)
5. Run: `node engine/make.js --play screenplay.json --out dir --stills` (renders stills for review)
6. Run: `node engine/make.js --review --play screenplay.json --out dir` (shows review.html with all beats)
7. User approves: `node engine/make.js --approve --play screenplay.json --out dir`
8. Run: `node engine/make.js --play screenplay.json --out dir --preview --qa` (full video render)

**Without visual guidance (classic):**
With a voice-over: run `engine/make.js --start <folder>` first and follow the `TASK.md` it writes. AI writes screenplay.json. Always run `engine/make.js --check --play screenplay.json` before rendering.

Task pattern: the user gives a story script (+ optional voice-over & timestamp JSON) → design cast & locations, render design sheets, write screenplay.json with a visual plan per line, render with `engine/make.js --play`.
Bangla flat-2D cartoon drama MP4 with `engine/make.js` (auto mode, or director mode with a hand-written storyboard).
