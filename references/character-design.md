# Character design (`engine/designer.js` & `engine/cast_presets.js`)

A character entry in `screenplay.json` or `story.json` is a plain spec; `engine/designer.js` turns it into SVG drawing parameters for `engine/lib.js`.
Preview and verify your whole cast before rendering:
```bash
node engine/make.js --design --play screenplay.json --out output   # -> output/design/char_*.jpg, lineup.jpg
```

---

## 1. Human spec reference

| field | values & behaviour |
|---|---|
| `id` · `name` | unique id (`"rafi"`) and display name (`"রাফি"`). Outfit change mid-story = new id (`"rafi_formal"`). |
| `gender` | `male` · `female` (`female` gets eyelashes, and from `teen` upwards a lip tint; switch off with `face.lashes: false` / `face.lips: false`). A male never gets a saree skirt or orna, a female never a lungi. |
| `age` | `baby` · `toddler` · `child` · `teen` · `young` · `adult` · `middle` (wider) · `elder` (wrinkles, grey hair and brows, heavier lids, a `stick`). Sizes in the table below. Also understood: `kid teenager old aged infant`. |
| `build` | `thin` (`torsoW - 4`) · `normal` · `heavy` (`torsoW + 12`, wider belly `torsoBW`). |
| `skin` | `fair` (`#f4caa0`) · `wheat` (`#f0c38e`) · `tan` (`#ecb886`) · `brown` (`#e3ad78`) · `dark` (`#d39c68`) · `deep` (`#c38a5a`) · `#hex`. |
| `headShape` | `round` (default) · `squircle` (bossy / villain / chairman / heavy) · `egg` · `chubby` (cute kids / round cheeks) · `jaw` (stronger masculine jaw) · `heart` (soft tapered chin). |
| `headRadius` | rarely needed. The default is **29–32** by age (table below); a value like 60 draws a giant head. |
| `hair.style` | **male:** `short` `sidePart` `flat` `curly` `tuft` `messy` `bald` (grey/white side tufts) `none` · **female:** `long` `braid` `bun` `lowbun` `ponytail` `bob` (fringe) `wavy` `halfup` `pigtails`. |
| `hair.color` | `black` `darkbrown` `brown` `grey` `white` `salt` `henna` `#hex` (`elder` defaults to `grey`). |
| `hair.volume` | optional multiplier (e.g. `1.12` for fuller `sidePart`/`flat` hair). |
| `face.beard` | `none` `stubble` `short` `black` (full) `grey` (long elder beard); optional `beardColor: "grey"` and `beardLen: 24`. |
| `face.mustache` | `none` `thin` `handlebar` `grey`. |
| `face.*` | `glasses` (`true` / `'round'` / `'square'` / `'half'`) · `eyeShape` (`'round'` / `'almond'`) · `nose` (`'button'` / `'broad'` / `'long'`) · `browShape` (`'bushy'` / `'thin'` / `'arched'`) · `blush` · `freckles` · `earrings` · `nosePin` · `bindi` (`true` or `#hex`) · `lips` (`#hex` / `false`) · `lashes` (`false` to disable). |
| `headwear` | `none` `tupi` `cap` `gamchha` (red-check headband) `mathal` (bamboo farmer hat) `hat` `hijab` `ghomta` (saree over head; adds bun on elders) `burqa` `niqab` (face veil) `keffiyeh`. Use `headwearColor` (`#hex` or named colour). |
| `outfit.type` | `lungi_shirt` · `lungi_ganji` · `panjabi_lungi` · `panjabi_pajama` · `shirt_pants` · `tshirt_pants` · `suit` · `school_boy` · `school_girl` · `frock` · `boy_kid` · `saree` · `salwar_kameez` · `long_dress` · `burqa` · `thobe` · `doctor` · `police` · `farmer` · `imam` · `baby_wrap`. |
| `outfit.colors` | `top` · `bottom` · `accent` (saree border / school sash / koti vest / tie) · `scarf` (orna on `salwar_kameez`). Named colours: `white offwhite cream black navy blue skyblue red maroon pink magenta orange yellow green olive teal purple brown grey khaki` or `#hex`. |
| `props` | only `["stick"]` is kept on a character for the whole film (on by default for `elder`; `[]` removes it). Everything else is held in a scene with `do`: props of `engine/props.js` such as `tea_cup`, `laptop`, `medicine_bottle`, `umbrella` — lifted overhead in rain with water splash) and moving stage props (`engine/anim_props.js`) are triggered via `do: ["hold:id:prop"]` or `do: ["prop:<name>"]`. |
| `scale` | extra multiplier (e.g. `1.08` for a tall man, `0.92` for shorter adult). |
| `bodyProfile` | per-character movement/gesture/breathing profile (`engine/body_profile.js`): `default` · `elder` · `child` · `villain` · `possessed` (12 FPS stepped uncanny motion, zero blink, tilted head) · `timid` · `female_grace`, or an override object `{ gestureScale, headDroop, noBlink, steppedFps, gait }`. |
| `gait` | how this person always walks: `normal old child tired angry happy limp sneak stagger` (otherwise chosen from `bodyProfile`, age, stick and feeling). |
| `speaker` | the speaker number of the voice transcript (with a voice-over). |
| `description` | a short note who this is (shown on the design sheet). |
| `silhouette` · `onPhone` · `phoneLocation` | mystery / phone-only characters (`silhouette: true` renders solid dark figure with warm rim light). |
| `params` | raw `lib.character()` overrides for fine-tuning (e.g. `{ "volume": 1.15, "lidAdd": 0.25, "fringe": true, "hairLen": 1.9, "ribbon": "#d0342c" }`). |
| `preset` | use a ready-made preset from `engine/cast_presets.js` instead (can still combine with `params` overrides): `RAKIB`, `RAKIB_FORMAL`, `BABA`, `AMMA`, `BON`, `CHACHA`, `BOSS`, `STRANGER`, `FRIEND_JOB`, `GROOM`, `BRIDE`, `FRIEND_BIKE`, `ABBA_OLD`, `SUJON`, `RINA`, `RAJU`, `DALAL`, `MEMBER`, `KAFEEL`, `CARGO`, `DOCTOR`, `NURSE`, `POLICE`, `IMAM`, `TEACHER`, `FREELANCER`, `CORPORATE_WOMAN`, `FARMER`, `SHOPKEEPER`, `BABY`, `HABLU`, `TUTUL`, `PINTU`, `MOJLISH_DADU`, `BODDA`, `AKKEL_DADU`, `ADURI_DADI`, `GOLPU_DADI`, `JHILMIL_MA`, `KUHU_MA`, `NIKHIL_BABA`, `BHULO_BABA`, `TITLI`, `MISHTI`, `ROCKY_BHAI`, `JONI`, `GOLLA`, `TIYA`, `PUTU`, `FHOTIK_CHACHA`, `BHULU`, `TOMMY`, `BABY_2M`, `BABY_6M`, `BABY_1Y`, `BABY_2Y`. |

### Sizes by age
<!-- AUTO:ages -->
| `age` | size (adult = 1) | head radius `R` | shoulder width |
|---|---|---|---|
| `baby` | 0.54 | 32 | 44 |
| `child` | 0.76 | 29 | 48 |
| `teen` | 0.92 | 29 | 52 |
| `young` | 1 | 30 | 56 |
| `adult` | 1 | 30 | 58 |
| `middle` | 1 | 31 | 62 |
| `elder` | 0.97 | 30 | 56 |
| `toddler` | 0.6 | 29 | 48 |
<!-- /AUTO:ages -->

All outfits:
<!-- AUTO:outfits -->
`lungi_shirt` `lungi_ganji` `panjabi_lungi` `panjabi_pajama` `shirt_pants` `polo_pants` `waiter_apron` `tshirt_pants` `argentina_jersey` `suit` `school_boy` `school_girl` `frock` `boy_kid` `saree` `salwar_kameez` `long_dress` `burqa` `thobe` `doctor` `police` `farmer` `imam` `baby_wrap`
<!-- /AUTO:outfits -->

### Which `outfit.colors` keys each outfit uses
| outfit | `top` | `bottom` | `accent` | `scarf` |
|---|---|---|---|---|
| `saree` | saree body & blouse | — | saree border & pallu | — |
| `salwar_kameez` | kameez | salwar | — | orna |
| `panjabi_pajama` | panjabi | pajama | koti / vest | — |
| `shirt_pants` / `suit` | shirt / blazer | pants | tie | — |
| `school_girl` | uniform top | salwar | sash | — |
| `lungi_shirt` / `panjabi_lungi` / `farmer` | top / ganji | lungi | — | — |

---

## 2. Ready-made characters (`preset`)
Use as `{ "id": "baba", "preset": "BABA", "name": "আব্বা", "speaker": 1 }`; change details with `params`.

<!-- AUTO:presets -->
| `preset` | who it is |
|---|---|
| `RAKIB` | young man 20s, unemployed hero, side-part hair, light stubble, blue collar shirt, dark trousers |
| `RAKIB_FORMAL` | same young man in white shirt + maroon tie (interview day) |
| `BABA` | father 55-65, grey side-part hair, grey mustache, wrinkles, white panjabi + blue checked lungi |
| `AMMA` | mother 50-65, white saree with blue border, white head cover, round glasses, hair bun |
| `BON` | little sister 10-14, pigtails with red ribbons, white school uniform with navy sash  (render at scale x0.82) |
| `CHACHA` | judgmental relative / uncle 45-50, squircle head, big handlebar mustache, maroon panjabi, pot belly |
| `BOSS` | office interviewer / manager 40s, glasses, dark blazer, navy tie |
| `STRANGER` | mysterious man (ALWAYS drawn as silhouette), cap, dark jacket |
| `FRIEND_JOB` | young office worker, white shirt green tie, happy |
| `GROOM` | groom, cream sherwani |
| `BRIDE` | bride, red orna + red dress |
| `FRIEND_BIKE` | young man black shirt blue jeans |
| `ABBA_OLD` | very old father 65+, bald with grey side tufts, long grey beard, sleeveless ganji, green checked lungi |
| `SUJON` | migrant worker 25-30, red-white gamchha headband, full black beard, grey-brown kameez, blue checked lungi |
| `RINA` | young wife 20-25, red orna/hijab, long black braid, red kameez |
| `RAJU` | boy 10-12, curly hair, blue shirt, dark shorts  (render at scale x0.9) |
| `DALAL` | visa broker / trickster 35, squircle head, orange shirt, smug side-eye |
| `MEMBER` | union member / village politician 50, big hair, handlebar mustache, blush, white panjabi + red koti |
| `KAFEEL` | Arab sponsor / employer 45, white keffiyeh + thobe, black beard, angry |
| `CARGO` | airport / office clerk 40, white tupi cap, thin mustache, grey-blue shirt |
| `DOCTOR` | female doctor 32, white coat over skyblue shirt, bun hair, glasses, calm |
| `NURSE` | female nurse 26, white hijab, teal salwar kameez, gentle smile |
| `POLICE` | police inspector 40, navy uniform, cap, badge, handlebar mustache, squircle head |
| `IMAM` | mosque imam 60, white tupi, long grey beard, white long panjabi |
| `TEACHER` | school teacher 48, side-part hair, glasses, cream panjabi + brown pajama |
| `FREELANCER` | urban young man 26, side-part hair, glasses, light stubble, teal t-shirt + navy jeans |
| `CORPORATE_WOMAN` | office woman 28, ponytail, glasses, maroon kameez + cream orna |
| `FARMER` | village farmer 38, bamboo mathal hat, sleeveless ganji, purple checked lungi |
| `SHOPKEEPER` | tea-stall / shop owner 42, gamchha headband, skyblue shirt, lungi, friendly smile |
| `BABY` | toddler / baby girl, bob hair, blush, pink baby wrap (render at scale x0.52) |
| `HABLU` | goofy funny boy, egg face, messy hair, big round eyes, broad nose, orange t-shirt + denim pants |
| `TUTUL` | smart & curious inventor boy, tuft hair, almond eyes, square glasses, teal collared shirt + navy pants |
| `PINTU` | clever mischievous boy, heart face, tuft hair, arched brows, red sweater + dark pants |
| `MOJLISH_DADU` | storyteller grandfather, chubby warm face, bald white side tufts, round glasses, white mustache, brown sweater vest over white shirt |
| `BODDA` | grumpy-yet-kind grandfather, squircle face, bald grey tufts, bushy brows, long nose, handlebar mustache, olive panjabi + lungi |
| `AKKEL_DADU` | quirky problem-solver grandfather, egg face, half reading glasses, grey short hair, thin mustache, mustard panjabi + white pajama |
| `ADURI_DADI` | affectionate grandmother, chubby face, white lowbun, round glasses, button nose, skyblue saree/cardigan with cream border |
| `GOLPU_DADI` | fairy-tale & ghost-story grandmother, oval face, grey lowbun, ghomta, almond eyes, arched brows, maroon/lavender saree |
| `JHILMIL_MA` | warm yet strict mother, heart face, halfup dark hair, almond eyes, red bindi, nosePin, green saree with red/gold border |
| `KUHU_MA` | modern smart mother, oval face, wavy dark-brown hair, almond eyes, square glasses, lavender kameez + purple scarf |
| `NIKHIL_BABA` | calm & calculating father, jaw face, sidePart hair, square glasses, thin mustache, long nose, cream shirt + navy trousers |
| `BHULO_BABA` | forgetful funny father, egg face, short hair, round glasses, full dark beard, skyblue shirt + khaki pants |
| `TITLI` | lively fashion-conscious sister, heart face, wavy hair, almond eyes, arched brows, earrings, magenta top + cream orna |
| `MISHTI` | playful teasing elder sister, round face, ponytail with red ribbon, round eyes, button nose, blush, orange kameez + white salwar |
| `ROCKY_BHAI` | wannabe-don elder brother, jaw face, messy hair, almond eyes, bushy brows, stubble, black jacket/shirt + blue jeans |
| `JONI` | sleepy phone-addicted brother, oval face, flat hair, heavy eyelids, stubble, grey t-shirt + dark pants |
| `GOLLA` | chubby cute little kid, chubby face, short hair, big round eyes, button nose, blush, red sweater + dark shorts (render at scale x0.72) |
| `TIYA` | cute outspoken little girl, chubby face, pigtails with red ribbons, big round eyes, button nose, blush, yellow frock (render at scale x0.70) |
| `PUTU` | serious-talking cute little boy, chubby face, tuft hair, round eyes, bushy brows, blush, blue t-shirt + dark shorts (render at scale x0.72) |
| `FHOTIK_CHACHA` | nosy neighbor / uncle, squircle face, curly hair, broad nose, handlebar mustache, bushy brows, teal sweater over white collar |
| `BHULU` | pet orange tabby cat (animal preset, render at scale x0.75) |
| `TOMMY` | pet brown-spotted dog (animal preset, render at scale x0.85) |
| `BABY_2M` | 2-month-old newborn baby, chubby cheeks, big round eyes, button nose, soft pink swaddle wrap (render at scale x0.42) |
| `BABY_6M` | 6-month-old baby, bald head (no hair), chubby cheeks, big round eyes, bare skin wearing only white Pampers diaper (render at scale x0.45) |
| `BABY_1Y` | 1-year-old baby, chubby cheeks, bob hair, big round eyes, peach-yellow baby frock/tunic (render at scale x0.54) |
| `BABY_2Y` | 2-year-old toddler, chubby cheeks, curly hair, round eyes, skyblue t-shirt + denim shorts (render at scale x0.62) |
| `MOKBUL` | Mokbul Mia (kamla sardar / lead laborer) 50+, sun-baked coppery skin, lean muscular build, old faded red-white gamchha tied on head, dirty ganji, knotted earth-brown lungi (#7D5A44/#8E3B3B), stubble, worried pale stare, holds spade (kodal) |
| `HAKIM_CHACHA` | Abdul Hakim Chacha (puthi scholar) 72-75, warm aged ivory skin, long white beard, white tupi, old round-framed glasses, loose warm-ivory panjabi (#E5DEC9), dark-wood shawl (#3B2F2F), grave wise anxious face |
| `BHAIRAB` | Tantrik Bhairabnath (flashback very plump round-bellied occultist), heavy healthy build, wild messy hair, blood tilak on forehead, brown rudraksha neck mala, white cowrie wrist bracelets, coal-red eyes (#FF1E1E), pitch-black cloth (#08080A) |
| `BHAIRAB_SHADOW` | Tantrik Bhairabnath (present 9-ft dark smoke shadow entity), towering pitch-black silhouette (#08080A), ash-smoke edges (#2B2D30), blazing coal-red ember eyes (#FF1E1E), wide sinister jaw |
<!-- /AUTO:presets -->

---

## 2b. Animal spec
`{ "id": "lali", "kind": "animal", "species": "cow", "color": "#hex", "spots": "#hex", "scale": 1 }`

- **Classic (9):** `cow`, `goat`, `dog`, `cat`, `hen`, `duck`, `crow`, `buffalo`, `horse`
- **Farm & Livestock (10):** `ox`, `calf`, `sheep`, `lamb`, `donkey`, `mule`, `pony`, `rooster`, `chick`, `turkey`
- **Big Cats & Predators (12):** `lion`, `lioness`, `tiger`, `white_tiger`, `leopard`, `cheetah`, `jaguar`, `panther`, `lynx`, `wolf`, `fox`, `jackal`
- **Wild Herbivores & Giants (16):** `elephant`, `baby_elephant`, `giraffe`, `zebra`, `deer`, `stag`, `fawn`, `camel`, `rhino`, `hippo`, `panda`, `bear`, `polar_bear`, `kangaroo`, `koala`, `antelope`
- **Small Mammals & Woodland (16):** `monkey`, `gorilla`, `chimpanzee`, `rabbit`, `squirrel`, `mouse`, `rat`, `hamster`, `hedgehog`, `porcupine`, `pig`, `boar`, `hyena`, `otter`, `raccoon`, `sloth`
- **Birds (22):** `magpie`, `kingfisher`, `myna`, `bulbul`, `pigeon`, `dove`, `sparrow`, `parrot`, `macaw`, `owl`, `eagle`, `hawk`, `vulture`, `peacock`, `flamingo`, `swan`, `goose`, `crane`, `heron`, `penguin`, `ostrich`, `woodpecker`
- **Reptiles, Amphibians & Night Flyers (12):** `cuckoo`, `bat`, `frog`, `toad`, `cobra`, `python`, `snake`, `crocodile`, `turtle`, `tortoise`, `lizard`, `chameleon`
- **Aquatic, Insects & Arachnids (17):** `hilsa`, `goldfish`, `shark`, `dolphin`, `whale`, `octopus`, `crab`, `seal`, `bee`, `butterfly`, `dragonfly`, `hummingbird`, `mosquito`, `fly`, `cockroach`, `ant`, `spider`
- **Movement & Sound:** Animals blink, bob heads, walk/scurry (`cockroach`, `ant`, `spider`), hop (`rabbit`, `kangaroo`, `frog`), swing trunks (`elephant`), wag tails, flap/buzz wings (`birds`, `bat`, `bee`, `mosquito`, `fly`, `butterfly`, `dragonfly`, `hummingbird`), swim/sway (`fish`, `dolphin`, `whale`, `snake`, `cobra`, `octopus`, `crab`), react to moods (`neutral`, `happy`, `sad`, `angry`, `surprised`, `sleepy`), lip-sync when speaking (`by: "lali"`), and emit species-matched vocalizations automatically with `autoSound: true` or explicit `sfx`.

---

## 3. Ready-to-copy JSON templates

```jsonc
// Modern urban young man (freelancer / office)
{ "id": "rafi", "name": "রাফি", "gender": "male", "age": "young", "skin": "wheat",
  "hair": { "style": "sidePart" }, "face": { "beard": "stubble", "glasses": true },
  "outfit": { "type": "tshirt_pants", "colors": { "top": "teal", "bottom": "navy" } } }

// Elder grandmother / widow (distinct silhouette + white saree)
{ "id": "dadi", "name": "দাদি", "gender": "female", "age": "elder", "skin": "tan",
  "hair": { "style": "lowbun", "color": "white" }, "headwear": "ghomta", "headwearColor": "white",
  "face": { "glasses": true }, "outfit": { "type": "saree", "colors": { "top": "white", "accent": "green" } } }

// Villain / bossy figure (squircle head + dark palette)
{ "id": "dalal", "name": "দালাল", "gender": "male", "age": "middle", "build": "heavy", "headShape": "squircle",
  "hair": { "style": "flat" }, "face": { "mustache": "handlebar" },
  "outfit": { "type": "panjabi_pajama", "colors": { "top": "maroon", "bottom": "cream", "accent": "black" } } }

// Mystery silhouette caller
{ "id": "caller", "name": "অজ্ঞাত", "gender": "male", "age": "adult", "headwear": "cap",
  "outfit": { "type": "tshirt_pants", "colors": { "top": "black", "bottom": "black" } }, "silhouette": true }
```

---

## 4. Typical Bangladeshi & story castings

### পরিবার ও বয়স ভিত্তিক (Family & Age)
| role | spec idea |
|---|---|
| দাদা / নানা | `elder male`, `bald` or grey `sidePart`, grey `beard`, `panjabi_lungi` or `lungi_ganji`, `tupi`, `stick` |
| দাদি / নানি | `elder female`, `lowbun` white, `ghomta`, white `saree` with coloured `accent` border, `glasses`, `stick` |
| বাবা | `middle male`, `sidePart`, grey `mustache`, `panjabi_lungi` |
| মা | `middle female`, `lowbun`, `ghomta`/`hijab`, `saree` or `salwar_kameez` in a warm colour |
| বিধবা নারী | `young`/`middle female`, `lowbun`, `ghomta` (`white`), `saree` (`white` + `grey` `accent`), no jewellery |
| গৃহবধূ / ভাবি | `adult female`, `bun` or `lowbun`, `ghomta`, bright `saree` (`pink`/`teal`/`orange`), `bindi`, `earrings`, `nosePin` |
| পর্দানশীন নারী | `adult female`, `burqa` (`black`/`navy`), `niqab: true` |
| কিশোর / স্কুল বয় | `teen male`, `sidePart`, `school_boy` (`white` + `navy`), `scale: 0.9` |
| কিশোরী / স্কুল গার্ল | `teen female`, `pigtails` or `braid`, `school_girl` (`white` + `navy`/`green` `accent` sash) |
| ছোট বোন / ভাই | `child`, `pigtails`/`bob` + `frock`/`school_girl`, or `curly`/`short` + `boy_kid`/`school_boy` |
| শিশু | `baby`, `bob`/`short`, `baby_wrap`, `blush: true` — or carried via `hold:amma:baby` |

### গ্রাম ও ঐতিহ্যবাহী (Village & Traditional)
| role | spec idea |
|---|---|
| গ্রামের মেয়ে | `young female`, `braid`, `salwar_kameez` + `scarf`, `earrings`, `nosePin` |
| কৃষক | `adult male`, `short`, `farmer` (ganji + lungi), `mathal` or `gamchha` |
| মাঝি / জেলে | `adult male`, `tan`/`brown` skin, `short`, `stubble`, `gamchha` headband, `lungi_ganji` |
| রিকশাওয়ালা / ভ্যানচালক | `adult male`, `gamchha` headband, `lungi_shirt` or `lungi_ganji`, `tan` skin, `stubble` |
| দোকানদার / চা-ওয়ালা | `adult male`, `gamchha` headband, `lungi_shirt`, `thin` mustache |
| হকার / ফেরিওয়ালা | `adult male`, `gamchha` or `cap`, `lungi_shirt`, `brown` skin |
| ইমাম / হুজুর | `adult`/`elder male`, black/grey `beard`, `tupi`, `imam` (long white panjabi) |
| মাদ্রাসার ছাত্র | `teen male`, `short`, `tupi`, `imam` or white `panjabi_pajama` |
| চেয়ারম্যান / মেম্বার | `heavy middle male`, `squircle` head, `handlebar` mustache, `panjabi_pajama` + `accent` koti |
| অসহায় বৃদ্ধ | `elder male`, `bald`, `beard: "grey"`, `lungi_ganji` (`offwhite` + `grey`), `stick`, `sad` |

### আধুনিক শহর ও ক্যাম্পাস (Modern Urban & Campus)
| role | spec idea |
|---|---|
| ফ্রিল্যান্সার / টেক তরুণ | `young male`, `sidePart`, `stubble`, `glasses`, `tshirt_pants` (`teal`/`olive` + `navy`) |
| শহরের মেয়ে / অফিস নারী | `young`/`adult female`, `ponytail` or `long`, `tshirt_pants` or `salwar_kameez`, optional `glasses` |
| হিজাবী তরুণী | `young female`, `hijab` (`teal`/`maroon`/`navy`), `long_dress` or `salwar_kameez` |
| বিশ্ববিদ্যালয়ের ছাত্র | `young male`, `curly` or `sidePart`, `tshirt_pants`, `glasses` (`hold:id:backpack` in scene) |
| বিশ্ববিদ্যালয়ের ছাত্রী | `young female`, `long` or `ponytail`, `salwar_kameez` (`purple`/`teal` + `scarf`), `earrings` |
| ডেলিভারি ম্যান / কুরিয়ার | `young male`, `cap` (`red`/`orange`), `tshirt_pants` (`orange`/`navy`), `hold:id:cardboard_box` |
| ড্রাইভার / রাইডার | `adult male`, `short`, `stubble`, `shirt_pants` (`khaki`/`grey`) |

### পেশা ও পাবলিক সার্ভিস (Professions & Services)
| role | spec idea |
|---|---|
| ডাক্তার | `adult`, `doctor` outfit, `glasses`, `bun` or `sidePart` |
| নার্স / স্বাস্থ্যকর্মী | `young`/`adult female`, `hijab` (`white`), `salwar_kameez` (`teal`/`skyblue`) |
| পুলিশ অফিসার | `adult male`, `police` outfit, `cap` (`navy`), `handlebar` mustache, `squircle` head |
| শিক্ষক / প্রফেসর | `middle`/`elder`, `glasses`, `panjabi_pajama` (`cream` + `brown`) or `saree` (`offwhite` + `maroon`) |
| বিজ্ঞানী / গবেষক | `adult`, `curly` or `bun`, `doctor` (lab coat), `glasses` |
| অফিসার / ব্যাংক ম্যানেজার | `adult`, `glasses`, `suit` (`navy`/`grey`) or `shirt_pants` + `accent` tie, `squircle` head |
| উকিল / বিচারক | `middle`, `suit` (`black`, `top: "black"`, `accent: "white"`), `glasses` |
| সাংবাদিক / রিপোর্টার | `adult`, `sidePart`/`ponytail`, `shirt_pants` (`skyblue` + `accent` tie), `glasses` |
| সিকিউরিটি গার্ড / দারোয়ান | `middle male`, `cap` (`navy`), `shirt_pants` (`khaki`/`navy`), `handlebar` mustache |
| দর্জি / কারিগর | `middle male`, `short`, `glasses`, `shirt_pants` or `panjabi_lungi`, `thin` mustache |
| রাঁধুনি / বাবুর্চি | `middle male`, `short`, `cap` or `gamchha`, `shirt_pants` (`white`), `thin` mustache |
| প্রবাসী / বিদেশি কফিল | শ্রমিক: `gamchha`, `black` beard, `lungi_shirt` · কফিল: `keffiyeh`, `thobe`, `black` beard, `squircle` |

### উৎসব, বিয়ে ও নাটকীয় চরিত্র (Wedding, Health & Suspense)
| role | spec idea |
|---|---|
| বর (Groom) | `young male`, `sidePart`, `panjabi_pajama` (`cream` + `maroon` `accent` koti) |
| কনে (Bride) | `young female`, `long`, `hijab` (`red`), `long_dress` (`red`/`maroon`), `bindi`, `earrings`, `nosePin` |
| রোগী (Patient) | `adult`/`elder`, `panjabi_lungi` or `saree`, `sick` expression (`lie` on bed or `sit` in clinic) |
| বাড়িওয়ালা / মহাজন | `heavy middle male`, `squircle` head, `handlebar` mustache, `panjabi_pajama` + `accent`, `glasses` |
| খলনায়ক / গুন্ডা | `squircle` head, `curly`/`short`, `handlebar` mustache, dark `tshirt_pants`, `smug`/`annoyed` |
| রহস্যময় লোক | `cap`, dark `tshirt_pants`, `silhouette: true` |

---

## 5. Cast consistency & visual contrast checklist
1. **Silhouette separation:** Give every main character in the same scene a distinct head silhouette (`sidePart` vs `curly` vs `braid` vs `ponytail` vs `ghomta` vs `tupi` vs `mathal` vs `cap`).
2. **Colour separation:** Never dress two frequent scene partners in the same top colour; contrast warm tones (`maroon`, `orange`, `yellow`) against cool tones (`teal`, `navy`, `skyblue`).
3. **Background contrast:** Avoid `#d9b35c` / `#c98a52` mud-wall colours on clothes for village scenes, or `#1f1d22` black tops in unlit `night` scenes unless using `silhouette: true`.
4. **Height & 2.5D depth hierarchy:** Keep `elder`, `teen`, `child`, `toddler`, `baby`, and tall adults (`scale: 1.06`) visually distinct in `output/design/lineup.jpg`. For multi-plane blocking in scenes, place background characters with `@back` (`0.84x` perspective scale) or foreground with `@front` (`1.08x`) in `scene.cast`.
5. **Expressions, facing & FX:** Characters support **21 expressions** (`neutral, happy, sad, angry, talking, surprised, crying, smug, worried, sleepy, scared, laughing, shy, confused, sick, love, shocked, determined, relieved, annoyed, excited`), **9 FX tags** (`sweat_drop, eye_sparkle, anger_vein, question_mark, heart_pop, blush_glow, bang_mark, zzz, sigh_wave`), per-beat `facing` overrides (`front, left, right, 3/4L, 3/4R, back` — auto `3/4` turned when walking or looking), automatic directional rim light, and inertia follow-through sway on loose hair/clothing (`coat`, `orna`, `hijab`, `keffiyeh`, `tie`, `bag`, `braid`, `skirt`).

## 6. Automatic Role-Based Face Archetypes & Horror/Body Traits (`engine/designer.js`)
When a character does **not** specify `headShape`, `face.eyeShape`, `face.browShape`, or `face.nose`, `engine/designer.js` automatically assigns a **distinct, story-role-matching face**:
- **তান্ত্রিক / ভিলেন / ডাকাত / অশুভ** (`villain`, `tantrik`, `ghost`): `jaw` head, `almond` eyes, `bushy` brows, `long` nose.
- **নেতা / দালাল / পুলিশ / জমিদার** (`politician`, `broker`, `member`, `corrupt`): `squircle` head, `almond` eyes, `arched` brows, `broad` nose, wider frame.
- **পুঁথি-বিশারদ / শিক্ষক / ডাক্তার / অফিসার** (`scholar`, `teacher`, `doctor`, `boss`): `oval`/`egg` head, `almond` eyes, `thin` brows, `long` nose.
- **কামলা / কৃষক / শ্রমিক / রিকশা / মাঝি** (`farmer`, `worker`, `laborer`, `rickshaw`): `egg` head, `round` eyes, `bushy` brows, `broad` nose, sun-baked skin pool.
- **মজার / পেটুক / দুষ্টু** (`funny`, `comedy`, `goofy`, `chubby`): `chubby` head, `round` eyes, `button` nose, slightly larger eyes.
- **Extra traits supported on `face` (or preset):** `tilak` (hex/bool), `eyeGlow` (soft radial glowing eyes, e.g. `#FF1E1E`), `mala` (`'rudraksha'` or `'bone'`), `kori: true` (white cowrie-shell wrist bracelets), and `belly` (seamless curved pot-belly width in both front and side views).
- Explicit fields in `screenplay.json` (`headShape`, `face.eyeShape`, `face.nose`, `face.browShape`, `skin`, `variety: false`) always override the auto-archetype.
