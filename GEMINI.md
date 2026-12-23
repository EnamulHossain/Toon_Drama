# Agent instructions
This folder is the **bangla-toon-drama** skill. Read `SKILL.md` first and follow it exactly.
With a voice-over: run `engine/make.js --start <folder>` first and follow the `TASK.md` it writes. Always run `engine/make.js --check --play screenplay.json` before rendering.
Task pattern: the user gives a story script (+ optional voice-over & timestamp JSON) → design cast & locations, render design sheets, write screenplay.json with a visual plan per line, render with `engine/make.js --play`.
Bangla flat-2D cartoon drama MP4 with `engine/make.js` (auto mode, or director mode with a hand-written storyboard).

**Gap-Filling Rule (No Generic Substitutes):**
If a location, action, or prop needed by the screenplay or visual guideline is missing (or too generic), do NOT fall back to a generic substitute — design and add it in code/SVG matching the flat-2D `#2b211b` outline style:
- **Location:** Custom layers (`bg`, `mid`, `fg`, `pitFg` + `anchors`/`zones`) under `<story>/bgs/` (`type: "image"`), or a reusable preset in `engine/envs.js` (+ `node engine/tools/refdocs.js`).
- **Action:** Add the verb/motion in `engine/actions.js` + `engine/motion.js` (+ `engine/catalog.js`), verify with `node examples/actions_lib_test.js` (+ `node engine/tools/refdocs.js`).
- **Prop:** Add the SVG renderer in `engine/props.js`.
- **Verify:** Always verify every new location, action, and prop visually with `--design` and `--stills` before finalizing.

**Low-Token Input Rule:**
- Do NOT read raw `words.json`, long `.srt` files, or full `engine/*.js` source files directly.
- Always run `node engine/make.js --start <folder>` first (plus `--plan visual.md --out <dir>` when `visual.md` has `## 0:12–0:20 [place, time]` headers) and read only the compact `lines.md`, `TASK.md`, `visual_plan.json`/`visual_plan.md`, and draft `screenplay.json`.
- Use targeted searches/line ranges when editing `engine/` and inspect only `design/lineup.jpg`, new custom assets, and key `--stills` frames.

**Render Gate & ETA Progress Rule:**
- Stop after `--check` (0 errors) and `--stills` and give the user the exact final render command to run in their Windows/Linux terminal. Do NOT start full MP4 rendering without explicit user permission.
- If the user explicitly asks you to render, run it and provide periodic progress updates including % complete and estimated remaining time (ETA).
