# Visual Guidance: `visual.md` Format

## Purpose

Instead of guessing, tell the engine exactly what to SEE at each moment. The engine reads `visual.md` (Bangla timeline + descriptions) and AI writes `screenplay.json` to match it. No more guesses about line numbers, characters, props, or visuals.

## Format

```markdown
## 0:12–0:20  [জায়গা, সময়]
ছবিতে কী দেখাবে: একটা বর্ণনা।

- **লাইন:** ৩-৫  (যে নম্বরের কথাগুলো এই ছবিতে ফিট হয়)
- **ক্যামেরা:** ক্লোজ-আপ, পুশ ইন
- **মুড:** দুঃখী / excited / calm
- **শব্দ:** knock.wav
```

### কাঠামো

* **সময় (optional):** `0:12–0:20` (শুরু – শেষ, সেকেন্ডে)
* **জায়গা, সময়:** `[room, day]` বা `[market, morning]`
* **ছবি:** একটা বাক্যে বলো কী হচ্ছে
* **লাইন:** সেন্টেন্স নম্বর (optional; অনুমান করা হয়)
* **ক্যামেরা:** `wide`, `close`, `medium`, `two`, `ots`, `full`, `extreme`, `push`, `pull`, `cam_shake`, etc.
* **মুড:** `sad`, `happy`, `angry`, `excited`, `calm`, `surprised`, etc. (সেন্টেন্সের ভাব থেকে ইঞ্জিন অনুমান করে)
* **শব্দ:** `knock.wav`, `phone.wav`, `rain.wav`, etc.

### যা ইঞ্জিন করে দেয়

✅ **সেন্টেন্স নম্বর ঠিক করে** — আপনার সময় থেকে ইঞ্জিনের নিজের বাক্য-ইনডেক্স বের করে✅ **বস্তুকে চরিত্র নয়** — PC, RAM, GPU, monitor ইত্যাদি `prop` হয়, নতুন মানুষ নয়✅ **অবাস্তব ছবি এড়ায়** — ব্ল্যাকআউট, অসম্ভব চলাফেরা, তুমুল নাটকীয়তা → সতর্কতা + বিকল্প✅ **চেক করে** — screenplay.json যা লিখবে তা plan-এর সাথে মিলে কিনা

### যা AI করে

✍️ **screenplay.json লেখে** — visual.md পড়ে, ইঞ্জিনের বাক্য নম্বর ব্যবহার করে, চরিত্র/লোকেশন বার্তা মেনে✍️ **শট, ইমোশন, অ্যাকশন বুঝে** — ছবির ভাব থেকে `emotion`, `talk`, `do`, `move` ইত্যাদি স্থির করে✍️ **চলাফেরার যুক্তি রাখে** — কে কোথা থেকে কোথায়, কখন বসে, কখন হাঁটে

## উদাহরণ

```markdown
# নাটক: হার্ট ব্রেক

## 0:00–0:08  [ঘর, দিন]
রাফি ডেস্কে গেম খেলছে। মুখে হাসি।
- লাইন: ০
- ক্যামেরা: wide

## 0:08–0:14  [—, —]
মনিটরে নীল জগত। "Los Santos" শিরোনাম।
- কথা নেই, শুধু ছবি
- মুড: excited
- ক্যামেরা: insert

## 0:14–0:20  [—, —]
রাফি আতঙ্কিত। মাথা ঘোরে।
- লাইন: ৩
- মুড: scared
- ক্যামেরা: close
- শব্দ: knock.wav

## 0:45–1:00  [রাফির ঘর, —]
র‍্যাম স্টিক বিয়ের সাজে। (টোপর, মালা, চন্দন)
- লাইন: ১২
- ক্যামেরা: insert ram_stick
```

## চেকলিস্ট

* [ ] সব লাইন কভার করা আছে?
* [ ] এক লাইন কতবার ব্যবহৃত হয়েছে?
* [ ] বস্তু (PC, RAM) পর্দায় দেখানো হয়েছে?
* [ ] মানুষ যারা কথায় শুধু শোনা যায় তারা পর্দায় আছেন?
* [ ] সব জায়গা ও সময় উল্লেখ আছে?

## কমান্ড

```bash
# 1. visual.md থেকে মেশিন-পড়া প্ল্যান তৈরি
node engine/make.js --plan visual.md --out dir

# 2. ফলাফল দেখুন
cat dir/visual_plan.md

# 3. AI তারপর লেখে screenplay.json (পরিচালক: "আপনি visual_plan.json পড়ুন এবং screenplay.json লিখুন")

# 4. পরীক্ষা করুন
node engine/make.js --check --play screenplay.json

# 5. স্থির ছবি দেখুন
node engine/make.js --play screenplay.json --out dir --stills

# 6. অনুমোদন
node engine/make.js --review --play screenplay.json --out dir
node engine/make.js --approve --play screenplay.json --out dir

# 7. রেন্ডার (এখন পূর্ণ ভিডিও)
node engine/make.js --play screenplay.json --out dir --preview --qa
```

***

**লক্ষ্য:** ইঞ্জিন ভুল করতে পারে না, AI-র কাজ কম, আপনার দৃষ্টি স্পষ্ট থাকে।