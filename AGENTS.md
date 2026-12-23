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

**Gap-Filling Rule (No Generic Substitutes):**
If a location, action, or prop required by the screenplay or visual guideline is missing from the engine (or too generic to depict the scene accurately), do NOT settle for a generic fallback — design and build it in code/SVG first, matching the flat-2D `#2b211b` outline style:
- **Missing Location:** Build story-specific layered backgrounds (`bg`, `mid`, `fg`, `pitFg` + `anchors`/`zones`) under `<story>/bgs/` using `type: "image"`, or add a reusable preset in `engine/envs.js` and run `node engine/tools/refdocs.js`.
- **Missing Action:** Add the new verb/motion in `engine/actions.js` + `engine/motion.js` (and `engine/catalog.js`), then verify with `node examples/actions_lib_test.js` and `node engine/tools/refdocs.js`.
- **Missing Prop:** Add the flat-2D SVG renderer in `engine/props.js` (using `g`, `rect`, `path`, `circ`, `ell`, `line`).
- **Mandatory Visual Verification:** Always inspect every newly added location, action, and prop by running `--design` and `--stills` before finalizing the screenplay.

**Low-Token Input Rule:**
- **Never read raw large transcript/timing files directly** (`words.json`, long `.srt` files) or dump entire `engine/*.js` files into context.
- **Preprocess with zero-token engine tools first:**
  1. Run `node engine/make.js --start <folder>` and read ONLY the compact `lines.md`, `TASK.md`, and draft `screenplay.json`.
  2. When a `visual.md` timeline exists (with `## 0:12–0:20 [place, time]` headers), run `node engine/make.js --plan visual.md --out <dir>` (also run automatically by `--start`) and read `visual_plan.json` / `visual_plan.md`.
- **Targeted reads & image discipline:** Use `grep`/line ranges when editing `engine/` for Gap-Filling, and inspect only `design/lineup.jpg`, newly built custom assets, and key `--stills` frames (avoid opening every redundant image).

**Render Gate & ETA Progress Rule:**
- **Stop before full MP4 render:** Complete `--check` (0 errors) and `--stills`, then STOP and provide the exact final render command for the user's Windows/Linux terminal (`node engine/make.js --play <screenplay.json> --out <dir> --preview --qa --thumb`). Do NOT launch the final MP4 render automatically.
- **If the user asks you to render:** Start it only after explicit confirmation, and give periodic progress updates with percentage and estimated remaining time (ETA) from the live render output so the user always knows how long is left.
