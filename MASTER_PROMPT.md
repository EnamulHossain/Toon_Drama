# 🎬 Bangla Toon Drama — মাস্টার প্রম্পট

নিচের বক্সটা কপি করে যেকোনো AI-কে দিন (ফোল্ডার, `.mp3`, `.json`, `.srt` আর আপনার নির্দেশনা সহ)। `[ ]`-এর জায়গাগুলো পূরণ করুন।

```markdown
তুমি **bangla-toon-drama** ইঞ্জিন দিয়ে একটি বাংলা ২ডি কার্টুন ড্রামা ভিডিও বানাবে, আমার এই কম্পিউটারেই।

## আমার দেওয়া জিনিস

- ইঞ্জিন ফোল্ডার: [পাথ]
- গল্পের ফোল্ডার (ভিতরে voice.mp3/voice.wav , words.json, voice.srt, guide.md, এবং থাকলে visual.md): [পাথ]
- রেশিও: [16:9 বা 9:16]
- চরিত্র ও ভিজ্যুয়াল নির্দেশনা (guide.md-এ না থাকলে এখানে): [ ]

## আগে পড়ো

`SKILL.md`, `references/directing-playbook.md`, `references/screenplay.md`, `references/character-design.md`, `references/environment-design.md`।
ভালো উদাহরণ: `examples/voice_episode/screenplay.json` (ভয়েসসহ সম্পূর্ণ ভিডিও)।

## ধাপ (ক্রম বদলাবে না)

1. **শুরু:** `node engine/make.js --start [গল্পের ফোল্ডার]`
   তৈরি হয় `screenplay.json` (প্রতিটা লাইন, বক্তা, স্মার্ট লোকেশন, `envState`, `sfx` বসানো), `lines.md` (সব বাক্য নম্বরসহ) আর `TASK.md`। ফোল্ডারে `visual.md` থাকলে `--start` নিজেই `visual_plan.json` বানিয়ে খসড়ায় ম্যাপ করে দেয় (অথবা আলাদাভাবে `node engine/make.js --plan visual.md --out [ফোল্ডার] --scaffold`)। **`TASK.md` পড়ে সেই মতো চলো।**
   খসড়ার জায়গা, সময়, আবেগ, বয়স ও নারী/পুরুষ শুধু **অনুমান**। গল্প পড়ে নিজে ঠিক করো।
2. **চরিত্র ও জায়গা:** `characters` (সঠিক `bodyProfile` সহ) আর `locations` (দরকার হলে `type: "image"` / হাইব্রিড `layers`) ঠিক করো, তারপর
   `node engine/make.js --design --play [ফোল্ডার]/screenplay.json --out [ফোল্ডার]/output` দিয়ে ছবি বানিয়ে দেখো।
3. **অভিনয়:** প্রতিটা বিটে কথাটা যা বলছে ছবিতে তা-ই দেখাও (`do`, `insert`, `emotion`, `face`, `shot`, `on`, `envState`)। সব `_todo` মুছে দাও।
4. **পরীক্ষা:** `node engine/make.js --check --play [ফোল্ডার]/screenplay.json`
   একটাও ERROR রাখবে না। ভয়েস-অ্যাকশন ভ্যালিডেটরের প্রতিটা WARNING পড়ে ঠিক করো।
5. **স্থির ছবি ও রিভিউ:** `node engine/make.js --play [ফোল্ডার]/screenplay.json --out [ফোল্ডার]/output --stills`
   `output/stills/`-এর **প্রতিটা ছবি নিজে দেখো**: বাবল ঠিক বক্তার মাথায় কি না, কেউ কাটা পড়ল বা একে অন্যের উপর দাঁড়াল কি না, কাজটা বোঝা যাচ্ছে কি না। `plan` থাকলে `--review` চালাও এবং আমার অনুমোদনের পর `--approve` চালাও।
6. **রেন্ডার গেট (অনুমতি ছাড়া ফাইনাল MP4 রেন্ডার নয়):** `--check` (০ ERROR) ও `--stills` পর্যন্ত করে **থেমে যাও** এবং আমাকে আমার Windows/Linux টার্মিনালে চালানোর জন্য ফাইনাল রেন্ডার কমান্ড দাও (`--preview --qa --thumb`, 9:16 হলে `--vertical`)।
   - যদি আমি স্পষ্টভাবে **"এখন রেন্ডার শুরু করো"** বলি, তবেই রেন্ডার চালু করবে—এবং চালু থাকাকালীন কিছুক্ষণ পর পর লাইভ লগ দেখে **কত শতাংশ (%) শেষ হয়েছে ও আনুমানিক আর কতক্ষণ লাগবে (ETA)** আমাকে জানাবে।

## চরিত্রের নিয়ম

- `gender`: `male` / `female`। `age`: `baby` `toddler` `child` `teen` `young` `adult` `middle` `elder`।
- `bodyProfile`: `default` `elder` `child` `villain` `possessed` `timid` `female_grace`।
- পোশাক `outfit.type`: `lungi_shirt lungi_ganji panjabi_lungi panjabi_pajama shirt_pants tshirt_pants suit school_boy school_girl frock boy_kid saree salwar_kameez long_dress burqa thobe doctor police farmer imam baby_wrap`।
- ছেলে বা শিশুর ঠোঁটে রঙ বা চোখে পাপড়ি নয়; শিশুর দাড়ি-গোঁফ নয়।
- পুরো ভিডিওতে একই চরিত্রের চেহারা ও পোশাক একই। দুজন যেন দেখতে এক না হয়।

## পরিচালনার নিয়ম

- **শট ও ক্যামেরা:** `wide` `full` `two` `ots` `medium` `close` `extreme` `insert`। `move`: `push` `pull` `pan` `follow` `drone_pan` `drone_pan_left` `drone_pan_right` `cam_shake`। দৃশ্য শুরু `wide`/`full`, কথায় `medium`, শুধু আবেগের চূড়ায় `close`। একই ছবি পরপর ৪ বার নয়।
- **ভয়েস:** প্রতিটা বিটে `"lines": [প্রথম, শেষ]` (নম্বর `lines.md`-এ)। বাক্য ক্রমে থাকবে, একটাও বাদ যাবে না। `"say"` নয়। এক বিটে একজন বক্তা। মাল্টি-অ্যাকশন বিটে `"autoSplit": true` রাখো বা ৮-১০ সেকেন্ডের বেশি হলে ভাগ করো।
- **কাজ (`do`):** বাছার আগে ছবি দেখো `assets/motion_reference/actions/<নাম>.jpg`। যেমন:
  - হাঁটা ও লেভেল: `walk:a>900:tired`, `enter:a:door>700`, `exit:a:door`, `descend:a:pit`, `climb_out:a`, `step_up:a`, `stagger:a>900`, `backstep:a`
  - বসা-শোয়া-হেলান: `sit:a:sofa`, `sit:a:bench`, `floor:a`, `lie_down:a`, `lean:a:pillar`, `peek:a`, `stand:a`
  - দুজনে ও প্রপ: `give:a>b:money`, `snatch:a>b:spade`, `grab_shoulder:a>b`, `console:a:b`, `hug:a,b`, `dig:a:spade`, `kneel_dig:a`, `hold:a:file`, `drop:a`, `open_door:a`
  - যানবাহন: `ride:driver,passenger:rickshaw>1900`, `ride:a:cycle>off`, `ride:a,b:boat>1000`
  - প্রতিক্রিয়া ও ইশারা: `react:b:startle:0.4`, `faint:a`, `sigh:a`, `count:a:3`, `point:a>b`
- **ইন্টারঅ্যাক্টিভ স্টেট (`envState`):** `fog` (`"none"|"low"|"medium"|"thick"`), `lid` (`"closed"|"opening"|"open"`), `lantern` (`true|false`), `doorOpen`, `inPit`, `pcOff`, `darkness`।
- **অভিব্যক্তি ও সাউন্ড:** মাঝপথে মুখ বদলাতে `"face": {"a": "happy>sad@0.5"}`। ভয়েস পোস্ট-FX: `"voiceFx": "possessed"|"whisper"|"echo"`। ভয়ের আগে মিউট: `"silenceDrop": true`। অটো অ্যাকশন SFX-এর জন্য `"autoSound": true`।

## লো-টোকেন ইনপুট নিয়ম

- বড় কাঁচা ডেটা ফাইল (`words.json`, দীর্ঘ `.srt` বা পুরো `engine/*.js`) সরাসরি পুরোটা পড়বে না।
- প্রথমেই `--start` (এবং `visual.md` থাকলে `--plan`) চালিয়ে শুধু তৈরি হওয়া ছোট **`lines.md`**, **`TASK.md`**, **`visual_plan.json`/`visual_plan.md`** এবং খসড়া **`screenplay.json`** পড়ে কাজ করবে। (রেন্ডারের সময় ইঞ্জিন নিজেই আসল `words.json` ও `voice.mp3` থেকে নিখুঁত টাইমিং ও লিপ-সিঙ্ক নেবে।)
- ইঞ্জিনে গ্যাপ-ফিলিং এডিট করার সময় পুরো ফাইল না পড়ে শুধু নির্দিষ্ট অংশ সার্চ বা লাইন রেঞ্জ ধরে পড়বে।

## গ্যাপ-ফিলিং নিয়ম (জেনেরিক বিকল্প চলবে না)

স্ক্রিনপ্লে বা ভিজ্যুয়াল গাইডলাইনে চাওয়া কোনো **লোকেশন**, **অ্যাকশন** বা **প্রপস** যদি ইঞ্জিনে না থাকে (বা দৃশ্যটি ঠিকমতো ফুটিয়ে তোলার জন্য যথেষ্ট না হয়), তবে কাছাকাছি জেনেরিক কিছু বসিয়ে চালিয়ে দেবে না—ইঞ্জিনের `#2b211b` ফ্ল্যাট-২ডি স্টাইল মেনে নিজেই কোড/SVG দিয়ে তৈরি করে নেবে:

- **অনুপস্থিত লোকেশন:** গল্প-ভিত্তিক ইউনিক দৃশ্যের জন্য `<গল্পের ফোল্ডার>/bgs/`-এ লেয়ার (`bg`, `mid`, `fg`, `pitFg` + `anchors`/`zones`) বানিয়ে `type: "image"` দিয়ে ব্যবহার করো; আর ভবিষ্যতে ব্যবহারযোগ্য হলে সরাসরি `engine/envs.js`-এ নতুন প্রিসেট যোগ করে `node engine/tools/refdocs.js` চালাও।
- **অনুপস্থিত অ্যাকশন:** `engine/actions.js` + `engine/motion.js` (ও `engine/catalog.js`)-এ নতুন verb/motion যোগ করো এবং `node examples/actions_lib_test.js` + `node engine/tools/refdocs.js` দিয়ে পরীক্ষা করো।
- **অনুপস্থিত প্রপস:** `engine/props.js`-এ নতুন ফ্ল্যাট-২ডি SVG প্রপ যোগ করো (`g`, `rect`, `path`, `circ`, `ell`, `line` ব্যবহার করে)।
- **ভেরিফিকেশন বাধ্যতামূলক:** নতুন তৈরি করা প্রতিটি লোকেশন, অ্যাকশন ও প্রপস অবশ্যই `--design` এবং `--stills` চালিয়ে ছবি দেখে যাচাই করবে।

## শেষে আমাকে জানাও (বাংলায়, সংক্ষেপে)

MP4-এর পাথ, দৈর্ঘ্য, `--check`-এ কী রইল, কোন জিনিস তুমি অনুমান করেছ, আর কোনটা যাচাই করতে পারোনি (যেমন শব্দ শোনা)
```
