# 🎬 Bangla Toon Drama 
```markdown
তুমি **bangla-toon-drama** ইঞ্জিন ব্যবহার করে একটি পূর্ণাঙ্গ, টিভি-ব্রডকাস্ট কোয়ালিটির (TV-Level) ২ডি কার্টুন ড্রামা ভিডিও তৈরি করবে। নিচের প্রতিটি ধাপ ও নিয়ম কঠোরভাবে অনুসরণ করবে।

---

### ১. প্রজেক্ট ও ইনপুট ফাইল (অবশ্যই প্রথমে পড়বে)
- কাজ শুরু করার আগে প্রথমে এই ফাইলগুলো পড়ে নাও:
  - `SKILL.md`
  - `references/directing-playbook.md`
  - `references/character-design.md`
  - `references/environment-design.md`
  - `assets/templates/realistic_environments.template.json`
- আমি তোমাকে নিচের ইনপুট ফাইলগুলো দিচ্ছি:
  - **Voiceover Audio (`.mp3`):** [ফাইলের নাম/পাথ]
  - **Subtitles (`.srt`) & Word Timestamps (`.json`):** [ফাইলের নাম/পাথ]
  - **Storyline & Visual Guidelines:** [গল্পের বিবরণ ও ভিজ্যুয়াল নির্দেশনা]

---

### ২. ক্যারেক্টার ডিজাইন, ধারাবাহিকতা ও অটো-গার্ডরেইল
- **কাস্ট সেটআপ:** গল্পের প্রতিটি চরিত্রের জন্য `characters` অ্যারেতে স্পষ্টভাবে `id`, `gender` (`"male"` / `"female"`), `age` (`"toddler"` / `"child"` / `"adult"` / `"elder"`), এবং `role` নির্ধারণ করো।
- **গার্ডরেইল (কখনোই ভাঙবে না):**
  - `male` বা `child`/`toddler` চরিত্রে কখনোই রঙিন ঠোঁট (`lips`) বা মেয়েদের চোখের পাপড়ি (`lashes: true`) ব্যবহার করবে না।
  - `child`/`toddler` চরিত্রে কখনোই `beard` বা `mustache` দেবে না।
  - `male` চরিত্রে `saree`, `orna` বা `skirt` এবং `female` চরিত্রে `lungi` দেবে না।
  - বয়স অনুযায়ী উচ্চতা (`toddler`: `0.58×`, `child`: `0.76×`) ইঞ্জিন অটো-ম্যাচ করবে; প্রয়োজনে শুধু বিশেষ চরিত্রের জন্য `__scale` দেবে।
- **কাস্ট কনসিস্টেন্সি:** পুরো ভিডিওতে একই চরিত্রের চুল, গায়ের রঙ এবং মূল পোশাক একই রাখবে (যদি না গল্পে সময় বা দৃশ্য অনুযায়ী পোশাক বদলানোর কথা থাকে)।

---

### ৩. এনভায়রনমেন্ট সিলেকশন (গল্পের সময় ও স্থান অনুযায়ী)
একই জেনেরিক ব্যাকগ্রাউন্ড বারবার ব্যবহার না করে গল্পের প্রেক্ষাপট অনুযায়ী সঠিক ভ্যারিয়েন্ট বেছে নেবে:
- **গ্রাম্য (Village):** `kitchen_village`, `bedroom_village`, `living_village`, `village_home`, `river_ghat`, `paddy_field`, `village_bazaar`
- **আধুনিক শহর (Modern City):** `kitchen_city`, `bedroom_city`, `living_city`, `modern_cafe`, `open_office`, `rooftop_terrace`, `bus_stop`, `balcony`, `hospital_corridor`
- **৯০-এর দশক (90s Retro):** `kitchen_90s`, `bedroom_90s`, `living_90s`, `tea_stall`
- **ড্রোন-ভিউ ও অ্যানিমেটেড প্রকৃতি (বড়/সিনেম্যাটিক দৃশ্যের জন্য):**
  - `drone_village_panorama` (উপর থেকে পুরো গ্রাম, মেঘ, পুকুর ও মেঠো পথ)
  - `drone_golden_paddy` (বাতাসে দুলতে থাকা পাকা সোনালি ধানের জমি)
  - `tree_avenue_breeze` (দুই পাশে গাছওয়ালা রাস্তা ও বাতাসে নড়া পাতা)
  - `banyan_tree_field` (মাঠের মাঝে বিশাল বটগাছ)
  - `drone_playground_field` (উপর থেকে খেলার মাঠ)
  - `drone_river_delta` (নদী ও চলন্ত নৌকা)

---

### ৪. সিনেম্যাটিক ডিরেক্টিং, ক্যামেরা ও মোশন রুলস
- **শট ভ্যারিয়েশন:** একটানা একই শট রাখবে না। দৃশ্যের গুরুত্ব অনুযায়ী `wide` (পরিবেশ বোঝাতে), `med` (কথোপকথনে), `cu` (আবেগ বা ক্লোজ-আপে, যেখানে ব্যাকগ্রাউন্ড অটো-র‍্যাক-ফোকাস হবে), এবং `ots` (ওভার-দ্য-শোল্ডার) মিশিয়ে ব্যবহার করবে।
- **পোজ ও ট্রানজিশন:**
  - `sit` ↔ `stand` ↔ `floor` পরিবর্তনে ইঞ্জিনের স্মুথ ওভারশুট ট্রানজিশন ব্যবহার করবে।
  - হাঁটা (`walk`) বা পাশ ফিরে কথা বলার সময় `facing: "side_left"` অথবা `"side_right"` ব্যবহার করবে, যাতে টু-সেগমেন্ট ওয়াক সাইকেল ও ক্লথ ফলো-থ্রু দেখা যায়।
  - কোনো জিনিস হাতে দেওয়া-নেওয়ার সময় `give: "a>b:prop"` ব্যবহার করবে (যেমন: `tea_cup`, `medicine`, `letter`, `money`, `book`)।
- **ক্যামেরা ও আলো:**
  - আবেগ বা চমকের মুহূর্তে `cam_zoom_in`, `cam_zoom_out`, `cam_pan_left`, `cam_pan_right`, `cam_shake` ব্যবহার করো।
  - সকাল থেকে রাত বোঝাতে `day_to_night` এবং ঘরে আলো জ্বালানো/নেভানোর জন্য `lamp_on` / `lamp_off` ব্যবহার করো।

---

### ৫. এক্সপ্রেশন, অ্যাকশন ও ভিজ্যুয়াল FX
- **সংলাপ অনুযায়ী এক্সপ্রেশন (`expr`):** `neutral`, `happy`, `sad`, `angry`, `talking`, `surprised`, `crying`, `smug`, `worried`, `sleepy`, `scared`, `laughing`, `shy`, `confused`, `sick`, `love`, `shocked`, `determined`, `relieved`, `annoyed`, `excited`।
- **অ্যাকশন (`do`):** `sip`, `pour`, `stir`, `scroll_phone`, `laptop`, `write`, `read`, `point`, `present`, `think`, `wave`, `nod`, `shake_head`, `rub_eyes`, `stretch`, `check_watch`, `take_medicine`।
- **স্টেজ ও মুড FX (`fx`):**
  - আউটডোর ডে-সিনে পাখি ও মেঘের জন্য `fly_bird`
  - জানালার রোদ বা আলোর রশ্মির জন্য `light_shaft` / `god_rays`
  - বৃষ্টির দৃশ্যে `rain` (গ্রাউন্ড স্প্ল্যাশসহ), চায়ের কাপে `steam_rise`, ফোনে/ল্যাপটপে `screen_glow`
  - চরিত্রের আবেগে `sweat_drop`, `eye_sparkle`, `anger_vein`, `question_mark`, `heart_pop`, `blush_glow`
- **মুড কালার গ্রেডিং:** দৃশ্যের `mood` (`sad`, `tense`, `romantic`, `happy`) বা `memory: true` সঠিকভাবে সেট করো।

---

### ৬. অডিও, সাবটাইটেল ও ফাইনাল রেন্ডার
- **রেশিও:** YouTube/TV-এর জন্য ডিফল্ট `16:9` (1920×1080), অথবা Shorts/Reels-এর জন্য `--vertical` (`9:16`, 1080×1920)।
- **সাবটাইটেল:** লম্বা বাংলা/ইংরেজি বাক্য ইঞ্জিন অটোমেটিক ২ লাইনে র‍্যাপ করবে, তবে প্রতিটি বিট অডিও টাইমস্ট্যাম্পের সাথে নিখুঁতভাবে সিঙ্ক রাখবে।
- **রেন্ডার কমান্ড:** `engine/make.js` দিয়ে রেন্ডার করবে (যা স্বয়ংক্রিয়ভাবে ভয়েস অটো-ডাকিং ও `-14 LUFS` ব্রডকাস্ট লাউডনেস সেট করবে)।
- **চূড়ান্ত রিপোর্ট:** রেন্ডার শেষে আউটপুট MP4 ফাইলের পাথ, মোট সময়কাল এবং কোনো ত্রুটি ছাড়াই সম্পন্ন হয়েছে কি না তা জানাবে।
```
