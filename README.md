# Bangla Toon Drama — Skill (যেকোনো গল্প থেকে বাংলা কার্টুন ভিডিও)

**কী করে:** যেকোনো গল্পের script দিলে (voice-over ও `.json`/`.srt` থাকুক বা না থাকুক) AI পুরো ২ডি ফ্ল্যাট-কার্টুন ভিডিও বানায়:
1. গল্প বুঝে **চরিত্র design** (৬০টি প্রিসেট অথবা যেকোনো বয়স/পেশার কাস্টম চরিত্র) ও **১১৪টি প্রজাতির প্রাণী** (সাউন্ড ও মুভমেন্টসহ) সেট করে
2. **২১৪টি লোকেশন** (গ্রাম, ৯০ দশকের গ্রামীণ বাংলা, আধুনিক শহর, ক্যাফে, অফিস, হাসপাতাল, প্রকৃতি, তুষারপাত…) প্যারালাক্স, আলো-ছায়া ও পার্টিকেলসহ সাজায়
3. **Character ও Environment sheet** (৫-ভিউ টার্নঅ্যারাউন্ড + সাইড ভিউ + ২২ এক্সপ্রেশন) তৈরি করে, যাতে চরিত্র পুরো ভিডিওতে একই থাকে
4. প্রতিটা লাইনের জন্য **visual plan** লেখে (`screenplay.json`): `ots` / `dof` ফোকাস ব্লার, `২২`টি এক্সপ্রেশন, হাতের ভঙ্গি (`hand:`), **১৫২**টি প্রপ (`flashlight`/`torch` সহ), **৪২**টি ডায়নামিক সিন-প্রপ (`prop:`), ক্যামেরা মোশন (`cam_zoom_in`, `cam_shake`), `autoSound`, ও ট্রানজিশন
5. **১৬:৯ (YouTube 1920×1080) বা ৯:১৬ (Shorts/Reels `--vertical`) ২৪ FPS** MP4 render করে: অটো-লিপসিঙ্ক, চোখের পলক, অটো-র‍্যাপ বাংলা/ইংলিশ সাবটাইটেল (`.srt`/`.vtt`), শট-লেভেল ক্যাশিং ও QA রিপোর্টসহ

## ভয়েস থেকে ভিডিও (সবচেয়ে সহজ পথ)
একটা ফোল্ডারে `voice.mp3`, `.json` এবং/অথবা `.srt`, আর চাইলে আপনার নির্দেশনা `guide.md` রাখুন।
```bash
node engine/make.js --start my_story                        # খসড়া screenplay.json + lines.md + TASK.md
node engine/make.js --check --play my_story/screenplay.json  # রেন্ডারের আগে ভুল ধরা
```
তারপর AI `TASK.md` দেখে চরিত্র ও অভিনয় বসায়। AI-কে কী লিখবেন: `MASTER_PROMPT.md`।
`.json` আর `.srt` দুটোই দিলে সময় ও বক্তা `.json` থেকে, বানান `.srt` থেকে নেওয়া হয়।

## ধাপগুলো
```bash
bash setup.sh                                                                # একবার (Node 18+, Python 3, ffmpeg, Chromium)
node engine/make.js --design --play screenplay.json --out output             # চরিত্র (সাইড ভিউসহ) ও লোকেশন sheet → output/design/
node engine/make.js --play screenplay.json --out output --stills             # প্রতিটা লাইনের ছবি দেখে ঠিক করুন
node engine/make.js --editor --play screenplay.json --out output             # ইন্টারঅ্যাক্টিভ স্টোরিবোর্ড এডিটর UI (127.0.0.1:3456)
node engine/make.js --play screenplay.json --out output --preview --qa --thumb  # ফাইনাল 16:9 ভিডিও (+ --vertical দিয়ে 9:16 Shorts)
```

### ভয়েস-ওভার (`.mp3` + `.json` / `.srt`)
* screenplay-তে `"voice": { "audio": "voice.mp3", "srt": "voice.srt" }` (অথবা `"transcript": "transcript.json"`) দিন, আর প্রতিটা বিটে `"lines": [শুরু, শেষ]` বাক্য নম্বর বসান (`node engine/tools/inspect.js voice.srt` বা `voice.json` দিয়ে দেখুন)।
* আসল sound effect বা মিউজিক থাকলে `sounds/` ফোল্ডারে রাখুন (`birds.mp3`, `rain.wav`, `music_sad.mp3`…)—তখন বিল্ট-ইন সাউন্ডের বদলে সেগুলোই বাজবে।

## অন্য AI-তে ব্যবহার
* **Claude Code:** ফোল্ডারটা `~/.claude/skills/bangla-toon-drama/`-এ রাখুন, তারপর বলুন "এই script দিয়ে ভিডিও বানাও"।
* **OpenCode / Codex / Cursor / Gemini CLI / Antigravity:** ফোল্ডারটা প্রজেক্টে রাখুন (`AGENTS.md`/`GEMINI.md` আছে), অথবা বলুন `"Read bangla-toon-drama/SKILL.md and follow it"`।
* **ChatGPT/Gemini web:** শুধু `screenplay.json` লিখে দেবে; ভিডিও নিজের কম্পিউটারে বানাতে হবে।

উদাহরণ: `examples/voice_episode/screenplay.json` (**ভয়েসসহ সম্পূর্ণ ভিডিও**), `examples/acting_test/screenplay.json` (সব অভিনয়), `examples/salma/screenplay.json` ("সালমার কাঁথা", আপডেটেড `--play` নমুনা), `examples/episode1/` (voice সহ `--storyboard`), `assets/templates/voice_srt_drama.template.json` (`.mp3` + `.srt` + `preset` টেমপ্লেট)।
