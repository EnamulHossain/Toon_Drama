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
* **ছবি:** একটা বাক্যে বলো কী হচ্ছে (যেমন `(কোনো মানুষ নয়)` দিলে খালি শট ও `cast: []` ধরে)
* **লাইন:** সেন্টেন্স নম্বর (optional; অনুমান করা হয়)
* **ক্যামেরা:** `wide`, `close`, `medium`, `two`, `ots`, `full`, `extreme`, `push`, `pull`, `drone_pan`, `drone_pan_left`, `drone_pan_right`, `cam_shake`, `low`/`high` angle
* **মুড:** `sad`, `happy`, `angry`, `excited`, `calm`, `surprised`, `scared`, `possessed`, etc.
* **শব্দ:** `knock`, `dig`, `crow`, `door_creak`, `stinger`, `silence_drop`, `whisper`, `possessed`, `echo`

### যা ইঞ্জিন করে দেয় (স্মার্ট অটো-ম্যাপিং)

✅ **সেন্টেন্স নম্বর ঠিক করে** — আপনার সময় থেকে ইঞ্জিনের নিজের বাক্য-ইনডেক্স বের করে
✅ **বস্তুকে চরিত্র নয়** — PC, RAM, GPU, monitor, spade, lantern ইত্যাদি `prop` হয়, নতুন মানুষ নয়
✅ **অবাস্তব ছবি এড়ায়** — ব্ল্যাকআউট, অসম্ভব চলাফেরা, তুমুল নাটকীয়তা → সতর্কতা + বিকল্প
✅ **স্মার্ট অটো-ম্যাপিং** — বাংলা বর্ণনা থেকে লোকেশন (`envs.js` ও হাইব্রিড ইমেজ), `envState` (`fog`, `lid`, `lantern`, `doorOpen`, `inPit`, `pcOff`, `darkness`), নেগেশন-সেফ অ্যাকশন (`action_validator.js` সহ), `silenceDrop`, `voiceFx`, ও `sfx` ম্যাপ করে
✅ **ড্রাফট স্ক্যাফোল্ড (`--scaffold`)** — `visual_plan.json` থেকে সরাসরি চেক-সেফ `screenplay.draft.json` তৈরি করে (`--start` কমান্ডও ফোল্ডারে `visual.md` পেলে স্বয়ংক্রিয়ভাবে এটি ব্যবহার করে)
✅ **চেক করে** — `screenplay.json` যা লিখবে তা `visual_plan.json`-এর সাথে মেলে কিনা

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
- শব্দ: knock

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
# 1. visual.md থেকে মেশিন-পড়া প্ল্যান (+ ঐচ্ছিক --scaffold দিয়ে ড্রাফট screenplay) তৈরি
node engine/make.js --plan visual.md --out dir [--scaffold]

# (অথবা সরাসরি ভয়েস ফোল্ডারে visual.md থাকলে: node engine/make.js --start dir)

# 2. ফলাফল দেখুন
cat dir/visual_plan.md

# 3. AI তারপর লেখে/সম্পূর্ণ করে screenplay.json (পরিচালক: "আপনি visual_plan.json পড়ুন এবং screenplay.json সম্পূর্ণ করুন")

# 4. পরীক্ষা করুন
node engine/make.js --check --play dir/screenplay.json

# 5. স্থির ছবি দেখুন
node engine/make.js --play dir/screenplay.json --out dir/output --stills

# 6. রিভিউ ও অনুমোদন
node engine/make.js --review --play dir/screenplay.json --out dir/output --stills
node engine/make.js --approve --play dir/screenplay.json --out dir/output --stills

# 7. রেন্ডার (1080p @ 24fps পূর্ণ ভিডিও)
node engine/make.js --play dir/screenplay.json --out dir/output --preview --qa --thumb
```

***

**লক্ষ্য:** ইঞ্জিন ভুল করতে পারে না, AI-র কাজ কম, আপনার দৃষ্টি স্পষ্ট থাকে।
