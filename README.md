# Bangla Toon Drama — Skill (যেকোনো গল্প থেকে বাংলা কার্টুন ভিডিও)

**কী করে:** যেকোনো গল্পের script দিলে (voice-over থাকুক বা না থাকুক) AI পুরো ভিডিও বানায়:
1. গল্প বুঝে **চরিত্র design** (মুরুব্বি, মহিলা, বিধবা, বাচ্চা, শিশু, প্রাণী…) আর **লোকেশন design** (উঠান, রান্নাঘর, হাট, নদী, স্কুল…)
2. **Character sheet আর environment sheet** তৈরি করে, যাতে চরিত্র পুরো ভিডিওতে একই থাকে
3. প্রতিটা লাইনের জন্য **visual plan** লেখে (`screenplay.json`): কে বলছে, কী দেখাবে, ক্যামেরা কতটা কাছে, কে কী করছে (হাঁটা, দেওয়া, জড়িয়ে ধরা, সেলাই, রান্না…), কোন জিনিসের close-up
4. **ভিডিও render** করে: lip-sync, সিনেমার মতো cut, transition, একটানা মিউজিক, আবহ শব্দ; সংলাপ bubble-এ, narration subtitle-এ

## ধাপগুলো
```
bash setup.sh                                                    # একবার (Node 18+, Python 3, ffmpeg লাগবে)
node engine/make.js --design --play screenplay.json --out output  # চরিত্র আর লোকেশনের sheet → output/design/
node engine/make.js --play screenplay.json --out output --stills  # প্রতিটা লাইনের ছবি দেখে ঠিক করুন
node engine/make.js --play screenplay.json --out output --preview # ফাইনাল ভিডিও
```
Voice-over থাকলে: screenplay-তে `"voice": {"audio": "...mp3", "transcript": "...json"}` দিন, আর প্রতিটা লাইনে `"lines": [শুরু, শেষ]` বাক্য নম্বর (`node engine/tools/inspect.js voice.json` দিয়ে দেখুন)।
আসল sound effect বা মিউজিক থাকলে `sounds/` ফোল্ডারে রাখুন (যেমন `birds.mp3`, `rain.wav`, `music_sad.mp3`)। তখন সেগুলোই বাজবে।

## অন্য AI-তে ব্যবহার
- **Claude Code:** ফোল্ডারটা `~/.claude/skills/bangla-toon-drama/`-এ রাখুন, তারপর বলুন "এই script দিয়ে ভিডিও বানাও"।
- **OpenCode / Codex / Cursor / Gemini CLI:** ফোল্ডারটা প্রজেক্টে রাখুন (`AGENTS.md`/`GEMINI.md` আছে), অথবা বলুন "Read bangla-toon-drama/SKILL.md and follow it"।
- **ChatGPT/Gemini web:** এরা code চালাতে পারে না; শুধু `screenplay.json` লিখে দেবে, ভিডিও নিজের কম্পিউটারে বানাতে হবে।

উদাহরণ: `examples/salma/` ("সালমার কাঁথা", voice ছাড়া, সবচেয়ে ভালো নমুনা), `examples/episode1/` (voice সহ, হাতে সাজানো)।
