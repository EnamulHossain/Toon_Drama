# assets/ — ছবি যা AI দেখে শেখে

এই ফোল্ডারের সব ছবি **বর্তমান ইঞ্জিন থেকে** বানানো। পুরনো ছবি দেখে কাজ করলে চরিত্র বা জায়গা আলাদা দেখাবে, তাই ইঞ্জিন বদলালে নিচের কমান্ড চালান:

    node engine/tools/assets.js                 সব ছবি (কয়েক মিনিট)
    node engine/tools/assets.js --only cast,env  শুধু কয়েকটা দল

দলগুলো: `motion presets design cast wardrobe env props animals shots frames templates`
(`motion` ও `presets` আলাদা স্ক্রিপ্ট দিয়ে বানায়: `engine/tools/poses.js`, `engine/tools/sheet.js`।)

## কোন ছবি কী দেখায়

| ফাইল / ফোল্ডার | কী দেখায় | কখন দেখবে |
|---|---|---|
| `characters_animals_overview.jpg` | বয়স ও লিঙ্গ অনুযায়ী মানুষের আকার | চরিত্রের বয়স ঠিক করার সময় |
| `characters_animals_overview_extended.jpg` | ৬০টি রেডিমেড চরিত্র (`preset`) | রেডিমেড চরিত্র বাছার সময় |
| `expressions_overview.jpg` | ২১টি মুখভঙ্গি (`emotion`, `face`) | মুখভঙ্গি বাছার সময় |
| `wardrobe_1_outfits.jpg` | পোশাকের ধরন (`outfit.type`) | পোশাক বাছার সময় |
| `wardrobe_2_head.jpg` | চুল, মাথার কাপড়, দাড়ি-গোঁফ, মুখ, গায়ের রং | চুল ও মুখের বিবরণ দেওয়ার সময় |
| `preset_sheets/sheet_<NAME>.jpg` (৬০টি) | প্রতিটা রেডিমেড চরিত্রের শিট (৫ কোণ, ১২ মুখভঙ্গি) | নির্দিষ্ট রেডিমেড চরিত্র দেখতে |
| `design_examples/char_*.jpg`, `lineup*.jpg` | নমুনা চরিত্র ও একসাথে তুলনা | নতুন চরিত্রের নকশা |
| `design_examples/loc_*.jpg` | নমুনা জায়গা (দিন ও রাত) | জায়গা বাছার সময় |
| `environments_overview_1..6.jpg` | ২১৪টা জায়গার প্রতিটার ছোট ছবি, দরজা ও বসার জায়গার তথ্যসহ | `type` বাছার সময় |
| `props_overview_1..8.jpg` | হাতে ধরার জিনিস (`hold`, সব প্রপ, `flashlight`/`torch` সহ) | জিনিস বাছার সময় |
| `anim_props_overview.jpg` | নড়াচড়ার দৃশ্য-জিনিস (`prop:`) | নড়াচড়ার জিনিস বাছার সময় |
| `animals_100_overview.jpg` | ১১৪ প্রজাতির প্রাণী | প্রাণী বাছার সময় |
| `camera_shots.jpg` | একই দৃশ্যের ৮টি শট (`shot`) | শট বাছার সময় |
| `style_frames.jpg`, `style_frames_extended.jpg` | তৈরি ভিডিওর ফ্রেম | সামগ্রিক চেহারা |
| `motion_reference/actions/<নাম>.jpg` | প্রতিটা অ্যাকশন ৬ ধাপে | `do` বাছার আগে (সবসময়) |
| `motion_reference/duets_overview_1..6.jpg` | দুজনের ৫১টা অ্যাকশন (`engine/duets.js`: খোঁড়া, দেওয়া, ছিনানো, জড়ানো, ভাঙা, লড়াই, উদ্ধার…), নাম লেখা, প্রতিটা ৬ ধাপে | জোড়া অ্যাকশন বাছার সময় (একটা verb লিখলেই দুজন চলে) |
| `motion_reference/sheets/` | মুখ, হাতের ভঙ্গি, শরীরের কোণ, হাঁটা | নড়াচড়ার বিস্তারিত |
| `templates/preview_*.jpg` | তৈরি টেমপ্লেটের একটা ফ্রেম | টেমপ্লেট থেকে শুরু করার আগে |

ছবিগুলো পুরোনো হয়ে গেলে কী হয় দেখতে: `node engine/tools/assets.js --only cast` চালান, তারপর পুরনো আর নতুন ছবি পাশাপাশি রাখুন।
