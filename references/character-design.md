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
| `gender` | `male` · `female` (`female` enables eyelashes and default lip tint `#9e3b43` unless `adult`/`elder` disables). |
| `age` | `baby` (×0.52, huge head `R:64`, blush) · `child` (×0.74, `R:60`) · `teen` (×0.9, `R:59`) · `young` (×1.0) · `adult` (×1.0) · `middle` (×1.0, wider torso) · `elder` (×0.97, wrinkles, grey hair/brows, heavier lids, default `stick`). |
| `build` | `thin` (`torsoW - 4`) · `normal` · `heavy` (`torsoW + 12`, wider belly `torsoBW`). |
| `skin` | `fair` (`#f4caa0`) · `wheat` (`#f0c38e`) · `tan` (`#ecb886`) · `brown` (`#e3ad78`) · `dark` (`#d39c68`) · `deep` (`#c38a5a`) · `#hex`. |
| `headShape` | `round` (default) · `squircle` (bossy / villain / chairman / heavy) · `egg`. |
| `headRadius` | optional override for head radius `R` (default `59–64` by age). |
| `hair.style` | **male:** `short` `sidePart` `flat` `curly` `bald` (grey side tufts) `none` · **female:** `long` `braid` `bun` `lowbun` `ponytail` `bob` (fringe) `pigtails`. |
| `hair.color` | `black` `darkbrown` `brown` `grey` `white` `salt` `henna` `#hex` (`elder` defaults to `grey`). |
| `hair.volume` | optional multiplier (e.g. `1.12` for fuller `sidePart`/`flat` hair). |
| `face.beard` | `none` `stubble` `short` `black` (full) `grey` (long elder beard); optional `beardColor: "grey"` and `beardLen: 24`. |
| `face.mustache` | `none` `thin` `handlebar` `grey`. |
| `face.*` | `glasses` · `blush` · `freckles` · `earrings` · `nosePin` · `bindi` (`true` or `#hex`) · `lips` (`#hex` / `false`) · `lashes` (`false` to disable). |
| `headwear` | `none` `tupi` `cap` `gamchha` (red-check headband) `mathal` (bamboo farmer hat) `hat` `hijab` `ghomta` (saree over head; adds bun on elders) `burqa` `niqab` (face veil) `keffiyeh`. Use `headwearColor` (`#hex` or named colour). |
| `outfit.type` | `lungi_shirt` · `lungi_ganji` · `panjabi_lungi` · `panjabi_pajama` · `shirt_pants` · `tshirt_pants` · `suit` · `school_boy` · `school_girl` · `frock` · `boy_kid` · `saree` · `salwar_kameez` · `long_dress` · `burqa` · `thobe` · `doctor` · `police` · `farmer` · `imam` · `baby_wrap`. |
| `outfit.colors` | `top` · `bottom` · `accent` (saree border / school sash / koti vest / tie) · `scarf` (orna on `salwar_kameez`). Named colours: `white offwhite cream black navy blue skyblue red maroon pink magenta orange yellow green olive teal purple brown grey khaki` or `#hex`. |
| `props` | permanent held prop on character: `["stick"]` (auto-enabled for `elder` unless `props: []`). Per-shot props (`138` static props in `engine/props.js` such as `tea_cup`, `laptop`, `medicine_bottle`, `umbrella` — lifted overhead in rain with water splash) and `42` dynamic stage props (`engine/anim_props.js`) are triggered via `do: ["hold:id:prop"]` or `do: ["prop:<name>"]`. |
| `scale` | extra multiplier (e.g. `1.08` for a tall man, `0.92` for shorter adult). |
| `silhouette` · `onPhone` · `phoneLocation` | mystery / phone-only characters (`silhouette: true` renders solid dark figure with warm rim light). |
| `params` | raw `lib.character()` overrides for fine-tuning (e.g. `{ "volume": 1.15, "lidAdd": 0.25, "fringe": true, "hairLen": 1.9, "ribbon": "#d0342c" }`). |
| `preset` | use a ready-made preset from `engine/cast_presets.js` instead (can still combine with `params` overrides): `RAKIB`, `RAKIB_FORMAL`, `BABA`, `AMMA`, `BON`, `CHACHA`, `BOSS`, `STRANGER`, `FRIEND_JOB`, `GROOM`, `BRIDE`, `FRIEND_BIKE`, `ABBA_OLD`, `SUJON`, `RINA`, `RAJU`, `DALAL`, `MEMBER`, `KAFEEL`, `CARGO`, `DOCTOR`, `NURSE`, `POLICE`, `IMAM`, `TEACHER`, `FREELANCER`, `CORPORATE_WOMAN`, `FARMER`, `SHOPKEEPER`, `BABY`. |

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

## 2. Animal spec (114 species)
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
4. **Height & 2.5D depth hierarchy:** Keep `elder` (`0.97`), `teen` (`0.9`), `child` (`0.74`), `baby` (`0.52`), and tall adults (`scale: 1.06`) visually distinct in `output/design/lineup.jpg`. For multi-plane blocking in scenes, place background characters with `@back` (`0.84x` perspective scale) or foreground with `@front` (`1.08x`) in `scene.cast`.
5. **Expressions, facing & FX:** Characters support **21 expressions** (`neutral, happy, sad, angry, talking, surprised, crying, smug, worried, sleepy, scared, laughing, shy, confused, sick, love, shocked, determined, relieved, annoyed, excited`), **9 FX tags** (`sweat_drop, eye_sparkle, anger_vein, question_mark, heart_pop, blush_glow, bang_mark, zzz, sigh_wave`), per-beat `facing` overrides (`front, left, right, 3/4L, 3/4R, back` — auto `3/4` turned when walking or looking), automatic directional rim light, and inertia follow-through sway on loose hair/clothing (`coat`, `orna`, `hijab`, `keffiyeh`, `tie`, `bag`, `braid`, `skirt`).
