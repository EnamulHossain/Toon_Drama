# Agent instructions
This folder is the **bangla-toon-drama** skill. Read `SKILL.md` first and follow it exactly.
With a voice-over: run `engine/make.js --start <folder>` first and follow the `TASK.md` it writes. Always run `engine/make.js --check --play screenplay.json` before rendering.
Task pattern: the user gives a story script (+ optional voice-over & timestamp JSON) → design cast & locations, render design sheets, write screenplay.json with a visual plan per line, render with `engine/make.js --play`.
Bangla flat-2D cartoon drama MP4 with `engine/make.js` (auto mode, or director mode with a hand-written storyboard).
