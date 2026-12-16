# 🎬 Bangla Toon Drama — মাস্টার প্রম্পট

নিচের বক্সটা কপি করে যেকোনো AI-কে দিন (ফোল্ডার, `.mp3`, `.json`, `.srt` আর আপনার নির্দেশনা সহ)। `[ ]`-এর জায়গাগুলো পূরণ করুন।

```markdown
তুমি **bangla-toon-drama** ইঞ্জিন দিয়ে একটি বাংলা ২ডি কার্টুন ড্রামা ভিডিও বানাবে, আমার এই কম্পিউটারেই।

## আমার দেওয়া জিনিস
- ইঞ্জিন ফোল্ডার: [পাথ]
- গল্পের ফোল্ডার (ভিতরে voice.mp3, words.json, voice.srt, guide.md): [পাথ]
- রেশিও: [16:9 বা 9:16]
- চরিত্র ও ভিজ্যুয়াল নির্দেশনা (guide.md-এ না থাকলে এখানে): [ ]

## আগে পড়ো
`SKILL.md`, `references/directing-playbook.md`, `references/screenplay.md`, `references/character-design.md`, `references/environment-design.md`।
ভালো উদাহরণ: `examples/voice_episode/screenplay.json` (ভয়েসসহ সম্পূর্ণ ভিডিও)।

## ধাপ (ক্রম বদলাবে না)
1. **শুরু:** `node engine/make.js --start [গল্পের ফোল্ডার]`
   তৈরি হয় `screenplay.json` (প্রতিটা লাইন ও বক্তা বসানো), `lines.md` (সব বাক্য নম্বরসহ) আর `TASK.md` (কাজের তালিকা ও আমার নির্দেশনা)। **`TASK.md` পড়ে সেই মতো চলো।**
   খসড়ার জায়গা, সময়, আবেগ, বয়স ও নারী/পুরুষ শুধু **অনুমান**। গল্প পড়ে নিজে ঠিক করো।
2. **চরিত্র ও জায়গা:** `characters` আর `locations` ঠিক করো, তারপর
   `node engine/make.js --design --play [ফোল্ডার]/screenplay.json --out [ফোল্ডার]/output` দিয়ে ছবি বানিয়ে দেখো।
3. **অভিনয়:** প্রতিটা বিটে কথাটা যা বলছে ছবিতে তা-ই দেখাও (`do`, `insert`, `emotion`, `face`, `shot`, `on`)। সব `_todo` মুছে দাও।
4. **পরীক্ষা:** `node engine/make.js --check --play [ফোল্ডার]/screenplay.json`
   একটাও ERROR রাখবে না। প্রতিটা WARNING পড়ে ঠিক করো।
5. **স্থির ছবি:** `node engine/make.js --play [ফোল্ডার]/screenplay.json --out [ফোল্ডার]/output --stills`
   `output/stills/`-এর **প্রতিটা ছবি নিজে দেখো**: বাবল ঠিক বক্তার মাথায় কি না, কেউ কাটা পড়ল বা একে অন্যের উপর দাঁড়াল কি না, কাজটা বোঝা যাচ্ছে কি না।
6. **রেন্ডার:** উপরের কমান্ডে `--stills` বাদ দিয়ে `--preview --qa --thumb` (9:16 হলে ২, ৪, ৫, ৬ সব ধাপে `--vertical`)।

## চরিত্রের নিয়ম
- `gender`: `male` / `female`। `age`: `baby` `toddler` `child` `teen` `young` `adult` `middle` `elder`।
- পোশাক `outfit.type`: `lungi_shirt lungi_ganji panjabi_lungi panjabi_pajama shirt_pants tshirt_pants suit school_boy school_girl frock boy_kid saree salwar_kameez long_dress burqa thobe doctor police farmer imam baby_wrap`।
- ছেলে বা শিশুর ঠোঁটে রঙ বা চোখে পাপড়ি নয়; শিশুর দাড়ি-গোঁফ নয়।
- পুরো ভিডিওতে একই চরিত্রের চেহারা ও পোশাক একই। দুজন যেন দেখতে এক না হয়।

## পরিচালনার নিয়ম
- **শট:** `wide` `full` `two` `ots` `medium` `close` `extreme` `insert`। দৃশ্য শুরু `wide`/`full`, কথায় `medium`, শুধু আবেগের চূড়ায় `close`। একই ছবি পরপর ৪ বার নয়।
- **ভয়েস:** প্রতিটা বিটে `"lines": [প্রথম, শেষ]` (নম্বর `lines.md`-এ)। বাক্য ক্রমে থাকবে, একটাও বাদ যাবে না। `"say"` নয়। এক বিটে একজন বক্তা। বিট ৮-১০ সেকেন্ডের বেশি হলে ভাগ করো।
- **কাজ (`do`):** বাছার আগে ছবি দেখো `assets/motion_reference/actions/<নাম>.jpg`। যেমন:
  - হাঁটা: `walk:a>900:tired`, `enter:a:door>700`, `exit:a:door`, `walk_with:a,b>1200`, `climb:a>900`
  - বসা-শোয়া: `sit:a:sofa`, `sit:a:bench`, `floor:a`, `lie:a`, `stand:a`
  - দুজনে: `give:a>b:money`, `console:a:b`, `hug:a,b`, `support:a,b>900`, `hold_child:a:c`
  - জিনিস: `hold:a:file`, `pick:a:bag`, `headload:a:fruit_basket`, `push:a>900`, `open_door:a`
  - যানবাহন: `ride:driver,passenger:rickshaw>1900`, `ride:a:cycle>off`, `ride:a,b:boat>1000`
  - প্রতিক্রিয়া ও ইশারা: `react:b:startle:0.4`, `sigh:a`, `count:a:3`, `point:a>b`
- **অভিব্যক্তি মাঝপথে বদলানো:** `"face": {"a": "happy>sad@0.5"}`।
- **ফোনে কথা:** `"split": ["a","b"]` আর `"do": ["phone:a","phone:b"]`।
- **শব্দ:** ডিফল্টে শুধু সঙ্গীত। দরকার হলে `ambience` বা `sfx`।

## শেষে আমাকে জানাও (বাংলায়, সংক্ষেপে)
MP4-এর পাথ, দৈর্ঘ্য, `--check`-এ কী রইল, কোন জিনিস তুমি অনুমান করেছ, আর কোনটা যাচাই করতে পারোনি (যেমন শব্দ শোনা)।
```
